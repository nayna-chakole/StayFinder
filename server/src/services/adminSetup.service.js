/**
 * StayFinder Admin Account Setup Service
 * Securely checks for and initializes the first administrator account
 * strictly from environment variables (never hardcoding credentials).
 */

import User from '../models/User.js';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/;

/**
 * Ensures an administrator account exists if ADMIN_EMAIL and ADMIN_PASSWORD are provided.
 * If an admin account already exists in the database, does nothing.
 *
 * @param {Object} [options]
 * @param {string} [options.adminEmail] Override email (used in unit tests)
 * @param {string} [options.adminPassword] Override password (used in unit tests)
 * @param {string} [options.adminName] Optional admin display name
 * @returns {Promise<{ status: 'exists' | 'created' | 'promoted' | 'skipped', email?: string, reason?: string }>}
 */
export async function ensureAdminAccount(options = {}) {
  const existingAdmin = await User.findOne({ role: 'admin' }).select('_id email role');
  if (existingAdmin) {
    return {
      status: 'exists',
      email: existingAdmin.email,
    };
  }

  const rawEmail = options.adminEmail ?? process.env.ADMIN_EMAIL;
  const rawPassword = options.adminPassword ?? process.env.ADMIN_PASSWORD;
  const adminName = (options.adminName ?? process.env.ADMIN_NAME ?? 'StayFinder Admin').trim();

  if (!rawEmail || typeof rawEmail !== 'string' || !EMAIL_REGEX.test(rawEmail.trim())) {
    return {
      status: 'skipped',
      reason: 'ADMIN_EMAIL environment variable is not configured with a valid email address.',
    };
  }

  if (!rawPassword || typeof rawPassword !== 'string' || rawPassword.length < 8) {
    return {
      status: 'skipped',
      reason: 'ADMIN_PASSWORD environment variable must be at least 8 characters long.',
    };
  }

  const normalizedEmail = rawEmail.toLowerCase().trim();
  const existingByEmail = await User.findOne({ email: normalizedEmail });

  if (existingByEmail) {
    existingByEmail.role = 'admin';
    existingByEmail.hostStatus = 'approved';
    await existingByEmail.save();
    return {
      status: 'promoted',
      email: normalizedEmail,
    };
  }

  const passwordHash = await User.hashPassword(rawPassword);
  await User.create({
    name: adminName || 'StayFinder Admin',
    email: normalizedEmail,
    passwordHash,
    role: 'admin',
    hostStatus: 'approved',
    bio: 'Platform Operations & Trust Administration',
  });

  return {
    status: 'created',
    email: normalizedEmail,
  };
}

export default {
  ensureAdminAccount,
};
