/**
 * StayFinder Booking API Service
 * Centralizes client-side HTTP calls to /api/bookings
 */

import api from './api.js';

export const bookingService = {
  /**
   * Check real-time property availability and calculate server prices
   * @param {Object} params { listingId, checkIn, checkOut, guests }
   */
  checkAvailability: async ({ listingId, checkIn, checkOut, guests }) => {
    const params = new URLSearchParams();
    if (listingId) params.append('listingId', listingId);
    if (checkIn) params.append('checkIn', checkIn);
    if (checkOut) params.append('checkOut', checkOut);
    if (guests) params.append('guests', String(guests));

    return await api.get(`/bookings/check-availability?${params.toString()}`);
  },

  /**
   * Create a new reservation
   * @param {Object} bookingData { listingId, checkIn, checkOut, guestCount }
   */
  createBooking: async (bookingData) => {
    return await api.post('/bookings', bookingData);
  },

  /**
   * Retrieve booking history for the authenticated user
   */
  getMyBookings: async () => {
    return await api.get('/bookings/my-bookings');
  },

  /**
   * Cancel an active reservation
   * @param {string} id Booking ID
   * @param {string} cancellationReason Optional cancellation explanation
   */
  cancelBooking: async (id, cancellationReason) => {
    return await api.patch(`/bookings/${id}/cancel`, { cancellationReason });
  },

  /**
   * Retrieve specific booking record with populated listing, host, and payment
   * @param {string} id Booking ID
   */
  getBookingById: async (id) => {
    return await api.get(`/bookings/${id}`);
  },
};

export default bookingService;
