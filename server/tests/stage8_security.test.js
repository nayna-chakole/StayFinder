/**
 * Stage 8: Final Security & Production Readiness Audit Test Suite
 * Rigorously verifies:
 * 1. Production Environment Configuration & Missing-Variable Safeguards
 * 2. Cross-Origin Resource Sharing (CORS) Isolation & Policy Enforcement
 * 3. Input Validation & Image URL Sanitization (Anti-XSS)
 * 4. Stripe Webhook Cryptographic Validation & Duplicate Event Idempotency
 * 5. Authorization Scoping, IDOR Immunity & Cross-Tenant Isolation
 * 6. Health & Error Handling Information Leak Prevention
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp, isOriginAllowed } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { validateProductionConfig, config } from '../src/config/env.js';
import User from '../src/models/User.js';
import Listing from '../src/models/Listing.js';
import Booking from '../src/models/Booking.js';
import Payment from '../src/models/Payment.js';
import WebhookEvent from '../src/models/WebhookEvent.js';
import BookedSlot from '../src/models/BookedSlot.js';
import { MongoRateLimitStore } from '../src/middleware/rateLimiter.js';
import { generateToken } from '../src/utils/token.js';
import stripeService, { createTestWebhookSignature } from '../src/services/stripe.service.js';

describe('Stage 8: Security & Production Readiness Audit', () => {
  const app = createApp();

  let victimGuest, victimGuestToken;
  let attackerGuest, attackerGuestToken;
  let hostAlpha, hostAlphaToken;
  let hostBeta, hostBetaToken;
  let listingAlpha;
  let victimBooking;

  before(async () => {
    await connectDB();

    const passHash = await User.hashPassword('SecurityAuditPass123!');

    // 1. Create test users
    victimGuest = await User.create({
      name: 'Victim Traveler',
      email: 'victim.traveler@securityaudit.com',
      passwordHash: passHash,
      role: 'guest',
    });
    victimGuestToken = generateToken(victimGuest._id, 'guest');

    attackerGuest = await User.create({
      name: 'Attacker Traveler',
      email: 'attacker.traveler@securityaudit.com',
      passwordHash: passHash,
      role: 'guest',
    });
    attackerGuestToken = generateToken(attackerGuest._id, 'guest');

    hostAlpha = await User.create({
      name: 'Host Alpha Security',
      email: 'host.alpha@securityaudit.com',
      passwordHash: passHash,
      role: 'host',
    });
    hostAlphaToken = generateToken(hostAlpha._id, 'host');

    hostBeta = await User.create({
      name: 'Host Beta Security',
      email: 'host.beta@securityaudit.com',
      passwordHash: passHash,
      role: 'host',
    });
    hostBetaToken = generateToken(hostBeta._id, 'host');

    // 2. Create listing owned by Host Alpha
    listingAlpha = await Listing.create({
      title: 'Security Audited Penthouse',
      description: 'Ultra-secure penthouse residence with verified access credentials.',
      category: 'mansion',
      location: {
        address: '1 Secure Vault Way',
        city: 'Zurich',
        country: 'Switzerland',
      },
      coordinates: { lat: 47.3769, lng: 8.5417 },
      pricePerNight: 500,
      cleaningFee: 100,
      images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
      maxGuests: 4,
      bedrooms: 2,
      beds: 2,
      bathrooms: 2,
      host: hostAlpha._id,
    });

    // 3. Create confirmed booking for Victim Traveler
    victimBooking = await Booking.create({
      listing: listingAlpha._id,
      guest: victimGuest._id,
      checkIn: new Date('2028-06-01'),
      checkOut: new Date('2028-06-05'),
      guestCount: 2,
      nightlyPrice: 500,
      nights: 4,
      cleaningFee: 100,
      serviceFee: 280,
      totalPrice: 2380,
      status: 'confirmed',
      paymentStatus: 'paid',
    });
  });

  after(async () => {
    await Booking.deleteMany({
      _id: { $in: [victimBooking?._id].filter(Boolean) },
    });
    await BookedSlot.deleteMany({ listing: listingAlpha?._id });
    if (listingAlpha) {
      await Listing.findByIdAndDelete(listingAlpha._id);
    }
    await User.deleteMany({
      email: {
        $in: [
          'victim.traveler@securityaudit.com',
          'attacker.traveler@securityaudit.com',
          'host.alpha@securityaudit.com',
          'host.beta@securityaudit.com',
        ],
      },
    });
    await WebhookEvent.deleteMany({ eventId: { $regex: /^sec_audit_/ } });
    await disconnectDB();
  });

  // ==========================================
  // SECTION 1: Production Environment Configuration
  // ==========================================
  describe('1. Production Environment Configuration Audit', () => {
    it('1.1 catches missing or weak JWT_SECRET when running in production mode', () => {
      const origEnv = process.env.NODE_ENV;
      const origSecret = process.env.JWT_SECRET;
      const origUri = process.env.MONGODB_URI;

      try {
        process.env.NODE_ENV = 'production';
        process.env.JWT_SECRET = 'short_weak_key';
        process.env.MONGODB_URI = 'mongodb+srv://user:pass@cluster.mongodb.net/stayfinder';

        const result = validateProductionConfig({
          env: 'production',
          stripe: {},
        });

        assert.equal(result.valid, false);
        assert.ok(result.errors.some((e) => e.includes('at least 32 characters')));
      } finally {
        process.env.NODE_ENV = origEnv;
        process.env.JWT_SECRET = origSecret;
        process.env.MONGODB_URI = origUri;
      }
    });

    it('1.2 catches default dev secret placeholder when running in production mode', () => {
      const origEnv = process.env.NODE_ENV;
      const origSecret = process.env.JWT_SECRET;

      try {
        process.env.NODE_ENV = 'production';
        process.env.JWT_SECRET = 'stayfinder_dev_jwt_secret_change_in_production_key_32bytes';

        const result = validateProductionConfig({
          env: 'production',
          stripe: {},
        });

        assert.equal(result.valid, false);
        assert.ok(result.errors.some((e) => e.includes('development secret placeholder')));
      } finally {
        process.env.NODE_ENV = origEnv;
        process.env.JWT_SECRET = origSecret;
      }
    });

    it('1.3 passes when all production secrets and database URI are properly configured', () => {
      const origEnv = process.env.NODE_ENV;
      const origSecret = process.env.JWT_SECRET;
      const origUri = process.env.MONGODB_URI;

      try {
        process.env.NODE_ENV = 'production';
        process.env.JWT_SECRET = 'super_secure_production_jwt_key_that_is_at_least_32_chars';
        process.env.MONGODB_URI = 'mongodb+srv://dbuser:complexPassword123@cluster.mongodb.net/stayfinder';

        const result = validateProductionConfig({
          env: 'production',
          stripe: {},
        });

        assert.equal(result.valid, true);
        assert.equal(result.errors.length, 0);
      } finally {
        process.env.NODE_ENV = origEnv;
        process.env.JWT_SECRET = origSecret;
        process.env.MONGODB_URI = origUri;
      }
    });

    it('1.4 strictly restricts production CORS to explicitly configured trusted origins and rejects wildcard .run.app domains', () => {
      // Configured clientUrl and local dev origins are permitted in production
      assert.equal(isOriginAllowed(config.clientUrl, 'production'), true);
      assert.equal(isOriginAllowed('http://localhost:3000', 'production'), true);
      assert.equal(isOriginAllowed('http://localhost:5173', 'production'), true);

      // Server-to-server or mobile requests without origin header are permitted
      assert.equal(isOriginAllowed(undefined, 'production'), true);

      // Wildcard .run.app domains MUST BE REJECTED (anti-spoofing)
      assert.equal(isOriginAllowed('https://arbitrary-attacker.run.app', 'production'), false);
      assert.equal(isOriginAllowed('https://stayfinder-phish.run.app', 'production'), false);

      // Untrusted external origins MUST BE REJECTED
      assert.equal(isOriginAllowed('https://evil-site.com', 'production'), false);

      // Explicit ALLOWED_ORIGINS configuration expands the whitelist securely
      const origAllowed = process.env.ALLOWED_ORIGINS;
      try {
        process.env.ALLOWED_ORIGINS = 'https://stayfinder.com,https://app.stayfinder.com';
        assert.equal(isOriginAllowed('https://stayfinder.com', 'production'), true);
        assert.equal(isOriginAllowed('https://app.stayfinder.com', 'production'), true);
        assert.equal(isOriginAllowed('https://untrusted-site.com', 'production'), false);
      } finally {
        process.env.ALLOWED_ORIGINS = origAllowed;
      }
    });

    it('1.5 rejects untrusted origin in HTTP CORS request with 403 Forbidden under production mode', async () => {
      const origEnv = process.env.NODE_ENV;
      const origForce = process.env.FORCE_CORS_CHECK;
      try {
        process.env.NODE_ENV = 'production';
        process.env.FORCE_CORS_CHECK = 'true';

        const res = await request(app)
          .get('/api/health')
          .set('Origin', 'https://arbitrary-attacker.run.app');

        assert.equal(res.status, 403);
        assert.match(res.body.message, /CORS Policy/i);
      } finally {
        process.env.NODE_ENV = origEnv;
        if (origForce) process.env.FORCE_CORS_CHECK = origForce;
        else delete process.env.FORCE_CORS_CHECK;
      }
    });

    it('1.6 allows explicitly whitelisted origin in HTTP CORS request and returns Access-Control-Allow-Origin header', async () => {
      const origEnv = process.env.NODE_ENV;
      const origAllowed = process.env.ALLOWED_ORIGINS;
      const origForce = process.env.FORCE_CORS_CHECK;
      try {
        process.env.NODE_ENV = 'production';
        process.env.FORCE_CORS_CHECK = 'true';
        process.env.ALLOWED_ORIGINS = 'https://partner.stayfinder.com';

        const res = await request(app)
          .get('/api/health')
          .set('Origin', 'https://partner.stayfinder.com');

        assert.equal(res.status, 200);
        assert.equal(res.headers['access-control-allow-origin'], 'https://partner.stayfinder.com');
      } finally {
        process.env.NODE_ENV = origEnv;
        if (origAllowed) process.env.ALLOWED_ORIGINS = origAllowed;
        else delete process.env.ALLOWED_ORIGINS;
        if (origForce) process.env.FORCE_CORS_CHECK = origForce;
        else delete process.env.FORCE_CORS_CHECK;
      }
    });
  });

  // ==========================================
  // SECTION 2: Input Sanitization & Anti-XSS Validation
  // ==========================================
  describe('2. Input Sanitization & Image URL Validation', () => {
    it('2.1 rejects dangerous javascript: image scheme to prevent stored XSS attacks', async () => {
      const maliciousPayload = {
        title: 'Penthouse with XSS Vulnerability Attempt',
        description: 'Testing image input sanitization against stored script injections.',
        category: 'apartment',
        location: {
          address: '100 Security Ave',
          city: 'London',
          country: 'United Kingdom',
        },
        coordinates: { lat: 51.5074, lng: -0.1278 },
        pricePerNight: 250,
        images: ['javascript:alert(document.cookie)'],
        maxGuests: 2,
      };

      const res = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${hostAlphaToken}`)
        .send(maliciousPayload);

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.ok(
        res.body.errors.some((e) => e.includes('valid JPEG, PNG, or WebP images')),
        'Must reject dangerous image scheme'
      );
    });

    it('2.2 rejects non-URL string values in listing updates', async () => {
      const res = await request(app)
        .put(`/api/listings/${listingAlpha._id}`)
        .set('Authorization', `Bearer ${hostAlphaToken}`)
        .send({
          images: ['invalid-protocol://unknown-host/test.png'],
        });

      assert.equal(res.status, 400);
      assert.ok(res.body.errors.some((e) => e.includes('valid JPEG, PNG, or WebP images')));
    });

    it('2.3 accepts valid https:// property photography URLs', async () => {
      const validImages = [
        'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800',
        'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800',
      ];

      const res = await request(app)
        .put(`/api/listings/${listingAlpha._id}`)
        .set('Authorization', `Bearer ${hostAlphaToken}`)
        .send({
          images: validImages,
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.listing.images.length, 2);
    });

    it('2.4 strictly rejects SVG image URLs, data:image/svg+xml and embedded SVG payloads', async () => {
      const svgPayloads = [
        'https://example.com/malicious-vector.svg',
        'https://example.com/exploit.svg?query=param',
        'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxzY3JpcHQ+YWxlcnQoMSk8L3NjcmlwdD48L3N2Zz4=',
        '<svg onload="alert(document.domain)">',
      ];

      for (const svgUrl of svgPayloads) {
        const res = await request(app)
          .put(`/api/listings/${listingAlpha._id}`)
          .set('Authorization', `Bearer ${hostAlphaToken}`)
          .send({ images: [svgUrl] });

        assert.equal(res.status, 400, `Must reject SVG payload: ${svgUrl}`);
        assert.ok(res.body.errors.some((e) => e.includes('SVG and unsafe data formats are not permitted')));
      }
    });

    it('2.5 rejects SVG formats in user profile avatar updates', async () => {
      const res = await request(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${victimGuestToken}`)
        .send({ avatar: 'https://example.com/avatar.svg' });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /SVG and unsafe formats are not permitted/i);
    });

    it('2.6 accepts valid base64 WebP/PNG/JPEG data URIs', async () => {
      // 1x1 transparent PNG base64
      const validPngDataUri =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAA=';

      const res = await request(app)
        .put(`/api/listings/${listingAlpha._id}`)
        .set('Authorization', `Bearer ${hostAlphaToken}`)
        .send({ images: [validPngDataUri] });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
    });

    it('2.7 rejects non-allowed image extensions (.gif, .pdf, .exe, .html) even from CDN hosts or with format query parameters', async () => {
      const invalidUrls = [
        'https://example.com/animation.gif',
        'https://images.unsplash.com/exploit.pdf',
        'https://res.cloudinary.com/demo/malicious.exe',
        'https://evil.com/shell.php?auto=format',
        'https://example.com/document.html?fm=jpg',
      ];

      for (const badUrl of invalidUrls) {
        const res = await request(app)
          .put(`/api/listings/${listingAlpha._id}`)
          .set('Authorization', `Bearer ${hostAlphaToken}`)
          .send({ images: [badUrl] });

        assert.equal(res.status, 400, `Expected rejection for: ${badUrl}`);
        assert.ok(res.body.errors.some((e) => e.includes('valid JPEG, PNG, or WebP images')));
      }
    });

    it('2.8 rejects URL-encoded SVG vectors (%3Csvg, %2Esvg)', async () => {
      const encodedSvgUrls = [
        'https://example.com/vector%2Esvg',
        'https://example.com/photo.jpg?param=%3Csvg%20onload=alert(1)%3E',
      ];

      for (const svgUrl of encodedSvgUrls) {
        const res = await request(app)
          .put(`/api/listings/${listingAlpha._id}`)
          .set('Authorization', `Bearer ${hostAlphaToken}`)
          .send({ images: [svgUrl] });

        assert.equal(res.status, 400);
      }
    });

    it('2.9 rejects base64 data URIs disguised with image/jpeg or image/png MIME but containing SVG/XML payloads', async () => {
      // Base64 encoding of `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`
      const svgInJpegMime =
        'data:image/jpeg;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxzY3JpcHQ+YWxlcnQoMSk8L3NjcmlwdD48L3N2Zz4=';
      // Base64 encoding of `<?xml version="1.0"?><svg></svg>`
      const xmlInPngMime =
        'data:image/png;base64,PD94bWwgdmVyc2lvbj0iMS4wIj8+PHN2Zz48L3N2Zz4=';

      for (const disguisedDataUri of [svgInJpegMime, xmlInPngMime]) {
        const res = await request(app)
          .put(`/api/listings/${listingAlpha._id}`)
          .set('Authorization', `Bearer ${hostAlphaToken}`)
          .send({ images: [disguisedDataUri] });

        assert.equal(res.status, 400, `Expected rejection for disguised SVG data URI`);
      }
    });
  });

  // ==========================================
  // SECTION 3: Stripe Webhook Cryptographic Security & Idempotency
  // ==========================================
  describe('3. Stripe Webhook Signature & Idempotency Audit', () => {
    const testSecret = 'whsec_test_security_audit_secret_key_12345';

    before(() => {
      process.env.STRIPE_WEBHOOK_SECRET = testSecret;
    });

    it('3.1 rejects webhook request missing stripe-signature header with HTTP 400', async () => {
      const payload = {
        id: 'sec_audit_evt_missing_sig',
        type: 'payment_intent.succeeded',
        data: { object: { id: 'pi_test_missing_sig' } },
      };

      const res = await request(app)
        .post('/api/payments/webhook')
        .send(payload);

      assert.equal(res.status, 400);
      assert.ok(res.body.error.includes('Missing stripe-signature header'));
    });

    it('3.2 rejects forged/invalid stripe-signature header with HTTP 400', async () => {
      const payload = {
        id: 'sec_audit_evt_forged_sig',
        type: 'payment_intent.succeeded',
        data: { object: { id: 'pi_test_forged' } },
      };

      const res = await request(app)
        .post('/api/payments/webhook')
        .set('stripe-signature', 't=1234567890,v1=bad_forged_hex_signature')
        .send(payload);

      assert.equal(res.status, 400);
      assert.ok(res.body.error.includes('Verification Failed'));
    });

    it('3.3 processes a cryptographically verified webhook event successfully', async () => {
      const eventId = 'sec_audit_evt_valid_' + Date.now();
      const validPiId = 'pi_sec_audit_' + Date.now();

      // Create a pending booking & payment for this intent so it is a recognized, valid intent
      const booking = await Booking.create({
        listing: listingAlpha._id,
        guest: victimGuest._id,
        checkIn: new Date('2028-07-01'),
        checkOut: new Date('2028-07-05'),
        guestCount: 2,
        nightlyPrice: 500,
        nights: 4,
        totalPrice: 2000,
        status: 'pending',
        paymentStatus: 'pending',
        paymentIntentId: validPiId,
      });

      const payment = await Payment.create({
        booking: booking._id,
        guest: victimGuest._id,
        listing: listingAlpha._id,
        gateway: 'stripe',
        gatewayPaymentIntentId: validPiId,
        amount: 2000,
        currency: 'USD',
        status: 'pending',
      });

      booking.payment = payment._id;
      await booking.save();

      const payload = {
        id: eventId,
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: validPiId,
            status: 'succeeded',
          },
        },
      };

      const rawString = JSON.stringify(payload);
      const signature = createTestWebhookSignature(rawString, testSecret);

      const res = await request(app)
        .post('/api/payments/webhook')
        .set('stripe-signature', signature)
        .set('Content-Type', 'application/json')
        .send(rawString);

      assert.equal(res.status, 200);
      assert.equal(res.body.received, true);

      // Verify event was logged in WebhookEvent ledger with status: 'processed'
      const recorded = await WebhookEvent.findOne({ eventId });
      assert.ok(recorded, 'WebhookEvent must be recorded in ledger');
      assert.equal(recorded.status, 'processed');

      // Verify booking was confirmed
      const confirmedBooking = await Booking.findById(booking._id);
      assert.equal(confirmedBooking.status, 'confirmed');

      // Clean up test booking & payment
      await Booking.findByIdAndDelete(booking._id);
      await Payment.findByIdAndDelete(payment._id);
    });

    it('3.4 acknowledges duplicate webhook replay with HTTP 200 and duplicate: true without re-executing', async () => {
      const eventId = 'sec_audit_evt_duplicate_' + Date.now();
      const payload = {
        id: eventId,
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_sec_audit_dup',
            status: 'succeeded',
          },
        },
      };

      const rawString = JSON.stringify(payload);
      const signature = createTestWebhookSignature(rawString, testSecret);

      // First delivery
      const res1 = await request(app)
        .post('/api/payments/webhook')
        .set('stripe-signature', signature)
        .set('Content-Type', 'application/json')
        .send(rawString);
      assert.equal(res1.status, 200);
      assert.equal(res1.body.received, true);

      // Duplicate replay
      const res2 = await request(app)
        .post('/api/payments/webhook')
        .set('stripe-signature', signature)
        .set('Content-Type', 'application/json')
        .send(rawString);
      assert.equal(res2.status, 200);
      assert.equal(res2.body.duplicate, true, 'Must identify duplicate event');
    });

    it('3.5 acknowledges unrecognized external PaymentIntent with HTTP 200 and ignored: true without retry loops', async () => {
      const eventId = 'sec_audit_evt_unknown_' + Date.now();
      const unknownPiId = 'pi_unknown_nonexistent_' + Date.now();
      const payload = {
        id: eventId,
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: unknownPiId,
            status: 'succeeded',
          },
        },
      };

      const rawString = JSON.stringify(payload);
      const signature = createTestWebhookSignature(rawString, testSecret);

      const res = await request(app)
        .post('/api/payments/webhook')
        .set('stripe-signature', signature)
        .set('Content-Type', 'application/json')
        .send(rawString);

      assert.equal(res.status, 200);
      assert.equal(res.body.received, true);
      assert.equal(res.body.ignored, true);
      assert.equal(res.body.reason, 'unknown_intent');

      const recorded = await WebhookEvent.findOne({ eventId });
      assert.ok(recorded, 'WebhookEvent must be recorded');
      assert.equal(recorded.status, 'ignored');
    });

    it('3.6 returns HTTP 500 for transient database outages during webhook ingestion to prompt Stripe retries', async () => {
      const eventId = 'sec_audit_evt_transient_' + Date.now();
      const payload = {
        id: eventId,
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_transient_test_' + Date.now(),
            status: 'succeeded',
          },
        },
      };

      const rawString = JSON.stringify(payload);
      const signature = createTestWebhookSignature(rawString, testSecret);

      // Simulate transient MongoDB disconnection (readyState 0)
      Object.defineProperty(mongoose.connection, 'readyState', {
        value: 0,
        configurable: true,
      });

      try {
        const res = await request(app)
          .post('/api/payments/webhook')
          .set('stripe-signature', signature)
          .set('Content-Type', 'application/json')
          .send(rawString);

        assert.equal(res.status, 500);
        assert.ok(res.body.error.includes('Stripe retry requested'));
      } finally {
        delete mongoose.connection.readyState;
      }
    });
  });

  // ==========================================
  // SECTION 4: Authorization, IDOR & Cross-User Isolation
  // ==========================================
  describe('4. Authorization Scoping & IDOR Isolation Audit', () => {
    it('4.1 prevents an attacker guest from accessing a victim guest payment status (HTTP 403 Forbidden)', async () => {
      const res = await request(app)
        .get(`/api/payments/${victimBooking._id}/status`)
        .set('Authorization', `Bearer ${attackerGuestToken}`);

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /do not have access to this reservation status/i);
    });

    it('4.2 prevents an unauthorized guest from accessing another guest official receipt (HTTP 403 Forbidden)', async () => {
      const res = await request(app)
        .get(`/api/bookings/${victimBooking._id}`)
        .set('Authorization', `Bearer ${attackerGuestToken}`);

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /not authorized to access this reservation receipt/i);
    });

    it('4.3 blocks an attacker guest from cancelling a victim guest reservation (HTTP 403 Forbidden)', async () => {
      const res = await request(app)
        .patch(`/api/bookings/${victimBooking._id}/cancel`)
        .set('Authorization', `Bearer ${attackerGuestToken}`)
        .send({ cancellationReason: 'Malicious IDOR cancellation attempt' });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);

      // Confirm booking is still confirmed
      const refreshed = await Booking.findById(victimBooking._id);
      assert.equal(refreshed.status, 'confirmed');
    });

    it('4.4 blocks Host Beta from modifying Host Alpha listing (HTTP 403 Forbidden)', async () => {
      const res = await request(app)
        .put(`/api/listings/${listingAlpha._id}`)
        .set('Authorization', `Bearer ${hostBetaToken}`)
        .send({ pricePerNight: 10 });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /not authorized to modify this listing/i);

      // Confirm price was untouched
      const listing = await Listing.findById(listingAlpha._id);
      assert.equal(listing.pricePerNight, 500);
    });

    it('4.5 blocks Host Beta from deleting Host Alpha listing (HTTP 403 Forbidden)', async () => {
      const res = await request(app)
        .delete(`/api/listings/${listingAlpha._id}`)
        .set('Authorization', `Bearer ${hostBetaToken}`);

      assert.equal(res.status, 403);
      assert.match(res.body.message, /not authorized to delete this listing/i);

      const listing = await Listing.findById(listingAlpha._id);
      assert.ok(listing, 'Listing must not be deleted by unauthorized host');
    });
  });

  // ==========================================
  // SECTION 5: Health & Information Leak Prevention
  // ==========================================
  describe('5. Information Leak & Security Hygiene Audit', () => {
    it('5.1 verifies /api/health sanitizes database credentials and exposes no secret keys', async () => {
      const res = await request(app).get('/api/health');

      assert.equal(res.status, 200);
      const resJson = JSON.stringify(res.body);

      // Verify no sensitive tokens or passwords
      assert.ok(!resJson.includes('password'));
      assert.ok(!resJson.includes('JWT_SECRET'));
      assert.ok(!resJson.includes('STRIPE_SECRET_KEY'));
      assert.ok(!resJson.includes('sk_live_'));
      assert.ok(!resJson.includes('sk_test_'));
    });

    it('5.2 verifies global error handler strips stack traces in non-development modes', async () => {
      // Trigger an invalid ObjectId lookup to force an error response
      const res = await request(app).get('/api/listings/invalid-id-for-testing-error');

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      // In test/prod stack should be undefined or absent
      assert.equal(res.body.stack, undefined, 'Stack trace should not be leaked in API response');
    });
  });

  // ==========================================
  // SECTION 6: Multi-Instance Distributed Rate Limiting Audit
  // ==========================================
  describe('6. Multi-Instance Distributed Rate Limiting Audit', () => {
    it('6.1 persists rate limit state in shared MongoDB collection and synchronizes across separate instances', async () => {
      // Simulate two separate application instances (e.g. horizontally scaled Cloud Run pods)
      const instanceAStore = new MongoRateLimitStore({ prefix: 'rl:test:dist:', windowMs: 60000 });
      const instanceBStore = new MongoRateLimitStore({ prefix: 'rl:test:dist:', windowMs: 60000 });

      const testClientIp = '198.51.100.42';

      // Instance A records first hit
      const hit1 = await instanceAStore.increment(testClientIp);
      assert.equal(hit1.totalHits, 1, 'First hit on Instance A must be 1');

      // Instance B receives second hit from same client IP -> reads shared MongoDB storage
      const hit2 = await instanceBStore.increment(testClientIp);
      assert.equal(hit2.totalHits, 2, 'Instance B must see shared totalHits count of 2');

      // Instance A receives third hit
      const hit3 = await instanceAStore.increment(testClientIp);
      assert.equal(hit3.totalHits, 3, 'Instance A must see shared totalHits count of 3');

      // Verify the document was stored in MongoDB 'rate_limits' collection
      const doc = await mongoose.connection.collection('rate_limits').findOne({ _id: `rl:test:dist:${testClientIp}` });
      assert.ok(doc, 'Rate limit record must exist in MongoDB rate_limits collection');
      assert.equal(doc.totalHits, 3);
      assert.ok(doc.resetTime instanceof Date, 'resetTime must be a valid Date');

      // Cleanup test key
      await instanceAStore.resetKey(testClientIp);
      const afterReset = await mongoose.connection.collection('rate_limits').findOne({ _id: `rl:test:dist:${testClientIp}` });
      assert.equal(afterReset, null, 'Key must be deleted after resetKey');
    });

    it('6.2 verifies TTL index exists on resetTime in rate_limits collection for automatic expiration cleanup', async () => {
      const store = new MongoRateLimitStore({ prefix: 'rl:ttl:test:' });
      await store.increment('ttl_ip');

      const indexes = await mongoose.connection.collection('rate_limits').indexes();
      const ttlIndex = indexes.find((idx) => idx.key && idx.key.resetTime === 1);

      assert.ok(ttlIndex, 'Must have an index on resetTime');
      assert.equal(ttlIndex.expireAfterSeconds, 0, 'Must have expireAfterSeconds: 0 for automatic document cleanup');

      await store.resetKey('ttl_ip');
    });

    it('6.3 enforces paymentRateLimiter and returns HTTP 429 when payment requests exceed limit', async () => {
      const origForce = process.env.FORCE_RATE_LIMIT;
      try {
        process.env.FORCE_RATE_LIMIT = 'true';
        const testIp = '127.0.0.1';
        await mongoose.connection.collection('rate_limits').deleteMany({ _id: { $regex: /127\.0\.0\.1/ } });

        // Pre-populate shared MongoDB rate limit store to the 30-hit threshold
        const rateLimitKey = `rl:payment:${testIp}`;
        await mongoose.connection.collection('rate_limits').updateOne(
          { _id: rateLimitKey },
          { $set: { totalHits: 30, resetTime: new Date(Date.now() + 60000) } },
          { upsert: true }
        );

        const res = await request(app)
          .post('/api/payments/verify')
          .set('Authorization', `Bearer ${victimGuestToken}`)
          .send({ paymentIntentId: 'pi_test_rate_limited' });

        assert.equal(res.status, 429, 'Must return HTTP 429 Too Many Requests when rate limit is reached');
        assert.equal(res.body.success, false);
        assert.match(res.body.message, /Too many reservation payment requests/i);
      } finally {
        if (origForce) process.env.FORCE_RATE_LIMIT = origForce;
        else delete process.env.FORCE_RATE_LIMIT;
        await mongoose.connection.collection('rate_limits').deleteMany({ _id: { $regex: /127\.0\.0\.1/ } });
      }
    });
  });
});
