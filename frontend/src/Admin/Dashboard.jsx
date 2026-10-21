import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { getCSRFToken, backendUrl, authAxios, clearTokens } from '../assets/scripts/utils';
import logo from '../assets/logo.png';

const Dashboard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'bookings' | 'vision' | 'anpr'
  const [menuOpen, setMenuOpen] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [toast, setToast] = useState(null);

  // Facility Details
  const [parkingDetails, setParkingDetails] = useState({
    id: '',
    name: '',
    owner: '',
    address: '',
    contact: '',
    city: '',
    state: '',
    pincode: '',
    car_price: 50,
    bike_price: 20,
  });

  const [filledSpots, setFilledSpots] = useState(0);
  const [totalCapacity, setTotalCapacity] = useState(0);

  // Bookings
  const [bookings, setBookings] = useState({
    newRequests: [],
    current: [],
    completed: [],
  });

  // Vision / RTSP State
  const [streamStatus, setStreamStatus] = useState({
    active_cameras: 0,
    cameras: {},
    rabbitmq_connected: false,
  });
  const [rtspUrl, setRtspUrl] = useState('model/ParkingLot.jpg');
  const [streamLoading, setStreamLoading] = useState(false);
  const [streamTick, setStreamTick] = useState(Date.now());

  // ANPR Scanner State
  const [anprPlateInput, setAnprPlateInput] = useState('');
  const [anprResult, setAnprResult] = useState(null);
  const [anprLoading, setAnprLoading] = useState(false);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    fetchParkingDetails();
    fetchBookings();
    fetchStreamStatus();
  }, []);

  // Live camera stream frame polling when active
  useEffect(() => {
    if (streamStatus.active_cameras <= 0 || activeTab !== 'vision') return;
    const interval = setInterval(() => {
      setStreamTick(Date.now());
    }, 1200);
    return () => clearInterval(interval);
  }, [streamStatus.active_cameras, activeTab]);

  // Auto-refresh interval
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchBookings();
      fetchStreamStatus();
    }, 15000);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  const fetchParkingDetails = () => {
    axios.get(`${backendUrl()}/getParking?mode=id`, {
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': getCSRFToken(),
      },
      withCredentials: true,
    }).then((response) => {
      setParkingDetails({
        id: response.data.id,
        name: response.data.name || 'Park-N-Go Facility',
        owner: response.data.owner_name,
        address: response.data.address,
        contact: response.data.contact,
        city: response.data.city,
        state: response.data.state,
        pincode: response.data.pincode,
        car_price: response.data.car_price || 50,
        bike_price: response.data.bike_price || 20,
      });
      setTotalCapacity(response.data.total_slots || 100);
    }).catch((error) => {
      console.warn('Failed to fetch parking details:', error);
    });
  };

  const fetchBookings = () => {
    axios.get(`${backendUrl()}/getBooking`, {
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': getCSRFToken(),
      },
      withCredentials: true,
    }).then((response) => {
      const data = response.data.bookings || [];
      const newReqs = [];
      const curr = [];
      const comp = [];
      let currentFilled = 0;

      data.forEach((b) => {
        if (b.status === 'pending') {
          newReqs.push(b);
        } else if (b.status === 'Approved' || b.status === 'confirmed' || b.status === 'active') {
          curr.push(b);
          currentFilled += 1;
        } else {
          comp.push(b);
        }
      });

      setBookings({
        newRequests: newReqs,
        current: curr,
        completed: comp,
      });
      setFilledSpots(currentFilled);
    }).catch((err) => console.error('Error fetching bookings:', err));
  };

  const fetchStreamStatus = () => {
    authAxios.get(`${backendUrl()}/ai/stream/status`)
      .then((res) => {
        if (res.data) setStreamStatus(res.data);
      })
      .catch(() => {});
  };

  const handleBookingAction = (bookingId, action) => {
    axios.post(`${backendUrl()}/modifyBooking`, {
      booking_id: bookingId,
      action: action,
    }, {
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': getCSRFToken(),
      },
      withCredentials: true,
    }).then(() => {
      showToast(`Booking ${action === 'approve' ? 'Approved' : 'Cancelled'} successfully!`);
      fetchBookings();
    }).catch((err) => {
      console.error(err);
      showToast('Action failed. Please try again.', 'error');
    });
  };

  const handleStartStream = () => {
    setStreamLoading(true);
    authAxios.post(`${backendUrl()}/ai/stream/start`, {
      camera_id: 0,
      source: rtspUrl || 'model/ParkingLot.jpg',
      parking_id: parkingDetails.id || 1,
      frame_interval: 0.5,
    }).then((res) => {
      setStreamLoading(false);
      showToast(res.data.message || 'Vision Stream Worker started!');
      setStreamStatus((prev) => ({ ...prev, active_cameras: 1 }));
      setStreamTick(Date.now());
      fetchStreamStatus();
    }).catch((err) => {
      setStreamLoading(false);
      showToast('Could not start stream. Check RTSP source.', 'error');
    });
  };

  const handleStopStream = () => {
    setStreamLoading(true);
    authAxios.post(`${backendUrl()}/ai/stream/stop`, { camera_id: 0 })
      .then((res) => {
        setStreamLoading(false);
        showToast(res.data.message || 'Vision Stream Worker stopped.');
        setStreamStatus((prev) => ({ ...prev, active_cameras: 0 }));
        fetchStreamStatus();
      }).catch(() => {
        setStreamLoading(false);
        showToast('Error stopping stream.', 'error');
      });
  };

  const handleRunAnpr = (plateOverride = null) => {
    const targetPlate = plateOverride || anprPlateInput;
    if (!targetPlate.trim()) {
      showToast('Please enter or select a vehicle plate number.', 'error');
      return;
    }
    setAnprLoading(true);
    authAxios.post(`${backendUrl()}/ai/anpr`, { plate_number: targetPlate })
      .then((res) => {
        setAnprLoading(false);
        setAnprResult(res.data);
        if (res.data.gate_action === 'OPEN') {
          showToast(`Access GRANTED for ${res.data.plate_number}! Gate Opened.`);
          fetchBookings();
        } else {
          showToast(`Access HOLD: ${res.data.message}`, 'error');
        }
      })
      .catch((err) => {
        setAnprLoading(false);
        const msg = err.response?.data?.message || 'ANPR scan failed';
        showToast(msg, 'error');
      });
  };

  const logout = () => {
    clearTokens();
    axios.post(`${backendUrl()}/logout`, {}, {
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': getCSRFToken(),
      },
      withCredentials: true,
    }).finally(() => {
      navigate('/admin/login');
    });
  };

  const filledPercentage = totalCapacity > 0 ? Math.min(100, Math.round((filledSpots / totalCapacity) * 100)) : 0;
  const remainingSpots = Math.max(0, totalCapacity - filledSpots);
  const estimatedRevenue = bookings.current.reduce((sum, b) => sum + (parseFloat(b.amount) || parkingDetails.car_price || 50), 0);

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #090812 0%, #130f28 50%, #090812 100%)',
      color: '#f8fafc',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      position: 'relative',
      overflowX: 'hidden',
    }}>
      {/* Background radial glow accents */}
      <div style={{ position: 'fixed', top: '-150px', right: '-150px', width: '500px', height: '500px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(97,89,183,0.18) 0%, transparent 70%)', pointerEvents: 'none' }} />
      <div style={{ position: 'fixed', bottom: '-150px', left: '-150px', width: '500px', height: '500px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(203,140,197,0.12) 0%, transparent 70%)', pointerEvents: 'none' }} />

      {/* Floating Toast Notification */}
      {toast && (
        <div style={{
          position: 'fixed', top: '24px', left: '50%', transform: 'translateX(-50%)',
          zIndex: 10000,
          background: toast.type === 'error' ? 'rgba(239,68,68,0.92)' : 'rgba(34,197,94,0.92)',
          backdropFilter: 'blur(16px)',
          color: 'white', padding: '12px 24px', borderRadius: '16px',
          boxShadow: '0 12px 36px rgba(0,0,0,0.4)',
          fontWeight: '700', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px',
          animation: 'fadeInDown 0.3s ease',
        }}>
          <span>{toast.type === 'error' ? '⚠️' : '✅'}</span>
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header style={{
        background: 'rgba(15,14,26,0.75)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        position: 'sticky', top: 0, zIndex: 50,
        padding: '14px 28px',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '42px', height: '42px', borderRadius: '12px',
            background: 'linear-gradient(135deg, rgba(203,140,197,0.3), rgba(97,89,183,0.3))',
            border: '1px solid rgba(255,255,255,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <img src={logo} alt="Logo" style={{ width: '26px', height: '26px', objectFit: 'contain' }} />
          </div>
          <div>
            <div style={{ fontSize: '18px', fontWeight: '900', letterSpacing: '-0.4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              Park-N-Go
              <span style={{
                background: 'linear-gradient(135deg, #CB8CC5, #8b7cf8)',
                color: 'white', fontSize: '10px', fontWeight: '800',
                padding: '2px 8px', borderRadius: '12px', textTransform: 'uppercase', letterSpacing: '0.8px',
              }}>
                Command Center
              </span>
            </div>
            <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)' }}>
              {parkingDetails.name} · {parkingDetails.city || 'Smart Hub'}
            </div>
          </div>
        </div>

        {/* Live System Health Badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: '6px',
            background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '20px', padding: '6px 14px', fontSize: '12px', color: 'rgba(255,255,255,0.7)',
          }}>
            <span style={{
              width: '8px', height: '8px', borderRadius: '50%',
              background: streamStatus.active_cameras > 0 ? '#22c55e' : '#eab308',
              boxShadow: streamStatus.active_cameras > 0 ? '0 0 10px #22c55e' : 'none',
              animation: 'pulse 2s infinite',
            }} />
            <span>AI Stream: <b>{streamStatus.active_cameras > 0 ? 'ACTIVE' : 'IDLE'}</b></span>
          </div>

          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: '6px',
            background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '20px', padding: '6px 14px', fontSize: '12px', color: 'rgba(255,255,255,0.7)',
          }}>
            <span style={{
              width: '8px', height: '8px', borderRadius: '50%',
              background: streamStatus.rabbitmq_connected ? '#22c55e' : '#a855f7',
            }} />
            <span>Broker: <b>{streamStatus.rabbitmq_connected ? 'RABBITMQ' : 'IN-MEMORY'}</b></span>
          </div>

          <button
            onClick={() => { fetchBookings(); fetchStreamStatus(); showToast('Dashboard refreshed!'); }}
            style={{
              background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '12px', padding: '8px 14px', color: 'white', fontSize: '13px',
              fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px',
              transition: 'all 0.2s',
            }}
            title="Refresh All Data"
          >
            🔄 Refresh
          </button>

          <button
            onClick={logout}
            style={{
              background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: '12px', padding: '8px 14px', color: '#fca5a5', fontSize: '13px',
              fontWeight: '700', cursor: 'pointer', transition: 'all 0.2s',
            }}
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Container */}
      <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '24px 28px', position: 'relative', zIndex: 10 }}>

        {/* Low Remaining Slot / Critical Capacity Banner */}
        {totalCapacity > 0 && (remainingSpots <= 10 || filledPercentage >= 85) && (
          <div style={{
            background: remainingSpots === 0 
              ? 'linear-gradient(90deg, rgba(239,68,68,0.25) 0%, rgba(220,38,38,0.15) 100%)' 
              : 'linear-gradient(90deg, rgba(245,158,11,0.22) 0%, rgba(217,119,6,0.12) 100%)',
            border: remainingSpots === 0 ? '1px solid rgba(239,68,68,0.5)' : '1px solid rgba(245,158,11,0.5)',
            borderRadius: '16px',
            padding: '14px 20px',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: remainingSpots === 0 ? '0 8px 24px rgba(239,68,68,0.2)' : '0 8px 24px rgba(245,158,11,0.15)',
            flexWrap: 'wrap',
            gap: '12px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <span style={{ fontSize: '28px' }}>{remainingSpots === 0 ? '⛔' : '🚨'}</span>
              <div>
                <div style={{ fontWeight: '800', fontSize: '15px', color: remainingSpots === 0 ? '#fca5a5' : '#fde68a' }}>
                  {remainingSpots === 0 ? 'PARKING FACILITY AT 100% MAXIMUM CAPACITY' : `LOW AVAILABILITY ALERT: ONLY ${remainingSpots} SPOTS REMAINING!`}
                </div>
                <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.7)', marginTop: '2px' }}>
                  {remainingSpots === 0 
                    ? 'All bays occupied. Automatic diversion active on driver maps & navigation.'
                    : `Current occupancy is at ${filledPercentage}%. Drivers are receiving real-time urgency tags and push notifications.`}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <span style={{
                background: remainingSpots === 0 ? 'rgba(239,68,68,0.3)' : 'rgba(245,158,11,0.3)',
                color: remainingSpots === 0 ? '#fca5a5' : '#fde68a',
                border: remainingSpots === 0 ? '1px solid rgba(239,68,68,0.4)' : '1px solid rgba(245,158,11,0.4)',
                padding: '6px 14px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: '800',
                letterSpacing: '0.5px',
              }}>
                {remainingSpots} / {totalCapacity} VACANT
              </span>
            </div>
          </div>
        )}

        {/* Quick Navigation Hub Pills */}
        <div style={{
          display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '24px', alignItems: 'center',
          background: 'rgba(255,255,255,0.03)', padding: '12px 16px', borderRadius: '18px',
          border: '1px solid rgba(255,255,255,0.06)',
        }}>
          <span style={{ fontSize: '12px', fontWeight: '800', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '0.8px', marginRight: '6px' }}>
            Modules:
          </span>
          <button
            onClick={() => navigate('/forecast')}
            style={{
              background: 'rgba(97,89,183,0.2)', border: '1px solid rgba(97,89,183,0.4)',
              color: '#c4b5fd', borderRadius: '12px', padding: '6px 14px', fontSize: '12px',
              fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px',
            }}
          >
            📈 AI Demand Forecast
          </button>
          <button
            onClick={() => navigate('/loyalty')}
            style={{
              background: 'rgba(203,140,197,0.2)', border: '1px solid rgba(203,140,197,0.4)',
              color: '#f472b6', borderRadius: '12px', padding: '6px 14px', fontSize: '12px',
              fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px',
            }}
          >
            ⭐ Loyalty Rewards
          </button>
          <button
            onClick={() => navigate('/admin/imageEditor')}
            style={{
              background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
              color: 'rgba(255,255,255,0.8)', borderRadius: '12px', padding: '6px 14px', fontSize: '12px',
              fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px',
            }}
          >
            📐 Polygon Slot Marker
          </button>
          <button
            onClick={() => navigate('/parkings-cards')}
            style={{
              background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
              color: 'rgba(255,255,255,0.8)', borderRadius: '12px', padding: '6px 14px', fontSize: '12px',
              fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px',
            }}
          >
            🚗 Live Driver Cards
          </button>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                style={{ cursor: 'pointer', accentColor: '#8b7cf8' }}
              />
              Auto-poll (15s)
            </label>
          </div>
        </div>

        {/* 4 Stat Cards Grid */}
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '18px', marginBottom: '28px',
        }}>
          {/* Stat 1: Total & Occupancy */}
          <div style={{
            background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '22px', padding: '22px', backdropFilter: 'blur(16px)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                Occupancy Rate
              </span>
              <span style={{ fontSize: '20px' }}>🅿️</span>
            </div>
            <div style={{ fontSize: '32px', fontWeight: '900', color: 'white', marginBottom: '8px' }}>
              {filledPercentage}%
              <span style={{ fontSize: '14px', fontWeight: '600', color: 'rgba(255,255,255,0.5)', marginLeft: '8px' }}>
                ({filledSpots} / {totalCapacity} spots)
              </span>
            </div>
            <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.1)', borderRadius: '99px', overflow: 'hidden' }}>
              <div style={{
                height: '100%', width: `${filledPercentage}%`,
                background: filledPercentage > 85 ? 'linear-gradient(90deg, #f59e0b, #ef4444)' : 'linear-gradient(90deg, #6159B7, #CB8CC5)',
                borderRadius: '99px', transition: 'width 0.5s ease',
              }} />
            </div>
          </div>

          {/* Stat 2: Active Vehicles */}
          <div style={{
            background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '22px', padding: '22px', backdropFilter: 'blur(16px)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                Parked Vehicles
              </span>
              <span style={{ fontSize: '20px' }}>🚙</span>
            </div>
            <div style={{ fontSize: '32px', fontWeight: '900', color: '#60a5fa', marginBottom: '8px' }}>
              {bookings.current.length}
            </div>
            <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)' }}>
              Currently active inside parking premises
            </div>
          </div>

          {/* Stat 3: Pending Approvals */}
          <div style={{
            background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '22px', padding: '22px', backdropFilter: 'blur(16px)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                Pending Requests
              </span>
              <span style={{ fontSize: '20px' }}>⏳</span>
            </div>
            <div style={{ fontSize: '32px', fontWeight: '900', color: bookings.newRequests.length > 0 ? '#f59e0b' : 'rgba(255,255,255,0.8)', marginBottom: '8px' }}>
              {bookings.newRequests.length}
            </div>
            <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)' }}>
              {bookings.newRequests.length > 0 ? 'Action required in Bookings tab' : 'No pending driver requests'}
            </div>
          </div>

          {/* Stat 4: Revenue Estimate */}
          <div style={{
            background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '22px', padding: '22px', backdropFilter: 'blur(16px)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                Live Active Revenue
              </span>
              <span style={{ fontSize: '20px' }}>💳</span>
            </div>
            <div style={{ fontSize: '32px', fontWeight: '900', color: '#4ade80', marginBottom: '8px' }}>
              ₹ {estimatedRevenue}
            </div>
            <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)' }}>
              Completed total: {bookings.completed.length} sessions
            </div>
          </div>
        </div>

        {/* Tab Selection Navigation */}
        <div style={{
          display: 'flex', gap: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)',
          marginBottom: '24px', paddingBottom: '4px',
        }}>
          {[
            { id: 'overview', label: '📊 Overview & Facility', icon: '🏢' },
            { id: 'bookings', label: `📋 Bookings (${bookings.newRequests.length + bookings.current.length})`, icon: '🎫' },
            { id: 'vision', label: '📹 Live AI Vision & Stream', icon: '🎥' },
            { id: 'anpr', label: '🚗 Gate ANPR Scanner', icon: '⚡' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  background: isActive ? 'linear-gradient(135deg, rgba(97,89,183,0.35), rgba(203,140,197,0.25))' : 'transparent',
                  border: isActive ? '1px solid rgba(139,124,248,0.5)' : '1px solid transparent',
                  borderRadius: '14px', padding: '12px 20px',
                  color: isActive ? 'white' : 'rgba(255,255,255,0.6)',
                  fontWeight: isActive ? '800' : '600',
                  fontSize: '14px', cursor: 'pointer', transition: 'all 0.2s',
                  display: 'flex', alignItems: 'center', gap: '8px',
                }}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ── TAB 1: OVERVIEW & FACILITY ─────────────────────────────────── */}
        {activeTab === 'overview' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px' }}>
            {/* Facility Profile Card */}
            <div style={{
              background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '24px', padding: '28px', backdropFilter: 'blur(16px)',
            }}>
              <h2 style={{ fontSize: '18px', fontWeight: '800', margin: '0 0 18px', color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
                🏢 Facility Configuration
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', fontWeight: '700' }}>Facility Name</div>
                  <div style={{ fontSize: '15px', fontWeight: '700', color: 'white', marginTop: '4px' }}>{parkingDetails.name}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', fontWeight: '700' }}>Operator / Owner</div>
                  <div style={{ fontSize: '15px', fontWeight: '700', color: 'white', marginTop: '4px' }}>{parkingDetails.owner || 'Admin'}</div>
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', fontWeight: '700' }}>Address</div>
                  <div style={{ fontSize: '14px', color: 'rgba(255,255,255,0.85)', marginTop: '4px' }}>
                    {parkingDetails.address || 'Smart Parking Hub'}, {parkingDetails.city} - {parkingDetails.pincode}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', fontWeight: '700' }}>Contact Phone</div>
                  <div style={{ fontSize: '14px', color: 'rgba(255,255,255,0.85)', marginTop: '4px' }}>{parkingDetails.contact || '+91 98765 43210'}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', fontWeight: '700' }}>Base Tariffs</div>
                  <div style={{ fontSize: '14px', color: '#4ade80', fontWeight: '700', marginTop: '4px' }}>
                    Car: ₹{parkingDetails.car_price}/hr · Bike: ₹{parkingDetails.bike_price}/hr
                  </div>
                </div>
              </div>
            </div>

            {/* AI Architecture & Engine Status */}
            <div style={{
              background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '24px', padding: '28px', backdropFilter: 'blur(16px)',
            }}>
              <h2 style={{ fontSize: '18px', fontWeight: '800', margin: '0 0 18px', color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
                ⚡ AI & Engine Status
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
                  <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.8)' }}>YOLOv8 Vision Occupancy</span>
                  <span style={{ color: '#4ade80', fontWeight: '700', fontSize: '12px' }}>● ONLINE (model/yolov8s.pt)</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
                  <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.8)' }}>ANPR EasyOCR Engine</span>
                  <span style={{ color: '#4ade80', fontWeight: '700', fontSize: '12px' }}>● READY (English / Ind regex)</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
                  <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.8)' }}>A* Indoor Turn-by-Turn Route</span>
                  <span style={{ color: '#4ade80', fontWeight: '700', fontSize: '12px' }}>● ACTIVE (8-connected grid)</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
                  <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.8)' }}>Privacy Face Blurring Filter</span>
                  <span style={{ color: '#4ade80', fontWeight: '700', fontSize: '12px' }}>● ACTIVE (Gaussian anonymizer)</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
                  <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.8)' }}>Razorpay Payment Gateway</span>
                  <span style={{ color: '#8b7cf8', fontWeight: '700', fontSize: '12px' }}>● INTEGRATED (Auto-verify)</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 2: BOOKINGS HUB ────────────────────────────────────────── */}
        {activeTab === 'bookings' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* New Requests Section */}
            <div style={{
              background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '24px', padding: '24px', backdropFilter: 'blur(16px)',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '17px', fontWeight: '800', color: '#f59e0b', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  ⏳ Pending Driver Requests ({bookings.newRequests.length})
                </h3>
                <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.4)' }}>Instant approve assigns slot</span>
              </div>

              {bookings.newRequests.length === 0 ? (
                <div style={{ padding: '28px', textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: '14px' }}>
                  🎉 No pending requests right now. All caught up!
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {bookings.newRequests.map((req) => (
                    <div
                      key={req.id}
                      style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)',
                        borderRadius: '16px', padding: '14px 18px',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: '800', fontSize: '15px', color: 'white' }}>
                          {req.user} · <span style={{ color: '#f59e0b' }}>{req.vehicle_num}</span>
                        </div>
                        <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginTop: '2px' }}>
                          Slot time: {req.slot_timing} · Vehicle: {req.vehicle_type || 'car'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          onClick={() => handleBookingAction(req.id, 'approve')}
                          style={{
                            background: '#22c55e', color: 'white', border: 'none',
                            borderRadius: '10px', padding: '8px 16px', fontWeight: '800',
                            fontSize: '13px', cursor: 'pointer', transition: 'opacity 0.2s',
                          }}
                        >
                          Approve ✓
                        </button>
                        <button
                          onClick={() => handleBookingAction(req.id, 'cancel')}
                          style={{
                            background: 'rgba(239,68,68,0.2)', color: '#f87171',
                            border: '1px solid rgba(239,68,68,0.4)', borderRadius: '10px',
                            padding: '8px 16px', fontWeight: '700', fontSize: '13px', cursor: 'pointer',
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Currently Active Parked Vehicles */}
            <div style={{
              background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '24px', padding: '24px', backdropFilter: 'blur(16px)',
            }}>
              <h3 style={{ fontSize: '17px', fontWeight: '800', color: '#60a5fa', margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                🚗 Currently Parked Vehicles ({bookings.current.length})
              </h3>

              {bookings.current.length === 0 ? (
                <div style={{ padding: '28px', textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: '14px' }}>
                  No vehicles currently occupying slots.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
                  {bookings.current.map((b) => (
                    <div
                      key={b.id}
                      style={{
                        background: 'rgba(96,165,250,0.06)', border: '1px solid rgba(96,165,250,0.2)',
                        borderRadius: '16px', padding: '16px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{
                          background: 'rgba(96,165,250,0.2)', color: '#93c5fd',
                          fontWeight: '800', fontSize: '12px', padding: '3px 8px', borderRadius: '8px',
                        }}>
                          Slot {b.slot_id || 'A-1'}
                        </span>
                        <span style={{ fontSize: '13px', fontWeight: '800', color: '#4ade80' }}>
                          ₹ {b.amount || parkingDetails.car_price || 50}
                        </span>
                      </div>
                      <div style={{ fontSize: '15px', fontWeight: '800', color: 'white' }}>{b.vehicle_num}</div>
                      <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginTop: '4px' }}>
                        Driver: {b.user} · Timing: {b.slot_timing}
                      </div>
                      <button
                        onClick={() => handleRunAnpr(b.vehicle_num)}
                        style={{
                          marginTop: '10px', width: '100%',
                          background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
                          color: 'rgba(255,255,255,0.8)', borderRadius: '10px', padding: '6px',
                          fontSize: '11px', fontWeight: '700', cursor: 'pointer',
                        }}
                      >
                        ⚡ Simulate ANPR Exit / Entry
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Completed Bookings */}
            <div style={{
              background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '24px', padding: '24px', backdropFilter: 'blur(16px)',
            }}>
              <h3 style={{ fontSize: '17px', fontWeight: '800', color: 'rgba(255,255,255,0.6)', margin: '0 0 16px' }}>
                📁 Recent Completed Sessions ({bookings.completed.length})
              </h3>
              <div style={{ maxHeight: '220px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {bookings.completed.slice(-10).reverse().map((b) => (
                  <div
                    key={b.id}
                    style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      padding: '10px 14px', background: 'rgba(255,255,255,0.02)',
                      borderRadius: '12px', fontSize: '13px', color: 'rgba(255,255,255,0.7)',
                    }}
                  >
                    <span>{b.user} ({b.vehicle_num || 'Vehicle'}) - {b.slot_timing}</span>
                    <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', textTransform: 'capitalize' }}>{b.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 3: LIVE AI VISION & STREAM ─────────────────────────────── */}
        {activeTab === 'vision' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '24px' }}>
            {/* Live Camera Stream Viewer */}
            <div style={{
              background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '24px', padding: '24px', backdropFilter: 'blur(16px)',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '17px', fontWeight: '800', color: 'white', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  🎥 Camera Feed #0 (Parking Lot Entrance)
                </h3>
                <span style={{
                  fontSize: '11px', fontWeight: '700', padding: '4px 10px', borderRadius: '12px',
                  background: streamStatus.active_cameras > 0 ? 'rgba(34,197,94,0.15)' : 'rgba(234,179,8,0.15)',
                  color: streamStatus.active_cameras > 0 ? '#4ade80' : '#facc15',
                }}>
                  {streamStatus.active_cameras > 0 ? '● LIVE STREAMING' : '○ STANDBY'}
                </span>
              </div>

              {/* Feed Frame Box */}
              <div style={{
                position: 'relative', width: '100%', height: '360px',
                borderRadius: '18px', overflow: 'hidden',
                background: '#0a0a14', border: '1px solid rgba(255,255,255,0.1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {streamStatus.active_cameras > 0 ? (
                  <img
                    src={`${backendUrl()}/ai/stream/feed?camera_id=0&t=${streamTick}`}
                    alt="Live AI Vision Stream"
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    onError={(e) => {
                      // Keep element visible during frame refresh
                    }}
                  />
                ) : (
                  <div style={{ textAlign: 'center', padding: '24px' }}>
                    <div style={{ fontSize: '48px', marginBottom: '12px' }}>📹</div>
                    <div style={{ fontSize: '16px', fontWeight: '700', color: 'white' }}>Stream Worker Idle</div>
                    <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.5)', marginTop: '4px' }}>
                      Click "Start RTSP Stream" below to launch the video worker
                    </div>
                  </div>
                )}
                <div style={{
                  position: 'absolute', bottom: '12px', left: '12px',
                  background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)',
                  padding: '4px 10px', borderRadius: '8px', fontSize: '11px', color: 'white',
                }}>
                  YOLOv8 + CentroidTracker + Privacy Filter Active
                </div>
              </div>

              {/* RTSP Source Config & Controls */}
              <div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}>
                <input
                  type="text"
                  value={rtspUrl}
                  onChange={(e) => setRtspUrl(e.target.value)}
                  placeholder="rtsp://camera-ip:554/stream or model/ParkingLot.jpg"
                  style={{
                    flex: 1, padding: '12px 16px', borderRadius: '12px',
                    background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
                    color: 'white', fontSize: '13px', outline: 'none',
                  }}
                />
                {streamStatus.active_cameras > 0 ? (
                  <button
                    onClick={handleStopStream}
                    disabled={streamLoading}
                    style={{
                      background: 'rgba(239,68,68,0.8)', color: 'white', border: 'none',
                      borderRadius: '12px', padding: '12px 20px', fontWeight: '800',
                      fontSize: '13px', cursor: 'pointer',
                    }}
                  >
                    Stop Stream ⏹
                  </button>
                ) : (
                  <button
                    onClick={handleStartStream}
                    disabled={streamLoading}
                    style={{
                      background: 'linear-gradient(135deg, #6159B7, #CB8CC5)', color: 'white', border: 'none',
                      borderRadius: '12px', padding: '12px 20px', fontWeight: '800',
                      fontSize: '13px', cursor: 'pointer',
                    }}
                  >
                    {streamLoading ? 'Starting...' : 'Start Stream ▶'}
                  </button>
                )}
              </div>
            </div>

            {/* AI Vision Pipeline Capabilities */}
            <div style={{
              background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '24px', padding: '24px', backdropFilter: 'blur(16px)',
            }}>
              <h3 style={{ fontSize: '17px', fontWeight: '800', color: 'white', margin: '0 0 16px' }}>
                🔍 Vision Engine Specs
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '12px' }}>
                  <div style={{ fontWeight: '700', color: '#c4b5fd' }}>1. Threaded VideoCapture Queue</div>
                  <div style={{ color: 'rgba(255,255,255,0.55)', marginTop: '4px' }}>
                    Runs in dedicated background thread with frame drop buffer to guarantee zero frame lag on RTSP / HLS streams.
                  </div>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '12px' }}>
                  <div style={{ fontWeight: '700', color: '#f472b6' }}>2. Centroid Tracking (ByteTrack style)</div>
                  <div style={{ color: 'rgba(255,255,255,0.55)', marginTop: '4px' }}>
                    Assigns persistent track IDs across frames. Measures slot dwell duration and prevents double-counting vehicles.
                  </div>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '12px' }}>
                  <div style={{ fontWeight: '700', color: '#4ade80' }}>3. Privacy Face & Pedestrian Blurring</div>
                  <div style={{ color: 'rgba(255,255,255,0.55)', marginTop: '4px' }}>
                    Automated Gaussian blur on all human detections to strictly enforce GDPR and privacy compliance before saving.
                  </div>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '12px' }}>
                  <div style={{ fontWeight: '700', color: '#60a5fa' }}>4. Redis & EventBus Telemetry</div>
                  <div style={{ color: 'rgba(255,255,255,0.55)', marginTop: '4px' }}>
                    Publishes live slot occupancy transitions directly to topic <code>vision.occupancy-stream</code> on RabbitMQ.
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 4: GATE ANPR SCANNER ───────────────────────────────────── */}
        {activeTab === 'anpr' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: '24px' }}>
            {/* ANPR Gate Simulator Input */}
            <div style={{
              background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '24px', padding: '28px', backdropFilter: 'blur(16px)',
            }}>
              <h3 style={{ fontSize: '18px', fontWeight: '800', color: 'white', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                ⚡ ANPR Gate Entry Simulation
              </h3>
              <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.5)', margin: '0 0 20px', lineHeight: '1.5' }}>
                When a vehicle pulls up to the boom barrier, the gate camera runs EasyOCR on the license plate and cross-references active bookings.
              </p>

              <div style={{ marginBottom: '18px' }}>
                <label style={{ fontSize: '12px', fontWeight: '700', color: 'rgba(255,255,255,0.6)', display: 'block', marginBottom: '8px' }}>
                  LICENSE PLATE NUMBER
                </label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <input
                    type="text"
                    value={anprPlateInput}
                    onChange={(e) => setAnprPlateInput(e.target.value.toUpperCase())}
                    placeholder="e.g. MH12AB1234 or DL01C1234"
                    style={{
                      flex: 1, padding: '14px 18px', borderRadius: '14px',
                      background: 'rgba(255,255,255,0.06)', border: '1.5px solid rgba(255,255,255,0.15)',
                      color: 'white', fontSize: '16px', fontWeight: '800', outline: 'none',
                      letterSpacing: '1px', textTransform: 'uppercase',
                    }}
                  />
                  <button
                    onClick={() => handleRunAnpr()}
                    disabled={anprLoading}
                    style={{
                      background: 'linear-gradient(135deg, #6159B7, #CB8CC5)', color: 'white',
                      border: 'none', borderRadius: '14px', padding: '0 24px',
                      fontSize: '15px', fontWeight: '800', cursor: 'pointer',
                    }}
                  >
                    {anprLoading ? 'Scanning...' : 'Scan & Enter 🚗'}
                  </button>
                </div>
              </div>

              {/* Quick Pick Samples from Active Bookings */}
              {bookings.current.length > 0 && (
                <div>
                  <div style={{ fontSize: '12px', fontWeight: '700', color: 'rgba(255,255,255,0.4)', marginBottom: '8px' }}>
                    QUICK TEST FROM CURRENT BOOKINGS:
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {bookings.current.map((b) => (
                      <button
                        key={b.id}
                        onClick={() => { setAnprPlateInput(b.vehicle_num); handleRunAnpr(b.vehicle_num); }}
                        style={{
                          background: 'rgba(97,89,183,0.15)', border: '1px solid rgba(97,89,183,0.3)',
                          borderRadius: '10px', padding: '6px 12px', color: '#c4b5fd',
                          fontSize: '12px', fontWeight: '700', cursor: 'pointer',
                        }}
                      >
                        {b.vehicle_num} ({b.user})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ANPR Scan Result Card */}
            <div style={{
              background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '24px', padding: '28px', backdropFilter: 'blur(16px)',
              display: 'flex', flexDirection: 'column', justifyContent: 'center',
            }}>
              {anprResult ? (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <span style={{
                      fontSize: '13px', fontWeight: '800', padding: '6px 14px', borderRadius: '12px',
                      background: anprResult.gate_action === 'OPEN' ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)',
                      color: anprResult.gate_action === 'OPEN' ? '#4ade80' : '#f87171',
                    }}>
                      GATE {anprResult.gate_action}
                    </span>
                    <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)' }}>
                      OCR Conf: <b>{Math.round((anprResult.confidence || 0.95) * 100)}%</b>
                    </span>
                  </div>

                  <div style={{ fontSize: '28px', fontWeight: '900', color: 'white', letterSpacing: '1px', marginBottom: '8px' }}>
                    {anprResult.plate_number}
                  </div>

                  <p style={{ fontSize: '14px', color: 'rgba(255,255,255,0.7)', margin: '0 0 16px' }}>
                    {anprResult.message}
                  </p>

                  {anprResult.booking && (
                    <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '14px', padding: '14px', marginBottom: '14px' }}>
                      <div style={{ fontSize: '13px', color: '#c4b5fd', fontWeight: '700' }}>
                        Assigned Slot: {anprResult.booking.slot_id || 'A-1'}
                      </div>
                      <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginTop: '2px' }}>
                        Driver: {anprResult.booking.user} · Timing: {anprResult.booking.slot_timing}
                      </div>
                    </div>
                  )}

                  {anprResult.indoor_route && (
                    <div style={{ background: 'rgba(97,89,183,0.15)', border: '1px solid rgba(97,89,183,0.3)', borderRadius: '14px', padding: '14px' }}>
                      <div style={{ fontSize: '12px', fontWeight: '800', color: '#e0e7ff', marginBottom: '4px' }}>
                        🗺️ A* Indoor Route Computed:
                      </div>
                      <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.7)' }}>
                        Distance: <b>{anprResult.indoor_route.distance_m}m</b> · Waypoints: <b>{anprResult.indoor_route.waypoints?.length || 0} nodes</b>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.3)', padding: '40px 0' }}>
                  <div style={{ fontSize: '48px', marginBottom: '10px' }}>⚡</div>
                  <div style={{ fontSize: '15px', fontWeight: '700' }}>Awaiting License Plate Scan</div>
                  <div style={{ fontSize: '12px', marginTop: '4px' }}>Enter a plate number or pick a current booking to test</div>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default Dashboard;
