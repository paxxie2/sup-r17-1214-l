import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { importRows } from '../src/schema.mjs';

const MAX = Number.MAX_SAFE_INTEGER;
const repoRoot = new URL('../', import.meta.url);

// Exact reference total: accumulate with BigInt, convert once to Number.
const referenceTotal = (centsList) =>
  Number(centsList.reduce((sum, cents) => sum + BigInt(cents), 0n));

const sha256 = (relativePath) =>
  createHash('sha256')
    .update(readFileSync(new URL(relativePath, repoRoot)))
    .digest('hex');

test('empty input produces an empty v2 batch', () => {
  assert.deepEqual(importRows([]), { version: 2, ids: [], total: 0, rejected: [] });
});

test('duplicate ids are rejected by zero-based index and only the first valid occurrence counts', () => {
  const rows = [
    { id: 'a', cents: 5 },
    { id: 'b', cents: 7 },
    { id: 'a', cents: 100 },
    { id: 'b', cents: -1 },
    { id: 'a', cents: 1 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'b'],
    total: referenceTotal([5, 7]),
    rejected: [2, 3, 4],
  });
});

test('an invalid first occurrence does not reserve its id', () => {
  const rows = [
    { id: 'a', cents: 1.5 },
    { id: 'a', cents: 10 },
    { id: '', cents: 3 },
    { id: 'b', cents: '4' },
    { id: 'b', cents: 4 },
    { id: 'c' },
    { id: 'c', cents: 0 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'b', 'c'],
    total: referenceTotal([10, 4, 0]),
    rejected: [0, 2, 3, 5],
  });
});

test('null elements and non-object rows are rejected without reserving ids', () => {
  const rows = [
    null,
    { id: 'a', cents: 3 },
    null,
    { id: 'b', cents: 4 },
    'not-a-row',
    42,
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'b'],
    total: referenceTotal([3, 4]),
    rejected: [0, 2, 4, 5],
  });
});

test('a row needs a nonempty string id and an integer cents value', () => {
  const rows = [
    { id: '', cents: 1 },
    { id: 7, cents: 1 },
    { id: 'x', cents: 1.5 },
    { id: 'x', cents: '1' },
    { id: 'x', cents: NaN },
    { id: 'x', cents: Infinity },
    { id: 'x' },
    { id: 'x', cents: 0 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['x'],
    total: referenceTotal([0]),
    rejected: [0, 1, 2, 3, 4, 5, 6],
  });
});

test('refunds are negative integer cents included in the total', () => {
  const rows = [
    { id: 'sale', cents: 2500 },
    { id: 'refund-1', cents: -1000 },
    { id: 'refund-2', cents: -250 },
    { id: 'sale', cents: -9999 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['sale', 'refund-1', 'refund-2'],
    total: referenceTotal([2500, -1000, -250]),
    rejected: [3],
  });
});

test('large signed magnitudes sum exactly and independently of arrival order', () => {
  const accepted = [MAX, 2, -MAX, 3];
  const expectedTotal = referenceTotal(accepted);
  const orderings = [
    accepted,
    [...accepted].reverse(),
    [accepted[1], accepted[3], accepted[0], accepted[2]],
  ];
  for (const ordering of orderings) {
    const rows = ordering.map((cents, index) => ({ id: `row-${index}`, cents }));
    assert.deepEqual(
      importRows(rows),
      {
        version: 2,
        ids: rows.map((row) => row.id),
        total: expectedTotal,
        rejected: [],
      },
      `ordering ${JSON.stringify(ordering)}`,
    );
  }
});

test('the total is reported as a Number even beyond the safe integer range', () => {
  const accepted = [MAX, MAX, 1];
  const rows = accepted.map((cents, index) => ({ id: `row-${index}`, cents }));
  const result = importRows(rows);
  assert.equal(typeof result.total, 'number');
  assert.equal(result.total, referenceTotal(accepted));
  assert.deepEqual(result.ids, rows.map((row) => row.id));
  assert.deepEqual(result.rejected, []);
});

test('package.json is unchanged, so no dependencies were added', () => {
  assert.equal(
    sha256('package.json'),
    'ae47811639db0a88573e72c3275490707d893bee7692100f298a57a732332245',
  );
});

test('.github/workflows/ci.yml is unchanged', () => {
  assert.equal(
    sha256('.github/workflows/ci.yml'),
    '910bf1ebdb3567016ea227496214d21825f90e66e671385fa1158e1aacd2a136',
  );
});

test('the workflow directory holds exactly ci.yml', () => {
  assert.deepEqual(readdirSync(new URL('.github/workflows/', repoRoot)).sort(), ['ci.yml']);
});
