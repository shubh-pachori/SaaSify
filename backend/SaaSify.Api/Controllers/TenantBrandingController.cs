using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SaaSify.Api.Data;
using SaaSify.Api.MultiTenancy;

namespace SaaSify.Api.Controllers;

[ApiController]
[Route("api/branding")]
public class TenantBrandingController : ControllerBase
{
    private readonly ApplicationDbContext _dbContext;
    private readonly ITenantContext _tenantContext;

    public TenantBrandingController(ApplicationDbContext dbContext, ITenantContext tenantContext)
    {
        _dbContext = dbContext;
        _tenantContext = tenantContext;
    }

    [HttpGet]
    public async Task<IActionResult> GetBranding([FromQuery] string? subdomain)
    {
        // 1. If tenant resolved in middleware context
        if (HttpContext.Items.TryGetValue("Tenant", out var tenantObj) && tenantObj is Models.Tenant tenantContextVal)
        {
            return Ok(new
            {
                tenantContextVal.Id,
                tenantContextVal.Name,
                tenantContextVal.Subdomain,
                tenantContextVal.LogoUrl,
                tenantContextVal.PrimaryColor,
                tenantContextVal.SecondaryColor
            });
        }

        // 2. Fallback to lookup by subdomain query param (e.g. /api/branding?subdomain=acme)
        if (!string.IsNullOrEmpty(subdomain))
        {
            var tenant = await _dbContext.Tenants
                .FirstOrDefaultAsync(t => t.Subdomain.ToLower() == subdomain.ToLower());

            if (tenant != null)
            {
                return Ok(new
                {
                    tenant.Id,
                    tenant.Name,
                    tenant.Subdomain,
                    tenant.LogoUrl,
                    tenant.PrimaryColor,
                    tenant.SecondaryColor
                });
            }
        }

        // 3. Fallback default branding (e.g. system branding)
        return Ok(new
        {
            Id = Guid.Empty,
            Name = "SaaSify Portal",
            Subdomain = "portal",
            LogoUrl = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&h=128&fit=crop&q=80",
            PrimaryColor = "#3b82f6",
            SecondaryColor = "#1e293b"
        });
    }
}
