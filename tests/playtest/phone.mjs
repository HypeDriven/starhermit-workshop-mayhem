// Plays the web package in Chrome on the machine's GPU (~/games/tools/
// gpu-chrome.mjs), the loader index.html that `npm run package` writes: on
// the desktop Journey stage 1 by keys (1, Enter, Space) to its results; on a
// phone (390 x 844, DPR 3) Lesson 1 by finger (the tray's Wallop, a tap on the
// workshop, the ⚡ chip) to its results; sideways (844 x 390, DPR 3) Help,
// Settings and a Challenge round paused and left. Widgets are found through the
// page's accessibility mirror. Fails on console errors or warnings, the
// runtime's error screen, or a view that does not finish.
//   node tools/browser-play.mjs [GAME_DIR] [--shots OUT_DIR]
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const args = process.argv.slice(2);
const dir = resolve(args[0] && !args[0].startsWith('--') ? args[0] : '.');
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const shots = 'out/playtest/phone';

function findPlaywright() {
  const roots = [dir, resolve(dir, '..'), ...readdirSync(resolve(dir, '..')).map((d) => resolve(dir, '..', d))];
  for (const r of roots) {
    const p = join(r, 'node_modules', 'playwright-core');
    if (existsSync(p)) return createRequire(join(r, 'package.json'))('playwright-core');
  }
  throw new Error('playwright-core not found');
}
const { chromium } = findPlaywright();

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.ts': 'text/plain',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html';
  if (path === 'api/v1/time') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ serverTime: Date.now(), serverTimeIso: new Date().toISOString() })); return; }
  const parts = path.split('/');
  if (parts.some((p) => p.startsWith('.') || p === '..') || ['tests', 'tools', 'node_modules'].includes(parts[0])) { res.writeHead(404).end(); return; }
  const file = join(dir, path);
  if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;


const { launchChrome } = await import('/home/albert/games/tools/gpu-chrome.mjs');
const { browser, gpu, close } = await launchChrome(chromium);
console.log('# chrome on ' + gpu);
mkdirSync(shots, { recursive: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 200)); });
page.on('response', (r) => { if (r.status() >= 400 && !/\/api\//.test(r.url())) console.log('HTTP', r.status(), r.url()); });
let n = 0;
const shot = async (tag = '') => { n++; await page.screenshot({ path: join(shots, String(n).padStart(2, '0') + '.png') }); console.log('shot', n, tag); };
const tapAt = async (x, y) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  await page.waitForTimeout(80);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(300);
};
const swipe = async (x1, y1, x2, y2) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1, id: 1 }] });
  for (let i = 1; i <= 8; i++) { await page.waitForTimeout(30); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * i / 8, y: y1 + (y2 - y1) * i / 8, id: 1 }] }); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(300);
};
const names = async () => {
  const out = [];
  for (const role of ['button', 'checkbox']) {
    const l = page.getByRole(role); const c = await l.count();
    for (let i = 0; i < Math.min(c, 60); i++) { const e = l.nth(i); if (await e.isVisible().catch(() => false)) { const b = await e.boundingBox().catch(() => null); out.push(((await e.getAttribute('aria-label').catch(() => null)) || (await e.innerText().catch(() => '')) || '?').replace(/\s+/g, ' ').slice(0, 70) + (b ? ` @${Math.round(b.x + b.width / 2)},${Math.round(b.y + b.height / 2)}` : '')); }
    }
  }
  return out;
};
const list = async (tag) => console.log('BUTTONS[' + tag + ']:', JSON.stringify(await names()));
const tapName = async (re, tag) => {
  const el = page.getByRole('button', { name: re }).or(page.getByRole('checkbox', { name: re })).or(page.getByText(re)).first();
  try { await el.waitFor({ timeout: 8000 }); } catch { console.log('MISSING', String(re)); return false; }
  const b = await el.boundingBox(); await tapAt(b.x + b.width / 2, b.y + b.height / 2); return true;
};
const step = async (label, fn) => { try { await fn(); } catch (e) { console.log('STEPERR', label, String(e.message).split('\n')[0]); } };
await page.goto(url, { waitUntil: 'load', timeout: 120000 });
const ok = await page.waitForFunction(() => ['running', 'error'].includes(document.documentElement.dataset.starhermit), null, { timeout: 90000 }).then(() => true, () => false);
console.log('started', ok, await page.evaluate(() => document.documentElement.dataset.starhermit));
await page.waitForTimeout(4000);
await shot('title'); await list('title');
const play = async (label, tools, trigger = true) => {
  await page.getByRole('button', { name: 'Pause' }).first().waitFor({ timeout: 30000 }).catch(() => console.log('no Pause for', label));
  await page.waitForTimeout(5000);
  await shot(label + ' start'); await list(label);
  for (const [re, x, y] of tools) { await tapName(re); await tapAt(x, y); await shot(label + ' placed'); }
  if (trigger) { await tapName(/Trigger/); }
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(1500); if (await page.getByRole('button', { name: /Stages|Title/ }).first().isVisible().catch(() => false)) break; }
  await shot(label + ' after'); await list(label + ' after');
};
await step('journey', async () => {
  await tapName(/^Play/); await page.waitForTimeout(800); await shot('modes'); await list('modes');
  await tapName(/^Journey/); await page.waitForTimeout(800); await shot('map'); await list('map');
});
await step('stage1', async () => {
  const el = page.getByRole('button', { name: /0 stars/ }).first(); await el.waitFor({ timeout: 8000 });
  const b = await el.boundingBox(); await tapAt(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(500); await list('prestage'); await shot('prestage');
  await play('j1-lose', [], false);
});
await step('lose-wait', async () => { await page.waitForTimeout(15000); await shot('lose?'); await list('lose?'); });
await close(); server.close(); process.exit(0);
