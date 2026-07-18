using System.ComponentModel.DataAnnotations.Schema;

namespace SaaSify.Api.Models;

[Table("customers")]
public class Customer
{
    [Column("id")]
    public Guid Id { get; set; }

    [Column("tenant_id")]
    public Guid TenantId { get; set; }

    [Column("name")]
    public string Name { get; set; } = null!;

    [Column("email")]
    public string Email { get; set; } = null!;

    [Column("stripe_customer_id")]
    public string? StripeCustomerId { get; set; }

    [Column("created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
