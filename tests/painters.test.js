// Painter tests: registry, validator gate, determinism, palette
// discipline, the v3 gates (real-skins report §3 R10), and the CLI
// paint path (needs sharp for PNG output).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { create, faceColor } from '../src/canvas.js';
import { get, list } from '../src/paint/index.js';
import { ELFGIRL_PALETTE, ELFGIRL_RAMPS } from '../src/paint/palette.js';
import { validateRgba, isValid } from '../src/validate.js';
import { SKIN_SIZE, faceRect } from '../src/layout.js';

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

function hexAt(canvas, ax, ay) {
  const i = (ay * SKIN_SIZE + ax) * 4;
  return `#${canvas.data[i].toString(16).padStart(2, '0')}${canvas.data[i + 1].toString(16).padStart(2, '0')}${canvas.data[i + 2].toString(16).padStart(2, '0')}`;
}

function alphaAt(canvas, ax, ay) {
  return canvas.data[(ay * SKIN_SIZE + ax) * 4 + 3];
}

// One face of the painted skin as rows of hex colours.
function faceRows(canvas, part, layer, face, variant = 'slim') {
  const r = faceRect(variant, part, layer, face);
  const rows = [];
  for (let y = 0; y < r.h; y++) {
    const row = [];
    for (let x = 0; x < r.w; x++) row.push(hexAt(canvas, r.x + x, r.y + y));
    rows.push(row);
  }
  return rows;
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
  // the measured eye purple, the hair red, and the gradient yellow tips
  // (on the body back, where the long hair ends).
  assert.ok(seen.has('#5a40b8'));
  assert.ok(seen.has('#a13b4c'));
  assert.ok([...seen].some((h) => h === faceColor('#fedb36', 'back')));
});

test('painters: elfgirl face matches the corrected face map (R3)', () => {
  const { canvas } = paintElfgirl();
  // Head base front is at atlas (8, 8); the face is painted raw, so the
  // pixels must equal the palette values the face map keys resolve to.
  // Corrected map (real-skins report §3 R3): hair rows 0-2, skin breaks
  // through row 3 at cols 3-5 (dip to col 5, one side only), brows row
  // 4, eyes rows 5-6 (row 5 white outer + iris inner, row 6 light
  // outer + light iris inner), blush row 7 with the mouth kept (open
  // user call) at centre cols 3-4 in the skin shade. No chin highlight.
  const expected = [
    ['#832138', '#832138', '#832138', '#832138', '#832138', '#832138', '#832138', '#832138'],
    ['#8e293e', '#8e293e', '#8e293e', '#8e293e', '#8e293e', '#8e293e', '#8e293e', '#8e293e'],
    ['#983245', '#983245', '#983245', '#983245', '#983245', '#983245', '#983245', '#983245'],
    ['#983245', '#983245', '#983245', '#ffede6', '#ffede6', '#ffede6', '#983245', '#983245'],
    ['#ffede6', '#741b33', '#741b33', '#ffede6', '#ffede6', '#741b33', '#741b33', '#ffede6'],
    ['#ffede6', '#fffdfd', '#5a40b8', '#ffede6', '#ffede6', '#5a40b8', '#fffdfd', '#ffede6'],
    ['#ffede6', '#6f57c5', '#634ac0', '#ffede6', '#ffede6', '#634ac0', '#6f57c5', '#ffede6'],
    ['#ffede6', '#ffc9bd', '#ffc9bd', '#f7c4b1', '#f7c4b1', '#ffc9bd', '#ffc9bd', '#ffede6'],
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

test('painters: elfgirl face structure follows the corrected row map (R3/R10)', () => {
  const { canvas } = paintElfgirl();
  const rows = faceRows(canvas, 'head', 'base', 'front');
  const hairSet = new Set(ELFGIRL_RAMPS.hair);
  const skinSet = new Set([...ELFGIRL_RAMPS.skin, ELFGIRL_PALETTE['skin-bright']]);
  const eyeSet = new Set([...ELFGIRL_RAMPS.eyes, ELFGIRL_PALETTE['eye-white']]);
  // Rows 0-2: hair.
  for (let y = 0; y <= 2; y++) {
    for (let x = 0; x < 8; x++) {
      assert.ok(hairSet.has(rows[y][x]), `face (${x}, ${y}) is not hair: ${rows[y][x]}`);
    }
  }
  // Row 3: hair with skin breaking through at centre cols 3-5.
  for (let x = 0; x < 8; x++) {
    const inSkin = x >= 3 && x <= 5;
    assert.ok(
      inSkin ? skinSet.has(rows[3][x]) : hairSet.has(rows[3][x]),
      `face row 3 col ${x} should be ${inSkin ? 'skin' : 'hair'}: ${rows[3][x]}`,
    );
  }
  // Row 4: brows, dark 2px blocks at cols 1-2 and 5-6, skin elsewhere.
  for (let x = 0; x < 8; x++) {
    const isBrow = (x >= 1 && x <= 2) || (x >= 5 && x <= 6);
    assert.ok(
      isBrow ? rows[4][x] === '#741b33' : skinSet.has(rows[4][x]),
      `face row 4 col ${x} should be ${isBrow ? 'brow' : 'skin'}: ${rows[4][x]}`,
    );
  }
  // Rows 5-6: eyes 2x2 each (cols 1-2, 5-6), skin elsewhere.
  for (let y = 5; y <= 6; y++) {
    for (let x = 0; x < 8; x++) {
      const isEye = (x >= 1 && x <= 2) || (x >= 5 && x <= 6);
      assert.ok(
        isEye ? eyeSet.has(rows[y][x]) : skinSet.has(rows[y][x]),
        `face row ${y} col ${x} should be ${isEye ? 'eye' : 'skin'}: ${rows[y][x]}`,
      );
    }
  }
  // Row 7: blush at cols 1-2 and 5-6, mouth (kept per the open user
  // call) at centre cols 3-4 in the skin shade, skin elsewhere.
  for (let x = 0; x < 8; x++) {
    if (x === 1 || x === 2 || x === 5 || x === 6) {
      assert.equal(rows[7][x], '#ffc9bd', `face row 7 col ${x} should be blush`);
    } else if (x === 3 || x === 4) {
      assert.equal(rows[7][x], '#f7c4b1', `face row 7 col ${x} should be the mouth`);
    } else {
      assert.ok(skinSet.has(rows[7][x]), `face row 7 col ${x} should be skin: ${rows[7][x]}`);
    }
  }
});

test('painters: elfgirl hair gradient ends in yellow tips on the body back (R1)', () => {
  const { canvas } = paintElfgirl();
  // The long hair ends on the body back: its bottom row (atlas y23)
  // must carry the yellow tips, shaded by the back face step.
  const rows = faceRows(canvas, 'body', 'base', 'back');
  const tipBack = faceColor('#fedb36', 'back');
  assert.ok(rows[3].includes(tipBack), `body back bottom row has no yellow tips: ${rows[3].join(' ')}`);
  // The head back carries the red ramp only: no tip colours there.
  const headBack = faceRows(canvas, 'head', 'base', 'back');
  const tipSet = new Set(ELFGIRL_RAMPS.tips.map((h) => faceColor(h, 'back')));
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      assert.ok(!tipSet.has(headBack[y][x]), `head back (${x}, ${y}) has a tip colour ${headBack[y][x]}`);
    }
  }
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

test('painters: head overlay front is fringe strands only (R2)', () => {
  const { canvas } = paintElfgirl();
  // Head overlay front is at atlas (40, 8). Exactly the 16 fringe
  // strand pixels are opaque; the middle is clear, the corners are
  // clear, and the white corner accents are gone.
  const strands = [
    [1, 1], [1, 2],
    [2, 1], [2, 2], [2, 3], [2, 4],
    [3, 1], [3, 2],
    [4, 1], [4, 2], [4, 3],
    [5, 1], [5, 2], [5, 3],
    [6, 1], [6, 2],
  ];
  let opaque = 0;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      if (alphaAt(canvas, 40 + x, 8 + y) === 255) opaque++;
    }
  }
  assert.equal(opaque, 16, `head overlay front has ${opaque} opaque px, expected 16 strand px`);
  for (const [x, y] of strands) {
    assert.equal(alphaAt(canvas, 40 + x, 8 + y), 255, `strand (${x}, ${y}) missing`);
    assert.equal(hexAt(canvas, 40 + x, 8 + y), '#a13b4c', `strand (${x}, ${y}) is not hair-red`);
  }
  // Old white corner accents: gone (transparent now).
  for (const [x, y] of [[0, 0], [7, 0], [0, 1], [7, 1]]) {
    assert.equal(alphaAt(canvas, 40 + x, 8 + y), 0, `corner (${x}, ${y}) should be clear`);
  }
});

test('painters: head overlay is sparse (R2/R10)', () => {
  const { canvas } = paintElfgirl();
  let total = 0;
  for (const face of ['top', 'bottom', 'right', 'front', 'left', 'back']) {
    const r = faceRect('slim', 'head', 'overlay', face);
    let n = 0;
    for (let y = 0; y < r.h; y++) {
      for (let x = 0; x < r.w; x++) {
        if (alphaAt(canvas, r.x + x, r.y + y) === 255) n++;
      }
    }
    if (face === 'back') assert.ok(n <= 25, `head back overlay has ${n} opaque px, max 25`);
    total += n;
  }
  assert.ok(total <= 153, `head overlay total ${total} opaque px, max 153 (40% of 384)`);
});

test('painters: body front base is mottled, never flat (R4/R10)', () => {
  const { canvas } = paintElfgirl();
  const rows = faceRows(canvas, 'body', 'base', 'front');
  assert.equal(rows.length, 12);
  const distinct = new Set(rows.flat());
  assert.ok(distinct.size >= 15, `body front base has ${distinct.size} distinct colours, min 15`);
  for (let y = 0; y < 12; y++) {
    assert.ok(new Set(rows[y]).size >= 3, `body front row ${y} has ${new Set(rows[y]).size} distinct colours, min 3`);
  }
  // No row repeats the row above identically more than twice running.
  let run = 1;
  for (let y = 1; y < 12; y++) {
    run = rows[y].join() === rows[y - 1].join() ? run + 1 : 1;
    assert.ok(run <= 2, `body front identical-row run >2 ending at row ${y}`);
  }
});

test('painters: arm fronts mix shades every row (R6/R10)', () => {
  const { canvas } = paintElfgirl();
  for (const part of ['rightArm', 'leftArm']) {
    const rows = faceRows(canvas, part, 'base', 'front');
    assert.equal(rows.length, 12);
    for (let y = 0; y < 12; y++) {
      assert.ok(new Set(rows[y]).size >= 2, `${part} front row ${y} has <2 colours`);
    }
    let run = 1;
    for (let y = 1; y < 12; y++) {
      run = rows[y].join() === rows[y - 1].join() ? run + 1 : 1;
      assert.ok(run <= 2, `${part} front identical-row run >2 ending at row ${y}`);
    }
  }
});

test('painters: leg fronts have no flat rows and no identical neighbours (R7/R10)', () => {
  const { canvas } = paintElfgirl();
  for (const part of ['rightLeg', 'leftLeg']) {
    const rows = faceRows(canvas, part, 'base', 'front');
    assert.equal(rows.length, 12);
    for (let y = 0; y < 12; y++) {
      assert.ok(new Set(rows[y]).size >= 2, `${part} front row ${y} has <2 colours`);
      if (y > 0) {
        assert.notEqual(rows[y].join(), rows[y - 1].join(), `${part} front rows ${y - 1} and ${y} are identical`);
      }
    }
  }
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
