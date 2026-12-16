using System.Security.Claims;
using MamNui.Application;
using MamNui.Domain;
using MamNui.Infrastructure;

public static class StorefrontEndpoints
{
    public static string UserId(this ClaimsPrincipal user) => user.FindFirstValue(ClaimTypes.NameIdentifier)!;

    public static void MapAccounts(this RouteGroupBuilder api)
    {
        var auth=api.MapGroup("/auth").WithTags("Authentication");
        auth.MapPost("/register",(RegisterInput input,AccountService service)=>service.Register(input));
        auth.MapPost("/login",(LoginInput input,AccountService service)=>service.Login(input));
        auth.MapGet("/me",(ClaimsPrincipal user,AccountService service)=>service.Profile(user.UserId())).RequireAuthorization();
        auth.MapPut("/me",(ClaimsPrincipal user,ProfileInput input,AccountService service)=>service.Update(user.UserId(),input)).RequireAuthorization();
        auth.MapPost("/logout",async (ClaimsPrincipal user,AccountService service)=>
        {
            await service.Logout(user.UserId());
            return Results.NoContent();
        }).RequireAuthorization();
    }

    public static void MapStorefront(this RouteGroupBuilder api)
    {
        api.MapGet("/categories",(CatalogService service)=>service.Categories()).WithTags("Catalog");
        api.MapGet("/products",([AsParameters] CatalogFilter filter,CatalogService service)=>service.Products(filter)).WithTags("Catalog");
        api.MapGet("/products/{id:int}",(int id,CatalogService service)=>service.Detail(id)).WithTags("Catalog");
        api.MapGet("/producers",(CatalogService service)=>service.Producers()).WithTags("Producers");
        api.MapGet("/producers/{id:int}",(int id,CatalogService service)=>service.ProducerDetail(id)).WithTags("Producers");
        api.MapGet("/trace/{code}",(string code,CatalogService service)=>service.Trace(code)).WithTags("Trace");
        api.MapGet("/gifts",(CatalogService service)=>service.Gifts()).WithTags("Catalog");
        MapCampaign(api,"/seasonal",false);

        var checkout=api.MapGroup("").WithTags("Commerce").RequireAuthorization();
        checkout.MapGet("/cart",(ClaimsPrincipal user,CommerceService service)=>service.Cart(user.UserId()));
        checkout.MapPut("/cart",async (ClaimsPrincipal user,CartInput input,CommerceService service)=>
        {
            await service.UpdateCart(user.UserId(),input);
            return Results.NoContent();
        });
        var customers=checkout.MapGroup("").RequireAuthorization(p=>p.RequireRole(Roles.Customer));
        customers.MapPost("/checkout",(ClaimsPrincipal user,CheckoutInput input,CommerceService service)=>service.Checkout(user.UserId(),input));
        customers.MapGet("/orders",(ClaimsPrincipal user,CommerceService service)=>service.Orders(user.UserId()));
        customers.MapGet("/orders/{id:int}",(ClaimsPrincipal user,int id,CommerceService service)=>service.Order(user.UserId(),id));
        customers.MapPost("/products/{id:int}/reviews",async (ClaimsPrincipal user,int id,ReviewInput input,CommerceService service)=>
        {
            await service.AddReview(user.UserId(),id,input);
            return Results.NoContent();
        });
        customers.MapGet("/reservations",(ClaimsPrincipal user,CampaignService service)=>service.Reservations(user.UserId()));
    }

    private static void MapCampaign(RouteGroupBuilder api,string path,bool group)
    {
        var campaign=api.MapGroup(path).WithTags(group?"Group Buying":"Seasonal");
        campaign.MapGet("",(CampaignService service)=>service.List(group));
        campaign.MapGet("/{id:int}",(int id,CampaignService service)=>service.Detail(group,id));
        campaign.MapPost("/{id:int}/reserve",async (ClaimsPrincipal user,int id,ReservationInput input,CampaignService service)=>
        {
            await service.Reserve(user.UserId(),group,id,input.Quantity);
            return Results.NoContent();
        }).RequireAuthorization(p=>p.RequireRole(Roles.Customer));
    }
}
