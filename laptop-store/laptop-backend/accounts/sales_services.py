"""UC03/06. All mutations lock actor then order then products (PK order)."""
import hashlib
import json
import secrets
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework.exceptions import ValidationError, NotFound, PermissionDenied
from .models import (Order, OrderItem, OrderSale, Coupon, Promotion, PaymentLink,
                     Product, InventoryBatch, ProductSerial, OrderAllocation, CartItem)
from .commerce_services import Conflict, lock_user, lock_products, require_stock, products_by_sku
from .commerce_serializers import MAX_TOTAL
from .rbac import has_scope
from .warehouse_services import stock_row, move_stock


def coupon_quote(user, code, subtotal, lock=False):
    code = code.strip().upper()
    if not code: return None, 0
    # Promotion first, then coupon. Re-read coupon under lock after lookup.
    initial = Coupon.objects.filter(code=code).first()
    if not initial: raise ValidationError("Mã giảm giá không tồn tại.")
    promotions = Promotion.objects.select_for_update() if lock else Promotion.objects
    promo = promotions.get(pk=initial.promotion_id)
    coupons = Coupon.objects.select_for_update() if lock else Coupon.objects
    coupon = coupons.filter(pk=initial.pk, promotion=promo, code=code).first()
    now = timezone.now()
    if not coupon or not coupon.is_active or not promo.is_active or not promo.starts_at <= now < promo.ends_at:
        raise ValidationError("Mã giảm giá không còn hiệu lực.")
    if subtotal < coupon.min_total: raise ValidationError("Đơn chưa đạt giá trị tối thiểu.")
    used = OrderSale.objects.filter(coupon=coupon).exclude(order__status=Order.Status.CANCELLED)
    # Locking read sees committed uses even on a database configured REPEATABLE READ.
    if lock:
        owners = list(used.select_for_update().values_list("owner_id", flat=True))
        uses, mine = len(owners), owners.count(user.pk)
    else:
        uses, mine = used.count(), used.filter(owner=user).count()
    if coupon.max_uses and uses >= coupon.max_uses: raise ValidationError("Mã đã hết lượt sử dụng.")
    if coupon.per_user and mine >= coupon.per_user: raise ValidationError("Bạn đã hết lượt sử dụng mã.")
    discount = subtotal * coupon.value // 100 if coupon.kind == "percent" else coupon.value
    return coupon, min(subtotal, discount)


def quote_cart(user, code):
    rows = list(CartItem.objects.filter(user=user).select_related("product__model__brand", "product__model__category"))
    if not rows: raise ValidationError("Giỏ hàng đang trống.")
    for row in rows: require_stock(row.product, row.quantity)
    subtotal = sum(int(r.product.price)*r.quantity for r in rows)
    if subtotal > MAX_TOTAL: raise ValidationError("Tổng tiền vượt giới hạn.")
    coupon, discount = coupon_quote(user, code, subtotal)
    return {"subtotal":subtotal,"discount":discount,"total_amount":subtotal-discount,"coupon_code":coupon.code if coupon else ""}


def fingerprint(fields, channel):
    return hashlib.sha256(json.dumps({"channel":channel, **fields}, sort_keys=True, ensure_ascii=False, separators=(",", ":"), default=str).encode()).hexdigest()


def replay(user, fields, channel):
    key = fields.get("checkout_key")
    if not key: return None
    sale = OrderSale.objects.filter(owner=user, checkout_key=key).select_related("order").first()
    if sale:
        if sale.request_hash != fingerprint(fields, channel): raise Conflict("Mã giao dịch đã dùng cho dữ liệu khác.")
        return sale.order
    return None


def new_order(user, fields, products, quantities, channel="online"):
    subtotal = sum(int(p.price)*quantities[p.pk] for p in products)
    if subtotal > MAX_TOTAL: raise ValidationError("Tổng tiền vượt giới hạn.")
    coupon, discount = coupon_quote(user, fields.get("coupon_code", ""), subtotal, lock=True)
    total = subtotal - discount
    if coupon and "expected_total" not in fields: raise ValidationError("Cần xác nhận tổng tiền sau giảm giá.")
    if "expected_total" in fields and fields["expected_total"] != total: raise Conflict("Giá hoặc ưu đãi đã thay đổi. Vui lòng xác nhận lại.")
    method = fields["payment_method"]
    if method == "PAYOS":
        from .payos_gateway import configured
        if not configured(): raise ValidationError("PayOS chưa được cấu hình.")
        if not 0 < total <= 2147483647: raise ValidationError("Số tiền PayOS không hợp lệ; chọn COD.")
        if not fields.get("checkout_key"): raise ValidationError("Thiếu mã giao dịch PayOS.")
    order = Order.objects.create(user=user, total_amount=total, **{k:fields[k] for k in ("receiver_name","phone","address","note","payment_method") if k in fields})
    OrderSale.objects.create(order=order, owner=user, channel=channel, subtotal=subtotal, discount=discount, coupon=coupon, coupon_code=coupon.code if coupon else "", checkout_key=fields.get("checkout_key"), request_hash=fingerprint(fields,channel))
    if method == "PAYOS":
        PaymentLink.objects.create(order=order, order_code=secrets.randbelow(899999999999999)+100000000000000)
    for p in products:
        qty = quantities[p.pk]
        move_stock(p,user,"Reserve",reserved=qty,order=order,reason="Giữ hàng cho đơn")
        OrderItem.objects.create(order=order,product=p,product_sku=p.sku,product_name=p.name,unit_price=p.price,quantity=qty)
    return order


def locked_order(actor, order_id):
    lock_user(actor)
    if not has_scope(actor,"orders.manage"): raise PermissionDenied("Không có quyền xử lý đơn.")
    order = Order.objects.select_for_update().filter(pk=order_id).first()
    if not order: raise NotFound("Không tìm thấy đơn.")
    return order


def allocate(order, serials):
    """Reserve concrete units when shipping; physical counts change at completion only."""
    lines = list(order.items.order_by("product_id"))
    if not lines: raise Conflict("Đơn không có sản phẩm.")
    products = {p.pk:p for p in lock_products(Product.objects.filter(pk__in=[r.product_id for r in lines]))}
    requested = set(serials)
    for line in lines:
        p = products[line.product_id]
        row = stock_row(p)
        if row.reserved_quantity < line.quantity: raise Conflict("Thiếu hàng giữ.")
        batches = list(InventoryBatch.objects.select_for_update().filter(detail__product=p).order_by("received_at","pk"))
        # Existing allocations on other shipping orders remain physically in stock.
        busy = OrderAllocation.objects.filter(line__product=p,line__order__status=Order.Status.SHIPPING,serial__isnull=True).exclude(line__order=order)
        remaining = line.quantity
        candidates = list(ProductSerial.objects.select_for_update().filter(batch__in=batches,status="Available").order_by("batch__received_at","pk"))
        explicit = [s for s in candidates if s.serial_number in requested]
        if len(explicit)>remaining: raise ValidationError("Số serial vượt số máy trong đơn.")
        for s in explicit:
            OrderAllocation.objects.create(line=line,batch_id=s.batch_id,serial=s,quantity=1)
            s.status="Reserved";s.save(update_fields=["status"]);requested.remove(s.serial_number);remaining-=1
        # Auto-allocate other known serials first (FIFO). Never export known units anonymously.
        for s in candidates:
            if remaining == 0: break
            if s in explicit: continue
            OrderAllocation.objects.create(line=line,batch_id=s.batch_id,serial=s,quantity=1)
            s.status="Reserved";s.save(update_fields=["status"]);remaining-=1
        for b in batches:
            if remaining == 0: break
            known = b.serials.exclude(status="Sold").count()
            held = busy.filter(batch=b).aggregate(n=Sum("quantity"))["n"] or 0
            free = b.remaining_quantity-known-held
            if free < 0: raise Conflict("Lô hàng không đồng nhất.")
            take = min(remaining,free)
            if take: OrderAllocation.objects.create(line=line,batch=b,quantity=take);remaining-=take
        opening = row.quantity_on_hand-sum(b.remaining_quantity for b in batches)-(busy.filter(batch__isnull=True).aggregate(n=Sum("quantity"))["n"] or 0)
        if opening < 0 or remaining > opening: raise Conflict("Không đủ máy/lô để gán cho đơn.")
        if remaining: OrderAllocation.objects.create(line=line,quantity=remaining)
    if requested: raise ValidationError("Serial không thuộc đơn hoặc không còn khả dụng.")


def fulfill(order, actor):
    lines = list(order.items.order_by("product_id"))
    products = {p.pk:p for p in lock_products(Product.objects.filter(pk__in=[r.product_id for r in lines]))}
    # Old shipping orders from migration 0007 have no allocations.
    if not OrderAllocation.objects.filter(line__order=order).exists(): allocate(order, [])
    for line in lines:
        allocations = list(line.allocations.select_related("batch","serial"))
        if sum(a.quantity for a in allocations)!=line.quantity: raise Conflict("Thiếu dữ liệu gán máy.")
        for a in allocations:
            if a.batch_id:
                b = InventoryBatch.objects.select_for_update().get(pk=a.batch_id)
                if b.detail.product_id != line.product_id or b.remaining_quantity < a.quantity: raise Conflict("Lô không đủ tồn.")
                b.remaining_quantity-=a.quantity;b.save(update_fields=["remaining_quantity"])
            if a.serial_id:
                s = ProductSerial.objects.select_for_update().get(pk=a.serial_id)
                if s.status!="Reserved" or s.batch_id!=a.batch_id: raise Conflict("Serial không còn hợp lệ.")
                s.status="Sold";s.save(update_fields=["status"])
        move_stock(products[line.product_id],actor,"Fulfill",on_hand=-line.quantity,reserved=-line.quantity,order=order,reason="Hoàn tất đơn, xuất kho")


@transaction.atomic
def transition(actor, order_id, action, serials=()):
    order=locked_order(actor,order_id)
    if action=="confirm":
        if order.status!=Order.Status.PENDING: raise Conflict("Chỉ xác nhận đơn chờ xử lý.")
        order.status=Order.Status.CONFIRMED
    elif action=="paid":
        if order.payment_method!="COD" or order.status in (Order.Status.CANCELLED,Order.Status.COMPLETED): raise Conflict("Chỉ xác nhận thu tiền COD hợp lệ.")
        order.payment_status=Order.PaymentStatus.PAID
    elif action=="ship":
        if order.status!=Order.Status.CONFIRMED: raise Conflict("Chỉ giao đơn đã xác nhận.")
        if order.payment_method=="PAYOS" and order.payment_status!="paid": raise Conflict("PayOS chưa thanh toán.")
        allocate(order,serials);order.status=Order.Status.SHIPPING
    elif action=="complete":
        if order.status!=Order.Status.SHIPPING or order.payment_status!="paid": raise Conflict("Chỉ hoàn tất đơn đang giao đã thanh toán.")
        fulfill(order,actor);order.status=Order.Status.COMPLETED
    else: raise ValidationError("Thao tác không hợp lệ.")
    order.save(update_fields=["status","payment_status"])
    return order


@transaction.atomic
def pos_sale(actor, fields):
    lock_user(actor)
    if not has_scope(actor,"orders.manage"): raise PermissionDenied("Không có quyền bán hàng.")
    existing = replay(actor,fields,"pos")
    if existing: return existing
    rows = {r["productId"]:r["quantity"] for r in fields["items"]}
    products = products_by_sku(rows,lock=True)
    if len(products)!=len(rows): raise NotFound("SKU không tồn tại.")
    for sku,p in products.items(): require_stock(p,rows[sku],checkout=True)
    order=new_order(actor,fields,list(products.values()),{p.pk:rows[sku] for sku,p in products.items()},"pos")
    order.payment_status="paid";allocate(order,[]);fulfill(order,actor);order.status="completed";order.save(update_fields=["status","payment_status"])
    return order
