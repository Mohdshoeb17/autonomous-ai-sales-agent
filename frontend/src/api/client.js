import axios from 'axios';

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api';
const API_BASE_URL =
  rawBaseUrl === 'https://autonomous-ai-sales-agent.onrender.com/api'
    ? 'https://autonomous-ai-sales-agent-1.onrender.com/api'
    : rawBaseUrl;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('sb_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && window.location.pathname !== '/login') {
      localStorage.removeItem('sb_token');
      localStorage.removeItem('sb_user');
    }
    return Promise.reject(err);
  }
);

export default api;
