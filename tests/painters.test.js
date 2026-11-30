// Painter tests: registry, validator gate, determinism, palette
// discipline, and the CLI paint path (needs sharp for PNG output).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { create, faceColor } from '../src/canvas.js';
import { get, list } from '../src/paint/index.js';
import { ELFGIRL_PALETTE } from '../src/paint/palette.js';
import { validateRgba, isValid } from '../src/validate.js';
import { SKIN_SIZE } from '../src/layout.js';

const CLI = fileURLToPath(new URL('../src/paint.js', import.meta.url));

async function sharpAvailable() {
  try {
    await import('sharp');
    return true;
  } catch {
    return false;
  }
}

// Every color a painter may emit: a palette swatch, or that swatch shaded
// by the per-face HSL rule. Anything else is a stray literal.
function allowedColors(palette) {
  const set = new Set();
  for (const hex of Object.values(palette)) {
    set.add(hex.toLowerCase());
    for (const face of ['top', 'front', 'right', 'left', 'back', 'bottom']) {
      set.add(faceColor(hex, face));
    }
  }
  return set;
}

function paintElfgirl() {
  const entry = get('elfgirl');
  const canvas = create(SKIN_SIZE, SKIN_SIZE);
  entry.paint(canvas, entry.palette);
  return { entry, canvas };
}

test('painters: registry lists elfgirl (slim)', () => {
  assert.deepEqual(list(), ['elfgirl']);
  const entry = get('elfgirl');
  assert.equal(entry.variant, 'slim');
  assert.equal(typeof entry.paint, 'function');
  assert.deepEqual(entry.palette, ELFGIRL_PALETTE);
});

test('painters: unknown character throws with the available list', () => {
  assert.throws(() => get('fixive'), /Unknown character "fixive"/);
  assert.throws(() => get('fixive'), /Available painters: elfgirl/);
});

test('painters: elfgirl passes the validator gate (0/0)', () => {
  const { canvas } = paintElfgirl();
  const problems = validateRgba(canvas.data, 'slim');
  assert.deepEqual(problems, { transparentBase: [], opaqueWhitespace: [] });
  assert.equal(isValid(problems), true);
});

test('painters: elfgirl is deterministic in memory', () => {
  const a = paintElfgirl().canvas;
  const b = paintElfgirl().canvas;
  assert.ok(a.data.equals(b.data));
});

test('painters: elfgirl uses only palette colors and their shades', () => {
  const { canvas } = paintElfgirl();
  const allowed = allowedColors(ELFGIRL_PALETTE);
  const seen = new Set();
  for (let i = 0; i < canvas.data.length; i += 4) {
    if (canvas.data[i + 3] === 0) continue;
    const hex = `#${canvas.data[i].toString(16).padStart(2, '0')}${canvas.data[i + 1].toString(16).padStart(2, '0')}${canvas.data[i + 2].toString(16).padStart(2, '0')}`;
    seen.add(hex);
  }
  for (const hex of seen) {
    assert.ok(allowed.has(hex), `color ${hex} is not a palette color or a shaded derivative`);
  }
  // Spot-check that the painter actually used the signature swatches:
  // the measured eye purple, the hair red, and the gradient yellow tips.
  assert.ok(seen.has('#5a40b8'));
  assert.ok(seen.has('#a13b4c'));
  assert.ok([...seen].some((h) => h === faceColor('#fedb36', 'back')));
});

test('painters: elfgirl face matches the reference face map', () => {
  const { canvas } = paintElfgirl();
  // Head base front is at atlas (8, 8); the face is painted raw, so the
  // pixels must equal the palette values the face map keys resolve to.
  // (Rebuilt palette, step 1: the eye darks are the shared darkest
  // neutral, the light eye is the HSL-derived ramp highlight.)
  // (Rewritten face, step 2: the report's fixed row map — fringe rows
  // 1-2, forehead row 3 with strand dips, brows row 4, Large 2x2 eyes
  // rows 5-6 with blush, mouth row 7, lighter chin row 8.)
  const expected = [
    ['#832138', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#832138'],
    ['#832138', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#832138'],
    ['#ffded2', '#ffded2', '#a13b4c', '#ffded2', '#ffded2', '#a13b4c', '#ffded2', '#ffded2'],
    ['#ffede6', '#832138', '#832138', '#ffede6', '#ffede6', '#832138', '#832138', '#ffede6'],
    ['#ffede6', '#fffdfd', '#5a40b8', '#ffede6', '#ffede6', '#5a40b8', '#fffdfd', '#ffede6'],
    ['#f7c4b1', '#5a40b8', '#bd8fcf', '#ffede6', '#ffede6', '#bd8fcf', '#5a40b8', '#f7c4b1'],
    ['#ffede6', '#ffede6', '#ffede6', '#f7c4b1', '#f7c4b1', '#ffede6', '#ffede6', '#ffede6'],
    ['#ffede6', '#ffede6', '#ffede6', '#fffdfd', '#fffdfd', '#ffede6', '#ffede6', '#ffede6'],
  ];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const i = ((8 + y) * SKIN_SIZE + (8 + x)) * 4;
      const hex = `#${canvas.data[i].toString(16).padStart(2, '0')}${canvas.data[i + 1].toString(16).padStart(2, '0')}${canvas.data[i + 2].toString(16).padStart(2, '0')}`;
      assert.equal(hex, expected[y][x], `face pixel (${x}, ${y})`);
      assert.equal(canvas.data[i + 3], 255);
    }
  }
});

test('painters: elfgirl hair gradient ends in yellow tips', () => {
  const { canvas } = paintElfgirl();
  // Head base back, bottom row (atlas y15): yellow shaded by the back
  // face step (-1 HSL step).
  const i = (15 * SKIN_SIZE + 24) * 4;
  const hex = `#${canvas.data[i].toString(16).padStart(2, '0')}${canvas.data[i + 1].toString(16).padStart(2, '0')}${canvas.data[i + 2].toString(16).padStart(2, '0')}`;
  assert.equal(hex, faceColor('#fedb36', 'back'));
});

test('painters: elfgirl face has no dither (report §3.3)', () => {
  const { canvas } = paintElfgirl();
  // The face area (head base front rows 3-7: brows, eyes, mouth, chin)
  // must contain no perfect 2x2 checkerboard of two colours: under
  // ~32px a checkerboard reads as a feature, not a tone, so faces are
  // never dithered. Hair and large cloth faces may bridge; the face
  // may not.
  const hexAt = (x, y) => {
    const i = ((8 + y) * SKIN_SIZE + (8 + x)) * 4;
    return `#${canvas.data[i].toString(16).padStart(2, '0')}${canvas.data[i + 1].toString(16).padStart(2, '0')}${canvas.data[i + 2].toString(16).padStart(2, '0')}`;
  };
  for (let y = 3; y < 7; y++) {
    for (let x = 0; x < 7; x++) {
      const a = hexAt(x, y);
      const b = hexAt(x + 1, y);
      const c = hexAt(x, y + 1);
      const d = hexAt(x + 1, y + 1);
      assert.ok(
        !(a === d && b === c && a !== b),
        `face dither at 2x2 block (${x}, ${y}): ${a}/${b} over ${c}/${d}`,
      );
    }
  }
});

test('painters: face opening stays clear in the middle of the overlay front', () => {
  const { canvas } = paintElfgirl();
  // Head overlay front is at atlas (40, 8). The middle (local x=2-5,
  // rows 2-7) must be transparent so the base face shows through, with
  // one exception: the overlay fringe hangs 1 row lower than the base
  // fringe (report §4.3), so the two drip pixels at local (2, 2) and
  // (5, 2) are painted hair. The bangs (rows 0-1) and the hair frame at
  // the edges are painted.
  for (let y = 10; y <= 15; y++) {
    for (let x = 42; x <= 45; x++) {
      const i = (y * SKIN_SIZE + x) * 4 + 3;
      const isDrip = y === 10 && (x === 42 || x === 45);
      assert.equal(
        canvas.data[i],
        isDrip ? 255 : 0,
        `overlay front (${x}, ${y}) should be ${isDrip ? 'a drip pixel' : 'clear'}`,
      );
    }
  }
  // Bangs painted.
  const i = (8 * SKIN_SIZE + 44) * 4 + 3;
  assert.equal(canvas.data[i], 255);
  // White corner accent carried from the reference.
  const w = (8 * SKIN_SIZE + 40) * 4;
  assert.deepEqual(
    [canvas.data[w], canvas.data[w + 1], canvas.data[w + 2], canvas.data[w + 3]],
    [0xff, 0xfd, 0xfd, 255],
  );
});

test('painters: CLI paints elfgirl, writes preview, byte-identical twice (needs sharp)', async (t) => {
  if (!(await sharpAvailable())) {
    t.skip('sharp not installed');
    return;
  }
  const dir = mkdtempSync(path.join(tmpdir(), 'atlasmith-paint-'));
  try {
    const out1 = path.join(dir, 'elfgirl-1.png');
    const out2 = path.join(dir, 'elfgirl-2.png');
    const run = (out) =>
      spawnSync(process.execPath, [CLI, 'elfgirl', out, '--preview'], {
        encoding: 'utf8',
      });
    const r1 = run(out1);
    assert.equal(r1.status, 0, r1.stderr);
    assert.match(r1.stdout, /wrote .*elfgirl-1\.png \[slim\]/);
    assert.ok(existsSync(out1));
    assert.ok(existsSync(path.join(dir, 'elfgirl-1.preview.png')));
    const r2 = run(out2);
    assert.equal(r2.status, 0, r2.stderr);
    assert.ok(readFileSync(out1).equals(readFileSync(out2)), 'two runs differ');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
