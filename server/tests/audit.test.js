/**
 * StayFinder Targeted Verification & Audit Test Suite
 * Rigorously verifies:
 * 1. Booking Atomicity & Concurrency Protection
 * 2. Partial Failure Multi-Night Rollback (Zero Orphaned Slots)
 * 3. Hotel Convention Date Range [checkIn, checkOut)
 * 4. Cancellation Lifecycle & Slot Cleanup
 * 5. Price & Parameter Tampering Immunity
 * 6. Role Authorization & Host Tenant Isolation
 * 7. Database Readiness & Persistence Failure Handling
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
import BookedSlot from '../src/models/BookedSlot.js';
import { generateToken } from '../src/utils/token.js';
import { getNightDates } from '../src/controllers/booking.controller.js';
import { requireDatabase } from '../src/middleware/dbCheck.js';

describe('StayFinder Targeted Audit Test Suite', () => {
  const app = createApp();

  let hostA, hostAToken;
  let hostB, hostBToken;
  let guestAlpha, guestAlphaToken;
  let guestBeta, guestBetaToken;

  let listingA;
  let listingB;

  before(async () => {
    await connectDB();

    // Clean up any test users
    await User.deleteMany({
      email: {
        $in: [
          'audithost.a@test.com',
          'audithost.b@test.com',
          'auditguest.alpha@test.com',
          'auditguest.beta@test.com',
        ],
      },
    });

    const passHash = await User.hashPassword('AuditPassword123!');

    // Host A
    hostA = await User.create({
      name: 'Audit Host Alpha',
      email: 'audithost.a@test.com',
      passwordHash: passHash,
      role: 'host',
    });
    hostAToken = generateToken(hostA._id, 'host');

    // Host B
    hostB = await User.create({
      name: 'Audit Host Beta',
      email: 'audithost.b@test.com',
      passwordHash: passHash,
      role: 'host',
    });
    hostBToken = generateToken(hostB._id, 'host');

    // Guest Alpha
    guestAlpha = await User.create({
      name: 'Audit Guest Alpha',
      email: 'auditguest.alpha@test.com',
      passwordHash: passHash,
      role: 'guest',
    });
    guestAlphaToken = generateToken(guestAlpha._id, 'guest');

    // Guest Beta
    guestBeta = await User.create({
      name: 'Audit Guest Beta',
      email: 'auditguest.beta@test.com',
      passwordHash: passHash,
      role: 'guest',
    });
    guestBetaToken = generateToken(guestBeta._id, 'guest');

    // Listing A (Owned by Host A)
    listingA = await Listing.create({
      title: 'Audit Seaside Haven',
      description: 'Oceanfront estate for concurrency and atomicity testing.',
      category: 'beachfront',
      location: {
        address: '10 Ocean Drive',
        city: 'Santa Barbara',
        state: 'California',
        country: 'United States',
        postalCode: '93101',
      },
      coordinates: { lat: 34.4208, lng: -119.6982 },
      pricePerNight: 300,
      cleaningFee: 75,
      images: ['https://images.unsplash.com/photo-1507525428034-b723cf961d3e'],
      maxGuests: 4,
      bedrooms: 2,
      beds: 2,
      bathrooms: 2,
      host: hostA._id,
    });

    // Listing B (Owned by Host B)
    listingB = await Listing.create({
      title: 'Audit Mountain Lodge',
      description: 'Alpine retreat for host isolation testing.',
      category: 'cabin',
      location: {
        address: '50 Mountain Pass',
        city: 'Vail',
        state: 'Colorado',
        country: 'United States',
        postalCode: '81657',
      },
      coordinates: { lat: 39.6403, lng: -106.3742 },
      pricePerNight: 450,
      cleaningFee: 100,
      images: ['https://images.unsplash.com/photo-1510798831971-661eb04b3739'],
      maxGuests: 6,
      bedrooms: 3,
      beds: 3,
      bathrooms: 3,
      host: hostB._id,
    });
  });

  after(async () => {
    if (listingA) {
      await BookedSlot.deleteMany({ listing: listingA._id });
      await Booking.deleteMany({ listing: listingA._id });
      await Listing.findByIdAndDelete(listingA._id);
    }
    if (listingB) {
      await BookedSlot.deleteMany({ listing: listingB._id });
      await Booking.deleteMany({ listing: listingB._id });
      await Listing.findByIdAndDelete(listingB._id);
    }
    await User.deleteMany({
      email: {
        $in: [
          'audithost.a@test.com',
          'audithost.b@test.com',
          'auditguest.alpha@test.com',
          'auditguest.beta@test.com',
        ],
      },
    });
    await disconnectDB();
  });

  // ==========================================
  // SECTION 1: Hotel-Style Date Range Convention
  // ==========================================
  describe('1. Hotel-Style Date Range Convention', () => {
    it('1.1 computes night slots strictly as [checkIn, checkOut) - inclusive check-in, exclusive check-out', () => {
      const dates = getNightDates('2026-11-01', '2026-11-05');
      assert.deepEqual(dates, [
        '2026-11-01',
        '2026-11-02',
        '2026-11-03',
        '2026-11-04',
      ]);
      assert.equal(dates.length, 4, '4 nights for a Nov 1 to Nov 5 stay');
      assert.ok(!dates.includes('2026-11-05'), 'Check-out day is not reserved, allowing back-to-back booking');
    });

    it('1.2 allows a back-to-back guest to check in on the same day the prior guest departs', async () => {
      // First booking: 2026-12-01 to 2026-12-03
      const res1 = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${guestAlphaToken}`)
        .send({
          listingId: listingA._id,
          checkIn: '2026-12-01',
          checkOut: '2026-12-03',
          guestCount: 2,
        });
      assert.equal(res1.status, 201);

      // Back-to-back booking: 2026-12-03 to 2026-12-05 (check-in matches res1 check-out)
      const res2 = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${guestBetaToken}`)
        .send({
          listingId: listingA._id,
          checkIn: '2026-12-03',
          checkOut: '2026-12-05',
          guestCount: 2,
        });
      assert.equal(res2.status, 201, 'Back-to-back turnover must succeed');

      // Verify booked slots in database
      const slots = await BookedSlot.find({ listing: listingA._id }).sort({ date: 1 });
      const slotDates = slots.map((s) => s.date);
      assert.ok(slotDates.includes('2026-12-01'));
      assert.ok(slotDates.includes('2026-12-02'));
      assert.ok(slotDates.includes('2026-12-03'));
      assert.ok(slotDates.includes('2026-12-04'));
      assert.ok(!slotDates.includes('2026-12-05'));
    });
  });

  // ==========================================
  // SECTION 2: Concurrency & Booking Atomicity
  // ==========================================
  describe('2. Concurrency & Atomicity Collision Protection', () => {
    it('2.1 rejects simultaneous overlapping requests so exactly one succeeds and others receive 409', async () => {
      // Both guests attempt to book the exact same dates simultaneously
      const targetDates = {
        listingId: listingA._id,
        checkIn: '2027-01-10',
        checkOut: '2027-01-15',
        guestCount: 2,
      };

      const [resAlpha, resBeta] = await Promise.all([
        request(app)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${guestAlphaToken}`)
          .send(targetDates),
        request(app)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${guestBetaToken}`)
          .send(targetDates),
      ]);

      const statuses = [resAlpha.status, resBeta.status].sort();
      assert.deepEqual(
        statuses,
        [201, 409],
        `Expected exactly one 201 and one 409, got ${resAlpha.status} and ${resBeta.status}`
      );

      // Verify that no duplicate BookedSlot exists in the database
      const slots = await BookedSlot.find({
        listing: listingA._id,
        date: { $gte: '2027-01-10', $lt: '2027-01-15' },
      });
      assert.equal(slots.length, 5, 'Exactly 5 night slots should be recorded, no duplicate slots');
    });

    it('2.2 rolls back cleanly during a partially failed multi-night booking without leaving orphaned slots', async () => {
      // Simulate a pre-existing occupied slot on night 3 (e.g. from an existing booking)
      const fakeBookingId = new mongoose.Types.ObjectId();
      await BookedSlot.create({
        listing: listingA._id,
        date: '2027-02-12', // Night 3 of Feb 10-14 stay
        booking: fakeBookingId,
      });

      // Guest attempts to book 2027-02-10 to 2027-02-14 (needs 2027-02-10, 11, 12, 13)
      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${guestAlphaToken}`)
        .send({
          listingId: listingA._id,
          checkIn: '2027-02-10',
          checkOut: '2027-02-14',
          guestCount: 2,
        });

      // Request must be rejected with 409
      assert.equal(res.status, 409, 'Conflict must be returned when dates are partially taken');

      // Crucial verification: Check whether nights 1 and 2 (Feb 10 and Feb 11) were left orphaned
      const orphanedSlots = await BookedSlot.find({
        listing: listingA._id,
        date: { $in: ['2027-02-10', '2027-02-11', '2027-02-13'] },
      });
      assert.equal(orphanedSlots.length, 0, 'No orphaned slots should remain from the failed booking attempt');

      // Crucial verification: Ensure no dangling Booking record was created
      const danglingBooking = await Booking.findOne({
        listing: listingA._id,
        checkIn: new Date('2027-02-10'),
      });
      assert.equal(danglingBooking, null, 'No booking record should be created when slot reservation fails');

      // Cleanup simulated pre-existing slot
      await BookedSlot.deleteMany({ booking: fakeBookingId });
    });
  });

  // ==========================================
  // SECTION 3: Cancellation Consistency
  // ==========================================
  describe('3. Cancellation Consistency & Slot Release', () => {
    let cancelBookingId;

    before(async () => {
      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${guestAlphaToken}`)
        .send({
          listingId: listingA._id,
          checkIn: '2027-03-01',
          checkOut: '2027-03-05',
          guestCount: 2,
        });
      assert.equal(res.status, 201);
      const b = res.body.data.booking;
      cancelBookingId = (b.id || b._id).toString();
    });

    it('3.1 blocks unauthorized users from cancelling a reservation with HTTP 403', async () => {
      const res = await request(app)
        .patch(`/api/bookings/${cancelBookingId}/cancel`)
        .set('Authorization', `Bearer ${guestBetaToken}`)
        .send({ cancellationReason: 'Malicious cancellation' });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);

      const b = await Booking.findById(cancelBookingId);
      assert.equal(b.status, 'confirmed');
    });

    it('3.2 allows the rightful owner to cancel, updating status and deleting all BookedSlots', async () => {
      const slotsBefore = await BookedSlot.find({ booking: cancelBookingId });
      assert.equal(slotsBefore.length, 4, '4 slots should exist before cancel');

      const res = await request(app)
        .patch(`/api/bookings/${cancelBookingId}/cancel`)
        .set('Authorization', `Bearer ${guestAlphaToken}`)
        .send({ cancellationReason: 'Change of plans' });

      assert.equal(res.status, 200);
      assert.equal(res.body.data.booking.status, 'cancelled');

      const slotsAfter = await BookedSlot.find({ booking: cancelBookingId });
      assert.equal(slotsAfter.length, 0, 'All booked slots must be deleted after cancellation');

      const rebookRes = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${guestBetaToken}`)
        .send({
          listingId: listingA._id,
          checkIn: '2027-03-01',
          checkOut: '2027-03-05',
          guestCount: 2,
        });
      assert.equal(rebookRes.status, 201, 'Freed dates should immediately be re-bookable');
    });

    it('3.3 rejects repeated cancellation of an already-cancelled booking with HTTP 400', async () => {
      const res = await request(app)
        .patch(`/api/bookings/${cancelBookingId}/cancel`)
        .set('Authorization', `Bearer ${guestAlphaToken}`)
        .send({});

      assert.equal(res.status, 400);
      assert.match(res.body.message, /already cancelled/i);
    });

    it('3.4 rejects cancellation of a completed past stay with HTTP 400', async () => {
      const pastBooking = await Booking.create({
        listing: listingA._id,
        guest: guestAlpha._id,
        checkIn: new Date('2025-01-01'),
        checkOut: new Date('2025-01-05'),
        guestCount: 2,
        nightlyPrice: 300,
        nights: 4,
        cleaningFee: 75,
        serviceFee: 168,
        totalPrice: 1443,
        status: 'completed',
      });

      const res = await request(app)
        .patch(`/api/bookings/${pastBooking._id}/cancel`)
        .set('Authorization', `Bearer ${guestAlphaToken}`)
        .send({});

      assert.equal(res.status, 400);
      assert.match(res.body.message, /completed reservation/i);
    });
  });

  // ==========================================
  // SECTION 4: Price & Client Tampering Immunity
  // ==========================================
  describe('4. Server-Authoritative Pricing Immunity', () => {
    it('4.1 strictly ignores client-supplied pricing parameters and calculates authoritative price from listing', async () => {
      const maliciousPayload = {
        listingId: listingA._id,
        checkIn: '2027-04-10',
        checkOut: '2027-04-13',
        guestCount: 2,
        nightlyPrice: 1,
        cleaningFee: 0,
        serviceFee: 0,
        totalPrice: 3.00,
      };

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${guestAlphaToken}`)
        .send(maliciousPayload);

      assert.equal(res.status, 201);
      const booking = res.body.data.booking;

      assert.equal(booking.nightlyPrice, 300, 'Must use listing.pricePerNight, not client input');
      assert.equal(booking.cleaningFee, 75, 'Must use listing.cleaningFee, not client input');
      assert.equal(booking.serviceFee, 126, 'Must calculate 14% service fee');
      assert.equal(booking.totalPrice, 1101, 'Authoritative total must be $1101, rejecting client $3.00 tampering');
    });
  });

  // ==========================================
  // SECTION 5: Host Isolation & Authorization
  // ==========================================
  describe('5. Host Multi-Tenant Scoping & Role Isolation', () => {
    let bookingAId;
    let bookingBId;

    before(async () => {
      const resA = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${guestAlphaToken}`)
        .send({
          listingId: listingA._id,
          checkIn: '2027-05-01',
          checkOut: '2027-05-04',
          guestCount: 2,
        });
      const bA = resA.body.data.booking;
      bookingAId = (bA.id || bA._id).toString();

      const resB = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${guestBetaToken}`)
        .send({
          listingId: listingB._id,
          checkIn: '2027-05-10',
          checkOut: '2027-05-13',
          guestCount: 3,
        });
      const bB = resB.body.data.booking;
      bookingBId = (bB.id || bB._id).toString();
    });

    it('5.1 blocks standard guests from accessing host dashboard and bookings with HTTP 403', async () => {
      const resBookings = await request(app)
        .get('/api/host/bookings')
        .set('Authorization', `Bearer ${guestAlphaToken}`);
      assert.equal(resBookings.status, 403);

      const resDashboard = await request(app)
        .get('/api/host/dashboard')
        .set('Authorization', `Bearer ${guestAlphaToken}`);
      assert.equal(resDashboard.status, 403);
    });

    it('5.2 prevents Host A from viewing Host B\'s reservations', async () => {
      const res = await request(app)
        .get('/api/host/bookings')
        .set('Authorization', `Bearer ${hostAToken}`);

      assert.equal(res.status, 200);
      const bookings = res.body.data.bookings;
      const bookingIds = bookings.map((b) => (b.id || b._id).toString());

      assert.ok(
        bookingIds.includes(bookingAId),
        'Host A must see reservations on their own property'
      );
      assert.ok(
        !bookingIds.includes(bookingBId),
        'Host A must NEVER see reservations on Host B\'s property'
      );
    });

    it('5.3 isolates host performance summaries so Host A earnings do not include Host B listings', async () => {
      const res = await request(app)
        .get('/api/host/dashboard')
        .set('Authorization', `Bearer ${hostAToken}`);

      assert.equal(res.status, 200);
      const properties = res.body.data.properties;

      const listingIds = properties.map((l) => (l.id || l._id).toString());
      assert.ok(listingIds.includes(listingA._id.toString()));
      assert.ok(!listingIds.includes(listingB._id.toString()));
    });

    it('5.4 forbids Host B from modifying Host A\'s property listing with HTTP 403', async () => {
      const res = await request(app)
        .patch(`/api/listings/${listingA._id}`)
        .set('Authorization', `Bearer ${hostBToken}`)
        .send({ pricePerNight: 999 });

      assert.equal(res.status, 403);
      assert.match(res.body.message, /not authorized to modify this listing/i);
    });
  });

  // ==========================================
  // SECTION 6: Database Persistence & Readiness
  // ==========================================
  describe('6. Database Persistence & Readiness Checks', () => {
    it('6.1 returns HTTP 503 when database is not connected (requireDatabase middleware)', () => {
      let statusSent = null;
      let bodySent = null;
      let nextCalled = false;
      const mockReq = {};
      const mockRes = {
        status(code) {
          statusSent = code;
          return this;
        },
        json(payload) {
          bodySent = payload;
          return this;
        },
      };
      const mockNext = () => {
        nextCalled = true;
      };

      // 1. When connected (readyState === 1), next() is executed
      requireDatabase(mockReq, mockRes, mockNext);
      assert.equal(nextCalled, true, 'Next must be called when database is connected');

      // 2. When disconnected (readyState !== 1), returns HTTP 503
      try {
        Object.defineProperty(mongoose.connection, 'readyState', {
          value: 0,
          configurable: true,
          writable: true,
        });
        statusSent = null;
        bodySent = null;
        nextCalled = false;

        requireDatabase(mockReq, mockRes, mockNext);
        assert.equal(statusSent, 503);
        assert.match(bodySent.message, /Database service is currently unavailable/i);
        assert.equal(nextCalled, false);
      } finally {
        delete mongoose.connection.readyState;
      }
    });

    it('6.2 health endpoint accurately reflects database connection status and credentials are sanitized', async () => {
      const res = await request(app).get('/api/health');
      assert.equal(res.status, 200);
      assert.equal(res.body.database.isConnected, true);
      assert.equal(res.body.database.state, 'connected');
      const resText = JSON.stringify(res.body);
      assert.ok(!resText.includes('password'), 'Health response must not contain passwords');
    });
  });
});
