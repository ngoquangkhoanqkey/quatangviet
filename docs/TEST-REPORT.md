# Báo cáo kiểm thử Givana

## Cache CSS và JavaScript sau deploy

- Sau deploy, `quatangbal.vn` trả CSS Admin mới với cache trình duyệt 24 giờ. Đường dẫn cũ trên trang Admin có thể tiếp tục sử dụng bản tải trước đó.
- Kiểm thử production đối chiếu URL theo nội dung và tệp CSS/JS trả về. Playwright trên Edge nạp sẵn CSS cũ, đăng nhập Admin và xác nhận bảng Tổng quan hiển thị đúng với CSS mới.

## Giao diện quản trị

- 10 unit test và 11 kết quả integration đạt trên TiDB thử nghiệm. Các kiểm thử bao gồm đăng nhập, phân quyền, CRUD, ảnh, liên hệ và đơn hàng.
- Playwright trên Edge xác minh hiện và ẩn mật khẩu, menu mobile, lọc sản phẩm và các trang Admin ở độ rộng 1440, 390 và 360 px. Lỗi DNS TiDB ở lượt đầu đã qua sau khi chạy lại.

## Cấu hình nhận diện website

- 10 unit test và 11 kết quả integration đạt. TiDB thử nghiệm đã lưu tên, tiêu đề Giới thiệu, thông báo và màu giao diện. Kiểm thử xác minh tiêu đề dùng tên mới, giữ nội dung tự soạn, từ chối giá trị màu sai và hiển thị trang 404 đúng.
- Playwright trên Edge kiểm tra màu mặc định, màu tùy chỉnh, nội dung và tên dài ở các chiều rộng desktop và mobile.

## Kiểm tra kết nối lưu trữ ảnh

- `npm test` có 9 kết quả đạt. `npm run test:integration` có 11 kết quả đạt trên TiDB thật với Cloudinary mô phỏng, gồm tải ảnh và gắn ảnh vào sản phẩm, bài viết và banner.
- `npm run cloudinary:test` đạt trên Cloudinary thật. Ảnh WebP đọc được từ CDN và ảnh thử đã được dọn.
- `node scripts/test-cloudinary.js --with-db` đạt trên Cloudinary và TiDB thật. Xác minh URL và public ID trong `media` của `givana_test`. Một lần tải đầu lỗi kết nối, sau đó thử lại thành công và xác nhận đã dọn ảnh thử cũ.
- Kiểm thử HTTP dùng Admin và schema thử nghiệm xác nhận tải ảnh thật qua biểu mẫu, thấy ảnh trong Thư viện ảnh, gắn ảnh vào sản phẩm, bài viết và banner, rồi đọc ảnh WebP từ CDN. Đã dọn bản ghi và ảnh thử.
- Admin cục bộ trên cổng 3000 đã nạp cấu hình Cloudinary. Đăng nhập, mở Thư viện ảnh và từ chối tệp ảnh sai định dạng đều đạt.

## Giỏ hàng và thanh toán COD

| Phép thử | Kết quả |
| --- | --- |
| Cập nhật schema TiDB | Đạt trên `givana` và `givana_test`. Lệnh thêm `orders` và `order_items` vào schema hiện có. |
| `npm test` | 9 đạt, 0 lỗi. |
| `npm run test:integration` | 11 đạt, 0 lỗi theo TAP. Xác minh giỏ hàng, phí giao hàng khác 0, giá đổi trước khi đặt, gửi đồng thời chỉ tạo một đơn, xác nhận riêng theo phiên và quyền Admin. |
| Playwright trên Edge | Đạt storefront ở 7 viewport và 57 liên kết. Từ viewport 390×844, khách đặt COD và nhận mã đơn. Admin desktop mở đơn và thấy sản phẩm, số lượng và giá. |
| HTTP cục bộ với `givana` | Đạt trên cổng 3000. Kiểm tra thêm và xóa giỏ, mở checkout, đăng nhập Admin và mở danh sách đơn, sản phẩm. Đơn kiểm thử được tạo trong `givana_test`. |

Kiểm thử TiDB xác nhận trạng thái đã thu tiền khi hoàn tất đơn COD. Sau khi xóa sản phẩm, đơn vẫn giữ tên, SKU, giá và số lượng tại thời điểm mua. Lượt Playwright mặc định thiếu Chromium trong cache. Lượt chạy lại dùng Edge có sẵn. Một số lượt gặp DNS và timeout kết nối TiDB. Lượt Playwright cuối thoát thành công, và lần kiểm tra tiếp theo của `/health` và `/gio-hang` trên cổng 3000 đều trả HTTP 200.

## Lượt chuyển sang TiDB Cloud Starter và Cloudinary

Ngày 08/12/2026. Kết nối thực đến TiDB `8.0.11-TiDB-v8.5.3-serverless` dùng TLS 1.3 xác thực certificate và hostname. Schema `givana` có 14 bảng. Seed xác nhận 8 danh mục, 5 thương hiệu, 40 sản phẩm, 6 bài và 3 banner. Test nghiệp vụ chạy trên `givana_test`.

| Phép thử | Kết quả |
| --- | --- |
| `npm run db:test -- --test --session` | Đạt. Lưu, đọc qua store khác, gia hạn và xóa phiên. |
| `npm test` | 9 đạt, 0 lỗi. Kiểm tra thêm TLS, phân trang và dữ liệu media. |
| `npm run test:integration` | 10 đạt, 0 lỗi theo TAP, gồm một nhóm cha và chín ca con. DB thật, Cloudinary mô phỏng. |
| `npm run test:browser` | Đạt 7 viewport và luồng Admin. Kiểm tra 56 liên kết, xuất bản sản phẩm và hiển thị ảnh mô phỏng. |
| HTTP và Admin cục bộ | Đạt với DB `givana`. Trang chủ, `/health`, đăng nhập, dashboard và đăng xuất. |
| Backup và restore | Đạt. SHA-256 đúng, khôi phục sang một schema TiDB rỗng, xác nhận 40 sản phẩm và 0 session. |
| `npm run cloudinary:test` | Bị chặn do thiếu ba biến Cloudinary trong `.env`. |

TiDB từ chối hình thức bind số JavaScript dạng DOUBLE tại `LIMIT` trong lượt đầu. Sau khi chuyển phần phân trang sang số nguyên đã kiểm tra, integration và Playwright chạy qua. Tiện ích mysqldump báo lỗi savepoint với TiDB. Bản backup mới đọc snapshot và restore bằng mysql2, đã kiểm chứng trên schema độc lập. Lỗi DNS ngắt quãng xuất hiện trong vài lượt; các lần kết nối thành công giữ nguyên TLS xác thực.

## Kết quả lịch sử trước khi chuyển TiDB

Ngày 08/12/2026. Windows, Node.js 22.14.0, npm 11.9.0, MySQL Community Server 8.4.13 và Chrome 158 qua Playwright 1.65.2. Integration và Playwright dùng `givana_test`. Khôi phục sử dụng một schema mới cùng thư mục ảnh riêng.

| Bộ kiểm thử | Đạt | Lỗi | Bị chặn | Kết quả |
| --- | ---: | ---: | ---: | --- |
| `npm ci` | 1 | 0 | 0 | Cài từ lockfile và chạy postinstall để chép tài nguyên frontend. |
| `npm test` | 6 | 0 | 0 | Zod, giá, tiếng Việt, HTML, mật khẩu, đường dẫn và phản hồi khi DB lỗi. |
| `npm run test:integration` | 10 | 0 | 0 | TAP đếm một suite cha và chín ca con. Dữ liệu được kiểm tra trên MySQL 8.4.13. |
| `npm run test:browser` | 8 | 0 | 0 | Bảy viewport storefront và một luồng Admin. 9 tuyến công khai mỗi viewport, 55 liên kết nội bộ, không có lỗi console/ảnh trong lượt cuối. |
| Backup/restore | 1 | 0 | 0 | Kiểm tra SHA-256 của SQL và ảnh. Khôi phục sang schema rỗng, gọi health, mở sản phẩm và tải ảnh từ storage khôi phục. |
| `npm audit` | — | 1 cảnh báo thấp | 0 | Quill 2.0.3. Chi tiết và biện pháp giảm rủi ro trong [SECURITY-REPORT.md](SECURITY-REPORT.md). |
| Triển khai Ubuntu/HTTPS | — | — | 1 | Chưa có staging được cấp quyền. Phần nghiệm thu cục bộ đã chạy trên Windows. |

## Luồng đã xác minh

- Trang chủ 200, sản phẩm/danh mục/thương hiệu, bài viết, giới thiệu, liên hệ, chính sách, health, sitemap và robots. Slug không tồn tại trả 404.
- MySQL lưu session, login đúng/sai, từ chối khi thiếu CSRF, quyền editor, đổi mật khẩu, khóa tài khoản, giữ admin cuối và logout POST.
- Thao tác Admin tạo danh mục cha/con, từ chối vòng lặp và danh mục đang được dùng, tạo/cập nhật/xóa sản phẩm và bài viết, preview có xác thực, công khai bản xuất bản, ẩn bản nháp và dữ liệu bị ẩn.
- Tìm kiếm tên tiếng Việt có hoặc không dấu và SKU. Lọc khoảng giá/thương hiệu, dùng phân trang server, từ chối giá âm, giá khuyến mại sai và SKU/slug trùng.
- Upload nhiều ảnh, WebP từ file hợp lệ, từ chối file giả và file quá 5 MB. Kiểm tra rich text với nội dung bị loại theo allowlist.
- CRUD banner, hiển thị bộ sưu tập/video, thay logo và nội dung giới thiệu có hiệu lực ngay. Liên hệ kiểm tra input, honeypot, lưu vào MySQL và cập nhật tình trạng trong Admin.
- Trình duyệt kiểm tra menu, focus, phân trang và bố cục, Swiper next/prev/tạm dừng, gallery và zoom, Admin mobile, Quill, upload, xuất bản và đăng xuất.
- Lượt chạy lại sau khi đối chiếu DOCX xác nhận menu hiển thị danh mục cấp bốn và ẩn các mục thuộc nhánh ngừng hoạt động. Playwright xác nhận thẻ bài viết có một liên kết mang tên tiêu đề ở cả bảy viewport.

## Lỗi phát hiện trong quá trình làm

- Windows chặn npm ghi cache mặc định và xóa DLL khi phiên Node cũ còn giữ file. Đã chuyển cache vào workspace, dừng đúng tiến trình sở hữu DLL và chạy lại `npm ci` thành công.
- Tìm từ có chữ `đ` bằng từ khóa không dấu cho kết quả rỗng. Đã thêm giá trị tên chuẩn hóa, cập nhật khi lưu và backfill lúc chạy init.
- MySQL 8.4 yêu cầu RSA public key đối với kết nối xác thực chưa có TLS. Đã pin đúng PEM và bổ sung tùy chọn TLS xác minh CA. Pool đặt múi giờ SQL về UTC. Kiểu ngày trả về từ hai engine khác nhau được chuẩn hóa trước khi render, sắp xếp và sinh sitemap.
- Thiếu favicon trong lượt trình duyệt đầu và overlay menu mobile che nút đăng xuất. Đã copy favicon trong postinstall, bổ sung đóng menu bằng Escape, rồi kiểm thử lại.

## Ảnh Playwright

- [Desktop 1440×900](../screenshots/final-desktop.png) · [Mobile 390×844](../screenshots/final-mobile.png) · [Admin](../screenshots/final-admin.png).
- [1920×1080](../screenshots/givana-home-1920x1080.png) · [1280×800](../screenshots/givana-home-1280x800.png) · [1024×768](../screenshots/givana-home-1024x768.png) · [768×1024](../screenshots/givana-home-768x1024.png) · [360×800](../screenshots/givana-home-360x800.png).
