/* Author: Omid Dabbaghchi Mokri. entekhab.net — /market/ risk centre: the window over the arithmetic of calc.js.
   It opens with a complete answer, not with a complaint: the entry is the price of now, the stop is a multiple of the
   chart's own ATR and the target a multiple of the risk, each marked as a suggestion until the visitor types their own.
   Every figure follows the typing. The account settings are the same ones the plan card on the chart uses (plan.js), the
   typed prices are kept per market, and a long or short position drawn on the chart can be read in and drawn back.
   Arithmetic in this browser only: no exchange is contacted with it and no order is ever placed. */
(function () {
  'use strict';
  var P = window.PRO, C = P && P.calc, A = P && P.app; if (!A || !C) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$, S = P.store, KEY = 'ek_pro_risk', num = C.num;
  /* what is remembered: the open tab, how the risk is typed, the account's currency, the prices typed per market */
  var R = S.get(KEY, {}); if (!R || typeof R !== 'object' || Array.isArray(R)) R = {}; if (!R.px || typeof R.px !== 'object' || Array.isArray(R.px)) R.px = {};
  var OLD = S.get('ek_pro_calc', {}); if (!OLD || typeof OLD !== 'object' || Array.isArray(OLD)) OLD = {};      /* the other tabs' inputs, as they were always kept */
  var SAVED = '';
  function save() { var k = Object.keys(R.px); if (k.length > 40) k.sort(function (a, b) { return (R.px[a].at || 0) - (R.px[b].at || 0); }).slice(0, k.length - 40).forEach(function (s) { delete R.px[s]; }); var j = JSON.stringify(R); if (j !== SAVED) { SAVED = j; S.set(KEY, R); } }
  function keep(k, v) { if (typeof v === 'string' && v.length <= 24 && OLD[k] !== v) { OLD[k] = v; S.set('ek_pro_calc', OLD); } }
  /* balances typed in the old window, once, where the plan card has none yet */
  function acct(k, d) { var v = P.acct ? P.acct.get(k) : undefined; if (v == null) { var o = { balance: 'pos.balance', riskPct: 'pos.riskPct', leverage: 'pos.leverage', feePct: 'pos.feePct', slip: 'pos.slip', mmrPct: 'pos.mmrPct', contract: 'pos.contract', marginMode: 'pos.marginMode' }[k], w = OLD[o]; if (w != null && w !== '') v = /contract|marginMode/.test(k) ? w : num(w); } return v == null || (typeof d === 'number' && !(v >= 0)) ? d : v; }
  function setAcct(k, v) { if (P.acct) P.acct.set(k, v); }

  /* ---- figures: Latin digits in a left-to-right island, the sign always in front */
  function nf(v, dg, min) { return Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: dg == null ? 2 : dg, minimumFractionDigits: min || 0 }); }
  function bd(t, c) { return '<bdi dir="ltr" class="pm-num' + (c ? ' ' + c : '') + '">' + esc(t) + '</bdi>'; }
  function iso(t) { return '\u2068' + t + '\u2069'; }
  function sign(v, s) { return +s.replace(/[^\d.]/g, '') === 0 ? '' : v < 0 ? '−' : '+'; }
  function cl(c) { return P.money ? P.money.label(c) : c; }
  function mon(v, c) { if (Math.abs(v) < 1e-9) v = 0; var a = Math.abs(v), d = c === 'IRT' ? 0 : a > 0 && a < 1 ? 4 : 2; return (v < 0 ? '−' : '') + nf(v, d, d === 2 ? 2 : 0); }
  function money(v, c, k) { return isFinite(v) ? bd(mon(v, c), k) + '<small class="pm-rku">' + esc(cl(c)) + '</small>' : bd('—'); }
  function monT(v, c) { return iso(mon(v, c) + ' ' + cl(c)); }
  function pc(v, dg, plain) { if (v === Infinity) return bd('∞'); if (!isFinite(v)) return bd('—'); var s = nf(v, dg == null ? 2 : dg); return bd((plain ? (v < 0 ? '−' : '') : sign(v, s)) + s + '%', plain ? '' : v > 0 ? 'up' : v < 0 ? 'dn' : ''); }
  function sig(v) { if (!(v > 0)) return '0'; var d = Math.max(0, Math.min(10, 5 - Math.floor(Math.log10(v)))), m = Math.pow(10, d); return (Math.floor(v * m + 1e-6) / m).toLocaleString('en-US', { maximumFractionDigits: d }); }      /* a size is cut, never rounded up */

  /* ================================================================ the market of the active chart */
  var M = null, W = null;                     /* M: the market · W: the open window */
  function market() {
    var c = A.active(), s = c && c.cfg.sym || 'BTC', I = P.inst(s) || {}, bars = c ? (c.replay && c.disp && c.disp.length ? c.disp : c.bars) || [] : [], tf = c && c.cfg.tf, k = I.kind, fx = k === 'fx2', metal = fx && I.metal;
    var crypto = /^(usdt|xq|irt|fiat|bs|fut|perp)$/.test(k || '');
    return { c: c, s: s, I: I, bars: bars, tf: tf, blind: !!(c && c.blind), q: P.money ? P.money.quote(s) : 'USDT', kind: metal ? 'metal' : fx ? 'fx' : crypto ? 'crypto' : 'other', last: bars.length ? bars[bars.length - 1].c : NaN, atr: C.atr(bars.slice(-300, c && c.replay ? undefined : -1)),
      lot: metal ? (I.base === 'XAG' ? 5000 : 100) : fx ? 1e5 : 1, step: fx ? 0.01 : 0, pip: fx && !metal ? (I.quote === 'JPY' ? 0.01 : 0.0001) : 0, unit: k === 'gm' ? 'sh' : crypto ? I.base : fx && !metal ? I.base : metal ? 'oz' : 'u' };
  }
  function pxs(v) { return isFinite(v) ? P.fmt(v, P.precFor ? P.precFor(M.s, v) : P.prec(v)) : '—'; }
  function raw(v) { return isFinite(v) ? String(+(+v).toFixed(Math.max(0, P.precFor ? P.precFor(M.s, v) : P.prec(v)))) : ''; }
  function drawings() { return ((A.DRAW()[M.s]) || []).filter(function (d) { return (d.k === 'long' || d.k === 'short') && d.pts && d.pts.length > 2 && d.pts[2].p > 0; }); }
  /* the prices in play: typed ones (kept per market) or suggestions that follow the chart */
  function prices() {
    var m = R.px[M.s] || {}, e = m.e > 0 ? +m.e : M.last, side = m.side === 'short' ? 'short' : 'long', d = side === 'long' ? 1 : -1, k = R.atr > 0 ? +R.atr : 2, rr = R.rr > 0 ? +R.rr : 2, off = M.atr ? M.atr * k : M.last * 0.02;
    var s = m.s > 0 ? +m.s : e - d * off; if (!(s > 0)) s = e * 0.5; var t = m.t === 0 ? NaN : m.t > 0 ? +m.t : e + d * Math.abs(e - s) * rr; if (!(t > 0)) t = m.t === 0 ? NaN : e * 0.1;
    return { side: side, e: e, s: s, t: t, own: { e: m.e > 0, s: m.s > 0, t: m.t > 0 || m.t === 0 }, k: k, rr: rr };
  }
  function setPx(o) { var m = R.px[M.s] = R.px[M.s] || {}; Object.keys(o).forEach(function (k) { if (o[k] === null) delete m[k]; else m[k] = o[k]; }); m.at = Date.now(); save(); }

  /* ================================================================ the window */
  var TABS = ['pos', 'oco', 'edge', 'dd', 'ruin', 'comp'];
  P.riskCentre = function (tab) {
    M = market(); if (tab === 'ev' || tab === 'kelly') tab = 'edge';
    var was = R.tab || { ev: 'edge', kelly: 'edge' }[OLD._tab] || OLD._tab; tab = TABS.indexOf(tab) >= 0 ? tab : TABS.indexOf(was) >= 0 ? was : 'pos';
    var box = h('<div class="pm-rk"><div class="pm-rkh"><p class="pm-note"></p><div class="pm-rkd"></div></div><div class="pm-dtabs" role="tablist"></div><div class="pm-rkb"></div></div>'), tb = $('.pm-dtabs', box), body = $('.pm-rkb', box), doors = $('.pm-rkd', box); W = box;
    $('.pm-rkh p', box).textContent = T('rk_intro');
    [['plBoardT', 'shield', P.riskBoard], ['djTitle', 'pen', P.journal], ['rk_odm', 'layers', P.odmDialog]].forEach(function (d) { if (!d[2]) return; var b = h('<button type="button" class="pm-btn sm">' + A.ic(d[1]) + '<span></span></button>'); $('span', b).textContent = T(d[0]); b.onclick = function () { d[2](); }; doors.appendChild(b); });
    function go(t) { R.tab = t; save(); $$('.pm-dtab', tb).forEach(function (x) { var on = x.getAttribute('data-t') === t; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); }); body.innerHTML = ''; PAGE[t](body); }
    TABS.forEach(function (t) { var b = h('<button type="button" role="tab" class="pm-dtab" data-t="' + t + '"></button>'); b.textContent = T('rk_t_' + t); b.onclick = function () { go(t); }; tb.appendChild(b); });
    var m = A.modal(T('rcTitle'), box, { wide: true, nofocus: true, onclose: function () { clearInterval(timer); if (W === box) W = null; } }); $('.pm-mbox', m).classList.add('pm-xwide', 'pm-rkm');
    var sel = M.c && M.c.drawer && M.c.drawer.sel && drawings().filter(function (d) { return d.id === M.c.drawer.sel; })[0], lk = linked(); if (sel) readIn(sel); else if (lk && R.link.p !== at(lk)) readIn(lk);                       /* the position drawn from here was moved on the chart since: its prices count */
    var timer = setInterval(function () { if (W !== box || !box.isConnected) { clearInterval(timer); return; } if (box._live) box._live(); }, 1000);
    go(tab); return m;
  };
  /* a field: label, input, one small line under it (a suggestion, a unit, or what is wrong with it) */
  function field(k, lbl, val, o) {
    o = o || {}; var w = h('<div class="pm-cf pm-rkf"><label><span></span></label><div class="pm-rki"><input class="pm-in" inputmode="decimal" dir="ltr" autocomplete="off" spellcheck="false"></div><small></small></div>'), i = $('input', w), id = 'rk_' + k.replace('.', '_'); i.id = id; $('label', w).htmlFor = id; $('span', w).textContent = lbl;
    i.value = val == null ? '' : val; i._k = k; if (o.unit) { var u = h('<em></em>'); u.textContent = o.unit; $('.pm-rki', w).appendChild(u); } if (o.add) $('.pm-rki', w).appendChild(o.add); if (o.small) $('small', w).textContent = o.small; w.input = i; w.say = function (t, bad) { $('small', w).textContent = t || ''; w.classList.toggle('bad', !!bad); i.setAttribute('aria-invalid', bad ? 'true' : 'false'); }; return w;
  }
  function pick(k, lbl, opts, val, on) { var w = h('<label class="pm-cf pm-rkf"><span></span><select class="pm-in"></select><small></small></label>'), s = $('select', w); $('span', w).textContent = lbl; opts.forEach(function (o) { s.appendChild(new Option(o[1], o[0])); }); s.value = val; s.onchange = function () { on(s.value); }; w.input = s; return w; }
  function seg(opts, val, on, name) { var w = h('<div class="pm-seg pm-rks" role="radiogroup"></div>'); w.setAttribute('aria-label', name || ''); opts.forEach(function (o) { var b = h('<button type="button" role="radio"></button>'); b.textContent = o[1]; b.dataset.v = o[0]; b.onclick = function () { w.set(o[0]); on(o[0]); }; w.appendChild(b); }); w.set = function (v) { $$('button', w).forEach(function (b) { var y = b.dataset.v === v; b.classList.toggle('on', y); b.setAttribute('aria-checked', y); }); }; w.set(val); return w; }
  function chips(list, on) { var w = h('<div class="pm-rkc"></div>'); list.forEach(function (o) { var b = h('<button type="button" class="pm-chip sm"></button>'); b.innerHTML = o[1]; b.dataset.v = o[0]; b.onclick = function () { on(o[0]); }; w.appendChild(b); }); w.mark = function (v) { $$('button', w).forEach(function (b) { b.classList.toggle('on', b.dataset.v === String(v)); }); }; return w; }
  function card(t, v, sub, tip) { return '<div class="pm-btc"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><small>' + esc(t) + '</small><b>' + v + '</b>' + (sub ? '<span class="pm-rkn">' + sub + '</span>' : '') + '</div>'; }
  function how(lines) { return '<details class="pm-rkw"' + (R.how ? ' open' : '') + '><summary>' + esc(T('rk_how')) + '</summary>' + lines.map(function (l) { return '<div><small>' + esc(l[0]) + '</small><code dir="ltr">' + esc(l[1]) + '</code></div>'; }).join('') + '</details>'; }
  function warn(t) { return '<div class="pm-cw2">' + esc(t) + '</div>'; }
  document.addEventListener('toggle', function (e) { if (W && e.target.classList && e.target.classList.contains('pm-rkw') && W.contains(e.target)) { R.how = e.target.open ? 1 : 0; save(); } }, true);

  /* ---- a position drawn on the chart: read in, and drawn back */
  function at(d) { return d.pts.slice(0, 3).map(function (q) { return +q.p; }).join('|'); }
  function readIn(d) { R.link = { s: M.s, id: d.id, p: at(d) }; setPx({ side: d.k, e: +d.pts[0].p, s: +d.pts[2].p, t: +d.pts[1].p }); }
  function linked() { var l = R.link; return l && l.s === M.s ? drawings().filter(function (d) { return d.id === l.id; })[0] || null : null; }
  function drawOut(r, p, acc) {
    var c = M.c, dr = c && c.drawer, D = c && c.disp; if (!dr || !D || !D.length) return; var d = linked(), id = d ? d.id : P.uid(), tg = p.t > 0 ? p.t : p.e + (r.long ? 1 : -1) * r.dist * 2, k = r.long ? 'long' : 'short';
    /* the tool's own label works its size out as risk ÷ distance: it is given the money that makes that this very size */
    var po = { acc: Math.max(0.01, acc / (M.rate || 1)), lot: M.lot, ru: 'usd', rk: r.lots * M.lot * r.dist, lev: num(R.f && R.f.leverage) || acct('leverage', 1), qp: M.lot > 1 ? 2 : r.lots >= 100 ? 1 : 5 };
    A.mutate(M.s, function (L) {
      var x = L.filter(function (y) { return y.id === id; })[0], t = D[D.length - 1].t, tf = P.parseTF(c.cfg.tf), span = 24 * (tf ? tf.sec : 86400);
      if (!x) { x = { id: id, k: k, pts: [{ t: t, p: 0 }, { t: t + span, p: 0 }, { t: t + span, p: 0 }], s: dr.style ? dr.style(k) : { c: '#f7931a', w: 1, d: 0 } }; L.push(x); }
      x.k = k; x.pts = [{ t: x.pts[0].t, p: p.e }, { t: x.pts[1].t, p: tg }, { t: x.pts[2].t, p: p.s }]; x.s = Object.assign({}, x.s); x.s.po = Object.assign({}, x.s.po, po);
    });
    R.link = { s: M.s, id: id, p: [p.e, tg, p.s].join('|') }; save(); A.closeModal(); setTimeout(function () { if (dr.find(id)) dr.select(id); if (!d) try { var ts = c.chart.timeScale(); if (ts.scrollPosition() < 26) ts.scrollToPosition(26, false); } catch (e) { } }, 60); A.toast(T(d ? 'rk_moved' : 'rk_drawn'));
  }

  var PAGE = {};
  /* ================================================================ 1. position size */
  PAGE.pos = function (body) {
    var cur = R.cur && /^[A-Z]{3,5}$/.test(R.cur) ? R.cur : 'USDT', f = {}, res = h('<div class="pm-rkr" aria-live="polite"></div>'), left = h('<div class="pm-rkl"></div>'), rateBad = false, funding = null, last = null;
    var crypto = M.kind === 'crypto', ct = crypto ? acct('contract', M.I.kind === 'bs' || M.I.kind === 'xq' ? 'spot' : 'linear') : 'cfd', opts = {};
    body.appendChild(h('<div class="pm-rkg"></div>')); body.firstChild.appendChild(left); body.firstChild.appendChild(res);

    /* the market line: which chart the suggestions come from, and a position already on it */
    var mk = h('<div class="pm-rkm1"><img alt="" width="22" height="22"><b dir="auto"></b><small></small><span class="pm-sp"></span></div>'); $('img', mk).src = P.logo(M.s); $('img', mk).onerror = function () { this.style.visibility = 'hidden'; }; $('b', mk).textContent = M.blind ? T('rk_blind') : P.pair(M.s); $('small', mk).textContent = A.tfLabel(M.tf);
    var DR = drawings(), rd = h('<button type="button" class="pm-btn sm">' + A.ic('long') + '<span></span></button>'); $('span', rd).textContent = T('rk_read'); rd.title = T('rk_readTip');
    if (DR.length) { mk.appendChild(rd); rd.onclick = function () { if (DR.length === 1) { readIn(DR[0]); fill(); A.toast(T('rk_readDone')); return; } A.menu(rd, DR.slice().reverse().slice(0, 12).map(function (d) { return { label: T(d.k === 'long' ? 'rcLong' : 'rcShort2') + ' · ' + iso(pxs(d.pts[0].p) + ' / ' + pxs(d.pts[2].p)), icon: d.k, act: function () { readIn(d); fill(); } }; })); }; }
    left.appendChild(mk);
    var side = seg([['long', T('rcLong')], ['short', T('rcShort2')]], prices().side, function (v) { var p = prices(), o = { side: v }; if (p.own.s && (v === 'long' ? p.s >= p.e : p.s <= p.e)) o.s = null; if (p.own.t && p.t > 0 && (v === 'long' ? p.t <= p.e : p.t >= p.e)) o.t = null; setPx(o); fill(); }, T('rcSide')); side.classList.add('pm-rkside'); left.appendChild(side);

    var g1 = h('<div class="pm-rkgr"></div>'), g2 = h('<div class="pm-rkgr three"></div>'), g3 = h('<div class="pm-rkgr"></div>'); left.appendChild(g1); left.appendChild(g2);
    /* the account */
    var cs = h('<select class="pm-in"></select>'); cs.setAttribute('aria-label', T('rk_cur')); (P.money ? P.money.list([cur]) : ['USDT']).forEach(function (c) { cs.appendChild(new Option(cl(c), c)); }); cs.value = cur;
    var bal = R.bal > 0 && cur !== 'USDT' ? R.bal : acct('balance', 1000);
    f.balance = field('balance', T('rcBal'), bal, { add: cs });
    var ru = R.ru === 'm' ? 'm' : '%', us = seg([['%', '%'], ['m', cl(cur)]], ru, function (v) { var b = num(f.balance.input.value), x = num(f.risk.input.value); ru = R.ru = v; if (b > 0 && x > 0) f.risk.input.value = +(v === 'm' ? b * x / 100 : x / b * 100).toPrecision(6); save(); run(); }, T('rk_risk')); f.risk = field('risk', T('rk_risk'), ru === 'm' ? R.rm || 10 : acct('riskPct', 1), { add: us });
    g1.appendChild(f.balance); g1.appendChild(f.risk);
    cs.onchange = function () { var b = num(f.balance.input.value), a = P.money.rate(cur, 0), was = cur; cur = R.cur = cs.value; $$('button', us)[1].textContent = cl(cur); save(); if (!(P.money.rate(cur, 0) > 0)) res.innerHTML = '<p class="pm-note">' + esc(T('loading')) + '</p>'; P.money.load(cur).catch(function () { }).then(function () { var z = P.money.rate(cur, 0); if (cs.value === cur && was !== cur && a > 0 && z > 0) { var conv = function (v) { return +(v * a / z).toPrecision(6); }; if (b > 0) f.balance.input.value = conv(b); if (ru === 'm') { var x = num(f.risk.input.value); if (x > 0) f.risk.input.value = conv(x); } } rates(); }); };
    /* the prices */
    f.e = field('e', T('rcEntry'), ''); f.s = field('s', T('rcStop'), ''); f.t = field('t', T('rcTarget'), ''); [f.e, f.s, f.t].forEach(function (x) { g2.appendChild(x); });
    var ce = chips([['now', esc(T('rk_now'))]], function () { setPx({ e: null }); fill(); }), cst = chips([[1, '1×ATR'], [1.5, '1.5×'], [2, '2×'], [3, '3×']].map(function (x) { return [x[0], '<bdi dir="ltr">' + x[1] + '</bdi>']; }), function (v) { R.atr = v; setPx({ s: null }); fill(); }), ctg = chips([[1, '1R'], [2, '2R'], [3, '3R'], ['-', esc(T('rk_noT'))]], function (v) { if (v === '-') setPx({ t: 0 }); else { R.rr = v; setPx({ t: null }); } fill(); });
    f.e.appendChild(ce); f.s.appendChild(cst); f.t.appendChild(ctg); if (!M.atr) cst.hidden = true;
    /* leverage and fee; the rest folded */
    if (ct !== 'cfd' || M.kind !== 'other') { f.leverage = field('leverage', T('rcLev'), M.kind === 'crypto' ? acct('leverage', 1) : R.fxLev || 30); g3.appendChild(f.leverage); }
    f.feePct = field('feePct', T('rcFee'), M.kind === 'crypto' ? acct('feePct', 0.1) : R.fxFee != null ? R.fxFee : 0); g3.appendChild(f.feePct); left.appendChild(g3);
    var more = h('<details class="pm-rkmore"' + (R.more ? ' open' : '') + '><summary></summary><div class="pm-rkgr three"></div></details>'), mg = $('.pm-rkgr', more); $('summary', more).textContent = T('rk_more'); more.ontoggle = function () { R.more = more.open ? 1 : 0; save(); if (more.open) askFund(); };
    if (crypto) { opts.contract = pick('contract', T('rk_ct'), ['linear', 'inverse', 'spot'].map(function (x) { return [x, T('rk_o_' + x)]; }), ct, function (v) { ct = v; setAcct('contract', v); shape(); run(); }); opts.marginMode = pick('marginMode', T('rk_mode'), ['isolated', 'cross'].map(function (x) { return [x, T('rk_o_' + x)]; }), acct('marginMode', 'isolated'), function (v) { setAcct('marginMode', v); run(); }); mg.appendChild(opts.contract); mg.appendChild(opts.marginMode); f.mmrPct = field('mmrPct', T('rk_mmr'), acct('mmrPct', 0.5)); mg.appendChild(f.mmrPct); }
    if (M.lot > 1) { f.lot = field('lot', T('rk_lot'), (R.lot && R.lot[M.kind + M.I.base]) || M.lot, { small: M.kind === 'metal' ? T('rk_oz') : T('rk_units') }); mg.appendChild(f.lot); f.step = field('step', T('rk_step'), R.step != null ? R.step : 0.01); mg.appendChild(f.step); }
    f.slip = field('slip', T('rk_slip'), M.kind === 'crypto' ? acct('slip', 0) : R.fxSlip || 0, { small: T('rk_slipWhy') }); mg.appendChild(f.slip);
    if (crypto) { f.hours = field('hours', T('rk_hours'), acct('hours', 0), { small: T('rk_hoursWhy') }); mg.appendChild(f.hours); f.fundingPct = field('fundingPct', T('rk_fund'), acct('fundingPct', 0)); mg.appendChild(f.fundingPct); }
    left.appendChild(more);
    function shape() { var spot = ct === 'spot'; ['leverage', 'mmrPct', 'hours', 'fundingPct'].forEach(function (k) { if (f[k]) f[k].hidden = spot; }); if (opts.marginMode) opts.marginMode.hidden = spot; var sb = $$('button', side)[1]; sb.disabled = spot; if (spot && prices().side === 'short') { setPx({ side: 'long', s: null, t: null }); fill(); } }

    /* today's funding rate of the contract, offered and marked, never forced */
    function askFund() {
      if (!crypto || funding || ct === 'spot' || !M.I.coin || !/^(usdt|perp)$/.test(M.I.kind)) return; funding = 1; var b = M.I.kind === 'perp' ? M.I.base : M.s;
      P.ifUp('binancef', function () { return P.getJSON('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=' + encodeURIComponent(b + 'USDT'), 8000); }).then(function (j) { var v = +(j && j.lastFundingRate) * 100; if (!isFinite(v) || !f.fundingPct.isConnected) return; var c = chips([['f', esc(T('rk_fundNow')) + ' ' + bd((v < 0 ? '−' : '') + nf(v, 4) + '%')]], function () { f.fundingPct.input.value = +v.toFixed(5); if (!(num(f.hours.input.value) > 0)) f.hours.input.value = 24; run(); }); f.fundingPct.appendChild(c); }, function () { funding = null; });
    }
    /* the inputs show the prices in play; one being typed in is left alone */
    function fill() {
      var p = prices(); side.set(p.side); [['e', p.e], ['s', p.s], ['t', p.t]].forEach(function (x) { var i = f[x[0]].input; if (document.activeElement !== i) i.value = x[1] > 0 ? raw(x[1]) : ''; f[x[0]].classList.toggle('sug', !p.own[x[0]]); });
      ce.mark(p.own.e ? '' : 'now'); cst.mark(p.own.s ? '' : p.k); ctg.mark(p.own.t ? (p.t > 0 ? '' : '-') : p.rr); run();
    }
    function v(k) { return f[k] && !f[k].hidden ? num(f[k].input.value) : NaN; }
    var RT = 1; function rates() { RT = cur === M.q ? 1 : (function () { var a = P.money && P.money.rate(M.q, 0), b = P.money && P.money.rate(cur, 0); return a > 0 && b > 0 ? a / b : NaN; })(); M.rate = RT; run(); }
    function run() {
      var p = prices(), sl = p.side === 'long', o = { balance: v('balance'), risk: v('risk'), riskUnit: ru, entry: p.e, stop: p.s, target: p.t > 0 ? p.t : '', side: p.side, rate: RT, lot: f.lot ? v('lot') : 1, step: f.step ? v('step') : 0, leverage: f.leverage && !f.leverage.hidden ? v('leverage') : 1, feePct: f.feePct.input.value.trim() ? v('feePct') : 0, slip: f.slip.input.value.trim() ? v('slip') : 0, contract: ct === 'cfd' ? (M.kind === 'other' ? 'spot' : 'linear') : ct, marginMode: opts.marginMode ? opts.marginMode.input.value : 'isolated', mmrPct: f.mmrPct && !f.mmrPct.hidden ? v('mmrPct') : 0, fundingPct: v('fundingPct') || 0, hours: v('hours') || 0 };
      if (ct === 'cfd' && M.kind === 'other' && !sl) o.contract = 'linear';
      /* what is wrong is said under its own field, and only about something that was typed */
      var bad = false; function chk(k, ok, t, hint) { if (!f[k] || f[k].hidden) return; var empty = !f[k].input.value.trim(); f[k].say(ok ? hint : empty ? T('rk_need') : t, !ok && !empty); if (!ok) bad = true; }
      chk('balance', o.balance > 0, T('rk_e_pos')); chk('risk', o.risk > 0 && (ru === 'm' ? o.risk <= o.balance : o.risk <= 100), T(o.risk > 0 ? 'rk_e_risk' : 'rk_e_pos'), o.risk > 0 && o.balance > 0 ? (ru === 'm' ? iso(nf(o.risk / o.balance * 100, 2) + '%') : monT(o.balance * o.risk / 100, cur)) : '');
      if (f.leverage) chk('leverage', o.leverage >= 1 && o.leverage <= 500, T('rk_e_lev')); chk('feePct', o.feePct >= 0 && o.feePct < 5, T('rk_e_fee')); chk('slip', o.slip >= 0, T('rk_e_pos'), T('rk_slipWhy')); if (f.mmrPct && !f.mmrPct.hidden) chk('mmrPct', o.mmrPct >= 0 && o.mmrPct < 50, T('rk_e_mmr')); if (f.lot) { chk('lot', o.lot > 0, T('rk_e_pos'), M.kind === 'metal' ? T('rk_oz') : T('rk_units')); chk('step', o.step >= 0, T('rk_e_pos')); }
      var te = f.e.input.value.trim(), ts = f.s.input.value.trim(), tt = f.t.input.value.trim();
      chk('e', p.e > 0 && !(te && !(num(te) > 0)), T('rk_e_pos'), T(p.own.e ? 'rk_typed' : 'rk_live')); chk('s', p.s > 0 && p.s !== p.e && !(ts && !(num(ts) > 0)), T(p.s === p.e ? 'rk_e_same' : 'rk_e_pos'), p.own.s ? T('rk_away', { p: iso(nf(Math.abs(p.s / p.e - 1) * 100, 2) + '%') }) : M.atr ? T('rk_sugAtr', { k: iso(p.k + '×ATR'), p: iso(nf(Math.abs(p.s / p.e - 1) * 100, 2) + '%') }) : T('rk_sug2'));
      var tOk = !tt || (num(tt) > 0 && (sl ? p.t > p.e : p.t < p.e)); if (!tt) f.t.say(T('rk_tOpt')); else chk('t', tOk, T(num(tt) > 0 ? (sl ? 'rk_e_tUp' : 'rk_e_tDn') : 'rk_e_pos'), p.own.t ? T('rk_typed') : T('rk_sugR', { r: iso(p.rr + 'R') })); if (!tOk) o.target = '';
      if (P.acct) { if (M.kind === 'crypto') { ['leverage', 'feePct', 'slip', 'mmrPct', 'hours', 'fundingPct'].forEach(function (k) { if (f[k] && !f[k].hidden && v(k) >= 0 || k === 'fundingPct' && isFinite(v(k))) setAcct(k, v(k)); }); } if (ru === '%' && o.risk > 0 && o.risk <= 100) setAcct('riskPct', o.risk); if (o.balance > 0) { var u = P.money ? P.money.rate(cur, 0) : 1; if (cur === 'USDT') setAcct('balance', o.balance); else if (u > 0) setAcct('balance', +(o.balance * u).toFixed(2)); } }
      if (M.kind !== 'crypto') { if (f.leverage && v('leverage') >= 1) R.fxLev = v('leverage'); if (v('feePct') >= 0) R.fxFee = v('feePct'); if (v('slip') >= 0) R.fxSlip = v('slip'); if (f.lot && v('lot') > 0) { R.lot = R.lot || {}; R.lot[M.kind + M.I.base] = v('lot'); } if (f.step && v('step') >= 0) R.step = v('step'); } R.bal = o.balance > 0 ? o.balance : R.bal; if (ru === 'm' && o.risk > 0) R.rm = o.risk; save();
      if (!isFinite(RT)) { res.innerHTML = warn(T('rk_noRate', { a: cl(M.q), b: cl(cur) })) + '<button type="button" class="pm-btn sm" data-a="rate"></button>'; var rb = $('button', res); rb.textContent = T('pf_again'); rb.onclick = loadRate; last = null; return; }
      var r = C.size(o); last = r.err ? null : r;
      if (bad && r.err || r.err) { res.innerHTML = '<div class="pm-rkwait">' + A.ic('shield') + '<p>' + esc(T('rk_wait')) + '</p></div>'; return; }
      show(r, p, o);
    }
    function unitName() { return M.unit === 'sh' ? T('rk_u_sh') : M.unit === 'oz' ? T('rk_u_oz') : M.unit === 'u' ? T('rk_u_u') : M.unit; }
    function show(r, p, o) {
      var lots = o.lot > 1, big = lots ? sig(r.lots) : sig(r.qty), un = lots ? T('rk_u_lot') : unitName(), W1 = [];
      if (r.tooSmall) W1.push(T('rk_w_small', { m: monT(r.smallest, cur), r: monT(o.riskUnit === 'm' ? o.risk : o.balance * o.risk / 100, cur) }));
      if (!r.marginOk && !r.tooSmall) W1.push(r.contract === 'spot' || !f.leverage || f.leverage.hidden ? T('rk_w_cash', { m: monT(r.margin, cur), b: monT(o.balance, cur) }) : T('rk_w_margin', { m: monT(r.margin, cur), l: iso(nf(C.minLev(r.notional, o.balance), 1) + '×') }));
      if (r.liqBeforeStop) W1.push(T('rk_w_liq')); if (r.profit != null && r.profit <= 0) W1.push(T('rk_w_fees')); if (r.riskPct > 5) W1.push(T('rk_w_big', { p: iso(nf(r.riskPct, 1) + '%'), n: iso(String(Math.ceil(Math.log(0.5) / Math.log(1 - Math.min(0.999, r.riskPct / 100))))) }));
      var liq = ct === 'cfd' ? null : r.liq != null ? [bd(pxs(r.liq)), esc(T('rk_est'))] : [esc(T(r.liqWhy === 'spot' ? 'rk_l_spot' : r.liqWhy === 'cross' ? 'rk_l_cross' : 'rk_l_none')), ''];
      var how1 = [[T('rk_f_size'), sig(r.wanted * o.lot) + ' = ' + mon(o.riskUnit === 'm' ? o.risk : o.balance * o.risk / 100, cur) + (RT !== 1 ? ' ÷ ' + (+RT.toPrecision(6)) : '') + ' ÷ ' + (+r.perUnit.toPrecision(7))], [T('rk_f_unit'), (+r.perUnit.toPrecision(7)) + ' = |' + raw(p.e) + ' − ' + raw(p.s) + '|' + (o.feePct ? ' + ' + o.feePct + '% × (' + raw(p.e) + ' + ' + raw(p.s) + ')' : '') + (o.slip ? ' + ' + o.slip : '')]];
      if (r.liq != null) how1.push([T('rk_f_liq'), r.contract === 'inverse' ? (r.long ? 'entry × (1 + mmr) ÷ (1 + 1/leverage)' : 'entry × (1 − mmr) ÷ (1 − 1/leverage)') : r.long ? 'entry × (1 − 1/leverage) ÷ (1 − mmr)' : 'entry × (1 + 1/leverage) ÷ (1 + mmr)']);
      res.innerHTML = '<div class="pm-rkbig"><small>' + esc(T('rcT_pos')) + '</small><b>' + bd(big) + ' <span>' + esc(un) + '</span></b><em>' + [lots ? bd(r.qty.toLocaleString('en-US', { maximumFractionDigits: 2 })) + ' ' + esc(unitName()) : '', money(r.notional, cur), M.pip && !r.tooSmall ? esc(T('rk_pip')) + ' ' + money(r.qty * M.pip * RT, cur) : ''].filter(Boolean).map(function (x) { return '<bdi dir="' + (A.RTL() ? 'rtl' : 'ltr') + '">' + x + '</bdi>'; }).join(' · ') + '</em><button type="button" class="pm-ib" data-copy title="' + esc(T('rk_copy')) + '" aria-label="' + esc(T('rk_copy')) + '">' + A.ic('copy') + '</button></div>' +
        (r.tooSmall ? '' : '<p class="pm-rkp">' + esc(T(r.profit != null ? 'rk_say' : 'rk_sayNoT', { l: monT(r.risk, cur), p: iso(nf(r.riskPct, 2) + '%'), g: r.profit != null ? monT(r.profit, cur) : '' })) + '</p>' + ladder(r, p)) + W1.map(warn).join('') +
        '<div class="pm-row pm-rka">' + (M.blind || !M.c || !M.c.drawer || M.c.replay ? '' : '<button type="button" class="pm-btn pri" data-draw>' + A.ic(r.long ? 'long' : 'short') + '<span>' + esc(T(linked() ? 'rk_update' : 'rk_draw')) + '</span></button>') + (P.planAdd && !M.blind ? '<button type="button" class="pm-btn" data-plan>' + esc(T('rk_plan')) + '</button>' : '') + '<button type="button" class="pm-btn" data-copy>' + A.ic('copy') + '<span>' + esc(T('rk_copy')) + '</span></button></div>' +
        (r.tooSmall ? '' : '<div class="pm-btg pm-rkcards">' + card(T('rk_c_loss'), money(-r.risk, cur, 'dn'), pc(-r.riskPct, 2, 1)) + (r.profit != null ? card(T('rk_c_gain'), money(r.profit, cur, r.profit >= 0 ? 'up' : 'dn'), pc(r.profit / o.balance * 100, 2, 1)) + card(T('rk_c_rr'), bd('1 : ' + nf(r.rr, 2)), esc(T('rk_c_win', { p: iso(nf(r.winNeed, 1) + '%') }))) : '') +
        card(T('rcMargin'), money(r.margin, cur), pc(r.margin / o.balance * 100, 1, 1), T('rk_marginTip')) + card(T('rk_c_fees'), money(r.fees, cur), '', T('rk_feesTip')) + card(T('rk_c_be'), bd(pxs(r.breakeven)), '', T('rk_beTip')) + (liq ? card(T('rk_c_liq'), liq[0], liq[1], T('rk_liqTip')) : '') + (r.funding != null ? card(T('rk_c_fund'), money(-r.funding, cur, r.funding > 0 ? 'dn' : 'up'), esc(T('rk_fundFor', { h: iso(nf(o.hours, 0)) }))) : '') + '</div>') + how(how1);
      var db = $('[data-draw]', res), pb = $('[data-plan]', res); if (r.tooSmall) { if (db) db.disabled = true; if (pb) pb.disabled = true; }
      if (db) db.onclick = function () { drawOut(r, p, o.balance); };
      if (pb) pb.onclick = function () { var s = P.planAdd({ id: P.uid(), at: Date.now(), sym: M.s, tf: M.tf, long: r.long, entry: p.e, stop: p.s, targets: p.t > 0 && r.profit != null ? [{ p: p.t, share: 100 }] : [], qty: r.qty, notional: r.notional, margin: r.margin, risk: r.risk, rr: r.rr || 0, status: 'planned' }); A.toast(T(s === 'ok' ? 'rk_planOk' : s === 'dup' ? 'plDup' : 'rk_wait')); };
      $$('[data-copy]', res).forEach(function (b) { b.onclick = function () { var L = [(M.blind ? '' : P.pair(M.s) + ' · ') + T(r.long ? 'rcLong' : 'rcShort2'), T('rcEntry') + ': ' + pxs(p.e), T('rcStop') + ': ' + pxs(p.s)]; if (r.profit != null) L.push(T('rcTarget') + ': ' + pxs(p.t)); L.push(T('rcT_pos') + ': ' + big + ' ' + un + ' (' + mon(r.notional, cur) + ' ' + cl(cur) + ')', T('rk_c_loss') + ': ' + mon(r.risk, cur) + ' ' + cl(cur) + ' (' + nf(r.riskPct, 2) + '%)'); if (r.profit != null) L.push(T('rk_c_gain') + ': ' + mon(r.profit, cur) + ' ' + cl(cur), T('rk_c_rr') + ': 1:' + nf(r.rr, 2)); copy(L.join('\n')); }; });
    }
    /* the trade on one line, to scale: stop, entry, target, break-even and the estimated liquidation */
    function ladder(r, p) {
      var P0 = [['s', p.s, '#ff5a4d', T('rk_n_s')], ['e', p.e, '#d6d6d0', T('rk_n_e')]]; if (r.profit != null) P0.push(['t', p.t, '#34d399', T('rk_n_t')]); var far = r.liq != null && Math.abs(r.liq - p.e) > 2.5 * Math.max(r.dist, r.profit != null ? Math.abs(p.t - p.e) : 0); if (r.liq != null && !far) P0.push(['l', r.liq, '#facc15', T('rk_n_l')]);
      var lo = Math.min.apply(null, P0.map(function (x) { return x[1]; })), hi = Math.max.apply(null, P0.map(function (x) { return x[1]; })), W0 = 460, X = function (v) { return 34 + (v - lo) / (hi - lo) * (W0 - 68); };
      function zone(a, b, c) { return '<rect x="' + Math.min(X(a), X(b)).toFixed(1) + '" y="27" width="' + Math.abs(X(a) - X(b)).toFixed(1) + '" height="12" fill="' + c + '"/>'; }
      return '<svg class="pm-rkla" viewBox="0 0 ' + W0 + ' ' + (r.liq != null && !far ? 74 : 61) + '" dir="ltr" role="img" aria-label="' + esc(P0.map(function (x) { return x[3] + ' ' + pxs(x[1]); }).join(', ')) + '">' + zone(p.s, p.e, 'rgba(255,90,77,.35)') + (r.profit != null ? zone(p.e, p.t, 'rgba(52,211,153,.35)') : '') + P0.map(function (x) { var up = x[0] !== 'l' && x[0] !== 'e', cx = X(x[1]); return '<path d="M' + cx.toFixed(1) + ' 22V' + (x[0] === 'l' ? 60 : 44) + '" stroke="' + x[2] + '" stroke-width="2"/><text x="' + cx.toFixed(1) + '" y="' + (up ? 15 : x[0] === 'l' ? 71 : 57) + '" text-anchor="' + (cx < 60 ? 'start' : cx > W0 - 60 ? 'end' : 'middle') + '" fill="' + x[2] + '">' + esc('\u2068' + x[3] + '\u2069 \u2066' + pxs(x[1]) + '\u2069') + '</text>'; }).join('') + '</svg>';
    }
    [['e', 'e'], ['s', 's'], ['t', 't']].forEach(function (x) {
      f[x[0]].input.addEventListener('input', function () {
        var t = f[x[0]].input.value.trim(), n = num(t), p = prices(), o = {}; if (x[0] === 't') o.t = t === '' ? 0 : n > 0 ? n : 0; else o[x[1]] = n > 0 ? n : null;
        /* the stop decides the side: typed above the entry, it is a short (never on the spot market) */
        if (x[0] === 's' && n > 0 && n !== p.e && ct !== 'spot') { var sd = n > p.e ? 'short' : 'long'; if (sd !== p.side) { o.side = sd; if (p.own.t && p.t > 0) o.t = null; } }
        setPx(o); fill();
      });
      f[x[0]].input.addEventListener('blur', function () { setTimeout(function () { if (f[x[0]].isConnected && !(num(f[x[0]].input.value) > 0)) fill(); }, 0); });
    });
    ['balance', 'risk', 'leverage', 'feePct', 'slip', 'mmrPct', 'hours', 'fundingPct', 'lot', 'step'].forEach(function (k) { if (f[k]) f[k].input.addEventListener('input', run); });
    function loadRate() { res.innerHTML = '<p class="pm-note">' + esc(T('loading')) + '</p>'; Promise.all([P.money.load(M.q), P.money.load(cur)].map(function (q) { return q.catch(function () { }); })).then(function () { if (left.isConnected) { rates(); fill(); } }); }
    W._live = function () { var n = market(); if (n.s !== M.s || !left.isConnected) return; var p = prices(), ch = n.last !== M.last; M.last = n.last; M.atr = n.atr; M.bars = n.bars; if (ch && !p.own.e) fill(); };
    shape(); if (more.open) askFund(); if (cur === M.q) { M.rate = RT = 1; fill(); } else { RT = NaN; fill(); loadRate(); }
  };
  function copy(t) {
    function old() { var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; (W || document.body).appendChild(a); a.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { } a.remove(); return ok; }
    function said(ok) { A.toast(T(ok ? 'rk_copied' : 'rk_copyNo')); } if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { said(true); }, function () { said(old()); }); else said(old());
  }

  /* ================================================================ the other pages: a few inputs, the answer in one sentence, a small picture */
  function page(body, fields, run, lead) {
    var g = h('<div class="pm-rkg"><div class="pm-rkl"><p class="pm-note"></p><div class="pm-rkgr"></div></div><div class="pm-rkr" aria-live="polite"></div></div>'), f = {}, res = $('.pm-rkr', g), gr = $('.pm-rkgr', g); $('p', g).textContent = lead; body.appendChild(g); W._live = null;
    fields.forEach(function (x) { var w = x.sel ? pick(x.k, T(x.l), x.sel, OLD[x.k] != null ? OLD[x.k] : x.d, function (v) { keep(x.k, v); go(); }) : field(x.k, T(x.l), OLD[x.k] != null ? OLD[x.k] : x.d); if (x.wide) w.classList.add('wide'); f[x.k] = w; if (!x.sel) w.input.addEventListener('input', function () { keep(x.k, w.input.value); go(); }); gr.appendChild(w); });
    function go() {
      var v = {}, ok = true; fields.forEach(function (x) { var i = f[x.k].input, t = i.value.trim(); if (x.sel) { v[x.k.split('.')[1]] = t; return; } var n = num(t), fine = x.opt && !t ? true : n >= x.min && n <= x.max; v[x.k.split('.')[1]] = t ? n : ''; f[x.k].say(fine ? '' : !t ? T('rk_need') : T('rk_e_range', { a: iso(nf(x.min, 4)), b: iso(nf(x.max, 0)) }), !fine && !!t); if (!fine) ok = false; });
      if (!ok) { res.innerHTML = '<div class="pm-rkwait">' + A.ic('shield') + '<p>' + esc(T('rk_wait')) + '</p></div>'; return; } run(v, res, f);
    }
    go(); return { f: f, go: go, left: $('.pm-rkl', g), set: function (k, v) { f[k].input.value = v; keep(k, String(v)); go(); } };
  }
  /* a small chart: L = [{ c: colour, p: [[x, y]…], fill }], marks = [[x, colour, text]]; always left to right */
  function mini(L, o) {
    var W0 = 460, H0 = 170, l = 6, r = 52, t = 12, b = 22, X0 = Infinity, X1 = -Infinity, Y0 = Infinity, Y1 = -Infinity; L.forEach(function (s) { s.p.concat(s.band || []).forEach(function (q) { if (isFinite(q[1])) { X0 = Math.min(X0, q[0]); X1 = Math.max(X1, q[0]); Y0 = Math.min(Y0, q[1]); Y1 = Math.max(Y1, q[1]); } }); });
    if (o.y0 != null) Y0 = Math.min(Y0, o.y0); if (o.y0 != null) Y1 = Math.max(Y1, o.y0); if (o.ymin != null) Y0 = Math.max(Y0, o.ymin); if (Y1 - Y0 < 1e-9) Y1 = Y0 + 1; function X(v) { return l + (v - X0) / (X1 - X0 || 1) * (W0 - l - r); } function Y(v) { return t + (Y1 - Math.max(Y0, v)) / (Y1 - Y0) * (H0 - t - b); }
    function path(p) { return p.filter(function (q) { return isFinite(q[1]); }).map(function (q, i) { return (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1); }).join(''); }
    var ys = [Y0, (Y0 + Y1) / 2, Y1]; if (o.y0 != null && o.y0 > Y0 && o.y0 < Y1) ys = [Y0, o.y0, Y1].filter(function (v) { return v === o.y0 || Math.abs(v - o.y0) > (Y1 - Y0) * 0.09; });
    return '<svg class="pm-rkv" viewBox="0 0 ' + W0 + ' ' + H0 + '" dir="ltr" role="img" aria-label="' + esc(o.say) + '">' + ys.map(function (v) { return '<path class="g" d="M' + l + ' ' + Y(v).toFixed(1) + 'H' + (W0 - r) + '"/><text x="' + (W0 - r + 6) + '" y="' + (Y(v) + 4).toFixed(1) + '">' + esc(o.fy(v)) + '</text>'; }).join('') + [X0, (X0 + X1) / 2, X1].map(function (v, i) { return '<text x="' + X(v).toFixed(1) + '" y="' + (H0 - 6) + '" text-anchor="' + ['start', 'middle', 'end'][i] + '">' + esc(o.fx(v)) + '</text>'; }).join('') +
      L.map(function (s) { return s.band ? '<path fill="' + s.c + '" d="' + path(s.p) + 'L' + s.band.slice().reverse().map(function (q) { return X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1); }).join('L') + 'Z"/>' : '<path fill="none" stroke="' + s.c + '" stroke-width="' + (s.w || 2) + '"' + (s.dash ? ' stroke-dasharray="4 4"' : '') + ' d="' + path(s.p) + '"/>'; }).join('') +
      (o.marks || []).map(function (m) { return '<path stroke="' + m[2] + '" stroke-dasharray="3 3" d="M' + X(m[0]).toFixed(1) + ' ' + t + 'V' + (H0 - b) + '"/><circle cx="' + X(m[0]).toFixed(1) + '" cy="' + Y(m[1]).toFixed(1) + '" r="4" fill="' + m[2] + '"/>'; }).join('') + '</svg><div class="pm-rkle">' + (o.legend || []).map(function (x) { return '<span><i style="background:' + x[0] + '"></i>' + esc(x[1]) + '</span>'; }).join('') + '</div>';
  }
  function p1(v) { return (v < 0 ? '−' : '') + nf(v, Math.abs(v) < 10 ? 1 : 0) + '%'; }
  function say(t) { return '<p class="pm-rkp">' + esc(t) + '</p>'; }

  /* ---- 2. several targets */
  PAGE.oco = function (body) {
    var p = prices(), d = p.side === 'long' ? 1 : -1, R0 = Math.abs(p.e - p.s), cur = R.cur && /^[A-Z]{3,5}$/.test(R.cur) ? R.cur : 'USDT', bal = acct('balance', 1000), g = h('<div class="pm-rkg"><div class="pm-rkl"><p class="pm-note"></p><div class="pm-rkgr three" data-a></div><div class="pm-rkoc"></div></div><div class="pm-rkr" aria-live="polite"></div></div>'), res = $('.pm-rkr', g), oc = $('.pm-rkoc', g), f = {}; W._live = null; body.appendChild(g); $('p', g).textContent = T('rk_ocoLead');
    var m = R.px[M.s] || {}, sv = m.o || {};
    f.entry = field('entry', T('rcEntry'), raw(p.e)); f.stop = field('stop', T('rcStop'), raw(p.s)); f.risk = field('orisk', T('rcRiskMoney'), sv.risk || +(cur === 'USDT' ? bal * acct('riskPct', 1) / 100 : (R.bal || 1000) * acct('riskPct', 1) / 100).toFixed(2), { unit: cl(cur) }); [f.entry, f.stop, f.risk].forEach(function (x) { $('[data-a]', g).appendChild(x); });
    [1, 2, 3].forEach(function (n) { var r = h('<div class="pm-rkgr two"></div>'), old = sv['p' + n], q = sv['q' + n]; f['p' + n] = field('p' + n, T('rcTp' + n), old != null ? old : raw(p.e + d * R0 * n)); f['q' + n] = field('q' + n, T('rcShare'), q != null ? q : [50, 30, 20][n - 1], { unit: '%' }); if (n > 1) f['p' + n].say(T('rk_tOpt')); r.appendChild(f['p' + n]); r.appendChild(f['q' + n]); oc.appendChild(r); });
    var be = pick('be', T('rcBEafter'), [['0', T('rcNo')], ['1', T('rcYes')]], sv.be != null ? sv.be : OLD['oco.be'] === '1' ? '1' : '0', run); oc.appendChild(be);
    function run() {
      var v = {}, o = {}; Object.keys(f).forEach(function (k) { o[k] = f[k].input.value.trim(); v[k] = num(o[k]); }); m = R.px[M.s] = R.px[M.s] || {}; m.o = { risk: o.risk, be: be.input.value }; [1, 2, 3].forEach(function (n) { m.o['p' + n] = o['p' + n]; m.o['q' + n] = o['q' + n]; }); m.at = Date.now(); save();
      var long = v.stop < v.entry, bad = false; function chk(k, ok, t, hint) { f[k].say(ok ? hint || '' : !o[k] ? T('rk_need') : t, !ok && !!o[k]); if (!ok) bad = true; }
      chk('entry', v.entry > 0, T('rk_e_pos')); chk('stop', v.stop > 0 && v.stop !== v.entry, T(v.stop === v.entry ? 'rk_e_same' : 'rk_e_pos'), T(long ? 'rcLong' : 'rcShort2')); chk('risk', v.risk > 0, T('rk_e_pos'));
      var tot = 0, prev = v.entry, Rr = Math.abs(v.entry - v.stop); [1, 2, 3].forEach(function (n) { var k = 'p' + n; if (!o[k]) { f[k].say(n > 1 ? T('rk_tOpt') : T('rk_need')); if (n === 1) bad = true; return; } var ok = v[k] > 0 && (long ? v[k] > prev : v[k] < prev); chk(k, ok, v[k] > 0 ? T(n > 1 && (long ? v[k] > v.entry : v[k] < v.entry) ? 'rk_e_next' : long ? 'rk_e_tUp' : 'rk_e_tDn') : T('rk_e_pos'), iso(nf(Math.abs(v[k] - v.entry) / Rr, 2) + 'R')); chk('q' + n, v['q' + n] > 0 && v['q' + n] <= 100, T('rk_e_share')); if (v[k] > 0) prev = v[k]; tot += v['q' + n] > 0 ? v['q' + n] : 0; });
      if (bad) { res.innerHTML = '<div class="pm-rkwait">' + A.ic('shield') + '<p>' + esc(T('rk_wait')) + '</p></div>'; return; }
      if (Math.abs(tot - 100) > 0.01) { res.innerHTML = warn(T('rk_e_tot', { n: iso(nf(tot, 2) + '%') })); return; }
      var r = C.oco({ entry: v.entry, stop: v.stop, risk: v.risk, breakeven: be.input.value === '1', targets: [1, 2, 3].map(function (n) { return { price: o['p' + n] ? v['p' + n] : '', pct: v['q' + n] }; }) }); if (r.err) { res.innerHTML = warn(T('rk_wait')); return; }
      var mx = Math.max(1, r.best); res.innerHTML = say(T('rk_ocoSay', { b: monT(r.best * v.risk, cur), r: iso(nf(r.best, 2) + 'R'), l: monT(v.risk, cur) })) + '<div class="pm-rkba">' + r.rows.map(function (x) { return '<div><span>' + esc(x.hit === 0 ? T('rcO_stop') : x.all ? T('rcO_all') : T('rcO_then', { n: x.hit })) + '</span><i><u class="' + (x.r >= 0 ? 'up' : 'dn') + '" style="width:' + (Math.abs(x.r) / mx * 100).toFixed(1) + '%"></u></i><b>' + bd(sign(x.r, nf(x.r, 2)) + nf(x.r, 2) + 'R', x.r > 1e-9 ? 'up' : x.r < -1e-9 ? 'dn' : '') + '</b><b>' + money(x.money, cur, x.money > 1e-9 ? 'up' : x.money < -1e-9 ? 'dn' : '') + '</b></div>'; }).join('') + '</div><p class="pm-note">' + esc(T('rcOcoPlan')) + '</p>' + how([[T('rk_f_r'), 'R = |entry − stop| = ' + (+r.R.toPrecision(7))], [T('rk_f_oco'), 'Σ share × |target − entry| ÷ R − share left × 1R']]);
    }
    Object.keys(f).forEach(function (k) { f[k].input.addEventListener('input', run); }); run();
  };

  /* ---- 3. is there an edge, and how much of the account it deserves */
  PAGE.edge = function (body) {
    ['winPct', 'rr'].forEach(function (k) { if (OLD['ed.' + k] == null) OLD['ed.' + k] = OLD['ev.' + k] != null ? OLD['ev.' + k] : OLD['ke.' + k]; });
    var pg = page(body, [{ k: 'ed.winPct', l: 'rcWin', d: 45, min: 0, max: 100 }, { k: 'ed.rr', l: 'rcRRin', d: 2, min: 0.01, max: 1000 }, { k: 'ed.n', l: 'rcTrades', d: 100, min: 1, max: 100000 }], function (v, res) {
      var e = C.expectancy(v), k = C.kelly(v), top = Math.min(0.99, Math.max(0.1, k.full / 100 * 2.4)), L = []; for (var i = 0; i <= 80; i++) { var f = top * i / 80; L.push([f * 100, (Math.exp(C.growth(v.winPct, v.rr, f)) - 1) * 100]); }
      function G(f) { return (Math.exp(C.growth(v.winPct, v.rr, f / 100)) - 1) * 100; }
      res.innerHTML = say(T(e.ev > 1e-9 ? 'rk_evUp' : e.ev < -1e-9 ? 'rk_evDn' : 'rk_ev0', { r: iso(nf(e.ev, 2) + 'R'), n: iso(nf(v.n, 0)), t: iso(sign(e.ev, nf(e.ev * v.n, 1)) + nf(e.ev * v.n, 1) + 'R'), b: iso(nf(e.breakevenWin, 1) + '%') })) + '<div class="pm-btg pm-rkcards">' + card(T('rcEV'), bd(sign(e.ev, nf(e.ev, 3)) + nf(e.ev, 3) + 'R', e.ev > 0 ? 'up' : e.ev < 0 ? 'dn' : '')) + card(T('rcBEwin'), pc(e.breakevenWin, 1, 1)) + card(T('rcPF'), bd(e.profitFactor === Infinity ? '∞' : nf(e.profitFactor, 2))) + (k.edge ? card(T('rcKfull'), pc(k.full, 2, 1)) + card(T('rcKhalf'), pc(k.half, 2, 1)) + card(T('rcKq'), pc(k.quarter, 2, 1)) : '') + '</div>' +
        (k.edge ? '<h4>' + esc(T('rk_kTitle')) + '</h4>' + mini([{ c: '#f7931a', p: L }], { y0: 0, ymin: -Math.max(0.2, G(k.full)), fx: p1, fy: function (x) { return (x < 0 ? '−' : '') + nf(x, 2) + '%'; }, marks: [[k.full, G(k.full), '#facc15'], [k.half, G(k.half), '#34d399']], legend: [['#facc15', T('rcKfull')], ['#34d399', T('rcKhalf')]], say: T('rk_kTitle') }) + '<p class="pm-note">' + esc(T('rk_kWhy')) + '</p>' : warn(T('rk_noEdge'))) + how([['EV', 'p × RR − (1 − p)'], [T('rcBEwin'), '1 ÷ (1 + RR)'], ['Kelly', 'p − (1 − p) ÷ RR']]);
    }, T('rk_edgeLead'));
    /* the visitor's own results, when the journal holds enough of them */
    if (P.djStats && P.djClean) { var J = P.djClean(S.get('ek_pro_dj', []), A.SYM_RE).filter(function (x) { return typeof x.r === 'number'; }), w = J.filter(function (x) { return x.r > 0; }), l = J.filter(function (x) { return x.r < 0; }); if (J.length >= 5 && w.length && l.length) { var av = function (a) { return a.reduce(function (s, x) { return s + Math.abs(x.r); }, 0) / a.length; }, b = h('<button type="button" class="pm-btn sm"></button>'); b.textContent = T('rk_mine', { n: J.length }); b.onclick = function () { pg.set('ed.winPct', +(w.length / J.length * 100).toFixed(1)); pg.set('ed.rr', +(av(w) / av(l)).toFixed(2)); }; pg.left.appendChild(b); } }
  };

  /* ---- 4. a fall and the way back */
  PAGE.dd = function (body) {
    page(body, [{ k: 'dd.ddPct', l: 'rcDD', d: 20, min: 0.01, max: 99.99, wide: 1 }, { k: 'dd.riskPct', l: 'rcRisk', d: 1, min: 0.01, max: 99 }, { k: 'dd.losses', l: 'rcLosses', d: 10, min: 1, max: 1000 }, { k: 'dd.win', l: 'rcWin', d: 45, min: 0, max: 100 }, { k: 'dd.n', l: 'rcTrades', d: 100, min: 1, max: 20000 }], function (v, res) {
      v.losses = Math.floor(v.losses); v.n = Math.floor(v.n); var r = C.drawdown(v), L = [], hi = Math.min(95, Math.max(50, v.ddPct * 1.35)); for (var i = 0; i <= 80; i++) { var d = hi * i / 80; L.push([d, d / (100 - d) * 100]); } var run = C.runs(100 - v.win, v.losses, v.n);
      res.innerHTML = say(T('rk_ddSay', { d: iso(nf(v.ddPct, 2) + '%'), g: iso(nf(r.recover, 1) + '%') })) + mini([{ c: '#ff5a4d', p: L }], { y0: 0, fx: p1, fy: p1, marks: v.ddPct <= hi ? [[v.ddPct, r.recover, '#f7931a']] : [], legend: [['#ff5a4d', T('rcRecover')]], say: T('rcRecover') }) + say(T('rk_streakSay', { n: iso(String(v.losses)), r: iso(nf(v.riskPct, 2) + '%'), d: iso(nf(r.afterStreak, 1) + '%'), g: iso(nf(r.streakRecover, 1) + '%') })) +
        '<div class="pm-btg pm-rkcards">' + card(T('rcRecover'), pc(r.recover, 2)) + card(T('rcStreak'), pc(-r.afterStreak, 2)) + card(T('rcStreakRec'), pc(r.streakRecover, 2)) + card(T('rk_runP'), run == null ? bd('—') : bd((run > 0 && run < 0.1 ? '< 0.1' : nf(run, 1)) + '%'), esc(T('rk_runFor', { n: iso(nf(v.n, 0)), k: iso(String(v.losses)) }))) + '</div>' + how([[T('rcRecover'), 'd ÷ (1 − d)'], [T('rcStreak'), '1 − (1 − r)ⁿ'], [T('rk_runP'), 's₀ ← Σ sⱼ × win,  sⱼ₊₁ ← sⱼ × loss']]);
    }, T('rk_ddLead'));
  };

  /* ---- 5. the chance of a deep fall */
  PAGE.ruin = function (body) {
    page(body, [{ k: 'ru.winPct', l: 'rcWin', d: 45, min: 0, max: 100 }, { k: 'ru.rr', l: 'rcRRin', d: 2, min: 0.01, max: 1000 }, { k: 'ru.riskPct', l: 'rcRisk', d: 2, min: 0.01, max: 99 }, { k: 'ru.ddPct', l: 'rk_ddLimit', d: 30, min: 1, max: 99 }, { k: 'ru.trades', l: 'rcTrades', d: 200, min: 1, max: 5000 }], function (v, res) {
      v.fan = 1; v.paths = v.trades > 1000 ? 1500 : 4000; var r = C.ruin(v); if (r.err) { res.innerHTML = warn(T('rk_wait')); return; } function q(i) { return [[0, 0]].concat(r.fan.map(function (x) { return [x.n, x.q[i]]; })); }
      res.innerHTML = say(T('rk_ruinSay', { p: iso(nf(r.prob, r.prob < 10 ? 1 : 0) + '%'), n: iso(nf(v.trades, 0)), d: iso(nf(v.ddPct, 1) + '%'), m: iso(sign(r.median, nf(r.median, 0)) + nf(r.median, 0) + '%') })) + '<div class="pm-rkbar" role="img" aria-label="' + esc(nf(r.prob, 1) + '%') + '"><i style="width:' + r.prob.toFixed(1) + '%"></i></div>' + mini([{ c: 'rgba(56,189,248,.14)', p: q(0), band: q(4) }, { c: 'rgba(56,189,248,.26)', p: q(1), band: q(3) }, { c: '#38bdf8', p: q(2) }], { y0: 0, fx: function (x) { return nf(x, 0); }, fy: function (x) { return (x < 0 ? '−' : '+') + nf(x, 0) + '%'; }, legend: [['#38bdf8', T('rcMedian')], ['rgba(56,189,248,.45)', T('rk_half')], ['rgba(56,189,248,.22)', T('rk_most')]], say: T('rcMedian') }) +
        '<div class="pm-btg pm-rkcards">' + card(T('rcRuinP'), pc(r.prob, 1, 1)) + card(T('rcMedian'), pc(r.median, 1)) + card(T('rk_low'), pc(r.low, 1)) + card(T('rk_high'), pc(r.high, 1)) + '</div><p class="pm-note">' + esc(T('rcSim', { n: iso(nf(r.paths, 0)) })) + '</p>';
    }, T('rk_ruinLead'));
  };

  /* ---- 6. compounding */
  PAGE.comp = function (body) {
    page(body, [{ k: 'co.start', l: 'rcStart', d: 1000, min: 0, max: 1e15 }, { k: 'co.ratePct', l: 'rcRate', d: 5, min: -99, max: 1000 }, { k: 'co.periods', l: 'rcPeriods', d: 12, min: 1, max: 1200 }, { k: 'co.add', l: 'rcAdd', d: 0, min: -1e12, max: 1e12 }], function (v, res) {
      v.periods = Math.floor(v.periods); var r = C.compound(v); if (r.err) { res.innerHTML = warn(T('rk_wait')); return; } function n0(x) { var a = Math.abs(x); return (x < 0 ? '−' : '') + (a >= 1e12 ? x.toExponential(2).replace('-', '') : nf(x, a >= 1000 ? 0 : 2)); } function s1(x) { return P.fmtV ? P.fmtV(x) : n0(x); }
      res.innerHTML = say(T('rk_coSay', { n: iso(String(v.periods)), f: iso(n0(r.final)), p: iso(n0(r.paidIn)) })) + mini([{ c: '#34d399', p: r.curve.map(function (y, i) { return [i, y]; }) }, { c: '#9a9a94', dash: 1, w: 1.5, p: r.curve.map(function (y, i) { return [i, v.start + (v.add || 0) * i]; }) }], { fx: function (x) { return nf(x, 0); }, fy: s1, legend: [['#34d399', T('rcFinal')], ['#9a9a94', T('rcPaid')]], say: T('rcFinal') }) +
        '<div class="pm-btg pm-rkcards">' + card(T('rcFinal'), bd(n0(r.final))) + card(T('rcPaid'), bd(n0(r.paidIn))) + card(T('rcGain'), bd(sign(r.gain, nf(r.gain, 2)) + n0(Math.abs(r.gain)), r.gain > 0 ? 'up' : r.gain < 0 ? 'dn' : '')) + '</div>' + warn(T('rk_coWarn')) + how([['B(n)', 'P × (1 + r)ⁿ + c × ((1 + r)ⁿ − 1) ÷ r']]);
    }, T('rk_coLead'));
  };
})();
