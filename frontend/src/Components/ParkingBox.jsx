import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import P from "../assets/P.png";

const ParkingBox = ({
  id,
  name,
  carprice,
  bikeprice,
  distance,
  carspots,
  bikespots,
  time,
  address,
  image,
}) => {
  const [carspotsLeft, setCarSpotsLeft] = useState(carspots);
  const [bikespotsLeft, setBikeSpotsLeft] = useState(bikespots);
  const [isTracking, setIsTracking] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (isTracking) {
      const interval = setInterval(() => {
        checkSpotsAndNotify();
      }, 10000);
      return () => clearInterval(interval);
    }
  }, [isTracking]);

  const checkSpotsAndNotify = () => {
    const updatedCarSpots = Math.max(0, carspotsLeft - Math.floor(Math.random() * 3));
    const updatedBikeSpots = Math.max(0, bikespotsLeft - Math.floor(Math.random() * 3));
    setCarSpotsLeft(updatedCarSpots);
    setBikeSpotsLeft(updatedBikeSpots);
    if (updatedCarSpots !== carspotsLeft || updatedBikeSpots !== bikespotsLeft) {
      showNotification(`${name}: ${updatedCarSpots} car spots and ${updatedBikeSpots} bike spots left!`);
    }
  };

  const showNotification = (message) => {
    if (Notification.permission === "granted") new Notification(message);
  };

  const startTracking = () => {
    if (Notification.permission === "default") {
      Notification.requestPermission().then((permission) => {
        if (permission === "granted") { setIsTracking(true); setShowModal(false); }
      });
    } else if (Notification.permission === "granted") {
      setIsTracking(true); setShowModal(false);
    } else {
      alert("Please enable notifications in your browser settings.");
    }
  };

  const availabilityColor = carspotsLeft > 5 ? "#22c55e" : carspotsLeft > 0 ? "#f59e0b" : "#ef4444";
  const availabilityText = carspotsLeft > 5 ? "Available" : carspotsLeft > 0 ? "Limited" : "Full";

  return (
    <div className="parking-card-wrapper" style={{ position: "relative", marginBottom: "20px" }}>
      {isTracking && (
        <div style={{
          position: "absolute", top: "10px", right: "10px", zIndex: 100,
          background: "linear-gradient(135deg, #ef4444, #dc2626)",
          color: "white", padding: "4px 12px", borderRadius: "20px",
          fontSize: "11px", fontWeight: "700", letterSpacing: "0.5px",
          boxShadow: "0 2px 8px rgba(239,68,68,0.4)"
        }}>
          <button onClick={() => setIsTracking(false)} style={{ background: "none", border: "none", color: "white", cursor: "pointer" }}>
            🔔 Tracking — Stop
          </button>
        </div>
      )}

      {/* Main Card */}
      <div
        onClick={() => isTracking ? setShowTrackingModal(true) : setShowModal(true)}
        style={{
          background: "white",
          borderRadius: "24px",
          overflow: "hidden",
          boxShadow: "0 4px 24px rgba(97,89,183,0.10), 0 1.5px 6px rgba(0,0,0,0.06)",
          cursor: "pointer",
          transition: "transform 0.18s ease, box-shadow 0.18s ease",
          border: "1px solid rgba(203,140,197,0.18)",
        }}
        onMouseEnter={e => {
          e.currentTarget.style.transform = "translateY(-4px)";
          e.currentTarget.style.boxShadow = "0 12px 36px rgba(97,89,183,0.18), 0 4px 12px rgba(0,0,0,0.08)";
        }}
        onMouseLeave={e => {
          e.currentTarget.style.transform = "translateY(0)";
          e.currentTarget.style.boxShadow = "0 4px 24px rgba(97,89,183,0.10), 0 1.5px 6px rgba(0,0,0,0.06)";
        }}
      >
        {/* Image */}
        <div style={{ position: "relative" }}>
          <img
            src={image || P}
            alt="Parking"
            style={{ width: "100%", height: "180px", objectFit: "cover" }}
            onError={e => { e.target.src = P; }}
          />
          {/* Availability Badge */}
          <div style={{
            position: "absolute", top: "12px", left: "12px",
            background: availabilityColor,
            color: "white", padding: "4px 12px", borderRadius: "20px",
            fontSize: "12px", fontWeight: "700",
            boxShadow: `0 2px 8px ${availabilityColor}55`,
            display: "flex", alignItems: "center", gap: "5px"
          }}>
            <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "white", display: "inline-block" }}></span>
            {availabilityText}
          </div>
          {/* Distance Badge */}
          <div style={{
            position: "absolute", top: "12px", right: "12px",
            background: "rgba(0,0,0,0.55)", backdropFilter: "blur(8px)",
            color: "white", padding: "4px 12px", borderRadius: "20px",
            fontSize: "12px", fontWeight: "600",
          }}>
            📍 {distance} km
          </div>
          {/* Gradient overlay at bottom of image */}
          <div style={{
            position: "absolute", bottom: 0, left: 0, right: 0, height: "60px",
            background: "linear-gradient(to top, white, transparent)"
          }} />
        </div>

        {/* Content */}
        <div style={{ padding: "12px 18px 16px" }}>
          {/* Name */}
          <h3 style={{
            margin: "0 0 4px", fontSize: "17px", fontWeight: "800",
            color: "#1e1b4b", letterSpacing: "-0.3px", lineHeight: "1.2"
          }}>{name}</h3>

          {/* Address */}
          <p style={{
            margin: "0 0 12px", fontSize: "12px", color: "#6b7280",
            display: "flex", alignItems: "center", gap: "4px"
          }}>
            <span>📌</span> {address}
          </p>

          {/* Time */}
          <div style={{
            display: "inline-flex", alignItems: "center", gap: "5px",
            background: "#f3f4f6", borderRadius: "8px",
            padding: "4px 10px", marginBottom: "14px",
            fontSize: "12px", fontWeight: "600", color: "#374151"
          }}>
            ⏱ {time} away
          </div>

          {/* Divider */}
          <div style={{ height: "1px", background: "linear-gradient(90deg, #e5e7eb, transparent)", margin: "0 0 14px" }} />

          {/* Spots & Prices Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "14px" }}>
            {/* Car */}
            <div style={{
              background: "linear-gradient(135deg, #f0fdf4, #dcfce7)",
              borderRadius: "14px", padding: "10px 12px",
              border: "1px solid #bbf7d0"
            }}>
              <div style={{ fontSize: "18px", marginBottom: "2px" }}>🚗</div>
              <div style={{ fontSize: "13px", fontWeight: "700", color: "#15803d" }}>{carspotsLeft} spots</div>
              <div style={{ fontSize: "11px", color: "#6b7280", fontWeight: "600" }}>₹{carprice}/hr</div>
            </div>
            {/* Bike */}
            <div style={{
              background: "linear-gradient(135deg, #eff6ff, #dbeafe)",
              borderRadius: "14px", padding: "10px 12px",
              border: "1px solid #bfdbfe"
            }}>
              <div style={{ fontSize: "18px", marginBottom: "2px" }}>🛵</div>
              <div style={{ fontSize: "13px", fontWeight: "700", color: "#1d4ed8" }}>{bikespotsLeft} spots</div>
              <div style={{ fontSize: "11px", color: "#6b7280", fontWeight: "600" }}>₹{bikeprice}/hr</div>
            </div>
          </div>

          {/* Book Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate("/book-form", {
                state: { id, carPrice: carprice, bikePrice: bikeprice, parkingName: name },
              });
            }}
            style={{
              width: "100%",
              padding: "12px",
              background: "linear-gradient(135deg, rgba(203,140,197,1) 0%, rgba(97,89,183,1) 100%)",
              color: "white",
              border: "none",
              borderRadius: "14px",
              fontSize: "14px",
              fontWeight: "700",
              cursor: "pointer",
              letterSpacing: "0.3px",
              boxShadow: "0 4px 14px rgba(97,89,183,0.35)",
              transition: "opacity 0.15s ease, transform 0.15s ease",
            }}
            onMouseEnter={e => { e.currentTarget.style.opacity = "0.92"; e.currentTarget.style.transform = "scale(1.02)"; }}
            onMouseLeave={e => { e.currentTarget.style.opacity = "1"; e.currentTarget.style.transform = "scale(1)"; }}
          >
            Book a Slot →
          </button>
        </div>
      </div>

      {/* Track Modal */}
      {showModal && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)",
          backdropFilter: "blur(4px)", display: "flex", alignItems: "center",
          justifyContent: "center", zIndex: 9999
        }}>
          <div style={{
            background: "white", borderRadius: "24px", padding: "28px 24px",
            width: "min(90vw, 360px)", boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
            animation: "slideUp 0.2s ease"
          }}>
            <div style={{ fontSize: "36px", textAlign: "center", marginBottom: "12px" }}>🔔</div>
            <h2 style={{ textAlign: "center", fontSize: "18px", fontWeight: "800", color: "#1e1b4b", marginBottom: "8px" }}>
              Track this Parking?
            </h2>
            <p style={{ textAlign: "center", fontSize: "13px", color: "#6b7280", marginBottom: "24px" }}>
              Get notified when spot availability changes at <strong>{name}</strong>
            </p>
            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={() => setShowModal(false)} style={{
                flex: 1, padding: "12px", borderRadius: "12px", border: "2px solid #e5e7eb",
                background: "white", fontWeight: "700", cursor: "pointer", color: "#374151"
              }}>No thanks</button>
              <button onClick={startTracking} style={{
                flex: 1, padding: "12px", borderRadius: "12px", border: "none",
                background: "linear-gradient(135deg, rgba(203,140,197,1), rgba(97,89,183,1))",
                color: "white", fontWeight: "700", cursor: "pointer",
                boxShadow: "0 4px 14px rgba(97,89,183,0.35)"
              }}>Yes, Track!</button>
            </div>
          </div>
        </div>
      )}

      {/* Already Tracking Modal */}
      {showTrackingModal && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)",
          backdropFilter: "blur(4px)", display: "flex", alignItems: "center",
          justifyContent: "center", zIndex: 9999
        }}>
          <div style={{
            background: "white", borderRadius: "24px", padding: "28px 24px",
            width: "min(90vw, 360px)", boxShadow: "0 20px 60px rgba(0,0,0,0.2)"
          }}>
            <div style={{ fontSize: "36px", textAlign: "center", marginBottom: "12px" }}>✅</div>
            <h2 style={{ textAlign: "center", fontSize: "18px", fontWeight: "800", color: "#1e1b4b", marginBottom: "8px" }}>
              Already Tracking
            </h2>
            <p style={{ textAlign: "center", fontSize: "13px", color: "#6b7280", marginBottom: "24px" }}>
              You're already getting updates for <strong>{name}</strong>
            </p>
            <button onClick={() => setShowTrackingModal(false)} style={{
              width: "100%", padding: "12px", borderRadius: "12px", border: "none",
              background: "#f3f4f6", fontWeight: "700", cursor: "pointer", color: "#374151"
            }}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ParkingBox;
