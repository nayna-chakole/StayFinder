/**
 * StayFinder Host Dashboard Controller
 * Enforces host-ownership scoping, reservation management,
 * and server-derived booking value calculations.
 */

import fs from 'fs';
import path from 'path';
import Listing from '../models/Listing.js';
import Booking from '../models/Booking.js';
import User from '../models/User.js';
import HostApplication from '../models/HostApplication.js';
import { isValidImageUrl } from '../validators/listing.validator.js';
import { releaseExpiredHolds } from '../services/payment.service.js';
import { getPrivateIdentityFilePath } from './upload.controller.js';
import { generateToken, sendAuthCookie } from '../utils/token.js';

/**
 * Get reservations for properties owned by authenticated host
 * GET /api/host/bookings
 */
export const getHostBookings = async (req, res, next) => {
  try {
    const hostId = req.user._id;
    const { status, page = 1, limit = 50 } = req.query;

    // 1. Find all listing IDs owned by this host
    const hostListings = await Listing.find({ host: hostId }).select('_id');
    const listingIds = hostListings.map((l) => l._id);

    if (listingIds.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          bookings: [],
          total: 0,
          page: Number(page),
          totalPages: 0,
        },
      });
    }

    // Release any expired holds on host's listings first
    await releaseExpiredHolds().catch(() => {});

    // 2. Query criteria
    const query = { listing: { $in: listingIds } };
    if (status) {
      query.status = status;
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (pageNum - 1) * limitNum;

    const total = await Booking.countDocuments(query);
    const bookings = await Booking.find(query)
      .populate('guest', 'name email avatar')
      .populate('listing', 'title images location pricePerNight category')
      .sort({ checkIn: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    const normalizedBookings = bookings.map((b) => ({
      ...b,
      id: b._id.toString(),
    }));

    res.status(200).json({
      success: true,
      data: {
        bookings: normalizedBookings,
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get host performance summary and financial estimates
 * GET /api/host/dashboard
 */
export const getHostDashboardSummary = async (req, res, next) => {
  try {
    const hostId = req.user._id;

    // 1. Retrieve host listings
    const hostListings = await Listing.find({ host: hostId })
      .select('title images location pricePerNight maxGuests category averageRating reviewCount isActive approvalStatus rejectionReason')
      .lean();

    const listingIds = hostListings.map((l) => l._id);

    // Release any expired holds first so stale pending reservations aren't treated as active
    await releaseExpiredHolds().catch(() => {});

    // 2. Retrieve all bookings for these properties
    const bookings = await Booking.find({ listing: { $in: listingIds } })
      .populate('guest', 'name email avatar')
      .populate('listing', 'title location pricePerNight')
      .sort({ checkIn: -1 })
      .lean();

    const now = new Date();

    // 3. Categorize bookings
    let upcomingCount = 0;
    let activeCount = 0;
    let completedCount = 0;
    let cancelledCount = 0;

    let grossBookingValue = 0;
    let cancelledBookingValue = 0;
    let totalNightsBooked = 0;
    let totalGuestsHosted = 0;

    bookings.forEach((b) => {
      const checkIn = new Date(b.checkIn);
      const checkOut = new Date(b.checkOut);

      if (b.status === 'cancelled') {
        cancelledCount += 1;
        cancelledBookingValue += Number(b.totalPrice) || 0;
      } else {
        // Confirmed or completed
        grossBookingValue += Number(b.totalPrice) || 0;
        totalNightsBooked += Number(b.nights) || 0;
        totalGuestsHosted += Number(b.guestCount) || 0;

        if (b.status === 'completed' || checkOut < now) {
          completedCount += 1;
        } else if (checkIn <= now && checkOut >= now) {
          activeCount += 1;
        } else if (checkIn > now) {
          upcomingCount += 1;
        }
      }
    });

    // Net booking estimate (illustrative 86% host payout after 14% platform service fee)
    const netEstimatedBookingValue = Math.round(grossBookingValue * 0.86);

    // 4. Rigorous Occupancy Calculation within a consistent standard 30-day operational reporting period
    // Standard 30-day operational window [now - 15 days, now + 15 days] covering recent and upcoming operational cycle
    const REPORTING_DAYS = 30;
    const windowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 15);
    const windowEnd = new Date(windowStart.getTime() + REPORTING_DAYS * 24 * 60 * 60 * 1000);

    // Calculate actual available property-nights across host's accommodations (excludes unlisted properties and pre-creation dates)
    let totalAvailableNights = 0;
    hostListings.forEach((listing) => {
      if (listing.isActive === false) return; // unlisted properties are not available for booking

      const listingCreated = listing.createdAt ? new Date(listing.createdAt) : windowStart;
      const effectiveStart = listingCreated > windowStart ? listingCreated : windowStart;

      const cur = new Date(effectiveStart.getFullYear(), effectiveStart.getMonth(), effectiveStart.getDate());
      while (cur < windowEnd) {
        totalAvailableNights += 1;
        cur.setDate(cur.getDate() + 1);
      }
    });

    // Calculate unique booked property-nights in the reporting window (de-duplicates overlapping bookings)
    const uniqueBookedNights = new Set();
    bookings.forEach((b) => {
      if (b.status === 'cancelled') return;

      const checkIn = new Date(b.checkIn);
      const checkOut = new Date(b.checkOut);
      const listingId = (b.listing?._id || b.listing)?.toString();
      if (!listingId) return;

      const cur = new Date(checkIn.getFullYear(), checkIn.getMonth(), checkIn.getDate());
      const end = new Date(checkOut.getFullYear(), checkOut.getMonth(), checkOut.getDate());

      while (cur < end) {
        if (cur >= windowStart && cur < windowEnd) {
          const dateStr = cur.toISOString().slice(0, 10);
          uniqueBookedNights.add(`${listingId}:${dateStr}`);
        }
        cur.setDate(cur.getDate() + 1);
      }
    });

    const occupancyRate =
      totalAvailableNights > 0
        ? Math.min(100, Math.round((uniqueBookedNights.size / totalAvailableNights) * 100))
        : 0;

    const normalizedProperties = hostListings.map((l) => ({
      ...l,
      id: l._id.toString(),
    }));

    res.status(200).json({
      success: true,
      data: {
        totalProperties: normalizedProperties.length,
        properties: normalizedProperties,
        reservations: {
          total: bookings.length,
          upcoming: upcomingCount,
          active: activeCount,
          completed: completedCount,
          cancelled: cancelledCount,
          totalNightsBooked,
          totalGuestsHosted,
          occupancyRate,
          recent: bookings.slice(0, 10).map((b) => ({ ...b, id: b._id.toString() })),
        },
        financials: {
          grossBookingValue,
          cancelledBookingValue,
          netEstimatedBookingValue,
          currency: 'USD',
          note: 'Financial figures represent gross and net booking value estimates derived from reservation records. Actual payouts require payment processing settlement.',
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Submit 12-step Airbnb-style host onboarding application
 * POST /api/host/apply
 */
export const submitHostApplication = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User account not found' });
    }

    const {
      propertyType = 'apartment',
      location,
      capacity,
      amenities = [],
      images = [],
      title,
      description,
      houseRules,
      cancellationPolicy = 'flexible',
      pricing,
      contactInfo,
      identityVerification,
    } = req.body;

    // Validate images
    if (!Array.isArray(images) || images.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one property photograph is required.',
      });
    }

    for (const img of images) {
      if (!isValidImageUrl(img)) {
        return res.status(400).json({
          success: false,
          message:
            'Invalid photograph URL. Only JPEG, PNG, and WebP images are permitted (SVG and unsafe formats are rejected).',
        });
      }
    }

    // Validate required fields
    if (!location?.address || !location?.city || !location?.country) {
      return res.status(400).json({
        success: false,
        message: 'Property street address, city, and country are required.',
      });
    }

    if (!title || title.trim().length < 5) {
      return res.status(400).json({
        success: false,
        message: 'Property title must be at least 5 characters long.',
      });
    }

    if (!description || description.trim().length < 20) {
      return res.status(400).json({
        success: false,
        message: 'Property description must be at least 20 characters long.',
      });
    }

    if (!contactInfo?.phone) {
      return res.status(400).json({
        success: false,
        message: 'Host contact phone number is required.',
      });
    }

    const nightlyRate = Number(pricing?.pricePerNight || 0);
    if (!nightlyRate || nightlyRate < 10) {
      return res.status(400).json({
        success: false,
        message: 'Nightly price must be at least $10.',
      });
    }

    // Validate submitted Identity Verification payload (when provided)
    let normalizedIdentity = {
      status: 'none',
      legalName: '',
      documentType: '',
      documentNumberLast4: '',
      issuingCountry: '',
      documentFile: '',
      documentOriginalName: '',
      rejectionReason: '',
    };

    if (identityVerification !== undefined && identityVerification !== null) {
      if (typeof identityVerification !== 'object') {
        return res.status(400).json({
          success: false,
          message: 'Invalid identity verification data format.',
        });
      }

      const idLegalName = (identityVerification.legalName || '').trim();
      const idDocType = (identityVerification.documentType || '').trim();
      const idCountry = (identityVerification.issuingCountry || '').trim();
      const idRawNumber = String(
        identityVerification.documentNumber || identityVerification.documentNumberLast4 || ''
      ).replace(/[^a-zA-Z0-9]/g, '');
      const idDocFile = path.basename(String(identityVerification.documentFile || '').trim());
      const idOrigName = path.basename(String(identityVerification.documentOriginalName || '').trim());

      if (!idLegalName || idLegalName.length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Legal full name matching your government ID is required.',
        });
      }

      if (!['passport', 'drivers_license', 'national_id'].includes(idDocType)) {
        return res.status(400).json({
          success: false,
          message: 'Please select a valid government ID type (passport, drivers_license, or national_id).',
        });
      }

      if (!idCountry || idCountry.length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Issuing country for your government ID is required.',
        });
      }

      if (!idRawNumber || idRawNumber.length < 4) {
        return res.status(400).json({
          success: false,
          message: 'Please enter at least the last 4 characters of your government ID number.',
        });
      }

      const safeIdPath = getPrivateIdentityFilePath(idDocFile);
      if (!safeIdPath || !fs.existsSync(safeIdPath)) {
        return res.status(400).json({
          success: false,
          message: 'A valid uploaded government ID document image is required for identity verification.',
        });
      }

      normalizedIdentity = {
        status: 'pending',
        legalName: idLegalName.slice(0, 120),
        documentType: idDocType,
        documentNumberLast4: idRawNumber.slice(-4).toUpperCase(),
        issuingCountry: idCountry.slice(0, 80),
        documentFile: idDocFile,
        documentOriginalName: idOrigName.slice(0, 140),
        submittedAt: new Date(),
        rejectionReason: '',
      };
    }

    // Create host application
    const application = await HostApplication.create({
      applicant: userId,
      propertyType,
      location: {
        address: location.address.trim(),
        city: location.city.trim(),
        state: (location.state || '').trim(),
        country: location.country.trim(),
        zipCode: (location.zipCode || '').trim(),
        coordinates: {
          lat: Number(location.coordinates?.lat || 0),
          lng: Number(location.coordinates?.lng || 0),
        },
      },
      capacity: {
        maxGuests: Number(capacity?.maxGuests || 2),
        bedrooms: Number(capacity?.bedrooms || 1),
        beds: Number(capacity?.beds || 1),
        bathrooms: Number(capacity?.bathrooms || 1),
      },
      amenities,
      images,
      title: title.trim(),
      description: description.trim(),
      houseRules: {
        checkInTime: houseRules?.checkInTime || '15:00',
        checkOutTime: houseRules?.checkOutTime || '11:00',
        petsAllowed: Boolean(houseRules?.petsAllowed),
        smokingAllowed: Boolean(houseRules?.smokingAllowed),
        partiesAllowed: Boolean(houseRules?.partiesAllowed),
        additionalRules: (houseRules?.additionalRules || '').trim(),
      },
      cancellationPolicy,
      pricing: {
        pricePerNight: nightlyRate,
        cleaningFee: Number(pricing?.cleaningFee || 0),
        currency: pricing?.currency || 'USD',
      },
      contactInfo: {
        fullName: (contactInfo?.fullName || user.name).trim(),
        phone: contactInfo.phone.trim(),
        email: (contactInfo?.email || user.email).trim().toLowerCase(),
        preferredContact: contactInfo?.preferredContact || 'any',
        emergencyContact: (contactInfo?.emergencyContact || '').trim(),
        hostStory: (contactInfo?.hostStory || '').trim(),
      },
      identityVerification: normalizedIdentity,
      status: 'approved',
      rejectionReason: '',
    });

    // Determine valid Listing category enum value
    let listingCategory = 'apartment';
    if (['apartment', 'villa', 'cabin', 'luxury'].includes(application.propertyType)) {
      listingCategory = application.propertyType;
    } else if (application.propertyType === 'hotel') {
      listingCategory = 'room';
    } else if (application.propertyType === 'house') {
      listingCategory = 'city';
    } else if (application.propertyType === 'guesthouse') {
      listingCategory = 'countryside';
    }

    // Create published listing immediately without requiring administrator review
    const publishedListing = await Listing.create({
      title: application.title,
      description: application.description,
      category: listingCategory,
      location: {
        address: application.location.address,
        city: application.location.city,
        state: application.location.state || '',
        country: application.location.country,
        postalCode: application.location.zipCode || '',
      },
      coordinates: {
        lat: Number(application.location.coordinates?.lat || 40.7128),
        lng: Number(application.location.coordinates?.lng || -74.006),
      },
      pricePerNight: application.pricing.pricePerNight,
      cleaningFee: application.pricing.cleaningFee,
      maxGuests: application.capacity.maxGuests,
      capacity: application.capacity.maxGuests,
      bedrooms: application.capacity.bedrooms,
      beds: application.capacity.beds,
      bathrooms: application.capacity.bathrooms,
      amenities: application.amenities,
      images: application.images,
      host: userId,
      isActive: true,
      approvalStatus: 'approved',
      rejectionReason: '',
    });

    application.createdListing = publishedListing._id;
    await application.save();

    // Grant host role immediately and approve host status
    if (user.role !== 'admin') {
      user.role = 'host';
    }
    user.hostStatus = 'approved';
    user.rejectionReason = '';
    if (normalizedIdentity.status === 'pending') {
      user.identityVerification = {
        status: 'pending',
        legalName: normalizedIdentity.legalName,
        documentType: normalizedIdentity.documentType,
        documentLast4: normalizedIdentity.documentNumberLast4,
        issuingCountry: normalizedIdentity.issuingCountry,
        documentFile: normalizedIdentity.documentFile,
        documentOriginalName: normalizedIdentity.documentOriginalName,
        submittedAt: normalizedIdentity.submittedAt,
        rejectionReason: '',
      };
    }
    await user.save();

    // Refresh auth token & cookie to reflect upgraded host role immediately
    const token = generateToken(user._id, user.role);
    sendAuthCookie(res, token);

    res.status(201).json({
      success: true,
      message: 'Welcome to hosting! Your host account is active and your listing is now published.',
      data: {
        application: application.toJSON(),
        listing: publishedListing.toJSON(),
        user: user.toJSON(),
        token,
        hostStatus: 'approved',
        identityVerificationStatus: user.identityVerification?.status || 'none',
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get current user's host application status and details
 * GET /api/host/my-application
 */
export const getMyHostApplication = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const application = await HostApplication.findOne({ applicant: userId })
      .sort({ createdAt: -1 })
      .populate('createdListing', 'title images pricePerNight location isActive approvalStatus rejectionReason')
      .lean();

    const user = await User.findById(userId)
      .select(
        'role hostStatus rejectionReason identityVerification.status identityVerification.rejectionReason identityVerification.submittedAt identityVerification.verifiedAt'
      )
      .lean();

    const normalizedHostStatus =
      user?.role === 'host' || user?.role === 'admin'
        ? 'approved'
        : user?.hostStatus === 'pending'
        ? 'none'
        : user?.hostStatus || 'none';

    res.status(200).json({
      success: true,
      data: {
        application: application ? { ...application, id: application._id.toString() } : null,
        userRole: user?.role || 'guest',
        hostStatus: normalizedHostStatus,
        rejectionReason: user?.rejectionReason || application?.rejectionReason || '',
        identityVerificationStatus:
          user?.identityVerification?.status ||
          application?.identityVerification?.status ||
          'none',
        identityRejectionReason:
          user?.identityVerification?.rejectionReason ||
          application?.identityVerification?.rejectionReason ||
          '',
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Serve applicant's own private identity verification document securely
 * GET /api/host/identity-document/:filename
 */
export const getMyIdentityDocument = async (req, res, next) => {
  try {
    const { filename } = req.params;
    const safePath = getPrivateIdentityFilePath(filename);

    if (!safePath || !fs.existsSync(safePath)) {
      return res.status(404).json({
        success: false,
        message: 'Identity document not found.',
      });
    }

    // Admin can inspect any uploaded document; otherwise verify ownership via filename binding or DB records
    if (req.user.role !== 'admin') {
      const base = path.basename(safePath);
      const ownerPrefixMatch = base.match(/^id-([a-f0-9]{24})-\d+-/i);
      const matchesBoundOwner =
        Boolean(ownerPrefixMatch) &&
        ownerPrefixMatch[1].toLowerCase() === String(req.user._id).toLowerCase();

      if (!matchesBoundOwner) {
        const [userMatch, appMatch] = await Promise.all([
          User.findOne({ _id: req.user._id, 'identityVerification.documentFile': base }).select('_id'),
          HostApplication.findOne({
            applicant: req.user._id,
            'identityVerification.documentFile': base,
          }).select('_id'),
        ]);

        if (!userMatch && !appMatch) {
          return res.status(403).json({
            success: false,
            message: 'Forbidden. You are not authorized to access this private identity document.',
          });
        }
      }
    }

    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(safePath);
  } catch (err) {
    next(err);
  }
};

