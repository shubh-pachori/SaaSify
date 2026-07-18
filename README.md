# SaaSify — Dynamic Multi-Tenant B2B Customer Portal & Subscription System

**SaaSify** is a production-ready white-label B2B customer portal and subscription management platform built with ASP.NET Core, PostgreSQL Row-Level Security (RLS), and a React frontend. The system is designed to enforce strict data isolation between client companies (tenants) using a single-database RLS model.

---

## 🛠️ Tech Stack & Implementation Details

- **Frontend (React)**: 
  - **White-Label Customization**: Dynamically resolves and loads logo assets and CSS color variables (`--primary-color`, `--secondary-color`) based on the logged-in tenant.
  - **Stripe Elements**: Seamless payment flow integration to handle card capture securely without customer data hitting the backend, with built-in sandbox mock fallbacks.
- **Backend (ASP.NET Core .NET 8)**:
  - **Dynamic Multi-Tenancy Middleware**: Intercepts requests, resolves the tenant via headers (`X-Tenant`) or subdomains, and configures the tenant context.
  - **EF Core Connection Interceptor**: Automatically runs `SET app.current_tenant_id = 'tenant-id'` on every connection opening to enforce Row-Level Security at the database layer.
  - **Stripe Webhook Handler**: A secure endpoint parsing asynchronous payment notifications (e.g. tracking charge status, failed payments, subscription updates) and updating DB values safely within RLS boundaries.
- **Database (PostgreSQL)**:
  - **Row-Level Security (RLS)**: A shared database schema where tenant-scoped tables restrict queries and mutations automatically to rows matching the session's active `app.current_tenant_id` variable.
  - **Seeding & Schema**: Custom DDL script (`db_init.sql`) configuring the database, enabling policies, and seeding Acme Corp and Stark Industries mock environments.

---

## 📐 System Architecture

```mermaid
graph TD
    Client[React Frontend] -->|Resolved Domain / Subdomain| Gateway[ASP.NET Web API]
    Gateway -->|Tenant ID Middleware| DbContext[EF Core DbContext]
    DbContext -->|Interceptor sets app.current_tenant_id| PostgreSQL[(PostgreSQL Database)]
```

### Request Lifecycle
1. **Domain/Header Resolution**: The frontend detects the subdomain or header and calls `/api/branding` to load the tenant's colors and logos.
2. **Middleware Capture**: The backend intercepts requests, validates the tenant identity, and populates the scoped `TenantContext`.
3. **Database Guard (RLS)**: The EF Core interceptor injects `SET app.current_tenant_id` on the PostgreSQL connection. All queries are restricted by PostgreSQL security policies.
4. **Stripe Billing Integration**: Secure card tokenization via Stripe Elements. Asynchronous webhooks manage subscription status.

---

## 📄 Documentation Links
- [Software Requirements Specification (SRS)](./srs.md)
- [Detailed Technical Architecture](./architecture.md)
- [PostgreSQL Initialization DDL](./db/db_init.sql)

---

## 🚀 How to Run Locally

### Prerequisites
- **.NET 8.0 SDK**
- **Node.js (npm)**
- **PostgreSQL**

### 1. Database Setup
Start your local PostgreSQL instance, create a database named `saasify`, and run the initialization script:
```bash
createdb saasify
psql -d saasify -f db/db_init.sql
```

### 2. Run the Backend API
Navigate to the Web API project directory and run it:
```bash
cd backend/SaaSify.Api
dotnet run --urls "http://localhost:5242"
```
The API Swagger documentation will be available at [http://localhost:5242](http://localhost:5242).

### 3. Run the Frontend App
Open a new terminal window, navigate to the frontend directory, install dependencies, and start the Vite dev server:
```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser. Use the interactive switcher at the top to toggle between **Acme Corp** and **Stark Industries** to verify dynamic white-labeling and PostgreSQL database isolation!
