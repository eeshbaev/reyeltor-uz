/**
 * Parses what a user typed into a whole-amount field (prices in UZS, areas, years).
 * Spaces, dots and commas are thousands separators here: "1 500 000", "1.500.000", "1,500,000" → 1500000.
 */
export function parseAmountInput(value: string): number {
  const digits = value.replace(/\D/g, '');
  if (!digits) return 0;
  const n = Number(digits);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Parses a decimal field (interest rates, USD amounts with cents).
 * Both "." and "," are accepted as the decimal separator: "12.5" and "12,5" → 12.5.
 */
export function parseDecimalInput(value: string): number {
  const cleaned = value.replace(/[\s'\u00a0]/g, '').replace(',', '.');
  const firstDot = cleaned.indexOf('.');
  const normalized =
    firstDot === -1
      ? cleaned.replace(/\D/g, '')
      : `${cleaned.slice(0, firstDot).replace(/\D/g, '')}.${cleaned.slice(firstDot + 1).replace(/\D/g, '')}`;
  if (!normalized || normalized === '.') return 0;
  const n = parseFloat(normalized);
  return Number.isFinite(n) ? n : 0;
}

/** Route parameters and whole-number fields. */
export function parseNumericInput(value: string): number {
  return parseAmountInput(value);
}

/** Format a whole number with thousands separators for text inputs. */
export function formatIntegerInput(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '';
  return new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 0 }).format(Math.round(value));
}

/** Format a decimal number (e.g. interest rate) for display. */
export function formatDecimalInput(value: number, fractionDigits = 1): string {
  if (!Number.isFinite(value) || value <= 0) return '';
  return new Intl.NumberFormat('uz-UZ', {
    minimumFractionDigits: 0,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

export function formatToolNumber(value: number, currency: 'UZS' | 'USD', usdRate: number): string {
  if (currency === 'USD') {
    const usd = value / usdRate;
    return (
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: usd >= 1000 ? 0 : 2,
      }).format(usd)
    );
  }
  return new Intl.NumberFormat('uz-UZ').format(Math.round(value)) + ' UZS';
}
