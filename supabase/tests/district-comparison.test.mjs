// District price-per-m² comparison rules. Run via npm run test:logic.
import assert from 'node:assert/strict';
import { computeDistrictComparison, MIN_COMPARABLES } from '../../lib/market/districtComparison.ts';

const base = { district: 'Chilonzor', type: 'buy', category: 'residential' };
const listing = { id: 'me', price: 80_000_000, area_m2: 100, ...base }; // 800k per m²
const comps = (n, perM2 = 1_000_000) =>
  Array.from({ length: n }, (_, i) => ({ id: `c${i}`, price: perM2 * 50, area_m2: 50, ...base }));

assert.equal(MIN_COMPARABLES, 5);
assert.equal(computeDistrictComparison(listing, comps(4)), null, 'fewer than 5 comparables: no comparison');

const ok = computeDistrictComparison(listing, comps(5));
assert.ok(ok);
assert.equal(ok.count, 5);
assert.equal(ok.medianPerM2, 1_000_000);
assert.equal(ok.diffPercent, -20);

// The listing itself never counts towards its own median.
assert.equal(computeDistrictComparison(listing, [...comps(4), { ...listing }]), null);

// Rent is not compared with sale, and other districts are ignored.
const mixed = [...comps(4), { id: 'r', price: 5_000_000, area_m2: 50, ...base, type: 'rent' }, { id: 'o', price: 50_000_000, area_m2: 50, ...base, district: 'Yunusobod' }];
assert.equal(computeDistrictComparison(listing, mixed), null);

// No area: no comparison.
assert.equal(computeDistrictComparison({ ...listing, area_m2: 0 }, comps(10)), null);

console.log('district comparison: 6 checks passed');

// City fallback: a thin district falls back to the city median and says so.
import { computeComparisonWithFallback } from '../../lib/market/districtComparison.ts';
const inCity = (n, district) =>
  Array.from({ length: n }, (_, i) => ({ id: `${district}${i}`, price: 50_000_000, area_m2: 50, type: 'buy', category: 'residential', district, city: 'samarkand' }));
const mine = { id: 'me', price: 80_000_000, area_m2: 100, type: 'buy', category: 'residential', district: 'Registon', city: 'samarkand' };
const thin = computeComparisonWithFallback(mine, [...inCity(2, 'Registon'), ...inCity(4, 'Siyob')]);
assert.equal(thin?.scope, 'city');
assert.equal(thin?.count, 6);
const dense = computeComparisonWithFallback(mine, [...inCity(5, 'Registon'), ...inCity(4, 'Siyob')]);
assert.equal(dense?.scope, 'district');
assert.equal(computeComparisonWithFallback(mine, inCity(3, 'Siyob')), null);
console.log('district fallback: 3 checks passed');

// Area first: a mahalla with enough listings is compared with itself.
const withArea = (n, area, district) =>
  Array.from({ length: n }, (_, i) => ({ id: `${area}${i}`, price: 40_000_000, area_m2: 50, type: 'buy', category: 'residential', district, city: 'samarkand', area }));
const mineA = { ...mine, area: 'Bogʻi Mirzo' };
const byArea = computeComparisonWithFallback(mineA, [...withArea(5, 'Bogʻi Mirzo', 'Registon'), ...inCity(5, 'Registon')]);
assert.equal(byArea?.scope, 'area');
assert.equal(computeComparisonWithFallback(mineA, [...withArea(2, 'Bogʻi Mirzo', 'Registon'), ...inCity(5, 'Registon')])?.scope, 'district');
console.log('area median: 2 checks passed');
