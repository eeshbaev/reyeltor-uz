// Validates lib/demo/generated.ts by transpiling it (and its imports) to CommonJS.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const ts = require(path.join(ROOT, 'node_modules/typescript'));
const OUT = path.join(require('os').tmpdir(), 'reyeltor-demotest');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const files = {
  'generated.ts': 'lib/demo/generated.ts',
  'photos.ts': 'lib/demo/photos.ts',
  'defaultMarketData.ts': 'lib/market/defaultMarketData.ts',
  'config.ts': 'lib/demo/config.ts',
  'assignPhotos.ts': 'lib/demo/assignPhotos.ts',
  'photoCatalog.ts': 'lib/demo/photoCatalog.ts',
};
for (const [name, rel] of Object.entries(files)) {
  let src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  src = src
    .replace("'@/lib/map/tashkent-districts.json'", "'./districts.json'")
    .replace("'@/lib/cities/cityDistricts.json'", "'./cityDistricts.json'")
    .replace(/'@\/lib\/cities\/boundaries\/(\w+)\.json'/g, "'./boundaries-$1.json'")
    .replace("'@/lib/market/defaultMarketData'", "'./defaultMarketData'")
    .replace(/'@\/lib\/tools\/renovationRates'/, "'./none'");
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true, resolveJsonModule: true } });
  fs.writeFileSync(path.join(OUT, name.replace('.ts', '.js')), out.outputText);
}
fs.copyFileSync(path.join(ROOT, 'lib/map/tashkent-districts.json'), path.join(OUT, 'districts.json'));
fs.copyFileSync(path.join(ROOT, 'lib/cities/cityDistricts.json'), path.join(OUT, 'cityDistricts.json'));
for (const city of ['samarkand', 'bukhara', 'namangan', 'andijan', 'fergana', 'qarshi', 'navoi', 'nukus', 'termez', 'urgench']) {
  const file = path.join(ROOT, `lib/cities/boundaries/${city}.json`);
  if (fs.existsSync(file)) fs.copyFileSync(file, path.join(OUT, `boundaries-${city}.json`));
}

const { generateDemoListings, DEMO_DISTRICT_VOLUMES, OTHER_CITY_DEMOS } = require(path.join(OUT, 'generated.js'));
const { selectDemoListings } = require(path.join(OUT, 'config.js'));
const districts = JSON.parse(fs.readFileSync(path.join(OUT, 'districts.json'), 'utf8')).features;

let fail = 0;
const ok = (c, m) => { console.log(c ? '  PASS' : '  FAIL', m); if (!c) fail++; };
function inside(lng, lat, ring) {
  let r = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]; const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) r = !r;
  }
  return r;
}

const t0 = Date.now();
const all = generateDemoListings();
const ms = Date.now() - t0;
const otherDistricts = new Set(OTHER_CITY_DEMOS.map((p) => p.district));
// Tashkent checks below use only Tashkent demos; the other cities are checked separately.
const a = all.filter((l) => !otherDistricts.has(l.district));
const b = generateDemoListings().filter((l) => !otherDistricts.has(l.district));
const others = all.filter((l) => otherDistricts.has(l.district));
ok(a.length === 841, `841 Tashkent listings (800 + 41 in Yangi Toshkent) (got ${a.length})`);
const otherTotal = OTHER_CITY_DEMOS.reduce((sum, p) => sum + p.count, 0);
ok(others.length === otherTotal, `${otherTotal} demo listings in the other cities (got ${others.length})`);
ok(new Set(all.map((l) => l.id)).size === all.length, 'ids unique across all cities');
ok(others.every((l) => l.id.startsWith('l00000') && l.description.includes('shahrida')), 'other-city demos: demo ids, described as "in the city"');
const km = (lat1, lng1, lat2, lng2) => Math.hypot((lat1 - lat2) * 111, (lng1 - lng2) * 111 * Math.cos((lat1 * Math.PI) / 180));
// Once a city's outline exists, its demos lie inside the outline; until then, inside the city radius.
ok(OTHER_CITY_DEMOS.every((p) => {
  const file = path.join(ROOT, `lib/cities/boundaries/${p.city}.json`);
  const feature = (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).features ?? [] : []).find((f) => f.properties.name === p.district);
  return others.filter((l) => l.district === p.district).every((l) => (feature
    ? inside(l.lng, l.lat, feature.geometry.coordinates[0])
    : km(l.lat, l.lng, p.center[1], p.center[0]) <= p.radiusKm + 0.01));
}), 'other-city demos lie inside their city outline (or within the city radius while the outline is missing)');
ok(JSON.stringify(a.map((l) => [l.id, l.lat, l.lng, l.price])) === JSON.stringify(b.map((l) => [l.id, l.lat, l.lng, l.price])), 'deterministic across runs');
ok(new Set(a.map((l) => l.id)).size === a.length, 'unique ids');
ok(a.every((l) => l.id.startsWith('l00000')), 'all ids recognised by isDemoId (l00000 prefix)');
for (const [d, n] of Object.entries(DEMO_DISTRICT_VOLUMES)) {
  const c = a.filter((l) => l.district === d).length;
  if (c !== n) ok(false, `${d}: expected ${n}, got ${c}`);
}
ok(true, 'district volumes match plan (100×5 centre districts, 300 elsewhere)');
const outside = a.filter((l) => { const f = districts.find((x) => x.properties.name === l.district); return !inside(l.lng, l.lat, f.geometry.coordinates[0]); });
ok(outside.length === 0, `every point lies inside its district polygon (${outside.length} outside)`);
ok(a.every((l) => l.price > 0 && l.area_m2 > 0 && Number.isFinite(l.lat)), 'positive prices and areas');
ok(a.every((l) => (l.listing_photos ?? []).length >= 1), 'every listing has at least one photo');
const res = a.filter((l) => l.category === 'residential'); const com = a.filter((l) => l.category === 'commercial');
ok(res.length > 450 && com.length > 150, `mix: ${res.length} residential, ${com.length} commercial`);
const types = (arr) => arr.reduce((m, l) => ((m[l.type] = (m[l.type] || 0) + 1), m), {});
console.log('   residential', types(res), ' commercial', types(com));
ok(res.every((l) => ['rent', 'buy'].includes(l.type)) && com.every((l) => ['lease', 'buy'].includes(l.type)), 'transaction types valid per category');
const usd = (l) => l.price / 12017;
const rents = res.filter((l) => l.type === 'rent' && l.property_type === 'apartment').map(usd).sort((x, y) => x - y);
const sales = res.filter((l) => l.type === 'buy' && l.property_type === 'apartment').map((l) => usd(l) / l.area_m2).sort((x, y) => x - y);
console.log(`   apartment rent USD/mo: median ${Math.round(rents[rents.length >> 1])}, range ${Math.round(rents[0])}–${Math.round(rents[rents.length - 1])}`);
console.log(`   apartment sale USD/m²: median ${Math.round(sales[sales.length >> 1])}, range ${Math.round(sales[0])}–${Math.round(sales[sales.length - 1])}`);
ok(a.every((l) => !l.users), 'no contact data embedded by generator (agent summary added later, contacts blank)');
ok(a.every((l) => new Date(l.posted_at) <= new Date()), 'no future posting dates');
console.log(`   generation time: ${ms} ms`);
// Your example: 300 real listings concentrated in a few districts.
const realMix = [...Array(180).fill('Yunusobod'), ...Array(70).fill('Mirobod'), ...Array(30).fill('Chilanzar'), ...Array(20).fill('Sergeli')].map((district) => ({ district }));
const kept = selectDemoListings(realMix, a, 'auto');
const kept5 = selectDemoListings(realMix, a, 'auto', undefined, 5);
const keptBy = (d) => kept.filter((l) => l.district === d).length;
const keptBy5 = (d) => kept5.filter((l) => l.district === d).length;
ok(keptBy('Yunusobod') === 0 && keptBy('Mirobod') === 0 && keptBy('Chilanzar') === 0 && keptBy('Sergeli') === 0, 'auto: districts with >= 15 real listings show no demos');
ok(kept.length === 10, `auto: ${kept.length} demos citywide even with 300 real listings overall`);
ok(keptBy5('Bektemir') === 5 && keptBy5('Shaykhontohur') === 5, 'auto with a 5-per-district target: thin districts are topped up to 5');
const empty = selectDemoListings([], a, 'auto');
ok(empty.length === 10, `auto with no real listings: ${empty.length} demos citywide (target 10)`);
const kindsOf = (arr) => arr.reduce((m, l) => ((m[l.category + '/' + l.property_type] = (m[l.category + '/' + l.property_type] || 0) + 1), m), {});
console.log('   10-demo mix', kindsOf(empty), types(empty));
ok(new Set(empty.map((l) => l.district)).size >= 8, `10 demos spread over ${new Set(empty.map((l) => l.district)).size} districts`);
ok(empty.some((l) => l.category === 'commercial') && empty.some((l) => l.category === 'residential'), '10 demos include residential and commercial');
ok(new Set(empty.map((l) => l.property_type)).size >= 5, 'every main property type is represented');
ok(empty.some((l) => l.type === 'buy') && empty.some((l) => l.type !== 'buy'), 'both rent and sale represented');
const bekKinds = new Set(kept5.filter((l) => l.district === 'Bektemir').map((l) => l.property_type));
ok(bekKinds.size >= 3, 'auto: each district shows different property types');
ok(selectDemoListings(realMix, a, 'on').length === 841 && selectDemoListings([], a, 'off').length === 0, 'modes on/off');
ok(selectDemoListings([...Array(3).fill({ district: 'Bektemir' })], a, 'auto', undefined, 5).filter((l) => l.district === 'Bektemir').length === 2, 'auto: 3 real listings + 2 demos = 5');
ok(selectDemoListings([...Array(5).fill({ district: 'Bektemir' })], a, 'auto', undefined, 5).filter((l) => l.district === 'Bektemir').length === 0, 'auto: no demos once real listings reach the target');
// Unique photos for every demo that can be shown in normal use
const { assignUniqueDemoPhotos } = require(path.join(OUT, 'assignPhotos.js'));
const shown = selectDemoListings([], a, 'auto');
const photoMap = assignUniqueDemoPhotos(shown);
const allUrls = [...photoMap.values()].flat().map((p) => p.storage_path);
ok(shown.every((l) => (photoMap.get(l.id) ?? []).length >= 2), `every shown demo has at least 2 own photos (${allUrls.length} photos in total)`);
ok(new Set(allUrls).size === allUrls.length, 'no photo is used twice');
ok(allUrls.every((u) => u.startsWith('https://images.pexels.com/photos/')), 'all photos are Pexels CDN URLs');
// All cities together (what the app actually shows with no real listings anywhere).
const shownAll = selectDemoListings([], all, 'auto');
const perCity = OTHER_CITY_DEMOS.map((p) => `${p.city} ${shownAll.filter((l) => l.district === p.district).length}`);
const cityMixOk = OTHER_CITY_DEMOS.every((p) => {
  const cityKinds = new Set(shownAll.filter((l) => l.district === p.district).map((l) => l.category));
  return cityKinds.has('residential') && cityKinds.has('commercial');
});
ok(cityMixOk, 'each new city shows residential and commercial demos (the map opens on residential)');
ok(shownAll.length === 10 + 5 * 10, `auto, no real listings anywhere: 10 Tashkent + ${perCity.join(', ')}`);
ok(selectDemoListings([...Array(15).fill({ district: 'Samarqand' })], all, 'auto').filter((l) => l.district === 'Samarqand').length === 0
  && selectDemoListings([...Array(15).fill({ district: 'Samarqand' })], all, 'auto').length === 10 + 5 * 9,
  'a city with real supply drops its demos without touching other cities');
// As lib/demo/index.ts does it: photos are unique within each city (one city is on screen at a time).
const tashkentShown = shownAll.filter((l) => !otherDistricts.has(l.district));
const groups = [tashkentShown, ...OTHER_CITY_DEMOS.map((p) => shownAll.filter((l) => l.district === p.district))];
let missing = 0;
let repeated = 0;
for (const group of groups) {
  const map = assignUniqueDemoPhotos(group);
  const urls = [...map.values()].flat().map((p) => p.storage_path);
  missing += group.filter((l) => (map.get(l.id) ?? []).length < 2).length;
  repeated += urls.length - new Set(urls).size;
}
ok(missing === 0, `every shown demo in every city has at least 2 own photos (${missing} short)`);
ok(repeated === 0, 'no photo is used twice within a city');
const sampleDesc = a.slice(0, 3).map((l) => l.description);
console.log('   sample descriptions:\n   - ' + sampleDesc.join('\n   - '));
process.exit(fail ? 1 : 0);
