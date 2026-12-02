"""UC05/08: stock and price operations. All writers lock Product first."""
from decimal import Decimal, ROUND_CEILING
from django.db import transaction, connection
from django.db.models import F, Sum
from django.utils import timezone
from rest_framework.exceptions import ValidationError, NotFound
from .models import (Product, InventoryStock, InventoryTransaction, InventoryBatch, ProductSerial,
                     PurchaseReceipt, PurchaseReceiptDetail, Supplier, PricePolicy, PriceHistory, PriceAlert, OrderItem)
from .commerce_services import Conflict, lock_user, lock_products

MAX_STOCK = 2147483647
MAX_PRICE = 999999999999


def lock_product(pk):
    rows = Product.objects.filter(pk=pk)
    if connection.vendor == "sqlite":
        rows.update(stock=F("stock"))
    p = rows.select_for_update().first()
    if not p:
        raise NotFound("Không tìm thấy SKU.")
    return p


def stock_row(product):
    # Imported/legacy products have no fabricated batch, serial or acquisition cost.
    reserved = OrderItem.objects.filter(product=product, order__status__in=["pending", "confirmed", "shipping"]).aggregate(n=Sum("quantity"))["n"] or 0
    row, _ = InventoryStock.objects.select_for_update().get_or_create(product=product, defaults={"quantity_on_hand": product.stock + reserved, "reserved_quantity": reserved})
    if row.quantity_on_hand - row.reserved_quantity != product.stock:
        raise Conflict("Tồn kho không đồng nhất; cần đối soát trước khi tiếp tục.")
    return row


def move_stock(product, actor, kind, on_hand=0, reserved=0, *, receipt=None, order=None, reason=""):
    row = stock_row(product)
    new_hand = row.quantity_on_hand + on_hand
    new_reserved = row.reserved_quantity + reserved
    if not 0 <= new_reserved <= new_hand or new_hand - new_reserved > MAX_STOCK:
        raise Conflict("Số lượng tồn kho hoặc giữ hàng không hợp lệ.")
    row.quantity_on_hand = new_hand
    row.reserved_quantity = new_reserved
    row.save(update_fields=["quantity_on_hand", "reserved_quantity"])
    product.stock = new_hand - new_reserved
    product.updated_at = timezone.now()
    product.save(update_fields=["stock", "updated_at"])
    InventoryTransaction.objects.create(product=product, actor=actor, kind=kind, on_hand_delta=on_hand, reserved_delta=reserved, on_hand_after=new_hand, reserved_after=new_reserved, receipt=receipt, order=order, reason=reason)
    return row


def adjust_legacy_stock(product, actor, target):
    row = stock_row(product)
    tracked = InventoryBatch.objects.filter(detail__product=product).aggregate(n=Sum("remaining_quantity"))["n"] or 0
    delta = target - product.stock
    from .models import OrderAllocation
    allocated_opening = OrderAllocation.objects.filter(line__product=product, line__order__status="shipping", batch__isnull=True).aggregate(n=Sum("quantity"))["n"] or 0
    if row.quantity_on_hand + delta < tracked + allocated_opening:
        raise Conflict("Không giảm tồn đã có lô bằng form catalog; cần nghiệp vụ xuất kho.")
    return move_stock(product, actor, "Adjustment", on_hand=delta, reason="Điều chỉnh tồn chưa phân lô từ catalog")


def change_price(product, actor, price, mode, reason):
    price = Decimal(price)
    if price != price.to_integral_value() or not 0 <= price <= MAX_PRICE:
        raise ValidationError("Giá VND không hợp lệ.")
    if not reason.strip() or len(reason) > 500:
        raise ValidationError("Cần lý do thay đổi giá (tối đa 500 ký tự).")
    if product.price != price:
        PriceHistory.objects.create(product=product, old_price=product.price, new_price=price, changed_by=actor, reason=reason)
    product.price, product.pricing_mode = price, mode
    product.updated_at = timezone.now()
    product.save(update_fields=["price", "pricing_mode", "updated_at"])


def policy_for(product):
    return PricePolicy.objects.filter(category_id=product.model.category_id).first() or PricePolicy.objects.filter(category__isnull=True).order_by("pk").first()


def cost_for(product):
    # Conservative cost floor: highest acquisition cost of physically remaining batches.
    batch = InventoryBatch.objects.filter(detail__product=product, remaining_quantity__gt=0).select_related("detail").order_by("-detail__unit_cost", "pk").first()
    return batch.detail.unit_cost if batch else None


def minimum_price(cost, margin):
    return (Decimal(cost) / (1 - Decimal(margin) / 100)).to_integral_value(rounding=ROUND_CEILING)


def evaluate(product):
    policy = policy_for(product)
    if not policy:
        return []
    now = timezone.now()
    alerts = []
    for batch in InventoryBatch.objects.filter(detail__product=product, remaining_quantity__gt=0).select_related("detail"):
        checks = []
        if product.price < minimum_price(batch.detail.unit_cost, policy.min_margin):
            checks.append(("Margin", "Giá hiện tại thấp hơn ngưỡng biên lợi nhuận."))
        if (now - batch.received_at).days >= policy.slow_moving_days:
            checks.append(("SlowMoving", "Lô hàng vượt số ngày chậm luân chuyển."))
        for kind, message in checks:
            alert, _ = PriceAlert.objects.get_or_create(product=product, batch=batch, policy=policy, kind=kind, status="Open", defaults={"message": message})
            alerts.append(alert.pk)
    return alerts


@transaction.atomic
def save_receipt(actor, fields, pk=None, expected=None):
    lock_user(actor)
    lines = fields.pop("details")
    if pk is not None:
        receipt = PurchaseReceipt.objects.select_for_update().filter(pk=pk).first()
        if not receipt:
            raise NotFound("Không tìm thấy phiếu.")
        if receipt.status != "Draft":
            raise Conflict("Chỉ sửa phiếu nháp.")
        if expected is not None and expected != receipt.updated_at:
            raise Conflict("Phiếu đã thay đổi; tải lại trước khi sửa.")
    supplier = Supplier.objects.select_for_update().get(pk=fields["supplier"].pk)
    if not supplier.is_active:
        raise ValidationError("Nhà cung cấp ngừng hoạt động.")
    if pk is None:
        receipt = PurchaseReceipt.objects.create(created_by=actor, **fields)
    else:
        for key, value in fields.items():
            setattr(receipt, key, value)
        receipt.save()
        receipt.details.all().delete()
    PurchaseReceiptDetail.objects.bulk_create([PurchaseReceiptDetail(receipt=receipt, **line) for line in lines])
    return receipt


@transaction.atomic
def transition_receipt(actor, pk, action, expected=None):
    lock_user(actor)
    receipt = PurchaseReceipt.objects.select_for_update().filter(pk=pk).first()
    if not receipt:
        raise NotFound("Không tìm thấy phiếu.")
    if receipt.status != "Draft":
        raise Conflict("Chỉ xác nhận/hủy phiếu nháp.")
    if expected is not None and expected != receipt.updated_at:
        raise Conflict("Phiếu đã thay đổi; tải lại trước khi xác nhận/hủy.")
    if action == "cancel":
        receipt.status = "Cancelled"
        receipt.save(update_fields=["status", "updated_at"])
        return receipt
    if action != "confirm":
        raise ValidationError("Thao tác không hợp lệ.")
    if not Supplier.objects.select_for_update().get(pk=receipt.supplier_id).is_active:
        raise Conflict("Nhà cung cấp ngừng hoạt động.")
    lines = list(receipt.details.order_by("product_id"))
    if not lines:
        raise ValidationError("Phiếu chưa có dòng hàng.")
    products = {p.pk: p for p in lock_products(Product.objects.filter(pk__in=[l.product_id for l in lines]))}
    serials = [s for line in lines for s in line.serials]
    if len(set(serials)) != len(serials) or ProductSerial.objects.filter(serial_number__in=serials).exists():
        raise Conflict("Serial/IMEI trùng.")
    receipt.status = "Confirmed"
    receipt.confirmed_at = timezone.now()
    receipt.confirmed_by = actor
    receipt.save(update_fields=["status", "confirmed_at", "confirmed_by", "updated_at"])
    for line in lines:
        p = products[line.product_id]
        if len(line.serials) > line.quantity:
            raise ValidationError("Số serial vượt số lượng nhập.")
        batch = InventoryBatch.objects.create(detail=line, batch_code=f"B-{receipt.pk}-{line.pk}", quantity=line.quantity, remaining_quantity=line.quantity)
        ProductSerial.objects.bulk_create([ProductSerial(batch=batch, serial_number=s) for s in line.serials])
        move_stock(p, actor, "Receipt", on_hand=line.quantity, receipt=receipt, reason="Xác nhận nhập hàng")
        evaluate(p)
    return receipt


@transaction.atomic
def resolve_alert(actor, pk, resolution, price=None):
    lock_user(actor)
    initial = PriceAlert.objects.filter(pk=pk).first()
    if not initial:
        raise NotFound("Không tìm thấy cảnh báo.")
    p = lock_product(initial.product_id)
    alert = PriceAlert.objects.select_for_update().get(pk=pk)
    if alert.status != "Open":
        raise Conflict("Cảnh báo đã được xử lý.")
    policy = policy_for(p)
    if not policy:
        raise Conflict("Không có chính sách giá hiện hành.")
    cost = cost_for(p)
    if resolution == "KeepPrice":
        change_price(p, actor, p.price, "Manual", "Giữ giá – cảnh báo " + str(pk))
    elif resolution == "Clearance":
        if price is None or cost is None:
            raise ValidationError("Cần giá xả và giá nhập đã xác minh.")
        floor = max(cost, minimum_discount_price(p.price, policy.max_discount))
        if not floor <= price <= p.price:
            raise ValidationError(f"Giá xả phải nằm trong khoảng {floor} đến {p.price}.")
        change_price(p, actor, price, "Clearance", "Xả hàng – cảnh báo " + str(pk))
    elif resolution == "RestoreAuto":
        if not policy.auto_enabled or cost is None:
            raise Conflict("Chính sách chưa bật tự động hoặc chưa có giá nhập.")
        change_price(p, actor, minimum_price(cost, policy.min_margin), "Auto", "Khôi phục tự động – cảnh báo " + str(pk))
    else:
        raise ValidationError("Phương án không hợp lệ.")
    alert.status, alert.resolution, alert.resolved_by, alert.resolved_at = "Resolved", resolution, actor, timezone.now()
    alert.save(update_fields=["status", "resolution", "resolved_by", "resolved_at"])
    return alert


def minimum_discount_price(price, discount):
    return (Decimal(price) * (1 - Decimal(discount) / 100)).to_integral_value(rounding=ROUND_CEILING)
