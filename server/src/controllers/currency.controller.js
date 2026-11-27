/**
 * StayFinder Currency Controller
 * Endpoints to retrieve live exchange rates and detect visitor locale
 */

import { getExchangeRates, detectVisitorCountry, convertCurrency } from '../services/currency.service.js';

export const getRates = async (req, res, next) => {
  try {
    const data = await getExchangeRates();
    res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
};

export const detectLocale = async (req, res, next) => {
  try {
    const locale = detectVisitorCountry(req);
    const ratesData = await getExchangeRates();
    res.status(200).json({
      success: true,
      data: {
        ...locale,
        exchangeRateINR: ratesData.rates.INR,
        source: ratesData.source,
        warning: ratesData.warning || null,
        supportedCurrencies: ['INR', 'USD'],
      },
    });
  } catch (err) {
    next(err);
  }
};

export const convert = async (req, res, next) => {
  try {
    const { amount, from = 'USD', to = 'INR' } = req.query;
    const ratesData = await getExchangeRates();
    const converted = convertCurrency(Number(amount), from, to, ratesData.rates.INR);
    res.status(200).json({
      success: true,
      data: {
        originalAmount: Number(amount),
        from,
        to,
        convertedAmount: converted,
        rate: ratesData.rates.INR,
        source: ratesData.source,
      },
    });
  } catch (err) {
    next(err);
  }
};
