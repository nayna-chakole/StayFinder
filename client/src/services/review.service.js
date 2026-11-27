/**
 * StayFinder Review Service
 * Centralizes client-side API requests for reviews, rating breakdowns, and eligibility
 */

import api from './api.js';

export const reviewService = {
  /**
   * Get all reviews and rating aggregates for a listing
   * @param {string} listingId
   */
  getListingReviews: async (listingId) => {
    return await api.get(`/reviews/listing/${listingId}`);
  },

  /**
   * Check if authenticated user is eligible to review a listing
   * @param {string} listingId
   */
  checkEligibility: async (listingId) => {
    return await api.get(`/reviews/eligibility/${listingId}`);
  },

  /**
   * Submit a verified guest review
   * @param {Object} payload { listingId, rating, comment, bookingId }
   */
  createReview: async (payload) => {
    return await api.post('/reviews', payload);
  },
};

export default reviewService;
