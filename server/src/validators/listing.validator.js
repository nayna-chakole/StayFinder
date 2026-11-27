/**
 * Listing Input and Parameter Validators
 */

import mongoose from 'mongoose';

export const isValidImageUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();

  // 1. Strictly reject all SVG variants (file extensions, MIME types, or XML tags)
  // Check both raw and percent-decoded strings to defeat encoded SVG attacks
  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return false;
  }

  const hasSvgPattern = (str) =>
    /\.svg($|[?#&])/i.test(str) ||
    /image\/svg/i.test(str) ||
    /<svg/i.test(str) ||
    /svg\+xml/i.test(str) ||
    /xmlns.*svg/i.test(str);

  if (hasSvgPattern(trimmed) || hasSvgPattern(decoded)) {
    return false;
  }

  // 2. Reject non-image or dangerous URI schemes (e.g. javascript:, file:, vbscript:, blob:, etc.)
  if (/^(javascript|vbscript|file|ftp|blob):/i.test(trimmed)) {
    return false;
  }

  // 3. Data URIs: allow ONLY validated JPEG, PNG, or WebP base64 payloads
  if (trimmed.startsWith('data:')) {
    const match = trimmed.match(/^data:image\/(jpeg|png|webp);base64,([a-zA-Z0-9+/]+=*)$/i);
    if (!match) {
      return false;
    }

    const base64Data = match[2];
    if (base64Data.length < 8) {
      return false;
    }

    // Inspect decoded header to guarantee no XML, SVG, HTML or script is disguised inside
    try {
      const headerSnippet = Buffer.from(base64Data.slice(0, 200), 'base64');
      const textSnippet = headerSnippet.toString('utf8').toLowerCase();
      if (
        textSnippet.includes('<svg') ||
        textSnippet.includes('<?xml') ||
        textSnippet.includes('<html') ||
        textSnippet.includes('<script')
      ) {
        return false;
      }
    } catch {
      return false;
    }

    return true;
  }

  // 4. Local relative asset paths: allow ONLY .jpg, .jpeg, .png, .webp
  if (/^\/[a-zA-Z0-9_\-./]+\.(jpe?g|png|webp)$/i.test(trimmed)) {
    if (trimmed.includes('..')) return false;
    return true;
  }

  // 5. Remote HTTP/HTTPS URLs
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }

    const pathname = parsed.pathname.toLowerCase();

    // Check file extension in pathname if present
    const extMatch = pathname.match(/\.([a-z0-9]+)$/i);
    if (extMatch) {
      const ext = extMatch[1].toLowerCase();
      // If a file extension is present, it MUST strictly be jpeg, jpg, png, or webp
      return ['jpeg', 'jpg', 'png', 'webp'].includes(ext);
    }

    // Pathname has NO file extension: only allow if from verified photo CDN
    const hostname = parsed.hostname.toLowerCase();
    const isVerifiedPhotoCdn = /(^|\.)(unsplash\.com|cloudinary\.com|pexels\.com)$/i.test(hostname);
    if (!isVerifiedPhotoCdn) {
      return false;
    }

    // Ensure query parameters do not specify forbidden formats
    const search = parsed.search.toLowerCase();
    if (
      search.includes('format=svg') ||
      search.includes('fm=svg') ||
      search.includes('.svg') ||
      search.includes('<svg') ||
      search.includes('script')
    ) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
};

export const ALLOWED_LISTING_CATEGORIES = [
  'cabin',
  'beachfront',
  'mansion',
  'apartment',
  'villa',
  'countryside',
  'lakefront',
  'treehouse',
  'room',
  'heritage',
  'luxury',
  'mountains',
  'unique',
  'city',
];

export const validateListingId = (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: `Invalid listing ID format: '${id}'. Must be a 24-character hexadecimal ObjectId.`,
    });
  }
  next();
};

export const validateListingInput = (req, res, next) => {
  const {
    title,
    description,
    location,
    coordinates,
    pricePerNight,
    cleaningFee,
    images,
    maxGuests,
    bedrooms,
    beds,
    bathrooms,
    category,
  } = req.body;

  const errors = [];

  if (!title || typeof title !== 'string' || title.trim().length < 5) {
    errors.push('Title is required and must be at least 5 characters');
  } else if (title.trim().length > 100) {
    errors.push('Title cannot exceed 100 characters');
  }

  if (!description || typeof description !== 'string' || description.trim().length < 20) {
    errors.push('Description is required and must be at least 20 characters');
  } else if (description.trim().length > 3000) {
    errors.push('Description cannot exceed 3000 characters');
  }

  if (!location || typeof location !== 'object' || Array.isArray(location)) {
    errors.push('Location object is required');
  } else {
    if (!location.address || typeof location.address !== 'string' || !location.address.trim()) {
      errors.push('Location street address is required');
    }
    if (!location.city || typeof location.city !== 'string' || !location.city.trim()) {
      errors.push('Location city is required');
    }
    if (!location.country || typeof location.country !== 'string' || !location.country.trim()) {
      errors.push('Location country is required');
    }
  }

  if (!coordinates || typeof coordinates !== 'object' || Array.isArray(coordinates)) {
    errors.push('Coordinates object with lat and lng is required');
  } else {
    const lat = Number(coordinates.lat);
    const lng = Number(coordinates.lng);
    if (isNaN(lat) || lat < -90 || lat > 90) {
      errors.push('Latitude must be a valid number between -90 and 90');
    }
    if (isNaN(lng) || lng < -180 || lng > 180) {
      errors.push('Longitude must be a valid number between -180 and 180');
    }
  }

  const price = Number(pricePerNight);
  if (isNaN(price) || price < 1) {
    errors.push('Price per night must be a number greater than or equal to 1');
  }

  if (cleaningFee !== undefined) {
    const fee = Number(cleaningFee);
    if (isNaN(fee) || fee < 0) {
      errors.push('Cleaning fee must be 0 or greater');
    }
  }

  if (!images || !Array.isArray(images) || images.length === 0) {
    errors.push('At least one property image URL is required');
  } else {
    const hasInvalidUrl = images.some((img) => !isValidImageUrl(img));
    if (hasInvalidUrl) {
      errors.push('All property images must be valid JPEG, PNG, or WebP images (SVG and unsafe data formats are not permitted)');
    }
  }

  const guests = Number(maxGuests);
  if (isNaN(guests) || guests < 1 || guests > 50) {
    errors.push('Maximum guests must be a number between 1 and 50');
  }

  if (bedrooms !== undefined) {
    const br = Number(bedrooms);
    if (isNaN(br) || br < 0) {
      errors.push('Bedrooms must be 0 or greater');
    }
  }

  if (beds !== undefined) {
    const bd = Number(beds);
    if (isNaN(bd) || bd < 1) {
      errors.push('Beds must be at least 1');
    }
  }

  if (bathrooms !== undefined) {
    const ba = Number(bathrooms);
    if (isNaN(ba) || ba < 0.5) {
      errors.push('Bathrooms must be at least 0.5');
    }
  }

  if (category !== undefined && category !== '') {
    if (typeof category !== 'string') {
      errors.push('Category must be a valid string');
    } else {
      const normalizedCat = category.trim().toLowerCase();
      if (!ALLOWED_LISTING_CATEGORIES.includes(normalizedCat)) {
        errors.push(`Category must be one of: ${ALLOWED_LISTING_CATEGORIES.join(', ')}`);
      } else {
        req.body.category = normalizedCat;
      }
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Listing validation failed',
      errors,
    });
  }

  next();
};

export const validateListingUpdateInput = (req, res, next) => {
  const {
    title,
    description,
    category,
    coordinates,
    pricePerNight,
    cleaningFee,
    maxGuests,
    bedrooms,
    beds,
    bathrooms,
    images,
  } = req.body;
  const errors = [];

  if (title !== undefined) {
    if (typeof title !== 'string' || title.trim().length < 5) {
      errors.push('Title must be at least 5 characters');
    } else if (title.trim().length > 100) {
      errors.push('Title cannot exceed 100 characters');
    }
  }

  if (description !== undefined) {
    if (typeof description !== 'string' || description.trim().length < 20) {
      errors.push('Description must be at least 20 characters');
    } else if (description.trim().length > 3000) {
      errors.push('Description cannot exceed 3000 characters');
    }
  }

  if (category !== undefined) {
    if (typeof category !== 'string') {
      errors.push('Category must be a valid string');
    } else {
      const normalizedCat = category.trim().toLowerCase();
      if (!ALLOWED_LISTING_CATEGORIES.includes(normalizedCat)) {
        errors.push(`Category must be one of: ${ALLOWED_LISTING_CATEGORIES.join(', ')}`);
      } else {
        req.body.category = normalizedCat;
      }
    }
  }

  if (pricePerNight !== undefined) {
    const price = Number(pricePerNight);
    if (isNaN(price) || price < 1) {
      errors.push('Price per night must be at least 1');
    }
  }

  if (cleaningFee !== undefined) {
    const fee = Number(cleaningFee);
    if (isNaN(fee) || fee < 0) {
      errors.push('Cleaning fee must be 0 or greater');
    }
  }

  if (maxGuests !== undefined) {
    const guests = Number(maxGuests);
    if (isNaN(guests) || guests < 1 || guests > 50) {
      errors.push('Maximum guests must be between 1 and 50');
    }
  }

  if (bedrooms !== undefined) {
    const br = Number(bedrooms);
    if (isNaN(br) || br < 0) {
      errors.push('Bedrooms must be 0 or greater');
    }
  }

  if (beds !== undefined) {
    const bd = Number(beds);
    if (isNaN(bd) || bd < 1) {
      errors.push('Beds must be at least 1');
    }
  }

  if (bathrooms !== undefined) {
    const ba = Number(bathrooms);
    if (isNaN(ba) || ba < 0.5) {
      errors.push('Bathrooms must be at least 0.5');
    }
  }

  if (images !== undefined) {
    if (!Array.isArray(images) || images.length === 0) {
      errors.push('Images must be an array with at least one image URL');
    } else {
      const hasInvalidUrl = images.some((img) => !isValidImageUrl(img));
      if (hasInvalidUrl) {
        errors.push('All property images must be valid JPEG, PNG, or WebP images (SVG and unsafe data formats are not permitted)');
      }
    }
  }

  if (coordinates !== undefined) {
    if (!coordinates || typeof coordinates !== 'object' || Array.isArray(coordinates)) {
      errors.push('Coordinates must be an object with lat and lng');
    } else {
      const lat = Number(coordinates.lat);
      const lng = Number(coordinates.lng);
      if (isNaN(lat) || lat < -90 || lat > 90) {
        errors.push('Latitude must be between -90 and 90');
      }
      if (isNaN(lng) || lng < -180 || lng > 180) {
        errors.push('Longitude must be between -180 and 180');
      }
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Update validation failed',
      errors,
    });
  }

  next();
};
