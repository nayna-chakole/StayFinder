/**
 * StayFinder Listings API Service
 * Centralizes client-side calls to /api/listings
 */

import api from './api.js';

export const listingService = {
  getListings: async (filters = {}) => {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        params.append(key, String(val));
      }
    });

    const queryString = params.toString();
    return await api.get(`/listings${queryString ? `?${queryString}` : ''}`);
  },

  getListingById: async (id) => {
    return await api.get(`/listings/${id}`);
  },

  createListing: async (listingData) => {
    return await api.post('/listings', listingData);
  },

  updateListing: async (id, updateData) => {
    return await api.patch(`/listings/${id}`, updateData);
  },

  deleteListing: async (id) => {
    return await api.delete(`/listings/${id}`);
  },
};

export default listingService;
