/**
 * StayFinder Currency & Localization Context
 * Automatically detects whether visitor is from India (INR ₹) or International (USD $),
 * fetches live exchange rates with resilient fallback, and allows manual switching.
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import formatCurrency, { formatINR } from '../utils/formatCurrency.js';
import api from '../services/api.js';

export const CurrencyContext = createContext(null);

export const DEFAULT_EXCHANGE_RATE_INR = 86.5;

export const CurrencyProvider = ({ children }) => {
  // 1. Initial currency detection: localStorage > timezone/locale > default USD
  const [currency, setCurrencyState] = useState(() => {
    const saved = localStorage.getItem('stayfinder_currency');
    if (saved && (saved === 'INR' || saved === 'USD')) {
      return saved;
    }

    try {
      // Reliable client-side timezone check for Indian visitors
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (
        timeZone.includes('Calcutta') ||
        timeZone.includes('Kolkata') ||
        timeZone.includes('Asia/Kolkata') ||
        timeZone === 'IST'
      ) {
        return 'INR';
      }

      // Check browser languages for Indian locales
      const languages = navigator.languages || [navigator.language || ''];
      const hasIndianLocale = languages.some(
        (lang) =>
          lang === 'en-IN' ||
          lang === 'hi-IN' ||
          lang === 'hi' ||
          lang.startsWith('hi-') ||
          lang.endsWith('-IN')
      );
      if (hasIndianLocale) {
        return 'INR';
      }
    } catch (e) {
      // Fallback
    }

    return 'USD';
  });

  const [exchangeRate, setExchangeRate] = useState(DEFAULT_EXCHANGE_RATE_INR);
  const [ratesLoading, setRatesLoading] = useState(false);
  const [rateSource, setRateSource] = useState('fallback');
  const [detectedCountry, setDetectedCountry] = useState(null);

  // 2. Fetch live exchange rates from backend
  const fetchRates = useCallback(async () => {
    setRatesLoading(true);
    try {
      const res = await api.get('/currency/rates');
      if (res?.data?.rates?.INR) {
        setExchangeRate(Number(res.data.rates.INR));
        setRateSource(res.data.source || 'live');
      }
    } catch (err) {
      console.warn('[Currency] Live rates fetch warning, using reliable fallback:', err.message);
      setExchangeRate(DEFAULT_EXCHANGE_RATE_INR);
      setRateSource('fallback');
    } finally {
      setRatesLoading(false);
    }
  }, []);

  // 3. Query server-side locale detection if no manual preference saved
  useEffect(() => {
    fetchRates();

    const saved = localStorage.getItem('stayfinder_currency');
    if (!saved) {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      api
        .get('/currency/detect', {
          headers: {
            'x-timezone': tz,
          },
        })
        .then((res) => {
          if (res?.data?.defaultCurrency) {
            setDetectedCountry(res.data.country || null);
            if (res.data.defaultCurrency === 'INR' || res.data.defaultCurrency === 'USD') {
              setCurrencyState(res.data.defaultCurrency);
            }
          }
        })
        .catch((err) => {
          console.warn('[Currency] Server locale detect fallback:', err.message);
        });
    }
  }, [fetchRates]);

  // 4. User manual currency change handler
  const setCurrency = (newCurrency) => {
    if (newCurrency === 'INR' || newCurrency === 'USD') {
      setCurrencyState(newCurrency);
      localStorage.setItem('stayfinder_currency', newCurrency);
    }
  };

  /**
   * Convert an authoritative base amount into target currency
   * @param {number} amount
   * @param {string} targetCurrency
   * @returns {number}
   */
  const convertPrice = useCallback(
    (amount, targetCurrency = currency) => {
      const num = Number(amount) || 0;
      if (targetCurrency === 'USD') {
        return num;
      }
      return Math.round(num * exchangeRate);
    },
    [currency, exchangeRate]
  );

  /**
   * Format an authoritative amount in active or requested currency
   * @param {number} amount
   * @param {string} targetCurrency
   * @returns {string}
   */
  const formatPrice = useCallback(
    (amount, targetCurrency = currency) => {
      const converted = convertPrice(amount, targetCurrency);
      return formatCurrency(converted, targetCurrency);
    },
    [currency, convertPrice]
  );

  const value = {
    currency,
    setCurrency,
    exchangeRate,
    ratesLoading,
    rateSource,
    detectedCountry,
    convertPrice,
    formatPrice,
    refetchRates: fetchRates,
    currencySymbol: currency === 'INR' ? '₹' : '$',
  };

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
};

export const useCurrency = () => {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
};

export default CurrencyContext;
