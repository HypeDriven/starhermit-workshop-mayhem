import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
const dir = resolve('.');
const OUT = resolve('out/playtest/desktop'); mkdirSync(OUT, { recursive: true });
function findPlaywright() {
  const roots = [dir, resolve(dir, '..'), ...readdirSync(resolve(dir, '..')).map((d) => resolve(dir, '..', d))];
  for (const r of roots) { const p = join(r, 'node_modules', 'playwright-core'); if (existsSync(p)) return createRequire(join(r, 'package.json'))('playwright-core'); }
  throw new Error('playwright-core not found');
}
const { chromium } = findPlaywright();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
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
const { browser, close } = await launchChrome(chromium);
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 200)); });
page.on('pageerror', (e) => console.log('PAGEERR', e.message));
page.on('response', (r) => { if (r.status() >= 400 && !/\/api\//.test(r.url())) console.log('HTTP', r.status(), r.url()); });
let n = 0;
const shot = async (label = '') => { n++; const f = `${OUT}/${String(n).padStart(2, '0')}.png`; await page.screenshot({ path: f }); console.log(`shot ${n} ${label}`); };
const names = async () => (await page.getByRole('button').evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 70)))).filter(Boolean);
const list = async (label) => { try { console.log(`[${label}] buttons:`, JSON.stringify(await names())); } catch (e) { console.log('list fail', e.message); } };
const W = 1440, H = 900;
const click = async (re, opt = {}) => {
  const l = page.getByRole('button', { name: re }).first();
  try { await l.waitFor({ timeout: opt.timeout ?? 8000 }); const b = await l.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(opt.wait ?? 500); console.log('clicked', String(re)); return true; }
  catch { console.log('MISSING', String(re)); return false; }
};
const key = async (k, w = 250) => { await page.keyboard.press(k); await page.waitForTimeout(w); };
await page.goto(url, { waitUntil: 'load', timeout: 120000 });
const st = await page.waitForFunction(() => ['running', 'error'].includes(document.documentElement.dataset.starhermit), null, { timeout: 90000 }).then(() => 'ok', () => 'timeout');
console.log('start', st);
if (st !== 'ok') { await shot('blocked'); console.log('browser blocked: 1.62.0 not on CDN'); await close(); process.exit(1); }
await page.waitForTimeout(15000);
console.log('DIAG', JSON.stringify(await page.evaluate(() => ({ c: [...document.querySelectorAll('canvas')].map((c) => [c.width, c.height, getComputedStyle(c).visibility, getComputedStyle(c).opacity]), body: document.body.innerText.slice(0, 200), gpu: !!navigator.gpu, ds: document.documentElement.dataset.starhermit }))));
const steps = [];
try {
  await shot('title'); await list('title');
  await click(/^Help/); await shot('help'); await key('Escape', 500);
  await click(/^Settings/); await shot('settings'); await key('Escape', 500);
  await click(/Play/); await shot('modes'); await list('modes');
  // Journey
  await click(/^Journey\./); await shot('journey'); await list('journey');
  const stageBtns = await names();
  const stage = stageBtns.find((s) => /stars?$/.test(s) && !/locked/i.test(s));
  console.log('first stage', stage);
  await click(new RegExp('^' + (stage || 'Wake').slice(0, 12).replace(/[^\w ]/g, '.')));
  await page.waitForTimeout(5000); await shot('stage-start'); await list('stage');
  // try loadout: tool 1 place, Enter, Space
  await key('Digit1'); await key('Enter'); await shot('placed');
  await key('Digit2'); await key('ArrowRight'); await key('Enter'); await shot('placed2');
  await page.mouse.click(W / 2, H / 2); await page.waitForTimeout(300); await shot('click-place');
  await key('Space', 6000); await shot('after-fire'); await list('after-fire');
  await page.waitForTimeout(5000); await shot('results'); await list('results');
} catch (e) { console.log('ERR', e.message); await shot('err'); }
await close(); server.close(); process.exit(0);
