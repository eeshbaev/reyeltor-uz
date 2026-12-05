import { DEFAULT_CITY, type CityId } from '@/lib/cities';
import { areasForCity } from '@/lib/cities/areas';
import { filterDistricts } from '@/lib/map/districtBoundaries';
import { forwardGeocode } from '@/lib/map/forwardGeocode';
import type { GeocodeSuggestionKind } from '@/lib/map/geocodeKind';
import { searchPlaces } from '@/lib/search/placeIndex';
import { matchScore, prepareName } from '@/lib/search/placeMatch';

export type LocationSuggestionKind = 'district' | GeocodeSuggestionKind;

export interface LocationSuggestion {
  id: string;
  kind: LocationSuggestionKind;
  label: string;
  subtitle?: string;
  lat: number;
  lng: number;
  district?: string;
}

const MAX_SUGGESTIONS = 10;
const EXACT_KINDS: LocationSuggestionKind[] = ['address', 'metro', 'mall', 'landmark'];

/** District, metro, mall, landmark, and street address suggestions for listing location. */
export async function searchLocationSuggestions(
  query: string,
  language: string,
  city: CityId = DEFAULT_CITY,
): Promise<LocationSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length === 0) return [];

  const districtMatches = filterDistricts(trimmed, city).slice(0, 2).map((name) => ({
    id: `district-${name}`,
    kind: 'district' as const,
    label: name,
    subtitle: 'district',
    lat: 0,
    lng: 0,
    district: name,
  }));

  // Mahallas and named neighbourhoods of the regional cities (OpenStreetMap): typing one moves the map there.
  const q = prepareName(trimmed);
  const areaMatches: LocationSuggestion[] =
    trimmed.length >= 2 && q.tokens.length > 0
      ? areasForCity(city)
          .map((a) => ({ ...a, score: matchScore(q, prepareName(a.name)) }))
          .filter((a) => a.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 4)
          .map((a) => ({
            id: `area-${city}-${a.name}`,
            kind: 'landmark' as const,
            label: a.name,
            subtitle: 'area',
            lat: a.lat,
            lng: a.lng,
          }))
      : [];

  if (trimmed.length < 3) {
    return [...districtMatches, ...areaMatches];
  }

  // Metro, schools, clinics, markets, parks and sights, any spelling (Russian or Uzbek).
  const placeMatches: LocationSuggestion[] = searchPlaces(trimmed, city, 40)
    .filter((p) => p.city === city && p.kind !== 'city' && p.kind !== 'district' && p.kind !== 'area')
    .slice(0, 4)
    .map((p) => ({
      id: p.id,
      kind: p.kind === 'metro' ? ('metro' as const) : p.kind === 'market' ? ('mall' as const) : ('landmark' as const),
      label: p.name,
      subtitle: p.kind,
      lat: p.lat,
      lng: p.lng,
    }));

  const addresses = await forwardGeocode(trimmed, language, city);
  const addressMatches: LocationSuggestion[] = addresses.map((item) => ({
    id: item.id,
    kind: item.kind,
    label: item.label,
    subtitle: item.kind,
    lat: item.lat,
    lng: item.lng,
  }));

  const seen = new Set<string>();
  const merged: LocationSuggestion[] = [];

  for (const item of [...districtMatches, ...areaMatches, ...placeMatches, ...addressMatches]) {
    const key = `${item.kind}:${item.label.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
    if (merged.length >= MAX_SUGGESTIONS) break;
  }

  return merged;
}

export function isExactLocationSuggestion(suggestion: LocationSuggestion): suggestion is LocationSuggestion & {
  kind: 'address' | 'metro' | 'mall' | 'landmark';
  lat: number;
  lng: number;
} {
  return (
    EXACT_KINDS.includes(suggestion.kind) &&
    Number.isFinite(suggestion.lat) &&
    Number.isFinite(suggestion.lng)
  );
}
