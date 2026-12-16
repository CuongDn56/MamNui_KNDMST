# Thiết kế MẦM NÚI

Trang mẫu tại https://nongsan02.maugiaodien.com/?id=995 trả HTTP 403 kèm trang Cloudflare. Trình duyệt tích hợp không mở được trang trong phiên làm việc. Các quyết định dưới đây dựa trên đặc tả của MẦM NÚI. Cần ảnh chụp desktop, tablet và mobile hoặc HTML/CSS được phép chia sẻ để đối chiếu tham chiếu.

| Thành phần | Áp dụng |
| --- | --- |
| Header | Dải địa danh, logo chữ và biểu tượng mầm, tìm kiếm, tài khoản, giỏ hàng và một hàng điều hướng |
| Hero | Ảnh ngang núi rừng, thông điệp trên nền tối, hai hành động điều hướng |
| Danh mục | Ảnh trong khung bo góc, tên viết rõ, chuyển sang bộ lọc danh mục |
| Sản phẩm | Lưới ảnh, giá VND, hộ sản xuất, khu vực, tình trạng hồ sơ và giỏ hàng |
| Chợ phiên | Ngày dự kiến, sản lượng đã đặt và hành động đặt trước |
| Thương hiệu, quà, footer | Ảnh người trồng minh họa, câu chuyện, hộp quà, liên kết điều hướng và ghi chú demo |

Xanh rừng #244833, kem #f9f7ef, sage #e7eee1, vàng nhạt #e9cf97, nâu #784d34 và xám than #252d23. Be Vietnam Pro cho giao diện, Newsreader cho tiêu đề. Lề nội dung co giãn với chiều rộng tối đa 1240 px. Thẻ bo 12–16 px, chuyển trạng thái nhanh, focus có viền, Lucide cho icon và tôn trọng tuỳ chọn giảm chuyển động.

Desktop hiển thị bốn sản phẩm mỗi hàng. Tablet hiển thị hai hoặc ba. Mobile có thanh điều hướng thu gọn, vùng tìm riêng và lưới co theo chiều rộng. Dashboard dùng điều hướng riêng, biểu đồ, bộ lọc và biểu mẫu.
