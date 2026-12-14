import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, '..', '..');
const unquote = (s) => s.replace(/\\(.)/g, '$1');

const table = fs.readFileSync(path.join(frontendRoot, 'design', 'src', 'i18n-strings.ts'), 'utf-8');
const rows = [...table.matchAll(/^ {2}'((?:[^'\\]|\\.)*)': \{ (.*) \},$/gm)].map((m) => ({ key: unquote(m[1]), body: m[2] }));
const keys = new Set(rows.map((r) => r.key));

test('every resident string has Twi, Ga, Ewe and Hausa, with the same {placeholders}', () => {
  assert.ok(rows.length > 50, 'translation table not found');
  for (const { key, body } of rows) {
    const values = Object.fromEntries([...body.matchAll(/(tw|gaa|ee|ha): '((?:[^'\\]|\\.)*)'/g)].map((m) => [m[1], unquote(m[2])]));
    assert.deepEqual(Object.keys(values).sort(), ['ee', 'gaa', 'ha', 'tw'], `${key} is missing a language`);
    const holes = (s) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();
    for (const [lang, value] of Object.entries(values)) {
      assert.equal(holes(value), holes(key), `${lang} for "${key}" has different placeholders`);
      assert.ok(value.trim().length > 0, `${lang} for "${key}" is empty`);
    }
  }
});

test('every t() text on the translated resident screens is in the table', () => {
  const files = [
    'shell/src/shell/App.tsx',
    'citizen-mf/src/pages/Home.tsx',
    'citizen-mf/src/pages/Services.tsx',
    'citizen-mf/src/pages/Me.tsx',
    'citizen-mf/src/pages/Welcome.tsx',
    'citizen-mf/src/pages/SmsAlerts.tsx',
  ];
  const tabTitles = [...fs.readFileSync(path.join(frontendRoot, 'shell/src/shell/App.tsx'), 'utf-8').matchAll(/title: '([^']+)', path: '\/(?:citizen|community)/g)].map((m) => m[1]);
  assert.equal(tabTitles.length, 5, 'resident tab titles not found');
  const missing = tabTitles.filter((k) => !keys.has(k));
  for (const file of files) {
    const src = fs.readFileSync(path.join(frontendRoot, file), 'utf-8');
    for (const m of src.matchAll(/\bt\((?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g)) {
      const key = unquote(m[1] ?? m[2]);
      if (!keys.has(key)) missing.push(`${file}: ${key}`);
    }
  }
  // Shortcut labels go through t(label).
  for (const label of ['Pay', 'Air', 'Roads', 'My reports']) if (!keys.has(label)) missing.push(label);
  assert.deepEqual(missing, []);
});
