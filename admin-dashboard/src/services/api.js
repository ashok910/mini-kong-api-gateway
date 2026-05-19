const BASE = '/admin';
const ADMIN_KEY = localStorage.getItem('adminKey') || 'admin-master-key-2024';

const headers = () => ({
  'Content-Type': 'application/json',
  'X-Admin-Key': localStorage.getItem('adminKey') || 'admin-master-key-2024',
});

const handle = async (res) => {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || err.message || 'Request failed');
  }
  return res.json();
};

// ─── Services ─────────────────────────────────────────────────────────────────
export const api = {
  services: {
    list: () => fetch(`${BASE}/services`, { headers: headers() }).then(handle),
    create: (data) => fetch(`${BASE}/services`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }).then(handle),
    update: (id, data) => fetch(`${BASE}/services/${id}`, { method: 'PUT', headers: headers(), body: JSON.stringify(data) }).then(handle),
    delete: (id) => fetch(`${BASE}/services/${id}`, { method: 'DELETE', headers: headers() }).then(handle),
    flushCache: (id) => fetch(`${BASE}/services/${id}/cache/flush`, { method: 'POST', headers: headers() }).then(handle),
  },
  keys: {
    list: () => fetch(`${BASE}/keys`, { headers: headers() }).then(handle),
    create: (data) => fetch(`${BASE}/keys`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }).then(handle),
    update: (id, data) => fetch(`${BASE}/keys/${id}`, { method: 'PUT', headers: headers(), body: JSON.stringify(data) }).then(handle),
    delete: (id) => fetch(`${BASE}/keys/${id}`, { method: 'DELETE', headers: headers() }).then(handle),
  },
  logs: {
    list: (params = {}) => {
      const q = new URLSearchParams(params).toString();
      return fetch(`${BASE}/logs${q ? '?' + q : ''}`, { headers: headers() }).then(handle);
    },
  },
  stats: {
    get: () => fetch(`${BASE}/stats`, { headers: headers() }).then(handle),
  },
  health: {
    get: () => fetch('/health').then(handle),
  },
  redis: {
    info: () => fetch(`${BASE}/redis/info`, { headers: headers() }).then(handle),
  },
};
