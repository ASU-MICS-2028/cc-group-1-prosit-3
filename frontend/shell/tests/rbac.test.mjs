import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, '..', '..');

const EXPECTED_REMOTES = [
  'overview-mf',
  'waste-mf',
  'power-mf',
  'traffic-mf',
  'borlapass-mf',
  'accramove-mf',
  'myfeeder-mf',
  'citizen-mf',
  'planning-mf',
  'community-mf',
  'opendata-mf',
];

test('shell and all 11 remote micro-frontends exist with required federation contracts', () => {
  assert.ok(fs.existsSync(path.join(frontendRoot, 'shell', 'webpack.common.js')));
  assert.ok(fs.existsSync(path.join(frontendRoot, 'shell', 'src', 'modules', 'registry.ts')));

  for (const remote of EXPECTED_REMOTES) {
    const dir = path.join(frontendRoot, remote);
    assert.ok(fs.existsSync(path.join(dir, 'webpack.common.js')), `${remote} missing webpack.common.js`);
    assert.ok(fs.existsSync(path.join(dir, 'src', 'manifest.ts')), `${remote} missing src/manifest.ts`);
    assert.ok(fs.existsSync(path.join(dir, 'src', 'App.tsx')), `${remote} missing src/App.tsx`);
  }
});

test('shell registry fetches dynamically from /api/v1/shell/registry instead of hardcoding remotes', () => {
  const registrySource = fs.readFileSync(
    path.join(frontendRoot, 'shell', 'src', 'modules', 'registry.ts'),
    'utf-8',
  );
  assert.match(registrySource, /\/api\/v1\/shell\/registry/);
  assert.match(registrySource, /X-User-Role/);
});
