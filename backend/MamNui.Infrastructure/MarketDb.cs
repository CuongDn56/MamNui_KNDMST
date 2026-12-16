using MamNui.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace MamNui.Infrastructure;

public sealed class Account : IdentityUser
{
    public string DisplayName { get; set; } = "";
}

public sealed class MarketDb(DbContextOptions<MarketDb> options) : IdentityDbContext<Account>(options)
{
    public DbSet<Producer> Producers => Set<Producer>();
    public DbSet<ProducerDocument> ProducerDocuments => Set<ProducerDocument>();
    public DbSet<ProducerVerification> ProducerVerifications => Set<ProducerVerification>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<ProductImage> ProductImages => Set<ProductImage>();
    public DbSet<ProductVariant> ProductVariants => Set<ProductVariant>();
    public DbSet<ProductionBatch> ProductionBatches => Set<ProductionBatch>();
    public DbSet<BatchActivity> BatchActivities => Set<BatchActivity>();
    public DbSet<BatchDocument> BatchDocuments => Set<BatchDocument>();
    public DbSet<BatchVerification> BatchVerifications => Set<BatchVerification>();
    public DbSet<TraceabilityScan> TraceabilityScans => Set<TraceabilityScan>();
    public DbSet<Cart> Carts => Set<Cart>();
    public DbSet<CartItem> CartItems => Set<CartItem>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<ShippingAddress> ShippingAddresses => Set<ShippingAddress>();
    public DbSet<Review> Reviews => Set<Review>();
    public DbSet<SeasonalCampaign> SeasonalCampaigns => Set<SeasonalCampaign>();
    public DbSet<SeasonalProduct> SeasonalProducts => Set<SeasonalProduct>();
    public DbSet<PreOrder> PreOrders => Set<PreOrder>();
    public DbSet<GroupBuyingCampaign> GroupBuyingCampaigns => Set<GroupBuyingCampaign>();
    public DbSet<GroupBuyingItem> GroupBuyingItems => Set<GroupBuyingItem>();
    public DbSet<GroupBuyingParticipant> GroupBuyingParticipants => Set<GroupBuyingParticipant>();
    public DbSet<GiftCombo> GiftCombos => Set<GiftCombo>();
    public DbSet<GiftComboItem> GiftComboItems => Set<GiftComboItem>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<OriginVideo> OriginVideos => Set<OriginVideo>();
    public DbSet<Consultation> Consultations => Set<Consultation>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.Entity<Account>().Property(x => x.DisplayName).HasMaxLength(120);
        builder.Entity<Category>().HasIndex(x => x.Slug).IsUnique();
        builder.Entity<Category>().Property(x => x.Slug).HasMaxLength(80);
        builder.Entity<Product>().HasIndex(x => new { x.Status, x.Archived, x.CategoryId });
        builder.Entity<Product>().Property(x => x.Name).HasMaxLength(160);
        builder.Entity<Product>().HasIndex(x => x.Name);
        builder.Entity<ProductionBatch>().Property(x => x.Code).HasMaxLength(60);
        builder.Entity<ProductionBatch>().HasIndex(x => x.Code).IsUnique();
        builder.Entity<ProductionBatch>().HasIndex(x => new { x.Status, x.Locked });
        builder.Entity<Producer>().HasIndex(x => x.UserId).IsUnique().HasFilter("[UserId] IS NOT NULL");
        builder.Entity<Cart>().HasIndex(x => x.UserId).IsUnique();
        builder.Entity<CartItem>().HasIndex(x => new {x.CartId, x.ProductId}).IsUnique();
        builder.Entity<Order>().Property(x => x.RequestId).HasMaxLength(36);
        builder.Entity<Order>().HasIndex(x => new { x.UserId, x.RequestId }).IsUnique();
        builder.Entity<Review>().HasIndex(x => new {x.ProductId,x.UserId}).IsUnique();
        builder.Entity<Payment>().HasOne<Order>().WithOne(x => x.Payment).HasForeignKey<Payment>(x => x.OrderId);
        builder.Entity<Order>().HasIndex(x => x.ShippingAddressId).IsUnique();
        builder.Entity<OriginVideo>().ToTable(t => t.HasCheckConstraint("CK_OriginVideos_Target",
            "([ProductId] IS NULL AND [ProducerId] IS NOT NULL) OR ([ProductId] IS NOT NULL AND [ProducerId] IS NULL)"));
        builder.Entity<OriginVideo>().HasIndex(x=>new {x.ProductId,x.IsReference}).IsUnique().HasFilter("[ProductId] IS NOT NULL");
        builder.Entity<OriginVideo>().HasIndex(x=>new {x.ProducerId,x.IsReference}).IsUnique().HasFilter("[ProducerId] IS NOT NULL");
        builder.Entity<OriginVideo>().Property(x=>x.Title).HasMaxLength(140);
        builder.Entity<OriginVideo>().Property(x=>x.Url).HasMaxLength(600);
        builder.Entity<OriginVideo>().Property(x=>x.ArticleUrl).HasMaxLength(600);
        builder.Entity<OriginVideo>().Property(x=>x.PhotoCredit).HasMaxLength(220);
        builder.Entity<Consultation>().HasIndex(x=>new {x.CustomerId,x.Id});
        builder.Entity<Consultation>().Property(x=>x.Question).HasMaxLength(1200);
        builder.Entity<Consultation>().Property(x=>x.Reply).HasMaxLength(1600);

        User<Producer>(nameof(Producer.UserId));
        User<ProducerVerification>(nameof(ProducerVerification.ReviewerId));
        User<BatchVerification>(nameof(BatchVerification.ReviewerId));
        User<Cart>(nameof(Cart.UserId));
        User<Order>(nameof(Order.UserId));
        User<ShippingAddress>(nameof(ShippingAddress.UserId));
        User<Review>(nameof(Review.UserId));
        User<PreOrder>(nameof(PreOrder.UserId));
        User<GroupBuyingParticipant>(nameof(GroupBuyingParticipant.UserId));
        User<Notification>(nameof(Notification.UserId));
        User<AuditLog>(nameof(AuditLog.UserId));
        User<Consultation>(nameof(Consultation.CustomerId));

        Relation<OriginVideo,Producer>(nameof(OriginVideo.ProducerId));
        Relation<OriginVideo,Product>(nameof(OriginVideo.ProductId));
        Relation<ProducerDocument,Producer>(nameof(ProducerDocument.ProducerId));
        Relation<ProducerVerification,Producer>(nameof(ProducerVerification.ProducerId));
        Relation<ProductImage,Product>(nameof(ProductImage.ProductId));
        Relation<ProductVariant,Product>(nameof(ProductVariant.ProductId));
        Relation<BatchActivity,ProductionBatch>(nameof(BatchActivity.ProductionBatchId));
        Relation<BatchDocument,ProductionBatch>(nameof(BatchDocument.ProductionBatchId));
        Relation<BatchVerification,ProductionBatch>(nameof(BatchVerification.ProductionBatchId));
        Relation<TraceabilityScan,ProductionBatch>(nameof(TraceabilityScan.ProductionBatchId));
        Relation<OrderItem,Product>(nameof(OrderItem.ProductId));
        Relation<OrderItem,Producer>(nameof(OrderItem.ProducerId));
        Relation<Review,Product>(nameof(Review.ProductId));
        Relation<PreOrder,SeasonalProduct>(nameof(PreOrder.SeasonalProductId));
        Relation<GroupBuyingParticipant,GroupBuyingItem>(nameof(GroupBuyingParticipant.GroupBuyingItemId));
        Relation<GiftComboItem,GiftCombo>(nameof(GiftComboItem.GiftComboId));

        foreach (var entity in builder.Model.GetEntityTypes().Where(x => typeof(Record).IsAssignableFrom(x.ClrType)))
        {
            foreach (var fk in entity.GetForeignKeys()) fk.DeleteBehavior = DeleteBehavior.Restrict;
            foreach (var property in entity.GetProperties().Where(x => x.ClrType == typeof(decimal)))
            {
                var decimalProperty = builder.Entity(entity.ClrType).Property<decimal>(property.Name);
                decimalProperty.HasPrecision(18, 0);
                if (Database.IsSqlite()) decimalProperty.HasConversion<long>();
            }
        }
        builder.Entity<CartItem>().HasOne<Cart>().WithMany(x => x.Items).HasForeignKey(x => x.CartId)
            .OnDelete(DeleteBehavior.Cascade);

        void User<T>(string key) where T : Record => Relation<T,Account>(key);
        void Relation<T,P>(string key) where T : Record where P : class =>
            builder.Entity<T>().HasOne<P>().WithMany().HasForeignKey(key);
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        foreach (var entry in ChangeTracker.Entries<Record>().Where(x => x.State == EntityState.Modified))
            entry.Entity.UpdatedAt = now;
        return base.SaveChangesAsync(cancellationToken);
    }
}
