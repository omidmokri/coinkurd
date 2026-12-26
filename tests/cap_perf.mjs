/* How smooth the «Market cap» window of /market/ is under the mouse on a slow processor. Author: Omid Dabbaghchi Mokri   Usage: node tests/cap_perf.mjs RATE   (LOCAL=1: assets of this checkout) */
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), rate = +process.argv[2] || 4;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' }), p = await ctx.newPage();
if (process.env.LOCAL === '1') await p.route(/entekhab\.net\/assets\/pro\/(xtools\.js|pro\.css)/, r => { const f = path.join(ROOT, 'assets/pro', path.basename(new URL(r.request().url()).pathname)); return r.fulfill({ path: f, contentType: f.endsWith('.css') ? 'text/css' : 'application/javascript' }); });
await p.goto('https://entekhab.net/market/?lang=fa', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells()[0] && PRO.app.cells()[0].bars.length > 50, null, { timeout: 60000 }); await p.waitForTimeout(4000);
await p.evaluate(() => PRO.xtools.heat()); await p.waitForFunction(() => document.querySelectorAll('.pm-xt').length > 50); await p.waitForTimeout(1000);
const c = await ctx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate }); await c.send('Performance.enable');
const M = async () => Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
const r = await p.evaluate(() => { const q = document.querySelector('.pm-xhm').getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; });
async function run(name, f) {
  await p.evaluate(() => { window.__f = []; let l = performance.now(); (function g(n) { window.__f.push(n - l); l = n; window.__r = requestAnimationFrame(g); })(l); });
  const a = await M(), t0 = Date.now(); let i = 0; while (Date.now() - t0 < 6000) { if (f) { const q = f(i++); await p.mouse.move(r[0] + r[2] * q[0], r[1] + r[3] * q[1]); } else await p.waitForTimeout(50); }
  const z = await M(), v = await p.evaluate(() => { cancelAnimationFrame(window.__r); return window.__f.slice(2).sort((x, y) => x - y); });
  console.log(process.env.LOCAL === '1' ? 'new' : 'old', name, 'frame middle', v[v.length >> 1].toFixed(1), '95 %', v[Math.floor(v.length * .95)].toFixed(1), 'ms; moves', i, '; script', ((z.ScriptDuration - a.ScriptDuration) * 1000).toFixed(0), 'style+layout', ((z.RecalcStyleDuration + z.LayoutDuration - a.RecalcStyleDuration - a.LayoutDuration) * 1000).toFixed(0), 'ms of 6000');
}
await run('still', null); await run('inside one tile', i => [0.2 + 0.1 * Math.sin(i / 9), 0.5 + 0.2 * Math.cos(i / 7)]); await run('over the small tiles', i => [0.88 + 0.1 * Math.sin(i / 9), 0.8 + 0.18 * Math.cos(i / 7)]);
await b.close();
