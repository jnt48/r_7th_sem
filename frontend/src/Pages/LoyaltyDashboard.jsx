import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { authAxios, backendUrl } from "../assets/scripts/utils";
import axios from "axios";

/* ─── Tier config ────────────────────────────────────────────────────────── */
const TIERS = [
  { name: "Bronze",   min: 0,    max: 999,   color: "#cd7f32", icon: "🥉", gradient: "from-amber-900 to-amber-700" },
  { name: "Silver",   min: 1000, max: 4999,  color: "#c0c0c0", icon: "🥈", gradient: "from-slate-400 to-slate-300" },
  { name: "Gold",     min: 5000, max: 14999, color: "#ffd700", icon: "🥇", gradient: "from-yellow-500 to-yellow-300" },
  { name: "Platinum", min: 15000,max: Infinity, color: "#e5e4e2", icon: "💎", gradient: "" },
];

function getTier(lifePoints) {
  return TIERS.find((t) => lifePoints >= t.min && lifePoints <= t.max) || TIERS[0];
}

function nextTier(lifePoints) {
  const idx = TIERS.findIndex((t) => lifePoints >= t.min && lifePoints <= t.max);
  return idx < TIERS.length - 1 ? TIERS[idx + 1] : null;
}

/* ─── Transaction Row ────────────────────────────────────────────────────── */
const TxRow = ({ tx }) => {
  const isEarn = tx.transaction_type === 'earn' || tx.transaction_type === 'bonus';
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: "14px",
      padding: "14px 20px",
      borderBottom: "1px solid rgba(255,255,255,0.05)",
    }}>
      <div style={{
        width: "38px", height: "38px", borderRadius: "12px", flexShrink: 0,
        background: isEarn ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
        border: `1px solid ${isEarn ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "17px",
      }}>
        {isEarn ? "⬆️" : "⬇️"}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: "14px", fontWeight: "600", color: "white" }}>{tx.description || tx.transaction_type}</div>
        <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.35)", marginTop: "2px" }}>
          {tx.created_at ? new Date(tx.created_at).toLocaleString() : "—"}
        </div>
      </div>
      <div style={{
        fontSize: "16px", fontWeight: "900",
        color: isEarn ? "#4ade80" : "#f87171",
      }}>
        {isEarn ? "+" : "-"}{tx.points} pts
      </div>
    </div>
  );
};

/* ─── Main Component ─────────────────────────────────────────────────────── */
const LoyaltyDashboard = () => {
  const navigate = useNavigate();
  const [loyalty, setLoyalty]   = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);

  useEffect(() => {
    authAxios.get(`${backendUrl()}/loyalty`)
      .then((res) => { setLoyalty(res.data); setLoading(false); })
      .catch((err) => {
        setError(err.response?.data?.message || "Could not load loyalty data.");
        setLoading(false);
      });
  }, []);

  if (loading) return (
    <div style={{ minHeight: "100vh", background: "#0a0a14", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontFamily: "Inter,sans-serif" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: "48px", marginBottom: "16px" }}>⭐</div>
        <p style={{ color: "rgba(255,255,255,0.4)" }}>Loading loyalty data…</p>
      </div>
    </div>
  );

  const points   = loyalty?.points        ?? 0;
  const lifetime = loyalty?.lifetime_points ?? 0;
  const tier     = getTier(lifetime);
  const next     = nextTier(lifetime);
  const progress = next ? Math.min(((lifetime - tier.min) / (next.min - tier.min)) * 100, 100) : 100;
  const rupeeVal = Math.floor(points * 0.1);
  const transactions = loyalty?.transactions || [];

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0a0a14 0%, #12102a 50%, #0a0a14 100%)",
      fontFamily: "'Inter','Karla',sans-serif", color: "white",
    }}>
      {/* Glow effects */}
      <div style={{ position: "fixed", top: "-100px", right: "-100px", width: "400px", height: "400px", borderRadius: "50%", background: `radial-gradient(circle, ${tier.color}22 0%, transparent 70%)`, pointerEvents: "none" }} />

      {/* Header */}
      <header style={{ display: "flex", alignItems: "center", gap: "12px", padding: "20px 28px", borderBottom: "1px solid rgba(255,255,255,0.07)", position: "sticky", top: 0, zIndex: 50, background: "rgba(10,10,20,0.85)", backdropFilter: "blur(12px)" }}>
        <button onClick={() => navigate(-1)} style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "10px", padding: "8px 14px", cursor: "pointer", color: "rgba(255,255,255,0.7)", fontSize: "16px" }}>←</button>
        <div>
          <h1 style={{ margin: 0, fontSize: "20px", fontWeight: "900" }}>Loyalty Rewards</h1>
          <p style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.4)" }}>Your points, tier & history</p>
        </div>
      </header>

      <div style={{ padding: "32px 28px", maxWidth: "700px", margin: "0 auto" }}>

        {error && (
          <div style={{ background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "14px", padding: "16px", marginBottom: "24px", color: "#fca5a5", fontSize: "14px" }}>{error}</div>
        )}

        {/* Hero Points Card */}
        <div style={{
          borderRadius: "24px",
          background: `linear-gradient(135deg, ${tier.color}22 0%, rgba(97,89,183,0.25) 100%)`,
          border: `1px solid ${tier.color}44`,
          padding: "32px 28px", marginBottom: "20px",
          position: "relative", overflow: "hidden",
        }}>
          <div style={{ position: "absolute", top: "-30px", right: "-30px", fontSize: "120px", opacity: 0.07 }}>{tier.icon}</div>
          <div style={{ fontSize: "12px", fontWeight: "700", color: "rgba(255,255,255,0.5)", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "8px" }}>Available Balance</div>
          <div style={{ fontSize: "52px", fontWeight: "900", letterSpacing: "-2px", lineHeight: 1 }}>
            {points.toLocaleString()} <span style={{ fontSize: "22px", fontWeight: "600", color: "rgba(255,255,255,0.5)" }}>pts</span>
          </div>
          <div style={{ fontSize: "14px", color: "rgba(255,255,255,0.45)", marginTop: "8px" }}>≈ ₹{rupeeVal} discount on next booking</div>

          {/* Tier badge */}
          <div style={{
            display: "inline-flex", alignItems: "center", gap: "8px",
            background: `${tier.color}22`, border: `1.5px solid ${tier.color}88`,
            borderRadius: "40px", padding: "8px 18px", marginTop: "20px",
          }}>
            <span style={{ fontSize: "20px" }}>{tier.icon}</span>
            <span style={{ fontWeight: "800", fontSize: "15px", color: tier.color }}>{tier.name} Member</span>
          </div>
        </div>

        {/* Stats Row */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px", marginBottom: "20px" }}>
          {[
            { label: "Lifetime Points", value: lifetime.toLocaleString(), icon: "🏆" },
            { label: "₹ Value Earned", value: `₹${Math.floor(lifetime * 0.1)}`, icon: "💰" },
            { label: "Transactions", value: transactions.length, icon: "📋" },
          ].map((s) => (
            <div key={s.label} style={{
              background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "16px", padding: "18px 16px", textAlign: "center",
            }}>
              <div style={{ fontSize: "22px", marginBottom: "6px" }}>{s.icon}</div>
              <div style={{ fontSize: "20px", fontWeight: "900" }}>{s.value}</div>
              <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.4)", marginTop: "4px" }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Progress to next tier */}
        {next && (
          <div style={{
            background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "16px", padding: "20px", marginBottom: "20px",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
              <span style={{ fontSize: "13px", fontWeight: "700" }}>Progress to {next.icon} {next.name}</span>
              <span style={{ fontSize: "13px", color: "rgba(255,255,255,0.5)" }}>{(next.min - lifetime).toLocaleString()} pts to go</span>
            </div>
            <div style={{ height: "8px", borderRadius: "4px", background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
              <div style={{
                width: `${progress}%`, height: "100%", borderRadius: "4px",
                background: `linear-gradient(90deg, ${tier.color}, ${next.color})`,
                transition: "width 0.6s ease",
              }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "6px" }}>
              <span style={{ fontSize: "11px", color: tier.color }}>{tier.icon} {tier.name}: {tier.min.toLocaleString()}</span>
              <span style={{ fontSize: "11px", color: next.color }}>{next.icon} {next.name}: {next.min.toLocaleString()}</span>
            </div>
          </div>
        )}

        {/* How to earn */}
        <div style={{
          background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: "16px", padding: "20px", marginBottom: "20px",
        }}>
          <div style={{ fontSize: "14px", fontWeight: "700", marginBottom: "14px", color: "rgba(255,255,255,0.7)" }}>How to Earn Points</div>
          {[
            { icon: "🅿️", label: "Every booking", bonus: "1 pt / ₹1 paid" },
            { icon: "🤖", label: "Smart parking slot", bonus: "+50% bonus" },
            { icon: "🔄", label: "Returning customer", bonus: "+20% bonus" },
            { icon: "🎁", label: "Sign-up welcome", bonus: "100 free pts" },
          ].map((row) => (
            <div key={row.label} style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "10px" }}>
              <span style={{ fontSize: "20px" }}>{row.icon}</span>
              <span style={{ flex: 1, fontSize: "13px", color: "rgba(255,255,255,0.65)" }}>{row.label}</span>
              <span style={{ fontSize: "12px", fontWeight: "700", color: "#a78bfa" }}>{row.bonus}</span>
            </div>
          ))}
        </div>

        {/* Transaction History */}
        <div style={{
          background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: "16px", overflow: "hidden",
        }}>
          <div style={{ padding: "18px 20px", borderBottom: "1px solid rgba(255,255,255,0.07)", fontWeight: "700", fontSize: "14px", color: "rgba(255,255,255,0.6)" }}>
            Transaction History
          </div>
          {transactions.length === 0 ? (
            <div style={{ padding: "40px", textAlign: "center", color: "rgba(255,255,255,0.3)", fontSize: "14px" }}>
              <div style={{ fontSize: "36px", marginBottom: "12px" }}>📭</div>
              No transactions yet. Make your first booking!
            </div>
          ) : (
            transactions.map((tx, i) => <TxRow key={i} tx={tx} />)
          )}
        </div>
      </div>
    </div>
  );
};

export default LoyaltyDashboard;
