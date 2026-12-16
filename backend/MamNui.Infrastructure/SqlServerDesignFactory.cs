using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace MamNui.Infrastructure;

public sealed class SqlServerDesignFactory : IDesignTimeDbContextFactory<MarketDb>
{
    public MarketDb CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<MarketDb>()
            .UseSqlServer("Server=localhost,1433;Database=MamNui;Integrated Security=true;TrustServerCertificate=true")
            .Options;
        return new MarketDb(options);
    }
}
