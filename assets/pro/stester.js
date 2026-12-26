/* Author: Omid Dabbaghchi Mokri. entekhab.net — /market/ the Strategy Tester, docked under the chart the way TradingView docks it.
   It opens from Tools › Backtest and from the bottom bar. With no strategy on the chart it says so and offers ready ones,
   each a click away; with one (picked here, from Indicators › Strategies, or written in the code editor) it shows the
   report: Overview (equity with drawdown and buy & hold), Performance, Trades analysis, Ratios and capital efficiency,
   List of trades, Properties; a range of dates; the strategy's own settings; the optimizer (stopt.js); CSV files.
   The strategy is recalculated when the chart's symbol or timeframe changes and on every closed bar. Trades are drawn on the
   chart as TradingView draws them. Everything runs in this browser on past prices: no order is sent anywhere.
   A strategy the visitor wrote in Pine runs in the script engine (upine.js), which gives its own trades and equity. */
(function () {
  'use strict';
  var P = window.PRO, A = P && P.app; if (!A || !P.bt) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$, d = document;
  var KEY = 'ek_pro_std';
  /* hid: the panel was closed with × (the strategy stays on the chart); mk: the trades are drawn on the chart */
  var V = Object.assign({ hgt: 0, tab: 'ov', min: 0, max: 0, hid: 0, eq: 1, dd: 1, bh: 0, ex: 0, abs: 1, rng: 'chart', from: '', to: '', desc: 1, sort: 'n', mk: 1 }, P.store.get(KEY, {}) || {});
  function keep() { P.store.set(KEY, V); }
  var TABS = [['ov', 'st_ov'], ['perf', 'st_perf'], ['ta', 'st_ta'], ['rr', 'bk_eff'], ['lt', 'st_lt'], ['pp', 'st_props']];
  var RANGES = [['chart', 0], ['d7', 7], ['d30', 30], ['d90', 90], ['d365', 365], ['all', -1], ['custom', -2]];
  var PICKS = ['macross', 'st', 'rsi', 'macd', 'bb', 'donch', 'smacross', 'psar'], WARM = 300, FEW = 30;
  var cur = null, seq = 0, timer = null, shown = 50, open = 0, sel = 0;

  /* ================================================================ the strategy behind an id */
  function strat(id) {
    var B = P.btStrats || {};
    if (B[id]) return B[id];
    if (P.script && P.script.strat) return P.script.strat(id);
    return null;
  }
  function sname(id) { var S = strat(id); return S && S.name ? S.name : S ? T('sg_' + id) : T('strategy'); }
  function params(cell) { var s = cell.cfg.strat, S = strat(s.id), q = {}; Object.keys(S.p || {}).forEach(function (k) { var v = s.q && s.q[k]; q[k] = isFinite(v) && v > 0 || (S.zero && S.zero[k] && isFinite(v)) ? +v : S.p[k]; }); return q; }
  /* the account of a strategy: the page's own default, what a script's strategy() line asks for, then what was set here.
     A capital set on one currency goes over to another at the same size (half the default there is half of it here): balh is
     the currency it was set in, balk its share of the default */
  function qh(sym) { var c = quote(sym), v = 0; for (var i = 0; i < c.length; i++) v = (v * 31 + c.charCodeAt(i)) % 1e9; return v; }
  function props(cell) {
    var s = cell.cfg.strat, S = strat(s.id) || {}, sym = cell.cfg.sym, c = P.bt.forSym(sym), pr = Object.assign({}, s.pr);
    if (pr.balh != null) { if (pr.balh !== qh(sym)) { if (pr.balk > 0) pr.bal = +(P.bt.defBal(sym) * pr.balk).toPrecision(6); else delete pr.bal; } } else if (pr.bal === 10000) delete pr.bal;
    return P.bt.sane(Object.assign({}, c, S.pr || {}, pr));
  }
  function quote(sym) { return P.bt.quote(sym); }
  function dg(v) { var t = Math.abs(v); return t >= 1 || t === 0 ? 2 : Math.min(8, 1 - Math.floor(Math.log10(t))); }
  function money(v, sym) {                     /* the tester shows cash with two decimals, as TradingView does; a result under 1 keeps two figures */
    var t = P.bt.money(v, sym); if (Math.abs(v) >= 100 || !/\.\d/.test(t)) return t;
    var a = Math.abs(v) < 5e-9 ? 0 : v;
    return (a < 0 ? '\u2212' : '') + Math.abs(a).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: dg(a) });
  }
  function pct(v) { return P.bt.pct(Math.abs(v) < 0.005 ? 0 : v); }
  function pc0(v) { return (v < -0.004999 ? '\u2212' : '') + Math.abs(v).toFixed(2) + '%'; }
  function int(v) { return Math.round(v).toLocaleString('en-US'); }
  function ud(v) { return v > 0 ? 'up' : v < 0 ? 'dn' : ''; }
  function N(t, cls) { return '<bdi dir="ltr" class="pm-num ' + (cls || '') + '">' + t + '</bdi>'; }
  function cash(v, sym, cls) { return N(money(v, sym), cls) + ' <small>' + esc(quote(sym)) + '</small>'; }
  function day(t) { return A.fmtD(t, 'date'); }                  /* a date in a sentence: in the reader's language and calendar */
  function rtl() { return A.RTL(); }

  /* ================================================================ running */
  function range() { return (RANGES.filter(function (x) { return x[0] === V.rng; })[0] || [])[1] || 0; }
  function from(last) {                                /* the first second of the chosen dates; null: as far back as the candles go */
    var dd = range(), f; if (dd > 0) return last - dd * 86400;
    if (V.rng === 'custom') { f = Date.parse(V.from + 'T00:00:00Z') / 1000; if (isFinite(f)) return f; }
    return null;
  }
  function wantBars(cell) {
    var n = cell.replay ? cell.replay.i + 1 : cell.bars.length, sec = cell.tfSec() || 86400; if (!n || V.rng === 'chart') return 0;
    if (V.rng === 'all') return 20000;
    var last = cell.bars[n - 1].t, f = from(last); if (f == null) return 0;
    return Math.min(20000, Math.ceil((last - f) / sec) + 2 + WARM);
  }
  function key(cell) { var c = cell.cfg; return [c.sym, c.tf, c.ex || '', c.strat ? c.strat.id : ''].join('|'); }
  /* «Chart range» is what the chart held when the test began. Going to an early trade makes the chart read older candles; the
     test must not change under the reader for that, so its first candle stays put until «include them» is pressed (candles
     that come within the first seconds belong to the first load) */
  function start0(cell, bars) {
    var k = cell.cfg.sym + '|' + cell.cfg.tf + '|' + (cell.cfg.ex || ''), H = cell._st0, t = bars[0].t;
    if (!H || H.k !== k || t > H.t || (t < H.t && Date.now() - H.at < 4000)) H = cell._st0 = { k: k, t: t, at: H && H.k === k && t <= H.t ? H.at : Date.now() };
    return H.t;
  }
  function isBTC(sym) { return String(sym).replace(/_[A-Z]{3}$/, '') === 'BTC'; }
  function fail(cell, err, o) { cur = Object.assign({ cell: cell, key: key(cell), err: err }, o); marks(cell, null); render(); }
  function run(cell) {
    var s = cell && cell.cfg.strat; if (!s || cell.blind) return;
    var S = strat(s.id), my = ++seq, k0 = key(cell);
    if (!S) return fail(cell, T('st_gone'), { pick: 1 });
    if (S.btc && !isBTC(cell.cfg.sym)) return fail(cell, T('bk_btcOnly'), { pick: 1 });
    if (V.rng === 'custom' && V.from && V.to && V.from > V.to) return fail(cell, T('bk_badRange'));
    if (!cell.bars.length) { cur = null; render(); return; }                  /* its candles are on their way (or not: wait() tells) */
    if (cur && cur.key === k0 && cur.cell === cell) cur.busy = 1; else cur = { cell: cell, key: k0, busy: 1 };
    paintBusy();
    var less = 0, own = cell.replay ? cell.bars.slice(0, cell.replay.i + 1) : cell.bars.slice();
    if (V.rng === 'chart' && !cell.replay) { var s0 = start0(cell, own); own = own.filter(function (b) { return b.t >= s0; }); }
    Promise.all([(V.rng === 'chart' ? Promise.resolve(own) : P.bt.barsFor(cell, wantBars(cell))).catch(function () { less = 1; return own; }), S.btc ? P.bt.sigsFor(cell.cfg.sym) : []]).then(function (r) {
      if (my !== seq || !cell.cfg.strat || key(cell) !== k0) return;
      var all = r[0], q = params(cell), cfg = props(cell), last = all.length ? all[all.length - 1].t : 0, f0 = from(last), to = V.rng === 'custom' && V.to ? Date.parse(V.to + 'T00:00:00Z') / 1000 + 86399 : 0;
      if (S.btc && !r[1].length) return fail(cell, T('bk_noSig'), { again: 1 });
      var bars = all.filter(function (b) { return (f0 == null || b.t >= f0) && (!to || b.t <= to); });
      if (all.length < 30) return fail(cell, T('bk_young', { n: A.loc(all.length) }));
      if (bars.length < 2) return fail(cell, T('bk_noBars', { a: day(all[0].t), b: day(last) }));
      if (S.vm) return runVm(cell, s, all, bars, f0, less, my, k0);
      var ctx = { sigs: r[1], from: f0 == null ? 0 : bars[0].t, to: to }, acct;
      try { acct = P.btRun(cell.cfg.sym, all, S, q, cfg, ctx); } catch (e) { return fail(cell, T('bk_scriptErr')); }
      /* the source answers with fewer candles than the dates ask for: said on screen, never passed over */
      var miss = less ? T('bk_less', { n: A.loc(bars.length) }) : f0 != null && all[0].t > f0 + 3 * 86400 && all[0].t >= bars[0].t ? T('bk_short', { d: day(all[0].t) }) : '';
      cur = { cell: cell, key: k0, id: s.id, q: q, cfg: cfg, bars: bars, all: all, ctx: ctx, acct: acct, m: metrics(acct, bars, cell.tfSec()), miss: miss, less: less, at: Date.now() };
      marks(cell, acct); render();
    }).catch(function () { if (my === seq) fail(cell, T('bk_net'), { again: 1 }); });
  }
  /* a Pine strategy of the visitor: the engine sees every candle there is and places orders only inside the chosen dates. Its
     trades and equity are put in the shape of the tester's own account, so every tab reads both kinds the same way */
  function runVm(cell, s, all, bars, f0, less, my, k0) {
    marks(cell, null);                                                     /* the script draws its own marks on the chart */
    P.UP.report(cell, s.id, all, bars[0].t, bars[bars.length - 1].t).then(function (r) {
      if (my !== seq || !cell.cfg.strat || key(cell) !== k0) return; var X = r && r.ok && r.strat;
      if (!X) return fail(cell, r && r.errors && r.errors[0] ? P.UP.say(r.errors[0]) : T('needMore'));
      var pp = X.props, k1 = Math.max(0, bi(bars, bars[0].t));
      /* ru and dd are cash: back to the highest and the lowest price a trade lived through */
      var hl = function (o, sd, e, q, ru, dd) { o.mx = e + (sd > 0 ? ru : dd) / q; o.mn = e - (sd > 0 ? dd : ru) / q; return o; };
      var tr = X.trades.map(function (t) { var v = t.ep * t.q; return hl({ side: t.d, entry: t.ep, exit: t.xp, qty: t.q, t0: t.et, t1: t.xt, pnl: t.pnl, pct: v > 0 ? t.pnl / v * 100 : 0, ret: t.pnl / pp.cap * 100, why: 'vm', nm: t.xc || t.xi, fee: t.com }, t.d, t.ep, t.q, t.ru, t.dd); });
      var L = X.open.map(function (l) { return hl({ entry: l.ep, qty: l.q, t: l.et, margin: l.ep * l.q, fee: l.com }, l.d, l.ep, l.q, l.ru, l.dd); });
      /* how much was held at once: every entry and exit in order of time */
      var ev = [], mq = { 1: 0, '-1': 0 }, hq = { 1: 0, '-1': 0 }, cash = 0, mmax = 0, msum = 0, j = 0;
      tr.forEach(function (t) { ev.push([t.t0, 1, t.side, t.qty, t.qty * t.entry], [t.t1, 0, t.side, -t.qty, -t.qty * t.entry]); }); X.open.forEach(function (l) { ev.push([l.et, 1, l.d, l.q, l.q * l.ep]); });
      ev.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      bars.forEach(function (b) { for (; j < ev.length && ev[j][0] <= b.t; j++) { hq[ev[j][2]] += ev[j][3]; cash += ev[j][4]; mq[ev[j][2]] = Math.max(mq[ev[j][2]], hq[ev[j][2]]); mmax = Math.max(mmax, cash); } msum += Math.max(0, cash); });
      var sum = function (k) { return X.open.reduce(function (a, l) { return a + l.q * (k ? l.ep : 1); }, 0); }, top = function (v, p) { return p > 0 ? v / p * 100 : 0; };
      var acct = { cfg: { sl: 0, tp: 0 }, trades: tr, start: pp.cap, bal: pp.cap + X.net, fees: X.comm, nb: bars.length, nin: X.bars, rej: 0, px: X.px, lastT: bars[bars.length - 1].t, orders: [], mq: mq, mmax: mmax, msum: msum,
        ddi: X.dd, ddib: top(X.dd, X.ddp), ddt: X.dd, ddtb: top(X.dd, X.ddp), rui: X.ru, ruib: top(X.ru, X.rup),
        curve: X.curve.map(function (e, i) { return bars[k1 + i] ? { t: bars[k1 + i].t, e: e } : null; }).filter(Boolean), pos: L.length ? { side: X.open[0].d, entry: sum(1) / sum(0), qty: sum(0), t: L[0].t, margin: sum(1), lev: 1, legs: L } : null, equity: function () { return X.eq; } };
      cur = { cell: cell, key: k0, id: s.id, q: {}, cfg: { bal: pp.cap, size: 0, lev: 1, fee: 0, slip: 0, sl: 0, tp: 0, trail: 0, dir: 'both', vm: pp }, bars: bars, all: all, ctx: {}, acct: acct, vm: X, m: metrics(acct, bars, cell.tfSec()),
        miss: less ? T('bk_less', { n: A.loc(bars.length) }) : f0 != null && all[0].t > f0 + 3 * 86400 && all[0].t >= bars[0].t ? T('bk_short', { d: day(all[0].t) }) : '', less: less, at: Date.now() };
      render();
    }, function () { if (my === seq) fail(cell, T('bk_scriptErr')); });
  }
  function later(cell, ms) { clearTimeout(timer); timer = setTimeout(function () { if (cell.cfg.strat && cell === A.active()) run(cell); }, ms || 60); }
  /* a chart whose source doesn't answer never says «data»: the panel looks every second, and says so */
  var waiter = null;
  function wait(cell) {
    clearTimeout(waiter); waiter = setTimeout(function () {
      if (cell !== A.active() || !cell.cfg.strat || cur && cur.key === key(cell) && (cur.acct || cur.err)) return;
      if (cell.bars.length) return run(cell);
      if (cell.feed && cell.feed.state === 'error') return fail(cell, T('bk_noPx', { s: P.pair(cell.cfg.sym) }), { reload: 1 });
      wait(cell);
    }, 1000);
  }

  /* ================================================================ the numbers TradingView shows */
  function bi(bars, t) { var lo = 0, hi = bars.length - 1, r = -1; while (lo <= hi) { var m = (lo + hi) >> 1; if (bars[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
  function metrics(acct, bars, sec) {
    var st = P.bt.stats(acct, bars, sec), cum = 0, side1 = acct.pos ? acct.pos.side : 0, px = acct.px;
    /* a trade as a row: g.mx and g.mn are the highest and lowest price it lived through (on its last bar only as far as the
       price had gone when it closed), so a trade that ends at a bar's open doesn't carry the rest of that bar */
    var row = function (t, n, op) {
      var up = Math.max(0, t.side > 0 ? t.mx - t.entry : t.entry - t.mn), dn = Math.max(0, t.side > 0 ? t.entry - t.mn : t.mx - t.entry); cum += t.pnl;
      return { n: n, t: t, open: op, ru: up * t.qty, rup: up / t.entry * 100, dd: dn * t.qty, ddp: dn / t.entry * 100, cum: cum, cump: cum / acct.start * 100, fee: t.fee, bars: Math.max(0, bi(bars, t.t1) - bi(bars, t.t0)) };
    };
    var tr = acct.trades.map(function (t, k) { return row(t, k + 1); });
    /* the open position: worth what the last price makes it, less the commission already paid */
    var op = acct.pos ? acct.pos.legs.map(function (g, k) { var pnl = g.qty * (px - g.entry) * side1 - g.fee; return row({ side: side1, entry: g.entry, exit: px, qty: g.qty, t0: g.t, t1: null, pnl: pnl, pct: pnl / g.margin * 100, mx: g.mx, mn: g.mn, fee: g.fee, why: 'open' }, tr.length + k + 1, 1); }) : [];
    function side(sg) {
      var a = tr.filter(function (x) { return !sg || x.t.side === sg; }), o = op.filter(function (x) { return !sg || x.t.side === sg; });
      var w = a.filter(function (x) { return x.t.pnl > 0; }), l = a.filter(function (x) { return x.t.pnl < 0; }), sum = function (z, f) { return z.reduce(function (s, x) { return s + f(x); }, 0); };
      var pnl = function (x) { return x.t.pnl; }, pp = function (x) { return x.t.pct; }, gp = sum(w, pnl), gl = -sum(l, pnl), n = a.length;
      var mx = function (z, f, sgn) { return z.length ? z.reduce(function (m, x) { var v = f(x); return sgn * v > sgn * m ? v : m; }, f(z[0])) : null; };
      return {
        n: n, w: w.length, l: l.length, e: n - w.length - l.length, o: o.length, opl: sum(o, pnl), net: gp - gl, gp: gp, gl: gl, pf: gl > 0 ? gp / gl : gp > 0 ? Infinity : null,
        pp: n ? w.length / n * 100 : null, fee: sum(a.concat(o), function (x) { return x.fee; }),
        avg: n ? (gp - gl) / n : null, avgp: n ? sum(a, pp) / n : null,
        avgw: w.length ? gp / w.length : null, avgwp: w.length ? sum(w, pp) / w.length : null,
        avgl: l.length ? -gl / l.length : null, avglp: l.length ? sum(l, pp) / l.length : null,
        ratio: w.length && l.length && gl > 0 ? (gp / w.length) / (gl / l.length) : null,
        lw: mx(w, pnl, 1), lwp: mx(w, pp, 1), ll: mx(l, pnl, -1), llp: mx(l, pp, -1),
        ab: n ? sum(a, function (x) { return x.bars; }) / n : null, abw: w.length ? sum(w, function (x) { return x.bars; }) / w.length : null, abl: l.length ? sum(l, function (x) { return x.bars; }) / l.length : null,
        maxq: sg ? acct.mq[sg] : Math.max(acct.mq[1], acct.mq[-1])
      };
    }
    /* run-up and drawdown on candle closes: from the bar-by-bar equity, with every stretch under an earlier high (its depth and length) */
    var C = acct.curve, lo = acct.start, hi = acct.start, ru = 0, rup = 0, dd = 0, ddp = 0, falls = [], f = null;
    C.forEach(function (c, i) {
      if (c.e < lo) lo = c.e; if (c.e - lo > ru) { ru = c.e - lo; rup = lo > 0 ? ru / lo * 100 : 0; }
      if (c.e >= hi) { hi = c.e; if (f) { f.n = i - f.i; falls.push(f); f = null; } } else { if (!f) f = { i: Math.max(0, i - 1), d: 0 }; f.d = Math.max(f.d, hi - c.e); }
      if (hi - c.e > dd) { dd = hi - c.e; ddp = hi > 0 ? dd / hi * 100 : 0; }
    });
    if (f) { f.n = C.length - 1 - f.i; falls.push(f); }
    /* buy & hold: all of the capital in at the open of the first trade's candle and held to the last price, as on TradingView */
    var first = tr.concat(op)[0], i0 = first ? Math.max(0, bi(bars, first.t.t0)) : 0, b0 = bars[i0], bh = b0 && b0.o > 0 ? acct.start * (bars[bars.length - 1].c / b0.o - 1) : 0;
    var all = side(0), avgOf = function (k) { return falls.length ? falls.reduce(function (s, x) { return s + x[k]; }, 0) / falls.length : null; };
    var tot = acct.equity(px) - acct.start, need = acct.ddi + acct.mmax, am = acct.nb ? acct.msum / acct.nb : 0;
    return { st: st, tr: tr, op: op, all: all, long: side(1), short: side(-1), tot: tot, totp: tot / acct.start * 100, ru: ru, rup: rup, dd: dd, ddp: ddp,
      ddi: acct.ddi, ddip: acct.ddib > 0 ? acct.ddi / acct.ddib * 100 : 0, ddt: acct.ddt, ddtp: acct.ddtb > 0 ? acct.ddt / acct.ddtb * 100 : 0, rui: acct.rui, ruip: acct.ruib > 0 ? acct.rui / acct.ruib * 100 : 0, fd: avgOf('d'), fn: avgOf('n'), fx: falls.reduce(function (m, x) { return Math.max(m, x.n); }, 0),
      open: op.length, opl: all.opl, oplp: all.opl / acct.start * 100, i0: i0, bh: bh, bhp: bh / acct.start * 100, liq: st.liq, am: am, mm: acct.mmax, need: need, rneed: need > 0 ? all.net / need * 100 : null, meff: am > 0 ? all.net / am : null };
  }

  /* ================================================================ trades on the chart, as TradingView marks them */
  function marks(cell, acct) {
    if (cell.replay && cell.replay.acct && (cell.replay.acct.trades.length || cell.replay.acct.pos)) return;   /* the practice account of the replay has the chart's marks */
    if (!acct || !V.mk) { if (cell.btMarks && cell._stMarks) { cell.btMarks = null; cell._stMarks = 0; cell.marks(); } return; }
    var out = [], L = T('long'), S = T('short');
    var ent = function (t, side, on) { out.push({ time: t, position: side > 0 ? 'belowBar' : 'aboveBar', color: on ? '#f7931a' : side > 0 ? '#2962ff' : '#f23645', shape: side > 0 ? 'arrowUp' : 'arrowDown', size: on ? 2 : 1, text: side > 0 ? L : S }); };
    acct.trades.forEach(function (t, k) {
      var on = sel === k + 1, two = k && acct.trades[k - 1].t1 === t.t1 && acct.trades[k - 1].why === t.why;       /* entries of one pyramid leave together: one mark */
      ent(t.t0, t.side, on);
      if (on || t.why !== 'rev' && !two) out.push({ time: t.t1, position: t.side > 0 ? 'aboveBar' : 'belowBar', color: on ? '#f7931a' : t.side > 0 ? '#f23645' : '#2962ff', shape: t.side > 0 ? 'arrowDown' : 'arrowUp', size: on ? 2 : 1, text: exitName(t) });
    });
    if (acct.pos) acct.pos.legs.forEach(function (g, k) { ent(g.t, acct.pos.side, sel === acct.trades.length + k + 1); });
    cell.btMarks = out; cell._stMarks = 1; cell.marks();
  }
  function exitName(t) { return t.why === 'vm' ? String(t.nm || '') : t.why === 'open' ? T('st_sOpen') : t.why === 'rev' ? T(t.side > 0 ? 'short' : 'long') : t.why === 'sig' ? T('st_close') : T('why_' + t.why); }

  /* ================================================================ the dock */
  function mount() {
    var bot = $('#pro .pm-bot'); if (!bot) return null;
    var el = $('#pm-st');
    if (!el) {
      el = h('<section class="pm-st pm-bk" id="pm-st" hidden><div class="pm-stgrip" title=""></div><div class="pm-sth"><button type="button" class="pm-bkn" aria-haspopup="menu"></button><b class="pm-bkt"></b><button type="button" class="pm-ib" data-a="set"></button><button type="button" class="pm-ib pm-bkw" data-a="opt"></button>' +
        '<div class="pm-strng"><select class="pm-in" aria-label=""></select><span class="pm-stdates"><input type="date" class="pm-in" data-d="from"><span>–</span><input type="date" class="pm-in" data-d="to"></span><button type="button" class="pm-btn pm-bkmo" hidden></button></div><span class="pm-grow"></span>' +
        '<span class="pm-stbusy" role="status"></span><button type="button" class="pm-ib pm-bkw" data-a="csv"></button><button type="button" class="pm-ib" data-a="min"></button><button type="button" class="pm-ib" data-a="max"></button><button type="button" class="pm-ib" data-a="rm"></button></div>' +
        '<div class="pm-bktb"><div class="pm-sttabs" role="tablist"></div><p class="pm-bkl"></p></div><div class="pm-stb"></div></section>');
      bot.parentNode.insertBefore(el, bot);
      wire(el);
    }
    return el;
  }
  function wire(el) {
    var ic = A.ic, act = function (n, f) { $('[data-a="' + n + '"]', el).onclick = f; };
    el.dir = rtl() ? 'rtl' : 'ltr'; el.setAttribute('aria-label', T('tester'));
    [['set', 'gear', 'st_set'], ['opt', 'grid', 'st_opt'], ['csv', 'down', 'st_csv'], ['rm', 'x', 'bk_close'], ['min', 'chev', 'st_min'], ['max', 'full', 'st_max']].forEach(function (x) { var b = $('[data-a="' + x[0] + '"]', el); b.innerHTML = ic(x[1]); b.title = T(x[2]); b.setAttribute('aria-label', b.title); });
    $('.pm-stgrip', el).title = T('st_resize');
    $('[data-d="from"]', el).setAttribute('aria-label', T('bk_from')); $('[data-d="to"]', el).setAttribute('aria-label', T('bk_to'));
    var tabs = $('.pm-sttabs', el);
    TABS.forEach(function (t) { var b = h('<button type="button" role="tab" class="pm-sttab"></button>'); b.textContent = T(t[1]); b.setAttribute('data-t', t[0]); b.onclick = function () { V.tab = t[0]; V.min = 0; keep(); render(); }; tabs.appendChild(b); });
    var se = $('.pm-strng select', el); se.setAttribute('aria-label', T('st_range'));
    $('.pm-bkn', el).onclick = function (e) { nameMenu(e.currentTarget); };
    act('set', function () { var c = A.active(); if (c && c.cfg.strat) settings(c); });
    act('opt', optimize); act('csv', function () { if (cur && cur.acct) P.bt.csv(cur.cell, cur.acct); });
    act('min', function () { V.min = V.min ? 0 : 1; V.max = 0; keep(); render(); });
    act('max', function () { V.max = V.max ? 0 : 1; V.min = 0; keep(); render(); });
    act('rm', hide);
    se.onchange = function () { V.rng = se.value; if (V.rng === 'custom' && !V.from && cur && cur.bars) { V.from = iso(cur.bars[0].t); V.to = iso(cur.bars[cur.bars.length - 1].t); } keep(); paintRange(el); sel = 0; run(A.active()); };
    $$('[data-d]', el).forEach(function (i) { i.onchange = function () { V[i.getAttribute('data-d')] = i.value; keep(); sel = 0; run(A.active()); }; });
    /* drag the top edge to make the dock taller or shorter; a double click brings its own height back */
    var grip = $('.pm-stgrip', el);
    grip.ondblclick = function () { V.hgt = 0; V.max = 0; keep(); size(el); };
    grip.addEventListener('pointerdown', function (e) {
      if (V.min) return; e.preventDefault(); grip.setPointerCapture(e.pointerId); var y0 = e.clientY, h0 = el.getBoundingClientRect().height;
      var mv = function (ev) { if (Math.abs(ev.clientY - y0) < 3) return; V.hgt = Math.round(Math.max(150, Math.min(window.innerHeight * 0.8, h0 + (y0 - ev.clientY)))); V.max = 0; size(el); };
      var up = function () { grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); keep(); };
      grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
    });
  }
  function iso(t) { return new Date(t * 1000).toISOString().slice(0, 10); }
  function nameMenu(anchor) {
    var c = A.active(); if (!c || !c.cfg.strat) return;
    A.menu(anchor, [{ label: T('st_set'), icon: 'gear', act: function () { settings(c); } }, { label: T('st_opt'), icon: 'grid', act: optimize },
      { label: T('bk_swap'), icon: 'bt', act: function () { A.indDialog('strat'); } }, { sep: 1 },
      { label: T('bk_marks'), icon: 'eye', on: !!V.mk, act: function () { V.mk = V.mk ? 0 : 1; keep(); marks(c, cur && cur.acct); } }, { sep: 1 },
      { label: T('st_csv'), icon: 'down', act: function () { if (cur && cur.acct) P.bt.csv(cur.cell, cur.acct); } }, { label: T('bk_csvM'), icon: 'down', act: metricsCsv }, { sep: 1 },
      { label: T('st_rm'), icon: 'trash', act: function () { remove(c); } }]);
  }
  function optimize() {
    var c = A.active(); if (!c || !c.cfg.strat || !P.btOpt) return;
    if (cur && cur.vm) { A.toast(T('bk_optVm')); return; }
    if (!cur || !cur.acct || cur.cell !== c) { A.toast(T('bk_wait')); return; }
    P.btOpt(cur, strat(c.cfg.strat.id), sname(c.cfg.strat.id), function (q) { c.cfg.strat.q = q; A.save(); sel = 0; run(c); });
  }
  function paintRange(el) {
    var se = $('.pm-strng select', el), c = A.active(), on = c ? (c.replay ? c.replay.i + 1 : c.bars.length) : 0, now = cur && cur.cell === c && cur.key === key(c) && cur.acct && V.rng === 'chart', have = now ? cur.bars.length : on, mo = $('.pm-bkmo', el), xtra = on - have;
    mo.hidden = !(now && !c.replay && xtra > 5); mo.textContent = T('bk_more', { n: A.loc(xtra) }); mo.onclick = function () { c._st0 = null; sel = 0; run(c); };
    if (!se.options.length || se.getAttribute('data-n') !== String(have)) {
      se.innerHTML = ''; RANGES.forEach(function (r) { se.appendChild(new Option(r[0] === 'chart' ? T('rg_chart', { n: A.loc(have) }) : T('rg_' + r[0]), r[0])); }); se.setAttribute('data-n', String(have));
    }
    se.value = V.rng;
    var dt = $('.pm-stdates', el); dt.hidden = V.rng !== 'custom';
    ['from', 'to'].forEach(function (k) { var i = $('[data-d="' + k + '"]', el); if (d.activeElement !== i) i.value = V[k] || ''; });
  }
  function size(el) {
    var mob = d.documentElement.classList.contains('pm-mob') || window.innerWidth < 760, H = window.innerHeight, c = A.active(), empty = !(c && c.cfg.strat);
    var def = mob ? Math.round(H * (empty ? 0.42 : 0.55)) : empty ? 252 : Math.round(Math.max(330, H * 0.47));
    /* the whole workspace, as on TradingView: laid over the chart, so the chart itself is not squeezed to a strip */
    var pro = $('#pro').getBoundingClientRect(), tp = $('#pro .pm-top'), bt = $('#pro .pm-bot'), y0 = tp ? tp.getBoundingClientRect().bottom - pro.top : 0, full = Math.round((bt ? bt.getBoundingClientRect().top : pro.bottom) - pro.top - y0);
    el.classList.toggle('pm-bkfull', !!V.max); el.style.top = V.max ? y0 + 'px' : '';
    var hh = V.max ? Math.max(220, full) : empty ? def : Math.min(V.hgt || def, Math.round(H * 0.8));
    el.style.height = V.min ? '' : hh + 'px'; el.classList.toggle('pm-stmin', !!V.min);
    el.style.setProperty('--steq', Math.max(mob ? 150 : 104, hh - (mob ? 330 : 194)) + 'px');      /* the equity chart takes the room the dock has */
    window.dispatchEvent(new Event('resize'));
  }
  function paintBusy() { var el = $('#pm-st'); if (el) $('.pm-stbusy', el).textContent = cur && cur.busy ? T('bk_work') : ''; }
  /* one line: what this is, from which prices, how fresh */
  function line(R) {
    var c = R.cell, src = $('.pm-src', c.el), b = R.bars, sn = src ? src.textContent.trim() : '';
    return T('bk_line', { s: iso2(P.pair(c.cfg.sym)), tf: iso2(A.tfLabel(c.cfg.tf)), src: sn ? '(' + iso2(sn) + ')' : '', a: '\u2068' + day(b[0].t) + '\u2069', b: '\u2068' + day(b[b.length - 1].t) + '\u2069', n: A.loc(b.length), t: iso2(A.fmtT(Math.floor(R.at / 1000)).split(', ').pop()) }).replace(/ {2,}/g, ' ').replace(/ ([,،])/g, '$1');
  }
  function button(t, f, pri) { var b = h('<button type="button" class="pm-btn' + (pri ? ' pri' : '') + '"></button>'); b.textContent = t; b.onclick = f; return b; }
  function visible(c) { return !!(c && !c.blind && (c.cfg.strat ? !V.hid : open)); }

  function render() {
    var el = mount(); if (!el) return;
    var c = A.active(), tb = $('#pm-bt-st'), vis = visible(c), s = c && c.cfg.strat;
    if (tb) { tb.classList.toggle('on', vis && !V.min); tb.setAttribute('aria-expanded', vis && !V.min ? 'true' : 'false'); }
    if (!vis) { if (!el.hidden) { el.hidden = true; window.dispatchEvent(new Event('resize')); } return; }
    var b = $('.pm-stb', el), was = el.getAttribute('data-k'), now = V.tab + '|' + (s ? key(c) : ''), top = b.scrollTop, tw = $('.pm-tw', b), left = tw ? tw.scrollLeft : 0;
    el.hidden = false; el.classList.toggle('pm-bk0', !s); el.setAttribute('data-k', now); paintBusy();
    var nm = $('.pm-bkn', el); nm.hidden = !s; $('.pm-bkt', el).hidden = !!s; $('.pm-bkt', el).textContent = T('tester');
    ['set', 'opt', 'csv'].forEach(function (a) { $('[data-a="' + a + '"]', el).hidden = !s; }); $('.pm-strng', el).hidden = !s; $('.pm-bktb', el).hidden = !s || !!V.min;
    if (s) {
      paintRange(el);
      var S = strat(s.id), q = S ? params(c) : {}, ks = Object.keys(q);
      nm.innerHTML = '<span><bdi>' + esc(sname(s.id)) + '</bdi>' + (ks.length ? ' ' + N('(' + ks.map(function (k) { return q[k]; }).join(', ') + ')') : '') + '</span>' + A.ic('chev'); nm.title = T('bk_menu');
    }
    $$('.pm-sttab', el).forEach(function (x) { var on = x.getAttribute('data-t') === V.tab; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); });
    var mn = $('[data-a="min"]', el), mx = $('[data-a="max"]', el);
    mn.classList.toggle('pm-flip', !!V.min); mn.title = T(V.min ? 'st_restore' : 'st_min'); mx.classList.toggle('on', !!V.max); mx.title = T(V.max ? 'st_restore' : 'st_max');
    mn.setAttribute('aria-label', mn.title); mx.setAttribute('aria-label', mx.title);
    size(el);
    var ln = $('.pm-bkl', el); ln.textContent = ''; ln.title = ''; b.innerHTML = '';
    if (V.min) return;
    if (!s) return empty(b, c);
    if (!cur || cur.cell !== c || cur.key !== key(c) || (!cur.acct && !cur.err)) { b.innerHTML = '<p class="pm-empty">' + esc(T('bk_work')) + '</p>'; wait(c); return; }
    if (cur.err) {
      var e = h('<div class="pm-bke"><p></p><div class="pm-row"></div></div>'), rw = $('.pm-row', e); $('p', e).textContent = cur.err;
      if (cur.again || cur.reload) rw.appendChild(button(T('bk_again'), function () { var re = cur && cur.reload; cur = null; if (re && c.load) c.load(); render(); if (!re) run(c); }, 1));
      if (cur.pick) { rw.appendChild(button(T('bk_swap'), function () { A.indDialog('strat'); }, 1)); rw.appendChild(button(T('st_rm'), function () { remove(c); })); }
      b.appendChild(e); return;
    }
    ln.textContent = line(cur); ln.title = ln.textContent + ' ' + T('st_foot');
    ({ ov: overview, perf: performance, ta: analysis, rr: ratios, lt: list, pp: properties }[V.tab] || overview)(b, cur);
    if (was === now) { b.scrollTop = top; tw = $('.pm-tw', b); if (tw) tw.scrollLeft = left; }     /* a candle that closes doesn't throw the reader back to the top */
  }
  /* nothing on the chart yet: one line that says what this is, and strategies that run with one click */
  function empty(b, c) {
    var w = h('<div class="pm-bk00"><div class="pm-bk0h"><p></p><div class="pm-row"></div></div><div class="pm-bkps"></div></div>'), row = $('.pm-row', w), box = $('.pm-bkps', w);
    $('p', w).textContent = T('bk_empty', { s: P.pair(c.cfg.sym), tf: A.tfLabel(c.cfg.tf) });
    var mine = P.script && P.script.strats ? P.script.strats().slice(0, 3) : [];
    (isBTC(c.cfg.sym) ? ['ek'] : []).concat(PICKS, mine).forEach(function (id) {
      var x = button('', function () { add(c, id); }); x.className = 'pm-bkp'; x.setAttribute('data-st', id);
      var ds = T('sgd_' + id); x.innerHTML = A.ic('bt') + '<span><b></b><small></small></span>'; $('b', x).textContent = sname(id); $('small', x).textContent = mine.indexOf(id) >= 0 ? T('mt_mine') : ds === 'sgd_' + id ? '' : ds; x.title = $('small', x).textContent; box.appendChild(x);
    });
    row.appendChild(button(T('bk_all'), function () { A.indDialog('strat'); }, 1));
    row.appendChild(button(T('bk_write'), function () { A.setSide('pine'); }));
    b.appendChild(w);
  }

  /* ---------------------------------------------------------------- Overview */
  function overview(b, R) {
    var m = R.m, a = m.all, sym = R.cell.cfg.sym, pf = a.pf == null ? '—' : a.pf === Infinity ? '∞' : a.pf.toFixed(3);
    var tile = function (k, v, sub, tip) { return '<div class="pm-stk"' + (tip ? ' title="' + esc(T(tip)) + '"' : '') + '><small>' + esc(T(k)) + '</small><b>' + v + '</b><span>' + (sub || '&nbsp;') + '</span></div>'; };
    /* what weakens the result stands above it, in words */
    var W = [R.miss, a.n < FEW ? T(a.n ? 'bk_few' : 'bk_none', { n: A.loc(a.n) }) : '', R.acct.rej ? T('bk_rej', { n: A.loc(R.acct.rej) }) : '', m.liq ? T('btLiqN', { n: A.loc(m.liq) }) : ''].filter(Boolean);
    if (W.length) { var wn = h('<p class="pm-bkwarn"></p>'); wn.textContent = W.join(' '); if (R.less) { wn.appendChild(d.createTextNode(' ')); wn.appendChild(button(T('bk_again'), function () { run(R.cell); })); } b.appendChild(wn); }
    b.appendChild(h('<div class="pm-stks">' +
      tile('st_pnl', cash(m.tot, sym, ud(m.tot)), N(pct(m.totp), ud(m.tot)), 'bk_tipPnl') +
      tile('st_mdd', cash(m.ddi, sym, m.ddi > 0 ? 'dn' : ''), N(m.ddip.toFixed(2) + '%', m.ddi > 0 ? 'dn' : ''), 'bk_tipDD') +
      tile('st_tt', N(int(a.n)), m.open ? esc(T('bk_plusOpen', { n: A.loc(m.open) })) : '') +
      tile('st_pt', a.pp == null ? '—' : N(a.pp.toFixed(2) + '%'), a.n ? N(int(a.w) + ' / ' + int(a.n)) : '') +
      tile('btPF', N(pf, a.pf == null ? '' : a.pf >= 1 ? 'up' : 'dn'), '', 'bk_tipPF') +
      tile('st_bhr', N(pct(m.bhp), ud(m.bh)), a.n || m.open ? esc(T(m.tot >= m.bh ? 'bk_beat' : 'bk_lag')) : '', 'bk_tipBH') + '</div>'));
    var wrap = h('<div class="pm-steq"><canvas dir="ltr" role="img"></canvas><div class="pm-sttip" hidden></div></div>'); b.appendChild(wrap); $('canvas', wrap).setAttribute('aria-label', T('st_eq'));
    var leg = h('<div class="pm-stleg"></div>');
    [['eq', 'st_eq', '#089981'], ['dd', 'st_dd', '#f23645'], ['bh', 'st_bh', '#f7931a'], ['ex', 'st_ex', '#2962ff']].forEach(function (x) {
      var l = h('<label class="pm-stchk"><input type="checkbox"><i></i><span></span></label>'); $('input', l).checked = !!V[x[0]]; $('i', l).style.background = x[2]; $('span', l).textContent = T(x[1]); $('input', l).name = x[0];
      $('input', l).onchange = function () { V[x[0]] = this.checked ? 1 : 0; keep(); draw(); }; leg.appendChild(l);
    });
    var sw = h('<div class="pm-seg pm-stabs2"><button type="button" data-v="1"></button><button type="button" data-v="0"></button></div>');
    $('[data-v="1"]', sw).textContent = T('st_abs'); $('[data-v="0"]', sw).textContent = T('st_pctv');
    $$('button', sw).forEach(function (x) { x.classList.toggle('on', +x.getAttribute('data-v') === V.abs); x.onclick = function () { V.abs = +x.getAttribute('data-v'); keep(); $$('button', sw).forEach(function (y) { y.classList.toggle('on', y === x); }); draw(); }; });
    var row = h('<div class="pm-strow"></div>'); row.appendChild(leg); row.appendChild(h('<span class="pm-grow"></span>')); row.appendChild(sw); b.appendChild(row);
    var cv = $('canvas', wrap), tip = $('.pm-sttip', wrap), geo = null;
    function draw() { geo = paintEq(cv, R); }
    requestAnimationFrame(draw);
    if (window.ResizeObserver) { var ro = new ResizeObserver(function () { if (!cv.isConnected) { ro.disconnect(); return; } draw(); }); ro.observe(wrap); }
    cv.addEventListener('pointermove', function (e) {
      if (!geo) return; var r = cv.getBoundingClientRect(), x = e.clientX - r.left, i = geo.at(x); if (i < 0) { tip.hidden = true; return; }
      var c = geo.C[i], dd = geo.DD[i], bh = geo.BH[i], sym = R.cell.cfg.sym, tr = R.m.tr.concat(R.m.op).filter(function (x) { return x.t.t0 <= c.t && (x.open || x.t.t1 >= c.t); }).pop();
      tip.innerHTML = '<b>' + N(esc(A.fmtT(c.t))) + '</b>' + (tr ? '<span>' + esc(T('st_no')) + ' ' + N(int(tr.n)) + ' · ' + esc(T(tr.t.side > 0 ? 'long' : 'short')) + '</span>' : '') + '<span>' + esc(T('st_eq')) + ': ' + N(money(c.e, sym)) + ' ' + N(pct((c.e / R.acct.start - 1) * 100), ud(c.e - R.acct.start)) + '</span>' +
        (V.dd ? '<span>' + esc(T('st_dd')) + ': ' + N(money(-dd, sym) + ' (' + (geo.PK[i] > 0 ? dd / geo.PK[i] * 100 : 0).toFixed(2) + '%)', dd > 0 ? 'dn' : '') + '</span>' : '') + (V.bh && bh != null ? '<span>' + esc(T('st_bh')) + ': ' + N(money(bh, sym)) + '</span>' : '');
      tip.hidden = false; var tw = tip.offsetWidth; tip.style.left = Math.max(2, Math.min(r.width - tw - 2, x + 12)) + 'px';
      geo.cross(x);
    });
    cv.addEventListener('pointerleave', function () { tip.hidden = true; if (geo) geo.cross(-1); });
  }
  function paintEq(cv, R) {
    var w = cv.parentNode.clientWidth || 600, hg = cv.parentNode.clientHeight || 200, dpr = window.devicePixelRatio || 1;
    cv.width = w * dpr; cv.height = hg * dpr; cv.style.width = w + 'px'; cv.style.height = hg + 'px';
    var x = cv.getContext('2d'); if (!x) return null; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    var light = d.documentElement.classList.contains('pm-light'), txt = light ? '#555' : '#8a8a85', grid = light ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.06)';
    var C = R.acct.curve, st = R.acct.start, bars = R.bars, b0 = bars[R.m.i0];
    if (C.length < 2) { x.fillStyle = txt; x.font = '12px Vazirmatn, sans-serif'; x.textAlign = 'center'; x.fillText(T('btNoCurve'), w / 2, hg / 2); return null; }
    var bi2 = {}; bars.forEach(function (b) { bi2[b.t] = b.c; });
    var BH = C.map(function (c) { var p = bi2[c.t]; return b0 && b0.o > 0 && p > 0 ? (c.t < b0.t ? st : st * p / b0.o) : null; });
    var pk = st, PK = [], DD = C.map(function (c) { pk = Math.max(pk, c.e); PK.push(pk); return pk - c.e; });
    var conv = function (v) { return V.abs ? v : (v / st - 1) * 100; }, convD = function (v) { return V.abs ? v : v / st * 100; };
    var lo = Infinity, hi = -Infinity;
    C.forEach(function (c, i) { var v = conv(c.e); lo = Math.min(lo, v); hi = Math.max(hi, v); if (V.bh && BH[i] != null) { lo = Math.min(lo, conv(BH[i])); hi = Math.max(hi, conv(BH[i])); } });
    lo = Math.min(lo, conv(st)); hi = Math.max(hi, conv(st)); var pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.02 || 1; lo -= pad; hi += pad;
    var L = 8, Rr = 64, Tp = 8, B = 20, ddH = V.dd ? Math.round((hg - Tp - B) * 0.24) : 0, top2 = hg - B - ddH, ch = top2 - Tp - (ddH ? 6 : 0);
    var X = function (i) { return L + (w - L - Rr) * i / (C.length - 1); }, Y = function (v) { return Tp + ch * (1 - (v - lo) / (hi - lo)); };
    var mxD = 0; DD.forEach(function (v) { if (v > mxD) mxD = v; }); var YD = function (v) { return top2 + (mxD > 0 ? ddH * v / mxD : 0); };
    /* grid and the value scale on the right */
    x.font = '10.5px "Space Grotesk", Vazirmatn, sans-serif'; x.fillStyle = txt; x.strokeStyle = grid; x.lineWidth = 1; x.textAlign = 'left'; x.textBaseline = 'middle';
    var stp = nice((hi - lo) / Math.max(2, Math.min(6, ch / 26))), yl = Y(conv(C[C.length - 1].e));
    for (var v = Math.ceil(lo / stp) * stp; v <= hi; v += stp) { var y = Math.round(Y(v)) + 0.5; x.beginPath(); x.moveTo(L, y); x.lineTo(w - Rr, y); x.stroke(); if (!V.eq || Math.abs(y - yl) > 13) x.fillText(V.abs ? short(v, stp) : v.toFixed(Math.abs(stp) < 1 ? 1 : 0).replace('-', '\u2212') + '%', w - Rr + 6, y); }
    /* dates under it */
    x.textAlign = 'center'; x.textBaseline = 'top'; var nl = Math.max(2, Math.floor((w - L - Rr) / 110));
    for (var k = 0; k <= nl; k++) { var i = Math.round((C.length - 1) * k / nl), xx = X(i); x.textAlign = k === 0 ? 'left' : k === nl ? 'right' : 'center'; x.fillText(A.fmtT(C[i].t, 'date'), xx, hg - B + 4); }
    /* the starting capital */
    x.setLineDash([4, 4]); x.strokeStyle = light ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.22)'; x.beginPath(); x.moveTo(L, Y(conv(st))); x.lineTo(w - Rr, Y(conv(st))); x.stroke(); x.setLineDash([]);
    /* drawdown columns, hanging from the line under the equity, as on TradingView */
    if (V.dd && mxD > 0) {
      x.fillStyle = 'rgba(242,54,69,.55)'; var bw = Math.max(1, (w - L - Rr) / C.length);
      DD.forEach(function (v, i) { if (v > 0) x.fillRect(X(i) - bw / 2, top2, bw, YD(v) - top2); });
      x.fillStyle = txt; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText((V.abs ? '−' + short(mxD) : '−' + (mxD / st * 100).toFixed(1) + '%'), w - Rr + 6, YD(mxD) - 4);
    }
    /* buy & hold */
    if (V.bh) { x.strokeStyle = '#f7931a'; x.lineWidth = 1.3; x.beginPath(); var st0 = 0; BH.forEach(function (v, i) { if (v == null) return; if (!st0) { x.moveTo(X(i), Y(conv(v))); st0 = 1; } else x.lineTo(X(i), Y(conv(v))); }); x.stroke(); }
    /* trade excursions: each closed trade's run-up (up) and drawdown (down) at its exit */
    if (V.ex) {
      var ti = {}; C.forEach(function (c, i) { ti[c.t] = i; });
      R.m.tr.forEach(function (r) { var i = ti[r.t.t1]; if (i == null) return; var y0 = Y(conv(C[i].e)), ex = function (v) { return V.abs ? v : v / st * 100; }, sc = ch / (hi - lo);
        x.fillStyle = 'rgba(41,98,255,.55)'; x.fillRect(X(i) - 1.5, y0 - ex(r.ru) * sc, 3, ex(r.ru) * sc); x.fillStyle = 'rgba(242,54,69,.5)'; x.fillRect(X(i) - 1.5, y0, 3, ex(r.dd) * sc); });
    }
    /* the equity: an area, green above the start and red under it */
    if (V.eq) {
      var y0b = Y(conv(st));
      ['up', 'dn'].forEach(function (k) {
        x.save(); x.beginPath(); if (k === 'up') x.rect(0, 0, w, y0b); else x.rect(0, y0b, w, hg); x.clip();
        var g = x.createLinearGradient(0, Tp, 0, top2); g.addColorStop(0, k === 'up' ? 'rgba(8,153,129,.28)' : 'rgba(242,54,69,.04)'); g.addColorStop(1, k === 'up' ? 'rgba(8,153,129,.03)' : 'rgba(242,54,69,.28)');
        x.beginPath(); x.moveTo(X(0), y0b); C.forEach(function (c, i) { x.lineTo(X(i), Y(conv(c.e))); }); x.lineTo(X(C.length - 1), y0b); x.closePath(); x.fillStyle = g; x.fill();
        x.strokeStyle = k === 'up' ? '#089981' : '#f23645'; x.lineWidth = 1.6; x.beginPath(); C.forEach(function (c, i) { if (i) x.lineTo(X(i), Y(conv(c.e))); else x.moveTo(X(i), Y(conv(c.e))); }); x.stroke(); x.restore();
      });
      var lv = conv(C[C.length - 1].e), ly = Y(lv); x.fillStyle = C[C.length - 1].e >= st ? '#089981' : '#f23645'; x.fillRect(w - Rr + 1, ly - 8, Rr - 2, 16); x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(V.abs ? short(lv, stp / 10) : lv.toFixed(1).replace('-', '\u2212') + '%', w - Rr + 5, ly);
    }
    var img = null; try { img = x.getImageData(0, 0, cv.width, cv.height); } catch (e) { }
    return { C: C, DD: DD, BH: BH, PK: PK,
      at: function (px) { if (px < L || px > w - Rr) return -1; return Math.max(0, Math.min(C.length - 1, Math.round((px - L) / (w - L - Rr) * (C.length - 1)))); },
      cross: function (px) { if (!img) return; x.setTransform(1, 0, 0, 1, 0, 0); x.putImageData(img, 0, 0); x.setTransform(dpr, 0, 0, dpr, 0, 0); if (px < 0) return; var i = this.at(px); if (i < 0) return; var xx = X(i);
        x.strokeStyle = light ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.35)'; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(xx, Tp); x.lineTo(xx, hg - B); x.stroke(); x.setLineDash([]);
        x.fillStyle = '#089981'; x.beginPath(); x.arc(xx, Y(conv(C[i].e)), 3, 0, 6.3); x.fill(); } };
  }
  /* 10,240 → 10.24K; as many decimals as the step between two lines needs, so no two labels read the same */
  function short(v, st) {
    var a = Math.abs(v), u = a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : a >= 1e4 ? [1e3, 'K'] : [1, ''], k = st > 0 ? Math.max(0, Math.min(6, Math.ceil(-Math.log10(st / u[0]) - 1e-9))) : a / u[0] >= 100 ? 0 : 2;
    return (v < 0 ? '−' : '') + (a / u[0]).toFixed(k) + u[1];
  }
  function nice(v) { if (!(v > 0)) return 1; var e = Math.pow(10, Math.floor(Math.log10(v))), m = v / e; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e; }

  /* ---------------------------------------------------------------- the three-column tables (All · Long · Short) */
  /* one value: k is its kind (m cash, p percent, n count, r ratio, b bars, q quantity, t ready text), s a percentage under it */
  function val(v, sym) {
    var cl = v.c ? ud(v.v) : v.cls || '';
    var main = v.k === 'm' ? cash(v.v, sym, cl) : N(v.k === 'p' ? pc0(v.v) : v.k === 'n' ? int(v.v) : v.k === 'r' ? (v.v === Infinity ? '∞' : v.v.toFixed(3).replace('-', '\u2212')) : v.k === 'b' ? (Math.round(v.v * 10) / 10).toLocaleString('en-US') : v.k === 'q' ? (+v.v.toPrecision(6)).toLocaleString('en-US', { maximumFractionDigits: 8 }) : esc(String(v.v)), cl);
    return main + (v.s != null ? '<small class="pm-stsub">' + N(pc0(v.s)) + '</small>' : '');
  }
  function raw(v, sym) { return v == null ? '' : v.k === 'm' ? +(+v.v).toFixed(8) : v.v === Infinity ? 'inf' : typeof v.v === 'number' ? +v.v.toFixed(6) : v.v; }
  function table(b, R, rows, one, title) {
    var sym = R.cell.cfg.sym, m = R.m;
    var head = '<tr><th>' + esc(title ? T(title) : '') + '</th><th>' + esc(one ? '' : T('st_all')) + '</th>' + (one ? '' : '<th>' + esc(T('long')) + '</th><th>' + esc(T('short')) + '</th>') + '</tr>';
    var cell = function (v) { return '<td>' + (v == null ? '<span class="pm-mute">—</span>' : val(v, sym)) + '</td>'; };
    var body = rows.map(function (r) {
      return '<tr data-r="' + r.k + '"><th' + (r.tip ? ' title="' + esc(T(r.tip)) + '"' : '') + '>' + esc(r.txt || T(r.k)) + (r.tip ? '<i class="pm-bkq" aria-hidden="true">?</i>' : '') + '</th>' + cell(r.f(m.all, 'all')) + (one ? '' : cell(r.f(m.long, 'long')) + cell(r.f(m.short, 'short'))) + '</tr>';
    }).join('');
    b.appendChild(h('<div class="pm-tw pm-sttw"><table class="pm-tbl pm-sttbl' + (one ? ' pm-bk1' : '') + '">' + head + body + '</table></div>'));
  }
  function M(v, s, k) { return v == null ? null : { k: k || 'm', v: v, s: s, c: 1 }; }
  function K(k, v, cls, s) { return v == null || v !== v ? null : { k: k, v: v, cls: cls || '', s: s }; }
  /* the rows of every tab, named once: the tabs and the CSV of the figures read the same list */
  function rowsOf(R) {
    var st = R.acct.start, m = R.m, s = m.st, one = function (f) { return function (x, w) { return w === 'all' ? f(x) : null; }; }, big = m.all.ll ? -m.all.ll : 0;
    return {
      perf: [
        { k: 'st_openpl', tip: 'bk_tipOpen', f: function (x) { return x.o ? M(x.opl, x.opl / st * 100) : null; } },
        { k: 'st_net', tip: 'bk_tipNet', f: function (x) { return M(x.net, x.net / st * 100); } },
        { k: 'st_gp', f: function (x) { return K('m', x.gp, x.gp > 0 ? 'up' : '', x.gp / st * 100); } },
        { k: 'st_gl', f: function (x) { return K('m', x.gl, x.gl > 0 ? 'dn' : '', x.gl / st * 100); } },
        { k: 'btPF', tip: 'bk_tipPF', f: function (x) { return x.pf == null ? null : K('r', x.pf, x.pf >= 1 ? 'up' : 'dn'); } },
        { k: 'st_comm', f: function (x) { return K('m', x.fee); } },
        { k: 'bk_pay', tip: 'bk_tipPay', f: function (x) { return x.avg == null ? null : M(x.avg); } },
        { k: 'st_bhr', tip: 'bk_tipBH', f: one(function () { return M(m.bh, m.bhp); }) },
        { k: 'bk_outp', tip: 'bk_tipOutp', f: one(function () { return M(m.tot - m.bh, m.totp - m.bhp); }) },
        { k: 'st_maxq', f: function (x) { return x.n + x.o ? K('q', x.maxq) : null; } }
      ],
      ta: [
        { k: 'st_tt', f: function (x) { return K('n', x.n); } },
        { k: 'st_open', f: function (x) { return K('n', x.o); } },
        { k: 'st_wt', f: function (x) { return K('n', x.w); } },
        { k: 'st_lst', f: function (x) { return K('n', x.l); } },
        { k: 'st_even', f: function (x) { return K('n', x.e); } },
        { k: 'st_pp', f: function (x) { return K('p', x.pp); } },
        { k: 'st_avg', f: function (x) { return M(x.avg, x.avgp); } },
        { k: 'st_avgw', f: function (x) { return K('m', x.avgw, 'up', x.avgwp); } },
        { k: 'st_avgl', f: function (x) { return K('m', x.avgl, 'dn', x.avglp); } },
        { k: 'st_ratio', f: function (x) { return K('r', x.ratio); } },
        { k: 'st_lw', f: function (x) { return K('m', x.lw, 'up'); } },
        { k: 'st_lwp', f: function (x) { return K('p', x.lwp, 'up'); } },
        { k: 'bk_lwg', f: function (x) { return x.gp > 0 ? K('p', x.lw / x.gp * 100) : null; } },
        { k: 'st_ll', f: function (x) { return K('m', x.ll, 'dn'); } },
        { k: 'st_llp', f: function (x) { return K('p', x.llp, 'dn'); } },
        { k: 'bk_llg', f: function (x) { return x.gl > 0 ? K('p', -x.ll / x.gl * 100) : null; } },
        { k: 'st_ab', f: function (x) { return K('b', x.ab); } },
        { k: 'st_abw', f: function (x) { return K('b', x.abw); } },
        { k: 'st_abl', f: function (x) { return K('b', x.abl); } },
        { k: 'bk_streak', f: one(function () { return m.all.n ? { k: 't', v: int(s.ws) + ' / ' + int(s.ls) } : null; }) }
      ],
      ratio: [
        { k: 'bk_sharpe', tip: 'bk_tipSharpe', f: one(function () { return s.sharpe == null ? null : K('r', s.sharpe, ud(s.sharpe)); }) },
        { k: 'bk_sortino', tip: 'bk_tipSortino', f: one(function () { return s.sortino == null ? null : K('r', s.sortino, ud(s.sortino)); }) },
        { k: 'btPF', tip: 'bk_tipPF', f: one(function (x) { return x.pf == null ? null : K('r', x.pf, x.pf >= 1 ? 'up' : 'dn'); }) },
        { k: 'btCalmar', tip: 'bk_tipCalmar', f: one(function () { return s.calmar == null ? null : K('r', s.calmar, ud(s.calmar)); }) }
      ],
      cap: [
        { k: 'btCagr', tip: 'bk_tipCagr', f: one(function () { return s.cagr == null ? null : K('p', s.cagr, ud(s.cagr)); }) },
        { k: 'bk_roi', f: one(function (x) { return K('p', x.net / st * 100, ud(x.net)); }) },
        { k: 'bk_need', tip: 'bk_tipNeed', f: one(function () { return m.need > 0 ? K('m', m.need) : null; }) },
        { k: 'bk_rneed', f: one(function () { return m.rneed == null ? null : K('p', m.rneed, ud(m.rneed)); }) },
        { k: 'bk_nll', f: one(function (x) { return big > 0 ? K('p', x.net / big * 100, ud(x.net)) : null; }) },
        { k: 'bk_am', tip: 'bk_tipAm', f: one(function () { return K('m', m.am, '', m.am / st * 100); }) },
        { k: 'bk_mm', f: one(function () { return K('m', m.mm, '', m.mm / st * 100); }) },
        { k: 'bk_meff', tip: 'bk_tipMeff', f: one(function () { return m.meff == null ? null : K('r', m.meff, ud(m.meff)); }) },
        { k: 'st_mcall', f: one(function () { return K('n', m.liq); }) },
        { k: 'btExpo', f: one(function () { return K('p', s.expo); }) }
      ],
      swing: [
        { k: 'bk_ruC', tip: 'bk_tipC', f: one(function () { return K('m', m.ru, m.ru > 0 ? 'up' : '', m.rup); }) },
        { k: 'bk_ruI', tip: 'bk_tipI', f: one(function () { return K('m', m.rui, m.rui > 0 ? 'up' : '', m.ruip); }) },
        { k: 'bk_ddA', f: one(function () { return m.fd == null ? null : K('m', m.fd, 'dn'); }) },
        { k: 'bk_ddN', f: one(function () { return m.fn == null ? null : K('b', m.fn); }) },
        { k: 'bk_ddX', tip: 'bk_tipX', f: one(function () { return m.fx ? K('n', m.fx) : null; }) },
        { k: 'bk_ddC', tip: 'bk_tipC', f: one(function () { return K('m', m.dd, m.dd > 0 ? 'dn' : '', m.ddp); }) },
        { k: 'bk_ddI', tip: 'bk_tipI', f: one(function () { return K('m', m.ddi, m.ddi > 0 ? 'dn' : '', m.ddip); }) },
        { k: 'bk_ddT', tip: 'bk_tipT', f: one(function () { return K('m', m.ddt, m.ddt > 0 ? 'dn' : '', m.ddtp); }) },
        { k: 'bk_rdd', f: one(function (x) { return m.ddi > 0 ? K('r', x.net / m.ddi, ud(x.net)) : null; }) }
      ]
    };
  }
  function head(b, k, tip) { var p = h('<h4 class="pm-bkh"></h4>'); p.textContent = T(k); if (tip) { var n = h('<small></small>'); n.textContent = tip; p.appendChild(n); } b.appendChild(p); }
  function performance(b, R) {
    var G = periods(R); table(b, R, rowsOf(R).perf);
    if (G.L.length > 1) { head(b, 'bk_per_' + G.u, T('bk_perNote')); plot(b, function (cv) { return paintPer(cv, R, G); }, 150); }
    foot(b);
  }
  function analysis(b, R) {
    if (R.m.tr.length > 1) { head(b, 'bk_dist', T('bk_distNote')); plot(b, function (cv) { return paintDist(cv, R); }, 140); }
    table(b, R, rowsOf(R).ta); foot(b);
  }
  function ratios(b, R) {
    var s = R.m.st, r = rowsOf(R), g = h('<div class="pm-bkg"><div></div><div></div><div></div></div>'), D = g.children;
    table(D[0], R, r.ratio, true, 'st_rr'); table(D[1], R, r.cap, true, 'bk_cap'); table(D[2], R, r.swing, true, 'bk_swing'); b.appendChild(g);
    var pr = h('<p class="pm-note pm-btx"></p>'); pr.textContent = s.per ? T('bk_per', { p: T(s.per === 'm' ? 'bk_months' : 'bk_days'), n: A.loc(s.pern) }) : T('bk_perNo'); D[0].appendChild(pr);
    var note = function (k, t) { var p = h('<p class="pm-note pm-btx"><b></b> <span></span></p>'); $('b', p).textContent = T(k); $('span', p).textContent = t; D[0].appendChild(p); };
    if (s.mc) note('btMC', T('btMCv', { a: s.mc.ddMed.toFixed(1), b: s.mc.dd95.toFixed(1), c: s.mc.ddMax.toFixed(1), d: s.ddPct.toFixed(1) }));
    if (s.split) note('btSplit', T('btSplitv', { a: iso2(pct(s.split.a)), aw: s.split.aw.toFixed(0), an: s.split.an, b: iso2(pct(s.split.b)), bw: s.split.bw.toFixed(0), bn: s.split.bn }));
    foot(b);
  }
  function iso2(t) { return '\u2066' + t + '\u2069'; }
  function foot(b) { var p = h('<p class="pm-note"></p>'); p.textContent = T('st_foot'); b.appendChild(p); }
  function metricsCsv() {
    if (!cur || !cur.acct) return; var R = cur, r = rowsOf(R), sym = R.cell.cfg.sym, L = ['metric,all,all_pct,long,long_pct,short,short_pct'], done = {};
    ['perf', 'ta', 'ratio', 'cap', 'swing'].forEach(function (g) { r[g].forEach(function (x) {
      if (done[x.k]) return; done[x.k] = 1;
      L.push(['"' + P.tr('en', x.k).replace(/"/g, '""') + '"'].concat([[R.m.all, 'all'], [R.m.long, 'long'], [R.m.short, 'short']].reduce(function (o, y) { var v = x.f(y[0], y[1]); return o.concat([raw(v, sym), v && v.s != null ? +v.s.toFixed(4) : '']); }, [])).join(','));
    }); });
    A.download('entekhab_backtest_metrics_' + sym + '_' + R.cell.cfg.tf + '_' + new Date().toISOString().slice(0, 10) + '.csv', '\ufeff' + L.join('\n') + '\n', 'text/csv');
  }

  /* ---------------------------------------------------------------- two small charts: the result of each period, and how the trades are spread */
  function plot(b, paint, hg) {
    var w = h('<div class="pm-bkp2"><canvas dir="ltr"></canvas><div class="pm-sttip" hidden></div></div>'), cv = $('canvas', w), tip = $('.pm-sttip', w), at = null; w.style.height = hg + 'px'; b.appendChild(w);
    var go = function () { at = paint(cv); }; requestAnimationFrame(go);
    if (window.ResizeObserver) { var ro = new ResizeObserver(function () { if (!cv.isConnected) { ro.disconnect(); return; } go(); }); ro.observe(w); }
    cv.addEventListener('pointermove', function (e) { var r = cv.getBoundingClientRect(), t = at && at(e.clientX - r.left); tip.hidden = !t; if (t) { tip.innerHTML = t; tip.style.left = Math.max(2, Math.min(r.width - tip.offsetWidth - 2, e.clientX - r.left + 12)) + 'px'; } });
    cv.addEventListener('pointerleave', function () { tip.hidden = true; });
  }
  function ctx2(cv) {
    var w = cv.parentNode.clientWidth || 600, hg = cv.parentNode.clientHeight || 150, dpr = window.devicePixelRatio || 1, x = cv.getContext('2d'); cv.width = w * dpr; cv.height = hg * dpr; cv.style.width = w + 'px'; cv.style.height = hg + 'px'; if (!x) return null;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.font = '10.5px "Space Grotesk", Vazirmatn, sans-serif'; var light = $('#pro').classList.contains('pm-light');
    return { x: x, w: w, h: hg, txt: light ? '#555' : '#8a8a85', grid: light ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.08)' };
  }
  /* days, months, quarters or years, whichever gives a readable number of columns; the result counts open trades as the equity does */
  function periods(R) {
    var C = R.acct.curve, st = R.acct.start, span = C.length ? (C[C.length - 1].t - C[0].t) / 86400 : 0, u = span <= 45 ? 'd' : span <= 1200 ? 'm' : span <= 3600 ? 'q' : 'y', L = [], last = null, e0 = st, h0 = st, i = 0, bars = R.bars, b0 = bars[R.m.i0];
    C.forEach(function (c) {
      var D = new Date(c.t * 1000), y = D.getUTCFullYear(), m = D.getUTCMonth(), k = u === 'd' ? Math.floor(c.t / 86400) : u === 'm' ? y * 12 + m : u === 'q' ? y * 4 + Math.floor(m / 3) : y;
      while (i < bars.length - 1 && bars[i].t < c.t) i++;
      var hv = b0 && b0.o > 0 && c.t >= b0.t ? st * bars[i].c / b0.o : st;
      if (!last || last.k !== k) { if (last) { e0 = last.e; h0 = last.h; } last = { k: k, n: u === 'd' ? iso(c.t).slice(5) : u === 'm' ? y + '-' + ('0' + (m + 1)).slice(-2) : u === 'q' ? y + ' Q' + (Math.floor(m / 3) + 1) : String(y), e0: e0, h0: h0 }; L.push(last); }
      last.e = c.e; last.h = hv;
    });
    L.forEach(function (x) { x.v = x.e0 > 0 ? (x.e / x.e0 - 1) * 100 : 0; x.b = x.h0 > 0 ? (x.h / x.h0 - 1) * 100 : 0; });
    return { u: u, L: L };
  }
  function paintPer(cv, R, G) {
    var c = ctx2(cv); if (!c) return null; var x = c.x, L = G.L, Rr = 50, W = c.w - Rr, H = c.h - 18, lo = 0, hi = 0;
    L.forEach(function (p) { lo = Math.min(lo, p.v, p.b); hi = Math.max(hi, p.v, p.b); }); var pad = (hi - lo) * 0.06 || 1; if (hi) hi += pad; if (lo) lo -= pad; if (hi === lo) hi = lo + 1;
    var Y = function (v) { return 4 + (H - 8) * (1 - (v - lo) / (hi - lo)); }, bw = W / L.length, sp = nice((hi - lo) / 4);
    x.textBaseline = 'middle'; x.textAlign = 'left'; x.lineWidth = 1;
    for (var v = Math.ceil(lo / sp) * sp; v <= hi; v += sp) { x.strokeStyle = c.grid; var y = Math.round(Y(v)) + 0.5; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); x.fillStyle = c.txt; x.fillText((v < -1e-9 ? '−' : '') + Math.abs(v).toFixed(sp < 1 ? 1 : 0) + '%', W + 6, y); }
    var k = Math.max(1, Math.ceil(52 / bw)), q = Math.min(22, bw * 0.36); x.textBaseline = 'top'; x.textAlign = 'center';
    L.forEach(function (p, i) {
      var m = bw * (i + 0.5), z = Y(0); x.fillStyle = p.v >= 0 ? '#089981' : '#f23645'; x.fillRect(m - q, Math.min(z, Y(p.v)), q - 0.5, Math.max(1, Math.abs(Y(p.v) - z)));
      x.fillStyle = 'rgba(247,147,26,.6)'; x.fillRect(m + 0.5, Math.min(z, Y(p.b)), q - 0.5, Math.max(1, Math.abs(Y(p.b) - z)));
      if (i % k === 0) { x.fillStyle = c.txt; x.fillText(p.n, Math.max(24, Math.min(W - 24, m)), H + 4); }
    });
    return function (px) { var p = L[Math.floor(px / bw)]; return !p || px > W ? '' : '<b>' + N(p.n) + '</b><span>' + esc(T('strategy')) + ': ' + N(pct(p.v), ud(p.v)) + ' ' + N('(' + money(p.e - p.e0, R.cell.cfg.sym) + ')') + '</span><span>' + esc(T('bk_bh')) + ': ' + N(pct(p.b), ud(p.b)) + '</span>'; };
  }
  function paintDist(cv, R) {
    var c = ctx2(cv); if (!c) return null; var x = c.x, a = R.m.all, V2 = R.m.tr.map(function (r) { return r.t.pct; }), lo = Math.min.apply(null, V2.concat(0)), hi = Math.max.apply(null, V2.concat(0));
    var sp = nice((hi - lo) / 24) || 0.1, i0 = Math.floor(lo / sp + 1e-9), n = Math.max(1, Math.ceil(hi / sp - 1e-9) - i0), B = []; for (var i = 0; i < n; i++) B.push(0);
    V2.forEach(function (v) { B[Math.max(0, Math.min(n - 1, Math.floor(v / sp - i0 + (v > 0 ? -1e-9 : 1e-9))))]++; });
    var mx = Math.max.apply(null, B), W = c.w - 10, H = c.h - 20, bw = W / n, X = function (v) { return 5 + (v / sp - i0) * bw; }, dc = sp < 0.1 ? 2 : sp < 1 ? 1 : 0, lab = function (v) { return (v < -1e-9 ? '−' : '') + Math.abs(v).toFixed(dc) + '%'; };
    x.textAlign = 'center';
    B.forEach(function (q, i) { if (!q) return; var hh = Math.max(2, (H - 16) * q / mx); x.fillStyle = i0 + i >= 0 ? '#089981' : '#f23645'; x.fillRect(5 + i * bw + 1, H - hh, Math.max(1, bw - 2), hh); if (bw > 15) { x.fillStyle = c.txt; x.textBaseline = 'bottom'; x.fillText(String(q), 5 + (i + 0.5) * bw, H - hh - 1); } });
    x.strokeStyle = c.grid; x.beginPath(); x.moveTo(5, H + 0.5); x.lineTo(W + 5, H + 0.5); x.stroke(); x.fillStyle = c.txt; x.textBaseline = 'top'; var k = Math.max(1, Math.ceil(46 / bw));
    for (var j = Math.ceil(i0 / k) * k; j <= i0 + n; j += k) x.fillText(lab(j * sp), Math.max(20, Math.min(c.w - 20, X(j * sp))), H + 5);
    x.setLineDash([4, 3]); [[a.avglp, '#f23645'], [a.avgwp, '#089981']].forEach(function (l) { if (l[0] == null) return; x.strokeStyle = l[1]; x.beginPath(); x.moveTo(X(l[0]), 2); x.lineTo(X(l[0]), H); x.stroke(); }); x.setLineDash([]);
    return function (px) { var i = Math.floor((px - 5) / bw); return i < 0 || i >= n ? '' : '<b>' + N(lab((i0 + i) * sp) + ' … ' + lab((i0 + i + 1) * sp)) + '</b><span>' + esc(T('bk_nT', { n: A.loc(B[i]) })) + '</span>'; };
  }

  /* ---------------------------------------------------------------- List of trades: each trade an exit row over its entry row */
  var SORT = { n: function (r) { return r.n; }, size: function (r) { return r.t.qty * r.t.entry; }, pnl: function (r) { return r.t.pnl; }, ru: function (r) { return r.ru; }, dd: function (r) { return r.dd; } };
  function list(b, R) {
    var sym = R.cell.cfg.sym, cl = R.cell, m = R.m, rows = m.tr.concat(m.op), f = SORT[V.sort] || SORT.n;
    if (!rows.length) { b.appendChild(h('<p class="pm-empty">' + esc(T('btNoTrades')) + '</p>')); return; }
    rows.sort(function (x, y) { return (V.desc ? -1 : 1) * (f(x) - f(y) || x.n - y.n); });
    var info = h('<p class="pm-note pm-bkln"></p>'); info.textContent = T('st_nTrades', { n: A.loc(m.tr.length) }) + (m.open ? ' · ' + T('bk_plusOpen', { n: A.loc(m.open) }) : '') + ' · ' + T('bk_listTip'); b.appendChild(info);
    var two = function (v, p, cls) { return cash(v, sym, cls) + '<small class="pm-stsub ' + cls + '">' + N(pct(p)) + '</small>'; };
    var html = rows.slice(0, shown).map(function (r) {
      var t = r.t, L = t.side > 0, c1 = L ? 'pm-stl' : 'pm-sts';
      return '<tbody class="pm-sttr' + (sel === r.n ? ' on' : '') + '" data-n="' + r.n + '" tabindex="0">' +
        '<tr><td rowspan="2">' + N(int(r.n)) + '</td><td class="' + c1 + '">' + esc(T(L ? 'st_exitL' : 'st_exitS')) + '</td><td>' + (t.t1 ? N(esc(A.fmtT(t.t1))) : '—') + '</td><td>' + esc(exitName(t)) + '</td><td>' + (t.exit > 0 ? N(cl.fmt(t.exit)) : '—') + '</td>' +
        '<td rowspan="2">' + N((+t.qty.toPrecision(6)).toLocaleString('en-US', { maximumFractionDigits: 8 })) + '<small class="pm-stsub">' + cash(t.qty * t.entry, sym) + '</small></td><td rowspan="2">' + two(t.pnl, t.pct, ud(t.pnl)) + '</td><td rowspan="2">' + two(r.ru, r.rup, ud(r.ru)) + '</td><td rowspan="2">' + two(-r.dd, -r.ddp, r.dd > 0 ? 'dn' : '') + '</td><td rowspan="2">' + two(r.cum, r.cump, ud(r.cum)) + '</td></tr>' +
        '<tr><td class="' + c1 + '">' + esc(T(L ? 'st_entryL' : 'st_entryS')) + '</td><td>' + N(esc(A.fmtT(t.t0))) + '</td><td>' + esc(T(L ? 'long' : 'short')) + '</td><td>' + N(cl.fmt(t.entry)) + '</td></tr></tbody>';
    }).join('');
    var th = function (k, s) { return '<th' + (s ? ' aria-sort="' + (V.sort === s ? V.desc ? 'descending' : 'ascending' : 'none') + '"><button type="button" class="pm-bks" data-s="' + s + '">' + esc(T(k)) + '<i>' + (V.sort === s ? V.desc ? '↓' : '↑' : '') + '</i></button>' : '>' + esc(T(k))) + '</th>'; };
    var tw = h('<div class="pm-tw pm-sttw"><table class="pm-tbl pm-sttbl pm-stlist"><thead><tr>' + th('st_no', 'n') + th('st_type') + th('st_dt') + th('st_sig') + th('st_px') + th('st_size', 'size') + th('st_npl', 'pnl') + th('st_ru', 'ru') + th('st_ddt', 'dd') + th('st_cum') + '</tr></thead>' + html + '</table></div>');
    b.appendChild(tw);
    $$('[data-s]', tw).forEach(function (x) { x.onclick = function () { var k = x.getAttribute('data-s'); if (V.sort === k) V.desc = V.desc ? 0 : 1; else { V.sort = k; V.desc = 1; } keep(); shown = 50; render(); }; });
    $$('.pm-sttr', tw).forEach(function (tb) {
      var go = function () {
        var n = +tb.getAttribute('data-n'), r = m.tr.concat(m.op)[n - 1]; if (!r) return; sel = n; $$('.pm-sttr.on', tw).forEach(function (x) { x.classList.remove('on'); }); tb.classList.add('on');
        if (V.max) { V.max = 0; keep(); size($('#pm-st')); } if (cl._st0) cl._st0.at = 0; marks(cl, R.acct); A.goDate(cl, r.t.t0);
      };
      tb.onclick = go; tb.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    });
    if (rows.length > shown) { var mb = h('<div class="pm-row"></div>'); mb.appendChild(button(T('st_more', { n: A.loc(rows.length - shown) }), function () { shown += 200; render(); })); b.appendChild(mb); }
  }

  /* ---------------------------------------------------------------- Properties */
  function sizeText(c, sym) { return c.szt === 1 ? cash(c.size, sym) : c.szt === 2 ? N(c.size.toLocaleString('en-US', { maximumFractionDigits: 8 })) + ' ' + esc(T('bk_units')) : N(c.size + '%') + ' ' + esc(T('bk_ofEq')); }
  function feeText(c, sym) { return c.feet ? cash(c.fee, sym) + ' ' + esc(T(c.feet === 1 ? 'bk_perOrd' : 'bk_perCon')) : N(c.fee + '%') + ' ' + esc(T('bk_perSide')); }
  function properties(b, R) {
    var cl = R.cell, c = R.cfg, sym = cl.cfg.sym, q = quote(sym), bars = R.bars, S = strat(R.id) || {};
    var grp = function (title, rows) { return '<details class="pm-stpg" open><summary>' + esc(T(title)) + '</summary><table class="pm-tbl pm-stkv">' + rows.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + r[1] + '</td></tr>'; }).join('') + '</table></details>'; };
    var p = function (v) { return v ? N(v + '%') : '—'; };
    var html = grp('st_sp', c.vm ? vmRows(c.vm, sym, q) : [[T('st_cap'), cash(c.bal, sym)], [T('st_os'), sizeText(c, sym)], [T('bk_lev'), N(c.lev + '×')], [T('st_pyr'), N(String(c.pyr))], [T('bk_fee'), feeText(c, sym)], [T('bk_slip'), N(c.slip + '%')],
        [T('bk_sl'), p(c.sl)], [T('bk_tp'), p(c.tp)], [T('bk_trail'), p(c.trail)], [T('bt_dir'), esc(T('dir_' + c.dir))], [T('st_fill'), esc(T('st_fillv'))], [T('st_recalc'), esc(T('st_recalcv'))]]) +
      grp('st_si', Object.keys(R.q).length ? Object.keys(R.q).map(function (k) { return [S.labels && S.labels[k] || T('p_' + k), N(R.q[k])]; }) : [[T('btNoParams'), '']]) +
      grp('st_symi', [[T('st_symbol'), N(esc(P.pair(sym)))], [T('st_tf'), N(esc(A.tfLabel(cl.cfg.tf)))], [T('st_ctype'), esc(T('ty_' + cl.cfg.type)) + (/^(heikin|renko|lbreak|kagi|pnf|range)$/.test(cl.cfg.type) ? ' <small>' + esc(T('bk_real')) + '</small>' : '')], [T('st_qcur'), esc(q)], [T('st_tick'), N(esc(tick(cl, bars)))]]) +
      grp('st_dr', [[T('st_trange'), '<bdi>' + esc(day(bars[0].t) + ' – ' + day(bars[bars.length - 1].t)) + '</bdi>'], [T('st_bars'), N(int(bars.length))]]);
    var w = h('<div class="pm-stprops">' + html + '<div class="pm-row"></div></div>'); $('.pm-row', w).appendChild(button(T('st_set'), function () { settings(cl); }, 1)); b.appendChild(w);
    if (S.desc) { var ds = h('<p class="pm-note"></p>'); ds.textContent = S.desc; b.appendChild(ds); }
  }
  function vmSize(v, q) { return v.qt === 'percent_of_equity' ? T('st_osv', { v: v.qv }) : v.qt === 'cash' ? v.qv + ' ' + q : v.qv + ' ' + T('st_ct'); }
  function vmRows(v, sym, q) {
    var n = function (x) { return '<span class="pm-num">' + esc(String(x)) + '</span>'; };
    return [[T('st_cap'), n(money(v.cap, sym)) + ' ' + esc(v.cur || q)], [T('st_os'), esc(vmSize(v, v.cur || q))], [T('st_pyr'), n(v.pyr)], [T('st_com'), n(v.cv) + ' ' + esc(v.ct === 'percent' ? '%' : T(v.ct === 'cash_per_order' ? 'st_cperO' : 'st_cperC'))], [T('st_slipT'), n(v.slip)], [T('st_poc'), esc(T(v.poc ? 'px_yes' : 'px_no'))], [T('st_recalc'), esc(T('st_recalcv'))]];
  }
  /* the Properties of a Pine strategy, under the names TradingView uses; what is left as the script says is not stored */
  function settingsVm(cell, s) {
    var R = cur && cur.vm && cur.cell === cell ? cur.vm.props : null; if (!R) return; var A0 = P.UP, f = h('<form class="pm-iset pm-stset"><div data-p></div><div class="pm-row"><button class="pm-btn pri" type="submit"></button><button class="pm-btn" type="button" data-i></button><button class="pm-btn" type="button" data-r></button><button class="pm-btn" type="button" data-x></button></div></form>'), box = $('[data-p]', f);
    function nf(label, name, val, mn) { var r = h('<label class="pm-field"><span></span><input class="pm-in" type="number" step="any" inputmode="decimal"></label>'); $('span', r).textContent = label; var i = $('input', r); i.name = name; i.min = mn; i.value = val; box.appendChild(r); return i; }
    function sf(label, name, opts, val) { var r = h('<label class="pm-field"><span></span><select class="pm-in"></select></label>'); $('span', r).textContent = label; var e = $('select', r); e.name = name; opts.forEach(function (o, i) { e.appendChild(new Option(o, String(i))); }); e.value = String(val); box.appendChild(r); return e; }
    var cy = R.cur || quote(cell.cfg.sym); nf(T('st_cap') + ' (' + cy + ')', 'cap', R.cap, 1); nf(T('st_os'), 'qv', R.qv, 0); sf(T('st_osu'), 'qt', [T('st_ct'), cy, T('st_pe')], A0.QT.indexOf(R.qt)); nf(T('st_pyr'), 'pyr', R.pyr, 1); nf(T('st_com'), 'cv', R.cv, 0); sf(T('st_comu'), 'ct', ['%', T('st_cperC'), T('st_cperO')], A0.CT.indexOf(R.ct)); nf(T('st_slipT'), 'slip', R.slip, 0); sf(T('st_poc'), 'poc', [T('px_no'), T('px_yes')], R.poc ? 1 : 0);
    $('[type="submit"]', f).textContent = T('apply'); $('[data-i]', f).textContent = T('st_inputs'); $('[data-r]', f).textContent = T('reset'); $('[data-x]', f).textContent = T('cancel'); $('[data-x]', f).onclick = A.closeModal;
    function again() { A.save(); A.closeModal(); if (cell.renderInds) { cell.renderInds(true); cell.legend(); } run(cell); }
    $('[data-r]', f).onclick = function () { s.pr = {}; again(); };
    var x = cell.cfg.inds.filter(function (z) { return z.id === s.id; })[0]; if (x) $('[data-i]', f).onclick = function () { A.closeModal(); A.indSettings(cell, x); }; else $('[data-i]', f).hidden = true;
    f.onsubmit = function (e) { e.preventDefault(); var o = Object.assign({}, s.pr), was = { cap: R.cap, qv: R.qv, qt: A0.QT.indexOf(R.qt), pyr: R.pyr, cv: R.cv, ct: A0.CT.indexOf(R.ct), slip: R.slip, poc: R.poc ? 1 : 0 }, bad = false; Object.keys(was).forEach(function (k) { var v = +$('[name="' + k + '"]', f).value; if (!isFinite(v) || v < 0 || (k === 'cap' || k === 'qv') && !(v > 0)) bad = true; if (v !== was[k]) o[k] = v; }); if (bad) { A.toast(T('badParams')); return; } s.pr = o; again(); };
    A.modal(sname(s.id) + ' — ' + T('st_props'), f, { nofocus: true });
  }

  function tick(cl, bars) { var t = bars.length ? cl.fmt(bars[bars.length - 1].c) : '0', m = /[.,](\d+)$/.exec(t); return m && t.indexOf('.') >= 0 ? '0.' + new Array(m[1].length).join('0') + '1' : '1'; }

  /* ================================================================ the strategy's settings: Inputs and Properties, as on TradingView */
  function settings(cell) {
    var s = cell.cfg.strat; if (!s) return; var S = strat(s.id); if (!S) return; if (S.vm) return settingsVm(cell, s);
    var sym = cell.cfg.sym, qn = quote(sym), q = params(cell), c = props(cell), ks = Object.keys(S.p || {}), LIM = {};
    var f = h('<form class="pm-iset pm-stset" novalidate><div class="pm-dtabs" role="tablist"><button type="button" role="tab" class="pm-dtab" data-tb="in"></button><button type="button" role="tab" class="pm-dtab" data-tb="pr"></button></div><div data-p="in"></div><div data-p="pr" class="pm-bkset"></div><p class="pm-bkerr" role="alert" hidden></p>' +
      '<div class="pm-row"><button class="pm-btn pri" type="submit"></button><button class="pm-btn" type="button" data-x></button><span class="pm-grow"></span><button class="pm-btn" type="button" data-r></button></div></form>');
    var show = function (t) { $$('[data-tb]', f).forEach(function (x) { var on = x.getAttribute('data-tb') === t; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); }); $('[data-p="in"]', f).hidden = t !== 'in'; $('[data-p="pr"]', f).hidden = t !== 'pr'; };
    $('[data-tb="in"]', f).textContent = T('st_inputs'); $('[data-tb="pr"]', f).textContent = T('st_props');
    $$('[data-tb]', f).forEach(function (b) { b.onclick = function () { show(b.getAttribute('data-tb')); }; }); show('in');
    var pin = $('[data-p="in"]', f), ppr = $('[data-p="pr"]', f), er = $('.pm-bkerr', f);
    ks.forEach(function (k) { P.bt.field(pin, (S.labels && S.labels[k]) || T('p_' + k), 'q_' + k, q[k]); });
    if (!ks.length) pin.appendChild(h('<p class="pm-note">' + esc(T('btNoParams')) + '</p>'));
    var ds = T('sgd_' + s.id); if (ds !== 'sgd_' + s.id) { var dn = h('<p class="pm-note"></p>'); dn.textContent = ds; pin.appendChild(dn); }
    var fld = function (label, name, v, lo, hi) { var i = P.bt.field(ppr, label, name, v); LIM[name] = [lo, hi, label]; return i; };
    /* a number and what it counts, side by side, as TradingView's «Order size» */
    var pair = function (i, name, opts, v) { var se = h('<select class="pm-in"></select>'), r = i.parentNode, w = h('<span class="pm-bk2"></span>'); se.name = name; se.setAttribute('aria-label', $('span', r).textContent); opts.forEach(function (o, k) { se.appendChild(new Option(o, k)); }); se.value = v; r.appendChild(w); w.appendChild(i); w.appendChild(se); return se; };
    fld(T('st_cap') + ' (' + qn + ')', 'bal', c.bal, 1, 1e15);
    pair(fld(T('st_os'), 'size', c.size, 0, 1e15), 'szt', ['% ' + T('bk_ofEq'), qn, T('bk_units')], c.szt);
    fld(T('bk_lev'), 'lev', c.lev, 1, 125); fld(T('bk_pyr'), 'pyr', c.pyr, 1, 50);
    pair(fld(T('bk_fee'), 'fee', c.fee, 0, 1e12), 'feet', ['% ' + T('bk_perSide'), qn + ' ' + T('bk_perOrd'), qn + ' ' + T('bk_perCon')], c.feet);
    fld(T('bk_slip') + ' (%)', 'slip', c.slip, 0, 5); fld(T('bk_sl') + ' (%)', 'sl', c.sl || '', 0, 99); fld(T('bk_tp') + ' (%)', 'tp', c.tp || '', 0, 1000); fld(T('bk_trail') + ' (%)', 'trail', c.trail || '', 0, 99);
    var dr = h('<label class="pm-field"><span></span><select class="pm-in" name="dir"></select></label>'); $('span', dr).textContent = T('bt_dir');
    ['both', 'long', 'short'].forEach(function (k) { $('select', dr).appendChild(new Option(T('dir_' + k), k)); }); $('select', dr).value = c.dir; ppr.appendChild(dr);
    var nt = h('<p class="pm-note"></p>'); nt.textContent = T('st_fillv') + ' ' + T('bk_levNote'); ppr.appendChild(nt);
    $('[type="submit"]', f).textContent = T('apply'); $('[data-r]', f).textContent = T('bk_def'); $('[data-x]', f).textContent = T('cancel');
    $('[data-x]', f).onclick = A.closeModal;
    $('[data-r]', f).onclick = function () { s.q = {}; s.pr = {}; A.save(); A.closeModal(); sel = 0; run(cell); };
    var bad = function (i, tab, text) { show(tab); $$('.pm-in', f).forEach(function (x) { x.removeAttribute('aria-invalid'); }); if (i) { i.setAttribute('aria-invalid', 'true'); i.focus(); } er.textContent = text; er.hidden = false; };
    f.onsubmit = function (e) {
      e.preventDefault(); var nq = {}, o = {}, k, v, i;
      for (k = 0; k < ks.length; k++) { i = $('[name="q_' + ks[k] + '"]', f); v = i.value.trim() === '' ? NaN : +i.value; nq[ks[k]] = v; if (!isFinite(v) || !(v > 0 || S.zero && S.zero[ks[k]])) return bad(i, 'in', T('bk_num', { f: (S.labels && S.labels[ks[k]]) || T('p_' + ks[k]) })); }
      if (!P.btValid(nq, S)) return bad(null, 'in', T('badParams'));
      o.szt = +$('[name="szt"]', f).value; o.feet = +$('[name="feet"]', f).value; o.dir = $('[name="dir"]', f).value;
      var names = Object.keys(LIM); for (k = 0; k < names.length; k++) {
        i = $('[name="' + names[k] + '"]', f); v = i.value.trim() === '' ? 0 : +i.value; var L = LIM[names[k]], lo = L[0], hi = L[1];
        if (names[k] === 'size') { lo = o.szt ? 1e-12 : 0.1; hi = o.szt ? 1e15 : 100; } if (names[k] === 'fee' && !o.feet) hi = 5;
        if (!isFinite(v) || v < lo || v > hi) return bad(i, 'pr', hi > 1e9 ? T('bk_num', { f: L[2] }) : T('bk_lim', { f: L[2], a: A.loc(lo), b: A.loc(hi) }));
        o[names[k]] = v;
      }
      var sn = P.bt.sane(o), db = P.bt.defBal(sym); if (sn.bal === db) delete sn.bal; else { sn.balh = qh(sym); sn.balk = +(sn.bal / db).toPrecision(8); }
      s.q = nq; s.pr = sn; A.save(); A.closeModal(); sel = 0; run(cell);
    };
    A.modal(sname(s.id) + ' — ' + T('st_set'), f, { nofocus: true });
  }

  /* ================================================================ adding and removing, opening and closing */
  function add(cell, id) {
    if (!strat(id)) return;
    cell.cfg.strat = { id: id, q: {}, pr: {} }; A.save(); V.min = 0; V.hid = 0; keep(); shown = 50; sel = 0;
    if (cell !== A.active()) A.setActive(cell.i);
    cur = null; render(); run(cell);
  }
  /* the strategy leaves the chart; the panel stays with its list of ready ones, so another can be tried */
  function remove(cell) {
    var s = cell.cfg.strat, S = s && strat(s.id); delete cell.cfg.strat; A.save(); seq++; marks(cell, null); cur = null; sel = 0; open = 1; render();
    if (S && S.vm && cell.cfg.inds.some(function (x) { return x.id === s.id; })) { cell.cfg.inds = cell.cfg.inds.filter(function (x) { return x.id !== s.id; }); cell.indsChanged(); }   /* a Pine strategy is one thing on the chart, as on TradingView */
  }
  function show(cell) {
    cell = cell || A.active(); if (!cell) return; if (cell.blind) { A.toast(T('bk_blind')); return; }
    if (cell !== A.active()) A.setActive(cell.i);
    open = 1; V.min = 0; V.hid = 0; keep(); render(); if (cell.cfg.strat && !(cur && cur.key === key(cell) && (cur.acct || cur.busy))) run(cell);
  }
  function hide() { open = 0; V.hid = 1; V.max = 0; keep(); render(); }
  function toggle(cell) { cell = cell || A.active(); if (visible(cell) && !V.min) hide(); else show(cell); }

  /* ================================================================ wiring */
  var mine = function (c) { return c && c.cfg.strat && c === A.active(); };
  A.on('inds', function (cell) {                         /* a Pine strategy taken off the chart leaves the tester; new inputs count here too */
    var s = cell.cfg.strat, S = s && strat(s.id); if (!s || !S || !S.vm) return; var x = cell.cfg.inds.filter(function (z) { return z.id === s.id; })[0];
    if (!x) remove(cell); else { var k = JSON.stringify(x.pn && x.pn.ov || 0); if (cell._stOv !== undefined && cell._stOv !== k && cell === A.active()) later(cell, 120); cell._stOv = k; }
  });
  A.on('data', function (c) { if (mine(c)) later(c, 80); else if (c === A.active()) render(); });
  A.on('tick', function (c, b, closed) { if (closed && mine(c)) later(c, 400); });
  A.on('replay', function (c) { if (mine(c)) later(c, 120); });
  /* another symbol or timeframe: the old figures go at once, before the new candles are here */
  ['sym', 'tf'].forEach(function (k) { A.on(k, function (c) { sel = 0; c = c && c.cfg ? c : A.active(); if (c === A.active()) { cur = null; seq++; render(); } }); });
  A.on('active', function (c) { shown = 50; cur = null; sel = 0; render(); if (c && c.cfg.strat) later(c, 30); });
  A.on('lang', function () { var el = $('#pm-st'); if (el) el.remove(); cur = null; render(); var c = A.active(); if (c && c.cfg.strat) later(c, 60); });
  A.on('grid', function () { render(); var c = A.active(); if (c && c.cfg.strat) later(c, 60); });
  A.on('ready', function () { render(); var c = A.active(); if (c && c.cfg.strat) later(c, 300); });
  A.on('tz', function () { render(); });
  /* another window size: the panel's own height follows (size() itself sends a resize for the chart, hence the check) */
  var win = window.innerWidth + 'x' + window.innerHeight;
  window.addEventListener('resize', function () { var w = window.innerWidth + 'x' + window.innerHeight, el = $('#pm-st'); if (w === win) return; win = w; if (el && !el.hidden) size(el); });

  P.stester = { add: add, remove: remove, toggle: toggle, show: show, hide: hide, run: run, open: function (cell) { if (cell && cell.cfg.strat) show(cell); }, result: function () { return cur; } };
  /* the old door to the tester's window (saved links and the site's checks) */
  P.bt.tester = function (cell, o) { if (o && o.id) add(cell, o.id); else show(cell); };
  if (A.cells && A.cells().length) setTimeout(function () { render(); var c = A.active(); if (c && c.cfg.strat) later(c, 200); }, 0);
})();
