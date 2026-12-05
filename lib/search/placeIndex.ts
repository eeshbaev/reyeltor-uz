import { CITIES, CITY_IDS, cityAtPoint, type CityId } from '@/lib/cities';
import { areasForCity } from '@/lib/cities/areas';
import { findDistrictAtPoint, getDistrictCenter } from '@/lib/map/districtBoundaries';
import { isInsidePolygon } from '@/lib/map/polygon';
import { TASHKENT_MAP_LANDMARKS } from '@/lib/map/tashkentMapLandmarks';
import { ALL_POIS } from '@/lib/neighborhood/pois';
import { matchScore, prepareName, type PreparedName } from '@/lib/search/placeMatch';
import type { MapAreaPolygon } from '@/types';

/**
 * Every named place the app knows, in all covered cities: cities, districts, mahallas / kvartals /
 * massivs, metro stations and landmarks (schools, hospitals, markets, parks, sights) from
 * OpenStreetMap. Built once, on the first search.
 */
export type PlaceKind = 'city' | 'district' | 'area' | 'metro' | 'landmark' | 'school' | 'health' | 'market' | 'park';

export interface Place {
  id: string;
  kind: PlaceKind;
  name: string;
  /** Russian / other spelling shown under the name when it differs. */
  altName?: string;
  city: CityId;
  lat: number;
  lng: number;
}

interface IndexedPlace extends Place {
  prepared: PreparedName;
}

/** Other names people type for each city. */
const CITY_ALIASES: Record<CityId, string[]> = {
  tashkent: ['Toshkent', 'Tashkent', 'Ташкент', 'Тошкент'],
  samarkand: ['Samarqand', 'Samarkand', 'Самарканд', 'Самарқанд'],
  bukhara: ['Buxoro', 'Bukhara', 'Бухара', 'Бухоро'],
  namangan: ['Namangan', 'Наманган'],
  andijan: ['Andijon', 'Andijan', 'Андижан', 'Андижон'],
  fergana: ['Fargʻona', 'Fergana', 'Фергана', 'Фарғона'],
  qarshi: ['Qarshi', 'Karshi', 'Карши', 'Қарши'],
  navoi: ['Navoiy', 'Navoi', 'Навои', 'Навоий'],
  nukus: ['Nukus', 'Nókis', 'Нукус'],
  termez: ['Termiz', 'Termez', 'Термез', 'Термиз'],
  urgench: ['Urganch', 'Urgench', 'Ургенч', 'Урганч'],
};

/** Order used when two places match equally well. */
const KIND_RANK: Record<PlaceKind, number> = {
  city: 0,
  district: 1,
  area: 2,
  metro: 3,
  landmark: 4,
  market: 5,
  park: 6,
  school: 7,
  health: 8,
};

const POI_KIND: Record<string, PlaceKind | null> = {
  school: 'school',
  health: 'health',
  market: 'market',
  park: 'park',
  culture: 'landmark',
  transport: null,
};

let INDEX: IndexedPlace[] | null = null;

function add(list: IndexedPlace[], seen: Set<string>, place: Place, ...names: string[]) {
  const prepared = prepareName(place.name, ...names);
  if (prepared.tokens.length === 0) return;
  const key = `${place.city}:${place.kind}:${prepared.joined}`;
  if (seen.has(key)) return;
  seen.add(key);
  list.push({ ...place, prepared });
}

function buildIndex(): IndexedPlace[] {
  const list: IndexedPlace[] = [];
  const seen = new Set<string>();

  for (const city of CITY_IDS) {
    const config = CITIES[city];
    add(
      list,
      seen,
      { id: `city-${city}`, kind: 'city', name: CITY_ALIASES[city][0], city, lat: config.center.latitude, lng: config.center.longitude },
      ...CITY_ALIASES[city],
    );
    for (const name of [...config.cityDistricts, ...config.regionDistricts]) {
      const center = getDistrictCenter(name);
      if (!center) continue;
      add(list, seen, { id: `district-${city}-${name}`, kind: 'district', name, city, lat: center.lat, lng: center.lng });
    }
    for (const area of areasForCity(city)) {
      add(list, seen, { id: `area-${city}-${area.name}`, kind: 'area', name: area.name, city, lat: area.lat, lng: area.lng });
    }
  }

  for (const landmark of TASHKENT_MAP_LANDMARKS) {
    const kind: PlaceKind = landmark.kind === 'metro' ? 'metro' : landmark.kind === 'park' ? 'park' : 'landmark';
    add(
      list,
      seen,
      {
        id: landmark.id,
        kind,
        name: landmark.nameUz,
        altName: landmark.name !== landmark.nameUz ? landmark.name : undefined,
        city: 'tashkent',
        lat: landmark.lat,
        lng: landmark.lng,
      },
      landmark.name,
    );
  }

  for (const poi of ALL_POIS) {
    const kind = POI_KIND[poi.category];
    if (!kind) continue;
    const city = cityAtPoint(poi.lat, poi.lng);
    if (!city) continue;
    add(
      list,
      seen,
      {
        id: poi.id,
        kind,
        name: poi.nameUz || poi.name,
        altName: poi.name && poi.name !== poi.nameUz ? poi.name : undefined,
        city,
        lat: poi.lat,
        lng: poi.lng,
      },
      poi.name,
    );
  }

  return list;
}

function index(): IndexedPlace[] {
  if (!INDEX) INDEX = buildIndex();
  return INDEX;
}

/** Best matches for typed text; the current city's places come first. */
export function searchPlaces(query: string, currentCity: CityId, limit = 30): Place[] {
  const q = prepareName(query);
  if (q.tokens.length === 0) return [];
  const scored: { place: IndexedPlace; score: number }[] = [];
  for (const place of index()) {
    const score = matchScore(q, place.prepared);
    if (score <= 0) continue;
    scored.push({ place, score: score + (place.city === currentCity ? 1.5 : 0) });
  }
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      KIND_RANK[a.place.kind] - KIND_RANK[b.place.kind] ||
      a.place.name.localeCompare(b.place.name),
  );
  return scored.slice(0, limit).map(({ place }) => {
    const { prepared: _prepared, ...rest } = place;
    return rest;
  });
}

/** Districts and areas of a city, for browsing before typing. */
export function placesOfCity(city: CityId): { districts: Place[]; areas: Place[] } {
  const all = index().filter((p) => p.city === city);
  const strip = ({ prepared: _prepared, ...rest }: IndexedPlace): Place => rest;
  return {
    districts: all.filter((p) => p.kind === 'district').map(strip),
    areas: all.filter((p) => p.kind === 'area').map(strip).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/** The district a place lies in (for the subtitle), or null. */
export function districtOfPlace(place: Place): string | null {
  if (place.kind === 'district' || place.kind === 'city') return null;
  return findDistrictAtPoint(place.lng, place.lat);
}

/** How close the map should zoom for each kind of place. */
export function zoomForPlace(kind: PlaceKind): number {
  if (kind === 'city') return 12.5;
  if (kind === 'district') return 13.5;
  if (kind === 'area') return 15;
  return 16;
}

/** What a pen-drawn area covers: its districts, and the mahallas / kvartals / massivs and metro inside it. */
export function placesInsideArea(area: MapAreaPolygon): { districts: string[]; areas: Place[]; metro: Place[] } {
  const strip = ({ prepared: _prepared, ...rest }: IndexedPlace): Place => rest;
  const inside = index().filter(
    (p) => (p.kind === 'area' || p.kind === 'metro') && isInsidePolygon(area, p.lat, p.lng),
  );
  const districts = new Set<string>();
  const probe = [...area.points, ...inside.map((p) => ({ lat: p.lat, lng: p.lng }))];
  if (area.points.length) {
    const lat = area.points.reduce((a, p) => a + p.lat, 0) / area.points.length;
    const lng = area.points.reduce((a, p) => a + p.lng, 0) / area.points.length;
    probe.push({ lat, lng });
  }
  for (const p of probe) {
    const d = findDistrictAtPoint(p.lng, p.lat);
    if (d) districts.add(d);
  }
  return {
    districts: [...districts].sort((a, b) => a.localeCompare(b)),
    areas: inside.filter((p) => p.kind === 'area').map(strip).sort((a, b) => a.name.localeCompare(b.name)),
    metro: inside.filter((p) => p.kind === 'metro').map(strip),
  };
}
