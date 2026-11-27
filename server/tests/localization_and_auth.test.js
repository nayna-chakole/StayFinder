/**
 * StayFinder Currency Localization, Guest Access, & Price Validation Test Suite
 * Validates:
 * 1. Currency conversion, INR base currency, and resilient exchange-rate API fallback
 * 2. Visitor locale / country detection (Indian users -> INR, International -> USD)
 * 3. Guest restrictions on protected endpoints (bookings, my-bookings, wishlist, host)
 * 4. Guest public access for browsing listings, details, availability checks, and reviews
 * 5. Server-authoritative booking price calculation & tampering immunity across currencies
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
import { getExchangeRates, convertCurrency, DEFAULT_FALLBACK_RATES } from '../src/services/currency.service.js';

describe('StayFinder Currency Localization & Guest Authentication Suite', () => {
  const app = createApp();

  let testHost, hostToken;
  let testGuest, guestToken;
  let sampleListing;

  before(async () => {
    await connectDB();

    // Clean up test users & listings
    await User.deleteMany({ email: { $in: ['loc_host@test.com', 'loc_guest@test.com'] } });
    await Listing.deleteMany({ title: { $regex: /^\[LOC-TEST\]/ } });

    const passHash = await User.hashPassword('Pass123456!');

    testHost = await User.create({
      name: 'Localization Host',
      email: 'loc_host@test.com',
      passwordHash: passHash,
      role: 'host',
    });
    hostToken = generateToken(testHost._id, 'host');

    testGuest = await User.create({
      name: 'Localization Guest',
      email: 'loc_guest@test.com',
      passwordHash: passHash,
      role: 'guest',
    });
    guestToken = generateToken(testGuest._id, 'guest');

    sampleListing = await Listing.create({
      title: '[LOC-TEST] Goa Heritage Seaside Villa',
      description: 'Exclusive heritage villa by the Arabian Sea with private swimming pool.',
      category: 'villa',
      location: {
        address: '123 Beach Road',
        city: 'Goa',
        state: 'Goa',
        country: 'India',
        postalCode: '403515',
      },
      coordinates: { lat: 15.2993, lng: 74.124 },
      pricePerNight: 250,
      baseCurrency: 'INR',
      cleaningFee: 50,
      images: ['https://images.unsplash.com/photo-1540555700478-4be289fbecef'],
      amenities: ['Pool', 'Wifi', 'Air conditioning', 'Kitchen'],
      maxGuests: 4,
      host: testHost._id,
    });
  });

  after(async () => {
    await User.deleteMany({ email: { $in: ['loc_host@test.com', 'loc_guest@test.com'] } });
    if (sampleListing) {
      await Booking.deleteMany({ listing: sampleListing._id });
      await BookedSlot.deleteMany({ listing: sampleListing._id });
      await Listing.deleteMany({ _id: sampleListing._id });
    }
    await disconnectDB();
  });

  // ==========================================
  // MODULE 1: CURRENCY CONVERSION & LOCALIZATION
  // ==========================================
  describe('1. Currency Localization & Exchange Rate Resilience', () => {
    it('1.1 should fetch exchange rates with fallback resilience', async () => {
      const res = await request(app).get('/api/currency/rates');
      assert.equal(res.status, 200);
      assert.ok(res.body.success);
      assert.ok(res.body.data.rates.INR >= 70, 'INR rate should be reasonable');
      assert.equal(res.body.data.base, 'USD');
    });

    it('1.2 should detect Indian visitors and default to INR', async () => {
      // Test CF-IPCountry header
      const resCF = await request(app)
        .get('/api/currency/detect')
        .set('cf-ipcountry', 'IN');
      assert.equal(resCF.status, 200);
      assert.equal(resCF.body.data.defaultCurrency, 'INR');
      assert.equal(resCF.body.data.code, 'IN');

      // Test Accept-Language en-IN
      const resLang = await request(app)
        .get('/api/currency/detect')
        .set('accept-language', 'en-IN,en;q=0.9');
      assert.equal(resLang.status, 200);
      assert.equal(resLang.body.data.defaultCurrency, 'INR');

      // Test explicit country query param
      const resQuery = await request(app).get('/api/currency/detect?country=IN');
      assert.equal(resQuery.status, 200);
      assert.equal(resQuery.body.data.defaultCurrency, 'INR');
    });

    it('1.3 should detect international visitors and default to USD', async () => {
      const resUS = await request(app)
        .get('/api/currency/detect')
        .set('cf-ipcountry', 'US');
      assert.equal(resUS.status, 200);
      assert.equal(resUS.body.data.defaultCurrency, 'USD');
      assert.equal(resUS.body.data.code, 'US');

      const resUK = await request(app)
        .get('/api/currency/detect')
        .set('cf-ipcountry', 'GB');
      assert.equal(resUK.status, 200);
      assert.equal(resUK.body.data.defaultCurrency, 'USD');
    });

    it('1.4 should convert amounts accurately between USD and INR', async () => {
      const res = await request(app).get('/api/currency/convert?amount=100&from=USD&to=INR');
      assert.equal(res.status, 200);
      assert.ok(res.body.success);
      const converted = res.body.data.convertedAmount;
      const rate = res.body.data.rate;
      assert.equal(converted, Math.round(100 * rate));
    });

    it('1.5 should handle exchange-rate API failures with guaranteed fallback rates', async () => {
      // Test conversion helper with custom fallback rate
      const inrAmount = convertCurrency(100, 'USD', 'INR', 86.5);
      assert.equal(inrAmount, 8650);

      const usdAmount = convertCurrency(8650, 'INR', 'USD', 86.5);
      assert.equal(usdAmount, 100);

      // Verify default fallback rates definition
      assert.equal(DEFAULT_FALLBACK_RATES.USD, 1);
      assert.equal(DEFAULT_FALLBACK_RATES.INR, 86.5);
    });
  });

  // ==========================================
  // MODULE 2: GUEST ACCESS & AUTHENTICATION GUARDS
  // ==========================================
  describe('2. Guest Access & Protected Endpoint Guards', () => {
    it('2.1 allows unauthenticated guests to browse properties and destination search', async () => {
      const res = await request(app).get('/api/listings');
      assert.equal(res.status, 200);
      assert.ok(res.body.success);
      assert.ok(Array.isArray(res.body.data.listings));
    });

    it('2.2 allows unauthenticated guests to view property details, photos, and amenities', async () => {
      const res = await request(app).get(`/api/listings/${sampleListing._id}`);
      assert.equal(res.status, 200);
      assert.ok(res.body.success);
      assert.equal(res.body.data.listing.title, sampleListing.title);
      assert.ok(res.body.data.listing.amenities.includes('Pool'));
    });

    it('2.3 allows unauthenticated guests to check date availability and calculate pricing', async () => {
      const res = await request(app).get('/api/bookings/check-availability').query({
        listingId: sampleListing._id.toString(),
        checkIn: '2027-08-01',
        checkOut: '2027-08-05',
        guests: 2,
      });
      assert.equal(res.status, 200);
      assert.ok(res.body.success);
      assert.equal(res.body.data.isAvailable, true);
      assert.ok(res.body.data.pricing.totalPrice > 0);
    });

    it('2.4 rejects unauthenticated booking creation requests with HTTP 401', async () => {
      const res = await request(app).post('/api/bookings').send({
        listingId: sampleListing._id.toString(),
        checkIn: '2027-08-10',
        checkOut: '2027-08-14',
        guestCount: 2,
      });
      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /authentication required/i);
    });

    it('2.5 rejects unauthenticated access to My Trips with HTTP 401', async () => {
      const res = await request(app).get('/api/bookings/my-bookings');
      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
    });

    it('2.6 rejects unauthenticated wishlist retrieval with HTTP 401', async () => {
      const res = await request(app).get('/api/wishlist');
      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
    });

    it('2.7 rejects unauthenticated wishlist additions with HTTP 401', async () => {
      const res = await request(app).post(`/api/wishlist/${sampleListing._id}`);
      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
    });

    it('2.8 rejects unauthenticated host dashboard access with HTTP 401', async () => {
      const res = await request(app).get('/api/host/dashboard');
      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
    });
  });

  // ==========================================
  // MODULE 3: SERVER-AUTHORITATIVE PRICING & PRICE TAMPERING IMMUNITY
  // ==========================================
  describe('3. Authoritative Pricing Calculation & Multi-Currency Snapshots', () => {
    it('3.1 calculates authoritative pricing from listing model and rejects client price tampering', async () => {
      // 3 nights: Aug 20 - Aug 23.
      // Listing: pricePerNight = 250, cleaningFee = 50.
      // Base: 3 * 250 = 750.
      // Service fee: 14% of 750 = 105.
      // Total: 750 + 50 + 105 = 905.
      const maliciousPayload = {
        listingId: sampleListing._id.toString(),
        checkIn: '2027-08-20',
        checkOut: '2027-08-23',
        guestCount: 2,
        totalPrice: 1.0, // Malicious client attempt to pay $1
        nightlyPrice: 0.5,
        cleaningFee: 0,
        serviceFee: 0,
      };

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${guestToken}`)
        .send(maliciousPayload);

      assert.equal(res.status, 201);
      const booking = res.body.data.booking;
      assert.equal(booking.nights, 3);
      assert.equal(booking.nightlyPrice, 250);
      assert.equal(booking.cleaningFee, 50);
      assert.equal(booking.serviceFee, 105);
      assert.equal(booking.totalPrice, 905, 'Total price must match server calculation, ignoring tampering');
      assert.notEqual(booking.totalPrice, 1.0, 'Tampered price must be rejected');
    });

    it('3.2 captures INR and USD total price snapshots on confirmed bookings', async () => {
      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          listingId: sampleListing._id.toString(),
          checkIn: '2027-08-25',
          checkOut: '2027-08-27', // 2 nights
          guestCount: 2,
          currency: 'INR',
        });

      assert.equal(res.status, 201);
      const booking = res.body.data.booking;
      assert.equal(booking.currency, 'INR');
      assert.ok(booking.totalPriceINR > 0);
      assert.ok(booking.totalPriceUSD > 0);
      assert.ok(booking.exchangeRate >= 70);

      // Verify that totalPriceINR equals totalPrice * exchangeRate
      const expectedINR = Math.round(booking.totalPrice * booking.exchangeRate);
      assert.equal(booking.totalPriceINR, expectedINR);
    });

    it('3.3 preserves baseCurrency on Listing schema', async () => {
      const listing = await Listing.findById(sampleListing._id);
      assert.ok(listing);
      assert.equal(listing.baseCurrency, 'INR');
    });
  });

  describe('4. Destination Category Navigation Tests', () => {
    it('4.1 filters properties for City Stays (city / apartment aliases)', async () => {
      const res = await request(app).get('/api/listings?category=city');
      assert.equal(res.status, 200);
      assert.ok(res.body.success);
      assert.ok(Array.isArray(res.body.data.listings));
      for (const listing of res.body.data.listings) {
        assert.ok(
          ['city', 'apartment', 'room'].includes(listing.category),
          `Listing category ${listing.category} must be in city alias group`
        );
      }
    });

    it('4.2 filters properties for Luxury (luxury / villa / mansion aliases)', async () => {
      const res = await request(app).get('/api/listings?category=luxury');
      assert.equal(res.status, 200);
      assert.ok(res.body.success);
      assert.ok(Array.isArray(res.body.data.listings));
      for (const listing of res.body.data.listings) {
        assert.ok(
          ['luxury', 'villa', 'mansion'].includes(listing.category),
          `Listing category ${listing.category} must be in luxury alias group`
        );
      }
    });

    it('4.3 filters properties for Mountains (mountains / cabin aliases)', async () => {
      const res = await request(app).get('/api/listings?category=mountains');
      assert.equal(res.status, 200);
      assert.ok(res.body.success);
      assert.ok(Array.isArray(res.body.data.listings));
      for (const listing of res.body.data.listings) {
        assert.ok(
          ['mountains', 'cabin'].includes(listing.category),
          `Listing category ${listing.category} must be in mountains alias group`
        );
      }
    });

    it('4.4 filters properties for Beachfront (beachfront / beach / lakefront aliases)', async () => {
      const res = await request(app).get('/api/listings?category=beachfront');
      assert.equal(res.status, 200);
      assert.ok(res.body.success);
      assert.ok(Array.isArray(res.body.data.listings));
      for (const listing of res.body.data.listings) {
        assert.ok(
          ['beachfront', 'beach', 'lakefront'].includes(listing.category),
          `Listing category ${listing.category} must be in beachfront alias group`
        );
      }
    });
  });

  // ==========================================
  // MODULE 5: GLOBAL MARKETPLACE INVENTORY & INTERNATIONAL SEARCH AUDIT
  // ==========================================
  describe('5. Global Marketplace Inventory & International Search Audit', () => {
    before(async () => {
      const { seedDatabase } = await import('../src/scripts/seed.js');
      await seedDatabase();
    });

    it('5.1 verifies international properties have valid locations, coordinates, images, and amenities', async () => {
      const { SAMPLE_LISTINGS } = await import('../src/scripts/seed.js');
      assert.ok(SAMPLE_LISTINGS.length >= 27, `Expected at least 27 listings, found ${SAMPLE_LISTINGS.length}`);

      for (const item of SAMPLE_LISTINGS) {
        // Valid location
        assert.ok(item.location.city, `City missing in ${item.title}`);
        assert.ok(item.location.country, `Country missing in ${item.title}`);
        assert.ok(item.location.address, `Address missing in ${item.title}`);

        // Valid coordinates
        assert.ok(typeof item.coordinates.lat === 'number', `Latitude invalid in ${item.title}`);
        assert.ok(typeof item.coordinates.lng === 'number', `Longitude invalid in ${item.title}`);
        assert.ok(item.coordinates.lat >= -90 && item.coordinates.lat <= 90);
        assert.ok(item.coordinates.lng >= -180 && item.coordinates.lng <= 180);

        // Valid images & amenities
        assert.ok(Array.isArray(item.images) && item.images.length >= 1, `Images missing in ${item.title}`);
        assert.ok(Array.isArray(item.amenities) && item.amenities.length >= 3, `Amenities missing in ${item.title}`);

        // Valid pricing & guest capacity
        assert.ok(item.pricePerNight > 0, `Price invalid in ${item.title}`);
        assert.ok(item.maxGuests >= 1, `Guests invalid in ${item.title}`);
      }
    });

    it('5.2 verifies search works across international destinations and Indian cities', async () => {
      const destinationsToTest = [
        // India
        { query: 'Goa', expectedCountry: 'India' },
        { query: 'Manali', expectedCountry: 'India' },
        { query: 'Jaipur', expectedCountry: 'India' },
        { query: 'Mumbai', expectedCountry: 'India' },
        // International
        { query: 'Paris', expectedCountry: 'France' },
        { query: 'Bali', expectedCountry: 'Indonesia' },
        { query: 'Tokyo', expectedCountry: 'Japan' },
        { query: 'Dubai', expectedCountry: 'United Arab Emirates' },
        { query: 'London', expectedCountry: 'United Kingdom' },
        { query: 'Rome', expectedCountry: 'Italy' },
        { query: 'Bangkok', expectedCountry: 'Thailand' },
        { query: 'Singapore', expectedCountry: 'Singapore' },
        { query: 'Istanbul', expectedCountry: 'Turkey' },
        { query: 'Maldives', expectedCountry: 'Maldives' },
        { query: 'Aspen', expectedCountry: 'United States' },
        { query: 'Zermatt', expectedCountry: 'Switzerland' },
      ];

      for (const dest of destinationsToTest) {
        const res = await request(app).get(`/api/listings?location=${encodeURIComponent(dest.query)}`);
        assert.equal(res.status, 200);
        assert.ok(res.body.success);
        assert.ok(
          res.body.data.listings.length > 0,
          `Search for destination "${dest.query}" should return at least 1 property`
        );
        const match = res.body.data.listings.some(
          (l) =>
            l.location.country.toLowerCase().includes(dest.expectedCountry.toLowerCase()) ||
            l.location.city.toLowerCase().includes(dest.query.toLowerCase())
        );
        assert.ok(match, `Property for "${dest.query}" should match country ${dest.expectedCountry}`);
      }
    });

    it('5.3 verifies every single category in CategoryBar returns matching listings', async () => {
      const categories = [
        'city',
        'luxury',
        'mountains',
        'beachfront',
        'heritage',
        'countryside',
        'unique',
        'cabin',
      ];

      for (const cat of categories) {
        const res = await request(app).get(`/api/listings?category=${cat}`);
        assert.equal(res.status, 200);
        assert.ok(res.body.success);
        assert.ok(
          res.body.data.listings.length > 0,
          `Category "${cat}" must return at least one real property`
        );
      }
    });

    it('5.4 verifies international listing distribution by country', async () => {
      const res = await request(app).get('/api/listings?limit=50');
      assert.equal(res.status, 200);
      assert.ok(res.body.success);

      const countryCounts = {};
      for (const l of res.body.data.listings) {
        const c = l.location.country;
        countryCounts[c] = (countryCounts[c] || 0) + 1;
      }

      // Assert that multiple international countries are represented
      assert.ok(countryCounts['India'] >= 11, 'India properties must be >= 11');
      assert.ok(countryCounts['United States'] >= 3, 'US properties must be >= 3');
      assert.ok(countryCounts['Japan'] >= 2, 'Japan properties must be >= 2');
      assert.ok(countryCounts['United Kingdom'] >= 2, 'UK properties must be >= 2');
      assert.ok(countryCounts['France'] >= 1, 'France properties must be >= 1');
      assert.ok(countryCounts['Indonesia'] >= 1, 'Indonesia properties must be >= 1');
      assert.ok(countryCounts['United Arab Emirates'] >= 1, 'UAE properties must be >= 1');
      assert.ok(countryCounts['Italy'] >= 1, 'Italy properties must be >= 1');
      assert.ok(countryCounts['Switzerland'] >= 1, 'Switzerland properties must be >= 1');
      assert.ok(countryCounts['Maldives'] >= 1, 'Maldives properties must be >= 1');
      assert.ok(countryCounts['Thailand'] >= 1, 'Thailand properties must be >= 1');
      assert.ok(countryCounts['Singapore'] >= 1, 'Singapore properties must be >= 1');
      assert.ok(countryCounts['Turkey'] >= 1, 'Turkey properties must be >= 1');
    });
  });
});


