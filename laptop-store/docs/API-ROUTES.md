# Danh mục route thực tế (trích từ Django URL resolver)

Cú pháp regex giữ nguyên để không suy đoán URL; HEAD/OPTIONS và suffix format được bỏ khỏi bảng. Django Admin mặc định không được liệt kê. Tên permission là class thực tế, một số class kiểm tra động theo method/action. Xem API.md để biết payload và quy tắc.

| Path/pattern | Method | View | Quyền khai báo |
|---|---|---|---|
| `/api/^cart/quote/?$` | POST | `QuoteView` | IsAuthenticated |
| `/api/^orders/(?P<order_id>[1-9][0-9]{0,17})/payment/?$` | POST | `PaymentView` | IsAuthenticated |
| `/api/^orders/(?P<order_id>[1-9][0-9]{0,17})/payment/status/?$` | POST | `PaymentStatusView` | IsAuthenticated |
| `/api/^payments/payos/webhook/?$` | POST | `WebhookView` | AllowAny |
| `/api/^cart/?$` | GET, DELETE | `CartView` | IsAuthenticated |
| `/api/^cart/preview/?$` | POST | `CartPreviewView` | AllowAny |
| `/api/^cart/merge/?$` | POST | `CartMergeView` | IsAuthenticated |
| `/api/^cart/items/?$` | POST | `CartItemsView` | IsAuthenticated |
| `/api/^cart/items/(?P<sku>.+?)$` | PUT, DELETE | `CartItemView` | IsAuthenticated |
| `/api/^orders/?$` | GET, POST | `OrdersView` | IsAuthenticated |
| `/api/^orders/(?P<order_id>[1-9][0-9]{0,17})/?$` | GET | `OrderDetailView` | IsAuthenticated |
| `/api/^products/(?P<sku>[^/]+)/reviews/?$` | GET, POST | `ProductReviewsView` | IsAuthenticated |
| `/api/accounts/register/` | POST | `RegisterView` | AllowAny |
| `/api/accounts/login/` | POST | `LoginView` | AllowAny |
| `/api/accounts/token/` | POST | `SecureTokenObtainPairView` | DRF mặc định |
| `/api/accounts/token/refresh/` | POST | `SecureTokenRefreshView` | DRF mặc định |
| `/api/accounts/admin-only/` | GET | `AdminOnlyView` | IsAdmin |
| `/api/accounts/employee-only/` | GET | `EmployeeOnlyView` | IsEmployee |
| `/api/accounts/customer-only/` | GET | `CustomerOnlyView` | IsCustomer |
| `/api/accounts/profile/` | GET, PATCH | `ProfileView` | IsAuthenticated |
| `/api/accounts/change-password/` | POST | `ChangePasswordView` | IsAuthenticated |
| `/api/accounts/logout/` | POST | `LogoutView` | IsAuthenticated |
| `/api/accounts/admin/users/` | GET, POST | `AdminUserView` | AccountPermission |
| `/api/accounts/admin/users/<int:user_id>/` | PATCH, DELETE | `AdminUserDetailView` | AccountPermission |
| `/api/accounts/admin/roles/` | GET, POST | `AdminRoleView` | IsAdmin |
| `/api/accounts/admin/roles/<int:role_id>/` | PATCH, DELETE | `AdminRoleDetailView` | IsAdmin |
| `/api/accounts/admin/permissions/` | GET | `PermissionListView` | IsAdmin |
| `/api/accounts/admin/images/upload/` | POST | `ImageUploadView` | CatalogPermission |
| `/api/accounts/admin/orders/` | GET | `AdminOrdersView` | ScopePermission |
| `/api/accounts/admin/orders/<int:order_id>/` | GET | `AdminOrderView` | ScopePermission |
| `/api/accounts/admin/orders/<int:order_id>/serials/` | GET | `AdminSerialCandidatesView` | ScopePermission |
| `/api/accounts/admin/orders/<int:order_id>/invoice/` | GET | `InvoiceView` | ScopePermission |
| `/api/accounts/admin/orders/<int:order_id>/<str:action>/` | POST | `AdminOrderActionView` | ScopePermission |
| `/api/accounts/admin/pos/` | GET, POST | `AdminPOSView` | ScopePermission |
| `/api/accounts/admin/reports/<str:report>/` | GET | `ReportView` | ReportsPermission |
| `/api/accounts/admin/dashboard/` | GET | `AdminDashboardView` | DashboardPermission |
| `/api/accounts/admin/^promotions/$` | GET, POST | `PromotionViewSet` | ScopePermission |
| `/api/accounts/admin/^promotions/(?P<pk>[^/.]+)/$` | GET, PUT, PATCH, DELETE | `PromotionViewSet` | ScopePermission |
| `/api/accounts/admin/^coupons/$` | GET, POST | `CouponViewSet` | ScopePermission |
| `/api/accounts/admin/^coupons/(?P<pk>[^/.]+)/$` | GET, PUT, PATCH, DELETE | `CouponViewSet` | ScopePermission |
| `/api/accounts/admin/^suppliers/$` | GET, POST | `SupplierViewSet` | InventoryPermission |
| `/api/accounts/admin/^suppliers/(?P<pk>[^/.]+)/$` | GET, PUT, PATCH, DELETE | `SupplierViewSet` | InventoryPermission |
| `/api/accounts/admin/^purchase-receipts/$` | GET, POST | `ReceiptViewSet` | InventoryPermission |
| `/api/accounts/admin/^purchase-receipts/(?P<pk>[^/.]+)/$` | GET, PUT, PATCH | `ReceiptViewSet` | InventoryPermission |
| `/api/accounts/admin/^purchase-receipts/(?P<pk>[^/.]+)/cancel/$` | POST | `ReceiptViewSet` | InventoryPermission |
| `/api/accounts/admin/^purchase-receipts/(?P<pk>[^/.]+)/confirm/$` | POST | `ReceiptViewSet` | InventoryPermission |
| `/api/accounts/admin/^stock/$` | GET | `StockViewSet` | InventoryPermission |
| `/api/accounts/admin/^stock/products/$` | GET | `StockViewSet` | InventoryPermission |
| `/api/accounts/admin/^stock/(?P<pk>[^/.]+)/$` | GET | `StockViewSet` | InventoryPermission |
| `/api/accounts/admin/^stock/(?P<pk>[^/.]+)/reorder/$` | POST | `StockViewSet` | InventoryPermission |
| `/api/accounts/admin/^batches/$` | GET | `BatchViewSet` | InventoryPermission |
| `/api/accounts/admin/^batches/(?P<pk>[^/.]+)/$` | GET, PATCH | `BatchViewSet` | InventoryPermission |
| `/api/accounts/admin/^batches/(?P<pk>[^/.]+)/serials/$` | POST | `BatchViewSet` | InventoryPermission |
| `/api/accounts/admin/^serials/$` | GET | `SerialViewSet` | InventoryPermission |
| `/api/accounts/admin/^serials/(?P<pk>[^/.]+)/$` | GET | `SerialViewSet` | InventoryPermission |
| `/api/accounts/admin/^inventory-transactions/$` | GET | `MovementViewSet` | InventoryPermission |
| `/api/accounts/admin/^inventory-transactions/(?P<pk>[^/.]+)/$` | GET | `MovementViewSet` | InventoryPermission |
| `/api/accounts/admin/^price-policies/$` | GET, POST | `PolicyViewSet` | PricingPermission |
| `/api/accounts/admin/^price-policies/categories/$` | GET | `PolicyViewSet` | PricingPermission |
| `/api/accounts/admin/^price-policies/(?P<pk>[^/.]+)/$` | GET, PUT, PATCH, DELETE | `PolicyViewSet` | PricingPermission |
| `/api/accounts/admin/^pricing/$` | GET | `PricingViewSet` | PricingPermission |
| `/api/accounts/admin/^pricing/(?P<pk>[^/.]+)/$` | GET | `PricingViewSet` | PricingPermission |
| `/api/accounts/admin/^pricing/(?P<pk>[^/.]+)/adjust/$` | POST | `PricingViewSet` | PricingPermission |
| `/api/accounts/admin/^pricing/(?P<pk>[^/.]+)/evaluate/$` | POST | `PricingViewSet` | PricingPermission |
| `/api/accounts/admin/^price-history/$` | GET | `PriceHistoryViewSet` | PricingPermission |
| `/api/accounts/admin/^price-history/(?P<pk>[^/.]+)/$` | GET | `PriceHistoryViewSet` | PricingPermission |
| `/api/accounts/admin/^price-alerts/$` | GET | `PriceAlertViewSet` | PricingPermission |
| `/api/accounts/admin/^price-alerts/(?P<pk>[^/.]+)/$` | GET | `PriceAlertViewSet` | PricingPermission |
| `/api/accounts/admin/^price-alerts/(?P<pk>[^/.]+)/resolve/$` | POST | `PriceAlertViewSet` | PricingPermission |
| `/api/accounts/admin/^brands/$` | GET, POST | `BrandViewSet` | CatalogPermission |
| `/api/accounts/admin/^brands/(?P<pk>[^/.]+)/$` | GET, PUT, PATCH, DELETE | `BrandViewSet` | CatalogPermission |
| `/api/accounts/admin/^categories/$` | GET, POST | `CategoryViewSet` | CatalogPermission |
| `/api/accounts/admin/^categories/(?P<pk>[^/.]+)/$` | GET, PUT, PATCH, DELETE | `CategoryViewSet` | CatalogPermission |
| `/api/accounts/admin/^product-models/$` | GET, POST | `ProductModelViewSet` | CatalogPermission |
| `/api/accounts/admin/^product-models/(?P<pk>[^/.]+)/$` | GET, PUT, PATCH, DELETE | `ProductModelViewSet` | CatalogPermission |
| `/api/accounts/admin/^products/$` | GET, POST | `ProductViewSet` | CatalogPermission |
| `/api/accounts/admin/^products/(?P<pk>[^/.]+)/$` | GET, PUT, PATCH, DELETE | `ProductViewSet` | CatalogPermission |
| `/api/accounts/admin/^attributes/$` | GET, POST | `AttributeViewSet` | CatalogPermission |
| `/api/accounts/admin/^attributes/(?P<pk>[^/.]+)/$` | GET, PUT, PATCH, DELETE | `AttributeViewSet` | CatalogPermission |
| `/api/accounts/admin/^attribute-options/$` | GET, POST | `AttributeOptionViewSet` | CatalogPermission |
| `/api/accounts/admin/^attribute-options/(?P<pk>[^/.]+)/$` | GET, PUT, PATCH, DELETE | `AttributeOptionViewSet` | CatalogPermission |
| `/api/accounts/admin/^attribute-values/$` | GET, POST | `AttributeValueViewSet` | CatalogPermission |
| `/api/accounts/admin/^attribute-values/(?P<pk>[^/.]+)/$` | GET, PUT, PATCH, DELETE | `AttributeValueViewSet` | CatalogPermission |
| `/api/accounts/admin/^reviews/$` | GET, POST | `AdminReviewViewSet` | ReviewPermission |
| `/api/accounts/admin/^reviews/(?P<pk>[^/.]+)/$` | GET, PUT, PATCH, DELETE | `AdminReviewViewSet` | ReviewPermission |
| `/api/accounts/admin/` | GET | `APIRootView` | AllowAny |
| `/api/products/` | GET | `PublicProductListView` | AllowAny |
| `/api/products/<str:product_id>/` | GET | `PublicProductDetailView` | AllowAny |
