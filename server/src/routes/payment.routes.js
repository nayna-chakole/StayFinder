/**
 * StayFinder Payment Routes
 * /api/payments
 */

import { Router } from 'express';
import {
  getConfig,
  createIntent,
  verifyPayment,
  cancelHold,
  getStatus,
  handleWebhook,
} from '../controllers/payment.controller.js';
import { protect } from '../middleware/auth.js';
import { paymentRateLimiter } from '../middleware/rateLimiter.js';
import { requireDatabase } from '../middleware/dbCheck.js';

const router = Router();

// Public configuration (Stripe publishable key)
router.get('/config', getConfig);

// Webhook endpoint (public, Stripe signature authenticated)
router.post('/webhook', handleWebhook);

// Protected endpoints (traveler / customer authenticated)
router.post('/create-intent', requireDatabase, protect, paymentRateLimiter, createIntent);
router.post('/verify', requireDatabase, protect, paymentRateLimiter, verifyPayment);
router.post('/:bookingId/cancel-hold', requireDatabase, protect, cancelHold);
router.get('/:bookingId/status', requireDatabase, protect, getStatus);

export default router;
