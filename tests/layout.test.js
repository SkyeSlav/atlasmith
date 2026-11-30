// Layout tests: every face rect must sit inside the 64x64 grid, and the
// used-grid must agree exactly with the face rects.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SKIN_SIZE,
  parts,
  faceRects,
  faceRect,
  usedGrid,
} from '../src/layout.js';

for (const variant of ['classic', 'slim']) {
  test(`layout: all face rects inside 64x64 (${variant})`, () => {
    for (const r of faceRects(variant, 'both')) {
      assert.ok(r.x >= 0 && r.y >= 0, `${r.part}/${r.layer}/${r.face} starts negative`);
      assert.ok(r.w > 0 && r.h > 0, `${r.part}/${r.layer}/${r.face} has no area`);
      assert.ok(
        r.x + r.w <= SKIN_SIZE && r.y + r.h <= SKIN_SIZE,
        `${r.part}/${r.layer}/${r.face} escapes the grid`,
      );
    }
  });

  test(`layout: usedGrid matches faceRects (${variant})`, () => {
    const grid = usedGrid(variant, 'both');
    // Count true cells two ways: from the grid, and from rect areas.
    let fromGrid = 0;
    for (const row of grid) for (const cell of row) if (cell) fromGrid++;
    let fromRects = 0;
    const seen = new Set();
    for (const r of faceRects(variant, 'both')) {
      fromRects += r.w * r.h;
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          const key = `${x},${y}`;
          assert.ok(!seen.has(key), `face rects overlap at (${x}, ${y})`);
          seen.add(key);
        }
      }
    }
    assert.equal(fromGrid, fromRects);
  });

  test(`layout: base and overlay grids do not overlap (${variant})`, () => {
    const base = usedGrid(variant, 'base');
    const overlay = usedGrid(variant, 'overlay');
    for (let y = 0; y < SKIN_SIZE; y++) {
      for (let x = 0; x < SKIN_SIZE; x++) {
        assert.ok(!(base[y][x] && overlay[y][x]), `layers overlap at (${x}, ${y})`);
      }
    }
  });
}

test('layout: known anchor rects (classic)', () => {
  assert.deepEqual(faceRect('classic', 'head', 'base', 'front'), {
    part: 'head',
    layer: 'base',
    face: 'front',
    x: 8,
    y: 8,
    w: 8,
    h: 8,
  });
  assert.deepEqual(faceRect('classic', 'body', 'base', 'front'), {
    part: 'body',
    layer: 'base',
    face: 'front',
    x: 20,
    y: 20,
    w: 8,
    h: 12,
  });
  assert.deepEqual(faceRect('classic', 'rightLeg', 'base', 'front'), {
    part: 'rightLeg',
    layer: 'base',
    face: 'front',
    x: 4,
    y: 20,
    w: 4,
    h: 12,
  });
});

test('layout: slim arms are 3px wide, classic arms are 4px', () => {
  assert.equal(parts('slim').rightArm.dims.w, 3);
  assert.equal(parts('slim').leftArm.dims.w, 3);
  assert.equal(parts('classic').rightArm.dims.w, 4);
  assert.equal(parts('classic').leftArm.dims.w, 4);
  // Slim arm front faces are 3 wide; leg fronts stay 4 wide.
  assert.equal(faceRect('slim', 'rightArm', 'base', 'front').w, 3);
  assert.equal(faceRect('slim', 'rightLeg', 'base', 'front').w, 4);
});

test('layout: unknown variant and part throw', () => {
  assert.throws(() => parts('wide'), /unknown variant/);
  assert.throws(() => faceRect('classic', 'cape', 'base', 'front'), /unknown part/);
});
