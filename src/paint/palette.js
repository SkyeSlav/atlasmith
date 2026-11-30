// Palette tables, one per character.
//
// Every color a painter uses lives here. Painters take the palette as an
// argument and must not contain literal hex values of their own, so a
// swatch change is a one-line edit and a re-render, never a hunt through
// painter code.
//
// Rebuilt 2026-11-30 (step 1 of the v2 repaint) from the skin-painting
// research (report §2, §7): at most 15 distinct colours, one 4-slot ramp
// (highlight / base / shadow / deep) per material, stepped in HSL from
// the measured base colours. Shadows go cooler (hue toward purple/blue),
// more saturated and darker; highlights go warmer (hue toward yellow)
// and lighter. Never shade by mixing pure black/white: lightness clamps
// to 2..98 in shiftColor, and no palette value is #000000 or #ffffff.
// Slots alias where the 15-colour cap forces sharing: the darkest
// neutral #0c0c0c doubles as the eye shadow/deep and the dark
// shadow/deep, the hair deep reuses the hair shadow, the blouse deep
// reuses the blouse shadow, and the near-white #fffdfd is the shared
// highlight for skin, blouse and eyes. One measured quirk is kept as
// measured: the reference's light hair is more saturated than its base,
// so the hair highlight step raises saturation to land on it instead of
// desaturating.
//
// Elf girl palette: measured 2026-11-30 from the user's current SkyeSlav
// skin (references/skyeslav-current-skin.png, UUID
// c3b822e147ac4c7cbdf6a8370fec6792). The measured values replace the brief
// values wherever they differ. The eye purple is #5a40b8, sampled from
// the reference eyes; the brief value #7b5cff was wrong. Hair-orange and
// hair-yellow are the evolution (gradient tips), not in the reference.

import { shiftColor } from '../canvas.js';

// Measured bases, one per material.
const HAIR_BASE = '#a13b4c'; // hair reds, measured
const SKIN_BASE = '#ffede6'; // skin, measured
const EYE_BASE = '#5a40b8'; // eyes, measured
const BLOUSE_BASE = '#f2f2f2'; // white top, measured
const DARK_BASE = '#0c0c0c'; // dark bottom, measured

// The shared near-white highlight (measured blouse-bright): skin,
// blouse and eye highlights all land here, so the palette stays under
// the 15-colour cap without a fourth near-white.
const NEAR_WHITE = '#fffdfd';

// Ramp steps derived in HSL from the measured bases. Each lands within
// a few RGB units of the measured step value noted beside it.
const HAIR_HIGHLIGHT = shiftColor(HAIR_BASE, { dh: 10, ds: 12, dl: 24 }); // cf. measured #db7979
const HAIR_SHADOW = shiftColor(HAIR_BASE, { dh: -4, ds: 13, dl: -11 }); // cf. measured #802137
const SKIN_SHADOW = shiftColor(SKIN_BASE, { dh: 0, ds: 0, dl: -4 }); // cf. measured #ffddcf
const SKIN_DEEP = shiftColor(SKIN_BASE, { dh: 0, ds: -18, dl: -12 }); // cf. measured #f7c5b0
const EYE_LIGHT = shiftColor(EYE_BASE, { dh: 30, ds: -8, dl: 20 }); // purple highlight toward red
const BLOUSE_SHADOW = shiftColor(BLOUSE_BASE, { dh: 0, ds: 0, dl: -8 }); // cf. measured #d4d4d4
const DARK_LIGHT = '#131316'; // measured skirt-light

// Ramps per material: highlight / base / shadow / deep. The hair
// gradient (red -> orange -> yellow tips) is the highlight side of the
// hair ramp, extended in hue; its steps are the fixed evolution colours
// in the palette below, not shade steps.
export const ELFGIRL_RAMPS = {
  hair: {
    highlight: HAIR_HIGHLIGHT,
    base: HAIR_BASE,
    shadow: HAIR_SHADOW,
    deep: HAIR_SHADOW, // reuses shadow (cap)
  },
  skin: {
    highlight: NEAR_WHITE,
    base: SKIN_BASE,
    shadow: SKIN_SHADOW,
    deep: SKIN_DEEP,
  },
  eyes: {
    highlight: EYE_LIGHT,
    base: EYE_BASE,
    shadow: DARK_BASE, // shared darkest neutral (cap)
    deep: DARK_BASE,
  },
  blouse: {
    highlight: NEAR_WHITE,
    base: BLOUSE_BASE,
    shadow: BLOUSE_SHADOW,
    deep: BLOUSE_SHADOW, // reuses shadow (cap)
  },
  dark: {
    highlight: DARK_LIGHT,
    base: DARK_BASE,
    shadow: DARK_BASE, // already near-black; shadow reuses base (cap)
    deep: DARK_BASE,
  },
};

export const ELFGIRL_PALETTE = {
  // Hair reds: ramp steps, plus the gradient tips (evolution).
  'hair-red-dark': ELFGIRL_RAMPS.hair.shadow,
  'hair-red': HAIR_BASE,
  'hair-red-2': HAIR_BASE,
  'hair-red-light': ELFGIRL_RAMPS.hair.highlight,
  'hair-highlight': ELFGIRL_RAMPS.hair.highlight,
  'hair-orange': '#e86a2e',
  'hair-yellow': '#fedb36',
  // Skin, measured base; shadow/deep are the ramp steps.
  skin: SKIN_BASE,
  'skin-2': ELFGIRL_RAMPS.skin.shadow,
  'skin-shade': ELFGIRL_RAMPS.skin.deep,
  'skin-soft': ELFGIRL_RAMPS.skin.shadow,
  'skin-bright': NEAR_WHITE,
  // Eyes, measured base; light is the ramp highlight, darks are the
  // shared darkest neutral.
  'eye-dark': DARK_BASE,
  'eye-dark-2': DARK_BASE,
  'eye-purple': EYE_BASE,
  'eye-light': ELFGIRL_RAMPS.eyes.highlight,
  'eye-pale': ELFGIRL_RAMPS.eyes.highlight,
  'eye-white': NEAR_WHITE,
  // White top, measured base; shade is the ramp step.
  blouse: BLOUSE_BASE,
  'blouse-bright': NEAR_WHITE,
  'blouse-shade': ELFGIRL_RAMPS.blouse.shadow,
  // Dark bottom, measured base; light step is the measured skirt-light.
  skirt: DARK_BASE,
  'skirt-2': DARK_BASE,
  'skirt-light': ELFGIRL_RAMPS.dark.highlight,
  shoe: DARK_BASE,
  sole: NEAR_WHITE,
};
