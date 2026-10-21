import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { authAxios, backendUrl, isLoggedIn } from '../assets/scripts/utils';

/* ─────────────────────────────────────────────
   Styles
───────────────────────────────────────────── */
const inputStyle = {
  width: '100%', padding: '14px 16px', boxSizing: 'border-box',
  background: 'rgba(255,255,255,0.06)',
  border: '1.5px solid rgba(255,255,255,0.12)',
  borderRadius: '14px', fontSize: '15px', color: 'white',
  outline: 'none', fontFamily: "'Inter','Karla',sans-serif",
  transition: 'border-color 0.2s',
};
const labelSt = {
  display: 'block', fontSize: '11px', fontWeight: '700',
  color: 'rgba(255,255,255,0.5)', marginBottom: '6px', letterSpacing: '0.5px',
};

/* ─────────────────────────────────────────────
   Dynamic Price Badge
───────────────────────────────────────────── */
function PriceBadge({ pricingInfo, vehicleType, baseCarPrice, baseBikePrice }) {
  const badgeColors = {
    '🔴': 'rgba(239,68,68,0.2)',
    '🟠': 'rgba(249,115,22,0.2)',
    '🟡': 'rgba(234,179,8,0.2)',
    '🟢': 'rgba(34,197,94,0.2)',
    '💚': 'rgba(16,185,129,0.2)',
  };
  const emoji = pricingInfo?.label?.slice(0, 2) || '🟢';
  const bgColor = badgeColors[emoji] || 'rgba(97,89,183,0.2)';
  const displayPrice = pricingInfo?.dynamic_price ||
    (vehicleType === 'car' ? baseCarPrice : baseBikePrice);

  return (
    <div style={{
      width: '100%', maxWidth: '480px',
      background: `linear-gradient(135deg, ${bgColor}, rgba(97,89,183,0.15))`,
      border: '1px solid rgba(97,89,183,0.3)',
      borderRadius: '20px', padding: '16px 20px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <p style={{ margin: '0 0 2px', fontSize: '11px', color: 'rgba(255,255,255,0.5)', fontWeight: '700', letterSpacing: '0.5px' }}>
            SMART DYNAMIC PRICE ⚡
          </p>
          <p style={{ margin: 0, fontSize: '30px', fontWeight: '900', color: 'white' }}>
            ₹{displayPrice}
          </p>
          {pricingInfo?.label && (
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'rgba(255,255,255,0.55)', fontWeight: '600' }}>
              {pricingInfo.label}
            </p>
          )}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '38px' }}>{vehicleType === 'car' ? '🚗' : '🛵'}</div>
          {pricingInfo?.savings > 0 && (
            <p style={{ margin: '4px 0 0', fontSize: '11px', color: '#4ade80', fontWeight: '700' }}>
              💚 Save ₹{pricingInfo.savings}
            </p>
          )}
          {pricingInfo?.multiplier > 1 && (
            <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#f87171', fontWeight: '700' }}>
              {pricingInfo.multiplier}x surge
            </p>
          )}
        </div>
      </div>
      {pricingInfo?.occupancy_pct !== undefined && (
        <div style={{ marginTop: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
            <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', fontWeight: '600' }}>LOT OCCUPANCY</span>
            <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', fontWeight: '700' }}>{pricingInfo.occupancy_pct}%</span>
          </div>
          <div style={{ height: '4px', background: 'rgba(255,255,255,0.1)', borderRadius: '99px', overflow: 'hidden' }}>
            <div style={{
              height: '100%', borderRadius: '99px',
              width: `${pricingInfo.occupancy_pct}%`,
              background: pricingInfo.occupancy_pct > 80 ? '#ef4444'
                : pricingInfo.occupancy_pct > 50 ? '#f97316' : '#22c55e',
              transition: 'width 0.5s',
            }} />
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Loyalty Points Redemption Panel
───────────────────────────────────────────── */
function LoyaltyPanel({ loyalty, redeemPoints, setRedeemPoints, finalPrice }) {
  if (!loyalty || loyalty.points === 0) return null;

  const maxRedeemablePoints = Math.min(loyalty.points, Math.floor(finalPrice * 2));
  const discount = Math.min(maxRedeemablePoints * 0.10, finalPrice * 0.2);

  return (
    <div style={{
      width: '100%', maxWidth: '480px',
      background: 'linear-gradient(135deg, rgba(245,158,11,0.12), rgba(251,191,36,0.08))',
      border: '1px solid rgba(245,158,11,0.3)',
      borderRadius: '20px', padding: '18px 20px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
        <span style={{ fontSize: '24px' }}>{loyalty.tier?.icon || '⭐'}</span>
        <div>
          <p style={{ margin: 0, fontSize: '13px', fontWeight: '800', color: '#fbbf24' }}>
            LOYALTY REWARDS – {loyalty.tier?.name || 'Bronze'}
          </p>
          <p style={{ margin: 0, fontSize: '12px', color: 'rgba(255,255,255,0.5)' }}>
            ⭐ {loyalty.points} pts available = ₹{loyalty.rupee_value} value
          </p>
        </div>
      </div>

      <label style={{ ...labelSt, color: 'rgba(255,183,0,0.7)' }}>REDEEM POINTS (1 pt = ₹0.10)</label>
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
        <input
          type="range"
          min="0" max={maxRedeemablePoints} step="10"
          value={redeemPoints}
          onChange={e => setRedeemPoints(Number(e.target.value))}
          style={{ flex: 1, accentColor: '#fbbf24' }}
        />
        <span style={{ fontSize: '14px', fontWeight: '800', color: '#fbbf24', minWidth: '50px' }}>
          {redeemPoints} pts
        </span>
      </div>

      {redeemPoints > 0 && (
        <div style={{
          marginTop: '10px', padding: '10px 14px',
          background: 'rgba(34,197,94,0.15)',
          borderRadius: '10px', border: '1px solid rgba(34,197,94,0.25)',
          display: 'flex', justifyContent: 'space-between',
        }}>
          <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.7)', fontWeight: '600' }}>
            Discount Applied
          </span>
          <span style={{ fontSize: '14px', color: '#4ade80', fontWeight: '800' }}>
            -₹{(redeemPoints * 0.10).toFixed(2)}
          </span>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Waitlist Card (shown when lot is full)
───────────────────────────────────────────── */
function WaitlistCard({ waitlistData, onClose }) {
  return (
    <div style={{
      width: '100%', maxWidth: '480px',
      background: 'rgba(255,255,255,0.04)',
      border: '1px solid rgba(249,115,22,0.4)',
      borderRadius: '24px', padding: '28px 24px',
      backdropFilter: 'blur(16px)', textAlign: 'center',
    }}>
      <div style={{ fontSize: '64px', marginBottom: '12px' }}>⏳</div>
      <h2 style={{ margin: '0 0 8px', fontSize: '22px', fontWeight: '900', color: 'white' }}>
        Added to Waitlist!
      </h2>
      <p style={{ margin: '0 0 20px', fontSize: '14px', color: 'rgba(255,255,255,0.5)' }}>
        The parking lot is currently full. You're in the queue!
      </p>

      <div style={{
        display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px',
      }}>
        {[
          ['Queue Position', `#${waitlistData.queue_position}`, '🏁'],
          ['Est. Wait', `${waitlistData.estimated_wait_minutes} min`, '⏱️'],
        ].map(([label, value, icon]) => (
          <div key={label} style={{
            background: 'rgba(249,115,22,0.12)',
            border: '1px solid rgba(249,115,22,0.25)',
            borderRadius: '14px', padding: '16px',
          }}>
            <div style={{ fontSize: '28px' }}>{icon}</div>
            <p style={{ margin: '6px 0 2px', fontSize: '22px', fontWeight: '900', color: 'white' }}>{value}</p>
            <p style={{ margin: 0, fontSize: '11px', color: 'rgba(255,255,255,0.4)', fontWeight: '700', letterSpacing: '0.5px' }}>{label}</p>
          </div>
        ))}
      </div>

      <div style={{
        background: 'rgba(255,255,255,0.05)', borderRadius: '12px',
        padding: '14px', marginBottom: '20px',
        border: '1px solid rgba(255,255,255,0.08)',
      }}>
        <p style={{ margin: 0, fontSize: '13px', color: 'rgba(255,255,255,0.6)', lineHeight: 1.6 }}>
          {waitlistData.wait_description} <br />
          <strong style={{ color: '#fb923c' }}>We'll notify you when a slot opens up!</strong>
        </p>
      </div>

      <button
        onClick={onClose}
        style={{
          width: '100%', padding: '14px',
          background: 'linear-gradient(135deg, #f97316, #ea580c)',
          color: 'white', border: 'none', borderRadius: '14px',
          fontSize: '15px', fontWeight: '800', cursor: 'pointer',
          boxShadow: '0 6px 20px rgba(249,115,22,0.35)',
        }}
      >
        ← Back to Search
      </button>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Indoor Route Display
───────────────────────────────────────────── */
function RouteDisplay({ route, slotId }) {
  const [step, setStep] = useState(0);
  if (!route || !route.directions) return null;

  return (
    <div style={{
      width: '100%', maxWidth: '480px',
      background: 'rgba(255,255,255,0.04)',
      border: '1px solid rgba(97,89,183,0.3)',
      borderRadius: '24px', padding: '24px',
      backdropFilter: 'blur(16px)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
        <span style={{ fontSize: '28px' }}>🗺️</span>
        <div>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: 'white' }}>
            Indoor Navigation
          </h3>
          <p style={{ margin: 0, fontSize: '12px', color: 'rgba(255,255,255,0.4)' }}>
            Your assigned slot: <strong style={{ color: '#a78bfa' }}>🅿️ {slotId}</strong>
          </p>
        </div>
      </div>

      {/* Mini grid map */}
      <div style={{
        background: 'rgba(0,0,0,0.3)', borderRadius: '14px',
        padding: '16px', marginBottom: '16px',
        display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: '4px',
      }}>
        {Array.from({ length: 15 }, (_, i) => {
          const waypt = route.waypoints || [];
          const isPath = waypt.some(w => w.col % 5 === i % 5);
          const isSlot = i === 14;
          const isStart = i === 7;
          return (
            <div key={i} style={{
              height: '28px', borderRadius: '6px',
              background: isSlot ? 'rgba(167,139,250,0.6)'
                : isStart ? 'rgba(34,197,94,0.6)'
                  : isPath ? 'rgba(97,89,183,0.3)'
                    : 'rgba(255,255,255,0.05)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '10px',
            }}>
              {isStart ? '🚗' : isSlot ? '🅿️' : ''}
            </div>
          );
        })}
      </div>

      {/* Step-by-step directions */}
      <div>
        {route.directions.map((dir, i) => (
          <div
            key={i}
            onClick={() => setStep(i)}
            style={{
              display: 'flex', alignItems: 'center', gap: '12px',
              padding: '10px 12px', borderRadius: '10px', marginBottom: '6px',
              background: step === i ? 'rgba(97,89,183,0.2)' : 'transparent',
              border: step === i ? '1px solid rgba(97,89,183,0.35)' : '1px solid transparent',
              cursor: 'pointer', transition: 'all 0.2s',
            }}
          >
            <div style={{
              width: '24px', height: '24px', borderRadius: '50%', flexShrink: 0,
              background: step === i ? 'rgba(97,89,183,0.8)' : 'rgba(255,255,255,0.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '11px', fontWeight: '800', color: 'white',
            }}>
              {i + 1}
            </div>
            <span style={{
              fontSize: '13px', color: step === i ? 'white' : 'rgba(255,255,255,0.6)',
              fontWeight: step === i ? '700' : '500',
            }}>
              {dir}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Booking Ticket Preview
───────────────────────────────────────────── */
function TicketPreview({ ticket, parkingName, slotId, onPay }) {
  return (
    <div style={{
      width: '100%', maxWidth: '480px',
      background: 'rgba(255,255,255,0.04)',
      border: '1px solid rgba(97,89,183,0.3)',
      borderRadius: '24px', padding: '28px 24px',
      backdropFilter: 'blur(16px)', textAlign: 'center',
    }}>
      <div style={{
        background: 'linear-gradient(135deg, rgba(203,140,197,0.2), rgba(97,89,183,0.2))',
        borderRadius: '14px', padding: '16px', marginBottom: '20px',
        border: '1px solid rgba(97,89,183,0.2)',
      }}>
        <p style={{ margin: '0 0 4px', fontSize: '11px', color: 'rgba(255,255,255,0.5)', fontWeight: '700', letterSpacing: '1px' }}>
          🎫 PARKING TICKET
        </p>
        <h2 style={{ margin: '0 0 6px', fontSize: '18px', fontWeight: '900', color: 'white' }}>
          {parkingName}
        </h2>
        {slotId && (
          <div style={{
            display: 'inline-block', padding: '6px 16px',
            background: 'rgba(167,139,250,0.25)',
            border: '1px solid rgba(167,139,250,0.4)',
            borderRadius: '99px', marginTop: '4px',
          }}>
            <span style={{ fontSize: '14px', fontWeight: '800', color: '#a78bfa' }}>
              🅿️ Slot {slotId}
            </span>
          </div>
        )}
      </div>

      {[
        ['👤 Name', ticket.name],
        ['🚘 Vehicle', ticket.vehicleNo],
        ['📅 Date', ticket.date],
        ['⏰ Arrival', ticket.slot],
        ['💰 Amount', `₹${ticket.price}`],
        ['🏷️ Price Type', ticket.priceLabel || 'Standard'],
      ].map(([label, value]) => value ? (
        <div key={label} style={{
          display: 'flex', justifyContent: 'space-between',
          padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.06)',
        }}>
          <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px', fontWeight: '600' }}>{label}</span>
          <span style={{ color: 'white', fontSize: '13px', fontWeight: '700' }}>{value}</span>
        </div>
      ) : null)}

      {ticket.discountApplied > 0 && (
        <div style={{
          display: 'flex', justifyContent: 'space-between',
          padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.06)',
        }}>
          <span style={{ color: 'rgba(74,222,128,0.8)', fontSize: '13px', fontWeight: '600' }}>⭐ Loyalty Discount</span>
          <span style={{ color: '#4ade80', fontSize: '13px', fontWeight: '700' }}>-₹{ticket.discountApplied}</span>
        </div>
      )}

      <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center' }}>
        <div style={{ padding: '16px', background: 'white', borderRadius: '16px' }}>
          <QRCodeCanvas value={`PARK-${ticket.bookingId || ticket.qrCode}-${slotId || 'XX'}`} size={120} />
        </div>
      </div>
      <p style={{ margin: '10px 0 20px', fontSize: '12px', color: 'rgba(255,255,255,0.35)' }}>
        Ticket ID: #{ticket.bookingId || ticket.qrCode} • Slot: {slotId || '—'}
      </p>

      <button
        onClick={onPay}
        style={{
          width: '100%', padding: '15px',
          background: 'linear-gradient(135deg, #22c55e, #16a34a)',
          color: 'white', border: 'none', borderRadius: '14px',
          fontSize: '16px', fontWeight: '800', cursor: 'pointer',
          boxShadow: '0 6px 24px rgba(34,197,94,0.35)',
        }}
        onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
        onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
      >
        💳 Make Payment ₹{ticket.price}
      </button>
      <p style={{ margin: '12px 0 0', fontSize: '12px', color: 'rgba(255,255,255,0.35)' }}>
        📸 Screenshot this ticket for gate entry
      </p>
    </div>
  );
}


/* ─────────────────────────────────────────────
   Main BookingForm Component
───────────────────────────────────────────── */
function BookingForm() {
  const location = useLocation();
  const navigate = useNavigate();
  const { id, carPrice, bikePrice, parkingName } = location.state || {};

  const [userName, setUserName] = useState('');
  const [timeSlot, setTimeSlot] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [vehicleType, setVehicleType] = useState('car');
  const [redeemPoints, setRedeemPoints] = useState(0);
  const [loading, setLoading] = useState(false);

  const [pricingInfo, setPricingInfo] = useState(null);
  const [loyalty, setLoyalty] = useState(null);
  const [ticket, setTicket] = useState(null);
  const [route, setRoute] = useState(null);
  const [waitlistData, setWaitlistData] = useState(null);

  const basePrice = vehicleType === 'car' ? carPrice : bikePrice;
  const finalPrice = pricingInfo?.dynamic_price || basePrice;
  const discountedPrice = Math.max(0, finalPrice - (redeemPoints * 0.10)).toFixed(2);

  // Fetch dynamic pricing on mount and when vehicle type changes
  useEffect(() => {
    if (!id) return;
    authAxios.get(`${backendUrl()}/ai/dynamic-price?parking_id=${id}&vehicle_type=${vehicleType}`)
      .then(r => setPricingInfo(r.data.pricing)).catch(() => setPricingInfo(null));
  }, [id, vehicleType]);

  // Fetch loyalty points
  useEffect(() => {
    authAxios.get(`${backendUrl()}/loyalty`)
      .then(r => setLoyalty(r.data.loyalty))
      .catch(() => setLoyalty(null));
  }, []);

  const handleBook = async () => {
    if (!isLoggedIn()) {
      alert('Please log in to book a slot.');
      navigate('/register-user');
      return;
    }
    if (!userName || !timeSlot || !vehicleNo) {
      alert('Please fill all fields: Name, Arrival Time, and Vehicle Number.');
      return;
    }
    setLoading(true);
    try {
      const res = await authAxios.post(`${backendUrl()}/requestBooking`, {
        parking_id: id,
        vehicle_type: vehicleType,
        vehicle_num: vehicleNo,
        slot_timing: timeSlot,
        redeem_points: redeemPoints,
      });

      const data = res.data;

      if (data.waitlisted) {
        setWaitlistData(data);
      } else {
        const slotId = data.slot_id;
        setTicket({
          bookingId: data.booking_id,
          qrCode: data.booking_id,
          name: userName,
          date: new Date().toLocaleString(),
          slot: timeSlot,
          vehicleNo,
          slotId,
          price: data.dynamic_price || discountedPrice,
          priceLabel: data.price_label,
          discountApplied: data.discount_applied || 0,
        });
        setRoute(data.route || null);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Booking failed. Please try again.';
      alert(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0f0e17 0%, #1a1033 50%, #0f0e17 100%)',
      fontFamily: "'Inter','Karla',sans-serif",
      position: 'relative', overflow: 'hidden',
    }}>
      {/* Ambient glows */}
      <div style={{ position: 'absolute', top: '-80px', right: '-80px', width: '320px', height: '320px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(97,89,183,0.25) 0%, transparent 70%)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', bottom: '-100px', left: '-80px', width: '280px', height: '280px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(203,140,197,0.15) 0%, transparent 70%)', pointerEvents: 'none' }} />

      {/* Header */}
      <header style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '20px 24px' }}>
        <button onClick={() => navigate(-1)} style={{
          background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: '10px', padding: '8px 14px', cursor: 'pointer',
          color: 'rgba(255,255,255,0.7)', fontSize: '16px',
        }}>←</button>
        <div>
          <h1 style={{ margin: 0, fontSize: '20px', fontWeight: '800', color: 'white', letterSpacing: '-0.5px' }}>
            Book a Slot
          </h1>
          {parkingName && (
            <p style={{ margin: 0, fontSize: '13px', color: 'rgba(255,255,255,0.4)' }}>
              at {parkingName}
            </p>
          )}
        </div>
        {loyalty && (
          <div style={{
            marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '6px',
            background: 'rgba(251,191,36,0.12)', borderRadius: '10px', padding: '6px 12px',
            border: '1px solid rgba(251,191,36,0.25)',
          }}>
            <span style={{ fontSize: '14px' }}>{loyalty.tier?.icon || '⭐'}</span>
            <span style={{ fontSize: '11px', color: '#fbbf24', fontWeight: '700' }}>
              {loyalty.points} pts
            </span>
          </div>
        )}
      </header>

      <main style={{ padding: '0 20px 60px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>

        {/* Waitlist state */}
        {waitlistData ? (
          <WaitlistCard waitlistData={waitlistData} onClose={() => navigate('/search')} />
        ) : ticket ? (
          <>
            <TicketPreview
              ticket={ticket}
              parkingName={parkingName}
              slotId={ticket.slotId}
              onPay={() => navigate('/pay', {
                state: {
                  bookingId: ticket.bookingId,
                  amount: ticket.price,
                  finalAmount: parseFloat(discountedPrice),
                  discount_applied: ticket.discountApplied,
                  dynamic_price: ticket.price,
                  slotId: ticket.slotId,
                  parkingName,
                  userName,
                  vehicleNum: ticket.vehicleNo,
                  route: route,
                },
              })}
            />
            {route && <RouteDisplay route={route} slotId={ticket.slotId} />}
          </>
        ) : (
          <>
            {/* Dynamic Price Badge */}
            <PriceBadge
              pricingInfo={pricingInfo}
              vehicleType={vehicleType}
              baseCarPrice={carPrice}
              baseBikePrice={bikePrice}
            />

            {/* Loyalty Panel */}
            <LoyaltyPanel
              loyalty={loyalty}
              redeemPoints={redeemPoints}
              setRedeemPoints={setRedeemPoints}
              finalPrice={finalPrice}
            />

            {/* Form Card */}
            <div style={{
              width: '100%', maxWidth: '480px',
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '24px', padding: '28px 24px',
              backdropFilter: 'blur(16px)',
            }}>
              {/* Vehicle Toggle */}
              <div style={{ marginBottom: '20px' }}>
                <label style={{ ...labelSt, marginBottom: '10px' }}>VEHICLE TYPE</label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  {[
                    { val: 'car', label: '🚗 Car', price: carPrice },
                    { val: 'bike', label: '🛵 Bike', price: bikePrice },
                  ].map(({ val, label, price }) => (
                    <button
                      key={val}
                      onClick={() => setVehicleType(val)}
                      style={{
                        flex: 1, padding: '12px',
                        background: vehicleType === val
                          ? 'linear-gradient(135deg, #CB8CC5, #6159B7)'
                          : 'rgba(255,255,255,0.06)',
                        border: vehicleType === val ? 'none' : '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px', color: 'white',
                        fontSize: '14px', fontWeight: '700', cursor: 'pointer',
                        transition: 'all 0.2s',
                        boxShadow: vehicleType === val ? '0 4px 16px rgba(97,89,183,0.4)' : 'none',
                      }}
                    >
                      {label}
                      <br />
                      <span style={{ fontSize: '12px', opacity: 0.7 }}>₹{price}/hr</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Name */}
              <div style={{ marginBottom: '16px' }}>
                <label style={labelSt}>YOUR NAME</label>
                <input type="text" placeholder="Enter your name" value={userName}
                  onChange={e => setUserName(e.target.value)}
                  style={inputStyle}
                  onFocus={e => e.target.style.borderColor = 'rgba(97,89,183,0.8)'}
                  onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.12)'} />
              </div>

              {/* Vehicle Number */}
              <div style={{ marginBottom: '16px' }}>
                <label style={labelSt}>VEHICLE NUMBER</label>
                <input type="text" placeholder="e.g. MH 12 AB 1234" value={vehicleNo}
                  onChange={e => setVehicleNo(e.target.value.toUpperCase())}
                  style={{ ...inputStyle, textTransform: 'uppercase', letterSpacing: '1px' }}
                  onFocus={e => e.target.style.borderColor = 'rgba(97,89,183,0.8)'}
                  onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.12)'} />
              </div>

              {/* Arrival Time */}
              <div style={{ marginBottom: '24px' }}>
                <label style={labelSt}>ARRIVAL TIME</label>
                <input type="time" value={timeSlot} onChange={e => setTimeSlot(e.target.value)}
                  min="08:00" max="20:00"
                  style={{ ...inputStyle, colorScheme: 'dark' }}
                  onFocus={e => e.target.style.borderColor = 'rgba(97,89,183,0.8)'}
                  onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.12)'} />
              </div>

              {/* Price Summary */}
              {redeemPoints > 0 && (
                <div style={{
                  padding: '12px 16px', borderRadius: '12px',
                  background: 'rgba(34,197,94,0.08)',
                  border: '1px solid rgba(34,197,94,0.2)',
                  marginBottom: '16px',
                  display: 'flex', justifyContent: 'space-between',
                }}>
                  <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.6)', fontWeight: '600' }}>
                    Final Amount (after discount)
                  </span>
                  <span style={{ fontSize: '16px', color: '#4ade80', fontWeight: '900' }}>
                    ₹{discountedPrice}
                  </span>
                </div>
              )}

              <button
                onClick={handleBook}
                disabled={loading}
                style={{
                  width: '100%', padding: '15px',
                  background: loading
                    ? 'rgba(97,89,183,0.3)'
                    : 'linear-gradient(135deg, #CB8CC5, #6159B7)',
                  color: loading ? 'rgba(255,255,255,0.4)' : 'white',
                  border: 'none', borderRadius: '14px',
                  fontSize: '16px', fontWeight: '800',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  boxShadow: loading ? 'none' : '0 6px 24px rgba(97,89,183,0.4)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                }}
              >
                {loading ? (
                  <>
                    <span style={{ display: 'inline-block', animation: 'spin 1s linear infinite' }}>⚙️</span>
                    Processing with AI...
                  </>
                ) : (
                  '⚡ Book Smart Slot →'
                )}
              </button>
            </div>
          </>
        )}
      </main>

      <style>{`@keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }`}</style>
    </div>
  );
}

export default BookingForm;
