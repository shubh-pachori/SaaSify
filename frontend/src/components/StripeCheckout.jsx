import React, { useState } from 'react';
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js';

export default function StripeCheckout({ plan, customerEmail, customerName, tenantSubdomain, onPaymentSuccess }) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    let paymentMethodId = null;

    if (stripe && elements) {
      // 1. Stripe is loaded, tokenize card details
      const cardElement = elements.getElement(CardElement);
      const { error, paymentMethod } = await stripe.createPaymentMethod({
        type: 'card',
        card: cardElement,
        billing_details: {
          name: customerName,
          email: customerEmail,
        },
      });

      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }
      paymentMethodId = paymentMethod.id;
    } else {
      // 2. Stripe is not loaded, simulate token creation (Mock Mode)
      paymentMethodId = 'pm_mock_' + Math.random().toString(36).substr(2, 9);
    }

    try {
      // Send tokenized method to backend
      const response = await fetch('http://localhost:5242/api/customers/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant': tenantSubdomain,
        },
        body: JSON.stringify({
          email: customerEmail,
          name: customerName,
          planName: plan.name,
          priceId: plan.priceId,
          paymentMethodId: paymentMethodId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Payment failed.');
      }

      onPaymentSuccess(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const cardElementOptions = {
    style: {
      base: {
        color: '#f8fafc',
        fontFamily: '"Inter", sans-serif',
        fontSmoothing: 'antialiased',
        fontSize: '16px',
        '::placeholder': {
          color: '#94a3b8',
        },
      },
      invalid: {
        color: '#f87171',
        iconColor: '#f87171',
      },
    },
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%', marginTop: '1rem' }}>
      <div className="form-group">
        <label>Plan Selected</label>
        <div style={{ padding: '0.75rem 1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '10px', fontSize: '1rem', fontWeight: 600 }}>
          {plan.name} — {plan.price}
        </div>
      </div>

      {stripe ? (
        <div className="form-group">
          <label>Card Information (Stripe Secure Elements)</label>
          <div style={{ padding: '0.85rem 1rem', background: 'rgba(15, 23, 42, 0.6)', border: '1px solid var(--border-color)', borderRadius: '10px' }}>
            <CardElement options={cardElementOptions} />
          </div>
        </div>
      ) : (
        <div className="form-group">
          <label>Mock Card Details (Stripe SDK Disabled)</label>
          <div style={{ padding: '0.85rem 1rem', background: 'rgba(16, 185, 129, 0.1)', border: '1px dashed rgba(16, 185, 129, 0.3)', borderRadius: '10px', color: '#34d399', fontSize: '0.875rem' }}>
            🔒 Stripe API keys not configured. System is running in checkout mock mode. Any input will simulate success.
          </div>
        </div>
      )}

      {error && <div style={{ color: '#f87171', fontSize: '0.875rem', fontWeight: 500 }}>⚠️ {error}</div>}

      <button type="submit" className="btn btn-primary" disabled={loading} style={{ alignSelf: 'flex-start' }}>
        {loading ? 'Processing Billing...' : `Pay & Subscribe (${plan.price})`}
      </button>
    </form>
  );
}
