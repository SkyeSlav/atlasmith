// Structural validity check for a 64x64 skin.
//
// Rules:
//   - every pixel of the base layer must be fully opaque
//     (transparentBase: base pixels with alpha < 255)
//   - every pixel that belongs to no rendered face must be fully
//     transparent (opaqueWhitespace: non-face pixels with alpha != 0)
//
// A valid skin has both lists empty. The check runs on raw RGBA data,
// so the core is pure and testable without any image library; only the
// file-loading path needs sharp.

import { SKIN_SIZE, usedGrid } from './layout.js';

export function alphaAt(data, x, y) {
  return data[(y * SKIN_SIZE + x) * 4 + 3];
}

// data: a Buffer/Uint8Array of 64*64*4 RGBA bytes, row-major.
export function validateRgba(data, variant = 'classic') {
  if (data.length < SKIN_SIZE * SKIN_SIZE * 4) {
    throw new Error(
      `expected ${SKIN_SIZE * SKIN_SIZE * 4} RGBA bytes, got ${data.length}`,
    );
  }
  const base = usedGrid(variant, 'base');
  const any = usedGrid(variant, 'both');
  const problems = { transparentBase: [], opaqueWhitespace: [] };
  for (let y = 0; y < SKIN_SIZE; y++) {
    for (let x = 0; x < SKIN_SIZE; x++) {
      const a = alphaAt(data, x, y);
      if (base[y][x] && a < 255) problems.transparentBase.push([x, y, a]);
      if (!any[y][x] && a !== 0) problems.opaqueWhitespace.push([x, y, a]);
    }
  }
  return problems;
}

export function isValid(problems) {
  return problems.transparentBase.length === 0 && problems.opaqueWhitespace.length === 0;
}

// Load a PNG file and return its raw RGBA bytes. Requires sharp.
export async function loadRgba(path) {
  const { default: sharp } = await import('sharp');
  const { data, info } = await sharp(path)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.width !== SKIN_SIZE || info.height !== SKIN_SIZE) {
    throw new Error(`expected 64x64, got ${info.width}x${info.height}`);
  }
  return data;
}

export async function validateSkin(path, variant = 'classic') {
  const data = await loadRgba(path);
  return validateRgba(data, variant);
}

// CLI: node src/validate.js <skin.png> [classic|slim]
if (import.meta.url === `file://${process.argv[1]}` && process.argv[2]) {
  const variant = process.argv[3] ?? 'classic';
  const problems = await validateSkin(process.argv[2], variant);
  const tb = problems.transparentBase.length;
  const ow = problems.opaqueWhitespace.length;
  console.log(
    `${process.argv[2]} [${variant}]: transparent-base=${tb} opaque-whitespace=${ow}`,
  );
  if (tb) {
    console.log('  sample transparent-base:', problems.transparentBase.slice(0, 5));
  }
  if (ow) {
    console.log('  sample opaque-whitespace:', problems.opaqueWhitespace.slice(0, 5));
  }
  if (tb || ow) process.exitCode = 1;
}
