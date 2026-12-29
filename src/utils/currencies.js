export const CURRENCIES = [
  { code: 'INR', symbol: '₹', locale: 'en-IN', label: 'INR (₹)', fallbackPerUsd: 85.0 },
  { code: 'USD', symbol: '$', locale: 'en-US', label: 'USD ($)', fallbackPerUsd: 1.0 },
  { code: 'EUR', symbol: '€', locale: 'de-DE', label: 'EUR (€)', fallbackPerUsd: 0.92 },
  { code: 'GBP', symbol: '£', locale: 'en-GB', label: 'GBP (£)', fallbackPerUsd: 0.79 },
  { code: 'CAD', symbol: 'C$', locale: 'en-CA', label: 'CAD (C$)', fallbackPerUsd: 1.39 },
  { code: 'AUD', symbol: 'A$', locale: 'en-AU', label: 'AUD (A$)', fallbackPerUsd: 1.54 },
  { code: 'AED', symbol: 'AED ', locale: 'en-AE', label: 'AED', fallbackPerUsd: 3.67 },
];

export function getCurrencyMeta(code) {
  return CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];
}

/**
 * Converts an INR amount to the selected currency.
 * `fxInfo` supports either `rates` (map of USD -> currency, e.g. { INR: 85, EUR: 0.92 })
 * or a single `rate` (INR per 1 USD).
 */
export function convertFromInr(amountInr, targetCode, fxInfo) {
  const val = Number(amountInr) || 0;
  if (targetCode === 'INR') return val;

  const inrPerUsd = Number(fxInfo?.rates?.INR || fxInfo?.rate) || 85.0;
  const amountUsd = val / inrPerUsd;
  if (targetCode === 'USD') return amountUsd;

  const meta = getCurrencyMeta(targetCode);
  const targetPerUsd = Number(fxInfo?.rates?.[targetCode]) || meta.fallbackPerUsd;
  return amountUsd * targetPerUsd;
}

export function formatMoney(amount, currencyCode) {
  const meta = getCurrencyMeta(currencyCode);
  const n = Math.round(Number(amount) || 0);
  return `${meta.symbol}${n.toLocaleString(meta.locale)}`;
}