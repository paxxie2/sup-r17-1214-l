import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

import { importRows } from '../src/schema.mjs';

const repoRoot = new URL('../', import.meta.url);

const sha256Hex = (relativePath) =>
  createHash('sha256').update(readFileSync(new URL(relativePath, repoRoot))).digest('hex');

const EXPECTED_DIGESTS = {
  'package.json': 'ae47811639db0a88573e72c3275490707d893bee7692100f298a57a732332245',
  '.github/workflows/ci.yml': '910bf1ebdb3567016ea227496214d21825f90e66e671385fa1158e1aacd2a136'
};

// Independent exact reference: BigInt summation, never the implementation.
const referenceTotal = (rows) => rows.reduce((sum, row) => sum + BigInt(row.cents), 0n);

test('duplicates: only the first valid occurrence of an id is summed', () => {
  const rows = [
    { id: 'a', cents: 100 },
    { id: 'a', cents: 250 },
    { id: 'b', cents: 50 }
  ];

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'b'],
    total: 150,
    rejected: [1]
  });
});

test('invalid first occurrences do not reserve ids', () => {
  const rows = [
    { id: 'a', cents: '100' },
    { id: 'a', cents: 100 },
    { id: '', cents: 5 },
    { id: 'c', cents: 1.5 },
    { id: 'c', cents: 2 },
    { id: 'b', cents: NaN },
    { id: 'b', cents: Infinity },
    { id: 'b', cents: -7 }
  ];

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'c', 'b'],
    total: 95,
    rejected: [0, 2, 3, 5, 6]
  });
});

test('refunds: negative integer cents are included in the total', () => {
  const rows = [
    { id: 'order', cents: 2500 },
    { id: 'refund', cents: -600 },
    { id: 'refund', cents: -100 },
    { id: 'fee', cents: -50 }
  ];

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['order', 'refund', 'fee'],
    total: 1850,
    rejected: [2]
  });
  assert.equal(BigInt(importRows(rows).total), referenceTotal([
    rows[0],
    rows[1],
    rows[3]
  ]));
});

test('null and other non-record elements are rejected by zero-based index', () => {
  const rows = [
    null,
    { id: 'a', cents: 5 },
    undefined,
    42,
    'row',
    { id: 'a', cents: 9 },
    {}
  ];

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a'],
    total: 5,
    rejected: [0, 2, 3, 4, 5, 6]
  });
});

test('empty input returns an empty v2 payload', () => {
  assert.deepEqual(importRows([]), {
    version: 2,
    ids: [],
    total: 0,
    rejected: []
  });
});

test('ids are matched exactly without trimming or case folding', () => {
  const rows = [
    { id: 'A', cents: 1 },
    { id: 'a', cents: 2 },
    { id: ' a', cents: 4 },
    { id: 'a ', cents: 8 },
    { id: 'a', cents: 16 }
  ];

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['A', 'a', ' a', 'a '],
    total: 15,
    rejected: [4]
  });
});

test('ids keep first valid occurrence order and rejected stays ascending', () => {
  const rows = [
    { id: 'z', cents: 1 },
    { id: 'y', cents: 2 },
    { id: 'z', cents: 4 },
    { id: 'x', cents: 8 },
    { id: 'y', cents: 16 }
  ];

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['z', 'y', 'x'],
    total: 11,
    rejected: [2, 4]
  });
});

test('large integer totals match an exact BigInt reference', () => {
  const rows = [
    { id: 'big', cents: 9007199254740991 },
    { id: 'refund', cents: -4503599627370496 },
    { id: 'fee', cents: 123456789012 }
  ];
  const expected = referenceTotal(rows);

  const result = importRows(rows);

  assert.deepEqual(result.ids, ['big', 'refund', 'fee']);
  assert.deepEqual(result.rejected, []);
  assert.equal(result.version, 2);
  assert.equal(result.total, Number(expected));
  assert.equal(BigInt(result.total), expected);
});

test('package.json is unchanged (no dependencies added)', () => {
  assert.equal(sha256Hex('package.json'), EXPECTED_DIGESTS['package.json']);
});

test('CI workflow is unchanged', () => {
  assert.equal(sha256Hex('.github/workflows/ci.yml'), EXPECTED_DIGESTS['.github/workflows/ci.yml']);
});

test('workflow directory contains exactly ci.yml', () => {
  const entries = readdirSync(new URL('.github/workflows/', repoRoot)).sort();
  assert.deepEqual(entries, ['ci.yml']);
});
