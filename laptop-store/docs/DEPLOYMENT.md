# Triển khai và cấu hình an toàn

## Phát triển

Django mặc định chỉ phục vụ localhost, DEBUG=True cho phát triển; không public runserver. CORS mặc định chỉ cho localhost/127.0.0.1 cổng 5173 và 4173. Nếu Vite dùng port khác, đặt `DJANGO_CORS_ORIGINS` chứa origin frontend đầy đủ, phân tách dấu phẩy. Không có wildcard mặc định. Các biến PowerShell chỉ tồn tại trong terminal hiện tại; ứng dụng không tự nạp `.env` backend. Dùng secret manager hoặc thiết lập biến môi trường hệ điều hành/service; không commit secret.

## MySQL (chưa nghiệm thu trên máy tạo ZIP)

```powershell
& $py -m pip install -r requirements-mysql.txt
$env:MYSQL_DATABASE = 'laptop_store'
$env:MYSQL_USER = 'laptop_user'
$env:MYSQL_HOST = '127.0.0.1'
$env:MYSQL_PORT = '3306'
# Cấp MYSQL_PASSWORD qua môi trường bảo mật của máy, không ghi vào Git.
& $py manage.py migrate --plan
& $py manage.py migrate
```

Nếu MYSQL_PASSWORD không có, development dùng SQLite; kiểm tra engine/name trước khi migration. `DJANGO_SQLITE_PATH` tùy chọn chỉ tới DB SQLite tuyệt đối. Không tự chuyển dữ liệu SQLite sang MySQL. MySQL 8/InnoDB, utf8mb4, backup/restore, kiểm tra migration 0006 ràng buộc FK ghép, transaction/concurrency, `audit_laptopstore`, report snapshot cần nghiệm thu riêng. Tạo DB/test DB riêng; tránh dùng root DB. Không dùng `--fake` để bỏ qua xung đột migration.

## Cloudinary

Thiết lập `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` ở backend, restart. Endpoint `POST /api/accounts/admin/images/upload/` multipart `image`, quyền catalog.write, JPEG/PNG/WebP <=5 MB và <=24 MP; URL HTTPS trả về mới lưu vào form. Nếu không cấu hình, API trả lỗi 503; phần còn lại hoạt động. Xóa URL chỉ gỡ liên kết, chưa xóa asset vật lý. Không đưa API Secret vào VITE_* hoặc log. Kiểm thử thật bằng tài khoản/kho ảnh thử nghiệm được phép.

## PayOS

Thiết lập `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `PAYOS_RETURN_BASE` (frontend origin, ví dụ http://localhost:5173 để thử local; HTTPS cho triển khai). Đăng ký webhook HTTPS công khai: `/api/payments/payos/webhook` (không JWT, xác minh HMAC rồi đối soát trạng thái/số tiền từ PayOS). Không expose Django runserver DEBUG. Return/cancel URL không xác nhận paid. Khi timeout, chỉ đối soát cùng order_code, không tạo link mới; không thu tiền hai lần. Đơn đã nhận một phần hoặc đã thanh toán không tự hủy; cần đối soát thủ công. Chưa có refund hoặc tự động hết hạn/giải phóng reservation. Chỉ dùng kênh test hoặc giao dịch được chủ tài khoản cho phép; PayOS thật có thể chuyển tiền thật.

## Production — cấu hình mẫu, chưa phải deployment đã nghiệm thu

- Dùng reverse proxy HTTPS + WSGI/ASGI server phù hợp (không runserver). `DJANGO_DEBUG=0`, `DJANGO_SECRET_KEY` mạnh >=50 ký tự từ secret manager; không dùng key dev. `DJANGO_ALLOWED_HOSTS` chứa hostname backend thật (không wildcard). `DJANGO_CORS_ORIGINS` và `DJANGO_CSRF_TRUSTED_ORIGINS` chứa origin HTTPS được phép. MySQL cấu hình đầy đủ hoặc chủ động `DJANGO_ALLOW_SQLITE=1` (chỉ trường hợp phù hợp). Không cho production âm thầm rơi về SQLite.
- Chỉ đặt `DJANGO_TRUST_PROXY=1` khi proxy tin cậy ghi đè/loại bỏ header X-Forwarded-Proto từ client. Django chuyển HTTP sang HTTPS khi DEBUG=0, cookie secure. HSTS đặt `DJANGO_HSTS_SECONDS` sau khi HTTPS hoạt động ổn định; không tự bật includeSubDomains/preload. Kiểm tra `manage.py check --deploy`, `collectstatic --noinput`; serve `staticfiles` cho Django Admin.
- Frontend: đặt `VITE_API_BASE_URL=https://api.ten-mien-cua-ban` trước `npm run build`. Serve thư mục dist; SPA fallback cho `/laptops/:sku`, `/orders/:id`, `/admin/*` về `index.html`; phục vụ asset thật trước fallback. Nếu cùng domain, reverse proxy `/api/` tới Django, tách đường dẫn Django Admin khỏi route React Admin (ví dụ domain API riêng). Không chuyển webhook sang React fallback. Kiểm tra refresh trang sâu.
- Proxy giới hạn kích thước request, timeouts phù hợp upload/PayOS, rate limiting, log không chứa token/secret/PII, TLS, backup định kỳ, kiểm tra phục hồi, giám sát lỗi và chi phí. DRF throttle cục bộ dùng LocMemCache; không phải chống DDoS/rate limit phân tán; sau reverse proxy nhiều user có thể cùng IP, cấu hình shared cache và edge limiter trước production. Không log payload login/refresh hoặc PayOS key. Xem `check --deploy` và xác minh TLS thực tế.
- JWT giữ trong sessionStorage như thiết kế trước; XSS vẫn có thể đọc token. CSP phù hợp asset/fonts/image CDN, kiểm tra XSS, dependency audit và browser security trước public. Không mặc định tuyên bố hệ thống an toàn tuyệt đối. Secret ở `.django-secret-key` dev bị ignore; trên Windows đảm bảo quyền truy cập thư mục phù hợp. Đổi password vô hiệu JWT cũ; logout blacklist refresh, access cũ hết hạn tự nhiên.

## Rollback

Dừng writer, sao lưu code/DB trước cập nhật; đợt 12 không thêm migration. Nếu rollback code về đợt 11, JWT/key mới không tương thích phiên cũ, đăng nhập lại. Không thay DB bằng backup nếu đã có giao dịch mới; đối soát trước. Không rollback migration 0006–0009 một cách tùy tiện vì có thể mất bảng/dữ liệu nghiệp vụ. Không sử dụng database thử nghiệm để ghi đè database thật.
