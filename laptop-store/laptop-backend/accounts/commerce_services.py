"""Cart and COD transactions. SQLite is supported for local development; MySQL uses row locks."""
from django.contrib.auth import get_user_model
from django.db import connection, transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import APIException, NotFound, PermissionDenied, ValidationError
from .models import CartItem, Order, OrderItem, Product, ProductReview
from .catalog_views import product_data
from .rbac import has_scope
from .commerce_serializers import MAX_CART_LINES, MAX_TOTAL


class Conflict(APIException):
    status_code = 409
    default_detail = "Dữ liệu đã thay đổi. Vui lòng tải lại."


def active(product):
    model = product.model
    return product.is_active and model.is_active and model.brand.is_active and model.category.is_active


def lock_user(user):
    users = get_user_model().objects.filter(pk=user.pk)
    # SQLite does not implement SELECT FOR UPDATE. Acquire its write lock BEFORE any read
    # inside this transaction. No-op update does not modify authentication or business data.
    if connection.vendor == "sqlite":
        users.update(is_active=F("is_active"))
    if not users.select_for_update().filter(is_active=True).exists():
        raise PermissionDenied("Tài khoản không còn hoạt động.")


def lock_products(query):
    # Lock only product rows, not joined catalog rows, in a deterministic PK order.
    return list(query.select_for_update().order_by("pk"))


def products_by_sku(skus, lock=False):
    query = Product.objects.filter(sku__in=list(skus))
    rows = lock_products(query) if lock else query.select_related("model__brand", "model__category")
    return {p.sku: p for p in rows}


def require_stock(product, quantity, *, checkout=False):
    error = Conflict if checkout else ValidationError
    if not active(product):
        raise error(f"Sản phẩm {product.sku} đã ngừng bán.")
    if product.price < 0:
        raise error(f"Giá sản phẩm {product.sku} không hợp lệ.")
    if quantity > product.stock:
        raise error(f"Sản phẩm {product.name} ({product.sku}) chỉ còn {product.stock} sản phẩm.")


def cart_payload(lines):
    rows = []
    total = 0
    for product, quantity in lines:
        data = product_data(product)
        stock = product.stock if active(product) and product.price >= 0 else 0
        price = int(product.price) if product.price >= 0 else None
        subtotal = price * quantity if price is not None else None
        rows.append({"product_id": product.sku, "product_name": product.name,
                     "product": data, "unit_price": price, "quantity": quantity,
                     "available_quantity": stock, "subtotal": subtotal})
        if total is not None:
            total = total + subtotal if subtotal is not None else None
    # UI cannot safely represent a VND amount above Number.MAX_SAFE_INTEGER.
    if total is not None and total > MAX_TOTAL:
        raise ValidationError("Tổng giá trị giỏ vượt giới hạn hỗ trợ.")
    return {"items": rows, "total_amount": total, "total_quantity": sum(row["quantity"] for row in rows)}


def get_cart(user):
    rows = CartItem.objects.filter(user=user).select_related("product__model__brand", "product__model__category").order_by("pk")
    return cart_payload((row.product, row.quantity) for row in rows)


def preview_cart(quantities):
    products = products_by_sku(quantities)
    for sku, quantity in quantities.items():
        if sku not in products:
            raise NotFound(f"Không tìm thấy sản phẩm {sku}.")
        require_stock(products[sku], quantity)
    return cart_payload((products[sku], quantity) for sku, quantity in quantities.items())


@transaction.atomic
def edit_cart(user, sku, quantity, *, add=False):
    lock_user(user)
    product = products_by_sku([sku], lock=True).get(sku)
    if product is None:
        raise NotFound("Không tìm thấy sản phẩm.")
    row = CartItem.objects.filter(user=user, product=product).first()
    if not add and row is None:
        raise NotFound("Sản phẩm không có trong giỏ.")
    if quantity == 0 and not add:
        row.delete()
    else:
        quantity += row.quantity if add and row else 0
        require_stock(product, quantity)
        if not row and CartItem.objects.filter(user=user).count() >= MAX_CART_LINES:
            raise ValidationError("Giỏ hàng tối đa 200 SKU.")
        CartItem.objects.update_or_create(user=user, product=product, defaults={"quantity": quantity})
    return get_cart(user)


@transaction.atomic
def clear_cart(user):
    lock_user(user)
    CartItem.objects.filter(user=user).delete()
    return cart_payload([])


@transaction.atomic
def merge_cart(user, quantities):
    lock_user(user)
    products = products_by_sku(quantities, lock=True)
    existing = {row.product_id: row.quantity for row in CartItem.objects.filter(user=user)}
    warnings = []
    for sku, quantity in quantities.items():
        product = products.get(sku)
        if not product or not active(product) or product.stock == 0 or product.price < 0:
            warnings.append({"productId": sku, "message": f"Bỏ qua {sku}: không còn bán hoặc hết hàng."})
            continue
        wanted = existing.get(product.pk, 0) + quantity
        accepted = min(wanted, product.stock)
        if accepted < wanted:
            warnings.append({"productId": sku, "message": f"{sku}: chỉ giữ {accepted} sản phẩm theo tồn kho."})
        if product.pk not in existing and len(existing) >= MAX_CART_LINES:
            raise ValidationError("Giỏ hàng tối đa 200 SKU; chưa gộp giỏ tạm.")
        CartItem.objects.update_or_create(user=user, product=product, defaults={"quantity": accepted})
        existing[product.pk] = accepted
    return {**get_cart(user), "warnings": warnings}


@transaction.atomic
def create_order(user, fields):
    lock_user(user)
    from .sales_services import replay, new_order
    existing = replay(user, fields, "online")
    if existing: return existing
    quantities = dict(CartItem.objects.filter(user=user).values_list("product_id", "quantity"))
    if not quantities:
        raise ValidationError("Giỏ hàng đang trống.")
    products = lock_products(Product.objects.filter(pk__in=quantities))
    if len(products) != len(quantities):
        raise Conflict("Một số sản phẩm không còn tồn tại.")
    for product in products:
        require_stock(product, quantities[product.pk], checkout=True)
    expected = fields.get("expected_items")
    if expected is not None:
        actual = {p.sku: (quantities[p.pk], int(p.price)) for p in products}
        wanted = {r["productId"]: (r["quantity"], r["unit_price"]) for r in expected}
        if len(wanted) != len(expected) or wanted != actual:
            raise Conflict("Giá hoặc sản phẩm trong giỏ đã thay đổi. Vui lòng kiểm tra lại.")
    order = new_order(user, fields, products, quantities)
    CartItem.objects.filter(user=user).delete()
    return order


@transaction.atomic
def cancel_order_and_restock(actor, order_id):
    # Internal service for UC03, not a customer endpoint.
    lock_user(actor)
    if not has_scope(actor, "orders.manage"):
        raise PermissionDenied("Tài khoản không có quyền xử lý đơn hàng.")
    order = Order.objects.select_for_update().filter(pk=order_id).first()
    if not order:
        raise NotFound("Không tìm thấy đơn hàng.")
    if order.status not in (Order.Status.PENDING, Order.Status.CONFIRMED) or order.payment_status != Order.PaymentStatus.UNPAID:
        raise Conflict("Chỉ hủy đơn chưa giao, chưa thanh toán. Đơn đã hủy không hoàn kho lần nữa.")
    if order.payment_method == "PAYOS":
        from .payos_gateway import ensure_cancelled
        ensure_cancelled(order)
    lines = list(order.items.order_by("product_id"))
    products = {p.pk:p for p in lock_products(Product.objects.filter(pk__in=[line.product_id for line in lines]))}
    from .warehouse_services import move_stock
    for line in lines:
        move_stock(products[line.product_id], actor, "Release", reserved=-line.quantity, order=order, reason="Hủy đơn, giải phóng hàng giữ")
    order.status = Order.Status.CANCELLED
    order.save(update_fields=["status"])
    return order


def order_data(order, detail=False):
    data = {"id": str(order.pk), "created_at": order.created_at, "status": order.status,
            "payment_method": order.payment_method, "payment_status": order.payment_status,
            "total_amount": int(order.total_amount)}
    sale = getattr(order, "sale", None)
    if sale:
        data.update(subtotal=sale.subtotal, discount=sale.discount, coupon_code=sale.coupon_code, channel=sale.channel)
    if detail:
        data.update(receiver_name=order.receiver_name, phone=order.phone, address=order.address, note=order.note,
                    items=[{"product_id": r.product_sku, "product_name": r.product_name,
                            "quantity": r.quantity, "unit_price": int(r.unit_price),
                            "subtotal": int(r.unit_price) * r.quantity} for r in order.items.order_by("pk")])
    return data


@transaction.atomic
def submit_review(user, sku, fields):
    lock_user(user)
    product = products_by_sku([sku], lock=True).get(sku)
    if not product or not active(product):
        raise NotFound("Không tìm thấy sản phẩm đang bán.")
    if ProductReview.objects.filter(customer=user, product=product).exists():
        raise Conflict("Bạn đã đánh giá sản phẩm này.")
    return ProductReview.objects.create(customer=user, product=product, **fields)
