/* Author: Omid Dabbaghchi Mokri
   /market/ when its sources fail: no list row may stay without a price, no list and no chart may empty.
   Usage: node tests/pro_keep.js [outdir]     every outside host is played here, in its real answer format, and then cut,
   slowed down, emptied, broken off half way or made old. PW: the playwright module (as tests/pro_e2e.js). */
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const ROOT = path.resolve(__dirname, '..'), OUT = process.argv[2] || '/tmp/pro_keep';
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end('nf'); return; }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const LOGOS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/logos/index.json'), 'utf8')), MARKET = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/market.json'), 'utf8'));
const REAL = {}; MARKET.coins.forEach(c => { REAL[c.coin] = c.price; });
function h32(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const px = c => REAL[c] || 1 + h32(c) % 300;
const COINS = LOGOS.filter(c => /^[A-Z0-9]{1,12}$/.test(c)).slice(0, 520), DEAD = 'NEAR';                /* DEAD: a coin Binance has stopped trading, in the refusal test */
const IVS = { '1s': 1, '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
function bars(c, iv, n, end) { const s = IVS[iv] || 3600, last = Math.floor((end || Date.now() / 1000) / s) * s, o = []; for (let i = n - 1; i >= 0; i--) { const t = last - i * s, a = px(c) * (1 + 0.02 * Math.sin(t / 5e4)), b = px(c) * (1 + 0.02 * Math.sin((t + s) / 5e4)); o.push([t, a, Math.max(a, b) * 1.001, Math.min(a, b) * 0.999, b, 10]); } return o; }
const PAIR = /^(.+?)(USDT|BTC|ETH|BNB)$/;
/* what each host answers when all is well: [path pattern, answer] */
const HOSTS = {
  binance: [/data-api\.binance\.vision/, (u, M) => {
    const p = u.pathname.replace('/api/v3/', ''), q = u.searchParams;
    if (p === 'ping') return {};
    if (p === 'ticker/price') return COINS.map(c => ({ symbol: c + 'USDT', price: String(px(c)) })).concat(COINS.slice(1, 25).map(c => ({ symbol: c + 'BTC', price: '0.001' })), [{ symbol: 'BTCUSDT', price: '49000' }]);
    if (/^ticker\/(24hr|tradingDay)/.test(p)) { const S = JSON.parse(q.get('symbols') || '[]'); if (M.dead && S.includes(DEAD + 'USDT')) return 400; return S.map(s => { const m = PAIR.exec(s) || [], c = px(m[1]); return { symbol: s, openPrice: String(c * 0.98), highPrice: String(c * 1.01), lowPrice: String(c * 0.97), lastPrice: String(c), quoteVolume: '1000', openTime: Date.now() - Date.now() % 864e5 }; }); }
    if (p === 'klines') { const m = PAIR.exec(q.get('symbol')); return m ? bars(m[1], q.get('interval'), Math.min(1000, +(q.get('limit') || 500)), q.get('endTime') / 1000 || 0).map(b => [b[0] * 1000, ...b.slice(1).map(String), b[0] * 1000 + 1, '1', 1, '5', '1', '0']) : 400; }
    return 404;
  }],
  fapi: [/fapi\.binance\.com/, u => {
    const p = u.pathname.replace('/fapi/v1/', ''), one = c => ({ symbol: c + 'USDT', lastPrice: String(px(c)), openPrice: String(px(c) * 0.99), highPrice: String(px(c)), lowPrice: String(px(c) * 0.98), quoteVolume: '5', price: String(px(c)) });
    if (p === 'ping') return {};
    if (/^ticker/.test(p)) { const s = u.searchParams.get('symbol'); return s ? one(s.slice(0, -4)) : COINS.slice(0, 160).map(one); }
    if (p === 'klines') return bars(u.searchParams.get('symbol').slice(0, -4), u.searchParams.get('interval'), Math.min(500, +u.searchParams.get('limit') || 500)).map(b => [b[0] * 1000, ...b.slice(1).map(String), b[0] * 1000 + 1, '1', 1, '5', '1', '0']);
    return 404;
  }],
  okx: [/www\.okx\.com/, (u, M) => {
    const q = u.searchParams, one = id => { const [c, k, sw] = id.split('-'), f = M.other ? 9 : 1; return { instId: id, last: String(k === 'USDT' ? px(c) * f : 0.001), sodUtc0: String(k === 'USDT' ? px(c) * f * 0.97 : 0.00098), volCcy24h: '7', ts: String(Date.now()) }; };
    if (/time$/.test(u.pathname)) return { code: '0', data: [{ ts: String(Date.now()) }] };
    if (/tickers$/.test(u.pathname)) return { code: '0', data: q.get('instType') === 'SWAP' ? COINS.map(c => one(c + '-USDT-SWAP')) : COINS.map(c => one(c + '-USDT')).concat(COINS.slice(1, 25).map(c => one(c + '-BTC'))) };
    if (/ticker$/.test(u.pathname)) return { code: '0', data: [one(q.get('instId'))] };
    if (/candles$/.test(u.pathname)) return { code: '0', data: bars(q.get('instId').split('-')[0], q.get('bar').toLowerCase().replace('utc', ''), 300, q.get('after') / 1000 - 1 || 0).reverse().map(b => [String(b[0] * 1000), ...b.slice(1).map(String), '1', '1', '1']) };
    return 404;
  }],
  bybit: [/api\.bybit\.com/, u => {
    const s = u.searchParams.get('symbol') || '', c = /^([A-Z0-9]+?)USD/.exec(s);
    if (/time$/.test(u.pathname)) return { retCode: 0 };
    if (/tickers$/.test(u.pathname)) return { retCode: 0, result: { list: (c ? [c[1]] : COINS).map(x => ({ symbol: s || x + 'USDT', lastPrice: String(px(x)), prevPrice24h: String(px(x)), highPrice24h: String(px(x)), lowPrice24h: String(px(x)), turnover24h: '1' })) } };
    return { retCode: 0, result: { list: [] } };
  }],
  bitstamp: [/www\.bitstamp\.net/, u => {
    if (/trading-pairs/.test(u.pathname)) return COINS.slice(0, 60).map(c => ({ url_symbol: c.toLowerCase() + 'usd', trading: 'Enabled' }));
    const m = /ohlc\/([a-z0-9]+)usd/.exec(u.pathname); return m ? { data: { ohlc: bars(m[1].toUpperCase(), '1d', Math.min(300, +u.searchParams.get('limit') || 1)).map(b => ({ timestamp: String(b[0]), open: String(b[1]), high: String(b[2]), low: String(b[3]), close: String(b[4]), volume: '1' })) } } : 404;
  }],
  tgju: [/tgju\.org/, u => {
    if (/ajax\.json/.test(u.pathname)) { const cur = {}; TG.forEach((g, i) => { cur[g] = { p: (1000000 + i * 1000).toLocaleString('en-US'), h: '1,100,000', l: '900,000', d: '1', dp: 0.5, dt: 'high', ts: new Date(Date.now() + 12600e3 - 9 * 36e5).toISOString().slice(0, 19).replace('T', ' ') }; }); return { current: cur }; }
    if (/history/.test(u.pathname)) { const b = bars('BTC', '1d', 200); return { s: 'ok', t: b.map(x => x[0]), o: b.map(x => 1e6), h: b.map(x => 1.1e6), l: b.map(x => 9e5), c: b.map((x, i) => 1e6 + i), v: b.map(x => 0) }; }
    return { data: [['1,000,000', '12:00:00', '1', '0.1%']] };
  }],
  /* the open bank (data.entekhab.net/bank): 1,500 hours of a few coins, a thousand FLOKI as one unit, WIF50 at a false price */
  bank: [/data\.entekhab\.net/, (u, M) => {
    const now = Math.floor(Date.now() / 36e5) * 3600 - 7200, S = { '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 }, C = ['JUP', '1000FLOKI', 'INJ', 'BTC', 'KAS'].filter(c => c !== M.nobank);
    const rows = (c, tf) => { const k = c.startsWith('1000') ? 1000 : c === 'INJ' ? 50 : 1, n = tf === '1h' ? 1500 : 60; return bars(c.replace(/^1000/, ''), tf, n, now).map(b => [b[0], b[1] * k, b[2] * k, b[3] * k, b[4] * k, 10, 4]); };
    if (/bank\/index\.json$/.test(u.pathname)) { const s = {}; C.forEach(c => { s[c] = {}; Object.keys(S).forEach(tf => { const r = rows(c, tf); s[c][tf] = [r[0][0], r[r.length - 1][0], r.length]; }); }); return { t: new Date().toISOString(), s }; }
    const m = /bank\/([A-Z0-9]+)\/(\w+)\/([\d-]+)\.json$/.exec(u.pathname); if (!m || !C.includes(m[1])) return 404;
    return rows(m[1], m[2]).filter(b => new Date(b[0] * 1000).toISOString().startsWith(m[3]));
  }],
  server: [/sslip\.io/, (u, M) => /\/v1\/spot$/.test(u.pathname) ? { q: { XAUUSD: { p: M.oldspot ? 1 : LAST.FX_XAUUSD[1] * 1.001, t: M.oldspot ? 1700000000 : Math.floor(Date.now() / 1000) }, XAGUSD: { p: LAST.FX_XAGUSD[1], t: Math.floor(Date.now() / 1000) } } } : /candles/.test(u.pathname) && /_F1$/.test(u.searchParams.get('s')) ? { k: bars('BTC', u.searchParams.get('tf'), 300).map(b => [b[0] * 1000, ...b.slice(1)]) } : 404]
};
const LAST = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/last.json'), 'utf8')).p;
const TG = [...fs.readFileSync(path.join(ROOT, 'assets/pro/markets.js'), 'utf8').matchAll(/\['[A-Z0-9]+', '([a-z0-9_-]+)', '/g)].map(m => m[1]);

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'] });
  let bad = 0; const errors = [];
  const ok = (n, c, x) => { console.log(c ? 'PASS' : 'FAIL', n, x === undefined ? '' : '— ' + String(x).slice(0, 420)); if (!c) bad++; };
  /* M: which hosts are ill, and how: cut, hang, slow (ms), empty, half */
  async function open(M, opt = {}) {
    const ctx = opt.ctx || await browser.newContext({ viewport: { width: opt.w || 1366, height: opt.h || 768 }, locale: 'en-US', timezoneId: 'UTC', serviceWorkers: 'block' });
    const page = await ctx.newPage(); page.M = M;
    page.on('pageerror', e => errors.push(e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
    await page.routeWebSocket(/binance|okx|bitstamp|bybit/, ws => { if (page.M.binance) ws.close(); });
    await page.route(u => u.hostname !== '127.0.0.1', async r => {
      const u = new URL(r.request().url()), k = Object.keys(HOSTS).find(k => HOSTS[k][0].test(u.hostname)), M = page.M, ill = k ? M[k] || M.all : 'cut';
      const H = { 'access-control-allow-origin': '*' }; (page.asked = page.asked || {})[k] = ((page.asked || {})[k] || 0) + 1;
      try {
        if (ill === 'cut') return await r.abort();
        if (ill === 'hang') return;
        if (typeof ill === 'number') await new Promise(f => setTimeout(f, ill));
        const a = HOSTS[k][1](u, M); if (typeof a === 'number') return await r.fulfill({ status: a, headers: H, body: '{}' });
        let b = JSON.stringify(a); const ping = /ping|time$/i.test(u.pathname);
        if (!ping && ill === 'empty') b = Array.isArray(a) ? '[]' : '{}'; if (!ping && ill === 'half') b = b.slice(0, b.length >> 1);
        await r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: b });
      } catch (e) { }
    });
    if (M.site) await page.route(new RegExp('/data/(' + M.site.files + ')'), async r => { if (page.M.site.how === 'cut') return r.abort(); if (page.M.site.how === '404') return r.fulfill({ status: 404, body: 'x' }); const f = fs.readFileSync(path.join(ROOT, new URL(r.request().url()).pathname), 'utf8'); r.fulfill({ status: 200, contentType: 'application/json', body: page.M.site.how === 'half' ? f.slice(0, f.length >> 1) : page.M.site.how === 'empty' ? '[]' : f }); });
    await page.goto(base + '/market/?lang=' + (opt.lang || 'fa') + (opt.w < 600 ? '' : '&mshell=0'), { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells().length, null, { timeout: 30000 });
    return { page, ctx };
  }
  /* every tab and sub-tab of the symbol search, scrolled to its end: rows, and rows whose price cell has no number */
  async function tabs(page, name, wait = 700, only) {
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.querySelector('.pm-lsym').click()); await page.waitForSelector('.pm-ss'); await page.waitForTimeout(1500);
    const out = [], n = await page.evaluate(() => document.querySelectorAll('.pm-sstab').length);
    for (let i = 0; i < n; i++) {
      if (!await page.evaluate(({ i, only }) => { const b = document.querySelectorAll('.pm-sstab')[i]; if (b.style.display === 'none' || (only && !only.includes(b.dataset.t))) return false; b.click(); return true; }, { i, only })) continue;
      const m = await page.evaluate(() => { const s = document.querySelector('.pm-sssub'); return s.hidden ? 0 : s.children.length; });
      for (let j = 0; j < Math.max(1, m); j++) {
        if (m) await page.evaluate(j => document.querySelector('.pm-sssub').children[j].click(), j);
        await page.waitForTimeout(wait);
        for (let k = 0; k < 40; k++) {
          const end = await page.evaluate(() => { const l = document.querySelector('.pm-ssi'); if (!l) return true; let e = l.parentElement; while (e && !(e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; if (!e) return true; const a = e.scrollTop; e.scrollTop += e.clientHeight * 1.2; return e.scrollTop === a; });
          await page.waitForTimeout(end ? wait : 260); if (end) break;
        }
        for (let k = 0; k < 16 && await page.evaluate(() => [...document.querySelectorAll('.pm-ssi .pm-ssp')].some(b => !/[\d۰-۹]/.test(b.textContent))); k++) await page.waitForTimeout(500);      /* what is still on its way */
        out.push(await page.evaluate(() => {
          const t = document.querySelector('.pm-sstab.on').textContent, s = document.querySelector('.pm-sschip.on'), r = [...document.querySelectorAll('.pm-ssi')];
          return { t: t + (s && !document.querySelector('.pm-sssub').hidden ? ' › ' + s.textContent : ''), n: r.length, none: r.filter(b => !/\d|[۰-۹]/.test((b.querySelector('.pm-ssp .pm-num') || {}).textContent || '')).map(b => b.dataset.s), old: r.filter(b => b.querySelector('.pm-ssp small')).length, was: (r.map(b => b.querySelector('.pm-ssp small')).find(Boolean) || {}).textContent };
        }));
      }
    }
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    return out;
  }
  const say = o => o.map(x => x.t + ' ' + x.n + (x.none.length ? ' EMPTY ' + x.none.length + ' (' + x.none.slice(0, 6).join(' ') + ')' : '') + (x.old ? ' old ' + x.old : '')).join(' | ');
  const none = o => o.reduce((a, x) => a + x.none.length, 0), rows = o => o.reduce((a, x) => a + x.n, 0);
  const ONLY = process.env.ONLY || '', run = n => !ONLY || ONLY.split(',').includes(n);

  let kept = null;
  if (run('ok')) {
    const { page, ctx } = await open({}); const o = await tabs(page, '01_all_well');
    ok('all sources well: every row of every tab has a price', none(o) === 0 && rows(o) > 1000, say(o));
    const g = await page.evaluate(() => { const t = PRO.tickers.d.FX_XAUUSD, u = PRO.tickers.d.FX_USDCNY, e = PRO.tickers.d.FX_EURUSD; return { g: t && t.c, live: t && Date.now() - t.t < 60000, cny: u && u.c, eur: e && [e.c, e.o, PRO.pxAge(e)], asks: performance.getEntriesByType('resource').filter(r => /symbols=.*XAU/.test(r.name)).length }; });
    ok('gold is live from the server, the euro is the store’s last close with its age, Binance is never asked for XAU', Math.abs(g.g / LAST.FX_XAUUSD[1] - 1.001) < 1e-6 && g.live && g.cny === LAST.FX_USDCNY[1] && g.eur[0] === LAST.FX_EURUSD[1] && g.eur[1] === LAST.FX_EURUSD[2] && (g.eur[2] || Date.now() / 1000 - LAST.FX_EURUSD[0] < 900) && !g.asks, JSON.stringify(g));
    await page.evaluate(() => PRO._keep.save());
    /* the same visitor again, with everything outside and the site's own files cut */
    await page.close();
    const b = await open({ all: 'cut', site: { files: 'last|market|mm|fx/latest|markets/index', how: 'cut' } }, { ctx }), p2 = b.page;
    const o2 = await tabs(p2, '02_all_cut_second_visit', 600);
    ok('everything cut, second visit: every row that was seen keeps its last price', none(o2) === 0 && rows(o2) > 900, say(o2));
    await p2.evaluate(() => { for (const k in PRO.tickers.d) PRO.tickers.d[k].t -= 36e5 * 5; for (const k in PRO._keep.K) PRO._keep.K[k][5] -= 18000; document.querySelectorAll('.pm-sstab')[1].click(); }); await p2.waitForTimeout(500);
    const ag = await p2.evaluate(() => [...document.querySelectorAll('.pm-ssp small')].slice(0, 3).map(x => x.textContent + ' / ' + x.title));
    ok('an old price says how old it is', ag.length === 3 && /ساعت|دقیقه/.test(ag[0]), ag.join(' | '));
    kept = ctx; await p2.close();
  }
  for (const how of ['cut', 'empty', 'half']) if (run(how)) {
    const { page, ctx } = await open({ binance: how, fapi: how }); const o = await tabs(page, '03_binance_' + how, 1600, ['crypto', 'fut', 'watch']);
    const s = await page.evaluate(() => { const c = {}; Object.values(PRO.tickers.d).forEach(t => { c[t.src] = (c[t.src] || 0) + 1; }); return c; });
    ok('Binance ' + how + ', first visit: every row has a price (OKX, Bybit)', none(o) === 0, say(o) + ' ' + JSON.stringify(s)); await ctx.close();
  }
  if (run('slow')) {
    const { page, ctx } = await open({ all: 6000 }); await page.waitForTimeout(9000); const o = await tabs(page, '04_slow', 7000, ['fut', 'fxc', 'watch']);
    ok('every source answers after 6 seconds: every row fills', none(o) === 0, say(o)); await ctx.close();
  }
  if (run('dead')) {
    const { page, ctx } = await open({ dead: 1 }); await page.waitForTimeout(3500);
    const s = await page.evaluate(d => { PRO.want('t', ['BTC', 'ETH', 'SOL', d, 'BNB', 'XRP']); return new Promise(r => setTimeout(() => r(['BTC', 'ETH', 'SOL', d, 'BNB', 'XRP'].map(x => x + ':' + (PRO.tickers.d[x] || {}).src + (PRO.tickers.d[x] && PRO.tickers.d[x].kept ? ' kept' : ''))), 6000)); }, DEAD);
    ok('one coin Binance refuses does not take the others with it', s.filter(x => /binance/.test(x)).length === 5 && !/undefined/.test(s.join()), s.join(' ')); await ctx.close();
  }
  if (run('wrong')) {
    const { page, ctx } = await open({ binance: 'cut', other: 1, bybit: 'cut' }); await page.waitForTimeout(3500);
    const s = await page.evaluate(() => { PRO.want('t', ['BTC', 'ETH']); return new Promise(r => setTimeout(() => r([PRO.tickers.d.BTC, PRO.tickers.d.ETH].map(x => x && [x.c, x.src, x.kept])), 6000)); });
    ok('a price nine times the last one known is another coin: left out, the site’s last one stays', s[0] && s[0][0] === REAL.BTC && s[0][2] === true, JSON.stringify(s)); await ctx.close();
  }
  if (run('bybit')) {
    const { page: q, ctx: c2 } = await open({}); await q.waitForTimeout(1500);
    const r = await q.evaluate(() => { const T = PRO.tickers.d, n = Date.now(), put = (c, t, kept) => { PRO._tkPut('IR_TESTX', { c, o: c, h: c, l: c, q: 0, src: 'tgju', t, kept }); return T.IR_TESTX && T.IR_TESTX.c; };
      return [put(253, n - 36e5, 1), put(251, n - 1728e5), put(254, n - 6e5), put(250, n - 864e5, 1), put(255, n)]; });
    ok('an older price never takes a newer one’s place, read or kept', r.join() === '253,253,254,254,255', r.join()); await c2.close();
    const { page, ctx } = await open({ bybit: 'cut' }); await page.waitForTimeout(2500); await page.evaluate(() => { PRO.want('t', ['BTC_F1', 'ETH_F1']); PRO.app.applySym('BTC_F1'); }); await page.waitForTimeout(6000);
    const s = await page.evaluate(() => { const c = PRO.app.cells()[0], F = c.feed.feed || c.feed; return [PRO.tickers.d.BTC_F1, PRO.tickers.d.ETH_F1].map(x => x && x.c > 0).concat(c.cfg.sym, F.state, c.bars.length); });
    ok('Bybit cut: the futures keep a price and a chart, from the site’s server', s[0] && s[1] && s[2] === 'BTC_F1' && s[3] === 'snap' && s[4] > 100, JSON.stringify(s)); await ctx.close();
  }
  if (run('old')) {
    const { page, ctx } = await open({ oldspot: 1 }); await page.evaluate(() => PRO.want('t', ['FX_XAUUSD'])); await page.waitForTimeout(4000);
    const s = await page.evaluate(() => PRO.tickers.d.FX_XAUUSD.c);
    ok('an old answer never takes the place of a newer price', s === LAST.FX_XAUUSD[1], s); await ctx.close();
  }
  if (run('alert')) {
    const { page, ctx } = await open({});
    const n = await page.evaluate(() => { const D = PRO.tickers.d, L = () => JSON.parse(localStorage.getItem('ek_pro_alert_log') || '[]').length; PRO._alerts().push({ id: 'x1', sym: 'ZZZ', k: 'price', c: 'cross', v: 100, mode: 'once', on: true }); PRO._tkPut('ZZZ', { c: 90, o: 90, h: 90, l: 90, src: 'x', kept: 1, t: Date.now() - 1e6 }); PRO._tkPut('ZZZ', { c: 110, o: 90, h: 90, l: 90, src: 'x', kept: 1, t: Date.now() - 5e5 }); const a = L(); PRO._tkPut('ZZZ', { c: 90, o: 90, h: 90, l: 90, src: 'x' }); PRO._tkPut('ZZZ', { c: 110, o: 90, h: 90, l: 90, src: 'x' }); return [a, L()]; });
    ok('a kept price never sets off an alert; a live one does', n[0] === 0 && n[1] === 1, n.join()); await ctx.close();
  }
  /* the charts: the candles of a chart that was open once are there again when nothing answers, and an error never clears one */
  if (run('chart')) {
    const syms = ['BTC', 'BTC_PERP', 'FX_XAUUSD', 'IR_USD', 'GM_SPX', 'BTC_BS'], see = p => p.evaluate(() => { const c = PRO.app.cells()[0], F = c.feed && (c.feed.feed || c.feed); return { sym: c.cfg.sym, n: c.bars.length, st: F && F.state, last: c.bars.length ? c.bars[c.bars.length - 1].t : 0 }; });
    const a = await open({}), first = {};
    for (const s of syms) { await a.page.evaluate(s => PRO.app.applySym(s), s); await a.page.waitForTimeout(6500); first[s] = await see(a.page); }
    ok('charts open from their own sources', syms.every(s => first[s].n > 20), JSON.stringify(first));
    a.page.M = { all: 'cut' }; const n0 = (await see(a.page)).n; await a.page.evaluate(() => { const c = PRO.app.cells()[0], F = c.feed.feed || c.feed; F.start(); }); await a.page.waitForTimeout(5000); const m = await see(a.page);
    ok('sources cut while a chart is open: its candles stay', m.n >= n0 - 1 && m.st !== 'error', JSON.stringify(m)); await a.page.close();
    for (const how of ['cut', 'hang', 'half']) {
      const b = await open({ all: how, site: { files: 'ohlc|fxo|markets|candles|iran_daily|funds', how: 'cut' } }, { ctx: a.ctx }), got = {};
      for (const s of syms) { await b.page.evaluate(s => PRO.app.applySym(s), s); await b.page.waitForTimeout(how === 'cut' ? 5000 : 7000); got[s] = await see(b.page); }
      ok('everything ' + how + ', second visit: every chart shows its last candles', syms.every(s => got[s].sym === s && got[s].n > 20 && got[s].st !== 'error'), JSON.stringify(got));
      if (how === 'cut') await b.page.screenshot({ path: path.join(OUT, '11_chart_cut.png') }); await b.page.close();
    }
    await a.ctx.close();
  }
  /* the site's own lists broken after a first good visit, and on a first visit */
  if (run('bank')) {
    const see = p => p.evaluate(() => { const c = PRO.app.cells()[0], F = c.feed && (c.feed.feed || c.feed); return { sym: c.cfg.sym, tf: c.cfg.tf, n: c.bars.length, st: F && F.state, src: F && F.src, late: F && F.at ? Math.round((Date.now() - F.at) / 36e5) : null, c: c.bars.length ? c.bars[c.bars.length - 1].c : 0, lab: (document.querySelector('.pm-src') || {}).textContent, age: (e => e && e.offsetWidth ? e.textContent : '')(document.querySelector('.pm-late')), cd: c._cd ? c._cd.txt : '', over: document.documentElement.scrollWidth - innerWidth, msg: ((document.querySelector('.pm-msg') || {}).textContent || '').slice(0, 90) }; });
    const show = async (p, sym, tf, ms = 6500) => { await p.evaluate(([s, t]) => { const c = PRO.app.cells()[0]; if (c.cfg.tf !== t) c.setTF(t); PRO.app.applySym(s); }, [sym, tf]); await p.waitForTimeout(ms); return see(p); };
    const { page, ctx } = await open({ binance: 'cut', fapi: 'cut', okx: 'cut', bybit: 'cut', server: 'cut' });
    let r = await show(page, 'JUP', '1h', 9000);
    ok('no exchange answers, first visit: the coin’s chart comes from the open bank, under its own name and with its time', r.sym === 'JUP' && r.n >= 900 && r.src === 'hyper' && r.st === 'snap' && /Hyperliquid/.test(r.lab) && r.late >= 1 && r.late < 4, JSON.stringify(r));
    ok('how old it is stands beside the source, and no countdown runs', /\d|[۰-۹]/.test(r.age) && !r.cd, JSON.stringify([r.lab, r.age, r.cd]));
    await page.screenshot({ path: path.join(OUT, '12_bank.png') });
    const more = await page.evaluate(() => { const F = PRO.app.cells()[0].feed, f = F.feed || F, n = f.bars.length; return f.more().then(() => [n, f.bars.length]); });
    (await page.evaluate(() => (window.__rl||[]).filter(x=>x[1]==='JUP').slice(0,14))).forEach(x=>console.log('RL', JSON.stringify(x)));
    ok('its older candles come too', more[1] > more[0], more.join(' → '));
    r = await show(page, 'FLOKI', '4h'); ok('a coin kept a thousand at a time is shown in its own price', r.src === 'hyper' && Math.abs(r.c / px('FLOKI') - 1) < 0.1, JSON.stringify(r));
    r = await show(page, '1000FLOKI_PERP', '1h'); ok('the perpetual too', r.src === 'hyper' && r.n > 500 && Math.abs(r.c / px('FLOKI') / 1000 - 1) < 0.1 && /Hyperliquid/.test(r.lab), JSON.stringify(r));
    r = await show(page, 'INJ', '1h'); ok('a price far from the coin’s last known one is another coin: not shown', r.src !== 'hyper', JSON.stringify(r));
    r = await show(page, 'BTC', '1h'); ok('Binance’s stored candles are never continued with the bank’s', r.src !== 'hyper' && r.n > 500, JSON.stringify(r)); await ctx.close();
    const b = await open({}), q = b.page; await show(q, 'KAS', '15m', 4000); await q.evaluate(() => PRO.app.cells()[0].setEx('hyper')); await q.waitForTimeout(5000);
    r = await see(q); ok('picked in the exchange list on 15 minutes: the chart goes to 1 hour and shows it', r.tf === '1h' && r.src === 'hyper' && r.n >= 900, JSON.stringify(r));
    r = await show(q, 'KAS', '15m', 4000); ok('shorter than an hour says what there is', r.n === 0 || /Hyperliquid/.test(r.msg), JSON.stringify(r));
    r = await show(q, 'NEAR', '1h', 4000); ok('a coin the bank does not have says so', /Hyperliquid/.test(r.msg), JSON.stringify(r));
    await q.evaluate(() => { PRO.app.cells()[0].setEx('binance'); }); await q.waitForTimeout(4000); r = await see(q); ok('back to Binance', (r.src === 'binance' || r.src === 'store') && !r.age, JSON.stringify(r));
    await q.evaluate(() => document.querySelector('#pm-ex').click()); await q.waitForTimeout(600); await q.screenshot({ path: path.join(OUT, '13_ex_menu.png') }); await b.ctx.close();
  }
  if (run('bank')) {
    const { page, ctx } = await open({ binance: 'cut', fapi: 'cut', okx: 'cut', bybit: 'cut', server: 'cut' }, { w: 390, h: 800 });
    await page.evaluate(() => PRO.app.applySym('JUP')); await page.waitForTimeout(9000);
    const r = await page.evaluate(() => { const a = document.querySelector('.pm-late'), s = document.querySelector('.pm-src'), q = a && a.getBoundingClientRect(); return { src: s && s.offsetWidth ? s.textContent : '', age: a && a.offsetWidth ? a.textContent : '', in: !!q && q.left >= 0 && q.right <= innerWidth, over: document.documentElement.scrollWidth - innerWidth }; });
    await page.screenshot({ path: path.join(OUT, '14_bank_phone.png') });
    ok('narrow screen: the source and the age are in view', /Hyperliquid/.test(r.src) && /\d|[۰-۹]/.test(r.age) && r.in && r.over <= 0, JSON.stringify(r)); await ctx.close();
  }
  if (run('files')) for (const how of ['cut', '404', 'half', 'empty']) {
    const files = 'logos/index|market.json|mm.json|last.json|markets/index|fx/latest|ohlc/index|fxo/index';
    const a = await open({}); await a.page.waitForTimeout(5000); await a.page.evaluate(() => PRO.markets()); await a.page.close();
    const b = await open({ binance: 'cut', fapi: 'cut', site: { files, how } }, { ctx: a.ctx }); await b.page.waitForTimeout(6000);
    const n = await b.page.evaluate(() => PRO.markets().then(m => ({ usdt: m.usdt.length, perp: (m.perp || m.fut || []).length, fx2: m.fx2.length, gm: m.gm.length, logos: PRO._logoSet.size })));
    await b.page.evaluate(() => PRO.want('t', ['BTC', 'FX_EURUSD', 'GM_SPX'])); await b.page.waitForTimeout(4000);
    const p = await b.page.evaluate(() => ['BTC', 'FX_EURUSD', 'GM_SPX'].map(s => (PRO.tickers.d[s] || {}).c));
    ok('the site’s own files ' + how + ': lists and prices stay whole', n.usdt > 400 && n.perp > 50 && n.logos > 400 && p.every(x => x > 0), JSON.stringify([n, p])); await a.ctx.close();
  }
  if (run('phone')) {
    const { page, ctx } = await open({ fapi: 'cut' }, { w: 390, h: 800 }); await page.waitForTimeout(2500);
    await page.evaluate(() => { const b = document.querySelector('.pm-lsym'); if (b) b.click(); }); await page.waitForTimeout(1500);
    await page.evaluate(() => { const t = [...document.querySelectorAll('.pm-sstab')].find(b => b.dataset.t === 'fxc'); if (t) t.click(); }); await page.waitForTimeout(2500);
    const w = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, rows: document.querySelectorAll('.pm-ssi').length, cut: [...document.querySelectorAll('.pm-ssi')].filter(r => r.scrollWidth > r.clientWidth + 1).length }));
    await page.screenshot({ path: path.join(OUT, '09_phone_forex.png') });
    ok('phone: the forex tab fits, nothing runs over', w.rows > 20 && w.over <= 0 && !w.cut, JSON.stringify(w)); await ctx.close();
  }
  if (run('lists')) {
    const { page, ctx } = await open({}); await page.waitForTimeout(2000);
    for (const l of ['forex', 'gm', 'dom', 'bs', 'fut', 'all']) {
      await page.evaluate(l => { const w = PRO.store.get('ek_pro_watch', {}); w.cur = l; w.lists = w.lists || []; PRO.store.set('ek_pro_watch', w); }, l); await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForTimeout(6000);
      if (!await page.$('.pm-wl')) { await page.evaluate(() => { const b = document.querySelector('.pm-stab[data-p="watch"]'); if (b) b.click(); }); await page.waitForTimeout(3500); }
      const r = await page.evaluate(() => { const box = document.querySelector('.pm-wl'), b = box.getBoundingClientRect(), a = [...document.querySelectorAll('.pm-wr')].filter(x => { const q = x.getBoundingClientRect(); return q.height && q.top < Math.min(innerHeight, b.bottom || 1e9) && q.bottom > b.top; }); return { n: a.length, none: a.filter(x => !/\d/.test(x.querySelector('.pm-wc').textContent)).map(x => x.dataset.s), old: a.filter(x => x.querySelector('.pm-old')).length }; });
      ok('watchlist «' + l + '»: every row in view has a price', r.n > 3 && !r.none.length, JSON.stringify(r)); if (l === 'forex') await page.screenshot({ path: path.join(OUT, '10_watch_forex.png') });
    }
    await ctx.close();
  }
  ok('no error in the page', !errors.length, [...new Set(errors)].slice(0, 4).join('\n'));
  await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
