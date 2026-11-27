/**
 * StayFinder Authentication Context
 * Manages user state, session restoration on mount, and auth operations
 */

import React, { createContext, useState, useEffect, useCallback, useRef } from 'react';
import authService from '../services/auth.service.js';
import wishlistService from '../services/wishlist.service.js';

export const AuthContext = createContext(null);

function normalizeWishlistIds(wishlist) {
  if (!Array.isArray(wishlist)) return [];
  const seen = new Set();
  const ids = [];
  for (const item of wishlist) {
    const id = String(typeof item === 'object' && item !== null ? item.id || item._id || '' : item || '');
    if (id && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  return ids;
}

function syncWishlistStorage(wishlist) {
  try {
    const ids = normalizeWishlistIds(wishlist);
    localStorage.setItem('stayfinder_wishlist', JSON.stringify(ids));
    return ids;
  } catch {
    return [];
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const pendingMutationsRef = useRef(new Set());

  const trackWishlistMutation = useCallback((promise) => {
    const p = Promise.resolve(promise).finally(() => {
      pendingMutationsRef.current.delete(p);
    });
    pendingMutationsRef.current.add(p);
    return p;
  }, []);

  const awaitPendingWishlistMutations = useCallback(async () => {
    if (pendingMutationsRef.current.size === 0) return;
    await Promise.allSettled(Array.from(pendingMutationsRef.current));
  }, []);

  const flushPendingWishlist = useCallback(
    async (loggedInUser) => {
      if (!loggedInUser) return loggedInUser;
      let nextUser = loggedInUser;
      try {
        const pendingId = localStorage.getItem('stayfinder_pending_wishlist');
        if (pendingId) {
          localStorage.removeItem('stayfinder_pending_wishlist');
          await trackWishlistMutation(wishlistService.addToWishlist(pendingId));
          const currentIds = normalizeWishlistIds(loggedInUser.wishlist);
          if (!currentIds.includes(String(pendingId))) {
            currentIds.push(String(pendingId));
          }
          nextUser = { ...loggedInUser, wishlist: currentIds };
        }
      } catch (err) {
        console.warn('[Auth] Pending wishlist sync warning:', err?.message || err);
      }
      syncWishlistStorage(nextUser.wishlist);
      return nextUser;
    },
    [trackWishlistMutation]
  );

  const updateWishlistState = useCallback((listingId, isAdded) => {
    const targetId = String(listingId || '');
    if (!targetId) return;
    setUser((prev) => {
      if (!prev) return prev;
      const currentIds = normalizeWishlistIds(prev.wishlist);
      const nextIds = isAdded
        ? currentIds.includes(targetId)
          ? currentIds
          : [...currentIds, targetId]
        : currentIds.filter((item) => item !== targetId);
      syncWishlistStorage(nextIds);
      return { ...prev, wishlist: nextIds };
    });
  }, []);

  // Restore session from HTTP-only cookie / backend on mount
  const checkAuth = useCallback(async () => {
    try {
      setLoading(true);
      const res = await authService.getMe();
      if (res?.data?.user) {
        const syncedUser = await flushPendingWishlist(res.data.user);
        setUser(syncedUser);
      } else {
        setUser(null);
      }
      setError(null);
    } catch (err) {
      // 401 is normal for guests/unauthenticated visitors
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [flushPendingWishlist]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = async (credentials) => {
    setError(null);
    try {
      const res = await authService.login(credentials);
      if (res?.data?.user) {
        const syncedUser = await flushPendingWishlist(res.data.user);
        setUser(syncedUser);
        return syncedUser;
      }
      throw new Error('User data not received');
    } catch (err) {
      const message = err.message || 'Failed to log in. Please check your credentials.';
      setError(message);
      throw err;
    }
  };

  const register = async (userData) => {
    setError(null);
    try {
      const res = await authService.register(userData);
      if (res?.data?.user) {
        const syncedUser = await flushPendingWishlist(res.data.user);
        setUser(syncedUser);
        return syncedUser;
      }
      throw new Error('User data not received');
    } catch (err) {
      const message = err.message || 'Registration failed.';
      setError(message);
      throw err;
    }
  };

  const updateProfile = async (profileData) => {
    setError(null);
    try {
      const res = await authService.updateProfile(profileData);
      if (res?.data?.user) {
        syncWishlistStorage(res.data.user.wishlist);
        setUser(res.data.user);
        return res.data.user;
      }
      throw new Error('Updated profile data not received');
    } catch (err) {
      const message = err.message || 'Failed to update profile.';
      setError(message);
      throw err;
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch (err) {
      console.warn('Logout warning:', err.message);
    } finally {
      try {
        localStorage.removeItem('stayfinder_wishlist');
        localStorage.removeItem('stayfinder_pending_wishlist');
      } catch {
        // Ignore storage errors
      }
      setUser(null);
      setError(null);
    }
  };

  const value = {
    user,
    loading,
    error,
    isAuthenticated: Boolean(user),
    isHost: user?.role === 'host',
    isAdmin: user?.role === 'admin',
    isIdentityVerified: user?.identityVerification?.status === 'verified',
    login,
    register,
    logout,
    checkAuth,
    updateProfile,
    setUser,
    updateWishlistState,
    trackWishlistMutation,
    awaitPendingWishlistMutations,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
