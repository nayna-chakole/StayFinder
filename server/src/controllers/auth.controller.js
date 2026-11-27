/**
 * StayFinder Authentication Controller
 * Implements register, login, logout, and current user retrieval
 */

import crypto from 'node:crypto';
import User from '../models/User.js';
import { generateToken, sendAuthCookie, clearAuthCookie } from '../utils/token.js';
import { isValidImageUrl } from '../validators/listing.validator.js';
import { sendPasswordResetOtp } from '../services/email.service.js';

/**
 * Register a new user
 * POST /api/auth/register
 */
export const register = async (req, res, next) => {
  try {
    const { name, email, password, role = 'guest', bio = '', avatar = '' } = req.body;

    const normalizedEmail = email.toLowerCase().trim();

    // Check for existing user
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email address is already registered.',
      });
    }

    if (String(role).toLowerCase() === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Administrator accounts cannot be self-registered.',
      });
    }

    // Hash password
    const passwordHash = await User.hashPassword(password);

    // Create user record
    const targetRole = role === 'host' ? 'host' : 'guest';
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: targetRole,
      hostStatus: targetRole === 'host' ? 'approved' : 'none',
      bio,
      avatar,
    });

    // Generate JWT token
    const token = generateToken(user._id, user.role);

    // Transmit secure HTTP-only cookie
    sendAuthCookie(res, token);

    res.status(201).json({
      success: true,
      message: 'Account registered successfully',
      data: {
        user: user.toJSON(),
        token, // Included for client-side storage versatility
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Log in an existing user
 * POST /api/auth/login
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const normalizedEmail = email.toLowerCase().trim();

    // Explicitly query passwordHash since it is configured with select: false
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = generateToken(user._id, user.role);

    sendAuthCookie(res, token);

    res.status(200).json({
      success: true,
      message: 'Logged in successfully',
      data: {
        user: user.toJSON(),
        token,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Log out user by clearing session cookie
 * POST /api/auth/logout
 */
export const logout = async (req, res) => {
  clearAuthCookie(res);
  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
};

/**
 * Get currently authenticated user profile
 * GET /api/auth/me
 */
export const getMe = async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
};

/**
 * Generate 6-digit email verification OTP for password reset
 * POST /api/auth/forgot-password
 */
export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email || typeof email !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select(
      '+resetPasswordOtpHash +resetPasswordOtpExpire +resetPasswordOtpAttempts +resetPasswordOtpLastSent'
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No registered user account found with that email address.',
      });
    }

    // Enforce 60-second resend cooldown
    if (user.resetPasswordOtpLastSent) {
      const elapsedMs = Date.now() - new Date(user.resetPasswordOtpLastSent).getTime();
      const COOLDOWN_MS = 60 * 1000;
      if (elapsedMs < COOLDOWN_MS) {
        const remainingSeconds = Math.ceil((COOLDOWN_MS - elapsedMs) / 1000);
        return res.status(429).json({
          success: false,
          message: `Please wait ${remainingSeconds} seconds before requesting a new verification code.`,
          retryAfter: remainingSeconds,
        });
      }
    }

    // Generate secure 6-digit numeric OTP
    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = crypto.createHash('sha256').update(otp).digest('hex');

    // Generate legacy reset token for backward compatibility
    const resetToken = crypto.randomBytes(32).toString('hex');

    // Save hashed OTP (10 minute expiry) and reset token
    user.resetPasswordOtpHash = otpHash;
    user.resetPasswordOtpExpire = new Date(Date.now() + 10 * 60 * 1000);
    user.resetPasswordOtpAttempts = 0;
    user.resetPasswordOtpLastSent = new Date();
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpire = new Date(Date.now() + 60 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    // Dispatch OTP via email service
    await sendPasswordResetOtp({
      email: normalizedEmail,
      name: user.name,
      otp,
    });

    const isProduction = process.env.NODE_ENV === 'production';

    res.status(200).json({
      success: true,
      message: 'A 6-digit verification code has been sent to your email address.',
      data: {
        email: normalizedEmail,
        expiresIn: '10 minutes',
        resendCooldown: 60,
        // Only provide tokens in non-production environments to support automated test suites
        ...(!isProduction ? { resetToken, testOtp: otp } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Verify 6-digit email OTP
 * POST /api/auth/verify-otp
 */
export const verifyOtp = async (req, res, next) => {
  try {
    const { email, otp, code } = req.body;
    const candidateOtp = String(otp || code || '').trim();

    if (!email || typeof email !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Email address is required.',
      });
    }

    if (!candidateOtp || !/^\d{6}$/.test(candidateOtp)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid 6-digit numeric verification code.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select(
      '+resetPasswordOtpHash +resetPasswordOtpExpire +resetPasswordOtpAttempts'
    );

    if (!user || !user.resetPasswordOtpHash) {
      return res.status(400).json({
        success: false,
        message: 'No active verification code found for this account. Please request a new code.',
      });
    }

    // Check expiration (10 minutes)
    if (new Date() > new Date(user.resetPasswordOtpExpire)) {
      user.resetPasswordOtpHash = undefined;
      user.resetPasswordOtpExpire = undefined;
      await user.save({ validateBeforeSave: false });
      return res.status(400).json({
        success: false,
        message: 'Verification code has expired. Please request a new one.',
      });
    }

    // Check maximum attempts (5 allowed)
    if ((user.resetPasswordOtpAttempts || 0) >= 5) {
      user.resetPasswordOtpHash = undefined;
      user.resetPasswordOtpExpire = undefined;
      await user.save({ validateBeforeSave: false });
      return res.status(429).json({
        success: false,
        message: 'Maximum verification attempts exceeded. For your security, this code has been invalidated. Please request a new code.',
      });
    }

    // Compute SHA-256 hash and compare
    const candidateHash = crypto.createHash('sha256').update(candidateOtp).digest('hex');
    if (candidateHash !== user.resetPasswordOtpHash) {
      user.resetPasswordOtpAttempts = (user.resetPasswordOtpAttempts || 0) + 1;
      const remaining = 5 - user.resetPasswordOtpAttempts;
      await user.save({ validateBeforeSave: false });

      return res.status(400).json({
        success: false,
        message:
          remaining > 0
            ? `Invalid verification code. You have ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : 'Invalid verification code. Maximum attempts exceeded. Code has been invalidated.',
        attemptsRemaining: Math.max(0, remaining),
      });
    }

    // Success: Generate verified single-use reset token valid for 15 minutes
    const verifiedResetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = verifiedResetToken;
    user.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000);
    // Invalidate OTP (single-use)
    user.resetPasswordOtpHash = undefined;
    user.resetPasswordOtpExpire = undefined;
    user.resetPasswordOtpAttempts = 0;
    await user.save({ validateBeforeSave: false });

    res.status(200).json({
      success: true,
      message: 'Verification code confirmed. You may now create your new password.',
      data: {
        email: normalizedEmail,
        resetToken: verifiedResetToken,
        verified: true,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Reset password using valid reset token or verified OTP
 * POST /api/auth/reset-password
 * POST /api/auth/reset-password/:token
 */
export const resetPassword = async (req, res, next) => {
  try {
    const token = req.params.token || req.body.resetToken;
    const { password, newPassword, email, otp, code } = req.body;
    const targetPassword = newPassword || password;

    if (!targetPassword || typeof targetPassword !== 'string' || targetPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password is required and must be at least 6 characters long.',
      });
    }

    let user = null;

    // Flow A: Direct reset using email + 6-digit OTP
    if (email && (otp || code)) {
      const candidateOtp = String(otp || code).trim();
      const normalizedEmail = String(email).toLowerCase().trim();

      user = await User.findOne({ email: normalizedEmail }).select(
        '+passwordHash +resetPasswordOtpHash +resetPasswordOtpExpire +resetPasswordOtpAttempts +resetPasswordToken +resetPasswordExpire'
      );

      if (!user || !user.resetPasswordOtpHash) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired verification code.',
        });
      }

      if (new Date() > new Date(user.resetPasswordOtpExpire)) {
        return res.status(400).json({
          success: false,
          message: 'Verification code has expired. Please request a new one.',
        });
      }

      if ((user.resetPasswordOtpAttempts || 0) >= 5) {
        return res.status(429).json({
          success: false,
          message: 'Maximum verification attempts exceeded. Please request a new code.',
        });
      }

      const candidateHash = crypto.createHash('sha256').update(candidateOtp).digest('hex');
      if (candidateHash !== user.resetPasswordOtpHash) {
        user.resetPasswordOtpAttempts = (user.resetPasswordOtpAttempts || 0) + 1;
        await user.save({ validateBeforeSave: false });
        return res.status(400).json({
          success: false,
          message: 'Invalid verification code.',
        });
      }
    } else if (token) {
      // Flow B: Reset using verified resetToken
      user = await User.findOne({
        resetPasswordToken: token,
        resetPasswordExpire: { $gt: new Date() },
      }).select('+passwordHash +resetPasswordToken +resetPasswordExpire');

      if (!user) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired password reset token.',
        });
      }
    } else {
      return res.status(400).json({
        success: false,
        message: 'A valid password reset token or verification code is required.',
      });
    }

    // Hash and store new password
    user.passwordHash = await User.hashPassword(targetPassword);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    user.resetPasswordOtpHash = undefined;
    user.resetPasswordOtpExpire = undefined;
    user.resetPasswordOtpAttempts = 0;
    await user.save();

    // Issue refreshed session cookie and token
    const sessionToken = generateToken(user._id, user.role);
    sendAuthCookie(res, sessionToken);

    res.status(200).json({
      success: true,
      message: 'Your password has been reset successfully. You are now signed in.',
      data: {
        user: user.toJSON(),
        token: sessionToken,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Update authenticated user profile (name, bio, avatar, role, password)
 * PUT /api/auth/profile
 * PUT /api/auth/me
 */
export const updateProfile = async (req, res, next) => {
  try {
    const { name, bio, avatar, role, currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found.',
      });
    }

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Name must be at least 2 characters long.',
        });
      }
      user.name = name.trim();
    }

    if (bio !== undefined) {
      user.bio = typeof bio === 'string' ? bio.trim().slice(0, 500) : '';
    }

    if (avatar !== undefined) {
      const trimmedAvatar = typeof avatar === 'string' ? avatar.trim() : '';
      if (trimmedAvatar && !isValidImageUrl(trimmedAvatar)) {
        return res.status(400).json({
          success: false,
          message: 'Avatar must be a valid JPEG, PNG, or WebP image URL (SVG and unsafe formats are not permitted).',
        });
      }
      user.avatar = trimmedAvatar;
    }

    if (req.body.hostStatus !== undefined) {
      if (req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Forbidden. You cannot modify your own host approval status.',
        });
      }
      user.hostStatus = req.body.hostStatus;
    }

    if (req.body.identityVerification !== undefined || req.body.isIdentityVerified !== undefined) {
      if (req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Forbidden. Identity verification status can only be set through administrator review.',
        });
      }
    }

    if (role !== undefined) {
      if (String(role).toLowerCase() === 'admin' && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Forbidden. You cannot assign administrator privileges to your account.',
        });
      }
      if (!['guest', 'host'].includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'Role must be either guest or host.',
        });
      }
      if (role === 'host') {
        user.role = 'host';
        user.hostStatus = 'approved';
        user.rejectionReason = '';
      } else if (role === 'guest') {
        user.role = 'guest';
        if (user.hostStatus !== 'approved') {
          user.hostStatus = 'none';
        }
      }
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password is required to set a new password.',
        });
      }

      const isCurrentValid = await user.matchPassword(currentPassword);
      if (!isCurrentValid) {
        return res.status(400).json({
          success: false,
          message: 'Current password does not match.',
        });
      }

      if (typeof newPassword !== 'string' || newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'New password must be at least 6 characters long.',
        });
      }

      user.passwordHash = await User.hashPassword(newPassword);
    }

    await user.save();

    // Re-issue updated token
    const token = generateToken(user._id, user.role);
    sendAuthCookie(res, token);

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: {
        user: user.toJSON(),
        token,
      },
    });
  } catch (err) {
    next(err);
  }
};
