/**
 * NotificationBell.jsx
 * ─────────────────────────────────────────────────────────────
 * A drop-down notification centre for Park-N-Go.
 * Features:
 *  - Live unread badge count
 *  - Pull notifications from /notifications endpoint
 *  - Mark individual or all notifications as read
 *  - Request Web Push permission + register Service Worker
 *  - Animated bell icon that shakes on new notifications
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAxios, backendUrl } from '../assets/scripts/utils';

// ── Icon map per notification type ───────────────────────────────────────────
const TYPE_ICONS = {
  booking:  '🅿️',
  payment:  '💳',
  waitlist: '⏳',
  loyalty:  '⭐',
  system:   '🔔',
};

const TYPE_COLORS = {
  booking:  '#6366f1',
  payment:  '#10b981',
  waitlist: '#f59e0b',
  loyalty:  '#a855f7',
  system:   '#64748b',
};

// ── Push subscription helper ─────────────────────────────────────────────────
async function subscribeToPush(backendBase) {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;

    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return null;

    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;

    // Get VAPID public key from backend
    const keyRes = await fetch(`${backendBase}/push/vapid-key`);
    const { vapid_public_key } = await keyRes.json();
    if (!vapid_public_key) return null;

    // Convert VAPID key to Uint8Array
    const urlB64ToUint8Array = (base64String) => {
      const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
      const base64  = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
      const rawData = window.atob(base64);
      return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
    };

    const subscription = await reg.pushManager.subscribe({
      userVisibleOnly:      true,
      applicationServerKey: urlB64ToUint8Array(vapid_public_key),
    });

    // Save subscription on backend
    await authAxios.post(`${backendBase}/push/subscribe`, {
      subscription: subscription.toJSON(),
    });

    return subscription;
  } catch (err) {
    console.warn('[Push] Subscribe failed:', err.message);
    return null;
  }
}

// ── Main Component ───────────────────────────────────────────────────────────
const NotificationBell = () => {
  const navigate                    = useNavigate();
  const [open, setOpen]             = useState(false);
  const [notifications, setNotifs]  = useState([]);
  const [unread, setUnread]         = useState(0);
  const [loading, setLoading]       = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [shake, setShake]           = useState(false);
  const dropRef                     = useRef(null);
  const prevUnread                  = useRef(0);
  const base                        = backendUrl();

  // ── Fetch notifications ───────────────────────────────────
  const fetchNotifications = useCallback(async () => {
    try {
      const res = await authAxios.get(`${base}/notifications?limit=15`);
      setNotifs(res.data.notifications || []);
      const count = res.data.unread_count || 0;
      setUnread(count);
      if (count > prevUnread.current && prevUnread.current >= 0) {
        setShake(true);
        setTimeout(() => setShake(false), 600);
      }
      prevUnread.current = count;
    } catch (_) {}
  }, [base]);

  // ── Poll every 30 s ──────────────────────────────────────
  useEffect(() => {
    fetchNotifications();
    const id = setInterval(fetchNotifications, 30000);
    return () => clearInterval(id);
  }, [fetchNotifications]);

  // ── Close on outside click ───────────────────────────────
  useEffect(() => {
    const handler = (e) => { if (dropRef.current && !dropRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // ── Register Service Worker on mount ─────────────────────
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    setPushEnabled(Notification.permission === 'granted');
  }, []);

  // ── Handlers ─────────────────────────────────────────────
  const handleOpen = () => {
    setOpen((o) => !o);
    if (!open) fetchNotifications();
  };

  const markRead = async (id) => {
    await authAxios.post(`${base}/notifications/mark-read`, { ids: [id] });
    setNotifs((prev) => prev.map((n) => n.id === id ? { ...n, is_read: true } : n));
    setUnread((u) => Math.max(u - 1, 0));
  };

  const markAllRead = async () => {
    setLoading(true);
    await authAxios.post(`${base}/notifications/mark-read`, {});
    setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnread(0);
    setLoading(false);
  };

  const handleNotifClick = async (notif) => {
    if (!notif.is_read) await markRead(notif.id);
    if (notif.link) navigate(notif.link);
    setOpen(false);
  };

  const handleEnablePush = async () => {
    const sub = await subscribeToPush(base);
    setPushEnabled(!!sub);
  };

  const timeAgo = (iso) => {
    const diff = Date.now() - new Date(iso).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1)  return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  };

  return (
    <div ref={dropRef} style={{ position: 'relative', display: 'inline-block' }}>

      {/* ── Bell Button ───────────────────────────── */}
      <button
        id="notification-bell-btn"
        onClick={handleOpen}
        style={{
          position: 'relative', background: 'rgba(255,255,255,0.07)',
          border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px',
          width: '42px', height: '42px', cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '18px', transition: 'background 0.2s',
          animation: shake ? 'bellShake 0.5s ease' : 'none',
        }}
        title="Notifications"
      >
        🔔
        {unread > 0 && (
          <span style={{
            position: 'absolute', top: '-4px', right: '-4px',
            background: '#ef4444', color: 'white',
            fontSize: '10px', fontWeight: '900',
            width: '18px', height: '18px', borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '2px solid #0a0a14',
          }}>
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {/* ── Dropdown Panel ────────────────────────── */}
      {open && (
        <div style={{
          position: 'absolute', top: '50px', right: 0,
          width: '340px', maxHeight: '480px',
          background: 'rgba(15,14,23,0.97)',
          border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: '20px',
          boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
          backdropFilter: 'blur(20px)',
          overflow: 'hidden',
          zIndex: 1000,
          animation: 'fadeSlideDown 0.2s ease',
          fontFamily: "'Inter','Karla',sans-serif",
        }}>

          {/* Header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '16px 18px', borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}>
            <div>
              <div style={{ fontWeight: '800', fontSize: '15px', color: 'white' }}>Notifications</div>
              {unread > 0 && (
                <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', marginTop: '2px' }}>
                  {unread} unread
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {!pushEnabled && (
                <button onClick={handleEnablePush} style={{
                  background: 'rgba(99,102,241,0.2)', border: '1px solid rgba(99,102,241,0.4)',
                  borderRadius: '8px', padding: '4px 10px', color: '#a5b4fc',
                  fontSize: '11px', fontWeight: '700', cursor: 'pointer',
                }}>
                  Enable Push
                </button>
              )}
              {unread > 0 && (
                <button onClick={markAllRead} disabled={loading} style={{
                  background: 'none', border: 'none', color: '#6366f1',
                  fontSize: '12px', fontWeight: '700', cursor: 'pointer', padding: '4px 8px',
                }}>
                  {loading ? '...' : 'Mark all read'}
                </button>
              )}
            </div>
          </div>

          {/* List */}
          <div style={{ overflowY: 'auto', maxHeight: '370px' }}>
            {notifications.length === 0 ? (
              <div style={{ padding: '40px 20px', textAlign: 'center', color: 'rgba(255,255,255,0.3)' }}>
                <div style={{ fontSize: '32px', marginBottom: '10px' }}>🔕</div>
                <div style={{ fontSize: '13px' }}>No notifications yet</div>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => handleNotifClick(notif)}
                  style={{
                    display: 'flex', gap: '12px', padding: '14px 18px',
                    borderBottom: '1px solid rgba(255,255,255,0.05)',
                    cursor: notif.link ? 'pointer' : 'default',
                    background: notif.is_read ? 'transparent' : 'rgba(99,102,241,0.06)',
                    transition: 'background 0.15s',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = notif.is_read ? 'transparent' : 'rgba(99,102,241,0.06)'; }}
                >
                  {/* Icon */}
                  <div style={{
                    width: '36px', height: '36px', borderRadius: '10px', flexShrink: 0,
                    background: `${TYPE_COLORS[notif.type] || '#6366f1'}22`,
                    border: `1px solid ${TYPE_COLORS[notif.type] || '#6366f1'}44`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '16px',
                  }}>
                    {TYPE_ICONS[notif.type] || '🔔'}
                  </div>

                  {/* Content */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{
                      fontSize: '13px', fontWeight: notif.is_read ? '500' : '700',
                      color: notif.is_read ? 'rgba(255,255,255,0.7)' : 'white',
                      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                    }}>
                      {notif.title}
                    </div>
                    <div style={{
                      fontSize: '12px', color: 'rgba(255,255,255,0.4)', marginTop: '2px',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>
                      {notif.body}
                    </div>
                    <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.25)', marginTop: '4px' }}>
                      {timeAgo(notif.created_at)}
                    </div>
                  </div>

                  {/* Unread dot */}
                  {!notif.is_read && (
                    <div style={{
                      width: '8px', height: '8px', borderRadius: '50%',
                      background: '#6366f1', flexShrink: 0, marginTop: '6px',
                    }} />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ── Keyframe Styles ───────────────────────── */}
      <style>{`
        @keyframes bellShake {
          0%,100% { transform: rotate(0deg); }
          20%      { transform: rotate(-15deg); }
          40%      { transform: rotate(12deg); }
          60%      { transform: rotate(-8deg); }
          80%      { transform: rotate(5deg); }
        }
        @keyframes fadeSlideDown {
          from { opacity: 0; transform: translateY(-8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default NotificationBell;
