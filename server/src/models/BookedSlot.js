/**
 * StayFinder BookedSlot Model
 * Provides database-backed, cluster-wide atomic isolation for property reservations.
 * A compound unique index on { listing: 1, date: 1 } ensures that across any number
 * of distributed server processes, containers, or cluster nodes, double-booking
 * overlapping nights is rejected at the database engine level.
 */

import mongoose from 'mongoose';

const bookedSlotSchema = new mongoose.Schema(
  {
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Listing',
      required: [true, 'Listing reference is required'],
      index: true,
    },
    date: {
      type: String, // 'YYYY-MM-DD'
      required: [true, 'Slot date string is required'],
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: [true, 'Booking reference is required'],
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed'],
      default: 'confirmed',
      index: true,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Cluster-wide atomic unique constraint across all server instances
bookedSlotSchema.index({ listing: 1, date: 1 }, { unique: true });

// TTL index for automatic expiration of temporary holds
bookedSlotSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const BookedSlot = mongoose.models.BookedSlot || mongoose.model('BookedSlot', bookedSlotSchema);

export default BookedSlot;
