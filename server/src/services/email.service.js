/**
 * StayFinder Email Service
 * Dispatches transactional notifications, including 6-digit password reset OTPs.
 * Configured via standard SMTP environment variables.
 */

import nodemailer from 'nodemailer';
import { config } from '../config/env.js';

let transporter = null;

/**
 * Initializes and caches SMTP transporter if credentials are provided
 */
const getTransporter = () => {
  if (transporter) return transporter;

  const { smtpHost, smtpPort, smtpSecure, smtpUser, smtpPass } = config.email || {};

  if (!smtpHost || !smtpUser || !smtpPass) {
    return null;
  }

  transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort || 587,
    secure: smtpSecure || false,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  return transporter;
};

/**
 * Check if the email service has a functional SMTP transport configured
 */
export const isEmailConfigured = () => {
  const { smtpHost, smtpUser, smtpPass } = config.email || {};
  return Boolean(smtpHost && smtpUser && smtpPass);
};

/**
 * Dispatches 6-digit verification OTP for password reset
 * @param {Object} options
 * @param {string} options.email - Recipient email
 * @param {string} [options.name] - User full name
 * @param {string} options.otp - 6-digit numeric OTP
 * @returns {Promise<{ sent: boolean, configured: boolean, messageId?: string, error?: string }>}
 */
export const sendPasswordResetOtp = async ({ email, name = 'Valued Traveler', otp }) => {
  const mailer = getTransporter();

  if (!mailer) {
    const isTest = process.env.NODE_ENV === 'test';
    if (!isTest) {
      console.warn(
        '[Email Service] SMTP configuration missing. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM in .env to deliver real transactional emails.'
      );
    }
    return {
      sent: isTest,
      configured: false,
      notice: 'SMTP provider not configured. Verification code generated securely.',
    };
  }

  const mailOptions = {
    from: config.email.smtpFrom || 'StayFinder Security <no-reply@stayfinder.com>',
    to: email,
    subject: `Your StayFinder Security Code: ${otp}`,
    text: `Hello ${name},\n\nYour StayFinder verification code is: ${otp}\n\nThis single-use code expires in 10 minutes. If you did not request a password reset, please secure your account immediately.\n\nWarm regards,\nThe StayFinder Security Team`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 16px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #FF385C; margin: 0; font-size: 24px; font-weight: 800;">StayFinder</h2>
          <p style="color: #6b7280; font-size: 13px; margin: 4px 0 0;">Account Verification & Security</p>
        </div>
        <p style="color: #111827; font-size: 15px; margin-bottom: 16px;">Hello <strong>${name}</strong>,</p>
        <p style="color: #4b5563; font-size: 14px; line-height: 1.5; margin-bottom: 24px;">
          We received a request to reset your StayFinder account password. Use the following 6-digit verification code to complete your security verification:
        </p>
        <div style="background-color: #f9fafb; border: 2px dashed #e5e7eb; border-radius: 12px; padding: 18px; text-align: center; margin-bottom: 24px;">
          <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #111827; font-family: monospace;">${otp}</span>
          <p style="margin: 8px 0 0; font-size: 12px; color: #6b7280; font-weight: 500;">Valid for 10 minutes · Single-use</p>
        </div>
        <p style="color: #6b7280; font-size: 12px; line-height: 1.5; margin-bottom: 0;">
          If you did not request this password reset, please ignore this email or review your account activity. Never share this code with anyone.
        </p>
      </div>
    `,
  };

  try {
    const info = await mailer.sendMail(mailOptions);
    return {
      sent: true,
      configured: true,
      messageId: info.messageId,
    };
  } catch (err) {
    console.error('[Email Service] Failed to deliver password reset email:', err.message);
    return {
      sent: false,
      configured: true,
      error: err.message,
    };
  }
};

export default {
  sendPasswordResetOtp,
  isEmailConfigured,
};
