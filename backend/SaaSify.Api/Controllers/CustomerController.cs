using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SaaSify.Api.Data;
using SaaSify.Api.Models;
using SaaSify.Api.MultiTenancy;
using Stripe;

namespace SaaSify.Api.Controllers;

[ApiController]
[Route("api/customers")]
public class CustomerController : ControllerBase
{
    private readonly ApplicationDbContext _dbContext;
    private readonly ITenantContext _tenantContext;
    private readonly IConfiguration _configuration;

    public CustomerController(
        ApplicationDbContext dbContext,
        ITenantContext tenantContext,
        IConfiguration configuration)
    {
        _dbContext = dbContext;
        _tenantContext = tenantContext;
        _configuration = configuration;
    }

    private void EnsureTenantContext()
    {
        if (!_tenantContext.TenantId.HasValue)
        {
            throw new BadHttpRequestException("Tenant context is required. Please set X-Tenant header or visit via tenant subdomain.");
        }
    }

    [HttpGet]
    public async Task<IActionResult> GetCustomers()
    {
        try
        {
            EnsureTenantContext();
            var customers = await _dbContext.Customers.ToListAsync();
            return Ok(customers);
        }
        catch (BadHttpRequestException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpGet("invoices")]
    public async Task<IActionResult> GetInvoices()
    {
        try
        {
            EnsureTenantContext();
            var invoices = await _dbContext.Invoices
                .Include(i => i.Customer)
                .ToListAsync();
            return Ok(invoices);
        }
        catch (BadHttpRequestException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost]
    public async Task<IActionResult> CreateCustomer([FromBody] CreateCustomerDto dto)
    {
        try
        {
            EnsureTenantContext();
            
            var customer = new Models.Customer
            {
                TenantId = _tenantContext.TenantId!.Value,
                Name = dto.Name,
                Email = dto.Email,
                StripeCustomerId = "cus_mock_" + Guid.NewGuid().ToString().Substring(0, 8)
            };

            _dbContext.Customers.Add(customer);
            await _dbContext.SaveChangesAsync();

            return Ok(customer);
        }
        catch (BadHttpRequestException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("subscribe")]
    public async Task<IActionResult> Subscribe([FromBody] SubscribeDto dto)
    {
        try
        {
            EnsureTenantContext();

            // Find or create customer
            var customer = await _dbContext.Customers
                .FirstOrDefaultAsync(c => c.Email.ToLower() == dto.Email.ToLower());

            if (customer == null)
            {
                customer = new Models.Customer
                {
                    TenantId = _tenantContext.TenantId!.Value,
                    Name = dto.Name ?? dto.Email,
                    Email = dto.Email,
                    StripeCustomerId = "cus_mock_" + Guid.NewGuid().ToString().Substring(0, 8)
                };
                _dbContext.Customers.Add(customer);
                await _dbContext.SaveChangesAsync();
            }

            var stripeApiKey = _configuration["Stripe:SecretKey"];
            string stripeSubId;
            string stripeStatus = "active";
            DateTime periodEnd = DateTime.UtcNow.AddDays(30);

            if (!string.IsNullOrEmpty(stripeApiKey))
            {
                StripeConfiguration.ApiKey = stripeApiKey;

                try
                {
                    // 1. Create stripe customer if not exists
                    if (string.IsNullOrEmpty(customer.StripeCustomerId) || customer.StripeCustomerId.StartsWith("cus_mock_"))
                    {
                        var stripeCustomerService = new CustomerService();
                        var stripeCust = await stripeCustomerService.CreateAsync(new CustomerCreateOptions
                        {
                            Email = customer.Email,
                            Name = customer.Name,
                            Metadata = new Dictionary<string, string>
                            {
                                { "tenant_id", _tenantContext.TenantId.Value.ToString() }
                            }
                        });
                        customer.StripeCustomerId = stripeCust.Id;
                        await _dbContext.SaveChangesAsync();
                    }

                    // 2. Attach Payment Method to Customer
                    if (!string.IsNullOrEmpty(dto.PaymentMethodId))
                    {
                        var paymentMethodService = new PaymentMethodService();
                        await paymentMethodService.AttachAsync(dto.PaymentMethodId, new PaymentMethodAttachOptions
                        {
                            Customer = customer.StripeCustomerId
                        });

                        var customerService = new CustomerService();
                        await customerService.UpdateAsync(customer.StripeCustomerId, new CustomerUpdateOptions
                        {
                            InvoiceSettings = new CustomerInvoiceSettingsOptions
                            {
                                DefaultPaymentMethod = dto.PaymentMethodId
                            }
                        });
                    }

                    // 3. Create Subscription
                    var subscriptionService = new SubscriptionService();
                    var subOptions = new SubscriptionCreateOptions
                    {
                        Customer = customer.StripeCustomerId,
                        Items = new List<SubscriptionItemOptions>
                        {
                            new SubscriptionItemOptions
                            {
                                Price = dto.PriceId
                            }
                        },
                        Metadata = new Dictionary<string, string>
                        {
                            { "tenant_id", _tenantContext.TenantId.Value.ToString() },
                            { "customer_id", customer.Id.ToString() }
                        }
                    };
                    
                    var sub = await subscriptionService.CreateAsync(subOptions);
                    stripeSubId = sub.Id;
                    stripeStatus = sub.Status;
                    periodEnd = sub.CurrentPeriodEnd;
                }
                catch (StripeException ex)
                {
                    return BadRequest(new { message = $"Stripe Error: {ex.Message}" });
                }
            }
            else
            {
                // Mock Stripe Flow if API key is not configured locally
                stripeSubId = "sub_mock_" + Guid.NewGuid().ToString().Substring(0, 8);
            }

            // Record Subscription in DB (RLS will automatically verify tenant_id matching session context)
            var subscription = new Models.Subscription
            {
                TenantId = _tenantContext.TenantId!.Value,
                CustomerId = customer.Id,
                StripeSubscriptionId = stripeSubId,
                PlanName = dto.PlanName,
                Status = stripeStatus,
                CurrentPeriodEnd = periodEnd
            };
            _dbContext.Subscriptions.Add(subscription);

            // Record Invoice in DB
            var invoice = new Models.Invoice
            {
                TenantId = _tenantContext.TenantId!.Value,
                CustomerId = customer.Id,
                StripeInvoiceId = "in_mock_" + Guid.NewGuid().ToString().Substring(0, 8),
                AmountDue = dto.PlanName.ToLower().Contains("pro") ? 9900 : 2900,
                Status = "paid",
                DueDate = DateTime.UtcNow.AddDays(30)
            };
            _dbContext.Invoices.Add(invoice);

            await _dbContext.SaveChangesAsync();

            return Ok(new
            {
                SubscriptionId = stripeSubId,
                Status = stripeStatus,
                CustomerName = customer.Name,
                CustomerEmail = customer.Email
            });
        }
        catch (BadHttpRequestException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
}

public class CreateCustomerDto
{
    public string Name { get; set; } = null!;
    public string Email { get; set; } = null!;
}

public class SubscribeDto
{
    public string Email { get; set; } = null!;
    public string? Name { get; set; }
    public string PlanName { get; set; } = null!;
    public string? PriceId { get; set; }
    public string? PaymentMethodId { get; set; }
}
