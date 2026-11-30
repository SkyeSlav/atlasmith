// Palette tests: the 15-colour cap, HSL ramp discipline (report §2, §7),
// and the paint pipeline still validating 0/0 and deterministic.
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, hexToHsl } from '../src/canvas.js';
import { ELFGIRL_PALETTE, ELFGIRL_RAMPS } from '../src/paint/palette.js';
import { get } from '../src/paint/index.js';
import { validateRgba, isValid } from '../src/validate.js';
import { SKIN_SIZE } from '../src/layout.js';

const distinct = [...new Set(Object.values(ELFGIRL_PALETTE).map((h) => h.toLowerCase()))];

test('palette: at most 15 distinct colours', () => {
  assert.ok(
    distinct.length <= 15,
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

test('palette: every ramp slot is a palette colour', () => {
  const set = new Set(distinct);
  for (const [name, ramp] of Object.entries(ELFGIRL_RAMPS)) {
    assert.deepEqual(Object.keys(ramp).sort(), ['base', 'deep', 'highlight', 'shadow']);
    for (const [slot, hex] of Object.entries(ramp)) {
      assert.ok(set.has(hex.toLowerCase()), `${name}.${slot} ${hex} is not in the palette`);
    }
  }
});

test('palette: ramps run light to dark', () => {
  for (const [name, ramp] of Object.entries(ELFGIRL_RAMPS)) {
    const ls = ['highlight', 'base', 'shadow', 'deep'].map((s) => hexToHsl(ramp[s]).l);
    for (let i = 1; i < ls.length; i++) {
      assert.ok(ls[i] <= ls[i - 1], `${name}: lightness rises ${ls[i - 1]} -> ${ls[i]}`);
    }
    assert.ok(ls[0] > ls[3], `${name}: highlight not lighter than deep`);
  }
});

test('palette: ramp steps are roughly even in lightness', () => {
  for (const [name, ramp] of Object.entries(ELFGIRL_RAMPS)) {
    // Distinct lightness values only: aliased slots (deep reusing
    // shadow, etc.) are one step, not two.
    const ls = [
      ...new Set(
        ['highlight', 'base', 'shadow', 'deep'].map((s) => Math.round(hexToHsl(ramp[s]).l * 10) / 10),
      ),
    ];
    if (ls.length < 3) continue;
    const gaps = [];
    for (let i = 1; i < ls.length; i++) gaps.push(ls[i - 1] - ls[i]);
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
  assert.ok(hexToHsl(hair.shadow).h < hexToHsl(hair.base).h, 'hair shadow hue toward purple');
  assert.ok(hexToHsl(hair.shadow).s > hexToHsl(hair.base).s, 'hair shadow more saturated');
  // Hair highlight: hue toward yellow/orange (350 -> 0).
  const hairHiH = hexToHsl(hair.highlight).h;
  assert.ok(hairHiH < 30 || hairHiH > 330, 'hair highlight hue toward yellow');
  // Eye highlight: purple toward red (253 -> 283), the warm side for purple.
  assert.ok(hexToHsl(eyes.highlight).h > hexToHsl(eyes.base).h, 'eye highlight hue toward red');
  // Skin shadow: same warm family, darker (hue within a few degrees of base).
  assert.ok(
    Math.abs(hexToHsl(skin.shadow).h - hexToHsl(skin.base).h) <= 5,
    'skin shadow keeps the warm hue',
  );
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
