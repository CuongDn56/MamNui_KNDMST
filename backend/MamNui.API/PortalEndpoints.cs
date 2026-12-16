using System.Security.Claims;
using MamNui.Application;
using MamNui.Domain;
using MamNui.Infrastructure;
using Microsoft.EntityFrameworkCore;
using QRCoder;

public static class PortalEndpoints
{
    public static void MapPortals(this RouteGroupBuilder api,string uploadPath)
    {
        var farmer=api.MapGroup("/farmer").WithTags("Farmer").RequireAuthorization(p=>p.RequireRole(Roles.Farmer));
        farmer.MapGet("/dashboard",async (ClaimsPrincipal u,PortalService s)=>await s.Dashboard(u.UserId(),await Owner(u,s)));
        farmer.MapGet("/profile",async (ClaimsPrincipal u,PortalService s)=>await s.ProducerInfo(await Owner(u,s)));
        farmer.MapPut("/profile",async (ClaimsPrincipal u,PortalService s,ProducerInput input)=>await s.ProducerProfile(await Owner(u,s),input));
        farmer.MapPost("/profile/documents",async (ClaimsPrincipal u,PortalService s,DocumentInput input)=>await s.AddDocument(await Owner(u,s),null,input));
        farmer.MapGet("/products",async (ClaimsPrincipal u,PortalService s)=>await s.Products(await Owner(u,s)));
        farmer.MapPost("/products",async (ClaimsPrincipal u,PortalService s,ProductInput input)=>await s.SaveProduct(await Owner(u,s),null,input));
        farmer.MapPut("/products/{id:int}",async (ClaimsPrincipal u,PortalService s,int id,ProductInput input)=>await s.SaveProduct(await Owner(u,s),id,input));
        farmer.MapDelete("/products/{id:int}",async (ClaimsPrincipal u,PortalService s,int id)=>await s.Archive(await Owner(u,s),id));
        farmer.MapGet("/batches",async (ClaimsPrincipal u,PortalService s)=>await s.Batches(await Owner(u,s)));
        farmer.MapPost("/batches",async (ClaimsPrincipal u,PortalService s,BatchInput input)=>await s.SaveBatch(await Owner(u,s),null,input));
        farmer.MapPut("/batches/{id:int}",async (ClaimsPrincipal u,PortalService s,int id,BatchInput input)=>await s.SaveBatch(await Owner(u,s),id,input));
        farmer.MapGet("/batches/{id:int}",async (ClaimsPrincipal u,PortalService s,int id)=>await s.Journal(id,await Owner(u,s)));
        farmer.MapPost("/batches/{id:int}/activities",async (ClaimsPrincipal u,PortalService s,int id,ActivityInput input)=>await s.SaveActivity(await Owner(u,s),id,input));
        farmer.MapPost("/batches/{id:int}/documents",async (ClaimsPrincipal u,PortalService s,int id,DocumentInput input)=>await s.AddDocument(await Owner(u,s),id,input));
        farmer.MapGet("/orders",async (ClaimsPrincipal u,PortalService s)=>await s.Orders(await Owner(u,s),null));
        farmer.MapGet("/orders/{id:int}",async (ClaimsPrincipal u,PortalService s,int id)=>await s.Orders(await Owner(u,s),id));
        farmer.MapPut("/orders/{id:int}/items/{lineId:int}",async (ClaimsPrincipal u,PortalService s,int id,int lineId,StatusInput input)=>
            await s.OrderStatusChange(u.UserId(),await Owner(u,s),id,lineId,input.Status));
        farmer.MapPost("/uploads",(IFormFile image,CancellationToken ct)=>Upload(image,uploadPath,ct)).DisableAntiforgery();

        var staff=api.MapGroup("/admin").WithTags("Administration").RequireAuthorization(p=>p.RequireRole(Roles.Admin,Roles.Verifier));
        staff.MapGet("/dashboard",(ClaimsPrincipal u,PortalService s)=>s.Dashboard(u.UserId(),null));
        staff.MapGet("/producers",(PortalService s)=>s.Producers());
        staff.MapGet("/producers/{id:int}",(PortalService s,int id)=>s.ProducerInfo(id));
        staff.MapGet("/products",(PortalService s)=>s.Products(null));
        staff.MapGet("/batches",(PortalService s)=>s.Batches(null));
        staff.MapGet("/batches/{id:int}",(PortalService s,int id)=>s.Journal(id,null));
        staff.MapPut("/{kind}/verification/{id:int}",(ClaimsPrincipal u,PortalService s,string kind,int id,VerificationInput input)=>
            s.Verify(u.UserId(),kind,id,input));
        staff.MapPut("/batches/{id:int}/documents/{documentId:int}",(ClaimsPrincipal u,PortalService s,int id,int documentId,bool published)=>
            s.PublishDocument(u.UserId(),id,documentId,published));
        staff.MapPut("/batches/{id:int}/lock",(ClaimsPrincipal u,PortalService s,int id,bool locked)=>s.LockTrace(u.UserId(),id,locked));
        staff.MapGet("/batches/{id:int}/qr",Qr);

        var admin=staff.MapGroup("").RequireAuthorization(p=>p.RequireRole(Roles.Admin));
        admin.MapGet("/users",(PortalService s)=>s.Users());
        admin.MapPut("/users/{id}/role",(ClaimsPrincipal u,PortalService s,string id,RoleInput input)=>s.ChangeRole(u.UserId(),id,input.Role));
        admin.MapGet("/orders",(PortalService s)=>s.Orders(null,null));
        admin.MapGet("/orders/{id:int}",(PortalService s,int id)=>s.Orders(null,id));
        admin.MapPut("/orders/{id:int}/items/{lineId:int}",(ClaimsPrincipal u,PortalService s,int id,int lineId,StatusInput input)=>
            s.OrderStatusChange(u.UserId(),null,id,lineId,input.Status));
        MapCampaigns(farmer,true,false);
        MapCampaigns(admin,false,false);
    }

    private static void MapCampaigns(RouteGroupBuilder parent,bool farmer,bool group)
    {
        var routes=parent.MapGroup(group?"/group-buying":"/seasonal");
        routes.MapGet("",async (ClaimsPrincipal u,PortalService p,CampaignService c)=>
            await c.List(group,staff:true,producer:farmer?await Owner(u,p):null));
        routes.MapPost("",async (ClaimsPrincipal u,PortalService p,CampaignService c,CampaignInput input)=>
            await c.Save(u.UserId(),group,null,input,farmer?await Owner(u,p):null));
        routes.MapPut("/{id:int}",async (ClaimsPrincipal u,PortalService p,CampaignService c,int id,CampaignInput input)=>
            await c.Save(u.UserId(),group,id,input,farmer?await Owner(u,p):null));
        if(farmer) routes.MapPut("/{id:int}/capacity",async (ClaimsPrincipal u,PortalService p,CampaignService c,int id,CapacityInput input)=>
            await c.SetCapacity(await Owner(u,p),group,id,input.Capacity));
    }

    private static async Task<int> Owner(ClaimsPrincipal user,PortalService portal) => (await portal.Owner(user.UserId())).Id;

    private static async Task<IResult> Qr(int id, MarketDb db, IConfiguration config)
    {
        var code=await db.ProductionBatches.AsNoTracking().Where(x=>x.Id==id).Select(x=>x.Code).SingleOrDefaultAsync()
            ?? throw new RuleException("Không tìm thấy lô sản xuất.",404);
        var origin=(config["Cors:Origin"] ?? "http://localhost:5173").TrimEnd('/');
        using var data=QRCodeGenerator.GenerateQrCode(origin+"/trace/"+Uri.EscapeDataString(code),QRCodeGenerator.ECCLevel.M);
        using var qr=new PngByteQRCode(data);
        return Results.File(qr.GetGraphic(8),"image/png");
    }

    private static async Task<IResult> Upload(IFormFile image,string path,CancellationToken ct)
    {
        Rules.Require(image.Length is >= 12 and <= 5_000_000,"Chọn ảnh JPG, PNG hoặc WebP tối đa 5 MB.");
        await using var source=image.OpenReadStream();
        var header=new byte[12];
        await source.ReadExactlyAsync(header,ct);
        var extension=header switch
        {
            [0xFF,0xD8,0xFF,..]=>"jpg",
            [0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A,..]=>"png",
            [0x52,0x49,0x46,0x46,_,_,_,_,0x57,0x45,0x42,0x50]=>"webp",
            _=>throw new RuleException("Tệp không phải ảnh JPG, PNG hoặc WebP.")
        };
        var name=Guid.NewGuid().ToString("N")+"."+extension;
        var target=Path.Combine(path,name);
        try
        {
            await using var file=File.Create(target);
            await file.WriteAsync(header,ct);
            await source.CopyToAsync(file,ct);
        }
        catch
        {
            File.Delete(target);
            throw;
        }
        return Results.Ok(new {url="/uploads/"+name});
    }
}
