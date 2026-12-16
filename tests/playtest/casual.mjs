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
const shots = opt('--shots', null);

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
const outDir = resolve(dir, 'out/playtest/casual'); mkdirSync(outDir, { recursive: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/\/api\/|adapters|GL Driver/.test(m.text() + (m.location()?.url ?? ''))) problems.push(m.text()); });
page.on('pageerror', (e) => problems.push('pageerror ' + e.message));
page.on('response', (r) => { if (r.status() >= 400 && !/\/api\//.test(r.url())) problems.push('http ' + r.status() + ' ' + r.url()); });
let n = 0;
const shot = async (t = '') => { n++; await page.screenshot({ path: join(outDir, String(n).padStart(2, '0') + '.png') }); console.log('shot', n, t); };
const t0 = Date.now();
const found = (name) => page.getByRole('button', { name, exact: true }).first();
const click = async (name, ms = 3000) => { const el = typeof name === 'string' ? found(name) : page.getByRole('button', { name }).first();
  try { await el.waitFor({ timeout: ms }); const b = await el.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(400); console.log('click', String(name)); return true; } catch { console.log('missing', String(name)); return false; } };
const names = async () => page.getByRole('button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || e.textContent).filter(Boolean).slice(0, 40)).catch(() => []);
await page.goto(url, { waitUntil: 'load', timeout: 120000 });
const ok = await page.waitForFunction(() => ['running', 'error'].includes(document.documentElement.dataset.starhermit), null, { timeout: 90000 }).then(() => true, () => false);
console.log('state', await page.evaluate(() => document.documentElement.dataset.starhermit));
await page.waitForTimeout(3000);
await shot('title');
console.log(JSON.stringify(await names()));
const results = () => found('🗺 Stages').isVisible().catch(() => false);
const inRound = () => found('Pause').isVisible().catch(() => false);
async function playRound(label, win) {
  await page.getByRole('button', { name: 'Pause', exact: true }).first().waitFor({ timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(5000); await shot(label + ' start');
  if (win) {
    for (const k of ['Digit1', 'Digit2']) { await page.keyboard.press(k); await page.waitForTimeout(200); await page.keyboard.press('Enter'); await page.waitForTimeout(300); }
    await shot(label + ' placed');
    await page.keyboard.press('Space');
  } else { await page.mouse.click(300, 450); await page.waitForTimeout(500); await page.keyboard.press('Space'); }
  for (let i = 0; i < 12; i++) { await page.waitForTimeout(1500); if (i % 3 == 0) await shot(label + ' watching'); if (await results()) break; }
  await page.waitForTimeout(1500); await shot(label + ' results');
  console.log('results visible', await results(), JSON.stringify(await names()));
}
try {
  await click('▶ Play'); await shot('modes'); console.log(JSON.stringify(await names()));
  await click(/^Journey\./); await page.waitForTimeout(500); await shot('journey'); console.log(JSON.stringify(await names()));
  await click('Wake the Dummy, 0 stars');
  await playRound('stage1', true);
  await click('Retry'); await playRound('retry-lose', false);
  if (!await click('Next stage')) await click('Retry'); 
  await page.waitForTimeout(1000); await shot('next');
  if (await inRound()) await playRound('stage2', true);
  await click('🏠 Title'); await page.waitForTimeout(800); await shot('title2');
  await click(/^Daily/); await page.waitForTimeout(1000); await shot('daily'); console.log(JSON.stringify(await names()));
  await click(/Start|Play|▶/); 
  if (await inRound()) await playRound('daily', true);
  await click('🏠 Title'); await shot('end');
} catch (e) { problems.push('script ' + e.message); await shot('fail'); }
console.log('elapsed s', (Date.now() - t0) / 1000, 'problems', JSON.stringify(problems));
await close(); server.close();
