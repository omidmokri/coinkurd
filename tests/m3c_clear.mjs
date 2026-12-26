/* Can the price be seen in the 3D view of /market/, whatever lies on it? Author: Omid Dabbaghchi Mokri
   The candles alone are drawn first; every pixel they own must look the same when all the layers are on. What the words on top cover is counted apart.
   Usage: PW=…/playwright node tests/m3c_clear.mjs OUT NAME JSON      LOCAL=1: /assets/pro from this checkout
   JSON: { w, h, lang, coin, light, ours, liqx (this many times the recorded liquidations), tfs: [], styles: [], cams: [], on: {layers}, shots: 1 } */
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [,, OUT, NAME, J] = process.argv, O = Object.assign({ w: 1366, h: 768, lang: 'fa', coin: 'BTC', tfs: ['15m', '1h', '4h', '1d'], styles: ['candles'], cams: ['front', 'turned', 'above', 'profile'], on: { prof: true, relief: true, call: true, netf: true, draws: true }, liqx: 1 }, JSON.parse(J || '{}')), ph = O.w < 900; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), err = [];
const ctx = await b.newContext({ viewport: { width: O.w, height: O.h }, deviceScaleFactor: ph ? 2 : 1.5, isMobile: ph, hasTouch: ph, timezoneId: 'UTC', serviceWorkers: 'block' }), p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
if (process.env.LOCAL === '1') await p.route(/entekhab\.net\/assets\/pro\/[a-z0-9]+\.(js|css)/i, r => { const f = path.join(ROOT, 'assets/pro', path.basename(new URL(r.request().url()).pathname)); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: f.endsWith('.css') ? 'text/css' : 'application/javascript' }) : r.continue(); });
let rec = 0; await p.route(/\/liqs\?s=/, async r => { try { const a = await r.fetch(), j = await a.json(); rec = j.big.length;
  if (O.liqx > 1) { const L = j.big.slice(), n = Date.now() / 1000; for (let k = 1; k < O.liqx; k++) for (const x of L) j.big.push([Math.max(n - 86000, x[0] - k * 43200 / (O.liqx - 1)), x[1] * (1 + (Math.random() - 0.5) * 0.006), x[2], x[3], x[4]]); j.big.sort((x, y) => x[0] - y[0]); j.since = Math.round(n - 86400); }
  await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(j) }); } catch (e) { await r.continue().catch(() => 0); } });
await p.addInitScript(o => { try { localStorage.setItem('ek_lifeg', '0'); if (!localStorage.getItem('ek_m3d')) localStorage.setItem('ek_m3d', JSON.stringify(Object.assign({ cam: o.cams[0], style: o.styles[0], ours: !!o.ours, foc: !!o.ours }, o.on))); } catch (e) { } }, O);
const still = async () => { let n = 0; for (let i = 0; i < 60 && n < 3; i++) { await p.waitForTimeout(200); n = await p.evaluate(() => PRO.m3d.state() && (PRO.m3d.state().moving || PRO.m3d.state().loading)) ? 0 : n + 1; } };
const click = (s) => p.evaluate(s => { const x = document.querySelector(s); if (x && !x.classList.contains('on')) x.click(); }, s);
const measure = () => p.evaluate(() => {
  const V = PRO.m3d.kit.V(), R = V.renderer, gl = R.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, kids = V.root.children, own = kids.some(m => m.userData.price), price = own ? kids.filter(m => m.userData.price) : [];
  if (!own) V.timed.slice(0, 2).forEach(m => { price.push(m); if (m.userData.twin) price.push(m.userData.twin); });
  const vis = kids.map(m => m.visible), shot = () => { R.render(V.scene, V.cam); const a = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
  const F = shot(); kids.forEach((m, i) => { m.visible = vis[i] && price.includes(m); }); /* a pixel is a candle's own when it stays the same on a white and on a black ground: half-covered edges do not count */ R.setClearColor(0xffffff, 1); const A = shot(); R.setClearColor(0, 1); const B = shot(); R.setClearColor(V.pal.bg, 1); kids.forEach((m, i) => { m.visible = vis[i]; }); V.dirty = true;
  const k = W / V.cv.clientWidth, box = V.cv.getBoundingClientRect(), T = new Uint8Array(W * H), lab = [...V.el.querySelectorAll('.m3d-labs > *')].filter(e => e.offsetWidth && e.style.display !== 'none').map(e => { const r = e.getBoundingClientRect(); return [r.left - box.left, r.top - box.top, r.right - box.left, r.bottom - box.top, e.className + ' ' + e.innerText.slice(0, 24)]; });
  lab.forEach((r, i) => { for (let y = Math.max(0, r[1] * k | 0); y < Math.min(H, r[3] * k); y++) for (let x = Math.max(0, r[0] * k | 0); x < Math.min(W, r[2] * k); x++) T[(H - 1 - y) * W + x] = i + 1; });
  let n = 0, hid = 0, txt = 0; const who = {}; for (let i = 0, q = 0; i < A.length; i += 4, q++) { const c = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); if (c > 6) continue; n++; if (Math.abs(A[i] - F[i]) + Math.abs(A[i + 1] - F[i + 1]) + Math.abs(A[i + 2] - F[i + 2]) > 60) hid++; if (T[q]) { txt++; who[lab[T[q] - 1][4]] = (who[lab[T[q] - 1][4]] || 0) + 1; } }
  return { n, hid: +(hid / Math.max(1, n) * 100).toFixed(2), txt: +(txt / Math.max(1, n) * 100).toFixed(2), who: Object.entries(who).sort((a, b) => b[1] - a[1]).slice(0, 3), liq: PRO.m3d.state().liq, own };
});
const out = []; try {
  for (const tf of O.tfs) {
    await p.goto(`https://entekhab.net/market/?lang=${O.lang}&r=${tf}#ours=kurdistani-mokri-strategy&s=${O.coin}&tf=${tf}`, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells()[0] && PRO.app.cells()[0].bars.length > 200, null, { timeout: 60000 });
    await p.evaluate(tf => { const c = PRO.app.cells()[0]; if (c.cfg.tf !== tf) c.setTF(tf); PRO.app.paintTop(); }, tf); await p.waitForTimeout(2500);
    if (O.light) await p.evaluate(() => { const b = document.querySelector('#pm-theme'); if (b && !document.querySelector('.pm-light')) b.click(); });
    await p.evaluate(() => PRO.m3d && PRO.m3d.open ? PRO.m3d.open(PRO.app.cells()[0]) : document.querySelector('#pm-3d').click()); await p.waitForFunction(() => PRO.m3d && PRO.m3d.state() && !PRO.m3d.state().loading && PRO.m3d.state().cols > 5, null, { timeout: 90000 }); await p.waitForTimeout(4000); await still();
    for (const st of O.styles) { await click(`.m3d-sub [data-k="${st}"]`); await p.waitForTimeout(1500); await still();
      for (const cam of O.cams) { await click(`.m3d-cams [data-k="${cam}"]`); await p.waitForTimeout(900); await still(); const m = await measure(), id = [O.coin, tf, st, cam].join('_'); out.push([id, m]); console.log(NAME, id, JSON.stringify(m)); if (O.shots) await p.screenshot({ path: path.join(OUT, `${NAME}_${id}.jpg`), type: 'jpeg', quality: 86 }); } }
  }
} catch (e) { console.log(NAME, 'FAIL', String(e.message || e).slice(0, 300)); }
const bad = out.filter(x => x[1].hid > 1.5); console.log(NAME, 'recorded', rec, 'pictures', out.length, 'worst hidden', Math.max(0, ...out.map(x => x[1].hid)), 'bad', bad.length, 'errors', err.slice(0, 3)); await b.close();
