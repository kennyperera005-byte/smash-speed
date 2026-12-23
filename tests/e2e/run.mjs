// Drives the built site like a person would. Build first, then: npm run test:e2e [chromium|webkit]
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import * as pw from 'playwright';

const root = path.resolve(import.meta.dirname, '../..'), BASE = process.env.BASE_PATH || '', shots = path.join(import.meta.dirname, 'shots');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', json: 'application/json', mp4: 'video/mp4', woff2: 'font/woff2', jpg: 'image/jpeg', txt: 'text/plain' };
const server = createServer(async (q, a) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (!p.startsWith(BASE)) { a.writeHead(404).end(); return; }
  p = p.slice(BASE.length); if (p.endsWith('/')) p += 'index.html';
  try {
    const body = await readFile(path.join(root, 'out', path.normalize(p))), type = TYPES[p.split('.').pop()] || 'application/octet-stream';
    const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
    if (m) { const from = +m[1], to = m[2] ? +m[2] : body.length - 1; a.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${from}-${to}/${body.length}` }).end(body.subarray(from, to + 1)); } else a.writeHead(200, { 'content-type': type }).end(body);
  } catch { a.writeHead(404, { 'content-type': 'text/html' }).end(await readFile(path.join(root, 'out/404.html'))); }
}).listen(0);
await new Promise((r) => server.once('listening', r));
const site = `http://localhost:${server.address().port}${BASE}`;
const axe = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const marks = JSON.parse(await readFile(path.join(root, 'public/sample/marks.json'), 'utf8'));
// The sample labels the near sideline 0. The app asks for it by name, and calls it 2.
const spot = (id) => marks.court.find((p) => p.id === id[0] + (2 - Number(id[1])));
await mkdir(shots, { recursive: true });

let bad = 0;
const check = (ok, what) => { if (!ok) bad++; console.log(`${ok ? '  ok ' : 'FAIL '} ${what}`); };

async function run(engine, size, part) {
  const browser = await pw[engine].launch();
  const phone = size === 'phone', tag = `${engine} ${size} ${part}`;
  const ctx = await browser.newContext({ bypassCSP: false, viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 860 }, hasTouch: phone, isMobile: phone, acceptDownloads: true });
  const page = await ctx.newPage(), errors = [], out = [];
  page.setDefaultTimeout(9000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  let workers = 0; page.on('worker', (w) => { workers++; if (process.env.VERBOSE) console.log('     worker', w.url()); });
  page.on('request', (r) => { if (!r.url().startsWith(site) && !/^(blob|data):/.test(r.url())) out.push(r.url()); });
  const shot = (n) => page.screenshot({ path: path.join(shots, `${engine}-${size}-${n}.png`), fullPage: true, animations: 'disabled' });
  const look = async (n) => {
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(wide <= 0, `${tag} ${n}: fits the screen${wide > 0 ? ` (${wide}px over)` : ''}`);
    await page.evaluate(axe);
    const v = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((x) => `${x.id}: ${x.nodes.slice(0, 2).map((n) => n.html.slice(0, 130)).join(' | ')}`)));
    check(!v.length, `${tag} ${n}: accessibility rules${v.length ? `\n      ${v.join('\n      ')}` : ''}`);
    await shot(n);
  };
  try {
    if (part === 'pages') {
    for (const p of ['', 'guide/', 'progress/', 'challenges/', 'privacy/']) { await page.goto(`${site}/${p}`, { waitUntil: 'networkidle' }); await page.waitForTimeout(1700); await look(p.replace('/', '') || 'home'); }
    await page.goto(`${site}/measure/`); await page.waitForURL('**/test/'); check(true, `${tag}: the old address still leads to the test`);

    await page.goto(`${site}/test/?practice`);
    await page.getByText('so its true speed is known').waitFor({ timeout: 60000 });
    check(await page.getByText('It falls inside the range above').isVisible(), `${tag} practice: range holds the true speed`);
    check(workers > 0, `${tag} practice: worked out in the background`);
    await page.waitForTimeout(900); await look('practice');
    check(await page.getByRole('button', { name: 'Save to My Progress' }).count() === 0, `${tag} practice: can’t be saved as your own`);

    } else {
    // By hand, through every step.
    await page.goto(`${site}/test/`, { waitUntil: 'networkidle' }); await look('1-choose');
    await page.setInputFiles('#file', path.join(root, 'public/sample/simulated-smash.mp4'));
    await page.getByRole('heading', { name: 'Check your clip' }).waitFor({ timeout: 30000 });
    await page.getByRole('radio', { name: 'Feather' }).check(); await page.waitForTimeout(400); await look('2-check');
    await page.getByRole('button', { name: 'Next: mark the shuttle' }).click();
    const tap = async (u, v) => {
      const c = page.locator('.stage__canvas'); await c.scrollIntoViewIfNeeded(); await page.waitForTimeout(150);
      const b = await c.boundingBox(); await page.mouse.click(b.x + (u / 1920) * b.width, b.y + (v / 1080) * b.height); await page.waitForTimeout(250);
    };
    const slider = page.locator('input[type=range]');
    await slider.fill(String(marks.contact.i)); await page.waitForTimeout(300); await look('3-shuttle');
    await tap(marks.contact.u, marks.contact.v);
    for (const t of marks.taps) { check(await page.getByText(`Frame ${t.i + 1} of`).isVisible(), `${tag}: moves to frame ${t.i + 1} by itself`); await tap(t.u, t.v); }
    await page.getByText(/frames marked\./).waitFor(); await shot('3-tracked');
    await page.getByRole('button', { name: 'Next: set the court' }).click();
    if (part === 'length') {
      await page.getByRole('radio', { name: 'Only the player' }).check(); await page.getByLabel('How tall is the player').fill('176');
      await tap(444, 675); await tap(432, 418);
      await page.getByText('Both ends marked').waitFor(); await look('4-length');
      await page.getByRole('button', { name: 'Work out my speed' }).click();
      const range = await page.getByText(/Most likely between/).textContent({ timeout: 40000 }), [lo, hi] = range.match(/\d+/g).map(Number);
      check(lo <= 300 && hi >= 300, `${tag} by hand: true 300, got “${range}”`);
      check(!errors.length, `${tag}: no page errors`); await browser.close(); return;
    }
    await look('4-court');
    for (let k = 0; k < 16; k++) {
      const on = page.locator('svg [aria-pressed=true]'); if (!(await on.count())) break;
      const label = await on.getAttribute('aria-label');
      const col = /left back/.test(label) ? 'a' : /left service/.test(label) ? 'b' : /right service/.test(label) ? 'c' : /right back/.test(label) ? 'd' : /at the top/.test(label) ? 't' : 'n';
      const p = spot(col + (/near side/.test(label) ? 2 : /far side/.test(label) ? 0 : 1));
      if (p) await tap(p.u, p.v); else await page.getByRole('button', { name: 'I can’t see this one' }).click();
    }
    await shot('4-lines');
    await page.getByRole('button', { name: 'Yes, the lines match' }).click();
    await tap(marks.from.u, marks.from.v); await tap(marks.to.u, marks.to.v);
    await page.getByText('All set.').waitFor(); await look('4-done');
    await page.getByRole('button', { name: 'Work out my speed' }).click();
    const save = page.getByRole('button', { name: 'Save to My Progress' }); await save.waitFor({ timeout: 60000 });
    const range = await page.getByText(/Most likely between/).textContent(), [lo, hi] = range.match(/\d+/g).map(Number);
    check(lo <= 300 && hi >= 300, `${tag} by hand: true 300, got “${range}”`);
    await save.click(); await page.getByText('That’s your first one').waitFor();
    await page.getByRole('button', { name: 'Share it' }).click(); await page.waitForTimeout(900); await look('5-result');
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save picture' }).click()]); await d.saveAs(path.join(shots, `${engine}-${size}-card.png`));
    check(true, `${tag}: result card saved`);

    await page.reload(); await page.goto(`${site}/progress/`, { waitUntil: 'networkidle' });
    check(await page.getByText('Personal best').first().isVisible(), `${tag}: the result is still there after a reload`);
    // A fuller history, to see the page as a regular would.
    await page.evaluate(() => { const s = JSON.parse(localStorage['smash-speed:v1']); [205, 218, 211, 236, 228, 251, 243].forEach((k, i) => s.results.push({ ...s.results[0], id: crypto.randomUUID(), at: new Date(Date.now() - (9 - i) * 43200000).toISOString(), kmh: k, low: k * 0.92, high: k * 1.09 })); localStorage['smash-speed:v1'] = JSON.stringify(s); });
    await page.reload({ waitUntil: 'networkidle' }); await look('progress-full');
    await page.getByRole('radio', { name: 'mph' }).check(); check(await page.getByText(/and \d+ mph/).first().isVisible(), `${tag}: switches to mph`);
    const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download as a spreadsheet' }).click()]);
    check((await readFile(await csv.path(), 'utf8')).split('\r\n').length === 9, `${tag}: spreadsheet has all 8 results`);
    await page.goto(`${site}/challenges/`, { waitUntil: 'networkidle' }); await look('challenges-full');
    await page.goto(`${site}/`, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500); await shot('home-returning');
    await page.goto(`${site}/progress/`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Delete everything' }).click(); await page.getByRole('alert').getByRole('button', { name: 'Delete everything' }).click();
    check(await page.getByText('Nothing saved yet').isVisible(), `${tag}: delete everything works`);
    }
  } catch (e) { check(false, `${tag}: ${e.message.split('\n').slice(0, 4).join(' ')}`); await shot(`stuck-${part}`).catch(() => {}); }
  check(!errors.length, `${tag}: no page errors${errors.length ? `\n      ${[...new Set(errors)].slice(0, 5).join('\n      ')}` : ''}`);
  check(!out.length, `${tag}: nothing sent to other sites${out.length ? ` (${out[0]})` : ''}`);
  await browser.close();
}
const only = process.argv[2];
await Promise.all([['chromium', 'desktop'], ['webkit', 'phone']].filter(([e]) => !only || e === only).flatMap((a) => [run(...a, 'pages'), run(...a, 'hand'), run(...a, 'length')]));
server.close();
console.log(bad ? `\n${bad} failed` : '\nAll passed');
process.exit(bad ? 1 : 0);
