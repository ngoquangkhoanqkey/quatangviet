# Hướng dẫn triển khai

Quy trình dành cho môi trường được người vận hành cấp quyền. Các mẫu domain và đường dẫn cần thay bằng giá trị thực trước khi dùng.

## Render Web Service

Kết nối kho mã và chọn **Start Command** là `npm start`, **Health Check Path** là `/health`. Nhập các biến TiDB, Cloudinary và `SESSION_SECRET` trong mục **Environment**. Dùng `NODE_ENV=production`. Khi bỏ trống `APP_URL`, Givana lấy URL HTTPS từ `RENDER_EXTERNAL_URL`, lắng nghe trên `0.0.0.0` qua `PORT` và mặc định tin cậy một reverse proxy. [Biến môi trường Render](https://render.com/docs/environment-variables) · [Render Web Services](https://render.com/docs/web-services).

Trên dịch vụ Quà Tặng BAL, đặt `APP_URL=https://quatangbal.vn`. Ứng dụng dùng giá trị này khi tạo URL chính, sitemap và dữ liệu có cấu trúc. Bản production cũng nhận diện `https://quatangviet.onrender.com` là tên miền phụ của Quà Tặng BAL và tạo các URL SEO theo `https://quatangbal.vn`. Với bản deploy cũ báo “APP_URL phải dùng HTTPS trong production”, dùng URL HTTPS công khai và đặt `HOST=0.0.0.0`, `TRUST_PROXY=1` cho cấu hình Render này.

CSS và JavaScript trên production có mã phiên bản theo nội dung tệp. Sau khi cập nhật mã và deploy, trang mới tải đúng phiên bản ngay cả khi trình duyệt còn lưu tệp của bản trước.

### Kiểm tra trên Google Search Console

1. Kiểm tra mã nguồn trang chủ và một trang sản phẩm trên tên miền chính. Thẻ `rel="canonical"` và các thẻ `<loc>` trong `/sitemap.xml` phải dùng `https://quatangbal.vn`. `/robots.txt` phải dẫn tới sitemap cùng tên miền. [URL chính theo Google Search Central](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls).
2. Trong tài sản đã xác minh của `quatangbal.vn`, mở **Sơ đồ trang web** và gửi `https://quatangbal.vn/sitemap.xml`. Dùng **Kiểm tra URL** cho trang chủ và các trang sản phẩm ưu tiên. [Hướng dẫn gửi sitemap của Google](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

## Ubuntu

### 1. Chuẩn bị

Tạo người dùng dịch vụ có quyền đọc source và quyền ghi vào thư mục backup. Đặt source ở `/srv/givana/app`. Cho phép IP outbound của host chạy ứng dụng kết nối instance TiDB Cloud đã cấp quyền. Tạo schema Givana UTF-8 và tài khoản bootstrap, runtime riêng. [Hướng dẫn cài đặt](INSTALLATION.md).

- Quyền tài khoản migration gồm `SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES` trên schema Givana. Dùng cho `db:init` và quản lý schema.
- Tài khoản runtime dùng `SELECT, INSERT, UPDATE, DELETE` trên cùng schema. Giữ nguyên hostname từ TiDB Console để kiểm tra chứng chỉ TLS. Bảo vệ thông tin TiDB và Cloudinary trong `.env` với quyền `chmod 600`.
- Tài khoản backup cần quyền đọc các bảng Givana và xem câu lệnh tạo bảng. [Quy trình backup](BACKUP-RESTORE.md).

### 2. Khởi động bằng PM2

Cấu hình `.env` với `NODE_ENV=production`, `APP_URL=https://<domain>`, `HOST=127.0.0.1`, `TRUST_PROXY=1` nếu có đúng một reverse proxy, secret ngẫu nhiên và thông tin TiDB/Cloudinary. Chạy từ thư mục ứng dụng.

```text
npm ci --omit=dev
npm run db:test
npm run db:init
npm run admin:create
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

Khi chạy schema lần đầu, cung cấp thông tin tài khoản migration qua biến môi trường tạm cho lệnh `db:init`. Chạy lệnh cấu hình dịch vụ mà `pm2 startup` in ra bằng tài khoản có quyền phù hợp. PM2 dùng một process để limiter trong bộ nhớ nhất quán. Dùng `pm2 logs givana` và kiểm tra `GET /health`. Cấu hình xoay log bằng công cụ hệ thống hoặc PM2 Logrotate. [PM2 startup](https://pm2.keymetrics.io/docs/usage/startup/).

### 3. Reverse proxy và HTTPS

Dùng [mẫu Nginx](nginx-givana.example.conf). Cấp chứng thư Let’s Encrypt theo domain sau khi được phép cấu hình domain. Có thể khởi tạo vhost HTTP cho Certbot, rồi chuyển sang mẫu có TLS sau khi có certificate. Chạy `nginx -t` trước reload. Giới hạn upload tổng 32 MB qua Nginx và 5 MB mỗi file trong ứng dụng. Firewall chỉ mở HTTP/HTTPS inbound, giữ cổng Node nội bộ và cho phép kết nối outbound TLS tới TiDB và Cloudinary. [Certbot](https://certbot.eff.org/).

### 4. Sau triển khai

Chạy unit, integration và browser test trong môi trường thử nghiệm riêng. Trên host triển khai, kiểm tra HTTPS, `/health`, trang chủ, cookie `Secure`, đăng nhập, upload và gửi yêu cầu kiểm tra đã duyệt. Nạp thông tin doanh nghiệp, nội dung pháp lý, logo và tài nguyên Givana đã duyệt. Thực hành backup/restore trên database rỗng trước khi đưa vào sử dụng. [Quy trình backup](BACKUP-RESTORE.md).
