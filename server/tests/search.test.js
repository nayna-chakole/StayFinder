/**
 * StayFinder Search & Destination Discovery Test Suite
 * Tests:
 * 1. Location search across Indian destinations (Goa, Manali, Jaipur)
 * 2. Location search across International destinations (Bali, Paris, Tokyo)
 * 3. Multi-token / phrase search queries ("Goa, India", "Paris, France")
 * 4. Guest capacity filtering (excludes properties with capacity < requested)
 * 5. Price filtering (minPrice and maxPrice bounds)
 * 6. Category alias mapping (e.g., "mountains", "luxury", "beachfront")
 * 7. Date availability exclusion (excludes listings booked via Booking or BookedSlot)
 * 8. Back-to-back reservation availability (check-in on previous check-out date is permitted)
 * 9. Non-matching query returns HTTP 200 with 0 count and clean pagination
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
import { generateToken } from '../src/utils/token.js';

describe('StayFinder Search & Destination Discovery Test Suite', () => {
  const app = createApp();

  let testHost;
  let testGuest;
  let goaListing;
  let manaliListing;
  let parisListing;
  let baliListing;
  let tokyoListing;
  let londonListing;
  let usaListing;
  let unlistedListing;

  before(async () => {
    await connectDB();

    // Clean up test users & listings
    await User.deleteMany({ email: { $in: ['searchhost@test.com', 'searchguest@test.com'] } });
    await Listing.deleteMany({ title: { $regex: /^\[SEARCH-TEST\]/ } });

    // Create Host
    const hostHash = await User.hashPassword('HostPass123!');
    testHost = await User.create({
      name: 'Search Host',
      email: 'searchhost@test.com',
      passwordHash: hostHash,
      role: 'host',
    });

    // Create Guest
    const guestHash = await User.hashPassword('GuestPass123!');
    testGuest = await User.create({
      name: 'Search Guest',
      email: 'searchguest@test.com',
      passwordHash: guestHash,
      role: 'guest',
    });

    // Seed test listings
    goaListing = await Listing.create({
      title: '[SEARCH-TEST] Sun-Kissed Villa by Candolim Beach',
      description: 'Stunning luxury villa in North Goa with private infinity pool and private garden.',
      host: testHost._id,
      pricePerNight: 220,
      cleaningFee: 50,
      maxGuests: 6,
      capacity: 6,
      bedrooms: 3,
      beds: 3,
      bathrooms: 3,
      category: 'beachfront',
      images: ['https://images.unsplash.com/photo-1540555700478-4be289fbecef'],
      amenities: ['Pool', 'Wifi', 'Kitchen', 'Air conditioning'],
      coordinates: { lat: 15.5152, lng: 73.7681 },
      location: {
        address: 'Aguada Siolim Road',
        city: 'Goa',
        state: 'Goa',
        country: 'India',
      },
    });

    manaliListing = await Listing.create({
      title: '[SEARCH-TEST] Cedar Pine Alpine Chalet',
      description: 'Cozy timber chalet overlooking snowy Himalayan peaks and Apple Orchards.',
      host: testHost._id,
      pricePerNight: 120,
      cleaningFee: 40,
      maxGuests: 4,
      capacity: 4,
      bedrooms: 2,
      beds: 2,
      bathrooms: 2,
      category: 'mountains',
      images: ['https://images.unsplash.com/photo-1502784444187-359ac186c5bb'],
      amenities: ['Fireplace', 'Wifi', 'Mountain view', 'Heating'],
      coordinates: { lat: 32.253, lng: 77.175 },
      location: {
        address: 'Old Manali Village',
        city: 'Manali',
        state: 'Himachal Pradesh',
        country: 'India',
      },
    });

    parisListing = await Listing.create({
      title: '[SEARCH-TEST] Haussmannian Elegance near Eiffel',
      description: 'Chic Parisian apartment in the 7th arrondissement with direct Eiffel Tower balcony views.',
      host: testHost._id,
      pricePerNight: 350,
      cleaningFee: 80,
      maxGuests: 2,
      capacity: 2,
      bedrooms: 1,
      beds: 1,
      bathrooms: 1,
      category: 'luxury',
      images: ['https://images.unsplash.com/photo-1502602898657-3e91760cbb34'],
      amenities: ['Eiffel view', 'Wifi', 'Elevator', 'Kitchen'],
      coordinates: { lat: 48.8584, lng: 2.2945 },
      location: {
        address: 'Avenue de la Bourdonnais',
        city: 'Paris',
        state: 'Île-de-France',
        country: 'France',
      },
    });

    baliListing = await Listing.create({
      title: '[SEARCH-TEST] Bamboo Sanctuary Eco Villa',
      description: 'Open-air bamboo architecture nestled inside tropical rice terraces of Ubud.',
      host: testHost._id,
      pricePerNight: 180,
      cleaningFee: 45,
      maxGuests: 4,
      capacity: 4,
      bedrooms: 2,
      beds: 2,
      bathrooms: 2,
      category: 'unique',
      images: ['https://images.unsplash.com/photo-1537996194471-e657df975ab4'],
      amenities: ['Private pool', 'Wifi', 'Breakfast included', 'Garden view'],
      coordinates: { lat: -8.5069, lng: 115.2625 },
      location: {
        address: 'Jalan Raya Sayan',
        city: 'Bali',
        state: 'Bali',
        country: 'Indonesia',
      },
    });

    tokyoListing = await Listing.create({
      title: '[SEARCH-TEST] Shinjuku Neon Horizon Penthouse',
      description: 'Architectural penthouse overlooking Tokyo neon skyline with hinoki soaking bath.',
      host: testHost._id,
      pricePerNight: 340,
      cleaningFee: 70,
      maxGuests: 3,
      capacity: 3,
      bedrooms: 1,
      beds: 2,
      bathrooms: 1.5,
      category: 'city',
      images: ['https://images.unsplash.com/photo-1503899036084-c55cdd92da26'],
      amenities: ['Skyline view', 'Wifi', 'Elevator'],
      coordinates: { lat: 35.6938, lng: 139.7034 },
      location: {
        address: 'Kabukicho 2-Chome',
        city: 'Tokyo',
        state: 'Kanto',
        country: 'Japan',
      },
    });

    londonListing = await Listing.create({
      title: '[SEARCH-TEST] Victorian Townhouse Garden Suite',
      description: 'Classic red-brick London Victorian townhouse with private walled garden in Kensington.',
      host: testHost._id,
      pricePerNight: 380,
      cleaningFee: 75,
      maxGuests: 4,
      capacity: 4,
      bedrooms: 2,
      beds: 2,
      bathrooms: 2,
      category: 'heritage',
      images: ['https://images.unsplash.com/photo-1513635269975-59663e0ac1ad'],
      amenities: ['Private garden', 'Wifi', 'Fireplace'],
      coordinates: { lat: 51.4988, lng: -0.1812 },
      location: {
        address: "Queen's Gate Gardens",
        city: 'London',
        state: 'Greater London',
        country: 'United Kingdom',
      },
    });

    usaListing = await Listing.create({
      title: '[SEARCH-TEST] Aspen Mountain Ski Chalet',
      description: 'Luxury ski-in timber chalet in Aspen Colorado with private sauna and mountain vistas.',
      host: testHost._id,
      pricePerNight: 500,
      cleaningFee: 90,
      maxGuests: 8,
      capacity: 8,
      bedrooms: 4,
      beds: 5,
      bathrooms: 4,
      category: 'cabin',
      images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
      amenities: ['Ski-in / ski-out', 'Wifi', 'Hot tub', 'Fireplace'],
      coordinates: { lat: 39.1911, lng: -106.8175 },
      location: {
        address: 'Hunter Creek Road',
        city: 'Aspen',
        state: 'Colorado',
        country: 'United States',
      },
    });

    unlistedListing = await Listing.create({
      title: '[SEARCH-TEST] Secret Unlisted Property',
      description: 'Private unlisted retreat that must never be visible to the general public.',
      host: testHost._id,
      pricePerNight: 999,
      maxGuests: 2,
      capacity: 2,
      isActive: false,
      images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb'],
      coordinates: { lat: 0, lng: 0 },
      location: {
        address: 'Secret St',
        city: 'Secret City',
        state: 'Secret State',
        country: 'Secret Land',
      },
    });

    // Create a confirmed booking on goaListing for June 10-15, 2027
    const checkInDate = new Date('2027-06-10');
    const checkOutDate = new Date('2027-06-15');

    const booking = await Booking.create({
      listing: goaListing._id,
      guest: testGuest._id,
      checkIn: checkInDate,
      checkOut: checkOutDate,
      guestCount: 2,
      nightlyPrice: 220,
      nights: 5,
      cleaningFee: 50,
      serviceFee: 154,
      totalPrice: 1304,
      status: 'confirmed',
    });

    // Populate BookedSlot records for atomic slot checking
    const slots = [];
    const cur = new Date(checkInDate);
    while (cur < checkOutDate) {
      slots.push({
        listing: goaListing._id,
        date: new Date(cur),
        booking: booking._id,
      });
      cur.setDate(cur.getDate() + 1);
    }
    await BookedSlot.insertMany(slots);
  });

  after(async () => {
    // Cleanup test data
    await User.deleteMany({ email: { $in: ['searchhost@test.com', 'searchguest@test.com'] } });
    if (goaListing) {
      await Booking.deleteMany({ listing: goaListing._id });
      await BookedSlot.deleteMany({ listing: goaListing._id });
    }
    await Listing.deleteMany({ title: { $regex: /^\[SEARCH-TEST\]/ } });
    await disconnectDB();
  });

  describe('1. Location & Destination Search', () => {
    it('1.1 finds Indian properties by city name ("Goa")', async () => {
      const res = await request(app).get('/api/listings?location=Goa');
      assert.equal(res.status, 200);
      assert.ok(res.body.success);
      const titles = res.body.data.listings.map((l) => l.title);
      assert.ok(titles.some((t) => t.includes('Candolim Beach')));
    });

    it('1.2 finds Indian properties by mountain hill station ("Manali")', async () => {
      const res = await request(app).get('/api/listings?location=Manali');
      assert.equal(res.status, 200);
      assert.ok(res.body.success);
      const titles = res.body.data.listings.map((l) => l.title);
      assert.ok(titles.some((t) => t.includes('Cedar Pine Alpine Chalet')));
    });

    it('1.3 finds International destinations ("Paris", "Bali", "Tokyo", "London")', async () => {
      const resParis = await request(app).get('/api/listings?location=Paris');
      assert.equal(resParis.status, 200);
      assert.ok(resParis.body.data.listings.length > 0);
      assert.ok(resParis.body.data.listings.some((l) => l.location.city.toLowerCase() === 'paris'));

      const resBali = await request(app).get('/api/listings?location=Bali');
      assert.equal(resBali.status, 200);
      assert.ok(resBali.body.data.listings.length > 0);
      assert.ok(resBali.body.data.listings.some((l) => l.location.city.toLowerCase() === 'bali'));

      const resTokyo = await request(app).get('/api/listings?location=Tokyo');
      assert.equal(resTokyo.status, 200);
      assert.ok(resTokyo.body.data.listings.length > 0);
      assert.ok(resTokyo.body.data.listings.some((l) => l.location.city.toLowerCase() === 'tokyo'));

      const resLondon = await request(app).get('/api/listings?location=London');
      assert.equal(resLondon.status, 200);
      assert.ok(resLondon.body.data.listings.length > 0);
      assert.ok(resLondon.body.data.listings.some((l) => l.location.city.toLowerCase() === 'london'));
    });

    it('1.4 matches multi-token / phrase searches ("Goa, India", "Paris, France", "London, United Kingdom")', async () => {
      const resGoa = await request(app).get('/api/listings?location=Goa,%20India');
      assert.equal(resGoa.status, 200);
      assert.ok(resGoa.body.data.listings.some((l) => l.location.city.toLowerCase() === 'goa'));

      const resParis = await request(app).get('/api/listings?location=Paris,%20France');
      assert.equal(resParis.status, 200);
      assert.ok(resParis.body.data.listings.some((l) => l.location.city.toLowerCase() === 'paris'));

      const resLondon = await request(app).get('/api/listings?location=London,%20United%20Kingdom');
      assert.equal(resLondon.status, 200);
      assert.ok(resLondon.body.data.listings.some((l) => l.location.city.toLowerCase() === 'london'));
    });

    it('1.5 searches destinations across India, USA, UK, Japan and Europe', async () => {
      // 1. India
      const resIndia = await request(app).get('/api/listings?location=India');
      assert.equal(resIndia.status, 200);
      assert.ok(resIndia.body.data.listings.length >= 2);
      assert.ok(resIndia.body.data.listings.some((l) => l.location.country.toLowerCase() === 'india'));

      // 2. USA / United States
      const resUsa = await request(app).get('/api/listings?location=USA');
      assert.equal(resUsa.status, 200);
      assert.ok(resUsa.body.data.listings.length > 0);
      assert.ok(resUsa.body.data.listings.some((l) => l.location.country.toLowerCase() === 'united states'));

      const resUnitedStates = await request(app).get('/api/listings?location=United%20States');
      assert.equal(resUnitedStates.status, 200);
      assert.ok(resUnitedStates.body.data.listings.some((l) => l.location.country.toLowerCase() === 'united states'));

      // 3. UK / United Kingdom
      const resUk = await request(app).get('/api/listings?location=UK');
      assert.equal(resUk.status, 200);
      assert.ok(resUk.body.data.listings.length > 0);
      assert.ok(resUk.body.data.listings.some((l) => l.location.country.toLowerCase() === 'united kingdom'));

      // 4. Japan
      const resJapan = await request(app).get('/api/listings?location=Japan');
      assert.equal(resJapan.status, 200);
      assert.ok(resJapan.body.data.listings.length > 0);
      assert.ok(resJapan.body.data.listings.some((l) => l.location.country.toLowerCase() === 'japan'));

      // 5. Europe (matches France, United Kingdom, etc.)
      const resEurope = await request(app).get('/api/listings?location=Europe');
      assert.equal(resEurope.status, 200);
      assert.ok(resEurope.body.data.listings.length >= 2);
      const europeanCountries = ['france', 'united kingdom', 'italy', 'switzerland', 'turkey'];
      assert.ok(
        resEurope.body.data.listings.some((l) =>
          europeanCountries.includes(l.location.country.toLowerCase())
        )
      );
    });
  });

  describe('2. Guest Capacity & Price Filtering', () => {
    it('2.1 filters by guest count capacity (guests=5 excludes 2-guest and 4-guest properties)', async () => {
      const res = await request(app).get('/api/listings?guests=5');
      assert.equal(res.status, 200);
      const listings = res.body.data.listings;

      // All returned listings must have capacity >= 5
      for (const l of listings) {
        assert.ok(l.capacity >= 5 || l.maxGuests >= 5, `Listing ${l.title} capacity must be >= 5`);
      }
      // Paris listing (capacity 2) and Manali (capacity 4) must NOT be returned
      const ids = listings.map((l) => (l.id || l._id).toString());
      assert.ok(!ids.includes(parisListing._id.toString()));
      assert.ok(!ids.includes(manaliListing._id.toString()));
      // Goa listing (capacity 6) MUST be returned
      assert.ok(ids.includes(goaListing._id.toString()));
    });

    it('2.2 filters by price bounds (minPrice and maxPrice)', async () => {
      const res = await request(app).get('/api/listings?minPrice=100&maxPrice=150');
      assert.equal(res.status, 200);
      const listings = res.body.data.listings;

      for (const l of listings) {
        assert.ok(
          l.pricePerNight >= 100 && l.pricePerNight <= 150,
          `Listing ${l.title} price ${l.pricePerNight} out of range [100, 150]`
        );
      }
      const ids = listings.map((l) => (l.id || l._id).toString());
      assert.ok(ids.includes(manaliListing._id.toString()), 'Manali ($120) must be included');
      assert.ok(!ids.includes(parisListing._id.toString()), 'Paris ($350) must be excluded');
    });
  });

  describe('3. Category Filtering & Aliases', () => {
    it('3.1 filters by category with aliases ("mountains" and "luxury")', async () => {
      const resMountains = await request(app).get('/api/listings?category=mountains');
      assert.equal(resMountains.status, 200);
      const mountainIds = resMountains.body.data.listings.map((l) => (l.id || l._id).toString());
      assert.ok(mountainIds.includes(manaliListing._id.toString()));

      const resLuxury = await request(app).get('/api/listings?category=luxury');
      assert.equal(resLuxury.status, 200);
      const luxuryIds = resLuxury.body.data.listings.map((l) => (l.id || l._id).toString());
      assert.ok(luxuryIds.includes(parisListing._id.toString()));
    });
  });

  describe('4. Date Availability Exclusion in Search', () => {
    it('4.1 excludes a property whose dates are booked during requested range', async () => {
      // Goa listing is booked June 10-15, 2027.
      // Search for June 11-14, 2027 should exclude Goa listing
      const res = await request(app).get(
        `/api/listings?location=Goa&checkIn=2027-06-11&checkOut=2027-06-14`
      );
      assert.equal(res.status, 200);
      const listings = res.body.data.listings;
      const ids = listings.map((l) => (l.id || l._id).toString());
      assert.ok(
        !ids.includes(goaListing._id.toString()),
        'Goa listing must be excluded when booked for June 11-14'
      );
    });

    it('4.2 allows back-to-back check-in on the exact check-out day (hotel convention)', async () => {
      // Booking ends June 15, 2027. A guest checking in June 15 and checking out June 18 is permitted!
      const res = await request(app).get(
        `/api/listings?location=Goa&checkIn=2027-06-15&checkOut=2027-06-18`
      );
      assert.equal(res.status, 200);
      const listings = res.body.data.listings;
      const ids = listings.map((l) => (l.id || l._id).toString());
      assert.ok(
        ids.includes(goaListing._id.toString()),
        'Goa listing should be available for check-in on June 15 (checkout day of prior booking)'
      );
    });

    it('4.3 allows checkout on the exact check-in day (hotel convention)', async () => {
      // Booking starts June 10, 2027. A guest checking in June 7 and checking out June 10 is permitted!
      const res = await request(app).get(
        `/api/listings?location=Goa&checkIn=2027-06-07&checkOut=2027-06-10`
      );
      assert.equal(res.status, 200);
      const listings = res.body.data.listings;
      const ids = listings.map((l) => (l.id || l._id).toString());
      assert.ok(
        ids.includes(goaListing._id.toString()),
        'Goa listing should be available for check-out on June 10 (checkin day of prior booking)'
      );
    });
  });

  describe('5. Clean Empty Search Response', () => {
    it('5.1 returns HTTP 200 with 0 count when no properties match destination', async () => {
      const res = await request(app).get('/api/listings?location=NonExistentMoonColony999');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.pagination.total, 0);
      assert.deepEqual(res.body.data.listings, []);
      assert.ok(res.body.data.pagination.page === 1);
    });
  });

  describe('6. Advanced Amenity Filters', () => {
    it('6.1 filters by single amenity (Pool includes Goa and excludes Manali)', async () => {
      const res = await request(app).get('/api/listings?amenities=Pool');
      assert.equal(res.status, 200);
      const listings = res.body.data.listings;
      const ids = listings.map((l) => (l.id || l._id).toString());
      assert.ok(ids.includes(goaListing._id.toString()), 'Goa listing with Pool should be included');
      assert.ok(!ids.includes(manaliListing._id.toString()), 'Manali listing without Pool should be excluded');
    });

    it('6.2 filters by multiple amenities simultaneously (Wifi,Pool includes Goa and excludes Manali)', async () => {
      const res = await request(app).get('/api/listings?amenities=Wifi,Pool');
      assert.equal(res.status, 200);
      const listings = res.body.data.listings;
      const ids = listings.map((l) => (l.id || l._id).toString());
      assert.ok(ids.includes(goaListing._id.toString()), 'Goa listing with both Wifi and Pool should be included');
      assert.ok(!ids.includes(manaliListing._id.toString()), 'Manali listing lacking Pool should be excluded');
    });

    it('6.3 supports array and comma-separated amenity syntax', async () => {
      const res = await request(app).get('/api/listings?amenities=Wifi&amenities=Kitchen');
      assert.equal(res.status, 200);
      const listings = res.body.data.listings;
      const ids = listings.map((l) => (l.id || l._id).toString());
      assert.ok(ids.includes(goaListing._id.toString()), 'Goa listing with Wifi and Kitchen should be included');
    });
  });

  describe('7. Sorting and Property Type Filtering', () => {
    it('7.1 sorts listings by price low to high (price_asc)', async () => {
      const res = await request(app).get('/api/listings?sort=price_asc');
      assert.equal(res.status, 200);
      const prices = res.body.data.listings.map((l) => l.pricePerNight);
      for (let i = 0; i < prices.length - 1; i++) {
        assert.ok(prices[i] <= prices[i + 1], `Price ${prices[i]} must be <= ${prices[i + 1]}`);
      }
    });

    it('7.2 sorts listings by price high to low (price_desc)', async () => {
      const res = await request(app).get('/api/listings?sort=price_desc');
      assert.equal(res.status, 200);
      const prices = res.body.data.listings.map((l) => l.pricePerNight);
      for (let i = 0; i < prices.length - 1; i++) {
        assert.ok(prices[i] >= prices[i + 1], `Price ${prices[i]} must be >= ${prices[i + 1]}`);
      }
    });
  });

  describe('8. Public Visibility & Unlisted Properties Guard', () => {
    it('8.1 unlisted properties (isActive=false) never appear in public search results', async () => {
      const res = await request(app).get('/api/listings');
      assert.equal(res.status, 200);
      const ids = res.body.data.listings.map((l) => (l.id || l._id).toString());
      assert.ok(!ids.includes(unlistedListing._id.toString()), 'Unlisted property must never appear in public listings');
    });

    it('8.2 unlisted properties return HTTP 404 when requested anonymously by ID', async () => {
      const res = await request(app).get(`/api/listings/${unlistedListing._id}`);
      assert.equal(res.status, 404);
      assert.equal(res.body.success, false);
    });

    it('8.3 authentic host owner can view/preview their own unlisted property', async () => {
      const hostToken = generateToken(testHost._id, 'host');
      const res = await request(app)
        .get(`/api/listings/${unlistedListing._id}`)
        .set('Authorization', `Bearer ${hostToken}`);
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.listing.title, '[SEARCH-TEST] Secret Unlisted Property');
    });
  });
});
