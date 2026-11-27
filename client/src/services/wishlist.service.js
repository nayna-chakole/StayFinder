/**
 * StayFinder Wishlist Service
 * Centralizes client-side API requests for persistent wishlist storage in MongoDB
 */

import api from './api.js';

export const wishlistService = {
  /**
   * Get authenticated user's wishlist
   */
  getWishlist: async () => {
    return await api.get('/wishlist');
  },

  /**
   * Save a property to wishlist
   * @param {string} listingId
   */
  addToWishlist: async (listingId) => {
    return await api.post(`/wishlist/${listingId}`);
  },

  /**
   * Remove a property from wishlist
   * @param {string} listingId
   */
  removeFromWishlist: async (listingId) => {
    return await api.delete(`/wishlist/${listingId}`);
  },
};

export default wishlistService;
