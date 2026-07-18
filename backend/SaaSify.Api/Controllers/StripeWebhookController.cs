using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SaaSify.Api.Data;
using SaaSify.Api.MultiTenancy;
using Stripe;

namespace SaaSify.Api.Controllers;

[ApiController]
[Route("api/webhooks/stripe")]
public class StripeWebhookController : ControllerBase
{
    private readonly ApplicationDbContext _dbContext;
    private readonly ITenantContext _tenantContext;
    private readonly IConfiguration _configuration;

    public StripeWebhookController(
        ApplicationDbContext dbContext,
        ITenantContext tenantContext,
        IConfiguration configuration)
    {
        _dbContext = dbContext;
        _tenantContext = tenantContext;
        _configuration = configuration;
    }

    [HttpPost]
    public async Task<IActionResult> HandleWebhook()
    {
        var json = await new StreamReader(HttpContext.Request.Body).ReadToEndAsync();
        var signatureHeader = Request.Headers["Stripe-Signature"];
        var webhookSecret = _configuration["Stripe:WebhookSecret"];

        Event stripeEvent;

        try
        {
            if (!string.IsNullOrEmpty(webhookSecret) && !string.IsNullOrEmpty(signatureHeader))
            {
                stripeEvent = EventUtility.ConstructEvent(json, signatureHeader, webhookSecret);
            }
            else
            {
                // Accept unverified payload in mock mode for local testing
                stripeEvent = EventUtility.ParseEvent(json);
            }
        }
        catch (StripeException ex)
        {
            return BadRequest(new { message = $"Webhook signature validation failed: {ex.Message}" });
        }

        switch (stripeEvent.Type)
        {
            case Events.InvoicePaid:
                var stripeInvoice = stripeEvent.Data.Object as Stripe.Invoice;
                if (stripeInvoice != null)
                {
                    if (stripeInvoice.Metadata.TryGetValue("tenant_id", out var tenantIdStr) && Guid.TryParse(tenantIdStr, out var tenantId))
                    {
                        // Enforce RLS manually by setting tenant ID
                        _tenantContext.TenantId = tenantId;

                        var dbInvoice = await _dbContext.Invoices
                            .FirstOrDefaultAsync(i => i.StripeInvoiceId == stripeInvoice.Id);

                        if (dbInvoice != null)
                        {
                            dbInvoice.Status = "paid";
                            await _dbContext.SaveChangesAsync();
                        }
                    }
                }
                break;

            case Events.CustomerSubscriptionDeleted:
                var stripeSub = stripeEvent.Data.Object as Stripe.Subscription;
                if (stripeSub != null)
                {
                    if (stripeSub.Metadata.TryGetValue("tenant_id", out var tenantIdStr) && Guid.TryParse(tenantIdStr, out var tenantId))
                    {
                        // Enforce RLS manually by setting tenant ID
                        _tenantContext.TenantId = tenantId;

                        var dbSub = await _dbContext.Subscriptions
                            .FirstOrDefaultAsync(s => s.StripeSubscriptionId == stripeSub.Id);

                        if (dbSub != null)
                        {
                            dbSub.Status = "canceled";
                            await _dbContext.SaveChangesAsync();
                        }
                    }
                }
                break;
        }

        return Ok();
    }
}
