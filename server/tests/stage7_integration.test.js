/**
 * StayFinder Stage 7 Full App Integration Test Suite
 * Validates complete end-to-end user journeys:
 * 1. Guest Journey: Browse -> Search -> Filter -> Listing Details -> Wishlist Guard -> Register -> Save
 * 2. Booking Journey: Check Availability -> Payment Intent (Hold) -> Verify (Confirm) -> Status -> My Trips -> Official Receipt
 * 3. Host Journey: Host Dashboard -> Create Listing -> Edit -> Unlist (Hide from public) -> Make Public
 * 4. Security & Role Isolation: Unauthorized routes, ownership enforcement, cross-user privacy
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import Listing from '../src/models/Listing.js';
import Booking from '../src/models/Booking.js';
import BookedSlot from '../src/models/BookedSlot.js';
import Payment from '../src/models/Payment.js';
import { generateToken } from '../src/utils/token.js';
import { createTestWebhookSignature } from '../src/services/stripe.service.js';
import { config } from '../src/config/env.js';

describe('Stage 7: Full Application Integration & User Journeys', () => {
  const app = createApp();

  let guestUser, guestToken;
  let otherGuest, otherGuestToken;
  let hostUser, hostToken;
  let adminUser, adminToken;
  let seedListing;
  let createdHostListing;
  let confirmedBookingId;
  let paymentIntentId;

  before(async () => {
    await connectDB();

    config.stripe.webhookSecret = 'whsec_stage7_test_secret_123';

    // Clean up test records
    await User.deleteMany({
      email: {
        $in: [
          'stage7_guest@test.com',
          'stage7_other@test.com',
          'stage7_host@test.com',
          'stage7_admin@test.com',
        ],
      },
    });
    await Listing.deleteMany({ title: { $regex: /^\[STAGE7-TEST\]/ } });

    const passHash = await User.hashPassword('Pass123456!');

    guestUser = await User.create({
      name: 'Stage 7 Traveler',
      email: 'stage7_guest@test.com',
      passwordHash: passHash,
      role: 'guest',
      bio: 'Traveler seeking authentic cultural stays',
    });
    guestToken = generateToken(guestUser._id, 'guest');

    otherGuest = await User.create({
      name: 'Other Traveler',
      email: 'stage7_other@test.com',
      passwordHash: passHash,
      role: 'guest',
    });
    otherGuestToken = generateToken(otherGuest._id, 'guest');

    hostUser = await User.create({
      name: 'Stage 7 Superhost',
      email: 'stage7_host@test.com',
      passwordHash: passHash,
      role: 'host',
      hostStatus: 'approved',
      bio: 'Professional host managing boutique chalets',
    });
    hostToken = generateToken(hostUser._id, 'host');

    adminUser = await User.create({
      name: 'Stage 7 Admin',
      email: 'stage7_admin@test.com',
      passwordHash: passHash,
      role: 'admin',
      hostStatus: 'approved',
    });
    adminToken = generateToken(adminUser._id, 'admin');

    seedListing = await Listing.create({
      title: '[STAGE7-TEST] Kyoto Bamboo Forest Ryokan',
      description: 'Traditional cedar machiya with private onsen bath and garden in Arashiyama.',
      host: hostUser._id,
      pricePerNight: 320,
      cleaningFee: 55,
      maxGuests: 4,
      capacity: 4,
      bedrooms: 2,
      beds: 3,
      bathrooms: 1.5,
      category: 'heritage',
      images: ['https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e'],
      amenities: ['Wifi', 'Hot tub', 'Kitchen', 'Air conditioning'],
      coordinates: { lat: 35.0116, lng: 135.6777 },
      location: {
        address: '1-1 Arashiyama',
        city: 'Kyoto',
        state: 'Kansai',
        country: 'Japan',
      },
      isActive: true,
    });
  });

  after(async () => {
    await User.deleteMany({
      email: {
        $in: [
          'stage7_guest@test.com',
          'stage7_other@test.com',
          'stage7_host@test.com',
          'stage7_admin@test.com',
        ],
      },
    });
    if (seedListing) {
      await Booking.deleteMany({ listing: seedListing._id });
      await BookedSlot.deleteMany({ listing: seedListing._id });
      await Payment.deleteMany({ booking: confirmedBookingId });
    }
    await Listing.deleteMany({ title: { $regex: /^\[STAGE7-TEST\]/ } });
    await disconnectDB();
  });

  // ==========================================
  // JOURNEY 1: GUEST EXPLORATION & WISHLIST
  // ==========================================
  describe('Journey 1: Guest Browse -> Search -> Filter -> Details -> Wishlist', () => {
    it('1.1 browses public active listings with pagination', async () => {
      const res = await request(app).get('/api/listings?limit=10');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data.listings));
      assert.ok(res.body.data.pagination);
    });

    it('1.2 searches by global destination name ("Kyoto")', async () => {
      const res = await request(app).get('/api/listings?location=Kyoto');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      const matches = res.body.data.listings.filter((l) =>
        l.title.includes('Kyoto Bamboo Forest')
      );
      assert.ok(matches.length > 0, 'Must find the Kyoto property');
    });

    it('1.3 filters by category, guest capacity, and price bounds', async () => {
      const res = await request(app).get(
        '/api/listings?category=heritage&guests=2&minPrice=200&maxPrice=500'
      );
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(
        res.body.data.listings.some((l) => l.title.includes('Kyoto Bamboo Forest'))
      );
    });

    it('1.4 retrieves property details with host profile and amenities', async () => {
      const res = await request(app).get(`/api/listings/${seedListing._id}`);
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.listing.title, '[STAGE7-TEST] Kyoto Bamboo Forest Ryokan');
      assert.ok(res.body.data.listing.host.name);
      assert.ok(res.body.data.listing.amenities.includes('Hot tub'));
    });

    it('1.5 prevents unauthenticated user from modifying server wishlist (HTTP 401)', async () => {
      const res = await request(app).post(`/api/wishlist/${seedListing._id}`);
      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
    });

    it('1.6 allows authenticated guest to save property to their wishlist in MongoDB', async () => {
      const res = await request(app)
        .post(`/api/wishlist/${seedListing._id}`)
        .set('Authorization', `Bearer ${guestToken}`);
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);

      // Verify in user's populated wishlist
      const getRes = await request(app)
        .get('/api/wishlist')
        .set('Authorization', `Bearer ${guestToken}`);
      assert.equal(getRes.status, 200);
      assert.ok(
        getRes.body.data.wishlist.some(
          (item) => (item._id || item.id).toString() === seedListing._id.toString()
        )
      );
    });
  });

  // ==========================================
  // JOURNEY 2: BOOKING, HOLD, PAYMENT & RECEIPTS
  // ==========================================
  describe('Journey 2: Availability -> Payment Intent (Hold) -> Confirmation -> My Trips -> Receipt', () => {
    const checkInStr = '2027-10-10';
    const checkOutStr = '2027-10-14';

    it('2.1 checks date availability and returns transparent server price calculation', async () => {
      const res = await request(app).get(
        `/api/bookings/check-availability?listingId=${seedListing._id}&checkIn=${checkInStr}&checkOut=${checkOutStr}`
      );
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.isAvailable, true);
      assert.equal(res.body.data.nights, 4);
      assert.ok(res.body.data.pricing.totalPrice > 0);
    });

    it('2.2 initiates payment intent and establishes 15-minute temporary reservation hold', async () => {
      const res = await request(app)
        .post('/api/payments/create-intent')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          listingId: seedListing._id.toString(),
          checkIn: checkInStr,
          checkOut: checkOutStr,
          guestCount: 2,
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data.clientSecret);
      assert.ok(res.body.data.bookingId);
      confirmedBookingId = res.body.data.bookingId;
      paymentIntentId = res.body.data.paymentIntentId;

      // Verify booking status is 'pending' with hold expiration
      const bookingDoc = await Booking.findById(confirmedBookingId);
      assert.equal(bookingDoc.status, 'pending');
      assert.ok(bookingDoc.expiresAt > new Date());
    });

    it('2.3 verifies payment and transitions booking to confirmed with booked slots', async () => {
      const eventPayload = {
        id: 'evt_test_stage7_' + Date.now(),
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: paymentIntentId,
            status: 'succeeded',
            charges: {
              data: [
                {
                  id: 'ch_test_stage7_123',
                  receipt_url: 'https://pay.stripe.com/receipts/test/rcpt_stage7',
                  payment_method_details: {
                    type: 'card',
                    card: { brand: 'visa', last4: '4242' },
                  },
                },
              ],
            },
          },
        },
      };

      const signature = createTestWebhookSignature(eventPayload, 'whsec_stage7_test_secret_123');

      const res = await request(app)
        .post('/api/payments/webhook')
        .set('Content-Type', 'application/json')
        .set('stripe-signature', signature)
        .send(JSON.stringify(eventPayload));

      assert.equal(res.status, 200);
      assert.equal(res.body.received, true);

      // Verify booking status is now confirmed
      const booking = await Booking.findById(confirmedBookingId);
      assert.equal(booking.status, 'confirmed');
      assert.equal(booking.paymentStatus, 'paid');

      // Verify BookedSlot entries were updated to confirmed
      const slots = await BookedSlot.find({ booking: confirmedBookingId });
      assert.equal(slots.length, 4, 'Must create 4 nightly slot records');
      for (const slot of slots) {
        assert.equal(slot.status, 'confirmed');
      }
    });

    it('2.4 retrieves reservation confirmation status via /api/payments/:bookingId/status', async () => {
      const res = await request(app)
        .get(`/api/payments/${confirmedBookingId}/status`)
        .set('Authorization', `Bearer ${guestToken}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.booking.status, 'confirmed');
      assert.ok(res.body.data.booking.listing);
    });

    it('2.5 displays confirmed reservation in traveler My Trips (/api/bookings/my-bookings)', async () => {
      const res = await request(app)
        .get('/api/bookings/my-bookings')
        .set('Authorization', `Bearer ${guestToken}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      const matches = res.body.data.bookings.filter(
        (b) => b.id.toString() === confirmedBookingId.toString()
      );
      assert.equal(matches.length, 1);
      assert.equal(matches[0].status, 'confirmed');
    });

    it('2.6 retrieves official itemized booking receipt via /api/bookings/:id', async () => {
      const res = await request(app)
        .get(`/api/bookings/${confirmedBookingId}`)
        .set('Authorization', `Bearer ${guestToken}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      const booking = res.body.data.booking;
      assert.equal(booking.status, 'confirmed');
      assert.ok(booking.listing.host.name);
      assert.ok(booking.guest.email);
      assert.ok(booking.nightlyPrice > 0);
      assert.ok(booking.totalPrice > 0);
    });
  });

  // ==========================================
  // JOURNEY 3: HOST DASHBOARD, CREATE & UNLIST
  // ==========================================
  describe('Journey 3: Host Dashboard -> Create Listing -> Edit -> Unlist -> Make Public', () => {
    it('3.1 retrieves host metrics and property reservations via /api/host/dashboard', async () => {
      const res = await request(app)
        .get('/api/host/dashboard')
        .set('Authorization', `Bearer ${hostToken}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data.financials);
      assert.ok(res.body.data.reservations);
      assert.ok(Array.isArray(res.body.data.properties));
    });

    it('3.2 creates a new accommodation listing via POST /api/listings', async () => {
      const res = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${hostToken}`)
        .send({
          title: '[STAGE7-TEST] Swiss Alps Matterhorn Chalet',
          description: 'Luxury ski-in timber chalet with private sauna and Matterhorn views.',
          category: 'cabin',
          pricePerNight: 450,
          cleaningFee: 75,
          maxGuests: 6,
          capacity: 6,
          bedrooms: 3,
          beds: 4,
          bathrooms: 2.5,
          images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
          amenities: ['Wifi', 'Sauna', 'Fireplace', 'Ski-in / ski-out'],
          coordinates: { lat: 45.9765, lng: 7.7491 },
          location: {
            address: 'Chaletweg 14',
            city: 'Zermatt',
            state: 'Valais',
            country: 'Switzerland',
          },
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data.listing);
      createdHostListing = res.body.data.listing;
      assert.equal(createdHostListing.approvalStatus, 'approved');
      assert.equal(createdHostListing.isActive, true);

      // Newly created listing is immediately discoverable in public search
      const publicSearch = await request(app).get('/api/listings?location=Zermatt');
      assert.equal(publicSearch.status, 200);
      assert.ok(
        publicSearch.body.data.listings.some(
          (l) => (l.id || l._id).toString() === (createdHostListing._id || createdHostListing.id).toString()
        )
      );
    });

    it('3.3 edits the listing details (updates price and description)', async () => {
      const res = await request(app)
        .put(`/api/listings/${createdHostListing._id || createdHostListing.id}`)
        .set('Authorization', `Bearer ${hostToken}`)
        .send({
          pricePerNight: 480,
          description: 'Updated luxury ski-in timber chalet with private sauna and Matterhorn views.',
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.listing.pricePerNight, 480);
    });

    it('3.4 unlists the property (sets isActive: false)', async () => {
      const res = await request(app)
        .put(`/api/listings/${createdHostListing._id || createdHostListing.id}`)
        .set('Authorization', `Bearer ${hostToken}`)
        .send({ isActive: false });

      assert.equal(res.status, 200);
      assert.equal(res.body.data.listing.isActive, false);

      // Verify unlisted property does NOT appear in public search results
      const publicSearch = await request(app).get('/api/listings?location=Zermatt');
      assert.equal(publicSearch.status, 200);
      const matches = publicSearch.body.data.listings.filter(
        (l) => (l.id || l._id).toString() === (createdHostListing._id || createdHostListing.id).toString()
      );
      assert.equal(matches.length, 0, 'Unlisted property must not appear publicly');
    });

    it('3.5 makes the property public again (sets isActive: true)', async () => {
      const res = await request(app)
        .put(`/api/listings/${createdHostListing._id || createdHostListing.id}`)
        .set('Authorization', `Bearer ${hostToken}`)
        .send({ isActive: true });

      assert.equal(res.status, 200);
      assert.equal(res.body.data.listing.isActive, true);

      // Verify property is discoverable again
      const publicSearch = await request(app).get('/api/listings?location=Zermatt');
      assert.equal(publicSearch.status, 200);
      const matches = publicSearch.body.data.listings.filter(
        (l) => (l.id || l._id).toString() === (createdHostListing._id || createdHostListing.id).toString()
      );
      assert.equal(matches.length, 1, 'Active property must appear in public search');
    });
  });

  // ==========================================
  // JOURNEY 4: SECURITY & CROSS-USER ISOLATION
  // ==========================================
  describe('Journey 4: Security, Role Restrictions & Cross-User Isolation', () => {
    it('4.1 blocks guest travelers from accessing host dashboard (HTTP 403 Forbidden)', async () => {
      const res = await request(app)
        .get('/api/host/dashboard')
        .set('Authorization', `Bearer ${guestToken}`);

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
    });

    it('4.2 prevents other guests from accessing private booking receipt (HTTP 403 Forbidden)', async () => {
      const res = await request(app)
        .get(`/api/bookings/${confirmedBookingId}`)
        .set('Authorization', `Bearer ${otherGuestToken}`);

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
    });

    it('4.3 prevents non-owner from updating a listing (HTTP 403 Forbidden)', async () => {
      const res = await request(app)
        .put(`/api/listings/${seedListing._id}`)
        .set('Authorization', `Bearer ${guestToken}`)
        .send({ title: 'Hacked Title' });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
    });
  });
});
