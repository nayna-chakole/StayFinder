/**
 * StayFinder Direct Become-a-Host Flow & Pending Status Migration Test Suite
 * Tests:
 * 1. Complete flow: Guest -> Photo Upload -> Host Onboarding -> Host Dashboard -> Add Listing -> Publish/Edit -> Guest Booking
 * 2. Normal RBAC preserved: guests cannot access host dashboard or create listings before completing Become a Host
 * 3. Safe migration of existing pending host statuses (`migratePendingHostStatuses`) preserving existing hosts, intentionally unlisted listings, and bookings
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import createApp from '../src/app.js';
import User from '../src/models/User.js';
import HostApplication from '../src/models/HostApplication.js';
import Listing from '../src/models/Listing.js';
import Booking from '../src/models/Booking.js';
import { migratePendingHostStatuses } from '../src/services/hostMigration.service.js';
import { generateToken } from '../src/utils/token.js';

const VALID_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

describe('StayFinder: Direct Become-a-Host Onboarding & Pending Migration', () => {
  let mongoServer;
  let app;

  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    app = createApp();
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  describe('1. End-to-End Guest -> Become a Host -> Host Dashboard -> Add & Publish Listing Flow', () => {
    let userToken;
    let guestBookingToken;
    let firstListingId;
    let secondListingId;

    it('1.1 enforces normal RBAC before Become a Host (guest blocked from host dashboard & listing creation)', async () => {
      const regRes = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Flow Guest Traveler',
          email: 'flow_guest@stayfinder.test',
          password: 'Password123!',
          role: 'guest',
        });

      assert.equal(regRes.status, 201);
      assert.equal(regRes.body.data.user.role, 'guest');
      userToken = regRes.body.data.token;

      // Second guest for booking test later
      const guest2Res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Second Traveler',
          email: 'flow_booker@stayfinder.test',
          password: 'Password123!',
          role: 'guest',
        });
      assert.equal(guest2Res.status, 201);
      guestBookingToken = guest2Res.body.data.token;

      // Guest cannot access host dashboard before Become a Host
      const dashRes = await request(app)
        .get('/api/host/dashboard')
        .set('Authorization', `Bearer ${userToken}`);
      assert.equal(dashRes.status, 403);

      // Guest cannot create listing before Become a Host
      const listRes = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          title: 'Unauthorized Pre-Host Property',
          description: 'Must be blocked while user is still a guest.',
          pricePerNight: 120,
          category: 'villa',
          location: { city: 'Nice', country: 'France' },
        });
      assert.equal(listRes.status, 403);
    });

    it('1.2 uploads property photo, completes Become a Host onboarding, and activates host & listing immediately', async () => {
      const uploadRes = await request(app)
        .post('/api/host/upload-photos')
        .set('Authorization', `Bearer ${userToken}`)
        .attach('photos', VALID_PNG_BUFFER, 'beach-house.png');

      assert.equal(uploadRes.status, 200);
      const photoUrl = uploadRes.body.data.urls[0];
      assert.ok(photoUrl);

      const applyRes = await request(app)
        .post('/api/host/apply')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          propertyType: 'guesthouse',
          location: {
            address: '45 Palm Promenade',
            city: 'Santa Barbara',
            state: 'CA',
            country: 'United States',
            coordinates: { lat: 34.4208, lng: -119.6982 },
          },
          capacity: { maxGuests: 4, bedrooms: 2, beds: 2, bathrooms: 2 },
          amenities: ['WiFi', 'Kitchen', 'Free Parking'],
          images: [photoUrl],
          title: 'Santa Barbara Palm Courtyard Guesthouse',
          description: 'Bright sunlit courtyard guesthouse steps from the beach and local cafes.',
          houseRules: { checkInTime: '15:00', checkOutTime: '11:00', petsAllowed: false },
          cancellationPolicy: 'flexible',
          pricing: { pricePerNight: 215, cleaningFee: 40 },
          contactInfo: {
            fullName: 'Flow Guest Traveler',
            phone: '+1 805 555 0142',
            email: 'flow_guest@stayfinder.test',
          },
        });

      assert.equal(applyRes.status, 201);
      assert.equal(applyRes.body.success, true);
      assert.equal(applyRes.body.data.hostStatus, 'approved');
      assert.equal(applyRes.body.data.user.role, 'host');
      assert.equal(applyRes.body.data.listing.approvalStatus, 'approved');
      assert.equal(applyRes.body.data.listing.isActive, true);
      assert.equal(applyRes.body.data.listing.category, 'countryside');

      firstListingId = applyRes.body.data.listing.id || applyRes.body.data.listing._id;
      userToken = applyRes.body.data.token;
    });

    it('1.3 allows new host to access Host Dashboard immediately and add & publish another listing', async () => {
      const dashRes = await request(app)
        .get('/api/host/dashboard')
        .set('Authorization', `Bearer ${userToken}`);

      assert.equal(dashRes.status, 200);
      assert.equal(dashRes.body.success, true);
      assert.equal(dashRes.body.data.properties.length, 1);

      const addRes = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          title: 'Downtown Santa Barbara Loft',
          description: 'Stylish architectural loft with panoramic mountain views and fast WiFi.',
          category: 'apartment',
          location: {
            address: '210 State Street',
            city: 'Santa Barbara',
            state: 'CA',
            country: 'United States',
          },
          coordinates: { lat: 34.421, lng: -119.699 },
          pricePerNight: 180,
          cleaningFee: 30,
          maxGuests: 3,
          bedrooms: 1,
          beds: 2,
          bathrooms: 1,
          images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800&q=80'],
          amenities: ['WiFi', 'Air Conditioning'],
        });

      assert.equal(addRes.status, 201);
      secondListingId = addRes.body.data.listing.id || addRes.body.data.listing._id;
      assert.equal(addRes.body.data.listing.approvalStatus, 'approved');
      assert.equal(addRes.body.data.listing.isActive, true);

      // Edit, unlist, and re-publish without admin review
      const editRes = await request(app)
        .put(`/api/listings/${secondListingId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ pricePerNight: 195, isActive: false });
      assert.equal(editRes.status, 200);
      assert.equal(editRes.body.data.listing.pricePerNight, 195);
      assert.equal(editRes.body.data.listing.isActive, false);

      const republishRes = await request(app)
        .put(`/api/listings/${secondListingId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ isActive: true });
      assert.equal(republishRes.status, 200);
      assert.equal(republishRes.body.data.listing.isActive, true);

      // Immediately searchable & bookable by guests
      const searchRes = await request(app).get('/api/listings?location=Santa%20Barbara');
      assert.equal(searchRes.status, 200);
      assert.ok(
        searchRes.body.data.listings.some(
          (l) => String(l.id || l._id) === String(secondListingId)
        )
      );

      const holdRes = await request(app)
        .post('/api/payments/create-intent')
        .set('Authorization', `Bearer ${guestBookingToken}`)
        .send({
          listingId: String(firstListingId),
          checkIn: '2027-08-10',
          checkOut: '2027-08-13',
          guestCount: 2,
        });
      assert.equal(holdRes.status, 201);
      assert.ok(holdRes.body.data.bookingId);
    });

    it('1.4 publishes accommodations for all UI categories (city, luxury, mountains, heritage, unique, etc.) and uploaded local photos', async () => {
      const uploadRes = await request(app)
        .post('/api/host/upload-photos')
        .set('Authorization', `Bearer ${userToken}`)
        .attach('photos', VALID_PNG_BUFFER, 'mountain-cabin.png');
      assert.equal(uploadRes.status, 200);
      const uploadedPhotoPath = uploadRes.body.data.urls[0];

      const uiCategories = ['city', 'luxury', 'mountains', 'beachfront', 'heritage', 'countryside', 'unique', 'cabin'];
      for (const cat of uiCategories) {
        const res = await request(app)
          .post('/api/listings')
          .set('Authorization', `Bearer ${userToken}`)
          .send({
            title: `Publish ${cat} test accommodation`,
            description: `A spacious ${cat} stay ready for immediate publishing and guest booking.`,
            category: cat,
            location: {
              address: '100 Main St',
              city: 'Aspen',
              state: 'CO',
              country: 'United States',
            },
            coordinates: { lat: 39.1911, lng: -106.8175 },
            pricePerNight: 240,
            cleaningFee: 45,
            maxGuests: 4,
            bedrooms: 2,
            beds: 2,
            bathrooms: 1.5,
            images: [uploadedPhotoPath],
            amenities: ['Wifi', 'Kitchen'],
          });

        assert.equal(res.status, 201, `Expected 201 for category "${cat}", got ${res.status}: ${JSON.stringify(res.body)}`);
        assert.equal(res.body.data.listing.category, cat);
        assert.equal(res.body.data.listing.isActive, true);
        assert.equal(res.body.data.listing.approvalStatus, 'approved');
      }

      // Invalid category still rejected cleanly with 400 + errors[]
      const badRes = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          title: 'Invalid Category Stay',
          description: 'A spacious stay with an unsupported category for validation check.',
          category: 'spaceship',
          location: { address: '100 Main St', city: 'Aspen', country: 'United States' },
          coordinates: { lat: 39.1911, lng: -106.8175 },
          pricePerNight: 240,
          maxGuests: 4,
          images: [uploadedPhotoPath],
        });
      assert.equal(badRes.status, 400);
      assert.ok(Array.isArray(badRes.body.errors) && badRes.body.errors.length > 0);
    });
  });

  describe('2. Safe Database Migration of Existing Pending Host Statuses', () => {
    it('2.1 migrates pending users, applications, and pending listings while preserving intentionally unlisted listings and bookings', async () => {
      const passHash = await User.hashPassword('MigratePass123!');

      // Legacy pending guest applicant
      const pendingGuestApplicant = await User.create({
        name: 'Pending Guest Applicant',
        email: 'legacy_pending_guest@stayfinder.test',
        passwordHash: passHash,
        role: 'guest',
        hostStatus: 'pending',
        rejectionReason: 'Old pending note',
      });

      // Legacy pending host
      const pendingHost = await User.create({
        name: 'Legacy Pending Host',
        email: 'legacy_pending_host@stayfinder.test',
        passwordHash: passHash,
        role: 'host',
        hostStatus: 'pending',
      });

      // Existing approved host with an intentionally unlisted property
      const existingHost = await User.create({
        name: 'Established Host',
        email: 'established_host@stayfinder.test',
        passwordHash: passHash,
        role: 'host',
        hostStatus: 'approved',
      });

      // Pending listing created under old workflow
      const pendingListing = await Listing.create({
        title: 'Legacy Pending Cottage',
        description: 'Was stuck in pending administrator approval.',
        host: pendingHost._id,
        pricePerNight: 140,
        maxGuests: 4,
        category: 'cabin',
        images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
        coordinates: { lat: 34.8697, lng: -111.761 },
        location: { address: '101 Red Rock Rd', city: 'Sedona', country: 'USA' },
        isActive: false,
        approvalStatus: 'pending',
      });

      // Intentionally unlisted approved listing (must remain isActive: false)
      const intentionallyUnlisted = await Listing.create({
        title: 'Intentionally Unlisted Loft',
        description: 'Approved listing hidden manually by host.',
        host: existingHost._id,
        pricePerNight: 220,
        maxGuests: 2,
        category: 'apartment',
        images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
        coordinates: { lat: 30.2672, lng: -97.7431 },
        location: { address: '202 Congress Ave', city: 'Austin', country: 'USA' },
        isActive: false,
        approvalStatus: 'approved',
      });

      // Pending HostApplication
      const pendingApp = await HostApplication.create({
        applicant: pendingGuestApplicant._id,
        propertyType: 'villa',
        location: { address: '12 Canyon Dr', city: 'Sedona', country: 'USA' },
        capacity: { maxGuests: 4, bedrooms: 2, beds: 2, bathrooms: 2 },
        images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
        title: 'Legacy Pending Application Villa',
        description: 'Application waiting in legacy pending queue.',
        pricing: { pricePerNight: 190, cleaningFee: 25 },
        contactInfo: {
          fullName: 'Pending Guest Applicant',
          phone: '+1 555 000 1111',
          email: 'legacy_pending_guest@stayfinder.test',
        },
        createdListing: pendingListing._id,
        status: 'pending',
      });

      // Existing confirmed booking (must remain preserved)
      const existingBooking = await Booking.create({
        listing: intentionallyUnlisted._id,
        guest: pendingGuestApplicant._id,
        host: existingHost._id,
        checkIn: new Date('2027-09-01T15:00:00Z'),
        checkOut: new Date('2027-09-04T11:00:00Z'),
        nights: 3,
        guestCount: 2,
        nightlyPrice: 220,
        cleaningFee: 0,
        serviceFee: 92,
        totalPrice: 752,
        status: 'confirmed',
        paymentStatus: 'paid',
      });

      const summary = await migratePendingHostStatuses();
      assert.equal(summary.skipped, false);
      assert.ok(summary.updatedUsers >= 2);
      assert.ok(summary.updatedApplications >= 1);
      assert.ok(summary.updatedListings >= 1);

      // Verify pending guest became approved host
      const updatedApplicant = await User.findById(pendingGuestApplicant._id);
      assert.equal(updatedApplicant.role, 'host');
      assert.equal(updatedApplicant.hostStatus, 'approved');
      assert.equal(updatedApplicant.rejectionReason, '');

      // Verify pending host became approved
      const updatedHost = await User.findById(pendingHost._id);
      assert.equal(updatedHost.role, 'host');
      assert.equal(updatedHost.hostStatus, 'approved');

      // Verify pending application became approved
      const updatedApp = await HostApplication.findById(pendingApp._id);
      assert.equal(updatedApp.status, 'approved');

      // Verify pending listing became approved & active
      const updatedListing = await Listing.findById(pendingListing._id);
      assert.equal(updatedListing.approvalStatus, 'approved');
      assert.equal(updatedListing.isActive, true);

      // Verify intentionally unlisted approved listing stayed unlisted
      const preservedUnlisted = await Listing.findById(intentionallyUnlisted._id);
      assert.equal(preservedUnlisted.approvalStatus, 'approved');
      assert.equal(preservedUnlisted.isActive, false);

      // Verify existing booking was preserved untouched
      const preservedBooking = await Booking.findById(existingBooking._id);
      assert.equal(preservedBooking.status, 'confirmed');
      assert.equal(preservedBooking.paymentStatus, 'paid');

      // Verify migrated host can immediately access Host Dashboard & create a new listing
      const migratedToken = generateToken(updatedApplicant._id, 'host');
      const dashRes = await request(app)
        .get('/api/host/dashboard')
        .set('Authorization', `Bearer ${migratedToken}`);
      assert.equal(dashRes.status, 200);

      const newListRes = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${migratedToken}`)
        .send({
          title: 'Post-Migration Direct Listing',
          description: 'Created immediately by a migrated previously-pending host.',
          category: 'villa',
          location: { address: '99 Mesa Rd', city: 'Sedona', country: 'USA' },
          coordinates: { lat: 34.87, lng: -111.76 },
          pricePerNight: 210,
          maxGuests: 4,
          images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
        });
      assert.equal(newListRes.status, 201);
      assert.equal(newListRes.body.data.listing.approvalStatus, 'approved');
      assert.equal(newListRes.body.data.listing.isActive, true);

      // Idempotency check: second run finds zero remaining pending items
      const secondRun = await migratePendingHostStatuses();
      assert.equal(secondRun.updatedUsers, 0);
      assert.equal(secondRun.updatedApplications, 0);
      assert.equal(secondRun.updatedListings, 0);
    });
  });
});
