# StayFinder Database Architecture & Schemas

StayFinder uses **MongoDB** with **Mongoose ODM** across **8 collections** (`User`, `Listing`, `Booking`, `BookedSlot`, `Review`, `HostApplication`, `Payment`, and `WebhookEvent`). In local development/testing without an external MongoDB URI, `server/src/config/db.js` automatically starts `MongoMemoryServer`.

---

## Entity Relationship Overview

```text
 ┌──────────────┐          1:N           ┌──────────────────┐
 │     User     ├───────────────────────►│     Listing      │
 │(Guest/Host/  │   wishlist: [Listing]  │ (Properties)     │
 │   Admin)     ├───────────────────────►└────────┬─────────┘
 └──────┬───────┘                                 │
        │ 1:N (Guest)                             │ 1:N
        ▼                                         ▼
 ┌──────────────┐   1:1..N (per night)   ┌──────────────────┐
 │   Booking    ├───────────────────────►│    BookedSlot    │
 └──────┬───────┘                        │ (Unique + TTL)   │
        │                                └──────────────────┘
        ├──► 1:1  Payment ──► WebhookEvent (idempotency log)
        └──► 0:1  Review  (unique booking constraint)

 User ──► 0..N HostApplication ──► createdListing (Listing)
```

---

## 1. `User` (`server/src/models/User.js`)

| Field | Type | Rules & Defaults | Description |
| :--- | :--- | :--- | :--- |
| `name` | String | Required, trim, 2–50 chars | User display name |
| `email` | String | Required, unique, lowercase, RFC regex | Unique login identifier |
| `passwordHash` | String | Required, `select: false` | 12-round bcrypt password hash |
| `role` | String | Enum: `['guest', 'host', 'admin']`, default `'guest'` | Authorization role |
| `hostStatus` | String | Enum: `['none', 'pending', 'approved', 'rejected']`, default `'none'` | Host onboarding state |
| `avatar` | String | Default `''` | Avatar URL |
| `bio` | String | Max 500 chars | User bio |
| `wishlist` | `[ObjectId]` | Ref `'Listing'` | Saved favorite property IDs |
| `resetPasswordToken` / `Expire` | String / Date | `select: false` | Legacy/token password reset |
| `resetPasswordOtpHash` / `Expire` / `Attempts` / `LastSent` | String / Date / Number | `select: false` | 6-digit OTP reset flow (hashed, rate-capped) |
| `identityVerification` | Object | Subfields (`legalName`, `documentLast4`, `documentFile`, etc.) `select: false` | Host KYC metadata; stripped in `toJSON` |

- **Methods**: `matchPassword()`, `User.hashPassword()`, `toJSON()` / `toObject()` strip sensitive fields.
- **Indexes**: `{ email: 1 }` (unique).

---

## 2. `Listing` (`server/src/models/Listing.js`)

| Field | Type | Rules & Defaults | Description |
| :--- | :--- | :--- | :--- |
| `title` | String | Required, 5–100 chars | Listing headline |
| `description` | String | Required, 20–3000 chars | Property description |
| `category` | String | Enum (14 values): `'cabin'`, `'beachfront'`, `'mansion'`, `'apartment'`, `'villa'`, `'countryside'`, `'lakefront'`, `'treehouse'`, `'room'`, `'heritage'`, `'luxury'`, `'mountains'`, `'unique'`, `'city'` | Property category |
| `location` | Object | `{ address, city, state, country, postalCode }` (`city` & `country` indexed) | Structured address |
| `coordinates` | Object | `{ lat (-90..90), lng (-180..180) }` | Map pin coordinates |
| `pricePerNight` | Number | Required, min `1`, indexed | Base nightly rate |
| `baseCurrency` | String | Enum `['INR', 'USD']`, default `'INR'` | Listing base currency |
| `cleaningFee` | Number | Default `65`, min `0` | One-time cleaning fee |
| `images` | `[String]` | Required, non-empty array | Uploaded or external image URLs |
| `amenities` | `[String]` | Default `[]` | Feature tags |
| `maxGuests` / `capacity` | Number | 1–50 (kept synced via pre-validate hook) | Guest capacity |
| `bedrooms`, `beds`, `bathrooms` | Number | Defaults `1, 1, 1` | Room layout counts |
| `host` | ObjectId | Ref `'User'`, required, indexed | Listing owner |
| `isActive` | Boolean | Default `true`, indexed | Active availability flag |
| `approvalStatus` | String | Enum `['pending', 'approved', 'rejected']`, default `'approved'` | Publication status |
| `averageRating` / `reviewCount` | Number | Defaults `0` | Denormalized review aggregates |

- **Indexes**: `{ 'location.city': 1, pricePerNight: 1 }`, `{ pricePerNight: 1, maxGuests: 1 }`, `{ host: 1 }`, `{ isActive: 1 }`, `{ approvalStatus: 1 }`.

---

## 3. `Booking` (`server/src/models/Booking.js`)

| Field | Type | Rules & Defaults | Description |
| :--- | :--- | :--- | :--- |
| `guest` | ObjectId | Ref `'User'`, required, indexed | Booking traveler |
| `listing` | ObjectId | Ref `'Listing'`, required, indexed | Reserved property |
| `checkIn` / `checkOut` | Date | Required | Stay date boundaries |
| `guestCount` | Number | Required, min `1` | Number of guests |
| `nightlyPrice`, `nights`, `cleaningFee`, `serviceFee`, `totalPrice` | Number | Required price snapshots | Server-calculated totals |
| `currency`, `exchangeRate`, `totalPriceINR`, `totalPriceUSD` | String / Number | Enum `['USD', 'INR']` | Dual-currency snapshot |
| `status` | String | Enum `['pending', 'confirmed', 'cancelled', 'completed']` | Reservation lifecycle |
| `paymentStatus` | String | Enum `['unpaid', 'pending', 'paid', 'failed', 'refunded', 'partially_refunded']` | Payment reconciliation state |
| `payment`, `paymentIntentId`, `clientSecret` | ObjectId / String | Links to `Payment` | Gateway intent links |
| `expiresAt` | Date | Indexed | 15-minute unpaid hold deadline |
| `refundStatus`, `refundAmount`, `cancellationReason`, `cancelledAt` | String / Number / Date | Default `'none'`, `0` | Cancellation & refund audit |

- **Indexes**: `{ listing: 1, checkIn: 1, checkOut: 1, status: 1 }`, `{ guest: 1, createdAt: -1 }`, `{ paymentIntentId: 1 }`, `{ expiresAt: 1 }`.

---

## 4. `BookedSlot` (`server/src/models/BookedSlot.js`)

Provides cluster-wide atomic double-booking prevention across all processes.

| Field | Type | Rules & Defaults | Description |
| :--- | :--- | :--- | :--- |
| `listing` | ObjectId | Ref `'Listing'`, required | Target property |
| `date` | String | `'YYYY-MM-DD'`, required | Single reserved night |
| `booking` | ObjectId | Ref `'Booking'`, required | Owning reservation |
| `status` | String | Enum `['pending', 'confirmed']`, default `'confirmed'` | Hold vs confirmed lock |
| `expiresAt` | Date | Nullable | Set on `pending` holds; cleared on payment confirmation |

- **Indexes**:
  - `{ listing: 1, date: 1 }` (**Unique** — rejects overlapping bookings at database level)
  - `{ expiresAt: 1 }` (**TTL** `expireAfterSeconds: 0` — automatically expires abandoned holds)

---

## 5. `Payment` (`server/src/models/Payment.js`)

Stores payment intents, PCI-safe method summaries (never full PAN/CVV), and refund history.

| Field | Type | Description |
| :--- | :--- | :--- |
| `booking`, `guest`, `listing` | ObjectId | Relational references |
| `gateway` | String | `'stripe'` (or `'razorpay'`) |
| `gatewayPaymentIntentId` | String | Unique intent ID |
| `clientSecret`, `gatewayChargeId` | String | Stripe intent secret & charge ID |
| `amount`, `currency`, `exchangeRate` | Number / String | Charged amount (`USD`/`INR`) |
| `status` | String | `'pending'`, `'requires_action'`, `'processing'`, `'succeeded'`, `'failed'`, `'cancelled'`, `'expired'`, `'refunded'`, `'partially_refunded'` |
| `paymentMethodType` | String | `'card'`, `'upi'`, `'netbanking'`, `'wallet'`, etc. |
| `cardBrand`, `cardLast4`, `upiHandle`, `bankName`, `walletProvider` | String | Non-sensitive display metadata |
| `idempotencyKey` | String | Prevents duplicate payment creation |
| `refunds`, `refundTotalAmount` | Array / Number | Embedded `refundHistorySchema` ledger |

- **Indexes**: `{ gatewayPaymentIntentId: 1 }` (unique), `{ booking: 1, status: 1 }`, `{ guest: 1, createdAt: -1 }`.

---

## 6. `WebhookEvent` (`server/src/models/WebhookEvent.js`)

Guarantees idempotent webhook processing across payment gateway retries.

| Field | Type | Description |
| :--- | :--- | :--- |
| `eventId` | String | Unique gateway event identifier |
| `gateway` | String | `'stripe'` / `'razorpay'` |
| `eventType` | String | Event type string (e.g. `payment_intent.succeeded`) |
| `processed` / `status` | Boolean / String | `'processing'`, `'processed'`, `'failed'`, `'ignored'` |
| `paymentIntentId` | String | Related PaymentIntent ID |
| `summary`, `processedAt` | String / Date | Processing diagnostic metadata |

---

## 7. `Review` (`server/src/models/Review.js`)

| Field | Type | Rules & Defaults | Description |
| :--- | :--- | :--- | :--- |
| `listing` | ObjectId | Ref `'Listing'`, indexed | Reviewed property |
| `guest` | ObjectId | Ref `'User'`, indexed | Author |
| `booking` | ObjectId | Ref `'Booking'`, **unique** | Verified booking reference (1 review per stay) |
| `rating` | Number | 1–5 | Star rating |
| `comment` | String | 5–1000 chars | Review body |

- **Indexes**: `{ booking: 1 }` (unique), `{ listing: 1, createdAt: -1 }`.

---

## 8. `HostApplication` (`server/src/models/HostApplication.js`)

Stores the 12-step Become-a-Host onboarding record (`propertyType`, `location`, `capacity`, `amenities`, `images`, `title`, `description`, `houseRules`, `cancellationPolicy`, `pricing`, `contactInfo`, optional `identityVerification`, and `createdListing`).

- **Note**: Under the current instant-host workflow, completing onboarding sets `status: 'approved'` immediately, grants `role: 'host'` + `hostStatus: 'approved'`, and links `createdListing` without waiting for admin review.
