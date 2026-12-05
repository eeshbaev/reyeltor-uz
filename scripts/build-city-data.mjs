#!/usr/bin/env node
/**
 * Downloads OpenStreetMap data for the newer cities, the same way Tashkent's was built:
 *   - district boundaries: the city itself + the region's districts (tumanlar)
 *     -> lib/cities/boundaries/<city>.json
 *   - places (schools, clinics, parks, markets, museums...)
 *     -> lib/neighborhood/pois/<city>.ts
 *
 * Run on your Mac (needs internet; takes a few minutes, the free servers are slow):
 *   node scripts/build-city-data.mjs            # all five cities
 *   node scripts/build-city-data.mjs samarkand  # one city
 *
 * Names are matched to lib/cities/cityDistricts.json. Anything that doesn't match is printed at
 * the end: check those lines, then commit the generated files.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LISTS = JSON.parse(readFileSync(join(ROOT, 'lib/cities/cityDistricts.json'), 'utf8'));

/** ISO 3166-2 region codes (stable OSM tags) and the city area for places. bbox: south,west,north,east */
const CITIES = {
  samarkand: { iso: 'UZ-SA', bbox: '39.55,66.80,39.76,67.10' },
  bukhara: { iso: 'UZ-BU', bbox: '39.69,64.30,39.86,64.56' },
  namangan: { iso: 'UZ-NG', bbox: '40.92,71.54,41.09,71.79' },
  andijan: { iso: 'UZ-AN', bbox: '40.70,72.24,40.86,72.45' },
  fergana: { iso: 'UZ-FA', bbox: '40.31,71.69,40.46,71.89' },
  qarshi: { iso: 'UZ-QA', bbox: '38.80,65.72,38.92,65.86' },
  navoi: { iso: 'UZ-NW', bbox: '40.06,65.30,40.16,65.44' },
  nukus: { iso: 'UZ-QR', bbox: '42.42,59.54,42.52,59.68' },
  termez: { iso: 'UZ-SU', bbox: '37.18,67.22,37.27,67.36' },
  urgench: { iso: 'UZ-XO', bbox: '41.52,60.58,41.60,60.70' },
};

const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const UA = 'ReyeltorApp/1.0 (city data build script)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CACHE = join(ROOT, '.city-cache');

/** Downloaded answers are kept, so a re-run only fetches what is still missing. */
async function overpass(query, label, cacheKey) {
  const file = cacheKey ? join(CACHE, `${cacheKey}.json`) : null;
  if (file && existsSync(file)) {
    const cached = JSON.parse(readFileSync(file, 'utf8'));
    console.log(`  ${label}: ${cached.length} (saved from an earlier run)`);
    return cached;
  }
  const elements = await overpassFetch(query, label);
  if (file) {
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(file, JSON.stringify(elements));
  }
  return elements;
}

async function overpassFetch(query, label) {
  for (let attempt = 0; attempt < OVERPASS.length * 4; attempt += 1) {
    const server = OVERPASS[attempt % OVERPASS.length];
    try {
      const res = await fetch(server, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(150_000),
      });
      const text = await res.text();
      if (res.ok && text.trimStart().startsWith('{')) {
        const data = JSON.parse(text);
        console.log(`  ${label}: ${data.elements?.length ?? 0} (${new URL(server).host})`);
        return data.elements ?? [];
      }
      console.warn(`  ${label}: ${new URL(server).host} busy (HTTP ${res.status}), trying another server...`);
    } catch (error) {
      console.warn(`  ${label}: ${new URL(server).host} failed (${error.message}), trying another server...`);
    }
    await sleep(Math.min(5000 * (attempt + 1), 45_000));
  }
  throw new Error(`All Overpass servers failed for "${label}". Try again in a few minutes.`);
}

/** Polygons by relation id, from Nominatim (it assembles the rings for us). */
/** City areas that OSM stores as a place way rather than an admin relation (name -> way id). */
const CITY_WAY_OVERRIDES = { urgench: { Urganch: 110132970 } };
/** Districts whose OSM name is spelled differently (Karakalpak); name -> relation id. */
const RELATION_OVERRIDES = {
  samarkand: { Samarqand: 15589846 }, // "Samarqand shahri", level 6, 78 km2 in OpenStreetMap
  nukus: { Nukus: 7284021, "Boʻzatov": 10041797, "Qanliqoʻl": 2094502 },
  termez: { Termiz: 15352026 },
  andijan: { Andijon: 15534510 }, // "Andijon shahri", level 6, 47 km2 (the outline had a 39 km2 older shape)
};

async function nominatimWay(id) {
  const url = `https://nominatim.openstreetmap.org/lookup?osm_ids=W${id}&format=json&polygon_geojson=1&polygon_threshold=0.0001`;
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
  const item = (await res.json()).find((x) => x.osm_type === 'way' && x.geojson);
  await sleep(1500);
  return item?.geojson ?? null;
}

async function nominatimPolygons(ids, threshold = '0.0001') {
  const out = new Map();
  for (let i = 0; i < ids.length; i += 40) {
    const batch = ids.slice(i, i + 40);
    const url = `https://nominatim.openstreetmap.org/lookup?osm_ids=${batch.map((id) => `R${id}`).join(',')}&format=json&polygon_geojson=1&polygon_threshold=${threshold}`;
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
    for (const item of await res.json()) {
      if (item.osm_type === 'relation' && item.geojson) out.set(Number(item.osm_id), item.geojson);
    }
    await sleep(1500); // Nominatim allows about one request per second
  }
  return out;
}

// ---------- names ----------

/** Lowercase, apostrophes and suffixes removed: "Samarqand shahri" -> { base: "samarqand", kind: "city" } */
function parseName(raw) {
  let s = String(raw).toLowerCase().normalize('NFC').replace(/[ʻʼ'‘’`´]/g, '').replace(/\s+/g, ' ').trim();
  let kind = null;
  const rules = [
    [/ (tumani|tuman|district|rayon|район|тумани)$/, 'tuman'],
    [/^(район|тумани) /, 'tuman'],
    [/ (shahri|shahar|city|город|шаҳри|шахри)$/, 'city'],
    [/^(город|г\.) ?/, 'city'],
  ];
  for (const [re, k] of rules) {
    if (re.test(s)) {
      s = s.replace(re, '').trim();
      kind = k;
    }
  }
  // "Past Dargʻom" (OSM) and "Pastdargʻom" (app) are the same district.
  return { base: s.replace(/ /g, ""), kind };
}

function namesOf(tags) {
  return ['name:uz', 'name:uz-Latn', 'name', 'int_name', 'name:en', 'official_name', 'name:ru']
    .map((k) => tags[k])
    .filter(Boolean);
}

/** App name -> what to look for. "Samarqand tumani" wants a tuman, a main city wants a city. */
function wanted(appName, isMainCity) {
  const { base, kind } = parseName(appName);
  return { base, kind: kind ?? (isMainCity ? 'city' : null) };
}

function matches(want, tags) {
  return namesOf(tags).some((n) => {
    const got = parseName(n);
    if (got.base !== want.base) return false;
    if (want.kind && got.kind && want.kind !== got.kind) return false;
    return true;
  });
}

// ---------- geometry (same simplification as Tashkent: scripts/rebuild-all-boundaries.mjs) ----------

function ringArea(ring) {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i += 1) area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return Math.abs(area / 2);
}
function perpDist([x, y], [x1, y1], [x2, y2]) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(x - x1, y - y1);
  const t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy);
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}
function douglasPeucker(ring, tol) {
  if (ring.length <= 2) return ring;
  let max = 0;
  let idx = 0;
  const end = ring.length - 1;
  for (let i = 1; i < end; i += 1) {
    const d = perpDist(ring[i], ring[0], ring[end]);
    if (d > max) {
      max = d;
      idx = i;
    }
  }
  if (max > tol) return [...douglasPeucker(ring.slice(0, idx + 1), tol).slice(0, -1), ...douglasPeucker(ring.slice(idx), tol)];
  return [ring[0], ring[end]];
}
function simplify(ring, maxPoints, tol) {
  const open = ring.filter((p, i) => i === 0 || p[0] !== ring[i - 1][0] || p[1] !== ring[i - 1][1]);
  let out = douglasPeucker(open, tol);
  if (out.length > maxPoints) out = douglasPeucker(open, tol * 2);
  if (out.length > maxPoints) {
    const step = Math.ceil(out.length / maxPoints);
    out = out.filter((_, i) => i % step === 0);
  }
  const first = out[0];
  const last = out[out.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) out.push(first);
  return out.map(([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5]);
}
function largestRing(geojson) {
  const rings = geojson.type === 'Polygon' ? [geojson.coordinates[0]] : geojson.type === 'MultiPolygon' ? geojson.coordinates.map((p) => p[0]) : [];
  return rings.sort((a, b) => ringArea(b) - ringArea(a))[0] ?? null;
}

// ---------- boundaries ----------

async function buildBoundaries(cityId) {
  const { iso } = CITIES[cityId];
  const list = LISTS[cityId];
  console.log(`\n${cityId}: boundaries`);
  const rels = await overpass(
    `[out:json][timeout:120];area["ISO3166-2"="${iso}"]["boundary"="administrative"]->.r;` +
      `rel(area.r)["boundary"="administrative"]["admin_level"~"^(5|6|7)$"];out tags;`,
    'districts',
    `${cityId}-districts`,
  );
  const entries = [
    ...list.city.map((name) => ({ name, tier: 'city', want: wanted(name, true) })),
    ...list.region.map((name) => ({ name, tier: 'region', want: wanted(name, false) })),
  ];
  const chosen = new Map();
  const unmatched = [];
  for (const entry of entries) {
    const forced = RELATION_OVERRIDES[cityId]?.[entry.name];
    if (forced) {
      chosen.set(entry.name, { ...entry, id: forced, osmName: `R${forced} (override)` });
      continue;
    }
    const hits = rels.filter((r) => matches(entry.want, r.tags ?? {}));
    // Prefer the exact kind (city vs tuman), then the lower admin level (bigger unit).
    hits.sort((a, b) => {
      const ka = parseName(namesOf(a.tags)[0] ?? '').kind === entry.want.kind ? 0 : 1;
      const kb = parseName(namesOf(b.tags)[0] ?? '').kind === entry.want.kind ? 0 : 1;
      return ka - kb || Number(a.tags.admin_level) - Number(b.tags.admin_level);
    });
    if (hits[0]) chosen.set(entry.name, { ...entry, id: hits[0].id, osmName: hits[0].tags.name });
    else if (!CITY_WAY_OVERRIDES[cityId]?.[entry.name]) unmatched.push(entry.name);
  }
  const used = new Set([...chosen.values()].map((c) => c.id));
  const extraOsm = rels.filter((r) => !used.has(r.id)).map((r) => `${r.tags.name} (R${r.id}, level ${r.tags.admin_level})`);

  const polygons = await nominatimPolygons([...used]);
  const features = [];
  for (const entry of chosen.values()) {
    const geo = polygons.get(entry.id);
    const ring = geo ? largestRing(geo) : null;
    if (!ring) {
      unmatched.push(`${entry.name} (no polygon for R${entry.id})`);
      continue;
    }
    features.push({
      type: 'Feature',
      properties: { name: entry.name, tier: entry.tier },
      geometry: { type: 'Polygon', coordinates: [simplify(ring, entry.tier === 'city' ? 240 : 300, 0.00008)] },
    });
    // A city may have separate pieces (exclaves) in OpenStreetMap: keep each piece of 0.3 km2 or more,
    // as extra features with the same name, so the outline matches the official city area.
    if (entry.tier === 'city' && geo.type === 'MultiPolygon') {
      for (const poly of geo.coordinates) {
        const outer = poly[0];
        if (outer === ring || polygonKm2({ type: 'Polygon', coordinates: [outer] }) < 0.3) continue;
        features.push({
          type: 'Feature',
          properties: { name: entry.name, tier: entry.tier, part: true },
          geometry: { type: 'Polygon', coordinates: [simplify(outer, 80, 0.00008)] },
        });
      }
    }
    console.log(`  ${entry.name} <- ${entry.osmName} (R${entry.id})`);
  }
  for (const [name, wayId] of Object.entries(CITY_WAY_OVERRIDES[cityId] ?? {})) {
    if (chosen.has(name)) continue;
    const ring = largestRing((await nominatimWay(wayId)) ?? { type: 'None' });
    if (!ring) {
      unmatched.push(`${name} (no polygon for W${wayId})`);
      continue;
    }
    features.push({
      type: 'Feature',
      properties: { name, tier: 'city' },
      geometry: { type: 'Polygon', coordinates: [simplify(ring, 240, 0.00008)] },
    });
    console.log(`  ${name} <- way W${wayId} (override)`);
  }
  // Stable sort: each city's main outline stays before its extra pieces.
  features.sort((a, b) => a.properties.name.localeCompare(b.properties.name) || Number(!!a.properties.part) - Number(!!b.properties.part));
  writeFileSync(join(ROOT, `lib/cities/boundaries/${cityId}.json`), JSON.stringify({ type: 'FeatureCollection', features }));
  console.log(`  wrote ${features.length}/${entries.length} boundaries`);
  return { unmatched, extraOsm };
}

// ---------- places (same queries and format as scripts/build-tashkent-pois.mjs) ----------

function kindOf(tags) {
  const { amenity = '', shop = '', leisure = '', tourism = '' } = tags;
  if (['hospital', 'clinic', 'doctors', 'pharmacy', 'university', 'college', 'kindergarten', 'school', 'marketplace', 'library', 'theatre', 'place_of_worship'].includes(amenity)) return amenity;
  if (['supermarket', 'mall', 'department_store'].includes(shop)) return shop === 'department_store' ? 'mall' : shop;
  if (['park', 'garden', 'sports_centre', 'stadium', 'water_park'].includes(leisure)) return leisure;
  if (['museum', 'attraction', 'zoo', 'theme_park'].includes(tourism)) return tourism;
  return null;
}
function categorize(tags) {
  const { amenity = '', shop = '', leisure = '', tourism = '' } = tags;
  if (['park', 'garden', 'sports_centre', 'stadium', 'water_park'].includes(leisure)) return 'park';
  if (['zoo', 'theme_park'].includes(tourism)) return 'park';
  if (['school', 'kindergarten', 'college', 'university'].includes(amenity)) return 'school';
  if (['hospital', 'clinic', 'doctors', 'pharmacy'].includes(amenity)) return 'health';
  if (amenity === 'marketplace' || ['supermarket', 'mall', 'department_store'].includes(shop)) return 'market';
  if (['museum', 'attraction'].includes(tourism)) return 'culture';
  if (['library', 'theatre', 'place_of_worship'].includes(amenity)) return 'culture';
  return null;
}
function pickName(tags) {
  for (const key of ['name:uz', 'name:en', 'name:ru', 'name', 'name:latin']) {
    const v = tags[key];
    if (v && v.trim().length >= 2) return v.trim();
  }
  return null;
}
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

async function buildPois(cityId) {
  const B = CITIES[cityId].bbox;
  console.log(`\n${cityId}: places`);
  const queries = [
    `nwr["amenity"~"^(school|kindergarten|college|university)$"](${B});`,
    `nwr["amenity"~"^(hospital|clinic|doctors|pharmacy)$"](${B});`,
    `nwr["amenity"~"^(marketplace|library|theatre|place_of_worship)$"](${B});
     nwr["shop"~"^(supermarket|mall|department_store)$"](${B});`,
    `nwr["leisure"~"^(park|garden|sports_centre|stadium|water_park)$"](${B});
     nwr["tourism"~"^(museum|attraction|zoo|theme_park)$"](${B});`,
  ].map((body) => `[out:json][timeout:90];(${body});out center tags;`);
  const elements = [];
  for (const [i, q] of queries.entries()) {
    elements.push(...(await overpass(q, `group ${i + 1}/${queries.length}`, `${cityId}-places-${i + 1}`)));
    await sleep(1500);
  }
  const seen = new Set();
  const pois = [];
  for (const el of elements) {
    const point = el.type === 'node' ? { lat: el.lat, lon: el.lon } : el.center;
    if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon)) continue;
    const tags = el.tags ?? {};
    const category = categorize(tags);
    const name = pickName(tags);
    if (!category || !name) continue;
    const lat = Math.round(point.lat * 1e5) / 1e5;
    const lng = Math.round(point.lon * 1e5) / 1e5;
    const key = `${category}:${name.toLowerCase()}:${Math.round(lat * 1000)}:${Math.round(lng * 1000)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    pois.push({
      id: `osm-${el.type[0]}${el.id}`,
      kind: kindOf(tags),
      name: (tags['name:en'] || tags.name || name).slice(0, 80),
      nameUz: (tags['name:uz'] || tags.name || name).slice(0, 80),
      category,
      lat,
      lng,
    });
  }
  pois.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  const rows = pois.map((p) => `  ['${p.id}', '${esc(p.name)}', '${esc(p.nameUz)}', '${p.category}', '${p.kind ?? ''}', ${p.lat}, ${p.lng}],`);
  writeFileSync(
    join(ROOT, `lib/neighborhood/pois/${cityId}.ts`),
    `import type { AmenityCategory, NeighborhoodPoi } from '@/lib/neighborhood/amenities';

/** OpenStreetMap places in and around the city (generated — run node scripts/build-city-data.mjs ${cityId}). */
type PoiRow = [id: string, name: string, nameUz: string, category: AmenityCategory, kind: string, lat: number, lng: number];

const ROWS: PoiRow[] = [
${rows.join('\n')}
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
`,
  );
  console.log(`  wrote ${pois.length} places`);
}

/** Whole-country outline of Uzbekistan (OSM relation 196240) -> lib/cities/boundaries/uzbekistan.json */
async function buildCountry() {
  const geojson = (await nominatimPolygons([196240], '0')).get(196240);
  if (!geojson) throw new Error('Uzbekistan outline not found in OpenStreetMap');
  const polys = geojson.type === 'Polygon' ? [geojson.coordinates] : geojson.coordinates;
  const coordinates = polys.map((poly) => poly.map((ring) => simplify(ring, 2000, 0.0001)));
  const geometry = { type: 'MultiPolygon', coordinates };
  writeFileSync(join(ROOT, 'lib/cities/boundaries/uzbekistan.json'), JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: 'Uzbekistan' }, geometry }] }));
  console.log(`uzbekistan: outline saved (${polys.length} parts)`);
}

// ---------- survey: what OpenStreetMap has inside each city (read-only, writes .city-cache/survey.json) ----------

function cityBbox(cityId) {
  const geo = JSON.parse(readFileSync(join(ROOT, `lib/cities/boundaries/${cityId}.json`), 'utf8'));
  const outline = geo.features.find((f) => f.properties.tier === 'city');
  const ring = outline ? outline.geometry.coordinates[0] : null;
  if (!ring) return CITIES[cityId].bbox;
  const lngs = ring.map((p) => p[0]);
  const lats = ring.map((p) => p[1]);
  const pad = 0.03; // a little beyond the outline, which may be out of date
  return [Math.min(...lats) - pad, Math.min(...lngs) - pad, Math.max(...lats) + pad, Math.max(...lngs) + pad].map((v) => v.toFixed(4)).join(',');
}

async function surveyCity(cityId) {
  const B = cityBbox(cityId);
  console.log(`\n${cityId}: survey (bbox ${B})`);
  const admin = await overpass(
    `[out:json][timeout:120];relation["boundary"="administrative"]["admin_level"~"^(7|8|9|10|11)$"](${B});out tags;`,
    'admin areas',
    `survey-${cityId}-admin`,
  );
  const places = await overpass(
    `[out:json][timeout:120];nwr["place"~"^(suburb|quarter|neighbourhood|borough|city_block)$"](${B});out tags center;`,
    'named places',
    `survey-${cityId}-places`,
  );
  const residential = await overpass(
    `[out:json][timeout:120];nwr["landuse"="residential"]["name"](${B});out tags center;`,
    'named residential areas',
    `survey-${cityId}-residential`,
  );
  const name = (t) => t['name:uz'] || t.name || t['name:ru'] || '?';
  const byLevel = {};
  for (const e of admin) {
    const level = e.tags?.admin_level ?? '?';
    (byLevel[level] ??= []).push(name(e.tags ?? {}));
  }
  const byPlace = {};
  for (const e of places) (byPlace[e.tags?.place ?? '?'] ??= []).push(name(e.tags ?? {}));
  const summary = {
    bbox: B,
    adminByLevel: Object.fromEntries(Object.entries(byLevel).map(([k, v]) => [k, { count: v.length, sample: v.slice(0, 15) }])),
    placesByType: Object.fromEntries(Object.entries(byPlace).map(([k, v]) => [k, { count: v.length, sample: v.slice(0, 15) }])),
    namedResidential: { count: residential.length, sample: residential.slice(0, 15).map((e) => name(e.tags ?? {})) },
  };
  for (const [level, v] of Object.entries(summary.adminByLevel)) console.log(`  admin level ${level}: ${v.count}`);
  for (const [type, v] of Object.entries(summary.placesByType)) console.log(`  place=${type}: ${v.count}`);
  console.log(`  named residential areas: ${summary.namedResidential.count}`);
  return summary;
}

async function runSurvey(only) {
  const ids = only ? [only] : Object.keys(CITIES);
  const file = join(CACHE, 'survey.json');
  const out = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  for (const id of ids) {
    if (!CITIES[id]) throw new Error(`Unknown city "${id}"`);
    try {
      out[id] = await surveyCity(id);
      mkdirSync(CACHE, { recursive: true });
      writeFileSync(file, JSON.stringify(out, null, 2));
    } catch (error) {
      console.error(`\n${id}: survey stopped (${error.message ?? error}). Run again later; finished cities are kept.`);
    }
  }
  console.log(`\nSurvey saved to .city-cache/survey.json (${Object.keys(out).length} cities).`);
}


// ---------- areas (mahallas / named neighbourhoods) ----------

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Tashkent has no outline file of its own: its district polygons are the city. */
function tashkentRings() {
  const geo = JSON.parse(readFileSync(join(ROOT, 'lib/map/tashkent-districts.geojson'), 'utf8'));
  return geo.features.map((f) => (f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0]));
}
const TASHKENT_BBOX = '41.13,69.08,41.45,69.48';

function cityRings(cityId) {
  if (cityId === 'tashkent') return tashkentRings();
  const geo = JSON.parse(readFileSync(join(ROOT, `lib/cities/boundaries/${cityId}.json`), 'utf8'));
  const rings = [];
  for (const f of geo.features.filter((x) => x.properties.tier === 'city')) {
    const g = f.geometry;
    if (g.type === 'Polygon') rings.push(g.coordinates[0]);
    else if (g.type === 'MultiPolygon') for (const poly of g.coordinates) rings.push(poly[0]);
  }
  return rings;
}

const centerOf = (e) => (e.center ? { lat: e.center.lat, lng: e.center.lon } : e.lat != null ? { lat: e.lat, lng: e.lon } : null);
const areaName = (t) => (t['name:uz'] || t.name || t['name:ru'] || '').trim();
const normName = (n) => n.toLowerCase().normalize('NFC').replace(/[ʻʼ'‘’`´]/g, '').replace(/\b(mahallasi|mahalla|mfy|massivi|massiv|kvartali)\b/g, '').replace(/\s+/g, ' ').trim();

/**
 * Areas of one city. Where OpenStreetMap has official mahalla boundaries (admin level 10, 20 or more
 * inside the city) those are used; otherwise the named neighbourhoods, quarters and residential
 * areas. Nothing is invented: every area is an OpenStreetMap object inside the city outline.
 * Written to lib/cities/areas/<city>.json as name + centre point.
 */
async function buildAreas(cityId) {
  const B = cityId === 'tashkent' ? TASHKENT_BBOX : cityBbox(cityId);
  console.log(`\n${cityId}: areas (bbox ${B})`);
  const rings = cityRings(cityId);
  const inside = (c) => !!c && rings.some((r) => pointInRing(c.lng, c.lat, r));
  const admin = await overpass(
    `[out:json][timeout:120];relation["boundary"="administrative"]["admin_level"="10"](${B});out tags center;`,
    'mahalla relations',
    `areas-${cityId}-admin10`,
  );
  const places = await overpass(
    `[out:json][timeout:120];nwr["place"~"^(suburb|quarter|neighbourhood|borough|city_block)$"]["name"](${B});out tags center;`,
    'named places',
    `survey-${cityId}-places`,
  );
  const residential = await overpass(
    `[out:json][timeout:120];nwr["landuse"="residential"]["name"](${B});out tags center;`,
    'named residential areas',
    `survey-${cityId}-residential`,
  );
  const toAreas = (list, kind) =>
    list
      .map((e) => ({ name: areaName(e.tags ?? {}), kind, c: centerOf(e) }))
      .filter((a) => a.name && inside(a.c));
  const mahallas = toAreas(admin, 'mahalla');
  // Official mahallas where OpenStreetMap has them, plus the kvartals, massivs and named
  // neighbourhoods people actually say ("Chilonzor 9-kvartal", "Qoraqamish"), which are not mahallas.
  const source = mahallas.length >= 20 ? 'mahalla' : 'named';
  const areas = [...mahallas, ...toAreas(places, 'place'), ...toAreas(residential, 'residential')];
  const seen = new Set();
  const out = [];
  for (const a of areas.sort((x, y) => x.name.localeCompare(y.name))) {
    const key = normName(a.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({ name: a.name, kind: a.kind, lat: Number(a.c.lat.toFixed(5)), lng: Number(a.c.lng.toFixed(5)) });
  }
  const dir = join(ROOT, 'lib/cities/areas');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${cityId}.json`), JSON.stringify({ city: cityId, source, areas: out }, null, 1));
  console.log(`  ${cityId}: ${out.length} areas (${source})`);
  return { id: cityId, source, count: out.length };
}

async function runAreas(only) {
  const ids = only ? [only] : ['tashkent', ...Object.keys(CITIES)];
  const summary = [];
  for (const id of ids) {
    if (!CITIES[id] && id !== 'tashkent') throw new Error(`Unknown city "${id}"`);
    try {
      summary.push(await buildAreas(id));
    } catch (error) {
      console.error(`\n${id}: areas stopped (${error.message ?? error}). Run again; finished cities are kept.`);
    }
  }
  console.log('\nAreas written to lib/cities/areas/:');
  for (const r of summary) console.log(`  ${r.id}: ${r.count} (${r.source})`);
}

// ---------- outline check ----------

function polygonKm2(geometry) {
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
  let total = 0;
  for (const poly of polys) {
    poly.forEach((ring, i) => {
      let a = 0;
      for (let k = 0, j = ring.length - 1; k < ring.length; j = k, k += 1) {
        const [x1, y1] = ring[j];
        const [x2, y2] = ring[k];
        const lat = ((y1 + y2) / 2) * (Math.PI / 180);
        a += (x1 * 111.32 * Math.cos(lat)) * (y2 * 110.57) - (x2 * 111.32 * Math.cos(lat)) * (y1 * 110.57);
      }
      total += (i === 0 ? 1 : -1) * Math.abs(a / 2);
    });
  }
  return total;
}

/**
 * Lists the OpenStreetMap city boundaries that could replace an outline that looks too small, with their
 * area in km². Pick the right one and re-run the city build with it as an override:
 *   node scripts/build-city-data.mjs outlines samarkand
 */
async function runOutlines(only) {
  const hints = {
    samarkand: 'Samarqand|Samarkand|Самарканд|Самарқанд',
    nukus: 'Nukus|Нукус|Нүкис',
    bukhara: 'Buxoro|Bukhara|Бухара|Бухоро',
    namangan: 'Namangan|Наманган',
    andijan: 'Andijon|Andijan|Андижан|Андижон',
    fergana: 'Fargʻona|Farg.ona|Fergana|Фергана|Фарғона',
    qarshi: 'Qarshi|Karshi|Карши|Қарши',
    navoi: 'Navoiy|Navoi|Навои|Навоий',
    termez: 'Termiz|Termez|Термез|Термиз',
    urgench: 'Urganch|Urgench|Ургенч|Урганч',
  };
  const ids = only ? [only] : Object.keys(hints);
  for (const id of ids) {
    if (!hints[id]) throw new Error(`No hint for "${id}". Use: ${Object.keys(hints).join(', ')}`);
    try {
    const B = cityBbox(id);
    console.log(`\n${id}: current outline`);
    const geo = JSON.parse(readFileSync(join(ROOT, `lib/cities/boundaries/${id}.json`), 'utf8'));
    for (const f of geo.features.filter((x) => x.properties.tier === 'city')) {
      console.log(`  ${f.properties.name}: ${polygonKm2(f.geometry).toFixed(0)} km2`);
    }
    const rels = await overpass(
      `[out:json][timeout:120];relation["boundary"="administrative"]["admin_level"~"^(4|5|6|7|8)$"]["name"~"${hints[id]}"](${B});out tags;`,
      'candidate boundaries',
      `outlines-${id}`,
    );
    const polygons = await nominatimPolygons(rels.map((r) => r.id), '0.0001');
    console.log('  candidates in OpenStreetMap:');
    for (const r of rels) {
      const g = polygons.get(r.id);
      console.log(`    relation ${r.id}  level ${r.tags.admin_level}  "${r.tags.name}"  ${g ? polygonKm2(g).toFixed(0) + ' km2' : 'no polygon'}`);
    }
    } catch (error) {
      console.error(`  ${id}: stopped (${error.message ?? error}). Finished cities are saved; run again later for the rest.`);
    }
  }
}

async function main() {
  const arg = process.argv[2];
  if (arg === 'survey') {
    await runSurvey(process.argv[3]);
    return;
  }
  if (arg === 'outlines') {
    await runOutlines(process.argv[3]);
    return;
  }
  if (arg === 'areas') {
    await runAreas(process.argv[3]);
    return;
  }
  if (arg === 'uzbekistan') {
    await buildCountry();
    return;
  }
  const ids = arg ? [arg] : Object.keys(CITIES);
  for (const id of ids) {
    if (!CITIES[id]) throw new Error(`Unknown city "${id}". Use one of: ${Object.keys(CITIES).join(', ')}`);
  }
  const report = [];
  const failed = [];
  for (const id of ids) {
    try {
      const { unmatched, extraOsm } = await buildBoundaries(id);
      await buildPois(id);
      report.push({ id, unmatched, extraOsm });
    } catch (error) {
      // Keep going: finished downloads are saved, so re-running only fetches what is missing.
      console.error(`\n${id}: stopped (${error.message ?? error})`);
      failed.push(id);
    }
  }
  console.log('\n==== Check these ====');
  for (const { id, unmatched, extraOsm } of report) {
    console.log(`${id}: ${unmatched.length ? `NOT FOUND in OpenStreetMap: ${unmatched.join(', ')}` : 'all districts found'}`);
    if (extraOsm.length) console.log(`  OSM areas not in the app's list (maybe new or renamed districts): ${extraOsm.join('; ')}`);
  }
  if (failed.length) console.log(`\nNOT finished: ${failed.join(', ')}. Wait a few minutes and run the same command again; finished parts are kept.`);
  console.log('\nDone. Run npm run check, then commit lib/cities/boundaries and lib/neighborhood/pois.');
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
