/* entekhab.net — /market/ 3D view («نمای سه‌بعدی»). Author: Omid Dabbaghchi Mokri
   The chart's own market in three dimensions, and the whole market as one landscape, drawn with three.js (r128, MIT,
   self-hosted in /assets/vendor/three and fetched only when the view is opened). Nothing here is estimated:
     candles       Binance's public candles of the chart's coin (the chart's own candles where Binance does not answer)
     bought/sold   Binance's public 1-minute candles (3 minutes … 1 hour for long spans) carry the volume that bought from
                   the sellers' orders (taker buy) and the rest, that sold into the buyers'. Each minute's bought and sold
                   volume is spread over the prices that minute traded at, in proportion: a price row is exact to the
                   minute, not to the trade. From the moment the view is open, every public trade (Binance's trade
                   stream; Bybit's where Binance does not answer) is added at its own price instead.
     liquidations  Binance futures' and Bybit's public liquidation streams, from the moment the view is open; for BTC, ETH and SOL
                   also the biggest of the last day, which the site's own server listens to (no free source keeps old ones).
     the book      Binance's public order book (5000 levels a side), read when "ahead" is switched on.
     the cone      the coin's own realised volatility: ±1 and ±2 standard deviations of its recent moves, widening with the
                   square root of time. A range of usual moves, not a forecast.
     whole market  Binance's USDT markets by 24-hour volume and their candles; each line is the market's move divided by
                   its own usual move, so a quiet coin and a wild one share one scale.
   The view covers the chart area; every control has a keyboard key, a touch gesture and a label in the reader's language. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {};
  var d = document, A = null, THREE = null;
  var API = 'https://data-api.binance.vision/api/v3/', FAPI = 'https://fapi.binance.com/fapi/v1/';
  var WS_BN = 'wss://data-stream.binance.vision/ws/', WS_BNF = 'wss://fstream.binance.com/ws/', WS_BY = 'wss://stream.bybit.com/v5/public/linear';
  var THREE_URL = '/assets/vendor/three/three.min.js?v=128';
  var LS = 'ek_m3d', SYM_OK = /^[A-Z0-9]{1,15}$/;
  var STABLE = /^(USDC|FDUSD|TUSD|USDP|DAI|BUSD|EUR|EURI|AEUR|USD1|USDE|XUSD|RLUSD|PYUSD|BFUSD|USTC|PAXG|XAUT|WBTC|WBETH|BNSOL|BETH|USDS|GBP|TRY|BRL|ARS|ZAR|JPY|MXN|PLN|RON|UAH|COP|CZK|IDRT|BIDR|NGN|RUB|BVND|VAI|SUSD|UST|USDD)$/;
  var LEV = /(UP|DOWN|BULL|BEAR)$/;
  var IV = { '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '6h': 21600, '8h': 28800, '12h': 43200, '1d': 86400, '3d': 259200, '1w': 604800 };
  var LADDER = [60, 180, 300, 900, 1800, 3600, 7200, 14400, 21600, 43200, 86400, 259200, 604800];
  var CAMS = ['front', 'turned', 'tape', 'profile', 'above', 'whole', 'ride'], MODES = ['floors', 'walls', 'days', 'fan', 'plan', 'level', 'hours'], MFILE = { level: 'm3p', hours: 'm3p', floors: 'm3m', walls: 'm3v', days: 'm3m', fan: 'm3t', plan: 'm3t' };   /* views with a scene of their own, opened from the same row, and their files */
  var STYLES = ['candles', 'life', 'weave', 'blocks', 'two', 'net', 'imb'];
  var TOGS = ['liq', 'prof', 'relief', 'netf', 'flow', 'call', 'strip'];
  var FOC = ['style', 'prof', 'relief', 'call', 'netf', 'flow'];   /* what the strategy layer keeps apart: its own look of the chart, and the one before it */
  /* every layer has settings of its own: size, opacity, the least amount it shows, its place and its colours ('' = the view's own colour). What a layer cannot have it does not offer */
  var LDEF = {
    liq: { sz: 1, op: 1, min: 0, pos: 'by', a: '', b: '' }, prof: { sz: 1, op: 1, pos: 'day', a: '', b: '' }, relief: { sz: 1, op: 1, min: 0, pos: 'near', a: '' }, netf: { sz: 1, min: 0, a: '', b: '' }, call: { sz: 1, op: 1, n: 9 },
    strip: { sz: 1, op: 1, a: '', b: '' }, form: { sz: 1, op: 1, a: '', b: '' }, candles: { sz: 1, a: '', b: '' }, draws: { sz: 1, op: 1, pos: 'on' }, ahead: { op: 1, min: 0, a: '' }, flow: { sz: 1, op: 1, n: 3, a: '', b: '' } };
  var LOPT = { liq: { min: [0, 1e4, 5e4, 1e5, 25e4, 5e5], pos: ['by', 'top', 'floor'] }, prof: { pos: ['day', 'right'] }, relief: { min: [0, 0.1, 0.25, 0.5], pos: ['near', 'far'] }, netf: { min: [0, 0.1, 0.25, 0.5] }, call: { n: [3, 5, 9] }, flow: { n: [1, 3, 9] }, draws: { pos: ['on', 'sheet'] }, ahead: { min: [0, 0.25, 0.5, 0.75] } };
  function lsane(L) {
    var o = {}; if (!L || typeof L !== 'object') return o;
    Object.keys(LDEF).forEach(function (k) {
      var q = L[k], r = {}; if (!q || typeof q !== 'object') return;
      Object.keys(LDEF[k]).forEach(function (f) {
        var v = q[f], op = LOPT[k] && LOPT[k][f]; if (v == null || v === LDEF[k][f]) return;
        if (op) { if (op.indexOf(v) >= 0) r[f] = v; } else if (f === 'a' || f === 'b') { if (/^#[0-9a-f]{6}$/i.test(v)) r[f] = v; } else if (typeof v === 'number' && isFinite(v)) r[f] = clamp(v, f === 'op' ? 0.15 : 0.5, f === 'op' ? 1 : 2);
      });
      if (Object.keys(r).length) o[k] = r;
    }); return o;
  }
  function ly(k) { return Object.assign({}, LDEF[k], C && C.ly && C.ly[k]); }
  function lcol(k, f, def) { var v = C && C.ly && C.ly[k] && C.ly[k][f]; return v ? v : def; }
  var RATIO = 4;                       /* an imbalance: one side traded at least 4 times the other at one price */
  var WX = 120, HY0 = 56, HY = HY0, DZ = 13;      /* scene units: the span's width, the price range's height, the longest volume bar */
  var REDUCE = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  var MOBILE = window.matchMedia && matchMedia('(max-width: 760px), (pointer: coarse)').matches;

  /* ---------------------------------------------------------------- small helpers */
  function T(k, a) { return A ? A.T(k, a) : k; }
  function h(s) { var t = d.createElement('template'); t.innerHTML = s.trim(); return t.content.firstChild; }
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  /* the start of the bar that holds time t: weeks start on Monday 00:00 UTC, as on the chart and at Binance (the epoch was a Thursday) */
  function floorT(t, sec) { var off = sec % 604800 === 0 ? 345600 : 0; return Math.floor((t - off) / sec) * sec + off; }
  /* the new face (m3u.js): shown to the owner first; until his word it is only on where ek_m3u is set */
  var NU = null;
  /* two pictures the owner has not seen yet: in this browser alone, until he says yes */
  function nu() { if (NU == null) { try { NU = localStorage.getItem('ek_m3u') !== '0'; } catch (e) { NU = true; } } return NU; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v) { v = +v; return isFinite(v) ? v : NaN; }
  function fp(p) { return P.fmt ? P.fmt(p) : (+p).toFixed(2); }
  function fv(v) { return P.fmtV ? P.fmtV(v) : String(Math.round(v)); }
  function fsv(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + fv(Math.abs(v)); }
  function usd(v) { return '$' + fv(v); }
  function pct(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(Math.abs(v) >= 100 ? 0 : 1) + '%'; }
  function ltr(s) { return '\u2066' + s + '\u2069'; }      /* numbers keep their own order inside right-to-left text */
  function cfg() { var c = P.store ? P.store.get(LS, null) : null; c = c && typeof c === 'object' ? c : {};
    return { cam: CAMS.indexOf(c.cam) >= 0 && c.cam !== 'whole' && c.cam !== 'ride' ? c.cam : 'turned', style: STYLES.indexOf(c.style) >= 0 ? c.style : 'imb',
      prof: c.prof !== false, relief: !!c.relief, call: c.call !== false, netf: !!c.netf, flow: !!c.flow, draws: c.draws !== false, ahead: !!c.ahead, liq: c.liq !== false, strip: c.strip !== false, ly: lsane(c.ly),
      ours: c.ours !== false, corr: c.corr !== false, otab: c.otab == null ? !MOBILE && innerWidth >= 1100 : !!c.otab, foc: !!c.foc, alt: c.alt && typeof c.alt === 'object' && STYLES.indexOf(c.alt.style) >= 0 ? c.alt : null,
      sort: c.sort === 'strong' ? 'strong' : 'like', nmk: [40, 80, 150, 250].indexOf(c.nmk) >= 0 ? c.nmk : (MOBILE ? 40 : 150), speed: [1, 2, 4].indexOf(c.speed) >= 0 ? c.speed : 1 }; }
  var C = null;
  function saveCfg() { if (P.store) P.store.set(LS, C); }
  /* the strategy is read best on plain candles: switching it on brings its own look (candles alone, until the reader adds more),
     switching it off brings back the look that was there before */
  function focus(on) {
    if (!!C.foc === !!on) return false;
    var cur = {}, alt = C.alt || { style: 'candles', prof: false, relief: false, call: false, netf: false, flow: false };
    FOC.forEach(function (k) { cur[k] = C[k]; C[k] = k === 'style' ? alt[k] : !!alt[k]; }); C.alt = cur; C.foc = !!on; saveCfg(); return true;
  }
  function niceStep(raw) {
    if (!(raw > 0)) return 1; var e = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / e, k = m < 1.5 ? 1 : m < 2.25 ? 2 : m < 3.5 ? 2.5 : m < 7.5 ? 5 : 10;
    return +(k * e).toPrecision(6);
  }
  function getJSON(url, ms) { return P.getJSON ? P.getJSON(url, ms || 12000) : fetch(url).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }); }
  function tzName() { var z = A && A.st().tz; return !z || z === 'local' ? undefined : z; }
  var DF = {};
  function dfmt(kind) {
    var lang = (d.documentElement.getAttribute('lang') || 'en').split('-')[0], k = lang + '|' + (tzName() || '') + '|' + kind + '|' + (A && A.st().cal);
    if (DF[k]) return DF[k];
    var o = { timeZone: tzName(), hourCycle: 'h23' };
    if (kind === 'day') { o.weekday = 'short'; o.day = 'numeric'; o.month = 'short'; }
    else if (kind === 'full') { o.weekday = 'short'; o.day = 'numeric'; o.month = 'short'; o.hour = '2-digit'; o.minute = '2-digit'; }
    else if (kind === 'mon') { o.month = 'long'; o.year = 'numeric'; }
    var cal = A && A.st().cal === 'jalali' ? 'persian' : 'gregory', loc = (lang === 'fa' ? 'fa-IR' : lang === 'ckb' ? 'ckb-IQ' : lang) + '-u-ca-' + cal + '-nu-latn';
    try { DF[k] = new Intl.DateTimeFormat(loc, o); } catch (e) { try { o.timeZone = undefined; DF[k] = new Intl.DateTimeFormat('en-GB', o); } catch (e2) { DF[k] = { format: function (x) { return x.toISOString().slice(0, 16); } }; } }
    return DF[k];
  }
  function fday(t) { try { return dfmt('day').format(new Date(t * 1000)); } catch (e) { return ''; } }
  function ffull(t) { try { return dfmt('full').format(new Date(t * 1000)); } catch (e) { return ''; } }
  function fmon(t) { try { return dfmt('mon').format(new Date(t * 1000)); } catch (e) { return ''; } }
  function tzOff(t) { return A && A.tzOffset ? A.tzOffset(t) : 0; }
  function ivName(sec) { var k = Object.keys(IV).filter(function (x) { return IV[x] === sec; })[0]; return k || (sec >= 3600 ? sec / 3600 + 'h' : sec / 60 + 'm'); }
  function colName(sec) { return A && A.tfLabel ? A.tfLabel(ivName(sec)) : ivName(sec); }

  /* ---------------------------------------------------------------- the engine, fetched once */
  var threeP = null;
  function loadThree() {
    if (window.THREE && window.THREE.REVISION) { THREE = window.THREE; return Promise.resolve(THREE); }
    if (threeP) return threeP;
    threeP = new Promise(function (res, rej) {
      var s = d.createElement('script'); s.src = THREE_URL; s.async = true;
      s.onload = function () { if (window.THREE) { THREE = window.THREE; res(THREE); } else rej(new Error('three')); };
      s.onerror = function () { threeP = null; rej(new Error('three')); };
      d.head.appendChild(s);
    });
    return threeP;
  }
  /* the strategy, the cut and the ruler (m3x.js) come with it */
  var xP = null;
  function loadX() {
    if (P.m3x) return Promise.resolve(); if (xP) return xP;
    xP = new Promise(function (res) { var s = d.createElement('script'); s.src = '/assets/pro/m3x.js?v=' + P.M3D_V; s.async = true; s.onload = function () { if (P.m3x) P.m3x.init(K); res(); }; s.onerror = function () { xP = null; res(); }; d.head.appendChild(s); });
    xP = Promise.all([xP, loadMd('m3r'), nu() ? loadMd('m3u') : 0, nu() ? loadMd('m3z') : 0]).then(function () { });      /* and the bar replay */
    return xP;
  }
  /* the price form Warp and Weft (m3w.js + tarpod.js) comes only when it is picked; until then, and where the finer candles are missing, plain candles stand in */
  var wP = null;
  function weaving() { return C.style === 'weave' && V && V.M && V.M.fp && P.m3w && P.m3w.ready(); }
  function loadW() {
    if (P.m3w && P.m3w.ready()) return Promise.resolve(true); if (wP) return wP;
    wP = (P.m3w ? Promise.resolve() : new Promise(function (res, rej) { var s = d.createElement('script'); s.src = '/assets/pro/m3w.js?v=' + P.M3D_V; s.async = true; s.onload = res; s.onerror = function () { rej(new Error('m3w')); }; d.head.appendChild(s); }))
      .then(function () { return P.m3w ? P.m3w.init(K) : false; }).then(function (ok) { wP = null; return ok; }, function () { wP = null; return false; });
    return wP;
  }
  /* Trend Life (m3j.js on life.js and lifeview.js, which the page already has): fetched when it is picked, plain candles until then */
  function living() { return C.style === 'life' && !!V && !!V.M && !!P.m3j && P.m3j.ready(); }
  function needJ() { if (C.style !== 'life' || !V || !V.M || P.m3j || !P.LifeView) return; loadMd('m3j').then(function (ok) { if (ok && V && V.mode === 'one' && C.style === 'life') { K.rebuild(); lodCheck(); } }); }
  /* the timeframe floors and the similar days (m3m.js), fetched when one of them is opened */
  var mP = {};
  function inMode() { return !!V && MODES.indexOf(V.mode) >= 0; }
  function mv() { return inMode() ? P[MFILE[V.mode]] : null; }
  function loadMd(f) {
    if (P[f]) return Promise.resolve(true); if (mP[f]) return mP[f];
    return mP[f] = new Promise(function (res) { var s = d.createElement('script'); s.src = '/assets/pro/' + f + '.js?v=' + P.M3D_V; s.async = true; s.onload = function () { if (P[f]) P[f].init(K); mP[f] = null; res(!!P[f]); }; s.onerror = function () { mP[f] = null; res(false); }; d.head.appendChild(s); });
  }
  function unpull() { if (V.sx || V.sy) { V.sx = V.sy = 1; HY = HYB; K.HY = HY; } }      /* the other pictures have axes of their own */
  function enterMode(k) {
    unpull();
    var my = ++V.gen, f = MFILE[k], go = function () { if (!V || V.gen !== my) return; loading(false); P[f].enter(k); };
    if (mv()) mv().leave(); if (V.cam_ === 'ride') V.cam_ = 'turned'; playOff(); hideTip(); msg(''); V.mode = k; V.tw = null; V.inert = null; setWX(); paintUi();
    if (P[f]) return go();
    clearRoot(); V.dirty = true; V.ui.leg.innerHTML = ''; loading(true, '', null);
    loadMd(f).then(function (ok) { if (ok) go(); else if (V && V.gen === my) { loading(false); msg(T('m3_fail', { e: '3D' }), function () { msg(''); enterMode(k); }); } });
  }
  function needW() { if (C.style !== 'weave' || !V || !V.M || !V.M.fp || (P.m3w && P.m3w.ready())) return; loadW().then(function (ok) { if (ok && V && C.style === 'weave') { K.rebuild(); lodCheck(); } }); }
  function glOk() { try { var c = d.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); } catch (e) { return false; } }

  /* ---------------------------------------------------------------- data: candles with the bought volume */
  /* Binance's kline row → {t (s), o, h, l, c, v, tb (taker-buy, i.e. bought), n (trades)} */
  function krow(k) { return { t: Math.floor(k[0] / 1000), o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5], tb: +k[9], n: +k[8] }; }
  function kOk(b) { return b.t > 0 && b.h >= b.l && b.l > 0 && isFinite(b.o + b.c + b.v) && b.v >= 0 && isFinite(b.tb) && b.tb >= 0 && b.tb <= b.v * 1.0001 + 1e-12; }
  var KC = {};   /* finished candles are kept for the session: reopening the view does not read them again */
  function klines(pair, iv, startS, endS, onProg, src, nk) {      /* nk: a past stretch, not kept (it would push out what the live view reads) */
    var sec = IV[iv], out = [], from = startS, pages = Math.max(1, Math.ceil((endS - startS) / sec / 1000)), page = 0;
    var base = src === 'f' ? FAPI + 'klines?symbol=' : API + 'klines?symbol=', lim = 1000;
    var key = src + '|' + pair + '|' + iv;
    var have = nk ? [] : KC[key] || [];
    /* reuse what was read before for the same span */
    if (have.length && have[0].t <= startS) {
      out = have.filter(function (b) { return b.t >= startS; });
      var lastDone = out.length ? out[out.length - 1].t : startS - sec;
      out = out.filter(function (b) { return b.t < lastDone; });   /* the last kept one may have been open: read it again */
      from = out.length ? out[out.length - 1].t + sec : startS;
      pages = Math.max(1, Math.ceil((endS - from) / sec / 1000));
    }
    /* the pages are read side by side, five at a time, and put together in their order */
    var parts = [], q = [], todo = 0; for (var f = from; f < endS; f += sec * lim) q.push(f); pages = q.length;
    function one() {
      if (todo >= q.length) return Promise.resolve(); var k = todo++, a0 = q[k];
      return getJSON(base + pair + '&interval=' + iv + '&limit=' + lim + '&startTime=' + a0 * 1000 + '&endTime=' + (Math.min(endS, a0 + sec * lim) * 1000 - 1), 15000).then(function (a) {
        if (!Array.isArray(a)) throw new Error('bad answer'); parts[k] = a.map(krow).filter(kOk); page++; if (onProg) onProg(page, pages); return one();
      });
    }
    var run = []; for (var w = 0; w < 5; w++) run.push(one());
    return Promise.all(run).then(function () {
      parts.forEach(function (r) { r.forEach(function (b) { if (!out.length || b.t > out[out.length - 1].t) out.push(b); }); });
      if (!nk) KC[key] = out.slice(); return out;
    });
  }
  /* which host answers: Binance spot first (it carries the bought volume), then Binance futures */
  var HOSTP = {};
  function probe(src) {
    if (HOSTP[src]) return HOSTP[src];
    var u = src === 'f' ? FAPI + 'time' : API + 'time';
    HOSTP[src] = getJSON(u, 4000).then(function (j) { return !!(j && j.serverTime); }, function () { return false; });
    HOSTP[src].then(function (ok) { if (!ok) setTimeout(function () { delete HOSTP[src]; }, 60000); });
    return HOSTP[src];
  }
  function pickSrc() { return probe('s').then(function (ok) { return ok ? 's' : probe('f').then(function (f) { return f ? 'f' : null; }); }); }

  /* ---------------------------------------------------------------- the footprint: bought and sold at each price */
  /* one minute (or base candle) spread over the rows it traded across, in proportion to the overlap */
  function spread(b, step, add) {
    var buy = b.tb, sell = Math.max(0, b.v - b.tb); if (!(b.v > 0)) return;
    var k0 = Math.floor(b.l / step + 1e-9), k1 = Math.floor(b.h / step + 1e-9);
    if (k1 <= k0 || !(b.h > b.l)) { add(k0, buy, sell); return; }
    var span = b.h - b.l;
    for (var k = k0; k <= k1; k++) {
      var lo = Math.max(b.l, k * step), hi = Math.min(b.h, (k + 1) * step), w = (hi - lo) / span;
      if (w > 0) add(k, buy * w, sell * w);
    }
  }
  /* columns of colSec seconds from base candles (and live trades). Returns [{t, o, h, l, c, v, buy, sell, ks, bs, ss, poc, n}] */
  function columns(M, colSec) {
    var base = M.base, step = M.step, t0 = floorT(M.t0, colSec), cols = [], cur = null, rows = null;
    function flush() {
      if (!cur) return;
      var ks = Object.keys(rows).map(Number).sort(function (a, b) { return a - b; }), n = ks.length;
      cur.ks = new Int32Array(ks); cur.bs = new Float32Array(n); cur.ss = new Float32Array(n);
      var best = -1, bk = 0;
      for (var i = 0; i < n; i++) { var r = rows[ks[i]]; cur.bs[i] = r[0]; cur.ss[i] = r[1]; if (r[0] + r[1] > best) { best = r[0] + r[1]; bk = ks[i]; } }
      cur.poc = bk; cols.push(cur);
    }
    function add(k, b, s) { var r = rows[k]; if (r) { r[0] += b; r[1] += s; } else rows[k] = [b, s]; }
    for (var i = 0; i < base.length; i++) {
      var b = base[i], ct = t0 + Math.floor((b.t - t0) / colSec) * colSec;
      if (!cur || cur.t !== ct) { flush(); cur = { t: ct, o: b.o, h: b.h, l: b.l, c: b.c, v: 0, buy: 0, sell: 0, n: 0 }; rows = {}; }
      if (b.h > cur.h) cur.h = b.h; if (b.l < cur.l) cur.l = b.l; cur.c = b.c;
      var tr = M.trades && M.trades[b.t];
      if (tr && tr.full) {              /* this minute was watched trade by trade: the real prices */
        var tb = 0, tv = 0;
        Object.keys(tr.r).forEach(function (pk) { var x = tr.r[pk], k = Math.floor(+pk / step + 1e-9); add(k, x[0], x[1]); tb += x[0]; tv += x[0] + x[1]; });
        cur.v += tv; cur.buy += tb; cur.sell += tv - tb; cur.n += tr.n;
      } else {
        spread(b, step, add); cur.v += b.v; cur.buy += b.tb; cur.sell += Math.max(0, b.v - b.tb); cur.n += b.n || 0;
      }
    }
    flush();
    return cols;
  }
  /* the base candle for a span: the finest of 1m … 1h that needs at most ~16 pages */
  function baseIv(spanSec) {
    var L = ['1m', '3m', '5m', '15m', '30m', '1h', '4h', '1d'];
    for (var i = 0; i < L.length; i++) if (spanSec / IV[L[i]] <= (MOBILE ? 9000 : 16000)) return L[i];
    return '1d';
  }
  /* how many of the chart's candles the view spans (the usual default is about ten days of hours) */
  function spanBars(sec) { return sec <= 60 ? 360 : sec <= 300 ? 288 : sec <= 900 ? 288 : sec <= 3600 ? 264 : sec <= 14400 ? 240 : sec <= 86400 ? 240 : 156; }

  /* ---------------------------------------------------------------- live: trades, liquidations, the book */
  var LIVE = { sym: null, ws: [], liq: [], timers: [], old: [], since: 0 };
  var LQ_SRV = 'https://walls.77-216-236-152.sslip.io/liqs?s=', LQ_P = { BTCUSDT: 1, ETHUSDT: 1, SOLUSDT: 1 };      /* the last day of liquidations, kept on the owner's server (server/walls/liqs.mjs); without it the view knows those since it was opened */
  function closeLive() {
    LIVE.ws.forEach(function (w) { try { w.onclose = null; w.close(); } catch (e) { } }); LIVE.ws = [];
    LIVE.timers.forEach(clearInterval); LIVE.timers = []; LIVE.sym = null;
  }
  function sock(url, onOpen, onMsg, onDown) {
    var w; try { w = new WebSocket(url); } catch (e) { if (onDown) onDown(); return null; }
    w.onopen = function () { if (onOpen) onOpen(w); };
    w.onmessage = function (e) { var j; try { j = JSON.parse(e.data); } catch (x) { return; } onMsg(j); };
    w.onerror = function () { }; w.onclose = function () { if (onDown) onDown(); };
    LIVE.ws.push(w); return w;
  }
  /* every trade from now on, at its own price; a minute counts as watched only when the stream was up when it began */
  function openTrades(M, onChange) {
    var pair = M.pair.toLowerCase(), upSince = 0, gotBn = false;
    function add(tMs, p, q, buy) {
      if (!(p > 0 && q > 0)) return;
      var tm = Math.floor(tMs / 60000) * 60, tr = M.trades[tm];
      if (!tr) { tr = M.trades[tm] = { r: {}, n: 0, full: upSince > 0 && upSince <= tm * 1000 }; }
      var pk = String(p), x = tr.r[pk] || (tr.r[pk] = [0, 0]); if (buy) x[0] += q; else x[1] += q; tr.n++; if (tr.o == null) tr.o = p; tr.c = p;
      M.lastTrade = { t: tMs / 1000, p: p }; onChange();
    }
    sock(WS_BN + pair + '@aggTrade', function () { upSince = Date.now(); gotBn = true; M.live = 'bn'; },
      function (j) { if (j && j.e === 'aggTrade') add(+j.T, +j.p, +j.q, !j.m); },
      function () { upSince = 0; M.live = M.live === 'bn' ? null : M.live; if (!gotBn && M.src !== 's') byTrades(); });
    function byTrades() {
      sock(WS_BY, function (w) { upSince = Date.now(); M.live = 'by'; try { w.send(JSON.stringify({ op: 'subscribe', args: ['publicTrade.' + M.pair] })); } catch (e) { } },
        function (j) { if (j && Array.isArray(j.data) && /^publicTrade\./.test(j.topic || '')) j.data.forEach(function (x) { add(+x.T, +x.p, +x.v, x.S === 'Buy'); }); },
        function () { upSince = 0; });
    }
  }
  /* liquidations: Binance futures (at most one per coin per second) and Bybit (all of them) */
  function openLiq(pair, onChange) {
    LIVE.old = []; LIVE.since = 0; LIVE.wait = false; var at0 = Date.now() / 1000;
    if (LQ_P[pair]) LIVE.wait = true, getJSON(LQ_SRV + pair, 9000).then(function (j) {
      if (!j || j.s !== pair || !Array.isArray(j.big) || LIVE.sym !== pair) return;
      LIVE.old = j.big.filter(function (x) { return Array.isArray(x) && x[0] > 0 && x[0] <= at0 && x[1] > 0 && x[2] > 0; }).map(function (x) { return { t: +x[0], p: +x[1], usd: +x[2], side: x[3] ? 'short' : 'long', v: x[4] ? 'by' : 'bn' }; }); LIVE.since = +j.since || 0; if (LIVE.old.length) onChange();
    }).catch(function () { }).then(function () { if (LIVE.sym === pair) { LIVE.wait = false; if (V && V.cols) paintUi(); } });
    function push(x) { LIVE.liq.push(x); if (LIVE.liq.length > 600) LIVE.liq.shift(); onChange(); }
    sock(WS_BNF + pair.toLowerCase() + '@forceOrder', null, function (j) {
      var o = j && j.o; if (!o) return; var p = +o.ap || +o.p, q = +o.z || +o.q;
      if (p > 0 && q > 0) push({ t: (+o.T || Date.now()) / 1000, p: p, usd: p * q, side: o.S === 'SELL' ? 'long' : 'short', v: 'bn' });
    });
    sock(WS_BY, function (w) { try { w.send(JSON.stringify({ op: 'subscribe', args: ['allLiquidation.' + pair] })); } catch (e) { } }, function (j) {
      if (!j || !Array.isArray(j.data) || !/^allLiquidation\./.test(j.topic || '')) return;
      j.data.forEach(function (x) { var p = +x.p, q = +x.v; if (p > 0 && q > 0) push({ t: (+x.T || Date.now()) / 1000, p: p, usd: p * q, side: x.S === 'Buy' ? 'long' : 'short', v: 'by' }); });
    });
  }
  /* the book now: resting bids and asks in price steps (Binance spot, 5000 levels a side) */
  function readBook(pair, step) {
    return getJSON(API + 'depth?symbol=' + pair + '&limit=5000', 12000).then(function (j) {
      if (!j || !Array.isArray(j.bids)) throw new Error('book');
      function grp(a) { var m = {}; a.forEach(function (r) { var p = +r[0], q = +r[1]; if (p > 0 && q > 0) { var k = Math.floor(p / step + 1e-9); m[k] = (m[k] || 0) + q; } }); return m; }
      var bb = +(j.bids[0] || [])[0], ba = +(j.asks[0] || [])[0], lb = +(j.bids[j.bids.length - 1] || [])[0], ha = +(j.asks[j.asks.length - 1] || [])[0];
      return { bid: grp(j.bids), ask: grp(j.asks), bestBid: bb, bestAsk: ba, lo: lb, hi: ha, at: Date.now() / 1000 };
    });
  }

  /* ---------------------------------------------------------------- one market: everything the scene needs */
  function head(cell) {
    var sym = cell.cfg.sym, inst = P.inst ? P.inst(sym) : null, sec = cell.tfSec ? cell.tfSec() : 3600;
    var pair = inst && (inst.kind === 'usdt' || inst.kind === 'xq') && P.bsym ? P.bsym(sym) : (/^[A-Z0-9]{1,12}$/.test(sym) ? sym + 'USDT' : null);
    if (inst && inst.kind && inst.kind !== 'usdt' && inst.kind !== 'xq') pair = null;
    var tfSec = IV[ivName(sec)] ? sec : Object.keys(IV).map(function (k) { return IV[k]; }).filter(function (x) { return x <= sec; }).pop() || 60;
    var nb = spanBars(tfSec); if (nu() && P.m3u && P.m3u.phone() && innerWidth < innerHeight) nb = Math.round(nb * 0.5);      /* held upright: half as many candles, each wide enough to be seen */
    var now = Math.floor(Date.now() / 1000), end = floorT(now, tfSec) + tfSec, start = end - nb * tfSec;
    var M = { sym: sym, pair: pair, coin: inst && inst.base ? inst.base : sym, tfSec: tfSec, t0: start, t1: end, trades: {}, src: null, fp: false, live: null };
    if (!pair || !SYM_OK.test(pair)) M.pair = null;
    return { M: M, nb: nb, start: start, end: end, iv: baseIv };
  }
  function bounds1(M) { var lo = Infinity, hi = -Infinity; M.base.forEach(function (b) { if (b.l < lo) lo = b.l; if (b.h > hi) hi = b.h; }); M.lo = lo; M.hi = hi; M.step = niceStep((hi - lo) / (MOBILE ? 70 : 110)); return M; }
  /* the candles the flat chart already has, at once: they stand there while the finer ones are read */
  function quick(cell) {
    if (cell.blind || !cell.tfSec) return null; var h = head(cell), M = h.M; if (cell.replay) return P.m3r ? P.m3r.quick(cell, h) : null; if (!M.pair || M.tfSec !== cell.tfSec()) return null;
    var B = (cell.bars || []).filter(function (b) { return b.t >= h.start && b.h >= b.l && b.l > 0; }); if (B.length < 24) return null;
    M.base = B.map(function (b) { return { t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v || 0, tb: NaN, n: 0 }; }); M.baseSec = M.tfSec; M.t0 = B[0].t; M.src = 'chart'; M.soon = true; return bounds1(M);
  }
  function loadOne(cell, prog) {
    var H = head(cell), M = H.M, start = H.start, end = H.end, nb = H.nb, tfSec = M.tfSec, pair = M.pair;
    if (cell.replay && P.m3r) return P.m3r.load(cell, H, prog);
    function fromChart() {
      var bars = (cell.bars || []).filter(function (b) { return b.t >= start; });
      if (bars.length < 3) bars = (cell.bars || []).slice(-nb);
      if (bars.length < 3) throw new Error('nodata');
      M.base = bars.map(function (b) { return { t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v || 0, tb: b.tb != null ? b.tb : NaN, n: 0 }; });
      M.baseSec = tfSec; M.t0 = M.base[0].t; M.t1 = M.base[M.base.length - 1].t + tfSec; M.fp = M.base.every(function (b) { return isFinite(b.tb); }) && false; M.src = 'chart';
      return M;
    }
    if (!pair) return Promise.resolve(bounds1(fromChart()));
    return pickSrc().then(function (src) {
      if (!src) return fromChart();
      var biv = baseIv(end - start); M.baseSec = IV[biv]; M.src = src;
      prog(0, 1);
      return klines(pair, biv, start, end, prog, src).then(function (rows) {
        if (rows.length < 3) return fromChart();
        M.base = rows; M.fp = true; M.t0 = rows[0].t; return M;
      }, function () { return fromChart(); });
    }).then(bounds1);
  }

  /* ---------------------------------------------------------------- the whole market */
  var MKC = { at: 0, list: null };
  function topMarkets(n, refPair) {
    var get = MKC.list && Date.now() - MKC.at < 6e5 ? Promise.resolve(MKC.list) : getJSON(API + 'ticker/24hr?type=MINI', 20000).then(function (a) {
      if (!Array.isArray(a)) throw new Error('list');
      var L = a.filter(function (x) { if (!/USDT$/.test(x.symbol)) return false; var b = x.symbol.slice(0, -4); return b && SYM_OK.test(b) && !STABLE.test(b) && !LEV.test(b) && +x.quoteVolume > 0 && +x.lastPrice > 0; })
        .sort(function (x, y) { return +y.quoteVolume - +x.quoteVolume; }).map(function (x) { return x.symbol; });
      MKC = { at: Date.now(), list: L }; return L;
    });
    return get.then(function (L) {
      var out = L.slice(0, n); if (refPair && /^[A-Z0-9]{1,15}USDT$/.test(refPair) && L.indexOf(refPair) >= 0 && out.indexOf(refPair) < 0) out.unshift(refPair); return out;
    });
  }
  function loadMany(cellM, n, prog) {
    var tfSec = cellM.tfSec >= 900 ? cellM.tfSec : 900, iv = ivName(tfSec); if (!IV[iv]) { iv = '1h'; tfSec = 3600; }
    var nb = 240, end = floorT(Math.floor(Date.now() / 1000), tfSec) + tfSec, start = end - nb * tfSec;
    return probe('s').then(function (ok) {
      if (!ok) throw new Error('binance');
      return topMarkets(n, cellM.pair);
    }).then(function (pairs) {
      var out = new Array(pairs.length), i = 0, done = 0, conc = MOBILE ? 4 : 8;
      return new Promise(function (res) {
        function one() {
          if (i >= pairs.length) { if (done >= pairs.length) res(out); return; }
          var k = i++, p = pairs[k];
          getJSON(API + 'klines?symbol=' + p + '&interval=' + iv + '&limit=' + nb + '&startTime=' + start * 1000, 15000).then(function (a) {
            var r = Array.isArray(a) ? a.map(krow).filter(kOk) : [];
            out[k] = { pair: p, coin: p.slice(0, -4), rows: r };
          }, function () { out[k] = null; }).then(function () { done++; prog(done, pairs.length); if (done >= pairs.length) res(out); else one(); });
        }
        for (var j = 0; j < Math.min(conc, pairs.length); j++) one();
        if (!pairs.length) res(out);
      });
    }).then(function (arr) {
      /* one time grid: every market's closes on it, carried forward where a market had no trade (none is invented before its first) */
      var N = Math.round((end - start) / tfSec), mk = [];
      arr.forEach(function (x) {
        if (!x || x.rows.length < Math.min(24, N / 4)) return;
        var c = new Float64Array(N), v = new Float64Array(N), tb = new Float64Array(N), ok = new Uint8Array(N), byT = {};
        x.rows.forEach(function (b) { var jb = Math.floor((b.t - start) / tfSec); if (jb >= 0 && jb < N) byT[jb] = b; });
        var last = NaN, first = -1;
        for (var j = 0; j < N; j++) { var b = byT[j]; if (b) { last = b.c; v[j] = b.v; tb[j] = b.tb; ok[j] = 1; if (first < 0) first = j; } c[j] = last; }
        if (first < 0) return;
        mk.push({ pair: x.pair, coin: x.coin, c: c, v: v, tb: tb, ok: ok, first: first, rows: x.rows });
      });
      return { t0: start, t1: end, sec: tfSec, N: N, mk: mk };
    });
  }
  /* each market against its own usual move: cumulative log move ÷ (its bar-to-bar standard deviation × √bars) */
  function shapeMany(W, refPair, sort) {
    var N = W.N, ref = null;
    W.mk.forEach(function (m) {
      var r = new Float64Array(N), base = m.c[m.first], s = 0, s2 = 0, n = 0, rets = new Float64Array(N);
      for (var j = 0; j < N; j++) { r[j] = j < m.first || !(m.c[j] > 0) ? 0 : Math.log(m.c[j] / base); if (j > m.first && m.c[j - 1] > 0 && m.c[j] > 0) { var x = Math.log(m.c[j] / m.c[j - 1]); rets[j] = x; s += x; s2 += x * x; n++; } }
      var mean = n ? s / n : 0, sd = n > 1 ? Math.sqrt(Math.max(1e-12, s2 / n - mean * mean)) : 1e-3;
      m.r = r; m.rets = rets; m.sd = sd; m.norm = sd * Math.sqrt(N);
      /* heavy buying or selling: a bar whose volume is far above the market's own usual (log volume more than 2.5 sd over its mean) */
      var lv = [], k; for (k = 0; k < N; k++) if (m.ok[k] && m.v[k] > 0) lv.push(Math.log(m.v[k]));
      var lm = lv.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, lv.length), ls = Math.sqrt(lv.reduce(function (a, b) { return a + (b - lm) * (b - lm); }, 0) / Math.max(1, lv.length)) || 1;
      m.spk = [];
      for (k = 0; k < N; k++) if (m.ok[k] && m.v[k] > 0) { var z = (Math.log(m.v[k]) - lm) / ls; if (z >= 2.5) m.spk.push({ j: k, z: z, buy: m.tb[k] / m.v[k] }); }
      if (m.pair === refPair) ref = m;
    });
    if (!ref) ref = W.mk[0];
    W.ref = ref;
    W.mk.forEach(function (m) {
      var a = m.rets, b = ref.rets, sa = 0, sb = 0, sab = 0, saa = 0, sbb = 0, n = 0;
      for (var j = 1; j < N; j++) if (j > m.first && j > ref.first) { sa += a[j]; sb += b[j]; n++; }
      var ma = n ? sa / n : 0, mb = n ? sb / n : 0;
      for (j = 1; j < N; j++) if (j > m.first && j > ref.first) { var x = a[j] - ma, y = b[j] - mb; sab += x * y; saa += x * x; sbb += y * y; }
      m.corr = saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0;
      m.chg = m.c[N - 1] > 0 && m.c[m.first] > 0 ? (m.c[N - 1] / m.c[m.first] - 1) * 100 : 0;
    });
    var others = W.mk.filter(function (m) { return m !== ref; });
    if (sort === 'strong') others.sort(function (x, y) { return x.chg - y.chg; });            /* weakest at the front, strongest at the back */
    else others.sort(function (x, y) { return y.corr - x.corr; });                         /* the closest to the chart's coin in front */
    W.order = [ref].concat(others);
    return W;
  }

  /* ---------------------------------------------------------------- the scene */
  var V = null;   /* the open view */
  function palette() {
    var q = palette0(); if (!nu()) return q;
    /* one meaning for each colour, in every view: see m3d.css */
    return Object.assign(q, q.light ? { buy: '#0b6bcb', sell: '#c8371f', buyHi: '#0a5cb0', sellHi: '#ad2c17', liq: '#a87400', poc: '#6b46d6', mid: '#a9afb9', gridA: 0.055, wick: '#6b7078' } : { buy: '#38a8ff', sell: '#ff6a55', buyHi: '#6cc0ff', sellHi: '#ff8c7a', liq: '#ffd24a', poc: '#b9a2ff', mid: '#5a6474', gridA: 0.042, wick: '#8b94a4' });
  }
  /* who was stronger at a price: not a mixture of the two colours (half and half would be purple, which is neither) but from grey to the stronger side's own.
     Most prices are traded nearly half and half, so a share of 60 % already carries the full colour */
  function sided(share, vol, B, S, N) { var k = clamp((share - 0.5) / 0.1, -1, 1), a = Math.pow(Math.abs(k), 0.75); return N.clone().lerp(k > 0 ? B : S, 0.15 + 0.85 * a).multiplyScalar(0.78 + 0.42 * clamp(vol, 0, 1)); }
  function palette0() {
    var lk = A.st().look || {}, light = false, m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(lk.bg || '');
    if (m) light = (parseInt(m[1], 16) * 299 + parseInt(m[2], 16) * 587 + parseInt(m[3], 16) * 114) / 1000 > 140;
    var bg = m ? '#' + m[1] + m[2] + m[3] : '#0b0b0d';
    return light ? { light: true, bg: bg, buy: '#2563eb', sell: '#dc2626', buyHi: '#1d4ed8', sellHi: '#b91c1c', up: lk.up || '#089981', dn: lk.dn || '#f23645', wick: '#55575c',
      grid: 0x000000, gridA: 0.09, text: '#2a2a28', liq: '#16a34a', acc: '#f7931a', ridge: '#3d4b63', fill: '#eef1f6', fog: bg, cone: '#f7931a', wall: 0.55 }
      : { light: false, bg: bg, buy: '#3b82f6', sell: '#ef4444', buyHi: '#7cb4ff', sellHi: '#ff7a6e', up: lk.up || '#34d399', dn: lk.dn || '#ff5a4d', wick: '#9aa3b2',
        grid: 0xffffff, gridA: 0.07, text: '#d6d6d0', liq: '#22c55e', acc: '#f7931a', ridge: '#8fa2c4', fill: '#0e1117', fog: bg, cone: '#f7931a', wall: 0.6 };
  }
  function col(hex) { return new THREE.Color(hex); }
  function mix(a, b, t) { return a.clone().lerp(b, clamp(t, 0, 1)); }
  var BOX = null, SPH = null, BOXS = [];
  /* the same box with only the sides the eye can meet: a side turned away from the camera in every one of a mesh's boxes is not sent to the graphics card.
     The picture is the same to the pixel, and a view has about a third less to work through. Bits: +x 1, −x 2, +y 4, −y 8, +z 16, −z 32 */
  function boxOf(k) {
    if (BOXS[k]) return BOXS[k]; var g = new THREE.BufferGeometry(), a = BOX.index.array, ix = []; ['position', 'normal', 'uv'].forEach(function (n) { g.setAttribute(n, BOX.attributes[n]); });
    for (var f = 0; f < 6; f++) if (k >> f & 1) for (var i = 0; i < 6; i++) ix.push(a[f * 6 + i]); g.setIndex(ix); g.userData.keep = true; return BOXS[k] = g;
  }
  /* some graphics drivers, and every machine without a graphics card, take each box of an instanced mesh as a draw of its own (measured: 5 to 6 times slower): the boxes are poured into one piece, drawn at once. The instanced one stays, unseen, for the pointer */
  function pour(m) {
    var n = m.userData.n, P0 = BOX.attributes.position.array, N0 = BOX.attributes.normal.array, I0 = BOX.index.array, M = m.instanceMatrix.array, C0 = m.instanceColor.array;
    var p = new Float32Array(n * 72), q = new Int8Array(n * 72), c = new Uint8Array(n * 72), ix = new Uint32Array(n * 36), U = [], i, k, a, o;
    for (i = 0; i < n; i++) {
      o = i * 72; a = i * 16; var r = C0[i * 3] * 255, g = C0[i * 3 + 1] * 255, b = C0[i * 3 + 2] * 255;
      for (var f = 0; f < 3; f++) { var x = M[a + f * 4], y = M[a + f * 4 + 1], z = M[a + f * 4 + 2], L = Math.sqrt(x * x + y * y + z * z) || 1; U[f * 3] = x / L * 127; U[f * 3 + 1] = y / L * 127; U[f * 3 + 2] = z / L * 127; }
      for (k = 0; k < 24; k++) {
        var j = o + k * 3, X = P0[k * 3], Y = P0[k * 3 + 1], Z = P0[k * 3 + 2], ax = N0[k * 3] ? 0 : N0[k * 3 + 1] ? 3 : 6, sg = N0[k * 3] + N0[k * 3 + 1] + N0[k * 3 + 2];
        for (f = 0; f < 3; f++) { p[j + f] = X * M[a + f] + Y * M[a + 4 + f] + Z * M[a + 8 + f] + M[a + 12 + f]; q[j + f] = U[ax + f] * sg; }
        c[j] = Math.min(255, r); c[j + 1] = Math.min(255, g); c[j + 2] = Math.min(255, b);
      }
      for (k = 0; k < 36; k++) ix[i * 36 + k] = I0[k] + i * 24;
    }
    var G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(q, 3, true)); G.setAttribute('color', new THREE.BufferAttribute(c, 3, true)); G.setIndex(new THREE.BufferAttribute(ix, 1));
    var mt = m.material.clone(); mt.vertexColors = true; var t = new THREE.Mesh(G, mt); t.frustumCulled = false; t.renderOrder = m.renderOrder; if (m.userData.price) { t.userData.price = 1; t.onBeforeRender = m.onBeforeRender; } m.userData.twin = t; m.layers.set(1); return t;
  }
  function trim() {
    var c = V.cam.position, add = null; V.root.children.forEach(function (m) {
      if (m.isInstancedMesh) {
        var tw = m.userData.twin; if (!tw && m.visible && m.userData.n > 60 && m.userData.n <= 15000 && m.geometry !== SPH && (m.geometry === BOX || m.geometry.userData.keep)) { tw = pour(m); (add || (add = [])).push(tw); }
        if (tw) { tw.visible = m.visible; tw.geometry.setDrawRange(0, m.count * 36); return; }
      }
      var b = m.userData.b; if (!b || !m.count || !m.visible || !(m.geometry === BOX || m.geometry.userData.keep)) return;
      var k = (c.x > b[0] ? 1 : 0) | (c.x < b[1] ? 2 : 0) | (c.y > b[2] ? 4 : 0) | (c.y < b[3] ? 8 : 0) | (c.z > b[4] ? 16 : 0) | (c.z < b[5] ? 32 : 0); m.geometry = boxOf(k || 63);
    });
    if (add) add.forEach(function (t) { V.root.add(t); });
  }
  function boxes(n, mat) {
    if (!BOX) { BOX = new THREE.BoxGeometry(1, 1, 1); BOXS[63] = BOX; }
    var m = new THREE.InstancedMesh(BOX, mat, Math.max(1, n)); m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 3), 3);
    m.userData.t = []; m.userData.info = []; m.frustumCulled = false;
    return m;
  }
  var _m4 = null, _q = null, _v = null, _s = null;
  function put(m, x, y, z, sx, sy, sz, c, t, info) {
    if (!_m4) { _m4 = new THREE.Matrix4(); _q = new THREE.Quaternion(); _v = new THREE.Vector3(); _s = new THREE.Vector3(); }
    var i = m.count; if (i >= m.instanceMatrix.count) return;
    _v.set(x, y, z); _s.set(Math.max(sx, 1e-4), Math.max(sy, 1e-4), Math.max(sz, 1e-4)); _m4.compose(_v, _q, _s);
    m.setMatrixAt(i, _m4); m.setColorAt(i, c); m.userData.t[i] = t; m.userData.info[i] = info; m.count = i + 1;
    var b = m.userData.b, hx = _s.x / 2, hy = _s.y / 2, hz = _s.z / 2; if (!b) { if (m.material.side) return; b = m.userData.b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]; }
    if (x + hx < b[0]) b[0] = x + hx; if (x - hx > b[1]) b[1] = x - hx; if (y + hy < b[2]) b[2] = y + hy; if (y - hy > b[3]) b[3] = y - hy; if (z + hz < b[4]) b[4] = z + hz; if (z - hz > b[5]) b[5] = z - hz;
  }
  function done(m) { var w = m.userData.twin; if (w) { if (w.parent) w.parent.remove(w); w.geometry.dispose(); w.material.dispose(); m.userData.twin = null; m.layers.set(0); } m.userData.n = m.count; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; return m; }
  /* the price is what everybody came for: its candles are drawn after everything else, on a cleaned depth, so no layer can hide them from any angle, zoom or timeframe.
     Among themselves they still stand in front of and behind each other. The first mesh cleans the depth, the others follow it */
  function onTop(ms) {
    ms.forEach(function (m, i) {
      m.userData.price = 1; m.material.transparent = true; m.renderOrder = 60 + i;
      if (!i) m.onBeforeRender = function (r) { r.state.buffers.depth.setMask(true); r.clearDepth(); };
    }); return ms;
  }
  function lam(o) { return new THREE.MeshLambertMaterial(Object.assign({ color: 0xffffff }, o || {})); }
  function basic(o) { return new THREE.MeshBasicMaterial(Object.assign({ color: 0xffffff }, o || {})); }
  function lines(pos, colors, o) {
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    var m = new THREE.LineBasicMaterial(Object.assign({ vertexColors: !!colors, transparent: true }, o || {}));
    var l = new THREE.LineSegments(g, m); l.frustumCulled = false; return l;
  }
  function clearRoot() {
    if (!V || !V.root) return;
    V.root.traverse(function (o) {
      if (o.geometry && !o.geometry.userData.keep && o.geometry !== BOX && o.geometry !== SPH) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
    });
    V.scene.remove(V.root); V.root = new THREE.Group(); V.scene.add(V.root);
    V.labels.forEach(function (l) { if (l.el.parentNode) l.el.parentNode.removeChild(l.el); }); V.labels = []; V.pick = []; V.timed = [];
  }
  /* a label that follows a point in the scene (page font, the reader's direction); pri decides who stays when two overlap */
  function label(x, y, z, html, cls, pri, t, opt) {
    var el = d.createElement('div'); el.className = 'm3d-lab ' + (cls || ''); el.innerHTML = html; el.style.display = 'none';
    V.lab.appendChild(el);
    var L = { el: el, p: new THREE.Vector3(x, y, z), pri: pri || 0, t: t == null ? -Infinity : t, w: 0, hgt: 0, opt: opt || {} };
    V.labels.push(L); return L;
  }
  function full(o) { o.userData.full = true; V.root.add(o); return o; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------------------------------------------------------------- one market in 3D */
  function pctile(arr, q) { if (!arr.length) return 1; var a = arr.slice().sort(function (x, y) { return x - y; }); return a[Math.min(a.length - 1, Math.floor(q * (a.length - 1)))] || 1; }
  function aheadSec(M) { var span = M.t1 - M.t0, s = Math.max(M.tfSec * 12, span * 0.22); return s >= 86400 ? Math.round(s / 86400) * 86400 : Math.ceil(s / 3600) * 3600; }
  /* a phone held upright gets a narrower scene, so that everything in it stands larger */
  var UPR = false, HYB = HY0;      /* a phone held upright; the height before the reader stretched the prices */
  function setWX() { UPR = nu() && !!P.m3u && P.m3u.phone() && innerWidth < innerHeight; WX = (UPR ? 68 : 120) * (V && V.mode === 'one' && V.sx || 1); K.WX = WX; K.UPR = UPR; DZ = wantDZ(); K.DZ = DZ; }
  /* from above and from the side the amounts are what one looks at: there they are drawn longer */
  function wantDZ() { return !nu() ? 13 : UPR ? 19 : V.mode === 'one' && (V.cam_ === 'above' || V.cam_ === 'profile') ? 26 : 13; }
  function mapOne() {
    setWX();
    /* a phone held upright: the picture grows tall instead of shrinking to the width */
    if (nu() && P.m3u) { var rm = P.m3u.room() || { t: 0, r: 0, b: 0, l: 0 }, fw = V.cv.clientWidth - rm.l - rm.r, fh = V.cv.clientHeight - rm.t - rm.b; HY = clamp((UPR ? 68 : 120) * 1.16 * fh / Math.max(1, fw) * (P.m3u.phone() ? 0.92 : 0.76), 46, 205); }
    /* the axes the reader has pulled (m3z.js) */
    else HY = HY0; HYB = HY; HY = HYB * (V.sy || 1); K.HY = HY;
    var M = V.M, span = M.t1 - M.t0, ah = C.ahead ? aheadSec(M) : 0;
    var lo = M.lo, hi = M.hi, pad = (hi - lo) * 0.04 || hi * 0.01;
    if (ah && V.cone) { lo = Math.min(lo, V.cone.lo2); hi = Math.max(hi, V.cone.hi2); }
    lo -= pad; hi += pad;
    var mid = (lo + hi) / 2, rng = hi - lo || 1;
    V.X = function (t) { return (t - M.t0) / span * WX - WX / 2; };
    V.Y = function (p) { return (p - mid) / rng * HY; };
    V.P = function (y) { return mid + y / HY * rng; };
    V.ext = { x0: -WX / 2, x1: WX / 2 + ah / span * WX + Math.max(P.m3x ? P.m3x.margin() : 0, living() ? WX * 0.05 : 0), y0: -HY / 2, y1: HY / 2, z0: -DZ - 6, z1: DZ + 2, floor: -HY / 2 - 3, ah: ah, lo: lo, hi: hi };
  }
  function buildOne() {
    var tb0 = performance.now(); clearRoot();
    var M = V.M, pal = V.pal, cs = V.colSec, cols = M.rp ? P.m3r.cols(M, cs) : V.cache[cs] || (V.cache[cs] = columns(M, cs)), now = M.rp ? M.now : Date.now() / 1000;
    V.cols = cols; mapOne();
    var X = V.X, Y = V.Y, E = V.ext, span = M.t1 - M.t0, cw = cs / span * WX, rowH = M.step / (E.hi - E.lo) * HY, root = V.root, k, i, c;
    var lF = ly('form'), lC = ly('candles'), lS = ly('strip');
    var cBuy = col(lF.a || pal.buy), cSell = col(lF.b || pal.sell), cBuyHi = col(lF.a || pal.buyHi), cSellHi = col(lF.b || pal.sellHi), cUp = col(lC.a || pal.up), cDn = col(lC.b || pal.dn), cMid = nu() ? col(pal.mid) : mix(cBuy, cSell, 0.5), cW = col(pal.wick), cN = col(pal.mid || '#777777');
    /* scale: the 98th percentile of a price row's volume is a full-length bar (one huge print must not flatten the rest) */
    var rowV = [], netV = [], colV = [];
    cols.forEach(function (c) { colV.push(c.v); for (var j = 0; j < c.ks.length; j++) { rowV.push(c.bs[j] + c.ss[j]); netV.push(Math.abs(c.bs[j] - c.ss[j])); } });
    var vmax = pctile(rowV, 0.98), nmax = pctile(netV, 0.98), cmax = pctile(colV, 0.99);
    V.vmax = vmax;
    var lf = living(), wv = weaving(), fpOn = M.fp && C.style !== 'candles' && C.style !== 'weave' && C.style !== 'life', slim = fpOn; V.wlv = null;
    if (!wv) needW(); if (!lf) needJ();
    /* candles: full in Candles, a slim body and wick under the footprint styles */
    if (wv) P.m3w.build(); if (lf) P.m3j.build();
    var body = boxes(cols.length, lam()), wick = boxes(cols.length, basic());
    if (!wv && !lf) cols.forEach(function (c, ci) {
      var x = X(c.t + cs / 2), up = c.c >= c.o, cc = up ? cUp : cDn, info = { k: 'c', i: ci };
      var bw = slim ? Math.min(cw * 0.22, 0.5) : cw * Math.min(0.96, 0.66 * lC.sz), bd = slim ? bw : Math.min(cw * 0.66, 1.6);
      var y0 = Y(Math.min(c.o, c.c)), y1 = Y(Math.max(c.o, c.c));
      put(body, x, (y0 + y1) / 2, 0, bw, Math.max(y1 - y0, rowH * 0.18, 0.05), bd, cc, c.t, info);
      put(wick, x, (Y(c.h) + Y(c.l)) / 2, 0, Math.max(bw * 0.18, 0.04), Math.max(Y(c.h) - Y(c.l), 0.05), Math.max(bw * 0.18, 0.04), slim ? cW : cc, c.t, info);
    });
    onTop([wick, body]); root.add(done(body)); root.add(done(wick)); V.timed.push(body, wick); V.pick.push(body);
    /* the footprint, in the chosen style */
    if (fpOn) {
      var nRows = 0; cols.forEach(function (c) { nRows += c.ks.length; });
      var imb = C.style === 'imb', two = C.style === 'two';
      var FD = DZ * lF.sz, fm = imb ? basic({ transparent: true, opacity: 0.95 * lF.op }) : lam({ transparent: C.style === 'blocks' || lF.op < 1, opacity: (C.style === 'blocks' ? 0.92 : 1) * lF.op });
      var fpm = boxes(nRows * (two ? 2 : 1), fm);
      cols.forEach(function (c, ci) {
        var x = X(c.t + cs / 2), bw = cw * (imb ? 0.78 : 0.86), colMax = 0;
        for (var j = 0; j < c.ks.length; j++) colMax = Math.max(colMax, c.bs[j] + c.ss[j]);
        for (j = 0; j < c.ks.length; j++) {
          var b = c.bs[j], s = c.ss[j], v = b + s, y = Y((c.ks[j] + 0.5) * M.step), info = { k: 'r', i: ci, j: j };
          if (!(v > 0)) continue;
          var hgt = rowH * 0.86, share = b / v;
          if (C.style === 'blocks') {
            var L = clamp(v / vmax, 0.02, 1.15) * FD;
            put(fpm, x, y, -L / 2 + 0.3, bw, hgt, L, nu() ? sided(share, v / vmax, cBuy, cSell, cN) : mix(cSell, cBuy, share).multiplyScalar(0.6 + 0.5 * clamp(v / vmax, 0, 1)), c.t, info);
          } else if (two) {
            var lb = clamp(b / vmax, 0, 1.15) * FD * 0.62, lsd = clamp(s / vmax, 0, 1.15) * FD * 0.62;
            if (lb > 0.01) put(fpm, x, y, lb / 2 + 0.05, bw, hgt, lb, cBuy, c.t, info);
            if (lsd > 0.01) put(fpm, x, y, -lsd / 2 - 0.05, bw, hgt, lsd, cSell, c.t, info);
          } else if (C.style === 'net') {
            var n = b - s, ln = clamp(Math.abs(n) / nmax, 0.015, 1.15) * FD * 0.8;
            put(fpm, x, y, n >= 0 ? ln / 2 : -ln / 2, bw, hgt, ln, n >= 0 ? cBuy : cSell, c.t, info);
          } else if (imb) {
            /* only prices where one side traded at least RATIO times the other, and the row carried real volume */
            if (v < colMax * 0.12) continue;
            var rb = s > 0 ? b / s : Infinity, rs = b > 0 ? s / b : Infinity;
            if (rb >= RATIO || rs >= RATIO) {
              var li = clamp(v / vmax, 0.08, 1.15) * FD * 0.55;
              put(fpm, x, y, 0, bw, hgt, li, rb >= RATIO ? cBuyHi : cSellHi, c.t, info);
            }
          }
        }
      });
      root.add(done(fpm)); V.timed.push(fpm); V.pick.push(fpm); V.fpm = fpm;
    }
    /* the floor strip: bought toward you, sold away from you, per column */
    var fl = boxes(cols.length * 2, lam({ transparent: true, opacity: 0.78 * lS.op })), SD = DZ * 0.45 * lS.sz, sB = col(lS.a || pal.buy), sS = col(lS.b || pal.sell);
    if (C.strip && !(lf && P.m3j.rows())) cols.forEach(function (c, ci) {
      var x = X(c.t + cs / 2), lb = clamp(c.buy / cmax, 0, 1.1) * SD, lsd = clamp(c.sell / cmax, 0, 1.1) * SD, info = { k: 'c', i: ci };
      if (!M.fp) { var lv = clamp(c.v / cmax, 0, 1.1) * SD; put(fl, x, E.floor, lv / 2, cw * 0.8, 0.22, lv, cMid, c.t, info); return; }
      if (lb > 0.005) put(fl, x, E.floor, lb / 2 + 0.03, cw * 0.8, 0.22, lb, sB, c.t, info);
      if (lsd > 0.005) put(fl, x, E.floor, -lsd / 2 - 0.03, cw * 0.8, 0.22, lsd, sS, c.t, info);
    });
    root.add(done(fl)); V.timed.push(fl); V.pick.push(fl);
    gridOne();
    V.fpOn = fpOn;
    if (M.fp && C.prof) profiles();
    if (M.fp && C.relief) relief();
    liqs(); drawings();
    if (E.ah) ahead();
    if (C.call) callouts();
    if (C.netf) netFigures();
    if (C.flow && M.fp) { if (P.m3p) P.m3p.flow(); else loadMd('m3p').then(function (ok) { if (ok && V && V.mode === 'one' && C.flow) K.rebuild(); }); }
    /* a layer with a room of its own over the chart: the picture takes its place again when that room comes, goes or changes its height */
    var fy = C.flow && M.fp && P.m3p ? Math.round(V.flowY) : 0; if (fy !== (V.fitY || 0)) { V.fitY = fy; if (nu() && !V.own && V.fitAt && V.cam_ !== 'ride') setTimeout(function () { if (V && V.mode === 'one' && !V.own && V.cam_ !== 'ride') goCam(V.cam_ || 'turned'); }, 0); }
    if (P.m3x) P.m3x.build();
    if (M.rp) P.m3r.deco();
    priceTag();
    legend();
    V.dirty = true; V.built = true; V.buildMs = performance.now() - tb0;
  }
  /* prices and days: a back wall of price lines, floor lines at each day, labels in the page's own font */
  function niceTicks(lo, hi, n) { var st = niceStep((hi - lo) / n), out = []; for (var p = Math.ceil(lo / st) * st; p <= hi + 1e-9; p += st) out.push(+p.toPrecision(10)); return out; }
  function dayStarts(t0, t1) {
    var out = [], step = (t1 - t0) > 86400 * 90 ? 'm' : (t1 - t0) > 86400 * 40 ? 'w' : 'd', t = t0 - 86400 * 2;
    var off = tzOff(t0), day = Math.floor((t + off) / 86400) * 86400 - off;
    for (; day < t1; day += 86400) {
      var o = tzOff(day), ds = Math.floor((day + o) / 86400) * 86400 - o, dt = new Date((ds + o) * 1000);
      if (step === 'w' && dt.getUTCDay() !== 1) continue;
      if (step === 'm' && dt.getUTCDate() !== 1) continue;
      if (ds >= t0 && ds < t1 && out.indexOf(ds) < 0) out.push(ds);
    }
    return { list: out, kind: step };
  }
  function gridOne() {
    var E = V.ext, M = V.M, pal = V.pal, pos = [], ticks = niceTicks(E.lo, E.hi, MOBILE ? 6 : 9), zb = E.z0, X = V.X, Y = V.Y;
    ticks.forEach(function (p) { var y = Y(p); pos.push(E.x0, y, zb, E.x1, y, zb); if (nu()) pos.push(E.x0, y, zb, E.x0, y, E.z1); label(E.x0 - 0.8, y, nu() ? E.z1 : zb, ltr(esc(fp(p).replace(/\.0+$/, ''))), 'm3d-px', nu() ? 12 : 2, null, nu() ? { ax: [zb, E.z1] } : null); });
    var ds = dayStarts(M.t0, M.t1 + E.ah);
    V.days = ds;
    var gn = nu() ? Math.max(1, Math.ceil(ds.list.length / 9)) : 1;
    ds.list.forEach(function (t, gi) {
      var x = X(t); if (gi % gn) return; pos.push(x, E.floor, E.z1, x, E.floor, zb, x, E.floor, zb, x, E.y1, zb);
      label(x, E.floor, E.z1 + 0.6, esc(ds.kind === 'm' ? fmon(t) : fday(t)), 'm3d-day', 3, t);
    });
    pos.push(E.x0, E.floor, zb, E.x1, E.floor, zb, E.x0, E.floor, E.z1, E.x1, E.floor, E.z1);
    var g = lines(pos, null, { color: V.pal.grid, opacity: V.pal.gridA * 1.6 }); V.root.add(g);
    /* the back wall and the floor, barely there: they give the eye its depth */
    var wall = new THREE.Mesh(new THREE.PlaneGeometry(E.x1 - E.x0 + 4, E.y1 - E.floor + 4), basic({ color: pal.grid, transparent: true, opacity: pal.gridA * 0.25, depthWrite: false }));
    wall.position.set((E.x0 + E.x1) / 2, (E.y1 + E.floor) / 2, zb - 0.05); V.root.add(wall);
    var flr = new THREE.Mesh(new THREE.PlaneGeometry(E.x1 - E.x0 + 4, E.z1 - zb), basic({ color: pal.grid, transparent: true, opacity: pal.gridA * 0.35, depthWrite: false, side: THREE.DoubleSide }));
    flr.rotation.x = -Math.PI / 2; flr.position.set((E.x0 + E.x1) / 2, E.floor - 0.13, (E.z1 + zb) / 2); V.root.add(flr);
  }
  /* each day's (week's, month's) volume at each price, standing behind its own candles, with its busiest price */
  function profiles() {
    var M = V.M, X = V.X, Y = V.Y, E = V.ext, pal = V.pal, cols = V.cols, ds = V.days, cs = V.colSec;
    /* one for each period, at its own candles, or one for the whole view at its right edge */
    var Q = ly('prof'), one = Q.pos === 'right', bounds = one ? [] : ds.list.slice(); if (!bounds.length || bounds[0] > M.t0) bounds.unshift(M.t0); bounds.push(M.t1);
    var groups = [];
    for (var g = 0; g < bounds.length - 1; g++) {
      var a = bounds[g], b = bounds[g + 1], rows = {}, tot = 0;
      cols.forEach(function (c) { if (c.t < a || c.t >= b) return; for (var j = 0; j < c.ks.length; j++) { var r = rows[c.ks[j]] || (rows[c.ks[j]] = [0, 0]); r[0] += c.bs[j]; r[1] += c.ss[j]; tot += c.bs[j] + c.ss[j]; } });
      if (tot > 0 && (b - a) >= cs * 2) groups.push({ a: a, b: b, rows: rows });
    }
    var vmax = 0; groups.forEach(function (G) { Object.keys(G.rows).forEach(function (k) { var r = G.rows[k]; if (r[0] + r[1] > vmax) vmax = r[0] + r[1]; }); });
    if (!vmax) return;
    var n = 0; groups.forEach(function (G) { n += Object.keys(G.rows).length * 2; });
    var pm = boxes(n, basic({ transparent: true, opacity: Math.min(1, (pal.light ? 0.5 : 0.42) * (Q.op < 1 ? Q.op : 1) * (V.fpOn ? 1 : 1.15)), depthWrite: false })), rowH = M.step / (E.hi - E.lo) * HY, z = V.fpOn ? -DZ * 0.5 - 0.6 : -1.5, pocPos = [];
    var cB = col(Q.a || pal.buy), cS = col(Q.b || pal.sell);
    var lastT = cols.length ? cols[cols.length - 1].t : M.t1;
    groups.forEach(function (G) {
      var xr = X(G.b), x0 = one ? xr : X(G.a), dir = one ? -1 : 1, wMax = one ? WX * 0.16 * Q.sz : Math.min((xr - x0) * 0.98, (xr - x0) * 0.86 * Q.sz), best = -1, bk = 0, tShow = Math.min(G.b - 1, lastT);   /* while playing, a day's profile appears once the day is over */
      Object.keys(G.rows).forEach(function (kk) {
        var r = G.rows[kk], v = r[0] + r[1], y = Y((+kk + 0.5) * M.step), ls = r[1] / vmax * wMax, lb = r[0] / vmax * wMax;
        if (v > best) { best = v; bk = +kk; }
        if (ls > 0.01) put(pm, x0 + dir * ls / 2, y, z, ls, rowH * 0.8, 1, cS, tShow, { k: 'p', g: G, kk: +kk });
        if (lb > 0.01) put(pm, x0 + dir * (ls + lb / 2), y, z, lb, rowH * 0.8, 1, cB, tShow, { k: 'p', g: G, kk: +kk });
      });
      var py = Y((bk + 0.5) * M.step), x1 = one ? x0 - wMax : xr; pocPos.push(x0, py, z + 0.55, x1, py, z + 0.55);
      var cur = G.b >= M.t1 && (M.rp || Date.now() / 1000 < M.t1), name = V.days.kind === 'm' ? fmon(G.a) : fday(G.a);
      if (nu()) { label((x0 + x1) / 2, py, z, '◆ <b>' + ltr(esc(fp((bk + 0.5) * M.step).replace(/\.0+$/, ''))) + '</b>', 'm3d-poc', 2 + best / vmax, tShow, { wide: Math.abs(x1 - x0), info: { k: 'p', g: G, kk: bk } }); return; }
      label(x0 + 0.2, py + rowH * 1.2, z, esc(T(cur ? 'm3p_sofar' : 'm3p_busiest', { d: name, p: '' })) + '<b>' + ltr(esc(fp((bk + 0.5) * M.step))) + '</b>', 'm3d-poc', 4, tShow);
    });
    V.root.add(done(pm)); V.timed.push(pm);
    full(lines(pocPos, null, { color: nu() ? pal.poc : pal.light ? 0x111111 : 0xffffff, opacity: nu() ? 0.9 : 0.55 }));
  }
  /* the relief: volume at every price and time as a landscape behind the candles (height = volume, colour = who won) */
  function relief() {
    var M = V.M, X = V.X, Y = V.Y, E = V.ext, cols = V.cols, pal = V.pal;
    var k0 = Math.floor(E.lo / M.step), k1 = Math.ceil(E.hi / M.step), R = k1 - k0 + 1, Cn = cols.length;
    if (Cn < 2 || R < 2 || Cn * R > 260000) return;
    /* colour = how much traded there (dark, violet, the site's orange, pale gold), so the landscape reads at a glance */
    var pos = new Float32Array(Cn * R * 3), clr = new Float32Array(Cn * R * 3), idx = [], Q = ly('relief'), RD = DZ * 0.75 * Q.sz, z0 = Q.pos === 'far' || V.fpOn ? E.z0 + 0.6 : -RD * 1.2 - 1.8, tmp = new THREE.Color();
    var HEAT = (pal.light ? ['#eef1f6', '#a78bfa', '#f7931a', '#b45309'] : ['#10131b', '#5b3fa8', '#f7931a', '#ffe7a8']).map(col), W1 = col(pal.light ? '#000000' : '#ffffff');
    if (Q.a) HEAT = [HEAT[0], mix(HEAT[0], col(Q.a), 0.45), col(Q.a), mix(col(Q.a), W1, 0.45)];
    function heat(q) { q = clamp(q, 0, 1) * 3; var i = Math.min(2, Math.floor(q)); return tmp.copy(HEAT[i]).lerp(HEAT[i + 1], q - i); }
    for (var i = 0; i < Cn; i++) {
      var c = cols[i], m = {}; for (var j = 0; j < c.ks.length; j++) m[c.ks[j]] = j;
      for (var r = 0; r < R; r++) {
        var k = k0 + r, jj = m[k], b = jj == null ? 0 : c.bs[jj], s = jj == null ? 0 : c.ss[jj], v = b + s, q = clamp(v / V.vmax, 0, 1.2), o = (i * R + r) * 3; if (q < Q.min) q = 0;
        pos[o] = X(c.t + V.colSec / 2); pos[o + 1] = Y((k + 0.5) * M.step); pos[o + 2] = z0 + q * RD;
        heat(Math.sqrt(q)); clr[o] = tmp.r; clr[o + 1] = tmp.g; clr[o + 2] = tmp.b;
      }
    }
    for (i = 0; i < Cn - 1; i++) for (r = 0; r < R - 1; r++) { var a = i * R + r, b2 = (i + 1) * R + r; idx.push(a, b2, a + 1, b2, b2 + 1, a + 1); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(clr, 3)); g.setIndex(idx); g.computeVertexNormals();
    var mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.9 * Q.op }));
    mesh.frustumCulled = false; full(mesh);
  }
  /* liquidations: what one candle of the view held of them is one ball a side, never on the price: longs closed by force stand under the candle's low, shorts over its high.
     A ball is never wider than its own candle's place, so a busy day cannot pile up into a lump; the area says how many dollars, against the biggest in view */
  function liqs() {
    var M = V.M, cs = V.colSec, by = {}, G = [], n = 0, all = 0, idx = {}, Q = ly('liq'); V.cols.forEach(function (c, i) { idx[c.t] = i; });
    LIVE.old.concat(LIVE.liq).forEach(function (x) {
      if (x.t < M.t0 || (M.rp && x.t >= M.now)) return; var i = idx[floorT(x.t, cs)]; if (i == null) i = colOf(x.t); if (i < 0) return; all++; if (x.usd < Q.min || !C.liq) return; n++;
      var k = i + x.side, g = by[k]; if (!g) { g = by[k] = { i: i, side: x.side, usd: 0, n: 0, big: x }; G.push(g); } g.usd += x.usd; g.n++; if (x.usd > g.big.usd) g.big = x;
    });
    V.liqN = n; V.liqAll = all; V.liqG = G; V.liqU = 0; if (!n) return;
    if (!SPH) SPH = new THREE.IcosahedronGeometry(1, 2);
    var top = G.reduce(function (a, g) { return Math.max(a, g.usd); }, 0), cw = cs / (M.t1 - M.t0) * WX, u = V.liqU = ppuNow(), R = clamp(Math.min(cw * 0.48, 11 / u) * Q.sz, 2.2 / u, 60 / u), gap = R * 0.35 + 3 / u, z = 0;
    var m = new THREE.InstancedMesh(SPH, lam({ color: 0xffffff, emissive: Q.a && Q.b ? 0x000000 : Q.a || Q.b || V.pal.liq, emissiveIntensity: Q.a && Q.b ? 0 : 0.35, transparent: Q.op < 1, opacity: Q.op }), G.length); m.count = 0;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(G.length * 3), 3); m.userData.t = []; m.userData.info = []; m.frustumCulled = false;
    if (!_m4) { _m4 = new THREE.Matrix4(); _q = new THREE.Quaternion(); _v = new THREE.Vector3(); _s = new THREE.Vector3(); }
    var gL = col(Q.a || V.pal.liq), gS = col(Q.b || V.pal.liq), E = V.ext; G.sort(function (a, b) { return a.i - b.i; });
    G.forEach(function (g) {
      var c = V.cols[g.i], r = R * Math.max(0.34, Math.sqrt(g.usd / top)), lg = g.side === 'long', y = lg ? V.Y(c.l) - gap - r : V.Y(c.h) + gap + r;
      /* or all in one row: over the picture, or on the floor behind the volume; shorts and longs in two lanes */
      if (Q.pos === 'top') { y = E.y1 + 0.6 + R + (lg ? 0 : R * 2.3); } else if (Q.pos === 'floor') { y = E.floor + r; z = -(DZ * 0.5 + 1.5 + R) - (lg ? 0 : R * 2.6); }
      _v.set(V.X(c.t + cs / 2), y, z); _s.set(r, r, r); _m4.compose(_v, _q, _s); m.setMatrixAt(m.count, _m4); m.setColorAt(m.count, lg ? gL : gS); m.userData.t[m.count] = c.t; m.userData.info[m.count] = { k: 'l', g: g }; m.count++;
    });
    done(m); V.root.add(m); V.timed.push(m); V.pick.push(m);
  }
  /* pixels for one unit of the scene, where the camera looks: what must keep its size on the screen is measured with it */
  function ppuNow() { var D = V.cam && V.shown && V.tgt ? V.cam.position.distanceTo(V.tgt) : 0; return D > 1 ? V.cv.clientHeight / (2 * D * Math.tan(V.cam.fov * Math.PI / 360)) : Math.max(2, V.cv.clientWidth / 160); }
  function colOf(t) { var c = V.cols, lo = 0, hi = c.length - 1; if (hi < 0 || t < c[0].t || t >= c[hi].t + V.colSec) return -1; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (c[m].t <= t) lo = m; else hi = m - 1; } return lo; }
  /* Liang-Barsky: the part of the segment (x1,y1)-(x2,y2) inside the box, or null */
  function clipSeg(x1, y1, x2, y2, bx0, by0, bx1, by1) {
    if (![x1, y1, x2, y2].every(isFinite)) return null;
    var dx = x2 - x1, dy = y2 - y1, t0 = 0, t1 = 1, P = [-dx, dx, -dy, dy], Q = [x1 - bx0, bx1 - x1, y1 - by0, by1 - y1];
    for (var i = 0; i < 4; i++) {
      if (P[i] === 0) { if (Q[i] < 0) return null; continue; }
      var r = Q[i] / P[i];
      if (P[i] < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
    return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy];
  }
  /* the reader's own drawings on this coin: lines at their prices, and how many lie outside the view's range */
  function drawings() {
    var D = A.DRAW ? A.DRAW() : null, list = D && D[V.M.sym] ? D[V.M.sym] : [], E = V.ext, X = V.X, Y = V.Y, out = 0, byCol = {}, on = C.draws, Q = ly('draws'), seen = 0;
    list.forEach(function (dr) {
      if (!dr || !Array.isArray(dr.pts) || dr.hide) return;
      var ps = dr.pts.filter(function (p) { return p && p.p != null && isFinite(p.p); }); if (!ps.length) return;
      var inR = ps.some(function (p) { return p.p >= E.lo && p.p <= E.hi; });
      seen++; if (!inR) { out++; return; } if (!on) return;
      var c = /^#[0-9a-f]{6}$/i.test((dr.s && dr.s.c) || '') ? dr.s.c : '#f7931a', pos = (byCol[c] = byCol[c] || []);
      if (dr.k === 'hline' || dr.k === 'hray' || ps.length === 1) {
        var y = Y(ps[0].p), xa = dr.k === 'hray' ? clamp(X(ps[0].t), E.x0, E.x1) : E.x0; pos.push(xa, y, 0.02, E.x1, y, 0.02);
        label(E.x1, y, 0.02, ltr(esc(fp(ps[0].p))), 'm3d-dr', 1).el.style.setProperty('--c', c);
      } else {
        /* each piece is cut where it leaves the box of this view (time and price), never squashed against its edge */
        var ya = Math.min(Y(E.lo), Y(E.hi)), yb = Math.max(Y(E.lo), Y(E.hi));
        for (var i = 1; i < ps.length; i++) {
          var c2 = clipSeg(X(ps[i - 1].t), Y(ps[i - 1].p), X(ps[i].t), Y(ps[i].p), E.x0, ya, E.x1, yb);
          if (c2) pos.push(c2[0], c2[1], 0.02, c2[2], c2[3], 0.02);
        }
      }
    });
    Object.keys(byCol).forEach(function (c) {
      var L = byCol[c], n = Math.round(Q.sz * 2), u = 0.8 / ppuNow(), all = [], i, k; if (!L.length) return;
      for (k = 0; k < n; k++) for (i = 0; i < L.length; i += 6) { var o = (k - (n - 1) / 2) * u; all.push(L[i], L[i + 1] + o, L[i + 2], L[i + 3], L[i + 4] + o, L[i + 5]); }
      var dl = lines(all, null, { color: c, opacity: 0.95 * Q.op }); dl.material.depthTest = false; dl.renderOrder = 50; V.root.add(dl);      /* over the volume, under the candles */
      if (Q.pos !== 'sheet') return; var S = [], zz = DZ * 0.6; for (i = 0; i < L.length; i += 6) S.push(L[i], L[i + 1], -zz, L[i + 3], L[i + 4], -zz, L[i + 3], L[i + 4], zz, L[i], L[i + 1], -zz, L[i + 3], L[i + 4], zz, L[i], L[i + 1], zz);
      sheet(S, c, 0.16 * Q.op);
    });
    V.drawOut = out; V.drawN = seen;
  }
  function sheet(pos, c, op) { var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); var m = new THREE.Mesh(g, basic({ color: c, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; V.root.add(m); return m; }
  /* ahead: the usual-move cone from the last price, and the walls of resting orders in the book now */
  function ahead() {
    var M = V.M, E = V.ext, X = V.X, Y = V.Y, pal = V.pal, last = V.cols[V.cols.length - 1]; V.nWall = []; if (!last) return; if (!V.cone) coneOf();
    var Q = ly('ahead'), cc = Q.a || pal.cone, x0 = X(Math.min(Date.now() / 1000, M.t1)), steps = 40, K = V.cone, roof = [], ZD = 5, pos1 = [], pos2 = [], ln = [];
    function strip(arr, kk) {
      for (var s = 0; s < steps; s++) {
        var ta = s / steps * E.ah, tb = (s + 1) / steps * E.ah, xa = x0 + ta / (M.t1 - M.t0) * WX, xb = x0 + tb / (M.t1 - M.t0) * WX;
        var sa = K.sd * Math.sqrt(ta / K.sec), sb = K.sd * Math.sqrt(tb / K.sec);
        var ya1 = Y(K.p * Math.exp(kk * sa)), ya0 = Y(K.p * Math.exp(-kk * sa)), yb1 = Y(K.p * Math.exp(kk * sb)), yb0 = Y(K.p * Math.exp(-kk * sb));
        arr.push(xa, ya0, 0, xb, yb0, 0, xb, yb1, 0, xa, ya0, 0, xb, yb1, 0, xa, ya1, 0);
        if (kk === 2) roof.push(xa, ya1, -ZD, xb, yb1, -ZD, xb, yb1, ZD, xa, ya1, -ZD, xb, yb1, ZD, xa, ya1, ZD, xa, ya0, -ZD, xb, yb0, -ZD, xb, yb0, ZD, xa, ya0, -ZD, xb, yb0, ZD, xa, ya0, ZD);      /* a roof and a floor: the range is seen from above and from the side too */
        if (kk === 1) ln.push(xa, ya1, 0.01, xb, yb1, 0.01, xa, ya0, 0.01, xb, yb0, 0.01);
      }
    }
    strip(pos2, 2); strip(pos1, 1);
    [[pos2, 0.08], [pos1, 0.14], [roof, 0.1]].forEach(function (q) { var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q[0], 3)); var m = new THREE.Mesh(g, basic({ color: cc, transparent: true, opacity: q[1] * Q.op, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; full(m); });
    full(lines(ln, null, { color: cc, opacity: 0.5 * Q.op }));
    var xe = x0 + E.ah / (M.t1 - M.t0) * WX;
    label(xe, Y(K.p * Math.exp(2 * K.sd * Math.sqrt(E.ah / K.sec))), 0, ltr(esc(fp(K.p * Math.exp(2 * K.sd * Math.sqrt(E.ah / K.sec))))) + ' <i>2σ</i>', 'm3d-cone', 2);
    label(xe, Y(K.p * Math.exp(-2 * K.sd * Math.sqrt(E.ah / K.sec))), 0, ltr(esc(fp(K.p * Math.exp(-2 * K.sd * Math.sqrt(E.ah / K.sec))))) + ' <i>2σ</i>', 'm3d-cone', 2);
    /* the book's biggest walls inside the view, drawn from now into the future: longer = more resting size */
    var B = V.book; if (!B) return;
    var all = [];
    Object.keys(B.bid).forEach(function (k) { var p = (+k + 0.5) * V.bookStep; if (p >= E.lo && p <= E.hi && p >= B.lo) all.push({ side: 'bid', p: p, q: B.bid[k] }); });
    Object.keys(B.ask).forEach(function (k) { var p = (+k + 0.5) * V.bookStep; if (p >= E.lo && p <= E.hi && p <= B.hi) all.push({ side: 'ask', p: p, q: B.ask[k] }); });
    var bids = all.filter(function (w) { return w.side === 'bid'; }).sort(function (a, b) { return b.q - a.q; }).slice(0, 8), asks = all.filter(function (w) { return w.side === 'ask'; }).sort(function (a, b) { return b.q - a.q; }).slice(0, 8);
    var W = bids.concat(asks), qm = W.reduce(function (m, w) { return Math.max(m, w.q); }, 0); if (!qm) return; V.nWall = W.map(function (w) { return w.q / qm; }); W = W.filter(function (w) { return w.q >= qm * Q.min; });
    var wm = boxes(W.length, basic({ transparent: true, opacity: pal.wall * Q.op })), rowH = Math.max(0.12, V.bookStep / (E.hi - E.lo) * HY * 0.7);
    W.forEach(function (w) {
      var L = (xe - x0) * clamp(w.q / qm, 0.05, 1);
      put(wm, x0 + L / 2, Y(w.p), 0, L, rowH, 1.6, col(w.side === 'bid' ? pal.buy : pal.sell), 0, { k: 'w', w: w });
    });
    full(done(wm)); V.pick.push(wm);
  }
  /* what the eye should not miss: the busiest bar, the most bought and sold, stacked imbalances, the extremes, the busiest price */
  function callouts() {
    var M = V.M, cols = V.cols, X = V.X, Y = V.Y, cs = V.colSec, out = [];
    if (!cols.length) return; var Q = ly('call'), all = [];
    function at(c) { return ffull(c.t); }
    var busy = cols.reduce(function (a, c) { return c.v > a.v ? c : a; }), mb = cols.reduce(function (a, c) { return c.buy - c.sell > a.buy - a.sell ? c : a; }), ms = cols.reduce(function (a, c) { return c.sell - c.buy > a.sell - a.buy ? c : a; });
    if (busy.v > 0) out.push({ c: busy, y: busy.h, txt: T('m3k_busiest', { tf: colName(cs) }) + ' <b>' + ltr(esc(fv(busy.v) + ' ' + M.coin)) + '</b>', sub: at(busy) });
    if (mb.buy > mb.sell) out.push({ c: mb, y: mb.h, txt: T('m3k_buy') + ' <b class="b">' + ltr(esc(fsv(mb.buy - mb.sell) + ' ' + M.coin)) + '</b>', sub: at(mb) });
    if (ms.sell > ms.buy) out.push({ c: ms, y: ms.l, txt: T('m3k_sell') + ' <b class="s">' + ltr(esc(fsv(ms.buy - ms.sell) + ' ' + M.coin)) + '</b>', sub: at(ms), below: true });
    /* stacked imbalances: three or more neighbouring prices at RATIO:1 the same way in one column */
    var bestB = null, bestS = null;
    cols.forEach(function (c) {
      var colMax = 0, j; for (j = 0; j < c.ks.length; j++) colMax = Math.max(colMax, c.bs[j] + c.ss[j]);
      var run = 0, side = 0, from = 0, vol = 0;
      for (j = 0; j <= c.ks.length; j++) {
        var b = j < c.ks.length ? c.bs[j] : 0, s = j < c.ks.length ? c.ss[j] : 0, v = b + s, sd = v >= colMax * 0.12 ? (s > 0 && b / s >= RATIO ? 1 : b > 0 && s / b >= RATIO ? -1 : 0) : 0;
        if (j < c.ks.length && sd && sd === side && c.ks[j] === c.ks[j - 1] + 1) { run++; vol += v; }
        else {
          if (run >= 3) { var rec = { c: c, n: run, lo: c.ks[from], hi: c.ks[j - 1], vol: vol }; if (side > 0 && (!bestB || rec.vol > bestB.vol)) bestB = rec; if (side < 0 && (!bestS || rec.vol > bestS.vol)) bestS = rec; }
          side = sd; run = sd ? 1 : 0; from = j; vol = v;
        }
      }
    });
    function stackTxt(r, key) { return T(key, { n: r.n, r: RATIO }) + ' <b>' + ltr(esc(fp(r.lo * M.step) + '–' + fp((r.hi + 1) * M.step))) + '</b>'; }
    if (bestB) out.push({ c: bestB.c, y: (bestB.hi + 1) * M.step, txt: stackTxt(bestB, 'm3k_stackB'), sub: at(bestB.c), cls: 'b' });
    if (bestS) out.push({ c: bestS.c, y: bestS.lo * M.step, txt: stackTxt(bestS, 'm3k_stackS'), sub: at(bestS.c), cls: 's', below: true });
    var hi = cols.reduce(function (a, c) { return c.h > a.h ? c : a; }), lo = cols.reduce(function (a, c) { return c.l < a.l ? c : a; });
    out.push({ c: hi, y: hi.h, txt: T('m3k_hi') + ' <b>' + ltr(esc(fp(hi.h))) + '</b>', sub: at(hi) });
    out.push({ c: lo, y: lo.l, txt: T('m3k_lo') + ' <b>' + ltr(esc(fp(lo.l))) + '</b>', sub: at(lo), below: true });
    /* the busiest price of the whole view (its point of control) */
    var tot = {}; cols.forEach(function (c) { for (var j = 0; j < c.ks.length; j++) tot[c.ks[j]] = (tot[c.ks[j]] || 0) + c.bs[j] + c.ss[j]; });
    var pk = null, pv = -1; Object.keys(tot).forEach(function (k) { if (tot[k] > pv) { pv = tot[k]; pk = +k; } });
    var poc = null; if (pk != null) { poc = (pk + 0.5) * M.step; var pos = [V.ext.x0, Y(poc), 0.03, V.ext.x1, Y(poc), 0.03]; full(lines(pos, null, { color: nu() ? V.pal.poc : V.pal.acc, opacity: 0.7 })); }
    if (poc != null) label(V.ext.x0 + 1, Y(poc), 0.03, T('m3k_poc') + ' <b>' + ltr(esc(fp(poc))) + '</b>', 'm3d-call m3d-pocall', 6, M.t1);
    var big = LIVE.old.concat(LIVE.liq).filter(function (x) { return x.t >= M.t0 && (!M.rp || x.t < M.now); }).sort(function (a, b) { return b.usd - a.usd; })[0];
    var bi = big ? colOf(big.t) : -1; if (bi >= 0) out.push({ t: cols[bi].t + cs / 2, y: big.side === 'long' ? cols[bi].l : cols[bi].h, below: big.side === 'long', far: 1, txt: T('m3k_liq') + ' <b>' + ltr(esc(usd(big.usd))) + '</b>', sub: ffull(big.t), cls: 'l' });
    if (nu()) {
      /* the first four say what most want to know; several about one candle become one after the other, never on top of each other */
      var rank = { hi: 9, lo: 8.9 }; out.forEach(function (o, i) {
        var pr = o.c === hi && o.y === hi.h && !o.cls && /m3d|<b>/.test(o.txt) && o.txt.indexOf(T('m3k_hi')) === 0 ? rank.hi : o.txt.indexOf(T('m3k_lo')) === 0 ? rank.lo : 7 - i * 0.2, cl = o.cls || (o.c === mb && o.txt.indexOf(T('m3k_buy')) === 0 ? 'b' : o.c === ms && o.txt.indexOf(T('m3k_sell')) === 0 ? 's' : '');
        if (C.style !== 'imb' && (o.c === (bestB && bestB.c) && o.cls === 'b' || o.c === (bestS && bestS.c) && o.cls === 's')) return;
        all.push([o, cl, pr]);
      });
      /* as many as the reader wants, the ones that say most first */
      all.sort(function (a, b) { return b[2] - a[2]; }).slice(0, Q.n).forEach(function (a) { var o = a[0], l = label(o.c ? X(o.c.t + cs / 2) : X(o.t), Y(o.y), 0, '<span>' + o.txt + '</span>', 'm3d-call ' + a[1], a[2], o.c ? o.c.t : o.t, { side: o.below ? 'b' : 't', sub: o.sub }); if (Q.sz !== 1) l.el.style.fontSize = (11.5 * Q.sz).toFixed(1) + 'px'; if (Q.op < 1) l.el.style.opacity = Q.op; });
      return;
    }
    var stem = [];
    out.forEach(function (o, i) {
      var x = o.c ? X(o.c.t + cs / 2) : X(o.t), y = Y(o.y), dy = (o.below ? -1 : 1) * (2.2 + (i % 3) * 1.4);
      stem.push(x, y, 0, x, y + dy, 0);
      label(x, y + dy, 0, '<span>' + o.txt + '</span><small>' + esc(o.sub || '') + '</small>', 'm3d-call ' + (o.cls || '') + (o.below ? ' dn' : ''), 7 - i * 0.1, o.c ? o.c.t : o.t);
    });
    full(lines(stem, null, { color: V.pal.light ? 0x222222 : 0xffffff, opacity: 0.45 }));
  }
  /* the net (bought − sold) of every column, written on the floor in front of it */
  function netFigures() {
    var M = V.M, X = V.X, E = V.ext, cs = V.colSec;
    if (nu()) {
      if (!M.fp) return; var k = V.nfK = netK(), cc = V.cols, g, i, mx = 0, out = []; for (i = 0; i < cc.length; i += k) { g = cc.slice(i, i + k); var nn = g.reduce(function (a, c) { return a + c.buy - c.sell; }, 0); mx = Math.max(mx, Math.abs(nn)); out.push([(X(g[0].t) + X(g[g.length - 1].t + cs)) / 2, nn, g[g.length - 1].t]); } V.nNet = out.map(function (q) { return Math.abs(q[1]) / (mx || 1); });
      
      var Q = ly('netf'), sum = 0, sty = function (l, v) { var c = v >= 0 ? Q.a : Q.b; if (c) l.el.style.setProperty('color', c, 'important'); if (Q.sz !== 1) l.el.style.fontSize = (11 * Q.sz).toFixed(1) + 'px'; };
      out.forEach(function (q) { sum += q[1]; if (Math.abs(q[1]) < Q.min * mx) return; sty(label(q[0], E.floor, DZ * 0.5 + 1.4, ltr(esc(fsv(q[1]))), 'm3d-nf ' + (q[1] >= 0 ? 'b' : 's'), 1 + Math.abs(q[1]) / (mx || 1), q[2]), q[1]); });
      /* along the time axis the columns stand behind each other: there the sum of them all is what can be read */
      sty(label(E.x1, E.floor, DZ * 0.5 + 1.4, esc(T('m3_net')) + ' ' + ltr(esc(fsv(sum) + ' ' + M.coin)), 'm3d-nf ' + (sum >= 0 ? 'b' : 's'), 7, cc[cc.length - 1].t, { sd: 1 }), sum); return;
    }
    V.cols.forEach(function (c) {
      var n = c.buy - c.sell; if (!M.fp || !isFinite(n)) return;
      label(X(c.t + cs / 2), E.floor, DZ * 0.5 + 1.2, ltr(esc(fsv(n))), 'm3d-nf ' + (n >= 0 ? 'b' : 's'), 1 + Math.min(1, Math.abs(n) / (V.vmax * 8 || 1)), c.t, { rot: true });
    });
  }
  function netK() { var ppu = V.cv.clientHeight / (2 * V.cam.position.distanceTo(V.tgt) * Math.tan(V.cam.fov * Math.PI / 360)) || 6, w = V.colSec / (V.M.t1 - V.M.t0) * WX * ppu, k = 1; while (w * k < 50 && k < 64) k *= 2; return k; }
  function priceTag() {
    var M = V.M, last = V.cols[V.cols.length - 1], first = V.cols[0]; if (!last) return;
    var p = M.lastTrade && M.lastTrade.p ? M.lastTrade.p : last.c, ch = first.o > 0 ? (p / first.o - 1) * 100 : 0, y = V.Y(p), x = V.X(last.t + V.colSec);
    full(lines([x, y, 0, V.ext.x1, y, 0], null, { color: V.pal.acc, opacity: 0.9 }));
    V.tag = label(x + 0.4, y, 0, '<b>' + esc(M.coin) + '</b> ' + ltr(esc(fp(p))) + ' <span class="' + (ch >= 0 ? 'b' : 's') + '">' + ltr(pct(ch)) + '</span>', living() ? 'm3d-tagj m3d-tag' : 'm3d-tag', 9, last.t); if (living()) V.tag.p.x += 1.2;
  }

  /* ---------------------------------------------------------------- the whole market in 3D */
  var GLOW = null;
  function glowTex() {
    if (GLOW) return GLOW;
    var c = d.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.65)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); GLOW = new THREE.CanvasTexture(c); return GLOW;
  }
  var HR = 3.4, HR0 = HR;   /* the height of one "usual move" in scene units */
  function buildMany() {
    clearRoot(); setWX(); HR = UPR ? HR0 * 1.9 : nu() ? HR0 * 1.25 : HR0;
    var W = V.W, N = W.N, mk = W.order, Mn = mk.length, pal = V.pal, gap = Math.min(MOBILE ? (UPR ? 3.2 : 2.2) : 1.8, 280 / Math.max(1, Mn)), yb = -HR * 3.6;
    var X = function (j) { return j / (N - 1) * WX - WX / 2; }, Yr = function (m, j) { return clamp(m.r[j] / m.norm, -3.2, 3.2) * HR; };
    var Z = function (k) { return -(k + 1) * gap - 2; };
    V.X = X; V.Z = Z; V.Yr = Yr;
    V.ext = { x0: -WX / 2, x1: WX / 2 + (C.ahead ? WX * 0.22 : 0), y0: yb, y1: HR * 3.4, z0: Z(Mn), z1: 8, floor: yb - 1, ah: 0 };
    var seg = [], sc = [], fill = [], cRidge = col(pal.ridge), cFar = col(pal.light ? '#a9b4c6' : '#2a3343'), tmp = new THREE.Color(), cB = col(pal.buyHi), cS = col(pal.sellHi);
    for (var j = 1; j < N; j++) {
      for (var k = 1; k < Mn; k++) {
        var m = mk[k], z = Z(k); if (j <= m.first) { seg.push(0, -9999, z, 0, -9999, z); sc.push(0, 0, 0, 0, 0, 0); fill.push(0, -9999, z, 0, -9999, z, 0, -9999, z, 0, -9999, z, 0, -9999, z, 0, -9999, z); continue; }
        var xa = X(j - 1), xb = X(j), ya = Yr(m, j - 1), yb2 = Yr(m, j), f = k / Mn;
        seg.push(xa, ya, z, xb, yb2, z);
        tmp.copy(cRidge).lerp(cFar, Math.pow(f, 0.7)); sc.push(tmp.r, tmp.g, tmp.b, tmp.r, tmp.g, tmp.b);
        fill.push(xa, ya, z, xb, yb2, z, xb, yb, z, xa, ya, z, xb, yb, z, xa, yb, z);
      }
    }
    var rl = lines(seg, sc, { opacity: 0.95 }); V.root.add(rl);
    var fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fill, 3));
    var fm = new THREE.Mesh(fg, basic({ color: pal.fill, transparent: true, opacity: pal.light ? 0.6 : 0.72, side: THREE.DoubleSide })); fm.frustumCulled = false; fm.renderOrder = -1; V.root.add(fm);
    V.mSeg = { line: rl, fill: fm, per: Mn - 1 };
    /* heavy buying and selling: a beam up from the line, as tall as the volume was unusual */
    var sp = []; mk.forEach(function (m, k) { if (k === 0) return; m.spk.forEach(function (s) { sp.push({ m: m, k: k, j: s.j, z: s.z, buy: s.buy }); }); });
    sp.sort(function (a, b) { return a.j - b.j; });
    var bp = [], bc = [], pp = [], pc = [];
    sp.forEach(function (s) {
      var x = X(s.j), y = Yr(s.m, s.j), z = Z(s.k), hgt = (s.z - 2) * 2.6 + 1.4, c2 = s.buy >= 0.55 ? cB : s.buy <= 0.45 ? cS : mix(cB, cS, 0.5);
      bp.push(x, y, z, x, y + hgt, z); bc.push(c2.r, c2.g, c2.b, c2.r * 0.15, c2.g * 0.15, c2.b * 0.15);
      pp.push(x, y + hgt * 0.15, z); pc.push(c2.r, c2.g, c2.b);
    });
    var beams = lines(bp, bc, { opacity: 1, blending: pal.light ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false }); V.root.add(beams);
    var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3));
    var pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: MOBILE ? 1.6 : 1.3, map: glowTex(), vertexColors: true, transparent: true, depthWrite: false, blending: pal.light ? THREE.NormalBlending : THREE.AdditiveBlending, sizeAttenuation: true }));
    pts.frustumCulled = false; V.root.add(pts);
    V.mSpk = { list: sp, beams: beams, pts: pts };
    /* the chart's own coin in front: its candles on the same scale (its move ÷ its usual move), and its bought/sold on the floor */
    var R = mk[0], rows = {}; R.rows.forEach(function (b) { rows[b.t] = b; });
    var base = R.c[R.first], Yp = function (p) { return clamp(Math.log(p / base) / R.norm, -3.4, 3.4) * HR; };
    V.Yp = Yp;
    var body = boxes(N, lam()), wick = boxes(N, basic()), fl = boxes(N * 2, lam({ transparent: true, opacity: 0.9 })), vmax = 0, cw = WX / N, cUp = col(pal.up), cDn = col(pal.dn), cBu = col(pal.buy), cSe = col(pal.sell);
    for (j = 0; j < N; j++) { var b0 = rows[W.t0 + j * W.sec]; if (b0 && b0.v > vmax) vmax = b0.v; }
    for (j = 0; j < N; j++) {
      var b = rows[W.t0 + j * W.sec]; if (!b) continue;
      var x = X(j), up = b.c >= b.o, cc = up ? cUp : cDn, y0 = Yp(Math.min(b.o, b.c)), y1 = Yp(Math.max(b.o, b.c)), info = { k: 'm', j: j };
      put(body, x, (y0 + y1) / 2, 3, cw * 0.62, Math.max(y1 - y0, 0.06), cw * 0.62, cc, j, info);
      put(wick, x, (Yp(b.h) + Yp(b.l)) / 2, 3, cw * 0.12, Math.max(Yp(b.h) - Yp(b.l), 0.06), cw * 0.12, cc, j, info);
      var lb = b.tb / vmax * DZ * 0.16, ls = (b.v - b.tb) / vmax * DZ * 0.16;
      if (lb > 0.005) put(fl, x, V.ext.floor, 3 + lb / 2 + 0.03, cw * 0.8, 0.22, lb, cBu, j, info);
      if (ls > 0.005) put(fl, x, V.ext.floor, 3 - ls / 2 - 0.03, cw * 0.8, 0.22, ls, cSe, j, info);
    }
    [body, wick, fl].forEach(function (m) { V.root.add(done(m)); V.timed.push(m); }); V.pick.push(body, fl);
    /* the coin's usual-move cone ahead of the playhead, and day lines on the floor */
    var gp = [], ds = dayStarts(W.t0, W.t1); V.days = ds;
    ds.list.forEach(function (t) { var x = X((t - W.t0) / W.sec); gp.push(x, V.ext.floor, V.ext.z1, x, V.ext.floor, V.ext.z0); label(x, V.ext.floor, V.ext.z1 + 0.6, esc(ds.kind === 'm' ? fmon(t) : fday(t)), 'm3d-day', 3, (t - W.t0) / W.sec); });
    gp.push(V.ext.x0, V.ext.floor, V.ext.z1, V.ext.x1, V.ext.floor, V.ext.z1);
    V.root.add(lines(gp, null, { color: pal.grid, opacity: pal.gridA * 1.6 }));
    var flr = new THREE.Mesh(new THREE.PlaneGeometry(V.ext.x1 - V.ext.x0 + 6, V.ext.z1 - V.ext.z0 + 4), basic({ color: pal.grid, transparent: true, opacity: pal.gridA * 0.3, depthWrite: false, side: THREE.DoubleSide }));
    flr.rotation.x = -Math.PI / 2; flr.position.set((V.ext.x0 + V.ext.x1) / 2, V.ext.floor - 0.13, (V.ext.z1 + V.ext.z0) / 2); V.root.add(flr);
    var cone = new THREE.Mesh(new THREE.BufferGeometry(), basic({ color: pal.cone, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide })); cone.frustumCulled = false; V.root.add(cone); V.mCone = cone;
    /* labels: the coin and its move at the playhead, at each line's right end */
    V.mLab = mk.map(function (m, k) { var L = label(0, 0, k ? Z(k) : 3, '', 'm3d-mk' + (k ? '' : ' ref'), k ? 1 + Math.abs(m.chg) / 50 + (Mn - k) / Mn : 20, -Infinity, { m: m, k: k }); return L; });
    legend();
    setPlay(V.play.j, true);
  }
  /* the playhead (bar index, may be fractional while playing): everything after it is hidden */
  function setPlay(j, force) {
    if (!V || inMode()) return;
    var many = V.mode === 'many', Nn = many ? V.W.N : V.cols.length;
    j = clamp(j, 1, Nn); var ji = Math.floor(j) - 1;
    if (!force && V.play.shown === ji) { V.play.j = j; return; }
    V.play.j = j; V.play.shown = ji;
    var tp = many ? ji : (V.cols[ji] ? V.cols[ji].t : Infinity);
    V.timed.forEach(function (m) { var ts = m.userData.t, n = m.userData.n, lo = 0, hi = n; while (lo < hi) { var mid = (lo + hi) >> 1; if (ts[mid] <= tp) lo = mid + 1; else hi = mid; } m.count = lo; });
    V.labels.forEach(function (L) { L.hide = L.t > tp; });
    var atEnd = ji >= Nn - 1; if (!many && living()) P.m3j.follow(atEnd ? null : tp); V.root.children.forEach(function (o) { if (o.userData.full) o.visible = atEnd; });
    if (many) {
      var per = V.mSeg.per, seg = Math.max(0, ji) * per;
      V.mSeg.line.geometry.setDrawRange(0, seg * 2); V.mSeg.fill.geometry.setDrawRange(0, seg * 6);
      var sp = V.mSpk.list, lo = 0, hi = sp.length; while (lo < hi) { var md = (lo + hi) >> 1; if (sp[md].j <= ji) lo = md + 1; else hi = md; }
      V.mSpk.beams.geometry.setDrawRange(0, lo * 2); V.mSpk.pts.geometry.setDrawRange(0, lo);
      var W = V.W, X = V.X;
      V.mLab.forEach(function (L) {
        var m = L.opt.m, k = L.opt.k, jj = Math.max(m.first, ji), ch = m.c[jj] > 0 && m.c[m.first] > 0 ? (m.c[jj] / m.c[m.first] - 1) * 100 : 0;
        L.p.set(X(jj) + 0.5, k ? Math.max(V.Yr(m, jj), nu() ? -HR * 0.4 : -1e9) : V.Yp(m.c[jj]), k ? V.Z(k) : 3);
        L.el.innerHTML = '<b>' + esc(m.coin) + '</b> <span class="' + (ch >= 0 ? 'b' : 's') + '">' + ltr(pct(ch)) + '</span>';
        L.pri = k ? 1 + Math.abs(ch) / 30 + (V.W.order.length - k) / V.W.order.length * 0.5 : 20; L.hide = ji < m.first;
      });
      /* the usual-move cone of the chart's coin from the playhead forward */
      var R = V.W.order[0], p = R.c[Math.max(R.first, ji)], pos = [], x0 = X(Math.max(R.first, ji)), xs = WX / (W.N - 1), len = C.ahead ? WX * 0.22 : WX * 0.12, steps = 30;
      for (var s = 0; s < steps; s++) {
        var ka = s / steps * len / xs, kb = (s + 1) / steps * len / xs, sa = R.sd * Math.sqrt(ka) * 2, sb = R.sd * Math.sqrt(kb) * 2, xa = x0 + s / steps * len, xb = x0 + (s + 1) / steps * len;
        pos.push(xa, V.Yp(p * Math.exp(-sa)), 3, xb, V.Yp(p * Math.exp(-sb)), 3, xb, V.Yp(p * Math.exp(sb)), 3, xa, V.Yp(p * Math.exp(-sa)), 3, xb, V.Yp(p * Math.exp(sb)), 3, xa, V.Yp(p * Math.exp(sa)), 3);
      }
      V.mCone.geometry.dispose(); V.mCone.geometry = new THREE.BufferGeometry(); V.mCone.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      if (V.ui.pdate) V.ui.pdate.textContent = ffull(W.t0 + ji * W.sec);
    } else if (V.ui.pdate && V.cols[ji]) V.ui.pdate.textContent = ffull(V.cols[ji].t);
    if (V.ui.prange && !V.ui.prange._drag) V.ui.prange.value = String(Math.round(j));
    V.dirty = true;
  }

  /* ---------------------------------------------------------------- legend, labels, the tooltip */
  function legend() {
    var g = V.ui.leg, M = V.M, it = [];
    function sw(c, t) { return '<span class="m3d-li"><i style="background:' + c + '"></i>' + esc(t) + '</span>'; }
    if (V.mode === 'many') {
      it.push(sw(V.pal.sellHi, T('m3l_heavyS')), sw(V.pal.buyHi, T('m3l_heavyB')));
      it.push('<span class="m3d-li m3d-lt">' + esc(T('m3l_mk', { n: V.W.order.length, d: ffull(V.W.t0) })) + '</span>');
      it.push('<span class="m3d-li m3d-lt">' + esc(T('m3l_cone')) + '</span>');
    } else if (inMode()) { if (mv()) mv().legend(it, sw); }
    else {
      if (weaving()) P.m3w.legend(it, sw); if (living()) P.m3j.legend(it, sw);
      if (M.fp && C.style !== 'candles' && C.style !== 'weave' && C.style !== 'life') it.push(sw(V.pal.sell, T(C.style === 'net' ? 'm3l_soldMore' : 'm3l_sold')), sw(V.pal.buy, T(C.style === 'net' ? 'm3l_boughtMore' : 'm3l_bought')));
      if (M.fp && C.style === 'imb') it.push('<span class="m3d-li m3d-lt">' + esc(T('m3l_ratio', { r: RATIO })) + '</span>');
      if (!living()) it.push('<span class="m3d-li m3d-lt">' + esc(T('m3l_cols', { c: colName(V.colSec) })) + '</span>');
      if (V.liqN) it.push(sw(V.pal.liq, LIVE.since ? T('m3l_liqD', { d: ffull(LIVE.since) }) : T('m3l_liq')));
      if (C.draws && V.drawOut) it.push('<span class="m3d-li m3d-lt">' + esc(T(V.drawOut === 1 ? 'm3l_out1' : 'm3l_out', { n: V.drawOut })) + '</span>');
      if (P.m3x) P.m3x.legend(it, sw);
      if (V.ext.ah) it.push('<span class="m3d-li m3d-lt">' + esc(T('m3l_cone')) + (V.book ? ' · ' + esc(T('m3l_walls')) : '') + '</span>');
      it.push('<span class="m3d-li m3d-src">' + esc(M.fp ? T('m3l_src', { b: colName(M.baseSec) }) + (M.live && M.baseSec === 60 ? ' ' + T('m3l_srcLive') : '') : T(M.soon ? 'm3_soon' : M.pair ? 'm3l_noFp' : 'm3l_kind')) + '</span>');
    }
    g.innerHTML = it.join(''); V.uiAt = (V.uiAt || 0) + 1;
  }
  var ANC = { 'm3d-px': [-1, -0.5], 'm3d-day': [-0.5, 0], 'm3d-poc': [0, -1], 'm3d-call': [-0.5, -1], 'm3d-tag': [0, -0.5], 'm3d-mk': [0, -0.5], 'm3d-nf': [-0.5, 0], 'm3d-dr': [0, -0.5], 'm3d-cone': [0, -0.5], 'm3d-lvl': [0, -0.5], 'm3d-flr': [0, -1], 'm3d-dy': [0, -0.5] };
  var _p = null;
  /* labels never slide under the view's own toolbars, legend or play bar */
  function uiRects() {
    if (V.uiR && V.uiR.at === V.uiAt) return V.uiR.r.slice();
    var o = V.el.getBoundingClientRect(), r = [];
    $$('.m3d-row, .m3d-tr, .m3d-leg, .m3d-play, .m3d-brand, .pm-repbar, .mu-bar, .mu-end, .mz', V.el).forEach(function (e) { if (e.hidden || !e.offsetWidth) return; var b = e.getBoundingClientRect(); r.push([b.left - o.left - 2, b.top - o.top - 2, b.right - o.left + 2, b.bottom - o.top + 2]); });
    V.uiR = { at: V.uiAt, r: r }; return r.slice();
  }
  /* where the candles are on the screen, in strips of 10 pixels: the labels keep off them where they can */
  function strips(W, H) {
    if (V.mode !== 'one' || !V.cols) return null; var n = Math.ceil(W / 10), a = new Float32Array(n).fill(1e9), z = new Float32Array(n).fill(-1e9), top = V.play.on || V.play.j < V.cols.length ? Math.floor(V.play.j) : V.cols.length, w = V.colSec / (V.M.t1 - V.M.t0) * WX / 2;
    var deep = V.M.fp && C.style !== 'candles' && C.style !== 'life' && C.style !== 'weave' && V.cam.position.y - V.tgt.y > V.cam.position.distanceTo(V.tgt) * 0.5 ? DZ * 0.8 : 0;
    for (var i = 0; i < top; i++) { var c = V.cols[i], x = V.X(c.t) + w; _p.set(x, V.Y(c.h), -deep).project(V.cam); if (_p.z > 1 || _p.x < -1.1 || _p.x > 1.1) continue; var sx = (_p.x + 1) / 2 * W, y0 = (1 - _p.y) / 2 * H; _p.set(x, V.Y(c.l), 0).project(V.cam); var y1 = (1 - _p.y) / 2 * H, k = Math.floor(sx / 10); if (k < 0 || k >= n) continue; if (y0 < a[k]) a[k] = y0; if (y1 > z[k]) z[k] = y1; }
    return { a: a, z: z, n: n, hit: function (r) { var s = 0; for (var q = Math.max(0, Math.floor(r[0] / 10)); q <= Math.min(n - 1, Math.floor(r[2] / 10)); q++) { var o = Math.min(r[3], z[q]) - Math.max(r[1], a[q]); if (o > 0) s += o; } return s; } };
  }
  /* the new face: every label has a rank and a few places it may stand at. The first that is free of the others, of the bars and of the candles is taken, a short
     line leads back to its point; one that finds none waits for more room (a closer look, or the pointer) */
  function placeNu() {
    if (!_p) _p = new THREE.Vector3(); var W = V.cv.clientWidth, H = V.cv.clientHeight, list = [], placed = uiRects(), ctx = null, dpr = V.renderer.getPixelRatio(), ov = P.m3x && $('.m3d-ov', V.el), ppu = null, rm = V.room || { t: 0, r: 0, b: 0, l: 0 };
    if (P.m3x && V.mode === 'one') placed = placed.concat(P.m3x.rects()); if (mv()) placed = placed.concat(mv().rects());
    function off(L) { if (L.on) { L.el.style.display = 'none'; L.on = false; } }
    var dr = V.cam.getWorldDirection(new THREE.Vector3()), high = Math.abs(dr.y) > 0.72, side = Math.abs(dr.x) > 0.9;
    V.labels.forEach(function (L) {
      if (L.opt.ax) L.p.z = high ? L.opt.ax[0] : L.opt.ax[1];
      /* along the time axis every candle stands behind the other: there only prices mean something */
      if (L.opt.sd ? !side : side && V.mode === 'one' && (L.el.classList.contains('m3d-nf') || L.el.classList.contains('m3d-call') && L.pri < 6.9)) return off(L);
      if (L.hide || (V.cutX != null && L.p.x > V.cutX + 0.2)) return off(L); _p.copy(L.p).project(V.cam); if (_p.z > 1 || _p.z < -1 || _p.x < -1.2 || _p.x > 1.2 || _p.y < -1.2 || _p.y > 1.2) return off(L);
      L.sx = (_p.x + 1) / 2 * W; L.sy = (1 - _p.y) / 2 * H; if (L.opt.wide) { _p.copy(L.p); _p.x += L.opt.wide / 2; _p.project(V.cam); L.px = Math.abs((_p.x + 1) / 2 * W - L.sx) * 2; } list.push(L);
    });
    var S = strips(W, H), few = 0; list.sort(function (a, b) { return b.pri - a.pri; });
    list.forEach(function (L) {
      var cls = L.el.className.split(' ')[1], a = ANC[cls] || [-0.5, -0.5], call = cls === 'm3d-call', poc = cls === 'm3d-poc';
      if (poc && L.px < 74 && ++few > (MOBILE ? 2 : 4)) return off(L);
      if (!L.on) { L.el.style.display = ''; L.on = true; } if (!L.w || L.dirtyW) { L.w = L.el.offsetWidth; L.hgt = L.el.offsetHeight; L.dirtyW = false; }
      if (L.el.classList.contains('dn')) a = [-0.5, 0]; var w = L.w, h = L.hgt, C2 = [[L.sx + a[0] * w + (a[2] || 0), L.sy + a[1] * h]];
      if (side && V.mode === 'one' && (L === V.tag || /^m3d-j[cp]/.test(cls))) C2[0][0] += 30;      /* along the time axis the candles stand in one line: the tag steps beside it */
      if (cls === 'm3d-tagj') [27, -27, 40, -40, 54, -54, 74, -74, 96, -96].forEach(function (q) { C2.push([L.sx + 4, L.sy - h / 2 + q]); });      /* the price always finds a place beside the ruler */
      if (cls === 'm3d-nf') C2.push([C2[0][0], C2[0][1] + 17], [C2[0][0], C2[0][1] + 32]);      /* where a date stands already, under it */
      if (call) { var u = L.opt.side === 'b' ? 1 : -1; C2 = []; [12, 30, 52, 78].forEach(function (q) { [-0.5, 0.08, -1.08].forEach(function (f) { C2.push([L.sx + f * w, u < 0 ? L.sy - q - h : L.sy + q]); }); }); C2.push([L.sx + 14, L.sy - h / 2], [L.sx - 14 - w, L.sy - h / 2]); }
      if (poc) C2 = [[L.sx - w / 2, L.sy - h - 7], [L.sx - w / 2, L.sy + 7], [L.sx - w / 2, L.sy - h - 30], [L.sx - w / 2, L.sy + 30], [L.sx - w / 2, L.sy - h - 54], [L.sx - w / 2, L.sy + 54]];
      var best = null, cost = 1e9; for (var i = 0; i < C2.length && cost > 0; i++) {
        var x = Math.round(C2[i][0]), y = Math.round(C2[i][1]); if (L.sx >= 0 && L.sx <= W && w < W - 8) x = clamp(x, 4 + rm.l, W - rm.r - w - 4); var r = [x - 3, y - 2, x + w + 3, y + h + 2];
        if (r[2] < 0 || r[0] > W || r[3] < 0 || r[1] < 0 || r[1] > H || placed.some(function (q) { return r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]; })) continue;
        var c = (call || poc) && S ? S.hit(r) : 0; if (c < cost) { cost = c; best = r; }
      }
      if (!best || cost > (call && L.pri >= 8 ? 14 : 2)) return off(L);
      placed.push(best); L.el.style.transform = 'translate(' + (best[0] + 3) + 'px,' + (best[1] + 2) + 'px)';
      if ((call || poc) && ov) { var bx = clamp(L.sx, best[0] + 8, best[2] - 8), by = best[1] > L.sy ? best[1] + 2 : best[3] - 2; if (Math.abs(by - L.sy) > 5) { if (!ctx) { ctx = ov.getContext('2d'); ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineWidth = 1; } ctx.strokeStyle = poc ? V.pal.poc : V.pal.light ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.5)'; ctx.globalAlpha = poc ? 0.7 : 1; ctx.beginPath(); ctx.moveTo(L.sx, L.sy); ctx.lineTo(bx, by); ctx.stroke(); } }
    });
    if (ctx) ctx.restore();
  }
  function placeLabels() {
    if (!V || !V.labels.length) return; if (nu()) return placeNu();
    if (!_p) _p = new THREE.Vector3();
    var W = V.cv.clientWidth, H = V.cv.clientHeight, list = [], placed = uiRects(); if (P.m3x && V.mode === 'one') placed = placed.concat(P.m3x.rects()); if (mv()) placed = placed.concat(mv().rects());
    V.labels.forEach(function (L) {
      if (L.hide || (V.cutX != null && L.p.x > V.cutX + 0.2)) { if (L.on) { L.el.style.display = 'none'; L.on = false; } return; }
      _p.copy(L.p).project(V.cam);
      if (_p.z > 1 || _p.z < -1 || _p.x < -1.2 || _p.x > 1.2 || _p.y < -1.2 || _p.y > 1.2) { if (L.on) { L.el.style.display = 'none'; L.on = false; } return; }
      L.sx = (_p.x + 1) / 2 * W; L.sy = (1 - _p.y) / 2 * H; list.push(L);
    });
    list.sort(function (a, b) { return b.pri - a.pri; });
    list.forEach(function (L) {
      if (!L.on) { L.el.style.display = ''; L.on = true; }
      if (!L.w || L.dirtyW) { L.w = L.el.offsetWidth; L.hgt = L.el.offsetHeight; L.dirtyW = false; }
      var cls = L.el.className.split(' ')[1], a = ANC[cls] || [-0.5, -0.5];
      if (L.el.classList.contains('dn')) a = [-0.5, 0];
      var x = Math.round(L.sx + a[0] * L.w + (a[2] || 0)); if (L.sx >= 0 && L.sx <= W && L.w < W - 8) x = clamp(x, 4, W - L.w - 4); var y = Math.round(L.sy + a[1] * L.hgt), r = [x - 2, y - 1, x + L.w + 2, y + L.hgt + 1];
      var hit = r[2] < 0 || r[0] > W || r[3] < 0 || r[1] > H || placed.some(function (q) { return r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]; });
      if (hit) { L.el.style.display = 'none'; L.on = false; return; }
      placed.push(r); L.el.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    });
  }
  var ray = null, mouse = null;
  function tipAt(ev) {
    if (!V || V.drag) return hideTip();
    var r = V.cv.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top, html = null;
    if (P.m3r) { html = P.m3r.point(mx, my); if (html === true) return hideTip(); }
    if (!html && P.m3x) { html = P.m3x.point(mx, my, ev); if (html === true) return hideTip(); }
    if (!html && mv() && mv().point) { html = mv().point(mx, my); if (html === true) return hideTip(); }
    if (!html && V.mode === 'many') html = ridgeAt(mx, my, r.width, r.height);
    if (!html) {
      if (!ray) { ray = new THREE.Raycaster(); ray.layers.enable(1); mouse = new THREE.Vector2(); }
      mouse.set(mx / r.width * 2 - 1, -my / r.height * 2 + 1); ray.setFromCamera(mouse, V.cam);
      var hits = ray.intersectObjects(V.pick, false).filter(function (x) { return x.instanceId != null && x.instanceId < x.object.count; });
      var nf = hits.length ? hits[0].object.userData.info[hits[0].instanceId] : null; if (nf) html = infoHtml(nf);
      if (V.mode === 'one' && living()) P.m3j.hover(nf && nf.j != null && nf.k === 'x' ? nf.j : null);
    }
    if (!html) return hideTip();
    var tp = V.ui.tip; tp.innerHTML = html; tp.hidden = false;
    var w = tp.offsetWidth, hh = tp.offsetHeight, x = mx + 16, y = my + 14;
    if (x + w > r.width - 6) x = mx - w - 16; if (y + hh > r.height - 6) y = my - hh - 14;
    tp.style.transform = 'translate(' + Math.max(6, x) + 'px,' + Math.max(6, y) + 'px)';
  }
  function pickAt(e) { var r = V.cv.getBoundingClientRect(); return P.m3r.click(e.clientX - r.left, e.clientY - r.top); }
  function hideTip() { if (V && V.ui.tip) V.ui.tip.hidden = true; }
  function row(k, v, cls) { return '<div class="m3d-trw"><span>' + esc(k) + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + v + '</b></div>'; }
  function infoHtml(f) {
    if (!f) return null; var M = V.M, coin = esc(M ? M.coin : '');
    if (f.k === 'c' || f.k === 'r') {
      var c = V.cols[f.i]; if (!c) return null;
      var s = '<div class="m3d-th">' + esc(ffull(c.t)) + ' · ' + esc(colName(V.colSec)) + '</div>';
      if (f.k === 'r') {
        var p0 = c.ks[f.j] * M.step, b = c.bs[f.j], sl = c.ss[f.j];
        s += '<div class="m3d-th2">' + esc(T('m3_at')) + ' ' + ltr(esc(fp(p0) + ' – ' + fp(p0 + M.step))) + '</div>';
        s += row(T('m3l_bought'), ltr(esc(fv(b) + ' ' + M.coin)) + ' <small>' + ltr(esc(usd(b * (p0 + M.step / 2)))) + '</small>', 'b');
        s += row(T('m3l_sold'), ltr(esc(fv(sl) + ' ' + M.coin)) + ' <small>' + ltr(esc(usd(sl * (p0 + M.step / 2)))) + '</small>', 's');
        s += row(T('m3_net'), ltr(esc(fsv(b - sl) + ' ' + M.coin)), b >= sl ? 'b' : 's');
        if (sl > 0 && b / sl >= RATIO) s += '<div class="m3d-tn b">' + esc(T('m3_imbB', { r: (b / sl).toFixed(1) })) + '</div>';
        else if (b > 0 && sl / b >= RATIO) s += '<div class="m3d-tn s">' + esc(T('m3_imbS', { r: (sl / b).toFixed(1) })) + '</div>';
        return s;
      }
      s += row('O', ltr(esc(fp(c.o)))) + row('H', ltr(esc(fp(c.h)))) + row('L', ltr(esc(fp(c.l)))) + row('C', ltr(esc(fp(c.c))));
      s += row(T('m3_vol'), ltr(esc(fv(c.v) + ' ' + M.coin)));
      if (M.fp) { s += row(T('m3l_bought'), ltr(esc(fv(c.buy))), 'b') + row(T('m3l_sold'), ltr(esc(fv(c.sell))), 's') + row(T('m3_net'), ltr(esc(fsv(c.buy - c.sell))), c.buy >= c.sell ? 'b' : 's'); }
      return s;
    }
    if (f.k === 'x') return f.html();
    if (f.k === 'l') {
      var g = f.g, gb = g.big, lh = '<div class="m3d-th">' + esc(ffull(V.cols[g.i] ? V.cols[g.i].t : gb.t)) + ' · ' + esc(colName(V.colSec)) + '</div>' + row(T(g.side === 'long' ? 'm3_liqL' : 'm3_liqS'), ltr(esc(usd(g.usd))), 'l');
      if (g.n > 1) lh += row(T('m3_liqC'), ltr(String(g.n))) + '<div class="m3d-th2">' + esc(T('m3k_liq')) + '</div>' + row(esc(ffull(gb.t)), ltr(esc(usd(gb.usd))), 'l');
      return lh + row(T('m3_at'), ltr(esc(fp(gb.p)))) + row(T('m3_venue'), esc(gb.v === 'bn' ? 'Binance' : 'Bybit'));
    }
    if (f.k === 'w') return '<div class="m3d-th">' + esc(T(f.w.side === 'bid' ? 'm3_bids' : 'm3_asks')) + '</div>' + row(T('m3_at'), ltr(esc(fp(f.w.p - V.bookStep / 2) + ' – ' + fp(f.w.p + V.bookStep / 2)))) + row(T('m3_size'), ltr(esc(fv(f.w.q) + ' ' + M.coin + ' · ' + usd(f.w.q * f.w.p))), f.w.side === 'bid' ? 'b' : 's') + '<div class="m3d-tn">' + esc(T('m3_wallNote')) + '</div>';
    if (f.k === 'p') { var r = f.g.rows[f.kk]; return '<div class="m3d-th">' + esc(V.days.kind === 'm' ? fmon(f.g.a) : fday(f.g.a)) + '</div>' + row(T('m3_at'), ltr(esc(fp(f.kk * M.step) + ' – ' + fp((f.kk + 1) * M.step)))) + row(T('m3l_bought'), ltr(esc(fv(r[0]))), 'b') + row(T('m3l_sold'), ltr(esc(fv(r[1]))), 's'); }
    if (f.k === 'm') {
      var R = V.W.order[0], bb = null; R.rows.forEach(function (x) { if (x.t === V.W.t0 + f.j * V.W.sec) bb = x; }); if (!bb) return null;
      return '<div class="m3d-th">' + esc(R.coin) + ' · ' + esc(ffull(bb.t)) + '</div>' + row('O', ltr(esc(fp(bb.o)))) + row('H', ltr(esc(fp(bb.h)))) + row('L', ltr(esc(fp(bb.l)))) + row('C', ltr(esc(fp(bb.c)))) +
        row(T('m3l_bought'), ltr(esc(fv(bb.tb))), 'b') + row(T('m3l_sold'), ltr(esc(fv(bb.v - bb.tb))), 's');
    }
    return null;
  }
  /* the whole market: the line nearest the pointer (each line's point at the pointer's time) */
  function ridgeAt(mx, my, w, hh) {
    if (!_p) _p = new THREE.Vector3();
    var W = V.W, N = W.N, mk = W.order, best = null, bd = 18 * 18, jmax = Math.floor(V.play.j) - 1;
    for (var k = 1; k < mk.length; k++) {
      var m = mk[k], z = V.Z(k);
      /* where the pointer's ray crosses this line's plane gives its time */
      if (!ray) { ray = new THREE.Raycaster(); ray.layers.enable(1); mouse = new THREE.Vector2(); }
      mouse.set(mx / w * 2 - 1, -my / hh * 2 + 1); ray.setFromCamera(mouse, V.cam);
      var o = ray.ray.origin, dd = ray.ray.direction; if (Math.abs(dd.z) < 1e-6) continue;
      var s = (z - o.z) / dd.z; if (s <= 0) continue;
      var xh = o.x + dd.x * s, j = Math.round((xh + WX / 2) / WX * (N - 1)); if (j < m.first || j > jmax || j < 0 || j >= N) continue;
      _p.set(V.X(j), V.Yr(m, j), z).project(V.cam);
      var sx = (_p.x + 1) / 2 * w, sy = (1 - _p.y) / 2 * hh, dist = (sx - mx) * (sx - mx) + (sy - my) * (sy - my);
      if (dist < bd) { bd = dist; best = { m: m, j: j }; }
    }
    if (!best) return null;
    var M2 = best.m, ch = (M2.c[best.j] / M2.c[M2.first] - 1) * 100;
    return '<div class="m3d-th"><b>' + esc(M2.coin) + '</b> <span class="' + (ch >= 0 ? 'b' : 's') + '">' + ltr(pct(ch)) + '</span> ' + esc(T('m3_since', { d: ffull(W.t0 + M2.first * W.sec) })) + '</div>' +
      row(T('m3_at'), ltr(esc(fp(M2.c[best.j]))) + ' · ' + esc(ffull(W.t0 + best.j * W.sec))) + row(T('m3_like', { s: mk[0].coin }), ltr(M2.corr.toFixed(2))) + row(T('m3_usual'), ltr((M2.sd * 100).toFixed(2) + '%'));
  }

  /* ---------------------------------------------------------------- the camera: presets, orbit, pan, zoom, ride */
  function bounds() { var E = V.ext; return { cx: (E.x0 + E.x1) / 2, S: Math.max(E.x1 - E.x0, HY * 1.6), E: E }; }
  function preset(name) {
    if (inMode()) return V.ext && mv() ? mv().preset(name) : null;
    var B = bounds(), cx = B.cx, S = B.S, E = B.E, v3 = function (x, y, z) { return new THREE.Vector3(x, y, z); };
    if (V.mode === 'many') {
      var zc = E.z0 * 0.42;
      switch (name) {
        case 'front': return [v3(cx, 18, 92), v3(cx, 0, zc * 0.55)];
        case 'tape': return [v3(E.x1 + 10, 9, 16), v3(E.x0 * 0.4, 0, zc * 0.8)];
        case 'profile': return [v3(E.x1 + S * 0.9, 6, zc + 0.01), v3(cx, 0, zc)];
        case 'above': return [v3(cx, S * 1.25, zc + 10), v3(cx, 0, zc)];
        default: return nu() ? UPR ? [v3(cx + 26, 104, 84), v3(cx, 0, zc)] : [v3(cx + 44, 76, 100), v3(cx, 0, zc)] : [v3(cx + 52, 58, 96), v3(cx + 4, -4, zc * 0.62)];
      }
    }
    var yl = V.cols.length ? V.Y(V.cols[V.cols.length - 1].c) : 0;
    switch (name) {
      case 'front': return [v3(cx, 0, S * 1.02), v3(cx, 0, 0)];
      case 'tape': if (UPR) return [v3(E.x1 + S * 0.24, yl + S * 0.2, S * 0.3), v3(E.x0 + (E.x1 - E.x0) * 0.42, yl * 0.4, -2)];
        return [v3(E.x1 + S * 0.05, yl + S * 0.06, S * 0.16), v3(E.x0 + (E.x1 - E.x0) * 0.3, yl * 0.5, -2)];
      case 'profile': return [v3(E.x1 + S * 1.05, 0, 0.01), v3(cx, 0, 0)];
      case 'above': if (UPR) return [v3(cx - S * 0.34, S * 0.86, (E.z0 + E.z1) / 2), v3(cx, 0, (E.z0 + E.z1) / 2)];      /* upright: the time runs up the screen, the newest on top */
        return [v3(cx, S * 0.86, (E.z0 + E.z1) / 2 + S * 0.05), v3(cx, 0, (E.z0 + E.z1) / 2)];
      default: return nu() ? [v3(cx + S * 0.46, S * 0.24, S * 0.88), v3(cx, 0, -2)] : [v3(cx + S * 0.58, S * 0.27, S * 0.78), v3(cx, 0, -2)];
    }
  }
  function goCam(name, instant) {
    if (!V.ext) return;      /* nothing is built yet: the scene's own arrival sets the camera */
    var pr = name === 'ride' ? ridePose() : preset(name); if (!pr) return; if (nu() && P.m3u) V.fitAt = P.m3u.room(); if (REDUCE && REDUCE.matches) instant = true;
    /* a tall, narrow screen (a phone held upright) needs the camera further back to fit the same width */
    var asp = V.cam.aspect || 1.6, fit = name === 'ride' ? 1 : Math.pow(Math.max(1, 1.55 / asp), 0.62);
    if (fit > 1 && !(nu() && V.room && name !== 'tape')) pr[0] = pr[1].clone().add(pr[0].clone().sub(pr[1]).multiplyScalar(Math.min(fit, 2.6)));
    if ((V.mode === 'one' || inMode() || nu()) && name !== 'ride' && (name !== 'tape' || V.mode === 'fan' || V.mode === 'plan')) fitPose(pr);
    if (instant) { V.cam.position.copy(pr[0]); V.tgt.copy(pr[1]); V.cam.lookAt(V.tgt); V.tw = null; V.dirty = true; return; }
    V.tw = { p0: V.cam.position.clone(), t0: V.tgt.clone(), p1: pr[0], t1: pr[1], s: performance.now(), dur: 700 };
  }
  /* move the camera along its line of sight until the whole scene fits the screen, below the toolbars and above the legend */
  function fitPose(pr) {
    if (nu() && V.room) return fitRoom(pr);
    var E = V.ext, cam = V.cam.clone(), dir = pr[0].clone().sub(pr[1]), base = dir.length(), v = new THREE.Vector3();
    var wx = E.x1 - E.x0, xa = E.x0 - wx * 0.09, xb = E.x1 + wx * (V.padR ? 0.08 : 0.13), ys = [E.floor != null ? Math.min(E.floor, E.y0) : E.y0, E.y1], top = MOBILE ? 0.6 : 0.68, bot = -0.86, side = 0.94, sideR = 0.94 - 2 * (V.padR || 0) / Math.max(1, V.cv.clientWidth);
    var over = function (k) {
      cam.position.copy(pr[1]).add(dir.clone().setLength(base * k)); cam.lookAt(pr[1]); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      var m = 0;
      for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) for (var c = 0; c < 2; c++) {
        v.set(a ? xb : xa, ys[b], c ? E.z1 : E.z0).project(cam);
        if (v.z > 1) return 9;
        m = Math.max(m, v.x > 0 ? v.x / sideR : -v.x / side, v.y > 0 ? v.y / top : v.y / bot);
      }
      return m;
    };
    var lo = 0.55, hi = 3.2, k = 1;
    if (over(1) > 1) { lo = 1; for (var i = 0; i < 18; i++) { k = (lo + hi) / 2; if (over(k) > 1) lo = k; else hi = k; } k = hi; }
    else if (over(1) < 0.8) { hi = 1; for (var j = 0; j < 18; j++) { k = (lo + hi) / 2; if (over(k) > 0.92) lo = k; else hi = k; } k = hi; }
    pr[0] = pr[1].clone().add(dir.setLength(base * k));
  }
  /* the same with the new face: the picture's centre stands in the middle of the free room (setViewOffset), and it fills that room */
  function fitRoom(pr) {
    var E = V.ext, cam = V.cam.clone(), dir = pr[0].clone().sub(pr[1]), base = dir.length(), v = new THREE.Vector3(), W = V.cv.clientWidth, H = V.cv.clientHeight, m = V.room, pr0 = V.padR || 0;
    if (P.m3u.room) m = P.m3u.room() || m; V.fitAt = m;
    var hw = Math.max(0.2, 1 - (m.l + m.r + pr0) / W), hh = Math.max(0.2, 1 - (m.t + m.b) / H), pt = [], ph = P.m3u.phone(), lx = (ph ? 46 : 58) / W * 2, rx = (ph ? (V.mode === 'one' ? 84 : 40) : 122) / W * 2, dy = 34 / H * 2, tgt = pr[1].clone();
    var ys = [E.floor != null ? Math.min(E.floor, E.y0) : E.y0, V.mode === 'many' ? HR : E.y1]; cam.clearViewOffset(); cam.updateProjectionMatrix();
    [E.x0, E.x1].forEach(function (x) { ys.forEach(function (y) { [E.z0, E.z1].forEach(function (z) { pt.push([x, y, z]); }); }); });
    function box(k) {
      cam.position.copy(tgt).add(dir.clone().setLength(base * k)); cam.lookAt(tgt); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); var b = [9, -9, 9, -9];
      for (var i = 0; i < pt.length; i++) { v.set(pt[i][0], pt[i][1], pt[i][2]).project(cam); if (v.z > 1 || v.z < -1) return null; b[0] = Math.min(b[0], v.x); b[1] = Math.max(b[1], v.x); b[2] = Math.min(b[2], v.y); b[3] = Math.max(b[3], v.y); } return b;
    }
    for (var r = 0; r < 9; r++) {
      var lo = 0.25, hi = 4; for (var i = 0; i < 18; i++) { var k = (lo + hi) / 2, b = box(k); if (!b || b[1] - b[0] + lx + rx > hw * 2 || b[3] - b[2] + dy > hh * 2) lo = k; else hi = k; }
      b = box(hi); if (!b) break; /* then the middle of what is seen goes to the middle of the room */
      var cx = (b[0] - lx + b[1] + rx) / 2, cy = (b[2] - dy + b[3]) / 2, d0 = cam.position.distanceTo(tgt), h = Math.tan(cam.fov * Math.PI / 360) * d0, ux = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), uy = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      tgt.add(ux.multiplyScalar(cx * h * cam.aspect)).add(uy.multiplyScalar(cy * h));
    }
    pr[1].copy(tgt); pr[0].copy(tgt).add(dir.setLength(base * hi)); V.fitD = base * hi; K.view();
  }
  function ridePose() {
    var j = Math.floor(V.play.j) - 1, v3 = function (x, y, z) { return new THREE.Vector3(x, y, z); };
    if (V.mode === 'many') { var R = V.W.order[0], jj = clamp(j, R.first, V.W.N - 1), x = V.X(jj), y = V.Yp(R.c[jj]); return [v3(x - 20, y + 11, 22), v3(x + 18, y, -30)]; }
    var c = V.cols[clamp(j, 0, V.cols.length - 1)]; if (!c) return null; var xx = V.X(c.t + V.colSec / 2), yy = V.Y(c.c);
    return [v3(xx - 22, yy + 9, 24), v3(xx + 14, yy, -3)];
  }
  var _sph = null, _off = null;
  function orbit(dx, dy) {
    if (!_sph) { _sph = new THREE.Spherical(); _off = new THREE.Vector3(); }
    _off.copy(V.cam.position).sub(V.tgt); _sph.setFromVector3(_off);
    _sph.theta -= dx * 0.0055; _sph.phi = clamp(_sph.phi - dy * 0.0055, 0.04, Math.PI - 0.04);
    _off.setFromSpherical(_sph); V.cam.position.copy(V.tgt).add(_off); V.cam.lookAt(V.tgt); V.dirty = true;
  }
  function pan(dx, dy) {
    var dist = V.cam.position.distanceTo(V.tgt), k = 2 * dist * Math.tan(V.cam.fov * Math.PI / 360) / Math.max(1, V.cv.clientHeight);
    var rgt = new THREE.Vector3().setFromMatrixColumn(V.cam.matrix, 0), up = new THREE.Vector3().setFromMatrixColumn(V.cam.matrix, 1);
    var mv = rgt.multiplyScalar(-dx * k).add(up.multiplyScalar(dy * k)); V.cam.position.add(mv); V.tgt.add(mv); V.dirty = true;
  }
  function dolly(f) {
    if (!_off) { _sph = new THREE.Spherical(); _off = new THREE.Vector3(); }
    _off.copy(V.cam.position).sub(V.tgt); var L = clamp(_off.length() * f, 4, 900); _off.setLength(L); V.cam.position.copy(V.tgt).add(_off); V.dirty = true;
  }
  /* finer or coarser columns as you zoom: a column is never thinner than about 8 pixels on screen */
  function lodCheck() {
    if (!V || V.mode !== 'one') return;
    /* Trend Life: a number belongs to one candle of the chart, so the columns are always those candles */
    if (living()) { if (V.colSec !== V.M.tfSec && V.M.tfSec >= V.M.baseSec) { V.colSec = V.M.tfSec; buildOne(); setPlay(V.cols.length, true); paintUi(); } else if (P.m3j.stale()) { var jl = V.play.j; buildOne(); setPlay(jl, true); } return; }
    if (!V.M.fp) return;
    var M = V.M, span = M.t1 - M.t0, dist = V.cam.position.distanceTo(V.tgt), ppu = V.cv.clientHeight / (2 * dist * Math.tan(V.cam.fov * Math.PI / 360));
    var maxCols = MOBILE ? 600 : 1400, best = null, wv = weaving(), minPx = wv ? 9 : 8, minS = wv ? P.m3w.minSec(M, LADDER) : 0;
    for (var i = 0; i < LADDER.length; i++) {
      var s = LADDER[i]; if (s < M.baseSec || s % M.baseSec || span / s > maxCols || s < minS) continue;
      if (s / span * WX * ppu >= minPx) { best = s; break; }
    }
    if (!best) best = LADDER.filter(function (s) { return s >= M.baseSec && s % M.baseSec === 0 && span / s >= 12; }).pop() || M.baseSec;
    /* with the strategy on, and in a replay, a candle here is never longer than a candle of the chart: its marks belong to that candle */
    if ((M.rp || P.m3x && P.m3x.lock()) && best > M.tfSec && M.tfSec >= M.baseSec && M.tfSec % M.baseSec === 0) best = M.tfSec;
    if (best !== V.colSec) {
      var n0 = V.cols ? V.cols.length : 0, ji = Math.floor(V.play.j) - 1, keep = ji < n0 - 1 && V.cols[ji] ? V.cols[ji].t : null;
      V.colSec = best; buildOne(); setPlay(keep != null ? idxOfT(keep) : V.cols.length, true);
    } else if (nu() && C.netf && !wv && V.nfK && netK() !== V.nfK) { var jn = V.play.j; buildOne(); setPlay(jn, true); }
    else if (C.liq && V.liqU && Math.abs(Math.log(ppuNow() / V.liqU)) > 0.3) { var jq = V.play.j; buildOne(); setPlay(jq, true); }
    else if (wv && P.m3w.stale()) { var jw = V.play.j; buildOne(); setPlay(jw, true); }
  }
  function idxOfT(t) { var c = V.cols; for (var i = 0; i < c.length; i++) if (c[i].t > t) return Math.max(1, i); return c.length; }

  /* ---------------------------------------------------------------- the frame loop (draws only when something moved) */
  /* a slow graphics card must not make the view heavy: the time between frames is measured while the picture moves, and a level of lightness follows from it.
     0 everything · 1 fewer pixels while moving · 2 fewer still, no edge smoothing from the next opening on · 3 the least. At rest the picture is
     always drawn again in full, so a lighter level is only seen in motion. The level is kept for the next visit and goes back up when frames are quick. */
  var QMV = [1, 0.75, 0.6, 0.45], QS = { l: 0, bad: 9, n: 0, s: 0, ok: 0, at: 0, ms: 0, aa: true };
  function qInit() { var q = P.store ? P.store.get('ek_m3q', null) : null; QS.l = q && q.l >= 1 && q.l <= 3 && Date.now() - q.t < 30 * 864e5 ? q.l | 0 : 0; QS.bad = 9; QS.n = QS.s = QS.ok = QS.at = 0; QS.ms = 0; QS.aa = QS.l < 2 && (!MOBILE || (window.devicePixelRatio || 1) < 2); }
  function qSet(l) { QS.l = l; if (V) V.el.classList.toggle('lite', l > 0); QS.n = QS.s = QS.ok = 0; if (P.store) P.store.set('ek_m3q', { l: l, t: Date.now() }); }
  function moves() { return !!(V.tw || V.drag || V.inert || V.settle || V.play.on || (P.m3r && P.m3r.playing())); }
  function ratio(mv) { var b = Math.min(window.devicePixelRatio || 1, MOBILE ? 1.5 : 2); return mv ? Math.min(b, 1.5) * QMV[QS.l] + (QS.l ? 0 : b - Math.min(b, 1.5)) : QS.aa ? b : Math.min(2, b * 1.5); }
  function setRatio(mv) { var r = +ratio(mv).toFixed(2); if (V.pr !== r) { V.pr = r; V.renderer.setPixelRatio(r); V.dirty = true; } }
  function qFrame(now) {
    var dt = now - QS.at, seq = V.seq; QS.at = now; V.seq = true; if (!seq || V.built || dt > 1500) { V.built = false; return; }
    QS.ms = QS.ms ? QS.ms * 0.85 + dt * 0.15 : dt; QS.n++; QS.s += dt;
    if (dt < 19) QS.ok++; else if (dt > 28) QS.ok = 0;
    if (QS.n >= 8 && QS.s > 320) { var a = QS.s / QS.n; if (a > 40 && QS.l < 3) { QS.bad = Math.min(QS.bad, QS.l); qSet(QS.l + 1); } else { QS.n = QS.s = 0; } }
    else if (QS.ok > 120 && QS.l > 0 && QS.l - 1 < QS.bad) qSet(QS.l - 1);
  }
  function loop(now) {
    if (!V) return;
    V.raf = requestAnimationFrame(loop);
    if (P.m3r) { P.m3r.tick(now); if (!V) return; }
    if (V.tw) {
      var k = clamp((now - V.tw.s) / V.tw.dur, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      V.cam.position.lerpVectors(V.tw.p0, V.tw.p1, e); V.tgt.lerpVectors(V.tw.t0, V.tw.t1, e); V.cam.lookAt(V.tgt); V.dirty = true;
      if (k >= 1) { V.tw = null; V.settle = now; }
    }
    if (V.inert && !V.drag && (Math.abs(V.inert.x) > 0.05 || Math.abs(V.inert.y) > 0.05)) { orbit(V.inert.x, V.inert.y); V.inert.x *= 0.9; V.inert.y *= 0.9; V.settle = now; }
    if (V.play.on) {
      var dt = Math.min(0.1, (now - (V.play.last || now)) / 1000), Nn = V.mode === 'many' ? V.W.N : V.cols.length;
      V.play.last = now;
      var nj = V.play.j + dt * C.speed * Math.max(2, Nn / 28);
      if (nj >= Nn) { nj = Nn; playOff(); }
      setPlay(nj);
      if (V.cam_ === 'ride' && !V.drag) { var rp = ridePose(); if (rp) { V.cam.position.lerp(rp[0], 0.08); V.tgt.lerp(rp[1], 0.08); V.cam.lookAt(V.tgt); } }
      V.dirty = true;
    }
    if (V.settle && now - V.settle > 260 && !V.drag && !V.tw) { V.settle = 0; lodCheck(); }
    if (now - (V.refAt || 0) > 450) { V.refAt = now; refit(); }
    var mvs = moves(); setRatio(mvs);
    if (!V.dirty) { V.seq = false; return; }
    V.dirty = false; if (mvs) qFrame(now); else V.seq = false;
    /* the haze keeps the far end soft at any zoom, never the near part */
    if (V.scene.fog && (V.mode === 'one' || nu())) { var fd = V.cam.position.distanceTo(V.tgt); V.scene.fog.near = Math.max(60, fd * 1.3); V.scene.fog.far = Math.max(220, fd * 3.4); }
    trim(); var ta = performance.now(); V.renderer.render(V.scene, V.cam); var tb = performance.now();
    if (P.m3x) P.m3x.paint(); var tc = performance.now();
    placeLabels(); V.js = [tb - ta, tc - tb, performance.now() - tc];
  }
  /* the phone was turned, or the window changed its shape: the scene is built again for the new one */
  function reshape() {
    if (!V || !V.root || !V.ext || V.play.on) return; if (V.drag) { V.rz = setTimeout(reshape, 300); return; } var own = V.own;
    if (V.mode === 'one' && V.cols && V.M) { var j = V.play.j, all = j >= V.cols.length; V.colSec = defaultCol(V.M); buildOne(); setPlay(all ? V.cols.length : Math.min(j, V.cols.length), true); }
    else if (V.mode === 'many' && V.W) { var j2 = V.play.j; buildMany(); setPlay(j2, true); } else if (inMode()) { enterMode(V.mode); return; } else return;
    if (!own) goCam(V.cam_ || 'turned', true); paintUi();
  }
  function resize() {
    if (!V) return; if (nu()) { var ra = V.el.clientWidth / Math.max(1, V.el.clientHeight); if (V.ra && Math.abs(ra / V.ra - 1) > 0.12) { V.ra = ra; clearTimeout(V.rz); V.rz = setTimeout(reshape, 220); } else if (!V.ra) V.ra = ra; }
    var w = V.el.clientWidth, hh = V.el.clientHeight; if (!w || !hh) return;
    V.renderer.setSize(w, hh, false); V.cam.aspect = w / hh; if (P.m3u) { P.m3u.resize(); P.m3u.room(); } if (P.m3x) P.m3x.resize(w, hh); V.uiAt = (V.uiAt || 0) + 1; V.el.style.setProperty('--m3d-trw', (V.ui.tr.offsetWidth + 16) + 'px'); V.cam.updateProjectionMatrix(); V.labels.forEach(function (L) { L.dirtyW = true; }); V.dirty = true;
  }
  function playOn() { if (!V) return; var Nn = V.mode === 'many' ? V.W.N : V.cols.length; if (V.play.j >= Nn - 0.5) setPlay(1, true); V.play.on = true; V.play.last = 0; paintUi(); }
  function playOff() { if (!V) return; V.play.on = false; paintUi(); }

  /* ---------------------------------------------------------------- live: keep the newest minutes fresh while the view is open */
  function tickLive() {
    if (!V || V.mode !== 'one' || !V.M || !V.M.fp || V.M.rp || d.hidden) return;
    var M = V.M, last = M.base[M.base.length - 1]; if (!last) return;
    var iv = ivName(M.baseSec), now = Math.floor(Date.now() / 1000);
    getJSON((M.src === 'f' ? FAPI : API) + 'klines?symbol=' + M.pair + '&interval=' + iv + '&limit=' + Math.min(1000, Math.ceil((now - last.t) / M.baseSec) + 2) + '&startTime=' + last.t * 1000, 12000).then(function (a) {
      if (!V || V.M !== M || !Array.isArray(a)) return;
      a.map(krow).filter(kOk).forEach(function (b) {
        var n = M.base.length; if (b.t === M.base[n - 1].t) M.base[n - 1] = b; else if (b.t > M.base[n - 1].t) M.base.push(b);
        if (b.h > M.hi || b.l < M.lo) { M.hi = Math.max(M.hi, b.h); M.lo = Math.min(M.lo, b.l); }
      });
      var tl = M.base[M.base.length - 1].t + M.baseSec; if (tl > M.t1) M.t1 = Math.ceil(tl / M.tfSec) * M.tfSec;
      refreshOne();
    }, function () { });
  }
  /* minutes watched trade by trade that no candle covers yet get one of their own, from those trades */
  function tradeMinutes() {
    var M = V.M; if (M.baseSec !== 60) return;
    var lastT = M.base[M.base.length - 1].t;
    Object.keys(M.trades).map(Number).sort(function (a, b) { return a - b; }).forEach(function (t) {
      if (t <= lastT) return; var tr = M.trades[t], ps = Object.keys(tr.r).map(Number); if (!ps.length) return;
      var v = 0, tb = 0; ps.forEach(function (p) { v += tr.r[p][0] + tr.r[p][1]; tb += tr.r[p][0]; });
      M.base.push({ t: t, o: tr.o, h: Math.max.apply(null, ps), l: Math.min.apply(null, ps), c: tr.c, v: v, tb: tb, n: tr.n, synth: true }); lastT = t;
    });
  }
  var refT = 0;
  function refreshOne() {
    if (!V || V.mode !== 'one' || !V.M || V.M.rp) return;
    var now = Date.now(); if (now - refT < (MOBILE ? 8000 : 4000)) { if (!V.refQ) V.refQ = setTimeout(function () { V && (V.refQ = 0); refreshOne(); }, MOBILE ? 8000 : 4000); return; }
    refT = now; tradeMinutes(); V.cache = {};
    var ji = Math.floor(V.play.j) - 1, atEnd = !V.cols || ji >= V.cols.length - 1;
    if (V.play.on) return;
    buildOne(); setPlay(atEnd ? V.cols.length : ji + 1, true);
  }

  /* ---------------------------------------------------------------- the window: toolbars, legend, help, loading */
  function chip(k, txt, title) { return '<button type="button" class="m3d-chip" data-k="' + k + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + txt + '</button>'; }
  function svg(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  var ICO = {
    draws: '<path d="M4 20l3-1 9-9-2-2-9 9z"/><path d="M14 6l2-2 2 2-2 2"/>', ahead: '<path d="M3 12h11"/><path d="M14 7l7 5-7 5"/><path d="M3 7v10" stroke-dasharray="2 2"/>',
    save: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14"/><path d="M12 17.5h.01"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>', play: '<path d="M7 4v16l13-8z"/>', pause: '<path d="M7 4h4v16H7zM14 4h4v16h-4z"/>', reset: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5"/>'
  };
  function buildUi() {
    var el = V.el, u = V.ui = {};
    el.innerHTML = '<canvas class="m3d-cv" tabindex="0"></canvas><canvas class="m3d-ov" aria-hidden="true"></canvas><div class="m3d-labs" aria-hidden="true"></div>' +
      '<div class="m3d-top"><div class="m3d-row m3d-cams" role="toolbar"></div><div class="m3d-row m3d-sub" role="toolbar"></div><div class="m3d-row m3d-xrow" role="toolbar" hidden></div></div>' +
      '<div class="m3d-tr" role="toolbar"></div><div class="m3d-tip" role="tooltip" hidden></div>' +
      '<div class="m3d-play" hidden><button type="button" class="m3d-pb">' + svg(ICO.play) + '</button><input type="range" class="m3d-pr" min="1" max="2" step="1" value="2" dir="ltr"><span class="m3d-pd" dir="ltr"></span><button type="button" class="m3d-sp" dir="ltr"></button></div>' +
      '<div class="m3d-leg"></div><div class="m3d-brand" dir="ltr">entekhab.net</div><div class="m3d-load"><i></i><span></span><div class="m3d-bar"><b></b></div></div><div class="m3d-msg" hidden></div>' +
      '<div class="m3d-help" hidden><div class="m3d-hbox" role="dialog" aria-modal="false"><button type="button" class="m3d-hx">' + svg(ICO.x) + '</button><h3></h3><div class="m3d-hb"></div></div></div>';
    u.cv = $('.m3d-cv', el); u.lab = $('.m3d-labs', el); u.cams = $('.m3d-cams', el); u.sub = $('.m3d-sub', el); u.tr = $('.m3d-tr', el); u.tip = $('.m3d-tip', el);
    u.play = $('.m3d-play', el); u.pb = $('.m3d-pb', el); u.prange = $('.m3d-pr', el); u.pdate = $('.m3d-pd', el); u.sp = $('.m3d-sp', el); u.leg = $('.m3d-leg', el);
    u.load = $('.m3d-load', el); u.msg = $('.m3d-msg', el); u.help = $('.m3d-help', el);
    u.cams.setAttribute('aria-label', T('m3_cams'));
    u.cams.innerHTML = CAMS.map(function (k, i) { return chip(k, esc(T('m3c_' + k)), T('m3c_' + k) + ' (' + (i + 1) + ')'); }).join('') + '<span class="m3d-sep"></span>' + MODES.map(function (k, i) { return chip(k, esc(T('m3c_' + k)), T('m3c_' + k) + (i < 3 ? ' (' + (i + 8) % 10 + ')' : '')); }).join('');
    u.tr.innerHTML = '<button type="button" class="m3d-tb" data-a="draws">' + svg(ICO.draws) + '<span></span></button><button type="button" class="m3d-tb" data-a="ahead">' + svg(ICO.ahead) + '<span></span></button>' +
      '<button type="button" class="m3d-ib" data-a="reset">' + svg(ICO.reset) + '</button><button type="button" class="m3d-ib" data-a="save">' + svg(ICO.save) + '</button><button type="button" class="m3d-ib" data-a="full">' + svg(ICO.full) + '</button>' +
      '<button type="button" class="m3d-ib" data-a="help">' + svg(ICO.help) + '</button><button type="button" class="m3d-tb m3d-close" data-a="close">' + svg(ICO.x) + '<span></span></button>';
    $('[data-a="close"] span', u.tr).textContent = T('m3Close');
    [['reset', 'm3_reset'], ['save', 'm3_save'], ['full', 'm3_full'], ['help', 'm3_help'], ['close', 'm3Close']].forEach(function (q) { var b = $('[data-a="' + q[0] + '"]', u.tr); b.title = T(q[1]); b.setAttribute('aria-label', T(q[1])); });
    u.pb.setAttribute('aria-label', T('m3_play')); u.prange.setAttribute('aria-label', T('m3_time')); u.sp.title = T('m3_speed');
    $('.m3d-help h3', el).textContent = T('m3_help');
    $('.m3d-hb', el).innerHTML = ['m3_h1', 'm3_h2', 'm3_h3', 'm3_h4', 'm3_h5', 'm3_h6', 'm3_h7', 'm3j_h', 'm3w_h', 'm3r_h', 'm3x_h1', 'm3x_h2', 'm3f_h', 'm3v_h', 'm3d_h', 'm3t_hF', 'm3t_hP', 'm3p_h', 'm3z_h', 'm3y_h', 'm3_h8'].map(function (k) { return '<p>' + esc(T(k)) + '</p>'; }).join('') + '<p class="m3d-keys">' + esc(T('m3_keys')) + '</p>';
    /* actions */
    u.cams.addEventListener('click', function (e) { var b = e.target.closest('.m3d-chip'); if (b) camClick(b.getAttribute('data-k')); });
    u.sub.addEventListener('click', function (e) { var b = e.target.closest('.m3d-chip'); if (b) subClick(b.getAttribute('data-k')); });
    u.sub.addEventListener('change', function (e) { if (e.target.classList.contains('m3d-nm')) { C.nmk = +e.target.value; saveCfg(); V.W = null; enterMany(); } });
    u.tr.addEventListener('click', function (e) { var b = e.target.closest('[data-a]'); if (b) act(b.getAttribute('data-a')); });
    u.pb.onclick = function () { if (V.play.on) playOff(); else playOn(); };
    u.prange.addEventListener('input', function () { u.prange._drag = true; playOff(); setPlay(+u.prange.value, true); u.prange._drag = false; });
    u.sp.onclick = function () { C.speed = C.speed === 1 ? 2 : C.speed === 2 ? 4 : 1; saveCfg(); paintUi(); };
    $('.m3d-hx', el).onclick = function () { u.help.hidden = true; };
    u.help.addEventListener('click', function (e) { if (e.target === u.help) u.help.hidden = true; });
  }
  /* why a layer cannot be shown here ('' when it can): its switch then says so instead of doing nothing */
  function why(k) {
    var M = V && V.M; if (!M || V.mode !== 'one') return ''; var nofp = M.fp ? '' : T(M.soon ? 'm3_soon' : M.pair ? 'm3l_noFp' : 'm3l_kind');
    if (k === 'prof' || k === 'relief' || k === 'netf' || k === 'flow') return nofp;
    if (k === 'liq') return M.soon ? T('m3_soon') : !M.pair || !M.fp ? T('m3y_liqX') : V.liqAll || cnt('liq', 0) ? '' : T(M.rp ? 'm3y_liqR' : LIVE.wait || LIVE.sym !== M.pair ? 'm3y_liqW' : 'm3y_liq0');
    if (k === 'strip') return living() && P.m3j.rows() ? T('m3y_stripL') : V.cols && !V.cols.some(function (c) { return c.v > 0; }) ? T('m3y_noVol') : '';
    if (k === 'draws') return !V.drawN ? T('m3y_dr0') : V.drawOut >= V.drawN ? T('m3y_drOut', { n: V.drawN }) : '';
    return '';
  }
  /* on, but its own settings leave nothing to show */
  function note(k) { return k === 'liq' && C.liq && V.liqAll && !V.liqN ? T('m3y_liqMin', { n: V.liqAll }) : k === 'draws' && V.drawOut && V.drawOut < V.drawN ? T(V.drawOut === 1 ? 'm3l_out1' : 'm3l_out', { n: V.drawOut }) : ''; }
  /* how many things a least amount leaves to see; null where that cannot be counted */
  function cnt(k, v) {
    var L = k === 'liq' ? LIVE.old.concat(LIVE.liq).filter(function (x) { return x.t >= V.M.t0; }).map(function (x) { return x.usd; }) : k === 'netf' ? C.netf && V.nNet : k === 'ahead' ? C.ahead && V.nWall : null;
    return L ? L.filter(function (x) { return x >= v; }).length : null;
  }
  function setLy(k, f, v) { var o = Object.assign({}, C.ly[k]); o[f] = v; var L = Object.assign({}, C.ly); L[k] = o; C.ly = lsane(L); /* a layer that is being set is meant to be seen */ if (C[k] === false && !why(k)) { if (k === 'ahead') { act(k); return; } C[k] = true; } saveCfg(); K.rebuild(); }
  function resetLy(k) { if (k) { var L = Object.assign({}, C.ly); delete L[k]; C.ly = L; } else C.ly = {}; saveCfg(); K.rebuild(); }
  function paintUi() {
    var u = V.ui, many = V.mode === 'many'; V.uiAt = (V.uiAt || 0) + 1; V.dirty = true;
    $$('.m3d-chip', u.cams).forEach(function (b) { var k = b.getAttribute('data-k'), on = k === V.cam_ || k === V.mode || (k === 'whole' && many && V.cam_ !== 'ride'); var rpOff = V.M && V.M.rp && (k === 'whole' || MODES.indexOf(k) >= 0); if (k === 'ride' || k === 'whole' || MODES.indexOf(k) >= 0) b.disabled = k === 'ride' ? inMode() : !!rpOff; if (rpOff) { if (!b._ti) b._ti = b.title; b.title = T('m3r_off'); } else if (b._ti) { b.title = b._ti; b._ti = ''; } b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    if (many) {
      u.sub.innerHTML = chip('like', esc(T('m3o_like', { s: V.M ? V.M.coin : 'BTC' }))) + chip('strong', esc(T('m3o_strong'))) +
        '<label class="m3d-nml"><span>' + esc(T('m3_nm')) + '</span><select class="m3d-nm">' + [40, 80, 150, 250].map(function (n) { return '<option value="' + n + '"' + (n === C.nmk ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>';
      $$('.m3d-chip', u.sub).forEach(function (b) { var on = b.getAttribute('data-k') === C.sort; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    } else if (inMode()) u.sub.innerHTML = mv() ? mv().sub() : '';
    else {
      var fp = V.M && V.M.fp, pk = V.days && V.days.kind === 'w' ? 'm3t_profW' : V.days && V.days.kind === 'm' ? 'm3t_profM' : 'm3t_prof';
      u.sub.innerHTML = '<span class="m3d-grp">' + STYLES.map(function (k) { return chip(k, esc(T('m3s_' + k))); }).join('') + '</span><span class="m3d-sep"></span><span class="m3d-grp">' +
        TOGS.map(function (k) { return chip(k, esc(T(k === 'prof' ? pk : k === 'liq' || k === 'strip' ? 'm3y_' + k : k === 'flow' ? 'm3p_flow' : 'm3t_' + k))); }).join('') + '</span>';
      $$('.m3d-chip', u.sub).forEach(function (b) {
        var k = b.getAttribute('data-k'), on = STYLES.indexOf(k) >= 0 ? C.style === k : !!C[k];
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
        if (TOGS.indexOf(k) >= 0) { var w = why(k); if (w) { b.disabled = true; b.title = w; } }
        else if (!fp && k !== 'candles' && !(k === 'life' && P.LifeView)) { b.disabled = true; b.title = T(V.M && V.M.soon ? 'm3_soon' : V.M && V.M.pair ? 'm3l_noFp' : 'm3l_kind'); }
      });
    }
    var dr = $('[data-a="draws"]', u.tr), ah = $('[data-a="ahead"]', u.tr);
    dr.hidden = many || inMode(); ah.hidden = inMode(); dr.classList.toggle('on', C.draws); dr.setAttribute('aria-pressed', String(C.draws)); $('span', dr).textContent = T('m3_draws'); var dw = why('draws'); dr.disabled = !!dw; dr.title = dw;
    ah.classList.toggle('on', C.ahead); ah.setAttribute('aria-pressed', String(C.ahead));
    $('span', ah).textContent = T(V.M && aheadSec(V.M) < 86400 && !many ? 'm3_aheadH' : 'm3_ahead');
    u.play.hidden = !(many || V.cam_ === 'ride') || !!(V.M && V.M.rp);
    var Nn = many ? (V.W ? V.W.N : 2) : (V.cols ? V.cols.length : 2); u.prange.max = String(Math.max(2, Nn)); if (!u.prange._drag) u.prange.value = String(Math.round(V.play.j));
    u.pb.innerHTML = svg(V.play.on ? ICO.pause : ICO.play); u.pb.setAttribute('aria-label', T(V.play.on ? 'm3_pause' : 'm3_play'));
    u.sp.textContent = C.speed + '×';
    if (P.m3x) P.m3x.ui(); V.el.classList.toggle('mu-ctx', V.mode !== 'one'); if (P.m3u) P.m3u.paint();
  }
  function loading(on, txt, frac) {
    var u = V.ui; u.load.classList.toggle('on', !!on); $('span', u.load).textContent = txt || ''; $('.m3d-bar b', u.load).style.width = (frac == null ? 0 : clamp(frac, 0, 1) * 100) + '%';
    $('.m3d-bar', u.load).hidden = frac == null;
  }
  function msg(txt, retry) {
    var u = V.ui; u.msg.hidden = !txt; u.msg.innerHTML = txt ? '<p>' + esc(txt) + '</p>' + (retry ? '<button type="button" class="m3d-chip on">' + esc(T('m3_retry')) + '</button>' : '') : '';
    var b = $('button', u.msg); if (b) b.onclick = retry;
  }
  function camClick(k) {
    if (V.M && V.M.rp && (k === 'whole' || MODES.indexOf(k) >= 0)) return; V.own = false;
    if (MODES.indexOf(k) >= 0) { if (!THREE || !V.root) return; if (V.mode === k) { mv() && mv().leave(); V.gen++; loading(false); msg(''); V.uiR = null; enterOne(C.cam); } else { if (nu()) V.cam_ = 'turned'; enterMode(k); } return; }
    if (inMode() && k === 'ride') return;
    if (k === 'whole') { if (mv()) { mv().leave(); loading(false); msg(''); } if (V.mode === 'many') { V.cam_ = C.cam; enterOne(C.cam); } else { V.cam_ = 'turned'; enterMany(); } return; }
    if (k === 'ride') {
      V.cam_ = 'ride'; paintUi();
      var Nn = V.mode === 'many' ? V.W && V.W.N : V.cols && V.cols.length; if (!Nn) return;
      if (V.M && V.M.rp) { goCam('ride'); return; } setPlay(Math.max(2, Math.round(Nn * 0.04)), true); goCam('ride'); playOn(); return;
    }
    var wasRide = V.cam_ === 'ride';
    V.cam_ = k; if (V.mode === 'one') { C.cam = k; saveCfg(); }
    if (wasRide) { playOff(); setPlay(V.mode === 'many' ? V.W.N : V.cols.length, true); }
    if (nu() && V.mode === 'one' && V.cols && wantDZ() !== DZ) { var j3 = V.play.j; buildOne(); setPlay(j3, true); }
    goCam(k); paintUi();
  }
  /* a card or a row came or went after the picture was set: it takes its place again, unless the reader has moved it himself */
  function refit() {
    if (!nu() || !P.m3u || V.own || V.tw || !V.ext || V.play.on || V.cam_ === 'ride' || V.loading) return; var a = V.fitAt, b = P.m3u.room(); if (!a || !b) return;
    if (['t', 'r', 'b', 'l'].some(function (k) { return Math.abs(a[k] - b[k]) > 14; })) goCam(V.cam_ || 'turned');
  }
  function subClick(k) {
    if (inMode()) { if (mv()) mv().click(k); return; }
    if (V.mode === 'many') { if (k !== C.sort) { C.sort = k; saveCfg(); shapeMany(V.W, V.M ? V.M.pair : null, C.sort); var j = V.play.j; buildMany(); setPlay(j, true); paintUi(); } return; }
    if (STYLES.indexOf(k) >= 0) C.style = k; else C[k] = !C[k];
    saveCfg(); var j2 = V.play.j; buildOne(); setPlay(j2, true); paintUi(); if (STYLES.indexOf(k) >= 0) V.settle = performance.now() - 261;
    V.dirty = true;
  }
  function act(a) {
    if (a === 'close') return close();
    if (a === 'help') { V.ui.help.hidden = !V.ui.help.hidden; return; }
    if (a === 'reset') { if (P.m3z) { P.m3z.mark(); P.m3z.flat(); } V.own = false; goCam(V.cam_ === 'ride' ? 'turned' : V.cam_ || 'turned'); return; }
    if (a === 'full') { var fe = d.fullscreenElement; if (fe) d.exitFullscreen(); else if (V.el.requestFullscreen) V.el.requestFullscreen().catch(function () { }); return; }
    if (a === 'save') return snap();
    if (a === 'draws') { C.draws = !C.draws; saveCfg(); var j = V.play.j; buildOne(); setPlay(j, true); paintUi(); return; }
    if (a === 'ahead') {
      C.ahead = !C.ahead; saveCfg();
      if (V.mode === 'many') { var jm = V.play.j; buildMany(); setPlay(jm, true); goCam(V.cam_ === 'ride' ? 'turned' : V.cam_); paintUi(); return; }
      var go = function () { var j3 = V.play.j; buildOne(); setPlay(j3, true); goCam(V.cam_ === 'ride' ? 'turned' : V.cam_); paintUi(); };
      if (C.ahead) coneOf(); if (C.ahead && !V.M.rp && V.M.pair && V.M.fp) { readBook(V.M.pair, V.bookStep = V.M.step).then(function (B) { if (V) { V.book = B; go(); } }, function () { if (V) { V.book = null; go(); } }); }
      go(); return;
    }
  }
  /* the usual move of the coin: standard deviation of log moves over the last 120 chart bars */
  function coneOf() {
    var M = V.M, sec = M.tfSec, by = {}, closes = [];
    M.base.forEach(function (b) { by[floorT(b.t, sec)] = b.c; });
    Object.keys(by).map(Number).sort(function (a, b) { return a - b; }).slice(-121).forEach(function (t) { closes.push(by[t]); });
    var r = []; for (var i = 1; i < closes.length; i++) if (closes[i] > 0 && closes[i - 1] > 0) r.push(Math.log(closes[i] / closes[i - 1]));
    var m = r.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, r.length), sd = Math.sqrt(r.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / Math.max(1, r.length - 1)) || 0.01;
    var p = M.lastTrade ? M.lastTrade.p : M.base[M.base.length - 1].c, ah = aheadSec(M), s2 = 2 * sd * Math.sqrt(ah / sec);
    V.cone = { p: p, sd: sd, sec: sec, lo2: p * Math.exp(-s2), hi2: p * Math.exp(s2) };
  }
  /* an element as it stands on the page (its boxes, then every word in its own place and colour) drawn into the picture */
  function drawEl(g, el, k, font) {
    var o = V.cv.getBoundingClientRect(), it = d.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT), n = el, rg = d.createRange();
    do {
      if (n.nodeType === 1) {
        var b = n.getBoundingClientRect(), cs = getComputedStyle(n), bg = cs.backgroundColor; if (!b.width || !bg || /, 0\)$|transparent/.test(bg)) continue;
        var x = (b.left - o.left) * k, y = (b.top - o.top) * k, w = b.width * k, h2 = b.height * k, r = Math.min(parseFloat(cs.borderTopLeftRadius) * k || 0, h2 / 2);
        g.fillStyle = bg; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h2, r); g.arcTo(x + w, y + h2, x, y + h2, r); g.arcTo(x, y + h2, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill();
        if (parseFloat(cs.borderTopWidth) > 0) { g.strokeStyle = cs.borderTopColor; g.lineWidth = k; g.stroke(); }
      } else {
        var ps = getComputedStyle(n.parentNode), re = /\S+/g, m, op = 1; for (var e = n.parentNode; e && e !== V.el; e = e.parentNode) op *= +getComputedStyle(e).opacity;
        g.font = ps.fontWeight + ' ' + (parseFloat(ps.fontSize) * k).toFixed(1) + 'px ' + font; g.fillStyle = ps.color; g.textBaseline = 'middle'; g.textAlign = 'center'; g.globalAlpha = op;
        while ((m = re.exec(n.nodeValue))) {
          rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); var q = rg.getBoundingClientRect(), tx = m[0].replace(/[\u2066\u2069]/g, ''); if (!q.width || !tx) continue;
          g.direction = /[\u0590-\u08ff]/.test(tx) ? 'rtl' : 'ltr'; g.fillText(tx, (q.left + q.width / 2 - o.left) * k, (q.top + q.height / 2 - o.top) * k);
        }
        g.globalAlpha = 1;
      }
    } while ((n = it.nextNode()));
  }
  /* a picture of what is on screen, labels and the site's name included */
  function snap() {
    V.renderer.render(V.scene, V.cam);
    var w = V.cv.width, hh = V.cv.height, k = w / V.cv.clientWidth, c = d.createElement('canvas'); c.width = w; c.height = hh;
    var g = c.getContext('2d'); g.fillStyle = V.pal.bg; g.fillRect(0, 0, w, hh); g.drawImage(V.cv, 0, 0); if (P.m3x) P.m3x.snap(g, w, hh, k);
    var font = getComputedStyle(V.el).fontFamily || 'sans-serif';
    V.labels.forEach(function (L) { if (L.on) drawEl(g, L.el, k, font); });
    $$('.m3d-mcard', V.el).forEach(function (q) { if (!q.hidden) drawEl(g, q, k, font); });
    g.font = '600 ' + Math.round(13 * k) + 'px ' + font; g.fillStyle = 'rgba(247,147,26,.9)'; g.textAlign = 'right'; g.direction = 'ltr'; g.fillText('entekhab.net', w - 12 * k, hh - 12 * k);
    var a = d.createElement('a'); a.download = 'entekhab-3d-' + (V.M ? V.M.coin : 'market') + '-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '') + '.png';
    a.href = c.toDataURL('image/png'); d.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------------------------------------------------------------- mouse, touch, keys */
  function bindInput() {
    var cv = V.ui.cv, pts = {}, last = null, pinch = 0, mid = null, moved = 0;
    function n() { return Object.keys(pts).length; }
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('pointerdown', function (e) {
      cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch (x) { }
      pts[e.pointerId] = { x: e.clientX, y: e.clientY }; V.tw = null; V.inert = null; moved = 0;
      V.drag = { pan: e.button === 2 || e.button === 1 || e.shiftKey || e.ctrlKey || e.metaKey };
      if (n() === 1 && P.m3z && P.m3z.el()) { var rz = cv.getBoundingClientRect(); if (!V.drag.pan && P.m3z.down(e, e.clientX - rz.left, e.clientY - rz.top)) { V.drag.z = 1; hideTip(); return; } if (V.drag.pan) P.m3z.mark(); }
      if (n() === 2) { if (V.drag && P.m3z) { P.m3z.up(); P.m3z.mark(); } var a = Object.keys(pts).map(function (k) { return pts[k]; }); pinch = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); mid = { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 }; }
      last = { x: e.clientX, y: e.clientY, t: performance.now() }; V.own = true; hideTip();
    });
    cv.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) { if (e.pointerType === 'mouse') { if (!V.hoverQ) { V.hoverQ = requestAnimationFrame(function () { if (!V) return; V.hoverQ = 0; if (P.m3z) { var rh = cv.getBoundingClientRect(); P.m3z.hover(e.clientX - rh.left, e.clientY - rh.top); } tipAt(e); }); } } return; }
      pts[e.pointerId] = { x: e.clientX, y: e.clientY }; var rm = P.m3z && P.m3z.el() ? cv.getBoundingClientRect() : null;
      if (n() === 1 && V.drag && V.drag.z) { P.m3z.move(e, e.clientX - rm.left, e.clientY - rm.top); moved++; return; }
      if (n() >= 2) {
        var a = Object.keys(pts).map(function (k) { return pts[k]; }), dd = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), m2 = { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 };
        if (pinch > 0 && dd > 0) { if (rm) P.m3z.zoom(m2.x - rm.left, m2.y - rm.top, pinch / dd); else dolly(pinch / dd); } if (mid) pan(m2.x - mid.x, m2.y - mid.y); pinch = dd; mid = m2; moved++; V.settle = performance.now(); return;
      }
      var dx = e.clientX - last.x, dy = e.clientY - last.y, now = performance.now(); moved += Math.abs(dx) + Math.abs(dy);
      if (V.drag && V.drag.pan) { pan(dx, dy); if (rm) P.m3z.inside(); } else { orbit(dx, dy); V.inert = { x: dx * 0.6, y: dy * 0.6 }; }
      last = { x: e.clientX, y: e.clientY, t: now }; V.settle = now;
    });
    function up(e) {
      if (P.m3z && P.m3z.up()) { moved = 9; V.inert = null; } delete pts[e.pointerId]; if (n() < 2) { pinch = 0; mid = null; }
      if (!n()) { V.drag = null; if (V.inert && performance.now() - (last ? last.t : 0) > 80) V.inert = null; if (moved < 4 && !(mv() && mv().pick && mv().pick(e.clientX - cv.getBoundingClientRect().left, e.clientY - cv.getBoundingClientRect().top)) && !(P.m3r && pickAt(e)) && !(P.m3x && P.m3x.click(e)) && e.pointerType !== 'mouse') tipAt(e); }
      else { var k = Object.keys(pts)[0]; last = { x: pts[k].x, y: pts[k].y, t: performance.now() }; }
    }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hideTip(); if (mv() && mv().out) mv().out(); } });
    cv.addEventListener('wheel', function (e) { e.preventDefault(); if (P.m3z && P.m3z.el()) { var rw = cv.getBoundingClientRect(); hideTip(); P.m3z.wheel(e, e.clientX - rw.left, e.clientY - rw.top); return; } V.tw = null; V.own = true; dolly(Math.exp((e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY) * 0.0012)); V.settle = performance.now(); hideTip(); }, { passive: false });
    cv.addEventListener('dblclick', function (e) {
      if (P.m3z && P.m3z.el()) { var rd = cv.getBoundingClientRect(); if (P.m3z.dbl(e.clientX - rd.left, e.clientY - rd.top)) return; }
      if (!ray) { ray = new THREE.Raycaster(); ray.layers.enable(1); mouse = new THREE.Vector2(); }
      var r = cv.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(mouse, V.cam);
      var hit = ray.intersectObjects(V.pick, false).filter(function (x) { return x.instanceId == null || x.instanceId < x.object.count; })[0];
      if (!hit) { if (P.m3z && P.m3z.el()) P.m3z.fit(); return; } if (P.m3z) P.m3z.mark(); V.own = true;
      var off = V.cam.position.clone().sub(V.tgt).multiplyScalar(0.6);
      V.tw = { p0: V.cam.position.clone(), t0: V.tgt.clone(), p1: hit.point.clone().add(off), t1: hit.point.clone(), s: performance.now(), dur: 600 };
    });
    V.el.addEventListener('keydown', function (e) {
      if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.key !== 'Escape') return;
      var k = e.key;
      if (P.m3r && P.m3r.key(e)) { e.stopPropagation(); return; }
      if (P.m3x && P.m3x.key(e)) { e.preventDefault(); e.stopPropagation(); return; }
      if (mv() && mv().key && mv().key(e)) { e.preventDefault(); e.stopPropagation(); return; }
      if (P.m3u && P.m3u.key(e)) { e.preventDefault(); e.stopPropagation(); return; }
      if (P.m3z && P.m3z.el() && P.m3z.key(e)) { e.preventDefault(); e.stopPropagation(); return; }
      if (k === 'Escape') { if (!V.ui.help.hidden) { V.ui.help.hidden = true; } else if (!d.fullscreenElement) close(); e.preventDefault(); e.stopPropagation(); return; }
      if (/^[0-9]$/.test(k)) { camClick(CAMS.concat(MODES)[+k ? +k - 1 : 9]); e.preventDefault(); return; }
      if (k === ' ' && !V.ui.play.hidden) { if (V.play.on) playOff(); else playOn(); e.preventDefault(); return; }
      if (k === 'ArrowLeft' || k === 'ArrowRight') { orbit(k === 'ArrowLeft' ? -24 : 24, 0); V.settle = performance.now(); e.preventDefault(); return; }
      if (k === 'ArrowUp' || k === 'ArrowDown') { orbit(0, k === 'ArrowUp' ? -18 : 18); e.preventDefault(); return; }
      if (k === '+' || k === '=') { dolly(0.85); V.settle = performance.now(); return; }
      if (k === '-' || k === '_') { dolly(1.18); V.settle = performance.now(); return; }
      if (k === 'r' || k === 'R') { act('reset'); return; }
      if (k === '?') { act('help'); return; }
      e.stopPropagation();
    });
  }

  /* ---------------------------------------------------------------- the two modes */
  function enterOne(camName) {
    V.mode = 'one'; msg(''); hideTip();
    if (!V.M) return startOne(camName);
    V.colSec = V.colSec || defaultCol(V.M); V.cache = {}; if (P.m3x) P.m3x.enter();
    V.cam_ = camName || C.cam; buildOne(); setPlay(V.cols.length, true); goCam(V.cam_ === 'ride' ? 'turned' : V.cam_, !V.shown); var first = !V.shown; V.shown = true; if (first && P.m3z) P.m3z.restore(); paintUi();
  }
  function defaultCol(M) {
    var span = M.t1 - M.t0, s = M.tfSec;
    if (s < M.baseSec || s % M.baseSec) s = M.baseSec;
    while (span / s > (MOBILE ? 360 : 700)) { var nx = LADDER.filter(function (x) { return x > s && x % M.baseSec === 0; })[0]; if (!nx) break; s = nx; }
    return s;
  }
  function startOne(camName) {
    var cell = V.cell, my = ++V.gen;
    var Q = V.shown && V.M && !V.M.soon && !V.M.rp && !cell.replay ? null : quick(cell); V.own = false;
    if (Q) { if (Q.rp) closeLive(); V.M = Q; V.book = null; V.colSec = defaultCol(Q); V.cache = {}; if (V.shown && V.mode === 'one' && V.cols) { buildOne(); setPlay(V.cols.length, true); goCam(V.cam_ === 'ride' && !Q.rp ? 'turned' : V.cam_); paintUi(); } else enterOne(camName); }
    V.ui.load.classList.toggle('mini', !!(V.M && V.cols)); V.ui.load.classList.toggle('hold', !Q);
    loading(true, T('m3_loadFp', { i: 0, n: '…' }), 0);
    loadOne(cell, function (i, n) { if (V && V.gen === my) loading(true, T('m3_loadFp', { i: i, n: n }), n ? i / n : null); }).then(function (M) {
      if (!V || V.gen !== my) return;
      loading(false); V.ui.load.classList.remove('mini', 'hold'); var seen = !!V.cols && V.mode === 'one', was = V.colSec; V.M = M; V.colSec = defaultCol(M); V.cache = {}; V.bookStep = M.step; if (M.rp) { closeLive(); V.book = null; }
      if (M.pair && M.fp && !M.rp) {
        if (LIVE.sym !== M.pair) { closeLive(); LIVE.liq = []; LIVE.sym = M.pair; openLiq(M.pair, function () { if (V && V.mode === 'one') refreshOne(); }); }
        if (M.baseSec === 60) openTrades(M, function () { if (V && V.mode === 'one' && V.M === M) refreshOne(); });
        LIVE.timers.push(setInterval(tickLive, MOBILE ? 30000 : 20000));
        if (C.ahead) { coneOf(); readBook(M.pair, M.step).then(function (B) { if (V && V.M === M) { V.book = B; buildOne(); setPlay(V.cols.length, true); } }, function () { }); }
      }
      if (C.ahead) coneOf();
      if (seen) { var own = V.own; if (own && was >= M.baseSec) V.colSec = was; if (V.play.on) playOff(); buildOne(); setPlay(V.cols.length, true); if (!own) goCam(V.cam_ === 'ride' && !M.rp ? 'turned' : V.cam_); else V.settle = performance.now(); paintUi(); if (P.m3x) P.m3x.enter(); }
      else enterOne(camName);
      if (V.wantMany) { var wm = V.wantMany; V.wantMany = false; V.cam_ = 'turned'; if (MODES.indexOf(wm) >= 0) enterMode(wm); else enterMany(); }
    }, function (e) {
      if (!V || V.gen !== my) return; loading(false); V.ui.load.classList.remove('mini', 'hold'); if (String(e && e.message) === 'replay') return;
      msg(String(e && e.message) === 'nodata' ? T('m3_noData') : T('m3_fail', { e: String(e && e.message || e) }), function () { msg(''); startOne(camName); });
    });
  }
  function enterMany() {
    unpull(); var my = ++V.gen; V.mode = 'many'; if (V.scene && V.scene.fog) { V.scene.fog.near = 160; V.scene.fog.far = 420; } hideTip(); playOff();
    var go = function () { if (!V || V.gen !== my) return; loading(false); V.play.j = V.W.N; buildMany(); goCam(V.cam_ === 'ride' ? 'ride' : 'turned', false); paintUi(); };
    paintUi();
    if (V.W && V.W.n === C.nmk) { shapeMany(V.W, V.M ? V.M.pair : null, C.sort); return go(); }
    clearRoot(); loading(true, T('m3_loadMk', { i: 0, n: C.nmk }), 0); V.dirty = true;
    var ref = V.M || { pair: V.cell.cfg.sym + 'USDT', tfSec: 3600 };
    loadMany({ pair: ref.pair, tfSec: ref.tfSec || 3600 }, C.nmk, function (i, n) { if (V && V.gen === my) loading(true, T('m3_loadMk', { i: i, n: n }), i / n); }).then(function (W) {
      if (!V || V.gen !== my) return;
      if (!W.mk.length) throw new Error('nodata');
      W.n = C.nmk; V.W = shapeMany(W, ref.pair, C.sort); go();
    }).catch(function (e) {
      if (!V || V.gen !== my) return; loading(false);
      msg(String(e && e.message) === 'binance' ? T('m3_noBn') : T('m3_fail', { e: String(e && e.message || e) }), function () { msg(''); enterMany(); });
    });
  }

  /* ---------------------------------------------------------------- open and close */
  function css() {
    if ($('#m3d-css')) return; var l = d.createElement('link'); l.id = 'm3d-css'; l.rel = 'stylesheet'; l.href = '/assets/pro/m3d.css?v=' + P.M3D_V; d.head.appendChild(l);
  }
  function open(cell, wantMany) {
    A = P.app; if (!A || !cell) return;
    if (V) { if (V.cell === cell && V.cell.cfg.sym === (V.M && V.M.sym)) return close(); close(); }
    if (cell.blind) { if (A.toast) A.toast(T('m3r_blind')); return; }
    C = cfg(); css();
    var grid = $('#pm-grid'); if (!grid) return;
    var el = h('<div class="m3d" role="region"></div>'); el.setAttribute('aria-label', T('m3Title')); el.dir = A.RTL() ? 'rtl' : 'ltr';
    grid.classList.add('m3d-host'); grid.appendChild(el);
    V = { cell: cell, el: el, labels: [], pick: [], timed: [], play: { on: false, j: 2, shown: -2 }, gen: 0, cache: {}, mode: 'one', cam_: C.cam, wantMany: wantMany || false };
    buildUi(); V.cv = V.ui.cv; V.lab = V.ui.lab; paintUi();
    var b3 = $('#pm-3d'); if (b3) { b3.classList.add('on'); b3.setAttribute('aria-pressed', 'true'); }
    if (!glOk()) { msg(T('m3_noGL')); return; }
    loading(true, T('m3_load3'), null);
    Promise.all([loadThree(), loadX()]).then(function () {
      if (!V || V.el !== el) return;
      if (P.m3r) P.m3r.host(V);
      if (nu() && P.m3u) P.m3u.mount(V); if (nu() && P.m3z) P.m3z.mount(V);
      V.pal = palette(); el.style.setProperty('--m3d-bg', V.pal.bg); el.classList.toggle('light', V.pal.light);
      qInit(); el.classList.toggle('lite', QS.l > 0); var r = V.renderer = new THREE.WebGLRenderer({ canvas: V.cv, antialias: QS.aa, alpha: false, powerPreference: 'high-performance' });
      V.pr = +ratio(false).toFixed(2); r.setPixelRatio(V.pr); r.setClearColor(V.pal.bg, 1);
      V.scene = new THREE.Scene(); V.scene.fog = new THREE.Fog(V.pal.bg, 160, 420);
      V.scene.add(new THREE.AmbientLight(0xffffff, V.pal.light ? 0.82 : 0.72));
      var dl = new THREE.DirectionalLight(0xffffff, 0.55); dl.position.set(40, 80, 60); V.scene.add(dl);
      var dl2 = new THREE.DirectionalLight(0xffffff, 0.22); dl2.position.set(-60, 20, -40); V.scene.add(dl2);
      V.cam = new THREE.PerspectiveCamera(38, 1, 0.5, 2000); V.tgt = new THREE.Vector3();
      V.root = new THREE.Group(); V.scene.add(V.root);
      bindInput(); resize();
      V.ro = window.ResizeObserver ? new ResizeObserver(resize) : null; if (V.ro) V.ro.observe(el); else addEventListener('resize', resize);
      V.raf = requestAnimationFrame(loop);
      var cvEl = V.cv; cvEl.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!V || V.cv !== cvEl) return; msg(T('m3_lost'), function () { var c = V.cell; close(); open(c); }); });
      loading(false); startOne(C.cam);
      V.cv.focus({ preventScroll: true });
    }, function () { if (V && V.el === el) { loading(false); msg(T('m3_fail', { e: '3D' }), function () { var c = V.cell; close(); open(c); }); } });
  }
  function close() {
    if (!V) return;
    var v = V; V = null;
    if (v.raf) cancelAnimationFrame(v.raf); if (v.ro) v.ro.disconnect(); else removeEventListener('resize', resize);
    if (v.refQ) clearTimeout(v.refQ);
    closeLive(); if (P.m3x) P.m3x.close(); if (P.m3v) P.m3v.leave(); if (P.m3j) P.m3j.close(); if (P.m3r) P.m3r.close(v); if (P.m3u) P.m3u.close(); if (P.m3z) P.m3z.close(v);
    try { if (v.root) v.root.traverse(function (o) { if (o.geometry && !o.geometry.userData.keep && o.geometry !== BOX && o.geometry !== SPH) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { m.dispose(); }); }); } catch (e) { }
    if (v.renderer) { v.renderer.dispose(); try { v.renderer.forceContextLoss(); } catch (e) { } }
    if (d.fullscreenElement === v.el) d.exitFullscreen().catch(function () { });
    if (v.el.parentNode) v.el.parentNode.removeChild(v.el);
    var grid = $('#pm-grid'); if (grid) grid.classList.remove('m3d-host');
    var b3 = $('#pm-3d'); if (b3) { b3.classList.remove('on'); b3.setAttribute('aria-pressed', 'false'); }
  }
  /* what m3x.js works with */
  var K = {
    V: function () { return V; }, C: function () { return C; }, A: function () { return A; }, THREE: function () { return THREE; }, M: MOBILE, nu: nu, view: function () { if (V && V.cam && P.m3x && P.m3x.view) P.m3x.view(); }, WX: WX, HY: HY, DZ: DZ, IV: IV, API: API, WS: WS_BN,
    T: T, $: $, $$: $$, h: h, esc: esc, ltr: ltr, fp: fp, fv: fv, fsv: fsv, usd: usd, pct: pct, clamp: clamp, ffull: ffull, fday: fday, colName: colName, ivName: ivName, floorT: floorT, chip: chip, svg: svg, row: row,
    trim: trim, onTop: onTop, boxes: boxes, put: put, done: done, lam: lam, basic: basic, lines: lines, col: col, mix: mix, label: label, full: full, clearRoot: clearRoot, clipSeg: clipSeg, pctile: pctile, niceStep: niceStep, niceTicks: niceTicks, spread: spread,
    save: saveCfg, focus: focus, why: why, note: note, cnt: cnt, ly: ly, setLy: setLy, resetLy: resetLy, LDEF: LDEF, LOPT: LOPT, pan: pan, ppu: ppuNow, getJSON: getJSON, klines: klines, pickSrc: pickSrc, sock: sock, paintUi: paintUi, setPlay: setPlay, legend: legend, goCam: goCam, loading: loading, msg: msg, hideTip: hideTip, anc: ANC,
    rebuild: function () { if (!V || V.mode !== 'one' || !V.cols) return; var j = V.play.j, end = j >= V.cols.length - 0.5; buildOne(); setPlay(end ? V.cols.length : j, true); paintUi(); },
    load: loadMd, build: buildOne, columns: columns, close: close, coneOf: coneOf, floor: floorT,
    follow: function () { var q = ridePose(); if (q) { V.cam.position.copy(q[0]); V.tgt.copy(q[1]); V.cam.lookAt(V.tgt); V.dirty = true; } },
    restart: function () { startOne(V.cam_ === 'whole' ? 'turned' : V.cam_); },
    leaveMode: function () { if (mv()) mv().leave(); if (V.mode === 'many') V.cam_ = C.cam; V.gen++; loading(false); msg(''); V.uiR = null; enterOne(C.cam); },
    tween: function (p1, t1, dur) { V.tw = { p0: V.cam.position.clone(), t0: V.tgt.clone(), p1: p1, t1: t1, s: performance.now(), dur: dur || 700 }; }
  };
  P.m3d = {
    open: open, close: close, toggle: function (cell) { if (V && V.cell === cell) close(); else open(cell); }, isOpen: function () { return !!V; },
    /* for the tests: what is on screen, in numbers */
    state: function () {
      if (!V) return null;
      return { mode: V.mode, cam: V.cam_, style: C.style, colSec: V.colSec, cols: V.cols ? V.cols.length : 0, fp: !!(V.M && V.M.fp), src: V.M && V.M.src, base: V.M && V.M.baseSec,
        step: V.M && V.M.step, pair: V.M && V.M.pair, markets: V.W ? V.W.order.length : 0, labels: V.labels.filter(function (l) { return l.on; }).length, play: V.play.j,
        inst: V.timed.map(function (m) { return m.count; }), drawOut: V.drawOut || 0, liq: V.liqN || 0, liqAll: V.liqAll || 0, z: P.m3z ? P.m3z.state() : null, ly: C.ly, book: !!V.book, ahead: V.ext ? V.ext.ah : 0, live: V.M && V.M.live,
        moving: !!V.tw || !!V.settle, q: { l: QS.l, ms: +QS.ms.toFixed(1), aa: QS.aa, pr: V.pr, build: Math.round(V.buildMs || 0), js: (V.js || []).map(function (x) { return +x.toFixed(1); }) }, replay: P.m3r ? P.m3r.state() : null, x: P.m3x ? P.m3x.state() : null, err: V.ui && !V.ui.msg.hidden ? V.ui.msg.textContent : '', loading: V.ui && V.ui.load.classList.contains('on') };
    },
    kit: K,
    cols: function (M, s) { return columns(M, s); }, spread: spread, shape: shapeMany
  };
  /* the chart's coin or timeframe changes under an open view: follow it */
  function hook() {
    A = P.app; if (!A || !A.on) return;
    A.on('sym', function (cell) { if (V && V.cell === cell && V.M && cell.cfg.sym !== V.M.sym) { var wm = V.mode === 'one' ? false : V.mode; close(); open(cell, wm); } });
    A.on('tf', function (cell) { if (V && V.cell === cell && V.M && cell.tfSec && cell.tfSec() !== V.M.tfSec) { var wm = V.mode === 'one' ? false : V.mode; close(); open(cell, wm); } });
  }
  hook();
})();
