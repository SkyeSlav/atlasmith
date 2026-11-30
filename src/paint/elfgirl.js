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

// The reference face, as an 8x8 map of palette keys (face-local rows).
// Fringe on rows 0-2, forehead shadow on row 3, the purple eyes on
// rows 4-6, chin on row 7 with a small mouth at x=3-4. Sideburns frame
// the face at x=0 and x=7. Sampled from the reference skin's head front.
const FACE_MAP = [
  ['hair-red-dark', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red-dark'],
  ['hair-red-dark', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red-dark'],
  ['hair-red-dark', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red', 'hair-red-dark'],
  ['skin-shade', 'skin-shade', 'skin-shade', 'skin-shade', 'skin-shade', 'skin-shade', 'skin-shade', 'skin-shade'],
  ['hair-red', 'eye-dark', 'eye-dark-2', 'skin-shade', 'skin-2', 'eye-dark-2', 'eye-dark', 'hair-red'],
  ['eye-dark', 'eye-pale', 'eye-purple', 'skin-2', 'skin', 'eye-purple', 'eye-pale', 'eye-dark'],
  ['eye-dark-2', 'eye-white', 'eye-light', 'skin', 'skin-bright', 'eye-light', 'eye-white', 'eye-dark-2'],
  ['hair-red-dark', 'skin-soft', 'skin', 'skin-shade', 'skin-shade', 'skin', 'skin-soft', 'hair-red-dark'],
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

// Hair gradient bands for an 8-row face (top to bottom): red, lighter
// red, orange, yellow tips on the bottom two rows. `face` shades each
// band for the face it lands on.
function hairBands(palette, face) {
  const c = (name) => faceColor(palette[name], face);
  return [
    [0, 3, c('hair-red')],
    [3, 4, c('hair-red-light')],
    [4, 6, c('hair-orange')],
    [6, 8, c('hair-yellow')],
  ];
}

export function paint(canvas, palette) {
  const c = (name, face) => faceColor(palette[name], face);

  // ---- Head base ----
  // Front: the reference face, pixel for pixel from FACE_MAP.
  const hf = faceRect(variant, 'head', 'base', 'front');
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      fillRect(canvas, hf.x + x, hf.y + y, 1, 1, palette[FACE_MAP[y][x]]);
    }
  }
  // Back and sides: hair gradient.
  for (const face of ['back', 'right', 'left']) {
    fillRows(canvas, 'head', 'base', face, hairBands(palette, face));
  }
  // Top: crown highlight at the front, gradient to yellow tips at the
  // back edge. Bottom: darkest red, under the hair.
  fillRows(canvas, 'head', 'base', 'top', [
    [0, 2, c('hair-highlight', 'top')],
    [2, 4, c('hair-red', 'top')],
    [4, 6, c('hair-orange', 'top')],
    [6, 8, c('hair-yellow', 'top')],
  ]);
  fillFace(canvas, 'head', 'base', 'bottom', c('hair-red-dark', 'bottom'));

  // ---- Head overlay: hair ----
  // Front: bangs on rows 0-1, hair frame down the sides (x=0 and x=7 on
  // rows 2-5, darker on row 6, closing in at row 7), and the white corner
  // accents carried from the reference. The middle stays clear so the
  // base face shows through.
  fillRows(canvas, 'head', 'overlay', 'front', [
    [0, 2, c('hair-red', 'front')],
  ]);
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
    fillRows(canvas, 'head', 'overlay', face, hairBands(palette, face));
  }
  // Top: same crown gradient as the base.
  fillRows(canvas, 'head', 'overlay', 'top', [
    [0, 2, c('hair-highlight', 'top')],
    [2, 4, c('hair-red', 'top')],
    [4, 6, c('hair-orange', 'top')],
    [6, 8, c('hair-yellow', 'top')],
  ]);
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
  // Front: skin shoulders on rows 0-1, bright collar on row 2, blouse
  // from row 3, shade hem on row 11.
  fillRows(canvas, 'body', 'base', 'front', [
    [0, 2, c('skin', 'front')],
    [2, 3, palette['blouse-bright']],
    [3, 11, c('blouse', 'front')],
    [11, 12, palette['blouse-shade']],
  ]);
  // Back and sides: blouse with the same hem.
  for (const face of ['back', 'right', 'left']) {
    fillRows(canvas, 'body', 'base', face, [
      [0, 11, c('blouse', face)],
      [11, 12, palette['blouse-shade']],
    ]);
  }
  // Top: skin (neck/shoulders). Bottom: hem shade.
  fillFace(canvas, 'body', 'base', 'top', c('skin', 'top'));
  fillFace(canvas, 'body', 'base', 'bottom', palette['blouse-shade']);

  // ---- Arms base: long white sleeves (carried from the reference) ----
  // Side faces: bright outer columns, main sleeve in the middle, shaded
  // per face. Top: bright. Bottom: sleeve end.
  for (const part of ['rightArm', 'leftArm']) {
    for (const face of ['front', 'back', 'right', 'left']) {
      const r = faceRect(variant, part, 'base', face);
      fillRect(canvas, r.x, r.y, 1, r.h, c('blouse-bright', face));
      fillRect(canvas, r.x + 1, r.y, r.w - 2, r.h, c('blouse', face));
      fillRect(canvas, r.x + r.w - 1, r.y, 1, r.h, c('blouse-bright', face));
    }
    fillFace(canvas, part, 'base', 'top', c('blouse-bright', 'top'));
    fillFace(canvas, part, 'base', 'bottom', c('blouse', 'bottom'));
  }

  // ---- Legs base: dark skirt, then the reference legs below ----
  // Rows 0-4 skirt, 5-6 skin, 7 sock-top band, 8-9 white socks,
  // 10 black shoes, 11 white sole.
  for (const part of ['rightLeg', 'leftLeg']) {
    for (const face of ['front', 'back', 'right', 'left']) {
      fillRows(canvas, part, 'base', face, [
        [0, 5, c('skirt', face)],
        [5, 7, c('skin', face)],
        [7, 8, palette['blouse-shade']],
        [10, 11, c('shoe', face)],
        [11, 12, palette.sole],
      ]);
      // Socks, rows 8-9: main white with a shade column at the edge.
      const r = faceRect(variant, part, 'base', face);
      fillRect(canvas, r.x, r.y + 8, r.w - 1, 2, c('blouse', face));
      fillRect(canvas, r.x + r.w - 1, r.y + 8, 1, 2, palette['blouse-shade']);
    }
    // Skirt fold lines on the fronts: lighter verticals at local x=1, 3.
    const front = faceRect(variant, part, 'base', 'front');
    for (const lx of [1, 3]) {
      fillRect(canvas, front.x + lx, front.y, 1, 5, palette['skirt-light']);
    }
    fillFace(canvas, part, 'base', 'top', c('skirt', 'top'));
    fillFace(canvas, part, 'base', 'bottom', palette.sole);
  }
}
