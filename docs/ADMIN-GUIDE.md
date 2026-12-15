# Hướng dẫn quản trị

Mở `/admin` và đăng nhập tài khoản được tạo bằng `npm run admin:create`. Menu chia theo **Bán hàng**, **Nội dung** và **Thiết lập** dựa trên quyền hiện có. Từ **Tổng quan**, bạn có thể thêm sản phẩm, thêm bài viết hoặc mở danh sách tương ứng từ các thẻ thống kê.

1. Tạo danh mục và thương hiệu trước khi thêm sản phẩm. Chọn danh mục cha nếu cần, bật hoạt động và dành vị trí trang chủ cho nhóm phù hợp.
2. Thêm sản phẩm với tên, SKU và danh mục. Slug có thể tự tạo từ tên. Để trống giá nếu sản phẩm cần báo giá. Nhập giá giảm nhỏ hơn giá gốc khi có chương trình. Tải ảnh đại diện, thêm gallery và điều chỉnh thứ tự. Dùng Quill cho mô tả chi tiết.
3. Lưu bản nháp và mở Xem trước để kiểm tra. Chuyển sang Đã xuất bản để hiển thị công khai, hoặc Đã ẩn khi tạm ngưng. Thay đổi có hiệu lực ngay.
4. Thêm danh mục bài viết rồi đăng bài. Nhập giờ xuất bản theo giờ Việt Nam. Nếu chọn Đã xuất bản và để trống giờ, hệ thống dùng thời điểm lưu.
5. Tạo banner với ảnh desktop và mobile, vị trí hero hoặc banner phụ, thứ tự và đường dẫn. Tạo bộ sưu tập hoặc video từ URL YouTube hợp lệ.
6. Dùng Thư viện ảnh hoặc nút Tải ảnh ngay trong form. Hỗ trợ JPG, PNG, WebP tối đa 5 MB, sáu ảnh mỗi lượt. Ảnh mới chuyển thành WebP và lưu tại Cloudinary. Gallery tối đa 12 ảnh mỗi sản phẩm. Phần biên tập Quill chấp nhận chèn ảnh từ trình tải lên và liên kết.
7. Trong **Cấu hình**, chỉnh tên website, logo, favicon, thông tin liên hệ, mạng xã hội, giới thiệu, chính sách và các phần trang chủ. Để trống **Tiêu đề trang Giới thiệu** nếu muốn dùng “Giới thiệu” kèm tên website. Dùng **Thông báo trên đầu trang** để nhập thông báo riêng và tắt **Nhãn dữ liệu minh họa** khi đã cập nhật nội dung công ty.
8. Trong **Liên hệ**, tìm theo họ tên, email hoặc điện thoại. Mở yêu cầu để sửa công ty, họ tên, điện thoại, email, nội dung, ngày giờ gửi theo giờ Việt Nam và trạng thái. Bấm **Lưu thay đổi** để cập nhật yêu cầu.
9. Vào **Liên hệ → Cấu hình biểu mẫu** để đổi nhãn, gợi ý nhập và thứ tự cho từng trường. Chọn **Ẩn**, **Không bắt buộc** hoặc **Bắt buộc** rồi bấm **Lưu cấu hình**. Trang chủ và trang Liên hệ dùng cấu hình này khi tải biểu mẫu. Khách cần điền ít nhất một trường. Dữ liệu từ các yêu cầu đã lưu vẫn xem và sửa được trong Admin khi một trường bị ẩn trên website.
10. Mở **Cấu hình → Tiêu đề trang Liên hệ** để sửa riêng tiêu đề đầu trang và tiêu đề khung tư vấn. Chọn màu bằng bảng màu hoặc nhập mã `#RRGGBB`, rồi nhập cỡ chữ từ 16 đến 120 px. Màn hình nhỏ hiển thị cỡ chữ đã chọn theo tỷ lệ thu nhỏ. Xóa giá trị trong ô tương ứng để dùng lại mặc định.
11. Quản trị viên có thể thêm biên tập viên, khóa tài khoản và đặt mật khẩu mới. Đổi mật khẩu yêu cầu đăng nhập lại. Hệ thống giữ ít nhất một admin đang hoạt động.

Editor quản lý nội dung và ảnh. Admin còn có quyền truy cập đơn hàng, hồ sơ liên hệ, cấu hình và tài khoản.

Trong **Cấu hình**, dùng các liên kết trên đầu biểu mẫu để đến đúng nhóm thông tin. Chọn **Màu giao diện website** để chỉnh màu chính, điểm nhấn, nền, thẻ, chữ, menu và chân trang. Sau khi bấm **Lưu thay đổi**, màu được lưu vào TiDB và áp dụng khi tải lại website.

## SEO và Google Search Console

- Vào **Cấu hình → SEO và Google Search Console** để sửa tiêu đề và mô tả trang chủ. Viết ngắn gọn theo nhóm quà khách có thể tìm thấy trên trang. Trong từng **Sản phẩm** và **Bài viết**, điền tiêu đề và mô tả SEO riêng khi cần. Khi để trống, website lấy nội dung từ tên, mô tả ngắn hoặc nội dung chi tiết. [Tiêu đề kết quả tìm kiếm của Google](https://developers.google.com/search/docs/appearance/title-link) · [Mô tả kết quả tìm kiếm](https://developers.google.com/search/docs/appearance/snippet).
- Nếu xác minh tài sản tiền tố URL bằng thẻ HTML, dán giá trị `content` vào ô **Mã xác minh Google Search Console**, lưu rồi xác minh trên Google. Với tài sản miền, thực hiện xác minh DNS theo hướng dẫn của Search Console. [Các phương thức xác minh của Google](https://support.google.com/webmasters/answer/9008080?hl=vi).

## Xử lý đơn COD

1. Mở **Đơn hàng** và tìm theo mã đơn, tên khách hoặc điện thoại. Có thể lọc theo trạng thái.
2. Mở mã đơn để xem địa chỉ giao hàng, sản phẩm, mã SKU, số lượng, đơn giá và tổng tiền lúc đặt.
3. Chọn **Xác nhận đơn** rồi **Chuyển sang đang giao** khi bàn giao đơn. Chọn **Xác nhận đã thu tiền và hoàn tất** sau khi nhận tiền COD. Có thể hủy đơn trước khi hoàn tất.
