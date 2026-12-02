"""UC09 read-only reports. Monetary values are exact VND integer strings on JSON."""
import csv
from collections import defaultdict
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo
from django.db import transaction
from django.db.models import OuterRef, Subquery, Prefetch
from django.http import HttpResponse
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import (Order, OrderItem, OrderAllocation, InventoryTransaction,
                     PurchaseReceiptDetail, InventoryStock, InventoryBatch, Product, PricePolicy)
from .rbac import has_scope
from .report_math import period_bounds, period_key, periods, line_cost, gross_profit, safe_csv

TZ = ZoneInfo('Asia/Ho_Chi_Minh')
LIMIT = 10000


class ReportsPermission(BasePermission):
    def has_permission(self, request, view):
        return has_scope(request.user, 'reports.read')


def filters(params):
    today = timezone.now().astimezone(TZ).date()
    try:
        start = date.fromisoformat(params.get('start', today.replace(day=1).isoformat()))
        end = date.fromisoformat(params.get('end', today.isoformat()))
        group = params.get('group', 'day')
        a, b = period_bounds(start, end, group)
    except (ValueError, TypeError, OverflowError) as exc:
        raise ValidationError({'period': str(exc)}) from exc
    method = params.get('method', '')
    channel = params.get('channel', '')
    if method not in ('', 'COD', 'PAYOS') or channel not in ('', 'online', 'pos'):
        raise ValidationError('Kênh bán hoặc phương thức thanh toán không hợp lệ.')
    return start, end, group, datetime.combine(a, time.min, TZ), datetime.combine(b, time.min, TZ), method, channel


def bounded(qs):
    rows = list(qs[:LIMIT + 1])
    if len(rows) > LIMIT:
        raise ValidationError('Báo cáo vượt 10.000 dòng nguồn. Hãy thu hẹp bộ lọc; không trả tổng bị cắt.')
    return rows


def money(n):
    return None if n is None else str(int(n))


def sales_report(params):
    start, end, group, a, b, method, channel = filters(params)
    # Completion time is the final Fulfill movement, written atomically with status.
    # Old completed orders with no movement cannot be assigned an invented date.
    moves = InventoryTransaction.objects.filter(order_id=OuterRef('pk'), kind='Fulfill').order_by('-created_at', '-pk')
    base = Order.objects.all()
    if method:
        base = base.filter(payment_method=method)
    if channel == 'pos':
        base = base.filter(sale__channel='pos')
    elif channel == 'online':
        from django.db.models import Q
        base = base.filter(Q(sale__channel='online') | Q(sale__isnull=True))
    completed = base.filter(status=Order.Status.COMPLETED).annotate(completed_at=Subquery(moves.values('created_at')[:1]))
    # Deliberately keep paid-but-not-completed orders out of recognized revenue.
    unknown_date = completed.filter(completed_at__isnull=True).count()
    completed = completed.filter(completed_at__gte=a, completed_at__lt=b)
    allocations = OrderAllocation.objects.select_related('batch__detail')
    lines = OrderItem.objects.prefetch_related(Prefetch('allocations', queryset=allocations))
    orders = bounded(completed.select_related('sale__coupon__promotion').prefetch_related(Prefetch('items', queryset=lines)).order_by('completed_at', 'pk'))
    series = periods(start, end, group)
    top = defaultdict(lambda: {'quantity': 0, 'gross': 0, 'sku': '', 'name': ''})
    promos = defaultdict(lambda: {'orders': 0, 'discount': 0, 'revenue': 0})
    rows = []
    revenue = costed_revenue = known_cost = known_profit = costed_orders = units = discounts = 0
    for order in orders:
        sale = getattr(order, 'sale', None)
        total = int(order.total_amount)
        discount = int(sale.discount) if sale else 0
        subtotal = int(sale.subtotal) if sale else total
        items = list(order.items.all())
        costs = []
        qty = 0
        for line in items:
            qty += line.quantity
            costs.append(line_cost(line.quantity, line.product_id, [(x.quantity, x.batch.detail.product_id if x.batch_id else None, x.batch.detail.unit_cost if x.batch_id else None) for x in line.allocations.all()]))
            entry = top[line.product_id]
            entry['quantity'] += line.quantity
            entry['gross'] += line.quantity * int(line.unit_price)
            # Keep a stable product key across SKU/name edits; display latest sale snapshot.
            entry['sku'] = line.product_sku; entry['name'] = line.product_name
        cost, profit = gross_profit(total, costs)
        if cost is not None:
            costed_orders += 1; costed_revenue += total; known_cost += cost; known_profit += profit
        revenue += total; discounts += discount; units += qty
        day = order.completed_at.astimezone(TZ).date()
        series[period_key(day, group)] += total
        if sale and sale.coupon_code:
            key = (sale.coupon_id, sale.coupon_code, sale.coupon.promotion.name if sale.coupon_id else '')
            promos[key]['orders'] += 1; promos[key]['discount'] += discount; promos[key]['revenue'] += total
        rows.append({'id': order.pk, 'date': day.isoformat(), 'channel': sale.channel if sale else 'online', 'method': order.payment_method, 'payment_status': order.payment_status, 'units': qty, 'subtotal': money(subtotal), 'discount': money(discount), 'revenue': money(total), 'cost': money(cost), 'profit': money(profit), 'coupon': sale.coupon_code if sale else ''})
    # Cohort of orders created during the requested period, independent from completion dates.
    cohort = base.filter(created_at__gte=a, created_at__lt=b)
    statuses = {s: 0 for s, _ in Order.Status.choices}
    payment_groups = defaultdict(lambda: {'orders': 0, 'value': 0})
    for row in bounded(cohort.values('status', 'payment_method', 'payment_status', 'total_amount').order_by('pk')):
        statuses[row['status']] += 1
        if row['status'] == Order.Status.CANCELLED:
            continue
        entry = payment_groups[(row['payment_method'], row['payment_status'])]
        entry['orders'] += 1; entry['value'] += int(row['total_amount'])
    payments = [{'id': method + '-' + status, 'method': method, 'status': status, 'orders': value['orders'], 'value': money(value['value'])} for (method, status), value in sorted(payment_groups.items())]
    paid_value = sum(v['value'] for (_, status), v in payment_groups.items() if status == 'paid')
    unpaid_value = sum(v['value'] for (_, status), v in payment_groups.items() if status == 'unpaid')
    top_rows = [{'id': key, 'sku': val['sku'], 'name': val['name'], 'quantity': val['quantity'], 'gross': money(val['gross'])} for key, val in sorted(top.items(), key=lambda p: (-p[1]['quantity'], p[0]))]
    promo_rows = [{'id': i, 'code': key[1], 'promotion': key[2], 'orders': val['orders'], 'discount': money(val['discount']), 'revenue': money(val['revenue'])} for i, (key, val) in enumerate(sorted(promos.items(), key=lambda p: (-p[1]['revenue'], p[0][1])), 1)]
    return {'period': {'start': start.isoformat(), 'end': end.isoformat(), 'group': group, 'timezone': str(TZ)}, 'summary': {'revenue': money(revenue), 'completed_orders': len(rows), 'units': units, 'discount': money(discounts), 'costed_orders': costed_orders, 'costed_revenue': money(costed_revenue), 'known_cost': money(known_cost) if costed_orders else None, 'known_profit': money(known_profit) if costed_orders else None, 'unknown_cost_orders': len(rows)-costed_orders, 'unknown_completion_date_all_time': unknown_date, 'created_orders': sum(statuses.values()), 'paid_order_value': money(paid_value), 'unpaid_order_value': money(unpaid_value)}, 'series': [{'period': k, 'revenue': money(v)} for k, v in series.items()], 'statuses': statuses, 'payments': payments, 'top_products': top_rows, 'promotions': promo_rows, 'rows': rows}


def purchase_report(params):
    start, end, group, a, b, _, _ = filters(params)
    details = bounded(PurchaseReceiptDetail.objects.filter(receipt__status='Confirmed', receipt__confirmed_at__gte=a, receipt__confirmed_at__lt=b).select_related('receipt__supplier', 'product').order_by('receipt__confirmed_at', 'pk'))
    rows = []; series = periods(start, end, group); units = total = 0; receipts = set()
    for d in details:
        day = d.receipt.confirmed_at.astimezone(TZ).date(); value = d.quantity * int(d.unit_cost)
        receipts.add(d.receipt_id); units += d.quantity; total += value; series[period_key(day, group)] += value
        rows.append({'id': d.pk, 'receipt': d.receipt.receipt_code, 'date': day.isoformat(), 'supplier': d.receipt.supplier.name, 'sku': d.product.sku, 'quantity': d.quantity, 'unit_cost': money(d.unit_cost), 'value': money(value)})
    return {'summary': {'receipts': len(receipts), 'units': units, 'total': money(total)}, 'series': [{'period': k, 'value': money(v)} for k, v in series.items()], 'rows': rows}


def stock_report():
    # Current snapshot, never imply a historical stock balance from today's rows.
    now = timezone.now(); today = now.astimezone(TZ).date()
    products = bounded(Product.objects.select_related('model__category', 'inventory_stock').order_by('sku'))
    batches = bounded(InventoryBatch.objects.filter(remaining_quantity__gt=0).select_related('detail__product__model').order_by('received_at', 'pk'))
    policies = {p.category_id: p.slow_moving_days for p in PricePolicy.objects.order_by('-pk')}
    batch_qty = defaultdict(int); slow = []; unknown_policy = 0; batch_value = 0
    for batch in batches:
        p = batch.detail.product
        batch_qty[p.pk] += batch.remaining_quantity
        batch_value += batch.remaining_quantity * int(batch.detail.unit_cost)
        days = (today - batch.received_at.astimezone(TZ).date()).days
        threshold = policies.get(p.model.category_id, policies.get(None))
        if threshold is None:
            unknown_policy += 1
        elif days >= threshold:
            slow.append({'id': batch.pk, 'sku': p.sku, 'batch': batch.batch_code, 'received': batch.received_at.astimezone(TZ).date().isoformat(), 'days': days, 'threshold': threshold, 'remaining': batch.remaining_quantity})
    rows = []; missing = 0
    for p in products:
        stock = getattr(p, 'inventory_stock', None)
        if stock is None:
            missing += 1
            on_hand = reserved = available = reorder = opening = None; low = False
        else:
            on_hand = stock.quantity_on_hand; reserved = stock.reserved_quantity; available = on_hand-reserved; reorder = stock.reorder_level; opening = on_hand-batch_qty[p.pk]; low = available <= reorder
        rows.append({'id': p.pk, 'sku': p.sku, 'name': p.name, 'category': p.model.category.name, 'active': p.is_active, 'on_hand': on_hand, 'reserved': reserved, 'available': available, 'published_stock': p.stock, 'opening': opening, 'reorder': reorder, 'low': low, 'inconsistent': stock is None or available != p.stock or opening < 0})
    return {'as_of': now.isoformat(), 'summary': {'products': len(rows), 'on_hand': sum(x['on_hand'] or 0 for x in rows), 'reserved': sum(x['reserved'] or 0 for x in rows), 'available': sum(x['available'] or 0 for x in rows), 'low_stock': sum(x['low'] for x in rows), 'missing_stock': missing, 'inconsistent': sum(x['inconsistent'] for x in rows), 'slow_batches': len(slow), 'unknown_policy_batches': unknown_policy, 'known_batch_value': money(batch_value)}, 'rows': rows, 'slow': slow}


SALES_COLS = [('id','Mã đơn'),('date','Ngày hoàn tất'),('channel','Kênh'),('method','Thanh toán'),('payment_status','Trạng thái thanh toán'),('units','Số máy'),('subtotal','Tạm tính (VND)'),('discount','Giảm (VND)'),('revenue','Doanh thu (VND)'),('cost','Giá vốn (VND)'),('profit','Lợi nhuận gộp (VND)'),('coupon','Mã giảm')]
PURCHASE_COLS = [('receipt','Phiếu'),('date','Ngày nhận'),('supplier','Nhà cung cấp'),('sku','SKU'),('quantity','Số lượng'),('unit_cost','Giá nhập (VND)'),('value','Thành tiền (VND)')]
STOCK_COLS = [('sku','SKU'),('name','Tên'),('category','Danh mục'),('on_hand','Tồn thực tế'),('reserved','Giữ'),('available','Có thể bán'),('opening','Chưa phân lô'),('reorder','Mức đặt lại'),('inconsistent','Không nhất quán')]


class ReportView(APIView):
    permission_classes = [ReportsPermission]

    @transaction.atomic
    def get(self, request, report):
        builders = {'sales': sales_report, 'purchases': purchase_report, 'stock': lambda _: stock_report()}
        if report not in builders:
            from rest_framework.exceptions import NotFound
            raise NotFound()
        data = builders[report](request.query_params)
        # Explicit format selector avoids DRF's reserved ?format=csv parameter.
        export = request.query_params.get('export', '')
        if not export:
            return Response(data)
        if export != 'csv':
            raise ValidationError('Chỉ hỗ trợ CSV.')
        response = HttpResponse(content_type='text/csv; charset=utf-8')
        response['Content-Disposition'] = f'attachment; filename="laptopstore-{report}.csv"'
        response.write('\ufeff')
        cols = {'sales': SALES_COLS, 'purchases': PURCHASE_COLS, 'stock': STOCK_COLS}[report]
        writer = csv.writer(response)
        writer.writerow([label for _, label in cols])
        monetary = {'subtotal','discount','revenue','cost','profit','unit_cost','value'}
        for row in data['rows']:
            writer.writerow([safe_csv(int(row[key]) if key in monetary and row[key] is not None else row[key]) for key, _ in cols])
        return response
