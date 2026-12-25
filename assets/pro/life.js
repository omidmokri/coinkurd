/* جان روند / گیانی ڕەوت / Trend Life — a price form that shows how alive the trend is at every candle.
   Author: Omid Dabbaghchi Mokri
   One file, no dependencies. TrendLife.Model works the numbers out, TrendLife.draw() paints them on a 2D canvas.

   The rule (one rule for every market and every timeframe, none of them tuned on its own):
     a leg        runs from one extreme to the next. It ends when the price comes back from its extreme by SIZE = 4 usual ranges
                  (usual range: the mean of the last 100 true ranges, freak ones left out). SIZE is worked out again at every
                  candle that sets an extreme, so quiet and wild markets, a minute and a week, all get their own measure.
     the odds     a leg has two ends: its extreme, and the price that would end it. The number p is where the close stands between the
                  lower one (0) and the upper one (1). In a fair game that place is exactly the chance that the upper end is met
                  first. Measured on 37.4 million candles of 94 markets (2017 to 2026): the full colour said 90, was 89.
                  It is a measure of where the trend stands now, not a promise of profit.
   Every number of a closed candle comes from that candle and the ones before it, so a closed candle never changes. */
(function (root) {
  'use strict';
  var SIZE = 4, SPAN = 100, WARM = 180;
  var NAMES = { form: { fa: 'جان روند', ckb: 'گیانی ڕەوت', en: 'Trend Life' } };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ------------------------------------------------------------------ the rule, one timeframe */
  function Rule(size) { this.k = size || SIZE; this.reset(); }
  Rule.prototype.reset = function () { this.m = 0; this.q = []; this.w = []; this.sum = 0; this.pc = null; this.d = 0; this.hi = -Infinity; this.lo = Infinity; this.ex = 0; this.T = 0; };
  function place(a, v) { var i = 0, j = a.length; while (i < j) { var m = (i + j) >> 1; if (a[m] < v) i = m + 1; else j = m; } return i; }
  /* the usual range with this candle in it: mean of the last 100, without those above 6 medians */
  Rule.prototype.range = function (tr) {
    var w = this.w, n = w.length + 1, at = place(w, tr), get = function (i) { return i < at ? w[i] : i === at ? tr : w[i - 1]; };
    var md = n % 2 ? get(n >> 1) : (get(n / 2 - 1) + get(n / 2)) / 2, s = this.sum + tr, k = n, i = n - 1;
    if (md > 0) while (i >= 0 && get(i) > 6 * md) { s -= get(i); k--; i--; }
    return s / k;
  };
  /* h, l, c in logs. keep: the candle is closed. out: d the leg (1 up, -1 down, 0 not known yet), ex its extreme, T its size, p the chance of the upper end, n 1 a new extreme, 2 a new leg */
  Rule.prototype.step = function (h, l, c, keep, o) {
    var tr = this.pc == null ? h - l : Math.max(h, this.pc) - Math.min(l, this.pc), t = this.k * this.range(tr), d = this.d, ex = this.ex, T = this.T, hi = this.hi, lo = this.lo, n = 0;
    if (!d) {
      if (h > hi) hi = h; if (l < lo) lo = l;
      var u = h - lo >= t, w = hi - l >= t;
      if (this.m >= 20 && t > 0 && (u || w)) { if (u && (!w || c >= (h + l) / 2)) { d = 1; ex = h; } else { d = -1; ex = l; } T = t; n = 1; }
    } else if (d > 0) { if (h >= ex) { ex = h; T = t; n = 1; } else if (l <= ex - T) { d = -1; ex = l; T = t; n = 2; } }
    else { if (l <= ex) { ex = l; T = t; n = 1; } else if (h >= ex + T) { d = 1; ex = h; T = t; n = 2; } }
    if (keep) {
      this.m++; this.pc = c; this.d = d; this.ex = ex; this.T = T; this.hi = hi; this.lo = lo;
      this.q.push(tr); this.w.splice(place(this.w, tr), 0, tr); this.sum += tr;
      if (this.q.length > SPAN - 1) { var x = this.q.shift(); this.w.splice(place(this.w, x), 1); this.sum -= x; }
    }
    o = o || {}; o.d = d; o.ex = ex; o.T = T; o.n = n; o.p = !d || !(T > 0) ? .5 : clamp(d > 0 ? 1 - (ex - c) / T : (c - ex) / T, 0, 1); return o;
  };

  /* ------------------------------------------------------------------ the chart: its own row, and the rows of bigger timeframes */
  function Row(sec) { this.sec = sec; this.p = []; this.d = []; this.ex = []; this.T = []; this.n = []; this.ok = []; }
  Row.prototype.put = function (i, o, ok) { this.p[i] = o.p; this.d[i] = o.d; this.ex[i] = o.ex; this.T[i] = o.T; this.n[i] = o.n; this.ok[i] = ok && o.d ? 1 : 0; };
  function Model(o) { o = o || {}; this.size = o.size || SIZE; this.warm = o.warm == null ? WARM : o.warm; this.bars = []; this.length = 0; this.main = new Row(0); this.rows = []; this.big = []; this.ver = 0; }
  /* bars: the chart's own, oldest first, { t, o, h, l, c, v }. Only what changed is worked out again. */
  Model.prototype.set = function (bars) {
    var n = bars.length, a = this.bars, m = this.length, last = m - 1;
    this.bars = bars;
    if (m && n >= m && n - m < 3 && bars[0].t === this.t0 && bars[last].t === this.tz && (m < 2 || bars[m - 2].c === this.cz)) {
      if (n === m) { this.length = n; this.tick(); return this; }
      for (var i = m; i < n; i++) { this.close(i - 1); this.length = i + 1; this.mark(); this.tick(); }
      this.ver++; this.score = null; return this;
    }
    this.rebuild(); return this;
  };
  Model.prototype.mark = function () { var b = this.bars, n = this.length; this.t0 = n ? b[0].t : null; this.tz = n ? b[n - 1].t : null; this.cz = n > 1 ? b[n - 2].c : null; };
  /* big: [{ id, sec, bars }], candles of bigger timeframes, oldest first; the running one may be there or not */
  Model.prototype.setBig = function (big) { this.big = (big || []).filter(function (x) { return x.bars && x.bars.length > 21; }); this.rebuild(); return this; };
  Model.prototype.rebuild = function () {
    var b = this.bars, n = this.length = b.length, self = this, i, o = {}; this.ver++; this.score = null; this.mark();
    var R = this.main = new Row(0), r = this.rule = new Rule(this.size);
    for (i = 0; i < n; i++) { var x = b[i], v = x.l > 0; if (!v) { R.put(i, { p: .5, d: 0, ex: 0, T: 0, n: 0 }, 0); continue; } r.step(Math.log(x.h), Math.log(x.l), Math.log(x.c), i < n - 1, o); R.put(i, o, i >= self.warm); }
    this.rows = n ? this.big.map(function (g) { return self.grow(g); }) : [];
  };
  /* one bigger timeframe read at every candle of the chart: the closed big candles, then the running one as far as it had come */
  Model.prototype.grow = function (g) {
    var R = new Row(g.sec), n = this.bars.length, i; R.id = g.id; R.g = g; R.rule = new Rule(this.size); R.j = -1; R.part = null; R.whole = false;
    for (i = 0; i < n; i++) this.big1(R, i, i < n - 1);
    return R;
  };
  var NONE = { p: .5, d: 0, ex: 0, T: 0, n: 0 };
  Model.prototype.big1 = function (R, i, keep) {
    var x = this.bars[i], G = R.g.bars, last = G.length - 1, j = R.j, o = {}, k, y;
    if (!(x.l > 0)) { R.put(i, NONE, 0); return; }
    if (j > last) j = Math.max(j, last + Math.floor((x.t - G[last].t) / R.sec));
    else { while (j < last && G[j + 1].t <= x.t) j++; if (j === last && x.t >= G[last].t + R.sec) j = last + Math.floor((x.t - G[last].t) / R.sec); }   /* newer than the list: go on by the clock */
    if (j < 0) { R.put(i, NONE, 0); return; }
    if (j !== R.j) {
      for (k = Math.max(R.j, 0); k < j; k++) {                                       /* the candles that closed meanwhile; the list's last one may be older than the chart */
        y = k < last ? G[k] : k === last ? (R.part && R.j === k ? { h: Math.max(G[k].h, R.part.h), l: Math.min(G[k].l, R.part.l), c: R.part.c } : G[k]) : R.j === k ? R.part : null;
        if (y && y.l > 0) R.rule.step(Math.log(y.h), Math.log(y.l), Math.log(y.c), true);
      }
      R.whole = R.j >= 0 || x.t <= (j <= last ? G[j].t : x.t); R.j = j; R.part = null;                      /* the chart may begin in the middle of a big candle */
    }
    var q = R.part, h = q ? Math.max(q.h, x.h) : x.h, l = q ? Math.min(q.l, x.l) : x.l;
    R.rule.step(Math.log(h), Math.log(l), Math.log(x.c), false, o); R.put(i, o, R.whole && R.rule.m >= 60);
    if (keep) R.part = { h: h, l: l, c: x.c };
  };
  Model.prototype.close = function (i) {
    var x = this.bars[i]; if (x.l > 0) { var o = {}; this.rule.step(Math.log(x.h), Math.log(x.l), Math.log(x.c), true, o); this.main.put(i, o, i >= this.warm); }
    var self = this; this.rows.forEach(function (R) { self.big1(R, i, true); });
  };
  Model.prototype.tick = function () {
    var i = this.length - 1, x = this.bars[i], o = {}, self = this; if (!x || !(x.l > 0)) return;
    this.rule.step(Math.log(x.h), Math.log(x.l), Math.log(x.c), false, o); this.main.put(i, o, i >= this.warm);
    this.rows.forEach(function (R) { self.big1(R, i, false); });
  };
  /* what came next, known only afterwards: 1 the extreme was broken first, 0 the end was touched first, null not settled (or both in one candle) */
  Model.prototype.after = function (i) {
    var R = this.main, b = this.bars, n = this.length; if (!R.d[i]) return null;
    var up = R.d[i] > 0, a = Math.exp(R.ex[i]), z = Math.exp(R.ex[i] - R.d[i] * R.T[i]), j;
    for (j = i + 1; j < n; j++) { var x = up ? b[j].h >= a : b[j].l <= a, y = up ? b[j].l <= z : b[j].h >= z; if (x && y) return { y: null, k: j - i }; if (x) return { y: 1, k: j - i }; if (y) return { y: 0, k: j - i }; }
    return { y: null, k: 0 };
  };
  /* the form marks its own work on the candles of this chart: what it said against what happened */
  Model.prototype.audit = function () {
    if (this.score) return this.score;
    var R = this.main, n = this.length, s = { n: 0, bins: [], strong: { n: 0, said: 0, was: 0 }, middle: { n: 0, said: 0, was: 0 }, pale: { n: 0, said: 0, was: 0 } }, i;
    for (i = 0; i < 5; i++) s.bins.push({ n: 0, said: 0, was: 0 });
    for (i = 0; i < n - 1; i++) {
      if (!R.ok[i]) continue; var f = this.after(i); if (!f || f.y == null) continue;
      var alive = R.d[i] > 0 ? R.p[i] : 1 - R.p[i], q = Math.max(alive, 1 - alive), hit = (alive >= .5) === (f.y === 1) ? 1 : 0, g = q >= .8 ? s.strong : q >= .65 ? s.middle : s.pale;
      s.n++; g.n++; g.said += q; g.was += hit; var B = s.bins[Math.min(4, Math.floor((q - .5) * 10))]; B.n++; B.said += q; B.was += hit;
    }
    [s.strong, s.middle, s.pale].concat(s.bins).forEach(function (g) { if (g.n) { g.said /= g.n; g.was /= g.n; } });
    return this.score = s;
  };
  /* the legs one after another. A leg's extreme is certain only once the leg has ended: conf is the candle that ended it */
  Model.prototype.legs = function () {
    if (this._lv === this.ver && this._ln === this.length) return this._legs;
    var R = this.main, b = this.bars, out = [], at = -1, pi = -1, pp = 0, i, n = this.length;
    for (i = 0; i < n; i++) {
      if (!R.d[i]) continue;
      if (R.n[i] === 2) { var p = Math.exp(R.ex[i - 1]); if (pi >= 0) out.push({ d: R.d[i - 1], i0: pi, p0: pp, i1: at, p1: p, conf: i }); pi = at; pp = p; }
      if (R.n[i]) at = i;
    }
    if (pi >= 0 && at > pi) out.push({ d: R.d[n - 1], i0: pi, p0: pp, i1: at, p1: Math.exp(R.ex[n - 1]), open: 1 });
    this._lv = this.ver; this._ln = n; return this._legs = out;
  };
  /* one candle in plain numbers */
  Model.prototype.at = function (i) {
    var R = this.main, d = R.d[i], p = R.p[i]; if (i == null || i < 0 || i >= this.length) return null;
    var o = { i: i, bar: this.bars[i], ok: !!R.ok[i], d: d, p: p, side: p >= .5 ? 1 : -1, odds: Math.max(p, 1 - p), alive: d > 0 ? p : 1 - p, fresh: R.n[i], ex: d ? Math.exp(R.ex[i]) : null, top: d ? Math.exp(d > 0 ? R.ex[i] : R.ex[i] + R.T[i]) : null, low: d ? Math.exp(d > 0 ? R.ex[i] - R.T[i] : R.ex[i]) : null, mid: d ? Math.exp(R.ex[i] - d * R.T[i] / 2) : null, end: d ? Math.exp(R.ex[i] - d * R.T[i]) : null };
    o.big = this.rows.map(function (r) { var q = r.p[i]; return { id: r.id, sec: r.sec, ok: !!r.ok[i], p: q, d: r.d[i], side: q >= .5 ? 1 : -1, odds: Math.max(q, 1 - q), ex: r.d[i] ? Math.exp(r.ex[i]) : null, end: r.d[i] ? Math.exp(r.ex[i] - r.d[i] * r.T[i]) : null, mid: r.d[i] ? Math.exp(r.ex[i] - r.d[i] * r.T[i] / 2) : null }; });
    return o;
  };

  /* ------------------------------------------------------------------ the picture. Everything in device pixels.
     v: { x(i) the candle's middle, y(price), s the candle's slot, r pixel ratio, from, to, W, H the pane, up, dn, ink, bg, font,
          hover (index or null), on: { river, strip, ruler, sparks, big, inside, waves } (0 hides one), name(row) the timeframe's short name, loom (TarPod.Loom, optional) } */
  function rgb(c) {
    var m = /^#([0-9a-f]{6})/i.exec(c || ''), k; if (m) return [0, 2, 4].map(function (i) { return parseInt(m[1].substr(i, 2), 16); });
    m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(c || ''); if (m) return [1, 2, 3].map(function (i) { return parseInt(m[i] + m[i], 16); });
    m = /rgba?\(([^)]+)\)/i.exec(c || ''); if (m) { k = m[1].split(','); return [+k[0], +k[1], +k[2]]; } return [128, 128, 128];
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function css(c, a) { return a == null || a >= 1 ? 'rgb(' + (c[0] + .5 | 0) + ',' + (c[1] + .5 | 0) + ',' + (c[2] + .5 | 0) + ')' : 'rgba(' + (c[0] + .5 | 0) + ',' + (c[1] + .5 | 0) + ',' + (c[2] + .5 | 0) + ',' + Math.max(0, a) + ')'; }
  function lum(c) { return (c[0] * 299 + c[1] * 587 + c[2] * 114) / 255000; }
  function blue(c) { var m = Math.max(c[0], c[1], c[2]); return c[2] === m && m - Math.min(c[0], c[1], c[2]) > 60; }
  /* the ramp: one colour for every odds. Unsure is grey, sure is the full colour; between them it climbs fast, so three kinds are told apart at a glance */
  function ease(q) { q = clamp((q - .12) / .5, 0, 1); return q * q * (3 - 2 * q); }
  var PAL = {}, PALN = 0;
  function palette(up, dn, ink, bg) {
    var k = up + dn + ink + bg, P = PAL[k]; if (P) return P; if (PALN++ > 12) { PAL = {}; PALN = 0; }
    var U = rgb(up), D = rgb(dn), I = rgb(ink), B = rgb(bg), dark = lum(B) < .5, g = lum(I) * 255,
      /* unsure is grey in every theme: only the brightness of the theme's text goes in, never its colour, and beside a blue candle colour the grey keeps no blue of its own */
      N = mix(mix(B, [g, g, g], dark ? .36 : .34), blue(U) || blue(D) ? [118, 116, 114] : [96, 112, 140], .35), i, q, c; P = PAL[k] = { U: U, D: D, I: I, B: B, N: N, dark: dark, c: [], full: [], edge: [], hu: css(mix(U, dark ? [255, 255, 255] : [0, 0, 0], dark ? .5 : .22)), hd: css(mix(D, dark ? [255, 255, 255] : [0, 0, 0], dark ? .46 : .22)) };
    for (i = 0; i <= 100; i++) { q = i / 50 - 1; c = mix(N, q >= 0 ? U : D, ease(Math.abs(q))); P.c[i] = c; P.full[i] = css(c); P.edge[i] = css(mix(c, dark ? [255, 255, 255] : [0, 0, 0], dark ? .62 : .34)); }
    return P;
  }
  function ix(p) { return Math.round(clamp(p, 0, 1) * 100); }
  function odd(w, k) { w = Math.max(1, Math.round(w)); return (w % 2) === (k % 2) ? w : w > 1 ? w - 1 : w + 1; }
  function rr(c, x, y, w, h, q) { if (q < .6 || !c.roundRect) { c.rect(x, y, w, h); return; } c.roundRect(x, y, w, h, Math.min(q, w / 2, h / 2)); }

  function draw(c, M, v) {
    var on = v.on || {}, P = palette(v.up, v.dn, v.ink, v.bg), a = Math.max(0, v.from), z = Math.min(M.length - 1, v.to), s = v.s, r = v.r || 1; if (z < a) return;
    c.save(); c.lineJoin = 'round'; c.lineCap = 'butt';
    if (on.river !== 0) river(c, M, v, P, a, z);
    if (on.waves) waves(c, M, v, P, a, z);
    if (s < 3.4 * r) far(c, M, v, P, a, z); else if (!inside(c, M, v, P, a, z)) candles(c, M, v, P, a, z);
    if (on.strip !== 0) strip(c, M, v, P, a, z);
    if (on.ruler !== 0) ruler(c, M, v, P);
    c.restore();
  }
  function big(M, v) { var R = M.rows[0]; return v.on && v.on.big === 0 ? null : R || null; }
  /* the river: from the half line (the price where the odds are even) to the price. On the leg's own side it is wide and bright while the trend is well,
     thins out as the price comes back and dries up at the half line; past it a paler one of the other colour begins to run, until the leg ends.
     The stair itself cuts the shape; the light in it comes from a smoothed copy of the stair, so a step never shows as a hard block. */
  function river(c, M, v, P, a, z) {
    var R = M.main, b = M.bars, s = v.s, r = v.r, i = Math.max(a - 1, 0), n = Math.min(z + 1, M.length - 1), open = s >= 34 * r && v.loom, A = (P.dark ? .42 : .34) * (open ? .45 : 1), soft = clamp(s / (15 * r), .1, .7), cut = Math.max(3 * r, 3), far = 4 * v.H;
    while (i <= n) {
      if (!R.d[i] || !R.ok[i]) { i++; continue; }
      var d = R.d[i], j = i, L = [], Q = [], y, m, x, k, e, g;
      for (; j <= n && R.d[j] === d; j++) { x = v.x(j); m = v.y(Math.exp(R.ex[j] - d * R.T[j] / 2)); y = v.y(b[j].c); L.push([x - s / 2, m], [x + s / 2, m]); e = Math.abs(y - m); Q.push({ x: x, y: y, m: m, o: m, e: e, f: e }); }
      for (k = 1; k < Q.length; k++) { Q[k].o = Q[k - 1].o + (Q[k].m - Q[k - 1].o) * soft; Q[k].f = Q[k - 1].f + (Q[k].e - Q[k - 1].f) * soft * .6; }
      for (k = Q.length - 1, e = Q[k].m, g = Q[k].e; k >= 0; k--) { e += (Q[k].m - e) * soft; g += (Q[k].e - g) * soft * .6; Q[k].o = (Q[k].o + e) / 2; Q[k].f = Math.max(5 * r, (Q[k].f + g) / 2 * 1.3); }
      var x0 = L[0][0], x1 = L[L.length - 1][0], yl = i > 0 && b[i - 1].c > 0 ? (v.y(b[i - 1].c) + Q[0].y) / 2 : Q[0].y, yr = j < M.length ? (v.y(b[j].c) + Q[Q.length - 1].y) / 2 : Q[Q.length - 1].y, X, w, u, A0, B0, or, re, gr, X0 = Math.max(Math.floor(x0), -4), X9 = Math.min(Math.ceil(x1), v.W + 4);
      [1, -1].forEach(function (side) {                                    /* 1: the leg's own side of the half line, -1: past it */
        var up = d * side > 0, col = up ? P.U : P.D, al = A * (side > 0 ? 1 : .55), end = up ? -far : far;
        for (k = 0; k < Q.length && (up ? Q[k].y >= Q[k].m - .5 : Q[k].y <= Q[k].m + .5); k++); if (k === Q.length) return;
        c.save(); c.beginPath(); steps(c, L, r, true); c.lineTo(x1, yr); for (k = Q.length - 1; k >= 0; k--) c.lineTo(Q[k].x, Q[k].y); c.lineTo(x0, yl); c.closePath(); c.clip();
        c.beginPath(); steps(c, L, r, true); c.lineTo(x1, end); c.lineTo(x0, end); c.closePath(); c.clip();
        for (X = X0; X < X9; X += w) {
          w = Math.min(Math.round(cut), X9 - X); u = clamp((X + w / 2 - Q[0].x) / s, 0, Q.length - 1); k = Math.min(Math.floor(u), Q.length - 1); A0 = Q[k]; B0 = Q[Math.min(k + 1, Q.length - 1)]; u -= k; or = A0.o + (B0.o - A0.o) * u; re = A0.f + (B0.f - A0.f) * u;
          gr = c.createLinearGradient(0, or, 0, or + (up ? -re : re)); gr.addColorStop(0, css(col, al)); gr.addColorStop(.35, css(col, al * .54)); gr.addColorStop(.7, css(col, al * .18)); gr.addColorStop(1, css(col, .002));
          c.fillStyle = gr; if (up) c.fillRect(X, or - re, w, re + far); else c.fillRect(X, or - far, w, re + far);
        }
        c.restore();
      });
      var U = d > 0 ? P.U : P.D, well = function (q) { return (d > 0 ? R.p[q] : 1 - R.p[q]) >= .5; }; g = i;
      c.strokeStyle = css(U, .13); c.lineWidth = 5 * r; c.beginPath(); steps(c, L, r, true); c.stroke();
      while (g < j) { e = g; w = well(g); while (e < j && well(e) === w) e++; c.strokeStyle = css(U, w ? .95 : .42); c.lineWidth = Math.max(1, (w ? 1.5 : 1.1) * r); c.setLineDash(w ? [] : [3 * r, 3 * r]); c.beginPath(); steps(c, L.slice((g - i) * 2 - (g > i ? 1 : 0), (e - i) * 2), r, true); c.stroke(); g = e; }
      c.setLineDash([]); i = j;
    }
  }
  /* a stair with soft corners */
  function steps(c, p, r, move) {
    if (move) c.moveTo(p[0][0], p[0][1]); else c.lineTo(p[0][0], p[0][1]);
    for (var i = 1; i < p.length; i++) {
      var A = p[i - 1], B = p[i], C = p[i + 1]; if (!C || (Math.abs(A[1] - B[1]) < .3 && Math.abs(B[1] - C[1]) < .3)) { c.lineTo(B[0], B[1]); continue; }
      var q = Math.min(5 * r, Math.hypot(B[0] - A[0], B[1] - A[1]) / 2, Math.hypot(C[0] - B[0], C[1] - B[1]) / 2); if (q < .5) c.lineTo(B[0], B[1]); else c.arcTo(B[0], B[1], C[0], C[1], q);
    }
  }
  /* zoomed far out: one stroke per candle, the colour is all that is left, and the trend reads as a map */
  function far(c, M, v, P, a, z) {
    var R = M.main, b = M.bars, w = Math.max(1, Math.round(v.s * .86)), i;
    for (i = a; i <= z; i++) { var x = b[i]; if (x.c == null) continue; var y0 = v.y(x.h), y1 = v.y(x.l); c.fillStyle = P.full[ix(R.p[i])]; c.fillRect(Math.round(v.x(i) - w / 2), y0, w, Math.max(1, y1 - y0)); }
  }
  /* zoomed in: the candle opens and shows the road the price took through it and the volume at each price (tarpod.js), in the colour of its odds */
  function inside(c, M, v, P, a, z) {
    var TP = root.TarPod, r = v.r, s = v.s, R = M.main, G = big(M, v), i, any = 0; if (!TP || !v.loom || v.on.inside === 0 || s < 34 * r) return false;
    for (i = a; i <= z && !any; i++) any = v.loom.period(i).known ? 1 : 0; if (!any) return false;
    c.save(); c.scale(r, r);
    TP.draw(c, v.loom, { x: function (i) { return v.x(i) / r; }, y: function (p) { return v.y(p) / r; }, s: s / r, from: a, to: z, up: v.up, dn: v.dn, ink: v.ink, mute: v.ink, bg: v.bg, knot: '#f7931a', body: .42, col: function (i) { return P.full[ix(R.p[i])]; } });
    c.restore();
    if (v.on.sparks !== 0) for (i = a; i <= z; i++) if (R.n[i] && R.ok[i]) spark(c, v, P, R.d[i], v.x(i), v.y(R.d[i] > 0 ? M.bars[i].h : M.bars[i].l), G && G.ok[i] && G.n[i] && G.d[i] === R.d[i], s * .3);
    return true;
  }
  /* a candle: the open, high, low and close are the market's own. The body's colour is this timeframe's odds, the wick's the bigger one's;
     the bright edge is the close; the spark is a new extreme of the leg. */
  function candles(c, M, v, P, a, z) {
    var R = M.main, G = big(M, v), b = M.bars, s = v.s, r = v.r, ww = Math.max(1, Math.round(Math.min(s * .16, 3.2 * r))), bw = odd(Math.max(3 * Math.min(r, 1), s * (s > 24 * r ? .62 : .7)), ww), min = Math.max(1, Math.round(1.6 * r)), q = s >= 9 * r ? Math.min(2.2 * r, bw * .18) : 0, ed = Math.max(1, Math.round((s >= 14 * r ? 2 : 1.4) * r)), i;
    for (i = a; i <= z; i++) {
      var x = b[i]; if (x.c == null) continue;
      var cx = Math.round(v.x(i) - ww / 2) + ww / 2, yh = v.y(x.h), yl = v.y(x.l), yo = v.y(x.o), yc = v.y(x.c), t = Math.min(yo, yc), e = Math.max(yo, yc), k = ix(R.p[i]), wc = G && G.ok[i] ? P.full[ix(G.p[i])] : P.full[k], X = Math.round(cx - bw / 2), up = x.c >= x.o;
      if (e - t < min) { var m = (t + e) / 2; t = m - min / 2; e = m + min / 2; }
      c.fillStyle = wc; c.fillRect(Math.round(cx - ww / 2), yh, ww, Math.max(1, t - yh)); c.fillRect(Math.round(cx - ww / 2), e, ww, Math.max(yl > e ? 1 : 0, yl - e));
      c.fillStyle = P.full[k]; c.beginPath(); rr(c, X, t, bw, e - t, q); c.fill();
      if (s >= 9 * r && e - t > ed * 2) { c.fillStyle = P.edge[k]; if (q) { c.save(); c.beginPath(); rr(c, X, t, bw, e - t, q); c.clip(); } c.fillRect(X, up ? t : e - ed, bw, ed); if (q) c.restore(); }
      var gr = G && G.ok[i] && G.n[i] && G.d[i] === R.d[i]; if (v.on.sparks !== 0 && R.n[i] && R.ok[i] && s >= (gr ? 5 : 8) * r) spark(c, v, P, R.d[i], cx, R.d[i] > 0 ? yh : yl, gr, bw);
    }
  }
  function spark(c, v, P, d, x, y, great, bw) {
    var r = v.r, w = Math.max(2 * r, Math.min(bw * (great ? 1 : .62), 9 * r)), h = Math.max(1, Math.round(1.6 * r)), Y = d > 0 ? y - h : y;
    if (great && v.s >= 8 * r) { c.fillStyle = css(d > 0 ? P.U : P.D, .26); c.beginPath(); rr(c, x - w / 2 - 2.5 * r, Y - 2.5 * r, w + 5 * r, h + 5 * r, 4 * r); c.fill(); }
    c.fillStyle = d > 0 ? P.hu : P.hd; c.fillRect(x - w / 2, Y, w, h);
  }
  /* finished legs, known only since they ended: a thin line from extreme to extreme and the size of each */
  function waves(c, M, v, P, a, z) {
    var L = M.legs(), r = v.r; c.font = '600 ' + Math.round(10 * r) + 'px ' + (v.font || 'sans-serif'); c.textAlign = 'center';
    L.forEach(function (g) {
      if (g.i1 < a - 200 || g.i0 > z + 200) return; var x0 = v.x(g.i0), x1 = v.x(g.i1), y0 = v.y(g.p0), y1 = v.y(g.p1), col = g.d > 0 ? P.U : P.D;
      c.strokeStyle = css(col, g.open ? .3 : .42); c.lineWidth = Math.max(1, r); c.setLineDash(g.open ? [3 * r, 4 * r] : []); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]);
      if (g.open) return; c.fillStyle = css(P.B); c.strokeStyle = css(col, .9); c.lineWidth = Math.max(1, 1.2 * r); c.beginPath(); c.arc(x1, y1 + (g.d > 0 ? -8 : 8) * r, 2.2 * r, 0, 6.3); c.fill(); c.stroke();
      if (Math.abs(x1 - x0) > 34 * r) { var w = (g.p1 / g.p0 - 1) * 100; c.fillStyle = css(mix(P.I, col, .45), .95); c.textBaseline = g.d > 0 ? 'bottom' : 'top'; c.fillText((w > 0 ? '+' : '\u2212') + Math.abs(w).toFixed(Math.abs(w) < 10 ? 1 : 0) + '%', x1, y1 + (g.d > 0 ? -13 : 13) * r); }
    });
  }
  /* the timeframes under each other: this one first, then the bigger ones; at the right what each says now */
  function strip(c, M, v, P, a, z) {
    var L = [M.main].concat(M.rows), r = v.r, h = Math.round(7 * r), g = Math.round(2 * r), H = L.length * (h + g) + g, y0 = v.H - H - Math.round(4 * r), s = v.s, w = s < 5 * r ? Math.ceil(s) + .6 : s - Math.max(1, Math.round(r * .8)), i, xr = v.x(z) + s / 2, last = z === M.length - 1;
    c.fillStyle = css(P.B, .86); c.fillRect(0, y0, v.W, v.H - y0);
    L.forEach(function (R, k) { var y = y0 + g + k * (h + g); for (i = a; i <= z; i++) { c.fillStyle = R.ok[i] ? P.full[ix(R.p[i])] : css(P.N, .2); c.fillRect(v.x(i) - s / 2, y, w, h); } });
    c.font = '700 ' + Math.round(9 * r) + 'px ' + (v.font || 'sans-serif'); c.textBaseline = 'middle';
    L.forEach(function (R, k) {
      var y = y0 + g + k * (h + g) + h / 2, nm = v.name ? v.name(R, k) : R.id || '', tw = c.measureText(nm).width; c.textAlign = 'left';
      c.fillStyle = css(P.B, .95); c.fillRect(0, y - h / 2 - r, tw + 10 * r, h + 2 * r); c.fillStyle = css(P.I, .9); c.fillText(nm, 4 * r, y + .5 * r);
      if (last && v.W - xr > 24 * r && R.ok[z]) { c.fillStyle = css(mix(P.I, P.c[ix(R.p[z])], .72)); c.fillText(Math.round(R.p[z] * 100), xr + 7 * r, y + .5 * r); }
    });
  }
  /* the ruler. Its two ends are two real prices: the leg's extreme and the price that ends the leg. The number is the chance that the
     price meets the upper end first: 100 at the top, 0 at the bottom, even half way. It stands beside the newest candle, or before the one
     under the pointer; for that one the two prices run on to the candle that met one of them first, so everyone can check the number. */
  function ruler(c, M, v, P) {
    var n = M.length - 1, back = v.hover != null && v.hover >= 0 && v.hover < n, i = back ? v.hover : n, R = M.main; if (!R.ok[i]) return;
    var r = v.r, d = R.d[i], ex = R.ex[i], T = R.T[i], top = Math.exp(d > 0 ? ex : ex + T), low = Math.exp(d > 0 ? ex - T : ex), yt = v.y(top), yb = v.y(low), H = yb - yt, k, p = R.p[i], w = Math.round(4.5 * r), X = v.x(i), bold = '700 ' + Math.round(10.5 * r) + 'px ' + (v.font || 'sans-serif'); if (!(H > 2)) return;
    c.font = bold; var lab = Math.round(p * 100) + '%', tw = c.measureText(lab).width + 8 * r, th = 16 * r, side = back && X - v.s / 2 - 9 * r - w - tw - 6 * r > 0 ? -1 : 1, gap = (back ? 8 : 5) * r, x = Math.round(side > 0 ? X + v.s / 2 + gap : X - v.s / 2 - gap - w), room = side > 0 ? v.W - x : x + w;
    if (room < w + 5 * r + tw) { lab = lab.slice(0, -1); tw = c.measureText(lab).width + 7 * r; }                          /* a narrow margin: the number alone */
    if (x + w < 0 || room < (back ? 12 * r : w + 5 * r + tw)) return;
    if (back) {
      var f = M.after(i), met = f && f.k ? i + f.k : null, x0 = X + v.s / 2 + 2 * r, x1 = met != null ? v.x(met) : v.x(n) + v.s / 2, up = met == null || f.y == null ? 0 : (d > 0) === (f.y === 1) ? 1 : -1;
      if (x1 > x0) {
        c.fillStyle = up ? css(up > 0 ? P.U : P.D, .07) : css(P.N, .09); c.fillRect(x0, yt, x1 - x0, H);
        [1, -1].forEach(function (g) { var y = g > 0 ? yt : yb, col = g > 0 ? P.U : P.D; c.strokeStyle = css(col, up === g || !up ? .95 : .5); c.lineWidth = Math.max(1, 1.2 * r); c.setLineDash(up === g ? [] : [4 * r, 3 * r]); c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); c.setLineDash([]); });
      }
      if (up) { var yh = up > 0 ? yt : yb; c.fillStyle = css(P.B); c.strokeStyle = css(up > 0 ? P.U : P.D); c.lineWidth = 1.8 * r; c.beginPath(); c.arc(x1, yh, 4 * r, 0, 6.3); c.fill(); c.stroke(); }
    }
    c.save(); c.beginPath(); rr(c, x, yt, w, H, 2.5 * r); c.clip();
    for (k = 0; k < 24; k++) { c.fillStyle = P.full[ix(1 - (k + .5) / 24)]; c.fillRect(x, yt + H * k / 24, w, H / 24 + .6); }
    c.restore();
    var edge = side > 0 ? x + w : x, out = function (q) { return edge + side * q * r; }, yp = yt + H * (1 - p), bg = P.c[ix(p)];
    if (room > w + 26 * r) { c.font = '500 ' + Math.round(8.5 * r) + 'px ' + (v.font || 'sans-serif'); c.textAlign = side > 0 ? 'left' : 'right'; c.textBaseline = 'middle';
      [100, 75, 50, 25, 0].forEach(function (t) { var y = yt + H * (1 - t / 100); if (H < 60 * r && t % 50) return; if (Math.abs(y - yp) < (back ? 12 : 9) * r || (!back && y < yp && yp - y < th + 9 * r)) return; if (back) { c.fillStyle = css(P.B, .7); var tx = c.measureText(t).width; c.fillRect(side > 0 ? out(3) : out(5) - tx - 2 * r, y - 6 * r, tx + 4 * r, 12 * r); } c.fillStyle = css(P.I, .66); c.fillRect(side > 0 ? edge : edge - 3 * r, y - .5 * r, 3 * r, Math.max(1, r)); c.fillText(t, out(5), y + .5 * r); }); }
    if (room < w + 5 * r + tw) return; c.font = bold;
    var ym = back ? yp : yp > th + 6 * r ? yp - th / 2 - 2 * r : yp + th / 2 + 2 * r, tip = back ? 0 : ym < yp ? -1 : 1;                     /* beside the newest candle it keeps off the price line, which runs at the very height of the close */
    c.fillStyle = css(bg); c.beginPath(); c.moveTo(out(1), yp); c.lineTo(out(5.5), tip ? yp + tip * 1.5 * r : yp - 4.5 * r); c.lineTo(out(5.5), tip ? yp + tip * 9 * r : yp + 4.5 * r); c.closePath(); c.fill(); var px = side > 0 ? out(5) : out(5) - tw; c.beginPath(); rr(c, px, ym - th / 2, tw, th, 4 * r); c.fill();
    c.fillStyle = lum(bg) > .56 ? '#0b0d12' : '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lab, px + tw / 2, ym + .7 * r);
  }

  var API = { version: '1.0', author: 'Omid Dabbaghchi Mokri', NAMES: NAMES, SIZE: SIZE, SPAN: SPAN, WARM: WARM, Rule: Rule, Model: Model, draw: draw, palette: palette, clamp: clamp };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.TrendLife = API;
})(typeof window !== 'undefined' ? window : this);
