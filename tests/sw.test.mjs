import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const sw = readFileSync('sw.js', 'utf8');
const assets = JSON.parse(sw.match(/const ASSETS = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));

test('cache name matches content hash (run npm run stamp)', async () => {
  const { assetHash } = await import('../scripts/stamp-sw.mjs');
  assert.equal(sw.match(/const CACHE = '([^']+)'/)[1], `qp-${assetHash(assets)}`);
});

test('precache bypasses HTTP cache', () => {
  assert.match(sw, /cache: 'reload'/);
});

test('every precached asset exists', () => {
  for (const a of assets) if (a !== './') assert.ok(existsSync(a.replace(/^\.\//, '')), a);
});

test('all app files are precached', () => {
  const need = ['./', './index.html', './styles.css', './app.js', './manifest.webmanifest',
    ...['lib', 'data', 'vendor', 'icons'].flatMap((d) => readdirSync(d).map((f) => `./${d}/${f}`))];
  for (const n of need) assert.ok(assets.includes(n), `missing ${n}`);
});

test('no remote resources in app files', () => {
  const files = ['index.html', 'app.js', 'sw.js', 'manifest.webmanifest', ...['lib', 'data'].flatMap((d) => readdirSync(d).map((f) => `${d}/${f}`))];
  for (const f of files) assert.doesNotMatch(readFileSync(f, 'utf8'), /(src|href|import[^'"]*from)\s*=?\s*['"]https?:/, f);
});

test('index.html wires manifest, icon and SW', () => {
  const html = readFileSync('index.html', 'utf8');
  assert.match(html, /rel="manifest" href="manifest.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon" href="icons\/icon-180.png"/);
  assert.match(readFileSync('app.js', 'utf8'), /serviceWorker\.register\('\.\/sw\.js'\)/);
});
