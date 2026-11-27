/**
 * StayFinder Stage 6 Test Suite: Authentication, Profiles, Wishlist, & Role Isolation
 * Tests:
 * 1. User registration, password validation, duplicate email guards, and role assignment
 * 2. Login verification, password checking, and session cookie issuance
 * 3. Logout cookie clearance
 * 4. Forgot password token generation and expiration
 * 5. Password reset flow with valid/expired token and password re-hashing
 * 6. User profile updates (name, bio, avatar, and password change with current password check)
 * 7. Role upgrade from guest to host
 * 8. Wishlist MongoDB persistence, idempotency ($addToSet), retrieval, and deletion ($pull)
 * 9. Cross-user isolation (wishlists and bookings are strictly private)
 * 10. Role-based endpoint guards (guests blocked from host endpoints with 403)
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import Listing from '../src/models/Listing.js';
import Booking from '../src/models/Booking.js';
import { generateToken } from '../src/utils/token.js';

describe('Stage 6: Authentication, User Profiles, Wishlist & Role Security Suite', () => {
  const app = createApp();

  let userA, tokenA;
  let userB, tokenB;
  let hostUser, hostToken;
  let testListing1, testListing2;
  let bookingForUserB;

  before(async () => {
    await connectDB();

    // Clean up any test records
    await User.deleteMany({
      email: {
        $in: [
          'stage6_usera@test.com',
          'stage6_userb@test.com',
          'stage6_host@test.com',
          'stage6_reg@test.com',
          'stage6_reset@test.com',
        ],
      },
    });
    await Listing.deleteMany({ title: { $regex: /^\[STAGE6-TEST\]/ } });

    // Seed test users
    const passHash = await User.hashPassword('Pass123456!');

    userA = await User.create({
      name: 'Stage6 User A',
      email: 'stage6_usera@test.com',
      passwordHash: passHash,
      role: 'guest',
      bio: 'Travel enthusiast exploring mountain chalets',
    });
    tokenA = generateToken(userA._id, 'guest');

    userB = await User.create({
      name: 'Stage6 User B',
      email: 'stage6_userb@test.com',
      passwordHash: passHash,
      role: 'guest',
      bio: 'Coastal explorer looking for quiet villas',
    });
    tokenB = generateToken(userB._id, 'guest');

    hostUser = await User.create({
      name: 'Stage6 Host',
      email: 'stage6_host@test.com',
      passwordHash: passHash,
      role: 'host',
      bio: 'Experienced superhost welcoming travelers',
    });
    hostToken = generateToken(hostUser._id, 'host');

    // Seed test listings
    testListing1 = await Listing.create({
      title: '[STAGE6-TEST] Alpine Pine Ridge Lodge',
      description: 'Cozy timber chalet in the alpine heights with fireplace and panoramic peaks.',
      host: hostUser._id,
      pricePerNight: 280,
      cleaningFee: 50,
      maxGuests: 4,
      capacity: 4,
      bedrooms: 2,
      beds: 2,
      bathrooms: 2,
      category: 'cabin',
      images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
      amenities: ['Wifi', 'Fireplace', 'Mountain view'],
      coordinates: { lat: 46.5, lng: 8.0 },
      location: {
        address: 'Alpine Road 12',
        city: 'Zermatt',
        state: 'Valais',
        country: 'Switzerland',
      },
    });

    testListing2 = await Listing.create({
      title: '[STAGE6-TEST] Seaside Sunset Sanctuary',
      description: 'Modern waterfront retreat with ocean deck and infinity plunge pool.',
      host: hostUser._id,
      pricePerNight: 350,
      cleaningFee: 60,
      maxGuests: 6,
      capacity: 6,
      bedrooms: 3,
      beds: 3,
      bathrooms: 3,
      category: 'beachfront',
      images: ['https://images.unsplash.com/photo-1512917774080-9991f1c4c750'],
      amenities: ['Pool', 'Wifi', 'Beach access'],
      coordinates: { lat: 15.4, lng: 73.8 },
      location: {
        address: 'Cliffside Trail 4',
        city: 'Goa',
        state: 'Goa',
        country: 'India',
      },
    });

    // Create a private booking for User B
    bookingForUserB = await Booking.create({
      listing: testListing1._id,
      guest: userB._id,
      checkIn: new Date('2027-08-01'),
      checkOut: new Date('2027-08-05'),
      guestCount: 2,
      nightlyPrice: 280,
      nights: 4,
      cleaningFee: 50,
      serviceFee: 156,
      totalPrice: 1326,
      status: 'confirmed',
    });
  });

  after(async () => {
    await User.deleteMany({
      email: {
        $in: [
          'stage6_usera@test.com',
          'stage6_userb@test.com',
          'stage6_host@test.com',
          'stage6_reg@test.com',
          'stage6_reset@test.com',
        ],
      },
    });
    if (testListing1) {
      await Booking.deleteMany({ listing: { $in: [testListing1._id, testListing2?._id] } });
      await Listing.deleteMany({ _id: { $in: [testListing1._id, testListing2?._id] } });
    }
    await disconnectDB();
  });

  // ==========================================
  // MODULE 1: REGISTRATION & LOGIN
  // ==========================================
  describe('1. Registration, Login, Logout & Password Validation', () => {
    it('1.1 registers a new traveler successfully with hashed password and clean JSON response', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'New Traveler',
          email: 'stage6_reg@test.com',
          password: 'SecurePassword123!',
          role: 'guest',
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data.user);
      assert.equal(res.body.data.user.email, 'stage6_reg@test.com');
      assert.equal(res.body.data.user.role, 'guest');
      // Verify sensitive passwordHash is never returned
      assert.equal(res.body.data.user.passwordHash, undefined);
      assert.ok(res.body.data.token, 'Token must be returned');

      // Verify cookie
      const cookies = res.headers['set-cookie'];
      assert.ok(cookies && cookies.some((c) => c.includes('stayfinder_token')));
    });

    it('1.2 rejects duplicate email registration with HTTP 400', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Duplicate Traveler',
          email: 'stage6_reg@test.com',
          password: 'SecurePassword123!',
          role: 'guest',
        });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.ok(res.body.message.includes('already registered'));
    });

    it('1.3 rejects passwords shorter than 6 characters', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Short Pass',
          email: 'shortpass@test.com',
          password: '123',
          role: 'guest',
        });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
    });

    it('1.4 logs in successfully with valid email and password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'stage6_usera@test.com',
          password: 'Pass123456!',
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.user.email, 'stage6_usera@test.com');
      assert.equal(res.body.data.user.passwordHash, undefined);
      assert.ok(res.body.data.token);
    });

    it('1.5 rejects invalid password with HTTP 401', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'stage6_usera@test.com',
          password: 'WrongPassword!',
        });

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.ok(res.body.message.includes('Invalid email or password'));
    });

    it('1.6 logs out and clears authentication cookie', async () => {
      const res = await request(app).post('/api/auth/logout');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      const cookies = res.headers['set-cookie'];
      assert.ok(
        cookies && cookies.some((c) => c.includes('stayfinder_token=;') || c.includes('Expires='))
      );
    });
  });

  // ==========================================
  // MODULE 2: FORGOT & RESET PASSWORD FLOW
  // ==========================================
  describe('2. Forgot Password & Password Reset Flow', () => {
    let resetToken;

    before(async () => {
      const passHash = await User.hashPassword('OldPass123!');
      await User.create({
        name: 'Reset Candidate',
        email: 'stage6_reset@test.com',
        passwordHash: passHash,
        role: 'guest',
      });
    });

    it('2.1 generates a secure reset token for registered email', async () => {
      const res = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'stage6_reset@test.com' });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data.resetToken);
      resetToken = res.body.data.resetToken;

      // Verify token and expiration exist in database
      const userInDb = await User.findOne({ email: 'stage6_reset@test.com' }).select(
        '+resetPasswordToken +resetPasswordExpire'
      );
      assert.equal(userInDb.resetPasswordToken, resetToken);
      assert.ok(userInDb.resetPasswordExpire > new Date());
    });

    it('2.2 returns 404 when requested email does not exist', async () => {
      const res = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'nonexistent_user_999@test.com' });

      assert.equal(res.status, 404);
      assert.equal(res.body.success, false);
    });

    it('2.3 rejects reset attempt with invalid or expired token', async () => {
      const res = await request(app)
        .post('/api/auth/reset-password')
        .send({
          resetToken: 'invalid_token_99999',
          newPassword: 'BrandNewPass123!',
        });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.ok(res.body.message.includes('Invalid or expired'));
    });

    it('2.4 resets password successfully with valid resetToken and signs user in', async () => {
      const res = await request(app)
        .post('/api/auth/reset-password')
        .send({
          resetToken,
          newPassword: 'BrandNewPass123!',
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data.token);

      // Verify token was cleared from database
      const userInDb = await User.findOne({ email: 'stage6_reset@test.com' }).select(
        '+resetPasswordToken +resetPasswordExpire'
      );
      assert.equal(userInDb.resetPasswordToken, undefined);

      // Verify new password works for login
      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'stage6_reset@test.com',
          password: 'BrandNewPass123!',
        });
      assert.equal(loginRes.status, 200);
      assert.equal(loginRes.body.success, true);
    });
  });

  // ==========================================
  // MODULE 3: USER PROFILE & SETTINGS
  // ==========================================
  describe('3. User Profile Management', () => {
    it('3.1 retrieves authenticated user profile via GET /api/auth/me', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${tokenA}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.user.email, 'stage6_usera@test.com');
      assert.equal(res.body.data.user.name, 'Stage6 User A');
      assert.equal(res.body.data.user.passwordHash, undefined);
    });

    it('3.2 updates personal details (name, bio, avatar) via PUT /api/auth/profile', async () => {
      const res = await request(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          name: 'Stage6 User A Updated',
          bio: 'Updated traveler bio living in Kyoto',
          avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb',
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.user.name, 'Stage6 User A Updated');
      assert.equal(res.body.data.user.bio, 'Updated traveler bio living in Kyoto');
      assert.equal(
        res.body.data.user.avatar,
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb'
      );
    });

    it('3.3 updates password when valid currentPassword is provided', async () => {
      const res = await request(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          currentPassword: 'Pass123456!',
          newPassword: 'MyNewSecretPassword789!',
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);

      // Verify old password no longer works
      const oldLogin = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'stage6_usera@test.com',
          password: 'Pass123456!',
        });
      assert.equal(oldLogin.status, 401);

      // Verify new password works
      const newLogin = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'stage6_usera@test.com',
          password: 'MyNewSecretPassword789!',
        });
      assert.equal(newLogin.status, 200);
    });

    it('3.4 rejects password change when currentPassword is wrong', async () => {
      const res = await request(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          currentPassword: 'CompletelyWrongPassword!',
          newPassword: 'SomeOtherNewPassword!',
        });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.ok(res.body.message.includes('Current password does not match'));
    });

    it('3.5 allows guest user to upgrade role to host', async () => {
      const res = await request(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ role: 'host' });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.user.role, 'host');
    });
  });

  // ==========================================
  // MODULE 4: WISHLIST PERSISTENCE & CROSS-USER ISOLATION
  // ==========================================
  describe('4. Wishlist Persistence & Isolation', () => {
    it('4.1 adds a property to User B wishlist with real database persistence', async () => {
      const res = await request(app)
        .post(`/api/wishlist/${testListing1._id}`)
        .set('Authorization', `Bearer ${tokenB}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);

      // Verify in MongoDB
      const userDoc = await User.findById(userB._id);
      assert.ok(
        userDoc.wishlist.some((id) => id.toString() === testListing1._id.toString()),
        'Listing must be in wishlist array'
      );
    });

    it('4.2 adding same property again is idempotent ($addToSet) without duplicates', async () => {
      const res = await request(app)
        .post(`/api/wishlist/${testListing1._id}`)
        .set('Authorization', `Bearer ${tokenB}`);

      assert.equal(res.status, 200);

      const userDoc = await User.findById(userB._id);
      const matches = userDoc.wishlist.filter(
        (id) => id.toString() === testListing1._id.toString()
      );
      assert.equal(matches.length, 1, 'Wishlist must never have duplicate IDs');
    });

    it('4.3 adds second property to User B wishlist', async () => {
      const res = await request(app)
        .post(`/api/wishlist/${testListing2._id}`)
        .set('Authorization', `Bearer ${tokenB}`);

      assert.equal(res.status, 200);
    });

    it('4.4 retrieves populated wishlist for User B', async () => {
      const res = await request(app)
        .get('/api/wishlist')
        .set('Authorization', `Bearer ${tokenB}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.total, 2);
      const titles = res.body.data.wishlist.map((l) => l.title);
      assert.ok(titles.some((t) => t.includes('Alpine Pine Ridge Lodge')));
      assert.ok(titles.some((t) => t.includes('Seaside Sunset Sanctuary')));
    });

    it('4.5 verifies cross-user isolation: User A has an empty wishlist (cannot see User B stays)', async () => {
      const res = await request(app)
        .get('/api/wishlist')
        .set('Authorization', `Bearer ${tokenA}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.total, 0, 'User A wishlist must be empty');
    });

    it('4.6 removes property from User B wishlist ($pull)', async () => {
      const res = await request(app)
        .delete(`/api/wishlist/${testListing1._id}`)
        .set('Authorization', `Bearer ${tokenB}`);

      assert.equal(res.status, 200);

      const getRes = await request(app)
        .get('/api/wishlist')
        .set('Authorization', `Bearer ${tokenB}`);
      assert.equal(getRes.body.data.total, 1);
      assert.ok(
        !getRes.body.data.wishlist.some(
          (l) => (l._id || l.id).toString() === testListing1._id.toString()
        )
      );
    });
  });

  // ==========================================
  // MODULE 5: ROLE RESTRICTIONS & CROSS-USER BOOKINGS
  // ==========================================
  describe('5. Role Restrictions & Cross-User Security', () => {
    it('5.1 rejects unauthenticated request to /api/wishlist with 401', async () => {
      const res = await request(app).get('/api/wishlist');
      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
    });

    it('5.2 rejects unauthenticated request to /api/host/dashboard with 401', async () => {
      const res = await request(app).get('/api/host/dashboard');
      assert.equal(res.status, 401);
    });

    it('5.3 rejects guest user access to /api/host/dashboard with HTTP 403 Forbidden', async () => {
      const res = await request(app)
        .get('/api/host/dashboard')
        .set('Authorization', `Bearer ${tokenB}`);

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.ok(res.body.message.includes('Forbidden'));
    });

    it('5.4 allows host user access to /api/host/dashboard with HTTP 200', async () => {
      const res = await request(app)
        .get('/api/host/dashboard')
        .set('Authorization', `Bearer ${hostToken}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
    });

    it('5.5 prevents User A from accessing User B private booking receipt (HTTP 403 Forbidden)', async () => {
      const res = await request(app)
        .get(`/api/bookings/${bookingForUserB._id}`)
        .set('Authorization', `Bearer ${tokenA}`);

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.ok(res.body.message.includes('Forbidden'));
    });

    it('5.6 allows booking owner (User B) to access their booking receipt (HTTP 200)', async () => {
      const res = await request(app)
        .get(`/api/bookings/${bookingForUserB._id}`)
        .set('Authorization', `Bearer ${tokenB}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      const returnedBookingId = (res.body.data.booking.id || res.body.data.booking._id).toString();
      assert.equal(returnedBookingId, bookingForUserB._id.toString());
    });
  });
});
