# Cài đặt Givana

## Chuẩn bị trên Windows hoặc Ubuntu

Cài Node.js LTS 22.14 trở lên và npm. Dùng instance TiDB Cloud Starter **MySQL-compatible** hiện có và tài khoản Cloudinary để bật upload. Ứng dụng kết nối trực tiếp đến TiDB qua TCP 4000 và TLS. [Hướng dẫn TiDB cho mysql2](https://docs.pingcap.com/tidb/stable/dev-guide-sample-application-nodejs-mysql2/).

Trên PowerShell chạy `Copy-Item .env.example .env`, trên Ubuntu chạy `cp .env.example .env`. Chỉ sao chép khi chưa có `.env`. Nếu PowerShell chặn `npm.ps1`, dùng `npm.cmd`.

| Biến | Giá trị |
| --- | --- |
| `DB_HOST`, `DB_PORT` | Hostname từ Connect của TiDB, cổng 4000 |
| `DB_USER`, `DB_PASSWORD` | Người dùng có tiền tố instance và mật khẩu tương ứng |
| `DB_NAME`, `TEST_DB_NAME` | `givana` và `givana_test` hoặc hai schema riêng tương đương |
| `DB_TLS_CA` | Tùy chọn. Đường dẫn tới PEM CA nếu muốn dùng CA tải từ Connect. Khi bỏ trống, Node dùng trust store tích hợp |
| `SESSION_SECRET` | Giá trị ngẫu nhiên tối thiểu 32 ký tự |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Credentials trong Cloudinary Product Environment |
| `APP_URL` | Origin ứng dụng, dùng cho canonical, sitemap và metadata |

Tạo secret bằng `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Kiểm tra IP máy chạy app được phép truy cập cluster trong TiDB Cloud Connect. Mặc định TLS tối thiểu 1.2 và kiểm tra chain chứng chỉ lẫn hostname. [Kết nối TLS TiDB](https://docs.pingcap.com/tidbcloud/secure-connections-to-serverless-clusters/).

## Chạy ứng dụng

```text
npm ci
npm run db:test -- --bootstrap
npm run db:init -- --create --seed
npm run db:test
npm run admin:create
npm run dev
```

`--bootstrap` kiểm tra TLS trước khi chọn schema. `--create` chỉ tạo schema được chỉ định trong `DB_NAME` và cần quyền CREATE. Với schema đã có, dùng `npm run db:init`. Seed chỉ chạy ngoài production. Lệnh tạo Admin cho phép nhập mật khẩu trực tiếp bằng terminal. Sau khi khởi động, mở [trang quản trị cục bộ](http://127.0.0.1:3000/admin). 

Nạp hai loại kiểm thử với schema riêng.

```text
npm run db:init -- --create --seed --test
npm run db:test -- --test --session
npm test
npm run test:integration
npm run test:browser
npm run cloudinary:test
```

Hai bộ integration và browser cần `TEST_DB_NAME` kết thúc bằng `_test`, khác `DB_NAME`. Playwright dùng Chromium do `npx playwright install chromium` cài hoặc Chrome hiện có với `GIVANA_BROWSER_CHANNEL=chrome`. Chạy integration và browser tuần tự nếu dùng chung schema test. [Cài browser Playwright](https://playwright.dev/docs/browsers).

Lấy ba biến Cloudinary trong Console, mục **Settings → API Keys**, và điền vào `.env` cục bộ hoặc biến môi trường của hosting. Khởi động lại ứng dụng sau khi lưu. Lệnh `npm run cloudinary:test` tạo một ảnh WebP 2×2, kiểm tra CDN rồi xóa ảnh thử. Dùng `node scripts/test-cloudinary.js --with-db` để kiểm tra dịch vụ tải ảnh của Admin và xác minh URL cùng `public_id` trong schema thử nghiệm. Lệnh này chỉ dọn ảnh và bản ghi do chính nó tạo. [Hướng dẫn Cloudinary](https://cloudinary.com/documentation/finding_your_credentials_tutorial).
