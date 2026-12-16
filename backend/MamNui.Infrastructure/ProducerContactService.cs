using MamNui.Application;
using MamNui.Domain;
using Microsoft.EntityFrameworkCore;

namespace MamNui.Infrastructure;

public sealed class ProducerContactService(MarketDb db, CatalogService catalog)
{
    public async Task<OriginVideo?> OwnVideo(int owner, int? productId)
    {
        await RequireOwnership(owner, productId);
        return await VideoQuery(owner, productId).AsNoTracking().SingleOrDefaultAsync();
    }

    public async Task SaveVideo(int owner, int? productId, OriginVideoInput input)
    {
        await RequireOwnership(owner, productId);
        var entry = await VideoQuery(owner, productId).SingleOrDefaultAsync();
        if (string.IsNullOrWhiteSpace(input.Url))
        {
            if (entry is not null) db.OriginVideos.Remove(entry);
        }
        else
        {
            var title = Rules.Required(input.Title, 140, "Tên video");
            var url = Rules.Required(input.Url, 600, "Liên kết video");
            Rules.Require(Uri.TryCreate(url, UriKind.Absolute, out var parsed)
                && parsed.Scheme == Uri.UriSchemeHttps && parsed.UserInfo.Length == 0, "Video cần liên kết HTTPS hợp lệ.");
            if (entry is null)
            {
                entry = new OriginVideo {ProductId=productId, ProducerId=productId is null ? owner : null};
                db.OriginVideos.Add(entry);
            }
            entry.Title = title;
            entry.Url = url;
        }
        await db.SaveChangesAsync();
    }

    public async Task<int> Request(string customerId, int productId, ConsultationInput input)
    {
        var question = Rules.Required(input.Question, 1200, "Nội dung tư vấn");
        var product = await catalog.Visible.Include(x=>x.Producer).SingleOrDefaultAsync(x=>x.Id==productId)
            ?? throw new RuleException("Không tìm thấy sản phẩm công khai.",404);
        Rules.Require(product.IsDemo || product.Producer.UserId is not null,"Hộ này chưa mở tiếp nhận tư vấn.",409);

        var item = new Consultation {ProductId=productId, CustomerId=customerId, Question=question};
        db.Consultations.Add(item);
        if (product.Producer.UserId is { } owner)
            db.Notifications.Add(new Notification {UserId=owner, Message="Có yêu cầu tư vấn mới về " + product.Name + "."});
        await db.SaveChangesAsync();
        return item.Id;
    }

    public async Task<object> Mine(string customerId) =>
        await Read(db.Consultations.Where(x=>x.CustomerId==customerId));

    public async Task<object> Inbox(int? owner) => await Read(Accessible(owner));

    public async Task Reply(int? owner, int id, ConsultationReply input)
    {
        var reply = Rules.Required(input.Reply, 1600, "Phản hồi");
        var updated = await Accessible(owner).Where(x=>x.Id==id && x.Reply==null)
            .ExecuteUpdateAsync(update=>update.SetProperty(x=>x.Reply,reply)
                .SetProperty(x=>x.RepliedByStaff,owner==null).SetProperty(x=>x.UpdatedAt,DateTime.UtcNow));
        if (updated == 1) return;
        Rules.Require(await Accessible(owner).AnyAsync(x=>x.Id==id),"Không tìm thấy yêu cầu tư vấn.",404);
        throw new RuleException("Yêu cầu này đã có phản hồi.",409);
    }

    private IQueryable<Consultation> Accessible(int? owner)
    {
        var products = owner is not null
            ? db.Products.Where(x=>x.ProducerId==owner)
            : db.Products.Where(x=>x.IsDemo && db.Producers.Any(p=>p.Id==x.ProducerId && p.UserId==null));
        return db.Consultations.Where(x=>products.Any(p=>p.Id==x.ProductId));
    }

    private static async Task<object> Read(IQueryable<Consultation> entries) =>
        await entries.AsNoTracking().OrderByDescending(x=>x.Id).Take(100)
            .Select(x=>new {x.Id,x.ProductId,productName=x.Product.Name,producerName=x.Product.Producer.Name,
                x.Question,x.Reply,x.RepliedByStaff,x.CreatedAt,x.UpdatedAt}).ToListAsync();

    private IQueryable<OriginVideo> VideoQuery(int owner,int? productId) =>
        productId is null
            ? db.OriginVideos.Where(x=>x.ProducerId==owner && !x.IsReference)
            : db.OriginVideos.Where(x=>x.ProductId==productId && !x.IsReference);

    private async Task RequireOwnership(int owner,int? productId)
    {
        if (productId is not null)
            Rules.Require(await db.Products.AnyAsync(x=>x.Id==productId && x.ProducerId==owner && !x.Archived),
                "Không tìm thấy sản phẩm thuộc hộ của bạn.",404);
    }
}
