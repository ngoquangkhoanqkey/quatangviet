# Givana

Givana là website tiếng Việt bán quà tặng và thực phẩm, hỗ trợ giỏ hàng và thanh toán khi nhận hàng (COD). Website và Admin dùng Node.js, Express, EJS, Bootstrap 5 và AdminLTE. TiDB Cloud Starter lưu dữ liệu và session, Cloudinary giữ ảnh tải lên.

## Chạy cục bộ

Cần Node.js LTS 22.14 trở lên, một instance TiDB Cloud Starter MySQL-compatible và tài khoản Cloudinary để tải ảnh. Sao chép `.env.example` thành `.env`, điền `DB_HOST`, `DB_PORT`, `DB_USER` có tiền tố instance, `DB_PASSWORD` và `DB_NAME` riêng, chẳng hạn `givana`. Pool `mysql2/promise` giới hạn 5 kết nối và luôn xác thực chứng chỉ lẫn hostname TLS. [Cài đặt Windows và Ubuntu](docs/INSTALLATION.md).

```text
npm ci
npm run db:test -- --bootstrap
npm run db:init -- --create --seed
npm run db:test
npm run admin:create
npm run dev
```

- Storefront tại [trang chủ cục bộ](http://127.0.0.1:3000/), Admin tại [màn hình quản trị](http://127.0.0.1:3000/admin). `GET /health` kiểm tra kết nối SQL.
- Bỏ `--seed` để tạo một schema trống. Dữ liệu demo gồm 8 danh mục, 5 thương hiệu, 40 sản phẩm, 6 bài và 3 banner.
- Điền `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` từ **Cloudinary Console → Settings → API Keys**. Chạy `npm run cloudinary:test` để kiểm tra riêng kết nối Cloudinary, hoặc `node scripts/test-cloudinary.js --with-db` để kiểm tra cùng TiDB thử nghiệm. Ảnh mới qua Multer/Sharp lên Cloudinary. TiDB giữ URL HTTPS và `public_id`.
- `admin:create` tạo tài khoản đầu tiên bằng email và mật khẩu nhập từ terminal. Mật khẩu cần ít nhất 12 ký tự và tối đa 72 byte UTF-8. `npm start` chạy không watch.
- Khi cập nhật bản đã có database, chạy `node scripts/init-db.js` trước khi khởi động lại ứng dụng. Lệnh thêm hai bảng đơn hàng và giữ dữ liệu hiện có. Cấu hình `CHECKOUT_SHIPPING_FEE_VND` là phí giao hàng cố định, mặc định 0 đồng.
- Khách chọn sản phẩm có giá, mở [giỏ hàng](http://127.0.0.1:3000/gio-hang) và hoàn tất thông tin giao hàng. Theo dõi sản phẩm, giao hàng và thu tiền COD tại [Admin → Đơn hàng](http://127.0.0.1:3000/admin/orders).

## Kiểm thử và vận hành

```text
npm test
npm run db:init -- --create --seed --test
npm run db:test -- --test --session
npm run test:integration
npm run test:browser
```

Các bộ kiểm thử có ghi dữ liệu dùng `TEST_DB_NAME` riêng, có hậu tố `_test`. Integration và Playwright dùng dịch vụ ảnh mô phỏng để giữ quota Cloudinary. Cài Chromium bằng `npx playwright install chromium` hoặc đặt `GIVANA_BROWSER_CHANNEL=chrome` nếu máy đã có Chrome. [Báo cáo thử nghiệm](docs/TEST-REPORT.md).

| Tài liệu | Nội dung |
| --- | --- |
| [PROJECT-SPEC.md](docs/PROJECT-SPEC.md) | Tuyến, stack và phạm vi |
| [TASKS.md](docs/TASKS.md) | Tiến độ và tiêu chí nghiệm thu |
| [ADMIN-GUIDE.md](docs/ADMIN-GUIDE.md) | Tài khoản, nội dung, ảnh và liên hệ |
| [DATABASE.md](docs/DATABASE.md) | Schema, trạng thái và dữ liệu demo |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | PM2, Nginx, HTTPS và cấu hình server |
| [BACKUP-RESTORE.md](docs/BACKUP-RESTORE.md) | Sao lưu, kiểm tra và khôi phục |
| [SECURITY-REPORT.md](docs/SECURITY-REPORT.md) | Kiểm tra bảo mật ứng dụng và dependency |
| [KNOWN-ISSUES.md](docs/KNOWN-ISSUES.md) | Giới hạn đã xác nhận |
