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
// v2 (research rules applied): hair is vertical strands over a 4-step
// gradient with 1-row checkerboard bridges at the band boundaries, a
// stepped fringe, a shadow row under the fringe, an overlay fringe that
// hangs 1 row lower, and concentric crown shading on the top face; the
// face follows the report's fixed 8x8 row map; clothing folds are short
// diagonal strokes with a parallel highlight, never solid or
// left-to-right shading; AO sits at the neck, under the fringe, on the
// inner limbs, and at the waist. No pillow shading, no pure-black
// outlines, no dither on the face, eyes, or small limbs.
//
// The painter fills every base face (the validator requires the base
// layer fully opaque) and paints hair on the head overlay layer, leaving
// the face opening clear on the front so the base face shows through.
// Large fills are shaded per face by the fixed rule (top lightest, front
// neutral, sides darker, back slightly darker, bottom darkest); the face
// itself and small details use raw palette colors so the measured values
// land exactly. All colors come from the palette argument; the painter
// contains no literal hex values.

import { faceRect } from '../layout.js';
import { fillRect, faceColor } from '../canvas.js';

export const variant = 'slim';

// The face, as an 8x8 map of palette keys (face-local rows), checked
// against the research report's fixed row map (§5.1): rows 1-2 fringe,
// row 3 forehead with a few strands, row 4 brows, row 5 eyes 2x1 each
// with a 2px gap, row 6 nose shadow or none, row 7 mouth 2px, row 8
// chin. Against v1 (pixel-for-pixel from the reference) the row map
// fixes: row 3 was all hair, now forehead in the shadow tone under the
// fringe with two hair-strand dips; row 4 was all shadow, now skin with
// 2px brows in the darker hair colour above each eye; the eyes were
// 3 rows tall, now the report's Large 2x2 on rows 5-6 (white catchlight
// at the outer top corner, purple iris, lighter inner bottom) and no
// nose; the mouth moves up from row 8 to row 7, 2px, with a lighter
// chin below it; 1px blush per cheek on row 6. The mouth stays: the
// reference face has none, but the user call keeps it.
const FACE_MAP = [
  ['hair-red-dark', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red-dark'],
  ['hair-red-dark', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red-dark'],
  ['skin-2', 'skin-2', 'hair-red', 'skin-2', 'skin-2', 'hair-red', 'skin-2', 'skin-2'],
  ['skin', 'hair-red-dark', 'hair-red-dark', 'skin', 'skin', 'hair-red-dark', 'hair-red-dark', 'skin'],
  ['skin', 'eye-white', 'eye-purple', 'skin', 'skin', 'eye-purple', 'eye-white', 'skin'],
  ['skin-shade', 'eye-purple', 'eye-light', 'skin', 'skin', 'eye-light', 'eye-purple', 'skin-shade'],
  ['skin', 'skin', 'skin', 'skin-shade', 'skin-shade', 'skin', 'skin', 'skin'],
  ['skin', 'skin', 'skin', 'skin-bright', 'skin-bright', 'skin', 'skin', 'skin'],
];

// Fill one whole face with a color.
function fillFace(canvas, part, layer, face, color) {
  const r = faceRect(variant, part, layer, face);
  fillRect(canvas, r.x, r.y, r.w, r.h, color);
}

// Fill face-local row bands: [[firstRow, lastRowExclusive, color], ...].
function fillRows(canvas, part, layer, face, bands) {
  const r = faceRect(variant, part, layer, face);
  for (const [first, last, color] of bands) {
    fillRect(canvas, r.x, r.y + first, r.w, last - first, color);
  }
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

// The 1-row checkerboard bridge (report §3.2): in the first row of the
// lighter band, every other pixel takes the darker colour, so the band
// boundary reads as a blend instead of a hard stripe. Only used on the
// large hair faces (head back/sides/top, torso back), never on the face,
// eyes, or small limbs.
function bridgeRow(canvas, part, layer, face, row, darkerColor) {
  const r = faceRect(variant, part, layer, face);
  for (let x = 0; x < r.w; x++) {
    if ((x + row) % 2 === 0) {
      fillRect(canvas, r.x + x, r.y + row, 1, 1, darkerColor);
    }
  }
}

// Vertical 1px strands (report §4.3): [[lx, firstRow, lastRowExclusive,
// paletteKey], ...], each 2-4px long in a +/-1 ramp step from the local
// band colour, following the lock direction (down on back/sides).
function paintStrands(canvas, part, layer, face, palette, strands) {
  const r = faceRect(variant, part, layer, face);
  for (const [lx, first, last, key] of strands) {
    fillRect(
      canvas,
      r.x + lx,
      r.y + first,
      1,
      last - first,
      faceColor(palette[key], face),
    );
  }
}

// Hair gradient bands for an 8-row side face (top to bottom): red,
// lighter red, orange, yellow tips on the bottom two rows, in unequal
// bands so the middle steps read wider than the tips.
function hairSideBands(palette, face) {
  const c = (name) => faceColor(palette[name], face);
  return [
    [0, 3, c('hair-red')],
    [3, 4, c('hair-red-light')],
    [4, 6, c('hair-orange')],
    [6, 8, c('hair-yellow')],
  ];
}

// One hair side face (head back/right/left, base or overlay): gradient
// bands, checkerboard bridges at the three boundaries, then vertical
// strands, light locks and dark locks alternating down the face.
function paintHairSide(canvas, part, layer, face, palette) {
  const c = (name) => faceColor(palette[name], face);
  fillRows(canvas, part, layer, face, hairSideBands(palette, face));
  bridgeRow(canvas, part, layer, face, 3, c('hair-red'));
  bridgeRow(canvas, part, layer, face, 4, c('hair-red-light'));
  bridgeRow(canvas, part, layer, face, 6, c('hair-orange'));
  paintStrands(canvas, part, layer, face, palette, [
    [1, 1, 3, 'hair-red-light'],
    [5, 0, 2, 'hair-red-light'],
    [3, 4, 6, 'hair-yellow'],
    [6, 4, 6, 'hair-red'],
    [2, 6, 8, 'hair-orange'],
    [4, 6, 7, 'hair-orange'],
  ]);
}

// The top of the head: crown gradient (highlight at the front edge,
// yellow tips at the back edge) with bridges, plus concentric crown
// shading (report §4.3): the darkest colour as a narrow block in the
// middle, the next-darkest as a ring around it, lighter steps outside.
function paintHairTop(canvas, part, layer, palette) {
  const face = 'top';
  const c = (name) => faceColor(palette[name], face);
  fillRows(canvas, part, layer, face, [
    [0, 2, c('hair-highlight')],
    [2, 4, c('hair-red')],
    [4, 6, c('hair-orange')],
    [6, 8, c('hair-yellow')],
  ]);
  bridgeRow(canvas, part, layer, face, 2, c('hair-highlight'));
  bridgeRow(canvas, part, layer, face, 4, c('hair-red'));
  bridgeRow(canvas, part, layer, face, 6, c('hair-orange'));
  // Ring first, then the centre block over it.
  for (const [lx, ly] of [
    [2, 1],
    [3, 1],
    [4, 1],
    [5, 1],
    [2, 2],
    [5, 2],
    [2, 3],
    [5, 3],
    [2, 4],
    [3, 4],
    [4, 4],
    [5, 4],
  ]) {
    facePixel(canvas, part, layer, face, lx, ly, c('hair-red'));
  }
  for (const [lx, ly] of [
    [3, 2],
    [4, 2],
    [3, 3],
    [4, 3],
  ]) {
    facePixel(canvas, part, layer, face, lx, ly, c('hair-red-dark'));
  }
}

// One diagonal fold stroke (report §6.1): a 2px diagonal in the shadow
// colour with a 1px highlight parallel on the lit side (above, since
// the light comes from above). `down` picks the slope: down-right when
// true, down-left when false. (lx, ly) is the stroke's top pixel.
function paintFold(canvas, part, layer, face, palette, lx, ly, down) {
  const c = (name) => faceColor(palette[name], face);
  const dx = down ? 1 : -1;
  facePixel(canvas, part, layer, face, lx, ly, c('blouse-bright'));
  facePixel(canvas, part, layer, face, lx + dx, ly + 1, c('blouse-bright'));
  facePixel(canvas, part, layer, face, lx, ly + 1, c('blouse-shade'));
  facePixel(canvas, part, layer, face, lx + dx, ly + 2, c('blouse-shade'));
}

export function paint(canvas, palette) {
  const c = (name, face) => faceColor(palette[name], face);

  // ---- Head base ----
  // Front: the face map, pixel for pixel.
  const hf = faceRect(variant, 'head', 'base', 'front');
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      fillRect(canvas, hf.x + x, hf.y + y, 1, 1, palette[FACE_MAP[y][x]]);
    }
  }
  // Back and sides: gradient hair with strands and bridges.
  for (const face of ['back', 'right', 'left']) {
    paintHairSide(canvas, 'head', 'base', face, palette);
  }
  // Top: crown gradient with concentric shading. Bottom: darkest red,
  // under the hair.
  paintHairTop(canvas, 'head', 'base', palette);
  fillFace(canvas, 'head', 'base', 'bottom', c('hair-red-dark', 'bottom'));

  // ---- Head overlay: hair ----
  // Front: bangs on rows 0-1, hanging 1 row lower than the base fringe
  // with drip pixels at rows 2 (over the base strands), hair frame down
  // the sides (x=0 and x=7 on rows 2-5, darker on row 6, closing in at
  // row 7), and the white corner accents carried from the reference.
  // The middle stays clear so the base face shows through.
  fillRows(canvas, 'head', 'overlay', 'front', [
    [0, 2, c('hair-red', 'front')],
  ]);
  for (const lx of [2, 5]) {
    facePixel(canvas, 'head', 'overlay', 'front', lx, 2, c('hair-red', 'front'));
  }
  // Hair frame down the sides of the front face.
  for (const lx of [0, 7]) {
    fillBlock(canvas, 'head', 'overlay', 'front', lx, 2, 1, 4, c('hair-red', 'front'));
    fillBlock(canvas, 'head', 'overlay', 'front', lx, 6, 1, 1, c('hair-red-dark', 'front'));
  }
  fillBlock(canvas, 'head', 'overlay', 'front', 1, 7, 1, 1, c('hair-red-dark', 'front'));
  fillBlock(canvas, 'head', 'overlay', 'front', 6, 7, 1, 1, c('hair-red-dark', 'front'));
  // White corner accents (reference): top corners of the fringe.
  for (const [lx, ly] of [
    [0, 0],
    [7, 0],
    [0, 1],
    [1, 1],
    [6, 1],
    [7, 1],
  ]) {
    facePixel(canvas, 'head', 'overlay', 'front', lx, ly, palette['blouse-bright']);
  }
  // Back and sides: full gradient, same as the base.
  for (const face of ['back', 'right', 'left']) {
    paintHairSide(canvas, 'head', 'overlay', face, palette);
  }
  // Top: same crown gradient as the base.
  paintHairTop(canvas, 'head', 'overlay', palette);
  // Bottom: left clear.
  // Pointed ears: small skin triangles on the side faces, top rows,
  // painted over the hair. Right face tip at local x=4; left face is
  // the mirror.
  for (const [lx, ly] of [
    [4, 0],
    [3, 1],
    [4, 1],
  ]) {
    facePixel(canvas, 'head', 'overlay', 'right', lx, ly, palette.skin);
  }
  for (const [lx, ly] of [
    [3, 0],
    [3, 1],
    [4, 1],
  ]) {
    facePixel(canvas, 'head', 'overlay', 'left', lx, ly, palette.skin);
  }

  // ---- Body base: off-shoulder blouse ----
  // Front: neck AO on row 0, skin shoulders on row 1, bright collar on
  // row 2, blouse from row 3, waistband shade on rows 10-11. Long hair
  // falls over the shoulders at the outer columns (red rows 0-1,
  // orange tips row 2). Two diagonal folds with parallel highlights.
  fillRows(canvas, 'body', 'base', 'front', [
    [0, 1, palette['skin-shade']],
    [1, 2, c('skin', 'front')],
    [2, 3, palette['blouse-bright']],
    [3, 10, c('blouse', 'front')],
    [10, 12, palette['blouse-shade']],
  ]);
  for (const lx of [0, 7]) {
    facePixel(canvas, 'body', 'base', 'front', lx, 0, c('hair-red', 'front'));
    facePixel(canvas, 'body', 'base', 'front', lx, 1, c('hair-red', 'front'));
    facePixel(canvas, 'body', 'base', 'front', lx, 2, c('hair-orange', 'front'));
  }
  paintFold(canvas, 'body', 'base', 'front', palette, 1, 4, true);
  paintFold(canvas, 'body', 'base', 'front', palette, 5, 7, true);
  // Back: long hair down the back (red rows 0-1, orange row 2, yellow
  // tips row 3, with bridges and strands), a shadow line under the
  // hair at row 4, blouse rows 5-9, waistband shade rows 10-11, and two
  // mirrored folds.
  fillRows(canvas, 'body', 'base', 'back', [
    [0, 2, c('hair-red', 'back')],
    [2, 3, c('hair-orange', 'back')],
    [3, 4, c('hair-yellow', 'back')],
    [4, 5, palette['blouse-shade']],
    [5, 10, c('blouse', 'back')],
    [10, 12, palette['blouse-shade']],
  ]);
  bridgeRow(canvas, 'body', 'base', 'back', 2, c('hair-red', 'back'));
  bridgeRow(canvas, 'body', 'base', 'back', 3, c('hair-orange', 'back'));
  paintStrands(canvas, 'body', 'base', 'back', palette, [
    [2, 0, 2, 'hair-orange'],
    [5, 0, 2, 'hair-orange'],
  ]);
  paintFold(canvas, 'body', 'base', 'back', palette, 6, 5, false);
  paintFold(canvas, 'body', 'base', 'back', palette, 2, 7, false);
  // Sides: skin shoulders wrap around (rows 0-1), collar row 2, blouse
  // rows 3-9, waistband shade rows 10-11.
  for (const face of ['right', 'left']) {
    fillRows(canvas, 'body', 'base', face, [
      [0, 2, c('skin', face)],
      [2, 3, palette['blouse-bright']],
      [3, 10, c('blouse', face)],
      [10, 12, palette['blouse-shade']],
    ]);
  }
  // Top: skin (neck/shoulders). Bottom: hem shade.
  fillFace(canvas, 'body', 'base', 'top', c('skin', 'top'));
  fillFace(canvas, 'body', 'base', 'bottom', palette['blouse-shade']);

  // ---- Arms base: long white sleeves (carried from the reference) ----
  // Shaded around the cylinder, lit side to shadow side (no pillow
  // shading): bright first column, base middle, shade last column. The
  // inner faces (facing the body) run a step darker. Cuff ring on rows
  // 10-11, one diagonal fold per front/back face at the elbow.
  for (const part of ['rightArm', 'leftArm']) {
    for (const face of ['front', 'back', 'right', 'left']) {
      const inner =
        (part === 'rightArm' && face === 'left') ||
        (part === 'leftArm' && face === 'right');
      const r = faceRect(variant, part, 'base', face);
      const cols =
        r.w === 3
          ? ['blouse-bright', 'blouse', 'blouse-shade']
          : inner
            ? ['blouse', 'blouse', 'blouse-shade', 'blouse-shade']
            : ['blouse-bright', 'blouse', 'blouse', 'blouse-shade'];
      cols.forEach((key, i) => {
        fillRect(canvas, r.x + i, r.y, 1, 10, c(key, face));
        fillRect(canvas, r.x + i, r.y + 10, 1, 2, c('blouse-shade', face));
      });
    }
    // Elbow folds: front slopes down-right, back mirrors down-left.
    paintFold(canvas, part, 'base', 'front', palette, 0, 5, true);
    paintFold(canvas, part, 'base', 'back', palette, 2, 5, false);
    fillFace(canvas, part, 'base', 'top', c('blouse-bright', 'top'));
    fillFace(canvas, part, 'base', 'bottom', c('blouse', 'bottom'));
  }

  // ---- Legs base: dark skirt, then the reference legs below ----
  // Rows 0-4 skirt, 5-6 skin, 7 sock-top band, 8 white socks, 9 shadow
  // line at the sock/shoe boundary, 10 black shoes, 11 white sole.
  // Inner faces (facing the body) run a step darker on the skin and
  // sock rows. Two diagonal fold ridges per skirt front/back, and a
  // toe highlight on each shoe front.
  for (const part of ['rightLeg', 'leftLeg']) {
    for (const face of ['front', 'back', 'right', 'left']) {
      const inner =
        (part === 'rightLeg' && face === 'left') ||
        (part === 'leftLeg' && face === 'right');
      fillRows(canvas, part, 'base', face, [
        [0, 5, c('skirt', face)],
        [5, 7, c(inner ? 'skin-shade' : 'skin', face)],
        [7, 8, palette['blouse-shade']],
        [8, 9, c(inner ? 'blouse-shade' : 'blouse', face)],
        [9, 10, palette['blouse-shade']],
        [10, 11, c('shoe', face)],
        [11, 12, palette.sole],
      ]);
      // Sock shade column at the edge (outer faces only; inner faces
      // are already the shade colour).
      if (!inner) {
        const r = faceRect(variant, part, 'base', face);
        fillRect(canvas, r.x + r.w - 1, r.y + 8, 1, 1, palette['blouse-shade']);
      }
      // Skirt folds: two short diagonal ridges in the light step.
      if (face === 'front' || face === 'back') {
        for (const [lx, ly, dx] of [
          [0, 1, 1],
          [3, 2, -1],
        ]) {
          facePixel(canvas, part, 'base', face, lx, ly, c('skirt-light', face));
          facePixel(canvas, part, 'base', face, lx + dx, ly + 1, c('skirt-light', face));
        }
        // Toe highlight on the shoe front.
        if (face === 'front') {
          facePixel(canvas, part, 'base', face, 1, 10, c('skirt-light', face));
          facePixel(canvas, part, 'base', face, 2, 10, c('skirt-light', face));
        }
      }
    }
    fillFace(canvas, part, 'base', 'top', c('skirt', 'top'));
    fillFace(canvas, part, 'base', 'bottom', palette.sole);
  }
}
