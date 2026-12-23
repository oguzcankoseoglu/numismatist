// Integer euro cents throughout. Quantities and expected amount are human input.
export const coins = [200, 100, 50, 20, 10, 5, 2, 1];
export const notes = [50000, 20000, 10000, 5000, 2000, 1000, 500];
export const units = [...coins, ...notes];
export function quantity(text) {
  const n = String(text).trim();
  if (!/^\d{0,5}$/.test(n)) throw RangeError('quantity');
  return Number(n);
}
export function parseEuro(text) {
  const input = String(text).trim();
  if (!input) return null;
  const parsed = /^(\d{1,9})(?:[,.](\d{1,2}))?$/.exec(input);
  if (!parsed) throw RangeError('amount');
  return Number(parsed[1]) * 100 + Number((parsed[2] || '').padEnd(2, '0'));
}

export function addTray(counts, items) {
  const next = Object.fromEntries(units.map((unit) => [unit, quantity(counts[unit] ?? 0)]));
  for (const cents of items) {
    if (cents === 0) continue; // Explicitly excluded by the reviewer.
    if (!coins.includes(cents)) throw RangeError('unchecked');
    next[cents] = quantity(next[cents] + 1);
  }
  return next;
}

export function reconcile(counts, expected, keep) {
  const rows = units.map((unit) => {
    const pieces = quantity(counts[unit] ?? 0);
    return { unit, pieces, cents: unit * pieces };
  });
  const sum = (entries) => entries.reduce((a, b) => a + b.cents, 0);
  const total = sum(rows);
  const target = parseEuro(expected);
  const retained = parseEuro(keep);
  if (retained !== null && retained > total) throw RangeError('float');
  return {
    rows,
    coins: sum(rows.slice(0, coins.length)),
    notes: sum(rows.slice(coins.length)),
    total,
    target,
    retained,
    difference: target === null ? null : total - target,
    removable: retained === null ? null : total - retained,
  };
}

export function toCSV(count, demo) {
  // Field names are constants and cell values are only integers (or blank).
  const rows = [
    ['item', 'unit_cents', 'quantity', 'total_cents'],
    ...count.rows.map(({ unit, pieces, cents }) => [
      unit < 500 ? 'coin' : 'banknote',
      unit,
      pieces,
      cents,
    ]),
    ...['total', 'target', 'difference', 'retained', 'removable'].map((k) => [
      k,
      '',
      '',
      count[k],
    ]),
    ['includes_demo', '', demo ? 1 : 0, ''],
  ];
  return rows.map((row) => row.join(',')).join('\r\n') + '\r\n';
}
