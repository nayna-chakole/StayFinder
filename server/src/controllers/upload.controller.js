/**
 * StayFinder Photo Upload Controller
 * Handles image processing, magic-byte security verification,
 * Cloudinary streaming, and persistent local storage fallback.
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Persistent uploads directory at workspace root
const uploadsDir = path.resolve(__dirname, '../../../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Check if Cloudinary is configured with non-placeholder credentials
const isCloudinaryConfigured = Boolean(
  config.cloudinary.cloudName &&
  config.cloudinary.apiKey &&
  config.cloudinary.apiSecret &&
  !config.cloudinary.cloudName.includes('your_') &&
  !config.cloudinary.apiKey.includes('your_')
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  });
}

/**
 * Validate image buffer headers (magic bytes) to guarantee legitimate JPEG, PNG, or WebP
 * @param {Buffer} buffer
 * @returns {boolean}
 */
const isValidImageBuffer = (buffer) => {
  if (!buffer || buffer.length < 12) return false;

  // 1. Defeat SVG disguise in buffer
  const textHeader = buffer.slice(0, 200).toString('utf8').toLowerCase();
  if (
    textHeader.includes('<svg') ||
    textHeader.includes('<?xml') ||
    textHeader.includes('<html') ||
    textHeader.includes('<script')
  ) {
    return false;
  }

  // 2. Check JPEG magic bytes: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return true;
  }

  // 3. Check PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return true;
  }

  // 4. Check WebP: 'RIFF' at 0..3 and 'WEBP' at 8..11
  const riff = buffer.toString('ascii', 0, 4);
  const webp = buffer.toString('ascii', 8, 12);
  if (riff === 'RIFF' && webp === 'WEBP') {
    return true;
  }

  return false;
};

/**
 * Stream buffer to Cloudinary
 * @param {Buffer} buffer
 * @param {string} originalname
 * @returns {Promise<string>} Secure HTTPS URL
 */
const uploadToCloudinary = (buffer, originalname) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'stayfinder/properties',
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result || !result.secure_url) {
          return reject(new Error('Cloudinary response did not return a secure URL.'));
        }
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
};

/**
 * Save buffer to local persistent disk storage
 * @param {Buffer} buffer
 * @param {string} ext
 * @returns {Promise<string>} Relative URL path e.g. /uploads/property-1718293.jpg
 */
const saveToLocalDisk = async (buffer, ext) => {
  const safeExt = ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
  const filename = `property-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;
  const filepath = path.join(uploadsDir, filename);

  await fs.promises.writeFile(filepath, buffer);
  return `/uploads/${filename}`;
};

/**
 * Upload multiple property photographs
 * POST /api/host/upload-photos
 * POST /api/upload
 */
export const uploadPhotos = async (req, res, next) => {
  try {
    // Collect all uploaded files from any supported field name
    const files = [];
    if (Array.isArray(req.files)) {
      files.push(...req.files);
    } else if (req.files && typeof req.files === 'object') {
      for (const field of Object.values(req.files)) {
        if (Array.isArray(field)) {
          files.push(...field);
        }
      }
    } else if (req.file) {
      files.push(req.file);
    }

    if (files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No image files provided. Please select at least one photograph to upload.',
      });
    }

    // Process and validate all images
    const uploadedUrls = [];

    for (const file of files) {
      // Validate magic bytes
      if (!isValidImageBuffer(file.buffer)) {
        return res.status(400).json({
          success: false,
          message: `The file "${file.originalname}" is not a valid JPEG, PNG, or WebP image.`,
        });
      }

      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';

      if (isCloudinaryConfigured) {
        try {
          const cloudinaryUrl = await uploadToCloudinary(file.buffer, file.originalname);
          uploadedUrls.push(cloudinaryUrl);
        } catch (cloudErr) {
          console.warn('[StayFinder Storage] Cloudinary upload failed; falling back to persistent local storage:', cloudErr.message);
          const localUrl = await saveToLocalDisk(file.buffer, ext);
          uploadedUrls.push(localUrl);
        }
      } else {
        const localUrl = await saveToLocalDisk(file.buffer, ext);
        uploadedUrls.push(localUrl);
      }
    }

    return res.status(200).json({
      success: true,
      message: `${uploadedUrls.length} photograph${uploadedUrls.length === 1 ? '' : 's'} uploaded successfully.`,
      data: {
        urls: uploadedUrls,
        provider: isCloudinaryConfigured ? 'cloudinary' : 'local',
      },
    });
  } catch (err) {
    next(err);
  }
};

const privateIdentityDir = path.resolve(__dirname, '../../../private_uploads/identity');
if (!fs.existsSync(privateIdentityDir)) {
  fs.mkdirSync(privateIdentityDir, { recursive: true });
}

const IDENTITY_FILENAME_REGEX = /^id-(?:[a-f0-9]{24}-)?\d+-[a-f0-9]+\.(jpg|jpeg|png|webp)$/i;

/**
 * Resolves a safe absolute path inside private_uploads/identity (anti-path-traversal)
 * @param {string} filename
 * @returns {string|null}
 */
export const getPrivateIdentityFilePath = (filename) => {
  if (!filename || typeof filename !== 'string') return null;
  const base = path.basename(filename);
  if (base !== filename || !IDENTITY_FILENAME_REGEX.test(base)) {
    return null;
  }
  const resolved = path.resolve(privateIdentityDir, base);
  if (!resolved.startsWith(privateIdentityDir + path.sep)) {
    return null;
  }
  return resolved;
};

/**
 * Upload private host identity verification document (never served via public /uploads or public CDN)
 * POST /api/host/upload-identity
 */
export const uploadIdentityDocument = async (req, res, next) => {
  try {
    const files = [];
    if (Array.isArray(req.files)) {
      files.push(...req.files);
    } else if (req.files && typeof req.files === 'object') {
      for (const field of Object.values(req.files)) {
        if (Array.isArray(field)) {
          files.push(...field);
        }
      }
    } else if (req.file) {
      files.push(req.file);
    }

    if (files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No identity document file provided. Please upload a JPEG, PNG, or WebP image.',
      });
    }

    const file = files[0];
    if (!isValidImageBuffer(file.buffer)) {
      return res.status(400).json({
        success: false,
        message: `The file "${file.originalname}" is not a valid JPEG, PNG, or WebP image.`,
      });
    }

    const rawExt = path.extname(file.originalname).toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(rawExt) ? rawExt : '.jpg';
    const ownerHex = String(req.user?._id || '');
    const ownerPrefix = /^[a-f0-9]{24}$/i.test(ownerHex) ? `${ownerHex.toLowerCase()}-` : '';
    const filename = `id-${ownerPrefix}${Date.now()}-${crypto.randomBytes(8).toString('hex')}${safeExt}`;
    const filepath = path.join(privateIdentityDir, filename);

    await fs.promises.writeFile(filepath, file.buffer);

    return res.status(200).json({
      success: true,
      message: 'Identity document uploaded securely for verification review.',
      data: {
        documentFile: filename,
        filename,
        originalName: path.basename(file.originalname),
        mimeType: file.mimetype,
        size: file.size,
      },
    });
  } catch (err) {
    next(err);
  }
};

export default {
  uploadPhotos,
  uploadIdentityDocument,
  getPrivateIdentityFilePath,
};
