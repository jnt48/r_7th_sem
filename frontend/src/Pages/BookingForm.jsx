import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import axios from 'axios';
import { backendUrl, getCSRFToken } from '../assets/scripts/utils';

function TicketGenerator() {
  const location = useLocation();
  const navigate = useNavigate();
  const { id, carPrice, bikePrice, parkingName } = location.state || {};

  const [isClicked, setIsClicked] = useState(false);
  const [userName, setUserName] = useState('');
  const [timeSlot, setTimeSlot] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [ticket, setTicket] = useState(null);
  const [payComp, setPayComp] = useState(false);
  const [selectedPrice, setSelectedPrice] = useState(carPrice);
  const [vehicleType, setVehicleType] = useState('car');

  useEffect(() => {
    setSelectedPrice(vehicleType === 'car' ? carPrice : bikePrice);
  }, [vehicleType, carPrice, bikePrice]);

  const handleClick = () => {
    axios.post(`${backendUrl()}/requestBooking`, {
      parking_id: id, vehicle_type: vehicleType,
      vehicle_num: vehicleNo, slot_timing: timeSlot,
    }, {
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': getCSRFToken() },
      withCredentials: true,
    }).then(r => alert(r.data.message)).catch(e => alert(e.response?.data));
    setIsClicked(true);
  };

  const handleGenerateTicket = () => {
    if (!userName || !timeSlot || !vehicleNo) {
      alert('Please fill all fields: Name, Time Slot, and Vehicle Number.');
      return;
    }
    setTicket({
      id, name: userName,
      date: new Date().toLocaleString(),
      slot: timeSlot, vehicleNo,
      price: selectedPrice,
      qrCode: Math.floor(100000 + Math.random() * 900000),
    });
  };

  const inputStyle = {
    width: "100%", padding: "14px 16px", boxSizing: "border-box",
    background: "rgba(255,255,255,0.06)",
    border: "1.5px solid rgba(255,255,255,0.12)",
    borderRadius: "14px", fontSize: "15px", color: "white",
    outline: "none", fontFamily: "'Inter','Karla',sans-serif",
    transition: "border-color 0.2s"
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0f0e17 0%, #1a1033 50%, #0f0e17 100%)",
      fontFamily: "'Inter','Karla',sans-serif",
      position: "relative", overflow: "hidden"
    }}>
      <div style={{ position: "absolute", top: "-100px", right: "-100px", width: "350px", height: "350px", borderRadius: "50%", background: "radial-gradient(circle, rgba(97,89,183,0.3) 0%, transparent 70%)", pointerEvents: "none" }} />

      {/* Header */}
      <header style={{ display: "flex", alignItems: "center", gap: "10px", padding: "20px 24px" }}>
        <button onClick={() => navigate(-1)} style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "10px", padding: "8px 14px", cursor: "pointer", color: "rgba(255,255,255,0.7)", fontSize: "16px" }}>←</button>
        <div>
          <h1 style={{ margin: 0, fontSize: "20px", fontWeight: "800", color: "white", letterSpacing: "-0.5px" }}>Book a Slot</h1>
          {parkingName && <p style={{ margin: 0, fontSize: "13px", color: "rgba(255,255,255,0.4)" }}>at {parkingName}</p>}
        </div>
      </header>

      <main style={{ padding: "0 20px 40px", display: "flex", flexDirection: "column", alignItems: "center", gap: "16px" }}>

        {/* Price Badge */}
        <div style={{
          width: "100%", maxWidth: "480px",
          background: "linear-gradient(135deg, rgba(97,89,183,0.25), rgba(203,140,197,0.15))",
          border: "1px solid rgba(97,89,183,0.3)",
          borderRadius: "20px", padding: "16px 20px",
          display: "flex", justifyContent: "space-between", alignItems: "center"
        }}>
          <div>
            <p style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.5)", fontWeight: "700" }}>SELECTED PRICE</p>
            <p style={{ margin: 0, fontSize: "28px", fontWeight: "900", color: "white" }}>₹{selectedPrice}</p>
          </div>
          <div style={{ fontSize: "40px" }}>{vehicleType === 'car' ? '🚗' : '🛵'}</div>
        </div>

        {/* Form Card */}
        <div style={{
          width: "100%", maxWidth: "480px",
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: "24px", padding: "28px 24px",
          backdropFilter: "blur(16px)"
        }}>
          {/* Vehicle Type Toggle */}
          <div style={{ marginBottom: "20px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "rgba(255,255,255,0.6)", marginBottom: "10px", letterSpacing: "0.5px" }}>VEHICLE TYPE</label>
            <div style={{ display: "flex", gap: "10px" }}>
              {['car', 'bike'].map(type => (
                <button
                  key={type}
                  onClick={() => setVehicleType(type)}
                  style={{
                    flex: 1, padding: "12px",
                    background: vehicleType === type
                      ? "linear-gradient(135deg, #CB8CC5, #6159B7)"
                      : "rgba(255,255,255,0.06)",
                    border: vehicleType === type ? "none" : "1px solid rgba(255,255,255,0.12)",
                    borderRadius: "12px", color: "white",
                    fontSize: "14px", fontWeight: "700", cursor: "pointer",
                    transition: "all 0.2s",
                    boxShadow: vehicleType === type ? "0 4px 16px rgba(97,89,183,0.4)" : "none"
                  }}
                >
                  {type === 'car' ? '🚗 Car' : '🛵 Bike'}
                </button>
              ))}
            </div>
          </div>

          {/* Name */}
          <div style={{ marginBottom: "16px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "rgba(255,255,255,0.6)", marginBottom: "8px", letterSpacing: "0.5px" }}>YOUR NAME</label>
            <input type="text" placeholder="Enter your name" value={userName} onChange={e => setUserName(e.target.value)}
              style={inputStyle}
              onFocus={e => e.target.style.borderColor = "rgba(97,89,183,0.8)"}
              onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.12)"} />
          </div>

          {/* Vehicle Number */}
          <div style={{ marginBottom: "16px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "rgba(255,255,255,0.6)", marginBottom: "8px", letterSpacing: "0.5px" }}>VEHICLE NUMBER</label>
            <input type="text" placeholder="e.g. MH 12 AB 1234" value={vehicleNo} onChange={e => setVehicleNo(e.target.value)}
              style={{ ...inputStyle, textTransform: "uppercase" }}
              onFocus={e => e.target.style.borderColor = "rgba(97,89,183,0.8)"}
              onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.12)"} />
          </div>

          {/* Time Slot */}
          <div style={{ marginBottom: "24px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "rgba(255,255,255,0.6)", marginBottom: "8px", letterSpacing: "0.5px" }}>ARRIVAL TIME</label>
            <input type="time" value={timeSlot} onChange={e => setTimeSlot(e.target.value)} min="08:00" max="20:00"
              style={{ ...inputStyle, colorScheme: "dark" }}
              onFocus={e => e.target.style.borderColor = "rgba(97,89,183,0.8)"}
              onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.12)"} />
          </div>

          <button
            onClick={() => { handleClick(); handleGenerateTicket(); }}
            disabled={isClicked}
            style={{
              width: "100%", padding: "15px",
              background: isClicked ? "rgba(97,89,183,0.3)" : "linear-gradient(135deg, #CB8CC5, #6159B7)",
              color: isClicked ? "rgba(255,255,255,0.4)" : "white",
              border: "none", borderRadius: "14px",
              fontSize: "16px", fontWeight: "800",
              cursor: isClicked ? "not-allowed" : "pointer",
              boxShadow: isClicked ? "none" : "0 6px 24px rgba(97,89,183,0.4)",
            }}
          >
            {isClicked ? "✅ Slot Requested!" : "Generate Ticket →"}
          </button>
        </div>

        {/* Ticket Preview */}
        {ticket && !payComp && (
          <div style={{
            width: "100%", maxWidth: "480px",
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(97,89,183,0.3)",
            borderRadius: "24px", padding: "28px 24px",
            backdropFilter: "blur(16px)",
            textAlign: "center"
          }}>
            {/* Ticket Header */}
            <div style={{
              background: "linear-gradient(135deg, rgba(203,140,197,0.2), rgba(97,89,183,0.2))",
              borderRadius: "14px", padding: "16px", marginBottom: "20px",
              border: "1px solid rgba(97,89,183,0.2)"
            }}>
              <p style={{ margin: "0 0 4px", fontSize: "12px", color: "rgba(255,255,255,0.5)", fontWeight: "700", letterSpacing: "1px" }}>PARKING TICKET</p>
              <h2 style={{ margin: 0, fontSize: "18px", fontWeight: "900", color: "white" }}>{parkingName}</h2>
            </div>

            {/* Details */}
            {[
              ["👤 Name", ticket.name],
              ["🚘 Vehicle", ticket.vehicleNo],
              ["📅 Date", ticket.date],
              ["⏰ Slot", ticket.slot],
              ["💰 Amount", `₹${ticket.price}`],
            ].map(([label, value]) => (
              <div key={label} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "13px", fontWeight: "600" }}>{label}</span>
                <span style={{ color: "white", fontSize: "13px", fontWeight: "700" }}>{value}</span>
              </div>
            ))}

            {/* QR Code */}
            <div style={{ marginTop: "20px", display: "flex", justifyContent: "center" }}>
              <div style={{ padding: "16px", background: "white", borderRadius: "16px" }}>
                <QRCodeCanvas value={String(ticket.qrCode)} size={120} />
              </div>
            </div>
            <p style={{ margin: "10px 0 20px", fontSize: "12px", color: "rgba(255,255,255,0.35)" }}>Ticket ID: #{ticket.qrCode}</p>

            <button
              onClick={() => { setPayComp(true); setTicket(null); navigate('/pay', { state: { carPrice: selectedPrice } }); }}
              style={{
                width: "100%", padding: "15px",
                background: "linear-gradient(135deg, #22c55e, #16a34a)",
                color: "white", border: "none", borderRadius: "14px",
                fontSize: "16px", fontWeight: "800", cursor: "pointer",
                boxShadow: "0 6px 24px rgba(34,197,94,0.35)"
              }}
            >
              💳 Make Payment
            </button>
            <p style={{ margin: "12px 0 0", fontSize: "12px", color: "rgba(255,255,255,0.35)" }}>📸 Take a screenshot of your ticket!</p>
          </div>
        )}
      </main>
    </div>
  );
}

export default TicketGenerator;
