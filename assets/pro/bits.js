/* entekhab.net — /market/: Bitstamp. <BASE>_BS is Bitstamp's own BASE/USD market, the exchange TradingView's
   BITSTAMP:BTCUSD comes from, so a chart drawn there lands on the same prices here.
     candles  Bitstamp's public OHLC endpoint (no key, no account), 1m up to 3d; 1w and 1M are built from 1d
     prices   the same endpoint, one small request per symbol on screen
   Bitstamp answers from most networks; where it does not, the chart says the source cannot be reached rather than
   showing a price from somewhere else. Nothing is computed or filled in, and no order is ever sent. */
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
    return { sym: sym, kind: 'bs', base: b, quote: 'USD', logo: '/data/logos/' + b + '.png', coin: b, src: 'Bitstamp', minSec: 60 };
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
    this.bars = bars;
  };
  Feed.prototype.fail = function (err) {
    var self = this; this.state = 'error'; this.err = err; this.tell('state');
    clearTimeout(this.retryT); if (err !== 'tf') this.retryT = setTimeout(function () { if (!self.dead && self.refs) { P.forget(HOST); self.start(); } }, 30000);
  };
  Feed.prototype.start = function () {
    var self = this, tf = this.tf;
    clearInterval(this.poller); this.poller = null;
    if (!IV[tf.base] || tf.sec < 60) return this.fail('tf');
    this.state = 'load'; this.tell('state');
    /* one page of the longest step the chart needs; deeper history is asked for only when the visitor scrolls back */
    ohlc(this.I.base, tf.base, LIM).then(function (rows) {
      if (self.dead) return; if (!rows.length) throw new Error('empty');
      self.base = rows; self.src = HOST; self.err = null; self.full = rows.length < LIM - 20; self.at = Date.now();
      self.rebuild(); self.tell('reset'); self.poll();
    }).catch(function (e) { if (!self.dead) self.fail(/unreachable/.test(String(e && e.message)) ? 'exdown' : 'nodata'); });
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
  Feed.prototype.catchup = function () { if (!this.dead && Date.now() - (this.at || 0) > 60000) this.start(); };
  Feed.prototype.stop = function () { this.dead = true; clearInterval(this.poller); clearTimeout(this.retryT); delete FEEDS[this.key]; };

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
  function prices() {
    if (!WATCH.length || document.hidden) return;
    WATCH.slice(0, 12).forEach(function (s) {
      var b = P.inst(s).base;
      P.ifUp(HOST, function () { return P.getJSON(API + 'ohlc/' + pairOf(b) + '/?step=86400&limit=1', 10000); }).then(function (j) {
        var a = j && j.data && j.data.ohlc, k = a && a[a.length - 1]; if (!k) return;
        var r = row(k); if (!ok(r)) return;
        P._tkPut(s, { c: r.c, o: r.o, h: r.h, l: r.l, q: r.v * r.c, src: HOST });
      }, function () { });
    });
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
    UNI = (c && c.t > Date.now() - 216e5 && Array.isArray(c.s) ? Promise.resolve(c.s) :
      P.ifUp(HOST, function () { return P.getJSON(API + 'trading-pairs-info/', 15000); }).then(function (a) {
        var s = (Array.isArray(a) ? a : []).map(function (x) {
          if (!x || x.trading !== 'Enabled') return null;
          var m = /^([a-z0-9]{1,12})usd$/.exec(String(x.url_symbol || '')); return m ? m[1].toUpperCase() : null;
        }).filter(Boolean);
        if (!s.length) throw new Error('empty');
        if (P.store) P.store.set('ek_pro_bsx', { t: Date.now(), s: s }); return s;
      })).catch(function () { return MAJOR.slice(); }).then(function (s) {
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
