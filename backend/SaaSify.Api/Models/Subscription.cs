using System.ComponentModel.DataAnnotations.Schema;

namespace SaaSify.Api.Models;

[Table("subscriptions")]
public class Subscription
{
    [Column("id")]
    public Guid Id { get; set; }

    [Column("tenant_id")]
    public Guid TenantId { get; set; }

    [Column("customer_id")]
    public Guid CustomerId { get; set; }

    [Column("stripe_subscription_id")]
    public string StripeSubscriptionId { get; set; } = null!;

    [Column("plan_name")]
    public string PlanName { get; set; } = null!;

    [Column("status")]
    public string Status { get; set; } = null!;

    [Column("current_period_end")]
    public DateTime CurrentPeriodEnd { get; set; }

    [Column("created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Customer? Customer { get; set; }
}
