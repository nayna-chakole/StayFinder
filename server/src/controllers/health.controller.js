/**
 * Health Controller
 * Inspects system, database, uptime, and configuration status
 */

import { getDbStatus } from '../config/db.js';
import { config } from '../config/env.js';

export const getHealth = (req, res) => {
  const dbStatus = getDbStatus();

  res.status(200).json({
    success: true,
    status: 'online',
    service: 'StayFinder API Engine',
    version: '1.0.0',
    environment: config.env,
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    database: dbStatus,
    integrations: {
      cloudinaryConfigured: Boolean(config.cloudinary.cloudName && config.cloudinary.apiKey),
      mapsConfigured: Boolean(config.maps.apiKey),
      mapsProvider: config.maps.provider,
    },
  });
};
