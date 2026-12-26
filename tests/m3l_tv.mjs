/* The 3D view inside Entekhab TV: opened the way tv/tvd.js does it; no buttons in the picture. Author: Omid Dabbaghchi Mokri
   Usage: PW=…/playwright node tests/m3l_tv.mjs OUT */
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright'), OUT = process.argv[2] || '/tmp';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), err = [];
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 }, timezoneId: 'UTC', serviceWorkers: 'block' })).newPage(); p.on('pageerror', e => err.push(e.message));
try {
  await p.route('https://entekhab.net/tv/m3l.html', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' })); await p.goto('https://entekhab.net/tv/m3l.html'); /* the market runs inside a frame only under /tv/ */ await p.evaluate(() => { window.__ekTVState = { layout: '1', sync: { sym: false, tf: false, cross: true, time: false, ind: false }, active: 0, charts: [{ sym: 'BTC', tf: '1h', type: 'candle', inds: [], scale: { mode: 0, auto: 1 } }] }; document.body.innerHTML = '<iframe id="f" src="/market/?tv=1" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>'; });
  const f = await (await p.waitForSelector('#f')).contentFrame(); await f.waitForFunction(() => window.__ekTV && __ekTV.cells()[0] && __ekTV.cells()[0].bars && __ekTV.cells()[0].bars.length > 60, null, { timeout: 60000 });
  await f.evaluate(() => new Promise(r => { const go = () => { PRO.m3d.open(__ekTV.cells()[0], false); r(); }; if (PRO.m3d) return go(); const s = document.createElement('script'); s.src = '/assets/pro/m3d.js?v=' + PRO.M3D_V; s.onload = go; document.head.appendChild(s); }));
  for (const [m, k] of [['one', 'turned'], ['one', 'profile'], ['fan', 'turned'], ['floors', 'front']]) {
    if (m !== 'one') { await f.evaluate(m => { PRO.m3d.close(); PRO.m3d.open(__ekTV.cells()[0], m); }, m); } await p.waitForTimeout(m === 'one' ? 9000 : 14000);
    await f.evaluate(k => { const b = document.querySelector('.m3d-chip[data-k="' + k + '"]'); if (b && !b.classList.contains('on')) b.click(); }, k); await p.waitForTimeout(2500);
    const s = await f.evaluate(() => { const s = PRO.m3d.state(), z = document.querySelector('.mz'); return { mode: s.mode, cam: s.cam, err: s.err, zoomBar: !!z && z.offsetWidth > 0, labels: s.labels }; }); console.log('tv', m, k, JSON.stringify(s)); await p.screenshot({ path: path.join(OUT, `tv_${m}_${k}.jpg`), type: 'jpeg', quality: 80 });
  }
} catch (e) { console.log('tv FAIL', String(e.message || e).slice(0, 300)); await p.screenshot({ path: path.join(OUT, 'tv_fail.jpg'), type: 'jpeg', quality: 70 }).catch(() => 0); }
console.log('tv END errors', JSON.stringify(err.slice(0, 4))); await b.close();
