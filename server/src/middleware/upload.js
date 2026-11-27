/**
 * StayFinder File Upload Middleware
 * Configures Multer for secure in-memory processing of property photographs.
 * Enforces file size limits and validates MIME types and file extensions (JPEG, PNG, WebP).
 * Strictly blocks SVG formats and non-image files.
 */

import multer from 'multer';
import path from 'path';

// Allowed MIME types and extensions
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB per file

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = file.mimetype.toLowerCase();

  // 1. Strictly reject SVG variants
  if (
    ext === '.svg' ||
    mime === 'image/svg+xml' ||
    mime.includes('svg') ||
    file.originalname.toLowerCase().includes('.svg')
  ) {
    const error = new Error('SVG images are rejected for security. Please upload JPEG, PNG, or WebP images.');
    error.statusCode = 400;
    return cb(error, false);
  }

  // 2. Validate MIME type
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    const error = new Error('Invalid file type. Only JPEG, PNG, and WebP images are permitted.');
    error.statusCode = 400;
    return cb(error, false);
  }

  // 3. Validate file extension
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    const error = new Error('Invalid file extension. Allowed extensions: .jpg, .jpeg, .png, .webp.');
    error.statusCode = 400;
    return cb(error, false);
  }

  cb(null, true);
};

// Use memory storage so we can validate magic bytes and route to Cloudinary or disk
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 10, // Maximum 10 photos per upload batch
  },
  fileFilter,
});

/**
 * Express middleware that handles multer errors gracefully (file size, unexpected fields, etc.)
 */
export const handleUpload = (req, res, next) => {
  // Accept 'photos', 'images', 'photo', or 'file' fields
  const uploadFields = upload.fields([
    { name: 'photos', maxCount: 10 },
    { name: 'images', maxCount: 10 },
    { name: 'photo', maxCount: 1 },
    { name: 'file', maxCount: 1 },
  ]);

  uploadFields(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            message: `File exceeds maximum allowed size of ${MAX_FILE_SIZE / (1024 * 1024)}MB per photograph.`,
          });
        }
        if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
          return res.status(400).json({
            success: false,
            message: 'Too many files uploaded at once. Maximum 10 photographs per batch.',
          });
        }
        return res.status(400).json({
          success: false,
          message: `Upload error: ${err.message}`,
        });
      }

      return res.status(err.statusCode || 400).json({
        success: false,
        message: err.message || 'File upload validation failed.',
      });
    }

    next();
  });
};

const MAX_IDENTITY_FILE_SIZE = 5 * 1024 * 1024; // 5 MB max for government ID document

const identityUpload = multer({
  storage,
  limits: {
    fileSize: MAX_IDENTITY_FILE_SIZE,
    files: 1,
  },
  fileFilter,
});

/**
 * Express middleware that handles private identity document upload (single JPEG/PNG/WebP up to 5MB)
 */
export const handleIdentityUpload = (req, res, next) => {
  const uploadFields = identityUpload.fields([
    { name: 'document', maxCount: 1 },
    { name: 'file', maxCount: 1 },
  ]);

  uploadFields(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            message: 'Identity document exceeds maximum allowed size of 5MB.',
          });
        }
        return res.status(400).json({
          success: false,
          message: `Identity document upload error: ${err.message}`,
        });
      }

      return res.status(err.statusCode || 400).json({
        success: false,
        message: err.message || 'Identity document validation failed.',
      });
    }

    next();
  });
};

export default handleUpload;
