// Merges lib/cities/areas/<city>.json (raw OpenStreetMap names) into lib/cities/areas.json:
// one clean Latin Uzbek name per area, no "mahallasi"/quotes/№, no duplicates.
//   node scripts/build-areas-index.mjs
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'lib/cities/areas');

const CYR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: 'ʼ', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'oʻ', қ: 'q', ғ: 'gʻ', ҳ: 'h', ә: 'a', ө: 'oʻ', ү: 'u', ғ: 'gʻ', ң: 'ng', ı: 'i' };
const translit = (s) =>
  [...s].map((ch) => {
    const low = ch.toLowerCase();
    const t = CYR[low];
    if (t === undefined) return ch;
    return ch === low ? t : t.charAt(0).toUpperCase() + t.slice(1);
  }).join('');

/** "24-shi kishi rayon" / "9-kvartal" / "Sergeli-8 mavzesi": a bare number keeps a readable kind word. */
function kindWord(raw) {
  const r = String(raw).toLowerCase();
  if (/kvartal|квартал/.test(r)) return 'kvartal';
  if (/massiv|массив/.test(r)) return 'massiv';
  return 'mavze';
}

function clean(raw) {
  const named = cleanName(raw);
  const bare = named.match(/^(\d+)\s*(?:-?\s*(?:shi|chi|nchi|inchi|y|iy))?\s*([A-Za-zА-Яа-я])?$/);
  if (bare) return `${bare[1]}${bare[2] ? `-${bare[2].toUpperCase()}` : ''}-${kindWord(raw)}`;
  return named;
}

function cleanName(raw) {
  let s = translit(String(raw)).normalize('NFC');
  s = s.replace(/["'“”«»‘’`´]{2,}/g, '').replace(/^["'“”«»]+|["'“”«»]+$/g, '').replace(/["“”«»]/g, '');
  s = s.replace(/([oOgG])[ʻʼ‘’`´']/g, '$1ʻ').replace(/[ʻʼ‘’`´']/g, 'ʼ');
  s = s.replace(/№\s*\d+/g, '').replace(/\b(mahallasi|mahalla|maxalla|maxallasi|mfy|massivi|massiv|kvartali|kvartal|mavzesi|mavze|dahasi|daxasi|rayon|rayoni|kishi rayon|kishi rayonı)\b/gi, '').replace(/\bkishi\s*$/i, '');
  s = s.replace(/\s*-\s*-+\s*/g, '-').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').replace(/^[\s\-–,.]+|[\s\-–,.]+$/g, '').trim();
  return s;
}
const key = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

const out = {};
const report = [];
for (const file of readdirSync(DIR).filter((f) => f.endsWith('.json')).sort()) {
  const j = JSON.parse(readFileSync(join(DIR, file), 'utf8'));
  const seen = new Map();
  for (const a of j.areas) {
    const name = clean(a.name);
    if (name.length < 3) continue;
    // Residential landuse names that are really buildings or institutions, not neighbourhoods.
    if (/bolnits|rodil|poliklin|shifoxona|klinik|maktab|school|bogʼchasi|bog'chasi|detsk|sad\b|zavod|fabrik|ooo|mchj|kafe|magazin|bozori|masjid|hokimiyat|universitet|institut|kollej|litsey|obshchezhit|yotoqxona|garaj|garazh|baza\b|sklad|ombor|voinsk|harbiy/i.test(name)) continue;
    const k = key(name);
    if (seen.has(k)) continue;
    seen.set(k, { name, lat: a.lat, lng: a.lng, kind: a.kind });
  }
  out[j.city] = { source: j.source, areas: [...seen.values()].sort((x, y) => x.name.localeCompare(y.name)) };
  report.push(`${j.city}: ${j.areas.length} raw -> ${out[j.city].areas.length}`);
}
writeFileSync(join(ROOT, 'lib/cities/areas.json'), JSON.stringify(out));
console.log(report.join('\n'));
