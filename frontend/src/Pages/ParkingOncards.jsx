import React, { useState, useEffect, useCallback } from "react";
import Search from "./Search";
import { useNavigate, useLocation, Link } from "react-router-dom";
import axios from "axios";
import NotificationBell from "../Components/NotificationBell";
import { authAxios, backendUrl, getAccessToken } from "../assets/scripts/utils";

/* ── Tiny Demand Forecast Bar ─────────────────────────────────────────────── */
const MiniDemandBar = ({ forecast }) => {
  if (!forecast || forecast.length === 0) return null;
  const now = forecast[0];
  const pct = now.predicted_occupancy_pct;
  const color = now.demand_color;
  return (
    <div style={{
      background: "rgba(255,255,255,0.12)", borderRadius: "12px",
      padding: "10px 14px", marginTop: "12px",
      border: "1px solid rgba(255,255,255,0.2)",
      backdropFilter: "blur(8px)",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
        <span style={{ fontSize: "11px", fontWeight: "700", color: "rgba(255,255,255,0.8)", textTransform: "uppercase", letterSpacing: "0.5px" }}>
          📡 Area Demand
        </span>
        <span style={{ fontSize: "12px", fontWeight: "800", color }}>
          {now.demand_level} · {pct}%
        </span>
      </div>
      <div style={{ height: "6px", borderRadius: "3px", background: "rgba(255,255,255,0.15)", overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: "3px", transition: "width 0.6s ease" }} />
      </div>
    </div>
  );
};

/* ── AI Recommendation Strip ──────────────────────────────────────────────── */
const RecommendationStrip = ({ navigate }) => {
  const [recs, setRecs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getAccessToken()) { setLoading(false); return; }
    authAxios.get(`${backendUrl()}/ai/recommend?top_n=5`)
      .then(res => { setRecs(res.data.recommendations || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return (
    <div style={{ padding: "16px 0 4px" }}>
      <div style={{ height: "100px", borderRadius: "16px", background: "rgba(97,89,183,0.08)", animation: "pulse 1.5s infinite" }} />
    </div>
  );
  if (recs.length === 0) return null;

  return (
    <div style={{ padding: "20px 0 4px" }}>
      {/* Section header */}
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
        <div style={{
          background: "linear-gradient(135deg,#CB8CC5,#6159B7)",
          borderRadius: "8px", width: "28px", height: "28px",
          display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px",
        }}>✨</div>
        <div>
          <div style={{ fontSize: "14px", fontWeight: "800", color: "#1a1033" }}>Recommended for You</div>
          <div style={{ fontSize: "11px", color: "#6b7280", marginTop: "1px" }}>AI-powered · Based on your history</div>
        </div>
      </div>

      {/* Horizontal scroll cards */}
      <div style={{ display: "flex", gap: "10px", overflowX: "auto", paddingBottom: "4px", scrollbarWidth: "none" }}>
        {recs.map((rec, i) => (
          <div
            key={i}
            onClick={() => navigate("/book-form", { state: { parking_id: rec.parking_id } })}
            style={{
              flexShrink: 0, width: "160px",
              background: "white", borderRadius: "16px",
              border: "1px solid rgba(97,89,183,0.15)",
              padding: "14px", cursor: "pointer",
              boxShadow: "0 2px 12px rgba(97,89,183,0.08)",
              transition: "transform 0.15s, box-shadow 0.15s",
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 8px 24px rgba(97,89,183,0.18)"; }}
            onMouseLeave={e => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "0 2px 12px rgba(97,89,183,0.08)"; }}
          >
            <div style={{
              width: "36px", height: "36px", borderRadius: "10px",
              background: "linear-gradient(135deg,rgba(203,140,197,0.2),rgba(97,89,183,0.15))",
              border: "1px solid rgba(97,89,183,0.2)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "18px", marginBottom: "10px",
            }}>🅿️</div>
            <div style={{ fontSize: "13px", fontWeight: "700", color: "#1a1033", marginBottom: "4px", lineHeight: 1.2 }}>
              {rec.parking_name || `Parking #${rec.parking_id}`}
            </div>
            <div style={{ fontSize: "10px", color: "#6b7280", marginBottom: "8px" }}>
              {rec.reason || "Recommended"}
            </div>
            <div style={{
              fontSize: "10px", fontWeight: "700", color: "#6159B7",
              background: "rgba(97,89,183,0.08)", borderRadius: "6px",
              padding: "3px 7px", display: "inline-block",
            }}>
              Score: {(rec.predicted_score * 100).toFixed(0)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ── Quick Stats Bar ──────────────────────────────────────────────────────── */
const QuickStats = ({ forecast }) => {
  const best = forecast?.find(f => f.demand_level === "Very Low" || f.demand_level === "Low");
  return (
    <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
      {[
        { icon: "🤖", label: "AI Pricing", value: "Active" },
        { icon: "📍", label: "Slots", value: "Live" },
        { icon: "⚡", label: best ? `Best: ${best.datetime_str}` : "Optimal", value: "Times" },
      ].map((s, i) => (
        <div key={i} style={{
          flex: 1, background: "rgba(255,255,255,0.12)", borderRadius: "12px",
          padding: "8px 10px", textAlign: "center",
          border: "1px solid rgba(255,255,255,0.18)", backdropFilter: "blur(6px)",
        }}>
          <div style={{ fontSize: "16px", marginBottom: "2px" }}>{s.icon}</div>
          <div style={{ fontSize: "9px", color: "rgba(255,255,255,0.7)", fontWeight: "700", textTransform: "uppercase" }}>{s.label}</div>
          <div style={{ fontSize: "10px", color: "white", fontWeight: "800" }}>{s.value}</div>
        </div>
      ))}
    </div>
  );
};

/* ── Main Page ────────────────────────────────────────────────────────────── */
const ParkingOnCards = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const { lat: initialLat, lng: initialLng } = location.state || { lat: 21.1764, lng: 79.0607 };
  const [lat, setLat]         = useState(initialLat || 21.1764);
  const [lng, setLng]         = useState(initialLng || 79.0607);
  const [address, setAddress] = useState("Katol Road, Gittikhadan, Nagpur");
  const [cityUser, setcityUser] = useState("Nagpur");
  const [stateUser, setstateUser] = useState("Maharashtra");
  const [forecast, setForecast] = useState([]);

  const fetchAddress = useCallback(async (latitude, longitude) => {
    try {
      const res = await axios.get(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
      const a = res.data.address;
      const area = a.neighbourhood || a.suburb || a.county || a.district || "";
      const city = a.city || a.town || a.village || a.state_district || "";
      setAddress([area, city, a.postcode].filter(Boolean).join(", "));
    } catch {}
  }, []);

  const fetchUserAddress = useCallback(async (latitude, longitude) => {
    try {
      const res = await axios.get(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
      const a = res.data.address;
      setcityUser(a.city || a.town || a.city_district || a.county || "");
      setstateUser(a.state || "");
    } catch {}
  }, []);

  // Fetch AI demand forecast for the area
  const fetchForecast = useCallback(async () => {
    try {
      const res = await axios.get(`${backendUrl()}/ai/demand-forecast?parking_id=1&total_slots=100&hours_ahead=6`);
      setForecast(res.data.forecast || []);
    } catch {}
  }, []);

  useEffect(() => {
    fetchUserAddress(lat, lng);
    fetchAddress(lat, lng);
    fetchForecast();
  }, [lat, lng]);

  const isLoggedIn = !!getAccessToken();

  return (
    <div style={{ minHeight: "100vh", background: "#f8f7ff", fontFamily: "'Karla','Inter',sans-serif", overflowX: "hidden" }}>

      {/* ── Hero Header ──────────────────────────────────────── */}
      <div style={{
        background: "linear-gradient(163deg, rgba(203,140,197,1) 0%, rgba(97,89,183,1) 65%)",
        padding: "24px 18px 28px",
        borderBottomLeftRadius: "32px",
        borderBottomRightRadius: "32px",
        boxShadow: "0 8px 32px rgba(97,89,183,0.28)",
        position: "relative", overflow: "hidden",
      }}>
        {/* Decorative circles */}
        <div style={{ position: "absolute", top: "-40px", right: "-40px", width: "180px", height: "180px", borderRadius: "50%", background: "rgba(255,255,255,0.08)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", bottom: "-30px", left: "-20px", width: "120px", height: "120px", borderRadius: "50%", background: "rgba(255,255,255,0.06)", pointerEvents: "none" }} />

        {/* Top bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", position: "relative" }}>
          <button
            onClick={() => navigate("/maps")}
            style={{ background: "rgba(255,255,255,0.18)", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,0.3)", color: "white", borderRadius: "12px", padding: "8px 14px", fontSize: "13px", fontWeight: "700", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}
          >
            ← Change
          </button>

          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            {isLoggedIn && <NotificationBell />}
            <Link
              to="/parkings-maps" state={{ lat, lng }}
              style={{ background: "rgba(255,255,255,0.18)", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,0.3)", color: "white", borderRadius: "12px", padding: "8px 14px", fontSize: "13px", fontWeight: "700", textDecoration: "none" }}
            >
              🗺️ Map
            </Link>
            <Link
              to="/loyalty"
              style={{ background: "rgba(255,255,255,0.18)", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,0.3)", color: "white", borderRadius: "12px", padding: "8px 14px", fontSize: "13px", fontWeight: "700", textDecoration: "none" }}
            >
              ⭐ Points
            </Link>
          </div>
        </div>

        {/* Title */}
        <div style={{ position: "relative", textAlign: "center" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: "rgba(255,255,255,0.15)", backdropFilter: "blur(8px)", borderRadius: "20px", padding: "5px 14px", marginBottom: "8px", border: "1px solid rgba(255,255,255,0.25)" }}>
            <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#4ade80", boxShadow: "0 0 8px #4ade80", display: "inline-block" }} />
            <span style={{ color: "white", fontSize: "11px", fontWeight: "700", letterSpacing: "0.5px" }}>LIVE AVAILABILITY</span>
          </div>

          <h1 style={{ color: "white", fontSize: "24px", fontWeight: "800", margin: "0 0 4px", letterSpacing: "-0.5px", lineHeight: 1.2 }}>
            Parkings Near You
          </h1>

          {address && (
            <p style={{ color: "rgba(255,255,255,0.85)", fontSize: "13px", margin: "0 0 0", display: "flex", alignItems: "center", justifyContent: "center", gap: "5px" }}>
              <span>📍</span> {address}
            </p>
          )}

          {/* AI Demand mini bar */}
          <MiniDemandBar forecast={forecast} />

          {/* Quick stats */}
          <QuickStats forecast={forecast} />
        </div>
      </div>

      {/* ── AI Recommendation Strip + Search + Cards ──────── */}
      <div style={{ padding: "0 14px 80px" }}>
        <RecommendationStrip navigate={navigate} />
        <Search lat={lat} lng={lng} cityUser={cityUser} stateUser={stateUser} />
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.4; }
        }
        ::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  );
};

export default ParkingOnCards;
