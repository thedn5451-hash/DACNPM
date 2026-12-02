# Ma trận truy vết yêu cầu — UC01–UC09 và FE-01–FE-10

Nguồn: bản DOCX gốc trong DACNPM-copy.zip, mục 6.1–6.9 và bảng mô tả FE. Trích đúng 85 mã UC (UC01 là nhóm tổng quát, không tính trùng số nghiệp vụ riêng) và 10 mã FE. Cột bằng chứng là vị trí triển khai, **không phải khẳng định từng Use Case đã nghiệm thu E2E**. Test nhóm ghi bên dưới; UI thực tế, MySQL và dịch vụ ngoài cần nghiệm thu riêng.

## UC01
Bộ kiểm thử liên quan: Dẫn chiếu nhóm UC tương ứng.

| Mã | Tên trong DOCX | Vị trí triển khai | Giới hạn/điểm nghiệm thu |
|---|---|---|---|
| UC01-01 | Tra cứu sản phẩm | catalog_views.py | Đã có mã; kiểm tra luồng UI theo checklist |
| UC01-02 | Mua hàng trực tuyến (chi tiết UC02) | UC02 | Đã có mã; kiểm tra luồng UI theo checklist |
| UC01-03 | Quản lý tài khoản cá nhân (chi tiết UC02, UC07) | UC02/UC07 | Đã có mã; kiểm tra luồng UI theo checklist |
| UC01-04 | Thanh toán trực tuyến qua PayOS | payos_gateway.py | Giả lập provider; nghiệm thu PayOS thật |
| UC01-05 | Bán hàng và xử lý đơn (chi tiết UC03) | UC03 | Đã có mã; kiểm tra luồng UI theo checklist |
| UC01-06 | Quản lý danh mục sản phẩm (chi tiết UC04) | UC04 | Đã có mã; kiểm tra luồng UI theo checklist |
| UC01-07 | Quản lý nhập hàng và kho (chi tiết UC05) | UC05 | Đã có mã; kiểm tra luồng UI theo checklist |
| UC01-08 | Quản lý khuyến mãi (chi tiết UC06) | UC06 | Đã có mã; kiểm tra luồng UI theo checklist |
| UC01-09 | Quản lý người dùng, phân quyền (chi tiết UC07) | UC07 | Đã có mã; kiểm tra luồng UI theo checklist |
| UC01-10 | Quản lý giá bán (chi tiết UC08) | UC08 | Đã có mã; kiểm tra luồng UI theo checklist |
| UC01-11 | Thống kê và báo cáo (chi tiết UC09) | UC09 | Đã có mã; kiểm tra luồng UI theo checklist |

## UC02
Bộ kiểm thử liên quan: test_public_catalog, test_uc02_commerce, test_uc03_uc06, test_final_acceptance; catalog/auth/cart tests.

| Mã | Tên trong DOCX | Vị trí triển khai | Giới hạn/điểm nghiệm thu |
|---|---|---|---|
| UC02-01 | Tra cứu và xem chi tiết sản phẩm | catalog_views.py; CatalogPage/ProductDetail | Đã có mã; kiểm tra luồng UI theo checklist |
| UC02-02 | Đăng ký tài khoản | RegisterSerializer/RegisterView | Đã có mã; kiểm tra luồng UI theo checklist |
| UC02-03 | Đăng nhập | auth_security.py; token/ | Đã có mã; kiểm tra luồng UI theo checklist |
| UC02-04 | Quản lý giỏ hàng | commerce_services.py; CartContext | Đã có mã; kiểm tra luồng UI theo checklist |
| UC02-05 | Đặt hàng | commerce_services.create_order; Checkout | Đã có mã; kiểm tra luồng UI theo checklist |
| UC02-06 | Kiểm tra sản phẩm và tồn kho | require_stock; warehouse_services | Đã có mã; kiểm tra luồng UI theo checklist |
| UC02-07 | Thanh toán trực tuyến qua PayOS | payos_gateway.py; PaymentPanel | Giả lập provider; nghiệm thu PayOS thật |
| UC02-08 | Áp dụng mã giảm giá | sales_services.coupon_quote; Checkout | Đã có mã; kiểm tra luồng UI theo checklist |
| UC02-09 | Xem lịch sử và chi tiết đơn hàng | OrdersView/OrderDetailView | Đã có mã; kiểm tra luồng UI theo checklist |
| UC02-10 | Gửi đánh giá sản phẩm | ProductReviewsView; ProductReviews | Đã có mã; kiểm tra luồng UI theo checklist |
| UC02-11 | Cập nhật hồ sơ và đổi mật khẩu | ProfileView/ChangePasswordView | Đã có mã; kiểm tra luồng UI theo checklist |

## UC03
Bộ kiểm thử liên quan: test_uc03_uc06, test_final_acceptance; uc03-uc06.test.js.

| Mã | Tên trong DOCX | Vị trí triển khai | Giới hạn/điểm nghiệm thu |
|---|---|---|---|
| UC03-01 | Tra cứu đơn hàng | AdminOrdersView | Đã có mã; kiểm tra luồng UI theo checklist |
| UC03-02 | Bán hàng tại quầy và lập hóa đơn | AdminPOSView; Sales.jsx | Đã có mã; kiểm tra luồng UI theo checklist |
| UC03-03 | Xử lý đơn hàng trực tuyến | sales_services.transition | Đã có mã; kiểm tra luồng UI theo checklist |
| UC03-04 | Hủy đơn hàng | cancel_order_and_restock; ensure_cancelled | Đã có mã; kiểm tra luồng UI theo checklist |
| UC03-05 | Hoàn tất đơn hàng | sales_services.fulfill | Đã có mã; kiểm tra luồng UI theo checklist |
| UC03-06 | Xác nhận đã thanh toán | transition(paid); payos reconcile | COD test thật với DB; PayOS giả lập |
| UC03-07 | Xuất hóa đơn PDF | InvoiceView | Đã có mã; kiểm tra luồng UI theo checklist |
| UC03-08 | Xem lịch sử đơn hàng | OrdersView/AdminOrdersView | Đã có mã; kiểm tra luồng UI theo checklist |
| UC03-09 | Kiểm tra tồn kho | warehouse_services.stock_row | Đã có mã; kiểm tra luồng UI theo checklist |
| UC03-10 | Gán serial/IMEI cho sản phẩm | sales_services.allocate | Đã có mã; kiểm tra luồng UI theo checklist |
| UC03-11 | Cập nhật tồn kho và trạng thái serial | move_stock; fulfill | Đã có mã; kiểm tra luồng UI theo checklist |

## UC04
Bộ kiểm thử liên quan: test_uc04_uc07, test_public_catalog; uc04-uc07.test.js.

| Mã | Tên trong DOCX | Vị trí triển khai | Giới hạn/điểm nghiệm thu |
|---|---|---|---|
| UC04-01 | Quản lý mẫu sản phẩm | ProductModelViewSet | Đã có mã; kiểm tra luồng UI theo checklist |
| UC04-02 | Tải ảnh sản phẩm | ImageUploadView; ImageUploadField | Cloudinary giả lập; nghiệm thu upload thật |
| UC04-03 | Quản lý sản phẩm và biến thể | ProductViewSet; ProductForm | Đã có mã; kiểm tra luồng UI theo checklist |
| UC04-04 | Quản lý thương hiệu | BrandViewSet | Đã có mã; kiểm tra luồng UI theo checklist |
| UC04-05 | Quản lý danh mục | CategoryViewSet | Đã có mã; kiểm tra luồng UI theo checklist |
| UC04-06 | Quản lý thuộc tính và tùy chọn thuộc tính | Attribute/Option/ValueViewSet | Đã có mã; kiểm tra luồng UI theo checklist |
| UC04-07 | Tra cứu và xóa đánh giá sản phẩm | AdminReviewViewSet | Đã có mã; kiểm tra luồng UI theo checklist |

## UC05
Bộ kiểm thử liên quan: test_uc05_uc08, test_final_acceptance; uc05-uc08.test.js.

| Mã | Tên trong DOCX | Vị trí triển khai | Giới hạn/điểm nghiệm thu |
|---|---|---|---|
| UC05-01 | Quản lý nhà cung cấp | SupplierViewSet | Đã có mã; kiểm tra luồng UI theo checklist |
| UC05-02 | Lập phiếu nhập hàng | ReceiptViewSet.create | Đã có mã; kiểm tra luồng UI theo checklist |
| UC05-03 | Nhập serial/IMEI | ReceiptLineSerializer; BatchViewSet.serials | Đã có mã; kiểm tra luồng UI theo checklist |
| UC05-04 | Sửa phiếu nhập | ReceiptViewSet.update | Đã có mã; kiểm tra luồng UI theo checklist |
| UC05-05 | Xác nhận nhận hàng | ReceiptViewSet.confirm | Đã có mã; kiểm tra luồng UI theo checklist |
| UC05-06 | Tạo lô hàng và cập nhật tồn kho | transition_receipt; InventoryBatch | Đã có mã; kiểm tra luồng UI theo checklist |
| UC05-07 | Hủy phiếu nhập | ReceiptViewSet.cancel | Đã có mã; kiểm tra luồng UI theo checklist |
| UC05-08 | Tra cứu tồn kho | StockViewSet | Đã có mã; kiểm tra luồng UI theo checklist |
| UC05-09 | Quản lý lô hàng | BatchViewSet | Đã có mã; kiểm tra luồng UI theo checklist |
| UC05-10 | Tra cứu serial/IMEI | SerialViewSet | Đã có mã; kiểm tra luồng UI theo checklist |

## UC06
Bộ kiểm thử liên quan: test_uc03_uc06, test_final_acceptance; uc03-uc06.test.js.

| Mã | Tên trong DOCX | Vị trí triển khai | Giới hạn/điểm nghiệm thu |
|---|---|---|---|
| UC06-01 | Tra cứu chương trình khuyến mãi | PromotionViewSet | Đã có mã; kiểm tra luồng UI theo checklist |
| UC06-02 | Tạo chương trình khuyến mãi | PromotionViewSet.create | Đã có mã; kiểm tra luồng UI theo checklist |
| UC06-03 | Sửa / xóa chương trình khuyến mãi | PromotionViewSet.patch/delete | Đã có mã; kiểm tra luồng UI theo checklist |
| UC06-04 | Kích hoạt / ngừng chương trình khuyến mãi | Promotion.is_active; Coupon quote | Đã có mã; kiểm tra luồng UI theo checklist |
| UC06-05 | Quản lý mã giảm giá | CouponViewSet | Đã có mã; kiểm tra luồng UI theo checklist |
| UC06-06 | Áp dụng mã giảm giá khi đặt hàng | QuoteView; Checkout | Đã có mã; kiểm tra luồng UI theo checklist |
| UC06-07 | Kiểm tra điều kiện sử dụng mã | coupon_quote | Đã có mã; kiểm tra luồng UI theo checklist |

## UC07
Bộ kiểm thử liên quan: test_bootstrap_admin, test_uc04_uc07, test_final_acceptance; auth/admin tests.

| Mã | Tên trong DOCX | Vị trí triển khai | Giới hạn/điểm nghiệm thu |
|---|---|---|---|
| UC07-01 | Quản lý tài khoản | AdminUserView/Detail | Đã có mã; kiểm tra luồng UI theo checklist |
| UC07-02 | Quản lý nhân viên | EmployeeManagement | Đã có mã; kiểm tra luồng UI theo checklist |
| UC07-03 | Quản lý khách hàng | UserManagementTable; AdminUserView | Đã có mã; kiểm tra luồng UI theo checklist |
| UC07-04 | Quản lý vai trò | AdminRoleView/Detail | Đã có mã; kiểm tra luồng UI theo checklist |
| UC07-05 | Gán quyền cho vai trò | PermissionListView; set_permissions | Đã có mã; kiểm tra luồng UI theo checklist |
| UC07-06 | Gán vai trò cho tài khoản | AdminUserDetailView.patch | Đã có mã; kiểm tra luồng UI theo checklist |
| UC07-07 | Đăng nhập | SecureTokenObtainPairView | Đã có mã; kiểm tra luồng UI theo checklist |
| UC07-08 | Xác thực tài khoản | JWTAuthentication; rbac.py | Đã có mã; kiểm tra luồng UI theo checklist |
| UC07-09 | Cập nhật hồ sơ và đổi mật khẩu | ProfileView; ChangePasswordView | Đã có mã; kiểm tra luồng UI theo checklist |
| UC07-10 | Đăng xuất | LogoutView | Đã có mã; kiểm tra luồng UI theo checklist |

## UC08
Bộ kiểm thử liên quan: test_uc05_uc08; uc05-uc08.test.js.

| Mã | Tên trong DOCX | Vị trí triển khai | Giới hạn/điểm nghiệm thu |
|---|---|---|---|
| UC08-01 | Xem tổng quan giá bán | PricingViewSet | Đã có mã; kiểm tra luồng UI theo checklist |
| UC08-02 | Cấu hình chính sách giá | PolicyViewSet | Đã có mã; kiểm tra luồng UI theo checklist |
| UC08-03 | Điều chỉnh giá bán | PricingViewSet.adjust | Đã có mã; kiểm tra luồng UI theo checklist |
| UC08-04 | Xem lịch sử biến động giá | PriceHistoryViewSet | Đã có mã; kiểm tra luồng UI theo checklist |
| UC08-05 | Xem cảnh báo định giá | PriceAlertViewSet | Đã có mã; kiểm tra luồng UI theo checklist |
| UC08-06 | Xử lý cảnh báo định giá | PriceAlertViewSet.resolve | Đã có mã; kiểm tra luồng UI theo checklist |
| UC08-07 | Giữ giá hiện tại | KeepPrice | Đã có mã; kiểm tra luồng UI theo checklist |
| UC08-08 | Kích hoạt giá xả hàng | Clearance | Đã có mã; kiểm tra luồng UI theo checklist |
| UC08-09 | Khôi phục giá tự động | RestoreAuto | Đã có mã; kiểm tra luồng UI theo checklist |
| UC08-10 | Tạo lô hàng trên desktop | ReceiptViewSet (React Admin web) | React Admin web, không có desktop app riêng |
| UC08-11 | Đánh giá giá bán tự động | warehouse_services.evaluate | Đánh giá khi nhận hàng/thao tác; chưa cron |

## UC09
Bộ kiểm thử liên quan: test_uc09, test_report_math, test_final_acceptance; uc09.test.js.

| Mã | Tên trong DOCX | Vị trí triển khai | Giới hạn/điểm nghiệm thu |
|---|---|---|---|
| UC09-01 | Xem tổng quan kinh doanh | Dashboard.jsx; sales report | Đã có mã; kiểm tra luồng UI theo checklist |
| UC09-02 | Xem báo cáo bán hàng | report_views.sales_report | Đã có mã; kiểm tra luồng UI theo checklist |
| UC09-03 | Xuất báo cáo bán hàng | ReportView export=csv | CSV, không Excel/PDF |
| UC09-04 | Xem báo cáo nhập hàng | purchase_report | Đã có mã; kiểm tra luồng UI theo checklist |
| UC09-05 | Xuất báo cáo nhập hàng | ReportView purchases export=csv | CSV, không Excel/PDF |
| UC09-06 | Xem sản phẩm bán chạy | sales_report top_products | Đã có mã; kiểm tra luồng UI theo checklist |
| UC09-07 | Xem thống kê tồn kho | stock_report | Snapshot hiện tại, không lịch sử tồn |

## FE-01 đến FE-10

| Mã | Tên yêu cầu | Component/logic | Nghiệm thu |
|---|---|---|---|
| FE-01 | Điều hướng chung | AppRoutes, CustomerLayout, AdminApp | Đã có triển khai; kiểm tra UI và lỗi thật |
| FE-02 | Tìm kiếm sản phẩm | SearchBar, catalog_views, useProducts | Đã có triển khai; kiểm tra UI và lỗi thật |
| FE-03 | Lọc sản phẩm | FilterPanel, buildProductParams, catalog_views | Đã có triển khai; kiểm tra UI và lỗi thật |
| FE-04 | Sắp xếp kết quả | SortSelect, catalog_views | Đã có triển khai; kiểm tra UI và lỗi thật |
| FE-05 | Mở chi tiết sản phẩm | ProductDetail, useProductDetail | Đã có triển khai; kiểm tra UI và lỗi thật |
| FE-06 | Chọn biến thể | VariantSelector, ProductInfo, SKU URL | Đã có triển khai; kiểm tra UI và lỗi thật |
| FE-07 | Thêm vào giỏ – điểm tích hợp | CartContext, cartStore, commerce API | Đã có triển khai; kiểm tra UI và lỗi thật |
| FE-08 | Xử lý ảnh | ProductImage, gallery, placeholder | Đã có triển khai; kiểm tra UI và lỗi thật |
| FE-09 | Responsive | storefront.css/admin.css; drawer | Kiểm thử trình duyệt 320–1440 px còn cần chạy |
| FE-10 | Thông báo và lỗi | ErrorMessage, API interceptor, AppErrorBoundary | Đã có triển khai; kiểm tra UI và lỗi thật |

## Phi chức năng và sai khác thiết kế

- Bảo mật: JWT password-bound, logout ownership, throttle, CORS allowlist, RBAC server; chưa pentest/load test độc lập.
- Toàn vẹn dữ liệu: transaction, reserve/release/fulfill, serial constraints, audit chỉ đọc, migration SQLite đã chạy; MySQL concurrency chưa chạy.
- Khả dụng: UI React, responsive CSS, fallback lỗi; chưa chạy browser E2E với bundle thật ở môi trường này.
- Hiệu năng: phân trang catalog/đơn, lazy image/Admin, prefetch một số quan hệ; không có SLA trong DOCX, không công bố latency sản xuất.
- Dễ bảo trì: module catalog, commerce, warehouse, sales, reports, auth; Legacy không còn entrypoint; Full bỏ 17 file.
- Kiến trúc thực tế là Django/DRF, không phải Express mô tả một số đoạn DOCX; SQLite dev, MySQL tùy chọn. Product.stock giữ vai trò available, tồn vật lý/trữ riêng. Thuộc tính động hiển thị chi tiết, bộ lọc chỉ trường API có hỗ trợ; image_urls JSON thay bảng ảnh; POS web, chưa desktop app riêng; PDF nội bộ, CSV báo cáo.
- PayOS thật và Cloudinary thật chưa xác minh, thiếu API credentials; không khẳng định nghiệm thu hoàn toàn. Chưa refund tự động, hủy hết hạn, định giá định kỳ, báo cáo tồn lịch sử hoặc cashflow theo ngày thu COD.
