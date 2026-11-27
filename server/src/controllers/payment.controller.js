/**
 * StayFinder Payment Controller
 * Handles Payment Intent creation, Stripe webhook ingestion,
 * payment confirmation, hold status, and customer cancellation.
 */

import mongoose from 'mongoose';
import paymentService from '../services/payment.service.js';
import stripeService from '../services/stripe.service.js';
import WebhookEvent from '../models/WebhookEvent.js';
import Booking from '../models/Booking.js';
import { config } from '../config/env.js';

/**
 * POST /api/payments/create-intent
 * Initiates temporary 15-minute reservation hold and creates Stripe PaymentIntent
 */
export async function createIntent(req, res, next) {
  try {
    const { listingId, checkIn, checkOut, guestCount, currency } = req.body;
    const userId = req.user._id;

    if (!listingId || !checkIn || !checkOut) {
      return res.status(400).json({
        success: false,
        message: 'Missing required parameters: listingId, checkIn, and checkOut are required.',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(listingId)) {
      return res.status(400).json({
        success: false,
        message: `Invalid listing ID format: '${listingId}'.`,
      });
    }

    const holdResult = await paymentService.createPaymentHold({
      listingId,
      userId,
      checkIn,
      checkOut,
      guestCount,
      currency,
    });

    res.status(201).json({
      success: true,
      message: 'Reservation hold established for 15 minutes.',
      data: {
        bookingId: holdResult.booking._id,
        clientSecret: holdResult.clientSecret,
        paymentIntentId: holdResult.paymentIntentId,
        expiresAt: holdResult.expiresAt,
        pricing: holdResult.pricing,
      },
    });
  } catch (error) {
    next(error);
  }
}

const ALLOWED_PAYMENT_METHODS = ['card', 'upi', 'netbanking', 'wallet'];

function sanitizePaymentDetails(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const method = String(raw.paymentMethodType || '').toLowerCase().trim();
  if (!ALLOWED_PAYMENT_METHODS.includes(method)) {
    return null;
  }

  if (method === 'upi') {
    const upiHandle = String(raw.upiHandle || '').trim();
    const upiRegex = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;
    if (!upiRegex.test(upiHandle)) {
      const err = new Error('Please enter a valid UPI ID (e.g. name@okicici or name@ybl).');
      err.statusCode = 400;
      throw err;
    }
    const provider = String(raw.paymentProvider || raw.upiApp || 'UPI').trim().slice(0, 60);
    return {
      paymentMethodType: 'upi',
      upiHandle: upiHandle.slice(0, 100),
      paymentProvider: provider || 'UPI',
    };
  }

  if (method === 'netbanking') {
    const bankName = String(raw.bankName || '').trim();
    if (!bankName || bankName.length < 2) {
      const err = new Error('Please select a bank for Net Banking payment.');
      err.statusCode = 400;
      throw err;
    }
    return {
      paymentMethodType: 'netbanking',
      bankName: bankName.slice(0, 80),
      paymentProvider: bankName.slice(0, 80),
    };
  }

  if (method === 'wallet') {
    const walletProvider = String(raw.walletProvider || raw.paymentProvider || '').trim();
    if (!walletProvider || walletProvider.length < 2) {
      const err = new Error('Please select a digital wallet provider.');
      err.statusCode = 400;
      throw err;
    }
    return {
      paymentMethodType: 'wallet',
      walletProvider: walletProvider.slice(0, 80),
      paymentProvider: walletProvider.slice(0, 80),
    };
  }

  // Card: strictly accept only brand + last 4 digits (NEVER accept cardNumber or CVV/CVC)
  const rawLast4 = String(raw.cardLast4 || '').replace(/\D/g, '');
  if (rawLast4 && rawLast4.length !== 4) {
    const err = new Error('Invalid card summary details.');
    err.statusCode = 400;
    throw err;
  }
  const allowedBrands = ['visa', 'mastercard', 'rupay', 'amex', 'discover', 'card'];
  const rawBrand = String(raw.cardBrand || 'visa').toLowerCase().trim();
  const cardBrand = allowedBrands.includes(rawBrand) ? rawBrand : 'card';

  return {
    paymentMethodType: 'card',
    cardBrand,
    cardLast4: rawLast4 || '4242',
  };
}

/**
 * POST /api/payments/verify
 * Confirms payment status for a PaymentIntent and finalizes the reservation
 */
export async function verifyPayment(req, res, next) {
  try {
    const { paymentIntentId, paymentDetails } = req.body;

    if (!paymentIntentId) {
      return res.status(400).json({
        success: false,
        message: 'paymentIntentId is required for verification.',
      });
    }

    const safePaymentDetails = sanitizePaymentDetails(paymentDetails);

    const result = await paymentService.confirmBookingPayment(
      paymentIntentId,
      'client_verification',
      safePaymentDetails
    );

    res.status(200).json({
      success: true,
      message: 'Payment verified and reservation confirmed successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/payments/:bookingId/cancel-hold
 * Customer voluntarily abandons hold before payment completion
 */
export async function cancelHold(req, res, next) {
  try {
    const { bookingId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({
        success: false,
        message: `Invalid booking ID format: '${bookingId}'.`,
      });
    }

    const cancelledBooking = await paymentService.cancelPaymentHold(bookingId, userId);

    res.status(200).json({
      success: true,
      message: 'Hold cancelled and dates released.',
      data: {
        bookingId: cancelledBooking._id,
        status: cancelledBooking.status,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/payments/:bookingId/status
 * Retrieves payment and hold status for a reservation
 */
export async function getStatus(req, res, next) {
  try {
    const { bookingId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({
        success: false,
        message: `Invalid booking ID format: '${bookingId}'.`,
      });
    }

    const booking = await Booking.findById(bookingId)
      .populate({
        path: 'listing',
        select: 'title description images location pricePerNight category bedrooms beds bathrooms host',
        populate: { path: 'host', select: 'name email avatar' },
      })
      .populate('payment')
      .populate('guest', 'name email avatar');
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found.',
      });
    }

    const guestId = booking.guest?._id ? booking.guest._id.toString() : booking.guest?.toString();
    if (guestId !== userId.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You do not have access to this reservation status.',
      });
    }

    // Lazy cleanup if expired
    const now = new Date();
    if (booking.status === 'pending' && booking.expiresAt && booking.expiresAt < now) {
      const listingRef = booking.listing?._id || booking.listing;
      await paymentService.releaseExpiredHolds(listingRef);
      const refreshed = await Booking.findById(bookingId)
        .populate({
          path: 'listing',
          select: 'title description images location pricePerNight category bedrooms beds bathrooms host',
          populate: { path: 'host', select: 'name email avatar' },
        })
        .populate('payment')
        .populate('guest', 'name email avatar');
      return res.status(200).json({
        success: true,
        data: {
          booking: refreshed,
          isExpired: true,
          remainingSeconds: 0,
        },
      });
    }

    const remainingSeconds =
      booking.expiresAt && booking.status === 'pending'
        ? Math.max(0, Math.floor((booking.expiresAt.getTime() - now.getTime()) / 1000))
        : 0;

    res.status(200).json({
      success: true,
      data: {
        booking,
        isExpired: false,
        remainingSeconds,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/payments/webhook
 * Stripe Webhook endpoint with raw signature verification & idempotency
 */
export async function handleWebhook(req, res) {
  const sig = req.headers['stripe-signature'];
  const rawBody = req.rawBody || req.body;

  let event;
  try {
    event = stripeService.constructWebhookEvent(rawBody, sig);
  } catch (err) {
    console.error(`[Webhook] Signature verification error: ${err.message}`);
    return res.status(400).json({ error: `Webhook Signature Verification Failed: ${err.message}` });
  }

  // Check if database is temporarily unavailable (transient system failure -> 500 so Stripe retries)
  if (mongoose.connection && mongoose.connection.readyState !== 1) {
    console.error('[Webhook] Transient database outage detected (readyState !== 1). Returning 500 for Stripe retry.');
    return res.status(500).json({ error: 'Database temporarily unavailable. Stripe retry requested.' });
  }

  // Idempotency check via WebhookEvent ledger
  let existingEvent;
  try {
    existingEvent = await WebhookEvent.findOne({ eventId: event.id });
  } catch (dbErr) {
    console.error('[Webhook] Transient database query error checking WebhookEvent ledger:', dbErr);
    return res.status(500).json({ error: 'Transient database error. Stripe retry requested.' });
  }

  if (existingEvent) {
    if (
      existingEvent.status === 'processed' ||
      existingEvent.status === 'ignored' ||
      existingEvent.processed
    ) {
      return res.status(200).json({ received: true, duplicate: true });
    }
    const ageMs = Date.now() - new Date(existingEvent.createdAt || Date.now()).getTime();
    if (existingEvent.status === 'processing' && ageMs < 120000) {
      return res.status(200).json({ received: true, inFlight: true });
    }
  }

  let webhookRecord = existingEvent;
  if (!webhookRecord) {
    try {
      webhookRecord = await WebhookEvent.create({
        eventId: event.id,
        eventType: event.type,
        status: 'processing',
        processed: false,
        paymentIntentId: event.data?.object?.id || null,
      });
    } catch (e) {
      if (e.code === 11000) {
        return res.status(200).json({ received: true, duplicate: true });
      }
      console.error('[Webhook] Transient database error creating WebhookEvent record:', e);
      return res.status(500).json({ error: 'Transient database error. Stripe retry requested.' });
    }
  }

  let isUnknownIntent = false;

  try {
    switch (event.type) {
      case 'payment_intent.succeeded': {
        const paymentIntent = event.data.object;
        try {
          await paymentService.confirmBookingPayment(paymentIntent.id, 'webhook');
        } catch (confirmErr) {
          if (confirmErr.isTransient) {
            throw confirmErr;
          }
          if (confirmErr.isUnknownIntent || confirmErr.message?.includes('Payment record not found')) {
            console.warn(`[Webhook] Unrecognized payment intent acknowledged: ${paymentIntent.id}`);
            isUnknownIntent = true;
            break;
          }
          throw confirmErr;
        }
        break;
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object;
        const failureReason =
          paymentIntent.last_payment_error?.message || 'Payment intent failed on Stripe';
        try {
          await paymentService.handlePaymentFailure(paymentIntent.id, failureReason);
        } catch (failErr) {
          if (failErr.isTransient) {
            throw failErr;
          }
          if (failErr.isUnknownIntent || failErr.message?.includes('Payment record not found')) {
            console.warn(`[Webhook] Unrecognized payment intent on failure acknowledged: ${paymentIntent.id}`);
            isUnknownIntent = true;
            break;
          }
          throw failErr;
        }
        break;
      }

      case 'payment_intent.canceled': {
        const paymentIntent = event.data.object;
        try {
          await paymentService.handlePaymentFailure(paymentIntent.id, 'Payment intent was canceled');
        } catch (cancelErr) {
          if (cancelErr.isTransient) {
            throw cancelErr;
          }
          if (cancelErr.isUnknownIntent || cancelErr.message?.includes('Payment record not found')) {
            console.warn(`[Webhook] Unrecognized payment intent on cancel acknowledged: ${paymentIntent.id}`);
            isUnknownIntent = true;
            break;
          }
          throw cancelErr;
        }
        break;
      }

      default:
        // Other events acknowledged safely
        break;
    }

    if (isUnknownIntent) {
      if (webhookRecord) {
        webhookRecord.status = 'ignored';
        webhookRecord.processed = true;
        webhookRecord.processedAt = new Date();
        webhookRecord.errorMessage = `Unknown external PaymentIntent: ${event.data?.object?.id}`;
        await webhookRecord.save().catch(() => {});
      }
      return res.status(200).json({ received: true, ignored: true, reason: 'unknown_intent' });
    }

    if (webhookRecord) {
      webhookRecord.status = 'processed';
      webhookRecord.processed = true;
      webhookRecord.processedAt = new Date();
      await webhookRecord.save();
    }

    return res.status(200).json({ received: true });
  } catch (processErr) {
    console.error(`[Webhook] Error processing ${event.type}:`, processErr);
    if (webhookRecord) {
      webhookRecord.status = 'failed';
      webhookRecord.errorMessage = processErr.message;
      await webhookRecord.save().catch(() => {});
    }
    return res.status(500).json({ error: 'Webhook processing encountered an error. Stripe retry requested.' });
  }
}

/**
 * GET /api/payments/config
 * Exposes publishable key to client for Stripe Elements initialization
 */
export async function getConfig(req, res) {
  const pubKey =
    process.env.STRIPE_PUBLIC_KEY ||
    config.stripe.publishableKey ||
    process.env.VITE_STRIPE_PUBLISHABLE_KEY ||
    '';

  const hasSecret = Boolean(
    process.env.STRIPE_SECRET_KEY ||
    config.stripe.secretKey
  );

  res.status(200).json({
    success: true,
    data: {
      publishableKey: pubKey,
      holdWindowMinutes: config.stripe.holdWindowMinutes || 15,
      hasSecretKey: hasSecret,
    },
  });
}

export default {
  getConfig,
  createIntent,
  verifyPayment,
  cancelHold,
  getStatus,
  handleWebhook,
};
