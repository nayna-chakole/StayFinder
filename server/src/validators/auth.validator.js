/**
 * Authentication Input Validators
 */

import { isValidImageUrl } from './listing.validator.js';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/;

export const validateRegisterInput = (req, res, next) => {
  const { name, email, password, role, avatar } = req.body;
  const errors = [];

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    errors.push('Name is required and must be at least 2 characters long');
  }

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push('A valid email address is required');
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    errors.push('Password is required and must be at least 6 characters long');
  }

  if (role && String(role).toLowerCase() === 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Forbidden. Administrator accounts cannot be self-registered.',
    });
  }

  if (role && !['guest', 'host'].includes(role)) {
    errors.push('Role must be either guest or host');
  }

  if (avatar && typeof avatar === 'string' && avatar.trim() && !isValidImageUrl(avatar.trim())) {
    errors.push('Avatar must be a valid JPEG, PNG, or WebP image URL (SVG and unsafe formats are not permitted)');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }

  next();
};

export const validateLoginInput = (req, res, next) => {
  const { email, password } = req.body;
  const errors = [];

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push('A valid email address is required');
  }

  if (!password || typeof password !== 'string' || password.length === 0) {
    errors.push('Password is required');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }

  next();
};
