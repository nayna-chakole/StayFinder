/**
 * StayFinder Currency Service
 * Manages exchange rates between INR and USD with memory caching,
 * resilient external API synchronization, and offline fallback.
 * Base currency is INR with seamless real-time conversion to USD.
 */

// Resilient default exchange rate: 1 USD = 86.50 INR
export const DEFAULT_FALLBACK_RATES = {
  USD: 1,
  INR: 86.5,
  EUR: 0.92,
  GBP: 0.79,
};

let cachedRates = { ...DEFAULT_FALLBACK_RATES };
let lastFetchTimestamp = 0;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour TTL

/**
 * Fetch latest rates from public exchange rate API or return cached/fallback rates
 */
export async function getExchangeRates() {
  const now = Date.now();

  // Return cached rates if fresh
  if (lastFetchTimestamp && now - lastFetchTimestamp < CACHE_TTL_MS) {
    return {
      success: true,
      base: 'USD',
      rates: cachedRates,
      timestamp: lastFetchTimestamp,
      source: 'cache',
      exchangeRateINR: cachedRates.INR,
    };
  }

  try {
    // Attempt live fetch from reliable public free API (with 3.5-second timeout)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const response = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      if (data && data.rates && data.rates.INR) {
        cachedRates = {
          USD: 1,
          INR: Number(data.rates.INR) || 86.5,
          EUR: Number(data.rates.EUR) || 0.92,
          GBP: Number(data.rates.GBP) || 0.79,
        };
        lastFetchTimestamp = now;
        return {
          success: true,
          base: 'USD',
          rates: cachedRates,
          timestamp: lastFetchTimestamp,
          source: 'live',
          exchangeRateINR: cachedRates.INR,
        };
      }
    }
  } catch (err) {
    console.warn('[Currency Service] Live exchange rate API unavailable, using resilient fallback rates:', err.message);
  }

  // Graceful fallback to guaranteed rates
  lastFetchTimestamp = now;
  return {
    success: true,
    base: 'USD',
    rates: cachedRates,
    timestamp: lastFetchTimestamp,
    source: 'fallback',
    warning: 'Live exchange-rate API unavailable, using verified fallback exchange rate (1 USD = 86.5 INR)',
    exchangeRateINR: cachedRates.INR,
  };
}

/**
 * Convert numeric amount from USD to target currency (INR or USD)
 * @param {number} amountInUSD
 * @param {string} targetCurrency ('INR' | 'USD')
 * @returns {number}
 */
export function convertFromUSD(amountInUSD, targetCurrency = 'INR') {
  const num = Number(amountInUSD) || 0;
  if (targetCurrency === 'USD') return num;
  const inrRate = cachedRates.INR || 86.5;
  return Math.round(num * inrRate);
}

/**
 * Convert numeric amount from INR to USD
 * @param {number} amountInINR
 * @returns {number}
 */
export function convertFromINR(amountInINR) {
  const num = Number(amountInINR) || 0;
  const inrRate = cachedRates.INR || 86.5;
  return Math.round((num / inrRate) * 100) / 100;
}

/**
 * Bi-directional currency conversion helper
 * @param {number} amount
 * @param {string} fromCurrency ('INR' | 'USD')
 * @param {string} toCurrency ('INR' | 'USD')
 * @param {number|null} customRate
 * @returns {number}
 */
export function convertCurrency(amount, fromCurrency = 'USD', toCurrency = 'INR', customRate = null) {
  const num = Number(amount) || 0;
  if (fromCurrency === toCurrency) return num;
  const inrRate = customRate || cachedRates.INR || 86.5;

  if (fromCurrency === 'USD' && toCurrency === 'INR') {
    return Math.round(num * inrRate);
  }
  if (fromCurrency === 'INR' && toCurrency === 'USD') {
    return Math.round((num / inrRate) * 100) / 100;
  }
  return num;
}

/**
 * Detect client country from request headers or IP
 */
export function detectVisitorCountry(req) {
  // 1. Check explicit query override (useful for testing & locale toggles)
  if (req.query && req.query.country) {
    const qCountry = String(req.query.country).toUpperCase().trim();
    if (qCountry === 'IN' || qCountry === 'IND' || qCountry === 'INDIA') {
      return { country: 'India', code: 'IN', defaultCurrency: 'INR' };
    }
    return { country: 'International', code: qCountry, defaultCurrency: 'USD' };
  }

  // 2. Check GeoIP / CDN request headers
  const countryHeader =
    req.headers['cf-ipcountry'] ||
    req.headers['x-country-code'] ||
    req.headers['x-client-country'] ||
    req.headers['x-geo-country'] ||
    req.headers['x-visitor-country'] ||
    req.headers['x-country'] ||
    '';

  if (countryHeader && typeof countryHeader === 'string') {
    const code = countryHeader.toUpperCase().trim();
    if (code === 'IN' || code === 'IND') {
      return { country: 'India', code: 'IN', defaultCurrency: 'INR' };
    }
    return { country: 'International', code, defaultCurrency: 'USD' };
  }

  // 3. Check client timezone header if provided
  const tzHeader = req.headers['x-timezone'] || '';
  if (
    tzHeader.includes('Calcutta') ||
    tzHeader.includes('Kolkata') ||
    tzHeader.includes('Asia/Kolkata') ||
    tzHeader.includes('India')
  ) {
    return { country: 'India', code: 'IN', defaultCurrency: 'INR' };
  }

  // 4. Check Accept-Language header for Indian regional locales
  const acceptLang = req.headers['accept-language'] || '';
  const indianLocales = [
    'en-IN',
    'hi-IN',
    'hi',
    'ta-IN',
    'te-IN',
    'mr-IN',
    'gu-IN',
    'bn-IN',
    'pa-IN',
    'kn-IN',
    'ml-IN',
  ];

  if (indianLocales.some((locale) => acceptLang.includes(locale))) {
    return { country: 'India', code: 'IN', defaultCurrency: 'INR' };
  }

  return { country: 'International', code: 'US', defaultCurrency: 'USD' };
}

export default {
  getExchangeRates,
  convertFromUSD,
  convertFromINR,
  convertCurrency,
  detectVisitorCountry,
  DEFAULT_FALLBACK_RATES,
};
