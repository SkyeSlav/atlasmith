// Painter tests: registry, validator gate, determinism, palette
// discipline, and the CLI paint path (needs sharp for PNG output).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { create, shade, FACE_SHADE } from '../src/canvas.js';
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
// by the fixed per-face rule. Anything else is a stray literal.
function allowedColors(palette) {
  const set = new Set();
  for (const hex of Object.values(palette)) {
    set.add(hex.toLowerCase());
    for (const factor of Object.values(FACE_SHADE)) {
      set.add(shade(hex, factor));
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
  assert.ok(seen.has('#a13b4c') || [...seen].some((h) => h === shade('#a13b4c', 1.18)));
  assert.ok(seen.has('#fedb36') || [...seen].some((h) => h === shade('#fedb36', 0.94)));
});

test('painters: elfgirl face matches the reference face map', () => {
  const { canvas } = paintElfgirl();
  // Head base front is at atlas (8, 8); the face is painted raw, so the
  // pixels must equal the sampled reference colors exactly.
  const expected = [
    ['#802137', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#802137'],
    ['#802137', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#802137'],
    ['#802137', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#a13b4c', '#802137'],
    ['#f7c5b0', '#f7c5b0', '#f7c5b0', '#f7c5b0', '#f7c5b0', '#f7c5b0', '#f7c5b0', '#f7c5b0'],
    ['#a13b4c', '#282630', '#3d3f4a', '#f7c5b0', '#ffddcf', '#3d3f4a', '#282630', '#a13b4c'],
    ['#282630', '#cbc1d9', '#5a40b8', '#ffddcf', '#ffede6', '#5a40b8', '#cbc1d9', '#282630'],
    ['#3d3f4a', '#fff5ff', '#b391e3', '#ffede6', '#fff8f5', '#b391e3', '#fff5ff', '#3d3f4a'],
    ['#802137', '#ffd3cf', '#ffede6', '#f7c5b0', '#f7c5b0', '#ffede6', '#ffd3cf', '#802137'],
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
  // face factor (0.94).
  const i = (15 * SKIN_SIZE + 24) * 4;
  const hex = `#${canvas.data[i].toString(16).padStart(2, '0')}${canvas.data[i + 1].toString(16).padStart(2, '0')}${canvas.data[i + 2].toString(16).padStart(2, '0')}`;
  assert.equal(hex, shade('#fedb36', 0.94));
});

test('painters: face opening stays clear in the middle of the overlay front', () => {
  const { canvas } = paintElfgirl();
  // Head overlay front is at atlas (40, 8). The middle (local x=2-5,
  // rows 2-7) must be transparent so the base face shows through; the
  // bangs (rows 0-1) and the hair frame at the edges are painted.
  for (let y = 10; y <= 15; y++) {
    for (let x = 42; x <= 45; x++) {
      const i = (y * SKIN_SIZE + x) * 4 + 3;
      assert.equal(canvas.data[i], 0, `overlay front (${x}, ${y}) should be clear`);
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
