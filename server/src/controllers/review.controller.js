/**
 * StayFinder Review Controller
 * Handles verified guest reviews, strict checkout eligibility enforcement,
 * ratings aggregation, star breakdown calculations, and host self-review prevention.
 */

import Review from '../models/Review.js';
import Booking from '../models/Booking.js';
import Listing from '../models/Listing.js';

/**
 * Recalculate and update the stored aggregate rating on a Listing document
 */
export const updateListingRatingStats = async (listingId) => {
  const reviews = await Review.find({ listing: listingId }).select('rating');
  const count = reviews.length;

  if (count === 0) {
    await Listing.findByIdAndUpdate(listingId, {
      averageRating: 0,
      reviewCount: 0,
    });
    return { averageRating: 0, reviewCount: 0 };
  }

  const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
  const averageRating = Number((sum / count).toFixed(2));

  await Listing.findByIdAndUpdate(listingId, {
    averageRating,
    reviewCount: count,
  });

  return { averageRating, reviewCount: count, totalReviews: count };
};

/**
 * Submit a verified guest review
 * POST /api/reviews
 */
export const createReview = async (req, res, next) => {
  try {
    const { listingId, rating, comment, bookingId } = req.body;
    const userId = req.user._id;

    // 1. Verify listing exists
    const listing = await Listing.findById(listingId);
    if (!listing) {
      return res.status(404).json({
        success: false,
        message: `Listing not found with ID: ${listingId}`,
      });
    }

    // 2. Prevent hosts from reviewing their own property
    if (listing.host.toString() === userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Property hosts are not permitted to review their own listings.',
      });
    }

    // 3. Find target booking
    let booking;
    if (bookingId) {
      booking = await Booking.findById(bookingId);
      if (!booking) {
        return res.status(404).json({
          success: false,
          message: `Booking not found with ID: ${bookingId}`,
        });
      }

      // Check ownership
      if (booking.guest.toString() !== userId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden. You cannot review a reservation booked by another traveler.',
        });
      }

      // Check listing match
      if (booking.listing.toString() !== listingId.toString()) {
        return res.status(400).json({
          success: false,
          message: 'The specified booking does not correspond to this listing.',
        });
      }
    } else {
      // Find eligible non-cancelled booking for this guest & listing
      const candidateBookings = await Booking.find({
        listing: listingId,
        guest: userId,
        status: { $in: ['confirmed', 'completed'] },
      }).sort({ checkOut: -1 });

      if (candidateBookings.length === 0) {
        return res.status(403).json({
          success: false,
          message:
            'You are not eligible to review this property. Only guests with a confirmed stay can submit a review.',
        });
      }

      // Find one that hasn't been reviewed yet
      const existingReviews = await Review.find({
        listing: listingId,
        guest: userId,
      }).select('booking');

      const reviewedBookingIds = new Set(
        existingReviews.map((r) => r.booking.toString())
      );

      booking = candidateBookings.find(
        (b) => !reviewedBookingIds.has(b._id.toString())
      );

      if (!booking) {
        return res.status(409).json({
          success: false,
          message:
            'You have already submitted a review for all your stays at this property.',
        });
      }
    }

    // 4. Verify checkout date eligibility
    const now = new Date();
    const isPastCheckout = new Date(booking.checkOut) <= now;
    const isMarkedCompleted = booking.status === 'completed';

    if (!isPastCheckout && !isMarkedCompleted) {
      return res.status(400).json({
        success: false,
        message:
          'Stays can only be reviewed after your checkout date has passed. Please check back once your reservation is complete.',
      });
    }

    // 5. Prevent duplicate reviews on the same booking
    const duplicateReview = await Review.findOne({ booking: booking._id });
    if (duplicateReview) {
      return res.status(409).json({
        success: false,
        message: 'A review has already been submitted for this reservation.',
      });
    }

    // 6. Create review
    const review = await Review.create({
      listing: listingId,
      guest: userId,
      booking: booking._id,
      rating,
      comment,
    });

    // Populate guest name & avatar
    await review.populate('guest', 'name avatar');

    // 7. Update Listing aggregate stats
    const stats = await updateListingRatingStats(listingId);

    res.status(201).json({
      success: true,
      message: 'Review submitted successfully',
      data: {
        review,
        stats,
      },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A review has already been submitted for this reservation.',
      });
    }
    next(err);
  }
};

/**
 * Get all reviews and rating aggregates for a listing
 * GET /api/reviews/listing/:id
 */
export const getListingReviews = async (req, res, next) => {
  try {
    const { id } = req.params;

    const listing = await Listing.findById(id).select('title averageRating reviewCount');
    if (!listing) {
      return res.status(404).json({
        success: false,
        message: `Listing not found with ID: ${id}`,
      });
    }

    const reviews = await Review.find({ listing: id })
      .populate('guest', 'name avatar')
      .sort({ createdAt: -1 })
      .lean();

    const totalReviews = reviews.length;
    const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let ratingSum = 0;

    reviews.forEach((r) => {
      const star = Math.min(5, Math.max(1, Math.round(r.rating)));
      breakdown[star] = (breakdown[star] || 0) + 1;
      ratingSum += Number(r.rating) || 0;
    });

    const averageRating =
      totalReviews > 0 ? Number((ratingSum / totalReviews).toFixed(2)) : 0;

    res.status(200).json({
      success: true,
      data: {
        reviews,
        stats: {
          totalReviews,
          averageRating,
          breakdown,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Check review eligibility for the authenticated user on a listing
 * GET /api/reviews/eligibility/:id
 */
export const checkReviewEligibility = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const listing = await Listing.findById(id).select('host');
    if (!listing) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found',
      });
    }

    // Host cannot review their own listing
    if (listing.host.toString() === userId.toString()) {
      return res.status(200).json({
        success: true,
        data: {
          isEligible: false,
          reason: 'Hosts cannot review their own properties',
        },
      });
    }

    // Find completed or past bookings for this guest
    const now = new Date();
    const candidateBookings = await Booking.find({
      listing: id,
      guest: userId,
      status: { $in: ['confirmed', 'completed'] },
      $or: [{ checkOut: { $lte: now } }, { status: 'completed' }],
    }).sort({ checkOut: -1 });

    if (candidateBookings.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          isEligible: false,
          reason: 'No completed stays found for this property',
        },
      });
    }

    // Check which bookings already have a review
    const candidateIds = candidateBookings.map((b) => b._id);
    const existingReviews = await Review.find({
      booking: { $in: candidateIds },
    }).select('booking');

    const reviewedSet = new Set(existingReviews.map((r) => r.booking.toString()));
    const unreviewedBooking = candidateBookings.find(
      (b) => !reviewedSet.has(b._id.toString())
    );

    if (!unreviewedBooking) {
      return res.status(200).json({
        success: true,
        data: {
          isEligible: false,
          reason: 'All completed stays have already been reviewed',
        },
      });
    }

    res.status(200).json({
      success: true,
      data: {
        isEligible: true,
        eligibleBookingId: unreviewedBooking._id,
        checkIn: unreviewedBooking.checkIn,
        checkOut: unreviewedBooking.checkOut,
      },
    });
  } catch (err) {
    next(err);
  }
};
