// Number parsing for tool and listing inputs. Run via npm run test:logic.
import assert from 'node:assert/strict';
import { parseAmountInput, parseDecimalInput } from '../../lib/tools/parseNumeric.ts';

const cases = [
  ['decimal dot', () => assert.equal(parseDecimalInput('12.5'), 12.5)],
  ['decimal comma', () => assert.equal(parseDecimalInput('12,5'), 12.5)],
  ['typed trailing dot keeps value', () => assert.equal(parseDecimalInput('12.'), 12)],
  ['typed trailing comma keeps value', () => assert.equal(parseDecimalInput('12,'), 12)],
  ['two dots keep first', () => assert.equal(parseDecimalInput('1.2.3'), 1.23)],
  ['spaces ignored', () => assert.equal(parseDecimalInput('12 5'), 125)],
  ['empty is zero', () => assert.equal(parseDecimalInput(''), 0)],
  ['amount with dots', () => assert.equal(parseAmountInput('1.500.000'), 1500000)],
  ['amount with commas', () => assert.equal(parseAmountInput('1,500,000'), 1500000)],
  ['amount with spaces', () => assert.equal(parseAmountInput('1 500 000'), 1500000)],
  ['amount empty', () => assert.equal(parseAmountInput(''), 0)],
  ['amount above int32', () => assert.equal(parseAmountInput('2650000000'), 2650000000)],
];

let failed = 0;
for (const [name, fn] of cases) {
  try {
    fn();
    console.log(`  PASS ${name}`);
  } catch (error) {
    failed++;
    console.log(`  FAIL ${name}: ${error.message}`);
  }
}
if (failed) process.exit(1);
console.log(`number input: ${cases.length} passed`);
