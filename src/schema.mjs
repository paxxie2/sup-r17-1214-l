// v2 batch import wire protocol.
//
// A row is accepted only when `id` is a nonempty string and `cents` is an
// integer (no coercion). The first valid occurrence of an exact id wins;
// later valid duplicates are rejected by zero-based row index. Invalid rows
// never reserve an id.
//
// The total is accumulated as a BigInt and converted to a Number once, so the
// mathematical sum of the accepted signed cents does not depend on arrival
// order and does not lose precision near Number.MAX_SAFE_INTEGER.
export function importRows(rows) {
  const ids = [];
  const rejected = [];
  const seen = new Set();
  let total = 0n;

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];

    const isRecord = typeof row === 'object' && row !== null;
    const hasId = isRecord && typeof row.id === 'string' && row.id.length > 0;
    const hasCents = isRecord && Number.isInteger(row.cents);

    if (!hasId || !hasCents) {
      rejected.push(index);
      continue;
    }

    if (seen.has(row.id)) {
      rejected.push(index);
      continue;
    }

    seen.add(row.id);
    ids.push(row.id);
    total += BigInt(row.cents);
  }

  return { version: 2, ids, total: Number(total), rejected };
}
