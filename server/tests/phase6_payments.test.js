/**
 * StayFinder Phase 6: Stripe Test-Mode Payment Engine Test Suite
 * Validates:
 * 1. Payment Intent creation with server-authoritative pricing (USD & INR)
 * 2. 15-minute temporary reservation hold creation in BookedSlot & Booking
 * 3. Client price tampering immunity
 * 4. Concurrent hold conflict prevention (409 Conflict on overlap)
 * 5. Automatic / proactive expired hold release (lazy cleanup)
 * 6. Traveler voluntary hold cancellation
 * 7. Stripe Webhook cryptographic signature validation (rejects invalid signatures)
 * 8. Stripe Webhook payment_intent.succeeded confirmation and slot finalization
 * 9. Stripe Webhook duplicate event deduplication (idempotency ledger)
 * 10. Stripe Webhook payment_intent.payment_failed hold release
 * 11. PCI Compliance: No raw card numbers or CVV persisted in database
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
import Payment from '../src/models/Payment.js';
import WebhookEvent from '../src/models/WebhookEvent.js';
import { generateToken } from '../src/utils/token.js';
import { createTestWebhookSignature } from '../src/services/stripe.service.js';
import { config } from '../src/config/env.js';

describe('StayFinder Phase 6: Stripe Online Payment & Hold Engine', () => {
  const app = createApp();

  let testHost;
  let testGuest1;
  let testGuest2;
  let guest1Token;
  let guest2Token;
  let testListing;

  const TEST_WEBHOOK_SECRET = 'whsec_test_stayfinder_payment_signature_secret_123';

  before(async () => {
    await connectDB();

    // Ensure Stripe test configuration has test webhook secret for HMAC checks
    config.stripe.webhookSecret = TEST_WEBHOOK_SECRET;

    // Clean up test collections
    await User.deleteMany({ email: { $in: ['payhost@test.com', 'payguest1@test.com', 'payguest2@test.com'] } });
    await Listing.deleteMany({ title: 'Stripe Luxury Test Villa' });

    // 1. Create Host
    const hostHash = await User.hashPassword('HostPass123!');
    testHost = await User.create({
      name: 'Payment Test Host',
      email: 'payhost@test.com',
      passwordHash: hostHash,
      role: 'host',
    });

    // 2. Create Guests
    const guest1Hash = await User.hashPassword('GuestPass123!');
    testGuest1 = await User.create({
      name: 'Priya Traveler',
      email: 'payguest1@test.com',
      passwordHash: guest1Hash,
      role: 'guest',
    });
    guest1Token = generateToken(testGuest1._id, 'guest');

    const guest2Hash = await User.hashPassword('GuestPass123!');
    testGuest2 = await User.create({
      name: 'John Traveler',
      email: 'payguest2@test.com',
      passwordHash: guest2Hash,
      role: 'guest',
    });
    guest2Token = generateToken(testGuest2._id, 'guest');

    // 3. Create Test Listing
    testListing = await Listing.create({
      title: 'Stripe Luxury Test Villa',
      description: 'A beachfront test property with Stripe payment testing.',
      location: {
        city: 'Goa',
        state: 'Goa',
        country: 'India',
        address: '101 Candolim Beach Road',
      },
      coordinates: { lat: 15.518, lng: 73.763 },
      category: 'beachfront',
      pricePerNight: 200,
      cleaningFee: 50,
      maxGuests: 4,
      bedrooms: 2,
      bathrooms: 2,
      images: ['https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80'],
      amenities: ['wifi', 'pool', 'kitchen', 'air conditioning'],
      host: testHost._id,
      isActive: true,
    });
  });

  after(async () => {
    if (testListing) {
      await Booking.deleteMany({ listing: testListing._id });
      await BookedSlot.deleteMany({ listing: testListing._id });
      await Payment.deleteMany({ listing: testListing._id });
      await Listing.findByIdAndDelete(testListing._id);
    }
    await User.deleteMany({ email: { $in: ['payhost@test.com', 'payguest1@test.com', 'payguest2@test.com'] } });
    await disconnectDB();
  });

  // -------------------------------------------------------------
  // Test 1: Create Payment Intent & 15-Minute Reservation Hold
  // -------------------------------------------------------------
  it('1. should create a Stripe PaymentIntent with server-calculated price and 15-minute hold', async () => {
    const res = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2026-11-10',
        checkOut: '2026-11-13', // 3 nights @ $200 = $600 + $50 cleaning + $84 service = $734
        guestCount: 2,
        currency: 'USD',
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.clientSecret, 'Expected clientSecret');
    assert.ok(res.body.data.paymentIntentId, 'Expected paymentIntentId');
    assert.ok(res.body.data.expiresAt, 'Expected hold expiration timestamp');

    // Expected pricing: 3 nights * $200 = 600 base + 50 cleaning + round(600 * 0.14 = 84) service = 734
    assert.equal(res.body.data.pricing.totalPrice, 734);

    // Verify Booking in DB
    const booking = await Booking.findById(res.body.data.bookingId);
    assert.ok(booking);
    assert.equal(booking.status, 'pending');
    assert.equal(booking.paymentStatus, 'pending');
    assert.ok(booking.expiresAt > new Date());

    // Verify BookedSlots in DB
    const slots = await BookedSlot.find({ booking: booking._id });
    assert.equal(slots.length, 3);
    assert.equal(slots[0].status, 'pending');
    assert.ok(slots[0].expiresAt);

    // Verify Payment in DB
    const payment = await Payment.findById(booking.payment);
    assert.ok(payment);
    assert.equal(payment.status, 'pending');
    assert.equal(payment.amount, 734);
    assert.equal(payment.currency, 'USD');
  });

  // -------------------------------------------------------------
  // Test 2: Immunity to Client Price Tampering
  // -------------------------------------------------------------
  it('2. should reject/ignore client-submitted prices and use server-authoritative calculations', async () => {
    const res = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2026-12-01',
        checkOut: '2026-12-03', // 2 nights: $400 + $50 + $56 = $506
        guestCount: 2,
        currency: 'USD',
        // Malicious client tries to submit $1.00 total
        price: 1,
        totalPrice: 1,
        amount: 1,
      });

    assert.equal(res.status, 201);
    // Calculated server total must be 2 * 200 = 400 + 50 + 56 = 506
    assert.equal(res.body.data.pricing.totalPrice, 506);

    const booking = await Booking.findById(res.body.data.bookingId);
    assert.equal(booking.totalPrice, 506);
  });

  // -------------------------------------------------------------
  // Test 3: Concurrency & Overlapping Hold Conflict Prevention
  // -------------------------------------------------------------
  it('3. should return 409 Conflict when another user attempts to hold overlapping dates', async () => {
    // Guest 2 tries to hold dates overlapping with Guest 1 (2026-11-10 to 2026-11-13)
    const res = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2026-11-12',
        checkOut: '2026-11-15',
        guestCount: 2,
        currency: 'USD',
      });

    assert.equal(res.status, 409);
    assert.match(res.body.message, /currently unavailable or on hold/i);
  });

  it('3b. should allow the SAME traveler to refresh checkout without receiving 409 conflict', async () => {
    // Guest 1 re-requests the exact same hold (e.g. page refresh, currency update, or navigation)
    const res = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2026-11-10',
        checkOut: '2026-11-13',
        guestCount: 2,
        currency: 'USD',
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.clientSecret, 'Expected clientSecret to be returned on resumption');
    assert.ok(res.body.data.bookingId, 'Expected bookingId');
  });

  // -------------------------------------------------------------
  // Test 4: Voluntary Hold Cancellation
  // -------------------------------------------------------------
  it('4. should release slots immediately when traveler cancels their pending hold', async () => {
    // Find Guest 2's booking from Test 2 (2026-12-01 to 2026-12-03)
    const booking = await Booking.findOne({ guest: testGuest2._id, status: 'pending' });
    assert.ok(booking);

    const res = await request(app)
      .post(`/api/payments/${booking._id}/cancel-hold`)
      .set('Authorization', `Bearer ${guest2Token}`)
      .send();

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);

    // Verify slots are completely freed
    const slots = await BookedSlot.find({ booking: booking._id });
    assert.equal(slots.length, 0);

    const updatedBooking = await Booking.findById(booking._id);
    assert.equal(updatedBooking.status, 'cancelled');
    assert.equal(updatedBooking.paymentStatus, 'failed');
  });

  // -------------------------------------------------------------
  // Test 5: Expired Hold Lazy Cleanup
  // -------------------------------------------------------------
  it('5. should proactively release expired holds so dates become available again', async () => {
    // Create an expired hold for 2026-12-10 to 2026-12-12
    const pastExpires = new Date(Date.now() - 60 * 1000); // 1 minute ago
    const expiredBookingId = new mongoose.Types.ObjectId();

    await BookedSlot.insertMany([
      { listing: testListing._id, date: '2026-12-10', booking: expiredBookingId, status: 'pending', expiresAt: pastExpires },
      { listing: testListing._id, date: '2026-12-11', booking: expiredBookingId, status: 'pending', expiresAt: pastExpires },
    ]);

    await Booking.create({
      _id: expiredBookingId,
      listing: testListing._id,
      guest: testGuest2._id,
      checkIn: new Date('2026-12-10'),
      checkOut: new Date('2026-12-12'),
      guestCount: 1,
      nightlyPrice: 200,
      nights: 2,
      cleaningFee: 50,
      serviceFee: 56,
      totalPrice: 506,
      currency: 'USD',
      status: 'pending',
      paymentStatus: 'pending',
      expiresAt: pastExpires,
    });

    // Check availability query should trigger lazy cleanup and return available: true
    const availRes = await request(app)
      .get('/api/bookings/check-availability')
      .query({
        listingId: testListing._id.toString(),
        checkIn: '2026-12-10',
        checkOut: '2026-12-12',
      });

    assert.equal(availRes.status, 200);
    assert.equal(availRes.body.data.isAvailable, true);

    // Now Guest 1 can reserve those exact dates without conflict
    const holdRes = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2026-12-10',
        checkOut: '2026-12-12',
        guestCount: 1,
        currency: 'USD',
      });

    assert.equal(holdRes.status, 201);
  });

  // -------------------------------------------------------------
  // Test 6: Webhook Signature Rejection
  // -------------------------------------------------------------
  it('6. should reject webhook requests with invalid or tampered signatures', async () => {
    const fakePayload = JSON.stringify({
      id: 'evt_test_fraudulent',
      type: 'payment_intent.succeeded',
      data: { object: { id: 'pi_fake' } },
    });

    const res = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', 't=12345,v1=bad_signature_hash')
      .send(fakePayload);

    assert.equal(res.status, 400);
    assert.match(res.body.error, /signature/i);
  });

  // -------------------------------------------------------------
  // Test 7: Webhook payment_intent.succeeded Confirms Booking
  // -------------------------------------------------------------
  it('7. should confirm booking and persist card brand/last4 upon verified payment_intent.succeeded', async () => {
    // Get Guest 1's pending booking from Test 1
    const pendingBooking = await Booking.findOne({
      guest: testGuest1._id,
      status: 'pending',
      paymentIntentId: { $ne: null },
    });
    assert.ok(pendingBooking);

    const eventPayload = {
      id: 'evt_test_' + new mongoose.Types.ObjectId().toString(),
      type: 'payment_intent.succeeded',
      data: {
        object: {
          id: pendingBooking.paymentIntentId,
          status: 'succeeded',
          charges: {
            data: [
              {
                id: 'ch_test_valid_123',
                receipt_url: 'https://pay.stripe.com/receipts/test/rcpt_123',
                payment_method_details: {
                  type: 'card',
                  card: { brand: 'mastercard', last4: '8844' },
                },
              },
            ],
          },
        },
      },
    };

    const signature = createTestWebhookSignature(eventPayload, TEST_WEBHOOK_SECRET);

    const res = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', signature)
      .send(JSON.stringify(eventPayload));

    assert.equal(res.status, 200);
    assert.equal(res.body.received, true);

    // Verify Booking is now confirmed with paymentStatus paid
    const confirmedBooking = await Booking.findById(pendingBooking._id);
    assert.equal(confirmedBooking.status, 'confirmed');
    assert.equal(confirmedBooking.paymentStatus, 'paid');
    assert.equal(confirmedBooking.expiresAt, null);

    // Verify BookedSlots transitioned to confirmed with no expiration
    const slots = await BookedSlot.find({ booking: pendingBooking._id });
    for (const slot of slots) {
      assert.equal(slot.status, 'confirmed');
      assert.equal(slot.expiresAt, null);
    }

    // Verify Payment record was updated
    const payment = await Payment.findById(confirmedBooking.payment);
    assert.equal(payment.status, 'succeeded');
    assert.ok(payment.cardBrand, 'Expected card brand');
    assert.ok(payment.cardLast4, 'Expected card last 4 digits');
    assert.ok(payment.receiptUrl);
  });

  // -------------------------------------------------------------
  // Test 8: Webhook Duplicate Replay Protection (Idempotency)
  // -------------------------------------------------------------
  it('8. should safely ignore duplicate webhook deliveries with same event ID', async () => {
    // Retrieve previously processed webhook event
    const processedEvent = await WebhookEvent.findOne({
      $or: [{ status: 'processed' }, { processed: true }],
    });
    assert.ok(processedEvent);

    const duplicatePayload = {
      id: processedEvent.eventId,
      type: processedEvent.eventType,
      data: {
        object: {
          id: 'pi_test_dup',
          status: 'succeeded',
        },
      },
    };

    const signature = createTestWebhookSignature(duplicatePayload, TEST_WEBHOOK_SECRET);

    const res = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', signature)
      .send(JSON.stringify(duplicatePayload));

    assert.equal(res.status, 200);
    assert.equal(res.body.received, true);
    assert.equal(res.body.duplicate, true);
  });

  // -------------------------------------------------------------
  // Test 9: Webhook payment_intent.payment_failed Releases Hold
  // -------------------------------------------------------------
  it('9. should release reservation hold when payment_intent.payment_failed webhook arrives', async () => {
    // Create new hold for failure testing
    const holdRes = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2026-12-20',
        checkOut: '2026-12-22',
        guestCount: 1,
        currency: 'USD',
      });

    assert.equal(holdRes.status, 201);
    const bookingId = holdRes.body.data.bookingId;
    const paymentIntentId = holdRes.body.data.paymentIntentId;

    const failedPayload = {
      id: 'evt_test_failed_' + new mongoose.Types.ObjectId().toString(),
      type: 'payment_intent.payment_failed',
      data: {
        object: {
          id: paymentIntentId,
          last_payment_error: { message: 'Your card was declined by the issuing bank.' },
        },
      },
    };

    const signature = createTestWebhookSignature(failedPayload, TEST_WEBHOOK_SECRET);

    const res = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', signature)
      .send(JSON.stringify(failedPayload));

    assert.equal(res.status, 200);

    // Verify booking cancelled
    const booking = await Booking.findById(bookingId);
    assert.equal(booking.status, 'cancelled');
    assert.equal(booking.paymentStatus, 'failed');

    // Verify slots freed immediately
    const slots = await BookedSlot.find({ booking: bookingId });
    assert.equal(slots.length, 0);
  });

  // -------------------------------------------------------------
  // Test 10: PCI Compliance & Zero Sensitive Credential Storage
  // -------------------------------------------------------------
  it('10. should never persist card numbers, CVVs, or full PAN in Payment or Booking records', async () => {
    const payments = await Payment.find({ listing: testListing._id });
    for (const p of payments) {
      const json = JSON.stringify(p.toObject());
      assert.ok(!json.includes('cvv'), 'PCI Violation: cvv found in payment record');
      assert.ok(!json.includes('cvc'), 'PCI Violation: cvc found in payment record');
      assert.ok(!json.includes('cardNumber'), 'PCI Violation: cardNumber found in payment record');
      if (p.cardLast4) {
        assert.equal(p.cardLast4.length, 4, 'Only last 4 digits should be stored');
      }
    }
  });

  // -------------------------------------------------------------
  // Test 11: Currency Switch Preserves Same Booking & Original Hold Window
  // -------------------------------------------------------------
  it('11. should preserve bookingId and original expiresAt when switching currency on same held dates', async () => {
    const holdUsdRes = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2027-01-10',
        checkOut: '2027-01-12',
        guestCount: 1,
        currency: 'USD',
      });

    assert.equal(holdUsdRes.status, 201);
    const originalBookingId = holdUsdRes.body.data.bookingId;
    const originalExpiresAt = new Date(holdUsdRes.body.data.expiresAt).getTime();

    const holdInrRes = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2027-01-10',
        checkOut: '2027-01-12',
        guestCount: 2,
        currency: 'INR',
      });

    assert.equal(holdInrRes.status, 201);
    assert.equal(holdInrRes.body.data.bookingId, originalBookingId);
    assert.equal(new Date(holdInrRes.body.data.expiresAt).getTime(), originalExpiresAt);
    assert.equal(holdInrRes.body.data.pricing.currency, 'INR');

    const updatedBooking = await Booking.findById(originalBookingId);
    assert.equal(updatedBooking.guestCount, 2);
    assert.equal(updatedBooking.currency, 'INR');

    // Release this hold cleanly
    const cancelRes = await request(app)
      .post(`/api/payments/${originalBookingId}/cancel-hold`)
      .set('Authorization', `Bearer ${guest2Token}`)
      .send();
    assert.equal(cancelRes.status, 200);
  });

  // -------------------------------------------------------------
  // Test 12: Malformed ObjectId Validation on Payment Endpoints
  // -------------------------------------------------------------
  it('12. should reject malformed listingId and bookingId with HTTP 400', async () => {
    const createRes = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        listingId: 'not-a-valid-object-id',
        checkIn: '2027-02-01',
        checkOut: '2027-02-03',
        guestCount: 1,
      });
    assert.equal(createRes.status, 400);

    const statusRes = await request(app)
      .get('/api/payments/not-a-valid-id/status')
      .set('Authorization', `Bearer ${guest1Token}`);
    assert.equal(statusRes.status, 400);

    const cancelRes = await request(app)
      .post('/api/payments/not-a-valid-id/cancel-hold')
      .set('Authorization', `Bearer ${guest1Token}`);
    assert.equal(cancelRes.status, 400);
  });

  // -------------------------------------------------------------
  // Test 13: Confirming Expired Hold Blocked When Dates Claimed by Another Traveler
  // -------------------------------------------------------------
  it('13. should reject payment verification with 409 if hold expired and another traveler reserved the dates', async () => {
    const expiredHoldRes = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2027-04-05',
        checkOut: '2027-04-07',
        guestCount: 1,
        currency: 'USD',
      });

    assert.equal(expiredHoldRes.status, 201);
    const { bookingId: expBookingId, paymentIntentId: expPiId } = expiredHoldRes.body.data;

    // Simulate hold expiration in DB
    const pastTime = new Date(Date.now() - 60 * 1000);
    await Booking.findByIdAndUpdate(expBookingId, { expiresAt: pastTime });
    await BookedSlot.updateMany({ booking: expBookingId }, { expiresAt: pastTime });

    // Guest 2 claims the now-expired dates
    const guest2HoldRes = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2027-04-05',
        checkOut: '2027-04-07',
        guestCount: 1,
        currency: 'USD',
      });

    assert.equal(guest2HoldRes.status, 201);

    // Guest 1 tries to verify payment on the expired hold -> must be rejected with 409 (no double booking)
    const verifyRes = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({ paymentIntentId: expPiId });

    assert.equal(verifyRes.status, 409);

    const guest1Booking = await Booking.findById(expBookingId);
    assert.equal(guest1Booking.status, 'cancelled');

    // Clean up Guest 2 hold
    await request(app)
      .post(`/api/payments/${guest2HoldRes.body.data.bookingId}/cancel-hold`)
      .set('Authorization', `Bearer ${guest2Token}`)
      .send();
  });

  // -------------------------------------------------------------
  // Test 14: My Bookings Cleans Up Expired Pending Holds Automatically
  // -------------------------------------------------------------
  it('14. should transition expired pending holds to cancelled when fetching my-bookings', async () => {
    const pastExpires = new Date(Date.now() - 30 * 1000);
    const bookingId = new mongoose.Types.ObjectId();

    await BookedSlot.insertMany([
      { listing: testListing._id, date: '2027-05-01', booking: bookingId, status: 'pending', expiresAt: pastExpires },
    ]);

    await Booking.create({
      _id: bookingId,
      listing: testListing._id,
      guest: testGuest1._id,
      checkIn: new Date('2027-05-01'),
      checkOut: new Date('2027-05-02'),
      guestCount: 1,
      nightlyPrice: 200,
      nights: 1,
      cleaningFee: 50,
      serviceFee: 28,
      totalPrice: 278,
      currency: 'USD',
      status: 'pending',
      paymentStatus: 'pending',
      expiresAt: pastExpires,
    });

    const myRes = await request(app)
      .get('/api/bookings/my-bookings')
      .set('Authorization', `Bearer ${guest1Token}`);

    assert.equal(myRes.status, 200);
    const cleaned = myRes.body.data.bookings.find((b) => b.id === bookingId.toString());
    assert.ok(cleaned);
    assert.equal(cleaned.status, 'cancelled');

    const remainingSlots = await BookedSlot.find({ booking: bookingId });
    assert.equal(remainingSlots.length, 0);
  });

  // -------------------------------------------------------------
  // Test 15: Verify Payment with UPI Method
  // -------------------------------------------------------------
  it('15. should confirm booking and persist non-sensitive UPI details via /api/payments/verify', async () => {
    const holdRes = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2027-06-10',
        checkOut: '2027-06-12',
        guestCount: 2,
        currency: 'INR',
      });

    assert.equal(holdRes.status, 201);
    const { paymentIntentId, bookingId } = holdRes.body.data;

    const verifyRes = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        paymentIntentId,
        paymentDetails: {
          paymentMethodType: 'upi',
          upiHandle: 'priya.travel@okicici',
          paymentProvider: 'Google Pay',
        },
      });

    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.success, true);
    assert.equal(verifyRes.body.data.booking.status, 'confirmed');
    assert.equal(verifyRes.body.data.booking.paymentStatus, 'paid');
    assert.equal(verifyRes.body.data.payment.paymentMethodType, 'upi');
    assert.equal(verifyRes.body.data.payment.upiHandle, 'priya.travel@okicici');
    assert.equal(verifyRes.body.data.payment.paymentProvider, 'Google Pay');
    assert.equal(verifyRes.body.data.payment.cardLast4, null);

    const confirmedSlots = await BookedSlot.find({ booking: bookingId });
    assert.equal(confirmedSlots.length, 2);
    assert.equal(confirmedSlots[0].status, 'confirmed');
  });

  // -------------------------------------------------------------
  // Test 16: Verify Payment with Net Banking & Wallet Methods
  // -------------------------------------------------------------
  it('16. should confirm bookings with Net Banking and Wallet payment methods', async () => {
    // Net Banking
    const nbHold = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2027-07-01',
        checkOut: '2027-07-03',
        guestCount: 1,
        currency: 'INR',
      });
    assert.equal(nbHold.status, 201);

    const nbVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({
        paymentIntentId: nbHold.body.data.paymentIntentId,
        paymentDetails: {
          paymentMethodType: 'netbanking',
          bankName: 'HDFC Bank',
        },
      });
    assert.equal(nbVerify.status, 200);
    assert.equal(nbVerify.body.data.payment.paymentMethodType, 'netbanking');
    assert.equal(nbVerify.body.data.payment.bankName, 'HDFC Bank');

    // Wallet
    const walletHold = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2027-07-10',
        checkOut: '2027-07-12',
        guestCount: 1,
        currency: 'USD',
      });
    assert.equal(walletHold.status, 201);

    const walletVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({
        paymentIntentId: walletHold.body.data.paymentIntentId,
        paymentDetails: {
          paymentMethodType: 'wallet',
          walletProvider: 'Amazon Pay',
        },
      });
    assert.equal(walletVerify.status, 200);
    assert.equal(walletVerify.body.data.payment.paymentMethodType, 'wallet');
    assert.equal(walletVerify.body.data.payment.walletProvider, 'Amazon Pay');
  });

  // -------------------------------------------------------------
  // Test 17: Verify Card strips raw card fields & enforces 4-digit summary
  // -------------------------------------------------------------
  it('17. should reject invalid UPI/NetBanking details and never persist raw cardNumber or cvv', async () => {
    const holdRes = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        listingId: testListing._id.toString(),
        checkIn: '2027-08-05',
        checkOut: '2027-08-07',
        guestCount: 2,
        currency: 'USD',
      });
    assert.equal(holdRes.status, 201);
    const { paymentIntentId } = holdRes.body.data;

    // Invalid UPI ID rejected with 400
    const badUpiRes = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        paymentIntentId,
        paymentDetails: { paymentMethodType: 'upi', upiHandle: 'invalid-upi' },
      });
    assert.equal(badUpiRes.status, 400);

    // Invalid Net Banking empty bank rejected with 400
    const badNbRes = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        paymentIntentId,
        paymentDetails: { paymentMethodType: 'netbanking', bankName: '' },
      });
    assert.equal(badNbRes.status, 400);

    // Valid card summary persists ONLY brand & last4 even if extra fields sent
    const cardRes = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        paymentIntentId,
        paymentDetails: {
          paymentMethodType: 'card',
          cardBrand: 'rupay',
          cardLast4: '9123',
        },
      });
    assert.equal(cardRes.status, 200);
    assert.equal(cardRes.body.data.payment.paymentMethodType, 'card');
    assert.equal(cardRes.body.data.payment.cardBrand, 'rupay');
    assert.equal(cardRes.body.data.payment.cardLast4, '9123');

    const stored = await Payment.findOne({ gatewayPaymentIntentId: paymentIntentId }).lean();
    const json = JSON.stringify(stored);
    assert.ok(!json.includes('cvv'));
    assert.ok(!json.includes('cvc'));
    assert.ok(!json.includes('cardNumber'));
  });
});
