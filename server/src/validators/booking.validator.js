/**
 * Booking Input & Parameter Validators
 */

import mongoose from 'mongoose';

export const validateBookingId = (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: `Invalid booking ID format: '${id}'. Must be a 24-character hexadecimal ObjectId.`,
    });
  }
  next();
};

export const validateCheckAvailabilityInput = (req, res, next) => {
  const { listingId, checkIn, checkOut, guests } = req.query;
  const errors = [];

  if (!listingId || !mongoose.Types.ObjectId.isValid(listingId)) {
    errors.push('A valid listing ID is required');
  }

  if (!checkIn) {
    errors.push('Check-in date is required');
  }

  if (!checkOut) {
    errors.push('Check-out date is required');
  }

  const checkInDate = new Date(checkIn);
  const checkOutDate = new Date(checkOut);

  if (isNaN(checkInDate.getTime())) {
    errors.push('Invalid check-in date format');
  }

  if (isNaN(checkOutDate.getTime())) {
    errors.push('Invalid check-out date format');
  }

  if (!isNaN(checkInDate.getTime()) && !isNaN(checkOutDate.getTime())) {
    if (checkOutDate <= checkInDate) {
      errors.push('Check-out date must be after check-in date');
    }
  }

  if (guests !== undefined) {
    const guestNum = Number(guests);
    if (isNaN(guestNum) || guestNum < 1) {
      errors.push('Guest count must be at least 1');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Availability query validation failed',
      errors,
    });
  }

  next();
};

export const validateCreateBookingInput = (req, res, next) => {
  const { listingId, checkIn, checkOut, guestCount } = req.body;
  const errors = [];

  if (!listingId || !mongoose.Types.ObjectId.isValid(listingId)) {
    errors.push('A valid listing ID is required');
  }

  if (!checkIn) {
    errors.push('Check-in date is required');
  }

  if (!checkOut) {
    errors.push('Check-out date is required');
  }

  const checkInDate = new Date(checkIn);
  const checkOutDate = new Date(checkOut);

  if (isNaN(checkInDate.getTime())) {
    errors.push('Invalid check-in date format');
  }

  if (isNaN(checkOutDate.getTime())) {
    errors.push('Invalid check-out date format');
  }

  if (!isNaN(checkInDate.getTime()) && !isNaN(checkOutDate.getTime())) {
    // Check that checkIn is not in the distant past (allow today)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const checkInNormalized = new Date(checkInDate);
    checkInNormalized.setHours(0, 0, 0, 0);

    if (checkInNormalized < today) {
      errors.push('Check-in date cannot be in the past');
    }

    if (checkOutDate <= checkInDate) {
      errors.push('Check-out date must be after check-in date');
    }
  }

  const guests = Number(guestCount);
  if (isNaN(guests) || guests < 1) {
    errors.push('Guest count must be at least 1');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Booking validation failed',
      errors,
    });
  }

  next();
};
