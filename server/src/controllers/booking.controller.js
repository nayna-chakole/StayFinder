/**
 * StayFinder Booking Controller
 * Implements real-time availability checking, collision prevention,
 * server-authoritative checkout, guest booking history, and cancellations.
 */

import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Listing from '../models/Listing.js';
import BookedSlot from '../models/BookedSlot.js';
import bookingLock from '../utils/bookingLock.js';
import { getExchangeRates } from '../services/currency.service.js';
import { releaseExpiredHolds, refundBooking } from '../services/payment.service.js';

/**
 * Helper to compute array of individual night date strings (YYYY-MM-DD)
 * for a reservation range [checkIn, checkOut)
 */
export const getNightDates = (checkInDate, checkOutDate) => {
  const dates = [];
  const curr = new Date(checkInDate);
  curr.setUTCHours(0, 0, 0, 0);
  const end = new Date(checkOutDate);
  end.setUTCHours(0, 0, 0, 0);

  while (curr < end) {
    dates.push(curr.toISOString().split('T')[0]);
    curr.setUTCDate(curr.getUTCDate() + 1);
  }
  return dates;
};

/**
 * Check property availability for requested dates
 * GET /api/bookings/check-availability
 */
export const checkAvailability = async (req, res, next) => {
  try {
    const { listingId, checkIn, checkOut, guests } = req.query;

    const listing = await Listing.findById(listingId);
    if (!listing) {
      return res.status(404).json({
        success: false,
        message: `Listing not found with ID: ${listingId}`,
      });
    }

    if (guests && Number(guests) > listing.maxGuests) {
      return res.status(400).json({
        success: false,
        message: `Requested guest count (${guests}) exceeds the property maximum capacity of ${listing.maxGuests} guests.`,
      });
    }

    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);

    // Eagerly release any expired holds on this listing
    await releaseExpiredHolds(listingId).catch(() => {});

    // Overlap rule: newCheckIn < existingCheckOut AND newCheckOut > existingCheckIn
    // Only confirmed bookings and active non-expired pending holds (by other guests if user authenticated) block availability
    const now = new Date();
    const conflictOr = [{ status: 'confirmed' }];
    if (req.user?._id) {
      conflictOr.push({ status: 'pending', expiresAt: { $gt: now }, guest: { $ne: req.user._id } });
    } else {
      conflictOr.push({ status: 'pending', expiresAt: { $gt: now } });
    }

    const conflictingBookings = await Booking.find({
      listing: listingId,
      checkIn: { $lt: checkOutDate },
      checkOut: { $gt: checkInDate },
      $or: conflictOr,
    }).select('checkIn checkOut status');

    const isAvailable = conflictingBookings.length === 0;

    // Calculate nights & pricing
    const diffTime = checkOutDate.getTime() - checkInDate.getTime();
    const nights = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)));
    const nightlyPrice = listing.pricePerNight;
    const basePrice = nights * nightlyPrice;
    const cleaningFee = listing.cleaningFee !== undefined ? listing.cleaningFee : 65;
    const serviceFee = Math.round(basePrice * 0.14);
    const totalPrice = basePrice + cleaningFee + serviceFee;

    // Fetch currency rates
    const ratesData = await getExchangeRates();
    const inrRate = ratesData?.rates?.INR || 86.5;

    res.status(200).json({
      success: true,
      data: {
        isAvailable,
        listingId,
        checkIn: checkInDate.toISOString(),
        checkOut: checkOutDate.toISOString(),
        nights,
        nightlyPrice,
        pricing: {
          basePrice,
          cleaningFee,
          serviceFee,
          totalPrice,
          currency: 'USD',
          exchangeRate: inrRate,
          prices: {
            USD: {
              basePrice,
              cleaningFee,
              serviceFee,
              totalPrice,
            },
            INR: {
              basePrice: Math.round(basePrice * inrRate),
              cleaningFee: Math.round(cleaningFee * inrRate),
              serviceFee: Math.round(serviceFee * inrRate),
              totalPrice: Math.round(totalPrice * inrRate),
            },
          },
        },
        conflictsCount: conflictingBookings.length,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Create a new verified reservation
 * POST /api/bookings
 */
export const createBooking = async (req, res, next) => {
  const { listingId, checkIn, checkOut, guestCount } = req.body;

  // 1. In-process mutex fast-path
  const release = await bookingLock.acquire(listingId);

  let insertedSlotBookingId = null;

  try {
    const listing = await Listing.findById(listingId);
    if (!listing) {
      return res.status(404).json({
        success: false,
        message: `Listing not found with ID: ${listingId}`,
      });
    }

    if (
      listing.isActive === false ||
      listing.approvalStatus === 'rejected'
    ) {
      return res.status(400).json({
        success: false,
        message: 'This property is not currently available for booking.',
      });
    }

    const guests = Number(guestCount);
    if (guests > listing.maxGuests) {
      return res.status(400).json({
        success: false,
        message: `Guest count (${guests}) exceeds listing maximum capacity of ${listing.maxGuests}.`,
      });
    }

    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);

    // Eagerly release any expired holds on this listing
    await releaseExpiredHolds(listingId).catch(() => {});

    // Recheck active booking availability query (only confirmed or active non-expired pending by others)
    const now = new Date();
    const conflicts = await Booking.find({
      listing: listingId,
      checkIn: { $lt: checkOutDate },
      checkOut: { $gt: checkInDate },
      $or: [
        { status: 'confirmed' },
        { status: 'pending', expiresAt: { $gt: now }, guest: { $ne: req.user._id } },
      ],
    });

    if (conflicts.length > 0) {
      return res.status(409).json({
        success: false,
        message:
          'The requested dates are no longer available. Another traveler has already reserved this property for overlapping dates.',
      });
    }

    // Clean up any pending holds previously created by this user on this listing before confirming
    const existingUserPendingHolds = await Booking.find({
      listing: listingId,
      guest: req.user._id,
      status: 'pending',
    });
    for (const ph of existingUserPendingHolds) {
      ph.status = 'cancelled';
      ph.cancellationReason = 'Replaced by direct confirmed reservation';
      await ph.save();
      await BookedSlot.deleteMany({ booking: ph._id }).catch(() => {});
    }

    // Authoritative server-side price calculation
    const diffTime = checkOutDate.getTime() - checkInDate.getTime();
    const nights = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)));
    const nightlyPrice = listing.pricePerNight;
    const basePrice = nights * nightlyPrice;
    const cleaningFee = listing.cleaningFee !== undefined ? listing.cleaningFee : 65;
    const serviceFee = Math.round(basePrice * 0.14);
    const totalPrice = basePrice + cleaningFee + serviceFee;

    // 2. Database-backed atomic slot reservation across multi-instance clusters
    const nightDateStrings = getNightDates(checkInDate, checkOutDate);
    const bookingId = new mongoose.Types.ObjectId();

    if (nightDateStrings.length > 0) {
      const slotDocuments = nightDateStrings.map((dateStr) => ({
        listing: listingId,
        date: dateStr,
        booking: bookingId,
      }));

      try {
        await BookedSlot.insertMany(slotDocuments, { ordered: true });
        insertedSlotBookingId = bookingId;
      } catch (slotErr) {
        // Clean up any partially inserted slots from this attempt
        await BookedSlot.deleteMany({ booking: bookingId }).catch(() => {});

        // E11000 duplicate key error means another cluster/process secured the date simultaneously
        if (
          slotErr.code === 11000 ||
          (slotErr.writeErrors && slotErr.writeErrors.some((e) => e.code === 11000))
        ) {
          return res.status(409).json({
            success: false,
            message:
              'The requested dates are no longer available. Another traveler has already reserved this property for overlapping dates.',
          });
        }
        throw slotErr;
      }
    }

    const ratesData = await getExchangeRates();
    const inrRate = ratesData?.rates?.INR || 86.5;
    const requestedCurrency = req.body.currency === 'INR' ? 'INR' : 'USD';
    const totalPriceINR = Math.round(totalPrice * inrRate);
    const totalPriceUSD = totalPrice;

    // 3. Persist confirmed booking record
    let booking;
    try {
      booking = await Booking.create({
        _id: bookingId,
        listing: listingId,
        guest: req.user._id,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        guestCount: guests,
        nightlyPrice,
        nights,
        cleaningFee,
        serviceFee,
        totalPrice,
        currency: requestedCurrency,
        exchangeRate: inrRate,
        totalPriceINR,
        totalPriceUSD,
        status: 'confirmed',
      });
    } catch (createErr) {
      // Rollback database slot reservations on persistence failure
      if (insertedSlotBookingId) {
        await BookedSlot.deleteMany({ booking: insertedSlotBookingId }).catch(() => {});
      }
      throw createErr;
    }

    await booking.populate('listing', 'title images location pricePerNight category');

    res.status(201).json({
      success: true,
      message: 'Reservation confirmed successfully',
      data: {
        booking,
      },
    });
  } catch (err) {
    if (insertedSlotBookingId) {
      await BookedSlot.deleteMany({ booking: insertedSlotBookingId }).catch(() => {});
    }
    next(err);
  } finally {
    // Always release in-process lock
    release();
  }
};

/**
 * Get booking history for authenticated user
 * GET /api/bookings/my-bookings
 */
export const getMyBookings = async (req, res, next) => {
  try {
    await releaseExpiredHolds().catch(() => {});

    const bookings = await Booking.find({ guest: req.user._id })
      .populate({
        path: 'listing',
        select: 'title images location pricePerNight category bedrooms beds bathrooms host',
        populate: { path: 'host', select: 'name email avatar' },
      })
      .populate('payment')
      .sort({ createdAt: -1 })
      .lean();

    const normalizedBookings = bookings.map((b) => ({
      ...b,
      id: b._id.toString(),
    }));

    res.status(200).json({
      success: true,
      data: {
        bookings: normalizedBookings,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get specific booking details by ID (Guest or Host authorized)
 * GET /api/bookings/:id
 */
export const getBookingById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const booking = await Booking.findById(id)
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
        message: `Booking not found with ID: ${id}`,
      });
    }

    // Ownership check: must be guest who booked, host of the listing, or admin
    const guestId = booking.guest?._id ? booking.guest._id.toString() : booking.guest?.toString();
    const hostId = booking.listing?.host?._id
      ? booking.listing.host._id.toString()
      : booking.listing?.host?.toString();
    const currentUserId = req.user._id.toString();

    const isAuthorized =
      guestId === currentUserId || hostId === currentUserId || req.user.role === 'admin';

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You are not authorized to access this reservation receipt or details.',
      });
    }

    res.status(200).json({
      success: true,
      data: {
        booking,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Cancel an active reservation (Owner only)
 * PATCH /api/bookings/:id/cancel
 */
export const cancelBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { cancellationReason = 'Guest requested cancellation' } = req.body;

    const booking = await Booking.findById(id).populate(
      'listing',
      'title images location pricePerNight host'
    );

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: `Booking not found with ID: ${id}`,
      });
    }

    // Verify ownership
    if (booking.guest.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You are not authorized to cancel a reservation belonging to another user.',
      });
    }

    // Validate status
    if (booking.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'This reservation is already cancelled.',
      });
    }

    if (booking.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel a completed reservation for a past stay.',
      });
    }

    // Validate check-in date
    const now = new Date();
    if (booking.checkIn && new Date(booking.checkIn) <= now) {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel a reservation on or after the scheduled check-in date.',
      });
    }

    // If reservation has a paid payment, process Stripe refund
    if (booking.paymentStatus === 'paid') {
      const refundResult = await refundBooking(id, req.user._id, cancellationReason);
      return res.status(200).json({
        success: true,
        message: 'Reservation cancelled and refund processed successfully. The property dates are now available again.',
        data: {
          booking: refundResult.booking,
          payment: refundResult.payment,
        },
      });
    }

    booking.status = 'cancelled';
    booking.cancelledAt = new Date();
    booking.cancellationReason = cancellationReason;

    await booking.save();

    // Release database-level atomic slots so dates are immediately available across clusters
    await BookedSlot.deleteMany({ booking: booking._id });

    res.status(200).json({
      success: true,
      message: 'Reservation cancelled successfully. The property dates are now available again.',
      data: {
        booking,
      },
    });
  } catch (err) {
    next(err);
  }
};
