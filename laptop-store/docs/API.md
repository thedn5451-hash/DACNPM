# API LaptopStore — Django REST Framework (đợt 12)

Base local: `http://127.0.0.1:8000`. Request JSON: `Content-Type: application/json`; API bảo vệ dùng `Authorization: Bearer <access>`. Public catalog và preview không cần JWT. Admin prefix `/api/accounts/admin/` có dấu `/` cuối; commerce hỗ trợ URL chính không dấu `/` như frontend. Danh mục đầy đủ được trích từ resolver tại [API-ROUTES.md](API-ROUTES.md); route regex không phải URL copy trực tiếp. Router có thể khai báo method nhưng view chủ động từ chối (ví dụ POST admin/reviews/); không suy luận rằng mọi method route đều được phép nghiệp vụ.

## Xác thực UC07

| Method + path | Payload | Kết quả chính |
|---|---|---|
| POST `/api/accounts/register/` | username, email (tùy backend), password 8–256 ký tự và qua validators | 201 id, username, email; nhóm Customer |
| POST `/api/accounts/token/` | username, password | access, refresh |
| POST `/api/accounts/token/refresh/` | refresh | access; từ chối user inactive hoặc password đã đổi |
| POST `/api/accounts/login/` | username, password | legacy kiểm tra đăng nhập, không phát JWT; React dùng token/ |
| GET `/api/accounts/profile/` | — | id, username, email, first_name, last_name, role, permissions |
| PATCH `/api/accounts/profile/` | email, first_name, last_name | message, user |
| POST `/api/accounts/change-password/` | old_password, new_password | message; tất cả JWT cũ hết hiệu lực |
| POST `/api/accounts/logout/` | refresh của chính tài khoản hiện tại | message, blacklist refresh |
| GET `/api/accounts/admin-only/`, `employee-only/`, `customer-only/` | — | kiểm tra role tương ứng |

Login 30/phút, register 10/phút, refresh 120/phút, đổi mật khẩu 10/phút. Giới hạn cục bộ, không thay edge rate limit. HTTP 429 cần chờ. Access token có thời hạn mặc định SimpleJWT; logout không blacklist access đã phát, token hết hạn tự nhiên hoặc bị vô hiệu bởi đổi password/deactivate. Không tự refresh rồi replay request ghi.

## Catalog UC02/FE

- GET `/api/products/`: `q`, `brand`, `category`, `min_price`, `max_price`, `cpu`, `ram_gb`, `storage_gb`, `gpu`, `screen`, `sort`, `page`. Lọc cùng nhóm OR, khác nhóm AND; lặp query param như `?brand=ASUS&brand=Lenovo&ram_gb=16`. Sort `relevance`, `price_asc`, `price_desc`, `name_asc`, `name_desc`, `newest`. Response `count,next,results,facets,filter_fields,sort_options` (page size 6). SKU là chuỗi trong `id`, không phải ID số quản trị. `GET /api/products/:sku/` trả id, name, model_name, brand, categories, price, available_quantity, images, specs, variants. 404 khi SKU không tồn tại/ngừng bán.
- GET `/api/products/:sku/reviews?page=1`: count, average_rating, next, results; chỉ Approved. POST cùng path bằng Customer: `{ "rating": 5, "comment": "Nhận xét" }` → 201 id/status/message. Trùng review 409.

## Giỏ hàng và đơn UC02

| Method + path | Body / điều kiện |
|---|---|
| POST `/api/cart/preview` | `{ "items": [{"productId":"SKU-A","quantity":1}] }`; public, không ghi DB |
| GET `/api/cart` | giỏ chính mình |
| POST `/api/cart/merge` | cùng payload preview; gộp có warnings |
| POST `/api/cart/items` | `{ "productId":"SKU-A","quantity":1 }`; cộng dồn |
| PUT `/api/cart/items/:sku` | `{ "quantity":2 }`; 0 để xóa |
| DELETE `/api/cart/items/:sku` | xóa dòng |
| DELETE `/api/cart` | xóa toàn giỏ của mình |
| POST `/api/cart/quote` | `{ "coupon_code":"SALE10" }`; trả subtotal, discount, total_amount, coupon_code |
| POST `/api/orders` | checkout bên dưới; 201 `{ "order_id":"123" }` |
| GET `/api/orders?page=1` | count, next, results (10/trang) |
| GET `/api/orders/:id` | order detail của chính mình; người khác 404 |
| POST `/api/orders/:id/payment` | lấy link PayOS; body `{}` |
| POST `/api/orders/:id/payment/status` | đối soát PayOS; body `{}` |
| POST `/api/payments/payos/webhook` | provider signed payload; HMAC + đối soát link/amount/status |

Cart response `items`, `total_amount`, `total_quantity`, merge có thể có `warnings`; mỗi item gồm `product_id`, `product_name`, `product`, `unit_price`, `quantity`, `available_quantity`, `subtotal`. Checkout ví dụ (dữ liệu minh họa, dùng SKU thực tế và quote thực tế):

```json
{"receiver_name":"Khách thử","phone":"0912345678","address":"Địa chỉ test","note":"","payment_method":"COD","expected_items":[{"productId":"SKU-A","quantity":1,"unit_price":20000000}],"coupon_code":"SALE10","expected_total":18000000,"checkout_key":"uuid-duy-nhat-moi-lan-dat"}
```

`expected_items`, `expected_total` là dữ liệu so sánh, không phải giá tin cậy. Key cũ + payload giống → trả đơn đã tạo, key cũ + payload khác → 409. Khách không tự hủy đơn. `Order` trả id, created_at, status, payment_method/status, total_amount; đơn mới có subtotal, discount, coupon_code, channel; detail thêm receiver_name, phone, address, note, items snapshot. PayOS response `{order_id,status,provider_status,checkout_url}`; không xác nhận bằng redirect. Tổng tiền VND integer an toàn JS, các báo cáo dùng chuỗi số nguyên.

## Catalog quản trị UC04

Tất cả path bên dưới nối vào `/api/accounts/admin/`. `catalog.read` cho GET; `catalog.write` cho POST/PATCH/DELETE. GET collection trả array; GET detail trả object; POST thường 201, PATCH 200, DELETE 204 hoặc 409/soft delete tùy tài nguyên.

| Resource | Body tạo/cập nhật chính |
|---|---|
| `brands/`, `brands/:id/` | name, is_active |
| `categories/`, `categories/:id/` | name, is_active, slug, parent (id hoặc null) |
| `product-models/`, `product-models/:id/` | name, brand, category, description, image_url, is_active |
| `products/`, `products/:id/` | model (ID), sku, name, price, stock, is_active; cpu, ram_gb, storage_gb, gpu, screen, os, image_urls; expected_updated_at khi sửa |
| `attributes/`, `attributes/:id/` | name, kind=text/option, is_active |
| `attribute-options/`, `attribute-options/:id/` | attribute, value, is_active |
| `attribute-values/`, `attribute-values/:id/` | product, attribute, option (id/null), text_value |
| `images/upload/` POST | multipart image; 201 secure_url, public_id; JPEG/PNG/WebP, 5 MB, 24 MP |
| `reviews/` GET, `reviews/:id/` PATCH/DELETE | status (`Pending`/`Approved`/`Rejected` theo model choices; kiểm tra JSON thực tế); quyền reviews.manage |

Giá/stock chỉnh từ ProductForm vẫn đòi quyền pricing.write/inventory.write tương ứng và ghi nhật ký. Không xóa cứng bản ghi đang được tham chiếu. Mẫu/biến thể ngừng kinh doanh thay xóa. Xem field thực tế trong `serializers.py`, `catalog_admin.py`, `views.py`.

## UC05 — kho

| Resource/action | Method | Payload / response |
|---|---|---|
| `suppliers/`, `suppliers/:id/` | GET/POST/PATCH/DELETE | name, phone, email, address, is_active |
| `purchase-receipts/`, `purchase-receipts/:id/` | GET/POST/PUT/PATCH | receipt_code, supplier ID, note, details array (full replacement khi sửa Draft) |
| `purchase-receipts/:id/confirm/`, `cancel/` | POST | expected_updated_at; trả receipt (status, details, total_cost) |
| `stock/`, `stock/:id/` | GET | product, SKU, on_hand, reserved, available, untracked, reorder_level |
| `stock/products/` | GET | id, sku, name |
| `stock/:id/reorder/` | POST | reorder_level |
| `batches/`, `batches/:id/` | GET/PATCH detail | note khi PATCH; unit_cost, quantity, remaining_quantity, serial_count |
| `batches/:id/serials/` | POST | serials array |
| `serials/`, `inventory-transactions/` | GET | danh sách serial/trạng thái; nhật ký biến động |

Phiếu ví dụ:
```json
{"receipt_code":"PN-TEST-01","supplier":1,"note":"Nhập thử","details":[{"product":1,"quantity":2,"unit_cost":15000000,"serials":["TEST-S1","TEST-S2"]}]}
```
Chỉ Draft được sửa/hủy/xác nhận; kho cập nhật atomically. Quyền inventory.read/write theo method.

## UC08 — giá

| Resource/action | Method | Payload / response |
|---|---|---|
| `pricing/`, `pricing/:id/` | GET | price, pricing_mode, stock, unit_cost, policy_name, suggested_price, updated_at |
| `pricing/:id/adjust/` | POST | price, reason, expected_updated_at |
| `pricing/:id/evaluate/` | POST | `{}` → alert_ids |
| `price-policies/`, `price-policies/:id/` | GET/POST/PATCH/DELETE | name, category (id hoặc null), min_margin, max_discount, slow_moving_days, auto_enabled |
| `price-policies/categories/` | GET | id, name |
| `price-history/`, `price-alerts/` | GET | lịch sử giá, cảnh báo |
| `price-alerts/:id/resolve/` | POST | resolution=KeepPrice/Clearance/RestoreAuto, price (null nếu không dùng) |

Quyền pricing.read/write. Giá nhập tham chiếu lấy lô còn hàng; không suy đoán giá nhập tồn đầu kỳ. Tự đánh giá khi xác nhận phiếu; không cron định kỳ.

## UC03 / UC06 — bán hàng và khuyến mãi

| Resource/action | Method | Payload / response |
|---|---|---|
| `orders/?q=&status=&page=1` | GET | count, next, results 20/trang |
| `orders/:id/` | GET | chi tiết, username, allocations |
| `orders/:id/serials/` | GET | serial, sku, batch (tối đa 1000 ứng viên) |
| `orders/:id/confirm/`, `cancel/`, `paid/`, `complete/`, `reconcile/` | POST | `{}`; kiểm tra trạng thái/PayOS |
| `orders/:id/ship/` | POST | `{ "serials":["TEST-S1"] }` hoặc [] tự phân bổ |
| `orders/:id/invoice/` | GET | PDF Completed/Paid |
| `pos/` | GET/POST | GET SKU còn hàng; POST checkout fields + items [{productId,quantity}], checkout_key, confirmed_paid=true; COD, không coupon |
| `promotions/`, `promotions/:id/` | GET/POST/PATCH/DELETE | name, starts_at, ends_at (ISO datetime), is_active |
| `coupons/`, `coupons/:id/` | GET/POST/PATCH/DELETE | promotion ID, code, kind percent/fixed, value, min_total, max_uses, per_user, is_active |

Quyền orders.manage hoặc promotions.manage. COD reserve tại checkout, xuất kho vật lý khi complete; serial Reserved khi ship, Sold khi complete. Không complete hai lần. Hủy đơn chưa giao/chưa trả; PayOS cần đối soát không có tiền nhận trước khi hủy. Coupon 0 lượt giới hạn = không giới hạn; thời gian start <= now < end. PDF nội bộ, không phải chứng từ thuế.

## UC07 — người dùng và vai trò

| Path | Method | Payload / quyền |
|---|---|---|
| `users/` | GET/POST | username, password, email, first_name, last_name, role Employee/Customer; accounts.read/write, tạo Employee chỉ Admin |
| `users/:id/` | PATCH/DELETE | email, first_name, last_name, is_active, roles array; gán roles chỉ superuser; DELETE vô hiệu hóa |
| `roles/` | GET/POST | name, permissions array; superuser |
| `roles/:id/` | PATCH/DELETE | name, permissions; không xóa system role hoặc role đang gán |
| `permissions/` | GET | code, label; superuser |
| `dashboard/` | GET | products, active_products, models, customers, employees, users, stock; dashboard.read |

Scopes thực tế: dashboard.read, catalog.read/write, reviews.manage, accounts.read/write, inventory.read/write, pricing.read/write, orders.manage, promotions.manage, reports.read; roles.manage chỉ superuser. Không tin quyền từ client. Employee mặc định không có reports.read. Customer không được ghép với staff role. Backend kiểm tra current scopes mỗi request.

## UC09 — báo cáo

`GET reports/sales/`, `reports/purchases/`, `reports/stock/` (quyền reports.read). Sales/purchases query `start=YYYY-MM-DD&end=YYYY-MM-DD&group=day|month|year`, sales thêm `method=COD|PAYOS`, `channel=online|pos`. `export=csv` trả UTF-8 BOM CSV, toàn bộ dòng trong bộ lọc. Sales JSON: period, summary, series, statuses, payments, top_products, promotions, rows. Purchase: summary, series, rows. Stock: as_of, summary, rows, slow. Tiền chuỗi integer, giá vốn/lợi nhuận chưa xác định = null. Doanh thu theo ngày Fulfill; trạng thái thanh toán theo tập đơn tạo trong kỳ, không phải dòng tiền. Không cộng hai chỉ số. Giới hạn 10.000 dòng nguồn; lọc nhỏ hơn nếu 400.

## Mã lỗi và bảo toàn dữ liệu

200 thành công; 201 tạo; 204 xóa; 400 lỗi validation; 401 token không hợp lệ; 403 thiếu quyền; 404 không tồn tại hoặc không sở hữu; 405 method không cho phép; 409 xung đột/trùng; 429 throttle; 503 provider chưa cấu hình/lỗi; 500 lỗi bất ngờ. DRF có thể trả detail, field arrays, error hoặc message; Commerce API chuẩn hóa message/errors. Client hiển thị lỗi, không báo thành công giả. Khi timeout ghi dữ liệu, kiểm tra trạng thái trước khi gửi lại. Không gửi giá/role/trạng thái thanh toán như nguồn tin cậy. Xem serializer và tests thực tế cho toàn bộ ràng buộc.
