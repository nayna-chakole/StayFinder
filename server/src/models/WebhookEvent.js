/**
 * StayFinder WebhookEvent Model
 * Tracks processed payment gateway events to guarantee idempotency
 * and prevent duplicate order confirmations from webhook delivery retries.
 */

import mongoose from 'mongoose';

const webhookEventSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: [true, 'Event ID is required'],
      unique: true,
      index: true,
    },
    gateway: {
      type: String,
      enum: ['stripe', 'razorpay'],
      default: 'stripe',
    },
    eventType: {
      type: String,
      required: [true, 'Event type is required'],
    },
    processed: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['processing', 'processed', 'failed', 'ignored'],
      default: 'processed',
    },
    paymentIntentId: {
      type: String,
      default: null,
      index: true,
    },
    summary: {
      type: String,
      default: '',
    },
    processedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

const WebhookEvent =
  mongoose.models.WebhookEvent || mongoose.model('WebhookEvent', webhookEventSchema);

export default WebhookEvent;
