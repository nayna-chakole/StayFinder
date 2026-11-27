/**
 * StayFinder Payment Model
 * Stores payment intent lifecycle, transaction statuses, currency amounts,
 * payment method summaries (PCI-safe, never card numbers or CVV), and refund history.
 */

import mongoose from 'mongoose';

const refundHistorySchema = new mongoose.Schema(
  {
    refundId: {
      type: String,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [0, 'Refund amount cannot be negative'],
    },
    currency: {
      type: String,
      enum: ['USD', 'INR'],
      required: true,
    },
    reason: {
      type: String,
      default: 'requested_by_customer',
    },
    status: {
      type: String,
      enum: ['pending', 'succeeded', 'failed', 'cancelled'],
      default: 'succeeded',
    },
    gatewayRefundId: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const paymentSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: [true, 'Booking reference is required'],
      index: true,
    },
    guest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Guest reference is required'],
      index: true,
    },
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Listing',
      required: [true, 'Listing reference is required'],
      index: true,
    },
    gateway: {
      type: String,
      enum: ['stripe', 'razorpay'],
      default: 'stripe',
    },
    gatewayPaymentIntentId: {
      type: String,
      required: [true, 'Gateway Payment Intent ID is required'],
      unique: true,
      index: true,
    },
    clientSecret: {
      type: String,
      default: null,
    },
    gatewayChargeId: {
      type: String,
      default: null,
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0, 'Amount cannot be negative'],
    },
    currency: {
      type: String,
      enum: ['USD', 'INR'],
      required: true,
      default: 'USD',
    },
    exchangeRate: {
      type: Number,
      required: true,
      default: 86.5,
    },
    status: {
      type: String,
      enum: [
        'pending',
        'requires_action',
        'processing',
        'succeeded',
        'failed',
        'cancelled',
        'expired',
        'refunded',
        'partially_refunded',
      ],
      default: 'pending',
      index: true,
    },
    paymentMethodType: {
      type: String,
      default: 'card',
    },
    paymentProvider: {
      type: String,
      default: null,
      maxlength: 100,
    },
    upiHandle: {
      type: String,
      default: null,
      maxlength: 100,
    },
    bankName: {
      type: String,
      default: null,
      maxlength: 100,
    },
    walletProvider: {
      type: String,
      default: null,
      maxlength: 100,
    },
    // Non-sensitive card receipt summary (PCI DSS SAQ A compliant: NEVER store PAN or CVV)
    cardBrand: {
      type: String,
      default: null,
    },
    cardLast4: {
      type: String,
      default: null,
      maxlength: 4,
    },
    receiptUrl: {
      type: String,
      default: null,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    idempotencyKey: {
      type: String,
      default: null,
      index: true,
    },
    refunds: [refundHistorySchema],
    refundTotalAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

paymentSchema.index({ booking: 1, status: 1 });
paymentSchema.index({ guest: 1, createdAt: -1 });

const Payment = mongoose.models.Payment || mongoose.model('Payment', paymentSchema);

export default Payment;
