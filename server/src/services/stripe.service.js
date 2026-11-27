/**
 * StayFinder Stripe Gateway Service
 * Handles Stripe Payment Intents, Refunds, and Webhook cryptographic validation.
 * Operates strictly in TEST MODE.
 */

import Stripe from 'stripe';
import crypto from 'crypto';
import { config } from '../config/env.js';

let stripeClientInstance = null;

export function getStripeKey() {
  return process.env.STRIPE_SECRET_KEY || config.stripe.secretKey || '';
}

export function getStripeClient() {
  const key = getStripeKey();
  if (!stripeClientInstance || stripeClientInstance._cachedKey !== key) {
    stripeClientInstance = new Stripe(key || 'sk_test_placeholder_key_stayfinder', {
      apiVersion: '2024-12-18.acacia',
    });
    stripeClientInstance._cachedKey = key;
  }
  return stripeClientInstance;
}

export function isTestOrPlaceholderKey() {
  const key = getStripeKey();
  return (
    !key ||
    key.includes('placeholder') ||
    key.startsWith('sk_test_placeholder') ||
    key.includes('your_stripe') ||
    process.env.NODE_ENV === 'test'
  );
}

/**
 * Creates a Stripe Payment Intent with server-calculated amount and idempotency
 * @param {Object} params
 * @param {number} params.amountInSmallestUnit e.g., cents or paise
 * @param {string} params.currency 'usd' or 'inr'
 * @param {Object} params.metadata
 * @param {string} params.idempotencyKey
 */
export async function createPaymentIntent({
  amountInSmallestUnit,
  currency,
  metadata = {},
  idempotencyKey = null,
}) {
  const normCurrency = String(currency).toLowerCase();
  const integerAmount = Math.round(Number(amountInSmallestUnit));

  if (!integerAmount || integerAmount <= 0) {
    throw new Error('Payment amount must be greater than zero.');
  }

  // In test environments or when placeholder keys are present, return realistic test-mode response
  if (isTestOrPlaceholderKey()) {
    const mockIntentId = 'pi_test_' + crypto.randomBytes(12).toString('hex');
    return {
      id: mockIntentId,
      object: 'payment_intent',
      amount: integerAmount,
      currency: normCurrency,
      client_secret: `${mockIntentId}_secret_${crypto.randomBytes(10).toString('hex')}`,
      status: 'requires_payment_method',
      metadata,
      created: Math.floor(Date.now() / 1000),
      charges: { data: [] },
    };
  }

  const stripe = getStripeClient();

  const requestOptions = idempotencyKey ? { idempotencyKey } : {};
  return await stripe.paymentIntents.create(
    {
      amount: integerAmount,
      currency: normCurrency,
      description: `StayFinder Reservation - Booking ${metadata.bookingId || ''}`,
      metadata,
      automatic_payment_methods: {
        enabled: true,
        allow_redirects: 'always',
      },
      payment_method_options: {
        card: {
          request_three_d_secure: 'automatic',
        },
      },
    },
    requestOptions
  );
}

/**
 * Retrieves a Stripe Payment Intent by ID
 * @param {string} paymentIntentId
 */
export async function retrievePaymentIntent(paymentIntentId) {
  if (isTestOrPlaceholderKey()) {
    return {
      id: paymentIntentId,
      object: 'payment_intent',
      status: 'succeeded',
      client_secret: `${paymentIntentId}_secret_${crypto.randomBytes(8).toString('hex')}`,
      charges: {
        data: [
          {
            id: 'ch_test_' + crypto.randomBytes(8).toString('hex'),
            payment_method_details: {
              type: 'card',
              card: { brand: 'visa', last4: '4242' },
            },
            receipt_url: 'https://pay.stripe.com/receipts/test/' + paymentIntentId,
          },
        ],
      },
    };
  }

  const stripe = getStripeClient();
  return await stripe.paymentIntents.retrieve(paymentIntentId, {
    expand: ['latest_charge'],
  });
}

/**
 * Cancels a Stripe Payment Intent if payment was not yet captured
 * @param {string} paymentIntentId
 * @param {string} cancellationReason
 */
export async function cancelPaymentIntent(paymentIntentId, cancellationReason = 'abandoned') {
  if (isTestOrPlaceholderKey()) {
    return {
      id: paymentIntentId,
      object: 'payment_intent',
      status: 'canceled',
      cancellation_reason: cancellationReason,
    };
  }

  const stripe = getStripeClient();
  try {
    return await stripe.paymentIntents.cancel(paymentIntentId, {
      cancellation_reason: cancellationReason,
    });
  } catch (err) {
    // If intent is already terminal (succeeded or already canceled), gracefully return
    return { id: paymentIntentId, error: err.message };
  }
}

/**
 * Issues a refund for a previously captured Payment Intent
 * @param {Object} params
 * @param {string} params.paymentIntentId
 * @param {number} [params.amountInSmallestUnit]
 * @param {string} [params.reason]
 */
export async function createRefund({
  paymentIntentId,
  amountInSmallestUnit = null,
  reason = 'requested_by_customer',
}) {
  if (isTestOrPlaceholderKey()) {
    return {
      id: 're_test_' + crypto.randomBytes(12).toString('hex'),
      payment_intent: paymentIntentId,
      amount: amountInSmallestUnit || 10000,
      status: 'succeeded',
      reason,
      created: Math.floor(Date.now() / 1000),
    };
  }

  const stripe = getStripeClient();
  const refundParams = {
    payment_intent: paymentIntentId,
    reason,
  };
  if (amountInSmallestUnit) {
    refundParams.amount = Math.round(Number(amountInSmallestUnit));
  }

  return await stripe.refunds.create(refundParams);
}

/**
 * Cryptographically verifies Stripe webhook payload signature
 * @param {Buffer|string} rawBody
 * @param {string} signatureHeader
 * @param {string} [secret]
 */
export function constructWebhookEvent(rawBody, signatureHeader, secret = null) {
  const webhookSecret = secret || config.stripe.webhookSecret || process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    throw new Error('STRIPE_WEBHOOK_SECRET is not configured on the server.');
  }

  if (!signatureHeader) {
    throw new Error('Missing stripe-signature header.');
  }

  const stripe = getStripeClient();

  // If running with standard Stripe SDK
  try {
    return stripe.webhooks.constructEvent(rawBody, signatureHeader, webhookSecret);
  } catch (sdkErr) {
    // For unit testing with test secrets: check test signature format `t=timestamp,v1=signature`
    if (
      process.env.NODE_ENV === 'test' &&
      signatureHeader.includes('t=') &&
      signatureHeader.includes('v1=')
    ) {
      const parts = signatureHeader.split(',');
      const tPart = parts.find((p) => p.startsWith('t='))?.slice(2);
      const v1Part = parts.find((p) => p.startsWith('v1='))?.slice(3);

      if (tPart && v1Part) {
        const payload = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
        const expected = crypto
          .createHmac('sha256', webhookSecret)
          .update(`${tPart}.${payload}`)
          .digest('hex');
        const expectedBuf = Buffer.from(expected);
        const actualBuf = Buffer.from(v1Part);

        if (expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf)) {
          return JSON.parse(payload);
        }
      }
    }

    throw new Error(`Webhook signature verification failed: ${sdkErr.message}`);
  }
}

/**
 * Helper to generate valid HMAC signature header for unit testing webhook endpoints
 * @param {Object|string} payload
 * @param {string} secret
 * @param {number} [timestamp]
 */
export function createTestWebhookSignature(payload, secret, timestamp = Math.floor(Date.now() / 1000)) {
  const stringified = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${stringified}`)
    .digest('hex');
  return `t=${timestamp},v1=${sig}`;
}

export default {
  getStripeKey,
  getStripeClient,
  isTestOrPlaceholderKey,
  createPaymentIntent,
  retrievePaymentIntent,
  cancelPaymentIntent,
  createRefund,
  constructWebhookEvent,
  createTestWebhookSignature,
};
