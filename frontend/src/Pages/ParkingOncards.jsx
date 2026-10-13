import React, { useState, useEffect } from "react";
import Search from "./Search";
import { useNavigate, useLocation, Link } from "react-router-dom";
import axios from "axios";

const ParkingOnCards = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const { lat: initialLat, lng: initialLng } = location.state || {
    lat: 20.5937,
    lng: 78.9629,
  };

  const [lat, setLat] = useState(initialLat);
  const [lng, setLng] = useState(initialLng);
  const [address, setAddress] = useState("");
  const [cityUser, setcityUser] = useState("");
  const [stateUser, setstateUser] = useState("");

  const fetchAddress = async (latitude, longitude) => {
    try {
      const response = await axios.get(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
      );
      const addressData = response.data.address;
      const area = addressData.neighbourhood || addressData.suburb || addressData.county || addressData.district || "";
      const city = addressData.city || addressData.town || addressData.village || addressData.state_district || "";
      const postcode = addressData.postcode || "";
      const formattedAddress = [area, city, postcode].filter(Boolean).join(", ");
      setAddress(formattedAddress);
    } catch (error) {
      console.error("Error fetching address:", error);
    }
  };

  const fetchUserAddress = async (latitude, longitude) => {
    try {
      const response = await axios.get(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
      );
      const addressData = response.data.address;
      const city = addressData.city || addressData.town || addressData.city_district || addressData.county || "";
      const state = addressData.state || "";
      setcityUser(city);
      setstateUser(state);
      console.log("City:", city, "State:", state);
    } catch (error) {
      console.error("Error fetching address:", error);
    }
  };

  useEffect(() => {
    fetchUserAddress(lat, lng);
    fetchAddress(lat, lng);
  }, [lat, lng]);

  return (
    <div style={{
      minHeight: "100vh",
      background: "#f8f7ff",
      fontFamily: "'Karla', sans-serif",
      overflowX: "hidden",
    }}>
      {/* ── Hero Header ── */}
      <div style={{
        background: "linear-gradient(163deg, rgba(203,140,197,1) 0%, rgba(97,89,183,1) 65%)",
        padding: "28px 20px 32px",
        borderBottomLeftRadius: "32px",
        borderBottomRightRadius: "32px",
        boxShadow: "0 8px 32px rgba(97,89,183,0.28)",
        position: "relative",
        overflow: "hidden",
      }}>
        {/* Decorative circles */}
        <div style={{
          position: "absolute", top: "-40px", right: "-40px",
          width: "180px", height: "180px", borderRadius: "50%",
          background: "rgba(255,255,255,0.08)"
        }} />
        <div style={{
          position: "absolute", bottom: "-30px", left: "-20px",
          width: "120px", height: "120px", borderRadius: "50%",
          background: "rgba(255,255,255,0.06)"
        }} />

        {/* Top bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", position: "relative" }}>
          <button
            onClick={() => navigate("/maps")}
            style={{
              background: "rgba(255,255,255,0.18)", backdropFilter: "blur(8px)",
              border: "1px solid rgba(255,255,255,0.3)",
              color: "white", borderRadius: "12px", padding: "8px 14px",
              fontSize: "13px", fontWeight: "700", cursor: "pointer",
              display: "flex", alignItems: "center", gap: "6px"
            }}
          >
            ← Change
          </button>

          <Link
            to="/parkings-maps"
            state={{ lat, lng }}
            style={{
              background: "rgba(255,255,255,0.18)", backdropFilter: "blur(8px)",
              border: "1px solid rgba(255,255,255,0.3)",
              color: "white", borderRadius: "12px", padding: "8px 14px",
              fontSize: "13px", fontWeight: "700", textDecoration: "none",
              display: "flex", alignItems: "center", gap: "6px"
            }}
          >
            🗺️ Map View
          </Link>
        </div>

        {/* Title */}
        <div style={{ position: "relative", textAlign: "center" }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: "8px",
            background: "rgba(255,255,255,0.15)", backdropFilter: "blur(8px)",
            borderRadius: "20px", padding: "6px 16px", marginBottom: "10px",
            border: "1px solid rgba(255,255,255,0.25)"
          }}>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#4ade80", display: "inline-block", boxShadow: "0 0 6px #4ade80" }}></span>
            <span style={{ color: "white", fontSize: "12px", fontWeight: "700", letterSpacing: "0.5px" }}>LIVE AVAILABILITY</span>
          </div>

          <h1 style={{
            color: "white", fontSize: "26px", fontWeight: "800",
            margin: "0 0 6px", letterSpacing: "-0.5px", lineHeight: "1.2"
          }}>
            Parkings Near You
          </h1>

          {address && (
            <p style={{
              color: "rgba(255,255,255,0.85)", fontSize: "13px",
              margin: 0, display: "flex", alignItems: "center",
              justifyContent: "center", gap: "5px"
            }}>
              <span>📍</span> {address}
            </p>
          )}
        </div>
      </div>

      {/* ── Search + Cards ── */}
      <div style={{ padding: "0 16px 80px" }}>
        <Search lat={lat} lng={lng} cityUser={cityUser} stateUser={stateUser} />
      </div>
    </div>
  );
};

export default ParkingOnCards;
