# Rà soát mã Legacy

Phương pháp: parse toàn bộ JS/JSX bằng Babel parser; duyệt static import/export và literal dynamic import từ `index.html → src/main.jsx` và `admin.html → src/admin.jsx`. Kiểm tra test import và không còn entrypoint HTML trỏ controller. Đây là kiểm tra tĩnh, không thay thế browser/build; không chứng minh các chỉnh sửa riêng trên máy nhóm đã không tham chiếu chúng.

Kết quả trên bản nâng cấp: 153 file JS/JSX parse, 413 import/export tương đối, 121 module JS/JSX reachable, 0 đường dẫn thiếu. 17 file không reachable thuộc runtime controller cũ:

- `frontend/account-controller.js`
- `frontend/admin.js`
- `frontend/app.js`
- `frontend/cart-controller.js`
- `frontend/catalog-controller.js`
- `frontend/config.js`
- `frontend/core.js`
- `frontend/order-controller.js`
- `frontend/product-service.js`
- `frontend/router.js`
- `frontend/src/LegacyPage.jsx`
- `frontend/src/StorefrontApp.jsx`
- `frontend/src/admin-runtime.js`
- `frontend/src/legacy/LegacyPanels.jsx`
- `frontend/src/legacy/panels-runtime.js`
- `frontend/src/routes/legacyNavigation.js`
- `frontend/src/storefront-runtime.js`

ZIP Full không chứa 17 file này. ZIP Patch không tự xóa bất kỳ file nào để bảo toàn thay đổi nhóm. Nếu muốn xóa ở repository hiện hữu: commit/backup trước, kiểm tra không có import hoặc thay đổi riêng, sau đó dùng git rm từng file có trong danh sách và chạy lại test/lint/build/browser. Không xóa `admin.html`, `src/admin.jsx`, `admin.css`, `styles.css`, public/assets hoặc các CSS chung; chúng vẫn có tác dụng. `sample-laptops/server.py` là mock chỉ đọc, không có trong Full, không dùng để chạy hệ thống. Dữ liệu JSON gốc được giữ.

AdminApp hiện lazy-load bằng React.lazy/Suspense; customer không tải chunk Admin cho đến khi vào route quản trị (thiết kế, chưa đo bundle production). AppErrorBoundary hiển thị lỗi render và yêu cầu reload có chủ đích, không tự replay giao dịch. Không chuyển sang thư viện UI mới, không chỉnh sửa layout đã ổn định.
