/**
 * StayFinder Booking Routes
 */

import express from 'express';
import {
  checkAvailability,
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
} from '../controllers/booking.controller.js';
import {
  validateBookingId,
  validateCheckAvailabilityInput,
  validateCreateBookingInput,
} from '../validators/booking.validator.js';
import { protect, optionalAuth } from '../middleware/auth.js';
import { requireDatabase } from '../middleware/dbCheck.js';

const router = express.Router();

router.get(
  '/check-availability',
  optionalAuth,
  validateCheckAvailabilityInput,
  requireDatabase,
  checkAvailability
);

router.post(
  '/',
  validateCreateBookingInput,
  requireDatabase,
  protect,
  createBooking
);

router.get('/my-bookings', requireDatabase, protect, getMyBookings);

router.get(
  '/:id',
  validateBookingId,
  requireDatabase,
  protect,
  getBookingById
);

router.patch(
  '/:id/cancel',
  validateBookingId,
  requireDatabase,
  protect,
  cancelBooking
);

export default router;
