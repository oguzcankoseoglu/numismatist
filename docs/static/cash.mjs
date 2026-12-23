import {
  coins,
  notes,
  units,
  quantity,
  parseEuro,
  addTray,
  reconcile,
  changeQuote,
  toCSV,
} from './money.mjs?v=4ea01ead83b6';
import { tr, money } from './language.mjs?v=4ea01ead83b6';

const $ = (id) => document.getElementById(id);
const dialog = $('cash');
let included = false,
  demoCount = false,
  trays = 0,
  demo = false,
  scan = null;
const counts = new Map();
const accepted = new Set();
let trayKey;
let totals = null;
const raw = () => Object.fromEntries(units.map((unit) => [unit, counts.get(unit).value]));
const hasCash = () =>
  trays > 0 || [...counts.values()].some((el) => el.value !== '' && el.value !== '0');
export const dirtyCount = () =>
  hasCash() ||
  !!$('sale-price').value ||
  !!$('sale-paid').value ||
  !!$('expected').value ||
  !!$('reserve').value;

function addRow(unit, parent) {
  const row = document.createElement('label');
  row.className = 'ledger-row';
  const name = document.createElement('span');
  name.textContent = money(unit);
  const qty = document.createElement('input');
  qty.type = 'text';
  qty.inputMode = 'numeric';
  qty.autocomplete = 'off';
  qty.maxLength = 5;
  qty.placeholder = '0';
  qty.setAttribute('aria-label', tr('Quantity of ', 'Anzahl ') + money(unit));
  qty.id = 'pieces-' + unit;
  qty.oninput = update;
  const subtotal = document.createElement('output');
  subtotal.htmlFor.add(qty.id);
  row.append(name, qty, subtotal);
  $(parent).append(row);
  counts.set(unit, qty);
}
for (const unit of coins) addRow(unit, 'coin-lines');
for (const unit of notes) addRow(unit, 'note-lines');

function setCounts(values) {
  for (const [unit, el] of counts) el.value = values[unit] || '';
}
function warn(text = '') {
  $('cash-error').textContent = text;
  $('save-count').disabled = $('slip').disabled = !totals || totals.total === 0;
}
function setInvalid(el, invalid) {
  el.setAttribute('aria-invalid', String(invalid));
}
function showSplit(split) {
  $('handover').hidden = !split;
  const note = $('split-message');
  const list = $('split-list');
  list.replaceChildren();
  if (!split) return;
  note.className = split.status === 'exact' ? '' : 'variance';
  if (split.status === 'change') {
    note.textContent = tr(
      'The counted pieces cannot make this float exactly. Get change or adjust the float.',
      'Dieser Betrag lässt sich mit den gezählten Münzen und Scheinen nicht genau bilden. Geld wechseln oder Wechselgeld anpassen.',
    );
    return;
  }
  if (split.status === 'manual') {
    note.textContent = tr(
      'Large cash count. Check the split by hand.',
      'Hoher Bargeldbestand. Aufteilung von Hand prüfen.',
    );
    return;
  }
  note.textContent = tr('Suggested handover', 'Vorschlag für die Übergabe');
  for (const [key, label] of [
    ['keep', tr('Next shift', 'Wechselgeld')],
    ['remove', tr('Set aside', 'Entnahme')],
  ]) {
    const row = document.createElement('div');
    const heading = document.createElement('strong');
    heading.textContent = label;
    row.append(heading);
    for (const entry of [...split.pieces].sort((a, b) => b.unit - a.unit)) {
      if (!entry[key]) continue;
      const item = document.createElement('span');
      item.textContent = entry[key] + ' × ' + money(entry.unit);
      row.append(item);
    }
    if (row.childElementCount > 1) list.append(row);
  }
}
// This is an independent calculation. It never writes to the counted quantities.
function quote(summary) {
  const price = $('sale-price'),
    paid = $('sale-paid');
  const message = $('change-message'),
    amount = $('change-total');
  amount.textContent = '—';
  message.textContent = '';
  message.className = '';
  let invalid = !summary;
  for (const field of [price, paid]) {
    try {
      parseEuro(field.value);
      setInvalid(field, false);
    } catch {
      setInvalid(field, true);
      invalid = true;
    }
  }
  if (invalid) {
    message.className = 'variance';
    message.textContent = tr(
      'Check the amounts and counted quantities.',
      'Beträge und Stückzahlen prüfen.',
    );
    return;
  }
  const result = changeQuote(raw(), price.value, paid.value);
  if (!result) return;
  if (result.status === 'short') {
    message.className = 'variance';
    message.textContent = tr('Still due · ', 'Noch offen · ') + money(result.cents);
    return;
  }
  amount.textContent = money(result.cents);
  if (result.status === 'manual') {
    message.textContent = tr(
      'Large amount. Check the denominations by hand.',
      'Hoher Betrag. Stückelung von Hand prüfen.',
    );
  } else if (result.status === 'change') {
    message.className = 'variance';
    message.textContent = tr(
      'Exact change is unavailable from this count.',
      'Passendes Rückgeld mit diesem Bestand nicht möglich.',
    );
  } else if (result.cents === 0) {
    message.textContent = tr('Exact payment.', 'Passend bezahlt.');
  } else {
    message.textContent = result.pieces
      .map(({ unit, count }) => count + ' × ' + money(unit))
      .join('  ·  ');
  }
}
for (const id of ['sale-price', 'sale-paid'])
  $(id).oninput = () =>
    quote([...counts.values()].every((el) => el.getAttribute('aria-invalid') !== 'true'));
$('clear-change').onclick = () => {
  $('sale-price').value = $('sale-paid').value = '';
  quote(true);
  $('sale-price').focus();
};

function update(event) {
  if (event?.target) $('cash-message').textContent = '';
  totals = null;
  showSplit(null);
  let invalid = false;
  for (const [unit, el] of counts) {
    try {
      el.nextElementSibling.textContent = money(unit * quantity(el.value));
      setInvalid(el, false);
    } catch {
      el.nextElementSibling.textContent = '—';
      setInvalid(el, true);
      invalid = true;
    }
  }
  const expected = $('expected'),
    keep = $('reserve');
  const manual = hasCash();
  const summary = invalid ? null : reconcile(raw(), '', '');
  quote(summary);
  $('coin-sum').textContent = money(summary?.coins);
  $('note-sum').textContent = money(summary?.notes);
  $('total').textContent = money(summary?.total);
  $('cash-source').textContent = demoCount
    ? tr('Demo count · synthetic tray', 'Beispielzählung · simulierte Münzen')
    : trays
      ? tr('Trays reviewed · ', 'Geprüfte Fotos · ') + trays
      : tr('Manual count', 'Manuelle Zählung');
  $('cash-caption').textContent = manual
    ? $('cash-source').textContent + ' · ' + money(summary?.total)
    : tr(
        'Check a tray, count banknotes and compare with the till.',
        'Münzen prüfen, Scheine zählen und die Kasse abgleichen.',
      );
  $('difference').textContent = $('removable').textContent = '';
  $('difference').className = '';
  setInvalid(expected, false);
  setInvalid(keep, false);
  validateTray();
  if (invalid)
    return warn(
      tr('Use whole quantities from 0 to 99,999.', 'Ganze Stückzahlen von 0 bis 99.999 eingeben.'),
    );
  try {
    for (const input of [expected, keep]) {
      try {
        parseEuro(input.value);
      } catch (error) {
        setInvalid(input, true);
        throw error;
      }
    }
    totals = reconcile(raw(), expected.value, keep.value);
  } catch (error) {
    if (error.message === 'float') {
      setInvalid(keep, true);
      return warn(
        tr('The float exceeds the cash counted.', 'Das Wechselgeld übersteigt den Kassenbestand.'),
      );
    }
    return warn(
      tr(
        'Use euros with up to two decimals, e.g. 12.50 or 12,50.',
        'Euro und Cent ohne Tausenderpunkt eingeben, z. B. 12,50.',
      ),
    );
  }
  const { difference, removable } = totals;
  if (difference !== null) {
    $('difference').textContent =
      difference === 0
        ? tr('Balanced', 'Kasse stimmt')
        : (difference < 0 ? tr('Short by ', 'Fehlbetrag ') : tr('Over by ', 'Überschuss ')) +
          money(Math.abs(difference));
    $('difference').className = difference ? 'variance' : 'balanced';
  }
  if (removable !== null)
    $('removable').textContent =
      (totals.split.status === 'exact'
        ? tr('Set aside ', 'Entnahme ')
        : tr('Remainder ', 'Restbetrag ')) + money(removable);
  if (totals.total) showSplit(totals.split);
  warn();
}

function preview(coin) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const image = document.createElementNS(svg.namespaceURI, 'use');
  const r = coin.radius * 1.14;
  svg.setAttribute('viewBox', [coin.x - r, coin.y - r, 2 * r, 2 * r].join(' '));
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('sample-coin');
  image.setAttribute('href', '#crop');
  svg.append(image);
  return svg;
}

function validation() {
  return Array.from($('review-list').querySelectorAll('select'), (el) =>
    el.value === '' ? null : Number(el.value),
  );
}
function validateTray() {
  if (!scan || included) return;
  const items = validation();
  const unresolved = items.filter((c) => c === null).length;
  const sum = items.reduce((a, b) => a + (b || 0), 0);
  const mixed = (demo && hasCash() && !demoCount) || (!demo && demoCount);
  $('review-subtotal').textContent = money(sum);
  $('review-progress').textContent = mixed
    ? tr(
        'Clear the count before switching between demo and real cash.',
        'Vor dem Wechsel zwischen Demo und echtem Geld die Zählung leeren.',
      )
    : unresolved
      ? tr('Still to check · ', 'Noch zu prüfen · ') + unresolved
      : tr('Coins included · ', 'Gezählte Münzen · ') + items.filter((c) => c > 0).length;
  $('add-tray').disabled = !!(mixed || unresolved || !sum);
}
function renderTray() {
  const review = $('tray-review');
  review.hidden = !scan?.coins.length || included;
  $('review-list').replaceChildren();
  $('review-action').hidden = review.hidden;
  $('review-action-label').textContent = demo
    ? tr('Review demo', 'Beispiel prüfen')
    : tr('Review coins', 'Münzen prüfen');
  if (review.hidden) return;
  $('review-title').textContent = demo
    ? tr('Review demo coins', 'Beispielmünzen prüfen')
    : tr('Review this tray', 'Aktuelles Foto prüfen') + ' · ' + scan.coins.length;
  const fragment = document.createDocumentFragment();
  for (const [index, coin] of scan.coins.entries()) {
    const label = document.createElement('label');
    const serial = String(index + 1).padStart(2, '0');
    const number = document.createElement('b');
    number.textContent = serial;
    const select = document.createElement('select');
    select.setAttribute('aria-label', tr('Coin ', 'Münze ') + serial);
    select.add(new Option(tr('Check', 'Prüfen'), ''));
    for (const unit of coins) select.add(new Option(money(unit), String(unit)));
    select.add(new Option(tr('Exclude', 'Auslassen'), '0'));
    select.value = coin.cents ?? '';
    select.onchange = () => {
      setInvalid(select, !select.value);
      validateTray();
    };
    setInvalid(select, !select.value);
    label.append(preview(coin), number, select);
    fragment.append(label);
  }
  $('review-list').append(fragment);
  validateTray();
}

export function setTray(data, isDemo, id) {
  scan = data;
  demo = isDemo;
  trayKey = id;
  included = accepted.has(id);
  $('cash-message').textContent = included
    ? tr(
        'This tray is already in the count. Adjust quantities below.',
        'Dieses Foto ist bereits gezählt. Stückzahlen unten anpassen.',
      )
    : '';
  $('tray-review').open = !demo;
  renderTray();
  update();
}
export function pendingTray() {
  scan = null;
  included = false;
  renderTray();
  $('cash-message').textContent = tr(
    'Scan your new photo before adding coins.',
    'Neues Foto vor dem Übernehmen der Münzen prüfen.',
  );
}
$('start-cash').onclick = () => {
  dialog.showModal();
  dialog.scrollTop = 0;
};
$('review-action').onclick = () => {
  $('tray-review').open = true;
  $('start-cash').click();
};
$('leave-cash').onclick = () => dialog.close();
$('add-tray').onclick = () => {
  if (!scan || included || $('add-tray').disabled) return;
  try {
    const next = addTray(raw(), validation());
    setCounts(next);
    demoCount = demo;
    trays++;
    included = true;
    accepted.add(trayKey);
    renderTray();
    update();
    $('cash-message').textContent = tr(
      'Tray added once. Change any quantity below.',
      'Foto einmal übernommen. Stückzahlen können korrigiert werden.',
    );
    $('expected').focus({ preventScroll: true });
    dialog.scrollTop = 0;
  } catch {
    $('cash-message').textContent = tr(
      'Check quantities and unresolved coins.',
      'Stückzahlen und ungeklärte Münzen prüfen.',
    );
  }
};
$('restart').onclick = () => {
  if (
    dirtyCount() &&
    !confirm(
      tr(
        'Clear this cash count and all reviewed quantities?',
        'Gesamte Zählung und alle geprüften Stückzahlen löschen?',
      ),
    )
  )
    return;
  trays = 0;
  demoCount = included = false;
  accepted.clear();
  setCounts({});
  $('change-desk').open = false;
  $('sale-price').value = $('sale-paid').value = '';
  $('expected').value = $('reserve').value = $('cash-message').textContent = '';
  renderTray();
  update();
};
for (const id of ['expected', 'reserve']) $(id).oninput = update;
$('save-count').onclick = () => {
  update();
  if (!totals || totals.total === 0) return;
  const blob = new Blob([toCSV(totals, demoCount)], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download =
    (demoCount ? 'demo-' : '') + 'cash-count-' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
};
$('slip').onclick = () => {
  update();
  if (totals?.total) window.print();
};
update();
