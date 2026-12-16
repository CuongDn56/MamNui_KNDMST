# Mô hình dữ liệu

```mermaid
erDiagram
    AspNetUsers ||--o{ AspNetUserRoles : gan
    AspNetRoles ||--o{ AspNetUserRoles : cap
    AspNetUsers ||--o| Producers : quan_ly
    Producers ||--o{ ProducerDocuments : nop
    Producers ||--o{ ProducerVerifications : xac_minh
    Producers ||--o{ Products : cung_cap
    Categories ||--o{ Products : phan_loai
    Products ||--o{ ProductImages : co
    Products ||--o{ ProductVariants : co
    Products ||--o{ ProductionBatches : thuoc
    ProductionBatches ||--o{ BatchActivities : nhat_ky
    ProductionBatches ||--o{ BatchDocuments : chung_tu
    ProductionBatches ||--o{ BatchVerifications : xac_minh
    ProductionBatches ||--o{ TraceabilityScans : truy_cap
    AspNetUsers ||--o| Carts : co
    Carts ||--o{ CartItems : gom
    Products ||--o{ CartItems : chon
    AspNetUsers ||--o{ Orders : dat
    ShippingAddresses ||--|| Orders : giao_den
    Orders ||--o{ OrderItems : gom
    Products ||--o{ OrderItems : mua
    Orders ||--o| Payments : thanh_toan
    Products ||--o{ Reviews : danh_gia
    AspNetUsers ||--o{ Reviews : viet
    SeasonalCampaigns ||--o{ SeasonalProducts : gom
    Products ||--o{ SeasonalProducts : tham_gia
    SeasonalProducts ||--o{ PreOrders : giu_cho
    AspNetUsers ||--o{ PreOrders : dat_truoc
    GroupBuyingCampaigns ||--o{ GroupBuyingItems : gom
    Products ||--o{ GroupBuyingItems : tham_gia
    GroupBuyingItems ||--o{ GroupBuyingParticipants : dang_ky
    AspNetUsers ||--o{ GroupBuyingParticipants : tham_gia
    GiftCombos ||--o{ GiftComboItems : gom
    Products ||--o{ GiftComboItems : dong_goi
    AspNetUsers ||--o{ Notifications : nhan
    AspNetUsers ||--o{ AuditLogs : thuc_hien
```

Mỗi sản phẩm thuộc một hộ và một danh mục. Mã lô duy nhất độc lập với sản phẩm. Trạng thái xét duyệt có lịch sử và tài khoản xử lý. QR mở URL của lô. Đơn hàng lưu snapshot giá và trạng thái từng dòng để các hộ xử lý độc lập, cùng một địa chỉ giao hàng riêng cho từng đơn. Mùa vụ và mua chung dùng quan hệ qua bảng mặt hàng; số lượng giữ chỗ thuộc về từng mặt hàng. Tiền lưu decimal, các bảng nghiệp vụ có thời điểm tạo và cập nhật.
