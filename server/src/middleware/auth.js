/**
 * Authentication and Authorization Middleware
 * Verifies JWT tokens from HTTP-only cookies or Authorization Bearer headers,
 * loads the authenticated user, and enforces role access controls.
 */

import User from '../models/User.js';
import { verifyToken } from '../utils/token.js';
import mongoose from 'mongoose';

export const protect = async (req, res, next) => {
  let token = null;

  // 1. Check HTTP-only cookie first
  if (req.cookies && req.cookies.stayfinder_token) {
    token = req.cookies.stayfinder_token;
  }
  // 2. Fall back to Authorization Bearer header
  else if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. No session token provided.',
    });
  }

  try {
    const decoded = verifyToken(token);

    // If database is available, fetch full fresh user document
    if (mongoose.connection.readyState === 1) {
      const user = await User.findById(decoded.id).select('-passwordHash');
      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'The user belonging to this session token no longer exists.',
        });
      }
      req.user = user;
    } else {
      // In stateless token fallback
      req.user = {
        _id: decoded.id,
        id: decoded.id,
        role: decoded.role || 'guest',
      };
    }

    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication session. Please log in again.',
    });
  }
};

/**
 * Role-based authorization middleware
 * @param  {...string} roles Allowed roles ('host', 'guest', etc.)
 */
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden. Role '${req.user?.role || 'anonymous'}' is not authorized to access this resource. Required: ${roles.join(' or ')}.`,
      });
    }
    next();
  };
};

/**
 * Enforces that user has the host or admin role
 */
export const requireApprovedHost = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. No session user found.',
    });
  }

  if (req.user.role === 'admin' || req.user.role === 'host') {
    return next();
  }

  return res.status(403).json({
    success: false,
    message: `Forbidden. Role 'host' is required. Current role: '${req.user.role}'.`,
  });
};

/**
 * Optional authentication middleware
 * Attaches user to req.user if a valid token is present, but allows unauthenticated requests to proceed.
 */
export const optionalAuth = async (req, res, next) => {
  let token = null;

  if (req.cookies && req.cookies.stayfinder_token) {
    token = req.cookies.stayfinder_token;
  } else if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return next();
  }

  try {
    const decoded = verifyToken(token);
    if (mongoose.connection.readyState === 1) {
      const user = await User.findById(decoded.id).select('-passwordHash');
      if (user) req.user = user;
    } else {
      req.user = {
        _id: decoded.id,
        id: decoded.id,
        role: decoded.role || 'guest',
      };
    }
  } catch {
    // Ignore invalid tokens for optional auth
  }

  next();
};
