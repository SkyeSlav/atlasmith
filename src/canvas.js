// Tiny RGBA canvas: the surface painters draw on.
//
// A canvas is a plain object { width, height, data } where data is a
// Buffer (or Uint8Array) of width*height*4 bytes, row-major RGBA.
// Colors are '#rrggbb' hex strings, or [r, g, b, a] arrays. No alpha
// blending: setPixel and fillRect overwrite, because skin pixels are
// painted, not composited. Overlay layers are separate canvases that the
// renderer composites over the base.

// HSL color helpers (report §2.3): shade steps are taken in HSL, never
// by mixing pure black or white. Lightness clamps to 2..98 inside
// shiftColor, so a shaded color is never pure #000000 or #ffffff.
export function hexToHsl(hex) {
  const [r, g, b] = parseColor(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100 };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return { h, s: s * 100, l: l * 100 };
}

export function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r, g, b;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const to = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

// Shift a hex color in HSL: dh in degrees (wraps), ds/dl in points.
// Deterministic: same input, same output.
export function shiftColor(hex, { dh = 0, ds = 0, dl = 0 } = {}) {
  const { h, s, l } = hexToHsl(hex);
  return hslToHex(h + dh, s + ds, Math.max(2, Math.min(98, l + dl)));
}

// One shade step in HSL (report §2.2: highlight ~15-25% brighter,
// shadow ~20-30% darker per step). Lightening warms the hue toward
// yellow and desaturates; darkening cools it toward purple and saturates.
export const FACE_STEP = { dh: 6, ds: 8, dl: 12 };

// Per-face light (report §2.1): one light from above and slightly in
// front, in whole FACE_STEPs from the base color. Top +1 (lightest),
// front 0 (base), sides and back -1, bottom -2 (darkest).
export const FACE_SHIFT = {
  top: 1,
  front: 0,
  right: -1,
  left: -1,
  back: -1,
  bottom: -2,
};

export function create(width, height) {
  return { width, height, data: Buffer.alloc(width * height * 4, 0) };
}

export function parseColor(color) {
  if (Array.isArray(color)) {
    const [r, g, b, a = 255] = color;
    return [r, g, b, a];
  }
  const m = /^#([0-9a-f]{6})$/i.exec(color);
  if (!m) throw new Error(`bad color "${color}", expected #rrggbb`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff, 255];
}

export function toHex(r, g, b) {
  const h = (v) => v.toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

// Shade a hex color by a fixed factor: >1 lightens, <1 darkens.
// Channels clamp at 0..255, so shading white stays white and shading
// black stays black. Deterministic: same input, same output.
export function shade(hex, factor) {
  const [r, g, b] = parseColor(hex);
  const s = (v) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return toHex(s(r), s(g), s(b));
}

// The shaded color of a palette swatch on a given face: the per-face
// HSL rule above, in whole steps from the base color. Deterministic.
export function faceColor(hex, face) {
  const steps = FACE_SHIFT[face];
  if (steps === undefined) throw new Error(`unknown face "${face}"`);
  if (steps === 0) {
    const [r, g, b] = parseColor(hex);
    return toHex(r, g, b);
  }
  return shiftColor(hex, {
    dh: FACE_STEP.dh * steps,
    ds: -FACE_STEP.ds * steps,
    dl: FACE_STEP.dl * steps,
  });
}

export function setPixel(canvas, x, y, color) {
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) {
    throw new Error(`pixel (${x}, ${y}) outside ${canvas.width}x${canvas.height}`);
  }
  const [r, g, b, a] = parseColor(color);
  const i = (y * canvas.width + x) * 4;
  canvas.data[i] = r;
  canvas.data[i + 1] = g;
  canvas.data[i + 2] = b;
  canvas.data[i + 3] = a;
}

export function getPixel(canvas, x, y) {
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) {
    throw new Error(`pixel (${x}, ${y}) outside ${canvas.width}x${canvas.height}`);
  }
  const i = (y * canvas.width + x) * 4;
  return [
    canvas.data[i],
    canvas.data[i + 1],
    canvas.data[i + 2],
    canvas.data[i + 3],
  ];
}

// Fill a rect. Pixels outside the canvas are clipped, not an error,
// so a painter can overshoot an edge without crashing.
export function fillRect(canvas, x, y, w, h, color) {
  const [r, g, b, a] = parseColor(color);
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(canvas.width, x + w);
  const y1 = Math.min(canvas.height, y + h);
  for (let py = y0; py < y1; py++) {
    for (let px = x0; px < x1; px++) {
      const i = (py * canvas.width + px) * 4;
      canvas.data[i] = r;
      canvas.data[i + 1] = g;
      canvas.data[i + 2] = b;
      canvas.data[i + 3] = a;
    }
  }
}

// Fill the whole canvas with one color (alpha included).
export function fill(canvas, color) {
  fillRect(canvas, 0, 0, canvas.width, canvas.height, color);
}

// Copy one canvas onto another at (dx, dy). Only fully opaque source
// pixels are copied; transparent source pixels leave the destination
// untouched, so an overlay canvas can be blitted over a base canvas.
export function blit(dst, src, dx, dy) {
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const si = (y * src.width + x) * 4;
      if (src.data[si + 3] === 0) continue;
      const tx = dx + x;
      const ty = dy + y;
      if (tx < 0 || ty < 0 || tx >= dst.width || ty >= dst.height) continue;
      const di = (ty * dst.width + tx) * 4;
      dst.data[di] = src.data[si];
      dst.data[di + 1] = src.data[si + 1];
      dst.data[di + 2] = src.data[si + 2];
      dst.data[di + 3] = src.data[si + 3];
    }
  }
}
