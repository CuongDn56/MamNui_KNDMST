# MẦM NÚI

**Đặc sản từ núi, trao gửi niềm tin**

MẦM NÚI là chợ đặc sản Nam Trà My với hồ sơ truy xuất theo lô, đặt trước mùa vụ và tư vấn 1:1 với hộ sản xuất. Bản localhost dùng tài khoản và thanh toán mô phỏng. Ảnh tư liệu của sâm và măng nứa được ghi nguồn trên trang sản phẩm.

## Chạy trên localhost

Cần .NET SDK 10 và Node.js 22. Mở hai cửa sổ PowerShell tại thư mục dự án.

```powershell
dotnet restore MamNui.slnx
dotnet run --project backend/MamNui.API --launch-profile localhost
```

```powershell
cd frontend/mam-nui-web
npm ci
npm run dev
```

| Trang | Địa chỉ |
| --- | --- |
| Cửa hàng | http://localhost:5173 |
| Swagger API | http://localhost:7001/swagger |
| Tình trạng API | http://localhost:7001/api/health |
| Hồ sơ lô minh họa | http://localhost:5173/trace/MN-DEMO-001 |

Chế độ Development tự tạo SQLite trong thư mục API nếu chưa cấu hình SQL Server. Dữ liệu mẫu được nạp ở lần khởi tạo và lưu giữa các lần chạy. JWT có hiệu lực 2 giờ. Với khóa ký tạm trong Development, phiên cần đăng nhập lại mỗi khi API khởi động lại.

### Chạy bằng SQL Server

1. Sao chép `.env.example` thành `.env` và điền `MSSQL_SA_PASSWORD` bằng mật khẩu cục bộ của bạn. Chạy `docker compose up -d sqlserver`.
2. Trước khi chạy API, khai báo biến môi trường sau trong cửa sổ PowerShell của backend. Bạn cũng có thể dùng chuỗi kết nối SQL Server đã cài sẵn hoặc cấu hình `ConnectionStrings:SqlServer` bằng .NET User Secrets.

```powershell
$env:ConnectionStrings__SqlServer = 'Server=localhost,1433;Database=MamNui;User Id=sa;Password=<mật khẩu cục bộ>;TrustServerCertificate=True'
dotnet run --project backend/MamNui.API --launch-profile localhost
```

3. API áp dụng migration SQL Server khi khởi động. Dùng `/api/health` để kiểm tra provider. [Migration SQL Server](backend/MamNui.Infrastructure/Migrations/) và [script SQL idempotent](database/scripts/mamnui-sqlserver.sql) nằm trong dự án.

`Cors__Origin` mặc định là `http://localhost:5173` và cũng là địa chỉ gốc ghi vào QR. Đặt giá trị này thành địa chỉ frontend mà điện thoại có thể truy cập nếu thử quét từ thiết bị khác. Cấu hình `Auth__SigningKey` riêng nếu cần giữ phiên đăng nhập qua lần khởi động lại. Demo tự nạp trong Development và có thể tắt bằng `Demo__Seed=false`.

## Tài khoản mẫu

Mật khẩu dùng chung **`MamNuiDemo!2026`**. Các tài khoản này phục vụ bản localhost.

| Vai trò | Email | Khu vực |
| --- | --- | --- |
| Khách hàng | `customer@mamnui.demo` | `/account` |
| Hộ Núi Tăk Pỏr | `farmer@mamnui.demo` | `/farmer/profile` |
| Tổ Ong Rừng Trà Mai | `ong-rung@mamnui.demo` | `/farmer/profile` |
| Hộ Vườn Nấm Mây | `nam-may@mamnui.demo` | `/farmer/profile` |
| Nhóm Rau Rừng Suối Mây | `rau-rung@mamnui.demo` | `/farmer/profile` |
| Hộ Hương Quế Tắk | `huong-que@mamnui.demo` | `/farmer/profile` |
| Cơ sở Thanh Tuyền | `thanh-tuyen@mamnui.demo` | `/farmer/profile` |
| Nhân viên xác minh | `verifier@mamnui.demo` | `/admin` |
| Quản trị viên | `admin@mamnui.demo` | `/admin` |

Dữ liệu ban đầu gồm 5 danh mục, 13 sản phẩm, 6 hồ sơ hộ, 9 lô, 3 mùa vụ, 4 hộp quà và 5 đơn hàng. Dùng `MAMNUI10` để thử mã ưu đãi.

Đăng xuất tài khoản hiện tại trước khi chuyển hộ. Mỗi tài khoản người bán dẫn đến hồ sơ của một hộ. Trong **Hồ sơ của hộ**, sửa thông tin, chờ ảnh tải xong và chọn **Lưu hồ sơ**. Trang chỉnh sửa hiển thị phiên bản đã lưu khi hồ sơ chờ xác minh. Tài khoản xác minh hoặc quản trị có thể xem ảnh mới và duyệt hồ sơ tại **Xác minh hộ**.

## Chức năng

- **Khách hàng** — Danh mục, QR và timeline theo lô, video nguồn gốc, hồ sơ hộ, đặt trước mùa vụ, hộp quà, đặt hàng giả lập và gửi câu hỏi tư vấn miễn phí. Câu trả lời nằm trong mục **Tư vấn của tôi**.
- **Hộ sản xuất** — Quản lý sản phẩm, ảnh, lô và hồ sơ. Có thể thêm video HTTPS cho từng sản phẩm và cho hồ sơ hộ, trả lời tư vấn, tiếp nhận đơn, quản lý mùa vụ và theo dõi giá trị thực nhận.
- **Quản trị và xác minh** — Dashboard, vai trò người dùng, duyệt hộ và sản phẩm, xét duyệt lô, công khai chứng từ, sinh và tải QR, lịch sử lượt tra cứu, khóa hồ sơ. Quản trị viên quản lý chiến dịch, đơn hàng và báo cáo.

## Giới hạn của bản localhost

- Template tham chiếu trả HTTP 403. Bố cục hiện tại được xây dựng từ đặc tả MẦM NÚI. Cần screenshot hoặc source template để đối chiếu chi tiết.
- Đặt trước mùa vụ ghi nhận số lượng, giá và lịch dự kiến. Chuyển lượt đăng ký thành đơn giao hàng khi chốt đợt còn thiếu.
- Tư vấn trao đổi bằng câu hỏi và câu trả lời trong website. Hộ demo chưa liên kết tài khoản sẽ chuyển yêu cầu vào mục **Tư vấn 1:1** của quản trị viên demo.
- Combo sử dụng giá và tồn của từng sản phẩm. Lời chúc gắn với đơn hàng. Chưa có báo giá doanh nghiệp riêng hay quy trình đóng gói combo độc lập.
- Các biến thể đóng gói có bảng dữ liệu. Storefront dùng một quy cách của mỗi sản phẩm. Thanh toán, vận chuyển và COD chạy mô phỏng. JWT không dùng refresh token.
- Hiển thị ảnh minh họa cho bộ dữ liệu demo. Chứng từ được gửi dưới dạng URL HTTPS, với quyền công khai ở cấp chứng từ lô.

## Build và kiểm thử

```powershell
dotnet build MamNui.slnx
cd frontend/mam-nui-web
npm run build
```

[Số liệu kiểm thử](docs/TEST_RESULTS.md) ghi rõ cấu hình và phạm vi đã chạy. [Script smoke test](scripts/smoke.mjs) cần một API localhost dùng cơ sở dữ liệu demo riêng vì test tạo giao dịch và cập nhật hồ sơ. Chạy với `MAMNUI_TEST_API=http://localhost:7011/api`.

## Tài liệu

- [Design System và tham chiếu](docs/DESIGN_SYSTEM.md)
- [ERD và các quan hệ](docs/ERD.md)
- [API và phân quyền](docs/API.md)
- [Quy tắc nghiệp vụ](docs/BUSINESS_RULES.md)
- [Ảnh minh họa và prompt](docs/IMAGE_ASSETS.md)
- [Tư liệu sản phẩm và nguồn ảnh, video](docs/PRODUCT_SOURCES.md)
