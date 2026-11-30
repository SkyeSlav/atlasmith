// Palette tables, one per character.
//
// Every color a painter uses lives here. Painters take the palette as an
// argument and must not contain literal hex values of their own, so a
// swatch change is a one-line edit and a re-render, never a hunt through
// painter code.
//
// Elf girl palette: measured 2026-11-30 from the user's current SkyeSlav
// skin (references/skyeslav-current-skin.png, UUID
// c3b822e147ac4c7cbdf6a8370fec6792). The measured values replace the brief
// values wherever they differ. The eye purple is #5a40b8, sampled from
// the reference eyes; the brief value #7b5cff was wrong. Hair-orange and
// hair-yellow are the evolution (gradient tips), not in the reference.

export const ELFGIRL_PALETTE = {
  // Hair reds, measured from the reference skin.
  'hair-red-dark': '#802137',
  'hair-red': '#a13b4c',
  'hair-red-2': '#c25b64',
  'hair-red-light': '#db7979',
  'hair-highlight': '#f09f99',
  // Gradient tips (evolution).
  'hair-orange': '#e86a2e',
  'hair-yellow': '#fedb36',
  // Skin, measured.
  skin: '#ffede6',
  'skin-2': '#ffddcf',
  'skin-shade': '#f7c5b0',
  'skin-soft': '#ffd3cf',
  'skin-bright': '#fff8f5',
  // Eyes, measured from the reference face.
  'eye-dark': '#282630',
  'eye-dark-2': '#3d3f4a',
  'eye-purple': '#5a40b8',
  'eye-light': '#b391e3',
  'eye-pale': '#cbc1d9',
  'eye-white': '#fff5ff',
  // White top, measured.
  blouse: '#f2f2f2',
  'blouse-bright': '#fffdfd',
  'blouse-shade': '#d4d4d4',
  // Dark bottom, measured.
  skirt: '#0c0c0c',
  'skirt-2': '#0a0a0a',
  'skirt-light': '#0f0f0f',
  shoe: '#131316',
  sole: '#ffffff',
};
