/**
 * StayFinder Phase 4 Booking Engine & Reservation Test Suite
 * Tests all 14 mandatory booking engine specifications:
 * 1. Successful booking creation
 * 2. Invalid check-in/check-out dates
 * 3. Check-out before check-in
 * 4. Guest count exceeding capacity
 * 5. Unavailable dates
 * 6. Overlapping reservations
 * 7. Back-to-back reservations
 * 8. Server-side price calculation
 * 9. Unauthenticated booking requests
 * 10. Accessing another user's booking
 * 11. Unauthorized cancellation
 * 12. Successful cancellation
 * 13. Availability after cancellation
 * 14. Concurrent reservation attempts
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

describe('StayFinder Phase 4: Booking Engine Test Suite', () => {
  const app = createApp();

  let testHost;
  let testGuest1;
  let testGuest2;
  let guest1Token;
  let guest2Token;
  let testListing;

  before(async () => {
    await connectDB();

    // Clean up test records
    await User.deleteMany({ email: { $in: ['bhost@test.com', 'bguest1@test.com', 'bguest2@test.com'] } });

    // Create Host
    const hostHash = await User.hashPassword('HostPass123!');
    testHost = await User.create({
      name: 'Booking Test Host',
      email: 'bhost@test.com',
      passwordHash: hostHash,
      role: 'host',
    });

    // Create Guest 1
    const guest1Hash = await User.hashPassword('GuestPass123!');
    testGuest1 = await User.create({
      name: 'Alice Traveler',
      email: 'bguest1@test.com',
      passwordHash: guest1Hash,
      role: 'guest',
    });
    guest1Token = generateToken(testGuest1._id, 'guest');

    // Create Guest 2
    const guest2Hash = await User.hashPassword('GuestPass456!');
    testGuest2 = await User.create({
      name: 'Bob Explorer',
      email: 'bguest2@test.com',
      passwordHash: guest2Hash,
      role: 'guest',
    });
    guest2Token = generateToken(testGuest2._id, 'guest');

    // Create Test Listing
    testListing = await Listing.create({
      title: 'Aspen Mountain Luxury Villa',
      description: 'Exclusive mountain sanctuary with heated stone floors and panoramic views.',
      category: 'cabin',
      location: {
        address: '100 Alpine Way',
        city: 'Aspen',
        state: 'Colorado',
        country: 'United States',
        postalCode: '81611',
      },
      coordinates: {
        lat: 39.1911,
        lng: -106.8175,
      },
      pricePerNight: 200,
      cleaningFee: 65,
      images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
      maxGuests: 4,
      bedrooms: 2,
      beds: 2,
      bathrooms: 2,
      host: testHost._id,
    });
  });

  after(async () => {
    // Cleanup
    if (testListing) {
      await BookedSlot.deleteMany({ listing: testListing._id });
      await Booking.deleteMany({ listing: testListing._id });
      await Listing.findByIdAndDelete(testListing._id);
    }
    await User.deleteMany({ email: { $in: ['bhost@test.com', 'bguest1@test.com', 'bguest2@test.com'] } });
    await disconnectDB();
  });

  let sharedBookingId;

  // 1. Successful booking creation
  it('1. should successfully create a valid reservation with 201 status', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2027-11-01',
        checkOut: '2027-11-05', // 4 nights
        guestCount: 2,
      });

    assert.equal(res.status, 201, `Expected 201, got ${res.status}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.booking, 'Saved booking object must be returned');
    assert.equal(res.body.data.booking.nights, 4);
    assert.equal(res.body.data.booking.nightlyPrice, 200);

    sharedBookingId = res.body.data.booking._id || res.body.data.booking.id;
  });

  // 2. Invalid check-in/check-out dates
  it('2. should reject malformed date strings with HTTP 400', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: 'not-a-valid-date',
        checkOut: '2027-11-10',
        guestCount: 2,
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.ok(res.body.errors.some((e) => e.includes('Invalid check-in date format')));
  });

  // 3. Check-out before check-in
  it('3. should reject check-out dates earlier than check-in dates with HTTP 400', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2027-11-15',
        checkOut: '2027-11-10', // Before check-in
        guestCount: 2,
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.ok(res.body.errors.some((e) => e.includes('Check-out date must be after check-in date')));
  });

  // 4. Guest count exceeding capacity
  it('4. should reject guest counts that exceed property maximum capacity with HTTP 400', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2027-11-20',
        checkOut: '2027-11-25',
        guestCount: 10, // Max is 4
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.ok(res.body.message.includes('exceeds listing maximum capacity'));
  });

  // 5. Unavailable dates
  it('5. should identify unavailable dates in availability check API', async () => {
    const res = await request(app).get('/api/bookings/check-availability').query({
      listingId: testListing._id.toString(),
      checkIn: '2027-11-02',
      checkOut: '2027-11-04', // Inside 2027-11-01 to 2027-11-05
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.isAvailable, false);
    assert.ok(res.body.data.conflictsCount > 0);
  });

  // 6. Overlapping reservations
  it('6. should reject reservation attempts that overlap with existing confirmed bookings with HTTP 409', async () => {
    // Existing is Nov 1 - Nov 5
    // Attempt Nov 3 - Nov 8 (Overlap end)
    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2027-11-03',
        checkOut: '2027-11-08',
        guestCount: 2,
      });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
    assert.ok(res.body.message.includes('no longer available'));
  });

  // 7. Back-to-back reservations
  it('7. should ALLOW back-to-back reservations checking in on the previous checkout date', async () => {
    // Existing is Nov 1 - Nov 5
    // New is Nov 5 - Nov 8 (Back-to-back: starts on same day prior guest checks out)
    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2027-11-05',
        checkOut: '2027-11-08',
        guestCount: 2,
      });

    assert.equal(res.status, 201, `Back-to-back booking should be allowed. Got: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.booking.nights, 3);
  });

  // 8. Server-side price calculation
  it('8. should calculate pricing authoritatively on the server, ignoring client-sent totals', async () => {
    // 2 nights: Nov 10 - Nov 12. Listing price: $200. Cleaning fee: $65. Service fee 14% of 400 = $56.
    // Client attempts to send fake price: $10
    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2027-11-10',
        checkOut: '2027-11-12',
        guestCount: 2,
        totalPrice: 10, // Attempted price tampering
      });

    assert.equal(res.status, 201);
    const booking = res.body.data.booking;
    assert.equal(booking.nights, 2);
    assert.equal(booking.nightlyPrice, 200);

    const expectedBase = 2 * 200; // 400
    const expectedService = Math.round(expectedBase * 0.14); // 56
    const expectedTotal = expectedBase + 65 + expectedService; // 521

    assert.equal(booking.totalPrice, expectedTotal, 'Total must match server-calculated sum, not client input');
    assert.notEqual(booking.totalPrice, 10, 'Client price tampering must be rejected');
  });

  // 9. Unauthenticated booking requests
  it('9. should reject unauthenticated booking creation requests with HTTP 401', async () => {
    const res = await request(app).post('/api/bookings').send({
      listingId: testListing._id.toString(),
      checkIn: '2027-11-20',
      checkOut: '2027-11-22',
      guestCount: 1,
    });

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  // 10. Accessing another user's booking
  it("10. should only return bookings belonging to the authenticated caller in /my-bookings", async () => {
    const res = await request(app)
      .get('/api/bookings/my-bookings')
      .set('Authorization', `Bearer ${guest2Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data.bookings));

    // Every returned booking must belong to Guest 2
    res.body.data.bookings.forEach((b) => {
      assert.equal(b.guest.toString(), testGuest2._id.toString());
    });
  });

  // 11. Unauthorized cancellation
  it("11. should block Guest 2 from cancelling Guest 1's reservation with HTTP 403 Forbidden", async () => {
    const res = await request(app)
      .patch(`/api/bookings/${sharedBookingId}/cancel`)
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({ cancellationReason: 'Malicious cancellation attempt' });

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
    assert.ok(res.body.message.includes('not authorized'));
  });

  // 12. Successful cancellation
  it('12. should allow the booking owner to cancel their reservation with HTTP 200', async () => {
    const res = await request(app)
      .patch(`/api/bookings/${sharedBookingId}/cancel`)
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({ cancellationReason: 'Trip rescheduled' });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.booking.status, 'cancelled');
    assert.ok(res.body.data.booking.cancelledAt);
  });

  // 13. Availability after cancellation
  it('13. should make property dates available again immediately after cancellation', async () => {
    // sharedBookingId was Nov 1 - Nov 5
    const res = await request(app).get('/api/bookings/check-availability').query({
      listingId: testListing._id.toString(),
      checkIn: '2027-11-01',
      checkOut: '2027-11-05',
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.isAvailable, true, 'Cancelled booking dates must be available again');
    assert.equal(res.body.data.conflictsCount, 0);
  });

  // 14. Concurrent reservation attempts
  it('14. should safely serialize concurrent booking attempts, allowing only one to succeed', async () => {
    const targetDates = {
      listingId: testListing._id.toString(),
      checkIn: '2027-12-01',
      checkOut: '2027-12-05',
      guestCount: 2,
    };

    // Fire two simultaneous requests in parallel
    const [reqA, reqB] = await Promise.all([
      request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${guest1Token}`)
        .send(targetDates),
      request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${guest2Token}`)
        .send(targetDates),
    ]);

    const statuses = [reqA.status, reqB.status].sort();

    // Exactly one should succeed (201) and the other should be rejected due to conflict (409)
    assert.deepEqual(
      statuses,
      [201, 409],
      `Concurrent attempts must result in [201, 409]. Got: ${statuses.join(', ')}`
    );
  });

  // 15. Authorized access to booking details & receipt by booking owner
  it('15. should allow booking guest to retrieve booking details & receipt via GET /api/bookings/:id', async () => {
    // Create a confirmed booking for Guest 1
    const createRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2028-01-10',
        checkOut: '2028-01-15',
        guestCount: 2,
      });

    assert.equal(createRes.status, 201);
    const newBookingId = createRes.body.data.booking._id || createRes.body.data.booking.id;

    const res = await request(app)
      .get(`/api/bookings/${newBookingId}`)
      .set('Authorization', `Bearer ${guest1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.booking);
    const returnedGuestId = (res.body.data.booking.guest.id || res.body.data.booking.guest._id).toString();
    assert.equal(returnedGuestId, testGuest1._id.toString());
    assert.ok(res.body.data.booking.listing.host);
  });

  // 16. Unauthorized attempt to view another guest's booking details or receipt
  it("16. should block another user from viewing another guest's booking with HTTP 403 Forbidden", async () => {
    const createRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2028-02-10',
        checkOut: '2028-02-15',
        guestCount: 2,
      });

    assert.equal(createRes.status, 201);
    const bookingId = createRes.body.data.booking._id || createRes.body.data.booking.id;

    const res = await request(app)
      .get(`/api/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${guest2Token}`);

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
    assert.ok(res.body.message.includes('Forbidden'));
  });

  // 17. Return 404 for non-existent booking ID
  it('17. should return HTTP 404 when booking ID is not found', async () => {
    const fakeId = new mongoose.Types.ObjectId();
    const res = await request(app)
      .get(`/api/bookings/${fakeId}`)
      .set('Authorization', `Bearer ${guest1Token}`);

    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });

  // 18. Prevent cancellation of a past or already-started trip
  it('18. should reject cancellation with HTTP 400 if scheduled check-in date has already arrived or passed', async () => {
    const pastBooking = await Booking.create({
      listing: testListing._id,
      guest: testGuest1._id,
      checkIn: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
      checkOut: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      guestCount: 2,
      nightlyPrice: 200,
      nights: 5,
      cleaningFee: 65,
      serviceFee: 140,
      totalPrice: 1205,
      currency: 'USD',
      status: 'confirmed',
    });

    const res = await request(app)
      .patch(`/api/bookings/${pastBooking._id}/cancel`)
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({ cancellationReason: 'Tried cancelling during active stay' });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.ok(res.body.message.includes('check-in date'));
  });
});
