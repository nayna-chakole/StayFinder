/**
 * StayFinder Review Input Validators
 * Validates rating range, comment bounds, and ObjectId parameters
 */

import mongoose from 'mongoose';

export const validateCreateReview = (req, res, next) => {
  const { listingId, rating, comment, bookingId } = req.body;
  const errors = [];

  if (!listingId || !mongoose.Types.ObjectId.isValid(listingId)) {
    errors.push('A valid property listingId is required');
  }

  if (bookingId && !mongoose.Types.ObjectId.isValid(bookingId)) {
    errors.push('The provided bookingId is not a valid ObjectId');
  }

  const numRating = Number(rating);
  if (
    rating === undefined ||
    rating === null ||
    isNaN(numRating) ||
    numRating < 1 ||
    numRating > 5 ||
    !Number.isInteger(numRating)
  ) {
    errors.push('Rating must be an integer between 1 and 5 stars');
  }

  if (!comment || typeof comment !== 'string' || comment.trim().length < 5) {
    errors.push('Review comment must be at least 5 characters');
  } else if (comment.trim().length > 1000) {
    errors.push('Review comment cannot exceed 1000 characters');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Review validation failed',
      errors,
    });
  }

  req.body.rating = numRating;
  req.body.comment = comment.trim();
  next();
};

export const validateListingIdParam = (req, res, next) => {
  const { id } = req.params;
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid property listing ID provided in route parameter',
    });
  }
  next();
};
