using FluentValidation;
using MamNui.Domain;

namespace MamNui.Application;

public sealed class RuleException(string message, int status = 400) : Exception(message)
{
    public int Status { get; } = status;
}

public record CatalogFilter(string? Q = null, int? CategoryId = null, decimal? Min = null, decimal? Max = null,
    bool InStock = false, bool Trace = false, bool Featured = false, string? Sort = null, int Page = 1, int Size = 12);
public record RegisterInput(string Email, string Password, string Name, bool Farmer = false, string? Location = null);
public record LoginInput(string Email, string Password);
public record ProfileInput(string Name);
public record LineInput(int ProductId, int Quantity);
public record CartInput(LineInput[] Items);
public record CheckoutInput(string RequestId, LineInput[] Items, string Recipient, string Phone, string Address,
    string Shipping, string Payment, string? Coupon, string? GiftMessage);
public record ProductInput(int CategoryId, string Name, string Description, string Packaging, string Unit, decimal Price,
    int Stock, bool Seasonal, string? Image, string[]? Gallery = null);
public record BatchInput(int ProductId, string Code, string Location, DateTime StartAt, DateTime? HarvestAt,
    int Volume, string Packaging, string? Image);
public record ActivityInput(DateTime OccurredAt, BatchStage Stage, string Title, string Note, string? Image);
public record VerificationInput(ReviewStatus Status, string Note);
public record CampaignInput(int ProductId, string Title, string Description, DateTime StartsAt, DateTime EndsAt,
    DateTime? HarvestAt, DateTime? DeliveryAt, decimal Price, int Capacity, int Target, CampaignStatus Status, int? CampaignId = null);
public record ReservationInput(int Quantity);
public record OriginVideoInput(string? Title, string? Url);
public record ConsultationInput(string Question);
public record ConsultationReply(string Reply);
public record CapacityInput(int Capacity);
public record StatusInput(OrderStatus Status);
public record DocumentInput(string Title, string Url);
public record ReviewInput(int Stars, string Comment);
public record ProducerInput(string Name, string Location, string About, string? Image, bool IsPublic);
public record RoleInput(string Role);

public sealed class CheckoutValidator : AbstractValidator<CheckoutInput>
{
    public CheckoutValidator()
    {
        RuleFor(x => x.RequestId).Must(x => Guid.TryParse(x, out _)).WithMessage("Mã gửi đơn không hợp lệ.");
        RuleFor(x => x.Items).NotEmpty().Must(x => x.Length <= 50).WithMessage("Giỏ hàng cần có từ 1 đến 50 sản phẩm.");
        RuleForEach(x => x.Items).ChildRules(x =>
        {
            x.RuleFor(i => i.ProductId).GreaterThan(0);
            x.RuleFor(i => i.Quantity).InclusiveBetween(1, 500);
        });
        RuleFor(x => x.Recipient).NotEmpty().MaximumLength(120).WithMessage("Nhập tên người nhận.");
        RuleFor(x => x.Phone).NotEmpty().Matches(@"^\+?[0-9 .()-]{8,20}$").WithMessage("Số điện thoại không hợp lệ.");
        RuleFor(x => x.Address).MinimumLength(8).MaximumLength(300).NotEmpty().WithMessage("Nhập địa chỉ giao hàng đầy đủ.");
        RuleFor(x => x.Payment).Must(x => x is "cod" or "mock-card").WithMessage("Chọn phương thức thanh toán.");
        RuleFor(x => x.Shipping).Must(x => x is "standard" or "express").WithMessage("Chọn phương thức giao hàng.");
        RuleFor(x => x.GiftMessage).MaximumLength(300);
    }
}

public static class Rules
{
    public static void Require(bool condition, string message, int status = 400)
    {
        if (!condition) throw new RuleException(message, status);
    }

    public static string Required(string? value, int limit, string field)
    {
        var result = value?.Trim() ?? "";
        Require(result.Length > 0 && result.Length <= limit, $"{field} cần có từ 1 đến {limit} ký tự.");
        return result;
    }

    public static decimal Fee(decimal subtotal) => decimal.Round(subtotal * 0.08m, 0, MidpointRounding.AwayFromZero);
    public static bool IsOpen(CampaignStatus status, DateTime start, DateTime end, DateTime now) =>
        status == CampaignStatus.Open && start <= now && now < end;
}
