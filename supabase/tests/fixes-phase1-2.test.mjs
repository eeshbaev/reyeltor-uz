import assert from 'node:assert/strict';
import { rateStatus } from '../../lib/tools/rateRange.ts';
import { listingPriceUzs } from '../../lib/listingPrice.ts';

assert.equal(rateStatus(0), 'missing');
assert.equal(rateStatus(17.5), 'ok');
assert.equal(rateStatus(250), 'range');
assert.equal(rateStatus(0.05), 'range');

// A dollar listing's price of record is the dollar amount, converted at today's rate.
const usd = { price: 1_201_700_000, price_currency: 'USD', price_original: 100_000 };
assert.equal(listingPriceUzs(usd, 12_600), 1_260_000_000);
assert.equal(listingPriceUzs({ price: 5_000_000, price_currency: 'UZS', price_original: 5_000_000 }, 12_600), 5_000_000);
assert.equal(listingPriceUzs({ price: 5_000_000 }, 12_600), 5_000_000);
console.log('fix plan phase 1-2: checks passed');
