// CLI tests: unknown character exits non-zero with a clear message;
// --help and no-args print usage and exit 0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const CLI = fileURLToPath(new URL('../src/paint.js', import.meta.url));

function runCli(args) {
  return spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
}

test('cli: unknown character exits non-zero with a clear message', () => {
  const r = runCli(['nosuchchar', 'out.png']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Unknown character "nosuchchar"/);
  assert.match(r.stderr, /Available painters: elfgirl/);
});

test('cli: no arguments prints usage and exits 0', () => {
  const r = runCli([]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Usage: node src\/paint\.js/);
});

test('cli: --help prints usage and exits 0', () => {
  const r = runCli(['--help']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Atlasmith/);
});

test('cli: missing output path exits non-zero', () => {
  const r = runCli(['elfgirl']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /missing arguments/);
});

test('cli: unknown option exits non-zero', () => {
  const r = runCli(['elfgirl', 'out.png', '--bogus']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /unknown option "--bogus"/);
});

test('cli: wrong variant for the painter exits non-zero', () => {
  const r = runCli(['elfgirl', 'out.png', '--variant', 'classic']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /elfgirl.*slim-only|cannot paint with --variant classic/);
});
