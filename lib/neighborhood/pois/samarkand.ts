import type { AmenityCategory, NeighborhoodPoi } from '@/lib/neighborhood/amenities';

/** OpenStreetMap places in and around the city (generated — run node scripts/build-city-data.mjs samarkand). */
type PoiRow = [id: string, name: string, nameUz: string, category: AmenityCategory, kind: string, lat: number, lng: number];

const ROWS: PoiRow[] = [
];

export const POIS: NeighborhoodPoi[] = ROWS.map(([id, name, nameUz, category, kind, lat, lng]) => ({
  id,
  name,
  nameUz,
  category,
  kind: kind || undefined,
  lat,
  lng,
}));
