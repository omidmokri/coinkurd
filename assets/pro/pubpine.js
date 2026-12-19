/* entekhab.net/market — published Pine scripts that run in the visitor's own browser.
   Author: Omid Dabbaghchi Mokri
   Owner 2026-12-19: scripts Omid hands over (pub_*.js) are added to the indicators list, each a faithful JavaScript port of
   its Pine code: the same inputs and defaults, the same maths bar by bar, the same lines, labels, shapes, candle colours and
   dashboard. A port runs on the chart's own candles and hands pine.js the same picture ("scene") the server makes for
   «our» indicators, so it is drawn, listed in the status line and set up (Inputs and Style) exactly as TradingView does.
   This file holds what every port shares: Pine's built-in maths (ta.*), colours, the inputs and the scene. */
(function () {
  'use strict';
  var P = window.PRO, I = P && P.ind; if (!I) return;
  var REG = {}, NA = NaN;
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function arr(n) { var o = new Array(n); for (var i = 0; i < n; i++) o[i] = NA; return o; }

  /* ---- Pine's own maths, with its na rules (a window that holds na gives na) */
  var ta = {
    sma: function (x, n) {
      var o = arr(x.length), s = 0, bad = 0;
      for (var i = 0; i < x.length; i++) {
        if (num(x[i])) s += x[i]; else bad++;
        if (i >= n) { if (num(x[i - n])) s -= x[i - n]; else bad--; }
        if (i >= n - 1 && !bad) o[i] = s / n;
      }
      return o;
    },
    /* pine_ema / pine_rma: seeded with the SMA of the first `n` values, then the running average; na in, na out */
    ema: function (x, n, alpha) {
      var o = arr(x.length), a = alpha != null ? alpha : 2 / (n + 1), sm = ta.sma(x, n), prev = NA;
      for (var i = 0; i < x.length; i++) {
        if (!num(prev)) { prev = sm[i]; o[i] = prev; continue; }
        var v = num(x[i]) ? a * x[i] + (1 - a) * prev : NA; o[i] = v; prev = v;
      }
      return o;
    },
    rma: function (x, n) { return ta.ema(x, n, 1 / n); },
    rsi: function (x, n) {
      var N = x.length, up = arr(N), dn = arr(N);
      for (var i = 1; i < N; i++) { var ch = x[i] - x[i - 1]; if (num(ch)) { up[i] = Math.max(ch, 0); dn[i] = -Math.min(ch, 0); } }
      var u = ta.rma(up, n), d = ta.rma(dn, n), o = arr(N);
      for (i = 0; i < N; i++) if (num(u[i]) && num(d[i])) o[i] = d[i] === 0 ? 100 : u[i] === 0 ? 0 : 100 - 100 / (1 + u[i] / d[i]);
      return o;
    },
    tr: function (B) { var o = arr(B.length); for (var i = 0; i < B.length; i++) { var b = B[i], p = B[i - 1]; o[i] = !p ? b.h - b.l : Math.max(b.h - b.l, Math.abs(b.h - p.c), Math.abs(b.l - p.c)); } return o; },
    atr: function (B, n) { return ta.rma(ta.tr(B), n); },
    /* ta.pivothigh / ta.pivotlow(src, left, right): the value at the bar it is confirmed on (right bars later), else na.
       As on TradingView: beyond every bar on its left, and at least as extreme as every bar on its right */
    pivot: function (x, L, R, hi) {
      var o = arr(x.length);
      for (var i = L + R; i < x.length; i++) {
        var j = i - R, v = x[j], ok = num(v); if (!ok) continue;
        for (var k = 1; k <= L && ok; k++) ok = num(x[j - k]) && (hi ? v > x[j - k] : v < x[j - k]);
        for (k = 1; k <= R && ok; k++) ok = num(x[j + k]) && (hi ? v >= x[j + k] : v <= x[j + k]);
        if (ok) o[i] = v;
      }
      return o;
    }
  };
  /* a source input as a series of the chart's candles */
  function src(B, s) {
    return B.map(function (b) {
      switch (s) { case 'open': return b.o; case 'high': return b.h; case 'low': return b.l; case 'hl2': return (b.h + b.l) / 2; case 'hlc3': return (b.h + b.l + b.c) / 3;
        case 'ohlc4': return (b.o + b.h + b.l + b.c) / 4; case 'hlcc4': return (b.h + b.l + 2 * b.c) / 4; case 'volume': return b.v; default: return b.c; }
    });
  }
  /* ---- colours as pine.js wants them: #rrggbbaa; color.new(c, transp) sets the transparency (0 opaque, 100 clear) */
  function h2(n) { n = Math.max(0, Math.min(255, Math.round(n))); return (n < 16 ? '0' : '') + n.toString(16); }
  var col = {
    rgb: function (r, g, b, t) { return '#' + h2(r) + h2(g) + h2(b) + h2(255 * (1 - (t || 0) / 100)); },
    new: function (c, t) { return c ? c.slice(0, 7) + h2(255 * (1 - (t || 0) / 100)) : null; },
    white: '#ffffffff', black: '#000000ff', gray: '#787b86ff', red: '#ff5252ff', lime: '#00e676ff', yellow: '#ffeb3bff', green: '#4caf50ff', blue: '#2196f3ff'
  };
  /* a per-bar colour column as pine.js reads it: a palette and, for every bar, its place in it (null: no colour) */
  function cc(list) { var pal = [], at = {}, idx = list.map(function (c) { if (!c) return null; if (at[c] == null) { at[c] = pal.length; pal.push(c); } return at[c]; }); return [pal, idx]; }
  /* times packed as pine.js unpacks them: the first, a unit, then each step in units */
  function packT(B) { var x = [B.length ? B[0].t : 0, 1]; for (var i = 1; i < B.length; i++) x.push(B[i].t - B[i - 1].t); return x; }

  /* ---- inputs: the script's own list, in its order (in_0, in_1 …), with the chart's saved values over the defaults */
  function inputs(def, ov) {
    var v = {}, list = def.inputs.map(function (q, i) {
      var id = 'in_' + i, cur = ov && ov[id] != null ? ov[id] : q.df;
      if (q.ty === 'int' || q.ty === 'float') { cur = +cur; if (!isFinite(cur)) cur = q.df; if (q.mn != null) cur = Math.max(q.mn, cur); if (q.mx != null) cur = Math.min(q.mx, cur); if (q.ty === 'int') cur = Math.round(cur); }
      else if (q.ty === 'bool') cur = !!cur;
      else if (q.o && q.o.indexOf(cur) < 0) cur = q.df;
      else if (q.ty === 'color' && !/^#[0-9a-f]{8}$/i.test(String(cur))) cur = q.df;
      v[q.k] = cur;
      var o = { id: id, t: q.t, ty: q.ty, v: cur, df: q.df };
      if (q.g) o.g = q.g; if (q.o) o.o = q.o; if (q.mn != null) o.mn = q.mn; if (q.mx != null) o.mx = q.mx; if (q.sp != null) o.sp = q.sp; if (q.tt) o.tt = q.tt;
      return o;
    });
    return { v: v, list: list };
  }

  /* ---- a scene for one chart: the port's own run on the chart's candles */
  function scene(id, cell, bars, ov) {
    var def = REG[id]; if (!def) return null;
    var B = (bars || []).filter(function (b) { return b && num(b.t) && num(b.c); }), q = inputs(def, ov);
    var ctx = { cell: cell, sym: cell && cell.cfg ? cell.cfg.sym : '', sec: cell && cell.tfSec ? cell.tfSec() : 3600, prec: cell && cell.prec ? cell.prec() : 2 };
    var out = def.run(B, q.v, ctx) || {};                    /* a port answers with every output even with no candles, so the picture keeps its shape */
    var sc = { x: packT(B), d: { t: def.title, st: def.short || def.title, ov: def.overlay === false ? 0 : 1 }, in: q.list, p: out.p || [] };
    if (out && out.G && out.G.length) sc.G = out.G;
    if (out && out.L && out.L.length) sc.L = out.L;
    if (out && out.T && out.T.length) sc.T = out.T;
    return sc;
  }
  /* each new tick runs the port again (at most once a second, or at once on a new candle) and swaps the picture in place */
  function sync(rec, cell, bars) {
    var n = bars.length, last = n ? bars[n - 1] : null, key = n + ':' + (n ? bars[0].t + ':' + last.t : '') + ':' + cell.cfg.sym + ':' + cell.cfg.tf, now = Date.now();
    if (rec.pubKey === key && now - (rec.pubAt || 0) < 1000 && !rec.pubDirty) return;
    if (rec.pubKey === key && rec.pubC === (last && last.c) && rec.pubH === (last && last.h) && rec.pubL === (last && last.l) && !rec.pubDirty) return;
    rec.pubKey = key; rec.pubAt = now; rec.pubC = last && last.c; rec.pubH = last && last.h; rec.pubL = last && last.l; rec.pubDirty = false;
    var sc = scene(rec.x.id, cell, bars, rec.x.pn && rec.x.pn.ov);
    if (sc && P.Pine && P.Pine.swap) P.Pine.swap(rec, sc);
  }

  /* ---- higher-timeframe candles (request.security on "W" and "M"): built from the market's daily candles, fetched once
     and kept for half an hour; until they come, nothing that needs them is drawn */
  var DAY = {}, DTTL = 30 * 60e3;
  function daily(sym, from) {
    var k = sym, d = DAY[k], now = Date.now();
    if (d && (d.busy || (now - d.at < DTTL && (d.from <= from || d.fail)))) return d.rows;
    if (!P.history) return null;
    var start = Math.min(from, d && d.from || from);
    DAY[k] = { at: now, from: start, rows: d ? d.rows : null, busy: true };
    P.history(sym, '1d', (start - 70 * 86400) * 1000, now).then(function (rows) {
      DAY[k] = { at: Date.now(), from: start, rows: (rows || []).filter(function (b) { return b && num(b.t) && num(b.h) && num(b.l) && num(b.c); }) };
      redraw(sym);
    }, function () { DAY[k] = { at: Date.now(), from: start, rows: d ? d.rows : null, fail: true }; redraw(sym); });
    return d ? d.rows : null;
  }
  function redraw(sym) {
    var A = P.app; if (!A || !A.cells) return;
    A.cells().forEach(function (c) {
      if (c.cfg.sym !== sym) return;
      Object.keys(c.series || {}).forEach(function (u) { var r = c.series[u]; if (r && r.pub) r.pubDirty = true; });
      try { c.renderInds(true); c.legend(); } catch (e) { }
    });
  }
  /* the exchange's own clock for the calendar: Tehran for Iran's market, UTC for the rest */
  function tzOff(sym) { return /^IR_/.test(sym || '') ? 12600 : 0; }
  function weekKey(t, off) { return Math.floor((t + off - 4 * 86400) / 604800); }           /* weeks start on Monday, as TradingView's "W" */
  function monthKey(t, off) { var z = new Date((t + off) * 1000); return z.getUTCFullYear() * 12 + z.getUTCMonth(); }
  /* period candles from daily ones: { keys: sorted, at: key -> { h, l, c } } */
  function periods(rows, keyOf) {
    var at = {}, keys = [];
    rows.forEach(function (b) { var k = keyOf(b.t); var q = at[k]; if (!q) { q = at[k] = { h: b.h, l: b.l, c: b.c }; keys.push(k); } else { if (b.h > q.h) q.h = b.h; if (b.l < q.l) q.l = b.l; q.c = b.c; } });
    keys.sort(function (a, b) { return a - b; });
    return { keys: keys, at: at };
  }
  /* the period before key k (the last one that has candles), as request.security(…, [high[1], low[1], close[1]], lookahead_on) */
  function prevOf(pp, k) {
    var lo = 0, hi = pp.keys.length - 1, r = -1;
    while (lo <= hi) { var m = (lo + hi) >> 1; if (pp.keys[m] < k) { r = m; lo = m + 1; } else hi = m - 1; }
    return r < 0 ? null : pp.at[pp.keys[r]];
  }

  /* ---- a port registers itself here: its name and description in every language, its group in the list */
  function reg(id, def) {
    REG[id] = def;
    I.DEF[id] = { pub: 1, p: {}, plots: [], name: def.title, short: def.short || def.title };
    var S = P.STR = P.STR || {};
    ['en', 'fa', 'ckb', 'ar'].forEach(function (lg) { var d = S[lg] = S[lg] || {}; d['in_' + id] = def.title; if (def.desc && def.desc[lg]) d['ind_' + id] = def.desc[lg]; });
    I.COMCAT = I.COMCAT || {}; if (def.cat) I.COMCAT[id] = def.cat;
    I.ORDER_COM = I.ORDER_COM || [];
    if (I.ORDER_COM.indexOf(id) < 0) { var at = def.after ? I.ORDER_COM.indexOf(def.after) : -1; if (at >= 0) I.ORDER_COM.splice(at + 1, 0, id); else I.ORDER_COM.unshift(id); }
  }

  /* the script's alertcondition()s: their titles, and for an alert, each one's state on every candle (1 or 0) */
  function alerts(id) { var d = REG[id]; return d && d.alerts ? d.alerts.slice() : []; }
  function alertSeries(id, sym, tf, bars, ov) {
    var def = REG[id]; if (!def || !def.alerts) return null;
    var B = (bars || []).filter(function (b) { return b && num(b.t) && num(b.c); }); if (!B.length) return null;
    var t = P.parseTF ? P.parseTF(tf) : null, ctx = { cell: null, sym: sym, sec: t ? t.sec : 3600, prec: P.prec ? P.prec(B[B.length - 1].c) : 2 };
    var out = def.run(B, inputs(def, ov).v, ctx) || {};
    return out.A ? out.A.map(function (a) { return a.map(function (v) { return v ? 1 : 0; }); }) : null;
  }

  I.PUB = { reg: reg, scene: scene, sync: sync, alerts: alerts, alertSeries: alertSeries, has: function (id) { return !!REG[id]; },
    lib: { ta: ta, src: src, col: col, cc: cc, arr: arr, num: num, NA: NA, daily: daily, tzOff: tzOff, weekKey: weekKey, monthKey: monthKey, periods: periods, prevOf: prevOf } };
})();
