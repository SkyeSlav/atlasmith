// Validator tests: a synthetic valid skin scores 0/0; a deliberately
// broken one reports exactly the pixels that are wrong.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SKIN_SIZE, usedGrid } from '../src/layout.js';
import { validateRgba, isValid } from '../src/validate.js';

// A fully valid skin: base pixels opaque, everything else transparent.
function validSkinData(variant = 'classic') {
  const data = Buffer.alloc(SKIN_SIZE * SKIN_SIZE * 4, 0);
  const base = usedGrid(variant, 'base');
  for (let y = 0; y < SKIN_SIZE; y++) {
    for (let x = 0; x < SKIN_SIZE; x++) {
      if (base[y][x]) {
        const i = (y * SKIN_SIZE + x) * 4;
        data[i] = 200;
        data[i + 1] = 100;
        data[i + 2] = 50;
        data[i + 3] = 255;
      }
    }
  }
  return data;
}

test('validate: synthetic valid skin is 0/0 (classic and slim)', () => {
  for (const variant of ['classic', 'slim']) {
    const problems = validateRgba(validSkinData(variant), variant);
    assert.deepEqual(problems, { transparentBase: [], opaqueWhitespace: [] });
    assert.equal(isValid(problems), true);
  }
});

test('validate: one transparent base pixel is reported', () => {
  const data = validSkinData('classic');
  // Head front top-left is a base pixel at (8, 8).
  const i = (8 * SKIN_SIZE + 8) * 4 + 3;
  data[i] = 0;
  const problems = validateRgba(data, 'classic');
  assert.deepEqual(problems.transparentBase, [[8, 8, 0]]);
  assert.deepEqual(problems.opaqueWhitespace, []);
  assert.equal(isValid(problems), false);
});

test('validate: one opaque whitespace pixel is reported', () => {
  const data = validSkinData('classic');
  // (0, 0) belongs to no face in either variant.
  const i = (0 * SKIN_SIZE + 0) * 4;
  data[i] = 1;
  data[i + 1] = 2;
  data[i + 2] = 3;
  data[i + 3] = 255;
  const problems = validateRgba(data, 'classic');
  assert.deepEqual(problems.transparentBase, []);
  assert.deepEqual(problems.opaqueWhitespace, [[0, 0, 255]]);
});

test('validate: semi-transparent base pixel counts (alpha < 255)', () => {
  const data = validSkinData('classic');
  const i = (8 * SKIN_SIZE + 8) * 4 + 3;
  data[i] = 254;
  const problems = validateRgba(data, 'classic');
  assert.deepEqual(problems.transparentBase, [[8, 8, 254]]);
});

test('validate: overlay pixels may be transparent (only base is gated)', () => {
  // A valid skin leaves overlay transparent; that must not count.
  const problems = validateRgba(validSkinData('classic'), 'classic');
  assert.equal(problems.transparentBase.length, 0);
});

test('validate: short buffer throws', () => {
  assert.throws(() => validateRgba(Buffer.alloc(10)), /RGBA bytes/);
});
