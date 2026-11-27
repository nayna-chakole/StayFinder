/**
 * StayFinder Host Routes
 * Authenticated endpoints for hosts to manage their property reservations and metrics
 */

import express from 'express';
import {
  getHostBookings,
  getHostDashboardSummary,
  submitHostApplication,
  getMyHostApplication,
  getMyIdentityDocument,
} from '../controllers/host.controller.js';
import { uploadPhotos, uploadIdentityDocument } from '../controllers/upload.controller.js';
import { handleUpload, handleIdentityUpload } from '../middleware/upload.js';
import { protect, authorize } from '../middleware/auth.js';
import { requireDatabase } from '../middleware/dbCheck.js';

const router = express.Router();

// General authenticated host onboarding & status routes (open to guests applying to host)
router.use(protect);
router.use(requireDatabase);

router.post('/upload-photos', handleUpload, uploadPhotos);
router.post('/upload-identity', handleIdentityUpload, uploadIdentityDocument);
router.get('/identity-document/:filename', getMyIdentityDocument);
router.post('/apply', submitHostApplication);
router.get('/my-application', getMyHostApplication);

// Host command center routes (strictly restricted to approved hosts and administrators)
router.get('/bookings', authorize('host', 'admin'), getHostBookings);
router.get('/dashboard', authorize('host', 'admin'), getHostDashboardSummary);

export default router;
