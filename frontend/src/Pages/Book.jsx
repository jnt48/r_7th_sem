import { useLocation, useNavigate, Link } from "react-router-dom";
import React, { useState, useEffect } from "react";
import axios from "axios";
import logo from "../assets/logo.png";
import { backendUrl, getCSRFToken, saveTokens } from "../assets/scripts/utils";

const InputField = ({ label, id, type = "text", value, onChange, placeholder, error }) => {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{ marginBottom: "18px" }}>
      <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "rgba(255,255,255,0.6)", marginBottom: "8px", letterSpacing: "0.5px" }}>
        {label.toUpperCase()}
      </label>
      <input
        type={type}
        id={id}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          width: "100%", padding: "14px 16px",
          background: focused ? "rgba(97,89,183,0.15)" : "rgba(255,255,255,0.06)",
          border: `1.5px solid ${error ? "#ef4444" : focused ? "rgba(97,89,183,0.8)" : "rgba(255,255,255,0.1)"}`,
          borderRadius: "14px", fontSize: "15px", color: "white",
          outline: "none", transition: "all 0.2s",
          fontFamily: "'Inter','Karla',sans-serif", boxSizing: "border-box",
        }}
      />
      {error && <p style={{ margin: "6px 0 0", fontSize: "12px", color: "#ef4444", fontWeight: "600" }}>{error}</p>}
    </div>
  );
};

const Book = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { id, carPrice, bikePrice, parkingName } = location.state || {};
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    axios.get(`${backendUrl()}/ping`, { headers: { "X-CSRFToken": getCSRFToken() }, withCredentials: true })
      .then((response) => {
        if (response.data.id != null) {
          navigate("/book-form", { state: { id, carPrice, bikePrice, parkingName } });
        }
      })
      .catch(() => {});
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username || !password) { setErrorMessage("Please fill in all fields."); return; }
    setLoading(true);

    axios.post(`${backendUrl()}/auth/login`, { username, password }, {
      headers: { "Content-Type": "application/json" },
      withCredentials: true,
    })
    .then((res) => {
      if (res.data.access) {
        saveTokens({ access: res.data.access, refresh: res.data.refresh });
      }
      navigate("/book-form", { state: { id, carPrice, bikePrice, parkingName } });
    })
    .catch((err) => {
      // Fallback to session /login if needed
      axios.post(`${backendUrl()}/login`, { username, password }, {
        headers: { "Content-Type": "application/json", "X-CSRFToken": getCSRFToken() },
        withCredentials: true,
      })
      .then(() => {
        navigate("/book-form", { state: { id, carPrice, bikePrice, parkingName } });
      })
      .catch(() => {
        setErrorMessage("Invalid username or password. Try again.");
        setLoading(false);
      });
    });
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0f0e17 0%, #1a1033 50%, #0f0e17 100%)",
      display: "flex", flexDirection: "column",
      fontFamily: "'Inter','Karla',sans-serif",
      position: "relative", overflow: "hidden"
    }}>
      {/* Glow orbs */}
      <div style={{ position: "absolute", top: "-100px", right: "-100px", width: "350px", height: "350px", borderRadius: "50%", background: "radial-gradient(circle, rgba(97,89,183,0.3) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", bottom: "-60px", left: "-60px", width: "250px", height: "250px", borderRadius: "50%", background: "radial-gradient(circle, rgba(203,140,197,0.2) 0%, transparent 70%)", pointerEvents: "none" }} />

      {/* Header */}
      <header style={{ display: "flex", alignItems: "center", gap: "10px", padding: "20px 24px", zIndex: 10 }}>
        <button onClick={() => navigate(-1)} style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "10px", padding: "8px 14px", cursor: "pointer", color: "rgba(255,255,255,0.7)", fontSize: "16px", marginRight: "8px" }}>←</button>
        <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "rgba(97,89,183,0.25)", border: "1px solid rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <img src={logo} alt="Logo" style={{ width: "24px", objectFit: "contain" }} />
        </div>
        <span style={{ fontSize: "18px", fontWeight: "800", color: "white" }}>Park-N-Go</span>
      </header>

      {/* Form Card */}
      <main style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px", zIndex: 5 }}>
        <div style={{
          width: "100%", maxWidth: "400px",
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: "28px", padding: "36px 32px",
          backdropFilter: "blur(20px)",
          boxShadow: "0 24px 80px rgba(0,0,0,0.4)"
        }}>
          <div style={{ textAlign: "center", marginBottom: "32px" }}>
            <div style={{ fontSize: "40px", marginBottom: "12px" }}>🔑</div>
            <h1 style={{ margin: "0 0 8px", fontSize: "26px", fontWeight: "900", color: "white", letterSpacing: "-0.7px" }}>Welcome back</h1>
            <p style={{ margin: 0, fontSize: "14px", color: "rgba(255,255,255,0.45)", fontWeight: "500" }}>
              {parkingName ? `Login to book at ${parkingName}` : "Login to your account"}
            </p>
          </div>

          {errorMessage && (
            <div style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "12px", padding: "12px 16px", marginBottom: "20px", color: "#fca5a5", fontSize: "13px", fontWeight: "600" }}>
              ⚠️ {errorMessage}
            </div>
          )}

          <form onSubmit={handleLogin}>
            <InputField label="Username" id="username" value={username} onChange={e => setUsername(e.target.value)} placeholder="Enter your username" />
            <InputField label="Password" id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" />

            <button
              type="submit"
              disabled={loading}
              style={{
                width: "100%", padding: "15px",
                background: loading ? "rgba(97,89,183,0.5)" : "linear-gradient(135deg, #CB8CC5, #6159B7)",
                color: "white", border: "none", borderRadius: "14px",
                fontSize: "16px", fontWeight: "800", cursor: loading ? "not-allowed" : "pointer",
                marginTop: "8px", letterSpacing: "-0.2px",
                boxShadow: loading ? "none" : "0 6px 24px rgba(97,89,183,0.4)",
                transition: "opacity 0.2s"
              }}
            >
              {loading ? "Logging in..." : "Login →"}
            </button>
          </form>

          <p style={{ textAlign: "center", marginTop: "24px", fontSize: "13px", color: "rgba(255,255,255,0.4)", fontWeight: "500" }}>
            No account?{" "}
            <Link to="/register-user" state={{ id, carPrice, bikePrice, parkingName }} style={{ color: "#a78bfa", fontWeight: "700", textDecoration: "none" }}>
              Register here
            </Link>
          </p>
        </div>
      </main>

      <footer style={{ textAlign: "center", padding: "16px", color: "rgba(255,255,255,0.2)", fontSize: "12px" }}>© 2024 Park-N-Go</footer>
    </div>
  );
};

export default Book;