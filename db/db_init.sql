-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Drop tables if they exist (for clean runs)
DROP TABLE IF EXISTS invoices CASCADE;
DROP TABLE IF EXISTS subscriptions CASCADE;
DROP TABLE IF EXISTS customers CASCADE;
DROP TABLE IF EXISTS tenants CASCADE;

-- 1. Shared Table: Tenants (No RLS applied, readable by tenant resolution layer)
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    subdomain VARCHAR(100) UNIQUE NOT NULL,
    logo_url TEXT,
    primary_color VARCHAR(7) DEFAULT '#3b82f6',
    secondary_color VARCHAR(7) DEFAULT '#1e293b',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tenant Table: Customers (RLS Enabled)
CREATE TABLE customers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    stripe_customer_id VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Tenant Table: Subscriptions (RLS Enabled)
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    stripe_subscription_id VARCHAR(255) UNIQUE NOT NULL,
    plan_name VARCHAR(100) NOT NULL,
    status VARCHAR(50) NOT NULL, -- active, past_due, canceled
    current_period_end TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Tenant Table: Invoices (RLS Enabled)
CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    stripe_invoice_id VARCHAR(255),
    amount_due INT NOT NULL, -- in cents
    status VARCHAR(50) NOT NULL, -- paid, open, unpaid
    due_date TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Enable RLS on all tenant-scoped tables
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

-- Create Policies based on app.current_tenant_id session variable
CREATE POLICY tenant_customer_policy ON customers
    FOR ALL
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

CREATE POLICY tenant_subscription_policy ON subscriptions
    FOR ALL
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

CREATE POLICY tenant_invoice_policy ON invoices
    FOR ALL
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Seed Sample Tenant: Acme Corp (Acme Portal)
INSERT INTO tenants (id, name, subdomain, logo_url, primary_color, secondary_color)
VALUES (
    'a1111111-1111-1111-1111-111111111111',
    'Acme Corporation',
    'acme',
    'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&h=128&fit=crop&q=80',
    '#0ea5e9', -- Light blue
    '#0f172a'  -- Dark slate
);

-- Seed Sample Tenant: Stark Industries (Stark Portal)
INSERT INTO tenants (id, name, subdomain, logo_url, primary_color, secondary_color)
VALUES (
    'b2222222-2222-2222-2222-222222222222',
    'Stark Industries',
    'stark',
    'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=128&h=128&fit=crop&q=80',
    '#dc2626', -- Stark Red
    '#171717'  -- Stark Black
);

-- Seed Customers & Invoices for Acme (must bypass/disable RLS temporarily to insert, or run as DB owner without policy filtering)
-- In real production, the backend connection runs as a user subject to RLS, but migrations/seeds run as DB owner/superuser.
-- Since we are running the seed script as owner, we can set app.current_tenant_id to Acme to insert, or insert directly since RLS is bypassed for table owners by default.
-- Let's set the session variable to allow insertion under policy rules if user is not superuser:
SET app.current_tenant_id = 'a1111111-1111-1111-1111-111111111111';

INSERT INTO customers (id, tenant_id, name, email, stripe_customer_id)
VALUES (
    'c1111111-1111-1111-1111-111111111111',
    'a1111111-1111-1111-1111-111111111111',
    'John Doe (Acme Customer)',
    'john@acme-client.com',
    'cus_acme_123'
);

INSERT INTO invoices (id, tenant_id, customer_id, stripe_invoice_id, amount_due, status, due_date)
VALUES (
    'f1111111-1111-1111-1111-111111111111',
    'a1111111-1111-1111-1111-111111111111',
    'c1111111-1111-1111-1111-111111111111',
    'in_acme_001',
    5000, -- $50.00
    'paid',
    CURRENT_TIMESTAMP + INTERVAL '30 days'
);

INSERT INTO invoices (id, tenant_id, customer_id, stripe_invoice_id, amount_due, status, due_date)
VALUES (
    'f1111112-1111-1111-1111-111111111112',
    'a1111111-1111-1111-1111-111111111111',
    'c1111111-1111-1111-1111-111111111111',
    'in_acme_002',
    12000, -- $120.00
    'open',
    CURRENT_TIMESTAMP + INTERVAL '10 days'
);

-- Set session variable to Stark
SET app.current_tenant_id = 'b2222222-2222-2222-2222-222222222222';

INSERT INTO customers (id, tenant_id, name, email, stripe_customer_id)
VALUES (
    'c2222222-2222-2222-2222-222222222222',
    'b2222222-2222-2222-2222-222222222222',
    'Tony Stark (Stark Customer)',
    'tony@stark-client.com',
    'cus_stark_123'
);

INSERT INTO invoices (id, tenant_id, customer_id, stripe_invoice_id, amount_due, status, due_date)
VALUES (
    'f2222222-2222-2222-2222-222222222222',
    'b2222222-2222-2222-2222-222222222222',
    'c2222222-2222-2222-2222-222222222222',
    'in_stark_001',
    250000, -- $2500.00
    'paid',
    CURRENT_TIMESTAMP + INTERVAL '15 days'
);

-- Reset current tenant variable
RESET app.current_tenant_id;
