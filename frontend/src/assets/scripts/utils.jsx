/**
 * utils.jsx – Park-N-Go Frontend Utilities
 * ==========================================
 * - CSRF helpers (legacy session auth)
 * - JWT token storage + axios interceptors
 * - authAxios – pre-configured axios instance for authenticated requests
 */

import axios from 'axios';

// ─── CSRF helpers (kept for backwards compat with session-auth endpoints) ────

export function getCookie(name) {
  let cookieValue = null;
  if (document.cookie && document.cookie !== '') {
    const cookies = document.cookie.split(';');
    for (let i = 0; i < cookies.length; i++) {
      const cookie = cookies[i].trim();
      if (cookie.substring(0, name.length + 1) === name + '=') {
        cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
        break;
      }
    }
  }
  return cookieValue;
}

export function setCSRFToken(token) {
  document.cookie = `csrftoken=${token}; path=/; samesite=strict`;
}

export async function fetchCSRFToken() {
  let csrfToken = getCookie('csrftoken');
  if (!csrfToken) {
    try {
      const response = await fetch('/get-csrf-token/');
      if (response.ok) {
        const data = await response.json();
        csrfToken = data.csrfToken;
        setCSRFToken(csrfToken);
      }
    } catch (error) {
      console.error('Error while fetching CSRF token:', error);
    }
  }
}

export function getCSRFToken() {
  return getCookie('csrftoken');
}

// ─── Backend URL ──────────────────────────────────────────────────────────────
export const BACKEND = 'http://localhost:8000';
export const backendUrl = () => `http://${location.hostname}:8000`;

// ─── JWT Token Storage ───────────────────────────────────────────────────────

const ACCESS_KEY  = 'parkingo_access';
const REFRESH_KEY = 'parkingo_refresh';

export function saveTokens({ access, refresh }) {
  if (access)  localStorage.setItem(ACCESS_KEY,  access);
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
}

export function getAccessToken()  { return localStorage.getItem(ACCESS_KEY);  }
export function getRefreshToken() { return localStorage.getItem(REFRESH_KEY); }

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

export function isLoggedIn() {
  return !!getAccessToken();
}

// ─── authAxios – Axios instance with JWT Bearer auto-attach + auto-refresh ───

export const authAxios = axios.create({
  baseURL: backendUrl(),
  withCredentials: true, // still send cookies for CSRF / session compat
});

// Request interceptor: attach Authorization header if access token exists
authAxios.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: on 401 try to refresh token, then retry once
let _refreshing = false;
let _queue = [];

const processQueue = (error, token = null) => {
  _queue.forEach(({ resolve, reject }) => (error ? reject(error) : resolve(token)));
  _queue = [];
};

authAxios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (_refreshing) {
        return new Promise((resolve, reject) => {
          _queue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers['Authorization'] = `Bearer ${token}`;
          return authAxios(originalRequest);
        });
      }

      originalRequest._retry = true;
      _refreshing = true;

      try {
        const refresh = getRefreshToken();
        if (!refresh) throw new Error('No refresh token');
        const res = await axios.post(`${backendUrl()}/auth/refresh`, { refresh });
        const newAccess = res.data.access;
        saveTokens({ access: newAccess });
        processQueue(null, newAccess);
        originalRequest.headers['Authorization'] = `Bearer ${newAccess}`;
        return authAxios(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        clearTokens();
        // Optionally redirect to login
        window.dispatchEvent(new CustomEvent('auth:expired'));
        return Promise.reject(refreshError);
      } finally {
        _refreshing = false;
      }
    }

    return Promise.reject(error);
  }
);