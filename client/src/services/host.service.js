/**
 * StayFinder Host Service
 * Centralizes client-side API requests for host reservations and dashboard metrics
 */

import api from './api.js';

export const hostService = {
  /**
   * Get host reservations with optional status filter and pagination
   * @param {Object} params { status, page, limit }
   */
  getHostBookings: async (params = {}) => {
    return await api.get('/host/bookings', { params });
  },

  /**
   * Get host summary metrics and booking value estimates
   */
  getHostDashboardSummary: async () => {
    return await api.get('/host/dashboard');
  },

  /**
   * Submit 12-step host onboarding application
   * @param {Object} applicationData
   */
  applyToHost: async (applicationData) => {
    return await api.post('/host/apply', applicationData);
  },

  /**
   * Get applicant's host application status
   */
  getMyApplication: async () => {
    return await api.get('/host/my-application');
  },

  /**
   * Upload multiple property photographs from device
   * @param {FormData} formData
   * @param {Function} [onProgress]
   */
  uploadPhotos: async (formData, onProgress) => {
    return await api.post('/host/upload-photos', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: onProgress,
    });
  },

  /**
   * Upload private government ID image for host identity verification
   * @param {FormData} formData
   */
  uploadIdentityDocument: async (formData) => {
    return await api.post('/host/upload-identity', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },

  /**
   * Fetch private identity document blob cleanly with session credentials
   * @param {string} filename
   */
  fetchIdentityDocumentBlob: async (filename) => {
    return await api.get(`/host/identity-document/${encodeURIComponent(filename)}`, {
      responseType: 'blob',
    });
  },
};

export default hostService;

