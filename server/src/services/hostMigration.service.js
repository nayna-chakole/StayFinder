/**
 * StayFinder Host Status Migration Service
 * Safely migrates any legacy pending host accounts, applications, and listings
 * to approved/active status without affecting unrelated users, bookings, or intentionally unlisted properties.
 */

import mongoose from 'mongoose';
import User from '../models/User.js';
import HostApplication from '../models/HostApplication.js';
import Listing from '../models/Listing.js';

export async function migratePendingHostStatuses() {
  if (!mongoose.connection || mongoose.connection.readyState !== 1) {
    return {
      skipped: true,
      reason: 'Database not connected',
      updatedUsers: 0,
      updatedApplications: 0,
      updatedListings: 0,
    };
  }

  // 1. Promote non-admin users with hostStatus: 'pending' to role: 'host' & hostStatus: 'approved'
  const pendingNonAdminRes = await User.updateMany(
    { hostStatus: 'pending', role: { $ne: 'admin' } },
    { $set: { role: 'host', hostStatus: 'approved', rejectionReason: '' } }
  );

  // Also clear any pending hostStatus on admin users while preserving role: 'admin'
  const pendingAdminRes = await User.updateMany(
    { hostStatus: 'pending', role: 'admin' },
    { $set: { hostStatus: 'approved', rejectionReason: '' } }
  );

  // Normalize any host users whose hostStatus was 'none' or unset
  const unnormalizedHostsRes = await User.updateMany(
    { role: 'host', hostStatus: { $in: ['none', '', null] } },
    { $set: { hostStatus: 'approved' } }
  );

  // 2. Approve any pending HostApplication records
  const appRes = await HostApplication.updateMany(
    { status: 'pending' },
    { $set: { status: 'approved', rejectionReason: '' } }
  );

  // 3. Approve and activate any listings stuck in approvalStatus: 'pending'
  // Intentionally leaves already-approved unlisted (isActive: false) properties untouched.
  const listingRes = await Listing.updateMany(
    { approvalStatus: 'pending' },
    { $set: { approvalStatus: 'approved', isActive: true, rejectionReason: '' } }
  );

  return {
    skipped: false,
    updatedUsers:
      (pendingNonAdminRes.modifiedCount || 0) +
      (pendingAdminRes.modifiedCount || 0) +
      (unnormalizedHostsRes.modifiedCount || 0),
    updatedApplications: appRes.modifiedCount || 0,
    updatedListings: listingRes.modifiedCount || 0,
  };
}

export default {
  migratePendingHostStatuses,
};
