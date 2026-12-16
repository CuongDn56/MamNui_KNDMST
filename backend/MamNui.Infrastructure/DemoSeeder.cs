using MamNui.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace MamNui.Infrastructure;

public sealed class DemoSeeder(MarketDb db, UserManager<Account> users, RoleManager<IdentityRole> roles)
{
    public async Task Run(bool demo)
    {
        foreach (var role in new[]{Roles.Admin,Roles.Verifier,Roles.Farmer,Roles.Customer})
            if (!await roles.RoleExistsAsync(role)) PortalService.EnsureIdentity(await roles.CreateAsync(new IdentityRole(role)));
        if (!demo) return;

        var admin = await User("admin","Quản trị demo",Roles.Admin);
        var verifier = await User("verifier","Kiểm tra hồ sơ demo",Roles.Verifier);
        var farmer = await User("farmer","Hộ Núi Tăk Pỏr",Roles.Farmer);
        var customer = await User("customer","Khách hàng demo",Roles.Customer);
        if (!await db.Categories.AnyAsync()) await SeedInitial(admin,verifier,farmer,customer);
        var thanhTuyenId = await DemoOriginContent.Apply(db);
        await LinkDemoProducers(thanhTuyenId);
    }

    private async Task LinkDemoProducers(int? thanhTuyenId)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        var demoAccounts = new (string BatchCode, string AccountKey)[]
        {
            ("MN-DEMO-002","ong-rung"),
            ("MN-DEMO-003","nam-may"),
            ("MN-DEMO-004","rau-rung"),
            ("MN-DEMO-009","huong-que")
        };
        var codes = demoAccounts.Select(x=>x.BatchCode).ToArray();
        var producerIds = await db.ProductionBatches
            .Where(x=>x.IsDemo && x.Product.IsDemo && x.Product.Producer.IsDemo && codes.Contains(x.Code))
            .Select(x=>new {x.Code,x.Product.ProducerId})
            .ToDictionaryAsync(x=>x.Code,x=>x.ProducerId);

        foreach (var (code,key) in demoAccounts)
            if (producerIds.TryGetValue(code,out var id)) await Link(id,key);
        if (thanhTuyenId.HasValue) await Link(thanhTuyenId.Value,"thanh-tuyen");

        await db.SaveChangesAsync();
        await transaction.CommitAsync();

        async Task Link(int producerId,string key)
        {
            var producer = await db.Producers.SingleOrDefaultAsync(x=>x.Id==producerId && x.IsDemo && x.UserId==null);
            if (producer is null || await users.FindByEmailAsync(key+"@mamnui.demo") is not null) return;
            var account = await User(key,producer.Name,Roles.Farmer);
            producer.UserId = account.Id;
        }
    }

    private async Task SeedInitial(Account admin,Account verifier,Account farmer,Account customer)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var now = DateTime.UtcNow;
        var categories = new[]
        {
            new Category{Name="Sâm Ngọc Linh",Slug="sam-ngoc-linh",Tile=0},
            new Category{Name="Mật ong rừng",Slug="mat-ong-rung",Tile=1},
            new Category{Name="Nấm linh chi",Slug="nam-linh-chi",Tile=2},
            new Category{Name="Rau rừng",Slug="rau-rung",Tile=3},
            new Category{Name="Đặc sản khác",Slug="dac-san-khac",Tile=8}
        };
        db.Categories.AddRange(categories);
        var producers = new[]
        {
            MakeProducer("Hộ Núi Tăk Pỏr","Trà Linh","Vườn dưới tán rừng là nơi hộ lưu sổ chăm sóc các luống sâm và ghi lại thời điểm thu hoạch.",farmer.Id),
            MakeProducer("Tổ Ong Rừng Trà Mai","Trà Mai","Tổ hộ thu gom mật theo mùa hoa và đóng hũ theo từng mẻ."),
            MakeProducer("Hộ Vườn Nấm Mây","Trà Leng","Hộ làm nấm ghi lại từng kỳ thu hái, sơ chế và hong khô."),
            MakeProducer("Nhóm Rau Rừng Suối Mây","Trà Tập","Nhóm hộ gom rau rừng theo vụ và phân loại trước khi giao."),
            MakeProducer("Hộ Hương Quế Tắk","Trà Don","Hộ đóng gói trà, quế và gia vị bản địa theo lô nhỏ.")
        };
        db.Producers.AddRange(producers);
        await db.SaveChangesAsync();
        db.ProducerVerifications.AddRange(producers.Select(p=>new ProducerVerification{ProducerId=p.Id,ReviewerId=admin.Id,
            Status=ReviewStatus.Approved,Note="Thiết lập trạng thái minh họa cho bản demo."}));

        var products = new[]
        {
            Make(0,0,0,"Sâm Ngọc Linh tươi",590000,"50 g","Hộp bảo quản lạnh",45,true),
            Make(1,1,1,"Mật ong rừng Trà Mai",245000,"350 ml","Hũ thủy tinh kín",95),
            Make(2,2,2,"Nấm linh chi nguyên tai",320000,"100 g","Túi kraft có khóa",58),
            Make(3,3,3,"Rau dớn rừng theo mùa",54000,"500 g","Túi giấy thoáng",68,true),
            Make(0,0,4,"Sâm Ngọc Linh thái lát",420000,"20 g","Túi kín",22),
            Make(1,1,5,"Mật ong rừng mùa hoa",345000,"500 ml","Hũ thủy tinh kín",76),
            Make(2,2,6,"Nấm linh chi thái lát",195000,"60 g","Túi kraft có khóa",64),
            Make(3,3,7,"Măng rừng đầu vụ",65000,"500 g","Túi giấy thoáng",45,true),
            Make(4,4,8,"Trà núi hong khô",120000,"80 g","Túi kraft",54),
            Make(4,4,10,"Quế thanh vùng cao",98000,"100 g","Túi giấy có khóa",37),
            Make(4,4,11,"Thảo quả khô",115000,"75 g","Hũ thủy tinh",28),
            Make(1,1,1,"Mật ong rừng hũ nhỏ",135000,"180 ml","Hũ thủy tinh kín",90)
        };
        db.Products.AddRange(products);
        await db.SaveChangesAsync();
        db.ProductVariants.AddRange(products.Select((p,index)=>new ProductVariant{ProductId=p.Id,Name=p.Unit,Sku=$"MN-SP-{index+1:00}",Price=p.Price,Stock=p.Stock}));
        var batches = products.Take(9).Select((p,i) => new ProductionBatch
        {
            ProductId=p.Id,Code=$"MN-DEMO-{i+1:D3}",Location=p.Producer.Location,StartAt=now.AddDays(-35-i),
            HarvestAt=now.AddDays(-12-i),Volume=p.Stock+25, Packaging=p.Packaging,IsDemo=true,
            Status=(i%4) switch { 0=>ReviewStatus.Approved,1=>ReviewStatus.Pending,2=>ReviewStatus.MoreInfo,_=>ReviewStatus.Rejected },
            Stage=i%4==0?BatchStage.Distributed:BatchStage.Harvested
        }).ToArray();
        db.ProductionBatches.AddRange(batches);
        await db.SaveChangesAsync();
        foreach(var batch in batches)
        {
            var stages = batch.Status==ReviewStatus.Approved
                ? new[]{BatchStage.Created,BatchStage.Producing,BatchStage.Harvested,BatchStage.Checked,BatchStage.Packed,BatchStage.Distributed}
                : new[]{BatchStage.Created,BatchStage.Producing,BatchStage.Harvested};
            var titles = new[]{"Tạo hồ sơ lô hàng","Ghi nhận sản xuất","Ghi nhận thu hoạch","Kiểm tra và xác minh","Đóng gói","Phân phối"};
            db.BatchActivities.AddRange(stages.Select(stage=>new BatchActivity{ProductionBatchId=batch.Id,Stage=stage,
                Title=titles[(int)stage],OccurredAt=batch.StartAt.AddDays(stage<BatchStage.Harvested?(int)stage*8:23+(int)stage),
                Note="Mốc hoạt động trong bộ dữ liệu minh họa."}));
            if (batch.Status!=ReviewStatus.Pending) db.BatchVerifications.Add(new BatchVerification
                {ProductionBatchId=batch.Id,ReviewerId=verifier.Id,Status=batch.Status,Note="Trạng thái giả lập."});
        }
        db.TraceabilityScans.AddRange(new TraceabilityScan{ProductionBatchId=batches[0].Id,CreatedAt=now.AddDays(-2)},
            new TraceabilityScan{ProductionBatchId=batches[0].Id,CreatedAt=now.AddDays(-1)});

        var seasonal = new[]{(3,"Rau dớn đầu mùa",100,21),(0,"Vụ sâm trên núi",50,9),(7,"Măng rừng đầu vụ",80,27)};
        foreach (var (i,title,capacity,reserved) in seasonal)
        {
            var offset=Array.FindIndex(seasonal,x=>x.Item1==i)*8;
            var entry = new SeasonalProduct { ProductId=products[i].Id,Capacity=capacity,Reserved=reserved,Price=products[i].Price,
                HarvestAt=now.AddDays(20+offset),DeliveryAt=now.AddDays(24+offset),Campaign=new SeasonalCampaign
                {Title=title,Description="Giữ chỗ cho đợt thu hoạch, dự kiến giao sau khi đóng gói tại hộ.",StartsAt=now.AddDays(-8),
                    EndsAt=now.AddDays(16+offset),Status=CampaignStatus.Open} };
            db.SeasonalProducts.Add(entry);
            await db.SaveChangesAsync();
            db.PreOrders.Add(new PreOrder{UserId=customer.Id,SeasonalProductId=entry.Id,Quantity=reserved,UnitPrice=entry.Price,CreatedAt=now.AddDays(-1)});
        }
        foreach (var (name,audience,indices) in new (string,string,int[])[]
        {
            ("Hộp Mùa Rừng","Quà gia đình",[1,8]),("Hộp Hương Núi","Quà thăm hỏi",[6,9,8]),
            ("Hộp Tâm Ý","Quà doanh nghiệp",[1,6,8]),("Hộp Sớm Mai","Quà cảm ơn",[11,8,10])
        })
        {
            var gift = new GiftCombo{Name=name,Audience=audience,Description="Tuyển chọn đặc sản Nam Trà My cho một món quà gọn gàng, có thể gửi kèm lời chúc."};
            db.GiftCombos.Add(gift);
            await db.SaveChangesAsync();
            db.GiftComboItems.AddRange(indices.Select(i=>new GiftComboItem{GiftComboId=gift.Id,ProductId=products[i].Id,Quantity=1}));
        }
        for (var i=0;i<5;i++)
        {
            var p=products[i];
            var value=p.Price*2;
            var fee=MamNui.Application.Rules.Fee(value);
            var created=now.AddDays(-i*18-3);
            var order=new Order{UserId=customer.Id,RequestId=Guid.NewGuid().ToString(),Subtotal=value,Total=value+30000,ShippingFee=30000,ShippingMethod="standard",CreatedAt=created,
                ShippingAddress=new ShippingAddress{UserId=customer.Id,Recipient="Khách hàng mẫu",Phone="0900000000",Address="Địa chỉ giao hàng giả lập, Quảng Nam"},
                Payment=new Payment{Method="cod",Status=i==0?"Pending":"SimulatedPaid",Amount=value+30000},
                Items=[new OrderItem{ProductId=p.Id,ProducerId=p.ProducerId,ProductName=p.Name,Quantity=2,UnitPrice=p.Price,
                    PlatformFee=fee,ProducerNet=value-fee,Status=i==0?OrderStatus.New:OrderStatus.Completed,CreatedAt=created}]};
            db.Orders.Add(order);
            if(i>0) db.Reviews.Add(new Review{ProductId=p.Id,UserId=customer.Id,Stars=5,Comment="Đánh giá minh họa cho bản chạy thử."});
        }
        db.Notifications.Add(new Notification{UserId=farmer.Id,Message="Có đơn hàng demo cần xác nhận."});
        await db.SaveChangesAsync();
        await transaction.CommitAsync();

        Product Make(int category,int producer,int tile,string name,decimal price,string unit,string packaging,int stock,bool seasonalProduct=false)
            => new(){Category=categories[category],Producer=producers[producer],Name=name,Price=price,Stock=stock,Tile=tile,Unit=unit,
                Packaging=packaging,Seasonal=seasonalProduct,Status=ReviewStatus.Approved,IsDemo=true,Featured=tile is >=0 and <=3 && unit!="180 ml",
                Description=$"{name} được giới thiệu theo quy cách {unit} và đóng gói tại hộ sản xuất. Bạn có thể tra cứu hồ sơ khi sản phẩm đã có mã lô. Đây là mặt hàng minh họa."};

        static Producer MakeProducer(string name,string location,string about,string? userId=null)
            => new(){Name=name,Location=location+", Nam Trà My",About=about,UserId=userId,IsPublic=true,IsDemo=true,Status=ReviewStatus.Approved};
    }

    private async Task<Account> User(string key,string name,string role)
    {
        var email=key+"@mamnui.demo";
        var user=await users.FindByEmailAsync(email);
        if (user is not null) return user;
        user=new Account{Email=email,UserName=email,DisplayName=name,EmailConfirmed=true};
        PortalService.EnsureIdentity(await users.CreateAsync(user,"MamNuiDemo!2026"));
        PortalService.EnsureIdentity(await users.AddToRoleAsync(user,role));
        return user;
    }
}
