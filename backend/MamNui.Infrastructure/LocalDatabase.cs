using Microsoft.EntityFrameworkCore;

namespace MamNui.Infrastructure;

public static class LocalDatabase
{
    // Older SQLite demos were created without an EF migration history.
    public static async Task InitializeSqlite(MarketDb db)
    {
        if (await db.Database.EnsureCreatedAsync()) return;

        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "OriginVideos" (
                "Id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                "ProductId" INTEGER REFERENCES "Products" ("Id") ON DELETE RESTRICT,
                "ProducerId" INTEGER REFERENCES "Producers" ("Id") ON DELETE RESTRICT,
                "IsReference" INTEGER NOT NULL,
                "Title" TEXT NOT NULL,
                "Url" TEXT,
                "ArticleUrl" TEXT,
                "PhotoCredit" TEXT,
                "OcopStars" INTEGER,
                "CreatedAt" TEXT NOT NULL,
                "UpdatedAt" TEXT NOT NULL,
                CONSTRAINT "CK_OriginVideos_Target" CHECK (("ProductId" IS NULL AND "ProducerId" IS NOT NULL) OR ("ProductId" IS NOT NULL AND "ProducerId" IS NULL))
            );
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_OriginVideos_ProductId_IsReference" ON "OriginVideos" ("ProductId", "IsReference") WHERE "ProductId" IS NOT NULL;
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_OriginVideos_ProducerId_IsReference" ON "OriginVideos" ("ProducerId", "IsReference") WHERE "ProducerId" IS NOT NULL;
            CREATE TABLE IF NOT EXISTS "Consultations" (
                "Id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                "ProductId" INTEGER NOT NULL REFERENCES "Products" ("Id") ON DELETE RESTRICT,
                "CustomerId" TEXT NOT NULL REFERENCES "AspNetUsers" ("Id") ON DELETE RESTRICT,
                "Question" TEXT NOT NULL,
                "Reply" TEXT,
                "RepliedByStaff" INTEGER NOT NULL,
                "CreatedAt" TEXT NOT NULL,
                "UpdatedAt" TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS "IX_Consultations_ProductId" ON "Consultations" ("ProductId");
            CREATE INDEX IF NOT EXISTS "IX_Consultations_CustomerId_Id" ON "Consultations" ("CustomerId", "Id");
            """);
    }
}
