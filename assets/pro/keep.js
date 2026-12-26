/* Author: Omid Dabbaghchi Mokri */
/* entekhab.net — /market/: the keeper of prices. No row of a list is left without a price because one source failed, was
   slow or came back broken (owner 2026-12-25: «نباید اینگونه باشه، همیشه داده بیاد»). For every market a list shows, in order:
     1  its own live source (data.js, markets.js, perp.js, bits.js)
     2  for a coin or a perpetual Binance does not give: the same pair on OKX, Bybit or Gate
     3  the last real price: the one this browser saw last, or the site's own (data/last.json, data/market.json,
        data/mm.json), whichever is newer
   A price that is not live carries the time it was made (t) and the page says its age beside it (P.pxAge). An older price
   never takes the place of a newer one, a kept price never sets off an alert, and a price is never taken from another
   instrument: another exchange's price that is far from the last one known is a different coin with the same letters and
   is left out. Forex, gold and silver get their list prices here too: the store's last close, the site's own server for
   the ones it reads live, and the bar of a chart that is open. */
(function () {
  'use strict';
  var P = window.PRO; if (!P || !P.tickers || !P._tkPut || !P.inst) return;
  var D = P.tickers.d, OLD = 15 * 60000, KEY = 'ek_px', MAX = 1500, DAY = 864e5;
  function kind(s) { var I = P.inst(s); return I ? I.kind : ''; }
  function num(x) { return typeof x === 'number' && isFinite(x) && x > 0; }

  /* ---------------------------------------------------------------- how old a price is, in the reader's language */
  /* '' for a price of the last quarter of an hour; else «9 hours ago», in its short form */
  P.pxAge = function (tk, now) {
    var a = tk && tk.t > 0 ? (now || Date.now()) - tk.t : 0; if (a < OLD) return '';
    var m = Math.round(a / 60000), u = m < 60 ? 'minute' : m < 1440 ? 'hour' : 'day', n = u === 'minute' ? m : u === 'hour' ? Math.floor(m / 60) : Math.floor(m / 1440);
    var A = P.app, l = A && A.LANG ? A.LANG() : 'en';
    try { if (Intl.RelativeTimeFormat.supportedLocalesOf([l]).length) return new Intl.RelativeTimeFormat(l, { style: 'short', numeric: 'always' }).format(-n, u); } catch (e) { }
    var w = A && A.T ? A.T(u === 'minute' ? 'dur_m' : u === 'hour' ? 'dur_h' : 'dur_d', { n: n }) : n + ' ' + u; if (A && A.loc) w = A.loc(w);
    return l === 'ckb' ? 'پێش ' + w : w;
  };
  /* the exchange a price came from when it is not the market's own */
  P.pxFrom = function (tk) { return { okx: 'OKX', bybit: tk && tk.fall ? 'Bybit' : '', gate: 'Gate' }[tk && tk.src] || ''; };
  /* the moment itself, for the tooltip */
  P.pxWhen = function (tk) { if (!P.pxAge(tk)) return ''; try { return new Date(tk.t).toLocaleString(); } catch (e) { return ''; } };

  /* ---------------------------------------------------------------- the prices this browser saw last */
  /* K[symbol] = [close, open of the day, high, low, volume, time (s), source] */
  var K = P.store.get(KEY, {}), dirty = false;
  if (!K || typeof K !== 'object' || Array.isArray(K)) K = {};
  Object.keys(K).forEach(function (s) { var k = K[s]; if (!Array.isArray(k) || !num(k[0]) || !num(k[5]) || k[5] * 1000 > Date.now() + DAY) delete K[s]; });
  P.tickers.on(function (s) {
    var t = D[s]; if (!t || t.kept || !num(t.c)) return;
    K[s] = [t.c, t.o, t.h, t.l, t.q, Math.round(t.t / 1000), t.src]; dirty = true;
  });
  function save() {
    if (!dirty) return; dirty = false;
    var n = Object.keys(K);
    if (n.length > MAX) n.sort(function (a, b) { return K[a][5] - K[b][5]; }).slice(0, n.length - MAX).forEach(function (s) { delete K[s]; });
    if (!P.store.set(KEY, K)) {                                       /* no room: the older half goes */
      n = Object.keys(K).sort(function (a, b) { return K[a][5] - K[b][5]; }); n.slice(0, n.length >> 1).forEach(function (s) { delete K[s]; }); P.store.set(KEY, K);
    }
  }
  setInterval(save, 30000); addEventListener('pagehide', save); document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });

  /* ---------------------------------------------------------------- the site's own last prices */
  var F = {};                                                          /* file → { t, p } ; asked again after ten minutes, a failure after half a minute */
  function file(u, ms) {
    var f = F[u]; if (f && Date.now() - f.t < f.ttl) return f.p;
    f = F[u] = { t: Date.now(), ttl: 6e5, old: f && f.v };
    f.p = P.getJSON(u + '?v=' + Math.floor(Date.now() / 3e5), ms || 15000).then(function (j) { if (!j || typeof j !== 'object') throw new Error('bad'); f.v = j; return j; }).catch(function (e) { f.ttl = 30000; if (f.old) { f.v = f.old; return f.old; } throw e; });
    return f.p;
  }
  var SITE = {};                                                       /* symbol → the same seven values as K */
  function site(s, v) { var o = SITE[s]; if (num(v[0]) && num(v[5]) && (!o || v[5] >= o[5])) SITE[s] = v; }
  function last() {
    return file('/data/last.json').then(function (j) {
      if (!j.p || typeof j.p !== 'object') throw new Error('bad');
      Object.keys(j.p).forEach(function (s) { var a = j.p[s]; if (Array.isArray(a) && a.length >= 5) site(s, [+a[1], +a[2], +a[3], +a[4], 0, +a[0], 'site']); });
    });
  }
  function coins() {
    return file('/data/market.json').then(function (j) {
      var t = Date.parse(j.updated_at) / 1000; if (!(t > 0)) return;
      (j.coins || []).forEach(function (x) { if (!x || !num(x.price)) return; var o = x.price / (1 + (x.chg24 || 0) / 100); site(x.coin, [x.price, o, Math.max(o, x.price), Math.min(o, x.price), +x.vol24 || 0, t, 'site']); });
    }).catch(function () { });
  }
  function more() {
    return file('/data/mm.json').then(function (j) {
      var t = Date.parse(j.t) / 1000; if (!(t > 0)) return;
      (j.c || []).forEach(function (x) { if (!x || x.bn !== x.s + 'USDT' || !num(x.p)) return; var ch = (x.ch && +x.ch[5]) || 0, o = x.p / (1 + ch / 100); site(x.s, [x.p, o, Math.max(o, x.p), Math.min(o, x.p), +x.v || 0, t, 'site']); });
    }).catch(function () { });
  }

  /* ---------------------------------------------------------------- a kept price in an empty (or older) place */
  function known(s) { var a = K[s], b = SITE[s]; return a && b ? (a[5] >= b[5] ? a : b) : a || b || null; }
  function fill(s) {
    var k = known(s), t = D[s]; if (!k || (t && t.t >= k[5] * 1000)) return;
    P._tkPut(s, { c: k[0], o: k[1], h: k[2], l: k[3], q: k[4], src: k[6] || 'site', t: k[5] * 1000, kept: 1 });
  }
  /* what a symbol needs: a coin in toman or another currency is worked out from the coin's own row */
  function needs(s) { var I = P.inst(s); return I && (I.kind === 'irt' || I.kind === 'fiat') ? [I.base, s] : [s]; }

  /* ---------------------------------------------------------------- the same pair on another exchange */
  function weak(s) { var t = D[s]; return !t || t.kept || Date.now() - t.at > (P.saver ? 180000 : 90000); }
  function near(s, c) { var k = known(s); if (!k || Date.now() / 1000 - k[5] > 7 * 86400) return true; var r = c / k[0]; return r > 0.4 && r < 2.5; }
  function put(s, o) { if (num(o.c) && weak(s) && near(s, o.c)) { o.fall = 1; P._tkPut(s, o); } }
  function parts(s) {                                                  /* [coin, quote, perpetual, how many coins one unit is] */
    var I = P.inst(s); if (!I) return null;
    if (I.kind === 'usdt') return [s, 'USDT', false, 1];
    if (I.kind === 'xq') return [I.base, I.quote, false, 1];
    if (I.kind !== 'perp' || (P._perpTrad && P._perpTrad[I.base])) return null;   /* gold, oil and shares: other contracts there */
    var m = /^1000000/.test(I.base) ? 1e6 : /^1000/.test(I.base) ? 1e3 : 1; return [P._perpCoin ? P._perpCoin(I.base) : I.base, 'USDT', true, m];
  }
  /* a whole table of an exchange, kept for 20 seconds; up to 8 markets are asked one by one instead, a much smaller answer */
  var TAB = {}, HOLD = function () { return P.saver ? 60000 : 20000; };
  function table(u) {
    var x = TAB[u]; if (x && Date.now() - x.t < HOLD()) return x.p;
    x = TAB[u] = { t: Date.now(), p: P.getJSON(u, 20000) }; x.p.catch(function () { delete TAB[u]; }); return x.p;
  }
  function ask(host, all, one, ids, take) {
    return P.ifUp(host, function () {
      if (ids.length > 8 || (TAB[all] && Date.now() - TAB[all].t < HOLD())) return table(all).then(take);
      return Promise.all(ids.map(function (i) { return P.getJSON(one + i, 9000).then(take, function () { }); }));
    }).catch(function () { });
  }
  function okx(L, perp) {
    var by = {}; L.forEach(function (s) { var p = parts(s); by[p[0] + '-' + p[1] + (perp ? '-SWAP' : '')] = [s, p[3]]; });
    return ask('okx', 'https://www.okx.com/api/v5/market/tickers?instType=' + (perp ? 'SWAP' : 'SPOT'), 'https://www.okx.com/api/v5/market/ticker?instId=', Object.keys(by), function (j) {
      (j && Array.isArray(j.data) ? j.data : []).forEach(function (x) {
        var b = x && by[x.instId]; if (!b) return; var m = b[1], c = +x.last, o = +x.sodUtc0 || +x.open24h || c;
        put(b[0], { c: c * m, o: o * m, h: Math.max(c, o) * m, l: Math.min(c, o) * m, q: +x.volCcy24h * (perp ? c : 1) || 0, src: 'okx', day: +x.sodUtc0 > 0, t: +x.ts });
      });
    });
  }
  function bybit(L, perp) {
    var by = {}, U = 'https://api.bybit.com/v5/market/tickers?category=' + (perp ? 'linear' : 'spot'); L.forEach(function (s) { by[perp ? P.inst(s).base + 'USDT' : P.bsym(s)] = s; });
    return ask('bybit', U, U + '&symbol=', Object.keys(by), function (j) {
      (j && j.result && Array.isArray(j.result.list) ? j.result.list : []).forEach(function (x) { var s = x && by[x.symbol]; if (s) put(s, { c: +x.lastPrice, o: +x.prevPrice24h, h: +x.highPrice24h, l: +x.lowPrice24h, q: +x.turnover24h || 0, src: 'bybit' }); });
    });
  }
  function gate(L) {                                                   /* one small answer per pair, for the few the others do not have */
    return Promise.all(L.slice(0, 10).map(function (s) {
      var p = parts(s); return P.getJSON('https://api.gateio.ws/api/v4/spot/tickers?currency_pair=' + p[0] + '_' + p[1], 9000).then(function (a) {
        var x = a && a[0], c = x && +x.last; if (!num(c)) return; put(s, { c: c, o: c / (1 + (+x.change_percentage || 0) / 100), h: +x.high_24h, l: +x.low_24h, q: +x.quote_volume || 0, src: 'gate' });
      }, function () { });
    }));
  }
  /* a market none of them has is asked for less and less often: after 20 seconds, 80 seconds, 5 minutes, 20 minutes */
  var BUSY = {}, ASK = { s: {}, p: {} }, TRY = {}, MISS = {};
  function rest(s) { return Math.min(12e5, HOLD() * Math.pow(4, MISS[s] || 0)); }
  function other(L, perp) {
    var k = perp ? 'p' : 's'; L.forEach(function (s) { ASK[k][s] = 1; });
    if (BUSY[k]) return BUSY[k];
    var go = Object.keys(ASK[k]).filter(function (s) { return weak(s) && !(TRY[s] > Date.now() - rest(s)) && parts(s); }); ASK[k] = {};
    if (!go.length || document.hidden) return Promise.resolve();
    go.forEach(function (s) { TRY[s] = Date.now(); });
    function left() { return go.filter(weak); }
    /* the last prices the site knows first: they tell a coin from another one with the same letters */
    return (BUSY[k] = last().catch(function () { }).then(coins).then(function () { return okx(go, perp); }).then(function () { var l = left(); return l.length ? bybit(l, perp) : 0; }).then(function () { var l = left(); return l.length && !perp ? gate(l) : 0; })
      .catch(function () { }).then(function () { BUSY[k] = null; go.forEach(function (s) { if (weak(s)) { MISS[s] = (MISS[s] || 0) + 1; fill(s); } else delete MISS[s]; }); if (Object.keys(ASK[k]).length) other([], perp); }));
  }
  /* Binance's list did not answer (data.js) */
  P._tkFall = function (syms) { syms.forEach(fill); last().catch(function () { }).then(coins).then(function () { syms.forEach(fill); }); other(syms.filter(function (s) { var k = kind(s); return k === 'usdt' || k === 'xq'; }), false); };

  /* ---------------------------------------------------------------- forex, gold and silver in the lists */
  var FXW = [], FXT = null, SPOT = 'https://77-216-236-152.sslip.io/v1/spot';
  function fxPut(s, c, t) {                                            /* a live price (t in ms); the change counts from the forex day's start, as in the store */
    var b = SITE[s] || K[s] || [c, c, c, c, 0, t / 1000]; if (!num(c)) return;
    var same = P._fxDay && P._fxDay(t / 1000) === P._fxDay(b[5] - 1), o = same ? b[1] : b[0];
    P._tkPut(s, { c: c, o: o, h: Math.max(c, same ? b[2] : o), l: Math.min(c, same ? b[3] : o), q: 0, src: 'fx2', t: t });
  }
  function fxPrices() {
    if (!FXW.length || document.hidden) return;
    last().catch(function () { }).then(function () {
      FXW.forEach(function (s) { var v = SITE[s], t = D[s]; if (v && t && (t.t > v[5] * 1000 || (!t.kept && t.t === v[5] * 1000))) return; if (v) P._tkPut(s, { c: v[0], o: v[1], h: v[2], l: v[3], q: 0, src: 'fx2', t: v[5] * 1000 }); else fill(s); });
      ((P.app && P.app.cells && P.app.cells()) || []).forEach(function (c) {      /* a chart of it that is open knows best */
        var s = c.cfg && c.cfg.sym, b = c.bars && c.bars[c.bars.length - 1], tf = c.cfg && P.parseTF(c.cfg.tf);
        if (b && tf && tf.sec < 86400 && FXW.indexOf(s) >= 0) fxPut(s, b.c, Math.min(Date.now(), (b.t + tf.sec) * 1000));
      });
      return P.getJSON(SPOT, 8000).then(function (j) { var q = j && j.q || {}; Object.keys(q).forEach(function (k) { var s = 'FX_' + k; if (FXW.indexOf(s) >= 0 && q[k]) fxPut(s, +q[k].p, +q[k].t * 1000); }); }, function () { });
    });
  }

  /* ---------------------------------------------------------------- every list's demand passes here */
  /* NEED: rows that were asked for and have no price yet, also those scrolled past before the answer came.
     BASE: coin → its rows in toman or another currency, worked out as soon as the coin has a price */
  var NEED = {}, BASE = {};
  function need(s) { NEED[s] = Date.now(); var I = P.inst(s); if (I && (I.kind === 'irt' || I.kind === 'fiat')) (BASE[I.base] = BASE[I.base] || {})[s] = 1; }
  function conv(b) {
    Object.keys(BASE[b] || {}).forEach(function (s) { if (D[s] && !D[s].kept) { delete BASE[b][s]; return; } var t = P.locTicker && P.locTicker(s); if (t && num(t.c)) P._tkPut(s, t); });
  }
  P.tickers.on(function (s) { if (NEED[s] && !D[s].kept) delete NEED[s]; if (BASE[s]) conv(s); });
  var WANT = [], T1 = 0, T2 = 0, watch0 = P.tickers.watch;
  P.tickers.watch = function (syms) {
    syms = syms || []; WANT = [];
    var seen = {}; syms.forEach(function (s) { needs(s).forEach(function (x) { if (!seen[x]) { seen[x] = 1; WANT.push(x); } }); });
    WANT.forEach(function (s) { if (!D[s]) { need(s); fill(s); } });      /* at once, with its age, until the live one is in */
    watch0(syms);
    var fx = syms.filter(function (s) { return kind(s) === 'fx2'; }), was = FXW.join(); FXW = fx;
    if (!fx.length) { clearInterval(FXT); FXT = null; }
    else { if (fx.join() !== was) fxPrices(); if (!FXT) FXT = setInterval(fxPrices, P.saver ? 120000 : 20000); }
    if (!WANT.length) { clearTimeout(T1); clearInterval(T2); T1 = T2 = 0; NEED = {}; BASE = {}; return; }
    if (!T1) T1 = setTimeout(function () { T1 = 0; look(); }, 1800); if (!T2) T2 = setInterval(look, 30000);
  };
  /* what is still without a live price a moment later, and every half a minute: another exchange, then the kept price */
  function look() {
    if (document.hidden) return;
    /* a row that is on no screen any more is looked for two minutes longer, then left */
    Object.keys(NEED).forEach(function (s) { if (NEED[s] < Date.now() - 120000 && WANT.indexOf(s) < 0) delete NEED[s]; });
    var ask = {}; WANT.concat(Object.keys(NEED).slice(0, 300)).forEach(function (s) { ask[s] = 1; }); ask = Object.keys(ask);
    var none = ask.filter(function (s) { return !D[s] || D[s].kept; }), poor = ask.filter(weak);
    Object.keys(BASE).forEach(conv);
    if (none.length) last().catch(function () { }).then(coins).then(function () {
      none.forEach(fill); if (none.some(function (s) { return !D[s] && kind(s) === 'usdt'; })) return more().then(function () { none.forEach(fill); });
    });
    var coin = poor.filter(function (s) { var k = kind(s); return k === 'usdt' || k === 'xq'; });      /* Binance once more first: a quiet coin sends no tick for minutes */
    for (var i = 0; i < coin.length; i += 100) (function (L) { P._tkRest(L).then(function () { other(L.filter(weak), false); }, function () { }); })(coin.slice(i, i + 100));
    var perp = poor.filter(function (s) { return kind(s) === 'perp'; });
    if (perp.length) (P._perpAsk ? P._perpAsk(perp) : Promise.resolve()).then(function () { other(perp.filter(weak), true); });
    if (P._irAsk) P._irAsk(none.filter(function (s) { return kind(s) === 'ir'; }));
    if (P._bsAsk && !P.saver) P._bsAsk(none.filter(function (s) { return kind(s) === 'bs'; }));
  }

  /* ---------------------------------------------------------------- the rows of a long list that are on screen */
  /* rowsOn(list element, symbols, name): live prices for the rows in view (and a few around them), again as it is scrolled;
     the first call takes the first rows, before the list has a size */
  var SEE = [];
  P.rowsOn = function (el, syms, name) {
    var t = 0, sc = el.closest('.pm-mbody') || el, last = '';
    SEE.forEach(function (f) { f(); }); SEE = [];
    function set(l) { var k = l.join(); if (k === last) return; last = k; P.want(name, l); }
    function look2() {
      t = 0; if (!el.isConnected) return;
      var box = sc.getBoundingClientRect(), a = [], all = el.querySelectorAll('[data-s]'), lo = Math.max(0, box.top) - 260, hi = Math.min(innerHeight, box.bottom) + 520;
      for (var i = 0; i < all.length; i++) { var r = all[i].getBoundingClientRect(); if (r.height && r.bottom > lo && r.top < hi) a.push(all[i].getAttribute('data-s')); }
      if (a.length) set(a.slice(0, 40));
    }
    function on() { if (!t) t = setTimeout(look2, 180); }
    [sc, el].forEach(function (e) { e.addEventListener('scroll', on, { passive: true }); });
    SEE.push(function () { clearTimeout(t); [sc, el].forEach(function (e) { e.removeEventListener('scroll', on); }); });
    /* the other rows of the list get one price each in a request or two, so none is met empty on the way down */
    syms.forEach(function (s) { if (!D[s]) { needs(s).forEach(function (x) { if (!D[x]) { need(x); fill(x); } }); } });
    set(syms.slice(0, 24)); on();
  };
  /* ---------------------------------------------------------------- the charts */
  /* the last candles of every chart that was open here stay in this browser (up to 1,200 of each, the last 80 charts).
     When every source of a chart fails, or none has answered after three seconds, they are shown with the time they are
     from; the live ones take their place as soon as one answers. A chart that has candles is never emptied by an error. */
  var DB = null, SAVED = {};
  function db() {
    return DB || (DB = new Promise(function (ok, no) {
      var r = indexedDB.open('ek-bars', 1); r.onupgradeneeded = function () { r.result.createObjectStore('b', { keyPath: 'k' }).createIndex('at', 'at'); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = r.onblocked = function () { no(r.error || new Error('blocked')); };
    }));
  }
  function store(mode, fn) { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('b', mode), q = fn(t.objectStore('b')); t.oncomplete = function () { ok(q && q.result); }; t.onerror = t.onabort = function () { no(t.error); }; }); }); }
  function barsSave(F) {
    var n = F.bars.length, z = F.bars[n - 1]; if (F._old || n < 20 || F.tf.sec < 60 || F.state === 'error' || !z) return;
    var was = SAVED[F.key]; if (was && (was.t > z.t || (was.t === z.t && was.c === z.c))) return;
    SAVED[F.key] = { t: z.t, c: z.c };
    var L = F.bars.slice(-1200), a = new Float64Array(L.length * 6); L.forEach(function (b, i) { a.set([b.t, b.o, b.h, b.l, b.c, b.v || 0], i * 6); });
    store('readwrite', function (o) { return o.put({ k: F.key, at: Date.now(), src: F.src, t: F.at || Date.now(), a: a }); }).then(trim, function () { });
  }
  var trims = 0;
  function trim() {
    if (trims++ % 10) return;
    store('readonly', function (o) { return o.index('at').getAllKeys(); }).then(function (k) { if (k && k.length > 80) return store('readwrite', function (o) { k.slice(0, k.length - 80).forEach(function (x) { o.delete(x); }); }); }).catch(function () { });
  }
  function barsKept(F) {
    return store('readonly', function (o) { return o.get(F.key); }).then(function (r) {
      if (!r || !r.a || r.a.length < 6) return false; if (F.dead || F.bars.length) return true;
      var b = []; for (var i = 0; i < r.a.length; i += 6) b.push({ t: r.a[i], o: r.a[i + 1], h: r.a[i + 2], l: r.a[i + 3], c: r.a[i + 4], v: r.a[i + 5] });
      F._old = true; F.bars = b; if (F.base) F.base = b.slice(); if (r.src) F.src = r.src; F.state = 'snap'; F.at = r.t; F.err = null; return true;
    }).catch(function () { return false; });
  }
  function guard(F) {
    if (F._guard) return; F._guard = true;
    var tell = F.tell, wait = 0;
    F.tell = function (what, x) {
      if (F.state === 'error' && F.err !== 'tf' && what === 'state') {
        if (F.bars.length) { F.state = 'snap'; F.err = null; }
        else return void barsKept(F).then(function (yes) { if (F.dead) return; if (yes && F._old) tell.call(F, 'reset'); tell.call(F, 'state'); });
      }
      if (what === 'reset' && F._old) F._old = false;               /* its own source has answered */
      tell.call(F, what, x);
      if ((what === 'reset' || what === 'tick') && !wait) wait = setTimeout(function () { wait = 0; if (!F.dead) barsSave(F); }, SAVED[F.key] ? 120000 : 4000);
    };
    setTimeout(function () {
      if (F.dead || F.bars.length || F.state === 'error') return;
      barsKept(F).then(function (yes) { if (yes && F._old && !F.dead) { tell.call(F, 'reset'); tell.call(F, 'state'); } });
    }, 3000);
  }
  var feed0 = P.feed;
  P.feed = function () { var h = feed0.apply(P, arguments); if (h && h.feed) guard(h.feed); return h; };

  setTimeout(function () { last().catch(function () { }); }, 4000);      /* small; kept in the browser for a day the site itself does not answer */
  P._keep = { K: K, SITE: SITE, look: look, save: save, fx: fxPrices, known: known, load: function () { return last().catch(function () { }).then(coins); } };      /* for the tests */
})();
