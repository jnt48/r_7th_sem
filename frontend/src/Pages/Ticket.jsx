import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { QRCodeCanvas } from "qrcode.react";
import axios from 'axios';
import { backendUrl } from '../assets/scripts/utils';

export default function SmartTicket() {
  const location = useLocation();
  const navigate = useNavigate();

  // Support data passed via navigation state or default fallback
  const navState = location.state || {};
  const [ticketData, setTicketData] = useState({
    bookingId: navState.bookingId || 'PKG-' + Math.floor(100000 + Math.random() * 900000),
    userName: navState.userName || 'Driver / Guest',
    parkingName: navState.parkingName || 'Central Smart Parking Plaza',
    vehicleNum: navState.vehicleNum || 'MH12AB1234',
    slotId: navState.slotId || 'A-4',
    amount: navState.amount || '60.00',
    date: navState.date || new Date().toLocaleString(),
    timeSlot: navState.timeSlot || '2 Hours Valid',
  });

  const [routeInfo, setRouteInfo] = useState(null);
  const [activeStep, setActiveStep] = useState(0);
  const [isNavigating, setIsNavigating] = useState(true);
  const [carProgress, setCarProgress] = useState(0);
  const canvasRef = useRef(null);

  // Fetch AI indoor navigation route for this slot
  useEffect(() => {
    const slot = ticketData.slotId || 'A-4';
    axios.get(`${backendUrl()}/ai/route?slot_id=${slot}`)
      .then(res => {
        setRouteInfo(res.data);
      })
      .catch(() => {
        // Fallback indoor route
        setRouteInfo({
          slot_id: slot,
          entrance: [0, 0],
          target_slot: [120, 80],
          total_distance_meters: 65,
          estimated_walk_seconds: 45,
          directions: [
            `Enter via Gate 1 (ANPR Camera Active)`,
            `Proceed straight along Central Aisle for 35m`,
            `Turn Right into Zone ${slot.charAt(0)}`,
            `Pull into designated Bay #${slot}`
          ],
          waypoints: [
            { x: 30, y: 30 },
            { x: 180, y: 30 },
            { x: 180, y: 150 },
            { x: 320, y: 150 }
          ]
        });
      });
  }, [ticketData.slotId]);

  // Car animation loop on canvas
  useEffect(() => {
    let animId;
    let progress = 0;
    const interval = setInterval(() => {
      progress = (progress + 0.008) % 1;
      setCarProgress(progress);
    }, 30);
    return () => clearInterval(interval);
  }, []);

  // Draw indoor route canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    // Clear background
    ctx.fillStyle = '#0f111a';
    ctx.fillRect(0, 0, width, height);

    // Draw parking lot grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Draw Parking Bays (Rows of slots)
    const bays = [
      { id: 'A-1', x: 260, y: 40, taken: true },
      { id: 'A-2', x: 260, y: 80, taken: true },
      { id: 'A-3', x: 260, y: 120, taken: true },
      { id: 'A-4', x: 260, y: 160, isTarget: true },
      { id: 'B-1', x: 80, y: 90, taken: true },
      { id: 'B-2', x: 80, y: 130, taken: false },
      { id: 'B-3', x: 80, y: 170, taken: true },
    ];

    bays.forEach(bay => {
      ctx.lineWidth = 1.5;
      if (bay.isTarget) {
        ctx.fillStyle = 'rgba(167, 139, 250, 0.25)';
        ctx.strokeStyle = '#a78bfa';
      } else if (bay.taken) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.15)';
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.4)';
      } else {
        ctx.fillStyle = 'rgba(34, 197, 94, 0.1)';
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.4)';
      }

      ctx.fillRect(bay.x, bay.y, 60, 32);
      ctx.strokeRect(bay.x, bay.y, 60, 32);

      ctx.fillStyle = bay.isTarget ? '#c4b5fd' : bay.taken ? '#f87171' : '#4ade80';
      ctx.font = 'bold 10px Inter, sans-serif';
      ctx.fillText(bay.id, bay.x + 8, bay.y + 20);
      if (bay.isTarget) {
        ctx.fillText('★ YOURS', bay.x + 8, bay.y + 30);
      }
    });

    // Draw Route Path
    const waypoints = [
      { x: 30, y: 35 },
      { x: 200, y: 35 },
      { x: 200, y: 175 },
      { x: 260, y: 175 },
    ];

    // Path Glow
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.3)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(waypoints[0].x, waypoints[0].y);
    waypoints.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.stroke();

    // Center Path Line
    ctx.strokeStyle = '#a78bfa';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(waypoints[0].x, waypoints[0].y);
    waypoints.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.stroke();
    ctx.setLineDash([]);

    // Entrance Gate Marker
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(30, 35, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.fillText('ENTRY', 18, 22);

    // Reserved Slot Target Pulse Beacon
    ctx.fillStyle = 'rgba(167, 139, 250, 0.4)';
    ctx.beginPath();
    ctx.arc(290, 175, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a78bfa';
    ctx.beginPath();
    ctx.arc(290, 175, 6, 0, Math.PI * 2);
    ctx.fill();

    // Animated Car position along waypoints
    let totalLength = 0;
    const segmentLengths = [];
    for (let i = 0; i < waypoints.length - 1; i++) {
      const dx = waypoints[i + 1].x - waypoints[i].x;
      const dy = waypoints[i + 1].y - waypoints[i].y;
      const len = Math.sqrt(dx * dx + dy * dy);
      segmentLengths.push(len);
      totalLength += len;
    }

    const targetDist = carProgress * totalLength;
    let accumulated = 0;
    let carX = waypoints[0].x;
    let carY = waypoints[0].y;

    for (let i = 0; i < segmentLengths.length; i++) {
      if (accumulated + segmentLengths[i] >= targetDist) {
        const segProgress = (targetDist - accumulated) / segmentLengths[i];
        carX = waypoints[i].x + (waypoints[i + 1].x - waypoints[i].x) * segProgress;
        carY = waypoints[i].y + (waypoints[i + 1].y - waypoints[i].y) * segProgress;
        break;
      }
      accumulated += segmentLengths[i];
    }

    // Draw Animated Vehicle 🚗
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(carX, carY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

  }, [carProgress, ticketData.slotId]);

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0a0915 0%, #17122b 50%, #0a0915 100%)',
      fontFamily: "'Inter', 'Karla', sans-serif",
      color: 'white',
      padding: '24px 16px 60px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
    }}>
      {/* Top Header */}
      <div style={{ width: '100%', maxWidth: '540px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <button
          onClick={() => navigate('/parkings-cards')}
          style={{
            background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)',
            color: 'white', borderRadius: '12px', padding: '8px 14px', fontSize: '13px', fontWeight: '700',
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px'
          }}
        >
          ← Back
        </button>
        <span style={{ fontSize: '12px', color: '#a78bfa', fontWeight: '800', letterSpacing: '1px' }}>
          PARK-N-GO DIGITAL PASS
        </span>
        <button
          onClick={() => window.print()}
          style={{
            background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)',
            color: 'white', borderRadius: '12px', padding: '8px 14px', fontSize: '13px', fontWeight: '700',
            cursor: 'pointer'
          }}
        >
          🖨️ Print
        </button>
      </div>

      {/* Main Digital Ticket Card */}
      <div style={{
        width: '100%', maxWidth: '540px',
        background: 'rgba(25, 20, 48, 0.85)',
        backdropFilter: 'blur(20px)',
        borderRadius: '28px',
        border: '1px solid rgba(167, 139, 250, 0.25)',
        boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
        overflow: 'hidden',
        marginBottom: '24px',
      }}>
        {/* Ticket Header Banner */}
        <div style={{
          background: 'linear-gradient(135deg, rgba(203,140,197,0.3) 0%, rgba(97,89,183,0.4) 100%)',
          padding: '20px 24px',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(34,197,94,0.2)', border: '1px solid rgba(34,197,94,0.4)', borderRadius: '20px', padding: '3px 10px', marginBottom: '6px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#4ade80' }} />
              <span style={{ fontSize: '10px', fontWeight: '800', color: '#4ade80' }}>CONFIRMED ENTRY</span>
            </div>
            <h2 style={{ fontSize: '18px', fontWeight: '900', margin: 0, color: 'white' }}>
              {ticketData.parkingName}
            </h2>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.5)', fontWeight: '700' }}>ASSIGNED SLOT</span>
            <div style={{
              fontSize: '24px', fontWeight: '900', color: '#fbbf24',
              background: 'rgba(251,191,36,0.15)', borderRadius: '12px',
              padding: '4px 12px', border: '1px solid rgba(251,191,36,0.3)'
            }}>
              🅿️ {ticketData.slotId}
            </div>
          </div>
        </div>

        {/* Ticket Details Body */}
        <div style={{ padding: '24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
            <div>
              <p style={{ margin: '0 0 2px', fontSize: '11px', color: 'rgba(255,255,255,0.45)', fontWeight: '700' }}>VEHICLE NUMBER</p>
              <p style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: 'white' }}>{ticketData.vehicleNum}</p>
            </div>
            <div>
              <p style={{ margin: '0 0 2px', fontSize: '11px', color: 'rgba(255,255,255,0.45)', fontWeight: '700' }}>DRIVER / NAME</p>
              <p style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: 'white' }}>{ticketData.userName}</p>
            </div>
            <div>
              <p style={{ margin: '0 0 2px', fontSize: '11px', color: 'rgba(255,255,255,0.45)', fontWeight: '700' }}>CHECK-IN TIME</p>
              <p style={{ margin: 0, fontSize: '13px', fontWeight: '700', color: 'rgba(255,255,255,0.85)' }}>{ticketData.date}</p>
            </div>
            <div>
              <p style={{ margin: '0 0 2px', fontSize: '11px', color: 'rgba(255,255,255,0.45)', fontWeight: '700' }}>AMOUNT PAID</p>
              <p style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#4ade80' }}>₹{ticketData.amount} (Paid)</p>
            </div>
          </div>

          {/* QR Code Container with ANPR Optical Pass */}
          <div style={{
            background: 'rgba(255,255,255,0.04)',
            borderRadius: '20px',
            padding: '16px',
            border: '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
          }}>
            <div style={{ background: 'white', padding: '10px', borderRadius: '14px', flexShrink: 0 }}>
              <QRCodeCanvas value={`PARKING_PASS_${ticketData.bookingId}_SLOT_${ticketData.slotId}`} size={110} />
            </div>
            <div>
              <div style={{ fontSize: '13px', fontWeight: '800', color: 'white', marginBottom: '4px' }}>
                Automated Gate Pass
              </div>
              <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)', margin: '0 0 8px', lineHeight: 1.4 }}>
                Show this QR at the barrier, or drive through: camera ANPR will auto-scan plate <strong>{ticketData.vehicleNum}</strong>.
              </p>
              <span style={{ fontSize: '11px', fontFamily: 'monospace', color: '#a78bfa', background: 'rgba(167,139,250,0.15)', padding: '2px 6px', borderRadius: '4px' }}>
                REF: {ticketData.bookingId}
              </span>
            </div>
          </div>
        </div>

        {/* Perforated Divider */}
        <div style={{ position: 'relative', height: '1px', background: 'rgba(255,255,255,0.1)', margin: '0 12px' }}>
          <div style={{ position: 'absolute', left: '-20px', top: '-10px', width: '20px', height: '20px', borderRadius: '50%', background: '#0a0915' }} />
          <div style={{ position: 'absolute', right: '-20px', top: '-10px', width: '20px', height: '20px', borderRadius: '50%', background: '#0a0915' }} />
        </div>

        {/* ── Interactive Turn-by-Turn Indoor Route Map ── */}
        <div style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '18px' }}>🗺️</span>
              <span style={{ fontSize: '14px', fontWeight: '800', color: 'white' }}>Indoor Pathfinding to Bay #{ticketData.slotId}</span>
            </div>
            <span style={{ fontSize: '11px', color: '#4ade80', fontWeight: '700' }}>
              {routeInfo?.total_distance_meters || 65}m · ~{routeInfo?.estimated_walk_seconds || 45}s
            </span>
          </div>

          {/* Animated Canvas */}
          <div style={{ borderRadius: '16px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.12)', marginBottom: '16px' }}>
            <canvas ref={canvasRef} width={490} height={220} style={{ width: '100%', display: 'block' }} />
          </div>

          {/* Turn-by-turn directions */}
          {routeInfo?.directions && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {routeInfo.directions.map((dir, idx) => (
                <div
                  key={idx}
                  onClick={() => setActiveStep(idx)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '10px',
                    padding: '8px 12px', borderRadius: '10px',
                    background: activeStep === idx ? 'rgba(167,139,250,0.2)' : 'rgba(255,255,255,0.03)',
                    border: activeStep === idx ? '1px solid rgba(167,139,250,0.4)' : '1px solid transparent',
                    cursor: 'pointer', transition: 'all 0.15s'
                  }}
                >
                  <div style={{
                    width: '20px', height: '20px', borderRadius: '50%',
                    background: activeStep === idx ? '#a78bfa' : 'rgba(255,255,255,0.1)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '10px', fontWeight: '800', color: 'white', flexShrink: 0
                  }}>
                    {idx + 1}
                  </div>
                  <span style={{ fontSize: '12px', color: activeStep === idx ? 'white' : 'rgba(255,255,255,0.7)', fontWeight: activeStep === idx ? '700' : '500' }}>
                    {dir}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div style={{ width: '100%', maxWidth: '540px', display: 'flex', gap: '12px' }}>
        <button
          onClick={() => navigate('/parkings-cards')}
          style={{
            flex: 1, padding: '14px',
            background: 'linear-gradient(135deg, #CB8CC5, #6159B7)',
            color: 'white', border: 'none', borderRadius: '14px',
            fontSize: '14px', fontWeight: '800', cursor: 'pointer',
            boxShadow: '0 6px 20px rgba(97,89,183,0.3)',
          }}
        >
          🚗 Search Another Parking
        </button>
        <button
          onClick={() => navigate('/loyalty')}
          style={{
            flex: 1, padding: '14px',
            background: 'rgba(255,255,255,0.08)',
            color: 'white', border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: '14px', fontSize: '14px', fontWeight: '800', cursor: 'pointer'
          }}
        >
          ⭐ View Loyalty Points
        </button>
      </div>
    </div>
  );
}
