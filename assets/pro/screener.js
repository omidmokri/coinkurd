/* entekhab.net — /market/ screener, laid out like TradingView's: column sets (Overview, Performance, Oscillators,
   Trend-following, Custom) with a column picker, filter pills with operators, ready-made and saved screens, sorting on
   every column, a note on what each column means, CSV.
   Prices: the 24h tickers (Binance; Iran from tgju). Technicals: worked out here from each market's daily bars
   (the indicators and TradingView's technical-rating rules), kept in this browser for 30 minutes. */
(function () {
  'use strict';
  var P = window.PRO, A = P && P.app, H = P && P._wlh; if (!A || !H) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$, ic = A.ic, S = P.store;

  /* ================================================================ indicators on daily bars */
  function sma(a, n) { var o = new Array(a.length).fill(null), s = 0; for (var i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; }
  function ema(a, n) { var o = new Array(a.length).fill(null), k = 2 / (n + 1), v = null, s = 0; for (var i = 0; i < a.length; i++) { if (i < n) { s += a[i]; if (i === n - 1) { v = s / n; o[i] = v; } continue; } v = a[i] * k + v * (1 - k); o[i] = v; } return o; }
  function wma(a, n) { var o = new Array(a.length).fill(null), w = n * (n + 1) / 2; for (var i = n - 1; i < a.length; i++) { var s = 0; for (var j = 0; j < n; j++) s += a[i - j] * (n - j); o[i] = s / w; } return o; }
  function rma(a, n) { var o = new Array(a.length).fill(null), v = null, s = 0; for (var i = 0; i < a.length; i++) { if (i < n) { s += a[i]; if (i === n - 1) { v = s / n; o[i] = v; } continue; } v = (v * (n - 1) + a[i]) / n; o[i] = v; } return o; }
  function hiN(a, i, n) { var m = -Infinity; for (var j = Math.max(0, i - n + 1); j <= i; j++) if (a[j] > m) m = a[j]; return m; }
  function loN(a, i, n) { var m = Infinity; for (var j = Math.max(0, i - n + 1); j <= i; j++) if (a[j] < m) m = a[j]; return m; }
  function rsiS(c, n) {
    var g = [0], l = [0]; for (var i = 1; i < c.length; i++) { var d = c[i] - c[i - 1]; g.push(d > 0 ? d : 0); l.push(d < 0 ? -d : 0); }
    var ag = rma(g.slice(1), n), al = rma(l.slice(1), n), o = [null];
    for (i = 0; i < ag.length; i++) o.push(ag[i] == null ? null : al[i] === 0 ? 100 : 100 - 100 / (1 + ag[i] / al[i]));
    return o;
  }
  function last(a, k) { k = k || 0; var v = a[a.length - 1 - k]; return v == null || !isFinite(v) ? null : v; }
  function sgn(b, s) { return b ? 1 : s ? -1 : 0; }

  /* everything the columns need, from bars oldest → newest (the last one is today's, still open) */
  function tech(B) {
    var n = B.length; if (n < 30) return null;
    var c = B.map(function (b) { return b.c; }), hh = B.map(function (b) { return b.h; }), ll = B.map(function (b) { return b.l; }), v = B.map(function (b) { return b.v || 0; });
    var px = c[n - 1], x = {}, i;
    /* reference closes for the performance columns (worked out again from the live price) */
    var ago = function (days) { var t = B[n - 1].t - days * 86400; for (var j = n - 1; j >= 0; j--) if (B[j].t <= t) return B[j].c; return null; };
    var y0 = Date.UTC(new Date(B[n - 1].t * 1000).getUTCFullYear(), 0, 1) / 1000, ytd = null;
    for (i = 0; i < n; i++) if (B[i].t >= y0) { ytd = i ? B[i - 1].c : B[i].o; break; }
    x.ref = { pw: ago(7), pm: ago(30), p3: ago(91), p6: ago(182), pytd: ytd, py: n > 360 ? ago(365) : null };
    var qv = B.map(function (b) { return (b.v || 0) * (b.c || 0); }), m30 = 0, k30 = 0;
    for (i = Math.max(0, n - 31); i < n - 1; i++) { m30 += qv[i]; k30++; }
    x.av = k30 && m30 > 0 ? m30 / k30 : null;
    var rg = 0, kr = 0; for (i = Math.max(0, n - 7); i < n; i++) if (ll[i] > 0) { rg += (hh[i] - ll[i]) / ll[i] * 100; kr++; } x.vw = kr ? rg / kr : null;
    var tr = [hh[0] - ll[0]]; for (i = 1; i < n; i++) tr.push(Math.max(hh[i] - ll[i], Math.abs(hh[i] - c[i - 1]), Math.abs(ll[i] - c[i - 1])));
    var atr = rma(tr, 14); x.atr = last(atr) != null && px > 0 ? last(atr) / px * 100 : null;
    /* oscillators */
    var rs = rsiS(c, 14); x.rsi = last(rs);
    var kr0 = c.map(function (cc, j) { var H0 = hiN(hh, j, 14), L0 = loN(ll, j, 14); return j < 13 || H0 === L0 ? null : (cc - L0) / (H0 - L0) * 100; });
    var kk = sma(kr0.map(function (q) { return q == null ? 0 : q; }), 3).map(function (q, j) { return j < 15 ? null : q; }), dd = sma(kk.map(function (q) { return q == null ? 0 : q; }), 3).map(function (q, j) { return j < 17 ? null : q; });
    x.stk = last(kk); x.std = last(dd);
    var tp = B.map(function (b) { return (b.h + b.l + b.c) / 3; }), tps = sma(tp, 20), cci = tp.map(function (q, j) { if (tps[j] == null) return null; var md = 0; for (var k = j - 19; k <= j; k++) md += Math.abs(tp[k] - tps[j]); md /= 20; return md ? (q - tps[j]) / (0.015 * md) : 0; });
    x.cci = last(cci);
    var pdm = [0], ndm = [0]; for (i = 1; i < n; i++) { var up = hh[i] - hh[i - 1], dn = ll[i - 1] - ll[i]; pdm.push(up > dn && up > 0 ? up : 0); ndm.push(dn > up && dn > 0 ? dn : 0); }
    var tr14 = rma(tr, 14), p14 = rma(pdm, 14), n14 = rma(ndm, 14), pdi = [], ndi = [], dx = [];
    for (i = 0; i < n; i++) { var a1 = tr14[i] ? 100 * p14[i] / tr14[i] : null, b1 = tr14[i] ? 100 * n14[i] / tr14[i] : null; pdi.push(a1); ndi.push(b1); dx.push(a1 == null || a1 + b1 === 0 ? 0 : 100 * Math.abs(a1 - b1) / (a1 + b1)); }
    var adx = rma(dx.slice(14), 14); x.adx = last(adx); x.pdi = last(pdi); x.ndi = last(ndi);
    var hl2 = B.map(function (b) { return (b.h + b.l) / 2; }), s5 = sma(hl2, 5), s34 = sma(hl2, 34), ao = hl2.map(function (q, j) { return s5[j] == null || s34[j] == null ? null : s5[j] - s34[j]; });
    x.ao = last(ao) != null && px > 0 ? last(ao) / px * 100 : null;
    x.mom = n > 10 && c[n - 11] > 0 ? (px / c[n - 11] - 1) * 100 : null;
    var e12 = ema(c, 12), e26 = ema(c, 26), mc = c.map(function (q, j) { return e12[j] == null || e26[j] == null ? null : e12[j] - e26[j]; });
    var mcv = mc.filter(function (q) { return q != null; }), sg = ema(mcv, 9), sgl = sg[sg.length - 1];
    x.macd = last(mc) != null && px > 0 ? last(mc) / px * 100 : null; x.macs = sgl != null && px > 0 ? sgl / px * 100 : null;
    var wr = c.map(function (q, j) { var H0 = hiN(hh, j, 14), L0 = loN(ll, j, 14); return j < 13 || H0 === L0 ? null : (H0 - q) / (H0 - L0) * -100; }); x.wr = last(wr);
    var bp = [0], tt = [0]; for (i = 1; i < n; i++) { var lo = Math.min(ll[i], c[i - 1]), hi = Math.max(hh[i], c[i - 1]); bp.push(c[i] - lo); tt.push(hi - lo); }
    var uo = c.map(function (q, j) { if (j < 28) return null; var s = function (m) { var a = 0, b = 0; for (var k = j - m + 1; k <= j; k++) { a += bp[k]; b += tt[k]; } return b ? a / b : 0; }; return 100 * (4 * s(7) + 2 * s(14) + s(28)) / 7; }); x.uo = last(uo);
    /* moving averages */
    var MA = {}; [10, 20, 30, 50, 100, 200].forEach(function (L) { MA['s' + L] = last(sma(c, L)); MA['e' + L] = last(ema(c, L)); });
    var vw = (function () { var a = 0, b = 0; if (n < 20) return null; for (var k = n - 20; k < n; k++) { a += c[k] * v[k]; b += v[k]; } return b ? a / b : null; })();
    var hm = (function () { var w1 = wma(c, 4), w2 = wma(c, 9), df = c.map(function (q, j) { return w1[j] == null || w2[j] == null ? 0 : 2 * w1[j] - w2[j]; }), z = wma(df, 3); return n > 12 ? last(z) : null; })();
    x.e20 = MA.e20; x.e50 = MA.e50; x.e200 = MA.e200; x.s50 = MA.s50; x.s200 = MA.s200;
    var lo52 = Infinity, hi52 = -Infinity; for (i = Math.max(0, n - 365); i < n; i++) { if (ll[i] < lo52) lo52 = ll[i]; if (hh[i] > hi52) hi52 = hh[i]; }
    x.h52 = isFinite(hi52) ? hi52 : null; x.l52 = isFinite(lo52) ? lo52 : null;
    /* TradingView's technical rating: each moving average votes buy when it is under the price, sell when above;
       each oscillator votes by its own rule; the two groups are averaged */
    var mav = []; Object.keys(MA).forEach(function (k) { if (MA[k] != null) mav.push(sgn(MA[k] < px, MA[k] > px)); });
    if (vw != null) mav.push(sgn(vw < px, vw > px)); if (hm != null) mav.push(sgn(hm < px, hm > px));
    var osv = [], r1 = last(rs, 1), c1 = last(cci, 1), w1 = last(wr, 1), a1 = last(ao, 1), m1 = n > 11 ? c[n - 2] - c[n - 12] : null, ad1 = last(adx, 1);
    if (x.rsi != null && r1 != null) osv.push(sgn(x.rsi < 30 && x.rsi > r1, x.rsi > 70 && x.rsi < r1));
    if (x.stk != null && x.std != null) osv.push(sgn(x.stk < 20 && x.std < 20 && x.stk > x.std, x.stk > 80 && x.std > 80 && x.stk < x.std));
    if (x.cci != null && c1 != null) osv.push(sgn(x.cci < -100 && x.cci > c1, x.cci > 100 && x.cci < c1));
    if (x.adx != null && ad1 != null && x.pdi != null) osv.push(sgn(x.adx > 20 && x.adx > ad1 && x.pdi > x.ndi, x.adx > 20 && x.adx > ad1 && x.pdi < x.ndi));
    if (last(ao) != null && a1 != null) osv.push(sgn(last(ao) > 0 && last(ao) > a1, last(ao) < 0 && last(ao) < a1));
    if (n > 11 && m1 != null) { var m0 = px - c[n - 11]; osv.push(sgn(m0 > m1, m0 < m1)); }
    if (last(mc) != null && sgl != null) osv.push(sgn(last(mc) > sgl, last(mc) < sgl));
    if (x.wr != null && w1 != null) osv.push(sgn(x.wr < -80 && x.wr > w1, x.wr > -20 && x.wr < w1));
    if (x.uo != null) osv.push(sgn(x.uo > 70, x.uo < 30));
    var avg = function (a) { return a.length ? a.reduce(function (s, q) { return s + q; }, 0) / a.length : null; };
    x.rtm = avg(mav); x.rto = avg(osv); x.rt = x.rtm == null ? x.rto : x.rto == null ? x.rtm : (x.rtm + x.rto) / 2;
    return x;
  }
  P._tech = tech;

  /* ================================================================ the columns */
  /* t: how a value shows and filters. pr price · pc percent (coloured) · pn percent (plain) · vo volume · nm number · rt rating ·
     tr trend · rg range bar · ma a moving average (green when the price is above it) */
  var F = {
    c: { t: 'pr', s: 'tk' }, p: { t: 'pc', s: 'tk' }, ch: { t: 'prc', s: 'tk' }, q: { t: 'vo', s: 'tk' }, hi: { t: 'pr', s: 'tk' }, lo: { t: 'pr', s: 'tk' },
    r: { t: 'rg', s: 'tk' }, vr: { t: 'pn', s: 'tk' }, rsih: { t: 'nm', s: 'site' }, tr: { t: 'tr', s: 'site' },
    pw: { t: 'pc', s: 'b' }, pm: { t: 'pc', s: 'b' }, p3: { t: 'pc', s: 'b' }, p6: { t: 'pc', s: 'b' }, pytd: { t: 'pc', s: 'b' }, py: { t: 'pc', s: 'b' },
    av: { t: 'vo', s: 'b' }, rv: { t: 'nm', s: 'b' }, vw: { t: 'pn', s: 'b' }, atr: { t: 'pn', s: 'b' },
    rt: { t: 'rt', s: 'b' }, rtm: { t: 'rt', s: 'b' }, rto: { t: 'rt', s: 'b' },
    rsi: { t: 'nm', s: 'b' }, stk: { t: 'nm', s: 'b' }, cci: { t: 'nm', s: 'b' }, adx: { t: 'nm', s: 'b' }, ao: { t: 'pc', s: 'b' }, mom: { t: 'pc', s: 'b' },
    macd: { t: 'pc', s: 'b' }, macs: { t: 'pc', s: 'b' }, wr: { t: 'nm', s: 'b' }, uo: { t: 'nm', s: 'b' },
    e20: { t: 'ma', s: 'b' }, e50: { t: 'ma', s: 'b' }, e200: { t: 'ma', s: 'b' }, s50: { t: 'ma', s: 'b' }, s200: { t: 'ma', s: 'b' },
    d200: { t: 'pc', s: 'b' }, x50: { t: 'pc', s: 'b' }, h52: { t: 'pr', s: 'b' }, l52: { t: 'pr', s: 'b' }, fh: { t: 'pc', s: 'b' }, pos52: { t: 'nm', s: 'b' }
  };
  var GROUPS = [['g_px', ['c', 'p', 'ch', 'hi', 'lo', 'r', 'h52', 'l52', 'fh', 'pos52']], ['g_vol', ['q', 'av', 'rv', 'vr', 'vw', 'atr']], ['g_perf', ['pw', 'pm', 'p3', 'p6', 'pytd', 'py']],
    ['g_rate', ['rt', 'rtm', 'rto']], ['g_osc', ['rsi', 'stk', 'cci', 'adx', 'ao', 'mom', 'macd', 'macs', 'wr', 'uo']], ['g_ma', ['e20', 'e50', 'e200', 's50', 's200', 'd200', 'x50']], ['g_site', ['rsih', 'tr']]];
  var TABS = { ov: ['c', 'p', 'q', 'rv', 'vr', 'rt', 'rsi', 'pw', 'tr'], pf: ['c', 'p', 'pw', 'pm', 'p3', 'p6', 'pytd', 'py', 'vw'], os: ['c', 'rto', 'rsi', 'stk', 'cci', 'adx', 'ao', 'mom', 'macd', 'wr', 'uo'],
    tf: ['c', 'rtm', 'e20', 'e50', 'e200', 's50', 's200', 'd200', 'x50', 'h52', 'fh'], my: ['c', 'p', 'q', 'rt', 'rsi', 'pw', 'pm', 'fh'] };
  var TAB_IDS = ['ov', 'pf', 'os', 'tf', 'my'];
  var RATE = ['sb', 'b', 'n', 's', 'ss'];
  function rateOf(v) { return v == null ? null : v > 0.5 ? 'sb' : v > 0.1 ? 'b' : v >= -0.1 ? 'n' : v >= -0.5 ? 's' : 'ss'; }
  /* ready-made screens: filters and a sort, like TradingView's */
  var PRE = [
    ['all', [], 'q', -1], ['gain', [['p', 'gt', 0]], 'p', -1], ['lose', [['p', 'lt', 0]], 'p', 1], ['vol', [], 'q', -1], ['volat', [], 'vr', -1],
    ['uvol', [['rv', 'gt', 2]], 'rv', -1], ['ob', [['rsi', 'gt', 70]], 'rsi', -1], ['os', [['rsi', 'lt', 30]], 'rsi', 1], ['sb', [['rt', 'in', ['sb']]], 'rt', -1],
    ['ss', [['rt', 'in', ['ss']]], 'rt', 1], ['h52', [['pos52', 'gt', 95]], 'pos52', -1], ['l52', [['pos52', 'lt', 5]], 'pos52', 1], ['a200', [['e200', 'pa']], 'd200', -1],
    ['b200', [['e200', 'pb']], 'd200', 1], ['gold', [['x50', 'gt', 0]], 'x50', -1], ['bw', [], 'pw', -1], ['bm', [], 'pm', -1]
  ];

  /* ================================================================ the saved state */
  var SC = S.get('ek_pro_scr2', null); if (!SC || typeof SC !== 'object') SC = {};
  function clean() {
    SC.m = SC.m === 'iran' || SC.m === 'loc' ? SC.m : 'crypto';
    SC.tab = TAB_IDS.indexOf(SC.tab) >= 0 ? SC.tab : 'ov';
    if (!SC.cols || typeof SC.cols !== 'object') SC.cols = {};
    TAB_IDS.forEach(function (t) { var a = Array.isArray(SC.cols[t]) ? SC.cols[t].filter(function (k) { return F[k]; }) : null; SC.cols[t] = a && a.length ? a : TABS[t].slice(); });
    SC.f = Array.isArray(SC.f) ? SC.f.filter(function (x) { return x && F[x.k] && /^(gt|lt|bt|in|pa|pb)$/.test(x.op); }) : [];
    SC.k = SC.k === 's' || F[SC.k] ? SC.k : 'q'; SC.d = SC.d === 1 ? 1 : -1;
    SC.scr = typeof SC.scr === 'string' ? SC.scr : 'p:all';
    SC.mine = Array.isArray(SC.mine) ? SC.mine.filter(function (x) { return x && typeof x.n === 'string'; }).slice(0, 40) : [];
  }
  clean();
  function save() { S.set('ek_pro_scr2', SC); }

  /* ================================================================ technicals: daily bars, kept 30 minutes */
  try { localStorage.removeItem('ek_pro_scrtech'); } catch (e) { } var TK = S.get('ek_pro_scrtech2', null); if (!TK || typeof TK !== 'object') TK = {};
  var TTL = 30 * 60e3, saveT = null;
  (function prune() { var now = Date.now(), n = 0; Object.keys(TK).forEach(function (k) { if (!TK[k] || now - TK[k].at > 6 * 3600e3) delete TK[k]; else n++; }); })();
  function keepTech() { clearTimeout(saveT); saveT = setTimeout(function () { if (!S.set('ek_pro_scrtech2', TK)) { var ks = Object.keys(TK).sort(function (a, b) { return TK[a].at - TK[b].at; }); ks.slice(0, ks.length >> 1).forEach(function (k) { delete TK[k]; }); S.set('ek_pro_scrtech2', TK); } }, 1500); }
  function fresh(s) { var e = TK[s]; return e && Date.now() - e.at < TTL; }
  function bars(sym) {
    var I = P.inst ? P.inst(sym) : null;
    if (!I || I.kind === 'usdt') {                                         /* the site's own candle store first (it answers where Binance does not) */
      var kl = function () { return P._klines ? P._klines(sym, '1d', 400) : P.history(sym, '1d', Date.now() - 400 * 864e5, Date.now()); };
      return (P.storeRows ? P.storeRows(sym, '1d', 400) : Promise.reject()).then(function (r) { if (!r || !r.rows || r.rows.length < 30 || r.last < Date.now() / 1000 - 3 * 86400) throw 0; return r.rows.slice(-400); }).catch(kl);
    }
    if (I.kind === 'xq' && P._klines) return P._klines(sym, '1d', 400);
    return P.history(sym, '1d', Date.now() - 400 * 864e5, Date.now());
  }
  var Q = { run: 0, busy: 0, done: 0, total: 0, list: [], on: null };
  function techStop() { Q.run++; Q.list = []; Q.busy = 0; }
  function techStart(list, onStep) {
    var my = ++Q.run; Q.list = list.filter(function (s) { return !fresh(s); }); Q.total = Q.list.length; Q.done = 0; Q.busy = 0; Q.on = onStep;
    if (!Q.total) { onStep && onStep(true); return; }
    function next() {
      if (my !== Q.run) return;
      if (!Q.list.length) { if (!Q.busy) { keepTech(); onStep && onStep(true); } return; }
      var s = Q.list.shift(); Q.busy++;
      bars(s).then(function (b) { var x = b && b.length ? tech(b) : null; if (x) TK[s] = { at: Date.now(), x: x }; else TK[s] = { at: Date.now(), x: null }; }, function () { TK[s] = { at: Date.now() - TTL + 5 * 60e3, x: null }; })
        .then(function () { if (my !== Q.run) return; Q.busy--; Q.done++; if (Q.done % 12 === 0) keepTech(); onStep && onStep(false); next(); });
    }
    for (var i = 0; i < 6; i++) next();
  }

  /* ================================================================ a row */
  function row(s, site) {
    var I = P.inst ? P.inst(s) : null, t = P.tickers.d[s] || (P.locTicker && P.locTicker(s)) || {}, m = site[s] || (I && site[I.base]) || {}, e = TK[s] && TK[s].x, o = { s: s };
    if (!(t.c > 0) && m.price > 0 && (!I || I.kind === 'usdt')) t = { c: m.price, chg: m.chg24, o: m.chg24 != null ? m.price / (1 + m.chg24 / 100) : null, q: m.qvol || m.vol24 };   /* Binance out of reach: the site's snapshot */
    o.tk = t; o.c = t.c > 0 ? t.c : null; o.p = t.chg != null && isFinite(t.chg) ? t.chg : null; o.ch = o.c != null && t.o > 0 ? o.c - t.o : null;
    o.q = t.q > 0 ? t.q : null; o.hi = t.h > 0 ? t.h : null; o.lo = t.l > 0 ? t.l : null;
    o.r = t.h > t.l ? Math.max(0, Math.min(1, (t.c - t.l) / (t.h - t.l))) : null; o.vr = t.l > 0 && t.h >= t.l ? (t.h - t.l) / t.l * 100 : null;
    o.rsih = m.rsi != null ? m.rsi : null; o.tr = m.trend || null;
    if (e) {
      ['av', 'vw', 'atr', 'rt', 'rtm', 'rto', 'rsi', 'stk', 'cci', 'adx', 'ao', 'mom', 'macd', 'macs', 'wr', 'uo', 'e20', 'e50', 'e200', 's50', 's200', 'h52', 'l52'].forEach(function (k) { o[k] = e[k] != null && isFinite(e[k]) ? e[k] : null; });
      var px = o.c; Object.keys(e.ref || {}).forEach(function (k) { var r = e.ref[k]; o[k] = px && r > 0 ? (px / r - 1) * 100 : null; });
      o.rv = o.q && e.av ? o.q / e.av : null;
      o.d200 = px && e.e200 ? (px / e.e200 - 1) * 100 : null; o.x50 = e.e50 && e.e200 ? (e.e50 / e.e200 - 1) * 100 : null;
      var H52 = px && e.h52 ? Math.max(e.h52, px) : e.h52, L52 = px && e.l52 ? Math.min(e.l52, px) : e.l52;
      o.fh = px && H52 ? (px / H52 - 1) * 100 : null; o.pos52 = px && H52 > L52 ? (px - L52) / (H52 - L52) * 100 : null;
    }
    return o;
  }
  function pass(o, f) {
    var v = o[f.k];
    if (f.op === 'pa' || f.op === 'pb') return v != null && o.c != null && (f.op === 'pa' ? o.c > v : o.c < v);
    if (f.op === 'in') { if (F[f.k].t === 'rt') return f.v && f.v.indexOf(rateOf(v)) >= 0; return f.v && f.v.indexOf(v) >= 0; }
    if (v == null || !isFinite(v)) return false;
    if (f.op === 'gt') return v > f.a; if (f.op === 'lt') return v < f.a;
    if (f.op === 'bt') return v >= Math.min(f.a, f.b) && v <= Math.max(f.a, f.b);
    return true;
  }
  function sortRows(rows, k, d) {
    var TR = { up: 2, range: 1, down: 0 };
    return rows.sort(function (a, b) {
      if (k === 's') return d * (a.s < b.s ? -1 : a.s > b.s ? 1 : 0);
      var va = k === 'tr' ? TR[a.tr] : a[k], vb = k === 'tr' ? TR[b.tr] : b[k], na = va == null || !isFinite(va), nb = vb == null || !isFinite(vb);
      if (na || nb) return na === nb ? 0 : na ? 1 : -1;
      return d * (va - vb);
    });
  }
  P._scr2 = { tech: tech, row: row, pass: pass, rateOf: rateOf, F: F, PRE: PRE, state: function () { return SC; }, TK: TK };

  /* ================================================================ showing a value */
  function n2(v, d) { return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function cell(k, o) {
    var v = o[k], t = F[k].t;
    if (t === 'rg') return v == null ? '<td>—</td>' : '<td><i class="pm-rg"><b style="left:' + (v * 100).toFixed(1) + '%"></b></i></td>';
    if (t === 'tr') return '<td>' + (v ? '<span class="pm-sxtr ' + esc(v) + '">' + esc(T('tr_' + v)) + '</span>' : '—') + '</td>';
    if (v == null || !isFinite(v)) return '<td class="pm-num pm-mu">—</td>';
    if (t === 'rt') { var r = rateOf(v); return '<td><span class="pm-sxrt ' + r + '">' + esc(T('rt_' + r)) + '</span></td>'; }
    if (t === 'pc') return '<td class="pm-num ' + (v > 0 ? 'up' : v < 0 ? 'dn' : '') + '">' + (v > 0 ? '+' : '') + n2(v, 2) + '%</td>';
    if (t === 'pn') return '<td class="pm-num">' + n2(v, 2) + '%</td>';
    if (t === 'vo') return '<td class="pm-num">' + P.fmtV(v) + '</td>';
    if (t === 'pr') { var ag = k === 'c' && P.pxAge ? P.pxAge(o.tk) : ''; return '<td class="pm-num">' + H.fmtP(o.s, v) + (ag ? '<small class="pm-old" dir="auto" title="' + esc(P.pxWhen(o.tk)) + '">' + esc(ag) + '</small>' : '') + '</td>'; }
    if (t === 'prc') return '<td class="pm-num ' + (v > 0 ? 'up' : v < 0 ? 'dn' : '') + '">' + (v > 0 ? '+' : '') + H.fmtP(o.s, v) + '</td>';
    if (t === 'ma') return '<td class="pm-num ' + (o.c > v ? 'up' : o.c < v ? 'dn' : '') + '">' + H.fmtP(o.s, v) + '</td>';
    var cls = '';
    if (k === 'rsi' || k === 'rsih') cls = v < 30 ? 'up' : v > 70 ? 'dn' : ''; else if (k === 'stk') cls = v < 20 ? 'up' : v > 80 ? 'dn' : ''; else if (k === 'cci') cls = v < -100 ? 'up' : v > 100 ? 'dn' : '';
    else if (k === 'wr') cls = v < -80 ? 'up' : v > -20 ? 'dn' : ''; else if (k === 'uo') cls = v > 70 ? 'up' : v < 30 ? 'dn' : ''; else if (k === 'rv') cls = v >= 2 ? 'hot' : '';
    return '<td class="pm-num ' + cls + '">' + n2(v, k === 'rv' ? 2 : k === 'pos52' ? 1 : 2) + (k === 'rv' ? '×' : '') + '</td>';
  }
  function plain(k, o) {                                                    /* for the CSV */
    var v = o[k]; if (v == null) return ''; var t = F[k].t;
    if (t === 'rt') return T('rt_' + rateOf(v)); if (t === 'tr') return T('tr_' + v); if (t === 'rg') return (v * 100).toFixed(1);
    return isFinite(v) ? String(+v.toPrecision(8)) : '';
  }
  function fdesc(f) {                                                       /* «RSI (14) < 30» */
    var nm = T('sx_' + f.k);
    if (f.op === 'pa' || f.op === 'pb') return T(f.op === 'pa' ? 'sxPa' : 'sxPb', { m: nm });
    if (f.op === 'in') return nm + ': ' + (f.v || []).map(function (x) { return T((F[f.k].t === 'rt' ? 'rt_' : 'tr_') + x); }).join(', ');
    var u = F[f.k].t === 'pc' || F[f.k].t === 'pn' ? '%' : '';
    if (f.op === 'bt') return nm + ' ' + A.loc(f.a) + u + '…' + A.loc(f.b) + u;
    return nm + (f.op === 'gt' ? ' > ' : ' < ') + A.loc(f.a) + u;
  }
  function usesTech() {
    var ks = SC.cols[SC.tab].concat(SC.f.map(function (f) { return f.k; })).concat([SC.k]);
    return ks.some(function (k) { return F[k] && F[k].s === 'b'; });
  }

  /* ================================================================ the window */
  P.screener = function () {
    var Qc = H.curQ(), LOC = H.isLocalQ(Qc), IRC = H.irCtx();
    if (SC.m === 'loc' && !LOC) SC.m = 'crypto'; if (SC.m === 'iran' && !IRC) SC.m = 'crypto';
    var f = h('<div class="pm-sx"><div class="pm-sxtop"><button type="button" class="pm-btn pm-sxscr" data-a="scr"></button><div class="pm-seg pm-sxm"><button type="button" data-m="crypto"></button>' + (LOC ? '<button type="button" data-m="loc"></button>' : '') + (IRC ? '<button type="button" data-m="iran"></button>' : '') + '</div>' +
      '<input class="pm-in pm-sxq" type="search" autocomplete="off"><span class="pm-sxpg" hidden><i><b></b></i><small></small></span><button type="button" class="pm-ib" data-a="csv"></button><button type="button" class="pm-ib" data-a="save"></button></div>' +
      '<div class="pm-sxtabs" role="tablist"></div><div class="pm-sxfl"></div><div class="pm-sxsum"></div>' +
      '<div class="pm-sxw"><table class="pm-sxt" dir="ltr"><thead></thead><tbody></tbody></table></div><p class="pm-note pm-sxnote"></p></div>');
    $('[data-m="crypto"]', f).textContent = T('scr_crypto'); if (IRC) $('[data-m="iran"]', f).textContent = T('scr_iran'); if (LOC) $('[data-m="loc"]', f).textContent = T('scr_loc', { c: Qc });
    var q = $('.pm-sxq', f); q.placeholder = T('scrSearch'); q.setAttribute('aria-label', T('scrSearch'));
    var csvB = $('[data-a="csv"]', f), saveB = $('[data-a="save"]', f); csvB.innerHTML = ic('down'); csvB.title = T('sxCsv'); csvB.setAttribute('aria-label', T('sxCsv'));
    saveB.innerHTML = ic('save'); saveB.title = T('sxSave'); saveB.setAttribute('aria-label', T('sxSave'));
    $('.pm-sxnote', f).textContent = T('sxNote');
    var site = {}, timer = null, busy = false, lastRows = [], ALLB = H.allb();
    function syms() {
      ALLB = H.allb();
      return SC.m === 'iran' ? (P.irList ? P.irList() : []).filter(function (s) { return !H.isSec(s); }) : SC.m === 'loc' ? ALLB.slice(0, 600).map(function (s) { return s + '_' + Qc; }) : ALLB.slice(0, 600);
    }
    function load() {
      if (busy || (!f.isConnected && timer)) return; busy = true;
      var go = function () {
        var L = syms(), jobs = [H.siteMarket().then(function (o) { site = o; })];
        if (SC.m === 'crypto' || SC.m === 'loc') {
          var B = SC.m === 'loc' ? ALLB.slice(0, 600) : L;
          for (var i = 0; i < B.length; i += 100) jobs.push(P._tkRest(B.slice(i, i + 100)).catch(function () { }));
          if (SC.m === 'loc' && P.quoteRate) jobs.push(P.quoteRate(Qc).load().catch(function () { }));
        } else H.want('screener', L);
        return Promise.all(jobs);
      };
      var done = function () { busy = false; paint(true); techMaybe(); };
      (SC.m !== 'iran' && !ALLB.length ? P.universe().then(function (u) { H.setAllb(u); }, function () { }) : Promise.resolve()).then(go).then(done, done);
    }
    /* technicals only when a column, a filter or the sort needs them; the busiest markets first */
    var pg = $('.pm-sxpg', f);
    function techMaybe() {
      if (!usesTech()) { pg.hidden = true; return; }
      var L = syms().map(function (s) { return row(s, site); }).sort(function (a, b) { return (b.q || 0) - (a.q || 0); }).map(function (o) { return o.s; });
      techStart(L, function (end) {
        if (!f.isConnected) { techStop(); return; }
        pg.hidden = end || !Q.total; if (!end) { $('b', pg).style.width = (Q.done / Q.total * 100).toFixed(1) + '%'; $('small', pg).textContent = T('sxTech', { a: A.loc(Q.done), b: A.loc(Q.total) }); }
        soon();
      });
    }
    var pend = null; function soon() { if (pend) return; pend = setTimeout(function () { pend = null; if (f.isConnected && !busy) paint(true); }, 700); }
    function scrName() {
      if (SC.scr.indexOf('u:') === 0) { var u = SC.mine[+SC.scr.slice(2)]; if (u) return u.n; }
      if (SC.scr.indexOf('p:') === 0) return T('ps_' + SC.scr.slice(2));
      return T('sxUnsaved');
    }
    function touched() { if (SC.scr.indexOf('p:') === 0 || SC.scr === '') SC.scr = ''; }
    /* light: a tick or a finished download repaints the numbers only, so a menu or a tab under the finger stays put */
    function paint(light) {
      if (timer && !f.isConnected) { clearInterval(timer); H.want('screener', []); return; }
      if (!light) chrome();
      body();
    }
    function chrome() {
      $('[data-a="scr"]', f).innerHTML = '<span></span>' + ic('chev'); $('[data-a="scr"] span', f).textContent = scrName();
      $$('[data-m]', f).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === SC.m); });
      $('.pm-sxtabs', f).innerHTML = TAB_IDS.map(function (t) { return '<button type="button" role="tab" data-tab="' + t + '" class="' + (SC.tab === t ? 'on' : '') + '" aria-selected="' + (SC.tab === t) + '">' + esc(T('sxt_' + t)) + '</button>'; }).join('');
      /* the filter pills: the active ones, then the common fields not yet used, then «+ Filter» and «clear» */
      var used = {}; SC.f.forEach(function (x) { used[x.k] = 1; });
      var quick = ['c', 'p', 'q', 'rv', 'rt', 'rsi', 'pw', 'pm'].filter(function (k) { return !used[k]; });
      $('.pm-sxfl', f).innerHTML = SC.f.map(function (x, i) { return '<button type="button" class="pm-sxpill on" data-fi="' + i + '"><span></span><i data-fx="' + i + '" aria-label="' + esc(T('sxRemove')) + '">×</i></button>'; }).join('') +
        quick.map(function (k) { return '<button type="button" class="pm-sxpill" data-fk="' + k + '"><span></span>' + ic('chev') + '</button>'; }).join('') +
        '<button type="button" class="pm-sxpill add" data-a="addf">+ <span></span></button>' + (SC.f.length ? '<button type="button" class="pm-sxpill clr" data-a="clr"></button>' : '');
      SC.f.forEach(function (x, i) { $('[data-fi="' + i + '"] span', f).textContent = fdesc(x); });
      quick.forEach(function (k) { $('[data-fk="' + k + '"] span', f).textContent = T('sx_' + k); });
      $('[data-a="addf"] span', f).textContent = T('sxFilter'); var cl = $('[data-a="clr"]', f); if (cl) cl.textContent = T('sxClear');
      var cols = SC.cols[SC.tab];
      var th = function (k, cls) { var on = SC.k === k; return '<th data-k="' + k + '" class="' + (cls || '') + (on ? ' on' : '') + '" title="' + esc(k === 's' ? '' : T('sd_' + k)) + '"><span>' + esc(k === 's' ? T('sc_s') : T('sx_' + k)) + (on ? (SC.d > 0 ? ' ▲' : ' ▼') : '') + '</span>' + (k === 's' ? '' : '<i class="pm-sxi" data-info="' + k + '">i</i>') + '</th>'; };
      $('thead', f).innerHTML = '<tr>' + th('s', 'pm-sxs') + cols.map(function (k) { return th(k); }).join('') + '<th class="pm-sxadd"><button type="button" class="pm-ib" data-a="cols" title="' + esc(T('sxCols')) + '" aria-label="' + esc(T('sxCols')) + '">' + ic('plus') + '</button></th></tr>';
    }
    function body() {
      var all = syms().map(function (s) { return row(s, site); }).filter(function (o) { return o.c > 0; });
      var qq = q.value.trim().toUpperCase(), rows = all.filter(function (o) { return SC.f.every(function (x) { return pass(o, x); }); });
      if (qq) rows = rows.filter(function (o) { return o.s.indexOf(qq) >= 0 || P.pair(o.s).toUpperCase().indexOf(qq) >= 0; });
      rows = sortRows(rows, SC.k, SC.d); lastRows = rows;
      var up = all.filter(function (o) { return o.p > 0; }).length, dn = all.filter(function (o) { return o.p < 0; }).length;
      $('.pm-sxsum', f).innerHTML = all.length ? '<b>' + esc(T('sxMatches', { n: A.loc(rows.length), t: A.loc(all.length) })) + '</b><span>' + esc(T('scrSum', { u: A.loc(up), d: A.loc(dn), m: '' }).replace(/[·\s]+[^·]*$/, '')) + '</span><i class="pm-brd"><b style="width:' + (up + dn ? up / (up + dn) * 100 : 50).toFixed(1) + '%"></b></i>' : esc(T('loading'));
      var cols = SC.cols[SC.tab], star = H.siteList();
      $('tbody', f).innerHTML = rows.slice(0, 600).map(function (o) {
        var on = star.indexOf(o.s) >= 0;
        return '<tr data-s="' + esc(o.s) + '"><td class="pm-sxs"><button type="button" class="pm-ib pm-star' + (on ? ' on' : '') + '" data-star="' + esc(o.s) + '" aria-label="' + esc(T('addSym')) + '">' + (on ? '★' : '☆') + '</button><span class="pm-scs"><img src="' + esc(P.logo(o.s)) + '" alt="" width="18" height="18" loading="lazy">' + H.label(o.s) + '</span></td>' +
          cols.map(function (k) { return cell(k, o); }).join('') + '<td></td></tr>';
      }).join('') || '<tr><td colspan="' + (cols.length + 2) + '" class="pm-sxnone">' + esc(all.length ? T('noMatch') : T('loading')) + '</td></tr>';
    }

    /* ---- the popovers */
    function filterPop(anchor, k, idx) {
      var cur = idx != null ? SC.f[idx] : null, t = F[k].t, isSet = t === 'rt' || t === 'tr';
      var ops = isSet ? ['in'] : t === 'ma' ? ['pa', 'pb', 'gt', 'lt', 'bt'] : ['gt', 'lt', 'bt'];
      var box = h('<div class="pm-sxfp"><b class="pm-sxfh"></b><p class="pm-sxfd"></p>' + (isSet ? '<div class="pm-sxset"></div>' : '<select class="pm-in"></select><div class="pm-sxfv"><input class="pm-in" type="number" step="any" inputmode="decimal"><input class="pm-in" type="number" step="any" inputmode="decimal"></div>') +
        '<div class="pm-row"><button type="button" class="pm-btn pri" data-ok></button>' + (cur ? '<button type="button" class="pm-btn" data-rm></button>' : '') + '</div></div>');
      $('.pm-sxfh', box).textContent = T('sx_' + k); $('.pm-sxfd', box).textContent = T('sd_' + k);
      $('[data-ok]', box).textContent = T('sxApply'); var rm = $('[data-rm]', box); if (rm) rm.textContent = T('sxRemove');
      if (isSet) {
        var vals = t === 'rt' ? RATE : ['up', 'range', 'down'], have = cur && cur.v ? cur.v : [];
        $('.pm-sxset', box).innerHTML = vals.map(function (v) { return '<label><input type="checkbox" value="' + v + '"' + (have.indexOf(v) >= 0 ? ' checked' : '') + '><span class="' + (t === 'rt' ? 'pm-sxrt ' + v : 'pm-sxtr ' + v) + '"></span></label>'; }).join('');
        $$('.pm-sxset span', box).forEach(function (s, i) { s.textContent = T((t === 'rt' ? 'rt_' : 'tr_') + vals[i]); });
      } else {
        var sel = $('select', box), ins = $$('.pm-sxfv input', box);
        sel.innerHTML = ops.map(function (o) { return '<option value="' + o + '"></option>'; }).join(''); $$('option', sel).forEach(function (o, i) { o.textContent = T('op_' + ops[i]); });
        sel.value = cur ? cur.op : ops[0]; if (cur) { if (cur.a != null) ins[0].value = cur.a; if (cur.b != null) ins[1].value = cur.b; }
        var vis = function () { var o = sel.value; ins[0].hidden = o === 'pa' || o === 'pb'; ins[1].hidden = o !== 'bt'; ins[0].placeholder = o === 'bt' ? T('sxFrom') : T('sxValue'); ins[1].placeholder = T('sxTo'); };
        sel.onchange = vis; vis();
        ins.forEach(function (i) { i.onkeydown = function (e) { if (e.key === 'Enter') $('[data-ok]', box).click(); }; });
      }
      $('[data-ok]', box).onclick = function () {
        var nf = { k: k };
        if (isSet) { nf.op = 'in'; nf.v = $$('.pm-sxset input', box).filter(function (i) { return i.checked; }).map(function (i) { return i.value; }); if (!nf.v.length) nf = null; }
        else {
          nf.op = $('select', box).value; var a = parseFloat($$('.pm-sxfv input', box)[0].value), b = parseFloat($$('.pm-sxfv input', box)[1].value);
          if (nf.op === 'gt' || nf.op === 'lt') { if (!isFinite(a)) nf = null; else nf.a = a; }
          else if (nf.op === 'bt') { if (!isFinite(a) || !isFinite(b)) nf = null; else { nf.a = a; nf.b = b; } }
        }
        A.closeMenu();
        if (!nf) { if (idx != null) SC.f.splice(idx, 1); } else if (idx != null) SC.f[idx] = nf; else SC.f.push(nf);
        touched(); save(); paint(); techMaybe();
      };
      if (rm) rm.onclick = function () { A.closeMenu(); SC.f.splice(idx, 1); touched(); save(); paint(); };
      A.menu(anchor, [{ html: box }]);
      var first = $('input:not([hidden]),select', box); if (first && !(P.isMob && P.isMob())) setTimeout(function () { try { first.focus(); } catch (e) { } }, 30);
    }
    function fieldMenu(anchor, pick, mark) {
      var items = [];
      GROUPS.forEach(function (g) { items.push({ head: T(g[0]) }); g[1].forEach(function (k) { items.push({ label: T('sx_' + k), hint: T('sd_' + k), on: mark && mark(k), stay: !!mark, act: function (b) { pick(k, b); } }); }); });
      var m = A.menu(anchor, items); if (m) m.classList.add('pm-sxmenu');
    }
    function colsMenu(anchor) {
      fieldMenu(anchor, function (k, b) {
        var a = SC.cols[SC.tab], i = a.indexOf(k);
        if (i >= 0) { if (a.length > 1) a.splice(i, 1); } else a.push(k);
        if (b) b.classList.toggle('on', a.indexOf(k) >= 0);
        save(); paint(); techMaybe();
      }, function (k) { return SC.cols[SC.tab].indexOf(k) >= 0; });
      var m = $('.pm-menu.pm-sxmenu'); if (m) { var r = h('<button type="button" class="pm-mi pm-sxreset"><span></span></button>'); $('span', r).textContent = T('sxColReset'); r.onclick = function () { SC.cols[SC.tab] = TABS[SC.tab].slice(); save(); A.closeMenu(); paint(); techMaybe(); }; m.insertBefore(r, m.firstChild); }
    }
    function usePreset(p) { SC.f = p[1].map(function (x) { var o = { k: x[0], op: x[1] }; if (x[1] === 'in') o.v = x[2].slice(); else if (x[2] != null) o.a = x[2]; return o; }); SC.k = p[2]; SC.d = p[3]; SC.scr = 'p:' + p[0]; save(); paint(); techMaybe(); }
    function snap() { return { f: JSON.parse(JSON.stringify(SC.f)), k: SC.k, d: SC.d, tab: SC.tab, cols: SC.cols[SC.tab].slice() }; }
    function useMine(i) { var u = SC.mine[i]; if (!u) return; SC.f = JSON.parse(JSON.stringify(u.f || [])); SC.k = u.k || 'q'; SC.d = u.d === 1 ? 1 : -1; if (u.tab) SC.tab = u.tab; if (u.cols && u.cols.length) SC.cols[SC.tab] = u.cols.slice(); clean(); SC.scr = 'u:' + i; save(); paint(); techMaybe(); }
    function saveAs() { A.ask(T('sxName'), scrName() === T('sxUnsaved') ? '' : scrName(), function (n) { if (!n) return; var o = snap(); o.n = n; SC.mine.push(o); SC.scr = 'u:' + (SC.mine.length - 1); save(); A.toast(T('sxSaved')); reopen(); }); }
    function saveCur() { if (SC.scr.indexOf('u:') === 0 && SC.mine[+SC.scr.slice(2)]) { var i = +SC.scr.slice(2), o = snap(); o.n = SC.mine[i].n; SC.mine[i] = o; save(); A.toast(T('sxSaved')); } else saveAs(); }
    function reopen() { P.screener(); }
    function scrMenu(anchor) {
      var items = [{ head: T('sxPresets') }];
      PRE.forEach(function (p) { items.push({ label: T('ps_' + p[0]), on: SC.scr === 'p:' + p[0], act: function () { usePreset(p); } }); });
      items.push({ sep: 1 }, { head: T('sxMine') });
      if (!SC.mine.length) items.push({ label: T('sxNoMine'), disabled: true });
      SC.mine.forEach(function (u, i) { items.push({ label: u.n, on: SC.scr === 'u:' + i, act: function () { useMine(i); } }); });
      items.push({ sep: 1 }, { label: T('sxSave'), icon: 'save', act: saveCur }, { label: T('sxSaveAs'), act: saveAs });
      if (SC.scr.indexOf('u:') === 0 && SC.mine[+SC.scr.slice(2)]) {
        var ui = +SC.scr.slice(2);
        items.push({ label: T('sxRename'), act: function () { A.ask(T('sxName'), SC.mine[ui].n, function (n) { if (n) { SC.mine[ui].n = n; save(); } reopen(); }); } },
          { label: T('sxDel'), act: function () { SC.mine.splice(ui, 1); SC.scr = 'p:all'; save(); paint(); } });
      }
      A.menu(anchor, items);
    }
    function csv() {
      var cols = SC.cols[SC.tab], lines = [[T('sc_s')].concat(cols.map(function (k) { return T('sx_' + k); }))];
      lastRows.forEach(function (o) { lines.push([P.pair(o.s)].concat(cols.map(function (k) { return plain(k, o); }))); });
      A.download('screener-' + new Date().toISOString().slice(0, 10) + '.csv', '﻿' + lines.map(function (r) { return r.map(function (x) { x = String(x); return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(','); }).join('\n'), 'text/csv');
    }
    var tipEl = null;
    function tip(th, k) {
      if (tipEl) { var same = tipEl._k === k; tipEl.remove(); tipEl = null; if (same) return; }
      tipEl = h('<div class="pm-sxtip" role="tooltip"><b></b><p></p></div>'); tipEl._k = k; $('b', tipEl).textContent = T('sx_' + k); $('p', tipEl).textContent = T('sd_' + k);
      f.appendChild(tipEl); var r = th.getBoundingClientRect(), R = f.getBoundingClientRect();
      tipEl.style.top = (r.bottom - R.top + 4) + 'px'; tipEl.style.left = Math.max(0, Math.min(R.width - tipEl.offsetWidth, r.left - R.left)) + 'px';
    }

    f.addEventListener('click', function (e) {
      var g = e.target;
      if (tipEl && !g.closest('[data-info]')) { tipEl.remove(); tipEl = null; }
      var st = g.closest('[data-star]'); if (st) { var s = st.getAttribute('data-star'), a = H.siteList(), i = a.indexOf(s); if (i >= 0) a.splice(i, 1); else a.push(s); H.setSiteList(a); H.redraw(); paint(); return; }
      var inf = g.closest('[data-info]'); if (inf) { e.stopPropagation(); tip(inf.closest('th'), inf.getAttribute('data-info')); return; }
      var thk = g.closest('th[data-k]'); if (thk) { var k = thk.getAttribute('data-k'); SC.d = SC.k === k ? -SC.d : k === 's' ? 1 : -1; SC.k = k; touched(); save(); paint(); techMaybe(); return; }
      var a2 = g.closest('[data-a]'); if (a2) {
        var w = a2.getAttribute('data-a');
        if (w === 'cols') colsMenu(a2); else if (w === 'scr') scrMenu(a2); else if (w === 'csv') csv(); else if (w === 'save') saveCur();
        else if (w === 'addf') fieldMenu(a2, function (k) { setTimeout(function () { filterPop(a2, k, null); }, 0); });
        else if (w === 'clr') { SC.f = []; touched(); save(); paint(); }
        return;
      }
      var fx = g.closest('[data-fx]'); if (fx) { SC.f.splice(+fx.getAttribute('data-fx'), 1); touched(); save(); paint(); return; }
      var fi = g.closest('[data-fi]'); if (fi) { var j = +fi.getAttribute('data-fi'); filterPop(fi, SC.f[j].k, j); return; }
      var fk = g.closest('[data-fk]'); if (fk) { filterPop(fk, fk.getAttribute('data-fk'), null); return; }
      var tb = g.closest('[data-tab]'); if (tb) { SC.tab = tb.getAttribute('data-tab'); save(); paint(); techMaybe(); return; }
      var m = g.closest('[data-m]'); if (m) { SC.m = m.getAttribute('data-m'); save(); techStop(); paint(); load(); return; }
      var r = g.closest('tr[data-s]'); if (r) { A.closeModal(); A.applySym(r.getAttribute('data-s')); }
    });
    var qp = function () { paint(true); }; q.oninput = A.debounce ? A.debounce(qp, 150) : qp;
    var off = P.tickers.on(soon);
    var md = A.modal(T('sxTitle'), f, { wide: true, nofocus: true, onclose: function () { clearInterval(timer); off(); techStop(); H.want('screener', []); } });
    if (md) md.classList.add('pm-sxm2');
    paint(); load();
    timer = setInterval(function () { if (!f.isConnected) { clearInterval(timer); off(); techStop(); return; } if (!document.hidden && SC.m !== 'iran') load(); }, 60000);
  };
})();
