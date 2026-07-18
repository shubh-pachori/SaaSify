# Software Requirements Specification (SRS)
## Project: SaaSify — Dynamic Multi-Tenant B2B Customer Portal & Subscription System

### 1. Introduction
SaaSify is a B2B SaaS portal designed for client companies (Tenants) to manage their customers, configure visual customisation (white-labeling), set up subscription tiers, and bill their customers using Stripe.

### 2. User Roles
- **System Admin**: Manages global settings, monitors tenants, and creates tenant databases/records.
- **Tenant Admin**: Configures the white-label theme settings (colors, logo), manages their own team members, and integrates Stripe keys.
- **Tenant User**: Manages CRM customers and manual invoices for their specific tenant.
- **Portal Customer**: B2B customer of the tenant who logs in to pay invoices and manage subscriptions.

### 3. System Features
#### 3.1 Tenant Identity & Isolation
- **Subdomain Routing**: Each tenant requests are routed using their subdomain (e.g. `clienta.saasify.local`).
- **Cognito Integration**: AWS Cognito User Pool manages accounts. Custom claims (`custom:tenant_id`) map users to their tenant.
- **Data Isolation**: Strictly enforced at the database layer using Row-Level Security (RLS). A shared database handles multi-tenancy.

#### 3.2 Dynamic White-Labeling
- **Configuration Storage**: Primary color, secondary color, and logo URLs are stored in the database.
- **Frontend Theme Delivery**: The React app pulls the branding configuration from a public endpoint based on the host header, applying these configurations directly as CSS variables.

#### 3.3 CRM & Invoice Management
- CRUD customers within the tenant's context.
- Issue invoices with fields: due date, description, line items, and status.

#### 3.4 Stripe Subscription Lifecycle
- **Stripe Elements**: Frontend utilizes safe Stripe Elements checkout forms.
- **Stripe Webhooks**: Webhook endpoint tracks payment status, renewals, and cancellations, keeping the database in sync.

### 4. Non-Functional Requirements
- **Security**: Strict data isolation to prevent cross-tenant data leaks. Secure connection variables.
- **Performance**: High database performance via database indexing on tenant IDs.
- **Scalability**: Stateless .NET API gateway allowing scale-out.
