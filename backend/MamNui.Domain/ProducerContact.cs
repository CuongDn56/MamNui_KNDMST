namespace MamNui.Domain;

public sealed class OriginVideo : Record
{
    public int? ProductId { get; set; }
    public int? ProducerId { get; set; }
    public bool IsReference { get; set; }
    public string Title { get; set; } = "";
    public string? Url { get; set; }
    public string? ArticleUrl { get; set; }
    public string? PhotoCredit { get; set; }
    public int? OcopStars { get; set; }
}

public sealed class Consultation : Record
{
    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public string CustomerId { get; set; } = "";
    public string Question { get; set; } = "";
    public string? Reply { get; set; }
    public bool RepliedByStaff { get; set; }
}
