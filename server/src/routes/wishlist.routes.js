/**
 * StayFinder Wishlist Routes
 * Authenticated endpoints for viewing, saving, and removing properties in wishlist
 */

import express from 'express';
import {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
} from '../controllers/wishlist.controller.js';
import { protect } from '../middleware/auth.js';
import { requireDatabase } from '../middleware/dbCheck.js';

const router = express.Router();

router.use(protect);
router.use(requireDatabase);

router.get('/', getWishlist);
router.post('/:listingId', addToWishlist);
router.delete('/:listingId', removeFromWishlist);

export default router;
