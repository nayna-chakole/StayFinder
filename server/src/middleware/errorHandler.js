/**
 * Global Error Handling Middleware
 * Provides standardized JSON error responses across all routes
 */

import { config } from '../config/env.js';

export const errorHandler = (err, req, res, _next) => {
  const statusCode = res.statusCode === 200 ? (err.statusCode || 500) : res.statusCode;

  console.error(`[Error] ${req.method} ${req.originalUrl}:`, err.message || err);

  const response = {
    success: false,
    message: err.message || 'Internal Server Error',
    errors: err.errors || null,
  };

  if (config.env === 'development') {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};
