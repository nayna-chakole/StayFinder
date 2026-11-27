/**
 * StayFinder Phase 5 Test Suite
 * Validates:
 * 1. Verified Reviews & Ratings (eligibility, self-review guard, duplicates, aggregates)
 * 2. Persistent Wishlist (scoping, idempotency, removal, deleted listing resilience)
 * 3. Maps & Coordinates data integrity
 * 4. Host Dashboard & Reservations (role guard, host scoping, revenue estimates)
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
import Review from '../src/models/Review.js';
import { generateToken } from '../src/utils/token.js';

describe('StayFinder Phase 5: Reviews, Wishlist, Maps, & Host Dashboard Suite', () => {
  const app = createApp();

  let hostUser;
  let hostToken;
  let host2User;
  let host2Token;
  let guestUser;
  let guestToken;
  let unbookedUser;
  let unbookedToken;

  let hostListing;
  let host2Listing;
  let pastBooking;
  let futureBooking;

  before(async () => {
    await connectDB();

    // Clean up test data
    await User.deleteMany({
      email: { $in: ['p5host@test.com', 'p5host2@test.com', 'p5guest@test.com', 'p5unbooked@test.com'] },
    });

    // 1. Create Host 1
    const hostHash = await User.hashPassword('HostPass123!');
    hostUser = await User.create({
      name: 'Host One',
      email: 'p5host@test.com',
      passwordHash: hostHash,
      role: 'host',
    });
    hostToken = generateToken(hostUser._id, 'host');

    // 2. Create Host 2
    host2User = await User.create({
      name: 'Host Two',
      email: 'p5host2@test.com',
      passwordHash: hostHash,
      role: 'host',
    });
    host2Token = generateToken(host2User._id, 'host');

    // 3. Create Guest (has booked stays)
    const guestHash = await User.hashPassword('GuestPass123!');
    guestUser = await User.create({
      name: 'Verified Guest',
      email: 'p5guest@test.com',
      passwordHash: guestHash,
      role: 'guest',
    });
    guestToken = generateToken(guestUser._id, 'guest');

    // 4. Create Unbooked User (has never booked)
    unbookedUser = await User.create({
      name: 'Unbooked Traveler',
      email: 'p5unbooked@test.com',
      passwordHash: guestHash,
      role: 'guest',
    });
    unbookedToken = generateToken(unbookedUser._id, 'guest');

    // 5. Create Host 1's Listing
    hostListing = await Listing.create({
      title: 'Phase 5 Seaside Villa',
      description: 'Luxurious oceanfront retreat featuring private infinity pool and panoramic sunsets.',
      category: 'beachfront',
      location: {
        address: '10 Ocean Drive',
        city: 'Malibu',
        state: 'California',
        country: 'United States',
        postalCode: '90265',
      },
      coordinates: {
        lat: 34.0259,
        lng: -118.7798,
      },
      pricePerNight: 350,
      cleaningFee: 75,
      images: ['https://images.unsplash.com/photo-1512917774080-9991f1c4c750'],
      maxGuests: 6,
      host: hostUser._id,
    });

    // 6. Create Host 2's Listing
    host2Listing = await Listing.create({
      title: 'Host Two Modern Penthouse',
      description: 'Chic downtown penthouse with skyline views and rooftop access.',
      category: 'apartment',
      location: {
        address: '500 Grand Ave',
        city: 'Los Angeles',
        country: 'United States',
      },
      coordinates: {
        lat: 34.0522,
        lng: -118.2437,
      },
      pricePerNight: 280,
      images: ['https://images.unsplash.com/photo-1502672260266-1c1ef2d93688'],
      maxGuests: 4,
      host: host2User._id,
    });

    // 7. Create Completed / Past Booking for GuestUser on HostListing
    const pastCheckIn = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    const pastCheckOut = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
    pastBooking = await Booking.create({
      guest: guestUser._id,
      listing: hostListing._id,
      checkIn: pastCheckIn,
      checkOut: pastCheckOut,
      guestCount: 2,
      nightlyPrice: 350,
      nights: 5,
      cleaningFee: 75,
      serviceFee: 245,
      totalPrice: 2070,
      status: 'confirmed',
    });

    // 8. Create Future Booking for GuestUser on HostListing
    const futureCheckIn = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    const futureCheckOut = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);
    futureBooking = await Booking.create({
      guest: guestUser._id,
      listing: hostListing._id,
      checkIn: futureCheckIn,
      checkOut: futureCheckOut,
      guestCount: 2,
      nightlyPrice: 350,
      nights: 5,
      cleaningFee: 75,
      serviceFee: 245,
      totalPrice: 2070,
      status: 'confirmed',
    });
  });

  after(async () => {
    if (hostListing) {
      await Review.deleteMany({ listing: hostListing._id });
      await Booking.deleteMany({ listing: hostListing._id });
      await Listing.findByIdAndDelete(hostListing._id);
    }
    if (host2Listing) {
      await Booking.deleteMany({ listing: host2Listing._id });
      await Listing.findByIdAndDelete(host2Listing._id);
    }
    await User.deleteMany({
      email: { $in: ['p5host@test.com', 'p5host2@test.com', 'p5guest@test.com', 'p5unbooked@test.com'] },
    });
    await disconnectDB();
  });

  // ==========================================
  // MODULE 1: VERIFIED REVIEWS & RATINGS
  // ==========================================
  describe('1. Verified Reviews & Ratings', () => {
    it('1.1 should allow an eligible guest with a completed stay to submit a review', async () => {
      const res = await request(app)
        .post('/api/reviews')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          listingId: hostListing._id.toString(),
          bookingId: pastBooking._id.toString(),
          rating: 5,
          comment: 'Spectacular villa! The sunset views and amenities exceeded all expectations.',
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.review.rating, 5);
      assert.equal(res.body.data.stats.totalReviews, 1);
      assert.equal(res.body.data.stats.averageRating, 5);
    });

    it('1.2 should block non-guests who never stayed from submitting a review with HTTP 403', async () => {
      const res = await request(app)
        .post('/api/reviews')
        .set('Authorization', `Bearer ${unbookedToken}`)
        .send({
          listingId: hostListing._id.toString(),
          rating: 5,
          comment: 'Looks beautiful from the photos!',
        });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /not eligible/i);
    });

    it('1.3 should reject reviews for uncompleted future stays with HTTP 400', async () => {
      const res = await request(app)
        .post('/api/reviews')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          listingId: hostListing._id.toString(),
          bookingId: futureBooking._id.toString(),
          rating: 4,
          comment: 'Looking forward to staying here next month!',
        });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /checkout date has passed/i);
    });

    it('1.4 should reject duplicate reviews on the same reservation with HTTP 409 Conflict', async () => {
      const res = await request(app)
        .post('/api/reviews')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          listingId: hostListing._id.toString(),
          bookingId: pastBooking._id.toString(),
          rating: 4,
          comment: 'Trying to review my past stay a second time.',
        });

      assert.equal(res.status, 409);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /already been submitted/i);
    });

    it('1.5 should reject invalid ratings (< 1 or > 5) with HTTP 400 Bad Request', async () => {
      const res = await request(app)
        .post('/api/reviews')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          listingId: hostListing._id.toString(),
          rating: 6,
          comment: '6 stars would be impossible in a 1-5 scale.',
        });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
    });

    it('1.6 should forbid property hosts from reviewing their own listings with HTTP 403', async () => {
      const res = await request(app)
        .post('/api/reviews')
        .set('Authorization', `Bearer ${hostToken}`)
        .send({
          listingId: hostListing._id.toString(),
          rating: 5,
          comment: 'I am the host and I love my own property!',
        });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /hosts are not permitted/i);
    });

    it('1.7 should calculate accurate rating aggregates and star breakdown', async () => {
      const res = await request(app).get(`/api/reviews/listing/${hostListing._id}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.stats.totalReviews, 1);
      assert.equal(res.body.data.stats.averageRating, 5);
      assert.equal(res.body.data.stats.breakdown[5], 1);
      assert.equal(res.body.data.stats.breakdown[1], 0);
    });
  });

  // ==========================================
  // MODULE 2: PERSISTENT WISHLIST
  // ==========================================
  describe('2. Persistent Wishlist', () => {
    it('2.1 should allow authenticated user to save a property to their database wishlist', async () => {
      const res = await request(app)
        .post(`/api/wishlist/${hostListing._id}`)
        .set('Authorization', `Bearer ${guestToken}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);

      // Verify in database
      const user = await User.findById(guestUser._id);
      assert.ok(user.wishlist.some((id) => id.toString() === hostListing._id.toString()));
    });

    it('2.2 should prevent duplicate wishlist entries idempotently', async () => {
      const res = await request(app)
        .post(`/api/wishlist/${hostListing._id}`)
        .set('Authorization', `Bearer ${guestToken}`);

      assert.equal(res.status, 200);

      const user = await User.findById(guestUser._id);
      const occurrences = user.wishlist.filter(
        (id) => id.toString() === hostListing._id.toString()
      ).length;
      assert.equal(occurrences, 1);
    });

    it('2.3 should allow an authenticated user to remove a saved listing from their wishlist', async () => {
      const res = await request(app)
        .delete(`/api/wishlist/${hostListing._id}`)
        .set('Authorization', `Bearer ${guestToken}`);

      assert.equal(res.status, 200);

      const user = await User.findById(guestUser._id);
      assert.ok(!user.wishlist.some((id) => id.toString() === hostListing._id.toString()));
    });

    it("2.4 should strictly isolate wishlists so one user cannot access another user's saved stays", async () => {
      // Add listing to Guest's wishlist
      await request(app)
        .post(`/api/wishlist/${hostListing._id}`)
        .set('Authorization', `Bearer ${guestToken}`);

      // Unbooked user checks their wishlist
      const res = await request(app)
        .get('/api/wishlist')
        .set('Authorization', `Bearer ${unbookedToken}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.data.wishlist.length, 0);
    });

    it('2.5 should gracefully handle deleted listings in wishlist without throwing errors', async () => {
      // Create temporary listing, add to wishlist, then delete listing
      const tempListing = await Listing.create({
        title: 'Temporary Deleted Cottage',
        description: 'Short-lived property for testing graceful database cleanup resilience.',
        category: 'cabin',
        location: { address: '123 Ghost St', city: 'Salem', country: 'United States' },
        coordinates: { lat: 42.5195, lng: -70.8967 },
        pricePerNight: 100,
        images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
        maxGuests: 2,
        host: hostUser._id,
      });

      await request(app)
        .post(`/api/wishlist/${tempListing._id}`)
        .set('Authorization', `Bearer ${guestToken}`);

      // Delete listing directly from MongoDB
      await Listing.findByIdAndDelete(tempListing._id);

      // Fetch wishlist
      const res = await request(app)
        .get('/api/wishlist')
        .set('Authorization', `Bearer ${guestToken}`);

      assert.equal(res.status, 200);
      assert.ok(Array.isArray(res.body.data.wishlist));
      // No null elements
      res.body.data.wishlist.forEach((item) => assert.ok(item !== null && (item.id || item._id)));
    });
  });

  // ==========================================
  // MODULE 3: MAPS DATA & COORDINATES
  // ==========================================
  describe('3. Map Coordinates & Location Data', () => {
    it('3.1 should return valid coordinates for indexed listings', async () => {
      const res = await request(app).get(`/api/listings/${hostListing._id}`);
      assert.equal(res.status, 200);
      assert.equal(res.body.data.listing.coordinates.lat, 34.0259);
      assert.equal(res.body.data.listing.coordinates.lng, -118.7798);
    });

    it('3.2 should validate coordinate range constraints on Listing model', async () => {
      const invalidLat = new Listing({
        title: 'Invalid Latitude Retreat',
        description: 'Property with out of bounds latitude coordinate.',
        category: 'cabin',
        location: { address: 'North Pole', city: 'Arctic', country: 'Global' },
        coordinates: { lat: 150, lng: 0 }, // lat > 90 invalid
        pricePerNight: 150,
        images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
        maxGuests: 2,
        host: hostUser._id,
      });

      const err = await invalidLat.validate().catch((e) => e);
      assert.ok(err);
      assert.ok(err.errors['coordinates.lat']);
    });
  });

  // ==========================================
  // MODULE 4: HOST RESERVATIONS & REVENUE
  // ==========================================
  describe('4. Host Reservations & Revenue Dashboard', () => {
    it('4.1 should allow host to view only reservations for listings they own', async () => {
      const res = await request(app)
        .get('/api/host/bookings')
        .set('Authorization', `Bearer ${hostToken}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data.bookings.length >= 2);
      // All bookings belong to hostListing
      res.body.data.bookings.forEach((b) => {
        assert.equal(b.listing._id.toString(), hostListing._id.toString());
      });
    });

    it('4.2 should block non-host guests from accessing host endpoints with HTTP 403 Forbidden', async () => {
      const res = await request(app)
        .get('/api/host/bookings')
        .set('Authorization', `Bearer ${guestToken}`);

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /Forbidden.*host/i);
    });

    it("4.3 should not expose another host's bookings to Host 2", async () => {
      const res = await request(app)
        .get('/api/host/bookings')
        .set('Authorization', `Bearer ${host2Token}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.data.bookings.length, 0); // Host 2 has no bookings
    });

    it('4.4 should compute revenue summaries using defined booking-status rules', async () => {
      // Create a cancelled booking on hostListing to test cancellation revenue segregation
      await Booking.create({
        guest: guestUser._id,
        listing: hostListing._id,
        checkIn: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000),
        checkOut: new Date(Date.now() + 22 * 24 * 60 * 60 * 1000),
        guestCount: 2,
        nightlyPrice: 350,
        nights: 2,
        totalPrice: 800,
        status: 'cancelled',
      });

      const res = await request(app)
        .get('/api/host/dashboard')
        .set('Authorization', `Bearer ${hostToken}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);

      const fin = res.body.data.financials;
      assert.ok(fin.grossBookingValue > 0);
      assert.equal(fin.cancelledBookingValue, 800);
      // Net is calculated as 86% of gross booking value
      assert.equal(fin.netEstimatedBookingValue, Math.round(fin.grossBookingValue * 0.86));

      const resMeta = res.body.data.reservations;
      assert.equal(resMeta.cancelled, 1);
      assert.ok(resMeta.upcoming >= 1);
      assert.ok(resMeta.completed >= 1);
    });

    it("4.5 should forbid Host 2 from updating Host 1's listing with HTTP 403", async () => {
      const res = await request(app)
        .patch(`/api/listings/${hostListing._id}`)
        .set('Authorization', `Bearer ${host2Token}`)
        .send({ title: 'Tampered Title by Host 2' });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /Forbidden.*not.*host/i);

      // Verify title remained unchanged
      const unchanged = await Listing.findById(hostListing._id);
      assert.equal(unchanged.title, 'Phase 5 Seaside Villa');
    });

    it("4.6 should forbid Host 2 from deleting Host 1's listing with HTTP 403", async () => {
      const res = await request(app)
        .delete(`/api/listings/${hostListing._id}`)
        .set('Authorization', `Bearer ${host2Token}`);

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /Forbidden.*not.*host/i);

      // Verify listing still exists in database
      const stillExists = await Listing.findById(hostListing._id);
      assert.ok(stillExists);
    });

    it("4.7 should forbid Host 2 from toggling visibility/isActive of Host 1's listing with HTTP 403", async () => {
      const res = await request(app)
        .patch(`/api/listings/${hostListing._id}`)
        .set('Authorization', `Bearer ${host2Token}`)
        .send({ isActive: false });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /Forbidden.*not.*host/i);
    });

    it("4.8 should return HTTP 404 when updating non-existent listing ID", async () => {
      const nonExistentId = new mongoose.Types.ObjectId().toString();
      const res = await request(app)
        .patch(`/api/listings/${nonExistentId}`)
        .set('Authorization', `Bearer ${hostToken}`)
        .send({ title: 'Non Existent' });

      assert.equal(res.status, 404);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /not found/i);
    });

    it("4.9 should allow the authentic host owner to update listing visibility/isActive", async () => {
      const res = await request(app)
        .patch(`/api/listings/${hostListing._id}`)
        .set('Authorization', `Bearer ${hostToken}`)
        .send({ isActive: false });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.listing.isActive, false);

      // Restore to true
      await request(app)
        .patch(`/api/listings/${hostListing._id}`)
        .set('Authorization', `Bearer ${hostToken}`)
        .send({ isActive: true });
    });
  });
});
