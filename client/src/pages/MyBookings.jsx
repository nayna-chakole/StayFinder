/**
 * MyBookings Page
 * Displays authenticated user's real reservations retrieved from GET /api/bookings/my-bookings
 * Features booking cards, prices in Indian Rupees (INR), and cancellation management.
 */

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import { useCurrency } from '../context/CurrencyContext.jsx';
import bookingService from '../services/booking.service.js';
import paymentService from '../services/payment.service.js';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';
import { formatINR, formatCurrency } from '../utils/formatCurrency.js';
import { formatDate } from '../utils/formatDate.js';
import BookingReceiptModal from '../components/booking/BookingReceiptModal.jsx';
import {
  CalendarDays,
  MapPin,
  Users,
  AlertTriangle,
  XCircle,
  Clock,
  CheckCircle2,
  ExternalLink,
  CreditCard,
  Receipt,
  ShieldCheck,
  RefreshCw,
  Star,
  Printer,
} from 'lucide-react';

export default function MyBookings() {
  const { user } = useAuth();
  const { currency, exchangeRate } = useCurrency();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Tabs & filters state
  const [activeTab, setActiveTab] = useState('upcoming'); // 'upcoming' | 'past' | 'cancelled'

  // Cancellation state
  const [cancelModalId, setCancelModalId] = useState(null);
  const [cancelReason, setCancelReason] = useState('Change of travel plans');
  const [cancelling, setCancelling] = useState(false);
  const [cancelSuccessMsg, setCancelSuccessMsg] = useState('');

  // Official Receipt Modal state
  const [receiptBooking, setReceiptBooking] = useState(null);
  const [releasingHoldId, setReleasingHoldId] = useState(null);
  const [tickNow, setTickNow] = useState(() => Date.now());

  const now = new Date();

  const upcomingBookings = bookings.filter((b) => {
    if (b.status === 'cancelled') return false;
    if (b.status === 'completed') return false;
    const co = b.checkOut ? new Date(b.checkOut) : null;
    return !co || co >= now;
  });

  const pastBookings = bookings.filter((b) => {
    if (b.status === 'cancelled') return false;
    if (b.status === 'completed') return true;
    const co = b.checkOut ? new Date(b.checkOut) : null;
    return co && co < now;
  });

  const cancelledBookings = bookings.filter((b) => b.status === 'cancelled');

  const tabs = [
    { id: 'upcoming', label: 'Upcoming', count: upcomingBookings.length },
    { id: 'past', label: 'Past Stays', count: pastBookings.length },
    { id: 'cancelled', label: 'Cancelled', count: cancelledBookings.length },
  ];

  const currentBookings =
    activeTab === 'upcoming'
      ? upcomingBookings
      : activeTab === 'past'
      ? pastBookings
      : cancelledBookings;

  const fetchBookings = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await bookingService.getMyBookings();
      if (res?.data?.bookings) {
        setBookings(res.data.bookings);
      } else {
        setBookings([]);
      }
    } catch (err) {
      setError(err.message || 'Unable to retrieve your bookings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  // Tick every second while user has an active pending reservation hold
  const hasActivePendingHold = bookings.some(
    (b) => b.status === 'pending' && b.expiresAt && new Date(b.expiresAt).getTime() > tickNow
  );
  useEffect(() => {
    if (!hasActivePendingHold) return;
    const interval = setInterval(() => {
      setTickNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [hasActivePendingHold]);

  const handleReleaseHold = async (bookingId) => {
    setReleasingHoldId(bookingId);
    setError(null);
    try {
      await paymentService.cancelHold(bookingId);
      setCancelSuccessMsg('Reservation hold released. The dates are now available again.');
      await fetchBookings();
    } catch (err) {
      setError(err.message || 'Failed to release reservation hold.');
    } finally {
      setReleasingHoldId(null);
    }
  };

  const handleCancelBooking = async () => {
    if (!cancelModalId) return;
    setCancelling(true);
    setError(null);

    try {
      await bookingService.cancelBooking(cancelModalId, cancelReason);
      setCancelSuccessMsg('Reservation cancelled successfully. The dates are now freed.');
      setCancelModalId(null);
      await fetchBookings();
    } catch (err) {
      setError(err.message || 'Failed to cancel reservation.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#FF385C]">
            Travel Portal
          </span>
          <h1 className="text-3xl font-extrabold text-gray-950 tracking-tight">
            My Trips & Reservations
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Review your upcoming getaways, past stays, receipts, and cancellation options.
          </p>
        </div>

        {cancelSuccessMsg && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between text-xs font-semibold text-emerald-800">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{cancelSuccessMsg}</span>
            </div>
            <button
              onClick={() => setCancelSuccessMsg('')}
              className="text-emerald-700 hover:text-black"
            >
              ✕
            </button>
          </div>
        )}

        {error && <ErrorMessage title="Reservation Notice" message={error} />}

        {/* Navigation Tabs */}
        {!loading && bookings.length > 0 && (
          <div className="flex items-center space-x-2 border-b border-gray-200 pb-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-gray-900 text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                    activeTab === tab.id
                      ? 'bg-white/20 text-white'
                      : 'bg-gray-200 text-gray-700'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="py-16">
            <Loader text="Loading your reservations..." />
          </div>
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="No trips booked... yet!"
            description="Time to pack your bags and explore something new. Discover cabins, beachfront villas, and luxury apartments worldwide."
            actionLabel="Discover Stays"
            onAction={() => navigate('/')}
          />
        ) : currentBookings.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title={
              activeTab === 'upcoming'
                ? 'No upcoming trips'
                : activeTab === 'past'
                ? 'No past trips'
                : 'No cancelled reservations'
            }
            description={
              activeTab === 'upcoming'
                ? "You don't have any upcoming reservations. When you're ready to plan your next getaway, explore our collection of stays."
                : activeTab === 'past'
                ? 'Your completed stays and travel history will appear here once you finish a trip.'
                : 'You have not cancelled any bookings.'
            }
            actionLabel={activeTab === 'upcoming' ? 'Discover Stays' : undefined}
            onAction={activeTab === 'upcoming' ? () => navigate('/') : undefined}
          />
        ) : (
          <div className="space-y-6">
            {currentBookings.map((booking) => {
              const bookingId = booking.id || booking._id;
              const listing = booking.listing || {};
              const listingId = listing.id || listing._id;
              const isCancelled = booking.status === 'cancelled';
              const isConfirmed = booking.status === 'confirmed';
              const isPendingHold = booking.status === 'pending';
              const holdRemainingSec =
                isPendingHold && booking.expiresAt
                  ? Math.max(0, Math.floor((new Date(booking.expiresAt).getTime() - tickNow) / 1000))
                  : 0;
              const isHoldActive = isPendingHold && holdRemainingSec > 0;
              const formatHoldMMSS = (sec) =>
                `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
              const isPastOrCompleted =
                !isCancelled &&
                !isPendingHold &&
                (booking.status === 'completed' || (booking.checkOut && new Date(booking.checkOut) < now));

              const rate = booking.exchangeRate || exchangeRate || 86.5;
              const inrTotal =
                booking.totalPriceINR ||
                (booking.currency === 'INR'
                  ? Number(booking.totalPrice)
                  : Math.round((Number(booking.totalPrice) || 0) * rate));
              const usdTotal =
                booking.totalPriceUSD ||
                (booking.currency === 'USD'
                  ? Number(booking.totalPrice)
                  : Math.round(((Number(booking.totalPrice) || 0) / rate) * 100) / 100);

              const payment = booking.payment || {};
              const paymentStatus = booking.paymentStatus || (isConfirmed ? 'paid' : 'unpaid');
              const hasRefund =
                booking.refundStatus === 'processed' ||
                paymentStatus === 'refunded' ||
                (booking.refundAmount && booking.refundAmount > 0);

              const refundDisplay =
                currency === 'INR'
                  ? formatINR(
                      booking.refundAmount
                        ? Math.round(booking.refundAmount * (booking.currency === 'USD' ? rate : 1))
                        : inrTotal
                    )
                  : formatCurrency(
                      booking.refundAmount
                        ? booking.currency === 'INR'
                          ? Math.round((booking.refundAmount / rate) * 100) / 100
                          : booking.refundAmount
                        : usdTotal,
                      'USD'
                    );

              return (
                <div
                  key={bookingId}
                  className="bg-white rounded-3xl border border-gray-200/90 shadow-sm p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 hover:shadow-md transition-shadow"
                >
                  {/* Property Image & Details */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-4 sm:space-y-0 sm:space-x-6 flex-1">
                    <Link
                      to={`/listings/${listingId}`}
                      className="w-full sm:w-44 h-32 rounded-2xl overflow-hidden bg-gray-100 flex-shrink-0 block group"
                    >
                      <img
                        src={(listing.images && listing.images[0]) || ''}
                        alt={listing.title || 'Property'}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </Link>

                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Booking Status Badge */}
                        {/* Status Badge */}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                            isCancelled
                              ? 'bg-gray-100 text-gray-600 line-through'
                              : isPastOrCompleted
                              ? 'bg-blue-50 text-blue-800 border border-blue-200'
                              : isConfirmed
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {isCancelled
                            ? 'Cancelled'
                            : isPastOrCompleted
                            ? 'Completed'
                            : isHoldActive
                            ? `Hold (${formatHoldMMSS(holdRemainingSec)})`
                            : isPendingHold
                            ? 'Hold Expired'
                            : booking.status}
                        </span>

                        {/* Payment Status Badge */}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                            paymentStatus === 'paid'
                              ? 'bg-blue-50 text-blue-800 border border-blue-200'
                              : paymentStatus === 'refunded'
                              ? 'bg-purple-50 text-purple-800 border border-purple-200'
                              : paymentStatus === 'failed'
                              ? 'bg-rose-50 text-rose-800 border border-rose-200'
                              : 'bg-gray-100 text-gray-700 border border-gray-200'
                          }`}
                        >
                          Payment: {paymentStatus}
                        </span>

                        {/* Refund Badge if applicable */}
                        {hasRefund && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-purple-50 text-purple-800 border border-purple-200 flex items-center space-x-1">
                            <RefreshCw className="w-3 h-3 text-purple-600" />
                            <span>Refunded: {refundDisplay}</span>
                          </span>
                        )}

                        <span className="text-xs text-gray-500 font-mono font-medium">
                          Reservation: SF-{String(bookingId).slice(-8).toUpperCase()}
                        </span>
                      </div>

                      <h3 className="text-lg font-bold text-gray-900 leading-snug">
                        <Link
                          to={`/listings/${listingId}`}
                          className="hover:text-[#FF385C] transition flex items-center space-x-1.5"
                        >
                          <span>{listing.title || 'Accommodation'}</span>
                          <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
                        </Link>
                      </h3>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                        <span className="flex items-center space-x-1">
                          <MapPin className="w-3.5 h-3.5 text-[#FF385C]" />
                          <span>
                            {listing.location?.city}, {listing.location?.country}
                          </span>
                        </span>
                        {listing.host?.name && (
                          <>
                            <span>·</span>
                            <span className="font-medium text-gray-700">
                              Hosted by {listing.host.name}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600 pt-1">
                        <span className="flex items-center space-x-1">
                          <CalendarDays className="w-3.5 h-3.5 text-gray-400" />
                          <span className="font-medium">
                            {formatDate(booking.checkIn)} – {formatDate(booking.checkOut)}
                          </span>
                          <span className="text-gray-400">({booking.nights} nights)</span>
                        </span>

                        <span>·</span>

                        <span className="flex items-center space-x-1">
                          <Users className="w-3.5 h-3.5 text-gray-400" />
                          <span>{booking.guestCount} guest{booking.guestCount > 1 ? 's' : ''}</span>
                        </span>

                        {(payment.paymentMethodType || payment.cardLast4) && (
                          <>
                            <span>·</span>
                            <span className="flex items-center space-x-1 text-gray-600">
                              <CreditCard className="w-3.5 h-3.5 text-gray-400" />
                              <span className="capitalize">
                                {payment.paymentMethodType === 'upi'
                                  ? `UPI${payment.upiHandle ? ` · ${payment.upiHandle}` : ''}`
                                  : payment.paymentMethodType === 'netbanking'
                                  ? `Net Banking · ${payment.bankName || payment.paymentProvider || 'Bank'}`
                                  : payment.paymentMethodType === 'wallet'
                                  ? `Wallet · ${payment.walletProvider || payment.paymentProvider || 'Wallet'}`
                                  : `${payment.cardBrand || 'Card'}${payment.cardLast4 ? ` ···· ${payment.cardLast4}` : ''}`}
                              </span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Pricing, Receipt & Actions */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between w-full md:w-auto border-t sm:border-t-0 pt-4 sm:pt-0 border-gray-100">
                    <div className="text-left sm:text-right">
                      <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">
                        {hasRefund ? 'Original Total' : isPendingHold ? 'Amount Due' : 'Total Paid'}
                      </p>
                      <p className="text-xl sm:text-2xl font-black text-gray-950 mt-0.5">
                        {currency === 'INR' ? formatINR(inrTotal) : formatCurrency(usdTotal, 'USD')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-0 sm:mt-4">
                      {isHoldActive && listingId && (
                        <>
                          <Link
                            to={`/checkout?listingId=${listingId}&checkIn=${encodeURIComponent(
                              String(booking.checkIn).slice(0, 10)
                            )}&checkOut=${encodeURIComponent(
                              String(booking.checkOut).slice(0, 10)
                            )}&guests=${booking.guestCount || 1}`}
                            className="px-3.5 py-1.5 bg-[#FF385C] hover:bg-[#E0314F] text-white rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 shadow-xs cursor-pointer"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>Complete Checkout</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleReleaseHold(bookingId)}
                            disabled={releasingHoldId === bookingId}
                            className="px-3.5 py-1.5 border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                          >
                            {releasingHoldId === bookingId ? 'Releasing...' : 'Release Hold'}
                          </button>
                        </>
                      )}

                      {isPastOrCompleted && listingId && (
                        <Link
                          to={`/listings/${listingId}#reviews`}
                          className="px-3.5 py-1.5 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 shadow-xs cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5 fill-amber-400 stroke-amber-400" />
                          <span>Write a Review</span>
                        </Link>
                      )}

                      {/* Official StayFinder Receipt Modal Action */}
                      {!isCancelled && !isPendingHold && (
                        <button
                          type="button"
                          onClick={() => setReceiptBooking(booking)}
                          className="px-3 py-1.5 border border-gray-200 hover:border-gray-400 hover:bg-gray-50 text-gray-800 rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 cursor-pointer shadow-xs"
                        >
                          <Receipt className="w-3.5 h-3.5 text-[#FF385C]" />
                          <span>Receipt</span>
                        </button>
                      )}

                      {payment.receiptUrl && !isPendingHold && (
                        <a
                          href={payment.receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 border border-gray-200 hover:border-gray-400 hover:bg-gray-50 text-gray-500 rounded-xl text-xs font-medium transition flex items-center space-x-1 cursor-pointer"
                          title="View on Stripe"
                        >
                          <span>Stripe</span>
                          <ExternalLink className="w-3 h-3 text-gray-400" />
                        </a>
                      )}

                      {/* Cancel Reservation if Eligible */}
                      {isConfirmed &&
                        !isPastOrCompleted &&
                        (!booking.checkIn || new Date(booking.checkIn) > now) && (
                          <button
                            type="button"
                            onClick={() => setCancelModalId(bookingId)}
                            className="px-3.5 py-1.5 border border-gray-300 hover:border-rose-400 hover:bg-rose-50 text-gray-700 hover:text-rose-700 rounded-xl text-xs font-semibold transition cursor-pointer"
                          >
                            Cancel Reservation
                          </button>
                        )}

                      {isCancelled && (
                        <span className="text-xs text-gray-400 italic">
                          Cancelled {booking.cancelledAt ? formatDate(booking.cancelledAt) : ''}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Cancellation Confirmation Modal */}
      {cancelModalId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-5 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="text-xl font-bold text-gray-950">
                Cancel this reservation?
              </h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Cancelling will release the dates immediately so other travelers can reserve them.
              </p>
            </div>

            {/* Refund Policy Notice */}
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-left space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 block">
                Refund Guarantee
              </span>
              <p className="text-xs text-amber-900 leading-normal">
                Confirmed reservations cancelled before check-in receive an instant 100% refund returned directly to your payment method through Stripe.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Reason for cancellation
              </label>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                disabled={cancelling}
                className="w-full text-xs rounded-xl border border-gray-300 p-2.5 text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#FF385C] disabled:opacity-50"
              >
                <option value="Change of travel plans">Change of travel plans</option>
                <option value="Found alternative accommodation">Found alternative accommodation</option>
                <option value="Booking dates no longer work">Booking dates no longer work</option>
                <option value="Personal emergency">Personal emergency</option>
              </select>
            </div>

            <div className="flex space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setCancelModalId(null)}
                disabled={cancelling}
                className="flex-1 py-2.5 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
              >
                Keep Reservation
              </button>
              <Button
                variant="danger"
                size="md"
                isLoading={cancelling}
                disabled={cancelling}
                onClick={handleCancelBooking}
                className="flex-1"
              >
                Confirm Cancellation
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Official Receipt Modal */}
      {receiptBooking && (
        <BookingReceiptModal
          booking={receiptBooking}
          onClose={() => setReceiptBooking(null)}
        />
      )}
    </div>
  );
}
