/* Author: Omid Dabbaghchi Mokri
   Shared ground of the checks of /market/'s Tools menu (tests/pro_tools.js and tests/tools_*.js): serves this repo on a free
   port, opens /market/ in headless Chrome and answers every outside host here, in its real answer format, from ONE
   deterministic market: px(coin, second). The same function gives the 1-minute, the hourly and the daily candle, so a figure
   a tool shows can be recomputed in the test. Nothing outside 127.0.0.1 is ever asked.

     const L = require('./tools_lib');
     const S = await L.start();                                  // server + browser
     const { page, ctx } = await S.open({ lang: 'fa', w: 1366, h: 768, hosts: { fapi: 'cut' }, ls: { ek_pro_pf: '…' } });
     L.ok('name', condition, extra);  await S.done();             // done() prints the sum and sets the exit code
   Environment: PW = the playwright (or playwright-core) module, CHROME = the browser's path.
   hosts: per host 'cut' (network error) | 'hang' | 451 (any status) | ms number under 100000 as {delay: ms} | function (url, req) → object.
   Page errors and console errors count as failures. */
const path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.resolve(__dirname, '..');
const PW = process.env.PW || ['/tmp/pw/node_modules/playwright', '/tmp/pw/node_modules/playwright-core'].find(p => fs.existsSync(p)) || 'playwright';
const CHROME = process.env.CHROME || ['/tmp/chromium', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

/* ---------------------------------------------------------------- the market */
const IV = { '1s': 1, '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '6h': 21600, '8h': 28800, '12h': 43200, '1d': 86400, '3d': 259200, '1w': 604800 };
function h32(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const BASE = { BTC: 49000, ETH: 1580, SOL: 60, BNB: 520, XRP: 1.1, DOGE: 0.09, ADA: 0.31, PEPE: 0.0000041, PAXG: 4300, XAU: 4300 };
const LIST0 = Date.UTC(2018, 0, 1) / 1000;                                   /* the first day of every coin's history */
function base(c) { return BASE[c] || 1 + h32(c) % 300; }
function px(c, t) {
  const k = (h32(c) % 1000) / 1000 * 6.283, d = t / 86400;
  return base(c) * Math.exp(0.45 * Math.sin(d / 400 + k) + 0.16 * Math.sin(d / 47 + 2 * k) + 0.07 * Math.sin(d / 11 + 3 * k) + 0.025 * Math.sin(d / 2.3 + k) + 0.012 * Math.sin(d * 3.1 + k) + 0.004 * Math.sin(d * 41 + k) + 0.0012 * Math.sin(d * 900 + k) + 0.0004 * Math.sin(d * 15000 + k));
}
function bar(c, t, s) {
  const o = px(c, t), cl = px(c, t + s), n = 12; let hi = Math.max(o, cl), lo = Math.min(o, cl);
  for (let i = 1; i < n; i++) { const v = px(c, t + s * i / n); if (v > hi) hi = v; if (v < lo) lo = v; }
  return { t, o, h: hi * 1.0004, l: lo * 0.9996, c: cl, v: (10 + h32(c + ':' + t) % 1000 / 10) * Math.sqrt(s / 3600) * 50000 / base(c) };
}
/* the candles of a coin between two seconds, the one still open closing at the price of now */
function bars(c, s, from, to, limit) {
  const now = Date.now() / 1000, out = []; let t0 = Math.max(Math.ceil(LIST0 / s) * s, Math.ceil(from / s) * s); const last = Math.floor(Math.min(to, now) / s) * s;
  if (limit && (last - t0) / s + 1 > limit) t0 = last - (limit - 1) * s;
  for (let t = t0; t <= last; t += s) { const b = bar(c, t, s); if (t + s > now) { b.c = px(c, Math.floor(now)); b.h = Math.max(b.o, b.c) * 1.0004; b.l = Math.min(b.o, b.c) * 0.9996; } out.push(b); }
  return out;
}
const kl = (b, s) => [b.t * 1000, b.o.toFixed(8), b.h.toFixed(8), b.l.toFixed(8), b.c.toFixed(8), b.v.toFixed(5), (b.t + s) * 1000 - 1, (b.v * b.o).toFixed(4), 100, (b.v / 2).toFixed(5), (b.v * b.o / 2).toFixed(4), '0'];
function day(c) { const now = Math.floor(Date.now() / 1000), B = bars(c, 3600, now - 86400, now), o = px(c, now - 86400), cl = px(c, now); return { o, c: cl, h: Math.max(...B.map(b => b.h)), l: Math.min(...B.map(b => b.l)), v: B.reduce((a, b) => a + b.v, 0) }; }
function klines(u) {
  const q = u.searchParams, c = String(q.get('symbol') || '').replace(/(USDT|USDC|USD)$/, ''), s = IV[q.get('interval')], lim = Math.min(1500, +(q.get('limit') || 500)), now = Date.now() / 1000;
  if (!s || !c) return 400;
  if (q.get('startTime')) { const st = +q.get('startTime') / 1000, en = q.get('endTime') ? +q.get('endTime') / 1000 : now; return bars(c, s, st, Math.min(en, st + lim * s)).slice(0, lim).map(b => kl(b, s)); }
  const en = q.get('endTime') ? +q.get('endTime') / 1000 : now; return bars(c, s, 0, en, lim).map(b => kl(b, s));
}
const COINS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/logos/index.json'), 'utf8')).filter(c => /^[A-Z0-9]{1,12}$/.test(c));
const PERPS = COINS.slice(0, 160).concat(['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE']).filter((c, i, a) => a.indexOf(c) === i);

/* ---------------------------------------------------------------- the hosts: name → [host pattern, answer(url, request) → object | status] */
const HOSTS = {
  binance: [/data-api\.binance\.vision|^api\d?\.binance\.com/, u => {
    const p = u.pathname.replace('/api/v3/', '');
    if (p === 'ping') return {}; if (p === 'time') return { serverTime: Date.now() };
    if (p === 'klines') return klines(u);
    if (p === 'ticker/price') return COINS.concat(['PAXG']).map(c => ({ symbol: c + 'USDT', price: px(c, Date.now() / 1000).toFixed(8) }));
    if (/^ticker\/(24hr|tradingDay)/.test(p)) { const one = s => { const c = s.replace(/USDT$/, ''), x = day(c); return { symbol: s, openPrice: x.o.toFixed(8), highPrice: x.h.toFixed(8), lowPrice: x.l.toFixed(8), lastPrice: x.c.toFixed(8), volume: x.v.toFixed(4), quoteVolume: (x.v * x.c).toFixed(4), priceChangePercent: ((x.c / x.o - 1) * 100).toFixed(3) }; }; return u.searchParams.get('symbol') ? one(u.searchParams.get('symbol')) : JSON.parse(u.searchParams.get('symbols') || '[]').map(one); }
    return 404;
  }],
  fapi: [/fapi\.binance\.com/, u => {
    const p = u.pathname, q = u.searchParams, s = q.get('symbol') || '', c = s.replace(/USDT$/, ''), now = Math.floor(Date.now() / 1000), one = x => { const y = day(x); return { symbol: x + 'USDT', lastPrice: y.c.toFixed(6), openPrice: y.o.toFixed(6), highPrice: y.h.toFixed(6), lowPrice: y.l.toFixed(6), quoteVolume: (y.v * y.c * 3).toFixed(2), price: y.c.toFixed(6) }; };
    if (/ping|time$/.test(p)) return { serverTime: Date.now() };
    if (/v1\/klines$/.test(p)) return klines(u);
    if (/v1\/ticker/.test(p)) return s ? one(c) : PERPS.map(one);
    if (s && !PERPS.includes(c)) return 400;
    if (/premiumIndex$/.test(p)) { const f = x => ({ symbol: x + 'USDT', markPrice: (px(x, now) * 1.0002).toFixed(6), indexPrice: px(x, now).toFixed(6), lastFundingRate: funding(x, now).toFixed(8), nextFundingTime: (Math.floor(now / 28800) + 1) * 28800000, time: now * 1000 }); return s ? f(c) : PERPS.map(f); }
    if (/v1\/openInterest$/.test(p)) return { symbol: s, openInterest: oi(c, now).toFixed(3), time: now * 1000 };
    if (/fundingRate$/.test(p)) { const n = Math.min(1000, +(q.get('limit') || 100)), l = Math.floor(now / 28800); return [...Array(n).keys()].map(i => { const t = (l - n + 1 + i) * 28800; return { symbol: s, fundingTime: t * 1000 + 3, fundingRate: funding(c, t).toFixed(8), markPrice: px(c, t).toFixed(4) }; }); }
    const per = IV[q.get('period')], n = Math.min(500, +(q.get('limit') || 30)), ts = per ? [...Array(n).keys()].map(i => (Math.floor(now / per) - n + 1 + i) * per) : [];
    if (/openInterestHist$/.test(p)) return ts.map(t => ({ symbol: s, sumOpenInterest: oi(c, t).toFixed(4), sumOpenInterestValue: (oi(c, t) * px(c, t)).toFixed(2), timestamp: t * 1000 }));
    if (/LongShort|longshort/.test(p)) return ts.map(t => { const k = /top/.test(p) ? 1 : /taker/.test(p) ? 2 : 0, r = ls(c, t, k); return k === 2 ? { buySellRatio: r.toFixed(4), buyVol: (100 * r).toFixed(3), sellVol: '100.000', timestamp: t * 1000 } : { symbol: s, longShortRatio: r.toFixed(4), longAccount: (r / (1 + r)).toFixed(4), shortAccount: (1 / (1 + r)).toFixed(4), timestamp: t * 1000 }; });
    return 404;
  }]
};
/* derivatives of the same market, as pure functions of time (a rate per 8 hours, open interest in coins, a long/short ratio) */
function funding(c, t) { return 0.0001 * (1 + Math.sin(t / 86400 / 5 + h32(c) % 7)) - 0.00003; }
function oi(c, t) { return 4.2e9 / base(c) * (0.2 + (h32(c) % 80) / 100) * (1 + 0.12 * Math.sin(t / 86400 / 6 + h32(c) % 5)); }
function ls(c, t, k) { return 1.25 + 0.45 * Math.sin(t / 86400 / 4 + h32(c) % 9 + (k || 0)); }

/* ---------------------------------------------------------------- server, browser, page */
function serve() {
  return new Promise(res => {
    const srv = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split('?')[0].split('#')[0]); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end('nf'); return; }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}
const fails = [], errors = []; let n = 0;
function ok(name, cond, extra) { n++; if (!cond) fails.push(name); console.log(cond ? 'PASS' : 'FAIL', name, extra === undefined ? '' : '— ' + String(typeof extra === 'object' ? JSON.stringify(extra) : extra).slice(0, 500)); return !!cond; }

async function start(opt = {}) {
  const { chromium } = require(PW), srv = await serve(), url = 'http://127.0.0.1:' + srv.address().port, out = opt.out || process.argv[2] || '/tmp/tools_shots';
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--disable-gpu', '--headless=new', '--font-render-hinting=none'] });
  /* ctx: the context of a page opened before: a second tab of the same browser, with the same storage */
  async function open(o = {}) {
    const w = o.w || 1366, hgt = o.h || (w < 600 ? 844 : 768), lang = o.lang || 'fa';
    const ctx = o.ctx || await browser.newContext({ viewport: { width: w, height: hgt }, locale: 'en-US', timezoneId: o.tz || 'UTC', serviceWorkers: 'block', hasTouch: w < 600, acceptDownloads: true });
    const page = await ctx.newPage(); page.hosts = Object.assign({}, o.hosts); page.asked = {}; page.LIVE = {};   /* LIVE.BTC = 50000 : the socket sends this price instead */
    page.on('pageerror', e => errors.push(`[${lang} ${w}] ` + e.message + ' ' + (e.stack || '').split('\n')[1]));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_|net::|CORS|Content Security/.test(m.text())) errors.push(`[${lang} ${w}] console: ` + m.text()); });
    const all = Object.assign({}, HOSTS, o.more);                              /* more: extra hosts of one test, same shape */
    await page.route(u => u.hostname !== '127.0.0.1', async r => {
      const u = new URL(r.request().url()), k = Object.keys(all).find(k => all[k][0].test(u.hostname)); let how = k ? page.hosts[k] : page.hosts[u.hostname] || 'cut';
      page.asked[k || u.hostname] = (page.asked[k || u.hostname] || 0) + 1;
      try {
        if (how && how.delay) { await new Promise(f => setTimeout(f, how.delay)); how = null; }
        if (how === 'cut') return await r.abort(); if (how === 'hang') return;
        const a = typeof how === 'number' ? how : typeof how === 'function' ? how(u, r.request()) : all[k][1](u, r.request());
        if (typeof a === 'number') return await r.fulfill({ status: a, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{}' });
        await r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: JSON.stringify(a) });
      } catch (e) { }
    });
    await page.route(/\/data\/ohlc\//, r => r.fulfill({ status: 404, body: '{}' }));   /* the site's real price store would mix real prices in */
    await page.routeWebSocket(/binance|okx|bybit|bitstamp|deribit|hyperliquid/, ws => {
      if (!/binance\.vision/.test(ws.url()) || page.hosts.binance === 'cut' || page.hosts.ws === 'cut') { ws.close(); return; }
      const subs = new Set(); ws.onMessage(m => { let j; try { j = JSON.parse(m); } catch (e) { return; } if (j.method === 'SUBSCRIBE') j.params.forEach(s => subs.add(s)); if (j.method === 'UNSUBSCRIBE') j.params.forEach(s => subs.delete(s)); ws.send(JSON.stringify({ result: null, id: j.id })); });
      const timer = setInterval(() => { const now = Math.floor(Date.now() / 1000); subs.forEach(s => {
        const [pair, kind] = s.split('@'), sym = pair.toUpperCase(), c = sym.replace(/USDT$/, ''), live = page.LIVE[c] || px(c, now);
        if (kind === 'miniTicker') { const x = day(c); ws.send(JSON.stringify({ stream: s, data: { e: '24hrMiniTicker', E: Date.now(), s: sym, c: String(live), o: String(x.o), h: String(x.h), l: String(x.l), v: String(x.v), q: String(x.v * x.c) } })); }
        else if (/^kline_/.test(kind)) { const iv = IV[kind.slice(6)], t = Math.floor(now / iv) * iv, b = bar(c, t, iv); ws.send(JSON.stringify({ stream: s, data: { e: 'kline', E: Date.now(), s: sym, k: { t: t * 1000, T: (t + iv) * 1000 - 1, s: sym, i: kind.slice(6), o: String(b.o), h: String(Math.max(b.o, live) * 1.0004), l: String(Math.min(b.o, live) * 0.9996), c: String(live), v: String(b.v), x: false } } })); }
      }); }, 1000); ws.onClose(() => clearInterval(timer));
    });
    /* the page's own storage: empty at the first load, then kept over reloads; ls: what a returning visitor already has */
    if (!o.ctx) await page.addInitScript(({ ls, shell }) => { try { if (sessionStorage.getItem('kept')) return; localStorage.clear(); Object.keys(ls).forEach(k => localStorage.setItem(k, ls[k])); if (!shell) localStorage.setItem('ek_mshell', '0'); sessionStorage.setItem('kept', '1'); } catch (e) { } }, { ls: o.ls || {}, shell: w < 600 });
    if (o.before) await o.before(page);                                        /* a host of the test's own that answers from the first request on */
    await page.goto(url + '/market/?lang=' + lang + (o.hash || ''), { waitUntil: 'domcontentloaded' });
    if (o.wait !== false) { await page.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells().length && PRO.app.cells()[0].bars.length > 100, null, { timeout: 30000 }); await page.waitForTimeout(600); if (!o.lazy) await page.evaluate(() => PRO.toolsAll()); }   /* lazy: as a visitor gets it, each tool with its first press (assets/pro/tools.js) */
    return { page, ctx };
  }
  /* a press on the Tools button and on the item with this number (0 = backtest … 14 = levels settings) or this text */
  async function tool(page, which) {
    await page.keyboard.press('Escape'); await page.click('#pm-xt'); await page.waitForSelector('.pm-menu .pm-mi');
    const it = typeof which === 'number' ? page.locator('.pm-menu .pm-mi').nth(which) : page.locator('.pm-menu .pm-mi', { hasText: which }).first();
    await it.click(); await page.waitForTimeout(500);
  }
  const shot = (page, name, o) => page.screenshot(Object.assign({ path: path.join(out, name + '.png') }, o));
  /* what every tool must pass at any size and language: no raw key on screen, nothing wider than the screen, no text cut out of its button */
  const sane = (page, sel = '.pm-mbox') => page.evaluate(sel => {
    const box = document.querySelector(sel); if (!box) return { missing: sel };
    const r = box.getBoundingClientRect(), leaf = [...box.querySelectorAll('*')].filter(e => e.childNodes.length === 1 && e.firstChild.nodeType === 3 && e.getClientRects().length);
    return { keys: leaf.map(e => e.textContent.trim()).filter(t => /^[a-z]{1,4}_[A-Za-z_]+$|^[a-z]{2,}[A-Z][A-Za-z]*$|undefined|NaN/.test(t)).slice(0, 6), out: r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1, cut: [...box.querySelectorAll('button,.pm-chip,th,small,b')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible' && getComputedStyle(e).textOverflow !== 'ellipsis').map(e => e.textContent.slice(0, 30)).slice(0, 5) };
  }, sel);
  async function done() { ok('no script error on the page', errors.length === 0, errors.slice(0, 3).join(' | ')); await browser.close(); srv.close(); console.log(n + ' checks, ' + fails.length + ' failed' + (fails.length ? ': ' + fails.join(' · ') : '')); process.exitCode = fails.length ? 1 : 0; setTimeout(() => process.exit(process.exitCode), 300); }
  return { open, tool, shot, sane, done, browser, url, out };
}
module.exports = { start, ok, errors, px, bar, bars, day, klines, funding, oi, ls, h32, IV, COINS, PERPS, HOSTS, ROOT, LIST0 };
