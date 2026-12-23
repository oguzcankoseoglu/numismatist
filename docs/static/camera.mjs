import { checkHeader, checkSize, measurements, findCircles } from './detector.mjs?v=97f9f804421c';

function detect({ data: pixels, width, height }) {
  if (typeof Worker === 'undefined') return findCircles(pixels, width, height);
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./scan-worker.mjs?v=97f9f804421c', import.meta.url), { type: 'module' });
    const finish = () => {
      clearTimeout(timer);
      worker.terminate();
    };
    const timer = setTimeout(() => {
      finish();
      reject(Error('Scan timed out. Use a smaller image.'));
    }, 12000);
    worker.onerror = () => {
      finish();
      reject(Error('Could not start the detector. Reload and retry.'));
    };
    worker.onmessage = ({ data }) => {
      finish();
      if (data.error) reject(Error(data.error));
      else resolve(data.circles);
    };
    worker.postMessage({ pixels, width, height }, [pixels.buffer]);
  });
}
async function load(file) {
  if (!file) {
    const res = await fetch('./tray.webp', { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw Error('The example photo is unavailable. Try your own photo.');
    return res.blob();
  }
  if (file.size > 8 * 1024 * 1024) throw Error('Choose a JPEG or PNG up to 8 MiB.');
  const bytes = await file.arrayBuffer();
  const type = checkHeader(bytes);
  return new Blob([bytes], { type });
}
function annotate(ctx, circles) {
  for (const [index, { x, y, radius: r }] of circles.entries()) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffc267';
    ctx.beginPath();
    ctx.arc(x, y, r + 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffc267';
    const w = index > 98 ? 30 : 24;
    const px = Math.max(w / 2, x - r * 0.7),
      py = Math.max(9, y - r * 0.7);
    ctx.fillRect(px - w / 2, py - 9, w, 18);
    ctx.fillStyle = '#161b1c';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(index + 1).padStart(2, '0'), px, py);
  }
}
export async function scanPhoto(file, scale) {
  const blob = await load(file);
  const image = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(() => {
    throw Error('Could not decode this photo. Try a JPEG or PNG.');
  });
  const { width, height } = image;
  const factor = Math.min(1, 1280 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  let ctx;
  try {
    checkSize(width, height);
    canvas.width = Math.round(width * factor);
    canvas.height = Math.round(height * factor);
    ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  } finally {
    image.close();
  }
  const circles = await detect(ctx.getImageData(0, 0, canvas.width, canvas.height));
  const data = measurements(circles, factor, file ? scale : 4);
  const preview = canvas.toDataURL('image/jpeg', 0.94);
  annotate(ctx, circles);
  return {
    ...data,
    image_width: width,
    image_height: height,
    preview,
    image: canvas.toDataURL('image/jpeg', 0.92),
    timestamp: new Date().toISOString(),
  };
}
