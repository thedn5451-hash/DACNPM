# Đợt 12 — Kết quả kiểm thử và biên bản nghiệm thu kỹ thuật

## 1. Phạm vi

Nguồn: DOCX gốc, bản A, bản B (chỉ lấy dependency JS để kiểm thử trong môi trường Linux), full frontend đợt 11 và backend A + patch 5.1, 6–11. Ma trận tại TRACEABILITY.md chứa 85 mã UC và 10 FE. Bản 12 không thêm migration hoặc thay đổi schema nghiệp vụ. Không tác động DB máy người dùng. Bản Full cài mới không chứa DB/tài khoản; Patch giữ DB cũ.

## 2. Kết quả thực hiện tại môi trường tạo bản bàn giao

| Hạng mục | Kết quả thực tế |
|---|---|
| Django toàn bộ `manage.py test accounts --noinput` | **103/103 đạt** (93 kế thừa + 10 mới); Django 5.2.19, DRF 3.18.3, SimpleJWT 5.5.1, Python 3.13.5; thư viện Python từ venv A + thư viện Linux sẵn có |
| Frontend `npm test` | **104/104 đạt** (102 kế thừa + 2 mới), Node 22.16.0; dùng axios từ B, không phải cài sạch đúng dependency chính thức |
| `manage.py check` | 0 issues |
| `makemigrations --check --dry-run` | No changes detected |
| Cài mới SQLite từ migration 0001–0009 | Đạt; import đúng 18 SKU, 7 brand, 2 category, 18 model, RAM/SSD có giá trị cho 18 SKU; chạy import lần hai tạo 0 |
| Nâng cấp từ SQLite đợt 11 | Bản sao A đã migrate đến 0009 bằng backend đợt 11, tạo 1 COD hoàn tất và 1 COD pending; áp code đợt 12; migrate báo No migrations to apply; SHA-256 file SQLite trước/sau migrate và audit giống nhau |
| `audit_laptopstore` | Cả DB mới và DB nâng cấp 0 errors, 0 warnings; kiểm thử sai lệch chủ động trả lỗi không sửa |
| Cross-module APIClient JWT | Đạt; đăng ký, tạo catalog, nhập 2 serial, coupon, COD, idempotency, ship, paid, complete, chống complete lại, kiểm tra tồn/serial, report CSV, PDF, RBAC, audit |
| HTTP thật bằng `scripts/smoke-api.mjs` | Đạt catalog 18, detail, preview, JWT, profile, cart, order history, 3 báo cáo, CSV, logout; Django dev server chạy trên DB riêng |
| Rà soát JS/JSX | 153 file, 413 relative import/export, 121 reachable module, 0 đường dẫn thiếu; 17 Legacy được loại khỏi Full, không xóa khi áp Patch; smoke .mjs kiểm tra cú pháp/chạy thật riêng |
| `check --deploy` với config production mẫu | Chạy được; còn W005/W021 do HSTS includeSubDomains/preload cố ý không tự bật; cấu hình HTTPS thật chưa kiểm tra |
| `npm run lint` / `npm run build` | Chưa xác nhận: executable từ Windows ZIP không chạy trực tiếp; thử Node CLI: thiếu eslint-plugin-react, Vite 8 từ B thiếu native Rolldown Linux. Bản package.json thực tế Vite 6; cần cài đúng dependency trên máy nhóm. Không coi là test đạt |
| PayOS / Cloudinary | Test giả lập và lỗi cấu hình đạt trong suite kế thừa; không có khóa thật, không tạo giao dịch tiền hoặc upload thật |
| MySQL / load / browser E2E | Chưa kiểm thử; không suy ra từ SQLite/unit test. Người dùng cần nghiệm thu riêng |

## 3. Những sửa đổi và quyết định kỹ thuật

| Phát hiện | Sửa trong đợt 12 | Giới hạn |
|---|---|---|
| Secret cố định, DEBUG local, CORS wildcard | Key dev sinh một lần, key production bắt buộc; DEBUG/host/origin/SSL config; static root; .gitignore | JWT cũ phải đăng nhập lại; không có production đã deploy |
| Logout có thể nhận refresh không thuộc user | So khớp user_id trước blacklist | Access đã phát chưa blacklist, hết hạn tự nhiên |
| Password đăng ký chỉ kiểm tra min length, trim có thể khác lúc login | Django validate_password, giữ whitespace, max_length, xử lý username race | Không thêm email verification/reset flow ngoài SRS |
| JWT còn hiệu lực sau đổi password | CHECK_REVOKE_TOKEN + refresh serializer xác minh hash; frontend xóa phiên khi thành công | Không tự lưu mật khẩu; JWT cũ thiếu claim bị từ chối |
| Auth endpoint không rate limit | ScopedRateThrottle và NUM_PROXIES=0; frontend 429 rõ ràng | Shared cache/proxy limiter cần ở production |
| Request auth malformed | Từ chối non-object/sai type | Không phải kiểm thử fuzz toàn bộ API |
| Lỗi render/chunk blank page | AppErrorBoundary với manual reload và cảnh báo đối soát giao dịch | Không tự replay write; chưa browser E2E |
| Admin bundle tải từ entry customer | React.lazy + Suspense | Chưa đo kích thước bundle/thời gian production |
| N+1 trong lịch sử đơn/báo giá | select_related sale và model/brand/category | Không công bố benchmark hoặc tối ưu toàn hệ thống |
| Thiếu công cụ đối soát tổng hợp | audit_laptopstore chỉ đọc | Chạy lúc writer dừng, cảnh báo không sửa tự động |
| Requirements chứa thư viện desktop/Windows không dùng | Tách runtime chính và MySQL tùy chọn | Không tự uninstall deps cũ, cài mới cần mạng |
| Sample import thiếu thông số đã có | CPU/GPU/RAM/SSD từ JSON gốc cho SKU mới, không overwrite | Dữ liệu mẫu giả lập, không xác nhận thông số thương mại |
| Legacy controller không reachable | Full bỏ 17 file, Patch không tự xóa | Kiểm tra các sửa riêng của nhóm trước khi git rm |

## 4. Kiểm thử mới (10 Django + 2 JS)

- `test_final_acceptance.AuthSecurityTests`: đăng ký mật khẩu yếu, không cấp superuser bằng payload, giữ whitespace và login đúng; đổi password vô hiệu access/refresh; refresh user inactive; logout token khác user; payload malformed; throttle chống giả X-Forwarded-For; CORS allowlist (7 test).
- `AuditTests`: dữ liệu đúng và không ghi; phát hiện mismatch không sửa (2 test).
- `IntegratedAcceptanceTest`: luồng tích hợp xuyên UC02/03/04/05/06/07/09 và audit (1 test).
- `tests/auth-api.test.js`: 429 không tự retry; refresh bị từ chối sau password change xóa phiên (2 test bổ sung).

## 5. Checklist nghiệm thu trên máy nhóm — đánh dấu khi có bằng chứng

| ID | Kiểm thử thủ công / tích hợp | Kỳ vọng | Trạng thái máy nhóm |
|---|---|---|---|
| T01 | Backup, áp Patch đúng thư mục, kiểm tra engine/name, migrate, audit | Không thêm migration; giữ DB; audit 0 lỗi | Chưa có log đợt 12 |
| T02 | Cài Full trong folder trống, migrate, bootstrap, optional import | Admin đăng nhập, 18 demo nếu import, chạy lại không trùng | Chưa có log đợt 12 |
| T03 | npm install/test/lint/build đúng dependency | 104 test; lint/build không lỗi | Chờ |
| T04 | manage.py test accounts; makemigrations check | 103 test; No changes detected | Chờ |
| T05 | FE-01–05: điều hướng, tìm, lọc, sort, phân trang, 404, reload deep route | API đúng; không trùng kết quả, khôi phục filter | Chờ browser |
| T06 | FE-06–08: biến thể, giá/tồn/SKU, thêm giỏ, ảnh lỗi | Đúng SKU, stock limit, placeholder | Chờ browser |
| T07 | FE-09–10: 320/390/768/1024/1440px; mạng lỗi, 429/401/409 | Không tràn; drawer; thông báo rõ, không báo thành công giả | Chờ browser |
| T08 | UC02: guest cart → login merge → CRUD cart → COD → history | Giá thật, không xem đơn khác, giữ hàng đúng | Chờ browser |
| T09 | UC03: xác nhận, ship/serial, paid, complete, PDF, POS, hủy | Không trừ tồn hai lần, trạng thái hợp lệ; PDF đọc được | Chờ browser |
| T10 | UC04: CRUD catalog/attributes, duyệt review, ngừng kinh doanh | Không xóa record tham chiếu, chỉ review Approved public | Chờ browser |
| T11 | UC04-02: upload JPEG/PNG/WebP hợp lệ/sai, thiếu config | URL Cloudinary thật, lỗi không thay URL cũ | Chờ API thật |
| T12 | UC05: phiếu nhiều dòng, sửa/hủy Draft, confirm lặp, serial trùng | Rollback nguyên phiếu, nhật ký đúng, lô/serial nhất quán | Chờ browser |
| T13 | UC06: coupon active/hết hạn/hết lượt, cùng key replay, hủy đơn | Server tính lại giá, không tạo đơn trùng cùng key | Chờ browser |
| T14 | UC07: đăng ký yếu, JWT cũ sau đổi password, logout, role read-only | 400/401/403/429 thích hợp, không lộ secret | Chờ browser |
| T15 | UC08: policy chung/riêng, Manual/Clearance/RestoreAuto, price history | Giá theo policy, không đổi snapshot đơn cũ | Chờ browser |
| T16 | UC09: lọc tháng/ngày/năm, doanh thu, lợi nhuận, hàng tồn, CSV | Chỉ Completed, cost null nếu thiếu lô, báo cáo không ghi DB | Chờ browser |
| T17 | PayOS: link thật, HMAC, webhook lặp, đối soát, timeout, hủy | Chỉ backend xác nhận, không double-charge, không tự hủy khi đã thu | Chờ API thật/kênh test |
| T18 | MySQL test DB, migrate từ đầu và upgrade, hai khách mua SKU cuối, coupon last-use | Một giao dịch hợp lệ, không oversell, audit nhất quán | Chờ MySQL |
| T19 | Production HTTPS, secrets, CORS, proxy, SPA fallback, staticfiles, webhook | Không DEBUG, không lộ secret, check --deploy có giải trình | Chờ triển khai |
| T20 | Tải nhiều SKU/order/report, theo dõi query/latency/memory | Thống nhất SLA với nhóm, không timeout bất thường | Chờ load test |

## 6. Lệnh smoke không tạo đơn

Chạy Django trên database thử nghiệm. Tại frontend: `npm run smoke:api` kiểm tra public catalog và guest preview. Có thể thiết lập `LAPTOPSTORE_SMOKE_BASE` nếu port khác; `LAPTOPSTORE_SMOKE_USERNAME`, `LAPTOPSTORE_SMOKE_PASSWORD` qua môi trường bảo mật nếu muốn kiểm tra JWT/profile/cart/history/report CSV; login/logout sẽ tạo/thu hồi token nhưng không chỉnh sửa giỏ hoặc đơn. Không ghi password vào Git hoặc terminal history; bỏ biến môi trường sau kiểm thử. Đừng chạy trên production với tài khoản thật nếu không được phép.

## 7. Kết luận nghiệm thu

Đạt kiểm thử tự động và kiểm thử tích hợp đã nêu. Không khẳng định mọi UC/FE đã pass E2E hoặc production-ready. Bản bàn giao cần nhóm hoàn thành T01–T20 theo môi trường của mình, đặc biệt PayOS/Cloudinary/MySQL và browser/build/lint. Không được ký nghiệm thu hoàn toàn dựa vào số bài test. Tài liệu DOCX có mô tả desktop/Express, bản thực tế dùng web React/Django; ghi rõ sai khác trong báo cáo đồ án. Giá vốn tồn đầu kỳ chưa biết, CSV báo cáo và PDF nội bộ là giới hạn có chủ đích. Tự động refund/hết hạn thanh toán/cron định giá chưa có.
