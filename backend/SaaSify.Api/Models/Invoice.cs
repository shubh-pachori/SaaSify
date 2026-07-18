using System.ComponentModel.DataAnnotations.Schema;

namespace SaaSify.Api.Models;

[Table("invoices")]
public class Invoice
{
    [Column("id")]
    public Guid Id { get; set; }

    [Column("tenant_id")]
    public Guid TenantId { get; set; }

    [Column("customer_id")]
    public Guid CustomerId { get; set; }

    [Column("stripe_invoice_id")]
    public string? StripeInvoiceId { get; set; }

    [Column("amount_due")]
    public int AmountDue { get; set; }

    [Column("status")]
    public string Status { get; set; } = null!; // paid, open, unpaid

    [Column("due_date")]
    public DateTime? DueDate { get; set; }

    [Column("created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Customer? Customer { get; set; }
}
