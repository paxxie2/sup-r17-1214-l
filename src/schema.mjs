const VERSION = 2;

const isValidRow = (row) =>
  row !== null &&
  typeof row === 'object' &&
  typeof row.id === 'string' &&
  row.id.length > 0 &&
  Number.isInteger(row.cents);

export function importRows(rows) {
  const ids = [];
  const rejected = [];
  const seen = new Set();
  let total = 0;

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];

    if (!isValidRow(row)) {
      rejected.push(index);
      continue;
    }

    if (seen.has(row.id)) {
      rejected.push(index);
      continue;
    }

    seen.add(row.id);
    ids.push(row.id);
    total += row.cents;
  }

  return { version: VERSION, ids, total, rejected };
}
