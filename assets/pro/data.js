/* entekhab.net — /market/ data layer. Author: Omid Dabbaghchi Mokri
   Where every number comes from, in this order (the chart says which one it is using):
     1. Binance public market data — REST klines for history, ONE shared WebSocket for everything live      -> "live"
     2. OKX public REST, asked again every 10 seconds (no seconds timeframes there)                          -> "polled"
     3. the site's own snapshot data/candles/<SYM>_<tf>.json (BTC, ETH; CI every 15 min)                    -> "snapshot"
   Nothing is ever invented: when all three fail the chart says so and stays empty.
   Timeframes Binance does not have (5s, 10s, 7m, 45m, 3h, 2d …) are built here from the largest native interval that
   divides them; intraday buckets start at 00:00 UTC each day, the way TradingView aligns custom intraday intervals. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {};
  var API = 'https://data-api.binance.vision/api/v3/', WSU = 'wss://data-stream.binance.vision/stream', OKX = 'https://www.okx.com/api/v5/market/';
  var NATIVE = { '1s': 1, '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '6h': 21600, '8h': 28800,
    '12h': 43200, '1d': 86400, '3d': 259200, '1w': 604800, '1M': 2592000 };
  var BASES = ['1d', '12h', '8h', '6h', '4h', '2h', '1h', '30m', '15m', '5m', '3m', '1m', '1s'];
  var OKXBAR = { '1m': '1m', '3m': '3m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1H', '2h': '2H', '4h': '4H', '6h': '6Hutc', '12h': '12Hutc',
    '1d': '1Dutc', '3d': '3Dutc', '1w': '1Wutc', '1M': '1Mutc' };
  var LIMIT = { s: 59, m: 720, h: 24, d: 7, w: 1, M: 12 };
  var MAXBARS = 20000, MAXBASE = 60000;
  /* localStorage as JSON; quietly does nothing where storage is blocked */
  /* x of a logical position: Lightweight Charts answers only whole bars (a fraction gives 0, the chart's left edge) */
  P.lx = function (ts, l) {
    if (l == null || !isFinite(l)) return null; var f0 = Math.floor(l), x0 = ts.logicalToCoordinate(f0); if (x0 == null || l === f0) return x0;
    var x1 = ts.logicalToCoordinate(f0 + 1); return x1 == null ? null : x0 + (x1 - x0) * (l - f0);
  };
  P.store = { get: function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };

  /* ---------------------------------------------------------------- timeframes */
  /* owner 2026-12-20 («تایم فریم کندل رو میخوام برای 9.1266 دقیق و ساعتی تنظیم کنم»): a custom interval may have
     decimals, in seconds, minutes, hours or days. Its candles are built from the finest candles the exchange gives that
     still fill a chart quickly: 1-second candles for seconds, 1-minute candles for minutes, 5-minute candles for hours
     and 1-hour candles for days. A candle starts at its exact moment (counted from 00:00 UTC, as every custom intraday
     interval here) and takes the smaller candles that start inside it, so its edges are true to that finer candle. */
  var DECB = { s: '1s', m: '1m', h: '5m', d: '1h' };
  function parseTF(id) {
    /* owner 2026-12-21 (Omid Dabbaghchi Mokri): TradingView's tick intervals, a bar every n trades (1T to 1000T). Only a
       market whose own trades the site reads (Bitstamp) can draw them; time only orders these bars */
    var mt = /^(\d{1,4})T$/.exec(String(id || ''));
    if (mt) { var nt = +mt[1]; return nt >= 1 && nt <= 1000 ? { id: id, n: nt, u: 'T', sec: 1, base: '1T', ratio: 1, tick: nt } : null; }
    var md = /^(\d{1,3})\.(\d{1,6})(s|m|h|d)$/.exec(String(id || ''));
    if (md) {
      var nd = +(md[1] + '.' + md[2]), ud = md[3]; if (nd < 1 || nd > LIMIT[ud] || nd % 1 === 0) return null;
      var sd = Math.round(nd * { s: 1, m: 60, h: 3600, d: 86400 }[ud] * 1000) / 1000, bd = DECB[ud];
      return { id: id, n: nd, u: ud, sec: sd, base: bd, ratio: sd / NATIVE[bd], dec: true };
    }
    var m = /^(\d{1,3})(s|m|h|d|w|M)$/.exec(String(id || '')); if (!m) return null;
    var n = +m[1], u = m[2]; if (n < 1 || n > LIMIT[u]) return null;
    var sec = n * { s: 1, m: 60, h: 3600, d: 86400, w: 604800, M: 2592000 }[u];
    if (NATIVE[id] === sec) return { id: id, n: n, u: u, sec: sec, base: id, ratio: 1 };
    /* TradingView's 3, 6 and 12 months: built from monthly bars, each starting in January, April, July or October as there
       (Omid Dabbaghchi Mokri) */
    if (u === 'M') return { id: id, n: n, u: u, sec: sec, base: '1M', ratio: n, mon: n };
    if (u === 'w') return null;
    for (var i = 0; i < BASES.length; i++) {
      var b = BASES[i]; if (NATIVE[b] <= sec && sec % NATIVE[b] === 0) return { id: id, n: n, u: u, sec: sec, base: b, ratio: sec / NATIVE[b] };
    }
    return null;
  }
  function bucket(t, tf) {
    if (tf.ratio === 1) return t;
    if (tf.mon) { var dt = new Date(t * 1000), mi = dt.getUTCFullYear() * 12 + dt.getUTCMonth(); mi -= mi % tf.mon; return Date.UTC(Math.floor(mi / 12), mi % 12, 1) / 1000; }
    if (tf.sec < 86400) { var d0 = t - ((t % 86400) + 86400) % 86400; return d0 + Math.floor(Math.floor((t - d0) / tf.sec) * tf.sec); }
    if (tf.dec) { var e0 = Math.floor(t / tf.sec) * tf.sec; return Math.floor(e0); }        /* a decimal number of days: whole seconds */
    return t - ((t % tf.sec) + tf.sec) % tf.sec;
  }
  /* aggregate sorted base bars into timeframe bars */
  function aggregate(base, tf) {
    if (tf.ratio === 1) return base.slice();
    var out = [], cur = null;
    for (var i = 0; i < base.length; i++) {
      var b = base[i], k = bucket(b.t, tf);
      if (!cur || cur.t !== k) { cur = { t: k, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v }; if (b.tb != null) cur.tb = b.tb; out.push(cur); }
      else { if (b.h > cur.h) cur.h = b.h; if (b.l < cur.l) cur.l = b.l; cur.c = b.c; cur.v += b.v; if (cur.tb != null) cur.tb = b.tb != null ? cur.tb + b.tb : undefined; }
    }
    return out;
  }

  /* ---------------------------------------------------------------- net */
  /* the site's own files the page cannot do without: an answer that failed, does not open or is empty is asked for once
     more, and then the last good copy this browser kept is used. A file that is really not there (404) says so when no
     copy was ever kept (Omid Dabbaghchi Mokri) */
  var COREF = /^\/data\/(?:last|market|mm|quotes|iran_daily|logos\/index|markets\/[A-Za-z0-9]+|fx\/[A-Za-z]+|funds\/[A-Z0-9]+|ohlc\/index|fxo\/index)\.json/, KEPT = {};
  function copies() { try { return window.caches ? caches.open('ek-v1-keep') : Promise.reject(new Error('none')); } catch (e) { return Promise.reject(e); } }
  function getJSON(url, ms) {
    var m = COREF.exec(url), p; if (!m) return getRaw(url, ms); p = m[0];
    function good(j) { if (!j || typeof j !== 'object' || !(Array.isArray(j) ? j.length : Object.keys(j).length)) throw new Error('empty'); return j; }
    return getRaw(url, ms).then(good).catch(function (e) {
      if (e && e.status === 404) throw e;
      return new Promise(function (ok) { setTimeout(ok, 1200); }).then(function () { return getRaw(url + (url.indexOf('?') < 0 ? '?' : '&') + 'again=1', ms); }).then(good);
    }).then(function (j) {
      if (!(KEPT[p] > Date.now() - 18e5)) { KEPT[p] = Date.now(); copies().then(function (c) { return c.put(p, new Response(JSON.stringify(j), { headers: { 'content-type': 'application/json' } })); }).catch(function () { }); }
      return j;
    }, function (e) {
      return copies().then(function (c) { return c.match(p); }).then(function (r) { return r ? r.json() : null; }).catch(function () { return null; }).then(function (j) { if (!j) throw e; return j; });
    });
  }
  function getRaw(url, ms) {
    var c = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (c) c.abort(); }, ms || 9000);
    return fetch(url, c ? { signal: c.signal } : {}).then(function (r) { clearTimeout(t); if (!r.ok) { var e = new Error('http ' + r.status); e.status = r.status; throw e; } return r.json(); },
      function (e) { clearTimeout(t); throw e; });
  }

  /* Binance and OKX answer on some networks and not on others (from inside Iran, 2026-11, usually not at all: the
     request simply hangs). Finding that out costs 9 s per request, on every chart, on every page view. So each host
     is asked once with a short, cheap probe and the answer is kept for an hour: a host that did not answer is then
     skipped outright and the site's own snapshot (/data/…) is used straight away. A host that did answer is used as
     before. The memory is per browser and only ever makes the site faster — if localStorage is unavailable the probe
     just runs again. */
  var RTTL = 36e5, RNEG = 12e4, RKEY = 'ek_reach', REACH = {}, RBUSY = {};
  /* one cheap probe per host, remembered for an hour (below). The exchanges a visitor can pick are probed the same
     way: Coinbase and Kraken answer nothing at all on some networks, and without this a visitor who picks one waits
     out the whole timeout on every chart before seeing an error. */
  var RPROBE = { binance: API + 'ping', binancef: 'https://fapi.binance.com/fapi/v1/ping', okx: 'https://www.okx.com/api/v5/public/time',
    coinbase: 'https://api.exchange.coinbase.com/time', bybit: 'https://api.bybit.com/v5/market/time', kraken: 'https://api.kraken.com/0/public/Time',
    hyper: 'https://data.entekhab.net/bank/index.json', bitstamp: 'https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=60&limit=1' }; /* Bitstamp lets a browser read its candles, not its ticker (Omid Dabbaghchi Mokri) */
  try {
    var _r = JSON.parse(localStorage.getItem(RKEY) || '{}');
    for (var _h in _r) if (_r[_h] && Date.now() - _r[_h].t < (_r[_h].up ? RTTL : RNEG)) REACH[_h] = _r[_h];
  } catch (e) { }
  function remember(host, up) {
    REACH[host] = { up: up, t: Date.now() };
    try { localStorage.setItem(RKEY, JSON.stringify(REACH)); } catch (e) { }
  }
  function reach(host) {
    var r = REACH[host];
    if (r && Date.now() - r.t < (r.up ? RTTL : RNEG)) return Promise.resolve(r.up);
    if (RBUSY[host]) return RBUSY[host];
    RBUSY[host] = getJSON(RPROBE[host], host === 'binance' || host === 'okx' ? 3500 : 6000).then(function () { return true; }, function () { return false; })
      .then(function (up) { remember(host, up); delete RBUSY[host]; return up; });
    return RBUSY[host];
  }
  /* reachable host → run the request; unreachable → fail at once so the caller falls back without waiting */
  function ifUp(host, make) {
    return reach(host).then(function (up) { if (!up) throw new Error(host + ' unreachable'); return make(); });
  }
  /* for an exchange the visitor picked, a "did not answer" is remembered for two minutes only (one slow moment must
     not blank that chart for an hour; Binance and OKX keep the hour, since the site's snapshot covers them),
     and forget() drops it so the next try asks the host again */
  function forget(host) { delete REACH[host]; try { localStorage.setItem(RKEY, JSON.stringify(REACH)); } catch (e) { } }
  P.reach = reach; P.ifUp = ifUp; P.forget = forget;

  function rowB(k) { var b = { t: Math.floor(k[0] / 1000), o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }; if (k[9] != null && isFinite(+k[9])) b.tb = +k[9]; return b; }   /* tb: taker-buy volume, for delta and CVD */
  /* owner 2026-12-13: coins against bitcoin, ether and BNB too (ETH_BTC is Binance's ETHBTC); everything else is against USDT */
  var XQ_RE = /^([A-Z0-9]{1,12})_(BTC|ETH|BNB)$/;
  function bsym(sym) { var m = XQ_RE.exec(sym); return m ? m[1] + m[2] : sym + 'USDT'; }
  function osym(sym) { var m = XQ_RE.exec(sym); return m ? m[1] + '-' + m[2] : sym + '-USDT'; }
  P.bsym = bsym;
  function klines(sym, iv, limit, start, end) {
    var u = API + 'klines?symbol=' + bsym(sym) + '&interval=' + iv + '&limit=' + (limit || 1000) + (start ? '&startTime=' + start : '') + (end ? '&endTime=' + end : '');
    return getJSON(u).then(function (a) { if (!Array.isArray(a)) throw new Error('bad'); return a.map(rowB); });
  }
  P._klines = klines;
  function okxCandles(sym, bar, limit, after) {
    return getJSON(OKX + (after ? 'history-candles' : 'candles') + '?instId=' + osym(sym) + '&bar=' + bar + '&limit=' + (limit || 300) + (after ? '&after=' + after : '')).then(function (j) {
      if (!j || !j.data) throw new Error('empty');
      return j.data.map(function (k) { return { t: Math.floor(k[0] / 1000), o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }; }).reverse();
    });
  }
  function merge(into, rows) {          /* sorted, unique by t; later rows win */
    if (!rows.length) return into;
    var m = {}; into.forEach(function (b) { m[b.t] = b; }); rows.forEach(function (b) { if (b && b.c > 0) m[b.t] = b; });
    return Object.keys(m).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return m[k]; });
  }

  /* ---------------------------------------------------------------- the other exchanges
     The chart's candles normally come from Binance (websocket) and fall back to OKX and to the site's own snapshot.
     A visitor who wants another exchange's own prices and history picks one here; those are read straight from the
     exchange's public endpoint in the visitor's browser and refreshed every ten seconds, with no websocket.
     Each entry says which bar lengths the exchange serves natively; anything else is built from the largest that divides it. */
  var EX = {
    binance: { n: 'Binance', q: 'USDT' },
    bybit: {
      n: 'Bybit', q: 'USDT', max: 1000, nat: [60, 180, 300, 900, 1800, 3600, 7200, 14400, 21600, 43200, 86400, 604800],
      iv: { 60: '1', 180: '3', 300: '5', 900: '15', 1800: '30', 3600: '60', 7200: '120', 14400: '240', 21600: '360', 43200: '720', 86400: 'D', 604800: 'W' },
      get: function (sym, sec, limit, endMs) {
        var u = 'https://api.bybit.com/v5/market/kline?category=spot&symbol=' + sym + 'USDT&interval=' + this.iv[sec] + '&limit=' + Math.min(1000, limit) + (endMs ? '&end=' + Math.round(endMs) : '');
        return getJSON(u, 15000).then(function (j) {
          if (!j || j.retCode !== 0 || !j.result || !j.result.list) throw new Error('bybit');
          return j.result.list.map(function (x) { return { t: Math.floor(+x[0] / 1000), o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5] }; }).reverse();
        });
      }
    },
    okx: {
      n: 'OKX', q: 'USDT', max: 300, nat: [60, 180, 300, 900, 1800, 3600, 7200, 14400, 21600, 43200, 86400, 604800],
      iv: { 60: '1m', 180: '3m', 300: '5m', 900: '15m', 1800: '30m', 3600: '1H', 7200: '2H', 14400: '4H', 21600: '6H', 43200: '12H', 86400: '1D', 604800: '1W' },
      get: function (sym, sec, limit, endMs) {
        var iv = this.iv[sec];
        return getJSON(OKX + (endMs ? 'history-candles' : 'candles') + '?instId=' + osym(sym) + '&bar=' + iv + '&limit=' + Math.min(300, limit) + (endMs ? '&after=' + Math.round(endMs) : ''), 15000).then(function (j) {
          if (!j || !j.data) throw new Error('okx');
          return j.data.map(function (k) { return { t: Math.floor(k[0] / 1000), o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }; }).reverse();
        });
      }
    },
    coinbase: {
      n: 'Coinbase', q: 'USD', max: 300, nat: [60, 300, 900, 3600, 21600, 86400],
      get: function (sym, sec, limit, endMs) {
        var end = Math.floor((endMs || Date.now()) / 1000), n = Math.min(300, limit), start = end - n * sec;
        var u = 'https://api.exchange.coinbase.com/products/' + sym + '-USD/candles?granularity=' + sec + '&start=' + new Date(start * 1000).toISOString() + '&end=' + new Date(end * 1000).toISOString();
        return getJSON(u, 15000).then(function (a) {
          if (!Array.isArray(a)) throw new Error('coinbase');
          return a.map(function (k) { return { t: +k[0], l: +k[1], h: +k[2], o: +k[3], c: +k[4], v: +k[5] }; }).sort(function (x, y) { return x.t - y.t; });
        });
      }
    },
    kraken: {
      n: 'Kraken', q: 'USD', max: 720, back: false, nat: [60, 300, 900, 1800, 3600, 14400, 86400, 604800],
      get: function (sym, sec) {
        var pair = (sym === 'BTC' ? 'XBT' : sym) + 'USD';
        return getJSON('https://api.kraken.com/0/public/OHLC?pair=' + pair + '&interval=' + (sec / 60), 15000).then(function (j) {
          if (!j || !j.result) throw new Error('kraken');
          var k = Object.keys(j.result).filter(function (x) { return x !== 'last'; })[0], rows = k && j.result[k];
          if (!rows || !rows.length) throw new Error('kraken empty');
          return rows.map(function (x) { return { t: +x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[6] }; });
        });
      }
    },
    /* not asked live: the site's open bank (bankRows below), hours behind; snap: shown as such, with its time */
    hyper: {
      n: 'Hyperliquid', q: 'USDC', max: 1000, snap: true, nat: [3600, 14400, 86400, 604800],
      get: function (sym, sec, limit, endMs) {
        return bankRows(sym, sec, limit || 1000, endMs ? Math.ceil(endMs / 1000) : null).then(function (S) { if (S.rows.length) S.rows.last = S.last; return S.rows; });
      }
    }
  };
  P.EX = EX;
  P.exList = function () { return ['binance', 'coinbase', 'bybit', 'okx', 'kraken', 'hyper']; };
  P.exName = function (id) { return (EX[id] || EX.binance).n; };
  /* the largest native bar of this exchange that divides the asked-for timeframe */
  function exBase(ex, tf) {
    var E = EX[ex]; if (!E || !E.nat) return null;
    for (var i = E.nat.length - 1; i >= 0; i--) if (tf.sec >= E.nat[i] && tf.sec % E.nat[i] === 0) return E.nat[i];
    return null;
  }

  /* ---------------------------------------------------------------- one WebSocket for the whole page */
  var W = { ws: null, want: {}, live: {}, h: {}, timer: null, retry: 0, id: 1, on: [], up: false };
  function wsFlush() {
    clearTimeout(W.timer);
    W.timer = setTimeout(function () {
      if (P.saver || W.paused || !('WebSocket' in window)) return;
      var keys = Object.keys(W.want);
      if (!W.ws) { if (keys.length) wsOpen(); return; }
      if (W.ws.readyState !== 1) return;
      var add = keys.filter(function (k) { return !W.live[k]; }), del = Object.keys(W.live).filter(function (k) { return !W.want[k]; });
      for (var i = 0; i < add.length; i += 100) { W.ws.send(JSON.stringify({ method: 'SUBSCRIBE', params: add.slice(i, i + 100), id: W.id++ })); }
      for (i = 0; i < del.length; i += 100) { W.ws.send(JSON.stringify({ method: 'UNSUBSCRIBE', params: del.slice(i, i + 100), id: W.id++ })); }
      add.forEach(function (k) { W.live[k] = 1; }); del.forEach(function (k) { delete W.live[k]; });
      if (!keys.length) { try { W.ws.close(); } catch (e) { } }
    }, 60);
  }
  function wsOpen() {
    var ws; try { ws = new WebSocket(WSU); } catch (e) { return; }
    W.ws = ws; W.live = {};
    ws.onopen = function () { W.retry = 0; W.up = true; wsFlush(); W.on.forEach(function (f) { try { f('open'); } catch (e) { } }); };
    ws.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (!m || !m.stream) return;
      var hs = W.h[m.stream]; if (hs) hs.slice().forEach(function (f) { try { f(m.data); } catch (e) { if (window.console) console.error(e); } });
    };
    ws.onclose = function () {
      if (W.ws !== ws) return;
      W.ws = null; W.live = {}; var was = W.up; W.up = false;
      if (was) W.on.forEach(function (f) { try { f('close'); } catch (e) { } });
      if (!Object.keys(W.want).length || P.saver || W.paused) return;
      var d = Math.min(30000, 1000 * Math.pow(2, W.retry++));
      setTimeout(function () { if (!W.ws && Object.keys(W.want).length) wsOpen(); }, d);
    };
  }
  function wsSub(stream, fn) { (W.h[stream] = W.h[stream] || []).push(fn); W.want[stream] = (W.want[stream] || 0) + 1; wsFlush(); }
  function wsUnsub(stream, fn) {
    var a = W.h[stream]; if (a) { var i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); if (!a.length) delete W.h[stream]; }
    if (W.want[stream] && --W.want[stream] <= 0) delete W.want[stream];
    wsFlush();
  }
  P.wsState = function () { return W.up; };
  /* the header price chip on this page: its coins come from this page's own Binance socket, so they move with the chart
     (they were held at the site's snapshot, behind the market; Omid Dabbaghchi Mokri) */
  (function chipLive() {
    var done = {}, n = 0, t = setInterval(function () {
      var probes = document.querySelectorAll('.nx-tick b[data-live]');
      [].forEach.call(probes, function (b) {
        var s = b.getAttribute('data-live'); if (done[s] || !/^[A-Z0-9]{2,12}$/.test(s) || P.saver) return; done[s] = 1;
        wsSub(s.toLowerCase() + 'usdt@miniTicker', function (d) {
          var p = +d.c, o = +d.o; if (!(p > 0)) return;
          if (o > 0) [].forEach.call(document.querySelectorAll('.nx-tick s[data-livechg="' + s + '"]'), function (g) { var ch = (p / o - 1) * 100; g.textContent = (ch >= 0 ? '+' : '') + ch.toFixed(2) + '%'; });
          [].forEach.call(document.querySelectorAll('.nx-tick b[data-live="' + s + '"]'), function (e) { e.dataset.v = p; });
        });
      });
      if ((probes.length && Object.keys(done).length) || ++n > 60) clearInterval(t);
    }, 500);
  })();
  P.onWs = function (f) { W.on.push(f); };

  /* ---------------------------------------------------------------- the site's own store of closed candles
     data/ohlc (scripts/ohlc_store.py, refreshed every hour): Binance's own closed candles for the main coins on
     1h, 4h, 1d and 1w, back to each coin's first day. A chart on one of those reads its history here first and asks
     the exchange only for the candles after the last stored one, so history never waits on an exchange answering. */
  var SBASE = { '1h': 1, '4h': 1, '1d': 1, '1w': 1 }, SIDX = null;
  /* the old, closed files live on the site's second host, data.entekhab.net (scripts/data_host.py: the same rule as
     far() there); the index, the daily and weekly candles and the recent months stay on this one. An old file is asked
     there first and here second, any other file the other way round, so one missing host costs nothing the other has.
     Author: Omid Dabbaghchi Mokri */
  var DHOST = 'https://data.entekhab.net', DBAD = 0;
  function far(path) {
    var m = /^\/data\/(?:ohlc|fxo)\/[A-Z0-9_]+\/(1h|4h|15m)\/(\d{4})(?:-(\d\d))?(?:-\d\d)?\.json$/.exec(path); if (!m) return false;
    var d = new Date(), y = d.getUTCFullYear();
    if (m[1] === '1h') return !!m[3] && +m[2] * 12 + (+m[3]) - 1 < y * 12 + d.getUTCMonth() - 3;
    if (m[1] === '4h') return +m[2] < y - 1;
    return path.slice(-15, -5) < new Date(Date.now() - 100 * 864e5).toISOString().slice(0, 10);
  }
  function storeFile(path, tail, ms) {
    var here = path + (tail || '');
    if (!far(path)) return getJSON(here, ms).catch(function (e) { if (e && e.status === 404) return getJSON(DHOST + path, ms).catch(function () { throw e; }); throw e; });
    /* a second host that did not answer at all is asked last for the next two minutes, so a chart never waits on it twice */
    if (Date.now() - DBAD < 12e4) return getJSON(here, ms).catch(function () { return getJSON(DHOST + path, ms); });
    return getJSON(DHOST + path, Math.min(ms || 15000, 8000)).catch(function (e) { if (!e || !e.status) DBAD = Date.now(); return getJSON(here, ms); });
  }
  P.storeFile = storeFile;
  function storeIndex() {
    if (!SIDX) SIDX = getJSON('/data/ohlc/index.json?v=' + Math.floor(Date.now() / 6e5), 8000).then(function (j) { return j && j.s ? j : null; }, function () { SIDX = null; return null; });
    return SIDX;
  }
  function sChunks(base, a, b) {          /* chunk names from time a to b, oldest first: YYYY-MM for 1h, YYYY otherwise */
    var d = new Date(a * 1000), e = new Date(b * 1000), y = d.getUTCFullYear(), m = d.getUTCMonth(), ey = e.getUTCFullYear(), em = e.getUTCMonth(), out = [];
    if (base === '1h') { while (y < ey || (y === ey && m <= em)) { out.push(y + '-' + (m < 9 ? '0' : '') + (m + 1)); if (++m > 11) { m = 0; y++; } } }
    else for (; y <= ey; y++) out.push(String(y));
    return out;
  }
  /* at least `need` stored rows before `before` (null: the newest), whole chunks, newest first.
     done: nothing older is stored (the coin's first candle is in). last: the newest stored candle. */
  function storeRows(sym, base, need, before) {
    return storeIndex().then(function (ix) {
      var e = ix && ix.s[sym] && ix.s[sym][base]; if (!e || !SBASE[base]) throw new Error('not stored');
      var hi = before ? Math.min(e[1], before - 1) : e[1]; if (hi < e[0]) return { rows: [], done: true, last: e[1] };
      var keys = sChunks(base, e[0], hi), i = keys.length, got = [], newest = sChunks(base, e[1], e[1])[0];
      function next() {
        if (i <= 0 || got.length >= need) return { rows: got, done: i <= 0, last: e[1] };
        var k = keys[--i];
        return storeFile('/data/ohlc/' + sym + '/' + base + '/' + k + '.json', k === newest ? '?v=' + e[1] : '', 15000).then(function (a) {
          var r = (Array.isArray(a) ? a : []).filter(function (x) { return x && x[0] <= hi && x[4] > 0; }).map(function (x) {
            var b = { t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5] }; if (x[6] != null) b.tb = x[6]; return b;
          });
          got = r.concat(got); return next();
        });
      }
      return next();
    });
  }
  P.storeRows = storeRows;

  /* ---------------------------------------------------------------- the open bank: every coin's candles from Hyperliquid
     https://data.entekhab.net/bank (repository coinkurd-data, bank.py): made from the single trades of the Hyperliquid
     blockchain, which Amazon publishes as open data (registry.opendata.aws/aws-public-blockchain) for anyone to use and pass
     on. Hyperliquid's perpetual contracts, in dollars; two to eight hours behind the market. It is an exchange of its own in
     the chart's exchange list, and the last resort of a coin no exchange answers for; its candles are always shown under
     its own name and never joined to another exchange's. Author: Omid Dabbaghchi Mokri */
  var BANK = DHOST + '/bank/', BIDX = null, BTF = { 3600: '1h', 14400: '4h', 86400: '1d', 604800: '1w' };
  function bankIndex(fresh) {
    if (!BIDX || (fresh && Date.now() - BIDX.t > 6e5)) {
      BIDX = { t: Date.now() };
      BIDX.p = getJSON(BANK + 'index.json?v=' + Math.floor(Date.now() / 6e5), 12000).then(function (j) { if (!j || !j.s || typeof j.s !== 'object') throw new Error('bad'); return j; });
      BIDX.p.catch(function () { BIDX = null; });
    }
    return BIDX.p;
  }
  function units(b) { return /^1000000[A-Z]/.test(b) ? 1e6 : /^1000[A-Z]/.test(b) ? 1e3 : 1; }
  /* the coin of a symbol in the bank and how its prices are scaled: PEPE is a thousandth of the bank's 1000PEPE */
  function bankOf(ix, sym) {
    var b = String(sym).replace(/_PERP$/, ''), u = units(b), c = u > 1 ? b.slice(String(u).length) : b;
    if (!/^[A-Z0-9]{1,16}$/.test(b)) return null;
    if (ix.s[b]) return [b, 1]; if (ix.s[c]) return [c, u]; if (ix.s['1000' + c]) return ['1000' + c, u / 1000]; return null;
  }
  /* like storeRows: at least `need` rows before `before`, whole files, newest first */
  function bankRows(sym, sec, need, before) {
    return bankIndex(!before).then(function (ix) {
      var B = bankOf(ix, sym), tf = BTF[sec], e = B && tf && ix.s[B[0]][tf]; if (!e) throw new Error('not in the bank');
      var hi = before ? Math.min(e[1], before - 1) : e[1], end = { rows: [], done: true, last: e[1] }; if (hi < e[0]) return end;
      var keys = sChunks(tf, e[0], hi), i = keys.length, got = [], k = B[1];
      function next() {
        if (i <= 0 || got.length >= need) return { rows: got, done: i <= 0, last: e[1] + sec };
        var n = keys[--i];
        return getJSON(BANK + B[0] + '/' + tf + '/' + n + '.json?v=' + e[1], 15000).catch(function (x) { if (x && x.status === 404) return []; throw x; }).then(function (a) {     /* a month without a trade has no file */
          got = (Array.isArray(a) ? a : []).filter(function (x) { return x && x[0] <= hi && x[4] > 0; }).map(function (x) {
            return { t: x[0], o: x[1] * k, h: x[2] * k, l: x[3] * k, c: x[4] * k, v: x[5] / k, tb: x[6] / k };
          }).concat(got); return next();
        });
      }
      return next();
    });
  }
  P.bankRows = bankRows;
  /* the same letters can be another coin elsewhere: a price far from the last one known here is not taken */
  function sameCoin(sym, c) {
    var K = P._keep; if (!K || !K.known) return Promise.resolve();
    return K.load().then(function () { var k = K.known(sym), r = k && k[0] > 0 ? c / k[0] : 1; if (!(r > 0.4 && r < 2.5)) throw new Error('another coin'); });
  }
  P._sameCoin = sameCoin;

  /* ---------------------------------------------------------------- a feed: one symbol + timeframe, shared by every chart that shows it */
  var feeds = {};
  function Feed(sym, tf, ex) {
    this.ex = EX[ex] && ex !== 'binance' ? ex : null;
    this.key = sym + '|' + tf.id + (this.ex ? '|' + this.ex : ''); this.sym = sym; this.tf = tf; this.tf0 = tf; this.base = []; this.bars = [];
    this.state = 'load'; this.src = null; this.at = null; this.err = null; this.full = false; this.busy = false;
    this.subs = []; this.refs = 0; this.poller = null; this.dead = false;
    var self = this;
    this.lastWs = 0;
    this.onK = function (d) {
      var k = d && d.k; if (!k) return;
      self.lastWs = Date.now();
      if (self.poller && self.src === 'binance') { clearInterval(self.poller); self.poller = null; }
      var tk = { t: Math.floor(k.t / 1000), o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v }; if (k.V != null && isFinite(+k.V)) tk.tb = +k.V; self.tick(tk, !!k.x);
    };
  }
  Feed.prototype.tell = function (what, x) { var s = this; this.subs.slice().forEach(function (f) { try { f(what, s, x); } catch (e) { if (window.console) console.error(e); } }); };
  Feed.prototype.rebuild = function () {
    if (this.base.length > MAXBASE) this.base = this.base.slice(-MAXBASE);
    var bars = aggregate(this.base, this.tf);
    /* the oldest bucket is incomplete when history starts inside it: drop it rather than show a short bar */
    if (this.tf.ratio > 1 && bars.length && this.base.length && this.base[0].t !== bars[0].t && !this.full) bars.shift();
    this.bars = bars;
  };
  Feed.prototype.tick = function (b, closed) {
    if (this.dead || !(b.c > 0)) return;
    var B = this.base, n = B.length, last = n ? B[n - 1] : null;
    if (last && b.t < last.t) return;
    if (last && last.t === b.t) B[n - 1] = b; else B.push(b);
    var tf = this.tf, k = bucket(b.t, tf), bars = this.bars, lb = bars[bars.length - 1], nb;
    if (tf.ratio === 1) { nb = { t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v }; if (b.tb != null) nb.tb = b.tb; }
    else {
      nb = null;
      for (var i = B.length - 1; i >= 0 && B[i].t >= k; i--) {
        var x = B[i];
        if (!nb) { nb = { t: k, o: x.o, h: x.h, l: x.l, c: x.c, v: x.v }; if (x.tb != null) nb.tb = x.tb; }
        else { nb.o = x.o; if (x.h > nb.h) nb.h = x.h; if (x.l < nb.l) nb.l = x.l; nb.v += x.v; if (nb.tb != null) nb.tb = x.tb != null ? nb.tb + x.tb : undefined; }
      }
    }
    var isNew = !lb || nb.t > lb.t;
    if (lb && lb.t === nb.t) bars[bars.length - 1] = nb; else if (isNew) bars.push(nb);
    if (this.state !== 'live' && this.src === 'binance' && W.up) { this.state = 'live'; this.tell('state'); }
    this.at = Date.now();
    this.tell('tick', { bar: nb, isNew: isNew, closed: closed && nb.t + tf.sec <= b.t + (NATIVE[tf.base] || 1) });
  };
  Feed.prototype.stream = function () {
    if (this.dead || this.streaming || this.ex) return;
    if (P.saver || !('WebSocket' in window)) return this.poll('binance');
    this.streaming = bsym(this.sym).toLowerCase() + '@kline_' + this.tf.base;
    this.streamAt = Date.now();
    wsSub(this.streaming, this.onK);
    if (this.src === 'binance') { this.state = W.up ? 'live' : 'wait'; this.tell('state'); }
  };
  Feed.prototype.unstream = function () { if (this.streaming) { wsUnsub(this.streaming, this.onK); this.streaming = null; } };
  Feed.prototype.poll = function (src) {
    var self = this; clearInterval(this.poller);
    var tf = this.tf, every = P.saver ? 30000 : 10000;
    this.state = 'poll'; this.tell('state');
    function once() {
      if (self.dead || document.hidden) return;
      var p = src === 'okx' ? okxCandles(self.sym, OKXBAR[self.obase], 3) : klines(self.sym, tf.base, Math.min(1000, tf.ratio + 2));
      p.then(function (rows) { rows.forEach(function (r) { self.tick(r, false); }); self.at = Date.now(); }, function () { });
    }
    this.poller = setInterval(once, every);
  };
  /* candles from the exchange the visitor picked: one request, then a poll; no websocket */
  Feed.prototype.fromEx = function () {
    var self = this, tf = this.tf, id = this.ex, E = EX[id], bsec = exBase(id, tf);
    if (!E || !bsec) return Promise.reject(new Error(id + ': no such bar length'));
    var btf = { id: tf.id, sec: tf.sec, base: 'x' + bsec, ratio: tf.sec / bsec, u: tf.u, n: tf.n, mon: tf.u === 'M' ? tf.n : undefined };
    return ifUp(id, function () { return E.get(self.sym, bsec, E.max || 300); }).then(function (rows) {
      if (!rows || !rows.length) throw new Error('empty');
      self.tf = btf; self.exSec = bsec; self.base = merge([], rows); self.src = id; self.err = null; self.at = Date.now();
      self.full = E.back === false; self.rebuild(); self.tell('reset'); self.exPoll();
    });
  };
  Feed.prototype.exPoll = function () {
    var self = this, E = EX[this.ex]; clearInterval(this.poller);
    if (E.snap) return this.bankPoll(E);
    this.state = 'poll'; this.tell('state');
    this.poller = setInterval(function () {
      if (self.dead || document.hidden) return;
      E.get(self.sym, self.exSec, 3).then(function (rows) { rows.forEach(function (r) { self.tick(r, false); }); self.at = Date.now(); self.tell('state'); }, function () { });
    }, P.saver ? 30000 : 10000);
  };
  /* the bank: marked as a copy with the time it reaches to, and looked at again every ten minutes */
  Feed.prototype.bankPoll = function (E) {
    var self = this, B = this.base; clearInterval(this.poller);
    this.state = 'snap'; this.at = (B.length ? B[B.length - 1].t + this.exSec : 0) * 1000; this.tell('state');
    this.poller = setInterval(function () {
      if (self.dead || document.hidden) return;
      if (self.alt) { forget('binance'); reach('binance').then(function (up) { if (up && !self.dead && self.alt) { clearInterval(self.poller); self.start(); } }); }
      E.get(self.sym, self.exSec, 3).then(function (rows) {
        if (self.dead || !rows.length) return; rows.slice(-48).forEach(function (r) { self.tick(r, false); });
        self.state = 'snap'; self.at = (rows[rows.length - 1].t + self.exSec) * 1000; self.tell('state');
      }, function () { });
    }, 6e5);
  };
  Feed.prototype.start = function () {
    var self = this, tf = this.tf;
    this.state = 'load'; this.tell('state'); this.exFresh = false; this.alt = false;
    if (!this.ex && this.tf0) { tf = this.tf = this.tf0; clearInterval(this.poller); }
    if (this.ex) return this.fromEx().catch(function (e) {
      /* a remembered "unreachable" may be stale: ask the exchange itself once more before giving up */
      if (!self.exFresh && /unreachable/.test(String(e && e.message))) { self.exFresh = true; forget(self.ex); return self.fromEx(); }
      throw e;
    }).catch(function (e) {
      self.exFresh = false; forget(self.ex);
      self.err = 'exdown'; self.exErr = e; self.state = 'error'; self.tell('state');
      clearTimeout(self.retryT); self.retryT = setTimeout(function () { if (!self.dead && self.refs) self.start(); }, 30000);
    });
    reach('okx');                       /* probe the fallback at the same time, so a dead Binance costs one wait, not two */
    this.stored = false;
    if (SBASE[tf.base]) return this.fromStore().catch(function () { return self.fromLive(); });
    return this.fromLive();
  };
  Feed.prototype.fromStore = function () {
    var self = this, tf = this.tf, sec = NATIVE[tf.base];
    return storeRows(this.sym, tf.base, tf.ratio === 1 ? 1000 : Math.min(6000, 600 * tf.ratio), null).then(function (S) {
      if (!S.rows.length || self.dead) throw new Error('empty');
      /* the newest stored candle may have been saved while it was still open: drop it, the exchange sends it whole
         (it showed a stale price for a moment, Omid Dabbaghchi Mokri) */
      if (S.rows.length > 1) S.rows = S.rows.slice(0, -1);
      self.base = S.rows; self.stored = true; self.full = S.done; self.err = null; self.src = 'store';
      self.rebuild(); self.tell('reset');
      var from = S.rows[S.rows.length - 1].t + sec;
      /* the newest candles, after the last stored one: Binance, then OKX, then the site's 15-minute snapshot */
      return ifUp('binance', function () {
        return klines(self.sym, tf.base, 1000, from * 1000).then(function (r) {
          if (r.length < 1000) return r;
          return klines(self.sym, tf.base, 1000, (r[r.length - 1].t + sec) * 1000).then(function (r2) { return r.concat(r2); });
        });
      }).then(function (rows) {
        if (self.dead) return;
        self.base = merge(self.base, rows); self.src = 'binance'; self.at = Date.now();
        self.rebuild(); self.tell('reset'); self.stream();
      }).catch(function () {
        var ob = OKXBAR[tf.base]; if (!ob) throw new Error('no okx bar');
        return ifUp('okx', function () { return okxCandles(self.sym, ob, 300); }).then(function (rows) {
          if (self.dead) return;
          self.obase = tf.base; self.base = merge(self.base, rows.filter(function (b) { return b.t >= from; })); self.src = 'okx'; self.at = Date.now();
          self.rebuild(); self.tell('reset'); self.poll('okx');
        });
      }).catch(function () {
        var sec0 = NATIVE[tf.base];
        function alt(i) {
          if (i >= ALT.length || XQ_RE.test(self.sym)) return Promise.reject(new Error('no alt'));
          var id = ALT[i], E = EX[id];
          if (!E || !E.get || E.snap || (E.nat || []).indexOf(sec0) < 0) return alt(i + 1);      /* the bank is never joined to Binance's stored candles */
          return ifUp(id, function () { return E.get(self.sym, sec0, E.max || 300); }).then(function (rows) {
            rows = (rows || []).filter(function (b) { return b.t >= from; });
            if (!rows.length) throw new Error('empty');
            if (self.dead) return;
            self.base = merge(self.base, rows); self.src = id; self.at = Date.now();
            self.rebuild(); self.tell('reset');
            clearInterval(self.poller); self.state = 'poll'; self.tell('state');
            var n = 0;
            self.poller = setInterval(function () {
              if (self.dead || document.hidden) return;
              if (++n % 12 === 0) { forget('binance'); reach('binance').then(function (up) { if (up && !self.dead && self.src === id) self.start(); }); return; }
              E.get(self.sym, sec0, 3).then(function (r) { r.forEach(function (b) { self.tick(b, false); }); self.at = Date.now(); }, function () { });
            }, P.saver ? 30000 : 10000);
          }, function () { return alt(i + 1); });
        }
        return alt(0);
      }).catch(function () {
        return getJSON('/data/candles/' + self.sym + '_' + tf.base + '.json?v=' + Math.floor(Date.now() / 3e5)).then(function (j) {
          var a = j && j.s && j.s[self.sym] && j.s[self.sym][tf.base]; return { a: Array.isArray(a) ? a : [], t: j && j.t };
        }, function () { return { a: [] }; }).then(function (x) {
          if (self.dead) return;
          var add = x.a.filter(function (r) { return r[0] >= from && r[4] > 0; }).map(function (r) { return { t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], v: r[5] }; });
          self.base = merge(self.base, add); self.src = 'site'; self.state = 'snap';
          self.at = add.length && x.t ? Date.parse(x.t) : S.last * 1000;
          self.rebuild(); self.tell('reset'); self.tell('state');
        });
      });
    });
  };
  Feed.prototype.fromLive = function () {
    var self = this, tf = this.tf;
    var bm = NATIVE[tf.base] * 1000, pages = tf.ratio === 1 ? 1 : tf.dec ? Math.min(24, Math.ceil(300 * tf.ratio / 1000)) : Math.min(6, Math.ceil(600 * tf.ratio / 1000));
    var end = Math.floor(Date.now() / bm) * bm + bm;
    return ifUp('binance', function () {
      var reqs = [];
      if (pages === 1) reqs.push(klines(self.sym, tf.base, 1000));
      else for (var k = 0; k < pages; k++) reqs.push(klines(self.sym, tf.base, 1000, end - (k + 1) * 1000 * bm, end - k * 1000 * bm - 1));
      return Promise.all(reqs);
    }).then(function (rs) {
      var all = []; rs.forEach(function (r) { all = all.concat(r); });
      if (!all.length) throw new Error('empty');
      self.base = merge([], all); self.src = 'binance'; self.err = null; self.at = Date.now();
      self.rebuild(); self.tell('reset'); self.stream();
    }).catch(function (e) {
      self.binanceErr = e;
      return self.fromOkx().catch(function () { return self.fromAlt(0); }).catch(function () { return self.fromSite(); }).catch(function () {
        self.state = 'error'; self.err = 'nodata'; self.tell('state'); forget('binance'); forget('okx');
        clearTimeout(self.retryT); self.retryT = setTimeout(function () { if (!self.dead && self.refs) self.start(); }, 30000);
      });
    });
  };
  Feed.prototype.fromOkx = function () {
    var self = this, tf = this.tf;
    if (tf.sec < 60) return Promise.reject(new Error('no seconds on okx'));
    var ob = null; for (var b in OKXBAR) if (NATIVE[b] <= tf.sec && tf.sec % NATIVE[b] === 0 && (!ob || NATIVE[b] > NATIVE[ob])) ob = b;
    if (!ob) return Promise.reject(new Error('no okx bar'));
    this.obase = ob;
    var otf = { id: tf.id, sec: tf.sec, base: ob, ratio: tf.sec / NATIVE[ob], u: tf.u, n: tf.n, mon: tf.u === 'M' ? tf.n : undefined };
    return ifUp('okx', function () { return okxCandles(self.sym, OKXBAR[ob], 300); }).then(function (rows) {
      if (!rows.length) throw new Error('empty');
      self.tf = otf; self.base = rows; self.src = 'okx'; self.rebuild(); self.tell('reset'); self.poll('okx');
    });
  };
  Feed.prototype.fromSite = function () {
    var self = this;
    return getJSON('/data/candles/' + this.sym + '_' + this.tf.id + '.json?v=' + Math.floor(Date.now() / 3e5)).then(function (j) {
      var a = j && j.s && j.s[self.sym] && j.s[self.sym][self.tf.id]; if (!a || !a.length) throw new Error('none');
      self.base = a.map(function (r) { return { t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], v: r[5] }; });
      self.src = 'site'; self.state = 'snap'; self.at = j.t ? Date.parse(j.t) : null; self.full = true; self.rebuild(); self.tell('reset'); self.tell('state');
    });
  };
  /* when Binance and OKX both fail: Bybit, then Coinbase, then Kraken (owner 2026-12-16: the chart must always load).
     The candles are polled like a picked exchange's, and every two minutes Binance is asked again; once it answers,
     the chart goes back to it and its live stream. */
  var ALT = ['bybit', 'coinbase', 'kraken', 'hyper'];
  Feed.prototype.fromAlt = function (i) {
    var self = this, tf = this.tf;
    if (i >= ALT.length || XQ_RE.test(this.sym)) return Promise.reject(new Error('no alt'));
    var id = ALT[i], E = EX[id], bsec = E && exBase(id, tf);
    if (!E || !E.get || !bsec) return this.fromAlt(i + 1);
    return ifUp(id, function () { return E.get(self.sym, bsec, E.max || 300); }).then(function (rows) {
      if (!rows || !rows.length) throw new Error('empty');
      return E.snap ? sameCoin(self.sym, rows[rows.length - 1].c).then(function () { return rows; }) : rows;
    }).then(function (rows) {
      if (self.dead) return;
      self.tf = { id: tf.id, sec: tf.sec, base: 'x' + bsec, ratio: tf.sec / bsec, u: tf.u, n: tf.n, mon: tf.u === 'M' ? tf.n : undefined };
      self.exSec = bsec; self.alt = true; self.base = merge([], rows); self.src = id; self.err = null; self.at = Date.now();
      self.full = E.back === false; self.rebuild(); self.tell('reset');
      if (E.snap) return self.bankPoll(E);
      clearInterval(self.poller); self.state = 'poll'; self.tell('state');
      var n = 0;
      self.poller = setInterval(function () {
        if (self.dead || document.hidden) return;
        if (++n % 12 === 0) { forget('binance'); reach('binance').then(function (up) { if (up && !self.dead && self.alt) { clearInterval(self.poller); self.start(); } }); return; }
        E.get(self.sym, bsec, 3).then(function (r) { r.forEach(function (b) { self.tick(b, false); }); self.at = Date.now(); }, function () { });
      }, P.saver ? 30000 : 10000);
    }, function () { return self.fromAlt(i + 1); });
  };
  /* older history when the user scrolls back */
  Feed.prototype.more = function () {
    var self = this, tf = this.tf;
    if (this.ex || this.alt) {
      var E = EX[this.ex || this.src];
      if (this.busy || this.full || !E.get || E.back === false || !this.base.length || this.base.length >= MAXBASE) return Promise.resolve(false);
      this.busy = true;
      return E.get(this.sym, this.exSec, E.max || 300, this.base[0].t * 1000 - 1).then(function (rows) {
        self.busy = false;
        var got = (rows || []).filter(function (b) { return b.t < self.base[0].t; });
        if (!got.length) { self.full = true; return false; }
        self.base = merge(self.base, got); self.rebuild(); self.tell('more'); return true;
      }, function () { self.busy = false; return false; });
    }
    if (this.stored && !this.busy && !this.full && this.base.length && this.base.length < MAXBASE && this.bars.length < MAXBARS) {
      this.busy = true;
      return storeRows(this.sym, tf.base, tf.ratio === 1 ? 1000 : Math.min(3000, 300 * tf.ratio), this.base[0].t).then(function (S) {
        self.busy = false;
        if (!S.rows.length) { self.full = true; return false; }
        var before = self.bars.length;
        self.base = merge(self.base, S.rows); if (S.done) self.full = true;
        self.rebuild(); self.tell('more', self.bars.length - before); return true;
      }, function () { self.busy = false; self.stored = false; return self.more(); });
    }
    if (this.busy || this.full || this.src !== 'binance' || !this.base.length || this.base.length >= MAXBASE || this.bars.length >= MAXBARS) return Promise.resolve(false);
    this.busy = true;
    var bm = NATIVE[tf.base] * 1000, first = this.base[0].t * 1000, pages = tf.ratio === 1 ? 1 : Math.min(3, Math.ceil(300 * tf.ratio / 1000)), reqs = [];
    for (var k = 0; k < pages; k++) reqs.push(klines(this.sym, tf.base, 1000, tf.ratio === 1 ? null : first - (k + 1) * 1000 * bm, first - k * 1000 * bm - 1));
    return Promise.all(reqs).then(function (rs) {
      var all = []; rs.forEach(function (r) { all = all.concat(r); });
      self.busy = false;
      if (!all.length) { self.full = true; return false; }
      var before = self.bars.length;
      self.base = merge(self.base, all);
      if ((tf.ratio === 1 && all.length < 999) || all.length < 10) self.full = true;
      self.rebuild(); self.tell('more', self.bars.length - before);
      return true;
    }, function () { self.busy = false; return false; });
  };
  /* after a dropped connection or a hidden tab: fetch what was missed */
  Feed.prototype.catchup = function () {
    var self = this, tf = this.tf;
    if (this.src !== 'binance' || !this.base.length || this.dead) return;
    var bm = NATIVE[tf.base] * 1000, from = this.base[this.base.length - 1].t * 1000, gap = Math.ceil((Date.now() - from) / bm) + 1;
    if (gap > 1000 * 3) return this.start();
    var pages = Math.ceil(gap / 1000), reqs = [];
    for (var k = 0; k < pages; k++) reqs.push(klines(this.sym, tf.base, 1000, from + k * 1000 * bm));
    Promise.all(reqs).then(function (rs) {
      var all = []; rs.forEach(function (r) { all = all.concat(r); });
      self.base = merge(self.base, all); self.rebuild(); self.tell('reset');
    }, function () { });
  };
  Feed.prototype.stop = function () {
    this.dead = true; this.unstream(); clearInterval(this.poller); clearTimeout(this.retryT); delete feeds[this.key];
  };

  setInterval(function () {
    var now = Date.now();
    Object.keys(feeds).forEach(function (k) {
      var F = feeds[k]; if (F.dead || F.src !== 'binance' || !F.streaming || F.poller || document.hidden) return;
      var quiet = F.tf.sec < 60 ? 20000 : 60000;
      if (now - Math.max(F.lastWs, F.streamAt || 0) > quiet) F.poll('binance');
    });
  }, 5000);

  /* subscribe(sym, tf, fn) -> unsubscribe function. fn(what, feed, x): what = reset | tick | more | state */
  P.feed = function (sym, tfId, fn, ex) {
    var tf = parseTF(tfId); if (!tf || tf.tick) return null;      /* tick bars come from a market's own trades (bits.js) */
    ex = EX[ex] && ex !== 'binance' ? ex : null;
    var key = sym + '|' + tf.id + (ex ? '|' + ex : ''), F = feeds[key];
    if (!F) { F = feeds[key] = new Feed(sym, tf, ex); F.start(); }
    clearTimeout(F.killT);
    F.subs.push(fn); F.refs++;
    if (F.bars.length) setTimeout(function () { if (F.subs.indexOf(fn) >= 0) fn('reset', F); }, 0);
    return { feed: F, off: function () {
      var i = F.subs.indexOf(fn); if (i < 0) return;
      F.subs.splice(i, 1);
      if (--F.refs <= 0) F.killT = setTimeout(function () { if (F.refs <= 0) F.stop(); }, 20000);
    } };
  };
  P.feeds = feeds;

  /* ---------------------------------------------------------------- 24 h tickers for the watchlist and alerts */
  var TK = { d: {}, subs: [], fns: {}, poller: null, want: {} };
  /* The change shown in lists is measured from the open of the current UTC day, as TradingView measures it for
     Binance, not over the last 24 hours. DAY holds each symbol's day open, high and low; the live stream only
     carries 24-hour figures, so its ticks are folded into the day's numbers (Omid Dabbaghchi Mokri). */
  var DAY = {}, DAYQ = {}, DAYT = null;
  function dayStart() { var n = Date.now(); return n - n % 864e5; }
  function dayAsk(sym) {
    DAYQ[sym] = 1; if (DAYT) return;
    DAYT = setTimeout(function () { var l = Object.keys(DAYQ); DAYQ = {}; DAYT = null; tkRest(l.slice(0, 100)); }, 1500);
  }
  function tkTell(sym) { TK.subs.slice().forEach(function (f) { try { f(sym, TK.d[sym]); } catch (e) { } }); }
  /* t: when the price was made (ms; now when the source does not say), kept: a stored price, not one just read. An older
     price never takes the place of a newer one (Omid Dabbaghchi Mokri) */
  function tkPut(sym, o) {
    var c = +o.c, op = +o.o, now = Date.now(), t = o.t > 0 ? Math.min(+o.t, now) : now, was = TK.d[sym];
    if (!(c > 0)) return;
    /* an older price never takes a newer one's place, read now or kept (tgju's list sometimes answers with the day
       before); a kept price takes a read one's place only when nothing has been read for ten minutes */
    if (was && was.t > t + 1000 && was.t <= now) return;
    if (was && o.kept && !was.kept && now - was.at < 6e5) return;
    if (!o.src) {
      var D = DAY[sym];
      if (D && D.t === dayStart()) { op = D.o; D.h = Math.max(D.h, c); D.l = Math.min(D.l, c); o = { c: c, o: op, h: D.h, l: D.l, q: o.q, day: 1 }; }
      else if (!D || !D.ask || Date.now() - D.ask > 6e4) { DAY[sym] = D = D || {}; D.ask = Date.now(); dayAsk(sym); }
    }
    var prev = TK.d[sym];
    TK.d[sym] = { c: c, o: op, h: +o.h, l: +o.l, q: +o.q, chg: op > 0 ? (c / op - 1) * 100 : null, at: Date.now(), prev: prev ? prev.c : null, src: o.src || 'binance', t: t, kept: !!o.kept, fall: !!o.fall, day: !!o.day };   /* day: its change counts from the start of the UTC day, else from 24 hours ago */
    tkTell(sym);
  }
  /* one name Binance no longer trades makes it refuse the whole list (400): the list is halved until that name is alone,
     and it is left out for an hour, so one dead coin never empties every row (Omid Dabbaghchi Mokri) */
  var TKBAD = {};
  function tkAsk(syms) {
    var q = encodeURIComponent(JSON.stringify(syms.map(bsym))), u = API + 'ticker/tradingDay?type=MINI&timeZone=0&symbols=' + q;
    return getJSON(u).then(function (a) {
      (a || []).forEach(function (x) { var s = TKBACK[x.symbol]; if (s && +x.openPrice > 0) DAY[s] = { t: +x.openTime, o: +x.openPrice, h: +x.highPrice, l: +x.lowPrice }; });
      return a;
    }).catch(function (e) {
      if (e && e.status === 400) {
        if (syms.length < 2) { TKBAD[syms[0]] = Date.now(); return []; }
        var m = syms.length >> 1; return Promise.all([tkAsk(syms.slice(0, m)), tkAsk(syms.slice(m))]).then(function (r) { return r[0].concat(r[1]); });
      }
      return getJSON(API + 'ticker/24hr?type=MINI&symbols=' + q);
    });
  }
  var TKBACK = {};
  function tkRest(syms) {
    var all = syms; syms = syms.filter(function (s) { return !(TKBAD[s] > Date.now() - 36e5); });
    if (all.length > syms.length && P._tkFall) P._tkFall(all.filter(function (s) { return TKBAD[s]; }));
    if (!syms.length) return Promise.resolve();
    syms.forEach(function (s) { TKBACK[bsym(s)] = s; });
    return ifUp('binance', function () { return tkAsk(syms); }).then(function (a) {
      if (!Array.isArray(a)) throw new Error('bad');
      var got = {}; a.forEach(function (x) { got[x.symbol] = 1; });
      var left = syms.filter(function (s) { return !got[bsym(s)]; }); if (left.length && P._tkFall) P._tkFall(left);      /* an answer with holes in it, or an empty one */
      a.forEach(function (x) { tkPut(TKBACK[x.symbol] || x.symbol.replace(/USDT$/, ''), { c: x.lastPrice, o: x.openPrice, h: x.highPrice, l: x.lowPrice, q: x.quoteVolume }); });
    }).catch(function () { if (P._tkFall) P._tkFall(syms); });       /* keep.js: another exchange, else the last price known */
  }
  P._tkPut = tkPut; P._tkRest = tkRest;           /* markets.js feeds toman prices through the same table */
  P.tickers = {
    d: TK.d,
    on: function (f) { TK.subs.push(f); return function () { var i = TK.subs.indexOf(f); if (i >= 0) TK.subs.splice(i, 1); }; },
    /* the set of symbols to keep live; replaces the previous set */
    watch: function (syms) {
      var next = {}; syms.forEach(function (s) { next[s] = 1; });
      var add = syms.filter(function (s) { return !TK.want[s]; });
      Object.keys(TK.want).forEach(function (s) { if (!next[s]) { wsUnsub(bsym(s).toLowerCase() + '@miniTicker', TK.fns[s]); delete TK.fns[s]; } });
      TK.want = next;
      add.forEach(function (s) {
        TK.fns[s] = function (d) { tkPut(s, d); };
        if (!P.saver) wsSub(bsym(s).toLowerCase() + '@miniTicker', TK.fns[s]);
      });
      if (add.length) tkRest(add.slice(0, 100));
      clearInterval(TK.poller);
      TK.poller = setInterval(function () { if (!document.hidden && (P.saver || !W.up)) tkRest(Object.keys(TK.want).slice(0, 100)); }, P.saver ? 60000 : 15000);
    }
  };

  /* coins Omid asked to keep off /market: they are in no list, search or watchlist (Dec 16: XAI, mistaken for gold XAU) */
  var HIDE_COINS = { XAI: 1 };
  /* ---------------------------------------------------------------- lists that come from the network
     One failed or slow request must never empty a list for as long as the tab stays open (2026-12-25: the logo list failed
     once and every Binance coin left the search). So: what was loaded last is used at once, the request is tried again
     until it answers, and whoever shows the list is told when a better one is in (P.onLists). Omid Dabbaghchi Mokri */
  var LWAIT = [2, 5, 15, 45, 120, 300], LON = [], LT = 0, LLATE = 0;
  function within(p, ms) { return new Promise(function (ok, no) { var t = setTimeout(function () { no(new Error('slow')); }, ms); p.then(function (v) { clearTimeout(t); ok(v); }, function (e) { clearTimeout(t); no(e); }); }); }
  function later(n, fn) { setTimeout(function go() { if (document.hidden) return void setTimeout(go, 5000); fn(); }, LWAIT[Math.min(n, LWAIT.length - 1)] * 1000); }
  P.onLists = function (fn) { LON.push(fn); return function () { LON = LON.filter(function (f) { return f !== fn; }); }; };
  function listsNew() { clearTimeout(LT); LT = setTimeout(function () { LON.slice().forEach(function (f) { try { f(); } catch (e) { } }); }, 60); }
  P.listsLate = function () { return LLATE > 0 || !P._logoFresh; };      /* true while a list still waits for its source */
  /* live(): the list from its source; fall(): what to show when it fails or takes more than 4 seconds; reset(): forget
     the shown list, called once the source has answered after all */
  P.listOr = function (live, fall, reset) {
    return new Promise(function (ok) {
      var done = false, n = 0;
      function use() { if (done) return; done = true; LLATE++; Promise.resolve().then(fall).then(ok, function () { ok([]); }); }
      var t = setTimeout(use, 4000);
      (function go() {
        var p; try { p = live(); } catch (e) { p = Promise.reject(e); }
        within(p, 20000).then(function (l) { clearTimeout(t); if (!done) { done = true; ok(l); } else { LLATE--; reset(); listsNew(); } }, function () { clearTimeout(t); use(); later(n++, go); });
      })();
    });
  };

  /* ---------------------------------------------------------------- the symbol universe: every coin with its own logo that Binance lists against USDT */
  /* the biggest coins, for the one case that neither Binance nor the site's own market file answers */
  var TOPC = 'BTC ETH SOL BNB XRP DOGE ADA AVAX LINK DOT TRX LTC NEAR SUI APT ARB OP PEPE SHIB UNI ATOM ZEC AAVE TAO XLM HBAR BCH ALGO FET INJ'.split(' ');
  var PXM = null;                                       /* what Binance trades: { t, s: coins against USDT, x: pairs against BTC, ETH, BNB } */
  function pxKept() { var c = PXM || P.store.get('ek_pro_px', null); return c && Array.isArray(c.s) && c.s.length && Array.isArray(c.x) ? c : null; }
  function pxLive() {
    return ifUp('binance', function () { return getJSON(API + 'ticker/price', 15000); }).then(function (a) {
      var s = a.filter(function (x) { return /USDT$/.test(x.symbol); }).map(function (x) { return x.symbol.slice(0, -4); });
      var xq = a.map(function (x) { var m = /^([A-Z0-9]{1,12})(BTC|ETH|BNB)$/.exec(x.symbol); return m && +x.price > 0 ? m[1] + '_' + m[2] : null; }).filter(Boolean);
      if (!s.length) throw new Error('empty');
      PXM = { t: Date.now(), s: s, x: xq }; P.store.set('ek_pro_px', PXM); return PXM;
    });
  }
  P.universe = function () {
    if (P._uni) return P._uni;
    var kept = pxKept();
    var px = kept && kept.t > Date.now() - 864e5 ? Promise.resolve(kept) : P.listOr(pxLive, function () { return pxKept(); }, function () { P._uni = null; });
    P._uni = Promise.all([P.logos(), px, within(getJSON('/data/market.json?v=' + Math.floor(Date.now() / 3e5)), 6000).catch(function () { return null; })]).then(function (r) {
      var logos = Array.from(r[0]), av = r[1] && r[1].s ? r[1] : null, mk = r[2], rank = {};
      ((mk && mk.coins) || []).forEach(function (c, i) { rank[c.coin] = i; });
      if (!Object.keys(rank).length) TOPC.forEach(function (c, i) { rank[c] = i; });
      var set = av ? new Set(av.s) : new Set(Object.keys(rank));
      var list = logos.filter(function (c) { return set.has(c); });
      list.sort(function (a, b) { return (rank[a] == null ? 999 : rank[a]) - (rank[b] == null ? 999 : rank[b]) || (a < b ? -1 : 1); });
      /* pairs against BTC, ETH and BNB that Binance trades now, for coins with a logo, in the same order as the coins */
      var pos = {}; list.forEach(function (c, i) { pos[c] = i; });
      P.xqList = (av ? av.x : []).filter(function (x) { var b = x.split('_')[0]; return pos[b] != null; })
        .sort(function (a, b) { var A = a.split('_'), B = b.split('_'), qo = { BTC: 0, ETH: 1, BNB: 2 }; return pos[A[0]] - pos[B[0]] || qo[A[1]] - qo[B[1]]; });
      return list;
    });
    return P._uni;
  };

  /* the coins the site has its own logo for: a coin is never shown without it (site rule). P.logos() always has a list: the
     site's own file, and until that answers (2.5 s) the list this browser kept last time, or the one written here.
     P.logosFresh is settled only by the file itself: what clears charts and alerts of coins without a logo waits for it. */
  var LOGO0 = '0G 1000CAT 1000CHEEMS 1000SATS 1INCH 1MBABYDOGE 2Z A A7A5 AAOIB AAPLB AAVE ACE ACH ACM ACT ADA ADBEB ADI ADX AERO AEVO AGLD AGPUB AI AIOZ AIXBT AKE AKT ALABB ALFW ALGO ALICE ALLO ALPINE ALT AMATB AMCB AMDB AMP AMZNB ANIME ANKR ANTB ANVL APE APEPE API3 APPB APT APXUSD APYUSD AR ARB ARK ARKM ARMB ARPA ARTYB ASMLB ASR ASTER ASTR ASTSB AT ATM ATOM AUCTION AUDIO AUSD AUTO AVA AVAX AVGOB AVNT AVUSD AWE AXL AXS AXTIB AXYC B BABAB BABY BANANA BANANAS31 BAND BANK BAR BARD BAT BB BBB BC BCH BDX BEAM BEAMX BEB BEL BERA BFUSD BGB BICO BIGTIME BIO BLUR BMNRB BMT BNB BNCB BNSOL BNT BOME BONK BORG BOTB BP BR BREV BRKBB BSPB BSV BTC BTSE BTT BTTC BTW BUIDL BYDB C C98 CAKE CAP CARDS CASH CASINO CATI CBRSB CC CELO CELR CETUS CFG CFX CGPT CHFAU CHIP CHR CHZ CITY CKB COCO COHRB COINB COMP COOKIE COSTB COTI COW CRCLB CRCLX CRDOB CRMB CRO CRV CRVUSD CRWDB CRWVB CRX CTK CTSI CVC CVX CYBER CYPHB DAI DASH DBR DCR DELLB DEXE DGAI DGB DIA DIEM DJTB DODO DOGE DOGS DOLO DOPE DOT DRAMB DRV DUSK DYDX DYM EDEN EDGE EDU EGLD EIGEN ENA ENJ ENS ENSO ERA ESP ETC ETH ETHFI EUL EUR EURC EURCV EURI EURSAFO EUTBL EVAA EWJB EWTB EWYB EWZB EWZSB F FARTCOIN FDUSD FET FF FIDA FIGHT FIL FLNCB FLOKI FLOW FLR FLUID FLUX FOGO FORM FRAX FRHCB FRXUSD FTT FUSD FWDIB G GAL GALA GAS GBPSAFO GEN GENIUS GEOD GEVB GHO GIGADEVB GIGGLE GLM GLMR GLWB GMEB GMT GMX GNO GOMINING GOOGLB GPROB GPS GRAM GRASS GRT GSB GT GTC GUN GUSD HAEDAL HASH HBAR HEI HEMI HIMSB HIVE HMSTR HNT HOLO HOME HOODB HOT HPEB HTX HUMA HYPE HYPER IBITB IBMB ICNT ICP ID IDOL IGVB ILV IMX INIT INJ INTCB INTWB IO IOST IOTA IOTX IQ IRENB IWMB JAAA JASMY JOE JPMB JPYC JPYSC JST JTO JUP JUV KAG KAIA KAITO KAS KAT KAU KAVA KCS KERNEL KGST KITE KMNO KNC KNTQ KOGE KORUB KSM KSTRB LA LAYER LAZIO LDO LEO LINEA LINK LISTA LIT LITEB LLYB LPT LQTY LSK LTC LUMIA LUNA LUNC M MAGIC MANA MANTA MANTRA MARSCOIN MASK MAV MBL MDBB ME MEGA MELIB MEME MET META METAB METIS MGLO MINA MINIMAXB MIRA MITO MMT MNT MON MORPHO MOVE MOVR MRNAB MRVLB MSFTB MSTRB MSTRX MTL MUB MUBARAK MUUB MVLLB MWC MX NBISB NEAR NEIRO NEO NES NEWT NEXO NFLXB NFT NIGHT NIL NMR NOKB NOM NOPAL NOT NPC NUB NVDAB NVDAX NXPC O OG OGN OHM OKB ONDO ONE ONG ONT ONYC OP OPEN OPG OPN ORCA ORCLB ORDI OSMO OUSD OUSG OZA OZO PARTI PAXG PC0000015 PC0000019 PC0000023 PC0000031 PC0000033 PC0000049 PC0000077 PC0000085 PC0000097 PDDB PEARL PENDLE PENGB PENGU PEOPLE PEPE PHA PI PIEVERSE PIXEL PLTRB PLUME PNUT POL POLYX PONS POPMARTB PORTAL PORTO POWR PREDICT PROM PROS PROVE PSG PUMP PUNDIX PYPLB PYTH PYUSD Q QCOMB QI QKC QNT QNTB QQQB QQQX QRL QTUM RAD RAIL RAIN RARE RAY RDDTB RE RED RENDER REQ RESOLV REUSD REZ RIF RITUAL RKLBB RLB RLC RLUSD ROBO RONIN ROSE RPL RSR RUNE RVN RWUSD S SAFO SAGA SAHARA SAND SANTOS SAPIEN SC SCR SECZB SEI SENT SFP SHAZB SHELL SHFL SHIB SIGN SKDDB SKHYB SKL SKUUB SKY SKYAI SLERF SLP SMCIB SMHB SN51 SNDKB SNX SNXXB SOFID SOL SOLV SOMI SOON SOPH SOSO SOXLB SOXSB SOXXB SPCXB SPCXX SPELL SPK SPX SPYB SPYX SQQQB SSV STABLE STAC STEEM STO STRAX STRCX STRK STX STXB SUI SUN SUPER SUSHI SXT SYN SYRUP T TAG TAO TEMO TENCENTB TFUEL THBILL THE THETA TIA TKO TLM TMFB TNSR TOWNS TQQQB TRAC TRB TREE TRUMP TRX TSLAB TSMB TST TTWOB TURBO TURTLE TUSD TUT TWT U UB ULTIMA UMA UNI USARB USAT USD0 USD1 USD3 USDA USDAI USDAT USDC USDD USDE USDEB USDF USDG USDGO USDS USDT USDY USELESS USTB USTBL USTC USUAL USX USYC UUSD UVXYB VANA VET VIRTUAL VSN VSTB VTHO VVV W WAL WAXP WBETH WBT WBTC WCT WDCB WEMIX WENB WIF WIN WLD WLFI WOO WTIC XAI XAUT XCN XDC XEC XIAOMIB XLM XMR XNO XPL XRP XTZ XUSD XVG XVS YB YELLOW YFI YGG YLDS YZY ZAMA ZBCN ZBT ZEC ZEN ZETA ZHIPUB ZHONGJIB ZIL ZK ZKC ZKP ZMB ZRO ZRX';
  function logoSet(a) { return new Set((Array.isArray(a) ? a : []).filter(function (c) { return typeof c === 'string' && c && !HIDE_COINS[c.toUpperCase()]; })); }
  var LGO = 0, LGR; P._logoFresh = false;
  P.logosFresh = new Promise(function (ok) { LGR = ok; });
  function logoTry(n) {
    within(getJSON('/data/logos/index.json' + (n ? '?r=' + n : ''), 15000), 20000).then(function (a) {
      var L = logoSet(a), old = P._logoSet; if (!L.size) throw new Error('empty');
      P._logoSet = L; P._logoFresh = true; P.store.set('ek_pro_logos', Array.from(L)); LGR(L);
      if (old && (old.size !== L.size || Array.from(L).some(function (c) { return !old.has(c); }))) { P._uni = null; listsNew(); }
    }).catch(function () { later(n, function () { logoTry(n + 1); }); });
  }
  P.logos = function () {
    if (!LGO) { LGO = 1; logoTry(0); }
    if (P._logoSet) return Promise.resolve(P._logoSet);
    return within(P.logosFresh, 2500).catch(function () {
      if (!P._logoSet) { var k = logoSet(P.store.get('ek_pro_logos', null)); P._logoSet = k.size ? k : logoSet(LOGO0.split(' ')); }
      return P._logoSet;
    });
  };

  /* a logo picture that did not load is asked for again, three times, instead of staying an empty place */
  document.addEventListener('error', function (e) {
    var m = e.target; if (!m || m.tagName !== 'IMG') return;
    var u = m.getAttribute('src') || '', q = /^(\/data\/logos\/[^?#]+\.png)(?:\?r=(\d))?$/.exec(u), n = q ? +(q[2] || 0) : 3; if (n >= 3) return;
    setTimeout(function () { if (m.isConnected && m.getAttribute('src') === u) m.src = q[1] + '?r=' + (n + 1); }, [1500, 5000, 15000][n]);
  }, true);

  /* ---------------------------------------------------------------- data saver and the hidden tab */
  var nc = navigator.connection || {};
  P.saverAuto = !!(nc.saveData || /(^|-)2g$/.test(nc.effectiveType || ''));
  P.setSaver = function (on) {
    P.saver = !!on;
    Object.keys(feeds).forEach(function (k) { var F = feeds[k]; if (F.src === 'binance') { F.unstream(); clearInterval(F.poller); F.stream(); } });
    if (on && W.ws) { try { W.ws.close(); } catch (e) { } }
    wsFlush();
    P.tickers.watch(Object.keys(TK.want));
  };
  var hiddenAt = 0;
  /* a tab left in the background stops streaming after a minute (visitors on metered Iranian connections pay for every
     byte); seen again, the socket reopens and every chart fills the gap from REST */
  var pauseT = 0;
  function wsPause() {
    if (!document.hidden) return;
    W.paused = true; var ws = W.ws; if (!ws) return;
    W.ws = null; W.live = {}; var was = W.up; W.up = false;
    try { ws.close(); } catch (e) { }
    if (was) W.on.forEach(function (f) { try { f('close'); } catch (e) { } });
  }
  P._wsPause = wsPause;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { hiddenAt = Date.now(); clearTimeout(pauseT); pauseT = setTimeout(wsPause, 60000); return; }
    clearTimeout(pauseT);
    if (W.paused) { W.paused = false; Object.keys(feeds).forEach(function (k) { feeds[k].streamAt = Date.now(); }); wsFlush(); }
    if (hiddenAt && Date.now() - hiddenAt > 60000) Object.keys(feeds).forEach(function (k) { feeds[k].catchup(); });
    hiddenAt = 0;
  });
  P.onWs(function (what) { if (what === 'open') Object.keys(feeds).forEach(function (k) { if (feeds[k].src === 'binance') feeds[k].catchup(); }); });

  /* ---------------------------------------------------------------- replay data: a window of history around a past moment */
  P.history = function (sym, tfId, startMs, endMs) {
    var tf = parseTF(tfId); if (!tf) return Promise.reject(new Error('tf'));
    var bm = NATIVE[tf.base] * 1000, need = Math.ceil((endMs - startMs) / bm), pages = Math.min(8, Math.max(1, Math.ceil(need / 1000))), reqs = [];
    for (var k = 0; k < pages; k++) reqs.push(klines(sym, tf.base, 1000, startMs + k * 1000 * bm, Math.min(endMs, startMs + (k + 1) * 1000 * bm - 1)));
    return Promise.all(reqs).then(function (rs) {
      var all = []; rs.forEach(function (r) { all = all.concat(r); });
      return aggregate(merge([], all), tf);
    });
  };

  /* the first bars a market ever had (Binance answers from the listing day when asked from time 0) */
  P.firstBars = function (sym, tfId) {
    var tf = parseTF(tfId); if (!tf) return Promise.reject(new Error('tf'));
    return klines(sym, tf.base, 1000, 1).then(function (rows) { return aggregate(merge([], rows), tf); });
  };
  P.parseTF = parseTF; P.aggregate = aggregate; P.bucket = bucket; P.NATIVE = NATIVE; P.getJSON = getJSON;
  /* price precision from the size of the price (Binance sends 8 decimals whatever the tick) */
  P.prec = function (p) { p = Math.abs(p); if (!(p > 0)) return 2; if (p >= 100) return 2; if (p >= 10) return 3; if (p >= 1) return 4; return Math.min(10, Math.ceil(-Math.log10(p)) + 3); };
  /* one writer for each number of decimals, kept: making it anew for every number was the largest single cost of sixteen
     charts under the mouse (Omid Dabbaghchi Mokri, 2026-12-26) */
  var NF = {};
  P.fmt = function (p, d) { if (p == null || !isFinite(p)) return '—'; d = d == null ? P.prec(p) : d; return (NF[d] || (NF[d] = new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }))).format(p); };
  P.fmtV = function (v) { if (v == null || !isFinite(v)) return '—'; var a = Math.abs(v); return a >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : a >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : v.toFixed(a >= 10 ? 0 : 2); };
})();
