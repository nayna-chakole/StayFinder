# StayFinder REST API Specification

This document details all REST endpoints, authentication requirements, validation rules, and response formats implemented in the StayFinder Express API (`/api`).

---

## Standard Response Format

### Success Response
```json
{
  "success": true,
  "message": "Optional descriptive message",
  "data": { }
}
```

### Error Response
```json
{
  "success": false,
  "message": "Human-readable error explanation",
  "errors": ["Optional array of validation field errors"],
  "stack": "Included only when NODE_ENV=development"
}
```

Authentication accepts either:
- HTTP-only cookie `stayfinder_token` (automatically sent with `withCredentials: true`), or
- Header `Authorization: Bearer <jwt_token>`.

---

## 1. Health & Diagnostics (`/api`)

### `GET /api/health`
- **Access**: Public
- **Description**: Returns API status, uptime, environment, and MongoDB connection state.

---

## 2. Authentication & Profile (`/api/auth`)

Auth mutation routes are protected by `authRateLimiter`.

| Method | Path | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new user (`name`, `email`, `password`, optional `role`, `bio`, `avatar`). Sets `stayfinder_token` cookie and returns `{ user, token }`. |
| `POST` | `/api/auth/login` | Public | Authenticate with `email` & `password`. Sets `stayfinder_token` cookie and returns `{ user, token }`. |
| `POST` | `/api/auth/logout` | Public / Auth | Clears `stayfinder_token` cookie. |
| `GET` | `/api/auth/me` | Authenticated | Returns the caller's sanitized `user` profile. |
| `POST` | `/api/auth/forgot-password` | Public | Generates a 6-digit OTP & reset token; dispatches via SMTP (or dev console fallback). |
| `POST` | `/api/auth/verify-otp` | Public | Verifies `{ email, otp }` (max 5 attempts) before resetting password. |
| `POST` | `/api/auth/reset-password` | Public | Resets password using verified `{ email, otp, password }`. |
| `POST` | `/api/auth/reset-password/:token` | Public | Resets password via reset token param. |
| `PUT` | `/api/auth/profile` | Authenticated | Updates `name`, `bio`, `avatar`, password change, or profile fields. |
| `PUT` | `/api/auth/me` | Authenticated | Alias for `PUT /api/auth/profile`. |

---

## 3. Media Upload (`/api/upload`)

### `POST /api/upload`
- **Access**: Authenticated (`protect`)
- **Content-Type**: `multipart/form-data` (field: `images` or `photos` / `file`)
- **Validation**: Multer filters allow JPEG/PNG/WebP/GIF images; SVG and non-image files are rejected.
- **Behavior**: Uploads to Cloudinary when configured; otherwise saves to `/uploads/` and returns accessible `/uploads/<filename>` URLs.

---

## 4. Property Listings (`/api/listings`)

### `GET /api/listings`
- **Access**: Public
- **Query Parameters**:
  - `location` / `city`: Case-insensitive regex match across city, state, country, or title
  - `country`: Country filter
  - `category`: One of the 14 categories (`cabin`, `beachfront`, `mansion`, `apartment`, `villa`, `countryside`, `lakefront`, `treehouse`, `room`, `heritage`, `luxury`, `mountains`, `unique`, `city`)
  - `minPrice`, `maxPrice`: Nightly price range
  - `guests`: Minimum `maxGuests`
  - `bedrooms`: Minimum bedroom count
  - `amenities`: Comma-separated amenities filter
  - `checkIn`, `checkOut`: Filters out listings overlapping confirmed/pending bookings
  - `sort`: `price_asc`, `price_desc`, `guests_desc`, `rating_desc`, or newest
  - `page`, `limit` (default `12`, max `50`)

### `GET /api/listings/:id`
- **Access**: Public (`optionalAuth`)
- **Description**: Returns listing details populated with `host` info (`name`, `email`, `avatar`, `role`, `bio`).

### `POST /api/listings`
- **Access**: Authenticated Host (`protect` + `requireApprovedHost` allowing `role === 'host'` or `'admin'`)
- **Body**: `title`, `description`, `category`, `location`, `coordinates`, `pricePerNight`, `cleaningFee`, `baseCurrency`, `images` (min 1), `amenities`, `maxGuests`, `bedrooms`, `beds`, `bathrooms`.
- **Response**: `201 Created` with published listing (`approvalStatus: 'approved'`, `isActive: true`).

### `PATCH /api/listings/:id` & `PUT /api/listings/:id`
- **Access**: Authenticated Listing Owner or Admin
- **Description**: Updates validated listing fields.

### `DELETE /api/listings/:id`
- **Access**: Authenticated Listing Owner or Admin
- **Description**: Deletes the property listing.

---

## 5. Bookings & Availability (`/api/bookings`)

### `GET /api/bookings/check-availability`
- **Access**: Public (`optionalAuth`)
- **Query**: `listingId`, `checkIn` (`YYYY-MM-DD`), `checkOut` (`YYYY-MM-DD`), optional `guests`
- **Description**: Checks overlap against active `confirmed` and unexpired `pending` bookings and returns server-computed pricing breakdown (`basePrice`, `cleaningFee`, `serviceFee`, `totalPrice`, `nights`).

### `POST /api/bookings`
- **Access**: Authenticated (`protect`)
- **Concurrency**: Protected by per-property `withPropertyLock` and MongoDB unique index on `BookedSlot { listing, date }`.
- **Body**: `listingId`, `checkIn`, `checkOut`, `guestCount`, optional `currency` (`INR` / `USD`)
- **Behavior**: Creates a reservation hold (default 15 minutes via `PAYMENT_HOLD_WINDOW_MINUTES`) and locks night slots in `BookedSlot`. Returns `409 Conflict` if dates are already locked.

### `GET /api/bookings/my-bookings`
- **Access**: Authenticated (`protect`)
- **Description**: Returns all bookings created by the logged-in user with populated listing and payment metadata.

### `GET /api/bookings/:id`
- **Access**: Authenticated Booking Owner, Property Host, or Admin

### `PATCH /api/bookings/:id/cancel`
- **Access**: Authenticated Booking Owner or Admin
- **Body**: `{ cancellationReason?: string }`
- **Behavior**: Cancels booking, frees `BookedSlot` locks, and initiates refund processing when applicable.

---

## 6. Payments (`/api/payments`)

Payment intent creation & verification use `paymentRateLimiter`.

| Method | Path | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/payments/config` | Public | Returns `{ publishableKey, mode: 'stripe' \| 'simulated', holdWindowMinutes }`. |
| `POST` | `/api/payments/webhook` | Public (Stripe Signature) | Handles Stripe webhook events (`payment_intent.succeeded`, `payment_intent.payment_failed`, `charge.refunded`) idempotently via `WebhookEvent`. |
| `POST` | `/api/payments/create-intent` | Authenticated | Creates or reuses a `Payment` record and returns `clientSecret` / payment details for a `bookingId`. |
| `POST` | `/api/payments/verify` | Authenticated | Verifies/finalizes payment (`card`, `upi`, `netbanking`, `wallet`), confirms `Booking` (`status: 'confirmed'`, `paymentStatus: 'paid'`), and marks `BookedSlot` permanent. |
| `POST` | `/api/payments/:bookingId/cancel-hold` | Authenticated | Releases an unpaid 15-minute reservation hold and deletes temporary `BookedSlot` records. |
| `GET` | `/api/payments/:bookingId/status` | Authenticated | Returns live booking & payment status for polling/checkout sync. |

---

## 7. Reviews (`/api/reviews`)

| Method | Path | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reviews/listing/:id` | Public | Returns listing reviews + rating distribution breakdown (`5`..`1` stars) & aggregate average. |
| `GET` | `/api/reviews/eligibility/:id` | Authenticated | Checks whether the caller has an eligible verified stay (`confirmed`/`completed`) not yet reviewed. |
| `POST` | `/api/reviews` | Authenticated | Submits `{ listingId, rating, comment }` (1 review per verified booking) and recalculates listing `averageRating` & `reviewCount`. |

---

## 8. Wishlist (`/api/wishlist`)

| Method | Path | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/wishlist` | Authenticated | Returns populated array of saved `Listing` objects in the caller's wishlist. |
| `POST` | `/api/wishlist/:listingId` | Authenticated | Adds `listingId` to the caller's `User.wishlist` (idempotent `$addToSet`). |
| `DELETE` | `/api/wishlist/:listingId` | Authenticated | Removes `listingId` from the caller's `User.wishlist`. |

---

## 9. Host Onboarding & Dashboard (`/api/host`)

All routes require `protect` and `requireDatabase`.

| Method | Path | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/host/upload-photos` | Authenticated | Multipart property photo upload (up to 10 images) for onboarding/listing forms. |
| `POST` | `/api/host/upload-identity` | Authenticated | Multipart identity document upload stored securely in `/private_uploads/identity/`. |
| `GET` | `/api/host/identity-document/:filename` | Authenticated (Owner) | Streams applicant's own uploaded identity document securely. |
| `POST` | `/api/host/apply` | Authenticated | Completes Become-a-Host onboarding: saves `HostApplication`, immediately promotes user to `role: 'host'` & `hostStatus: 'approved'`, publishes the listing, and returns a refreshed JWT + cookie. |
| `GET` | `/api/host/my-application` | Authenticated | Returns the caller's latest `HostApplication`. |
| `GET` | `/api/host/bookings` | Host / Admin | Returns reservations across all properties owned by the host. |
| `GET` | `/api/host/dashboard` | Host / Admin | Returns host KPIs (total listings, bookings, confirmed revenue, recent reservations). |

---

## 10. Currency & Localization (`/api/currency`)

| Method | Path | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/currency/rates` | Public | Returns supported currencies (`INR`, `USD`) and exchange rates. |
| `GET` | `/api/currency/detect` | Public | Detects default currency preference from request headers/IP locale. |
| `GET` | `/api/currency/convert` | Public | Converts `?amount=<num>&from=INR&to=USD`. |

---

## 11. Admin Governance (`/api/admin`)

All routes require `protect` + `authorize('admin')`.

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/admin/hosts` | Lists host accounts and status summaries. |
| `PATCH` | `/api/admin/hosts/:id/status` | Updates host account status (`approved` / `rejected` / `none`). |
| `PATCH` | `/api/admin/hosts/:id/identity` | Updates host identity verification status. |
| `GET` | `/api/admin/applications` | Lists detailed `HostApplication` records. |
| `PATCH` | `/api/admin/applications/:id/approve` | Approves a host application record. |
| `PATCH` | `/api/admin/applications/:id/reject` | Rejects a host application record with reason. |
| `PATCH` | `/api/admin/applications/:id/identity` | Updates identity verification status on an application. |
| `GET` | `/api/admin/identity-document/:filename` | Admin-only download/preview of uploaded identity documents. |
| `GET` | `/api/admin/listings` | Lists property listings for admin moderation. |
| `PATCH` | `/api/admin/listings/:id/approve` | Approves a listing for public visibility. |
| `PATCH` | `/api/admin/listings/:id/reject` | Marks a listing rejected with `rejectionReason`. |
