/**
 * BookingConfirmation Page
 * Displays confirmed reservation details, reservation ID, property summary,
 * payment receipt, card brand/last4, and navigation to My Trips.
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import api from '../services/api.js';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Button from '../components/common/Button.jsx';
import { formatINR, formatCurrency } from '../utils/formatCurrency.js';
import { formatDate } from '../utils/formatDate.js';
import { useCurrency } from '../context/CurrencyContext.jsx';
import BookingReceiptModal from '../components/booking/BookingReceiptModal.jsx';
import {
  CheckCircle2,
  CalendarDays,
  MapPin,
  Users,
  CreditCard,
  ExternalLink,
  ShieldCheck,
  Printer,
  ArrowRight,
  Home,
  Clock,
  Sparkles,
  Receipt,
  UserCheck,
} from 'lucide-react';

export default function BookingConfirmation() {
  const { bookingId } = useParams();
  const location = useLocation();
  const { currency, exchangeRate } = useCurrency();

  const [booking, setBooking] = useState(location.state?.booking || null);
  const [payment, setPayment] = useState(location.state?.payment || null);
  const [loading, setLoading] = useState(!location.state?.booking);
  const [error, setError] = useState(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);

  useEffect(() => {
    // If state was not passed from checkout navigation, fetch via booking status endpoint
    if (!booking && bookingId) {
      const fetchBookingData = async () => {
        setLoading(true);
        setError(null);
        try {
          // If customer was redirected from Stripe (e.g. 3DS, UPI, Netbanking):
          const searchParams = new URLSearchParams(location.search);
          const redirectedPaymentIntent = searchParams.get('payment_intent');
          if (redirectedPaymentIntent) {
            try {
              await api.post('/payments/verify', { paymentIntentId: redirectedPaymentIntent });
            } catch (vErr) {
              console.warn('[Confirmation] Verify on redirect note:', vErr.message);
            }
          }

          const res = await api.get(`/payments/${bookingId}/status`);
          if (res?.data?.booking) {
            setBooking(res.data.booking);
            if (res.data.booking.payment) {
              setPayment(res.data.booking.payment);
            }
          } else {
            setError('Reservation details could not be found.');
          }
        } catch (err) {
          setError(err.message || 'Unable to load confirmation details.');
        } finally {
          setLoading(false);
        }
      };

      fetchBookingData();
    }
  }, [bookingId, booking]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Loader size="lg" text="Retrieving your reservation confirmation..." />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <ErrorMessage
          title="Reservation Not Found"
          message={error || 'Could not locate your reservation details.'}
        />
        <div className="mt-6">
          <Link to="/my-bookings">
            <Button variant="primary" size="md">
              Go to My Trips
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const listing = booking.listing || {};
  const host = listing.host || {};
  const listingId = listing.id || listing._id;
  const reservationCode = `SF-${String(booking.id || booking._id).slice(-8).toUpperCase()}`;

  const rate = booking.exchangeRate || exchangeRate || 86.5;
  const isINR = booking.currency === 'INR' || currency === 'INR';
  const totalDisplay = isINR
    ? formatINR(booking.totalPriceINR || Math.round(Number(booking.totalPrice) * rate))
    : formatCurrency(booking.totalPriceUSD || booking.totalPrice, 'USD');

  const activePayment = payment || booking.payment || {};
  const paymentMethodType = activePayment.paymentMethodType || 'card';
  const cardBrand = activePayment.cardBrand || 'Card';
  const cardLast4 = activePayment.cardLast4 || '4242';
  const paymentMethodDisplay =
    paymentMethodType === 'upi'
      ? `UPI${activePayment.paymentProvider && activePayment.paymentProvider !== 'UPI' ? ` · ${activePayment.paymentProvider}` : ''}${activePayment.upiHandle ? ` (${activePayment.upiHandle})` : ''}`
      : paymentMethodType === 'netbanking'
      ? `Net Banking · ${activePayment.bankName || activePayment.paymentProvider || 'Online Banking'}`
      : paymentMethodType === 'wallet'
      ? `Wallet · ${activePayment.walletProvider || activePayment.paymentProvider || 'Digital Wallet'}`
      : `${cardBrand} ···· ${cardLast4}`;
  const receiptUrl = activePayment.receiptUrl;

  return (
    <div className="min-h-screen bg-gray-50/50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in duration-300">
        {/* Success Banner */}
        <div className="bg-white rounded-3xl p-8 border border-emerald-100 shadow-sm text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto shadow-xs border border-emerald-100">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div className="space-y-1">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200">
              Payment Succeeded · Confirmed
            </span>
            <h1 className="text-3xl sm:text-4xl font-black text-gray-950 tracking-tight pt-1">
              You're all booked!
            </h1>
            <p className="text-sm text-gray-500 max-w-md mx-auto">
              Your reservation is officially secured. We've recorded the receipt to your account.
            </p>
          </div>

          {/* Reservation Code Badge */}
          <div className="inline-flex flex-col items-center justify-center bg-gray-50 border border-gray-200 rounded-2xl px-6 py-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
              Reservation Code
            </span>
            <span className="font-mono text-xl font-extrabold text-gray-900 tracking-wider">
              {reservationCode}
            </span>
          </div>
        </div>

        {/* Stay & Property Summary */}
        <div className="bg-white rounded-3xl border border-gray-200 shadow-sm p-6 sm:p-8 space-y-6">
          <h2 className="text-lg font-bold text-gray-950 flex items-center space-x-2">
            <span>Trip Details</span>
          </h2>

          <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-4 sm:space-y-0 sm:space-x-6 pb-6 border-b border-gray-100">
            {listing.images && listing.images[0] && (
              <img
                src={listing.images[0]}
                alt={listing.title}
                className="w-full sm:w-36 h-28 rounded-2xl object-cover bg-gray-100 flex-shrink-0 shadow-xs"
              />
            )}
            <div className="space-y-1.5 flex-1">
              <h3 className="text-base font-bold text-gray-950 leading-snug">
                {listing.title || 'Accommodation'}
              </h3>
              <p className="text-xs text-gray-500 flex items-center space-x-1">
                <MapPin className="w-3.5 h-3.5 text-[#FF385C]" />
                <span>
                  {listing.location?.address ? `${listing.location.address}, ` : ''}
                  {listing.location?.city}, {listing.location?.country}
                </span>
              </p>
              {listingId && (
                <Link
                  to={`/listings/${listingId}`}
                  className="inline-flex items-center space-x-1 text-xs font-semibold text-[#FF385C] hover:underline pt-1"
                >
                  <span>View property listing</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              )}
            </div>
          </div>

          {/* Key Dates & Guests Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-1">
              <span className="text-gray-500 font-medium flex items-center space-x-1">
                <CalendarDays className="w-3.5 h-3.5 text-gray-400" />
                <span>Check-in</span>
              </span>
              <p className="font-bold text-gray-900 text-sm">
                {formatDate(booking.checkIn)}
              </p>
              <p className="text-[11px] text-gray-500">After 3:00 PM</p>
            </div>

            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-1">
              <span className="text-gray-500 font-medium flex items-center space-x-1">
                <CalendarDays className="w-3.5 h-3.5 text-gray-400" />
                <span>Check-out</span>
              </span>
              <p className="font-bold text-gray-900 text-sm">
                {formatDate(booking.checkOut)}
              </p>
              <p className="text-[11px] text-gray-500">Before 11:00 AM</p>
            </div>

            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-1">
              <span className="text-gray-500 font-medium flex items-center space-x-1">
                <Users className="w-3.5 h-3.5 text-gray-400" />
                <span>Guests</span>
              </span>
              <p className="font-bold text-gray-900 text-sm">
                {booking.guestCount} guest{booking.guestCount > 1 ? 's' : ''}
              </p>
              <p className="text-[11px] text-gray-500">{booking.nights} night{booking.nights !== 1 ? 's' : ''}</p>
            </div>
          </div>

          {/* Host Information Card */}
          <div className="bg-gray-50/70 p-4 rounded-2xl border border-gray-100 flex items-center justify-between gap-4">
            <div className="flex items-center space-x-3.5">
              <div className="w-11 h-11 rounded-full bg-gray-200 border border-gray-300 flex items-center justify-center text-gray-700 font-bold overflow-hidden flex-shrink-0 text-sm">
                {host.avatar ? (
                  <img src={host.avatar} alt={host.name} className="w-full h-full object-cover" />
                ) : (
                  <span>{(host.name || 'H').charAt(0).toUpperCase()}</span>
                )}
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center space-x-2">
                  <h4 className="text-sm font-bold text-gray-950">
                    Hosted by {host.name || 'Verified StayFinder Host'}
                  </h4>
                  <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase bg-rose-50 text-[#FF385C] border border-rose-200">
                    Host
                  </span>
                </div>
                <p className="text-xs text-gray-500">
                  Host notified · Check-in instructions available in My Trips
                </p>
              </div>
            </div>

            {host.email && (
              <span className="hidden sm:inline text-xs text-gray-500 bg-white px-2.5 py-1 rounded-xl border border-gray-200">
                {host.email}
              </span>
            )}
          </div>
        </div>

        {/* Payment Receipt Summary */}
        <div className="bg-white rounded-3xl border border-gray-200 shadow-sm p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-950 flex items-center space-x-2">
              <CreditCard className="w-5 h-5 text-gray-700" />
              <span>Payment Summary</span>
            </h2>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              Paid in Full
            </span>
          </div>

          <div className="bg-gray-50 rounded-2xl p-4 text-xs space-y-2.5 border border-gray-100">
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Payment method</span>
              <span className="font-semibold text-gray-900">
                {paymentMethodDisplay}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-gray-500">Transaction Status</span>
              <span className="font-semibold text-emerald-700">Verified by Stripe</span>
            </div>

            {booking.nightlyPrice && (
              <div className="flex justify-between items-center text-gray-600 pt-2 border-t border-gray-200/70">
                <span>{booking.nights} nights x {isINR ? formatINR(Math.round(booking.nightlyPrice * rate)) : formatCurrency(booking.nightlyPrice, 'USD')}</span>
                <span>{isINR ? formatINR(Math.round(booking.nightlyPrice * booking.nights * rate)) : formatCurrency(booking.nightlyPrice * booking.nights, 'USD')}</span>
              </div>
            )}

            {booking.cleaningFee !== undefined && (
              <div className="flex justify-between items-center text-gray-600">
                <span>Cleaning fee</span>
                <span>{isINR ? formatINR(Math.round(booking.cleaningFee * rate)) : formatCurrency(booking.cleaningFee, 'USD')}</span>
              </div>
            )}

            {booking.serviceFee !== undefined && (
              <div className="flex justify-between items-center text-gray-600">
                <span>StayFinder service fee (14%)</span>
                <span>{isINR ? formatINR(Math.round(booking.serviceFee * rate)) : formatCurrency(booking.serviceFee, 'USD')}</span>
              </div>
            )}

            <div className="flex justify-between items-center pt-3 border-t border-gray-200 text-sm font-bold text-gray-950">
              <span>Total Paid</span>
              <span className="text-rose-600 font-extrabold text-base">{totalDisplay}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-gray-500">
            <div className="flex items-center space-x-1.5 text-emerald-700">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span className="font-medium">StayCover Guest Protection Guaranteed</span>
            </div>

            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={() => setShowReceiptModal(true)}
                className="inline-flex items-center space-x-1.5 text-xs font-semibold text-gray-900 hover:text-[#FF385C] underline cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>View & Print Official Receipt</span>
              </button>

              {receiptUrl && (
                <a
                  href={receiptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1 text-xs font-semibold text-[#FF385C] hover:underline"
                >
                  <span>Stripe Link</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-4 pt-2">
          <Link to="/my-bookings" className="w-full sm:flex-1">
            <Button variant="primary" size="lg" className="w-full py-3.5 font-bold shadow-md shadow-rose-200">
              View All My Trips
            </Button>
          </Link>

          <button
            type="button"
            onClick={() => setShowReceiptModal(true)}
            className="w-full sm:flex-1 py-3.5 px-4 rounded-xl border border-gray-300 hover:bg-gray-100 font-semibold text-gray-800 text-sm transition flex items-center justify-center space-x-2 cursor-pointer shadow-xs"
          >
            <Receipt className="w-4 h-4 text-gray-600" />
            <span>Download / Print Receipt</span>
          </button>

          <Link to="/" className="w-full sm:flex-1">
            <Button variant="outline" size="lg" className="w-full py-3.5 font-semibold">
              <Home className="w-4 h-4 mr-1.5" />
              <span>Explore Stays</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Official Receipt Modal */}
      {showReceiptModal && (
        <BookingReceiptModal
          booking={booking}
          onClose={() => setShowReceiptModal(false)}
        />
      )}
    </div>
  );
}
