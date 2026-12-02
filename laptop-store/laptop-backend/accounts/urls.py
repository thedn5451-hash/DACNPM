
from django.urls import path, include
from .auth_security import SecureTokenObtainPairView, SecureTokenRefreshView
from rest_framework.routers import DefaultRouter
from .management_views import AdminRoleDetailView, PermissionListView
from .catalog_admin import AttributeViewSet, AttributeOptionViewSet, AttributeValueViewSet, AdminReviewViewSet
from .image_upload import ImageUploadView

from .views import (
    RegisterView,
    LoginView,
    AdminOnlyView,
    EmployeeOnlyView,
    CustomerOnlyView,
    ProfileView,
    ChangePasswordView,
    LogoutView,
    AdminUserView, AdminUserDetailView, AdminRoleView, AdminDashboardView,
    BrandViewSet, CategoryViewSet, ProductModelViewSet, ProductViewSet,
)

from .warehouse_views import (SupplierViewSet, ReceiptViewSet, StockViewSet, BatchViewSet, SerialViewSet, MovementViewSet, PolicyViewSet, PricingViewSet, PriceHistoryViewSet, PriceAlertViewSet)

from . import sales_views as sales
from .report_views import ReportView

router = DefaultRouter()
router.register("promotions", sales.PromotionViewSet, basename="promotion")
router.register("coupons", sales.CouponViewSet, basename="coupon")
for prefix, cls in [("suppliers", SupplierViewSet), ("purchase-receipts", ReceiptViewSet), ("stock", StockViewSet), ("batches", BatchViewSet), ("serials", SerialViewSet), ("inventory-transactions", MovementViewSet), ("price-policies", PolicyViewSet), ("pricing", PricingViewSet), ("price-history", PriceHistoryViewSet), ("price-alerts", PriceAlertViewSet)]:
    router.register(prefix, cls, basename=prefix)
router.register("brands", BrandViewSet, basename="brand")
router.register("categories", CategoryViewSet, basename="category")
router.register("product-models", ProductModelViewSet, basename="product-model")
router.register("products", ProductViewSet, basename="product")
router.register("attributes", AttributeViewSet, basename="attribute")
router.register("attribute-options", AttributeOptionViewSet, basename="attribute-option")
router.register("attribute-values", AttributeValueViewSet, basename="attribute-value")
router.register("reviews", AdminReviewViewSet, basename="admin-review")

urlpatterns = [
    # Đăng ký và đăng nhập
    path("register/", RegisterView.as_view(), name="register"),
    path("login/", LoginView.as_view(), name="login"),

    # JWT Authentication
    path("token/", SecureTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("token/refresh/", SecureTokenRefreshView.as_view(), name="token_refresh"),

    # Phân quyền
    path("admin-only/", AdminOnlyView.as_view(), name="admin_only"),
    path("employee-only/", EmployeeOnlyView.as_view(), name="employee_only"),
    path("customer-only/", CustomerOnlyView.as_view(), name="customer_only"),

    # Thông tin cá nhân
    path("profile/", ProfileView.as_view(), name="profile"),

    # Đổi mật khẩu
    path(
        "change-password/",
        ChangePasswordView.as_view(),
        name="change_password",
    ),

    # Đăng xuất
    path(
        "logout/",
        LogoutView.as_view(),
        name="logout",
    ),
    path("admin/users/", AdminUserView.as_view(), name="admin_users"),
    path("admin/users/<int:user_id>/", AdminUserDetailView.as_view(), name="admin_user_detail"),
    path("admin/roles/", AdminRoleView.as_view(), name="admin_roles"),
    path("admin/roles/<int:role_id>/", AdminRoleDetailView.as_view(), name="admin_role_detail"),
    path("admin/permissions/", PermissionListView.as_view(), name="admin_permissions"),
    path("admin/images/upload/", ImageUploadView.as_view(), name="admin_image_upload"),
    path("admin/orders/", sales.AdminOrdersView.as_view()),
    path("admin/orders/<int:order_id>/", sales.AdminOrderView.as_view()),
    path("admin/orders/<int:order_id>/serials/", sales.AdminSerialCandidatesView.as_view()),
    path("admin/orders/<int:order_id>/invoice/", sales.InvoiceView.as_view()),
    path("admin/orders/<int:order_id>/<str:action>/", sales.AdminOrderActionView.as_view()),
    path("admin/pos/", sales.AdminPOSView.as_view()),
    path("admin/reports/<str:report>/", ReportView.as_view()),
    path("admin/dashboard/", AdminDashboardView.as_view(), name="admin_dashboard"),
]

urlpatterns += [
    path("admin/", include(router.urls)),
]
