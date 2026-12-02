"""UC04 catalog administration with validated relationships and safe deletion."""
from django.db import IntegrityError, transaction, connection
from django.db.models import F
from django.db.models.deletion import ProtectedError
from rest_framework import serializers, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from .models import Brand, Category, Attribute, AttributeOption, ProductAttributeValue, ProductReview
from .serializers import BrandSerializer, CategorySerializer
from .rbac import CatalogPermission, ReviewPermission


class SafeCatalogViewSet(viewsets.ModelViewSet):
    permission_classes = [CatalogPermission]
    soft_delete = False

    def create(self, request, *args, **kwargs):
        try:
            with transaction.atomic():
                return super().create(request, *args, **kwargs)
        except IntegrityError as exc:
            raise ValidationError("Dữ liệu trùng hoặc vi phạm ràng buộc.") from exc

    def update(self, request, *args, **kwargs):
        try:
            with transaction.atomic():
                return super().update(request, *args, **kwargs)
        except IntegrityError as exc:
            raise ValidationError("Dữ liệu trùng hoặc vi phạm ràng buộc.") from exc

    def destroy(self, request, *args, **kwargs):
        try:
            with transaction.atomic():
                obj = self.get_object()
                if self.soft_delete:
                    obj.is_active = False
                    obj.save(update_fields=["is_active", "updated_at"])  # preserve references and concurrent stock updates
                    return Response(status=204)
                obj.delete()
                return Response(status=204)
        except (ProtectedError, IntegrityError):
            return Response({"message": "Bản ghi đang được sử dụng. Hãy ngừng hoạt động thay vì xóa."}, status=409)


class BrandViewSet(SafeCatalogViewSet):
    queryset = Brand.objects.all().order_by("name")
    serializer_class = BrandSerializer


class CategoryViewSet(SafeCatalogViewSet):
    queryset = Category.objects.select_related("parent").order_by("name")
    serializer_class = CategorySerializer

    # Serialize hierarchy edits, including concurrent moves. SQLite obtains a write lock first.
    def update(self, request, *args, **kwargs):
        with transaction.atomic():
            if connection.vendor == "sqlite":
                Category.objects.update(is_active=F("is_active"))
            list(Category.objects.select_for_update().order_by("pk").values_list("pk", flat=True))
            return super().update(request, *args, **kwargs)


class AttributeSerializer(serializers.ModelSerializer):
    def validate_kind(self, value):
        if self.instance and value != self.instance.kind and (self.instance.options.exists() or self.instance.product_values.exists()):
            raise ValidationError("Không đổi kiểu thuộc tính khi đã có tùy chọn hoặc giá trị sản phẩm.")
        return value

    class Meta:
        model = Attribute
        fields = ["id", "name", "kind", "is_active"]


class AttributeOptionSerializer(serializers.ModelSerializer):
    attribute_name = serializers.CharField(source="attribute.name", read_only=True)

    def validate_attribute(self, attr):
        if self.instance and self.instance.attribute_id != attr.pk:
            raise ValidationError("Không được chuyển tùy chọn sang thuộc tính khác.")
        if attr.kind != Attribute.Kind.OPTION:
            raise ValidationError("Thuộc tính này không có tùy chọn.")
        return attr

    class Meta:
        model = AttributeOption
        fields = ["id", "attribute", "attribute_name", "value", "is_active"]


class AttributeValueSerializer(serializers.ModelSerializer):
    attribute_name = serializers.CharField(source="attribute.name", read_only=True)
    product_sku = serializers.CharField(source="product.sku", read_only=True)
    option_value = serializers.CharField(source="option.value", read_only=True, allow_null=True)

    def validate(self, attrs):
        def field(key, default=None):
            return attrs.get(key, getattr(self.instance, key, default))
        attribute, option, text = field("attribute"), field("option"), field("text_value", "")
        if not attribute or not attribute.is_active:
            raise ValidationError("Thuộc tính không hoạt động.")
        if attribute.kind == Attribute.Kind.OPTION:
            if not option or option.attribute_id != attribute.pk or not option.is_active or text:
                raise ValidationError("Chọn tùy chọn đang hoạt động thuộc đúng thuộc tính; không nhập giá trị tự do.")
        elif option or not text:
            raise ValidationError("Thuộc tính tự do phải có giá trị văn bản và không có tùy chọn.")
        return attrs

    class Meta:
        model = ProductAttributeValue
        fields = ["id", "product", "product_sku", "attribute", "attribute_name", "option", "option_value", "text_value"]


class AttributeCatalogViewSet(SafeCatalogViewSet):
    # Serialize changes to definitions/options/values. Otherwise a kind change
    # and a concurrent option creation could both pass application validation.
    @staticmethod
    def lock_attributes():
        if connection.vendor == "sqlite":
            Attribute.objects.update(is_active=F("is_active"))
        list(Attribute.objects.select_for_update().order_by("pk").values_list("pk", flat=True))

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        self.lock_attributes()
        return super().create(request, *args, **kwargs)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        self.lock_attributes()
        return super().update(request, *args, **kwargs)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        self.lock_attributes()
        return super().destroy(request, *args, **kwargs)


class AttributeViewSet(AttributeCatalogViewSet):
    queryset = Attribute.objects.order_by("name")
    serializer_class = AttributeSerializer


class AttributeOptionViewSet(AttributeCatalogViewSet):
    queryset = AttributeOption.objects.select_related("attribute").order_by("attribute__name", "value")
    serializer_class = AttributeOptionSerializer


class AttributeValueViewSet(AttributeCatalogViewSet):
    queryset = ProductAttributeValue.objects.select_related("product", "attribute", "option").order_by("product__sku", "attribute__name")
    serializer_class = AttributeValueSerializer


class AdminReviewSerializer(serializers.ModelSerializer):
    product_sku = serializers.CharField(source="product.sku", read_only=True)
    username = serializers.CharField(source="customer.username", read_only=True)

    class Meta:
        model = ProductReview
        fields = ["id", "product_sku", "username", "rating", "comment", "status", "created_at"]
        read_only_fields = ["id", "rating", "comment", "created_at"]


class AdminReviewViewSet(viewsets.ModelViewSet):
    permission_classes = [ReviewPermission]
    queryset = ProductReview.objects.select_related("product", "customer").order_by("-created_at", "-pk")
    serializer_class = AdminReviewSerializer
    http_method_names = ["get", "patch", "delete", "head", "options"]
