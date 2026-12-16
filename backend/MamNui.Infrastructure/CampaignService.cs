using System.Data;
using MamNui.Application;
using MamNui.Domain;
using Microsoft.EntityFrameworkCore;

namespace MamNui.Infrastructure;

public record CampaignView(int Id,int CampaignId,string Title,string Description,PublicProduct Product,DateTime StartsAt,DateTime EndsAt,
    DateTime? HarvestAt,DateTime? DeliveryAt,decimal Price,int Capacity,int Target,int Reserved,int ProducerCount,CampaignStatus Status,bool Accepting);

public sealed class CampaignService(MarketDb db, CatalogService catalog)
{
    public async Task<List<CampaignView>> List(bool group, int? id = null, bool staff = false, int? producer = null)
    {
        var now = DateTime.UtcNow;
        var source = staff ? db.Products.AsNoTracking() : catalog.Visible;
        if (producer.HasValue) source = source.Where(x => x.ProducerId == producer);
        var products = (await catalog.Cards(source)).ToDictionary(x => x.Id);
        if (group)
        {
            var entries = await db.GroupBuyingItems.AsNoTracking().Include(x => x.Campaign)
                .Where(x => staff || x.Campaign.Status != CampaignStatus.Draft)
                .OrderBy(x => x.Campaign.EndsAt).ThenBy(x => x.Id).ToListAsync();
            var counts = entries.Where(x => products.ContainsKey(x.ProductId)).GroupBy(x => x.GroupBuyingCampaignId)
                .ToDictionary(x => x.Key,x => x.Select(i => products[i.ProductId].Producer.Id).Distinct().Count());
            return entries.Where(x => products.ContainsKey(x.ProductId) && (!id.HasValue || x.Id == id)).Select(x => new CampaignView(x.Id,x.GroupBuyingCampaignId,
                x.Campaign.Title,x.Campaign.Description,products[x.ProductId],x.Campaign.StartsAt,x.Campaign.EndsAt,null,null,
                x.Price,x.Capacity,x.Target,x.Reserved,counts[x.GroupBuyingCampaignId],x.Campaign.Status,
                x.Reserved < x.Capacity && Rules.IsOpen(x.Campaign.Status,x.Campaign.StartsAt,x.Campaign.EndsAt,now))).ToList();
        }
        var items = await db.SeasonalProducts.AsNoTracking().Include(x => x.Campaign)
            .Where(x => (!id.HasValue || x.Id == id) && (staff || x.Campaign.Status != CampaignStatus.Draft))
            .OrderBy(x => x.HarvestAt).ThenBy(x => x.Id).ToListAsync();
        return items.Where(x => products.ContainsKey(x.ProductId)).Select(x => new CampaignView(x.Id,x.SeasonalCampaignId,
            x.Campaign.Title,x.Campaign.Description,products[x.ProductId],x.Campaign.StartsAt,x.Campaign.EndsAt,x.HarvestAt,x.DeliveryAt,
            x.Price,x.Capacity,x.Capacity,x.Reserved,1,x.Campaign.Status,
            x.Reserved < x.Capacity && Rules.IsOpen(x.Campaign.Status,x.Campaign.StartsAt,x.Campaign.EndsAt,now))).ToList();
    }

    public async Task<CampaignView> Detail(bool group,int id) => (await List(group,id)).SingleOrDefault()
        ?? throw new RuleException("Không tìm thấy chiến dịch.",404);

    public async Task Reserve(string user,bool group,int id,int quantity)
    {
        Rules.Require(quantity is >= 1 and <= 500,"Số lượng cần từ 1 đến 500.");
        var now = DateTime.UtcNow;
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var visible = catalog.Visible;
        if (group)
        {
            var items = db.GroupBuyingItems.Where(x => x.Id == id && x.Capacity - x.Reserved >= quantity
                && x.Campaign.Status == CampaignStatus.Open && x.Campaign.StartsAt <= now && x.Campaign.EndsAt > now
                && visible.Any(p => p.Id == x.ProductId));
            Rules.Require(await items.ExecuteUpdateAsync(set => set.SetProperty(x => x.Reserved,x => x.Reserved + quantity)
                .SetProperty(x => x.UpdatedAt,now)) == 1,"Chiến dịch đã đóng hoặc không đủ số lượng.",409);
            var price = await db.GroupBuyingItems.Where(x => x.Id == id).Select(x => x.Price).SingleAsync();
            db.GroupBuyingParticipants.Add(new GroupBuyingParticipant { UserId=user,GroupBuyingItemId=id,Quantity=quantity,UnitPrice=price });
        }
        else
        {
            var items = db.SeasonalProducts.Where(x => x.Id == id && x.Capacity - x.Reserved >= quantity
                && x.Campaign.Status == CampaignStatus.Open && x.Campaign.StartsAt <= now && x.Campaign.EndsAt > now
                && visible.Any(p => p.Id == x.ProductId));
            Rules.Require(await items.ExecuteUpdateAsync(set => set.SetProperty(x => x.Reserved,x => x.Reserved + quantity)
                .SetProperty(x => x.UpdatedAt,now)) == 1,"Mùa vụ đã đóng hoặc không đủ số lượng.",409);
            var price = await db.SeasonalProducts.Where(x => x.Id == id).Select(x => x.Price).SingleAsync();
            db.PreOrders.Add(new PreOrder { UserId=user,SeasonalProductId=id,Quantity=quantity,UnitPrice=price });
        }
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
    }

    public async Task<object> Reservations(string user)
    {
        var seasonal = await db.PreOrders.Where(x => x.UserId == user)
            .Join(db.SeasonalProducts,x => x.SeasonalProductId,x => x.Id,(x,i) => new {x.Id,x.Quantity,x.UnitPrice,x.CreatedAt,i.Campaign.Title,i.DeliveryAt}).ToListAsync();
        return new { seasonal };
    }

    public async Task Save(string user, bool group, int? id, CampaignInput input, int? producerId)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        if(input.CampaignId.HasValue)
        {
            Rules.Require(group && id is null,"Chỉ được thêm mặt hàng mới vào chiến dịch mua chung.");
            await JoinGroup(user,input,producerId);
            await transaction.CommitAsync();
            return;
        }
        var title = Rules.Required(input.Title,150,"Tên chiến dịch");
        var description = Rules.Required(input.Description,1200,"Mô tả");
        Rules.Require(input.StartsAt < input.EndsAt && input.Price is > 0 and <= 100000000 && decimal.Truncate(input.Price) == input.Price
            && input.Capacity is > 0 and <= 100000 && Enum.IsDefined(input.Status),"Kiểm tra thời gian, giá hoặc số lượng.");
        var product = await db.Products.SingleOrDefaultAsync(x => x.Id == input.ProductId && !x.Archived
            && (!producerId.HasValue || x.ProducerId == producerId));
        Rules.Require(product is not null && (group || product.Seasonal),"Chọn sản phẩm phù hợp của hộ sản xuất.");
        var status = producerId.HasValue ? CampaignStatus.Draft : input.Status;
        if (group)
        {
            Rules.Require(input.Target > 0 && input.Target <= input.Capacity,"Mục tiêu phải nằm trong sức chứa.");
            var entry = id is null ? new GroupBuyingItem {Campaign=new GroupBuyingCampaign()} :
                await db.GroupBuyingItems.Include(x => x.Campaign).SingleOrDefaultAsync(x => x.Id == id)
                ?? throw new RuleException("Không tìm thấy chiến dịch.",404);
            Rules.Require(producerId is null || id is null || (entry.ProductId == product!.Id && entry.Campaign.Status == CampaignStatus.Draft),
                "Hộ sản xuất chỉ sửa được đăng ký nháp của mình.",403);
            Rules.Require(entry.Reserved <= input.Capacity && (entry.Reserved == 0 || entry.ProductId == input.ProductId),
                "Không thể thay sản phẩm hoặc giảm dưới lượng đã đăng ký.",409);
            entry.Campaign.Title=title; entry.Campaign.Description=description; entry.Campaign.StartsAt=input.StartsAt;
            entry.Campaign.EndsAt=input.EndsAt; entry.Campaign.Status=status;
            entry.ProductId=input.ProductId; entry.Price=input.Price; entry.Target=input.Target; entry.Capacity=input.Capacity;
            if (id is null) db.GroupBuyingItems.Add(entry);
        }
        else
        {
            Rules.Require(input.HarvestAt.HasValue && input.DeliveryAt.HasValue && input.HarvestAt >= input.EndsAt
                && input.DeliveryAt >= input.HarvestAt,"Ngày thu hoạch cần sau đợt đặt trước và không sau ngày giao.");
            var entry = id is null ? new SeasonalProduct {Campaign=new SeasonalCampaign()} :
                await db.SeasonalProducts.Include(x => x.Campaign).SingleOrDefaultAsync(x => x.Id == id)
                ?? throw new RuleException("Không tìm thấy mùa vụ.",404);
            Rules.Require(producerId is null || id is null || (entry.ProductId == product!.Id && entry.Campaign.Status == CampaignStatus.Draft),
                "Hộ sản xuất chỉ sửa được đăng ký nháp của mình.",403);
            Rules.Require(entry.Reserved <= input.Capacity && (entry.Reserved == 0 || entry.ProductId == input.ProductId),
                "Không thể thay sản phẩm hoặc giảm dưới lượng đã đăng ký.",409);
            entry.Campaign.Title=title; entry.Campaign.Description=description; entry.Campaign.StartsAt=input.StartsAt;
            entry.Campaign.EndsAt=input.EndsAt; entry.Campaign.Status=status;
            entry.ProductId=input.ProductId; entry.Price=input.Price; entry.Capacity=input.Capacity;
            entry.HarvestAt=input.HarvestAt!.Value; entry.DeliveryAt=input.DeliveryAt!.Value;
            if (id is null) db.SeasonalProducts.Add(entry);
        }
        db.AuditLogs.Add(new AuditLog{UserId=user,Action="CampaignSaved",Target=(group?"group:":"seasonal:")+(id?.ToString() ?? "new"),Note=title});
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
    }

    private async Task JoinGroup(string user,CampaignInput input,int? producer)
    {
        var group = await db.GroupBuyingCampaigns.SingleOrDefaultAsync(x=>x.Id==input.CampaignId)
            ?? throw new RuleException("Không tìm thấy chiến dịch mua chung.",404);
        Rules.Require(producer is null || Rules.IsOpen(group.Status,group.StartsAt,group.EndsAt,DateTime.UtcNow),
            "Chiến dịch hiện chưa nhận thêm hộ sản xuất.",409);
        Rules.Require(await catalog.Visible.AnyAsync(x=>x.Id==input.ProductId && (!producer.HasValue || x.ProducerId==producer)),
            "Cần chọn một sản phẩm đang được đăng bán của hộ.",403);
        Rules.Require(input.Target is >0 and <=100000 && input.Capacity>=input.Target && input.Capacity<=100000
            && input.Price is >0 and <=100000000 && decimal.Truncate(input.Price)==input.Price,"Giá, mục tiêu hoặc sức chứa không hợp lệ.");
        Rules.Require(!await db.GroupBuyingItems.AnyAsync(x=>x.GroupBuyingCampaignId==group.Id && x.ProductId==input.ProductId),
            "Sản phẩm đã có trong chiến dịch này.",409);
        db.GroupBuyingItems.Add(new GroupBuyingItem{Campaign=group,ProductId=input.ProductId,Price=input.Price,Target=input.Target,Capacity=input.Capacity});
        db.AuditLogs.Add(new AuditLog{UserId=user,Action="GroupProductAdded",Target=$"group/{group.Id}/products/{input.ProductId}"});
        await db.SaveChangesAsync();
    }

    public async Task SetCapacity(int owner,bool group,int id,int capacity)
    {
        Rules.Require(capacity is >0 and <=100000,"Sản lượng cần từ 1 đến 100.000.");
        var now=DateTime.UtcNow;
        var owned = db.Products.Where(p=>p.ProducerId==owner);
        var groupCampaigns = db.GroupBuyingCampaigns.Where(c=>c.Status!=CampaignStatus.Closed && c.EndsAt>now);
        var seasonalCampaigns = db.SeasonalCampaigns.Where(c=>c.Status!=CampaignStatus.Closed && c.EndsAt>now);
        var changed=group
            ? await db.GroupBuyingItems.Where(x=>x.Id==id && owned.Any(p=>p.Id==x.ProductId)
                && groupCampaigns.Any(c=>c.Id==x.GroupBuyingCampaignId) && x.Reserved<=capacity && x.Target<=capacity)
                .ExecuteUpdateAsync(set=>set.SetProperty(x=>x.Capacity,capacity).SetProperty(x=>x.UpdatedAt,now))
            : await db.SeasonalProducts.Where(x=>x.Id==id && owned.Any(p=>p.Id==x.ProductId)
                && seasonalCampaigns.Any(c=>c.Id==x.SeasonalCampaignId) && x.Reserved<=capacity)
                .ExecuteUpdateAsync(set=>set.SetProperty(x=>x.Capacity,capacity).SetProperty(x=>x.UpdatedAt,now));
        Rules.Require(changed==1,"Không thể cập nhật sản lượng của mặt hàng này.",409);
    }
}
