using System.ComponentModel.DataAnnotations.Schema;

namespace SaaSify.Api.Models;

[Table("tenants")]
public class Tenant
{
    [Column("id")]
    public Guid Id { get; set; }

    [Column("name")]
    public string Name { get; set; } = null!;

    [Column("subdomain")]
    public string Subdomain { get; set; } = null!;

    [Column("logo_url")]
    public string? LogoUrl { get; set; }

    [Column("primary_color")]
    public string PrimaryColor { get; set; } = "#3b82f6";

    [Column("secondary_color")]
    public string SecondaryColor { get; set; } = "#1e293b";

    [Column("created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
