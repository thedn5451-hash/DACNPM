# Hướng dẫn sử dụng theo vai trò

Mở http://localhost:5173/ khi cả hai server chạy. Tài khoản Admin là `admin` (hoặc username đã tạo), mật khẩu do bootstrap/cá nhân đặt. Đăng nhập lại sau khi cập nhật đợt 12.

| Vai trò | Màn hình/luồng |
|---|---|
| Khách truy cập | `/`, `/laptops`, `/search`, `/laptops/:sku`, `/cart`, `/login`, `/register`. Tìm kiếm, lọc nhiều giá trị, chọn biến thể; giỏ tạm lưu trong browser, giá/tồn kiểm tra bởi server. |
| Customer | `/profile`, `/checkout`, `/orders`, `/orders/:id`. Đăng nhập gộp giỏ; kiểm tra coupon, xác nhận COD hoặc PayOS; xem lịch sử, không tự hủy; đánh giá một lần/SKU, chờ duyệt. |
| Nhân viên sản phẩm | `/admin/models`, `/admin/products`, `/admin/brands`, `/admin/categories`, `/admin/attributes`, `/admin/attribute-options`, `/admin/attribute-values`, `/admin/reviews`. Catalog đọc/ghi tách quyền; ảnh upload khi có Cloudinary. |
| Nhân viên kho | `/admin/suppliers`, `/admin/purchase-receipts`, `/admin/stock`, `/admin/batches`, `/admin/serials`, `/admin/inventory-transactions`. Lập phiếu Draft, xác nhận một lần, bổ sung serial theo giới hạn; không xóa phiếu đã xác nhận. |
| Quản lý giá | `/admin/pricing`, `/admin/price-policies`, `/admin/price-history`, `/admin/price-alerts`. Cấu hình margin, discount, slow_moving; Manual, Clearance, RestoreAuto; xem lịch sử. |
| Nhân viên bán hàng | `/admin/orders`, `/admin/pos`. Xác nhận → gán serial/giao → thu tiền COD hoặc đối soát PayOS → hoàn tất. Hủy đơn chưa giao/chưa trả theo điều kiện; xuất PDF nội bộ. POS xác nhận đã thu tiền; coupon hiện chỉ online. |
| Nhân viên khuyến mãi | `/admin/promotions`, `/admin/coupons`. Tạo chương trình thời hạn hợp lệ; tạo mã percent/fixed, min_total/max_uses/per_user. |
| Người xem báo cáo | `/admin/reports`; `reports.read` riêng với `dashboard.read`. Lọc thời gian, kênh, phương thức; xuất CSV, không sửa dữ liệu. |
| Admin | `/admin`, `/admin/employees`, `/admin/users`, `/admin/customers`, `/admin/roles`, toàn bộ chức năng trên. Tạo role, gán scopes, gán tài khoản. Bỏ Employee nếu muốn giới hạn quyền. |

## Luồng demo tích hợp (database thử nghiệm)

1. Admin tạo thương hiệu/danh mục/mẫu/SKU giá 20 triệu, stock 0, RAM 16 GB; tạo nhà cung cấp, phiếu nhập 2 máy giá 15 triệu/máy và hai serial thử nghiệm riêng, xác nhận.
2. Tạo chính sách giá; kiểm tra giá đề xuất/cảnh báo. Tạo promotion đang hiệu lực và coupon giảm 10%.
3. Customer tìm SKU, thêm giỏ, kiểm tra coupon; đặt COD 1 máy. Tạm tính 20 triệu, giảm 2 triệu, phải thu 18 triệu. Tồn thực tế 2, giữ 1, có thể bán 1.
4. Admin xác nhận, giao/gán serial, xác nhận thu tiền (chỉ dữ liệu test), hoàn tất. Tồn thực tế 1, giữ 0, có thể bán vẫn 1. Serial Sold, đơn Completed/Paid. Hoàn tất lần hai phải bị từ chối.
5. Tải PDF. Báo cáo doanh thu 18 triệu, giá vốn 15 triệu, lợi nhuận gộp 3 triệu (nếu đúng lô); xem CSV. Với tồn đầu kỳ chưa có giá vốn, báo cáo để null, không tự tính bằng 0.
6. Customer xem đơn của mình, gửi đánh giá; Admin duyệt và mở lại chi tiết. Thử user không có quyền báo cáo hoặc quyền ghi: API 403. Với đơn mới chưa giao và chưa thanh toán, thử hủy bằng Admin, kiểm tra hàng giữ giảm đúng.

## Lỗi thường gặp

- 404 giỏ hàng: đảm bảo Django đợt 7+ đang chạy đúng port, không phải server mock. Kiểm tra `/api/products/` và `/api/cart/preview` bằng method POST.
- 401: đăng nhập lại, nhất là sau đổi password/cập nhật key. 403: kiểm tra role/scope và tải lại quyền; không bỏ guard.
- 429: chờ hết giới hạn request; không nhấn đăng nhập liên tục.
- 409: dữ liệu giá/tồn/phiếu thay đổi hoặc giao dịch trùng; tải lại và kiểm tra lịch sử đơn trước khi thử.
- CORS: kiểm tra origin Vite thực tế. Backend chỉ cho các origin đã cấu hình.
- Thiếu Django: dùng trực tiếp `.venv\Scripts\python.exe`; kiểm tra `python -m django --version`.
- `no such table/column`: kiểm tra `showmigrations accounts`, đúng database, chạy migrate; không tự xóa DB.
- PayOS/Cloudinary 503: kiểm tra biến môi trường trong cùng terminal chạy backend. Không in hoặc gửi secret để debug.
