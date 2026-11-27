/**
 * StayFinder Authentication API Service
 * Centralizes client-side calls to /api/auth
 */

import api from './api.js';

export const authService = {
  register: async (credentials) => {
    const data = await api.post('/auth/register', credentials);
    if (data?.data?.token) {
      localStorage.setItem('stayfinder_token', data.data.token);
    }
    return data;
  },

  login: async (credentials) => {
    const data = await api.post('/auth/login', credentials);
    if (data?.data?.token) {
      localStorage.setItem('stayfinder_token', data.data.token);
    }
    return data;
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      localStorage.removeItem('stayfinder_token');
    }
  },

  getMe: async () => {
    return await api.get('/auth/me');
  },

  updateProfile: async (profileData) => {
    const data = await api.put('/auth/profile', profileData);
    if (data?.data?.token) {
      localStorage.setItem('stayfinder_token', data.data.token);
    }
    return data;
  },

  forgotPassword: async (email) => {
    return await api.post('/auth/forgot-password', { email });
  },

  verifyOtp: async ({ email, otp, code }) => {
    return await api.post('/auth/verify-otp', { email, otp: otp || code });
  },

  resetPassword: async ({ resetToken, newPassword, password, email, otp, code }) => {
    const payload = {
      resetToken,
      newPassword: newPassword || password,
      email,
      otp: otp || code,
    };
    const data = await api.post('/auth/reset-password', payload);
    if (data?.data?.token) {
      localStorage.setItem('stayfinder_token', data.data.token);
    }
    return data;
  },
};

export default authService;
