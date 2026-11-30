// Atlasmith CLI: paint a character skin by code.
//
// Usage:
//   node src/paint.js <character> <out.png> [--variant classic|slim] [--preview]
//
// The painter draws onto a 64x64 canvas, the validation gate runs, and
// only a valid skin is written. --preview also writes a 3-view PNG
// (front, back, side) next to the output, named <out>.preview.png.
// Exit code is non-zero on any failure, with the reason on stderr.

import { create } from './canvas.js';
import { get } from './paint/index.js';
import { renderThreeView, writePng } from './render.js';
import { validateRgba, isValid } from './validate.js';
import { SKIN_SIZE } from './layout.js';

const USAGE = `Atlasmith: paint a Minecraft skin by code.
Usage: node src/paint.js <character> <out.png> [--variant classic|slim] [--preview]`;

function fail(message) {
  console.error(`atlasmith: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const positional = [];
  let variant;
  let preview = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--preview') {
      preview = true;
    } else if (arg === '--variant') {
      variant = argv[++i];
      if (!variant || variant.startsWith('--')) {
        fail('--variant needs a value: classic or slim');
      }
    } else if (arg.startsWith('--variant=')) {
      variant = arg.slice('--variant='.length);
    } else if (arg.startsWith('--')) {
      fail(`unknown option "${arg}"`);
    } else {
      positional.push(arg);
    }
  }
  return { character: positional[0], out: positional[1], variant, preview };
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
    console.log(USAGE);
    return;
  }
  const { character, out, variant, preview } = parseArgs(argv);
  if (!character || !out) fail(`missing arguments.\n${USAGE}`);

  let entry;
  try {
    entry = get(character);
  } catch (err) {
    fail(err.message);
  }

  const useVariant = variant ?? entry.variant;
  if (useVariant !== entry.variant) {
    fail(
      `"${character}" is ${entry.variant}-only, cannot paint with --variant ${useVariant}.`,
    );
  }

  const canvas = create(SKIN_SIZE, SKIN_SIZE);
  entry.paint(canvas, entry.palette);

  const problems = validateRgba(canvas.data, useVariant);
  if (!isValid(problems)) {
    const tb = problems.transparentBase.length;
    const ow = problems.opaqueWhitespace.length;
    console.error(
      `atlasmith: "${character}" failed validation: transparent-base=${tb} opaque-whitespace=${ow}`,
    );
    if (tb) {
      console.error('  transparent-base:', problems.transparentBase.slice(0, 10));
    }
    if (ow) {
      console.error('  opaque-whitespace:', problems.opaqueWhitespace.slice(0, 10));
    }
    process.exit(1);
  }

  await writePng(canvas, out);
  console.log(`atlasmith: wrote ${out} [${useVariant}]`);

  if (preview) {
    const previewPath = out.replace(/\.png$/i, '') + '.preview.png';
    const view = renderThreeView(canvas, useVariant);
    await writePng(view, previewPath);
    console.log(`atlasmith: wrote ${previewPath}`);
  }
}

main().catch((err) => {
  // writePng needs sharp; a missing install must read as a plain error.
  if (err.code === 'ERR_MODULE_NOT_FOUND') {
    fail('sharp is not installed. Run `npm install` first.');
  }
  fail(err.message);
});
