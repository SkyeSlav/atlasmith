// Renderer tests: view dimensions, overlay-over-base compositing, and
// (when sharp is installed) a PNG write/read round-trip.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { create, fillRect } from '../src/canvas.js';
import { faceRect } from '../src/layout.js';
import {
  DEFAULT_SCALE,
  renderFront,
  renderBack,
  renderSide,
  renderThreeView,
  writePng,
} from '../src/render.js';

async function sharpAvailable() {
  try {
    await import('sharp');
    return true;
  } catch {
    return false;
  }
}

// A test skin: head front base red, head front overlay green, everything
// else transparent. Lets us check overlay-over-base drawing.
function testSkin() {
  const skin = create(64, 64);
  const base = faceRect('classic', 'head', 'base', 'front');
  fillRect(skin, base.x, base.y, base.w, base.h, '#ff0000');
  const over = faceRect('classic', 'head', 'overlay', 'front');
  fillRect(skin, over.x, over.y, over.w, over.h, '#00ff00');
  return skin;
}

test('render: front view dimensions (classic and slim)', () => {
  const skin = testSkin();
  const classic = renderFront(skin, 'classic');
  assert.equal(classic.width, (4 + 8 + 4) * DEFAULT_SCALE);
  assert.equal(classic.height, (8 + 12 + 12) * DEFAULT_SCALE);
  const slim = renderFront(skin, 'slim');
  assert.equal(slim.width, (3 + 8 + 3) * DEFAULT_SCALE);
  assert.equal(slim.height, (8 + 12 + 12) * DEFAULT_SCALE);
});

test('render: back and side views share the front dimensions', () => {
  const skin = testSkin();
  const front = renderFront(skin, 'classic');
  assert.equal(renderBack(skin, 'classic').width, front.width);
  assert.equal(renderSide(skin, 'classic').height, front.height);
});

test('render: overlay face draws over the base face', () => {
  const skin = testSkin();
  const front = renderFront(skin, 'classic');
  // Head front sits at x=4*scale, y=0 in the front view; its centre pixel
  // must be the overlay green, not the base red.
  const cx = 4 * DEFAULT_SCALE + 4 * DEFAULT_SCALE;
  const cy = 4 * DEFAULT_SCALE;
  const i = (cy * front.width + cx) * 4;
  assert.deepEqual(
    [front.data[i], front.data[i + 1], front.data[i + 2], front.data[i + 3]],
    [0, 255, 0, 255],
  );
});

test('render: pixels outside any face stay transparent', () => {
  const skin = testSkin();
  const front = renderFront(skin, 'classic');
  // Top-left corner of the front view is outside the head (arms are lower).
  const i = 0;
  assert.equal(front.data[i + 3], 0);
});

test('render: three-view is front | back | side with gaps', () => {
  const skin = testSkin();
  const three = renderThreeView(skin, 'classic');
  const single = renderFront(skin, 'classic');
  const gap = 2 * DEFAULT_SCALE;
  assert.equal(three.width, single.width * 3 + gap * 2);
  assert.equal(three.height, single.height);
});

test('render: PNG write/read round-trip (needs sharp)', async (t) => {
  if (!(await sharpAvailable())) {
    t.skip('sharp not installed');
    return;
  }
  const { default: sharp } = await import('sharp');
  const dir = mkdtempSync(path.join(tmpdir(), 'atlasmith-render-'));
  try {
    const out = path.join(dir, 'three.png');
    await writePng(renderThreeView(testSkin(), 'classic'), out);
    assert.ok(existsSync(out));
    const meta = await sharp(out).metadata();
    assert.equal(meta.width, (4 + 8 + 4) * DEFAULT_SCALE * 3 + 2 * DEFAULT_SCALE * 2);
    assert.equal(meta.format, 'png');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
