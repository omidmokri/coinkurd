/* This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not
   distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
   «RSI Extension + Divergence» — original Pine Script® © TheRealDrip2Rip (MPL 2.0).
   JavaScript port for entekhab.net/market: Omid Dabbaghchi Mokri (2026-12-19). The script's inputs, defaults, maths,
   filters, colours, lines, labels, dots, candle tint and dashboard are kept as written; nothing is added or changed. */
(function () {
  'use strict';
  var P = window.PRO, I = P && P.ind; if (!I || !I.PUB) return;
  var L = I.PUB.lib, ta = L.ta, col = L.col, num = L.num, NA = L.NA, rgb = col.rgb;

  var IN = [
    { k: 'rsiLength', t: 'RSI Length', ty: 'int', df: 21, g: 'RSI Settings' },
    { k: 'rsiSource', t: 'RSI Source', ty: 'source', df: 'close', g: 'RSI Settings' },
    { k: 'obLevel', t: 'Overbought Level', ty: 'int', df: 75, g: 'RSI Settings', mn: 50, mx: 100 },
    { k: 'osLevel', t: 'Oversold Level', ty: 'int', df: 25, g: 'RSI Settings', mn: 0, mx: 50 },
    { k: 'lookback', t: 'Pivot Lookback', ty: 'int', df: 2, g: 'Divergence Settings', mn: 2, mx: 20 },
    { k: 'divLookback', t: 'Divergence Lookback (bars)', ty: 'int', df: 60, g: 'Divergence Settings', mn: 10, mx: 200 },
    { k: 'showBearDiv', t: 'Show Bearish Divergence', ty: 'bool', df: true, g: 'Divergence Settings' },
    { k: 'showBullDiv', t: 'Show Bullish Divergence', ty: 'bool', df: true, g: 'Divergence Settings' },
    { k: 'showHidBear', t: 'Show Hidden Bearish Div', ty: 'bool', df: true, g: 'Divergence Settings' },
    { k: 'showHidBull', t: 'Show Hidden Bullish Div', ty: 'bool', df: true, g: 'Divergence Settings' },
    { k: 'useRibbonFilter', t: 'Require Bull > Ribbon / Bear < Ribbon', ty: 'bool', df: true, g: 'Quality Filters' },
    { k: 'minPivotSpacing', t: 'Min Pivot Spacing (bars)', ty: 'int', df: 8, g: 'Quality Filters', mn: 0, mx: 100 },
    { k: 'cooldownBars', t: 'Signal Cooldown (bars)', ty: 'int', df: 12, g: 'Quality Filters', mn: 0, mx: 300 },
    { k: 'useMinRsiDelta', t: 'Require Min RSI Delta', ty: 'bool', df: true, g: 'Quality Filters' },
    { k: 'minRsiDelta', t: 'Min RSI Delta', ty: 'float', df: 6.0, g: 'Quality Filters', mn: 0, mx: 50, sp: 0.5 },
    { k: 'useMinMoveATR', t: 'Require Min Price Move (ATR)', ty: 'bool', df: true, g: 'Quality Filters' },
    { k: 'atrLen', t: 'ATR Length', ty: 'int', df: 14, g: 'Quality Filters', mn: 1, mx: 200 },
    { k: 'minMoveATR', t: 'Min Move (x ATR)', ty: 'float', df: 0.50, g: 'Quality Filters', mn: 0, mx: 5, sp: 0.05 },
    { k: 'useRsiExtremes', t: 'Only Trigger Near OB/OS', ty: 'bool', df: false, g: 'Quality Filters' },
    { k: 'osBuffer', t: 'OS Buffer (+)', ty: 'int', df: 5, g: 'Quality Filters', mn: 0, mx: 20 },
    { k: 'obBuffer', t: 'OB Buffer (-)', ty: 'int', df: 5, g: 'Quality Filters', mn: 0, mx: 20 },
    { k: 'theme', t: 'Theme', ty: 'string', df: 'Normal', g: 'Style', o: ['Gray Scale', 'Normal', 'Neon', 'Sunset Vapor'] },
    { k: 'extendRight', t: 'Extend Divergence Lines → Right', ty: 'bool', df: false, g: 'Style' },
    { k: 'showEndLabels', t: 'Show End Labels (Div Type)', ty: 'bool', df: true, g: 'Style' },
    { k: 'showPivotDots', t: 'Show Pivot Dots', ty: 'bool', df: true, g: 'Style' },
    { k: 'baseLineWidth', t: 'Base Line Width', ty: 'int', df: 4, g: 'Style', mn: 1, mx: 8 },
    { k: 'coreLineWidth', t: 'Core Line Width', ty: 'int', df: 2, g: 'Style', mn: 1, mx: 6 },
    { k: 'maxDrawings', t: 'Max Divergence Drawings (auto-clean)', ty: 'int', df: 80, g: 'Style', mn: 20, mx: 400 },
    { k: 'showDash', t: 'Show Dashboard', ty: 'bool', df: true, g: 'Dashboard' },
    { k: 'dashPosition', t: 'Position', ty: 'string', df: 'Top Right', g: 'Dashboard', o: ['Top Right', 'Top Left', 'Bottom Right', 'Bottom Left'] },
    { k: 'preset', t: 'Preset', ty: 'string', df: 'Day Trading (9-12)', g: 'Ribbon', o: ['Day Trading (9-12)', 'Swing (21-34)', 'Higher TF (50-80)'] },
    { k: 'src', t: 'Source', ty: 'source', df: 'hlc3', g: 'Ribbon' },
    { k: 'showRibbon', t: 'Show Ribbon', ty: 'bool', df: true, g: 'Ribbon' },
    { k: 'showCenter', t: 'Show Center Line', ty: 'bool', df: true, g: 'Ribbon' },
    { k: 'smoothFactor', t: 'EMA Smoothing', ty: 'float', df: 0.30, g: 'Ribbon', mn: 0.05, mx: 0.90, sp: 0.05 },
    { k: 'fillTrans', t: 'Cloud Transparency (0-100)', ty: 'int', df: 80, g: 'Ribbon', mn: 0, mx: 100 },
    { k: 'edgeTrans', t: 'Edge Transparency (0-100)', ty: 'int', df: 25, g: 'Ribbon', mn: 0, mx: 100 },
    { k: 'centerW', t: 'Center Line Width', ty: 'int', df: 2, g: 'Ribbon', mn: 1, mx: 4 }
  ];

  function TrendT3(s, len, i) {
    var e1 = ta.ema(s, len), e2 = ta.ema(e1, len), e3 = ta.ema(e2, len), e4 = ta.ema(e3, len), e5 = ta.ema(e4, len), e6 = ta.ema(e5, len);
    var c1 = -i * i * i, c2 = 3 * i * i + 3 * i * i * i, c3 = -6 * i * i - 3 * i - 3 * i * i * i, c4 = 1 + 3 * i + i * i * i + 3 * i * i;
    return e3.map(function (v, k) { return c1 * e6[k] + c2 * e5[k] + c3 * e4[k] + c4 * v; });
  }

  function run(B, q, ctx) {
    var n = B.length;
    /* THEME */
    var isGray = q.theme === 'Gray Scale', isNeon = q.theme === 'Neon', isVapor = q.theme === 'Sunset Vapor';
    var bg = isGray ? rgb(0, 0, 0) : isNeon ? rgb(0, 0, 0) : isVapor ? rgb(10, 6, 14) : rgb(13, 17, 23);
    var hdr = isGray ? rgb(30, 30, 30) : isNeon ? rgb(18, 18, 24) : isVapor ? rgb(30, 16, 36) : rgb(33, 38, 45);
    var border = isGray ? rgb(110, 110, 110) : isNeon ? rgb(60, 60, 70) : isVapor ? rgb(90, 70, 120) : rgb(48, 54, 61);
    var txt = isGray ? rgb(235, 235, 235) : isNeon ? rgb(220, 240, 255) : isVapor ? rgb(250, 235, 255) : rgb(230, 237, 243);
    var subtxt = isGray ? rgb(180, 180, 180) : isNeon ? rgb(140, 200, 255) : isVapor ? rgb(200, 170, 220) : rgb(139, 148, 158);
    var bullCore = isGray ? rgb(220, 220, 220) : isNeon ? rgb(0, 255, 200) : isVapor ? rgb(120, 210, 255) : rgb(0, 230, 118);
    var bearCore = isGray ? rgb(90, 90, 90) : isNeon ? rgb(255, 50, 120) : isVapor ? rgb(255, 120, 120) : rgb(255, 61, 61);
    var neuCore = isGray ? rgb(150, 150, 150) : isNeon ? rgb(180, 180, 255) : isVapor ? rgb(255, 190, 90) : rgb(158, 158, 158);
    var lineBase = isGray ? col.new(rgb(0, 0, 0), 0) : isNeon ? col.new(rgb(0, 0, 0), 10) : isVapor ? col.new(rgb(0, 0, 0), 18) : col.new(rgb(0, 0, 0), 22);
    var bearBase = isGray ? col.new(rgb(0, 0, 0), 0) : col.new(lineBase, 0), bullBase = isGray ? col.new(rgb(0, 0, 0), 0) : col.new(lineBase, 0);
    var hidBearBase = isGray ? col.new(rgb(0, 0, 0), 35) : col.new(lineBase, 45), hidBullBase = isGray ? col.new(rgb(0, 0, 0), 35) : col.new(lineBase, 45);
    var hidBearCore = col.new(bearCore, isGray ? 35 : 55), hidBullCore = col.new(bullCore, isGray ? 25 : 55);
    var bearCircle = col.new(bearCore, 0), bullCircle = col.new(bullCore, 0), hidBearCircle = col.new(bearCore, isGray ? 25 : 45), hidBullCircle = col.new(bullCore, isGray ? 25 : 45);
    var schemeText = txt, schemeSub = subtxt, schemeBg = col.new(bg, isGray ? 0 : 8), schemeHdrBg = col.new(hdr, 0), schemeBorder = col.new(border, 0);
    var labelBgBear = col.new(bearCore, isGray ? 10 : 0), labelBgBull = col.new(bullCore, isGray ? 10 : 0), labelBgHBear = col.new(bearCore, isGray ? 35 : 55), labelBgHBull = col.new(bullCore, isGray ? 35 : 55);
    var ribUp = bullCore, ribDown = bearCore, ribNeu = neuCore;

    /* RSI + ATR */
    var rsi = ta.rsi(L.src(B, q.rsiSource), q.rsiLength), atr = ta.atr(B, q.atrLen);

    /* RIBBON */
    var L1, L2, L3, L4;
    if (q.preset === 'Day Trading (9-12)') { L1 = 9; L2 = 10; L3 = 11; L4 = 12; }
    else if (q.preset === 'Swing (21-34)') { L1 = 21; L2 = 24; L3 = 30; L4 = 34; }
    else { L1 = 50; L2 = 55; L3 = 72; L4 = 80; }
    var S = L.src(B, q.src), w1 = TrendT3(S, L1, q.smoothFactor), w2 = TrendT3(S, L2, q.smoothFactor), w3 = TrendT3(S, L3, q.smoothFactor), w4 = TrendT3(S, L4, q.smoothFactor);
    var upper = [], lower = [], center = [], rClr = [];
    for (var i = 0; i < n; i++) {
      upper[i] = Math.max(Math.max(w1[i], w2[i]), Math.max(w3[i], w4[i]));
      lower[i] = Math.min(Math.min(w1[i], w2[i]), Math.min(w3[i], w4[i]));
      center[i] = (w1[i] + w2[i] + w3[i] + w4[i]) / 4.0;
      var fastAvg = (w1[i] + w2[i]) / 2.0, slowAvg = (w3[i] + w4[i]) / 2.0;
      var isUp = fastAvg > slowAvg && center[i] > center[i - 1], isDown = fastAvg < slowAvg && center[i] < center[i - 1];
      rClr[i] = isUp ? ribUp : isDown ? ribDown : ribNeu;
    }

    /* PIVOTS */
    var lb = q.lookback, pH = ta.pivot(B.map(function (b) { return b.h; }), lb, lb, true), pL = ta.pivot(B.map(function (b) { return b.l; }), lb, lb, false);
    var phV = [], phB = [], plV = [], plB = [];

    /* DRAWING + SIGNAL STATE */
    var lastDiv = 'None', lastSigBar = NA, lines = [], labels = [];
    var ext = q.extendRight ? 'r' : 'n';
    function prune() { while (lines.length > q.maxDrawings) lines.shift(); while (labels.length > q.maxDrawings) labels.shift(); }
    function drawDiv(b1, p1, b2, p2, baseCol, coreCol, hidden, lt, lbg) {
      var st = hidden ? 'style_dashed' : 'style_solid';
      lines.push({ x1: B[b1].t, y1: p1, x2: B[b2].t, y2: p2, c: baseCol, w: q.baseLineWidth, st: st, ex: ext });
      lines.push({ x1: B[b1].t, y1: p1, x2: B[b2].t, y2: p2, c: coreCol, w: q.coreLineWidth, st: st, ex: ext });
      if (q.showEndLabels) labels.push({ x: B[b2].t, y: p2, tx: lt, st: 'style_label_left', tc: col.black, c: lbg, sz: 'tiny' });
      prune();
    }
    var bearDiv_bar1 = NA, bearDiv_bar2 = NA, bearDiv_ph1 = NA, bearDiv_ph2 = NA, bullDiv_bar1 = NA, bullDiv_bar2 = NA, bullDiv_pl1 = NA, bullDiv_pl2 = NA;
    function coolOk(pb) { return q.cooldownBars <= 0 || !num(lastSigBar) || (pb - lastSigBar) >= q.cooldownBars; }
    function spacingOk(c, p) { return q.minPivotSpacing <= 0 || (c - p) >= q.minPivotSpacing; }
    function rsiDeltaOk(a, b) { return !q.useMinRsiDelta || Math.abs(a - b) >= q.minRsiDelta; }
    function moveOk(a, b, i) { return !q.useMinMoveATR || Math.abs(a - b) >= atr[i] * q.minMoveATR; }
    function bullExtOk(r) { return !q.useRsiExtremes || r <= q.osLevel + q.osBuffer; }
    function bearExtOk(r) { return !q.useRsiExtremes || r >= q.obLevel - q.obBuffer; }
    var dBear = [], dBull = [], dHBear = [], dHBull = [], tint = [], aBe = [], aBu = [], aHBe = [], aHBu = [], aOB = [], aOS = [];
    var bearDiv = false, bullDiv = false, hidBearDiv = false, hidBullDiv = false;

    for (i = 0; i < n; i++) {
      if (num(pH[i])) { phV.push(pH[i]); phB.push(i - lb); if (phV.length > 10) { phV.shift(); phB.shift(); } }
      if (num(pL[i])) { plV.push(pL[i]); plB.push(i - lb); if (plV.length > 10) { plV.shift(); plB.shift(); } }
      bearDiv = false; hidBearDiv = false; bullDiv = false; hidBullDiv = false;
      var j, cur, cb, rc, r0, pv, pbar, rp, ok;
      /* BEARISH */
      if (num(pH[i]) && phV.length >= 2) {
        cur = phV[phV.length - 1]; cb = phB[phB.length - 1]; rc = rsi[i - lb];
        r0 = B[i - lb].c < lower[i - lb];
        for (j = phV.length - 2; j >= 0; j--) {
          pv = phV[j]; pbar = phB[j];
          if ((cb - pbar) > 2 && (cb - pbar) <= q.divLookback && spacingOk(cb, pbar) && coolOk(cb)) {
            rp = rsi[pbar];
            ok = rsiDeltaOk(rc, rp) && moveOk(cur, pv, i) && bearExtOk(rc) && (!q.useRibbonFilter || r0);
            if (ok) {
              if (cur > pv && rc < rp) { bearDiv = true; bearDiv_bar1 = pbar; bearDiv_bar2 = cb; bearDiv_ph1 = pv; bearDiv_ph2 = cur; break; }
              if (cur < pv && rc > rp) { hidBearDiv = true; bearDiv_bar1 = pbar; bearDiv_bar2 = cb; bearDiv_ph1 = pv; bearDiv_ph2 = cur; break; }
            }
          }
        }
      }
      /* BULLISH */
      if (num(pL[i]) && plV.length >= 2) {
        cur = plV[plV.length - 1]; cb = plB[plB.length - 1]; rc = rsi[i - lb];
        r0 = B[i - lb].c > upper[i - lb];
        for (j = plV.length - 2; j >= 0; j--) {
          pv = plV[j]; pbar = plB[j];
          if ((cb - pbar) > 2 && (cb - pbar) <= q.divLookback && spacingOk(cb, pbar) && coolOk(cb)) {
            rp = rsi[pbar];
            ok = rsiDeltaOk(rc, rp) && moveOk(cur, pv, i) && bullExtOk(rc) && (!q.useRibbonFilter || r0);
            if (ok) {
              if (cur < pv && rc > rp) { bullDiv = true; bullDiv_bar1 = pbar; bullDiv_bar2 = cb; bullDiv_pl1 = pv; bullDiv_pl2 = cur; break; }
              if (cur > pv && rc < rp) { hidBullDiv = true; bullDiv_bar1 = pbar; bullDiv_bar2 = cb; bullDiv_pl1 = pv; bullDiv_pl2 = cur; break; }
            }
          }
        }
      }
      /* DRAW */
      if (q.showBearDiv && bearDiv) { drawDiv(bearDiv_bar1, bearDiv_ph1, bearDiv_bar2, bearDiv_ph2, bearBase, bearCore, false, 'Bear Div', labelBgBear); lastDiv = 'Bear Div'; lastSigBar = bearDiv_bar2; }
      if (q.showHidBear && hidBearDiv) { drawDiv(bearDiv_bar1, bearDiv_ph1, bearDiv_bar2, bearDiv_ph2, hidBearBase, hidBearCore, true, 'Hid Bear', labelBgHBear); lastDiv = 'Hid Bear'; lastSigBar = bearDiv_bar2; }
      if (q.showBullDiv && bullDiv) { drawDiv(bullDiv_bar1, bullDiv_pl1, bullDiv_bar2, bullDiv_pl2, bullBase, bullCore, false, 'Bull Div', labelBgBull); lastDiv = 'Bull Div'; lastSigBar = bullDiv_bar2; }
      if (q.showHidBull && hidBullDiv) { drawDiv(bullDiv_bar1, bullDiv_pl1, bullDiv_bar2, bullDiv_pl2, hidBullBase, hidBullCore, true, 'Hid Bull', labelBgHBull); lastDiv = 'Hid Bull'; lastSigBar = bullDiv_bar2; }
      /* Pivot dots (plotted lookback bars back) */
      dBear[i] = q.showPivotDots && q.showBearDiv && bearDiv ? 1 : null;
      dBull[i] = q.showPivotDots && q.showBullDiv && bullDiv ? 1 : null;
      dHBear[i] = q.showPivotDots && q.showHidBear && hidBearDiv ? 1 : null;
      dHBull[i] = q.showPivotDots && q.showHidBull && hidBullDiv ? 1 : null;
      /* alertcondition()s, read on closed candles */
      aBe[i] = bearDiv; aBu[i] = bullDiv; aHBe[i] = hidBearDiv; aHBu[i] = hidBullDiv; aOB[i] = rsi[i] >= q.obLevel; aOS[i] = rsi[i] <= q.osLevel;
      /* OB/OS tint */
      tint[i] = rsi[i] >= q.obLevel ? (isGray ? col.new(rgb(0, 0, 0), 82) : col.new(bearCore, 72)) : rsi[i] <= q.osLevel ? (isGray ? col.new(rgb(90, 90, 90), 82) : col.new(bullCore, 72)) : null;
    }

    /* outputs, in the order the script declares them */
    var edge = rClr.map(function (c) { return col.new(c, q.edgeTrans); }), fillC = rClr.map(function (c) { return q.showRibbon ? col.new(c, q.fillTrans) : null; }), cen = rClr.map(function (c) { return col.new(c, 0); });
    var p = [
      { k: 'p', t: 'Ribbon Upper', v: upper.map(function (v) { return q.showRibbon && num(v) ? v : null; }), c: col.new(ribNeu, q.edgeTrans), cc: L.cc(edge), w: 1, s: 'line' },
      { k: 'p', t: 'Ribbon Lower', v: lower.map(function (v) { return q.showRibbon && num(v) ? v : null; }), c: col.new(ribNeu, q.edgeTrans), cc: L.cc(edge), w: 1, s: 'line' },
      { k: 'f', t: 'Fill', a: 0, b: 1, c: col.new(ribNeu, q.fillTrans), cc: L.cc(fillC) },
      { k: 'p', t: 'Ribbon Center', v: center.map(function (v) { return q.showCenter && num(v) ? v : null; }), c: col.new(ribNeu, 0), cc: L.cc(cen), w: q.centerW, s: 'line' },
      { k: 's', t: '● Bear Div', v: dBear, sh: 'circle', loc: 'abovebar', c: bearCircle, sz: 'tiny', off: -lb },
      { k: 's', t: '● Bull Div', v: dBull, sh: 'circle', loc: 'belowbar', c: bullCircle, sz: 'tiny', off: -lb },
      { k: 's', t: '● Hid Bear', v: dHBear, sh: 'circle', loc: 'abovebar', c: hidBearCircle, sz: 'tiny', off: -lb },
      { k: 's', t: '● Hid Bull', v: dHBull, sh: 'circle', loc: 'belowbar', c: hidBullCircle, sz: 'tiny', off: -lb },
      { k: 'bc', t: 'OB/OS Bar Tint', cc: L.cc(tint) }
    ];

    /* Dashboard (filled on the last bar) */
    var T = [];
    if (q.showDash && n) {
      var r = rsi[n - 1], last = n - 1;
      var rsiZone = r >= q.obLevel ? '⚠ OVERBOUGHT' : r <= q.osLevel ? '⚠ OVERSOLD' : r > 60 ? 'Bullish' : r < 40 ? 'Bearish' : 'Neutral';
      var rsiZoneColor = r >= q.obLevel ? (isGray ? txt : bearCore) : r <= q.osLevel ? (isGray ? subtxt : bullCore) : r > 60 ? bullCore : r < 40 ? bearCore : neuCore;
      var biasArrow = r > 55 ? '▲  Bullish' : r < 45 ? '▼  Bearish' : '◆  Neutral', biasColor = r > 55 ? bullCore : r < 45 ? bearCore : neuCore;
      var aBear = q.showBearDiv && bearDiv, aBull = q.showBullDiv && bullDiv, aHBear = q.showHidBear && hidBearDiv, aHBull = q.showHidBull && hidBullDiv;
      var lastC = lastDiv === 'Bear Div' ? bearCircle : lastDiv === 'Bull Div' ? bullCircle : lastDiv === 'Hid Bear' ? hidBearCircle : lastDiv === 'Hid Bull' ? hidBullCircle : schemeSub;
      var barsAgo = num(lastSigBar) ? String(last - lastSigBar) : '–';
      var cells = [
        { r: 0, c: 0, tx: 'RSI  DIV+', tc: schemeText, ts: 'normal', bg: schemeHdrBg, ha: 'left' },
        { r: 0, c: 1, tx: num(r) ? String(Math.round(r * 100) / 100) : 'NaN', tc: rsiZoneColor, ts: 'normal', bg: schemeHdrBg, ha: 'right' }
      ];
      function row(k, lbl, val, vc) { cells.push({ r: k, c: 0, tx: lbl, tc: schemeSub, ts: 'small', bg: schemeBg, ha: 'left' }, { r: k, c: 1, tx: val, tc: vc, ts: 'small', bg: schemeBg, ha: 'right' }); }
      row(1, 'Zone', rsiZone, rsiZoneColor);
      row(2, 'Bias', biasArrow, biasColor);
      row(3, 'Bear Div  ━━', aBear ? '● ACTIVE' : '–', aBear ? bearCircle : schemeSub);
      row(4, 'Bull Div  ━━', aBull ? '● ACTIVE' : '–', aBull ? bullCircle : schemeSub);
      row(5, 'Hid Bear  ╌╌', aHBear ? '● ACTIVE' : '–', aHBear ? hidBearCircle : schemeSub);
      row(6, 'Hid Bull  ╌╌', aHBull ? '● ACTIVE' : '–', aHBull ? hidBullCircle : schemeSub);
      row(7, 'Last (' + barsAgo + ')', lastDiv, lastC);
      var pos = { 'Top Right': 'top_right', 'Top Left': 'top_left', 'Bottom Right': 'bottom_right' }[q.dashPosition] || 'bottom_left';
      T.push({ pos: pos, nc: 2, nr: 8, bg: schemeBg, bw: 1, bc: schemeBorder, fw: 1, fc: schemeBorder, cells: cells });
    }
    return { p: p, G: lines, L: labels, T: T, A: [aBe, aBu, aHBe, aHBu, aOB, aOS] };
  }

  I.PUB.reg('rsiextdiv', {
    title: 'RSI Extension + Divergence', short: 'RSI + Div', cat: 'mom', after: 'rsidiv', inputs: IN, run: run,
    alerts: ['Bearish Divergence', 'Bullish Divergence', 'Hidden Bearish Divergence', 'Hidden Bullish Divergence', 'RSI Overbought', 'RSI Oversold'],
    desc: {
      en: 'TheRealDrip2Rip · MPL 2.0 · RSI divergences (regular and hidden) drawn on price, filtered by a T3 ribbon, with overbought/oversold candle tint and a dashboard',
      fa: 'TheRealDrip2Rip · MPL 2.0 · واگرایی‌های RSI (عادی و مخفی) روی نمودار قیمت با فیلتر روبان T3، رنگ کندل در اشباع خرید و فروش و داشبورد',
      ckb: 'TheRealDrip2Rip · MPL 2.0 · جیابوونەوەکانی RSI (ئاسایی و شاراوە) لەسەر نرخ، بە فیلتەری ڕیبۆنی T3، ڕەنگی مۆم لە زۆر کڕین و زۆر فرۆشتن و داشبۆرد',
      ar: 'TheRealDrip2Rip · MPL 2.0 · تباعدات RSI (العادية والمخفية) على السعر مع فلتر شريط T3 وتلوين الشموع في التشبع الشرائي والبيعي ولوحة معلومات'
    }
  });
})();
