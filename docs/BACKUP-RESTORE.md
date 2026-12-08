# Sao lưu và khôi phục

Sao lưu gồm SQL từ TiDB, manifest SHA-256 và thư mục `uploads/` nếu có ảnh local cũ. Session cũ được loại khỏi dump. Ảnh mới giữ nguyên trên Cloudinary, bản SQL lưu URL và public ID. Bản sao độc lập của ảnh Cloudinary có thể xuất riêng khi cần khôi phục cả media sang tài khoản khác.

## Sao lưu

Đặt `BACKUP_DIR` tới nơi có quyền ghi. Script dùng `mysql2/promise` với cùng cấu hình TLS của ứng dụng và đọc dữ liệu trong một snapshot TiDB. [Snapshot TiDB](https://docs.pingcap.com/tidbcloud/transaction-overview/).

```text
npm run backup
npm run backup -- --verify <thu-muc-backup>
```

Bản sao lưu có thông tin liên hệ và hash mật khẩu. Lưu trong kho quyền hạn chế, chuyển một bản đến nơi lưu độc lập hoặc mã hóa. Duy trì bản sao cũ theo chính sách lưu giữ của đơn vị vận hành.

## Kiểm chứng khôi phục

1. Kiểm tra checksum bằng lệnh verify. Tạo schema TiDB rỗng, có tên khác database đang phục vụ.
2. Đặt `DB_NAME` tới schema rỗng có hậu tố `_restore_test` và chạy `npm run backup -- --restore <thu-muc-backup>`. Script kiểm tra checksum và trạng thái rỗng trước khi ghi.
3. Đặt các biến kết nối TiDB, Cloudinary và URL cục bộ riêng cho bản khôi phục. Nếu backup có ảnh local cũ, chép `uploads/` vào thư mục dành riêng và trỏ `LEGACY_UPLOAD_DIR` tới đó. Chạy `npm run db:init` để tạo bảng session và bổ sung schema còn thiếu.
4. Chạy ứng dụng trên cổng thử nghiệm. Dùng `/health`, đếm các bảng chính, đăng nhập và mở một sản phẩm có ảnh để xác minh. Sau khi xác nhận kết quả, đơn vị vận hành mới chuyển cấu hình phục vụ nếu đã lên lịch và được cấp quyền.
