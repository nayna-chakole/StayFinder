/**
 * ListingCard Component
 * Displays property photography, location, pricing, star rating, and wishlist toggle
 */

import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Heart, Star, Users, ChevronLeft, ChevronRight } from 'lucide-react';
import useAuth from '../../hooks/useAuth.js';
import { useCurrency } from '../../context/CurrencyContext.jsx';
import AuthModal from '../auth/AuthModal.jsx';
import wishlistService from '../../services/wishlist.service.js';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=800&q=80';

const CATEGORY_DISPLAY_NAMES = {
  cabin: 'Alpine Chalet',
  mountains: 'Mountain Lodge',
  beachfront: 'Beachfront Villa',
  apartment: 'City Loft',
  treehouse: 'Treehouse Retreat',
  villa: 'Luxury Villa',
  heritage: 'Heritage Stay',
  luxury: 'Luxury Penthouse',
  city: 'City Stays',
  unique: 'Unique Stay',
  countryside: 'Countryside Manor',
  mansion: 'Private Mansion',
  lakefront: 'Lakefront Estate',
};

export default function ListingCard({ listing, onWishlistToggle, isWishlisted: propIsWishlisted }) {
  const { user, isAuthenticated, updateWishlistState, trackWishlistMutation } = useAuth();
  const { formatPrice } = useCurrency();
  const [isWishlisted, setIsWishlisted] = useState(propIsWishlisted || false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [currentImageIdx, setCurrentImageIdx] = useState(0);

  const listingId = String(listing.id || listing._id || '');

  const images = Array.isArray(listing.images) && listing.images.length > 0
    ? listing.images
    : [FALLBACK_IMAGE];
  const hasMultipleImages = images.length > 1;

  // Reset index if listing changes
  useEffect(() => {
    setCurrentImageIdx(0);
  }, [listing.id, listing._id]);

  // Sync with prop, authenticated user.wishlist, or localStorage
  useEffect(() => {
    if (propIsWishlisted !== undefined) {
      setIsWishlisted(propIsWishlisted);
      return;
    }

    if (isAuthenticated && Array.isArray(user?.wishlist)) {
      const inUserWishlist = user.wishlist.some(
        (item) =>
          String(typeof item === 'object' && item !== null ? item.id || item._id : item) ===
          listingId
      );
      setIsWishlisted(inUserWishlist);
      return;
    }

    const saved = JSON.parse(localStorage.getItem('stayfinder_wishlist') || '[]');
    setIsWishlisted(saved.map(String).includes(listingId));
  }, [listingId, propIsWishlisted, isAuthenticated, user?.wishlist]);

  const handlePrevImage = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentImageIdx((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const handleNextImage = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentImageIdx((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  const handleHeartClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    // Guest prompt: store intended wishlist ID and require login/registration
    if (!isAuthenticated) {
      try {
        if (listingId) {
          localStorage.setItem('stayfinder_pending_wishlist', listingId);
        }
      } catch {
        // Ignore storage errors
      }
      setShowAuthModal(true);
      return;
    }

    const nextState = !isWishlisted;
    setIsWishlisted(nextState);

    const saved = JSON.parse(localStorage.getItem('stayfinder_wishlist') || '[]').map(String);
    const updated = nextState
      ? saved.includes(listingId)
        ? saved
        : [...saved, listingId]
      : saved.filter((item) => item !== listingId);
    localStorage.setItem('stayfinder_wishlist', JSON.stringify(updated));
    if (updateWishlistState) {
      updateWishlistState(listingId, nextState);
    }

    try {
      const mutation = nextState
        ? wishlistService.addToWishlist(listingId)
        : wishlistService.removeFromWishlist(listingId);
      await (trackWishlistMutation ? trackWishlistMutation(mutation) : mutation);
      if (onWishlistToggle) {
        onWishlistToggle(listingId, nextState);
      }
    } catch (err) {
      console.warn('Failed to update wishlist persistence on server:', err);
      // Revert optimistic UI and storage if server persistence failed
      setIsWishlisted(!nextState);
      const reverted = !nextState
        ? saved.includes(listingId)
          ? saved
          : [...saved, listingId]
        : saved.filter((item) => item !== listingId);
      localStorage.setItem('stayfinder_wishlist', JSON.stringify(reverted));
      if (updateWishlistState) {
        updateWishlistState(listingId, !nextState);
      }
    }
  };

  const routerLocation = useLocation();
  const searchSuffix = routerLocation.search || '';
  const id = listing.id || listing._id;
  const locationString = [listing.location?.city, listing.location?.country]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="group flex flex-col relative">
      {/* Image Container with Multi-Image Carousel */}
      <Link
        to={`/listings/${id}${searchSuffix}`}
        className="relative isolate z-0 aspect-[4/3] w-full overflow-hidden rounded-2xl bg-gray-100 block"
      >
        <img
          src={images[currentImageIdx] || FALLBACK_IMAGE}
          alt={listing.title}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = FALLBACK_IMAGE;
          }}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {/* Carousel Navigation Arrows */}
        {hasMultipleImages && (
          <>
            <button
              type="button"
              onClick={handlePrevImage}
              aria-label="Previous image"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/95 hover:bg-white text-gray-800 flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shadow-md z-10 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={handleNextImage}
              aria-label="Next image"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/95 hover:bg-white text-gray-800 flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shadow-md z-10 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
            </button>

            {/* Pagination Dots */}
            <div className="absolute bottom-11 left-1/2 -translate-x-1/2 flex items-center space-x-1.5 z-10 pointer-events-auto">
              {images.slice(0, 5).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Go to photo ${idx + 1}`}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setCurrentImageIdx(idx);
                  }}
                  className={`rounded-full transition-all cursor-pointer ${
                    currentImageIdx === idx
                      ? 'w-2 h-2 bg-white shadow-xs scale-110'
                      : 'w-1.5 h-1.5 bg-white/60 hover:bg-white/90'
                  }`}
                />
              ))}
            </div>
          </>
        )}

        {/* Category & Availability Badges */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between pointer-events-none">
          {listing.category && (
            <div className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-[11px] font-medium shadow-xs">
              {CATEGORY_DISPLAY_NAMES[listing.category.toLowerCase()] || listing.category}
            </div>
          )}
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-emerald-950/75 backdrop-blur-md text-emerald-300 text-[10px] font-semibold tracking-wide border border-emerald-400/20 shadow-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            <span>Available</span>
          </div>
        </div>

        {/* Wishlist Button */}
        <button
          type="button"
          onClick={handleHeartClick}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute top-3 right-3 p-2 rounded-full bg-white/80 hover:bg-white text-gray-700 hover:text-[#FF385C] backdrop-blur-xs transition-all shadow-xs cursor-pointer z-10"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isWishlisted
                ? 'fill-[#FF385C] stroke-[#FF385C]'
                : 'stroke-gray-700 hover:stroke-[#FF385C]'
            }`}
          />
        </button>
      </Link>

      {/* Info Details */}
      <div className="mt-3 flex flex-col flex-1">
        <div className="flex items-start justify-between text-sm">
          <Link
            to={`/listings/${id}${searchSuffix}`}
            className="font-semibold text-gray-900 truncate hover:text-[#FF385C] transition flex-1 pr-2"
          >
            {locationString || listing.title}
          </Link>

          {/* Rating */}
          <div className="flex items-center space-x-1 text-xs font-semibold text-gray-800 flex-shrink-0">
            <Star className="w-3.5 h-3.5 fill-amber-400 stroke-amber-400" />
            <span>
              {listing.reviewCount > 0
                ? Number(listing.averageRating).toFixed(2)
                : 'New'}
            </span>
          </div>
        </div>

        <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{listing.title}</p>

        <div className="mt-1 flex items-center space-x-1.5 text-xs text-gray-500">
          <Users className="w-3.5 h-3.5" />
          <span>Up to {listing.maxGuests} guests</span>
          <span>·</span>
          <span>{listing.bedrooms || 1} bed</span>
          <span>·</span>
          <span className="text-emerald-700 font-medium">Instant book</span>
        </div>

        {/* Localized Pricing */}
        <div className="mt-2.5 flex items-baseline space-x-1.5 text-sm">
          <span className="font-semibold text-gray-950 text-[15px]">
            {formatPrice(listing.pricePerNight)}
          </span>
          <span className="text-xs text-gray-500 font-normal">night</span>
        </div>
      </div>

      {/* Friendly Auth Prompt Modal for Guests */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        actionType="wishlist"
        propertyTitle={listing.title}
        redirectUrl={`/listings/${id}${searchSuffix}`}
      />
    </div>
  );
}
