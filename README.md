# Atlasmith

Paint Minecraft skins by code.

Atlasmith draws a 64x64 Minecraft skin with a script, at exact atlas
coordinates, from a fixed palette. No image model, no network, no luck:
the same painter always produces a byte-identical PNG, and every pixel is
a named rect in code, so a fix is a one-line change.

## Status

Scaffold plus the first painter (0.0.1). The layout, validator, canvas,
renderer, painter registry, and CLI are in place, and `elfgirl` is
registered: the elf girl is the next skin iteration of the SkyeSlav
account, so it is painted first. Fixive follows.

## Install

Requires Node.js 18+.

```sh
npm install
```

## Usage

```sh
node src/paint.js <character> <out.png> [--variant classic|slim] [--preview]
```

`<character>` is a registered painter name. `--variant` must match the
painter's variant (classic is 4px arms, slim is 3px arms). `--preview`
also writes a 3-view PNG (front, back, side) next to the output.

Every paint runs the validation gate: the base layer must be fully opaque
and never-rendered whitespace fully transparent. A failing paint exits
non-zero and prints the failing coordinates instead of writing a bad skin.

```sh
node src/validate.js <skin.png> [classic|slim]
```

Checks a skin file directly and prints the two problem counts.

## How it works

A Minecraft 64x64 skin is a flat atlas: six box unwraps (head, body, two
arms, two legs), each with a base layer and an overlay layer. `src/layout.js`
computes every face rect from that geometry. A painter fills those rects
from its palette on a small RGBA canvas (`src/canvas.js`), with a fixed
shade rule per face (top lightest, front neutral, sides darker, back
slightly darker than front, bottom darkest). `src/validate.js` then proves
the result is structurally valid, and `src/render.js` draws the front, back,
and side previews.

## License

MIT
