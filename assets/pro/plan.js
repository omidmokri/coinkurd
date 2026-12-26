/* Author: Omid Dabbaghchi Mokri. entekhab.net — /market/ trade planner and the open-risk board.
   The planner belongs to the chart's own long/short position tool: select one and a card appears beside it with
   the whole plan — size from the money at risk, notional, margin, fees, break-even, up to three targets with the
   share closed at each, the average exit and the result in R and in money. Drag the entry, the stop or the target on
   the chart and every figure follows at once (the card re-reads the drawing each frame while it is open).
   Targets 2 and 3 are kept as multiples of the risk (R), so they move with the entry and the stop.
   A plan can be saved; saved plans marked "open" add up on the board: total risk, long and short exposure, margin
   in use, and how much of a daily loss limit that risk would take. Crossing the limit only WARNS — nothing here can
   place, change or close an order, and no exchange is ever contacted. Everything is kept in this browser.
   The arithmetic is P.plan (pure, tested by tests/test_pro_plan.js) on top of P.calc.position. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {};

  /* a full plan from the three prices of a position drawing and the account settings.
     targets: [{ p: price, q: share % }], shares are scaled to 100 if they do not add up (and said so: `scaled`). */
  P.plan = function (o) {
    var C = P.calc, base = C.position({ balance: o.balance, riskPct: o.riskPct, entry: o.entry, stop: o.stop, leverage: o.leverage, feePct: o.feePct, slip: o.slip, side: o.side, contract: o.contract, marginMode: o.marginMode, mmrPct: o.mmrPct });
    if (base.err) return base;
    var e = +o.entry, s = +o.stop, fee = (+o.feePct || 0) / 100, long = base.long, R = Math.abs(e - s);
    var tg = (o.targets || []).filter(function (t) { return t && isFinite(+t.p) && +t.p > 0 && +t.q > 0 && (long ? +t.p > e : +t.p < e); }).map(function (t) { return { p: +t.p, q: +t.q }; });
    /* partial exits: the shares are percent of the position. Above 100% is an error; below 100% the rest has no target
       and is reported as still open (it is NOT scaled up — that would change the plan the visitor made) */
    var tot = tg.reduce(function (a, t) { return a + t.q; }, 0);
    if (tot > 100.000001) return { err: 'pctOver' };
    var out = { long: long, qty: base.qty, notional: base.notional, margin: base.margin, marginOk: base.marginOk, risk: base.risk, fees: base.fees, breakeven: base.breakeven,
      liq: base.liq, liqWhy: base.liqWhy, liqModel: base.liqModel, liqBeforeStop: base.liqBeforeStop, contract: base.contract, marginMode: base.marginMode, R: R, scaled: false, unalloc: tg.length ? 100 - tot : 100, targets: [] };
    var profit = 0, gross = 0, wsum = 0, feeT = 0;
    tg.forEach(function (t) {
      var share = t.q / 100, q = base.qty * share, g = q * Math.abs(t.p - e), fe = q * fee * (e + t.p);
      profit += g - fe; gross += g; feeT += fe; wsum += share * t.p; out.targets.push({ p: t.p, share: t.q, r: Math.abs(t.p - e) / R, profit: g - fe, gross: g });
    });
    if (out.unalloc < 1e-9) out.unalloc = 0;
    if (tg.length) { out.avgExit = wsum / (tot / 100); out.profit = profit; out.gross = gross; out.exitFees = feeT;   /* entry + exit fees of the shares that have a target */ out.rr = profit / base.risk; }
    /* funding: a rate per interval (8 h unless set) on the notional for the hours the position is expected to stay open.
       A positive rate is paid by longs and received by shorts; a negative rate the other way round.
       out.funding > 0 = paid by this position. Entered by the visitor, not fetched. */
    var fr = +o.fundingPct, hrs = +o.hours, iv = +o.fundHrs > 0 ? +o.fundHrs : 8;
    if (base.contract !== 'spot' && isFinite(fr) && isFinite(hrs) && hrs > 0 && fr !== 0) out.funding = base.notional * fr / 100 * Math.floor(hrs / iv) * (long ? 1 : -1);
    if (out.profit != null) out.net = out.profit - (out.funding || 0);
    out.netStop = -(base.risk + (out.funding || 0));
    return out;
  };
  /* the status of a saved plan: 'planned' (only designed), 'active' (the visitor says it is open, or on paper), 'closed'.
     Plans saved before statuses existed were all ticked "open" by default, so they come back as planned. */
  P.planStatus = function (p) { return p && (p.status === 'active' || p.status === 'closed' || p.status === 'planned') ? p.status : 'planned'; };
  /* what a set of saved plans adds up to. Planned and active risk are kept apart; closed plans add only their realised
     result, and only to the day they were closed on (dayStart..dayStart+24h, the visitor's own clock).
     The daily limit is a share of the equity at the start of that day:
       left = limit − today's realised loss − active risk at the stops        over = left < 0 */
  P.planBoard = function (plans, balance, dayLimitPct, opt) {
    opt = opt || {}; var ds = isFinite(opt.dayStart) ? +opt.dayStart : -Infinity, de = ds + 864e5;
    var b = { n: 0, risk: 0, long: 0, short: 0, margin: 0, bySym: {}, planned: { n: 0, risk: 0, margin: 0 }, closed: { n: 0, pnlToday: 0, nToday: 0 } };
    (plans || []).forEach(function (p) {
      if (!p) return; var st = P.planStatus(p);
      if (st === 'closed') { b.closed.n++; var pl = +p.pnl; if (isFinite(pl) && +p.closedAt >= ds && +p.closedAt < de) { b.closed.pnlToday += pl; b.closed.nToday++; } return; }
      if (!(p.risk > 0)) return;
      if (st === 'planned') { b.planned.n++; b.planned.risk += p.risk; b.planned.margin += p.margin || 0; return; }
      b.n++; b.risk += p.risk; b.margin += p.margin || 0;
      if (p.long) b.long += p.notional || 0; else b.short += p.notional || 0;
      b.bySym[p.sym] = (b.bySym[p.sym] || 0) + p.risk;
    });
    b.net = b.long - b.short; b.gross = b.long + b.short; b.lossToday = Math.max(0, -b.closed.pnlToday);
    if (balance > 0) { b.riskPct = b.risk / balance * 100; b.plannedPct = b.planned.risk / balance * 100; b.freeMargin = balance - b.margin; b.grossX = b.gross / balance; }
    if (balance > 0 && dayLimitPct > 0) { b.limit = balance * dayLimitPct / 100; b.left = b.limit - b.lossToday - b.risk; b.limitUsed = (b.lossToday + b.risk) / b.limit * 100; b.over = b.left < -1e-9; }
    var top = Object.keys(b.bySym).sort(function (x, y) { return b.bySym[y] - b.bySym[x]; })[0];
    if (top && b.risk > 0) { b.topSym = top; b.topShare = b.bySym[top] / b.risk * 100; }
    return b;
  };
  /* ---- portfolio: how the open plans move together, and what a market shock would do to them
     closes: { SYM: [{ t, c }] } daily closes. Returns are log returns on the days every coin has (the last `days`).
     beta: each coin's move for a 1% move of the reference (BTC when it is there, else the equal-weight basket). */
  P.pfCorr = function (closes, days) {
    var syms = Object.keys(closes || {}).filter(function (s) { return (closes[s] || []).length > 2; }); if (!syms.length) return null;
    var by = {}; syms.forEach(function (s) { by[s] = {}; closes[s].forEach(function (b) { if (b && b.c > 0) by[s][b.t] = b.c; }); });
    var ts = Object.keys(by[syms[0]]).map(Number).filter(function (t) { return syms.every(function (s) { return by[s][t] > 0; }); }).sort(function (a, b) { return a - b; });
    if (days) ts = ts.slice(-(days + 1)); if (ts.length < 3) return null;
    var R = {}; syms.forEach(function (s) { R[s] = []; for (var i = 1; i < ts.length; i++) R[s].push(Math.log(by[s][ts[i]] / by[s][ts[i - 1]])); });
    var n = ts.length - 1;
    function mean(a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }
    function cov(a, b) { var ma = mean(a), mb = mean(b), s = 0; for (var i = 0; i < a.length; i++) s += (a[i] - ma) * (b[i] - mb); return s / (a.length - 1); }
    var ref = by.BTC ? R.BTC : (function () { var o = []; for (var i = 0; i < n; i++) o.push(mean(syms.map(function (s) { return R[s][i]; }))); return o; })();
    var vr = cov(ref, ref), out = { syms: syms, n: n, from: ts[0], to: ts[ts.length - 1], ref: by.BTC ? 'BTC' : 'basket', m: [], beta: {}, vol: {}, worst: Infinity };
    syms.forEach(function (a) {
      var va = cov(R[a], R[a]); out.vol[a] = Math.sqrt(va); out.beta[a] = vr > 0 ? cov(R[a], ref) / vr : 1;
      out.m.push(syms.map(function (b) { if (a === b) return 1; var d = Math.sqrt(va * cov(R[b], R[b])); return d > 0 ? cov(R[a], R[b]) / d : 0; }));
    });
    ref.forEach(function (x) { if (x < out.worst) out.worst = x; }); out.worst = Math.exp(out.worst) - 1;
    var s = 0, k = 0; for (var i = 0; i < syms.length; i++) for (var j = i + 1; j < syms.length; j++) { s += out.m[i][j]; k++; }
    out.avg = k ? s / k : null;
    return out;
  };
  /* one shock: the reference moves `move` (−0.1 = −10%); each coin moves beta × that (`together`: every coin moves
     `move` itself, as when everything falls at once). With stops a loss stops at the plan's risk (its stop, fees in);
     without stops (a gap through the stop, or no stop at the exchange) the whole move counts. Targets are ignored. */
  P.pfStress = function (plans, beta, move, together) {
    var out = { rows: [], stops: 0, open: 0, hit: 0 };
    (plans || []).forEach(function (p) {
      if (!p || !(p.qty > 0) || !(p.entry > 0)) return;
      var b = together ? 1 : beta && isFinite(beta[p.sym]) ? beta[p.sym] : 1, mv = b * move, sd = p.long ? 1 : -1;
      var px = p.entry * (1 + mv), raw = sd * p.qty * (px - p.entry), hit = p.stop > 0 && (p.long ? px <= p.stop : px >= p.stop);
      var withStop = hit ? -Math.abs(p.risk > 0 ? p.risk : p.qty * Math.abs(p.entry - p.stop)) : raw;
      out.rows.push({ sym: p.sym, long: !!p.long, move: mv, pnl: withStop, raw: raw, hit: hit }); out.stops += withStop; out.open += raw; if (hit) out.hit++;
    });
    return out;
  };
  /* the same plan saved twice is one plan */
  P.planKey = function (p) { return [p.sym, p.long ? 1 : 0, +(+p.entry).toPrecision(10), +(+p.stop).toPrecision(10), +(+p.qty).toPrecision(8), p.ex || ''].join('|'); };
  /* plans read back from storage or an imported file: only well-formed ones, numbers checked */
  P.planClean = function (L, symRe) {
    if (!Array.isArray(L)) return [];
    return L.filter(function (p) { return p && typeof p === 'object' && (!symRe || symRe.test(p.sym || '')) && isFinite(p.entry) && isFinite(p.stop) && isFinite(p.risk) && p.risk >= 0; }).slice(0, 200).map(function (p) {
      var q = { id: String(p.id || '').slice(0, 40) || String(Math.random()).slice(2, 12), at: +p.at || 0, sym: String(p.sym), tf: String(p.tf || '').slice(0, 8), long: !!p.long, entry: +p.entry, stop: +p.stop,
        targets: Array.isArray(p.targets) ? p.targets.slice(0, 8).filter(function (t) { return t && isFinite(t.p) && isFinite(t.share); }).map(function (t) { return { p: +t.p, share: +t.share }; }) : [],
        qty: +p.qty || 0, notional: +p.notional || 0, margin: +p.margin || 0, risk: +p.risk, rr: +p.rr || 0, status: P.planStatus(p),
        ex: /^[A-Za-z0-9 .-]{0,16}$/.test(p.ex || '') ? (p.ex || '') : '' };
      /* an ODM plan also keeps its entry ladder (entry = the average of a full fill, risk = the loss if every entry fills) */
      if (p.kind === 'odm') { q.kind = 'odm'; q.entries = Array.isArray(p.entries) ? p.entries.slice(0, 10).filter(function (e) { return e && isFinite(e.p) && isFinite(e.q); }).map(function (e) { return { p: +e.p, q: +e.q }; }) : []; }
      if (p.mute === true) q.mute = true;                    /* switched off in «فضای من»'s alert center */
      if (q.status === 'closed') { q.closedAt = +p.closedAt || 0; if (isFinite(p.pnl)) q.pnl = +p.pnl; }
      return q;
    });
  };

  var A = P.app; if (!A) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$, S = P.store;
  function num(v) { v = parseFloat(String(v).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/[,٬\s]/g, '')); return isFinite(v) ? v : NaN; }
  function f(v, dg) { return isFinite(v) ? v.toLocaleString('en-US', { maximumFractionDigits: dg == null ? 2 : dg }) : '—'; }
  function sg(v, dg) { return !isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v), dg); }   /* signed: never "+-" */
  function px(v) { return isFinite(v) ? v.toLocaleString('en-US', { maximumFractionDigits: v >= 100 ? 2 : v >= 1 ? 4 : 8 }) : '—'; }
  var ACC = S.get('ek_pro_acct', null); if (!ACC || typeof ACC !== 'object' || Array.isArray(ACC)) ACC = {};
  ['balance', 'riskPct', 'leverage', 'feePct', 'slip', 'mmrPct', 'dayLimit', 'fundingPct', 'hours', 'fundHrs'].forEach(function (k) { if (!isFinite(ACC[k])) delete ACC[k]; });
  if (['linear', 'inverse', 'spot'].indexOf(ACC.contract) < 0) delete ACC.contract; if (['isolated', 'cross'].indexOf(ACC.marginMode) < 0) delete ACC.marginMode;
  function acc(k, d) { return isFinite(ACC[k]) ? +ACC[k] : d; }
  function saveAcc() { S.set('ek_pro_acct', ACC); }
  /* the account settings are one set for the plan card and the risk centre (risk.js) — Omid Dabbaghchi Mokri */
  P.acct = { get: function (k) { return ACC[k]; }, set: function (k, v) { if (ACC[k] === v) return; if (v == null || (typeof v === 'number' && !isFinite(v))) delete ACC[k]; else ACC[k] = v; saveAcc(); } };
  function plans() { return P.planClean(S.get('ek_pro_plans', []), A.SYM_RE); }
  function savePlans(L) { S.set('ek_pro_plans', L.slice(0, 200)); }
  /* add a plan from elsewhere (ODM): 'dup' when the same open plan is already saved */
  P.planAdd = function (np) {
    var c = P.planClean([np], A.SYM_RE)[0]; if (!c) return 'bad';
    var L = plans(), k = P.planKey(c); if (L.some(function (x) { return P.planKey(x) === k && x.status !== 'closed'; })) return 'dup';
    L.unshift(c); savePlans(L); return 'ok';
  };
  function dayStart() { var d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function tz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } }

  var card = null, raf = 0, shown = null, sig = '';
  function close() { if (card) card.remove(); card = null; shown = null; sig = ''; cur = ''; cancelAnimationFrame(raf); }
  function inputs(d) {
    var s = d.s || {}, e = d.pts[0].p, R = Math.abs(e - d.pts[2].p), dir = d.k === 'long' ? 1 : -1, tg = [{ p: d.pts[1].p, q: isFinite(s.q1) ? +s.q1 : 100 }];
    if (+s.r2 > 0) tg.push({ p: e + dir * s.r2 * R, q: isFinite(s.q2) ? +s.q2 : 0 }); if (+s.r3 > 0) tg.push({ p: e + dir * s.r3 * R, q: isFinite(s.q3) ? +s.q3 : 0 });
    return { balance: acc('balance', 1000), riskPct: acc('riskPct', 1), leverage: acc('leverage', 1), feePct: acc('feePct', 0.1), slip: acc('slip', 0), contract: ACC.contract || 'linear', marginMode: ACC.marginMode || 'isolated', mmrPct: acc('mmrPct', 0.5),
      entry: e, stop: d.pts[2].p, side: d.k, targets: tg, fundingPct: acc('fundingPct', 0), hours: acc('hours', 0), fundHrs: acc('fundHrs', 8) };
  }
  P.planInputs = inputs;
  function paint(cell, d) {
    if (!card) return; var r = P.plan(inputs(d)), o = $('.pm-plo', card); o.innerHTML = '';
    var full = card.classList.contains('pm-plx');
    function row(a, b, cls, tip) { var x = h('<div class="pm-plr' + (cls ? ' ' + cls : '') + '"><small></small><b class="pm-num" dir="ltr"></b></div>'); $('small', x).textContent = a; $('b', x).textContent = b; if (tip) x.title = tip; o.appendChild(x); }
    var su = $('.pm-pls', card); if (su) su.textContent = r.err ? '!' : sg(r.netStop) + (r.rr != null ? ' · ' + f(r.rr, 2) + 'R' : '');
    if (r.err) { var w = h('<div class="pm-cw2"></div>'); w.textContent = T('rcE_' + r.err); o.appendChild(w); return; }
    row(T('rcEntry'), px(d.pts[0].p)); row(T('rcStop'), px(d.pts[2].p), 'dn'); row(T('rcQty'), f(r.qty, 8)); row(T('rcNotional'), f(r.notional)); row(T('rcMargin'), f(r.margin));
    row(T('rcMaxLoss'), sg(r.netStop), 'dn', T('plTipLoss')); row(T('rcBE'), px(r.breakeven));
    r.targets.forEach(function (t, i) { row('TP' + (i + 1) + ' · ' + f(t.share, 1) + '%', px(t.p) + '   ' + f(t.r, 2) + 'R   ' + sg(t.profit), t.profit >= 0 ? 'up' : 'dn'); });
    if (r.profit != null) {
      row(T('plAvgExit'), px(r.avgExit));
      if (full) { row(T('plGross'), sg(r.gross)); row(T('plFees'), sg(-r.exitFees, 4), 'dn'); }
      row(T('plTotal'), sg(r.profit) + '   ' + f(r.rr, 2) + 'R', r.profit >= 0 ? 'up' : 'dn');
    }
    if (r.unalloc > 0 && r.targets.length) row(T('plUnalloc'), f(r.unalloc, 1) + '%');
    if (r.funding != null) { row(T('plFunding'), sg(-r.funding, 4), r.funding > 0 ? 'dn' : 'up', T('plTipFund')); if (r.net != null) row(T('plNet'), sg(r.net), r.net >= 0 ? 'up' : 'dn'); }
    if (r.liq != null) row(T('rcLiqS'), px(r.liq), r.liqBeforeStop ? 'dn' : '', T('rcLiqNote')); else if (r.liqWhy) row(T('rcLiqS'), T('rcLiq_' + r.liqWhy));
    if (full) { var fm = h('<code class="pm-cfm" dir="ltr"></code>'); fm.textContent = 'qty = balance × risk% ÷ (|entry − stop| + fee × (entry + stop) + slippage) · TP profit = qty × share × (|TP − entry| − fee × (entry + TP)) · funding = notional × rate × ⌊hours ÷ interval⌋'; o.appendChild(fm); }
    var warn = !r.marginOk ? T('rcW_margin') : r.liqBeforeStop ? T('rcW_liq') : r.profit != null && r.profit <= 0 ? T('plW_fees') : '';
    if (warn) { var wn = h('<div class="pm-cw2"></div>'); wn.textContent = warn; o.appendChild(wn); }
  }
  /* keep the card off the position: it sits on whichever side of the screen covers less of the position's box */
  var cur = '';
  function side(cell, nd) {
    if (!card || card.classList.contains('pm-plmin')) { if (cur) { card.style.left = card.style.right = ''; cur = ''; } return; }
    var q = nd._g && nd._g.pos, el = cell.drawer && cell.drawer.o.el; if (!q || !el) return;
    var root = card.parentNode, R = root.getBoundingClientRect(), E = el.getBoundingClientRect(), cw = card.offsetWidth, m = 58;
    var a = E.left + Math.min(q.x0, q.x1) - 12, b = E.left + Math.max(q.x0, q.x1) + 12;
    function ov(l, r) { return Math.max(0, Math.min(b, r) - Math.max(a, l)); }
    var oR = ov(R.right - m - cw, R.right - m), oL = ov(R.left + m, R.left + m + cw), def = A.RTL() ? 'L' : 'R';
    var want = (def === 'R' ? oR : oL) <= (def === 'R' ? oL : oR) ? def : (def === 'R' ? 'L' : 'R');
    if (want === cur || (!cur && want === def)) { cur = cur || def; return; }
    cur = want; if (want === 'R') { card.style.right = m + 'px'; card.style.left = 'auto'; } else { card.style.left = m + 'px'; card.style.right = 'auto'; }
  }
  function open(cell, d) {
    close(); if (!d || (d.k !== 'long' && d.k !== 'short')) return;
    var root = $('#pro'); if (!root) return;
    card = h('<div class="pm-plan" dir="' + (A.RTL() ? 'rtl' : 'ltr') + '"><div class="pm-plh"><b role="button" tabindex="0"></b><span class="pm-pls pm-num" dir="ltr"></span><button type="button" class="pm-ib" data-m aria-label=""></button><button type="button" class="pm-ib" data-x aria-label="' + esc(T('close')) + '">' + A.ic('x') + '</button></div><div class="pm-plg"></div><div class="pm-plo"></div><div class="pm-row"><button type="button" class="pm-btn pri" data-save></button><button type="button" class="pm-btn" data-board></button></div><p class="pm-enote"></p></div>');
    $('b', card).textContent = T('plTitle') + ' · ' + T(d.k === 'long' ? 'rcLong' : 'rcShort2'); $('[data-save]', card).textContent = T('plSave'); $('[data-board]', card).textContent = T('plBoard'); $('p', card).textContent = T('plNote');
    var mb = $('[data-m]', card); function mlab() { var x = card.classList.contains('pm-plx'); mb.textContent = x ? '−' : '+'; mb.title = mb.ariaLabel = T(x ? 'plCompact' : 'plExpand'); }
    if (ACC.planFull) card.classList.add('pm-plx'); mlab(); mb.onclick = function () { card.classList.toggle('pm-plx'); ACC.planFull = card.classList.contains('pm-plx') ? 1 : 0; saveAcc(); mlab(); sig = ''; };
    var g = $('.pm-plg', card), s = d.s || {};
    function fld(lbl, val, set, more) { var w = h('<label class="pm-cf' + (more ? ' pm-plmore' : '') + '"><span></span><input class="pm-in" inputmode="decimal" dir="ltr" autocomplete="off"></label>'), i = $('input', w); $('span', w).textContent = T(lbl); i.value = val == null ? '' : val; i.oninput = function () { set(i.value.trim() === '' ? NaN : num(i.value)); sig = ''; }; g.appendChild(w); }
    function accF(k, lbl, def, more) { fld(lbl, acc(k, def), function (v) { if (isFinite(v)) ACC[k] = v; else delete ACC[k]; saveAcc(); }, more); }
    function accS(k, lbl, opts) { var w = h('<label class="pm-cf pm-plmore"><span></span><select class="pm-in"></select></label>'), sel = $('select', w); $('span', w).textContent = T(lbl); opts.forEach(function (x) { var op = document.createElement('option'); op.value = x; op.textContent = T('rcO_' + x); sel.appendChild(op); }); sel.value = ACC[k] || opts[0]; sel.onchange = function () { ACC[k] = sel.value; saveAcc(); sig = ''; }; g.appendChild(w); }
    function drwF(k, lbl, def) { fld(lbl, isFinite(s[k]) ? s[k] : def, function (v) { A.mutate(cell.cfg.sym, function (L) { L.forEach(function (x) { if (x.id === d.id) { x.s = x.s || {}; if (isFinite(v) && v >= 0 && v <= (k.charAt(0) === 'q' ? 100 : 1000)) x.s[k] = v; else delete x.s[k]; } }); }); }); }
    accF('balance', 'rcBal', 1000); accF('riskPct', 'rcRisk', 1); accF('leverage', 'rcLev', 1); accF('feePct', 'rcFee', 0.1);
    drwF('q1', 'plShare1', 100); drwF('r2', 'plR2', ''); drwF('q2', 'plShare2', ''); drwF('r3', 'plR3', ''); drwF('q3', 'plShare3', '');
    accF('slip', 'rcSlip', 0, 1); accS('contract', 'rcCt', ['linear', 'inverse', 'spot']); accS('marginMode', 'rcMode', ['isolated', 'cross']); accF('mmrPct', 'rcMmr', 0.5, 1);
    accF('fundingPct', 'plFundRate', 0, 1); accF('fundHrs', 'plFundIv', 8, 1); accF('hours', 'plHours', 0, 1);
    /* on a phone the card starts folded to its header, so the chart and the position's handles stay free; a tap opens it */
    var hb = $('.pm-plh b', card); function fold() { card.classList.toggle('pm-plmin'); hb.setAttribute('aria-expanded', card.classList.contains('pm-plmin') ? 'false' : 'true'); }
    if (root.clientWidth < 600) card.classList.add('pm-plmin'); hb.setAttribute('aria-expanded', card.classList.contains('pm-plmin') ? 'false' : 'true');
    hb.onclick = fold; hb.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fold(); } };
    $('.pm-pls', card).onclick = fold;
    $('[data-x]', card).onclick = close;
    $('[data-board]', card).onclick = function () { P.riskBoard(); };
    $('[data-save]', card).onclick = function () {
      var nd = cell.drawer.find(d.id) || d, r = P.plan(inputs(nd)); if (r.err) { A.toast(T('rcE_' + r.err)); return; }
      var np = { id: P.uid(), at: Date.now(), sym: cell.cfg.sym, tf: cell.cfg.tf, long: r.long, entry: nd.pts[0].p, stop: nd.pts[2].p, targets: r.targets.map(function (t) { return { p: t.p, share: t.share }; }), qty: r.qty, notional: r.notional, margin: r.margin, risk: r.risk, rr: r.rr || 0, status: 'planned', ex: '' };
      var L = plans(), k = P.planKey(np), dup = L.filter(function (x) { return P.planKey(x) === k && x.status !== 'closed'; })[0];
      if (dup) { A.toast(T('plDup')); return; }
      L.unshift(np); savePlans(L); A.toast(T('plSaved'));
    };
    root.appendChild(card); shown = { cell: cell, id: d.id };
    (function loop() {
      if (!card || !shown) return; var nd = cell.drawer.find(d.id);
      if (!nd) { close(); return; }
      var sgn = nd.pts[0].p + '|' + nd.pts[1].p + '|' + nd.pts[2].p + '|' + JSON.stringify(nd.s || {}) + '|' + JSON.stringify(ACC);
      if (sgn !== sig) { sig = sgn; paint(cell, nd); }
      side(cell, nd);
      raf = requestAnimationFrame(loop);
    })();
  }
  A.on('drawsel', function (cell, dd) { if (dd && (dd.k === 'long' || dd.k === 'short')) open(cell, dd); else close(); });
  A.on('drawadd', function (sym, dd) { var c = A.active(); if (c && dd && (dd.k === 'long' || dd.k === 'short') && c.cfg.sym === sym) setTimeout(function () { if (c.drawer.find(dd.id) && !card) c.drawer.select(dd.id); }, 120); });

  /* ---- the board: every saved plan; planned, active and closed kept apart */
  P.riskBoard = function () {
    var box = h('<div class="pm-calc"><div class="pm-cg"></div><div class="pm-co"></div><div class="pm-row pm-plio"></div><div class="pm-tw"><table class="pm-tbl"><thead><tr></tr></thead><tbody></tbody></table></div><p class="pm-enote"></p><div class="pm-pf"></div></div>');
    $('p', box).textContent = T('plBoardNote2', { tz: tz() || '—' });
    var pfBox = $('.pm-pf', box);
    var g = $('.pm-cg', box), o = $('.pm-co', box), tb = $('tbody', box), io = $('.pm-plio', box), lastDel = null;
    ['plStatus', 'symbol', 'plEx', 'rcSide', 'rcEntry', 'rcStop', 'rcQty', 'rcNotional', 'rcMaxLoss', 'plPnl', ''].forEach(function (k) { var th = h('<th></th>'); th.textContent = k ? T(k) : ''; $('thead tr', box).appendChild(th); });
    function fld(k, lbl, def) { var w = h('<label class="pm-cf"><span></span><input class="pm-in" inputmode="decimal" dir="ltr"></label>'), i = $('input', w); $('span', w).textContent = T(lbl); i.value = acc(k, def); i.oninput = function () { var v = num(i.value); if (isFinite(v)) ACC[k] = v; else delete ACC[k]; saveAcc(); draw(); }; g.appendChild(w); }
    fld('balance', 'plDayEq', 1000); fld('dayLimit', 'plDayLimit', 3);
    function btn(lbl, fn) { var b = h('<button type="button" class="pm-btn"></button>'); b.textContent = T(lbl); b.onclick = fn; io.appendChild(b); return b; }
    btn('plExport', function () { var blob = new Blob([JSON.stringify({ kind: 'entekhab-plans', v: 2, plans: plans() }, null, 1)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'entekhab-plans.json'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); });
    btn('plImport', function () { var i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json,.json'; i.onchange = function () { var fl = i.files && i.files[0]; if (!fl || fl.size > 512000) { A.toast(T('plImpBad')); return; } fl.text().then(function (t) { var j; try { j = JSON.parse(t); } catch (e) { j = null; } var L = P.planClean(j && j.plans, A.SYM_RE); if (!L.length) { A.toast(T('plImpBad')); return; } var M = plans(), keys = {}; M.forEach(function (x) { keys[x.id] = 1; }); var add = L.filter(function (x) { return !keys[x.id]; }); savePlans(add.concat(M)); A.toast(T('plImpOk', { n: add.length })); draw(); }); }; i.click(); });
    if (P.journal) btn('djTitle', function () { P.journal(); });
    var ub = btn('undo', function () { if (!lastDel) return; var M = plans(); M.splice(Math.min(lastDel.i, M.length), 0, lastDel.p); savePlans(M); lastDel = null; draw(); });
    function draw() {
      var L = plans(), b = P.planBoard(L, acc('balance', 1000), acc('dayLimit', 3), { dayStart: dayStart() }); o.innerHTML = ''; tb.innerHTML = ''; ub.disabled = !lastDel; pfIdle(pfBox, L);
      function cardR(a, v, cls, tip) { var x = h('<div class="pm-cor' + (cls ? ' ' + cls : '') + '"><small></small><b class="pm-num" dir="ltr"></b></div>'); $('small', x).textContent = a; $('b', x).textContent = v; if (tip) x.title = tip; o.appendChild(x); }
      cardR(T('plPlannedR'), f(b.planned.risk) + (b.plannedPct != null ? '  (' + f(b.plannedPct, 2) + '%) · ' + b.planned.n : ''), '', T('plTipPlanned'));
      cardR(T('plActiveR'), f(b.risk) + (b.riskPct != null ? '  (' + f(b.riskPct, 2) + '%) · ' + b.n : ''), b.over ? 'dn' : '', T('plTipActive'));
      cardR(T('plClosedToday'), sg(b.closed.pnlToday) + ' · ' + b.closed.nToday, b.closed.pnlToday < 0 ? 'dn' : b.closed.pnlToday > 0 ? 'up' : '');
      cardR(T('plLongX'), f(b.long), 'up'); cardR(T('plShortX'), f(b.short), 'dn'); cardR(T('plNetX'), sg(b.net)); cardR(T('plGrossX'), f(b.gross));
      cardR(T('rcMargin'), f(b.margin)); if (b.freeMargin != null) cardR(T('plFree'), f(b.freeMargin), b.freeMargin < 0 ? 'dn' : '');
      if (b.limit != null) cardR(T('plLeft'), sg(b.left), b.over ? 'dn' : b.limitUsed >= 75 ? '' : 'up', T('plTipLeft'));
      if (b.topSym) cardR(T('plTop'), b.topSym + '  ' + f(b.topShare, 0) + '%', b.topShare >= 60 && b.n > 1 ? 'dn' : '');
      if (b.over || (b.limitUsed != null && b.limitUsed >= 75)) { var w = h('<div class="pm-cw2"></div>'); w.textContent = T(b.over ? 'plKill' : 'plNear', { p: f(b.limitUsed, 0) }); o.appendChild(w); }
      if (!L.length) { var tr0 = h('<tr><td colspan="11" class="pm-enote"></td></tr>'); $('td', tr0).textContent = T('plNone'); tb.appendChild(tr0); }
      L.forEach(function (p, idx) {
        var tr = h('<tr><td><select class="pm-in"><option value="planned"></option><option value="active"></option><option value="closed"></option></select></td><td></td><td><select class="pm-in"></select></td><td></td><td class="pm-num" dir="ltr"></td><td class="pm-num" dir="ltr"></td><td class="pm-num" dir="ltr"></td><td class="pm-num" dir="ltr"></td><td class="pm-num" dir="ltr"></td><td><input class="pm-in" inputmode="decimal" dir="ltr" size="7"></td><td><button type="button" class="pm-ib" aria-label="' + esc(T('remove')) + '">' + A.ic('trash') + '</button></td></tr>'), td = $$('td', tr);
        var st = $('select', td[0]); $$('option', st).forEach(function (op) { op.textContent = T('plS_' + op.value); }); st.value = p.status;
        function upd(fn) { var M = plans(); M.forEach(function (x) { if (x.id === p.id) fn(x); }); savePlans(M); draw(); }
        st.onchange = function () { upd(function (x) { x.status = st.value; if (st.value === 'closed') x.closedAt = Date.now(); else { delete x.closedAt; delete x.pnl; } }); };
        var ex = $('select', td[2]); ['', 'Binance', 'OKX', 'Bybit', 'Kraken', 'Coinbase', 'Bitget', 'KuCoin', 'Other'].forEach(function (x) { var op = document.createElement('option'); op.value = x; op.textContent = x || '—'; ex.appendChild(op); }); ex.value = p.ex || ''; ex.onchange = function () { upd(function (x) { x.ex = ex.value; }); };
        td[1].textContent = P.pair ? P.pair(p.sym) : p.sym; td[3].textContent = T(p.long ? 'rcLong' : 'rcShort2'); td[4].textContent = px(p.entry); td[5].textContent = px(p.stop); td[6].textContent = f(p.qty, 8); td[7].textContent = f(p.notional); td[8].textContent = f(p.risk);
        var pn = $('input', td[9]); if (p.status === 'closed') { pn.value = isFinite(p.pnl) ? p.pnl : ''; pn.placeholder = T('plPnlPh'); pn.onchange = function () { var v = num(pn.value); upd(function (x) { if (isFinite(v)) x.pnl = v; else delete x.pnl; }); }; } else { pn.disabled = true; pn.placeholder = '—'; }
        $('button', tr).onclick = function () { var M = plans(); lastDel = { i: idx, p: p }; savePlans(M.filter(function (x) { return x.id !== p.id; })); draw(); };
        tb.appendChild(tr);
      });
    }
    draw(); A.modal(T('plBoardT'), box, { wide: true, nofocus: true });
  };

  /* ---- correlation and stress test of the plans not yet closed: daily closes from the site's price store (Binance
     when a coin is not stored), 90 days. Nothing is sent anywhere; the plans stay in this browser. */
  var PF_SHOCKS = [[-0.05], [-0.1], [-0.2], [-0.35], [0.1], [-0.15, 1]];
  function pfOpen(L) { return L.filter(function (p) { return P.planStatus(p) !== 'closed' && p.qty > 0 && p.entry > 0; }); }
  function pfIdle(box, L) {
    var op = pfOpen(L); box.innerHTML = '<div class="pm-pfh"><b></b><button type="button" class="pm-btn pri" data-a="go"></button></div><p class="pm-enote"></p>';
    $('b', box).textContent = T('pcTitle'); $('p', box).textContent = op.length ? T('pfIntro', { n: op.length }) : T('pfNone');
    var go = $('[data-a="go"]', box); go.textContent = T('pfRun'); go.disabled = !op.length;
    go.onclick = function () { pfRun(box, op); };
  }
  function pfCloses(sym) {
    var D = 86400;
    var viaStore = P.storeRows ? P.storeRows(sym, '1d', 130, null).then(function (r) { if (!r.rows.length) throw new Error('none'); return r.rows; }) : Promise.reject(new Error('none'));
    return viaStore.catch(function () { var end = Date.now(); return P.history(sym, '1d', end - 130 * D * 1000, end); })
      .then(function (rows) { return (rows || []).map(function (b) { return { t: b.t, c: b.c }; }); }, function () { return null; });
  }
  function pfRun(box, op) {
    var go = $('[data-a="go"]', box); go.disabled = true; go.textContent = T('loading');
    var syms = []; op.forEach(function (p) { if (syms.indexOf(p.sym) < 0) syms.push(p.sym); }); if (syms.indexOf('BTC') < 0) syms.push('BTC');
    Promise.all(syms.map(pfCloses)).then(function (res) {
      var cl = {}, miss = []; syms.forEach(function (s, i) { if (res[i] && res[i].length > 20) cl[s] = res[i]; else miss.push(s); });
      var pc = P.pfCorr(cl, 90); go.disabled = false; go.textContent = T('pfAgain');
      if (!pc) { $('p', box).textContent = T('pfNoData'); return; }
      pfShow(box, op, pc, miss);
    });
  }
  function pfShow(box, op, pc, miss) {
    var bal = acc('balance', 1000), mine = pc.syms.filter(function (s) { return op.some(function (p) { return p.sym === s; }); });
    var use = op.filter(function (p) { return mine.indexOf(p.sym) >= 0; });
    var head = $('.pm-pfh', box); box.innerHTML = ''; box.appendChild(head);
    var note = h('<p class="pm-enote"></p>'); note.textContent = T('pfFrom', { n: pc.n, a: A.fmtD(pc.from, 'date'), b: A.fmtD(pc.to, 'date') }) + (miss.length ? ' ' + T('pfMiss', { s: miss.map(function (x) { return P.pair ? P.pair(x) : x; }).join(', ') }) : ''); box.appendChild(note);
    /* how the coins move together */
    if (mine.length > 1) {
      var tw = h('<div class="pm-tw"><table class="pm-tbl pm-pfm"><thead><tr><th></th></tr></thead><tbody></tbody></table></div>'), hr = $('thead tr', tw), body = $('tbody', tw);
      mine.forEach(function (s) { var th = h('<th></th>'); th.textContent = s; hr.appendChild(th); });
      mine.forEach(function (a) {
        var tr = h('<tr><th></th></tr>'); $('th', tr).textContent = a; var ia = pc.syms.indexOf(a);
        mine.forEach(function (b) {
          var v = pc.m[ia][pc.syms.indexOf(b)], td = h('<td class="pm-num" dir="ltr"></td>'); td.textContent = v.toFixed(2);
          if (a !== b) td.style.background = v >= 0 ? 'rgba(239,68,68,' + (0.08 + 0.5 * v).toFixed(3) + ')' : 'rgba(34,197,94,' + (0.08 + 0.5 * -v).toFixed(3) + ')'; else td.className += ' pm-pfd';
          tr.appendChild(td);
        });
        body.appendChild(tr);
      });
      box.appendChild(tw);
      var av = 0, k = 0; for (var i = 0; i < mine.length; i++) for (var j = i + 1; j < mine.length; j++) { av += pc.m[pc.syms.indexOf(mine[i])][pc.syms.indexOf(mine[j])]; k++; } av = av / k;
      var w = h('<div class="pm-pfv"></div>'); w.textContent = T(av >= 0.7 ? 'pfHigh' : av >= 0.4 ? 'pfMid' : 'pfLow', { a: av.toFixed(2) }); if (av >= 0.7) w.className += ' dn'; box.appendChild(w);
    }
    var bt = h('<p class="pm-pfb"></p>'); bt.textContent = mine.map(function (s) { return s + ' β ' + pc.beta[s].toFixed(2) + ' · ' + T('pfSwing') + ' ' + (pc.vol[s] * 100).toFixed(1) + '%'; }).join('   ·   '); box.appendChild(bt);
    /* the shocks */
    var shocks = PF_SHOCKS.concat(isFinite(pc.worst) && pc.worst < 0 ? [[pc.worst, 0, 1]] : []);
    var st = h('<div class="pm-tw"><table class="pm-tbl pm-pfs"><thead><tr><th></th><th></th><th></th><th></th><th></th></tr></thead><tbody></tbody></table></div>'), ths = $$('th', st);
    [T('pfShock'), T('pfWith'), T('pfHits'), T('pfWithout'), T('pfOfBal')].forEach(function (x, i) { ths[i].textContent = x; });
    shocks.forEach(function (sh) {
      var r = P.pfStress(use, pc.beta, sh[0], !!sh[1]), tr = h('<tr><td></td><td class="pm-num" dir="ltr"></td><td class="pm-num" dir="ltr"></td><td class="pm-num" dir="ltr"></td><td class="pm-num" dir="ltr"></td></tr>'), td = $$('td', tr);
      var pct = (sh[0] > 0 ? '+' : '−') + Math.abs(sh[0] * 100).toFixed(sh[2] ? 1 : 0) + '%';
      td[0].textContent = sh[1] ? T('pfAll', { p: pct }) : sh[2] ? T('pfWorst', { p: pct, r: pc.ref === 'BTC' ? 'BTC' : T('pfBasket') }) : T('pfRef', { p: pct, r: pc.ref === 'BTC' ? 'BTC' : T('pfBasket') });
      td[1].textContent = sg(r.stops); td[1].className += r.stops < 0 ? ' dn' : r.stops > 0 ? ' up' : '';
      td[2].textContent = r.hit + ' / ' + r.rows.length;
      td[3].textContent = sg(r.open); td[3].className += r.open < 0 ? ' dn' : r.open > 0 ? ' up' : '';
      td[4].textContent = bal > 0 ? sg(r.stops / bal * 100, 2) + '%' : '—';
      body2(st).appendChild(tr);
    });
    box.appendChild(st);
    var fn = h('<p class="pm-enote"></p>'); fn.textContent = T('pcNote'); box.appendChild(fn);
  }
  function body2(t) { return $('tbody', t); }
})();
