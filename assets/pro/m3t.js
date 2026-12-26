/* Two more pictures of the 3D view of /market/, loaded by m3d.js when the reader opens one of them.
   Author: Omid Dabbaghchi Mokri
     fan     every finished trade of Kurdistani Mokri Strategy on this chart, laid over the others from one entry point: candles since the entry to the right, per cent in
             the trade's own direction upwards, the newest in front. In front of them the middle half of the winners and of the losers, and how far the winners first went
             the wrong way. It reads the entries and exits the flat chart already draws (P.m3x.trades) and the chart's own candles, nothing else. Counted, never forecast.
     plan    the reader's own ODM plan before the entry, as a body in front of the price: entry, stop and targets, as deep as the share of the position that is still open
             there, and the walls and shared levels it would run into. The plan's numbers come from ODM itself (P.odm.plan), the walls from the open order book. */
(function () {
  'use strict';
  var P = window.PRO; if (!P || P.m3t) return;
  var K = null, S = null, L = null, gen = 0, timer = 0;
  var SID = 'our_kurdistanimokristrategy';
  function T(k, a) { return K.T(k, a); }
  function ltr(s) { return K.ltr(K.esc(s)); }
  function pc(v, d) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d == null ? 1 : d) + '%'; }
  function qt(a, q) { if (!a.length) return NaN; a = a.slice().sort(function (x, y) { return x - y; }); var i = (a.length - 1) * q, f = Math.floor(i); return a[f] + (a[Math.min(a.length - 1, f + 1)] - a[f]) * (i - f); }
  function put(m, x, y, z, sx, sy, sz, c, inf) { K.put(m, x, y, z, sx, sy, sz, c, 0, inf); }
  function near(b, t) { var a = 0, z = b.length - 1; if (z < 0 || t < b[0].t) return -1; while (a < z) { var m = (a + z + 1) >> 1; if (b[m].t <= t) a = m; else z = m - 1; } return a; }

  /* ================================================================ the trades from one entry point */
  /* the road of each trade in per cent of its entry, in its own direction. The candle of the entry and the one of the exit also hold prices from before and after the trade, and
     nobody can tell them apart: there only the close (the exit's own price) counts, so "went against" is at least this much */
  function shape(trades, bars, cs) {
    var out = [], left = 0, open = 0, off = 0, at = P.m3x.at;
    trades.forEach(function (t) {
      if (t.open || t.net == null || !isFinite(t.net)) { open++; return; } var i0 = near(bars, t.et), i1 = near(bars, t.xt); if (i0 < 0 || i1 < i0 || bars[i0].t + cs <= t.et) { left++; return; }
      if (t.ep > bars[i0].h * 1.002 || t.ep < bars[i0].l * 0.998) off++;
      var v = [0], bad = 0, best = 0, i, b, x; for (i = i0; i < i1; i++) { b = bars[i]; x = at(t, b.t + cs - 1, b.c); v.push(x); bad = Math.min(bad, x); best = Math.max(best, x);
        if (i > i0 || t.et <= b.t) { bad = Math.min(bad, at(t, b.t - 1, t.side > 0 ? b.l : b.h)); best = Math.max(best, at(t, b.t - 1, t.side > 0 ? b.h : b.l)); } }
      v.push(t.net); bad = Math.min(bad, t.net); best = Math.max(best, t.net); out.push({ t: t, v: v, n: v.length - 1, bad: bad, best: best, win: t.net > 0 });
    });
    var W = out.filter(function (x) { return x.win; }), Z = out.filter(function (x) { return !x.win; }), f = function (A, k) { return A.map(function (x) { return x[k]; }); };
    return { all: out, W: W, L: Z, left: left, open: open, w50: qt(f(W, 'bad'), 0.5), w90: qt(f(W, 'bad'), 0.1), l50: qt(f(Z, 'bad'), 0.5), lb50: qt(f(Z, 'best'), 0.5), n: Math.max(8, Math.round(qt(f(out, 'n'), 0.85) || 8)), off: off };
  }
  /* the chart holds the newest candles only: read as many older ones as the last 120 finished trades need, eight pages at the most (five on a phone) */
  function older(V, c, tr) {
    var cs = c.tfSec(), b = c.bars, dn = tr.filter(function (t) { return !t.open; }), a = dn[Math.max(0, dn.length - 120)], M = V.M; if (!a || !M || !M.pair) return Promise.resolve(b);
    var from = Math.max(Math.floor(a.et / cs) * cs - cs, b[0].t - (K.M ? 5 : 8) * 1000 * cs); if (from >= b[0].t) return Promise.resolve(b);
    return Promise.resolve(M.src || K.pickSrc()).then(function (src) { return K.klines(M.pair, c.cfg.tf, from, b[0].t, function (i, n) { K.loading(true, T('m3t_load'), i / n); }, src || 's', true); }).then(function (o) { return o.filter(function (x) { return x.t < b[0].t; }).concat(b); }).catch(function () { return b; });
  }
  function enterFan() {
    var V = K.V(), my = ++gen, O = P.ind && P.ind.OURS, c = V.cell, t0 = Date.now(); clean();
    if (['15m', '1h', '4h', '1d'].indexOf(c.cfg.tf) < 0 || !O) { K.msg(T('m3t_tf')); return; }
    K.loading(true, T('m3t_load'), null);
    (function look() {
      if (my !== gen || K.V() !== V || V.mode !== 'fan') return; var r = null; try { r = O.avail(SID, c.cfg.sym, c.cfg.tf) && O.sceneOf(SID, c.cfg.sym, c.cfg.tf, null); } catch (e) { }
      if (r && r.sc && r.sc.TR && r.sc.TR.length && c.bars && c.bars.length) {
        var tr = P.m3x.trades(r.sc.TR); older(V, c, tr).then(function (bars) { if (my !== gen || K.V() !== V || V.mode !== 'fan') return; K.loading(false); S = shape(tr, bars, c.tfSec()); if (S.all.length < 5) { S = null; K.msg(T('m3t_few')); return; } show(buildFan); }); return; }
      if (Date.now() - t0 > 45000 || (r && r.st === 'no')) { K.loading(false); K.msg(T('m3t_none'), function () { K.msg(''); enterFan(); }); return; } timer = setTimeout(look, 600);
    })();
  }
  function buildFan() {
    var V = K.V(), THREE = K.THREE(), pal = V.pal, root = V.root, WX = K.WX, HY = K.HY * (K.M ? 0.9 : 1.32), A = S.all.slice().sort(function (a, b) { return b.t.et - a.t.et; }), n = A.length, N = S.n, gap = K.clamp((K.M ? 44 : 60) / n, 0.16, 3), zb = -(n + 1) * gap - 2;
    var ends = A.map(function (x) { return x.v[Math.min(N, x.n)]; }).concat(A.map(function (x) { return x.bad; })), lo = Math.min(-0.5, qt(ends, 0.02)), hi = Math.max(0.5, qt(ends.concat(A.map(function (x) { return x.best; })), 0.97)), pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
    var X = function (h) { return Math.min(h, N) / N * WX - WX / 2; }, Y = function (v) { return ((K.clamp(v, lo, hi) - lo) / (hi - lo) - 0.5) * HY; }, fl = -HY / 2 - 1, cU = K.col(pal.up), cD = K.col(pal.dn), bg = K.col(pal.bg);
    V.X = X; V.Y = Y; V.ext = { x0: -WX / 2, x1: WX / 2 + (K.M ? WX * 0.08 : 4), y0: -HY / 2, y1: HY / 2, z0: zb, z1: 4, floor: fl, ah: 0, lo: lo, hi: hi };
    var pos = []; K.niceTicks(lo, hi, K.M ? 5 : 8).forEach(function (v) { pos.push(-WX / 2, Y(v), zb, WX / 2, Y(v), zb, -WX / 2, Y(v), zb, -WX / 2, Y(v), 3); K.label(-WX / 2 - 0.8, Y(v), 3, ltr(pc(v, Math.abs(v) < 1 && v ? 1 : 0)), 'm3d-px', 12); });
    K.niceTicks(0, N, K.M ? 4 : 7).forEach(function (h) { if (h > N) return; pos.push(X(h), fl, 3, X(h), fl, zb); K.label(X(h), fl, 3.8, h ? ltr(String(h)) + ' ' + K.esc(T('m3t_c')) : K.esc(T('m3t_entry')), 'm3d-day', h ? 3 : 11); });
    root.add(K.lines(pos, null, { color: pal.grid, opacity: pal.gridA * 1.5 })); root.add(K.lines([-WX / 2, Y(0), zb, WX / 2, Y(0), zb, -WX / 2, Y(0), 3, WX / 2, Y(0), 3, -WX / 2, Y(0), 3, -WX / 2, Y(0), zb], null, { color: pal.text, opacity: 0.5 }));
    /* every trade: its road, and a dot where it was closed */
    var seg = [], sc = [], dot = K.boxes(n, K.basic()), hit = K.boxes(n, K.basic({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    A.forEach(function (x, k) {
      var z = -(k + 1) * gap - 1, far = k / n, c = K.mix(x.win ? cU : cD, bg, 0.12 + far * 0.38), m = Math.min(N, x.n), inf = { k: 'x', x: x, html: tradeHtml };
      for (var i = 1; i <= m; i++) { if ((x.v[i - 1] >= hi && x.v[i] >= hi) || (x.v[i - 1] <= lo && x.v[i] <= lo)) continue; seg.push(X(i - 1), Y(x.v[i - 1]), z, X(i), Y(x.v[i]), z); sc.push(c.r, c.g, c.b, c.r, c.g, c.b); }
      if (x.n > N) return;      /* it ran on past the right edge: no closing dot there */
      put(dot, X(m), Y(x.v[m]), z, 0.75, 0.75, 0.3, x.win ? cU : cD, inf); put(hit, X(m), Y(x.v[m]), z, 2.4, 2.4, 0.4, cU, inf);
    });
    root.add(K.lines(seg, sc, { opacity: pal.light ? 0.75 : 0.62 })); root.add(K.done(dot)); root.add(K.done(hit)); V.pick.push(hit);
    /* the middle half of each side, as long as at least a third of it (and five) are still open */
    [[S.W, cU], [S.L, cD]].forEach(function (g, j) {
      var G = g[0], min = Math.max(5, G.length / 3), a = [], line = [], z = 2 + j * 0.4, p = null; if (G.length < 5) return;
      for (var h = 0; h <= N; h++) { var v = G.filter(function (x) { return x.n >= h; }).map(function (x) { return x.v[h]; }); if (v.length < min) break; var q = [X(h), Y(qt(v, 0.25)), Y(qt(v, 0.75)), Y(qt(v, 0.5))]; if (p) { a.push(p[0], p[1], z, q[0], q[1], z, q[0], q[2], z, p[0], p[1], z, q[0], q[2], z, p[0], p[2], z); line.push([p[0], p[3], q[0], q[3]]); } p = q; }
      if (!a.length) return; var gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); root.add(new THREE.Mesh(gg, K.basic({ color: g[1], transparent: true, opacity: pal.light ? 0.2 : 0.24, depthWrite: false, side: THREE.DoubleSide }))); thick(line, z + 0.1, 0.55, g[1]);
    });
    /* how far the winners first went the wrong way */
    [[S.w50, 'm3t_w50', cU, 12], [S.w90, 'm3t_w90', cU, 11]].forEach(function (q) { if (!isFinite(q[0]) || q[0] > -0.005) return; var y = Y(q[0]), D = []; for (var i = 0; i < 60; i++) D.push(-WX / 2 + i * WX / 60, y, 3, -WX / 2 + (i + 0.55) * WX / 60, y, 3); root.add(K.lines(D, null, { color: q[2], opacity: 0.95 })); K.label(WX / 2 + 0.6, y, 3, '<b class="up">' + ltr(pc(q[0])) + '</b> <small>' + K.esc(T(q[1])) + '</small>', 'm3d-dy', q[3]); });
    floorOf(fl, zb);
  }
  function thick(L0, z, w, c) {
    var THREE = K.THREE(), m = K.boxes(L0.length, K.basic()), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), A = new THREE.Vector3(0, 0, 1), p = new THREE.Vector3(), s = new THREE.Vector3();
    L0.forEach(function (l, i) { var dx = l[2] - l[0], dy = l[3] - l[1], len = Math.sqrt(dx * dx + dy * dy); Q.setFromAxisAngle(A, Math.atan2(dy, dx)); p.set((l[0] + l[2]) / 2, (l[1] + l[3]) / 2, z); s.set(len + w * 0.4, w, 0.2); M4.compose(p, Q, s); m.setMatrixAt(i, M4); m.setColorAt(i, c); m.userData.t[i] = 0; m.count = i + 1; }); K.V().root.add(K.done(m));
  }
  function floorOf(fl, zb) { var V = K.V(), THREE = K.THREE(), f = new THREE.Mesh(new THREE.PlaneGeometry(K.WX + 4, 4 - zb), K.basic({ color: V.pal.grid, transparent: true, opacity: V.pal.gridA * 0.35, depthWrite: false, side: THREE.DoubleSide })); f.rotation.x = -Math.PI / 2; f.position.set(0, fl - 0.13, (4 + zb) / 2); V.root.add(f); K.legend(); V.dirty = true; }
  function tradeHtml() {
    var x = this.x, t = x.t; return '<div class="m3d-th">' + K.esc(T(t.side > 0 ? 'm3x_long' : 'm3x_short')) + ' · ' + K.esc(K.ffull(t.et)) + '</div>' + K.row(T('m3x_in'), ltr(K.fp(t.ep))) + K.row(T('m3x_res'), ltr(pc(t.net, 2)), t.net > 0 ? 'g' : 'r') + K.row(T('m3x_worst'), ltr(pc(x.bad, 2))) + K.row(T('m3x_best'), ltr(pc(x.best, 2))) + K.row(T('m3t_len'), ltr(String(x.n)));
  }

  /* ================================================================ the reader's own plan */
  function readPlan(c) {
    var raw = null, a, p; try { raw = JSON.parse(localStorage.getItem('ek_pro_odm')); } catch (e) { } if (!raw || !P.odm || !P.odmInputs) return null; if (raw.sym && raw.sym !== c.cfg.sym) return { other: raw.sym };
    try { a = P.odm.atr(c.bars, +(raw.stop && raw.stop.len) || 14); p = P.odm.plan(P.odmInputs(raw, a)); } catch (e) { return null; }
    return p && !p.err && p.avg > 0 && p.stop > 0 && p.exits && p.exits.length ? p : null;
  }
  function enterPlan() {
    var V = K.V(), my = ++gen, c = V.cell, sym = c.cfg.sym, ok = function () { return my === gen && K.V() === V && V.mode === 'plan'; }; clean();
    K.loading(true, T('m3t_loadP'), null); if (P.odmxLoad && !P.odm) try { P.odmxLoad(); } catch (e) { }
    var p = readPlan(c); if (!p || p.other) { K.loading(false); K.msg(p && p.other ? T('m3t_other', { s: p.other }) : T('m3t_noplan')); return; }
    var pair = V.M && V.M.pair, walls = pair && /^(BTC|ETH|SOL)USDT$/.test(pair) ? fetch('https://walls.77-216-236-152.sslip.io/walls?s=' + pair).then(function (r) { return r.json(); }).then(function (j) { return (j.stand || []).filter(function (w) { return w && w.p > 0 && w.u > 0; }); }).catch(function () { return null; }) : Promise.resolve(null);
    var lev = K.load('m3m').then(function (y) { return y ? P.m3m.shared(sym) : null; }).catch(function () { return null; });
    Promise.all([walls, lev]).then(function (r) { if (!ok()) return; K.loading(false); L = { p: p, walls: r[0], lev: r[1], sym: sym }; meetAll(); show(buildPlan); });
  }
  /* what stands between the entry and each target, nearest first; a wall counts where it stands against the trade */
  function meetAll() {
    var p = L.p, up = p.long ? 1 : -1, a = p.avg, far = p.exits.reduce(function (m, x) { return up * (x.p - m) > 0 ? x.p : m; }, a), it = [];
    (L.walls || []).forEach(function (w) { if (w.s === (p.long ? 'a' : 'b') && up * (w.p - a) > 0 && up * (far - w.p) >= 0) it.push({ k: 'w', p: w.p, u: w.u, t: w.t }); });
    (L.lev || []).forEach(function (m) { if (up * (m.p - a) > 0 && up * (far - m.p) >= 0) it.push({ k: 'l', p: m.p, n: m.n, m: m }); });
    it.sort(function (x, y) { return up * (x.p - y.p); }); L.it = it; L.up = up; L.far = far;
    var from = a; L.tp = p.exits.slice().sort(function (x, y) { return up * (x.p - y.p); }).map(function (x) { var i = it.filter(function (q) { return up * (q.p - from) > 0 && up * (x.p - q.p) >= 0; }); from = x.p; return { x: x, it: i }; });
  }
  function buildPlan() {
    var V = K.V(), THREE = K.THREE(), pal = V.pal, root = V.root, WX = K.WX, HY = K.HY * (K.M ? 0.95 : 1.3), p = L.p, c = V.cell, nb = K.M ? 40 : 80, bars = c.bars.slice(-nb), cs = c.tfSec(), xn = -WX / 2 + WX * 0.52, xe = WX / 2, Dm = 24, zb = -5;
    var lo = Math.min(p.stop, L.far, p.deep || p.avg), hi = Math.max(p.stop, L.far, p.deep || p.avg); bars.slice(-Math.round(nb * 0.6)).forEach(function (b) { lo = Math.min(lo, b.l); hi = Math.max(hi, b.h); }); var pad = (hi - lo) * 0.07; lo -= pad; hi += pad;
    for (var j0 = bars.length - 1; j0 > 0 && bars[j0 - 1].l >= lo && bars[j0 - 1].h <= hi; j0--); bars = bars.slice(Math.min(j0, bars.length - 12)); nb = bars.length;      /* the way here, as far back as it fits the plan's own prices */
    var Y = function (v) { return ((K.clamp(v, lo, hi) - lo) / (hi - lo) - 0.5) * HY; }, X = function (i) { return -WX / 2 + (i + 0.5) / nb * (xn + WX / 2); }, fl = -HY / 2 - 1, cU = K.col(pal.up), cD = K.col(pal.dn), acc = K.col(pal.acc);
    V.X = function () { return 0; }; V.Y = Y; V.ext = { x0: -WX / 2, x1: xe + (K.M ? WX * 0.32 : 6), y0: -HY / 2, y1: HY / 2, z0: zb, z1: Dm * 0.6, floor: fl, ah: 0, lo: lo, hi: hi };
    var pos = []; K.niceTicks(lo, hi, K.M ? 5 : 8).forEach(function (v) { pos.push(-WX / 2, Y(v), zb, xe, Y(v), zb); K.label(-WX / 2 - 0.8, Y(v), zb, ltr(K.fp(v).replace(/\.0+$/, '')), 'm3d-px', 12); });
    pos.push(xn, fl, Dm * 0.6, xn, fl, zb, xn, fl, zb, xn, HY / 2, zb); root.add(K.lines(pos, null, { color: pal.grid, opacity: pal.gridA * 1.5 }));
    var body = K.boxes(nb, K.lam()), wick = K.boxes(nb, K.basic()), cw = (xn + WX / 2) / nb; bars.forEach(function (b, i) { if (b.h < lo || b.l > hi) return; var u = b.c >= b.o, k = u ? cU : cD; put(body, X(i), (Y(b.o) + Y(b.c)) / 2, 0, cw * 0.68, Math.max(0.1, Math.abs(Y(b.o) - Y(b.c))), 1.2, k); put(wick, X(i), (Y(b.h) + Y(b.l)) / 2, 0, 0.16, Math.max(0.05, Y(b.h) - Y(b.l)), 0.16, k); }); K.onTop([wick, body]); root.add(K.done(body)); root.add(K.done(wick));
    /* the body of the plan: as deep as the share of the position that is still open there */
    function vol(a, b, share, color, op) { var y = (Y(a) + Y(b)) / 2, h = Math.max(0.15, Math.abs(Y(a) - Y(b))), dz = Math.max(1, Dm * share), g = new THREE.BoxGeometry(xe - xn, h, dz), m = new THREE.Mesh(g, K.basic({ color: color, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide })); m.position.set((xn + xe) / 2, y, 0); root.add(m); var e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: 0.75 })); e.position.copy(m.position); root.add(e); return dz; }
    vol(p.avg, p.stop, 1, pal.dn, 0.2); var from = p.avg, left = 1; L.tp.forEach(function (q) { q.dz = vol(from, q.x.p, Math.max(0.04, left), pal.up, 0.1 + 0.12 * left); q.share = left; from = q.x.p; left -= (q.x.q || 0) / 100; });
    var zf = Dm / 2 + 0.3, tag = function (v, h, cls, pr, z) { K.label(xe + 0.8, Y(v), z == null ? zf : z, h, 'm3d-dy ' + (cls || ''), pr); };
    L.tp.forEach(function (q, i) { tag(q.x.p, '<b class="up">' + K.esc(T('m3t_tp', { n: i + 1 })) + ' ' + ltr(K.fp(q.x.p)) + '</b> <small>' + ltr(pc((q.x.p / p.avg - 1) * 100 * L.up)) + ' · ' + K.esc(T('m3t_cl')) + ' ' + ltr(Math.round(q.x.q) + '%') + '</small>', '', 20 - i); });
    tag(p.stop, '<b class="dn">' + K.esc(T('m3t_sl')) + ' ' + ltr(K.fp(p.stop)) + '</b> <small>' + ltr(pc((p.stop / p.avg - 1) * 100 * L.up)) + '</small>', '', 21); tag(p.avg, '<b class="ac">' + K.esc(T('m3t_avg')) + ' ' + ltr(K.fp(p.avg)) + '</b>', '', 19);
    var pl = K.boxes(p.fills.length + 2 + L.tp.length, K.basic()); p.fills.forEach(function (f) { put(pl, xn, Y(f.p), 0, 1.1, 0.32, Dm * K.clamp(f.q / 100, 0.05, 1), acc, { k: 'x', f: f, html: function () { return '<div class="m3d-th">' + K.esc(T('m3x_in')) + ' ' + this.f.n + '</div>' + K.row(K.fp(this.f.p), ltr(Math.round(this.f.q) + '%')); } }); }); put(pl, (xn + xe) / 2, Y(p.avg), Dm / 2, xe - xn, 0.26, 0.26, acc); [[p.stop, cD]].concat(L.tp.map(function (q) { return [q.x.p, cU]; })).forEach(function (q) { put(pl, (xn + xe) / 2, Y(q[0]), Dm / 2, xe - xn, 0.2, 0.2, q[1]); }); root.add(K.done(pl)); V.pick.push(pl);
    /* what it would run into: walls as solid slabs, shared levels as beams */
    var um = Math.max.apply(null, L.it.filter(function (q) { return q.k === 'w'; }).map(function (q) { return q.u; }).concat([1])), ob = K.boxes(L.it.length, K.lam({ transparent: true, opacity: 0.82 })); L.it.forEach(function (q) { var inf = { k: 'x', q: q, html: itHtml }, y = Y(q.p); if (q.k === 'w') put(ob, (xn + xe) / 2, y, 0, (xe - xn) * 0.94, 0.55, Math.max(4, (Dm - 1) * Math.sqrt(q.u / um)), K.mix(K.col(L.up > 0 ? pal.dn : pal.up), K.col(pal.bg), 0.18), inf); else put(ob, (xn + xe) / 2, y, Dm / 2 + 1.2, xe - xn, 0.26 + 0.12 * q.n, 0.4, K.mix(acc, K.col(pal.bg), 0.15), inf); });
    root.add(K.done(ob)); V.pick.push(ob); L.it.filter(function (q) { return q.k === 'w'; }).sort(function (a, b) { return b.u - a.u; }).slice(0, K.M ? 2 : 4).forEach(function (q, i) { K.label(xn - 0.8, Y(q.p), Dm / 2, K.esc(T('m3t_wall')) + ' <b>' + K.ltr(K.usd(q.u)) + '</b>', 'm3d-lad', 9 - i); });
    var last = bars[bars.length - 1].c, D = []; for (var i = 0; i < 40; i++) D.push(-WX / 2 + i * WX / 40, Y(last), 0.8, -WX / 2 + (i + 0.5) * WX / 40, Y(last), 0.8); root.add(K.lines(D, null, { color: pal.text, opacity: 0.5 })); K.label(xn, Y(last), 1, ltr(K.fp(last)), 'm3d-tag', 30);
    floorOf(fl, zb);
  }
  function itHtml() { var q = this.q; return q.k === 'w' ? '<div class="m3d-th">' + K.esc(T('m3t_wall')) + '</div>' + K.row(K.fp(q.p), K.ltr(K.usd(q.u))) + '<div class="m3d-tn">' + K.esc(T('m3t_wNote')) + '</div>' : '<div class="m3d-th">' + K.esc(T('m3t_lev', { n: q.n })) + '</div>' + K.row(T('m3f_dist'), ltr(pc((q.p / L.p.avg - 1) * 100 * L.up, 2))) + K.row(T('m3x_in'), ltr(K.fp(q.p))); }

  /* ================================================================ what m3d.js asks of a view */
  function clean() { var V = K.V(); clearTimeout(timer); S = L = null; K.clearRoot(); V.ext = null; V.dirty = true; if (V.padR) V.padR = 0; V.cam.clearViewOffset(); V.cam.updateProjectionMatrix(); card(); }
  function show(f) { var V = K.V(); f(); card(); K.goCam(V.cam_ || 'turned'); K.paintUi(); }
  function card() {
    var V = K.V(), q = V.ui.tcard, s = '', r; if (!S && !L) { if (q) q.hidden = true; return; } if (!q) { q = V.ui.tcard = K.h('<div class="m3d-card m3d-mcard"></div>'); V.el.appendChild(q); } q.hidden = false;
    if (S) {
      r = S.W.length; s = '<div class="m3d-th">' + K.esc(T('m3t_title', { n: S.all.length })) + '</div><div class="m3d-ud"><b class="up">▲ ' + r + '</b><i><s style="width:' + r / S.all.length * 100 + '%"></s></i><b class="dn">▼ ' + S.L.length + '</b></div>';
      if (r >= 5) s += K.row(T('m3t_r50'), ltr(pc(S.w50))) + K.row(T('m3t_r90'), ltr(pc(S.w90))); if (S.L.length >= 5) s += K.row(T('m3t_rl'), ltr(pc(S.l50))); s += '<div class="m3d-tn">' + K.esc(T('m3t_note')) + (S.left ? ' ' + K.esc(T('m3t_left', { n: S.left })) : '') + '</div>';
    } else {
      s = '<div class="m3d-th">' + K.esc(T(L.p.long ? 'm3x_long' : 'm3x_short')) + ' · ODM</div>'; L.tp.forEach(function (q, i) { var w = q.it.filter(function (x) { return x.k === 'w'; }), l = q.it.length - w.length, su = w.reduce(function (a, x) { return a + x.u; }, 0); s += K.row(T('m3t_to', { n: i + 1 }), q.it.length ? (w.length ? '<span class="m3d-nw">' + K.esc(T('m3t_nw', { n: w.length })) + ' · ' + K.ltr(K.usd(su)) + '</span>' : '') + (w.length && l ? '<br>' : '') + (l ? K.esc(T('m3t_nl', { n: l })) : '') : K.esc(T('m3t_free'))); });
      s += K.row(T('m3t_best'), ltr((L.p.best > 0 ? '+' : '') + (L.p.best / L.p.risk).toFixed(2) + 'R')) + '<div class="m3d-tn">' + K.esc(T(L.walls ? 'm3t_pnote' : 'm3t_pnoteN')) + '</div>';
    }
    q.innerHTML = s;
  }
  function preset(name) {
    var V = K.V(), E = V.ext, THREE = K.THREE(), v = function (x, y, z) { return new THREE.Vector3(x, y, z); }, cx = (E.x0 + E.x1) / 2, zc = (E.z0 + E.z1) / 2, W = E.x1 - E.x0;
    switch (name) {
      case 'front': return [v(cx, 0, E.z1 + W * 1.05), v(cx, 0, zc)];
      case 'tape': return [v(E.x1 + W * 0.42, 14, E.z1 + 20), v(E.x0 + W * 0.35, -4, zc)];
      case 'profile': return [v(E.x1 + W * 1.05, 6, zc + 0.01), v(cx, 0, zc)];
      case 'above': return V.mode === 'plan' ? [v(cx, W * 0.72, zc + W * 0.75), v(cx, 0, zc)] : [v(cx, W, zc + W * 0.12), v(cx, 0, zc)];      /* straight from above a plan would lose its prices */
      default: return V.mode === 'plan' ? [v(cx - W * 0.42, W * 0.26, E.z1 + W * 0.8), v(cx, 0, zc)] : [v(cx + W * 0.42, W * 0.34, E.z1 + W * 0.8), v(cx, -2, zc)];
    }
  }
  P.m3t = {
    init: function (k) { K = k; }, enter: function (n) { if (n === 'fan') enterFan(); else enterPlan(); }, leave: function () { gen++; clearTimeout(timer); S = L = null; var V = K.V(); if (V && V.ui.tcard) V.ui.tcard.hidden = true; },
    sub: function () { return '<span class="m3d-wt n">' + K.esc(T(K.V().mode === 'fan' ? 'm3t_howF' : 'm3t_howP')) + '</span>'; }, click: function () { }, preset: preset, card: card,
    legend: function (it, sw) { var p = K.V().pal, tx = function (k) { it.push('<span class="m3d-li m3d-lt">' + K.esc(T(k)) + '</span>'); }; if (S) { it.push(sw(p.up, T('m3t_lW')), sw(p.dn, T('m3t_lL'))); tx('m3t_lBand'); } if (L) { it.push(sw(p.up, T('m3t_lR')), sw(p.dn, T('m3t_lS')), sw(p.acc, T('m3t_lLev'))); tx('m3t_lD'); } },
    rects: function () { var V = K.V(), q = V.ui.tcard; if (!q || q.hidden) return []; var o = V.el.getBoundingClientRect(), b = q.getBoundingClientRect(); return [[b.left - o.left, b.top - o.top, b.right - o.left, b.bottom - o.top]]; },
    /* for the tests */
    calc: { shape: shape }, state: function () { return { fan: S && { n: S.all.length, w: S.W.length, l: S.L.length, w50: S.w50, w90: S.w90, l50: S.l50, left: S.left, off: S.off, open: S.open, N: S.n }, plan: L && { avg: L.p.avg, stop: L.p.stop, tp: L.tp.map(function (q) { return [q.x.p, q.it.map(function (x) { return [x.k, x.p]; })]; }), walls: L.walls && L.walls.length, lev: L.lev && L.lev.length } }; }
  };
})();
