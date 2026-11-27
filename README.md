# StayFinder 🏡

A full-stack, Airbnb-inspired vacation rental & accommodation booking platform built in a single monorepo with separated **`client/`**, **`server/`**, and **`docs/`** workspaces, structured around the 5 StayFinder engineering modules.

---

## 📦 Five-Module Architecture Overview

StayFinder is organized according to the five-module architecture:

| Module | Scope & Core Responsibilities | Key Guides |
| :--- | :--- | :--- |
| **1. Backend Foundation** | Express REST API, MongoDB/Mongoose ODM (with `MongoMemoryServer` dev fallback), JWT HTTP-only cookies & Bearer auth, bcrypt hashing, rate limiting, CORS, and listing/user models & seed data. | [docs/MODULES.md](docs/MODULES.md#module-1-backend-foundation) · [docs/DATABASE.md](docs/DATABASE.md) |
| **2. Frontend: Listings & Search** | React 19 SPA, Vite + Tailwind CSS v4, Airbnb-style Hero & SearchBar, sticky CategoryBar, FilterPanel, currency switching (INR/USD), ListingGrid/ListingCard, ListingDetails & ImageGallery. | [docs/MODULES.md](docs/MODULES.md#module-2-frontend-listings--search) |
| **3. Booking Flow End-to-End** | Availability checking, atomic date locking (`BookedSlot`), 15-minute reservation holds, Stripe PaymentIntents + Cards/UPI/NetBanking/Wallet checkout, receipts, cancellations & refunds, and persistent Wishlist. | [docs/MODULES.md](docs/MODULES.md#module-3-booking-flow-end-to-end) · [docs/API.md](docs/API.md) |
| **4. Maps, Reviews & Host Dashboard** | Interactive Leaflet maps, verified-stay reviews & star breakdown, direct Become-a-Host 12-step onboarding (instant host activation), device photo uploads, Host Dashboard KPIs, and Create/Edit Listing wizard. | [docs/MODULES.md](docs/MODULES.md#module-4-maps-reviews--host-dashboard) |
| **5. Deployment & Polish** | Production config validation (`validateProductionConfig`), static SPA serving, security hardening (XSS/SVG/SSRF/IDOR/rate-limit audits), 15 automated backend test suites, and environment/deployment docs. | [docs/MODULES.md](docs/MODULES.md#module-5-deployment--polish) · [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |

---

## 📁 Repository Structure

```text
stayfinder/
├── client/                          # Frontend React 19 + Tailwind CSS v4 SPA
│   ├── package.json
│   ├── vite.config.js               # Standalone client Vite config (port 5173 -> /api proxy)
│   └── src/
│       ├── components/
│       │   ├── admin/               # AdminApprovalPanel.jsx
│       │   ├── auth/                # AuthModal.jsx
│       │   ├── booking/             # BookingReceiptModal.jsx
│       │   ├── common/              # Button, EmptyState, ErrorMessage, Input, Loader
│       │   ├── destinations/        # DestinationCard.jsx
│       │   ├── forms/               # ListingForm.jsx (5-step wizard + device photo upload)
│       │   ├── layout/              # Navbar.jsx, Footer.jsx
│       │   ├── listings/            # CategoryBar, FilterPanel, ImageGallery, ListingCard, ListingGrid, SearchBar
│       │   ├── maps/                # InteractiveMap.jsx (Leaflet)
│       │   └── reviews/             # ReviewSection.jsx
│       ├── context/                 # AuthContext.jsx, CurrencyContext.jsx
│       ├── data/                    # destinations.js
│       ├── hooks/                   # useAuth.js, useListings.js
│       ├── pages/                   # Home, SearchResults, ListingDetails, Checkout, BookingConfirmation,
│       │                            # MyBookings, Wishlist, HostOnboarding, HostDashboard, CreateListing,
│       │                            # EditListing, AdminDashboard, Profile, Login, Register, ForgotPassword,
│       │                            # ResetPassword, NotFound
│       ├── routes/                  # ProtectedRoute.jsx
│       ├── services/                # api.js + auth, booking, listing, payment, host, review, wishlist, admin, health
│       ├── utils/                   # formatCurrency.js, formatDate.js
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── server/                          # Backend Express + Mongoose API Engine
│   ├── package.json
│   ├── src/
│   │   ├── config/                  # db.js, env.js (plus validateProductionConfig)
│   │   ├── controllers/             # admin, auth, booking, currency, health, host, listing, payment, review, upload, wishlist
│   │   ├── middleware/              # auth.js, dbCheck.js, errorHandler.js, notFoundHandler.js, rateLimiter.js, upload.js
│   │   ├── models/                  # BookedSlot, Booking, HostApplication, Listing, Payment, Review, User, WebhookEvent
│   │   ├── routes/                  # admin, auth, booking, currency, health, host, listing, payment, review, wishlist
│   │   ├── scripts/                 # seed.js
│   │   ├── services/                # adminSetup, currency, email, hostMigration, payment, stripe
│   │   ├── utils/                   # bookingLock.js, token.js
│   │   ├── validators/              # auth, booking, listing, review
│   │   ├── app.js
│   │   └── server.js
│   └── tests/                       # 15 Node.js / Supertest automated test suites
├── docs/                            # Project & Module Documentation
│   ├── MODULES.md                   # Detailed 5-module mapping & architecture
│   ├── API.md                       # Complete REST API specification
│   ├── DATABASE.md                  # MongoDB/Mongoose schema & index reference
│   ├── SETUP.md                     # VS Code local setup & troubleshooting
│   └── DEPLOYMENT.md                # Production build & cloud deployment guide
├── src/                             # Root Vite entry proxies -> client/src/*
├── uploads/                         # Public property image upload storage (.gitkeep tracked)
├── private_uploads/                 # Private host identity docs (.gitkeep tracked)
├── index.html                       # Root HTML entry point
├── metadata.json                    # App metadata
├── package.json                     # Unified monorepo scripts (dev, build, start, lint, test, seed)
├── server.ts                        # Unified Express + Vite dev & production entrypoint
├── tsconfig.json
├── vite.config.ts
├── .env.example                     # Safe environment template (no secrets)
└── .gitignore
```

---

## 🚀 Quick Start (VS Code)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
```bash
cp .env.example .env
```
- **Zero-config local mode**: If `MONGODB_URI` is omitted or unreachable locally, StayFinder boots an in-memory MongoDB instance (`MongoMemoryServer`) and seeds curated global listings automatically.
- **Stripe keys**: Optional for local testing — when placeholder/empty keys are used, checkout operates in built-in test mode with simulated cards, UPI, NetBanking, and wallets.

### 3. Run Development Server
```bash
npm run dev
```
- Application URL: `http://localhost:3000`
- Health endpoint: `http://localhost:3000/api/health`

### 4. Run Tests, Lint & Production Build
```bash
# Run full automated backend test suite (all 15 suites)
npm test

# TypeScript / syntax check
npm run lint

# Build production client bundle into dist/
npm run build

# Start production server
NODE_ENV=production npm start
```

---

## 📚 Documentation Index

- **[Module-Wise Breakdown](docs/MODULES.md)** — Exact file mapping across Modules 1–5
- **[REST API Reference](docs/API.md)** — All endpoints, auth rules, and payload contracts
- **[Database Architecture](docs/DATABASE.md)** — All 8 Mongoose collections, indexes, and constraints
- **[VS Code Setup Guide](docs/SETUP.md)** — Local run options, seeded accounts, and test commands
- **[Deployment Guide](docs/DEPLOYMENT.md)** — Production environment checklist and cloud hosting steps
