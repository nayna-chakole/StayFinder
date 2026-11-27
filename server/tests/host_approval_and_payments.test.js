/**
 * StayFinder Host Onboarding, Role Access & Migration Verification Suite
 * Validates:
 * 1. Host registration immediately sets hostStatus to 'approved'
 * 2. Regular users cannot tamper with hostStatus directly (HTTP 403)
 * 3. Guest upgrade to host immediately sets hostStatus to 'approved'
 * 4. Newly registered/upgraded hosts and legacy pending-status hosts can create & publish listings immediately without admin approval
 * 5. Non-admins cannot access admin endpoints (HTTP 403)
 * 6. Admin endpoints remain operational for admins
 * 7. Legacy/approved hosts continue to work seamlessly
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import Listing from '../src/models/Listing.js';
import { generateToken } from '../src/utils/token.js';

describe('StayFinder: Direct Host Activation & Listing Publication', () => {
  const app = createApp();

  let adminUser;
  let adminToken;
  let legacyApprovedHost;
  let legacyHostToken;
  let guestUser;
  let guestToken;
  let legacyPendingHostUser;
  let legacyPendingHostToken;

  before(async () => {
    await connectDB();

    await User.deleteMany({
      email: {
        $in: [
          'testadmin@stayfinder.dev',
          'legacyhost@stayfinder.dev',
          'travelerguest@stayfinder.dev',
          'pendingapplicant@stayfinder.dev',
          'regtesthost@stayfinder.dev',
        ],
      },
    });

    // 1. Create Admin
    const adminPass = await User.hashPassword('AdminPass123!');
    adminUser = await User.create({
      name: 'Test Administrator',
      email: 'testadmin@stayfinder.dev',
      passwordHash: adminPass,
      role: 'admin',
    });
    adminToken = generateToken(adminUser._id, 'admin');

    // 2. Create Approved Host
    const hostPass = await User.hashPassword('HostPass123!');
    legacyApprovedHost = await User.create({
      name: 'Approved Superhost',
      email: 'legacyhost@stayfinder.dev',
      passwordHash: hostPass,
      role: 'host',
      hostStatus: 'approved',
    });
    legacyHostToken = generateToken(legacyApprovedHost._id, 'host');

    // 3. Create Standard Guest
    const guestPass = await User.hashPassword('GuestPass123!');
    guestUser = await User.create({
      name: 'Traveler Guest',
      email: 'travelerguest@stayfinder.dev',
      passwordHash: guestPass,
      role: 'guest',
      hostStatus: 'none',
    });
    guestToken = generateToken(guestUser._id, 'guest');

    // 4. Simulate Legacy Pending Host record
    const pendingPass = await User.hashPassword('PendingPass123!');
    legacyPendingHostUser = await User.create({
      name: 'Legacy Pending Host',
      email: 'pendingapplicant@stayfinder.dev',
      passwordHash: pendingPass,
      role: 'host',
      hostStatus: 'pending',
    });
    legacyPendingHostToken = generateToken(legacyPendingHostUser._id, 'host');
  });

  after(async () => {
    await Listing.deleteMany({
      host: { $in: [legacyApprovedHost._id, legacyPendingHostUser._id, guestUser._id, adminUser._id] },
    });
    await User.deleteMany({
      email: {
        $in: [
          'testadmin@stayfinder.dev',
          'legacyhost@stayfinder.dev',
          'travelerguest@stayfinder.dev',
          'pendingapplicant@stayfinder.dev',
          'regtesthost@stayfinder.dev',
        ],
      },
    });
    await disconnectDB();
  });

  it('1. should register a new host immediately with hostStatus: "approved"', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'New Host Applicant',
        email: 'regtesthost@stayfinder.dev',
        password: 'Password123!',
        role: 'host',
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.role, 'host');
    assert.equal(res.body.data.user.hostStatus, 'approved');

    const created = await User.findOne({ email: 'regtesthost@stayfinder.dev' });
    assert.ok(created);
    assert.equal(created.hostStatus, 'approved');
  });

  it('2. should reject direct hostStatus tampering via updateProfile with HTTP 403', async () => {
    const res = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${legacyPendingHostToken}`)
      .send({
        hostStatus: 'approved',
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /Forbidden.*cannot modify.*host approval status/i);
  });

  it('3. should transition guest upgrading to host immediately into hostStatus: "approved"', async () => {
    const res = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        role: 'host',
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.role, 'host');
    assert.equal(res.body.data.user.hostStatus, 'approved');
  });

  it('4. should allow a host (even with legacy hostStatus: "pending") to create & publish listings immediately', async () => {
    const res = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${legacyPendingHostToken}`)
      .send({
        title: 'Direct Publish Seaside Cottage',
        description: 'A cozy cottage published immediately without administrator review.',
        category: 'cabin',
        location: {
          address: '123 Coastal Highway',
          city: 'Goa',
          state: 'Goa',
          country: 'India',
        },
        coordinates: { lat: 15.51, lng: 73.82 },
        pricePerNight: 120,
        cleaningFee: 30,
        maxGuests: 4,
        bedrooms: 2,
        beds: 2,
        bathrooms: 1,
        images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800&q=80'],
        amenities: ['wifi', 'kitchen'],
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.listing);
    assert.equal(res.body.data.listing.approvalStatus, 'approved');
    assert.equal(res.body.data.listing.isActive, true);
  });

  it('5. should still block non-admin users from accessing /api/admin/hosts with HTTP 403', async () => {
    const res = await request(app)
      .get('/api/admin/hosts')
      .set('Authorization', `Bearer ${legacyPendingHostToken}`);

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  it('6. should preserve admin ability to retrieve host accounts via /api/admin/hosts', async () => {
    const res = await request(app)
      .get('/api/admin/hosts')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data.hosts));
    assert.ok(res.body.data.hosts.length >= 2);
  });

  it('7. should allow guest who upgraded to host to publish listings immediately', async () => {
    const res = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        title: 'Upgraded Host Mountain Loft',
        description: 'A spacious mountain loft published immediately after role upgrade.',
        category: 'cabin',
        location: {
          address: '88 Ridge Road',
          city: 'Goa',
          state: 'Goa',
          country: 'India',
        },
        coordinates: { lat: 15.51, lng: 73.82 },
        pricePerNight: 150,
        cleaningFee: 25,
        maxGuests: 4,
        bedrooms: 2,
        beds: 2,
        bathrooms: 1,
        images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800&q=80'],
        amenities: ['wifi', 'kitchen'],
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.listing.approvalStatus, 'approved');
    assert.equal(res.body.data.listing.isActive, true);
  });

  it('8. should allow legacy approved host to create listings without disruption', async () => {
    const res = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${legacyHostToken}`)
      .send({
        title: 'Legacy Superhost Alpine Chalet',
        description: 'Classic luxury chalet from an established host.',
        category: 'cabin',
        location: {
          address: '450 Mountain Ridge',
          city: 'Manali',
          state: 'Himachal Pradesh',
          country: 'India',
        },
        coordinates: { lat: 32.24, lng: 77.18 },
        pricePerNight: 250,
        cleaningFee: 40,
        maxGuests: 6,
        bedrooms: 3,
        beds: 3,
        bathrooms: 2,
        images: ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800&q=80'],
        amenities: ['wifi', 'fireplace'],
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.listing.approvalStatus, 'approved');
    assert.equal(res.body.data.listing.isActive, true);
    assert.ok(res.body.data.listing.id || res.body.data.listing._id);
  });
});
