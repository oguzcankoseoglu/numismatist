const byId = id => document.getElementById(id);
const form = byId('scan');
const euro = new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'});
const value = cents => cents == null ? '—' : euro.format(cents / 100);
const element = (tag, text) => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};

const scene = byId('scene');
const svg = (tag, attrs, parent, text = '') => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
  node.textContent = text;
  parent.append(node);
  return node;
};

function layoutStage(width, height) {
  const rulers = byId('rulers');
  const registration = byId('registration');
  const unit = Math.max(width / 600, height / 360);
  const pad = 32 * unit;
  scene.setAttribute('viewBox', [-pad, -pad, width + pad + 18*unit, height + pad + 10*unit].join(' '));
  rulers.replaceChildren();
  registration.replaceChildren();
  // Choose a 1/2/5 increment that keeps labels legible at the current image scale.
  const decade = 10 ** Math.floor(Math.log10(80 * unit));
  const step = [1,2,5,10].find(n => n * decade >= 80 * unit) * decade;
  const drawScale = (length, vertical) => {
    for (let i=0; i*step/10 <= length; i++) {
      const px = i*step/10;
      const tick = unit * (i%10 === 0 ? 9 : i%5 === 0 ? 6 : 3);
      svg('path', {d:vertical ? 'M0 '+px+'h-'+tick : 'M'+px+' 0v-'+tick}, rulers);
      if (i%10 === 0 && !(vertical && px===0)) {
        const label = svg('text', {
          x:px, y:-13*unit, 'text-anchor':'middle', 'font-size':'1em',
          style:'font-size:calc(var(--ruler-size) * '+unit+'px)'
        },rulers,px);
        if(vertical) label.setAttribute('transform','rotate(-90) translate('+(-2*px)+' 0)');
      }
    }
  };
  drawScale(width,false);
  drawScale(height,true);
  for(const x of [0,width]) for(const y of [0,height]){
    const a=unit*15*(x?-1:1), b=unit*15*(y?-1:1);
    svg('path',{d:'M'+x+' '+y+'h'+a+'M'+x+' '+y+'v'+b},registration);
  }
  svg('path',{d:'M-8 0H8M0-8V8',transform:'translate('+width/2+' '+height/2+') scale('+unit+')'},registration);
  scene.onpointermove = event => {
    const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(scene.getScreenCTM().inverse());
    byId('position').textContent = point.x>=0 && point.x<=width && point.y>=0 && point.y<=height
      ? 'X '+Math.round(point.x)+'   Y '+Math.round(point.y)+' px' : '';
  };
  byId('position').textContent='';
  scene.onpointerleave = () => byId('position').textContent='';
  return unit;
}

function showScan(data, source) {
  const {image, image_width: width, image_height: height, pixels_per_mm: scale, coins} = data;
  if (!image.startsWith('data:image/jpeg;base64,') || !(width > 0 && height > 0)) {
    throw new Error('The scanner returned an invalid preview.');
  }
  const unit = layoutStage(width,height);
  const preview = byId('preview');
  preview.setAttribute('href', data.preview);
  preview.setAttribute('width', width);
  preview.setAttribute('height', height);
  byId('download').href = image;
  if (scene.classList.contains('raw')) byId('guides').click();
  byId('filename').textContent = source ? source.name : 'Demo tray';
  byId('caption').textContent = width + ' × ' + height + ' px  /  ' + (scale ? scale + ' px/mm' : 'Uncalibrated');
  byId('count').textContent = data.coin_number;
  byId('amount').textContent = value(data.estimated_cents);
  byId('note').textContent = !coins.length ? 'No coins found. Check contrast and leave space around each coin.'
    : scale ? data.unknown_count + ' unmatched. Values are estimated from diameter alone.'
    : 'For euro estimates, select a coin you recognise, choose its value and scan again.';
  byId('unit').textContent = scale ? 'Diameter' : 'Radius';
  const buttons = byId('coins');
  const markers = byId('markers');
  buttons.replaceChildren();
  markers.replaceChildren();
  let active = null;
  const calibrate = byId('calibrate');
  const reference = byId('reference');
  calibrate.hidden = true;
  reference.onchange = () => {
    if (active === null || !reference.value || source !== form.elements.image.files[0]) return;
    const ppm = 2 * coins[active].radius / Number(reference.value);
    form.elements.pixels_per_mm.value = ppm.toFixed(4);
    byId('status').textContent = 'Scale set from coin #' + (active + 1) + '. Scan the same photo again for updated estimates.';
    form.querySelector('button[type=submit]').focus();
  };
  coins.forEach((coin, i) => {
    const measurement = scale ? coin.diameter_mm.toFixed(2) + ' mm' : coin.radius.toFixed(1) + ' px';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'coin';
    button.setAttribute('aria-pressed', 'false');
    const serial = String(i+1).padStart(2,'0');
    button.append(element('span', serial), element('span', measurement), element('span', value(coin.cents)));
    const group=svg('g',{transform:'translate('+coin.x+' '+coin.y+') scale('+unit+')'},markers);
    const r=coin.radius/unit+4;
    const ring=svg('circle',{r},group);
    const offset=-Math.min(.86*r,coin.x/unit-12,coin.y/unit-9);
    const badge=serial.length*8+9;
    svg('rect',{x:offset-badge/2,y:offset-9,width:badge,height:18,rx:1},group);
    svg('text',{x:offset,y:offset+4,'text-anchor':'middle','font-size':12},group,serial);
    svg('path',{d:'M-'+(r+8)+' 0h14M'+(r-6)+' 0h14M0 -'+(r+8)+'v14M0 '+(r-6)+'v14',class:'measure'},group);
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
      reference.value = '';
      byId('reference-label').textContent = 'Set scale using coin ' + serial;
    };
    ring.onclick = () => {
      button.click();
      button.scrollIntoView({block: 'nearest'});
    };
    buttons.append(button);
  });
  byId('result').hidden = false;
}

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
    const {measurements} = await request('/history');
    byId('history-count').textContent = measurements.length;
    const rows = byId('rows');
    rows.replaceChildren();
    for (const item of measurements) {
      const tr = document.createElement('tr');
      const cells = [new Date(item.timestamp).toLocaleString(), item.coin_number,
        item.unknown_count, value(item.estimated_cents)];
      tr.append(...cells.map(cell => element('td', cell)));
      rows.append(tr);
    }
    note.textContent = measurements.length ? '' : 'Your first uploaded scan will appear here.';
    byId('records').hidden = measurements.length === 0;
  } catch {
    note.textContent = 'Could not load recent scans.';
  }
}

async function scan(demo) {
  const status = byId('status');
  const actions = form.querySelectorAll('button');
  actions.forEach(button => button.disabled = true);
  status.textContent = 'Measuring coins…';
  status.classList.remove('error');
  try {
    const source = demo ? null : form.elements.image.files[0];
    const fields = new FormData(form);
    if (!fields.get('pixels_per_mm')) fields.delete('pixels_per_mm');
    const data = demo ? await request('/demo') : await request('/measure', {method: 'POST', body: fields});
    showScan(data, source);
    status.textContent = demo ? '' : 'Scan complete. Found ' + data.coin_number + ' coins.';
    if (!demo) await loadHistory();
  } catch (error) {
    status.textContent = error.message + (byId('result').hidden ? '' : ' The previous scan is still displayed.');
    status.classList.add('error');
  } finally {
    actions.forEach(button => button.disabled = false);
  }
}

form.onsubmit = event => {
  event.preventDefault();
  scan(false);
};
byId('demo').onclick = () => scan(true);
form.elements.image.onchange = () => {
  byId('source-name').textContent = form.elements.image.files[0]?.name || 'JPEG or PNG';
  byId('calibrate').hidden = true;
  byId('status').textContent = '';
  form.elements.pixels_per_mm.value = '';
};
loadHistory();
scan(true);
