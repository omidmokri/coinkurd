/* entekhab.net — /market/: seasonality, as TradingView's Seasonals. Author: Omid Dabbaghchi Mokri.
     Years over each other   each year from its own 0 % (the last close of the year before), the average of the full years, the
                             values under the pointer; a year goes in and out with a press on its name
     Months                  the change of every month and year, the average, the median and how often it rose
     Days of the week        close to close, from the same daily candles
     Hours of the day        open to close of each hour, from hourly candles that are read only when this view is opened
   Everything is counted from the symbol's own candles; the month and the year still running are shown as running and are in no
   average. The maths is in P.xcalc (pure; tests/test_pro_xtools.js, tests/test_pro_season.js). */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, d = document, X = P.xcalc = P.xcalc || {}, DAY = 86400;

  /* ================================================================ maths (pure) */
  function ym(t) { var x = new Date(t * 1000); return x.getUTCFullYear() * 12 + x.getUTCMonth(); }
  X.stat = function (a) {
    if (!a.length) return { n: 0, avg: null, med: null, win: null, sd: null };
    var s = a.slice().sort(function (x, y) { return x - y; }), sum = 0, w = 0, v = 0, m;
    a.forEach(function (q) { sum += q; if (q > 0) w++; }); m = sum / a.length; a.forEach(function (q) { v += (q - m) * (q - m); });
    return { n: a.length, avg: m, med: s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2, win: w / a.length * 100, sd: a.length > 1 ? Math.sqrt(v / (a.length - 1)) : null };
  };
  /* daily candles → month table. years: {y: [12 returns in % or null]}, and for each month the average, the median, how
     often it rose and how many years it has. A month counts when the month before it is in the data too. The month still
     running stands apart in `run`: { y, m, r }. from, to: only these years */
  X.months = function (bars, nowSec, from, to) {
    var by = {}, keys = [], i;
    for (i = 0; i < bars.length; i++) { var b = bars[i], k = ym(b.t); if (!by[k]) { by[k] = { last: b.c, n: 1 }; keys.push(k); } else { by[k].last = b.c; by[k].n++; } }
    keys.sort(function (a, b) { return a - b; });
    var cur = nowSec != null ? ym(nowSec) : null, years = {}, col = [], run = null;
    for (i = 0; i < 12; i++) col.push([]);
    for (i = 1; i < keys.length; i++) {
      var p = by[keys[i - 1]], m = by[keys[i]], y = Math.floor(keys[i] / 12), mo = keys[i] % 12;
      if (keys[i] !== keys[i - 1] + 1 || !(p.last > 0) || (from != null && y < from) || (to != null && y > to)) continue;       /* a month missing before it: its change would be of two months */
      var r = (m.last / p.last - 1) * 100;
      if (keys[i] === cur) { run = { y: y, m: mo, r: r }; continue; }
      (years[y] = years[y] || [null, null, null, null, null, null, null, null, null, null, null, null])[mo] = r; col[mo].push(r);
    }
    return { years: years, stats: col.map(X.stat), run: run };
  };
  /* each year's change: { y, r, part: 'first' | 'run' | null, from }. A full year is counted from the last close of the year
     before; the first year of the data from its first open, and the year still running up to now, both said as such */
  X.years = function (bars, nowSec) {
    var by = {}, L = [], cur = nowSec != null ? new Date(nowSec * 1000).getUTCFullYear() : null;
    bars.forEach(function (b) { var y = new Date(b.t * 1000).getUTCFullYear(), q = by[y]; if (!q) L.push(by[y] = { y: y, a: b, z: b }); else q.z = b; });
    return L.map(function (q, i) {
      var p = L[i - 1], ok = p && p.y === q.y - 1 && p.z.c > 0 && ym(p.z.t) % 12 === 11, base = ok ? p.z.c : q.a.o > 0 ? q.a.o : q.a.c, last = ym(q.z.t) % 12 === 11;
      return { y: q.y, r: (q.z.c / base - 1) * 100, base: base, part: q.y === cur ? 'run' : ok && last ? null : 'first', whole: !!ok, from: q.a.t };
    });
  };
  /* a day's place on the common axis of the years: month 0 … 12, every month as wide as the next */
  X.yx = function (t) { var x = new Date(t * 1000), y = x.getUTCFullYear(), m = x.getUTCMonth(); return m + x.getUTCDate() / new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); };
  X.yearLines = function (bars, Y) {
    var out = {}; Y.forEach(function (q) { out[q.y] = q.whole ? [[0, 0]] : []; });
    var B = {}; Y.forEach(function (q) { B[q.y] = q.base; });
    bars.forEach(function (b) { var y = new Date(b.t * 1000).getUTCFullYear(); if (out[y]) out[y].push([X.yx(b.t), (b.c / B[y] - 1) * 100]); });
    return out;
  };
  /* the mean of full years' lines, day by day: each year stands at its last close on or before that day */
  X.avgLine = function (lines) {
    if (lines.length < 2) return []; var at = lines.map(function () { return 0; }), out = [];
    for (var i = 0; i <= 365; i++) { var x = i / 365 * 12, s = 0; for (var k = 0; k < lines.length; k++) { var L = lines[k]; while (at[k] + 1 < L.length && L[at[k] + 1][0] <= x + 1e-9) at[k]++; s += L[at[k]][1]; } out.push([x, s / lines.length]); }
    return out;
  };
  /* close-to-close change of each day, grouped by weekday (0 = Sunday, UTC) */
  X.weekdays = function (bars, from, to) {
    var g = [[], [], [], [], [], [], []];
    for (var i = 1; i < bars.length; i++) {
      if (bars[i].t - bars[i - 1].t > 4 * DAY || !(bars[i - 1].c > 0)) continue;           /* after a long gap the change is not one day's */
      var x = new Date(bars[i].t * 1000), y = x.getUTCFullYear(); if ((from != null && y < from) || (to != null && y > to)) continue;
      g[x.getUTCDay()].push((bars[i].c / bars[i - 1].c - 1) * 100);
    }
    return g.map(X.stat);
  };
  /* open-to-close change of each hourly candle, grouped by the hour it opens at; off(t): the time zone's seconds at t */
  X.hours = function (bars, off) { var g = []; for (var i = 0; i < 24; i++) g.push([]); bars.forEach(function (b) { if (b.o > 0) g[Math.floor((((b.t + (off ? off(b.t) : 0)) % DAY) + DAY) % DAY / 3600)].push((b.c / b.o - 1) * 100); }); return g.map(X.stat); };
  /* further from zero than chance alone usually takes an average of this many values (two standard errors) */
  X.clear = function (s) { return s.n >= 20 && s.sd > 0 && Math.abs(s.avg) > 2 * s.sd / Math.sqrt(s.n); };

  if (!P.inst || !P.feed) return;                                        /* the tests load the maths alone */

  /* ================================================================ the candles, as far back as the page can read them */
  function clean(b) { var m = {}, out = []; (b || []).forEach(function (x) { if (x && x.t > 0 && x.c > 0) m[x.t] = x; }); Object.keys(m).map(Number).sort(function (a, z) { return a - z; }).forEach(function (t) { out.push(m[t]); }); return out; }
  function tail(rows, sym) { var z = rows[rows.length - 1]; if (!z || Date.now() / 1000 - z.t < DAY) return rows; return P.history(sym, '1d', z.t * 1000, Date.now()).then(function (r) { return rows.concat(r || []); }, function () { return rows; }); }
  function daily(sym) {
    var I = P.inst(sym) || {}, k = I.kind;
    if (k === 'ratio') return Promise.all(I.legs.map(daily)).then(function (r) { var L = {}, D = P._ratio.def(sym); I.legs.forEach(function (x, i) { L[x] = r[i].map(function (b) { return { t: Math.floor(b.t / DAY) * DAY, o: b.o, h: b.h, l: b.l, c: b.c }; }); }); return X.mix(D.ast, L).filter(function (b) { return b.c > 0; }); });
    var coin = k === 'usdt' || k === 'perp' || k === 'xq' || k === 'irt' || k === 'fiat' || k === 'bs';
    /* the site's own store first (back to the first day), then the source itself from its first candle, then what a chart of it gets */
    var st = (k === 'usdt' || k === 'perp') && P.storeRows ? P.storeRows(sym, '1d', 100000, null).then(function (S) { if (S.rows.length < 60) throw new Error('empty'); return tail(S.rows.length > 1 ? S.rows.slice(0, -1) : S.rows, sym); }) : Promise.reject(new Error('no store'));
    return st.catch(function () {
      if (!coin) return P.history(sym, '1d', 0, Date.now());
      return P.firstBars(sym, '1d').then(function (a) { var z = a[a.length - 1]; if (!z) throw new Error('empty'); return z.t > Date.now() / 1000 - 2 * DAY ? a : P.history(sym, '1d', (z.t + DAY) * 1000, Date.now()).then(function (b) { return a.concat(b); }); });
    }).then(function (b) { b = clean(b); if (b.length < 2) throw new Error('empty'); return b; }).catch(function () { return viaFeed(sym, '1d', 9000); });
  }
  /* the chart's own way to the candles, with every fallback it has (another exchange, the site's snapshot, the open bank) */
  function viaFeed(sym, tf, max) {
    return new Promise(function (ok, no) {
      var S = null, over = false, t = setTimeout(function () { end(); }, 25000), n = 0;
      function end() { if (over) return; over = true; clearTimeout(t); var b = S && S.feed ? clean(S.feed.bars) : []; if (S) S.off(); if (b.length > 1) ok(b); else no(new Error('nodata')); }
      function step() { var F = S && S.feed; if (over || !F) return; if (!F.bars.length) { if (F.state === 'error') end(); return; } if (F.full || F.bars.length >= max || n++ > 14 || !F.more) return end(); F.more().then(function (y) { if (y) step(); else end(); }, end); }
      var on = false; S = P.feed(sym, tf, function (w, F) { if (over) return; if (w === 'state' && F.state !== 'error') return; if (!on && F.bars.length) { on = true; setTimeout(step, 400); } else if (F.state === 'error' && !F.bars.length) end(); });
      if (!S) { over = true; clearTimeout(t); no(new Error('tf')); }
    });
  }
  function hourly(sym, days) { var now = Date.now(); return P.history(sym, '1h', now - days * DAY * 1000, now).then(clean).then(function (b) { if (b.length < 100) throw new Error('empty'); return b; }).catch(function () { return viaFeed(sym, '1h', days * 24).then(function (b) { return b.filter(function (x) { return x.t * 1000 >= now - days * DAY * 1000; }); }); }); }

  /* ================================================================ the dialog */
  /* Persian months of the Gregorian year have names of their own, which the browser only gives when asked for that calendar;
     it has none for Sorani */
  var CKB = ['کانوونی دووەم', 'شوبات', 'ئازار', 'نیسان', 'ئایار', 'حوزەیران', 'تەممووز', 'ئاب', 'ئەیلوول', 'تشرینی یەکەم', 'تشرینی دووەم', 'کانوونی یەکەم'],
    CKD = ['یەکشەممە', 'دووشەممە', 'سێشەممە', 'چوارشەممە', 'پێنجشەممە', 'هەینی', 'شەممە'];
  var PAL = ['#4ea8ff', '#d55181', '#199e70', '#a78bfa', '#e0b341', '#2bb8c4', '#d9693b', '#7f9f3a', '#c06fd6', '#6f86a8'], VIEW = 'line', HDAYS = 180, MEM = {};
  function heat(v, span, lt) {
    var a = Math.max(-1, Math.min(1, v / (span || 1))), k = 0.16 + 0.74 * Math.abs(a), c = a >= 0 ? '22,163,74' : '220,38,38'; return Math.abs(v) < 1e-12 ? 'transparent' : 'rgba(' + c + ',' + (lt ? k * 0.75 : k).toFixed(2) + ')';
  }
  function dialog() {
    var K = P.xkit, A = K.app(); if (!A) return; var T = A.T, el = K.el, btn = K.btn, h = A.h, $ = A.$, L = A.LANG ? A.LANG() : 'en', lt = K.light();
    var sym = A.active().cfg.sym, run = 0, dead = false, B = null, H = null, chart = null, y0 = null, y1 = null, dp = 1;
    var MON = [], MOL = [], WD = [], i;
    function name(o, t) { try { return new Intl.DateTimeFormat(K.tag(), Object.assign({ timeZone: 'UTC' }, o)).format(new Date(t)); } catch (e) { return ''; } }
    for (i = 0; i < 12; i++) { var t = Date.UTC(2024, i, 15); MOL.push(L === 'ckb' ? CKB[i] : name({ month: 'long' }, t) || String(i + 1)); MON.push(L === 'ckb' ? CKB[i] : (L === 'fa' || L === 'ar' ? MOL[i] : name({ month: 'short' }, t)) || String(i + 1)); }
    for (i = 0; i < 7; i++) WD.push(L === 'ckb' ? CKD[i] : name({ weekday: 'long' }, Date.UTC(2024, 0, 7 + i)) || String(i));
    var box = h('<div class="pm-se"><div class="pm-seh"></div><p class="pm-note pm-seld"></p><div class="pm-seb"></div><p class="pm-note pm-sen"></p></div>'), head = $('.pm-seh', box), body = $('.pm-seb', box), lead = $('.pm-seld', box), foot = $('.pm-sen', box);
    var pick = K.picker({ cur: sym, list: K.markets, onpick: function (x) { sym = x; load(); } });
    var tabs = K.chips([['line', T('se_line')], ['month', T('se_month')], ['week', T('se_week')], ['hour', T('se_hour')]], VIEW, function (v) { VIEW = v; draw(); }, T('xt_season'));
    var yr = el('span', 'pm-sey'), sa = el('select', 'pm-in'), sz = el('select', 'pm-in'), csv = btn('pm-btn sm', 'CSV', save); sa.dir = sz.dir = 'ltr'; sa.setAttribute('aria-label', T('se_from')); sz.setAttribute('aria-label', T('se_to')); csv.title = T('sxCsv');
    yr.appendChild(el('small', null, T('se_years'))); yr.appendChild(sa); yr.appendChild(el('i', null, '–')); yr.appendChild(sz); yr.hidden = true;
    sa.onchange = function () { y0 = +sa.value; if (y1 < y0) y1 = y0; years(); draw(); }; sz.onchange = function () { y1 = +sz.value; if (y0 > y1) y0 = y1; years(); draw(); };
    [pick, tabs, yr, csv].forEach(function (x) { head.appendChild(x); });
    var m = A.modal(T('xt_season'), box, { wide: 1, nofocus: true, onclose: function () { dead = true; if (chart) chart.destroy(); pick.close(); } }); if (m) $('.pm-mbox', m).classList.add('pm-xwide');
    function state(key, args, again) { if (chart) { chart.destroy(); chart = null; } body.textContent = ''; var p = el('div', 'pm-xke'); p.appendChild(K.say(el('p'), key, args)); if (again) p.appendChild(btn('pm-btn sm', T('xk_again'), again)); body.appendChild(p); }
    function load() {
      var my = ++run, s = sym; B = H = null; y0 = y1 = null; yr.hidden = true; csv.disabled = true; lead.textContent = ''; foot.textContent = ''; state('se_load', { s: P.pair(s) });
      var c = MEM[s] && Date.now() - MEM[s].at < 6e5 ? Promise.resolve(MEM[s].b) : daily(s).then(function (b) { MEM[s] = { at: Date.now(), b: b }; return b; });
      c.then(function (b) {
        if (dead || my !== run) return; if (b.length < 60) return state('se_short', { s: P.pair(s), n: b.length });
        B = b; B.Y = X.years(b, Date.now() / 1000); csv.disabled = false; var a = Math.abs(X.stat(b.slice(-400).map(function (x, i, q) { return i ? (x.c / q[i - 1].c - 1) * 100 : 0; })).sd || 1); dp = a < 1 ? 2 : 1;      /* a currency pair's months are parts of a per cent */
        y0 = B.Y[0].y; y1 = B.Y[B.Y.length - 1].y; years(); draw();
      }, function () { if (!dead && my === run) state('se_down', { s: P.pair(s) }, load); });
    }
    function years() { [[sa, y0], [sz, y1]].forEach(function (q) { q[0].textContent = ''; B.Y.forEach(function (x) { var o = new Option(String(x.y), x.y); if (x.y === q[1]) o.selected = true; q[0].appendChild(o); }); }); }
    function draw() {
      if (!B || dead) return; if (chart) { chart.destroy(); chart = null; } body.textContent = ''; foot.textContent = ''; yr.hidden = B.Y.length < 2 || VIEW === 'hour';
      var I = A.symInfo(sym) || {}; K.say(lead, 'se_lead', { a: K.day(B[0].t), b: K.day(B[B.length - 1].t), n: B.length.toLocaleString('en-US'), x: I.ex || 'entekhab' });
      ({ line: lines, month: months, week: week, hour: hour })[VIEW]();
    }
    /* ---- the years over each other */
    function lines() {
      var Y = B.Y.filter(function (q) { return q.y >= y0 && q.y <= y1; }), all = X.yearLines(B, B.Y), S = [], now = new Date().getUTCFullYear();
      var full = Y.filter(function (q) { return q.whole && !q.part; }), avg = X.avgLine(full.map(function (q) { return all[q.y]; }));
      if (avg.length) S.push({ id: 'avg', n: T('se_avgOf', { n: full.length }), c: lt ? '#20201e' : '#f1f1ea', k: 'line', w: 2, dash: [6, 4], pts: avg, gap: 0.2, step: 0.033 });
      Y.slice().reverse().forEach(function (q) { S.push({ id: q.y, n: String(q.y), c: q.y === now ? '#f7931a' : PAL[(now - q.y - 1 + PAL.length * 9) % PAL.length], k: 'line', w: q.y === now ? 2.6 : 1.4, pts: all[q.y], gap: 0.45, step: 0.033 }); });
      var bar = el('div', 'pm-idt pm-seq'), wrap = el('div', 'pm-sec'); body.appendChild(bar); body.appendChild(wrap);
      chart = K.chart(wrap, { h: matchMedia('(max-width:640px)').matches ? 230 : 330, base: 0, axis: 60, aria: T('se_line'), yfmt: function (v, ax) { return ax ? (Math.abs(v) >= 1000 ? P.fmtV(v) : +v.toFixed(Math.abs(v) < 10 ? 1 : 0)) + '%' : K.pct(v, Math.abs(v) >= 100 ? 0 : dp); },
        xfmt: function (x) { var mo = Math.max(0, Math.min(11, Math.ceil(x) - 1)), dim = new Date(Date.UTC(2024, mo + 1, 0)).getUTCDate(); return Math.max(1, Math.round((x - mo) * dim)) + ' ' + MOL[mo]; }, ticks: function () { return MON.map(function (s, i) { return { t: i + 0.5, g: i, s: s }; }); } });
      function show(f) { var o = chart.offs; S.forEach(function (s) { o[s.id] = !f(s); }); chart.set(S, [0, 12]); }
      [['se_l5', function (s) { return s.id === 'avg' || s.id > now - 5; }], ['cat_all', function () { return true; }], ['se_lnow', function (s) { return s.id === 'avg' || s.id === now; }]].forEach(function (q) { bar.appendChild(btn('pm-chip', T(q[0]), function () { show(q[1]); })); });
      show(function (s) { return s.id === 'avg' || s.id > y1 - 5; });
      K.say(foot, full.length ? 'se_lineN' : 'se_lineN0', { n: full.length });
    }
    /* ---- the months */
    function cell(v, span, o) { var c = el('td', 'pm-num' + (o && o.cls ? ' ' + o.cls : ''), v == null ? '' : K.pct(v, Math.abs(v) >= 100 ? 0 : dp)); c.dir = 'ltr'; if (v != null) c.style.background = heat(v, span, lt); if (o && o.t) c.title = o.t; return c; }
    function months() {
      var now = Date.now() / 1000, R = X.months(B, now, y0, y1), Y = B.Y.filter(function (q) { return q.y >= y0 && q.y <= y1; }), fy = Y.filter(function (q) { return !q.part; }).map(function (q) { return q.r; }), YS = X.stat(fy), a = [], span, ys;
      Object.keys(R.years).forEach(function (y) { R.years[y].forEach(function (v) { if (v != null) a.push(Math.abs(v)); }); }); span = K.quant(a, 0.9) || 1; ys = K.quant(fy.map(Math.abs), 0.9) || span * 3;      /* the strongest colour belongs to this market's own big months */
      var mo = new Date().getUTCMonth(), sm = R.stats[mo]; if (R.run && sm.n) { var p = el('p', 'pm-sew'); K.say(p, 'se_now', { m: el('b', null, MOL[mo]), w: Math.round(sm.win * sm.n / 100), n: sm.n, a: K.pct(sm.avg, dp), r: K.pct(R.run.r, dp) }); body.appendChild(p); }
      var w = el('div', 'pm-tw pm-setb'), tb = el('table', 'pm-tbl pm-xst'), th = el('thead'), hd = el('tr'), bd = el('tbody'); hd.appendChild(el('th', null, T('xt_sYear'))); MON.forEach(function (s, i) { var c = el('th', i === mo ? 'now' : null, s); hd.appendChild(c); }); hd.appendChild(el('th', 'y', T('se_whole'))); th.appendChild(hd); tb.appendChild(th);
      [['xt_sAvg', 'avg'], ['xt_sMed', 'med'], ['xt_sWin', 'win'], ['se_n', 'n']].forEach(function (q) {
        var tr = el('tr', 'pm-xsa'); tr.appendChild(el('th', null, T(q[0])));
        R.stats.concat([YS]).forEach(function (s, i) { var sp = i === 12 ? ys : span, c; if (q[1] === 'n') c = el('td', 'pm-num n', String(s.n)); else if (q[1] === 'win') { c = el('td', 'pm-num', s.n ? s.win.toFixed(0) + '%' : ''); c.dir = 'ltr'; if (s.n) { c.style.background = heat(s.win - 50, 50, lt); c.title = T('xt_sYears', { n: s.n }); } } else c = cell(s.n ? s[q[1]] : null, sp); if (i === 12) c.classList.add('y'); tr.appendChild(c); }); bd.appendChild(tr);
      });
      Y.slice().reverse().forEach(function (q) {
        var tr = el('tr'), r = R.years[q.y] || []; tr.appendChild(el('th', null, String(q.y)));
        for (var i = 0; i < 12; i++) tr.appendChild(R.run && R.run.y === q.y && R.run.m === i ? cell(R.run.r, span, { cls: 'run', t: T('se_run') }) : cell(r[i] == null ? null : r[i], span));
        tr.appendChild(cell(q.r, ys, { cls: 'y' + (q.part ? ' run' : ''), t: q.part === 'run' ? T('se_run') : q.part ? T('se_part', { d: K.day(q.from) }) : '' })); bd.appendChild(tr);
      });
      tb.appendChild(bd); w.appendChild(tb); body.appendChild(w); K.say(foot, 'se_monthN', { p: '±' + span.toFixed(dp) + '%' });
      var hn = $('th.now', tb); if (hn && w.scrollWidth > w.clientWidth) w.scrollLeft += hn.getBoundingClientRect().left - w.getBoundingClientRect().left - w.clientWidth / 2;
    }
    /* ---- the days of the week: a table, with a word on what stands out from chance and what does not */
    function tiles(list, key) {
      var a = list.filter(function (s) { return s.n; }).map(function (s) { return Math.abs(s.avg); }), span = Math.max.apply(null, a.concat([1e-9])), g = el('div', 'pm-xsw ' + (key || '')), clear = [], dp3 = span < 0.2 ? 3 : 2;
      list.forEach(function (s) { if (!s.n) return; var c = el('div', 'pm-xc'), sg = el('b', 'pm-num', K.pct(s.avg, dp3)), i = el('i'), q = el('u'); c.appendChild(el('small', null, s.name)); sg.dir = 'ltr'; sg.classList.add(s.avg >= 0 ? 'up' : 'dn'); c.appendChild(sg); q.style.width = (Math.abs(s.avg) / span * 100).toFixed(0) + '%'; q.className = s.avg >= 0 ? 'up' : 'dn'; c.appendChild(q); K.say(i, 'se_cell', { w: s.win.toFixed(0) + '%', m: K.pct(s.med, dp3), n: s.n.toLocaleString('en-US') }); c.appendChild(i); if (X.clear(s)) { c.classList.add('clear'); clear.push(s.name); } g.appendChild(c); });
      body.appendChild(g); var p = el('p', 'pm-sew'); if (clear.length) K.say(p, 'se_clear', { d: el('b', null, clear.join(L === 'en' ? ', ' : '، ')) }); else p.textContent = T('se_chance'); body.appendChild(p);
    }
    function week() { var W = X.weekdays(B, y0, y1); tiles([1, 2, 3, 4, 5, 6, 0].map(function (k) { return Object.assign({ name: WD[k] }, W[k]); })); foot.textContent = T('se_weekN'); }
    function hour() {
      var s = sym, my = run, bar = el('div', 'pm-rxm'); bar.appendChild(el('small', null, T('se_hdays'))); bar.appendChild(K.chips([['90', '90'], ['180', '180'], ['365', '365']], String(HDAYS), function (v) { HDAYS = +v; H = null; draw(); }, T('se_hdays')));
      if ((P.inst(sym) || {}).minSec > 3600) return state('se_hNo', { s: P.pair(sym) });
      if (!H) {
        state('se_load', { s: P.pair(sym) }); csv.disabled = true; var n = HDAYS;
        return void hourly(s, n).then(function (b) { if (dead || my !== run || n !== HDAYS) return; H = b; H.days = n; csv.disabled = false; if (VIEW === 'hour') draw(); }, function () { if (!dead && my === run && VIEW === 'hour') state('se_down', { s: P.pair(s) }, draw); csv.disabled = false; });
      }
      body.appendChild(bar); K.say(lead, 'se_hlead', { a: K.day(H[0].t), b: K.day(H[H.length - 1].t), n: H.length.toLocaleString('en-US'), z: A.tzLabel() });
      tiles(X.hours(H, A.tzOffset).map(function (q, i) { return Object.assign({ name: ('0' + i).slice(-2) + ':00' }, q); }), 'h'); foot.textContent = T('se_hourN');
    }
    /* ---- the figures of the view on screen as a file */
    function save() {
      if (!B) return; var r = [], f = function (v) { return v == null ? '' : +v.toFixed(4); };
      if (VIEW === 'month') { var R = X.months(B, Date.now() / 1000, y0, y1); r.push(['year', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'year change %', 'note']); B.Y.forEach(function (q) { if (q.y < y0 || q.y > y1) return; var a = (R.years[q.y] || [null, null, null, null, null, null, null, null, null, null, null, null]).map(f); if (R.run && R.run.y === q.y) a[R.run.m] = f(R.run.r); r.push([q.y].concat(a, [f(q.r), q.part === 'run' ? 'running, up to ' + K.day(B[B.length - 1].t) : q.part ? 'from ' + K.day(q.from) : ''])); }); ['avg', 'med', 'win', 'n'].forEach(function (k) { r.push([k].concat(R.stats.map(function (s) { return f(s[k]); }))); }); }
      else if (VIEW === 'line') { var Y = X.yearLines(B, B.Y); r.push(['date', 'close', 'change since the start of the year %']); B.forEach(function (b) { var x = new Date(b.t * 1000), y = x.getUTCFullYear(); if (y < y0 || y > y1) return; r.push([K.day(b.t), b.c, f((b.c / B.Y.filter(function (q) { return q.y === y; })[0].base - 1) * 100)]); }); }
      else { var W = VIEW === 'week' ? X.weekdays(B, y0, y1) : X.hours(H || [], A.tzOffset); r.push([VIEW === 'week' ? 'weekday (UTC)' : 'hour (' + A.tzLabel() + ')', 'average %', 'median %', 'rose %', 'count']); W.forEach(function (s, i) { r.push([VIEW === 'week' ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i] : i, f(s.avg), f(s.med), f(s.win), s.n]); }); }
      K.csv('seasonality_' + sym + '_' + VIEW + '.csv', r);
    }
    load();
  }
  P.xtools = P.xtools || {};
  P.xtools.season = dialog;
  P._season = { daily: daily };                                          /* for the tests */
})();
