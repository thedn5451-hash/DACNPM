"""Application permissions. Only superusers administer the permission graph."""
from django.contrib.auth.models import Permission
from django.db.models import Q
from rest_framework.permissions import BasePermission

STAFF_PREFIX = "Staff: "
# Separate application permissions from Django Admin's built-in auth.change_user
# etc. This prevents delegated app roles from granting Django Admin privileges.
SCOPES = {
    "reports.read": ("rbac_reports_read", "Xem và xuất báo cáo UC09"),
    "dashboard.read": ("rbac_dashboard_read", "Xem dashboard"),
    "catalog.read": ("rbac_catalog_read", "Xem danh mục sản phẩm"),
    "catalog.write": ("rbac_catalog_write", "Quản lý danh mục sản phẩm"),
    "reviews.manage": ("rbac_reviews_manage", "Quản lý đánh giá"),
    "accounts.read": ("rbac_accounts_read", "Xem khách hàng"),
    "accounts.write": ("rbac_accounts_write", "Cập nhật khách hàng"),
    "inventory.read": ("rbac_inventory_read", "Xem kho"),
    "inventory.write": ("rbac_inventory_write", "Quản lý kho"),
    "pricing.read": ("rbac_pricing_read", "Xem giá"),
    "pricing.write": ("rbac_pricing_write", "Quản lý giá"),
    "promotions.manage": ("rbac_promotions_manage", "Quản lý khuyến mãi"),
    "orders.manage": ("rbac_orders_manage", "Xử lý đơn hàng (UC03)"),
}


def staff_groups():
    return Q(name="Employee") | Q(name__startswith=STAFF_PREFIX)


def is_staff_member(user):
    return bool(user.is_authenticated and user.is_active and (
        user.is_superuser or user.groups.filter(staff_groups()).exists()
    ))


def role_of(user):
    if user.is_superuser:
        return "Admin"
    if is_staff_member(user):
        return "Employee"
    return "Customer" if user.groups.filter(name="Customer").exists() else "Unassigned"


def permission_rows():
    by_code = {row.codename: row for row in Permission.objects.filter(
        content_type__app_label="accounts", content_type__model="product",
        codename__in=[data[0] for data in SCOPES.values()])}
    return {scope: by_code[data[0]] for scope, data in SCOPES.items() if data[0] in by_code}


def group_scopes(group):
    ids = set(group.permissions.values_list("pk", flat=True))
    return [key for key, row in permission_rows().items() if row.pk in ids]


def user_scopes(user):
    if not is_staff_member(user):
        return []
    if user.is_superuser:
        return list(SCOPES) + ["roles.manage"]
    # Only designated staff groups grant app permissions, not arbitrary auth groups.
    ids = set(user.groups.filter(staff_groups()).values_list("permissions__pk", flat=True))
    scopes = [key for key, row in permission_rows().items() if row.pk in ids]
    if "catalog.write" in scopes and "catalog.read" not in scopes:
        scopes.append("catalog.read")
    if "accounts.write" in scopes and "accounts.read" not in scopes:
        scopes.append("accounts.read")
    for prefix in ("inventory", "pricing"):
        if prefix + ".write" in scopes and prefix + ".read" not in scopes:
            scopes.append(prefix + ".read")
    return scopes


def has_scope(user, scope):
    return scope in user_scopes(user)


class CatalogPermission(BasePermission):
    def has_permission(self, request, view):
        return has_scope(request.user, "catalog.read" if request.method in ("GET", "HEAD", "OPTIONS") else "catalog.write")


class ReviewPermission(BasePermission):
    def has_permission(self, request, view):
        return has_scope(request.user, "reviews.manage")


class AccountPermission(BasePermission):
    def has_permission(self, request, view):
        return has_scope(request.user, "accounts.read" if request.method in ("GET", "HEAD", "OPTIONS") else "accounts.write")


class DashboardPermission(BasePermission):
    def has_permission(self, request, view):
        return has_scope(request.user, "dashboard.read")
