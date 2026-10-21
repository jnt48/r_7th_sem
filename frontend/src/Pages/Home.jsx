import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import logo from "../assets/logo.png";
import car from "../assets/CarTest.gif";
import NotificationBell from "../Components/NotificationBell";
import { getAccessToken } from "../assets/scripts/utils";

const LandingPage = () => {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0f0e17 0%, #1a1033 50%, #0f0e17 100%)",
      display: "flex",
      flexDirection: "column",
      fontFamily: "'Inter', 'Karla', sans-serif",
      position: "relative",
      overflow: "hidden",
    }}>
      {/* Background glow orbs */}
      <div style={{
        position: "absolute", top: "-120px", right: "-120px",
        width: "400px", height: "400px", borderRadius: "50%",
        background: "radial-gradient(circle, rgba(97,89,183,0.35) 0%, transparent 70%)",
        pointerEvents: "none"
      }} />
      <div style={{
        position: "absolute", bottom: "-80px", left: "-80px",
        width: "300px", height: "300px", borderRadius: "50%",
        background: "radial-gradient(circle, rgba(203,140,197,0.25) 0%, transparent 70%)",
        pointerEvents: "none"
      }} />
      <div style={{
        position: "absolute", top: "40%", left: "30%",
        width: "200px", height: "200px", borderRadius: "50%",
        background: "radial-gradient(circle, rgba(97,89,183,0.12) 0%, transparent 70%)",
        pointerEvents: "none"
      }} />

      {/* Header */}
      <header style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "20px 24px", position: "relative", zIndex: 10,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{
            width: "42px", height: "42px", borderRadius: "12px",
            background: "linear-gradient(135deg, rgba(203,140,197,0.3), rgba(97,89,183,0.3))",
            border: "1px solid rgba(255,255,255,0.15)",
            display: "flex", alignItems: "center", justifyContent: "center",
            backdropFilter: "blur(8px)"
          }}>
            <img src={logo} alt="Logo" style={{ width: "28px", height: "28px", objectFit: "contain" }} />
          </div>
          <span style={{
            fontSize: "20px", fontWeight: "800", color: "white",
            letterSpacing: "-0.5px"
          }}>Park-N-Go</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", position: "relative" }}>
          {getAccessToken() && <NotificationBell />}
          <button
            onClick={() => setMenuOpen(p => !p)}
            style={{
              background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: "10px", padding: "8px 14px", cursor: "pointer",
              color: "rgba(255,255,255,0.8)", fontSize: "13px", fontWeight: "600",
              backdropFilter: "blur(8px)", transition: "all 0.2s"
            }}
          >☰ Menu</button>
          {menuOpen && (
            <div style={{
              position: "absolute", top: "44px", right: 0, minWidth: "190px",
              background: "rgba(20,18,40,0.95)", backdropFilter: "blur(16px)",
              border: "1px solid rgba(255,255,255,0.1)", borderRadius: "14px",
              padding: "6px", boxShadow: "0 16px 48px rgba(0,0,0,0.4)", zIndex: 100
            }}>
              {[
                { label: "🗺️ Find Parking", path: "/maps" },
                { label: "🅿️ Live Cards", path: "/parkings-cards" },
                { label: "📊 AI Demand Forecast", path: "/forecast" },
                { label: "⭐ Loyalty Points", path: "/loyalty" },
                { label: "🔐 Admin Controls", path: "/admin/login" },
              ].map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => { setMenuOpen(false); navigate(item.path); }}
                  style={{
                    width: "100%", padding: "9px 12px", textAlign: "left",
                    background: "none", border: "none", color: "rgba(255,255,255,0.85)",
                    fontSize: "12px", fontWeight: "600", cursor: "pointer", borderRadius: "8px",
                    transition: "background 0.15s", display: "flex", alignItems: "center", gap: "8px"
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = "rgba(97,89,183,0.3)"}
                  onMouseLeave={e => e.currentTarget.style.background = "none"}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Hero Content */}
      <main style={{
        flex: 1, display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        padding: "20px 24px 40px", position: "relative", zIndex: 5, textAlign: "center"
      }}>
        {/* Badge */}
        <div style={{
          display: "inline-flex", alignItems: "center", gap: "8px",
          background: "rgba(97,89,183,0.2)", border: "1px solid rgba(97,89,183,0.4)",
          borderRadius: "20px", padding: "6px 16px", marginBottom: "28px",
          backdropFilter: "blur(8px)"
        }}>
          <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#4ade80", display: "inline-block", boxShadow: "0 0 8px #4ade80" }} />
          <span style={{ color: "rgba(255,255,255,0.85)", fontSize: "12px", fontWeight: "700", letterSpacing: "1px" }}>SMART PARKING SYSTEM</span>
        </div>

        {/* Title */}
        <h1 style={{
          fontSize: "clamp(38px, 8vw, 64px)", fontWeight: "900",
          color: "white", margin: "0 0 16px", lineHeight: "1.1",
          letterSpacing: "-2px"
        }}>
          Park Smarter,<br />
          <span style={{
            background: "linear-gradient(135deg, #CB8CC5, #8b7cf8)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
            backgroundClip: "text"
          }}>Not Harder.</span>
        </h1>

        <p style={{
          fontSize: "16px", color: "rgba(255,255,255,0.55)", marginBottom: "40px",
          maxWidth: "320px", lineHeight: "1.6", fontWeight: "500"
        }}>
          Discover nearby parkings, check live availability, and book your spot in seconds.
        </p>

        {/* Car GIF */}
        <div style={{
          width: "min(260px, 60vw)", marginBottom: "40px",
          filter: "drop-shadow(0 0 40px rgba(97,89,183,0.5))"
        }}>
          <img src={car} alt="Car" style={{ width: "100%", borderRadius: "20px" }} />
        </div>

        {/* CTA Button */}
        <button
          onClick={() => navigate("/asa")}
          style={{
            padding: "16px 48px",
            background: "linear-gradient(135deg, #CB8CC5 0%, #6159B7 100%)",
            color: "white", border: "none", borderRadius: "50px",
            fontSize: "17px", fontWeight: "800", cursor: "pointer",
            letterSpacing: "-0.3px",
            boxShadow: "0 8px 32px rgba(97,89,183,0.5), 0 0 0 1px rgba(255,255,255,0.1) inset",
            transition: "transform 0.2s, box-shadow 0.2s",
            position: "relative", overflow: "hidden"
          }}
          onMouseEnter={e => {
            e.currentTarget.style.transform = "translateY(-3px) scale(1.02)";
            e.currentTarget.style.boxShadow = "0 16px 48px rgba(97,89,183,0.6), 0 0 0 1px rgba(255,255,255,0.15) inset";
          }}
          onMouseLeave={e => {
            e.currentTarget.style.transform = "translateY(0) scale(1)";
            e.currentTarget.style.boxShadow = "0 8px 32px rgba(97,89,183,0.5), 0 0 0 1px rgba(255,255,255,0.1) inset";
          }}
        >
          Get Started →
        </button>

        {/* Stats row */}
        <div style={{
          display: "flex", gap: "32px", marginTop: "48px",
          borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "32px"
        }}>
          {[["500+", "Parkings"], ["10K+", "Bookings"], ["4.9★", "Rating"]].map(([num, label]) => (
            <div key={label} style={{ textAlign: "center" }}>
              <div style={{ fontSize: "22px", fontWeight: "800", color: "white" }}>{num}</div>
              <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.4)", fontWeight: "600", letterSpacing: "0.5px" }}>{label}</div>
            </div>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer style={{
        textAlign: "center", padding: "16px",
        color: "rgba(255,255,255,0.25)", fontSize: "12px", fontWeight: "500"
      }}>
        © 2024 Park-N-Go · All rights reserved
      </footer>
    </div>
  );
};

export default LandingPage;
