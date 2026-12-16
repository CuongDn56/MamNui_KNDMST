# Kết quả build và kiểm thử localhost

| Kiểm tra | Kết quả |
| --- | --- |
| Backend | `dotnet build MamNui.slnx --no-restore` thành công, 0 cảnh báo và 0 lỗi |
| Frontend | `npm run build` thành công với TypeScript và Vite |
| SQLite | 131 kiểm tra HTTP trên cơ sở dữ liệu demo mới. Đã kiểm tra 6 tài khoản người bán trên dữ liệu localhost hiện tại và xác nhận hồ sơ Thanh Tuyền đã sửa tên vẫn dùng đúng tài khoản sau khi khởi động lại. |
| SQL Server | Sinh migration `OriginMediaAndConsultations` và cập nhật script SQL idempotent. Chưa chạy migration trên một SQL Server đang hoạt động trong môi trường này. |
| Swagger | JSON OpenAPI và trang localhost trả HTTP 200 |
| Giao diện | Kiểm tra trang chi tiết của hai sản phẩm và hai hộ trên Chrome ở chiều rộng 1366 và 390 px. Kiểm tra ảnh nguồn, bố cục và chuyển hướng đường dẫn cũ sang Chợ phiên mùa vụ. |
| Thao tác trên Chrome | Khách gửi tư vấn từ trang sản phẩm, hộ trả lời trong khu vực quản lý, khách mở lại và đọc phản hồi. Kiểm tra trình phát nhúng và liên kết gốc. |
| Giải mã QR | Mã PNG của lô mẫu đã được giải mã thành `http://localhost:5173/trace/MN-DEMO-001`. API mở đúng mã lô. |

Smoke test API kiểm tra quyền quản lý video theo hộ, khả năng gửi và xem tư vấn theo tài khoản, chặn phản hồi từ tài khoản khác, luồng quản trị viên demo, cùng các ca hồi quy đặt hàng, tồn kho, đặt trước mùa vụ và truy xuất.

Để chạy lại smoke test, mở một API Development với SQLite mới ở cổng 7011. Giữ cây dữ liệu đang dùng riêng khỏi cơ sở dữ liệu kiểm thử.

```powershell
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:ASPNETCORE_URLS = 'http://localhost:7011'
$env:ConnectionStrings__Sqlite = 'Data Source=' + (Join-Path $env:TEMP ('mamnui-smoke-' + [guid]::NewGuid() + '.db'))
dotnet run --project backend/MamNui.API --no-launch-profile
```

Trong cửa sổ khác, tại thư mục dự án:

```powershell
$env:MAMNUI_TEST_API = 'http://localhost:7011/api'
node scripts/smoke.mjs
```
