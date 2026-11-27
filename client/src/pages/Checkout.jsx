/**
 * Checkout Page
 * Complete Customer Checkout Experience featuring:
 * 1. Booking summary & property details
 * 2. Check-in, check-out, and guest information
 * 3. Transparent server-calculated price breakdown in INR/USD
 * 4. Stripe Elements payment form with 15-minute temporary reservation hold countdown
 * 5. 3D Secure (SCA) authentication support
 * 6. Clear payment processing, success, failure, and cancellation states
 * 7. Seamless navigation to confirmation page upon verified success
 */

import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';
import listingService from '../services/listing.service.js';
import paymentService from '../services/payment.service.js';
import useAuth from '../hooks/useAuth.js';
import { useCurrency } from '../context/CurrencyContext.jsx';
import { formatINR, formatCurrency } from '../utils/formatCurrency.js';
import { formatDate, calculateNights } from '../utils/formatDate.js';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Button from '../components/common/Button.jsx';
import {
  ShieldCheck,
  Lock,
  Clock,
  CalendarDays,
  Users,
  CreditCard,
  ChevronLeft,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Info,
  Star,
  MapPin,
  ArrowRight,
  XCircle,
  Globe,
  Smartphone,
  Landmark,
  Wallet,
} from 'lucide-react';

/**
 * Stripe Payment Form Component (Child of <Elements>)
 */
function StripeCheckoutForm({
  clientSecret,
  bookingId,
  paymentIntentId,
  totalAmount,
  currency,
  holdExpired,
  onPaymentSuccess,
  onPaymentFailure,
  isProcessing,
  setIsProcessing,
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [errorMessage, setErrorMessage] = useState(null);
  const [elementsLoaded, setElementsLoaded] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isProcessing || holdExpired) return;

    setErrorMessage(null);
    setIsProcessing(true);

    try {
      if (stripe && elements) {
        // Submit Stripe Elements form with 3D Secure SCA support
        const { error: submitError } = await elements.submit();
        if (submitError) {
          setErrorMessage(submitError.message || 'Please check your payment information.');
          setIsProcessing(false);
          onPaymentFailure(submitError.message);
          return;
        }

        const returnUrl = `${window.location.origin}/booking-confirmation/${bookingId}`;

        const result = await stripe.confirmPayment({
          elements,
          clientSecret,
          confirmParams: {
            return_url: returnUrl,
          },
          redirect: 'if_required',
        });

        if (result.error) {
          setErrorMessage(
            result.error.message ||
              'Payment authorization was unsuccessful. Please check your card or try another payment method.'
          );
          setIsProcessing(false);
          onPaymentFailure(result.error.message);
          return;
        }
      }

      // Finalize and verify payment authoritatively with backend
      const verifyRes = await paymentService.verifyPayment(paymentIntentId);
      if (verifyRes?.data?.booking) {
        onPaymentSuccess(verifyRes.data.booking, verifyRes.data.payment);
      } else {
        throw new Error('Payment verification completed but booking record was not returned.');
      }
    } catch (err) {
      const msg = err.message || 'Payment processing failed. Please try again.';
      setErrorMessage(msg);
      setIsProcessing(false);
      onPaymentFailure(msg);
    }
  };

  const formattedTotal =
    currency === 'INR'
      ? formatINR(totalAmount)
      : formatCurrency(totalAmount, 'USD');

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start space-x-3 text-rose-800 animate-in fade-in">
          <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-xs font-bold uppercase tracking-wide">Payment Unsuccessful</h4>
            <p className="text-xs leading-relaxed">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Stripe Payment Element with Accordion layout for dynamic payment methods */}
      <div className="bg-gray-50/70 border border-gray-200 rounded-2xl p-4 sm:p-5">
        <PaymentElement
          id="payment-element"
          onReady={() => setElementsLoaded(true)}
          options={{
            layout: {
              type: 'accordion',
              defaultCollapsed: false,
              radios: true,
              spacedAccordionItems: true,
            },
            wallets: {
              applePay: 'auto',
              googlePay: 'auto',
            },
            fields: {
              billingDetails: 'auto',
            },
          }}
        />
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        isLoading={isProcessing}
        disabled={!stripe || isProcessing || holdExpired}
        className="w-full py-4 text-base font-bold shadow-md shadow-rose-200 cursor-pointer"
      >
        {isProcessing ? 'Authorizing Payment...' : `Authorize & Pay ${formattedTotal}`}
      </Button>
    </form>
  );
}

const POPULAR_BANKS = [
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India (SBI)',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Punjab National Bank',
];

const ALL_BANKS = [
  ...POPULAR_BANKS,
  'Bank of Baroda',
  'Yes Bank',
  'IDFC First Bank',
  'IndusInd Bank',
  'Canara Bank',
  'Union Bank of India',
];

const UPI_APPS = [
  { id: 'Google Pay', label: 'Google Pay', suffix: '@okicici' },
  { id: 'PhonePe', label: 'PhonePe', suffix: '@ybl' },
  { id: 'Paytm', label: 'Paytm', suffix: '@paytm' },
  { id: 'BHIM UPI', label: 'BHIM UPI', suffix: '@upi' },
];

const WALLET_PROVIDERS = [
  'Amazon Pay',
  'Paytm Wallet',
  'PhonePe Wallet',
  'Mobikwik',
];

function detectCardBrand(digits) {
  if (/^4/.test(digits)) return 'visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'mastercard';
  if (/^3[47]/.test(digits)) return 'amex';
  if (/^(60|65|81|82|508)/.test(digits)) return 'rupay';
  if (/^6(?:011|5)/.test(digits)) return 'discover';
  return 'card';
}

function luhnCheck(numStr) {
  let sum = 0;
  let shouldDouble = false;
  for (let i = numStr.length - 1; i >= 0; i--) {
    let digit = parseInt(numStr.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

/**
 * Multi-Method Payment Form (UPI, Credit/Debit Card, Net Banking, Digital Wallets)
 * Used when operating with StayFinder's built-in gateway / test-mode Stripe intents.
 * Strictly PCI-compliant: validates card fields locally and transmits ONLY non-sensitive
 * summary metadata (paymentMethodType, cardBrand, cardLast4, upiHandle, bankName, walletProvider).
 */
function MultiMethodCheckoutForm({
  paymentIntentId,
  totalAmount,
  currency,
  holdExpired,
  onPaymentSuccess,
  onPaymentFailure,
  isProcessing,
  setIsProcessing,
}) {
  const [selectedMethod, setSelectedMethod] = useState('upi');
  const [errorMessage, setErrorMessage] = useState(null);

  // UPI state
  const [upiApp, setUpiApp] = useState('Google Pay');
  const [upiId, setUpiId] = useState('');

  // Card state (never sent raw to server)
  const [cardHolderName, setCardHolderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  // Net Banking state
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');

  // Wallet state
  const [selectedWallet, setSelectedWallet] = useState('Amazon Pay');
  const [walletMobile, setWalletMobile] = useState('');

  const formattedTotal =
    currency === 'INR'
      ? formatINR(totalAmount)
      : formatCurrency(totalAmount, 'USD');

  const rawCardDigits = cardNumber.replace(/\D/g, '');
  const detectedBrand = detectCardBrand(rawCardDigits);

  const handleCardNumberChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
    const grouped = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
    setCardNumber(grouped);
  };

  const handleExpiryChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) {
      setCardExpiry(`${digits.slice(0, 2)}/${digits.slice(2)}`);
    } else {
      setCardExpiry(digits);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isProcessing || holdExpired) return;
    setErrorMessage(null);

    let paymentDetails = null;

    if (selectedMethod === 'upi') {
      const trimmedUpi = upiId.trim();
      const upiRegex = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;
      if (!upiRegex.test(trimmedUpi)) {
        setErrorMessage('Please enter a valid UPI ID (for example: rahul@okicici or priya@ybl).');
        return;
      }
      paymentDetails = {
        paymentMethodType: 'upi',
        upiHandle: trimmedUpi,
        paymentProvider: upiApp,
      };
    } else if (selectedMethod === 'card') {
      if (!cardHolderName.trim() || cardHolderName.trim().length < 2) {
        setErrorMessage('Please enter the cardholder name as shown on your card.');
        return;
      }
      if (rawCardDigits.length < 13 || rawCardDigits.length > 16 || !luhnCheck(rawCardDigits)) {
        setErrorMessage('Please enter a valid credit or debit card number.');
        return;
      }
      const expMatch = /^(\d{2})\/(\d{2})$/.exec(cardExpiry.trim());
      if (!expMatch) {
        setErrorMessage('Please enter card expiry in MM/YY format.');
        return;
      }
      const expMonth = parseInt(expMatch[1], 10);
      const expYear = 2000 + parseInt(expMatch[2], 10);
      const now = new Date();
      if (
        expMonth < 1 ||
        expMonth > 12 ||
        expYear < now.getFullYear() ||
        (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)
      ) {
        setErrorMessage('Your card expiry date appears invalid or expired.');
        return;
      }
      const cvvDigits = cardCvv.replace(/\D/g, '');
      if (cvvDigits.length < 3 || cvvDigits.length > 4) {
        setErrorMessage('Please enter a valid 3 or 4 digit CVV security code.');
        return;
      }

      // Strictly transmit ONLY card brand and last 4 digits (never PAN or CVV)
      paymentDetails = {
        paymentMethodType: 'card',
        cardBrand: detectedBrand,
        cardLast4: rawCardDigits.slice(-4),
      };
    } else if (selectedMethod === 'netbanking') {
      if (!selectedBank) {
        setErrorMessage('Please select your bank to proceed with Net Banking.');
        return;
      }
      paymentDetails = {
        paymentMethodType: 'netbanking',
        bankName: selectedBank,
      };
    } else if (selectedMethod === 'wallet') {
      const mobileDigits = walletMobile.replace(/\D/g, '');
      if (mobileDigits.length < 10) {
        setErrorMessage('Please enter the 10-digit mobile number linked to your wallet.');
        return;
      }
      paymentDetails = {
        paymentMethodType: 'wallet',
        walletProvider: selectedWallet,
      };
    }

    setIsProcessing(true);
    try {
      const verifyRes = await paymentService.verifyPayment(paymentIntentId, paymentDetails);
      if (verifyRes?.data?.booking) {
        onPaymentSuccess(verifyRes.data.booking, verifyRes.data.payment);
      } else {
        throw new Error('Payment verification completed but booking record was not returned.');
      }
    } catch (err) {
      const msg = err.message || 'Payment authorization failed. Please check your details and retry.';
      setErrorMessage(msg);
      onPaymentFailure(msg);
      setIsProcessing(false);
    }
  };

  const methods = [
    { id: 'upi', label: 'UPI', sub: 'GPay, PhonePe, Paytm', icon: Smartphone },
    { id: 'card', label: 'Card', sub: 'Visa, Mastercard, RuPay', icon: CreditCard },
    { id: 'netbanking', label: 'Net Banking', sub: 'All major banks', icon: Landmark },
    { id: 'wallet', label: 'Wallets', sub: 'Amazon Pay, Paytm', icon: Wallet },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start space-x-3 text-rose-800 animate-in fade-in">
          <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-xs font-bold uppercase tracking-wide">Payment Validation</h4>
            <p className="text-xs leading-relaxed">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Method Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {methods.map((m) => {
          const Icon = m.icon;
          const active = selectedMethod === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setSelectedMethod(m.id);
                setErrorMessage(null);
              }}
              className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between space-y-1.5 ${
                active
                  ? 'border-[#FF385C] bg-rose-50/70 ring-1 ring-[#FF385C] shadow-2xs'
                  : 'border-gray-200 bg-white hover:border-gray-400'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#FF385C]' : 'text-gray-600'}`} />
              <div>
                <p className={`text-xs font-bold ${active ? 'text-gray-950' : 'text-gray-800'}`}>
                  {m.label}
                </p>
                <p className="text-[10px] text-gray-500 leading-tight mt-0.5">{m.sub}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* UPI Panel */}
      {selectedMethod === 'upi' && (
        <div className="bg-gray-50/70 border border-gray-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-gray-800">Select UPI App</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {UPI_APPS.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setUpiApp(app.id)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    upiApp === app.id
                      ? 'border-gray-950 bg-gray-950 text-white'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'
                  }`}
                >
                  {app.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="checkout-upi-id" className="block text-xs font-bold text-gray-800">
              UPI ID / VPA
            </label>
            <input
              id="checkout-upi-id"
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder={`yourname${UPI_APPS.find((a) => a.id === upiApp)?.suffix || '@upi'}`}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#FF385C]/30 focus:border-[#FF385C]"
              required
            />
            <p className="text-[11px] text-gray-500">
              Instant verification via {upiApp}. A payment request will be authorized securely.
            </p>
          </div>
        </div>
      )}

      {/* Credit / Debit Card Panel */}
      {selectedMethod === 'card' && (
        <div className="bg-gray-50/70 border border-gray-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="checkout-card-name" className="block text-xs font-bold text-gray-800">
              Cardholder Name
            </label>
            <input
              id="checkout-card-name"
              type="text"
              value={cardHolderName}
              onChange={(e) => setCardHolderName(e.target.value)}
              placeholder="Name printed on card"
              autoComplete="cc-name"
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#FF385C]/30 focus:border-[#FF385C]"
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="checkout-card-number" className="block text-xs font-bold text-gray-800">
                Card Number
              </label>
              {rawCardDigits.length > 0 && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-gray-200 text-gray-800">
                  {detectedBrand}
                </span>
              )}
            </div>
            <input
              id="checkout-card-number"
              type="text"
              inputMode="numeric"
              value={cardNumber}
              onChange={handleCardNumberChange}
              placeholder="1234 5678 9012 3456"
              autoComplete="cc-number"
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#FF385C]/30 focus:border-[#FF385C]"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="checkout-card-expiry" className="block text-xs font-bold text-gray-800">
                Expiry (MM/YY)
              </label>
              <input
                id="checkout-card-expiry"
                type="text"
                inputMode="numeric"
                value={cardExpiry}
                onChange={handleExpiryChange}
                placeholder="08/29"
                autoComplete="cc-exp"
                className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#FF385C]/30 focus:border-[#FF385C]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="checkout-card-cvv" className="block text-xs font-bold text-gray-800">
                CVV
              </label>
              <input
                id="checkout-card-cvv"
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={cardCvv}
                onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="•••"
                autoComplete="cc-csc"
                className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#FF385C]/30 focus:border-[#FF385C]"
                required
              />
            </div>
          </div>
          <p className="text-[11px] text-gray-500">
            Supports Visa, Mastercard, RuPay, and American Express. Raw card numbers and CVV are never stored.
          </p>
        </div>
      )}

      {/* Net Banking Panel */}
      {selectedMethod === 'netbanking' && (
        <div className="bg-gray-50/70 border border-gray-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-gray-800">Popular Banks</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {POPULAR_BANKS.map((bank) => (
                <button
                  key={bank}
                  type="button"
                  onClick={() => setSelectedBank(bank)}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold text-left transition cursor-pointer truncate ${
                    selectedBank === bank
                      ? 'border-gray-950 bg-gray-950 text-white'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'
                  }`}
                >
                  {bank}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="checkout-bank-select" className="block text-xs font-bold text-gray-800">
              Or Choose Another Bank
            </label>
            <select
              id="checkout-bank-select"
              value={selectedBank}
              onChange={(e) => setSelectedBank(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#FF385C]/30 focus:border-[#FF385C] cursor-pointer"
            >
              {ALL_BANKS.map((bank) => (
                <option key={bank} value={bank}>
                  {bank}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Wallets Panel */}
      {selectedMethod === 'wallet' && (
        <div className="bg-gray-50/70 border border-gray-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-gray-800">Choose Digital Wallet</label>
            <div className="grid grid-cols-2 gap-2">
              {WALLET_PROVIDERS.map((wallet) => (
                <button
                  key={wallet}
                  type="button"
                  onClick={() => setSelectedWallet(wallet)}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold text-left transition cursor-pointer ${
                    selectedWallet === wallet
                      ? 'border-gray-950 bg-gray-950 text-white'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'
                  }`}
                >
                  {wallet}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="checkout-wallet-mobile" className="block text-xs font-bold text-gray-800">
              Linked Mobile Number
            </label>
            <input
              id="checkout-wallet-mobile"
              type="tel"
              inputMode="numeric"
              value={walletMobile}
              onChange={(e) => setWalletMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="10-digit mobile number"
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#FF385C]/30 focus:border-[#FF385C]"
              required
            />
          </div>
        </div>
      )}

      <Button
        type="submit"
        variant="primary"
        size="lg"
        isLoading={isProcessing}
        disabled={isProcessing || holdExpired}
        className="w-full py-4 text-base font-bold shadow-md shadow-rose-200 cursor-pointer"
      >
        {isProcessing
          ? 'Authorizing Payment...'
          : `Authorize & Pay ${formattedTotal}`}
      </Button>
    </form>
  );
}

export default function Checkout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currency, exchangeRate, setCurrency } = useCurrency();

  const queryParams = new URLSearchParams(location.search);
  const listingId = queryParams.get('listingId');
  const checkIn = queryParams.get('checkIn');
  const checkOut = queryParams.get('checkOut');
  const rawGuests = parseInt(queryParams.get('guests') || '1', 10);
  const guests = !isNaN(rawGuests) && rawGuests > 0 ? rawGuests : 1;

  // Core state
  const [listing, setListing] = useState(null);
  const [loadingListing, setLoadingListing] = useState(true);
  const [initError, setInitError] = useState(null);

  // Stripe & Hold state
  const [stripePromise, setStripePromise] = useState(null);
  const [publishableKey, setPublishableKey] = useState(null);
  const [clientSecret, setClientSecret] = useState(null);
  const [paymentIntentId, setPaymentIntentId] = useState(null);
  const [bookingId, setBookingId] = useState(null);
  const [serverPricing, setServerPricing] = useState(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState(null);

  // Hold Countdown Timer state (seconds remaining)
  const [remainingSeconds, setRemainingSeconds] = useState(900); // 15 mins default
  const [holdExpired, setHoldExpired] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [cancellingHold, setCancellingHold] = useState(false);
  const [isHoldingInit, setIsHoldingInit] = useState(true);
  const [isUpdatingHold, setIsUpdatingHold] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const hasActiveHoldRef = useRef(false);

  const handleReloadConfig = async () => {
    try {
      const configRes = await paymentService.getConfig();
      const pubKey = configRes?.data?.publishableKey;
      setPublishableKey(pubKey);
      if (
        pubKey &&
        pubKey.startsWith('pk_') &&
        !pubKey.includes('placeholder') &&
        !pubKey.includes('your_stripe')
      ) {
        setStripePromise(loadStripe(pubKey));
      } else {
        setStripePromise(null);
      }
    } catch (e) {
      console.warn('Reload config warning:', e.message);
    }
  };

  // 1. Fetch listing details
  useEffect(() => {
    if (!listingId) {
      setInitError('Listing reference missing. Please return to property details.');
      setLoadingListing(false);
      return;
    }

    const fetchProperty = async () => {
      setLoadingListing(true);
      try {
        const res = await listingService.getListingById(listingId);
        if (res?.data?.listing) {
          setListing(res.data.listing);
        } else {
          setInitError('Property not found.');
        }
      } catch (err) {
        setInitError(err.message || 'Could not load property details.');
      } finally {
        setLoadingListing(false);
      }
    };

    fetchProperty();
  }, [listingId]);

  // 2. Fetch Stripe config & initiate 15-minute temporary reservation hold
  useEffect(() => {
    if (!listingId || !checkIn || !checkOut) {
      setInitError(
        'Reservation dates or property reference missing. Please select check-in and check-out dates.'
      );
      setIsHoldingInit(false);
      return;
    }

    let isMounted = true;

    const initCheckout = async () => {
      if (!hasActiveHoldRef.current) {
        setIsHoldingInit(true);
      } else {
        setIsUpdatingHold(true);
      }
      setInitError(null);
      setHoldExpired(false);

      try {
        // Fetch Stripe config
        let pubKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
        try {
          const configRes = await paymentService.getConfig();
          if (configRes?.data?.publishableKey) {
            pubKey = configRes.data.publishableKey;
          }
        } catch (cfgErr) {
          console.warn('[Checkout] Config fetch warning:', cfgErr.message);
        }

        if (!isMounted) return;

        setPublishableKey(pubKey);
        if (
          pubKey &&
          pubKey.startsWith('pk_') &&
          !pubKey.includes('placeholder') &&
          !pubKey.includes('your_stripe')
        ) {
          setStripePromise(loadStripe(pubKey));
        } else {
          setStripePromise(null);
        }

        // Create Payment Intent & 15-minute hold with authoritative server calculations
        const holdRes = await paymentService.createIntent({
          listingId,
          checkIn,
          checkOut,
          guestCount: guests,
          currency: currency || 'USD',
        });

        if (isMounted && holdRes?.data) {
          const {
            bookingId: bId,
            clientSecret: cSec,
            paymentIntentId: pId,
            expiresAt,
            pricing,
          } = holdRes.data;

          hasActiveHoldRef.current = true;
          setBookingId(bId);
          setClientSecret(cSec);
          setPaymentIntentId(pId);
          setServerPricing(pricing);

          if (expiresAt) {
            const expTime = new Date(expiresAt).getTime();
            setHoldExpiresAt(expTime);
            const initialSeconds = Math.max(0, Math.floor((expTime - Date.now()) / 1000));
            setRemainingSeconds(initialSeconds);
            if (initialSeconds <= 0) {
              setHoldExpired(true);
            }
          }
        }
      } catch (err) {
        if (isMounted) {
          hasActiveHoldRef.current = false;
          setInitError(
            err.message ||
              'Unable to reserve the requested dates. They may be occupied by another traveler.'
          );
        }
      } finally {
        if (isMounted) {
          setIsHoldingInit(false);
          setIsUpdatingHold(false);
        }
      }
    };

    initCheckout();

    return () => {
      isMounted = false;
    };
  }, [listingId, checkIn, checkOut, guests, currency, retryNonce]);

  // 3. Countdown timer interval synced with backend hold expiration
  useEffect(() => {
    if (!holdExpiresAt || holdExpired) return;

    let cancelled = false;
    let syncingWithServer = false;

    const interval = setInterval(async () => {
      const now = Date.now();
      const diff = Math.floor((holdExpiresAt - now) / 1000);

      if (diff <= 0) {
        if (syncingWithServer) return;
        syncingWithServer = true;

        if (bookingId) {
          try {
            const statusRes = await paymentService.getStatus(bookingId);
            if (cancelled) return;
            const serverRemaining = statusRes?.data?.remainingSeconds ?? 0;
            const serverExpired = statusRes?.data?.isExpired;
            if (!serverExpired && serverRemaining > 0) {
              setHoldExpiresAt(Date.now() + serverRemaining * 1000);
              setRemainingSeconds(serverRemaining);
              syncingWithServer = false;
              return;
            }
          } catch {
            // Fall through to mark expired locally
          }
        }

        if (!cancelled) {
          setRemainingSeconds(0);
          setHoldExpired(true);
          clearInterval(interval);
        }
      } else {
        setRemainingSeconds(diff);
      }
    }, 1000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [holdExpiresAt, holdExpired, bookingId]);

  // Handle Cancel Hold (release dates immediately)
  const handleCancelHold = async (preserveSelection = false) => {
    const targetUrl = listingId
      ? preserveSelection && checkIn && checkOut
        ? `/listings/${listingId}?checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}&guests=${guests}`
        : `/listings/${listingId}`
      : '/';

    if (!bookingId) {
      navigate(targetUrl);
      return;
    }

    setCancellingHold(true);
    try {
      await paymentService.cancelHold(bookingId);
      hasActiveHoldRef.current = false;
    } catch (err) {
      console.warn('[Checkout] Cancel hold warning:', err.message);
    } finally {
      setCancellingHold(false);
      navigate(targetUrl);
    }
  };

  const handlePaymentSuccess = (confirmedBooking, paymentData) => {
    navigate(`/booking-confirmation/${bookingId}`, {
      state: {
        booking: confirmedBooking,
        payment: paymentData,
      },
      replace: true,
    });
  };

  const handlePaymentFailure = (errorMessage) => {
    console.warn('[Checkout] Payment failure reported:', errorMessage);
  };

  // Format timer MM:SS
  const formatTimer = (sec) => {
    const minutes = Math.floor(sec / 60);
    const seconds = sec % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  if (loadingListing || isHoldingInit) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center">
        <Loader size="lg" text="Securing your dates and preparing Stripe checkout..." />
      </div>
    );
  }

  if (initError || !listing) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-6">
        <ErrorMessage
          title="Reservation Hold Unavailable"
          message={initError || 'Property or dates could not be reserved.'}
        />
        <div>
          <Link to={listingId ? `/listings/${listingId}` : '/'}>
            <Button variant="primary" size="md">
              Return to Property
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const nights = calculateNights(checkIn, checkOut) || 1;
  const isINR = currency === 'INR';
  const displayTotal = serverPricing
    ? serverPricing.totalPrice
    : listing.pricePerNight * nights;

  const listingReturnWithDatesUrl = listingId
    ? checkIn && checkOut
      ? `/listings/${listingId}?checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}&guests=${guests}`
      : `/listings/${listingId}`
    : '/';

  return (
    <div className="min-h-screen bg-gray-50/40 py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between border-b border-gray-200/80 pb-4">
          <button
            type="button"
            onClick={() => handleCancelHold(false)}
            disabled={cancellingHold || isProcessing}
            className="inline-flex items-center space-x-1.5 text-xs font-semibold text-gray-600 hover:text-black transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Cancel and return to property</span>
          </button>

          <div className="flex items-center space-x-2 text-xs text-gray-500 font-medium">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            <span>Secure Checkout</span>
          </div>
        </div>

        {/* 15-Minute Reservation Hold Banner */}
        {!holdExpired ? (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 animate-in fade-in">
            <div className="flex items-center space-x-2.5">
              <Clock className="w-4 h-4 text-amber-600 flex-shrink-0 animate-pulse" />
              <div>
                <span className="font-bold">Reservation dates held for: </span>
                <span className="font-mono font-extrabold text-amber-950 bg-amber-100 px-2 py-0.5 rounded-lg border border-amber-300">
                  {formatTimer(remainingSeconds)}
                </span>
                <span className="hidden sm:inline text-amber-700 ml-1.5">
                  Complete checkout before your hold is automatically released.
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleCancelHold(false)}
              disabled={cancellingHold || isProcessing}
              className="text-xs font-semibold text-amber-800 hover:text-amber-950 underline self-start sm:self-auto cursor-pointer"
            >
              {cancellingHold ? 'Releasing hold...' : 'Release hold'}
            </button>
          </div>
        ) : (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 space-y-3 text-rose-900 animate-in fade-in">
            <div className="flex items-center space-x-2">
              <XCircle className="w-5 h-5 text-rose-600" />
              <h3 className="text-sm font-bold">Reservation Hold Expired</h3>
            </div>
            <p className="text-xs leading-relaxed">
              Your 15-minute hold on these dates has expired to allow other travelers to reserve. You can try reserving the dates again or return to the property page to check availability.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  hasActiveHoldRef.current = false;
                  setRetryNonce((n) => n + 1);
                }}
              >
                Try Holding Dates Again
              </Button>
              <Link to={listingReturnWithDatesUrl}>
                <Button variant="outline" size="sm">
                  Re-check Availability
                </Button>
              </Link>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column (7 cols): Trip details & Payment Form */}
          <div className="lg:col-span-7 space-y-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#FF385C]">
                Final Step
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-950 tracking-tight mt-0.5">
                Confirm and Pay
              </h1>
            </div>
            {/* Payment Currency Selector */}
            <div className="bg-white rounded-3xl border border-gray-200 p-4 shadow-xs flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Globe className="w-4 h-4 text-[#FF385C]" />
                <span className="text-xs font-bold text-gray-950">Currency</span>
              </div>

              <div className="inline-flex rounded-xl bg-gray-100 p-1 border border-gray-200">
                <button
                  type="button"
                  onClick={() => setCurrency('USD')}
                  disabled={isProcessing || isUpdatingHold}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    currency === 'USD'
                      ? 'bg-white text-gray-950 shadow-xs'
                      : 'text-gray-600 hover:text-gray-950'
                  }`}
                >
                  $ USD
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('INR')}
                  disabled={isProcessing || isUpdatingHold}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    currency === 'INR'
                      ? 'bg-white text-[#FF385C] shadow-xs'
                      : 'text-gray-600 hover:text-gray-950'
                  }`}
                >
                  ₹ INR
                </button>
              </div>
            </div>

            {/* Stay Details Review */}
            <div className="bg-white rounded-3xl border border-gray-200 p-6 space-y-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-gray-950">Your Trip Details</h2>
                <button
                  type="button"
                  onClick={() => handleCancelHold(true)}
                  disabled={cancellingHold || isProcessing}
                  className="text-xs font-semibold text-[#FF385C] hover:underline cursor-pointer"
                >
                  Change dates or guests
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-1">
                  <div className="flex items-center space-x-1.5 text-gray-500 font-medium">
                    <CalendarDays className="w-3.5 h-3.5 text-gray-400" />
                    <span>Dates</span>
                  </div>
                  <p className="font-bold text-gray-900 text-sm">
                    {formatDate(checkIn)} – {formatDate(checkOut)}
                  </p>
                  <p className="text-[11px] text-gray-500">{nights} night{nights !== 1 ? 's' : ''}</p>
                </div>

                <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-1">
                  <div className="flex items-center space-x-1.5 text-gray-500 font-medium">
                    <Users className="w-3.5 h-3.5 text-gray-400" />
                    <span>Guests</span>
                  </div>
                  <p className="font-bold text-gray-900 text-sm">
                    {guests} guest{guests !== 1 ? 's' : ''}
                  </p>
                  <p className="text-[11px] text-gray-500">Max capacity: {listing.maxGuests}</p>
                </div>
              </div>
            </div>

            {/* Payment Section */}
            <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-7 space-y-6 shadow-xs">
              <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                <div className="flex items-center space-x-2">
                  <CreditCard className="w-5 h-5 text-gray-800" />
                  <h2 className="text-base font-bold text-gray-950">Payment Method</h2>
                </div>
                <div className="flex items-center space-x-1 text-[11px] text-gray-500 font-medium">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Stripe Protected</span>
                </div>
              </div>

              {isUpdatingHold ? (
                <div className="py-8">
                  <Loader size="md" text={`Updating checkout currency to ${currency}...`} />
                </div>
              ) : !holdExpired && clientSecret ? (
                stripePromise ? (
                  <Elements
                    key={clientSecret}
                    stripe={stripePromise}
                    options={{
                      clientSecret,
                      appearance: {
                        theme: 'stripe',
                        variables: {
                          colorPrimary: '#FF385C',
                          colorBackground: '#ffffff',
                          colorText: '#1f2937',
                          colorDanger: '#e11d48',
                          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                          borderRadius: '16px',
                          spacingUnit: '4px',
                        },
                      },
                      loader: 'auto',
                    }}
                  >
                    <StripeCheckoutForm
                      clientSecret={clientSecret}
                      bookingId={bookingId}
                      paymentIntentId={paymentIntentId}
                      totalAmount={displayTotal}
                      currency={currency}
                      holdExpired={holdExpired}
                      onPaymentSuccess={handlePaymentSuccess}
                      onPaymentFailure={handlePaymentFailure}
                      isProcessing={isProcessing}
                      setIsProcessing={setIsProcessing}
                    />
                  </Elements>
                ) : (
                  <MultiMethodCheckoutForm
                    paymentIntentId={paymentIntentId}
                    totalAmount={displayTotal}
                    currency={currency}
                    holdExpired={holdExpired}
                    onPaymentSuccess={handlePaymentSuccess}
                    onPaymentFailure={handlePaymentFailure}
                    isProcessing={isProcessing}
                    setIsProcessing={setIsProcessing}
                  />
                )
              ) : (
                <div className="py-6 text-center text-xs text-gray-500">
                  {holdExpired
                    ? 'Payment authorization closed because the hold expired.'
                    : 'Initializing secure payment gateway...'}
                </div>
              )}

              {/* Cancellation Policy and Protection statement */}
              <div className="pt-4 border-t border-gray-100 text-[11px] text-gray-500 space-y-2">
                <p>
                  By selecting the button above, you agree to the <b>StayFinder Ground Rules for Guests</b>, the property's house rules, and that StayFinder will charge your payment method for the total amount shown.
                </p>
                <p className="flex items-center space-x-1 text-emerald-700 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                  <span>Free cancellation up to 48 hours before check-in. Instant refunds processed via Stripe.</span>
                </p>
              </div>
            </div>
          </div>

          {/* Right Column (5 cols): Sticky Property & Price Breakdown */}
          <div className="lg:col-span-5 relative">
            <div className="sticky top-24 bg-white rounded-3xl border border-gray-200 p-6 sm:p-7 space-y-6 shadow-sm">
              {/* Property summary */}
              <div className="flex items-start space-x-4 border-b border-gray-100 pb-5">
                {listing.images && listing.images[0] && (
                  <img
                    src={listing.images[0]}
                    alt={listing.title}
                    className="w-24 h-24 rounded-2xl object-cover bg-gray-100 flex-shrink-0 shadow-xs"
                  />
                )}
                <div className="space-y-1 flex-1 min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    {listing.category || 'Stay'}
                  </p>
                  <h3 className="text-sm font-bold text-gray-950 leading-snug line-clamp-2">
                    {listing.title}
                  </h3>
                  <p className="text-xs text-gray-500 flex items-center space-x-1 truncate">
                    <MapPin className="w-3 h-3 text-[#FF385C] flex-shrink-0" />
                    <span>{listing.location?.city}, {listing.location?.country}</span>
                  </p>
                  <div className="flex items-center space-x-1 text-xs text-gray-700 font-bold pt-0.5">
                    <Star className="w-3.5 h-3.5 fill-amber-400 stroke-amber-400" />
                    <span>{listing.reviewCount > 0 ? Number(listing.averageRating).toFixed(2) : 'New'}</span>
                    {listing.reviewCount > 0 && (
                      <span className="text-gray-400 font-normal">({listing.reviewCount})</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Price Breakdown */}
              <div className="space-y-3.5 text-xs text-gray-600">
                <h4 className="font-bold text-gray-950 text-sm">Price Details</h4>

                <div className="flex justify-between">
                  <span>
                    {isINR
                      ? formatINR(Math.round(listing.pricePerNight * (exchangeRate || 86.5)))
                      : formatCurrency(listing.pricePerNight, 'USD')}{' '}
                    x {nights} night{nights !== 1 ? 's' : ''}
                  </span>
                  <span className="font-medium text-gray-900">
                    {isINR
                      ? formatINR(serverPricing?.basePrice || Math.round(listing.pricePerNight * nights * (exchangeRate || 86.5)))
                      : formatCurrency(serverPricing?.basePrice || listing.pricePerNight * nights, 'USD')}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span>Cleaning fee</span>
                  <span className="font-medium text-gray-900">
                    {isINR
                      ? formatINR(serverPricing?.cleaningFee || Math.round(65 * (exchangeRate || 86.5)))
                      : formatCurrency(serverPricing?.cleaningFee || 65, 'USD')}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span>StayFinder service fee (14%)</span>
                  <span className="font-medium text-gray-900">
                    {isINR
                      ? formatINR(serverPricing?.serviceFee || Math.round((listing.pricePerNight * nights * 0.14) * (exchangeRate || 86.5)))
                      : formatCurrency(serverPricing?.serviceFee || Math.round(listing.pricePerNight * nights * 0.14), 'USD')}
                  </span>
                </div>

                <div className="flex justify-between pt-4 border-t border-gray-200 text-sm font-bold text-gray-950">
                  <span>Total ({currency})</span>
                  <span className="text-rose-600 font-extrabold text-lg">
                    {isINR ? formatINR(displayTotal) : formatCurrency(displayTotal, 'USD')}
                  </span>
                </div>

                {isINR && (
                  <p className="text-[11px] text-gray-400 text-right">
                    Exchange rate: 1 USD ≈ ₹{Number(exchangeRate || 86.5).toFixed(2)}
                  </p>
                )}
              </div>

              {/* Verified Guarantee Badge */}
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 flex items-start space-x-3 text-xs text-gray-600">
                <ShieldCheck className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-bold text-gray-900">StayCover Comprehensive Protection</h5>
                  <p className="text-[11px] text-gray-500 mt-0.5 leading-normal">
                    Includes host check-in guarantee, accommodation fidelity protection, and instant refund support.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
