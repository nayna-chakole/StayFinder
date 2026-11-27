/**
 * useListings Hook
 * Manages fetching, filtering, and pagination for properties
 */

import { useState, useEffect, useCallback } from 'react';
import listingService from '../services/listing.service.js';

export const useListings = (filters = {}) => {
  const [listings, setListings] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 12,
    pages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isDbOffline, setIsDbOffline] = useState(false);

  // Serialize filters for stable dependency comparison
  const serializedFilters = JSON.stringify(filters);

  const fetchListings = useCallback(async () => {
    setLoading(true);
    setError(null);
    setIsDbOffline(false);

    try {
      const parsedFilters = JSON.parse(serializedFilters);
      const res = await listingService.getListings(parsedFilters);

      if (res?.data?.listings) {
        setListings(res.data.listings);
        setPagination(
          res.data.pagination || {
            total: res.data.listings.length,
            page: 1,
            limit: 12,
            pages: 1,
          }
        );
      } else {
        setListings([]);
      }
    } catch (err) {
      console.error('useListings fetch error:', err);
      if (err.status === 503) {
        setIsDbOffline(true);
      }
      setError(err.message || 'Unable to retrieve listings at this time.');
      setListings([]);
    } finally {
      setLoading(false);
    }
  }, [serializedFilters]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  return {
    listings,
    pagination,
    loading,
    error,
    isDbOffline,
    refetch: fetchListings,
  };
};

export default useListings;
