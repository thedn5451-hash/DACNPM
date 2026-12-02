
# Laptop Admin Dashboard

## 1. Giới thiệu

Giao diện quản trị hệ thống website bán laptop
thuộc dự án DACNPM.

## 2. Công nghệ sử dụng

- ReactJS
- Vite
- JavaScript
- HTML5
- CSS3
- Node.js và npm

## 3. Các phân hệ quản trị

- Dashboard: Tổng quan hệ thống.
- Login: Đăng nhập quản trị viên.
- Products: Quản lý sản phẩm.
- Orders: Quản lý đơn hàng.
- Users: Quản lý người dùng.
- Promotions: Quản lý khuyến mãi.
- Reports: Báo cáo và thống kê.

## 4. Hướng dẫn cài đặt và chạy dự án

### Bước 1: Cài đặt Node.js

Tải và cài đặt Node.js tại:
https://nodejs.org/

Kiểm tra phiên bản:

```bash
node -v
npm -v
```

### Bước 2: Di chuyển vào thư mục laptop-admin

Mở Terminal tại thư mục gốc DACNPM:

```bash
cd laptop-admin
```

### Bước 3: Cài đặt thư viện

```bash
npm install
```

### Bước 4: Khởi chạy dự án

```bash
npm run dev
```

### Bước 5: Truy cập website

Mở trình duyệt tại địa chỉ:

http://localhost:5173

Nếu cổng 5173 đã được sử dụng, hãy truy cập
địa chỉ được hiển thị trong Terminal.

## 5. Dừng chương trình

Nhấn `Ctrl + C` trong Terminal.

## 6. Cấu trúc thư mục

```text
laptop-admin/
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   ├── layouts/
│   ├── pages/
│   ├── styles/
│   ├── App.jsx
│   └── main.jsx
├── .gitignore
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
└── README.md
```

## 7. Lưu ý

- Thực hiện các lệnh npm trong thư mục laptop-admin.
- Không commit node_modules lên GitHub.
- Không commit file .env chứa thông tin bảo mật.
- Cài đặt lại thư viện khi có thay đổi về dependencies.
- Các chức năng sử dụng API cần khởi chạy Backend
  và cấu hình kết nối phù hợp.
