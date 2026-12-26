/* Author: Omid Dabbaghchi Mokri
   /market/: the chart layouts and what is kept in step between charts, pressed with a real mouse.
   Usage: node tests/pro_layouts.js [outdir]     ONLY=lay1..lay6,keep,sym,tf,cross,time,range,ind,size,phone,big (all when empty)
   Binance is played here in its own answer format, every other outside host is cut. PW: the playwright module. */
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const ROOT = path.resolve(__dirname, '..'), OUT = process.argv[2] || '/tmp/pro_layouts', LIVE = process.env.BASE || '';
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end('nf'); return; }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const SEC = { '1s': 1, '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '6h': 21600, '8h': 28800, '12h': 43200, '1d': 86400, '3d': 259200, '1w': 604800, '1M': 2592000 };
const PX = c => 5 + [...c].reduce((a, x) => a * 7 + x.charCodeAt(0), 1) % 900, at = (c, t) => PX(c) * (1 + 0.2 * Math.sin(t / 9e5) + 0.05 * Math.sin(t / 7e4) + 0.01 * Math.sin(t / 2100));
function kl(sym, iv, n, end) {
  const c = sym.replace(/USDT$/, ''), s = SEC[iv] || 3600, off = iv === '1w' ? 345600 : 0, last = Math.floor(((end || Date.now()) / 1000 - off) / s) * s + off, o = [];
  for (let i = n - 1; i >= 0; i--) { const t = last - i * s; if (t < 1.5e9) continue; const a = at(c, t), b = at(c, t + s); o.push([t * 1000, a, Math.max(a, b) * 1.002, Math.min(a, b) * 0.998, b, 10].map((x, k) => k ? x.toFixed(5) : x).concat([(t + s) * 1000 - 1, '100', 5, '5', '50', '0'])); }
  return o;
}
function binance(u) {
  const p = u.pathname.replace(/^\/(api|fapi)\/v\d\//, ''), q = u.searchParams;
  if (p === 'klines') return kl(q.get('symbol'), q.get('interval'), Math.min(1000, +(q.get('limit') || 500)), +q.get('endTime') || 0);
  if (/^ticker\/(24hr|tradingDay)/.test(p)) return JSON.parse(q.get('symbols') || '[]').map(s => { const c = PX(s.replace('USDT', '')); return { symbol: s, openPrice: '' + c, highPrice: '' + c * 1.1, lowPrice: '' + c * 0.9, lastPrice: '' + c, quoteVolume: '1000', openTime: Date.now() - 1e7 }; });
  if (p === 'ticker/price') return [];
  if (p === 'ping') return {};
  if (p === 'time') return { serverTime: Date.now() };
  return 404;
}
const SHAPE = { '1': [1, 1], '2v': [2, 1], '2h': [1, 2], '3v': [3, 1], '3': [2, 2], '4': [2, 2], '6': [3, 2], '8': [4, 2], '9': [3, 3], '12': [4, 3], '16': [4, 4] }, N = { '1': 1, '2v': 2, '2h': 2, '3': 3, '3v': 3, '4': 4, '6': 6, '8': 8, '9': 9, '12': 12, '16': 16 };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = LIVE || 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'] });
  let bad = 0; const errors = [];
  const ok = (n, c, x) => { console.log(c ? 'PASS' : 'FAIL', n, x === undefined ? '' : '— ' + String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 600)); if (!c) bad++; };
  const ONLY = process.env.ONLY || '';
  const part = async (n, f) => { if (ONLY && !ONLY.split(',').includes(n)) return; console.log('== ' + n); try { await f(); } catch (e) { ok(n + ' ran to its end', false, e.message); } };
  async function open(opt = {}) {
    const ctx = opt.ctx || await browser.newContext(Object.assign({ viewport: { width: opt.w || 1366, height: opt.h || 768 }, locale: 'en-US', timezoneId: 'UTC', serviceWorkers: 'block' }, opt.touch ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}));
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
    if (!LIVE) {
      await page.routeWebSocket(() => true, () => { });
      await page.route(u => u.hostname !== '127.0.0.1', async r => {
        const u = new URL(r.request().url()), a = /binance/.test(u.hostname) ? binance(u) : null;
        try { if (!a) return await r.abort(); await r.fulfill({ status: a === 404 ? 404 : 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: a === 404 ? '{}' : JSON.stringify(a) }); } catch (e) { }
      });
    }
    await page.goto(base + '/market/?lang=' + (opt.lang || 'fa') + (opt.touch ? '' : '&mshell=0'), { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells().length, null, { timeout: 40000 });
    await full(page); return { page, ctx };
  }
  /* every chart has its candles */
  const full = (page, ms = 30000) => page.waitForFunction(() => PRO.app.cells().every(c => c.disp.length > 30), null, { timeout: ms }).then(() => page.waitForTimeout(500), () => 0);
  const see = page => page.evaluate(() => { const st = PRO.app.st(); return { lay: st.layout, act: st.active, sync: st.sync, n: PRO.app.cells().length, c: PRO.app.cells().map(c => { const r = c.el.getBoundingClientRect(), D = c.disp, s = c.tfSec(), v = c.chart.timeScale().getVisibleLogicalRange() || { from: 0, to: 0 };
    return { sym: c.cfg.sym, ex: c.cfg.ex || '', tf: c.cfg.tf, type: c.cfg.type, inds: c.cfg.inds.map(x => x.id + (x.off ? '-' : '') + JSON.stringify(x.p || {})), bars: D.length, sec: s, msg: !c.el.querySelector('.pm-msg').hidden, on: c.el.classList.contains('on'),
      x: r.left, y: r.top, w: r.width, h: r.height, from: v.from, to: v.to, t0: PRO.l2t(D, v.from, s), t1: PRO.l2t(D, v.to + 1, s), last: D.length ? D[D.length - 1].t : 0 }; }) }; });
  const menu = async page => { if (!await page.$('.pm-lays')) { await page.click('#pm-lay'); await page.waitForSelector('.pm-lays'); } };
  const shut = async page => { if (await page.$('.pm-lays')) { await page.click('#pm-lay'); if (await page.$('.pm-lays')) await page.keyboard.press('Escape'); await page.waitForTimeout(100); } };
  const lay = async (page, l) => { await menu(page); await page.click('.pm-layb[data-l="' + l + '"]'); await full(page); };
  const K = ['sym', 'tf', 'cross', 'time', 'range', 'ind'];
  /* the six rows of the menu, pressed until they read as asked */
  const sync = async (page, want) => {
    await menu(page);
    for (const k of K) { const w = !!want[k], b = page.locator('.pm-menu .pm-mi').nth(K.indexOf(k)); if (await b.evaluate(x => x.classList.contains('on')) !== w) await b.click(); }
    const got = await page.evaluate(() => PRO.app.st().sync); await shut(page); await page.waitForTimeout(250);
    return K.every(k => !!got[k] === !!want[k]);
  };
  const mid = (c, fx = 0.4, fy = 0.35) => [c.x + c.w * fx, c.y + c.h * fy];
  const pick = async (page, i) => { const s = await see(page), c = s.c[i]; await page.mouse.click(c.x + 90, c.y + c.h * 0.42); await page.waitForTimeout(120); if ((await see(page)).act !== i) throw Error('chart ' + i + ' not picked'); };
  const symbol = async (page, s) => { await page.click('#pm-sym'); await page.waitForSelector('.pm-ss input'); await page.fill('.pm-ss input', s); await page.waitForTimeout(700); await page.locator('.pm-ssi[data-s="' + s + '"]').first().click(); await page.waitForTimeout(300); await full(page); };
  const tf = async (page, v) => { await page.click('#pm-tfmore'); await page.waitForSelector('.pm-tfc input'); await page.fill('.pm-tfc input', v); await page.press('.pm-tfc input', 'Enter'); await page.waitForTimeout(300); await full(page); };
  const type = async (page, t) => { await page.click('#pm-type'); await page.waitForSelector('.pm-tyi'); const n = await page.evaluate(t => [...document.querySelectorAll('.pm-tyi')].findIndex(b => b.innerHTML.includes(document.querySelector('#pm-type') && PRO.app.T('ty_' + t) + '</span>')), t); await page.locator('.pm-tyi').nth(n).click(); await page.waitForTimeout(500); };
  const drag = async (page, a, b, steps = 12) => { await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps }); await page.waitForTimeout(120); await page.mouse.up(); await page.waitForTimeout(500); };
  const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });
  const near = (a, b, e) => Math.abs(a - b) <= e;

  /* ---- the eleven layouts */
  for (const [n, lang, L] of [['lay1', 'fa', ['1', '3', '4', '6', '2v']], ['lay2', 'fa', ['8', '9', '2h', '3v']], ['lay3', 'fa', ['12', '16']], ['lay4', 'en', ['1', '3', '4', '2v', '2h', '3v']], ['lay5', 'en', ['6', '8', '9', '12']], ['lay6', 'en', ['16']]]) await part(n, async () => {
    const { page, ctx } = await open({ lang });
    for (const l of L) {
      await lay(page, l); const s = await see(page), C = s.c, g = await page.evaluate(() => { const r = document.querySelector('#pm-grid').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
      const xs = new Set(C.map(c => Math.round(c.x))).size, ys = new Set(C.map(c => Math.round(c.y))).size;
      ok(lang + ' ' + l + ': ' + N[l] + ' charts in ' + SHAPE[l].join('×') + ', each with candles', s.lay === l && s.n === N[l] && xs === SHAPE[l][0] && ys === SHAPE[l][1] && C.every(c => c.bars > 100 && !c.msg), { n: s.n, xs, ys, bars: C.map(c => c.bars).join() });
      const lap = C.some((a, i) => C.some((b, j) => j > i && a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1)), out = C.some(c => c.x < g.x - 1 || c.y < g.y - 1 || c.x + c.w > g.x + g.w + 1 || c.y + c.h > g.y + g.h + 1);
      const area = C.reduce((a, c) => a + c.w * c.h, 0) / (g.w * g.h);
      ok(lang + ' ' + l + ': nothing overlaps, sticks out or stays empty', !lap && !out && area > 0.97, { lap, out, area });
      /* the little picture in the menu is the layout it opens */
      await menu(page);
      const ic = await page.evaluate(l => { const b = document.querySelector('.pm-layb[data-l="' + l + '"]'), R = b.querySelector('i').getBoundingClientRect(); return { on: b.classList.contains('on'), r: [...b.querySelectorAll('s')].map(s => { const r = s.getBoundingClientRect(); return [(r.left - R.left + r.width / 2) / R.width, (r.top - R.top + r.height / 2) / R.height]; }) }; }, l);
      await shut(page);
      const off = C.map((c, i) => Math.max(Math.abs((c.x - g.x + c.w / 2) / g.w - ic.r[i][0]), Math.abs((c.y - g.y + c.h / 2) / g.h - ic.r[i][1])));
      ok(lang + ' ' + l + ': its picture in the menu shows the same places, and is marked', ic.on && Math.max(...off) < 0.08, { on: ic.on, off: Math.max(...off).toFixed(2) });
      /* every chart can be picked, zoomed and read by itself, once the last candles have come in and nothing moves by itself any more */
      for (let k = 0, was = '', same = 0; k < 40 && same < 4; k++) { const now = (await see(page)).c.map(c => Math.round(c.t0 / c.sec) + ':' + c.bars).join(); same = now === was ? same + 1 : 0; was = now; await page.waitForTimeout(250); }
      let picked = 0, zoomed = 0, alone = 0, moved = [];
      for (let i = 0; i < N[l]; i++) {
        await pick(page, i); const a = await see(page); picked += a.c[i].on && a.c.filter(c => c.on).length === (1) ? 1 : 0;
        await page.mouse.move(...mid(a.c[i])); await page.mouse.wheel(0, -240); await page.waitForTimeout(160); const b = await see(page);
        zoomed += Math.abs((b.c[i].to - b.c[i].from) - (a.c[i].to - a.c[i].from)) > 1 ? 1 : 0; const mv = b.c.map((c, j) => j === i || near(c.t0, a.c[j].t0, c.sec) ? 0 : i + '>' + j + ' ' + ((c.t0 - a.c[j].t0) / c.sec).toFixed(1) + ' bars ' + a.c[j].bars + '>' + c.bars).filter(Boolean); alone += mv.length ? 0 : 1; moved.push(...mv);
      }
      ok(lang + ' ' + l + ': every chart is picked by a click and zoomed by the wheel, alone', picked === N[l] && zoomed === N[l] && alone === N[l], { picked, zoomed, alone, moved });
      if (lang === 'fa' || l === '3') await shot(page, 'lay_' + lang + '_' + l);
    }
    await ctx.close();
  });

  /* ---- nothing is lost on the way to one chart and back, or in a reload */
  await part('keep', async () => {
    const { page, ctx } = await open({}); await lay(page, '3'); await sync(page, { cross: 1 });
    await pick(page, 1); await tf(page, '4h'); await pick(page, 2); await type(page, 'line');
    await pick(page, 0); await drag(page, mid((await see(page)).c[0], 0.3), mid((await see(page)).c[0], 0.6)); const a = await see(page);
    /* a line drawn in the second chart */
    await pick(page, 1); await page.keyboard.press('Alt+KeyH'); await page.mouse.click(...mid(a.c[1], 0.4, 0.3)); await page.waitForTimeout(500);
    const d0 = await page.evaluate(() => Object.keys(PRO.app.DRAW()).map(k => k + PRO.app.DRAW()[k].length).join());
    ok('a line drawn in the second chart belongs to its coin', d0 === a.c[1].sym + '1', d0);
    await lay(page, '4'); const b = await see(page);
    ok('one chart more: the first three stay as they were, also where they stood in time', [0, 1, 2].every(i => ['sym', 'tf', 'type'].every(k => a.c[i][k] === b.c[i][k])) && near(a.c[0].t0, b.c[0].t0 + (b.c[0].t1 - b.c[0].t0) * 0 , Math.max(a.c[0].sec, Math.abs(a.c[0].w - b.c[0].w) / a.c[0].w * (a.c[0].t1 - a.c[0].t0) * 1.2)) && near(a.c[0].t1, b.c[0].t1, a.c[0].sec * 1.5), { a: [a.c[0].t0, a.c[0].t1], b: [b.c[0].t0, b.c[0].t1] });
    await lay(page, '3'); await pick(page, 2); await lay(page, '1'); const c = await see(page);
    ok('to one chart: the chart in use is the one that stays', c.n === 1 && c.c[0].sym === a.c[2].sym && c.c[0].type === 'line', c.c[0]);
    await lay(page, '3'); const e = await see(page), key = c => [c.sym, c.tf, c.type, c.inds.join()].join('|');
    ok('back to three: the same three charts', a.c.map(key).sort().join() === e.c.map(key).sort().join(), e.c.map(key));
    await sync(page, { cross: 1, time: 1, ind: 1 }); const f0 = await see(page); await page.waitForTimeout(700); await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells().length); await full(page); const f = await see(page);
    ok('a reload keeps the layout, the charts and the ticks', f.lay === '3' && f.c.map(key).join() === f0.c.map(key).join() && JSON.stringify(f.sync) === JSON.stringify(f0.sync), { lay: f.lay, sync: f.sync });
    const dl = await page.evaluate(() => Object.keys(PRO.app.DRAW()).join()); ok('the drawing is still there', dl === a.c[1].sym, dl);
    await page.click('#pm-lay'); await shut(page); await ctx.close();
  });

  /* ---- the first view: a script of the visitor's own comes in later than the candles, beside an indicator drawn ahead of the last one */
  await part('view', async () => {
    const { page, ctx } = await open({}); await lay(page, '3');
    await page.evaluate(() => {
      localStorage.setItem('ek_pro_scripts', JSON.stringify([{ id: 'us_view0001', name: 'My script', src: 'indicator("My script")\nplot(close)' }]));
      const s = JSON.parse(localStorage.getItem('ek_pro')), I = PRO.ind; s.charts[0].inds = [{ id: 'ichi', p: I.params('ichi', {}), u: 'vw1' }, { id: 'us_view0001', p: {}, u: 'vw2' }]; window.__s = JSON.stringify(s);
      addEventListener('pagehide', () => localStorage.setItem('ek_pro', window.__s));
    });
    await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells().length); await full(page); await page.waitForTimeout(6000);
    const at = () => page.evaluate(() => PRO.app.cells().map(c => { const v = c.chart.timeScale().getVisibleLogicalRange(); return [c.cfg.inds.map(x => x.id).join('+'), c.disp.length, Math.round(v.from), Math.round(v.to)]; }));
    const a = await at(); ok('every chart opens on its last candle, with what is drawn ahead of it and a script that comes in late', /us_view0001/.test(a[0][0]) && a.every(x => x[3] - x[1] > 0 && x[3] - x[1] < 40), a);
    await page.evaluate(() => { const c = PRO.app.cells()[0], n = c.disp.length; c.chart.timeScale().setVisibleLogicalRange({ from: n - 300, to: n - 180 }); }); await page.waitForTimeout(400); const b = await at();
    await page.evaluate(() => { const c = PRO.app.cells()[0]; c.indSig = ''; c.renderInds(true); }); await page.waitForTimeout(600); const d = await at();
    ok('an indicator that is drawn anew leaves the candles where they were', Math.abs(b[0][2] - d[0][2]) <= 1 && Math.abs(b[0][3] - d[0][3]) <= 1, [b[0], d[0]]);
    await ctx.close();
  });

  await part('prof', async () => {
    const { page, ctx } = await open({}); const cdp = await ctx.newCDPSession(page); await cdp.send('Profiler.enable');
    const prof = async (n, f) => { await cdp.send('Profiler.start'); const t0 = Date.now(); await f(); const { profile: p } = await cdp.send('Profiler.stop'); const ms = Date.now() - t0;
      const self = {}, dt = p.timeDeltas, by = {}; p.nodes.forEach(x => by[x.id] = x); p.samples.forEach((id, i) => { const c = by[id].callFrame, k = c.functionName + ' ' + c.url.split('/').pop() + ':' + (c.lineNumber + 1); self[k] = (self[k] || 0) + dt[i] / 1000; });
      const par = {}; p.nodes.forEach(x => (x.children || []).forEach(c => par[c] = x.id)); const inc = {}; p.samples.forEach((id, i) => { const seen = {}; for (let q = id; q; q = par[q]) { const f = by[q].callFrame, k = f.functionName + ' ' + f.url.split('/').pop().replace(/\?.*/, '') + ':' + (f.lineNumber + 1) + ':' + f.columnNumber; if (/lwc5/.test(k) || !/\.js/.test(k) || seen[k]) continue; seen[k] = 1; inc[k] = (inc[k] || 0) + dt[i] / 1000; } });
      console.log('PASS INC', n, Object.entries(inc).sort((a, b) => b[1] - a[1]).slice(0, 26).map(x => x[0] + '=' + Math.round(x[1])).join(' | '));
      console.log('PASS PROF', n, ms + 'ms', Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 22).map(x => x[0] + '=' + Math.round(x[1])).join(' | ')); };
    await prof('open 16', () => lay(page, '16'));
    await prof('rest', () => page.waitForTimeout(6000));
    await sync(page, {}); const s = await see(page);
    await prof('drag, nothing in step', () => drag(page, mid(s.c[5], 0.2), mid(s.c[5], 0.8), 30));
    await sync(page, { cross: 1, time: 1, range: 1 });
    await prof('drag, all in step', () => drag(page, mid(s.c[5], 0.2), mid(s.c[5], 0.8), 30));
    await prof('rest after', () => page.waitForTimeout(6000)); await ctx.close();
  });
  /* ---- symbol */
  await part('sym', async () => {
    const { page, ctx } = await open({}); await lay(page, '3'); await sync(page, {}); const S = async () => (await see(page)).c.map(c => c.sym).join();
    const s0 = await S(); await pick(page, 1); await symbol(page, 'ADA'); const s1 = await S();
    ok('off: only the chart in use changes', s1 === s0.split(',').map((x, i) => i === 1 ? 'ADA' : x).join(), s0 + ' > ' + s1);
    ok('the row stays as pressed', await sync(page, { sym: 1 })); await full(page); const s2 = await see(page);
    ok('turned on: every chart takes the coin of the chart in use, with candles', s2.c.every(c => c.sym === 'ADA' && c.bars > 100), await S());
    await pick(page, 2); await symbol(page, 'SOL'); const s3 = await S(); await pick(page, 0); await symbol(page, 'XRP'); const s4 = await S();
    ok('on: changed from the third chart or the first, all follow', s3 === 'SOL,SOL,SOL' && s4 === 'XRP,XRP,XRP', s3 + ' ' + s4);
    await sync(page, {}); await pick(page, 2); await symbol(page, 'LTC'); ok('off again: they part', await S() === 'XRP,XRP,LTC', await S());
    await pick(page, 2); await page.evaluate(() => { PRO.app.active().cfg.ex = 'okx'; PRO.app.active().load(); }); await sync(page, { sym: 1 }); const x = await see(page);
    ok('the exchange goes with the coin', x.c.every(c => c.sym === 'LTC' && c.ex === 'okx'), x.c.map(c => c.sym + ':' + c.ex)); await ctx.close();
  });

  /* ---- timeframe and chart type */
  await part('tf', async () => {
    const { page, ctx } = await open({}); await lay(page, '3'); await sync(page, {}); const S = async () => (await see(page)).c.map(c => c.tf + '/' + c.type).join();
    const s0 = (await S()).split(','); await pick(page, 1); await tf(page, '4h'); await type(page, 'area'); const s1 = await S();
    ok('off: only the chart in use changes', s1 === [s0[0], '4h/area', s0[2]].join(), s1);
    await sync(page, { tf: 1 }); await full(page); ok('turned on: timeframe and type of the chart in use on all', await S() === '4h/area,4h/area,4h/area', await S());
    await pick(page, 2); await tf(page, '1h'); await type(page, 'bars'); const s2 = await S(); await pick(page, 0); await tf(page, '15m'); await type(page, 'candle'); const s3 = await see(page);
    ok('on: from the third or the first, all follow, all with candles', s2 === '1h/bars,1h/bars,1h/bars' && s3.c.every(c => c.tf === '15m' && c.type === 'candle' && c.bars > 100), s2 + ' ' + await S());
    await sync(page, {}); await pick(page, 2); await tf(page, '1d'); ok('off again: they part', await S() === '15m/candle,15m/candle,1d/candle', await S()); await ctx.close();
  });

  /* ---- the crosshair */
  await part('cross', async () => {
    const { page, ctx } = await open({}); await lay(page, '3'); await sync(page, {}); await pick(page, 1); await symbol(page, 'BTC'); await pick(page, 0); await symbol(page, 'BTC'); await tf(page, '4h');
    /* the library says nothing about a line it was handed, so each chart is asked to report the line it shows, and its row of numbers is read */
    await page.evaluate(() => { window.__x = {}; PRO.app.cells().forEach(c => c.chart.subscribeCrosshairMove(p => { __x[c.i] = p && p.time != null && p.point ? { t: p.time, p: c.main.coordinateToPrice(p.point.y) } : null; })); });
    const lines = async () => { await page.waitForTimeout(250); return page.evaluate(async () => { window.__x = {}; PRO.app.cells().forEach(c => { const D = c.main.data(); c.main.update(D[D.length - 1]); }); await new Promise(r => setTimeout(r, 250)); return { x: __x, o: PRO.app.cells().map(c => c.el.querySelector('.pm-ohlc').textContent) }; }); };
    const over = async (i, fx) => { const s = await see(page); await page.mouse.move(...mid(s.c[i], fx)); await page.mouse.move(...mid(s.c[i], fx + 0.02, 0.33)); const l = await lines(); return { x: l.x, o: l.o, s }; };
    const rest = await lines(); const o = await over(0, 0.6); ok('off: the line shows in one chart only', o.x[0] && !o.x[1] && !o.x[2], o.x);
    await sync(page, { cross: 1 });
    for (const i of [0, 1, 2]) {
      const { x, s, o } = await over(i, 0.62), others = [0, 1, 2].filter(j => j !== i);
      ok('on, from chart ' + (i + 1) + ': the same moment in the others', x[i] && others.every(j => x[j] && x[j].t < x[i].t + s.c[i].sec && x[i].t < x[j].t + Math.max(s.c[j].sec, s.c[i].sec)), { x, tf: s.c.map(c => c.tf) });
      ok('… and their rows of numbers tell that candle', others.every(j => o[j] && o[j] !== rest.o[j]), o);
      if (i < 2) ok('… and, for the same coin, the same price', x[i] && x[1 - i] && near(x[1 - i].p / x[i].p, 1, 0.004), [x[i] && x[i].p, x[1 - i] && x[1 - i].p]);
    }
    await shot(page, 'cross'); await page.mouse.move(700, 20); const l = await lines(); ok('the mouse leaves: no line stays behind, the rows tell the newest candle again', !l.x[0] && !l.x[1] && !l.x[2] && l.o.join() === rest.o.join(), l); await ctx.close();
  });

  /* ---- scrolling in step */
  await part('time', async () => {
    const { page, ctx } = await open({}); await lay(page, '3'); await sync(page, {}); await pick(page, 1); await tf(page, '4h'); await pick(page, 0); await tf(page, '1h'); await pick(page, 2); await tf(page, '1d');
    const wid = c => c.to - c.from; let a = await see(page); await drag(page, mid(a.c[0], 0.2), mid(a.c[0], 0.7)); let b = await see(page);
    ok('off: only the dragged chart moves', !near(b.c[0].from, a.c[0].from, 5) && near(b.c[1].from, a.c[1].from, 0.5) && near(b.c[2].from, a.c[2].from, 0.5), b.c.map(c => c.from));
    await sync(page, { time: 1 }); b = await see(page); const right = s => s.c.map(c => Math.min(c.t1, c.last + c.sec)), tol = s => Math.max(...s.c.map(c => c.sec)) * 1.1;
    ok('turned on: the others come to the moment of the chart in use', Math.max(...right(b)) - Math.min(...right(b)) <= tol(b), right(b).map(t => new Date(t * 1000).toISOString().slice(0, 16)));
    for (const i of [0, 1]) {
      a = await see(page); for (let k = 0; k < 3; k++) await drag(page, mid(a.c[i], 0.2), mid(a.c[i], 0.75)); await page.waitForTimeout(500); b = await see(page);
      ok('on, dragged in chart ' + (i + 1) + ': all show the same moment, each with its own zoom', !near(b.c[i].from, a.c[i].from, 5) && Math.max(...right(b)) - Math.min(...right(b)) <= tol(b) && b.c.every((c, j) => near(wid(c) / wid(a.c[j]), 1, 0.05)), { r: right(b).map(t => new Date(t * 1000).toISOString().slice(0, 16)), w: b.c.map(wid), w0: a.c.map(wid) });
    }
    /* a wheel over a chart that is not the one in use; the click that picked the first chart holds its moment at that place */
    const held = s => { const f = 90 / (s.c[0].w - 60); return s.c.map(c => c.t0 + f * (c.t1 - c.t0)); };
    await pick(page, 0); a = await see(page); await page.mouse.move(...mid(a.c[1], 0.5)); await page.keyboard.down('Shift'); await page.mouse.wheel(-900, 0); await page.keyboard.up('Shift'); await page.waitForTimeout(600); b = await see(page);
    ok('on: moved with the wheel over a chart not in use, the others follow too', b.act === 0 && !near(b.c[1].from, a.c[1].from, 1) && Math.max(...held(b)) - Math.min(...held(b)) <= tol(b), held(b).map(t => new Date(t * 1000).toISOString().slice(0, 16)));
    /* a click on a candle */
    b = await see(page); const cx = 0.3; const tc = await page.evaluate(f => { const c = PRO.app.cells()[0], x = c.el.getBoundingClientRect().width * f; return PRO.l2t(c.disp, c.chart.timeScale().coordinateToLogical(x), c.tfSec()); }, cx);
    await page.mouse.click(b.c[0].x + b.c[0].w * cx, b.c[0].y + b.c[0].h * 0.42); await page.waitForTimeout(700); b = await see(page);
    ok('on: a click on a candle brings that moment into the others', b.c.every(c => c.t0 <= tc + c.sec && c.t1 >= tc - c.sec), new Date(tc * 1000).toISOString());
    await sync(page, {}); a = await see(page); await drag(page, mid(a.c[1], 0.2), mid(a.c[1], 0.7)); b = await see(page); ok('off again: they part', near(b.c[0].from, a.c[0].from, 0.5) && !near(b.c[1].from, a.c[1].from, 5)); await ctx.close();
  });

  /* ---- the same dates on every chart */
  await part('range', async () => {
    const { page, ctx } = await open({}); await lay(page, '3'); await sync(page, {}); await pick(page, 1); await tf(page, '4h'); await pick(page, 2); await tf(page, '1d'); await pick(page, 0); await tf(page, '1h');
    const same = s => { const len = s.c[0].t1 - s.c[0].t0, e = Math.max(...s.c.map(c => c.sec)) * 1.1 + len * 0.02; return s.c.every(c => near(c.t0, s.c[0].t0, e) && near(c.t1, s.c[0].t1, e)); }, say = s => s.c.map(c => new Date(c.t0 * 1000).toISOString().slice(0, 13) + '..' + new Date(c.t1 * 1000).toISOString().slice(0, 13));
    /* until these charts show so many days (older candles come in pages) */
    const days = (page, I, lo, hi = 1e9) => page.waitForFunction(([I, lo, hi]) => I.every(i => { const c = PRO.app.cells()[i], v = c.disp.length && c.chart.timeScale().getVisibleLogicalRange(), n = v ? (PRO.l2t(c.disp, v.to, c.tfSec()) - PRO.l2t(c.disp, v.from, c.tfSec())) / 86400 : 0; return n > lo && n < hi; }), [I, lo, hi], { timeout: 15000 }).then(() => page.waitForTimeout(800), () => 0);
    await sync(page, { range: 1 }); await page.waitForTimeout(400); let b = await see(page); ok('turned on: every chart shows the dates of the chart in use', same(b), say(b));
    for (const i of [0, 1, 2]) {
      let a = await see(page); await drag(page, mid(a.c[i], 0.25), mid(a.c[i], 0.6)); await page.waitForTimeout(700); b = await see(page); const m = same(b) && !near(a.c[i].from, b.c[i].from, 0.5);
      await page.mouse.move(...mid(b.c[i], 0.5)); await page.mouse.wheel(0, i ? 360 : -360); await page.waitForTimeout(900); const z = await see(page);
      ok('on, scrolled and zoomed in chart ' + (i + 1) + ': the same dates on all', m && same(z) && !near(z.c[i].t1 - z.c[i].t0, b.c[i].t1 - b.c[i].t0, 1), say(z));
    }
    await shot(page, 'range'); await pick(page, 1); await page.locator('.pm-rg, .pm-ranges button, [data-r]').first().count();
    const tfs = (await see(page)).c.map(c => c.tf).join(); await page.getByRole('button', { name: '3M', exact: true }).click(); await days(page, [0, 1, 2], 85); b = await see(page);
    ok('on: a range button below the chart sets it on every chart', same(b) && b.c.every(c => near((c.t1 - c.t0) / 86400, 91, 8)), { tfs, d: b.c.map(c => (c.t1 - c.t0) / 86400), t: b.c.map(c => c.tf) });
    await sync(page, {}); await pick(page, 2); await page.getByRole('button', { name: '1M', exact: true }).click(); await days(page, [2], 27, 33); const z = await see(page);
    ok('off: a range button changes the chart in use only', near(z.c[0].t0, b.c[0].t0, b.c[0].sec * 2) && near(z.c[1].t0, b.c[1].t0, b.c[1].sec * 2) && near((z.c[2].t1 - z.c[2].t0) / 86400, 30, 4), z.c.map(c => (c.t1 - c.t0) / 86400)); await ctx.close();
  });

  /* ---- indicators */
  await part('ind', async () => {
    const { page, ctx } = await open({}); const I = async () => (await see(page)).c.map(c => c.inds.map(x => x.replace(/\{.*/, '')).join('+'));
    const add = async n => { await page.click('#pm-ind'); await page.waitForSelector('.pm-modal input, .pm-md input'); await page.keyboard.type(n); await page.waitForTimeout(500); await page.keyboard.press('Enter'); await page.waitForTimeout(500); await page.keyboard.press('Escape'); await page.waitForTimeout(200); };
    const put = (i, id) => page.evaluate(([i, id]) => { const c = PRO.app.cells()[i]; c.cfg.inds.push({ id, p: PRO.ind.params(id, {}), u: PRO.uid() }); c.indsChanged(); }, [i, id]);
    await put(0, 'rsi'); await lay(page, '3'); const n0 = await I(); ok('new charts open with the indicators of the first one', n0.every(x => x === n0[0]) && /rsi/.test(n0[1]), n0);
    await sync(page, {}); await put(1, 'macd'); const a = await I(); ok('off: only the chart in use gets it', /macd/.test(a[1]) && !/macd/.test(a[0] + a[2]), a);
    await pick(page, 1); await sync(page, { ind: 1 }); const b = await I(); ok('turned on: the indicators of the chart in use on all', b.every(x => x === b[1]) && /macd/.test(b[0]), b);
    await put(2, 'bb'); const c = await I(); await page.evaluate(() => { const c = PRO.app.cells()[0]; c.cfg.inds = c.cfg.inds.filter(x => x.id !== 'macd'); c.indsChanged(); }); const e = await I();
    ok('on: added in the third, taken away in the first, all follow', c.every(x => /bb/.test(x)) && e.every(x => !/macd/.test(x) && /bb/.test(x)), [c, e]);
    await sync(page, {}); await put(0, 'atr'); const f = await I(); ok('off again: they part', /atr/.test(f[0]) && !/atr/.test(f[1] + f[2]), f); await shot(page, 'ind'); await ctx.close();
  });

  /* ---- sizes: the borders between charts, and one chart over all */
  await part('size', async () => {
    const { page, ctx } = await open({}); await lay(page, '3'); let s = await see(page); const gapx = (s.c[0].x + s.c[0].w + s.c[1].x) / 2, gapy = (s.c[1].y + s.c[1].h + s.c[2].y) / 2;
    await drag(page, [gapx, s.c[0].y + 300], [gapx - 200, s.c[0].y + 300]); await drag(page, [s.c[1].x + 60, gapy], [s.c[1].x + 60, gapy + 90]); let b = await see(page);
    ok('the borders are dragged: the charts take the new sizes', near(b.c[0].w, s.c[0].w - 200, 4) && near(b.c[1].w, s.c[1].w + 200, 4) && near(b.c[1].h, s.c[1].h + 90, 4) && near(b.c[2].h, s.c[2].h - 90, 4), b.c.map(c => [c.w | 0, c.h | 0].join('×')));
    await shot(page, 'size'); await page.waitForTimeout(600); await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells().length); await full(page); let r = await see(page);
    ok('a reload keeps the sizes', r.c.every((c, i) => near(c.w, b.c[i].w, 3) && near(c.h, b.c[i].h, 3)), r.c.map(c => [c.w | 0, c.h | 0].join('×')));
    await drag(page, [(r.c[0].x + r.c[0].w + r.c[1].x) / 2, 400], [20, 400]); r = await see(page); ok('no chart can be pushed out of sight', r.c.every(c => c.w >= 100 && c.h >= 80), r.c.map(c => [c.w | 0, c.h | 0].join('×')));
    await page.mouse.dblclick((r.c[0].x + r.c[0].w + r.c[1].x) / 2, 400); await page.waitForTimeout(400); r = await see(page); ok('a double click on a border gives the even sizes back', r.c.every((c, i) => near(c.w, s.c[i].w, 3) && near(c.h, s.c[i].h, 3)), r.c.map(c => [c.w | 0, c.h | 0].join('×')));
    await lay(page, '16'); s = await see(page); await drag(page, [(s.c[1].x + s.c[1].w + s.c[2].x) / 2, 300], [(s.c[1].x + s.c[1].w + s.c[2].x) / 2 + 60, 300]); b = await see(page); ok('sixteen charts: a border moves too', near(b.c[1].w, s.c[1].w + 60, 4) && near(b.c[2].w, s.c[2].w - 60, 4), b.c.slice(0, 4).map(c => c.w));
    await lay(page, '4'); await pick(page, 2); const v = await see(page); await page.keyboard.press('Alt+Enter'); await page.waitForTimeout(500); b = await see(page);
    ok('Alt+Enter: the chart in use fills the place of all', b.c[2].w > v.c[2].w * 1.9 && b.c[2].h > v.c[2].h * 1.9 && b.c[0].w === 0, b.c.map(c => [c.w | 0, c.h | 0].join('×'))); await shot(page, 'max');
    await page.keyboard.press('Alt+Enter'); await page.waitForTimeout(500); b = await see(page); ok('again: all four are back, where they stood', b.c.every((c, i) => near(c.w, v.c[i].w, 2) && near(c.t1, v.c[i].t1, c.sec * 1.5)), b.c.map(c => [c.w | 0, c.h | 0].join('×'))); await ctx.close();
  });

  /* ---- a phone */
  await part('phone', async () => {
    const { page, ctx } = await open({ w: 390, h: 844, touch: 1 }); await shot(page, 'phone_0');
    for (const l of ['1', '2v', '2h', '3', '3v', '4']) {
      await page.tap('.pm-mmore'); await page.waitForSelector('.pm-mgrid'); await page.waitForTimeout(350); const n = await page.evaluate(() => [...document.querySelectorAll('.pm-mgi')].findIndex(b => b.textContent.trim() === PRO.app.T('layout')));
      await page.locator('.pm-mgi').nth(n).tap(); await page.waitForSelector('.pm-lays'); await page.waitForTimeout(350); if (l === '3') await shot(page, 'phone_menu'); await page.tap('.pm-layb[data-l="' + l + '"]'); await page.waitForTimeout(400);
      await full(page); const pc = await (async () => { const g = await see(page); await page.tap('.pm-mmore'); await page.waitForSelector('.pm-mgrid'); await page.waitForTimeout(350); await page.locator('.pm-mgi').nth(n).tap(); await page.waitForSelector('.pm-lays'); await page.waitForTimeout(350);
        const r = await page.evaluate(l => { const b = document.querySelector('.pm-layb[data-l="' + l + '"]'), R = b.querySelector('i').getBoundingClientRect(); return [...b.querySelectorAll('s')].map(s => { const r = s.getBoundingClientRect(); return [(r.left - R.left + r.width / 2) / R.width, (r.top - R.top + r.height / 2) / R.height]; }); }, l); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
        const X = Math.max(...g.c.map(c => c.x + c.w)), y0 = Math.min(...g.c.map(c => c.y)), Y = Math.max(...g.c.map(c => c.y + c.h)); return Math.max(...g.c.map((c, i) => Math.max(Math.abs((c.x + c.w / 2) / X - r[i][0]), Math.abs((c.y - y0 + c.h / 2) / (Y - y0) - r[i][1])))); })();
      ok('phone ' + l + ': its picture in the menu shows the same places', pc < 0.1, pc.toFixed(2)); const s = await see(page), v = await page.evaluate(() => { const g = document.querySelector('#pm-grid').getBoundingClientRect(); return { x: g.left, w: g.width, b: g.bottom, sw: document.documentElement.scrollWidth, iw: innerWidth }; });
      ok('phone ' + l + ': every chart is on the screen, readable, with candles', s.n === N[l] && s.c.every(c => c.bars > 100 && c.w >= 150 && c.h >= 90 && c.x >= v.x - 1 && c.x + c.w <= v.x + v.w + 1 && c.y + c.h <= v.b + 1) && v.sw <= v.iw + 1, { c: s.c.map(c => [c.w | 0, c.h | 0].join('×')), v }); await shot(page, 'phone_' + l);
    }
    await ctx.close();
  });

  /* ---- sixteen charts on a weak computer: the processor four times slower */
  await part('big', async () => {
    const { page, ctx } = await open({}); page.setDefaultTimeout(60000); const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const busy = async n => { const b = await page.evaluate(() => new Promise(r => { let l = performance.now(), t0 = l, w = 0, k = 0; const f = () => { const n = performance.now(); w += Math.max(0, n - l - 20); l = n; k++; if (n - t0 > 4000) r({ busy: Math.round(w / (n - t0) * 100), k }); else setTimeout(f, 0); }; f(); })); console.log('  load', n, JSON.stringify(b)); return b.busy; };
    const t0 = Date.now(); await lay(page, '16'); const t1 = Date.now() - t0; ok('sixteen charts are there within 15 s', (await see(page)).c.every(c => c.bars > 100) && t1 < 15000, t1 + ' ms');
    let idle = 100; for (let k = 0; k < 6 && idle >= 35; k++) idle = await busy('sixteen charts at rest'); ok('at rest the page leaves the processor free', idle < 35, idle + ' %'); await shot(page, 'big_0');
    const lag = async () => { const s = await see(page); await page.evaluate(() => { window.__f = []; let l = performance.now(); const f = n => { if (!window.__f) return; __f.push(n - l); l = n; requestAnimationFrame(f); }; requestAnimationFrame(f); }); await drag(page, mid(s.c[5], 0.2), mid(s.c[5], 0.8), 40); return page.evaluate(() => { const f = __f.sort((a, b) => a - b); window.__f = null; return { n: f.length, mid: Math.round(f[f.length >> 1]), p90: Math.round(f[Math.floor(f.length * 0.9)]), max: Math.round(f[f.length - 1]) }; }); };
    await sync(page, {}); const a = await lag(); await sync(page, { cross: 1, time: 1, range: 1 }); const b = await lag();
    ok('a drag stays smooth enough with everything in step', b.mid <= 120 && b.p90 <= 400, { off: a, on: b }); const s = await see(page); const e = Math.max(...s.c.map(c => c.sec)) * 1.1;
    ok('… and all sixteen show the same dates', s.c.every(c => near(c.t0, s.c[5].t0, e) && near(c.t1, s.c[5].t1, e)), s.c.map(c => ((c.t1 - s.c[5].t1) / c.sec).toFixed(1)).join()); await shot(page, 'big'); await ctx.close();
  });

  ok('no script error on the page', !errors.length, [...new Set(errors)].slice(0, 4).join(' | '));
  await browser.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
