"""Public catalog: server-side filtering, stable pagination, SKU-specific data."""
from django.db.models import Case, Count, IntegerField, Q, Value, When
from rest_framework import permissions
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Product

PAGE_SIZE = 6
FIELDS = {
    "brand": ("model__brand__name", "Thương hiệu", False),
    "category": ("model__category__name", "Danh mục", False),
    "cpu": ("cpu", "CPU", False),
    "ram_gb": ("ram_gb", "RAM", True),
    "storage_gb": ("storage_gb", "Dung lượng lưu trữ", True),
    "gpu": ("gpu", "GPU", False),
    "screen": ("screen", "Màn hình", False),
}
SORTS = {
    "relevance": "Liên quan",
    "price_asc": "Giá tăng dần",
    "price_desc": "Giá giảm dần",
    "name_asc": "Tên A–Z",
    "name_desc": "Tên Z–A",
    "newest": "Mới cập nhật",
}


def visible_products():
    return Product.objects.select_related("model__brand", "model__category").prefetch_related("attribute_values__attribute", "attribute_values__option").filter(
        is_active=True, model__is_active=True, model__brand__is_active=True,
        model__category__is_active=True,
    )


def integer(value, field, maximum, minimum=0):
    if not value.isascii() or not value.isdecimal() or len(value) > len(str(maximum)):
        raise ValidationError({field: "Giá trị số nguyên không hợp lệ."})
    number = int(value)
    if not minimum <= number <= maximum:
        raise ValidationError({field: "Giá trị ngoài phạm vi cho phép."})
    return number


def product_data(product):
    model = product.model
    images = list(dict.fromkeys([
        *(url for url in product.image_urls if isinstance(url, str) and url.lower().startswith(("https://", "http://"))),
        *([model.image_url] if model.image_url else []),
    ])) if isinstance(product.image_urls, list) else ([model.image_url] if model.image_url else [])
    specs = {label: value for label, value in [
        ("CPU", product.cpu), ("RAM", f"{product.ram_gb} GB" if product.ram_gb else ""),
        ("Dung lượng lưu trữ", f"{product.storage_gb} GB" if product.storage_gb else ""),
        ("GPU", product.gpu), ("Màn hình", product.screen), ("Hệ điều hành", product.os),
    ] if value}
    for entry in product.attribute_values.all():
        if entry.attribute.is_active and (not entry.option_id or entry.option.is_active):
            label = entry.attribute.name
            if label in specs:
                label = f"Thuộc tính: {label}"
            specs[label] = entry.option.value if entry.option_id else entry.text_value
    return {
        "id": product.sku, "name": product.name, "model_name": model.name,
        "brand": model.brand.name, "category": [model.category.name],
        "categories": [model.category.name], "price": int(product.price),
        "original_price": None, "stock": product.stock, "available_quantity": product.stock,
        "image_url": images[0] if images else "", "images": images,
        "description": model.description, "specs": specs, "variants": [],
    }


class PublicProductListView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        params = request.query_params
        base = visible_products()
        query = params.get("q", "").strip()
        if len(query) > 200 or len(query.split()) > 12:
            raise ValidationError({"q": "Tối đa 200 ký tự và 12 từ."})
        items = base
        for term in query.split():
            items = items.filter(
                Q(name__icontains=term) | Q(sku__icontains=term) |
                Q(model__name__icontains=term) | Q(model__brand__name__icontains=term) |
                Q(model__category__name__icontains=term) | Q(cpu__icontains=term) |
                Q(gpu__icontains=term) | Q(screen__icontains=term) | Q(os__icontains=term)
            )
        for key, (lookup, _, numeric) in FIELDS.items():
            values = list(dict.fromkeys(v.strip() for v in params.getlist(key) if v.strip()))
            if len(values) > 30 or any(len(v) > 200 for v in values):
                raise ValidationError({key: "Quá nhiều lựa chọn hoặc giá trị quá dài."})
            if numeric:
                values = [integer(v, key, 2147483647, 1) for v in values]
            if values:
                items = items.filter(**{f"{lookup}__in": values})
        minimum = params.get("min_price", "")
        maximum = params.get("max_price", "")
        lo = integer(minimum, "min_price", 999999999999) if minimum else None
        hi = integer(maximum, "max_price", 999999999999) if maximum else None
        if lo is not None and hi is not None and lo > hi:
            raise ValidationError({"min_price": "Giá tối thiểu không thể lớn hơn giá tối đa."})
        if lo is not None:
            items = items.filter(price__gte=lo)
        if hi is not None:
            items = items.filter(price__lte=hi)
        sort = params.get("sort", "relevance")
        if sort not in SORTS:
            raise ValidationError({"sort": "Tiêu chí sắp xếp không hợp lệ."})
        order = {"price_asc": "price", "price_desc": "-price", "name_asc": "name",
                 "name_desc": "-name", "newest": "-updated_at"}.get(sort, "-updated_at")
        if sort == "relevance" and query:
            items = items.annotate(rank=Case(
                When(sku__iexact=query, then=Value(0)),
                When(name__iexact=query, then=Value(1)),
                When(name__icontains=query, then=Value(2)),
                When(model__name__icontains=query, then=Value(3)),
                default=Value(4), output_field=IntegerField(),
            )).order_by("rank", "-updated_at", "pk")
        else:
            items = items.order_by(order, "pk")
        page = integer(params.get("page", "1"), "page", 1000000, 1)
        count = items.count()
        start = (page - 1) * PAGE_SIZE
        # Global facets of visible SKUs: keep choices available even when a filter yields zero.
        facets = {}
        filter_fields = []
        for key, (lookup, label, numeric) in FIELDS.items():
            rows = base.exclude(**{f"{lookup}__isnull": True})
            rows = rows.filter(**{f"{lookup}__gt": 0}) if numeric else rows.exclude(**{lookup: ""})
            options = rows.values(lookup).annotate(total=Count("pk")).order_by(lookup)
            facets[key] = [{"value": str(row[lookup]), "label": f"{row[lookup]} GB" if numeric else row[lookup],
                            "count": row["total"]} for row in options]
            if facets[key] or key in ("brand", "category"):
                filter_fields.append({"name": key, "label": label, "multiple": True})
        filter_fields.extend([{"name": "min_price", "label": "Giá tối thiểu"},
                              {"name": "max_price", "label": "Giá tối đa"}])
        return Response({"count": count, "next": start + PAGE_SIZE < count,
                         "results": [product_data(p) for p in items[start:start + PAGE_SIZE]],
                         "facets": facets, "filter_fields": filter_fields,
                         "sort_options": [{"value": k, "label": v} for k, v in SORTS.items()]})


class PublicProductDetailView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request, product_id):
        base = visible_products()
        try:
            product = base.get(sku=product_id)
        except Product.DoesNotExist:
            return Response({"detail": "Không tìm thấy laptop hoặc sản phẩm đã ngừng bán."}, status=404)
        data = product_data(product)
        data["variants"] = [product_data(p) for p in base.filter(model_id=product.model_id).order_by("price", "pk")]
        return Response(data)
