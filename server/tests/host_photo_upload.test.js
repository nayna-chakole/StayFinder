/**
 * StayFinder Property Photo Upload & Admin Review Verification Suite
 * Tests:
 * - Authentication requirements
 * - Valid image uploads (JPEG, PNG, WebP)
 * - Security rejections: SVG files, non-images, bad magic bytes
 * - Static file serving at /uploads/*
 * - Host application submission with uploaded URLs
 * - Admin application review verification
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

describe('Host Onboarding Property Photo Upload Suite', () => {
  let mongoServer;
  let app;
  let guestToken;
  let adminToken;
  let guestUserId;

  // Minimal valid 1x1 image buffers for testing
  // 1x1 24-bit PNG
  const validPngBuffer = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
  );

  // 1x1 JPEG
  const validJpegBuffer = Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43,
    0x00, 0x03, 0x02, 0x02, 0x03, 0x02, 0x02, 0x03, 0x03, 0x03, 0x03, 0x04,
    0x06, 0x04, 0x04, 0x04, 0x04, 0x04, 0x08, 0x06, 0x06, 0x05, 0x06, 0x09,
    0x08, 0x0a, 0x0a, 0x09, 0x08, 0x09, 0x09, 0x0a, 0x0c, 0x0f, 0x0c, 0x0a,
    0x0b, 0x0e, 0x0b, 0x09, 0x09, 0x0d, 0x11, 0x0d, 0x0e, 0x0f, 0x10, 0x10,
    0x11, 0x10, 0x0a, 0x0c, 0x12, 0x13, 0x12, 0x10, 0x13, 0x0f, 0x10, 0x10,
    0x10, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01,
    0x11, 0x00, 0xff, 0xc4, 0x00, 0x14, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x37, 0xff,
    0xd9,
  ]);

  // Malicious SVG disguise
  const maliciousSvgBuffer = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
  );

  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await mongoose.connect(uri);
    app = createApp();

    // 1. Create Guest user
    const guestPass = await User.hashPassword('TravelerPass123!');
    const guestUser = await User.create({
      name: 'Alice Host Candidate',
      email: 'alice_candidate@stayfinder.com',
      passwordHash: guestPass,
      role: 'guest',
      hostStatus: 'none',
    });
    guestUserId = guestUser._id.toString();

    const guestLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice_candidate@stayfinder.com', password: 'TravelerPass123!' });
    guestToken = guestLogin.body.data.token;

    // 2. Create Admin user
    const adminPass = await User.hashPassword('AdminPass123!');
    await User.create({
      name: 'Auditor Admin',
      email: 'admin_uploader@stayfinder.com',
      passwordHash: adminPass,
      role: 'admin',
    });

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin_uploader@stayfinder.com', password: 'AdminPass123!' });
    adminToken = adminLogin.body.data.token;
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  describe('1. Endpoint Security & Validation', () => {
    it('1.1 blocks unauthenticated requests to upload endpoint', async () => {
      const res = await request(app)
        .post('/api/host/upload-photos')
        .attach('photos', validPngBuffer, 'test.png');

      assert.equal(res.status, 401);
    });

    it('1.2 rejects requests with no files attached', async () => {
      const res = await request(app)
        .post('/api/host/upload-photos')
        .set('Authorization', `Bearer ${guestToken}`);

      assert.equal(res.status, 400);
      assert.ok(res.body.message.includes('No image files provided'));
    });

    it('1.3 strictly rejects SVG files disguised as .svg or image/svg+xml', async () => {
      const res = await request(app)
        .post('/api/host/upload-photos')
        .set('Authorization', `Bearer ${guestToken}`)
        .attach('photos', maliciousSvgBuffer, {
          filename: 'malicious.svg',
          contentType: 'image/svg+xml',
        });

      assert.equal(res.status, 400);
      assert.ok(res.body.message.includes('SVG images are rejected'));
    });

    it('1.4 rejects SVG files disguised with .png filename (detects via magic byte check)', async () => {
      const res = await request(app)
        .post('/api/host/upload-photos')
        .set('Authorization', `Bearer ${guestToken}`)
        .attach('photos', maliciousSvgBuffer, {
          filename: 'fake_image.png',
          contentType: 'image/png',
        });

      assert.equal(res.status, 400);
      assert.ok(res.body.message.includes('not a valid JPEG, PNG, or WebP'));
    });

    it('1.5 rejects non-image text files', async () => {
      const res = await request(app)
        .post('/api/host/upload-photos')
        .set('Authorization', `Bearer ${guestToken}`)
        .attach('photos', Buffer.from('hello world plain text'), {
          filename: 'notes.txt',
          contentType: 'text/plain',
        });

      assert.equal(res.status, 400);
      assert.ok(
        res.body.message.includes('Invalid') ||
        res.body.message.includes('Only JPEG, PNG, and WebP')
      );
    });
  });

  describe('2. Photo Upload & Static Serving', () => {
    let uploadedPhotoUrl = '';
    let secondPhotoUrl = '';

    it('2.1 successfully uploads a valid JPEG photo and returns persistent URL', async () => {
      const res = await request(app)
        .post('/api/host/upload-photos')
        .set('Authorization', `Bearer ${guestToken}`)
        .attach('photos', validJpegBuffer, 'living_room.jpg');

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data.urls));
      assert.equal(res.body.data.urls.length, 1);

      uploadedPhotoUrl = res.body.data.urls[0];
      assert.ok(
        uploadedPhotoUrl.startsWith('/uploads/') || uploadedPhotoUrl.includes('cloudinary.com')
      );
    });

    it('2.2 successfully uploads multiple valid photographs in a single batch', async () => {
      const res = await request(app)
        .post('/api/host/upload-photos')
        .set('Authorization', `Bearer ${guestToken}`)
        .attach('photos', validJpegBuffer, 'bedroom.jpg')
        .attach('photos', validPngBuffer, 'kitchen.png');

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.urls.length, 2);
      secondPhotoUrl = res.body.data.urls[0];
    });

    it('2.3 serves uploaded file statically via the generated persistent URL', async () => {
      // If running local storage fallback, verify GET /uploads/filename returns 200
      if (uploadedPhotoUrl.startsWith('/uploads/')) {
        const res = await request(app).get(uploadedPhotoUrl);
        assert.equal(res.status, 200);
      }
    });

    it('2.4 successfully submits host onboarding application with uploaded persistent URLs', async () => {
      const res = await request(app)
        .post('/api/host/apply')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          propertyType: 'villa',
          location: {
            address: '500 Hilltop Vista',
            city: 'Malibu',
            state: 'California',
            country: 'United States',
            zipCode: '90265',
            coordinates: { lat: 34.0259, lng: -118.7798 },
          },
          capacity: {
            maxGuests: 6,
            bedrooms: 3,
            beds: 4,
            bathrooms: 3,
          },
          amenities: ['WiFi', 'Kitchen', 'Pool', 'Air Conditioning'],
          images: [uploadedPhotoUrl, secondPhotoUrl],
          title: 'Malibu Ocean Vista Luxury Villa',
          description: 'Experience stunning ocean views and infinity pool luxury in the heart of Malibu.',
          houseRules: {
            checkInTime: '15:00',
            checkOutTime: '11:00',
          },
          cancellationPolicy: 'moderate',
          pricing: {
            pricePerNight: 450,
            cleaningFee: 100,
          },
          contactInfo: {
            fullName: 'Alice Host Candidate',
            phone: '+1 (555) 789-0123',
            email: 'alice_candidate@stayfinder.com',
            hostStory: 'Passionate about coastal architecture and welcoming travelers.',
          },
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.hostStatus, 'approved');
      assert.equal(res.body.data.user.role, 'host');

      const appInDb = await HostApplication.findById(res.body.data.application.id);
      assert.ok(appInDb);
      assert.equal(appInDb.status, 'approved');
      assert.equal(appInDb.images.length, 2);
      assert.equal(appInDb.images[0], uploadedPhotoUrl);
      assert.equal(appInDb.images[1], secondPhotoUrl);

      // Verify published listing also has the uploaded images and is active
      const listingInDb = await Listing.findById(appInDb.createdListing);
      assert.ok(listingInDb);
      assert.equal(listingInDb.isActive, true);
      assert.equal(listingInDb.approvalStatus, 'approved');
      assert.equal(listingInDb.images[0], uploadedPhotoUrl);
    });

    it('2.5 admin applications endpoint displays the uploaded photos properly', async () => {
      const res = await request(app)
        .get('/api/admin/applications?status=approved')
        .set('Authorization', `Bearer ${adminToken}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);

      const targetApp = res.body.data.applications.find(
        (a) => a.title === 'Malibu Ocean Vista Luxury Villa'
      );
      assert.ok(targetApp);
      assert.ok(Array.isArray(targetApp.images));
      assert.equal(targetApp.images[0], uploadedPhotoUrl);
    });
  });
});
