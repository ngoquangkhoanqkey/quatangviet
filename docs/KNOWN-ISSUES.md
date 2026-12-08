# Giới hạn đã xác nhận

- Dữ liệu seed và ảnh sản phẩm là minh họa. Logo chính thức, địa chỉ, hotline, Zalo, chính sách và thông tin pháp nhân điền từ tài liệu đã duyệt trong Admin. Các liên kết phụ thiếu dữ liệu được ẩn.
- npm audit còn một cảnh báo thấp cho Quill 2.0.3. Cách xử lý của Givana và giới hạn kiểm thử nằm trong [SECURITY-REPORT.md](SECURITY-REPORT.md).
- Môi trường thực thi là Windows cục bộ. Hướng dẫn Ubuntu, Nginx, HTTPS và PM2 đã được cung cấp, chờ kiểm tra trên staging được cấp quyền. Xem [DEPLOYMENT.md](DEPLOYMENT.md).
- Tải ảnh thật lên Cloudinary cần ba biến `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` và `CLOUDINARY_API_SECRET`. Kết quả hiện tại kiểm chứng luồng với Cloudinary mô phỏng. [Cài đặt](INSTALLATION.md).
- Media đã tải được giữ lại sau khi bỏ khỏi sản phẩm/bài viết để bảo vệ các tham chiếu dùng chung. Việc dọn bộ lưu trữ thuộc phiên bảo trì riêng.
