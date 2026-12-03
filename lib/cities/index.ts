import cityDistricts from './cityDistricts.json';

/**
 * Cities the app covers. Every listing belongs to one city (the database derives it from the
 * district: supabase/patch-cities-v1.sql). District names are unique across all cities.
 *
 * District lists: lib/cities/cityDistricts.json (also checked against the SQL in the DB tests).
 * Boundaries and nearby places for the newer cities come from OpenStreetMap:
 *   node scripts/build-city-data.mjs
 */
export const CITY_IDS = [
  'tashkent',
  'samarkand',
  'bukhara',
  'namangan',
  'andijan',
  'fergana',
  'qarshi',
  'navoi',
  'nukus',
  'termez',
  'urgench',
] as const;
export type CityId = (typeof CITY_IDS)[number];

export const DEFAULT_CITY: CityId = 'tashkent';

export interface MapCenter {
  latitude: number;
  longitude: number;
  zoom: number;
}

/** [west, south, east, north] */
export type Bounds = [number, number, number, number];

export interface CityConfig {
  id: CityId;
  /** Map camera for the city itself. */
  center: MapCenter;
  /** Wider camera that shows the surrounding region. */
  regionCenter: MapCenter;
  /** The city and its suburbs: address search and "is this pin in the city" checks. */
  bounds: Bounds;
  /** The whole region (viloyat): where listings of this city may be placed. */
  regionBounds: Bounds;
  /** Districts of the city itself (Tashkent) or the city as one area (other cities). */
  cityDistricts: readonly string[];
  /** Districts (tumanlar) and towns of the surrounding region. */
  regionDistricts: readonly string[];
}

const LISTS = cityDistricts as Record<CityId, { city: string[]; region: string[] }>;

export const CITIES: Record<CityId, CityConfig> = {
  tashkent: {
    id: 'tashkent',
    center: { latitude: 41.2995, longitude: 69.2401, zoom: 13 },
    regionCenter: { latitude: 41.22, longitude: 69.32, zoom: 10 },
    bounds: [69.1, 41.14, 69.55, 41.4],
    regionBounds: [68.55, 40.65, 70.35, 41.8],
    cityDistricts: LISTS.tashkent.city,
    regionDistricts: LISTS.tashkent.region,
  },
  samarkand: {
    id: 'samarkand',
    center: { latitude: 39.6542, longitude: 66.9597, zoom: 13 },
    regionCenter: { latitude: 39.65, longitude: 66.95, zoom: 9.5 },
    bounds: [66.82, 39.57, 67.08, 39.74],
    regionBounds: [65.6, 39.1, 67.9, 40.6],
    cityDistricts: LISTS.samarkand.city,
    regionDistricts: LISTS.samarkand.region,
  },
  bukhara: {
    id: 'bukhara',
    center: { latitude: 39.7747, longitude: 64.4286, zoom: 13 },
    regionCenter: { latitude: 39.8, longitude: 64.4, zoom: 9 },
    bounds: [64.33, 39.71, 64.53, 39.84],
    regionBounds: [62.0, 38.9, 65.3, 41.1],
    cityDistricts: LISTS.bukhara.city,
    regionDistricts: LISTS.bukhara.region,
  },
  namangan: {
    id: 'namangan',
    center: { latitude: 40.9983, longitude: 71.6726, zoom: 13 },
    regionCenter: { latitude: 41.0, longitude: 71.4, zoom: 9.5 },
    bounds: [71.56, 40.94, 71.77, 41.07],
    regionBounds: [70.6, 40.75, 72.15, 41.6],
    cityDistricts: LISTS.namangan.city,
    regionDistricts: LISTS.namangan.region,
  },
  andijan: {
    id: 'andijan',
    center: { latitude: 40.7821, longitude: 72.3442, zoom: 13 },
    regionCenter: { latitude: 40.75, longitude: 72.5, zoom: 9.5 },
    bounds: [72.26, 40.72, 72.43, 40.84],
    regionBounds: [71.95, 40.4, 73.2, 41.05],
    cityDistricts: LISTS.andijan.city,
    regionDistricts: LISTS.andijan.region,
  },
  fergana: {
    id: 'fergana',
    center: { latitude: 40.3864, longitude: 71.7864, zoom: 13 },
    regionCenter: { latitude: 40.4, longitude: 71.5, zoom: 9.5 },
    bounds: [71.71, 40.33, 71.87, 40.44],
    regionBounds: [70.6, 39.9, 72.3, 40.7],
    cityDistricts: LISTS.fergana.city,
    regionDistricts: LISTS.fergana.region,
  },
  qarshi: {
    id: 'qarshi',
    center: { latitude: 38.8606, longitude: 65.7887, zoom: 13 },
    regionCenter: { latitude: 38.85, longitude: 65.8, zoom: 9.5 },
    bounds: [65.72, 38.8, 65.86, 38.92],
    regionBounds: [65.0, 37.9, 67.8, 39.6],
    cityDistricts: LISTS.qarshi.city,
    regionDistricts: LISTS.qarshi.region,
  },
  navoi: {
    id: 'navoi',
    center: { latitude: 40.103, longitude: 65.3686, zoom: 13 },
    regionCenter: { latitude: 40.2, longitude: 65.5, zoom: 9 },
    bounds: [65.3, 40.06, 65.44, 40.16],
    regionBounds: [63.0, 39.9, 67.3, 42.2],
    cityDistricts: LISTS.navoi.city,
    regionDistricts: LISTS.navoi.region,
  },
  nukus: {
    id: 'nukus',
    center: { latitude: 42.4602, longitude: 59.6103, zoom: 13 },
    regionCenter: { latitude: 42.0, longitude: 58.5, zoom: 8.5 },
    bounds: [59.54, 42.42, 59.68, 42.52],
    regionBounds: [56.0, 40.0, 61.3, 45.6],
    cityDistricts: LISTS.nukus.city,
    regionDistricts: LISTS.nukus.region,
  },
  termez: {
    id: 'termez',
    center: { latitude: 37.2242, longitude: 67.2783, zoom: 13 },
    regionCenter: { latitude: 37.7, longitude: 67.6, zoom: 9 },
    bounds: [67.22, 37.18, 67.36, 37.27],
    regionBounds: [66.8, 37.1, 68.4, 39.2],
    cityDistricts: LISTS.termez.city,
    regionDistricts: LISTS.termez.region,
  },
  urgench: {
    id: 'urgench',
    center: { latitude: 41.55, longitude: 60.6333, zoom: 13 },
    regionCenter: { latitude: 41.4, longitude: 60.6, zoom: 9 },
    bounds: [60.58, 41.52, 60.7, 41.6],
    regionBounds: [59.8, 41.0, 61.6, 42.4],
    cityDistricts: LISTS.urgench.city,
    regionDistricts: LISTS.urgench.region,
  },
};

export function isCityId(value: unknown): value is CityId {
  return typeof value === 'string' && (CITY_IDS as readonly string[]).includes(value);
}

export function districtsForCity(city: CityId): string[] {
  const config = CITIES[city];
  return [...config.cityDistricts, ...config.regionDistricts];
}

export const ALL_DISTRICTS: string[] = CITY_IDS.flatMap(districtsForCity);

const CITY_BY_DISTRICT = new Map<string, CityId>(
  CITY_IDS.flatMap((city) => districtsForCity(city).map((district) => [district, city] as [string, CityId])),
);

/** The city a district belongs to, or null for a name the app doesn't know. */
export function cityForDistrict(district: string | null | undefined): CityId | null {
  if (!district) return null;
  return CITY_BY_DISTRICT.get(district) ?? null;
}

function inside([west, south, east, north]: Bounds, lat: number, lng: number): boolean {
  return lng >= west && lng <= east && lat >= south && lat <= north;
}

function distanceSq(lat: number, lng: number, center: MapCenter): number {
  const dLat = lat - center.latitude;
  const dLng = (lng - center.longitude) * Math.cos((lat * Math.PI) / 180);
  return dLat * dLat + dLng * dLng;
}

/**
 * The covered city whose region contains the point (nearest city centre when regions overlap,
 * as they do in the Fergana Valley), or null outside every covered region.
 */
export function cityAtPoint(lat: number, lng: number): CityId | null {
  let best: CityId | null = null;
  let bestDistance = Infinity;
  for (const city of CITY_IDS) {
    if (!inside(CITIES[city].regionBounds, lat, lng)) continue;
    const distance = distanceSq(lat, lng, CITIES[city].center);
    if (distance < bestDistance) {
      best = city;
      bestDistance = distance;
    }
  }
  return best;
}

/** Listing city: from its district first, then from where it is. Old rows default to Tashkent. */
export function cityOfListing(listing: { city?: string | null; district?: string | null; lat?: number; lng?: number }): CityId {
  if (isCityId(listing.city)) return listing.city;
  const byDistrict = cityForDistrict(listing.district);
  if (byDistrict) return byDistrict;
  if (Number.isFinite(listing.lat) && Number.isFinite(listing.lng)) {
    return cityAtPoint(listing.lat as number, listing.lng as number) ?? DEFAULT_CITY;
  }
  return DEFAULT_CITY;
}

export function isInCityBounds(city: CityId, lat: number, lng: number): boolean {
  return inside(CITIES[city].bounds, lat, lng);
}

export function isInCityRegion(city: CityId, lat: number, lng: number): boolean {
  return inside(CITIES[city].regionBounds, lat, lng);
}
