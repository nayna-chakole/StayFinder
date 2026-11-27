/**
 * StayFinder Payment & Reservation Hold Service
 * Orchestrates temporary reservation holds, authoritative pricing,
 * Stripe Payment Intents, expiration cleanup, and verified confirmations.
 */

import mongoose from 'mongoose';
import Listing from '../models/Listing.js';
import Booking from '../models/Booking.js';
import BookedSlot from '../models/BookedSlot.js';
import Payment from '../models/Payment.js';
import WebhookEvent from '../models/WebhookEvent.js';
import bookingLock from '../utils/bookingLock.js';
import { getNightDates } from '../controllers/booking.controller.js';
import { getExchangeRates } from './currency.service.js';
import stripeService from './stripe.service.js';
import { config } from '../config/env.js';

const HOLD_WINDOW_MINUTES = config.stripe?.holdWindowMinutes || 15;

/**
 * Proactively cleans up expired pending holds.
 * Ensures holds are never left lingering, independent of MongoDB TTL timing.
 * @param {string|null} [listingId] Optional: clean up for specific listing
 * @returns {Promise<number>} Number of released holds
 */
export async function releaseExpiredHolds(listingId = null) {
  const now = new Date();
  const cutoffTime = new Date(Date.now() - HOLD_WINDOW_MINUTES * 60 * 1000);

  const query = {
    status: 'pending',
    $or: [
      { expiresAt: { $lte: now } },
      { expiresAt: null, createdAt: { $lt: cutoffTime } },
    ],
  };

  if (listingId) {
    query.listing = listingId;
  }

  const expiredBookings = await Booking.find(query);
  let releasedCount = 0;

  for (const expBooking of expiredBookings) {
    try {
      expBooking.status = 'cancelled';
      expBooking.paymentStatus = 'failed';
      expBooking.cancellationReason = 'Payment authorization window expired (15 min hold)';
      expBooking.cancelledAt = now;
      await expBooking.save();

      // Free held slots immediately
      await BookedSlot.deleteMany({ booking: expBooking._id });

      // Update associated payment record
      if (expBooking.payment) {
        await Payment.findByIdAndUpdate(expBooking.payment, {
          status: 'expired',
          errorMessage: 'Hold expired before payment completion.',
        });
      }

      // Proactively cancel Stripe intent if active
      if (expBooking.paymentIntentId) {
        await stripeService.cancelPaymentIntent(expBooking.paymentIntentId, 'abandoned').catch(() => {});
      }

      releasedCount++;
    } catch (cleanErr) {
      console.warn(`[Payment Service] Error releasing expired hold ${expBooking._id}:`, cleanErr.message);
    }
  }

  // Also catch any orphaned pending slots whose booking might not have been indexed
  const slotQuery = {
    status: 'pending',
    $or: [
      { expiresAt: { $lte: now, $ne: null } },
      { expiresAt: null, createdAt: { $lt: cutoffTime } },
    ],
  };
  if (listingId) {
    slotQuery.listing = listingId;
  }
  await BookedSlot.deleteMany(slotQuery).catch(() => {});

  return releasedCount;
}

/**
 * Initiates a verified payment hold with Stripe Payment Intent
 * Holds property dates for 15 minutes while payment is pending.
 */
export async function createPaymentHold({
  listingId,
  userId,
  checkIn,
  checkOut,
  guestCount,
  currency = 'USD',
}) {
  // Acquire mutex lock on property to serialize concurrent reservation requests
  const release = await bookingLock.acquire(listingId);

  try {
    // 1. Release any expired holds for this property first
    await releaseExpiredHolds(listingId);

    // 2. Validate listing
    const listing = await Listing.findById(listingId);
    if (
      !listing ||
      !listing.isActive ||
      listing.approvalStatus === 'rejected'
    ) {
      const err = new Error(`Listing not found or unavailable with ID: ${listingId}`);
      err.statusCode = 404;
      throw err;
    }

    const guests = Number(guestCount) || 1;
    if (guests > listing.maxGuests) {
      const err = new Error(
        `Requested guest count (${guests}) exceeds listing maximum capacity of ${listing.maxGuests}.`
      );
      err.statusCode = 400;
      throw err;
    }

    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);

    if (isNaN(checkInDate.getTime()) || isNaN(checkOutDate.getTime()) || checkOutDate <= checkInDate) {
      const err = new Error('Invalid reservation date range.');
      err.statusCode = 400;
      throw err;
    }

    // 3. Server-authoritative pricing calculations (IMMUNE TO CLIENT TAMPERING)
    const diffTime = checkOutDate.getTime() - checkInDate.getTime();
    const nights = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)));
    const nightlyPrice = listing.pricePerNight;
    const basePrice = nights * nightlyPrice;
    const cleaningFee = listing.cleaningFee !== undefined ? listing.cleaningFee : 65;
    const serviceFee = Math.round(basePrice * 0.14);
    const totalPriceUSD = basePrice + cleaningFee + serviceFee;

    const ratesData = await getExchangeRates();
    const exchangeRate = ratesData?.rates?.INR || 86.5;
    const totalPriceINR = Math.round(totalPriceUSD * exchangeRate);

    const requestedCurrency = String(currency).toUpperCase() === 'INR' ? 'INR' : 'USD';
    const finalAmount = requestedCurrency === 'INR' ? totalPriceINR : totalPriceUSD;

    // Smallest currency unit for Stripe (cents for USD, paise for INR)
    const amountInSmallestUnit =
      requestedCurrency === 'INR' ? totalPriceINR * 100 : Math.round(totalPriceUSD * 100);

    // 4. Inspect if the requesting traveler already has an active hold on this listing
    const now = new Date();
    const userExistingPendingHold = await Booking.findOne({
      listing: listingId,
      guest: userId,
      status: 'pending',
      expiresAt: { $gt: now },
    }).populate('payment');

    // If traveler has an unexpired hold for the exact same reservation dates:
    if (
      userExistingPendingHold &&
      new Date(userExistingPendingHold.checkIn).getTime() === checkInDate.getTime() &&
      new Date(userExistingPendingHold.checkOut).getTime() === checkOutDate.getTime()
    ) {
      if (userExistingPendingHold.guestCount !== guests) {
        userExistingPendingHold.guestCount = guests;
        await userExistingPendingHold.save();
      }

      if (userExistingPendingHold.currency === requestedCurrency) {
        let clientSecret =
          userExistingPendingHold.clientSecret || userExistingPendingHold.payment?.clientSecret;

        if (!clientSecret && userExistingPendingHold.paymentIntentId) {
          try {
            const pi = await stripeService.retrievePaymentIntent(userExistingPendingHold.paymentIntentId);
            clientSecret = pi?.client_secret;
          } catch (e) {
            console.warn('[Payment Service] Error retrieving existing intent secret:', e.message);
          }
        }

        if (clientSecret) {
          return {
            booking: userExistingPendingHold,
            payment: userExistingPendingHold.payment,
            clientSecret,
            paymentIntentId: userExistingPendingHold.paymentIntentId,
            expiresAt: userExistingPendingHold.expiresAt,
            pricing: {
              currency: requestedCurrency,
              amount: finalAmount,
              basePrice: requestedCurrency === 'INR' ? Math.round(basePrice * exchangeRate) : basePrice,
              cleaningFee: requestedCurrency === 'INR' ? Math.round(cleaningFee * exchangeRate) : cleaningFee,
              serviceFee: requestedCurrency === 'INR' ? Math.round(serviceFee * exchangeRate) : serviceFee,
              totalPrice: finalAmount,
              exchangeRate,
            },
          };
        }
      } else if (userExistingPendingHold.payment) {
        // Traveler switched currency (e.g. USD <-> INR) on the exact same held dates:
        // Keep the existing hold booking, BookedSlots, and original expiresAt window!
        const oldIntentId = userExistingPendingHold.paymentIntentId;
        const switchIdempotencyKey = `stayfinder_hold_${userExistingPendingHold._id.toString()}_${requestedCurrency}_${Date.now()}`;
        const newIntent = await stripeService.createPaymentIntent({
          amountInSmallestUnit,
          currency: requestedCurrency.toLowerCase(),
          metadata: {
            bookingId: userExistingPendingHold._id.toString(),
            listingId: listingId.toString(),
            guestId: userId.toString(),
            checkIn: checkInDate.toISOString(),
            checkOut: checkOutDate.toISOString(),
            requestedCurrency,
          },
          idempotencyKey: switchIdempotencyKey,
        });

        await Payment.findByIdAndUpdate(userExistingPendingHold.payment._id, {
          gatewayPaymentIntentId: newIntent.id,
          clientSecret: newIntent.client_secret,
          amount: finalAmount,
          currency: requestedCurrency,
          exchangeRate,
          idempotencyKey: switchIdempotencyKey,
        });

        userExistingPendingHold.currency = requestedCurrency;
        userExistingPendingHold.exchangeRate = exchangeRate;
        userExistingPendingHold.totalPriceINR = totalPriceINR;
        userExistingPendingHold.totalPriceUSD = totalPriceUSD;
        userExistingPendingHold.paymentIntentId = newIntent.id;
        userExistingPendingHold.clientSecret = newIntent.client_secret;
        await userExistingPendingHold.save();

        if (oldIntentId) {
          await stripeService.cancelPaymentIntent(oldIntentId, 'abandoned').catch(() => {});
        }

        const updatedPayment = await Payment.findById(userExistingPendingHold.payment._id);

        return {
          booking: userExistingPendingHold,
          payment: updatedPayment,
          clientSecret: newIntent.client_secret,
          paymentIntentId: newIntent.id,
          expiresAt: userExistingPendingHold.expiresAt,
          pricing: {
            currency: requestedCurrency,
            amount: finalAmount,
            basePrice: requestedCurrency === 'INR' ? Math.round(basePrice * exchangeRate) : basePrice,
            cleaningFee: requestedCurrency === 'INR' ? Math.round(cleaningFee * exchangeRate) : cleaningFee,
            serviceFee: requestedCurrency === 'INR' ? Math.round(serviceFee * exchangeRate) : serviceFee,
            totalPrice: finalAmount,
            exchangeRate,
          },
        };
      }
    }

    // 5. Verify conflicts against other travelers or confirmed reservations
    const conflictingBookings = await Booking.find({
      listing: listingId,
      checkIn: { $lt: checkOutDate },
      checkOut: { $gt: checkInDate },
      $or: [
        { status: 'confirmed' },
        { status: 'pending', expiresAt: { $gt: now }, guest: { $ne: userId } },
      ],
    });

    if (conflictingBookings.length > 0) {
      const err = new Error(
        'The requested dates are currently unavailable or on hold for another traveler.'
      );
      err.statusCode = 409;
      throw err;
    }

    // If traveler had any prior pending holds on this listing, release them now to make room for the new hold:
    const priorPendingHolds = await Booking.find({
      listing: listingId,
      guest: userId,
      status: 'pending',
    });

    for (const priorHold of priorPendingHolds) {
      priorHold.status = 'cancelled';
      priorHold.paymentStatus = 'failed';
      priorHold.cancellationReason = 'Replaced by subsequent reservation hold attempt';
      priorHold.cancelledAt = now;
      await priorHold.save();
      await BookedSlot.deleteMany({ booking: priorHold._id }).catch(() => {});
      if (priorHold.paymentIntentId) {
        await stripeService.cancelPaymentIntent(priorHold.paymentIntentId, 'abandoned').catch(() => {});
      }
    }

    // 6. Establish 15-minute temporary reservation hold
    const holdExpiresAt = new Date(Date.now() + HOLD_WINDOW_MINUTES * 60 * 1000);
    const nightDateStrings = getNightDates(checkInDate, checkOutDate);
    const bookingId = new mongoose.Types.ObjectId();

    // Insert atomic BookedSlot records with 'pending' status and expiration
    const slotDocs = nightDateStrings.map((dateStr) => ({
      listing: listingId,
      date: dateStr,
      booking: bookingId,
      status: 'pending',
      expiresAt: holdExpiresAt,
    }));

    try {
      await BookedSlot.insertMany(slotDocs, { ordered: true });
    } catch (slotErr) {
      await BookedSlot.deleteMany({ booking: bookingId }).catch(() => {});
      if (
        slotErr.code === 11000 ||
        (slotErr.writeErrors && slotErr.writeErrors.some((e) => e.code === 11000))
      ) {
        const err = new Error(
          'The requested dates were just selected by another traveler. Please choose different dates.'
        );
        err.statusCode = 409;
        throw err;
      }
      throw slotErr;
    }

    // 7. Create Stripe Payment Intent with idempotency key
    const idempotencyKey = `stayfinder_hold_${bookingId.toString()}`;
    let paymentIntent;
    try {
      paymentIntent = await stripeService.createPaymentIntent({
        amountInSmallestUnit,
        currency: requestedCurrency.toLowerCase(),
        metadata: {
          bookingId: bookingId.toString(),
          listingId: listingId.toString(),
          guestId: userId.toString(),
          checkIn: checkInDate.toISOString(),
          checkOut: checkOutDate.toISOString(),
          requestedCurrency,
        },
        idempotencyKey,
      });
    } catch (stripeErr) {
      // Rollback hold on Stripe failure
      await BookedSlot.deleteMany({ booking: bookingId }).catch(() => {});
      const err = new Error(`Payment gateway initialization failed: ${stripeErr.message}`);
      err.statusCode = 502;
      throw err;
    }

    // 8 & 9. Persist Payment & Booking records with full rollback on failure
    let payment;
    let booking;
    try {
      payment = await Payment.create({
        booking: bookingId,
        guest: userId,
        listing: listingId,
        gateway: 'stripe',
        gatewayPaymentIntentId: paymentIntent.id,
        clientSecret: paymentIntent.client_secret,
        amount: finalAmount,
        currency: requestedCurrency,
        exchangeRate,
        status: 'pending',
        idempotencyKey,
      });

      booking = await Booking.create({
        _id: bookingId,
        listing: listingId,
        guest: userId,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        guestCount: guests,
        nightlyPrice,
        nights,
        cleaningFee,
        serviceFee,
        totalPrice: totalPriceUSD,
        currency: requestedCurrency,
        exchangeRate,
        totalPriceINR,
        totalPriceUSD,
        status: 'pending',
        paymentStatus: 'pending',
        payment: payment._id,
        paymentIntentId: paymentIntent.id,
        clientSecret: paymentIntent.client_secret,
        expiresAt: holdExpiresAt,
      });
    } catch (persistErr) {
      await BookedSlot.deleteMany({ booking: bookingId }).catch(() => {});
      await Payment.deleteOne({ booking: bookingId }).catch(() => {});
      await stripeService.cancelPaymentIntent(paymentIntent.id, 'abandoned').catch(() => {});
      throw persistErr;
    }

    return {
      booking,
      payment,
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      expiresAt: holdExpiresAt,
      pricing: {
        currency: requestedCurrency,
        amount: finalAmount,
        basePrice: requestedCurrency === 'INR' ? Math.round(basePrice * exchangeRate) : basePrice,
        cleaningFee: requestedCurrency === 'INR' ? Math.round(cleaningFee * exchangeRate) : cleaningFee,
        serviceFee: requestedCurrency === 'INR' ? Math.round(serviceFee * exchangeRate) : serviceFee,
        totalPrice: finalAmount,
        exchangeRate,
      },
    };
  } finally {
    release();
  }
}

/**
 * Confirms a booking upon verified payment success.
 * Idempotent: can be invoked by webhook or client verification safely.
 */
export async function confirmBookingPayment(
  paymentIntentId,
  eventSource = 'webhook',
  clientPaymentDetails = null
) {
  // Distinguish transient DB outages from unknown intents
  if (mongoose.connection && mongoose.connection.readyState !== 1) {
    const dbErr = new Error('Database is temporarily unavailable.');
    dbErr.isTransient = true;
    dbErr.statusCode = 503;
    throw dbErr;
  }

  let payment;
  try {
    payment = await Payment.findOne({ gatewayPaymentIntentId: paymentIntentId });
  } catch (dbErr) {
    const transientErr = new Error(`Database error querying payment: ${dbErr.message}`);
    transientErr.isTransient = true;
    transientErr.statusCode = 503;
    throw transientErr;
  }

  if (!payment) {
    const notFoundErr = new Error(`Payment record not found for intent: ${paymentIntentId}`);
    notFoundErr.isUnknownIntent = true;
    notFoundErr.statusCode = 404;
    throw notFoundErr;
  }

  // Idempotency: if already succeeded and confirmed, return immediately
  if (payment.status === 'succeeded') {
    const existingBooking = await Booking.findById(payment.booking).populate(
      'listing',
      'title images location pricePerNight'
    );
    return { booking: existingBooking, payment, duplicate: true };
  }

  // Verify status directly from Stripe
  const intent = await stripeService.retrievePaymentIntent(paymentIntentId);
  if (intent.status !== 'succeeded') {
    throw new Error(
      `Cannot confirm booking: Stripe PaymentIntent status is "${intent.status}", expected "succeeded".`
    );
  }

  // Acquire lock to finalize reservation
  const release = await bookingLock.acquire(payment.listing.toString());

  try {
    const booking = await Booking.findById(payment.booking);
    if (!booking) {
      throw new Error(`Booking ${payment.booking} not found during payment confirmation.`);
    }

    // Ensure BookedSlots exist and are not held/confirmed by another traveler (e.g. if hold expired during payment)
    const existingSlots = await BookedSlot.countDocuments({ booking: booking._id });
    if (existingSlots === 0) {
      const now = new Date();
      const conflictBookings = await Booking.find({
        _id: { $ne: booking._id },
        listing: booking.listing,
        checkIn: { $lt: booking.checkOut },
        checkOut: { $gt: booking.checkIn },
        $or: [
          { status: 'confirmed' },
          { status: 'pending', expiresAt: { $gt: now } },
        ],
      });

      if (conflictBookings.length > 0) {
        const conflictErr = new Error(
          'Your reservation hold expired and these dates have since been reserved by another traveler.'
        );
        conflictErr.statusCode = 409;
        throw conflictErr;
      }

      const nightDateStrings = getNightDates(booking.checkIn, booking.checkOut);
      if (nightDateStrings.length > 0) {
        const slotDocs = nightDateStrings.map((dateStr) => ({
          listing: booking.listing,
          date: dateStr,
          booking: booking._id,
          status: 'confirmed',
          expiresAt: null,
        }));
        try {
          await BookedSlot.insertMany(slotDocs, { ordered: true });
        } catch (slotErr) {
          await BookedSlot.deleteMany({ booking: booking._id }).catch(() => {});
          if (
            slotErr.code === 11000 ||
            (slotErr.writeErrors && slotErr.writeErrors.some((e) => e.code === 11000))
          ) {
            const conflictErr = new Error(
              'Your reservation hold expired and these dates are no longer available.'
            );
            conflictErr.statusCode = 409;
            throw conflictErr;
          }
          throw slotErr;
        }
      }
    } else {
      // Transition all existing BookedSlot records to confirmed and clear expiration
      await BookedSlot.updateMany(
        { booking: booking._id },
        { $set: { status: 'confirmed', expiresAt: null } }
      );
    }

    // Extract non-sensitive receipt details (supports Stripe live charges and test-mode multi-method selections)
    const charge =
      intent.charges?.data?.[0] ||
      (intent.latest_charge && typeof intent.latest_charge === 'object' ? intent.latest_charge : null);
    const chargeMethodDetails = charge?.payment_method_details;
    const cardDetails = chargeMethodDetails?.card;

    payment.status = 'succeeded';
    payment.gatewayChargeId = charge?.id || null;
    payment.receiptUrl = charge?.receipt_url || null;

    const isTestMode = stripeService.isTestOrPlaceholderKey();
    if (isTestMode && clientPaymentDetails?.paymentMethodType) {
      const mType = clientPaymentDetails.paymentMethodType;
      payment.paymentMethodType = mType;
      if (mType === 'upi') {
        payment.upiHandle = clientPaymentDetails.upiHandle || null;
        payment.paymentProvider = clientPaymentDetails.paymentProvider || 'UPI';
        payment.bankName = null;
        payment.walletProvider = null;
        payment.cardBrand = null;
        payment.cardLast4 = null;
      } else if (mType === 'netbanking') {
        payment.bankName = clientPaymentDetails.bankName || 'Online Banking';
        payment.paymentProvider = clientPaymentDetails.bankName || 'Net Banking';
        payment.upiHandle = null;
        payment.walletProvider = null;
        payment.cardBrand = null;
        payment.cardLast4 = null;
      } else if (mType === 'wallet') {
        payment.walletProvider = clientPaymentDetails.walletProvider || 'Digital Wallet';
        payment.paymentProvider = clientPaymentDetails.walletProvider || 'Wallet';
        payment.upiHandle = null;
        payment.bankName = null;
        payment.cardBrand = null;
        payment.cardLast4 = null;
      } else {
        payment.paymentMethodType = 'card';
        payment.cardBrand = clientPaymentDetails.cardBrand || cardDetails?.brand || 'visa';
        payment.cardLast4 = clientPaymentDetails.cardLast4 || cardDetails?.last4 || '4242';
        payment.paymentProvider = payment.cardBrand;
        payment.upiHandle = null;
        payment.bankName = null;
        payment.walletProvider = null;
      }
    } else {
      const chargeType = chargeMethodDetails?.type || 'card';
      payment.paymentMethodType = chargeType;
      if (chargeType === 'upi') {
        payment.upiHandle = chargeMethodDetails?.upi?.vpa || null;
        payment.paymentProvider = 'UPI';
        payment.cardBrand = null;
        payment.cardLast4 = null;
      } else if (chargeType === 'netbanking' || chargeType === 'fpx') {
        payment.bankName =
          chargeMethodDetails?.netbanking?.bank || chargeMethodDetails?.fpx?.bank || null;
        payment.paymentProvider = payment.bankName || 'Net Banking';
        payment.cardBrand = null;
        payment.cardLast4 = null;
      } else {
        payment.cardBrand = cardDetails?.brand || null;
        payment.cardLast4 = cardDetails?.last4 || null;
      }
    }

    await payment.save();

    // Transition Booking to confirmed and clear expiration
    booking.status = 'confirmed';
    booking.paymentStatus = 'paid';
    booking.expiresAt = null; // Clear expiration: permanent reservation
    booking.cancellationReason = '';
    booking.cancelledAt = null;
    await booking.save();

    await booking.populate('listing', 'title images location pricePerNight');

    return { booking, payment, duplicate: false };
  } finally {
    release();
  }
}

/**
 * Handles failed, canceled, or expired payments.
 * Releases held dates immediately.
 */
export async function handlePaymentFailure(paymentIntentId, reason = 'Payment failed or cancelled') {
  if (mongoose.connection && mongoose.connection.readyState !== 1) {
    const dbErr = new Error('Database is temporarily unavailable.');
    dbErr.isTransient = true;
    dbErr.statusCode = 503;
    throw dbErr;
  }

  let payment;
  try {
    payment = await Payment.findOne({ gatewayPaymentIntentId: paymentIntentId });
  } catch (dbErr) {
    const transientErr = new Error(`Database error querying payment: ${dbErr.message}`);
    transientErr.isTransient = true;
    transientErr.statusCode = 503;
    throw transientErr;
  }

  if (!payment) {
    const notFoundErr = new Error(`Payment record not found for intent: ${paymentIntentId}`);
    notFoundErr.isUnknownIntent = true;
    notFoundErr.statusCode = 404;
    throw notFoundErr;
  }

  payment.status = 'failed';
  payment.errorMessage = reason;
  await payment.save();

  const booking = await Booking.findById(payment.booking);
  if (booking && booking.status === 'pending') {
    booking.status = 'cancelled';
    booking.paymentStatus = 'failed';
    booking.cancellationReason = reason;
    booking.cancelledAt = new Date();
    await booking.save();

    // Release held slots immediately
    await BookedSlot.deleteMany({ booking: booking._id });
  }

  return { payment, booking };
}

/**
 * Manually cancels a pending payment hold and releases slots
 */
export async function cancelPaymentHold(bookingId, userId) {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    const err = new Error(`Booking not found with ID: ${bookingId}`);
    err.statusCode = 404;
    throw err;
  }

  if (booking.guest.toString() !== userId.toString()) {
    const err = new Error('Forbidden. You do not own this reservation.');
    err.statusCode = 403;
    throw err;
  }

  const release = await bookingLock.acquire(booking.listing.toString());
  try {
    const freshBooking = await Booking.findById(bookingId);
    if (!freshBooking) {
      const err = new Error(`Booking not found with ID: ${bookingId}`);
      err.statusCode = 404;
      throw err;
    }

    // If hold already expired/cancelled as a pending hold, ensure slots are freed and return idempotently
    if (
      freshBooking.status === 'cancelled' &&
      freshBooking.paymentStatus !== 'paid' &&
      freshBooking.paymentStatus !== 'refunded'
    ) {
      await BookedSlot.deleteMany({ booking: freshBooking._id });
      return freshBooking;
    }

    if (freshBooking.status !== 'pending') {
      const err = new Error(`Cannot cancel hold: booking status is "${freshBooking.status}".`);
      err.statusCode = 400;
      throw err;
    }

    freshBooking.status = 'cancelled';
    freshBooking.paymentStatus = 'failed';
    freshBooking.cancellationReason = 'Traveler cancelled before payment completion';
    freshBooking.cancelledAt = new Date();
    await freshBooking.save();

    // Release slots immediately
    await BookedSlot.deleteMany({ booking: freshBooking._id });

    if (freshBooking.paymentIntentId) {
      await stripeService.cancelPaymentIntent(freshBooking.paymentIntentId, 'abandoned').catch(() => {});
    }

    if (freshBooking.payment) {
      await Payment.findByIdAndUpdate(freshBooking.payment, {
        status: 'cancelled',
        errorMessage: 'Customer cancelled prior to payment.',
      });
    }

    return freshBooking;
  } finally {
    release();
  }
}

/**
 * Refunds a confirmed reservation through Stripe
 */
export async function refundBooking(bookingId, userId, reason = 'requested_by_customer') {
  const booking = await Booking.findById(bookingId).populate('payment');
  if (!booking) {
    const err = new Error(`Booking not found with ID: ${bookingId}`);
    err.statusCode = 404;
    throw err;
  }

  if (booking.guest.toString() !== userId.toString()) {
    const err = new Error('Forbidden. You do not own this reservation.');
    err.statusCode = 403;
    throw err;
  }

  if (booking.status === 'cancelled') {
    const err = new Error('This reservation is already cancelled.');
    err.statusCode = 400;
    throw err;
  }

  const payment = booking.payment;
  let stripeRefund = null;

  if (payment && payment.gatewayPaymentIntentId && payment.status === 'succeeded') {
    stripeRefund = await stripeService.createRefund({
      paymentIntentId: payment.gatewayPaymentIntentId,
      reason,
    });

    payment.status = 'refunded';
    payment.refundTotalAmount = payment.amount;
    payment.refunds.push({
      refundId: stripeRefund.id,
      amount: payment.amount,
      currency: payment.currency,
      reason,
      status: 'succeeded',
      gatewayRefundId: stripeRefund.id,
    });
    await payment.save();

    booking.refundStatus = 'processed';
    booking.refundAmount = payment.amount;
  }

  booking.status = 'cancelled';
  booking.cancellationReason = reason;
  booking.cancelledAt = new Date();
  await booking.save();

  // Release property slots
  await BookedSlot.deleteMany({ booking: booking._id });

  return { booking, payment, stripeRefund };
}

export default {
  releaseExpiredHolds,
  createPaymentHold,
  confirmBookingPayment,
  handlePaymentFailure,
  cancelPaymentHold,
  refundBooking,
};
