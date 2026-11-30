// Minecraft 64x64 skin UV layout.
//
// A skin is a flat atlas of six box unwraps (head, body, two arms, two
// legs), each with a base layer and an overlay layer. Unwrapping a box of
// width w, height h and depth d at atlas origin (ox, oy) lays its faces
// out as:
//
//   top    (ox+d,     oy,     w, d)
//   bottom (ox+d+w,   oy,     w, d)
//   right  (ox,       oy+d,   d, h)
//   front  (ox+d,     oy+d,   w, h)
//   left   (ox+d+w,   oy+d,   d, h)
//   back   (ox+2d+w,  oy+d,   w, h)
//
// This is the standard 1.8 64x64 layout. All coordinates below follow
// from that geometry; nothing is hard-coded per face.

export const SKIN_SIZE = 64;

// Classic (Steve) arms are 4px wide; slim (Alex) arms are 3px wide.
export const VARIANTS = ['classic', 'slim'];

function unwrap(ox, oy, w, h, d) {
  return {
    top: { x: ox + d, y: oy, w, h: d },
    bottom: { x: ox + d + w, y: oy, w, h: d },
    right: { x: ox, y: oy + d, w: d, h },
    front: { x: ox + d, y: oy + d, w, h },
    left: { x: ox + d + w, y: oy + d, w: d, h },
    back: { x: ox + 2 * d + w, y: oy + d, w, h },
  };
}

// Per-part atlas origins and dimensions, from the 1.8 layout.
// armWidth depends on the variant; everything else is fixed.
export function parts(variant = 'classic') {
  const aw = variant === 'slim' ? 3 : 4;
  if (variant !== 'classic' && variant !== 'slim') {
    throw new Error(`unknown variant "${variant}", expected classic or slim`);
  }
  return {
    head: {
      dims: { w: 8, h: 8, d: 8 },
      base: unwrap(0, 0, 8, 8, 8),
      overlay: unwrap(32, 0, 8, 8, 8),
    },
    body: {
      dims: { w: 8, h: 12, d: 4 },
      base: unwrap(16, 16, 8, 12, 4),
      overlay: unwrap(16, 32, 8, 12, 4),
    },
    rightArm: {
      dims: { w: aw, h: 12, d: 4 },
      base: unwrap(40, 16, aw, 12, 4),
      overlay: unwrap(40, 32, aw, 12, 4),
    },
    leftArm: {
      dims: { w: aw, h: 12, d: 4 },
      base: unwrap(32, 48, aw, 12, 4),
      overlay: unwrap(48, 48, aw, 12, 4),
    },
    rightLeg: {
      dims: { w: 4, h: 12, d: 4 },
      base: unwrap(0, 16, 4, 12, 4),
      overlay: unwrap(0, 32, 4, 12, 4),
    },
    leftLeg: {
      dims: { w: 4, h: 12, d: 4 },
      base: unwrap(16, 48, 4, 12, 4),
      overlay: unwrap(0, 48, 4, 12, 4),
    },
  };
}

// Flat list of every face rect: { part, layer, face, x, y, w, h }.
// layer is 'base', 'overlay', or 'both' (default).
export function faceRects(variant = 'classic', layer = 'both') {
  const out = [];
  for (const [part, def] of Object.entries(parts(variant))) {
    for (const l of ['base', 'overlay']) {
      if (layer !== 'both' && layer !== l) continue;
      for (const [face, r] of Object.entries(def[l])) {
        out.push({ part, layer: l, face, ...r });
      }
    }
  }
  return out;
}

// 64x64 boolean grid: true where a pixel belongs to some rendered face.
// layer is 'base', 'overlay', or 'both' (default).
export function usedGrid(variant = 'classic', layer = 'both') {
  const grid = Array.from({ length: SKIN_SIZE }, () =>
    new Array(SKIN_SIZE).fill(false),
  );
  for (const r of faceRects(variant, layer)) {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        grid[y][x] = true;
      }
    }
  }
  return grid;
}

// Convenience: the rect of one face, e.g. faceRect('classic', 'head', 'base', 'front').
export function faceRect(variant, part, layer, face) {
  const def = parts(variant)[part];
  if (!def) throw new Error(`unknown part "${part}"`);
  const rect = def[layer]?.[face];
  if (!rect) throw new Error(`unknown layer/face "${layer}/${face}"`);
  return { part, layer, face, ...rect };
}
