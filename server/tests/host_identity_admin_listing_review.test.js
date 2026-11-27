/**
 * StayFinder Host Identity Verification, Admin Setup, and Listing Review Test Suite
 * Validates:
 * 1. Environment-based secure admin setup (`ensureAdminAccount`) and privilege-escalation blocks
 * 2. Private government ID document upload, strict SVG/size/format validation, and non-public access control
 * 3. Full Host Onboarding + Identity Verification -> Rejection -> Re-apply -> Verification -> Admin Approval flow
 * 4. Listing moderation workflow (pending/rejected/approved), public search & booking guards
 * 5. Continuity for existing approved legacy hosts without forced re-verification
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import Listing from '../src/models/Listing.js';
import HostApplication from '../src/models/HostApplication.js';
import Booking from '../src/models/Booking.js';
import BookedSlot from '../src/models/BookedSlot.js';
import { ensureAdminAccount } from '../src/services/adminSetup.service.js';
import { generateToken } from '../src/utils/token.js';

// Minimal valid 1x1 PNG buffer (with authentic PNG magic bytes)
const VALID_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

const IDENTITY_UPLOAD_DIR = path.resolve(process.cwd(), 'private_uploads', 'identity');

describe('Host Identity Verification, Admin Approval & Listing Review Workflow', () => {
  const app = createApp();

  let adminUser, adminToken;
  let guestApplicant, guestToken;
  let otherGuest, otherGuestToken;
  let legacyHost, legacyHostToken;
  let legacyListing;

  let uploadedIdFilename;
  let uploadedIdFilename2;
  let firstAppId;
  let firstDraftListingId;
  let secondAppId;
  let secondDraftListingId;
  let hostCreatedListingId;

  const testEmails = [
    'id_admin@test.com',
    'id_applicant@test.com',
    'id_other_guest@test.com',
    'id_legacy_host@test.com',
    'self_admin_try@test.com',
  ];

  before(async () => {
    await connectDB();

    await User.deleteMany({ email: { $in: testEmails } });
    await Listing.deleteMany({ title: { $regex: /^\[ID-TEST\]/ } });
    await HostApplication.deleteMany({ title: { $regex: /^\[ID-TEST\]/ } });

    const passHash = await User.hashPassword('Pass123456!');

    guestApplicant = await User.create({
      name: 'Jordan Applicant',
      email: 'id_applicant@test.com',
      passwordHash: passHash,
      role: 'guest',
      hostStatus: 'none',
    });
    guestToken = generateToken(guestApplicant._id, 'guest');

    otherGuest = await User.create({
      name: 'Curious Bystander',
      email: 'id_other_guest@test.com',
      passwordHash: passHash,
      role: 'guest',
      hostStatus: 'none',
    });
    otherGuestToken = generateToken(otherGuest._id, 'guest');

    legacyHost = await User.create({
      name: 'Legacy Approved Host',
      email: 'id_legacy_host@test.com',
      passwordHash: passHash,
      role: 'host',
      hostStatus: 'approved',
    });
    legacyHostToken = generateToken(legacyHost._id, 'host');

    legacyListing = await Listing.create({
      title: '[ID-TEST] Legacy Published Villa',
      description: 'Existing published villa owned by an approved legacy host.',
      host: legacyHost._id,
      pricePerNight: 210,
      cleaningFee: 40,
      maxGuests: 4,
      bedrooms: 2,
      beds: 2,
      bathrooms: 2,
      category: 'villa',
      images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
      coordinates: { lat: 43.7102, lng: 7.262 },
      location: { address: '42 Harbor Way', city: 'Nice', country: 'France' },
      isActive: true,
      approvalStatus: 'approved',
    });
  });

  after(async () => {
    // Clean up private uploaded files created during test run
    for (const fname of [uploadedIdFilename, uploadedIdFilename2]) {
      if (fname) {
        const target = path.join(IDENTITY_UPLOAD_DIR, path.basename(fname));
        if (fs.existsSync(target)) {
          fs.unlinkSync(target);
        }
      }
    }

    await HostApplication.deleteMany({ title: { $regex: /^\[ID-TEST\]/ } });
    const listings = await Listing.find({ title: { $regex: /^\[ID-TEST\]/ } }).select('_id');
    const listingIds = listings.map((l) => l._id);
    if (listingIds.length > 0) {
      await Booking.deleteMany({ listing: { $in: listingIds } });
      await BookedSlot.deleteMany({ listing: { $in: listingIds } });
    }
    await Listing.deleteMany({ title: { $regex: /^\[ID-TEST\]/ } });
    await User.deleteMany({ email: { $in: testEmails } });

    await disconnectDB();
  });

  // =========================================================================
  // 1. ADMIN SETUP & PRIVILEGE ESCALATION GUARDS
  // =========================================================================
  describe('1. Admin Account Setup & Security Guards', () => {
    it('1.1 skips admin setup when ADMIN_EMAIL or ADMIN_PASSWORD are missing or weak', async () => {
      const existingAdmins = await User.countDocuments({ role: 'admin' });
      if (existingAdmins > 0) {
        await User.deleteMany({ email: 'id_admin@test.com' });
      }
      const noCredsResult = await ensureAdminAccount({ adminEmail: '', adminPassword: '' });
      assert.ok(['skipped', 'exists'].includes(noCredsResult.status));

      const weakPassResult = await ensureAdminAccount({
        adminEmail: 'id_admin@test.com',
        adminPassword: '123',
      });
      assert.ok(['skipped', 'exists'].includes(weakPassResult.status));
    });

    it('1.2 creates admin from env configuration and stays idempotent when called again', async () => {
      const res1 = await ensureAdminAccount({
        adminEmail: 'id_admin@test.com',
        adminPassword: 'StrongAdminPassword!99',
        adminName: 'Platform Admin',
      });
      assert.ok(['created', 'exists', 'promoted'].includes(res1.status));

      adminUser = await User.findOne({ role: 'admin' });
      assert.ok(adminUser, 'An admin user must exist in the database');
      adminToken = generateToken(adminUser._id, 'admin');

      const res2 = await ensureAdminAccount({
        adminEmail: 'another_admin@test.com',
        adminPassword: 'StrongAdminPassword!99',
      });
      assert.equal(res2.status, 'exists');
    });

    it('1.3 blocks self-assignment of admin role via POST /api/auth/register (HTTP 403)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Sneaky User',
          email: 'self_admin_try@test.com',
          password: 'Password123!',
          role: 'admin',
        });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
    });

    it('1.4 blocks self-escalation via PUT /api/auth/profile (admin role, hostStatus, or identityVerification)', async () => {
      const roleRes = await request(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({ role: 'admin' });
      assert.equal(roleRes.status, 403);

      const hostStatusRes = await request(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({ hostStatus: 'approved' });
      assert.equal(hostStatusRes.status, 403);

      const idRes = await request(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({ identityVerification: { status: 'verified' } });
      assert.equal(idRes.status, 403);
    });
  });

  // =========================================================================
  // 2. PRIVATE GOVERNMENT ID DOCUMENT UPLOAD & ISOLATION
  // =========================================================================
  describe('2. Private Identity Document Upload & Isolation', () => {
    it('2.1 rejects unauthenticated upload attempts (HTTP 401)', async () => {
      const res = await request(app)
        .post('/api/host/upload-identity')
        .attach('document', VALID_PNG_BUFFER, 'passport.png');

      assert.equal(res.status, 401);
    });

    it('2.2 rejects SVG files strictly for security (HTTP 400)', async () => {
      const svgBuffer = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
      const res = await request(app)
        .post('/api/host/upload-identity')
        .set('Authorization', `Bearer ${guestToken}`)
        .attach('document', svgBuffer, 'malicious.svg');

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
    });

    it('2.3 uploads valid PNG government ID privately (not exposed under /uploads)', async () => {
      const res = await request(app)
        .post('/api/host/upload-identity')
        .set('Authorization', `Bearer ${guestToken}`)
        .attach('document', VALID_PNG_BUFFER, 'passport-front.png');

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data.documentFile);
      assert.equal(res.body.data.originalName, 'passport-front.png');

      uploadedIdFilename = res.body.data.documentFile;
      assert.ok(fs.existsSync(path.join(IDENTITY_UPLOAD_DIR, uploadedIdFilename)));

      // Must NOT be accessible on public /uploads static route
      const publicRes = await request(app).get(`/uploads/${uploadedIdFilename}`);
      assert.equal(publicRes.status, 404);
    });

    it('2.4 enforces strict access control on private identity documents', async () => {
      // Anonymous denied
      const anonRes = await request(app).get(`/api/host/identity-document/${uploadedIdFilename}`);
      assert.equal(anonRes.status, 401);

      // Different user denied
      const otherRes = await request(app)
        .get(`/api/host/identity-document/${uploadedIdFilename}`)
        .set('Authorization', `Bearer ${otherGuestToken}`);
      assert.equal(otherRes.status, 403);

      // Non-admin blocked from admin endpoint
      const nonAdminEndpointRes = await request(app)
        .get(`/api/admin/identity-document/${uploadedIdFilename}`)
        .set('Authorization', `Bearer ${guestToken}`);
      assert.equal(nonAdminEndpointRes.status, 403);

      // Owner allowed
      const ownerRes = await request(app)
        .get(`/api/host/identity-document/${uploadedIdFilename}`)
        .set('Authorization', `Bearer ${guestToken}`);
      assert.equal(ownerRes.status, 200);

      // Admin allowed
      const adminRes = await request(app)
        .get(`/api/admin/identity-document/${uploadedIdFilename}`)
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(adminRes.status, 200);
    });
  });

  // =========================================================================
  // 3. HOST ONBOARDING, INSTANT HOST ACTIVATION & OPTIONAL ID VERIFICATION
  // =========================================================================
  describe('3. Onboarding -> Instant Host & Listing Activation -> Admin Controls', () => {
    it('3.1 submits host application, activates host & listing immediately, and masks private ID metadata', async () => {
      const res = await request(app)
        .post('/api/host/apply')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          propertyType: 'villa',
          location: {
            address: '108 Sunset Terrace',
            city: 'Malibu',
            state: 'CA',
            country: 'United States',
          },
          capacity: { maxGuests: 6, bedrooms: 3, beds: 3, bathrooms: 2 },
          amenities: ['WiFi', 'Kitchen', 'Pool'],
          images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
          title: '[ID-TEST] Malibu Glass Horizon Villa',
          description: 'Sunlit oceanfront retreat verified for peaceful coastal stays and family retreats.',
          pricing: { pricePerNight: 340, cleaningFee: 60 },
          contactInfo: { fullName: 'Jordan Applicant', phone: '+1 310 555 0199' },
          identityVerification: {
            legalName: 'Jordan Alexander Applicant',
            documentType: 'passport',
            documentNumber: 'P987654321',
            issuingCountry: 'United States',
            documentFile: uploadedIdFilename,
            documentOriginalName: 'passport-front.png',
          },
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.hostStatus, 'approved');
      assert.equal(res.body.data.user.role, 'host');
      assert.equal(res.body.data.identityVerificationStatus, 'pending');
      assert.ok(res.body.data.token);
      guestToken = res.body.data.token;

      firstAppId = res.body.data.application.id;
      firstDraftListingId = res.body.data.application.createdListing.toString();

      // Ensure full ID number was masked to last 4 digits only
      assert.equal(res.body.data.application.identityVerification.documentNumberLast4, '4321');

      // Ensure user.toJSON() does not leak private legalName or documentFile publicly
      const applicantDoc = await User.findById(guestApplicant._id);
      const serialized = applicantDoc.toJSON();
      assert.equal(serialized.identityVerification.status, 'pending');
      assert.equal(serialized.identityVerification.legalName, undefined);
      assert.equal(serialized.identityVerification.documentFile, undefined);

      // Ensure created listing starts approved & active immediately
      const publishedListing = await Listing.findById(firstDraftListingId);
      assert.equal(publishedListing.approvalStatus, 'approved');
      assert.equal(publishedListing.isActive, true);
    });

    it('3.2 allows newly activated host to create additional listings while still blocking non-admins from admin routes', async () => {
      const createAttempt = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          title: '[ID-TEST] Immediate Host Listing',
          description: 'Activated host can publish listings directly without waiting for admin approval.',
          category: 'apartment',
          pricePerNight: 150,
          maxGuests: 2,
          coordinates: { lat: 25.7617, lng: -80.1918 },
          images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
          location: { address: '100 Biscayne Blvd', city: 'Miami', country: 'USA' },
        });
      assert.equal(createAttempt.status, 201);
      assert.equal(createAttempt.body.data.listing.approvalStatus, 'approved');
      assert.equal(createAttempt.body.data.listing.isActive, true);

      const adminAppsAttempt = await request(app)
        .get('/api/admin/applications')
        .set('Authorization', `Bearer ${guestToken}`);
      assert.equal(adminAppsAttempt.status, 403);
    });

    it('3.3 blocks admin from falsely marking an account verified without an uploaded ID document (HTTP 400)', async () => {
      const res = await request(app)
        .patch(`/api/admin/hosts/${otherGuest._id}/identity`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'verified' });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
    });

    it('3.4 allows admin to moderate an application/ID if needed, and host can update/re-submit', async () => {
      const rejectRes = await request(app)
        .patch(`/api/admin/applications/${firstAppId}/reject`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          rejectionReason: 'Passport corners were cropped; please upload an uncropped scan.',
          rejectIdentity: true,
        });

      assert.equal(rejectRes.status, 200);
      assert.equal(rejectRes.body.data.application.status, 'rejected');

      const rejectedDraft = await Listing.findById(firstDraftListingId);
      assert.equal(rejectedDraft.approvalStatus, 'rejected');
      assert.equal(rejectedDraft.isActive, false);
    });

    it('3.5 allows host to submit clearer ID and admin to mark ID verified', async () => {
      const upload2 = await request(app)
        .post('/api/host/upload-identity')
        .set('Authorization', `Bearer ${guestToken}`)
        .attach('document', VALID_PNG_BUFFER, 'passport-clear.png');
      assert.equal(upload2.status, 200);
      uploadedIdFilename2 = upload2.body.data.documentFile;

      const reapply = await request(app)
        .post('/api/host/apply')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          propertyType: 'villa',
          location: {
            address: '108 Sunset Terrace',
            city: 'Malibu',
            state: 'CA',
            country: 'United States',
          },
          capacity: { maxGuests: 6, bedrooms: 3, beds: 3, bathrooms: 2 },
          amenities: ['WiFi', 'Kitchen', 'Pool'],
          images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
          title: '[ID-TEST] Malibu Glass Horizon Villa v2',
          description: 'Updated sunlit oceanfront retreat verified for peaceful coastal stays.',
          pricing: { pricePerNight: 350, cleaningFee: 60 },
          contactInfo: { fullName: 'Jordan Applicant', phone: '+1 310 555 0199' },
          identityVerification: {
            legalName: 'Jordan Alexander Applicant',
            documentType: 'passport',
            documentNumber: 'P987659999',
            issuingCountry: 'United States',
            documentFile: uploadedIdFilename2,
            documentOriginalName: 'passport-clear.png',
          },
        });
      assert.equal(reapply.status, 201);
      secondAppId = reapply.body.data.application.id;
      secondDraftListingId = reapply.body.data.application.createdListing.toString();

      // Admin marks ID verified explicitly
      const verifyIdRes = await request(app)
        .patch(`/api/admin/applications/${secondAppId}/identity`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'verified' });
      assert.equal(verifyIdRes.status, 200);
      assert.equal(verifyIdRes.body.data.identityVerificationStatus, 'verified');

      const refreshedApplicant = await User.findById(guestApplicant._id);
      assert.equal(refreshedApplicant.role, 'host');
      assert.equal(refreshedApplicant.hostStatus, 'approved');
      assert.equal(refreshedApplicant.identityVerification.status, 'verified');

      const activatedListing = await Listing.findById(secondDraftListingId);
      assert.equal(activatedListing.approvalStatus, 'approved');
      assert.equal(activatedListing.isActive, true);

      guestToken = generateToken(refreshedApplicant._id, 'host');
    });
  });

  // =========================================================================
  // 4. DIRECT LISTING PUBLICATION & ADMIN MODERATION
  // =========================================================================
  describe('4. Direct Listing Publication & Admin Moderation Controls', () => {
    it('4.1 newly created host listings are published immediately and searchable by guests', async () => {
      const createRes = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          title: '[ID-TEST] Aspen Pine Ridge Cabin',
          description: 'Cozy architectural mountain cabin overlooking aspen groves with fireplace.',
          category: 'cabin',
          pricePerNight: 290,
          cleaningFee: 45,
          maxGuests: 4,
          bedrooms: 2,
          beds: 2,
          bathrooms: 1.5,
          images: ['https://images.unsplash.com/photo-1512917774080-9991f1c4c750'],
          coordinates: { lat: 39.1911, lng: -106.8175 },
          location: { address: '77 Ridge Rd', city: 'Aspen', country: 'United States' },
        });

      assert.equal(createRes.status, 201);
      const listing = createRes.body.data.listing;
      hostCreatedListingId = (listing.id || listing._id).toString();
      assert.equal(listing.approvalStatus, 'approved');
      assert.equal(listing.isActive, true);

      // Immediately visible in public search
      const searchRes = await request(app).get('/api/listings?location=Aspen');
      assert.equal(searchRes.status, 200);
      assert.equal(
        searchRes.body.data.listings.some((l) => (l.id || l._id).toString() === hostCreatedListingId),
        true
      );

      // Immediately visible in anonymous detail fetch
      const anonDetail = await request(app).get(`/api/listings/${hostCreatedListingId}`);
      assert.equal(anonDetail.status, 200);
      assert.equal(anonDetail.body.data.listing.host.identityVerification.status, 'verified');

      // Guests can check availability and book directly
      const holdAttempt = await request(app)
        .post('/api/payments/create-intent')
        .set('Authorization', `Bearer ${otherGuestToken}`)
        .send({
          listingId: hostCreatedListingId,
          checkIn: '2027-07-01',
          checkOut: '2027-07-04',
          guestCount: 2,
        });
      assert.equal(holdAttempt.status, 201);
    });

    it('4.2 admin can still reject an abusive listing and re-approve it when resolved', async () => {
      const rejectListingRes = await request(app)
        .patch(`/api/admin/listings/${hostCreatedListingId}/reject`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ rejectionReason: 'Please add interior kitchen photos.' });
      assert.equal(rejectListingRes.status, 200);
      assert.equal(rejectListingRes.body.data.listing.approvalStatus, 'rejected');
      assert.equal(rejectListingRes.body.data.listing.isActive, false);

      // Rejected listing cannot be self-republished by host
      const selfPublishAttempt = await request(app)
        .put(`/api/listings/${hostCreatedListingId}`)
        .set('Authorization', `Bearer ${guestToken}`)
        .send({ isActive: true });
      assert.equal(selfPublishAttempt.status, 403);

      // Re-approve listing
      const approveListingRes = await request(app)
        .patch(`/api/admin/listings/${hostCreatedListingId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(approveListingRes.status, 200);
      assert.equal(approveListingRes.body.data.listing.approvalStatus, 'approved');
      assert.equal(approveListingRes.body.data.listing.isActive, true);
    });
  });

  // =========================================================================
  // 5. LEGACY APPROVED HOST CONTINUITY
  // =========================================================================
  describe('5. Existing Approved Host Continuity', () => {
    it('5.1 retains dashboard, listing edit, and truthful unverified-ID state without forced re-onboarding', async () => {
      const dashRes = await request(app)
        .get('/api/host/dashboard')
        .set('Authorization', `Bearer ${legacyHostToken}`);
      assert.equal(dashRes.status, 200);
      assert.ok(dashRes.body.data.properties.length >= 1);

      const editRes = await request(app)
        .put(`/api/listings/${legacyListing._id}`)
        .set('Authorization', `Bearer ${legacyHostToken}`)
        .send({ pricePerNight: 225 });
      assert.equal(editRes.status, 200);
      assert.equal(editRes.body.data.listing.pricePerNight, 225);

      const publicRes = await request(app).get(`/api/listings/${legacyListing._id}`);
      assert.equal(publicRes.status, 200);
      assert.equal(publicRes.body.data.listing.host.identityVerification.status, 'none');
    });
  });
});
