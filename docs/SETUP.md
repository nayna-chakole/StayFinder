# StayFinder Setup & VS Code Local Execution Guide

This guide explains how to clone, configure, run, test, and build StayFinder in VS Code without committing secrets to GitHub.

---

## 1. Prerequisites

- **Node.js**: v20+ LTS recommended (v18+ minimum; Node's built-in `node --test` runner is used for tests)
- **npm**: v9+
- **Git**: Any modern version
- **MongoDB** *(optional for local dev)*: Local MongoDB or MongoDB Atlas URI. If `MONGODB_URI` is left blank or unavailable locally in development, `MongoMemoryServer` boots automatically and seeds sample properties.

---

## 2. Environment Variables (`.env`)

Copy the sanitized template in the repository root:

```bash
cp .env.example .env
```

Never commit `.env` (it is ignored by `.gitignore`).

| Variable | Purpose | Local Dev Default / Example |
| :--- | :--- | :--- |
| `NODE_ENV` | Runtime mode (`development` or `production`) | `development` |
| `PORT` | Unified server port | `3000` |
| `CLIENT_URL` | Primary frontend origin for CORS | `http://localhost:3000` |
| `ALLOWED_ORIGINS` | Comma-separated extra CORS origins in prod | `http://localhost:3000` |
| `MONGODB_URI` | MongoDB Atlas / local connection URI | `mongodb://127.0.0.1:27017/stayfinder` |
| `JWT_SECRET` | Session token signing key (32+ chars in prod) | Generated random string |
| `JWT_EXPIRES_IN` | JWT TTL | `7d` |
| `COOKIE_MAX_AGE_MS` | Cookie TTL in ms | `604800000` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Optional cloud image storage | Local `/uploads` used when blank |
| `MAPS_PROVIDER`, `VITE_MAPS_API_KEY` | Optional Google Maps / Mapbox key | Leaflet works without a key |
| `VITE_API_BASE_URL` | Client API prefix | `/api` |
| `STRIPE_PUBLIC_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Optional Stripe Elements keys | Leave placeholders for built-in test checkout |
| `PAYMENT_HOLD_WINDOW_MINUTES` | Unpaid booking hold duration | `15` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional SMTP for forgot-password OTP emails | Logs OTP in dev console if omitted |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Optional bootstrap administrator account | Only created if env vars are supplied |

---

## 3. Running in VS Code

### Option A: Unified Full-Stack Server (Recommended)
Runs the Express API (`server/src/*`) + Vite React middleware (`client/src/*`) together on port `3000`:

```bash
npm install
npm run dev
```

- **App URL**: `http://localhost:3000`
- **API Health**: `http://localhost:3000/api/health`

### Option B: Separate Client & Server Terminals
Useful if you want independent Vite (`5173`) and Node (`3000`) terminals:

```bash
# Terminal 1 — Backend API (port 3000)
npm run dev:server

# Terminal 2 — Frontend Vite dev server (port 5173, proxies /api & /uploads to 3000)
npm run dev:client
```

### Seed Database Manually
Startup auto-seeds when the database has `0` listings (or in development). To run seeding explicitly against your `MONGODB_URI`:

```bash
npm run seed
```

---

## 4. Running Tests, Lint & Production Build

```bash
# Run all 15 automated backend & security test suites
npm test

# Type-check project
npm run lint

# Build production client bundle into dist/
npm run build

# Preview / serve the production bundle via Express
NODE_ENV=production npm start
```

Individual suite shortcuts are also available (`npm run test:auth`, `npm run test:bookings`, `npm run test:payments`, `npm run test:security`, `npm run test:integration`, etc. — see `package.json`).

---

## 5. GitHub Pre-Push Checklist (Manual Push)

1. Confirm `.env`, `node_modules/`, `dist/`, and uploaded user files inside `uploads/*` (other than `.gitkeep`) are **not** staged.
2. Verify no personal credentials exist in tracked files.
3. Initialize Git (if needed), inspect `git status`, commit locally, and push manually to your GitHub repository.
