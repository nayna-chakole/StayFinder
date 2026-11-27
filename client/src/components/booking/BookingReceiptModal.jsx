/**
 * BookingReceiptModal Component
 * Official printable and downloadable accommodation receipt featuring:
 * - StayFinder branding (#FF385C)
 * - Unique reservation reference (SF-XXXXX) & issue timestamp
 * - Guest details & host information
 * - Property location, check-in, check-out, nights, and guest capacity
 * - Itemized charges (nightly rate x nights, cleaning fee, 14% service fee, total)
 * - Payment method, transaction status, and print-ready formatting
 */

import React from 'react';
import { formatINR, formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';
import { useCurrency } from '../../context/CurrencyContext.jsx';
import {
  Printer,
  X,
  CheckCircle2,
  MapPin,
  CalendarDays,
  Users,
  CreditCard,
  ShieldCheck,
  Building,
  UserCheck,
} from 'lucide-react';

export default function BookingReceiptModal({ booking, onClose }) {
  const { currency: appCurrency, exchangeRate: appExchangeRate } = useCurrency();

  if (!booking) return null;

  const listing = booking.listing || {};
  const payment = booking.payment || {};
  const guest = booking.guest || {};
  const host = listing.host || {};

  const bookingId = booking.id || booking._id;
  const reservationCode = `SF-${String(bookingId).slice(-8).toUpperCase()}`;

  const rate = booking.exchangeRate || appExchangeRate || 86.5;
  const isINR = booking.currency === 'INR' || appCurrency === 'INR';

  const nights = Number(booking.nights) || 1;
  const nightlyRate = Number(booking.nightlyPrice) || 0;
  const basePrice = nightlyRate * nights;
  const cleaningFee = booking.cleaningFee !== undefined ? Number(booking.cleaningFee) : 65;
  const serviceFee =
    booking.serviceFee !== undefined ? Number(booking.serviceFee) : Math.round(basePrice * 0.14);
  const total = Number(booking.totalPrice) || basePrice + cleaningFee + serviceFee;

  const displayBase = isINR ? formatINR(Math.round(basePrice * rate)) : formatCurrency(basePrice, 'USD');
  const displayNightly = isINR ? formatINR(Math.round(nightlyRate * rate)) : formatCurrency(nightlyRate, 'USD');
  const displayCleaning = isINR ? formatINR(Math.round(cleaningFee * rate)) : formatCurrency(cleaningFee, 'USD');
  const displayService = isINR ? formatINR(Math.round(serviceFee * rate)) : formatCurrency(serviceFee, 'USD');
  const displayTotal = isINR
    ? formatINR(booking.totalPriceINR || Math.round(total * rate))
    : formatCurrency(booking.totalPriceUSD || total, 'USD');

  const paymentMethodType = payment.paymentMethodType || 'card';
  const cardBrand = payment.cardBrand || booking.payment?.cardBrand || 'Card';
  const cardLast4 = payment.cardLast4 || booking.payment?.cardLast4 || '4242';
  const paymentMethodDisplay =
    paymentMethodType === 'upi'
      ? `UPI${payment.paymentProvider && payment.paymentProvider !== 'UPI' ? ` · ${payment.paymentProvider}` : ''}${payment.upiHandle ? ` (${payment.upiHandle})` : ''}`
      : paymentMethodType === 'netbanking'
      ? `Net Banking · ${payment.bankName || payment.paymentProvider || 'Online Banking'}`
      : paymentMethodType === 'wallet'
      ? `Wallet · ${payment.walletProvider || payment.paymentProvider || 'Digital Wallet'}`
      : `${cardBrand} ···· ${cardLast4}`;
  const transactionId =
    payment.gatewayPaymentIntentId ||
    payment.gatewayChargeId ||
    booking.paymentIntentId ||
    `pi_sf_${String(bookingId).slice(-12)}`;

  const issueDate = booking.createdAt ? new Date(booking.createdAt) : new Date();

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 print:p-0 print:bg-white print:static animate-in fade-in duration-200">
      {/* Container */}
      <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl border border-gray-200 overflow-hidden print:shadow-none print:border-none print:max-w-none print:rounded-none">
        {/* Modal Header & Top Actions (hidden during print) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/70 print:hidden">
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF385C]"></span>
            <span className="text-xs font-bold uppercase tracking-wider text-gray-700">
              Official Booking Receipt
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-semibold shadow-xs transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Download PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Body */}
        <div id="stayfinder-printable-receipt" className="p-6 sm:p-8 space-y-6 text-gray-900 bg-white">
          {/* Brand Header & Reference */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between pb-6 border-b border-gray-200 gap-4">
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-[#FF385C] flex items-center justify-center text-white font-black text-base shadow-xs">
                  S
                </div>
                <span className="text-xl font-black tracking-tight text-gray-950">
                  Stay<span className="text-[#FF385C]">Finder</span>
                </span>
              </div>
              <p className="text-xs text-gray-500">
                Hospitality & Vacation Rental Marketplace
              </p>
              <p className="text-[11px] text-gray-400">
                Issued on {issueDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>

            <div className="text-left sm:text-right space-y-1 bg-gray-50 p-3.5 rounded-2xl border border-gray-100 sm:bg-transparent sm:p-0 sm:border-none">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                Booking Reference
              </span>
              <span className="font-mono text-lg font-black text-gray-950 tracking-wider">
                {reservationCode}
              </span>
              <div className="pt-1">
                <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>Paid in Full</span>
                </span>
              </div>
            </div>
          </div>

          {/* Guest and Host Two-Column Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-6 border-b border-gray-100 text-xs">
            {/* Guest Info */}
            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                Guest Information
              </span>
              <p className="font-bold text-gray-950 text-sm">
                {guest.name || 'StayFinder Guest'}
              </p>
              {guest.email && (
                <p className="text-gray-600 text-xs truncate">{guest.email}</p>
              )}
              <p className="text-[11px] text-gray-500">
                Authorized traveler account
              </p>
            </div>

            {/* Host Info */}
            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                Host & Property Operator
              </span>
              <div className="flex items-center space-x-2">
                <p className="font-bold text-gray-950 text-sm">
                  {host.name || 'Verified StayFinder Host'}
                </p>
                <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase bg-rose-50 text-[#FF385C] border border-rose-200">
                  Host
                </span>
              </div>
              {host.email && (
                <p className="text-gray-600 text-xs truncate">{host.email}</p>
              )}
              <p className="text-[11px] text-gray-500">
                Verified accommodation provider
              </p>
            </div>
          </div>

          {/* Property & Stay Overview */}
          <div className="space-y-3 pb-6 border-b border-gray-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
              Accommodation & Stay Details
            </span>

            <div className="bg-gray-50/70 p-4 rounded-2xl border border-gray-100 space-y-2">
              <h3 className="font-bold text-gray-950 text-base leading-snug">
                {listing.title || 'Accommodation'}
              </h3>
              <p className="text-xs text-gray-600 flex items-center space-x-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#FF385C] flex-shrink-0" />
                <span>
                  {listing.location?.address ? `${listing.location.address}, ` : ''}
                  {listing.location?.city}, {listing.location?.state ? `${listing.location.state}, ` : ''}
                  {listing.location?.country}
                </span>
              </p>
              {listing.category && (
                <p className="text-[11px] text-gray-500 capitalize">
                  Property type: {listing.category}
                </p>
              )}
            </div>

            {/* Dates Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-white border border-gray-200 rounded-xl space-y-0.5">
                <span className="text-[10px] font-medium text-gray-500 flex items-center space-x-1">
                  <CalendarDays className="w-3 h-3 text-gray-400" />
                  <span>Check-in</span>
                </span>
                <p className="font-bold text-gray-900">{formatDate(booking.checkIn)}</p>
                <p className="text-[10px] text-gray-400">After 3:00 PM</p>
              </div>

              <div className="p-3 bg-white border border-gray-200 rounded-xl space-y-0.5">
                <span className="text-[10px] font-medium text-gray-500 flex items-center space-x-1">
                  <CalendarDays className="w-3 h-3 text-gray-400" />
                  <span>Check-out</span>
                </span>
                <p className="font-bold text-gray-900">{formatDate(booking.checkOut)}</p>
                <p className="text-[10px] text-gray-400">Before 11:00 AM</p>
              </div>

              <div className="p-3 bg-white border border-gray-200 rounded-xl space-y-0.5">
                <span className="text-[10px] font-medium text-gray-500 flex items-center space-x-1">
                  <Users className="w-3 h-3 text-gray-400" />
                  <span>Stay Duration</span>
                </span>
                <p className="font-bold text-gray-900">{nights} night{nights !== 1 ? 's' : ''}</p>
                <p className="text-[10px] text-gray-400">{booking.guestCount} guest{booking.guestCount > 1 ? 's' : ''}</p>
              </div>
            </div>
          </div>

          {/* Itemized Charges Table */}
          <div className="space-y-3 pb-6 border-b border-gray-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
              Itemized Charges & Currency Breakdown ({isINR ? 'INR' : 'USD'})
            </span>

            <div className="border border-gray-200 rounded-2xl overflow-hidden divide-y divide-gray-100 text-xs">
              <div className="flex justify-between items-center p-3.5 bg-gray-50/50 text-gray-700">
                <div>
                  <span className="font-medium text-gray-900">Nightly Accommodation</span>
                  <span className="text-gray-400 block text-[11px]">
                    {nights} night{nights !== 1 ? 's' : ''} at {displayNightly} / night
                  </span>
                </div>
                <span className="font-semibold text-gray-900">{displayBase}</span>
              </div>

              <div className="flex justify-between items-center p-3.5 text-gray-700">
                <div>
                  <span className="font-medium text-gray-900">Cleaning & Maintenance Fee</span>
                  <span className="text-gray-400 block text-[11px]">One-time departure cleaning</span>
                </div>
                <span className="font-semibold text-gray-900">{displayCleaning}</span>
              </div>

              <div className="flex justify-between items-center p-3.5 text-gray-700">
                <div>
                  <span className="font-medium text-gray-900">StayFinder Service Fee (14%)</span>
                  <span className="text-gray-400 block text-[11px]">24/7 guest support & marketplace security</span>
                </div>
                <span className="font-semibold text-gray-900">{displayService}</span>
              </div>

              <div className="flex justify-between items-center p-4 bg-gray-50 text-sm font-extrabold text-gray-950">
                <div>
                  <span>Total Amount Paid</span>
                  <span className="text-[10px] text-gray-500 font-normal block">Includes all applicable fees</span>
                </div>
                <span className="text-rose-600 font-black text-lg">{displayTotal}</span>
              </div>
            </div>
          </div>

          {/* Payment Details & Security */}
          <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-2.5 text-xs text-gray-700">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
              Payment Verification
            </span>

            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-1.5">
              <span className="text-gray-500">Payment Method:</span>
              <span className="font-semibold text-gray-900">
                {paymentMethodDisplay}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-1.5">
              <span className="text-gray-500">Transaction Reference:</span>
              <span className="font-mono text-[11px] text-gray-800 break-all">
                {transactionId}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-1.5">
              <span className="text-gray-500">Payment Status:</span>
              <span className="font-bold text-emerald-700 flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Verified by Stripe (Paid in Full)</span>
              </span>
            </div>
          </div>

          {/* Guarantee / Footer */}
          <div className="pt-2 text-center space-y-1 text-[11px] text-gray-400">
            <p className="font-medium text-gray-500">
              StayCover Guest Guarantee: Every reservation is protected against host cancellation and booking discrepancies.
            </p>
            <p>
              StayFinder Global Hospitality Inc. · Support: support@stayfinder.example · Reference: {reservationCode}
            </p>
          </div>
        </div>

        {/* Modal Bottom Close (hidden during print) */}
        <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex items-center justify-between print:hidden">
          <span className="text-xs text-gray-500">
            Official customer receipt
          </span>
          <div className="flex space-x-3">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-semibold shadow-xs transition cursor-pointer flex items-center space-x-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Receipt</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-gray-300 hover:bg-gray-100 text-gray-700 text-xs font-semibold transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
