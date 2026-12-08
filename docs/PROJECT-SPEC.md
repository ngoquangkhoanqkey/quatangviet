# Đặc tả Givana

Nguồn yêu cầu là `GIVANA_Bo_Prompt_Claude_Code.docx`, Prompt 01–08. [UI-ANALYSIS.md](UI-ANALYSIS.md) lưu quan sát Sagourmet. Givana dùng bảng màu xanh rêu, kem, đồng, typography serif cho tiêu đề và ảnh minh họa riêng từ [ASSETS.md](ASSETS.md).

## Kiến trúc

Ứng dụng MVC Node.js LTS, Express 5 và EJS. TiDB Cloud Starter MySQL-compatible được truy cập qua `mysql2/promise` với TLS xác thực chứng chỉ và pool tối đa 5 kết nối. CSS/JS storefront dùng Bootstrap Icons và Swiper. Admin dùng AdminLTE, Bootstrap 5 và Quill. Multer nhận multipart, Sharp kiểm tra và chuyển đổi ảnh để lưu Cloudinary, Zod xác thực biểu mẫu. Session được lưu bằng `express-session` và bảng TiDB. Bcrypt băm mật khẩu và Helmet đặt HTTP security headers. Playwright kiểm tra storefront và Admin.

## Tuyến công khai

| Tuyến | Hành vi |
| --- | --- |
| `/` | Hero Swiper từ MySQL, nhóm danh mục, nổi bật, bộ sưu tập, banner phụ, video, bài viết, form tư vấn, thương hiệu |
| `/san-pham`, `/danh-muc/:slug`, `/thuong-hieu/:slug`, `/tim-kiem?q=` | Danh sách phân trang, lọc giá và thương hiệu, tìm tên/SKU có hoặc không dấu, sắp xếp theo lựa chọn cho phép |
| `/san-pham/:slug` | Gallery phóng to, thông tin và giá, thêm sản phẩm có giá vào giỏ, liên hệ và sản phẩm liên quan |
| `/gio-hang`, `/thanh-toan`, `/dat-hang/:code` | Giỏ hàng theo phiên, sửa số lượng và xóa, địa chỉ giao hàng, tổng thanh toán, đặt hàng COD và xác nhận theo phiên |
| `/bai-viet`, `/danh-muc-bai-viet/:slug`, `/bai-viet/:slug` | Danh sách, bài chi tiết, nội dung Quill qua bộ lọc HTML, bài liên quan |
| `/gioi-thieu`, `/lien-he` | Nội dung cấu hình trong Admin và yêu cầu tư vấn lưu MySQL |
| `/chinh-sach-bao-mat`, `/chinh-sach-doi-tra`, `/huong-dan-dat-hang` | Trang từ cấu hình, nội dung trống hiển thị trạng thái đang cập nhật và dùng noindex |
| `/health`, `/robots.txt`, `/sitemap.xml` | Readiness SQL, hướng dẫn crawler và danh sách URL công khai |

## Quản trị

Quyền `admin` quản lý mọi chức năng. `editor` quản lý các loại nội dung và thư viện ảnh. Các quyền được kiểm tra trên server ở mọi lần truy cập, bao gồm bản xem trước nội dung nháp. Hồ sơ khách liên hệ, đơn hàng và cấu hình thuộc quyền admin. Tài khoản chỉ được quản lý bởi admin, gồm tạo, sửa, đổi mật khẩu và khóa. Admin xem đơn hàng cùng sản phẩm, SKU, đơn giá, số lượng và địa chỉ giao hàng. Quy trình COD gồm xác nhận, giao hàng và hoàn tất khi đã thu tiền. Phương thức thanh toán hiện hành là COD với phí giao hàng cố định lấy từ cấu hình.
