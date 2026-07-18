using Microsoft.EntityFrameworkCore;
using SaaSify.Api.Data;
using SaaSify.Api.MultiTenancy;

var builder = WebApplication.CreateBuilder(args);

// Register standard controllers
builder.Services.AddControllers();

// Configure OpenAPI/Swagger
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Register Scoped Tenant Context
builder.Services.AddScoped<ITenantContext, TenantContext>();

// Register PostgreSQL RLS Interceptor
builder.Services.AddScoped<TenantRlsInterceptor>();

// Configure EF Core with PostgreSQL and RLS Interceptor
builder.Services.AddDbContext<ApplicationDbContext>((sp, options) =>
{
    var connectionString = builder.Configuration.GetConnectionString("DefaultConnection") 
                           ?? "Host=127.0.0.1;Database=saasify;Username=postgres;Password=postgres";
    options.UseNpgsql(connectionString)
           .AddInterceptors(sp.GetRequiredService<TenantRlsInterceptor>());
});

// Enable CORS for frontend integration
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

var app = builder.Build();

// Configure HTTP request pipeline
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "SaaSify API V1");
        c.RoutePrefix = string.Empty; // Swagger as root
    });
}

app.UseCors("AllowAll");

// Intercept requests and resolve Tenant context
app.UseMiddleware<TenantMiddleware>();

app.MapControllers();

app.Run();
