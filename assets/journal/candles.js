/* Author: Omid Dabbaghchi Mokri. entekhab.net — /journal/: the candles of a trade, from its entry to 30 days after its exit.
   Read in the visitor's browser from public sources without a key: Binance spot, then Bybit's perpetuals; currency pairs, gold and
   silver from the site's own store, and from its store of perpetuals the big US shares, SPY and QQQ, oil, gas and copper; the
   US100 and US500 indices from Hyperliquid's list, where it has them. Minutes around the entry and the exit, hours in between; after
   the exit minutes for the first six hours, quarters of an hour for three days, hours to the thirtieth: three to five requests a trade. Kept in this browser (IndexedDB), so nothing is asked twice. Only the coin and the times leave the browser.
   A bar: [t (ms), open, high, low, close, length (ms)]. Test: node tests/test_journal_candles.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JXC = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var MIN = 6e4, HR = 36e5, DAY = 864e5, C = {}, NOPE = {};
  function fl(t, s) { return Math.floor(t / s) * s; } function ce(t, s) { return Math.ceil(t / s) * s; }
  /* which stretches to read, at which size */
  C.plan = function (t0, t1, now, fine) {
    var A = fl(t0, MIN), E = Math.max(t1, A + MIN), end = Math.min(now, t1 + 30 * DAY), S = [], push = function (len, a, b) { if (b > a) S.push([len, a, b]); }; fine = fine || MIN;
    if (fine >= HR) { push(HR, fl(t0, HR), end); return S; }
    var Q = 15 * MIN, W = ce(E, HR), M6 = Math.min(end, W + 6 * HR), D3 = Math.min(end, Math.max(W, M6) + 3 * DAY);
    if (fine > MIN) { M6 = W; A = fl(t0, fine); if (E - A <= 40 * DAY) push(fine, A, ce(E, HR)); else { push(fine, A, ce(A, HR)); push(HR, ce(A, HR), fl(E, HR)); push(fine, fl(E, HR), ce(E, HR)); } }
    else if (E - A <= 9 * HR) push(MIN, A, Math.max(W, M6)); else { push(MIN, A, ce(A, HR)); push(HR, ce(A, HR), fl(E, HR)); push(MIN, fl(E, HR), Math.max(W, M6)); }
    M6 = Math.max(W, M6); push(Q, M6, D3); push(HR, Math.max(M6, ce(D3, HR)), end); return S.map(function (s) { return [s[0], s[1], Math.min(s[2], now)]; }).filter(function (s) { return s[2] > s[1]; });
  };
  C.get = function (url, ms, ask) {
    var c = typeof AbortController !== 'undefined' ? new AbortController() : null, tm = setTimeout(function () { if (c) c.abort(); }, ms || 15000);
    var o = { signal: c ? c.signal : undefined, credentials: 'omit' }; if (ask) { o.method = 'POST'; o.headers = { 'content-type': 'application/json' }; o.body = JSON.stringify(ask); } return fetch(url, o).then(function (r) { clearTimeout(tm); if (!r.ok) { var e = new Error('http'); e.status = r.status; throw e; } return r.json(); }, function (e) { clearTimeout(tm); throw e; });
  };
  function none() { var e = new Error('none'); e.none = 1; return e; }
  function pages(len, a, b, one) { var out = [], n = 0; return (function next(s) { if (s >= b || n++ > 12) return Promise.resolve(out); return one(s, Math.min(b, s + 1000 * len)).then(function (r) { r.forEach(function (x) { if (x[0] >= s && x[0] < b) out.push(x); }); return next(s + 1000 * len); }); })(a); }
  /* 1000PEPE and 1MBABYDOGE are contracts of many coins: on the spot market the coin itself is asked, and its price is multiplied back */
  C.unit = function (c) { var m = /^(1000000|100000|10000|1000|1M)([A-Z].*)$/.exec(c); return m ? { c: m[2], f: m[1] === '1M' ? 1e6 : +m[1] } : { c: c, f: 1 }; };
  var SRC = {
    binance: function (c, len, a, b) {
      var u = C.unit(c); return pages(len, a, b, function (s, e) { return C.get('https://data-api.binance.vision/api/v3/klines?symbol=' + u.c + 'USDT&interval=' + (len === MIN ? '1m' : len === 15 * MIN ? '15m' : '1h') + '&startTime=' + s + '&endTime=' + (e - 1) + '&limit=1000').then(function (r) { return r.map(function (k) { return [k[0], k[1] * u.f, k[2] * u.f, k[3] * u.f, k[4] * u.f, len]; }); }, function (x) { throw x.status === 400 ? none() : x; }); });
    },
    bybit: function (c, len, a, b) {
      return pages(len, a, b, function (s, e) { return C.get('https://api.bybit.com/v5/market/kline?category=linear&symbol=' + c + 'USDT&interval=' + len / MIN + '&start=' + s + '&end=' + (e - 1) + '&limit=1000').then(function (j) { if (j.retCode === 10001) throw none(); if (j.retCode) throw new Error('bybit'); return j.result.list.map(function (k) { return [+k[0], +k[1], +k[2], +k[3], +k[4], len]; }).reverse(); }); });
    },
    store: function (c, len, a, b) {
      var f = [], d; if (len === HR) { d = new Date(fl(a, DAY)); d.setUTCDate(1); for (; d.getTime() < b; d.setUTCMonth(d.getUTCMonth() + 1)) f.push('1h/' + d.toISOString().slice(0, 7)); }
      else { d = new Date(fl(a, DAY)); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); for (; d.getTime() < b; d = new Date(d.getTime() + 7 * DAY)) f.push('15m/' + d.toISOString().slice(0, 10)); }
      return files('/data/fxo/' + c + '/', f, len, a, b, 1);
    },
    /* the site's store of perpetual contracts: hourly candles, one file a month; a month that is not there yet is left out */
    ohlc: function (c, len, a, b) {
      var f = [], d = new Date(fl(a, DAY)); if (len !== HR) return Promise.reject(none()); d.setUTCDate(1); for (; d.getTime() < b; d.setUTCMonth(d.getUTCMonth() + 1)) f.push('1h/' + d.toISOString().slice(0, 7)); return files('/data/ohlc/' + (C.STORE[c] || c) + '_PERP/', f, len, a, b, 1);
    },
    /* Hyperliquid's public candles: its last 5000 of a size, no older */
    hyper: function (c, len, a, b) {
      return C.get('https://api.hyperliquid.xyz/info', 15000, { type: 'candleSnapshot', req: { coin: C.HYPER[c] || c, interval: len === MIN ? '1m' : len === 15 * MIN ? '15m' : '1h', startTime: a, endTime: b - 1 } }).then(function (L) { if (!Array.isArray(L)) throw none(); return L.map(function (k) { return [+k.t, +k.o, +k.h, +k.l, +k.c, len]; }).filter(function (k) { return k[0] >= a && k[0] < b && k[4] > 0; }); }, function (e) { throw e.status >= 400 && e.status < 500 && e.status !== 429 || e.status === 500 ? none() : e; });
    }
  };
  function files(dir, f, len, a, b, gaps) {
      var out = [], got = 0; return f.reduce(function (p, n, i) { return p.then(function () { var path = dir + n + '.json'; return C.get(path).catch(function (e) { return C.get('https://data.entekhab.net' + path).catch(function (z) { throw e.status === 404 || z.status === 404 ? none() : e; }); }).then(function (r) { r.forEach(function (k) { var t = k[0] * 1000; if (t >= a && t < b) out.push([t, k[1], k[2], k[3], k[4], len]); }); got = 1; }).catch(function (e) { if (!gaps || !e.none || (i === f.length - 1 && !got)) throw e; }); }); }, Promise.resolve()).then(function () { return out; });
  }
  /* what the store of perpetuals holds beside coins; the names on the left are the journal's */
  C.STORE = { USOIL: 'CL', UKOIL: 'BZ' }; 'AAPL AMD AMZN COIN GOOGL HOOD META MSFT MSTR NFLX NVDA PLTR TSLA SAMSUNG SKHYNIX SPY QQQ CL BZ NATGAS COPPER'.split(' ').forEach(function (c) { C.STORE[c] = c; });
  C.HYPER = { US100: 'xyz:XYZ100', US500: 'xyz:SP500' };
  C.SRC = SRC;
  /* the cache: a finished watch (30 days past) is kept for good, a running one for six hours */
  var DB = null;
  function db() { if (typeof indexedDB === 'undefined') return Promise.resolve(null); return DB || (DB = new Promise(function (ok) { var r; try { r = indexedDB.open('ek_journal', 1); } catch (e) { return ok(null); } r.onupgradeneeded = function () { r.result.createObjectStore('p'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ok(null); }; })); }
  function dget(k) { return db().then(function (d) { return d ? new Promise(function (ok) { var q = d.transaction('p').objectStore('p').get(k); q.onsuccess = function () { ok(q.result || null); }; q.onerror = function () { ok(null); }; }) : null; }); }
  function dput(k, v) { return db().then(function (d) { if (d) try { d.transaction('p', 'readwrite').objectStore('p').put(v, k); } catch (e) { /* no room: read again next time */ } }); }
  C.wipe = function () { return db().then(function (d) { if (d) d.transaction('p', 'readwrite').objectStore('p').clear(); }); };
  function read(src, c, S) { return S.reduce(function (p, s) { return p.then(function (o) { return SRC[src](c, s[0], s[1], s[2]).then(function (r) { return o.concat(r); }); }); }, Promise.resolve([])); }
  /* fits(bars): is the trade's entry price really on them? A price from another market is refused, never used. */
  C.path = function (t, fits) {
    var key = [t.y, t.t0, t.t1].join('|'), now = Date.now();
    if (!t.t0 || !t.t1 || t.t1 > now + HR) return Promise.reject(none()); if (t.mk !== 'c' && t.mk !== 'fx') return Promise.reject(none());
    return dget(key).then(function (h) {
      if (h && h.b && (h.end || now - h.at < 6 * HR)) return h.b;
      var list = t.mk === 'fx' ? [['store', 15 * MIN], ['store', HR]] : C.STORE[t.y] ? [['ohlc', HR]] : C.HYPER[t.y] ? [['hyper', MIN], ['hyper', HR]] : [['binance', MIN], ['bybit', MIN]], miss = 0, seen = null;      /* seen: where the price really was at the entry, for the message */
      return (function next(i) {
        if (i >= list.length) { var e = none(); e.mis = miss; e.seen = seen; return Promise.reject(e); } var src = list[i][0], tag = src + t.y + list[i][1]; if (NOPE[tag]) return next(i + 1);
        return read(src, t.y, C.plan(t.t0, t.t1, now, list[i][1])).then(function (b) {
          if (!b.length || b[0][0] > t.t0 + 2 * Math.max(list[i][1], b[0][5]) + (t.mk === 'fx' ? 3 * DAY : 0)) return next(i + 1); if (fits && !fits(b)) { miss = 1; seen = seen || [b[0][3], b[0][2]]; return next(i + 1); }
          var v = { b: b, at: now, end: now > t.t1 + 30 * DAY }; return dput(key, v).then(function () { return b; });
        }, function (e) { if (e.none) { if (t.mk !== 'fx') NOPE[tag] = 1; return next(i + 1); } if (i + 1 < list.length && t.mk !== 'fx') return next(i + 1).catch(function (z) { throw z.none && !z.mis ? e : z; }); throw e; });
      })(0);
    });
  };
  return C;
});
