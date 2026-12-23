import test from 'node:test';
import assert from 'node:assert/strict';
import { findCircles, measurements, checkHeader, checkSize } from './docs/static/detector.mjs';
import { addTray, reconcile, quantity, parseEuro, toCSV } from './docs/static/money.mjs';

test('German or English decimal separator and exact integer cent accounting', () => {
  assert.equal(parseEuro('3,5'), 350);
  assert.equal(parseEuro('0.01'), 1);
  assert.equal(parseEuro(''), null);
  const tray = addTray({ 5000: '2', 2000: '1' }, [200, 50, 10, 5, 100, 20, 0]);
  const count = reconcile(tray, '124,00', '20.00');
  assert.equal(count.coins, 385);
  assert.equal(count.notes, 12000);
  assert.equal(count.total, 12385);
  assert.equal(count.difference, -15);
  assert.equal(count.removable, 10385);
  assert.equal(reconcile(tray, '123.85', '').difference, 0);
  assert.equal(reconcile(tray, '120.00', '').difference, 385);
  assert.equal(reconcile(tray, '', '').difference, null);
  assert.equal(reconcile(tray, '', '').removable, null);
  assert.match(toCSV(count, false), /difference,,,-15\r\n/);
  assert.match(toCSV(count, true), /includes_demo,,1,/);
});

test('reject ambiguous amounts and quantities, unresolved coins and an excessive float', () => {
  for (const n of [
    '10,000',
    '-0.01',
    '1e2',
    '1.000,00',
    '0.001',
    'non-numeric',
    '€2',
    '.1',
    '1,',
  ]) {
    assert.throws(() => parseEuro(n));
  }
  for (const n of ['-2', '1.1', '100000', 'e', '+1', '1 0']) assert.throws(() => quantity(n));
  assert.throws(() => addTray({}, [null, 1]));
  assert.throws(() => addTray({}, [500]));
  assert.throws(() => addTray({ 1: 99999 }, [1]));
  assert.throws(() => reconcile({ 1: 99 }, '', '1'));
  const prior = { 200: 3 };
  assert.deepEqual(addTray(prior, [200, 200])[200], 5);
  assert.equal(prior[200], 3);
});

test('size checks run before decoding and before detector allocation', () => {
  assert.throws(() => checkHeader(new ArrayBuffer(16)));
  assert.throws(() => checkHeader(new Uint8Array([255, 216, 255, 255, 255, 255, 255]).buffer));
  assert.throws(() => checkSize(10000, 10000));
  assert.throws(() => checkSize(80, 5000));
  assert.throws(() => findCircles(new Uint8Array(0), 100, 100));
  const png = new DataView(new ArrayBuffer(33));
  [0x89504e47, 0x0d0a1a0a, 13, 0x49484452, 4000, 3000].forEach((value, i) =>
    png.setUint32(i * 4, value),
  );
  assert.equal(checkHeader(png.buffer), 'image/png');
  png.setUint32(16, 12000);
  assert.throws(() => checkHeader(png.buffer));
  const jpeg = new Uint8Array([255, 216, 255, 192, 0, 8, 8, 0, 60, 0, 80, 1]);
  assert.equal(checkHeader(jpeg.buffer), 'image/jpeg');
});

test('separated circles with a recessed centre survive, clipped pieces and squares stay out', () => {
  const width = 400,
    height = 200;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const radial = Math.hypot(x - 70, y - 100);
      if (
        (radial < 45 && radial > 18) ||
        Math.hypot(x - 175, y - 85) < 32 ||
        Math.hypot(x - 394, y - 90) < 30 ||
        (x > 265 && x < 330 && y > 65 && y < 130)
      )
        pixels[(y * width + x) * 4] = 200;
    }
  const found = findCircles(pixels, width, height);
  assert.equal(found.length, 2);
  assert.ok(Math.abs(found[0].x - 175) < 1);
  assert.ok(Math.abs(found[1].radius - 45) < 1);
  const unscaled = measurements(found, 0.5, null);
  assert.equal(unscaled.coins[1].x, 140);
  assert.equal(unscaled.estimated_cents, null);
  const measured = measurements(found, 0.5, (4 * found[1].radius) / 25.75);
  assert.equal(measured.coins[1].cents, 200);
  assert.throws(() => measurements(found, 1, Infinity));
});

test('all eight euro sizes and unmatched objects are accounted for separately', () => {
  const pieces = [16.25, 18.75, 21.25, 19.75, 22.25, 24.25, 23.25, 25.75, 29].map((d, i) => ({
    x: i * 80,
    y: 50,
    radius: d * 2,
  }));
  const result = measurements(pieces, 1, 4);
  assert.deepEqual(
    result.coins.map((c) => c.cents),
    [1, 2, 5, 10, 20, 50, 100, 200, null],
  );
  assert.equal(result.unknown_count, 1);
  assert.equal(result.estimated_cents, 388);
});
