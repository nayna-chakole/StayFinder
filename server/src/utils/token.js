/**
 * StayFinder JWT and Cookie Utilities
 * Secure token signing, verification, and cookie transmission
 */

import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

export const generateToken = (userId, role) => {
  return jwt.sign({ id: userId, role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
};

export const verifyToken = (token) => {
  return jwt.verify(token, config.jwtSecret);
};

export const sendAuthCookie = (res, token) => {
  const isProduction = config.env === 'production';

  res.cookie('stayfinder_token', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: config.cookieMaxAge,
    path: '/',
  });
};

export const clearAuthCookie = (res) => {
  const isProduction = config.env === 'production';

  res.clearCookie('stayfinder_token', {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  });
};
