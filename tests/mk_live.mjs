/* Pictures of Kurdistani Mokri Strategy on /market/ with real prices and its settings window. Author: Omid Dabbaghchi Mokri
   Usage: PW=…/playwright node tests/mk_live.mjs OUT NAME JSON
   JSON: { w, h, lang, tf, coin, light, id, do: ["shot","set","tab:st","scroll:400","eval:<js>","wait:900"] }   LOCAL=1: /assets/pro from this checkout */
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [,, OUT, NAME, J] = process.argv, O = Object.assign({ w: 1366, h: 768, lang: 'fa', tf: '1h', coin: 'BTC', id: 'kurdistani-mokri-strategy', do: ['shot'] }, JSON.parse(J || '{}')), ph = O.w < 900; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), err = [];
const ctx = await b.newContext({ viewport: { width: O.w, height: O.h }, deviceScaleFactor: O.dpr || (ph ? 2 : 1.5), isMobile: ph, hasTouch: ph, timezoneId: 'UTC', serviceWorkers: 'block' }), p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
if (process.env.LOCAL === '1') await p.route(/entekhab\.net\/assets\/pro\/[a-z0-9]+(-[a-z]+)?\.(js|css)/i, r => { if (/\/words-[a-z]+\.js/.test(r.request().url())) return r.fulfill({ contentType: 'application/javascript', body: ['i18n.js', 'ind2s.js'].map(x => fs.readFileSync(path.join(ROOT, 'assets/pro', x), 'utf8')).join('\n') + '\nPRO.HAVE = { fa: 1, ckb: 1, ar: 1 }; PRO.words = function () { return false; };' }); const f = path.join(ROOT, 'assets/pro', path.basename(new URL(r.request().url()).pathname)); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: f.endsWith('.css') ? 'text/css' : 'application/javascript' }) : r.continue(); });
/* the page itself: the live one with the scripts this checkout adds */
if (process.env.LOCAL === '1') await p.route(u => /^https:\/\/entekhab\.net\/market\/([a-z/]*)?(\?|$)/.test(u.href), async r => { if (r.request().resourceType() !== 'document') return r.continue(); const a = await r.fetch(), h = await a.text(); return r.fulfill({ response: a, body: (/mokri\.js/.test(h) ? h : h.replace('<script src="/assets/pro/ours.js', '<script src="/assets/pro/mokri.js?v=1" defer></script><script src="/assets/pro/ours.js')).replace('<script src="/assets/pro/ours.js', '<script src="/assets/pro/mokridash.js?v=1" defer></script><link rel="stylesheet" href="/assets/pro/mokridash.css?v=1"><script src="/assets/pro/ours.js') }); });
await p.addInitScript(() => { try { localStorage.setItem('ek_lifeg', '0'); } catch (e) { } });
if (O.file) { await p.goto('file://' + path.join(ROOT, O.file)); await p.waitForTimeout(3000); console.log(NAME, await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, [...document.images].filter(i => !i.naturalWidth).length].join())); await p.screenshot({ path: path.join(OUT, NAME + '.jpg'), type: 'jpeg', quality: 80, fullPage: true }); await b.close(); process.exit(0); }
try {
  await p.goto(`https://entekhab.net/market/${O.lang === 'kmr' ? 'krd/kmr/' : '?lang=' + O.lang}#ours=${O.id}&s=${O.coin}&tf=${O.tf}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells()[0] && PRO.app.cells()[0].bars.length > 100, null, { timeout: 60000 });
  await p.evaluate(o => { const c = PRO.app.cells()[0]; if (c.cfg.tf !== o.tf) c.setTF(o.tf); PRO.app.paintTop && PRO.app.paintTop(); }, O);
  if (O.light) await p.evaluate(() => { const b = document.querySelector('#pm-theme'); if (b && !document.querySelector('.pm-light')) b.click(); });
  await p.waitForFunction(() => { const c = PRO.app.cells()[0]; return Object.keys(c.series || {}).some(u => c.series[u] && c.series[u].pine); }, null, { timeout: 90000 }); await p.waitForTimeout(2500);
  let n = 0;
  for (const q of O.do) {
    const i = q.indexOf(':'), a = i < 0 ? q : q.slice(0, i), v = i < 0 ? '' : q.slice(i + 1);
    if (a === 'shot') { await p.screenshot({ path: path.join(OUT, NAME + (n ? '_' + n : '') + '.jpg'), type: 'jpeg', quality: 88 }); n++; }
    else if (a === 'el') { await p.locator(v).first().screenshot({ path: path.join(OUT, NAME + '_el.png') }); }
    else if (a === 'set') { await p.evaluate(() => { const c = PRO.app.cells()[0], u = Object.keys(c.series).find(u => c.series[u] && c.series[u].pine), r = c.series[u]; PRO.Pine.settings(c, r.x, r); }); await p.waitForTimeout(700); }
    else if (a === 'click') { await p[ph ? 'tap' : 'click'](v, { timeout: 5000 }); await p.waitForTimeout(500); }
    else if (a === 'sel') { const [c, x] = v.split('|'); await p.selectOption(c, { label: x }, { timeout: 5000 }); await p.waitForTimeout(400); }
    else if (a === 'reload') { await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => { const c = window.PRO && PRO.app && PRO.app.cells()[0]; return c && Object.keys(c.series || {}).some(u => c.series[u] && c.series[u].pine); }, null, { timeout: 60000 }); await p.waitForTimeout(2500); }
    else if (a === 'wait') await p.waitForTimeout(+v);
    else if (a === 'eval') { console.log(NAME, JSON.stringify(await p.evaluate(v)).slice(0, 3000)); await p.waitForTimeout(500); }
  }
  console.log(NAME, n, err.slice(0, 3));
} catch (e) { console.log(NAME, 'FAIL', String(e.message || e).slice(0, 300), err.slice(0, 3)); try { await p.screenshot({ path: path.join(OUT, NAME + '_fail.jpg'), type: 'jpeg', quality: 70 }); } catch (x) { } }
await b.close();
