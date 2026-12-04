/**
 * Price per m² compared with the district median, from real listings only.
 * A comparison is shown only with enough comparable listings (MIN_COMPARABLES), and always
 * with the number of listings it is based on. Asking prices, not completed sales.
 */
export const MIN_COMPARABLES = 5;

export interface ComparableListing {
  id: string;
  price: number;
  area_m2: number;
  district: string;
  type: string;
  category?: string | null;
  city?: string | null;
  area?: string | null;
}

export interface DistrictComparison {
  listingPerM2: number;
  medianPerM2: number;
  /** How many other listings the median is based on. */
  count: number;
  /** Positive: above the median; negative: below. Rounded to a whole percent. */
  diffPercent: number;
  /** What the median covers: the listing's own district, or the whole city when the district is thin. */
  scope: 'area' | 'district' | 'city';
}

export function pricePerM2(listing: Pick<ComparableListing, 'price' | 'area_m2'>): number | null {
  if (!(listing.area_m2 > 0) || !(listing.price > 0)) return null;
  return listing.price / listing.area_m2;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/** Same district, same deal type (rent / sale / lease) and category; the listing itself is excluded. */
export function computeDistrictComparison(
  listing: ComparableListing,
  candidates: ComparableListing[],
  minComparables = MIN_COMPARABLES,
): DistrictComparison | null {
  return compare(listing, candidates, minComparables, 'district');
}

/** Area median when it has enough listings, then the district, then the city, and says which. */
export function computeComparisonWithFallback(
  listing: ComparableListing,
  candidates: ComparableListing[],
  minComparables = MIN_COMPARABLES,
): DistrictComparison | null {
  return (
    compare(listing, candidates, minComparables, 'area') ??
    compare(listing, candidates, minComparables, 'district') ??
    compare(listing, candidates, minComparables, 'city')
  );
}

function compare(
  listing: ComparableListing,
  candidates: ComparableListing[],
  minComparables: number,
  scope: 'area' | 'district' | 'city',
): DistrictComparison | null {
  const own = pricePerM2(listing);
  if (own == null) return null;
  const category = listing.category ?? null;
  const values = candidates
    .filter(
      (c) =>
        c.id !== listing.id &&
        (scope === 'city'
          ? (c.city ?? null) === (listing.city ?? null)
          : scope === 'area'
            ? !!listing.area && c.area === listing.area
            : c.district === listing.district) &&
        c.type === listing.type &&
        (category == null || c.category == null || c.category === category),
    )
    .map(pricePerM2)
    .filter((v): v is number => v != null);
  if (values.length < minComparables) return null;
  const medianPerM2 = median(values);
  return {
    listingPerM2: own,
    medianPerM2,
    count: values.length,
    diffPercent: Math.round(((own - medianPerM2) / medianPerM2) * 100),
    scope,
  };
}
