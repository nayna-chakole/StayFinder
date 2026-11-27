/**
 * StayFinder Wishlist Page
 * Displays saved accommodations backed by persistent MongoDB storage for authenticated
 * users, with seamless local synchronization and cross-device persistence.
 */

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import wishlistService from '../services/wishlist.service.js';
import listingService from '../services/listing.service.js';
import ListingCard from '../components/listings/ListingCard.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import { Heart, LogIn, Sparkles, ShieldCheck } from 'lucide-react';

export default function Wishlist() {
  const navigate = useNavigate();
  const {
    user,
    isAuthenticated,
    loading: authLoading,
    awaitPendingWishlistMutations,
    updateWishlistState,
  } = useAuth();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchWishlist = async () => {
    if (authLoading) return;
    setLoading(true);
    setError(null);

    try {
      if (isAuthenticated) {
        // Ensure any just-clicked wishlist toggle completes on server before reading
        if (awaitPendingWishlistMutations) {
          await awaitPendingWishlistMutations();
        }
        // Authenticated: load directly from MongoDB
        const res = await wishlistService.getWishlist();
        if (res?.data?.wishlist) {
          setListings(res.data.wishlist);
          // Also sync saved IDs to localStorage for quick client lookups
          const ids = res.data.wishlist.map((item) => String(item.id || item._id));
          localStorage.setItem('stayfinder_wishlist', JSON.stringify(ids));
        } else {
          setListings([]);
        }
      } else {
        setListings([]);
      }
    } catch (err) {
      console.warn('Wishlist load failure:', err);
      setError('Could not load your saved accommodations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWishlist();
  }, [isAuthenticated, authLoading, user?.id]);

  const handleRemove = async (id) => {
    const targetId = String(id);
    // Optimistic UI removal
    setListings((prev) => prev.filter((l) => String(l.id || l._id) !== targetId));

    const saved = JSON.parse(localStorage.getItem('stayfinder_wishlist') || '[]').map(String);
    const updated = saved.filter((item) => item !== targetId);
    localStorage.setItem('stayfinder_wishlist', JSON.stringify(updated));
    if (updateWishlistState) {
      updateWishlistState(targetId, false);
    }

    if (isAuthenticated) {
      try {
        await wishlistService.removeFromWishlist(targetId);
      } catch (err) {
        console.warn('Failed to remove from server wishlist:', err);
      }
    }
  };

  return (
    <div className="min-h-screen bg-white py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[#FF385C]">
              <Heart className="w-3.5 h-3.5 fill-[#FF385C]" />
              <span>Saved Accommodations</span>
            </div>
            <h1 className="text-3xl font-extrabold text-gray-950 tracking-tight mt-1">
              Your Wishlist
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              {listings.length} saved stay{listings.length === 1 ? '' : 's'}
              {isAuthenticated ? ' synced to your account' : ' stored on this device'}
            </p>
          </div>

          {!isAuthenticated && (
            <Link
              to="/login"
              className="inline-flex items-center space-x-2 bg-gray-900 text-white hover:bg-black px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-xs transition"
            >
              <LogIn className="w-4 h-4" />
              <span>Log in to sync favorites</span>
            </Link>
          )}
        </div>

        {error && <ErrorMessage title="Wishlist Notice" message={error} />}

        {authLoading ? (
          <div className="py-16">
            <Loader text="Loading your saved stays..." />
          </div>
        ) : !isAuthenticated ? (
          <div className="py-14 px-6 max-w-md mx-auto text-center bg-rose-50/50 border border-rose-100 rounded-3xl space-y-5 shadow-xs">
            <div className="w-16 h-16 rounded-2xl bg-white text-[#FF385C] flex items-center justify-center mx-auto shadow-xs">
              <Heart className="w-8 h-8 fill-[#FF385C] stroke-[#FF385C]" />
            </div>
            <div className="space-y-1.5">
              <span className="inline-block px-3 py-1 bg-rose-100 text-rose-800 text-[11px] font-bold rounded-full">
                Saved Accommodations
              </span>
              <h2 className="text-2xl font-black text-gray-950 tracking-tight">
                Log in to view your wishlist
              </h2>
              <p className="text-xs text-gray-600 leading-relaxed max-w-sm mx-auto">
                Sign in or create an account to curate your favorite stays, compare vacation rentals, and sync your wishlist across all your devices.
              </p>
            </div>
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => navigate('/login?redirect=/wishlist')}
                className="w-full py-3.5 bg-[#FF385C] hover:bg-[#E00B41] text-white rounded-xl text-xs font-bold tracking-wider transition shadow-md shadow-rose-200 cursor-pointer"
              >
                Log in to your account
              </button>
              <button
                type="button"
                onClick={() => navigate('/register?redirect=/wishlist')}
                className="w-full py-3 border border-gray-300 hover:border-black rounded-xl text-xs font-semibold text-gray-800 hover:bg-white transition cursor-pointer"
              >
                Don't have an account? Sign up
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="w-full py-2 text-[11px] text-gray-500 hover:text-black transition cursor-pointer"
              >
                Continue exploring stays
              </button>
            </div>
          </div>
        ) : loading ? (
          <div className="py-16">
            <Loader text="Loading your saved stays..." />
          </div>
        ) : listings.length === 0 ? (
          <EmptyState
            icon={Heart}
            title="Your wishlist is empty"
            description="As you explore accommodations, tap the heart icon on any stay card to collect your favorite vacation homes, cabins, and apartments."
            actionLabel="Discover Stays"
            onAction={() => navigate('/')}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {listings.map((listing) => (
              <ListingCard
                key={listing.id || listing._id}
                listing={listing}
                isWishlisted={true}
                onWishlistToggle={handleRemove}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
