import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nearestArea } from '../../lib/cities/areaMatch.ts';

const data = JSON.parse(readFileSync(new URL('../../lib/cities/areas.json', import.meta.url), 'utf8'));
assert.ok(Object.keys(data).length >= 9, 'areas for the regional cities');
const { source, areas } = data.namangan;
const first = areas[0];
assert.equal(nearestArea(areas, source, first.lat, first.lng), first.name, 'a pin on an area centre belongs to it');
assert.equal(nearestArea(areas, source, first.lat + 0.5, first.lng), null, 'far from every centre: no area');
console.log('areas: 2 checks passed');
