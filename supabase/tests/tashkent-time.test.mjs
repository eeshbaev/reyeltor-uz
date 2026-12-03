// Tashkent calendar date and weekday (check-in rules). Run via npm run test:logic.
import assert from 'node:assert/strict';
import { tashkentToday, tashkentWeekday } from '../../lib/time/tashkent.ts';

// 22:00 UTC on Wed 2 Dec 2026 is 03:00 on Thu 3 Dec in Tashkent.
const lateUtc = new Date('2026-12-02T22:00:00Z');
assert.equal(tashkentToday(lateUtc), '2026-12-03');
assert.equal(tashkentWeekday(lateUtc), 4); // Thursday

// 19:00 UTC on Tue 1 Dec 2026 is 00:00 on Wed 2 Dec in Tashkent.
const midnightUtc = new Date('2026-12-01T19:00:00Z');
assert.equal(tashkentToday(midnightUtc), '2026-12-02');
assert.equal(tashkentWeekday(midnightUtc), 3); // Wednesday

console.log('tashkent time: 2 checks passed');
