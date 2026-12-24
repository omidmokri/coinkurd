/* Author: Omid Dabbaghchi Mokri. entekhab.net: real candles for a chart on the drawing board. First the site's own store (data/ohlc: coins, gold,
   oil, big shares; data/fxo: currencies, gold and silver in dollars), so it works from the site alone; then the newest candles from
   Binance's public data, OKX when that does not answer. A candle: [time (s), open, high, low, close]. Nothing is made up: no data, no chart. */
(function () {
  'use strict';
  var w = window, K = {}, SEC = { '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 }, HOST = 'https://data.entekhab.net', IX = {};
  function get(u, ms) { var c = w.AbortController ? new AbortController() : null, t = setTimeout(function () { if (c) c.abort(); }, ms || 9000); return fetch(u, { signal: c ? c.signal : undefined, credentials: 'omit' }).then(function (r) { clearTimeout(t); if (!r.ok) { var e = new Error('http ' + r.status); e.status = r.status; throw e; } return r.json(); }, function (e) { clearTimeout(t); throw e; }); }
  function file(p) { return get(p).catch(function (e) { return get(HOST + p).catch(function () { throw e; }); }); }
  function index(d) { if (!IX[d]) { IX[d] = file('/data/' + d + '/index.json').then(function (j) { return j && j.s || {}; }); IX[d].catch(function () { delete IX[d]; }); } return IX[d]; }
  var FX = 'XAUUSD XAGUSD EURUSD GBPUSD USDJPY AUDUSD USDCAD USDCHF NZDUSD EURGBP EURJPY GBPJPY AUDJPY CADJPY CHFJPY EURAUD EURCAD EURCHF GBPAUD GBPCAD AUDNZD USDTRY USDZAR USDMXN USDNOK USDSEK USDPLN'.split(' ');
  var COIN = 'BTC ETH SOL BNB XRP DOGE ADA AVAX LINK DOT TRX LTC NEAR SUI APT ARB OP PEPE SHIB UNI'.split(' ');
  var PERP = 'SPY QQQ NVDA TSLA AAPL MSFT GOOGL AMZN META AMD NFLX COIN MSTR HOOD PLTR CL BZ NATGAS COPPER XPT XPD TON ATOM BCH ETC FIL AAVE INJ HYPE WIF ENA TIA SEI RENDER FET TAO ONDO WLD TRUMP XLM HBAR ICP ZEC'.split(' '), PN = { CL: 'Oil WTI', BZ: 'Oil Brent', NATGAS: 'Natural gas', COPPER: 'Copper', XPT: 'Platinum', XPD: 'Palladium', XAUUSD: 'Gold', XAGUSD: 'Silver', SPY: 'S&P 500', QQQ: 'Nasdaq 100' };
  K.name = function (s) { var p = s.replace(/_PERP$/, ''); if (FX.indexOf(s) >= 0) return s.slice(0, 3) + '/' + s.slice(3); return p + '/USDT'; };
  K.list = function () { return COIN.map(function (s) { return { s: s, n: s + '/USDT', d: '' }; }).concat(FX.map(function (s) { return { s: s, n: K.name(s), d: PN[s] || '' }; }), PERP.map(function (s) { return { s: s + '_PERP', n: s, d: PN[s] || '' }; })); };
  K.find = function (q) { q = String(q || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(GOLD|TALA)$/, 'XAUUSD').replace(/^SILVER$/, 'XAGUSD'); var L = K.list(); if (!q) return L; var r = L.filter(function (x) { return x.s.indexOf(q) === 0 || x.n.replace('/', '').indexOf(q) === 0; }).concat(L.filter(function (x) { return x.s.indexOf(q) > 0 || x.d.toUpperCase().replace(/[^A-Z0-9]/g, '').indexOf(q) >= 0; })); if (/^[A-Z0-9]{2,15}$/.test(q)) { var c = q.replace(/USDT?$/, ''); if (c && !r.some(function (x) { return x.s === c || x.s === q; })) r.push({ s: c, n: c + '/USDT', d: 'Binance', x: 1 }); } return r.filter(function (x, i) { return r.indexOf(x) === i; }); };
  function chunks(dir, tf, a, b) { var d = new Date(a * 1000), e = new Date(b * 1000), o = []; if (tf === '15m') { d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() + 6) % 7)); for (; d <= e; d = new Date(d.getTime() + 7 * 864e5)) o.push(d.toISOString().slice(0, 10)); } else if (tf === '1h') { for (d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); d <= e; d.setUTCMonth(d.getUTCMonth() + 1)) o.push(d.toISOString().slice(0, 7)); } else for (var y = d.getUTCFullYear(); y <= e.getUTCFullYear(); y++) o.push(String(y)); return o; }
  function stored(sym, tf, need, end) {
    var dir = FX.indexOf(sym) >= 0 ? 'fxo' : 'ohlc'; return index(dir).then(function (I) {
      var e = I[sym] && I[sym][tf]; if (!e) throw new Error('not stored'); var hi = end ? Math.min(end, e[1]) : e[1], L = chunks(dir, tf, e[0], hi), out = [], i = L.length;
      function next() { if (i <= 0 || out.length >= need) return out; return file('/data/' + dir + '/' + sym + '/' + tf + '/' + L[--i] + '.json').then(function (a) { out = a.filter(function (x) { return x && x[4] > 0 && x[0] <= hi; }).map(function (x) { return [x[0], x[1], x[2], x[3], x[4]]; }).concat(out); }, function (x) { if (!out.length && i > 0) return 0; if (x.status !== 404 && !out.length) throw x; }).then(next); }
      return next();
    });
  }
  function up(R, n) { var o = [], k = n * 3600, c = null; R.forEach(function (x) { var t = Math.floor(x[0] / k) * k; if (!c || c[0] !== t) { c = [t, x[1], x[2], x[3], x[4]]; o.push(c); } else { c[2] = Math.max(c[2], x[2]); c[3] = Math.min(c[3], x[3]); c[4] = x[4]; } }); return o; }
  function weeks(R) { var o = [], c = null; R.forEach(function (x) { var t = x[0] - ((Math.floor(x[0] / 86400) + 3) % 7) * 86400; t -= t % 86400; if (!c || c[0] !== t) { c = [t, x[1], x[2], x[3], x[4]]; o.push(c); } else { c[2] = Math.max(c[2], x[2]); c[3] = Math.min(c[3], x[3]); c[4] = x[4]; } }); return o; }
  function own(sym, tf, need, end) { return stored(sym, tf, need, end).catch(function (e) { if (tf === '4h') return stored(sym, '1h', need * 4, end).then(function (r) { return up(r, 4); }); if (tf === '1w') return stored(sym, '1d', need * 7, end).then(weeks); throw e; }); }
  function bn(sym, tf, n, from, end) { return get('https://data-api.binance.vision/api/v3/klines?symbol=' + sym + 'USDT&interval=' + tf + '&limit=' + Math.min(1000, n) + (from ? '&startTime=' + from * 1000 : '') + (end ? '&endTime=' + (end * 1000 + SEC[tf] * 1000 - 1) : ''), 8000).then(function (a) { return a.map(function (k) { return [k[0] / 1000, +k[1], +k[2], +k[3], +k[4]]; }); }); }
  var OB = { '15m': '15m', '1h': '1H', '4h': '4H', '1d': '1Dutc', '1w': '1Wutc' };
  function okx(sym, tf, end) { return get('https://www.okx.com/api/v5/market/' + (end ? 'history-candles' : 'candles') + '?instId=' + sym + '-USDT&bar=' + OB[tf] + '&limit=' + (end ? 100 : 300) + (end ? '&after=' + (end + SEC[tf]) * 1000 : ''), 8000).then(function (j) { if (!j.data || !j.data.length) throw new Error('none'); return j.data.map(function (k) { return [k[0] / 1000, +k[1], +k[2], +k[3], +k[4]]; }).reverse(); }); }
  function join(a, b) { var m = {}; a.concat(b).forEach(function (x) { if (x[4] > 0) m[x[0]] = x; }); return Object.keys(m).map(Number).sort(function (p, q) { return p - q; }).map(function (k) { return m[k]; }); }
  /* n candles up to end (seconds; nothing = up to now) → {d, live} */
  K.load = function (sym, tf, n, end) {
    var coin = !/_PERP$/.test(sym) && FX.indexOf(sym) < 0; return own(sym, tf, n, end).catch(function () { return []; }).then(function (R) {
      if (!coin) { if (R.length < 2) throw new Error('none'); return { d: R.slice(-n), live: 0 }; } var last = R.length ? R[R.length - 1][0] : 0; if (end && last && end - last < 2 * SEC[tf]) return { d: R.slice(-n), live: 1 };
      return bn(sym, tf, last ? 1000 : n, last || 0, end).catch(function () { return okx(sym, tf, end); }).then(function (q) { if (last && q.length && q[0][0] - last > 2 * SEC[tf]) { if (R.length > q.length) throw new Error('gap'); R = []; } return { d: join(R, q).slice(-n), live: 1 }; }).catch(function (e) { if (R.length < 2) throw e; return { d: R.slice(-n), live: 0 }; });
    });
  };
  /* what is new since a candle's time: a few numbers, for a chart that stays live. Coins from Binance or OKX, the rest from the site's store */
  K.tail = function (sym, tf, from) { if (/_PERP$/.test(sym) || FX.indexOf(sym) >= 0) { IX = {}; return own(sym, tf, 60, null); } return bn(sym, tf, 1000, from, null).catch(function () { return okx(sym, tf, null).then(function (q) { if (q[0][0] > from) throw new Error('gap'); return q; }); }); };
  K.quick = function (sym) { return !/_PERP$/.test(sym) && FX.indexOf(sym) < 0; };
  K.SEC = SEC; w.EKBK = K;
})();
