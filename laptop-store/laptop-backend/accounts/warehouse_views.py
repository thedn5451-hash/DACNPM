"""REST endpoints for UC05 and UC08, with separate inventory/pricing permissions."""
from decimal import Decimal
from django.contrib.contenttypes.models import ContentType
from django.db import IntegrityError, transaction, connection
from django.db.models import Sum, F
from django.db.models.deletion import ProtectedError
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from .models import (Supplier, PurchaseReceipt, PurchaseReceiptDetail, InventoryBatch, ProductSerial,
                     InventoryStock, InventoryTransaction, PricePolicy, PriceHistory, PriceAlert, Product, Category)
from .rbac import has_scope
from .warehouse_services import (save_receipt, transition_receipt, lock_product, stock_row, change_price,
                                 evaluate, resolve_alert, policy_for, cost_for, minimum_price)
from .commerce_services import Conflict


class InventoryPermission(BasePermission):
    def has_permission(self, request, view):
        return has_scope(request.user, "inventory.read" if request.method in ("GET", "HEAD", "OPTIONS") else "inventory.write")


class PricingPermission(BasePermission):
    def has_permission(self, request, view):
        return has_scope(request.user, "pricing.read" if request.method in ("GET", "HEAD", "OPTIONS") else "pricing.write")


class SupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Supplier
        fields = "__all__"


class SupplierViewSet(viewsets.ModelViewSet):
    permission_classes = [InventoryPermission]
    queryset = Supplier.objects.order_by("name")
    serializer_class = SupplierSerializer

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response({"message": "Nhà cung cấp đã có phiếu nhập, hãy ngừng hoạt động."}, status=409)


class ReceiptLineSerializer(serializers.ModelSerializer):
    product_sku = serializers.CharField(source="product.sku", read_only=True)
    quantity = serializers.IntegerField(min_value=1, max_value=100000)
    unit_cost = serializers.DecimalField(max_digits=12, decimal_places=0, min_value=0)
    serials = serializers.ListField(child=serializers.CharField(max_length=120), max_length=10000, required=False, default=list)

    def validate(self, attrs):
        values = [s.strip().upper() for s in attrs.get("serials", [])]
        if any(not s or any(ch.isspace() for ch in s) for s in values) or len(set(values)) != len(values) or len(values) > attrs["quantity"]:
            raise ValidationError("Serial phải duy nhất, không có khoảng trắng và không vượt số lượng nhập.")
        attrs["serials"] = values
        return attrs

    class Meta:
        model = PurchaseReceiptDetail
        fields = ["id", "product", "product_sku", "quantity", "unit_cost", "serials"]
        read_only_fields = ["id"]


class ReceiptSerializer(serializers.ModelSerializer):
    supplier_name = serializers.CharField(source="supplier.name", read_only=True)
    details = ReceiptLineSerializer(many=True, allow_empty=False, max_length=100)
    total_cost = serializers.SerializerMethodField()

    def get_total_cost(self, obj):
        return str(sum(line.quantity * line.unit_cost for line in obj.details.all()))

    def validate_details(self, lines):
        ids = [line["product"].pk for line in lines]
        serials = [s for line in lines for s in line["serials"]]
        if len(set(ids)) != len(ids) or len(set(serials)) != len(serials):
            raise ValidationError("Trùng SKU hoặc serial trong phiếu.")
        if len(serials) > 10000 or ProductSerial.objects.filter(serial_number__in=serials).exists():
            raise ValidationError("Quá nhiều serial hoặc serial đã tồn tại.")
        return lines

    class Meta:
        model = PurchaseReceipt
        fields = ["id", "receipt_code", "supplier", "supplier_name", "status", "note", "created_by", "created_at", "confirmed_by", "confirmed_at", "updated_at", "details", "total_cost"]
        read_only_fields = ["id", "status", "created_by", "created_at", "confirmed_by", "confirmed_at", "updated_at"]
        # Code uniqueness is validated by the serializer and database.


class ReceiptViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [InventoryPermission]
    queryset = PurchaseReceipt.objects.select_related("supplier").prefetch_related("details__product").order_by("-pk")
    serializer_class = ReceiptSerializer

    def _save(self, request, obj=None):
        serializer = self.get_serializer(obj, data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            expected = serializers.DateTimeField().run_validation(request.data["expected_updated_at"]) if "expected_updated_at" in request.data else None
            receipt = save_receipt(request.user, dict(serializer.validated_data), obj.pk if obj else None, expected)
        except IntegrityError as exc:
            raise ValidationError("Phiếu nhập hoặc dữ liệu chi tiết bị trùng.") from exc
        return Response(self.get_serializer(receipt).data, status=200 if obj else 201)

    def create(self, request):
        return self._save(request)

    def update(self, request, pk=None):
        return self._save(request, self.get_object())

    def partial_update(self, request, pk=None):
        # Full replacement of draft details only; no partial nested writes.
        return self.update(request, pk)

    @action(detail=True, methods=["post"])
    def confirm(self, request, pk=None):
        try:
            expected = serializers.DateTimeField().run_validation(request.data["expected_updated_at"]) if "expected_updated_at" in request.data else None
            receipt = transition_receipt(request.user, pk, "confirm", expected)
        except IntegrityError as exc:
            return Response({"message": "Trùng serial hoặc dữ liệu nhập; toàn bộ phiếu chưa được xác nhận."}, status=409)
        return Response(self.get_serializer(receipt).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        expected = serializers.DateTimeField().run_validation(request.data["expected_updated_at"]) if "expected_updated_at" in request.data else None
        return Response(self.get_serializer(transition_receipt(request.user, pk, "cancel", expected)).data)


class StockSerializer(serializers.ModelSerializer):
    sku = serializers.CharField(source="product.sku", read_only=True)
    name = serializers.CharField(source="product.name", read_only=True)
    available_quantity = serializers.SerializerMethodField()
    untracked_quantity = serializers.SerializerMethodField()
    def get_available_quantity(self, obj):
        return obj.quantity_on_hand - obj.reserved_quantity
    def get_untracked_quantity(self, obj):
        return obj.quantity_on_hand - (InventoryBatch.objects.filter(detail__product=obj.product).aggregate(n=Sum("remaining_quantity"))["n"] or 0)
    class Meta:
        model = InventoryStock
        fields = ["id", "product", "sku", "name", "quantity_on_hand", "reserved_quantity", "available_quantity", "untracked_quantity", "reorder_level"]


class StockViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [InventoryPermission]
    queryset = InventoryStock.objects.select_related("product").order_by("product__sku")
    serializer_class = StockSerializer

    @action(detail=False, methods=["get"])
    def products(self, request):
        return Response(list(Product.objects.order_by("sku").values("id", "sku", "name")))

    @action(detail=True, methods=["post"])
    def reorder(self, request, pk=None):
        field = serializers.IntegerField(min_value=0, max_value=2147483647)
        level = field.run_validation(request.data.get("reorder_level"))
        with transaction.atomic():
            obj = self.get_object()
            p = lock_product(obj.product_id)
            row = stock_row(p)
            row.reorder_level = level
            row.save(update_fields=["reorder_level"])
        return Response(self.get_serializer(row).data)


class BatchSerializer(serializers.ModelSerializer):
    sku = serializers.CharField(source="detail.product.sku", read_only=True)
    product = serializers.IntegerField(source="detail.product_id", read_only=True)
    unit_cost = serializers.DecimalField(source="detail.unit_cost", max_digits=12, decimal_places=0, read_only=True)
    status = serializers.SerializerMethodField()
    serial_count = serializers.IntegerField(source="serials.count", read_only=True)
    def get_status(self, obj):
        return "Available" if obj.remaining_quantity else "Depleted"
    class Meta:
        model = InventoryBatch
        fields = ["id", "batch_code", "detail", "product", "sku", "unit_cost", "quantity", "remaining_quantity", "received_at", "note", "status", "serial_count"]


class BatchViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [InventoryPermission]
    queryset = InventoryBatch.objects.select_related("detail__product").order_by("-pk")
    serializer_class = BatchSerializer

    def partial_update(self, request, pk=None):
        note = serializers.CharField(max_length=500, allow_blank=True).run_validation(request.data.get("note"))
        obj = self.get_object()
        InventoryBatch.objects.filter(pk=obj.pk).update(note=note)
        obj.refresh_from_db()
        return Response(self.get_serializer(obj).data)

    @action(detail=True, methods=["post"])
    def serials(self, request, pk=None):
        values = serializers.ListField(child=serializers.CharField(max_length=120), allow_empty=False, max_length=10000).run_validation(request.data.get("serials"))
        values = [s.strip().upper() for s in values]
        if len(set(values)) != len(values) or any(not s or any(c.isspace() for c in s) for s in values):
            raise ValidationError("Serial không hợp lệ hoặc trùng.")
        try:
            with transaction.atomic():
                initial = self.get_object()
                lock_product(initial.detail.product_id)
                obj = InventoryBatch.objects.select_for_update().get(pk=initial.pk)
                from .models import OrderAllocation
                if OrderAllocation.objects.filter(batch=obj, line__order__status="shipping", serial__isnull=True).exists():
                    raise ValidationError("Lô có máy chưa định danh đã gán cho đơn đang giao.")
                if obj.serials.count() + len(values) > obj.quantity or obj.remaining_quantity != obj.quantity:
                    raise ValidationError("Không bổ sung serial vượt số máy hoặc khi lô đã xuất hàng.")
                ProductSerial.objects.bulk_create([ProductSerial(batch=obj, serial_number=s) for s in values])
        except IntegrityError as exc:
            raise ValidationError("Serial đã tồn tại.") from exc
        return Response(self.get_serializer(obj).data)


class SerialSerializer(serializers.ModelSerializer):
    sku = serializers.CharField(source="batch.detail.product.sku", read_only=True)
    batch_code = serializers.CharField(source="batch.batch_code", read_only=True)
    class Meta:
        model = ProductSerial
        fields = ["id", "serial_number", "sku", "batch_code", "status"]


class SerialViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [InventoryPermission]
    queryset = ProductSerial.objects.select_related("batch__detail__product").order_by("serial_number")
    serializer_class = SerialSerializer


def history_serializer(model):
    class HistorySerializer(serializers.ModelSerializer):
        sku = serializers.CharField(source="product.sku", read_only=True)
        class Meta:
            fields = "__all__"
    HistorySerializer.Meta.model = model
    return HistorySerializer


class MovementViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [InventoryPermission]
    queryset = InventoryTransaction.objects.select_related("product").order_by("-pk")
    serializer_class = history_serializer(InventoryTransaction)


class PolicySerializer(serializers.ModelSerializer):
    min_margin = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=0, max_value=Decimal("99.99"))
    max_discount = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=0, max_value=100)
    slow_moving_days = serializers.IntegerField(min_value=1, max_value=36500)
    def validate(self, attrs):
        category = attrs.get("category", self.instance.category if self.instance else None)
        qs = PricePolicy.objects.filter(category=category)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise ValidationError("Mỗi danh mục (hoặc chính sách chung) chỉ có một chính sách.")
        return attrs
    class Meta:
        model = PricePolicy
        fields = "__all__"


class PolicyViewSet(viewsets.ModelViewSet):
    permission_classes = [PricingPermission]
    queryset = PricePolicy.objects.order_by("name")
    serializer_class = PolicySerializer

    def _lock_policies(self):
        rows = ContentType.objects.filter(app_label="accounts", model="pricepolicy")
        if connection.vendor == "sqlite":
            rows.update(model=F("model"))
        rows.select_for_update().get()

    def create(self, request, *args, **kwargs):
        with transaction.atomic():
            self._lock_policies()
            return super().create(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        with transaction.atomic():
            self._lock_policies()
            return super().update(request, *args, **kwargs)

    @action(detail=False, methods=["get"])
    def categories(self, request):
        return Response(list(Category.objects.order_by("name").values("id", "name")))

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response({"message": "Chính sách đã có cảnh báo, không thể xóa."}, status=409)


class PricingSerializer(serializers.ModelSerializer):
    unit_cost = serializers.SerializerMethodField()
    policy_name = serializers.SerializerMethodField()
    suggested_price = serializers.SerializerMethodField()
    def get_unit_cost(self, obj):
        cost = cost_for(obj)
        return str(cost) if cost is not None else None
    def get_policy_name(self, obj):
        policy = policy_for(obj)
        return policy.name if policy else None
    def get_suggested_price(self, obj):
        cost, policy = cost_for(obj), policy_for(obj)
        return str(int(minimum_price(cost, policy.min_margin))) if policy and cost is not None else None
    class Meta:
        model = Product
        fields = ["id", "sku", "name", "price", "pricing_mode", "stock", "unit_cost", "policy_name", "suggested_price", "updated_at"]


class PricingViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [PricingPermission]
    queryset = Product.objects.select_related("model").order_by("sku")
    serializer_class = PricingSerializer

    @action(detail=True, methods=["post"])
    def adjust(self, request, pk=None):
        price = serializers.DecimalField(max_digits=12, decimal_places=0, min_value=0).run_validation(request.data.get("price"))
        reason = serializers.CharField(max_length=500).run_validation(request.data.get("reason"))
        with transaction.atomic():
            p = lock_product(pk)
            if "expected_updated_at" in request.data and serializers.DateTimeField().run_validation(request.data["expected_updated_at"]) != p.updated_at:
                raise Conflict("Giá hoặc tồn kho đã thay đổi. Tải lại trước khi sửa.")
            change_price(p, request.user, price, "Manual", reason)
            evaluate(p)
        return Response(self.get_serializer(p).data)

    @action(detail=True, methods=["post"])
    def evaluate(self, request, pk=None):
        with transaction.atomic():
            p = lock_product(pk)
            ids = evaluate(p)
        return Response({"alert_ids": ids})


class PriceHistoryViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [PricingPermission]
    queryset = PriceHistory.objects.select_related("product").order_by("-pk")
    serializer_class = history_serializer(PriceHistory)


class PriceAlertViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [PricingPermission]
    queryset = PriceAlert.objects.select_related("product").order_by("-pk")
    serializer_class = history_serializer(PriceAlert)

    @action(detail=True, methods=["post"])
    def resolve(self, request, pk=None):
        resolution = serializers.ChoiceField(choices=["KeepPrice", "Clearance", "RestoreAuto"]).run_validation(request.data.get("resolution"))
        price = serializers.DecimalField(max_digits=12, decimal_places=0, min_value=0, allow_null=True).run_validation(request.data.get("price"))
        alert = resolve_alert(request.user, pk, resolution, price)
        return Response(self.get_serializer(alert).data)
