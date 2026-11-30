// Palette tables, one per character.
//
// Every color a painter uses lives here. Painters take the palette as an
// argument and must not contain literal hex values of their own, so a
// swatch change is a one-line edit and a re-render, never a hunt through
// painter code.
//
// Rebuilt 2026-11-30 (step 1 of the v3 repaint) from the real-skins
// research (report §2 G1/G7, §3 R1/R9): the 15-colour cap is retired.
// Real top skins use ~40 distinct colours (median 41), hair ramps of
// 5-9 colours with steps of at most 25 RGB units inside ONE hue family.
// This palette has 39 distinct colours: a 10-step hair ramp, a 6-step
// red-orange-yellow tips ramp, 6 skin shades, and 5 each for blouse,
// dark and eyes, plus a blush pink and the shared near-white. Ramps are
// built by HSL interpolation between measured anchors, so consecutive
// steps stay small (hair max ~19, tips max ~24, all others max ~19).
// Shadows go cooler (hue toward purple/blue), more saturated and
// darker; highlights go warmer (hue toward yellow) and lighter. Never
// shade by mixing pure black/white: lightness clamps to 2..98 in
// shiftColor, and no palette value is #000000 or #ffffff.
//
// Anchors kept from v2 where the face test pins them: hair shadow
// #832138, skin shadow #ffded2, skin deep #f7c4b1. The eye light is
// NOT kept: #bd8fcf sat 128 RGB units from the eye base, which no
// 5-step ramp can span in steps of 20, so the eye ramp is 5 close
// shades around the measured base instead.
//
// Elf girl palette: measured 2026-11-30 from the user's current SkyeSlav
// skin (references/skyeslav-current-skin.png, UUID
// c3b822e147ac4c7cbdf6a8370fec6792). The measured values replace the brief
// values wherever they differ. The eye purple is #5a40b8, sampled from
// the reference eyes; the brief value #7b5cff was wrong. Hair-orange and
// hair-yellow are the evolution (gradient tips), not in the reference.

import { shiftColor, hexToHsl, hslToHex } from '../canvas.js';

// Linear interpolation between two hex colours in HSL, t in [0, 1].
// Hue takes the short way around the wheel. Deterministic.
export function lerpHsl(a, b, t) {
  const ha = hexToHsl(a);
  const hb = hexToHsl(b);
  let dh = hb.h - ha.h;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  return hslToHex(ha.h + dh * t, ha.s + (hb.s - ha.s) * t, ha.l + (hb.l - ha.l) * t);
}

// Measured bases, one per material.
const HAIR_BASE = '#a13b4c'; // hair reds, measured
const SKIN_BASE = '#ffede6'; // skin, measured
const EYE_BASE = '#5a40b8'; // eyes, measured
const BLOUSE_BASE = '#f2f2f2'; // white top, measured
const DARK_BASE = '#0c0c0c'; // dark bottom, measured

// The shared near-white highlight (measured blouse-bright): skin,
// blouse and eye highlights all land here.
const NEAR_WHITE = '#fffdfd';

// Anchors derived in HSL from the measured bases. Each lands on (or
// within a few RGB units of) the measured step value noted beside it.
const HAIR_SHADOW = '#832138'; // v2 shadow, face-test pinned; cf. measured #802137
const HAIR_DARK = shiftColor(HAIR_SHADOW, { dh: -2, ds: 2, dl: -4 }); // #741b33
const HAIR_LIGHT = shiftColor(HAIR_BASE, { dh: 12, ds: 4, dl: 16 }); // #cb6662
const SKIN_SHADOW = shiftColor(SKIN_BASE, { dl: -4 }); // #ffded2, face-test pinned
const SKIN_DEEP = shiftColor(SKIN_BASE, { dh: 0, ds: -18, dl: -12 }); // #f7c4b1, face-test pinned
const BLUSH = shiftColor(SKIN_BASE, { dh: -6, ds: 0, dl: -8 }); // #ffc9bd, pink tint for row 7
const DARK_LIGHT = '#131316'; // measured skirt-light

// Ramps per material, dark -> light. The hair gradient
// (red -> orange -> yellow tips) is a SECOND ramp, confined to the
// bottom 3 rows of the back/side faces in step 2, not a journey across
// the whole hair.
export const ELFGIRL_RAMPS = {
  hair: [
    HAIR_DARK,
    HAIR_SHADOW,
    lerpHsl(HAIR_SHADOW, HAIR_BASE, 1 / 3),
    lerpHsl(HAIR_SHADOW, HAIR_BASE, 2 / 3),
    HAIR_BASE,
    lerpHsl(HAIR_BASE, HAIR_LIGHT, 0.2),
    lerpHsl(HAIR_BASE, HAIR_LIGHT, 0.4),
    lerpHsl(HAIR_BASE, HAIR_LIGHT, 0.6),
    lerpHsl(HAIR_BASE, HAIR_LIGHT, 0.8),
    HAIR_LIGHT,
  ],
  tips: [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => lerpHsl('#e86a2e', '#fedb36', t)),
  skin: [
    SKIN_DEEP,
    lerpHsl(SKIN_SHADOW, SKIN_DEEP, 2 / 3),
    lerpHsl(SKIN_SHADOW, SKIN_DEEP, 1 / 3),
    SKIN_SHADOW,
    shiftColor(SKIN_BASE, { dl: -2 }),
    SKIN_BASE,
  ],
  blouse: [-12, -8, -4, 0, 3].map((dl) => shiftColor(BLOUSE_BASE, { dl })),
  dark: [
    DARK_BASE,
    DARK_LIGHT,
    shiftColor(DARK_BASE, { dl: 6 }),
    shiftColor(DARK_BASE, { dl: 9 }),
    shiftColor(DARK_BASE, { dl: 12 }),
  ],
  eyes: [-7, -3.5, 0, 3.5, 7].map((dl) => shiftColor(EYE_BASE, { dl })),
};

const { hair, tips, skin, blouse, dark, eyes } = ELFGIRL_RAMPS;

export const ELFGIRL_PALETTE = {
  // Hair reds: ramp steps, plus the gradient tips (evolution).
  // The v2 painter keys keep their v2 values where the face test pins
  // them (hair-red-dark, hair-red); the light steps are the new ramp.
  'hair-red-dark': hair[1],
  'hair-red': hair[4],
  'hair-red-2': hair[4],
  'hair-red-light': hair[7],
  'hair-highlight': hair[9],
  'hair-orange': tips[0],
  'hair-yellow': tips[5],
  // Indexed ramp steps, for step 2 (mottle, strands, gradient zones).
  ...Object.fromEntries(hair.map((c, i) => [`hair${i}`, c])),
  ...Object.fromEntries(tips.map((c, i) => [`tip${i}`, c])),
  // Skin, measured base; shadow/deep are the pinned ramp steps.
  // Ramps run dark -> light, so the base is the last skin step.
  skin: skin[5],
  'skin-2': skin[3],
  'skin-shade': skin[0],
  'skin-soft': skin[2],
  'skin-bright': NEAR_WHITE,
  blush: BLUSH,
  ...Object.fromEntries(skin.map((c, i) => [`skin${i}`, c])),
  // Eyes, measured base; light is the ramp step above base (the v2
  // #bd8fcf sat 128 units from the base, too far for a 5-step ramp).
  'eye-dark': eyes[0],
  'eye-dark-2': eyes[1],
  'eye-purple': eyes[2],
  'eye-light': eyes[3],
  'eye-pale': eyes[4],
  'eye-white': NEAR_WHITE,
  ...Object.fromEntries(eyes.map((c, i) => [`eye${i}`, c])),
  // White top, measured base; shade is the ramp step.
  // blouse-bright stays the shared near-white: the v2 painter paints
  // the head-overlay corner accents with it, and the corner test pins
  // #fffdfd there. Step 2 drops those accents (report G8).
  blouse: blouse[3],
  'blouse-bright': NEAR_WHITE,
  'blouse-shade': blouse[1],
  ...Object.fromEntries(blouse.map((c, i) => [`blouse${i}`, c])),
  // Dark bottom, measured base; light step is the measured skirt-light.
  skirt: dark[0],
  'skirt-2': dark[1],
  'skirt-light': dark[1],
  shoe: dark[0],
  sole: NEAR_WHITE,
  ...Object.fromEntries(dark.map((c, i) => [`dark${i}`, c])),
};
