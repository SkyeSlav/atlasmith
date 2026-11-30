// Painter registry.
//
// A painter entry is { paint, variant, palette }:
//   paint(canvas, palette)  draws the character onto a 64x64 RGBA canvas
//   variant                 'classic' (4px arms) or 'slim' (3px arms)
//   palette                 the character's palette table (hex strings)
//
// Painters register themselves here. The first painter, elfgirl, is
// registered at the bottom of this file; Fixive follows.

import { ELFGIRL_PALETTE } from './palette.js';
import { paint as paintElfgirl, variant as elfgirlVariant } from './elfgirl.js';

const registry = new Map();

export function register(name, entry) {
  if (typeof entry?.paint !== 'function') {
    throw new Error(`painter "${name}" must provide a paint(canvas, palette) function`);
  }
  if (entry.variant !== 'classic' && entry.variant !== 'slim') {
    throw new Error(`painter "${name}" must declare variant classic or slim`);
  }
  if (!entry.palette || typeof entry.palette !== 'object') {
    throw new Error(`painter "${name}" must provide a palette table`);
  }
  registry.set(name, entry);
}

export function list() {
  return [...registry.keys()].sort();
}

export function has(name) {
  return registry.has(name);
}

export function get(name) {
  const entry = registry.get(name);
  if (!entry) {
    const available = list();
    const suffix =
      available.length === 0
        ? 'No painters registered yet. The first painter has not been built.'
        : `Available painters: ${available.join(', ')}.`;
    throw new Error(`Unknown character "${name}". ${suffix}`);
  }
  return entry;
}

// Registered painters.
register('elfgirl', {
  paint: paintElfgirl,
  variant: elfgirlVariant,
  palette: ELFGIRL_PALETTE,
});
