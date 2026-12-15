# Givana · Tiến độ triển khai

Yêu cầu theo Prompt 01–08 của `GIVANA_Bo_Prompt_Claude_Code.docx` và cập nhật TiDB Cloud Starter + Cloudinary. Windows chạy Node.js 22.14.0 và npm 11.9.0. Xem [TEST-REPORT.md](TEST-REPORT.md) cho kết quả trên TiDB thật.

Khi tiếp tục theo Prompt 09, đối chiếu tiêu chí và kết quả theo thứ tự 01–08. Bắt đầu từ mục còn thiếu hoặc cần kiểm thử lại.

| Prompt | Trạng thái | Phụ thuộc | Điều kiện nghiệm thu và file chính |
| --- | --- | --- | --- |
| 01 · Khởi tạo | Đạt cục bộ | | Khảo sát các loại trang tại bốn viewport. Express/EJS khởi động, trang chủ trả 200. `server.js`, `src/app.js`, `package.json`, `docs/UI-ANALYSIS.md`. |
| 02 · Database | Đạt trên TiDB v8.5.3-serverless | 01 | 16 bảng gồm hai bảng đơn hàng, seed riêng, tạo Admin, kiểm tra session, CRUD, FK, phân trang và tìm kiếm. `database/`, `scripts/init-db.js`, `scripts/test-db.js`, `scripts/create-admin.js`, `src/models/`. |
| 03 · Trang chủ | Đạt Playwright | 02 | Hero, danh mục, sản phẩm, bộ sưu tập, tư vấn, bài viết, video và logo/ảnh có nguồn. `src/views/pages/home.ejs`, `src/views/partials/`, `public/`. |
| 04 · Trang khách | Đạt kiểm thử HTTP | 02, 03 | Catalogue, chi tiết, thương hiệu, bài viết, liên hệ, giới thiệu và chính sách; 404 đúng; liên hệ ghi SQL. `src/controllers/web/store.js`, `src/routes/web.js`, `src/views/pages/`. |
| 05 · Admin | Đạt kiểm thử HTTP | 02 | Admin/editor, CRUD nội dung, Quill, preview, media, liên hệ, settings và tài khoản. `src/controllers/admin/manage.js`, `src/routes/admin.js`, `src/views/admin/`. |
| 06 · Bảo mật, SEO, media | Đạt trên Cloudinary và TiDB thật | 04, 05 | TiDB TLS xác thực, session, CSRF, kiểm tra ảnh trước khi upload, lưu URL/public ID, allowlist image và SEO. `src/services/`, `src/config/`, [SECURITY-REPORT.md](SECURITY-REPORT.md). |
| 07 · Kiểm thử | Đạt TiDB, Cloudinary và Playwright | 03–06 | Unit, integration, Playwright bảy viewport và kiểm tra riêng với dịch vụ ảnh thật. `tests/`, `scripts/browser-test.js`, `scripts/test-cloudinary.js`, `screenshots/`. |
| 08 · Bàn giao | Đạt backup/restore trên TiDB | 07 | Tài liệu cài đặt và sản phẩm kết nối TiDB. Ubuntu/HTTPS chờ staging được cấp quyền. `ecosystem.config.cjs`, `scripts/backup.js`, `docs/`. |
| Giỏ hàng và COD | Đạt trên TiDB và Playwright | 02–05 | Thêm, sửa, xóa hàng và đặt COD. Gửi lại cùng biểu mẫu chỉ ghi một đơn. Admin xem từng mặt hàng, tiến độ giao hàng và trạng thái thu tiền. `database/schema.sql`, `src/controllers/web/checkout.js`, `src/controllers/admin/orders.js`. |
| Chỉnh sửa liên hệ và cấu hình biểu mẫu | Đạt trên TiDB và Playwright | 04, 05 | Admin sửa dữ liệu và ngày giờ gửi của từng yêu cầu. Cấu hình nhãn, gợi ý, thứ tự và chế độ hiển thị dùng chung cho trang chủ và trang Liên hệ. `src/controllers/admin/manage.js`, `src/validators/contact.js`. |
| Tiêu đề trang Liên hệ | Đạt trên TiDB và Playwright | 04, 05 | Admin cấu hình riêng nội dung, cỡ chữ và màu chữ của tiêu đề đầu trang và tiêu đề khung tư vấn. Có thể khôi phục giá trị mặc định cho từng ô. `src/views/admin/form.ejs`, `src/views/pages/contact.ejs`. |
| Hiệu ứng sản phẩm | Đạt kiểm thử Playwright | 03, 04 | Thẻ xuất hiện khi cuộn tới và phản hồi khi rê chuột. Gallery giữ ảnh cũ đến khi ảnh kế tiếp tải xong, chuyển mờ và hỗ trợ giảm chuyển động. `public/css/product.css`, `public/js/store.js`. |
| SEO Google cho Quà Tặng BAL | Đạt kiểm thử trên `givana_test` | 04, 06 | URL chính và sitemap dùng `quatangbal.vn`. Phân trang có URL riêng, trang lọc có `noindex` và sitemap có ảnh sản phẩm, bài viết. Admin cấu hình tiêu đề, mô tả trang chủ và mã xác minh Search Console. `src/services/seo.js`, `src/controllers/web/store.js`. |
 
## Nhật ký

- Đọc DOCX, kiểm kê workspace, bổ sung khảo sát trang bài viết, tìm kiếm, giới thiệu. Khởi tạo app trong thư mục hiện có.
- Nạp schema trên MariaDB cục bộ cách ly để phát triển. Sau đó tải và kiểm tra checksum bản Oracle MySQL 8.4.13, tạo database local/test riêng và chuyển sang MySQL chính thức.
- Sửa tìm kiếm tiếng Việt không dấu, chuẩn hóa kiểu ngày MySQL trả về và pin khóa RSA của MySQL. Unit test và integration test MySQL đạt.
- Hoàn thiện ảnh Givana tự tạo, storefront, Admin và tài liệu đóng gói. Đã sửa favicon và thao tác đóng menu Admin mobile. Playwright đạt bảy viewport và kiểm tra 55 liên kết.
- Xác minh `npm ci` từ lockfile, khởi động `npm start` với MySQL 8.4.13, kiểm tra tài khoản Admin cục bộ và khôi phục một backup SQL kèm ảnh sang schema khác.
- Rà lại Prompt 03 và 04. Menu hiển thị toàn bộ cây danh mục đang hoạt động. Thẻ bài viết có một liên kết được đặt tên theo tiêu đề, dùng cho cả ảnh và chữ.
- Chuyển cấu hình sang TiDB Starter hiện có. Sửa phân trang để TiDB dùng số nguyên hợp lệ. Kiểm thử TLS 1.3, seed, session, Admin, storefront và khôi phục SQL trên TiDB.
- Chuyển upload sang Cloudinary. TiDB giữ URL và public ID. Kiểm thử luồng Admin bằng Cloudinary mô phỏng trong khi chờ key của tài khoản thật.
- Bổ sung giỏ hàng và thanh toán COD. Áp dụng schema đơn hàng vào hai database hiện có. Kiểm thử giá thay đổi, gửi đơn đồng thời, bảo vệ thông tin đơn theo phiên và luồng mua hàng trên mobile.
- Đã kết nối Cloudinary trong môi trường cục bộ. Lệnh `node scripts/test-cloudinary.js --with-db` tải ảnh WebP thật, đọc từ CDN, xác minh URL và public ID trên TiDB thử nghiệm rồi dọn dữ liệu thử. Đã nạp cấu hình vào Admin cổng 3000.
- Render đã build thành công. Sửa cấu hình cục bộ để dùng `RENDER_EXTERNAL_URL` khi `APP_URL` trống. Unit test và mô phỏng production với TiDB thật đã đạt. Lượt deploy trên Render cần lưu cấu hình hoặc nhận bản sửa từ kho mã.
- Bổ sung bảy màu giao diện, tiêu đề Giới thiệu và thông báo đầu trang trong Admin. Tên website được dùng trên các trang công khai và trong đoạn Giới thiệu mẫu. Các trường mới dùng bảng settings hiện có.
- Cập nhật giao diện Admin gồm đăng nhập, menu theo nhóm, tổng quan với lối tắt tạo nội dung, danh sách có ảnh thu nhỏ và biểu mẫu Cấu hình chia theo nhóm.
- Sửa việc trình duyệt giữ CSS cũ sau khi Render deploy HTML mới. URL CSS và JavaScript trên production mang dấu nhận diện theo nội dung tệp.
- Bỏ thông báo mặc định ở đầu trang. Thanh trên cùng hiển thị khi có hotline hoặc thông báo được thiết lập trong Admin.
- Ngày 14/12/2026, `npm test` đạt 11/11 và `npm run test:integration` đạt 12/12 trên `givana_test`. Playwright với Chrome đã lưu cấu hình qua Admin, gửi yêu cầu từ website, sửa yêu cầu đã lưu và kiểm tra bố cục trên màn hình 390 px và 1440 px.
- Ngày 15/12/2026, `npm test` đạt 11/11 và `npm run test:integration` đạt 12/12 trên `givana_test`. Playwright với Chrome đã kiểm tra chọn màu, lưu hai tiêu đề, đọc cỡ chữ trên màn hình 390 px và 1440 px, và khôi phục mặc định.
- Sau cập nhật hiệu ứng sản phẩm, `npm test` đạt 11/11. Playwright với Chrome trên `givana_test` đạt kiểm tra storefront ở bảy kích thước, giỏ hàng COD trên điện thoại và luồng Admin. Kiểm tra riêng ở 1440 px và 390 px đã xác nhận hover, cuộn, chọn ảnh liên tiếp, lỗi tải ảnh, phóng to và chế độ giảm chuyển động.
- Kiểm tra HTTP trên `quatangbal.vn` ghi nhận canonical và sitemap của bản đang chạy trỏ tới `quatangviet.onrender.com`. Bản sửa đạt `npm test` 11/11 và `npm run test:integration` 12/12. Playwright kiểm tra cấu hình production với TiDB thử nghiệm, phân tích sitemap gồm 66 trang và 46 ảnh, đồng thời xác nhận canonical, phân trang và JSON-LD trên các trang mẫu.
