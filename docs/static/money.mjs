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

// Find an exact float from the pieces physically present. Prefer to keep small
// change. A largest-first greedy choice could miss 3 × €2 when €5 is available.
function splitCash(rows, retained, removable) {
  if (retained === null) return null;
  const reserve = retained <= removable;
  const target = reserve ? retained : removable;
  const available = rows
    .filter((r) => r.pieces && r.unit <= target)
    .sort((a, b) => (reserve ? a.unit - b.unit : b.unit - a.unit));
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const step = available.reduce((n, r) => gcd(n, r.unit), 0) || 1;
  if (target % step || available.reduce((n, r) => n + r.cents, 0) < target)
    return { status: 'change' };
  const size = target / step;
  // Avoid unbounded work for unusually large drawers. Counting still works.
  if (size > 1_000_000) return { status: 'manual' };
  const via = new Uint8Array(size + 1);
  const used = new Uint32Array(size + 1);
  via[0] = 255;
  for (const [i, row] of available.entries()) {
    const jump = row.unit / step;
    for (let n = jump; n <= size; n++) {
      if (via[n] || !via[n - jump]) continue;
      const count = via[n - jump] === i + 1 ? used[n - jump] + 1 : 1;
      if (count > row.pieces) continue;
      via[n] = i + 1;
      used[n] = count;
    }
    if (via[size]) break;
  }
  if (!via[size]) return { status: 'change' };
  const selected = new Map();
  for (let n = size; n > 0; ) {
    const row = available[via[n] - 1];
    selected.set(row.unit, used[n]);
    n -= used[n] * (row.unit / step);
  }
  const pieces = rows.map(({ unit, pieces }) => {
    const count = selected.get(unit) || 0;
    const keep = reserve ? count : pieces - count;
    return { unit, keep, remove: pieces - keep };
  });
  return { status: 'exact', pieces };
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
  const removable = retained === null ? null : total - retained;
  return {
    rows,
    coins: sum(rows.slice(0, coins.length)),
    notes: sum(rows.slice(coins.length)),
    total,
    target,
    retained,
    difference: target === null ? null : total - target,
    removable,
    split: splitCash(rows, retained, removable),
  };
}

export function toCSV(count, demo) {
  // Field names are constants and cell values are only integers (or blank).
  const rows = [
    ['item', 'unit_cents', 'quantity', 'total_cents', 'keep_qty', 'set_aside_qty'],
    ...count.rows.map(({ unit, pieces, cents }, i) => [
      unit < 500 ? 'coin' : 'banknote',
      unit,
      pieces,
      cents,
      count.split?.pieces?.[i].keep,
      count.split?.pieces?.[i].remove,
    ]),
    ...['total', 'target', 'difference', 'retained', 'removable'].map((k) => [
      k,
      '',
      '',
      count[k],
      '',
      '',
    ]),
    [
      'exact_split',
      '',
      count.split?.status === 'exact' ? 1 : count.split?.status === 'change' ? 0 : '',
      '',
      '',
      '',
    ],
    ['includes_demo', '', demo ? 1 : 0, '', '', ''],
  ];
  return rows.map((row) => row.join(',')).join('\r\n') + '\r\n';
}
