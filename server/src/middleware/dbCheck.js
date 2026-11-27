/**
 * Database Readiness Middleware
 * Ensures operations dependent on MongoDB return clear 503 Service Unavailable
 * if the database is currently offline or disconnected.
 */

import mongoose from 'mongoose';

export const requireDatabase = (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message:
        'Database service is currently unavailable. Please verify MONGODB_URI in your environment configuration.',
      databaseStatus: {
        readyState: mongoose.connection.readyState,
        state: ['disconnected', 'connected', 'connecting', 'disconnecting'][
          mongoose.connection.readyState
        ] || 'unknown',
      },
    });
  }
  next();
};
