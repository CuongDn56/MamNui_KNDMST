namespace MamNui.Domain;

public abstract class Record
{
    public int Id { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public enum ReviewStatus { Pending, Approved, MoreInfo, Rejected }
public enum BatchStage { Created, Producing, Harvested, Checked, Packed, Distributed }
public enum OrderStatus { New, Confirmed, Packing, Shipped, Completed }
public enum CampaignStatus { Draft, Open, Closed }

public static class Roles
{
    public const string Customer = "Customer";
    public const string Farmer = "Farmer";
    public const string Verifier = "Verifier";
    public const string Admin = "Admin";
    public const string Staff = Admin + "," + Verifier;
}

public sealed class Producer : Record
{
    public string? UserId { get; set; }
    public string Name { get; set; } = "";
    public string Location { get; set; } = "";
    public string About { get; set; } = "";
    public string Image { get; set; } = "/assets/harvest.png";
    public ReviewStatus Status { get; set; }
    public bool IsPublic { get; set; }
    public bool IsDemo { get; set; }
}
public sealed class ProducerDocument : Record
{
    public int ProducerId { get; set; }
    public string Title { get; set; } = "";
    public string Url { get; set; } = "";
}
public sealed class ProducerVerification : Record
{
    public int ProducerId { get; set; }
    public string ReviewerId { get; set; } = "";
    public ReviewStatus Status { get; set; }
    public string Note { get; set; } = "";
}
public sealed class Category : Record
{
    public string Name { get; set; } = "";
    public string Slug { get; set; } = "";
    public int Tile { get; set; }
}
public sealed class Product : Record
{
    public int ProducerId { get; set; }
    public Producer Producer { get; set; } = null!;
    public int CategoryId { get; set; }
    public Category Category { get; set; } = null!;
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string Packaging { get; set; } = "";
    public string Unit { get; set; } = "";
    public decimal Price { get; set; }
    public int Stock { get; set; }
    public int Tile { get; set; }
    public bool Featured { get; set; }
    public bool Seasonal { get; set; }
    public bool IsDemo { get; set; }
    public bool Archived { get; set; }
    public ReviewStatus Status { get; set; }
}
public sealed class ProductImage : Record
{
    public int ProductId { get; set; }
    public string Url { get; set; } = "";
    public string Alt { get; set; } = "";
}
public sealed class ProductVariant : Record
{
    public int ProductId { get; set; }
    public string Name { get; set; } = "";
    public string Sku { get; set; } = "";
    public decimal Price { get; set; }
    public int Stock { get; set; }
}
public sealed class ProductionBatch : Record
{
    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public string Code { get; set; } = "";
    public string Location { get; set; } = "";
    public DateTime StartAt { get; set; }
    public DateTime? HarvestAt { get; set; }
    public int Volume { get; set; }
    public string Packaging { get; set; } = "";
    public string? Image { get; set; }
    public ReviewStatus Status { get; set; }
    public BatchStage Stage { get; set; }
    public bool Locked { get; set; }
    public bool IsDemo { get; set; }
}
public sealed class BatchActivity : Record
{
    public int ProductionBatchId { get; set; }
    public DateTime OccurredAt { get; set; }
    public BatchStage Stage { get; set; }
    public string Title { get; set; } = "";
    public string Note { get; set; } = "";
    public string? Image { get; set; }
}
public sealed class BatchDocument : Record
{
    public int ProductionBatchId { get; set; }
    public string Title { get; set; } = "";
    public string Url { get; set; } = "";
    public bool Published { get; set; }
}
public sealed class BatchVerification : Record
{
    public int ProductionBatchId { get; set; }
    public string ReviewerId { get; set; } = "";
    public ReviewStatus Status { get; set; }
    public string Note { get; set; } = "";
}
public sealed class TraceabilityScan : Record
{
    public int ProductionBatchId { get; set; }
}
