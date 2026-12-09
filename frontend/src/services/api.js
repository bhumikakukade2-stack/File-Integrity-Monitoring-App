import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('aegisfim_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      if (path !== '/login' && path !== '/register') {
        localStorage.removeItem('aegisfim_token');
        localStorage.removeItem('aegisfim_user');
        window.dispatchEvent(new Event('aegisfim:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
  forgotPassword: (data) => api.post('/auth/forgot-password', data),
  resetPassword: (data) => api.post('/auth/reset-password', data),
  changePassword: (data) => api.put('/auth/change-password', data),
  updateProfile: (data) => api.put('/auth/profile', data),
};

export const dashboardApi = {
  getStats: () => api.get('/dashboard/stats'),
};

export const fileApi = {
  upload: (formData, onUploadProgress) =>
    api.post('/files/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    }),
  list: (params) => api.get('/files', { params }),
  getById: (id) => api.get(`/files/${id}`),
  download: (id) => api.get(`/files/${id}/download`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/files/${id}`),
};

export const verificationApi = {
  verify: (formData) =>
    api.post('/verification/verify', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  verifyStored: (fileId) =>
    api.post('/verification/verify', { fileId, mode: 'STORED_FILE_SCAN' }),
  history: (params) => api.get('/verification/history', { params }),
};

export const monitoringApi = {
  status: () => api.get('/monitoring/status'),
  scan: () => api.post('/monitoring/scan'),
  history: () => api.get('/monitoring/history'),
};

export const alertApi = {
  list: (params) => api.get('/alerts', { params }),
  toggleRead: (id, isRead) => api.patch(`/alerts/${id}/read`, { isRead }),
  resolve: (id, resolutionNote) => api.patch(`/alerts/${id}/resolve`, { resolutionNote }),
};

export const activityApi = {
  list: (params) => api.get('/activity-logs', { params }),
};

export const aiApi = {
  analyze: (windowHours = 24) => api.post('/ai/analyze', { windowHours }),
  history: () => api.get('/ai/history'),
};

export const reportApi = {
  get: (params) => api.get('/reports', { params }),
  exportPdf: (params) => api.get('/reports/export', { params, responseType: 'blob' }),
};

export const userApi = {
  list: (params) => api.get('/users', { params }),
  activity: (id) => api.get(`/users/${id}/activity`),
  updateStatus: (id, isActive) => api.patch(`/users/${id}/status`, { isActive }),
  updateRole: (id, role) => api.patch(`/users/${id}/role`, { role }),
};

export const settingsApi = {
  get: () => api.get('/settings'),
  update: (data) => api.put('/settings', data),
};

export default api;
