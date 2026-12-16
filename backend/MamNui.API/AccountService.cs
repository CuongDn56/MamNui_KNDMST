using System.IdentityModel.Tokens.Jwt;
using System.Net.Mail;
using System.Security.Claims;
using MamNui.Application;
using MamNui.Domain;
using MamNui.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

public record SessionView(string Token,string Name,string Email,IList<string> Roles);

public sealed class AccountService(UserManager<Account> users,SignInManager<Account> signIn,MarketDb db,SymmetricSecurityKey key)
{
    public async Task<SessionView> Register(RegisterInput input)
    {
        var email=Rules.Required(input.Email,254,"Email").ToLowerInvariant();
        Rules.Require(MailAddress.TryCreate(email,out var parsed) && parsed.Address==email,"Email không hợp lệ.");
        var name=Rules.Required(input.Name,120,"Họ tên");
        var password=Rules.Required(input.Password,128,"Mật khẩu");
        Rules.Require(password==input.Password,"Mật khẩu không được bắt đầu hoặc kết thúc bằng khoảng trắng.");
        var location=input.Farmer?Rules.Required(input.Location,150,"Khu vực sản xuất"):"";
        await using var tx=await db.Database.BeginTransactionAsync();
        var account=new Account{Email=email,UserName=email,DisplayName=name};
        PortalService.EnsureIdentity(await users.CreateAsync(account,password));
        PortalService.EnsureIdentity(await users.AddToRoleAsync(account,input.Farmer?Roles.Farmer:Roles.Customer));
        if(input.Farmer) db.Producers.Add(new Producer{UserId=account.Id,Name=name,Location=location});
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return await Session(account);
    }

    public async Task<SessionView> Login(LoginInput input)
    {
        var account=await users.FindByEmailAsync(input.Email?.Trim() ?? "");
        if (account is null || input.Password is null || !(await signIn.CheckPasswordSignInAsync(account,input.Password,true)).Succeeded)
            throw new RuleException("Email hoặc mật khẩu không hợp lệ.",401);
        return await Session(account);
    }

    public async Task<SessionView> Update(string user,ProfileInput input)
    {
        var account=await Get(user);
        account.DisplayName=Rules.Required(input.Name,120,"Tên hiển thị");
        PortalService.EnsureIdentity(await users.UpdateAsync(account));
        return await Session(account);
    }

    public async Task Logout(string user) => PortalService.EnsureIdentity(await users.UpdateSecurityStampAsync(await Get(user)));
    public async Task<object> Profile(string user)
    {
        var account=await Get(user);
        return new {name=account.DisplayName,account.Email,roles=await users.GetRolesAsync(account)};
    }
    private async Task<Account> Get(string id) => await users.FindByIdAsync(id) ?? throw new RuleException("Phiên đăng nhập đã hết hạn.",401);

    private async Task<SessionView> Session(Account account)
    {
        var roles=await users.GetRolesAsync(account);
        var claims=new List<Claim>{new(ClaimTypes.NameIdentifier,account.Id),new("stamp",account.SecurityStamp ?? "")};
        claims.AddRange(roles.Select(x=>new Claim(ClaimTypes.Role,x)));
        var jwt=new JwtSecurityToken("MamNui","MamNui.Web",claims,DateTime.UtcNow.AddSeconds(-3),DateTime.UtcNow.AddHours(2),
            new SigningCredentials(key,SecurityAlgorithms.HmacSha256));
        return new SessionView(new JwtSecurityTokenHandler().WriteToken(jwt),account.DisplayName,account.Email!,roles);
    }
}
