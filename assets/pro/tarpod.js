/* تار و پود / تان و پۆ / Warp and Weft — a price form that keeps what a candle loses.
   Author: Omid Dabbaghchi Mokri
   One file, no dependencies: TarPod.build() turns finer real candles into periods, TarPod.geometry() gives the shape as
   plain numbers (the 3D view can use it), TarPod.draw() paints it on a 2D canvas.

   Data to shape (every mark comes from a number, nothing is decoration):
     thread (تار)      open → first extreme → second extreme → close, each at its true time inside the period.
                       "/" = the low came first, "\" = the high came first. Upright and dashed = the order is not known.
     body (پود)        from open to close, exactly. Its width is the period's volume against the usual volume; the time axis stays even.
     full / open weave full: the stronger taker side agrees with the direction (or the difference is small). Open: the stronger
                       side is against the direction by more than its own usual size. Half tone with a rim: sides not known.
     rows              volume at each price: sold (taker sells) to the left of the axis, bought to the right.
     knot (گره)        volume far above what the move explains: the top 5 % of the last 200 periods.
     tear (پارگی)      the price jumped between two periods by more than a tenth of the usual range.
   What the data does not hold is shown as missing, never guessed. */
(function (root) {
  'use strict';
  var NAMES = {
    form: { fa: 'تار و پود', ckb: 'تان و پۆ', en: 'Warp and Weft' }, thread: { fa: 'نخ', ckb: 'هەودا', en: 'Thread' },
    body: { fa: 'بافت', ckb: 'چنین', en: 'Weave' }, open: { fa: 'بافت باز', ckb: 'چنینی کراوە', en: 'Open weave' },
    rows: { fa: 'ردیف‌ها', ckb: 'ڕیزەکان', en: 'Rows' }, knot: { fa: 'گره', ckb: 'گرێ', en: 'Knot' }, tear: { fa: 'پارگی', ckb: 'دڕان', en: 'Tear' }
  };
  var LOD = { far: 4, rows: 17, path: 34 };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function start(t, sec) { var off = sec % 604800 === 0 ? 345600 : 0; return Math.floor((t - off) / sec) * sec + off; }
  function has(v) { return v != null && isFinite(v); }

  /* sub: finer closed candles, oldest first: [t (s), o, h, l, c, v, taker-buy v | undefined]. sec: the period in seconds. */
  function build(sub, sec) {
    var P = [], p = null, i, r, k;
    for (i = 0; i < sub.length; i++) {
      r = sub[i]; k = start(r[0], sec);
      if (!p || p.t !== k) { p = { t: k, sec: sec, o: r[1], h: r[2], l: r[3], c: r[4], v: 0, b: 0, a: sub, i0: i, i1: i }; P.push(p); }
      if (r[2] > p.h) p.h = r[2]; if (r[3] < p.l) p.l = r[3];
      p.c = r[4]; p.i1 = i; p.v = has(r[5]) && p.v != null ? p.v + r[5] : null; p.b = has(r[6]) && p.b != null ? p.b + r[6] : null;
    }
    for (i = 0; i < P.length; i++) finish(P[i]);
    return marks(P);
  }
  /* the order and the times of the extremes, from the finer candles only */
  function finish(p) {
    var i, r, ih = p.i0, il = p.i0, step = p.i1 > p.i0 ? p.a[p.i0 + 1][0] - p.a[p.i0][0] : p.sec;
    p.parts = p.i1 - p.i0 + 1; p.known = p.parts > 1;
    for (i = p.i0; i <= p.i1; i++) { r = p.a[i]; if (r[2] > p.a[ih][2]) ih = i; if (r[3] < p.a[il][3]) il = i; }
    p.fh = p.known ? clamp((p.a[ih][0] + step / 2 - p.t) / p.sec, 0, 1) : .5; p.fl = p.known ? clamp((p.a[il][0] + step / 2 - p.t) / p.sec, 0, 1) : .5;
    p.th = p.a[ih][0]; p.tl = p.a[il][0]; p.step = step;
    p.order = !p.known || ih === il ? 0 : ih > il ? 1 : -1;          /* 1: low first, -1: high first, 0: not known at this fineness */
    p.up = p.c >= p.o; p.imb = p.b != null && p.v > 0 ? 2 * p.b / p.v - 1 : null; p._r = {};
  }
  function mean(P, i, n, f) { var s = 0, k = 0, j, x; for (j = Math.max(0, i - n); j < i; j++) { x = f(P[j]); if (has(x)) { s += x; k++; } } return k >= Math.min(8, n) ? s / k : null; }
  /* every "usual" looks at earlier periods only, so a finished period never changes later */
  function marks(P) {
    for (var i = 0; i < P.length; i++) {
      var p = P[i], av = mean(P, i, 20, function (q) { return q.v; }), ar = mean(P, i, 20, function (q) { return q.h - q.l; }), ai = mean(P, i, 50, function (q) { return q.imb == null ? null : Math.abs(q.imb); });
      p.vr = av && p.v != null ? p.v / av : null; p.rr = ar ? (p.h - p.l) / ar : null;
      p.tn = p.vr > 0 && p.rr > 0 ? Math.log(p.vr) - Math.log(p.rr) : null;
      p.against = p.imb != null && ai != null && p.c !== p.o && (p.imb > 0) !== p.up && Math.abs(p.imb) > ai;
      var past = []; for (var j = Math.max(0, i - 200); j < i; j++) if (P[j].tn != null) past.push(P[j].tn);
      past.sort(function (a, b) { return a - b; });
      p.knot = p.tn != null && p.vr > 1 && past.length >= 60 && past.length - firstOver(past, p.tn) < past.length * .05 - 1e-9;
      var q = P[i - 1]; p.tear = q && ar && Math.abs(p.o - q.c) > ar * .1 ? q.c : null;
    }
    return P;
  }
  function firstOver(a, v) { var k = 0; while (k < a.length && a[k] < v) k++; return k; }
  /* volume at price in n rows, low to high. Each finer candle's volume is spread evenly over the prices it covered. */
  function rows(p, n) {
    if (p._r[n]) return p._r[n];
    if (p.v == null || !(p.v > 0) || !p.known) return p._r[n] = null;
    var tot = new Array(n).fill(0), buy = p.b == null ? null : new Array(n).fill(0), g = (p.h - p.l) / n || 1e-12;
    for (var i = p.i0; i <= p.i1; i++) {
      var r = p.a[i], lo = r[3], hi = r[2], w = hi - lo, k0 = clamp(Math.floor((lo - p.l) / g), 0, n - 1), k1 = clamp(Math.floor((hi - p.l) / g), 0, n - 1);
      for (var k = k0; k <= k1; k++) {
        var f = w > 0 ? Math.max(0, Math.min(hi, p.l + (k + 1) * g) - Math.max(lo, p.l + k * g)) / w : 1 / (k1 - k0 + 1);
        tot[k] += r[5] * f; if (buy) buy[k] += r[6] * f;
      }
    }
    var max = 0, at = 0, side = 0; for (k = 0; k < n; k++) { if (tot[k] > max) { max = tot[k]; at = k; } side = Math.max(side, buy ? Math.max(buy[k], tot[k] - buy[k]) : tot[k] / 2); }
    return p._r[n] = { n: n, tot: tot, buy: buy, max: max, side: side, at: at, price: p.l + (at + .5) * g, step: g };
  }
  function vwap(p) { if (p.vw !== undefined) return p.vw; var R = rows(p, 24), s = 0, v = 0; if (!R) return p.vw = null; for (var k = 0; k < 24; k++) { s += R.tot[k] * (p.l + (k + .5) * R.step); v += R.tot[k]; } return p.vw = v ? s / v : null; }
  function widthOf(p) { return p.vr == null ? .42 : clamp(.42 * Math.pow(p.vr, .62), .16, 1); }          /* share of the slot; .42 = the usual volume */
  /* the shape as numbers: x 0…1 inside the period, y in price */
  function geometry(p) {
    var T = p.order === 1 ? [[p.fl, p.l], [p.fh, p.h]] : [[p.fh, p.h], [p.fl, p.l]];
    return { thread: p.order ? [[0, p.o], T[0], T[1], [p.fc || 1, p.c]] : [[p.known ? p.fh : .5, p.h], [p.known ? p.fh : .5, p.l]], lean: T, body: [Math.min(p.o, p.c), Math.max(p.o, p.c)], width: widthOf(p),
      full: p.imb == null ? null : !p.against, knot: p.knot ? vwap(p) || (p.o + p.c) / 2 : null, tear: p.tear, rows: function (n) { return rows(p, n); } };
  }

  /* o: { x(i) slot centre px, y(price) px, s slot px, from, to, up, dn, ink, mute, bg, knot, form: 'weave' | 'thread' | 'kilim' } */
  function draw(c, P, o) {
    var s = o.s, form = o.form || 'weave', i, L = P;
    if (P.period) P = { length: L.length }, near(L, P, o);
    c.save(); c.lineJoin = 'round'; c.lineCap = 'butt';
    for (i = Math.max(0, o.from); i <= Math.min(P.length - 1, o.to); i++) if (P[i].tear != null) tear(c, P[i], o.x(i) - s / 2, o);
    if (form === 'thread' && s >= LOD.far) threadOnly(c, P, o);
    else for (i = Math.max(0, o.from); i <= Math.min(P.length - 1, o.to); i++) one(c, P[i], o.x(i), o, form);
    c.restore();
  }
  /* a loom hands out only the periods on the screen; far out they are plain bars and nothing more is worked out */
  function near(L, P, o) { for (var i = Math.max(0, o.from - 1); i <= Math.min(L.length - 1, o.to); i++) P[i] = o.s < LOD.far ? L.plain(i) : L.period(i); }
  function line(c, pts, col, w, dash) { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []); c.beginPath(); pts.forEach(function (q, k) { k ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke(); if (dash) c.setLineDash([]); }
  /* the thread's thickness: the period's volume against the usual volume */
  function thick(p, s) { var u = clamp(s * .13, 1.1, 2.6); return clamp(u * Math.pow(p.vr == null ? 1 : Math.max(p.vr, .05), .75), Math.max(.8, u * .55), u * 2.6); }
  function one(c, p, cx, o, form) {
    var s = o.s, col = (o.col && o.col(p.i)) || (p.up ? o.up : o.dn), y = o.y, hw = s / 2, tx = function (f) { return cx - hw + 2 * hw * f; };
    if (s < LOD.far) { line(c, [[cx, y(p.h)], [cx, y(p.l)]], col, 1); var b0 = y(Math.max(p.o, p.c)), b1 = y(Math.min(p.o, p.c)); c.fillStyle = col; c.fillRect(cx - Math.max(1, s * .35), b0, Math.max(2, s * .7), Math.max(1, b1 - b0)); return; }
    var yt = y(Math.max(p.o, p.c)), yb = y(Math.min(p.o, p.c)), bh = Math.max(1.5, yb - yt), G = geometry(p), w = Math.max(2, s * .74), px = y(p.l) - y(p.h), tw = thick(p, s);
    if (yb - yt < 1.5) yt = (yt + yb) / 2 - .75;
    var R = (s >= LOD.rows || form === 'kilim') && px >= 8 && p.known ? rows(p, clamp(Math.round(px / (s >= LOD.path ? 7 : 4)), 3, 40)) : null;
    if (R) { c.fillStyle = col; c.globalAlpha = p.against ? .07 : .16; c.fillRect(cx - s * .43, yt, s * .86, bh); c.globalAlpha = 1; if (p.against) rim(c, cx - s * .43, yt, s * .86, bh, col, 1); kilim(c, p, R, cx, s * .86 * clamp(Math.pow(p.vr || 1, .5) * .7, .4, 1), yt, yt + bh, o, col); }
    else { c.fillStyle = col; c.globalAlpha = G.full === true ? o.body || .42 : G.full === false ? .1 : .2; c.fillRect(cx - w / 2, yt, w, bh); c.globalAlpha = 1;
      if (G.full !== true) rim(c, cx - w / 2, yt, w, bh, col, 1, G.full === null ? [2, 2] : null); }
    if (form === 'kilim') { /* rows only */ }
    else if (s >= LOD.path && p.known) path(c, p, tx, o, col, clamp(tw * .6, 1.5, 3));
    else if (p.order) line(c, G.thread.map(function (q) { return [tx(q[0]), y(q[1])]; }), col, tw);
    else if (!p.known) { line(c, [[cx, y(p.h)], [cx, yt]], col, clamp(s * .1, 1, 1.6), [2, 2]); line(c, [[cx, yt + bh], [cx, Math.max(yt + bh, y(p.l))]], col, clamp(s * .1, 1, 1.6), [2, 2]); }
    else { var X = tx(p.fh); line(c, [[X, y(p.h)], [X, y(p.l)]], col, tw); { line(c, [[tx(0), y(p.o)], [X, y(p.o)]], col, 1); line(c, [[X, y(p.c)], [tx(p.fc || 1), y(p.c)]], col, 1); } }
    if (G.knot != null) knot(c, cx, y(G.knot), clamp(s * .3, 3, 7), o);
  }
  function rim(c, x, y, w, h, col, lw, dash) { var d = lw / 2; c.strokeStyle = col; c.lineWidth = lw; c.setLineDash(dash || []); c.strokeRect(x + d, y + d, Math.max(.5, w - lw), Math.max(.5, h - lw)); c.setLineDash([]); }
  function halo(c, pts, o, w) { c.globalAlpha = .8; line(c, pts, o.bg, w + 2.4); c.globalAlpha = 1; }
  /* stepped rows: sold left, bought right. Inside open–close strong, outside pale: the body stays readable. */
  function kilim(c, p, R, cx, W, yt, yb, o, col) {
    var y = o.y, half = W / 2 / (R.side || 1), gap = (y(p.l) - y(p.h)) / R.n > 3.2 ? 1 : 0, pass, k;
    for (pass = 0; pass < 2; pass++) {
      c.save(); c.beginPath(); if (pass) c.rect(cx - W, yt, W * 2, yb - yt); else { c.rect(cx - W, y(p.h) - 1, W * 2, yt - y(p.h) + 1); c.rect(cx - W, yb, W * 2, y(p.l) - yb + 1); } c.clip();
      c.fillStyle = col; var base = pass ? .5 : .2;
      for (k = 0; k < R.n; k++) {
        var y1 = y(p.l + (k + 1) * R.step), y0 = y(p.l + k * R.step), b = R.buy ? R.buy[k] : R.tot[k] / 2, a = R.tot[k] - b;
        if (!(R.tot[k] > 0)) continue; var rh = Math.max(1, y0 - y1 - gap);
        /* the stronger side of a row is brighter when it traded at least 15 % more */
        c.globalAlpha = a > b * 1.15 ? Math.min(1, base * 1.7) : base; c.fillRect(cx - a * half, y1, a * half, rh); c.globalAlpha = b > a * 1.15 ? Math.min(1, base * 1.7) : base; c.fillRect(cx, y1, b * half, rh);
      }
      c.restore();
    }
    if (R.buy) line(c, [[cx, y(p.h)], [cx, y(p.l)]], o.bg, 1);
    if (p.imb == null) { var L = []; for (k = 0; k < R.n; k++) { b = R.buy ? R.buy[k] : R.tot[k] / 2; L.push([k, (R.tot[k] - b) * half, b * half]); }
      c.save(); c.beginPath(); c.rect(cx - W, yt - .7, W * 2, yb - yt + 1.4); c.clip(); c.strokeStyle = col; c.lineWidth = 1.3; c.setLineDash(p.imb == null ? [2, 2] : []); c.beginPath();
      L.forEach(function (q, n) { var a = y(p.l + q[0] * R.step), z = y(p.l + (q[0] + 1) * R.step); n ? c.lineTo(cx + q[2], a) : c.moveTo(cx + q[2], a); c.lineTo(cx + q[2], z); });
      L.reverse().forEach(function (q) { var a = y(p.l + q[0] * R.step), z = y(p.l + (q[0] + 1) * R.step); c.lineTo(cx - q[1], z); c.lineTo(cx - q[1], a); }); c.closePath(); c.stroke(); c.restore(); }
  }
  /* near: the whole road, through every finer candle (its first extreme, second extreme and close), broken where the price jumped */
  function path(c, p, tx, o, col, w) {
    var pts = [[tx(0), o.y(p.o)]], segs = [pts], rg = p.h - p.l, i, r, f, e = null;
    for (i = p.i0; i <= p.i1; i++) {
      r = p.a[i]; f = (r[0] - p.t) / p.sec; var g = p.step / p.sec;
      if (e != null && Math.abs(r[1] - e) > rg * .1) { pts = [[tx(f), o.y(r[1])]]; segs.push(pts); }
      if (i === p.i0 || r[2] === p.h || r[3] === p.l) { var up = r[4] >= r[1]; if (r[3] === p.l || r[2] === p.h) { if (up) { if (r[3] === p.l) pts.push([tx(f + g * .5), o.y(p.l)]); if (r[2] === p.h) pts.push([tx(f + g * .5), o.y(p.h)]); } else { if (r[2] === p.h) pts.push([tx(f + g * .5), o.y(p.h)]); if (r[3] === p.l) pts.push([tx(f + g * .5), o.y(p.l)]); } } }
      pts.push([tx(Math.min(1, f + g)), o.y(r[4])]); e = r[4];
    }
    segs.forEach(function (q) { halo(c, q, o, w); }); segs.forEach(function (q) { line(c, q, col, w); });
  }
  function knot(c, x, y, r, o) { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); c.fillStyle = o.knot; c.fill(); c.strokeStyle = o.bg; c.lineWidth = 1.2; c.stroke(); }
  function tear(c, p, x, o) { var a = o.y(p.tear), b = o.y(p.o), d = clamp(o.s * .3, 2, 7); line(c, [[x, a], [x, b]], o.ink, 1, [1.5, 2.5]); line(c, [[x - d, a], [x + d, a]], o.ink, 1.2); line(c, [[x - d, b], [x + d, b]], o.ink, 1.2); }
  function threadOnly(c, P, o) {
    for (var i = Math.max(0, o.from); i <= Math.min(P.length - 1, o.to); i++) {
      var p = P[i], cx = o.x(i), hw = o.s / 2, col = p.up ? o.up : o.dn, w = clamp((p.vr == null ? 1 : p.vr) * 1.5, .9, 4);
      if (!p.order) line(c, [[cx, o.y(p.h)], [cx, o.y(p.l)]], col, w, p.known ? null : [2, 2]);
      line(c, geometry(p.order ? p : { o: p.o, c: p.c, order: 1, l: p.o, h: p.c, fl: 0, fh: 1, knot: false }).thread.map(function (q) { return [cx - hw + 2 * hw * q[0], o.y(q[1])]; }), col, p.order ? w : 1);
      if (p.knot) knot(c, cx, o.y(vwap(p) || p.c), clamp(o.s * .3, 3, 7), o);
    }
  }
  /* A live chart: bars = the chart's own bars, oldest first, { t, o, h, l, c, v, tb }; fine = finer bars in the same form.
     Periods are worked out when asked for and kept; a bar that is replaced or a finer history that grows is worked out again.
     The numbers (open, high, low, close, volume) are always the chart's own; the finer bars only give the road and the rows,
     and only when they tell the same story: same open and extremes, within 2 % of the range. */
  function Loom(sec) { this.sec = sec; this.bars = []; this.length = 0; this.fine = []; this.ver = 0; this.N = []; this.C = []; this.t0 = null; }
  Loom.prototype.set = function (bars) { if (bars.length && bars[0].t !== this.t0) { this.N = []; this.C = []; this.t0 = bars[0].t; } this.bars = bars; this.length = bars.length; if (this.C.length > bars.length) { this.C.length = this.N.length = bars.length; } return this; };
  Loom.prototype.setFine = function (rows) { this.fine = rows || []; this.ver++; return this; };
  Loom.prototype.plain = function (i) { var b = this.bars[i]; return { i: i, o: b.o, h: b.h, l: b.l, c: b.c, up: b.c >= b.o, tear: null }; };
  Loom.prototype.num = function (i) {
    var b = this.bars[i], n = this.N[i]; if (n && n.b === b) return n;
    n = this.N[i] = { b: b, v: b.v > 0 ? b.v : null, h: b.h, l: b.l, imb: b.tb != null && b.v > 0 ? clamp(2 * b.tb / b.v - 1, -1, 1) : null };
    var sv = 0, kv = 0, sr = 0, k = 0; for (var j = Math.max(0, i - 20); j < i; j++) { var q = this.bars[j]; if (q.v > 0) { sv += q.v; kv++; } sr += q.h - q.l; k++; }
    n.ar = k >= 8 ? sr / k : null; n.vr = kv >= 8 && n.v != null && sv > 0 ? n.v * kv / sv : null; n.rr = n.ar ? (b.h - b.l) / n.ar : null;
    n.tn = n.vr > 0 && n.rr > 0 ? Math.log(n.vr) - Math.log(n.rr) : null; return n;
  };
  function first(F, t) { var a = 0, z = F.length; while (a < z) { var m = (a + z) >> 1; if (F[m].t < t) a = m + 1; else z = m; } return a; }
  Loom.prototype.period = function (i) {
    var b = this.bars[i], nx = this.bars[i + 1], k = this.C[i];
    if (k && k.b === b && k.nx === !!nx && (k.ver === this.ver || (k.p.known && nx))) return k.p;
    var end = nx ? Math.min(nx.t, b.t + this.sec) : b.t + this.sec, F = this.fine, j = first(F, b.t), a = [], hi = -Infinity, lo = Infinity, ih = 0, il = 0;
    for (; j < F.length && F[j].t < end; j++) { var f = F[j]; if (f.h > hi) { hi = f.h; ih = a.length; } if (f.l < lo) { lo = f.l; il = a.length; } a.push([f.t, f.o, f.h, f.l, f.c, f.v, f.tb]); }
    var rg = b.h - b.l, tol = rg * .02 + 1e-12, same = a.length > 1 && rg > 0 && Math.abs(hi - b.h) <= tol && Math.abs(lo - b.l) <= tol && Math.abs(a[0][1] - b.o) <= rg * .05 + 1e-12;
    if (same) { a[ih][2] = b.h; a[il][3] = b.l; } else a = [[b.t, b.o, b.h, b.l, b.c, b.v, b.tb]];
    var n = this.num(i), p = { i: i, t: b.t, sec: end - b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: n.v, b: b.tb != null ? b.tb : null, a: a, i0: 0, i1: a.length - 1 };
    finish(p); if (same && !a.every(function (r) { return r[6] != null; })) p.b = null;
    p.imb = n.imb; p.fc = p.known && !nx ? clamp((a[p.i1][0] + p.step - p.t) / p.sec, .05, 1) : 1;
    p.vr = n.vr; p.rr = n.rr; p.tn = n.tn;
    var s = 0, m = 0, g; for (g = Math.max(0, i - 50); g < i; g++) { var w = this.num(g).imb; if (w != null) { s += Math.abs(w); m++; } }
    p.against = p.imb != null && m >= 8 && b.c !== b.o && (p.imb > 0) !== p.up && Math.abs(p.imb) > s / m;
    p.knot = false; if (p.tn != null && p.vr > 1) { var over = 0, all = 0; for (g = Math.max(0, i - 200); g < i; g++) { var x = this.num(g).tn; if (x != null) { all++; if (x >= p.tn) over++; } } p.knot = all >= 60 && over < all * .05 - 1e-9; }
    var q = this.bars[i - 1]; p.tear = q && n.ar && Math.abs(b.o - q.c) > n.ar * .1 ? q.c : null;
    this.C[i] = { b: b, nx: !!nx, ver: this.ver, p: p }; return p;
  };
  /* the finer bar length for a period: the one that cuts it into about 12 to 24 parts (a week and longer: about 40) */
  function fineSec(sec, min) { var best = null, d = Infinity; [60, 180, 300, 900, 1800, 3600, 14400, 86400].forEach(function (f) { if (f >= sec || f < (min || 60) || (sec % f && sec < 2419200)) return; var n = sec / f, e = n < 3 ? 99 : Math.abs(Math.log(n / (sec >= 604800 ? 40 : 14))); if (e < d) { d = e; best = f; } }); return d < 99 ? best : null; }
  var API = { version: '1.0', author: 'Omid Dabbaghchi Mokri', NAMES: NAMES, LOD: LOD, build: build, marks: marks, rows: rows, vwap: vwap, geometry: geometry, draw: draw, Loom: Loom, fineSec: fineSec, start: start };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.TarPod = API;
})(typeof window !== 'undefined' ? window : this);
