const BASE = '/api';

function getToken() {
  try {
    const raw = localStorage.getItem('smartshop_auth');
    if (!raw) return null;
    return JSON.parse(raw)?.token || null;
  } catch { return null; }
}

async function request(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  if (!res.ok) {
    let err = `${res.status} ${res.statusText}`;
    try { const j = await res.json(); err = j.error || err; } catch {}
    throw new Error(err);
  }
  return res.json();
}

window._apiCache = window._apiCache || {};
const _cache = window._apiCache;
export const api = {
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request('/auth/me'),
  updateMe: (body) => request('/auth/me', { method: 'PATCH', body: JSON.stringify(body) }),
  trackView: (productId) => request('/auth/track-view', { method: 'POST', body: JSON.stringify({ productId }) }),

  products: (params = '') => {
    const key = `/products${params ? '?' + params : ''}`;
    //if (_cache[key]) return Promise.resolve(_cache[key]);
    return request(key).then(data => {
      _cache[key] = data;
      return data;
    });
  },
  product: (id) => request(`/products/${id}`),

  chatbot: (body) => request('/recommend/chat', { method: 'POST', body: JSON.stringify(body) }),
  recommendForUser: (userId) => request(`/recommend/for-user/${userId}`),
  similar: (id) => request(`/recommend/similar/${id}`),

  searchText: (query) => request('/search/text', { method: 'POST', body: JSON.stringify({ query }) }),
  searchVoice: (transcript) => request('/search/voice', { method: 'POST', body: JSON.stringify({ transcript }) }),
  searchImage: (payload) => request('/search/image', { method: 'POST', body: JSON.stringify(payload) }),
  searchDescribe: (description) => request('/search/describe', { method: 'POST', body: JSON.stringify({ description }) }),

  analyzeSentiment: (text) => request('/sentiment/analyze', { method: 'POST', body: JSON.stringify({ text }) }),
  productInsights: (id) => request(`/sentiment/product/${id}/insights`),
  globalInsights: () => request('/sentiment/global/insights'),

  forYou: (userId) => request(`/marketing/for-you/${userId}`),
  personalDiscounts: (userId) => request(`/marketing/personal-discounts/${userId}`),
  notifications: (userId) => request(`/marketing/notifications/${userId}`),
  markNotificationsRead: (userId, ids) =>
    request(`/marketing/notifications/${userId}/read`, {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),

  emerging: () => request('/trends/emerging'),
  gaps: () => request('/trends/gaps'),
  forecast: (id) => request(`/trends/forecast/${id}`),
  alerts: () => request('/trends/alerts'),

  optimizePrice: (id) => request(`/pricing/optimize/${id}`),
  competitor: (id) => request(`/pricing/competitor/${id}`),

  dashboard: () => request('/shop/dashboard'),
  channelComparison: () => request('/shop/channel-comparison'),

  health: () => request('/health'),
};
