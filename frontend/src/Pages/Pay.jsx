import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { authAxios, backendUrl, getAccessToken, isLoggedIn } from '../assets/scripts/utils';

/* ─────────────────────────────────── */
/* Razorpay script loader              */
/* ─────────────────────────────────── */
function loadRazorpay() {
  return new Promise((resolve) => {
    if (window.Razorpay) { resolve(true); return; }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload  = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/* ─────────────────────────────────── */
/* Style helpers                       */
/* ─────────────────────────────────── */
const s = {
  page: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 50%, #16213e 100%)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '20px', fontFamily: "'Inter','Karla',sans-serif",
  },
  card: {
    background: 'rgba(255,255,255,0.04)',
    backdropFilter: 'blur(20px)',
    border: '1px solid rgba(255,255,255,0.10)',
    borderRadius: '28px',
    padding: '40px',
    width: '100%',
    maxWidth: '500px',
    boxShadow: '0 32px 80px rgba(0,0,0,0.6)',
  },
  heading: {
    margin: '0 0 8px',
    fontSize: '28px',
    fontWeight: '900',
    color: 'white',
    letterSpacing: '-0.5px',
  },
  sub: { margin: '0 0 32px', fontSize: '14px', color: 'rgba(255,255,255,0.45)' },
  label: {
    display: 'block', fontSize: '11px', fontWeight: '700',
    color: 'rgba(255,255,255,0.45)', marginBottom: '6px', letterSpacing: '0.6px',
  },
  input: {
    width: '100%', padding: '13px 16px', boxSizing: 'border-box',
    background: 'rgba(255,255,255,0.06)',
    border: '1.5px solid rgba(255,255,255,0.10)',
    borderRadius: '12px', fontSize: '14px', color: 'white',
    outline: 'none', fontFamily: "'Inter','Karla',sans-serif",
    marginBottom: '14px', colorScheme: 'dark', transition: 'border-color 0.25s',
  },
  btn: (disabled) => ({
    width: '100%', padding: '16px',
    background: disabled
      ? 'rgba(97,89,183,0.3)'
      : 'linear-gradient(135deg, #6159b7, #8b7cf8)',
    border: 'none', borderRadius: '14px',
    fontSize: '16px', fontWeight: '800', color: 'white',
    cursor: disabled ? 'not-allowed' : 'pointer',
    transition: 'all 0.2s',
    boxShadow: disabled ? 'none' : '0 8px 32px rgba(97,89,183,0.45)',
    marginTop: '8px',
  }),
};

/* ─────────────────────────────────── */
/* Amount summary row                  */
/* ─────────────────────────────────── */
function AmountRow({ amount, discount, final }) {
  return (
    <div style={{
      background: 'rgba(97,89,183,0.12)', border: '1px solid rgba(97,89,183,0.25)',
      borderRadius: '16px', padding: '16px 20px', marginBottom: '22px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
        <span style={{ color: 'rgba(255,255,255,0.55)', fontSize: '13px' }}>Subtotal</span>
        <span style={{ color: 'white', fontWeight: '700' }}>₹{amount}</span>
      </div>
      {discount > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
          <span style={{ color: '#4ade80', fontSize: '13px' }}>Loyalty Discount</span>
          <span style={{ color: '#4ade80', fontWeight: '700' }}>-₹{discount}</span>
        </div>
      )}
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.08)', marginTop: '6px',
      }}>
        <span style={{ color: 'white', fontWeight: '800', fontSize: '16px' }}>Total</span>
        <span style={{ color: '#8b7cf8', fontWeight: '900', fontSize: '22px' }}>₹{final || amount}</span>
      </div>
    </div>
  );
}

/* ─────────────────────────────────── */
/* Success screen                      */
/* ─────────────────────────────────── */
function SuccessScreen({ paymentId, points, navigate, ticketData }) {
  return (
    <div style={{ ...s.card, textAlign: 'center' }}>
      <div style={{ fontSize: '72px', marginBottom: '16px' }}>🎉</div>
      <h2 style={{ ...s.heading, textAlign: 'center', marginBottom: '8px' }}>Payment Successful!</h2>
      <p style={{ ...s.sub, textAlign: 'center' }}>
        Your slot is confirmed. Head to the parking lot!
      </p>
      {paymentId && (
        <div style={{
          background: 'rgba(74,222,128,0.08)', border: '1px solid rgba(74,222,128,0.2)',
          borderRadius: '12px', padding: '12px 16px', marginBottom: '16px',
        }}>
          <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '12px' }}>Payment ID</span>
          <p style={{ color: '#4ade80', fontWeight: '700', margin: '4px 0 0', fontSize: '13px', wordBreak: 'break-all' }}>
            {paymentId}
          </p>
        </div>
      )}
      {points > 0 && (
        <div style={{
          background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)',
          borderRadius: '12px', padding: '12px 16px', marginBottom: '24px',
        }}>
          <p style={{ color: '#fbbf24', fontWeight: '700', margin: 0 }}>
            ⭐ +{points} Loyalty Points Earned!
          </p>
        </div>
      )}
      <button onClick={() => navigate('/ticket', { state: ticketData })} style={s.btn(false)}>
        View Ticket & Navigation →
      </button>
      <button onClick={() => navigate('/')} style={{
        ...s.btn(false), marginTop: '10px',
        background: 'rgba(255,255,255,0.06)',
        boxShadow: 'none', border: '1px solid rgba(255,255,255,0.12)',
      }}>
        Back to Home
      </button>
    </div>
  );
}

/* ─────────────────────────────────── */
/* Main Pay Component                  */
/* ─────────────────────────────────── */
export default function Pay() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const navState  = location.state || {};

  const bookingId  = navState.bookingId;
  const amount     = parseFloat(navState.amount || navState.dynamic_price || 0);
  const slotId     = navState.slotId || 'A-4';
  const parkingName = navState.parkingName || 'Smart Parking';
  const discount   = parseFloat(navState.discount_applied || 0);
  const finalAmount = parseFloat(navState.finalAmount || (amount - discount));
  const ticketState = navState; // pass through to Ticket

  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [success, setSuccess]     = useState(false);
  const [paymentId, setPaymentId] = useState('');
  const [earnedPts, setEarnedPts] = useState(0);

  /* ── UPI ID state (manual UPI entry) ── */
  const [upiId, setUpiId] = useState('');

  /* ── Selected method ── */
  const [method, setMethod] = useState('razorpay');

  /* ── Razorpay checkout ── */
  const handleRazorpay = async () => {
    setError('');
    setLoading(true);

    const rzpLoaded = await loadRazorpay();
    if (!rzpLoaded) {
      setError('Could not load Razorpay. Check your internet connection.');
      setLoading(false);
      return;
    }

    try {
      // Step 1: Create order on backend
      const orderRes = await authAxios.post(`${backendUrl()}/payment/create-order`, {
        booking_id: bookingId,
        amount_paise: Math.round(finalAmount * 100),
      });

      const { order_id, key_id, mode } = orderRes.data;

      if (mode === 'mock') {
        // Dev/demo mode: simulate success
        await simulateSuccess(`mock_pay_${Date.now()}`);
        return;
      }

      // Step 2: Open Razorpay checkout
      const options = {
        key: key_id,
        amount: Math.round(finalAmount * 100),
        currency: 'INR',
        name: 'Park-N-Go',
        description: `Slot ${slotId} @ ${parkingName}`,
        order_id,
        handler: async (response) => {
          // Step 3: Verify on backend
          const verifyRes = await authAxios.post(`${backendUrl()}/payment/verify`, {
            booking_id: bookingId,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
          setPaymentId(response.razorpay_payment_id);
          setEarnedPts(verifyRes.data.points_earned || 0);
          setSuccess(true);
        },
        prefill: {
          name: navState.userName || '',
          email: navState.email || '',
        },
        theme: { color: '#6159b7' },
        modal: {
          ondismiss: () => {
            setLoading(false);
            setError('Payment cancelled.');
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
      setLoading(false);

    } catch (err) {
      setError(err?.response?.data?.message || 'Payment initiation failed. Please try again.');
      setLoading(false);
    }
  };

  /* ── Simulate success (dev / UPI fallback) ── */
  const simulateSuccess = async (mockPayId = `upi_${Date.now()}`) => {
    try {
      const res = await authAxios.post(`${backendUrl()}/confirmPayment`, {
        booking_id: bookingId,
        payment_method: method,
      });
      setPaymentId(mockPayId);
      setEarnedPts(res.data.points_earned || 0);
      setSuccess(true);
    } catch (err) {
      setError(err?.response?.data?.message || 'Payment failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handlePay = async () => {
    if (!isLoggedIn()) { navigate('/register-user'); return; }
    setLoading(true);
    if (method === 'razorpay' || method === 'card') {
      await handleRazorpay();
    } else {
      // UPI / Net Banking: use confirmPayment (demo)
      await simulateSuccess();
    }
  };

  if (success) {
    return (
      <div style={s.page}>
        <SuccessScreen
          paymentId={paymentId}
          points={earnedPts}
          navigate={navigate}
          ticketData={ticketState}
        />
      </div>
    );
  }

  return (
    <div style={s.page}>
      <div style={s.card}>
        {/* Header */}
        <h2 style={s.heading}>💳 Secure Payment</h2>
        <p style={s.sub}>Slot {slotId} · {parkingName}</p>

        {/* Amount */}
        <AmountRow amount={amount} discount={discount} final={finalAmount} />

        {/* Payment Method */}
        <label style={s.label}>PAYMENT METHOD</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '22px' }}>
          {[
            { id: 'razorpay', label: '🏦 Razorpay', desc: 'Cards, UPI, Net Banking' },
            { id: 'upi',      label: '📱 Direct UPI', desc: 'Any UPI app' },
          ].map(m => (
            <label key={m.id} onClick={() => setMethod(m.id)} style={{
              display: 'flex', flexDirection: 'column', gap: '2px',
              padding: '14px', borderRadius: '14px', cursor: 'pointer',
              border: method === m.id ? '2px solid #8b7cf8' : '1.5px solid rgba(255,255,255,0.10)',
              background: method === m.id ? 'rgba(97,89,183,0.18)' : 'rgba(255,255,255,0.04)',
              transition: 'all 0.2s',
            }}>
              <span style={{ color: 'white', fontWeight: '700', fontSize: '14px' }}>{m.label}</span>
              <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px' }}>{m.desc}</span>
            </label>
          ))}
        </div>

        {/* UPI entry */}
        {method === 'upi' && (
          <>
            <label style={s.label}>UPI ID</label>
            <input
              type="text" placeholder="yourname@upi" value={upiId}
              onChange={e => setUpiId(e.target.value)}
              style={s.input}
              onFocus={e => e.target.style.borderColor = 'rgba(97,89,183,0.8)'}
              onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.10)'}
            />
          </>
        )}

        {/* Security badge */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: '8px',
          padding: '10px 14px', borderRadius: '10px',
          background: 'rgba(74,222,128,0.06)', marginBottom: '20px',
        }}>
          <span style={{ fontSize: '18px' }}>🔒</span>
          <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '12px' }}>
            256-bit SSL encrypted · PCI DSS compliant · Razorpay secured
          </span>
        </div>

        {/* Error */}
        {error && (
          <div style={{
            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
            borderRadius: '10px', padding: '12px 16px', marginBottom: '16px',
            color: '#f87171', fontSize: '13px', fontWeight: '600',
          }}>
            ⚠️ {error}
          </div>
        )}

        {/* Pay button */}
        <button onClick={handlePay} disabled={loading} style={s.btn(loading)}>
          {loading
            ? '⏳ Processing…'
            : `Pay ₹${finalAmount.toFixed(2)} ${method === 'razorpay' ? 'via Razorpay' : 'via UPI'}`}
        </button>

        <p style={{ textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: '11px', marginTop: '16px' }}>
          By paying, you agree to our Terms & Privacy Policy.
        </p>
      </div>
    </div>
  );
}
