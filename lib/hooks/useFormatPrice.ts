import { useMemo } from 'react';
import { useDisplayCurrency } from '@/lib/context/DisplayCurrencyContext';
import { useListingsCache } from '@/lib/context/ListingsContext';
import { formatListingPrice, formatPriceShort as formatPriceShortBase } from '@/lib/format';
import { listingPriceUzs } from '@/lib/listingPrice';
import type { PriceCurrency } from '@/types';

export function useFormatPrice() {
  const { displayCurrency } = useDisplayCurrency();
  const { usdRate } = useListingsCache();

  return useMemo(
    () => ({
      displayCurrency,
      formatPrice: (priceUzs: number) => formatListingPrice(priceUzs, displayCurrency, usdRate),
      formatPriceShort: (priceUzs: number) => formatPriceShortBase(priceUzs, displayCurrency, usdRate),
      /** UZS value to show for a listing: the seller's own amount converted at today's rate. */
      uzsOf: (listing: { price: number; price_currency?: PriceCurrency | null; price_original?: number | null }) =>
        listingPriceUzs(listing, usdRate),
    }),
    [displayCurrency, usdRate],
  );
}
