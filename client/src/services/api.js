/**
 * StayFinder Centralized Axios API Service
 * Configures base URL, timeout, interceptors, and error formatting
 */

import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
  withCredentials: true, // For HTTP-only cookie session authentication
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: Attach JWT token from localStorage if present (dual-mode: cookie + bearer)
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('stayfinder_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: Standardize errors and handle session expiration
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const customError = {
      message:
        error.response?.data?.message ||
        error.message ||
        'An unexpected network error occurred.',
      status: error.response?.status || 500,
      errors: error.response?.data?.errors || null,
      raw: error,
    };

    // If unauthorized, clean up local cache if applicable
    if (error.response?.status === 401) {
      // Dispatched event or callback can be hooked here
      console.warn('[API Auth] 401 Unauthorized response intercepted');
    }

    return Promise.reject(customError);
  }
);

export default api;
