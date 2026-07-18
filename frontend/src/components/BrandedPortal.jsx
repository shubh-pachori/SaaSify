import React, { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';
import StripeCheckout from './StripeCheckout';

// Optional: Enter your Stripe Publishable Key here for real Stripe Elements checkout
const STRIPE_PUBLIC_KEY = ""; 
const stripePromise = STRIPE_PUBLIC_KEY ? loadStripe(STRIPE_PUBLIC_KEY) : null;

export default function BrandedPortal() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [activeTenant, setActiveTenant] = useState('acme'); // Simulator switcher state
  const [branding, setBranding] = useState(null);
  
  // Data lists
  const [customers, setCustomers] = useState([]);
  const [invoices, setInvoices] = useState([]);
  
  // Forms & State
  const [newCustName, setNewCustName] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [subscribingEmail, setSubscribingEmail] = useState('');
  const [subscribingName, setSubscribingName] = useState('');
  const [message, setMessage] = useState(null);

  // Fetch branding theme configurations
  const fetchBranding = async (subdomain) => {
    try {
      const response = await fetch(`http://localhost:5242/api/branding?subdomain=${subdomain}`);
      const data = await response.json();
      setBranding(data);
      
      // Inject CSS branding variables
      document.documentElement.style.setProperty('--primary-color', data.primaryColor);
      document.documentElement.style.setProperty('--secondary-color', data.secondaryColor);
      document.documentElement.style.setProperty('--logo-url', `url(${data.logoUrl})`);
    } catch (err) {
      console.error("Failed to load branding", err);
    }
  };

  // Fetch CRM and Invoices datasets
  const fetchTenantData = async (subdomain) => {
    try {
      // 1. Fetch Customers
      const custResp = await fetch('http://localhost:5242/api/customers', {
        headers: { 'X-Tenant': subdomain }
      });
      if (custResp.ok) {
        const custData = await custResp.json();
        setCustomers(custData);
      }

      // 2. Fetch Invoices
      const invResp = await fetch('http://localhost:5242/api/customers/invoices', {
        headers: { 'X-Tenant': subdomain }
      });
      if (invResp.ok) {
        const invData = await invResp.json();
        setInvoices(invData);
      }
    } catch (err) {
      console.error("Failed to load tenant data", err);
    }
  };

  // Run on tenant update
  useEffect(() => {
    fetchBranding(activeTenant);
    fetchTenantData(activeTenant);
    setMessage(null);
    setSelectedPlan(null);
  }, [activeTenant]);

  // Handle Add Customer form
  const handleAddCustomer = async (e) => {
    e.preventDefault();
    if (!newCustName || !newCustEmail) return;

    try {
      const response = await fetch('http://localhost:5242/api/customers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant': activeTenant
        },
        body: JSON.stringify({ name: newCustName, email: newCustEmail })
      });

      if (response.ok) {
        setNewCustName('');
        setNewCustEmail('');
        setMessage({ type: 'success', text: 'Customer created successfully.' });
        fetchTenantData(activeTenant);
      } else {
        const errData = await response.json();
        setMessage({ type: 'error', text: errData.message || 'Error creating customer.' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Network connection error.' });
    }
  };

  // Handle Checkout success
  const handlePaymentSuccess = (result) => {
    setMessage({
      type: 'success',
      text: `🎉 Subscription activated! Plan: ${selectedPlan.name}. Sub ID: ${result.subscriptionId}`
    });
    setSelectedPlan(null);
    setSubscribingEmail('');
    setSubscribingName('');
    fetchTenantData(activeTenant);
  };

  // Billing Plans definition
  const plans = [
    { name: 'Standard Plan', price: '$29/mo', priceId: 'price_standard_123', desc: 'Ideal for scaling startups and small teams.' },
    { name: 'Pro Enterprise', price: '$99/mo', priceId: 'price_pro_999', desc: 'Full CRM capacity, custom reports and dedicated API support.' }
  ];

  return (
    <div className="app-container">
      {/* 1. Sidebar Panel */}
      <aside className="sidebar">
        <div className="tenant-header">
          <div className="tenant-logo"></div>
          <div>
            <div className="tenant-name">{branding ? branding.name : 'Loading...'}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              {activeTenant}.saasify.local
            </div>
          </div>
        </div>

        <nav>
          <ul className="nav-links">
            <li>
              <a className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveTab('dashboard')}>
                📊 Dashboard
              </a>
            </li>
            <li>
              <a className={`nav-item ${activeTab === 'crm' ? 'active' : ''}`} onClick={() => setActiveTab('crm')}>
                👥 B2B Customers
              </a>
            </li>
            <li>
              <a className={`nav-item ${activeTab === 'invoices' ? 'active' : ''}`} onClick={() => setActiveTab('invoices')}>
                📄 Invoices & Billing
              </a>
            </li>
            <li>
              <a className={`nav-item ${activeTab === 'billing' ? 'active' : ''}`} onClick={() => setActiveTab('billing')}>
                💳 Checkout & Plans
              </a>
            </li>
          </ul>
        </nav>

        {/* Brand Information Footer */}
        <div style={{ marginTop: 'auto', paddingTop: '2rem', fontSize: '0.8rem', color: 'var(--text-secondary)', borderTop: '1px solid var(--border-color)' }}>
          <p>DB Isolation: <b>Postgres RLS</b></p>
          <div style={{ display: 'flex', gap: '0.25rem', marginTop: '0.5rem' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--primary-color)' }}></span>
            <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--secondary-color)' }}></span>
          </div>
        </div>
      </aside>

      {/* 2. Main Area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        
        {/* Simulator Switcher Header */}
        <header className="glass" style={{ margin: '1.5rem 2.5rem 0 2.5rem', padding: '1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(30, 41, 59, 0.2)' }}>
          <div style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
            🛠️ <b>Tenant Environment Simulator:</b>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button 
              className={`btn btn-secondary ${activeTenant === 'acme' ? 'active' : ''}`}
              onClick={() => setActiveTenant('acme')}
              style={{ padding: '0.4rem 1rem', fontSize: '0.85rem', borderColor: activeTenant === 'acme' ? 'var(--primary-color)' : 'var(--border-color)' }}
            >
              Acme Corp
            </button>
            <button 
              className={`btn btn-secondary ${activeTenant === 'stark' ? 'active' : ''}`}
              onClick={() => setActiveTenant('stark')}
              style={{ padding: '0.4rem 1rem', fontSize: '0.85rem', borderColor: activeTenant === 'stark' ? 'var(--primary-color)' : 'var(--border-color)' }}
            >
              Stark Industries
            </button>
          </div>
        </header>

        <main className="main-content">
          
          {/* Notification Message Banner */}
          {message && (
            <div className="glass" style={{ padding: '1rem 1.5rem', color: message.type === 'success' ? '#34d399' : '#f87171', borderLeft: `4px solid ${message.type === 'success' ? '#10b981' : '#ef4444'}`, background: message.type === 'success' ? 'rgba(16, 185, 129, 0.05)' : 'rgba(239, 68, 68, 0.05)' }}>
              {message.text}
            </div>
          )}

          {/* TAB CONTENT: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <>
              <div className="dashboard-header">
                <div>
                  <h1>Dashboard Summary</h1>
                  <p style={{ color: 'var(--text-secondary)' }}>Real-time business performance analytics.</p>
                </div>
              </div>

              <div className="stats-grid">
                <div className="stat-card glass">
                  <div className="stat-label">B2B CRM Directory</div>
                  <div className="stat-value">{customers.length} Customers</div>
                </div>
                <div className="stat-card glass" style={{ '--primary-color': 'var(--accent-color)' }}>
                  <div className="stat-label">Invoices Registered</div>
                  <div className="stat-value">{invoices.length} Invoices</div>
                </div>
                <div className="stat-card glass" style={{ '--primary-color': '#f59e0b' }}>
                  <div className="stat-label">Unpaid Receivables</div>
                  <div className="stat-value">
                    ${(invoices.filter(i => i.status !== 'paid').reduce((sum, current) => sum + current.amountDue, 0) / 100).toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="data-card glass">
                <div className="card-title">Recent Billing Ledger</div>
                {invoices.length > 0 ? (
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>Invoice Ref</th>
                          <th>B2B Client Name</th>
                          <th>Due Amount</th>
                          <th>Invoice Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoices.map((inv) => (
                          <tr key={inv.id}>
                            <td style={{ fontFamily: 'monospace' }}>{inv.stripeInvoiceId}</td>
                            <td>{inv.customer ? inv.customer.name : 'Unknown Client'}</td>
                            <td>${(inv.amountDue / 100).toFixed(2)}</td>
                            <td>
                              <span className={`badge ${inv.status === 'paid' ? 'badge-success' : 'badge-pending'}`}>
                                {inv.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p style={{ color: 'var(--text-secondary)' }}>No transactions yet.</p>
                )}
              </div>
            </>
          )}

          {/* TAB CONTENT: CRM CUSTOMERS */}
          {activeTab === 'crm' && (
            <>
              <div className="dashboard-header">
                <div>
                  <h1>B2B Customers directory</h1>
                  <p style={{ color: 'var(--text-secondary)' }}>Manage your client relationships.</p>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem', alignItems: 'start' }}>
                <div className="data-card glass">
                  <div className="card-title">Directory Directory ({customers.length})</div>
                  {customers.length > 0 ? (
                    <div className="table-wrapper">
                      <table>
                        <thead>
                          <tr>
                            <th>UUID</th>
                            <th>Contact Name</th>
                            <th>Email Address</th>
                            <th>Stripe Customer Ref</th>
                          </tr>
                        </thead>
                        <tbody>
                          {customers.map((cust) => (
                            <tr key={cust.id}>
                              <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{cust.id}</td>
                              <td>{cust.name}</td>
                              <td>{cust.email}</td>
                              <td style={{ fontFamily: 'monospace', fontSize: '0.9rem' }}>{cust.stripeCustomerId}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p style={{ color: 'var(--text-secondary)' }}>No customers registered.</p>
                  )}
                </div>

                <div className="data-card glass">
                  <div className="card-title">Register Customer</div>
                  <form onSubmit={handleAddCustomer}>
                    <div className="form-group">
                      <label>Customer Name</label>
                      <input 
                        type="text" 
                        value={newCustName} 
                        onChange={(e) => setNewCustName(e.target.value)} 
                        placeholder="John Doe" 
                        required 
                      />
                    </div>
                    <div className="form-group">
                      <label>Email Address</label>
                      <input 
                        type="email" 
                        value={newCustEmail} 
                        onChange={(e) => setNewCustEmail(e.target.value)} 
                        placeholder="john@email.com" 
                        required 
                      />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }}>
                      Register B2B Client
                    </button>
                  </form>
                </div>
              </div>
            </>
          )}

          {/* TAB CONTENT: INVOICES */}
          {activeTab === 'invoices' && (
            <>
              <div className="dashboard-header">
                <div>
                  <h1>Accounts Receivable Ledger</h1>
                  <p style={{ color: 'var(--text-secondary)' }}>Direct access to the invoice transactional logs.</p>
                </div>
              </div>

              <div className="data-card glass">
                <div className="card-title">All Invoices ({invoices.length})</div>
                {invoices.length > 0 ? (
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>Invoice Reference</th>
                          <th>Client Email</th>
                          <th>Client Name</th>
                          <th>Due Amount</th>
                          <th>Invoice Status</th>
                          <th>Date Issued</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoices.map((inv) => (
                          <tr key={inv.id}>
                            <td style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{inv.stripeInvoiceId}</td>
                            <td>{inv.customer ? inv.customer.email : 'N/A'}</td>
                            <td>{inv.customer ? inv.customer.name : 'Unknown Client'}</td>
                            <td>${(inv.amountDue / 100).toFixed(2)}</td>
                            <td>
                              <span className={`badge ${inv.status === 'paid' ? 'badge-success' : 'badge-pending'}`}>
                                {inv.status}
                              </span>
                            </td>
                            <td style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                              {new Date(inv.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p style={{ color: 'var(--text-secondary)' }}>No invoices generated.</p>
                )}
              </div>
            </>
          )}

          {/* TAB CONTENT: BILLING */}
          {activeTab === 'billing' && (
            <>
              <div className="dashboard-header">
                <div>
                  <h1>Subscription Checkout</h1>
                  <p style={{ color: 'var(--text-secondary)' }}>Sign up B2B clients to recurring plans securely.</p>
                </div>
              </div>

              {!selectedPlan ? (
                <div className="pricing-grid">
                  {plans.map((p, idx) => (
                    <div className={`price-card glass ${idx === 1 ? 'popular' : ''}`} key={p.name}>
                      {idx === 1 && <span className="popular-badge">Recommended</span>}
                      <div className="plan-name">{p.name}</div>
                      <div className="plan-price">{p.price}<span>/month</span></div>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{p.desc}</p>
                      
                      <ul className="plan-features">
                        <li>Row-Level Database Isolation</li>
                        <li>Automated Stripe Webhooks</li>
                        <li>Branding CSS Injection</li>
                        {idx === 1 && <li>Dedicated AWS Credentials</li>}
                        {idx === 1 && <li>Priority Developer SLA</li>}
                      </ul>

                      <button 
                        className={`btn ${idx === 1 ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ marginTop: 'auto' }}
                        onClick={() => setSelectedPlan(p)}
                      >
                        Subscribe Client
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="data-card glass" style={{ maxWidth: '600px', margin: '0 auto', width: '100%' }}>
                  <div className="card-title">Setup Stripe Billing</div>
                  
                  <div className="form-group">
                    <label>Client Email</label>
                    <input 
                      type="email" 
                      value={subscribingEmail} 
                      onChange={(e) => setSubscribingEmail(e.target.value)} 
                      placeholder="client@company.com" 
                      required 
                    />
                  </div>

                  <div className="form-group">
                    <label>Client Business Name</label>
                    <input 
                      type="text" 
                      value={subscribingName} 
                      onChange={(e) => setSubscribingName(e.target.value)} 
                      placeholder="Company Inc." 
                      required 
                    />
                  </div>

                  {stripePromise ? (
                    <Elements stripe={stripePromise}>
                      <StripeCheckout 
                        plan={selectedPlan}
                        customerEmail={subscribingEmail}
                        customerName={subscribingName}
                        tenantSubdomain={activeTenant}
                        onPaymentSuccess={handlePaymentSuccess}
                      />
                    </Elements>
                  ) : (
                    <StripeCheckout 
                      plan={selectedPlan}
                      customerEmail={subscribingEmail}
                      customerName={subscribingName}
                      tenantSubdomain={activeTenant}
                      onPaymentSuccess={handlePaymentSuccess}
                    />
                  )}

                  <button 
                    className="btn btn-secondary" 
                    style={{ marginTop: '1.5rem', width: '100%' }}
                    onClick={() => setSelectedPlan(null)}
                  >
                    Cancel & Return to Plans
                  </button>
                </div>
              )}
            </>
          )}

        </main>
      </div>
    </div>
  );
}
