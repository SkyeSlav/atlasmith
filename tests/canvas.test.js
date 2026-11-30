// Canvas tests: color shading, pixel ops, rect fill, blit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  create,
  parseColor,
  toHex,
  shade,
  faceColor,
  FACE_SHIFT,
  hexToHsl,
  shiftColor,
  mottleHash,
  mottlePick,
  setPixel,
  getPixel,
  fillRect,
  fill,
  blit,
} from '../src/canvas.js';

test('canvas: shade darkens and lightens by a fixed factor', () => {
  assert.equal(shade('#808080', 0.5), '#404040');
  assert.equal(shade('#808080', 2), '#ffffff');
  assert.equal(shade('#000000', 2), '#000000');
  assert.equal(shade('#ffffff', 0.5), '#808080');
  assert.equal(shade('#d5333a', 1), '#d5333a');
});

test('canvas: shade clamps at 0 and 255', () => {
  assert.equal(shade('#f0f0f0', 2), '#ffffff');
  assert.equal(shade('#101010', 0.1), '#020202');
});

test('canvas: shade is deterministic', () => {
  assert.equal(shade('#339e00', 0.88), shade('#339e00', 0.88));
});

test('canvas: faceColor follows the per-face HSL rule', () => {
  assert.equal(FACE_SHIFT.top, 1);
  assert.equal(FACE_SHIFT.front, 0);
  assert.equal(FACE_SHIFT.bottom, -2);
  assert.equal(faceColor('#808080', 'front'), '#808080');
  // Top is lightest, bottom darkest, sides and back one step down.
  const l = (hex) => hexToHsl(hex).l;
  const mid = '#808080';
  assert.ok(l(faceColor(mid, 'top')) > l(mid), 'top should lighten');
  assert.ok(l(faceColor(mid, 'right')) < l(mid), 'side should darken');
  assert.equal(faceColor(mid, 'right'), faceColor(mid, 'left'));
  assert.equal(faceColor(mid, 'right'), faceColor(mid, 'back'));
  assert.ok(l(faceColor(mid, 'bottom')) < l(faceColor(mid, 'right')), 'bottom darkest');
  assert.throws(() => faceColor('#808080', 'diagonal'), /unknown face/);
});

test('canvas: faceColor never yields pure black or pure white', () => {
  assert.notEqual(faceColor('#0c0c0c', 'bottom'), '#000000');
  assert.notEqual(faceColor('#ffffff', 'top'), '#ffffff');
  assert.notEqual(faceColor('#f2f2f2', 'top'), '#ffffff');
});

test('canvas: shiftColor steps in HSL, deterministically', () => {
  const shifted = shiftColor('#a13b4c', { dh: 10, ds: 12, dl: 24 });
  assert.equal(shifted, shiftColor('#a13b4c', { dh: 10, ds: 12, dl: 24 }));
  assert.equal(shifted, '#dc7a7a');
  // Darkening a red cools it toward purple and saturates it.
  const base = hexToHsl('#a13b4c');
  const dark = hexToHsl(shiftColor('#a13b4c', { dh: -4, ds: 13, dl: -11 }));
  assert.ok(dark.h < base.h, 'shadow hue toward purple');
  assert.ok(dark.s > base.s, 'shadow more saturated');
  assert.ok(dark.l < base.l, 'shadow darker');
});

test('canvas: mottleHash is deterministic and in range', () => {
  assert.equal(mottleHash(3, 5), mottleHash(3, 5));
  assert.equal(mottleHash(3, 5), (3 * 13 + 5 * 7) % 100);
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 12; y++) {
      const h = mottleHash(x, y);
      assert.ok(h >= 0 && h < 100, `hash ${h} out of range at (${x}, ${y})`);
    }
  }
});

test('canvas: mottlePick mixes ~60% base, ~25% shadow, ~15% light', () => {
  const shades = ['#ffffff', '#808080', '#404040', '#202020'];
  const counts = { light: 0, base: 0, shadow: 0, deep: 0 };
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 8; x++) {
      const picked = mottlePick(shades, x, y);
      if (picked === shades[0]) counts.light++;
      else if (picked === shades[1]) counts.base++;
      else if (picked === shades[2]) counts.shadow++;
      else if (picked === shades[3]) counts.deep++;
      else assert.fail(`mottlePick returned ${picked}, not a list member`);
    }
  }
  const n = 8 * 12;
  const pct = (c) => (100 * c) / n;
  assert.ok(pct(counts.base) >= 50 && pct(counts.base) <= 70, `base ${pct(counts.base)}%`);
  assert.ok(pct(counts.light) >= 10 && pct(counts.light) <= 25, `light ${pct(counts.light)}%`);
  assert.ok(pct(counts.shadow) >= 10 && pct(counts.shadow) <= 30, `shadow ${pct(counts.shadow)}%`);
  assert.ok(pct(counts.deep) <= 10, `deep ${pct(counts.deep)}%`);
});

test('canvas: mottlePick has no vertical stripes', () => {
  const shades = ['#ffffff', '#808080', '#404040', '#202020'];
  // Varying y must change the pick for every fixed x (and vice versa)
  // on a face-sized 8x12 grid, or the mottle would read as columns.
  // Narrow limbs (3-4 wide) can still have a single-shade row of 3-4
  // pixels; that is not a visible band, so the test only covers 8-wide.
  for (let x = 0; x < 8; x++) {
    const column = new Set();
    for (let y = 0; y < 12; y++) column.add(mottlePick(shades, x, y));
    assert.ok(column.size >= 2, `column x=${x} is a single shade`);
  }
  for (let y = 0; y < 12; y++) {
    const row = new Set();
    for (let x = 0; x < 8; x++) row.add(mottlePick(shades, x, y));
    assert.ok(row.size >= 2, `row y=${y} is a single shade`);
  }
});

test('canvas: mottlePick needs a 4-shade list', () => {
  assert.throws(() => mottlePick(['#ffffff', '#808080'], 0, 0), /4-shade list/);
  assert.throws(() => mottlePick('not a list', 0, 0), /4-shade list/);
});

test('canvas: parseColor and toHex round-trip', () => {
  assert.deepEqual(parseColor('#d5333a'), [0xd5, 0x33, 0x3a, 255]);
  assert.deepEqual(parseColor([1, 2, 3]), [1, 2, 3, 255]);
  assert.equal(toHex(0xd5, 0x33, 0x3a), '#d5333a');
  assert.throws(() => parseColor('red'), /bad color/);
});

test('canvas: setPixel/getPixel round-trip', () => {
  const c = create(4, 4);
  setPixel(c, 1, 2, '#ff0000');
  assert.deepEqual(getPixel(c, 1, 2), [255, 0, 0, 255]);
  assert.deepEqual(getPixel(c, 0, 0), [0, 0, 0, 0]);
  assert.throws(() => setPixel(c, 4, 0, '#ff0000'), /outside/);
});

test('canvas: fill paints everything, fillRect clips at edges', () => {
  const c = create(4, 4);
  fill(c, '#112233');
  assert.deepEqual(getPixel(c, 3, 3), [0x11, 0x22, 0x33, 255]);
  fillRect(c, 2, 2, 10, 10, '#ffffff');
  assert.deepEqual(getPixel(c, 3, 3), [255, 255, 255, 255]);
  assert.deepEqual(getPixel(c, 0, 0), [0x11, 0x22, 0x33, 255]);
});

test('canvas: blit copies opaque pixels only', () => {
  const dst = create(4, 4);
  fill(dst, '#000000');
  const src = create(2, 2);
  setPixel(src, 0, 0, '#ff0000');
  // (1, 0) stays transparent in src.
  setPixel(src, 0, 1, [0, 255, 0, 128]);
  blit(dst, src, 1, 1);
  assert.deepEqual(getPixel(dst, 1, 1), [255, 0, 0, 255]);
  assert.deepEqual(getPixel(dst, 2, 1), [0, 0, 0, 255]);
  assert.deepEqual(getPixel(dst, 1, 2), [0, 255, 0, 128]);
});
