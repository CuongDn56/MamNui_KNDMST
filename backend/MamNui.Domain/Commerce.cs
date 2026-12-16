namespace MamNui.Domain;

public sealed class Cart : Record
{
    public string UserId { get; set; } = "";
    public List<CartItem> Items { get; set; } = [];
}
public sealed class CartItem : Record
{
    public int CartId { get; set; }
    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public int Quantity { get; set; }
}
public sealed class ShippingAddress : Record
{
    public string UserId { get; set; } = "";
    public string Recipient { get; set; } = "";
    public string Phone { get; set; } = "";
    public string Address { get; set; } = "";
}
public sealed class Order : Record
{
    public string UserId { get; set; } = "";
    public string RequestId { get; set; } = "";
    public int ShippingAddressId { get; set; }
    public ShippingAddress ShippingAddress { get; set; } = null!;
    public List<OrderItem> Items { get; set; } = [];
    public Payment? Payment { get; set; }
    public string ShippingMethod { get; set; } = "";
    public string GiftMessage { get; set; } = "";
    public decimal Subtotal { get; set; }
    public decimal ShippingFee { get; set; }
    public decimal Discount { get; set; }
    public decimal Total { get; set; }
}
public sealed class OrderItem : Record
{
    public int OrderId { get; set; }
    public int ProducerId { get; set; }
    public int ProductId { get; set; }
    public string ProductName { get; set; } = "";
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
    public decimal PlatformFee { get; set; }
    public decimal ProducerNet { get; set; }
    public OrderStatus Status { get; set; }
}
public sealed class Payment : Record
{
    public int OrderId { get; set; }
    public string Method { get; set; } = "";
    public string Status { get; set; } = "";
    public decimal Amount { get; set; }
}
public sealed class Review : Record
{
    public int ProductId { get; set; }
    public string UserId { get; set; } = "";
    public int Stars { get; set; }
    public string Comment { get; set; } = "";
}
public sealed class SeasonalCampaign : Record
{
    public string Title { get; set; } = "";
    public string Description { get; set; } = "";
    public DateTime StartsAt { get; set; }
    public DateTime EndsAt { get; set; }
    public CampaignStatus Status { get; set; }
}
public sealed class SeasonalProduct : Record
{
    public int SeasonalCampaignId { get; set; }
    public SeasonalCampaign Campaign { get; set; } = null!;
    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public int Capacity { get; set; }
    public int Reserved { get; set; }
    public decimal Price { get; set; }
    public DateTime HarvestAt { get; set; }
    public DateTime DeliveryAt { get; set; }
}
public sealed class PreOrder : Record
{
    public string UserId { get; set; } = "";
    public int SeasonalProductId { get; set; }
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
}
public sealed class GroupBuyingCampaign : Record
{
    public string Title { get; set; } = "";
    public string Description { get; set; } = "";
    public DateTime StartsAt { get; set; }
    public DateTime EndsAt { get; set; }
    public CampaignStatus Status { get; set; }
}
public sealed class GroupBuyingItem : Record
{
    public int GroupBuyingCampaignId { get; set; }
    public GroupBuyingCampaign Campaign { get; set; } = null!;
    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public int Target { get; set; }
    public int Capacity { get; set; }
    public int Reserved { get; set; }
    public decimal Price { get; set; }
}
public sealed class GroupBuyingParticipant : Record
{
    public string UserId { get; set; } = "";
    public int GroupBuyingItemId { get; set; }
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
}
public sealed class GiftCombo : Record
{
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string Audience { get; set; } = "";
}
public sealed class GiftComboItem : Record
{
    public int GiftComboId { get; set; }
    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public int Quantity { get; set; }
}
public sealed class Notification : Record
{
    public string UserId { get; set; } = "";
    public string Message { get; set; } = "";
    public bool Read { get; set; }
}
public sealed class AuditLog : Record
{
    public string UserId { get; set; } = "";
    public string Action { get; set; } = "";
    public string Target { get; set; } = "";
    public string Note { get; set; } = "";
}
