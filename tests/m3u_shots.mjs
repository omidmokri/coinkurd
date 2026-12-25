/* Pictures of the 3D view of /market/ with real prices, the face it has now and the new one, on a laptop and a phone. Author: Omid Dabbaghchi Mokri
   Usage: PW=…/playwright node tests/m3u_shots.mjs OUT NAME JSON
   JSON: { w, h, lang, tf, coin, style, cam, ours, bg, light, neu (the new face), do: ["shot", "cam:above", "p:style", …] }   LOCAL=1: /assets/pro from this checkout */
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [,, OUT, NAME, J] = process.argv, O = Object.assign({ w: 1366, h: 768, lang: 'fa', tf: '4h', coin: 'BTC', style: 'blocks', cam: 'turned', do: ['shot'] }, JSON.parse(J || '{}')), ph = O.w < 900; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), err = [];
const ctx = await b.newContext({ viewport: { width: O.w, height: O.h }, deviceScaleFactor: ph ? 2 : 1.5, isMobile: ph, hasTouch: ph, timezoneId: 'UTC', serviceWorkers: 'block' }), p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
if (process.env.LOCAL === '1') await p.route(/entekhab\.net\/assets\/pro\/[a-z0-9]+\.(js|css)/i, r => { const f = path.join(ROOT, 'assets/pro', path.basename(new URL(r.request().url()).pathname)); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: f.endsWith('.css') ? 'text/css' : 'application/javascript' }) : r.continue(); });
await p.addInitScript(o => { try { localStorage.setItem('ek_lifeg', '0'); if (o.neu === 0) localStorage.setItem('ek_m3u', '0'); localStorage.setItem('ek_m3d', JSON.stringify({ cam: o.cam, style: o.style, call: !o.ours, prof: !o.ours && !o.np, netf: !o.ours && !o.np, ours: !!o.ours, foc: !!o.ours })); } catch (e) { } }, O);
const still = async () => { let n = 0; for (let i = 0; i < 50 && n < 3; i++) { await p.waitForTimeout(200); n = await p.evaluate(() => PRO.m3d.state() && (PRO.m3d.state().moving || PRO.m3d.state().loading)) ? 0 : n + 1; } };
try {
  await p.goto(`https://entekhab.net/market/?lang=${O.lang}#${O.ours ? 'ours=kurdistani-mokri-strategy&' : ''}s=${O.coin}&tf=${O.tf}`, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells()[0] && PRO.app.cells()[0].bars.length > 200, null, { timeout: 60000 });
  await p.evaluate(o => { const c = PRO.app.cells()[0], l = PRO.app.look(); if (o.bg && !o.light) l.bg = o.bg; if (c.cfg.tf !== o.tf) c.setTF(o.tf); }, O); await p.waitForTimeout(3000);
  if (O.light) await p.evaluate(() => { const b = document.querySelector('#pm-theme'); if (b && !document.querySelector('.pm-light')) b.click(); });
  await p.evaluate(() => PRO.m3d && PRO.m3d.open ? PRO.m3d.open(PRO.app.cells()[0]) : document.querySelector('#pm-3d').click()); await p.waitForFunction(() => PRO.m3d && PRO.m3d.state() && !PRO.m3d.state().loading && PRO.m3d.state().cols > 5, null, { timeout: 90000 }); await p.waitForTimeout(3500); await still();
  let n = 0, tag = ''; for (const q of O.do) {
    if (q === 'shot') { await p.screenshot({ path: path.join(OUT, NAME + (tag ? '_' + tag : '') + '.jpg'), type: 'jpeg', quality: 86 }); n++; continue; } tag = q.replace(/[:.]/g, '-');
    await p.evaluate(q => { const [a, b] = q.split(':'), k = s => { const x = document.querySelector(s); if (x) x.click(); }; if (a === 'cam') k(`.m3d-cams [data-k="${b}"]`); if (a === 's') k(`.m3d-sub [data-k="${b}"]`); if (a === 'x') k(`.m3d-xrow [data-x="${b}"]`); if (a === 'p') PRO.m3u.open(b || null); if (a === 'rp') { const c = PRO.app.cells()[0]; PRO._replay.begin(c, c.bars.slice(), c.bars.length - 60); } }, q);
    if (/^rp/.test(q)) { await p.waitForTimeout(3500); await still(); await p.evaluate(() => { const c = PRO.app.cells()[0]; for (let i = 0; i < 12; i++) PRO._replay.step(c, 1); PRO.bt.market(c, 1); const q = c.replay.acct.pos; q.sl = q.entry * 0.985; q.tp = q.entry * 1.02; }); await p.waitForTimeout(1500); }
    if (/^cam:(floors|walls|days|whole)/.test(q)) await p.waitForTimeout(9000); await p.waitForTimeout(900); await still();
  }
  console.log(NAME, n, err.slice(0, 2), await p.evaluate(() => JSON.stringify([PRO.m3d.state().err, PRO.m3d.state().labels])));
} catch (e) { console.log(NAME, 'FAIL', String(e.message || e).slice(0, 200), err.slice(0, 2)); }
await b.close();
