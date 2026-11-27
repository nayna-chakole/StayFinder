# StayFinder Production & Deployment Guide (Module 5)

This guide covers building, validating, and deploying StayFinder to production platforms such as Render, Railway, Fly.io, or Google Cloud Run.

---

## 1. Production Security & Startup Checks

When `NODE_ENV=production`, `server.ts` executes `validateProductionConfig()` (`server/src/config/env.js`) before binding the HTTP port and throws immediately if any critical security variable is misconfigured:

1. **`JWT_SECRET`** must be set, at least **32 characters** long, and must **not** match the development placeholder.
2. **`MONGODB_URI`** must be set (e.g., MongoDB Atlas SRV string) — `MongoMemoryServer` fallback is disabled in production.
3. **`CLIENT_URL` & `ALLOWED_ORIGINS`**: Production CORS (`isOriginAllowed` in `server/src/app.js`) strictly checks explicit origins—wildcard origins are never permitted. Set `CLIENT_URL` to your deployed `https://` domain.
4. **Stripe Webhooks**: If `STRIPE_SECRET_KEY` is configured in production, `STRIPE_WEBHOOK_SECRET` is required so `/api/payments/webhook` validates cryptographic Stripe signatures against `req.rawBody`.

---

## 2. Production Build & Start Commands

From the repository root:

```bash
# 1. Install all dependencies
npm ci

# 2. Type-check and compile Vite client bundle -> dist/
npm run lint
npm run build

# 3. Start production Express server (serves /api/* and dist/ SPA)
NODE_ENV=production npm start
```

> **Static SPA Routing**: In production mode, `server.ts` serves static assets from `dist/` and falls back non-`/api/*` routes to `dist/index.html` so React Router deep links work on refresh.

---

## 3. Recommended Production Environment Variables

Configure these in your hosting provider's dashboard (never commit them):

```env
NODE_ENV=production
PORT=3000
CLIENT_URL=https://your-stayfinder-domain.com
ALLOWED_ORIGINS=https://your-stayfinder-domain.com

MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/stayfinder?retryWrites=true&w=majority
JWT_SECRET=<generate-via-openssl-rand-base64-32>
JWT_EXPIRES_IN=7d
COOKIE_MAX_AGE_MS=604800000

# Persistent Image Storage (recommended for ephemeral container filesystems)
CLOUDINARY_CLOUD_NAME=<your-cloud-name>
CLOUDINARY_API_KEY=<your-api-key>
CLOUDINARY_API_SECRET=<your-api-secret>

# Stripe (optional until live payments are enabled)
STRIPE_PUBLIC_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
PAYMENT_HOLD_WINDOW_MINUTES=15

# Optional SMTP for OTP Password Resets
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=<your-smtp-user>
SMTP_PASS=<your-smtp-app-password>
SMTP_FROM="StayFinder Security <no-reply@your-domain.com>"
```

---

## 4. Platform Deployment Recipes

### Render / Railway (Single Web Service)
- **Root Directory**: `/`
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start`
- **Health Check Path**: `/api/health`

### Cloud Run / Docker Container
- **Build**: `npm ci && npm run build`
- **Start**: `NODE_ENV=production PORT=8080 npm start` (reads `process.env.PORT`)
- **Proxy Trust**: `app.set('trust proxy', 1)` is already enabled in `server/src/app.js` so `express-rate-limit` and secure cookies work behind reverse proxies.

---

## 5. Pre-Deployment Verification Checklist

- [ ] `npm test` passes across all 15 suites (`0` failures).
- [ ] `npm run lint` and `npm run build` succeed cleanly.
- [ ] MongoDB Atlas Network Access permits your server IP / VPC.
- [ ] Cloudinary credentials are set if deploying to an ephemeral filesystem (containers wipe local `/uploads` on restart).
- [ ] Stripe Webhook endpoint points to `https://your-domain.com/api/payments/webhook` subscribed to `payment_intent.succeeded`, `payment_intent.payment_failed`, and `charge.refunded`.
- [ ] `GET /api/health` returns `status: "online"` and `database.isConnected: true`.
