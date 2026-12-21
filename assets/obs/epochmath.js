/* entekhab.net — the Observatory: /charts/halving-cycles/ — the arithmetic, with no drawing in it (Node runs it too:
   tests/test_obs_cycles.js).
   Author: Omid Dabbaghchi Mokri

   Bitcoin's history cut into its halving cycles, three ways:
     halving  one row per halving epoch: halving → top → bottom → next halving
     bear     one row from each cycle top to the next: top → bottom → halving → next top
     next     one row from a halving to the top after the next halving: halving → top → bottom → halving → next top
   Every cut is read off the data each time the page opens:
     top      the highest daily high within 800 days after the cycle's halving (the first cycle: before the first halving).
              800 days, because every top so far came 367–548 days after its halving, and the March 2024 high came
              1,409 days after the 2020 halving — inside the same epoch, but the run-up to the next halving, not its top.
     bottom   the lowest daily low after that top and before the next halving (the current cycle: so far).
     next halving   the chain tip and the pace of blocks since the last halving, 210,000 blocks a halving.
     next top       the next halving + as many days as the last cycle took from its halving to its top (an estimate,
                    drawn as one).
   Days are whole UTC days from the first price, 2010-07-18 (day 0). */
(function (root) {
  'use strict';
  var DAY = 864e5, HALVING = 210000;
  var HALVINGS = ['2009-01-03', '2012-11-28', '2016-07-09', '2020-05-11', '2024-04-20'];   /* genesis, then the four halvings (block timestamps, UTC) */
  var TOP_WINDOW = 800;
  var M = {};

  function ms(iso) { return Date.parse(iso + 'T00:00:00Z'); }

  /* raw: data/obs/cycles_btc.json; live: {t: ms, p: price, h: high, l: low} for today, or null */
  M.prep = function (raw, live) {
    var d0 = ms(raw.d0), C = raw.c.slice(), R = raw.r.slice(), n = C.length;
    var H = new Array(n), L = new Array(n), off = raw.hl0 ? Math.round((ms(raw.hl0) - d0) / DAY) : n;
    for (var i = 0; i < n; i++) {
      var j = i - off;
      H[i] = j >= 0 && raw.h[j] != null ? raw.h[j] : C[i];
      L[i] = j >= 0 && raw.l[j] != null ? raw.l[j] : C[i];
    }
    if (live && live.p > 0) {
      var li = Math.floor((live.t - d0) / DAY);
      if (li >= n - 1 && li - n < 40) {
        while (C.length < li) { var p = C[C.length - 1]; C.push(p); H.push(p); L.push(p); }   /* days the file has not reached yet */
        if (li === C.length - 1) { C[li] = live.p; H[li] = Math.max(H[li], live.h || live.p, live.p); L[li] = Math.min(L[li], live.l || live.p, live.p); }
        else { C.push(live.p); H.push(Math.max(live.h || live.p, live.p)); L.push(Math.min(live.l || live.p, live.p)); }
      }
    }
    var D = { d0: d0, C: C, R: R, H: H, L: L, last: C.length - 1, tip: raw.tip || null };
    D.hv = HALVINGS.map(function (s) { return Math.round((ms(s) - d0) / DAY); });
    /* the next halving: the tip and the pace since the last halving; ten minutes a block if the tip is missing */
    var h4 = ms(HALVINGS[4]), t5;
    if (D.tip && D.tip.h > 4 * HALVING && D.tip.h < 5 * HALVING) {
      var tipMs = D.tip.t * 1000, pace = (tipMs - h4) / (D.tip.h - 4 * HALVING);
      if (!(pace > 4e5 && pace < 8e5)) pace = 6e5;
      t5 = tipMs + (5 * HALVING - D.tip.h) * pace;
    } else t5 = h4 + HALVING * 6e5;
    D.h5 = Math.round((t5 - d0) / DAY);
    D.h5ms = t5;
    return D;
  };

  function argmax(A, a, b) { var k = -1, v = -Infinity; for (var i = Math.max(0, a); i <= b; i++) if (A[i] != null && A[i] > v) { v = A[i]; k = i; } return k; }
  function argmin(A, a, b) { var k = -1, v = Infinity; for (var i = Math.max(0, a); i <= b; i++) if (A[i] != null && A[i] < v) { v = A[i]; k = i; } return k; }

  /* the five epochs: start (halving or first price), end (next halving), top, bottom; cur = the one we are in */
  M.cut = function (D) {
    var hv = D.hv, last = D.last, E = [];
    for (var k = 1; k <= 5; k++) {
      var h0 = hv[k - 1], a = Math.max(0, h0), e = k < 5 ? hv[k] : D.h5, cur = k === 5 || hv[k] > last;
      var tEnd = Math.min(last, e - 1, k === 1 ? e - 1 : h0 + TOP_WINDOW);
      var P = argmax(D.H, a, tEnd);
      var Lw = P >= 0 && P < last ? argmin(D.L, P + 1, Math.min(last, e - 1)) : -1;
      E.push({ k: k, h0: h0, a: a, e: e, P: P, L: Lw, cur: cur });
    }
    var c5 = E[4], c4 = E[3];
    D.runway = c5.P >= 0 ? c5.P - c5.h0 : c4.P - c4.h0;           /* the last cycle's halving-to-top, in days */
    D.p6 = D.h5 + D.runway;
    return E;
  };

  /* a phase: kind bull|bear|rec|run, from a to b (days), the days to print, the change, and est when it is (partly) ahead */
  function seg(kind, a, b, days, pct, last) {
    return { kind: kind, a: a, b: b, days: days, pct: pct, est: b > last, future: a >= last };
  }
  function chg(x, y) { return x > 0 && y > 0 ? y / x - 1 : null; }

  /* rows, newest first. mode: halving | bear | next */
  M.rows = function (D, E, mode) {
    var C = D.C, H = D.H, L = D.L, last = D.last, out = [];
    for (var i = 0; i < 5; i++) {
      var c = E[i], nx = E[i + 1] || null, r = { k: c.k, cur: c.cur, segs: [], dots: [], marks: [] };
      if (c.P < 0) continue;
      var hasLow = c.L >= 0;
      var low = hasLow ? c.L : c.P;
      var endH = c.e;                                           /* the halving that ends this epoch (estimated for the current one) */
      /* the top after the next halving: known for the finished cycles, estimated for the current one (and for the
         last finished one while the current cycle has not had a top yet: its top would still be climbing) */
      var topNext, topNextEst = false;
      if (nx && nx.P >= 0 && nx.P < last) topNext = nx.P;
      else { topNext = nx ? Math.max(D.p6 - (D.h5 - nx.e) , nx.h0 + D.runway) : D.p6; topNextEst = true; }
      var nowP = C[last];
      var bull = seg('bull', c.a, c.P, c.P - c.h0, chg(C[c.a], H[c.P]), last);
      var bear = seg('bear', c.P, low, low - c.P, hasLow ? chg(H[c.P], L[low]) : null, last);
      var recEnd = endH, recPct = endH <= last ? chg(L[low], C[endH]) : chg(L[low], nowP);
      var rec = seg('rec', low, recEnd, recEnd - low, low < last ? recPct : null, last);
      var run = seg('run', endH, topNext, topNext - endH, topNextEst ? null : chg(C[endH], H[topNext]), last);
      if (mode === 'halving') {
        r.a = c.a; r.b = endH; r.segs = [bull, bear, rec];
        r.left = { y: c.a === c.h0 ? c.h0 : c.a, halving: c.k > 1 }; r.right = { y: endH, halving: true, est: endH > last };
      } else if (mode === 'bear') {
        if (c.k === 5 && !hasLow) continue;
        r.a = c.P; r.b = topNext; r.segs = [bear, rec, run];
        r.left = { y: c.P, halving: false }; r.right = { y: topNext, halving: false, est: topNextEst };
        r.marks.push({ x: endH, est: endH > last });
        r.big2 = topNextEst ? (low < last ? chg(L[low], nowP) : null) : chg(L[low], H[topNext]);
      } else {
        r.a = c.a; r.b = topNext; r.segs = [bull, bear, rec, run];
        r.left = { y: c.a === c.h0 ? c.h0 : c.a, halving: c.k > 1 }; r.right = { y: topNext, halving: false, est: topNextEst };
        r.marks.push({ x: endH, est: endH > last });
      }
      /* price dots: start, top, bottom, end (only those that have happened) */
      r.dots.push({ x: r.a, p: mode === 'bear' ? H[c.P] : C[r.a], kind: mode === 'bear' ? 'top' : 'start' });
      if (mode !== 'bear') r.dots.push({ x: c.P, p: H[c.P], kind: 'top' });
      if (hasLow) r.dots.push({ x: low, p: L[low], kind: 'low' });
      if (r.b <= last) r.dots.push({ x: r.b, p: mode === 'halving' ? C[r.b] : H[r.b], kind: mode === 'halving' ? 'end' : 'top' });
      r.today = r.a <= last && last < r.b ? last : null;
      out.push(r);
    }
    return out.reverse();
  };


  /* every cycle on one chart, laid over each other from the same kind of day (the pivot), as a multiple of the
     pivot's price. al: top | bottom | halving
       top      from each cycle top (its daily high) to the next top; the event is the bottom
       bottom   from each cycle bottom (its daily low) to the next top; the event is that top
       halving  from each halving (that day's close) to the next halving; the event is the cycle top
     Only cycles 2–4 (the finished cycles that began at a halving) make the window and the levels; the first cycle
     began before any halving and is drawn and matched, not counted.
     match: how close the current path is to each past one over the days they share: 100 × e^(−mean |ln a − ln b|),
     so 100% is the same path and 70% means the two paths sat about 1.4× apart on an average day. */
  M.overlay = function (D, E, al) {
    var C = D.C, H = D.H, L = D.L, last = D.last, S = [];
    for (var i = 0; i < E.length; i++) {
      var c = E[i], nx = E[i + 1] || null, p, base, end, ev = null, prov = false;
      var nxTop = known(nx, last) ? nx.P : -1;                  /* the next top, once a bottom after it shows it was the top */
      if (al === 'top') {
        if (!known(c, last)) continue;
        p = c.P; base = H[p];
        end = nxTop > p ? nxTop : last;
        if (c.L >= 0) ev = { day: c.L - p, r: L[c.L] / base, done: !c.cur };
      } else if (al === 'bottom') {
        if (c.L < 0) continue;
        p = c.L; base = L[p]; prov = !!c.cur;
        end = nxTop > p ? nxTop : last;
        if (nxTop > p) ev = { day: nxTop - p, r: H[nxTop] / base, done: true };
      } else {
        if (c.h0 < 0 || c.h0 > last) continue;
        p = c.h0; base = C[p];
        end = Math.min(c.e, last);
        if (known(c, last)) ev = { day: c.P - p, r: H[c.P] / base, done: true };
      }
      if (!(base > 0) || end <= p) continue;
      var v = new Array(end - p + 1);
      for (var j = p; j <= end; j++) v[j - p] = C[j] / base;
      S.push({ k: c.k, cur: !!c.cur, p: p, base: base, n: end - p, end: end, v: v, ev: ev, prov: prov });
    }
    var cur = S.filter(function (s) { return s.cur; })[0] || null;
    var past = S.filter(function (s) { return !s.cur && s.k >= 2 && s.ev && s.ev.done; });
    var out = { al: al, series: S, cur: cur, win: null, levels: [], match: [], best: null, longer: 0, nPast: past.length };
    if (past.length) {
      var dd = past.map(function (s) { return s.ev.day; });
      out.win = { a: Math.min.apply(null, dd), b: Math.max.apply(null, dd) };
      if (cur && !(cur.ev && cur.ev.done && al !== 'top')) {
        /* where this cycle would end up if it went as far as each past one (the bear: as deep; the others: as high) */
        if (!(al === 'halving' && cur.ev)) out.levels = past.map(function (s) { return { k: s.k, r: s.ev.r, price: s.ev.r * cur.base }; });
        out.longer = past.filter(function (s) { return s.ev.day < cur.n; }).length;
      }
    }
    if (cur && cur.n >= 30) {
      S.forEach(function (s) {
        if (s.cur) return;
        var m = Math.min(cur.n, s.n); if (m < 30) return;
        var sum = 0, cnt = 0;
        for (var t = 0; t <= m; t++) if (cur.v[t] > 0 && s.v[t] > 0) { sum += Math.abs(Math.log(cur.v[t] / s.v[t])); cnt++; }
        if (cnt) out.match.push({ k: s.k, pct: Math.round(100 * Math.exp(-sum / cnt)), days: m });
      });
      out.match.forEach(function (x) { if (!out.best || x.pct > out.best.pct) out.best = x; });
    }
    return out;
  };
  function known(c, last) { return !!c && c.P >= 0 && c.P <= last && (!c.cur || c.L >= 0); }

  /* the simple moving average of the closes (the 200-day line) */
  M.sma = function (A, w) {
    var out = new Array(A.length), s = 0;
    for (var i = 0; i < A.length; i++) { s += A[i]; if (i >= w) s -= A[i - w]; out[i] = i >= w - 1 ? s / w : null; }
    return out;
  };

  /* labels as on the chart: $0.086 · $1.99 · $12.3 · $658 · $8.6k · $15.5k · $126k */
  M.px = function (p) {
    if (p == null || !isFinite(p)) return '—';
    var s;
    if (p < 1) s = p.toPrecision(2);
    else if (p < 10) s = p.toFixed(2);
    else if (p < 100) s = p.toFixed(1);
    else if (p < 1000) s = String(Math.round(p));
    else if (p < 1e6) s = trim((p / 1e3).toPrecision(3)) + 'k';
    else s = trim((p / 1e6).toPrecision(3)) + 'M';
    return '$' + s;
  };
  function trim(s) { return s.indexOf('.') >= 0 ? s.replace(/\.?0+$/, '') : s; }
  /* +94% · −56% · +9.8% · +37,074% (a real minus sign, like the rest of the page) */
  M.pct = function (v) {
    if (v == null || !isFinite(v)) return '';
    var a = Math.abs(v * 100), s = a < 10 ? a.toFixed(1) : Math.round(a).toLocaleString('en-US');
    return (v >= 0 ? '+' : '\u2212') + s + '%';
  };
  M.HALVINGS = HALVINGS;
  M.DAY = DAY;

  if (typeof module === 'object' && module.exports) module.exports = M; else (root.OB = root.OB || {}).EP = M;
})(this);
