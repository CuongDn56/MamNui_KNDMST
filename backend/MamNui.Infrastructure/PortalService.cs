using System.Data;
using System.Text.RegularExpressions;
using MamNui.Application;
using MamNui.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace MamNui.Infrastructure;

public sealed class PortalService(MarketDb db, CommerceService commerce, UserManager<Account> users)
{
    public async Task<Producer> Owner(string user) => await db.Producers.SingleOrDefaultAsync(x => x.UserId == user)
        ?? throw new RuleException("Tài khoản chưa có hồ sơ hộ sản xuất.",403);

    public async Task<object> Dashboard(string user, int? producerId)
    {
        var items = await db.OrderItems.AsNoTracking().Where(x => !producerId.HasValue || x.ProducerId == producerId).ToListAsync();
        var ids = items.Select(x => x.OrderId).Distinct().ToArray();
        var orders = await db.Orders.AsNoTracking().Where(x => ids.Contains(x.Id)).Select(x => new {x.Id,x.CreatedAt,x.ShippingFee}).ToListAsync();
        var revenue = items.Where(x => x.Status == OrderStatus.Completed).ToArray();
        var products = db.Products.Where(x => !x.Archived && (!producerId.HasValue || x.ProducerId == producerId));
        var batches = db.ProductionBatches.Where(x => !producerId.HasValue || x.Product.ProducerId == producerId);
        var monthly = orders.GroupBy(x => x.CreatedAt.ToString("yyyy-MM")).OrderBy(x => x.Key).Select(x =>
        {
            var orderIds = x.Select(y => y.Id).ToHashSet();
            return new { label=x.Key, value=revenue.Where(i => orderIds.Contains(i.OrderId)).Sum(i => i.UnitPrice * i.Quantity) };
        });
        var category = await batches.GroupBy(x => x.Product.Category.Name).Select(x => new { label=x.Key,value=x.Sum(b=>b.Volume) }).ToListAsync();
        return new
        {
            users = producerId is null ? await db.Users.CountAsync() : (int?)null,
            producers = producerId is null ? await db.Producers.CountAsync() : (int?)null,
            products = await products.CountAsync(), batches = await batches.CountAsync(), orders = ids.Length,
            newOrders = items.Where(x => x.Status == OrderStatus.New).Select(x => x.OrderId).Distinct().Count(),
            processing = items.Where(x => x.Status is OrderStatus.Confirmed or OrderStatus.Packing or OrderStatus.Shipped).Select(x => x.OrderId).Distinct().Count(),
            pending = await batches.CountAsync(x => x.Status == ReviewStatus.Pending),
            revenue = revenue.Sum(x => x.UnitPrice*x.Quantity), fee = revenue.Sum(x => x.PlatformFee), net = revenue.Sum(x => x.ProducerNet),
            shipping = producerId is null ? orders.Where(x=>revenue.Any(i=>i.OrderId==x.Id)).Sum(x=>x.ShippingFee) : 0,
            monthly, category,
            best = items.GroupBy(x => x.ProductName).Select(x => new {label=x.Key,value=x.Sum(i=>i.Quantity)}).OrderByDescending(x => x.value).Take(5),
            byProducer = producerId is null ? (await db.Producers.Select(x=>new {x.Id,x.Name}).ToListAsync())
                .Select(p=>new {label=p.Name,value=revenue.Where(x=>x.ProducerId==p.Id).Sum(x=>x.ProducerNet)}).ToArray() : [],
            notifications = await db.Notifications.AsNoTracking().Where(x => x.UserId == user).OrderByDescending(x => x.Id).Take(10).ToListAsync()
        };
    }

    public async Task<object> Products(int? owner) => await db.Products.AsNoTracking().Where(x => !x.Archived && (!owner.HasValue || x.ProducerId == owner))
        .OrderByDescending(x => x.Id).Select(x => new {x.Id,x.Name,x.Description,x.Packaging,x.Unit,x.Price,x.Stock,x.CategoryId,x.Seasonal,x.Status,
            producer=x.Producer.Name, image=db.ProductImages.Where(i=>i.ProductId==x.Id).OrderBy(i=>i.Id).Select(i=>i.Url).FirstOrDefault(),
            images=db.ProductImages.Where(i=>i.ProductId==x.Id).OrderBy(i=>i.Id).Select(i=>i.Url).ToArray()}).ToListAsync();

    public async Task SaveProduct(int owner,int? id,ProductInput input)
    {
        Rules.Require(await db.Categories.AnyAsync(x => x.Id == input.CategoryId),"Danh mục không hợp lệ.");
        Rules.Require(input.Price is > 0 and <= 100000000 && decimal.Truncate(input.Price) == input.Price
            && input.Stock is >= 0 and <= 100000,"Giá và tồn kho không hợp lệ.");
        var product = id is null ? new Product { ProducerId=owner } : await OwnedProduct(owner,id.Value);
        product.Name=Rules.Required(input.Name,160,"Tên sản phẩm");
        product.Description=Rules.Required(input.Description,4000,"Mô tả");
        product.Packaging=Rules.Required(input.Packaging,120,"Quy cách");
        product.Unit=Rules.Required(input.Unit,35,"Đơn vị");
        product.CategoryId=input.CategoryId; product.Price=input.Price; product.Stock=input.Stock; product.Seasonal=input.Seasonal;
        product.Status=ReviewStatus.Pending;
        var image = OptionalImage(input.Image);
        Rules.Require(input.Gallery is null || input.Gallery.Length <= 4,"Sản phẩm có tối đa 4 ảnh.");
        var gallery = input.Gallery?.Select(OptionalImage).OfType<string>().Distinct().ToArray();
        if (id is null) db.Products.Add(product);
        await using var tx = await db.Database.BeginTransactionAsync();
        await db.SaveChangesAsync();
        if (gallery is not null)
        {
            db.ProductImages.RemoveRange(await db.ProductImages.Where(x=>x.ProductId==product.Id).ToListAsync());
            db.ProductImages.AddRange(gallery.Select(url=>new ProductImage{ProductId=product.Id,Url=url,Alt=product.Name}));
        }
        else if (image is not null && !await db.ProductImages.AnyAsync(x=>x.ProductId==product.Id && x.Url==image))
        {
            var previous = await db.ProductImages.Where(x=>x.ProductId==product.Id).OrderBy(x=>x.Id).FirstOrDefaultAsync();
            if (previous is null) db.ProductImages.Add(new ProductImage{ProductId=product.Id,Url=image,Alt=product.Name});
            else { previous.Url=image; previous.Alt=product.Name; }
        }
        await db.SaveChangesAsync();
        await tx.CommitAsync();
    }

    public async Task Archive(int owner,int id)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var product = await OwnedProduct(owner,id);
        Rules.Require(!await db.OrderItems.AnyAsync(x=>x.ProductId==id)
            && !await db.SeasonalProducts.AnyAsync(x=>x.ProductId==id)
            && !await db.GroupBuyingItems.AnyAsync(x=>x.ProductId==id),"Sản phẩm đã có giao dịch hoặc tham gia chiến dịch.",409);
        product.Archived=true;
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
    }

    public async Task<object> Batches(int? owner) => await db.ProductionBatches.AsNoTracking()
        .Where(x=>!owner.HasValue || x.Product.ProducerId==owner).OrderByDescending(x=>x.Id)
        .Select(x=>new {x.Id,x.ProductId,x.Code,x.Location,x.StartAt,x.HarvestAt,x.Volume,x.Packaging,x.Image,x.Status,x.Stage,x.Locked,
            product=x.Product.Name, scans=db.TraceabilityScans.Count(s=>s.ProductionBatchId==x.Id)}).ToListAsync();

    public async Task SaveBatch(int owner,int? id,BatchInput input)
    {
        await OwnedProduct(owner,input.ProductId);
        var code = Rules.Required(input.Code,60,"Mã lô").ToUpperInvariant();
        Rules.Require(Regex.IsMatch(code,@"^[A-Z0-9-]+$"),"Mã lô chỉ chứa chữ in hoa, số và gạch nối.");
        Rules.Require(input.Volume > 0 && (!input.HarvestAt.HasValue || input.HarvestAt >= input.StartAt) && input.StartAt != default,
            "Ngày sản xuất, ngày thu hoạch hoặc sản lượng không hợp lệ.");
        var batch = id is null ? new ProductionBatch {Code=code,ProductId=input.ProductId} : await OwnedBatch(owner,id.Value);
        Rules.Require(batch.Code==code && batch.ProductId==input.ProductId,"Mã lô và sản phẩm được cố định sau khi tạo.");
        Rules.Require(!await db.ProductionBatches.AnyAsync(x=>x.Code==code && x.Id!=batch.Id),"Mã lô đã tồn tại.",409);
        batch.Location=Rules.Required(input.Location,160,"Khu vực");
        batch.Packaging=Rules.Required(input.Packaging,120,"Đóng gói");
        batch.StartAt=input.StartAt; batch.HarvestAt=input.HarvestAt; batch.Volume=input.Volume; batch.Image=OptionalImage(input.Image);
        batch.Status=ReviewStatus.Pending;
        await using var tx = await db.Database.BeginTransactionAsync();
        if (id is null)
        {
            db.ProductionBatches.Add(batch);
            await db.SaveChangesAsync();
            db.BatchActivities.Add(new BatchActivity{ProductionBatchId=batch.Id,OccurredAt=DateTime.UtcNow,Title="Tạo hồ sơ lô hàng"});
        }
        await db.SaveChangesAsync();
        await tx.CommitAsync();
    }

    public async Task<object> Journal(int id,int? owner)
    {
        var batch = await OwnedBatch(owner,id);
        return new { batch.Id,batch.Code,batch.Stage,batch.Status,batch.Locked,batch.Location,batch.StartAt,batch.HarvestAt,batch.Volume,batch.Packaging,batch.Image,
            activities=await db.BatchActivities.Where(x=>x.ProductionBatchId==id).OrderBy(x=>x.OccurredAt).ToListAsync(),
            documents=await db.BatchDocuments.Where(x=>x.ProductionBatchId==id).ToListAsync(),
            history=await db.BatchVerifications.Where(x=>x.ProductionBatchId==id).OrderByDescending(x=>x.Id).ToListAsync(),
            scans=await db.TraceabilityScans.Where(x=>x.ProductionBatchId==id).OrderByDescending(x=>x.Id).Take(100).ToListAsync() };
    }

    public async Task SaveActivity(int owner,int id, ActivityInput input)
    {
        var batch = await OwnedBatch(owner,id);
        Rules.Require(Enum.IsDefined(input.Stage) && input.Stage is not BatchStage.Checked && input.Stage >= batch.Stage,
            "Trạng thái nhật ký không hợp lệ.");
        Rules.Require(input.OccurredAt.Date >= batch.StartAt.Date && input.OccurredAt.Date <= DateTime.UtcNow.Date,
            "Ngày hoạt động phải nằm trong khoảng từ ngày bắt đầu đến hôm nay.");
        db.BatchActivities.Add(new BatchActivity{ProductionBatchId=id,Title=Rules.Required(input.Title,180,"Hoạt động"),
            OccurredAt=input.OccurredAt,Stage=input.Stage,Note=input.Note?.Trim() ?? "",Image=OptionalImage(input.Image)});
        batch.Stage=input.Stage;
        if (input.Stage==BatchStage.Harvested) batch.HarvestAt=input.OccurredAt;
        batch.Status=ReviewStatus.Pending;
        await db.SaveChangesAsync();
    }

    public async Task AddDocument(int owner,int? batchId, DocumentInput input)
    {
        var title = Rules.Required(input.Title,150,"Tên chứng từ");
        var url = Rules.Required(input.Url,500,"Liên kết");
        Rules.Require(Uri.TryCreate(url,UriKind.Absolute,out var uri) && uri.Scheme==Uri.UriSchemeHttps,"Chứng từ cần liên kết HTTPS.");
        if (batchId.HasValue)
        {
            var batch = await OwnedBatch(owner,batchId.Value);
            db.BatchDocuments.Add(new BatchDocument{ProductionBatchId=batch.Id,Title=title,Url=url});
            batch.Status=ReviewStatus.Pending;
        }
        else db.ProducerDocuments.Add(new ProducerDocument{ProducerId=owner,Title=title,Url=url});
        await db.SaveChangesAsync();
    }

    public async Task<object> Producers() => await db.Producers.AsNoTracking().OrderBy(x=>x.Id).ToListAsync();
    public async Task<object> ProducerInfo(int id)
    {
        var producer=await db.Producers.AsNoTracking().SingleOrDefaultAsync(x=>x.Id==id)
            ?? throw new RuleException("Không tìm thấy hộ sản xuất.",404);
        return new {producer,documents=await db.ProducerDocuments.Where(x=>x.ProducerId==id).ToListAsync(),
            history=await db.ProducerVerifications.Where(x=>x.ProducerId==id).OrderByDescending(x=>x.Id).ToListAsync()};
    }

    public async Task ProducerProfile(int id,ProducerInput input)
    {
        var p = await db.Producers.SingleAsync(x=>x.Id==id);
        p.Name=Rules.Required(input.Name,160,"Tên hộ"); p.Location=Rules.Required(input.Location,150,"Khu vực");
        p.About=Rules.Required(input.About,2000,"Giới thiệu"); p.Image=OptionalImage(input.Image) ?? p.Image; p.IsPublic=input.IsPublic;
        p.Status=ReviewStatus.Pending;
        await db.SaveChangesAsync();
    }

    public async Task Verify(string user,string kind,int id,VerificationInput input)
    {
        Rules.Require(Enum.IsDefined(input.Status),"Trạng thái không hợp lệ.");
        var note=Rules.Required(input.Note,1000,"Ghi chú kiểm tra");
        switch (kind)
        {
            case "producers":
                var p=await db.Producers.SingleOrDefaultAsync(x=>x.Id==id) ?? throw new RuleException("Không tìm thấy hộ sản xuất.",404);
                Rules.Require(input.Status!=ReviewStatus.Approved || p.IsDemo || await db.ProducerDocuments.AnyAsync(x=>x.ProducerId==id),
                    "Cần chứng từ trước khi duyệt hộ.");
                p.Status=input.Status;
                db.ProducerVerifications.Add(new ProducerVerification{ProducerId=id,ReviewerId=user,Status=input.Status,Note=note});
                break;
            case "products":
                var product=await db.Products.Include(x=>x.Producer).SingleOrDefaultAsync(x=>x.Id==id && !x.Archived)
                    ?? throw new RuleException("Không tìm thấy sản phẩm.",404);
                Rules.Require(input.Status!=ReviewStatus.Approved || product.Producer.Status==ReviewStatus.Approved,
                    "Cần xác minh hộ sản xuất trước khi duyệt đăng bán.");
                Rules.Require(input.Status!=ReviewStatus.Approved || product.IsDemo || await db.ProductImages.AnyAsync(x=>x.ProductId==id),
                    "Cần có ảnh của sản phẩm trước khi duyệt đăng bán.");
                product.Status=input.Status;
                break;
            case "batches":
                var batch=await OwnedBatch(null,id);
                var docs=await db.BatchDocuments.Where(x=>x.ProductionBatchId==id).ToListAsync();
                Rules.Require(input.Status!=ReviewStatus.Approved || (batch.IsDemo || docs.Count>0)
                    && await db.BatchActivities.AnyAsync(x=>x.ProductionBatchId==id && x.Stage!=BatchStage.Created),
                    "Cần chứng từ và nhật ký sản xuất trước khi xác minh.");
                batch.Status=input.Status;
                if (input.Status==ReviewStatus.Approved && batch.Stage<BatchStage.Checked)
                {
                    batch.Stage=BatchStage.Checked;
                    db.BatchActivities.Add(new BatchActivity{ProductionBatchId=id,OccurredAt=DateTime.UtcNow,
                        Stage=BatchStage.Checked,Title="Kiểm tra và xác minh"});
                }
                foreach (var doc in docs) doc.Published=false;
                db.BatchVerifications.Add(new BatchVerification{ProductionBatchId=id,ReviewerId=user,Status=input.Status,Note=note});
                break;
            default: throw new RuleException("Loại hồ sơ không hợp lệ.",404);
        }
        db.AuditLogs.Add(new AuditLog{UserId=user,Action=input.Status.ToString(),Target=kind+"/"+id,Note=note});
        await db.SaveChangesAsync();
    }

    public async Task PublishDocument(string user,int id,int documentId,bool published)
    {
        var batch=await OwnedBatch(null,id);
        Rules.Require(!published || batch.Status==ReviewStatus.Approved,"Cần xác minh lô trước khi công khai chứng từ.");
        var doc=await db.BatchDocuments.SingleOrDefaultAsync(x=>x.Id==documentId && x.ProductionBatchId==id)
            ?? throw new RuleException("Không tìm thấy chứng từ.",404);
        doc.Published=published;
        db.AuditLogs.Add(new AuditLog{UserId=user,Action=published?"DocumentPublished":"DocumentUnpublished",Target="batches/"+id+"/documents/"+documentId});
        await db.SaveChangesAsync();
    }

    public async Task LockTrace(string user,int id,bool locked)
    {
        var batch = await OwnedBatch(null,id);
        batch.Locked=locked;
        db.AuditLogs.Add(new AuditLog{UserId=user,Action=locked?"TraceLocked":"TraceUnlocked",Target="batches/"+id});
        await db.SaveChangesAsync();
    }

    public async Task<object> Orders(int? owner,int? id)
    {
        var orders = await commerce.OrderQuery.Where(x=>(!id.HasValue || x.Id==id) && (!owner.HasValue || x.Items.Any(i=>i.ProducerId==owner)))
            .OrderByDescending(x=>x.Id).Take(id.HasValue?1:100).ToListAsync();
        if (id.HasValue) return CommerceService.View(orders.SingleOrDefault() ?? throw new RuleException("Không tìm thấy đơn hàng.",404),owner);
        return orders.Select(x=>CommerceService.View(x,owner));
    }

    public async Task OrderStatusChange(string user,int? owner,int orderId,int lineId,OrderStatus status)
    {
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var line = await db.OrderItems.SingleOrDefaultAsync(x=>x.Id==lineId && x.OrderId==orderId && (!owner.HasValue || x.ProducerId==owner))
            ?? throw new RuleException("Không tìm thấy dòng đơn hàng.",404);
        Rules.Require(Enum.IsDefined(status) && (int)status==(int)line.Status+1,"Đơn hàng cần chuyển qua từng trạng thái theo thứ tự.");
        line.Status=status;
        db.AuditLogs.Add(new AuditLog{UserId=user,Action=status.ToString(),Target=$"orders/{orderId}/items/{lineId}"});
        await db.SaveChangesAsync();
        if (status==OrderStatus.Completed && !await db.OrderItems.AnyAsync(x=>x.OrderId==orderId && x.Status!=OrderStatus.Completed))
            await db.Payments.Where(x=>x.OrderId==orderId && x.Method=="cod").ExecuteUpdateAsync(x=>x.SetProperty(p=>p.Status,"SimulatedPaid"));
        await tx.CommitAsync();
    }

    public async Task<object> Users()
    {
        var entries=await db.Users.OrderBy(x=>x.Email).Take(200).ToListAsync();
        var result=new List<object>();
        foreach(var account in entries)
            result.Add(new {account.Id,account.Email,account.DisplayName,roles=await users.GetRolesAsync(account)});
        return result;
    }

    public async Task ChangeRole(string actor,string id,string role)
    {
        Rules.Require(actor!=id && role is Roles.Customer or Roles.Farmer or Roles.Verifier or Roles.Admin,
            "Vai trò không hợp lệ hoặc bạn đang đổi vai trò của chính mình.");
        var account = await users.FindByIdAsync(id) ?? throw new RuleException("Không tìm thấy người dùng.",404);
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var current=await users.GetRolesAsync(account);
        if (!current.Contains(role))
        {
            EnsureIdentity(await users.AddToRoleAsync(account,role));
            EnsureIdentity(await users.RemoveFromRolesAsync(account,current));
            EnsureIdentity(await users.UpdateSecurityStampAsync(account));
        }
        if (role==Roles.Farmer && !await db.Producers.AnyAsync(x=>x.UserId==id))
            db.Producers.Add(new Producer{UserId=id,Name=account.DisplayName});
        db.AuditLogs.Add(new AuditLog{UserId=actor,Action="RoleChanged",Target=id,Note=role});
        await db.SaveChangesAsync();
        await tx.CommitAsync();
    }

    private async Task<Product> OwnedProduct(int owner,int productId) =>
        await db.Products.SingleOrDefaultAsync(x=>x.Id==productId && x.ProducerId==owner && !x.Archived)
        ?? throw new RuleException("Không tìm thấy sản phẩm của bạn.",404);

    private async Task<ProductionBatch> OwnedBatch(int? owner,int id) =>
        await db.ProductionBatches.SingleOrDefaultAsync(x=>x.Id==id && (!owner.HasValue || x.Product.ProducerId==owner))
        ?? throw new RuleException("Không tìm thấy lô sản xuất.",404);

    private static string? OptionalImage(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var image=value.Trim();
        Rules.Require(Regex.IsMatch(image,@"^/(uploads/[a-f0-9]{32}\.(jpg|png|webp)|assets/[a-z-]+\.png|assets/sources/(sam-ngoc-linh|vung-sam-ngoc-linh|mang-thanh-tuyen|co-so-thanh-tuyen)\.jpg)$"),
            "Hãy tải ảnh lên trước khi lưu.");
        return image;
    }

    public static void EnsureIdentity(IdentityResult result)
    {
        if (!result.Succeeded) throw new RuleException(string.Join(" ",result.Errors.Select(x=>x.Description)));
    }
}
