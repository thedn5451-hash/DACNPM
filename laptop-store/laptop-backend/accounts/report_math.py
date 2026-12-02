"""Pure, exact integer calculations shared by reports and their tests."""
from datetime import date, timedelta


def period_bounds(start, end, group):
    if start > end or (end - start).days > 3659:
        raise ValueError('Khoảng thời gian không hợp lệ (tối đa 3660 ngày).')
    if group not in ('day', 'month', 'year'):
        raise ValueError('Nhóm thời gian không hợp lệ.')
    if group == 'day' and (end - start).days > 365:
        raise ValueError('Nhóm theo ngày tối đa 366 ngày; hãy chọn tháng hoặc năm.')
    if end == date.max:
        raise ValueError('Ngày kết thúc vượt giới hạn.')
    return start, end + timedelta(days=1)


def period_key(day, group):
    return day.isoformat()[:{'day': 10, 'month': 7, 'year': 4}[group]]


def periods(start, end, group):
    result = {}
    while start <= end:
        result.setdefault(period_key(start, group), 0)
        start += timedelta(days=1)
    return result


def line_cost(quantity, product_id, allocations):
    """Each tuple: quantity, batch product ID (None for unbatched), unit cost."""
    if quantity <= 0 or sum(q for q, _, _ in allocations) != quantity:
        return None
    if any(q <= 0 or p != product_id or c is None or c < 0 for q, p, c in allocations):
        return None
    return sum(q * int(c) for q, _, c in allocations)


def gross_profit(revenue, costs):
    """Never impute missing cost, even for an order with some known allocations."""
    if not costs or any(c is None for c in costs):
        return None, None
    cost = sum(costs)
    return cost, revenue - cost


def safe_csv(value):
    if value is None:
        return ''
    if isinstance(value, str) and (value.lstrip().startswith(('=', '+', '-', '@')) or value.startswith(('\t', '\r', '\n'))):
        return "'" + value
    return value
