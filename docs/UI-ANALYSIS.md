# Khảo sát giao diện Sagourmet

Ngày khảo sát 08/12/2026, múi giờ Asia/Bangkok. Mục tiêu là lấy tỷ lệ, thứ tự khối và hành vi responsive làm tham chiếu khi thiết kế Givana. Nhận diện và tài nguyên của Givana được mô tả trong [PROJECT-SPEC.md](PROJECT-SPEC.md).

## Phương pháp và ảnh toàn trang

Mở năm URL công khai bằng Playwright 1.65.2 và Chrome 158, với `deviceScaleFactor: 1`, locale `vi-VN` và bốn viewport bên dưới. Bật cảm ứng ở 768 và 390 px, mô phỏng mobile ở 390 px. Cuộn qua trang để kích hoạt lazy-load, đợi font, trở về đầu trang rồi chụp JPG bằng `fullPage: true`. Giới hạn khung chụp theo chiều rộng viewport khi trình duyệt đưa thêm phần lề bên phải vào ảnh. Lấy giá trị CSS bằng `getComputedStyle()`, lấy kích thước và tọa độ từ `getBoundingClientRect()` và lấy tỷ lệ ảnh gốc từ `naturalWidth / naturalHeight`. Các kích thước dùng CSS px, làm tròn đến hai chữ số khi cần.

| Trang mẫu | 1440×900 | 1280×800 | 768×1024 | 390×844 |
| --- | --- | --- | --- | --- |
| [Trang chủ](https://sagourmet.vn/) | [Ảnh](../screenshots/home-1440x900.jpg) | [Ảnh](../screenshots/home-1280x800.jpg) | [Ảnh](../screenshots/home-768x1024.jpg) | [Ảnh](../screenshots/home-390x844.jpg) |
| [Danh mục Bánh kẹo](https://sagourmet.vn/banh-keo/) | [Ảnh](../screenshots/category-1440x900.jpg) | [Ảnh](../screenshots/category-1280x800.jpg) | [Ảnh](../screenshots/category-768x1024.jpg) | [Ảnh](../screenshots/category-390x844.jpg) |
| [Bộ sưu tập Quà Tết](https://sagourmet.vn/qua-tet/) | [Ảnh](../screenshots/tet-1440x900.jpg) | [Ảnh](../screenshots/tet-1280x800.jpg) | [Ảnh](../screenshots/tet-768x1024.jpg) | [Ảnh](../screenshots/tet-390x844.jpg) |
| [Chi tiết Combo Luxurity](https://sagourmet.vn/san-pham/combo-luxurity/) | [Ảnh](../screenshots/product-1440x900.jpg) | [Ảnh](../screenshots/product-1280x800.jpg) | [Ảnh](../screenshots/product-768x1024.jpg) | [Ảnh](../screenshots/product-390x844.jpg) |
| [Trang Liên hệ](https://sagourmet.vn/lien-he/) | [Ảnh](../screenshots/contact-1440x900.jpg) | [Ảnh](../screenshots/contact-1280x800.jpg) | [Ảnh](../screenshots/contact-768x1024.jpg) | [Ảnh](../screenshots/contact-390x844.jpg) |

Cả năm URL trả HTTP 200 trong Playwright. Bản đồ Google Maps hiển thị trong ảnh Liên hệ ở 1280×800 và 390×844. Ở 1440×900, iframe chỉ tải nền và một phần giao diện bản đồ. Ở 768×1024, khung iframe trống trong ảnh. Kích thước iframe được đo từ trang chủ quản ở cả bốn viewport. Các thao tác đã thử gồm mở menu, đổi slide, chọn ảnh và đổi số lượng. Phạm vi khảo sát kết thúc trước thao tác gửi form và giao dịch.

## Giá trị CSS và kích thước chủ đạo

| Thành phần | Desktop và tablet | Mobile 390 px |
| --- | --- | --- |
| Body | Montserrat, sans-serif, 16 px, weight 400, line-height 25,6 px | 14,4 px, line-height 23,04 px |
| Tiêu đề section trang chủ | 20,48 px, weight 700, line-height 26,624 px | 15,36 px, weight 700, line-height 19,968 px |
| H1 chi tiết sản phẩm và Liên hệ | 27,2 px, weight 700, line-height 35,36 px | 20,16 px, weight 700, line-height 26,208 px |
| Tên sản phẩm trên thẻ | 16 px, weight 600, line-height 20,8 px | 13 px, weight 600, line-height 16,9 px |
| Giá trên thẻ | 18 px, weight 700, line-height 18 px | 15 px, weight 700, line-height 15 px |
| Ô tìm kiếm desktop | 216,34 × 32 px, font 13,192 px, bán kính 10 px | Nằm trong drawer |
| Wrapper ảnh vuông của thẻ Tết | Bo góc 16 px và cắt nội dung bên ngoài wrapper | Bo góc 16 px |

| Màu đo | Điểm dùng quan sát được |
| --- | --- |
| `#1E6A37` | Thanh header ở 768/390, chữ menu desktop, nút giỏ trên thẻ, nút gửi form |
| `#1C6937` | Nền footer khổ hẹp, nền thanh breadcrumb chi tiết, CTA chi tiết |
| `#0E4100` | Liên kết tên sản phẩm và H1 chi tiết/Liên hệ |
| `#065718` | Tiêu đề cụm địa chỉ, điện thoại, email và giờ mở cửa |
| `#FF0000`, `#1D1D1D` | Chữ giá hiện tại và giá cũ gạch ngang trên thẻ Tết, đo trên số tiền bên trong wrapper |
| `#FAFAFA`, `#FFFFFF`, `#000000` | Nền section Tết và label form, nền ô nhập, chữ nội dung ở các phần tương ứng |

| Số đo trang chủ | 1440×900 | 1280×800 | 768×1024 | 390×844 |
| --- | ---: | ---: | ---: | ---: |
| Header ngoài | 88 px | 88 px | 71 px | 71 px |
| Rộng vỏ header với `max-width` 1370 px | 1370 | 1280 | 768 | 390 |
| Rộng × cao hero ở slide được đo | 1340 × 559,02 | 1250 × 521,47 | 738 × 307,88 | 390 × 463,52 |
| Mép trái hero | 50 | 15 | 15 | 0 |
| Rộng khung nội dung catalog tiêu biểu | 1340 | 1250 | 738 | 360 |
| Mép trái khung nội dung catalog | 50 | 15 | 15 | 15 |
| Cột / cạnh ảnh ở nhóm Tết đầu trang | 4 / 330,63 | 4 / 302,5 | 3 / 236 | 2 / 170 |
| Cạnh nút giỏ tròn trên ảnh | 38 | 38 | 25 | 25 |
| Cao footer | 478,61 | 473,23 | 632,61 | 486,75 |

Vỏ header có padding ngang 15 px. Các thẻ mẫu trong cùng hàng cách nhau khoảng 10 px. Rộng tài liệu tại bốn viewport bằng rộng viewport trên các trang khảo sát. Hàng lối tắt và dải tab mobile có thể cuộn bên trong khối.

## Header và menu

- Ở 1440 px, header nền trắng gồm logo trái, điều hướng chính ở giữa, tìm kiếm và giỏ hàng bên phải. Logo render khoảng 167,31 × 50 px. Cụm điều hướng desktop gồm giới thiệu, danh mục, quà Tết, catalog và liên hệ. Mở mục danh mục hiển thị mega menu rộng 1440 px, cao 400 px ngay dưới header. Menu có 10 nhóm và các mục con xếp thành hai hàng, mỗi hàng năm nhóm. [Ảnh mega menu](../screenshots/menu-1440x900.jpg).
- Ở 1280 px, mục Liên hệ xuống hàng thứ hai trong vùng menu, trong khi logo, tìm kiếm và giỏ vẫn ở cùng dải header cao 88 px.
- Ở 768 và 390 px, header xanh với hamburger bên trái, logo sáng ở giữa và giỏ dạng icon bên phải. Kiểm tra cuộn đến `scrollY = 1200` xác nhận header bám đầu màn hình ở 1440 và 390 px. Thanh chính ở desktop giảm từ 88 xuống 85 px khi bám đầu.
- Ở 390 px, drawer mở từ trái, rộng 300 px, có nền phủ tối, ô tìm kiếm và 10 nhóm có nút mở mục con. Phím Escape đóng drawer trong lần thử. [Ảnh drawer](../screenshots/menu-390x844.jpg).

## Banner, lối tắt danh mục và slider

- Hero đặt ngay sau header và có ba slide, mũi tên trái/phải và ba chấm. Bấm Next ở 1440 px và vuốt cảm ứng ở 390 px đều đổi từ slide 1 sang slide 2. Ảnh ngang đo ở ba viewport lớn xấp xỉ 2,40:1. Một ảnh nguồn đo được 1340 × 559 px. Ảnh dọc ở mobile xấp xỉ 0,84:1, với mẫu nguồn 700 × 832 px cho một slide. Chiều cao hero có thể thay đổi theo ảnh được chọn.
- Dải lối tắt trang chủ có 10 mục, mỗi mục gồm ảnh icon và nhãn dưới ảnh. Ở 1440, 1280 và 768 px, xếp hai hàng, năm mục mỗi hàng. Icon mẫu rộng khoảng 99,16, 91,66 và 49 px tương ứng. Khoảng từ đáy hero đến đầu icon hàng một lần lượt là 65, 65 và 50 px.
- Ở 390 px, dải lối tắt là carousel ngang rộng 360 px, cao 124,39 px, cách đáy hero 30 px. Icon khoảng 68 × 68 px, các mục liên tiếp cách nhau khoảng 97 px tính theo điểm bắt đầu. Khổ này hiển thị ba mục nguyên vẹn và một phần mục kế tiếp.
- Sau lối tắt là các nhóm sản phẩm theo ngành hàng. Mỗi nhóm có tiêu đề trái và liên kết xem thêm bên phải. Ở các phần sau có giới thiệu nhà cung cấp, nội dung video, banner form tư vấn, bảng logo thương hiệu và thông tin showroom. Bố cục thương hiệu xuống từ bốn cột desktop còn hai cột ở 390 px.

## Product card và hai dạng danh mục

Thẻ có ảnh 1:1, thương hiệu, tên, giá và nút cộng ở góc dưới phải ảnh. Thẻ khuyến mại có thể hiện giá cũ ở đầu đối diện của dòng giá, một số thẻ có nhãn hoặc ảnh thay thế khi rê chuột desktop. Tiêu đề thẻ mẫu ở desktop giữ vùng cao 50 px để canh giá giữa các cột. Thẻ Tết đầu trang cao 441,97 px ở 1440 px và 256,75 px ở 390 px. Ảnh thẻ Tết đầu trang ở 1440 px render 330,63 × 330,63 px từ ảnh 331 × 331 px.

| Chiều ngang thẻ và số cột | 1440×900 | 1280×800 | 768×1024 | 390×844 |
| --- | ---: | ---: | ---: | ---: |
| Bộ sưu tập Quà Tết | 325 px / 4 | 302,5 px / 4 | 236 px / 3 | 170 px / 2 |
| Danh mục Bánh kẹo | 258 px / 5 | 240 px / 5 | 236 px / 3 | 170 px / 2 |

- **Danh mục Bánh kẹo.** Desktop đặt tiêu đề trái, ô sắp xếp phải, nhóm danh mục con dạng pill ở hàng giữa và grid bên dưới. Ở 768 và 390 px, tiêu đề và sắp xếp được căn giữa theo hai hàng, pill xuống hai hàng ở 390 px. Ô sắp xếp render 169 × 42 px, có các lựa chọn độ phổ biến, mới nhất và giá tăng/giảm. Khung danh mục render rộng 1340 px ở 1440 px. [Danh mục Bánh kẹo](https://sagourmet.vn/banh-keo/).
- **Bộ sưu tập Quà Tết.** Hero xuất hiện ở hai desktop và 390 px. Ở 768 px, tiêu đề bộ sưu tập bắt đầu ngay dưới header, tiếp theo là các tab. Trên desktop, bộ lọc giá và sắp xếp nằm đối diện nhau dưới tab. Ở 390 px, tab nằm trong dải ngang và hai điều khiển xếp dọc. Ô sắp xếp mẫu rộng 269 px, cao 35,09 px. H1 căn giữa dùng 32,64 px / 42,432 px ở desktop và tablet, 22,4 px / 29,12 px ở mobile. Sau grid chính còn có giới thiệu dịch vụ, video và gallery. [Bộ sưu tập Quà Tết](https://sagourmet.vn/qua-tet/).

## Chi tiết sản phẩm

- Thanh breadcrumb xanh chạy ngang, cao 60,47 px ở 1440 px và 38,42 px ở 390 px. Breadcrumb căn trái trên desktop và căn giữa ở tablet/mobile. Chữ trắng 12,8 px ở 1440/768 và 11,52 px ở 390 px.
- Hai khối gallery và thông tin chạy song song trên desktop. Ảnh chính rộng 430,75 px ở cả hai desktop. Ở 1440 px, ảnh bắt đầu tại `x=115`, nội dung thông tin tại `x=575,75`, nên khoảng hở giữa hai vùng nội dung là 30 px. Phần mô tả phía dưới rộng khoảng 891,5 px.
- Ở 768 và 390 px, ảnh và thông tin xếp dọc. Ảnh chính lần lượt là 738 × 738 và 360 × 360 px. Dải thumbnail rộng bằng ảnh, nằm cách ảnh 15 px. Hai thumbnail ở mẫu này đổi ảnh được bằng click desktop và tap mobile. Trình tự phần thông tin gồm tên, giá, danh sách mô tả ngắn, số lượng, thêm vào giỏ và mua ngay. Nút tăng đổi giá trị từ 1 lên 2 ở 1440/390 trong kiểm tra tương tác.
- CTA chính cao 40,11 px ở desktop, 36,09 px ở 390 px. Vùng CTA trong luồng có thể xuống hàng ở 390 px. Thanh mua hàng bám đáy xuất hiện trong các ảnh 768 và 390 px với thumbnail, số lượng và nút mua. Trang tiếp tục bằng phần mô tả và slider sản phẩm liên quan. [Chi tiết Combo Luxurity](https://sagourmet.vn/san-pham/combo-luxurity/).

## Form tư vấn, trang Liên hệ và footer

- **Form tư vấn ở trang chủ.** Minh họa sản phẩm nằm trái, form nằm phải trên desktop. Form rộng 426,66 / 396,66 / 226 / 295 px tại bốn viewport theo thứ tự, với chiều cao 333 / 333 / 352 / 340 px. Tên công ty, họ tên, email và số điện thoại bắt buộc. Lời nhắn dùng textarea tùy chọn. Desktop có hai cặp trường, mỗi cặp cách nhau 20 px, input cao 40 px, textarea cao 120 px. Ở 390 px, hình ở trên, tên công ty và họ tên chiếm từng hàng, email/điện thoại vẫn cùng hàng mỗi ô 142,5 px, cách nhau 10 px. Input cao 28 px, textarea 70 px. Ô nhập nền trắng, bo 4 px. Nút gửi ở giữa, kích thước 121,34 × 41 px ở desktop và 101,16 × 36 px ở 390 px. [Trang chủ](https://sagourmet.vn/).
- **Trang Liên hệ.** H1 căn giữa, dưới là bốn nhóm thông tin gồm doanh nghiệp/địa chỉ, điện thoại, email và giờ mở cửa. Bốn nhóm còn cùng hàng ở 768 px và dàn nhiều hàng ở 390 px. Bản đồ cao 450 px, rộng 1200 / 1200 / 738 / 360 px ở bốn viewport. Form tư vấn nằm ở trang chủ. [Trang Liên hệ](https://sagourmet.vn/lien-he/).
- **Footer.** Desktop nền trắng, dải logo và mô tả ở trên, ba cột bên dưới gồm thông tin doanh nghiệp, hỗ trợ và sản phẩm/dịch vụ kèm mạng xã hội. Dải trên rộng 1340 px ở 1440 px, dùng gap 24 px và padding dọc 20 px. Logo trên dải render 268 × 80,08 px. Ở 768 và 390 px, footer nền xanh, logo và giới thiệu nằm trên cụm liên hệ, cuối cùng là hai cột liên kết. Các nút catalog, gọi điện và nhắn tin nổi bên phải thuộc lớp tiện ích của mẫu.

## Đối chiếu khi dựng Givana

Ưu tiên giữ vị trí hero, lối tắt, mật độ thẻ, thứ tự trang chi tiết và nhịp footer trên từng khổ. Các điểm cần kiểm tra riêng ở prototype là menu ở 1280 px, form hẹp ở 768 px, giá dài ở 390 px và vùng CTA bám đáy trên trang chi tiết. Thứ tự rộng/hẹp được xác nhận ở bốn viewport trong bảng. Breakpoint và token nhận diện cuối cùng thuộc đặc tả Givana. Ảnh khảo sát dùng để đối chiếu nội bộ.

## Khảo sát bổ sung cho Prompt 01

Playwright trả HTTP 200 cho bốn trang dưới đây ở 1440×900, 1280×800, 768×1024 và 390×844. Rộng tài liệu bằng rộng viewport ở cả 16 lượt đo.

| Trang | 1440 px | 1280 px | 768 px | 390 px |
| --- | --- | --- | --- | --- |
| [Danh mục bài tư vấn](https://sagourmet.vn/category/tu-van-qua-tet/) | Bài xếp dọc, cột nội dung 990 px | Cột 900 px | Cột 738 px | Cột 360 px |
| [Bài chi tiết](https://sagourmet.vn/qua-tet-que/) | Nội dung 990 px, cột phụ 289 px | Nội dung 900 px, cột phụ 259 px | Một cột 738 px, các mục phụ xuống dưới | Một cột 360 px, H1 20,16 px |
| [Tìm kiếm sản phẩm](https://sagourmet.vn/?s=banh&post_type=product) | 5 cột, ảnh 258 px | 5 cột, ảnh 240 px | 3 cột, ảnh 236 px | 2 cột, ảnh 170 px |
| [Giới thiệu](https://sagourmet.vn/gioi-thieu/) | Nội dung 1340 px | Nội dung 1250 px | Nội dung 738 px, tiêu đề xuống dòng | Nội dung 360 px, chữ tiêu đề 17,28 px |

Danh mục bài viết trình bày ảnh, tiêu đề, mô tả và liên kết tiếp tục đọc. Bài chi tiết có heading phân mục và nội dung liên quan. Trang tìm kiếm dùng lưới sản phẩm. Givana dùng thẻ bài viết theo lưới, khung đọc rộng tối đa 58 rem và giao diện catalogue riêng.
