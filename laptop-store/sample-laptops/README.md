# Dữ liệu mẫu LaptopStore

`laptops.json` là 18 laptop giả lập từ bản A gốc; không phải catalog thương mại được xác minh. Dùng `python manage.py import_sample_catalog` từ `laptop-backend` sau migration. Import chỉ thêm SKU mới; giá, tồn kho và thông số SKU cũ không bị ghi đè. CPU/GPU/RAM/SSD lấy từ trường có sẵn của JSON, 1 TB quy đổi 1024 GB theo cách biểu diễn cấu hình; không gán màn hình, OS, hình ảnh, đánh giá, giá nhập hoặc serial giả.

Mock server cũ không còn thuộc runtime của Full Project; nếu đã tồn tại trong project nâng cấp, không chạy nó thay Django vì chỉ phục vụ catalog giả lập và không hỗ trợ JWT, giỏ hàng, đơn hàng hoặc quản trị.
