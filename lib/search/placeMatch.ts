/**
 * Spelling-tolerant matching for place names (districts, mahallas, kvartals, metro, landmarks).
 *
 * People type the same place many ways: "Chilonzor 9-kvartal", "chilanzar 9", "Чиланзар-9",
 * "9 kvartal chilonzor", "Yunusobod" / "Юнусабад", "Shayxontohur" / "Шайхантахур".
 * Everything is folded to plain Latin, generic words (mahalla, kvartal, massiv, tuman…) are dropped,
 * and words are compared both as typed and as a consonant "skeleton", so a/o and x/h/kh spellings meet.
 * No imports: the logic tests run this file directly with node.
 */

const CYRILLIC: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k',
  л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'c',
  ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g',
  ҳ: 'h', ә: 'a', ө: 'o', ү: 'u', ң: 'n', і: 'i', ı: 'i',
};

/** Words that describe the kind of place, not its name. */
const GENERIC = new Set([
  'mahalla', 'mahallasi', 'maxalla', 'maxallasi', 'mahallya', 'mahalya', 'mfy', 'mfi', 'ssg',
  'massiv', 'massivi', 'masiv', 'kvartal', 'kvartali', 'kv', 'mavze', 'mavzesi', 'mavzei',
  'mikrorayon', 'mkr', 'daha', 'dahasi', 'daxa', 'daxasi', 'tjm', 'mikr', 'kishi', 'rayon', 'rayoni', 'raion', 'tuman', 'tumani', 'district',
  'kochasi', 'kocha', 'kuchasi', 'kucha', 'ulitsa', 'ul', 'street', 'st', 'prospekt', 'prospekti',
  'shoh', 'shohkochasi', 'tor', 'berk', 'proezd', 'pereulok', 'per', 'tupik',
  'gorod', 'metro', 'bekat', 'bekati', 'stansiya', 'station', 'turar', 'joy', 'majmuasi',
  'jk', 'zhk', 'dom', 'uy', 'orientir', 'moljal', 'oldida', 'yonida',
  'ryadom', 'okolo', 'near', 'the', 'of', 'va', 'i',
]);

/** Plain lowercase Latin, no apostrophes, punctuation turned into spaces. */
export function foldText(value: string): string {
  let out = '';
  for (const ch of value.toLowerCase().normalize('NFC')) {
    const t = CYRILLIC[ch];
    out += t === undefined ? ch : t;
  }
  return out
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[ʻʼ'‘’`´]/g, '')
    .replace(/№/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/([a-z])(\d)/g, '$1 $2')
    .trim();
}

/** "9-shi", "9chi", "9-y", "9inchi" → "9"; a lone letter after a number stays ("25 a"). */
const ORDINAL_SUFFIX = /^(shi|chi|nchi|inchi|ynchi|unchi|y|iy|yy|oy|ya|i|e|go|ogo|ji)$/;

export function placeTokens(value: string): string[] {
  const words = foldText(value).split(' ').filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    if (GENERIC.has(w)) continue;
    if (ORDINAL_SUFFIX.test(w) && i > 0 && /^\d+$/.test(words[i - 1])) continue;
    out.push(w);
  }
  return out;
}

/** Consonant skeleton: a/o/u/e/i vowels dropped, x/kh/h → h, q → k, c/ts → s, doubles collapsed. */
export function skeleton(word: string): string {
  if (/^\d+$/.test(word)) return word;
  return word
    .replace(/kh/g, 'h')
    .replace(/x/g, 'h')
    .replace(/q/g, 'k')
    .replace(/ts/g, 's')
    .replace(/c/g, 's')
    .replace(/dj|zh/g, 'j')
    .replace(/w/g, 'v')
    .replace(/[aeiou]/g, '')
    .replace(/(.)\1+/g, '$1');
}

export interface PreparedName {
  tokens: string[];
  skeletons: string[];
  joined: string;
}

export function prepareName(...names: string[]): PreparedName {
  const tokens = [...new Set(names.flatMap((n) => placeTokens(n)))];
  return { tokens, skeletons: tokens.map(skeleton), joined: tokens.join(' ') };
}

/**
 * How well a typed query matches a place: 0 = no match. Every typed word must match some word of
 * the name (exactly, as a prefix, inside it, or by skeleton); numbers must match exactly.
 */
export function matchScore(query: PreparedName, name: PreparedName): number {
  if (query.tokens.length === 0 || name.tokens.length === 0) return 0;
  let total = 0;
  for (let qi = 0; qi < query.tokens.length; qi += 1) {
    const q = query.tokens[qi];
    const qs = query.skeletons[qi];
    const isNumber = /^\d+$/.test(q);
    let best = 0;
    for (let ni = 0; ni < name.tokens.length; ni += 1) {
      const n = name.tokens[ni];
      let s = 0;
      if (n === q) s = 4;
      else if (isNumber || q.length === 1) s = 0;
      else if (n.startsWith(q)) s = 3;
      else if (q.length >= 3 && n.includes(q)) s = 2;
      else if (qs.length >= 3 && name.skeletons[ni].startsWith(qs)) s = 1.5;
      else if (q.length >= 2 && qs.length >= 1 && q.length <= 3 && name.skeletons[ni].startsWith(qs) && n[0] === q[0]) s = 1;
      if (s > best) best = s;
    }
    if (best === 0) return 0;
    total += best;
  }
  // Prefer names that are mostly made of what was typed ("Chilonzor" over "Chilonzor bozori").
  const coverage = query.tokens.length / name.tokens.length;
  return total + coverage;
}
