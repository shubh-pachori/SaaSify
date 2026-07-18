# System Architecture: SaaSify Multi-Tenant Platform

### 1. High-Level Architecture
SaaSify uses a shared database with PostgreSQL Row-Level Security (RLS) to separate tenant data. This design pattern balances scalability and cost with strong security.

```mermaid
graph TD
    Client[React Frontend] -->|Resolved Domain / Subdomain| Gateway[ASP.NET Web API]
    Gateway -->|Tenant ID Middleware| DbContext[EF Core DbContext]
    DbContext -->|Interceptor sets app.current_tenant_id| PostgreSQL[(PostgreSQL Database)]
```

### 2. Multi-Tenant Request Lifecycle
1. **Tenant Domain Resolution**: The client loads the web portal using a custom hostname/subdomain (e.g. `clienta.saasify.local`).
2. **Branding Configuration Hook**: On load, the frontend hits `/api/branding` with the current domain. The API resolves the tenant domain and returns colors/logo URLs, which the client sets as CSS variables.
3. **API Authentication**: Secure endpoints require a JWT token issued by AWS Cognito. The token contains the claim `custom:tenant_id`.
4. **Middleware Enforcement**: The backend middleware validates the host or JWT token, extracting the `tenant_id`, and stores it in a scoped `TenantContext`.
5. **Database Query Execution**:
   - The connection interceptor runs: `SET LOCAL app.current_tenant_id = '<Tenant ID>';`
   - All EF Core queries are executed in the context of this transaction.
   - PostgreSQL applies the RLS policies, filtering out any rows where `tenant_id` does not match the active session value.

### 3. Payment Processing Architecture
1. **Frontend**: Collects card data using Stripe Elements, receiving a token from Stripe.
2. **Backend Subscription Route**: Sends the token and Stripe Plan ID to create a customer and subscription on Stripe.
3. **Stripe Webhooks**: Receives lifecycle events (payment success/failure, cancellations) and updates the local subscription data accordingly.
