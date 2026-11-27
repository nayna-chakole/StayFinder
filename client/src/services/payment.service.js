/**
 * StayFinder Client-Side Payment Service
 * Centralizes HTTP calls to /api/payments endpoints
 */

import api from './api.js';

export const paymentService = {
  /**
   * Fetch Stripe public configuration (publishable key & hold window)
   */
  getConfig: async () => {
    return await api.get('/payments/config');
  },

  /**
   * Create Payment Intent and initiate 15-minute temporary reservation hold
   * @param {Object} params { listingId, checkIn, checkOut, guestCount, currency }
   */
  createIntent: async ({ listingId, checkIn, checkOut, guestCount, currency }) => {
    return await api.post('/payments/create-intent', {
      listingId,
      checkIn,
      checkOut,
      guestCount,
      currency,
    });
  },

  /**
   * Verify completed payment with backend and finalize reservation
   * @param {string} paymentIntentId
   * @param {Object|null} paymentDetails Non-sensitive method summary (paymentMethodType, upiHandle, bankName, walletProvider, cardBrand, cardLast4)
   */
  verifyPayment: async (paymentIntentId, paymentDetails = null) => {
    const payload = paymentDetails ? { paymentIntentId, paymentDetails } : { paymentIntentId };
    return await api.post('/payments/verify', payload);
  },

  /**
   * Cancel temporary hold and release dates immediately
   * @param {string} bookingId
   */
  cancelHold: async (bookingId) => {
    return await api.post(`/payments/${bookingId}/cancel-hold`);
  },

  /**
   * Retrieve real-time payment status and remaining hold countdown seconds
   * @param {string} bookingId
   */
  getStatus: async (bookingId) => {
    return await api.get(`/payments/${bookingId}/status`);
  },
};

export default paymentService;
