/* The 3D chart of /market/ on the live site, with real prices and the real strategy scene. Author: Omid Dabbaghchi Mokri
   Usage: PW=…/playwright node tests/m3d_live.mjs OUT TF [LANG] [LOCAL]   LOCAL=1 takes /assets/pro from this checkout instead of the site.
   Writes pictures and TF.json: what the flat chart was given and what the 3D view shows, trade by trade. */
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [,, OUT, TF, LANG = 'fa', LOCAL = '0'] = process.argv; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 810 }, timezoneId: 'UTC', serviceWorkers: 'block' }), p = await ctx.newPage(), err = [];
p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => d.dismiss());
if (LOCAL === '1') await p.route(/entekhab\.net\/assets\/pro\/[a-z0-9]+\.(js|css)/i, r => { const f = path.join(ROOT, 'assets/pro', path.basename(new URL(r.request().url()).pathname)); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: f.endsWith('.css') ? 'text/css' : 'application/javascript' }) : r.continue(); });
const R = { tf: TF, local: LOCAL }, shot = n => p.screenshot({ path: path.join(OUT, `${TF}_${n}.jpg`), type: 'jpeg', quality: 82 });
const still = async () => { let n = 0; for (let i = 0; i < 100 && n < 3; i++) { await p.waitForTimeout(200); n = await p.evaluate(() => PRO.m3d.state() && PRO.m3d.state().moving) ? 0 : n + 1; } };
const chip = s => p.evaluate(s => { const x = document.querySelector(s); if (!x) return false; x.click(); return true; }, s);
try {
  await p.goto(`https://entekhab.net/market/?lang=${LANG}#ours=kurdistani-mokri-strategy&s=BTC&tf=${TF}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  R.scene = await p.waitForFunction(() => { try { const c = PRO.app.cells()[0], s = PRO.ind.OURS.sceneOf('our_kurdistanimokristrategy', c.cfg.sym, c.cfg.tf, null).sc; return s && s.TR ? c.cfg.sym + ' ' + c.cfg.tf + ' TR ' + s.TR.length : false; } catch (e) { return false; } }, null, { timeout: 90000, polling: 1000 }).then(h => h.jsonValue(), () => null);
  await p.waitForTimeout(5000); await shot('0flat');
  await chip('#pm-3d'); await p.waitForFunction(() => window.PRO.m3d && PRO.m3d.state() && !PRO.m3d.state().loading && PRO.m3d.state().cols > 5, null, { timeout: 90000 });
  await p.waitForFunction(() => { const x = PRO.m3d.state().x; return x && x.st === 'ok'; }, null, { timeout: 60000 }).catch(() => 0); await still(); await shot('1turned');
  /* the same trades, summed here from the flat chart's own scene */
  R.cmp = await p.evaluate(() => {
    const c = PRO.app.cells()[0], s = PRO.ind.OURS.sceneOf('our_kurdistanimokristrategy', c.cfg.sym, c.cfg.tf, null).sc, st = PRO.m3d.state(), G = {};
    s.TR.forEach(t => { const k = t.et + '|' + t.ep; (G[k] = G[k] || []).push(t); });
    const flat = Object.values(G).map(g => ({ et: g[0].et, ep: g[0].ep, xt: Math.max(...g.map(t => t.xt || 0)), legs: g.length, open: g.some(t => t.xt == null), q: g.reduce((a, t) => a + Math.abs(t.q), 0), pl: g.reduce((a, t) => a + (t.pl || 0), 0) })), d3 = st.x.trades, first = d3.length ? Math.min(...d3.map(t => t.et)) : 0, sec = Math.abs(d3[0] && d3[0].et - flat[0].et) || 0;
    const diff = []; d3.forEach(t => { const f = flat.find(x => (x.et === t.et || Math.abs(x.et / 1000 - t.et) < 1) && Math.abs(x.ep - t.ep) < 1e-6 * x.ep); if (!f) diff.push(['missing', t.et, t.ep]); else if (f.legs !== t.legs) diff.push(['legs', t.et, f.legs, t.legs]); else { const net = f.pl / (f.ep * f.q) * 100; if (Math.abs(net - t.net) > 0.02) diff.push(['net', t.et, +net.toFixed(3), +t.net.toFixed(3)]); } });
    return { rows: s.TR.length, entries: flat.length, in3d: d3.length, same: st.x.same, cor: st.x.cor, tbl: st.x.tbl, fp: st.fp, src: st.src, colSec: st.colSec, diff: diff.slice(0, 8), ndiff: diff.length, sample: d3.slice(-3) };
  });
  await chip('.m3d-cams [data-k="front"]'); await still(); await shot('2front');
  await chip('.m3d-cams [data-k="turned"]'); await still(); await chip('.m3d-xrow [data-x="cut"]'); await p.waitForTimeout(800); await shot('3cut'); await chip('.m3d-xrow [data-x="cut"]');
  await chip('.m3d-xrow [data-x="on"], .m3d-xrow [data-x="ours"], .m3d-xrow [data-x="strat"]'); await p.waitForTimeout(500);
  if (await chip('.m3d-sub [data-k="weave"]')) { await p.waitForTimeout(3000); await still(); await shot('4weave'); }
  for (const m of ['floors', 'days']) if (await chip(`.m3d-cams [data-k="${m}"]`)) { await p.waitForTimeout(1500); await p.waitForFunction(() => window.PRO.m3m && !PRO.m3d.state().loading, null, { timeout: 60000 }).catch(() => 0); await still(); await shot(m === 'floors' ? '5floors' : '6days'); R[m] = await p.evaluate(m => { const s = PRO.m3m.state(); return { err: PRO.m3d.state().err, r: m === 'floors' ? s.F : s.D }; }, m); }
  if (process.env.WALLS) await p.evaluate(u => { PRO.WALLS_API = u; }, process.env.WALLS);      /* the server's recorder, run beside this check */
  if (await chip('.m3d-cams [data-k="walls"]')) { await p.waitForFunction(() => window.PRO.m3v && PRO.m3v.state() && PRO.m3v.state().on, null, { timeout: 40000 }).catch(() => 0); await p.waitForTimeout(150000); await still(); await shot('7walls'); R.walls = await p.evaluate(() => ({ err: PRO.m3d.state().err, r: PRO.m3v.state() })); }
} catch (e) { R.fail = String(e.message || e).slice(0, 400); await shot('x').catch(() => 0); }
R.err = err.slice(0, 10); fs.writeFileSync(path.join(OUT, TF + '.json'), JSON.stringify(R, null, 1)); console.log(JSON.stringify(R)); await b.close();
