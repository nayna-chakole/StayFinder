/**
 * StayFinder Host Onboarding, Admin Approval & Email OTP Security Tests
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import crypto from 'node:crypto';
import createApp from '../src/app.js';
import User from '../src/models/User.js';
import HostApplication from '../src/models/HostApplication.js';
import Listing from '../src/models/Listing.js';

describe('Stage 9: Host Onboarding, Admin Review & Email OTP Security Suite', () => {
  let mongoServer;
  let app;
  let adminToken;
  let guestToken;
  let guestUserId;
  let legacyHostToken;
  let legacyHostUserId;

  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await mongoose.connect(uri);
    app = createApp();

    // 1. Create Admin
    const adminPass = await User.hashPassword('AdminMaster123!');
    const adminUser = await User.create({
      name: 'System Admin',
      email: 'admin_audit@stayfinder.com',
      passwordHash: adminPass,
      role: 'admin',
    });

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin_audit@stayfinder.com', password: 'AdminMaster123!' });
    adminToken = adminLogin.body.data.token;

    // 2. Create Guest (Applicant)
    const guestPass = await User.hashPassword('TravelerGuest123!');
    const guestUser = await User.create({
      name: 'Jane Traveler',
      email: 'jane_applicant@stayfinder.com',
      passwordHash: guestPass,
      role: 'guest',
      hostStatus: 'none',
    });
    guestUserId = guestUser._id.toString();

    const guestLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'jane_applicant@stayfinder.com', password: 'TravelerGuest123!' });
    guestToken = guestLogin.body.data.token;

    // 3. Create Legacy Host (role='host', missing hostStatus)
    const hostPass = await User.hashPassword('LegacyHost123!');
    const legacyHost = await User.create({
      name: 'Legacy Superhost',
      email: 'legacy_host@stayfinder.com',
      passwordHash: hostPass,
      role: 'host',
      // No hostStatus property set (simulates existing pre-migration host)
    });
    legacyHostUserId = legacyHost._id.toString();

    const hostLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'legacy_host@stayfinder.com', password: 'LegacyHost123!' });
    legacyHostToken = hostLogin.body.data.token;
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  describe('1. Forgot Password – 6-Digit Email OTP Verification', () => {
    let capturedOtp = '';

    it('1.1 generates 6-digit OTP, stores SHA-256 hash and sets 10-minute expiry', async () => {
      const res = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'jane_applicant@stayfinder.com' });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data.expiresIn.includes('10 minutes'));

      // Verify database stored SHA-256 hash, not plaintext OTP
      const userInDb = await User.findOne({ email: 'jane_applicant@stayfinder.com' }).select(
        '+resetPasswordOtpHash +resetPasswordOtpExpire +resetPasswordOtpAttempts'
      );
      assert.ok(userInDb.resetPasswordOtpHash);
      assert.equal(userInDb.resetPasswordOtpHash.length, 64); // SHA-256 hex is 64 chars
      assert.ok(userInDb.resetPasswordOtpExpire > new Date());
      assert.equal(userInDb.resetPasswordOtpAttempts, 0);

      // Captured OTP in test mode for subsequent step verification
      capturedOtp = res.body.data.testOtp;
      assert.ok(capturedOtp);
      assert.match(capturedOtp, /^\d{6}$/);
    });

    it('1.2 enforces 60-second cooldown on consecutive OTP requests', async () => {
      const res = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'jane_applicant@stayfinder.com' });

      assert.equal(res.status, 429);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /Please wait \d+ seconds/);
    });

    it('1.3 rejects incorrect OTP and tracks attempts', async () => {
      const res = await request(app)
        .post('/api/auth/verify-otp')
        .send({
          email: 'jane_applicant@stayfinder.com',
          otp: '000000', // Invalid OTP
        });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.ok(res.body.message.includes('Invalid verification code'));

      const userInDb = await User.findOne({ email: 'jane_applicant@stayfinder.com' }).select(
        '+resetPasswordOtpAttempts'
      );
      assert.equal(userInDb.resetPasswordOtpAttempts, 1);
    });

    it('1.4 invalidates OTP after 5 failed attempts (brute-force defense)', async () => {
      // Simulate attempts reaching 5
      await User.findOneAndUpdate(
        { email: 'jane_applicant@stayfinder.com' },
        { resetPasswordOtpAttempts: 5 }
      );

      const res = await request(app)
        .post('/api/auth/verify-otp')
        .send({
          email: 'jane_applicant@stayfinder.com',
          otp: capturedOtp || '123456',
        });

      assert.equal(res.status, 429);
      assert.equal(res.body.success, false);
      assert.ok(res.body.message.includes('Maximum verification attempts exceeded'));

      // Verify OTP hash is wiped
      const userInDb = await User.findOne({ email: 'jane_applicant@stayfinder.com' }).select(
        '+resetPasswordOtpHash'
      );
      assert.equal(userInDb.resetPasswordOtpHash, undefined);
    });

    it('1.5 successfully verifies valid OTP and resets password', async () => {
      // Reset cooldown and issue fresh OTP
      await User.findOneAndUpdate(
        { email: 'jane_applicant@stayfinder.com' },
        { resetPasswordOtpLastSent: new Date(Date.now() - 70 * 1000) }
      );

      const reqRes = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'jane_applicant@stayfinder.com' });

      const freshOtp = reqRes.body.data.testOtp;

      // Verify OTP
      const verifyRes = await request(app)
        .post('/api/auth/verify-otp')
        .send({
          email: 'jane_applicant@stayfinder.com',
          otp: freshOtp,
        });

      assert.equal(verifyRes.status, 200);
      assert.equal(verifyRes.body.success, true);
      assert.ok(verifyRes.body.data.resetToken);
      const verifiedToken = verifyRes.body.data.resetToken;

      // Set new password
      const resetRes = await request(app)
        .post('/api/auth/reset-password')
        .send({
          resetToken: verifiedToken,
          newPassword: 'BrandNewStrongPass999!',
        });

      assert.equal(resetRes.status, 200);
      assert.equal(resetRes.body.success, true);

      // Verify login works with new password
      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'jane_applicant@stayfinder.com',
          password: 'BrandNewStrongPass999!',
        });

      assert.equal(loginRes.status, 200);
      guestToken = loginRes.body.data.token;
    });
  });

  describe('2. 12-Step Airbnb-Style Host Onboarding (Immediate Host Activation)', () => {
    it('2.1 rejects host application containing SVG image URL', async () => {
      const res = await request(app)
        .post('/api/host/apply')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          propertyType: 'apartment',
          location: {
            address: '100 Ocean Drive',
            city: 'Miami',
            country: 'USA',
          },
          images: ['https://example.com/exploit.svg'],
          title: 'Malicious SVG Apartment',
          description: 'A cozy spot that contains SVG exploit image.',
          contactInfo: { phone: '+1234567890' },
          pricing: { pricePerNight: 150 },
        });

      assert.equal(res.status, 400);
      assert.ok(res.body.message.includes('SVG and unsafe formats are rejected'));
    });

    it('2.2 completes 12-step onboarding, grants host role immediately, and publishes active listing', async () => {
      const res = await request(app)
        .post('/api/host/apply')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          propertyType: 'apartment',
          location: {
            address: '742 Evergreen Terrace',
            city: 'Springfield',
            state: 'Oregon',
            country: 'USA',
            zipCode: '97477',
            coordinates: { lat: 44.0462, lng: -123.022 },
          },
          capacity: {
            maxGuests: 4,
            bedrooms: 2,
            beds: 2,
            bathrooms: 2,
          },
          amenities: ['WiFi', 'Kitchen', 'Free Parking', 'Pool'],
          images: [
            'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80',
          ],
          title: 'Sunny Lakeside Suite with Balcony',
          description: 'Experience tranquil lakeside living in this thoughtfully furnished two-bedroom suite.',
          houseRules: {
            checkInTime: '15:00',
            checkOutTime: '11:00',
            petsAllowed: true,
          },
          cancellationPolicy: 'flexible',
          pricing: {
            pricePerNight: 135,
            cleaningFee: 35,
          },
          contactInfo: {
            fullName: 'Jane Traveler',
            phone: '+1 (555) 234-5678',
            email: 'jane_applicant@stayfinder.com',
            preferredContact: 'phone',
            hostStory: 'Passionate traveler welcoming guests to Springfield.',
          },
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.hostStatus, 'approved');
      assert.equal(res.body.data.user.role, 'host');
      assert.ok(res.body.data.token);
      guestToken = res.body.data.token;

      // Verify listing was created immediately in active & approved status
      const published = await Listing.findById(res.body.data.application.createdListing);
      assert.ok(published);
      assert.equal(published.isActive, true);
      assert.equal(published.approvalStatus, 'approved');
      assert.equal(published.title, 'Sunny Lakeside Suite with Balcony');
    });

    it('2.3 allows newly activated host to submit additional properties or create listings directly', async () => {
      const res = await request(app)
        .post('/api/host/apply')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          propertyType: 'villa',
          location: { address: '200 Lake St', city: 'Eugene', country: 'USA' },
          images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80'],
          title: 'Second Lakeside Villa',
          description: 'Another property added by the activated host without admin approval.',
          contactInfo: { phone: '+1234567890' },
          pricing: { pricePerNight: 200 },
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.data.hostStatus, 'approved');
    });

    it('2.4 reports approved host status via /api/host/my-application', async () => {
      const res = await request(app)
        .get('/api/host/my-application')
        .set('Authorization', `Bearer ${guestToken}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.data.hostStatus, 'approved');
      assert.equal(res.body.data.userRole, 'host');
      assert.equal(res.body.data.application.title, 'Second Lakeside Villa');
    });
  });

  describe('3. Legacy Host Protection & Immediate Dashboard / Listing Access', () => {
    it('3.1 ensures existing hosts with role=host remain authorized and are NOT marked pending', async () => {
      const res = await request(app)
        .get('/api/host/dashboard')
        .set('Authorization', `Bearer ${legacyHostToken}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);

      const hostUser = await User.findById(legacyHostUserId);
      assert.equal(hostUser.role, 'host');
      assert.notEqual(hostUser.hostStatus, 'pending');
    });

    it('3.2 allows newly activated host to immediately access dashboard and publish listings via POST /api/listings', async () => {
      const dashRes = await request(app)
        .get('/api/host/dashboard')
        .set('Authorization', `Bearer ${guestToken}`);
      assert.equal(dashRes.status, 200);

      const res = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          title: 'Direct Host Listing',
          description: 'Published immediately after completing Become a Host onboarding.',
          pricePerNight: 100,
          category: 'apartment',
          location: { address: '123 Lake St', city: 'Springfield', country: 'USA' },
          coordinates: { lat: 44, lng: -123 },
          images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80'],
          maxGuests: 2,
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.data.listing.approvalStatus, 'approved');
      assert.equal(res.body.data.listing.isActive, true);
    });
  });

  describe('4. Admin Role Enforcement & Moderation Controls Preserved', () => {
    it('4.1 enforces admin role for reviewing applications at /api/admin/applications', async () => {
      const nonAdminRes = await request(app)
        .get('/api/admin/applications')
        .set('Authorization', `Bearer ${guestToken}`);
      assert.equal(nonAdminRes.status, 403);

      const adminRes = await request(app)
        .get('/api/admin/applications')
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(adminRes.status, 200);
      assert.ok(Array.isArray(adminRes.body.data.applications));
    });

    it('4.2 requires a rejection reason when admin moderates an application', async () => {
      const appDoc = await HostApplication.findOne({ applicant: guestUserId });
      assert.ok(appDoc);

      const res = await request(app)
        .patch(`/api/admin/applications/${appDoc._id}/reject`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});

      assert.equal(res.status, 400);
      assert.ok(res.body.message.includes('rejection reason is required'));
    });

    it('4.3 allows admin moderation actions (reject & approve) on applications when needed', async () => {
      const appDoc = await HostApplication.findOne({ applicant: guestUserId });

      const rejectRes = await request(app)
        .patch(`/api/admin/applications/${appDoc._id}/reject`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ rejectionReason: 'Property photos require better daylight and interior room views.' });

      assert.equal(rejectRes.status, 200);
      assert.equal(rejectRes.body.data.application.status, 'rejected');

      const approveRes = await request(app)
        .patch(`/api/admin/applications/${appDoc._id}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);

      assert.equal(approveRes.status, 200);
      assert.equal(approveRes.body.data.application.status, 'approved');

      const approvedUser = await User.findById(guestUserId);
      assert.equal(approvedUser.role, 'host');
      assert.equal(approvedUser.hostStatus, 'approved');
      assert.equal(approvedUser.rejectionReason, '');

      const listing = await Listing.findById(appDoc.createdListing);
      assert.equal(listing.isActive, true);
    });
  });
});
