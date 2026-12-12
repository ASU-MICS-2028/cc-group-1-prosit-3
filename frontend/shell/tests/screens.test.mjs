import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(frontendRoot, ...p), 'utf-8');

const REMOTES = fs
  .readdirSync(frontendRoot)
  .filter((d) => d.endsWith('-mf') && fs.existsSync(path.join(frontendRoot, d, 'src', 'manifest.ts')));

const pageFiles = (remote) => {
  const dir = path.join(frontendRoot, remote, 'src', 'pages');
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.tsx')).map((f) => path.join(dir, f)) : [];
};

test('every sidebar menu entry opens a route that its remote defines', () => {
  for (const remote of REMOTES) {
    const manifest = read(remote, 'src', 'manifest.ts');
    const app = read(remote, 'src', 'App.tsx');
    const basePath = manifest.match(/basePath:\s*'([^']+)'/)[1];
    const routes = new Set([...app.matchAll(/path="([^"]+)"/g)].map((m) => m[1]));
    const hasIndex = /<Route index\b/.test(app) || routes.has('*');
    for (const [, menuPath] of manifest.matchAll(/path:\s*'([^']+)'/g)) {
      if (menuPath === basePath) {
        assert.ok(hasIndex, `${remote}: menu ${menuPath} needs an index or catch-all route`);
        continue;
      }
      assert.ok(menuPath.startsWith(`${basePath}/`), `${remote}: menu ${menuPath} is outside ${basePath}`);
      const first = menuPath.slice(basePath.length + 1).split('/')[0];
      assert.ok(routes.has(first), `${remote}: menu ${menuPath} has no <Route path="${first}">`);
    }
  }
});

test('every page is reachable: each file in src/pages is used by its App', () => {
  for (const remote of REMOTES) {
    const app = read(remote, 'src', 'App.tsx');
    for (const file of pageFiles(remote)) {
      const name = path.basename(file, '.tsx');
      assert.match(app, new RegExp(`from './pages/${name}'`), `${remote}: pages/${name}.tsx is not routed`);
    }
  }
});

test('no button on any screen is left without an action', () => {
  const offenders = [];
  const kit = fs.readdirSync(path.join(frontendRoot, 'design', 'src')).filter((f) => f.endsWith('.tsx')).map((f) => path.join(frontendRoot, 'design', 'src', f));
  const files = [...REMOTES.flatMap((r) => pageFiles(r)), ...kit];
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf-8');
    for (const m of src.matchAll(/<(Button|button)\b[^>]*>/g)) {
      const tag = m[0];
      // {...rest} is the kit's own Button, which passes the caller's onClick through.
      if (/onClick=|type="submit"|role="tab"|\{\.\.\.rest\}/.test(tag)) continue;
      offenders.push(`${path.relative(frontendRoot, file)}: ${tag.slice(0, 80)}`);
    }
  }
  assert.deepEqual(offenders, [], `Buttons with no onClick or submit:\n${offenders.join('\n')}`);
});

test('the shell keeps one lazy component per remote, so switching remotes swaps the page', () => {
  const loader = read('shell', 'src', 'shell', 'federation', 'remoteLoader.ts');
  assert.match(loader, /remoteAppComponents\.get\(/, 'createRemoteAppComponent must reuse a cached lazy component');
  const app = read('shell', 'src', 'shell', 'App.tsx');
  assert.match(app, /<RemoteMount key=\{config\.id\}/, 'RemoteMount must be keyed by remote id');
  assert.doesNotMatch(app, /useMemo\(\(\) => createRemoteAppComponent/, 'creating React.lazy in useMemo breaks transitions');
});

test('every remote imports the design kit as the @smartcity/design package, never by relative path', () => {
  for (const remote of [...REMOTES, 'shell']) {
    for (const f of ['webpack.common.js', 'tsconfig.json', 'tailwind.config.js']) {
      const src = read(remote, f);
      assert.doesNotMatch(src, /\.\.\/design\b|'@design'/, `${remote}/${f} still points at ../design or the @design alias`);
    }
  }
});
