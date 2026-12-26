/* Three more ways to read the market in the 3D view of /market/. Author: Omid Dabbaghchi Mokri
     level   the file of one price: a sheet is laid through the chart at a price, and every time the market came to it is counted: how much was bought and sold there, and
             whether the price turned back or went through. The sheet can be put at any price with a click, or moved to the next busy one.
     flow    a layer behind the candles: everything bought minus everything sold, added up. Where the price made a higher high while this did not (or a lower low), the two
             are joined with a line. Money coming in explains a move while it happens; it does not foretell the next one.
     hours   the hours of the day beside the days: each row a day, today in front, each column an hour; stronger where the price moved more. Today and the usual hour stand up in front.
   Candles and taker volumes of the exchange, read in the reader's own browser. Counted, never forecast. */
(function () {
  'use strict';
  var P = window.PRO; if (!P || P.m3p) return;
  var K = null, L = null, H = null, gen = 0, LS = 'ek_m3p', DAYS = K0() ? [14, 21, 35] : [14, 35, 60];
  function K0() { return !!(window.matchMedia && matchMedia('(max-width: 760px)').matches); }
  function opt() { var o = P.store ? P.store.get(LS, null) : null; o = o && typeof o === 'object' ? o : {}; return { see: ['back', 'thru'].indexOf(o.see) >= 0 ? o.see : 'all', days: DAYS.indexOf(o.days) >= 0 ? o.days : DAYS[1] }; }
  function keep(k, v) { var o = opt(); o[k] = v; if (P.store) P.store.set(LS, o); return o; }
  function T(k, a) { return K.T(k, a); }
  function ltr(s) { return K.ltr(K.esc(s)); }
  function pc(v, d) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d == null ? 1 : d) + '%'; }
  function put(m, x, y, z, sx, sy, sz, c, inf) { K.put(m, x, y, z, sx, sy, sz, c, 0, inf); }
  function med(a) { a = a.slice().sort(function (x, y) { return x - y; }); var n = a.length; return n ? n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2 : NaN; }
  function coin() { var V = K.V(), s = V.cell.cfg.sym, I = P.inst ? P.inst(s) : null; return I && I.base ? I.base : s; }
  function pairOf() { var V = K.V(), s = V.cell.cfg.sym, I = P.inst ? P.inst(s) : null; return V.M && V.M.pair || (I && (I.kind === 'usdt' || I.kind === 'xq') && P.bsym ? P.bsym(s) : null); }
  function day(t) { return P.m3t && P.m3t.day ? P.m3t.day(t) : K.fday(t); }

  /* ================================================================ one price: the counting (no drawing here; tested on its own) */
  /* the usual size of a candle, for "near" and "away" */
  function atr(b, n) { var s = 0, k = 0; for (var i = Math.max(1, b.length - n); i < b.length; i++) { s += Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c)); k++; } return k ? s / k : 0; }
  /* a visit begins when a candle touches the band round the price and ends when the price has gone a whole usual candle away from it. The side it leaves by says whether it
     turned back or went through; a visit that has not ended is only that. Both ends are equally far from where the visit began, so a market that moved by pure chance would turn back about half of the time: the card says so */
  function visits(b, p, w, away) {
    var out = [], v = null, side = 0, i; for (i = 0; i < b.length; i++) {
      var q = b[i], hit = q.h >= p - w && q.l <= p + w;
      if (!v) { if (hit && side) { v = { a: i, z: i, from: side, buy: 0, sell: 0, top: q.h, low: q.l }; } else if (!hit) side = q.c > p ? 1 : -1; if (!side && !hit) side = q.c > p ? 1 : -1; if (!v) continue; }
      if (hit) { v.z = i; var ov = Math.max(0, Math.min(q.h, p + w) - Math.max(q.l, p - w)) / Math.max(q.h - q.l, w * 0.02); v.buy += (q.tb || 0) * Math.min(1, ov); v.sell += Math.max(0, q.v - (q.tb || 0)) * Math.min(1, ov); }
      var f = away + 2 * w; if (q.c > p + (v.from > 0 ? f : away) || q.c < p - (v.from < 0 ? f : away)) { v.e = i; v.out = q.c > p ? 1 : -1; v.back = v.out === v.from; out.push(v); side = v.out; v = null; }
    }
    if (v) out.push(v); return out;
  }
  /* the prices the market came to most often, in steps of half a usual candle */
  function busy(b, w, away) {
    var lo = Infinity, hi = -Infinity; b.forEach(function (q) { lo = Math.min(lo, q.l); hi = Math.max(hi, q.h); }); var st = away * 0.5, n = Math.min(400, Math.ceil((hi - lo) / st)), A = [];
    for (var i = 0; i <= n; i++) { var p = lo + i * st, v = visits(b, p, w, away), k = v.filter(function (x) { return x.back; }).length; A.push({ p: p, n: v.length, k: k }); }
    return A.filter(function (x, i) { return x.k >= 3 && (!A[i - 1] || x.k >= A[i - 1].k) && (!A[i + 1] || x.k > A[i + 1].k); });
  }

  /* ================================================================ one price: the picture */
  var SPAN = 1300;
  function enterLevel() {
    var V = K.V(), my = ++gen, c = V.cell, cs = c.tfSec(), pair = pairOf(), now = Math.floor(Date.now() / 1000); clean(); if (!pair) { K.msg(T('m3v_only')); return; }
    K.loading(true, T('m3p_load'), 0);
    Promise.resolve(V.M && V.M.src || K.pickSrc()).then(function (src) { return K.klines(pair, c.cfg.tf, now - SPAN * cs, now, function (i, n) { if (my === gen) K.loading(true, T('m3p_load'), i / n); }, src || 's', true); }).then(function (b) {
      if (my !== gen || K.V() !== V || V.mode !== 'level') return; K.loading(false); if (!b || b.length < 120) { K.msg(T('m3p_few')); return; }
      var a = atr(b, 200), last = b[b.length - 1].c; L = { b: b, cs: cs, a: a, w: a * 0.25, last: last }; L.busy = busy(b, L.w, a);
      var d = L.busy.slice().sort(function (x, y) { return y.k / (1 + Math.abs(y.p / last - 1) * 40) - x.k / (1 + Math.abs(x.p / last - 1) * 40); })[0]; L.p = d ? d.p : last; show(buildLevel);
    }).catch(function (e) { if (my === gen && K.V() === V && V.mode === 'level') { K.loading(false); K.msg(T('m3_fail', { e: String(e && e.message || e) }), function () { K.msg(''); enterLevel(); }); } });
  }
  function buildLevel() {
    K.clearRoot(); var V = K.V(), THREE = K.THREE(), pal = V.pal, root = V.root, WX = K.WX, HY = K.HY * (K.M ? 0.7 : 1.15), b = L.b, nb = K.M ? 90 : 170, g = Math.ceil(b.length / nb), DZ = 26, zb = -5;
    var lo = Infinity, hi = -Infinity; b.forEach(function (q) { lo = Math.min(lo, q.l); hi = Math.max(hi, q.h); }); var pad = (hi - lo) * 0.05; lo -= pad; hi += pad; L.p = K.clamp(L.p, lo, hi);
    var n = b.length, X = function (i) { return (i + 0.5) / n * WX - WX / 2; }, Y = function (v) { return ((K.clamp(v, lo, hi) - lo) / (hi - lo) - 0.5) * HY; }, fl = -HY / 2 - 1, cU = K.col(pal.up), cD = K.col(pal.dn), bg = K.col(pal.bg), acc = K.col(pal.acc);
    V.X = function () { return 0; }; V.Y = Y; V.ext = { x0: -WX / 2, x1: WX / 2 + (K.M ? WX * 0.2 : 7), y0: -HY / 2, y1: HY / 2, z0: zb, z1: DZ * 0.8, floor: fl, ah: 0, lo: lo, hi: hi };
    var pos = []; K.niceTicks(lo, hi, K.M ? 5 : 8).forEach(function (v) { pos.push(-WX / 2, Y(v), zb, WX / 2, Y(v), zb); if (Math.abs(Y(v) - Y(L.p)) > 2.2) K.label(-WX / 2 - 0.8, Y(v), 0, ltr(K.fp(v).replace(/\.0+$/, '')), 'm3d-px', 5); });
    var seen = '', m = K.M ? 3 : 6; for (var k = 0; k < m; k++) { var i0 = Math.round((k + 0.5) / m * n), s = day(b[i0].t); if (s !== seen) { K.label(X(i0), fl, 2, K.esc(s), 'm3d-day', 4); pos.push(X(i0), fl, 2, X(i0), fl, zb); } seen = s; } root.add(K.lines(pos, null, { color: pal.grid, opacity: pal.gridA * 1.4 }));
    /* the candles, a few of them drawn as one */
    var N = Math.ceil(n / g), body = K.boxes(N, K.lam()), wick = K.boxes(N, K.basic()), cw = WX / N; for (var j = 0; j < N; j++) { var q = b.slice(j * g, j * g + g), o = q[0].o, c = q[q.length - 1].c, h = -Infinity, l = Infinity; q.forEach(function (x) { h = Math.max(h, x.h); l = Math.min(l, x.l); }); var u = c >= o ? cU : cD, x = -WX / 2 + (j + 0.5) * cw; put(body, x, (Y(o) + Y(c)) / 2, 0, cw * 0.66, Math.max(0.1, Math.abs(Y(o) - Y(c))), Math.min(1, cw), u); put(wick, x, (Y(h) + Y(l)) / 2, 0, Math.max(0.1, cw * 0.1), Math.max(0.05, Y(h) - Y(l)), 0.1, u); }
    K.onTop([wick, body]); root.add(K.done(body)); root.add(K.done(wick));
    /* the sheet at this price, as thick as "near" */
    var y = Y(L.p), hh = Math.max(0.18, Y(L.p + L.w) - Y(L.p - L.w)), sh = new THREE.Mesh(new THREE.BoxGeometry(WX, hh, DZ * 0.8 - zb), K.basic({ color: pal.acc, transparent: true, opacity: pal.light ? 0.13 : 0.1, depthWrite: false })); sh.position.set(0, y, (DZ * 0.8 + zb) / 2); root.add(sh);
    var z1 = DZ * 0.8, ed = [-WX / 2, y, z1, WX / 2, y, z1, -WX / 2, y, zb, WX / 2, y, zb, -WX / 2, y, zb, -WX / 2, y, z1, WX / 2, y, zb, WX / 2, y, z1]; root.add(K.lines(ed, null, { color: pal.acc, opacity: 0.8 }));
    K.label(-WX / 2 - 0.8, y, 0, '<b class="ac">' + ltr(K.fp(L.p)) + '</b>', 'm3d-px', 30);
    /* every visit: what was bought and sold there towards the reader, and how it left */
    var vs = L.v = visits(b, L.p, L.w, L.a), mx = 1e-9; vs.forEach(function (v) { mx = Math.max(mx, v.buy + v.sell); });
    var box = K.boxes(vs.length * 2 + 1, K.lam({ transparent: true, opacity: 0.92 })), arr = K.boxes(vs.length + 1, K.basic()), cb = K.col(pal.buy), csl = K.col(pal.sell), line = [], lc = [];
    var see = opt().see; vs.forEach(function (v, i) { if (see !== 'all' && (v.e == null || v.back !== (see === 'back'))) return;
      var x0 = X(v.a - 0.5), x1 = X(v.z + 0.5), w = Math.max(x1 - x0, K.M ? 1.1 : 0.8), x = (x0 + x1) / 2, D = Math.sqrt((v.buy + v.sell) / mx) * DZ * 0.62, db = D * v.buy / Math.max(1e-9, v.buy + v.sell), inf = { k: 'x', v: v, html: visitHtml };
      put(box, x, y, 1.4 + db / 2, w, 1.1, Math.max(0.1, db), cb, inf); put(box, x, y, 1.4 + db + (D - db) / 2, w, 1.1, Math.max(0.1, D - db), csl, inf);
      if (v.e == null) return; var c = v.back ? K.col(pal.text) : acc, up = v.out > 0 ? 1 : -1, far = 0, e = Math.min(n - 1, v.e + 12); for (var r = v.e; r <= e; r++) far = Math.max(far, up > 0 ? b[r].h - L.p : L.p - b[r].l); v.far = far / L.p * 100;
      var yy = Y(L.p + up * far), c2 = up > 0 ? cU : cD; put(arr, x, (y + yy) / 2, 1.4 + D + 0.8, K.M ? 0.5 : 0.34, Math.max(0.6, Math.abs(yy - y)), 0.34, v.back ? c2 : K.mix(c2, bg, 0.5), inf);
    });
    root.add(K.done(box)); root.add(K.done(arr)); V.pick.push(box, arr);
    if (L.last > lo && L.last < hi) K.label(WX / 2 + 0.8, Y(L.last), 0, ltr(K.fp(L.last)), 'm3d-tag', 28);
    /* the two words that need saying, once each */
    var d = [vs.filter(function (v) { return v.back; }).pop(), vs.filter(function (v) { return v.e != null && !v.back; }).pop()]; d.forEach(function (v, i) { if (v && (see === 'all' || see === (i ? 'thru' : 'back'))) K.label((X(v.a) + X(v.z)) / 2, Y(L.p + (v.out > 0 ? 1 : -1) * v.far * L.p / 100), 1.4 + Math.sqrt((v.buy + v.sell) / mx) * DZ * 0.62 + 0.8, K.esc(T(i ? 'm3p_nThru' : 'm3p_nBack')), 'm3d-call m3d-nm', 9 - i, null, { side: v.out > 0 ? 't' : 'b' }); });
    K.legend(); V.dirty = true;
  }
  function visitHtml() { var v = this.v, b = L.b, s = '<div class="m3d-th">' + K.esc(K.ffull(b[v.a].t)) + '</div>' + K.row(T('m3l_bought'), ltr(K.usd(v.buy * L.p)), 'b') + K.row(T('m3l_sold'), ltr(K.usd(v.sell * L.p)), 's'); return s + '<div class="m3d-tn">' + K.esc(v.e == null ? T('m3p_nowThere') : T(v.back ? 'm3p_turned' : 'm3p_through')) + (v.far ? ' ' + ltr(pc(v.out * v.far)) : '') + '</div>'; }

  /* ================================================================ the hours of the day */
  function enterHours() {
    var V = K.V(), my = ++gen, pair = pairOf(), now = Math.floor(Date.now() / 1000), nd = opt().days; clean(); if (!pair) { K.msg(T('m3v_only')); return; } K.loading(true, T('m3p_load'), 0);
    Promise.resolve(V.M && V.M.src || K.pickSrc()).then(function (src) { return K.klines(pair, '1h', now - (nd + 1) * 86400, now, null, src || 's', true); }).then(function (b) {
      if (my !== gen || K.V() !== V || V.mode !== 'hours') return; K.loading(false); var z = P.app && P.app.st().tz, tz = z && z !== 'local' ? z : undefined, f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }), D = {}, ks = [];
      b.forEach(function (q) { var p = {}; f.formatToParts(new Date(q.t * 1000)).forEach(function (x) { p[x.type] = x.value; }); var k = p.year + '-' + p.month + '-' + p.day; if (!D[k]) { D[k] = { t: q.t, h: [] }; ks.push(k); } D[k].h[+p.hour] = { q: q, r: (q.h - q.l) / q.o * 100, c: (q.c / q.o - 1) * 100 }; });
      var R = ks.slice(-nd - 1).reverse().map(function (k) { return D[k]; }); if (R.length < 8) { K.msg(T('m3p_few')); return; } if (R[R.length - 1].h.filter(Boolean).length < 24) R.pop();
      var M = []; for (var h = 0; h < 24; h++) M.push(med(R.slice(1).map(function (d) { return d.h[h] && d.h[h].r; }).filter(function (x) { return x != null; }))); H = { R: R, M: M, tz: tz }; show(buildHours);
    }).catch(function (e) { if (my === gen && K.V() === V && V.mode === 'hours') { K.loading(false); K.msg(T('m3_fail', { e: String(e && e.message || e) }), function () { K.msg(''); enterHours(); }); } });
  }
  function hh(h) { return (h < 10 ? '0' : '') + h + ':00'; }
  function buildHours() {
    K.clearRoot(); var V = K.V(), THREE = K.THREE(), pal = V.pal, root = V.root, WX = K.WX * (K.M ? 1 : 0.86), HY = K.HY * 0.55, R = H.R, n = R.length, cw = WX / 24, dz = K.clamp(74 / n, 1.4, 3), gap = 5, zb = -n * dz - gap;
    var all = []; R.forEach(function (d) { d.h.forEach(function (x) { if (x) all.push(x.r); }); }); all.sort(function (a, b) { return a - b; }); var top = all[Math.floor(all.length * 0.985)] || 1, S = function (r) { return Math.min(r, top) / top * HY; }, fl = -HY / 2, X = function (h) { return (h + 0.5) * cw - WX / 2; };
    V.X = function () { return 0; }; V.Y = function (v) { return fl + S(v); }; V.ext = { x0: -WX / 2, x1: WX / 2 + 5, y0: fl, y1: HY / 2, z0: zb, z1: 7, floor: fl, ah: 0, lo: 0, hi: top };
    var pos = []; K.niceTicks(0, top, 4).forEach(function (v) { pos.push(-WX / 2, fl + S(v), zb, WX / 2, fl + S(v), zb, -WX / 2, fl + S(v), zb, -WX / 2, fl + S(v), 5); K.label(-WX / 2 - 0.8, fl + S(v), 5, ltr(v.toFixed(v < 1 && v ? 1 : 0) + '%'), 'm3d-px', 8); }); root.add(K.lines(pos, null, { color: pal.grid, opacity: pal.gridA * 1.3 }));
    for (var h = 0; h < 24; h += K.M ? 6 : 3) K.label(X(h), fl, 7.4, ltr(hh(h)), 'm3d-day', 6);
    var bg = K.col(pal.bg), cU = K.col(pal.up), cD = K.col(pal.dn), m = K.boxes(n * 24, K.lam()), best = 0, low = 0; for (h = 1; h < 24; h++) { if (H.M[h] > H.M[best]) best = h; if (H.M[h] < H.M[low]) low = h; } H.best = best; H.low = low;
    /* the past days lie flat, one tile an hour, stronger where the hour moved more: nothing stands in front of anything. Only today stands up */
    R.forEach(function (d, i) { var z = i ? -i * dz - gap : 0; for (var h = 0; h < 24; h++) { var x = d.h[h]; if (!x) continue; var c = x.c >= 0 ? cU : cD, q = Math.min(1, x.r / top), y = i ? 0.25 + q * q * HY * 0.1 : Math.max(0.12, S(x.r)); put(m, X(h), fl + y / 2, z, cw * (i ? 0.92 : 0.7), y, i ? dz * 0.92 : 1.6, i ? K.mix(bg, c, 0.08 + 0.92 * Math.pow(q, 1.15)) : c, { k: 'x', d: d, h: h, html: hourHtml }); } }); root.add(K.done(m)); V.pick.push(m);
    /* the usual hour, in front: half of the days moved more than this, half less */
    var ln = K.boxes(48, K.basic()), acc = K.col(pal.acc), st = []; for (h = 0; h < 24; h++) { var yy = fl + S(H.M[h]); put(ln, X(h), yy, 5, cw, 0.42, 0.42, acc, { k: 'x', m: h, html: hourHtml }); if (h) { var y0 = fl + S(H.M[h - 1]); put(ln, X(h) - cw / 2, (y0 + yy) / 2, 5, 0.34, Math.abs(yy - y0) + 0.42, 0.42, acc); } } root.add(K.done(ln)); V.pick.push(ln);
    K.label(X(best), fl + S(H.M[best]), 5, '<b class="ac">' + ltr(hh(best)) + '</b> ' + K.esc(T('m3p_hBest')), 'm3d-call m3d-nm', 12, null, { side: 't' });
    K.label(WX / 2 + 0.8, fl, 0, '<b>' + K.esc(T('m3p_today')) + '</b>', 'm3d-dy', 9); K.label(WX / 2 + 0.8, fl, 5, '<b class="ac">' + K.esc(T('m3p_usual')) + '</b>', 'm3d-dy', 10); [Math.round(n / 2), n - 1].forEach(function (i) { K.label(WX / 2 + 0.8, fl, -i * dz - gap, K.esc(day(R[i].t + 43200)), 'm3d-dy m3d-age', 5); });
    K.legend(); V.dirty = true;
  }
  function hourHtml() { if (this.m != null) return '<div class="m3d-th">' + ltr(hh(this.m)) + '</div>' + K.row(T('m3p_usual'), ltr(H.M[this.m].toFixed(2) + '%')); var x = this.d.h[this.h]; return '<div class="m3d-th">' + K.esc(K.ffull(x.q.t)) + '</div>' + K.row(T('m3p_moved'), ltr(x.r.toFixed(2) + '%')) + K.row(T('m3p_closed'), ltr(pc(x.c, 2)), x.c > 0 ? 'g' : 'r') + K.row(T('m3p_usual'), ltr(H.M[this.h].toFixed(2) + '%')); }

  /* ================================================================ what is bought minus what is sold, behind the candles */
  function swings(c, k) { var U = [], D = []; for (var i = k; i < c.length - k; i++) { var hi = true, lo = true; for (var j = i - k; j <= i + k; j++) { if (c[j].h > c[i].h) hi = false; if (c[j].l < c[i].l) lo = false; } if (hi) U.push(i); if (lo) D.push(i); } return { U: U, D: D }; }
  function flow() {
    var V = K.V(), M = V.M, c = V.cols, THREE = K.THREE(), pal = V.pal, E = V.ext; if (!M || !M.fp || !c || c.length < 12) return; var sum = 0, F = c.map(function (q) { return sum += q.buy - q.sell; }), lo = Math.min(0, Math.min.apply(null, F)), hi = Math.max(0, Math.max.apply(null, F)), w = V.colSec;
    /* a room of its own over the chart, on the same days: it never stands behind or in front of the price */
    var LY = K.ly('flow'), H0 = K.HY * 0.3 * LY.sz, y0 = E.y1 + 3.4, Y = function (v) { return y0 + (v - lo) / Math.max(1e-9, hi - lo) * H0; }, X = function (i) { return V.X(c[i].t + w / 2); }, a = [], col = [], cb = K.col(LY.a || pal.buy), cs = K.col(LY.b || pal.sell), acc = K.col(pal.acc), ln = K.boxes(c.length, K.basic(LY.op < 1 ? { transparent: true, opacity: LY.op } : {})), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), ax = new THREE.Vector3(0, 0, 1), p = new THREE.Vector3(), s = new THREE.Vector3(), zr = Y(0), al = (pal.light ? 0.22 : 0.3) * LY.op;
    function bar(m, ax0, ay0, ax1, ay1, th, k, z) { var dx = ax1 - ax0, dy = ay1 - ay0, len = Math.sqrt(dx * dx + dy * dy); Q.setFromAxisAngle(ax, Math.atan2(dy, dx)); p.set((ax0 + ax1) / 2, (ay0 + ay1) / 2, z || 0); s.set(len + th * 0.3, th, th); M4.compose(p, Q, s); var i = m.count; m.setMatrixAt(i, M4); m.setColorAt(i, k); m.count = i + 1; }
    for (var i = 1; i < c.length; i++) { var x0 = X(i - 1), x1 = X(i), ya = Y(F[i - 1]), yb = Y(F[i]), k = F[i] >= 0 ? cb : cs; [[x0, zr], [x1, zr], [x1, yb], [x0, zr], [x1, yb], [x0, ya]].forEach(function (q) { a.push(q[0], q[1], 0); col.push(k.r, k.g, k.b, q[1] === zr ? al * 0.35 : al); }); bar(ln, x0, ya, x1, yb, 0.3, F[i] >= F[i - 1] ? cb : cs); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); var me = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); me.frustumCulled = false; V.root.add(me); V.root.add(K.done(ln));
    V.root.add(K.lines([X(0), zr, 0, X(c.length - 1), zr, 0], null, { color: pal.text, opacity: 0.35 }));
    var net = F[F.length - 1]; K.label(X(0) - 0.8, Y((lo + hi) / 2), 0, K.esc(T('m3p_nFlow')), 'm3d-px', 8.5); K.label(X(c.length - 1) + 0.8, Y(net), 0, '<b style="color:#' + (net >= 0 ? cb : cs).getHexString() + '">' + ltr((net >= 0 ? '+' : '−') + K.usd(Math.abs(net) * c[c.length - 1].c)) + '</b>', 'm3d-dy', 8.4);
    /* where the two part ways: neighbouring peaks (or lows) of the price, and the flow at the same candles */
    var W = swings(c, 3), A = []; [[W.U, 1], [W.D, -1]].forEach(function (g) { for (var i = 1; i < g[0].length; i++) { var m = g[0][i - 1], n = g[0][i], d = g[1], pa = d > 0 ? c[m].h : c[m].l, pb = d > 0 ? c[n].h : c[n].l; if (n - m > 24 || n - m < 4 || (pb - pa) * d <= 0 || Math.abs(pb / pa - 1) < 0.002 || (F[n] - F[m]) * d >= -(hi - lo) * 0.04) continue; A.push({ m: m, n: n, d: d, gap: Math.abs(F[n] - F[m]) / (hi - lo) + Math.abs(pb / pa - 1) * 10 }); } });
    A.sort(function (a, b) { return b.gap - a.gap; }); V.parts = A; var NP = LY.n === 9 ? 8 : LY.n, dl = K.boxes(20, K.basic()), tie = [], used = []; A.forEach(function (q) { if (used.length >= (K.M ? Math.min(NP, 4) : NP) || used.some(function (u) { return Math.abs(u.n - q.n) < c.length * 0.12; })) return; used.push(q); });
    used.forEach(function (q, i) { var d = q.d, ya = V.Y(d > 0 ? c[q.m].h : c[q.m].l) + d * 0.8, yb = V.Y(d > 0 ? c[q.n].h : c[q.n].l) + d * 0.8, xa = X(q.m), xb = X(q.n); bar(dl, xa, ya, xb, yb, 0.36, acc); bar(dl, xa, Y(F[q.m]), xb, Y(F[q.n]), 0.42, acc, 0.4); tie.push(xa, ya, 0, xa, Y(F[q.m]), 0, xb, yb, 0, xb, Y(F[q.n]), 0); K.label((xa + xb) / 2, Math.max(Y(F[q.m]), Y(F[q.n])), 0, K.esc(T(d > 0 ? 'm3p_partU' : 'm3p_partD')), 'm3d-call m3d-nm', 8.2 - i * 0.1, null, { side: 't' }); });
    if (used.length) { V.root.add(K.done(dl)); V.root.add(K.lines(tie, null, { color: pal.acc, opacity: 0.32 })); } E.y1 = y0 + H0 + 1; V.flowY = E.y1;
  }

  /* ================================================================ what m3d.js asks of a view */
  function clean() { var V = K.V(); K.clearRoot(); L = H = null; V.ext = null; V.dirty = true; if (V.padR) V.padR = 0; V.cam.clearViewOffset(); V.cam.updateProjectionMatrix(); card(); if (V.scene && V.scene.fog) { V.scene.fog.near = 260; V.scene.fog.far = 640; } }
  function show(f) { var V = K.V(); f(); card(); K.goCam(V.cam_ || 'turned'); K.paintUi(); }
  function key(c, t) { return '<div class="m3k"><i style="border-top:3px solid ' + c + '"></i><span>' + K.esc(t) + '</span></div>'; }
  function card() {
    var V = K.V(), q = V.ui.pcard, s = ''; if (!L && !H) { if (q) q.hidden = true; return; }
    if (!q) { q = V.ui.pcard = K.h('<div class="m3d-card m3d-mcard m3t-card"></div>'); V.el.appendChild(q); q.addEventListener('click', function (e) { var b = e.target.closest('[data-p3]'), w = b && b.getAttribute('data-p3'); if (!w) return; e.stopPropagation(); if (/^s:/.test(w) && L) { keep('see', w.slice(2)); K.hideTip(); buildLevel(); card(); K.V().uiAt = (K.V().uiAt || 0) + 1; } else if (/^d:/.test(w) && H) { keep('days', +w.slice(2)); enterHours(); } else if (L) step(w === 'up' ? 1 : -1); }); } q.hidden = false;
    if (L) { var v = L.v || [], d = v.filter(function (x) { return x.e != null; }), k = d.filter(function (x) { return x.back; }).length, bu = v.reduce(function (a, x) { return a + x.buy; }, 0) * L.p, se = v.reduce(function (a, x) { return a + x.sell; }, 0) * L.p, lv = v[v.length - 1], nD = Math.round((L.b[L.b.length - 1].t - L.b[0].t) / 86400);
      s = '<div class="m3d-th">' + K.esc(T('m3p_lt', { s: coin() })) + ' <b class="ac">' + ltr(K.fp(L.p)) + '</b></div><div class="m3t-sub">' + K.esc(T('m3p_lt2', { n: nD, tf: K.colName(L.cs), k: v.length })) + '</div>' +
        '<div class="m3d-ud"><b>' + k + '<small>' + K.esc(T('m3p_back')) + '</small></b><i class="m3p-b"><s style="width:' + (d.length ? k / d.length * 100 : 0) + '%"></s></i><b class="ac">' + (d.length - k) + '<small>' + K.esc(T('m3p_thru')) + '</small></b></div>' +
        K.row(T('m3p_bHere'), ltr(K.usd(bu)), 'b') + K.row(T('m3p_sHere'), ltr(K.usd(se)), 's') + (lv ? K.row(T('m3p_lastV'), K.esc(lv.e == null ? T('m3p_nowThere') : day(L.b[lv.a].t))) : '') + (K.M ? '' : K.row(T('m3p_away'), ltr(pc((L.p / L.last - 1) * 100)))) +
        '<div class="m3p-bt"><button type="button" data-p3="up">▲ ' + K.esc(T('m3p_nextU')) + '</button><button type="button" data-p3="dn">▼ ' + K.esc(T('m3p_nextD')) + '</button></div>' + segs('s', ['all', 'back', 'thru'].map(function (k) { return [k, T(k === 'all' ? 'm3p_sAll' : k === 'back' ? 'm3p_back' : 'm3p_thru')]; }), opt().see) + '<div class="m3d-tn">' + K.esc(T(d.length < 10 ? 'm3p_noteF' : 'm3p_note', { n: d.length })) + '</div>';
    } else { var now = new Date(), h = +new Intl.DateTimeFormat('en-GB', { timeZone: H.tz, hour: '2-digit', hourCycle: 'h23' }).format(now), t = H.R[0].h.filter(Boolean), sum = t.reduce(function (a, x) { return a + x.r; }, 0), us = H.M.slice(0, t.length).reduce(function (a, x) { return a + x; }, 0);
      s = '<div class="m3d-th">' + K.esc(T('m3p_ht', { s: coin() })) + '</div><div class="m3t-sub">' + K.esc(T('m3p_ht2', { n: H.R.length - 1 })) + '</div>' + K.row(T('m3p_hB'), ltr(hh(H.best) + ' · ' + H.M[H.best].toFixed(2) + '%')) + K.row(T('m3p_hQ'), ltr(hh(H.low) + ' · ' + H.M[H.low].toFixed(2) + '%')) + K.row(T('m3p_hN', { h: hh(h) }), ltr(H.M[h].toFixed(2) + '%')) + K.row(T('m3p_hT'), ltr(Math.round(sum / us * 100) + '%')) + segs('d', DAYS.map(function (n) { return [n, T('m3p_nd', { n: n })]; }), opt().days) + '<div class="m3d-tn">' + K.esc(T('m3p_hNote')) + '</div>'; }
    q.innerHTML = K.M ? s.replace('</div>', '</div><div class="m3t-sub">' + K.esc(T(L ? 'm3p_howL' : 'm3p_howH')) + '</div>') : s;
  }
  function segs(p, A, on) { return '<div class="m3p-bt m3p-sg" role="group">' + A.map(function (x) { return '<button type="button" data-p3="' + p + ':' + x[0] + '" aria-pressed="' + (x[0] === on) + '"' + (x[0] === on ? ' class="on"' : '') + '>' + K.esc(x[1]) + '</button>'; }).join('') + '</div>'; }
  function step(d) { var p = L.p, A = L.busy.filter(function (x) { return d > 0 ? x.p > p + L.a * 0.6 : x.p < p - L.a * 0.6; }).sort(function (a, b) { return d > 0 ? a.p - b.p : b.p - a.p; }); if (!A.length) return; to(A[0].p); }
  function to(p) { L.p = p; var V = K.V(); K.hideTip(); buildLevel(); card(); V.uiAt = (V.uiAt || 0) + 1; }
  /* the price under a point of the screen, on the plane of the candles */
  function priceAt(mx, my) { var V = K.V(), q = P.m3z && P.m3z.under ? P.m3z.under(mx, my, 1) : null, E = V.ext; if (!q || Math.abs(q.x) > K.WX / 2 + 1 || q.y < E.y0 || q.y > E.y1) return null; return E.lo + ((q.y - E.y0) / (E.y1 - E.y0)) * (E.hi - E.lo); }
  P.m3p = {
    init: function (k) { K = k; }, enter: function (n) { if (n === 'level') enterLevel(); else enterHours(); }, leave: function () { gen++; L = H = null; var V = K.V(); if (V && V.ui.pcard) V.ui.pcard.hidden = true; }, flow: flow, card: card, click: function () { },
    pick: function (mx, my) { if (!L) return false; var p = priceAt(mx, my); if (p == null) return false; to(p); return true; }, set: function (p) { if (L) to(p); },
    sub: function () { return K.M ? '' : '<span class="m3d-wt n">' + K.esc(T(K.V().mode === 'level' ? 'm3p_howL' : 'm3p_howH')) + '</span>'; },
    legend: function (it, sw) { var p = K.V().pal; if (L) { it.push(sw(p.buy, T('m3l_bought')), sw(p.sell, T('m3l_sold')), sw(p.acc, T('m3p_lSheet'))); it.push('<span class="m3d-li m3d-lt">' + K.esc(T('m3p_lStick')) + '</span>'); } if (H) { it.push(sw(p.up, T('m3p_lUp')), sw(p.dn, T('m3p_lDn')), sw(p.acc, T('m3p_usual'))); it.push('<span class="m3d-li m3d-lt">' + K.esc(T('m3p_lH')) + '</span>'); } },
    preset: function (name) {
      var V = K.V(), E = V.ext, Q = K.THREE(), v = function (x, y, z) { return new Q.Vector3(x, y, z); }, cx = (E.x0 + E.x1) / 2, zc = (E.z0 + E.z1) / 2, W = E.x1 - E.x0, hr = V.mode === 'hours';
      switch (name) { case 'front': return [v(cx, hr ? W * 0.12 : 0, E.z1 + W * 1.05), v(cx, 0, zc)]; case 'tape': return [v(E.x1 + W * 0.42, 14, E.z1 + 20), v(E.x0 + W * 0.35, -4, zc)]; case 'profile': return [v(E.x1 + W * 1.05, 6, zc + 0.01), v(cx, 0, zc)]; case 'above': return [v(cx, W, zc + W * 0.12), v(cx, 0, zc)]; default: return [v(cx + W * 0.4, W * (hr ? 0.72 : 0.3), E.z1 + W * 0.8), v(cx, -2, zc)]; }
    },
    rects: function () { var V = K.V(), q = V.ui.pcard; if (!q || q.hidden) return []; var o = V.el.getBoundingClientRect(), b = q.getBoundingClientRect(); return [[b.left - o.left, b.top - o.top, b.right - o.left, b.bottom - o.top]]; },
    calc: { visits: visits, busy: busy, atr: atr, swings: swings }, state: function () { return { level: L && { p: L.p, n: (L.v || []).length, back: (L.v || []).filter(function (x) { return x.back; }).length, busy: L.busy.length, bars: L.b.length }, hours: H && { days: H.R.length, best: H.best, low: H.low, m: H.M }, parts: K.V() && K.V().parts ? K.V().parts.length : null }; }
  };
})();
