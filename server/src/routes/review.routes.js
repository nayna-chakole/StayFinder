/**
 * StayFinder Review Routes
 * Endpoints for creating reviews, fetching reviews with rating breakdown, and checking eligibility
 */

import express from 'express';
import {
  createReview,
  getListingReviews,
  checkReviewEligibility,
} from '../controllers/review.controller.js';
import { protect } from '../middleware/auth.js';
import { requireDatabase } from '../middleware/dbCheck.js';
import {
  validateCreateReview,
  validateListingIdParam,
} from '../validators/review.validator.js';

const router = express.Router();

// GET /api/reviews/listing/:id - Public listing reviews and rating aggregate breakdown
router.get(
  '/listing/:id',
  validateListingIdParam,
  requireDatabase,
  getListingReviews
);

// GET /api/reviews/eligibility/:id - Check if authenticated user can review this property
router.get(
  '/eligibility/:id',
  protect,
  validateListingIdParam,
  requireDatabase,
  checkReviewEligibility
);

// POST /api/reviews - Submit verified guest review
router.post(
  '/',
  protect,
  validateCreateReview,
  requireDatabase,
  createReview
);

export default router;
