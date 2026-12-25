/* The vanishing walls of the live /market/ with the history kept on the server. Author: Omid Dabbaghchi Mokri
   Usage: PW=…/playwright node tests/m3v_live.mjs OUT COIN [LANG] */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright');
const [,, OUT, COIN, LANG = 'fa'] = process.argv; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 810 }, timezoneId: 'UTC', serviceWorkers: 'block', bypassCSP: process.env.NOCSP === '1' }), p = await ctx.newPage(), R = { coin: COIN, err: [], net: [], con: [], js: [] };
p.on('pageerror', e => R.err.push(e.message)); p.on('dialog', d => d.dismiss()); p.on('console', m => { if (/walls|Content Security/i.test(m.text())) R.con.push(m.text().slice(0, 300)); });
p.on('response', async r => { if (/walls\?s=/.test(r.url())) { const x = await r.body().catch(() => ''); R.net.push([r.url(), r.status(), x.length]); if (x.length) fs.writeFileSync(path.join(OUT, COIN + '_srv.json'), x); } else if (/pro\/(app|m3v|m3d)\.js/.test(r.url())) R.js.push(r.url()); });
if (process.env.LOCAL === '1') await p.route(/entekhab\.net\/assets\/pro\/[a-z0-9]+\.(js|css)/i, r => { const f = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets/pro', path.basename(new URL(r.request().url()).pathname)); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: f.endsWith('.css') ? 'text/css' : 'application/javascript' }) : r.continue(); });
if (process.env.WALLS) await p.route(/walls\.77/, async r => { const x = await fetch(process.env.WALLS + new URL(r.request().url()).searchParams.get('s')); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: await x.text() }); });
const shot = n => p.screenshot({ path: path.join(OUT, `${COIN}_${n}.jpg`), type: 'jpeg', quality: 85 }), chip = s => p.evaluate(s => { const x = document.querySelector(s); if (!x) return false; x.click(); return true; }, s);
try {
  await p.goto(`https://entekhab.net/market/?lang=${LANG}#ours=kurdistani-mokri-strategy&s=${COIN}&tf=1h`, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForTimeout(6000);
  await chip('#pm-3d'); await p.waitForFunction(() => window.PRO.m3d && PRO.m3d.state() && !PRO.m3d.state().loading && PRO.m3d.state().cols > 5, null, { timeout: 90000 });
  R.v = await p.evaluate(() => PRO.M3D_V); R.sym = await p.evaluate(() => PRO.app.cells()[0].cfg.sym);
  await chip('.m3d-cams [data-k="walls"]'); await p.waitForFunction(() => window.PRO.m3v && PRO.m3v.state() && PRO.m3v.state().on, null, { timeout: 40000 }).catch(() => 0);
  await p.waitForTimeout(9000); await shot('first'); await p.waitForTimeout(25000); await shot('walls'); R.card = await p.evaluate(() => (document.querySelector('.m3d-mcard') || {}).innerText); R.leg = await p.evaluate(() => (document.querySelector('.m3d-src') || {}).textContent); R.st = await p.evaluate(() => ({ err: PRO.m3d.state().err, r: PRO.m3v.state() }));
} catch (e) { R.fail = String(e.message || e).slice(0, 400); await shot('x').catch(() => 0); }
fs.writeFileSync(path.join(OUT, COIN + '.json'), JSON.stringify(R)); await b.close();
