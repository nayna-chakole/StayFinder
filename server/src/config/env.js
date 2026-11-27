/**
 * StayFinder Environment Configuration
 * Centralized, validated environment configuration
 */

import dotenv from 'dotenv';
import path from 'path';

// Load .env from root or server directory
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/stayfinder',
  jwtSecret: process.env.JWT_SECRET || 'stayfinder_dev_jwt_secret_change_in_production_key_32bytes',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieMaxAge: parseInt(process.env.COOKIE_MAX_AGE_MS || '604800000', 10), // 7 days in ms
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  maps: {
    apiKey: process.env.VITE_MAPS_API_KEY || process.env.MAPS_API_KEY || '',
    provider: process.env.MAPS_PROVIDER || 'google', // 'google' or 'mapbox'
  },
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    publishableKey: process.env.STRIPE_PUBLIC_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    holdWindowMinutes: parseInt(process.env.PAYMENT_HOLD_WINDOW_MINUTES || '15', 10),
  },
  email: {
    smtpHost: process.env.SMTP_HOST || '',
    smtpPort: parseInt(process.env.SMTP_PORT || '587', 10),
    smtpSecure: process.env.SMTP_SECURE === 'true',
    smtpUser: process.env.SMTP_USER || '',
    smtpPass: process.env.SMTP_PASS || '',
    smtpFrom: process.env.SMTP_FROM || 'StayFinder Security <no-reply@stayfinder.com>',
  },
};

/**
 * Validates production environment configuration to prevent insecure deployments
 * @param {Object} [cfg] Optional configuration override to test
 * @returns {{ valid: boolean, errors: string[], warnings: string[] }}
 */
export function validateProductionConfig(cfg = config) {
  const errors = [];
  const warnings = [];

  const isProd = cfg.env === 'production';

  // 1. JWT Secret Validation
  if (isProd) {
    if (!process.env.JWT_SECRET) {
      errors.push('JWT_SECRET is required in production.');
    } else if (process.env.JWT_SECRET.length < 32) {
      errors.push('JWT_SECRET must be at least 32 characters long for production security.');
    } else if (process.env.JWT_SECRET.includes('dev_jwt_secret')) {
      errors.push('JWT_SECRET must not use the default development secret placeholder.');
    }
  }

  // 2. Database URI Validation
  if (isProd) {
    if (!process.env.MONGODB_URI) {
      errors.push('MONGODB_URI is required in production (MongoDB Atlas or managed cluster).');
    } else if (
      process.env.MONGODB_URI.includes('127.0.0.1') ||
      process.env.MONGODB_URI.includes('localhost')
    ) {
      warnings.push('MONGODB_URI points to localhost/127.0.0.1. Verify this is intentional in production.');
    }
  }

  // 3. Client URL / CORS Origin
  if (isProd) {
    if (!process.env.CLIENT_URL) {
      warnings.push('CLIENT_URL not explicitly set; defaulting to http://localhost:3000.');
    }
  }

  // 4. Stripe Production Keys
  if (isProd && cfg.stripe.secretKey) {
    if (cfg.stripe.secretKey.startsWith('sk_live_')) {
      warnings.push('STRIPE_SECRET_KEY is running in live production mode.');
    }
    if (!cfg.stripe.webhookSecret) {
      errors.push('STRIPE_WEBHOOK_SECRET is required when Stripe payments are active in production.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

