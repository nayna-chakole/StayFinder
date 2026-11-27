/**
 * ListingDetails Page
 * Property hero photography, amenities, host profile, real-time availability check,
 * and server-authoritative reservation widget.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import listingService from '../services/listing.service.js';
import bookingService from '../services/booking.service.js';
import wishlistService from '../services/wishlist.service.js';
import useAuth from '../hooks/useAuth.js';
import ImageGallery from '../components/listings/ImageGallery.jsx';
import InteractiveMap from '../components/maps/InteractiveMap.jsx';
import ReviewSection from '../components/reviews/ReviewSection.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Button from '../components/common/Button.jsx';
import AuthModal from '../components/auth/AuthModal.jsx';
import { useCurrency } from '../context/CurrencyContext.jsx';
import formatCurrency, { formatINR } from '../utils/formatCurrency.js';
import { calculateNights, formatDate } from '../utils/formatDate.js';
import {
  Star,
  MapPin,
  Heart,
  Share2,
  Users,
  Bed,
  Bath,
  CheckCircle,
  ShieldCheck,
  Calendar,
  Sparkles,
  Info,
  AlertCircle,
  CheckCircle2,
  Wifi,
  Waves,
  UtensilsCrossed,
  Wind,
  Tv,
  Car,
  Flame,
  Dumbbell,
  Laptop,
  WashingMachine,
  Sun,
  Palmtree,
  Snowflake,
  Mountain,
  Thermometer,
  Coffee,
  Dog,
  Shirt,
  X,
  Search,
  Copy,
  Check,
  Mail,
  MessageCircle,
  ExternalLink,
} from 'lucide-react';

/**
 * Helper mapping amenity names to suitable Lucide icons
 */
export function getAmenityIcon(name) {
  const n = String(name || '').toLowerCase().trim();
  if (n.includes('wifi') || n.includes('wi-fi') || n.includes('internet')) return Wifi;
  if (n.includes('pool')) return Waves;
  if (n.includes('kitchen') || n.includes('cooking') || n.includes('refrigerator')) return UtensilsCrossed;
  if (n.includes('air conditioning') || n.includes('ac') || n.includes('cooling')) return Wind;
  if (n.includes('tv') || n.includes('television')) return Tv;
  if (n.includes('parking') || n.includes('garage')) return Car;
  if (n.includes('fireplace') || n.includes('wood-burning') || n.includes('bbq') || n.includes('grill')) return Flame;
  if (n.includes('gym') || n.includes('fitness')) return Dumbbell;
  if (n.includes('workspace') || n.includes('desk') || n.includes('laptop')) return Laptop;
  if (n.includes('washer') || n.includes('washing') || n.includes('laundry')) return WashingMachine;
  if (n.includes('hot tub') || n.includes('tub') || n.includes('jacuzzi') || n.includes('ofuro') || n.includes('bath')) return Bath;
  if (n.includes('patio') || n.includes('balcony') || n.includes('deck') || n.includes('terrace')) return Sun;
  if (n.includes('beach')) return Palmtree;
  if (n.includes('ski')) return Snowflake;
  if (n.includes('mountain')) return Mountain;
  if (n.includes('security') || n.includes('camera') || n.includes('alarm') || n.includes('safe')) return ShieldCheck;
  if (n.includes('heating')) return Thermometer;
  if (n.includes('coffee') || n.includes('breakfast')) return Coffee;
  if (n.includes('pet')) return Dog;
  if (n.includes('iron')) return Shirt;
  return Sparkles;
}

export default function ListingDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, updateWishlistState, trackWishlistMutation, awaitPendingWishlistMutations } = useAuth();
  const { currency, formatPrice, convertPrice, exchangeRate } = useCurrency();

  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalType, setAuthModalType] = useState('booking');

  // Booking widget state (prefilled from search parameters if present)
  const queryParams = new URLSearchParams(location.search);
  const initialCheckIn = queryParams.get('checkIn') || '';
  const initialCheckOut = queryParams.get('checkOut') || '';
  const initialGuests = parseInt(queryParams.get('guests') || '1', 10);

  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [guests, setGuests] = useState(!isNaN(initialGuests) && initialGuests > 0 ? initialGuests : 1);

  // Sync state if URL query params change (e.g. after authentication redirect)
  useEffect(() => {
    const qp = new URLSearchParams(location.search);
    const ci = qp.get('checkIn');
    const co = qp.get('checkOut');
    const g = parseInt(qp.get('guests') || '', 10);
    if (ci) setCheckIn(ci);
    if (co) setCheckOut(co);
    if (!isNaN(g) && g > 0) setGuests(g);
  }, [location.search]);

  // Availability & calculation state from backend
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [isAvailable, setIsAvailable] = useState(null); // null = not checked, true = available, false = conflict
  const [availabilityMessage, setAvailabilityMessage] = useState('');
  const [serverPricing, setServerPricing] = useState(null);

  // Submission state
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState(null);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  // Wishlist state
  const [isWishlisted, setIsWishlisted] = useState(false);

  // Amenities modal state
  const [showAmenitiesModal, setShowAmenitiesModal] = useState(false);
  const [amenityFilter, setAmenityFilter] = useState('');

  // Share modal state
  const [showShareModal, setShowShareModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(currentUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = currentUrl;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.warn('Clipboard write failed, using fallback:', err);
      try {
        const textarea = document.createElement('textarea');
        textarea.value = currentUrl;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch (fallbackErr) {
        console.error('Copy fallback failed:', fallbackErr);
      }
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        title: listing?.title || 'StayFinder',
        text: `Check out ${listing?.title || 'this property'} on StayFinder!`,
        url: window.location.href,
      });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.warn('Native share failed:', err);
      }
    }
  };

  // Escape key & body scroll lock for modals
  useEffect(() => {
    if (!showAmenitiesModal && !showShareModal) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowAmenitiesModal(false);
        setShowShareModal(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [showAmenitiesModal, showShareModal]);

  const fetchListing = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listingService.getListingById(id);
      if (res?.data?.listing) {
        setListing(res.data.listing);
      } else {
        setError('Property details not found.');
      }
    } catch (err) {
      setError(err.message || 'Unable to retrieve property information.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchListing();

    // Check wishlist state from database if authenticated, or localStorage as guest fallback
    const initWishlist = async () => {
      if (isAuthenticated) {
        try {
          if (awaitPendingWishlistMutations) {
            await awaitPendingWishlistMutations();
          }
          const res = await wishlistService.getWishlist();
          if (res?.data?.wishlist) {
            const ids = res.data.wishlist.map((item) => String(item.id || item._id));
            localStorage.setItem('stayfinder_wishlist', JSON.stringify(ids));
            setIsWishlisted(ids.includes(String(id)));
            return;
          }
        } catch (err) {
          console.warn('Wishlist check error:', err);
        }
      }
      const saved = JSON.parse(localStorage.getItem('stayfinder_wishlist') || '[]').map(String);
      setIsWishlisted(saved.includes(String(id)));
    };

    initWishlist();
  }, [id, isAuthenticated, fetchListing, awaitPendingWishlistMutations]);

  // When checkIn, checkOut, or guests change, check availability with the server
  useEffect(() => {
    if (!checkIn || !checkOut) {
      setIsAvailable(null);
      setAvailabilityMessage('');
      setServerPricing(null);
      return;
    }

    const nowLocal = new Date();
    const todayStr = [
      nowLocal.getFullYear(),
      String(nowLocal.getMonth() + 1).padStart(2, '0'),
      String(nowLocal.getDate()).padStart(2, '0'),
    ].join('-');
    if (checkIn < todayStr) {
      setIsAvailable(false);
      setAvailabilityMessage('Check-in date cannot be in the past.');
      setServerPricing(null);
      return;
    }

    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);

    if (checkOutDate <= checkInDate) {
      setIsAvailable(false);
      setAvailabilityMessage('Check-out date must be after check-in date.');
      setServerPricing(null);
      return;
    }

    const verifyAvailability = async () => {
      setCheckingAvailability(true);
      setBookingError(null);

      try {
        const res = await bookingService.checkAvailability({
          listingId: id,
          checkIn,
          checkOut,
          guests,
        });

        if (res?.data) {
          setIsAvailable(res.data.isAvailable);
          setServerPricing(res.data.pricing);

          if (!res.data.isAvailable) {
            setAvailabilityMessage('These dates are already reserved. Please select different dates.');
          } else {
            setAvailabilityMessage('Dates are available for booking!');
          }
        }
      } catch (err) {
        setIsAvailable(false);
        setAvailabilityMessage(err.message || 'Error checking availability.');
        setServerPricing(null);
      } finally {
        setCheckingAvailability(false);
      }
    };

    // Debounce check
    const timer = setTimeout(verifyAvailability, 400);
    return () => clearTimeout(timer);
  }, [id, checkIn, checkOut, guests]);

  const handleToggleWishlist = async () => {
    // Require authentication: store intended wishlist ID & open friendly AuthModal prompt
    if (!isAuthenticated) {
      try {
        if (id) {
          localStorage.setItem('stayfinder_pending_wishlist', String(id));
        }
      } catch {
        // Ignore storage errors
      }
      setAuthModalType('wishlist');
      setShowAuthModal(true);
      return;
    }

    const targetId = String(id);
    const nextState = !isWishlisted;
    setIsWishlisted(nextState);

    // Keep localStorage and AuthContext in sync
    const saved = JSON.parse(localStorage.getItem('stayfinder_wishlist') || '[]').map(String);
    const updated = nextState
      ? saved.includes(targetId)
        ? saved
        : [...saved, targetId]
      : saved.filter((item) => item !== targetId);
    localStorage.setItem('stayfinder_wishlist', JSON.stringify(updated));
    if (updateWishlistState) {
      updateWishlistState(targetId, nextState);
    }

    // Persist to MongoDB backend
    try {
      const mutation = nextState
        ? wishlistService.addToWishlist(targetId)
        : wishlistService.removeFromWishlist(targetId);
      await (trackWishlistMutation ? trackWishlistMutation(mutation) : mutation);
    } catch (err) {
      console.warn('Failed to update wishlist on server:', err);
      setIsWishlisted(!nextState);
      const reverted = !nextState
        ? saved.includes(targetId)
          ? saved
          : [...saved, targetId]
        : saved.filter((item) => item !== targetId);
      localStorage.setItem('stayfinder_wishlist', JSON.stringify(reverted));
      if (updateWishlistState) {
        updateWishlistState(targetId, !nextState);
      }
    }
  };

  const handleReserve = async () => {
    setBookingError(null);

    // Friendly prompt: require login/registration to proceed to checkout
    if (!isAuthenticated) {
      setAuthModalType('booking');
      setShowAuthModal(true);
      return;
    }

    if (!checkIn || !checkOut) {
      setBookingError('Please select both check-in and check-out dates.');
      return;
    }

    if (isAvailable === false) {
      setBookingError('Cannot reserve overlapping or unavailable dates.');
      return;
    }

    // Navigate to full Phase 7 Stripe Checkout experience with temporary 15-minute hold
    navigate(
      `/checkout?listingId=${id}&checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}&guests=${guests}`
    );
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Loader size="lg" text="Loading property details..." />
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <ErrorMessage
          title="Listing unavailable"
          message={error || 'Listing not found'}
          onRetry={fetchListing}
        />
        <div className="mt-6 text-center">
          <Link to="/" className="text-sm font-semibold text-[#FF385C] underline">
            Return to Explore Stays
          </Link>
        </div>
      </div>
    );
  }

  const nights = calculateNights(checkIn, checkOut) || 1;
  const basePrice = serverPricing ? serverPricing.basePrice : listing.pricePerNight * nights;
  const cleaningFee = serverPricing ? serverPricing.cleaningFee : 65;
  const serviceFee = serverPricing ? serverPricing.serviceFee : Math.round(basePrice * 0.14);
  const totalPrice = serverPricing ? serverPricing.totalPrice : basePrice + cleaningFee + serviceFee;

  const locationString = [
    listing.location?.address,
    listing.location?.city,
    listing.location?.state,
    listing.location?.country,
  ]
    .filter(Boolean)
    .join(', ');

  const isIdentityVerified = listing.host?.identityVerification?.status === 'verified';
  const listingApprovalStatus = listing.approvalStatus || 'approved';

  return (
    <div className="min-h-screen bg-white">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-8 space-y-6">
        {listingApprovalStatus === 'rejected' && (
          <div className="rounded-2xl p-4 border text-xs flex items-start space-x-3 bg-rose-50 border-rose-200 text-rose-900">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                Listing Rejected by Administrator (Hidden from Public Search)
              </p>
              {listing.rejectionReason && (
                <p className="mt-0.5">Reason: {listing.rejectionReason}</p>
              )}
            </div>
          </div>
        )}

        {/* Title Header */}
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-950 tracking-tight">
            {listing.title}
          </h1>

          <div className="flex flex-wrap items-center justify-between text-xs sm:text-sm text-gray-600 gap-4">
            <div className="flex items-center space-x-3">
              <span className="flex items-center font-bold text-gray-900">
                <Star className="w-4 h-4 fill-amber-400 stroke-amber-400 mr-1" />
                <span>
                  {listing.reviewCount > 0
                    ? Number(listing.averageRating).toFixed(2)
                    : 'New'}
                </span>
              </span>
              <span>·</span>
              <span className="underline font-medium">
                {listing.reviewCount > 0
                  ? `${listing.reviewCount} review${listing.reviewCount === 1 ? '' : 's'}`
                  : 'No reviews yet'}
              </span>
              <span>·</span>
              <span className="flex items-center font-medium text-gray-800">
                <MapPin className="w-3.5 h-3.5 mr-1 text-gray-500" />
                <span>{listing.location?.city}, {listing.location?.country}</span>
              </span>
            </div>

            <div className="flex items-center space-x-2 sm:space-x-3">
              <button
                type="button"
                onClick={() => {
                  setCopied(false);
                  setShowShareModal(true);
                }}
                className="inline-flex items-center space-x-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-100 px-3 py-1.5 rounded-xl transition cursor-pointer"
                aria-label="Share this property"
              >
                <Share2 className="w-4 h-4 stroke-gray-700" />
                <span>Share</span>
              </button>

              <button
                type="button"
                onClick={handleToggleWishlist}
                className="inline-flex items-center space-x-1.5 text-xs font-semibold hover:bg-gray-100 px-3 py-1.5 rounded-xl transition cursor-pointer"
              >
                <Heart
                  className={`w-4 h-4 ${
                    isWishlisted ? 'fill-[#FF385C] stroke-[#FF385C]' : 'stroke-gray-700'
                  }`}
                />
                <span>{isWishlisted ? 'Saved' : 'Save to Wishlist'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Gallery */}
        <ImageGallery images={listing.images} title={listing.title} />

        {/* Main 2-Column Split: Details & Booking Widget */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 pt-6">
          {/* Left Column: Property Specs & Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Host overview header */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-6">
              <div>
                <h2 className="text-xl font-bold text-gray-950">
                  {listing.category ? `${listing.category.charAt(0).toUpperCase() + listing.category.slice(1)} hosted by ` : 'Hosted by '}
                  {listing.host?.name || 'StayFinder Host'}
                </h2>
                <div className="flex items-center space-x-2 text-xs text-gray-500 mt-1">
                  <span>{listing.maxGuests} guests</span>
                  <span>·</span>
                  <span>{listing.bedrooms || 1} bedroom</span>
                  <span>·</span>
                  <span>{listing.beds || 1} bed</span>
                  <span>·</span>
                  <span>{listing.bathrooms || 1} bath</span>
                </div>
              </div>

              <div className="w-14 h-14 rounded-full bg-gray-800 text-white flex items-center justify-center font-bold text-lg overflow-hidden flex-shrink-0 shadow-xs">
                {listing.host?.avatar ? (
                  <img
                    src={listing.host.avatar}
                    alt={listing.host.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{listing.host?.name?.charAt(0) || 'H'}</span>
                )}
              </div>
            </div>

            {/* Highlights */}
            <div className="space-y-4 border-b border-gray-100 pb-6 text-sm">
              <div className="flex items-start space-x-3">
                <Sparkles className="w-5 h-5 text-[#FF385C] flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-gray-900">Exceptional Guest Rating</h4>
                  <p className="text-xs text-gray-500">95% of recent guests gave the check-in process a 5-star rating.</p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <MapPin className="w-5 h-5 text-[#FF385C] flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-gray-900">Great Location</h4>
                  <p className="text-xs text-gray-500">Situated in the heart of {listing.location?.city || 'the area'}.</p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <ShieldCheck className="w-5 h-5 text-[#FF385C] flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-gray-900">StayCover Protection Included</h4>
                  <p className="text-xs text-gray-500">Every reservation includes protection against host cancellations and booking inaccuracies.</p>
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-3 border-b border-gray-100 pb-6">
              <h3 className="text-lg font-bold text-gray-900">About this place</h3>
              <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                {listing.description}
              </p>
            </div>

            {/* Amenities Grid */}
            <div className="space-y-4 border-b border-gray-100 pb-6">
              <h3 className="text-xl font-bold text-gray-950">What this place offers</h3>
              {(() => {
                const allAmenities =
                  listing.amenities && listing.amenities.length > 0
                    ? listing.amenities
                    : ['Wifi', 'Kitchen', 'Free parking on premises', 'Air conditioning'];
                const PREVIEW_LIMIT = 6;
                const hasMore = allAmenities.length > PREVIEW_LIMIT;
                const previewList = hasMore ? allAmenities.slice(0, PREVIEW_LIMIT) : allAmenities;

                return (
                  <div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8 text-sm text-gray-800 py-1">
                      {previewList.map((amenity) => {
                        const Icon = getAmenityIcon(amenity);
                        return (
                          <div key={amenity} className="flex items-center space-x-3.5">
                            <Icon className="w-5 h-5 text-gray-700 flex-shrink-0" strokeWidth={1.75} />
                            <span className="font-normal text-gray-800 leading-snug">{amenity}</span>
                          </div>
                        );
                      })}
                    </div>

                    {hasMore && (
                      <button
                        type="button"
                        onClick={() => {
                          setAmenityFilter('');
                          setShowAmenitiesModal(true);
                        }}
                        className="mt-6 inline-flex items-center justify-center px-6 py-3 border border-gray-950 hover:bg-gray-50 active:bg-gray-100 rounded-xl font-semibold text-sm text-gray-950 transition cursor-pointer"
                      >
                        Show all {allAmenities.length} amenities
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Location context with Interactive Map */}
            <div className="space-y-4 pb-8 border-b border-gray-100">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Where you'll be</h3>
                <p className="text-sm text-gray-700 mt-1">{locationString}</p>
              </div>
              <InteractiveMap listing={listing} height="360px" />
            </div>

            {/* Host Profile & Credibility Section */}
            <div className="space-y-6 pb-8 border-b border-gray-100">
              <h3 className="text-xl font-bold text-gray-950">Meet your Host</h3>
              <div className="bg-gray-50/80 rounded-3xl p-6 border border-gray-200/80 shadow-2xs space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center space-x-4">
                    <div className="w-16 h-16 rounded-full bg-gray-900 text-white flex items-center justify-center font-bold text-xl overflow-hidden flex-shrink-0 shadow-xs">
                      {listing.host?.avatar ? (
                        <img
                          src={listing.host.avatar}
                          alt={listing.host.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>{listing.host?.name?.charAt(0) || 'H'}</span>
                      )}
                    </div>
                    <div>
                      <h4 className="text-lg font-bold text-gray-950">
                        {listing.host?.name || 'StayFinder Host'}
                      </h4>
                      <p className="text-xs text-gray-500">
                        {isIdentityVerified ? 'Identity Verified Host' : 'StayFinder Host'} · Hosting on StayFinder
                        {listing.host?.createdAt && ` since ${new Date(listing.host.createdAt).getFullYear()}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3 text-xs">
                    <div className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 shadow-2xs text-center">
                      <span className="block font-black text-gray-950 text-sm">
                        {listing.reviewCount > 0 ? Number(listing.averageRating).toFixed(2) : '5.0'}
                      </span>
                      <span className="text-[10px] text-gray-500 font-medium">Rating</span>
                    </div>
                    <div className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 shadow-2xs text-center">
                      <span className="block font-black text-gray-950 text-sm">
                        {Math.max(12, (listing.reviewCount || 0) * 8)}
                      </span>
                      <span className="text-[10px] text-gray-500 font-medium">Reviews</span>
                    </div>
                    <div className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 shadow-2xs text-center">
                      <span className="block font-black text-emerald-600 text-sm">100%</span>
                      <span className="text-[10px] text-gray-500 font-medium">Response</span>
                    </div>
                  </div>
                </div>

                {/* Host Bio */}
                <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
                  {listing.host?.bio ||
                    'Welcome! As an experienced StayFinder host, I am dedicated to providing immaculate accommodations, seamless check-ins, and local recommendations to make your stay memorable.'}
                </p>

                {/* Host Details & Peace of mind */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-gray-200/60 text-xs text-gray-600">
                  <div className="flex items-center space-x-2">
                    {isIdentityVerified ? (
                      <>
                        <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        <span>Identity verified with government ID</span>
                      </>
                    ) : (
                      <>
                        <Info className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        <span>Government ID verification not yet completed</span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center space-x-2">
                    <ShieldCheck className="w-4 h-4 text-[#FF385C] flex-shrink-0" />
                    <span>StayCover protection included</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Sparkles className="w-4 h-4 text-amber-500 flex-shrink-0" />
                    <span>Response time: within an hour</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Calendar className="w-4 h-4 text-blue-500 flex-shrink-0" />
                    <span>Fast self check-in available</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Floating Reservation Widget */}
          <div className="relative">
            <div id="reservation-card" className="sticky top-28 bg-white rounded-3xl p-6 border border-gray-200 shadow-xl space-y-5">
              {/* Price per night */}
              <div className="flex items-baseline justify-between border-b border-gray-100 pb-4">
                <div className="flex items-baseline space-x-1.5">
                  <span className="text-2xl font-black text-gray-950">
                    {formatPrice(listing.pricePerNight)}
                  </span>
                  <span className="text-xs text-gray-500 font-medium">night</span>
                </div>
                <div className="flex items-center space-x-1 text-xs font-bold text-gray-800">
                  <Star className="w-3.5 h-3.5 fill-amber-400 stroke-amber-400" />
                  <span>
                    {listing.reviewCount > 0
                      ? Number(listing.averageRating).toFixed(2)
                      : 'New'}
                  </span>
                  {listing.reviewCount > 0 && (
                    <span className="text-gray-400 font-normal">({listing.reviewCount})</span>
                  )}
                </div>
              </div>

              {bookingError && (
                <ErrorMessage
                  title="Reservation Notice"
                  message={bookingError}
                  className="text-xs"
                />
              )}

              {/* Date & Guest Picker Box */}
              <div className="border border-gray-300 rounded-2xl overflow-hidden divide-y divide-gray-300 text-xs">
                <div className="grid grid-cols-2 divide-x divide-gray-300">
                  <div className="p-3">
                    <label className="block text-[10px] font-bold uppercase text-gray-600">
                      Check-in
                    </label>
                    <input
                      type="date"
                      min={new Date().toISOString().split('T')[0]}
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      className="w-full bg-transparent font-medium text-gray-900 focus:outline-none mt-0.5"
                    />
                  </div>
                  <div className="p-3">
                    <label className="block text-[10px] font-bold uppercase text-gray-600">
                      Checkout
                    </label>
                    <input
                      type="date"
                      min={checkIn || new Date().toISOString().split('T')[0]}
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="w-full bg-transparent font-medium text-gray-900 focus:outline-none mt-0.5"
                    />
                  </div>
                </div>

                <div className="p-3">
                  <label className="block text-[10px] font-bold uppercase text-gray-600">
                    Guests (Max: {listing.maxGuests})
                  </label>
                  <select
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="w-full bg-transparent font-medium text-gray-900 focus:outline-none mt-0.5 cursor-pointer"
                  >
                    {Array.from({ length: listing.maxGuests || 4 }).map((_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1} guest{i > 0 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Live Availability Status Indicator */}
              {checkIn && checkOut && (
                <div className="text-xs">
                  {checkingAvailability ? (
                    <div className="flex items-center space-x-2 text-gray-500 py-1">
                      <span className="w-2 h-2 rounded-full bg-gray-400 animate-ping"></span>
                      <span>Verifying availability...</span>
                    </div>
                  ) : isAvailable === true ? (
                    <div className="flex items-center space-x-1.5 text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl font-medium">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Dates are available!</span>
                    </div>
                  ) : isAvailable === false ? (
                    <div className="flex items-start space-x-1.5 text-rose-800 bg-rose-50 border border-rose-200 p-2.5 rounded-xl font-medium">
                      <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                      <span className="text-[11px] leading-tight">{availabilityMessage}</span>
                    </div>
                  ) : null}
                </div>
              )}

              {/* Reserve Button */}
              <Button
                variant="primary"
                size="lg"
                onClick={handleReserve}
                isLoading={bookingLoading}
                disabled={checkingAvailability || isAvailable === false}
                className="w-full py-3.5 text-base font-bold shadow-md shadow-rose-200 cursor-pointer"
              >
                {!isAuthenticated
                  ? 'Log in to Reserve'
                  : isAvailable === false
                  ? 'Dates Unavailable'
                  : 'Reserve Property'}
              </Button>

              <p className="text-center text-[11px] text-gray-400">
                You won't be charged yet · Verified Reservation Engine
              </p>

              {/* Server-Authoritative Price Calculation Breakdown */}
              <div className="space-y-2.5 pt-4 border-t border-gray-100 text-xs text-gray-600">
                <div className="flex justify-between">
                  <span className="underline">
                    {formatPrice(listing.pricePerNight)} x {nights} night{nights !== 1 ? 's' : ''}
                  </span>
                  <span className="font-medium text-gray-900">{formatPrice(basePrice)}</span>
                </div>

                <div className="flex justify-between">
                  <span className="underline">Cleaning fee</span>
                  <span className="font-medium text-gray-900">{formatPrice(cleaningFee)}</span>
                </div>

                <div className="flex justify-between">
                  <span className="underline">StayFinder service fee (14%)</span>
                  <span className="font-medium text-gray-900">{formatPrice(serviceFee)}</span>
                </div>

                <div className="flex justify-between pt-3 border-t border-gray-100 text-sm font-bold text-gray-950">
                  <span>Total before taxes</span>
                  <span className="text-rose-600 font-extrabold">{formatPrice(totalPrice)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Verified Reviews Section */}
        <ReviewSection
          listingId={id}
          hostId={listing.host?._id || listing.host?.id || listing.host}
          onReviewAdded={(newStats) =>
            setListing((prev) => ({
              ...prev,
              averageRating: newStats.averageRating,
              reviewCount: newStats.reviewCount,
            }))
          }
        />
      </main>

      {/* Sticky Bottom Reservation Bar for Mobile */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div>
            <div className="flex items-baseline space-x-1">
              <span className="text-base font-extrabold text-gray-950">
                {formatPrice(listing.pricePerNight)}
              </span>
              <span className="text-xs text-gray-500 font-medium">night</span>
            </div>
            <div className="text-[11px] text-gray-600 underline">
              {checkIn && checkOut
                ? `${formatDate(checkIn)} – ${formatDate(checkOut)}`
                : 'Add dates for total'}
            </div>
          </div>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              if (!checkIn || !checkOut) {
                const card = document.getElementById('reservation-card');
                if (card) {
                  card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  return;
                }
              }
              handleReserve();
            }}
            isLoading={bookingLoading}
            disabled={checkingAvailability || isAvailable === false}
            className="px-6 py-2.5 font-bold shadow-md shadow-rose-200 cursor-pointer"
          >
            {!isAuthenticated
              ? 'Log in to Reserve'
              : isAvailable === false
              ? 'Unavailable'
              : !checkIn || !checkOut
              ? 'Check availability'
              : 'Reserve'}
          </Button>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-6 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="text-center space-y-2">
              <span className="inline-block px-3 py-1 bg-emerald-50 text-emerald-800 text-xs font-bold rounded-full border border-emerald-200">
                Booking Confirmed
              </span>
              <h3 className="text-2xl font-black text-gray-950">
                You're all set!
              </h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Your reservation for <b>{listing.title}</b> has been confirmed. A receipt and check-in details have been saved to your account.
              </p>
            </div>

            <div className="bg-gray-50 rounded-2xl p-4 text-xs space-y-2 border border-gray-100">
              <div className="flex justify-between">
                <span className="text-gray-500">Confirmation ID:</span>
                <span className="font-mono font-bold text-gray-900">
                  {confirmedBooking.id || confirmedBooking._id}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Dates:</span>
                <span className="font-medium text-gray-900">
                  {formatDate(confirmedBooking.checkIn)} – {formatDate(confirmedBooking.checkOut)} ({confirmedBooking.nights} nights)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Guests:</span>
                <span className="font-medium text-gray-900">{confirmedBooking.guestCount} guests</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-gray-200 text-sm font-bold">
                <span>Total Paid:</span>
                <span className="text-rose-600 font-extrabold">
                  {currency === 'INR'
                    ? formatINR(confirmedBooking.totalPriceINR || convertPrice(confirmedBooking.totalPrice))
                    : formatCurrency(confirmedBooking.totalPriceUSD || confirmedBooking.totalPrice, 'USD')}
                </span>
              </div>
            </div>

            <div className="flex space-x-3">
              <button
                type="button"
                onClick={() => setConfirmedBooking(null)}
                className="flex-1 py-3 border border-gray-300 rounded-xl text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Close
              </button>
              <Link to="/my-bookings" className="flex-1">
                <Button variant="primary" size="md" className="w-full py-3">
                  View My Trips
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Friendly Guest Authentication Modal */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        actionType={authModalType}
        propertyTitle={listing.title}
        redirectUrl={
          authModalType === 'booking' && checkIn && checkOut
            ? `/checkout?listingId=${id}&checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}&guests=${guests || 1}`
            : `${location.pathname}?checkIn=${encodeURIComponent(checkIn || '')}&checkOut=${encodeURIComponent(checkOut || '')}&guests=${guests || 1}`
        }
      />

      {/* Show All Amenities Modal */}
      {showAmenitiesModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          onClick={() => setShowAmenitiesModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="amenities-modal-title"
        >
          <div
            className="bg-white rounded-2xl max-w-xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden border border-gray-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <button
                type="button"
                onClick={() => setShowAmenitiesModal(false)}
                className="p-2 -ml-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-full transition cursor-pointer"
                aria-label="Close amenities modal"
              >
                <X className="w-5 h-5" />
              </button>
              <h2 id="amenities-modal-title" className="text-lg font-bold text-gray-950">
                What this place offers
              </h2>
              <div className="w-8" aria-hidden="true" />
            </div>

            {/* Optional search input for long lists */}
            {((listing.amenities && listing.amenities.length > 0) ? listing.amenities : []).length > 8 && (
              <div className="px-6 pt-4 pb-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={amenityFilter}
                    onChange={(e) => setAmenityFilter(e.target.value)}
                    placeholder="Search amenities..."
                    className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]/30 focus:border-[#FF385C]"
                  />
                  {amenityFilter && (
                    <button
                      type="button"
                      onClick={() => setAmenityFilter('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs font-semibold"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Scrollable list */}
            <div className="p-6 overflow-y-auto space-y-4">
              {(() => {
                const allAmenities =
                  listing.amenities && listing.amenities.length > 0
                    ? listing.amenities
                    : ['Wifi', 'Kitchen', 'Free parking on premises', 'Air conditioning'];
                const filtered = amenityFilter.trim()
                  ? allAmenities.filter((a) => a.toLowerCase().includes(amenityFilter.toLowerCase().trim()))
                  : allAmenities;

                if (filtered.length === 0) {
                  return (
                    <div className="py-8 text-center text-sm text-gray-500">
                      No amenities matching &ldquo;{amenityFilter}&rdquo;
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-6 pt-1">
                    {filtered.map((amenity) => {
                      const Icon = getAmenityIcon(amenity);
                      return (
                        <div key={amenity} className="flex items-center space-x-3.5 py-1">
                          <Icon className="w-5 h-5 text-gray-700 flex-shrink-0" strokeWidth={1.75} />
                          <span className="font-normal text-gray-800 leading-snug">{amenity}</span>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 border-t border-gray-100 bg-gray-50/70 flex items-center justify-between text-xs text-gray-500">
              <span>
                {((listing.amenities && listing.amenities.length > 0) ? listing.amenities : []).length} amenities available
              </span>
              <button
                type="button"
                onClick={() => setShowAmenitiesModal(false)}
                className="px-4 py-2 bg-gray-900 text-white font-semibold rounded-xl hover:bg-gray-800 transition cursor-pointer text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Polished Share Modal */}
      {showShareModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          onClick={() => setShowShareModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-modal-title"
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-gray-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="p-2 -ml-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-full transition cursor-pointer"
                aria-label="Close share modal"
              >
                <X className="w-5 h-5" />
              </button>
              <h2 id="share-modal-title" className="text-base sm:text-lg font-bold text-gray-950">
                Share this place
              </h2>
              <div className="w-8" aria-hidden="true" />
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 overflow-y-auto">
              {/* Property Preview Card */}
              <div className="flex items-center space-x-3.5 p-3 rounded-xl bg-gray-50 border border-gray-100">
                {listing.images && listing.images[0] ? (
                  <img
                    src={listing.images[0]}
                    alt={listing.title}
                    className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-lg bg-gray-200 flex items-center justify-center flex-shrink-0 text-gray-400">
                    <MapPin className="w-6 h-6" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-gray-950 truncate">
                    {listing.title}
                  </h3>
                  <p className="text-xs text-gray-500 truncate mt-0.5">
                    {locationString || `${listing.location?.city}, ${listing.location?.country}`}
                  </p>
                  <p className="text-xs font-semibold text-gray-900 mt-1">
                    {currency === 'INR'
                      ? formatINR(convertPrice(listing.pricePerNight))
                      : formatCurrency(listing.pricePerNight, 'USD')}
                    <span className="font-normal text-gray-500"> / night</span>
                  </p>
                </div>
              </div>

              {/* Share Options */}
              <div className="space-y-2.5">
                {/* 1. Copy Link Button */}
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="w-full flex items-center justify-between p-3.5 rounded-xl border border-gray-200 hover:border-gray-300 hover:bg-gray-50/80 active:bg-gray-100 transition cursor-pointer group text-left"
                >
                  <div className="flex items-center space-x-3.5">
                    <div className="w-10 h-10 rounded-full bg-rose-50 text-[#FF385C] flex items-center justify-center flex-shrink-0">
                      {copied ? (
                        <Check className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Copy className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <span className="block text-sm font-bold text-gray-900">
                        {copied ? 'Link copied to clipboard!' : 'Copy Link'}
                      </span>
                      <span className="block text-xs text-gray-500">
                        {copied ? 'Ready to paste and share' : 'Share URL with friends'}
                      </span>
                    </div>
                  </div>
                  {copied ? (
                    <span className="px-2.5 py-1 text-xs font-bold text-emerald-700 bg-emerald-50 rounded-md border border-emerald-200">
                      Copied!
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-gray-400 group-hover:text-gray-700">
                      Copy
                    </span>
                  )}
                </button>

                {/* 2. WhatsApp */}
                <a
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                    `Check out ${listing.title} on StayFinder: ${typeof window !== 'undefined' ? window.location.href : ''}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-between p-3.5 rounded-xl border border-gray-200 hover:border-gray-300 hover:bg-gray-50/80 active:bg-gray-100 transition cursor-pointer group text-left"
                >
                  <div className="flex items-center space-x-3.5">
                    <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
                      <MessageCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="block text-sm font-bold text-gray-900">
                        WhatsApp
                      </span>
                      <span className="block text-xs text-gray-500">
                        Send in chat or group
                      </span>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-gray-700" />
                </a>

                {/* 3. Email */}
                <a
                  href={`mailto:?subject=${encodeURIComponent(
                    `Check out this stay: ${listing.title}`
                  )}&body=${encodeURIComponent(
                    `Hey,\n\nI thought you might like this property on StayFinder:\n${listing.title}\n${locationString}\n\nView details: ${typeof window !== 'undefined' ? window.location.href : ''}`
                  )}`}
                  className="w-full flex items-center justify-between p-3.5 rounded-xl border border-gray-200 hover:border-gray-300 hover:bg-gray-50/80 active:bg-gray-100 transition cursor-pointer group text-left"
                >
                  <div className="flex items-center space-x-3.5">
                    <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                      <Mail className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="block text-sm font-bold text-gray-900">
                        Email
                      </span>
                      <span className="block text-xs text-gray-500">
                        Send details via your email client
                      </span>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-gray-700" />
                </a>

                {/* 4. Native Device Share (where supported) */}
                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="w-full flex items-center justify-between p-3.5 rounded-xl border border-gray-200 hover:border-gray-300 hover:bg-gray-50/80 active:bg-gray-100 transition cursor-pointer group text-left"
                  >
                    <div className="flex items-center space-x-3.5">
                      <div className="w-10 h-10 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0">
                        <Share2 className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="block text-sm font-bold text-gray-900">
                          More options
                        </span>
                        <span className="block text-xs text-gray-500">
                          Share using your device's apps
                        </span>
                      </div>
                    </div>
                    <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-gray-700" />
                  </button>
                )}
              </div>

              {/* Direct Link Box */}
              <div className="pt-2 border-t border-gray-100">
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Property URL
                </label>
                <div className="flex items-center space-x-2">
                  <div className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-600 font-mono truncate select-all">
                    {typeof window !== 'undefined' ? window.location.href : ''}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="px-4 py-2 bg-gray-950 hover:bg-gray-800 active:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer flex-shrink-0"
                  >
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 border-t border-gray-100 bg-gray-50/70 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="px-4 py-2 border border-gray-300 bg-white text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition cursor-pointer text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
