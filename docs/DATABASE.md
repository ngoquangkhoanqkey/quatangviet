# Cơ sở dữ liệu

Schema UTF-8 ở [database/schema.sql](../database/schema.sql) chạy trên TiDB Cloud Starter MySQL-compatible. `npm run db:init -- --create` tạo schema Givana nếu thiếu. Lệnh init giữ các bản ghi hiện có, mở rộng cột URL ảnh, thêm public ID và bổ sung tên tìm kiếm. [Script seed](../database/seed.sql) nhận diện bản ghi demo theo slug, SKU hoặc tiêu đề.

| Nhóm | Trách nhiệm |
| --- | --- |
| `users`, `sessions` | Tài khoản admin/editor, trạng thái khóa, mật khẩu băm và phiên TiDB |
| `categories`, `brands` | Danh mục có cha/con, thương hiệu và trạng thái hoạt động |
| `products`, `product_images` | Catalogue, SKU/slug duy nhất, giá số nguyên VNĐ, gallery có thứ tự |
| `orders`, `order_items` | Đơn COD và tiền, thông tin giao hàng, trạng thái, SKU/tên/đơn giá tại thời điểm đặt |
| `post_categories`, `posts` | Danh mục bài, nội dung, tác giả, trạng thái và ngày xuất bản UTC |
| `banners`, `collections`, `videos`, `settings` | Nội dung và thiết lập storefront |
| `contacts`, `media` | Yêu cầu liên hệ. Media mới gồm khóa nội bộ, URL Cloudinary HTTPS và public ID |

Trang công khai lọc sản phẩm theo trạng thái và cây danh mục đang hoạt động. Bài viết phải có trạng thái published, danh mục hoạt động và ngày xuất bản đã đến. Đường dẫn quản trị vẫn mở được nội dung nháp bằng bản xem trước phân quyền. Giá NULL hiển thị Liên hệ. Validator buộc giá khuyến mại thấp hơn giá gốc. Schema mới dùng validator giá vì `CHECK` trên TiDB tùy thuộc tính năng cấp cluster. Khóa ngoại bảo vệ danh mục đang được tham chiếu. Admin kiểm tra vòng lặp trong transaction. [Ràng buộc TiDB](https://docs.pingcap.com/tidbcloud/constraints/).

TiDB từ chối tham số DOUBLE của mysql2 trong `LIMIT`. Các giá trị phân trang được kiểm tra là số nguyên trước khi đưa vào SQL. Các tham số tìm kiếm, lọc và dữ liệu ghi vẫn đi qua prepared statement.

Giỏ hàng lưu ID và số lượng theo session. TiDB lưu đơn và các dòng sản phẩm trong một transaction. Khóa checkout duy nhất chống tạo đơn trùng khi gửi lại. Khi sản phẩm bị xóa, dòng đơn giữ nguyên mã SKU, tên, số lượng và đơn giá cùng lúc bỏ liên kết sản phẩm.

Dùng `givana_test` hoặc một schema độc lập có hậu tố `_test` cho bộ kiểm thử. Test tạo dữ liệu có tiền tố ngẫu nhiên và dọn các bản ghi do test tạo. Dùng `npm run db:test -- --test --session` để kiểm tra vòng đời session trên TiDB.
