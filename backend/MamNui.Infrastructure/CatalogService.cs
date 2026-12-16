using MamNui.Application;
using MamNui.Domain;
using Microsoft.EntityFrameworkCore;

namespace MamNui.Infrastructure;

public record PublicProducer(int Id, string Name, string Location, string About, string Image, ReviewStatus Status, bool IsDemo, bool AcceptsConsultations);
public record PublicProduct(int Id, string Name, string Description, string Packaging, string Unit, decimal Price, int Stock,
    int Tile, bool Seasonal, bool IsDemo, Category Category, PublicProducer Producer, string? TraceCode, ReviewStatus? TraceStatus, string? Image,
    int? OcopStars);
public record CartLine(PublicProduct Product,int Quantity);

public sealed class CatalogService(MarketDb db)
{
    public IQueryable<Product> Visible => db.Products.AsNoTracking().Where(x => !x.Archived
        && x.Status == ReviewStatus.Approved && x.Producer.Status == ReviewStatus.Approved && x.Producer.IsPublic);
    public async Task<object> Categories() => await db.Categories.AsNoTracking().OrderBy(x => x.Id).ToListAsync();
    public async Task<object> Products(CatalogFilter filter)
    {
        var query = Visible;
        if (!string.IsNullOrWhiteSpace(filter.Q))
        {
            var term = filter.Q.Trim().ToLowerInvariant();
            query = query.Where(x => x.Name.ToLower().Contains(term) || x.Category.Name.ToLower().Contains(term)
                || x.Producer.Name.ToLower().Contains(term));
        }
        if (filter.CategoryId.HasValue) query = query.Where(x => x.CategoryId == filter.CategoryId);
        if (filter.Min.HasValue) query = query.Where(x => x.Price >= filter.Min);
        if (filter.Max.HasValue) query = query.Where(x => x.Price <= filter.Max);
        if (filter.InStock) query = query.Where(x => x.Stock > 0);
        if (filter.Trace) query = query.Where(x => db.ProductionBatches.Any(b => b.ProductId == x.Id && !b.Locked));
        if (filter.Featured) query = query.Where(x => x.Featured);
        var page = Math.Clamp(filter.Page, 1, 10000);
        var size = Math.Clamp(filter.Size, 1, 40);
        var sorted = filter.Sort switch
        {
            "price-asc" => query.OrderBy(x => x.Price).ThenBy(x => x.Id),
            "price-desc" => query.OrderByDescending(x => x.Price).ThenBy(x => x.Id),
            _ when filter.Featured => query.OrderByDescending(x=>db.OriginVideos.Any(m=>m.ProductId==x.Id && m.OcopStars!=null)).ThenBy(x => x.Id),
            _ => query.OrderByDescending(x => x.CreatedAt).ThenBy(x => x.Id)
        };
        return new { items = await Cards(sorted.Skip((page - 1) * size)), total = await query.CountAsync(), page, size };
    }

    public async Task<List<PublicProduct>> Cards(IQueryable<Product> query)
    {
        var products = await query.Include(x => x.Category).Include(x => x.Producer).ToListAsync();
        var ids = products.Select(x => x.Id).ToArray();
        var batches = await db.ProductionBatches.AsNoTracking().Where(x => ids.Contains(x.ProductId) && !x.Locked)
            .OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id).ToListAsync();
        var images = await db.ProductImages.AsNoTracking().Where(x => ids.Contains(x.ProductId)).OrderBy(x => x.Id).ToListAsync();
        var ratings = await db.OriginVideos.AsNoTracking()
            .Where(x=>x.ProductId!=null && ids.Contains(x.ProductId.Value) && x.IsReference && x.OcopStars!=null)
            .ToDictionaryAsync(x=>x.ProductId!.Value,x=>x.OcopStars);
        var batchIndex = batches.ToLookup(x => x.ProductId);
        var imageIndex = images.ToLookup(x => x.ProductId);
        return products.Select(x =>
        {
            var batch = batchIndex[x.Id].FirstOrDefault();
            return new PublicProduct(x.Id, x.Name, x.Description, x.Packaging, x.Unit, x.Price, x.Stock, x.Tile,
                x.Seasonal, x.IsDemo, x.Category, ToPublic(x.Producer), batch?.Code, batch?.Status, imageIndex[x.Id].FirstOrDefault()?.Url,
                ratings.GetValueOrDefault(x.Id));
        }).ToList();
    }

    public async Task<object> Detail(int id)
    {
        var product = (await Cards(Visible.Where(x => x.Id == id))).SingleOrDefault()
            ?? throw new RuleException("Không tìm thấy sản phẩm.", 404);
        var batches = await db.ProductionBatches.AsNoTracking().Where(x => x.ProductId == id && !x.Locked)
            .OrderByDescending(x => x.CreatedAt).Select(x => BatchView(x)).ToListAsync();
        var images = await db.ProductImages.AsNoTracking().Where(x => x.ProductId == id).OrderBy(x => x.Id).ToListAsync();
        var reviews = await db.Reviews.AsNoTracking().Where(x => x.ProductId == id).OrderByDescending(x => x.CreatedAt)
            .Select(x => new { x.Stars, x.Comment, x.CreatedAt }).ToListAsync();
        var related = await Cards(Visible.Where(x => x.CategoryId == product.Category.Id && x.Id != id).OrderBy(x => x.Id).Take(4));
        var videos = await Videos(db.OriginVideos.Where(x=>x.ProductId==id));
        if (videos.Count==0) videos = await Videos(db.OriginVideos.Where(x=>x.ProducerId==product.Producer.Id));
        return new { product, images, batches, reviews, related, videos };
    }

    public async Task<object> Trace(string code)
    {
        var batch = await db.ProductionBatches.AsNoTracking().SingleOrDefaultAsync(x => x.Code == code.ToUpperInvariant());
        if (batch is null || batch.Locked) throw new RuleException("Không tìm thấy hồ sơ truy xuất đang công khai.", 404);
        var product = (await Cards(Visible.Where(x => x.Id == batch.ProductId))).SingleOrDefault()
            ?? throw new RuleException("Không tìm thấy hồ sơ truy xuất đang công khai.", 404);
        db.TraceabilityScans.Add(new TraceabilityScan { ProductionBatchId = batch.Id });
        await db.SaveChangesAsync();
        var activities = await db.BatchActivities.AsNoTracking().Where(x => x.ProductionBatchId == batch.Id)
            .OrderBy(x => x.OccurredAt).Select(x => new {x.Title,x.Note,x.Image,x.Stage,x.OccurredAt}).ToListAsync();
        var documents = await db.BatchDocuments.AsNoTracking()
            .Where(x => x.ProductionBatchId == batch.Id && x.Published && batch.Status == ReviewStatus.Approved)
            .Select(x => new {x.Title,x.Url}).ToListAsync();
        var history = await db.BatchVerifications.AsNoTracking().Where(x => x.ProductionBatchId == batch.Id)
            .OrderByDescending(x => x.CreatedAt).Select(x => new {x.Status,x.CreatedAt}).ToListAsync();
        return new { batch = BatchView(batch), product, activities, documents, history };
    }

    public async Task<object> Producers() => (await db.Producers.AsNoTracking().Where(x => x.IsPublic
        && x.Status == ReviewStatus.Approved).OrderBy(x => x.Id).ToListAsync()).Select(ToPublic);

    public async Task<object> ProducerDetail(int id)
    {
        var producer = await db.Producers.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id && x.IsPublic && x.Status == ReviewStatus.Approved)
            ?? throw new RuleException("Không tìm thấy hộ sản xuất công khai.", 404);
        var products = await Cards(Visible.Where(x => x.ProducerId == id).OrderBy(x => x.Id));
        var batches = await db.ProductionBatches.AsNoTracking().Where(x => x.Product.ProducerId == id && !x.Locked
            && x.Product.Status == ReviewStatus.Approved && !x.Product.Archived).Select(x => BatchView(x)).ToListAsync();
        var history = await db.ProducerVerifications.AsNoTracking().Where(x => x.ProducerId == id)
            .OrderByDescending(x => x.CreatedAt).Select(x => new {x.Status,x.CreatedAt}).ToListAsync();
        var videos = await Videos(db.OriginVideos.Where(x=>x.ProducerId==id));
        return new { producer = ToPublic(producer), products, batches, history, videos };
    }

    public async Task<object> Gifts()
    {
        var gifts = await db.GiftCombos.AsNoTracking().OrderBy(x => x.Id).ToListAsync();
        var items = await db.GiftComboItems.AsNoTracking().OrderBy(x => x.Id).ToListAsync();
        var ids = items.Select(x => x.ProductId).Distinct().ToArray();
        var products = (await Cards(Visible.Where(x => ids.Contains(x.Id)))).ToDictionary(x => x.Id);
        return gifts.Select(gift =>
        {
            var lines = items.Where(x => x.GiftComboId == gift.Id && products.ContainsKey(x.ProductId))
                .Select(x => new {product = products[x.ProductId], x.Quantity}).ToArray();
            return new {gift.Id, gift.Name, gift.Description, gift.Audience, price = lines.Sum(x => x.product.Price * x.Quantity), items = lines};
        });
    }

    private static PublicProducer ToPublic(Producer p) => new(p.Id,p.Name,p.Location,p.About,p.Image,p.Status,p.IsDemo,p.UserId!=null);
    private static Task<List<OriginVideo>> Videos(IQueryable<OriginVideo> query) =>
        query.AsNoTracking().OrderBy(x=>x.IsReference).ToListAsync();
    private static object BatchView(ProductionBatch x) => new
    {
        x.Id,x.Code,x.Location,x.StartAt,x.HarvestAt,x.CreatedAt,x.UpdatedAt,x.Volume,x.Packaging,x.Stage,x.Status,x.Image,x.IsDemo
    };
}
