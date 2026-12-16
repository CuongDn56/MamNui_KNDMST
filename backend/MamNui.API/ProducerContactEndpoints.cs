using System.Security.Claims;
using MamNui.Application;
using MamNui.Domain;
using MamNui.Infrastructure;

public static class ProducerContactEndpoints
{
    public static void MapProducerContact(this RouteGroupBuilder api)
    {
        var customers = api.MapGroup("").WithTags("Producer consultation").RequireAuthorization(p=>p.RequireRole(Roles.Customer));
        customers.MapGet("/consultations",(ClaimsPrincipal user,ProducerContactService service)=>service.Mine(user.UserId()));
        customers.MapPost("/products/{id:int}/consultations",async (ClaimsPrincipal user,int id,ConsultationInput input,ProducerContactService service)=>
        {
            var requestId = await service.Request(user.UserId(),id,input);
            return Results.Created("/api/consultations",new {id=requestId});
        });

        var farmers = api.MapGroup("/farmer").WithTags("Producer consultation").RequireAuthorization(p=>p.RequireRole(Roles.Farmer));
        farmers.MapGet("/consultations",async (ClaimsPrincipal user,PortalService portal,ProducerContactService service)=>
            await service.Inbox((await portal.Owner(user.UserId())).Id));
        farmers.MapPut("/consultations/{id:int}/reply",async (ClaimsPrincipal user,int id,ConsultationReply input,PortalService portal,ProducerContactService service)=>
            await service.Reply((await portal.Owner(user.UserId())).Id,id,input));
        farmers.MapGet("/origin-video",async (ClaimsPrincipal user,int? productId,PortalService portal,ProducerContactService service)=>
            Results.Ok(await service.OwnVideo((await portal.Owner(user.UserId())).Id,productId)));
        farmers.MapPut("/origin-video",async (ClaimsPrincipal user,int? productId,OriginVideoInput input,PortalService portal,ProducerContactService service)=>
            await service.SaveVideo((await portal.Owner(user.UserId())).Id,productId,input));

        var admin = api.MapGroup("/admin/consultations").WithTags("Producer consultation").RequireAuthorization(p=>p.RequireRole(Roles.Admin));
        admin.MapGet("",(ProducerContactService service)=>service.Inbox(null));
        admin.MapPut("/{id:int}/reply",(int id,ConsultationReply input,ProducerContactService service)=>service.Reply(null,id,input));
    }
}
