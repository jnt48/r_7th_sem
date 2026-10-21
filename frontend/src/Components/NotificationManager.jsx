/**
 * NotificationManager.jsx — Park-N-Go
 * =====================================
 * Wires Web Push Service Worker + In-App notification bell.
 * - Registers the service worker on mount
 * - Requests push permission and subscribes to VAPID
 * - Polls for in-app notifications (unread badge on bell icon)
 * - Renders a floating notification bell with dropdown feed
 *
 * Usage: <NotificationManager /> inside App.jsx (outside Routes)
 */

import React, { useEffect, useState, useRef } from 'react';
import { authAxios, backendUrl, isLoggedIn } from '../assets/scripts/utils';

/* ── URL-safe base64 → Uint8Array (for VAPID key) ─────────── */
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  return new Uint8Array([...raw].map((c) => c.charCodeAt(0)));
}

/* ── Notification Bell Icon ────────────────────────────────── */
function BellIcon({ count, onClick, open }) {
  return (
    <button
      id="notif-bell-btn"
      onClick={onClick}
      style={{
        position: 'fixed', top: '16px', right: '20px', zIndex: 9999,
        background: open ? 'rgba(97,89,183,0.9)' : 'rgba(255,255,255,0.1)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(255,255,255,0.15)',
        borderRadius: '50%', width: '44px', height: '44px',
        cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'all 0.2s',
        boxShadow: open ? '0 4px 20px rgba(97,89,183,0.5)' : '0 2px 10px rgba(0,0,0,0.3)',
      }}
      title="Notifications"
    >
      <span style={{ fontSize: '20px' }}>🔔</span>
      {count > 0 && (
        <span style={{
          position: 'absolute', top: '2px', right: '2px',
          background: '#ef4444', color: 'white',
          borderRadius: '50%', fontSize: '10px', fontWeight: '800',
          minWidth: '16px', height: '16px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '0 3px', border: '2px solid rgba(15,15,26,1)',
        }}>
          {count > 9 ? '9+' : count}
        </span>
      )}
    </button>
  );
}

/* ── Notification Item ─────────────────────────────────────── */
const typeColors = {
  booking:  { bg: 'rgba(97,89,183,0.12)',  border: 'rgba(97,89,183,0.3)',  icon: '🎫' },
  payment:  { bg: 'rgba(34,197,94,0.10)',  border: 'rgba(34,197,94,0.25)', icon: '💳' },
  waitlist: { bg: 'rgba(249,115,22,0.10)', border: 'rgba(249,115,22,0.3)', icon: '⏳' },
  loyalty:  { bg: 'rgba(251,191,36,0.10)', border: 'rgba(251,191,36,0.3)', icon: '⭐' },
  system:   { bg: 'rgba(99,102,241,0.10)', border: 'rgba(99,102,241,0.3)', icon: '📢' },
};

function NotifItem({ notif, onRead }) {
  const c = typeColors[notif.type] || typeColors.system;
  const ago = (() => {
    const diff = Date.now() - new Date(notif.created_at).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1)  return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  })();

  return (
    <div
      onClick={() => onRead(notif.id)}
      style={{
        display: 'flex', gap: '10px', padding: '12px 14px',
        background: notif.is_read ? 'transparent' : c.bg,
        border: notif.is_read ? 'transparent' : `1px solid ${c.border}`,
        borderRadius: '12px', cursor: 'pointer',
        marginBottom: '6px', transition: 'all 0.2s',
        opacity: notif.is_read ? 0.55 : 1,
      }}
    >
      <span style={{ fontSize: '20px', flexShrink: 0 }}>{c.icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: '0 0 2px', fontSize: '13px', fontWeight: '700', color: 'white', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {notif.title}
        </p>
        <p style={{ margin: '0 0 4px', fontSize: '12px', color: 'rgba(255,255,255,0.55)', lineHeight: 1.4 }}>
          {notif.body}
        </p>
        <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.3)', fontWeight: '600' }}>{ago}</span>
      </div>
      {!notif.is_read && (
        <div style={{
          width: '8px', height: '8px', borderRadius: '50%',
          background: '#8b7cf8', flexShrink: 0, marginTop: '4px',
        }} />
      )}
    </div>
  );
}

/* ── Main NotificationManager ──────────────────────────────── */
export default function NotificationManager() {
  const [open, setOpen]           = useState(false);
  const [notifs, setNotifs]       = useState([]);
  const [unread, setUnread]       = useState(0);
  const [swReady, setSwReady]     = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const panelRef = useRef(null);

  /* ── Register Service Worker ─────────────────────────────── */
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker.register('/sw.js')
      .then((reg) => {
        console.log('[SW] Registered:', reg.scope);
        setSwReady(true);
        subscribeIfLoggedIn(reg);
      })
      .catch((err) => console.warn('[SW] Registration failed:', err));
  }, []);

  /* ── Subscribe to Push if user is logged in ─────────────── */
  const subscribeIfLoggedIn = async (reg) => {
    if (!isLoggedIn()) return;
    if (!('PushManager' in window)) return;

    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') return;

      // Get VAPID public key from backend
      const { data } = await authAxios.get(`${backendUrl()}/push/vapid-key`);
      const vapidKey = data.vapid_public_key;
      if (!vapidKey) return; // VAPID not configured yet

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });

      // Send subscription to backend
      await authAxios.post(`${backendUrl()}/push/subscribe`, { subscription: sub.toJSON() });
      setPushEnabled(true);
      console.log('[Push] Subscribed successfully');
    } catch (err) {
      console.warn('[Push] Subscription failed:', err);
    }
  };

  /* ── Poll in-app notifications every 30s ─────────────────── */
  useEffect(() => {
    if (!isLoggedIn()) return;
    const fetchNotifs = () => {
      authAxios.get(`${backendUrl()}/notifications?limit=20`)
        .then(({ data }) => {
          setNotifs(data.notifications || []);
          setUnread(data.unread_count || 0);
        })
        .catch(() => {});
    };
    fetchNotifs();
    const timer = setInterval(fetchNotifs, 30_000);
    return () => clearInterval(timer);
  }, []);

  /* ── Close on outside click ──────────────────────────────── */
  useEffect(() => {
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  /* ── Mark notification read ──────────────────────────────── */
  const markRead = async (id) => {
    try {
      await authAxios.post(`${backendUrl()}/notifications/mark-read`, { ids: [id] });
      setNotifs((prev) => prev.map((n) => n.id === id ? { ...n, is_read: true } : n));
      setUnread((c) => Math.max(0, c - 1));
    } catch (_) {}
  };

  const markAllRead = async () => {
    try {
      await authAxios.post(`${backendUrl()}/notifications/mark-read`, {});
      setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnread(0);
    } catch (_) {}
  };

  if (!isLoggedIn()) return null;

  return (
    <div ref={panelRef}>
      <BellIcon count={unread} onClick={() => setOpen((o) => !o)} open={open} />

      {open && (
        <div
          id="notif-panel"
          style={{
            position: 'fixed', top: '68px', right: '16px', zIndex: 9998,
            width: '340px', maxHeight: '520px',
            background: 'rgba(15,14,23,0.96)',
            backdropFilter: 'blur(24px)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: '20px',
            boxShadow: '0 24px 60px rgba(0,0,0,0.7)',
            overflow: 'hidden',
            display: 'flex', flexDirection: 'column',
            fontFamily: "'Inter','Karla',sans-serif",
          }}
        >
          {/* Header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '16px 18px', borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}>
            <div>
              <p style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: 'white' }}>
                Notifications
              </p>
              {unread > 0 && (
                <p style={{ margin: '2px 0 0', fontSize: '11px', color: 'rgba(255,255,255,0.4)' }}>
                  {unread} unread
                </p>
              )}
            </div>
            {unread > 0 && (
              <button
                onClick={markAllRead}
                style={{
                  background: 'none', border: 'none',
                  color: '#8b7cf8', fontSize: '12px', fontWeight: '700', cursor: 'pointer',
                }}
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Notification list */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px' }}>
            {notifs.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 0' }}>
                <div style={{ fontSize: '40px', marginBottom: '10px' }}>🔕</div>
                <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '13px', margin: 0 }}>
                  No notifications yet
                </p>
              </div>
            ) : (
              notifs.map((n) => (
                <NotifItem key={n.id} notif={n} onRead={markRead} />
              ))
            )}
          </div>

          {/* Footer */}
          {pushEnabled && (
            <div style={{
              padding: '10px 16px',
              borderTop: '1px solid rgba(255,255,255,0.06)',
              display: 'flex', alignItems: 'center', gap: '6px',
            }}>
              <span style={{ fontSize: '12px' }}>🔔</span>
              <span style={{ color: 'rgba(74,222,128,0.7)', fontSize: '11px', fontWeight: '600' }}>
                Push notifications enabled
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
