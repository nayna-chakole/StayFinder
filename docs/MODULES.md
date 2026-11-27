# StayFinder — Five-Module Architecture & File Mapping

StayFinder is structured in a single repository with separated **`client/`**, **`server/`**, and **`docs/`** folders, organized cleanly across the five Sapphire IQ Airbnb Clone modules.

---

## Module Overview

| # | Module Name | Primary Responsibility |
| :--- | :--- | :--- |
| **1** | **Backend Foundation** | Express REST API core, MongoDB/Mongoose connection & in-memory fallback, JWT & cookie auth, password reset OTP, role/ownership middleware, rate limiting, and seed engine. |
| **2** | **Frontend: Listings & Search** | React 19 SPA, Tailwind CSS v4 styling, discovery Home page, Hero & SearchBar, CategoryBar, FilterPanel, currency formatting (INR/USD), ListingGrid/ListingCard, and ListingDetails + ImageGallery. |
| **3** | **Booking Flow End-to-End** | Server-side availability checks, atomic per-night locking (`BookedSlot`), 15-minute reservation holds, Stripe + simulated multi-method Checkout (Card/UPI/NetBanking/Wallet), receipts, MyBookings cancellations/refunds, and Wishlist. |
| **4** | **Maps, Reviews & Host Dashboard** | Interactive Leaflet maps (`InteractiveMap`), verified-stay ReviewSection, direct 12-step Host Onboarding (instant host role activation), local device photo uploads, Host Dashboard analytics, Create/Edit Listing wizards, and Admin moderation panel. |
| **5** | **Deployment & Polish** | Production env guardrails (`validateProductionConfig`), unified Vite+Express dev/prod entrypoint (`server.ts`), security hardening, automated test suites (`server/tests/`), repository hygiene, and documentation (`docs/`). |

---

## Detailed Module-Wise File Mapping

### Module 1: Backend Foundation
Core Express application bootstrap, database connection, authentication, validation, rate limiting, currency conversion, and seeding.

- **Server Entry & App Wiring**
  - `server/package.json` — Standalone server workspace manifest
  - `server/src/server.js` — Standalone HTTP server entrypoint with graceful `SIGTERM`/`SIGINT` shutdown
  - `server/src/app.js` — Express middleware pipeline, CORS allowlist (`isOriginAllowed`), cookie/JSON parsing (`rawBody` capture for webhooks), `/uploads` static serving, and route mounting
- **Configuration & Database**
  - `server/src/config/env.js` — Centralized `.env` loader + `validateProductionConfig`
  - `server/src/config/db.js` — MongoDB connection manager with automatic `MongoMemoryServer` fallback in local dev/test
  - `server/src/scripts/seed.js` — Curated global accommodation seeder & admin bootstrap trigger
- **Core Foundation Models**
  - `server/src/models/User.js` — User schema (`guest`, `host`, `admin`), bcrypt `hashPassword`/`matchPassword`, wishlist array, OTP password-reset fields, identity verification metadata
  - `server/src/models/Listing.js` — Property schema (14 categories, location, coordinates, pricing, `baseCurrency`, capacity, rating aggregates)
- **Authentication, Profile, Currency & Health**
  - `server/src/routes/health.routes.js` → `server/src/controllers/health.controller.js`
  - `server/src/routes/auth.routes.js` → `server/src/controllers/auth.controller.js`
  - `server/src/routes/currency.routes.js` → `server/src/controllers/currency.controller.js`
  - `server/src/validators/auth.validator.js`
  - `server/src/validators/listing.validator.js`
  - `server/src/services/email.service.js` — SMTP / console-fallback OTP mailer
  - `server/src/services/currency.service.js` — Locale detection & INR/USD exchange conversion
  - `server/src/services/adminSetup.service.js` — Env-driven first-admin initialization
- **Middleware & Security Utilities**
  - `server/src/middleware/auth.js` — `protect`, `optionalAuth`, `authorize`, `requireApprovedHost`
  - `server/src/middleware/dbCheck.js` — `requireDatabase` 503 resilience guard
  - `server/src/middleware/errorHandler.js` — Unified Mongoose/JWT/HTTP error responder
  - `server/src/middleware/notFoundHandler.js` — JSON 404 handler for `/api/*`
  - `server/src/middleware/rateLimiter.js` — Auth & payment rate limiters
  - `server/src/utils/token.js` — JWT signing, verification, and `stayfinder_token` cookie options

---

### Module 2: Frontend: Listings & Search
Public discovery UI, search/filtering controls, currency context, routing shell, and listing detail experience.

- **Client Entry, Routing & Context**
  - `client/package.json` — Standalone client workspace manifest
  - `client/vite.config.js` — Standalone Vite config (`5173` with `/api` & `/uploads` proxy to `3000`)
  - `client/src/main.jsx` — React 19 DOM root
  - `client/src/App.jsx` — Application routes (`/`, `/search`, `/listings/:id`, `/checkout`, `/booking-confirmation`, `/bookings`, `/wishlist`, `/host/*`, `/admin`, `/profile`, `/login`, `/register`, `/forgot-password`, `/reset-password`)
  - `client/src/index.css` — Tailwind CSS v4 styles and theme utilities
  - `client/src/context/AuthContext.jsx` — Auth session state, login/register/logout, token sync
  - `client/src/context/CurrencyContext.jsx` — Active currency (`INR`/`USD`), rate conversion, locale detection
  - `client/src/hooks/useAuth.js` — Auth context consumer hook
  - `client/src/hooks/useListings.js` — Paginated listing search & filter state hook
  - `client/src/routes/ProtectedRoute.jsx` — Authenticated and role-gated route wrapper
- **Layout, Common UI & Auth Views**
  - `client/src/components/layout/Navbar.jsx` — Top navigation bar, currency switcher, user menu, Host/Admin shortcuts
  - `client/src/components/layout/Footer.jsx` — Site footer & navigation links
  - `client/src/components/common/Button.jsx`, `EmptyState.jsx`, `ErrorMessage.jsx`, `Input.jsx`, `Loader.jsx`
  - `client/src/components/auth/AuthModal.jsx` — Quick sign-in/sign-up modal
  - `client/src/pages/Login.jsx`, `Register.jsx`, `ForgotPassword.jsx`, `ResetPassword.jsx`, `Profile.jsx`, `NotFound.jsx`
- **Listings, Destinations & Search UI**
  - `client/src/data/destinations.js` — Curated destination metadata
  - `client/src/components/destinations/DestinationCard.jsx` — Curated destination card
  - `client/src/components/listings/SearchBar.jsx` — Location, dates, and guest count search bar
  - `client/src/components/listings/CategoryBar.jsx` — Sticky horizontal category filter strip
  - `client/src/components/listings/FilterPanel.jsx` — Price range, bedrooms, amenities, and sort drawer
  - `client/src/components/listings/ListingGrid.jsx` — Responsive property grid with loading/empty states
  - `client/src/components/listings/ListingCard.jsx` — Property card with image carousel preview, price, rating, and wishlist toggle
  - `client/src/components/listings/ImageGallery.jsx` — Multi-photo gallery & lightbox modal
  - `client/src/pages/Home.jsx` — Hero showcase, curated destinations, category filter bar & listing grid
  - `client/src/pages/SearchResults.jsx` — Filtered search results view
  - `client/src/pages/ListingDetails.jsx` — Property detail page, pricing breakdown, availability widget, map & reviews
- **Client Services & Formatters**
  - `client/src/services/api.js` — Shared Axios client (`withCredentials: true`, Bearer fallback)
  - `client/src/services/auth.service.js`, `listing.service.js`, `health.service.js`
  - `client/src/utils/formatCurrency.js`, `formatDate.js`
- **Backend Listing Endpoints**
  - `server/src/routes/listing.routes.js` → `server/src/controllers/listing.controller.js`

---

### Module 3: Booking Flow End-to-End
Availability checks, double-booking prevention, 15-minute reservation holds, multi-method checkout, receipts, cancellations, and saved wishlists.

- **Booking, Payment & Wishlist Models**
  - `server/src/models/Booking.js` — Reservation snapshots, server-calculated totals (`INR`/`USD`), hold expiry (`expiresAt`), refund tracking
  - `server/src/models/BookedSlot.js` — Cluster-wide unique `{ listing, date }` slot lock + TTL hold expiration (`expireAfterSeconds: 0`)
  - `server/src/models/Payment.js` — PaymentIntent lifecycle, PCI-safe method summaries (`card`, `upi`, `netbanking`, `wallet`), refund history
  - `server/src/models/WebhookEvent.js` — Idempotency ledger for payment gateway webhooks
- **Booking, Payment & Wishlist Backend**
  - `server/src/routes/booking.routes.js` → `server/src/controllers/booking.controller.js`
  - `server/src/validators/booking.validator.js`
  - `server/src/utils/bookingLock.js` — `withPropertyLock` serialization + `expandStayDates`
  - `server/src/routes/payment.routes.js` → `server/src/controllers/payment.controller.js`
  - `server/src/services/payment.service.js` — PaymentIntent orchestration, hold cancellation, simulated/Stripe verification, webhook handlers
  - `server/src/services/stripe.service.js` — Official Stripe SDK wrapper + test-mode local fallback
  - `server/src/routes/wishlist.routes.js` → `server/src/controllers/wishlist.controller.js`
- **Booking, Checkout & Wishlist Frontend**
  - `client/src/pages/Checkout.jsx` — 15-minute hold countdown, Card / UPI / NetBanking / Wallet checkout, Stripe Elements integration
  - `client/src/pages/BookingConfirmation.jsx` — Verified booking confirmation summary
  - `client/src/pages/MyBookings.jsx` — Upcoming/past/cancelled reservations, cancellation flow, and receipt trigger
  - `client/src/pages/Wishlist.jsx` — Saved properties list synced with backend `/api/wishlist`
  - `client/src/components/booking/BookingReceiptModal.jsx` — Printable / detailed payment receipt modal
  - `client/src/services/booking.service.js`, `payment.service.js`, `wishlist.service.js`

---

### Module 4: Maps, Reviews & Host Dashboard
Interactive geospatial maps, verified stay reviews, direct Become-a-Host onboarding, local device image uploads, Host Dashboard, Listing Creation/Editing, and Admin oversight.

- **Maps & Reviews**
  - `client/src/components/maps/InteractiveMap.jsx` — Interactive Leaflet map with property markers & popups
  - `client/src/components/reviews/ReviewSection.jsx` — Rating breakdown, verified stay review submission, and review cards
  - `client/src/services/review.service.js`
  - `server/src/models/Review.js`
  - `server/src/routes/review.routes.js` → `server/src/controllers/review.controller.js`
  - `server/src/validators/review.validator.js`
- **Become a Host, Photo Upload & Host Dashboard**
  - `client/src/pages/HostOnboarding.jsx` — 12-step Become-a-Host flow (instant host activation on completion) + computer photo upload
  - `client/src/pages/HostDashboard.jsx` — Revenue & booking KPIs, property manager, incoming reservations table
  - `client/src/pages/CreateListing.jsx` — New listing wrapper page
  - `client/src/pages/EditListing.jsx` — Existing listing editor page
  - `client/src/components/forms/ListingForm.jsx` — 5-step property creation/editing wizard with computer photo upload
  - `client/src/services/host.service.js`
  - `server/src/models/HostApplication.js`
  - `server/src/routes/host.routes.js` → `server/src/controllers/host.controller.js`
  - `server/src/controllers/upload.controller.js` — Cloudinary + local `/uploads` and `/private_uploads/identity` handlers
  - `server/src/middleware/upload.js` — Multer storage & MIME/extension validation (SVG blocked)
  - `server/src/services/hostMigration.service.js` — Startup migration converting legacy pending host records to active access
- **Admin Dashboard (Preserved Governance Tools)**
  - `client/src/pages/AdminDashboard.jsx`
  - `client/src/components/admin/AdminApprovalPanel.jsx`
  - `client/src/services/admin.service.js`
  - `server/src/routes/admin.routes.js` → `server/src/controllers/admin.controller.js`

---

### Module 5: Deployment & Polish
Unified build/runtime orchestration, security audits, automated tests, environment templates, and documentation.

- **Unified Runtime & Build Configuration**
  - `package.json` — Unified monorepo scripts (`dev`, `build`, `start`, `lint`, `test`, `seed`)
  - `server.ts` — Full-stack dev (Vite middleware) and prod (`dist/` SPA) server runner
  - `vite.config.ts` — Root Vite + React + Tailwind v4 build config (`dist/`)
  - `tsconfig.json` — TypeScript configuration for `npm run lint` (`tsc --noEmit`)
  - `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css` — Root Vite entry bridge into `client/src/*`
  - `metadata.json` — Application metadata
- **Repository Hygiene & Storage**
  - `.gitignore` — Excludes `node_modules/`, `dist/`, `.env*`, uploaded runtime media, logs, and IDE cache
  - `.env.example` — Complete placeholder environment reference (zero secrets)
  - `README.md` — Top-level architecture, structure, and quick-start guide
  - `uploads/.gitkeep` & `private_uploads/.gitkeep` — Preserves upload directories cleanly in Git
- **Documentation Suite**
  - `docs/MODULES.md` — This file
  - `docs/API.md` — Full REST API specification
  - `docs/DATABASE.md` — Complete Mongoose schemas & index guide
  - `docs/SETUP.md` — VS Code setup, local scripts, and Git workflow
  - `docs/DEPLOYMENT.md` — Production configuration & cloud deployment checklist
- **Automated Test Suites (`server/tests/`)**
  - `server/tests/phase2.test.js` — Auth, listings CRUD, and security foundation
  - `server/tests/phase4.test.js` — Availability checks, concurrency locks, and bookings
  - `server/tests/phase5.test.js` — Reviews, wishlist, and host dashboard analytics
  - `server/tests/phase6_payments.test.js` — PaymentIntents, 15-min holds, webhooks, and refunds
  - `server/tests/search.test.js` — Search, category, price, guest, and sort filters
  - `server/tests/localization_and_auth.test.js` — Currency conversion & auth edge cases
  - `server/tests/auth_profile_wishlist.test.js` — Profile updates & persistent wishlists
  - `server/tests/host_onboarding_and_otp.test.js` — Host onboarding & password-reset OTP flow
  - `server/tests/host_photo_upload.test.js` — Multi-file upload validation & sanitization
  - `server/tests/host_approval_and_payments.test.js` — Host workflows & payment integration
  - `server/tests/host_identity_admin_listing_review.test.js` — Identity doc privacy & admin moderation
  - `server/tests/host_no_approval_flow.test.js` — Direct Become-a-Host & instant listing publish verification
  - `server/tests/stage7_integration.test.js` — End-to-end multi-user booking lifecycle
  - `server/tests/stage8_security.test.js` — CORS, IDOR, mass-assignment, XSS, and rate-limit tests
  - `server/tests/audit.test.js` — Full codebase security & architecture audit assertions
