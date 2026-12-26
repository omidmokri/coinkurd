/* Author: Omid Dabbaghchi Mokri. entekhab.net — /market/ the optimizer of the Strategy Tester (stester.js).
   It tries every combination of a strategy's inputs in the chosen ranges, with the strategy's own account (capital, order
   size, commission, stops) and on the tester's own dates. Searching always finds something that looks good on the candles it
   searched, so the search sees only the first 70 % of them; every setting is then run on the last 30 %, which it never saw,
   and both results stand side by side. «Use» puts a setting on the chart. */
(function () {
  'use strict';
  var P = window.PRO, A = P && P.app; if (!A || !P.bt) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$, KEY = 'ek_pro_btst', PART = 0.7, MINT = 5;
  var RANK = { net: function (s) { return s.netPct; }, pf: function (s) { return s.pf === Infinity ? 1e9 : s.pf; }, sharpe: function (s) { return s.sharpe == null ? -1e9 : s.sharpe; }, win: function (s) { return s.win; }, dd: function (s) { return -s.ddPct; } };
  function N(t, cls) { return '<bdi dir="ltr" class="pm-num ' + (cls || '') + '">' + t + '</bdi>'; }
  function D(t) { return '\u2068' + A.fmtD(t, 'date') + '\u2069'; }
  function ud(v) { return v > 0 ? 'up' : v < 0 ? 'dn' : ''; }
  function sig(v) { return +(+v).toPrecision(v % 1 ? 3 : 8); }

  P.btOpt = function (R, S, name, use) {
    var ks = Object.keys(S.p || {}), sym = R.cell.cfg.sym, sec = R.cell.tfSec(), last = P.store.get(KEY, {}) || {}, rr = last.rr || {}, n = R.bars.length, cutI = Math.floor(n * PART), stop = false;
    if (!ks.length) { A.toast(T('btNoParams')); return; }
    if (n < 100) { A.toast(T('bk_optShort', { n: A.loc(100) })); return; }
    var cap = Math.max(20, Math.min(1500, Math.floor(6e6 / R.all.length))), fl = function (k) { return P.btFloat[k] || S.script; }, lab = function (k) { return S.labels && S.labels[k] || T('p_' + k); };
    var saved = rr[R.id] || (last.id === R.id && last.r) || {}, box = h('<div class="pm-bko"></div>');
    /* ranges around the setting in use, with as many steps as the limit allows for this many inputs */
    function def(k) {
      var v = R.q[k] || S.p[k] || 1, per = Math.max(2, Math.min(9, Math.floor(Math.pow(cap, 1 / ks.length)))), lo = v / 2, hi = v * 2;
      if (k === 'lo') { lo = 15; hi = 40; } if (k === 'hi') { lo = 60; hi = 85; }
      if (fl(k)) return { from: sig(lo), to: sig(hi), step: sig((hi - lo) / (per - 1)) };
      lo = Math.max(2, Math.round(lo)); hi = Math.max(lo + 2, Math.round(hi)); return { from: lo, to: hi, step: Math.max(1, Math.ceil((hi - lo) / (per - 1))) };
    }
    function form(rank) {
      var f = h('<form class="pm-iset" novalidate><p class="pm-note"></p><div class="pm-bkor"></div><label class="pm-field"><span></span><select class="pm-in" name="rank"></select></label><p class="pm-note pm-btcnt" role="status"></p><div class="pm-row"><button class="pm-btn pri" type="submit"></button><button class="pm-btn" type="button" data-r></button></div></form>');
      $('p', f).textContent = T('bk_optLine'); var g = $('.pm-bkor', f), cnt = $('.pm-btcnt', f), se = $('[name="rank"]', f), go = $('[type="submit"]', f);
      g.innerHTML = '<span></span>' + ['from', 'to', 'step'].map(function (x) { return '<small>' + esc(T('rg_' + x)) + '</small>'; }).join('');
      ks.forEach(function (k) {
        var r = saved[k] || def(k), l = h('<span><b></b><small></small></span>'); $('b', l).textContent = lab(k); $('small', l).innerHTML = esc(T('bk_nowV')) + ' ' + N(R.q[k]); g.appendChild(l);
        ['from', 'to', 'step'].forEach(function (x) { var w = h('<div></div>'), i = P.bt.field(w, '', k + '_' + x, r[x]), fix = i.oninput; i.setAttribute('aria-label', lab(k) + ' ' + T('rg_' + x)); i.oninput = function () { fix.call(i); count(); }; g.appendChild(i); });
      });
      $('.pm-field span', f).textContent = T('btRankBy'); ['net', 'pf', 'sharpe', 'win', 'dd'].forEach(function (k) { se.appendChild(new Option(T('rk_' + k), k)); }); se.value = RANK[rank || last.rank] ? rank || last.rank : 'net';
      go.textContent = T('optRun'); $('[data-r]', f).textContent = T('bk_def');
      function ranges() { var o = {}, bad = false; ks.forEach(function (k) { var r = {}; ['from', 'to', 'step'].forEach(function (x) { var v = $('[name="' + k + '_' + x + '"]', f).value; r[x] = v === '' ? NaN : +v; if (!isFinite(r[x])) bad = true; }); if (r.to < r.from || r.to > r.from && !(r.step > 0)) bad = true; o[k] = r; }); return bad ? null : o; }
      function many(r) { return ks.reduce(function (m, k) { return m * (r[k].to > r[k].from ? Math.floor((r[k].to - r[k].from) / r[k].step + 1e-9) + 1 : 1); }, 1); }
      function count() {
        var r = ranges(), m = r ? many(r) : 0, c = r && m <= 50000 ? P.btGrid(r, S).length : m; go.disabled = !r || !c || c > cap;
        cnt.textContent = !r ? T('bk_optBad') : c > cap ? T('bk_optMany', { n: A.loc(c), m: A.loc(cap) }) : T('bk_optN', { n: A.loc(c), m: A.loc(cap) }); cnt.classList.toggle('dn', go.disabled); return r;
      }
      $('[data-r]', f).onclick = function () { saved = {}; delete rr[R.id]; P.store.set(KEY, { rr: rr, rank: se.value }); form(se.value); };
      f.onsubmit = function (e) { e.preventDefault(); var r = count(); if (!r || go.disabled) return; saved = rr[R.id] = r; P.store.set(KEY, { rr: rr, rank: se.value }); search(P.btGrid(r, S), se.value); };
      box.innerHTML = ''; box.appendChild(f); count();
    }
    var t1 = R.bars[cutI - 1].t, t2 = R.bars[cutI].t, A1 = R.bars.slice(0, cutI), B1 = R.bars.slice(cutI);
    function one(q) {
      var pre = S.sig(R.all, q, R.ctx), run = function (from, to, bars) { return P.bt.stats(P.btRun(sym, R.all, S, q, R.cfg, { pre: pre, from: from, to: to }), bars, sec, true); };
      return { q: q, a: run(R.ctx.from, t1, A1), b: run(t2, R.ctx.to, B1) };
    }
    function search(combos, rank) {
      var w = h('<div class="pm-bkpr"><p class="pm-note" role="status"></p><progress max="1" value="0"></progress><div class="pm-row"><button type="button" class="pm-btn"></button></div></div>'), i = 0, out = [], p = $('p', w), bar = $('progress', w); stop = false;
      $('button', w).textContent = T('bk_stop'); $('button', w).onclick = function () { stop = true; }; box.innerHTML = ''; box.appendChild(w);
      (function chunk() {
        if (!box.isConnected) return;                       /* the window was closed */
        var until = Date.now() + 40; while (i < combos.length && Date.now() < until) { out.push(one(combos[i])); i++; }
        p.textContent = T('optProg', { i: A.loc(i), n: A.loc(combos.length) }); bar.value = i / combos.length;
        if (i < combos.length && !stop) setTimeout(chunk, 0); else results(out, rank, combos.length);
      })();
    }
    function results(rows, rank, all) {
      var M = RANK[rank], me = one(R.q), pct = P.bt.pct; rows = rows.slice().sort(function (x, y) { var ex = x.a.n >= MINT, ey = y.a.n >= MINT; return ex !== ey ? (ex ? -1 : 1) : M(y.a) - M(x.a); });
      var top = rows.slice(0, 30), best = rows.slice(0, 10).filter(function (r) { return r.a.n >= MINT; }), good = best.filter(function (r) { return r.b.netPct > 0; }).length, pos = rows.filter(function (r) { return r.a.netPct > 0; }).length;
      var holdB = B1[0].o > 0 ? (B1[B1.length - 1].c / B1[0].o - 1) * 100 : 0, pf = function (s) { return s.n ? s.pf === Infinity ? '∞' : s.pf.toFixed(2) : '—'; };
      var line = function (r, no, now) {
        return '<tr' + (now ? ' class="pm-bknow"' : ' data-j="' + (no - 1) + '"') + '><td>' + (now ? esc(T('bk_onChart')) : N(no)) + '</td>' + ks.map(function (k) { return '<td>' + N(r.q[k]) + '</td>'; }).join('') + '<td>' + N(pct(r.a.netPct), ud(r.a.netPct)) + '</td><td>' + N(r.a.n) + '</td><td>' + N(pf(r.a)) + '</td><td>' + N(r.a.ddPct.toFixed(1) + '%') +
          '</td><td class="pm-bkb">' + N(pct(r.b.netPct), ud(r.b.netPct)) + '</td><td>' + N(r.b.n) + '</td><td>' + N(r.b.ddPct.toFixed(1) + '%') + '</td><td>' + (now ? '' : '<button type="button" class="pm-btn sm" data-u="' + (no - 1) + '">' + esc(T('bk_use')) + '</button>') + '</td></tr>';
      };
      var w = h('<div class="pm-bkres"><p class="pm-bkv"></p><p class="pm-note"></p><div class="pm-tw"><table class="pm-tbl pm-bkot"><thead><tr><th rowspan="2">#</th>' + ks.map(function (k) { return '<th rowspan="2">' + esc(lab(k)) + '</th>'; }).join('') + '<th colspan="4">' + esc(T('bk_partA')) + '</th><th colspan="3" class="pm-bkb">' + esc(T('bk_partB')) + '</th><th rowspan="2"></th></tr><tr><th>' + esc(T('btNetPct')) + '</th><th>' + esc(T('btTrades')) + '</th><th>' + esc(T('btPF')) + '</th><th>' + esc(T('btDD')) + '</th><th class="pm-bkb">' + esc(T('btNetPct')) + '</th><th>' + esc(T('btTrades')) + '</th><th>' + esc(T('btDD')) + '</th></tr></thead><tbody>' +
        line(me, 0, true) + top.map(function (r, j) { return line(r, j + 1); }).join('') + '</tbody></table></div><p class="pm-note"></p><div class="pm-row"><button type="button" class="pm-btn"></button></div></div>');
      var v = $('.pm-bkv', w), nt = $$('.pm-note', w); v.classList.toggle('warn', !best.length || good < best.length / 2);
      v.textContent = best.length ? T(good < best.length / 2 ? 'bk_vBad' : 'bk_vOk', { k: A.loc(good), n: A.loc(best.length) }) : T('bk_vFew', { n: A.loc(MINT) });
      nt[0].textContent = T('bk_optDone', { n: A.loc(rows.length), m: A.loc(all), p: A.loc(pos), a: D(A1[0].t), b: D(t1), c: D(t2), d: D(B1[B1.length - 1].t), h: '\u2066' + pct(holdB) + '\u2069' });
      nt[1].textContent = T('bk_optNote');
      $$('[data-u]', w).forEach(function (b) { b.onclick = function () { var r = top[+b.getAttribute('data-u')]; A.closeModal(); use(r.q); }; });
      $('.pm-row button', w).textContent = T('bk_optBack'); $('.pm-row button', w).onclick = function () { form(rank); };
      box.innerHTML = ''; box.appendChild(w);
      P.btOptLast = { rows: rows, cutT: t1 };
    }
    form();
    A.modal(T('st_opt') + ' — ' + name, box, { wide: true, nofocus: true, onclose: function () { stop = true; } });
  };
})();
