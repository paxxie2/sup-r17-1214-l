import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundCents } from '../src/math.mjs';

// Exact, implementation-independent reference: ties round away from zero and a
// zero result is always positive zero. Computed with BigInt so that values near
// Number.MAX_SAFE_INTEGER stay exact.
const referenceRoundCents = (cents) => {
  const magnitude = BigInt(Math.abs(cents));
  const units = Number((magnitude + 50n) / 100n);
  if (units === 0) return 0;
  return cents < 0 ? -units : units;
};

test('roundCents rounds signed cents to whole units, ties away from zero', () => {
  assert.equal(roundCents(150), 2);
  assert.equal(roundCents(123), 1);
  assert.equal(roundCents(-150), -2);
  assert.equal(roundCents(0), 0);
});

test('roundCents returns positive zero for zero results', () => {
  for (const cents of [0, -1, 1, -49, 49]) {
    const result = roundCents(cents);
    assert.ok(Object.is(result, 0), `expected +0 for ${cents}, got ${result}`);
  }
});

test('roundCents stays exact near the safe-integer boundary', () => {
  for (const sign of [1, -1]) {
    for (let i = 0; i <= 200; i += 20) {
      const cents = sign * (Number.MAX_SAFE_INTEGER - i);
      const expected = referenceRoundCents(cents);
      assert.equal(roundCents(cents), expected, `incorrect rounding for ${cents} cents`);
      assert.equal(typeof roundCents(cents), 'number', `result for ${cents} must be a Number`);
    }
  }
});
