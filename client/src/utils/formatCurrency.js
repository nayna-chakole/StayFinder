/**
 * Currency Formatter Utility
 * Supports USD and Indian Rupees (INR)
 */

export const formatCurrency = (amount, currency = 'USD') => {
  const numericAmount = typeof amount === 'number' ? amount : Number(amount) || 0;
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(numericAmount);
};

export const formatINR = (amount) => {
  return formatCurrency(amount, 'INR');
};

export default formatCurrency;
