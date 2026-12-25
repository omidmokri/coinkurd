/* Trend Life («جان روند») in the 3D view of the live /market/, against the flat chart, with real prices. Author: Omid Dabbaghchi Mokri
   Usage: PW=…/playwright node tests/m3j_live.mjs OUT TF [LANG] [COIN] [THEME]   LOCAL=1 takes /assets/pro from this checkout instead of the site.
   Every candle the 3D view shows is compared with the flat chart's own Trend Life: number, leg, two prices, bigger timeframes. */
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [,, OUT, TF, LANG = 'fa', COIN = 'BTC', THEME = ''] = process.argv, NAME = [TF, COIN, LANG, THEME].filter(Boolean).join('_'); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 810 }, timezoneId: 'UTC', serviceWorkers: 'block' }), p = await ctx.newPage(), R = { tf: TF, coin: COIN, err: [], js: [] };
p.on('pageerror', e => R.err.push(e.message)); p.on('dialog', d => d.dismiss()); p.on('response', r => { if (/pro\/(app|m3j|m3d|i18n)\.(js|css)/.test(r.url())) R.js.push(r.url().split('/').pop()); });
if (process.env.LOCAL === '1') await p.route(/entekhab\.net\/assets\/pro\/[a-z0-9]+\.(js|css)/i, r => { const f = path.join(ROOT, 'assets/pro', path.basename(new URL(r.request().url()).pathname)); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: f.endsWith('.css') ? 'text/css' : 'application/javascript' }) : r.continue(); });
const shot = n => p.screenshot({ path: path.join(OUT, `${NAME}_${n}.jpg`), type: 'jpeg', quality: 84 }), chip = s => p.evaluate(s => { const x = document.querySelector(s); if (!x) return false; x.click(); return true; }, s);
const still = async () => { let n = 0; for (let i = 0; i < 60 && n < 3; i++) { await p.waitForTimeout(200); n = await p.evaluate(() => PRO.m3d.state() && PRO.m3d.state().moving) ? 0 : n + 1; } };
await p.addInitScript(() => { try { localStorage.setItem('ek_lifeg', '0'); localStorage.setItem('ek_m3d', JSON.stringify({ cam: 'turned', style: 'candles', call: false, prof: false, ours: false, foc: false })); } catch (e) { } });
try {
  await p.goto(`https://entekhab.net/market/?lang=${LANG}#ours=kurdistani-mokri-strategy&s=${COIN}&tf=${TF}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells()[0] && PRO.app.cells()[0].bars.length > 200, null, { timeout: 60000 }); await p.waitForTimeout(3000);
  if (THEME === 'light') { await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /حالت روشن|Light mode|light/i.test(x.title + (x.getAttribute('aria-label') || ''))); if (b) b.click(); }); await p.waitForTimeout(800); }
  await chip('#pm-3d'); await p.waitForFunction(() => window.PRO.m3d && PRO.m3d.state() && !PRO.m3d.state().loading && PRO.m3d.state().cols > 5, null, { timeout: 90000 });
  R.before = await p.evaluate(() => PRO.m3d.state().style); await chip('.m3d-sub [data-k="life"]'); await p.waitForFunction(() => PRO.m3j && PRO.m3j.state(), null, { timeout: 30000 }); await p.waitForTimeout(6000); await still(); await shot('1turned');
  R.st = await p.evaluate(() => ({ j: PRO.m3j.state(), cs: PRO.m3d.state().colSec, cols: PRO.m3d.state().cols, lab: PRO.m3d.state().labels }));
  for (const c of ['front', 'above', 'profile']) { await chip(`.m3d-cams [data-k="${c}"]`); await still(); await shot('2' + c); }
  await chip('.m3d-cams [data-k="turned"]'); await still(); await p.mouse.move(760, 330); for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, -200); await p.waitForTimeout(100); } await p.waitForTimeout(900); await still(); await p.mouse.move(700, 400); await p.waitForTimeout(500); await shot('3near');
  await chip('.m3d-tr [data-a="reset"]'); await still(); await chip('.m3d-xrow [data-x="cut"]'); await p.waitForTimeout(300); await p.mouse.click(640, 380); await p.waitForTimeout(700); await shot('4cut'); await chip('.m3d-xrow [data-x="cut"]');
  await chip('.m3d-cams [data-k="ride"]'); await p.waitForTimeout(3500); await shot('5ride'); await chip('.m3d-cams [data-k="turned"]'); await still();
  for (const m of ['floors', 'walls', 'days']) { await chip(`.m3d-cams [data-k="${m}"]`); await p.waitForTimeout(5000); R[m] = await p.evaluate(() => PRO.m3d.state().err); await chip(`.m3d-cams [data-k="${m}"]`); await p.waitForTimeout(700); }
  await still(); R.back = await p.evaluate(() => ({ s: PRO.m3d.state().style, m: PRO.m3d.state().mode, n: PRO.m3j.state().n }));
  await chip('.m3d-xrow [data-x="on"], .m3d-xrow [data-x="ours"], .m3d-xrow [data-x="strat"]'); await p.waitForTimeout(3000); await p.evaluate(() => { const b = document.querySelector('.m3d-sub [data-k="life"]'); if (!b.classList.contains('on')) b.click(); }); await p.waitForTimeout(1200); await still(); await shot('6strat');
  /* the flat chart's own type, on the same candles, at the same moment */
  R.set = await p.evaluate(() => { const c = PRO.app.cells()[0]; if (c.setType) { c.setType('life'); return 1; } c.cfg.type = 'life'; c.makeMain && c.makeMain(); return 2; }); await p.waitForTimeout(6000);
  R.cmp = await p.evaluate(() => {
    const c = PRO.app.cells()[0], A = c._wv && c._wv.sync(c.disp); if (!A) return { no: 1, type: c.cfg.type }; const s = PRO.m3j.state(), B = PRO.m3j.model(); let n = 0, bad = [], big = 0, mx = 0; const cols = PRO.TL || window.TrendLife;
    for (let i = s.a; i < A.length - 1; i++) { const x = A.at(i), j = B.bars.findIndex(q => q.t === A.bars[i].t), y = B.at(j); if (!y) { bad.push(['none', A.bars[i].t]); continue; } n++; const d = Math.max(Math.abs(x.p - y.p), Math.abs(x.top / y.top - 1), Math.abs(x.low / y.low - 1), x.d === y.d ? 0 : 9); mx = Math.max(mx, d); if (d > 1e-9) bad.push([A.bars[i].t, x.p, y.p]); x.big.forEach((g, k) => { const h = y.big.find(q => q.id === g.id); if (!h) return; big++; if (Math.abs(g.p - h.p) > 1e-9) bad.push([g.id, A.bars[i].t, g.p, h.p]); }); }
    const pick = i => { const x = A.at(i), y = B.at(i); return [new Date(A.bars[i].t * 1000).toISOString().slice(0, 16), Math.round(x.p * 100), Math.round(y.p * 100), +x.top.toPrecision(8), +y.top.toPrecision(8), +x.low.toPrecision(8), +y.low.toPrecision(8), x.big.map(g => g.id + ' ' + Math.round(g.p * 100)).join(','), y.big.map(g => g.id + ' ' + Math.round(g.p * 100)).join(',')]; };
    return { n, big, max: mx, nbad: bad.length, bad: bad.slice(0, 6), same: [1, 7, 30, 80, 150].map(k => pick(A.length - 1 - k)), len: [A.length, B.length] };
  });
  await chip('.m3d-tr [data-a="close"]'); await p.waitForTimeout(1500); await shot('7flat');
} catch (e) { R.fail = String(e.message || e).slice(0, 400); await shot('x').catch(() => 0); }
R.err = [...new Set(R.err)].slice(0, 8); R.js = [...new Set(R.js)]; fs.writeFileSync(path.join(OUT, NAME + '.json'), JSON.stringify(R)); await b.close();
