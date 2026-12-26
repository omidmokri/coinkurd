/* entekhab.net/market — «اندیکاتورهای ما»: Coin_Kurd's private indicators on the chart.
   Their formulas never reach the browser. sig.entekhab.net publishes only what they produced on closed candles
   (lines, buy/sell/exit marks, drawn trend lines and candle colours), computed on Omid's own server; this file fetches
   that for the chart's market and timeframe and hands it to the chart as an ordinary indicator.
   The list of indicators is kept in localStorage so a chart saved with one of them opens with it straight away. */
(function () {
  'use strict';
  var P = window.PRO, I = P && P.ind; if (!I) return;
  /* Omid's own server runs every indicator on every market and timeframe and serves the results itself; until it answers,
     and for anything it has not made yet, sig.entekhab.net does as before */
  var API = 'https://sig.entekhab.net/v1/', SRV = 'https://77-216-236-152.sslip.io/v1/', IND = API, LS = 'ek_ours_list', TTL = 60e3, MAXN = 5000;
  var ORDER = I.ORDER_OURS = [], META = {}, SYMS = {}, DATA = {}, BUSY = {}, MISS = {}, MEMO = {};
  /* the timeframes these indicators are worked out and shown on (Omid, Dec 14): 1, 5 and 15 minutes, 1, 2 and 4 hours, day, week */
  var TF8 = ['1m', '5m', '15m', '1h', '2h', '4h', '1d', '1w'];
  var HEX = /^#[0-9a-f]{6}$/i, RID = /^[a-z0-9][a-z0-9-]{1,40}$/, RTF = /^\d{1,3}(?:m|h|d|w|M)$/, RKEY = /^[A-Za-z0-9_ -]{1,40}$/;
  var st = { list: 'wait', srv: 'wait' };   /* list: wait · ok · fail, what the dialog says while the list is away; srv: Omid's own server's list */
  /* the markets Omid's server can work out (the same rule as the server's own): any coin an exchange lists, Iran's market,
     forex. Since Dec 14 the server runs any of them the moment someone opens it, not only the ones on its list */
  var SYMOK = /^(?:[A-Z0-9]{1,12}(?:_[A-Z]{3}|_F1|_IRT|_PERP)?|IR_[A-Z0-9]{2,12}|FX_[A-Z]{6}|GM_[A-Z0-9]{2,16}|[A-Z0-9]{1,12}_BS)$/, NOTE = {};   /* GM_: the site's own index files; _BS: Bitstamp's USD markets; both run on his server too (Omid Dabbaghchi Mokri) */
  /* how often an open chart asks again: a 1-minute chart every 20 seconds, longer ones every minute */
  var TFU = { m: 60, h: 3600, d: 86400, w: 604800, M: 2592000 };
  function ttl(tf) { var m = /^(\d+)(m|h|d|w|M)$/.exec(tf || ''), sec = m ? +m[1] * TFU[m[2]] : 3600; return Math.max(15e3, Math.min(TTL, sec * 1000 / 3)); }
  function num(x) { return typeof x === 'number' && isFinite(x); }
  function isT(t) { return Number.isInteger(t) && t > 946684800 && t < 4102444800; }
  function pid(id) { return 'our_' + id.replace(/[^a-z0-9]/g, ''); }
  /* oscillators whose code draws on the price chart: every line they make is on an oscillator's own scale (RSI-like 0 to 100,
     scores around 0), never near the price, so they get their own pane and sit with the oscillators, as RSI does */
  var OSC = { 'kurdistan-roj-rsi': 1, 'kurdistani-buy-sell-strategy': 1, 'kurdistani-sentiment-technicals': 1 };
  /* indicators that run with one part turned off on the server (Omid, Dec 12: turn off the part that cannot run, keep the
     rest); the note is added to the indicator's description so nobody takes the missing part for a real reading */
  var PART = {
    'kurdistani-exclusive-jackpot': { fa: 'بخش خروجی ماینرهای بیت‌کوین خاموشه؛ این داده منبع رایگان نداره.', en: 'The bitcoin miner-outflow part is off: that data has no free source.' },
    'kurdistani-ai-enter': { fa: 'بخشی که جدول داخلیش روی سرور خالی می‌مونه خاموشه؛ بقیه کامل کار می‌کنه.', en: 'The part whose internal table stays empty on the server is off; the rest runs in full.' },
    'kurdistani-all-in-one': { fa: 'ATR از تابع داخلی خود پاین گرفته میشه، نه از کتابخونهٔ Trendoscope.', en: 'ATR comes from Pine\'s built-in function, not from the Trendoscope library.' }
  };
  /* parts he keeps hidden on TradingView start hidden here too (pine.js, hid): the Mokri strategy writes its own entry, exit and
     step labels, so the tester's order marks on top of them only cover the candles; the Style tab shows them
     (Omid Dabbaghchi Mokri) */
  var HIDE0 = { 'kurdistani-mokri-strategy': { tr: 1 } };
  /* the soft glow along the price and the finer trend lines he asked for (pine.js, halo and line) (Omid Dabbaghchi Mokri) */
  var HALO = { 'kurdistani-mokri-strategy': 1 };
  /* an indicator that is offered on some timeframes only (owner 2026-12-24: this strategy on 15 minutes, 1 hour, 4 hours and the
     day), and one that waits for its check against TradingView: it is not in the list until then, except in a browser with
     ek_ours_check set (Omid Dabbaghchi Mokri) */
  var TFO = { 'kurdistani-mokri-strategy': ['15m', '1h', '2h', '4h', '1d'] }, HOLD = {}, CHECK = false;
  try { CHECK = localStorage.getItem('ek_ours_check') === '1'; } catch (e) {}
  /* checked against TradingView on BTCUSDT on 2026-12-24, trade by trade and with every line, box and label: 15 minutes (36 trades),
     1 hour (193), 4 hours (551) and the day (106) are the same, so all four are open to everyone (Omid Dabbaghchi Mokri) */
  /* his indicators carry English names; people also look for them in Persian and Kurdish letters, so the search knows those
     spellings too. The name shown stays as it is (Omid Dabbaghchi Mokri) */
  var FA = { kurdistani: ['کردستانی', 'کوردستانی'], kurdistan: ['کردستان', 'کوردستان'], mokri: ['مکری'], strategy: ['استراتژی', 'ستراتیژی'], roj: ['روژ', 'رژ', 'ڕۆژ'], eagle: ['ایگل', 'عقاب'], omid: ['امید', 'ئومێد'], helper: ['هلپر'], rsi: ['آر اس آی'], pro: ['پرو'], d: ['دی'], volume: ['ولوم', 'حجم'], trend: ['ترند', 'روند'], line: ['لاین', 'خط'], signal: ['سیگنال'], bitcoin: ['بیت کوین'], scalp: ['اسکالپ'], jackpot: ['جکپات'], galaxy: ['گلکسی'], fibo: ['فیبو'], v1: ['۱'], v2: ['۲', '2'] };
  function aka(en) {
    var w = String(en).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean), o = [], n;
    if (!w.some(function (x) { return FA[x]; })) return undefined;
    for (n = 0; n < 3; n++) { var t = w.map(function (x) { return FA[x] ? FA[x][Math.min(n, FA[x].length - 1)] : x; }).join(' '); if (o.indexOf(t) < 0) o.push(t); }
    return o;
  }
  function hide(o, k, v) { Object.defineProperty(o, k, { value: v, enumerable: false }); }   /* kept out of CSV export and loops over plots */

  function reg(L) {
    if (!L || !Array.isArray(L.list)) return false;
    var S = P.STR || {}, syms = {}, order = [];
    (Array.isArray(L.symbols) ? L.symbols : []).forEach(function (s) { if (typeof s === 'string' && s.length < 24) syms[s] = 1; });
    L.list.slice(0, 200).forEach(function (x) {
      if (!x || !RID.test(x.id || '') || !x.name || !x.style || !x.style.lines || typeof x.style.lines !== 'object' || !Array.isArray(x.tfs)) return;
      var id = pid(x.id), sl = x.style.lines, keys = Object.keys(sl).filter(function (k) { return RKEY.test(k); }).slice(0, 16), tfs = TF8.filter(function (t) { return x.tfs.indexOf(t) >= 0 && (!TFO[x.id] || TFO[x.id].indexOf(t) >= 0); });
      if (HOLD[x.id] && !CHECK) return;
      if (!tfs.length || order.indexOf(id) >= 0) return;
      var en = String(x.name.en || x.id).slice(0, 60), fa = String(x.name.fa || en).slice(0, 60);
      META[id] = { id: x.id, tfs: tfs };
      I.DEF[id] = {
        pane: x.style.pane === 'own' || OSC[x.id] ? true : undefined, osc: OSC[x.id] ? 1 : undefined, aka: aka(en), dr0: HIDE0[x.id], halo: HALO[x.id], p: {}, ours: 1, segs: 1, barcol: x.style.bars === true ? 1 : undefined,
        plots: (keys.length ? keys : ['_']).map(function (k) { var l = sl[k] || {}; return [k, 'line', HEX.test(l.color || '') ? l.color : '#94a3b8', Math.min(4, Math.max(1, (l.width | 0) || 1.5))]; }),
        shapes: [{ key: '_b', below: true, color: '#34d399', text: 'Buy' }, { key: '_s', below: false, color: '#ff5a4d', text: 'Sell' }, { key: '_x', below: false, color: '#f4b400', text: 'Exit' }]
      };
      I.USER[id] = function (bars) { return values(id, bars); };
      Object.keys(S).forEach(function (l) {
        if (!S[l]) return;
        if (l === 'en' || l === 'fa' || S[l]['in_' + id] != null) S[l]['in_' + id] = l === 'fa' ? fa : en;
        if (S[l].oursDesc) S[l]['ind_' + id] = String(S[l].oursDesc).replace('{tfs}', tfs.join(' · ')) + (PART[x.id] ? ' ⚠ ' + (l === 'fa' ? PART[x.id].fa : PART[x.id].en) : '');
      });
      order.push(id);
    });
    if (!order.length) return false;
    SYMS = syms; ORDER.length = 0; Array.prototype.push.apply(ORDER, order); st.list = 'ok';
    return true;
  }
  /* a futures market whose coin the server already runs (BTC_PERP, a quarterly) reads its coin's spot results: same candle times,
     prices a hair apart. Since Dec 14 the server runs a perpetual of its own (gold XAU_PERP, silver, oil, shares): those keep their name */
  function src(s) { if (SYMS[s] === 1) return s; var m = /^([A-Z0-9]{1,12})_(PERP|F1)$/.exec(s || ''); if (!m) return s; if (SYMS[m[1]] === 1) return m[1]; return IND === SRV && m[2] === 'F1' ? m[1] : s; }
  function avail(id, s, tf) { var m = META[id]; return !!m && m.tfs.indexOf(tf) >= 0 && (SYMS[src(s)] === 1 || (IND === SRV && SYMOK.test(src(s)))); }

  /* only what the chart needs, every number and colour checked again here */
  function clean(j) {
    if (!j || typeof j !== 'object') return null;
    var o = { ran: isT(j.ran) ? j.ran : 0, asOf: isT(j.asOf) ? j.asOf : 0, lines: {}, sig: [], segs: [], bars: [] };
    Object.keys(j.lines || {}).forEach(function (k) {
      if (!RKEY.test(k) || !Array.isArray(j.lines[k])) return;
      o.lines[k] = j.lines[k].slice(-MAXN).filter(function (q) { return Array.isArray(q) && isT(q[0]) && num(q[1]); });
    });
    (Array.isArray(j.signals) ? j.signals : []).slice(-500).forEach(function (q) {
      if (q && isT(q.t) && (q.side === 'buy' || q.side === 'sell' || q.side === 'exit')) o.sig.push({ t: q.t, side: q.side });
    });
    function pt(a) { return Array.isArray(a) && isT(a[0]) && num(a[1]); }
    (Array.isArray(j.segs) ? j.segs : []).slice(-60).forEach(function (g) {
      if (g && pt(g.a) && pt(g.b)) o.segs.push({ a: [g.a[0], g.a[1]], b: [g.b[0], g.b[1]], c: HEX.test(g.c || '') ? g.c : '#94a3b8', w: Math.min(4, Math.max(1, g.w | 0 || 1)), x: g.x === 'r' || g.x === 'l' || g.x === 'b' ? g.x : 'n' });
    });
    (Array.isArray(j.bars) ? j.bars : []).slice(-MAXN).forEach(function (q) { if (Array.isArray(q) && isT(q[0]) && HEX.test(q[1] || '')) o.bars.push([q[0], q[1]]); });
    return o;
  }
  /* «nothing here yet», said once per indicator, market and timeframe; indicators that miss together share one message */
  var MQ = {}, MT = 0;
  function miss(id, s, tf, k) {
    if (MISS[k]) return; MISS[k] = 1;
    var q = s + '|' + tf; (MQ[q] = MQ[q] || []).push([id, META[id].tfs.join(' · ')]);
    if (!MT) MT = setTimeout(function () { var m = MQ; MQ = {}; MT = 0; Object.keys(m).forEach(function (q) { var a = q.split('|'); if (I.OURS_MISS) I.OURS_MISS(a[0], a[1], m[q]); }); }, 150);
  }
  /* from Omid's server first; what it has not made yet, from sig.entekhab.net, asked by this browser itself */
  function getInd(path, ms) {
    /* a strategy worked out on TradingView's long history has its one right answer on the server: never the short one */
    var a = IND, only = TFO[(/^(?:ind|scene)\/([a-z0-9-]+)/.exec(path) || [])[1]]; if (only) a = SRV;
    return P.getJSON(a + path, ms).then(null, function (e) { if (a !== SRV || only) throw e; return P.getJSON(API + path, ms); });
  }
  function fetchOne(id, s, tf, k) {
    if (BUSY[k]) return; BUSY[k] = 1;
    var old = DATA[k];
    getInd('ind/' + META[id].id + '?s=' + encodeURIComponent(src(s)) + '&tf=' + encodeURIComponent(tf), 12000).then(function (j) {
      var d = late(s, j && j.asOf) ? null : clean(j); DATA[k] = { at: Date.now(), d: d };
      if (!old || !old.d || !d || old.d.ran !== d.ran || old.d.asOf !== d.asOf) { delete MEMO[k]; if (P.redrawInds) P.redrawInds(); }
    }, function (e) {
      DATA[k] = { at: Date.now(), d: old && old.d || null };                         /* no new request for a minute, whatever went wrong */
      /* Omid's server starts a market it has not made yet as soon as it is asked: «not ready» only if it is still missing after 8 minutes */
      if (e && e.status === 404 && !(old && old.d)) { var t0 = NOTE[k] || (NOTE[k] = Date.now()); if (IND !== SRV || Date.now() - t0 > 8 * 60e3) miss(id, s, tf, k); }
    }).then(function () { delete BUSY[k]; });
  }

  /* a gold or silver fund with few days at the source, or whose real prices end: said once, so an empty picture is not taken
     for a fault (Omid Dabbaghchi Mokri, 2026-12-25) */
  var FN = {};
  function fundNote(s, bars) {
    if (FN[s] || !/^IR_[GS]F/.test(s) || !I.OURS_NOTE || !I.cur || I.cur.cfg.tf !== '1d' || bars.length < 20) return;
    var t = bars[bars.length - 1].t, d = '\u2066' + new Date(t * 1000).toISOString().slice(0, 10) + '\u2069'; FN[s] = 1;
    if (Date.now() / 1000 - t > 20 * 86400) I.OURS_NOTE('fundEnd', s, d); else if (bars.length < 300) I.OURS_NOTE('fundShort', s, bars.length);
  }
  /* the published points, put on the chart's own candles by time */
  function values(id, bars) {
    var c = I.cur, n = bars.length, out = {}; if (!c || !c.cfg || !n || !META[id]) return out;
    var s = c.cfg.sym, tf = c.cfg.tf, k = id + '|' + s + '|' + tf;
    if (!avail(id, s, tf)) { if (st.list === 'ok' && !(st.srv === 'wait' && SYMOK.test(src(s)))) miss(id, s, tf, k); return out; }
    fundNote(s, bars);
    var rec = DATA[k]; if (!rec || Date.now() - rec.at > (rec.d ? ttl(tf) : 15e3)) fetchOne(id, s, tf, k);
    var d = rec && rec.d; if (!d) return out;
    var sig = n + ':' + bars[0].t + ':' + bars[n - 1].t + ':' + d.ran + ':' + d.asOf, m = MEMO[k];
    if (m && m.sig === sig) return m.out;
    var idx = {}, last = bars[n - 1].t, i;
    for (i = 0; i < n; i++) idx[bars[i].t] = i;
    function at(t) {                                                   /* the candle that holds time t, -1 if none */
      if (idx[t] != null) return idx[t]; if (t < bars[0].t || t > last) return -1;
      var lo = 0, hi = n - 1; while (lo < hi) { var mm = (lo + hi + 1) >> 1; if (bars[mm].t <= t) lo = mm; else hi = mm - 1; } return lo;
    }
    I.DEF[id].plots.forEach(function (pl) {
      var a = new Array(n).fill(NaN); (d.lines[pl[0]] || []).forEach(function (q) { var j = idx[q[0]]; if (j != null) a[j] = q[1]; }); out[pl[0]] = a;
    });
    out._b = new Array(n).fill(0); out._s = new Array(n).fill(0); out._x = new Array(n).fill(0);
    d.sig.forEach(function (q) { var j = at(q.t); if (j >= 0) out[q.side === 'buy' ? '_b' : q.side === 'sell' ? '_s' : '_x'][j] = 1; });
    if (I.DEF[id].barcol && d.bars.length) { var bc = new Array(n).fill(null); d.bars.forEach(function (q) { var j = idx[q[0]]; if (j != null) bc[j] = q[1]; }); hide(out, '_bc', bc); }
    hide(out, '_segs', d.segs.filter(function (g) { return g.a[0] <= last && g.b[0] <= last + 1; }));
    MEMO[k] = { sig: sig, out: out };
    return out;
  }

  /* the list: the copy from the last visit first, then a fresh one */
  try { var c0 = JSON.parse(localStorage.getItem(LS) || 'null'); if (c0) reg(c0); } catch (e) { }
  function load() {
    st.list = ORDER.length ? 'ok' : 'wait';
    if (!P.getJSON) { st.list = ORDER.length ? 'ok' : 'fail'; return; }
    P.getJSON(API + 'list', 12000).then(function (L) {
      if (IND === SRV) return;                                         /* the server's fuller list came first */
      var before = JSON.stringify(ORDER) + JSON.stringify(ORDER.map(function (id) { return I.DEF[id].plots; }));
      if (!reg(L)) throw 0;
      try { localStorage.setItem(LS, JSON.stringify(L)); } catch (e) { }
      if (before !== JSON.stringify(ORDER) + JSON.stringify(ORDER.map(function (id) { return I.DEF[id].plots; })) && P.redrawInds) P.redrawInds(true);
    }).catch(function () { if (!ORDER.length) st.list = 'fail'; });
    P.getJSON(SRV + 'list', 15000).then(function (L) {
      if (!L || !L.server || !reg(L)) { st.srv = 'fail'; return; }
      IND = SRV; MISS = {}; st.srv = 'ok';
      try { localStorage.setItem(LS, JSON.stringify(L)); } catch (e) { }
      st.list = 'ok'; if (P.redrawInds) P.redrawInds(true);
    }, function () { st.srv = 'fail'; });
  }
  /* the full picture (pine.js draws it as TradingView does): everything the script's code drew on Omid's server, with
     its own Inputs. With the script's own settings it is read as stored; with a visitor's own values the server runs the
     script once more and keeps the answer an hour. Nothing here is code, only what the code drew. */
  var SC = {}, SCT = 60e3;
  /* Lotus Parsian's real prices end on 2026-11-14; a result that goes on after it was worked out on the other number tgju
     shows since then (ten times higher), so it is not drawn. The server makes it anew (Omid Dabbaghchi Mokri, 2026-12-25) */
  var ENDS = { IR_GFLOTUSS: 1794700800 };
  function late(s, t) { return !!ENDS[s] && t > ENDS[s]; }
  function okScene(sc) { return sc && sc.v === 3 && Array.isArray(sc.x) && sc.x.length >= 2 && Array.isArray(sc.p) && sc.d && typeof sc.d === 'object'; }
  function ovKey(ov) { if (!ov || typeof ov !== 'object') return ''; var k = Object.keys(ov).filter(function (q) { return /^in_\d{1,3}$/.test(q); }).sort(); return k.length ? JSON.stringify(k.map(function (q) { return [q, ov[q]]; })) : ''; }
  /* A number format of two parts («+0.0;-0.0») takes one part by the number's sign on TradingView; the server wrote the first
     part and left the second in the text: «+0.3;-0.0%» is +0.3%, «-+2.6;-0.0%» is -2.6% (Omid Dabbaghchi Mokri, 2026-12-24) */
  var TWO = /([-\u2212]?)(\+?)(\d[\d,]*(?:\.\d+)?);[-\u2212][#,]*0(?:\.[0#]+)?/g;
  function twoPart(sc) {
    function fix(o) { if (o && typeof o.tx === 'string' && o.tx.indexOf(';') > 0) o.tx = o.tx.replace(TWO, function (a, neg, plus, n) { return (neg ? '-' : plus) + n; }); }
    (sc.L || []).forEach(fix); (sc.B || []).forEach(fix); (sc.T || []).forEach(function (t) { (t && t.cells || []).forEach(fix); });
  }
  function sceneSet(k, r) {
    if (r.sc) try { twoPart(r.sc); } catch (e) { }
    var old = SC[k]; if (r.st === 'none') r.since = old && old.since || Date.now(); SC[k] = r;
    if (r.st === 'none') again(k); else if (r.st === 'ok') { var d = DATA[k.slice(0, k.lastIndexOf('|'))]; if (d && !d.d) d.at = 0; }   /* the picture is here: its values are read at once too */
    if (!old || old.st !== r.st || (old.sc && r.sc && old.sc.a !== r.sc.a) || !!old.sc !== !!r.sc) { if (P.redrawInds) P.redrawInds(true); }
  }
  /* A market the server is making right now is asked again every 3 seconds (every 8 after the first half minute), from the
     server alone, so the picture shows as soon as it is ready. It waited up to 15 seconds more for the next look, and on a
     quiet market (a fund, forex at night) for the next price. Omid Dabbaghchi Mokri, 2026-12-24 */
  var AGAIN = {};
  function again(k) {
    var r = SC[k], a = k.split('|'); if (AGAIN[k] || !r || r.st !== 'none' || a[3] || IND !== SRV || !META[a[0]]) return;
    var age = Date.now() - (r.since || Date.now()); if (age > 8 * 60e3) return;
    AGAIN[k] = setTimeout(function () {
      delete AGAIN[k]; if (SC[k] !== r) return;
      var shown = false; try { shown = P.app.cells().some(function (c) { return c.cfg.sym === a[1] && c.cfg.tf === a[2] && c.cfg.inds.some(function (x) { return x.id === a[0] && !x.off; }); }); } catch (e) { shown = true; }
      if (!shown) { r.at = 0; return; }                               /* another market is open now: asked when it is shown again */
      if (document.hidden) return again(k);
      P.getJSON(SRV + 'scene/' + META[a[0]].id + '?s=' + encodeURIComponent(src(a[1])) + '&tf=' + encodeURIComponent(a[2]), 20000).then(function (sc) {
        if (SC[k] === r) sceneSet(k, okScene(sc) && !late(a[1], sc.a) ? { at: Date.now(), st: 'ok', sc: sc } : { at: Date.now(), st: 'none' });
      }, function () { if (SC[k] === r) { r.at = Date.now(); again(k); } });
    }, age < 30e3 ? 3000 : 8000);
  }
  function sceneFetch(id, s, tf, ov, k) {
    var m = META[id], q = '?s=' + encodeURIComponent(src(s)) + '&tf=' + encodeURIComponent(tf), r0 = SC[k];
    SC[k] = { at: Date.now(), st: r0 && r0.sc ? r0.st : r0 && r0.st === 'none' ? 'none' : 'wait', sc: r0 && r0.sc, busy: 1, since: r0 && r0.since };
    if (!ov) {
      getInd('scene/' + m.id + q, 20000).then(function (sc) {
        sceneSet(k, okScene(sc) && !late(s, sc.a) ? { at: Date.now(), st: 'ok', sc: sc } : { at: Date.now(), st: 'none' });
      }, function (e) { sceneSet(k, r0 && r0.sc ? { at: Date.now(), st: 'ok', sc: r0.sc } : { at: Date.now(), st: e && e.status === 404 || e && e.status === 400 ? 'none' : 'err' }); });
      return;
    }
    var body = JSON.stringify({ id: m.id, s: src(s), tf: tf, ov: ov });
    fetch(API + 'run', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: body }).then(function (r) { return r.json().then(function (j) { j._st = r.status; return j; }); }).then(function (j) {
      if (j && j.same) return sceneSet(k, { at: Date.now(), st: 'same' });
      if (!j || !/^[0-9a-f]{24}$/.test(j.j || '')) throw j || {};
      var tries = 0;
      (function poll() {
        P.getJSON(API + 'job/' + j.j, 25000).then(function (a) {
          if (okScene(a)) return sceneSet(k, { at: Date.now(), st: 'ok', sc: a });
          if (a && a.wait && ++tries < 12) return poll();
          sceneSet(k, { at: Date.now(), st: 'err', why: a && a.error || 'slow' });
        }, function () { if (++tries < 4) setTimeout(poll, 3000); else sceneSet(k, { at: Date.now(), st: 'err', why: 'net' }); });
      })();
    }).catch(function (e) { sceneSet(k, { at: Date.now(), st: 'err', why: e && e.error || 'net' }); });
  }
  /* { st: 'ok', sc } · 'wait' · 'none' (no picture for this market yet: the old lines are drawn) · 'err' · 'same' */
  /* the language of the Mokri strategy (mokri.js): the server's picture is one, its words are said in the visitor's choice
     here, so changing the language asks nothing of the server (Omid Dabbaghchi Mokri) */
  function sceneOf(id, s, tf, ov) {
    var M = P.Mokri; if (!M || id !== M.pid) return scene0(id, s, tf, ov);
    var r = scene0(id, s, tf, M.rest(ov)), v = r && r.sc ? M.view(r.sc, ov) : null;
    if (!v || v === r.sc) return r; var o = {}, k; for (k in r) o[k] = r[k]; o.sc = v; return o;
  }
  function scene0(id, s, tf, ov) {
    if (!META[id]) return { st: 'none' };
    if (!avail(id, s, tf)) return st.srv === 'wait' && SYMOK.test(src(s)) && META[id].tfs.indexOf(tf) >= 0 ? { st: 'wait' } : { st: 'none' };
    /* the run with other settings reads a short history, so its trades would not be TradingView's: said plainly, not drawn */
    if (TFO[META[id].id] && ovKey(ov)) return { st: 'own' };
    var ok = ovKey(ov), k = id + '|' + s + '|' + tf + '|' + ok, r = SC[k];
    if (!r || (!r.busy && Date.now() - r.at > (r.st === 'err' ? 60e3 : ok ? 36e5 : r.st === 'none' ? 15e3 : Math.min(SCT, ttl(tf))))) sceneFetch(id, s, tf, ok ? ov : null, k);
    r = SC[k];
    if (ok && r.st === 'same') return scene0(id, s, tf, null);
    /* Omid's server runs a market and timeframe as soon as someone opens it: say so for the first minutes */
    if (r.st === 'none' && IND === SRV && Date.now() - (r.since || 0) < 8 * 60e3) return { st: 'calc', at: r.at };
    return r;
  }
  /* each indicator's own short description, the one its public page on /indicators/ already shows (never anything of its code) */
  var ALIAS = { 'kurdistani-mokri': 'kurdistan-omid-d-mokri', 'kurdistani-quantum-market-dynami': 'kurdistani-qmde', 'kurdistani-crypto-institutional-': 'kurdistani-ciya', 'kurdistani-bitcoin-power-law': 'kurdistani-power-law', 'kurdistani-bitcoin-spiral-histor': 'kurdistani-bitcoin-spiral', 'kurdistani-on-chain-composite-in': 'kurdistani-onchain-composite-indicator' }, PUB = null;
  function pubDesc() {
    if (!PUB) return; var S = P.STR || {};
    ORDER.forEach(function (id) {
      var m = META[id], t = m && (PUB[ALIAS[m.id] || m.id]); if (!t) return;
      Object.keys(S).forEach(function (l) {
        var q = t[l] || t[l === 'krd' || l === 'kmr' ? 'ckb' : 'en'] || t.en; if (!S[l] || !q || !q.sum) return;
        S[l]['ind_' + id] = 'Coin_Kurd · ' + String(q.sum).slice(0, 400) + (PART[m.id] ? ' ⚠ ' + (l === 'fa' ? PART[m.id].fa : PART[m.id].en) : '');
      });
    });
  }
  if (P.getJSON) P.getJSON('/data/indicators.json', 15000).then(function (j) {
    var o = {}; (j && Array.isArray(j.items) ? j.items : []).forEach(function (x) { if (x && RID.test(x.id || '') && x.t && typeof x.t === 'object') o[x.id] = x.t; });
    PUB = o; pubDesc();
  }, function () { });
  var reg0 = reg; reg = function (L) { var r = reg0(L); if (r) pubDesc(); return r; };
  I.OURS = { state: function () { return st.list; }, avail: avail, spot: function (s) { return src(s) !== s ? src(s) : ''; }, reload: function () { if (st.list === 'fail') load(); }, sceneOf: sceneOf };
  load();
})();
