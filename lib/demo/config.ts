/**
 * Demo inventory visibility.
 *
 * Set EXPO_PUBLIC_DEMO_INVENTORY in .env / EAS env:
 *   auto (default) — per district: top up thin districts with labeled demo listings so each
 *                    shows about DEMO_TARGET_PER_DISTRICT listings (real + demo). Districts with
 *                    DEMO_MIN_REAL_PER_DISTRICT or more real listings show real listings only.
 *   on             — always show all demo listings (development, stress tests, investor demos).
 *   off            — never show demo listings (real inventory only).
 *
 * Demo listings are bundled in the app and never stored in Supabase, so they can never
 * trigger saved-search alerts, coin charges, seller statistics or reviews.
 */
import cityDistricts from '@/lib/cities/cityDistricts.json';
import type { ListingWithPhotos } from '@/types';

export type DemoInventoryMode = 'auto' | 'on' | 'off';

/** A district "has supply" once it has this many real active listings. Tune as the market grows. */
export const DEMO_MIN_REAL_PER_DISTRICT = 15;

/**
 * In auto mode a thin district is topped up to this many listings (at most 5 per district).
 * Tashkent shows 10 demo listings citywide while it has no real supply: enough to look alive, not crowded.
 */
export const DEMO_TARGET_PER_DISTRICT = 5;

/** Demo listings shown citywide while there is no real supply (spread evenly over districts). */
export const DEMO_TOTAL_TARGET = 10;

/** Per city: how many demo listings to show while it has no real supply. */
export const DEMO_CITY_TOTALS: Record<string, number> = {
  tashkent: DEMO_TOTAL_TARGET,
  samarkand: 5,
  bukhara: 5,
  namangan: 5,
  andijan: 5,
  fergana: 5,
  qarshi: 5,
  navoi: 5,
  nukus: 5,
  termez: 5,
  urgench: 5,
};

const CITY_OF_DISTRICT = new Map<string, string>(
  Object.entries(cityDistricts as Record<string, { city: string[]; region: string[] }>).flatMap(([city, tiers]) =>
    [...tiers.city, ...tiers.region].map((district) => [district, city] as [string, string]),
  ),
);
const cityOf = (district: string) => CITY_OF_DISTRICT.get(district) ?? 'tashkent';

function parseMode(value: string | undefined): DemoInventoryMode {
  const normalized = value?.trim().toLowerCase();
  return normalized === 'on' || normalized === 'off' ? normalized : 'auto';
}

export const DEMO_INVENTORY_MODE: DemoInventoryMode = parseMode(process.env.EXPO_PUBLIC_DEMO_INVENTORY);

/**
 * Picks which demo listings to show next to the real ones.
 * In 'auto' mode, a district keeps its demos only while its real supply is thin.
 */
type DemoLike = Pick<ListingWithPhotos, 'district'> & Partial<Pick<ListingWithPhotos, 'category' | 'type' | 'property_type'>>;

export function selectDemoListings<T extends DemoLike>(
  real: Array<Pick<ListingWithPhotos, 'district'>>,
  demos: T[],
  mode: DemoInventoryMode = DEMO_INVENTORY_MODE,
  minRealPerDistrict = DEMO_MIN_REAL_PER_DISTRICT,
  targetPerDistrict?: number,
): T[] {
  if (mode === 'off') return [];
  if (mode === 'on') return demos;

  // Every city is topped up on its own, so a new city never takes demos away from Tashkent.
  const demosByCity = new Map<string, T[]>();
  for (const demo of demos) {
    const city = cityOf(demo.district);
    demosByCity.set(city, [...(demosByCity.get(city) ?? []), demo]);
  }
  const kept: T[] = [];
  for (const [city, cityDemos] of demosByCity) {
    const cityReal = real.filter((listing) => cityOf(listing.district) === city);
    kept.push(
      ...selectForCity(cityReal, cityDemos, DEMO_CITY_TOTALS[city] ?? 5, minRealPerDistrict, targetPerDistrict),
    );
  }
  return kept;
}

function selectForCity<T extends DemoLike>(
  real: Array<Pick<ListingWithPhotos, 'district'>>,
  demos: T[],
  cityTotal: number,
  minRealPerDistrict: number,
  targetPerDistrict?: number,
): T[] {

  const realPerDistrict = new Map<string, number>();
  for (const listing of real) {
    realPerDistrict.set(listing.district, (realPerDistrict.get(listing.district) ?? 0) + 1);
  }

  // Group each district's demos by property kind (apartment, house, office, shop, warehouse...)
  // and alternate rent/sale inside each kind, so the few we keep are a varied mix.
  const byDistrict = new Map<string, Map<string, T[]>>();
  for (const demo of demos) {
    const kinds = byDistrict.get(demo.district) ?? new Map<string, T[]>();
    const kind = `${demo.category ?? ''}:${demo.property_type ?? ''}`;
    kinds.set(kind, [...(kinds.get(kind) ?? []), demo]);
    byDistrict.set(demo.district, kinds);
  }

  // cityTotal demos over N districts: every district gets floor(total / N), the first ones one more.
  // Only thin districts (below minRealPerDistrict real listings) share the citywide total.
  const allDistricts = [...byDistrict.keys()]
    .filter((district) => (realPerDistrict.get(district) ?? 0) < minRealPerDistrict)
    .sort((a, b) => a.localeCompare(b));
  const count = Math.max(1, allDistricts.length);
  const base = Math.floor(cityTotal / count);
  const extra = cityTotal % count;
  // A city whose demos sit in one district (the newer cities) shows them all there.
  const cap = Math.max(DEMO_TARGET_PER_DISTRICT, Math.ceil(cityTotal / count));
  const targetFor = (district: string) =>
    targetPerDistrict ?? Math.min(cap, base + (allDistricts.indexOf(district) < extra ? 1 : 0));

  const kept: T[] = [];
  let districtIndex = 0;
  for (const [district, kinds] of [...byDistrict.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const realCount = realPerDistrict.get(district) ?? 0;
    if (realCount >= minRealPerDistrict) continue;
    let slots = Math.max(0, targetFor(district) - realCount);
    // Kinds alternate between starting with a rental and starting with a sale.
    const entries = [...kinds.entries()].sort(([a], [b]) => a.localeCompare(b));
    let ordered = entries;
    // A city with one district (the newer cities) shows only that district's demos. Alternate
    // residential and commercial there, so a few demos always include both (the map opens on residential).
    if (allDistricts.length === 1) {
      const residential = entries.filter(([kind]) => kind.startsWith('residential:'));
      const other = entries.filter(([kind]) => !kind.startsWith('residential:'));
      ordered = [];
      for (let i = 0; i < Math.max(residential.length, other.length); i++) {
        if (residential[i]) ordered.push(residential[i]);
        if (other[i]) ordered.push(other[i]);
      }
    }
    const sortedKinds = ordered.map(([, list], kindIndex) => alternateTypes(list, (kindIndex + districtIndex) % 2 === 1));
    // Each district starts from a different kind, so the city as a whole shows every kind.
    const offset = sortedKinds.length ? districtIndex % sortedKinds.length : 0;
    const queues = [...sortedKinds.slice(offset), ...sortedKinds.slice(0, offset)];
    districtIndex++;
    for (let i = 0; slots > 0; i++) {
      let took = false;
      for (const queue of queues) {
        if (slots > 0 && i < queue.length) {
          kept.push(queue[i]);
          slots--;
          took = true;
        }
      }
      if (!took) break;
    }
  }
  return kept;
}

/** Reorders listings so rent/lease and sale alternate (rent, sale, ... or sale, rent, ...). */
function alternateTypes<T extends Partial<Pick<ListingWithPhotos, 'type'>>>(list: T[], saleFirst: boolean): T[] {
  const sale = list.filter((l) => l.type === 'buy');
  const other = list.filter((l) => l.type !== 'buy');
  const [first, second] = saleFirst ? [sale, other] : [other, sale];
  const mixed: T[] = [];
  for (let i = 0; i < Math.max(sale.length, other.length); i++) {
    if (first[i]) mixed.push(first[i]);
    if (second[i]) mixed.push(second[i]);
  }
  return mixed;
}
