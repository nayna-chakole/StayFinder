/**
 * StayFinder Express Application
 * MVC Core Application Config
 */

import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import listingRoutes from './routes/listing.routes.js';
import bookingRoutes from './routes/booking.routes.js';
import reviewRoutes from './routes/review.routes.js';
import wishlistRoutes from './routes/wishlist.routes.js';
import hostRoutes from './routes/host.routes.js';
import currencyRoutes from './routes/currency.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import adminRoutes from './routes/admin.routes.js';
import { uploadPhotos } from './controllers/upload.controller.js';
import { handleUpload } from './middleware/upload.js';
import { protect } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';
import { config } from './config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

export const isOriginAllowed = (origin, env = (process.env.NODE_ENV || config.env)) => {
  // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
  if (!origin) return true;

  // In development and non-forced test environments, allow all origins
  if (env === 'development' || (env === 'test' && !process.env.FORCE_CORS_CHECK)) {
    return true;
  }

  const allowedOrigins = [
    config.clientUrl,
    'http://localhost:3000',
    'http://localhost:5173',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:5173',
  ].filter(Boolean);

  if (process.env.ALLOWED_ORIGINS) {
    const customOrigins = process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
    allowedOrigins.push(...customOrigins);
  }

  const cleanOrigin = origin.trim().replace(/\/+$/, '').toLowerCase();
  const cleanAllowed = allowedOrigins.map((o) => o.trim().replace(/\/+$/, '').toLowerCase());

  // Strictly check explicit origins: no wildcards, no .run.app suffix trust
  return cleanAllowed.includes(cleanOrigin);
};

export const createApp = () => {
  const app = express();

  // Trust reverse proxy hops (e.g. Google Cloud Run, load balancers)
  app.set('trust proxy', 1);

  // Basic request logger in dev
  if (config.env === 'development') {
    app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () => {
        const duration = Date.now() - start;
        if (req.originalUrl.startsWith('/api')) {
          console.log(`[API] ${req.method} ${req.originalUrl} ${res.statusCode} (${duration}ms)`);
        }
      });
      next();
    });
  }

  // Cross-Origin Resource Sharing
  app.use(
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          return callback(null, true);
        }
        const corsError = new Error('Cross-Origin Request Blocked by StayFinder CORS Policy');
        corsError.statusCode = 403;
        return callback(corsError);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    })
  );

  // Body and cookie parsing
  app.use(
    express.json({
      limit: '10mb',
      verify: (req, res, buf) => {
        req.rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser());

  // Serve uploaded images statically
  app.use('/uploads', express.static(uploadsDir));

  // Mount API modules
  app.use('/api', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/upload', protect, handleUpload, uploadPhotos);
  app.use('/api/listings', listingRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/wishlist', wishlistRoutes);
  app.use('/api/host', hostRoutes);
  app.use('/api/currency', currencyRoutes);
  app.use('/api/admin', adminRoutes);

  // Fallback for missing API routes
  app.use('/api/*', notFoundHandler);

  // Global Error Handler
  app.use(errorHandler);

  return app;
};

export default createApp;
