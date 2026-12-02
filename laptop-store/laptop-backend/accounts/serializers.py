
from django.contrib.auth.models import Group, User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError
from django.db import transaction
from decimal import Decimal
from rest_framework import serializers
from .models import Brand, Category, ProductModel, Product


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        min_length=8, max_length=256, trim_whitespace=False
    )

    class Meta:
        model = User
        fields = ["id", "username", "email", "password"]

    def validate(self, attrs):
        candidate = User(username=attrs.get("username", ""), email=attrs.get("email", ""))
        try:
            validate_password(attrs["password"], user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": exc.messages}) from exc
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        try:
            with transaction.atomic():
                user = User.objects.create_user(
                    username=validated_data["username"],
                    email=validated_data.get("email", ""),
                    password=validated_data["password"]
                )
        except IntegrityError as exc:
            raise serializers.ValidationError({"username": "Tên đăng nhập đã tồn tại."}) from exc

        # Tự động gán tài khoản mới vào nhóm Customer
        customer_group, _ = Group.objects.get_or_create(
            name="Customer"
        )
        user.groups.add(customer_group)

        return user

class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name"]
        read_only_fields = ["id", "username"]


class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = ["id", "name", "is_active"]


class CategorySerializer(serializers.ModelSerializer):
    parent_name = serializers.CharField(source="parent.name", read_only=True, allow_null=True)

    def validate_parent(self, parent):
        seen = set()
        node = parent
        while node is not None:
            if node.pk in seen or (self.instance and node.pk == self.instance.pk):
                raise serializers.ValidationError("Danh mục cha tạo chu trình.")
            seen.add(node.pk)
            node = node.parent
        return parent

    class Meta:
        model = Category
        fields = ["id", "name", "is_active", "slug", "parent", "parent_name"]


class ProductModelSerializer(serializers.ModelSerializer):
    brand_name = serializers.CharField(source="brand.name", read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True)
    variants_count = serializers.IntegerField(source="variants.count", read_only=True)

    class Meta:
        model = ProductModel
        fields = [
            "id", "name", "brand", "brand_name", "category", "category_name",
            "description", "image_url", "is_active", "created_at", "updated_at",
            "variants_count",
        ]


class ProductSerializer(serializers.ModelSerializer):
    model_name = serializers.CharField(source="model.name", read_only=True)
    price = serializers.DecimalField(max_digits=12, decimal_places=0, min_value=Decimal("0"))
    ram_gb = serializers.IntegerField(min_value=1, max_value=2147483647, allow_null=True, required=False)
    storage_gb = serializers.IntegerField(min_value=1, max_value=2147483647, allow_null=True, required=False)
    image_urls = serializers.ListField(child=serializers.URLField(max_length=2000), max_length=12, required=False)

    def validate_image_urls(self, values):
        if any(not url.lower().startswith(("http://", "https://")) for url in values):
            raise serializers.ValidationError("Chỉ chấp nhận URL HTTP(S).")
        return list(dict.fromkeys(values))

    class Meta:
        model = Product
        fields = ["id", "model", "model_name", "sku", "name", "price", "stock", "is_active", "updated_at",
                  "cpu", "ram_gb", "storage_gb", "gpu", "screen", "os", "image_urls"]

