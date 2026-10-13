import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from "../assets/logo.png";

const CARD_STYLES = {
  base: {
    borderRadius: "24px",
    padding: "32px 24px",
    cursor: "pointer",
    border: "1px solid rgba(255,255,255,0.1)",
    backdropFilter: "blur(16px)",
    transition: "transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease",
    display: "flex", flexDirection: "column", alignItems: "center",
    gap: "12px", textAlign: "center", width: "100%", maxWidth: "280px",
  }
};

const ModeCard = ({ emoji, title, subtitle, onClick, accent }) => {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        ...CARD_STYLES.base,
        background: hovered
          ? `linear-gradient(135deg, ${accent}22, ${accent}44)`
          : "rgba(255,255,255,0.04)",
        boxShadow: hovered
          ? `0 20px 60px ${accent}33, 0 0 0 1px ${accent}55`
          : "0 4px 24px rgba(0,0,0,0.2)",
        borderColor: hovered ? `${accent}88` : "rgba(255,255,255,0.08)",
        transform: hovered ? "translateY(-8px) scale(1.02)" : "translateY(0) scale(1)",
        outline: "none",
      }}
    >
      <div style={{
        width: "80px", height: "80px", borderRadius: "20px",
        background: `linear-gradient(135deg, ${accent}33, ${accent}11)`,
        border: `1px solid ${accent}44`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "38px",
        boxShadow: hovered ? `0 8px 24px ${accent}44` : "none",
        transition: "box-shadow 0.25s ease"
      }}>
        {emoji}
      </div>
      <h3 style={{
        margin: 0, fontSize: "20px", fontWeight: "800",
        color: "white", letterSpacing: "-0.5px"
      }}>{title}</h3>
      <p style={{
        margin: 0, fontSize: "13px", color: "rgba(255,255,255,0.5)",
        lineHeight: "1.5", fontWeight: "500"
      }}>{subtitle}</p>
      <div style={{
        marginTop: "8px", padding: "8px 20px", borderRadius: "20px",
        background: `linear-gradient(135deg, ${accent}, ${accent}aa)`,
        color: "white", fontSize: "13px", fontWeight: "700",
        boxShadow: `0 4px 16px ${accent}55`,
        opacity: hovered ? 1 : 0.7, transition: "opacity 0.25s"
      }}>
        Select →
      </div>
    </button>
  );
};

export default function AsaWhat() {
  const router = useNavigate();

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0f0e17 0%, #1a1033 50%, #0f0e17 100%)",
      display: "flex", flexDirection: "column",
      fontFamily: "'Inter', 'Karla', sans-serif",
      position: "relative", overflow: "hidden"
    }}>
      {/* Glow orbs */}
      <div style={{ position: "absolute", top: "-100px", right: "-100px", width: "350px", height: "350px", borderRadius: "50%", background: "radial-gradient(circle, rgba(97,89,183,0.3) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", bottom: "-60px", left: "-60px", width: "250px", height: "250px", borderRadius: "50%", background: "radial-gradient(circle, rgba(203,140,197,0.2) 0%, transparent 70%)", pointerEvents: "none" }} />

      {/* Header */}
      <header style={{ display: "flex", alignItems: "center", gap: "10px", padding: "20px 24px", position: "relative", zIndex: 10 }}>
        <button
          onClick={() => router('/')}
          style={{
            background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: "10px", padding: "8px 14px", cursor: "pointer",
            color: "rgba(255,255,255,0.7)", fontSize: "16px", marginRight: "8px",
            backdropFilter: "blur(8px)"
          }}
        >←</button>
        <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "rgba(97,89,183,0.25)", border: "1px solid rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <img src={logo} alt="Logo" style={{ width: "24px", objectFit: "contain" }} />
        </div>
        <span style={{ fontSize: "18px", fontWeight: "800", color: "white", letterSpacing: "-0.4px" }}>Park-N-Go</span>
      </header>

      {/* Main */}
      <main style={{
        flex: 1, display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        padding: "24px", gap: "32px", position: "relative", zIndex: 5
      }}>
        <div style={{ textAlign: "center" }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: "8px",
            background: "rgba(97,89,183,0.15)", border: "1px solid rgba(97,89,183,0.3)",
            borderRadius: "20px", padding: "6px 16px", marginBottom: "20px"
          }}>
            <span style={{ color: "rgba(255,255,255,0.7)", fontSize: "12px", fontWeight: "700", letterSpacing: "1px" }}>CHOOSE YOUR MODE</span>
          </div>
          <h1 style={{
            fontSize: "clamp(28px, 6vw, 42px)", fontWeight: "900",
            color: "white", margin: 0, letterSpacing: "-1px", lineHeight: "1.1"
          }}>
            How are you<br />
            <span style={{ background: "linear-gradient(135deg, #CB8CC5, #8b7cf8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
              parking today?
            </span>
          </h1>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px", width: "100%", alignItems: "center" }}>
          <ModeCard
            emoji="🚗"
            title="City User"
            subtitle="Find and book parking spots near your location in seconds"
            onClick={() => router('/maps')}
            accent="#8b7cf8"
          />
          <ModeCard
            emoji="🚛"
            title="Logistics User"
            subtitle="Specialized parking for trucks, freight, and commercial vehicles"
            onClick={() => router('/logistics')}
            accent="#CB8CC5"
          />
        </div>
      </main>

      <footer style={{ textAlign: "center", padding: "16px", color: "rgba(255,255,255,0.2)", fontSize: "12px" }}>
        © 2024 Park-N-Go · All rights reserved
      </footer>
    </div>
  );
}
