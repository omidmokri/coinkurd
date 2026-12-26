/* Two more views of the 3D chart on /market/ — loaded by m3d.js when the reader opens one of them.
   Author: Omid Dabbaghchi Mokri
     floors   15m, 1h, 4h and 1D of the same market as glass panes one behind the other, on ONE price axis. A price where several of them
              turned before is one beam through all of those panes; the more timeframes share it, the brighter it is.
     days     the last 24 hours in front, the past days whose road was most alike behind it, and what came in the 24 hours after each of
              them: counted, never forecast, and beside the same count for every day.
   Everything is worked out in the reader's browser from closed candles (P.history); how is written in the help and in the legend. */
(function () {
  'use strict';
  var P = window.PRO; if (!P || P.m3m) return;
  var K = null, F = null, D = null, gen = 0, CF = { hide: {}, wide: false, only: false, open: true };
  function T(k, a) { return K.T(k, a); }
  function ltr(s) { return K.ltr(K.esc(s)); }
  function med(a) { a = a.slice().sort(function (x, y) { return x - y; }); var n = a.length; return n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : NaN; }
  function pc(v, d) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d == null ? 1 : d) + '%'; }

  /* ================================================================ the floors */
  var TF = [{ id: '15m', sec: 900, show: 96 }, { id: '1h', sec: 3600, show: 120 }, { id: '4h', sec: 14400, show: 120 }, { id: '1d', sec: 86400, show: 90 }];
  var LOADN = 300, SIDE = 5, GAP = 24;
  function atr(b, n) { var s = 0, k = 0; for (var i = Math.max(1, b.length - n); i < b.length; i++) { s += Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c)); k++; } return k ? s / k : 0; }
  /* a turn: the highest high (lowest low) of the five candles before it and the five after it */
  function turns(b) {
    var o = [];
    for (var i = SIDE; i < b.length - SIDE; i++) {
      var hi = true, lo = true; for (var j = i - SIDE; j <= i + SIDE; j++) { if (j === i) continue; if (b[j].h > b[i].h || (b[j].h === b[i].h && j < i)) hi = false; if (b[j].l < b[i].l || (b[j].l === b[i].l && j < i)) lo = false; }
      if (hi) o.push({ p: b[i].h, t: b[i].t, s: 1 }); if (lo) o.push({ p: b[i].l, t: b[i].t, s: -1 });
    }
    return o;
  }
  /* sorted things packed into groups no wider than w */
  function pack(a, w) { a = a.slice().sort(function (x, y) { return x.p - y.p; }); var out = [], g = null; a.forEach(function (x) { if (g && x.p - g[0].p <= w) g.push(x); else out.push(g = [x]); }); return out; }
  /* one timeframe's levels: at least two turns within a quarter of its own usual candle */
  function levels(b) { var A = atr(b, 14); return { atr: A, list: pack(turns(b), A * 0.25).filter(function (g) { return g.length >= 2; }).map(function (g) { return { p: med(g.map(function (x) { return x.p; })), n: g.length, turns: g, last: Math.max.apply(null, g.map(function (x) { return x.t; })) }; }) }; }
  /* the levels of several timeframes meet when they lie within half a usual 1h candle of each other */
  function meet(L, tol) {
    var all = []; L.forEach(function (x, i) { if (x) x.lv.list.forEach(function (l) { all.push({ p: l.p, i: i, l: l }); }); });
    return pack(all, tol).map(function (g) { var by = {}; g.forEach(function (x) { if (!by[x.i] || x.l.n > by[x.i].n) by[x.i] = x.l; }); var ks = Object.keys(by).map(Number); return { p: med(ks.map(function (k) { return by[k].p; })), by: by, ks: ks, n: ks.length, lo: g[0].p, hi: g[g.length - 1].p }; });
  }
  function loadF(sym, prog) {
    var now = Date.now(), done = 0;
    return Promise.all(TF.map(function (t) {
      return P.history(sym, t.id, now - LOADN * t.sec * 1000 * 1.02, now).then(function (r) { return (r || []).filter(function (b) { return b && b.h >= b.l && b.l > 0; }); }, function () { return []; }).then(function (r) { prog(++done, TF.length); return r; });
    })).then(function (R) {
      var s = Date.now() / 1000, X = R.map(function (r, i) { if (r.length < 40) return null; var closed = r.filter(function (b) { return b.t + TF[i].sec <= s; }); return { tf: TF[i], all: r, bars: r.slice(-TF[i].show), lv: levels(closed) }; });
      if (X.filter(Boolean).length < 2) throw new Error('nodata');
      var ref = X[1] || X[2] || X[3], lastX = X.filter(Boolean)[0], price = lastX.all[lastX.all.length - 1].c;
      return { sym: sym, X: X, tol: (X[1] ? X[1].lv.atr : ref.lv.atr / 2) * 0.5, price: price, at: now };
    });
  }
  function shownF() { return F.X.map(function (x, i) { return x && !CF.hide[TF[i].id] ? i : -1; }).filter(function (i) { return i >= 0; }); }
  function buildFloors() {
    var V = K.V(), pal = V.pal, THREE = K.THREE(); K.clearRoot(); if (!F) return;
    var on = shownF(), root = V.root, WX = K.WX, HY = K.HY, lo = Infinity, hi = -Infinity;
    /* the shared price axis: what the finer panes covered, or with "wider" what 4h covered */
    var ax = on.filter(function (i) { return CF.wide ? i <= 2 : i <= 1; }); if (!ax.length) ax = [on[0]];
    ax.forEach(function (i) { F.X[i].bars.forEach(function (b) { if (b.l < lo) lo = b.l; if (b.h > hi) hi = b.h; }); });
    var pad = (hi - lo) * 0.12 || hi * 0.01; lo -= pad; hi += pad;
    var Y = function (p) { return ((p - lo) / (hi - lo) - 0.5) * HY; }, Zof = {}, n = on.length; on.forEach(function (i, k) { Zof[i] = -k * GAP; });
    var zb = -(n - 1) * GAP, x0 = -WX / 2, x1 = WX / 2, y0 = -HY / 2, y1 = HY / 2;
    V.X = function () { return 0; }; V.Y = Y; V.ext = { x0: x0, x1: x1 + (K.M ? 16 : 10), y0: y0, y1: y1, z0: zb - 4, z1: 10, floor: y0 - 1, ah: 0, lo: lo, hi: hi };
    var pos = [], tick = K.niceTicks(lo, hi, K.M ? 5 : 8), cU = K.col(pal.up), cD = K.col(pal.dn);
    tick.forEach(function (p) { on.forEach(function (i) { pos.push(x0, Y(p), Zof[i], x1, Y(p), Zof[i]); }); K.label(x0 - 0.8, Y(p), 0, ltr(K.fp(p).replace(/\.0+$/, '')), 'm3d-px', 2); });
    root.add(K.lines(pos, null, { color: pal.grid, opacity: pal.gridA }));
    var top = [];
    on.forEach(function (i, k) {
      var x = F.X[i], b = x.bars, z = Zof[i], cw = WX / b.length, body = K.boxes(b.length, K.lam()), wick = K.boxes(b.length, K.basic()), out = 0, dim = K.col(pal.bg), f = k * 0.09;
      b.forEach(function (q, j) {
        if (q.l > hi || q.h < lo) { out++; return; }
        var cx = x0 + (j + 0.5) * cw, c = K.mix(q.c >= q.o ? cU : cD, dim, f), inf = { k: 'x', q: q, tf: x.tf, html: candleHtml };
        var a = K.clamp(Math.min(q.o, q.c), lo, hi), e = K.clamp(Math.max(q.o, q.c), lo, hi), l = Math.max(q.l, lo), h = Math.min(q.h, hi);
        put(body, cx, (Y(a) + Y(e)) / 2, z, cw * 0.66, Math.max(Y(e) - Y(a), 0.08), Math.min(cw * 0.66, 1), c, inf);
        put(wick, cx, (Y(l) + Y(h)) / 2, z, Math.max(cw * 0.12, 0.05), Math.max(Y(h) - Y(l), 0.05), Math.max(cw * 0.12, 0.05), c, inf);
      });
      top.push(wick, body); root.add(K.done(body)); root.add(K.done(wick)); V.pick.push(body, wick); x.out = out;
      /* the pane itself: a sheet of glass with its frame */
      var g = new THREE.Mesh(new THREE.PlaneGeometry(WX, HY), K.basic({ color: pal.light ? '#5b6b86' : '#8fa2c4', transparent: true, opacity: pal.light ? 0.05 : 0.045, depthWrite: false, side: THREE.DoubleSide })); g.position.set(0, 0, z - 0.6); root.add(g);
      root.add(K.lines([x0, y0, z, x1, y0, z, x1, y0, z, x1, y1, z, x1, y1, z, x0, y1, z, x0, y1, z, x0, y0, z], null, { color: pal.grid, opacity: pal.gridA * 3.2 }));
      K.label(x0 + 1, y1, z, '<b>' + K.esc(K.colName(x.tf.sec)) + '</b>&nbsp;<small>' + ltr(spanOf(b.length * x.tf.sec)) + '</small>', 'm3d-flr', 6 - k * 0.1);
    });
    K.onTop(top);      /* the price of every floor stands over the glass and the levels */
    /* the levels */
    F.M = meet(F.X.map(function (x, i) { return on.indexOf(i) >= 0 ? x : null; }), F.tol).filter(function (m) { return m.p > lo && m.p < hi; });
    var acc = K.col(pal.acc), bg = K.col(pal.bg), shared = F.M.filter(function (m) { return m.n >= 2; }).sort(function (a, b) { return b.n - a.n || Math.abs(a.p - F.price) - Math.abs(b.p - F.price); }).slice(0, 14), single = F.M.filter(function (m) { return m.n === 1; });
    var bars = K.boxes(shared.length * 6 + 1, K.basic()), glow = [], lead = [];      /* the prices are written past the last floor, so they lie on no candle of the floors behind; a thin line leads there */
    shared.forEach(function (m) {
      var y = Y(m.p), w = m.n >= 4 ? 0.62 : m.n === 3 ? 0.44 : 0.26, c = K.mix(acc, bg, m.n >= 4 ? 0 : m.n === 3 ? 0.08 : 0.28), zs = m.ks.map(function (i) { return Zof[i]; }), za = Math.max.apply(null, zs), ze = Math.min.apply(null, zs), inf = { k: 'x', m: m, html: levelHtml };
      m.ks.forEach(function (i) { put(bars, 0, y, Zof[i], WX, w * 0.62, w * 0.62, c, inf); });
      put(bars, x1, y, (za + ze) / 2, w * 1.5, w * 1.5, za - ze + w * 1.5, c, inf);
      glow.push([x1, y, (za + ze) / 2, za - ze, m.n, w]);
      if (ze > zb) lead.push(x1, y, ze, x1, y, zb); K.label(x1 + 1.4, y, zb, '<b>' + ltr(K.fp(m.p)) + '</b> <small>' + m.ks.map(function (i) { return K.esc(K.colName(TF[i].sec)); }).join(' · ') + '</small>', 'm3d-lvl n' + m.n, 10 + m.n);
    });
    root.add(K.done(bars)); V.pick.push(bars); if (lead.length) root.add(K.lines(lead, null, { color: pal.acc, opacity: 0.3 }));
    glow.forEach(function (q) { if (q[4] < 3) return; var g = new THREE.Mesh(new THREE.PlaneGeometry(q[3], q[5] * 9), K.basic({ color: pal.acc, transparent: true, opacity: q[4] >= 4 ? 0.16 : 0.09, depthWrite: false, side: THREE.DoubleSide, blending: pal.light ? THREE.NormalBlending : THREE.AdditiveBlending })); g.rotation.y = Math.PI / 2; g.position.set(q[0], q[1], q[2]); root.add(g); });
    if (!CF.only && single.length) { var sp = []; single.forEach(function (m) { var z = Zof[m.ks[0]]; sp.push(x0, Y(m.p), z + 0.05, x1, Y(m.p), z + 0.05); }); root.add(K.lines(sp, null, { color: pal.light ? '#64748b' : '#8fa2c4', opacity: 0.5 })); }
    /* the price now, through every pane */
    var yn = Y(F.price); if (F.price > lo && F.price < hi) { var np = []; on.forEach(function (i) { for (var q = 0; q < 40; q++) np.push(x0 + q * WX / 40, yn, Zof[i] + 0.1, x0 + (q + 0.5) * WX / 40, yn, Zof[i] + 0.1); }); np.push(x1, yn, 0, x1, yn, zb); root.add(K.lines(np, null, { color: pal.text, opacity: 0.55 })); K.label(x1 + 1.4, yn, zb, ltr(K.fp(F.price)), 'm3d-tag', 30); }
    F.on = on; F.shared = shared; F.single = single.length; K.legend(); V.dirty = true;
  }
  function spanOf(s) { return s <= 172800 ? Math.round(s / 3600) + 'h' : Math.round(s / 86400) + 'd'; }
  function put(m, x, y, z, sx, sy, sz, c, inf) { K.put(m, x, y, z, sx, sy, sz, c, 0, inf); }
  function candleHtml() { var q = this.q; return '<div class="m3d-th">' + K.esc(K.colName(this.tf.sec)) + ' · ' + K.esc(K.ffull(q.t)) + '</div>' + K.row('O', ltr(K.fp(q.o))) + K.row('H', ltr(K.fp(q.h))) + K.row('L', ltr(K.fp(q.l))) + K.row('C', ltr(K.fp(q.c))); }
  function levelHtml() {
    var m = this.m, s = '<div class="m3d-th">' + ltr(K.fp(m.p)) + ' · ' + K.esc(T('m3f_nof', { n: m.n, a: F.on.length })) + '</div>' + K.row(T('m3f_dist'), ltr(pc((m.p / F.price - 1) * 100, 2)));
    m.ks.forEach(function (i) { var l = m.by[i]; s += K.row(K.colName(TF[i].sec), K.esc(T('m3f_turns', { n: l.n })) + ' <small>' + K.esc(K.fday(l.last)) + '</small>'); });
    return s + '<div class="m3d-tn">' + K.esc(T('m3f_note')) + '</div>';
  }

  /* ================================================================ the similar days */
  var H = 24, NEAR = 8, YEAR = 330;
  function loadD(sym, prog) {
    var now = Date.now(); prog(0, 1);
    return P.history(sym, '1h', now - (YEAR + 2) * 864e5, now).then(function (r) {
      var s = now / 1000, by = {}, b = (r || []).filter(function (x) { return x && x.c > 0 && x.t % 3600 === 0 && x.t + 3600 <= s; }); if (b.length < 24 * 60) throw new Error('nodata');
      b.forEach(function (x) { by[x.t] = x; }); prog(1, 1);
      return shapeD(by, b[b.length - 1].t, b[0].t, sym);
    });
  }
  /* closes of n hours up to the one that opened at t, in log; null when an hour is missing */
  function road(by, t, n) { var o = []; for (var i = n; i >= 0; i--) { var x = by[t - i * 3600]; if (!x) return null; o.push(Math.log(x.c)); } return o; }
  /* the market's own usual hour then: the last 30 days before that point */
  function usual(by, t) { var s = 0, k = 0; for (var i = 0; i < 720; i++) { var a = by[t - i * 3600], b = by[t - (i + 1) * 3600]; if (a && b) { var x = Math.log(a.c / b.c); s += x * x; k++; } } return k > 240 ? Math.sqrt(s / k) : null; }
  /* alike = the mean distance between the two roads, both measured in the market's usual move of their own time. The same clock hours only, a day apart. */
  function shapeD(by, t, first, sym) {
    var me = road(by, t, H), u0 = usual(by, t); if (!me || !u0) throw new Error('nodata');
    var z = function (r, u) { return r.map(function (v) { return (v - r[0]) / (u * Math.sqrt(H)); }); }, a = z(me, u0), all = [];
    for (var d = 1; t - d * 86400 - H * 3600 >= first; d++) {
      var e = t - d * 86400, r = road(by, e, H), u = usual(by, e), aft = r && road(by, e + H * 3600, H); if (!r || !u || !aft) continue;
      var q = z(r, u), s = 0; for (var i = 1; i <= H; i++) s += (q[i] - a[i]) * (q[i] - a[i]);
      all.push({ t: e, d: Math.sqrt(s / H), pre: r.map(function (v) { return (Math.exp(v - r[H]) - 1) * 100; }), post: aft.map(function (v) { return (Math.exp(v - aft[0]) - 1) * 100; }) });
    }
    if (all.length < 40) throw new Error('nodata');
    var near = all.slice().sort(function (x, y) { return x.d - y.d; }).slice(0, NEAR), end = function (x) { return x.post[H]; }, up = function (L) { return L.filter(function (x) { return end(x) > 0; }).length; };
    var bars = []; for (var k = H; k >= 0; k--) bars.push(by[t - k * 3600]);
    return { sym: sym, t: t, bars: bars, me: me.map(function (v) { return (Math.exp(v - me[H]) - 1) * 100; }), c: by[t].c, all: all.length, near: near, up: up(near), down: near.length - up(near), allUp: up(all) / all.length * 100, med: med(near.map(end)), lo: Math.min.apply(null, near.map(end)), hi: Math.max.apply(null, near.map(end)), amed: med(all.map(function (x) { return Math.abs(end(x)); })) };
  }
  function buildDays() {
    var V = K.V(), pal = V.pal, THREE = K.THREE(); K.clearRoot(); if (!D) return;
    var root = V.root, WX = K.WX, HY = K.HY, G2 = 9, lo = 0, hi = 0, see = function (a) { a.forEach(function (v) { if (v < lo) lo = v; if (v > hi) hi = v; }); };
    D.bars.slice(1).forEach(function (b) { see([(b.h / D.c - 1) * 100, (b.l / D.c - 1) * 100]); }); D.near.forEach(function (x) { see(x.pre); see(x.post); });
    var pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
    var X = function (h) { return h / H * WX / 2; }, Y = function (v) { return ((v - lo) / (hi - lo) - 0.5) * HY; }, zb = -(D.near.length + 0.6) * G2, fl = -HY / 2 - 1;
    V.X = X; V.Y = Y; V.ext = { x0: -WX / 2, x1: WX / 2 + 8, y0: -HY / 2, y1: HY / 2, z0: zb, z1: 5, floor: fl, ah: 0, lo: lo, hi: hi };
    /* the frame: per cent from the moment "now" on the back wall, and the wall of now between what was and what came after */
    var pos = []; K.niceTicks(lo, hi, K.M ? 5 : 8).forEach(function (v) { pos.push(-WX / 2, Y(v), zb, WX / 2, Y(v), zb); K.label(-WX / 2 - 0.8, Y(v), zb, ltr(pc(v, Math.abs(v) < 1 && v ? 1 : v % 1 ? 1 : 0)), 'm3d-px', 2); });
    [-24, -18, -12, -6, 6, 12, 18, 24].forEach(function (h) { pos.push(X(h), fl, 4, X(h), fl, zb); K.label(X(h), fl, 4.6, ltr((h > 0 ? '+' : '−') + Math.abs(h) + 'h'), 'm3d-day', 3); });
    root.add(K.lines(pos, null, { color: pal.grid, opacity: pal.gridA * 1.5 }));
    var nowW = new THREE.Mesh(new THREE.PlaneGeometry(4 - zb, HY + 1), K.basic({ color: pal.acc, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide })); nowW.rotation.y = Math.PI / 2; nowW.position.set(0, -0.5, (4 + zb) / 2); root.add(nowW);
    root.add(K.lines([0, fl, 4, 0, HY / 2, 4, 0, fl, 4, 0, fl, zb, -WX / 2, Y(0), zb, WX / 2, Y(0), zb], null, { color: pal.acc, opacity: 0.55 }));
    K.label(0, HY / 2, 4, K.esc(T('m3d_now')), 'm3d-flr', 9); K.label(X(12), HY / 2, zb, K.esc(T('m3d_after')), 'm3d-flr', 8);
    /* today: its own candles */
    var n = D.bars.length - 1, cw = WX / 2 / H, body = K.boxes(n, K.lam()), wick = K.boxes(n, K.basic());
    for (var i = 1; i <= n; i++) { var b = D.bars[i], up = b.c >= b.o, c = K.col(up ? pal.up : pal.dn), f = function (p) { return Y((p / D.c - 1) * 100); }, cx = X(i - H - 0.5), inf = { k: 'x', q: b, tf: { sec: 3600 }, html: candleHtml };
      put(body, cx, (f(b.o) + f(b.c)) / 2, 0, cw * 0.66, Math.max(Math.abs(f(b.o) - f(b.c)), 0.08), 1.2, c, inf); put(wick, cx, (f(b.h) + f(b.l)) / 2, 0, 0.16, Math.max(f(b.h) - f(b.l), 0.05), 0.16, c, inf); }
    K.onTop([wick, body]); root.add(K.done(body)); root.add(K.done(wick)); V.pick.push(body, wick); var TOP0 = D.bars.slice(1, 10).reduce(function (a, b) { return Math.max(a, Y((b.h / D.c - 1) * 100)); }, -1e9) + 0.8; K.label(-WX / 2, TOP0, 0, '<b>' + K.esc(T('m3d_today')) + '</b>', 'm3d-flr l', 9);
    /* the past days: a ribbon standing on its own line, the 24 hours that were alike in grey, what came after them in colour */
    D.near.forEach(function (x, k) {
      var z = -(k + 1) * G2, e = x.post[H], c = K.col(e > 0 ? pal.up : pal.dn), g = K.col(pal.ridge), inf = { k: 'x', x: x, n: k + 1, html: dayHtml }, segs = [], v, h;
      for (h = 1; h <= H; h++) { segs.push([X(h - 1 - H), Y(x.pre[h - 1]), X(h - H), Y(x.pre[h]), g]); }
      for (h = 1; h <= H; h++) segs.push([X(h - 1), Y(x.post[h - 1]), X(h), Y(x.post[h]), c]);
      var m = K.boxes(segs.length, K.basic()), hit = K.boxes(segs.length, K.basic({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), A = new THREE.Vector3(0, 0, 1), pv = new THREE.Vector3(), sv = new THREE.Vector3();
      segs.forEach(function (s, q) { var dx = s[2] - s[0], dy = s[3] - s[1], len = Math.sqrt(dx * dx + dy * dy); Q.setFromAxisAngle(A, Math.atan2(dy, dx)); pv.set((s[0] + s[2]) / 2, (s[1] + s[3]) / 2, z);
        [[m, 0.34], [hit, 2.6]].forEach(function (w) { sv.set(len + 0.15, w[1], w[1]); M4.compose(pv, Q, sv); w[0].setMatrixAt(q, M4); w[0].setColorAt(q, s[4]); w[0].userData.t[q] = 0; w[0].userData.info[q] = inf; w[0].count = q + 1; }); });
      root.add(K.done(m)); root.add(K.done(hit)); V.pick.push(hit);
      /* its curtain down to the zero line: how far it went, at a glance */
      var cur = [], y0 = Y(0); for (h = 1; h <= H; h++) { var xa = X(h - 1), xb = X(h), ya = Y(x.post[h - 1]), yb = Y(x.post[h]); cur.push(xa, y0, z, xb, y0, z, xb, yb, z, xa, y0, z, xb, yb, z, xa, ya, z); }
      var cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cur, 3)); root.add(new THREE.Mesh(cg, K.basic({ color: c, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide })));
      K.label(X(H) + 1, Y(e), z, '<b class="' + (e > 0 ? 'up' : 'dn') + '">' + ltr(pc(e)) + '</b> <small>' + K.esc(K.fday(x.t + 3600)) + '</small>', 'm3d-dy', 8 - k * 0.2);
    });
    var flr = new THREE.Mesh(new THREE.PlaneGeometry(WX + 4, 4 - zb), K.basic({ color: pal.grid, transparent: true, opacity: pal.gridA * 0.35, depthWrite: false, side: THREE.DoubleSide })); flr.rotation.x = -Math.PI / 2; flr.position.set(0, fl - 0.13, (4 + zb) / 2); root.add(flr);
    K.legend(); V.dirty = true;
  }
  function dayHtml() { var x = this.x, mx = Math.max.apply(null, x.post), mn = Math.min.apply(null, x.post); return '<div class="m3d-th">' + K.esc(K.ffull(x.t + 3600)) + '</div>' + K.row(T('m3d_24'), ltr(pc(x.post[H], 2)), x.post[H] > 0 ? 'up' : 'dn') + K.row(T('m3d_best'), ltr(pc(mx, 2))) + K.row(T('m3d_worst'), ltr(pc(mn, 2))) + '<div class="m3d-tn">' + K.esc(T('m3d_rank', { n: this.n, a: D.all })) + '</div>'; }
  function coin() { var V = K.V(), s = V.cell.cfg.sym, I = P.inst ? P.inst(s) : null; return I && I.base ? I.base : s; }
  /* what the floors are, what each kind of line means, and the nearest shared price on either side */
  function floorCard() {
    var V = K.V(), p = V.pal, k = function (c, dash, t) { return '<div class="m3k"><i style="border-top:' + (dash ? '2px dashed ' : '3px solid ') + c + '"></i><span>' + K.esc(t) + '</span></div>'; }, near = function (up) { return F.shared.filter(function (m) { return up ? m.p > F.price : m.p <= F.price; }).sort(function (a, b) { return Math.abs(a.p - F.price) - Math.abs(b.p - F.price); })[0]; }, a = near(true), b = near(false),
      s = '<div class="m3d-th">' + K.esc(T('m3f_t', { s: coin(), n: F.on.length })) + '</div><div class="m3t-sub">' + K.esc(T('m3f_t2')) + '</div>' + k(p.acc, 0, T('m3f_kS')); if (!CF.only && F.single) s += k(p.light ? '#64748b' : '#8fa2c4', 0, T('m3f_kO')); s += k(p.text, 1, T('m3f_kN'));
    if (a) s += K.row(T('m3f_up'), ltr(K.fp(a.p) + ' (' + pc((a.p / F.price - 1) * 100) + ')')); if (b) s += K.row(T('m3f_dn'), ltr(K.fp(b.p) + ' (' + pc((b.p / F.price - 1) * 100) + ')')); if (!a && !b) s += '<div class="m3d-tn">' + K.esc(T('m3f_none')) + '</div>';
    return s + '<div class="m3d-tn">' + K.esc(T('m3f_note')) + '</div>';
  }
  /* the count, always on screen in this view */
  function card() {
    var V = K.V(), q = V.ui.mcard, fl = V.mode === 'floors' && F && F.on; if (!fl && (V.mode !== 'days' || !D)) { if (q) q.hidden = true; return; }
    if (!q) { q = V.ui.mcard = K.h('<div class="m3d-card m3d-mcard"></div>'); V.el.appendChild(q); }
    q.hidden = false; if (fl) { q.innerHTML = floorCard(); return; }
    q.innerHTML = '<div class="m3d-th">' + K.esc(T('m3d_t', { s: coin(), n: D.near.length })) + '</div><div class="m3t-sub">' + K.esc(T('m3d_t2')) + '</div><div class="m3d-ud"><b class="up">▲ ' + D.up + '</b><i><s style="width:' + D.up / D.near.length * 100 + '%"></s></i><b class="dn">▼ ' + D.down + '</b></div>' +
      K.row(T('m3d_med'), ltr(pc(D.med))) + K.row(T('m3d_range'), ltr(pc(D.lo) + ' … ' + pc(D.hi))) + K.row(T('m3d_base', { n: D.all }), ltr(D.allUp.toFixed(0) + '% ▲')) + '<div class="m3d-tn">' + K.esc(T('m3d_note', { n: D.near.length })) + '</div>';
  }

  /* ================================================================ what m3d.js asks of a view */
  function enter(name) {
    var V = K.V(), sym = V.cell.cfg.sym, my = ++gen, d = name === 'days', have = d ? D : F;
    K.clearRoot(); V.dirty = true; if (V.scene && V.scene.fog) { V.scene.fog.near = 260; V.scene.fog.far = 640; }
    if (V.padR) { V.padR = 0; } V.cam.clearViewOffset(); V.cam.updateProjectionMatrix();
    function show() { if (d) buildDays(); else buildFloors(); card(); K.goCam(V.cam_ || 'turned'); K.paintUi(); }
    if (have && have.sym === sym && Date.now() - (have.at || 0) < 6e4) return show();
    if (d && !allDay(sym)) { K.msg(T('m3d_only24')); return; }
    K.loading(true, T(d ? 'm3d_load' : 'm3f_load'), 0);
    (d ? loadD : loadF)(sym, function (i, n) { if (my === gen && K.V() === V) K.loading(true, T(d ? 'm3d_load' : 'm3f_load'), n ? i / n : null); }).then(function (R) {
      R.at = Date.now(); if (d) D = R; else F = R; if (my !== gen || K.V() !== V || V.mode !== name) return; K.loading(false); show();
    }).catch(function (e) { if (my !== gen || K.V() !== V || V.mode !== name) return; K.loading(false); K.msg(String(e && e.message) === 'nodata' ? T(d ? 'm3d_no' : 'm3f_no') : T('m3_fail', { e: String(e && e.message || e) }), function () { K.msg(''); enter(name); }); });
  }
  function allDay(sym) { var I = P.inst ? P.inst(sym) : null; return !I || I.kind === 'usdt' || I.kind === 'xq' || /_PERP$|_BS$/.test(sym); }
  function leave() { gen++; card(); var V = K.V(); if (V && V.ui.mcard) V.ui.mcard.hidden = true; }
  function sub() {
    var V = K.V(); if (V.mode === 'days') return '<span class="m3d-wt n">' + K.esc(D ? T('m3d_how', { a: D.all }) : T('m3d_load')) + '</span>';
    return '<span class="m3d-grp">' + TF.map(function (t, i) { var no = F && !F.X[i]; return '<button type="button" class="m3d-chip' + (!CF.hide[t.id] && !no ? ' on' : '') + '" aria-pressed="' + (!CF.hide[t.id]) + '" data-k="f:' + t.id + '"' + (no ? ' disabled' : '') + '>' + K.esc(K.colName(t.sec)) + '</button>'; }).join('') + '</span><span class="m3d-sep"></span>' +
      [['wide', 'm3f_wide'], ['only', 'm3f_only']].map(function (q) { return '<button type="button" class="m3d-chip' + (CF[q[0]] ? ' on' : '') + '" aria-pressed="' + !!CF[q[0]] + '" data-k="' + q[0] + '">' + K.esc(T(q[1])) + '</button>'; }).join('');
  }
  function click(k) {
    if (!F) return; if (k.indexOf('f:') === 0) { var id = k.slice(2); if (!CF.hide[id] && shownF().length <= 2) return; CF.hide[id] = !CF.hide[id]; } else CF[k] = !CF[k];
    var V = K.V(), n = V.ext && V.ext.z0; buildFloors(); card(); if (V.ext.z0 !== n) K.goCam(V.cam_ || 'turned'); K.paintUi();
  }
  function legend(it, sw) {
    var V = K.V(), tx = function (s) { it.push('<span class="m3d-li m3d-lt">' + K.esc(s) + '</span>'); };
    if (V.mode === 'floors' && F) { it.push(sw(V.pal.acc, T('m3f_lShared', { n: (F.shared || []).length }))); tx(T('m3f_lHow', { t: K.fp(F.tol) })); tx(T('m3f_note')); }
    if (V.mode === 'days' && D) { it.push(sw(V.pal.ridge, T('m3d_lAlike')), sw(V.pal.up, T('m3d_lUp')), sw(V.pal.dn, T('m3d_lDn'))); tx(T('m3d_lHow')); }
  }
  function preset(name) {
    var V = K.V(), E = V.ext, THREE = K.THREE(), v = function (x, y, z) { return new THREE.Vector3(x, y, z); }, cx = (E.x0 + E.x1) / 2, zc = (E.z0 + E.z1) / 2, S = E.x1 - E.x0;
    switch (name) {
      case 'front': return [v(cx, 0, E.z1 + S * 1.05), v(cx, 0, zc)];
      case 'tape': return [v(E.x1 + S * 0.42, 14, E.z1 + 20), v(E.x0 + S * 0.35, -4, zc)];
      case 'profile': return [v(E.x1 + S * 1.05, 6, zc + 0.01), v(cx, 0, zc)];
      case 'above': return [v(cx, S * 1.0, zc + S * 0.12), v(cx, 0, zc)];
      default: return [v(cx + S * 0.62, S * 0.34, E.z1 + S * 0.7), v(cx, -2, zc)];
    }
  }
  P.m3m = { init: function (k) { K = k; }, shared: function (sym) { return loadF(sym, function () { }).then(function (f) { return meet(f.X, f.tol).filter(function (m) { return m.n >= 2; }); }); }, enter: enter, leave: leave, sub: sub, click: click, legend: legend, preset: preset, card: card,
    rects: function () { var V = K.V(), q = V.ui.mcard; if (!q || q.hidden) return []; var o = V.el.getBoundingClientRect(), b = q.getBoundingClientRect(); return [[b.left - o.left, b.top - o.top, b.right - o.left, b.bottom - o.top]]; },
    /* for the tests */
    calc: { turns: turns, levels: levels, meet: meet, shape: shapeD, pack: pack }, state: function () { return { F: F && { on: F.on, shared: (F.shared || []).map(function (m) { return { p: m.p, n: m.n, ks: m.ks }; }), single: F.single, tol: F.tol }, D: D && { near: D.near.map(function (x) { return [x.t, +x.d.toFixed(3), +x.post[H].toFixed(2)]; }), up: D.up, down: D.down, all: D.all, allUp: D.allUp } }; } };
})();
