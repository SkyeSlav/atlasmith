// Front / back / side preview renderer.
//
// Builds preview images from raw 64x64 skin RGBA data, using the face
// rects in layout.js. Everything is drawn on plain RGBA canvases with
// nearest-neighbour scaling (no smoothing), so previews stay pixel-crisp.
// Only the final PNG encode needs sharp.
//
// A front view stacks the parts like a paper doll:
//   head front over body front, arms at the sides, legs below.
// The back view is the same with back faces. The side view uses the
// right-side faces. Overlay faces are drawn over their base faces at
// the same position.

import { create, blit } from './canvas.js';
import { faceRect, parts } from './layout.js';

export const DEFAULT_SCALE = 8;

// Copy one face rect from the skin onto a destination canvas, scaled by
// `scale` with nearest-neighbour sampling. The overlay face of the same
// part is drawn on top when layer is 'both' (the default).
export function drawFace(dst, skin, variant, part, face, dx, dy, scale = DEFAULT_SCALE) {
  for (const layer of ['base', 'overlay']) {
    const r = faceRect(variant, part, layer, face);
    for (let y = 0; y < r.h; y++) {
      for (let x = 0; x < r.w; x++) {
        const si = ((r.y + y) * 64 + (r.x + x)) * 4;
        const a = skin.data[si + 3];
        if (a === 0) continue;
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) {
            const tx = dx + (x * scale + sx);
            const ty = dy + (y * scale + sy);
            if (tx < 0 || ty < 0 || tx >= dst.width || ty >= dst.height) continue;
            const di = (ty * dst.width + tx) * 4;
            dst.data[di] = skin.data[si];
            dst.data[di + 1] = skin.data[si + 1];
            dst.data[di + 2] = skin.data[si + 2];
            dst.data[di + 3] = a;
          }
        }
      }
    }
  }
}

// One paper-doll view (front, back, or the right side).
// Returns a canvas of ((armW + 8 + armW) * scale) x ((8 + 12 + 12) * scale).
export function renderView(skin, variant, view, scale = DEFAULT_SCALE) {
  const p = parts(variant);
  const armW = p.rightArm.dims.w;
  const width = (armW + 8 + armW) * scale;
  const height = (8 + 12 + 12) * scale;
  const dst = create(width, height);
  const face = view === 'side' ? 'right' : view;
  // Head row.
  drawFace(dst, skin, variant, 'head', face, armW * scale, 0, scale);
  // Body row: arms flank the body.
  drawFace(dst, skin, variant, 'rightArm', face, 0, 8 * scale, scale);
  drawFace(dst, skin, variant, 'body', face, armW * scale, 8 * scale, scale);
  drawFace(dst, skin, variant, 'leftArm', face, (armW + 8) * scale, 8 * scale, scale);
  // Leg row.
  drawFace(dst, skin, variant, 'rightLeg', face, armW * scale, 20 * scale, scale);
  drawFace(dst, skin, variant, 'leftLeg', face, (armW + 8) * scale, 20 * scale, scale);
  return dst;
}

export function renderFront(skin, variant, scale = DEFAULT_SCALE) {
  return renderView(skin, variant, 'front', scale);
}

export function renderBack(skin, variant, scale = DEFAULT_SCALE) {
  return renderView(skin, variant, 'back', scale);
}

export function renderSide(skin, variant, scale = DEFAULT_SCALE) {
  return renderView(skin, variant, 'side', scale);
}

// Three views side by side: front | back | side, with a gap between them.
// Returns a canvas; use toPng/writePng to save it.
export function renderThreeView(skin, variant, scale = DEFAULT_SCALE, gap = 2 * DEFAULT_SCALE) {
  const views = [
    renderFront(skin, variant, scale),
    renderBack(skin, variant, scale),
    renderSide(skin, variant, scale),
  ];
  const width = views[0].width * 3 + gap * 2;
  const height = views[0].height;
  const dst = create(width, height);
  views.forEach((view, i) => {
    blit(dst, view, i * (views[0].width + gap), 0);
  });
  return dst;
}

// Encode a canvas as a PNG buffer. Requires sharp.
export async function toPng(canvas) {
  const { default: sharp } = await import('sharp');
  return sharp(canvas.data, {
    raw: { width: canvas.width, height: canvas.height, channels: 4 },
  })
    .png()
    .toBuffer();
}

// Write a canvas to a PNG file. Requires sharp.
export async function writePng(canvas, path) {
  const { default: sharp } = await import('sharp');
  await sharp(canvas.data, {
    raw: { width: canvas.width, height: canvas.height, channels: 4 },
  })
    .png()
    .toFile(path);
}
