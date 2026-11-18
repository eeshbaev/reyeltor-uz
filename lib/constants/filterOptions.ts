export const RESIDENTIAL_PROPERTY_TYPES = [
  'any',
  'residential',
  'condo_strata',
  'vacant_land',
  'recreational',
  'multi_family',
  'mansion',
  'country_house',
  'parking',
  'apartment',
  'townhouse',
  'duplex',
] as const;

export const COMMERCIAL_PROPERTY_TYPES = [
  'any',
  'business',
  'retail',
  'industrial',
  'office',
  'vacant_land',
  'agriculture',
  'hospitality',
  'institutional',
  'warehouse',
] as const;

export const PROPERTY_VIEWS = ['city', 'mountain', 'river', 'park', 'road', 'playground'] as const;

export const PROPERTY_LEVELS = [
  'underground',
  'first_floor',
  'second_floor',
  'third_floor',
  'mid_floor',
  'high_floor',
  'top_floor',
  'penthouse',
] as const;

export const LISTED_SINCE_OPTIONS = [
  { days: null, key: 'any' },
  { days: 7, key: 'days7' },
  { days: 30, key: 'days30' },
  { days: 90, key: 'days90' },
  { days: 180, key: 'days180' },
] as const;

export type ResidentialPropertyType = (typeof RESIDENTIAL_PROPERTY_TYPES)[number];
export type CommercialPropertyType = (typeof COMMERCIAL_PROPERTY_TYPES)[number];
export type PropertyView = (typeof PROPERTY_VIEWS)[number];
export type PropertyLevel = (typeof PROPERTY_LEVELS)[number];

/** Search groups: one filter choice that matches several stored types ("uy" = any house). */
export const PROPERTY_TYPE_GROUPS: Record<string, readonly string[]> = {
  house: ['house', 'country_house', 'mansion', 'townhouse', 'duplex'],
};

/** Residential types offered in the search filter (the post form keeps the exact types). */
export const RESIDENTIAL_FILTER_TYPES = ['any', 'apartment', 'house', ...RESIDENTIAL_PROPERTY_TYPES.filter((t) => t !== 'any' && t !== 'apartment')] as const;

export function propertyTypeMatches(wanted: string, listingType: string | null): boolean {
  const group = PROPERTY_TYPE_GROUPS[wanted];
  if (group) return listingType !== null && group.includes(listingType);
  return listingType === wanted;
}
