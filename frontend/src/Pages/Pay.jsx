import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const PAYMENT_METHODS = [
  { id: 'card', label: 'Credit Card', icon: '💳' },
  { id: 'netbanking', label: 'Net Banking', icon: '🏦' },
  { id: 'upi', label: 'UPI', icon: '📱' },
  { id: 'debit', label: 'Debit Card', icon: '🏧' },
];

const BANKS = ['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Bank', 'Punjab National Bank', 'Bank of Baroda', 'Canara Bank'];

const inputStyle = {
  width: "100%", padding: "13px 16px", boxSizing: "border-box",
  background: "rgba(255,255,255,0.06)",
  border: "1.5px solid rgba(255,255,255,0.12)",
  borderRadius: "12px", fontSize: "14px", color: "white",
  outline: "none", fontFamily: "'Inter','Karla',sans-serif",
  marginBottom: "14px", colorScheme: "dark",
  transition: "border-color 0.2s"
};

const labelStyle = {
  display: "block", fontSize: "11px", fontWeight: "700",
  color: "rgba(255,255,255,0.5)", marginBottom: "6px", letterSpacing: "0.5px"
};

const CardForm = ({ amount }) => (
  <div>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(97,89,183,0.15)", borderRadius: "12px", padding: "14px 16px", marginBottom: "20px", border: "1px solid rgba(97,89,183,0.25)" }}>
      <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "13px", fontWeight: "700" }}>Total Amount</span>
      <span style={{ color: "white", fontSize: "22px", fontWeight: "900" }}>₹{amount || "—"}</span>
    </div>
    <label style={labelStyle}>CARDHOLDER NAME</label>
    <input type="text" placeholder="Name on card" style={inputStyle} onFocus={e => e.target.style.borderColor="rgba(97,89,183,0.8)"} onBlur={e => e.target.style.borderColor="rgba(255,255,255,0.12)"} />
    <label style={labelStyle}>CARD NUMBER</label>
    <input type="text" placeholder="0000  0000  0000  0000" maxLength="19" style={inputStyle} onFocus={e => e.target.style.borderColor="rgba(97,89,183,0.8)"} onBlur={e => e.target.style.borderColor="rgba(255,255,255,0.12)"} />
    <div style={{ display: "flex", gap: "12px" }}>
      <div style={{ flex: 1 }}>
        <label style={labelStyle}>EXPIRY</label>
        <input type="text" placeholder="MM / YY" maxLength="5" style={inputStyle} onFocus={e => e.target.style.borderColor="rgba(97,89,183,0.8)"} onBlur={e => e.target.style.borderColor="rgba(255,255,255,0.12)"} />
      </div>
      <div style={{ flex: 1 }}>
        <label style={labelStyle}>CVV</label>
        <input type="password" placeholder="•••" maxLength="3" style={inputStyle} onFocus={e => e.target.style.borderColor="rgba(97,89,183,0.8)"} onBlur={e => e.target.style.borderColor="rgba(255,255,255,0.12)"} />
      </div>
    </div>
  </div>
);

const NetBankingForm = ({ amount }) => (
  <div>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(97,89,183,0.15)", borderRadius: "12px", padding: "14px 16px", marginBottom: "20px", border: "1px solid rgba(97,89,183,0.25)" }}>
      <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "13px", fontWeight: "700" }}>Total Amount</span>
      <span style={{ color: "white", fontSize: "22px", fontWeight: "900" }}>₹{amount || "—"}</span>
    </div>
    <label style={labelStyle}>SELECT YOUR BANK</label>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "14px" }}>
      {BANKS.map(bank => (
        <label key={bank} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 12px", background: "rgba(255,255,255,0.04)", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.08)", cursor: "pointer", fontSize: "12px", color: "rgba(255,255,255,0.7)", fontWeight: "600" }}>
          <input type="radio" name="bank" style={{ accentColor: "#8b7cf8" }} />
          {bank}
        </label>
      ))}
    </div>
  </div>
);

const UPIForm = ({ amount }) => (
  <div>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(97,89,183,0.15)", borderRadius: "12px", padding: "14px 16px", marginBottom: "20px", border: "1px solid rgba(97,89,183,0.25)" }}>
      <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "13px", fontWeight: "700" }}>Total Amount</span>
      <span style={{ color: "white", fontSize: "22px", fontWeight: "900" }}>₹{amount || "—"}</span>
    </div>
    <label style={labelStyle}>UPI ID</label>
    <input type="text" placeholder="yourname@upi" style={inputStyle} onFocus={e => e.target.style.borderColor="rgba(97,89,183,0.8)"} onBlur={e => e.target.style.borderColor="rgba(255,255,255,0.12)"} />
    <div style={{ display: "flex", gap: "10px", marginBottom: "14px", flexWrap: "wrap" }}>
      {["GPay", "PhonePe", "Paytm", "BHIM"].map(app => (
        <div key={app} style={{ padding: "8px 16px", background: "rgba(255,255,255,0.06)", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.7)", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}>{app}</div>
      ))}
    </div>
  </div>
);

const PaymentGateway = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const amount = location.state?.carPrice;
  const [activeMethod, setActiveMethod] = useState('card');
  const [success, setSuccess] = useState(false);

  const handlePay = () => {
    setSuccess(true);
    setTimeout(() => navigate('/'), 3000);
  };

  if (success) return (
    <div style={{
      minHeight: "100vh", background: "linear-gradient(135deg, #0f0e17 0%, #1a1033 50%, #0f0e17 100%)",
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      fontFamily: "'Inter','Karla',sans-serif", gap: "20px", textAlign: "center", padding: "24px"
    }}>
      <div style={{ fontSize: "80px", animation: "pulse 1s ease infinite" }}>✅</div>
      <h1 style={{ color: "white", fontSize: "28px", fontWeight: "900", margin: 0 }}>Payment Successful!</h1>
      <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "15px" }}>Your parking slot has been confirmed.</p>
      <div style={{ color: "rgba(255,255,255,0.3)", fontSize: "13px" }}>Redirecting to home...</div>
      <style>{`@keyframes pulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.1)} }`}</style>
    </div>
  );

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0f0e17 0%, #1a1033 50%, #0f0e17 100%)",
      fontFamily: "'Inter','Karla',sans-serif",
      position: "relative", overflow: "hidden"
    }}>
      <div style={{ position: "absolute", top: "-100px", right: "-100px", width: "350px", height: "350px", borderRadius: "50%", background: "radial-gradient(circle, rgba(97,89,183,0.3) 0%, transparent 70%)", pointerEvents: "none" }} />

      {/* Header */}
      <header style={{ display: "flex", alignItems: "center", gap: "12px", padding: "20px 24px" }}>
        <button onClick={() => navigate(-1)} style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "10px", padding: "8px 14px", cursor: "pointer", color: "rgba(255,255,255,0.7)", fontSize: "16px" }}>←</button>
        <div>
          <h1 style={{ margin: 0, fontSize: "20px", fontWeight: "800", color: "white", letterSpacing: "-0.5px" }}>Payment</h1>
          <p style={{ margin: 0, fontSize: "13px", color: "rgba(255,255,255,0.4)" }}>Secure checkout</p>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "6px", background: "rgba(34,197,94,0.15)", borderRadius: "10px", padding: "6px 12px", border: "1px solid rgba(34,197,94,0.25)" }}>
          <span style={{ fontSize: "10px", color: "#4ade80", fontWeight: "700" }}>🔒 SECURE</span>
        </div>
      </header>

      <main style={{ padding: "0 20px 40px", display: "flex", flexDirection: "column", alignItems: "center", gap: "16px" }}>
        {/* Payment Method Tabs */}
        <div style={{
          width: "100%", maxWidth: "480px",
          background: "rgba(255,255,255,0.03)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: "20px", padding: "8px",
          display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "4px"
        }}>
          {PAYMENT_METHODS.map(m => (
            <button
              key={m.id}
              onClick={() => setActiveMethod(m.id)}
              style={{
                padding: "10px 4px",
                background: activeMethod === m.id ? "linear-gradient(135deg, #CB8CC5, #6159B7)" : "transparent",
                border: "none", borderRadius: "14px", cursor: "pointer",
                color: activeMethod === m.id ? "white" : "rgba(255,255,255,0.45)",
                fontSize: "11px", fontWeight: "700", transition: "all 0.2s",
                display: "flex", flexDirection: "column", alignItems: "center", gap: "4px",
                boxShadow: activeMethod === m.id ? "0 4px 14px rgba(97,89,183,0.4)" : "none"
              }}
            >
              <span style={{ fontSize: "20px" }}>{m.icon}</span>
              {m.label.split(' ')[0]}
            </button>
          ))}
        </div>

        {/* Form */}
        <div style={{
          width: "100%", maxWidth: "480px",
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: "24px", padding: "28px 24px",
          backdropFilter: "blur(16px)"
        }}>
          {activeMethod === 'card' && <CardForm amount={amount} />}
          {activeMethod === 'netbanking' && <NetBankingForm amount={amount} />}
          {activeMethod === 'upi' && <UPIForm amount={amount} />}
          {activeMethod === 'debit' && <CardForm amount={amount} />}

          <button
            onClick={handlePay}
            style={{
              width: "100%", padding: "16px",
              background: "linear-gradient(135deg, #22c55e, #16a34a)",
              color: "white", border: "none", borderRadius: "14px",
              fontSize: "17px", fontWeight: "800", cursor: "pointer",
              boxShadow: "0 8px 28px rgba(34,197,94,0.4)",
              letterSpacing: "-0.3px", marginTop: "4px"
            }}
            onMouseEnter={e => e.currentTarget.style.transform = "translateY(-2px)"}
            onMouseLeave={e => e.currentTarget.style.transform = "translateY(0)"}
          >
            💳 Pay {amount ? `₹${amount}` : "Now"}
          </button>

          <p style={{ textAlign: "center", marginTop: "14px", fontSize: "12px", color: "rgba(255,255,255,0.25)" }}>
            🔒 Your payment is encrypted and secure
          </p>
        </div>

        <button onClick={() => navigate('/')} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.35)", fontSize: "13px", cursor: "pointer", fontWeight: "600" }}>
          ← Back to Home
        </button>
      </main>
    </div>
  );
};

export default PaymentGateway;
