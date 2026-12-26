/* Author: Omid Dabbaghchi Mokri. entekhab.net — /market/ risk centre: the arithmetic of the calculators and of the OCO planner.
   Everything here is arithmetic done in the visitor's browser on the numbers they type. Nothing is sent anywhere, no
   exchange is contacted and NO ORDER IS EVER PLACED: the OCO tab is a plan — what each outcome of a bracket would pay —
   not an order ticket. Each tab shows its formula under the result, so a number can be checked by hand.
   The maths lives here, in P.calc (pure functions, tested by tests/test_pro_calc.js and, against a second calculation,
   tests/test_pro_risk.js); the window (risk.js) only reads inputs, calls them and prints. Inputs are validated: a stop on the wrong side of the entry, a zero distance, a probability
   outside 0–100 or a non-number gives a message, never a figure. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {};
  var C = P.calc = {};

  /* position size from the money at risk.
     perUnit = |entry − stop| + fee·(entry + stop) + slip        what one unit loses when the stop is hit
     qty     = (balance · risk%) / perUnit */
  C.position = function (o) {
    var bal = +o.balance, rp = +o.riskPct, e = +o.entry, s = +o.stop, tp = o.target === '' || o.target == null ? NaN : +o.target, fee = (+o.feePct || 0) / 100, slip = +o.slip || 0;
    var ct = o.contract === 'spot' || o.contract === 'inverse' ? o.contract : 'linear', mode = o.marginMode === 'cross' ? 'cross' : 'isolated', mmr = (+o.mmrPct || 0) / 100;
    var lev = o.leverage === '' || o.leverage == null ? 1 : +o.leverage;
    if (!(bal > 0) || !(rp > 0) || !(e > 0) || !(s > 0)) return { err: 'num' };
    if (rp > 100) return { err: 'risk' };
    if (e === s) return { err: 'dist' };
    var long = o.side ? o.side === 'long' : s < e;
    if (long ? s >= e : s <= e) return { err: 'side' };
    if (isFinite(tp) && (long ? tp <= e : tp >= e)) return { err: 'tp' };
    if (ct === 'spot') { if (!long) return { err: 'spotShort' }; lev = 1; }
    if (!(lev >= 1) || lev > 500) return { err: 'lev' };
    if (!(slip >= 0) || !(mmr >= 0 && mmr < 0.5)) return { err: 'num' };
    var risk = bal * rp / 100, per = Math.abs(e - s) + fee * (e + s) + slip, qty = risk / per, notional = qty * e, margin = notional / lev;
    var r = { long: long, risk: risk, perUnit: per, qty: qty, notional: notional, margin: margin, marginOk: margin <= bal, fees: qty * fee * (e + s),
      contract: ct, marginMode: mode, mmrPct: mmr * 100,
      breakeven: long ? e * (1 + fee) / (1 - fee) : e * (1 - fee) / (1 + fee), liq: null };
    /* liquidation — a SIMPLIFIED ESTIMATE, never an exchange's figure: one position, isolated margin, margin = notional ÷
       leverage, maintenance margin = mmr × notional at the liquidation price, fees, funding and the exchange's tiers and
       mark price left out.  linear:  long  p = e(1 − 1/L)/(1 − mmr)    short  p = e(1 + 1/L)/(1 + mmr)
       inverse (settled in the coin):  long  p = e(1 + mmr)/(1 + 1/L)    short  p = e(1 − mmr)/(1 − 1/L)
       Spot has none. Cross margin has no single price: it depends on the whole wallet, so none is shown. */
    if (ct === 'spot') r.liqWhy = 'spot';
    else if (mode === 'cross') r.liqWhy = 'cross';
    else {
      var L = lev, p = ct === 'linear' ? (long ? e * (1 - 1 / L) / (1 - mmr) : e * (1 + 1 / L) / (1 + mmr)) : (long ? e * (1 + mmr) / (1 + 1 / L) : (L > 1 ? e * (1 - mmr) / (1 - 1 / L) : Infinity));
      if (isFinite(p) && p > 0) { r.liq = p; r.liqModel = 'simplified'; r.liqBeforeStop = long ? p >= s : p <= s; } else r.liqWhy = 'none';
    }
    if (isFinite(tp)) { var gain = Math.abs(tp - e) - fee * (e + tp); r.profit = qty * gain; r.rr = gain / per; }
    return r;
  };

  /* what a win rate and a reward:risk are worth.  EV = p·RR − (1 − p)   in units of the risk (R) */
  C.expectancy = function (o) {
    var p = +o.winPct / 100, rr = +o.rr;
    if (!(p >= 0 && p <= 1) || !(rr > 0)) return { err: 'num' };
    return { ev: p * rr - (1 - p), breakevenWin: 100 / (1 + rr), profitFactor: p === 1 ? Infinity : p * rr / (1 - p) };
  };

  /* Kelly fraction for a bet that wins RR with probability p:  f* = p − (1 − p)/RR.  Never above 100%, never below 0. */
  C.kelly = function (o) {
    var p = +o.winPct / 100, rr = +o.rr;
    if (!(p >= 0 && p <= 1) || !(rr > 0)) return { err: 'num' };
    var f = p - (1 - p) / rr; return { full: Math.max(0, f) * 100, half: Math.max(0, f) * 50, quarter: Math.max(0, f) * 25, edge: f > 0 };
  };

  /* compound growth with a contribution at the end of each period:
     B(n) = P·(1+r)^n + c·((1+r)^n − 1)/r        (r = 0: P + c·n) */
  C.compound = function (o) {
    var Pv = +o.start, r = +o.ratePct / 100, n = Math.floor(+o.periods), c = +o.add || 0;
    if (!(Pv >= 0) || !isFinite(r) || r <= -1 || !(n >= 1) || n > 1200 || !isFinite(c)) return { err: 'num' };
    var curve = [Pv], b = Pv; for (var i = 0; i < n; i++) { b = b * (1 + r) + c; curve.push(b); }
    var g = Math.pow(1 + r, n), fin = r === 0 ? Pv + c * n : Pv * g + c * (g - 1) / r;
    return { final: fin, paidIn: Pv + c * n, gain: fin - Pv - c * n, curve: curve };
  };

  /* a loss of d% needs a gain of d/(1 − d) to get back; n losses in a row of r% each leave (1 − r)^n */
  C.drawdown = function (o) {
    var d = +o.ddPct / 100, r = +o.riskPct / 100, n = Math.floor(+o.losses || 0);
    if (!(d >= 0 && d < 1)) return { err: 'num' };
    var out = { recover: d / (1 - d) * 100 };
    if (r > 0 && r < 1 && n >= 1 && n <= 1000) { out.afterStreak = (1 - Math.pow(1 - r, n)) * 100; out.streakRecover = (1 / Math.pow(1 - r, n) - 1) * 100; }
    return out;
  };

  /* the chance of a drawdown of D% within N trades, risking a fixed share of the equity each time.
     A simulation, not a formula: `paths` random sequences from a seeded generator (so the same inputs always give the
     same answer). A win adds risk·RR, a loss takes risk; a path is "ruined" once it stands D% under its own peak. */
  C.ruin = function (o) {
    var p = +o.winPct / 100, rr = +o.rr, r = +o.riskPct / 100, D = +o.ddPct / 100, N = Math.floor(+o.trades), paths = Math.floor(+o.paths || 4000);
    if (!(p >= 0 && p <= 1) || !(rr > 0) || !(r > 0 && r < 1) || !(D > 0 && D < 1) || !(N >= 1) || N > 5000 || !(paths >= 100) || paths > 20000) return { err: 'num' };
    var seed = 0x2F6E2B1 >>> 0; function rnd() { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; }
    /* fan: how the accounts spread on the way, at up to 40 moments (o.fan): the 5th, 25th, 50th, 75th and 95th of a hundred */
    var hit = 0, ends = [], gap = o.fan ? Math.max(1, Math.ceil(N / 40)) : 0, at = []; if (gap) for (var g = gap; g < N + gap; g += gap) at.push({ n: Math.min(g, N), v: [] });
    for (var k = 0; k < paths; k++) {
      var eq = 1, peak = 1, dead = false, c = 0;
      for (var i = 0; i < N; i++) { eq *= rnd() < p ? 1 + r * rr : 1 - r; if (eq > peak) peak = eq; else if (eq <= peak * (1 - D)) dead = true; if (gap && (i + 1 === N || (i + 1) % gap === 0)) at[c++].v.push(eq); if (dead) break; }
      if (gap) for (; c < at.length; c++) at[c].v.push(eq);                  /* trading stops at the limit: the account stays where it was */
      if (dead) hit++; ends.push(eq);
    }
    function up(a, b) { return a - b; } ends.sort(up);
    var out = { prob: hit / paths * 100, median: (ends[Math.floor(paths / 2)] - 1) * 100, low: (ends[Math.floor(paths * 0.05)] - 1) * 100, high: (ends[Math.floor(paths * 0.95)] - 1) * 100, paths: paths };
    if (gap) out.fan = at.map(function (x) { x.v.sort(up); return { n: x.n, q: [0.05, 0.25, 0.5, 0.75, 0.95].map(function (f) { return (x.v[Math.floor(paths * f)] - 1) * 100; }) }; });
    return out;
  };

  /* a bracket (entry, one stop, up to three targets that each close a share of the position) and what every way it can
     end pays, in R (multiples of the money at risk). After a target the rest of the position is still protected by the
     stop — at its first price, or at the entry when "stop to break-even after TP1" is on. This is a PLAN: the linked
     orders are followed on paper (a filled target cancels that share of the stop, the stop cancels what is left). */
  C.oco = function (o) {
    var e = +o.entry, s = +o.stop, risk = +o.risk || 0, be = !!o.breakeven, tg = (o.targets || []).filter(function (t) { return t && t.price !== '' && t.price != null; }).map(function (t) { return { p: +t.price, q: +t.pct }; });
    if (!(e > 0) || !(s > 0) || e === s) return { err: 'num' };
    var long = s < e, R = Math.abs(e - s);
    if (!tg.length || tg.length > 3) return { err: 'tg' };
    for (var i = 0; i < tg.length; i++) { if (!(tg[i].p > 0) || !(tg[i].q > 0) || (long ? tg[i].p <= e : tg[i].p >= e)) return { err: 'tp' }; if (i && (long ? tg[i].p <= tg[i - 1].p : tg[i].p >= tg[i - 1].p)) return { err: 'order' }; }
    var tot = tg.reduce(function (a, t) { return a + t.q; }, 0); if (Math.abs(tot - 100) > 0.01) return { err: 'pct' };
    var rows = [], banked = 0, left = 1;
    rows.push({ hit: 0, r: -1 });                                        /* stopped before any target */
    for (i = 0; i < tg.length; i++) {
      banked += tg[i].q / 100 * Math.abs(tg[i].p - e) / R; left -= tg[i].q / 100;
      if (i < tg.length - 1) rows.push({ hit: i + 1, r: banked + left * (be ? 0 : -1) });   /* this target, then the stop on the rest */
      else rows.push({ hit: i + 1, r: banked, all: true });
    }
    rows.forEach(function (x) { x.money = x.r * risk; });
    return { long: long, R: R, rows: rows, best: banked };
  };

  /* ---- the figures the risk centre works with (risk.js) — Omid Dabbaghchi Mokri */
  /* a typed number: Persian and Arabic digits, thousands separators and a Persian decimal point; anything else is no number */
  C.num = function (v) {
    v = String(v == null ? '' : v).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/٫/g, '.').replace(/−/g, '-').replace(/[,٬\s\u200e\u200f]/g, '');
    return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(v) ? +v : NaN;
  };
  /* average true range over n candles, Wilder's smoothing, as the ATR indicator draws it: the mean of the first n true ranges,
     then ATR = (ATR·(n−1) + TR) ÷ n */
  C.atr = function (bars, n) {
    n = n || 14; if (!bars || bars.length < n + 1) return null; var a = 0, i, tr;
    for (i = 1; i < bars.length; i++) { var b = bars[i], p = bars[i - 1].c; tr = Math.max(b.h - b.l, Math.abs(b.h - p), Math.abs(b.l - p)); a = i <= n ? a + tr / n : (a * (n - 1) + tr) / n; }
    return a > 0 ? a : null;
  };
  /* the size of a position when the account is in another currency than the price, in lots where the market has them.
     rate: account currency for one unit of the price's currency.  lot: units in one lot (forex 100,000 · gold 100 ounces).
     step: the smallest part of a lot that can be traded (0: any); the size is rounded DOWN to it, so the loss never exceeds
     the risk chosen. Money comes back in the account's currency, prices in the market's own. */
  C.size = function (o) {
    var bal = +o.balance, rate = o.rate == null ? 1 : +o.rate, lot = +o.lot > 0 ? +o.lot : 1, step = +o.step > 0 ? +o.step : 0, money = o.riskUnit === 'm' ? +o.risk : bal * +o.risk / 100;
    if (!(bal > 0)) return { err: 'bal' }; if (!(money > 0) || money > bal) return { err: 'risk' }; if (!(rate > 0)) return { err: 'rate' };
    var r = C.position({ balance: bal / rate, riskPct: money / bal * 100, entry: o.entry, stop: o.stop, target: o.target, side: o.side, leverage: o.leverage, feePct: o.feePct, slip: o.slip, contract: o.contract, marginMode: o.marginMode, mmrPct: o.mmrPct });
    if (r.err) return r;
    var want = r.qty, lots = want / lot, k = 1; if (step) { lots = Math.floor(lots / step * (1 + 1e-12) + 1e-9) * step; k = lots * lot / want; }
    var out = { long: r.long, qty: want * k, lots: lots, wanted: want / lot, rounded: k < 1 - 1e-9, tooSmall: k === 0, smallest: step ? step * lot * r.perUnit * rate : 0, risk: money * k, riskPct: money * k / bal * 100, perUnit: r.perUnit,
      dist: Math.abs(+o.entry - +o.stop), distPct: Math.abs(+o.entry - +o.stop) / +o.entry * 100, notional: r.notional * k * rate, margin: r.margin * k * rate, fees: r.fees * k * rate, breakeven: r.breakeven, liq: r.liq, liqWhy: r.liqWhy, liqBeforeStop: r.liqBeforeStop, contract: r.contract, marginMode: r.marginMode };
    out.marginOk = out.margin <= bal; out.x = out.notional / bal; if (r.profit != null) { out.profit = r.profit * k * rate; out.rr = r.rr; out.winNeed = 100 / (1 + r.rr); }
    /* funding: paid once per interval on the position's value; a positive rate is paid by longs and received by shorts */
    var fr = +o.fundingPct, h = +o.hours, iv = +o.fundHrs > 0 ? +o.fundHrs : 8; if (r.contract !== 'spot' && fr && h > 0) out.funding = out.notional * fr / 100 * Math.floor(h / iv) * (r.long ? 1 : -1);
    return out;
  };
  /* the smallest leverage whose margin fits the balance (1 when it fits anyway) */
  C.minLev = function (notional, balance) { return notional > 0 && balance > 0 ? Math.max(1, Math.ceil(notional / balance * 10 - 1e-9) / 10) : null; };
  /* the average growth of the account per trade when a share f of it is risked each time:  g(f) = p·ln(1 + f·RR) + (1 − p)·ln(1 − f).
     Its highest point is Kelly's fraction */
  C.growth = function (winPct, rr, f) { var p = winPct / 100; return f >= 1 ? (p >= 1 ? Math.log(1 + f * rr) : -Infinity) : p * Math.log(1 + f * rr) + (1 - p) * Math.log(1 - f); };
  /* the chance that n trades hold at least one run of k losses in a row, losses coming with probability q each time:
     s[j] = chance of standing at j losses in a row with no full run so far */
  C.runs = function (lossPct, k, n) {
    var q = lossPct / 100; if (!(q >= 0 && q <= 1) || !(k >= 1) || !(n >= 1) || n > 20000 || k > 1000) return null; if (k > n) return 0;
    var s = [1], hit = 0, i, j; for (j = 1; j < k; j++) s.push(0);
    for (i = 0; i < n; i++) { var t = [0], a = 0; for (j = 0; j < k; j++) { a += s[j]; if (j + 1 < k) t[j + 1] = s[j] * q; else hit += s[j] * q; } t[0] = a * (1 - q); s = t; }
    return Math.min(100, hit * 100);
  };
})();
