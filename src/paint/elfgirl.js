// Elf girl painter (slim variant, 3px arms).
//
// The next iteration of the user's current SkyeSlav skin
// (references/skyeslav-current-skin.png): the same face (light skin,
// purple eyes, small mouth), the same hair reds, the same white top and
// dark bottom, evolved: the hair gains orange-to-yellow gradient tips,
// the top becomes an off-shoulder blouse, the overalls become a dark
// skirt, and pointed ears are added. The long white sleeves, white socks
// and black shoes carry over from the reference.
//
// v3 (real top skins studied pixel by pixel, report §3): the 15-colour
// cap is retired (39 colours, ramps of <=25 RGB units); hair is a
// vertical ramp in one hue family with a radial centre highlight, the
// orange-yellow tips dithered in where the hair ends; the overlay is
// sparse accents only (fringe strands, strand tips, ears, one belt
// buckle) and the white corner accents are gone; the face follows the
// corrected row map (hair rows 0-2, skin breaks through row 3, brows
// row 4, eyes rows 5-6, blush row 7, mouth kept per the open user
// call); clothing is mottle, not flat fills, with one connected motif
// per garment instead of fold strokes; arm and leg segment boundaries
// zigzag; one deliberate asymmetry (hair over one shoulder).
//
// The long hair flows as one gradient from crown to ends: the head
// back/sides carry the red ramp, and the body back continues it to the
// orange-yellow tips at rows 2-3, so the head-back bottom and the
// body-back top meet at the same shade with no seam. The tips live
// where the hair ends, not at the bottom of the head.
//
// The painter fills every base face (the validator requires the base
// layer fully opaque). Large fills are shaded per face by the fixed
// rule (top lightest, front neutral, sides darker, back slightly
// darker, bottom darkest); the face itself uses raw palette colors so
// the measured values land exactly. All colors come from the palette
// argument; the painter contains no literal hex values.

import { faceRect } from '../layout.js';
import { fillRect, faceColor } from '../canvas.js';

export const variant = 'slim';

// The corrected face map (real-skins report §3 R3), as palette keys:
// rows 0-2 hair; row 3 hair with skin breaking through at centre
// cols 3-5 (the dip extends to col 5 on one side only, never both);
// row 4 brows, dark 2px blocks at cols 1-2 and 5-6; rows 5-6 eyes
// 2x2 each (row 5 white outer + iris inner, row 6 light outer + light
// iris inner); row 7 blush at cols 1-2 and 5-6 with the mouth kept
// (open user call) at centre cols 3-4 in the skin shade. No chin
// highlight.
const FACE_MAP = [
  ['hair1', 'hair1', 'hair1', 'hair1', 'hair1', 'hair1', 'hair1', 'hair1'],
  ['hair2', 'hair2', 'hair2', 'hair2', 'hair2', 'hair2', 'hair2', 'hair2'],
  ['hair3', 'hair3', 'hair3', 'hair3', 'hair3', 'hair3', 'hair3', 'hair3'],
  ['hair3', 'hair3', 'hair3', 'skin', 'skin', 'skin', 'hair3', 'hair3'],
  ['skin', 'hair0', 'hair0', 'skin', 'skin', 'hair0', 'hair0', 'skin'],
  ['skin', 'eye-white', 'eye-purple', 'skin', 'skin', 'eye-purple', 'eye-white', 'skin'],
  ['skin', 'eye-pale', 'eye-light', 'skin', 'skin', 'eye-light', 'eye-pale', 'skin'],
  ['skin', 'blush', 'blush', 'skin-shade', 'skin-shade', 'blush', 'blush', 'skin'],
];

// Fill one whole face with a color.
function fillFace(canvas, part, layer, face, color) {
  const r = faceRect(variant, part, layer, face);
  fillRect(canvas, r.x, r.y, r.w, r.h, color);
}

// Fill a face-local block: (lx, ly) is the top-left, w/h the size.
function fillBlock(canvas, part, layer, face, lx, ly, w, h, color) {
  const r = faceRect(variant, part, layer, face);
  fillRect(canvas, r.x + lx, r.y + ly, w, h, color);
}

// Set one face-local pixel.
function facePixel(canvas, part, layer, face, lx, ly, color) {
  fillBlock(canvas, part, layer, face, lx, ly, 1, 1, color);
}

// Wide-step mottle hash (real-skins report §3 R4): step 1's mottleHash
// (13x + 7y) spreads too narrowly for 3-4px-wide faces — a whole row
// can land in one band. (41x + 21y) % 100 was verified by brute force
// to hit >=2 bands on every 3-4px row and >=3 on every 8px row, with
// consecutive rows always differing and no run of 3 identical rows,
// for all rows 0-11. Deterministic: same (x, y), same hash.
function mottleH(x, y) {
  return (41 * x + 21 * y) % 100;
}

// Pick a shade from a 4-shade list [light, base, shadow, deep] by the
// wide mottle hash: ~15% light, ~60% base, ~20% shadow, ~5% deep.
// Same (x, y) always picks the same shade.
function mottlePickWide(shades, x, y) {
  const h = mottleH(x, y);
  if (h < 15) return shades[0];
  if (h < 75) return shades[1];
  if (h < 95) return shades[2];
  return shades[3];
}

// Weighted pick from [[color, weight], ...] (weights sum to 100) by the
// wide mottle hash. Used for AO gradients (row 10: 50% shadow mix,
// row 11: 75% shadow mix) and the sole, never a solid row.
function weightedPick(entries, x, y) {
  const h = mottleH(x, y);
  let acc = 0;
  for (const [color, w] of entries) {
    acc += w;
    if (h < acc) return color;
  }
  return entries[entries.length - 1][0];
}

// Paint a face-local rectangle (x0..x1, y0..y1, half-open) by calling
// pick(x, y) for each pixel; pick returns a raw palette colour, shaded
// per face before painting.
function paintRegion(canvas, part, layer, face, palette, x0, y0, x1, y1, pick) {
  const r = faceRect(variant, part, layer, face);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const color = pick(x, y);
      if (color) fillRect(canvas, r.x + x, r.y + y, 1, 1, faceColor(color, face));
    }
  }
}

// One pixel of the long-hair gradient (R1): a vertical ramp in one hue
// family, lightest column down the centre (rows 2-5), 2px-wide strand
// runs a step lighter or darker, and the orange-yellow tips ramp
// dithered in where the hair ends. `rowIdx` gives the base ramp index
// per row; `radial` is the centre highlight strength (2 back, 1 sides);
// `strands` are {x0, x1, y0, y1, step} runs; `tips` is
// {start, frac, tip} — from row `start`, the tips ramp dithers in with
// per-row hair fractions and tip indices; `accent` is {y, x, key} for
// one dark accent (the hair tie). Returns a raw palette colour.
function hairAt(palette, x, y, { rowIdx, radial, strands, tips, accent }) {
  if (accent && y === accent.y && accent.x.includes(x)) return palette[accent.key];
  let idx = rowIdx[y];
  if (y >= 2 && y <= 5) {
    if (x === 3 || x === 4) idx += radial;
    else if (radial === 2 && (x === 2 || x === 5)) idx += 1;
  }
  for (const s of strands) {
    if (x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1) idx += s.step;
  }
  idx = Math.max(0, Math.min(9, idx));
  if (tips && y >= tips.start) {
    const k = y - tips.start;
    if (mottleH(x, y) >= tips.frac[k] * 100) return palette[`tip${tips.tip[k]}`];
  }
  return palette[`hair${idx}`];
}

// Hair contexts. The head carries the red ramp only: the tips live
// where the long hair ends, on the body back.
const HEAD_STRANDS = [
  { x0: 1, x1: 2, y0: 1, y1: 4, step: 1 },
  { x0: 6, x1: 7, y0: 2, y1: 5, step: -1 },
];
const HEAD_BACK = {
  rowIdx: [1, 2, 3, 4, 5, 6, 7, 8],
  radial: 2,
  strands: HEAD_STRANDS,
  tips: null,
  accent: { y: 6, x: [3, 4], key: 'hair0' },
};
const HEAD_SIDE = {
  rowIdx: [1, 2, 3, 4, 5, 6, 7, 8],
  radial: 1,
  strands: [{ x0: 1, x1: 2, y0: 1, y1: 3, step: 1 }],
  tips: null,
  accent: null,
};
const HEAD_TOP = {
  rowIdx: [1, 2, 3, 4, 5, 4, 3, 2],
  radial: 1,
  strands: [],
  tips: null,
  accent: null,
};
// The body back continues the head-back ramp (row 0 meets the
// head-back bottom at the same shade) and ends in the orange-yellow
// tips at rows 2-3.
const BODY_BACK_HAIR = {
  rowIdx: [8, 9, 9, 9],
  radial: 2,
  strands: [
    { x0: 1, x1: 2, y0: 0, y1: 2, step: 1 },
    { x0: 5, x1: 6, y0: 1, y1: 3, step: -1 },
  ],
  tips: { start: 1, frac: [0.75, 0.5, 0.25], tip: [1, 3, 5] },
  accent: null,
};

// Leg segment boundaries, per column (R7): each boundary zigzags +-1
// row across columns, so no segment edge is a straight horizontal
// line. [skirtEnd, skinEnd, sockEnd, shoeEnd) per column; the sole
// runs to the bottom (row 12).
const LEG_BOUNDS = [
  [5, 7, 10, 11],
  [6, 8, 9, 10],
  [5, 7, 10, 11],
  [6, 8, 9, 10],
];

export function paint(canvas, palette) {
  const c = (name, face) => faceColor(palette[name], face);

  // Mottle shade sets, [light, base, shadow, deep].
  const skinMottle = [palette['skin-bright'], palette.skin, palette['skin-2'], palette['skin-shade']];
  const blouseMottle = [palette['blouse-bright'], palette.blouse, palette['blouse2'], palette['blouse0']];
  const blouseChest = [palette['blouse-bright'], palette['blouse4'], palette['blouse2'], palette['blouse0']];
  const darkMottle = [palette['dark4'], palette['dark2'], palette['dark1'], palette['dark0']];
  const cuffMottle = [palette.blouse, palette['blouse2'], palette['blouse-shade'], palette['blouse0']];
  const skinPick = (x, y) => mottlePickWide(skinMottle, x, y);
  const blousePick = (x, y) => mottlePickWide(blouseMottle, x, y);
  const chestPick = (x, y) => mottlePickWide(blouseChest, x, y);
  const darkPick = (x, y) => mottlePickWide(darkMottle, x, y);
  const cuffPick = (x, y) => mottlePickWide(cuffMottle, x, y);
  const solePick = (x, y) => weightedPick([[palette.sole, 70], [palette['blouse-shade'], 30]], x, y);
  // AO as a 2-row gradient (R4): row 10 is a 50% shadow mix, row 11
  // a 75% shadow mix, never a solid row.
  const ao10 = (x, y) => weightedPick([[palette['blouse2'], 50], [palette.blouse, 35], [palette['blouse-bright'], 15]], x, y);
  const ao11 = (x, y) => weightedPick([[palette['blouse2'], 60], [palette['blouse0'], 15], [palette.blouse, 25]], x, y);
  // Neck shadow (body front row 0): the same 50% shadow mix, in skin.
  const neckPick = (x, y) => weightedPick([[palette['skin-2'], 50], [palette.skin, 35], [palette['skin-soft'], 15]], x, y);

  // ---- Head base ----
  // Front: the corrected face map (R3), pixel for pixel.
  paintRegion(canvas, 'head', 'base', 'front', palette, 0, 0, 8, 8, (x, y) => palette[FACE_MAP[y][x]]);
  // Back and sides: the R1 hair gradient (red ramp only; the tips
  // live on the body back).
  paintRegion(canvas, 'head', 'base', 'back', palette, 0, 0, 8, 8, (x, y) => hairAt(palette, x, y, HEAD_BACK));
  paintRegion(canvas, 'head', 'base', 'right', palette, 0, 0, 8, 8, (x, y) => hairAt(palette, x, y, HEAD_SIDE));
  paintRegion(canvas, 'head', 'base', 'left', palette, 0, 0, 8, 8, (x, y) => hairAt(palette, x, y, HEAD_SIDE));
  // Top: crown gradient, lightest in the middle. Bottom: darkest hair.
  paintRegion(canvas, 'head', 'base', 'top', palette, 0, 0, 8, 8, (x, y) => hairAt(palette, x, y, HEAD_TOP));
  fillFace(canvas, 'head', 'base', 'bottom', c('hair-red-dark', 'bottom'));

  // ---- Head overlay: sparse accents only (R2) ----
  // Front: fringe strands over the forehead, rows 1-4, hanging 1 row
  // below the base fringe edge with irregular ends. No frame, no
  // corner pixels; the white corner accents are gone.
  const fringe = [
    [1, 1], [1, 2],
    [2, 1], [2, 2], [2, 3], [2, 4],
    [3, 1], [3, 2],
    [4, 1], [4, 2], [4, 3],
    [5, 1], [5, 2], [5, 3],
    [6, 1], [6, 2],
  ];
  for (const [x, y] of fringe) {
    facePixel(canvas, 'head', 'overlay', 'front', x, y, c('hair-red', 'front'));
  }
  // Back: strand tips at rows 6-7 only, plus two pixels at row 0.
  for (const [x, y] of [[1, 6], [4, 6], [6, 6], [2, 7], [5, 7]]) {
    facePixel(canvas, 'head', 'overlay', 'back', x, y, c('tip5', 'back'));
  }
  for (const x of [3, 4]) {
    facePixel(canvas, 'head', 'overlay', 'back', x, 0, c('hair8', 'back'));
  }
  // Pointed ears: small skin triangles on the side faces, top rows.
  for (const [lx, ly] of [[4, 0], [3, 1], [4, 1]]) {
    facePixel(canvas, 'head', 'overlay', 'right', lx, ly, palette.skin);
  }
  for (const [lx, ly] of [[3, 0], [3, 1], [4, 1]]) {
    facePixel(canvas, 'head', 'overlay', 'left', lx, ly, palette.skin);
  }

  // ---- Body base: off-shoulder blouse, mottled (R4) ----
  // Front: neck shadow row 0, skin shoulders row 1, chest lighter
  // rows 2-4, blouse rows 5-9, waist AO gradient rows 10-11.
  paintRegion(canvas, 'body', 'base', 'front', palette, 0, 0, 8, 1, neckPick);
  paintRegion(canvas, 'body', 'base', 'front', palette, 0, 1, 8, 2, skinPick);
  paintRegion(canvas, 'body', 'base', 'front', palette, 0, 2, 8, 5, chestPick);
  paintRegion(canvas, 'body', 'base', 'front', palette, 0, 5, 8, 10, blousePick);
  paintRegion(canvas, 'body', 'base', 'front', palette, 0, 10, 8, 11, ao10);
  paintRegion(canvas, 'body', 'base', 'front', palette, 0, 11, 8, 12, ao11);
  // Back: long hair down the back rows 0-3 (tips end at row 3),
  // shadow-heavy transition row 4, blouse rows 5-9, waist AO 10-11.
  paintRegion(canvas, 'body', 'base', 'back', palette, 0, 0, 8, 4, (x, y) => hairAt(palette, x, y, BODY_BACK_HAIR));
  paintRegion(canvas, 'body', 'base', 'back', palette, 0, 4, 8, 5, ao10);
  paintRegion(canvas, 'body', 'base', 'back', palette, 0, 5, 8, 10, blousePick);
  paintRegion(canvas, 'body', 'base', 'back', palette, 0, 10, 8, 11, ao10);
  paintRegion(canvas, 'body', 'base', 'back', palette, 0, 11, 8, 12, ao11);
  // Sides: skin shoulders rows 0-1, chest rows 2-4, blouse 5-9, AO 10-11.
  for (const face of ['right', 'left']) {
    paintRegion(canvas, 'body', 'base', face, palette, 0, 0, 4, 2, skinPick);
    paintRegion(canvas, 'body', 'base', face, palette, 0, 2, 4, 5, chestPick);
    paintRegion(canvas, 'body', 'base', face, palette, 0, 5, 4, 10, blousePick);
    paintRegion(canvas, 'body', 'base', face, palette, 0, 10, 4, 11, ao10);
    paintRegion(canvas, 'body', 'base', face, palette, 0, 11, 4, 12, ao11);
  }
  // Top: skin (neck/shoulders). Bottom: hem shade.
  fillFace(canvas, 'body', 'base', 'top', c('skin', 'top'));
  fillFace(canvas, 'body', 'base', 'bottom', palette['blouse-shade']);

  // R5 motif: one connected red trim per garment face, 2px wide,
  // running rows 4-8 and shifting ~1 col per row, in two close
  // shades. The back mirrors the front.
  const trim = [[1, 4], [2, 4], [2, 5], [3, 5], [2, 6], [3, 6], [3, 7], [4, 7], [4, 8], [5, 8]];
  for (const [x, y] of trim) {
    const shade = (x + y) % 2 === 0 ? 'hair-red-dark' : 'hair-red';
    facePixel(canvas, 'body', 'base', 'front', x, y, c(shade, 'front'));
    facePixel(canvas, 'body', 'base', 'back', 7 - x, y, c(shade, 'back'));
  }
  // R8: hair falling over ONE shoulder (the left) onto the body front,
  // a fixed pixel map; everything else stays mirrored.
  const lock = [
    [0, 0, 'hair2'], [1, 0, 'hair0'],
    [0, 1, 'hair-red'], [1, 1, 'hair2'],
    [0, 2, 'hair5'], [1, 2, 'hair3'],
    [0, 3, 'tip2'], [1, 3, 'tip1'],
  ];
  for (const [x, y, key] of lock) {
    facePixel(canvas, 'body', 'base', 'front', x, y, c(key, 'front'));
  }
  // ---- Body overlay: one belt buckle (R2, localised detail) ----
  for (const x of [3, 4]) {
    facePixel(canvas, 'body', 'overlay', 'front', x, 10, c('tip4', 'front'));
  }

  // ---- Arms base: long white sleeves (R6) ----
  // Sleeve rows mottled; the cuff boundary zigzags +-1 row across
  // columns (never a straight horizontal line); cuff rows mottled a
  // step darker. No fold strokes, no overlay.
  for (const part of ['rightArm', 'leftArm']) {
    for (const face of ['front', 'back', 'right', 'left']) {
      const r = faceRect(variant, part, 'base', face);
      const cuffStart = r.w === 3 ? [10, 9, 10] : [10, 9, 10, 9];
      paintRegion(canvas, part, 'base', face, palette, 0, 0, r.w, 12, (x, y) =>
        (y >= cuffStart[x] ? cuffPick : blousePick)(x, y));
    }
    fillFace(canvas, part, 'base', 'top', c('blouse-bright', 'top'));
    fillFace(canvas, part, 'base', 'bottom', c('blouse-shade', 'bottom'));
  }

  // ---- Legs base: skirt, skin, socks, shoes, sole (R7) ----
  // Segment boundaries zigzag +-1 row across columns (LEG_BOUNDS);
  // every segment is mottled per row; the sock gets its 1px shadow
  // line, the shoe a toe highlight, the sole a distinct light row.
  for (const part of ['rightLeg', 'leftLeg']) {
    for (const face of ['front', 'back', 'right', 'left']) {
      paintRegion(canvas, part, 'base', face, palette, 0, 0, 4, 12, (x, y) => {
        const [skirtEnd, skinEnd, sockEnd, shoeEnd] = LEG_BOUNDS[x];
        if (y < skirtEnd) return darkPick(x, y);
        if (y < skinEnd) return skinPick(x, y);
        if (y < sockEnd) return blousePick(x, y);
        if (y < shoeEnd) return darkPick(x, y);
        return solePick(x, y);
      });
      if (face === 'front' || face === 'back') {
        // R5 motif: one connected gold trim on the skirt, 2px wide,
        // rows 1-4, shifting ~1 col per row; the back mirrors it.
        const skirtTrim = [[0, 1], [1, 1], [1, 2], [2, 2], [1, 3], [2, 3], [2, 4], [3, 4]];
        for (const [x, y] of skirtTrim) {
          const mx = face === 'back' ? 3 - x : x;
          facePixel(canvas, part, 'base', face, mx, y, c((mx + y) % 2 === 0 ? 'tip2' : 'tip4', face));
        }
      }
      if (face === 'front') {
        // Sock shadow line: the last sock row per column, in the shade.
        for (let x = 0; x < 4; x++) {
          facePixel(canvas, part, 'base', face, x, LEG_BOUNDS[x][2] - 1, palette['blouse-shade']);
        }
        // Toe highlight on the first shoe row per column.
        facePixel(canvas, part, 'base', face, 1, LEG_BOUNDS[1][2], c('dark3', face));
        facePixel(canvas, part, 'base', face, 2, LEG_BOUNDS[2][2], c('dark3', face));
      }
    }
    fillFace(canvas, part, 'base', 'top', c('skirt', 'top'));
    fillFace(canvas, part, 'base', 'bottom', palette.sole);
  }
}
