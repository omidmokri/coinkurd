/* «Pivot Point Pro» on entekhab.net/market. JavaScript port of the Pine Script v6 code Omid handed over (2026-12-19).
   Author of the port: Omid Dabbaghchi Mokri. The script's inputs, defaults, maths, lines, labels and dashboard are kept as
   written; nothing is added or changed. request.security(…, "W"/"M", [high[1], low[1], close[1]], lookahead_on) is the
   previous week's and month's high, low and close, built here from the market's daily candles. */
(function () {
  'use strict';
  var P = window.PRO, I = P && P.ind; if (!I || !I.PUB) return;
  var L = I.PUB.lib, col = L.col, num = L.num, NA = L.NA, rgb = col.rgb;

  var SIZES = ['Tiny', 'Small', 'Normal', 'Large', 'Huge'];
  var IN = [
    { k: 'showWeekly', t: 'Show Weekly Pivots', ty: 'bool', df: true, g: 'Display' },
    { k: 'showMonthly', t: 'Show Monthly Pivots', ty: 'bool', df: true, g: 'Display' },
    { k: 'keepHistory', t: 'Keep Previous Periods', ty: 'bool', df: false, g: 'Display' },
    { k: 'showDashboard', t: 'Show Dashboard', ty: 'bool', df: true, g: 'Display' },
    { k: 'labelMode', t: 'Label Content', ty: 'string', df: 'Both', g: 'Labels', o: ['Name', 'Price', 'Both'] },
    { k: 'labelOffset', t: 'Label Distance (Bars)', ty: 'int', df: 30, g: 'Labels', mn: 1, mx: 500 },
    { k: 'labelTransparency', t: 'Label Background Transparency', ty: 'int', df: 0, g: 'Labels', mn: 0, mx: 100 },
    { k: 'labelTextColor', t: 'Label Text Color', ty: 'color', df: col.white, g: 'Labels' },
    { k: 'pivotLabelSize', t: 'Pivot Label Size', ty: 'string', df: 'Normal', g: 'Labels', o: SIZES },
    { k: 'levelLabelSize', t: 'Level Label Size', ty: 'string', df: 'Small', g: 'Labels', o: SIZES },
    { k: 'wPivotColor', t: 'Weekly Pivot', ty: 'color', df: col.yellow, g: 'Weekly Colors' },
    { k: 'wResistanceColor', t: 'Weekly Resistance', ty: 'color', df: col.lime, g: 'Weekly Colors' },
    { k: 'wSupportColor', t: 'Weekly Support', ty: 'color', df: rgb(254, 37, 37), g: 'Weekly Colors' },
    { k: 'mPivotColor', t: 'Monthly Pivot', ty: 'color', df: rgb(0, 120, 212), g: 'Monthly Colors' },
    { k: 'mResistanceColor', t: 'Monthly Resistance', ty: 'color', df: rgb(8, 217, 193), g: 'Monthly Colors' },
    { k: 'mSupportColor', t: 'Monthly Support', ty: 'color', df: rgb(251, 101, 136), g: 'Monthly Colors' },
    { k: 'lineStyleInput', t: 'Line Style', ty: 'string', df: 'Solid', g: 'Line Settings', o: ['Solid', 'Dashed', 'Dotted'] },
    { k: 'weeklyWidth', t: 'Weekly Line Width', ty: 'int', df: 1, g: 'Line Settings', mn: 1, mx: 5 },
    { k: 'monthlyWidth', t: 'Monthly Line Width', ty: 'int', df: 1, g: 'Line Settings', mn: 1, mx: 5 },
    { k: 'pivotLineWidth', t: 'WP / MP Line Width', ty: 'int', df: 3, g: 'Line Settings', mn: 1, mx: 5 }
  ];

  function run(B, q, ctx) {
    var n = B.length, off = L.tzOff(ctx.sym), sec = ctx.sec, prec = ctx.prec;
    var lineSt = q.lineStyleInput === 'Dashed' ? 'style_dashed' : q.lineStyleInput === 'Dotted' ? 'style_dotted' : 'style_solid';
    function size(s) { return s === 'Tiny' ? 'tiny' : s === 'Small' ? 'small' : s === 'Large' ? 'large' : s === 'Huge' ? 'huge' : 'normal'; }
    function fmt(v) { return num(v) ? v.toFixed(prec) : 'NaN'; }                                   /* str.tostring(value, format.mintick) */
    function ltext(name, v) { return q.labelMode === 'Name' ? name : q.labelMode === 'Price' ? fmt(v) : name + '  ' + fmt(v); }
    if (!n) return { p: [], A: [[], [], [], []] };

    /* PREVIOUS WEEK / MONTH: the daily candles of the market, grouped as TradingView groups "W" and "M" */
    var rows = L.daily(ctx.sym, B[0].t);
    if (!rows || !rows.length) return { p: [], A: [[], [], [], []] };
    var WP = L.periods(rows, function (t) { return L.weekKey(t, off); }), MP = L.periods(rows, function (t) { return L.monthKey(t, off); });
    function lv(h, l, c) {
      if (!h) return { P: NA, R1: NA, S1: NA, R2: NA, S2: NA, R3: NA, S3: NA };
      var p = (h.h + h.l + h.c) / 3.0;
      return { P: p, R1: 2.0 * p - h.l, S1: 2.0 * p - h.h, R2: p + (h.h - h.l), S2: p - (h.h - h.l), R3: p + 2.0 * (h.h - h.l), S3: p - 2.0 * (h.h - h.l) };
    }
    var NAMES = ['P', 'R1', 'R2', 'R3', 'S1', 'S2', 'S3'];
    var wL = null, mL = null, wHist = [], mHist = [], dead = [];
    function makeLines(i, V, pc, rc, sc, w) {
      var o = {};
      NAMES.forEach(function (k) { o[k] = { x1: B[i].t, y1: V[k], x2: i + 1 < n ? B[i + 1].t : B[i].t + sec, y2: V[k], c: k === 'P' ? pc : k.charAt(0) === 'R' ? rc : sc, w: k === 'P' ? q.pivotLineWidth : w, st: lineSt, ex: 'r' }; });
      return o;
    }
    function freeze(o, i) { NAMES.forEach(function (k) { o[k].ex = 'n'; o[k].x2 = B[i - 1].t; }); }
    var wV = null, mV = null, wPs = [], mPs = [];
    for (var i = 0; i < n; i++) {
      var wk = L.weekKey(B[i].t, off), mk = L.monthKey(B[i].t, off);
      wV = lv(L.prevOf(WP, wk)); mV = lv(L.prevOf(MP, mk)); wPs[i] = wV.P; mPs[i] = mV.P;
      var newWeek = i > 0 && wk !== L.weekKey(B[i - 1].t, off), newMonth = i > 0 && mk !== L.monthKey(B[i - 1].t, off);
      if (!q.keepHistory) { wHist = []; mHist = []; }
      if (q.showWeekly && (newWeek || !wL)) {
        if (wL) {
          if (q.keepHistory) { freeze(wL, i); NAMES.forEach(function (k) { wHist.push(wL[k]); }); while (wHist.length > 7) wHist.shift(); }
        }
        wL = makeLines(i, wV, q.wPivotColor, q.wResistanceColor, q.wSupportColor, q.weeklyWidth);
      }
      if (q.showMonthly && (newMonth || !mL)) {
        if (mL) {
          if (q.keepHistory) { freeze(mL, i); NAMES.forEach(function (k) { mHist.push(mL[k]); }); while (mHist.length > 7) mHist.shift(); }
        }
        mL = makeLines(i, mV, q.mPivotColor, q.mResistanceColor, q.mSupportColor, q.monthlyWidth);
      }
      if (!q.showWeekly) { wL = null; wHist = []; }
      if (!q.showMonthly) { mL = null; mHist = []; }
    }
    /* lines in the order they were made: kept history first, then the live ones (weekly, then monthly) */
    var G = [];
    function addLines(o) { if (o) NAMES.forEach(function (k) { if (num(o[k].y1)) G.push(o[k]); }); }
    wHist.forEach(function (l) { if (num(l.y1)) G.push(l); });
    mHist.forEach(function (l) { if (num(l.y1)) G.push(l); });
    addLines(wL); addLines(mL);

    /* LABELS on the last bar */
    var Lb = [], last = n - 1, lt = B[last].t;
    function mkLabel(v, name, c, isPivot, offset) { if (!num(v)) return; Lb.push({ x: lt + offset * sec, y: v, tx: ltext(name, v), st: 'style_label_left', c: col.new(c, q.labelTransparency), tc: q.labelTextColor, sz: size(isPivot ? q.pivotLabelSize : q.levelLabelSize) }); }
    if (q.showWeekly) {
      mkLabel(wV.P, 'WP', q.wPivotColor, true, q.labelOffset);
      mkLabel(wV.R1, 'WR1', q.wResistanceColor, false, q.labelOffset); mkLabel(wV.R2, 'WR2', q.wResistanceColor, false, q.labelOffset); mkLabel(wV.R3, 'WR3', q.wResistanceColor, false, q.labelOffset);
      mkLabel(wV.S1, 'WS1', q.wSupportColor, false, q.labelOffset); mkLabel(wV.S2, 'WS2', q.wSupportColor, false, q.labelOffset); mkLabel(wV.S3, 'WS3', q.wSupportColor, false, q.labelOffset);
    }
    if (q.showMonthly) {
      mkLabel(mV.P, 'MP', q.mPivotColor, true, q.labelOffset + 25);
      mkLabel(mV.R1, 'MR1', q.mResistanceColor, false, q.labelOffset + 5); mkLabel(mV.R2, 'MR2', q.mResistanceColor, false, q.labelOffset + 5); mkLabel(mV.R3, 'MR3', q.mResistanceColor, false, q.labelOffset + 5);
      mkLabel(mV.S1, 'MS1', q.mSupportColor, false, q.labelOffset + 5); mkLabel(mV.S2, 'MS2', q.mSupportColor, false, q.labelOffset + 5); mkLabel(mV.S3, 'MS3', q.mSupportColor, false, q.labelOffset + 5);
    }

    /* DASHBOARD */
    var T = [];
    if (q.showDashboard) {
      var close = B[last].c, wp = wV.P, mp = mV.P;
      var weeklyStatus = !q.showWeekly ? 'Hidden' : !num(wp) ? 'N/A' : close > wp ? 'Above W.P' : close < wp ? 'Below W.P' : 'At W.P';
      var monthlyStatus = !q.showMonthly ? 'Hidden' : !num(mp) ? 'N/A' : close > mp ? 'Above M.P' : close < mp ? 'Below M.P' : 'At M.P';
      var wsc = !num(wp) ? col.gray : close >= wp ? col.lime : col.red, msc = !num(mp) ? col.gray : close >= mp ? col.lime : col.red;
      function pctT(v) { var r = Math.round(v * 100) / 100; return (Object.is(r, -0) ? 0 : r) + '%'; }   /* str.tostring(x, "#.##") */
      var weeklyDistance = !q.showWeekly || !num(wp) || wp === 0 ? 'N/A' : pctT((close - wp) / wp * 100.0);
      var monthlyDistance = !q.showMonthly || !num(mp) || mp === 0 ? 'N/A' : pctT((close - mp) / mp * 100.0);
      var weeklyBias = !q.showWeekly || !num(wp) ? 'N/A' : close > wp ? 'Bullish' : close < wp ? 'Bearish' : 'Neutral';
      var monthlyBias = !q.showMonthly || !num(mp) ? 'N/A' : close > mp ? 'Bullish' : close < mp ? 'Bearish' : 'Neutral';
      var wbc = weeklyBias === 'Bullish' ? col.lime : weeklyBias === 'Bearish' ? col.red : col.gray, mbc = monthlyBias === 'Bullish' ? col.lime : monthlyBias === 'Bearish' ? col.red : col.gray;
      var g75 = col.new(col.gray, 75), g85 = col.new(col.gray, 85), W = col.white;
      var cells = [
        { r: 0, c: 0, tx: 'Pivot Point Pro', tc: W, bg: g75 }, { r: 0, c: 1, tx: 'Status', tc: W, bg: g75 },
        { r: 1, c: 0, tx: 'Weekly Pivot', tc: W }, { r: 1, c: 1, tx: weeklyStatus, tc: wsc },
        { r: 2, c: 0, tx: 'Monthly Pivot', tc: W }, { r: 2, c: 1, tx: monthlyStatus, tc: msc },
        { r: 3, c: 0, tx: 'Weekly Distance', tc: W }, { r: 3, c: 1, tx: weeklyDistance, tc: wsc },
        { r: 4, c: 0, tx: 'Monthly Distance', tc: W }, { r: 4, c: 1, tx: monthlyDistance, tc: msc },
        { r: 5, c: 0, tx: 'Weekly Bias', tc: W, bg: g85 }, { r: 5, c: 1, tx: weeklyBias, tc: wbc, bg: g85 },
        { r: 6, c: 0, tx: 'Monthly Bias', tc: W, bg: g85 }, { r: 6, c: 1, tx: monthlyBias, tc: mbc, bg: g85 },
        { r: 7, c: 0, tx: 'Price', tc: W }, { r: 7, c: 1, tx: fmt(close), tc: W }
      ];
      T.push({ pos: 'top_right', nc: 2, nr: 8, fc: col.gray, fw: 1, bc: col.new(col.gray, 65), bw: 1, cells: cells });
    }
    /* alertcondition(ta.crossover / ta.crossunder of the close and the pivot) */
    function cross(pv, up) { return B.map(function (b, k) { if (!k) return false; var a1 = b.c, a0 = B[k - 1].c, p1 = pv[k], p0 = pv[k - 1]; if (!num(p1) || !num(p0)) return false; return up ? a1 > p1 && a0 <= p0 : a1 < p1 && a0 >= p0; }); }
    return { p: [], G: G, L: Lb, T: T, A: [cross(wPs, true), cross(wPs, false), cross(mPs, true), cross(mPs, false)] };
  }

  I.PUB.reg('pivpro', {
    title: 'Pivot Point Pro', cat: 'sr', after: 'pivw', inputs: IN, run: run,
    alerts: ['Cross Above Weekly Pivot', 'Cross Below Weekly Pivot', 'Cross Above Monthly Pivot', 'Cross Below Monthly Pivot'],
    desc: {
      en: 'Weekly and monthly pivot points (P, R1–R3, S1–S3) from the previous week and month, with labels and a dashboard',
      fa: 'پیوت‌های هفتگی و ماهانه (P، R1 تا R3، S1 تا S3) از هفته و ماه قبل، با برچسب و داشبورد',
      ckb: 'پیڤۆتی هەفتانە و مانگانە (P، R1 تا R3، S1 تا S3) لە هەفتە و مانگی پێشوو، بە لەیبڵ و داشبۆرد',
      ar: 'نقاط الارتكاز الأسبوعية والشهرية (P وR1 إلى R3 وS1 إلى S3) من الأسبوع والشهر السابقين، مع ملصقات ولوحة معلومات'
    }
  });
})();
