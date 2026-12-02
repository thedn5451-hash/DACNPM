"""Read-only integrity checks; run with business writers stopped for a stable snapshot."""
from collections import defaultdict
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction
from django.db.models import Sum, Count
from accounts.models import (Product, InventoryStock, InventoryBatch, InventoryTransaction,
    Order, OrderItem, OrderSale, OrderAllocation, ProductSerial, PaymentLink)


class Command(BaseCommand):
    help = "Kiểm tra nhất quán dữ liệu kho, đơn hàng, phân bổ và PayOS; không sửa dữ liệu."

    @transaction.atomic
    def handle(self, *args, **options):
        errors, warnings = [], []
        def error(message): errors.append(message)
        def warn(message): warnings.append(message)
        open_states = ("pending", "confirmed", "shipping")
        reserved = dict(OrderItem.objects.filter(order__status__in=open_states).values("product_id").annotate(n=Sum("quantity")).values_list("product_id", "n"))
        batch_totals = dict(InventoryBatch.objects.values("detail__product_id").annotate(n=Sum("remaining_quantity")).values_list("detail__product_id", "n"))
        stocks = {s.product_id: s for s in InventoryStock.objects.all()}
        latest = {}
        for row in InventoryTransaction.objects.order_by("product_id", "-created_at", "-pk").iterator():
            latest.setdefault(row.product_id, row)
        for p in Product.objects.all().iterator():
            s = stocks.get(p.pk)
            if not s:
                error(f"Product #{p.pk}: thiếu inventory_stock"); continue
            if p.stock != s.quantity_on_hand - s.reserved_quantity:
                error(f"Product #{p.pk}: stock != on_hand - reserved")
            if s.reserved_quantity != reserved.get(p.pk, 0):
                error(f"Product #{p.pk}: reserved khác tổng đơn mở")
            if batch_totals.get(p.pk, 0) > s.quantity_on_hand:
                error(f"Product #{p.pk}: số máy trong lô vượt tồn thực tế")
            move = latest.get(p.pk)
            if move and (move.on_hand_after, move.reserved_after) != (s.quantity_on_hand, s.reserved_quantity):
                error(f"Product #{p.pk}: nhật ký cuối khác tồn hiện tại")
            elif not move:
                warn(f"Product #{p.pk}: chưa có nhật ký kho")
        allocations = defaultdict(list)
        serial_allocations = {}
        for a in OrderAllocation.objects.select_related("batch__detail", "serial", "line__order").iterator():
            allocations[a.line_id].append(a)
            if a.batch_id and a.batch.detail.product_id != a.line.product_id:
                error(f"Allocation #{a.pk}: sai SKU của lô")
            if a.serial_id:
                serial_allocations[a.serial_id] = a
                expected = {"shipping": "Reserved", "completed": "Sold"}.get(a.line.order.status)
                if a.serial.batch_id != a.batch_id or a.quantity != 1 or expected != a.serial.status:
                    error(f"Allocation #{a.pk}: serial/lô/trạng thái không khớp")
        for serial in ProductSerial.objects.exclude(status="Available").iterator():
            if serial.pk not in serial_allocations:
                error(f"Serial #{serial.pk}: không có phân bổ")
        serial_counts = dict(ProductSerial.objects.exclude(status="Sold").values("batch_id").annotate(n=Count("pk")).values_list("batch_id", "n"))
        for batch in InventoryBatch.objects.all().iterator():
            if serial_counts.get(batch.pk, 0) > batch.remaining_quantity:
                error(f"Batch #{batch.pk}: serial chưa bán vượt số máy còn lại")
        lines = defaultdict(list)
        for line in OrderItem.objects.all().iterator(): lines[line.order_id].append(line)
        sales = {s.order_id: s for s in OrderSale.objects.all()}
        payments = {p.order_id: p for p in PaymentLink.objects.all()}
        for order in Order.objects.all().iterator():
            own_lines = lines[order.pk]
            sale = sales.get(order.pk)
            subtotal = sum(int(line.unit_price) * line.quantity for line in own_lines)
            if not own_lines or subtotal - (sale.discount if sale else 0) != int(order.total_amount):
                error(f"Order #{order.pk}: chi tiết/tổng tiền không khớp")
            if sale and (sale.owner_id != order.user_id or sale.subtotal != subtotal):
                error(f"Order #{order.pk}: snapshot bán hàng không khớp")
            if order.status == "completed" and order.payment_status != "paid":
                error(f"Order #{order.pk}: hoàn thành nhưng chưa thanh toán")
            for line in own_lines:
                allocated = sum(a.quantity for a in allocations[line.pk])
                if order.status in ("shipping", "completed") and allocated != line.quantity:
                    if not allocated and not sale:
                        warn(f"Order #{order.pk}: đơn legacy chưa có phân bổ máy")
                    else:
                        error(f"Order #{order.pk}: số máy phân bổ không khớp")
                elif order.status not in ("shipping", "completed") and allocated:
                    error(f"Order #{order.pk}: phân bổ ngoài trạng thái cho phép")
            link = payments.get(order.pk)
            if order.payment_method == "PAYOS":
                if not link or (order.payment_status == "paid" and (link.provider_status != "PAID" or not link.paid_at)):
                    error(f"Order #{order.pk}: PayOS cần đối soát")
            elif link:
                error(f"Order #{order.pk}: COD có link PayOS")
        if connection.vendor == "sqlite":
            with connection.cursor() as cursor:
                cursor.execute("PRAGMA foreign_key_check")
                for table, rowid, _, _ in cursor.fetchall():
                    error(f"FK: {table} row {rowid}")
        for message in warnings: self.stdout.write("WARN " + message)
        for message in errors: self.stdout.write("ERROR " + message)
        self.stdout.write(f"Audit: {len(errors)} errors, {len(warnings)} warnings; read-only.")
        if errors: raise CommandError("Phát hiện sai lệch; sao lưu và đối soát thủ công, không tự sửa.")
