import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
const ML_SERVICE_URL =
  import.meta.env.VITE_ML_SERVICE_URL || 'http://127.0.0.1:8000/api/v1';

export const TOKEN_STORAGE_KEY = 'queuesense_auth_token';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected network error occurred.';
    return Promise.reject(new Error(message));
  }
);

export const fetchBackendHealth = () => api.get('/health');
export const fetchMlHealth = () =>
  axios.get(`${ML_SERVICE_URL}/health`, { timeout: 5000 }).then((r) => r.data);

export const authApi = {
  register: (payload) => api.post('/auth/register', payload),
  login: (payload) => api.post('/auth/login', payload),
  me: () => api.get('/auth/me'),
  updateProfile: (payload) => api.patch('/auth/profile', payload),
};

export const venuesApi = {
  list: (params) => api.get('/venues', { params }),
  nearby: (params) => api.get('/venues/nearby', { params }),
  getById: (id, params) => api.get(`/venues/${id}`, { params }),
};

export const tokensApi = {
  book: (payload) => api.post('/tokens/book', payload),
  myTokens: (params) => api.get('/tokens/my-tokens', { params }),
  getById: (id) => api.get(`/tokens/${id}`),
  lookup: (tokenNumber) =>
    api.get(`/tokens/lookup/${encodeURIComponent(tokenNumber)}`),
  cancel: (id) => api.patch(`/tokens/${id}/cancel`),
  reschedule: (id, payload) => api.patch(`/tokens/${id}/reschedule`, payload),
};

export const queueApi = {
  getVenueQueue: (venueId, params) => api.get(`/queue/${venueId}`, { params }),
  getStatus: (venueId) => api.get(`/queue/${venueId}/status`),
  callNext: (payload) => api.post('/queue/call-next', payload),
  complete: (tokenId) => api.patch(`/queue/${tokenId}/complete`),
  skip: (tokenId) => api.patch(`/queue/${tokenId}/skip`),
  transfer: (tokenId, counterId) =>
    api.patch(`/queue/${tokenId}/transfer`, { counterId }),
};

export const aiApi = {
  predictWait: (payload) => api.post('/ai/predict-wait', payload),
  crowdForecast: (payload) => api.post('/ai/crowd-forecast', payload),
  arrivalRecommendation: (payload) =>
    api.post('/ai/arrival-recommendation', payload),
  modelPerformance: () => api.get('/ai/model-performance'),
  retrain: () => api.post('/ai/retrain'),
};

export const adminApi = {
  dashboard: (params) => api.get('/admin/dashboard', { params }),
  analytics: (params) => api.get('/admin/analytics', { params }),
  listCounters: (params) => api.get('/admin/counters', { params }),
  createCounter: (payload) => api.post('/admin/counters', payload),
  updateCounter: (id, payload) => api.patch(`/admin/counters/${id}`, payload),
  listEmployees: () => api.get('/admin/employees'),
};

export const notificationsApi = {
  list: () => api.get('/notifications'),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
};
