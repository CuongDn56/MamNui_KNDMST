using System.Data;
using FluentValidation;
using MamNui.Application;
using MamNui.Domain;
using Microsoft.EntityFrameworkCore;

namespace MamNui.Infrastructure;

public sealed class CommerceService(MarketDb db, CatalogService catalog, IValidator<CheckoutInput> validator)
{
    public async Task<List<CartLine>> Cart(string user)
    {
        var lines = await db.CartItems.AsNoTracking().Where(x => db.Carts.Any(c => c.Id == x.CartId && c.UserId == user))
            .OrderBy(x => x.Id).ToListAsync();
        var ids = lines.Select(x => x.ProductId).ToArray();
        var visible = (await catalog.Cards(catalog.Visible.Where(x => ids.Contains(x.Id)))).ToDictionary(x => x.Id);
        return lines.Where(x => visible.ContainsKey(x.ProductId))
            .Select(x => new CartLine(visible[x.ProductId], x.Quantity)).ToList();
    }

    public async Task UpdateCart(string user, CartInput input)
    {
        var quantities = Quantities(input.Items);
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var ids = quantities.Keys.ToArray();
        var products = await catalog.Visible.Where(x => ids.Contains(x.Id)).ToDictionaryAsync(x => x.Id);
        Rules.Require(quantities.All(x => products.TryGetValue(x.Key,out var p) && p.Stock >= x.Value),
            "Giỏ hàng chứa sản phẩm đã hết hàng hoặc vượt quá tồn kho.", 409);
        var cart = await db.Carts.Include(x => x.Items).SingleOrDefaultAsync(x => x.UserId == user);
        if (cart is null)
        {
            cart = new Cart { UserId = user };
            db.Carts.Add(cart);
        }
        foreach (var line in cart.Items.ToArray())
        {
            if (quantities.Remove(line.ProductId, out var quantity)) line.Quantity = quantity;
            else db.CartItems.Remove(line);
        }
        foreach (var item in quantities) cart.Items.Add(new CartItem { ProductId = item.Key, Quantity = item.Value });
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
    }

    public IQueryable<Order> OrderQuery => db.Orders.AsNoTracking().Include(x => x.ShippingAddress)
        .Include(x => x.Payment).Include(x => x.Items);

    public async Task<object> Checkout(string user, CheckoutInput input)
    {
        await validator.ValidateAndThrowAsync(input);
        var requestId = Guid.Parse(input.RequestId).ToString();
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var existing = await OrderQuery.SingleOrDefaultAsync(x => x.UserId == user && x.RequestId == requestId);
        if (existing is not null) return View(existing);
        var quantities = Quantities(input.Items);
        var ids = quantities.Keys.ToArray();
        var products = await catalog.Visible.Where(x => ids.Contains(x.Id)).ToDictionaryAsync(x => x.Id);
        Rules.Require(products.Count == ids.Length, "Một sản phẩm đã ngừng bán. Vui lòng cập nhật giỏ hàng.", 409);
        var order = new Order
        {
            UserId = user, RequestId = requestId, ShippingMethod = input.Shipping,
            ShippingAddress = new ShippingAddress { UserId = user, Recipient = input.Recipient.Trim(), Phone = input.Phone.Trim(), Address = input.Address.Trim() },
            GiftMessage = input.GiftMessage?.Trim() ?? "", ShippingFee = input.Shipping == "express" ? 55000 : 30000
        };
        foreach (var item in quantities.OrderBy(x => x.Key))
        {
            var product = products[item.Key];
            var quantity = item.Value;
            var now = DateTime.UtcNow;
            var changed = await db.Products.Where(x => x.Id == product.Id && x.Stock >= quantity && x.Price == product.Price
                && !x.Archived && x.Status == ReviewStatus.Approved && x.Producer.Status == ReviewStatus.Approved && x.Producer.IsPublic)
                .ExecuteUpdateAsync(set => set.SetProperty(x => x.Stock,x => x.Stock - quantity).SetProperty(x => x.UpdatedAt,now));
            Rules.Require(changed == 1, $"Giá hoặc tồn kho của {product.Name} vừa thay đổi. Vui lòng thử lại.", 409);
            var value = product.Price * quantity;
            var fee = Rules.Fee(value);
            order.Items.Add(new OrderItem
            {
                ProductId = product.Id, ProducerId = product.ProducerId, ProductName = product.Name, UnitPrice = product.Price,
                Quantity = quantity, PlatformFee = fee, ProducerNet = value - fee
            });
            order.Subtotal += value;
        }
        var coupon = input.Coupon?.Trim().ToUpperInvariant();
        Rules.Require(string.IsNullOrEmpty(coupon) || coupon == "MAMNUI10", "Mã ưu đãi không hợp lệ.");
        if (coupon == "MAMNUI10") order.Discount = Math.Min(50000m,decimal.Round(order.Subtotal * .10m,0,MidpointRounding.AwayFromZero));
        order.Total = order.Subtotal + order.ShippingFee - order.Discount;
        order.Payment = new Payment
        {
            Method = input.Payment,
            Status = input.Payment == "mock-card" ? "SimulatedPaid" : "Pending",
            Amount = order.Total
        };
        db.Orders.Add(order);
        await db.CartItems.Where(x => db.Carts.Any(c => c.Id == x.CartId && c.UserId == user)).ExecuteDeleteAsync();
        var producers = order.Items.Select(x => x.ProducerId).Distinct().ToArray();
        var recipients = await db.Producers.Where(x => producers.Contains(x.Id) && x.UserId != null).Select(x => x.UserId!).ToListAsync();
        db.Notifications.AddRange(recipients.Select(r => new Notification { UserId = r, Message = "Bạn có đơn hàng mới cần xác nhận." }));
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return View(order);
    }

    public async Task<object> Orders(string user) => (await OrderQuery.Where(x => x.UserId == user).OrderByDescending(x => x.Id).ToListAsync()).Select(x => View(x));
    public async Task<object> Order(string user,int id) => View(await OrderQuery.SingleOrDefaultAsync(x => x.Id == id && x.UserId == user)
        ?? throw new RuleException("Không tìm thấy đơn hàng.", 404));

    public static object View(Order order, int? producerId = null)
    {
        var items = order.Items.Where(x => producerId is null || x.ProducerId == producerId).ToArray();
        return new
        {
            order.Id,order.CreatedAt, status = items.Min(x => x.Status), items,
            subtotal = producerId is null ? order.Subtotal : items.Sum(x => x.UnitPrice * x.Quantity),
            total = producerId is null ? order.Total : items.Sum(x => x.ProducerNet),
            shippingFee = producerId is null ? order.ShippingFee : 0,
            discount = producerId is null ? order.Discount : 0,
            shippingAddress = new {order.ShippingAddress.Recipient, order.ShippingAddress.Phone, order.ShippingAddress.Address},
            payment = order.Payment is null ? null : new {order.Payment.Method,order.Payment.Status},
            order.GiftMessage
        };
    }

    public async Task AddReview(string user,int productId, ReviewInput input)
    {
        Rules.Require(input.Stars is >= 1 and <= 5,"Điểm đánh giá cần từ 1 đến 5.");
        var comment = Rules.Required(input.Comment,500,"Nội dung đánh giá");
        Rules.Require(await db.OrderItems.AnyAsync(x => x.ProductId == productId && x.Status == OrderStatus.Completed
            && db.Orders.Any(o => o.Id == x.OrderId && o.UserId == user)), "Chỉ có thể đánh giá sản phẩm từ đơn đã hoàn thành.",403);
        var review = await db.Reviews.SingleOrDefaultAsync(x => x.ProductId == productId && x.UserId == user);
        if (review is null)
        {
            review = new Review { ProductId = productId, UserId = user };
            db.Reviews.Add(review);
        }
        review.Stars = input.Stars;
        review.Comment = comment;
        await db.SaveChangesAsync();
    }

    private static Dictionary<int,int> Quantities(LineInput[]? items)
    {
        Rules.Require(items is not null && items.Length <= 50 && items.All(x => x.ProductId > 0 && x.Quantity is > 0 and <= 500),
            "Số lượng hoặc sản phẩm trong giỏ không hợp lệ.");
        var quantities = items!.GroupBy(x => x.ProductId).ToDictionary(x => x.Key,x => x.Sum(i => i.Quantity));
        Rules.Require(quantities.Values.All(x => x <= 500),"Số lượng mỗi sản phẩm tối đa 500.");
        return quantities;
    }
}
