/* entekhab.net/market — «our» indicators drawn exactly as TradingView draws them.
   ours.js brings the full picture each script made on Omid's server (scene v3): every plot with its own style and
   colours per bar, fills, hlines, shapes, chars, arrows, background and candle colours, plotcandle and plotbar,
   labels, lines, boxes, polylines, linefills, tables and strategy trades, with the script's Inputs. This file draws
   it on the chart with nothing added and nothing changed, and gives TradingView's status line and settings
   (Inputs and Style). No code of the scripts ever reaches the browser: only what their code drew. */
(function () {
  'use strict';
  var P = window.PRO, LW = window.LightweightCharts; if (!P || !LW || !P.ind) return;
  var I = P.ind, HEX8 = /^#[0-9a-f]{8}$/i, CLEAR = 'rgba(0,0,0,0)', BLUE = '#2962ffff';
  function A() { return P.app || {}; }
  function T(k, a) { var f = A().T; return f ? f(k, a) : k; }
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function rgba(c, mul) {
    if (typeof c !== 'string' || !HEX8.test(c)) return null;
    var a = parseInt(c.slice(7, 9), 16) / 255 * (mul == null ? 1 : mul);
    return 'rgba(' + parseInt(c.slice(1, 3), 16) + ',' + parseInt(c.slice(3, 5), 16) + ',' + parseInt(c.slice(5, 7), 16) + ',' + (Math.round(a * 1000) / 1000) + ')';
  }
  function times(x) { var t = [x[0]], u = x[1]; for (var i = 2; i < x.length; i++) t.push(t[t.length - 1] + x[i] * u); return t; }
  /* where an output shows: display.all, none, pane, data_window, status_line, price_scale */
  function onPane(d) { return !d || d === 'all' || /pane/.test(d); }
  function onStatus(d) { return !d || d === 'all' || /status/.test(d); }
  function onScale(d) { return !d || d === 'all' || /price_scale/.test(d); }
  var FONT = { tiny: 9, small: 11, normal: 13, large: 17, huge: 23, auto: 13 };
  var SHP = { tiny: 7, small: 11, normal: 15, large: 22, huge: 30 };
  /* a picture said in Sorani (mokri.js) uses the site's own Kurdish face, so its letters are whole on every computer; every
     other picture keeps TradingView's (Omid Dabbaghchi Mokri) */
  var FACE = '';
  function faceOf(sc) { return sc && sc.lang === 'ckb' ? 'Vazirmatn,' : ''; }
  function fontOf(sz, ff, fm) {
    var px = fpx(sz), f = String(fm || '');
    return (/italic/.test(f) ? 'italic ' : '') + (/bold/.test(f) ? 'bold ' : '') + px + 'px ' + (/mono/.test(ff || '') ? 'monospace' : FACE + '-apple-system,BlinkMacSystemFont,"Trebuchet MS",Roboto,Ubuntu,sans-serif');
  }
  /* a size given as a number (Pine v6: text_size = 14) is that many pixels, as TradingView draws it (measured there: a table
     cell of 14 is 14 px Trebuchet MS); it was drawn at 13 whatever the number (Omid Dabbaghchi Mokri) */
  function fpx(sz) { var k = String(sz == null || sz === '' ? 'normal' : sz).replace(/^size_/, ''); return FONT[k] || (/^\d{1,3}(\.\d+)?$/.test(k) && +k > 0 ? Math.max(1, Math.min(96, Math.round(+k))) : 13); }
  /* the direction of a table cell's text, by the rule TradingView's own tables use (read there from the canvas): right to
     left only when no left-to-right letter, mark or emoji stands before the first Arabic or Hebrew letter: «⚡ قدرت» is, «🧭 رژیم» is
     not. Labels and shapes are always drawn left to right there (Omid Dabbaghchi Mokri) */
  var RTL1 = /^[^A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02B8\u0300-\u0590\u0900-\u1FFF\u200E\u2C00-\uD801\uD804-\uD839\uD83C-\uDBFF\uF900-\uFB1C\uFE00-\uFE6F\uFEFD-\uFFFF]*[\u0591-\u06EF\u06FA-\u08FF\u200F\uD802-\uD803\uD83A-\uD83B\uFB1D-\uFDFF\uFE70-\uFEFC]/;
  function dirOf(tx) { return RTL1.test(String(tx || '')) ? 'rtl' : 'ltr'; }
  function dash(st, w) { st = String(st || ''); return /dot/.test(st) ? [Math.max(1, w), Math.max(2, w * 2)] : /dash/.test(st) ? [Math.max(4, w * 4), Math.max(3, w * 3)] : []; }

  /* ---- the visitor's own changes on the Style tab, kept with the chart (x.pn.ps): per output, shown or not, colours
     (each colour of the script swapped for another), width and plot type; precision and the price-scale labels */
  var STYLES = ['line', 'linebr', 'stepline', 'steplinebr', 'stepline_diamond', 'histogram', 'cross', 'area', 'areabr', 'columns', 'circles'];
  function eff(g, p, j) {
    var o = (g.ps && g.ps[j]) || {}, map = o.pc || {};
    function mc(c) { return c && map[c] ? map[c] : c; }
    return { h: !!o.h, f: !!o.f, ls: o.ls, s: o.s && STYLES.indexOf(o.s) >= 0 ? o.s : p.s || 'line', w: num(o.w) ? o.w : num(p.w) ? p.w : 1, mc: mc };
  }
  function colAt(g, o, cc, i, def) {
    var c = def;
    if (cc) { var k = cc[1][i]; c = k == null ? null : cc[0][k] || null; }
    return c ? o.e.mc(c) : null;
  }

  /* the drawings that are hidden: the visitor's own choice on the Style tab, else what the script's owner keeps hidden on
     TradingView (ours.js, HIDE0: the order marks of a strategy that draws its own) (Omid Dabbaghchi Mokri) */
  function hid(g) { return g.ps.dr || (I.DEF[g.x.id] || {}).dr0 || {}; }

  /* ---- building: the series of each output on its pane, an invisible anchor on each pane that holds the drawings */
  function build(cell, x, pi0, sc) {
    var ch = cell.chart, D = I.DEF[x.id], pn = x.pn || {};
    var g = { cell: cell, x: x, sc: sc, pi: pi0, ts: times(sc.x), out: [], panes: {}, ps: pn.ps || {}, prec: num(pn.pr) ? pn.pr : null, nolab: !!pn.nl, hits: [], tbl: {} };
    var rec = { list: [], keys: [], def: D, x: x, pane: pi0, pine: g };
    /* «Move to», as on TradingView: the pane the chart gave it decides; an oscillator moved into the chart's pane keeps a
       scale of its own there, so the price scale stays the price's (Omid Dabbaghchi Mokri) */
    var oscSc = sc.d.ov === 0 || !!(D && D.osc), overlay = pi0 === 0, own = overlay && oscSc ? (x.pin === 'l' ? 'left' : x.pin === 'r' ? 'right' : 'pin_' + x.u) : null;
    g.dk = overlay ? 0 : pi0; g.osc = !overlay && sc.d.ov !== 0 && !!(D && D.osc);      /* owner 2026-12-15: an oscillator drawn on the price chart by its code sits in its own pane, its dashboard table stays on the price chart */
    function paneOf(k) {
      if (g.panes[k]) return g.panes[k];
      var ao = { color: CLEAR, lineVisible: false, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, pointMarkersVisible: false, title: '',
        autoscaleInfoProvider: function () { var r = g.panes[k] && g.panes[k].range; return r ? { priceRange: { minValue: r[0], maxValue: r[1] } } : null; } };
      if (k === 0 && own) ao.priceScaleId = own;                      /* the drawings of an oscillator moved into the chart's pane sit on its own scale */
      var a = ch.addSeries(LW.LineSeries, ao, k);
      rec.list.push(a); rec.keys.push('');
      var q = { k: k, a: a, range: null }; g.panes[k] = q;
      q.prim = new Prim(g, k); a.attachPrimitive(q.prim);
      return q;
    }
    if (pi0 > 0) paneOf(pi0);
    paneOf(0);
    var prec = g.prec != null ? g.prec : num(sc.d.pr) ? sc.d.pr : cell.prec();
    sc.p.forEach(function (p, j) {
      var o = { p: p, j: j, k: p.k, pane: p.ov || overlay ? 0 : pi0, e: eff(g, p, j) };
      g.out.push(o);
      if (o.e.h) return;
      var pr = num(p.pr) ? p.pr : prec, fmt = p.fm || sc.d.fm, pf = fmt === 'volume' ? { type: 'volume' } : fmt === 'percent' ? { type: 'percent', precision: pr, minMove: Math.pow(10, -pr) } : { type: 'price', precision: pr, minMove: Math.pow(10, -pr) };
      var lab = !g.nolab && onScale(p.d), base = { priceLineVisible: !!p.tp, lastValueVisible: lab, crosshairMarkerVisible: false, title: '', priceFormat: pf };
      if (o.pane === 0 && own && !p.ov) base.priceScaleId = own;
      if (p.k === 'p' && (onPane(p.d) || o.e.f)) {
        var s = o.e.s, col = rgba(o.e.mc(p.c || BLUE)) || CLEAR, w = Math.max(1, Math.min(4, Math.round(o.e.w)));
        if (s === 'columns') o.s = ch.addSeries(LW.HistogramSeries, Object.assign(base, { color: col, base: num(p.hb) ? p.hb : 0 }), o.pane);
        else if (s === 'area' || s === 'areabr') o.s = ch.addSeries(LW.BaselineSeries, Object.assign(base, { baseValue: { type: 'price', price: num(p.hb) ? p.hb : 0 }, lineWidth: w,
          topLineColor: col, bottomLineColor: col, topFillColor1: rgba(o.e.mc(p.c || BLUE), 0.2), topFillColor2: rgba(o.e.mc(p.c || BLUE), 0.2), bottomFillColor1: rgba(o.e.mc(p.c || BLUE), 0.2), bottomFillColor2: rgba(o.e.mc(p.c || BLUE), 0.2) }), o.pane);
        else {
          var drawn = s === 'histogram' || s === 'cross' || s === 'circles';            /* drawn on the canvas below, the series keeps the scale and its label */
          o.s = ch.addSeries(LW.LineSeries, Object.assign(base, { color: col, lineWidth: w, lineVisible: !drawn, lineType: /^step/.test(s) ? 1 : 0, pointMarkersVisible: false }), o.pane);
          if (s === 'histogram') o.s.applyOptions({ autoscaleInfoProvider: function (b) { var r = b(); if (r && r.priceRange) { var hb = num(p.hb) ? p.hb : 0; r.priceRange.minValue = Math.min(r.priceRange.minValue, hb); r.priceRange.maxValue = Math.max(r.priceRange.maxValue, hb); } return r; } });
        }
      } else if ((p.k === 'cd' || p.k === 'br') && (onPane(p.d) || o.e.f)) {
        var cu = rgba(o.e.mc(p.c || BLUE)) || CLEAR;
        o.s = p.k === 'cd' ? ch.addSeries(LW.CandlestickSeries, Object.assign(base, { upColor: cu, downColor: cu, borderVisible: true, borderUpColor: rgba(o.e.mc(p.bc || p.c || BLUE)), borderDownColor: rgba(o.e.mc(p.bc || p.c || BLUE)), wickUpColor: rgba(o.e.mc(p.wc || p.c || BLUE)), wickDownColor: rgba(o.e.mc(p.wc || p.c || BLUE)) }), o.pane)
          : ch.addSeries(LW.BarSeries, Object.assign(base, { upColor: cu, downColor: cu, thinBars: true }), o.pane);
      } else if (p.k === 'h' && (onPane(p.d) || o.e.f) && num(p.y)) {
        var q = paneOf(o.pane);
        o.pl = q.a.createPriceLine({ price: p.y, color: rgba(o.e.mc(p.c || '#787b86ff')) || CLEAR, lineWidth: Math.max(1, Math.min(4, num(o.e.w) && (g.ps[j] || {}).w ? o.e.w : p.w || 1)),
          lineStyle: (function (ls) { return /dot/.test(ls) ? 1 : /solid/.test(ls) ? 0 : 2; })(o.e.ls || p.ls || ''), axisLabelVisible: false, title: '' });
        q.hl = (q.hl || []).concat([p.y]);
      }
      if (o.s) { rec.list.push(o.s); rec.keys.push(p.t || ('#' + j)); }
      if (p.k !== 'h' && p.k !== 'p' && p.k !== 'cd' && p.k !== 'br') paneOf(o.pane);
      if (p.k === 'p') paneOf(o.pane);
    });
    Object.keys(g.panes).forEach(function (k) { var q = g.panes[k]; if (+k > 0 && q.hl && q.hl.length) q.range = [Math.min.apply(null, q.hl), Math.max.apply(null, q.hl)]; });
    /* the pane the drawings (labels, lines, boxes, tables) go to; the drawer may draw on the script's own pane */
    if (pi0 > 0) rec.paneInfo = { pn: x.id, series: g.panes[pi0].a, pi: function () { return pi0; }, fmt: function (v) { return P.fmt(v, prec); } };
    g.tip = null;
    g.onMove = function (prm) { hover(g, prm); };
    try { ch.subscribeCrosshairMove(g.onMove); } catch (e) { }
    rec.destroy = function () { try { ch.unsubscribeCrosshairMove(g.onMove); } catch (e) { } Object.keys(g.tbl).forEach(function (k) { if (g.tbl[k]) g.tbl[k].remove(); }); if (g.tip) g.tip.remove(); g.dead = 1; brandSync(cell); };
    return rec;
  }

  /* ---- the data of each series, put on the chart's own candles by time */
  function render(g, bars) {
    var n = bars.length, sec = g.cell.tfSec(), idx = {}, i, ts = g.ts, N = ts.length, sc = g.sc;
    if (!n) return {};
    var sig = n + ':' + bars[0].t + ':' + bars[n - 1].t + ':' + sec;            /* a price tick changes nothing the script drew */
    if (g.sig === sig && g.vals) { g.bars = bars; return g.vals; }
    g.sig = sig;
    for (i = 0; i < n; i++) idx[bars[i].t] = i;
    var L = new Array(N), R = new Array(n).fill(-1), last = bars[n - 1].t;
    for (i = 0; i < N; i++) { L[i] = idx[ts[i]] != null ? idx[ts[i]] : null; if (L[i] != null) R[L[i]] = i; }
    g.n = n; g.bars = bars; g.L = L; g.R = R; g.sec = sec; g.last = last;
    g.tAt = function (k) { return k < n ? (k >= 0 ? bars[k].t : null) : last + (k - n + 1) * sec; };
    var bc = null;
    g.out.forEach(function (o) {
      var p = o.p;
      if (o.k === 'bc' && !o.e.h) {               /* barcolor(): the chart's own candles in the script's colours */
        bc = bc || new Array(n).fill(null);
        for (var q = 0; q < N; q++) { var li = L[q]; if (li == null) continue; li += p.off | 0; if (li < 0 || li >= n) continue; var c = colAt(g, o, p.cc, q, null); if (c) bc[li] = rgba(c); }
      }
      if (!o.s) return;
      o.s.setData(p.k === 'cd' || p.k === 'br' ? candleData(g, o) : seriesData(g, o));
    });
    Object.keys(g.panes).forEach(function (k) {
      var q = g.panes[k], v = q.hl && q.hl.length ? q.hl[0] : bars[n - 1].c, a = new Array(n);
      for (var j = 0; j < n; j++) a[j] = { time: bars[j].t, value: v };
      q.a.setData(a);
    });
    var vals = {};
    if (bc) Object.defineProperty(vals, '_bc', { value: bc, enumerable: false });
    g.vals = vals;
    return vals;
  }
  function seriesData(g, o) {
    var p = o.p, e = o.e, off = p.off | 0, N = g.ts.length, brk = /br$/.test(e.s) || e.s === 'histogram' || e.s === 'cross' || e.s === 'circles' || e.s === 'columns', from = 0, pts = [], seen = {}, i;
    if (p.sl) { var cnt = 0; for (i = N - 1; i >= 0; i--) { if (num(p.v[i])) cnt++; if (cnt >= p.sl) { from = i; break; } } }
    for (i = from; i < N; i++) {
      var li = g.L[i]; if (li == null) continue;
      var t = g.tAt(li + off); if (t == null || seen[t]) continue; seen[t] = 1;
      var v = p.v[i];
      if (!num(v)) { if (brk) pts.push({ time: t }); continue; }
      var c = colAt(g, o, p.cc, i, p.c || BLUE);
      pts.push({ time: t, value: v, _c: c ? rgba(c) : CLEAR });
    }
    var area = e.s === 'area' || e.s === 'areabr', col = e.s === 'columns';
    for (i = 0; i < pts.length; i++) {
      var q = pts[i]; if (q.value == null) continue;
      /* a line's piece from one bar to the next takes the colour of the bar it ends on, as on TradingView; after the last bar
         before a gap (style_linebr, style_steplinebr, style_areabr) there is no piece at all: the chart library joins the two
         sides of a gap, so that piece is drawn in no colour (Omid Dabbaghchi Mokri) */
      var gap = brk && i + 1 < pts.length && pts[i + 1].value == null, nx = gap ? CLEAR : pts[i + 1] && pts[i + 1].value != null ? pts[i + 1]._c : q._c;
      if (col || e.s === 'histogram' || e.s === 'cross' || e.s === 'circles') q.color = q._c;
      else if (area) { q.topLineColor = nx; q.bottomLineColor = nx; if (gap) q.topFillColor1 = q.topFillColor2 = q.bottomFillColor1 = q.bottomFillColor2 = CLEAR; }
      else q.color = nx;
      if (!p.cc && !gap) delete q.color;
      delete q._c;
    }
    /* a stepped line would still climb from the old level to the new one on the first bar after a gap, in that bar's colour:
       the empty bar before it takes the new level unseen, so nothing is left to climb */
    if (brk && /^step/.test(e.s)) for (i = pts.length - 2; i > 0; i--) if (pts[i].value == null && pts[i + 1].value != null) { pts[i] = { time: pts[i].time, value: pts[i + 1].value, color: CLEAR }; i--; }
    return pts;
  }
  function candleData(g, o) {
    var p = o.p, N = g.ts.length, out = [], seen = {};
    for (var i = 0; i < N; i++) {
      var li = g.L[i]; if (li == null) continue; var t = g.tAt(li); if (t == null || seen[t]) continue; seen[t] = 1;
      if (!num(p.o[i]) || !num(p.h[i]) || !num(p.l[i]) || !num(p.cl[i])) { out.push({ time: t }); continue; }
      var q = { time: t, open: p.o[i], high: p.h[i], low: p.l[i], close: p.cl[i] }, c = colAt(g, o, p.cc, i, p.c || BLUE);
      q.color = c ? rgba(c) : CLEAR;
      if (p.k === 'cd') { var w = colAt(g, o, p.wcc, i, p.wc || p.c || BLUE), b = colAt(g, o, p.bcc, i, p.bc || p.c || BLUE); q.wickColor = w ? rgba(w) : CLEAR; q.borderColor = b ? rgba(b) : CLEAR; }
      out.push(q);
    }
    return out;
  }

  /* ---- the canvas: everything LW has no series for, drawn per pane under, among and over the series */
  /* its letters are drawn with the font of an English page, as on TradingView (see tableEl) (Omid Dabbaghchi Mokri) */
  function Prim(g, k) {
    var self = this; this.req = function () { };
    function view(z) { return { zOrder: function () { return z; }, renderer: function () { return { draw: function (tg) { tg.useMediaCoordinateSpace(function (s) { if (g.dead || !g.bars) return; var cx = s.context, l0 = cx.lang; if (l0 != null) cx.lang = g.sc.lang || 'en'; FACE = faceOf(g.sc); try { paint(g, k, z, cx, s.mediaSize.width, s.mediaSize.height); } catch (e) { } FACE = ''; if (l0 != null) cx.lang = l0; }); } }; } }; }
    var V = [view('bottom'), view('normal'), view('top')];
    this.attached = function (prm) { self.req = prm.requestUpdate || function () { }; };
    this.detached = function () { };
    this.updateAllViews = function () { };
    this.paneViews = function () { return V; };
  }
  function lOf(g, t) {                          /* a time as a position on the chart (fractions between candles) */
    var b = g.bars, n = g.n; if (!num(t) || !n) return null;
    if (t >= g.last) return n - 1 + (t - g.last) / g.sec;
    if (t <= b[0].t) return (t - b[0].t) / g.sec;
    var lo = 0, hi = n - 1; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (b[m].t <= t) lo = m; else hi = m - 1; }
    var nx = b[lo + 1]; return nx && t > b[lo].t ? lo + (t - b[lo].t) / (nx.t - b[lo].t) : lo;
  }
  function paint(g, k, z, ctx, W, H) {
    var ch = g.cell.chart, tsc = ch.timeScale(), q = g.panes[k]; if (!q) return;
    var cs = k === 0 ? g.cell.main : q.a;
    var X = function (l) {                          /* the chart answers only whole bars (a fraction came back as 0: a line stuck at the left edge), so a point between two bars sits between their two x */
      if (l == null || !isFinite(l)) return null; var f0 = Math.floor(l), x0 = tsc.logicalToCoordinate(f0); if (x0 == null || l === f0) return x0;
      var x1 = tsc.logicalToCoordinate(f0 + 1); return x1 == null ? null : x0 + (x1 - x0) * (l - f0);
    }, Y = function (v) { return cs.priceToCoordinate(v); };
    var vr = tsc.getVisibleLogicalRange(); if (!vr) return;
    var bs = tsc.options().barSpacing || 6, lo = Math.floor(vr.from) - 2, hi = Math.ceil(vr.to) + 2;
    var C = { g: g, k: k, ctx: ctx, W: W, H: H, X: X, Y: Y, bs: bs, lo: lo, hi: hi };
    if (z === 'bottom') { if (k === 0) g.hits = g.hits.filter(function (h) { return h.k !== 0; }); else g.hits = g.hits.filter(function (h) { return h.k !== k; }); }
    g.out.forEach(function (o) {
      if (o.e.h || o.pane !== k) return; var p = o.p;
      if (z === 'bottom') { if (p.k === 'bg' && (onPane(p.d) || o.e.f)) bgcolor(C, o); else if (p.k === 'f' && (onPane(p.d) || o.e.f)) fill(C, o); }
      else if (z === 'normal') { if (p.k === 'p' && (onPane(p.d) || o.e.f)) perBar(C, o); }
      else if ((onPane(p.d) || o.e.f)) { if (p.k === 's' || p.k === 'c') shapes(C, o); else if (p.k === 'a') arrows(C, o); }
    });
    if (g.osc && k === 0 && z === 'top') tables(g, 0);
    /* an indicator with its own pane: what its code puts on the price chart (force_overlay) and a strategy's order marks go to
       the price's pane, the rest stays in its own, as on TradingView (Omid Dabbaghchi Mokri) */
    var ov = g.dk !== 0 && k === 0;
    if (k !== g.dk && !ov) return;
    var sc = g.dk !== 0 ? split(g)[ov ? 1 : 0] : g.sc, ds = hid(g);
    if (z === 'bottom' && k === 0 && (I.DEF[g.x.id] || {}).halo) halo(C);
    if (z === 'bottom') { if (sc.LF && !ds.lf) sc.LF.forEach(function (f) { linefill(C, f); }); if (sc.B && !ds.b) sc.B.forEach(function (b) { box(C, b, 1); }); }
    if (z === 'top') {
      if (sc.PL && !ds.pl) sc.PL.forEach(function (p) { poly(C, p); });
      if (sc.B && !ds.b) sc.B.forEach(function (b) { box(C, b, 2); });
      if (sc.G && !ds.g) sc.G.forEach(function (l) { line(C, l); });
      if (sc.TR && !ds.tr) trades(C);
      if (sc.L && !ds.l) sc.L.forEach(function (l) { label(C, l); });
      if (!g.osc && !ov) tables(g, k);
    }
  }
  /* which drawings of an own-pane script belong to the price chart. The server lists them by their levels (FO); a result made before that has
     no list, so there a drawing goes by where it lies: near the price's range and far from everything its own pane plots */
  function split(g) {
    if (g.spl && g.spl.n === g.n) return g.spl.v;
    var sc = g.sc, lo = Infinity, hi = -Infinity, a = Infinity, z = -Infinity, own = {}, up = {}, FO = sc.FO;
    g.bars.forEach(function (b) { if (b.l < lo) lo = b.l; if (b.h > hi) hi = b.h; });
    g.out.forEach(function (o) { if (o.pane === 0 || !/^(p|h)$/.test(o.p.k)) return; (o.p.k === 'h' ? [o.p.y] : o.p.v || []).forEach(function (v) { if (num(v)) { if (v < a) a = v; if (v > z) z = v; } }); });
    var sp = z > a ? z - a : 0;
    function near(p, q) { return p === q || (num(p) && num(q) && Math.abs(p - q) <= Math.max(Math.abs(p), Math.abs(q)) * 2e-5); }
    function onPrice(k, ys, yl) {
      if (FO) return (FO[k] || []).some(function (r) { return yl && yl !== 'pr' ? r[1] === yl : ys.every(function (y, i) { return near(y, r[i]); }); });
      if (yl === 'ab' || yl === 'bl') return true; if (!(z >= a)) return false;
      ys = ys.filter(num); return !!ys.length && ys.every(function (y) { return y >= lo * 0.5 && y <= hi * 2 && (y < a - sp || y > z + sp); });
    }
    Object.keys(sc).forEach(function (k) { own[k] = sc[k]; }); up.TR = sc.TR; own.TR = null;
    [['L', function (q) { return onPrice('L', [q.y], q.yl); }], ['G', function (q) { return onPrice('G', [q.y1, q.y2]); }], ['B', function (q) { return onPrice('B', [q.t, q.b]); }],
      ['LF', function (q) { return onPrice('LF', [q.a.y1, q.a.y2, q.b.y1, q.b.y2]); }], ['PL', function (q) { return onPrice('PL', q.p.map(function (r) { return r[1]; })); }]].forEach(function (e) {
      var A = sc[e[0]]; if (!A) return; up[e[0]] = []; own[e[0]] = []; A.forEach(function (q) { (e[1](q) ? up : own)[e[0]].push(q); });
    });
    g.spl = { n: g.n, v: [own, up] }; return g.spl.v;
  }
  /* the soft glow along the price that Omid asked for on the Mokri strategy (2026-12-24, with a picture of his own chart). Its
     shape and colours are the ones his chart draws, read there from its numbers: from the 3-bar mean of (high + low) / 2 it
     fades out over 2.6 times the 20-bar mean true range, red above the price in a fall, green below it in a rise. The side
     turns when a candle closes outside the range of the 200 candles before it. A picture only: trades and numbers do not
     read it (Omid Dabbaghchi Mokri) */
  function haloData(g) {
    var b = (g.cell && g.cell.bars && g.cell.bars.length ? g.cell.bars : g.bars), n = b.length, key = n + '|' + (n ? b[0].t + '|' + b[n - 1].t : ''), H = g.halo;
    if (!H || H.key !== key) { H = g.halo = { key: key, m: new Float64Array(n), w: new Float64Array(n), d: new Int8Array(n), n: n }; run(0); } else run(n - 1);
    return H;
    function tr(i) { var c = b[i], q = i ? b[i - 1].c : c.c; return Math.max(c.h - c.l, Math.abs(c.h - q), Math.abs(c.l - q)); }
    function run(from) {
      for (var i = Math.max(0, from); i < n; i++) {
        var j, s = 0, c0 = 0; for (j = Math.max(0, i - 2); j <= i; j++) { s += (b[j].h + b[j].l) / 2; c0++; } H.m[i] = s / c0;
        s = 0; c0 = 0; for (j = Math.max(0, i - 19); j <= i; j++) { s += tr(j); c0++; } H.w[i] = 2.6 * s / c0;
        var hi = -Infinity, lo = Infinity; for (j = Math.max(0, i - 200); j < i; j++) { if (b[j].h > hi) hi = b[j].h; if (b[j].l < lo) lo = b[j].l; }
        H.d[i] = i && b[i].c > hi ? 1 : i && b[i].c < lo ? -1 : i ? H.d[i - 1] : 0;
      }
    }
  }
  function halo(C) {
    var ctx = C.ctx, H = haloData(C.g), n = H.n, prev = null, dpr = window.devicePixelRatio || 1;
    var st = Math.max(1, Math.round(2 / Math.max(0.05, C.bs))), a = Math.max(0, Math.floor(C.lo / st) * st), z = Math.min(n - 1, C.hi);
    for (var i = a; ; i += st) {
      if (i > n - 1 && prev && prev.i < n - 1) i = n - 1; if (i > n - 1) break;
      var d = H.d[i], x = C.X(i), y = C.Y(H.m[i]), e = C.Y(H.m[i] - d * H.w[i]);
      if (!d || x == null || y == null || e == null) { prev = null; if (i >= z) break; continue; }
      x = Math.round(x * dpr) / dpr;
      if (prev && prev.d === d && x > prev.x) {
        var gr = ctx.createLinearGradient(0, y, 0, e), c = d > 0 ? '34,227,165' : '255,79,114'; gr.addColorStop(0, 'rgba(' + c + ',.22)'); gr.addColorStop(1, 'rgba(' + c + ',0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(x, y); ctx.lineTo(x, e); ctx.lineTo(prev.x, prev.e); ctx.closePath(); ctx.fill();
      }
      prev = { x: x, y: y, e: e, d: d, i: i }; if (i >= z) break;
    }
  }
  function each(C, o, fn) {                    /* every scene bar that falls on the visible chart, with its x */
    var g = C.g, p = o.p, off = p.off | 0, N = g.ts.length, from = 0;
    if (p.sl) { var cnt = 0; for (var j = N - 1; j >= 0; j--) { var v0 = p.v && p.v[j]; if (v0 != null) cnt++; if (cnt >= p.sl) { from = j; break; } } }
    for (var i = from; i < N; i++) { var li = g.L[i]; if (li == null) continue; li += off; if (li < C.lo || li > C.hi) continue; var x = C.X(li); if (x == null) continue; fn(i, li, x); }
  }
  function bgcolor(C, o) {
    var ctx = C.ctx, w = C.bs, dpr = window.devicePixelRatio || 1, run = null;
    /* neighbours of one colour are one rectangle, on whole screen pixels: see-through colours showed a stripe where two met (Omid Dabbaghchi Mokri) */
    function end() { if (run) { var a = Math.round(run.a * dpr) / dpr, z = Math.round(run.z * dpr) / dpr; ctx.fillStyle = rgba(run.c); ctx.fillRect(a, 0, Math.max(1 / dpr, z - a), C.H); } run = null; }
    each(C, o, function (i, li, x) {
      var c = colAt(C.g, o, o.p.cc, i, null); if (!c) { end(); return; }
      if (run && run.c === c && Math.abs(run.z - (x - w / 2)) < 0.6) { run.z = x + w / 2; return; }
      end(); run = { c: c, a: x - w / 2, z: x + w / 2 };
    });
    end();
  }
  function valOf(C, o, i) { var p = o.p; return p.k === 'h' ? p.y : p.v ? p.v[i] : null; }
  function fill(C, o) {
    var g = C.g, p = o.p, A1 = g.out[p.a], B1 = g.out[p.b]; if (!A1 || !B1) return;
    var ctx = C.ctx, hA = A1.p.k === 'h', hB = B1.p.k === 'h';
    if (hA && hB) {                             /* between two hlines: the whole width */
      var y1 = C.Y(A1.p.y), y2 = C.Y(B1.p.y), c0 = o.e.mc(p.c || '#2962ff1a'); if (y1 == null || y2 == null || !c0) return;
      ctx.fillStyle = rgba(c0); ctx.fillRect(0, Math.min(y1, y2), C.W, Math.abs(y2 - y1)); return;
    }
    var off = (hA ? B1 : A1).p.off | 0, N = g.ts.length, prev = null;
    for (var i = 0; i < N; i++) {
      var li = g.L[i]; if (li == null) { continue; } li += off;
      var va = valOf(C, A1, i), vb = valOf(C, B1, i);
      if (!num(va) || !num(vb)) { if (!p.fg) prev = null; continue; }
      var x = C.X(li), ya = C.Y(va), yb = C.Y(vb); if (x == null || ya == null || yb == null) { prev = null; continue; }
      if (prev && li >= C.lo && prev.li <= C.hi) {
        ctx.beginPath(); ctx.moveTo(prev.x, prev.ya); ctx.lineTo(x, ya); ctx.lineTo(x, yb); ctx.lineTo(prev.x, prev.yb); ctx.closePath();
        if (p.tv || p.bv) {
          var tv = p.tv && p.tv[i], bv = p.bv && p.bv[i], tc = colAt(g, o, p.tc, i, null), bcl = colAt(g, o, p.bcl, i, null);
          if (num(tv) && num(bv) && (tc || bcl)) { var yt = C.Y(tv), yb2 = C.Y(bv); if (yt != null && yb2 != null && yt !== yb2) { var gr = ctx.createLinearGradient(0, yt, 0, yb2); gr.addColorStop(0, rgba(tc || bcl)); gr.addColorStop(1, rgba(bcl || tc)); ctx.fillStyle = gr; ctx.fill(); } }
        } else { var c = colAt(g, o, p.cc, i, p.c || '#2962ff1a'); if (c) { ctx.fillStyle = rgba(c); ctx.fill(); } }
      }
      prev = { x: x, ya: ya, yb: yb, li: li };
    }
  }
  function perBar(C, o) {                       /* plot.style_histogram, _cross, _circles and the diamonds of _stepline_diamond */
    var s = o.e.s; if (s !== 'histogram' && s !== 'cross' && s !== 'circles' && s !== 'stepline_diamond') return;
    var g = C.g, p = o.p, ctx = C.ctx, w = Math.max(1, o.e.w), y0 = C.Y(num(p.hb) ? p.hb : 0);
    /* circles stay small beside their neighbours, as on TradingView: at the usual zoom a row of them reads as a fine
       dotted level, not a string of beads (Omid, Dec 20; Omid Dabbaghchi Mokri) */
    var cr = Math.max(1, Math.min(w * 0.75 + 0.5, (C.bs || 6) * 0.22));
    each(C, o, function (i, li, x) {
      var v = p.v[i]; if (!num(v)) return; var y = C.Y(v); if (y == null) return;
      var c = colAt(g, o, p.cc, i, p.c || BLUE); if (!c) return; c = rgba(c);
      if (s === 'histogram') { if (y0 == null) return; ctx.fillStyle = c; ctx.fillRect(Math.round(x - w / 2), Math.min(y, y0), w, Math.max(1, Math.abs(y0 - y))); }
      else if (s === 'circles') { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, cr, 0, 6.2832); ctx.fill(); }
      else if (s === 'cross') { var r = w * 2 + 2; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke(); }
      else { var d = w + 2; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y - d); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d); ctx.lineTo(x - d, y); ctx.closePath(); ctx.fill(); }
    });
  }
  /* plotshape and plotchar: the shape (or character) at its place, with its text */
  function shapeSize(C, sz) { var k = String(sz || 'auto').replace(/^size_/, ''); return SHP[k] || Math.max(6, Math.min(16, C.bs * 0.8)); }
  function drawShape(ctx, sh, x, y, s, c, up) {
    var r = s / 2; ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s / 7);
    sh = String(sh || 'xcross').replace(/^shape_|^style_/, '');
    ctx.beginPath();
    switch (sh) {
      case 'triangle_up': case 'triangleup': ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r); ctx.lineTo(x - r, y + r); ctx.closePath(); ctx.fill(); break;
      case 'triangle_down': case 'triangledown': ctx.moveTo(x, y + r); ctx.lineTo(x + r, y - r); ctx.lineTo(x - r, y - r); ctx.closePath(); ctx.fill(); break;
      case 'circle': ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); break;
      case 'square': ctx.fillRect(x - r, y - r, s, s); break;
      case 'diamond': ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); break;
      case 'arrow_up': case 'arrowup': ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x + r / 2.5, y); ctx.lineTo(x + r / 2.5, y + r); ctx.lineTo(x - r / 2.5, y + r); ctx.lineTo(x - r / 2.5, y); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); break;
      case 'arrow_down': case 'arrowdown': ctx.moveTo(x, y + r); ctx.lineTo(x + r, y); ctx.lineTo(x + r / 2.5, y); ctx.lineTo(x + r / 2.5, y - r); ctx.lineTo(x - r / 2.5, y - r); ctx.lineTo(x - r / 2.5, y); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); break;
      case 'flag': ctx.fillRect(x - r, y - r, Math.max(1, s / 8), s); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y - r / 2); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); break;
      case 'label_up': case 'labelup': ctx.moveTo(x, y - r); ctx.lineTo(x + r / 2, y - r / 3); ctx.lineTo(x + r, y - r / 3); ctx.lineTo(x + r, y + r); ctx.lineTo(x - r, y + r); ctx.lineTo(x - r, y - r / 3); ctx.lineTo(x - r / 2, y - r / 3); ctx.closePath(); ctx.fill(); break;
      case 'label_down': case 'labeldown': ctx.moveTo(x, y + r); ctx.lineTo(x + r / 2, y + r / 3); ctx.lineTo(x + r, y + r / 3); ctx.lineTo(x + r, y - r); ctx.lineTo(x - r, y - r); ctx.lineTo(x - r, y + r / 3); ctx.lineTo(x - r / 2, y + r / 3); ctx.closePath(); ctx.fill(); break;
      case 'cross': ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke(); break;
      default: ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke();      /* xcross */
    }
  }
  function textBlock(ctx, txt, x, y, font, color, align, base) {
    var ln = String(txt).split('\n'), lh = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)[1]) * 1.25;
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'ltr';
    var y0 = base === 'top' ? y + lh / 2 : base === 'bottom' ? y - lh * (ln.length - 0.5) : y - lh * (ln.length - 1) / 2;
    ln.forEach(function (s, i) { ctx.fillText(s, x, y0 + i * lh); });
    return lh * ln.length;
  }
  function shapes(C, o) {
    var g = C.g, p = o.p, ctx = C.ctx, loc = String(p.loc || 'abovebar').toLowerCase(), s = shapeSize(C, p.sz), gap = 3;
    each(C, o, function (i, li, x) {
      var v = p.v[i]; if (v == null) return;
      var c = colAt(g, o, p.cc, i, p.c || BLUE); if (!c) return;
      var b = g.bars[Math.max(0, Math.min(g.n - 1, Math.round(li - (p.off | 0) + (p.off | 0))))] || g.bars[g.n - 1], y, below;
      if (/above/.test(loc)) { y = C.Y(b.h); if (y == null) return; y -= gap + s / 2; below = false; }
      else if (/below/.test(loc)) { y = C.Y(b.l); if (y == null) return; y += gap + s / 2; below = true; }
      else if (/top/.test(loc)) { y = gap + s / 2; below = true; }
      else if (/bottom/.test(loc)) { y = C.H - gap - s / 2; below = false; }
      else { y = C.Y(v); if (y == null) return; below = false; }
      if (p.k === 'c') { ctx.font = Math.round(s * 1.15) + 'px sans-serif'; ctx.fillStyle = rgba(c); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.ch || '★', x, y); }
      else drawShape(ctx, p.sh, x, y, s, rgba(c), below);
      var tx = p.txs ? p.txs[i] : p.tx; if (!tx) return;
      var tcl = colAt(g, o, p.tcc, i, p.tc || p.c || BLUE); if (!tcl) return;
      textBlock(ctx, tx, x, below ? y + s / 2 + 3 : y - s / 2 - 3, fontOf('small'), rgba(tcl), 'center', below ? 'top' : 'bottom');
    });
  }
  function arrows(C, o) {                       /* plotarrow: up below the candle, down above it, longer for larger values */
    var g = C.g, p = o.p, ctx = C.ctx, mx = 0, mn = p.mn || 5, MX = p.mx || 100, w = Math.max(3, Math.min(12, C.bs * 0.7));
    each(C, o, function (i) { var v = p.v[i]; if (num(v) && Math.abs(v) > mx) mx = Math.abs(v); });
    if (!mx) return;
    each(C, o, function (i, li, x) {
      var v = p.v[i]; if (!num(v) || !v) return;
      var up = v > 0, c = o.e.mc(up ? p.cu || '#4caf50ff' : p.cd || '#ff5252ff'), b = g.bars[Math.max(0, Math.min(g.n - 1, Math.round(li)))]; if (!b) return;
      var len = mn + (MX - mn) * Math.abs(v) / mx, y0 = C.Y(up ? b.l : b.h); if (y0 == null) return;
      y0 += up ? 3 : -3; var y1 = up ? y0 + len : y0 - len, hd = Math.min(len, w * 1.2);
      ctx.fillStyle = rgba(c); ctx.strokeStyle = rgba(c); ctx.lineWidth = Math.max(1, w / 3);
      ctx.beginPath(); ctx.moveTo(x, up ? y0 + hd : y0 - hd); ctx.lineTo(x, y1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + w / 2, up ? y0 + hd : y0 - hd); ctx.lineTo(x - w / 2, up ? y0 + hd : y0 - hd); ctx.closePath(); ctx.fill();
    });
  }
  /* ---- the script's drawings */
  function pt(C, t, y) { var l = lOf(C.g, t); if (l == null) return null; var x = C.X(l), yy = C.Y(y); return x == null || yy == null ? null : [x, yy]; }
  function extend(a, b, ex, W, H) {
    var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy); if (!L) return [a, b];
    var k = (W + H) * 4 / L, A1 = a, B1 = b;
    if (ex === 'r' || ex === 'b') B1 = [b[0] + dx * k, b[1] + dy * k];
    if (ex === 'l' || ex === 'b') A1 = [a[0] - dx * k, a[1] - dy * k];
    return [A1, B1];
  }
  function arrowHead(ctx, a, b, w) { var ang = Math.atan2(b[1] - a[1], b[0] - a[0]), s = 6 + w * 2; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - s * Math.cos(ang - 0.45), b[1] - s * Math.sin(ang - 0.45)); ctx.lineTo(b[0] - s * Math.cos(ang + 0.45), b[1] - s * Math.sin(ang + 0.45)); ctx.closePath(); ctx.fill(); }
  function line(C, l) {
    var a = pt(C, l.x1, l.y1), b = pt(C, l.x2, l.y2); if (!a || !b) return;
    var e = extend(a, b, l.ex, C.W, C.H), ctx = C.ctx, w = l.w || 1, c = rgba(C.g.ps.dc && C.g.ps.dc[l.c] || l.c || BLUE), st = l.st || '';
    if (w === 2 && (I.DEF[C.g.x.id] || {}).halo && !/^#ffffff/i.test(l.c || '')) w = 1;      /* its trend lines are fine ones, as in his picture; the white entry levels stay */
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = w; ctx.setLineDash(dash(st, w));
    ctx.beginPath(); ctx.moveTo(e[0][0], e[0][1]); ctx.lineTo(e[1][0], e[1][1]); ctx.stroke(); ctx.setLineDash([]);
    if (/arrow_right|arrow_both/.test(st)) arrowHead(ctx, a, b, w);
    if (/arrow_left|arrow_both/.test(st)) arrowHead(ctx, b, a, w);
  }
  function linefill(C, f) {
    var a1 = pt(C, f.a.x1, f.a.y1), a2 = pt(C, f.a.x2, f.a.y2), b1 = pt(C, f.b.x1, f.b.y1), b2 = pt(C, f.b.x2, f.b.y2); if (!a1 || !a2 || !b1 || !b2) return;
    var ea = extend(a1, a2, f.a.ex, C.W, C.H), eb = extend(b1, b2, f.b.ex, C.W, C.H), ctx = C.ctx;
    ctx.fillStyle = rgba(f.c || '#2962ff33'); ctx.beginPath(); ctx.moveTo(ea[0][0], ea[0][1]); ctx.lineTo(ea[1][0], ea[1][1]); ctx.lineTo(eb[1][0], eb[1][1]); ctx.lineTo(eb[0][0], eb[0][1]); ctx.closePath(); ctx.fill();
  }
  function wrapText(ctx, s, maxW) {
    var out = []; String(s).split('\n').forEach(function (par) {
      var words = par.split(' '), cur = '';
      words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; });
      out.push(cur);
    });
    return out.join('\n');
  }
  /* a box whose border has no colour (na) has no border on TradingView; Omid's own scripts say na where they want none. A blue
     frame was drawn there instead (Omid Dabbaghchi Mokri, 2026-12-28) */
  function bdr(g) { return g && g.x && /^our_/.test(g.x.id || '') ? '#00000000' : BLUE; }
  function box(C, b, pass) {
    var lft = lOf(C.g, b.l), rgt = lOf(C.g, b.r); if (lft == null || rgt == null) return;
    var x1 = C.X(lft), x2 = C.X(rgt), y1 = C.Y(b.t), y2 = C.Y(b.b); if (x1 == null || x2 == null || y1 == null || y2 == null) return;
    if (b.ex === 'r' || b.ex === 'b') x2 = Math.max(x1, x2) < C.W ? C.W + 10 : x2;
    if (b.ex === 'l' || b.ex === 'b') x1 = -10;
    var ctx = C.ctx, X0 = Math.min(x1, x2), Y0 = Math.min(y1, y2), Wd = Math.abs(x2 - x1), Hd = Math.abs(y2 - y1);
    if (pass === 1) { var bg = rgba(b.bg || '#2962ff33'); if (bg) { ctx.fillStyle = bg; ctx.fillRect(X0, Y0, Wd, Hd); } return; }
    var bw = num(b.bw) ? b.bw : 1;
    if (bw > 0) { ctx.strokeStyle = rgba(b.bc || bdr(C.g)) || CLEAR; ctx.lineWidth = bw; ctx.setLineDash(dash(b.bs, bw)); ctx.strokeRect(X0, Y0, Wd, Hd); ctx.setLineDash([]); }
    if (!b.tx) return;
    var ts = String(b.ts || 'auto'), font = fontOf(ts === 'auto' ? 'normal' : ts, b.ff, b.fm);
    if (/^\d+$/.test(ts)) font = font.replace(/\d+px/, ts + 'px');
    ctx.save(); ctx.beginPath(); ctx.rect(X0, Y0, Wd, Hd); ctx.clip(); ctx.font = font;
    var tx = /auto/.test(b.tw || '') ? wrapText(ctx, b.tx, Math.max(10, Wd - 6)) : b.tx;
    if (ts === 'auto') { var lines = tx.split('\n'), mw = Math.max.apply(null, lines.map(function (s) { return ctx.measureText(s).width; })) || 1, f = Math.max(6, Math.min(40, 13 * Math.min((Wd - 6) / mw, (Hd - 4) / (lines.length * 16)))); font = font.replace(/\d+px/, Math.floor(f) + 'px'); }
    var ha = String(b.th || 'center'), va = String(b.tv || 'center');
    var tx0 = /left/.test(ha) ? X0 + 3 : /right/.test(ha) ? X0 + Wd - 3 : X0 + Wd / 2, ty0 = /top/.test(va) ? Y0 + 2 : /bottom/.test(va) ? Y0 + Hd - 2 : Y0 + Hd / 2;
    textBlock(ctx, tx, tx0, ty0, font, rgba(b.tc || '#000000ff'), /left/.test(ha) ? 'left' : /right/.test(ha) ? 'right' : 'center', /top/.test(va) ? 'top' : /bottom/.test(va) ? 'bottom' : 'mid');
    ctx.restore();
  }
  function catmull(ctx, P2, closed) {
    var n = P2.length; ctx.moveTo(P2[0][0], P2[0][1]);
    for (var i = 0; i < (closed ? n : n - 1); i++) {
      var p0 = P2[(i - 1 + n) % n], p1 = P2[i], p2 = P2[(i + 1) % n], p3 = P2[(i + 2) % n];
      if (!closed) { if (i === 0) p0 = p1; if (i + 2 >= n) p3 = p2; }
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
  }
  function poly(C, pl) {
    var P2 = []; pl.p.forEach(function (q) { var a = pt(C, q[0], q[1]); if (a) P2.push(a); }); if (P2.length < 2) return;
    var ctx = C.ctx, w = pl.w || 1; ctx.beginPath();
    if (pl.cv) catmull(ctx, P2, pl.cl); else { ctx.moveTo(P2[0][0], P2[0][1]); for (var i = 1; i < P2.length; i++) ctx.lineTo(P2[i][0], P2[i][1]); }
    if (pl.cl) ctx.closePath();
    if (pl.fc) { ctx.fillStyle = rgba(pl.fc); ctx.fill(); }
    ctx.strokeStyle = rgba(pl.c || BLUE) || CLEAR; ctx.lineWidth = w; ctx.setLineDash(dash(pl.st, w)); ctx.stroke(); ctx.setLineDash([]);
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); }
  var NOBG = /^Price \| Volume \| Volume Distribution %$/;
  function label(C, z) {
    var g = C.g, ctx = C.ctx, l = lOf(g, z.x); if (l == null) return;
    var ax = C.X(l); if (ax == null || ax < -400 || ax > C.W + 400) return;
    var st = String(z.st || 'style_label_down').replace(/^style_/, ''), yl = z.yl || 'pr', ay;
    var bi = g.bars[Math.max(0, Math.min(g.n - 1, Math.round(l)))];
    if (yl === 'ab') { st = /label/.test(st) || st === 'none' ? (st === 'none' ? st : 'label_down') : st; ay = C.Y(bi.h); }
    else if (yl === 'bl') { st = /label/.test(st) ? 'label_up' : st; ay = C.Y(bi.l); }
    else ay = C.Y(z.y);
    if (ay == null) return;
    var font = fontOf(z.sz || 'normal', z.ff, z.fm), lh = fpx(z.sz || 'normal') * 1.25, txt = z.tx || '', lines = txt ? txt.split('\n') : [];
    ctx.font = font;
    var tw = lines.length ? Math.max.apply(null, lines.map(function (s) { return ctx.measureText(s).width; })) : 0, th = lines.length * lh;
    var bg = rgba(z.c || BLUE) || CLEAR, fg = rgba(z.tc || '#ffffffff') || CLEAR, padX = 6, padY = 3, pw = 6;
    /* Omid's own rule for /market (2026-12-20, «بک گراند رو بردار»): Kurdistan Eagle's level labels
       («Price | Volume | Volume Distribution %») are drawn as text alone, with no box behind them (Omid Dabbaghchi Mokri) */
    if (NOBG.test(z.tt || '') && (I.DEF[C.g.x.id] || {}).ours) bg = CLEAR;
    var bw = tw + padX * 2, bh = Math.max(th + padY * 2, lh + padY * 2), ta = /left/.test(z.ta || '') ? 'left' : /right/.test(z.ta || '') ? 'right' : 'center';
    var rx, ry, hit;
    function body(x0, y0) {
      ctx.fillStyle = bg; ctx.beginPath(); roundRect(ctx, x0, y0, bw, bh, 2); ctx.fill();
      if (txt) textBlock(ctx, txt, ta === 'left' ? x0 + padX : ta === 'right' ? x0 + bw - padX : x0 + bw / 2, y0 + bh / 2, font, fg, ta, 'mid');
      hit = [x0, y0, x0 + bw, y0 + bh];
    }
    function tri(a, b, c) { ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); ctx.fill(); }
    if (st === 'label_down') { rx = ax - bw / 2; ry = ay - pw - bh; body(rx, ry); tri([ax - pw, ry + bh - 0.5], [ax + pw, ry + bh - 0.5], [ax, ay]); }
    else if (st === 'label_up') { rx = ax - bw / 2; ry = ay + pw; body(rx, ry); tri([ax - pw, ry + 0.5], [ax + pw, ry + 0.5], [ax, ay]); }
    else if (st === 'label_left') { rx = ax + pw; ry = ay - bh / 2; body(rx, ry); tri([rx + 0.5, ay - pw], [rx + 0.5, ay + pw], [ax, ay]); }
    else if (st === 'label_right') { rx = ax - pw - bw; ry = ay - bh / 2; body(rx, ry); tri([rx + bw - 0.5, ay - pw], [rx + bw - 0.5, ay + pw], [ax, ay]); }
    else if (st === 'label_center') { body(ax - bw / 2, ay - bh / 2); }
    else if (st === 'label_upper_left') { body(ax + pw * 0.7, ay + pw * 0.7); tri([ax, ay], [ax + pw * 2, ay + pw * 0.7 + 0.5], [ax + pw * 0.7 + 0.5, ay + pw * 2]); }
    else if (st === 'label_upper_right') { body(ax - pw * 0.7 - bw, ay + pw * 0.7); tri([ax, ay], [ax - pw * 2, ay + pw * 0.7 + 0.5], [ax - pw * 0.7 - 0.5, ay + pw * 2]); }
    else if (st === 'label_lower_left') { body(ax + pw * 0.7, ay - pw * 0.7 - bh); tri([ax, ay], [ax + pw * 2, ay - pw * 0.7 - 0.5], [ax + pw * 0.7 + 0.5, ay - pw * 2]); }
    else if (st === 'label_lower_right') { body(ax - pw * 0.7 - bw, ay - pw * 0.7 - bh); tri([ax, ay], [ax - pw * 2, ay - pw * 0.7 - 0.5], [ax - pw * 0.7 - 0.5, ay - pw * 2]); }
    else if (st === 'none' || st === 'text_outline') {
      if (st === 'text_outline') { ctx.font = font; ctx.lineWidth = 3; ctx.strokeStyle = bg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; lines.forEach(function (s, i) { ctx.strokeText(s, ax, ay - th / 2 + lh * (i + 0.5)); }); }
      textBlock(ctx, txt, ax, ay, font, fg, 'center', 'mid'); hit = [ax - tw / 2, ay - th / 2, ax + tw / 2, ay + th / 2];
    } else {                                   /* the shape styles: the shape at the point, the text above it */
      var s = shapeSize(C, z.sz === 'auto' || !z.sz ? 'small' : z.sz); drawShape(ctx, st, ax, ay, s, bg);
      if (txt) textBlock(ctx, txt, ax, ay - s / 2 - 3, font, fg === CLEAR ? bg : rgba(z.tc || z.c || BLUE), 'center', 'bottom');
      hit = [ax - s / 2, ay - s / 2, ax + s / 2, ay + s / 2];
    }
    if (z.tt && hit) g.hits.push({ k: C.k, r: hit, tt: z.tt });
  }
  /* strategy orders as TradingView draws them (shapes, sizes and colours measured there on its own canvas, 2026-12-24): an arrow
     with a shaft, buys below the candle and sells above it; a long entry is blue, a short entry red, an exit magenta with a
     small bar at the arrow's tip. Beside it stand the order's comment (its name when it has none) and its size, in the chart's
     grey. A small triangle marks the price: at the candle's left for a buy, at its right for a sell. One order is one mark
     with its whole size, and orders on the same candle stand one after the other, away from the price
     (Omid Dabbaghchi Mokri) */
  function trades(C) {
    var g = C.g, ctx = C.ctx, font = '12px -apple-system,BlinkMacSystemFont,"Trebuchet MS",Roboto,Ubuntu,sans-serif', O = {}, L = [], P = {}, at = {};
    var dpr = window.devicePixelRatio || 1, half = Math.max(1, C.bs * 0.4), ink = document.querySelector('.pm-light') ? '#4a4a4a' : '#b8b8b8';
    function px(v) { return Math.round(v * dpr) / dpr; }
    function ord(l, buy, out, nm, q, pr) {
      if (l < C.lo || l > C.hi) return;
      var k = Math.round(l) + '|' + (buy ? 1 : 0) + '|' + (out ? 1 : 0) + '|' + nm, o = O[k];
      if (!o) { o = O[k] = { l: l, buy: buy, nm: nm, q: 0, out: out, c: out ? '#d500f9' : buy ? '#2962ff' : '#ff1744' }; L.push(o); }
      o.q += Math.abs(q);
      if (num(pr)) P[Math.round(l) + '|' + (buy ? 1 : 0) + '|' + pr] = [l, !buy, pr, o.c];
    }
    g.sc.TR.forEach(function (tr) {
      var long = tr.q > 0, e = lOf(g, tr.et); if (e == null) return;
      ord(e, long, false, String(tr.ec || tr.ei || ''), tr.q, tr.ep);
      var ex = tr.xt != null ? lOf(g, tr.xt) : null; if (ex != null) ord(ex, !long, true, String(tr.xc || tr.xi || ''), tr.q, tr.xp);
    });
    Object.keys(P).forEach(function (k) {
      var a = P[k], x = C.X(a[0]), y = C.Y(a[2]); if (x == null || y == null) return;
      var d = a[1] ? 1 : -1, x0 = px(x + d * half), y0 = px(y); ctx.fillStyle = a[3];
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + d * 5.5, y0 - 5); ctx.lineTo(x0 + d * 5.5, y0 + 5); ctx.closePath(); ctx.fill();
    });
    L.forEach(function (o) {
      var x = C.X(o.l), b = g.bars[Math.max(0, Math.min(g.n - 1, Math.round(o.l)))]; if (x == null || !b) return;
      var y = C.Y(o.buy ? b.l : b.h); if (y == null) return;
      var d = o.buy ? 1 : -1, k = Math.round(o.l) + '|' + d; x = px(x); y = px(y + d * (15 + (at[k] || 0)));
      ctx.fillStyle = o.c;
      if (o.out) { ctx.fillRect(x - 6, d > 0 ? y : y - 2, 12, 2); y += d * 3; }
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 5, y + d * 5.5); ctx.lineTo(x - 5, y + d * 5.5); ctx.closePath(); ctx.fill();
      ctx.fillRect(x - 1.5, d > 0 ? y + 4.5 : y - 16, 3, 11.5);
      if (o.nm) textBlock(ctx, o.nm, x, y + d * 30, font, ink, 'center', 'mid');
      textBlock(ctx, (o.buy ? '+' : '-') + (+o.q.toPrecision(10)), x, y + d * (o.nm ? 45.6 : 30), font, ink, 'center', 'mid');
      at[k] = (at[k] || 0) + (o.nm ? 58 : 42);
    });
  }
  /* tables: real HTML on top of the pane, at the script's position, with merged cells, sizes and colours */
  var POS = { top_left: [0, 0], top_center: [1, 0], top_right: [2, 0], middle_left: [0, 1], middle_center: [1, 1], middle_right: [2, 1], bottom_left: [0, 2], bottom_center: [1, 2], bottom_right: [2, 2] };
  function tables(g, k) {
    if (g.tblRaf) return;
    g.tblRaf = requestAnimationFrame(function () { g.tblRaf = 0; if (!g.dead) placeTables(g, k); });
  }
  function placeTables(g, k) {
    var sc = g.sc, ds = hid(g), host = g.cell.box, pn = g.cell.chart.panes()[k], pe = pn && pn.getHTMLElement && pn.getHTMLElement();
    var wrap = g.tbl[k];
    if (!sc.T || ds.t || !pe || !host) { if (wrap) wrap.hidden = true; return; }
    /* Mokri Strategy's panel stands beside the chart, never on the candles (mokridash.js, Omid Dabbaghchi Mokri) */
    if (P.MDash && P.MDash.takes(g)) { if (wrap) wrap.hidden = true; return; }
    if (!wrap) {
      wrap = g.tbl[k] = document.createElement('div'); wrap.className = 'pm-ptbl'; host.appendChild(wrap);
      var sig0 = '';
      sc.T.forEach(function (t) { wrap.appendChild(tableEl(t, g.cell.cfg && g.cell.cfg.sym, sc.lang)); });
      wrap._sig = sig0;
      brandSync(g.cell);
    }
    wrap.hidden = false;
    var hr = host.getBoundingClientRect(), cw = plotRect(pe);
    wrap.style.left = (cw.left - hr.left) + 'px'; wrap.style.top = (cw.top - hr.top) + 'px'; wrap.style.width = cw.width + 'px'; wrap.style.height = cw.height + 'px';
    /* table.cell(width=, height=) are per cent of the pane, not of the table (Omid Dabbaghchi Mokri) */
    var ws = Math.round(cw.width) + 'x' + Math.round(cw.height);
    if (wrap._ws !== ws) { wrap._ws = ws; Array.prototype.forEach.call(wrap.querySelectorAll('td[data-w],td[data-h]'), function (e) { var w = +e.getAttribute('data-w'), h = +e.getAttribute('data-h'); e.style.boxSizing = 'border-box'; if (w > 0) { e.style.width = e.style.minWidth = Math.round(w * cw.width / 100) + 'px'; } if (h > 0) e.style.height = Math.round(h * cw.height / 100) + 'px'; }); }
  }
  /* Omid's rule (2026-12-20): with several of his scripts on one chart, their signature (Digital Gold ❤ ₿itcoin ❤,
     In Crypto We Trust, «symbol | Coin_Kurd | timeframe») shows once, from the first of them on the chart; every other
     cell each script draws stays as it is (Omid Dabbaghchi Mokri) */
  var BRAND = /Coin_Kurd|Digital Gold|In Crypto We Trust/i;
  function hasBrand(g) {
    if (g.brand == null) g.brand = !!(g.sc.T || []).some(function (t) { return (t.cells || []).some(function (c) { return BRAND.test(c.tx || ''); }); });
    return g.brand;
  }
  function brandSync(cell) {
    var all = cell && cell.series ? Object.keys(cell.series).map(function (u) { return cell.series[u] && cell.series[u].pine; }) : [], owner = null;
    all.forEach(function (g) { if (!owner && g && !g.dead && !hid(g).t && hasBrand(g)) owner = g; });
    var seen = {};                                       /* the same words twice from the one shown are shown once too */
    all.forEach(function (g) {
      if (!g || g.dead) return;
      Object.keys(g.tbl).forEach(function (k) { var w = g.tbl[k]; if (w) Array.prototype.forEach.call(w.querySelectorAll('[data-brand]'), function (e) { var tx = e.textContent.replace(/\s+/g, ' ').trim(), on = g === owner && !seen[tx]; if (on) seen[tx] = 1; e.style.display = on ? '' : 'none'; }); });
    });
  }
  /* the pane's plotting area: its widest canvas, not a left price scale beside it (Omid Dabbaghchi Mokri) */
  function plotRect(pe) {
    var best = null, bw = -1; Array.prototype.forEach.call(pe.querySelectorAll('canvas'), function (c) { var q = c.getBoundingClientRect(); if (q.width > bw) { bw = q.width; best = q; } });
    return best || pe.getBoundingClientRect();
  }
  /* the signature «symbol | Coin_Kurd | timeframe» names the market as TradingView's syminfo.ticker does: the engine
     calls a Bitstamp pair by its Binance name and keeps its own keys (GM_FNG, IR_…) (Omid Dabbaghchi Mokri) */
  function tvTick(tx, sym) {
    if (!sym || !/\|\s*Coin_Kurd/.test(tx)) return tx;
    var m = /^([A-Z0-9]{1,12})_BS$/.exec(sym), t = m ? m[1] + 'USD' : /^(GM|IR)_./.test(sym) ? sym.slice(3) : '';
    return t ? tx.replace(/^(\s*)[A-Za-z0-9_.:!]+(?=\s*\|\s*Coin_Kurd)/, function (x, sp) { return sp + t; }) : tx;
  }
  function tableEl(t, sym, lg) {
    FACE = faceOf({ lang: lg }); try { return tableEl0(t, sym, lg); } finally { FACE = ''; }
  }
  function tableEl0(t, sym, lg) {
    var p = POS[String(t.pos || 'top_right').replace(/^position_/, '')] || POS.top_right;
    var el = document.createElement('table'); el.className = 'pm-ptb'; el.setAttribute('dir', 'ltr');
    /* TradingView's page is English, so its Persian and Kurdish letters come from the browser's font for English pages; on our
       Persian page the browser took another, wider font (339 px against 328 there) (Omid Dabbaghchi Mokri) */
    el.setAttribute('lang', lg || 'en');
    el.style.cssText = 'position:absolute;border-collapse:separate;border-spacing:' + (t.bw ? t.bw : 0) + 'px;' + (t.bg ? 'background:' + rgba(t.bg) + ';' : '') + (t.fw ? 'outline:' + t.fw + 'px solid ' + (rgba(t.fc || '#00000000') || 'transparent') + ';outline-offset:-' + t.fw + 'px;' : '') +
      (t.bw ? 'background-color:' + (rgba(t.bc || '#00000000') || 'transparent') + ';' : '') +
      (p[0] === 0 ? 'left:10px;' : p[0] === 2 ? 'right:10px;' : 'left:50%;') + (p[1] === 0 ? 'top:10px;' : p[1] === 2 ? 'bottom:10px;' : 'top:50%;') + (p[0] === 1 || p[1] === 1 ? 'transform:translate(' + (p[0] === 1 ? '-50%' : '0') + ',' + (p[1] === 1 ? '-50%' : '0') + ');' : '');
    var by = {}, mx = { r: (t.nr | 0) || 1, c: (t.nc | 0) || 1 }, cover = {};
    t.cells.forEach(function (c) { by[c.r + ',' + c.c] = c; mx.r = Math.max(mx.r, c.r + 1); mx.c = Math.max(mx.c, c.c + 1); if (c.mc != null || c.mr != null) for (var rr = c.r; rr <= (c.mr != null ? c.mr : c.r); rr++) for (var cc = c.c; cc <= (c.mc != null ? c.mc : c.c); cc++) if (rr !== c.r || cc !== c.c) cover[rr + ',' + cc] = 1; });
    /* rows and columns with no cell at all take no room, as on TradingView */
    var rowsOn = {}, colsOn = {}; t.cells.forEach(function (c) { rowsOn[c.r] = 1; colsOn[c.c] = 1; });
    var tb = document.createElement('tbody'); el.appendChild(tb);
    /* a row (or a whole table) that holds only the signature is marked, so it can show once on the chart */
    var rowB = {}, rowO = {}; t.cells.forEach(function (c) { if (!c.tx) return; if (BRAND.test(c.tx)) rowB[c.r] = 1; else rowO[c.r] = 1; });
    var allB = Object.keys(rowB).length && !Object.keys(rowO).length; if (allB) el.setAttribute('data-brand', '1');
    for (var r = 0; r < mx.r; r++) {
      if (!rowsOn[r]) continue;
      var tr = document.createElement('tr'); tb.appendChild(tr); if (!allB && rowB[r] && !rowO[r]) tr.setAttribute('data-brand', '1');
      for (var c = 0; c < mx.c; c++) {
        if (!colsOn[c] || cover[r + ',' + c]) continue;
        var z = by[r + ',' + c], td = document.createElement('td');
        if (z) {
          td.textContent = tvTick(z.tx || '', sym);
          if (z.mc != null && z.mc > c) td.colSpan = z.mc - c + 1;
          if (z.mr != null && z.mr > r) td.rowSpan = z.mr - r + 1;
          var bg = z.bg ? rgba(z.bg) : t.bg ? rgba(t.bg) : 'transparent';
          /* Sorani is read from the right whatever the first sign is: an emoji or RSI before it does not turn the line round */
          td.setAttribute('dir', lg === 'ckb' && /[\u0621-\u06D5]/.test(z.tx || '') ? 'rtl' : dirOf(z.tx));
          /* a size given as a number: TradingView's cell is the text's own height with a third of it (2 px at least) around it
             (measured there: 1 → 5 px, 12 → 20, 14 → 24, 20 → 34 high) (Omid Dabbaghchi Mokri) */
          var nts = /^\d{1,3}(\.\d+)?$/.test(String(z.ts)) && +z.ts > 0 ? fpx(z.ts) : 0, pd = nts ? Math.max(2, Math.round(nts / 3)) : 0;
          if (nts && !z.tx) td.textContent = '\u200b';
          td.style.cssText = 'background:' + bg + ';color:' + (rgba(z.tc || '#000000ff') || '#000') + ';font:' + fontOf(z.ts === 'auto' || !z.ts ? 'normal' : z.ts, z.ff, z.fm) + ';text-align:' + (/left/.test(z.ha || '') ? 'left' : /right/.test(z.ha || '') ? 'right' : 'center') +
            ';vertical-align:' + (/top/.test(z.va || '') ? 'top' : /bottom/.test(z.va || '') ? 'bottom' : 'middle') + ';padding:' + (nts ? (pd - nts / 8) + 'px ' + pd + 'px' : num(z.w) && z.w > 0 && !z.tx ? '2px 0' : '2px 6px') + ';white-space:pre;line-height:' + (nts ? nts * 1.25 + 'px' : '1.25') + ';';
          if (num(z.w) && z.w > 0) td.setAttribute('data-w', z.w); if (num(z.h) && z.h > 0) td.setAttribute('data-h', z.h);
          if (z.tt) td.title = z.tt;
        } else td.style.cssText = 'padding:0';
        tr.appendChild(td);
      }
    }
    return el;
  }
  /* tooltips of labels (label.new(tooltip=)), shown when the pointer is on the label */
  function hover(g, prm) {
    if (g.dead) return;
    var pt0 = prm && prm.point, k = prm && prm.paneIndex != null ? prm.paneIndex : 0, hit = null;
    if (pt0) for (var i = g.hits.length - 1; i >= 0; i--) { var h = g.hits[i]; if (h.k === k && pt0.x >= h.r[0] && pt0.x <= h.r[2] && pt0.y >= h.r[1] && pt0.y <= h.r[3]) { hit = h; break; } }
    if (!hit) { if (g.tip) g.tip.hidden = true; return; }
    if (!g.tip) { g.tip = document.createElement('div'); g.tip.className = 'pm-ptip'; g.cell.box.appendChild(g.tip); }
    var pn = g.cell.chart.panes()[k], pe = pn && pn.getHTMLElement && pn.getHTMLElement(), hr = g.cell.box.getBoundingClientRect(), r = pe ? plotRect(pe) : hr;
    g.tip.textContent = hit.tt; g.tip.hidden = false;
    g.tip.style.left = Math.round(r.left - hr.left + hit.r[2] + 6) + 'px'; g.tip.style.top = Math.round(r.top - hr.top + hit.r[1]) + 'px';
  }

  /* ---- the status line: the script's short title, its input values, then each output's value under the crosshair */
  function fmtIn(v) { return typeof v === 'number' ? String(+v.toFixed(8)) : String(v); }
  function title(g, bare) {
    var sc = g.sc, t = sc.d.st || sc.d.t || '', ins = [];
    if (bare) return t;
    (sc.in || []).forEach(function (q) {
      if (q.ds && /none/.test(q.ds)) return;
      if (q.ty === 'bool' || q.ty === 'color' || q.ty === 'text_area') return;
      if (q.v == null || q.v === '') return;
      ins.push(fmtIn(q.v));
    });
    return t + (ins.length ? ' ' + ins.join(' ') : '');
  }
  function legend(g, i) {
    var sc = g.sc, ci = i == null ? g.n - 1 : i, out = [];
    if (!g.R || ci < 0) return '';
    if (i == null) while (ci > 0 && g.R[ci] < 0) ci--;              /* no crosshair: the last candle the script ran on (the open one is not run yet) */
    var esc = A().esc || function (s) { return s; }, prec = g.prec != null ? g.prec : num(sc.d.pr) ? sc.d.pr : g.cell.prec();
    g.out.forEach(function (o) {
      var p = o.p; if (o.e.h || !onStatus(p.d) || !(p.k === 'p' || p.k === 's' || p.k === 'c' || p.k === 'a' || p.k === 'cd' || p.k === 'br')) return;
      var si = g.R[ci - (p.off | 0)]; if (si == null) si = -1;
      var v = si >= 0 ? (p.k === 'cd' || p.k === 'br' ? p.cl[si] : p.v[si]) : null;
      var c = si >= 0 ? colAt(g, o, p.cc, si, p.k === 'a' ? (v > 0 ? p.cu : p.cd) : p.c || BLUE) : null;
      var pr = num(p.pr) ? p.pr : prec, fm = p.fm || sc.d.fm, s;
      if (!num(v)) s = '∅';
      else if (fm === 'volume') s = P.fmtV(v);
      else s = P.fmt(v, pr) + (fm === 'percent' ? '%' : '');
      out.push('<b style="color:' + (rgba(c || '#787b86ff') || '#787b86') + '">' + esc(s) + '</b>');
    });
    return out.join(' ');
  }

  /* what a chart keeps of these settings: the visitor's Inputs values and Style changes, every value checked */
  function sane(pn) {
    if (!pn || typeof pn !== 'object') return undefined;
    var o = {};
    if (pn.ov && typeof pn.ov === 'object') { var ov = {}, n = 0; Object.keys(pn.ov).forEach(function (k) { var v = pn.ov[k]; if (n < 200 && /^in_\d{1,3}$/.test(k) && (typeof v === 'boolean' || num(v) || typeof v === 'string' && v.length <= 500)) { ov[k] = v; n++; } }); if (n) o.ov = ov; }
    if (pn.ps && typeof pn.ps === 'object') {
      var ps = {}, m = 0;
      Object.keys(pn.ps).forEach(function (k) {
        var q = pn.ps[k]; if (!q || typeof q !== 'object' || m > 400) return;
        if (k === 'dr') { var dr = {}; ['l', 'g', 'b', 'pl', 'lf', 't', 'tr'].forEach(function (z) { if (q[z]) dr[z] = 1; }); ps.dr = dr; m++; return; }
        if (k === 'dc') return;
        if (!/^\d{1,3}$/.test(k)) return;
        var r = {}; if (q.h) r.h = 1; if (q.f) r.f = 1; if (q.ls === 'solid' || q.ls === 'dashed' || q.ls === 'dotted') r.ls = q.ls; if (STYLES.indexOf(q.s) >= 0) r.s = q.s; if (num(q.w)) r.w = Math.max(1, Math.min(4, Math.round(q.w)));
        if (q.pc && typeof q.pc === 'object') { var pc = {}, c = 0; Object.keys(q.pc).forEach(function (a) { if (c < 32 && HEX8.test(a) && HEX8.test(q.pc[a])) { pc[a.toLowerCase()] = q.pc[a].toLowerCase(); c++; } }); if (c) r.pc = pc; }
        if (Object.keys(r).length) { ps[k] = r; m++; }
      });
      if (Object.keys(ps).length) o.ps = ps;
    }
    if (num(pn.pr) && pn.pr >= 0 && pn.pr <= 10) o.pr = pn.pr | 0;
    if (pn.nl) o.nl = 1;
    return Object.keys(o).length ? o : undefined;
  }


  /* ---- the settings window, as TradingView's: Inputs (the script's own, with their groups, rows and tooltips) and Style
     (each output shown or hidden, its colours, width and type; the drawings; precision; labels on the price scale).
     A change on Style shows at once; new Inputs values make the server run the script again with them. */
  var SRC = ['open', 'high', 'low', 'close', 'hl2', 'hlc3', 'ohlc4', 'hlcc4', 'volume'];
  var TFV = ['', '1', '3', '5', '15', '30', '45', '60', '120', '180', '240', 'D', 'W', 'M'];
  var KIND = { p: 'Plot', h: 'Hline', f: 'Fill', s: 'Shapes', c: 'Chars', a: 'Arrows', bg: 'Background', bc: 'Bar Colors', cd: 'Candles', br: 'Bars' };
  function settings(cell, x, rec) {
    var app = A(), h = app.h, $ = app.$, $$ = app.$$, esc = app.esc, g = rec.pine, sc = g.sc;
    if (!h || !app.modal) return;
    var orig = x.pn ? JSON.parse(JSON.stringify(x.pn)) : null, W = JSON.parse(JSON.stringify(x.pn || {})), tmr = 0, done = false;
    W.ps = W.ps || {}; W.ov = W.ov || {};
    function apply() { var s2 = sane(W); if (s2) x.pn = s2; else delete x.pn; clearTimeout(tmr); tmr = setTimeout(function () { cell.indsChanged(); }, 90); }
    var wrap = h('<div class="pm-itabs pm-pset"><div class="pm-itb" role="tablist"><button type="button" role="tab" data-tab="in"></button><button type="button" role="tab" data-tab="st"></button></div>' +
      '<div class="pm-itp" data-pane="in"></div><div class="pm-itp" data-pane="st"></div><div class="pm-row pm-pfoot"><button class="pm-btn" type="button" data-df></button><span class="pm-sp"></span><button class="pm-btn" type="button" data-x></button><button class="pm-btn pri" type="button" data-ok></button></div></div>');
    $('[data-tab=in]', wrap).textContent = T('is_inputs'); $('[data-tab=st]', wrap).textContent = T('is_style');
    $('[data-df]', wrap).textContent = T('pn_defaults'); $('[data-x]', wrap).textContent = T('cancel'); $('[data-ok]', wrap).textContent = T('ok');
    /* Inputs. The Mokri strategy's names, choices and explanations follow its own Language choice, at once (mokri.js); the
       values stay the script's own (Omid Dabbaghchi Mokri) */
    var MK = P.Mokri && x.id === P.Mokri.pid ? P.Mokri : null, ML = MK ? MK.lang(W.ov) : '', INS = (sc.in || []).map(function (q) { return MK ? MK.input(q, ML) : q; }), SAY = [];
    var fin = $('[data-pane=in]', wrap), IV = {}, rows = {}, secs = {};
    INS.forEach(function (q, qi) {
      var cur = W.ov[q.id] != null ? W.ov[q.id] : q.v != null ? q.v : q.df;
      IV[q.id] = cur;
      var host = fin;
      if (q.g) {
        host = secs[q.g];
        if (!host) { host = secs[q.g] = h('<div class="pm-pgs"></div>'); var gh = h('<h4 class="pm-h4 pm-pgrp" dir="auto"></h4>'); gh.textContent = q.g; SAY.push(function (Q) { gh.textContent = Q[qi].g; }); host.appendChild(gh); fin.appendChild(host); }
      }
      var row = q.il && rows[(q.g || '') + '|' + q.il];
      if (!row) { row = h('<div class="pm-prow"></div>'); host.appendChild(row); if (q.il) rows[(q.g || '') + '|' + q.il] = row; }
      var cellEl = h('<label class="pm-pin"></label>'), ttl = h('<span class="pm-pt" dir="auto"></span>'), el;
      /* the second input of one row has no name of its own: nothing is written there, as on TradingView */
      ttl.textContent = q.t || (q.il ? '' : q.id); if (!ttl.textContent) ttl.hidden = true;
      if (MK) SAY.push(function (Q) { if (!ttl.hidden) ttl.textContent = Q[qi].t || q.id; if (Q[qi].on && el && el.options) Q[qi].on.forEach(function (s, i) { if (el.options[i]) el.options[i].text = s || String(q.o[i]); }); else if (el && el.options && q.id !== 'in_0' && Array.isArray(q.o)) q.o.forEach(function (o, i) { if (el.options[i]) el.options[i].text = String(o); }); });
      function set(v) { IV[q.id] = v; }
      if (q.ty === 'bool') { el = h('<input type="checkbox">'); el.checked = !!cur; el.onchange = function () { set(el.checked); }; cellEl.appendChild(el); cellEl.appendChild(ttl); }
      else {
        cellEl.appendChild(ttl);
        if (q.ty === 'color') { el = colorCtl(cur, set); }
        else if (Array.isArray(q.o) && q.o.length) { el = h('<select class="pm-in"></select>'); q.o.forEach(function (o, oi) { var op = new Option(q.on && q.on[oi] || String(o), typeof o === 'number' ? 'n:' + o : 's:' + o); if (o === cur) op.selected = true; el.appendChild(op); }); el.onchange = function () { var v = el.value; set(v.slice(0, 2) === 'n:' ? +v.slice(2) : v.slice(2)); if (MK && q.id === 'in_0') { var Q = (sc.in || []).map(function (z) { return MK.input(z, MK.lang({ in_0: IV.in_0 })); }); SAY.forEach(function (f) { f(Q); }); } }; }
        else if (q.ty === 'source') { el = h('<select class="pm-in"></select>'); SRC.forEach(function (o) { var op = new Option(o, o); if (o === cur) op.selected = true; el.appendChild(op); }); if (SRC.indexOf(cur) < 0) { var o2 = new Option(String(cur), String(cur)); o2.selected = true; el.appendChild(o2); el.disabled = true; } el.onchange = function () { set(el.value); }; }
        else if (q.ty === 'timeframe') { el = h('<select class="pm-in"></select>'); TFV.forEach(function (o) { var op = new Option(o || T('pn_chart_tf'), o); if (o === (cur || '')) op.selected = true; el.appendChild(op); }); el.onchange = function () { set(el.value); }; }
        else if (q.ty === 'int' || q.ty === 'float' || q.ty === 'price' || q.ty === 'time') {
          el = h('<input class="pm-in" type="number" inputmode="decimal" dir="ltr">'); el.value = cur == null ? '' : cur;
          el.step = num(q.sp) ? q.sp : q.ty === 'int' || q.ty === 'time' ? 1 : 'any'; if (num(q.mn)) el.min = q.mn; if (num(q.mx)) el.max = q.mx;
          el.oninput = function () { var v = parseFloat(el.value); if (isFinite(v)) set(q.ty === 'int' || q.ty === 'time' ? Math.round(v) : v); };
        }
        else if (q.ty === 'text_area') { el = h('<textarea class="pm-in" rows="3" dir="auto"></textarea>'); el.value = cur == null ? '' : cur; el.oninput = function () { set(el.value); }; }
        else { el = h('<input class="pm-in" type="text" dir="auto">'); el.value = cur == null ? '' : cur; el.oninput = function () { set(el.value); }; if (q.ty === 'symbol') { el.disabled = true; el.title = T('pn_sym_fixed'); } }
        cellEl.appendChild(el);
      }
      if (q.tt) { var ti = h('<span class="pm-ptip-i" tabindex="0">i</span>'); ti.title = q.tt; ti.setAttribute('aria-label', q.tt); cellEl.appendChild(ti); SAY.push(function (Q) { ti.title = Q[qi].tt; ti.setAttribute('aria-label', Q[qi].tt); }); }
      row.appendChild(cellEl);
    });
    if (!(sc.in || []).length) { var e0 = h('<p class="pm-note"></p>'); e0.textContent = T('is_noin'); fin.appendChild(e0); }
    function colorCtl(cur, on) {
      var box = h('<span class="pm-pcol"><input type="color"><input type="range" min="0" max="100" step="1" class="pm-rg"></span>'), c = $('input[type=color]', box), r = $('input[type=range]', box);
      var hx = HEX8.test(cur || '') ? cur.toLowerCase() : '#2962ffff';
      c.value = hx.slice(0, 7); r.value = Math.round(parseInt(hx.slice(7, 9), 16) / 2.55); r.title = T('is_op'); r.setAttribute('aria-label', T('is_op'));
      function fire() { var a = Math.round(+r.value * 2.55).toString(16); if (a.length < 2) a = '0' + a; on(c.value.toLowerCase() + a); }
      c.oninput = fire; r.oninput = fire; return box;
    }
    /* Style */
    var fst = $('[data-pane=st]', wrap);
    function psOf(j) { return W.ps[j] = W.ps[j] || {}; }
    g.out.forEach(function (o, j) {
      var p = o.p, k = p.k, row = h('<div class="pm-sr pm-psr"></div>'), Q = W.ps[j] || {};
      var shown0 = onPane(p.d) || (k !== 'p' && k !== 'h' && k !== 'cd' && k !== 'br' && k !== 's' && k !== 'c' && k !== 'a' && k !== 'bg' && k !== 'f');
      var ch = h('<input type="checkbox">'); ch.checked = !Q.h && (shown0 || !!Q.f);
      ch.onchange = function () { var q = psOf(j); if (ch.checked) { delete q.h; if (!shown0) q.f = 1; } else { q.h = 1; delete q.f; } apply(); };
      var nm = h('<b dir="auto"></b>'); nm.textContent = p.t || KIND[k] || k;
      row.appendChild(ch); row.appendChild(nm);
      /* every colour the output uses, each changeable (TradingView: one swatch per colour of the plot) */
      var cols = [];
      [p.c || (k === 'h' ? '#787b86ff' : k === 'p' || k === 's' || k === 'c' ? '#2962ffff' : null), p.tc, p.wc, p.bc, p.cu, p.cd, p.tcl].forEach(function (c) { if (HEX8.test(c || '')) cols.push(c.toLowerCase()); });
      [p.cc, p.tcc, p.wcc, p.bcc, p.tc, p.bcl].forEach(function (cc) { if (Array.isArray(cc) && Array.isArray(cc[0])) cc[0].forEach(function (c) { if (HEX8.test(c || '')) cols.push(c.toLowerCase()); }); });
      cols = cols.filter(function (c, i) { return cols.indexOf(c) === i; }).slice(0, 12);
      cols.forEach(function (c0) {
        var q = Q.pc || {}, now = q[c0] || c0;
        row.appendChild(colorCtl(now, function (v) { var z = psOf(j); z.pc = z.pc || {}; if (v === c0) delete z.pc[c0]; else z.pc[c0] = v; apply(); }));
      });
      if (k === 'p' || k === 'h') {
        var ws = h('<select class="pm-in"></select>'), w0 = Q.w || p.w || 1; [1, 2, 3, 4].forEach(function (w) { var op = new Option(w + ' px', String(w)); if (w === w0) op.selected = true; ws.appendChild(op); });
        ws.onchange = function () { var q = psOf(j); q.w = +ws.value; if (q.w === (p.w || 1)) delete q.w; apply(); }; row.appendChild(ws);
      }
      if (k === 'h') {
        var ls = h('<select class="pm-in"></select>'), l0 = Q.ls || (/dot/.test(p.ls || '') ? 'dotted' : /solid/.test(p.ls || '') ? 'solid' : 'dashed');
        [['solid', 'is_ln_0'], ['dashed', 'is_ln_2'], ['dotted', 'is_ln_1']].forEach(function (z) { var op = new Option(T(z[1]), z[0]); if (z[0] === l0) op.selected = true; ls.appendChild(op); });
        ls.onchange = function () { var q = psOf(j); q.ls = ls.value; apply(); }; row.appendChild(ls);
      }
      if (k === 'p') {
        var ts = h('<select class="pm-in"></select>'), s0 = Q.s || p.s || 'line'; STYLES.forEach(function (s) { var op = new Option(T('pn_s_' + s), s); if (s === s0) op.selected = true; ts.appendChild(op); });
        ts.onchange = function () { var q = psOf(j); q.s = ts.value; if (q.s === (p.s || 'line')) delete q.s; apply(); }; row.appendChild(ts);
      }
      fst.appendChild(row);
    });
    var DR = [['L', 'l', 'pn_labels'], ['G', 'g', 'pn_lines'], ['B', 'b', 'pn_boxes'], ['PL', 'pl', 'pn_polys'], ['LF', 'lf', 'pn_lfills'], ['T', 't', 'pn_tables'], ['TR', 'tr', 'pn_trades']];
    DR.forEach(function (z) {
      if (!sc[z[0]] || !sc[z[0]].length) return;
      var row = h('<label class="pm-sr pm-psr"></label>'), ch = h('<input type="checkbox">'), nm = h('<b></b>');
      var dr0 = (I.DEF[x.id] || {}).dr0 || {}, cur0 = W.ps.dr || dr0; ch.checked = !cur0[z[1]]; nm.textContent = T(z[2]);
      ch.onchange = function () { W.ps.dr = W.ps.dr || Object.assign({}, dr0); if (ch.checked) delete W.ps.dr[z[1]]; else W.ps.dr[z[1]] = 1; apply(); };
      row.appendChild(ch); row.appendChild(nm); fst.appendChild(row);
    });
    var oh = h('<h4 class="pm-h4"></h4>'); oh.textContent = T('pn_output'); fst.appendChild(oh);
    var pr = h('<label class="pm-field"><span></span><select class="pm-in"></select></label>'), ps2 = $('select', pr); $('span', pr).textContent = T('pn_prec');
    ps2.appendChild(new Option(T('pn_default'), '')); for (var d0 = 0; d0 <= 8; d0++) ps2.appendChild(new Option(String(d0), String(d0)));
    ps2.value = num(W.pr) ? String(W.pr) : ''; ps2.onchange = function () { if (ps2.value === '') delete W.pr; else W.pr = +ps2.value; apply(); }; fst.appendChild(pr);
    var nl = h('<label class="pm-sr pm-psr"><input type="checkbox"><b></b></label>'); $('b', nl).textContent = T('pn_scale'); $('input', nl).checked = !W.nl;
    $('input', nl).onchange = function (e) { if (e.target.checked) delete W.nl; else W.nl = 1; apply(); }; fst.appendChild(nl);
    function show(t) { $$('[data-tab]', wrap).forEach(function (b) { var on = b.getAttribute('data-tab') === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); }); $$('[data-pane]', wrap).forEach(function (pn) { pn.hidden = pn.getAttribute('data-pane') !== t; }); }
    $$('[data-tab]', wrap).forEach(function (b) { b.onclick = function () { show(b.getAttribute('data-tab')); }; });
    show('in');
    function inputsOv() {
      var ov = {}; INS.forEach(function (q) { var v = IV[q.id], df = q.df; if (v == null || v === df || (typeof v === 'string' && typeof df === 'string' && v.toLowerCase() === df.toLowerCase() && q.ty === 'color')) return; ov[q.id] = v; });
      return ov;
    }
    $('[data-ok]', wrap).onclick = function () { done = true; W.ov = inputsOv(); if (!Object.keys(W.ov).length) delete W.ov; var s2 = sane(W); if (s2) x.pn = s2; else delete x.pn; app.closeModal(); cell.indsChanged(); };
    $('[data-x]', wrap).onclick = function () { app.closeModal(); };
    $('[data-df]', wrap).onclick = function () { done = true; delete x.pn; app.closeModal(); cell.indsChanged(); };
    var m = app.modal(sc.d.st || sc.d.t || (app.indName ? app.indName(x) : ''), wrap, { wide: 1, onclose: function () { clearTimeout(tmr); if (!done) { if (orig) x.pn = orig; else delete x.pn; cell.indsChanged(); } } });
    if (m) { m.classList.add('pm-mside'); if (app.floatBox) app.floatBox(m); }
  }

  P.Pine = {
    build: build, sane: sane, settings: settings,
    /* lent to the 3D view (m3x.js), so what stands there is drawn by the very same code: a picture without a chart pane of its own,
       on the chart's candles (Omid Dabbaghchi Mokri) */
    kit: {
      lite: function (cell, id, sc, ps, bars) {
        var g = { cell: cell, x: { id: id }, sc: sc, pi: 0, dk: 0, ts: times(sc.x), out: [], panes: {}, ps: ps || {}, hits: [], tbl: {}, bars: bars, n: bars.length, sec: cell.tfSec(), last: bars.length ? bars[bars.length - 1].t : 0 };
        (sc.p || []).forEach(function (p, j) { g.out.push({ p: p, j: j, k: p.k, pane: 0, e: eff(g, p, j) }); });
        var idx = {}; bars.forEach(function (b, i) { idx[b.t] = i; }); g.L = g.ts.map(function (t) { return idx[t] != null ? idx[t] : null; });
        return g;
      },
      lOf: lOf, rgba: rgba, dash: dash, label: label, box: box, trades: trades, shapes: shapes, colAt: colAt, hid: hid, tableEl: tableEl, halo: haloData, onPane: onPane, BLUE: BLUE, bdr: bdr
    },
    render: function (rec, bars) { return render(rec.pine, bars); },
    legend: function (rec, i) { return legend(rec.pine, i); },
    title: function (rec, bare) { return title(rec.pine, bare); },
    update: function (rec) { var g = rec.pine; Object.keys(g.panes).forEach(function (k) { var q = g.panes[k]; if (q.prim) q.prim.req(); }); },
    /* a newer picture of the same script (pubpine.js runs it again on each tick): the same outputs, new values and drawings
       (Omid Dabbaghchi Mokri) */
    swap: function (rec, sc) {
      var g = rec.pine; if (!g || g.dead || !sc) return;
      g.sc = sc; g.spl = null; g.ts = times(sc.x); g.sig = null; g.vals = null; g.brand = null;
      (sc.p || []).forEach(function (p, j) { if (g.out[j]) g.out[j].p = p; });
      Object.keys(g.tbl).forEach(function (k) { if (g.tbl[k]) g.tbl[k].remove(); delete g.tbl[k]; });
    }
  };
})();
