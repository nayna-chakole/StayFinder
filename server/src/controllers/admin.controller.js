/**
 * StayFinder Admin Controller
 * Manages host applications, identity verification, listing approvals, and administrative reviews.
 */

import fs from 'fs';
import User from '../models/User.js';
import Listing from '../models/Listing.js';
import HostApplication from '../models/HostApplication.js';
import { getPrivateIdentityFilePath } from './upload.controller.js';

/**
 * List all host accounts and applicant summaries
 * GET /api/admin/hosts
 */
export const getHostApplications = async (req, res, next) => {
  try {
    const { status = 'all' } = req.query;

    const query = {
      $or: [{ role: 'host' }, { hostStatus: { $in: ['pending', 'approved', 'rejected'] } }],
    };

    if (status && status !== 'all') {
      query.hostStatus = status;
    }

    const users = await User.find(query)
      .select(
        'name email role hostStatus rejectionReason avatar bio createdAt updatedAt ' +
          '+identityVerification.status +identityVerification.legalName +identityVerification.documentType ' +
          '+identityVerification.documentLast4 +identityVerification.issuingCountry +identityVerification.documentFile ' +
          '+identityVerification.documentOriginalName +identityVerification.submittedAt +identityVerification.verifiedAt +identityVerification.rejectionReason'
      )
      .sort({ createdAt: -1 })
      .lean();

    // Attach property listing counts for each host
    const userIds = users.map((u) => u._id);
    const listingCounts = await Listing.aggregate([
      { $match: { host: { $in: userIds } } },
      { $group: { _id: '$host', count: { $sum: 1 } } },
    ]);

    const countMap = new Map();
    listingCounts.forEach((item) => {
      countMap.set(String(item._id), item.count);
    });

    const enrichedUsers = users.map((u) => ({
      ...u,
      id: u._id.toString(),
      listingsCount: countMap.get(String(u._id)) || 0,
      hostStatus: u.hostStatus || (u.role === 'host' ? 'approved' : 'none'),
      rejectionReason: u.rejectionReason || '',
      identityVerification: u.identityVerification || { status: 'none' },
    }));

    res.status(200).json({
      success: true,
      data: {
        hosts: enrichedUsers,
        total: enrichedUsers.length,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Update host approval status (Admin only)
 * PATCH /api/admin/hosts/:id/status
 */
export const updateHostStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { hostStatus, rejectionReason } = req.body;

    if (!['pending', 'approved', 'rejected'].includes(hostStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid hostStatus. Allowed values: 'pending', 'approved', 'rejected'.",
      });
    }

    const cleanRejectionReason = rejectionReason?.trim() || 'Application rejected by administrator.';

    const user = await User.findById(id).select('+identityVerification.documentFile');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: `User not found with ID: ${id}`,
      });
    }

    user.hostStatus = hostStatus;
    if (hostStatus === 'approved') {
      user.role = 'host';
      user.rejectionReason = '';

      // Approve associated pending applications and activate listings
      const app = await HostApplication.findOne({ applicant: id, status: 'pending' });
      const hasIdentityDoc = Boolean(
        app?.identityVerification?.documentFile || user.identityVerification?.documentFile
      );

      if (hasIdentityDoc && user.identityVerification?.status !== 'rejected') {
        user.identityVerification = user.identityVerification || {};
        user.identityVerification.status = 'verified';
        user.identityVerification.verifiedAt = new Date();
        user.identityVerification.rejectionReason = '';
      }

      if (app) {
        app.status = 'approved';
        app.rejectionReason = '';
        app.reviewedBy = req.user._id;
        app.reviewedAt = new Date();
        if (hasIdentityDoc && app.identityVerification?.status !== 'rejected') {
          app.identityVerification.status = 'verified';
          app.identityVerification.verifiedAt = new Date();
          app.identityVerification.rejectionReason = '';
        }
        await app.save();

        if (app.createdListing) {
          await Listing.findByIdAndUpdate(app.createdListing, {
            isActive: true,
            approvalStatus: 'approved',
            rejectionReason: '',
            reviewedBy: req.user._id,
            reviewedAt: new Date(),
          });
        }
      }
    } else if (hostStatus === 'rejected') {
      user.rejectionReason = cleanRejectionReason;

      const app = await HostApplication.findOne({ applicant: id, status: 'pending' });
      if (app) {
        app.status = 'rejected';
        app.rejectionReason = user.rejectionReason;
        app.reviewedBy = req.user._id;
        app.reviewedAt = new Date();
        await app.save();

        if (app.createdListing) {
          await Listing.findByIdAndUpdate(app.createdListing, {
            isActive: false,
            approvalStatus: 'rejected',
            rejectionReason: user.rejectionReason,
            reviewedBy: req.user._id,
            reviewedAt: new Date(),
          });
        }
      }
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: `Host application status updated to '${hostStatus}'.`,
      data: {
        user: user.toJSON(),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * List detailed host applications with property info, photos, and identity verification metadata
 * GET /api/admin/applications
 */
export const getDetailedApplications = async (req, res, next) => {
  try {
    const { status = 'all' } = req.query;

    const query = {};
    if (status && status !== 'all') {
      query.status = status;
    }

    const applications = await HostApplication.find(query)
      .populate(
        'applicant',
        'name email avatar role hostStatus identityVerification.status identityVerification.submittedAt identityVerification.verifiedAt identityVerification.rejectionReason'
      )
      .populate('createdListing', 'title images pricePerNight location isActive approvalStatus rejectionReason')
      .sort({ createdAt: -1 })
      .lean();

    const normalized = applications.map((a) => ({
      ...a,
      id: a._id.toString(),
      identityVerification: a.identityVerification || { status: 'none' },
    }));

    res.status(200).json({
      success: true,
      data: {
        applications: normalized,
        total: normalized.length,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Approve a specific host application and activate listing
 * PATCH /api/admin/applications/:id/approve
 */
export const approveHostApplication = async (req, res, next) => {
  try {
    const { id } = req.params;

    const application = await HostApplication.findById(id);
    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Host application not found.',
      });
    }

    const now = new Date();
    application.status = 'approved';
    application.rejectionReason = '';
    application.reviewedBy = req.user._id;
    application.reviewedAt = now;

    // Only mark identity verified when an actual government ID document was uploaded
    const hasUploadedIdDoc = Boolean(application.identityVerification?.documentFile);
    if (hasUploadedIdDoc && application.identityVerification.status !== 'rejected') {
      application.identityVerification.status = 'verified';
      application.identityVerification.verifiedAt = now;
      application.identityVerification.rejectionReason = '';
    }

    // Activate & approve the listing associated with this application
    if (application.createdListing) {
      await Listing.findByIdAndUpdate(application.createdListing, {
        isActive: true,
        approvalStatus: 'approved',
        rejectionReason: '',
        reviewedBy: req.user._id,
        reviewedAt: now,
      });
    }

    await application.save();

    const userUpdate = {
      role: 'host',
      hostStatus: 'approved',
      rejectionReason: '',
    };
    if (hasUploadedIdDoc && application.identityVerification.status === 'verified') {
      userUpdate['identityVerification.status'] = 'verified';
      userUpdate['identityVerification.verifiedAt'] = now;
      userUpdate['identityVerification.rejectionReason'] = '';
    }

    await User.findByIdAndUpdate(application.applicant, { $set: userUpdate });

    res.status(200).json({
      success: true,
      message: 'Host application approved successfully and accommodation listing is now active.',
      data: {
        application: application.toJSON(),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Reject a specific host application with mandatory reason
 * PATCH /api/admin/applications/:id/reject
 */
export const rejectHostApplication = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rejectionReason, rejectIdentity } = req.body;

    if (!rejectionReason || !rejectionReason.trim()) {
      return res.status(400).json({
        success: false,
        message: 'A rejection reason is required to explain the decision to the applicant.',
      });
    }

    const application = await HostApplication.findById(id);
    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Host application not found.',
      });
    }

    const now = new Date();
    const cleanReason = rejectionReason.trim();
    application.status = 'rejected';
    application.rejectionReason = cleanReason;
    application.reviewedBy = req.user._id;
    application.reviewedAt = now;

    if (rejectIdentity === true && application.identityVerification?.documentFile) {
      application.identityVerification.status = 'rejected';
      application.identityVerification.rejectionReason = cleanReason;
    }

    // Deactivate & mark listing rejected if present
    if (application.createdListing) {
      await Listing.findByIdAndUpdate(application.createdListing, {
        isActive: false,
        approvalStatus: 'rejected',
        rejectionReason: cleanReason,
        reviewedBy: req.user._id,
        reviewedAt: now,
      });
    }

    await application.save();

    const userUpdate = {
      hostStatus: 'rejected',
      rejectionReason: cleanReason,
    };
    if (rejectIdentity === true && application.identityVerification?.documentFile) {
      userUpdate['identityVerification.status'] = 'rejected';
      userUpdate['identityVerification.rejectionReason'] = cleanReason;
    }

    await User.findByIdAndUpdate(application.applicant, { $set: userUpdate });

    res.status(200).json({
      success: true,
      message: 'Host application rejected.',
      data: {
        application: application.toJSON(),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Verify or reject a host applicant's identity verification status (Admin only)
 * PATCH /api/admin/hosts/:id/identity
 * PATCH /api/admin/applications/:id/identity
 */
export const updateIdentityVerificationStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, rejectionReason } = req.body;

    if (!['pending', 'verified', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid identity status. Allowed values: 'pending', 'verified', 'rejected'.",
      });
    }

    if (status === 'rejected' && (!rejectionReason || !rejectionReason.trim())) {
      return res.status(400).json({
        success: false,
        message: 'A rejection reason is required when rejecting identity verification.',
      });
    }

    const isAppRoute = req.originalUrl.includes('/applications/');
    let application = null;
    let user = null;

    if (isAppRoute) {
      application = await HostApplication.findById(id);
      if (!application) {
        return res.status(404).json({ success: false, message: 'Host application not found.' });
      }
      user = await User.findById(application.applicant).select('+identityVerification.documentFile');
    } else {
      user = await User.findById(id).select('+identityVerification.documentFile');
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found.' });
      }
      application = await HostApplication.findOne({ applicant: user._id }).sort({ createdAt: -1 });
    }

    const hasDoc = Boolean(
      application?.identityVerification?.documentFile || user?.identityVerification?.documentFile
    );

    if (status === 'verified' && !hasDoc) {
      return res.status(400).json({
        success: false,
        message: 'Cannot verify identity without an uploaded government ID document.',
      });
    }

    const now = new Date();
    const cleanReason = status === 'rejected' ? rejectionReason.trim() : '';

    if (application) {
      application.identityVerification = application.identityVerification || {};
      application.identityVerification.status = status;
      application.identityVerification.rejectionReason = cleanReason;
      if (status === 'verified') {
        application.identityVerification.verifiedAt = now;
      }
      await application.save();
    }

    if (user) {
      user.identityVerification = user.identityVerification || {};
      user.identityVerification.status = status;
      user.identityVerification.rejectionReason = cleanReason;
      if (status === 'verified') {
        user.identityVerification.verifiedAt = now;
      }
      await user.save();
    }

    res.status(200).json({
      success: true,
      message: `Identity verification marked as '${status}'.`,
      data: {
        identityVerificationStatus: status,
        rejectionReason: cleanReason,
        application: application ? application.toJSON() : null,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Serve private identity verification document securely to authenticated admins only
 * GET /api/admin/identity-document/:filename
 */
export const getAdminIdentityDocument = async (req, res, next) => {
  try {
    const { filename } = req.params;
    const safePath = getPrivateIdentityFilePath(filename);

    if (!safePath || !fs.existsSync(safePath)) {
      return res.status(404).json({
        success: false,
        message: 'Identity document file not found.',
      });
    }

    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(safePath);
  } catch (err) {
    next(err);
  }
};

/**
 * List property listings for administrator publication review
 * GET /api/admin/listings
 */
export const getListingsForReview = async (req, res, next) => {
  try {
    const { status = 'all' } = req.query;
    const query = {};
    if (status && status !== 'all') {
      if (status === 'approved') {
        query.approvalStatus = { $in: ['approved', null] };
      } else {
        query.approvalStatus = status;
      }
    }

    const listings = await Listing.find(query)
      .populate('host', 'name email avatar role hostStatus identityVerification.status')
      .sort({ createdAt: -1 })
      .lean();

    const normalized = listings.map((l) => ({
      ...l,
      id: l._id.toString(),
      approvalStatus: l.approvalStatus || 'approved',
    }));

    res.status(200).json({
      success: true,
      data: {
        listings: normalized,
        total: normalized.length,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Approve a listing for public marketplace visibility
 * PATCH /api/admin/listings/:id/approve
 */
export const approveListing = async (req, res, next) => {
  try {
    const { id } = req.params;
    const listing = await Listing.findById(id);

    if (!listing) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }

    listing.approvalStatus = 'approved';
    listing.isActive = true;
    listing.rejectionReason = '';
    listing.reviewedBy = req.user._id;
    listing.reviewedAt = new Date();
    await listing.save();

    await listing.populate('host', 'name email role hostStatus identityVerification.status');

    res.status(200).json({
      success: true,
      message: 'Listing approved and published to public search.',
      data: {
        listing: listing.toJSON(),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Reject a listing with mandatory reason (unpublishes from public search)
 * PATCH /api/admin/listings/:id/reject
 */
export const rejectListing = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rejectionReason } = req.body;

    if (!rejectionReason || !rejectionReason.trim()) {
      return res.status(400).json({
        success: false,
        message: 'A rejection reason is required when rejecting a property listing.',
      });
    }

    const listing = await Listing.findById(id);
    if (!listing) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }

    listing.approvalStatus = 'rejected';
    listing.isActive = false;
    listing.rejectionReason = rejectionReason.trim();
    listing.reviewedBy = req.user._id;
    listing.reviewedAt = new Date();
    await listing.save();

    await listing.populate('host', 'name email role hostStatus identityVerification.status');

    res.status(200).json({
      success: true,
      message: 'Listing rejected and hidden from public search.',
      data: {
        listing: listing.toJSON(),
      },
    });
  } catch (err) {
    next(err);
  }
};

export default {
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
};

