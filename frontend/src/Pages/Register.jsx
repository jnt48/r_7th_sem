import React, { useState } from "react";
import logo from "../assets/logo.png";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";
import { backendUrl } from "../assets/scripts/utils";

const InputField = ({ label, id, type = "text", value, onChange, placeholder, error }) => {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{ marginBottom: "16px" }}>
      <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "rgba(255,255,255,0.6)", marginBottom: "8px", letterSpacing: "0.5px" }}>
        {label.toUpperCase()}
      </label>
      <input
        type={type} id={id} value={value} onChange={onChange} placeholder={placeholder}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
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

const Register = () => {
  const [formData, setFormData] = useState({ username: "", email: "", password: "" });
  const [formErrors, setFormErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleInputChange = (e) => {
    const { id, value } = e.target;
    setFormData({ ...formData, [id]: value });
    if (formErrors[id]) setFormErrors({ ...formErrors, [id]: "" });
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.username.trim()) errors.username = "Username is required.";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email) errors.email = "Email is required.";
    else if (!emailRegex.test(formData.email)) errors.email = "Invalid email format.";
    if (!formData.password) errors.password = "Password is required.";
    else if (formData.password.length < 6) errors.password = "Password must be at least 6 characters.";
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRegister = (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setLoading(true);
    axios.post(`${backendUrl()}/register`, formData, { headers: { 'Content-Type': 'application/json' } })
      .then((res) => {
        if (res.data && res.data.message) alert(res.data.message);
        navigate('/book');
      })
      .catch((err) => {
        alert(err.response?.data?.message || "An error occurred. Please try again.");
        setLoading(false);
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
      <div style={{ position: "absolute", top: "-100px", right: "-100px", width: "350px", height: "350px", borderRadius: "50%", background: "radial-gradient(circle, rgba(203,140,197,0.3) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", bottom: "-60px", left: "-60px", width: "250px", height: "250px", borderRadius: "50%", background: "radial-gradient(circle, rgba(97,89,183,0.2) 0%, transparent 70%)", pointerEvents: "none" }} />

      <header style={{ display: "flex", alignItems: "center", gap: "10px", padding: "20px 24px", zIndex: 10 }}>
        <button onClick={() => navigate(-1)} style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "10px", padding: "8px 14px", cursor: "pointer", color: "rgba(255,255,255,0.7)", fontSize: "16px", marginRight: "8px" }}>←</button>
        <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "rgba(97,89,183,0.25)", border: "1px solid rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <img src={logo} alt="Logo" style={{ width: "24px", objectFit: "contain" }} />
        </div>
        <span style={{ fontSize: "18px", fontWeight: "800", color: "white" }}>Park-N-Go</span>
      </header>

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
            <div style={{ fontSize: "40px", marginBottom: "12px" }}>🚀</div>
            <h1 style={{ margin: "0 0 8px", fontSize: "26px", fontWeight: "900", color: "white", letterSpacing: "-0.7px" }}>Create Account</h1>
            <p style={{ margin: 0, fontSize: "14px", color: "rgba(255,255,255,0.45)", fontWeight: "500" }}>Join Park-N-Go to book parking spots</p>
          </div>

          <form onSubmit={handleRegister}>
            <InputField label="Username" id="username" value={formData.username} onChange={handleInputChange} placeholder="Choose a username" error={formErrors.username} />
            <InputField label="Email" id="email" type="email" value={formData.email} onChange={handleInputChange} placeholder="your@email.com" error={formErrors.email} />
            <InputField label="Password" id="password" type="password" value={formData.password} onChange={handleInputChange} placeholder="Min. 6 characters" error={formErrors.password} />

            <button
              type="submit" disabled={loading}
              style={{
                width: "100%", padding: "15px",
                background: loading ? "rgba(97,89,183,0.5)" : "linear-gradient(135deg, #CB8CC5, #6159B7)",
                color: "white", border: "none", borderRadius: "14px",
                fontSize: "16px", fontWeight: "800", cursor: loading ? "not-allowed" : "pointer",
                marginTop: "8px", boxShadow: loading ? "none" : "0 6px 24px rgba(97,89,183,0.4)",
                transition: "opacity 0.2s"
              }}
            >
              {loading ? "Creating account..." : "Create Account →"}
            </button>
          </form>

          <p style={{ textAlign: "center", marginTop: "24px", fontSize: "13px", color: "rgba(255,255,255,0.4)", fontWeight: "500" }}>
            Already have an account?{" "}
            <Link to="/book" style={{ color: "#a78bfa", fontWeight: "700", textDecoration: "none" }}>
              Login here
            </Link>
          </p>
        </div>
      </main>

      <footer style={{ textAlign: "center", padding: "16px", color: "rgba(255,255,255,0.2)", fontSize: "12px" }}>© 2024 Park-N-Go</footer>
    </div>
  );
};

export default Register;
