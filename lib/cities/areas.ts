import { nearestArea, type CityArea } from './areaMatch';
import areaData from './areas.json';
import type { CityId } from './index';

/**
 * Named areas (mahallas, neighbourhoods) of the regional cities, from OpenStreetMap:
 *   node scripts/build-city-data.mjs areas && node scripts/build-areas-index.mjs
 * Tashkent uses its districts instead. A pin belongs to the nearest area centre within a short
 * distance, and to no area when nothing is close.
 */
export type { CityArea };

const DATA = areaData as unknown as Record<string, { source: 'mahalla' | 'named'; areas: CityArea[] }>;

export function areasForCity(city: CityId | string): CityArea[] {
  return DATA[city]?.areas ?? [];
}

/** The area a pin falls in, or null (Tashkent, a city without areas, or a pin far from any centre). */
export function areaAtPoint(city: CityId | string, lat: number, lng: number): string | null {
  const entry = DATA[city];
  return entry ? nearestArea(entry.areas, entry.source, lat, lng) : null;
}
