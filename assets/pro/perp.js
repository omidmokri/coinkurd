/* entekhab.net — /market/: perpetual futures. Author: Omid Dabbaghchi Mokri. <BASE>_PERP is Binance's USDⓈ-M perpetual BASEUSDT: every coin there,
   and the gold, silver, oil, index and share contracts Binance lists the same way.
     past    the site's own store (data/ohlc/<BASE>_PERP, scripts/ohlc_store.py: Binance's public archive) for the
             contracts kept there, on 1h, 4h, 1d and 1w, back to each contract's first day
     recent  Binance futures' public klines, from the last stored candle to now, asked again every few seconds
   Binance futures does not answer on every network (from Iran usually not at all). Where it does not, the same
   contract's public candles come from Bybit's USDT perpetuals, then OKX's USDT swaps (OKX lists 1000PEPE as PEPE:
   its prices are scaled to the contract's own unit). Only where none answers does a stored contract show its stored
   history (marked as the site's snapshot, with its time) and the others say that the source cannot be reached.
   Where none of the exchanges answers on the visitor's network (Iran, mostly), the contract's latest candles come
   from the site's own server (77-216-236-152.sslip.io, in Germany), which asks Binance futures itself: the same
   candles, shown as coming through entekhab. Nothing is computed or filled in. No order is ever sent: these are public price candles only. */
(function () {
  'use strict';
  var P = window.PRO; if (!P || !P.feed || !P.inst || !P.getJSON) return;
  var FAPI = 'https://fapi.binance.com/fapi/v1/', HOST = 'binancef';
  var IV = { '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '6h': 21600, '8h': 28800, '12h': 43200, '1d': 86400, '3d': 259200, '1w': 604800, '1M': 2592000 };
  var STORED = { '1h': 1, '4h': 1, '1d': 1, '1w': 1 }, MAXBASE = 60000;
  function N(fa, ckb, ar, en) { return { fa: fa, ckb: ckb, ar: ar, en: en }; }
  /* the contracts that are not coins: name and icon (a coin uses its own logo, and is not listed without one) */
  var TRAD = {
    XAU: [N('طلا (انس جهانی)', 'زێڕ (ئۆنسی جیهانی)', 'الذهب (أونصة)', 'Gold (ounce)'), '/assets/pro/ic/ons.svg'], XAG: [N('نقره (انس)', 'زیو (ئۆنس)', 'الفضة (أونصة)', 'Silver (ounce)'), '/assets/pro/ic/silver.svg'],
    XPT: [N('پلاتین', 'پلاتین', 'البلاتين', 'Platinum')], XPD: [N('پالادیوم', 'پاڵادیۆم', 'البلاديوم', 'Palladium')], COPPER: [N('مس', 'مس', 'النحاس', 'Copper')],
    CL: [N('نفت وست تگزاس', 'نەوتی وێست تێکساس', 'نفط غرب تكساس', 'WTI crude oil')], BZ: [N('نفت برنت', 'نەوتی برێنت', 'نفط برنت', 'Brent crude oil'), 'gb'], NATGAS: [N('گاز طبیعی', 'گازی سروشتی', 'الغاز الطبيعي', 'Natural gas')],
    SPY: [N('اس‌اند‌پی ۵۰۰', 'ئێس ئەند پی ٥٠٠', 'إس آند بي 500', 'S&P 500')], QQQ: [N('نزدک ۱۰۰', 'نازداک ١٠٠', 'ناسداك 100', 'Nasdaq 100')],
    NVDA: [N('انویدیا', 'ئێنڤیدیا', 'إنفيديا', 'Nvidia')], TSLA: [N('تسلا', 'تێسلا', 'تسلا', 'Tesla')], AAPL: [N('اپل', 'ئەپڵ', 'آبل', 'Apple')], MSFT: [N('مایکروسافت', 'مایکرۆسۆفت', 'مايكروسوفت', 'Microsoft')],
    GOOGL: [N('آلفابت (گوگل)', 'ئەلفابێت (گووگڵ)', 'ألفابت (غوغل)', 'Alphabet (Google)')], AMZN: [N('آمازون', 'ئەمازۆن', 'أمازون', 'Amazon')], META: [N('متا', 'مێتا', 'ميتا', 'Meta')],
    AMD: [N('ای‌ام‌دی', 'ئەی ئێم دی', 'إيه إم دي', 'AMD')], NFLX: [N('نتفلیکس', 'نێتفلیکس', 'نتفليكس', 'Netflix')], COIN: [N('کوین‌بیس', 'کۆینبەیس', 'كوين بيس', 'Coinbase')],
    MSTR: [N('استراتژی (مایکرواستراتژی)', 'ستراتیجی', 'ستراتيجي', 'Strategy')], HOOD: [N('رابین‌هود', 'ڕۆبینهوود', 'روبن هود', 'Robinhood')], PLTR: [N('پلنتیر', 'پالانتیر', 'بالانتير', 'Palantir')],
    SKHYNIX: [N('اس‌کی هاینیکس', 'ئێس کەی هاینیکس', 'إس كيه هاينكس', 'SK hynix'), 'kr'], SAMSUNG: [N('سامسونگ', 'سامسۆنگ', 'سامسونغ', 'Samsung'), 'kr']
  };
  var MAJOR = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE', 'ADA', 'LINK'];
  var RE = /^([A-Z0-9]{1,12})_PERP$/;
  function coinOf(b) { return b.replace(/^1000000|^1000/, ''); }                 /* 1000PEPE is PEPE's contract */
  function lang() { var A = P.app; return A && A.LANG ? A.LANG() : 'fa'; }

  /* ---------------------------------------------------------------- what a symbol is */
  var inst0 = P.inst;
  P.inst = function (sym) {
    var m = RE.exec(String(sym || '')); if (!m) return inst0(sym);
    var b = m[1], t = TRAD[b];
    if (t) return { sym: sym, kind: 'perp', base: b, quote: 'USDT', name: t[0], logo: t[1] && t[1][0] === '/' ? t[1] : '/assets/pro/flags/' + (t[1] || 'us') + '.svg', coin: null, src: 'Binance Futures', minSec: 60, trad: true };
    var c = coinOf(b);
    return { sym: sym, kind: 'perp', base: b, quote: 'USDT', logo: '/data/logos/' + c + '.png', coin: c, src: 'Binance Futures', minSec: 60 };
  };
  var pair0 = P.pair;
  P.pair = function (sym, short) {
    var i = RE.test(String(sym || '')) ? P.inst(sym) : null; if (!i) return pair0(sym, short);
    return short || !i.name ? i.base + 'USDT.P' : (i.name[lang()] || i.name.en) + ' (' + i.base + 'USDT.P)';
  };
  P.isPerp = function (sym) { return RE.test(String(sym || '')); };

  /* ---------------------------------------------------------------- Binance futures' public candles */
  function row(k) { var b = { t: Math.floor(k[0] / 1000), o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }; if (k[9] != null && isFinite(+k[9])) b.tb = +k[9]; return b; }
  function ok(b) { return b && b.t > 0 && b.o > 0 && b.c > 0 && b.h >= Math.max(b.o, b.c) && b.l > 0 && b.l <= Math.min(b.o, b.c) && isFinite(b.h) && b.v >= 0; }
  /* the other sources for the same contract, used only when Binance futures does not answer on this network */
  var BYIV = { '1m': '1', '3m': '3', '5m': '5', '15m': '15', '30m': '30', '1h': '60', '2h': '120', '4h': '240', '6h': '360', '12h': '720', '1d': 'D', '1w': 'W', '1M': 'M' };
  var OKIV = { '1m': '1m', '3m': '3m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1H', '2h': '2H', '4h': '4H', '6h': '6Hutc', '12h': '12Hutc', '1d': '1Dutc', '3d': '3Dutc', '1w': '1Wutc', '1M': '1Mutc' };
  /* pages back from the end (or now) until the start or the limit is reached; a continuation (start, no end) that cannot
     reach its start throws 'gap', so the chart shows the latest candles instead of a hole */
  function back(page, size, iv, limit, start, end) {
    var sec = IV[iv], rows = [], to = end || 0, n = 0, want = Math.max(1, limit | 0 || 1000), sz = start ? size : Math.min(size, want);
    function step() {
      return page(to, sz).then(function (r) {
        r = r.filter(ok); if (!r.length) return done(true);
        rows = merge(r, rows); n++;
        var first = rows[0].t;
        if ((start && first * 1000 <= start) || (!start && rows.length >= want) || r.length < sz || n >= (start && !end ? 3 : 8)) return done(r.length < sz);
        to = first * 1000 - 1; return step();
      });
    }
    function done(ended) {
      if (start) {
        var from = Math.floor(start / 1000);
        if (!end && rows.length && rows[0].t > from + sec && !ended) throw new Error('gap');
        rows = rows.filter(function (b) { return b.t >= from; });
        return rows.slice(0, want);
      }
      return rows.slice(-want);
    }
    return step();
  }
  function byKl(base, iv, limit, start, end) {
    if (!BYIV[iv]) return Promise.reject(new Error('tf'));
    return P.ifUp('bybit', function () {
      return back(function (to, size) {
        var u = 'https://api.bybit.com/v5/market/kline?category=linear&symbol=' + base + 'USDT&interval=' + BYIV[iv] + '&limit=' + size + (to ? '&end=' + to : '');
        return P.getJSON(u, 9000).then(function (j) {
          if (!j || j.retCode !== 0 || !j.result || !Array.isArray(j.result.list)) throw new Error('bybit');
          return j.result.list.slice().reverse().map(function (k) { return { t: Math.floor(k[0] / 1000), o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }; });
        });
      }, 1000, iv, limit, start, end);
    });
  }
  function okKl(base, iv, limit, start, end) {
    if (!OKIV[iv]) return Promise.reject(new Error('tf'));
    var m = /^1000000/.test(base) ? 1e6 : /^1000/.test(base) ? 1e3 : 1, coin = coinOf(base);   /* 1000PEPE = 1000 × PEPE */
    return P.ifUp('okx', function () {
      return back(function (to, size) {
        var u = 'https://www.okx.com/api/v5/market/' + (to ? 'history-candles' : 'candles') + '?instId=' + coin + '-USDT-SWAP&bar=' + OKIV[iv] + '&limit=' + size + (to ? '&after=' + to : '');
        return P.getJSON(u, 9000).then(function (j) {
          if (!j || j.code !== '0' || !Array.isArray(j.data)) throw new Error('okx');
          return j.data.slice().reverse().map(function (k) { return { t: Math.floor(k[0] / 1000), o: k[1] * m, h: k[2] * m, l: k[3] * m, c: k[4] * m, v: k[6] / m }; });
        });
      }, 300, iv, limit, start, end);
    });
  }
  /* the site's own server: the latest candles only (no paging back), asked of Binance futures from Germany */
  var SRV = 'https://77-216-236-152.sslip.io/v1/';
  function srvKl(base, iv, limit, start, end) {
    if (end) return Promise.reject(new Error('srv'));
    return P.getJSON(SRV + 'candles?s=' + base + '_PERP&tf=' + iv, 15000).then(function (j) {
      if (!j || !Array.isArray(j.k)) throw new Error('srv');
      var r = j.k.map(function (k) { return { t: Math.floor(+k[0] > 1e11 ? k[0] / 1000 : +k[0]), o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }; }).filter(ok);
      if (start) {
        var from = Math.floor(start / 1000);
        if (r.length && r[0].t > from + IV[iv]) throw new Error('gap');
        r = r.filter(function (b) { return b.t >= from; });
      }
      return r.slice(-Math.max(1, limit | 0 || 1000));
    });
  }
  function tag(src) { return function (r) { r.src = src; return r; }; }
  var ALT = null;   /* the source that answered last time Binance did not, tried first next time */
  function kl(base, iv, limit, start, end) {
    if (!/^[A-Z0-9]{1,12}$/.test(base) || !IV[iv]) return Promise.reject(new Error('sym'));
    var u = FAPI + 'klines?symbol=' + base + 'USDT&interval=' + iv + '&limit=' + Math.max(1, Math.min(1500, limit | 0 || 1000)) + (start ? '&startTime=' + Math.round(start) : '') + (end ? '&endTime=' + Math.round(end) : '');
    return P.ifUp(HOST, function () { return P.getJSON(u, 12000); }).then(function (a) { if (!Array.isArray(a)) throw new Error('bad'); return tag(HOST)(a.map(row).filter(ok)); }, function (e) {
      if (!/unreachable/.test(String(e && e.message))) throw e;
      /* gold, oil, shares …: only the site's server (Bybit and OKX name these contracts differently) */
      var alts = TRAD[base] ? ['srv'] : ALT === 'srv' ? ['srv', 'bybit', 'okx'] : ALT === 'okx' ? ['okx', 'bybit', 'srv'] : ['bybit', 'okx', 'srv'];
      function go(i, last) {
        if (i >= alts.length) throw last && last.message === 'gap' ? last : e;
        var f = alts[i] === 'bybit' ? byKl : alts[i] === 'okx' ? okKl : srvKl;
        return f(base, iv, limit, start, end).then(function (r) { if (!r.length && !end && !start) throw new Error('empty'); ALT = alts[i]; return tag(alts[i])(r); },
          function (x) { if (x && x.message === 'gap') throw x; return go(i + 1, x); });
      }
      return go(0, null);
    });
  }
  function merge(into, rows) {
    if (!rows.length) return into;
    var m = {}; into.forEach(function (b) { m[b.t] = b; }); rows.forEach(function (b) { m[b.t] = b; });
    return Object.keys(m).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return m[k]; });
  }

  /* ---------------------------------------------------------------- the feed: one contract + timeframe */
  var FEEDS = {};
  function Feed(sym, tf) {
    this.sym = sym; this.tf = tf; this.key = sym + '|' + tf.id; this.I = P.inst(sym); this.base = []; this.bars = []; this.subs = []; this.refs = 0;
    this.state = 'load'; this.src = null; this.at = null; this.err = null; this.full = false; this.busy = false; this.dead = false; this.stored = false; this.poller = null;
  }
  Feed.prototype.tell = function (what, x) { var s = this; this.subs.slice().forEach(function (f) { try { f(what, s, x); } catch (e) { if (window.console) console.error(e); } }); };
  Feed.prototype.rebuild = function () {
    if (this.base.length > MAXBASE) this.base = this.base.slice(-MAXBASE);
    var bars = P.aggregate(this.base, this.tf);
    if (this.tf.ratio > 1 && bars.length && this.base[0].t !== bars[0].t && !this.full) bars.shift();     /* the oldest bucket starts before the history does */
    this.bars = bars;
  };
  Feed.prototype.fail = function (err) {
    var self = this; this.state = 'error'; this.err = err; this.tell('state');
    clearTimeout(this.retryT); if (err !== 'tf') this.retryT = setTimeout(function () { if (!self.dead && self.refs) { P.forget(HOST); self.start(); } }, 30000);
  };
  Feed.prototype.start = function () {
    var self = this, tf = this.tf, iv = tf.base, sec = IV[iv];
    clearInterval(this.poller); this.poller = null;
    if (!sec || tf.sec < 60) return this.fail('tf');
    this.bank = false; this.state = 'load'; this.tell('state');
    var need = tf.ratio === 1 ? 1000 : Math.min(6000, 600 * tf.ratio);
    var fromStore = STORED[iv] && P.storeRows ? P.storeRows(this.sym, iv, need, null) : Promise.reject(new Error('not stored'));
    fromStore.then(function (S) {
      if (self.dead) return; if (!S.rows.length) throw new Error('empty');
      self.base = S.rows; self.stored = true; self.full = S.done; self.src = 'store'; self.err = null; self.rebuild(); self.tell('reset');
      var from = S.rows[S.rows.length - 1].t + sec;
      /* the candles after the last stored one. A gap too long for two requests means the store is far behind: then the
         exchange's own latest candles are shown instead, never a chart with a hole in it */
      return kl(self.I.base, iv, 1500, from * 1000).then(function (r) {
        if (r.length < 1500) return r;
        return kl(self.I.base, iv, 1500, (r[r.length - 1].t + sec) * 1000).then(function (r2) { if (r2.length >= 1500) throw new Error('gap'); return r.concat(r2); });
      }).then(function (rows) {
        if (self.dead) return;
        self.base = merge(self.base, rows); self.src = rows.src || HOST; self.at = Date.now(); self.rebuild(); self.tell('reset'); self.poll();
      }, function (e) {
        if (self.dead) return;
        if (e && e.message === 'gap') { self.stored = false; return self.live(); }
        self.src = 'site'; self.state = 'snap'; self.at = S.last * 1000; self.meta = { src: { label: 'Binance Futures' } }; self.tell('state');
        clearTimeout(self.retryT); self.retryT = setTimeout(function () { if (!self.dead && self.refs) { P.forget(HOST); self.start(); } }, 120000);
      });
    }, function () { if (!self.dead) return self.live(); });
  };
  Feed.prototype.live = function () {
    var self = this, tf = this.tf;
    return kl(this.I.base, tf.base, 1500).then(function (rows) {
      if (self.dead) return; if (!rows.length) throw new Error('empty');
      self.base = rows; self.src = rows.src || HOST; self.err = null; self.full = rows.src === 'srv' || rows.length < (rows.src && rows.src !== HOST ? 900 : 1400); self.at = Date.now(); self.rebuild(); self.tell('reset'); self.poll();
    }).catch(function (e) {
      if (self.dead) return;
      return self.fromBank().catch(function () { if (!self.dead) self.fail(/unreachable/.test(String(e && e.message)) ? 'exdown' : 'nodata'); });
    });
  };
  /* none of the exchanges answers and the site keeps no candles of this contract: the coin's own contract on Hyperliquid,
     from the site's open bank (data.js), under that name and with its time; the exchanges are asked again every two minutes */
  Feed.prototype.fromBank = function () {
    var self = this, tf = this.tf, sec = IV[tf.base]; clearInterval(this.poller); this.poller = null;
    if (this.I.trad || !P.bankRows) return Promise.reject(new Error('none'));
    return P.bankRows(this.sym, sec, tf.ratio === 1 ? 1000 : Math.min(6000, 600 * tf.ratio), null).then(function (S) {
      var z = S.rows[S.rows.length - 1]; if (!z) throw new Error('none');
      return P._sameCoin(self.sym, z.c).then(function () { return S; });
    }).then(function (S) {
      if (self.dead) return;
      self.base = S.rows; self.bank = true; self.stored = false; self.full = S.done; self.src = 'hyper'; self.err = null; self.at = S.last * 1000; self.state = 'snap';
      self.rebuild(); self.tell('reset'); self.tell('state');
      clearTimeout(self.retryT); self.retryT = setTimeout(function () { if (!self.dead && self.refs) { P.forget(HOST); self.start(); } }, 120000);
    });
  };
  Feed.prototype.tick = function (b) {
    if (this.dead || !ok(b)) return;
    var B = this.base, n = B.length, last = n ? B[n - 1] : null;
    if (last && b.t < last.t) return;
    if (last && last.t === b.t) B[n - 1] = b; else B.push(b);
    var tf = this.tf, k = P.bucket(b.t, tf), bars = this.bars, lb = bars[bars.length - 1], nb = null;
    if (tf.ratio === 1) { nb = { t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v }; if (b.tb != null) nb.tb = b.tb; }
    else for (var i = B.length - 1; i >= 0 && B[i].t >= k; i--) {
      var x = B[i];
      if (!nb) { nb = { t: k, o: x.o, h: x.h, l: x.l, c: x.c, v: x.v }; if (x.tb != null) nb.tb = x.tb; }
      else { nb.o = x.o; if (x.h > nb.h) nb.h = x.h; if (x.l < nb.l) nb.l = x.l; nb.v += x.v; if (nb.tb != null) nb.tb = x.tb != null ? nb.tb + x.tb : undefined; }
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
      kl(self.I.base, self.tf.base, 3).then(function (rows) { self.pbusy = false; self.miss = 0; rows.forEach(function (r) { self.tick(r); }); },
        function () { self.pbusy = false; if ((self.miss = (self.miss || 0) + 1) >= 6) { self.miss = 0; self.start(); } });
    }, P.saver ? 30000 : 3000);
  };
  Feed.prototype.more = function () {
    var self = this, tf = this.tf, sec = IV[tf.base];
    if (this.busy || this.full || !this.base.length || this.base.length >= MAXBASE) return Promise.resolve(false);
    this.busy = true;
    var before = this.bars.length, first = this.base[0].t;
    var p = this.bank ? P.bankRows(this.sym, sec, tf.ratio === 1 ? 1000 : Math.min(3000, 300 * tf.ratio), first).then(function (S) { return { rows: S.rows, done: S.done || !S.rows.length }; })
      : this.stored ? P.storeRows(this.sym, tf.base, tf.ratio === 1 ? 1000 : Math.min(3000, 300 * tf.ratio), first).then(function (S) { return { rows: S.rows, done: S.done || !S.rows.length }; })
      : kl(this.I.base, tf.base, 1500, null, first * 1000 - 1).then(function (r) { var d = r.src && r.src !== HOST ? 200 : 1400; r = r.filter(function (b) { return b.t < first; }); return { rows: r, done: r.length < d }; });
    return p.then(function (R) {
      self.busy = false; if (self.dead) return false;
      if (R.done) self.full = true;
      if (!R.rows.length) return false;
      self.base = merge(self.base, R.rows); self.rebuild(); self.tell('more', self.bars.length - before); return true;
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
    var bm = IV[tf.base] * 1000, pages = Math.min(6, Math.max(1, Math.ceil((endMs - startMs) / bm / 1500))), reqs = [];
    for (var k = 0; k < pages; k++) reqs.push(kl(I.base, tf.base, 1500, startMs + k * 1500 * bm, Math.min(endMs, startMs + (k + 1) * 1500 * bm - 1)));
    return Promise.all(reqs).then(function (rs) { var all = []; rs.forEach(function (r) { all = merge(all, r); }); return P.aggregate(all, tf); });
  };
  P.firstBars = function (sym, tfId) {
    if (!RE.test(String(sym || ''))) return first0(sym, tfId);
    var I = P.inst(sym), tf = P.parseTF(tfId); if (!tf || !IV[tf.base] || tf.sec < 60) return Promise.reject(new Error('tf'));
    return kl(I.base, tf.base, 1000, 1).then(function (r) { return P.aggregate(r, tf); });
  };

  /* ---------------------------------------------------------------- prices for lists */
  var WATCH = [], WP = null, watch0 = P.tickers.watch;
  /* change in lists from the open of the current UTC day, as TradingView shows it for Binance perpetuals; the
     ticker only gives 24-hour figures, so each contract's daily candle supplies the day's open (Omid Dabbaghchi Mokri) */
  var PDAY = {};
  function dayOf(s, base) {
    var D = PDAY[s] = PDAY[s] || {}, t0 = Date.now() - Date.now() % 864e5;
    if (D.t === t0) return D;
    if (!D.ask || Date.now() - D.ask > 6e4) {
      D.ask = Date.now();
      P.ifUp(HOST, function () { return P.getJSON(FAPI + 'klines?symbol=' + base + 'USDT&interval=1d&limit=1', 10000); }).then(function (a) {
        var k = Array.isArray(a) && a[a.length - 1]; if (!k || !(+k[1] > 0)) return;
        D.t = +k[0]; D.o = +k[1]; D.h = +k[2]; D.l = +k[3];
      }, function () { });
    }
    return null;
  }
  function put(x) {
    var m = /^([A-Z0-9]{1,12})USDT$/.exec(x && x.symbol || ''); if (!m) return;
    var s = m[1] + '_PERP', on = WATCH.indexOf(s) >= 0; if (!on && !MORE[s]) return; delete MORE[s];
    var c = +x.lastPrice, D = on ? dayOf(s, m[1]) : null;
    if (D && c > 0) { D.h = Math.max(D.h, c); D.l = Math.min(D.l, c); return void P._tkPut(s, { c: c, o: D.o, h: D.h, l: D.l, q: +x.quoteVolume || 0, src: HOST, day: 1 }); }
    P._tkPut(s, { c: c, o: +x.openPrice, h: +x.highPrice, l: +x.lowPrice, q: +x.quoteVolume || 0, src: HOST });
  }
  /* rows of a list that are not on screen: one price each from the same table (keep.js) */
  var MORE = {};
  P._perpAsk = function (l) { l.forEach(function (s) { MORE[s] = 1; }); return P.ifUp(HOST, table).then(function (a) { (Array.isArray(a) ? a : []).forEach(put); }, function () { }); };
  P._perpTrad = TRAD; P._perpCoin = coinOf;                      /* for keep.js */
  /* the whole table is one large answer: it is asked for at most every 25 seconds, however often the list is scrolled */
  var ALL = null;
  function table() {
    if (!ALL || Date.now() - ALL.t > 25000) { ALL = { t: Date.now(), p: P.getJSON(FAPI + 'ticker/24hr', 15000) }; ALL.p.catch(function () { ALL = null; }); }
    return ALL.p;
  }
  function prices() {
    if (!WATCH.length || document.hidden) return;
    if (WATCH.length > 6) return void P.ifUp(HOST, table).then(function (a) { (Array.isArray(a) ? a : []).forEach(put); }, function () { });
    WATCH.forEach(function (s) { P.ifUp(HOST, function () { return P.getJSON(FAPI + 'ticker/24hr?symbol=' + P.inst(s).base + 'USDT', 10000); }).then(put, function () { }); });
  }
  P.tickers.watch = function (syms) {
    var mine = [], rest = [];
    (syms || []).forEach(function (s) { (RE.test(s) ? mine : rest).push(s); });
    WATCH = mine; clearInterval(WP); WP = null;
    if (mine.length) { prices(); WP = setInterval(prices, P.saver ? 120000 : mine.length > 6 ? 30000 : 10000); }
    watch0(rest);
  };

  /* ---------------------------------------------------------------- the list people pick from: every perpetual Binance has now
     (one small request, kept for six hours). Where Binance futures cannot be reached: the contracts the site stores. */
  var UNI = null;
  function universe() {
    if (UNI) return UNI;
    var c = P.store ? P.store.get('ek_pro_fpx', null) : null;
    var ask = function () {
      return P.ifUp(HOST, function () { return P.getJSON(FAPI + 'ticker/price', 15000); }).then(function (a) {
        var s = (Array.isArray(a) ? a : []).map(function (x) { var m = /^([A-Z0-9]{1,12})USDT$/.exec(x && x.symbol || ''); return m ? m[1] : null; }).filter(Boolean);
        if (!s.length) throw new Error('empty');
        if (P.store) P.store.set('ek_pro_fpx', { t: Date.now(), s: s }); return s;
      });
    };
    /* no answer: the list kept last time, else the contracts the site stores, and asked again until it answers */
    UNI = (c && c.t > Date.now() - 216e5 && Array.isArray(c.s) && c.s.length ? Promise.resolve(c.s) : P.listOr(ask, function () {
      if (c && Array.isArray(c.s) && c.s.length) return c.s;
      return P.getJSON('/data/ohlc/index.json?v=' + Math.floor(Date.now() / 6e5), 8000).then(function (j) {
        return Object.keys(j && j.s || {}).map(function (k) { var m = RE.exec(k); return m ? m[1] : null; }).filter(Boolean);
      }, function () { return []; });
    }, function () { UNI = null; })).then(function (s) {
      var has = {}; s.forEach(function (b) { has[b] = 1; });
      var rank = {}; MAJOR.forEach(function (b, i) { rank[b] = i; }); Object.keys(TRAD).forEach(function (b, i) { rank[b] = 100 + i; });
      return Object.keys(has).sort(function (a, b) { return (rank[a] == null ? 999 : rank[a]) - (rank[b] == null ? 999 : rank[b]) || (a < b ? -1 : 1); }).map(function (b) { return b + '_PERP'; });
    });
    UNI.then(function (l) { if (!l.length) UNI = null; });
    return UNI;
  }
  P.perpList = universe;
  var markets0 = P.markets;
  if (markets0) P.markets = function () {
    return Promise.all([markets0(), universe().catch(function () { return []; }), P.logos ? P.logos() : null]).then(function (r) {
      var m = r[0], perp = r[1].filter(function (s) { return P.hasLogo ? P.hasLogo(s) : true; });
      m.perp = perp; m.fut = perp.concat(m.fut || []);
      return m;
    });
  };
})();
