/**
 * StayFinder Admin Routes
 * Protected administrator endpoints for host verification and approvals
 */

import express from 'express';
import {
  getHostApplications,
  updateHostStatus,
  getDetailedApplications,
  approveHostApplication,
  rejectHostApplication,
  updateIdentityVerificationStatus,
  getAdminIdentityDocument,
  getListingsForReview,
  approveListing,
  rejectListing,
} from '../controllers/admin.controller.js';
import { protect, authorize } from '../middleware/auth.js';
import { requireDatabase } from '../middleware/dbCheck.js';

const router = express.Router();

// Enforce admin privileges and database connection across all admin routes
router.use(protect);
router.use(authorize('admin'));
router.use(requireDatabase);

// Host accounts and summary status routes
router.get('/hosts', getHostApplications);
router.patch('/hosts/:id/status', updateHostStatus);
router.patch('/hosts/:id/identity', updateIdentityVerificationStatus);

// Detailed host applications routes
router.get('/applications', getDetailedApplications);
router.patch('/applications/:id/approve', approveHostApplication);
router.patch('/applications/:id/reject', rejectHostApplication);
router.patch('/applications/:id/identity', updateIdentityVerificationStatus);

// Private identity verification documents (strictly admin-only)
router.get('/identity-document/:filename', getAdminIdentityDocument);

// Property listing review & publication moderation routes
router.get('/listings', getListingsForReview);
router.patch('/listings/:id/approve', approveListing);
router.patch('/listings/:id/reject', rejectListing);

export default router;

