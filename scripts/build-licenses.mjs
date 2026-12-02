#!/usr/bin/env node
/**
 * Builds lib/legal/licenses.json: the open-source packages the app ships (the direct
 * dependencies in package.json) with their version and licence, read from node_modules.
 * Run after changing dependencies:  node scripts/build-licenses.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const out = [];
for (const name of Object.keys(pkg.dependencies ?? {}).sort()) {
  try {
    const meta = JSON.parse(readFileSync(join(ROOT, 'node_modules', name, 'package.json'), 'utf8'));
    const license = typeof meta.license === 'string' ? meta.license : meta.license?.type ?? meta.licenses?.map((l) => l.type).join(' OR ') ?? 'See package';
    out.push({ name, version: meta.version, license });
  } catch {
    out.push({ name, version: String(pkg.dependencies[name]), license: 'See package' });
  }
}
writeFileSync(join(ROOT, 'lib/legal/licenses.json'), `${JSON.stringify(out, null, 1)}\n`);
console.log(`Wrote ${out.length} packages.`);
const counts = {};
for (const p of out) counts[p.license] = (counts[p.license] ?? 0) + 1;
console.log(counts);
