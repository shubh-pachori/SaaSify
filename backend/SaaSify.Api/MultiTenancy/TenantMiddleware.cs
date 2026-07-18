using Microsoft.EntityFrameworkCore;
using SaaSify.Api.Data;

namespace SaaSify.Api.MultiTenancy;

public class TenantMiddleware
{
    private readonly RequestDelegate _next;

    public TenantMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context, ITenantContext tenantContext, ApplicationDbContext dbContext)
    {
        string? subdomain = null;

        // 1. Resolve subdomain from X-Tenant header (handy for testing)
        if (context.Request.Headers.TryGetValue("X-Tenant", out var tenantHeader))
        {
            subdomain = tenantHeader.ToString();
        }
        else
        {
            // 2. Resolve subdomain from host (e.g. acme.saasify.local -> acme)
            var host = context.Request.Host.Host;
            var parts = host.Split('.');
            if (parts.Length > 1 && parts[0] != "localhost" && parts[0] != "www")
            {
                subdomain = parts[0];
            }
        }

        if (!string.IsNullOrEmpty(subdomain))
        {
            // Look up the tenant by subdomain. The tenants table is not under RLS, 
            // so we can query it without setting app.current_tenant_id.
            var tenant = await dbContext.Tenants
                .FirstOrDefaultAsync(t => t.Subdomain.ToLower() == subdomain.ToLower());

            if (tenant != null)
            {
                tenantContext.TenantId = tenant.Id;
                context.Items["Tenant"] = tenant;
            }
        }

        await _next(context);
    }
}
