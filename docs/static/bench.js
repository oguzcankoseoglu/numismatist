import { tr, translate, money as value, german } from './language.mjs?v=4ea01ead83b6';
import { setTray, dirtyCount, pendingTray } from './cash.mjs?v=4ea01ead83b6';
import { scanPhoto } from './camera.mjs?v=4ea01ead83b6';
import { enableCamera } from './viewfinder.mjs?v=4ea01ead83b6';
const inBrowser = document.documentElement.dataset.mode === 'browser';
const byId = (id) => document.getElementById(id);
const form = byId('scan');
if (inBrowser) form.removeAttribute('action');
const element = (tag, text) => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};

byId('lang').hreflang = tr('de', 'en');
byId('lang').onclick = (e) => {
  if (
    dirtyCount() &&
    !confirm(
      tr(
        'Changing language will clear the current count. Continue?',
        'Sprachwechsel löscht die Zählung. Fortfahren?',
      ),
    )
  )
    e.preventDefault();
};
const decimal = (n) => (german ? n.replace('.', ',') : n);
const scene = byId('scene');
const svg = (tag, attrs, parent, text = '') => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.textContent = text;
  parent.append(node);
  return node;
};

function layoutStage(width, height) {
  const rulers = byId('rulers');
  const registration = byId('registration');
  const unit = Math.max(width / 600, height / 360);
  const pad = 32 * unit;
  scene.setAttribute(
    'viewBox',
    [-pad, -pad, width + pad + 18 * unit, height + pad + 10 * unit].join(' '),
  );
  rulers.replaceChildren();
  registration.replaceChildren();
  // Choose a 1/2/5 increment that keeps labels legible at the current image scale.
  const decade = 10 ** Math.floor(Math.log10(80 * unit));
  const step = [1, 2, 5, 10].find((n) => n * decade >= 80 * unit) * decade;
  const drawScale = (length, vertical) => {
    for (let i = 0; (i * step) / 10 <= length; i++) {
      const px = (i * step) / 10;
      const tick = unit * (i % 10 === 0 ? 9 : i % 5 === 0 ? 6 : 3);
      svg('path', { d: vertical ? 'M0 ' + px + 'h-' + tick : 'M' + px + ' 0v-' + tick }, rulers);
      if (i % 10 === 0 && !(vertical && px === 0)) {
        const label = svg(
          'text',
          {
            x: px,
            y: -13 * unit,
            'text-anchor': 'middle',
            'font-size': '1em',
            style: 'font-size:calc(var(--ruler-size) * ' + unit + 'px)',
          },
          rulers,
          px,
        );
        if (vertical) label.setAttribute('transform', 'rotate(-90) translate(' + -2 * px + ' 0)');
      }
    }
  };
  drawScale(width, false);
  drawScale(height, true);
  for (const x of [0, width])
    for (const y of [0, height]) {
      const a = unit * 15 * (x ? -1 : 1),
        b = unit * 15 * (y ? -1 : 1);
      svg('path', { d: 'M' + x + ' ' + y + 'h' + a + 'M' + x + ' ' + y + 'v' + b }, registration);
    }
  svg(
    'path',
    {
      d: 'M-8 0H8M0-8V8',
      transform: 'translate(' + width / 2 + ' ' + height / 2 + ') scale(' + unit + ')',
    },
    registration,
  );
  scene.onpointermove = (event) => {
    const transform = scene.getScreenCTM();
    if (!transform) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    byId('position').textContent =
      point.x >= 0 && point.x <= width && point.y >= 0 && point.y <= height
        ? 'X ' + Math.round(point.x) + '   Y ' + Math.round(point.y) + ' px'
        : '';
  };
  byId('position').textContent = '';
  scene.onpointerleave = () => (byId('position').textContent = '');
  return unit;
}

// Use only numeric fields in the export. The source filename stays out of the CSV.
function downloadMeasurements(data) {
  const rows = [
    [
      'coin',
      'center_x_px',
      'center_y_px',
      'radius_px',
      'pixels_per_mm',
      'diameter_mm',
      'estimated_euro_cents',
    ],
  ];
  data.coins.forEach((coin, index) =>
    rows.push([
      index + 1,
      coin.x,
      coin.y,
      coin.radius,
      data.pixels_per_mm,
      coin.diameter_mm,
      coin.cents,
    ]),
  );
  const file = new Blob([rows.map((row) => row.join(',')).join('\r\n') + '\r\n'], {
    type: 'text/csv;charset=utf-8',
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'numismatist-' + data.timestamp.slice(0, 10) + '.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

function inspectCoin(coin, index, reference) {
  const loupe = byId('loupe');
  const radius = coin.radius;
  const span = radius * 1.28;
  loupe.setAttribute('viewBox', [coin.x - span, coin.y - span, 2 * span, 2 * span].join(' '));
  const caliper = byId('caliper');
  caliper.replaceChildren();
  const g = svg(
    'g',
    { transform: 'translate(' + coin.x + ' ' + coin.y + ') scale(' + radius / 100 + ')' },
    caliper,
  );
  svg('path', { d: 'M-126 0h41M126 0H85M0 -126v41M0 126V85M-100 -15v30M100 -15v30' }, g);
  const number = String(index + 1).padStart(2, '0');
  byId('detail-number').textContent =
    tr('Coin ', 'Münze ') + number + (coin.cents == null ? '' : '  /  ' + value(coin.cents));
  byId('detail-value').textContent =
    'Ø ' +
    (coin.diameter_mm === null
      ? decimal((2 * radius).toFixed(1)) + ' px'
      : decimal(coin.diameter_mm.toFixed(2)) + ' mm');
  const nominal = Number(
    [...reference.options].find((option) => Number(option.dataset.cents) === coin.cents)?.value,
  );
  if (nominal) {
    const delta = Number((coin.diameter_mm - nominal).toFixed(2));
    const sign = delta < 0 ? '−' : delta > 0 ? '+' : '';
    byId('comparison').textContent =
      sign +
      decimal(Math.abs(delta).toFixed(2)) +
      tr(' mm vs. ', ' mm bei ') +
      decimal(nominal.toFixed(2)) +
      tr(' mm nominal', ' mm Nennmaß');
  } else {
    byId('comparison').textContent =
      coin.diameter_mm === null
        ? translate('Select a known value to calibrate.')
        : translate('No euro diameter within 0.30 mm');
  }
  byId('magnified').setAttribute('viewBox', loupe.getAttribute('viewBox'));
  byId('mag-title').textContent = byId('detail-number').textContent;
  byId('mag-info').textContent =
    tr('Coin ', 'Münze ') + number + ' · ' + byId('detail-value').textContent;
  byId('inspection').hidden = false;
}

function showScan(data, source) {
  const { image, image_width: width, image_height: height, pixels_per_mm: scale, coins } = data;
  if (!image.startsWith('data:image/jpeg;base64,') || !(width > 0 && height > 0)) {
    throw new Error('The scanner returned an invalid preview.');
  }
  const unit = layoutStage(width, height);
  const preview = byId('preview');
  preview.setAttribute('href', data.preview);
  preview.setAttribute('width', width);
  preview.setAttribute('height', height);
  const crop = byId('crop');
  crop.setAttribute('href', data.preview);
  crop.setAttribute('width', width);
  crop.setAttribute('height', height);
  byId('inspection').hidden = true;
  byId('csv').disabled = !coins.length;
  byId('csv').onclick = () => downloadMeasurements(data);
  byId('download').href = image;
  if (scene.classList.contains('raw')) byId('guides').click();
  byId('filename').textContent = source
    ? source.name
    : tr('Demo · synthetic tray', 'Demo · simuliert');
  byId('caption').textContent =
    width +
    ' × ' +
    height +
    ' px  /  ' +
    (scale ? scale + ' px/mm' : tr('Uncalibrated', 'Ohne Maßstab'));
  byId('count').textContent = data.coin_number;
  byId('amount').textContent = value(data.estimated_cents);
  byId('note').textContent = !coins.length
    ? tr(
        'No coins found. Check contrast and leave space around each coin.',
        'Keine Münzen erkannt. Auf Kontrast und Abstand achten.',
      )
    : scale
      ? data.unknown_count +
        tr(
          ' unmatched. Values are estimated from diameter alone.',
          ' unklar. Schätzung nur anhand des Durchmessers.',
        )
      : tr(
          'For euro estimates, select a coin you recognise, choose its value and scan again.',
          'Für Euro-Schätzungen eine bekannte Münze auswählen, Nennwert angeben und erneut prüfen.',
        );
  byId('unit').textContent = translate('Diameter');
  const buttons = byId('coins');
  const markers = byId('markers');
  buttons.replaceChildren();
  markers.replaceChildren();
  let active = null;
  const calibrate = byId('calibrate');
  const reference = byId('reference');
  calibrate.hidden = true;
  const advance = (delta, focus = false) => {
    if (coins.length < 2) return;
    const index = ((active ?? 0) + delta + coins.length) % coins.length;
    const button = buttons.children[index];
    button.click();
    if (focus) button.focus({ preventScroll: true });
    const top = button.offsetTop;
    if (top < buttons.scrollTop) buttons.scrollTop = top;
    if (top + button.offsetHeight > buttons.scrollTop + buttons.clientHeight)
      buttons.scrollTop = top + button.offsetHeight - buttons.clientHeight;
  };
  for (const id of ['next', 'previous', 'forward', 'back']) byId(id).disabled = coins.length < 2;
  byId('forward').onclick = () => advance(1);
  byId('back').onclick = () => advance(-1);
  byId('magnifier').onkeydown = (event) => {
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    advance(['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : -1);
  };
  byId('next').onclick = () => advance(1);
  byId('previous').onclick = () => advance(-1);
  buttons.onkeydown = (event) => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    advance(event.key === 'ArrowDown' ? 1 : -1, true);
  };
  byId('rescan').hidden = true;
  reference.onchange = () => {
    byId('rescan').hidden = true;
    if (active === null || !reference.value || source !== form.elements.image.files[0]) return;
    const ppm = (2 * coins[active].radius) / Number(reference.value);
    form.elements.pixels_per_mm.value = ppm.toFixed(4);
    byId('status').textContent =
      tr('Scale set from coin #', 'Maßstab aus Münze Nr. ') +
      (active + 1) +
      tr('. Scan the same photo again for updated estimates.', '. Gleiches Foto erneut prüfen.');
    byId('rescan').hidden = false;
    byId('rescan').focus();
  };
  coins.forEach((coin, i) => {
    const measurement = scale
      ? decimal(coin.diameter_mm.toFixed(2)) + ' mm'
      : decimal((2 * coin.radius).toFixed(1)) + ' px';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'coin';
    if (coin.cents) button.dataset.cents = String(coin.cents);
    button.setAttribute('aria-pressed', 'false');
    const serial = String(i + 1).padStart(2, '0');
    button.append(
      element('span', serial),
      element('span', measurement),
      element('span', value(coin.cents)),
    );
    const group = svg(
      'g',
      { transform: 'translate(' + coin.x + ' ' + coin.y + ') scale(' + unit + ')' },
      markers,
    );
    const r = coin.radius / unit + 4;
    const ring = svg('circle', { r }, group);
    const offset = -Math.min(0.86 * r, coin.x / unit - 12, coin.y / unit - 9);
    const badge = serial.length * 8 + 9;
    svg('rect', { x: offset - badge / 2, y: offset - 9, width: badge, height: 18, rx: 1 }, group);
    svg(
      'text',
      { x: offset, y: offset + 4, 'text-anchor': 'middle', 'font-size': 12 },
      group,
      serial,
    );
    svg(
      'path',
      {
        d:
          'M-' + (r + 8) + ' 0h14M' + (r - 6) + ' 0h14M0 -' + (r + 8) + 'v14M0 ' + (r - 6) + 'v14',
        class: 'measure',
      },
      group,
    );
    button.onclick = () => {
      if (scene.classList.contains('raw')) byId('guides').click();
      if (active !== null) {
        markers.children[active].firstElementChild.classList.remove('active');
        buttons.children[active].setAttribute('aria-pressed', 'false');
      }
      active = active === i ? null : i;
      ring.classList.toggle('active', active === i);
      button.setAttribute('aria-pressed', String(active === i));
      calibrate.hidden = active === null || !source || source !== form.elements.image.files[0];
      if (active === null) byId('inspection').hidden = true;
      else inspectCoin(coin, i, reference);
      reference.value = '';
      byId('rescan').hidden = true;
      byId('reference-label').textContent =
        tr('Set scale using coin ', 'Maßstab mit Münze ') + serial;
    };
    ring.onclick = () => {
      button.click();
      button.scrollIntoView({ block: 'nearest' });
    };
    buttons.append(button);
  });
  byId('result').hidden = false;
  if (coins.length) buttons.firstElementChild.click();
  if (byId('magnifier').open) byId('magnifier').close();
}

byId('enlarge').onclick = () => byId('magnifier').showModal();
byId('dismiss').onclick = () => byId('magnifier').close();
byId('guides').onclick = () => {
  byId('guides').setAttribute('aria-pressed', String(!scene.classList.toggle('raw')));
};
byId('instructions').onclick = () => byId('guide').showModal();
byId('close').onclick = () => byId('guide').close();
async function request(url, options) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => {
    throw new Error('The scanner did not respond as expected. Check the local server and retry.');
  });
  if (!response.ok) throw new Error(data.error || 'Scan unavailable.');
  return data;
}

async function loadHistory() {
  const note = byId('history-note');
  try {
    const { measurements } = await request('/history');
    byId('history-count').textContent = measurements.length;
    const rows = byId('rows');
    rows.replaceChildren();
    for (const item of measurements) {
      const tr = document.createElement('tr');
      const cells = [
        new Date(item.timestamp).toLocaleString(),
        item.coin_number,
        item.unknown_count,
        value(item.estimated_cents),
      ];
      tr.append(...cells.map((cell) => element('td', cell)));
      rows.append(tr);
    }
    note.textContent = measurements.length
      ? ''
      : translate('Your first uploaded scan will appear here.');
    byId('records').hidden = measurements.length === 0;
  } catch {
    note.textContent = translate('Could not load recent scans.');
  }
}

// A fingerprint lives in this tab only. It stops an identical photograph
// being added to a till twice, including after a scale adjustment.
async function trayId(file) {
  if (!file) return 'demo';
  if (!globalThis.crypto?.subtle) return [file.name, file.size, file.lastModified].join('|');
  const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('');
}

async function scan(demo) {
  const status = byId('status');
  if (form.getAttribute('aria-busy') === 'true') return;
  const actions = [...form.querySelectorAll('button'), byId('rescan'), byId('reference')];
  form.setAttribute('aria-busy', 'true');
  actions.forEach((button) => (button.disabled = true));
  status.textContent = translate('Measuring coins…');
  status.classList.remove('error');
  try {
    const pendingFile = form.elements.image.files[0];
    const source = demo ? null : pendingFile;
    const fields = new FormData(form);
    if (!fields.get('pixels_per_mm')) fields.delete('pixels_per_mm');
    if (!demo && (!source || source.size > 8 * 1024 * 1024))
      throw new Error(translate('Choose a JPEG or PNG smaller than 8 MiB.'));
    const data = inBrowser
      ? await scanPhoto(
          source,
          fields.has('pixels_per_mm') ? Number(fields.get('pixels_per_mm')) : null,
        )
      : demo
        ? await request('/demo')
        : await request('/measure', { method: 'POST', body: fields });
    const id = await trayId(source);
    if (pendingFile !== form.elements.image.files[0]) return;
    if (demo && pendingFile) {
      form.reset();
      byId('source-name').textContent = translate('or drop a JPEG or PNG');
    }
    showScan(data, source);
    setTray(data, demo, id);
    status.textContent = demo
      ? ''
      : tr('Scan complete. Found ', 'Erkannte Münzen · ') + data.coin_number + tr(' coins.', '');
    if (!demo && !inBrowser) await loadHistory();
  } catch (error) {
    status.textContent =
      translate(error.message) +
      (byId('result').hidden
        ? ''
        : tr(' The previous scan is still displayed.', ' Vorherige Messung bleibt sichtbar.'));
    status.classList.add('error');
  } finally {
    form.removeAttribute('aria-busy');
    actions.forEach((button) => (button.disabled = false));
  }
}

form.onsubmit = (event) => {
  event.preventDefault();
  scan(false);
};
byId('demo').onclick = () => scan(true);
byId('rescan').onclick = () => form.requestSubmit();
enableCamera(form.elements.image, byId('status'));
form.elements.image.onchange = () => {
  const current = form.elements.image.files[0];
  if (current) pendingTray();
  byId('source-name').textContent = current?.name || translate('or drop a JPEG or PNG');
  byId('calibrate').hidden = true;
  byId('rescan').hidden = true;
  byId('status').textContent = current
    ? translate('Photo ready. Select Scan photo to inspect it.')
    : '';
  byId('status').classList.remove('error');
  form.elements.pixels_per_mm.value = '';
};
document.addEventListener('dragover', (event) => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  form.classList.add('receiving');
});
document.addEventListener('dragleave', (event) => {
  if (!event.relatedTarget) form.classList.remove('receiving');
});
document.addEventListener('drop', (event) => {
  form.classList.remove('receiving');
  if (!event.dataTransfer.files.length) return;
  event.preventDefault();
  if (document.querySelector('dialog[open]')) return;
  const file = event.dataTransfer.files[0];
  if (event.dataTransfer.files.length !== 1 || !['image/jpeg', 'image/png'].includes(file.type)) {
    byId('status').textContent = translate('Drop one JPEG or PNG at a time.');
    byId('status').classList.add('error');
    return;
  }
  form.elements.image.files = event.dataTransfer.files;
  form.elements.image.dispatchEvent(new Event('change'));
});
if (!inBrowser) loadHistory();
scan(true);
