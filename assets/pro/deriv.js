/* entekhab.net — /market/: the derivatives desk. Author: Omid Dabbaghchi Mokri.
   One coin's perpetual contracts on seven exchanges side by side, read in the visitor's own browser from their public market data
   (no account, no key, no order): mark and index price, funding brought to eight hours and to a year from each contract's own
   interval, open interest, and over a chosen time the history of funding and open interest, the long/short ratios, the takers'
   buying against their selling and forced closures. No exchange answers everywhere (Binance futures refuses many countries, and
   most are blocked on Iranian lines), so each one stands for itself: the ones that answer fill the desk, one that does not is
   named with the reason, and where OKX is out of reach the site's own copy of its figures (data/derivatives.json, written by the
   site about every quarter of an hour) stands in for it, with its time. A figure nobody gave is not drawn as an empty box: the
   desk says which one is missing and who publishes it. The arithmetic is in P.dcalc (pure; tests/test_pro_deriv.js). */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, d = document, C = P.dcalc = {}, HR = 3600, DAY = 86400;

  /* ================================================================ arithmetic (pure) */
  function num(v) { if (v === '' || v == null) return null; v = +v; return isFinite(v) ? v : null; }
  C.num = num;
  /* a contract's rate, for `h` hours → per cent for eight hours and for a year (added up, not compounded) */
  C.per8 = function (r, h) { return r == null || !(h > 0) ? null : r * 100 * 8 / h; };
  C.year = function (r, h) { return r == null || !(h > 0) ? null : r * 100 * 24 / h * 365; };
  /* settlements [[t, rate]] → per cent for eight hours, each by the hours since the one before it */
  C.fund8 = function (a) { a = a.slice().sort(function (x, y) { return x[0] - y[0]; }); return a.map(function (x, i) { var g = a.length < 2 ? 8 : Math.round((i ? x[0] - a[i - 1][0] : a[1][0] - x[0]) / HR), g2 = i + 1 < a.length ? Math.round((a[i + 1][0] - x[0]) / HR) : g; if (g > 8 && g2 <= 8) g = g2; if (!(g >= 1 && g <= 24)) g = 8; return [x[0], C.per8(x[1], g)]; }); };
  C.median = function (a) { a = a.filter(function (x) { return x > 0; }).sort(function (x, y) { return x - y; }); return a.length ? a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2 : null; };
  C.weigh = function (rows, f) { var s = 0, w = 0; rows.forEach(function (r) { var v = f(r); if (v == null || !(r.usd > 0)) return; s += v * r.usd; w += r.usd; }); return w > 0 ? s / w : null; };
  /* the change over a day of what several exchanges hold together: only those that have both ends */
  C.day = function (list, now) {
    var a = 0, b = 0, n = 0; list.forEach(function (p) { var z = p[p.length - 1]; if (!z || now - z[0] > 6 * HR) return; var t = z[0] - DAY, r = null; p.forEach(function (x) { if (x[0] <= t + 60) r = x; }); if (!r || t - r[0] > 5 * HR || !(r[1] > 0)) return; a += r[1]; b += z[1]; n++; });
    return n ? { pc: (b / a - 1) * 100, n: n } : null;
  };
  /* rows to one point each `step` seconds: the last one of every step */
  C.thin = function (p, step) { var o = []; p.forEach(function (x) { var k = Math.floor(x[0] / step); if (o.length && o[o.length - 1].k === k) o[o.length - 1].x = x; else o.push({ k: k, x: x }); }); return o.map(function (q) { return q.x; }); };

  if (!P.inst || !P.getJSON) return;                                     /* the tests load the arithmetic alone */

  /* ================================================================ the exchanges
     live(coin) → { sym, m (coins in one unit), mark, index, fr, h, next, oi (coins), usd, t }; hist: what each publishes over time,
     as [[seconds, value]] with values in dollars, ratios or rates. Prices and sizes are of one coin, also where a contract is
     quoted by the thousand (1000PEPE, SHIB1000, kPEPE) */
  function fail(k) { var e = new Error(k); e.why = k; return e; }
  function why(e) { var s = e && e.status; return e && e.why ? e.why : s === 451 || s === 403 ? 'refused' : s === 429 || s === 418 ? 'busy' : s === 400 || s === 404 ? 'none' : s ? 'down' : 'off'; }
  function get(u) { return P.getJSON(u, 10000); }
  function post(u, b) { var c = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (c) c.abort(); }, 12000); return fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b), signal: c ? c.signal : undefined }).then(function (r) { clearTimeout(t); if (!r.ok) { var e = new Error('http ' + r.status); e.status = r.status; throw e; } return r.json(); }, function (e) { clearTimeout(t); throw e; }); }
  /* the coin's contract under each name an exchange may give it: the next one is asked only when there is none under this one */
  function names(list, ask) { function go(i) { return ask(list[i][0], list[i][1]).catch(function (e) { if (why(e) === 'none' && i + 1 < list.length) return go(i + 1); throw e; }); } return go(0); }
  function rows(a, f) { return (Array.isArray(a) ? a : []).map(f).filter(function (x) { return x && x[0] > 0 && x[1] != null && isFinite(x[1]); }).sort(function (x, y) { return x[0] - y[0]; }); }
  function sec(ms) { return Math.floor(+ms / 1000); }
  function share(l, s) { l = +l; s = +s; return l > 0 && s > 0 ? l / s : null; }
  function th(c) { return [[c, 1], ['1000' + c, 1e3], ['1000000' + c, 1e6]]; }
  var RG = { '24h': { s: DAY, st: 900, bn: '15m', by: '15min', bk: '15', ok: '5m', gt: '15m' }, '3d': { s: 3 * DAY, st: 1800, bn: '30m', by: '30min', bk: '30', ok: '1H', gt: '30m' }, '7d': { s: 7 * DAY, st: 3600, bn: '1h', by: '1h', bk: '60', ok: '1H', gt: '1h' }, '30d': { s: 30 * DAY, st: 14400, bn: '4h', by: '4h', bk: '240', ok: '1H', gt: '4h' } };
  function cnt(R) { return Math.ceil((R.s + DAY * 0.05) / R.st) + 2; }
  var FA = 'https://fapi.binance.com/', BY = 'https://api.bybit.com/v5/market/', OK = 'https://www.okx.com/api/v5/', BG = 'https://api.bitget.com/api/v2/mix/market/', GT = 'https://api.gateio.ws/api/v4/futures/usdt/', DB = 'https://www.deribit.com/api/v2/public/', HL = 'https://api.hyperliquid.xyz/info';
  function byGet(u) { return get(BY + u).then(function (j) { if (!j || j.retCode === 10001) throw fail('none'); if (j.retCode !== 0) throw fail('down'); return j.result || {}; }); }
  function okGet(u) { return get(OK + u).then(function (j) { if (!j) throw fail('down'); if (j.code !== '0') throw fail(/^51/.test(j.code) ? 'none' : j.code === '50011' ? 'busy' : 'down'); if (!Array.isArray(j.data) || !j.data.length) throw fail('none'); return j.data; }); }
  function bgGet(u) { return get(BG + u).then(function (j) { if (!j || j.code !== '00000') throw fail(j && /^40034|^400172/.test(j.code) ? 'none' : 'down'); if (!j.data || !j.data.length) throw fail('none'); return j.data; }); }
  var HLM = null;
  function hlAll() { if (!HLM || Date.now() - HLM.t > 55000) { HLM = { t: Date.now(), p: post(HL, { type: 'metaAndAssetCtxs' }) }; HLM.p.catch(function () { HLM = null; }); } return HLM.p; }

  var EX = [
    { id: 'binance', n: 'Binance', c: '#4fb0f7',
      live: function (c) { return names(th(c), function (s, m) { s += 'USDT'; return get(FA + 'fapi/v1/premiumIndex?symbol=' + s).then(function (p) { if (!p || p.symbol !== s) throw fail('none'); return Promise.all([get(FA + 'fapi/v1/openInterest?symbol=' + s).catch(function () { return {}; }), get(FA + 'fapi/v1/fundingRate?symbol=' + s + '&limit=1').catch(function () { return []; })]).then(function (r) { var l = r[1] && r[1][0], h = l && p.nextFundingTime > 0 ? Math.round((p.nextFundingTime - l.fundingTime) / 36e5) : null, oi = num(r[0] && r[0].openInterest); return { sym: s, m: m, mark: num(p.markPrice) / m, index: num(p.indexPrice) / m || null, fr: num(p.lastFundingRate), h: h >= 1 && h <= 24 ? h : null, next: +p.nextFundingTime / 1000 || null, oi: oi == null ? null : oi * m }; }); }); }); },
      hist: { oi: function (x, R) { return get(FA + 'futures/data/openInterestHist?symbol=' + x.sym + '&period=' + R.bn + '&limit=' + cnt(R)).then(function (a) { return rows(a, function (r) { return [sec(r.timestamp), num(r.sumOpenInterestValue)]; }); }); },
        ls: function (x, R) { return get(FA + 'futures/data/globalLongShortAccountRatio?symbol=' + x.sym + '&period=' + R.bn + '&limit=' + cnt(R)).then(function (a) { return rows(a, function (r) { return [sec(r.timestamp), num(r.longShortRatio)]; }); }); },
        top: function (x, R) { return get(FA + 'futures/data/topLongShortPositionRatio?symbol=' + x.sym + '&period=' + R.bn + '&limit=' + cnt(R)).then(function (a) { return rows(a, function (r) { return [sec(r.timestamp), num(r.longShortRatio)]; }); }); },
        tk: function (x, R) { return get(FA + 'futures/data/takerlongshortRatio?symbol=' + x.sym + '&period=' + R.bn + '&limit=' + cnt(R)).then(function (a) { return rows(a, function (r) { return [sec(r.timestamp), num(r.buySellRatio)]; }); }); },
        fund: function (x, R, t0) { return get(FA + 'fapi/v1/fundingRate?symbol=' + x.sym + '&startTime=' + t0 * 1000 + '&limit=1000').then(function (a) { return C.fund8(rows(a, function (r) { return [sec(r.fundingTime), num(r.fundingRate)]; })); }); } } },
    { id: 'bybit', n: 'Bybit', c: '#d97726',
      live: function (c) { return names([[c, 1], ['1000' + c, 1e3], [c + '1000', 1e3], ['10000' + c, 1e4], ['1000000' + c, 1e6]], function (s, m) { s += 'USDT'; return byGet('tickers?category=linear&symbol=' + s).then(function (r) { var x = r.list && r.list[0]; if (!x || x.symbol !== s) throw fail('none'); var oi = num(x.openInterest), mk = num(x.markPrice) || num(x.lastPrice); return { sym: s, m: m, mark: mk / m, index: num(x.indexPrice) / m || null, fr: num(x.fundingRate), h: num(x.fundingIntervalHour) || null, next: +x.nextFundingTime / 1000 || null, oi: oi == null ? null : oi * m, usd: num(x.openInterestValue) }; }); }); },
      hist: { /* Bybit gives the open interest in coins: in dollars at each moment's own price */
        oi: function (x, R) { return Promise.all([byGet('open-interest?category=linear&symbol=' + x.sym + '&intervalTime=' + R.by + '&limit=200'), byGet('kline?category=linear&symbol=' + x.sym + '&interval=' + R.bk + '&limit=' + Math.min(1000, cnt(R) + 2))]).then(function (r) { var px = {}; (r[1].list || []).forEach(function (k) { px[k[0]] = +k[1]; }); return rows(r[0].list, function (q) { var p = px[q.timestamp]; return [sec(q.timestamp), p > 0 ? num(q.openInterest) * p : null]; }); }); },
        ls: function (x, R) { return byGet('account-ratio?category=linear&symbol=' + x.sym + '&period=' + R.by + '&limit=' + Math.min(500, cnt(R))).then(function (r) { return rows(r.list, function (q) { return [sec(q.timestamp), share(q.buyRatio, q.sellRatio)]; }); }); },
        fund: function (x, R, t0) { var out = []; function page(end, left) { return byGet('funding/history?category=linear&symbol=' + x.sym + '&startTime=' + t0 * 1000 + '&endTime=' + end + '&limit=200').then(function (r) { var a = r.list || [], old = Infinity; a.forEach(function (q) { out.push([sec(q.fundingRateTimestamp), num(q.fundingRate)]); old = Math.min(old, +q.fundingRateTimestamp); }); return a.length === 200 && left > 1 && old > t0 * 1000 ? page(old - 1, left - 1) : C.fund8(rows(out, function (q) { return q; })); }); } return page(Date.now(), 4); } } },
    { id: 'okx', n: 'OKX', c: '#2fbf8a',
      live: function (c) { var s = c + '-USDT-SWAP'; return okGet('public/funding-rate?instId=' + s).then(function (f) { f = f[0]; return Promise.all([okGet('public/open-interest?instType=SWAP&instId=' + s).catch(function () { return [{}]; }), okGet('public/mark-price?instType=SWAP&instId=' + s).catch(function () { return [{}]; }), okGet('market/index-tickers?instId=' + c + '-USDT').catch(function () { return [{}]; })]).then(function (r) { var h = Math.round((+f.nextFundingTime - +f.fundingTime) / 36e5), o = r[0][0], usd = num(o.oiUsd), oi = num(o.oiCcy); return { sym: s, m: 1, mark: num(r[1][0].markPx) || (usd && oi ? usd / oi : null), index: num(r[2][0].idxPx), fr: num(f.fundingRate), h: h >= 1 && h <= 24 ? h : null, next: +f.fundingTime / 1000 || null, oi: oi, usd: usd }; }); }); },
      hist: { oi: function (x, R, t0, c) { return okGet('rubik/stat/contracts/open-interest-volume?ccy=' + c + '&period=' + R.ok).then(function (a) { return C.thin(rows(a, function (r) { return [sec(r[0]), num(r[1])]; }), R.st); }); },
        ls: function (x, R, t0, c) { return okGet('rubik/stat/contracts/long-short-account-ratio?ccy=' + c + '&period=' + R.ok).then(function (a) { return C.thin(rows(a, function (r) { return [sec(r[0]), num(r[1])]; }), R.st); }); },
        /* each row is the time, what takers sold and what they bought, in dollars: added up for the chart's own step */
        tk: function (x, R, t0, c) { return okGet('rubik/stat/taker-volume?ccy=' + c + '&instType=CONTRACTS&period=' + R.ok).then(function (a) { return okTaker(a, R.st); }); },
        fund: function (x, R, t0) { var out = []; function page(after, left) { return okGet('public/funding-rate-history?instId=' + x.sym + '&limit=100' + (after ? '&after=' + after : '')).catch(function (e) { if (out.length) return []; throw e; }).then(function (a) { var old = Infinity; a.forEach(function (q) { out.push([sec(q.fundingTime), num(q.realizedRate) == null ? num(q.fundingRate) : num(q.realizedRate)]); old = Math.min(old, +q.fundingTime); }); return a.length === 100 && left > 1 && old > t0 * 1000 ? page(old, left - 1) : C.fund8(rows(out, function (q) { return q; })); }); } return page(null, 4); } } },
    { id: 'bitget', n: 'Bitget', c: '#e0b341',
      live: function (c) { return names(th(c).slice(0, 2), function (s, m) { s += 'USDT'; return bgGet('ticker?symbol=' + s + '&productType=USDT-FUTURES').then(function (a) { var x = a[0]; if (x.symbol !== s) throw fail('none'); return bgGet('current-fund-rate?symbol=' + s + '&productType=usdt-futures').catch(function () { return [{}]; }).then(function (f) { f = f[0]; var oi = num(x.holdingAmount), h = num(f.fundingRateInterval); return { sym: s, m: m, mark: (num(x.markPrice) || num(x.lastPr)) / m, index: num(x.indexPrice) / m || null, fr: num(f.fundingRate) == null ? num(x.fundingRate) : num(f.fundingRate), h: h > 0 ? h : null, next: +f.nextUpdate / 1000 || null, oi: oi == null ? null : oi * m }; }); }); }); },
      hist: { fund: function (x) { return bgGet('history-fund-rate?symbol=' + x.sym + '&productType=usdt-futures&pageSize=100').then(function (a) { return C.fund8(rows(a, function (r) { return [sec(r.fundingTime), num(r.fundingRate)]; })); }); } } },
    { id: 'hyper', n: 'Hyperliquid', c: '#d55181',
      live: function (c) { return hlAll().then(function (j) { var u = j && j[0] && j[0].universe || [], q = j && j[1] || [], i = -1, m = 1; u.forEach(function (x, k) { if (x.isDelisted) return; if (x.name === c) { i = k; m = 1; } else if (i < 0 && x.name === 'k' + c) { i = k; m = 1e3; } }); if (i < 0 || !q[i]) throw fail('none'); var x = q[i]; return { sym: u[i].name, m: m, mark: num(x.markPx) / m, index: num(x.oraclePx) / m || null, fr: num(x.funding), h: 1, next: (Math.floor(Date.now() / 36e5) + 1) * HR, oi: num(x.openInterest) * m, t: HLM ? HLM.t : 0 }; }); },
      hist: { fund: function (x, R, t0) { var out = []; function page(from, left) { return post(HL, { type: 'fundingHistory', coin: x.sym, startTime: from }).then(function (a) { a = Array.isArray(a) ? a : []; a.forEach(function (r) { out.push([sec(r.time), num(r.fundingRate)]); }); return a.length >= 500 && left > 1 ? page(+a[a.length - 1].time + 1, left - 1) : C.fund8(rows(out, function (q) { return q; })); }); } return page(t0 * 1000, 3); } } },
    { id: 'gate', n: 'Gate', c: '#a78bfa',
      live: function (c) { return get(GT + 'contracts/' + c + '_USDT').then(function (x) { if (!x || x.position_size == null) throw fail('none'); var oi = num(x.position_size) * num(x.quanto_multiplier), h = num(x.funding_interval) / HR; return { sym: c + '_USDT', m: 1, mark: num(x.mark_price), index: num(x.index_price), fr: num(x.funding_rate), h: h > 0 ? h : null, next: num(x.funding_next_apply), oi: oi }; }); },
      hist: { st: function (x, R) { return get(GT + 'contract_stats?contract=' + x.sym + '&interval=' + R.gt + '&limit=' + cnt(R)); }, fund: function (x, R, t0) { return get(GT + 'funding_rate?contract=' + x.sym + '&limit=1000').then(function (a) { return C.fund8(rows(a, function (r) { return [+r.t, num(r.r)]; }).filter(function (q) { return q[0] >= t0; })); }); } } },
    { id: 'deribit', n: 'Deribit', c: '#8f9bb3',
      live: function (c) { return names(c === 'BTC' || c === 'ETH' ? [[c + '-PERPETUAL', 1], [c + '_USDC-PERPETUAL', 1]] : [[c + '_USDC-PERPETUAL', 1]], function (s) { return get(DB + 'ticker?instrument_name=' + s).then(function (j) { var x = j && j.result; if (!x || !(x.mark_price > 0)) throw fail('none'); var inv = /-PERPETUAL$/.test(s) && !/_USDC/.test(s), oi = num(x.open_interest); return { sym: s, m: 1, mark: x.mark_price, index: num(x.index_price), fr: num(x.funding_8h), h: 8, cont: 1, next: null, oi: inv ? oi / x.mark_price : oi, usd: inv ? oi : null }; }); }); },
      hist: { fund: function (x, R, t0) { return get(DB + 'get_funding_rate_history?instrument_name=' + x.sym + '&start_timestamp=' + t0 * 1000 + '&end_timestamp=' + Date.now()).then(function (j) { return rows(j && j.result, function (r) { return [sec(r.timestamp), num(r.interest_8h) * 100]; }); }); } } }
  ];
  function okTaker(a, st) { var by = {}, o = []; rows(a, function (r) { return [sec(r[0]), num(r[1]), num(r[2])]; }).forEach(function (r) { var k = Math.floor(r[0] / st) * st, q = by[k]; if (!q) o.push(q = by[k] = { t: k, s: 0, b: 0 }); q.s += r[1]; q.b += r[2] || 0; }); return o.map(function (q) { return [q.t, share(q.b, q.s)]; }).filter(function (q) { return q[1] != null; }); }
  /* Gate's table of every step: how many accounts are long and short, its large traders' positions, takers, and the dollars of
     positions closed by force. Its open interest counts both sides of a contract, the others one: halved */
  function gateStats(a, H, now) {
    function s(f) { return rows(a, function (r) { return [+r.time, f(r)]; }); }
    H.oi.gate = s(function (r) { var v = num(r.open_interest_usd); return v > 0 ? v / 2 : null; }); H.ls.gate = s(function (r) { return share(r.long_users, r.short_users) || num(r.lsr_account) || null; });
    H.top.gate = s(function (r) { return share(r.top_long_size, r.top_short_size) || num(r.top_lsr_size) || null; }); H.tk.gate = s(function (r) { return share(r.long_taker_size, r.short_taker_size) || num(r.lsr_taker) || null; });
    H.liqL = s(function (r) { return num(r.long_liq_usd); }); H.liqS = s(function (r) { return num(r.short_liq_usd); });
    var l = 0, k = 0; H.liqL.forEach(function (x) { if (x[0] >= now - DAY) l += x[1]; }); H.liqS.forEach(function (x) { if (x[0] >= now - DAY) k += x[1]; }); H.liq.gate = H.liqL.length ? { n: 'Gate', l: l, s: k } : null;
  }

  /* ================================================================ the dialog */
  var KEY = 'ek_pro_deriv', LCOL = '#5aa9ff', SCOL = '#c79bff', LIQ = { BTC: 1, ETH: 1, SOL: 1 }, SRV = 'https://walls.77-216-236-152.sslip.io/liqs?s=';
  /* the coin whose contracts belong to a market of the page; gold and silver have contracts too */
  function coinOf(sym) { var I = P.inst(sym), i; if (!I) return null; if (I.kind === 'ratio') { for (i = 0; i < I.legs.length; i++) if (coinOf(I.legs[i])) return coinOf(I.legs[i]); return null; } if (I.kind === 'fx2') return I.metal ? I.base : null; if (!/^(perp|usdt|xq|irt|fiat|fut|bs)$/.test(I.kind)) return null; var b = P._perpCoin ? P._perpCoin(I.base) : I.base; return /^[A-Z0-9]{1,14}$/.test(b) && !/^(USDT|USDC|FDUSD|TUSD|DAI)$/.test(b) ? b : null; }
  function dialog() {
    var K = P.xkit, A = K.app(); if (!A) return; var T = A.T, el = K.el, btn = K.btn, $ = A.$, act = A.active().cfg.sym, mine = coinOf(act), coin = mine || 'BTC', mem = P.store.get(KEY, {}) || {}, rg = RG[mem.r] ? mem.r : '7d';
    var dead = false, run = 0, live = {}, hs = null, site = null, srv = null, timers = [], pend = 0, charts = {}, group = [], pct = false, htry = 0;
    var box = A.h('<div class="pm-dv"><div class="pm-dvh"></div><p class="pm-note pm-dvl"></p><p class="pm-dvo" hidden></p><div class="pm-xdc"></div><div class="pm-dvt"></div><p class="pm-dvm" role="status"></p><div class="pm-xdg"></div><details class="pm-xkh"><summary></summary></details></div>');
    var head = $('.pm-dvh', box), lead = $('.pm-dvl', box), cards = $('.pm-xdc', box), tab = $('.pm-dvt', box), miss = $('.pm-dvm', box), grid = $('.pm-xdg', box), other = $('.pm-dvo', box);
    function symOf(c) { var i, L = PL || []; for (i = 0; i < L.length; i++) if (coinOf(L[i]) === c) return L[i]; return /^X(AU|AG)$/.test(c) ? c + '_PERP' : c; }
    var PL = null; function list() { return P.markets().then(function (m) { var seen = {}; return (PL = (m.perp && m.perp.length ? m.perp : m.usdt || []).filter(function (s) { var c = coinOf(s); if (!c || seen[c]) return false; return (seen[c] = 1); })); }); }
    var pick = K.picker({ cur: symOf(coin), list: list, label: function (s) { return coinOf(s) || s; }, sub: function (s) { return (A.symInfo(s) || {}).d || ''; }, onpick: function (s) { coin = coinOf(s) || coin; other.hidden = true; start(); } });
    var rng = K.chips(['24h', '3d', '7d', '30d'].map(function (r) { return [r, r]; }), rg, function (v) { rg = v; mem.r = v; P.store.set(KEY, { r: v }); history(true); }, T('dx_range')), go = btn('pm-btn sm', T('dx_open'), function () { var s = coin + '_PERP', b = PL && symOf(coin); A.closeModal(); A.applySym(b && P.isPerp && P.isPerp(b) ? b : P.inst(s) ? s : coin); });
    var rl = el('span', 'pm-dvr'); rl.appendChild(el('small', null, T('dx_range'))); rl.appendChild(rng); [pick, rl, go].forEach(function (x) { head.appendChild(x); });
    if (!mine) { K.say(other, 'dx_other', { s: P.pair(act) }); other.hidden = false; }
    var DH = $('.pm-xkh', box); $('summary', DH).textContent = T('dx_what'); ['dx_w1', 'dx_w2', 'dx_w3', 'dx_w4', 'dx_w5', 'dx_w6'].forEach(function (k) { DH.appendChild(el('p', null, T(k))); });
    var m = A.modal(T('xt_deriv'), box, { wide: 1, nofocus: true, onclose: function () { dead = true; timers.forEach(clearInterval); clearTimeout(pend); Object.keys(charts).forEach(function (k) { charts[k].c.destroy(); }); pick.close(); } }); if (m) $('.pm-mbox', m).classList.add('pm-xwide');

    function usd(v) { return '$' + P.fmtV(v); }
    function hm(t) { return A.fmtT(t, 'hm'); }
    function soon() { if (!pend) pend = setTimeout(function () { pend = 0; if (!dead) paint(); }, 90); }
    function fresh() { return { oi: {}, ls: {}, top: {}, tk: {}, fund: {}, liq: {}, liqL: [], liqS: [], wait: 0, at: 0 }; }
    function start() { run++; live = {}; hs = fresh(); EX.forEach(function (x) { live[x.id] = { st: 'wait' }; }); srv = null; paint(); EX.forEach(ask); copies(); }
    /* one exchange: its present figures, then (once it is known to answer) its history */
    function ask(x) {
      var my = run, c = coin, L = live[x.id]; L.busy = 1;
      return x.live(c).then(function (r) { if (dead || my !== run) return; var first = L.st !== 'ok'; r.usd = r.usd > 0 ? r.usd : r.oi > 0 && r.mark > 0 ? r.oi * r.mark : null; r.at = r.t ? r.t / 1000 : Date.now() / 1000; live[x.id] = { st: 'ok', r: r }; if (first) past(x); soon(); },
        function (e) { if (dead || my !== run) return; if (window.console && why(e) === 'off') console.info(x.n + ': ' + (e && e.message)); if (L.st === 'ok' && Date.now() / 1000 - L.r.at < 90) { L.busy = 0; return; } live[x.id] = { st: 'bad', why: why(e), at: Date.now() }; soon(); });
    }
    function past(x) {
      var my = run, c = coin, R = RG[rg], g = rg, H = hs, now = Math.floor(Date.now() / 1000), t0 = now - R.s - Math.max(R.st, 900), r = live[x.id].r;
      Object.keys(x.hist).forEach(function (k) { H.wait++; x.hist[k](r, R, k === 'fund' ? Math.min(t0, now - 3 * DAY) : t0, c).then(function (a) { if (dead || my !== run || H !== hs || g !== rg) return; if (k === 'st') gateStats(a, H, now); else H[k][x.id] = a; H.at = now; }, function () { }).then(function () { H.wait--; if (H === hs) soon(); }); });
    }
    /* while a new period is being read the figures of the one before stay */
    function history(quiet) { var was = hs; hs = fresh(); if (quiet) { was.old = null; hs.old = was; grid.classList.add('old'); } EX.forEach(function (x) { if (live[x.id] && live[x.id].st === 'ok') past(x); }); fromCopy(); soon(); }
    /* the site's own copy of OKX (every coin's rate and open interest; for three coins two or three days of history and a day of
       forced closures) and the site's own server, which listens to Binance's and Bybit's forced closures of the same three */
    function copies() {
      var my = run, c = coin; P.getJSON('/data/derivatives.json?v=' + Math.floor(Date.now() / 3e5), 15000).then(function (j) { if (dead || my !== run) return; site = j; fromCopy(); soon(); }, function () { });
      if (LIQ[c]) P.getJSON(SRV + c + 'USDT', 9000).then(function (j) { if (dead || my !== run || !j || !j.day) return; srv = { n: [j.up && j.up.bn ? 'Binance' : '', j.up && j.up.by ? 'Bybit' : ''].filter(Boolean).join(' + ') || 'Binance + Bybit', l: +j.day.long || 0, s: +j.day.short || 0, since: +j.since }; soon(); }, function () { });
    }
    function hv(k, id) { return hs[k][id] || (hs.wait && hs.old ? hs.old[k][id] : null); }
    function copyAge() { return site ? Date.parse(site.updated_at) / 1000 : 0; }
    function fromCopy() {
      var b = site && site[coin]; if (!b) return; var R = RG[rg], q = function (a, f) { return C.thin(rows(a, f || function (x) { return [sec(x[0]), num(x[1])]; }), R.st); };
      hs.copy = { oi: q(b.oi_hist), ls: q(b.long_short), tk: okTaker(b.taker, R.st) }; if (b.liq && b.liq.long_usd_24h != null) hs.liq.okx = { n: T('dx_copy', { x: 'OKX' }), l: b.liq.long_usd_24h, s: b.liq.short_usd_24h, since: b.liq.since / 1000, t: copyAge() };
    }
    /* OKX's row from the copy when OKX itself does not answer; the copy does not say a contract's hours, which are 8 for the three big ones */
    function copyRow() { var a = site && (site.swaps || []).filter(function (x) { return x.coin === coin; })[0], t = copyAge(); if (!a || Date.now() / 1000 - t > 3 * HR) return null; return { copy: 1, at: t, fr: a.funding == null ? null : a.funding / 100, h: LIQ[coin] ? 8 : null, usd: a.oi_usd, mark: null, index: null, next: null }; }
    function table() {
      var L = EX.map(function (x) { var l = live[x.id] || {}, r = l.st === 'ok' ? l.r : null, o = { x: x, st: l.st, why: l.why }; if (!r && x.id === 'okx' && l.st === 'bad' && (r = copyRow())) o.copy = 1; o.r = r; return o; });
      var ref = C.median(L.map(function (o) { return o.r && o.r.mark; })); L.forEach(function (o) { if (o.r && o.r.mark && ref && Math.abs(o.r.mark / ref - 1) > 0.15) { o.r = null; o.st = 'bad'; o.why = 'other'; } });      /* the same letters, another coin */
      return L;
    }
    function by(list) { var n = list.filter(function (x, i, a) { return x && a.indexOf(x) === i; }), s = n.slice(0, 3).join(', ') + (n.length > 3 ? ' +' + (n.length - 3) : ''); return { s: s, all: n.join(', ') }; }
    function card(k, v, sub, src, t, extra) {
      var c = el('div', 'pm-xc pm-dvc'); c.appendChild(el('small', null, T(k))); c.appendChild(v.nodeType ? v : K.ltr(v, 'pm-xkb1')); if (extra) c.appendChild(extra); if (sub) c.appendChild(sub);
      var q = by(src), e = el('em'); if (t) { e.appendChild(K.ltr(hm(t))); e.appendChild(d.createTextNode(' · ')); } var nm = K.ltr(q.s); if (/[\u0600-\u06FF]/.test(q.s)) nm.dir = 'rtl'; e.appendChild(nm); e.title = q.all; c.appendChild(e); cards.appendChild(c); return c;
    }
    function note(key, a) { return K.say(el('i'), key, a); }
    function split(l) { var b = el('span', 'pm-dvb'), i = el('i'), j = el('i'); b.dir = 'ltr'; i.style.cssText = 'width:' + (l * 100).toFixed(1) + '%;background:' + LCOL; j.style.cssText = 'width:' + (100 - l * 100).toFixed(1) + '%;background:' + SCOL; b.appendChild(i); b.appendChild(j); return b; }
    function last(k, order) { var H = hs, i, a; for (i = 0; i < order.length; i++) { a = hv(k, order[i]); if (a && a.length) return { p: a[a.length - 1], n: EX.filter(function (x) { return x.id === order[i]; })[0].n }; } a = H.copy && H.copy[k]; return a && a.length ? { p: a[a.length - 1], n: T('dx_copy', { x: 'OKX' }) } : null; }
    function clock(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / HR) + ':' + ('0' + Math.floor(s % HR / 60)).slice(-2) + ':' + ('0' + s % 60).slice(-2); }

    function paint() {
      var L = table(), ok = L.filter(function (o) { return o.r; }), now = Date.now() / 1000, gone = [], waiting = L.some(function (o) { return o.st === 'wait'; });
      pick.set(symOf(coin)); var at = ok.filter(function (o) { return !o.copy; }).map(function (o) { return o.r.at; });
      if (at.length) K.say(lead, 'dx_lead', { c: coin, n: at.length, t: A.fmtT(Math.max.apply(null, at), 'hms') + ' ' + A.tzLabel(), s: P.saver ? 60 : 15 }); else if (waiting) lead.textContent = T('dx_wait'); else if (ok.length) K.say(lead, 'dx_leadC', { t: K.stamp(ok[0].r.at) + ' ' + A.tzLabel() }); else lead.textContent = T('dx_none');
      cards.textContent = '';
      var R = ok.map(function (o) { return Object.assign({ n: o.copy ? T('dx_copy', { x: o.x.n }) : o.x.n, id: o.x.id, copy: o.copy }, o.r); }), w = R.filter(function (r) { return r.usd > 0; }), names1 = function (a) { return a.map(function (r) { return r.n; }); }, t1 = function (a) { return a.length ? Math.min.apply(null, a.map(function (r) { return r.at; })) : 0; };
      R.sort(function (a, b) { return (b.usd || 0) - (a.usd || 0); }); w.sort(function (a, b) { return b.usd - a.usd; });
      if (w.length) {
        var sum = w.reduce(function (a, r) { return a + r.usd; }, 0), coins = w.every(function (r) { return r.oi > 0; }) ? w.reduce(function (a, r) { return a + r.oi; }, 0) : null, dy = C.day(EX.map(function (x) { return hv('oi', x.id); }).filter(Boolean).concat(!hv('oi', 'okx') && hs.copy && hs.copy.oi ? [hs.copy.oi] : []), now);
        card('dx_oi', usd(sum), dy ? note('dx_oi24', { p: K.pct(dy.pc, 1), n: dy.n }) : coins ? note('dx_coins', { v: P.fmtV(coins) + ' ' + coin }) : null, names1(w), t1(w));
      } else gone.push('oi');
      var f = w.filter(function (r) { return r.fr != null && r.h; }), f8 = C.weigh(f, function (r) { return C.per8(r.fr, r.h); });
      if (f8 != null) card('dx_fund', K.pct(f8, 4), K.say(el('i'), Math.abs(f8) < 0.0005 ? 'dx_fz' : f8 > 0 ? 'dx_fp' : 'dx_fn', { y: K.pct(f8 * 3 * 365, 1) }), names1(f), t1(f)); else gone.push('fund');
      var nx = R.filter(function (r) { return r.next > now && r.h > 1; })[0] || R.filter(function (r) { return r.next > now; })[0]; if (nx) { var nb = K.ltr(clock(nx.next - now), 'pm-xkb1'); nb.setAttribute('data-next', nx.next); card('dx_next', nb, note('dx_every', { h: nx.h || '—' }), [nx.n], null); }
      var b = R.filter(function (r) { return r.mark > 0 && r.index > 0; }); if (b.length) { var bs = C.weigh(b, function (r) { return (r.mark / r.index - 1) * 100; }); if (bs == null) bs = (b[0].mark / b[0].index - 1) * 100; card('dx_basis', K.pct(bs, 3), K.say(el('i'), 'dx_mark', { p: P.fmt(b[0].mark, P.prec(b[0].mark)) }), names1(b), t1(b)); }
      [['ls', 'dx_ls', ['binance', 'okx', 'bybit', 'gate']], ['top', 'dx_top', ['binance', 'gate']], ['tk', 'dx_tk', ['binance', 'okx', 'gate']]].forEach(function (q) {
        var x = last(q[0], q[2]); if (!x) { gone.push(q[0]); return; } var s = x.p[1] / (1 + x.p[1]); card(q[1], x.p[1].toFixed(2), note(q[0] === 'tk' ? 'dx_bs' : 'dx_lsn', { l: (s * 100).toFixed(1) + '%', s: (100 - s * 100).toFixed(1) + '%' }), [x.n], x.p[0], split(s));
      });
      var lq = [srv, hv('liq', 'okx'), hv('liq', 'gate')].filter(Boolean); if (lq.length) { var ll = 0, ls = 0; lq.forEach(function (x) { ll += x.l; ls += x.s; }); card('dx_liq', usd(ll + ls), note('dx_liqn', { l: usd(ll), s: usd(ls) }), lq.map(function (x) { return x.n; }), null, ll + ls > 0 ? split(ll / (ll + ls)) : null).title = T('dx_liqt'); } else gone.push('liq');
      exchanges(L, now); draw(now);
      /* what nobody gave, said once and with who publishes it, instead of boxes with a dash in them */
      miss.textContent = ''; if (!waiting && !hs.wait) { if (gone.length && ok.length) miss.textContent = T('dx_miss') + ' ' + gone.map(function (k) { return T('dx_m_' + k); }).join(' '); }
      else if (waiting || hs.wait) miss.textContent = T('dx_reading');
    }
    function exchanges(L, now) {
      var tb = el('table', 'pm-tbl'), hd = el('tr'), body = el('tbody'), th = el('thead'); ['dx_x', 'dx_oi', 'dx_c24', 'dx_own', 'dx_p8', 'dx_py', 'dx_nx', 'dx_mk', 'dx_ba'].forEach(function (k) { hd.appendChild(el('th', null, T(k))); }); th.appendChild(hd); tb.appendChild(th);
      L = L.slice().sort(function (a, b) { return (b.r ? 1 : 0) - (a.r ? 1 : 0) || ((b.r && b.r.usd) || 0) - ((a.r && a.r.usd) || 0); });
      var bad = 0, why1 = {}, n = 0; L.forEach(function (o) {
        if (!o.r || o.copy) { var y = o.st === 'wait' ? 'dx_asking' : 'dx_y_' + o.why; (why1[y] = why1[y] || []).push(o.x); if (o.st !== 'wait' && o.why !== 'none' && o.why !== 'other') bad++; }
        if (!o.r) return; n++;
        var tr = el('tr'), h = el('th'), dot = el('i', 'pm-dvd'), r = o.r, oh = hv('oi', o.x.id), ch = oh ? C.day([oh], now) : null; dot.style.background = o.x.c; h.appendChild(dot); h.appendChild(K.ltr(o.x.n)); tr.appendChild(h); if (o.copy) h.appendChild(K.say(el('small'), 'dx_copyT', { t: hm(r.at) }));
        /* a figure an exchange does not publish says so in small letters */
        function td(v, cls) { var c = el('td', 'pm-num' + (cls ? ' ' + cls : ''), v == null ? '' : v); c.dir = 'ltr'; if (v == null) { c.className = 'np'; c.dir = 'auto'; c.textContent = T(o.copy ? 'dx_npc' : 'dx_np'); } tr.appendChild(c); return c; }
        td(r.usd ? usd(r.usd) : null); if (!ch && hs.wait) td('…'); else td(ch ? K.pct(ch.pc, 1) : null); var ow = td(r.fr == null ? null : K.pct(r.fr * 100, 4)); if (r.fr != null && r.h && !r.cont) ow.appendChild(el('small', null, ' / ' + r.h + T('u_h'))); if (r.cont) ow.title = T('dx_cont');
        var p8 = C.per8(r.fr, r.h); td(p8 == null ? null : K.pct(p8, 4), p8 == null ? '' : p8 > 0 ? 'fa' : p8 < 0 ? 'fb' : ''); td(p8 == null ? null : K.pct(C.year(r.fr, r.h), 1)); var nx = td(r.next > now ? clock(r.next - now) : r.cont ? T('dx_contS') : null); if (r.next > now) nx.setAttribute('data-next', r.next); else if (r.cont) { nx.className = 'np'; nx.dir = 'auto'; nx.title = T('dx_cont'); }
        td(r.mark ? P.fmt(r.mark, P.prec(r.mark)) : null); td(r.mark && r.index ? K.pct((r.mark / r.index - 1) * 100, 3) : null); body.appendChild(tr);
      });
      var sl = (tab.querySelector('.pm-tw') || {}).scrollLeft || 0; tab.textContent = ''; if (n) { tb.appendChild(body); var tw = el('div', 'pm-tw'); tw.appendChild(tb); tab.appendChild(tw); tw.scrollLeft = sl; }
      /* the ones without figures, by name, those with the same reason together */
      var g = el('div', 'pm-dvg'); Object.keys(why1).forEach(function (y) { var q = el('p'); why1[y].forEach(function (x) { var c = el('span'), i = el('i', 'pm-dvd'); i.style.background = x.c; c.appendChild(i); c.appendChild(K.ltr(x.n)); q.appendChild(c); }); q.appendChild(el('small', null, T(y))); g.appendChild(q); });
      if (bad) g.appendChild(btn('pm-btn sm', T('xk_again'), function () { L.forEach(function (o) { if (!o.r || o.copy) { live[o.x.id] = { st: 'wait' }; ask(o.x); } }); soon(); })); if (g.firstChild) tab.appendChild(g);
    }

    /* ---- the charts: the same exchange has the same colour everywhere, and all of them follow one pointer */
    var CH = [['oi', null, 'line'], ['fund', 0, 'step'], ['ls', 1, 'line'], ['top', 1, 'line'], ['tk', 1, 'line'], ['liq', 0, 'bars']];
    function fmt(k) { return k === 'oi' ? function (v) { return pct ? K.pct(v, 1) : usd(v); } : k === 'fund' ? function (v) { return K.pct(v, 4); } : k === 'liq' ? function (v) { return usd(Math.abs(v)); } : function (v) { return v.toFixed(2); }; }
    function draw(now) {
      var R = RG[rg], t0 = now - R.s; grid.classList.toggle('old', !!hs.wait);
      CH.forEach(function (q) {
        var k = q[0], S = [], f; EX.forEach(function (x) { var a = hs[k] && k !== 'liq' ? hs[k][x.id] : null; if (a && a.length > 1) S.push({ id: x.id, n: x.n, c: x.c, k: q[2], pts: a }); });
        if (k !== 'liq' && k !== 'fund' && k !== 'top' && !hs[k].okx && hs.copy && hs.copy[k] && hs.copy[k].length > 1) S.push({ id: 'copy', n: T('dx_copy', { x: 'OKX' }), c: EX[2].c, k: 'line', dash: [5, 3], pts: hs.copy[k] });
        if (k === 'liq' && hs.liqL.length > 1) S = [{ id: 's', n: T('dx_ls1'), c: SCOL, k: 'bars', step: R.st, pts: hs.liqS }, { id: 'l', n: T('dx_ll1'), c: LCOL, k: 'bars', step: R.st, pts: hs.liqL.map(function (p) { return [p[0], -p[1]]; }) }];
        S.forEach(function (s) { var a = s.pts, i = 0; while (i < a.length - 1 && a[i + (s.k === 'step' ? 1 : 0)][0] < t0) i++; s.pts = a.slice(i).map(function (p) { return p[0] < t0 && s.k === 'step' ? [t0, p[1]] : p; }); if (k === 'oi' && pct && s.pts.length) { var b0 = s.pts[0][1]; s.pts = s.pts.map(function (p) { return [p[0], (p[1] / b0 - 1) * 100]; }); } if (s.k === 'line') s.gap = Math.max(R.st, 3600) * 1.6; });
        S = S.filter(function (s) { return s.pts.length > 1 && s.pts.some(function (p) { return p[1] !== 0; }); });
        if (!S.length) { if (charts[k] && !hs.wait) { charts[k].c.destroy(); charts[k].f.remove(); delete charts[k]; } return; }
        if (!charts[k]) {
          f = el('figure', 'pm-xdf'); var cap = el('figcaption'), tt = el('b', null, T('dx_c_' + k)); cap.appendChild(tt); if (k === 'oi') cap.appendChild(K.chips([['usd', '$'], ['pct', '%']], pct ? 'pct' : 'usd', function (v) { pct = v === 'pct'; charts.oi.c.o.base = pct ? 0 : null; draw(Date.now() / 1000); }, T('dx_unit'))); f.appendChild(cap);
          var after = null; for (var i = CH.indexOf(q) + 1; i < CH.length && !after; i++) if (charts[CH[i][0]]) after = charts[CH[i][0]].f; grid.insertBefore(f, after);
          charts[k] = { f: f, c: K.chart(f, { h: 150, group: group, base: q[1], axis: k === 'fund' ? 64 : 56, aria: T('dx_c_' + k), yfmt: function (v) { return fmt(k)(v); }, xfmt: function (t) { return K.stamp(t); }, ticks: K.timeTicks }) }; f.appendChild(el('p', 'pm-note', T('dx_e_' + k)));
        }
        charts[k].c.set(S, [t0, now]);
      });
    }

    start(); list().then(function () { if (!dead) pick.set(symOf(coin)); }, function () { });
    timers.push(setInterval(function () { [].forEach.call(box.querySelectorAll('[data-next]'), function (e) { e.textContent = clock(+e.getAttribute('data-next') - Date.now() / 1000); }); }, 1000));
    /* the present figures again; an exchange that did not answer only every two minutes, and not at all where it has no such contract */
    timers.push(setInterval(function () { if (dead || d.hidden) return; EX.forEach(function (x) { var l = live[x.id]; if (l.st === 'ok' ? !l.busy : l.st === 'bad' && l.why !== 'none' && Date.now() - l.at > 120000) ask(x); }); }, P.saver ? 60000 : 15000));
    timers.push(setInterval(function () { if (!dead && !d.hidden) { copies(); if (!hs.wait) history(true); } }, 300000));
  }
  P.xtools = P.xtools || {};
  P.xtools.deriv = dialog;
  P._deriv = { EX: EX, coinOf: coinOf };                                 /* for the tests */
})();
