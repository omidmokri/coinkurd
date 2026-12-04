/* entekhab.net — /market/ blind challenge: a random coin and a random stretch of its past from the site's own price
   store (Binance's real closed candles), with the name, the dates and the price level hidden. Prices become an index
   (the start candle closes at 100), so a percent move is exactly the real one. Trade it bar by bar with the replay's
   practice account, then the reveal shows what it was, your result against simply holding, and your record so far.
   Nothing here places an order. */
(function () {
  'use strict';
  var P = window.PRO, A = P && P.app; if (!A || !P._replay) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$;
  var KEY = 'ek_pro_blind', WEEK = 604800, FAKE = 946857600;          /* Monday 3 Jan 2000: the hidden clock starts near here */
  var BASES = { '1h': 1, '4h': 1, '1d': 1, '1w': 1 }, CTX = 300;      /* candles shown before the start */
  var B = P.blind = {};
  function hist() { var a = P.store.get(KEY, []); return Array.isArray(a) ? a : []; }
  function lenFor(base) { return base === '1w' ? 52 : base === '1d' ? 90 : 120; }

  B.start = function (cell) {
    if (B.busy) return; B.busy = true;
    var tf = P.parseTF(cell.cfg.tf), base = tf && tf.ratio === 1 && BASES[tf.base] ? tf.base : '4h', sec = P.parseTF(base).sec, n = lenFor(base);
    A.toast(T('blLoading'));
    P.getJSON('/data/ohlc/index.json?v=' + Math.floor(Date.now() / 6e5), 15000).then(function (ix) {
      var S = ix && ix.s || {}, pool = Object.keys(S).filter(function (s) { var e = S[s][base]; return e && e[2] >= n + 160; });
      if (!pool.length) throw new Error('empty');
      var sym = pool[Math.floor(Math.random() * pool.length)], e = S[sym][base];
      var lo = e[0] + 150 * sec, hi = e[1] - (n + 2) * sec, t0 = lo + Math.floor(Math.random() * Math.max(1, (hi - lo) / sec)) * sec;
      return P.storeRows(sym, base, CTX + n + 4, t0 + (n + 2) * sec).then(function (r) { return { sym: sym, rows: r.rows, t0: t0 }; });
    }).then(function (o) {
      B.busy = false;
      var rows = o.rows, i = 0; while (i < rows.length - 1 && rows[i + 1].t <= o.t0) i++;
      if (i < 60 || rows.length - 1 - i < n) throw new Error('short');
      rows = rows.slice(Math.max(0, i - CTX), i + n + 1); i = Math.min(i, CTX);
      var k = 100 / rows[i].c, off = Math.ceil((rows[i].t - FAKE) / WEEK) * WEEK;
      var norm = rows.map(function (b) { var x = { t: b.t - off, o: b.o * k, h: b.h * k, l: b.l * k, c: b.c * k, v: b.v }; if (b.tb != null) x.tb = b.tb; return x; });
      P._replay.stop(cell, true);
      var ch = cell.chart, op = ch.options();
      cell.blind = { sym: o.sym, base: base, sec: sec, i0: i, n: n, k: k, off: off, real: rows, done: false,
        opt: { ts: op.timeScale.visible !== false, vl: !op.crosshair || !op.crosshair.vertLine || op.crosshair.vertLine.labelVisible !== false } };
      cell.tfSec = function () { return sec; };
      cell.prec = function () { return 2; };
      ch.applyOptions({ timeScale: { visible: false }, crosshair: { vertLine: { labelVisible: false } } });
      cell.el.classList.add('pm-blind');
      cell.bars = norm; cell.applyPrec(); if (A.wm) A.wm(cell); if (A.paintTop) A.paintTop();
      P._replay.begin(cell, norm, i, false);
      var R = cell.replay; if (R && R.acct) R.acct.sym = '?';
      A.toast(T('blGo', { n: n }));
    }).catch(function () { B.busy = false; A.toast(T('blNoData')); });
  };

  /* the chart goes back to what it was; replay.js puts the live candles back */
  B.end = function (cell) {
    var b = cell.blind; if (!b) return;
    delete cell.tfSec; delete cell.prec;
    try { cell.chart.applyOptions({ timeScale: { visible: b.opt.ts }, crosshair: { vertLine: { labelVisible: b.opt.vl } } }); } catch (e) { }
    cell.el.classList.remove('pm-blind'); cell.blind = null;
  };

  B.finish = function (cell) {
    var R = cell.replay, b = cell.blind; if (!R || !b || b.done) return;
    if (R.acct && R.acct.pos) P.bt.market(cell, 0);                   /* an open trade closes at the last price shown */
    if (R.acct && R.acct.orders.length) P.bt.cancelAll(cell);
    b.done = true;
    var j = Math.max(b.i0, Math.min(R.i, b.real.length - 1)), ac = R.acct, px = cell.bars[R.i].c;
    var ret = ac ? (ac.equity(px) / ac.start - 1) * 100 : 0, hold = (b.real[j].c / b.real[b.i0].c - 1) * 100;
    var tr = ac ? ac.trades : [], wins = tr.filter(function (t) { return t.pnl > 0; }).length;
    var rec = { s: b.sym, tf: b.base, t0: b.real[b.i0].t, t1: b.real[j].t, r: +ret.toFixed(2), h: +hold.toFixed(2), n: tr.length, w: wins, bars: j - b.i0, at: Date.now() };
    var all = hist(); all.unshift(rec); P.store.set(KEY, all.slice(0, 50));
    reveal(cell, rec, all);
  };

  function fp(sym, v) { return P.fmt(v, P.precFor ? P.precFor(sym, v) : P.prec(v)); }
  function pc(v) { return (v >= 0 ? '+' : '') + v.toFixed(2) + '%'; }
  function reveal(cell, r, all) {
    var b = cell.blind, sym = r.s, d = r.r - r.h;
    var played = all.length, avg = all.reduce(function (s, x) { return s + x.r; }, 0) / played, beat = all.filter(function (x) { return x.r > x.h; }).length;
    var verdict = !r.n ? T('blNone', { h: pc(r.h) }) : d > 0.005 ? T('blBeat', { d: d.toFixed(2) }) : d < -0.005 ? T('blLost', { d: (-d).toFixed(2) }) : T('blTie');
    var f = h('<div class="pm-blr"></div>');
    f.innerHTML = '<div class="pm-blhead"><img src="' + esc(P.logo(sym)) + '" alt="" width="34" height="34" onerror="this.style.visibility=\'hidden\'"><div><b>' + esc(T('blWas', { s: P.pair(sym) })) + '</b>' +
      '<small>' + esc(A.fmtD(r.t0, 'date')) + ' → ' + esc(A.fmtD(r.t1, 'date')) + ' · ' + esc(A.tfLabel(r.tf)) + '</small>' +
      '<small>' + esc(T('blPx', { a: fp(sym, b.real[b.i0].c), b: fp(sym, b.real[b.i0 + r.bars].c) })) + '</small></div></div>' +
      '<div class="pm-blcmp"><div><span>' + esc(T('blYou')) + '</span><b class="pm-num ' + (r.r >= 0 ? 'up' : 'dn') + '">' + pc(r.r) + '</b></div>' +
      '<div><span>' + esc(T('blHold')) + '</span><b class="pm-num ' + (r.h >= 0 ? 'up' : 'dn') + '">' + pc(r.h) + '</b></div>' +
      '<div><span>' + esc(T('trades')) + '</span><b class="pm-num">' + r.n + (r.n ? ' · ' + Math.round(r.w / r.n * 100) + '%' : '') + '</b></div></div>' +
      '<p class="pm-blv">' + esc(verdict) + '</p>' +
      '<p class="pm-blrec">' + esc(T('blRec', { g: played, a: pc(avg), w: beat })) + '</p>' +
      '<p class="pm-note">' + esc(T('blNote')) + '</p>' +
      '<div class="pm-row"><button type="button" class="pm-btn pri" data-a="again">🙈 ' + esc(T('blAgain')) + '</button><button type="button" class="pm-btn" data-a="stay">' + esc(T('blStay')) + '</button><button type="button" class="pm-btn" data-a="done">' + esc(T('blDone')) + '</button></div>';
    var next = 'done';
    f.querySelector('[data-a="again"]').onclick = function () { next = 'again'; A.closeModal(); };
    f.querySelector('[data-a="stay"]').onclick = function () { next = 'stay'; A.closeModal(); };
    f.querySelector('[data-a="done"]').onclick = function () { next = 'done'; A.closeModal(); };
    A.modal(T('blind'), f, { onclose: function () {
      if (next === 'again') B.start(cell);
      else if (next === 'stay') showReal(cell);
      else P._replay.stop(cell);
    } });
  }
  /* look back at the stretch with its real name and prices: the chart opens on that coin at that date */
  function showReal(cell) {
    var b = cell.blind; if (!b) return;
    var sym = b.sym, base = b.base, t = b.real[b.i0].t;
    P._replay.stop(cell, true); A.setActive(cell.i);
    if (cell.cfg.sym !== sym) { var tf0 = cell.cfg.tf; cell.cfg.tf = base; cell.pendingGo = t; cell.setSym(sym); if (cell.cfg.sym !== sym) { cell.cfg.tf = tf0; cell.pendingGo = null; } }
    else if (cell.cfg.tf !== base) { cell.pendingGo = t; cell.setTF(base); }
    else A.goDate(cell, t);
  }
})();
