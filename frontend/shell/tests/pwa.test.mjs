import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const shellRoot = path.resolve(__dirname, '..');
const publicDir = path.join(shellRoot, 'public');

test('the web app manifest makes the app installable from the site root', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(publicDir, 'manifest.webmanifest'), 'utf-8'));
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.name && manifest.short_name);
  const sizes = manifest.icons.map((icon) => `${icon.sizes}:${icon.purpose}`);
  assert.ok(sizes.includes('192x192:any') && sizes.includes('512x512:any') && sizes.includes('512x512:maskable'));
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.join(publicDir, icon.src)), `missing ${icon.src}`);
  }
});

test('index.html links the manifest and the iPhone home screen icon', () => {
  const html = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf-8');
  assert.match(html, /<link rel="manifest" href="\/manifest\.webmanifest"/);
  assert.match(html, /<link rel="apple-touch-icon" href="\/icons\/apple-touch-icon\.png"/);
  assert.ok(fs.existsSync(path.join(publicDir, 'icons', 'apple-touch-icon.png')));
});

test('the service worker never answers live data requests', () => {
  const sw = fs.readFileSync(path.join(publicDir, 'sw.js'), 'utf-8');
  const match = sw.match(/const NEVER_CACHE = (\/.*\/);/);
  assert.ok(match, 'NEVER_CACHE pattern not found');
  const neverCache = new RegExp(match[1].slice(1, -1));
  for (const p of ['/api/v1/waste/bins', '/api/v1/shell/registry', '/health', '/openapi/v1.json']) {
    assert.ok(neverCache.test(p), `${p} must bypass the cache`);
  }
  for (const p of ['/index.html', '/remotes/citizen/remoteEntry.js', '/apiary.js']) {
    assert.ok(!neverCache.test(p), `${p} should be cacheable`);
  }
});

test('nginx serves the worker and manifest uncached with the right types', () => {
  const conf = fs.readFileSync(path.join(shellRoot, '..', 'nginx.conf'), 'utf-8');
  for (const [file, type] of [['sw.js', 'application/javascript'], ['manifest.webmanifest', 'application/manifest+json']]) {
    const block = conf.match(new RegExp(`location = /${file.replace('.', '\\.')} \\{([^}]*\\}[^}]*)\\}`));
    assert.ok(block, `no location for /${file}`);
    assert.match(block[1], new RegExp(`default_type ${type.replace('+', '\\+')}`));
    assert.match(block[1], /Cache-Control "no-cache"/);
  }
});
