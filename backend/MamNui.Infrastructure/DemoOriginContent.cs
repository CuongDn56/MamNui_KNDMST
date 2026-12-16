using MamNui.Domain;
using Microsoft.EntityFrameworkCore;

namespace MamNui.Infrastructure;

internal static class DemoOriginContent
{
    private const string SamArticle = "https://danangfantasticity.com/ru/xem-va-lam-gi/vung-sam-ngoc-linh";
    private const string MangArticle = "https://baodanang.vn/phat-trien-san-pham-ocop-o-nam-tra-my-3146371.html";
    private const string SamVideo = "https://www.youtube.com/watch?v=SgGp6SRfslI";
    private const string MangVideo = "https://www.youtube.com/watch?v=ci-010D8OCI";
    private const string MangProduct = "Măng nứa sấy khô Thanh Tuyền";
    private const string MangProducer = "Cơ sở Thanh Tuyền";

    public static async Task<int?> Apply(MarketDb db)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        var sam = await db.Products.Include(p=>p.Producer).SingleOrDefaultAsync(p=>p.IsDemo
            && db.ProductionBatches.Any(b=>b.ProductId==p.Id && b.Code=="MN-DEMO-001"));
        if (sam is not null)
        {
            if (await AddReference(db,product:sam.Id,producer:null,"Tư liệu vườn sâm tại Trà Linh",SamVideo,SamArticle,
                "Cây sâm tại vùng Ngọc Linh • Huỳnh Văn Truyền / Cổng thông tin du lịch Đà Nẵng"))
            {
                if (sam.Name=="Sâm Ngọc Linh tươi")
                    sam.Description="Sâm Ngọc Linh mọc dưới tán rừng ẩm, nơi tầng lá mục giữ nước và che phủ đất. Ở Trà Linh, người trồng theo dõi cây qua nhiều mùa, từ ươm hạt đến lúc thu hái. Quy cách và giá trên trang thuộc danh mục demo.";
                await AddPhoto(db,sam.Id,"sam-ngoc-linh.jpg","Người dân và cây sâm Ngọc Linh dưới tán rừng");
            }
            if (await AddReference(db,product:null,producer:sam.ProducerId,"Một vườn sâm dưới tán rừng Trà Linh",SamVideo,SamArticle,
                "Ảnh vùng sâm • Huỳnh Văn Truyền / Cổng thông tin du lịch Đà Nẵng") && sam.Producer.Image=="/assets/harvest.png")
                sam.Producer.Image="/assets/sources/vung-sam-ngoc-linh.jpg";
        }

        int? thanhTuyenId = null;
        var category = await db.Categories.SingleOrDefaultAsync(x=>x.Slug=="dac-san-khac");
        if (category is not null)
        {
            var mang = await db.Products.Include(x=>x.Producer).FirstOrDefaultAsync(x=>x.IsDemo && x.Producer.IsDemo
                && db.OriginVideos.Any(v=>v.ProductId==x.Id && v.IsReference && v.ArticleUrl==MangArticle && v.OcopStars==3));
            var producer = mang?.Producer ?? await db.Producers.FirstOrDefaultAsync(x=>x.IsDemo
                && (x.Name==MangProducer || db.OriginVideos.Any(v=>v.ProducerId==x.Id && v.IsReference && v.ArticleUrl==MangArticle)));
            if (producer is null)
            {
                producer = new Producer {Name=MangProducer,Location="Trà Mai, Nam Trà My",IsDemo=true,IsPublic=true,Status=ReviewStatus.Approved,
                    Image="/assets/sources/co-so-thanh-tuyen.jpg",About="Theo Báo Đà Nẵng, cơ sở của chị Trần Thị Thanh Tuyền giới thiệu măng nứa khô từ năm 2020 và thu mua nguyên liệu tươi từ người dân địa phương. Đây là hồ sơ tư liệu phục vụ bản demo."};
                db.Producers.Add(producer);
                await db.SaveChangesAsync();
            }
            thanhTuyenId = producer.Id;
            mang ??= await db.Products.FirstOrDefaultAsync(x=>x.IsDemo && x.ProducerId==producer.Id && x.Name==MangProduct);
            if (mang is null)
            {
                mang = new Product {ProducerId=producer.Id,CategoryId=category.Id,Name=MangProduct,Unit="hộp",
                    Price=120000,Stock=0,Packaging="Măng khô xé sợi, đóng hộp",Tile=7,IsDemo=true,Featured=true,Status=ReviewStatus.Approved,
                    Description="Cơ sở Thanh Tuyền thu mua măng nứa tươi tại địa phương, làm sạch và luộc để giảm vị đắng trước khi chế biến thành măng khô xé sợi. Măng khô có thể dùng trong các món canh hoặc hầm. Báo Đà Nẵng ghi nhận sản phẩm đạt OCOP 3 sao và có giá 120.000 đồng/hộp tại thời điểm đưa tin tháng 12/2024."};
                db.Products.Add(mang);
                await db.SaveChangesAsync();
            }
            if (await AddReference(db,mang.Id,null,"QRT: Măng nứa khô ở Bắc Trà My",MangVideo,MangArticle,
                "Măng nứa sấy khô của cơ sở Thanh Tuyền • Thiện Tùng / Báo Đà Nẵng",3))
                await AddPhoto(db,mang.Id,"mang-thanh-tuyen.jpg","Các khay măng nứa đang sấy của cơ sở Thanh Tuyền");
            await AddReference(db,null,producer.Id,"QRT: Nghề làm măng nứa khô tại Bắc Trà My",MangVideo,MangArticle,
                "Cơ sở Thanh Tuyền tại buổi đánh giá sản phẩm • NVCC / Báo Đà Nẵng");
        }
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return thanhTuyenId;
    }

    private static async Task<bool> AddReference(MarketDb db,int? product,int? producer,string title,string url,string article,string credit,int? stars=null)
    {
        if (await db.OriginVideos.AnyAsync(v=>v.IsReference && v.ProductId==product && v.ProducerId==producer)) return false;
        db.OriginVideos.Add(new OriginVideo {ProductId=product,ProducerId=producer,Title=title,Url=url,
            IsReference=true,ArticleUrl=article,PhotoCredit=credit,OcopStars=stars});
        return true;
    }

    private static async Task AddPhoto(MarketDb db,int productId,string file,string alt)
    {
        if (await db.ProductImages.AnyAsync(x=>x.ProductId==productId)) return;
        db.ProductImages.Add(new ProductImage {ProductId=productId,Url="/assets/sources/"+file,Alt=alt});
    }
}
