// An independent, bounded browser implementation of the overhead tray detector.
// All coordinates are mapped back to oriented photo pixels before export.
export const diameters = new Map([
  [1, 16.25],
  [2, 18.75],
  [5, 21.25],
  [10, 19.75],
  [20, 22.25],
  [50, 24.25],
  [100, 23.25],
  [200, 25.75],
]);

export function checkSize(width, height) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width * height > 16_000_000 ||
    Math.min(width, height) < 32
  )
    throw Error('Use a photo of at most 16 MP and at least 32 px per side.');
  if ((Math.min(width, height) * 1280) / Math.max(width, height) < 32)
    throw Error('Use a less panoramic photo with space around each coin.');
}

// Check the encoded dimensions before asking the platform to allocate a bitmap.
// Only native JPEG/PNG decoders are used for user files, never HTML or SVG.
export function checkHeader(buffer) {
  const b = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (!b.length || b.length > 8 * 1024 * 1024) throw Error('Choose a photo up to 8 MiB.');
  if (
    b.length >= 33 &&
    view.getUint32(0) === 0x89504e47 &&
    view.getUint32(4) === 0x0d0a1a0a &&
    view.getUint32(8) === 13 &&
    view.getUint32(12) === 0x49484452
  ) {
    checkSize(view.getUint32(16), view.getUint32(20));
    return 'image/png';
  }
  if (b[0] === 255 && b[1] === 216) {
    let i = 2;
    while (i + 4 < b.length && b[i] === 255) {
      while (b[i] === 255) i++;
      if (i + 3 > b.length) break;
      const marker = b[i++];
      if (marker === 0xda || marker === 0xd9) break;
      const length = view.getUint16(i);
      if (length < 2 || i + length > b.length) break;
      if ([0xc0, 0xc1, 0xc2].includes(marker) && length >= 8) {
        checkSize(view.getUint16(i + 5), view.getUint16(i + 3));
        return 'image/jpeg';
      }
      i += length;
    }
  }
  throw Error('Use a readable JPEG or PNG photograph.');
}

function background(rgba, w, h) {
  const rgb = [[], [], []];
  const sample = (i) => {
    for (let c = 0; c < 3; c++) rgb[c].push(rgba[i * 4 + c]);
  };
  for (let x = 0; x < w; x++) {
    sample(x);
    sample(w * (h - 1) + x);
  }
  for (let y = 1; y < h - 1; y++) {
    sample(y * w);
    sample(y * w + w - 1);
  }
  return rgb.map((a) => a.sort((x, y) => x - y)[a.length >> 1]);
}

function contrast(rgba, w, h) {
  const [r, g, b] = background(rgba, w, h);
  const n = w * h;
  const raw = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * 4;
    raw[i] =
      Math.max(Math.abs(rgba[p] - r), Math.abs(rgba[p + 1] - g), Math.abs(rgba[p + 2] - b)) >= 42
        ? 1
        : 0;
  }
  // 5x5 majority filter via rolling column sums. Leave the outside border
  // intact so that objects cut off by a photo edge are rejected.
  const mask = raw.slice();
  const columns = new Uint8Array(w);
  for (let i = 0; i < w * 4; i++) columns[i % w] += raw[i];
  for (let y = 2; y < h - 2; y++) {
    let sum = 0;
    for (let x = 0; x < w; x++) {
      columns[x] += raw[(y + 2) * w + x];
      sum += columns[x];
      if (x >= 5) sum -= columns[x - 5];
      if (x >= 4) mask[y * w + x - 2] = sum >= 13 ? 1 : 0;
    }
    for (let x = 0; x < w; x++) columns[x] -= raw[(y - 2) * w + x];
  }
  return mask;
}

export function findCircles(rgba, w, h) {
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 32 ||
    h < 32 ||
    w > 1280 ||
    h > 1280 ||
    rgba.length !== 4 * w * h
  )
    throw Error('Invalid analysis dimensions.');
  const mask = contrast(rgba, w, h),
    queue = new Uint32Array(w * h),
    found = [];
  // Visit outside background first. Interior shadows, inscriptions and relief
  // are included in the coin footprint even when they match the background.
  let end = 0;
  function push(i) {
    if (mask[i] === 0) {
      mask[i] = 2;
      queue[end++] = i;
    }
  }
  for (let x = 0; x < w; x++) {
    push(x);
    push(w * (h - 1) + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push((y + 1) * w - 1);
  }
  for (let head = 0; head < end; head++) {
    const i = queue[head],
      x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < mask.length - w) push(i + w);
  }
  function mark(i) {
    if (mask[i] < 2) {
      mask[i] = 3;
      queue[end++] = i;
    }
  }
  for (let start = 0; start < mask.length; start++) {
    if (mask[start] >= 2) continue;
    end = 0;
    mark(start);
    let left = w,
      top = h,
      right = 0,
      bottom = 0,
      sx = 0,
      sy = 0;
    for (let head = 0; head < end; head++) {
      const i = queue[head],
        x = i % w,
        y = Math.floor(i / w);
      sx += x;
      sy += y;
      left = Math.min(x, left);
      right = Math.max(x, right);
      top = Math.min(y, top);
      bottom = Math.max(y, bottom);
      if (x > 0) mark(i - 1);
      if (x < w - 1) mark(i + 1);
      if (y > 0) mark(i - w);
      if (y < h - 1) mark(i + w);
    }
    const width = right - left + 1,
      height = bottom - top + 1,
      fill = end / (width * height);
    if (
      !top ||
      !left ||
      right === w - 1 ||
      bottom === h - 1 ||
      Math.min(width, height) < 20 ||
      Math.min(width, height) / Math.max(width, height) < 0.9 ||
      fill < 0.695 ||
      fill > 0.88
    )
      continue;
    const x = sx / end,
      y = sy / end,
      radius = Math.sqrt(end / Math.PI);
    let outliers = 0;
    for (let i = 0; i < end; i++) {
      const dx = (queue[i] % w) - x,
        dy = Math.floor(queue[i] / w) - y;
      if (dx * dx + dy * dy > (radius * 1.04) ** 2) outliers++;
    }
    if (outliers / end > 0.01) continue;
    found.push({ x, y, radius });
    if (found.length > 300)
      throw Error('Split the tray into smaller batches of at most 300 coins.');
  }
  return found.sort((a, b) => a.y - b.y || a.x - b.x);
}

export function measurements(circles, factor, scale) {
  if (scale !== null && (!Number.isFinite(scale) || scale < 0.01 || scale > 10_000))
    throw Error('Scale must be between 0.01 and 10000 px/mm.');
  const original = (n) => +(n / factor).toFixed(2);
  const coins = circles.map(({ x, y, radius }) => {
    const diameter = scale === null ? null : (2 * radius) / (factor * scale);
    let cents = null;
    if (diameter !== null)
      for (const [amount, nominal] of diameters)
        if (Math.abs(diameter - nominal) <= 0.3) {
          cents = amount;
          break;
        }
    return {
      x: original(x),
      y: original(y),
      radius: original(radius),
      diameter_mm: diameter === null ? null : +diameter.toFixed(3),
      cents,
    };
  });
  return {
    coins,
    coin_number: coins.length,
    pixels_per_mm: scale,
    unknown_count: coins.filter((c) => c.cents === null).length,
    estimated_cents: scale === null ? null : coins.reduce((total, c) => total + (c.cents ?? 0), 0),
  };
}
