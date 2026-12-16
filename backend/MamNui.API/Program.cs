using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Serialization;
using FluentValidation;
using MamNui.Application;
using MamNui.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Serilog;

var builder = WebApplication.CreateBuilder(args);
var sql = builder.Configuration.GetConnectionString("SqlServer");
var designTimeSql = builder.Configuration.GetValue<bool>("Database:DesignTimeSqlServer");
if (designTimeSql) sql ??= "Server=localhost,1433;Database=MamNui;Integrated Security=true;TrustServerCertificate=true";
var sqlite = string.IsNullOrWhiteSpace(sql);
if (sqlite && !builder.Environment.IsDevelopment()) throw new InvalidOperationException("Configure ConnectionStrings:SqlServer.");
builder.Services.AddDbContext<MarketDb>(options =>
{
    if (sqlite) options.UseSqlite(builder.Configuration.GetConnectionString("Sqlite") ?? "Data Source=mamnui-dev.db");
    else options.UseSqlServer(sql);
});
builder.Services.AddIdentityCore<Account>(options =>
{
    options.User.RequireUniqueEmail = true;
    options.Password.RequiredLength = 10;
    options.Lockout.MaxFailedAccessAttempts = 6;
    options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(10);
}).AddRoles<IdentityRole>().AddEntityFrameworkStores<MarketDb>().AddSignInManager();

var secret = builder.Configuration["Auth:SigningKey"];
var signingKey = new SymmetricSecurityKey(!string.IsNullOrWhiteSpace(secret) && Encoding.UTF8.GetByteCount(secret) >= 32
    ? Encoding.UTF8.GetBytes(secret)
    : builder.Environment.IsDevelopment() ? RandomNumberGenerator.GetBytes(48)
    : throw new InvalidOperationException("Configure Auth:SigningKey with at least 32 bytes."));
builder.Services.AddSingleton(signingKey);
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.MapInboundClaims = false;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true, ValidIssuer = "MamNui",
        ValidateAudience = true, ValidAudience = "MamNui.Web",
        ValidateIssuerSigningKey = true, IssuerSigningKey = signingKey,
        ValidateLifetime = true, ClockSkew = TimeSpan.FromSeconds(30),
        NameClaimType = ClaimTypes.NameIdentifier, RoleClaimType = ClaimTypes.Role
    };
    options.Events = new JwtBearerEvents
    {
        OnTokenValidated = async context =>
        {
            var principal = context.Principal!;
            var userManager = context.HttpContext.RequestServices.GetRequiredService<UserManager<Account>>();
            var account = await userManager.FindByIdAsync(principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? "");
            if (account is null || account.SecurityStamp != principal.FindFirstValue("stamp"))
                context.Fail("Phiên đăng nhập không còn hiệu lực.");
        }
    };
});
builder.Services.AddAuthorization();
builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy
    .WithOrigins(builder.Configuration["Cors:Origin"] ?? "http://localhost:5173").AllowAnyMethod().AllowAnyHeader()));
builder.Services.ConfigureHttpJsonOptions(options => options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(allowIntegerValues:false)));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1",new OpenApiInfo{Title="Mầm Núi API",Version="v1"});
    options.AddSecurityDefinition("Bearer",new OpenApiSecurityScheme{Type=SecuritySchemeType.Http,Scheme="bearer",BearerFormat="JWT"});
    options.AddSecurityRequirement(new OpenApiSecurityRequirement
        { [new OpenApiSecurityScheme{Reference=new OpenApiReference{Type=ReferenceType.SecurityScheme,Id="Bearer"}}]=Array.Empty<string>() });
});
builder.Services.AddSerilog(logger => logger.WriteTo.Console().MinimumLevel.Information()
    .MinimumLevel.Override("Microsoft.EntityFrameworkCore.Database.Command",Serilog.Events.LogEventLevel.Warning));
builder.Services.AddScoped<CatalogService>();
builder.Services.AddScoped<CommerceService>();
builder.Services.AddScoped<CampaignService>();
builder.Services.AddScoped<PortalService>();
builder.Services.AddScoped<AccountService>();
builder.Services.AddScoped<DemoSeeder>();
builder.Services.AddScoped<ProducerContactService>();
builder.Services.AddScoped<IValidator<CheckoutInput>,CheckoutValidator>();

var app = builder.Build();
app.UseSerilogRequestLogging();
app.UseExceptionHandler(new ExceptionHandlerOptions
{
    SuppressDiagnosticsCallback = context => context.Exception is RuleException or ValidationException,
    ExceptionHandler = async context =>
    {
        var error=context.Features.Get<IExceptionHandlerFeature>()?.Error;
        var response=error switch
        {
            RuleException rules => Results.Problem(statusCode:rules.Status,detail:rules.Message),
            ValidationException validation => Results.Problem(statusCode:400,detail:string.Join(" ",validation.Errors.Select(x=>x.ErrorMessage))),
            DbUpdateException => Results.Problem(statusCode:409,detail:"Dữ liệu vừa thay đổi. Kiểm tra thông tin và thử lại."),
            _ => Results.Problem(statusCode:500,detail:"Hệ thống chưa xử lý được yêu cầu.")
        };
        await response.ExecuteAsync(context);
    }
});
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
var uploadPath = Path.Combine(app.Environment.ContentRootPath,"uploads");
Directory.CreateDirectory(uploadPath);
app.UseStaticFiles(new StaticFileOptions {FileProvider=new PhysicalFileProvider(uploadPath),RequestPath="/uploads"});
var root = app.MapGroup("/api");
root.MapGet("/health",()=>Results.Ok(new { status="ready", provider=sqlite?"SQLite":"SqlServer" })).WithTags("System");
root.MapAccounts();
root.MapStorefront();
root.MapPortals(uploadPath);
root.MapProducerContact();

if (!designTimeSql)
{
    await using var scope = app.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<MarketDb>();
    if (sqlite) await LocalDatabase.InitializeSqlite(db);
    else await db.Database.MigrateAsync();
    await scope.ServiceProvider.GetRequiredService<DemoSeeder>().Run(app.Environment.IsDevelopment() &&
        builder.Configuration.GetValue("Demo:Seed",true));
}
await app.RunAsync();
