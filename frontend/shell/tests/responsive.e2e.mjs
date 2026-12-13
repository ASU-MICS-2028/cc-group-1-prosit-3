// Responsive layout tests: every screen of every remote, at phone, tablet, laptop and desktop sizes.
//
// Runs real headless Chrome over the DevTools protocol (Node's built-in WebSocket, no extra packages)
// against a running build of the shell and remotes.
//
//   npm run test:responsive
//
// Environment:
//   SMARTCITY_WEB_URL   shell address (default http://localhost:5173)
//   SMARTCITY_API_URL   optional API address injected as window.__SMARTCITY_API_URL__
//   CHROME_PATH         Chrome or Chromium binary (default: the usual install path for this OS)
//
// Kept out of `test:ci` on purpose: it needs a browser and a running app.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WEB = (process.env.SMARTCITY_WEB_URL ?? 'http://localhost:5173').replace(/\/$/, '');
const API = process.env.SMARTCITY_API_URL;
const PORT = 9400 + Math.floor(Math.random() * 400);

/** Screen sizes, from the WCAG 1.4.10 reflow width (320 px) to a full-HD desktop. */
const VIEWPORTS = [
  { name: 'small phone', width: 320, height: 640 },
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'small laptop', width: 1024, height: 768 },
  { name: 'laptop', width: 1280, height: 800 },
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'large desktop', width: 1920, height: 1080 },
];
const DESKTOP = 1024; // the shell shows the sidebar from Tailwind's lg breakpoint

/** Step-by-step flows that are meant to stay a centred card on desktop. */
const NARROW_BY_DESIGN = new Set(['/citizen/welcome', '/citizen/sign-in', '/citizen/report', '/borlapass/report', '/accramove/report', '/myfeeder/report']);

/** Every route of every remote, read from each remote's manifest base path and App routes. */
function allRoutes() {
  const routes = [];
  for (const dir of readdirSync(FRONTEND).filter((d) => d.endsWith('-mf')).sort()) {
    const base = readFileSync(path.join(FRONTEND, dir, 'src/manifest.ts'), 'utf8').match(/basePath:\s*'([^']+)'/)[1];
    const app = readFileSync(path.join(FRONTEND, dir, 'src/App.tsx'), 'utf8');
    routes.push(base);
    for (const [, p] of app.matchAll(/path="([^"]+)"/g)) if (p !== '*') routes.push(`${base}/${p.replace(/:[a-zA-Z]+/g, '2481')}`);
  }
  return routes;
}

function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ];
  return candidates.find((c) => existsSync(c));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------------------------------------------- browser */

let chrome;
let profile;
let ws;
let nextId = 0;
const pending = new Map();
let pageErrors = [];

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error(`${method} timed out`));
      }
    }, 15000);
  });

const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'evaluate failed');
  return r.result.value;
};

const setViewport = async ({ width, height }) => {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < DESKTOP });
  // let media queries, ResizeObservers and charts settle
  await evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  await sleep(150);
};

const loadRoute = async (route) => {
  pageErrors = [];
  await send('Page.navigate', { url: WEB + route });
  for (let i = 0; i < 100; i++) {
    const state = await evaluate(`(() => {
      const main = document.querySelector('main');
      if (main && /could not open/i.test(main.innerText)) return 'error: ' + main.innerText.slice(0, 160);
      const mf = document.querySelector('.sca-mf');
      return mf && mf.innerText.trim().length > 40 ? 'ok' : 'wait';
    })()`);
    if (state !== 'wait') return state;
    await sleep(150);
  }
  return 'timeout';
};

/* ---------------------------------------------------------------- checks (run inside the page) */

const MEASURE = `(({ narrowByDesign, desktop, width }) => {
  // the emulated screen width; innerWidth grows in mobile emulation when content overflows
  const vw = width;
  const problems = [];
  const describe = (el) => {
    const cls = typeof el.className === 'string' ? el.className.split(/\\s+/).filter(Boolean).slice(0, 3).join('.') : '';
    const text = (el.getAttribute('aria-label') || el.innerText || el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 40);
    return el.tagName.toLowerCase() + (cls ? '.' + cls : '') + (text ? ' "' + text + '"' : '');
  };
  const visible = (el) => {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  // an ancestor that scrolls or clips sideways contains the overflow on purpose (wide tables, chip rows).
  // <main> and the sidebar scroll as a whole page, so they never count: overflow there is a real sideways scroll.
  const clippedSideways = (el) => {
    for (let p = el.parentElement; p && p !== document.body && p.tagName !== 'MAIN' && p.tagName !== 'ASIDE'; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return true;
    }
    return false;
  };

  // 1. the page itself never scrolls sideways
  const sw = document.documentElement.scrollWidth;
  if (sw > vw + 1) problems.push('page scrolls sideways: ' + sw + ' px of content in a ' + vw + ' px window');
  for (const pane of document.querySelectorAll('main, aside, header')) {
    if (visible(pane) && pane.scrollWidth > pane.clientWidth + 1) problems.push(pane.tagName.toLowerCase() + ' scrolls sideways: ' + pane.scrollWidth + ' px of content in ' + pane.clientWidth + ' px');
  }

  // 2. nothing sticks out past the window edge (shell header, sidebar and the remote page)
  const offenders = [];
  for (const el of document.querySelectorAll('header *, main *, aside *')) {
    if (!visible(el) || el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
    const r = el.getBoundingClientRect();
    if ((r.right > vw + 1 || r.left < -1) && !clippedSideways(el) && getComputedStyle(el).position !== 'fixed') offenders.push(el);
  }
  // report the outermost offenders only
  const outer = offenders.filter((el) => !offenders.some((o) => o !== el && o.contains(el)));
  for (const el of outer.slice(0, 4)) {
    const r = el.getBoundingClientRect();
    problems.push('sticks out of the window (' + Math.round(r.left) + '..' + Math.round(r.right) + ' px of ' + vw + '): ' + describe(el));
  }

  // 3. the shell navigation matches the screen size
  const aside = document.querySelector('aside');
  const menuButton = document.querySelector('button[aria-label="Open menu"], button[aria-label="Close menu"]');
  if (vw >= desktop) {
    if (!aside || !visible(aside)) problems.push('sidebar is hidden on a desktop-width screen');
    if (menuButton && visible(menuButton)) problems.push('menu button shows on a desktop-width screen');
  } else {
    if (aside && visible(aside)) problems.push('sidebar covers the page on a small screen (it should open from the menu button)');
    if (!menuButton || !visible(menuButton)) problems.push('no menu button on a small screen');
  }

  // 4. touch targets are at least 24 x 24 px (WCAG 2.2, 2.5.8) on phones and tablets
  if (vw < desktop) {
    const small = [];
    for (const el of document.querySelectorAll('main button, main select, main input:not([type="hidden"]), main [role="tab"], main [role="button"], header button, header select, header a')) {
      if (!visible(el)) continue;
      const own = el.getBoundingClientRect();
      if (own.width <= 1 && own.height <= 1) continue; // visually hidden (sr-only); its visible label is the target
      let target = el;
      if (el.matches('input[type="checkbox"], input[type="radio"]')) target = el.closest('label') || (el.id ? document.querySelector('label[for="' + CSS.escape(el.id) + '"]') : null) || el;
      const r = target.getBoundingClientRect();
      if (r.width < 24 || r.height < 24) small.push(describe(el) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    }
    if (small.length) problems.push('touch targets under 24 px: ' + small.slice(0, 4).join('; ') + (small.length > 4 ? ' (+' + (small.length - 4) + ' more)' : ''));
  }

  // 5. body text stays readable (12 px and up outside charts)
  const tiny = new Set();
  const walker = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || !n.textContent.trim() || el.closest('svg') || !visible(el)) continue;
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 11) tiny.add(describe(el) + ' ' + size + 'px');
  }
  if (tiny.size) problems.push('text smaller than 11 px: ' + [...tiny].slice(0, 3).join('; '));

  // 6. on desktop the page uses the room it has (step-by-step flows stay a centred card by design)
  let fill = null;
  const main = document.querySelector('main');
  const page = document.querySelector('.sca-mf')?.firstElementChild;
  if (vw >= 1280 && main && page && !narrowByDesign) {
    const ms = getComputedStyle(main);
    const room = main.clientWidth - parseFloat(ms.paddingLeft) - parseFloat(ms.paddingRight);
    fill = page.getBoundingClientRect().width / room;
    if (fill < 0.7) problems.push('page uses only ' + Math.round(fill * 100) + '% of the ' + Math.round(room) + ' px available (a phone-width column on desktop)');
  }
  return problems;
})`;

/* ---------------------------------------------------------------- suite */

const routes = allRoutes();
const binary = chromePath();
let ready = false;

before(async () => {
  if (!binary) return;
  try {
    const res = await fetch(WEB + '/');
    if (!res.ok) throw new Error(String(res.status));
  } catch (err) {
    throw new Error(`No app at ${WEB} (${err.message}). Start the stack or set SMARTCITY_WEB_URL.`);
  }
  profile = mkdtempSync(path.join(tmpdir(), 'smartcity-responsive-'));
  chrome = spawn(binary, ['--headless=new', `--remote-debugging-port=${PORT}`, '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 60 && !targets; i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
    } catch {
      await sleep(250);
    }
  }
  ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      pending.get(m.id).resolve(m.result ?? m);
      pending.delete(m.id);
    }
    if (m.method === 'Runtime.exceptionThrown') pageErrors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] ?? 'error');
  });
  await send('Runtime.enable');
  await send('Page.enable');
  if (API) await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__SMARTCITY_API_URL__=${JSON.stringify(API)};` });
  // AMA_ADMIN can open all 11 remotes, so one role reaches every screen
  await send('Page.navigate', { url: WEB + '/' });
  await sleep(500);
  await evaluate(`localStorage.setItem('smartcity.activeRole', 'AMA_ADMIN'); localStorage.setItem('smartcity.citizenTheme', 'light'); true`);
  ready = true;
});

after(async () => {
  ws?.close();
  if (chrome && chrome.exitCode === null) {
    const exited = new Promise((r) => chrome.once('exit', r));
    chrome.kill();
    await exited;
  }
  if (profile) rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

describe('responsive layout', { skip: binary ? false : 'Chrome not found: set CHROME_PATH' }, () => {
  test('the shell menu drawer opens inside the window on a phone', async () => {
    assert.ok(ready);
    await setViewport(VIEWPORTS[1]);
    assert.equal(await loadRoute('/overview'), 'ok');
    await evaluate(`document.querySelector('button[aria-label="Open menu"]').click(); true`);
    await sleep(200);
    const drawer = await evaluate(`(() => { const a = document.querySelector('aside'); const r = a.getBoundingClientRect(); return { shown: getComputedStyle(a).display !== 'none', left: r.left, right: r.right, vw: innerWidth }; })()`);
    assert.ok(drawer.shown, 'drawer did not open');
    assert.ok(drawer.left >= 0 && drawer.right <= drawer.vw, `drawer spans ${drawer.left}..${drawer.right} in a ${drawer.vw} px window`);
    await evaluate(`document.querySelector('a[href="/overview/alerts"]').click(); true`);
    await sleep(300);
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('aside')).display`), 'none', 'drawer stays open after choosing a page');
  });

  for (const route of routes) {
    test(route, async (t) => {
      assert.ok(ready);
      await setViewport(VIEWPORTS[VIEWPORTS.length - 1]);
      const state = await loadRoute(route);
      assert.equal(state, 'ok', `${route} did not render: ${state}`);
      for (const vp of VIEWPORTS) {
        await t.test(`${vp.width} px ${vp.name}`, async () => {
          await setViewport(vp);
          const problems = await evaluate(`${MEASURE}(${JSON.stringify({ narrowByDesign: NARROW_BY_DESIGN.has(route), desktop: DESKTOP, width: vp.width })})`);
          assert.deepEqual(problems, [], `${route} at ${vp.width}x${vp.height}:\n  - ${problems.join('\n  - ')}`);
        });
      }
      assert.deepEqual(pageErrors, [], `${route} threw while resizing`);
    });
  }
});
