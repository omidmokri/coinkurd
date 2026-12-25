/* entekhab.net — /market/: «تار و پود» (Warp and Weft) as a chart type. Author: Omid Dabbaghchi Mokri
   The drawing itself is tarpod.js; this file feeds it: the chart's own candles, and the finer candles of the same market
   (15 minutes from 1-minute ones, 1 hour from 5-minute, 4 hours from 15-minute, a day from 1-hour), read through the
   page's own feeds, so every market that has them works and nothing new is asked of a server. Finer candles are read only
   while this type is on the chart, only for what is on the screen, never in data-saver mode beyond the first page, and
   never for the blind challenge. Without them the shape says so: dashed, and no order of high and low. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, TP = window.TarPod; if (!TP) return;
  var ID = { 60: '1m', 180: '3m', 300: '5m', 900: '15m', 1800: '30m', 3600: '1h', 14400: '4h', 86400: '1d' };

  function View(cell) {
    var self = this; this.cell = cell; this._d = null; this.loom = null; this.key = ''; this.sub = null; this.wait = 0;
    this._r = { draw: function (tg, pc) { self.draw(tg, pc); } };
  }
  View.prototype.renderer = function () { return this._r; };
  View.prototype.update = function (d) { this._d = d; };
  View.prototype.priceValueBuilder = function (r) { return [r.low, r.high, r.close]; };
  View.prototype.isWhitespace = function (r) { return r.close == null; };
  View.prototype.defaultOptions = function () { return Object.assign({}, (window.LightweightCharts || {}).customSeriesDefaultOptions || {}, { color: '#f7931a' }); };
  View.prototype.off = function () { this.dead = true; clearTimeout(this.wait); if (this.sub) { this.sub.off(); this.sub = null; } this.loom = null; this.key = ''; };
  View.prototype.paint = function () {
    var self = this; if (this.dead || this.raf) return;
    this.raf = requestAnimationFrame(function () { self.raf = 0; var c = self.cell; if (!self.dead && c._cd && c._cd.req) c._cd.req(); });
  };
  /* the loom for what the chart shows now; the finer candles start loading the first time they are wanted */
  View.prototype.sync = function (bars, want) {
    var c = this.cell, f = c.cfg, sec = c.tfSec(), key = f.sym + '|' + f.tf + '|' + (f.ex || '') + '|' + (c.blind ? 1 : 0), self = this;
    if (key !== this.key || !this.loom) { this.key = key; if (this.sub) { this.sub.off(); this.sub = null; } this.asked = false; this.pend = 0; this.extra = null; clearTimeout(this.wait); this.loom = new TP.Loom(sec); }
    this.loom.set(bars);
    if (want && !this.asked && !c.blind && bars.length) {
      this.asked = true;
      var I = P.inst ? P.inst(f.sym) : null, fs = TP.fineSec(sec, I && I.minSec); if (!fs) return;
      var L = this.loom, got = function (F, tick) { if (self.loom !== L || self.dead) return; self.feed = F; if (tick && !tick.isNew && L.fine.length) { L.fine[L.fine.length - 1] = tick.bar; L.ver++; } else self.weft(); self.paint(); if (!tick) c.legendLast(); };
      try {
        this.sub = P.feed(f.sym, ID[fs], function (what, F, x) { if (what !== 'state') got(F, what === 'tick' ? x : null); else if (!F.bars.length && !self.dead && self.loom === L) c.legendLast(); }, I && I.kind === 'usdt' ? f.ex : null);
      } catch (e) { this.sub = null; }
      this.feed = this.sub && this.sub.feed;
    }
  };
  /* scrolled back: only the finer candles of what is on the screen, once the scrolling rests. A market read from the
     site's own store is asked for older pages instead, since those files are already here. */
  View.prototype.older = function (t0, t1) {
    var F = this.feed, self = this; if (!F || !this.sub || !F.bars.length || P.saver || this.cell.replay) return;
    var X = this.extra || (this.extra = []), first = F.bars[0].t, hi = Math.min(t1, first); if (t0 >= first) return;
    for (var i = 0; i < X.length; i++) if (X[i].a <= t0 && X[i].b >= hi) return;          /* read before (or refused before) */
    clearTimeout(this.wait); this.pend = first;
    this.wait = setTimeout(function () {
      self.pend = 0;
      if (self.dead || self.feed !== F) return;
      if (F.stored && F.more && !F.full) { if (!F.busy) F.more().then(function () { self.paint(); }, function () { }); return; }
      var sec = F.tf.sec, w = (hi - t0) * .5, a = Math.max(t0 - w, 0), b = Math.min(hi + w, first); if ((b - a) / sec > 6000) { a = t0; b = hi; } if ((b - a) / sec > 8000) a = b - 8000 * sec;
      var got = { a: a <= t0 ? a : t0, b: b, rows: [] }; X.push(got); if (X.length > 8) X.shift();
      if (!P.history) return; self.pend = first;
      P.history(self.cell.cfg.sym, F.tf.id, a * 1000, b * 1000 - 1).then(function (rows) { self.pend = 0; got.rows = rows || []; if (!self.dead && self.feed === F) { self.weft(); self.paint(); } }, function () { self.pend = 0; });
    }, 350);
  };
  /* everything finer that has been read, oldest first, one row per time */
  View.prototype.weft = function () {
    var F = this.feed, X = (this.extra || []).filter(function (x) { return x.rows.length; }); if (!F || !this.loom) return;
    if (!X.length) { this.loom.setFine(F.bars); return; }
    var m = {}; X.forEach(function (x) { x.rows.forEach(function (r) { m[r.t] = r; }); }); F.bars.forEach(function (r) { m[r.t] = r; });
    this.loom.setFine(Object.keys(m).map(Number).sort(function (a, b) { return a - b; }).map(function (t) { return m[t]; }));
  };
  View.prototype.draw = function (target, pc) {
    var d = this._d, self = this, c = this.cell; if (this.dead || !d || !d.bars || !d.bars.length || !d.visibleRange) return;
    var bars = c.disp, B = d.bars, s = d.barSpacing, a = Math.max(0, Math.floor(d.visibleRange.from) - 1), z = Math.min(B.length - 1, Math.ceil(d.visibleRange.to) + 1), near = s >= TP.LOD.far, was = this.near;
    if (!bars || bars.length !== B.length) return;
    this.near = near; this.sync(bars, near); if (near !== was) requestAnimationFrame(function () { if (!self.dead) c.legendLast(); });   /* the words follow the zoom */
    var L = P.app ? P.app.look() : {}, v0 = Math.max(0, d.visibleRange.from), x0 = B[v0].x;   /* only the bars on the screen carry a place; the one before and the one after are counted from them */
    target.useMediaCoordinateSpace(function (sc) {
      TP.draw(sc.context, self.loom, { x: function (i) { return x0 + (i - v0) * s; }, y: function (p) { return pc(p) || 0; }, s: s, from: a, to: z,
        up: L.up, dn: L.dn, ink: L.text, mute: L.text, bg: L.bg, knot: '#f7931a', body: .42, col: function (i) { var o = B[i] && B[i].originalData; return o && o.kc || null; } });
      if (P.wdir && P.wdir.on()) P.wdir.draw(sc.context, { cell: c, x: function (i) { return x0 + (i - v0) * s; }, y: function (p) { return pc(p) || 0; }, s: s, from: a, to: z, w: sc.mediaSize.width, h: sc.mediaSize.height, up: L.up, dn: L.dn, ink: L.text, bg: L.bg });   /* the chance of up or down (wdir.js) */
    });
    if (near && bars[a]) this.older(bars[a].t, bars[z].t + this.loom.sec);
  };
  /* what the legend says about one period, as plain facts; null when there is nothing to add */
  View.prototype.facts = function (bar) {
    if (this.cell.blind || !bar || !this.cell.disp.length) return null; this.sync(this.cell.disp, false); var L = this.loom;
    var lo = 0, hi = L.length - 1, i = -1; while (lo <= hi) { var m = (lo + hi) >> 1; if (L.bars[m].t === bar.t) { i = m; break; } if (L.bars[m].t < bar.t) lo = m + 1; else hi = m - 1; }
    if (i < 0) return null; var A = P.app, T = A.T, p = L.period(i), long = p.sec > 90000, out = [];
    if (p.order) out.push(T(p.order > 0 ? 'wv_lo' : 'wv_hi', { a: hm(p.order > 0 ? p.tl : p.th, long), b: hm(p.order > 0 ? p.th : p.tl, long) }));
    else if (!this.asked || !this.near) { }   /* far out nothing finer is asked for: not a word about it, rather than "no data" */
    else if (this.sub && this.feed && !this.feed.bars.length && this.feed.state !== 'error' || this.pend && bar.t < this.pend) out.push(T('loading'));
    else out.push(T('wv_unk'));
    if (p.imb != null) { var q = 50 + p.imb * 50; out.push(T(q >= 50 ? 'wv_buy' : 'wv_sell', { p: Math.max(q, 100 - q).toFixed(1) })); }
    if (p.knot) out.push(T('wv_knot')); if (p.tear != null) out.push(T('wv_tear'));
    var wd = P.wdir && P.wdir.on() ? P.wdir.fact(this.cell, bar) : null; if (wd) out.unshift(wd);
    return out;
  };
  var FM = {};
  function hm(t, long) {
    var st = P.app.st(), z = st.tz, o = long ? { day: 'numeric', month: 'short' } : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }; if (z && z !== 'local') o.timeZone = z;
    var l = (document.documentElement.getAttribute('lang') || 'en').split('-')[0], loc = long ? (l === 'ckb' ? 'ckb-IQ' : l === 'fa' ? 'fa-IR' : l) + '-u-ca-' + (st.cal === 'jalali' ? 'persian' : 'gregory') + '-nu-latn' : 'en-GB';
    var k = loc + '|' + (z || '') + '|' + (long ? 1 : 0);
    try { return (FM[k] || (FM[k] = new Intl.DateTimeFormat(loc, o))).format(new Date(t * 1000)); } catch (e) { return ''; }
  }

  /* «how to read it»: six marks, each drawn from the chart's own periods where it has one, from a fixed small example otherwise */
  var KEYS = ['thread', 'body', 'rows', 'knot', 'tear', 'dash'];
  function demo(k) {
    var b = [100, 102, 101, 104, 103], F = [], B = [];
    b.forEach(function (o, i) { var c = i === 4 ? 105 : b[i + 1], v = i === 2 ? 60 : 24, t = i * 3600, r = [o, o + (i % 2 ? 1.4 : -1.2), (o + c) / 2, c + (i % 2 ? -1 : 1.1), c]; if (k === 'tear' && i >= 2) r = r.map(function (x) { return x + 3; });
      var fr = []; for (var j = 0; j < 4; j++) fr.push({ t: t + j * 900, o: r[j], h: Math.max(r[j], r[j + 1]), l: Math.min(r[j], r[j + 1]), c: r[j + 1], v: v * [.7, 1.5, 1.3, .5][j], tb: v * [.7, 1.5, 1.3, .5][j] * (k === 'body' && i === 2 ? .3 : [.62, .4, .55, .5][j]) });
      F = F.concat(fr); B.push({ t: t, o: r[0], h: Math.max.apply(0, fr.map(function (x) { return x.h; })), l: Math.min.apply(0, fr.map(function (x) { return x.l; })), c: r[4], v: fr.reduce(function (a, x) { return a + x.v; }, 0), tb: fr.reduce(function (a, x) { return a + x.tb; }, 0) }); });
    var L = new TP.Loom(3600).set(B); if (k !== 'dash') L.setFine(F);
    for (var i = 0; i < 5; i++) { var p = L.period(i); p.vr = i === 2 && (k === 'thread' || k === 'knot') ? 2.4 : 1; p.against = k === 'body' && i === 2; p.knot = k === 'knot' && i === 2; p.tear = k === 'tear' && i === 2 ? L.bars[1].c : null; }
    return L;
  }
  P.weaveGuide = function () {
    var A = P.app, T = A.T, look = A.look(), box = A.h('<div class="pm-wvg"><p class="pm-p"></p><div class="pm-wvk"></div><p class="pm-enote"></p></div>');
    box.querySelector('.pm-p').textContent = T('wvg_top'); box.querySelector('.pm-enote').textContent = T('wvg_end');
    KEYS.forEach(function (k) { var r = A.h('<div class="pm-wvr"><canvas width="240" height="184" aria-hidden="true"></canvas><div><b></b><span></span></div></div>'); r.querySelector('b').textContent = T('wvg_' + k); r.querySelector('span').textContent = T('wvg_' + k + '_t'); box.querySelector('.pm-wvk').appendChild(r); });
    A.modal(T('wv_guide').replace(/…$/, ''), box, { wide: true, nofocus: true });
    Array.prototype.forEach.call(box.querySelectorAll('canvas'), function (cv, n) {
      var k = KEYS[n], L = demo(k), c = cv.getContext('2d'), a = k === 'rows' ? 1 : k === 'dash' ? 0 : 1, z = k === 'rows' ? 1 : k === 'dash' ? 4 : 3, hi = -1e9, lo = 1e9, i, W = 120, H = 92; c.scale(2, 2);
      for (i = a; i <= z; i++) { hi = Math.max(hi, L.bars[i].h); lo = Math.min(lo, L.bars[i].l); }
      var s = (W - 14) / (z - a + 1); TP.draw(c, L, { x: function (i) { return 7 + (i - a + .5) * s; }, y: function (p) { return 10 + (hi - p) / (hi - lo) * (H - 20); }, s: s, from: a, to: z, up: look.up, dn: look.dn, ink: look.text, mute: look.text, bg: look.bg, knot: '#f7931a', body: .42 });
    });
  };
  P.WeaveView = View;
})();
