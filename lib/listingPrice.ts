import type { PriceCurrency } from '@/types';

/**
 * The listing price in UZS at today's rate. A dollar listing's price of record is the seller's
 * dollar amount, so it is converted with today's rate; viewers who pick USD see that amount back
 * exactly. Sum-so'm listings are shown as stored.
 */
export function listingPriceUzs(
  listing: { price: number; price_currency?: PriceCurrency | null; price_original?: number | null },
  usdRate: number,
): number {
  if (listing.price_currency === 'USD' && listing.price_original && listing.price_original > 0 && usdRate > 0) {
    return Math.round(listing.price_original * usdRate);
  }
  return listing.price;
}
