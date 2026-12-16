# Quy tắc nghiệp vụ

1. Công khai sản phẩm khi hồ sơ hộ được duyệt, hộ đồng ý công khai và sản phẩm đã được kiểm duyệt. Sửa nội dung sản phẩm đưa về chờ duyệt. Gỡ sản phẩm dùng cờ lưu trữ và được chặn khi có giao dịch hoặc liên kết chiến dịch.
2. Mã lô là duy nhất và được cố định sau khi tạo. Hộ sản xuất nhập vùng, sản lượng, ngày và nhật ký. Tạo hoặc chỉnh hồ sơ đưa lô về chờ xác minh. Quyền xác minh và công khai chứng từ lô thuộc nhân viên xác minh hoặc quản trị.
3. QR mang địa chỉ hồ sơ. Tra cứu ghi nhận một lượt theo thời điểm. Khóa mã ẩn hồ sơ công khai. Nhãn hồ sơ demo được hiển thị cùng trạng thái mô phỏng.
4. Khách chỉ xem đơn và lượt đăng ký của mình. Hộ chỉ sửa sản phẩm, lô và dòng đơn thuộc hộ của mình. JWT được kiểm tra vai trò, chữ ký, thời hạn và security stamp. Đăng xuất hoặc đổi vai trò thu hồi phiên hiện có.
5. Đơn hàng đọc giá tại checkout, lưu snapshot, trừ tồn kho và ghi thanh toán trong một giao dịch. UUID theo tài khoản cho phép gửi lại cùng yêu cầu. Hai mức phí giao mô phỏng là 30.000 ₫ và 55.000 ₫. Mã `MAMNUI10` giảm 10% tiền hàng, tối đa 50.000 ₫.
6. Đơn nhiều hộ lưu trạng thái từng dòng. Trạng thái chuyển từ mới tới xác nhận, chuẩn bị, giao, hoàn thành. Trạng thái tổng hợp lấy dòng đang ở bước sớm nhất. COD chuyển sang đã thanh toán mô phỏng khi mọi dòng hoàn thành.
7. Phí nền tảng 8% tính trên giá trị mỗi dòng. Thực nhận bằng giá trị hàng trừ phí, làm tròn theo đồng. Khách chịu phí vận chuyển. Mã giảm giá được tài trợ từ nền tảng.
8. Mùa vụ cần ngày mở, ngày kết thúc, thu hoạch và giao dự kiến. API dùng cập nhật có điều kiện để bảo vệ sức chứa khi nhiều khách đăng ký đồng thời và lưu giá tại thời điểm đặt trước.
9. Hộ có thể đính kèm video cho hồ sơ của hộ và từng sản phẩm thuộc hộ. Video tư liệu có nhãn phạm vi và liên kết nguồn. Hồ sơ từng lô là nơi xem giấy tờ và kết quả xác minh.
10. Khách đã đăng nhập có thể gửi một câu hỏi tư vấn miễn phí và xem câu trả lời trong tài khoản. Hộ phụ trách xem và trả lời câu hỏi thuộc sản phẩm của mình. Quản trị viên có thể trả lời các yêu cầu mô phỏng dành cho hồ sơ demo chưa liên kết hộ.
