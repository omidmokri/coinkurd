/* entekhab.net — /market/ trade decision journal: write down each decision when you make it (enter, skip, exit or
   adjust), with the setup, how you felt, how sure you were and whether it follows your plan. Later add the result in R
   and a line of review. The journal then shows which moods, setups and habits cost you. Kept in this browser only;
   nothing is sent anywhere and nothing places an order. P.djStats is pure (tests/test_pro_journal.js). */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {};
  var ACTS = ['enter', 'skip', 'exit', 'adjust'], SETUPS = ['breakout', 'pullback', 'trend', 'range', 'reversal', 'news', 'other'],
    MOODS = ['calm', 'confident', 'fomo', 'fear', 'revenge', 'bored', 'tired'], PLANS = ['y', 'n', '-'];
  P.DJ = { ACTS: ACTS, SETUPS: SETUPS, MOODS: MOODS, PLANS: PLANS };

  /* entries read back from storage or a file: only well-formed ones */
  P.djClean = function (L, symRe) {
    if (!Array.isArray(L)) return [];
    return L.filter(function (e) { return e && typeof e === 'object' && typeof e.sym === 'string' && (!symRe || symRe.test(e.sym)) && ACTS.indexOf(e.act) >= 0 && isFinite(e.at); }).slice(0, 500).map(function (e) {
      var q = { id: String(e.id || '').slice(0, 40) || String(Math.random()).slice(2, 12), at: +e.at, sym: e.sym, tf: String(e.tf || '').slice(0, 8), act: e.act,
        side: e.side === 'long' || e.side === 'short' ? e.side : '', px: isFinite(e.px) && +e.px > 0 ? +e.px : null,
        setup: SETUPS.indexOf(e.setup) >= 0 ? e.setup : '', mood: MOODS.indexOf(e.mood) >= 0 ? e.mood : '', conf: isFinite(e.conf) && e.conf >= 0 && e.conf <= 100 ? +e.conf : null,
        plan: PLANS.indexOf(e.plan) >= 0 ? e.plan : '', why: String(e.why || '').slice(0, 280), rev: String(e.rev || '').slice(0, 200) };
      if (e.r !== '' && e.r != null && isFinite(e.r)) q.r = +e.r;
      return q;
    });
  };
  /* what the results say: trades are the entries with a result in R; grouped by mood, setup and plan */
  P.djStats = function (L) {
    var T0 = (L || []).filter(function (e) { return e && isFinite(e.r) && e.r !== null; });
    function grp(key) {
      var G = {}; T0.forEach(function (e) { var k = e[key] || ''; if (!k) return; G[k] = G[k] || { k: k, n: 0, w: 0, r: 0 }; G[k].n++; G[k].r += e.r; if (e.r > 0) G[k].w++; });
      return Object.keys(G).map(function (k) { var g = G[k]; g.avg = g.r / g.n; g.win = g.w / g.n * 100; return g; }).sort(function (a, b) { return b.n - a.n || a.k.localeCompare(b.k); });
    }
    var s = { n: T0.length, w: 0, r: 0, all: (L || []).length, mood: grp('mood'), setup: grp('setup'), plan: grp('plan') };
    T0.forEach(function (e) { s.r += e.r; if (e.r > 0) s.w++; });
    s.win = s.n ? s.w / s.n * 100 : null; s.avg = s.n ? s.r / s.n : null;
    /* the mood or habit that cost the most (at least 3 trades and a negative average) */
    var worst = null; s.mood.concat(s.plan.filter(function (g) { return g.k === 'n'; })).forEach(function (g) { if (g.n >= 3 && g.avg < 0 && (!worst || g.avg < worst.avg)) worst = g; });
    s.worst = worst;
    var y = s.plan.filter(function (g) { return g.k === 'y'; })[0], no = s.plan.filter(function (g) { return g.k === 'n'; })[0];
    if (y && no && y.n >= 2 && no.n >= 2) s.planGap = y.avg - no.avg;
    return s;
  };
  /* how the price has moved since the decision, read in the decision's own direction */
  P.djSince = function (e, now) {
    if (!e || !(e.px > 0) || !(now > 0)) return null;
    var m = (now / e.px - 1) * 100; if (e.side === 'short') m = -m; return m;
  };

  var A = P.app; if (!A) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$, S = P.store, KEY = 'ek_pro_dj';
  function list() { return P.djClean(S.get(KEY, []), A.SYM_RE); }
  function save(L) { S.set(KEY, L.slice(0, 500)); }
  function fpx(sym, v) { return v == null ? '—' : P.fmt(v, P.precFor ? P.precFor(sym, v) : P.prec(v)); }
  function sg(v, d) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d == null ? 2 : d); }
  function lastPx(sym) { var c = A.cells().filter(function (x) { return x.cfg.sym === sym && !x.replay && x.feed && x.feed.bars.length; })[0]; return c ? c.feed.bars[c.feed.bars.length - 1].c : null; }
  function seg(name, opts, val, lab) {
    var w = h('<div class="pm-seg pm-djseg" role="radiogroup"></div>'); w.setAttribute('aria-label', T(name));
    opts.forEach(function (o) { var b = h('<button type="button" role="radio"></button>'); b.dataset.v = o; b.textContent = lab(o); if (o === val) b.className = 'on'; b.setAttribute('aria-checked', o === val ? 'true' : 'false'); w.appendChild(b); });
    w.onclick = function (ev) {                                     /* a required choice always keeps one; an optional one can be cleared */
      var b = ev.target.closest('button'); if (!b) return; var on = w.dataset.req ? true : !b.classList.contains('on');
      $$('button', w).forEach(function (x) { var y = x === b && on; x.classList.toggle('on', y); x.setAttribute('aria-checked', y ? 'true' : 'false'); });
    };
    return w;
  }
  function chips(opts, lab) {
    var w = h('<div class="pm-djchips"></div>');
    opts.forEach(function (o) { var b = h('<button type="button" class="pm-chip" aria-pressed="false"></button>'); b.dataset.v = o; b.textContent = lab(o); w.appendChild(b); });
    w.onclick = function (ev) { var b = ev.target.closest('button'); if (!b) return; var on = !b.classList.contains('on'); $$('button', w).forEach(function (x) { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); }); if (on) { b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); } };
    return w;
  }
  function val(w) { var b = $('.on', w); return b ? b.dataset.v : ''; }
  function field(lbl, el) { var w = h('<div class="pm-djf"><span></span></div>'); $('span', w).textContent = T(lbl); w.appendChild(el); return w; }

  /* open the journal; o.price: a price from the chart (right-click), o.sym/o.tf: the chart it was written on */
  P.journal = function (o) {
    o = o || {}; var cell = A.active(), sym = o.sym || (cell && cell.cfg.sym) || 'BTC', tf = o.tf || (cell && cell.cfg.tf) || '';
    if (cell && cell.blind) { A.toast(T('djBlind')); return; }
    var now = o.price || lastPx(sym) || (cell && cell.bars.length ? cell.bars[cell.bars.length - 1].c : null);
    var box = h('<div class="pm-dj"><form class="pm-djnew"><div class="pm-djhd"><b></b><small class="pm-num" dir="ltr"></small></div></form><div class="pm-djst"></div><div class="pm-djl"></div><div class="pm-row pm-djio"></div><p class="pm-enote"></p></div>');
    var F = $('form', box), lastDel = null;
    $('.pm-djhd b', F).textContent = T('djNew'); $('.pm-djhd small', F).textContent = (P.pair ? P.pair(sym) : sym) + (tf ? ' · ' + (A.tfLabel ? A.tfLabel(tf) : tf) : '');
    var act = seg('djAct', ACTS, 'enter', function (x) { return T('djA_' + x); }); act.dataset.req = '1';
    var side = seg('djSide', ['long', 'short'], 'long', function (x) { return T(x === 'long' ? 'rcLong' : 'rcShort2'); }); side.dataset.req = '1';
    var pin = h('<input class="pm-in" inputmode="decimal" dir="ltr" autocomplete="off">'); if (now) pin.value = String(+(+now).toPrecision(8));
    var setup = chips(SETUPS, function (x) { return T('djS_' + x); }), mood = chips(MOODS, function (x) { return T('djM_' + x); });
    var conf = h('<div class="pm-djconf"><input type="range" min="0" max="100" step="10" value="50"><b class="pm-num">50%</b></div>'), cr = $('input', conf); cr.oninput = function () { $('b', conf).textContent = cr.value + '%'; };
    var plan = seg('djPlan', PLANS, '', function (x) { return T('djP_' + (x === '-' ? 'none' : x)); });
    var why = h('<textarea class="pm-in" rows="2" maxlength="280" dir="auto"></textarea>'); why.placeholder = T('djWhyPh');
    var row1 = h('<div class="pm-djrow"></div>'); row1.appendChild(field('djAct', act)); row1.appendChild(field('djSide', side)); row1.appendChild(field('djPx', pin));
    F.appendChild(row1); F.appendChild(field('djSetup', setup)); F.appendChild(field('djMood', mood));
    var row2 = h('<div class="pm-djrow"></div>'); row2.appendChild(field('djConf', conf)); row2.appendChild(field('djPlan', plan)); F.appendChild(row2);
    F.appendChild(field('djWhy', why));
    var sv = h('<div class="pm-row"><button type="submit" class="pm-btn pri"></button></div>'); $('button', sv).textContent = T('djSave'); F.appendChild(sv);
    F.onsubmit = function (ev) {
      ev.preventDefault();
      var p = parseFloat(String(pin.value).replace(/[,\s]/g, '').replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }));
      var e = { id: P.uid ? P.uid() : String(Date.now()), at: Date.now(), sym: sym, tf: tf, act: val(act) || 'enter', side: val(side) || 'long', px: isFinite(p) && p > 0 ? p : null,
        setup: val(setup), mood: val(mood), conf: +cr.value, plan: val(plan), why: why.value.trim() };
      var L = list(); L.unshift(P.djClean([e])[0]); save(L);
      why.value = ''; $$('.on', setup).concat($$('.on', mood)).forEach(function (b) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); });
      $$('button', plan).forEach(function (b) { b.classList.remove('on'); b.setAttribute('aria-checked', 'false'); });
      A.toast(T('djSaved')); draw();
    };
    $('p.pm-enote', box).textContent = T('djNote');
    var io = $('.pm-djio', box);
    function btn(lbl, fn) { var b = h('<button type="button" class="pm-btn sm"></button>'); b.textContent = T(lbl); b.onclick = fn; io.appendChild(b); return b; }
    btn('djCsv', function () {
      var rows = [['date', 'symbol', 'tf', 'decision', 'side', 'price', 'setup', 'mood', 'confidence', 'plan', 'why', 'result_R', 'review']];
      list().forEach(function (e) { rows.push([new Date(e.at).toISOString(), e.sym, e.tf, e.act, e.side, e.px == null ? '' : e.px, e.setup, e.mood, e.conf == null ? '' : e.conf, e.plan, e.why, e.r == null ? '' : e.r, e.rev]); });
      var csv = rows.map(function (r) { return r.map(function (c) { c = String(c); if (/^[=+\-@\t\r]/.test(c)) c = "'" + c; return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n');
      A.download('entekhab_journal_' + new Date().toISOString().slice(0, 10) + '.csv', '﻿' + csv + '\n', 'text/csv');
    });
    btn('djJson', function () { A.download('entekhab_journal.json', JSON.stringify({ kind: 'entekhab-journal', v: 1, entries: list() }, null, 1), 'application/json'); });
    btn('djImport', function () {
      var i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json,.json';
      i.onchange = function () { var fl = i.files && i.files[0]; if (!fl || fl.size > 1024000) { A.toast(T('djImpBad')); return; } fl.text().then(function (t) { var j; try { j = JSON.parse(t); } catch (e) { j = null; } var N = P.djClean(j && j.entries, A.SYM_RE); if (!N.length) { A.toast(T('djImpBad')); return; } var L = list(), ids = {}; L.forEach(function (x) { ids[x.id] = 1; }); N.forEach(function (x) { if (!ids[x.id]) L.push(x); }); L.sort(function (a, b) { return b.at - a.at; }); save(L); A.toast(T('djImpOk', { n: N.length })); draw(); }); };
      i.click();
    });
    function draw() {
      var L = list(), st = P.djStats(L), sb = $('.pm-djst', box), lb = $('.pm-djl', box); sb.innerHTML = ''; lb.innerHTML = '';
      if (st.n) {
        var cards = h('<div class="pm-co"></div>');
        [[T('djTrades'), st.n + ' / ' + st.all], [T('djWin'), st.win.toFixed(0) + '%'], [T('djAvgR'), sg(st.avg) + 'R'], [T('djSumR'), sg(st.r) + 'R']].forEach(function (c, i) {
          var x = h('<div class="pm-cor"><small></small><b class="pm-num" dir="ltr"></b></div>'); $('small', x).textContent = c[0]; $('b', x).textContent = c[1]; if (i >= 2) x.classList.add(st.r >= 0 ? 'up' : 'dn'); cards.appendChild(x);
        });
        sb.appendChild(cards);
        if (st.worst) { var w = h('<div class="pm-pfv dn"></div>'); w.textContent = st.worst.k === 'n' ? T('djWorstPlan', { r: sg(st.worst.avg), n: st.worst.n }) : T('djWorstMood', { m: T('djM_' + st.worst.k), r: sg(st.worst.avg), n: st.worst.n }); sb.appendChild(w); }
        if (st.planGap != null) { var g = h('<p class="pm-pfb"></p>'); g.textContent = T('djPlanGap', { d: sg(st.planGap) }); sb.appendChild(g); }
        var tw = h('<div class="pm-tw"><table class="pm-tbl pm-djt"><thead><tr><th></th><th>n</th><th></th><th></th></tr></thead><tbody></tbody></table></div>'), th = $$('th', tw), tb = $('tbody', tw);
        th[0].textContent = T('djBy'); th[2].textContent = T('djWin'); th[3].textContent = T('djAvgR');
        [['mood', 'djM_', 'djMood'], ['setup', 'djS_', 'djSetup'], ['plan', 'djP_', 'djPlan']].forEach(function (k) {
          if (!st[k[0]].length) return; var hr = h('<tr class="pm-djg"><td colspan="4"></td></tr>'); $('td', hr).textContent = T(k[2]); tb.appendChild(hr);
          st[k[0]].forEach(function (gq) { var tr = h('<tr><td></td><td class="pm-num" dir="ltr"></td><td class="pm-num" dir="ltr"></td><td class="pm-num" dir="ltr"></td></tr>'), td = $$('td', tr);
            td[0].textContent = T(k[1] + (gq.k === '-' ? 'none' : gq.k)); td[1].textContent = gq.n; td[2].textContent = gq.win.toFixed(0) + '%'; td[3].textContent = sg(gq.avg) + 'R'; td[3].className += gq.avg < 0 ? ' dn' : gq.avg > 0 ? ' up' : ''; tb.appendChild(tr); });
        });
        sb.appendChild(tw);
      } else if (L.length) { var n0 = h('<p class="pm-enote"></p>'); n0.textContent = T('djNoRes'); sb.appendChild(n0); }
      if (!L.length) { var e0 = h('<p class="pm-enote"></p>'); e0.textContent = T('djEmpty'); lb.appendChild(e0); }
      L.forEach(function (e) {
        var it = h('<div class="pm-dji"><div class="pm-djit"><b dir="auto"></b><small dir="auto"></small><button type="button" class="pm-ib" data-a="del"></button></div><div class="pm-djtags"></div><p class="pm-djwhy" dir="auto"></p>' +
          '<div class="pm-djres"><span class="pm-djsince pm-num" dir="ltr"></span><label><span></span><input class="pm-in pm-djr" inputmode="decimal" dir="ltr" autocomplete="off"></label><input class="pm-in pm-djrev" maxlength="200" dir="auto" autocomplete="off"></div></div>');
        it.dataset.id = e.id;
        $('b', it).textContent = T('djA_' + e.act) + (e.act !== 'skip' || e.side ? ' · ' + T(e.side === 'short' ? 'rcShort2' : 'rcLong') : '') + ' · ' + (P.pair ? P.pair(e.sym) : e.sym) + (e.px ? ' @ ' + fpx(e.sym, e.px) : '');
        $('small', it).textContent = A.fmtD(Math.floor(e.at / 1000)) + (e.tf ? ' · ' + (A.tfLabel ? A.tfLabel(e.tf) : e.tf) : '');
        var del = $('[data-a="del"]', it); del.innerHTML = A.ic('trash'); del.title = del.ariaLabel = T('remove');
        del.onclick = function () { var M = list(), i = M.findIndex(function (x) { return x.id === e.id; }); if (i < 0) return; lastDel = { i: i, e: M[i] }; M.splice(i, 1); save(M); draw(); A.toast(T('djDeleted'), '', { label: T('undo'), act: function () { if (!lastDel) return; var N = list(); N.splice(Math.min(lastDel.i, N.length), 0, lastDel.e); save(N); lastDel = null; if (box.isConnected) draw(); } }); };
        var tg = $('.pm-djtags', it);
        [e.setup && T('djS_' + e.setup), e.mood && T('djM_' + e.mood), e.conf != null && T('djConf') + ' ' + e.conf + '%', e.plan && T('djP_' + (e.plan === '-' ? 'none' : e.plan))].forEach(function (t, k) {
          if (!t) return; var c = h('<span class="pm-djtag"></span>'); c.textContent = t; if (k === 1 && /fomo|fear|revenge|bored|tired/.test(e.mood)) c.classList.add('warn'); if (k === 3 && e.plan === 'n') c.classList.add('warn'); tg.appendChild(c);
        });
        var wp = $('.pm-djwhy', it); if (e.why) wp.textContent = e.why; else wp.remove();
        var nowP = lastPx(e.sym), m = P.djSince(e, nowP), sn = $('.pm-djsince', it);
        if (m != null) { sn.textContent = T(e.act === 'skip' ? 'djSinceSkip' : e.act === 'exit' ? 'djSinceExit' : 'djSince', { p: sg(m) + '%' }); sn.classList.add(m >= 0 ? 'up' : 'dn'); } else sn.remove();
        $('label span', it).textContent = T('djRes');
        var ri = $('.pm-djr', it), rv = $('.pm-djrev', it); ri.placeholder = 'R'; if (e.r != null) ri.value = e.r; rv.placeholder = T('djRevPh'); rv.value = e.rev || '';
        if (e.act === 'skip') $('label', it).remove();
        function upd(fn) { var M = list(); M.forEach(function (x) { if (x.id === e.id) fn(x); }); save(M); }
        ri.onchange = function () { var v = parseFloat(String(ri.value).replace(/[−–]/g, '-').replace(',', '.')); upd(function (x) { if (isFinite(v)) x.r = v; else delete x.r; }); draw(); };
        rv.onchange = function () { upd(function (x) { x.rev = rv.value.trim().slice(0, 200); }); };
        lb.appendChild(it);
      });
    }
    draw();
    A.modal(T('djTitle'), box, { wide: true, nofocus: true });
  };
})();
