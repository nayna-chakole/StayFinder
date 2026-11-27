/**
 * StayFinder Listing Controller
 * Implements CRUD operations, advanced search, filtering, and authorization guards
 */

import Listing from '../models/Listing.js';
import Booking from '../models/Booking.js';
import BookedSlot from '../models/BookedSlot.js';
import { releaseExpiredHolds } from '../services/payment.service.js';

/**
 * Category alias mapping for rich discovery taxonomy
 */
const CATEGORY_ALIASES = {
  mountains: ['mountains', 'cabin'],
  cabin: ['cabin', 'mountains'],
  cabins: ['cabin', 'mountains'],
  luxury: ['luxury', 'mansion', 'villa'],
  beachfront: ['beachfront', 'beach', 'lakefront'],
  beach: ['beachfront', 'beach', 'lakefront'],
  heritage: ['heritage', 'villa'],
  city: ['city', 'apartment', 'room'],
  unique: ['unique', 'treehouse'],
  countryside: ['countryside', 'cabin'],
};

/**
 * Get all listings with search, price/guest filters, sorting, and pagination
 * GET /api/listings
 */
export const getListings = async (req, res, next) => {
  try {
    const {
      location,
      city,
      country,
      category,
      minPrice,
      maxPrice,
      guests,
      checkIn,
      checkOut,
      sort,
      amenities,
      page = 1,
      limit = 12,
    } = req.query;

    const query = {
      isActive: { $ne: false },
      approvalStatus: { $ne: 'rejected' },
    };

/**
 * Country and Regional alias mapping for global marketplace searches
 */
const LOCATION_COUNTRY_ALIASES = {
  usa: ['United States', 'USA', 'US', 'America'],
  us: ['United States', 'USA', 'US', 'America'],
  america: ['United States', 'USA', 'US', 'America'],
  uk: ['United Kingdom', 'UK', 'Britain', 'England', 'Great Britain'],
  'united kingdom': ['United Kingdom', 'UK', 'Britain', 'England', 'Great Britain'],
  britain: ['United Kingdom', 'UK', 'Britain', 'England', 'Great Britain'],
  england: ['United Kingdom', 'UK', 'Britain', 'England'],
  europe: [
    'France',
    'United Kingdom',
    'Italy',
    'Switzerland',
    'Turkey',
    'Germany',
    'Spain',
    'Greece',
    'Netherlands',
    'Portugal',
    'Austria',
  ],
  asia: ['Japan', 'Indonesia', 'India', 'Thailand', 'Singapore'],
  uae: ['United Arab Emirates', 'Dubai', 'UAE'],
};

    // 1. Smart multi-token and phrase location search
    const searchLocation = location || city;
    if (searchLocation && typeof searchLocation === 'string' && searchLocation.trim()) {
      const trimmed = searchLocation.trim();
      const lower = trimmed.toLowerCase();
      const tokens = trimmed
        .split(/[,\s]+/)
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

      // Check for region or country aliases (e.g. "Europe", "USA", "UK")
      const matchedCountries = LOCATION_COUNTRY_ALIASES[lower];

      if (tokens.length <= 1) {
        const singleRegex = new RegExp(trimmed, 'i');
        const orClauses = [
          { 'location.city': singleRegex },
          { 'location.state': singleRegex },
          { 'location.country': singleRegex },
          { 'location.address': singleRegex },
          { title: singleRegex },
        ];

        if (matchedCountries && matchedCountries.length > 0) {
          const countryRegexes = matchedCountries.map((c) => new RegExp(`^${c}$`, 'i'));
          orClauses.push({ 'location.country': { $in: countryRegexes } });
        }

        query.$or = orClauses;
      } else {
        // Multi-token: either the full phrase matches, or all individual tokens match a location/title field
        const fullPhraseRegex = new RegExp(trimmed, 'i');
        const tokenAndClauses = tokens.map((token) => {
          const tLower = token.toLowerCase();
          const tokenMatchedCountries = LOCATION_COUNTRY_ALIASES[tLower];
          const tRegex = new RegExp(token, 'i');
          const tokenOr = [
            { 'location.city': tRegex },
            { 'location.state': tRegex },
            { 'location.country': tRegex },
            { 'location.address': tRegex },
            { title: tRegex },
          ];
          if (tokenMatchedCountries && tokenMatchedCountries.length > 0) {
            const countryRegexes = tokenMatchedCountries.map((c) => new RegExp(`^${c}$`, 'i'));
            tokenOr.push({ 'location.country': { $in: countryRegexes } });
          }
          return { $or: tokenOr };
        });

        const multiOrClauses = [
          { 'location.city': fullPhraseRegex },
          { 'location.country': fullPhraseRegex },
          { 'location.state': fullPhraseRegex },
          { 'location.address': fullPhraseRegex },
          { title: fullPhraseRegex },
          { $and: tokenAndClauses },
        ];

        if (matchedCountries && matchedCountries.length > 0) {
          const countryRegexes = matchedCountries.map((c) => new RegExp(`^${c}$`, 'i'));
          multiOrClauses.push({ 'location.country': { $in: countryRegexes } });
        }

        query.$or = multiOrClauses;
      }
    }

    if (country && typeof country === 'string' && country.trim()) {
      const cTrimmed = country.trim().toLowerCase();
      const matched = LOCATION_COUNTRY_ALIASES[cTrimmed];
      if (matched && matched.length > 0) {
        const countryRegexes = matched.map((c) => new RegExp(`^${c}$`, 'i'));
        query['location.country'] = { $in: countryRegexes };
      } else {
        query['location.country'] = new RegExp(country.trim(), 'i');
      }
    }

    // 2. Category filter with smart alias expansion
    if (category && typeof category === 'string' && category.trim()) {
      const catLower = category.trim().toLowerCase();
      if (catLower !== 'all' && catLower !== 'all stays') {
        const allowedCategories = CATEGORY_ALIASES[catLower] || [catLower];
        query.category = { $in: allowedCategories };
      }
    }

    // 3. Price range filters
    if (minPrice !== undefined || maxPrice !== undefined) {
      query.pricePerNight = {};
      if (minPrice !== undefined && !isNaN(Number(minPrice))) {
        query.pricePerNight.$gte = Number(minPrice);
      }
      if (maxPrice !== undefined && !isNaN(Number(maxPrice))) {
        query.pricePerNight.$lte = Number(maxPrice);
      }
    }

    // 4. Guest capacity filter (capacity or maxGuests >= requested)
    if (guests !== undefined && !isNaN(Number(guests)) && Number(guests) > 0) {
      const guestNum = Number(guests);
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { maxGuests: { $gte: guestNum } },
          { capacity: { $gte: guestNum } },
        ],
      });
    }

    // 5. Amenity filter (matches listings containing all selected amenities)
    if (amenities) {
      let amenityList = [];
      if (Array.isArray(amenities)) {
        amenityList = amenities;
      } else if (typeof amenities === 'string' && amenities.trim()) {
        amenityList = amenities.split(',').map((a) => a.trim()).filter(Boolean);
      }

      if (amenityList.length > 0) {
        const escapeRegex = (s) => s.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
        const amenityRegexes = amenityList.map((item) => {
          const lower = item.toLowerCase();
          if (lower === 'wifi' || lower === 'wi-fi') {
            return /^(wifi|wi-fi)$/i;
          }
          if (lower === 'pool') {
            return /^pool$/i;
          }
          if (lower === 'air conditioning' || lower === 'ac') {
            return /^(air conditioning|ac)$/i;
          }
          if (lower === 'kitchen') {
            return /^kitchen$/i;
          }
          if (lower === 'free parking' || lower === 'free parking on premises') {
            return /^(free parking|free parking on premises)$/i;
          }
          if (lower === 'hot tub') {
            return /^hot tub$/i;
          }
          if (lower === 'dedicated workspace') {
            return /^dedicated workspace$/i;
          }
          if (lower === 'tv') {
            return /^tv$/i;
          }
          if (lower === 'washer') {
            return /^washer$/i;
          }
          if (lower === 'bbq grill') {
            return /^bbq grill$/i;
          }
          if (lower === 'beach access') {
            return /^beach access$/i;
          }
          if (lower === 'patio or balcony' || lower === 'patio') {
            return /^(patio or balcony|patio)$/i;
          }
          if (lower === 'ski-in / ski-out' || lower === 'ski-in/ski-out') {
            return /^(ski-in \/ ski-out|ski-in\/ski-out)$/i;
          }
          return new RegExp(`^${escapeRegex(item)}$`, 'i');
        });

        query.amenities = { $all: amenityRegexes };
      }
    }

    // 5. Date availability filter
    if (checkIn && checkOut) {
      const parsedCheckIn = new Date(checkIn);
      const parsedCheckOut = new Date(checkOut);

      if (
        !isNaN(parsedCheckIn.getTime()) &&
        !isNaN(parsedCheckOut.getTime()) &&
        parsedCheckIn < parsedCheckOut
      ) {
        // Eagerly release any global expired holds first
        await releaseExpiredHolds().catch(() => {});

        const now = new Date();
        // Find active bookings that overlap with requested range (checkIn < parsedCheckOut AND checkOut > parsedCheckIn)
        const bookedListingIds = await Booking.find({
          checkIn: { $lt: parsedCheckOut },
          checkOut: { $gt: parsedCheckIn },
          $or: [
            { status: 'confirmed' },
            { status: 'pending', expiresAt: { $gt: now } },
          ],
        }).distinct('listing');

        // Also check daily booked slots using normalized YYYY-MM-DD strings matching BookedSlot.date schema
        const slotDates = [];
        const curDate = new Date(parsedCheckIn);
        curDate.setUTCHours(0, 0, 0, 0);
        const endSlotDate = new Date(parsedCheckOut);
        endSlotDate.setUTCHours(0, 0, 0, 0);
        while (curDate < endSlotDate) {
          slotDates.push(curDate.toISOString().split('T')[0]);
          curDate.setUTCDate(curDate.getUTCDate() + 1);
        }

        const bookedSlotListingIds = await BookedSlot.find({
          date: { $in: slotDates },
          $or: [
            { status: 'confirmed' },
            { status: 'pending', expiresAt: { $gt: now } },
            { expiresAt: null },
          ],
        }).distinct('listing');

        const unavailableIds = [
          ...new Set([
            ...bookedListingIds.map((id) => id.toString()),
            ...bookedSlotListingIds.map((id) => id.toString()),
          ]),
        ];

        if (unavailableIds.length > 0) {
          query._id = { $nin: unavailableIds };
        }
      }
    }

    // 6. Sorting options
    let sortOption = { createdAt: -1 }; // default newest
    if (sort === 'price_asc') {
      sortOption = { pricePerNight: 1 };
    } else if (sort === 'price_desc') {
      sortOption = { pricePerNight: -1 };
    } else if (sort === 'guests_desc') {
      sortOption = { maxGuests: -1 };
    }

    // 6. Pagination
    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(String(limit), 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const [total, listings] = await Promise.all([
      Listing.countDocuments(query),
      Listing.find(query)
        .populate('host', 'name email avatar role hostStatus identityVerification.status')
        .sort(sortOption)
        .skip(skip)
        .limit(limitNum)
        .lean(),
    ]);

    const normalizedListings = listings.map((l) => ({
      ...l,
      id: l._id?.toString() || l.id,
      capacity: l.capacity || l.maxGuests,
      maxGuests: l.maxGuests || l.capacity,
    }));

    res.status(200).json({
      success: true,
      data: {
        listings: normalizedListings,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          pages: Math.ceil(total / limitNum) || 1,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get single listing by ID with host details
 * GET /api/listings/:id
 */
export const getListingById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const listing = await Listing.findById(id).populate(
      'host',
      'name email avatar bio role hostStatus identityVerification.status createdAt'
    );

    if (!listing) {
      return res.status(404).json({
        success: false,
        message: `Listing not found with ID: ${id}`,
      });
    }

    // Unlisted or rejected properties should never appear publicly (only owner or admin can preview)
    const isUnpublished =
      listing.isActive === false ||
      listing.approvalStatus === 'rejected';

    if (isUnpublished) {
      const requesterId = (req.user?._id || req.user?.id)?.toString();
      const requesterRole = req.user?.role;
      const hostId = (listing.host?._id || listing.host?.id || listing.host)?.toString();
      if (requesterRole !== 'admin' && (!requesterId || requesterId !== hostId)) {
        return res.status(404).json({
          success: false,
          message: `Listing not found with ID: ${id}`,
        });
      }
    }

    res.status(200).json({
      success: true,
      data: {
        listing,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Create a new property listing (Host only)
 * POST /api/listings
 */
export const createListing = async (req, res, next) => {
  try {
    const allowedCreateFields = [
      'title',
      'description',
      'category',
      'location',
      'coordinates',
      'pricePerNight',
      'cleaningFee',
      'images',
      'amenities',
      'maxGuests',
      'capacity',
      'bedrooms',
      'beds',
      'bathrooms',
    ];

    const listingData = {
      host: req.user._id, // Enforce host ownership from authenticated session
      approvalStatus: 'approved',
      isActive: req.body.isActive !== false,
      rejectionReason: '',
    };

    allowedCreateFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        listingData[field] = req.body[field];
      }
    });

    if (Array.isArray(listingData.amenities)) {
      listingData.amenities = listingData.amenities
        .filter((item) => typeof item === 'string' && item.trim())
        .map((item) => item.trim());
    }

    const listing = await Listing.create(listingData);

    // Populate host profile in response
    await listing.populate('host', 'name email avatar role hostStatus identityVerification.status');

    res.status(201).json({
      success: true,
      message: 'Listing created and published successfully.',
      data: {
        listing,
      },
    });
  } catch (err) {
    if (err.name === 'ValidationError' && err.errors) {
      const validationErrors = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({
        success: false,
        message: 'Listing validation failed',
        errors: validationErrors,
      });
    }
    next(err);
  }
};

/**
 * Update an existing listing (Owner only)
 * PATCH /api/listings/:id
 */
export const updateListing = async (req, res, next) => {
  try {
    const { id } = req.params;

    const listing = await Listing.findById(id);

    if (!listing) {
      return res.status(404).json({
        success: false,
        message: `Listing not found with ID: ${id}`,
      });
    }

    // Verify ownership (admins may also manage via admin routes or owner check)
    if (listing.host.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You are not authorized to modify this listing because you are not its host.',
      });
    }

    // Prevent publishing a listing explicitly rejected by an administrator
    if (
      req.user.role !== 'admin' &&
      req.body.isActive === true &&
      listing.approvalStatus === 'rejected'
    ) {
      return res.status(403).json({
        success: false,
        message: 'This listing was rejected by an administrator and cannot be published until approved.',
      });
    }

    // Whitelist updatable fields to prevent tampering
    const allowedFields = [
      'title',
      'description',
      'category',
      'location',
      'coordinates',
      'pricePerNight',
      'cleaningFee',
      'images',
      'amenities',
      'maxGuests',
      'bedrooms',
      'beds',
      'bathrooms',
      'isActive',
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        listing[field] = req.body[field];
      }
    });

    const updatedListing = await listing.save();
    await updatedListing.populate('host', 'name email avatar role hostStatus identityVerification.status');

    res.status(200).json({
      success: true,
      message: 'Listing updated successfully',
      data: {
        listing: updatedListing,
      },
    });
  } catch (err) {
    if (err.name === 'ValidationError' && err.errors) {
      const validationErrors = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({
        success: false,
        message: 'Update validation failed',
        errors: validationErrors,
      });
    }
    next(err);
  }
};

/**
 * Delete a listing (Owner only)
 * DELETE /api/listings/:id
 */
export const deleteListing = async (req, res, next) => {
  try {
    const { id } = req.params;

    const listing = await Listing.findById(id);

    if (!listing) {
      return res.status(404).json({
        success: false,
        message: `Listing not found with ID: ${id}`,
      });
    }

    // Verify ownership
    if (listing.host.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You are not authorized to delete this listing because you are not its host.',
      });
    }

    await listing.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Listing deleted successfully',
      data: {
        id,
      },
    });
  } catch (err) {
    next(err);
  }
};
