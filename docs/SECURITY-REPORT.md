# Kiểm tra bảo mật

Ngày 08/12/2026. Phạm vi là ứng dụng cục bộ và MySQL test tách biệt. Các kết quả kiểm thử chi tiết nằm trong [TEST-REPORT.md](TEST-REPORT.md).

| Hạng mục | Biện pháp và kết quả kiểm tra |
| --- | --- |
| Xác thực | Bcrypt cost 12, session lưu TiDB. Regenerate session khi đăng nhập. Cookie HttpOnly, SameSite=Lax và Secure khi production chạy HTTPS. Đổi mật khẩu hoặc khóa tài khoản có hiệu lực khi yêu cầu tiếp theo xác minh lại danh tính. |
| Quyền và CSRF | Mọi route thay đổi dữ liệu yêu cầu CSRF. Logout chỉ POST. Các thao tác tài khoản, cấu hình và liên hệ dành cho admin. Đã thử editor, truy cập chưa xác thực, khóa tài khoản và bảo vệ admin cuối. |
| Truy vấn | Các giá trị từ request dùng prepared statements. Tên bảng, trường lọc và biểu thức sắp xếp chỉ đi từ cấu hình server. Ký tự wildcard tìm kiếm được xử lý dưới dạng văn bản. |
| HTML và URL | Escape đầu ra EJS. Allowlist sanitize-html cho nội dung Quill. Ảnh upload trong HTML phải có trong thư viện Givana. CSP chỉ cho ảnh nội bộ và CDN Cloudinary đã cấu hình trong mã nguồn, video YouTube tải sau tương tác. |
| Ảnh và multipart | Multer tối đa sáu ảnh, 5 MB/ảnh. Kiểm tra signature, nội dung và 24 megapixel. Sharp chuẩn hóa WebP trong bộ nhớ, backend tải lên Cloudinary với public ID ngẫu nhiên. TiDB chỉ ghi URL và public ID cho media mới. Test file giả, file quá lớn và URL ngoài thư viện đã đạt với dịch vụ ảnh mô phỏng. |
| Xử lý lỗi | 404/500 có mã HTTP đúng. Health trả 503 nếu DB không hoạt động. Trang lỗi không hiển thị stack trace hoặc dữ liệu nội bộ. |
| Kết nối DB | TiDB yêu cầu TLS tối thiểu 1.2, xác thực certificate và hostname. Kiểm thử thực tế đàm phán TLS 1.3. Pool tối đa 5 kết nối. |

## Dependency

Lượt kiểm tra đầu có cảnh báo Sharp/libvips và mysql2 lồng trong dependency session. Đã nâng Sharp lên 0.35.6 và dùng session store MySQL dựa trên pool `mysql2` hiện có, loại bản mysql2 trùng từ dependency cũ. npm audit còn một cảnh báo mức thấp với tính năng xuất HTML của Quill 2.0.3. Ứng dụng tránh API xuất HTML được nêu trong cảnh báo, áp dụng allowlist phía server và kiểm tra nội dung được lọc trên MySQL. [Advisory Quill](https://github.com/advisories/GHSA-v3m3-f69x-jf25).

Media được giữ lại trong thư viện khi sửa hoặc xóa nội dung vì nhiều bản ghi hoặc đoạn rich text có thể dùng chung ảnh. Ảnh có đường dẫn local cũ được phục vụ ở chế độ chỉ đọc. [Hướng dẫn vận hành](DEPLOYMENT.md).
