/**
 * StayFinder Unified Development & Production Server
 * Bridges Express backend and Vite frontend SPA
 */

import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { createApp } from './server/src/app.js';
import { connectDB } from './server/src/config/db.js';
import { config } from './server/src/config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function start() {
  const app = createApp();

  // Connect to Database
  await connectDB();

  const isProduction = process.env.NODE_ENV === 'production';
  const isTest = process.env.NODE_ENV === 'test';

  // Validate environment configuration in production to prevent startup with insecure defaults
  if (isProduction) {
    const { validateProductionConfig } = await import('./server/src/config/env.js');
    const validation = validateProductionConfig(config);
    if (!validation.valid) {
      console.error('[StayFinder Security] Production configuration errors detected:');
      validation.errors.forEach((e: string) => console.error(`  - ${e}`));
      throw new Error(`Invalid production configuration: ${validation.errors.join('; ')}`);
    }
    if (validation.warnings.length > 0) {
      console.warn('[StayFinder Security] Production configuration warnings:');
      validation.warnings.forEach((w: string) => console.warn(`  - ${w}`));
    }
  }

  // Auto-seed initial curated destination properties in dev or if database is brand new
  if (!isTest) {
    try {
      const ListingModel = (await import('./server/src/models/Listing.js')).default;
      const count = await ListingModel.countDocuments();
      if (!isProduction || count === 0) {
        const { seedDatabase } = await import('./server/src/scripts/seed.js');
        await seedDatabase();
      } else {
        const { ensureAdminAccount } = await import('./server/src/services/adminSetup.service.js');
        await ensureAdminAccount();
      }
      const { migratePendingHostStatuses } = await import('./server/src/services/hostMigration.service.js');
      const migrationResult = await migratePendingHostStatuses();
      if (
        !migrationResult.skipped &&
        (migrationResult.updatedUsers > 0 ||
          migrationResult.updatedApplications > 0 ||
          migrationResult.updatedListings > 0)
      ) {
        console.log(
          `[StayFinder] Migrated legacy pending host records: ${migrationResult.updatedUsers} users, ${migrationResult.updatedApplications} applications, ${migrationResult.updatedListings} listings`
        );
      }
    } catch (seedErr: any) {
      console.warn('[StayFinder] Auto-seed sync note:', seedErr.message);
    }
  }

  // Parse command line arguments (e.g. tsx server.ts --port 3000 --host 0.0.0.0)
  const args = process.argv.slice(2);
  let cliPort: number | null = null;
  let cliHost = '0.0.0.0';

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--port' && args[i + 1]) {
      cliPort = parseInt(args[i + 1], 10);
    }
    if (args[i] === '--host' && args[i + 1]) {
      cliHost = args[i + 1];
    }
  }

  // AI Studio Dev server must run on port 3000
  const port = cliPort || (isProduction ? parseInt(process.env.PORT || '3000', 10) : 3000);
  const host = cliHost;

  if (!isProduction) {
    // Mount Vite development middlewares for hot module reloading and direct SPA serving
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    console.log('[StayFinder] Vite middleware integrated in development mode');
  } else {
    // In production, serve the built static SPA
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      if (req.originalUrl.startsWith('/api')) {
        return next();
      }
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
    console.log(`[StayFinder] Serving static assets from ${distPath}`);
  }

  app.listen(port, host, () => {
    console.log(`[StayFinder] Application server listening on http://${host}:${port}`);
    console.log(`[StayFinder] Health check: http://${host}:${port}/api/health`);
  });
}

start().catch((err) => {
  console.error('[StayFinder] Fatal startup error:', err);
  process.exit(1);
});
