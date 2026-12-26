/* entekhab.net — /market/ the Strategy Tester, docked under the chart the way TradingView docks it.
   It is there only while the active chart carries a strategy (added from Indicators › Strategies, or written in the
   code editor). Tabs as on TradingView: Overview (the equity curve with drawdown and buy & hold), Performance,
   Trades analysis, Risk/performance ratios, List of trades and Properties; a range of dates; the strategy's own
   settings (Inputs and Properties); the optimizer; a CSV of the trades. The strategy is recalculated when the chart's
   symbol or timeframe changes and on every closed bar. Trades are drawn on the chart as TradingView draws them.
   Everything runs in this browser on past prices: no order is sent anywhere.
   A strategy the visitor wrote in Pine runs in the script engine (upine.js), which gives its own trades and equity.
   Author: Omid Dabbaghchi Mokri */
(function () {
  'use strict';
  var P = window.PRO, A = P && P.app; if (!A || !P.bt) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$, d = document;
  var KEY = 'ek_pro_std';
  var V = Object.assign({ hgt: 0, tab: 'ov', min: 0, max: 0, eq: 1, dd: 1, bh: 0, ex: 0, abs: 1, rng: 'chart', from: '', to: '', desc: 1 }, P.store.get(KEY, {}) || {});
  function keep() { P.store.set(KEY, V); }
  var TABS = [['ov', 'st_ov'], ['perf', 'st_perf'], ['ta', 'st_ta'], ['rr', 'st_rr'], ['lt', 'st_lt'], ['pp', 'st_props']];
  var RANGES = [['chart', 0], ['d7', 7], ['d30', 30], ['d90', 90], ['d365', 365], ['all', -1], ['custom', -2]];
  var cur = null, seq = 0, timer = null, shown = 50;

  /* ================================================================ the strategy behind an id */
  function strat(id) {
    var B = P.btStrats || {};
    if (B[id]) return B[id];
    if (P.script && P.script.strat) return P.script.strat(id);
    return null;
  }
  function sname(id) { var S = strat(id); return S && S.name ? S.name : T('sg_' + id); }
  function params(cell) { var s = cell.cfg.strat, S = strat(s.id), q = {}; Object.keys(S.p || {}).forEach(function (k) { var v = s.q && s.q[k]; q[k] = isFinite(v) && v > 0 || (S.zero && S.zero[k] && isFinite(v)) ? +v : S.p[k]; }); return q; }
  function props(cell) { var s = cell.cfg.strat, c = P.bt.forSym(cell.cfg.sym); if (s.pr && Object.keys(s.pr).length) c = P.bt.sane(Object.assign({}, c, s.pr)); return c; }
  function quote(sym) { return P.bt.quote(sym); }
  function money(v, sym) {                     /* the tester shows cash with two decimals, as TradingView does */
    var t = P.bt.money(v, sym); if (Math.abs(v) >= 100 || !/\.\d{3,}/.test(t)) return t;
    return (v < 0 ? '\u2212' : '') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function pct(v) { return P.bt.pct(v); }
  function int(v) { return Math.round(v).toLocaleString('en-US'); }
  function num2(v) { return v == null || !isFinite(v) ? '—' : v.toFixed(2); }
  function ud(v) { return v > 0 ? 'up' : v < 0 ? 'dn' : ''; }

  /* ================================================================ running */
  function wantBars(cell) {
    var have = cell.replay ? cell.replay.i + 1 : cell.bars.length, sec = cell.tfSec() || 86400, r = V.rng;
    if (r === 'all') return 20000;
    if (r === 'custom' && V.from) { var f = Date.parse(V.from) / 1000; if (isFinite(f) && cell.bars.length) return Math.min(20000, Math.max(have, Math.ceil((cell.bars[cell.bars.length - 1].t - f) / sec) + 2)); }
    var dd = (RANGES.filter(function (x) { return x[0] === r; })[0] || [])[1];
    if (dd > 0) return Math.min(20000, Math.max(have, Math.ceil(dd * 86400 / sec) + 2));
    return 0;
  }
  function cut(cell, bars) {
    var r = V.rng, last = bars.length ? bars[bars.length - 1].t : 0, from = -Infinity, to = Infinity;
    var dd = (RANGES.filter(function (x) { return x[0] === r; })[0] || [])[1];
    if (dd > 0) from = last - dd * 86400;
    if (r === 'custom') { var f = Date.parse(V.from) / 1000, t = Date.parse(V.to) / 1000; if (isFinite(f)) from = f; if (isFinite(t)) to = t + 86399; }
    return bars.filter(function (b) { return b.t >= from && b.t <= to; });
  }
  function run(cell) {
    var s = cell.cfg.strat; if (!s) return;
    var S = strat(s.id), my = ++seq;
    if (!S) { cur = { cell: cell, err: T('st_gone') }; render(); return; }
    cur = cur && cur.cell === cell && cur.id === s.id ? Object.assign(cur, { busy: 1 }) : { cell: cell, id: s.id, busy: 1 }; paintBusy();
    Promise.all([P.bt.barsFor(cell, wantBars(cell)), S.btc ? P.bt.sigsFor(cell.cfg.sym) : Promise.resolve([])]).then(function (r) {
      if (my !== seq || !cell.cfg.strat) return;
      var bars = cut(cell, r[0]), q = params(cell), cfg = props(cell);
      if (S.vm) { runVm(cell, s, r[0], bars, my); return; }
      if (bars.length < 60) { cur = { cell: cell, id: s.id, err: T('needMore') }; render(); marks(cell, null); return; }
      var acct = P.btRun(cell.cfg.sym, bars, S, q, cfg, { sigs: r[1] });
      cur = { cell: cell, id: s.id, q: q, cfg: cfg, bars: bars, acct: acct, m: metrics(acct, bars, cell.tfSec(), cfg) };
      marks(cell, acct); render();
    }, function () { if (my !== seq) return; cur = { cell: cell, id: s.id, err: T('netErr') }; render(); });
  }
  /* a Pine strategy of the visitor: the engine sees every candle there is and places orders only inside the chosen dates */
  function runVm(cell, s, all, bars, my) {
    marks(cell, null); if (!bars.length) { cur = { cell: cell, id: s.id, err: T('needMore') }; render(); return; }
    P.UP.report(cell, s.id, all, bars[0].t, bars[bars.length - 1].t).then(function (r) {
      if (my !== seq || !cell.cfg.strat) return; var X = r && r.ok && r.strat;
      if (!X) { cur = { cell: cell, id: s.id, err: r && r.errors && r.errors[0] ? P.UP.say(r.errors[0]) : T('needMore') }; render(); return; }
      var pp = X.props, e0 = X.open[0], tr = X.trades.map(function (t) { return { side: t.d, entry: t.ep, exit: t.xp, qty: t.q, t0: t.et, t1: t.xt, pnl: t.pnl, pct: t.ep * t.q > 0 ? t.pnl / (t.ep * t.q) * 100 : 0, ret: t.pnl / pp.cap * 100, why: 'vm', nm: t.xc || t.xi, en: t.ec || t.ei, com: t.com, ru: t.ru, dd: t.dd }; });
      var oq = X.open.reduce(function (a, l) { return a + l.q; }, 0), ov = X.open.reduce(function (a, l) { return a + l.q * l.ep; }, 0), k0 = Math.max(0, bi(bars, bars[0].t));
      var acct = { cfg: { sl: 0, tp: 0 }, trades: tr, start: pp.cap, bal: pp.cap + X.net, fees: X.comm, nb: bars.length, nin: X.bars, px: X.px, lastT: bars[bars.length - 1].t, orders: [],
        curve: X.curve.map(function (e, i) { return bars[k0 + i] ? { t: bars[k0 + i].t, e: e } : null; }).filter(Boolean), pos: e0 ? { side: e0.d, entry: ov / oq, qty: oq, t: e0.et, margin: ov, lev: 1 } : null, equity: function () { return X.eq; } };
      var cfg = { bal: pp.cap, size: pp.qt === 'percent_of_equity' ? pp.qv : 0, lev: 1, fee: 0, slip: 0, sl: 0, tp: 0, trail: 0, dir: 'both', vm: pp };
      cur = { cell: cell, id: s.id, q: {}, cfg: cfg, bars: bars, acct: acct, vm: X, m: metrics(acct, bars, cell.tfSec(), cfg) }; cur.m.tr.forEach(function (x) { x.fee = x.t.com; x.ru = x.t.ru; x.dd = x.t.dd; x.rup = x.t.ru / (x.t.entry * x.t.qty) * 100; x.ddp = x.t.dd / (x.t.entry * x.t.qty) * 100; }); ['all', 'long', 'short'].forEach(function (w) { cur.m[w].fee = cur.m.tr.filter(function (x) { return w === 'all' || (x.t.side > 0) === (w === 'long'); }).reduce(function (a, x) { return a + x.t.com; }, 0); });
      cur.m.opl = X.opl; cur.m.oplp = X.opl / pp.cap * 100; render();
    });
  }
  function later(cell, ms) { clearTimeout(timer); timer = setTimeout(function () { if (cell.cfg.strat && cell === A.active()) run(cell); }, ms || 60); }

  /* ================================================================ the numbers TradingView shows */
  function bi(bars, t) { var lo = 0, hi = bars.length - 1, r = -1; while (lo <= hi) { var m = (lo + hi) >> 1; if (bars[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
  function metrics(acct, bars, sec, cfg) {
    var st = P.bt.stats(acct, bars, sec), fee = cfg.fee / 100, cum = 0, maxQ = 0;
    var tr = acct.trades.map(function (t, k) {
      var i0 = Math.max(0, bi(bars, t.t0)), i1 = Math.max(i0, bi(bars, t.t1)), hi = -Infinity, lo = Infinity;
      for (var i = i0; i <= i1; i++) { if (bars[i].h > hi) hi = bars[i].h; if (bars[i].l < lo) lo = bars[i].l; }
      var up = t.side > 0 ? hi - t.entry : t.entry - lo, dn = t.side > 0 ? t.entry - lo : hi - t.entry;
      cum += t.pnl; if (t.qty > maxQ) maxQ = t.qty;
      return { n: k + 1, t: t, ru: Math.max(0, up) * t.qty, rup: Math.max(0, up) / t.entry * 100, dd: Math.max(0, dn) * t.qty, ddp: Math.max(0, dn) / t.entry * 100,
        cum: cum, cump: cum / acct.start * 100, fee: t.qty * t.entry * fee + (t.why === 'liq' ? 0 : t.qty * t.exit * fee), bars: Math.max(0, i1 - i0) };
    });
    function side(sg) {
      var a = tr.filter(function (x) { return !sg || x.t.side === sg; }), p = a.map(function (x) { return x.t.pnl; });
      var w = a.filter(function (x) { return x.t.pnl > 0; }), l = a.filter(function (x) { return x.t.pnl < 0; }), sum = function (z, f) { return z.reduce(function (s, x) { return s + f(x); }, 0); };
      var gp = sum(w, function (x) { return x.t.pnl; }), gl = -sum(l, function (x) { return x.t.pnl; }), n = a.length;
      var mx = function (z, f, sgn) { return z.length ? z.reduce(function (m, x) { var v = f(x); return sgn * v > sgn * m ? v : m; }, f(z[0])) : null; };
      return {
        n: n, w: w.length, l: l.length, e: n - w.length - l.length, net: gp - gl, gp: gp, gl: gl, pf: gl > 0 ? gp / gl : gp > 0 ? Infinity : null,
        pp: n ? w.length / n * 100 : null, fee: sum(a, function (x) { return x.fee; }),
        avg: n ? (gp - gl) / n : null, avgp: n ? sum(a, function (x) { return x.t.pct; }) / n : null,
        avgw: w.length ? gp / w.length : null, avgwp: w.length ? sum(w, function (x) { return x.t.pct; }) / w.length : null,
        avgl: l.length ? -gl / l.length : null, avglp: l.length ? sum(l, function (x) { return x.t.pct; }) / l.length : null,
        ratio: w.length && l.length && gl > 0 ? (gp / w.length) / (gl / l.length) : null,
        lw: mx(w, function (x) { return x.t.pnl; }, 1), lwp: mx(w, function (x) { return x.t.pct; }, 1), ll: mx(l, function (x) { return x.t.pnl; }, -1), llp: mx(l, function (x) { return x.t.pct; }, -1),
        ab: n ? sum(a, function (x) { return x.bars; }) / n : null, abw: w.length ? sum(w, function (x) { return x.bars; }) / w.length : null, abl: l.length ? sum(l, function (x) { return x.bars; }) / l.length : null,
        maxq: a.length ? Math.max.apply(null, a.map(function (x) { return x.t.qty; })) : 0, p: p
      };
    }
    /* equity run-up: the largest climb from a low to a later high; drawdown the other way, both on the bar-by-bar equity */
    var C = acct.curve, lo = acct.start, hi = acct.start, ru = 0, rup = 0, dd = 0, ddp = 0;
    C.forEach(function (c) { if (c.e < lo) lo = c.e; if (c.e - lo > ru) { ru = c.e - lo; rup = lo > 0 ? ru / lo * 100 : 0; } if (c.e > hi) hi = c.e; if (hi - c.e > dd) { dd = hi - c.e; ddp = hi > 0 ? dd / hi * 100 : 0; } });
    var q = acct.pos, opl = q && acct.px > 0 ? q.qty * (acct.px - q.entry) * q.side : 0, b0 = bars[0], b1 = bars[bars.length - 1];
    var bh = b0 && b0.o > 0 ? acct.start * (b1.c / b0.o - 1) : 0;
    return { st: st, tr: tr, all: side(0), long: side(1), short: side(-1), ru: ru, rup: rup, dd: dd, ddp: ddp, open: q ? 1 : 0, opl: opl, oplp: opl / acct.start * 100, bh: bh, bhp: bh / acct.start * 100, maxq: maxQ, liq: st.liq };
  }

  /* ================================================================ trades on the chart, as TradingView marks them */
  function marks(cell, acct) {
    if (cell.replay && cell.replay.acct) return;                   /* the practice account of the replay has the chart's marks */
    if (!acct) { if (cell.btMarks && cell._stMarks) { cell.btMarks = null; cell._stMarks = 0; cell.marks(); } return; }
    var out = [], L = T('long'), S = T('short');
    acct.trades.forEach(function (t, k) {
      out.push({ time: t.t0, position: t.side > 0 ? 'belowBar' : 'aboveBar', color: t.side > 0 ? '#2962ff' : '#f23645', shape: t.side > 0 ? 'arrowUp' : 'arrowDown', size: 1, text: t.side > 0 ? L : S });
      if (t.why !== 'rev') out.push({ time: t.t1, position: t.side > 0 ? 'aboveBar' : 'belowBar', color: t.side > 0 ? '#f23645' : '#2962ff', shape: t.side > 0 ? 'arrowDown' : 'arrowUp', size: 1, text: exitName(t) });
    });
    if (acct.pos) out.push({ time: acct.pos.t, position: acct.pos.side > 0 ? 'belowBar' : 'aboveBar', color: acct.pos.side > 0 ? '#2962ff' : '#f23645', shape: acct.pos.side > 0 ? 'arrowUp' : 'arrowDown', size: 1, text: acct.pos.side > 0 ? L : S });
    cell.btMarks = out; cell._stMarks = 1; cell.marks();
  }
  function exitName(t) { return t.why === 'vm' ? String(t.nm || '') : t.why === 'rev' ? T(t.side > 0 ? 'short' : 'long') : t.why === 'sig' ? T('st_close') : T('why_' + t.why); }

  /* ================================================================ the dock */
  function mount() {
    var bot = $('#pro .pm-bot'); if (!bot) return null;
    var el = $('#pm-st');
    if (!el) {
      el = h('<section class="pm-st" id="pm-st" hidden><div class="pm-stgrip" title=""></div><div class="pm-sth"><div class="pm-stname"><b></b><button type="button" class="pm-ib" data-a="set"></button><button type="button" class="pm-ib" data-a="opt"></button></div>' +
        '<div class="pm-strng"><select class="pm-in" aria-label=""></select><span class="pm-stdates"><input type="date" class="pm-in" data-d="from"><span>–</span><input type="date" class="pm-in" data-d="to"></span></div><span class="pm-grow"></span>' +
        '<span class="pm-stbusy"></span><button type="button" class="pm-ib" data-a="csv"></button><button type="button" class="pm-ib" data-a="min"></button><button type="button" class="pm-ib" data-a="max"></button><button type="button" class="pm-ib" data-a="rm"></button></div>' +
        '<div class="pm-sttabs" role="tablist"></div><div class="pm-stb"></div></section>');
      bot.parentNode.insertBefore(el, bot);
      wire(el);
    }
    return el;
  }
  function wire(el) {
    var ic = A.ic;
    $('[data-a="set"]', el).innerHTML = ic('gear'); $('[data-a="set"]', el).title = T('st_set');
    $('[data-a="opt"]', el).innerHTML = ic('grid'); $('[data-a="opt"]', el).title = T('st_opt');
    $('[data-a="csv"]', el).innerHTML = ic('down'); $('[data-a="csv"]', el).title = T('st_csv');
    $('[data-a="rm"]', el).innerHTML = ic('x'); $('[data-a="rm"]', el).title = T('st_rm');
    $$('[data-a]', el).forEach(function (b) { b.setAttribute('aria-label', b.title); });
    $('.pm-stgrip', el).title = T('st_resize');
    var tabs = $('.pm-sttabs', el);
    TABS.forEach(function (t) { var b = h('<button type="button" role="tab" class="pm-sttab"></button>'); b.textContent = T(t[1]); b.setAttribute('data-t', t[0]); b.onclick = function () { V.tab = t[0]; if (V.min) V.min = 0; keep(); render(); }; tabs.appendChild(b); });
    var sel = $('.pm-strng select', el); sel.setAttribute('aria-label', T('st_range'));
    $('[data-a="set"]', el).onclick = function () { if (cur && cur.cell) settings(cur.cell); };
    $('[data-a="opt"]', el).onclick = function () { if (cur && cur.cell && cur.cell.cfg.strat && P.btStrats[cur.cell.cfg.strat.id]) P.bt.tester(cur.cell, { mode: 'opt', id: cur.cell.cfg.strat.id }); else A.toast(T('st_noopt')); };
    $('[data-a="csv"]', el).onclick = function () { if (cur && cur.acct) P.bt.csv(cur.cell, cur.acct); };
    $('[data-a="min"]', el).onclick = function () { V.min = V.min ? 0 : 1; V.max = 0; keep(); render(); };
    $('[data-a="max"]', el).onclick = function () { V.max = V.max ? 0 : 1; V.min = 0; keep(); render(); };
    $('[data-a="rm"]', el).onclick = function () { if (cur && cur.cell) remove(cur.cell); };
    sel.onchange = function () { V.rng = sel.value; keep(); paintRange(el); if (V.rng !== 'custom' || V.from) run(A.active()); };
    $$('[data-d]', el).forEach(function (i) { i.onchange = function () { V[i.getAttribute('data-d')] = i.value; keep(); run(A.active()); }; });
    /* drag the top edge to make the dock taller or shorter */
    var grip = $('.pm-stgrip', el);
    grip.addEventListener('pointerdown', function (e) {
      e.preventDefault(); grip.setPointerCapture(e.pointerId); var y0 = e.clientY, h0 = el.getBoundingClientRect().height;
      var mv = function (ev) { var nh = Math.max(120, Math.min(window.innerHeight * 0.8, h0 + (y0 - ev.clientY))); V.hgt = Math.round(nh); V.min = 0; V.max = 0; size(el); };
      var up = function () { grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); keep(); render(); };
      grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
    });
  }
  function paintRange(el) {
    var sel = $('.pm-strng select', el), c = A.active(), have = c ? (c.replay ? c.replay.i + 1 : c.bars.length) : 0;
    if (!sel.options.length || sel.getAttribute('data-n') !== String(have)) {
      sel.innerHTML = ''; RANGES.forEach(function (r) { sel.appendChild(new Option(r[0] === 'chart' ? T('rg_chart', { n: A.loc(have) }) : T('rg_' + r[0]), r[0])); }); sel.setAttribute('data-n', String(have));
    }
    sel.value = V.rng;
    var dt = $('.pm-stdates', el); dt.hidden = V.rng !== 'custom';
    $('[data-d="from"]', el).value = V.from || ''; $('[data-d="to"]', el).value = V.to || '';
  }
  function size(el) {
    var mob = d.documentElement.classList.contains('pm-mob') || window.innerWidth < 760;
    var def = mob ? Math.round(window.innerHeight * 0.46) : Math.round(Math.max(260, window.innerHeight * 0.36));
    var hh = V.min ? 0 : V.max ? Math.round(window.innerHeight * (mob ? 0.8 : 0.72)) : (V.hgt || def);
    el.style.height = V.min ? '' : hh + 'px'; el.classList.toggle('pm-stmin', !!V.min);
    el.style.setProperty('--steq', Math.max(150, hh - (mob ? 250 : 210)) + 'px');      /* the equity chart takes the room the dock has */
    window.dispatchEvent(new Event('resize'));
  }
  function paintBusy() { var el = $('#pm-st'); if (el) $('.pm-stbusy', el).textContent = cur && cur.busy ? T('loading') : ''; }

  function render() {
    var el = mount(); if (!el) return;
    var c = A.active(), on = !!(c && c.cfg.strat);
    if (!on) { if (!el.hidden) { el.hidden = true; window.dispatchEvent(new Event('resize')); } return; }
    if (el.hidden) { el.hidden = false; size(el); }
    paintRange(el); paintBusy();
    $('.pm-stname b', el).textContent = sname(c.cfg.strat.id) + (cur && cur.q && Object.keys(cur.q).length ? ' (' + Object.keys(cur.q).map(function (k) { return cur.q[k]; }).join(', ') + ')' : '');
    $$('.pm-sttab', el).forEach(function (b) { var on2 = b.getAttribute('data-t') === V.tab; b.classList.toggle('on', on2); b.setAttribute('aria-selected', on2 ? 'true' : 'false'); });
    var mn = $('[data-a="min"]', el), mx = $('[data-a="max"]', el);
    if (!mn.firstChild) mn.innerHTML = A.ic('chev'); if (!mx.firstChild) mx.innerHTML = A.ic('full');
    mn.classList.toggle('pm-flip', !!V.min); mn.title = T(V.min ? 'st_restore' : 'st_min'); mx.classList.toggle('on', !!V.max); mx.title = T(V.max ? 'st_restore' : 'st_max');
    mn.setAttribute('aria-label', mn.title); mx.setAttribute('aria-label', mx.title);
    size(el);
    var b = $('.pm-stb', el); if (V.min) { b.innerHTML = ''; return; }
    if (!cur || cur.cell !== c || cur.id !== c.cfg.strat.id || (!cur.acct && !cur.err)) { b.innerHTML = '<p class="pm-empty">' + esc(T('loading')) + '</p>'; return; }
    if (cur.err) { b.innerHTML = '<p class="pm-empty">' + esc(cur.err) + '</p>'; return; }
    var f = { ov: overview, perf: performance, ta: analysis, rr: ratios, lt: list, pp: properties }[V.tab] || overview;
    b.innerHTML = ''; f(b, cur);
  }

  /* ---------------------------------------------------------------- Overview */
  function overview(b, R) {
    var m = R.m, a = m.all, sym = R.cell.cfg.sym, q = quote(sym), pf = a.pf == null ? '—' : a.pf === Infinity ? '∞' : a.pf.toFixed(3);
    var tile = function (k, v, sub, cls) { return '<div class="pm-stk"><small>' + esc(T(k)) + '</small><b class="pm-num ' + (cls || '') + '">' + v + '</b>' + (sub ? '<span class="pm-num ' + (cls || '') + '">' + sub + '</span>' : '') + '</div>'; };
    b.appendChild(h('<div class="pm-stks" dir="ltr">' +
      tile('st_pnl', money(a.net, sym) + ' <small>' + esc(q) + '</small>', pct(a.net / R.acct.start * 100), ud(a.net)) +
      tile('st_mdd', money(m.dd, sym) + ' <small>' + esc(q) + '</small>', m.ddp.toFixed(2) + '%', m.dd > 0 ? 'dn' : '') +
      tile('st_tt', int(a.n), m.open ? T('st_plusOpen', { n: 1 }) : '') +
      tile('st_pt', a.pp == null ? '—' : a.pp.toFixed(2) + '%', int(a.w) + '/' + int(a.n), a.pp >= 50 ? 'up' : a.pp == null ? '' : 'dn') +
      tile('btPF', pf, '', a.pf == null ? '' : a.pf >= 1 ? 'up' : 'dn') + '</div>'));
    var wrap = h('<div class="pm-steq"><canvas></canvas><div class="pm-sttip" hidden></div></div>'); b.appendChild(wrap);
    var leg = h('<div class="pm-stleg"></div>');
    [['eq', 'st_eq', '#089981'], ['dd', 'st_dd', '#f23645'], ['bh', 'st_bh', '#f7931a'], ['ex', 'st_ex', '#2962ff']].forEach(function (x) {
      var l = h('<label class="pm-stchk"><input type="checkbox"><i></i><span></span></label>'); $('input', l).checked = !!V[x[0]]; $('i', l).style.background = x[2]; $('span', l).textContent = T(x[1]);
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
      var c = geo.C[i], dd = geo.DD[i], bh = geo.BH[i], sym = R.cell.cfg.sym;
      tip.innerHTML = '<b>' + esc(A.fmtT(c.t)) + '</b><span>' + esc(T('st_eq')) + ': <i class="pm-num">' + money(c.e, sym) + '</i> <i class="pm-num ' + ud(c.e - R.acct.start) + '">' + pct((c.e / R.acct.start - 1) * 100) + '</i></span>' +
        (V.dd ? '<span>' + esc(T('st_dd')) + ': <i class="pm-num dn">' + money(-dd, sym) + '</i></span>' : '') + (V.bh && bh != null ? '<span>' + esc(T('st_bh')) + ': <i class="pm-num">' + money(bh, sym) + '</i></span>' : '');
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
    var C = R.acct.curve.slice(), st = R.acct.start, bars = R.bars, b0 = bars[0];
    if (C.length < 2) { x.fillStyle = txt; x.font = '12px Vazirmatn, sans-serif'; x.textAlign = 'center'; x.fillText(T('btNoCurve'), w / 2, hg / 2); return null; }
    var bi2 = {}; bars.forEach(function (b) { bi2[b.t] = b.c; });
    var BH = C.map(function (c) { var p = bi2[c.t]; return b0 && b0.o > 0 && p > 0 ? st * p / b0.o : null; });
    var pk = -Infinity, DD = C.map(function (c) { pk = Math.max(pk, c.e); return pk - c.e; });
    var conv = function (v) { return V.abs ? v : (v / st - 1) * 100; }, convD = function (v) { return V.abs ? v : v / st * 100; };
    var lo = Infinity, hi = -Infinity;
    C.forEach(function (c, i) { var v = conv(c.e); lo = Math.min(lo, v); hi = Math.max(hi, v); if (V.bh && BH[i] != null) { lo = Math.min(lo, conv(BH[i])); hi = Math.max(hi, conv(BH[i])); } });
    lo = Math.min(lo, conv(st)); hi = Math.max(hi, conv(st)); var pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.02 || 1; lo -= pad; hi += pad;
    var L = 8, Rr = 64, Tp = 8, B = 20, ddH = V.dd ? Math.round((hg - Tp - B) * 0.24) : 0, top2 = hg - B - ddH, ch = top2 - Tp - (ddH ? 6 : 0);
    var rtl = false, X = function (i) { return L + (w - L - Rr) * i / (C.length - 1); }, Y = function (v) { return Tp + ch * (1 - (v - lo) / (hi - lo)); };
    var mxD = 0; DD.forEach(function (v) { if (v > mxD) mxD = v; }); var YD = function (v) { return top2 + (mxD > 0 ? ddH * v / mxD : 0); };
    /* grid and the value scale on the right */
    x.font = '10.5px "Space Grotesk", Vazirmatn, sans-serif'; x.fillStyle = txt; x.strokeStyle = grid; x.lineWidth = 1; x.textAlign = 'left'; x.textBaseline = 'middle';
    var stp = nice((hi - lo) / 5), sym = R.cell.cfg.sym;
    for (var v = Math.ceil(lo / stp) * stp; v <= hi; v += stp) { var y = Math.round(Y(v)) + 0.5; x.beginPath(); x.moveTo(L, y); x.lineTo(w - Rr, y); x.stroke(); x.fillText(V.abs ? short(v) : v.toFixed(Math.abs(stp) < 1 ? 1 : 0) + '%', w - Rr + 6, y); }
    /* dates under it */
    x.textAlign = 'center'; x.textBaseline = 'top'; var nl = Math.max(2, Math.floor((w - L - Rr) / 110));
    for (var k = 0; k <= nl; k++) { var i = Math.round((C.length - 1) * k / nl), xx = X(i); x.fillText(A.fmtT(C[i].t, 'date'), Math.max(30, Math.min(w - Rr - 30, xx)), hg - B + 4); }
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
      var lv = conv(C[C.length - 1].e), ly = Y(lv); x.fillStyle = C[C.length - 1].e >= st ? '#089981' : '#f23645'; x.fillRect(w - Rr + 1, ly - 8, Rr - 2, 16); x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(V.abs ? short(lv) : lv.toFixed(1) + '%', w - Rr + 5, ly);
    }
    var img = null; try { img = x.getImageData(0, 0, cv.width, cv.height); } catch (e) { }
    return { C: C, DD: DD, BH: BH,
      at: function (px) { if (px < L || px > w - Rr) return -1; return Math.max(0, Math.min(C.length - 1, Math.round((px - L) / (w - L - Rr) * (C.length - 1)))); },
      cross: function (px) { if (!img) return; x.setTransform(1, 0, 0, 1, 0, 0); x.putImageData(img, 0, 0); x.setTransform(dpr, 0, 0, dpr, 0, 0); if (px < 0) return; var i = this.at(px); if (i < 0) return; var xx = X(i);
        x.strokeStyle = light ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.35)'; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(xx, Tp); x.lineTo(xx, hg - B); x.stroke(); x.setLineDash([]);
        x.fillStyle = '#089981'; x.beginPath(); x.arc(xx, Y(conv(C[i].e)), 3, 0, 6.3); x.fill(); } };
    function short(v) { var a = Math.abs(v); return (v < 0 ? '−' : '') + (a >= 1e9 ? (a / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e4 ? (a / 1e3).toFixed(1) + 'K' : a.toFixed(a >= 100 ? 0 : 2)); }
  }
  function nice(v) { if (!(v > 0)) return 1; var e = Math.pow(10, Math.floor(Math.log10(v))), m = v / e; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e; }

  /* ---------------------------------------------------------------- the three-column tables (All · Long · Short) */
  function table(b, R, rows, one) {
    var sym = R.cell.cfg.sym, q = quote(sym), m = R.m;
    var head = '<tr><th></th><th>' + esc(T('st_all')) + '</th>' + (one ? '' : '<th>' + esc(T('long')) + '</th><th>' + esc(T('short')) + '</th>') + '</tr>';
    var cell = function (v) {
      if (v == null) return '<td class="pm-num pm-mute">—</td>';
      if (typeof v === 'string') return '<td class="pm-num">' + v + '</td>';
      var main = v.k === 'm' ? money(v.v, sym) + ' <small>' + esc(q) + '</small>' : v.k === 'p' ? v.v.toFixed(2) + '%' : v.k === 'n' ? int(v.v) : v.k === 'r' ? (v.v === Infinity ? '∞' : v.v.toFixed(3)) : v.k === 'b' ? (Math.round(v.v * 10) / 10).toString() : v.k === 'q' ? (+v.v.toPrecision(6)).toString() : String(v.v);
      return '<td class="pm-num ' + (v.c ? ud(v.v) : v.cls || '') + '">' + main + (v.s != null ? '<small class="pm-stsub">' + (v.sk === 'p' ? v.s.toFixed(2) + '%' : esc(String(v.s))) + '</small>' : '') + '</td>';
    };
    var body = rows.map(function (r) {
      return '<tr><th title="' + esc(r.tip ? T(r.tip) : '') + '">' + esc(T(r.k)) + '</th>' + cell(r.f(m.all, 'all')) + (one ? '' : cell(r.f(m.long, 'long')) + cell(r.f(m.short, 'short'))) + '</tr>';
    }).join('');
    b.appendChild(h('<div class="pm-tw pm-sttw"><table class="pm-tbl pm-sttbl" dir="ltr">' + head + body + '</table></div>'));
  }
  function M(v, s, k) { return v == null ? null : { k: k || 'm', v: v, s: s, sk: 'p', c: 1 }; }
  function performance(b, R) {
    var st = R.acct.start, m = R.m, onlyAll = function (f) { return function (x, w) { return w === 'all' ? f() : null; }; };
    table(b, R, [
      { k: 'st_openpl', f: onlyAll(function () { return M(m.opl, m.oplp); }) },
      { k: 'st_net', f: function (x) { return M(x.net, x.net / st * 100); } },
      { k: 'st_gp', f: function (x) { return { k: 'm', v: x.gp, s: x.gp / st * 100, sk: 'p', cls: x.gp > 0 ? 'up' : '' }; } },
      { k: 'st_gl', f: function (x) { return { k: 'm', v: -x.gl, s: -x.gl / st * 100, sk: 'p', cls: x.gl > 0 ? 'dn' : '' }; } },
      { k: 'st_comm', f: function (x) { return { k: 'm', v: x.fee }; } },
      { k: 'st_bhr', f: onlyAll(function () { return M(m.bh, m.bhp); }) },
      { k: 'st_mru', f: onlyAll(function () { return { k: 'm', v: m.ru, s: m.rup, sk: 'p', cls: m.ru > 0 ? 'up' : '' }; }) },
      { k: 'st_mdd', f: onlyAll(function () { return { k: 'm', v: m.dd, s: m.ddp, sk: 'p', cls: m.dd > 0 ? 'dn' : '' }; }) },
      { k: 'st_maxq', f: function (x) { return x.n ? { k: 'q', v: x.maxq } : null; } }
    ]);
    foot(b, R);
  }
  function analysis(b, R) {
    table(b, R, [
      { k: 'st_tt', f: function (x) { return { k: 'n', v: x.n }; } },
      { k: 'st_open', f: function (x, w) { return w === 'all' ? { k: 'n', v: R.m.open } : { k: 'n', v: R.acct.pos && (R.acct.pos.side > 0) === (w === 'long') ? 1 : 0 }; } },
      { k: 'st_wt', f: function (x) { return { k: 'n', v: x.w }; } },
      { k: 'st_lst', f: function (x) { return { k: 'n', v: x.l }; } },
      { k: 'st_even', f: function (x) { return { k: 'n', v: x.e }; } },
      { k: 'st_pp', f: function (x) { return x.pp == null ? null : { k: 'p', v: x.pp }; } },
      { k: 'st_avg', f: function (x) { return x.avg == null ? null : M(x.avg, x.avgp); } },
      { k: 'st_avgw', f: function (x) { return x.avgw == null ? null : { k: 'm', v: x.avgw, s: x.avgwp, sk: 'p', cls: 'up' }; } },
      { k: 'st_avgl', f: function (x) { return x.avgl == null ? null : { k: 'm', v: x.avgl, s: x.avglp, sk: 'p', cls: 'dn' }; } },
      { k: 'st_ratio', f: function (x) { return x.ratio == null ? null : { k: 'r', v: x.ratio }; } },
      { k: 'st_lw', f: function (x) { return x.lw == null ? null : { k: 'm', v: x.lw, cls: 'up' }; } },
      { k: 'st_lwp', f: function (x) { return x.lwp == null ? null : { k: 'p', v: x.lwp, cls: 'up' }; } },
      { k: 'st_ll', f: function (x) { return x.ll == null ? null : { k: 'm', v: x.ll, cls: 'dn' }; } },
      { k: 'st_llp', f: function (x) { return x.llp == null ? null : { k: 'p', v: x.llp, cls: 'dn' }; } },
      { k: 'st_ab', f: function (x) { return x.ab == null ? null : { k: 'b', v: x.ab }; } },
      { k: 'st_abw', f: function (x) { return x.abw == null ? null : { k: 'b', v: x.abw }; } },
      { k: 'st_abl', f: function (x) { return x.abl == null ? null : { k: 'b', v: x.abl }; } }
    ]);
    foot(b, R);
  }
  function ratios(b, R) {
    var s = R.m.st, one = function (f) { return function (x, w) { return w === 'all' ? f(x) : null; }; };
    table(b, R, [
      { k: 'btSharpe', tip: 'st_tipSharpe', f: one(function () { return { k: 'r', v: s.sharpe, cls: ud(s.sharpe) }; }) },
      { k: 'btSortino', tip: 'st_tipSortino', f: one(function () { return { k: 'r', v: s.sortino, cls: ud(s.sortino) }; }) },
      { k: 'btPF', f: function (x) { return x.pf == null ? null : { k: 'r', v: x.pf, cls: x.pf >= 1 ? 'up' : 'dn' }; } },
      { k: 'st_mcall', f: one(function () { return { k: 'n', v: R.m.liq }; }) },
      { k: 'btRecov', f: one(function () { return s.recov == null ? null : { k: 'r', v: s.recov, cls: ud(s.recov) }; }) },
      { k: 'btCagr', f: one(function () { return s.cagr == null ? null : { k: 'p', v: s.cagr, cls: ud(s.cagr) }; }) },
      { k: 'btCalmar', f: one(function () { return s.calmar == null ? null : { k: 'r', v: s.calmar, cls: ud(s.calmar) }; }) },
      { k: 'btExpo', f: one(function () { return { k: 'p', v: s.expo }; }) },
      { k: 'btStreak', f: one(function () { return int(s.ws) + ' / ' + int(s.ls); }) }
    ], true);
    if (s.mc) b.appendChild(h('<p class="pm-note pm-btx"><b>' + esc(T('btMC')) + '</b> ' + esc(T('btMCv', { a: s.mc.ddMed.toFixed(1), b: s.mc.dd95.toFixed(1), c: s.mc.ddMax.toFixed(1), d: s.ddPct.toFixed(1) })) + '</p>'));
    if (s.split) b.appendChild(h('<p class="pm-note pm-btx"><b>' + esc(T('btSplit')) + '</b> ' + esc(T('btSplitv', { a: pct(s.split.a), aw: s.split.aw.toFixed(0), an: s.split.an, b: pct(s.split.b), bw: s.split.bw.toFixed(0), bn: s.split.bn })) + '</p>'));
    foot(b, R);
  }
  function foot(b, R) { var p = h('<p class="pm-note"></p>'); p.textContent = T('st_foot'); b.appendChild(p); }

  /* ---------------------------------------------------------------- List of trades: each trade an exit row over its entry row */
  function list(b, R) {
    var sym = R.cell.cfg.sym, cl = R.cell, q = quote(sym), m = R.m, rows = m.tr.slice(), st = R.acct.start;
    if (R.acct.pos) rows.push({ n: rows.length + 1, open: 1, t: { side: R.acct.pos.side, entry: R.acct.pos.entry, qty: R.acct.pos.qty, t0: R.acct.pos.t, t1: null, exit: R.acct.px, pnl: m.opl, pct: R.acct.pos.margin > 0 ? m.opl / R.acct.pos.margin * 100 : 0 }, ru: null, dd: null, cum: null });
    if (!rows.length) { b.appendChild(h('<p class="pm-empty">' + esc(T('btNoTrades')) + '</p>')); return; }
    if (V.desc) rows.reverse();
    var bar = h('<div class="pm-strow"><button type="button" class="pm-btn pm-stsort"></button><span class="pm-grow"></span><span class="pm-mute"></span></div>');
    $('.pm-stsort', bar).textContent = (V.desc ? '↓ ' : '↑ ') + T(V.desc ? 'st_newest' : 'st_oldest');
    $('.pm-stsort', bar).onclick = function () { V.desc = V.desc ? 0 : 1; keep(); shown = 50; render(); };
    $('.pm-mute', bar).textContent = T('st_nTrades', { n: A.loc(m.tr.length) }); b.appendChild(bar);
    var sz = function (t) { return '<span class="pm-num">' + (+t.qty.toPrecision(6)) + '</span><small class="pm-stsub">' + money(t.qty * t.entry, sym) + ' ' + esc(q) + '</small>'; };
    var two = function (v, p, cls) { return v == null ? '<span class="pm-mute">—</span>' : '<span class="pm-num ' + cls + '">' + money(v, sym) + ' <small>' + esc(q) + '</small></span><small class="pm-stsub ' + cls + '">' + pct(p) + '</small>'; };
    var html = rows.slice(0, shown).map(function (r) {
      var t = r.t, L = t.side > 0, ex = r.open ? T('st_sOpen') : exitName(t);
      return '<tbody class="pm-sttr" data-t0="' + t.t0 + '" data-t1="' + (t.t1 || '') + '">' +
        '<tr><td rowspan="2" class="pm-num">' + r.n + '</td><td class="' + (L ? 'pm-stl' : 'pm-sts') + '">' + esc(T(L ? 'st_exitL' : 'st_exitS')) + '</td><td>' + (t.t1 ? esc(A.fmtT(t.t1)) : '—') + '</td><td>' + esc(ex) + '</td><td class="pm-num">' + (t.exit > 0 ? cl.fmt(t.exit) : '—') + '</td>' +
        '<td rowspan="2">' + sz(t) + '</td><td rowspan="2">' + two(t.pnl, t.pct, ud(t.pnl)) + '</td><td rowspan="2">' + (r.ru == null ? two(null) : two(r.ru, r.rup, 'up')) + '</td><td rowspan="2">' + (r.dd == null ? two(null) : two(-r.dd, -r.ddp, 'dn')) + '</td><td rowspan="2">' + (r.cum == null ? two(null) : two(r.cum, r.cump, ud(r.cum))) + '</td></tr>' +
        '<tr><td class="' + (L ? 'pm-stl' : 'pm-sts') + '">' + esc(T(L ? 'st_entryL' : 'st_entryS')) + '</td><td>' + esc(A.fmtT(t.t0)) + '</td><td>' + esc(T(L ? 'long' : 'short')) + '</td><td class="pm-num">' + cl.fmt(t.entry) + '</td></tr></tbody>';
    }).join('');
    var tw = h('<div class="pm-tw pm-sttw"><table class="pm-tbl pm-sttbl pm-stlist" dir="ltr"><thead><tr><th>' + esc(T('st_no')) + '</th><th>' + esc(T('st_type')) + '</th><th>' + esc(T('st_dt')) + '</th><th>' + esc(T('st_sig')) + '</th><th>' + esc(T('st_px')) + '</th><th>' + esc(T('st_size')) +
      '</th><th>' + esc(T('st_npl')) + '</th><th>' + esc(T('st_ru')) + '</th><th>' + esc(T('st_ddt')) + '</th><th>' + esc(T('st_cum')) + '</th></tr></thead>' + html + '</table></div>');
    b.appendChild(tw);
    $$('.pm-sttr', tw).forEach(function (tb) { tb.onclick = function () { var t = +tb.getAttribute('data-t0'); A.goDate(cl, t); $$('.pm-sttr.on', tw).forEach(function (x) { x.classList.remove('on'); }); tb.classList.add('on'); }; });
    if (rows.length > shown) { var mb = h('<div class="pm-row"><button type="button" class="pm-btn"></button></div>'); $('button', mb).textContent = T('st_more', { n: A.loc(rows.length - shown) }); $('button', mb).onclick = function () { shown += 200; render(); }; b.appendChild(mb); }
  }

  /* ---------------------------------------------------------------- Properties */
  function properties(b, R) {
    var cl = R.cell, c = R.cfg, sym = cl.cfg.sym, q = quote(sym), bars = R.bars, S = strat(R.id);
    var grp = function (title, rows) { return '<details class="pm-stpg" open><summary>' + esc(T(title)) + '</summary><table class="pm-tbl pm-stkv">' + rows.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + r[1] + '</td></tr>'; }).join('') + '</table></details>'; };
    var dts = bars.length ? esc(A.fmtT(bars[0].t, 'date')) + ' — ' + esc(A.fmtT(bars[bars.length - 1].t, 'date')) : '—';
    var I = P.inst ? P.inst(sym) : null, vm = c.vm;
    var html = grp('st_dr', [[T('st_trange'), dts], [T('st_bars'), A.loc(bars.length)]]) +
      grp('st_symi', [[T('st_symbol'), esc(P.pair(sym))], [T('st_tf'), esc(A.tfLabel(cl.cfg.tf))], [T('st_ctype'), esc(T('ty_' + cl.cfg.type))], [T('st_qcur'), esc(q)], [T('st_tick'), '<span class="pm-num">' + esc(tick(cl, bars)) + '</span>']]) +
      grp('st_si', Object.keys(R.q).length ? Object.keys(R.q).map(function (k) { return [T('p_' + k), '<span class="pm-num">' + R.q[k] + '</span>']; }) : [[T('btNoParams'), '']]) +
      grp('st_sp', vm ? vmRows(vm, sym, q) : [[T('st_cap'), '<span class="pm-num">' + money(c.bal, sym) + '</span> ' + esc(q)], [T('st_os'), esc(T('st_osv', { v: c.size }))], [T('bt_lev'), '<span class="pm-num">' + c.lev + '×</span>'],
        [T('st_pyr'), esc(T('st_pyrv'))], [T('bt_fee'), '<span class="pm-num">' + c.fee + '%</span>'], [T('bt_slip'), '<span class="pm-num">' + c.slip + '%</span>'],
        [T('bt_sl'), c.sl ? '<span class="pm-num">' + c.sl + '%</span>' : '—'], [T('bt_tp'), c.tp ? '<span class="pm-num">' + c.tp + '%</span>' : '—'], [T('bt_trail'), c.trail ? '<span class="pm-num">' + c.trail + '%</span>' : '—'],
        [T('bt_dir'), esc(T('dir_' + c.dir))], [T('st_fill'), esc(T('st_fillv'))], [T('st_recalc'), esc(T('st_recalcv'))]]);
    var w = h('<div class="pm-stprops">' + html + '<div class="pm-row"><button type="button" class="pm-btn pri"></button></div></div>');
    $('button', w).textContent = T('st_set'); $('button', w).onclick = function () { settings(cl); };
    b.appendChild(w);
    if (S && S.desc) { var p = h('<p class="pm-note"></p>'); p.textContent = S.desc; b.appendChild(p); }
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

  function tick(cl, bars) { var t = bars.length ? cl.fmt(bars[bars.length - 1].c) : '0', m = /[.,](\d+)$/.exec(t); return m ? '0.' + new Array(m[1].length).join('0') + '1' : '1'; }
  /* ================================================================ the strategy's settings: Inputs and Properties, as on TradingView */
  function settings(cell) {
    var s = cell.cfg.strat; if (!s) return; var S = strat(s.id); if (!S) return; if (S.vm) { settingsVm(cell, s); return; }
    var q = params(cell), c = props(cell), tab = 'in';
    var f = h('<form class="pm-iset pm-stset"><div class="pm-dtabs" role="tablist"><button type="button" class="pm-dtab" data-tb="in"></button><button type="button" class="pm-dtab" data-tb="pr"></button></div><div data-p="in"></div><div data-p="pr" hidden></div>' +
      '<div class="pm-row"><button class="pm-btn pri" type="submit"></button><button class="pm-btn" type="button" data-r></button><button class="pm-btn" type="button" data-x></button></div></form>');
    $('[data-tb="in"]', f).textContent = T('st_inputs'); $('[data-tb="pr"]', f).textContent = T('st_props');
    $$('[data-tb]', f).forEach(function (b) { b.onclick = function () { tab = b.getAttribute('data-tb'); $$('[data-tb]', f).forEach(function (x) { x.classList.toggle('on', x === b); }); $('[data-p="in"]', f).hidden = tab !== 'in'; $('[data-p="pr"]', f).hidden = tab !== 'pr'; }; });
    $('[data-tb="in"]', f).classList.add('on');
    var pin = $('[data-p="in"]', f), ppr = $('[data-p="pr"]', f);
    var fld = function (box, label, name, val, step) { var r = h('<label class="pm-field"><span></span><input class="pm-in" type="number" inputmode="decimal"></label>'); $('span', r).textContent = label; var i = $('input', r); i.name = name; i.step = step || 'any'; if (val !== '' && val != null) i.value = val; box.appendChild(r); return i; };
    var ks = Object.keys(S.p || {});
    ks.forEach(function (k) { fld(pin, (S.labels && S.labels[k]) || T('p_' + k), 'q_' + k, q[k]); });
    if (!ks.length) pin.appendChild(h('<p class="pm-note">' + esc(T('btNoParams')) + '</p>'));
    fld(ppr, T('st_cap') + ' (' + quote(cell.cfg.sym) + ')', 'bal', c.bal);
    fld(ppr, T('bt_size'), 'size', c.size); fld(ppr, T('bt_lev'), 'lev', c.lev, '1'); fld(ppr, T('bt_fee'), 'fee', c.fee); fld(ppr, T('bt_slip'), 'slip', c.slip);
    fld(ppr, T('bt_sl'), 'sl', c.sl || ''); fld(ppr, T('bt_tp'), 'tp', c.tp || ''); fld(ppr, T('bt_trail'), 'trail', c.trail || '');
    var dr = h('<label class="pm-field"><span></span><select class="pm-in" name="dir"></select></label>'); $('span', dr).textContent = T('bt_dir');
    ['both', 'long', 'short'].forEach(function (k) { $('select', dr).appendChild(new Option(T('dir_' + k), k)); }); $('select', dr).value = c.dir; ppr.appendChild(dr);
    var nt = h('<p class="pm-note"></p>'); nt.textContent = T('st_fillv'); ppr.appendChild(nt);
    $('[type="submit"]', f).textContent = T('apply'); $('[data-r]', f).textContent = T('reset'); $('[data-x]', f).textContent = T('cancel');
    $('[data-x]', f).onclick = A.closeModal;
    $('[data-r]', f).onclick = function () { s.q = {}; s.pr = {}; A.save(); A.closeModal(); run(cell); };
    f.onsubmit = function (e) {
      e.preventDefault(); var nq = {}, bad = false;
      ks.forEach(function (k) { var v = +$('[name="q_' + k + '"]', f).value; if (!isFinite(v)) bad = true; nq[k] = v; });
      if (bad || (P.btStrats[s.id] && !validQ(nq))) { A.toast(T('badParams')); return; }
      var o = {}; ['bal', 'size', 'lev', 'fee', 'slip', 'sl', 'tp', 'trail'].forEach(function (k) { var v = $('[name="' + k + '"]', f).value; o[k] = v === '' ? 0 : +v; }); o.dir = $('[name="dir"]', f).value;
      var sn = P.bt.sane(o); s.q = nq; s.pr = sn; A.save(); A.closeModal(); run(cell);
    };
    A.modal(sname(s.id) + ' — ' + T('st_set'), f, { nofocus: true });
  }
  function validQ(q) { return !(q.fast && q.slow && q.fast >= q.slow) && !(q.lo != null && q.hi != null && q.lo >= q.hi) && !(q.exit && q.len && q.exit > q.len) && Object.keys(q).every(function (k) { return q[k] > 0; }); }

  /* ================================================================ adding and removing */
  function add(cell, id) {
    if (!strat(id)) return;
    cell.cfg.strat = { id: id, q: {}, pr: {} }; A.save(); V.min = 0; keep(); shown = 50;
    if (cell !== A.active()) A.setActive(cell.i);
    cur = null; render(); run(cell);
  }
  function remove(cell) {
    var s = cell.cfg.strat, S = s && strat(s.id); delete cell.cfg.strat; A.save(); marks(cell, null); cur = null; render();
    if (S && S.vm && cell.cfg.inds.some(function (x) { return x.id === s.id; })) { cell.cfg.inds = cell.cfg.inds.filter(function (x) { return x.id !== s.id; }); cell.indsChanged(); }   /* a Pine strategy is one thing on the chart, as on TradingView */
  }
  function toggle(cell) {
    if (!cell) return;
    if (!cell.cfg.strat) { A.indDialog('strat'); return; }
    V.min = V.min ? 0 : 1; keep(); render();
  }

  /* ================================================================ wiring */
  A.on('inds', function (cell) {                         /* a Pine strategy taken off the chart leaves the tester; new inputs count here too */
    var s = cell.cfg.strat, S = s && strat(s.id); if (!s || !S || !S.vm) return; var x = cell.cfg.inds.filter(function (z) { return z.id === s.id; })[0];
    if (!x) remove(cell); else { var k = JSON.stringify(x.pn && x.pn.ov || 0); if (cell._stOv !== undefined && cell._stOv !== k && cell === A.active()) later(cell, 120); cell._stOv = k; }
  });
  A.on('data', function (cell) { if (cell.cfg.strat && cell === A.active()) later(cell, 80); });
  A.on('tick', function (cell, b, closed) { if (closed && cell.cfg.strat && cell === A.active()) later(cell, 400); });
  A.on('replay', function (cell) { if (cell.cfg.strat && cell === A.active()) later(cell, 120); });
  A.on('active', function (cell) { shown = 50; cur = null; render(); if (cell && cell.cfg.strat) later(cell, 30); });
  A.on('lang', function () { var el = $('#pm-st'); if (el) el.remove(); cur = null; render(); var c = A.active(); if (c && c.cfg.strat) later(c, 60); });
  A.on('grid', function () { render(); var c = A.active(); if (c && c.cfg.strat) later(c, 60); });
  A.on('ready', function () { render(); var c = A.active(); if (c && c.cfg.strat) later(c, 300); });
  window.addEventListener('resize', A.debounce ? A.debounce(function () { var el = $('#pm-st'); if (el && !el.hidden && cur && cur.acct && V.tab === 'ov') { /* the canvas follows its box through ResizeObserver */ } }, 200) : function () { });

  P.stester = { add: add, remove: remove, toggle: toggle, run: run, open: function (cell) { if (cell && cell.cfg.strat) { V.min = 0; keep(); render(); } } };
  if (A.cells && A.cells().length) setTimeout(function () { render(); var c = A.active(); if (c && c.cfg.strat) later(c, 200); }, 0);
})();
