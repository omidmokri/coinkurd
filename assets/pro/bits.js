/* entekhab.net — /market/: Bitstamp. <BASE>_BS is Bitstamp's own BASE/USD market, the exchange TradingView's
   BITSTAMP:BTCUSD comes from, so a chart drawn there lands on the same prices here.
     candles  Bitstamp's public OHLC endpoint (no key, no account), 1m up to 3d; 1w and 1M are built from 1d.
              Seconds (1s to 59s, as on TradingView) are built from Bitstamp's own trades of the last day and then
              each trade as it happens; a second with no trade has no candle, as on TradingView
     prices   the same endpoint, one small request per symbol on screen
   Bitstamp answers from most networks; where it does not, the chart says the source cannot be reached rather than
   showing a price from somewhere else. Nothing is computed or filled in, and no order is ever sent.
     trades   Bitstamp's own trades: the last day's list (public, no key) and then each trade as it happens over its
              public websocket. Every candle the list covers carries its trades, so the footprint, volume delta, CVD,
              the volume profiles and Range bars read who really bought and sold at each price (Omid Dabbaghchi Mokri) */
(function () {
  'use strict';
  var P = window.PRO; if (!P || !P.feed || !P.inst || !P.getJSON) return;
  var API = 'https://www.bitstamp.net/api/v2/', HOST = 'bitstamp', LIM = 1000, MAXBASE = 40000;
  /* the steps Bitstamp serves; anything longer (1w, 1M) is aggregated from 1d by the chart itself */
  var IV = { '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '6h': 21600, '12h': 43200, '1d': 86400, '3d': 259200 };
  var RE = /^([A-Z0-9]{1,12})_BS$/;
  var MAJOR = ['BTC', 'ETH', 'XRP', 'SOL', 'LTC', 'ADA', 'DOGE', 'LINK', 'AVAX', 'DOT', 'BCH', 'XLM'];

  /* ---------------------------------------------------------------- what a symbol is */
  var inst0 = P.inst;
  P.inst = function (sym) {
    var m = RE.exec(String(sym || '')); if (!m) return inst0(sym);
    var b = m[1];
    return { sym: sym, kind: 'bs', base: b, quote: 'USD', logo: '/data/logos/' + b + '.png', coin: b, src: 'Bitstamp', minSec: 1 };
  };
  var pair0 = P.pair;
  P.pair = function (sym, short) {
    var m = RE.exec(String(sym || '')); if (!m) return pair0(sym, short);
    return short ? m[1] + 'USD' : m[1] + 'USD · Bitstamp';
  };
  P.isBitstamp = function (sym) { return RE.test(String(sym || '')); };

  /* ---------------------------------------------------------------- Bitstamp's public candles */
  function pairOf(base) { return base.toLowerCase() + 'usd'; }
  function row(k) {
    return { t: Math.floor(+k.timestamp), o: +k.open, h: +k.high, l: +k.low, c: +k.close, v: +k.volume };
  }
  function ok(b) { return b && b.t > 0 && b.o > 0 && b.c > 0 && b.h >= Math.max(b.o, b.c) && b.l > 0 && b.l <= Math.min(b.o, b.c) && isFinite(b.h) && b.v >= 0; }
  function ohlc(base, iv, limit, startSec, endSec) {
    var step = IV[iv];
    if (!/^[A-Z0-9]{1,12}$/.test(base) || !step) return Promise.reject(new Error('sym'));
    var u = API + 'ohlc/' + pairOf(base) + '/?step=' + step + '&limit=' + Math.max(1, Math.min(LIM, limit | 0 || LIM)) +
      (startSec ? '&start=' + Math.round(startSec) : '') + (endSec ? '&end=' + Math.round(endSec) : '');
    return P.ifUp(HOST, function () { return P.getJSON(u, 12000); }).then(function (j) {
      var a = j && j.data && j.data.ohlc;
      if (!Array.isArray(a)) throw new Error('bad');
      return a.map(row).filter(ok).sort(function (x, y) { return x.t - y.t; });
    });
  }
  function merge(into, rows) {
    if (!rows.length) return into;
    var m = {}; into.forEach(function (b) { m[b.t] = b; }); rows.forEach(function (b) { m[b.t] = b; });
    return Object.keys(m).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return m[k]; });
  }

  /* ---------------------------------------------------------------- Bitstamp's own trades
     One list per market, shared by every chart of it: [time (s, with its fraction), price, amount, side (0 buy, 1 sell), id].
     The day's list comes first; the websocket adds each trade after it. A broken websocket fetches the day again, so the
     list never has a hole in it. Only trades from `from` on are complete, and only candles that start there carry them. */
  var TR = {}, WSU = 'wss://ws.bitstamp.net', KEEP = 93600;
  function Trades(base) { this.base = base; this.list = []; this.from = 0; this.ready = false; this.subs = []; this.refs = 0; this.ws = null; this.gen = 0; this.dead = false; }
  Trades.prototype.tell = function (r) { this.subs.slice().forEach(function (f) { try { f(r); } catch (e) { if (window.console) console.error(e); } }); };
  Trades.prototype.lastId = function () { var L = this.list; return L.length ? L[L.length - 1][4] : 0; };
  Trades.prototype.load = function () {
    var self = this, g = ++this.gen, t0 = Date.now();
    P.ifUp(HOST, function () { return P.getJSON(API + 'transactions/' + pairOf(self.base) + '/?time=day', 25000); }).then(function (a) {
      if (g !== self.gen || self.dead || !Array.isArray(a)) return;
      self.syncAt = t0;
      var L = [];
      for (var i = a.length - 1; i >= 0; i--) { var x = a[i], t = +x.date, p = +x.price, q = +x.amount, id = +x.tid; if (t > 0 && p > 0 && q > 0 && id > 0) L.push([t, p, q, +x.type === 1 ? 1 : 0, id]); }
      if (!L.length) return;
      L.sort(function (u, v) { return u[4] - v[4]; });
      var last = L[L.length - 1][4]; self.list.forEach(function (r) { if (r[4] > last) L.push(r); });
      self.list = L; self.from = Math.floor(L[0][0]) + 1; self.ready = true; self.tell(null);
    }, function () { if (g === self.gen && !self.dead) setTimeout(function () { if (g === self.gen && !self.dead && self.refs) self.load(); }, 60000); });
  };
  Trades.prototype.open = function () {
    var self = this; if (this.dead || this.ws || !window.WebSocket) return;
    var w; try { w = this.ws = new WebSocket(WSU); } catch (e) { this.ws = null; return; }
    w.onopen = function () { self.fails = 0; self.live = true; try { w.send(JSON.stringify({ event: 'bts:subscribe', data: { channel: 'live_trades_' + pairOf(self.base) } })); } catch (e) { } };
    w.onmessage = function (e) {
      self.syncAt = Date.now(); var m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m && m.event === 'bts:request_reconnect') { try { w.close(); } catch (x) { } return; }
      if (!m || m.event !== 'trade' || !m.data) return;
      var d = m.data, t = d.microtimestamp ? +d.microtimestamp / 1e6 : +d.timestamp, r = [t, +d.price, +d.amount, +d.type === 1 ? 1 : 0, +d.id];
      self.add(r);
    };
    w.onclose = function () {
      if (self.ws === w) self.ws = null; if (self.live) { self.live = false; self.syncAt = Date.now(); } if (self.dead || !self.refs) return;
      /* trades sent while it was down are read from the last minute's list (or the day's, after a longer gap); a
         websocket that cannot be reached at all is tried again less and less often, and the minute's list keeps the
         candles moving meanwhile */
      self.fails = (self.fails || 0) + 1;
      setTimeout(function () { if (!self.dead && self.refs) { self.open(); self.catchUp(); } }, Math.min(60000, 5000 * Math.pow(2, Math.min(4, self.fails - 1))));
    };
    w.onerror = function () { try { w.close(); } catch (x) { } };
  };
  Trades.prototype.add = function (r) {
    if (!(r[0] > 0 && r[1] > 0 && r[2] > 0 && r[4] > 0) || r[4] <= this.lastId()) return;
    this.list.push(r);
    if (this.list.length > 5000 && this.list[0][0] < r[0] - KEEP) { var cut = r[0] - 86400, k = 0; while (k < this.list.length && this.list[k][0] < cut) k++; this.list = this.list.slice(k); this.from = Math.max(this.from, Math.floor(cut) + 1); }
    this.tell(r);
  };
  /* the last minute's trades (Bitstamp lets a browser read this list); after a longer gap, the day's list again */
  Trades.prototype.catchUp = function () {
    var self = this, t0 = Date.now(); if (this.dead || !this.ready || this.cbusy) return;
    if (!this.list.length || t0 - (this.syncAt || 0) > 50000) { this.load(); return; }
    this.cbusy = true;
    P.getJSON(API + 'transactions/' + pairOf(this.base) + '/?time=minute', 10000).then(function (a) {
      self.cbusy = false; if (self.dead || !Array.isArray(a)) return;
      self.syncAt = t0; var R = [];
      for (var i = 0; i < a.length; i++) { var x = a[i], tt = +x.date, p = +x.price, q = +x.amount, id = +x.tid; if (tt > 0 && p > 0 && q > 0 && id > 0) R.push([tt, p, q, +x.type === 1 ? 1 : 0, id]); }
      R.sort(function (u, v) { return u[4] - v[4]; }); R.forEach(function (r) { self.add(r); });
    }, function () { self.cbusy = false; });
  };
  Trades.prototype.stop = function () { this.dead = true; this.gen++; clearInterval(this.pt); var w = this.ws; this.ws = null; if (w) try { w.close(); } catch (e) { } delete TR[this.base]; };
  function trades(base, fn) {
    var T = TR[base]; if (!T) {
      T = TR[base] = new Trades(base); T.open(); T.load();
      /* every 10 seconds while the websocket is not open: the last minute's trades */
      T.pt = setInterval(function () { if (!T.dead && T.refs && !document.hidden && !(T.ws && T.ws.readyState === 1)) T.catchUp(); }, 10000);
    }
    clearTimeout(T.killT); T.subs.push(fn); T.refs++;
    return function () { var i = T.subs.indexOf(fn); if (i < 0) return; T.subs.splice(i, 1); if (--T.refs <= 0) T.killT = setTimeout(function () { if (T.refs <= 0) T.stop(); }, 20000); };
  }
  /* the trades of one candle: from its start to the next candle's (the last one: to now) */
  function first(L, t) { var a = 0, b = L.length; while (a < b) { var m = (a + b) >> 1; if (L[m][0] < t) a = m + 1; else b = m; } return a; }
  function carry(b, L, end) {
    var i = first(L, b.t), tr = [], buy = 0, tot = 0;
    for (; i < L.length && L[i][0] < end; i++) { var r = L[i]; tr.push([r[1], r[2], r[3], r[0]]); tot += r[2]; if (!r[3]) buy += r[2]; }
    b.tr = tr; if (tot > 0) b.tb = b.v > 0 ? b.v * buy / tot : buy; else delete b.tb;
  }
  /* one-second candles from a list of trades (a second with no trade has none) */
  function secBars(L) {
    var out = [], cur = null;
    for (var i = 0; i < L.length; i++) {
      var r = L[i], k = Math.floor(r[0]);
      if (!cur || k > cur.t) { cur = { t: k, o: r[1], h: r[1], l: r[1], c: r[1], v: r[2] }; out.push(cur); }
      else { if (r[1] > cur.h) cur.h = r[1]; if (r[1] < cur.l) cur.l = r[1]; cur.c = r[1]; cur.v += r[2]; }
    }
    return out;
  }
  /* tick bars (owner 2026-12-21, Omid Dabbaghchi Mokri): every n trades make one bar, as TradingView's 1T, 10T, 100T and
     1000T. Bitstamp's day list gives whole seconds, so a bar takes the second of its first trade, or one second after
     the bar before it when several start in the same second: time only orders them. Each bar carries its own trades, so
     the footprint and the volume delta read who bought and sold in it */
  function addTick(B, r, n) {
    var cur = B[B.length - 1], isNew = !cur || cur.tr.length >= n;
    if (isNew) { var t = Math.floor(r[0]), p = cur ? cur.t : -Infinity; cur = { t: t > p ? t : p + 1, o: r[1], h: r[1], l: r[1], c: r[1], v: 0, tb: 0, tr: [] }; B.push(cur); }
    if (r[1] > cur.h) cur.h = r[1]; if (r[1] < cur.l) cur.l = r[1]; cur.c = r[1]; cur.v += r[2]; if (!r[3]) cur.tb += r[2];
    cur.tr.push([r[1], r[2], r[3], r[0]]);
    return { bar: cur, isNew: isNew };
  }
  P.bsTrades = function (sym) { var m = RE.exec(String(sym || '')), T = m && TR[m[1]]; return T && T.ready ? { from: T.from, list: T.list } : null; };

  /* ---------------------------------------------------------------- the feed: one market + timeframe */
  var FEEDS = {};
  function Feed(sym, tf) {
    this.sym = sym; this.tf = tf; this.key = sym + '|' + tf.id; this.I = P.inst(sym); this.base = []; this.bars = []; this.subs = []; this.refs = 0;
    this.state = 'load'; this.src = null; this.at = null; this.err = null; this.full = false; this.busy = false; this.dead = false; this.poller = null;
  }
  Feed.prototype.tell = function (what, x) { var s = this; this.subs.slice().forEach(function (f) { try { f(what, s, x); } catch (e) { if (window.console) console.error(e); } }); };
  Feed.prototype.rebuild = function () {
    if (this.base.length > MAXBASE) this.base = this.base.slice(-MAXBASE);
    var bars = P.aggregate(this.base, this.tf);
    if (this.tf.ratio > 1 && bars.length && this.base[0].t !== bars[0].t && !this.full) bars.shift();
    this.bars = bars; this.mark();
  };
  /* every candle the day's trades cover carries them (the ones before it keep their own volume only) */
  Feed.prototype.mark = function () {
    var T = this.trs && TR[this.I.base], B = this.bars; if (!T || !T.ready || !B.length) return;
    for (var i = B.length - 1; i >= 0 && B[i].t >= T.from; i--) carry(B[i], T.list, i + 1 < B.length ? B[i + 1].t : Infinity);
  };
  /* a trade as it happens: the candle moves at once, as on TradingView (several trades in a quarter second, one redraw) */
  Feed.prototype.trade = function (r) {
    if (this.dead || !this.base.length) return;
    if (!r) { this.rebuild(); this.tell('reset'); return; }
    var step = IV[this.tf.base] || (this.tf.base === '1s' ? 1 : 0); if (!step) return;
    var k = Math.floor(r[0] / step) * step, P0 = this.pend || (this.pend = {}), L = P0[k] || this.base[this.base.length - 1];
    if (L && k < L.t) return;
    P0[k] = L && L.t === k ? { t: k, o: L.o, h: Math.max(L.h, r[1]), l: Math.min(L.l, r[1]), c: r[1], v: L.v + r[2] } : { t: k, o: r[1], h: r[1], l: r[1], c: r[1], v: r[2] };
    var self = this; if (this.pendT) return;
    this.pendT = setTimeout(function () { self.pendT = null; var p = self.pend; self.pend = null; Object.keys(p || {}).map(Number).sort(function (a, b) { return a - b; }).forEach(function (t) { self.tick(p[t]); }); }, 250);
  };
  Feed.prototype.fail = function (err) {
    var self = this; this.state = 'error'; this.err = err; this.tell('state');
    clearTimeout(this.retryT); if (err !== 'tf') this.retryT = setTimeout(function () { if (!self.dead && self.refs) { P.forget(HOST); self.start(); } }, 30000);
  };
  Feed.prototype.start = function () {
    var self = this, tf = this.tf;
    clearInterval(this.poller); this.poller = null;
    if (tf.base === '1s') return this.startSec();
    if (tf.tick) return this.startTick();
    if (!IV[tf.base] || tf.sec < 60) return this.fail('tf');
    this.state = 'load'; this.tell('state');
    /* one page of the longest step the chart needs; deeper history is asked for only when the visitor scrolls back */
    ohlc(this.I.base, tf.base, LIM).then(function (rows) {
      if (self.dead) return; if (!rows.length) throw new Error('empty');
      self.base = rows; self.src = HOST; self.err = null; self.full = rows.length < LIM - 20; self.at = Date.now();
      if (!self.trs) self.trs = trades(self.I.base, function (r) { self.trade(r); });
      self.rebuild(); self.tell('reset'); self.poll();
    }).catch(function (e) { if (!self.dead) self.fail(/unreachable/.test(String(e && e.message)) ? 'exdown' : 'nodata'); });
  };
  /* seconds: the candles come from the trades alone (Bitstamp serves no candles shorter than a minute), so the chart
     holds the last day; each trade moves the candle at once (Omid Dabbaghchi Mokri) */
  Feed.prototype.startSec = function () {
    var self = this; this.state = 'load'; this.full = true; this.tell('state');
    if (!this.trs) this.trs = trades(this.I.base, function (r) { if (r) self.trade(r); else self.fromTrades(); });
    this.fromTrades();
    clearTimeout(this.secT); this.secT = setTimeout(function () { if (!self.dead && !self.base.length) self.fail('nodata'); }, 45000);
  };
  Feed.prototype.fromTrades = function () {
    var T = TR[this.I.base]; if (this.dead || !T || !T.ready) return;
    var b = secBars(T.list); if (!b.length) return;
    this.base = b; this.src = HOST; this.err = null; this.at = Date.now();
    this.rebuild(); this.state = 'poll'; this.tell('reset'); this.tell('state');
  };
  Feed.prototype.startTick = function () {
    var self = this; this.state = 'load'; this.full = true; this.tell('state');
    if (!this.trs) this.trs = trades(this.I.base, function (r) { if (r) self.tickTrade(r); else self.fromTicks(); });
    this.fromTicks();
    clearTimeout(this.secT); this.secT = setTimeout(function () { if (!self.dead && !self.bars.length) self.fail('nodata'); }, 45000);
  };
  Feed.prototype.fromTicks = function () {
    var T = TR[this.I.base]; if (this.dead || !T || !T.ready || !T.list.length) return;
    var B = [], n = this.tf.tick; for (var i = 0; i < T.list.length; i++) addTick(B, T.list[i], n);
    if (B.length > MAXBASE) B = B.slice(-MAXBASE);
    this.pendK = null; this.base = B; this.bars = B; this.src = HOST; this.err = null; this.at = Date.now();
    this.state = 'poll'; this.tell('reset'); this.tell('state');
  };
  /* trades as they happen: gathered for a quarter second, then each one goes on the last bar or opens the next */
  Feed.prototype.tickTrade = function (r) {
    if (this.dead || !this.bars.length) return;
    (this.pendK = this.pendK || []).push(r); var self = this; if (this.pendT) return;
    this.pendT = setTimeout(function () {
      self.pendT = null; var L = self.pendK || []; self.pendK = null; if (self.dead || !self.bars.length) return;
      L.forEach(function (x) { var res = addTick(self.bars, x, self.tf.tick); self.at = Date.now(); self.tell('tick', { bar: res.bar, isNew: res.isNew, closed: false }); });
    }, 250);
  };
  Feed.prototype.tick = function (b) {
    if (this.dead || !ok(b)) return;
    var B = this.base, n = B.length, last = n ? B[n - 1] : null;
    if (last && b.t < last.t) return;
    if (last && last.t === b.t) B[n - 1] = b; else B.push(b);
    var tf = this.tf, k = P.bucket(b.t, tf), bars = this.bars, lb = bars[bars.length - 1], nb = null;
    if (tf.ratio === 1) nb = { t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v };
    else for (var i = B.length - 1; i >= 0 && B[i].t >= k; i--) {
      var x = B[i];
      if (!nb) nb = { t: k, o: x.o, h: x.h, l: x.l, c: x.c, v: x.v };
      else { nb.o = x.o; if (x.h > nb.h) nb.h = x.h; if (x.l < nb.l) nb.l = x.l; nb.v += x.v; }
    }
    if (!nb || (lb && nb.t < lb.t)) return;
    var isNew = !lb || nb.t > lb.t;
    if (isNew) bars.push(nb); else bars[bars.length - 1] = nb;
    var T = this.trs && TR[this.I.base]; if (T && T.ready && nb.t >= T.from) { carry(nb, T.list, Infinity); if (isNew && lb && lb.t >= T.from) carry(lb, T.list, nb.t); }
    this.at = Date.now(); this.tell('tick', { bar: nb, isNew: isNew, closed: false });
  };
  Feed.prototype.poll = function () {
    var self = this; clearInterval(this.poller);
    this.state = 'poll'; this.tell('state');
    this.poller = setInterval(function () {
      if (self.dead || document.hidden || self.pbusy) return;
      self.pbusy = true;
      ohlc(self.I.base, self.tf.base, 3).then(function (rows) { self.pbusy = false; self.miss = 0; rows.forEach(function (r) { self.tick(r); }); },
        function () { self.pbusy = false; if ((self.miss = (self.miss || 0) + 1) >= 6) { self.miss = 0; self.start(); } });
    }, P.saver ? 60000 : 10000);
  };
  Feed.prototype.more = function () {
    var self = this, tf = this.tf, step = IV[tf.base];
    if (this.busy || this.full || !this.base.length || this.base.length >= MAXBASE) return Promise.resolve(false);
    this.busy = true;
    var before = this.bars.length, first = this.base[0].t;
    return ohlc(this.I.base, tf.base, LIM, Math.max(1, first - step * LIM), first - 1).then(function (r) {
      self.busy = false; if (self.dead) return false;
      r = r.filter(function (b) { return b.t < first; });
      if (r.length < LIM - 20) self.full = true;
      if (!r.length) return false;
      self.base = merge(self.base, r); self.rebuild(); self.tell('more', self.bars.length - before); return true;
    }, function () { self.busy = false; return false; });
  };
  Feed.prototype.catchup = function () { if (!this.dead && Date.now() - (this.at || 0) > 60000) { if (this.tf.base === '1s') this.fromTrades(); else if (this.tf.tick) this.fromTicks(); else this.start(); } };
  Feed.prototype.stop = function () { this.dead = true; clearInterval(this.poller); clearTimeout(this.retryT); clearTimeout(this.secT); clearTimeout(this.pendT); if (this.trs) { this.trs(); this.trs = null; } delete FEEDS[this.key]; };

  var feed0 = P.feed;
  P.feed = function (sym, tfId, fn, ex) {
    if (!RE.test(String(sym || ''))) return feed0(sym, tfId, fn, ex);
    var tf = P.parseTF(tfId); if (!tf) return null;
    var key = sym + '|' + tf.id, F = FEEDS[key];
    if (!F) { F = FEEDS[key] = new Feed(sym, tf); F.start(); }
    clearTimeout(F.killT); F.subs.push(fn); F.refs++;
    if (F.bars.length) setTimeout(function () { if (F.subs.indexOf(fn) >= 0) fn('reset', F); }, 0);
    return { feed: F, off: function () {
      var i = F.subs.indexOf(fn); if (i < 0) return; F.subs.splice(i, 1);
      if (--F.refs <= 0) F.killT = setTimeout(function () { if (F.refs <= 0) F.stop(); }, 20000);
    } };
  };
  var hidAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { hidAt = Date.now(); return; }
    if (hidAt && Date.now() - hidAt > 60000) Object.keys(FEEDS).forEach(function (k) { try { FEEDS[k].catchup(); } catch (e) { } });
    hidAt = 0;
  });

  /* ---------------------------------------------------------------- replay and "go to the first candle" */
  var hist0 = P.history, first0 = P.firstBars;
  P.history = function (sym, tfId, startMs, endMs) {
    if (!RE.test(String(sym || ''))) return hist0(sym, tfId, startMs, endMs);
    var I = P.inst(sym), tf = P.parseTF(tfId); if (!tf || !IV[tf.base] || tf.sec < 60) return Promise.reject(new Error('tf'));
    var step = IV[tf.base], a = Math.floor(startMs / 1000), b = Math.ceil(endMs / 1000);
    var pages = Math.min(6, Math.max(1, Math.ceil((b - a) / step / LIM))), reqs = [];
    for (var k = 0; k < pages; k++) reqs.push(ohlc(I.base, tf.base, LIM, a + k * LIM * step, Math.min(b, a + (k + 1) * LIM * step - 1)));
    return Promise.all(reqs).then(function (rs) { var all = []; rs.forEach(function (r) { all = merge(all, r); }); return P.aggregate(all, tf); });
  };
  P.firstBars = function (sym, tfId) {
    if (!RE.test(String(sym || ''))) return first0(sym, tfId);
    var I = P.inst(sym), tf = P.parseTF(tfId); if (!tf || !IV[tf.base] || tf.sec < 60) return Promise.reject(new Error('tf'));
    return ohlc(I.base, tf.base, LIM, 1).then(function (r) { return P.aggregate(r, tf); });
  };

  /* ---------------------------------------------------------------- prices for lists
     Bitstamp's ticker endpoint does not allow a browser to read it, so the day's candle is used instead: it carries
     the open, high, low, last and volume this needs, from the same source as the chart. */
  var WATCH = [], WP = null, watch0 = P.tickers.watch;
  /* every market on screen, four requests at a time; one that has a price less than 30 seconds old is not asked again
     while the list is scrolled (the first 12 only were asked, so the rows after them stayed empty; Omid Dabbaghchi Mokri) */
  var Q = [], BUSY = 0, ASKED = {};
  function prices() {
    if (!WATCH.length || document.hidden) return;
    var now = WATCH.filter(function (s) { return !(ASKED[s] > Date.now() - 30000); });
    /* rows scrolled past before their answer came still get one, after the ones on screen */
    Q = now.concat(Q.filter(function (s) { return !P.tickers.d[s] && now.indexOf(s) < 0; })); pump();
  }
  P._bsAsk = function (l) { l.forEach(function (s) { if (RE.test(s) && Q.indexOf(s) < 0 && !(ASKED[s] > Date.now() - 30000)) Q.push(s); }); pump(); };      /* keep.js */
  function pump() {
    while (BUSY < 4 && Q.length) (function (s) {
      var b = P.inst(s).base; BUSY++; ASKED[s] = Date.now();
      function next() { BUSY--; pump(); }
      P.ifUp(HOST, function () { return P.getJSON(API + 'ohlc/' + pairOf(b) + '/?step=86400&limit=1', 10000); }).then(function (j) {
        var a = j && j.data && j.data.ohlc, k = a && a[a.length - 1]; if (!k) return;
        var r = row(k); if (!ok(r)) return;
        P._tkPut(s, { c: r.c, o: r.o, h: r.h, l: r.l, q: r.v * r.c, src: HOST, t: (r.t + 86400) * 1000 });
      }).catch(function () { delete ASKED[s]; }).then(next);
    })(Q.shift());
  }
  P.tickers.watch = function (syms) {
    var mine = [], rest = [];
    (syms || []).forEach(function (s) { (RE.test(s) ? mine : rest).push(s); });
    WATCH = mine; clearInterval(WP); WP = null;
    if (mine.length) { prices(); WP = setInterval(prices, P.saver ? 180000 : 45000); }
    watch0(rest);
  };

  /* ---------------------------------------------------------------- the list people pick from: every BASE/USD market
     Bitstamp trades now (one small request, kept for six hours) */
  var UNI = null;
  function universe() {
    if (UNI) return UNI;
    var c = P.store ? P.store.get('ek_pro_bsx', null) : null;
    UNI = (c && c.t > Date.now() - 216e5 && Array.isArray(c.s) && c.s.length ? Promise.resolve(c.s) : P.listOr(function () {
      return P.ifUp(HOST, function () { return P.getJSON(API + 'trading-pairs-info/', 15000); }).then(function (a) {
        var s = (Array.isArray(a) ? a : []).map(function (x) {
          if (!x || x.trading !== 'Enabled') return null;
          var m = /^([a-z0-9]{1,12})usd$/.exec(String(x.url_symbol || '')); return m ? m[1].toUpperCase() : null;
        }).filter(Boolean);
        if (!s.length) throw new Error('empty');
        if (P.store) P.store.set('ek_pro_bsx', { t: Date.now(), s: s }); return s;
      });
    }, function () { return c && Array.isArray(c.s) && c.s.length ? c.s : MAJOR.slice(); }, function () { UNI = null; })).then(function (s) {
        var has = {}; s.forEach(function (b) { has[b] = 1; });
        var rank = {}; MAJOR.forEach(function (b, i) { rank[b] = i; });
        return Object.keys(has).sort(function (a, b) { return (rank[a] == null ? 999 : rank[a]) - (rank[b] == null ? 999 : rank[b]) || (a < b ? -1 : 1); }).map(function (b) { return b + '_BS'; });
      });
    UNI.then(function (l) { if (!l.length) UNI = null; });
    return UNI;
  }
  P.bsList = universe;
  var markets0 = P.markets;
  if (markets0) P.markets = function () {
    return Promise.all([markets0(), universe().catch(function () { return []; })]).then(function (r) {
      var m = r[0];
      m.bs = r[1].filter(function (s) { return P.hasLogo ? P.hasLogo(s) : true; });
      return m;
    });
  };
})();
