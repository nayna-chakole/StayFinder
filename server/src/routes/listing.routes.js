/**
 * StayFinder Listing Routes
 */

import express from 'express';
import {
  getListings,
  getListingById,
  createListing,
  updateListing,
  deleteListing,
} from '../controllers/listing.controller.js';
import {
  validateListingId,
  validateListingInput,
  validateListingUpdateInput,
} from '../validators/listing.validator.js';
import { protect, authorize, optionalAuth, requireApprovedHost } from '../middleware/auth.js';
import { requireDatabase } from '../middleware/dbCheck.js';

const router = express.Router();

router.get('/', requireDatabase, getListings);

router.get('/:id', validateListingId, optionalAuth, requireDatabase, getListingById);

router.post(
  '/',
  protect,
  requireApprovedHost,
  validateListingInput,
  requireDatabase,
  createListing
);

router.patch(
  '/:id',
  validateListingId,
  protect,
  requireApprovedHost,
  validateListingUpdateInput,
  requireDatabase,
  updateListing
);

router.put(
  '/:id',
  validateListingId,
  protect,
  requireApprovedHost,
  validateListingUpdateInput,
  requireDatabase,
  updateListing
);

router.delete(
  '/:id',
  validateListingId,
  protect,
  requireApprovedHost,
  requireDatabase,
  deleteListing
);

export default router;
