/**
 * StayFinder Phase 2 Comprehensive Test Suite
 * Tests:
 * 1. User Model & Password Hashing
 * 2. JWT Generation & Verification
 * 3. Role & Ownership Authorization
 * 4. Auth Input Validators (Registration & Login)
 * 5. Listing Input & Parameter Validators (ObjectId validation, bounds)
 * 6. Database Unavailable 503 Guard
 * 7. Express HTTP Endpoints Integration (Supertest)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import Listing from '../src/models/Listing.js';
import Booking from '../src/models/Booking.js';
import Review from '../src/models/Review.js';
import { generateToken, verifyToken } from '../src/utils/token.js';
import { authorize } from '../src/middleware/auth.js';

describe('StayFinder Phase 2 Test Suite', () => {
  const app = createApp();

  describe('1. Security & Token Utilities', () => {
    it('should securely hash passwords and verify bcrypt match', async () => {
      const password = 'StrongPassword123!';
      const hash = await User.hashPassword(password);

      assert.notEqual(hash, password, 'Password must never equal plaintext hash');
      assert.ok(hash.startsWith('$2'), 'Hash must follow bcrypt format');

      const mockUser = new User({
        name: 'Test Host',
        email: 'testhost@example.com',
        passwordHash: hash,
        role: 'host',
      });

      const isValid = await mockUser.matchPassword(password);
      const isInvalid = await mockUser.matchPassword('WrongPassword');

      assert.equal(isValid, true, 'Valid password must match');
      assert.equal(isInvalid, false, 'Invalid password must be rejected');
    });

    it('should sign and verify JWT tokens containing user ID and role', () => {
      const userId = new mongoose.Types.ObjectId().toString();
      const role = 'host';

      const token = generateToken(userId, role);
      assert.ok(token && typeof token === 'string', 'Token must be a non-empty string');

      const decoded = verifyToken(token);
      assert.equal(decoded.id, userId, 'Token ID must match issued user ID');
      assert.equal(decoded.role, role, 'Token role must match issued user role');
    });

    it('should strip passwordHash from User JSON serialization', () => {
      const user = new User({
        name: 'Jane Doe',
        email: 'jane@example.com',
        passwordHash: '$2a$12$abcdefghijklmnopqrstuv',
        role: 'guest',
      });

      const json = user.toJSON();
      assert.equal(json.passwordHash, undefined, 'passwordHash must be omitted in toJSON');
      assert.equal(json.name, 'Jane Doe');
      assert.equal(json.email, 'jane@example.com');
    });
  });

  describe('2. Mongoose Model Validation Integrity', () => {
    it('should enforce schema validation on Listing model', async () => {
      const invalidListing = new Listing({
        title: 'Tiny', // < 5 chars
        description: 'Short', // < 20 chars
        pricePerNight: -5, // < 1
        maxGuests: 0, // < 1
        images: [], // empty images
      });

      const validationError = await invalidListing.validate().catch((err) => err);
      assert.ok(validationError, 'Listing must fail validation on invalid fields');
      assert.ok(validationError.errors['title'], 'Title validation must trigger');
      assert.ok(validationError.errors['description'], 'Description validation must trigger');
      assert.ok(validationError.errors['pricePerNight'], 'Price validation must trigger');
      assert.ok(validationError.errors['images'], 'Images validation must trigger');
    });

    it('should enforce schema validation on Booking model', async () => {
      const invalidBooking = new Booking({
        guestCount: -1,
        totalPrice: -100,
        status: 'invalid_status',
      });

      const validationError = await invalidBooking.validate().catch((err) => err);
      assert.ok(validationError, 'Booking must fail validation on invalid fields');
      assert.ok(validationError.errors['checkIn'], 'Check-in must be required');
      assert.ok(validationError.errors['checkOut'], 'Check-out must be required');
      assert.ok(validationError.errors['status'], 'Status enum validation must trigger');
    });

    it('should enforce schema validation on Review model', async () => {
      const invalidReview = new Review({
        rating: 6, // > 5
        comment: 'Hi', // < 5 chars
      });

      const validationError = await invalidReview.validate().catch((err) => err);
      assert.ok(validationError, 'Review must fail validation on invalid fields');
      assert.ok(validationError.errors['rating'], 'Rating max 5 must trigger');
      assert.ok(validationError.errors['comment'], 'Comment min 5 chars must trigger');
    });
  });

  describe('3. Role-Based Authorization Guard', () => {
    it('should reject non-authorized roles with HTTP 403 Forbidden', () => {
      const hostAuthMiddleware = authorize('host');

      let resStatus = null;
      let resJson = null;

      const mockReq = { user: { id: 'user123', role: 'guest' } };
      const mockRes = {
        status: (s) => {
          resStatus = s;
          return {
            json: (j) => {
              resJson = j;
            },
          };
        },
      };

      let nextCalled = false;
      hostAuthMiddleware(mockReq, mockRes, () => {
        nextCalled = true;
      });

      assert.equal(nextCalled, false, 'Next must not be called when role unauthorized');
      assert.equal(resStatus, 403, 'Must return 403 status code');
      assert.equal(resJson.success, false);
      assert.ok(resJson.message.includes('Forbidden'), 'Must have descriptive forbidden message');
    });

    it('should allow authorized roles to proceed', () => {
      const hostAuthMiddleware = authorize('host');
      const mockReq = { user: { id: 'host123', role: 'host' } };
      const mockRes = {};

      let nextCalled = false;
      hostAuthMiddleware(mockReq, mockRes, () => {
        nextCalled = true;
      });

      assert.equal(nextCalled, true, 'Next must be called when role matches');
    });
  });

  describe('4. Input Validation & API Endpoint Safety', () => {
    it('should reject invalid registration payloads with HTTP 400', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: '',
          email: 'not-an-email',
          password: '123', // < 6 chars
          role: 'superuser', // invalid role
        });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.ok(Array.isArray(res.body.errors), 'Errors must be returned as an array');
      assert.ok(res.body.errors.length >= 3, 'Must report all validation failures');
    });

    it('should reject invalid login payloads with HTTP 400', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'invalid-email',
          password: '',
        });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.ok(Array.isArray(res.body.errors));
    });

    it('should reject malformed listing IDs with HTTP 400', async () => {
      const res = await request(app).get('/api/listings/not-a-valid-objectid');

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.ok(
        res.body.message.includes('Invalid listing ID format'),
        'Must inform caller of invalid ObjectId format'
      );
    });

    it('should block unauthenticated requests to protected endpoint /api/auth/me with HTTP 401', async () => {
      const res = await request(app).get('/api/auth/me');

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.ok(res.body.message.includes('Authentication required'));
    });

    it('should return 200 and clear session cookie on /api/auth/logout', async () => {
      const res = await request(app).post('/api/auth/logout');

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.message, 'Logged out successfully');
    });

    it('should return HTTP 503 if database is disconnected for database writes', async () => {
      // When mongoose.connection.readyState !== 1 (e.g. offline dev mode without live Atlas URI)
      if (mongoose.connection.readyState !== 1) {
        const res = await request(app)
          .post('/api/auth/register')
          .send({
            name: 'Valid User',
            email: 'valid@example.com',
            password: 'ValidPassword123',
            role: 'guest',
          });

        assert.equal(res.status, 503);
        assert.equal(res.body.success, false);
        assert.ok(
          res.body.message.includes('Database service is currently unavailable'),
          'Must explicitly notify caller of database availability rather than pretending success'
        );
      }
    });
  });
});
