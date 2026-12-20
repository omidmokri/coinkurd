/* entekhab.net — /market/ drawing tools.
   Author: Omid Dabbaghchi Mokri
   A drawing is { id, k: tool, pts: [{ t: unix seconds, p: price }], s: style, lk: locked, hd: hidden }.
   Anchors are stored by TIME and PRICE (not by bar index), so a line drawn on 1h shows in the same place on 4h or 5m,
   and points to the right of the last candle (the future) keep their place as new candles arrive.
   Everything is painted by one Lightweight Charts primitive per chart (so drawings follow zoom/scroll for free);
   pointer handling sits on the chart element in the capture phase and only keeps an event from the chart when it
   creates, selects or drags a drawing. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {};
  var TOOLS = {
    trend: { n: 2 }, ray: { n: 2 }, ext: { n: 2 }, hline: { n: 1 }, hray: { n: 1 }, vline: { n: 1 }, arrow: { n: 2 },
    channel: { n: 3 }, rect: { n: 2 }, circle: { n: 2 }, fib: { n: 2 }, fibext: { n: 3 }, gann: { n: 2 }, pitch: { n: 3 },
    text: { n: 1 }, measure: { n: 2 }, long: { n: 1 }, short: { n: 1 }, brush: { n: -1 },
    /* n: anchors to click; -1 a free-hand stroke; -2 click point after point, click the last point again to finish */
    info: { n: 2 }, angle: { n: 2 }, cross: { n: 1 }, regress: { n: 2 }, flat: { n: 3 }, disjoint: { n: 3 },
    schiff: { n: 3 }, mschiff: { n: 3 }, inside: { n: 3 },
    fibch: { n: 3 }, fibtz: { n: 2 }, fibfan: { n: 2 }, fibtime: { n: 3 }, fibcirc: { n: 2 }, fibspiral: { n: 2 }, fibarc: { n: 2 }, fibwedge: { n: 3 }, pitchfan: { n: 3 },
    gannbox: { n: 2 }, gannsqf: { n: 2 }, gannsq: { n: 2 },
    xabcd: { n: 5 }, cypher: { n: 5 }, hs: { n: 7 }, abcd: { n: 4 }, tri: { n: 4 }, drives: { n: 7 },
    ewimp: { n: 6 }, ewcor: { n: 4 }, ewtri: { n: 6 }, ewdbl: { n: 4 }, ewtrp: { n: 6 }, cyclic: { n: 2 }, tcycle: { n: 2 }, sine: { n: 2 },
    forecast: { n: 2 }, barpat: { n: 2 }, ghost: { n: -2 }, proj: { n: 3 }, avwap: { n: 1 }, vrp: { n: 2 }, avp: { n: 1 }, prange: { n: 2 }, drange: { n: 2 },
    hl: { n: -1 }, arrowmk: { n: 2 }, arrowup: { n: 1 }, arrowdn: { n: 1 }, arrowlt: { n: 1 }, arrowrt: { n: 1 }, rrect: { n: 3 }, path: { n: -2 }, circ: { n: 2 }, poly: { n: -2 }, tri3: { n: 3 }, arc: { n: 3 }, curve: { n: 2 }, dcurve: { n: 2 },
    note: { n: 1 }, atext: { n: 1 }, pin: { n: 1 }, table: { n: 1 }, signpost: { n: 1 }, callout: { n: 2 }, comment: { n: 1 }, plabel: { n: 1 }, pnote: { n: 2 }, flag: { n: 1 }, emoji: { n: 1 },
    zoom: { n: 2, tmp: 1 }
  };
  /* tools whose words the visitor types (double click edits them) */
  var TEXTY = { text: 1, atext: 1, pin: 1, rect: 1, circle: 1, circ: 1, hline: 1, hray: 1, note: 1, signpost: 1, callout: 1, comment: 1, plabel: 1, pnote: 1, flag: 1, arrowmk: 1, arrowup: 1, arrowdn: 1, arrowlt: 1, arrowrt: 1 };
  var ASKTEXT = { text: 1, atext: 1, pin: 1, table: 1, note: 1, callout: 1, comment: 1, signpost: 1 };
  var FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.618, 2.618];
  var FIBX = [0, 0.382, 0.618, 1, 1.272, 1.618, 2, 2.618];
  /* TradingView's 24 Fib levels in its dialog's order, each with its colour and whether it starts on */
  var FIBTV = [[0, '#787b86', 1], [0.236, '#f23645', 1], [0.382, '#ff9800', 1], [0.5, '#4caf50', 1], [0.618, '#089981', 1], [0.786, '#00bcd4', 1], [1, '#787b86', 1], [1.618, '#2962ff', 1],
    [2.618, '#f23645', 1], [3.618, '#9c27b0', 1], [4.236, '#e91e63', 1], [1.272, '#ff9800', 0], [1.414, '#f23645', 0], [2.272, '#ff9800', 0], [2.414, '#4caf50', 0], [2, '#089981', 0],
    [3, '#00bcd4', 0], [3.272, '#787b86', 0], [3.414, '#2962ff', 0], [4, '#f23645', 0], [4.272, '#9c27b0', 0], [4.414, '#e91e63', 0], [4.618, '#ff9800', 0], [4.764, '#089981', 0]];
  /* a Fib drawing's levels: its own 24 (tick, value, colour), or TradingView's with the older comma list switched on */
  /* TradingView's Fib time zone and Trend-based Fib time levels */
  var TZTV = [[0, '#808080', 1], [1, '#2962ff', 1], [2, '#2962ff', 1], [3, '#2962ff', 1], [5, '#2962ff', 1], [8, '#2962ff', 1], [13, '#2962ff', 1], [21, '#2962ff', 1], [34, '#2962ff', 1], [55, '#2962ff', 1], [89, '#2962ff', 1]];
  var FTTV = [[0, '#808080', 1], [0.382, '#f23645', 1], [0.5, '#81c784', 0], [0.618, '#4caf50', 1], [1, '#089981', 1], [1.382, '#00bcd4', 1], [1.618, '#808080', 1], [2, '#2962ff', 1], [2.382, '#e91e63', 1], [2.618, '#9c27b0', 1], [3, '#673ab7', 1]];
  var FCTV = [[0.236, '#f23645', 1], [0.382, '#ff9800', 1], [0.5, '#089981', 1], [0.618, '#4caf50', 1], [0.786, '#00bcd4', 1], [1, '#808080', 1], [1.618, '#2962ff', 1], [2.618, '#e91e63', 1], [3.618, '#2962ff', 1], [4.236, '#e91e63', 1], [4.618, '#f23645', 1]];
  /* TradingView's Fib wedge and Pitchfan levels */
  var WDTV = [[0.236, '#f23645', 1], [0.382, '#ff9800', 1], [0.5, '#4caf50', 1], [0.618, '#089981', 1], [0.786, '#00bcd4', 1], [1, '#808080', 1], [1.618, '#2962ff', 0], [2.618, '#f23645', 0], [3.618, '#673ab7', 0], [4.236, '#e91e63', 0], [4.618, '#e91e63', 0]];
  var PFTV = [[0.25, '#ffb74d', 0], [0.382, '#81c784', 0], [0.5, '#00bcd4', 1], [0.618, '#089981', 0], [0.75, '#00bcd4', 0], [1, '#2962ff', 1], [1.5, '#9c27b0', 0], [1.75, '#e91e63', 0], [2, '#f77c80', 0]];
  function fibLv(k, s) {
    if (Array.isArray(s.fl) && s.fl.length) return s.fl.map(function (L) { return { v: +L.v, on: !!L.on, c: L.c || '#787b86' }; });
    var out = (k === 'fibtz' ? TZTV : k === 'fibtime' ? FTTV : k === 'fibcirc' || k === 'fibarc' ? FCTV : k === 'fibwedge' ? WDTV : k === 'pitchfan' ? PFTV : FIBTV).map(function (z) { return { v: z[0], c: z[1], on: !!z[2] }; });
    if (s.lv && s.lv.length) {
      out.forEach(function (L) { L.on = s.lv.indexOf(L.v) >= 0; });
      s.lv.forEach(function (v) { if (out.some(function (L) { return L.v === v; })) return; for (var i = out.length - 1; i >= 0; i--) if (!out[i].on && s.lv.indexOf(out[i].v) < 0) { out[i] = { v: v, c: out[i].c, on: true }; return; } });
    }
    return out;
  }
  var FIBC = ['#9ca3af', '#f87171', '#fb923c', '#facc15', '#34d399', '#22d3ee', '#9ca3af', '#a78bfa', '#60a5fa', '#f472b6'];
  var GANN = [[8, '8/1'], [4, '4/1'], [3, '3/1'], [2, '2/1'], [1, '1/1'], [1 / 2, '1/2'], [1 / 3, '1/3'], [1 / 4, '1/4'], [1 / 8, '1/8']];
  var DEF = { c: '#f7931a', w: 1, d: 0 };   /* owner 2026-12-13: every drawing tool starts at 1px, as in TradingView */
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };

  /* ---------------------------------------------------------------- time <-> logical index (works left of the data and in the future) */
  function t2l(bars, t, sec) {
    var n = bars.length; if (!n) return null;
    if (t <= bars[0].t) return (t - bars[0].t) / sec;
    var last = bars[n - 1].t; if (t >= last) return n - 1 + (t - last) / sec;
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (bars[m].t <= t) lo = m; else hi = m; }
    return lo + (t - bars[lo].t) / (bars[hi].t - bars[lo].t);
  }
  function l2t(bars, lg, sec) {
    var n = bars.length; if (!n) return null;
    if (lg <= 0) return bars[0].t + lg * sec;
    if (lg >= n - 1) return bars[n - 1].t + (lg - (n - 1)) * sec;
    var i = Math.floor(lg); return bars[i].t + (lg - i) * (bars[i + 1].t - bars[i].t);
  }

  /* ---------------------------------------------------------------- geometry helpers (pixels) */
  function dseg(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, u = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
    u = Math.max(0, Math.min(1, u)); var x = ax + u * dx, y = ay + u * dy; return Math.hypot(px - x, py - y);
  }
  /* extend A→B to the frame [0,W]x[0,H]: returns the far point (and the near one when both ways) */
  function toEdge(ax, ay, bx, by, W, H) {
    var dx = bx - ax, dy = by - ay, ts = [], far = 1;
    if (dx) ts.push((0 - ax) / dx, (W - ax) / dx);
    if (dy) ts.push((0 - ay) / dy, (H - ay) / dy);
    /* the exit point: the farthest crossing of the frame's border that is still on the frame */
    ts.forEach(function (t) { if (t > far) { var x = ax + t * dx, y = ay + t * dy; if (x >= -1 && x <= W + 1 && y >= -1 && y <= H + 1) far = t; } });
    return [ax + far * dx, ay + far * dy];
  }
  function dash(ctx, d) { ctx.setLineDash(d === 1 ? [6, 4] : d === 2 ? [2, 3] : []); }
  function rgba(hex, a) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex;
    var n = parseInt(m[1], 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function label(ctx, txt, x, y, bg, fg, align) {
    ctx.font = '600 11px Vazirmatn, Tahoma, sans-serif';
    var w = ctx.measureText(txt).width + 10, h = 18, x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    ctx.fillStyle = bg; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x0, y - h / 2, w, h, 4); else ctx.rect(x0, y - h / 2, w, h); ctx.fill();
    ctx.fillStyle = fg || '#0b0b0c'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(txt, x0 + 5, y + 0.5);
    return w;
  }
  function pct(a, b) { return a ? ((b / a - 1) * 100) : 0; }
  function iso(t) { return '\u2066' + t + '\u2069'; }          /* a left-to-right island (numbers, %, +) inside any text */

  /* ================================================================ the rest of TradingView's left toolbar.
     Each of these builds a list of plain drawing operations (g.ops) from its anchors; one painter and one
     hit-tester serve them all, so a new tool is just its geometry. */
  var LV = {
    fibch: [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618], fibtz: [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89],
    fibfan: [0.25, 0.382, 0.5, 0.618, 0.75, 1], fibtime: [0, 0.382, 0.5, 0.618, 1, 1.382, 1.618, 2, 2.382, 2.618, 3, 3.618, 4.236],
    fibcirc: [0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618], fibarc: [0.236, 0.382, 0.5, 0.618, 0.786, 1], fibwedge: [0.236, 0.382, 0.5, 0.618, 0.786, 1],
    pitchfan: [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1], gannbox: [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1],
    gannsqf: [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1]
  };
  var LAB = { ewimp: ['0', '1', '2', '3', '4', '5'], ewcor: ['0', 'A', 'B', 'C'], ewtri: ['0', 'A', 'B', 'C', 'D', 'E'], ewdbl: ['0', 'W', 'X', 'Y'], ewtrp: ['0', 'W', 'X', 'Y', 'X', 'Z'],
    xabcd: ['X', 'A', 'B', 'C', 'D'], cypher: ['X', 'A', 'B', 'C', 'D'], abcd: ['A', 'B', 'C', 'D'], tri: ['A', 'B', 'C', 'D'], drives: ['', '', '', '', '', '', ''], hs: ['', 'LS', '', 'H', '', 'RS', ''] };
  function lvOf(k, s) { return s.lv && s.lv.length ? s.lv : LV[k]; }
  function sample(f, n) { var out = []; for (var i = 0; i <= n; i++) { var q = f(i / n); if (q && isFinite(q[0]) && isFinite(q[1])) out.push(q); } return out; }
  function ell(cx, cy, rx, ry, a0, a1) { return sample(function (u) { var a = a0 + (a1 - a0) * u; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; }, 72); }
  function isTop(P, i) {                                    /* is this anchor a peak (label above it) */
    var y = P[i].y, pv = P[i - 1], nx = P[i + 1];
    if (pv && nx) return y <= pv.y && y <= nx.y ? true : y >= pv.y && y >= nx.y ? false : y < (pv.y + nx.y) / 2;
    var o = pv || nx; return o ? y < o.y : true;
  }
  function tfCat(sec) { return sec < 60 ? 'S' : sec < 3600 ? 'm' : sec < 86400 ? 'h' : sec < 604800 ? 'D' : sec < 2592000 ? 'W' : 'M'; }


  /* ---- TradingView's line options for trendline, ray, extended line, info line and arrow (owner 2026-12-15 23:07):
     an arrow at either end, text along the line (Top/Middle/Bottom × Left/Center/Right), and the stats box —
     price range, percent change, change in ticks, bars, time, distance and angle, shown at the left, middle or right
     end, always or only while the line is selected or under the cursor */
  var LX = { trend: 1, ray: 1, ext: 1, info: 1, arrow: 1 }, STALL = ['pr', 'pc', 'pp', 'br', 'dr', 'ds', 'an'];
  function endArrow(ctx, x1, y1, x0, y0, lw, col) {
    var an = Math.atan2(y1 - y0, x1 - x0), z = 7 + lw * 2.5;
    ctx.save(); ctx.setLineDash([]); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x1 - z * Math.cos(an - 0.45), y1 - z * Math.sin(an - 0.45)); ctx.lineTo(x1, y1); ctx.lineTo(x1 - z * Math.cos(an + 0.45), y1 - z * Math.sin(an + 0.45)); ctx.stroke(); ctx.restore();
  }
  function durTV(s0) { var n = s0 < 0 ? '−' : ''; s0 = Math.abs(s0); var D0 = Math.floor(s0 / 86400), H0 = Math.floor(s0 % 86400 / 3600), M0 = Math.floor(s0 % 3600 / 60); return n + (D0 ? D0 + 'd' + (H0 ? ' ' + H0 + 'h' : '') : H0 ? H0 + 'h' + (M0 ? ' ' + M0 + 'm' : '') : M0 ? M0 + 'm' : Math.round(s0) + 's'); }
  function lineX(D, ctx, d, g, s, col, lw, act) {
    var A = g.px[0], B = g.px[1]; if (!ok(A) || !ok(B)) return;
    var p0 = d.pts[0], p1 = d.pts[1];
    if (s.le === 1) endArrow(ctx, A.x, A.y, B.x, B.y, lw, col);
    if (s.re === 1 && d.k !== 'arrow') endArrow(ctx, B.x, B.y, A.x, A.y, lw, col);
    /* the text, along the line and turned with it, never upside down */
    if (s.x) {
      var ang = Math.atan2(B.y - A.y, B.x - A.x), flip = Math.abs(ang) > Math.PI / 2, L0 = Math.hypot(B.x - A.x, B.y - A.y);
      var th = s.th || 'c', tv = s.tv || 't', fs = s.fs || 14, ax = th === 'c' ? (A.x + B.x) / 2 : (th === 'l') !== flip ? A.x : B.x, ay = th === 'c' ? (A.y + B.y) / 2 : (th === 'l') !== flip ? A.y : B.y;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(flip ? ang + Math.PI : ang); ctx.setLineDash([]);
      ctx.font = (s.ti ? 'italic ' : '') + (s.bo ? '700 ' : '400 ') + fs + 'px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, Vazirmatn, sans-serif';
      ctx.fillStyle = /^#[0-9a-f]{6}$/i.test(s.tc || '') ? s.tc : (s.c || DEF.c); ctx.textAlign = th === 'c' ? 'center' : th === 'l' ? 'left' : 'right';
      /* owner 2026-12-18: the text sat far from its line, because the font's whole box (with the room Persian and Kurdish
         letters keep below the line) was measured. It is now placed by the letters' own ink, a few pixels off the line, as in TradingView. */
      ctx.textBaseline = 'alphabetic';
      var lines = String(s.x).split('\n'), lh = fs * 1.25, ox = th === 'l' ? 4 : th === 'r' ? -4 : 0, mt = lines.map(function (t) { return ctx.measureText(t || ' '); });
      var asc = function (m) { return m.actualBoundingBoxAscent > 0 ? m.actualBoundingBoxAscent : fs * 0.72; }, dsc = function (m) { return m.actualBoundingBoxDescent >= 0 ? m.actualBoundingBoxDescent : fs * 0.2; };
      var nL = lines.length, oy = tv === 't' ? -3 - dsc(mt[nL - 1]) - (nL - 1) * lh : tv === 'b' ? 3 + asc(mt[0]) : (asc(mt[0]) - dsc(mt[nL - 1])) / 2 - (nL - 1) * lh / 2;
      if (L0 > 4) lines.forEach(function (t, i) { ctx.fillText(t, ox, oy + i * lh); });
      ctx.restore();
    }
    var sts = Array.isArray(s.sts) ? s.sts : d.k === 'info' ? STALL : [], always = s.sa != null ? !!s.sa : d.k === 'info';
    if (!sts.length || !(always || act)) return;
    var bars = D.o.bars(), sec = D.o.sec(), nb = Math.round(t2l(bars, p1.t, sec) - t2l(bars, p0.t, sec)), ch = p1.p - p0.p, sym = D.o.sym ? D.o.sym() : '';
    var dp = P_.precFor ? P_.precFor(sym, p0.p) : 2, tk = Math.round(ch * Math.pow(10, dp)), sg = function (v) { return v < 0 ? '−' : ''; };
    var has = function (x) { return sts.indexOf(x) >= 0; }, rows = [];
    var r1 = []; if (has('pr')) r1.push(sg(ch) + D.o.fmt(Math.abs(ch))); if (has('pc')) r1.push('(' + sg(ch) + Math.abs(pct(p0.p, p1.p)).toFixed(2) + '%)'); var r1s = r1.join(' ');
    if (has('pp')) r1s += (r1s ? ', ' : '') + sg(tk) + Math.abs(tk).toLocaleString('en-US'); if (r1s) rows.push(['pr', r1s]);
    var r2 = ''; if (has('br')) r2 = sg(nb) + Math.abs(nb) + ' ' + D.o.T('bars'); if (has('dr')) r2 += r2 ? ' (' + durTV(p1.t - p0.t) + ')' : durTV(p1.t - p0.t);
    if (has('ds')) r2 += (r2 ? ', ' : '') + D.o.T('stDistance') + ': ' + Math.round(Math.hypot(B.x - A.x, B.y - A.y)) + ' px'; if (r2) rows.push(['br', r2]);
    if (has('an')) rows.push(['an', (Math.atan2(A.y - B.y, B.x - A.x) * 180 / Math.PI).toFixed(2) + '°']);
    if (!rows.length) return;
    ctx.save(); ctx.setLineDash([]); ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, Vazirmatn, sans-serif';
    var bw = 0; rows.forEach(function (r) { bw = Math.max(bw, ctx.measureText(iso(r[1])).width); }); bw += 48; var lh2 = 22, bh = rows.length * lh2 + 12;
    var sp = s.sp || 'r', P0 = sp === 'l' ? A : sp === 'r' ? B : { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    var cw = ctx.canvas.clientWidth || ctx.canvas.width, chh = ctx.canvas.clientHeight || ctx.canvas.height, bx = P0.x + 10, by = P0.y + 12;
    if (bx + bw > cw - 4) bx = P0.x - 10 - bw; if (by + bh > chh - 4) by = P0.y - 12 - bh; bx = Math.max(4, bx); by = Math.max(4, by);
    ctx.fillStyle = 'rgba(74,74,74,.86)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 4); else ctx.rect(bx, by, bw, bh); ctx.fill();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    rows.forEach(function (r, i) {
      var cy = by + 6 + lh2 * i + lh2 / 2, ix = bx + 12; ctx.strokeStyle = '#dbdbdb'; ctx.fillStyle = '#dbdbdb'; ctx.lineWidth = 1;
      ctx.beginPath();
      if (r[0] === 'pr') { ctx.moveTo(ix + 2, cy - 6); ctx.lineTo(ix + 10, cy - 6); ctx.moveTo(ix + 6, cy - 4); ctx.lineTo(ix + 6, cy + 6); ctx.moveTo(ix + 3, cy - 1); ctx.lineTo(ix + 6, cy - 4); ctx.lineTo(ix + 9, cy - 1); ctx.moveTo(ix + 2, cy + 6); ctx.lineTo(ix + 10, cy + 6); }
      else if (r[0] === 'br') { ctx.moveTo(ix, cy - 5); ctx.lineTo(ix, cy + 5); ctx.moveTo(ix + 12, cy - 5); ctx.lineTo(ix + 12, cy + 5); ctx.moveTo(ix + 3, cy); ctx.lineTo(ix + 9, cy); ctx.moveTo(ix + 5, cy - 2); ctx.lineTo(ix + 3, cy); ctx.lineTo(ix + 5, cy + 2); ctx.moveTo(ix + 7, cy - 2); ctx.lineTo(ix + 9, cy); ctx.lineTo(ix + 7, cy + 2); }
      else { ctx.moveTo(ix + 9, cy - 6); ctx.lineTo(ix + 1, cy + 5); ctx.lineTo(ix + 12, cy + 5); ctx.moveTo(ix + 6, cy + 5); ctx.arc(ix + 1, cy + 5, 5, 0, -0.9, true); }
      ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.fillText(iso(r[1]), bx + 34, cy + 0.5);
    });
    ctx.restore();
  }
  var GEO = {}, P_ = P;
  P.big = P.big || function (v) { var a = Math.abs(v); return a >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : a >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : String(Math.round(v)); };
  function L(g, x0, y0, x1, y1, o) { var op = { t: 'l', p: [x0, y0, x1, y1] }; if (o) for (var k in o) op[k] = o[k]; g.ops.push(op); return op; }
  function PL(g, pts, o) { var op = { t: 'pl', p: pts }; if (o) for (var k in o) op[k] = o[k]; g.ops.push(op); return op; }
  function LAB_(g, s, x, y, o) { var op = { t: 'lab', s: s, x: x, y: y }; if (o) for (var k in o) op[k] = o[k]; g.ops.push(op); return op; }
  /* TradingView's text tools (Text, Anchored text, Note, Pin, Signpost, Comment, Callout): each one's Text tab holds the
     text colour, size, bold and italic, Background and Border (each on or off with its colour) and, for Text, Text wrap.
     RTD is what each tool is born with; rts() turns a drawing's settings into what rtxDraw needs. */
  var TVF = '-apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, Vazirmatn, sans-serif';
  var RTD = {
    text: { tc: null, bgo: false, bgc: null, bga: 0.25, bdo: false, fs: 14 }, atext: { tc: null, bgo: false, bgc: null, bga: 0.25, bdo: false, fs: 14 },
    note: { tc: '#e5e7eb', bgo: true, bgc: '#1f1f24', bga: 1, bdo: true, fs: 12 }, pin: { tc: '#e5e7eb', bgo: true, bgc: '#1f1f24', bga: 1, bdo: true, fs: 12 },
    signpost: { tc: '#0b0b0c', bgo: true, bgc: null, bga: 0.92, bdo: false, fs: 12 }, comment: { tc: '#0b0b0c', bgo: true, bgc: null, bga: 0.92, bdo: false, fs: 12 },
    callout: { tc: '#0b0b0c', bgo: true, bgc: null, bga: 0.92, bdo: false, fs: 12 }
  };
  function rts(k, s) {
    var d = RTD[k] || RTD.signpost, c = s.c || DEF.c, bgo = typeof s.bgo === 'boolean' ? s.bgo : d.bgo, bdo = typeof s.bdo === 'boolean' ? s.bdo : d.bdo;
    var bgc = s.bgc || d.bgc || c;
    return { fg: s.tc || d.tc || c, bg: bgo ? rgba(bgc, s.bga != null ? s.bga : d.bga) : null, bgc: bgc, bd: bdo ? s.bdc || c : null, b: !!s.bo, it: !!s.ti, fs: s.fs || d.fs };
  }
  function RTX_(g, k, s, txt, x, y, o) { var r = rts(k, s), op = { t: 'rtx', s: txt, x: x, y: y, fs: r.fs, b: r.b, it: r.it, fg: r.fg, bg: r.bg, bd: r.bd }; if (o) for (var q in o) op[q] = o[q]; g.ops.push(op); return op; }
  /* draws text that may run over several lines (and wrap at o.wrap pixels) on an optional rounded plate and border;
     ax: l c r (where x sits), ay: t m b (where y sits). Returns the box [x, y, w, h]. */
  function rtxDraw(ctx, o) {
    var fs = o.fs || 12; ctx.font = (o.it ? 'italic ' : '') + (o.b ? '700 ' : '400 ') + fs + 'px ' + TVF;
    var L = [];
    String(o.s == null ? '' : o.s).split('\n').forEach(function (t) {
      if (!o.wrap) { L.push(t); return; }
      var cur = ''; t.split(' ').forEach(function (w) { var nx = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(nx).width > o.wrap) { L.push(cur); cur = w; } else cur = nx; }); L.push(cur);
    });
    var lh = Math.round(fs * 1.35), mw = 0; L.forEach(function (t) { mw = Math.max(mw, ctx.measureText(t).width); });
    var plate = o.bg || o.bd, pad = o.pad != null ? o.pad : plate ? Math.round(fs * 0.55) : 0, w = mw + pad * 2, hh = L.length * lh + pad * 2;
    var x0 = o.ax === 'c' ? o.x - w / 2 : o.ax === 'r' ? o.x - w : o.x, y0 = o.ay === 'b' ? o.y - hh : o.ay === 't' ? o.y : o.y - hh / 2;
    ctx.setLineDash([]);
    if (plate) {
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x0, y0, w, hh, o.r != null ? o.r : 4); else ctx.rect(x0, y0, w, hh);
      if (o.bg) { ctx.fillStyle = o.bg; ctx.fill(); } if (o.bd) { ctx.lineWidth = 1; ctx.strokeStyle = o.bd; ctx.stroke(); }
    }
    ctx.fillStyle = o.fg; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    L.forEach(function (t, i) { ctx.fillText(t, x0 + pad, y0 + pad + lh * i + lh / 2 + 0.5); });
    return [x0, y0, Math.max(w, 6), Math.max(hh, fs)];
  }
  function RAY(g, A, B, mode, W, H, o) {
    if (!A || !B || A.y == null || B.y == null) return;
    var E = mode ? toEdge(A.x, A.y, B.x, B.y, W, H) : [B.x, B.y], S = mode === 2 ? toEdge(B.x, B.y, A.x, A.y, W, H) : [A.x, A.y];
    return L(g, S[0], S[1], E[0], E[1], o);
  }
  function ok(p) { return p && p.x != null && p.y != null; }

  /* ---- lines */
  GEO.angle = function (D, d, g, P, W, H) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; L(g, a.x, a.y, b.x, b.y);
    var r = Math.max(24, Math.min(70, Math.hypot(b.x - a.x, b.y - a.y) * 0.4)), dir = b.x >= a.x ? 1 : -1, ang = Math.atan2(b.y - a.y, b.x - a.x);
    L(g, a.x, a.y, a.x + dir * r * 1.4, a.y, { d: 1, ga: 0.7 });
    var base = dir > 0 ? 0 : Math.PI; PL(g, ell(a.x, a.y, r, r, Math.min(base, ang), Math.max(base, ang)), { ga: 0.8 });
    var deg = Math.atan2(a.y - b.y, Math.abs(b.x - a.x)) * 180 / Math.PI;
    LAB_(g, iso(deg.toFixed(1) + '°'), a.x + dir * (r + 8), a.y + (b.y < a.y ? -12 : 12), { align: dir > 0 ? 'left' : 'right' });
  };
  GEO.cross = function (D, d, g, P, W, H) { var a = P[0]; if (!ok(a)) return; L(g, 0, a.y, W, a.y); L(g, a.x, 0, a.x, H); };

  /* ---- channels */
  GEO.regress = function (D, d, g, P, W, H, s) {
    var bars = D.o.bars(), t0 = Math.min(d.pts[0].t, d.pts[1].t), t1 = Math.max(d.pts[0].t, d.pts[1].t), xs = [], ys = [], i;
    for (i = 0; i < bars.length; i++) if (bars[i].t >= t0 && bars[i].t <= t1) { xs.push(i); ys.push(bars[i].c); }
    var n = xs.length; if (n < 2) { if (ok(P[0]) && ok(P[1])) L(g, P[0].x, P[0].y, P[1].x, P[1].y, { d: 1 }); return; }
    var mx = 0, my = 0; for (i = 0; i < n; i++) { mx += xs[i]; my += ys[i]; } mx /= n; my /= n;
    var sxy = 0, sxx = 0; for (i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) * (xs[i] - mx); }
    var m = sxx ? sxy / sxx : 0, c = my - m * mx, sd = 0; for (i = 0; i < n; i++) { var e = ys[i] - (m * xs[i] + c); sd += e * e; } sd = Math.sqrt(sd / n);
    var dv = s.dv || 2, ts = D.o.chart.timeScale(), x0 = P_.lx(ts, xs[0]), x1 = P_.lx(ts, xs[n - 1]), se = D.o.series;
    function ln(off) { var A = { x: x0, y: se.priceToCoordinate(m * xs[0] + c + off) }, B = { x: x1, y: se.priceToCoordinate(m * xs[n - 1] + c + off) }; return [A, B]; }
    var U = ln(dv * sd), M = ln(0), Lo = ln(-dv * sd);
    if (!ok(U[0]) || !ok(Lo[1]) || x0 == null || x1 == null) return;
    var mode = s.r ? 1 : 0, u = RAY(g, U[0], U[1], mode, W, H), lo = RAY(g, Lo[0], Lo[1], mode, W, H); RAY(g, M[0], M[1], mode, W, H, { d: 1 });
    if (u && lo) g.ops.unshift({ t: 'pl', p: [[u.p[0], u.p[1]], [u.p[2], u.p[3]], [lo.p[2], lo.p[3]], [lo.p[0], lo.p[1]]], fill: 0.07, nostroke: 1 });
    LAB_(g, iso('σ ' + D.o.fmt(sd) + ' · ×' + dv), x1 + 6, U[1].y, { align: 'left' });
  };
  /* TradingView's Flat top/bottom and Disjoint channel: Extend none, left, right or both (the two lines share the
     same ends, so the background stays a true band), the line ends, Prices at the corners, text along line #1 */
  function ext2(A, B, md, W) {
    var dx = B.x - A.x, sl = dx ? (B.y - A.y) / dx : 0, dir = dx >= 0 ? 1 : -1, xs = A.x, xe = B.x;
    if (dx && (md === 2 || md === 3)) xs = dir > 0 ? -W : 2 * W;
    if (dx && (md === 1 || md === 2)) xe = dir > 0 ? 2 * W : -W;
    return [xs, A.y + sl * (xs - A.x), xe, A.y + sl * (xe - A.x)];
  }
  function chan2(D, d, g, s, A, B, C, E, prc, W) {
    var md = s.l && s.r ? 2 : s.r ? 1 : s.l ? 3 : 0, t1 = ext2(A, B, md, W); L(g, t1[0], t1[1], t1[2], t1[3]); g.ends = [t1];
    if (!ok(C) || !ok(E)) return;
    var t2 = ext2(C, E, md, W); L(g, t2[0], t2[1], t2[2], t2[3]); g.ends.push(t2);
    g.ops.unshift({ t: 'pl', p: [[t1[0], t1[1]], [t1[2], t1[3]], [t2[2], t2[3]], [t2[0], t2[1]]], fill: 0.08, nostroke: 1 });
    if (!s.pv) return;
    /* each price sits beside its own point, outside the channel's ends, so it never covers the text along line #1 */
    var fs = s.pvf || 12, pc = /^#[0-9a-f]{6}$/i.test(s.pvc || '') ? s.pvc : (s.c || DEF.c);
    [[A, prc[0], B], [B, prc[1], A], [C, prc[2], E], [E, prc[3], C]].forEach(function (z) {
      if (z[1] == null || !isFinite(z[1])) return; var lf = z[0].x <= z[2].x;
      g.ops.push({ t: 'txt', s: iso(D.o.fmt(z[1])), x: z[0].x + (lf ? -8 : 8), y: z[0].y, c: pc, fs: fs, tv: 1, b: !!s.pvb, it: !!s.pvi, align: lf ? 'right' : 'left' });
    });
  }
  GEO.flat = function (D, d, g, P, W, H, s) {
    var a = P[0], b = P[1], c = P[2]; if (!ok(a) || !ok(b)) return;
    var C = ok(c) ? { x: a.x, y: c.y } : null, E = ok(c) ? { x: b.x, y: c.y } : null, q = d.pts;
    chan2(D, d, g, s, a, b, C, E, [q[0].p, q[1].p, q[2] && q[2].p, q[2] && q[2].p], W);
  };
  GEO.disjoint = function (D, d, g, P, W, H, s) {
    /* the second line is the first one's mirror: it starts at point #3 and runs as long, its price moving the other way
       (a drawing made earlier with a free fourth point keeps it) */
    var a = P[0], b = P[1], c = P[2], q = d.pts; if (!ok(a) || !ok(b)) return;
    var e = P[3], pe = q[3] ? q[3].p : null;
    if (ok(c) && !q[3]) {
      pe = q[2].p - (q[1].p - q[0].p); e = D.toPx({ t: q[2].t + (q[1].t - q[0].t), p: pe });
      if (!ok(e)) e = { x: c.x + (b.x - a.x), y: c.y - (b.y - a.y) };
    }
    chan2(D, d, g, s, a, b, c, e, [q[0].p, q[1].p, q[2] && q[2].p, pe], W);
  };

  /* ---- pitchforks: Andrews (in pitch above), Schiff, modified Schiff, inside */
  /* the pitchfork's 0.5 lines: from half way between the median's foot and each outer point, parallel to the median */
  function forkHalf(D, O, a, b, M, W, H) {
    var dT = M.t - O.t, dP = M.p - O.p, out = [];
    [a, b].forEach(function (q) {
      var s0 = { t: (M.t + q.t) / 2, p: (M.p + q.p) / 2 }, A = D.toPx(s0), B = D.toPx({ t: s0.t + dT, p: s0.p + dP });
      if (!ok(A) || !ok(B)) return; var E = toEdge(A.x, A.y, B.x, B.y, W, H); out.push([A.x, A.y, E[0], E[1]]);
    });
    return out;
  }
  function fork(D, d, g, W, H, O) {
    var a = d.pts[1], b = d.pts[2], M = { t: (a.t + b.t) / 2, p: (a.p + b.p) / 2 }, o = D.toPx(O), m = D.toPx(M), pa = D.toPx(a), pb = D.toPx(b);
    if (!ok(o) || !ok(m) || !ok(pa) || !ok(pb)) return;
    var dT = M.t - O.t, dP = M.p - O.p, u1 = D.toPx({ t: a.t + dT, p: a.p + dP }), u2 = D.toPx({ t: b.t + dT, p: b.p + dP });
    var l0 = RAY(g, o, m, 1, W, H), l1 = RAY(g, pa, u1, 1, W, H), l2 = RAY(g, pb, u2, 1, W, H); L(g, pa.x, pa.y, pb.x, pb.y);
    forkHalf(D, O, a, b, M, W, H).forEach(function (l) { L(g, l[0], l[1], l[2], l[3], { ga: 0.75 }); });
    if (ok(D.toPx(d.pts[0])) && (O.t !== d.pts[0].t || O.p !== d.pts[0].p)) { var p0 = D.toPx(d.pts[0]); L(g, p0.x, p0.y, o.x, o.y, { d: 1, ga: 0.6 }); }
    if (l1 && l2) g.ops.unshift({ t: 'pl', p: [[l1.p[0], l1.p[1]], [l1.p[2], l1.p[3]], [l2.p[2], l2.p[3]], [l2.p[0], l2.p[1]]], fill: 0.07, nostroke: 1 });
    return l0;
  }
  /* TradingView's pitchfork (owner 2026-12-16): the median, then its levels (0.25 … 2) on both sides, each with its own
     colour, thickness and style, the background between neighbouring levels in the outer level's colour, Extend lines,
     and Style — Original, Schiff, Modified Schiff or Inside — on any of the four tools */
  var PFTV = [[0.25, '#ffb74d', 0], [0.382, '#81c784', 0], [0.5, '#089981', 1], [0.618, '#089981', 0], [0.75, '#00acc1', 0], [1, '#2962ff', 1], [1.5, '#9c27b0', 0], [1.75, '#e91e63', 0], [2, '#f77c80', 0]];
  var PFK = ['pitch', 'schiff', 'mschiff', 'inside'];
  function pfLv(s) {
    if (Array.isArray(s.pfl) && s.pfl.length) return s.pfl.map(function (L) { return { v: +L.v, on: !!L.on, c: L.c || '#2962ff', w: L.w || 1, d: L.d || 0 }; });
    return PFTV.map(function (z) { return { v: z[0], c: z[1], on: !!z[2], w: 1, d: 0 }; });
  }
  function pfGeo(D, d, g, P, W, H, s, k) {
    if (d.pts.length < 3) return base2(g, P);
    var A = d.pts[0], B = d.pts[1], C = d.pts[2], st = s.ps != null && PFK[s.ps] ? PFK[s.ps] : k, M = { t: (B.t + C.t) / 2, p: (B.p + C.p) / 2 };
    var O = st === 'schiff' ? { t: A.t, p: (A.p + B.p) / 2 } : st === 'mschiff' ? { t: (A.t + B.t) / 2, p: (A.p + B.p) / 2 } : A;
    var Q1 = st === 'inside' ? { t: (A.t + B.t) / 2, p: (A.p + B.p) / 2 } : B, Q2 = st === 'inside' ? { t: (A.t + C.t) / 2, p: (A.p + C.p) / 2 } : C;
    var dT = M.t - O.t, dP = M.p - O.p, mode = s.pex ? 1 : 0, fa = s.fo != null ? +s.fo : 0.2;   /* TradingView: the lines end one median-length ahead; Extend lines runs them on to the right */
    function ln(S, o) { var a = D.toPx(S), b = D.toPx({ t: S.t + dT, p: S.p + dP }); if (!ok(a) || !ok(b)) return null; return RAY(g, a, b, mode, W, H, o); }
    var med = ln(M, null), o = D.toPx(O), m = D.toPx(M);
    if (ok(o) && ok(m) && med) { med.p[0] = o.x; med.p[1] = o.y; }
    var pb = D.toPx(B), pc = D.toPx(C); if (ok(pb) && ok(pc)) L(g, pb.x, pb.y, pc.x, pc.y);
    if (st !== 'pitch' && st !== 'inside') { var p0 = D.toPx(A); if (ok(p0) && ok(o)) L(g, p0.x, p0.y, o.x, o.y, { d: 1, ga: 0.6 }); }
    if (st === 'inside') { var pa = D.toPx(A); if (ok(pa) && ok(pb) && ok(pc)) { L(g, pa.x, pa.y, pb.x, pb.y, { d: 1, ga: 0.6 }); L(g, pa.x, pa.y, pc.x, pc.y, { d: 1, ga: 0.6 }); } }
    var lv = pfLv(s).filter(function (L) { return L.on && isFinite(L.v) && L.v > 0; }).sort(function (x, y) { return x.v - y.v; });
    [Q1, Q2].forEach(function (Q) {
      var prev = med && ok(m) ? { p: [m.x, m.y, med.p[2], med.p[3]] } : med;
      lv.forEach(function (L) {
        var op = ln({ t: M.t + (Q.t - M.t) * L.v, p: M.p + (Q.p - M.p) * L.v }, { c: L.c, w: L.w, d: L.d }); if (!op) return;
        if (prev && s.f !== false) g.ops.unshift({ t: 'pl', p: [[prev.p[0], prev.p[1]], [prev.p[2], prev.p[3]], [op.p[2], op.p[3]], [op.p[0], op.p[1]]], fill: fa, c: L.c, nostroke: 1 });
        prev = op;
      });
    });
  }
  PFK.forEach(function (k) { GEO[k] = function (D, d, g, P, W, H, s) { pfGeo(D, d, g, P, W, H, s || {}, k); }; });
  P.PFTV = PFTV; P.pfLv = pfLv;
  GEO.schiff0 = function (D, d, g, P, W, H) { if (d.pts.length < 3) return base2(g, P); fork(D, d, g, W, H, { t: d.pts[0].t, p: (d.pts[0].p + d.pts[1].p) / 2 }); };
  GEO.mschiff0 = function (D, d, g, P, W, H) { if (d.pts.length < 3) return base2(g, P); fork(D, d, g, W, H, { t: (d.pts[0].t + d.pts[1].t) / 2, p: (d.pts[0].p + d.pts[1].p) / 2 }); };
  GEO.inside0 = function (D, d, g, P, W, H) {
    if (d.pts.length < 3) return base2(g, P); var A = d.pts[0], B = d.pts[1], C = d.pts[2], M = { t: (B.t + C.t) / 2, p: (B.p + C.p) / 2 };
    var o = D.toPx(A), m = D.toPx(M); if (!ok(o) || !ok(m)) return; RAY(g, o, m, 1, W, H);
    var dT = M.t - A.t, dP = M.p - A.p, b1 = { t: (A.t + B.t) / 2, p: (A.p + B.p) / 2 }, c1 = { t: (A.t + C.t) / 2, p: (A.p + C.p) / 2 };
    var l1 = RAY(g, D.toPx(b1), D.toPx({ t: b1.t + dT, p: b1.p + dP }), 1, W, H), l2 = RAY(g, D.toPx(c1), D.toPx({ t: c1.t + dT, p: c1.p + dP }), 1, W, H);
    var pb = D.toPx(B), pc = D.toPx(C); if (ok(pb) && ok(pc)) { L(g, o.x, o.y, pb.x, pb.y, { d: 1, ga: 0.6 }); L(g, o.x, o.y, pc.x, pc.y, { d: 1, ga: 0.6 }); L(g, pb.x, pb.y, pc.x, pc.y, { d: 1, ga: 0.6 }); }
    if (l1 && l2) g.ops.unshift({ t: 'pl', p: [[l1.p[0], l1.p[1]], [l1.p[2], l1.p[3]], [l2.p[2], l2.p[3]], [l2.p[0], l2.p[1]]], fill: 0.07, nostroke: 1 });
  };

  /* ---- Fibonacci and Gann */
  /* while the first two anchors are placed, the base line follows the pointer, as in TradingView, at any slope */
  function base2(g, P) { if (ok(P[0]) && ok(P[1])) L(g, P[0].x, P[0].y, P[1].x, P[1].y, {}); }
  /* TradingView's Fib channel (owner 2026-12-15 23:07): its 24 levels (the ones switched on, each in its own colour) as
     lines parallel to the base line, the band between neighbouring levels in the outer level's colour, Levels line width
     and style, Extend, and the labels («0.236 (351.29)», Levels as values or percents, Prices) Left / Center / Right and
     Top / Middle / Bottom in the Font size, in the level's colour */
  GEO.fibch = function (D, d, g, P, W, H, s) {
    if (d.pts.length < 3) return base2(g, P); var A = d.pts[0], B = d.pts[1], C = d.pts[2], tB = B.t - A.t, at = tB ? A.p + (B.p - A.p) * (C.t - A.t) / tB : A.p, off = C.p - at;
    var lv = fibLv('fibch', s).filter(function (L) { return L.on && isFinite(L.v); }).sort(function (x, y) { return x.v - y.v; }), out = [];
    var L0 = A.t <= B.t ? A : B, R0 = A.t <= B.t ? B : A, lw = s.lw || 1, ld = s.ld || 0, fa = s.fo != null ? +s.fo : 0.2;
    lv.forEach(function (Lv) {
      var a = D.toPx({ t: L0.t, p: L0.p + off * Lv.v }), b = D.toPx({ t: R0.t, p: R0.p + off * Lv.v }); if (!ok(a) || !ok(b)) return;
      var S = s.l && (a.x !== b.x || a.y !== b.y) ? toEdge(b.x, b.y, a.x, a.y, W, H) : [a.x, a.y], E = s.r && (a.x !== b.x || a.y !== b.y) ? toEdge(a.x, a.y, b.x, b.y, W, H) : [b.x, b.y];
      out.push({ L: Lv, a: a, b: b, op: L(g, S[0], S[1], E[0], E[1], { c: Lv.c, w: lw, d: ld }), p: L0.p + off * Lv.v });
    });
    if (s.f !== false) for (var i = 1; i < out.length; i++) { var q = out[i - 1].op.p, r = out[i].op.p; g.ops.unshift({ t: 'pl', p: [[q[0], q[1]], [q[2], q[3]], [r[2], r[3]], [r[0], r[1]]], fill: 0.2, bga: fa, c: out[i].L.c, nostroke: 1 }); }
    var fbP = s.pr !== false, fbL = s.lvs !== false; if (!fbP && !fbL) return;
    var fh = s.lh || 'l', fv = s.lvv || 'm', fs = s.fs || 12, dy = fv === 't' ? -(fs / 2 + 2) : fv === 'b' ? fs / 2 + 2 : 0;
    out.forEach(function (o) {
      var r = o.L.v, t = (fbL ? (s.lm === 'p' ? +(r * 100).toFixed(1) + '%' : String(r)) : '') + (fbP ? (fbL ? ' (' + D.o.fmt(o.p) + ')' : D.o.fmt(o.p)) : '');
      var x = fh === 'c' ? (o.a.x + o.b.x) / 2 : fh === 'r' ? o.b.x + 4 : o.a.x - 4, y = fh === 'c' ? (o.a.y + o.b.y) / 2 : fh === 'r' ? o.b.y : o.a.y;
      g.ops.push({ t: 'txt', s: iso(t), x: x, y: y + dy, c: o.L.c, fs: fs, tv: 1, align: fh === 'c' ? 'center' : fh === 'r' ? 'left' : 'right' });
    });
  };
  function vlines(D, g, H, t0, dt, lv, top) {
    lv.forEach(function (r, i) { var q = D.toPx({ t: Math.round(t0 + dt * r), p: null }); if (!q || q.x == null) return; var c = FIBC[i % FIBC.length]; L(g, q.x, 0, q.x, H, { c: c, w: 1 }); LAB_(g, iso(String(r)), q.x + 3, top, { align: 'left', bg: rgba(c, 0.85) }); });
  }
  /* TradingView's Fib time zone / Trend-based Fib time: full-height lines at its levels, each in its own colour, with the
     Levels line width and style, an optional background between neighbours, the level numbers (Left / Center / Right,
     Top / Middle / Bottom, bottom right by default) in the level's colour, and the dashed trend line */
  function tvLines(D, g, H, k, s, t0, dt) {
    var lv = fibLv(k, s).filter(function (L) { return L.on && isFinite(L.v); }).sort(function (x, y) { return x.v - y.v; }), out = [];
    lv.forEach(function (Lv) { var q = D.toPx({ t: Math.round(t0 + dt * Lv.v), p: null }); if (!q || q.x == null) return; out.push({ L: Lv, x: q.x }); L(g, q.x, 0, q.x, H, { c: Lv.c, w: s.lw || 1, d: s.ld || 0 }); });
    if (k === 'fibtz' ? s.f === true : s.f !== false) for (var i = 1; i < out.length; i++) g.ops.unshift({ t: 'r', x: Math.min(out[i - 1].x, out[i].x), y: 0, w: Math.abs(out[i].x - out[i - 1].x), h: H, a: s.fo != null ? +s.fo : 0.2, c: out[i].L.c });
    if (s.lvs === false) return;
    var fh = s.lh || 'r', fv = s.lvv || 'b', fs = s.fs || 12, y = fv === 't' ? fs / 2 + 6 : fv === 'm' ? H / 2 : H - fs / 2 - 6;
    out.forEach(function (o) { var r = o.L.v; g.ops.push({ t: 'txt', s: iso(s.lm === 'p' ? +(r * 100).toFixed(1) + '%' : String(r)), x: fh === 'c' ? o.x : fh === 'l' ? o.x - 4 : o.x + 4, y: y, c: o.L.c, fs: fs, tv: 1, align: fh === 'c' ? 'center' : fh === 'l' ? 'right' : 'left' }); });
  }
  GEO.fibtz = function (D, d, g, P, W, H, s) {
    var dt = d.pts[1] ? d.pts[1].t - d.pts[0].t || D.o.sec() : D.o.sec(); tvLines(D, g, H, 'fibtz', s, d.pts[0].t, dt);
    if (s.tl !== false && ok(P[0]) && ok(P[1])) L(g, P[0].x, P[0].y, P[1].x, P[1].y, { d: 1 });
  };
  GEO.fibtime = function (D, d, g, P, W, H, s) {
    if (d.pts.length < 3) { if (ok(P[0]) && ok(P[1])) L(g, P[0].x, P[0].y, P[1].x, P[1].y, { d: 1 }); return; }
    var dt = d.pts[1].t - d.pts[0].t || D.o.sec(); tvLines(D, g, H, 'fibtime', s, d.pts[2].t, dt);
    if (s.tl !== false && ok(P[0]) && ok(P[1]) && ok(P[2])) PL(g, [[P[0].x, P[0].y], [P[1].x, P[1].y], [P[2].x, P[2].y]], { d: 1 });
  };
  /* TradingView's Fib speed resistance fan: rays from the first point through its price levels (on the second point's
     time) and its time levels (on the second point's price), each in its level's colour, the background between
     neighbouring rays in the colour of the level nearer 1, the grid at the levels inside the box, and the level numbers
     on the left, right, top and bottom; Reverse measures the levels from the other end */
  GEO.fibfan = function (D, d, g, P, W, H, s) {
    var a = P[0], A = d.pts[0], B = d.pts[1]; if (!ok(a) || !ok(P[1])) return; var b = P[1], w = s.w || 1, fa = s.fo != null ? +s.fo : 0.2, BIG = 4 * (W + H);
    function on(X) { return gbLv(X).filter(function (L) { return L.on && isFinite(L.v); }).sort(function (u, v) { return u.v - v.v; }); }
    var gp = on(s.gp), gt = on(s.gt), x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
    function far(q) { var dx = q.x - a.x, dy = q.y - a.y, n = Math.hypot(dx, dy); return n ? [a.x + dx / n * BIG, a.y + dy / n * BIG] : null; }
    function fan(lv, at) {
      var R = []; lv.forEach(function (L) { var q = at(L.v); if (!ok(q)) return; var F = far(q); if (!F) return; R.push({ L: L, q: q, F: F }); RAY(g, a, q, 1, W, H, { c: L.c, w: w }); });
      if (s.f !== false) for (var i = 1; i < R.length; i++) g.ops.unshift({ t: 'pl', p: [[a.x, a.y], R[i - 1].F, R[i].F], close: 1, fill: 0.2, bga: fa, c: R[i].L.c, nostroke: 1 });
      return R;
    }
    var pr = function (v) { return D.toPx({ t: B.t, p: s.rv ? A.p + (B.p - A.p) * v : B.p + (A.p - B.p) * v }); }, tm = function (v) { return D.toPx({ t: Math.round(s.rv ? A.t + (B.t - A.t) * v : B.t - (B.t - A.t) * v), p: B.p }); };
    var RP = fan(gp, pr), RT = fan(gt, tm), gc = /^#[0-9a-f]{6}$/i.test(s.gac || '') ? s.gac : '#153899';
    if (s.gan !== false) { RP.forEach(function (R) { L(g, x0, R.q.y, x1, R.q.y, { c: gc, w: 1, ga: 0.8 }); }); RT.forEach(function (R) { L(g, R.q.x, y0, R.q.x, y1, { c: gc, w: 1, ga: 0.8 }); }); }
    var fs = 11, lab = function (t, x, y, c, al) { g.ops.push({ t: 'txt', s: iso(t), x: x, y: y, c: c, fs: fs, tv: 1, align: al }); };
    RP.forEach(function (R) { if (s.gll !== false) lab(String(R.L.v), x0 - 6, R.q.y, R.L.c, 'right'); if (s.glr !== false) lab(String(R.L.v), x1 + 6, R.q.y, R.L.c, 'left'); });
    RT.forEach(function (R) { if (s.glt !== false) lab(String(R.L.v), R.q.x, y0 - fs / 2 - 5, R.L.c, 'center'); if (s.glb !== false) lab(String(R.L.v), R.q.x, y1 + fs / 2 + 5, R.L.c, 'center'); });
  };

  /* TradingView's Fib circles (around the middle of the two points, the 1 circle through both in each direction) and Fib
     speed resistance arcs (half circles around the first point, the 1 arc through the second): its levels each in its
     own colour with the Levels line width and style, the band between neighbouring rings in the outer level's colour,
     the level numbers (values or percents) at the bottom of each ring, and the dashed trend line */
  function rings(g, s, k, cx, cy, rx, ry, a0, a1, dir) {
    var lv = fibLv(k, s).filter(function (L) { return L.on && isFinite(L.v) && L.v > 0; }).sort(function (x, y) { return x.v - y.v; }), prev = null, fa = s.fo != null ? +s.fo : 0.2;
    lv.forEach(function (L) {
      var pts = ell(cx, cy, rx * L.v, ry * L.v, a0, a1); PL(g, pts, { c: L.c, w: s.lw || 1, d: s.ld || 0 });
      if (s.f !== false) g.ops.unshift({ t: 'pl', p: prev ? pts.concat(prev.slice().reverse()) : (a1 - a0 < 6 ? pts.concat([[cx, cy]]) : pts), close: 1, fill: 0.2, bga: fa, c: L.c, nostroke: 1 });
      if (s.lvs !== false) g.ops.push({ t: 'txt', s: iso(s.lm === 'p' ? +(L.v * 100).toFixed(1) + '%' : String(L.v)), x: cx, y: cy + dir * ry * L.v, c: L.c, fs: s.fs || 12, tv: 1, align: 'center' });
      prev = pts;
    });
  }
  GEO.fibcirc = function (D, d, g, P, W, H, s) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return;
    rings(g, s, 'fibcirc', (a.x + b.x) / 2, (a.y + b.y) / 2, Math.max(1, Math.abs(b.x - a.x) / 2), Math.max(1, Math.abs(b.y - a.y) / 2), 0, Math.PI * 2, 1);
    if (s.tl !== false) L(g, a.x, a.y, b.x, b.y, { d: 1 });
  };
  GEO.fibarc = function (D, d, g, P, W, H, s) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; var R = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)), dn = b.y >= a.y;
    if (s.fcl) rings(g, s, 'fibarc', a.x, a.y, R, R, 0, Math.PI * 2, dn ? 1 : -1);   /* TradingView's «Full circles» */
    else rings(g, s, 'fibarc', a.x, a.y, R, R, dn ? 0 : Math.PI, dn ? Math.PI : Math.PI * 2, dn ? 1 : -1);
    if (s.tl !== false) L(g, a.x, a.y, b.x, b.y, { d: 1 });
  };
  /* TradingView's Fib spiral: the golden spiral around the first point through the second, growing by φ every quarter
     turn, clockwise unless «Counterclockwise» is ticked, with the line from the first point to the second in the same style */
  GEO.fibspiral = function (D, d, g, P, W, H, s) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; var R = Math.hypot(b.x - a.x, b.y - a.y); if (R < 1) return;
    var th0 = Math.atan2(b.y - a.y, b.x - a.x), phi = 1.6180339887, lim = 3 * Math.max(W, H), pts = [], sg = (s || {}).ccw ? -1 : 1;
    for (var k = -720; k <= 720; k++) { var th = k * Math.PI / 90, r = R * Math.pow(phi, th / (Math.PI / 2)); if (r < 0.5) continue; if (r > lim) break; pts.push([a.x + r * Math.cos(th0 + sg * th), a.y + r * Math.sin(th0 + sg * th)]); }
    PL(g, pts); L(g, a.x, a.y, b.x, b.y);
  };
  /* TradingView's Pitchfan: the median from the first point through the middle of the other two, the line between
     them, and for each level a pair of rays through the points that far from the middle toward each end, in the
     level's colour; the band between neighbouring rays in the outer level's colour */
  GEO.pitchfan = function (D, d, g, P, W, H, s) {
    var a = P[0], b = P[1], c = P[2]; if (!ok(a) || !ok(b)) return; if (!ok(c)) { L(g, a.x, a.y, b.x, b.y); return; }
    var m = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 }, BIG = 4 * (W + H), fa = s.fo != null ? +s.fo : 0.2;
    function far(q) { var dx = q.x - a.x, dy = q.y - a.y, n = Math.hypot(dx, dy) || 1; return [a.x + dx / n * BIG, a.y + dy / n * BIG]; }
    var lv = fibLv('pitchfan', s).filter(function (L) { return L.on && isFinite(L.v) && L.v > 0; }).sort(function (x, y) { return x.v - y.v; });
    [b, c].forEach(function (e) {
      var prev = far(m);
      lv.forEach(function (L) {
        var q = { x: m.x + (e.x - m.x) * L.v, y: m.y + (e.y - m.y) * L.v }, f = far(q);
        if (s.f !== false) g.ops.unshift({ t: 'pl', p: [[a.x, a.y], prev, f], close: 1, fill: 0.2, bga: fa, c: L.c, nostroke: 1 });
        RAY(g, a, q, 1, W, H, { c: L.c, w: s.lw || 1, d: s.ld || 0 }); prev = f;
      });
    });
    RAY(g, a, m, 1, W, H); L(g, b.x, b.y, c.x, c.y);
  };
  /* TradingView's Fib wedge: from the first point toward the second and the third, each side as long as the first to
     the second; an arc for each level between the sides, in its colour, the band between arcs in the outer level's
     colour, and the level numbers just inside each arc on the middle line */
  GEO.fibwedge = function (D, d, g, P, W, H, s) {
    var a = P[0], b = P[1], c = P[2]; if (!ok(a) || !ok(b)) return; if (!ok(c)) { L(g, a.x, a.y, b.x, b.y); return; }
    var R = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)), a0 = Math.atan2(b.y - a.y, b.x - a.x), a1 = Math.atan2(c.y - a.y, c.x - a.x), dA = a1 - a0;
    while (dA > Math.PI) dA -= 2 * Math.PI; while (dA <= -Math.PI) dA += 2 * Math.PI;
    var am = a0 + dA / 2, rt = Math.cos(am) >= 0, fa = s.fo != null ? +s.fo : 0.2, prev = null;
    var lv = fibLv('fibwedge', s).filter(function (L) { return L.on && isFinite(L.v) && L.v > 0; }).sort(function (x, y) { return x.v - y.v; });
    lv.forEach(function (L) {
      var r = R * L.v, pts = ell(a.x, a.y, r, r, a0, a0 + dA); PL(g, pts, { c: L.c, w: s.lw || 1, d: s.ld || 0 });
      if (s.f !== false) g.ops.unshift({ t: 'pl', p: prev ? pts.concat(prev.slice().reverse()) : pts.concat([[a.x, a.y]]), close: 1, fill: 0.2, bga: fa, c: L.c, nostroke: 1 });
      if (s.lvs !== false) g.ops.push({ t: 'txt', s: iso(s.lm === 'p' ? +(L.v * 100).toFixed(1) + '%' : String(L.v)), x: a.x + (r - 4) * Math.cos(am) * (rt ? 1 : 1), y: a.y + (r - 4) * Math.sin(am), c: L.c, fs: s.fs || 12, tv: 1, align: rt ? 'right' : 'left' });
      prev = pts;
    });
    if (s.tl !== false) { L(g, a.x, a.y, a.x + R * Math.cos(a0), a.y + R * Math.sin(a0)); L(g, a.x, a.y, a.x + R * Math.cos(a1), a.y + R * Math.sin(a1)); }
  };
  /* TradingView's Gann box (owner 2026-12-16): price levels and time levels, each with its tick, value and colour;
     labels on the left, right, top and bottom in the level's colour; a background between neighbouring levels in
     the outer level's colour, one for the price levels and one for the time levels; Angles from the four corners
     to every level on the far sides; Reverse counts the levels from the other corner */
  var GBTV = [[0, '#787b86'], [0.25, '#ff9800'], [0.382, '#00bcd4'], [0.5, '#4caf50'], [0.618, '#089981'], [0.75, '#2962ff'], [1, '#787b86']];
  function gbLv(a) { return Array.isArray(a) && a.length ? a.map(function (L) { return { v: +L.v, on: !!L.on, c: L.c || '#787b86' }; }) : GBTV.map(function (z) { return { v: z[0], on: true, c: z[1] }; }); }
  GEO.gannbox = function (D, d, g, P, W, H, s) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return;
    var rv = !!s.rv, ox = rv ? b.x : a.x, oy = rv ? b.y : a.y, dx = (rv ? a.x : b.x) - ox, dy = (rv ? a.y : b.y) - oy;
    var x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y), fs = s.fs || 12;
    function on(A) { return gbLv(A).filter(function (L) { return L.on && isFinite(L.v); }).sort(function (u, v) { return u.v - v.v; }); }
    var pl = on(s.gp), tl = on(s.gt), i;
    if (s.f !== false) for (i = 1; i < pl.length; i++) { var ya = oy + dy * pl[i - 1].v, yb = oy + dy * pl[i].v; g.ops.push({ t: 'r', x: x0, y: Math.min(ya, yb), w: x1 - x0, h: Math.abs(yb - ya), a: s.fo != null ? +s.fo : 0.2, c: pl[i].c }); }
    if (s.f2 !== false) for (i = 1; i < tl.length; i++) { var xa = ox + dx * tl[i - 1].v, xb = ox + dx * tl[i].v; g.ops.push({ t: 'r', x: Math.min(xa, xb), y: y0, w: Math.abs(xb - xa), h: y1 - y0, a: s.fo2 != null ? +s.fo2 : 0.2, c: tl[i].c }); }
    if (s.gan) [[a.x, a.y], [b.x, a.y], [a.x, b.y], [b.x, b.y]].forEach(function (C) {
      var fx = C[0] === a.x ? b.x : a.x, fy = C[1] === a.y ? b.y : a.y;
      pl.forEach(function (Q) { L(g, C[0], C[1], fx, oy + dy * Q.v, { c: s.gac || '#787b86', w: 1, d: 0 }); });
      tl.forEach(function (Q) { L(g, C[0], C[1], ox + dx * Q.v, fy, { c: s.gac || '#787b86', w: 1, d: 0 }); });
    });
    pl.forEach(function (Q) {
      var y = oy + dy * Q.v, tx = iso(String(Q.v)); L(g, x0, y, x1, y, { c: Q.c, w: 1, d: 0 });
      if (s.gll !== false) g.ops.push({ t: 'txt', s: tx, x: x0 - 6, y: y, c: Q.c, fs: fs, align: 'right', tv: 1 });
      if (s.glr !== false) g.ops.push({ t: 'txt', s: tx, x: x1 + 6, y: y, c: Q.c, fs: fs, align: 'left', tv: 1 });
    });
    tl.forEach(function (Q) {
      var x = ox + dx * Q.v, tx = iso(String(Q.v)); L(g, x, y0, x, y1, { c: Q.c, w: 1, d: 0 });
      if (s.glt !== false) g.ops.push({ t: 'txt', s: tx, x: x, y: y0 - fs / 2 - 5, c: Q.c, fs: fs, align: 'center', tv: 1 });
      if (s.glb !== false) g.ops.push({ t: 'txt', s: tx, x: x, y: y1 + fs / 2 + 5, c: Q.c, fs: fs, align: 'center', tv: 1 });
    });
  };
  P.GBTV = GBTV; P.gbLv = gbLv;
  /* Gann square fixed, as in TradingView: the second click sets only the time; the price side follows from a fixed
     price per bar (taken from the chart's scale when it is drawn, so it starts out square on screen, and kept as price
     per second so it stays the same square on any timeframe). Levels, nine fans and eleven arcs from the anchor corner;
     Reverse starts the fans and arcs from the other corner. */
  /* TradingView's Gann square and Gann square fixed (owner 2026-12-16): six levels (0 … 5) across the square, eleven
     fans (8x1 … 1x8) and eleven arcs (1x0 … 5x1) from the anchor corner, each with its tick, colour, thickness and
     style, the background between neighbouring arcs in the outer arc's colour, Reverse; the Gann square also shows
     its price range, bar count and price/bar ratio */
  var GQL = [['0', '#787b86'], ['1', '#ff9800'], ['2', '#00bcd4'], ['3', '#4caf50'], ['4', '#089981'], ['5', '#787b86']];
  var GQF = [['8x1', 8, 1, '#9575cd', 0], ['5x1', 5, 1, '#f23645', 0], ['4x1', 4, 1, '#787b86', 0], ['3x1', 3, 1, '#ff9800', 0], ['2x1', 2, 1, '#00bcd4', 1], ['1x1', 1, 1, '#4caf50', 1],
    ['1x2', 1, 2, '#089981', 1], ['1x3', 1, 3, '#089981', 0], ['1x4', 1, 4, '#2962ff', 0], ['1x5', 1, 5, '#9575cd', 0], ['1x8', 1, 8, '#9575cd', 0]];
  var GQA = [['1x0', 1, 0, '#ff9800'], ['1x1', 1, 1, '#ff9800'], ['1.5x0', 1.5, 0, '#ff9800'], ['2x0', 2, 0, '#00bcd4'], ['2x1', 2, 1, '#00bcd4'], ['3x0', 3, 0, '#4caf50'],
    ['3x1', 3, 1, '#4caf50'], ['4x0', 4, 0, '#089981'], ['4x1', 4, 1, '#089981'], ['5x0', 5, 0, '#2962ff'], ['5x1', 5, 1, '#2962ff']];
  function gqOf(def, arr, onIdx) {
    return def.map(function (z, i) { var u = Array.isArray(arr) && arr[i] ? arr[i] : null; return { n: z[0], c: u && u.c ? u.c : z[onIdx === 4 ? 3 : onIdx === 3 ? 3 : 1], on: u ? !!u.on : onIdx === 4 ? !!z[4] : true, w: u && u.w ? u.w : 1, d: u && u.d ? u.d : 0, z: z }; });
  }
  function gqLv(s) { return gqOf(GQL, s.gql, 1); }
  function gqFan(s) { return gqOf(GQF, s.gqf, 4); }
  function gqArc(s) { return gqOf(GQA, s.gqa, 3); }
  function gsqDraw(D, d, g, a, b, s, fixed) {
    var dx = b.x - a.x, dy = b.y - a.y, rv = !!(s.rv || s.rev), ox = a.x, oy = rv ? b.y : a.y, ey = rv ? -dy : dy, sx = dx < 0 ? -1 : 1, sy = ey < 0 ? -1 : 1, i;
    var x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y), u = Math.abs(dx) / 5, v = Math.abs(ey) / 5;
    var inBox = function (q) { return q[0] >= x0 - 0.5 && q[0] <= x1 + 0.5 && q[1] >= y0 - 0.5 && q[1] <= y1 + 0.5; };
    var arcPts = function (r) { return sample(function (t) { t = t * Math.PI / 2; return [ox + sx * u * r * Math.cos(t), oy + sy * v * r * Math.sin(t)]; }, 48); };
    var arcs = gqArc(s).filter(function (A) { return A.on; }).map(function (A) { A.r = Math.hypot(A.z[1], A.z[2]); return A; }).sort(function (p, q) { return p.r - q.r; });
    if (s.f !== false) {
      var fa = s.fo != null ? +s.fo : 0.2, prevR = 0;
      arcs.forEach(function (A) {
        var outer = arcPts(A.r).map(function (q) { return [Math.max(x0, Math.min(x1, q[0])), Math.max(y0, Math.min(y1, q[1]))]; });
        var inner = prevR ? arcPts(prevR).reverse().map(function (q) { return [Math.max(x0, Math.min(x1, q[0])), Math.max(y0, Math.min(y1, q[1]))]; }) : [[ox, oy]];
        g.ops.push({ t: 'pl', p: outer.concat(inner), fill: 0.9, c: A.c, nostroke: 1, close: 1, bga: fa }); prevR = A.r;
      });
    }
    gqLv(s).forEach(function (Q, j) {
      if (!Q.on) return; var k = +Q.n, x = ox + dx * k / 5, y = a.y + dy * k / 5;
      L(g, x, y0, x, y1, { c: Q.c, w: Q.w, d: Q.d }); L(g, x0, y, x1, y, { c: Q.c, w: Q.w, d: Q.d });
    });
    gqFan(s).forEach(function (F) {
      if (!F.on) return; var ex = ox + dx * Math.min(1, F.z[1] / F.z[2]), ez = oy + ey * Math.min(1, F.z[2] / F.z[1]);
      L(g, ox, oy, ex, ez, { c: F.c, w: F.w, d: F.d });
    });
    arcs.forEach(function (A) {
      var seg = []; arcPts(A.r).forEach(function (q) { if (inBox(q)) seg.push(q); else { if (seg.length > 1) PL(g, seg, { c: A.c, w: A.w, d: A.d }); seg = []; } });
      if (seg.length > 1) PL(g, seg, { c: A.c, w: A.w, d: A.d });
    });
    if (!fixed && s.rr !== false && d.pts[1]) {
      var A0 = d.pts[0], B0 = d.pts[1], sec = D.o.sec() || 60, bk = D.o.bars(), bars = Math.max(1, Math.abs(Math.round(t2l(bk, B0.t, sec) - t2l(bk, A0.t, sec)))), rng = Math.abs(B0.p - A0.p), fs = s.fs || 12;
      var fmt = function (x) { return D.o.fmt ? D.o.fmt(x) : String(+x.toPrecision(6)); };
      var st = { c: '#9598a1', fs: fs, tv: 1, b: s.bo ? 1 : 0, it: s.ti ? 1 : 0 };
      var T3 = function (tx, x, y, al) { var o = { t: 'txt', s: iso(tx), x: x, y: y, align: al }; for (var q in st) o[q] = st[q]; g.ops.push(o); };
      T3(fmt(rng), x0 - 6, y0 - fs / 2 - 4, 'right'); T3(String(bars), x1 + 6, y1 + fs / 2 + 4, 'left'); T3(String(+(rng / bars).toPrecision(7)), x1 + 6, y0 - fs / 2 - 4, 'left');
    }
  }
  GEO.gannsqf = function (D, d, g, P, W, H, s) {
    var A = d.pts[0], B = d.pts[1], a = P[0]; if (!ok(a) || !B) return;
    var o = D.o, ser = o.series, sec = o.sec() || 60;
    if (!(s.pps > 0)) {
      var bs = (o.chart.timeScale().options() || {}).barSpacing || 6, q0 = ser.coordinateToPrice(a.y), q1 = ser.coordinateToPrice(a.y + 100);
      if (q0 == null || q1 == null || q0 === q1) return; s.pps = Math.abs(q0 - q1) / 100 * bs / sec;
    }
    if (B.t === A.t) B.t = A.t + sec;
    B.p = A.p + (B.p >= A.p ? 1 : -1) * Math.abs(B.t - A.t) * s.pps;          /* the corner always sits on the square */
    var b = D.toPx(B); if (!ok(b)) return; P[1] = b;
    gsqDraw(D, d, g, a, b, s, true);
  };
  GEO.gannsq = function (D, d, g, P, W, H, s) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; s = s || {};
    if (s.pbr > 0 && d.pts[1]) {                                  /* a price/bar ratio typed in the settings moves the second anchor's price */
      var A = d.pts[0], B = d.pts[1], sec = D.o.sec() || 60, bk = D.o.bars(), n = Math.max(1, Math.abs(Math.round(t2l(bk, B.t, sec) - t2l(bk, A.t, sec))));
      B.p = A.p + (B.p >= A.p ? 1 : -1) * n * s.pbr; delete s.pbr; var b2 = D.toPx(B); if (ok(b2)) { b = b2; P[1] = b2; }
    }
    gsqDraw(D, d, g, a, b, s, false);
  };
  /* TradingView's Gann fan (owner 2026-12-16): nine rays from the anchor, 1/8 … 1/1 … 8/1, where the second point
     sets 1/1; each with its tick, colour, thickness and style, the background between neighbouring rays in the colour
     of the ray farther from 1/1, and labels where each ray crosses the second point's price or time */
  var GFF = [['1/8', 1 / 8, 1, '#ff9800', 1], ['1/4', 1 / 4, 1, '#089981', 1], ['1/3', 1 / 3, 1, '#4caf50', 1], ['1/2', 1 / 2, 1, '#089981', 1], ['1/1', 1, 1, '#00bcd4', 1],
    ['2/1', 1, 1 / 2, '#2962ff', 1], ['3/1', 1, 1 / 3, '#9c27b0', 1], ['4/1', 1, 1 / 4, '#e91e63', 1], ['8/1', 1, 1 / 8, '#f23645', 1]];
  function gfLv(s) { return gqOf(GFF, s.gfl, 4); }
  GEO.gann = function (D, d, g, P, W, H, s) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; s = s || {};
    var dx = b.x - a.x, dy = b.y - a.y; if (!dx && !dy) return;
    var R = gfLv(s).map(function (F, i) { F.i = i; F.x = a.x + dx * F.z[1]; F.y = a.y + dy * F.z[2]; var n = Math.hypot(F.x - a.x, F.y - a.y) || 1; F.far = [a.x + (F.x - a.x) / n * 1e4, a.y + (F.y - a.y) / n * 1e4]; F.E = toEdge(a.x, a.y, F.x, F.y, W, H); return F; }).filter(function (F) { return F.on; });
    if (s.f !== false) {
      var fa = s.fo != null ? +s.fo : 0.2;
      for (var i = 0; i + 1 < R.length; i++) { var p = R[i], q = R[i + 1], cc = q.i <= 4 ? p.c : q.c; g.ops.push({ t: 'pl', p: [[a.x, a.y], p.far, q.far], fill: 0.9, c: cc, nostroke: 1, close: 1, bga: fa }); }
    }
    R.forEach(function (F) { L(g, a.x, a.y, F.E[0], F.E[1], { c: F.c, w: F.w, d: F.d }); });
    if (s.gfb !== false) R.forEach(function (F) { g.ops.push({ t: 'txt', s: iso(F.n), x: F.x + 3, y: F.y - 7, align: 'left', c: F.c, fs: 12, tv: 1 }); });
  };
  P.GFF = GFF; P.gfLv = gfLv;
  /* TradingView's long and short position: its Inputs (account size, lot size, risk in % or money, leverage, qty precision)
     and Style (lines, stop colour, target colour, text, price labels, the INFO stats, compact stats mode, always show stats) */
  var PODEF = { acc: 1000, lot: 1, rk: 25, ru: '%', lev: 10000, qp: -1, lc: '#787b86', lw: 1, ld: 0, sc: '#f23645', sa: 0.2, tc: '#089981', ta: 0.2, tx: '#ffffff', fs: 12, prl: true,
    sts: ['tpp', 'tpc', 'tpt', 'tpa', 'pl', 'qty', 'rr', 'slp', 'slc', 'slt', 'sla'], cmp: false, asw: false };
  var POST = ['tpp', 'tpc', 'tpt', 'tpa', 'tpl', 'pl', 'qty', 'rr', 'slp', 'slc', 'slt', 'sla', 'sll'];
  function posOpt(s) { var o = {}, q = (s && s.po) || {}; Object.keys(PODEF).forEach(function (z) { o[z] = q[z] !== undefined && q[z] !== null ? q[z] : PODEF[z]; }); if (!Array.isArray(o.sts)) o.sts = PODEF.sts.slice(); return o; }
  /* the size: the money at risk over the distance to the stop, in lots */
  function posQty(o, en, sl) { var r = o.ru === 'usd' ? +o.rk : +o.acc * +o.rk / 100, dv = Math.abs(en - sl) * (+o.lot || 1); return dv > 0 && r > 0 ? r / dv : 0; }
  function posQtyTxt(q, qp) { if (!(q > 0)) return '0'; var n = qp >= 0 ? qp : (q >= 1 ? 0 : 4), m = Math.pow(10, n); return String(Math.floor(q * m + 1e-9) / m); }
  /* where the trade stands: it starts on the first bar (from the entry's time) that reaches the entry price, and ends on the
     first bar that reaches the stop or the target, inside the box; otherwise it is still open at the last close */
  function posTrade(bars, d, sgn) {
    var e = d.pts[0].p, tg = d.pts[1].p, sl = d.pts[2].p, t0 = d.pts[0].t, t1 = d.pts[1].t, i0 = -1, last = -1, i;
    for (i = 0; i < bars.length; i++) {
      var b = bars[i]; if (b.t < t0) continue; if (b.t > t1) break;
      if (i0 < 0) { if (b.l <= e && b.h >= e) i0 = i; else continue; }
      if (sgn > 0 ? b.l <= sl : b.h >= sl) return { i0: i0, i1: i, px: sl, pnl: sgn * (sl - e), closed: true };
      if (sgn > 0 ? b.h >= tg : b.l <= tg) return { i0: i0, i1: i, px: tg, pnl: sgn * (tg - e), closed: true };
      last = i;
    }
    if (i0 < 0) return null;
    return { i0: i0, i1: last, px: bars[last].c, pnl: sgn * (bars[last].c - e), closed: last < bars.length - 1 };
  }
  function posBox(ctx, lines, cx, y, at, bg, fg, fs, edge) {   /* a TradingView stats box: at 'b' sits on y, 't' hangs from y, 'c' is centred on y */
    ctx.font = '400 ' + fs + 'px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, Vazirmatn, sans-serif';
    var w = 0; lines.forEach(function (t) { w = Math.max(w, ctx.measureText(t).width); }); w += 12;
    var lh = fs + 1, h = lines.length * lh + 5, x0 = cx - w / 2, y0 = at === 'b' ? y - h - 1 : at === 't' ? y + 1 : y - h / 2;
    ctx.fillStyle = bg; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x0, y0, w, h, 3); else ctx.rect(x0, y0, w, h); ctx.fill();
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.setLineDash([]); ctx.stroke(); }
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach(function (t, j) { ctx.fillText(iso(t), cx, y0 + 3 + lh * j + lh / 2); });
  }
  P.PODEF = PODEF; P.POST = POST; P.posOpt = posOpt; P.posQty = posQty;
  P.GQL = GQL; P.GQF = GQF; P.GQA = GQA; P.gqLv = gqLv; P.gqFan = gqFan; P.gqArc = gqArc;

  /* ---- chart patterns and Elliott waves: a zigzag through the anchors, with letters and the ratios between legs */
  function zig(D, d, g, P, names, circled, s) {
    var pts = P.filter(ok); if (pts.length < 2) return; PL(g, pts.map(function (p) { return [p.x, p.y]; }));
    /* TradingView's pattern points: a small badge in the line colour with the letter in the Text colour, size, bold and italic */
    var fs = s && s.fs || 12;
    P.forEach(function (p, i) { if (!ok(p) || !names[i]) return; var up = isTop(P, i); g.ops.push(s ? { t: 'lab', tv: 1, s: names[i], x: p.x, y: p.y + (up ? -(fs / 2 + 9) : fs / 2 + 9), align: 'center', fs: fs, fg: s.tc || '#ffffff', b: s.bo, it: s.ti } : { t: circled ? 'circ' : 'lab', s: names[i], x: p.x, y: p.y + (up ? -16 : 16), align: 'center' }); });
  }
  function ratio(d, i, j, k, l) { var A = d.pts[i], B = d.pts[j], C = d.pts[k], E = d.pts[l]; if (!A || !B || !C || !E) return null; var q = Math.abs(A.p - B.p); return q ? Math.abs(C.p - E.p) / q : null; }
  /* TradingView's ratio between two legs: a dotted line and a badge in the line colour, «0.75», «1.667» */
  function rline(g, P, i, j, r, s, dp) { if (!ok(P[i]) || !ok(P[j]) || r == null) return; L(g, P[i].x, P[i].y, P[j].x, P[j].y, { d: 2, w: 1 }); s = s || {}; LAB_(g, iso(String(+r.toFixed(dp || 3))), (P[i].x + P[j].x) / 2, (P[i].y + P[j].y) / 2, { align: 'center', tv: 1, fs: s.fs || 12, fg: s.tc || '#ffffff', b: s.bo, it: s.ti }); }
  function harmonic(D, d, g, P, W, H, s) {
    if (ok(P[0]) && ok(P[1]) && ok(P[2])) g.ops.unshift({ t: 'pl', p: [[P[0].x, P[0].y], [P[1].x, P[1].y], [P[2].x, P[2].y]], fill: 0.12, nostroke: 1 });
    if (ok(P[2]) && ok(P[3]) && ok(P[4])) g.ops.unshift({ t: 'pl', p: [[P[2].x, P[2].y], [P[3].x, P[3].y], [P[4].x, P[4].y]], fill: 0.12, nostroke: 1 });
    zig(D, d, g, P, LAB[d.k], 0, s);
    rline(g, P, 0, 2, ratio(d, 0, 1, 1, 2), s); rline(g, P, 1, 3, ratio(d, 1, 2, 2, 3), s); rline(g, P, 2, 4, ratio(d, 2, 3, 3, 4), s); rline(g, P, 0, 4, ratio(d, 0, 1, 1, 4), s);
  }
  GEO.xabcd = harmonic; GEO.cypher = harmonic;
  GEO.abcd = function (D, d, g, P, W, H, s) { zig(D, d, g, P, LAB.abcd, 0, s); rline(g, P, 0, 2, ratio(d, 0, 1, 1, 2), s); rline(g, P, 1, 3, ratio(d, 1, 2, 2, 3), s); };
  /* TradingView's Triangle pattern: A-B-C-D badges, the dotted lines A-C and B-D from A's time to where they meet, and
     the triangle between them shaded */
  GEO.tri = function (D, d, g, P, W, H, s) {
    zig(D, d, g, P, LAB.tri, 0, s);
    if (!ok(P[0]) || !ok(P[1]) || !ok(P[2])) return;
    function at(A, B, x) { return B.x === A.x ? A.y : A.y + (B.y - A.y) * (x - A.x) / (B.x - A.x); }
    var xL = P[0].x, xR = Math.max(P[1].x, P[2].x, ok(P[3]) ? P[3].x : -1e9);
    if (!ok(P[3])) { L(g, P[0].x, P[0].y, P[2].x, P[2].y, { d: 2 }); return; }
    var m1 = P[2].x !== P[0].x ? (P[2].y - P[0].y) / (P[2].x - P[0].x) : null, m2 = P[3].x !== P[1].x ? (P[3].y - P[1].y) / (P[3].x - P[1].x) : null;
    if (m1 != null && m2 != null && Math.abs(m1 - m2) > 1e-9) { var xi = (P[1].y - m2 * P[1].x - P[0].y + m1 * P[0].x) / (m1 - m2); if (xi > xR && xi < xR + 4 * (W + H)) xR = xi; }
    var a1 = at(P[0], P[2], xL), b1 = at(P[0], P[2], xR), a2 = at(P[1], P[3], xL), b2 = at(P[1], P[3], xR);
    g.ops.unshift({ t: 'pl', p: [[xL, a1], [xR, b1], [xR, b2], [xL, a2]], close: 1, fill: 0.15, nostroke: 1 });
    L(g, xL, a1, xR, b1, { d: 2 }); L(g, xL, a2, xR, b2, { d: 2 }); L(g, xL, a1, xL, a2, { d: 2 });
  };
  /* TradingView's three drives: seven points, no point names, and the two drives' extensions (2 decimals) on dotted lines joining the drives' ends */
  GEO.drives = function (D, d, g, P, W, H, s) { zig(D, d, g, P, LAB.drives, 0, s); rline(g, P, 1, 3, ratio(d, 1, 2, 2, 3), s, 2); rline(g, P, 3, 5, ratio(d, 3, 4, 4, 5), s, 2); };
  /* TradingView's Head and shoulders: Left Shoulder, Head, Right Shoulder badges, the dotted neckline through the two
     troughs from the first point to the last, and the three peaks shaded down to it */
  GEO.hs = function (D, d, g, P, W, H, s) {
    var n0 = ok(P[2]) && ok(P[4]) && P[4].x !== P[2].x, nk = function (x) { return [x, P[2].y + (P[4].y - P[2].y) * (x - P[2].x) / (P[4].x - P[2].x)]; };
    if (n0 && P.length >= 7 && P.every(ok)) [[nk(P[0].x), P[1], P[2]], [P[2], P[3], P[4]], [P[4], P[5], nk(P[6].x)]].forEach(function (T3) { g.ops.unshift({ t: 'pl', p: T3.map(function (q) { return Array.isArray(q) ? q : [q.x, q.y]; }), close: 1, fill: 0.15, nostroke: 1 }); });
    var T = D.o.T, nm = ['', T('hsL'), '', T('hsH'), '', T('hsR'), ''];
    zig(D, d, g, P, nm, 0, s);
    if (n0) { var xa = ok(P[0]) ? P[0].x : P[2].x, xb = ok(P[6]) ? P[6].x : P[4].x, A2 = nk(xa), B2 = nk(xb); L(g, A2[0], A2[1], B2[0], B2[1], { d: 2 }); }
  };
  /* TradingView's Elliott waves: the wave line and the wave names in brackets, «(1)» … «(5)», «(A)» …, in the line colour
     above a peak and below a trough; the starting point has none */
  /* TradingView's wave degrees, 0 Supermillennium … 14 Miniscule: by threes the label is circled, in brackets or bare;
     by fifteens' fifths the numbers are 1 2 3, I II III, 1 2 3, i ii iii, 1 2 3 (the last set smaller), and the letters
     are capitals with the numbers and small with the roman ones */
  var ROM = ['', 'I', 'II', 'III', 'IV', 'V'];
  function ewLab(t, dg) {
    var set = Math.floor(dg / 3), st = dg % 3, rom = set === 1 || set === 3;
    if (/^[1-5]$/.test(t)) { if (rom) t = ROM[+t]; if (set === 3) t = t.toLowerCase(); }
    else if (rom) t = t.toLowerCase();
    return { t: st === 1 ? '(' + t + ')' : t, ring: st === 0, fs: set === 0 ? 18 : set === 4 ? 11 : 14 };
  }
  ['ewimp', 'ewcor', 'ewtri', 'ewdbl', 'ewtrp'].forEach(function (k) { GEO[k] = function (D, d, g, P) {
    var s = d.s || {}, dg = isFinite(s.dg) ? Math.max(0, Math.min(14, +s.dg)) : 7;
    var pts = P.filter(ok); if (pts.length < 2) return; if (s.sw !== false) PL(g, pts.map(function (p) { return [p.x, p.y]; }));
    P.forEach(function (p, i) {
      if (!i || !ok(p)) return; var up = isTop(P, i), e = ewLab(LAB[k][i], dg), off = e.fs + (e.ring ? 4 : 0), y = p.y + (up ? -off : off);
      g.ops.push({ t: 'txt', s: e.t, x: p.x, y: y, fs: e.fs, tv: 1, align: 'center' });
      if (e.ring) { var rr = Math.max(e.fs * 0.78, e.t.length * e.fs * 0.28 + 2); PL(g, ell(p.x, y, rr, rr, 0, Math.PI * 2), { w: 1 }); }
    });
  }; });
  /* TradingView's Cyclic lines: full-height lines at every multiple of the first two points' distance, to both sides */
  GEO.cyclic = function (D, d, g, P, W, H) {
    var dt = Math.abs(d.pts[1].t - d.pts[0].t) || D.o.sec();
    [1, -1].forEach(function (dir) { for (var k = dir > 0 ? 0 : 1; k < 400; k++) { var q = D.toPx({ t: d.pts[0].t + dir * dt * k, p: null }); if (!q || q.x == null) break; if (q.x > W + 2 || q.x < -2) break; L(g, q.x, 0, q.x, H); } });
  };
  /* TradingView's Time cycles: half circles from the first point to the second, as tall as the price between them,
     repeated to both sides, with the background inside them */
  GEO.tcycle = function (D, d, g, P, W, H, s) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; var dt = Math.abs(d.pts[1].t - d.pts[0].t) || D.o.sec(), hgt = Math.max(8, Math.abs(b.y - a.y)), up = b.y <= a.y, t0 = Math.min(d.pts[0].t, d.pts[1].t);
    [1, -1].forEach(function (dir) {
      for (var k = dir > 0 ? 0 : 1; k < 300; k++) {
        var tA = t0 + dir * dt * k, q0 = D.toPx({ t: tA, p: null }), q1 = D.toPx({ t: tA + dt, p: null }); if (!q0 || !q1 || q0.x == null || q1.x == null) break; if (q0.x > W || q1.x < 0) break;
        var cx = (q0.x + q1.x) / 2, rx = Math.abs(q1.x - q0.x) / 2, pts = ell(cx, a.y, rx, hgt, up ? Math.PI : 0, up ? 2 * Math.PI : Math.PI);
        if (s.f !== false) g.ops.unshift({ t: 'pl', p: pts, close: 1, fill: 0.25, bga: s.fo != null ? +s.fo : 0.25, nostroke: 1 });
        PL(g, pts);
      }
    });
  };
  GEO.sine = function (D, d, g, P, W, H) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; var half = b.x - a.x; if (Math.abs(half) < 2) return;
    var mid = (a.y + b.y) / 2, amp = (a.y - b.y) / 2, pts = [];
    for (var x = 0; x <= W; x += 3) pts.push([x, mid + amp * Math.cos(Math.PI * (x - a.x) / half)]);
    PL(g, pts);
  };

  /* ---- forecasting, volume and measuring */
  /* TradingView's position forecast: a curve that leaves the source flat and bends into the target, a box under the
     source (price, date), a box over the target (change, percent, time to it; price, clock, date) and, once the target
     time has a bar, SUCCESS when that bar reached the target price or FAILURE when it did not */
  var FCDEF = { st: '#ffffff', sb: null, sba: 0.9, sbd: null, tt: '#ffffff', tb: null, tbd: null, okt: '#ffffff', okb: '#4caf50', ngt: '#ffffff', ngb: '#f23645' }, FCK = Object.keys(FCDEF);
  function fcOpt(s) { var o = {}, f = (s && s.fcs) || {}, c = (s && s.c) || '#f7931a'; FCK.forEach(function (k) { o[k] = typeof f[k] === typeof (FCDEF[k] == null ? '' : FCDEF[k]) ? f[k] : (FCDEF[k] == null ? c : FCDEF[k]); }); return o; }
  function fcDate(D, t) { var off = (P_.app && P_.app.tzOffset) ? P_.app.tzOffset(t) : 0, z = new Date((t + off) * 1000), q = function (n) { return (n < 10 ? '0' : '') + n; }; return [z.getUTCFullYear() + '-' + q(z.getUTCMonth() + 1) + '-' + q(z.getUTCDate()), q(z.getUTCHours()) + ':' + q(z.getUTCMinutes())]; }
  GEO.forecast = function (D, d, g, P) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; var p0 = d.pts[0], p1 = d.pts[1], up = p1.p >= p0.p, ch = p1.p - p0.p, pts = [];
    for (var i = 0; i <= 40; i++) { var u = i / 40, v = 1 - u; pts.push([v * v * a.x + (1 - v * v) * b.x, (v * v + 2 * v * u) * a.y + u * u * b.y]); }
    g.ops.push({ t: 'pl', p: pts });
    var e1 = pts[40], e0 = pts[37], ex = e1[0] - e0[0], ey = e1[1] - e0[1], el = Math.hypot(ex, ey);   /* the arrow head at the target */
    if (el > 0.5) { ex /= el; ey /= el; g.ops.push({ t: 'pl', p: [[e1[0], e1[1]], [e1[0] - ex * 8 - ey * 4, e1[1] - ey * 8 + ex * 4], [e1[0] - ex * 8 + ey * 4, e1[1] - ey * 8 - ex * 4]], close: true, fill: 1, w: 1, d: 0 }); }
    var f = D.o.fmt ? D.o.fmt : function (x) { return String(+x.toPrecision(6)); }, d0 = fcDate(D, p0.t), d1 = fcDate(D, p1.t), st = null;
    try {
      var bars = D.o.bars && D.o.bars(); if (bars && bars.length && p1.t <= bars[bars.length - 1].t) {
        for (var j = 0; j < bars.length; j++) if (bars[j].t >= p1.t) { st = up ? bars[j].h >= p1.p : bars[j].l <= p1.p; break; }
      }
    } catch (e) { st = null; }
    g.fc = { a: a, b: b, src: [f(p0.p), d0[0] + ' ' + d0[1]], tgt: [(ch < 0 ? '-' : '') + f(Math.abs(ch)) + ' (' + (ch < 0 ? '-' : '') + Math.abs(pct(p0.p, p1.p)).toFixed(2) + '%) ' + D.o.T('fcIn') + ' ' + P_.dur(p1.t - p0.t), f(p1.p), d1[0] + '  ' + d1[1]], st: st, ok: D.o.T('fcOk'), ng: D.o.T('fcNg') };
  };
  P_.FCDEF = FCDEF; P_.fcOpt = fcOpt;
  /* TradingView's sector: the first point is the centre, the second sets the radius and where the arc starts, the third
     only sets where it ends (its handle sits on the arc); filled from the centre out with two colours */
  GEO.proj = function (D, d, g, P) {
    var a = P[0], b = P[1], c = P[2]; if (!ok(a) || !ok(b)) return; var r = Math.hypot(b.x - a.x, b.y - a.y);
    if (!ok(c) || r < 1) { L(g, a.x, a.y, b.x, b.y); return; }
    var a0 = Math.atan2(b.y - a.y, b.x - a.x), da = Math.atan2(c.y - a.y, c.x - a.x) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    c.x = a.x + r * Math.cos(a0 + da); c.y = a.y + r * Math.sin(a0 + da);
    var n = Math.max(8, Math.ceil(Math.abs(da) * r / 4)), pts = [[a.x, a.y]];
    for (var i = 0; i <= n; i++) { var t = a0 + da * i / n; pts.push([a.x + r * Math.cos(t), a.y + r * Math.sin(t)]); }
    pts.push([a.x, a.y]); g.ops.push({ t: 'pl', p: pts });
    g.sec = { x: a.x, y: a.y, r: r, a0: a0, da: da };
  };
  /* TradingView's anchored VWAP: the VWAP of the chosen source from the anchor, with up to three bands (standard
     deviations or percent) and the background between the first two bands; TradingView's colours */
  var AVDEF = { src: 'hlc3', bm: 'sd', b1: true, m1: 1, b2: false, m2: 2, b3: false, m3: 3, vc: '#1e88e5', c1: '#4caf50', c2: '#808000', c3: '#00897b', bg: true, bgc: '#4caf50', bga: 0.05 };
  function avOpt(s) { var o = {}, g0 = s.avw || {}; Object.keys(AVDEF).forEach(function (z) { o[z] = g0[z] != null ? g0[z] : AVDEF[z]; }); return o; }
  P_.AVDEF = AVDEF; P_.avOpt = avOpt;
  GEO.avwap = function (D, d, g, P, W, H, s) {
    var bars = D.o.bars(), ts = D.o.chart.timeScale(), se = D.o.series, t0 = d.pts[0].t, i0 = -1, i, o = avOpt(s || {});
    for (i = 0; i < bars.length; i++) if (bars[i].t >= t0) { i0 = i; break; }
    if (i0 < 0) return; var pv = 0, vv = 0, p2 = 0, line = [], B = [[], [], [], [], [], []], any = false;
    var SRC = { hl2: function (b) { return (b.h + b.l) / 2; }, hlc3: function (b) { return (b.h + b.l + b.c) / 3; }, ohlc4: function (b) { return (b.o + b.h + b.l + b.c) / 4; }, close: function (b) { return b.c; }, open: function (b) { return b.o; }, high: function (b) { return b.h; }, low: function (b) { return b.l; } }, sf = SRC[o.src] || SRC.hlc3;
    var M = [o.b1 ? +o.m1 : 0, o.b2 ? +o.m2 : 0, o.b3 ? +o.m3 : 0];
    for (i = i0; i < bars.length; i++) {
      var b = bars[i], v = b.v || 0, tp = sf(b); if (v) any = true; v = v || 1e-12; pv += tp * v; vv += v; p2 += tp * tp * v;
      var vw = pv / vv, sd = Math.sqrt(Math.max(0, p2 / vv - vw * vw)), x = ts.logicalToCoordinate(i); if (x == null || x < -20) continue;
      var y = se.priceToCoordinate(vw); if (y != null) line.push([x, y]);
      for (var j = 0; j < 3; j++) if (M[j]) { var dv = o.bm === 'pct' ? vw * M[j] / 100 : sd * M[j], yu = se.priceToCoordinate(vw + dv), yl = se.priceToCoordinate(vw - dv); if (yu != null) B[j * 2].push([x, yu]); if (yl != null) B[j * 2 + 1].push([x, yl]); }
      if (x > W + 20) break;
    }
    if (o.bg && B[0].length > 1 && B[1].length > 1) PL(g, B[0].concat(B[1].slice().reverse()), { close: 1, fill: 1, bga: Math.max(0, Math.min(1, +o.bga)), c: o.bgc, nostroke: 1 });
    [o.c1, o.c2, o.c3].forEach(function (c, j) { if (B[j * 2].length > 1) PL(g, B[j * 2], { c: c, d: 0 }); if (B[j * 2 + 1].length > 1) PL(g, B[j * 2 + 1], { c: c, d: 0 }); });
    if (line.length > 1) PL(g, line, { c: o.vc });
    if (!any && line.length) LAB_(g, D.o.T('noVol'), line[line.length - 1][0] + 6, line[line.length - 1][1], { align: 'left' });
  };
  /* TradingView's fixed range volume profile: rows of up and down volume from the range's left edge (30% of its width),
     brighter inside the value area, the point of control across the range, the range's own light background */
  var VPDEF = { rl: 'n', tk: 1, vol: 'ud', va: 70, cu: '#26c6da', cd: '#ec407a', ua: 0.3, vaa: 0.7, poc: true, pc: '#dbdbdb', vl: false, vlc: '#dbdbdb', bg: true, bgc: '#26c6da', bga: 0.05, pw: 30 };
  function vpOpt(s) { var o = {}, g0 = s.vpo || {}; Object.keys(VPDEF).forEach(function (z) { o[z] = g0[z] != null ? g0[z] : VPDEF[z]; }); return o; }
  P_.VPDEF = VPDEF; P_.vpOpt = vpOpt;
  GEO.vrp = function (D, d, g, P, W, H, s) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; var o = vpOpt(s || {}), bars = D.o.bars(), t0 = Math.min(d.pts[0].t, d.pts[1].t), t1 = Math.max(d.pts[0].t, d.pts[1].t), sel = [], i;
    for (i = 0; i < bars.length; i++) if (bars[i].t >= t0 && bars[i].t <= t1) sel.push(bars[i]);
    var x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x);
    if (!sel.length) { L(g, x0, a.y, x1, a.y, { d: 2, c: '#787b86' }); return; } var hi = -Infinity, lo = Infinity, tot = 0; sel.forEach(function (q) { if (q.h > hi) hi = q.h; if (q.l < lo) lo = q.l; tot += q.v || 0; });
    if (!(hi > lo)) return; var se = D.o.series, N = Math.max(6, Math.min(200, s.rows || 24)), st = (hi - lo) / N;
    /* TradingView's Rows layout «Ticks per row»: each row is that many of the symbol's price steps (at most 1000 rows) */
    if (o.rl === 't') { var mm = 0.01; try { mm = +se.options().priceFormat.minMove || 0.01; } catch (e) { } st = Math.max(mm * Math.max(1, Math.round(+o.tk || 1)), (hi - lo) / 1000); lo = Math.floor(lo / st) * st; N = Math.max(1, Math.ceil((hi - lo) / st)); if (lo + N * st <= hi) N++; }
    var up = new Array(N).fill(0), dn = new Array(N).fill(0);
    var yH = se.priceToCoordinate(hi), yL = se.priceToCoordinate(lo);
    if (o.bg && yH != null && yL != null) g.ops.push({ t: 'r', x: x0, y: Math.min(yH, yL), w: x1 - x0, h: Math.abs(yL - yH), c: o.bgc, a: Math.max(0, Math.min(1, +o.bga)) });
    sel.forEach(function (q) {
      var v = q.v || 0; if (!v) return; var j0 = Math.max(0, Math.min(N - 1, Math.floor((q.l - lo) / st))), j1 = Math.max(0, Math.min(N - 1, Math.floor((q.h - lo) / st))), per = v / (j1 - j0 + 1);
      for (var j = j0; j <= j1; j++) { if (q.c >= q.o) up[j] += per; else dn[j] += per; }
    });
    if (!tot) { LAB_(g, D.o.T('noVol'), x0 + 4, a.y, { align: 'left' }); return; }
    var mx = 0, poc = 0; for (i = 0; i < N; i++) if (up[i] + dn[i] > mx) { mx = up[i] + dn[i]; poc = i; }
    var vaT = Math.max(0, Math.min(100, +o.va)) / 100, va = up[poc] + dn[poc], lo_i = poc, hi_i = poc; while (va < tot * vaT && (lo_i > 0 || hi_i < N - 1)) { var u = hi_i < N - 1 ? up[hi_i + 1] + dn[hi_i + 1] : -1, dd = lo_i > 0 ? up[lo_i - 1] + dn[lo_i - 1] : -1; if (u >= dd) { hi_i++; va += u; } else { lo_i--; va += dd; } }
    var maxW = Math.max(10, (x1 - x0) * Math.max(5, Math.min(100, +o.pw)) / 100), mxD = 0; for (i = 0; i < N; i++) mxD = Math.max(mxD, Math.abs(up[i] - dn[i])); mxD = mxD || 1;
    for (i = 0; i < N; i++) {
      var yA = se.priceToCoordinate(lo + st * i), yB = se.priceToCoordinate(lo + st * (i + 1)); if (yA == null || yB == null) continue;
      var y = Math.min(yA, yB) + 0.5, hgt = Math.max(1, Math.abs(yA - yB) - 1), inVA = i >= lo_i && i <= hi_i, al = inVA ? o.vaa : o.ua;
      if (o.vol === 'tot') { g.ops.push({ t: 'r', x: x0, y: y, w: maxW * (up[i] + dn[i]) / mx, h: hgt, c: o.cu, a: al }); continue; }
      if (o.vol === 'dl') { var dv = up[i] - dn[i]; if (dv) g.ops.push({ t: 'r', x: x0, y: y, w: maxW * Math.abs(dv) / mxD, h: hgt, c: dv > 0 ? o.cu : o.cd, a: al }); continue; }   /* TradingView's Volume «Delta»: buying minus selling */
      var wu = maxW * up[i] / mx, wd = maxW * dn[i] / mx;
      g.ops.push({ t: 'r', x: x0, y: y, w: wu, h: hgt, c: o.cu, a: al }); g.ops.push({ t: 'r', x: x0 + wu, y: y, w: wd, h: hgt, c: o.cd, a: al });
    }
    var yp = se.priceToCoordinate(lo + st * (poc + 0.5)), yh = se.priceToCoordinate(lo + st * (hi_i + 1)), yl = se.priceToCoordinate(lo + st * lo_i);
    if (o.poc && yp != null) L(g, x0, yp, x1, yp, { c: o.pc, w: 2, d: 0 });
    if (o.vl) { if (yh != null) L(g, x0, yh, x1, yh, { c: o.vlc, w: 1, d: 0 }); if (yl != null) L(g, x0, yl, x1, yl, { c: o.vlc, w: 1, d: 0 }); }
  };
  /* the measurers' settings, TradingView's defaults where the drawing has none */
  var MSST = { prange: ['pr', 'pc', 'pp'], drange: ['br', 'dr', 'vo'], measure: ['pr', 'pc', 'pp', 'br', 'dr', 'vo'] };
  function msOpt(k, s) {
    var c = /^#[0-9a-f]{6}$/i.test(s.c || '') ? s.c : '#2962ff', hx = function (v, d0) { return /^#[0-9a-f]{6}$/i.test(v || '') ? v : d0; }, st = {}, li = Array.isArray(s.sts) ? s.sts : MSST[k] || [];
    li.forEach(function (z) { st[z] = 1; });
    return { bg: s.f !== false, bgc: hx(s.fc, c), bga: s.fo != null ? +s.fo : 0.15, el: !!s.l, er: !!s.r, et: !!s.et, eb: !!s.eb, bd: !!s.bd, bdc: hx(s.bdc, c), bdw: Math.max(1, Math.min(4, +s.bdw || 1)),
      st: st, lt: hx(s.lt, '#ffffff'), lfs: Math.max(8, Math.min(28, +s.lfs || 12)), lb: s.lb !== false, lbc: hx(s.lbc, '#2e2e2e') };
  }
  P_.msOpt = msOpt; P_.MSST = MSST;
  GEO.prange0 = function (D, d, g, P) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; var p0 = d.pts[0], p1 = d.pts[1], up = p1.p >= p0.p, c = up ? '#38bdf8' : '#ff5a4d', xm = (a.x + b.x) / 2;
    g.ops.push({ t: 'r', x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y), c: c, a: 0.14 });
    L(g, Math.min(a.x, b.x), a.y, Math.max(a.x, b.x), a.y, { c: c, w: 1 }); L(g, Math.min(a.x, b.x), b.y, Math.max(a.x, b.x), b.y, { c: c, w: 1 }); L(g, xm, a.y, xm, b.y, { c: c, w: 1 });
    LAB_(g, iso((up ? '+' : '') + D.o.fmt(p1.p - p0.p) + ' (' + (up ? '+' : '') + pct(p0.p, p1.p).toFixed(2) + '%)'), xm, up ? Math.min(a.y, b.y) - 13 : Math.max(a.y, b.y) + 13, { align: 'center', bg: c });
  };
  GEO.drange0 = function (D, d, g, P) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; var bars = D.o.bars(), sec = D.o.sec(), p0 = d.pts[0], p1 = d.pts[1], c = '#38bdf8', ym = (a.y + b.y) / 2;
    var nb = Math.round(t2l(bars, p1.t, sec) - t2l(bars, p0.t, sec)), vol = 0, t0 = Math.min(p0.t, p1.t), t1 = Math.max(p0.t, p1.t); bars.forEach(function (q) { if (q.t >= t0 && q.t <= t1) vol += q.v || 0; });
    g.ops.push({ t: 'r', x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y), c: c, a: 0.14 });
    L(g, a.x, Math.min(a.y, b.y), a.x, Math.max(a.y, b.y), { c: c, w: 1 }); L(g, b.x, Math.min(a.y, b.y), b.x, Math.max(a.y, b.y), { c: c, w: 1 }); L(g, a.x, ym, b.x, ym, { c: c, w: 1 });
    LAB_(g, iso(String(Math.abs(nb))) + ' ' + D.o.T('bars') + ' · ' + iso(P_.dur(p1.t - p0.t)) + (vol ? ' · ' + D.o.T('vol') + ' ' + iso(P_.big(vol)) : ''), (a.x + b.x) / 2, Math.max(a.y, b.y) + 13, { align: 'center', bg: c });
  };
  /* Bars pattern (TradingView): the bars between the two clicks are copied once; the copy is drawn from the first
     anchor, stretched to the second, and can be moved, mirrored (time reversed) or flipped (price turned over) */
  GEO.barpat = function (D, d, g, P, W, H, s) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; var B = s.bp;
    if (!B || !B.length) { var bars = D.o.bars(), t0 = Math.min(d.pts[0].t, d.pts[1].t), t1 = Math.max(d.pts[0].t, d.pts[1].t); B = []; bars.forEach(function (q) { if (q.t >= t0 && q.t <= t1 && B.length < 400) B.push([q.o, q.h, q.l, q.c]); }); if (!B.length) { L(g, a.x, a.y, b.x, b.y, { d: 2 }); return; } }
    var n = B.length, base = s.bpa === 'h' ? B[0][1] : B[0][0], off = d.pts[0].p - base, se = D.o.series, mode = s.bm || 'hl', line = [];
    var step = n > 1 ? (b.x - a.x) / (n - 1) : 0;
    var bw = Math.max(1, Math.min(6, Math.round(Math.abs(step) * 0.4)));
    for (var i = 0; i < n; i++) {
      var q = B[s.mir ? n - 1 - i : i], x = a.x + step * i;
      var v = function (z) { return se.priceToCoordinate((s.flip ? base - (z - base) : z) + off); };
      /* TradingView's modes: HL bars, OC bars (bars as thick as the chart's bars allow), or a line through the close, open, high, low or HL/2 */
      if (mode === 'hl' || mode === 'oc') { var yh = v(q[mode === 'hl' ? 1 : 0]), yl = v(q[mode === 'hl' ? 2 : 3]); if (yh != null && yl != null) L(g, x, yh, x, Math.abs(yl - yh) < 1 ? yh + 1 : yl, { d: 0, w: bw }); }
      else { var y = v(mode === 'hl2' ? (q[1] + q[2]) / 2 : q[{ o: 0, h: 1, l: 2, c: 3 }[mode] || 3]); if (y != null) line.push([x, y]); }
    }
    if (line.length > 1) PL(g, line, { d: 0 });
  };
  /* Ghost feed (TradingView): click the path the price may take; a candle is made for every bar along it, each opening at
     the last close. Inputs: the average high-low in min ticks and its variance (%); Style: candles, borders, wick and
     transparency, with TradingView's colours. The path itself is a thin grey line. */
  var GFDEF = { ahl: 238, vr: 50, cu: '#ace5dc', cd: '#faa1a4', bo: true, bu: '#089981', bd: '#f23645', wk: true, wc: '#808080', tr: 50 };
  function gfOpt(s) { var o = {}, g0 = s.gfo || {}; Object.keys(GFDEF).forEach(function (z) { o[z] = g0[z] != null ? g0[z] : GFDEF[z]; }); return o; }
  P_.GFDEF = GFDEF; P_.gfOpt = gfOpt;
  GEO.ghost = function (D, d, g, P, W, H, s) {
    var pts = d.pts, bars = D.o.bars(), sec = D.o.sec(), ts = D.o.chart.timeScale(), se = D.o.series; if (pts.length < 2) return;
    var go = gfOpt(s), al = 1 - Math.max(0, Math.min(100, +go.tr)) / 100;
    var path = P.filter(ok).map(function (q) { return [q.x, q.y]; }); if (path.length > 1) PL(g, path, { c: '#787b86', w: 1, d: 0 });
    var seed = 0, id = String(d.id || 'g'); for (var z = 0; z < id.length; z++) seed = (seed * 31 + id.charCodeAt(z)) >>> 0;
    var rnd = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    var sym = D.o.sym ? D.o.sym() : '', dp = P_.precFor ? P_.precFor(sym, pts[0].p) : 2, tick = Math.pow(10, -dp);
    /* as TradingView, the average high-low starts as the symbol's own (its last 50 bars), in min ticks */
    if (!(s.gfo && s.gfo.ahl)) { var sm = 0, nn = 0; for (var bi = Math.max(0, bars.length - 50); bi < bars.length; bi++) { sm += bars[bi].h - bars[bi].l; nn++; } if (nn && sm > 0) go.ahl = Math.max(1, Math.round(sm / nn / tick)); d._ahl = go.ahl; }
    var hl0 = Math.max(1, +go.ahl || 1) * tick, vr = Math.max(0, Math.min(100, +go.vr || 0)) / 100;
    var sp = Math.abs((ts.logicalToCoordinate(1) || 0) - (ts.logicalToCoordinate(0) || 0)) || 6, bw = Math.max(1, Math.round(sp * 0.7)), prev = pts[0].p;
    for (var k = 1; k < pts.length; k++) {
      var l0 = Math.round(t2l(bars, pts[k - 1].t, sec)), l1 = Math.round(t2l(bars, pts[k].t, sec)), N = l1 - l0; if (!(N > 0)) continue;
      var p0 = pts[k - 1].p, p1 = pts[k].p;
      for (var j = 1; j <= N; j++) {
        var lg = l0 + j, hl = hl0 * (1 + (rnd() * 2 - 1) * vr), tgt = p0 + (p1 - p0) * j / N, c = j === N ? p1 : tgt + (rnd() - 0.5) * hl * 0.9, o = prev;
        var room = Math.max(0, hl - Math.abs(c - o)), r1 = rnd(), hi = Math.max(o, c) + room * r1, lo = Math.min(o, c) - room * (1 - r1); prev = c;
        var x = ts.logicalToCoordinate(Math.floor(lg)); if (x == null) { var x0 = ts.logicalToCoordinate(0); x = x0 == null ? null : x0 + lg * sp; } if (x == null || x < -sp || x > W + sp) continue;
        var yo = se.priceToCoordinate(o), yc = se.priceToCoordinate(c), yh = se.priceToCoordinate(hi), yl = se.priceToCoordinate(lo); if (yo == null || yc == null || yh == null || yl == null) continue;
        var upb = c >= o, yt = Math.min(yo, yc), yb = Math.max(yo, yc);
        if (go.wk) { L(g, x, yh, x, yt, { c: go.wc, w: 1, d: 0, ga: al }); L(g, x, yb, x, yl, { c: go.wc, w: 1, d: 0, ga: al }); }
        g.ops.push({ t: 'r', x: x - bw / 2, y: yt, w: bw, h: Math.max(1, yb - yt), c: upb ? go.cu : go.cd, a: al });
        if (go.bo && bw > 2) { var bc = upb ? go.bu : go.bd; L(g, x - bw / 2, yt, x + bw / 2, yt, { c: bc, w: 1, d: 0, ga: al }); L(g, x - bw / 2, yb, x + bw / 2, yb, { c: bc, w: 1, d: 0, ga: al }); L(g, x - bw / 2, yt, x - bw / 2, yb, { c: bc, w: 1, d: 0, ga: al }); L(g, x + bw / 2, yt, x + bw / 2, yb, { c: bc, w: 1, d: 0, ga: al }); }
      }
    }
  };
  /* Anchored volume profile: from the anchor to the last bar, as in TradingView */
  GEO.avp = function (D, d, g, P, W, H, s) {
    var bars = D.o.bars(); if (!bars.length || !ok(P[0])) return; var lt = bars[bars.length - 1].t; if (lt <= d.pts[0].t) return;
    var q = D.toPx({ t: lt, p: d.pts[0].p }); if (!ok(q)) return;
    GEO.vrp(D, { pts: [d.pts[0], { t: lt, p: d.pts[0].p }] }, g, [P[0], q], W, H, s);
  };
  GEO.zoom = function (D, d, g, P) { var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; g.ops.push({ t: 'r', x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y), c: '#38bdf8', a: 0.12, stroke: 1 }); };

  /* ---- brushes, arrows and shapes */
  GEO.hl = function (D, d, g, P, W, H, s) { var pts = P.filter(ok).map(function (p) { return [p.x, p.y]; }); if (pts.length > 1) PL(g, pts, { w: Math.max(10, (s.w || 2) * 5), ga: 0.35, cap: 1 }); };
  GEO.arrowmk = function (D, d, g, P, W, H, s) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; var dx = b.x - a.x, dy = b.y - a.y, Ln = Math.hypot(dx, dy); if (Ln < 2) return;
    /* TradingView's arrow marker: a wedge from a sharp tail to a wide head, its text (bold, 16) at the tail */
    var ux = dx / Ln, uy = dy / Ln, nx = -uy, ny = ux, hw = Math.max(7, Math.min(30, Ln * 0.07)), sw = hw * 0.42, hl = Math.min(Ln * 0.45, hw * 1.7), bx = b.x - ux * hl, by = b.y - uy * hl;
    PL(g, [[a.x, a.y], [bx + nx * sw, by + ny * sw], [bx + nx * hw, by + ny * hw], [b.x, b.y], [bx - nx * hw, by - ny * hw], [bx - nx * sw, by - ny * sw]], { close: 1, fill: 1, w: 1 });
    if (s.x) { var mfs = s.fs || 16; g.ops.push({ t: 'txt', s: s.x, x: a.x - ux * (mfs * 0.6 + 6), y: a.y - uy * (mfs * 0.6 + 6), c: s.tc || s.c || DEF.c, fs: mfs, tv: 1, b: s.bo !== false, it: s.ti, align: 'center' }); }
  };
  function mark(g, a, upw, s, T) {
    var x = a.x, y = a.y, z = 7 + (s.w || 2) * 2, dir = upw ? 1 : -1;
    PL(g, [[x, y], [x + z, y + dir * z], [x + z * 0.4, y + dir * z], [x + z * 0.4, y + dir * z * 2.2], [x - z * 0.4, y + dir * z * 2.2], [x - z * 0.4, y + dir * z], [x - z, y + dir * z]], { close: 1, fill: 0.9, w: 1 });
    /* TradingView's arrow mark: its text plain, in the arrow's colour, under (or over) the arrow */
    if (s.x) { var afs = s.fs || 14; g.ops.push({ t: 'txt', s: s.x, x: x, y: y + dir * (z * 2.2 + afs / 2 + 5), c: s.tc || s.c || DEF.c, fs: afs, tv: 1, b: s.bo, it: s.ti, align: 'center' }); }
  }
  GEO.arrowup = function (D, d, g, P, W, H, s) { if (ok(P[0])) mark(g, P[0], true, s); };
  GEO.arrowdn = function (D, d, g, P, W, H, s) { if (ok(P[0])) mark(g, P[0], false, s); };
  /* TradingView "Arrow mark left/right": the same mark turned on its side, tip on the clicked point */
  function markH(g, a, left, s) {
    var x = a.x, y = a.y, z = 7 + (s.w || 2) * 2, dir = left ? 1 : -1;
    PL(g, [[x, y], [x + dir * z, y - z], [x + dir * z, y - z * 0.4], [x + dir * z * 2.2, y - z * 0.4], [x + dir * z * 2.2, y + z * 0.4], [x + dir * z, y + z * 0.4], [x + dir * z, y + z]], { close: 1, fill: 0.9, w: 1 });
    if (s.x) g.ops.push({ t: 'txt', s: s.x, x: x + dir * (z * 2.2 + 6), y: y, c: s.tc || s.c || DEF.c, fs: s.fs || 14, tv: 1, b: s.bo, it: s.ti, align: left ? 'left' : 'right' });
  }
  GEO.arrowlt = function (D, d, g, P, W, H, s) { if (ok(P[0])) markH(g, P[0], true, s); };
  GEO.arrowrt = function (D, d, g, P, W, H, s) { if (ok(P[0])) markH(g, P[0], false, s); };
  GEO.rrect = function (D, d, g, P) {
    var a = P[0], b = P[1], c = P[2]; if (!ok(a) || !ok(b)) return; if (!ok(c)) { L(g, a.x, a.y, b.x, b.y); return; }
    var dx = b.x - a.x, dy = b.y - a.y, Ln = Math.hypot(dx, dy) || 1, nx = -dy / Ln, ny = dx / Ln, h = (c.x - a.x) * nx + (c.y - a.y) * ny;
    PL(g, [[a.x, a.y], [b.x, b.y], [b.x + nx * h, b.y + ny * h], [a.x + nx * h, a.y + ny * h]], { close: 1, fill: 0.2 });
  };
  GEO.circ = function (D, d, g, P) { var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; var R = Math.hypot(b.x - a.x, b.y - a.y), s = d.s || {}; PL(g, ell(a.x, a.y, R, R, 0, Math.PI * 2), { fill: 0.2 });
    /* TradingView's circle: its text sits in the middle */
    if (s.x) g.ops.push({ t: 'txt', s: s.x, x: a.x, y: a.y, c: s.tc || s.c || DEF.c, fs: s.fs || 14, tv: 1, b: s.bo, it: s.ti, align: 'center' }); };
  GEO.path = function (D, d, g, P) {
    var pts = P.filter(ok).map(function (p) { return [p.x, p.y]; }); if (pts.length < 2) return; PL(g, pts);
    var A = pts[pts.length - 2], B = pts[pts.length - 1], ang = Math.atan2(B[1] - A[1], B[0] - A[0]), z = 12;
    PL(g, [[B[0], B[1]], [B[0] - z * Math.cos(ang - 0.4), B[1] - z * Math.sin(ang - 0.4)], [B[0] - z * Math.cos(ang + 0.4), B[1] - z * Math.sin(ang + 0.4)]], { close: 1, fill: 1, w: 1 });
  };
  GEO.poly = function (D, d, g, P) { var pts = P.filter(ok).map(function (p) { return [p.x, p.y]; }); if (pts.length < 2) return; PL(g, pts, { close: pts.length > 2 ? 1 : 0, fill: pts.length > 2 ? 0.2 : 0 }); };
  GEO.tri3 = GEO.poly;
  function quad(A, C, B) { return sample(function (u) { var v = 1 - u; return [v * v * A.x + 2 * v * u * C.x + u * u * B.x, v * v * A.y + 2 * v * u * C.y + u * u * B.y]; }, 60); }
  /* TradingView's curve and double curve: Extend left/right go on along the curve's own direction at each end, and
     each end can carry an arrow (owner 2026-12-16) */
  function crvEnds(g, s, a, ta, b, tb, W, H) {
    var lw = Math.max(1, +s.w || 1), z = 7 + lw * 2.5;
    function ray(p, q) { var dx = p.x - q.x, dy = p.y - q.y, n = Math.hypot(dx, dy); if (!n) return; var m = (W + H) * 2 / n; L(g, p.x, p.y, p.x + dx * m, p.y + dy * m); }
    function head(p, q) { var an = Math.atan2(p.y - q.y, p.x - q.x); PL(g, [[p.x - z * Math.cos(an - 0.45), p.y - z * Math.sin(an - 0.45)], [p.x, p.y], [p.x - z * Math.cos(an + 0.45), p.y - z * Math.sin(an + 0.45)]], { d: 0, cap: 1 }); }
    if (s.l) ray(a, ta); if (s.r) ray(b, tb); if (s.le === 1) head(a, ta); if (s.re === 1) head(b, tb);
  }
  GEO.curve = function (D, d, g, P, W, H) { var a = P[0], b = P[1], c = P[2], s = d.s || {}; if (!ok(a) || !ok(b)) return; if (!ok(c)) { L(g, a.x, a.y, b.x, b.y); crvEnds(g, s, a, b, b, a, W, H); return; } var qp = quad(a, c, b); if (s.f === true) PL(g, qp, { fill: 0.2, close: 1, nostroke: 1 }); PL(g, qp); crvEnds(g, s, a, { x: qp[1][0], y: qp[1][1] }, b, { x: qp[qp.length - 2][0], y: qp[qp.length - 2][1] }, W, H); };   /* TradingView's curve: no guide lines, Background off by default */
  GEO.arc = function (D, d, g, P) { var a = P[0], b = P[1], c = P[2]; if (!ok(a) || !ok(b)) return; if (!ok(c)) { L(g, a.x, a.y, b.x, b.y); return; } PL(g, quad(a, { x: 2 * c.x - (a.x + b.x) / 2, y: 2 * c.y - (a.y + b.y) / 2 }, b), { fill: 0.2 }); };
  GEO.dcurve = function (D, d, g, P, W, H) {
    var a = P[0], b = P[1], c = P[2]; if (!ok(a) || !ok(b)) return; if (!ok(c)) { L(g, a.x, a.y, b.x, b.y); return; }
    var c2 = { x: a.x + b.x - c.x, y: a.y + b.y - c.y };
    var dp = sample(function (u) { var v = 1 - u; return [v * v * v * a.x + 3 * v * v * u * c.x + 3 * v * u * u * c2.x + u * u * u * b.x, v * v * v * a.y + 3 * v * v * u * c.y + 3 * v * u * u * c2.y + u * u * u * b.y]; }, 80); if ((d.s || {}).f === true) PL(g, dp, { fill: 0.2, close: 1, nostroke: 1 }); PL(g, dp);
    crvEnds(g, d.s || {}, a, { x: dp[1][0], y: dp[1][1] }, b, { x: dp[dp.length - 2][0], y: dp[dp.length - 2][1] }, W, H);
  };

  /* ---- notes, labels and marks */
  GEO.note = function (D, d, g, P, W, H, s) {
    var a = P[0]; if (!ok(a)) return; PL(g, ell(a.x, a.y - 10, 8, 8, 0, Math.PI * 2), { fill: 0.95 }); L(g, a.x, a.y - 2, a.x, a.y, { w: 2 });
    g.ops.push({ t: 'txt', s: 'i', x: a.x, y: a.y - 10, c: '#0b0b0c', fs: 11, align: 'center' });
    /* TradingView's note is a marker; its text opens beside it while the marker is pointed at or selected */
    var on = D.sel === d.id || D.hover === d.id || (D.root && (D.root.sel === d.id || D.root.hover === d.id));
    if (on || !s.x) RTX_(g, 'note', s, s.x || D.o.T('t_note'), a.x + 12, a.y - 10, { ax: 'l', ay: 'm' });
  };
  /* Anchored text (TradingView): text held at a place on the screen, not on the chart, so it stays put while the chart scrolls */
  GEO.atext = function (D, d, g, P, W, H, s) {
    var fx = s.fx != null ? s.fx : 0.1, fy = s.fy != null ? s.fy : 0.1, x = Math.max(0, Math.min(1, fx)) * W, y = Math.max(0, Math.min(1, fy)) * H;
    P[0] = { x: x, y: y };
    RTX_(g, 'atext', s, s.x || D.o.T('t_atext'), x, y, { ax: 'l', ay: 't', wrap: s.wr ? 240 : 0 });
  };
  /* Pin: a pin on the chart; its words open beside it when the pin is pointed at or selected */
  GEO.pin = function (D, d, g, P, W, H, s) {
    var a = P[0]; if (!ok(a)) return; var hy = a.y - 20;
    PL(g, [[a.x, a.y], [a.x - 6, hy + 3], [a.x + 6, hy + 3]], { close: 1, fill: 1, w: 1, d: 0 });
    PL(g, ell(a.x, hy, 8, 8, 0, Math.PI * 2), { fill: 1, d: 0, w: 1 }); PL(g, ell(a.x, hy, 3, 3, 0, Math.PI * 2), { fill: 1, c: '#ffffff', d: 0, w: 1 });
    var on = D.sel === d.id || D.hover === d.id || (D.root && (D.root.sel === d.id || D.root.hover === d.id));
    if (s.x && on) RTX_(g, 'pin', s, s.x, a.x + 12, hy, { ax: 'l', ay: 'm' });
  };
  /* Table: a grid of cells written by the visitor, its top left corner on the anchor */
  GEO.table = function (D, d, g, P, W, H, s) {
    var a = P[0]; if (!ok(a)) return; var tb = Array.isArray(s.tb) && s.tb.length ? s.tb : [['', '', ''], ['', '', ''], ['', '', '']];
    g.ops.push({ t: 'tbl', rows: tb, x: a.x, y: a.y, fs: s.fs || 12, tc: s.tc || '#e5e7eb', bg: s.f === false ? null : rgba(s.c || DEF.c, s.fo != null ? s.fo : 0.12) });
  };
  GEO.signpost = function (D, d, g, P, W, H, s) {
    var a = P[0]; if (!ok(a)) return; var top = a.y - 46; L(g, a.x, a.y, a.x, top + 9, { w: 1.5 }); PL(g, ell(a.x, a.y, 3, 3, 0, Math.PI * 2), { fill: 1 });
    RTX_(g, 'signpost', s, s.x || D.o.T('t_signpost'), a.x, top + 9, { ax: 'c', ay: 'b' });
  };
  GEO.callout = function (D, d, g, P, W, H, s) { var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; L(g, a.x, a.y, b.x, b.y, { w: 1.5 }); PL(g, ell(a.x, a.y, 3, 3, 0, Math.PI * 2), { fill: 1 }); RTX_(g, 'callout', s, s.x || D.o.T('t_callout'), b.x, b.y, { ax: 'c', ay: 'm', wrap: s.wr ? 240 : 0 }); };
  GEO.comment = function (D, d, g, P, W, H, s) {
    var a = P[0]; if (!ok(a)) return; var cr = rts('comment', s), tcol = cr.bg ? cr.bgc : cr.bd || cr.fg;
    /* the bubble's tail takes the bubble's own colour */
    PL(g, [[a.x, a.y], [a.x + 6, a.y - 12.5], [a.x + 16, a.y - 12.5]], { close: 1, fill: 0.95, w: 1, c: tcol });
    RTX_(g, 'comment', s, s.x || D.o.T('t_comment'), a.x, a.y - 12, { ax: 'l', ay: 'b', wrap: s.wr ? 240 : 0 });
  };
  GEO.plabel = function (D, d, g, P, W, H, s) {
    var a = P[0]; if (!ok(a)) return; PL(g, [[a.x, a.y], [a.x + 8, a.y - 9], [a.x + 8, a.y + 9]], { close: 1, fill: 0.95, w: 1 });
    LAB_(g, s.x || iso(D.o.fmt(d.pts[0].p)), a.x + 8, a.y, { align: 'left', fg: s.tc, fs: s.fs, sq: 1 });
  };
  GEO.pnote = function (D, d, g, P, W, H, s) {
    var a = P[0], b = P[1]; if (!ok(a) || !ok(b)) return; L(g, a.x, a.y, b.x, b.y, { w: 1 }); PL(g, ell(a.x, a.y, 3.5, 3.5, 0, Math.PI * 2), { fill: 1 });
    LAB_(g, (s.x ? s.x + ' · ' : '') + iso(D.o.fmt(d.pts[0].p)), b.x, b.y, { align: 'center', fg: s.tc, fs: s.fs });
  };
  GEO.flag = function (D, d, g, P, W, H, s) {
    var a = P[0]; if (!ok(a)) return; L(g, a.x, a.y, a.x, a.y - 26, { w: 2 }); PL(g, [[a.x, a.y - 26], [a.x + 16, a.y - 21], [a.x, a.y - 16]], { close: 1, fill: 0.95, w: 1 });
    if (s.x) LAB_(g, s.x, a.x + 4, a.y - 36, { align: 'left', fg: s.tc, fs: s.fs });
  };
  /* one tool, three kinds of mark (emoji.js): an emoji is text, "stk:<id>" a badge, "ico:<id>" a stroked path */
  GEO.emoji = function (D, d, g, P, W, H, s) {
    var a = P[0]; if (!ok(a)) return; var R = window.PRO, x = R.emoOk && R.emoOk(s.x) ? s.x : '⭐', fs = s.fs || 26;
    if (x.slice(0, 4) === 'stk:') g.ops.push({ t: 'stk', id: x.slice(4), x: a.x, y: a.y, fs: fs });
    else if (x.slice(0, 4) === 'ico:') g.ops.push({ t: 'ico', id: x.slice(4), x: a.x, y: a.y, fs: fs });
    else g.ops.push({ t: 'txt', s: x, x: a.x, y: a.y, fs: fs, align: 'center', emo: 1 });
  };

  /* ---- volume profiles as indicators: the visible range (at the right edge) and one per day */
  function profOf(sel, N, tpo) {
    var hi = -Infinity, lo = Infinity, tot = 0, i; sel.forEach(function (q) { if (q.h > hi) hi = q.h; if (q.l < lo) lo = q.l; tot += q.v || 0; });
    if (!(hi > lo) || !tot) return null; var up = new Array(N).fill(0), dn = new Array(N).fill(0), st = (hi - lo) / N;
    sel.forEach(function (q) {
      var v = q.v || 0; if (!v) return;
      /* a candle that carries its trades (Bitstamp): each trade's amount at its own price, bought or sold as it really was (Omid Dabbaghchi Mokri) */
      if (!tpo && q.tr && q.tr.length) { var k = v / q.tr.reduce(function (a, r) { return a + r[1]; }, 0); q.tr.forEach(function (r) { var j = Math.max(0, Math.min(N - 1, Math.floor((r[0] - lo) / st))); if (r[2]) dn[j] += r[1] * k; else up[j] += r[1] * k; }); return; }
      var j0 = Math.max(0, Math.min(N - 1, Math.floor((q.l - lo) / st))), j1 = Math.max(0, Math.min(N - 1, Math.floor((q.h - lo) / st))), per = tpo ? 1 : v / (j1 - j0 + 1); for (var j = j0; j <= j1; j++) { if (tpo) up[j] += 1; else if (q.c >= q.o) up[j] += per; else dn[j] += per; }
    });
    if (tpo) { tot = 0; for (var z = 0; z < N; z++) tot += up[z]; }
    var mx = 0, poc = 0; for (i = 0; i < N; i++) if (up[i] + dn[i] > mx) { mx = up[i] + dn[i]; poc = i; }
    var va = mx, a = poc, b = poc; while (va < tot * 0.7 && (a > 0 || b < N - 1)) { var u = b < N - 1 ? up[b + 1] + dn[b + 1] : -1, d = a > 0 ? up[a - 1] + dn[a - 1] : -1; if (u >= d) { b++; va += u; } else { a--; va += d; } }
    return { lo: lo, st: st, up: up, dn: dn, mx: mx, poc: poc, a: a, b: b, N: N, tpo: tpo ? 1 : 0 };
  }
  function paintProf(ctx, se, pr, x0, maxW, right, xEnd) {
    for (var i = 0; i < pr.N; i++) {
      var yA = se.priceToCoordinate(pr.lo + pr.st * i), yB = se.priceToCoordinate(pr.lo + pr.st * (i + 1)); if (yA == null || yB == null) continue;
      var y = Math.min(yA, yB) + 0.5, hg = Math.max(1, Math.abs(yA - yB) - 1), wu = maxW * pr.up[i] / pr.mx, wd = maxW * pr.dn[i] / pr.mx, al = i >= pr.a && i <= pr.b ? 0.42 : 0.2;
      ctx.fillStyle = (pr.tpo ? 'rgba(167,139,250,' : 'rgba(52,211,153,') + (pr.tpo ? al * 0.6 : al) + ')'; ctx.fillRect(right ? x0 - wu : x0, y, wu, hg);
      ctx.fillStyle = 'rgba(255,90,77,' + al + ')'; ctx.fillRect(right ? x0 - wu - wd : x0 + wu, y, wd, hg);
    }
    var yp = se.priceToCoordinate(pr.lo + pr.st * (pr.poc + 0.5)); if (yp != null) { ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.2; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(right ? x0 - maxW : x0, yp); ctx.lineTo(xEnd, yp); ctx.stroke(); }
  }
  Drawer.prototype.paintProfiles = function (ctx, W, H) {
    var L = this.o.profiles ? this.o.profiles() : null; if (!L || !L.length) return;
    var bars = this.o.bars(), ts = this.o.chart.timeScale(), se = this.o.series, r = ts.getVisibleLogicalRange(); if (!r || !bars.length) return;
    var i0 = Math.max(0, Math.ceil(r.from)), i1 = Math.min(bars.length - 1, Math.floor(r.to)); if (i1 <= i0) return;
    L.forEach(function (c) {
      var tpo = c.mode === 'tpo', src = tpo ? bars.map(function (q) { return { o: q.o, h: q.h, l: q.l, c: q.c, v: 1 }; }) : bars;
      if (c.mode === 'vis') { var pr = profOf(bars.slice(i0, i1 + 1), c.rows); if (pr) paintProf(ctx, se, pr, W, W * 0.22, true, W); return; }
      var groups = [], cur = null, long = bars.length > 1 && bars[1].t - bars[0].t >= 86400;
      for (var i = i0; i <= i1; i++) { var d = new Date(bars[i].t * 1000), key = long ? d.getUTCFullYear() * 12 + d.getUTCMonth() : Math.floor(bars[i].t / 86400); if (!cur || cur.k !== key) { cur = { k: key, a: i, b: i }; groups.push(cur); } else cur.b = i; }
      groups.slice(-40).forEach(function (g) {
        if (g.b - g.a < 2) return; var pr = profOf(src.slice(g.a, g.b + 1), c.rows, tpo); if (!pr) return;
        var xa = P.lx(ts, g.a), xb = P.lx(ts, g.b); if (xa == null || xb == null) return;
        ctx.strokeStyle = 'rgba(156,163,175,.25)'; ctx.lineWidth = 1; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(xa, 0); ctx.lineTo(xa, H); ctx.stroke();
        paintProf(ctx, se, pr, xa, (xb - xa) * (tpo ? 0.35 : 0.7), false, xb);
      });
    });
  };

  /* ---- market structure (BOS / CHoCH, fair value gaps, order blocks, equal highs and lows), bar-delta footprint */
  Drawer.prototype.paintSmc = function (ctx, W, H) {
    var L = this.o.smc ? this.o.smc() : null; if (!L || !L.length) return;
    var ts = this.o.chart.timeScale(), se = this.o.series, r = ts.getVisibleLogicalRange(); if (!r) return;
    ctx.setLineDash([]); ctx.font = '600 10px Vazirmatn, Tahoma, sans-serif'; ctx.textBaseline = 'middle';
    L.forEach(function (o) {
      if (o.i1 < r.from - 2 || o.i0 > r.to + 2) return;
      var x0 = P.lx(ts, o.i0), x1 = o.open ? W : P.lx(ts, o.i1); if (x0 == null || x1 == null) return;
      var up = o.d > 0, col = up ? '52,211,153' : '255,90,77';
      if (o.k === 'box') {
        var y0 = se.priceToCoordinate(o.top), y1 = se.priceToCoordinate(o.bot); if (y0 == null || y1 == null) return;
        var ob = o.t === 'OB'; ctx.fillStyle = 'rgba(' + (ob ? (up ? '56,189,248' : '167,139,250') : col) + ',' + (o.open ? 0.16 : 0.07) + ')'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        if (o.open) { ctx.strokeStyle = 'rgba(' + (ob ? (up ? '56,189,248' : '167,139,250') : col) + ',.5)'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0 - 1, y1 - y0 - 1); ctx.fillStyle = 'rgba(229,231,235,.75)'; ctx.textAlign = 'left'; ctx.fillText(ob ? 'OB' : 'FVG', x0 + 3, (y0 + y1) / 2); }
      } else {
        var y = se.priceToCoordinate(o.p); if (y == null) return; var ch = o.t === 'CHoCH', eq = o.t === 'EQH' || o.t === 'EQL';
        ctx.strokeStyle = eq ? 'rgba(250,204,21,.8)' : 'rgba(' + col + ',.9)'; ctx.lineWidth = ch ? 1.5 : 1; ctx.setLineDash(ch ? [] : [4, 3]); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = eq ? '#facc15' : 'rgb(' + col + ')'; ctx.textAlign = 'center'; ctx.fillText(o.t, (x0 + x1) / 2, y + (up ? -8 : 8));
      }
    });
  };
  /* what the buyers and the sellers took in each candle, written under it once the candles are wide enough */
  /* an amount small enough to need its decimals (0.348 BTC is not «0»), large ones shortened as P.big does */
  function vq(v) { var a = Math.abs(v); return a >= 1e3 ? P.big(v) : a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : a >= 1 ? v.toFixed(2) : a >= 0.001 ? v.toFixed(3) : a > 0 ? v.toPrecision(2) : '0'; }
  Drawer.prototype.paintFoot = function (ctx, W, H) {
    if (!this.o.foot || !this.o.foot()) return;
    var bars = this.o.bars(), ts = this.o.chart.timeScale(), se = this.o.series, r = ts.getVisibleLogicalRange(); if (!r || !bars.length) return;
    var sp = (ts.logicalToCoordinate(1) - ts.logicalToCoordinate(0)) || 0, i0 = Math.max(0, Math.floor(r.from)), i1 = Math.min(bars.length - 1, Math.ceil(r.to)), wide = sp >= 46;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.font = '600 ' + (wide ? 10 : 9) + 'px Vazirmatn, Tahoma, sans-serif';
    for (var i = i0; i <= i1; i++) {
      var b = bars[i], x = ts.logicalToCoordinate(i), y = se.priceToCoordinate(b.l); if (x == null || y == null || !(b.v > 0)) continue;
      var buy = b.tb != null ? b.tb : (b.h > b.l ? b.v * (b.c - b.l) / (b.h - b.l) : b.v / 2), sell = b.v - buy, dl = buy - sell, fr = Math.max(-1, Math.min(1, dl / b.v));
      ctx.fillStyle = 'rgba(' + (dl >= 0 ? '52,211,153' : '255,90,77') + ',' + (0.25 + 0.6 * Math.abs(fr)) + ')'; ctx.fillRect(x - Math.max(2, sp * 0.35), y + 4, Math.max(4, sp * 0.7), 4);
      /* a candle that carries its trades (Bitstamp) and is wide enough: TradingView's footprint ladder, sold × bought at each
         price row, the row tinted by which side took more (Omid Dabbaghchi Mokri) */
      var yt = se.priceToCoordinate(b.h);
      if (b.tr && b.tr.length && sp >= 64 && yt != null && y - yt >= 14) {
        var rows = Math.max(1, Math.min(40, Math.floor((y - yt) / 13))), st = (b.h - b.l) / rows || 1, sb = new Array(rows).fill(0), bb = new Array(rows).fill(0), k = b.v / b.tr.reduce(function (a, r) { return a + r[1]; }, 0) || 1, mx = 0, z;
        b.tr.forEach(function (r) { var j = Math.max(0, Math.min(rows - 1, Math.floor((r[0] - b.l) / st))); if (r[2]) sb[j] += r[1] * k; else bb[j] += r[1] * k; });
        for (z = 0; z < rows; z++) mx = Math.max(mx, sb[z] + bb[z]);
        ctx.save(); ctx.font = '600 9px Vazirmatn, Tahoma, sans-serif'; ctx.textBaseline = 'middle';
        for (z = 0; z < rows; z++) {
          var ya = se.priceToCoordinate(b.l + st * z), yb = se.priceToCoordinate(b.l + st * (z + 1)); if (ya == null || yb == null || !(sb[z] + bb[z] > 0)) continue;
          var y0 = Math.min(ya, yb), hh = Math.max(1, Math.abs(ya - yb) - 1), d0 = bb[z] - sb[z], w0 = sp * 0.86;
          ctx.fillStyle = 'rgba(' + (d0 >= 0 ? '52,211,153' : '255,90,77') + ',' + (0.12 + 0.38 * (sb[z] + bb[z]) / mx) + ')'; ctx.fillRect(x - w0 / 2, y0 + 0.5, w0, hh);
          var lt = vq(sb[z]) + ' \u00D7 ' + vq(bb[z]); if (hh >= 9 && ctx.measureText(lt).width <= w0 - 2) { ctx.fillStyle = '#e5e7eb'; ctx.textAlign = 'center'; ctx.fillText(lt, x, y0 + hh / 2 + 0.5); }
        }
        ctx.restore(); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.font = '600 ' + (wide ? 10 : 9) + 'px Vazirmatn, Tahoma, sans-serif';
      }
      if (sp < 26) continue;
      /* a number is written only where it fits its own candle's width, so neighbours never run into each other */
      var dt = (dl >= 0 ? '+' : '') + vq(dl), bt = vq(buy) + ' \u00D7 ' + vq(sell);
      if (ctx.measureText(dt).width <= sp - 2) { ctx.fillStyle = dl >= 0 ? '#34d399' : '#ff5a4d'; ctx.fillText(dt, x, y + 11); }
      if (wide && ctx.measureText(bt).width <= sp - 2) { ctx.fillStyle = 'rgba(201,209,217,.8)'; ctx.fillText(bt, x, y + 23); }
    }
  };

  /* one painter for every op */
  function runOps(ctx, g, col, lw, dsh, s) {
    g.ops.forEach(function (op) {
      ctx.save(); var c = op.c || col; ctx.strokeStyle = c; ctx.lineWidth = op.w || lw; dash(ctx, op.d != null ? op.d : dsh); if (op.ga != null) ctx.globalAlpha = op.ga;
      if (op.t === 'l') { ctx.beginPath(); ctx.moveTo(op.p[0], op.p[1]); ctx.lineTo(op.p[2], op.p[3]); ctx.stroke(); }
      else if (op.t === 'pl') {
        if (op.cap) { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; }
        ctx.beginPath(); op.p.forEach(function (q, i) { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); if (op.close) ctx.closePath();
        if (op.fill) { var fo = op.bga != null ? op.bga : s.fo != null && op.fill < 0.5 ? s.fo : op.fill; if (s.f !== false || op.fill >= 0.5) { ctx.fillStyle = rgba(c, fo); ctx.fill(); } }
        if (!op.nostroke) ctx.stroke();
      }
      else if (op.t === 'r') { ctx.fillStyle = rgba(c, op.a); ctx.fillRect(op.x, op.y, op.w, op.h); if (op.stroke) { ctx.setLineDash([]); ctx.lineWidth = 1; ctx.strokeRect(op.x, op.y, op.w, op.h); } }
      else if (op.t === 'lab' || op.t === 'circ') {
        ctx.setLineDash([]); var fs = op.fs || 11; ctx.font = '600 ' + fs + 'px Vazirmatn, Tahoma, sans-serif';
        if (op.t === 'circ') {
          var rr = 9; ctx.fillStyle = '#0b0b0c'; ctx.beginPath(); ctx.arc(op.x, op.y, rr, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke();
          ctx.fillStyle = c; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(op.s, op.x, op.y + 0.5); op.box = [op.x - rr, op.y - rr, rr * 2, rr * 2];
        } else if (op.tv) {
          /* TradingView's small badge: the line colour behind, the text in its own colour, size, bold and italic */
          var tf = op.fs || 12; ctx.font = (op.it ? 'italic ' : '') + (op.b ? '700 ' : '400 ') + tf + 'px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, Vazirmatn, sans-serif';
          var th = tf + 6, tw2 = ctx.measureText(op.s).width + 8, tx0 = op.align === 'right' ? op.x - tw2 : op.align === 'center' ? op.x - tw2 / 2 : op.x;
          ctx.fillStyle = op.bg || c; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(tx0, op.y - th / 2, tw2, th, 2); else ctx.rect(tx0, op.y - th / 2, tw2, th); ctx.fill();
          ctx.fillStyle = op.fg || '#ffffff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText(op.s, tx0 + tw2 / 2, op.y + 0.5); op.box = [tx0, op.y - th / 2, tw2, th];
        } else {
          var pad = op.big ? 8 : 5, h = Math.max(18, fs + (op.big ? 12 : 7)), w = ctx.measureText(op.s).width + pad * 2, x0 = op.align === 'right' ? op.x - w : op.align === 'center' ? op.x - w / 2 : op.x;
          ctx.fillStyle = op.bg || rgba(c, 0.92); ctx.beginPath(); if (ctx.roundRect && !op.sq) ctx.roundRect(x0, op.y - h / 2, w, h, 4); else ctx.rect(x0, op.y - h / 2, w, h); ctx.fill();
          if (op.border) { ctx.lineWidth = 1; ctx.strokeStyle = c; ctx.stroke(); }
          ctx.fillStyle = op.fg || '#0b0b0c'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(op.s, x0 + pad, op.y + 0.5); op.box = [x0, op.y - h / 2, w, h];
        }
      }
      else if (op.t === 'txt') {
        var f2 = op.fs || 12; ctx.font = op.tv ? (op.it ? 'italic ' : '') + (op.b ? '700 ' : '400 ') + f2 + 'px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, Vazirmatn, sans-serif' : (op.emo ? '' : '700 ') + f2 + 'px ' + (op.emo ? '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif' : 'Vazirmatn, Tahoma, sans-serif');
        ctx.fillStyle = op.c || col; ctx.textAlign = op.align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(op.s, op.x, op.y);
        var tw = ctx.measureText(op.s).width; op.box = [op.align === 'center' ? op.x - tw / 2 : op.x, op.y - f2 / 2 - 2, tw, f2 + 4];
      }
      else if (op.t === 'rtx') { op.box = rtxDraw(ctx, op); }
      else if (op.t === 'tbl') {
        var tf = op.fs, rh = tf + 12, cw = [], R = op.rows; ctx.font = '600 ' + tf + 'px Vazirmatn, Tahoma, sans-serif'; ctx.setLineDash([]);
        R.forEach(function (row) { row.forEach(function (cell, ci) { var w2 = ctx.measureText(String(cell || '')).width + 16; cw[ci] = Math.max(cw[ci] || 44, w2); }); });
        var TW = cw.reduce(function (u, v) { return u + v; }, 0), TH = rh * R.length;
        ctx.fillStyle = '#16161a'; ctx.fillRect(op.x, op.y, TW, TH); if (op.bg) { ctx.fillStyle = op.bg; ctx.fillRect(op.x, op.y, TW, TH); }
        ctx.lineWidth = 1; ctx.strokeStyle = c; ctx.strokeRect(op.x + 0.5, op.y + 0.5, TW, TH);
        var xx = op.x; cw.forEach(function (w3, ci) { if (ci) { ctx.beginPath(); ctx.moveTo(xx + 0.5, op.y); ctx.lineTo(xx + 0.5, op.y + TH); ctx.stroke(); } xx += w3; });
        for (var ri = 1; ri < R.length; ri++) { ctx.beginPath(); ctx.moveTo(op.x, op.y + rh * ri + 0.5); ctx.lineTo(op.x + TW, op.y + rh * ri + 0.5); ctx.stroke(); }
        ctx.fillStyle = op.tc; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
        R.forEach(function (row, ri2) { var x2 = op.x; row.forEach(function (cell, ci) { ctx.fillText(String(cell || ''), x2 + cw[ci] / 2, op.y + rh * ri2 + rh / 2 + 0.5); x2 += cw[ci]; }); });
        op.box = [op.x, op.y, TW, TH];
      }
      else if (op.t === 'stk') {
        /* a sticker: the word on a rounded badge, a soft shadow under it and a light edge on top so it reads on any theme */
        var K = P.STK[op.id]; if (K) {
          var sf = Math.max(8, Math.round(op.fs * 0.5)); ctx.font = '800 ' + sf + 'px Vazirmatn, Tahoma, sans-serif';
          var sw = ctx.measureText(K[0]).width + sf * 1.5, sh = sf * 1.9, sx = op.x - sw / 2, sy = op.y - sh / 2, rr2 = sh / 2;
          ctx.setLineDash([]); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(sx, sy + 2, sw, sh, rr2); else ctx.rect(sx, sy + 2, sw, sh); ctx.fill();
          ctx.fillStyle = K[1]; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(sx, sy, sw, sh, rr2); else ctx.rect(sx, sy, sw, sh); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = K[2]; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(K[0], op.x, op.y + 0.5);
          op.box = [sx, sy, sw, sh + 2];
        }
      }
      else if (op.t === 'ico') {
        var IP = P.ICO[op.id]; if (IP && typeof Path2D === 'function') {
          var isz = op.fs, k2 = isz / 24; ctx.save(); ctx.translate(op.x - isz / 2, op.y - isz / 2); ctx.scale(k2, k2);
          ctx.setLineDash([]); ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.stroke(new Path2D(IP)); ctx.restore();
          op.box = [op.x - isz / 2, op.y - isz / 2, isz, isz];
        }
      }
      ctx.restore();
    });
  }
  function hitOps(g, x, y, tol) {
    for (var i = g.ops.length - 1; i >= 0; i--) {
      var op = g.ops[i];
      if (op.t === 'l') { if (dseg(x, y, op.p[0], op.p[1], op.p[2], op.p[3]) <= tol) return true; }
      else if (op.t === 'pl') {
        for (var j = 1; j < op.p.length; j++) if (dseg(x, y, op.p[j - 1][0], op.p[j - 1][1], op.p[j][0], op.p[j][1]) <= tol + (op.cap ? op.w / 2 || 0 : 0)) return true;
        if (op.close && op.p.length > 1 && dseg(x, y, op.p[op.p.length - 1][0], op.p[op.p.length - 1][1], op.p[0][0], op.p[0][1]) <= tol) return true;
        if (op.fill && op.p.length > 2 && inPoly(x, y, op.p)) return true;
      }
      else if (op.t === 'r') { if (x >= op.x - tol && x <= op.x + op.w + tol && y >= op.y && y <= op.y + op.h) return true; }
      else if (op.box) { var b = op.box; if (x >= b[0] - 2 && x <= b[0] + b[2] + 2 && y >= b[1] - 2 && y <= b[1] + b[3] + 2) return true; }
    }
    return false;
  }
  /* the same test, as a score: how far the nearest stroke of a drawing lies from the pointer (Infinity when none is within
     reach), and whether the pointer is inside one of its filled areas. The click then goes to the line nearest the pointer. */
  function opsScore(g, x, y, tol) {
    var best = Infinity, area = false, f = function (v) { if (v < best) best = v; };
    for (var i = g.ops.length - 1; i >= 0; i--) {
      var op = g.ops[i];
      if (op.t === 'l') f(dseg(x, y, op.p[0], op.p[1], op.p[2], op.p[3]));
      else if (op.t === 'pl') {
        if (!op.nostroke) { for (var j = 1; j < op.p.length; j++) f(Math.max(0, dseg(x, y, op.p[j - 1][0], op.p[j - 1][1], op.p[j][0], op.p[j][1]) - (op.cap ? op.w / 2 || 0 : 0)));
          if (op.close && op.p.length > 1) f(dseg(x, y, op.p[op.p.length - 1][0], op.p[op.p.length - 1][1], op.p[0][0], op.p[0][1])); }
        if (op.fill && op.p.length > 2 && inPoly(x, y, op.p)) area = true;
      }
      else if (op.t === 'r') { if (x >= op.x - tol && x <= op.x + op.w + tol && y >= op.y && y <= op.y + op.h) area = true; }
      else if (op.box) { var b = op.box; if (x >= b[0] - 2 && x <= b[0] + b[2] + 2 && y >= b[1] - 2 && y <= b[1] + b[3] + 2) area = true; }
    }
    return { d: best, area: area };
  }

  /* ---------------------------------------------------------------- the controller of one chart */
  function Drawer(o) {
    this.o = o;                          /* { chart, series, el, bars(), sec(), sym(), list(sym) -> array, changed(sym, why), fmt(p), T(key), touch } */
    this.tool = null; this.cur = null; this.sel = null; this.hover = null; this.drag = null; this.keep = false; this.magnet = false;
    this.kids = []; this.root = o.root || null;      /* a drawer per indicator pane hangs off the chart's own one (setPanes) */
    this.req = function () { };
    var self = this;
    this.prim = {
      attached: function (p) { self.req = p.requestUpdate; },
      detached: function () { self.req = function () { }; },
      updateAllViews: function () { },
      paneViews: function () {
        return [{ zOrder: function () { return 'top'; }, renderer: function () {
          return { draw: function (target) { target.useMediaCoordinateSpace(function (s) { try { self.paint(s.context, s.mediaSize.width, s.mediaSize.height); } catch (e) { if (window.console) console.error(e); } }); } };
        } }];
      },
      priceAxisViews: function () { return self.axisViews(); },
      /* as TradingView, a selected drawing marks its span on both scales: a label at its first and last time on the
         time scale, and a band between its outermost prices and times (owner 2026-12-15 23:07) */
      timeAxisViews: function () { return self.timeViews(); },
      priceAxisPaneViews: function () { return [self.bandView('p')]; },
      timeAxisPaneViews: function () { return [self.bandView('t')]; }
    };
    this._ev = {};
    ['pointerdown', 'mousedown', 'touchstart'].forEach(function (n) { self._ev[n] = function (e) { self.down(e, n); }; o.el.addEventListener(n, self._ev[n], { capture: true, passive: false }); });
    ['pointermove', 'mousemove', 'touchmove'].forEach(function (n) { self._ev[n] = function (e) { self.move(e, n); }; o.el.addEventListener(n, self._ev[n], { capture: true, passive: false }); });
    ['pointerup', 'mouseup', 'touchend', 'pointercancel', 'touchcancel'].forEach(function (n) { self._ev[n] = function (e) { self.up(e, n); }; window.addEventListener(n, self._ev[n], { capture: true, passive: false }); });
    this._ev.dbl = function (e) { self.dbl(e); }; o.el.addEventListener('dblclick', this._ev.dbl, true);
    /* owner 2026-12-19: where the pointer is, so Alt+H / Ctrl+H and the other one-click lines are drawn right there at once, as in TradingView */
    if (!o.root) { this._ev.leave = function () { self._lastQ = null; }; o.el.addEventListener('pointerleave', this._ev.leave, true); }
    o.series.attachPrimitive(this.prim);
  }
  Drawer.prototype.destroy = function () {
    var o = this.o, self = this; this.kids.forEach(function (k) { k.destroy(); }); this.kids = [];
    ['pointerdown', 'mousedown', 'touchstart', 'pointermove', 'mousemove', 'touchmove'].forEach(function (n) { o.el.removeEventListener(n, self._ev[n], true); });
    ['pointerup', 'mouseup', 'touchend', 'pointercancel', 'touchcancel'].forEach(function (n) { window.removeEventListener(n, self._ev[n], true); });
    o.el.removeEventListener('dblclick', this._ev.dbl, true);
    if (this._ev.leave) o.el.removeEventListener('pointerleave', this._ev.leave, true);
    try { o.series.detachPrimitive(this.prim); } catch (e) { }
  };
  /* Drawing on indicator panes (owner 2026-12-05: "we must be able to draw lines, channels and the rest on the indicator
     itself"). Each pane gets a drawer of its own, built from the same class: it converts through that pane's series, sees
     only the pointer inside its own strip, and lists only the drawings that belong to it. A drawing remembers its pane by
     the indicator's id (`pn`, e.g. "rsi"), so it stays with the RSI when panes are added, removed or reordered, and it is
     simply not shown while that indicator is off the chart. The chart's own drawer is the root: tool, selection and
     redraws go through it, so everything that already talks to `cell.drawer` reaches every pane. */
  var PANE_OFF = { long: 1, short: 1, avwap: 1, vrp: 1, regress: 1, zoom: 1 };      /* tools that read the candles: price pane only */
  Drawer.prototype.list = function () {
    var L = this.o.list(this.o.sym()) || [], pn = this.o.pn || null;
    if (!pn) { for (var i = 0; i < L.length; i++) if (L[i].pn) return L.filter(function (d) { return !d.pn; }); return L; }
    return L.filter(function (d) { return d.pn === pn; });
  };
  Drawer.prototype.update = function () { this.req(); this.kids.forEach(function (k) { k.req(); }); };
  Drawer.prototype.setTool = function (k) {
    if (this.o.pn && PANE_OFF[k]) k = null;
    this.tool = TOOLS[k] ? k : null; this.cur = null; if (!this.root) this.o.el.style.cursor = this.tool ? 'crosshair' : ''; if (this.tool) this.select(null); this.req();
    this.kids.forEach(function (c) { c.setTool(k); });
  };
  Drawer.prototype.busy = function () { return !!this.cur || this.kids.some(function (k) { return !!k.cur; }); };
  /* a pane drawer converts prices through a plot of the indicator that holds data: some keep their first plot empty and
     paint on another one (Kurdistani Volume), and a line drawn there came back as no point at all and was never made */
  function paneSer(pn) {
    var S = pn.series, L = pn.list && pn.list.length ? pn.list : [S], hit = null;
    function pick() {
      if (hit) { try { if (hit.data().length) return hit; } catch (e) { } hit = null; }
      for (var i = 0; i < L.length; i++) { try { if (L[i].data().length) { hit = L[i]; return hit; } } catch (e) { } }
      return S;
    }
    return {
      attachPrimitive: function (p) { return S.attachPrimitive(p); }, detachPrimitive: function (p) { return S.detachPrimitive(p); },
      priceToCoordinate: function (v) { return pick().priceToCoordinate(v); }, coordinateToPrice: function (y) { return pick().coordinateToPrice(y); },
      options: function () { return pick().options(); }, priceScale: function () { return pick().priceScale(); }, real: pick
    };
  }
  Drawer.prototype.setPanes = function (panes) {
    var self = this; this.kids.forEach(function (k) { k.destroy(); }); this.kids = [];
    (panes || []).forEach(function (pn) {
      var o = Object.create(self.o);
      o.root = self; o.pn = pn.pn; o.series = paneSer(pn); o.pi = pn.pi; o.fmt = pn.fmt || function (v) { return (+v).toFixed(2); };
      o.macro = o.smc = function () { return null; }; o.foot = function () { return false; }; o.profiles = function () { return []; }; o.zoom = null;
      var k = new Drawer(o);
      Object.defineProperty(k, 'keep', { get: function () { return self.keep; }, set: function () { } });
      Object.defineProperty(k, 'eraser', { get: function () { return self.eraser; }, set: function () { } });
      k.sel = self.sel; if (self.tool) k.setTool(self.tool);
      self.kids.push(k);
    });
  };

  /* pane geometry: where this drawer's pane sits inside the chart element, and its size */
  Drawer.prototype.pane = function () {
    var ch = this.o.chart, ps = ch.panes(), k = this.o.pi ? this.o.pi() : 0, pn = ps[k], top = 0;
    for (var i = 0; i < k && i < ps.length; i++) top += ps[i].getHeight() + 1;          /* a 1px separator sits between panes */
    return { w: ch.timeScale().width(), h: pn ? pn.getHeight() : 0, top: top };
  };
  Drawer.prototype.local = function (e) {
    var r = this.o.el.getBoundingClientRect(), pt = e.touches && e.touches.length ? e.touches[0] : (e.changedTouches && e.changedTouches.length ? e.changedTouches[0] : e);
    return { x: pt.clientX - r.left, y: pt.clientY - r.top - this.pane().top };
  };
  Drawer.prototype.toData = function (x, y, snap) {
    var o = this.o, bars = o.bars(), sec = o.sec(), lg = o.chart.timeScale().coordinateToLogical(x); if (lg == null || !bars.length) return null;
    if (snap !== false) lg = Math.round(lg);
    var p = o.series.coordinateToPrice(y); if (p == null) return null;
    /* the magnet snaps to the bar's open, high, low or close; on a line, area or other close-only chart only the close is drawn,
       so only the close is taken (as in TradingView), and an indicator pane below the chart is never pulled to the price bars */
    if (this.magnet && snap !== false && !o.pn) {
      var i = Math.max(0, Math.min(bars.length - 1, lg)), b = bars[i];
      if (b && lg >= 0 && lg <= bars.length - 1) {
        var best = null, bd = 1e9;
        (o.flat && o.flat() ? [b.c] : [b.o, b.h, b.l, b.c]).forEach(function (v) { var yy = o.series.priceToCoordinate(v); if (yy != null && Math.abs(yy - y) < bd) { bd = Math.abs(yy - y); best = v; } });
        if (best != null && bd < (this.magnet === 2 ? 1e9 : 60)) p = best;
      }
    }
    return { t: Math.round(l2t(bars, lg, sec)), p: p };
  };
  /* Shift held while placing or dragging a point, as in TradingView: the segment from the point before it is kept
     level, upright or at 45 degrees on screen (a level line keeps that point's exact price, an upright one its exact time) */
  Drawer.prototype.shift = function (e, q, A) {
    if (!e || !e.shiftKey || !A || A.p == null) return null;
    var a = this.toPx(A); if (!a || a.x == null || a.y == null) return null;
    var dx = q.x - a.x, dy = q.y - a.y; if (!dx && !dy) return null;
    var oct = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8, pt;
    if (oct === 0 || oct === 4) { pt = this.toData(q.x, a.y); if (pt) pt.p = A.p; return pt; }
    if (oct === 2 || oct === 6) { pt = this.toData(a.x, q.y); if (pt) pt.t = A.t; return pt; }
    var ang = oct * Math.PI / 4, c = Math.cos(ang), sn = Math.sin(ang), L = dx * c + dy * sn;
    pt = this.toData(a.x + L * c, a.y + L * sn, true); if (!pt) return null;
    var px = this.toPx(pt), m = sn / c;
    if (px && px.x != null) { var pp = this.o.series.coordinateToPrice(a.y + (px.x - a.x) * m); if (pp != null) pt.p = pp; }
    return pt;
  };
  Drawer.prototype.toPx = function (pt) {
    var o = this.o, lg = t2l(o.bars(), pt.t, o.sec()); if (lg == null) return null;
    /* the chart answers only whole bars (a half bar came back as 0, which threw every pitchfork's median and any
       point between two bars to the chart's left edge), so a point between two bars is placed between their two x */
    var ts = o.chart.timeScale(), f0 = Math.floor(lg), x = ts.logicalToCoordinate(f0);
    if (x != null && lg !== f0) { var x1 = ts.logicalToCoordinate(f0 + 1); x = x1 == null ? null : x + (x1 - x) * (lg - f0); }
    var y = pt.p == null ? null : o.series.priceToCoordinate(pt.p);
    return { x: x, y: y };
  };

  /* the channel's price offset: how far its second line sits from line #1-#2, measured at the third anchor's time */
  function chanOff(pts) { var A = pts[0], B = pts[1], C = pts[2]; if (!C) return 0; var tB = B.t - A.t, at = tB ? A.p + (B.p - A.p) * (C.t - A.t) / tB : A.p; return C.p - at; }
  /* its levels as TradingView's Style tab: -0.25 … 1.25, 0 and 1 the channel itself, 0.5 the dashed middle */
  var CHLV = [[-0.25, 0], [0, 1], [0.25, 0], [0.5, 1], [0.75, 0], [1, 1], [1.25, 0]];
  function chanLv(s) {
    var L = Array.isArray(s.cl) && s.cl.length === CHLV.length ? s.cl : null;
    return CHLV.map(function (z, i) { var o = L ? L[i] || {} : {}; return { v: o.v != null && isFinite(o.v) ? +o.v : z[0], on: o.on != null ? !!o.on : !!z[1], c: o.c || null, a: o.a != null && isFinite(o.a) && +o.a < 1 ? Math.max(0, +o.a) : null, w: o.w || null, d: o.d != null ? o.d : (z[0] === 0.5 ? 1 : null) }; });
  }
  P.CHLV = CHLV; P.chanLv = chanLv;
  /* ---------------------------------------------------------------- derived geometry of a drawing (data space → pixels) */
  Drawer.prototype.geo = function (d, W, H) {
    var self = this, px = d.pts.map(function (p) { return self.toPx(p); }), g = { px: px, lines: [], polys: [], texts: [], hitl: [] };
    if (px.some(function (p) { return !p || p.x == null; })) return null;
    var k = d.k, s = d.s || DEF, a = px[0], b = px[1], c = px[2];
    if (GEO[k]) { g.ops = []; GEO[k](this, d, g, px, W, H, s); return g; }
    function seg(A, B, mode) {                     /* mode: 0 segment, 1 ray A→B, 2 both ways */
      if (A.y == null || B.y == null) return;
      var E = mode ? toEdge(A.x, A.y, B.x, B.y, W, H) : [B.x, B.y], S = mode === 2 ? toEdge(B.x, B.y, A.x, A.y, W, H) : [A.x, A.y];
      g.lines.push([S[0], S[1], E[0], E[1]]);
    }
    if (k === 'trend' || k === 'arrow' || k === 'info') { if (s.l && !s.r) seg(b, a, 1); else seg(a, b, (s.l && s.r) ? 2 : s.r ? 1 : 0); }
    else if (k === 'ray') seg(a, b, 1);
    else if (k === 'ext') seg(a, b, 2);
    else if (k === 'hline') { if (a.y != null) g.lines.push([0, a.y, W, a.y]); }
    else if (k === 'hray') { if (a.y != null) g.lines.push([a.x, a.y, W, a.y]); }
    else if (k === 'vline') g.lines.push([a.x, 0, a.x, H]);
    else if (k === 'channel' && !c) { if (b && a.y != null && b.y != null) g.lines.push([a.x, a.y, b.x, b.y]); }   /* TradingView: after the first click its first line already follows the mouse */
    else if (k === 'channel' && c) {
      /* TradingView's parallel channel: line #1-#2, the same line moved by the price offset, and the 0.5 line between,
         dashed. Six handles when selected: the four corners and the middle of each line (owner 2026-12-15 23:07) */
      var off = chanOff(d.pts), A2 = this.toPx({ t: d.pts[0].t, p: d.pts[0].p + off }), B2 = this.toPx({ t: d.pts[1].t, p: d.pts[1].p + off });
      var md = s.l && s.r ? 2 : s.r ? 1 : s.l ? 3 : 0, CL = chanLv(s);
      function cseg(v) {
        var P0 = self.toPx({ t: d.pts[0].t, p: d.pts[0].p + off * v }), P1 = self.toPx({ t: d.pts[1].t, p: d.pts[1].p + off * v });
        if (!P0 || !P1 || P0.y == null || P1.y == null) return null;
        /* extended ends are taken to the same x on every line, so the background between them stays a true band */
        var dx = P1.x - P0.x, sl = dx ? (P1.y - P0.y) / dx : 0, dir = dx >= 0 ? 1 : -1, xs = P0.x, xe = P1.x;
        if (dx && (md === 2 || md === 3)) xs = dir > 0 ? -W : 2 * W;
        if (dx && (md === 1 || md === 2)) xe = dir > 0 ? 2 * W : -W;
        return [xs, P0.y + sl * (xs - P0.x), xe, P0.y + sl * (xe - P0.x)];
      }
      g.mid = []; g.clv = [];
      CL.forEach(function (L) { if (!L.on) return; var l = cseg(L.v); if (l) { g.clv.push({ l: l, v: L.v, c: L.c, a: L.a, w: L.w, d: L.d }); g.hitl.push(l); } });
      var l0 = cseg(0), l1 = cseg(1);
      if (l0 && l1 && s.f !== false) g.polys.push([[l0[0], l0[1]], [l0[2], l0[3]], [l1[2], l1[3]], [l1[0], l1[1]]]);
      if (l0) g.hitl.push(l0); if (l1) g.hitl.push(l1);
      if (A2 && B2 && A2.y != null && B2.y != null && a.y != null && b.y != null)
        g.hx = [{ x: A2.x, y: A2.y, part: 'a2' }, { x: B2.x, y: B2.y, part: 'b2' }, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, part: 'm1' }, { x: (A2.x + B2.x) / 2, y: (A2.y + B2.y) / 2, part: 'm2' }];
      g.nopx = { 2: 1 }; g.nofillhit = 1;   /* TradingView: a click inside the channel's background does not take it */
    }
    else if (k === 'rect' || k === 'measure' || k === 'prange' || k === 'drange' || k === 'circle') { g.box = [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)]; }
    /* TradingView's rectangle has eight handles: the two other corners and the middle of each side move only that edge */
    if (k === 'rect' && a && b && a.y != null && b.y != null) { var rmx = (a.x + b.x) / 2, rmy = (a.y + b.y) / 2; g.hx = [{ x: b.x, y: a.y, part: 'xa' }, { x: a.x, y: b.y, part: 'xb' }, { x: a.x, y: rmy, part: 'e0' }, { x: b.x, y: rmy, part: 'e1' }, { x: rmx, y: a.y, part: 'f0' }, { x: rmx, y: b.y, part: 'f1' }]; }
    else if (k === 'fib' || k === 'fibext') {
      /* TradingView: the levels it has switched on, each in its own colour; Extend left / right; Reverse swaps the ends */
      var p0 = d.pts[0].p, p1 = d.pts[1].p, base = k === 'fib' || !d.pts[2] ? p1 : d.pts[2].p, rng = p1 - p0, lv = fibLv(k, s).filter(function (L) { return L.on && isFinite(L.v); });
      var xs = k === 'fib' ? Math.min(a.x, b.x) : (c ? c.x : b.x), xe = k === 'fib' ? Math.max(a.x, b.x) : (c ? c.x + Math.abs(b.x - a.x) : b.x), x0 = s.l ? 0 : xs, x1 = s.r ? W : xe;
      g.levels = lv.map(function (L) {
        var r = L.v, price = k === 'fib' ? (s.rv ? p0 + rng * r : p1 - rng * r) : (s.rv ? base - rng * r : base + rng * r);
        /* TradingView's «Fib levels based on log scale»: the same ratios taken on the logarithm of the price */
        if (s.lg && p0 > 0 && p1 > 0 && base > 0) { var lr0 = Math.log(p1) - Math.log(p0); price = k === 'fib' ? Math.exp(s.rv ? Math.log(p0) + lr0 * r : Math.log(p1) - lr0 * r) : base * Math.exp(s.rv ? -lr0 * r : lr0 * r); }
        var y = self.o.series.priceToCoordinate(price);
        return { r: r, p: price, y: y, x0: x0, x1: x1, c: L.c };
      }).filter(function (L) { return L.y != null; }).sort(function (A, B) { return A.r - B.r; });
      if (k === 'fibext') { seg(a, b, 0); if (c) seg(b, c, 0); g.trend = true; }
      else seg(a, b, 0);
    }
    else if (k === 'gann') {
      var dt = d.pts[1].t - d.pts[0].t || this.o.sec(), dp = d.pts[1].p - d.pts[0].p;
      g.fan = GANN.map(function (G) { var q = self.toPx({ t: d.pts[0].t + dt, p: d.pts[0].p + dp * G[0] }); if (!q || q.y == null || a.y == null) return null; var E = toEdge(a.x, a.y, q.x, q.y, W, H); return { x0: a.x, y0: a.y, x1: E[0], y1: E[1], q: q, n: G[1] }; }).filter(Boolean);
    }
    else if (k === 'pitch' && c) {
      var M = { t: (d.pts[1].t + d.pts[2].t) / 2, p: (d.pts[1].p + d.pts[2].p) / 2 }, mp = this.toPx(M);
      var dT = M.t - d.pts[0].t, dP = M.p - d.pts[0].p;
      var u1 = this.toPx({ t: d.pts[1].t + dT, p: d.pts[1].p + dP }), u2 = this.toPx({ t: d.pts[2].t + dT, p: d.pts[2].p + dP });
      if (mp && mp.y != null) seg(a, mp, 1);
      if (u1 && u1.y != null && b.y != null) seg(b, u1, 1);
      if (u2 && u2.y != null && c.y != null) seg(c, u2, 1);
      if (b.y != null && c.y != null) g.lines.push([b.x, b.y, c.x, c.y]);
      /* TradingView draws the median and two sets of lines by default: the 0.5 set half way to the outer prongs, then 1 */
      g.half = forkHalf(this, d.pts[0], d.pts[1], d.pts[2], M, W, H);
      if (g.lines.length >= 3) g.polys.push([[g.lines[1][0], g.lines[1][1]], [g.lines[1][2], g.lines[1][3]], [g.lines[2][2], g.lines[2][3]], [g.lines[2][0], g.lines[2][1]]]);
    }
    else if (k === 'long' || k === 'short') {
      var e = d.pts[0], tg = d.pts[1], st = d.pts[2], xe = this.toPx({ t: tg.t, p: e.p });
      var ye = a.y, yt = this.o.series.priceToCoordinate(tg.p), ys = this.o.series.priceToCoordinate(st.p);
      if (ye != null && yt != null && ys != null && xe) g.pos = { x0: a.x, x1: xe.x, ye: ye, yt: yt, ys: ys, xr: Math.max(a.x + 6, Math.min(Math.max(a.x, xe.x), W - 9)) };   /* the right-hand handles stay on the chart even when the box runs under the price scale */
    }
    else if (k === 'brush') {
      g.path = px;
    }
    if (LX[k] && s.mp && a && b && a.y != null && b.y != null) g.hx = (g.hx || []).concat([{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, part: 'mid' }]);
    return g;
  };

  /* ---------------------------------------------------------------- painting */
  Drawer.prototype.paint = function (ctx, W, H) {
    var self = this, L = this.list();
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    try { this.paintMacro(ctx, W, H); this.paintProfiles(ctx, W, H); this.paintSmc(ctx, W, H); this.paintFoot(ctx, W, H); } catch (e) { }
    var cat = tfCat(this.o.sec()), unit = { S: 1, m: 60, h: 3600, D: 86400, W: 604800, M: 2592000 }[cat] || 1, cnt = Math.max(1, Math.round(this.o.sec() / unit));
    /* TradingView's Visibility ranges: «Minutes 5 to 30» hides the drawing on 1m and on 1h alike */
    function outR(d) { var r = d.s && d.s.vr && d.s.vr[cat]; return !!r && (cnt < r[0] || cnt > r[1]); }
    var TL = P.tradeLook ? P.tradeLook() : null, noPos = TL && (!TL.tPos || P._noPos);   /* Settings › Trading › «Positions and orders», and snapshots without them */
    L.forEach(function (d) { if (d.hd || (d.s && d.s.hv && d.s.hv.indexOf(cat) >= 0) || outR(d) || (noPos && (d.k === 'long' || d.k === 'short'))) { d._g = null; return; } self.paintOne(ctx, d, W, H, self.sel === d.id, self.hover === d.id); });
    if (this.cur) this.paintOne(ctx, this.cur, W, H, true, false);
    /* as in TradingView, a vertical line drawn on the price pane runs down through every indicator pane too (shown only; it is moved on the price pane) */
    if (this.o.pn && this.root && this.root.list) this.root.list().forEach(function (d) {
      if (d.k !== 'vline' || d.hd || !d.pts || !d.pts[0]) return; var q = self.toPx({ t: d.pts[0].t, p: null }); if (!q || q.x == null) return;
      var s0 = d.s || DEF; ctx.save(); ctx.strokeStyle = s0.c || DEF.c; ctx.lineWidth = s0.w || 1; dash(ctx, s0.d);
      ctx.beginPath(); ctx.moveTo(q.x, 0); ctx.lineTo(q.x, H); ctx.stroke(); ctx.restore();
    });
    ctx.restore();
  };
  Drawer.prototype.paintOne = function (ctx, d, W, H, selected, hovered) {
    var g = this.geo(d, W, H); if (!g) return;
    var s = d.s || DEF, col = s.ca != null && s.ca < 1 ? rgba(s.c || DEF.c, Math.max(0, +s.ca)) : (s.c || DEF.c), lw = (s.w || 1) + (hovered ? 0.6 : 0), fmt = this.o.fmt, T = this.o.T, k = d.k;
    ctx.lineWidth = lw; ctx.strokeStyle = col; dash(ctx, s.d);
    if (g.sec && s.f !== false) {   /* the sector's two-colour background, from the centre to the arc */
      var Sc = g.sec, gr = ctx.createRadialGradient(Sc.x, Sc.y, 0, Sc.x, Sc.y, Sc.r);
      gr.addColorStop(0, rgba(/^#[0-9a-f]{6}$/i.test(s.fc || '') ? s.fc : '#2962ff', s.fo != null ? s.fo : 0.2)); gr.addColorStop(1, rgba(/^#[0-9a-f]{6}$/i.test(s.fx2 || '') ? s.fx2 : '#9c27b0', s.fxa != null ? s.fxa : 0.2));
      ctx.save(); ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(Sc.x, Sc.y); ctx.arc(Sc.x, Sc.y, Sc.r, Sc.a0, Sc.a0 + Sc.da, Sc.da < 0); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    if (g.ops) runOps(ctx, g, col, lw, s.d, s);
    if (g.ends) g.ends.forEach(function (l) { if (s.le === 1) endArrow(ctx, l[0], l[1], l[2], l[3], lw, col); if (s.re === 1) endArrow(ctx, l[2], l[3], l[0], l[1], lw, col); });
    var fa = s.fo != null ? +s.fo : k === 'channel' ? 0.2 : 0.07, fcol = /^#[0-9a-f]{6}$/i.test(s.fc || '') ? s.fc : (s.c || DEF.c);
    g.polys.forEach(function (pl) { ctx.fillStyle = rgba(fcol, fa); ctx.beginPath(); pl.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); ctx.fill(); });
    g.lines.forEach(function (l) { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke(); });
    if (g.clv) g.clv.forEach(function (L) { var l = L.l; ctx.save(); ctx.strokeStyle = L.a != null ? rgba(L.c || s.c || DEF.c, L.a) : (L.c || col); ctx.lineWidth = L.w || lw; dash(ctx, L.d != null ? L.d : s.d); ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke(); ctx.restore(); });
    if (g.half) { ctx.save(); ctx.globalAlpha = 0.75; g.half.forEach(function (l) { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke(); }); ctx.restore(); }
    if (g.mid) { ctx.save(); ctx.setLineDash([4, 4]); ctx.globalAlpha = 0.7; g.mid.forEach(function (l) { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke(); }); ctx.restore(); }
    if (k === 'arrow' && g.lines.length) {
      var l = g.lines[0], ang = Math.atan2(l[3] - l[1], l[2] - l[0]), hx = l[2], hy = l[3], sz = 10 + lw * 2;
      ctx.setLineDash([]); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - sz * Math.cos(ang - 0.4), hy - sz * Math.sin(ang - 0.4)); ctx.lineTo(hx - sz * Math.cos(ang + 0.4), hy - sz * Math.sin(ang + 0.4)); ctx.closePath(); ctx.fill();
    }
    if (LX[k]) lineX(this, ctx, d, g, s, col, lw, selected || hovered);
    /* TradingView writes a parallel channel's text along its first line, top-left by default */
    else if ((k === 'channel' || k === 'flat' || k === 'disjoint') && s.x) lineX(this, ctx, d, g, { x: s.x, th: s.th || 'l', tv: s.tv, fs: s.fs, bo: s.bo, ti: s.ti, tc: s.tc, c: s.c, sts: [] }, col, lw, false);
    if (k === 'hline' || k === 'hray') {
      var y = g.px[0].y; if (y != null && s.x) { ctx.setLineDash([]); label(ctx, s.x, k === 'hray' ? g.px[0].x + 4 : 8, y - 12, rgba(col, 0.9), '#0b0b0c'); }
    }
    if (g.box) {
      var bx = g.box;
      if (k === 'circle') {
        ctx.beginPath(); ctx.ellipse(bx[0] + bx[2] / 2, bx[1] + bx[3] / 2, bx[2] / 2, bx[3] / 2, 0, 0, Math.PI * 2);
        if (s.f !== false) { ctx.fillStyle = rgba(s.fc || col, s.fo != null ? s.fo : 0.2); ctx.fill(); } ctx.stroke();
        /* TradingView's ellipse: its text in the middle */
        if (s.x) { ctx.save(); ctx.setLineDash([]); ctx.font = (s.ti ? 'italic ' : '') + (s.bo ? '700 ' : '400 ') + (s.fs || 14) + 'px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, Vazirmatn, sans-serif'; ctx.fillStyle = s.tc || col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s.x, bx[0] + bx[2] / 2, bx[1] + bx[3] / 2); ctx.restore(); }
      } else if (k === 'rect') {
        /* TradingView's rectangle: Extend left/right to the pane's edge, Border, Middle line, Background,
           and its text Top / Inside / Bottom with Left / Center / Right */
        var rx0 = s.l ? 0 : bx[0], rx1 = s.r ? W : bx[0] + bx[2], ry0 = bx[1], ry1 = bx[1] + bx[3], rym = (ry0 + ry1) / 2;
        if (s.f !== false) { ctx.fillStyle = rgba(fcol, fa); ctx.fillRect(rx0, ry0, rx1 - rx0, ry1 - ry0); }
        ctx.beginPath(); ctx.moveTo(rx0, ry0); ctx.lineTo(rx1, ry0); ctx.moveTo(rx0, ry1); ctx.lineTo(rx1, ry1);
        if (!s.l) { ctx.moveTo(rx0, ry0); ctx.lineTo(rx0, ry1); } if (!s.r) { ctx.moveTo(rx1, ry0); ctx.lineTo(rx1, ry1); } ctx.stroke();
        var rtv = s.tv || 'm', rth = s.th || 'c', rfs = s.fs || 14, rtw = 0, rtx = 0;
        if (s.x) {
          ctx.font = (s.ti ? 'italic ' : '') + (s.bo ? '700 ' : '400 ') + rfs + 'px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, Vazirmatn, sans-serif';
          rtw = ctx.measureText(s.x).width; rtx = rth === 'l' ? rx0 + 6 : rth === 'r' ? rx1 - 6 - rtw : (rx0 + rx1 - rtw) / 2;
        }
        if (s.ml) {
          ctx.save(); ctx.strokeStyle = s.mc || col; ctx.lineWidth = s.mw || 1; dash(ctx, s.md != null ? s.md : 1); ctx.beginPath();
          if (s.x && rtv === 'm') { ctx.moveTo(rx0, rym); ctx.lineTo(Math.max(rx0, rtx - 6), rym); ctx.moveTo(Math.min(rx1, rtx + rtw + 6), rym); ctx.lineTo(rx1, rym); }
          else { ctx.moveTo(rx0, rym); ctx.lineTo(rx1, rym); }
          ctx.stroke(); ctx.restore();
        }
        if (s.x) {
          ctx.save(); ctx.setLineDash([]); ctx.fillStyle = s.tc || col; ctx.textAlign = 'left';
          /* placed by the letters' own ink, a few pixels off the edge (owner 2026-12-18) */
          var rm = ctx.measureText(s.x), ra = rm.actualBoundingBoxAscent > 0 ? rm.actualBoundingBoxAscent : rfs * 0.72, rd = rm.actualBoundingBoxDescent >= 0 ? rm.actualBoundingBoxDescent : rfs * 0.2;
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(s.x, rtx, rtv === 't' ? ry0 - 3 - rd : rtv === 'b' ? ry1 + 3 + ra : rym + (ra - rd) / 2); ctx.restore();
        }
      } else {
        /* TradingView's three measurers (Price range, Date range, Date and price range): Line, Border (date and price),
           Background, Extend, the Stats it shows, the label's text colour and size and its background, and the Text tab */
        var mo = msOpt(k, s), p0 = d.pts[0], p1 = d.pts[1], up = p1.p >= p0.p, mc = col, bars = this.o.bars(), sec = this.o.sec();
        var nb = Math.round(t2l(bars, p1.t, sec) - t2l(bars, p0.t, sec)), dur = Math.abs(p1.t - p0.t), t0 = Math.min(p0.t, p1.t), t1 = Math.max(p0.t, p1.t), vol = 0;
        (bars || []).forEach(function (q) { if (q.t >= t0 && q.t <= t1) vol += q.v || 0; });
        var sym = this.o.sym ? this.o.sym() : '', dp = P.precFor ? P.precFor(sym, p0.p) : 2, ch = p1.p - p0.p, tk = Math.round(ch * Math.pow(10, dp));
        var xa = g.px[0].x, xb = g.px[1].x, ya = g.px[0].y, yb = g.px[1].y, xm = bx[0] + bx[2] / 2, ym = bx[1] + bx[3] / 2;
        var fx0 = bx[0], fx1 = bx[0] + bx[2], fy0 = bx[1], fy1 = bx[1] + bx[3];
        if (k === 'prange') { if (mo.el) fx0 = 0; if (mo.er) fx1 = W; }
        if (k === 'drange') { if (mo.et) fy0 = 0; if (mo.eb) fy1 = H; }
        if (mo.bg) { ctx.fillStyle = rgba(mo.bgc, mo.bga); ctx.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0); }
        ctx.strokeStyle = mc; ctx.lineWidth = lw; dash(ctx, s.d);
        function seg(x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
        /* a line through the middle, with an open arrowhead where the measure ends */
        function arw(x0, y0, x1, y1) {
          seg(x0, y0, x1, y1); var L0 = Math.hypot(x1 - x0, y1 - y0); if (L0 < 4) return; var an = Math.atan2(y1 - y0, x1 - x0), z = Math.min(9, L0 / 2);
          ctx.save(); ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(x1 - z * Math.cos(an - 0.6), y1 - z * Math.sin(an - 0.6)); ctx.lineTo(x1, y1); ctx.lineTo(x1 - z * Math.cos(an + 0.6), y1 - z * Math.sin(an + 0.6)); ctx.stroke(); ctx.restore();
        }
        if (k === 'prange') { seg(fx0, ya, fx1, ya); seg(fx0, yb, fx1, yb); arw(xm, ya, xm, yb); }
        else if (k === 'drange') { seg(xa, fy0, xa, fy1); seg(xb, fy0, xb, fy1); arw(xa, ym, xb, ym); }
        else {
          arw(xa, ym, xb, ym); arw(xm, ya, xm, yb);
          if (mo.bd) { ctx.save(); ctx.setLineDash([]); ctx.strokeStyle = mo.bdc; ctx.lineWidth = mo.bdw; ctx.strokeRect(bx[0] + 0.5, bx[1] + 0.5, bx[2], bx[3]); ctx.restore(); }
        }
        var rtl = document.documentElement.dir === 'rtl', sg = function (v) { return v < 0 ? '-' : ''; }, st = mo.st;
        function dd(s0) { s0 = Math.abs(s0); var D0 = Math.floor(s0 / 86400), H0 = Math.floor(s0 % 86400 / 3600), M0 = Math.floor(s0 % 3600 / 60); return D0 ? D0 + 'd' + (H0 ? ' ' + H0 + 'h' : '') : H0 ? H0 + 'h' + (M0 ? ' ' + M0 + 'm' : '') : M0 ? M0 + 'm' : Math.round(s0) + 's'; }
        var l1 = [], l2 = [], lines = [];
        if (st.pr) l1.push(sg(ch) + fmt(Math.abs(ch)).replace(/,/g, ''));
        if (st.pc) l1.push('(' + sg(ch) + Math.abs(pct(p0.p, p1.p)).toFixed(2) + '%)');
        if (st.pp) l1.push(sg(tk) + Math.abs(tk).toLocaleString('en-US'));
        if (st.br) l2.push(Math.abs(nb) + ' ' + T('bars'));
        if (st.dr) l2.push(dd(dur));
        if (l1.length) lines.push(iso(l1.join(' ')));
        if (l2.length) lines.push(iso(l2.join(rtl ? '، ' : ', ')));
        if (st.vo && vol && k !== 'prange') lines.push(T('vol') + ' ' + iso(P.big(vol)));
        var FF = '-apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, Vazirmatn, sans-serif';
        if (s.x) {   /* the Text tab's own text, in the middle of the measure */
          ctx.save(); ctx.setLineDash([]); ctx.font = (s.ti ? 'italic ' : '') + (s.bo ? '700 ' : '400 ') + (s.fs || 12) + 'px ' + FF; ctx.fillStyle = s.tc || mc; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(s.x, xm, ym); ctx.restore();
        }
        if (lines.length) {
          ctx.save(); ctx.setLineDash([]); ctx.font = '400 ' + mo.lfs + 'px ' + FF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          var lh = Math.round(mo.lfs * 1.42), bw = 0; lines.forEach(function (t) { bw = Math.max(bw, ctx.measureText(t).width); }); bw += 16;
          var cw0 = ctx.canvas.clientWidth || ctx.canvas.width, bh = lines.length * lh + 8, ly = up ? bx[1] - 8 - bh : bx[1] + bx[3] + 8, lx = Math.max(4, Math.min(xm - bw / 2, cw0 - 70 - bw));   /* stays clear of the price scale */
          var tx = lx + bw / 2;
          if (mo.lb) { ctx.fillStyle = mo.lbc; ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 4; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(lx, ly, bw, bh, 4); else ctx.rect(lx, ly, bw, bh); ctx.fill(); ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'; }
          ctx.fillStyle = mo.lt; lines.forEach(function (t, i) { ctx.fillText(t, tx, ly + 4 + lh * i + lh / 2 + 0.5); });
          ctx.restore();
        }
      }
    }
    if (g.levels) {
      /* TradingView's Fib: each band filled in the colour of its outer level, the level lines (Levels line width and
         style), the labels (Levels as values or percents, Prices) placed Left / Center / Right and Top / Middle / Bottom
         in the Font size, and the dashed trend line */
      var lv = g.levels; ctx.setLineDash([]);
      if (s.f !== false) { var fa2 = s.fo != null ? +s.fo : 0.15; for (var i = 0; i < lv.length - 1; i++) { var A = lv[i], B = lv[i + 1]; ctx.fillStyle = rgba(B.c, fa2); ctx.fillRect(A.x0, Math.min(A.y, B.y), A.x1 - A.x0, Math.abs(B.y - A.y)); } }
      ctx.lineWidth = s.lw || 1; dash(ctx, s.ld || 0);
      lv.forEach(function (L) { ctx.strokeStyle = L.c; ctx.beginPath(); ctx.moveTo(L.x0, L.y); ctx.lineTo(L.x1, L.y); ctx.stroke(); });
      ctx.setLineDash([]);
      var fbP = s.pr !== false, fbL = s.lvs !== false;
      if (fbP || fbL) {
        var fbh = s.lh || 'l', fbv = s.lvv || 'm', inL = fbh === 'l' && s.l, inR = fbh === 'r' && s.r;
        ctx.font = '400 ' + (s.fs || 12) + 'px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, Vazirmatn, sans-serif';
        ctx.textAlign = fbh === 'c' ? 'center' : fbh === 'l' ? (inL ? 'left' : 'right') : (inR ? 'right' : 'left'); ctx.textBaseline = fbv === 't' ? 'bottom' : fbv === 'b' ? 'top' : 'middle';
        lv.forEach(function (L) {
          var lt = (fbL ? (s.lm === 'p' ? +(L.r * 100).toFixed(1) + '%' : String(L.r)) : '') + (fbP ? (fbL ? ' (' + fmt(L.p) + ')' : fmt(L.p)) : '');
          var lx = fbh === 'c' ? (L.x0 + L.x1) / 2 : fbh === 'l' ? (inL ? L.x0 + 4 : L.x0 - 4) : (inR ? L.x1 - 4 : L.x1 + 4);
          ctx.fillStyle = L.c; ctx.fillText(iso(lt), lx, fbv === 't' ? L.y - 2 : fbv === 'b' ? L.y + 2 : L.y);
        });
      }
      if (s.tl !== false) {
        ctx.strokeStyle = col; ctx.lineWidth = lw; dash(ctx, s.fl || s.d ? s.d : 1);
        g.lines.forEach(function (l) { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke(); });
        ctx.setLineDash([]);
      }
    }
    if (g.fan) {
      ctx.setLineDash([]); ctx.lineWidth = 1;
      g.fan.forEach(function (f, i) {
        var c2 = FIBC[(i + 1) % FIBC.length]; ctx.strokeStyle = c2; ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.lineTo(f.x1, f.y1); ctx.stroke();
        ctx.fillStyle = c2; ctx.font = '600 10px Vazirmatn, Tahoma, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(f.n, f.q.x + 4, f.q.y);
      });
    }
    if (g.fc) {
      var F = g.fc, fo = fcOpt(s), FF = '-apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, Vazirmatn, sans-serif';
      var fbox = function (x, y, below, l1, p2, d2, bg, bd, fg) {
        ctx.font = '400 12px ' + FF; var w1 = ctx.measureText(l1).width; ctx.font = '600 10px ' + FF;
        var wp = ctx.measureText(p2).width, w2 = wp + (d2 ? 15 + ctx.measureText(d2).width : 0), w = Math.round(Math.max(w1, w2) + 12), h = 33, x0 = Math.round(x - 14) + 0.5, y0 = Math.round(below ? y + 9 : y - 9 - h) + 0.5;
        ctx.setLineDash([]); ctx.fillStyle = bg; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x0, y0, w, h, 4); else ctx.rect(x0, y0, w, h); ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = bd; ctx.stroke();
        ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = '400 12px ' + FF; ctx.fillText(iso(l1), x0 + 6, y0 + 10.5);
        ctx.font = '600 10px ' + FF; ctx.fillText(iso(p2), x0 + 6, y0 + 24);
        if (d2) {   /* the clock between the price and the date */
          var cx = x0 + 6 + wp + 7.5, cy = y0 + 24; ctx.strokeStyle = fg; ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(cx, cy, 3.6, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = bg; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx, cy - 2.4); ctx.lineTo(cx, cy); ctx.lineTo(cx + 1.8, cy + 1); ctx.stroke();
          ctx.fillStyle = fg; ctx.fillText(iso(d2), cx + 7.5, cy);
        }
        return [x0, y0, w, h];
      };
      F.bx = [];
      var fdn = d.pts[1].p < d.pts[0].p;   /* a forecast down puts the source box over the source and the target box under the target */
      F.bx.push(fbox(F.a.x, F.a.y, !fdn, F.src[0], F.src[1], '', rgba(fo.sb, fo.sba), fo.sbd, fo.st));
      var TB = fbox(F.b.x, F.b.y, fdn, F.tgt[0], F.tgt[1], F.tgt[2], fo.tb, fo.tbd, fo.tt); F.bx.push(TB);
      if (F.st != null) {
        var sh = 18, sy = fdn ? TB[1] + TB[3] + 2 : TB[1] - 2 - sh, sbg = F.st ? fo.okb : fo.ngb, sfg = F.st ? fo.okt : fo.ngt, word = F.st ? F.ok : F.ng;
        ctx.fillStyle = sbg; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(TB[0], sy, TB[2], sh, 4); else ctx.rect(TB[0], sy, TB[2], sh); ctx.fill();
        ctx.font = '700 11px ' + FF; var ww = ctx.measureText(word).width, tx0 = TB[0] + TB[2] / 2 - (ww + 13) / 2, my = sy + sh / 2;
        ctx.strokeStyle = sfg; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
        if (F.st) { ctx.moveTo(tx0, my); ctx.lineTo(tx0 + 3, my + 3); ctx.lineTo(tx0 + 8, my - 3.5); }
        else { ctx.moveTo(tx0 + 0.5, my - 3.5); ctx.lineTo(tx0 + 0.5, my + 3.5); ctx.lineTo(tx0 + 7.5, my + 3.5); ctx.lineTo(tx0 + 7.5, my - 3.5); }
        ctx.stroke(); ctx.fillStyle = sfg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(word, tx0 + 13, my + 0.5);
        F.bx.push([TB[0], sy, TB[2], sh]);
      }
    }
    if (g.pos) {
      var q = g.pos, x0 = Math.min(q.x0, q.x1), w = Math.abs(q.x1 - q.x0) || 60, en = d.pts[0].p, tg = d.pts[1].p, sl = d.pts[2].p, po = posOpt(s), sgn = k === 'long' ? 1 : -1;
      ctx.setLineDash([]);
      ctx.fillStyle = rgba(po.tc, po.ta); ctx.fillRect(x0, Math.min(q.ye, q.yt), w, Math.abs(q.yt - q.ye));
      ctx.fillStyle = rgba(po.sc, po.sa); ctx.fillRect(x0, Math.min(q.ye, q.ys), w, Math.abs(q.ys - q.ye));
      /* the trade itself, as TradingView: a darker area from the bar that reached the entry to the bar that closed it
         (or the last bar while it is open), between the entry and the price, and a dotted line to the price while open */
      var tr = null; try { tr = posTrade(this.o.bars(), d, sgn); } catch (e) { }
      if (tr) {
        var ts3 = this.o.chart.timeScale(), xa = ts3.logicalToCoordinate(tr.i0), xb = ts3.logicalToCoordinate(tr.i1), yx = this.o.series.priceToCoordinate(tr.px);
        if (xa != null && xb != null && yx != null) {
          xa = Math.max(x0, Math.min(x0 + w, xa)); xb = Math.max(x0, Math.min(x0 + w, xb));
          if (xb > xa) { ctx.fillStyle = tr.pnl >= 0 ? rgba(po.tc, po.ta) : rgba(po.sc, po.sa); ctx.fillRect(xa, Math.min(q.ye, yx), xb - xa, Math.abs(yx - q.ye)); }
          if (!tr.closed) { ctx.strokeStyle = po.lc; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(xa, q.ye); ctx.lineTo(xb, yx); ctx.stroke(); ctx.setLineDash([]); }
        }
      }
      ctx.strokeStyle = po.lc; ctx.lineWidth = po.lw; dash(ctx, po.ld); ctx.beginPath(); ctx.moveTo(x0, q.ye); ctx.lineTo(x0 + w, q.ye); ctx.stroke(); ctx.setLineDash([]);
      var TL2 = P.tradeLook ? P.tradeLook() : {};
      if (TL2.tExt) {                                     /* «Extended price lines»: entry, target and stop run across the whole chart */
        ctx.save(); ctx.setLineDash([2, 3]); ctx.lineWidth = 1; [[q.ye, po.lc], [q.yt, po.tc], [q.ys, po.sc]].forEach(function (z) { ctx.strokeStyle = z[1]; ctx.beginPath(); ctx.moveTo(0, z[0]); ctx.lineTo(W, z[0]); ctx.stroke(); }); ctx.restore();
      }
      {
        var tick = P.tickOf ? P.tickOf(this.o.sym()) : 0, qn = posQty(po, en, sl), lot = +po.lot || 1, ST = {}, cmp = po.cmp;
        po.sts.forEach(function (z) { ST[z] = 1; }); if (TL2.tPnl === 0) ST.pl = 0;
        var num = function (v) { return String(+(+v).toFixed(2)); };
        var side = function (px, tp) {
          var off = Math.abs(px - en), pre = tp ? 'tp' : 'sl', g1 = [], pr = [], am = +po.acc + (tp ? 1 : -1) * qn * lot * off;
          if (ST[pre + 'p']) g1.push(fmt(off)); if (ST[pre + 'c']) g1.push('(' + (en ? (off / en * 100).toFixed(3) : '0') + '%)'); if (ST[pre + 't'] && tick > 0) g1.push(Math.round(off / tick).toLocaleString('en-US'));   /* ticks with the thousands separator, as TradingView: 79,398 */
          if (g1.length) pr.push(g1.join(' '));
          if (ST[pre + 'a']) pr.push((cmp ? '' : T('lpAmt') + ': ') + num(am));
          if (ST[pre + 'l']) pr.push((cmp ? '' : T('lpPL') + ': ') + num((tp ? 1 : -1) * qn * lot * off));
          return pr.length ? (cmp ? pr.join(' ') : (tp ? T('lpTarget') : T('lpStop')) + ': ' + pr.join(', ')) : '';
        };
        var cx = x0 + w / 2, al = TL2.tAlign; if (al === 'left') cx = x0 + 2 + 0.01; if (al === 'right') cx = x0 + w - 2;
        var tt = side(tg, true), stt = side(sl, false), fs3 = +po.fs || 12, top = function (y1, y2) { return Math.min(y1, y2); }, bot = function (y1, y2) { return Math.max(y1, y2); };
        var lab = function (txt, yEdge, above, colr) { if (!txt) return; ctx.font = '400 ' + fs3 + 'px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, Vazirmatn, sans-serif'; posBox(ctx, [txt], al === 'left' ? x0 + (ctx.measureText(txt).width + 12) / 2 : al === 'right' ? x0 + w - (ctx.measureText(txt).width + 12) / 2 : cx, yEdge, above ? 'b' : 't', colr, po.tx, fs3); };
        lab(tt, q.yt < q.ye ? top(q.yt, q.ye) : bot(q.yt, q.ye), q.yt < q.ye, po.tc);
        lab(stt, q.ys > q.ye ? bot(q.ys, q.ye) : top(q.ys, q.ye), q.ys < q.ye, po.sc);
        var pnl = tr ? tr.pnl : 0, l1 = [], l2 = [], rr = Math.abs(en - sl) ? Math.abs(tg - en) / Math.abs(en - sl) : 0;
        if (ST.pl) l1.push((cmp ? '' : T(tr && tr.closed ? 'lpClosed' : 'lpOpen') + ': ') + fmt(pnl));
        if (ST.qty) l1.push((cmp ? '' : T('lpQty') + ': ') + posQtyTxt(qn, +po.qp));
        if (ST.rr) l2.push((cmp ? '' : T('lpRR') + ': ') + num(rr));
        var ml = []; if (l1.length) ml.push(l1.join(cmp ? ' ~ ' : ', ')); if (l2.length) ml.push(l2.join(''));
        if (ml.length) { ctx.font = '400 ' + fs3 + 'px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, Vazirmatn, sans-serif'; var mw = 0; ml.forEach(function (t) { mw = Math.max(mw, ctx.measureText(t).width); }); posBox(ctx, ml, al === 'left' ? x0 + (mw + 12) / 2 : al === 'right' ? x0 + w - (mw + 12) / 2 : cx, q.ye, 'c', pnl < 0 ? po.sc : po.tc, po.tx, fs3, 'rgba(255,255,255,.85)'); }
      }
      /* the trade planner's further targets (plan.js): kept as multiples of the risk, so they follow the entry and
         the stop when either is dragged. Drawn only on the side the trade profits on, and only when they are numbers. */
      var Rr = Math.abs(en - sl), dirp = sgn, sv = d.s || {}, se2 = this.o.series;
      [[sv.r2, 'TP2'], [sv.r3, 'TP3']].forEach(function (z) {
        var r = +z[0]; if (!(r > 0) || r > 100 || !(Rr > 0)) return; var pp = en + dirp * r * Rr, yy = se2.priceToCoordinate(pp); if (yy == null) return;
        ctx.strokeStyle = po.tc; ctx.lineWidth = 1; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 + w, yy); ctx.stroke(); ctx.setLineDash([]);
        posBox(ctx, [z[1] + ' ' + fmt(pp) + ' (' + r.toFixed(2) + 'R)'], x0 + w / 2, yy, dirp > 0 ? 'b' : 't', po.tc, po.tx, +po.fs || 12);
      });
    }
    if (k === 'text' && g.px[0].y != null) {
      /* TradingView's text: plain by default; Background, Border and Text wrap from its Text tab */
      var rt = rts('text', s), tb0 = rtxDraw(ctx, { s: s.x || T('textPh'), x: g.px[0].x, y: g.px[0].y, ax: 'l', ay: 'm', fs: rt.fs, b: rt.b, it: rt.it, fg: s.tc || col, bg: rt.bg, bd: rt.bd, wrap: s.wr ? 240 : 0 });
      g.tbox = [tb0[0] - 4, tb0[1] - 2, tb0[2] + 8, tb0[3] + 4];
    }
    if (g.path && g.path.length > 1) {
      ctx.setLineDash([]); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
      g.path.forEach(function (p, i) { if (p.y == null) return; if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }); ctx.stroke();
    }
    if (selected && k !== 'brush') {
      ctx.setLineDash([]);
      /* the handles. They used to be solid discs, which sat exactly on the candle, wick or price the hand was aiming
         for. Now the disc is see-through (90% by default, the visitor's own setting), its ring is thin, and the anchor
         itself is a small dot in the middle — so what is under a handle stays readable while it is selected, and the
         handle being dragged drops its fill altogether. P.handle = { mode, tr }: minimal · transparent · normal · contrast */
      var HS = P.handle || {}, hm = HS.mode || 'transparent', htr = HS.tr == null ? 0.9 : Math.max(0, Math.min(1, +HS.tr)), self2 = this;
      var hfa = hm === 'minimal' ? 0 : hm === 'normal' || hm === 'contrast' ? 1 : 1 - htr;
      var hra = hm === 'contrast' ? 1 : hm === 'normal' ? 1 : hm === 'minimal' ? 0.5 : Math.max(0.45, 1 - htr * 0.5), hr = hm === 'contrast' ? 6 : hm === 'minimal' ? 4 : 5;
      function knob(x, y, c, part) {
        var dragging = self2.drag && self2.drag.d === d && self2.drag.part === part;
        ctx.beginPath();
        /* TradingView draws the handles that move a whole line (a channel's middles) as small rounded squares */
        if (part === 'm1' || part === 'm2') { var hq = hr - 0.5; if (ctx.roundRect) ctx.roundRect(x - hq, y - hq, hq * 2, hq * 2, 2); else ctx.rect(x - hq, y - hq, hq * 2, hq * 2); }
        else ctx.arc(x, y, hr, 0, Math.PI * 2);
        if (hfa > 0 && !dragging) { ctx.globalAlpha = hfa; ctx.fillStyle = hm === 'contrast' ? '#ffffff' : '#0b0b0c'; ctx.fill(); }
        ctx.globalAlpha = dragging ? 1 : hra; ctx.strokeStyle = c; ctx.lineWidth = hm === 'contrast' ? 2.5 : hm === 'normal' ? 2 : 1; ctx.stroke();
        if (hm !== 'normal') { ctx.globalAlpha = 1; ctx.fillStyle = hm === 'contrast' ? '#0b0b0c' : c; ctx.beginPath(); ctx.arc(x, y, 1.4, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
      g.px.forEach(function (p, pi) { if (pi && g.pos) return; if (g.nopx && g.nopx[pi]) return; if (p.y == null && k !== 'vline') return; knob(p.x, p.y == null ? H / 2 : p.y, col, pi); });
      if (g.hx) g.hx.forEach(function (p) { knob(p.x, p.y, col, p.part); });
      if (g.pos) { var Q = g.pos, xr = Q.xr != null ? Q.xr : Math.max(Q.x0, Q.x1); var xl = Math.min(Q.x0, Q.x1); [[xr, Q.yt], [xr, Q.ys], [xr, Q.ye], [xl, Q.yt], [xl, Q.ys]].forEach(function (p) { knob(p[0], p[1], '#e5e7eb', -9); }); }   /* owner 2026-12-18: a handle on every corner, so the box grows or shrinks from either side */
    }
    d._g = g;
  };
  Drawer.prototype.selSpan = function () {
    if (this.o.pn || !this.sel || this.drag && !this.drag.moved && false) return null;
    var d = this.find(this.sel); if (!d || d.hd || !d.pts || !d.pts.length || d.k === 'brush' || d.k === 'hline' || d.k === 'hray' || d.k === 'atext') return null;
    var self = this, xs = [], ys = [], pr = [];
    var pts = d.pts; if (d.k === 'channel' && pts.length === 3) { var o = chanOff(pts); pts = [pts[0], pts[1], { t: pts[0].t, p: pts[0].p + o }, { t: pts[1].t, p: pts[1].p + o }]; }
    pts.forEach(function (p) { var q = self.toPx(p); if (q && q.x != null) xs.push({ x: q.x, t: p.t }); if (q && q.y != null && p.p != null) { ys.push(q.y); pr.push(p.p); } });
    if (!xs.length) return null;
    xs.sort(function (a, b) { return a.x - b.x; });
    return { d: d, x0: xs[0], x1: xs[xs.length - 1], y0: ys.length ? Math.min.apply(null, ys) : null, y1: ys.length ? Math.max.apply(null, ys) : null, col: (d.s && d.s.c) || DEF.c };
  };
  Drawer.prototype.timeViews = function () {
    var S = this.selSpan(); if (!S) return [];
    var self = this, tf = this.o.chart.options().localization.timeFormatter, out = [];
    [S.x0, S.x1].forEach(function (X, i) {
      if (i && X.t === S.x0.t) return;
      out.push({ coordinate: function () { var q = self.toPx({ t: X.t, p: null }); return q && q.x != null ? q.x : -100; }, text: function () { try { return tf ? tf(X.t) : String(X.t); } catch (e) { return ''; } },
        textColor: function () { return '#0b0b0c'; }, backColor: function () { return S.col; }, visible: function () { return true; }, tickVisible: function () { return true; } });
    });
    return out;
  };
  Drawer.prototype.bandView = function (ax) {
    var self = this;
    return { zOrder: function () { return 'normal'; }, renderer: function () {
      return { draw: function (target) { target.useMediaCoordinateSpace(function (sc) {
        var S = self.selSpan(); if (!S) return; var c = sc.context; c.fillStyle = rgba(S.col, 0.18);
        if (ax === 't') { if (S.x1.x > S.x0.x) c.fillRect(S.x0.x, 0, S.x1.x - S.x0.x, sc.mediaSize.height); }
        else if (S.y0 != null && S.y1 > S.y0) c.fillRect(0, S.y0, sc.mediaSize.width, S.y1 - S.y0);
      }); } };
    } };
  };
  Drawer.prototype.axisViews = function () {
    var self = this, out = [], L = this.list(), s = this.o.series, band = this.o.lastBand;
    /* owner 2026-12-19: the live price label stays on top; a drawing's label that would sit over it is left out */
    function under(y) { var b = band && band(); return !!b && y > b.y0 && y < b.y1; }
    L.forEach(function (d) {
      if (d.hd) return;
      /* every point of every drawing gets a label view, and only the ones meant to show are visible. The price scale sizes
         itself to the widest label text, visible or not, so selecting or deselecting a drawing no longer changes its width
         and the whole chart no longer shifts sideways when you click the candles. */
      var line = d.k === 'hline' || d.k === 'hray', pos = d.k === 'long' || d.k === 'short';
      var all = line ? [d.pts[0].p] : d.k === 'channel' && d.pts.length === 3 ? (function (o) { return [d.pts[0].p, d.pts[1].p, d.pts[0].p + o, d.pts[1].p + o]; })(chanOff(d.pts)) : d.pts.map(function (p) { return p.p; });
      var on = line || ((self.sel === d.id || (d.s && d.s.pl)) && !(pos && !posOpt(d.s).prl));
      /* owner 2026-12-18: the price scale was filling up with a label for every point of every line. This chart library
         draws an axis label even when it is told to hide it, so, as in TradingView, a drawing that is not selected puts
         no label on the scale at all (a horizontal line and a horizontal ray keep theirs, as TradingView does). */
      if (!on) return;
      all.forEach(function (p) {
        if (p == null) return; var col = (d.s && d.s.c) || DEF.c;
        if (d.k === 'long' || d.k === 'short') { var po2 = posOpt(d.s), ix = d.pts.map(function (z) { return z.p; }).indexOf(p); col = ix === 1 ? po2.tc : ix === 2 ? po2.sc : po2.lc; }
        /* written as the price scale writes its own prices (no thousands commas), so a label is never wider than the scale's
           own text and adding, selecting or finishing a drawing leaves the chart where it is, as in TradingView */
        out.push({ coordinate: function () { var y = s.priceToCoordinate(p); return y == null || under(y) ? -100 : y; }, text: function () { var pf = s.priceFormatter && s.priceFormatter(); return pf ? pf.format(p) : self.o.fmt(p); },
          textColor: function () { var m = /^#?([0-9a-f]{6})$/i.exec(col), v = m ? parseInt(m[1], 16) : 0xf7931a; return ((v >> 16) * 0.299 + ((v >> 8) & 255) * 0.587 + (v & 255) * 0.114) > 150 ? '#0b0b0c' : '#ffffff'; }, backColor: function () { return col; }, visible: function () { return on; }, tickVisible: function () { return on; } });
      });
    });
    return out;
  };

  /* ---------------------------------------------------------------- hit testing */
  Drawer.prototype.hit = function (x, y, own) {
    var L = this.list(), tol = this.o.touch() ? 12 : 6;
    /* owner 2026-12-18: with several lines of one colour close together, a click took the top-most line within reach,
       often not the one under the pointer. Now the handles of the selected drawing come first, then the drawing whose
       stroke is nearest the pointer wins; a click inside a filled area counts only when no stroke is closer. */
    for (var i = L.length - 1; i >= 0; i--) {
      var d = L[i], g = d._g; if (d.hd || !g) continue;
      if (this.sel === d.id) {
        /* a position's target and stop sit exactly where its second and third anchors are; taking those as plain anchors
           moved the whole position, so its target and its stop could never be dragged on their own. Only the entry is an anchor here. */
        if (g.hx) for (var jx = 0; jx < g.hx.length; jx++) { var hq = g.hx[jx]; if (Math.hypot(x - hq.x, y - hq.y) <= tol + 3) return { d: d, part: hq.part }; }
        for (var j = 0; j < g.px.length; j++) { if (j && g.pos) break; if (g.nopx && g.nopx[j]) continue; var p = g.px[j]; if (p && Math.hypot(x - p.x, y - (p.y == null ? y : p.y)) <= tol + 3) return { d: d, part: j }; }
        if (g.pos) { var Q = g.pos, xr = Q.xr != null ? Q.xr : Math.max(Q.x0, Q.x1); var xl = Math.min(Q.x0, Q.x1); if (Math.hypot(x - xl, y - Q.yt) <= tol + 3) return { d: d, part: 'tgl' }; if (Math.hypot(x - xl, y - Q.ys) <= tol + 3) return { d: d, part: 'sll' }; if (Math.hypot(x - xr, y - Q.yt) <= tol + 3) return { d: d, part: 'tg' }; if (Math.hypot(x - xr, y - Q.ys) <= tol + 3) return { d: d, part: 'sl' }; if (Math.hypot(x - xr, y - Q.ye) <= tol + 3) return { d: d, part: 'end' }; }
      }
    }
    var bestH = null, bestS = Infinity;
    for (var i2 = L.length - 1; i2 >= 0; i2--) {
      var d = L[i2], g = d._g; if (d.hd || !g) continue;
      var dm = Infinity, area = false, mn = function (v) { if (v < dm) dm = v; };
      g.lines.forEach(function (l) { mn(dseg(x, y, l[0], l[1], l[2], l[3])); });
      if (g.hitl) g.hitl.forEach(function (l) { mn(dseg(x, y, l[0], l[1], l[2], l[3])); });
      if (g.fan) g.fan.forEach(function (f) { mn(dseg(x, y, f.x0, f.y0, f.x1, f.y1)); });
      if (g.levels) g.levels.forEach(function (Lv) { if (x >= Lv.x0 - tol && x <= Lv.x1 + tol) mn(Math.abs(y - Lv.y)); });
      if (g.box) { var b = g.box; if (x >= b[0] - tol && x <= b[0] + b[2] + tol && y >= b[1] - tol && y <= b[1] + b[3] + tol) area = true; }
      if (g.tbox) { var tb = g.tbox; if (x >= tb[0] && x <= tb[0] + tb[2] && y >= tb[1] && y <= tb[1] + tb[3]) area = true; }
      if (g.fc && g.fc.bx) g.fc.bx.forEach(function (r) { if (x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]) area = true; });
      if (g.pos) { var q = g.pos, x0 = Math.min(q.x0, q.x1), x1 = Math.max(q.x0, q.x1), y0 = Math.min(q.yt, q.ys), y1 = Math.max(q.yt, q.ys); if (x >= x0 && x <= x1 && y >= y0 && y <= y1) area = true; }
      if (g.path) for (var m = 1; m < g.path.length; m++) { var a = g.path[m - 1], c = g.path[m]; if (a.y != null && c.y != null) mn(dseg(x, y, a.x, a.y, c.x, c.y)); }
      if (g.ops) { var os = opsScore(g, x, y, tol); mn(os.d); if (os.area) area = true; }
      if (g.polys.length && !g.nofillhit) g.polys.forEach(function (pl) { if (inPoly(x, y, pl)) area = true; });
      var sc = dm <= tol ? dm : area ? tol + 1 : Infinity;
      if (sc < bestS) { bestS = sc; bestH = d; }
    }
    if (bestH) return { d: bestH, part: 'body' };
    /* asked from the chart with a point below the price pane: the pane it falls in answers, in its own coordinates */
    if (!own) for (var q = 0; q < this.kids.length; q++) { var K = this.kids[q], pn = K.pane(), ly = y + this.pane().top - pn.top; if (ly >= 0 && ly <= pn.h) { var hk = K.hit(x, ly); if (hk) return hk; } }
    return null;
  };
  /* TradingView's channel handles: a corner of line #1-#2 moves that end and the other line follows it at the same
     offset; a corner of the other line moves that end of both lines; the middle of a line moves that line alone */
  function chanDrag(self, D, d, e, q, now) {
    var O = D.orig, off = chanOff(O), A = O[0], B = O[1], dp = now.p - D.from.p, part = D.part;
    if (part === 'm1') { d.pts = [{ t: A.t, p: A.p + dp }, { t: B.t, p: B.p + dp }, { t: A.t, p: A.p + off }]; return; }
    if (part === 'm2') { d.pts = [{ t: A.t, p: A.p }, { t: B.t, p: B.p }, { t: A.t, p: A.p + off + dp }]; return; }
    var np = self.toData(q.x, q.y); if (!np) return;
    if (part === 0) { var s0 = self.shift(e, q, B); if (s0) np = s0; d.pts = [np, { t: B.t, p: B.p }, { t: np.t, p: np.p + off }]; }
    else if (part === 1) { var s1 = self.shift(e, q, A); if (s1) np = s1; d.pts = [{ t: A.t, p: A.p }, np, { t: A.t, p: A.p + off }]; }
    else if (part === 'a2' || part === 2) d.pts = [{ t: np.t, p: np.p - off }, { t: B.t, p: B.p }, { t: np.t, p: np.p }];
    else if (part === 'b2') d.pts = [{ t: A.t, p: A.p }, { t: np.t, p: np.p - off }, { t: A.t, p: A.p + off }];
  }
  function inPoly(x, y, pl) { var c = false; for (var i = 0, j = pl.length - 1; i < pl.length; j = i++) { var a = pl[i], b = pl[j]; if (((a[1] > y) !== (b[1] > y)) && (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0])) c = !c; } return c; }

  /* ---------------------------------------------------------------- pointer handling */
  function stop(e) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }
  function logSc(dr) { try { return dr.o.series.priceScale().options().mode === 1; } catch (e) { return false; } }
  /* one-click lines (horizontal line or ray, vertical line, cross line) drawn at once where the pointer is, as TradingView's Alt+H does */
  Drawer.prototype.placeAt = function (k) {
    var R = this.root || this, q = R._lastQ; if (!q || !TOOLS[k] || TOOLS[k].n !== 1 || R.busy()) return false;
    var dr = null, ly = 0, pn = R.pane(); if (q.y - pn.top >= 0 && q.y - pn.top <= pn.h) { dr = R; ly = q.y - pn.top; }
    else R.kids.forEach(function (K) { var p2 = K.pane(); if (!dr && q.y - p2.top >= 0 && q.y - p2.top <= p2.h) { dr = K; ly = q.y - p2.top; } });
    if (!dr || q.x < 0 || q.x > pn.w) return false;
    var pt = dr.toData(q.x, ly); if (!pt) return false;
    dr.cur = { id: uid(), k: k, pts: [pt], s: dr.style(k) }; dr.finish(); return true;
  };
  Drawer.prototype.inPane = function (q) { var pn = this.pane(); return q.x >= 0 && q.y >= 0 && q.x <= pn.w && q.y <= pn.h; };
  /* one selection for the whole chart: every pane holds the same id and paints it only if the drawing is its own */
  Drawer.prototype.select = function (id) {
    var r = this.root || this; if (r.sel === id) return;
    r.sel = id; r.kids.forEach(function (k) { k.sel = id; k.req(); });
    r.o.selected && r.o.selected(id ? r.find(id) : null); r.req();
  };
  Drawer.prototype.find = function (id) { var L = this.o.list(this.o.sym()) || []; for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; };
  Drawer.prototype.lockChart = function (on) { if (!on && P.chartFree) return P.chartFree(this.o.chart); this.o.chart.applyOptions({ handleScroll: !on, handleScale: !on }); };
  Drawer.prototype.down = function (e, n) {
    if (this.o.blocked && this.o.blocked()) return;
    if (n !== 'pointerdown') { if (this._eat) stop(e); return; }
    if (e.button != null && e.button !== 0) return;
    var q = this.local(e); this._eat = false;
    /* every pane of a chart has its own drawer on the same element. A drawing under way takes the next click wherever it
       lands, as in TradingView (a trend line started in the price pane ends on a click over the volume pane), and no other
       pane starts a second line with that click */
    if (e.__ekd) return;
    var R = this.root || this;
    if (this.tool && !this.cur && R.busy()) return;
    if (!this.inPane(q) && !(this.tool && this.cur)) return;
    if (this.tool) {
      var pt = this.toData(q.x, q.y); if (!pt) return;
      var spt = this.cur && this.cur.pts.length >= 2 ? this.shift(e, q, this.cur.pts[this.cur.pts.length - 2]) : null; if (spt) pt = spt;
      this._eat = true; stop(e); this.lockChart(true); e.__ekd = 1;
      var k = this.tool, need = TOOLS[k].n;
      if (need === -1) { this.cur = { id: uid(), k: k, pts: [pt], s: this.style(k) }; this._brush = true; this.req(); return; }
      if (need === -2 && this.cur) {                                       /* click on the last point again (or a double click) ends it */
        var P2 = this.cur.pts, fixed = P2[P2.length - 2], fp = fixed && this.toPx(fixed);
        if (fp && fp.y != null && Math.hypot(fp.x - q.x, fp.y - q.y) <= 8) { P2.pop(); this._eat = false; this.lockChart(false); if (P2.length >= (k === 'poly' ? 3 : 2)) return this.finish(); this.cur = null; this.req(); return; }
        P2[P2.length - 1] = pt; if (P2.length >= 60) return this.finish(); P2.push({ t: pt.t, p: pt.p }); this.req(); return;
      }
      if (!this.cur) {
        this.cur = { id: uid(), k: k, pts: [pt], s: this.style(k) };
        if (k === 'long' || k === 'short') {
          /* like TradingView, the box is sized from what is on screen: about a fifth of the visible bars wide, target a tenth of the visible price range */
          var sgn = k === 'long' ? 1 : -1, vr = this.o.chart.timeScale().getVisibleLogicalRange(), nb = vr ? Math.round((vr.to - vr.from) / 5) : 24;
          var bsp = this.o.chart.timeScale().options().barSpacing || 6, room = Math.floor((this.pane().w - 24 - q.x) / bsp); if (room >= 3) nb = Math.min(nb, room);   /* the box ends before the price scale, so its edge can be dragged */
          var span = Math.max(3, Math.min(nb, 200)) * this.o.sec(), ph = this.o.el ? this.o.el.clientHeight - 28 : 0, se = this.o.series;
          var pT = ph ? se.coordinateToPrice(ph * 0.1) : null, pB = ph ? se.coordinateToPrice(ph * 0.9) : null, dr = (pT != null && pB != null) ? Math.abs(pT - pB) * 0.12 : pt.p * 0.02;
          if (!(dr > 0)) dr = pt.p * 0.02;
          this.cur.pts = [pt, { t: pt.t + span, p: pt.p + sgn * dr }, { t: pt.t + span, p: pt.p - sgn * dr }];   /* risk/reward 1, as TradingView */
          return this.finish();
        }
        if (need === 1) return this.finish();
        this.cur.pts.push({ t: pt.t, p: pt.p });
        this._downAt = q;
      } else {
        this.cur.pts[this.cur.pts.length - 1] = pt;
        if (this.cur.pts.length >= need) return this.finish();
        this.cur.pts.push({ t: pt.t, p: pt.p });
      }
      this.req(); return;
    }
    var h = this.hit(q.x, q.y, 1);
    if (!h) { if (this.sel) this.select(null); return; }
    if (this.eraser) { this._eat = true; stop(e); if (!h.d.lk && this.o.erase) this.o.erase(h.d.id); return; }
    this.select(h.d.id);
    if (h.d.lk) { this._eat = true; stop(e); return; }
    this._eat = true; stop(e); this.lockChart(true);
    var start = this.toData(q.x, q.y, false);
    this.drag = { d: h.d, part: h.part, from: start, orig: JSON.parse(JSON.stringify(h.d.pts)), q: q, moved: false, clone: h.part === 'body' && !!(e.ctrlKey || e.altKey || e.metaKey) };
    (this.root || this)._pt = typeof h.part === 'number' ? { id: h.d.id, i: h.part } : null;   /* the arrow keys then move this one point: the line gets longer or shorter */
    if (h.d.k === 'atext') { var s0 = h.d.s || {}; this.drag.s0 = { fx: s0.fx != null ? s0.fx : 0.1, fy: s0.fy != null ? s0.fy : 0.1 }; }
    this.o.el.style.cursor = 'grabbing';
  };
  /* owner 2026-12-18: while a button is held to draw or to drag, the chart never hears the mouse, so its crosshair stayed
     where the press began and was still there after the line was finished. The crosshair is now moved with the pointer,
     as in TradingView, and the chart takes it over again at the next ordinary mouse move. */
  Drawer.prototype.xhair = function (q, e) {
    if (!e || !e.buttons || e.pointerType === 'touch') return;
    try {
      var o = this.o, bars = o.bars(), lg = o.chart.timeScale().coordinateToLogical(q.x), pr = o.series.coordinateToPrice(q.y);
      if (lg == null || pr == null || !bars.length) return;
      var i = Math.max(0, Math.min(bars.length - 1, Math.round(lg)));
      o.chart.setCrosshairPosition(pr, bars[i].t, o.series.real ? o.series.real() : o.series);
    } catch (er) { }
  };
  Drawer.prototype.move = function (e, n) {
    if (n !== 'pointermove') { if (this._eat) stop(e); return; }
    var q = this.local(e);
    if (!this.root && e.pointerType !== 'touch') { var rr = this.o.el.getBoundingClientRect(); this._lastQ = { x: e.clientX - rr.left, y: e.clientY - rr.top }; }
    if ((this.cur && this.tool) || this.drag) this.xhair(q, e);
    if (this.cur && this.tool) {
      stop(e);
      if (this._brush) { var bp = this.toData(q.x, q.y, false); if (bp) { var lp = this.cur.pts[this.cur.pts.length - 1], lpx = this.toPx(lp); if (!lpx || Math.hypot(lpx.x - q.x, lpx.y - q.y) > 3) this.cur.pts.push(bp); } this.req(); return; }
      var pt = (this.cur.pts.length >= 2 && this.shift(e, q, this.cur.pts[this.cur.pts.length - 2])) || this.toData(q.x, q.y); if (pt) { this.cur.pts[this.cur.pts.length - 1] = pt; this.req(); }
      return;
    }
    if (this.drag) {
      stop(e);
      var D = this.drag, d = D.d, now = this.toData(q.x, q.y, false); if (!now || !D.from) return;
      if (Math.hypot(q.x - D.q.x, q.y - D.q.y) > 2) D.moved = true;
      if (D.clone && D.moved && !D.cloned) {                       /* Ctrl (or Alt) and drag, as in TradingView: a copy stays where the drawing was */
        D.cloned = true; var cp = JSON.parse(JSON.stringify(d, function (k, v) { return k.charAt(0) === '_' ? undefined : v; })); cp.id = uid(); cp.pts = JSON.parse(JSON.stringify(D.orig)); cp.lk = false;
        this.o.changed(this.o.sym(), 'add', null, cp);
      }
      if (D.s0) { var pnA = this.pane(); if (pnA.w && pnA.h) { d.s = Object.assign({}, d.s, { fx: +Math.max(0, Math.min(0.98, D.s0.fx + (q.x - D.q.x) / pnA.w)).toFixed(4), fy: +Math.max(0, Math.min(0.98, D.s0.fy + (q.y - D.q.y) / pnA.h)).toFixed(4) }); } this.req(); return; }
      var bars = this.o.bars(), sec = this.o.sec();
      if (D.part === 'body' || D.part === 'mid') {
        var dl = Math.round(t2l(bars, now.t, sec) - t2l(bars, D.from.t, sec)), dp = now.p - D.from.p, rt = logSc(this) && D.from.p > 0 && now.p > 0 ? now.p / D.from.p : 0;
        /* owner 2026-12-19: a moved line kept its price difference but on a log scale it looked longer or shorter; there it now moves
           by the same ratio, as in TradingView, so it keeps its exact look (on a normal scale its exact price difference) */
        d.pts = D.orig.map(function (p) { return { t: Math.round(l2t(bars, t2l(bars, p.t, sec) + dl, sec)), p: p.p == null ? null : rt ? p.p * rt : p.p + dp }; });
      } else if (d.k === 'channel' && d.pts.length === 3) { chanDrag(this, D, d, e, q, now); }
      else if (d.k === 'rect' && /^(xa|xb|e0|e1|f0|f1)$/.test(D.part)) {
        var rp = this.toData(q.x, q.y); if (!rp) return; var R0 = { t: D.orig[0].t, p: D.orig[0].p }, R1 = { t: D.orig[1].t, p: D.orig[1].p }, rq = D.part;
        if (rq === 'xa') { R1.t = rp.t; R0.p = rp.p; } else if (rq === 'xb') { R0.t = rp.t; R1.p = rp.p; } else if (rq === 'e0') R0.t = rp.t; else if (rq === 'e1') R1.t = rp.t; else if (rq === 'f0') R0.p = rp.p; else R1.p = rp.p;
        d.pts = [R0, R1];
      }
      else if (/^(tg|sl)l?$/.test(D.part)) {
        /* a corner of a position, as in TradingView: up and down move its target (or its stop), left and right move that
           side of the box, so the box grows or shrinks from either side */
        var ki = D.part.charAt(0) === 't' ? 1 : 2, te2 = Math.abs(q.x - D.q.x) > 3 ? this.toData(q.x, q.y) : null;
        d.pts = D.orig.map(function (z) { return { t: z.t, p: z.p }; }); d.pts[ki].p = now.p;
        if (te2) { if (D.part.length === 3) { if (te2.t < D.orig[1].t - sec) d.pts[0].t = te2.t; } else if (te2.t > D.orig[0].t) { d.pts[1].t = te2.t; d.pts[2].t = te2.t; } }
      }
      else if (D.part === 'end') { var te = this.toData(q.x, q.y); if (te && te.t > d.pts[0].t) { d.pts[1].t = te.t; d.pts[2].t = te.t; } }
      else {
        var np = (d.pts.length === 2 && (D.part === 0 || D.part === 1) && this.shift(e, q, d.pts[1 - D.part])) || this.toData(q.x, q.y); if (!np) return;
        /* a position's entry moves on its own: its target and its stop stay where they are (drag the box itself to move all three) */
        if (d.k === 'long' || d.k === 'short') d.pts[0] = { t: Math.min(np.t, D.orig[1].t - sec), p: np.p };
        else d.pts[D.part] = np;
      }
      this.req(); return;
    }
    if (e.buttons) return;
    if (!this.inPane(q)) { if (this.hover) { this.hover = null; this.req(); } return; }
    var h = this.tool ? null : this.hit(q.x, q.y, 1), id = h ? h.d.id : null;
    if (id !== this.hover) { this.hover = id; this.o.el.style.cursor = this.tool ? 'crosshair' : id ? (h.d.lk ? 'not-allowed' : 'pointer') : ''; this.req(); }
  };
  Drawer.prototype.up = function (e) {
    if (!this._eat) return;
    var q = this.local(e);
    if (this._brush && this.cur) { this._brush = false; this._eat = false; this.lockChart(false); if (this.cur.pts.length > 1) this.finish(); else { this.cur = null; this.req(); } return; }
    if (this.cur && this._downAt && this.cur.pts.length === 2 && TOOLS[this.cur.k].n > 0 && Math.hypot(q.x - this._downAt.x, q.y - this._downAt.y) > 6) {
      var pt = this.shift(e, q, this.cur.pts[0]) || this.toData(q.x, q.y); this._downAt = null;
      if (pt) { this.cur.pts[1] = pt; if (TOOLS[this.cur.k].n === 2) { this._eat = false; this.lockChart(false); return this.finish(); } this.cur.pts.push({ t: pt.t, p: pt.p }); }
    }
    this._downAt = null;
    if (this.drag) {
      var D = this.drag; this.drag = null; this.o.el.style.cursor = '';
      if (D.moved) { if (D.s0) D.d._s0 = D.s0; this.o.changed(this.o.sym(), 'move', D.orig, D.d); delete D.d._s0; }
    }
    this._eat = false; this.lockChart(false);
  };
  Drawer.prototype.dbl = function (e) {
    var q = this.local(e), h = this.hit(q.x, q.y, 1);
    if (!h) return; stop(e);
    if (ASKTEXT[h.d.k] && this.o.editText) this.o.editText(h.d); else if (this.o.settings) this.o.settings(h.d);
  };
  Drawer.prototype.style = function (k) {
    var st = (this.o.styleFor && this.o.styleFor(k)) || {};
    var s = { c: st.c || (k === 'measure' || k === 'prange' || k === 'drange' ? '#2962ff' : k === 'fib' || k === 'fibext' ? '#787b86' : DEF.c), w: st.w || DEF.w, d: st.d != null ? st.d : (k === 'fib' || k === 'fibext' ? 1 : 0) };
    /* the rest of a tool's saved default — fill, extensions, levels, text size, TradingView's options — comes along with it */
    ['f', 'fo', 'l', 'r', 'lv', 'dv', 'rows', 'fs', 'tc', 'ml', 'mc', 'mw', 'md', 'fl', 'tl', 'lw', 'ld', 'rv', 'pr', 'lvs', 'lm', 'lh', 'lvv', 'bo', 'ti', 'tv', 'th', 'pfl', 'pex', 'ps', 'gp', 'gt', 'gll', 'glr', 'glt', 'glb', 'f2', 'fo2', 'gan', 'gac', 'gql', 'gqf', 'gqa', 'rr', 'pbr', 'gfl', 'gfb', 'po', 'fcs', 'fx2', 'fxa', 'bpa', 'et', 'eb', 'bd', 'bdc', 'bdw', 'lt', 'lfs', 'lb', 'lbc', 'fc', 'sts', 'gfo', 'avw', 'vpo', 'le', 're', 'pv', 'pvc', 'pvf', 'pvb', 'pvi'].forEach(function (x) { if (st[x] !== undefined) s[x] = st[x]; });
    if (k === 'text') s.x = '';
    if (k === 'emoji') { s.x = (this.o.emoji && this.o.emoji()) || '\u2B50'; s.fs = 26; }
    if (k === 'barpat') s.c = st.c || '#2962ff'; if (k === 'table') s.tb = [['', '', ''], ['', '', ''], ['', '', '']];
    if (k === 'arrowup') s.c = st.c || '#34d399'; if (k === 'arrowdn') s.c = st.c || '#ff5a4d';
    return s;
  };
  Drawer.prototype.finish = function () {
    var d = this.cur; this.cur = null;
    if (!d) return;
    if (d.k === 'channel' && d.pts.length === 3) { var cof = chanOff(d.pts); d.pts[2] = { t: d.pts[0].t, p: d.pts[0].p + cof }; }
    if (TOOLS[d.k].tmp) { if (this.o.zoom) this.o.zoom(d); this.setTool(null); this.o.toolDone && this.o.toolDone(); return; }
    if ((d.k === 'curve' || d.k === 'dcurve') && d.pts.length === 2) {
      /* like TradingView: two clicks, then the bend handle sits off the middle of the line, ready to drag */
      var A = this.toPx(d.pts[0]), B = this.toPx(d.pts[1]);
      if (A && B && A.y != null && B.y != null) {
        var dx = B.x - A.x, dy = B.y - A.y, Ln = Math.hypot(dx, dy) || 1, off = Ln * 0.3, cx = (A.x + B.x) / 2 - dy / Ln * off, cy = (A.y + B.y) / 2 + dx / Ln * off;
        var C = this.toData(cx, cy); if (C) d.pts.push({ t: C.t, p: C.p });
      }
    }
    if (d.k === 'barpat' && d.pts.length === 2) {
      /* the bars between the two clicks are copied now, so the pattern keeps its shape wherever it is moved */
      var bb = this.o.bars(), u0 = Math.min(d.pts[0].t, d.pts[1].t), u1 = Math.max(d.pts[0].t, d.pts[1].t), cp = [];
      bb.forEach(function (q) { if (q.t >= u0 && q.t <= u1 && cp.length < 400) cp.push([q.o, q.h, q.l, q.c].map(function (v) { return +(+v).toPrecision(10); })); });
      if (cp.length < 2) { this.req(); return; }
      var p0c = d.pts[0].t <= d.pts[1].t ? d.pts[0].p : d.pts[1].p; if (!isFinite(p0c)) p0c = cp[0][1];
      d.pts = [{ t: u0, p: p0c }, { t: u1, p: p0c + cp[cp.length - 1][1] - cp[0][1] }]; d.s = Object.assign({}, d.s, { bp: cp, bpa: 'h' });   /* as in TradingView, the copy's first high sits at the first click, so a click above the bars draws the copy above them */
    }
    if (d.k === 'atext') { var pn0 = this.pane(), q0 = this.toPx(d.pts[0]); if (q0 && q0.y != null && pn0.w && pn0.h) d.s = Object.assign({}, d.s, { fx: +(q0.x / pn0.w).toFixed(4), fy: +(q0.y / pn0.h).toFixed(4) }); }
    if (this.o.pn) d.pn = this.o.pn;
    this.o.changed(this.o.sym(), 'add', null, d);
    /* owner 2026-12-18: the brush and the highlighter stay in hand stroke after stroke until another tool is picked, as in TradingView */
    var stay = this.keep || TOOLS[d.k].n === -1;
    if (!stay) this.setTool(null); else this.req();
    if (TOOLS[d.k].n !== -1) this.select(d.id);
    if (ASKTEXT[d.k]) this.o.editText && this.o.editText(d);
    if (!stay) this.o.toolDone && this.o.toolDone();
  };
  /* the arrow keys move the selected drawing, as in TradingView: a bar left or right, a few pixels up or down (with Shift, ten bars or
     thirty pixels). The whole drawing moves, so it keeps its size (owner 2026-12-19). */
  Drawer.prototype.nudge = function (key, big) {
    var r = this.root || this, d = r.sel && r.find(r.sel); if (!d || d.lk || !d.pts || !d.pts.length || d.k === 'atext') return false;
    var H = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0, V = key === 'ArrowUp' ? -1 : key === 'ArrowDown' ? 1 : 0; if (!H && !V) return false;
    var dr = r; if (d.pn) r.kids.forEach(function (k) { if (k.o.pn === d.pn) dr = k; });
    /* owner 2026-12-19: the whole drawing always moves, so a line never gets longer or shorter by being moved */
    var bars = dr.o.bars(), sec = dr.o.sec(), se = dr.o.series, pi = -1, lg = logSc(dr), rt = 0;
    var ref = d.pts[0], dp = 0;
    if (V) { var ok = false; for (var i = 0; i < d.pts.length && !ok; i++) if (d.pts[i].p != null) { ref = pi >= 0 ? ref : d.pts[i]; ok = true; } if (!ok || ref.p == null) return false;
      var y0 = se.priceToCoordinate(ref.p), p1 = y0 == null ? null : se.coordinateToPrice(y0 + V * (big ? 30 : 3)); if (p1 == null || !isFinite(p1)) return false; dp = p1 - ref.p; if (lg && ref.p > 0 && p1 > 0) rt = p1 / ref.p; }
    var dl = H * (big ? 10 : 1), orig = JSON.parse(JSON.stringify(d.pts));
    function mv(p) { return { t: dl ? Math.round(l2t(bars, t2l(bars, p.t, sec) + dl, sec)) : p.t, p: p.p == null ? null : rt ? p.p * rt : p.p + dp }; }
    if (pi >= 0) { d.pts = d.pts.slice(); d.pts[pi] = mv(d.pts[pi]); if ((d.k === 'long' || d.k === 'short') && pi === 0 && d.pts[0].t >= orig[1].t) d.pts[0].t = orig[1].t - sec; }
    else d.pts = d.pts.map(mv);
    r.o.changed(r.o.sym(), 'move', orig, d); r.req(); r.kids.forEach(function (k) { k.req(); });
    return true;
  };
  Drawer.prototype.cancel = function () { this.cur = null; this._brush = false; this.req(); this.kids.forEach(function (k) { k.cancel(); }); };


  /* ================================================================ Kurdistani Bitcoin Spiral (Coin_Kurd, open source)
     The script's own curated keyframes and polar mapping: one turn = four years (a halving cycle), radius = log10(price). */
  var SP = {
    T: [2009.00,2009.83,2010.00,2010.40,2010.70,2010.92,2011.10,2011.40,2011.50,2011.75,2011.92,2012.30,2012.60,2012.91,2013.00,2013.25,2013.33,2013.50,2013.83,2013.93,
      2014.10,2014.30,2014.60,2014.92,2015.04,2015.30,2015.60,2015.92,2016.30,2016.52,2016.75,2016.92,2017.20,2017.40,2017.60,2017.75,2017.85,2017.92,2017.96,2018.05,
      2018.20,2018.40,2018.60,2018.83,2018.95,2019.10,2019.30,2019.50,2019.55,2019.75,2019.92,2020.10,2020.20,2020.35,2020.60,2020.75,2020.85,2020.95,2021.00,2021.15,
      2021.28,2021.40,2021.50,2021.55,2021.75,2021.85,2021.87,2022.00,2022.15,2022.30,2022.45,2022.55,2022.70,2022.83,2022.87,2023.00,2023.20,2023.40,2023.60,2023.80,
      2023.95,2024.03,2024.20,2024.22,2024.30,2024.50,2024.60,2024.75,2024.85,2024.95,2024.97,2025.05,2025.15,2025.30,2025.40,2025.50,2025.60,2025.76,2025.85,2025.92,
      2026.00,2026.10,2026.20,2026.30,2026.40,2026.52],
    P: [0.0008,0.0008,0.003,0.0025,0.05,0.30,1.0,30.0,17.0,5.0,2.0,5.0,8.0,12.0,13.0,230.0,70.0,110.0,900.0,1150.0,800.0,450.0,600.0,320.0,170.0,240.0,230.0,430.0,420.0,650.0,
      600.0,750.0,1000.0,1800.0,2800.0,4300.0,7000.0,17000.0,19700.0,13500.0,8000.0,8300.0,6500.0,6300.0,3200.0,3600.0,5000.0,10500.0,13000.0,8000.0,
      7200.0,8600.0,3800.0,9000.0,9200.0,10800.0,13800.0,19000.0,29000.0,48000.0,64000.0,57000.0,35000.0,29000.0,47000.0,61000.0,69000.0,46000.0,42000.0,39000.0,
      30000.0,17600.0,20000.0,19000.0,15600.0,16500.0,23000.0,28000.0,26000.0,34000.0,42000.0,46000.0,52000.0,73000.0,64000.0,61000.0,58000.0,63000.0,68000.0,100000.0,
      108000.0,95000.0,97000.0,84000.0,94000.0,122000.0,115000.0,126210.0,100000.0,87000.0,92000.0,80000.0,76000.0,68000.0,64000.0,63000.0],
    ath: [[2013.93, 1150, 2013.83], [2017.96, 19700, 2017.85], [2021.87, 69000, 2021.78], [2024.97, 108000, 2024.90], [2025.76, 126210, 2025.66]],
    bot: [[2011.92, 2], [2015.04, 170], [2018.95, 3200], [2022.87, 15600]], halv: [[2012.91, 12], [2016.52, 650], [2020.35, 9000], [2024.30, 64000]],
    dec: ['$1', '$10', '$100', '$1000', '$10k', '$100k', '$1M'], axis: ["2009, '13, '17, '21, '25", "2010, '14, '18, '22, '26", "2011, '15, '19, '23, '27", "2012, '16, '20, '24, '28"]
  };
  function spPrice(t) {
    var T = SP.T, Pp = SP.P, n = T.length; if (t <= T[0]) return Pp[0]; if (t >= T[n - 1]) return Pp[n - 1];
    var lo = 0, hi = n - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
    var f = (t - T[lo]) / (T[hi] - T[lo]), l0 = Math.log10(Pp[lo]), l1 = Math.log10(Pp[hi]); return Math.pow(10, l0 + (l1 - l0) * f);
  }
  function spAng(t) { var c = ((t - 2009) % 4 + 4) % 4; return c / 4 * 2 * Math.PI; }
  function spR(l) { return 18 + (l + 3.1) / (6.15 + 3.1) * (400 - 18); }
  function spRad(p) { return spR(Math.max(-3.1, Math.min(6.15, Math.log10(p)))); }
  /* now(): { year: fractional year, price } of the latest daily BTC close, or null (then the curated backbone ends the line) */
  P.paintSpiral = function (ctx, W, H, now, T) {
    var RO = spR(7), k = Math.min(W, H) / 2 / (RO * 1.3), cx = W / 2, cy = H / 2, i, a;
    function xy(t, p, extra) { var an = spAng(t), r = (spRad(p) + (extra || 0)) * k; return [cx + r * Math.sin(an), cy - r * Math.cos(an)]; }
    function pol(r, an) { return [cx + r * k * Math.sin(an), cy - r * k * Math.cos(an)]; }
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); ctx.fillStyle = '#07111B'; ctx.fillRect(0, 0, W, H);
    var last = SP.T[SP.T.length - 1], nowY = now ? Math.max(now.year, last) : last, nowP = now ? now.price : SP.P[SP.P.length - 1], y0 = Math.floor(nowY);
    /* the current year's wedge, fainter toward the centre */
    var gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, RO * k); gr.addColorStop(0, 'rgba(247,147,26,.02)'); gr.addColorStop(1, 'rgba(247,147,26,.2)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(cx, cy); for (i = 0; i <= 24; i++) { a = pol(RO, spAng(y0 + i / 24 * 0.9999)); ctx.lineTo(a[0], a[1]); } ctx.closePath(); ctx.fill();
    ctx.font = '600 12px Vazirmatn, Tahoma, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#F7931A';
    a = pol(RO * 1.07, spAng(y0 + 0.5)); ctx.fillText(String(y0), a[0], a[1]);
    /* rings ($1 … $1M), spokes and the four year axes */
    ctx.setLineDash([]);
    for (i = 0; i < 7; i++) { ctx.strokeStyle = 'rgba(148,163,184,' + (i % 2 ? 0.14 : 0.26) + ')'; ctx.lineWidth = i % 2 ? 1 : 1.5; ctx.beginPath(); ctx.arc(cx, cy, spR(i) * k, 0, Math.PI * 2); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(148,163,184,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, RO * k, 0, Math.PI * 2); ctx.stroke();
    for (i = 0; i < 8; i++) { a = pol(RO, i * Math.PI / 4); ctx.strokeStyle = 'rgba(148,163,184,' + (i % 2 ? 0.14 : 0.4) + ')'; ctx.lineWidth = i % 2 ? 1 : 1.5; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(a[0], a[1]); ctx.stroke(); }
    ctx.fillStyle = '#c9d1d9'; ctx.font = '600 ' + Math.max(10, Math.min(13, W / 60)) + 'px Vazirmatn, Tahoma, sans-serif';
    [0, 1, 2, 3].forEach(function (q) { var b = pol(RO * 1.16, q * Math.PI / 2); ctx.textAlign = q === 1 ? 'left' : q === 3 ? 'right' : 'center'; var bx = q === 1 ? cx + RO * k + 8 : q === 3 ? cx - RO * k - 8 : b[0]; ctx.fillText('⁦' + SP.axis[q] + '⁩', bx, b[1]); });
    ctx.font = '500 10px Vazirmatn, Tahoma, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(201,209,217,.75)';
    for (i = 0; i < 7; i++) ctx.fillText(SP.dec[i], cx + 4, cy + spR(i) * k - 7);
    /* the spiral itself: glow, line, highlight */
    var pts = [], st = 1 / 150; for (var t = 2009; t <= last + 1e-9; t += st) pts.push(xy(t, spPrice(t)));
    function path() { ctx.beginPath(); pts.forEach(function (q, j) { if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.stroke(); }
    ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(245,168,60,.3)'; ctx.lineWidth = 5; path(); ctx.strokeStyle = '#F5A83C'; ctx.lineWidth = 2; path(); ctx.strokeStyle = 'rgba(255,233,168,.45)'; ctx.lineWidth = 1; path();
    /* halvings, bottoms, all-time highs with their run-up */
    SP.halv.forEach(function (h) { var q = xy(h[0], h[1]); ctx.fillStyle = 'rgba(121,197,143,.4)'; ctx.fillRect(q[0] - 6, q[1] - 6, 12, 12); ctx.fillStyle = '#79C58F'; ctx.beginPath(); ctx.arc(q[0], q[1], 2.5, 0, Math.PI * 2); ctx.fill(); });
    SP.bot.forEach(function (b) { var q = xy(b[0], b[1]); ctx.fillStyle = '#DC143C'; ctx.beginPath(); ctx.moveTo(q[0], q[1] - 6); ctx.lineTo(q[0] + 5, q[1]); ctx.lineTo(q[0], q[1] + 6); ctx.lineTo(q[0] - 5, q[1]); ctx.closePath(); ctx.fill(); });
    SP.ath.forEach(function (A) { for (var j = 0; j <= 24; j++) { var f = j / 24, tt = A[2] + (A[0] - A[2]) * f, q = xy(tt, spPrice(tt), j === 24 ? 0 : f * 8); ctx.fillStyle = j === 24 ? '#2E5BFF' : 'rgba(46,91,255,.3)'; ctx.beginPath(); ctx.arc(q[0], q[1], j === 24 ? 5 : f < 0.66 ? 1.6 : 2.4, 0, Math.PI * 2); ctx.fill(); } });
    /* now: the dotted live extension and the marker */
    var nq = xy(nowY, nowP), lq = xy(last, SP.P[SP.P.length - 1]);
    if (now && nowY > last) { ctx.strokeStyle = 'rgba(247,147,26,.6)'; ctx.lineWidth = 1.2; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(lq[0], lq[1]); ctx.lineTo(nq[0], nq[1]); ctx.stroke(); ctx.setLineDash([]); }
    ctx.fillStyle = 'rgba(247,147,26,.35)'; ctx.beginPath(); ctx.arc(nq[0], nq[1], 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#F7931A'; ctx.beginPath(); ctx.moveTo(nq[0], nq[1] - 5); ctx.lineTo(nq[0] + 5, nq[1] + 4); ctx.lineTo(nq[0] - 5, nq[1] + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(201,209,217,.8)'; ctx.font = '600 10px Vazirmatn, Tahoma, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('₿ 2009', cx, cy);
    /* legend */
    var L = [['#F5A83C', '━', 'Bitcoin'], ['#2E5BFF', '●', "ATH's"], ['#DC143C', '◆', 'Bottoms'], ['#79C58F', '◉', 'Halvings'], ['#F7931A', '▲', 'Now' + (now ? ' ~$' + Math.round(nowP).toLocaleString('en-US') : '')]];
    ctx.textAlign = 'left'; ctx.font = '600 11px Vazirmatn, Tahoma, sans-serif'; ctx.fillStyle = '#e5e7eb'; ctx.fillText('Kurdistani Bitcoin Spiral', 10, 14);
    L.forEach(function (r, j) { ctx.fillStyle = r[0]; ctx.fillText(r[1], 10, 32 + j * 15); ctx.fillStyle = 'rgba(201,209,217,.85)'; ctx.fillText(r[2], 28, 32 + j * 15); });
    ctx.restore();
  };
  /* Macro Regime: the regime's colour behind the candles and a red band while the 2y–10y curve is inverted */
  var MRC = ['255,23,68', '255,109,0', '0,200,83', '105,240,174', '244,180,0'];
  Drawer.prototype.paintMacro = function (ctx, W, H) {
    var M = this.o.macro ? this.o.macro() : null; if (!M || !M.map) return;
    var bars = this.o.bars(), ts = this.o.chart.timeScale(), r = ts.getVisibleLogicalRange(); if (!r || !bars.length) return;
    var i0 = Math.max(0, Math.floor(r.from)), i1 = Math.min(bars.length - 1, Math.ceil(r.to)), half = (ts.logicalToCoordinate(1) - ts.logicalToCoordinate(0)) / 2 || 3, run = null;
    function flush() { if (!run) return; ctx.fillStyle = 'rgba(' + MRC[run.g] + ',.07)'; ctx.fillRect(run.x0, 0, run.x1 - run.x0, H); if (run.inv) { ctx.fillStyle = 'rgba(255,23,68,.08)'; ctx.fillRect(run.x0, 0, run.x1 - run.x0, H); } run = null; }
    for (var i = i0; i <= i1; i++) {
      var rw = M.map[Math.floor(bars[i].t / 86400)], x = ts.logicalToCoordinate(i); if (!rw || x == null) { flush(); continue; }
      if (run && (run.g !== rw[0] || run.inv !== rw[2])) flush();
      if (!run) run = { g: rw[0], inv: rw[2], x0: x - half, x1: x + half }; else run.x1 = x + half;
    }
    flush();
  };

  P.Drawer = Drawer; P.RTD = RTD; P.TOOLS = TOOLS; P.TEXTY = TEXTY; P.LV = LV; P.FIB = FIB; P.FIBX = FIBX; P.FIBTV = FIBTV; P.fibLv = fibLv; P.t2l = t2l; P.l2t = l2t;
  P.dur = function (s) { s = Math.abs(s); var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? d + 'd ' + h + 'h' : h ? h + 'h ' + m + 'm' : m ? m + 'm' : Math.round(s) + 's'; };
  P.uid = uid;
})();
