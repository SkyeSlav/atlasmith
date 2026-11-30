// Palette tests: the ~40-colour palette, small HSL ramp steps
// (real-skins report §2 G1/G7, §3 R1/R9), and the paint pipeline still
// validating 0/0 and deterministic.
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, hexToHsl, parseColor } from '../src/canvas.js';
import { ELFGIRL_PALETTE, ELFGIRL_RAMPS } from '../src/paint/palette.js';
import { get } from '../src/paint/index.js';
import { validateRgba, isValid } from '../src/validate.js';
import { SKIN_SIZE } from '../src/layout.js';

const distinct = [...new Set(Object.values(ELFGIRL_PALETTE).map((h) => h.toLowerCase()))];

function rgbDistance(a, b) {
  const [r1, g1, b1] = parseColor(a);
  const [r2, g2, b2] = parseColor(b);
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

test('palette: total distinct colours is ~40 (real median 41)', () => {
  assert.ok(
    distinct.length >= 35 && distinct.length <= 45,
    `palette has ${distinct.length} distinct colours: ${distinct.join(', ')}`,
  );
});

test('palette: no pure black or pure white', () => {
  for (const hex of distinct) {
    assert.notEqual(hex, '#000000', 'pure black in palette');
    assert.notEqual(hex, '#ffffff', 'pure white in palette');
  }
});

test('palette: measured base colours are kept', () => {
  assert.equal(ELFGIRL_PALETTE['hair-red'], '#a13b4c');
  assert.equal(ELFGIRL_PALETTE.skin, '#ffede6');
  assert.equal(ELFGIRL_PALETTE['eye-purple'], '#5a40b8');
  assert.equal(ELFGIRL_PALETTE.blouse, '#f2f2f2');
  assert.equal(ELFGIRL_PALETTE.skirt, '#0c0c0c');
});

test('palette: ramps have the expected lengths and every step is a palette colour', () => {
  const expected = { hair: 10, tips: 6, skin: 6, blouse: 5, dark: 5, eyes: 5 };
  const set = new Set(distinct);
  for (const [name, ramp] of Object.entries(ELFGIRL_RAMPS)) {
    assert.ok(Array.isArray(ramp), `${name} ramp is not an array`);
    assert.equal(ramp.length, expected[name], `${name} ramp has ${ramp.length} steps`);
    for (const hex of ramp) {
      assert.ok(set.has(hex.toLowerCase()), `${name} step ${hex} is not in the palette`);
    }
  }
});

test('palette: ramps run dark to light', () => {
  for (const [name, ramp] of Object.entries(ELFGIRL_RAMPS)) {
    const ls = ramp.map((hex) => hexToHsl(hex).l);
    for (let i = 1; i < ls.length; i++) {
      assert.ok(ls[i] > ls[i - 1], `${name}: lightness falls ${ls[i - 1]} -> ${ls[i]}`);
    }
  }
});

test('palette: ramp steps are small in RGB (hair/tips <=25, others <=20)', () => {
  const limits = { hair: 25, tips: 25, skin: 20, blouse: 20, dark: 20, eyes: 20 };
  for (const [name, ramp] of Object.entries(ELFGIRL_RAMPS)) {
    for (let i = 1; i < ramp.length; i++) {
      const d = rgbDistance(ramp[i - 1], ramp[i]);
      assert.ok(
        d <= limits[name],
        `${name} step ${i - 1} -> ${i} (${ramp[i - 1]} -> ${ramp[i]}) is ${d.toFixed(1)} RGB units`,
      );
    }
  }
});

test('palette: ramp steps are roughly even in lightness', () => {
  for (const [name, ramp] of Object.entries(ELFGIRL_RAMPS)) {
    const ls = ramp.map((hex) => Math.round(hexToHsl(hex).l * 10) / 10);
    const gaps = [];
    for (let i = 1; i < ls.length; i++) gaps.push(ls[i] - ls[i - 1]);
    const max = Math.max(...gaps);
    const min = Math.min(...gaps);
    assert.ok(
      max / min <= 2.5,
      `${name}: lightness gaps ${gaps.join(', ')} are uneven (ratio ${(max / min).toFixed(2)})`,
    );
  }
});

test('palette: hue shifts follow the report rule', () => {
  const { hair, eyes, skin } = ELFGIRL_RAMPS;
  // Hair shadow: hue toward purple (350 -> 346) and more saturated.
  assert.ok(hexToHsl(hair[1]).h < hexToHsl(hair[4]).h, 'hair shadow hue toward purple');
  assert.ok(hexToHsl(hair[1]).s > hexToHsl(hair[4]).s, 'hair shadow more saturated');
  // Hair lightest: hue toward yellow/orange (350 -> ~2).
  const hairHiH = hexToHsl(hair[9]).h;
  assert.ok(hairHiH < 30 || hairHiH > 330, 'hair lightest hue toward yellow');
  // Eye ramp: the purple hue is kept across all five shades.
  const eyeHues = eyes.map((hex) => hexToHsl(hex).h);
  for (const h of eyeHues) {
    assert.ok(
      Math.abs(h - hexToHsl(eyes[2]).h) <= 5,
      `eye hue drifts to ${h.toFixed(1)}`,
    );
  }
  // Skin ramp: same warm family, hue within a few degrees of base.
  assert.ok(
    Math.abs(hexToHsl(skin[5]).h - hexToHsl(skin[0]).h) <= 5,
    'skin ramp keeps the warm hue',
  );
  // Tips ramp: orange to yellow, hue rising from ~19 to ~50.
  const { tips } = ELFGIRL_RAMPS;
  assert.equal(tips[0], '#e86a2e');
  assert.equal(tips[5], '#fedb36');
  assert.ok(hexToHsl(tips[5]).h > hexToHsl(tips[0]).h, 'tips hue rises toward yellow');
});

test('palette: elfgirl still validates 0/0 and paints deterministically', () => {
  const paint = () => {
    const entry = get('elfgirl');
    const canvas = create(SKIN_SIZE, SKIN_SIZE);
    entry.paint(canvas, entry.palette);
    return canvas;
  };
  const a = paint();
  const b = paint();
  assert.ok(a.data.equals(b.data), 'two in-memory paints differ');
  const problems = validateRgba(a.data, 'slim');
  assert.deepEqual(problems, { transparentBase: [], opaqueWhitespace: [] });
  assert.equal(isValid(problems), true);
});
