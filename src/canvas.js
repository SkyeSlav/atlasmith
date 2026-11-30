// Tiny RGBA canvas: the surface painters draw on.
//
// A canvas is a plain object { width, height, data } where data is a
// Buffer (or Uint8Array) of width*height*4 bytes, row-major RGBA.
// Colors are '#rrggbb' hex strings, or [r, g, b, a] arrays. No alpha
// blending: setPixel and fillRect overwrite, because skin pixels are
// painted, not composited. Overlay layers are separate canvases that the
// renderer composites over the base.

// Fixed shade rule (spec section 3.5): top lightest, front neutral, sides
// darker, back slightly darker than front, bottom darkest.
export const FACE_SHADE = {
  top: 1.18,
  front: 1.0,
  right: 0.88,
  left: 0.88,
  back: 0.94,
  bottom: 0.75,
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

// The shaded color of a palette swatch on a given face.
export function faceColor(hex, face) {
  const factor = FACE_SHADE[face];
  if (factor === undefined) throw new Error(`unknown face "${face}"`);
  return shade(hex, factor);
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
