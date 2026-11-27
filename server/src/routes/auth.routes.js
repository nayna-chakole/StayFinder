/**
 * StayFinder Authentication Routes
 */

import express from 'express';
import {
  register,
  login,
  logout,
  getMe,
  forgotPassword,
  verifyOtp,
  resetPassword,
  updateProfile,
} from '../controllers/auth.controller.js';
import {
  validateRegisterInput,
  validateLoginInput,
} from '../validators/auth.validator.js';
import { protect } from '../middleware/auth.js';
import { requireDatabase } from '../middleware/dbCheck.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

router.post(
  '/register',
  authRateLimiter,
  validateRegisterInput,
  requireDatabase,
  register
);

router.post(
  '/login',
  authRateLimiter,
  validateLoginInput,
  requireDatabase,
  login
);

router.post('/logout', logout);

router.get('/me', protect, getMe);

// Forgot & Reset Password Flow
router.post('/forgot-password', authRateLimiter, requireDatabase, forgotPassword);
router.post('/verify-otp', authRateLimiter, requireDatabase, verifyOtp);
router.post('/reset-password', authRateLimiter, requireDatabase, resetPassword);
router.post('/reset-password/:token', authRateLimiter, requireDatabase, resetPassword);

// User Profile Management (Name, Bio, Avatar, Role, Password)
router.put('/profile', protect, requireDatabase, updateProfile);
router.put('/me', protect, requireDatabase, updateProfile);

export default router;
