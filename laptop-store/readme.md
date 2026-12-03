# LaptopStore — Bản bàn giao đợt 12

Website React/Vite + Django REST Framework; SQLite cho phát triển, MySQL tùy chọn. Đối chiếu tài liệu `TÀI LIỆU PHÂN TÍCH.docx` (UC01–UC09 và FE-01–FE-10). Tài liệu gốc sử dụng Express/MySQL trong một số phần; mã thực tế giữ Django/DRF và các migration 0001–0009. React Admin thay thế giao diện controller cũ.

## 1. Chọn cách cài đặt

**Project đang chạy đợt 11:** dùng ZIP Patch, giải nén tại `DACNPM-copy/laptop-store` sau khi dừng server và sao lưu/commit các thay đổi nhóm. Patch không có database, không tự xóa file. Không giải nén vào bên trong frontend hoặc laptop-backend. Dùng đúng database và môi trường ảo cũ; không chạy seed nếu không muốn thêm catalog mẫu.

**Cài mới:** giải nén ZIP Full Project vào thư mục trống, vào `laptop-store/`. ZIP không chứa database, tài khoản, secret, venv, node_modules, lockfile, hoặc build. Chạy migration để tạo database riêng; tùy chọn nhập 18 sản phẩm mẫu (dữ liệu giả lập từ JSON gốc, không dùng cho kinh doanh thật). Admin được tạo bằng lệnh bootstrap, không có mật khẩu hard-code. Full đã bỏ 17 file JS/JSX Legacy không còn reachable; Patch giữ các file cũ nguyên trạng để không xóa chỉnh sửa nhóm.

## 2. Backend — Windows PowerShell

Cài Python 3.12 (Django 5.2 hỗ trợ Python 3.10 trở lên; thử nghiệm đợt 12 dùng Python 3.13). Với cài mới:

```powershell
cd laptop-backend
py -3.12 -m venv .venv
$py = '.\.venv\Scripts\python.exe'
& $py -m pip install -r requirements.txt
& $py manage.py migrate
& $py manage.py setup_roles
& $py manage.py bootstrap_admin
# Chỉ khi muốn nhập dữ liệu demo vào database mới:
& $py manage.py import_sample_catalog
& $py manage.py check
& $py manage.py audit_laptopstore
& $py manage.py runserver
```

Lưu mật khẩu Admin được in một lần. Chạy lại bootstrap không đổi mật khẩu; nếu đã có admin không cần tạo lại. Nếu dùng `venv` thay `.venv`, sửa đường dẫn `$py`. Với MySQL, cài `requirements-mysql.txt` và cấu hình trước migration (xem [triển khai](docs/DEPLOYMENT.md)).

**Cập nhật đợt 11:** dừng server; xác nhận DB thực tế bằng `& $py manage.py shell -c "from django.conf import settings; print(settings.DATABASES['default']['ENGINE']); print(settings.DATABASES['default']['NAME'])"`. Sao lưu SQLite tại đúng path hoặc dump MySQL. Sau khi giải nén patch, chạy `& $py -m pip install -r requirements.txt` (MySQL dùng file mysql), `& $py manage.py migrate --plan`, `& $py manage.py migrate`, `& $py manage.py check`, `& $py manage.py makemigrations --check --dry-run`, `& $py manage.py audit_laptopstore`. Đợt 12 không có migration mới; migration cuối vẫn 0009. Kiểm tra test như mục 4. Lệnh audit chỉ đọc; nếu báo lỗi, dừng và đối soát, không tự sửa. Chạy khi không có người ghi DB. Đừng dùng --fake hoặc thay DB bằng bản demo.

**Thay đổi phiên đăng nhập:** server phát triển tự tạo `.django-secret-key` cục bộ nếu không có DJANGO_SECRET_KEY. Key mặc định cố định trước đây không còn được chấp nhận. Nếu đã đặt DJANGO_SECRET_KEY ngắn hơn 50 ký tự, thay bằng key mạnh. JWT cũ thiếu claim ràng buộc mật khẩu cũng hết hiệu lực. Sau cập nhật, đăng nhập lại; mật khẩu và dữ liệu tài khoản vẫn giữ nguyên. Đổi mật khẩu yêu cầu đăng nhập lại mọi phiên JWT. Logout thu hồi refresh của chính mình; access đã phát vẫn có hiệu lực tối đa đến hết hạn (trừ khi đổi mật khẩu/vô hiệu hóa tài khoản).

## 3. Frontend

Terminal khác, tại `laptop-store/frontend`:

```powershell
npm install
npm test
npm run lint
npm run build
npm run dev
```

Dùng Node 22 LTS phù hợp Vite 6 và package.json. Không thay lockfile cũ trong Patch; cài mới sẽ sinh lockfile. Sau khi build/lint thành công, có thể commit lockfile mới cùng nhóm để tái lập dependency. Nếu cổng 5173 bận, dừng tiến trình cũ hoặc thêm origin mới vào `DJANGO_CORS_ORIGINS`; không bật CORS toàn bộ. Vite default `http://localhost:5173`, API `http://127.0.0.1:8000` (`frontend/.env.local` chỉ chứa `VITE_API_BASE_URL`). Không nhập secret vào biến VITE_*. Không mở trực tiếp index.html bằng file://, không chạy sample mock server thay Django.

- Cửa hàng: http://localhost:5173/
- Admin React: http://localhost:5173/admin (admin.html chỉ redirect tương thích)
- API sản phẩm: http://127.0.0.1:8000/api/products/
- Django Admin: http://127.0.0.1:8000/admin/ (superuser)

## 4. Kiểm thử

```powershell
# backend
& $py manage.py test accounts --noinput
& $py manage.py audit_laptopstore
# frontend (terminal riêng)
npm test
npm run lint
npm run build
npm run smoke:api # khi Django đang chạy
```

Kỳ vọng 103 bài backend, 104 bài frontend. Lệnh test backend dùng DB kiểm thử do Django tạo, không thay dữ liệu ứng dụng; vẫn kiểm tra biến môi trường và quyền DB trước khi chạy. Đối với MySQL, dùng DB test riêng được cấp quyền, không chạy trực tiếp trên production. Kiểm tra chi tiết: [nghiệm thu](docs/ACCEPTANCE.md), [ma trận UC/FE](docs/TRACEABILITY.md), [API](docs/API.md), [hướng dẫn sử dụng](docs/USER_GUIDE.md), [triển khai](docs/DEPLOYMENT.md), [Legacy](docs/LEGACY.md).

## 5. Phạm vi nghiệm thu

Backend Django và JS unit/API service tests đã chạy trên bản sao, SQLite migration mới và nâng cấp đã kiểm tra. PayOS/Cloudinary chỉ kiểm thử giả lập; MySQL, production build/lint trên bộ dependency chính thức, browser E2E và tải thực tế cần chạy tại máy nhóm. Không tự tuyên bố production-ready hoặc nghiệm thu hoàn toàn. Không dùng mã thẻ, tài khoản ngân hàng, API secret, database thật trong test hoặc Git.
