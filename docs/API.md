# Mầm Núi API

Base URL khi chạy trên máy là `http://localhost:7001/api`. Swagger mở ở `/swagger`. Phản hồi lỗi nghiệp vụ dùng Problem Details với trường `detail`. Đường dẫn dưới đây được viết tương đối với base URL.

| Quyền | Endpoint | Mục đích |
| --- | --- | --- |
| Công khai | GET /health | Provider đang chạy |
| Công khai | GET /categories, /products, /products/{id} | Danh mục, tìm kiếm, bộ lọc và chi tiết |
| Công khai | GET /producers, /producers/{id}, /gifts | Các hồ sơ và hộp quà công khai |
| Công khai | GET /trace/{code} | Hồ sơ, nhật ký, tài liệu công khai và ghi lượt truy cập |
| Công khai | GET /seasonal, /seasonal/{id} | Lịch mùa vụ |
| Công khai | POST /auth/register, /auth/login | Tạo tài khoản hoặc lấy JWT |
| JWT | GET/PUT /auth/me, POST /auth/logout | Hồ sơ và thu hồi phiên |
| JWT | GET/PUT /cart | Giỏ hàng của tài khoản |
| Customer | POST /checkout, GET /orders, /orders/{id} | Đặt hàng mô phỏng và theo dõi |
| Customer | POST /products/{id}/reviews | Đánh giá sau khi nhận hàng |
| Customer | POST /seasonal/{id}/reserve, GET /reservations | Giữ chỗ và xem lịch sử |
| Customer | POST /products/{id}/consultations, GET /consultations | Gửi câu hỏi và xem phản hồi cá nhân |
| Farmer | GET /farmer/dashboard, GET/PUT /farmer/profile, POST /farmer/profile/documents | Dashboard và hồ sơ của hộ |
| Farmer | GET/POST /farmer/products, PUT/DELETE /farmer/products/{id}, POST /farmer/uploads | Sản phẩm, tồn kho và ảnh |
| Farmer | GET/POST /farmer/batches, GET/PUT /farmer/batches/{id}, POST /farmer/batches/{id}/activities hoặc /documents | Lô, nhật ký và chứng từ |
| Farmer | GET /farmer/orders, /farmer/orders/{id}, PUT /farmer/orders/{id}/items/{lineId} | Xử lý các mặt hàng của hộ |
| Farmer | GET/POST /farmer/seasonal, PUT /farmer/seasonal/{id} | Gửi và sửa đề xuất mùa vụ |
| Farmer | PUT /farmer/seasonal/{id}/capacity | Cập nhật sản lượng cung cấp của mặt hàng thuộc hộ |
| Farmer | GET/PUT /farmer/origin-video, có thể kèm query `productId` | Xem, đính kèm hoặc gỡ video. Gửi `url: null` để gỡ. |
| Farmer | GET /farmer/consultations, PUT /farmer/consultations/{id}/reply | Xem và phản hồi yêu cầu gửi đến sản phẩm của hộ |
| Verifier, Admin | GET /admin/dashboard, /admin/producers, /admin/producers/{id}, /admin/products, /admin/batches, /admin/batches/{id} | Kiểm tra dữ liệu và hồ sơ |
| Verifier, Admin | PUT /admin/{kind}/verification/{id} | Ghi kết quả và người xử lý hộ, sản phẩm hoặc lô |
| Verifier, Admin | GET /admin/batches/{id}/qr, PUT /admin/batches/{id}/lock, /admin/batches/{id}/documents/{documentId} | QR, khóa và trạng thái công khai |
| Admin | GET /admin/users, PUT /admin/users/{id}/role | Phân vai trò người dùng |
| Admin | GET /admin/orders, /admin/orders/{id}, PUT /admin/orders/{id}/items/{lineId} | Quản lý đơn và trạng thái |
| Admin | GET/POST /admin/seasonal, PUT /admin/seasonal/{id} | Cấu hình và công bố chiến dịch mùa vụ |
| Admin | GET /admin/consultations, PUT /admin/consultations/{id}/reply | Trả lời yêu cầu mô phỏng dành cho hồ sơ demo chưa có hộ liên kết |

JWT gửi trong header `Authorization: Bearer <token>`. Dùng Swagger hoặc màn hình đăng nhập để lấy token bằng tài khoản demo. Kiểu trạng thái dùng chuỗi, ví dụ `Pending`, `Approved`, `New` và `Completed`. Checkout nhận UUID tại `requestId`. Hai tham số QR và chứng từ lần lượt là `locked` và `published` trên query string.

Bộ lọc sản phẩm nhận `q`, `categoryId`, `min`, `max`, `inStock`, `trace`, `featured`, `sort`, `page`, `size`. Sắp xếp mặc định theo thời gian tạo, hoặc dùng `price-asc` và `price-desc`.
