/**
 * Rate Limiting Middleware
 * Protects authentication and payment endpoints with shared, multi-instance storage (MongoDB)
 */

import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';

/**
 * Shared Multi-Instance Rate Limit Store
 * Persists hit counters and TTL expiration in MongoDB 'rate_limits' collection,
 * allowing synchronized rate limiting across horizontally scaled server instances.
 */
export class MongoRateLimitStore {
  constructor(options = {}) {
    this.prefix = options.prefix || 'rl:';
    this.windowMs = options.windowMs || 15 * 60 * 1000;
    this.collectionName = options.collectionName || 'rate_limits';
    this._memoryFallback = new Map();
    this._indexCreated = false;
  }

  init(options) {
    if (options?.windowMs) {
      this.windowMs = options.windowMs;
    }
  }

  async _getCollection() {
    if (mongoose.connection && mongoose.connection.readyState === 1) {
      const col = mongoose.connection.collection(this.collectionName);
      if (!this._indexCreated) {
        this._indexCreated = true;
        col.createIndex({ resetTime: 1 }, { expireAfterSeconds: 0 }).catch(() => {});
      }
      return col;
    }
    return null;
  }

  async increment(key) {
    const fullKey = `${this.prefix}${key}`;
    const now = new Date();
    const newResetTime = new Date(now.getTime() + this.windowMs);

    const col = await this._getCollection();
    if (col) {
      try {
        const result = await col.findOneAndUpdate(
          { _id: fullKey },
          [
            {
              $set: {
                totalHits: {
                  $cond: [
                    { $or: [{ $eq: [{ $type: '$resetTime' }, 'missing'] }, { $lte: ['$resetTime', now] }] },
                    1,
                    { $add: [{ $ifNull: ['$totalHits', 0] }, 1] },
                  ],
                },
                resetTime: {
                  $cond: [
                    { $or: [{ $eq: [{ $type: '$resetTime' }, 'missing'] }, { $lte: ['$resetTime', now] }] },
                    newResetTime,
                    '$resetTime',
                  ],
                },
              },
            },
          ],
          { upsert: true, returnDocument: 'after' }
        );

        const doc = result?.value || result;
        return {
          totalHits: doc?.totalHits || 1,
          resetTime: doc?.resetTime || newResetTime,
        };
      } catch (err) {
        console.warn('[MongoRateLimitStore] DB error, using memory fallback:', err.message);
      }
    }

    const existing = this._memoryFallback.get(fullKey);
    if (!existing || existing.resetTime <= now) {
      const entry = { totalHits: 1, resetTime: newResetTime };
      this._memoryFallback.set(fullKey, entry);
      return entry;
    }
    existing.totalHits += 1;
    return existing;
  }

  async decrement(key) {
    const fullKey = `${this.prefix}${key}`;
    const col = await this._getCollection();
    if (col) {
      try {
        await col.updateOne({ _id: fullKey, totalHits: { $gt: 0 } }, { $inc: { totalHits: -1 } });
        return;
      } catch {
        // Fallback
      }
    }
    const existing = this._memoryFallback.get(fullKey);
    if (existing && existing.totalHits > 0) {
      existing.totalHits -= 1;
    }
  }

  async resetKey(key) {
    const fullKey = `${this.prefix}${key}`;
    const col = await this._getCollection();
    if (col) {
      try {
        await col.deleteOne({ _id: fullKey });
        return;
      } catch {
        // Fallback
      }
    }
    this._memoryFallback.delete(fullKey);
  }

  async resetAll() {
    const col = await this._getCollection();
    if (col) {
      try {
        await col.deleteMany({ _id: { $regex: `^${this.prefix}` } });
        return;
      } catch {
        // Fallback
      }
    }
    this._memoryFallback.clear();
  }
}

export const authRateLimiterStore = new MongoRateLimitStore({ prefix: 'rl:auth:' });
export const paymentRateLimiterStore = new MongoRateLimitStore({ prefix: 'rl:payment:' });

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes window
  max: 30, // Limit each IP to 30 authentication attempts per window
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  store: authRateLimiterStore,
  skip: () => process.env.NODE_ENV === 'test' && !process.env.FORCE_RATE_LIMIT,
  validate: {
    xForwardedForHeader: false,
    forwardedHeader: false,
    trustProxy: false,
  },
  message: {
    success: false,
    message: 'Too many authentication attempts from this IP. Please try again after 15 minutes.',
  },
});

export const paymentRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes window
  max: 30, // 30 payment intent attempts per IP per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  store: paymentRateLimiterStore,
  skip: () => process.env.NODE_ENV === 'test' && !process.env.FORCE_RATE_LIMIT,
  validate: {
    xForwardedForHeader: false,
    forwardedHeader: false,
    trustProxy: false,
  },
  message: {
    success: false,
    message: 'Too many reservation payment requests from this IP. Please try again after 15 minutes.',
  },
});

