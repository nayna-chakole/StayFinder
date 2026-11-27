/**
 * StayFinder Standalone Server Entry Point
 * Used when running server independently or in production container
 */

import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { config } from './config/env.js';

const startServer = async () => {
  const app = createApp();

  // Connect Database
  await connectDB();

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`[StayFinder Server] Running in ${config.env} mode on port ${config.port}`);
    console.log(`[StayFinder Server] Health endpoint: http://localhost:${config.port}/api/health`);
  });

  const handleShutdown = async (signal) => {
    console.log(`\n[StayFinder Server] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      console.log('[StayFinder Server] Server closed. Database disconnected.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));
};

startServer().catch((err) => {
  console.error('[StayFinder Server] Failed to bootstrap server:', err);
  process.exit(1);
});
