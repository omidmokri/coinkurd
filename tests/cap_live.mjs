/* «Market cap» window of /market/ with real clicks, mouse moves, taps and keys. Author: Omid Dabbaghchi Mokri
   Usage: PW=…/playwright node tests/cap_live.mjs OUT NAME JSON     JSON: { w, h, lang, path, light, slow }
   LOCAL=1: /assets/pro from this checkout over the live page */
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [,, OUT, NAME, J] = process.argv, O = Object.assign({ w: 1366, h: 768, lang: 'fa' }, JSON.parse(J || '{}')), ph = O.w < 900; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), err = []; let bad = 0;
const ok = (c, t, x) => { if (!c) bad++; console.log(NAME, c ? 'ok  ' : 'FAIL', t, x === undefined ? '' : JSON.stringify(x)); };
const ctx = await b.newContext({ viewport: { width: O.w, height: O.h }, deviceScaleFactor: ph ? 2 : 1.5, isMobile: ph, hasTouch: ph, timezoneId: 'UTC', serviceWorkers: 'block' }), p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
if (process.env.LOCAL === '1') await p.route(/entekhab\.net\/assets\/pro\/[a-z0-9]+(-[a-z]+)?\.(js|css)/i, r => {
  if (/\/words-[a-z]+\.js/.test(r.request().url())) return r.fulfill({ contentType: 'application/javascript', body: ['i18n.js', 'ind2s.js'].map(x => fs.readFileSync(path.join(ROOT, 'assets/pro', x), 'utf8')).join('\n') + '\nPRO.HAVE = { fa: 1, ckb: 1, ar: 1 }; PRO.words = function () { return false; };' });
  const f = path.join(ROOT, 'assets/pro', path.basename(new URL(r.request().url()).pathname)); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: f.endsWith('.css') ? 'text/css' : 'application/javascript' }) : r.continue(); });
await p.addInitScript(() => { try { localStorage.setItem('ek_lifeg', '0'); } catch (e) { } });
let n = 0; const shot = async () => { await p.screenshot({ path: path.join(OUT, NAME + '_' + n++ + '.jpg'), type: 'jpeg', quality: 86 }); };
const S = () => p.evaluate(() => { const q = document.querySelector('.pm-xhp'), m = document.querySelector('.pm-mbox'), f = document.querySelector('.pm-xhf'); if (!q || !m) return null; const a = q.getBoundingClientRect(), w = m.getBoundingClientRect(), g = f.getBoundingClientRect();
  return { on: getComputedStyle(q).visibility !== 'hidden', sym: (q.querySelector('.pm-xhps') || {}).textContent, txt: q.innerText.replace(/\s+/g, ' '), inside: a.left >= w.left && a.right <= w.right + 1 && a.top >= w.top && a.bottom <= w.bottom + 1, box: [a.left, a.top, a.right, a.bottom].map(Math.round), frame: getComputedStyle(f).visibility !== 'hidden', fr: [g.left, g.top, g.width, g.height].map(Math.round), line: document.querySelector('.pm-xht').innerText.replace(/\s+/g, ' ') }; });
const near = (s, x, y) => !(x > s.box[0] && x < s.box[2] && y > s.box[1] && y < s.box[3]) && Math.min(Math.abs(x - s.box[0]), Math.abs(x - s.box[2])) < 300;
try {
  await p.goto('https://entekhab.net/market/' + (O.path || '?lang=' + O.lang), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells()[0] && PRO.app.cells()[0].bars.length > 50, null, { timeout: 60000 });
  if (O.light) await p.evaluate(() => { const t = document.querySelector('#pm-theme'); if (t && !document.querySelector('.pm-light')) t.click(); });
  const word = await p.evaluate(() => PRO.app.T('xt_heat'));
  if (await p.locator('#pm-xt').isVisible()) { await p[ph ? 'tap' : 'click']('#pm-xt'); const it = p.locator('.pm-menu .pm-mi', { has: p.locator('span', { hasText: new RegExp('^' + word + '$') }) }); ok(await it.count() === 1, 'one menu item with the name', word); await shot(); await it.first()[ph ? 'tap' : 'click'](); }
  else { console.log(NAME, 'the Tools button is not on this screen; opened by its function'); await p.evaluate(() => PRO.xtools.heat()); }
  await p.waitForFunction(() => document.querySelectorAll('.pm-xt').length > 50, null, { timeout: 30000 });
  ok(await p.evaluate(w => document.querySelector('.pm-mhead b').textContent === w, word), 'title of the window', word);
  ok(await p.evaluate(() => PRO.app.T('xt_title')).then(t => !/حرارتی|heatmap|گەرمی|الحرارية/i.test(t)), 'button hint', await p.evaluate(() => PRO.app.T('xt_title')));
  if (ph) await p.evaluate(() => document.querySelector('.pm-xhm').scrollIntoView({ block: 'end' }));
  await p.waitForTimeout(500);
  const T = await p.evaluate(() => [...document.querySelectorAll('.pm-xt')].map(t => { const r = t.getBoundingClientRect(); return { s: t.getAttribute('aria-label').split(' ')[0], x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }));
  const top = await p.evaluate(() => document.querySelector('.pm-mbody').getBoundingClientRect().top), see = T.filter(t => t.y < O.h - 4 && t.y > top + 4 && t.w >= 1 && t.h >= 1), small = see.filter(t => t.w < 34 || t.h < 18); console.log(NAME, 'tiles', T.length, 'without a name', small.length, 'smallest', Math.min(...T.map(t => Math.min(t.w, t.h))).toFixed(1));
  if (!ph) {
    let wrong = [], out = [], far = [];
    for (const t of see) { await p.mouse.move(t.x, t.y); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); const s = await S(); if (!s.on || s.sym !== t.s || !s.frame) wrong.push([t.s, s.on, s.sym]); if (!s.inside) out.push([t.s, s.box]); if (!near(s, t.x, t.y)) far.push([t.s, s.box, t.x | 0, t.y | 0]); }
    ok(!wrong.length, 'every tile names its own coin', wrong.slice(0, 5)); ok(!out.length, 'box inside the window', out.slice(0, 4)); ok(!far.length, 'box beside the pointer, not under it', far.slice(0, 4));
    const pickS = [see[0], small[Math.floor(small.length * 0.3)], small[small.length - 2], see.find(t => t.s === 'ETH')];
    for (const t of pickS) { await p.mouse.move(t.x, t.y, { steps: 6 }); await p.waitForTimeout(120); await shot(); console.log(NAME, JSON.stringify(await S())); }
    if (O.slow) { const c = await ctx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: O.slow });
      await p.evaluate(() => { window.__f = []; let l = performance.now(); (function g(n) { window.__f.push(n - l); l = n; window.__r = requestAnimationFrame(g); })(l); });
      const r = await p.evaluate(() => { const q = document.querySelector('.pm-xhm').getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; });
      for (let i = 0; i < 240; i++) await p.mouse.move(r[0] + r[2] * (0.75 + 0.24 * Math.sin(i / 9)), r[1] + r[3] * (0.75 + 0.24 * Math.cos(i / 7)));
      const f = await p.evaluate(() => { cancelAnimationFrame(window.__r); return window.__f.slice(2).sort((a, b) => a - b); }); console.log(NAME, 'frames under a processor', O.slow, 'times slower: middle', f[f.length >> 1].toFixed(1), 'ms, 95 %', f[Math.floor(f.length * .95)].toFixed(1), 'ms, n', f.length); await c.send('Emulation.setCPUThrottlingRate', { rate: 1 }); }
    await p.mouse.move(5, 5); await p.waitForTimeout(100); ok(!(await S()).on && !(await S()).frame, 'gone when the mouse leaves');
    await p.focus('.pm-mx'); for (let i = 0; i < 60 && !(await S()).on; i++) await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); const s = await S(); ok(s.on && s.inside && s.frame, 'keyboard', s.sym); await shot();
    const e = see.find(t => t.s === 'ETH'); await p.mouse.move(e.x, e.y); await p.mouse.click(e.x, e.y); await p.waitForTimeout(500); ok(await p.evaluate(() => !document.querySelector('.pm-xhm') && PRO.app.active().cfg.sym === 'ETH'), 'a click opens its chart');
  } else {
    for (const t of [small[Math.floor(small.length * 0.2)], small[small.length - 1], see.find(t => t.s === 'XRP')].filter(Boolean)) { const hit = await p.evaluate(t => { const e = document.elementFromPoint(t.x, t.y); return e && (e.getAttribute('aria-label') || e.className); }, t); await p.touchscreen.tap(t.x, t.y); await p.waitForTimeout(200); const s = await S(); ok(s && s.on && s.sym === t.s && s.inside, 'tap ' + t.s, [t, hit, s]); await shot(); }
    const x = see.find(t => t.s === 'XRP'); await p.touchscreen.tap(x.x, x.y); await p.waitForTimeout(600); ok(await p.evaluate(() => !document.querySelector('.pm-xhm') && PRO.app.active().cfg.sym === 'XRP'), 'the second tap opens its chart');
  }
  ok(!err.length, 'no script error', err.slice(0, 3));
} catch (e) { bad++; console.log(NAME, 'FAIL', String(e.message || e).slice(0, 400), err.slice(0, 3)); await shot().catch(() => { }); }
await b.close(); console.log(NAME, bad ? bad + ' FAILED' : 'ALL OK');
