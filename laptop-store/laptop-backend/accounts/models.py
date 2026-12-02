from django.db import models
from uuid import uuid4
from django.contrib.auth.models import User


class Brand(models.Model):
    name = models.CharField(max_length=100, unique=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.name


def category_slug():
    return uuid4().hex


class Category(models.Model):
    name = models.CharField(max_length=100, unique=True)
    is_active = models.BooleanField(default=True)
    slug = models.SlugField(max_length=120, unique=True, default=category_slug)
    parent = models.ForeignKey("self", null=True, blank=True, on_delete=models.PROTECT, related_name="children")

    class Meta:
        constraints = [models.CheckConstraint(condition=~models.Q(parent=models.F("id")), name="category_not_own_parent")]

    def __str__(self):
        return self.name


class ProductModel(models.Model):
    name = models.CharField(max_length=200)
    brand = models.ForeignKey(Brand, on_delete=models.PROTECT, related_name="models")
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="models")
    description = models.TextField(blank=True)
    image_url = models.URLField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("name", "brand")

    def __str__(self):
        return f"{self.brand.name} {self.name}"


class Product(models.Model):
    model = models.ForeignKey(ProductModel, on_delete=models.CASCADE, related_name="variants")
    sku = models.CharField(max_length=100, unique=True)
    name = models.CharField(max_length=200)
    price = models.DecimalField(max_digits=12, decimal_places=0)
    stock = models.PositiveIntegerField(default=0)
    pricing_mode = models.CharField(max_length=12, choices=[("Auto", "Tự động"), ("Manual", "Thủ công"), ("Clearance", "Xả hàng")], default="Manual")
    cpu = models.CharField(max_length=160, blank=True, default="")
    ram_gb = models.PositiveIntegerField(null=True, blank=True)
    storage_gb = models.PositiveIntegerField(null=True, blank=True)
    gpu = models.CharField(max_length=160, blank=True, default="")
    screen = models.CharField(max_length=120, blank=True, default="")
    os = models.CharField(max_length=120, blank=True, default="")
    image_urls = models.JSONField(default=list, blank=True)
    is_active = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        permissions = [
            ("rbac_dashboard_read", "Xem dashboard"),
            ("rbac_catalog_read", "Xem danh mục sản phẩm"),
            ("rbac_catalog_write", "Quản lý danh mục sản phẩm"),
            ("rbac_reviews_manage", "Quản lý đánh giá"),
            ("rbac_accounts_read", "Xem khách hàng"),
            ("rbac_accounts_write", "Cập nhật khách hàng"),
            ("rbac_orders_manage", "Xử lý đơn hàng (UC03)"),
            ("rbac_inventory_read", "Xem kho"),
            ("rbac_inventory_write", "Quản lý kho"),
            ("rbac_pricing_read", "Xem giá"),
            ("rbac_pricing_write", "Quản lý giá"),
        ]

    def __str__(self):
        return self.name


class CartItem(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="cart_items")
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="cart_items")
    quantity = models.PositiveIntegerField()

    class Meta:
        db_table = "cart_items"
        constraints = [
            models.UniqueConstraint(fields=["user", "product"], name="cart_user_product_unique"),
            models.CheckConstraint(condition=models.Q(quantity__gt=0), name="cart_quantity_positive"),
        ]


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Chờ xác nhận"
        CONFIRMED = "confirmed", "Đã xác nhận"
        SHIPPING = "shipping", "Đang giao"
        COMPLETED = "completed", "Hoàn thành"
        CANCELLED = "cancelled", "Đã hủy"

    class PaymentMethod(models.TextChoices):
        COD = "COD", "Thanh toán khi nhận hàng"
        PAYOS = "PAYOS", "PayOS"

    class PaymentStatus(models.TextChoices):
        UNPAID = "unpaid", "Chưa thanh toán"
        PAID = "paid", "Đã thanh toán"

    user = models.ForeignKey(User, on_delete=models.PROTECT, related_name="orders")
    receiver_name = models.CharField(max_length=200)
    phone = models.CharField(max_length=13)
    address = models.CharField(max_length=500)
    note = models.TextField(blank=True, default="")
    payment_method = models.CharField(max_length=10, choices=PaymentMethod.choices, default=PaymentMethod.COD)
    payment_status = models.CharField(max_length=10, choices=PaymentStatus.choices, default=PaymentStatus.UNPAID)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    total_amount = models.DecimalField(max_digits=16, decimal_places=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "orders"
        indexes = [models.Index(fields=["user", "-created_at", "-id"], name="order_user_created_idx")]
        constraints = [
            models.CheckConstraint(condition=models.Q(total_amount__gte=0), name="order_total_nonnegative"),
            models.CheckConstraint(condition=models.Q(status__in=["pending", "confirmed", "shipping", "completed", "cancelled"]), name="order_status_valid"),
            models.CheckConstraint(condition=models.Q(payment_method__in=["COD", "PAYOS"]), name="order_method_valid"),
            models.CheckConstraint(condition=models.Q(payment_status__in=["unpaid", "paid"]), name="order_payment_valid"),
        ]


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="order_items")
    # SKU, tên, đơn giá là snapshot; không đọc lại từ catalog khi xem đơn cũ.
    product_sku = models.CharField(max_length=100)
    product_name = models.CharField(max_length=200)
    unit_price = models.DecimalField(max_digits=12, decimal_places=0)
    quantity = models.PositiveIntegerField()

    class Meta:
        db_table = "order_items"
        constraints = [
            models.UniqueConstraint(fields=["order", "product"], name="order_product_unique"),
            models.CheckConstraint(condition=models.Q(quantity__gt=0), name="order_quantity_positive"),
            models.CheckConstraint(condition=models.Q(unit_price__gte=0), name="order_price_nonnegative"),
        ]


class ProductReview(models.Model):
    class Status(models.TextChoices):
        PENDING = "Pending", "Chờ duyệt"
        APPROVED = "Approved", "Đã duyệt"
        REJECTED = "Rejected", "Từ chối"

    customer = models.ForeignKey(User, on_delete=models.CASCADE, related_name="product_reviews")
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="reviews")
    rating = models.PositiveSmallIntegerField()
    comment = models.TextField(blank=True, default="")
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "product_reviews"
        constraints = [
            models.CheckConstraint(condition=models.Q(status__in=["Pending", "Approved", "Rejected"]), name="review_status_valid"),
            models.UniqueConstraint(fields=["customer", "product"], name="review_customer_product_unique"),
            models.CheckConstraint(condition=models.Q(rating__gte=1, rating__lte=5), name="review_rating_range"),
        ]
        indexes = [models.Index(fields=["product", "status", "-created_at"], name="review_product_status_idx")]


class Attribute(models.Model):
    class Kind(models.TextChoices):
        TEXT = "text", "Nhập tự do"
        OPTION = "option", "Chọn tùy chọn"

    name = models.CharField(max_length=100, unique=True)
    kind = models.CharField(max_length=8, choices=Kind.choices, default=Kind.TEXT)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "attributes"


class AttributeOption(models.Model):
    attribute = models.ForeignKey(Attribute, on_delete=models.PROTECT, related_name="options")
    value = models.CharField(max_length=200)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "attribute_options"
        constraints = [
            models.UniqueConstraint(fields=["attribute", "value"], name="attribute_option_unique"),
            models.UniqueConstraint(fields=["id", "attribute"], name="attribute_option_id_attr_unique"),
        ]


class ProductAttributeValue(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="attribute_values")
    attribute = models.ForeignKey(Attribute, on_delete=models.PROTECT, related_name="product_values")
    option = models.ForeignKey(AttributeOption, null=True, blank=True, on_delete=models.PROTECT, related_name="product_values")
    text_value = models.CharField(max_length=200, blank=True, default="")

    class Meta:
        db_table = "product_attribute_values"
        constraints = [
            models.UniqueConstraint(fields=["product", "attribute"], name="product_attribute_unique"),
            models.CheckConstraint(condition=(models.Q(option__isnull=False, text_value="") | (models.Q(option__isnull=True) & ~models.Q(text_value=""))), name="attribute_value_one_kind"),
        ]


class Supplier(models.Model):
    name = models.CharField(max_length=200, unique=True)
    phone = models.CharField(max_length=40, blank=True)
    email = models.EmailField(blank=True)
    address = models.CharField(max_length=500, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "suppliers"


class PurchaseReceipt(models.Model):
    class Status(models.TextChoices):
        DRAFT = "Draft", "Nháp"
        CONFIRMED = "Confirmed", "Đã nhận"
        CANCELLED = "Cancelled", "Đã hủy"

    receipt_code = models.CharField(max_length=60, unique=True)
    supplier = models.ForeignKey(Supplier, on_delete=models.PROTECT)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.DRAFT)
    note = models.CharField(max_length=500, blank=True)
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="purchase_receipts")
    created_at = models.DateTimeField(auto_now_add=True)
    confirmed_at = models.DateTimeField(null=True, blank=True)
    confirmed_by = models.ForeignKey(User, on_delete=models.PROTECT, null=True, related_name="confirmed_receipts")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "purchase_receipts"
        constraints = [models.CheckConstraint(condition=(models.Q(status="Confirmed", confirmed_at__isnull=False, confirmed_by__isnull=False) | models.Q(status__in=["Draft", "Cancelled"], confirmed_at__isnull=True, confirmed_by__isnull=True)), name="receipt_confirm_fields")]


class PurchaseReceiptDetail(models.Model):
    receipt = models.ForeignKey(PurchaseReceipt, on_delete=models.PROTECT, related_name="details")
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField()
    unit_cost = models.DecimalField(max_digits=12, decimal_places=0)
    serials = models.JSONField(default=list, blank=True)

    class Meta:
        db_table = "purchase_receipt_details"
        constraints = [models.UniqueConstraint(fields=["receipt", "product"], name="receipt_product_unique"), models.CheckConstraint(condition=models.Q(quantity__gt=0, unit_cost__gte=0), name="receipt_line_valid")]


class InventoryStock(models.Model):
    product = models.OneToOneField(Product, on_delete=models.PROTECT, related_name="inventory_stock")
    quantity_on_hand = models.PositiveBigIntegerField(default=0)
    reserved_quantity = models.PositiveBigIntegerField(default=0)
    reorder_level = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "inventory_stock"
        constraints = [models.CheckConstraint(condition=models.Q(quantity_on_hand__gte=models.F("reserved_quantity")), name="inventory_reserved_le_onhand")]


class InventoryBatch(models.Model):
    # Product is derived from detail.product; no second FK that could disagree.
    detail = models.OneToOneField(PurchaseReceiptDetail, on_delete=models.PROTECT, related_name="batch")
    batch_code = models.CharField(max_length=80, unique=True)
    quantity = models.PositiveIntegerField()
    remaining_quantity = models.PositiveIntegerField()
    received_at = models.DateTimeField(auto_now_add=True)
    note = models.CharField(max_length=500, blank=True)

    class Meta:
        db_table = "inventory_batches"
        constraints = [models.CheckConstraint(condition=models.Q(quantity__gt=0, remaining_quantity__lte=models.F("quantity")), name="batch_quantity_valid")]


class ProductSerial(models.Model):
    # Product is derived from batch.detail.product.
    batch = models.ForeignKey(InventoryBatch, on_delete=models.PROTECT, related_name="serials")
    serial_number = models.CharField(max_length=120, unique=True)
    status = models.CharField(max_length=12, choices=[("Available", "Trong kho"), ("Reserved", "Đã gán"), ("Sold", "Đã bán")], default="Available")

    class Meta:
        db_table = "product_serials"
        constraints = [models.CheckConstraint(condition=models.Q(status__in=["Available", "Reserved", "Sold"]), name="serial_status_valid")]


class InventoryTransaction(models.Model):
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    kind = models.CharField(max_length=20)
    on_hand_delta = models.BigIntegerField()
    reserved_delta = models.BigIntegerField()
    on_hand_after = models.PositiveBigIntegerField()
    reserved_after = models.PositiveBigIntegerField()
    actor = models.ForeignKey(User, null=True, on_delete=models.PROTECT)
    receipt = models.ForeignKey(PurchaseReceipt, null=True, on_delete=models.PROTECT)
    order = models.ForeignKey(Order, null=True, on_delete=models.PROTECT)
    reason = models.CharField(max_length=500)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "inventory_transactions"


class PricePolicy(models.Model):
    name = models.CharField(max_length=120, unique=True)
    category = models.OneToOneField(Category, null=True, blank=True, on_delete=models.PROTECT)
    min_margin = models.DecimalField(max_digits=5, decimal_places=2)
    max_discount = models.DecimalField(max_digits=5, decimal_places=2)
    slow_moving_days = models.PositiveIntegerField(default=90)
    auto_enabled = models.BooleanField(default=True)

    class Meta:
        db_table = "price_policies"
        constraints = [models.CheckConstraint(condition=models.Q(min_margin__gte=0, min_margin__lt=100, max_discount__gte=0, max_discount__lte=100, slow_moving_days__gt=0), name="price_policy_valid")]


class PriceHistory(models.Model):
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    old_price = models.DecimalField(max_digits=12, decimal_places=0)
    new_price = models.DecimalField(max_digits=12, decimal_places=0)
    changed_by = models.ForeignKey(User, on_delete=models.PROTECT)
    reason = models.CharField(max_length=500)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "product_price_history"
        constraints = [models.CheckConstraint(condition=models.Q(old_price__gte=0, new_price__gte=0), name="price_history_valid")]


class PriceAlert(models.Model):
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    batch = models.ForeignKey(InventoryBatch, null=True, on_delete=models.PROTECT)
    policy = models.ForeignKey(PricePolicy, on_delete=models.PROTECT)
    kind = models.CharField(max_length=20)
    message = models.CharField(max_length=500)
    status = models.CharField(max_length=10, default="Open", choices=[("Open", "Đang mở"), ("Resolved", "Đã xử lý")])
    resolution = models.CharField(max_length=12, blank=True, default="", choices=[("KeepPrice", "Giữ giá"), ("Clearance", "Xả hàng"), ("RestoreAuto", "Tự động")])
    resolved_by = models.ForeignKey(User, null=True, on_delete=models.PROTECT)
    resolved_at = models.DateTimeField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "price_alerts"
        constraints = [models.CheckConstraint(condition=(models.Q(status="Open", resolution="", resolved_by__isnull=True, resolved_at__isnull=True) | models.Q(status="Resolved", resolution__in=["KeepPrice", "Clearance", "RestoreAuto"], resolved_by__isnull=False, resolved_at__isnull=False)), name="price_alert_resolution_valid")]


class Promotion(models.Model):
    name = models.CharField(max_length=200, unique=True)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "promotions"
        constraints = [models.CheckConstraint(condition=models.Q(ends_at__gt=models.F("starts_at")), name="promotion_period_valid")]


class Coupon(models.Model):
    promotion = models.ForeignKey(Promotion, on_delete=models.PROTECT)
    code = models.CharField(max_length=40, unique=True)
    kind = models.CharField(max_length=10, choices=[("percent", "%"), ("fixed", "VND")])
    value = models.PositiveBigIntegerField()
    min_total = models.PositiveBigIntegerField(default=0)
    max_uses = models.PositiveIntegerField(default=0)  # zero = unlimited
    per_user = models.PositiveIntegerField(default=1)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "coupons"
        constraints = [models.CheckConstraint(condition=models.Q(value__gt=0) & (models.Q(kind="fixed") | models.Q(kind="percent", value__lte=100)), name="coupon_value_valid")]


class OrderSale(models.Model):
    order = models.OneToOneField(Order, on_delete=models.PROTECT, related_name="sale")
    channel = models.CharField(max_length=10, choices=[("online", "Online"), ("pos", "Tại quầy")], default="online")
    coupon = models.ForeignKey(Coupon, null=True, blank=True, on_delete=models.PROTECT)
    coupon_code = models.CharField(max_length=40, blank=True, default="")
    subtotal = models.PositiveBigIntegerField()
    discount = models.PositiveBigIntegerField(default=0)
    checkout_key = models.CharField(max_length=64, null=True, blank=True)
    request_hash = models.CharField(max_length=64, blank=True, default="")
    # Owner duplicates order.user solely for unique checkout identity; service assigns it.
    owner = models.ForeignKey(User, on_delete=models.PROTECT)
    class Meta:
        db_table = "order_sales"
        constraints = [models.UniqueConstraint(fields=["owner", "checkout_key"], name="sale_checkout_unique"), models.CheckConstraint(condition=models.Q(subtotal__gte=models.F("discount")), name="sale_discount_valid")]


class OrderAllocation(models.Model):
    line = models.ForeignKey(OrderItem, on_delete=models.PROTECT, related_name="allocations")
    batch = models.ForeignKey(InventoryBatch, null=True, blank=True, on_delete=models.PROTECT)
    serial = models.OneToOneField(ProductSerial, null=True, blank=True, on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField()
    class Meta:
        db_table = "order_allocations"
        constraints = [models.CheckConstraint(condition=models.Q(quantity__gt=0) & (models.Q(serial__isnull=True) | models.Q(batch__isnull=False, quantity=1)), name="allocation_quantity_valid")]


class PaymentLink(models.Model):
    order = models.OneToOneField(Order, on_delete=models.PROTECT, related_name="payment_link")
    order_code = models.PositiveBigIntegerField(unique=True)
    attempted = models.BooleanField(default=False)
    provider_id = models.CharField(max_length=100, blank=True, default="")
    checkout_url = models.URLField(max_length=1000, blank=True, default="")
    paid_at = models.DateTimeField(null=True, blank=True)
    provider_status = models.CharField(max_length=30, blank=True, default="")
    class Meta:
        db_table = "payment_links"
