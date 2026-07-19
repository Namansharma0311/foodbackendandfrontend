/* ===========================================================
   api.js — the single place the frontend talks to the backend.
   Demonstrates: fetch(), async/await, REST verbs, error handling.
=========================================================== */

const API_BASE = '/api';

function authHeaders() {
  const token = localStorageGet('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Tiny wrapper so this file works even if storage is unavailable.
function localStorageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function localStorageSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* ignore */ }
}
function localStorageRemove(key) {
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
      ...(options.headers || {}),
    },
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const message = (data && data.error) || `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data;
}

const api = {
  // ---- restaurants ----
  getRestaurants: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/restaurants${qs ? `?${qs}` : ''}`);
  },
  getRestaurant: (id) => request(`/restaurants/${id}`),

  // ---- auth ----
  signup: (payload) => request('/auth/signup', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/auth/me'),

  // ---- orders ----
  placeOrder: (payload) => request('/orders', { method: 'POST', body: JSON.stringify(payload) }),
  getOrders: () => request('/orders'),

  // ---- token/session helpers ----
  saveSession: (token, user) => {
    localStorageSet('token', token);
    localStorageSet('user', JSON.stringify(user));
  },
  clearSession: () => {
    localStorageRemove('token');
    localStorageRemove('user');
  },
  getSession: () => {
    const token = localStorageGet('token');
    const userRaw = localStorageGet('user');
    if (!token || !userRaw) return null;
    try {
      return { token, user: JSON.parse(userRaw) };
    } catch {
      return null;
    }
  },
};
