import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api',
  timeout: 20000
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('as_token');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('as_token');
      localStorage.removeItem('as_user');

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('as:unauthorized'));
      }
    }

    return Promise.reject(error);
  }
);

export default api;
