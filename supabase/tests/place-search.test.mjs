// Spelling-tolerant place matching (lib/search/placeMatch.ts).
import assert from 'node:assert/strict';
import { matchScore, prepareName as P } from '../../lib/search/placeMatch.ts';

const hit = (q, name) => matchScore(P(q), P(name)) > 0;
const cases = [
  ['Чиланзар-9', 'Chilonzor 9-kvartal', true],
  ['chilanzar 9 kv', 'Chilonzor 9-kvartal', true],
  ['9 kvartal chilonzor', 'Chilonzor 9-kvartal', true],
  ['chilonzor 19', 'Chilonzor 9-kvartal', false],
  ['Юнусабад', 'Yunusobod', true],
  ['Шайхантахур', 'Shayxontohur', true],
  ['mirzo ulugbek', 'Mirzo Ulugʻbek', true],
  ['каракамыш', 'Qoraqamish', true],
  ['24 mavze', '24-mavze', true],
  ['5 kichik', '5-kichik nohiya', true],
  ['bobur mahallasi', 'Bobur', true],
  ['olmazor', 'Yunusobod', false],
];
let n = 0;
for (const [q, name, expected] of cases) {
  assert.equal(hit(q, name), expected, `${q} → ${name}`);
  n += 1;
}
// The closer name ranks first.
assert.ok(matchScore(P('chilonzor'), P('Chilonzor')) > matchScore(P('chilonzor'), P('Chilonzor bozori')));
console.log(`place search: ${n + 1} checks passed`);
