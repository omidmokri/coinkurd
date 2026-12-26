/* Author: Omid Dabbaghchi Mokri. entekhab.net/market — alerts: the engine that checks them, the dialog that makes and edits
   them, the side panel (list and log) and the lines on the chart that can be dragged.

   This file is the engine and is loaded with the page. The dialog, the panel and the dragging (alertui.js) are asked for only when
   one of them is needed: P._al is what the two share.

   How it checks
     · price, drawing and channel alerts: on every live price of the symbol (P.tickers; a chart feed for a ratio, which has no ticker)
     · indicator, «once per bar close», smart and strategy alerts: when a candle closes, on closed candles only; an indicator alert
       with another trigger is also read on the open candle, as on TradingView (a.rt)
     · whatever the live price could not show (a hidden tab, whose socket data.js closes after a minute; a source that is asked every
       ten seconds; a laptop that slept) is read afterwards from one-minute candles, so a short spike is not lost
     · one tab does the work: the /market/ tab seen last holds the lock «ek-alerts». The others keep up and stay silent
     · a crossing that happened while no page was open is written in the log, marked as such; it does not ring

   Saved: ek_pro_alerts (the alerts), ek_pro_alert_log (what fired), ek_pro_alseen_cache (when an alert was last looked at; this
   computer only). Fields other pages and the push server read as well (assets/alert-watch.js): id sym k c v mode on at msg px base btf
   tf ind exp last n bar snd from. New kinds (range, move, our) are not known there and are simply left out by them. */
(function () {
  'use strict';
  var P = window.PRO, A = P && P.app; if (!A) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$, ic = A.ic, S = P.store, d = document;
  var KA = 'ek_pro_alerts', KL = 'ek_pro_alert_log', KS = 'ek_pro_alseen_cache', BOT = 'Kurd_kurdistan_bot', MAXLOG = 200;

  /* ================================================================ numbers */
  /* a number as people type it: Persian or Arabic digits, 1,234.5 · ۱٬۲۳۴٫۵ · 1/5 (a Persian decimal); NaN when it is not one */
  function numIn(s) {
    s = String(s == null ? '' : s).replace(/[\u06F0-\u06F9]/g, function (c) { return c.charCodeAt(0) - 0x6F0; }).replace(/[\u0660-\u0669]/g, function (c) { return c.charCodeAt(0) - 0x660; })
      .replace(/[\s\u00a0\u202f_'\u066C\u200b-\u200f\u2066-\u2069]/g, '').replace(/\u060C/g, ',').replace(/[\u066B\/]/g, '.').replace(/[\u2212\u2013]/g, '-');
    if (/^-?\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) s = s.replace(/,/g, ''); else if (/^-?\d*,\d*$/.test(s)) s = s.replace(',', '.'); else s = s.replace(/,/g, '');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? +s : NaN;
  }
  P.numIn = numIn;
  /* a plain decimal with up to 10 significant digits (never "6e-7"): the bot reads it back exactly */
  function plainNum(v) {
    v = +v; if (!(v > 1e-15) || v >= 1e12) return '';
    var s = v.toFixed(Math.max(0, Math.min(18, 9 - Math.floor(Math.log10(v)))));
    return s.indexOf('.') < 0 ? s : s.replace(/0+$/, '').replace(/\.$/, '');
  }
  P._plainNum = plainNum;
  function dec(v) { return !isFinite(v) ? '' : v === 0 ? '0' : v < 0 ? '-' + plainNum(-v) : plainNum(v); }
  function prec(sym, v) { var p = P.precFor ? P.precFor(sym, v) : P.prec(v); return p == null ? P.prec(v) : p; }
  function fmtP(s, v) { return P.fmt(v, prec(s, v)); }
  /* a price as it goes into the box: the market's own number of decimals, no commas */
  function boxP(sym, v) { if (typeof v !== 'number' || !isFinite(v)) return ''; var s = v.toFixed(Math.min(18, prec(sym, v))); return dec(+s || v); }
  function lri(s) { return '\u2066' + s + '\u2069'; }           /* a number or a Latin name keeps its own order inside a right-to-left line */
  function fsi(s) { return '\u2068' + s + '\u2069'; }
  function span(a, b) { return lri(a + '\u00a0\u2060–\u2060\u00a0' + b); }          /* low – high, always in that order and on one line */
  function px(sym, v) { return lri(fmtP(sym, v)); }
  function name(sym) { return fsi(P.pair(sym)); }
  function kind(sym) { var I = P.inst(sym); return I ? I.kind : ''; }
  function minSec(sym) { var I = P.inst(sym); return I && I.minSec || 1; }

  /* ================================================================ the saved list and log */
  var KOK = { price: 1, ind: 1, draw: 1, multi: 1, range: 1, move: 1, our: 1 };
  function valid(a) { return !!(a && typeof a === 'object' && typeof a.id === 'string' && A.SYM_RE.test(a.sym) && KOK[a.k] && (a.k !== 'multi' || (typeof a.expr === 'string' && a.expr.length <= 600)) && ((a.k !== 'ind' && a.k !== 'our') || (a.ind && typeof a.ind === 'object'))); }
  function read(k) { var v = S.get(k, null); return Array.isArray(v) ? v : null; }
  var AL = (read(KA) || []).filter(valid), LOG = read(KL) || [], RT = {}, UNSAVED = false;
  function byId(id) { for (var i = 0; i < AL.length; i++) if (AL[i].id === id) return AL[i]; return null; }
  /* take another tab's copy; an alert both know stays the same object, since dialogs and rows hold on to it */
  function adopt(L) {
    var was = {}; AL.forEach(function (a) { was[a.id] = a; });
    AL = L.filter(valid).map(function (z) {
      var a = was[z.id]; if (!a) return z;
      Object.keys(a).forEach(function (k) { if (!(k in z)) delete a[k]; }); Object.assign(a, z); return a;
    });
  }
  /* before a change: what the other tabs wrote a moment ago is read first, so nobody's change is undone */
  function fresh() { if (UNSAVED) return; var L = read(KA), G = read(KL); if (L) adopt(L); if (G) LOG = G; }
  function save() {
    var ok1 = S.set(KA, AL), ok2 = S.set(KL, LOG.slice(0, MAXLOG)); UNSAVED = !(ok1 && ok2);
    LOG = LOG.slice(0, MAXLOG); paintViews(); if (window.ekAlerts) ekAlerts.sync();
  }
  function redraw() { A.cells().forEach(function (c) { if (c.ovl) c.ovl.update(); }); }
  function after() { syncSubs(); redraw(); }
  function addLog(x) { fresh(); LOG.unshift(x); save(); }
  P.alertLogAdd = addLog;
  P.logos(); P.logosFresh.then(function () {           /* never a coin without its logo: alerts follow the logo index, by the coin of the symbol (BTC_IRT → BTC) */
    var n = AL.length; AL = AL.filter(function (a) { return P.hasLogo ? P.hasLogo(a.sym) : true; }); if (AL.length !== n) { save(); after(); }
  });

  /* ================================================================ conditions */
  var PCT = { pup: 1, pdn: 1, pmv: 1 };                 /* moves of n% from the price when the alert was set */
  var STATE = { gt: 1, lt: 1, ins: 1, outs: 1 };        /* true for as long as it holds; the others are an event */
  var MODES = ['once', 'bar', 'close', 'every'], MODE_T = { once: 'once', bar: 'onceBar', close: 'onceClose', every: 'every' };
  function ticking(a) { return (a.k === 'price' || a.k === 'draw' || a.k === 'range') && a.mode !== 'close'; }
  function targets(a) {
    var b = a.base; if (!PCT[a.c]) return [a.v]; if (!(b > 0)) return [];
    return a.c === 'pup' ? [b * (1 + a.v / 100)] : a.c === 'pdn' ? [b * (1 - a.v / 100)] : [b * (1 + a.v / 100), b * (1 - a.v / 100)];
  }
  function barTF(a) { var tf = a.btf || a.tf || '1h', t = P.parseTF(tf); if (!t || t.tick) return '1h'; return t.sec >= 60 ? tf : '1m'; }
  function secOf(tf) { var t = P.parseTF(tf); return t ? t.sec : 3600; }

  /* ---- alerts on drawn lines: the line's price where it is now (a sloped line moves; a channel has two sides) */
  var LINES = { hline: 1, hray: 1, trend: 1, ray: 1, ext: 1, channel: 1 };
  function drawingOf(a) { var L = A.DRAW()[a.sym] || []; for (var i = 0; i < L.length; i++) if (L[i].id === a.did) return L[i]; return null; }
  /* a market that closes (forex, Iran) has holes in time, and the chart draws a slope across candles, not across hours:
     there the line is read on the candles of the chart. A round-the-clock market needs no candles for it */
  function gaps(sym) {
    if (/^(usdt|xq|perp|irt|fiat|fut|bs|)$/.test(kind(sym)) || !P.t2l) return null;
    var c = A.cells().filter(function (z) { return z.cfg.sym === sym && !z.replay && z.bars && z.bars.length > 2; })[0]; if (c) return { b: c.bars, s: c.tfSec() };
    for (var k in SUBS) if (k.indexOf(sym + '|') === 0 && SUBS[k].F && SUBS[k].F.bars.length > 2) return { b: SUBS[k].F.bars, s: SUBS[k].sec };
    return null;
  }
  function lineAt(q, t, lg, B) {
    var a = q.pts[0], b = q.pts[1], s = q.s || {}; if (!a) return null;
    if (q.k === 'hline') return a.p;
    if (q.k === 'hray') return t >= a.t ? a.p : null;
    if (!b || a.t === b.t) return null;
    if (q.k === 'trend' || q.k === 'channel') { var fw = b.t > a.t, lo = Math.min(a.t, b.t), hi = Math.max(a.t, b.t); if ((t < lo && !(fw ? s.l : s.r)) || (t > hi && !(fw ? s.r : s.l))) return null; }
    if (q.k === 'ray' && (b.t > a.t ? t < a.t : t > a.t)) return null;
    var X = function (z) { return B ? P.t2l(B.b, z, B.s) : z; }, f = (X(t) - X(a.t)) / (X(b.t) - X(a.t)); if (!isFinite(f)) return null;
    return lg && a.p > 0 && b.p > 0 ? a.p * Math.pow(b.p / a.p, f) : a.p + (b.p - a.p) * f;
  }
  function isLog(sym) { return A.cells().some(function (c) { return c.cfg.sym === sym && c.cfg.scale && c.cfg.scale.mode === 1; }); }
  function levelsAt(a, t) {
    var q = drawingOf(a); if (!q || !LINES[q.k]) return null;
    var B = q.k === 'hline' || q.k === 'hray' ? null : gaps(a.sym), lg = !!a.lg, v = lineAt(q, t, lg, B); if (v == null) return null;
    if (q.k !== 'channel') return [v, v];
    var c = q.pts[2]; if (!c) return null;
    var w = lineAt({ k: 'ext', pts: q.pts }, c.t, lg, B); if (w == null) return null;
    var v2 = lg && w > 0 && c.p > 0 ? v * c.p / w : v + c.p - w; return [Math.min(v, v2), Math.max(v, v2)];
  }
  P.alertLevels = levelsAt;           /* for the tests */

  /* does the condition hold as the price goes from q (at t0) to p (at t1)? → the level it met, or null. A sloped line is
     read at both moments: a line that walks through a price standing still is a crossing too */
  function hitOf(a, q, p, t0, t1) {
    var L0, L1;
    if (a.k === 'draw') { L1 = levelsAt(a, t1); if (!L1) return null; L0 = levelsAt(a, t0) || L1; }
    else if (a.k === 'range') { L0 = L1 = [Math.min(a.v, a.v2), Math.max(a.v, a.v2)]; }
    else if (PCT[a.c]) {
      var g = targets(a); if (!g.length) return null;
      if (a.c !== 'pdn' && q < g[0] && p >= g[0]) return g[0];
      var dn = g[g.length - 1]; return a.c !== 'pup' && q > dn && p <= dn ? dn : null;
    }
    else L0 = L1 = [a.v, a.v];
    var lo0 = L0[0], hi0 = L0[1], lo = L1[0], hi = L1[1], c = a.c;
    function up(i) { return i ? q < hi0 && p >= hi : q < lo0 && p >= lo; }
    function down(i) { return i ? q > hi0 && p <= hi : q > lo0 && p <= lo; }
    var was = q >= lo0 && q <= hi0, now = p >= lo && p <= hi, near = p >= hi ? hi : lo;
    switch (c) {
      case 'cross': return up(0) || down(0) ? lo : null;
      case 'up': case 'cup': return up(1) ? hi : null;
      case 'down': case 'cdown': return down(0) ? lo : null;
      case 'gt': return p > hi ? hi : null;
      case 'lt': return p < lo ? lo : null;
      case 'out': return up(1) ? hi : down(0) ? lo : null;
      case 'ex': return was && !now ? near : null;
      case 'in': return !was && now ? (q > hi0 ? hi : lo) : null;
      case 'ins': return now ? (hi - p < p - lo ? hi : lo) : null;
      case 'outs': return !now ? near : null;
    }
    return null;
  }
  P._alertHit = hitOf;

  /* ---- the words of an alert */
  function numT(sym, v) { return lri(P.fmt(v, prec(sym, v))); }
  function gv(v) { return lri(A.loc ? String(+(+v).toPrecision(10)) : v); }
  function condText(a) {
    var s = a.sym, tf = lri(A.tfLabel(a.k === 'price' || a.k === 'draw' || a.k === 'range' || a.k === 'move' ? barTF(a) : a.tf));
    if (a.k === 'price') return PCT[a.c] ? T('c_' + a.c) + ' ' + lri(a.v + '%') + ' (' + targets(a).map(function (v) { return px(s, v); }).join(' / ') + ')' : T('c_' + a.c) + ' ' + px(s, a.v);
    if (a.k === 'range') return T('al_c_' + a.c) + ' ' + span(fmtP(s, Math.min(a.v, a.v2)), fmtP(s, Math.max(a.v, a.v2)));
    if (a.k === 'move') return T('al_c_' + a.c, { v: /p$/.test(a.c) ? lri(a.v + '%') : numT(s, a.v), n: a.nb, tf: tf });
    if (a.k === 'multi') return (a.spec && P.saText ? P.saText(a.spec) : T('multiAl') + ': ' + lri(a.expr)) + ' · ' + tf;
    if (a.k === 'draw') return T(/^(gt|lt|in|ins)$/.test(a.c) ? 'al_d_' + a.c : 'dc_' + a.c) + ' · ' + T('t_' + a.dk) + (drawingOf(a) ? '' : ' (' + T('lineGone') + ')');
    var x = a.ind;
    if (a.k === 'our') return fsi(x.nm || x.def) + ' · ' + T('al_s_' + a.c) + ' · ' + tf;
    if (x.id === 'pubc') return fsi((x.nm || x.def) + ' · ' + (x.kn || '')) + ' · ' + tf;
    if (x.id === 'gen') {
      var who = fsi((x.nm || x.def) + (x.kn && x.kn !== x.nm ? ' · ' + x.kn : '')), op = /^(in|ex|ins|outs)$/.test(a.c);
      return who + ' ' + T((op ? 'al_c_' : 'c_') + a.c) + ' ' + (op ? span(gv(Math.min(a.v, a.v2)), gv(Math.max(a.v, a.v2))) : x.k2 ? fsi(x.k2n || x.k2) : gv(a.v)) + ' · ' + tf;
    }
    var nm = fsi(T('ai_' + x.id) + (x.len ? ' (' + x.len + (x.len2 ? '/' + x.len2 : '') + ')' : ''));
    return nm + ' · ' + T('ac_' + x.id + '_' + a.c, { v: a.v }) + ' · ' + tf;
  }
  function modeText(a) { return T(MODE_T[a.mode] || 'once'); }
  function saying(a) { return name(a.sym) + (a.k === 'price' || a.k === 'range' || a.k === 'move' ? ' ' : ' · ') + condText(a); }

  /* ---- the message with its placeholders, as TradingView writes them */
  var HOLD = ['ticker', 'exchange', 'interval', 'close', 'open', 'high', 'low', 'volume', 'time', 'timenow'];
  function wantsBar(a) { return /\{\{(open|high|low|volume|time)\}\}/.test(a.tx || ''); }
  function lastBar(a) {
    var k = a.sym + '|' + barTF(a), F = SUBS[k] && SUBS[k].F, c = A.cells().filter(function (z) { return z.cfg.sym === a.sym && z.cfg.tf === barTF(a) && !z.replay && z.bars && z.bars.length; })[0];
    var B = F && F.bars.length ? F.bars : c ? c.bars : null; return B ? B[B.length - 1] : null;
  }
  function expand(tx, a, o) {
    var I = P.inst(a.sym) || {}, b = o && o.b || lastBar(a) || {}, n = function (v) { return v > 0 || v < 0 ? boxP(a.sym, v) : '—'; }, iso = function (t) { return t ? new Date(t * 1000).toISOString().replace('.000', '') : '—'; };
    var M = { ticker: I.kind === 'usdt' ? a.sym + 'USDT' : a.sym, exchange: I.kind === 'usdt' ? 'BINANCE' : String(I.src || '').toUpperCase(), interval: a.k === 'price' || a.k === 'draw' || a.k === 'range' || a.k === 'move' ? barTF(a) : a.tf,
      close: n(o && o.p), open: n(b.o), high: n(b.h), low: n(b.l), volume: b.v > 0 ? dec(b.v) : '—', time: iso(b.t), timenow: iso(Math.floor(Date.now() / 1000)), alert: a.nm || '' };
    return String(tx).replace(/\{\{\s*([a-z_]+)\s*\}\}/g, function (all, k) { return Object.prototype.hasOwnProperty.call(M, k) ? String(M[k]) : all; });
  }
  P._alertExpand = expand;

  /* ================================================================ one tab does the work */
  var LEAD = !(navigator.locks && navigator.locks.request), QUEUED = false, KEPT = S.get(KS, null) || {}, ALIVE0 = Math.min(Date.now(), KEPT.t || Date.now());
  function hold(steal) {
    if (LEAD || (!steal && QUEUED)) return; if (!steal) QUEUED = true;
    navigator.locks.request('ek-alerts', steal ? { steal: true } : {}, function () { if (!steal) QUEUED = false; LEAD = true; tookOver(); return new Promise(function () { }); })
      .catch(function (e) { LEAD = !!(e && e.name !== 'AbortError'); if (!LEAD) hold(false); });       /* a browser that refuses locks: every tab for itself */
  }
  function tookOver() {
    fresh(); var seen = (S.get(KS, null) || {}).t || 0;
    if (Date.now() - seen < 30000) { var m = Math.floor(Date.now() / 60000) * 60; for (var s in CHK) CHK[s] = Math.max(CHK[s], m); }
  }
  /* the moment, and the prices of it: a price that jumps while the page is being loaded again is still a crossing */
  function alive() { if (!LEAD) return; var p = {}; AL.forEach(function (a) { var t = a.on && ticking(a) && livePx(a.sym); if (t && Date.now() - t.at < 60000) p[a.sym] = t.c; }); S.set(KS, { t: Date.now(), p: p }); }
  P._alertLead = function () { return LEAD; };

  /* ================================================================ ringing */
  function fire(id, o) {
    if (!LEAD) return false;
    fresh(); var a = byId(id), now = Date.now(); if (!a || !a.on || (a.exp && now > a.exp)) return false;
    if (a.mode === 'every' && a.last && now - a.last < 60000) return false;
    if (o.bar != null) { if (a.bar === o.bar) return false; a.bar = o.bar; }
    else if (a.mode === 'bar') { var sec = secOf(barTF(a)), bs = Math.floor(now / 1000 / sec) * sec; if (a.bar === bs) return false; a.bar = bs; }
    a.last = now; a.n = (a.n || 0) + 1; delete a.ms;
    if (!a.mode || a.mode === 'once') a.on = false;                 /* «Only once»; the other modes stay on, as on TradingView */
    var auto = saying(a) + (o.lv != null && (a.k === 'draw' || PCT[a.c]) ? ' ' + lri('(' + fmtP(a.sym, o.lv) + ')') : '') + (o.p != null ? ' — ' + T('nowAt') + ' ' + px(a.sym, o.p) : '');
    var msg = a.tx ? expand(a.tx, a, o) : auto + (a.msg ? ' · ' + a.msg : '');
    if (o.at && now - o.at > 60000) msg += ' · ' + T('al_at', { t: A.fmtD(Math.floor(o.at / 1000)) });
    if (PCT[a.c] && a.mode !== 'once' && o.p > 0) a.base = o.p;     /* every n%: the next move counts from here */
    if (o.p > 0) a.px = o.p;
    var e = { t: now, id: a.id, sym: a.sym, msg: msg }; if (a.nm) e.nm = a.nm; if (o.p != null) e.p = o.p;
    LOG.unshift(e); save(); after(); sendOut(a, o, now);
    ring(a, msg); if (a.st) A.emit('setupfire', a, o.p);
    return true;
  }
  /* «فضای من» and e-mail (assets/account/alerts.js). The firing gets the same name the server gives it (server/alerts/alerts.mjs, fire):
     once: o · a candle: t + its time · otherwise the minute: e. So the two never make two of one */
  function sendOut(a, o, now) {
    var X = window.ekAlerts; if (!X || !(a.ib || a.em)) return; var t = Math.round(Math.min(o.at || now, now)), sec = secOf(barTF(a));
    X.report(a, { t: t, p: o.p, s: !a.mode || a.mode === 'once' ? 'o' : o.bar != null ? 't' + o.bar : a.mode === 'bar' ? 't' + Math.floor(t / 1000 / sec) * sec : 'e' + Math.floor(t / 60000) });
  }
  function bare(s) { return String(s || '').replace(/[\u200e\u200f\u2060\u2066-\u2069]/g, '').replace(/\u00a0/g, ' ').trim(); }
  if (window.ekAlerts) {
    ekAlerts.words = function (a) {                          /* what the account needs of an alert: the condition, and how it reads */
      var z = JSON.parse(JSON.stringify(a)); ['tx', 'spec', 'nm', 'msg', 'snd', 'sd', 'ts', 'nt'].forEach(function (k) { delete z[k]; }); z.from = a.from || a.at;
      if (a.k === 'draw') { var q = drawingOf(a); if (!q || !LINES[q.k]) return null; z.d = { k: q.k, pts: q.pts.map(function (p) { return { t: p.t, p: p.p }; }), s: { l: q.s && q.s.l ? 1 : 0, r: q.s && q.s.r ? 1 : 0 } }; }
      return { a: z, ct: bare(condText(a)), sn: bare(P.pair(a.sym)) };
    };
    ekAlerts.on(function (w) {
      if (w && w.refused) w.refused.forEach(function (x) { var a = byId(x[0]); if (a) A.toast(T(x[1] === 'full' ? 'al_nFull' : 'al_nBad', { c: name(a.sym) + ' ' + condText(a), n: A.loc((ekAlerts.now() || {}).max || 50) })); });
      if (w === 'info') paintViews();
    });
  }
  /* a crossing nobody could be told of in time: into the log, quietly, and the alert goes on waiting */
  var MISSN = 0, MISST = 0;
  function missed(id, o) {
    if (!LEAD) return; fresh(); var a = byId(id); if (!a || !a.on || (a.ms && a.ms >= o.at)) return;
    a.ms = o.at; if (o.p > 0) a.px = o.p;
    LOG.unshift({ t: o.at, id: a.id, sym: a.sym, nm: a.nm, ms: 1, msg: saying(a) + (o.lv != null && a.k === 'draw' ? ' ' + lri('(' + fmtP(a.sym, o.lv) + ')') : '') });
    LOG.sort(function (x, y) { return y.t - x.t; }); save(); MISSN++;
    clearTimeout(MISST); MISST = setTimeout(function () { var n = MISSN; MISSN = 0; A.toast(T('al_missN', { n: A.loc(n) }), '', { label: T('alertLog'), act: function () { ui(function () { E.showLog(); }); } }); }, 800);
  }

  /* ---- sound: made in the page, no sound files. «ring» is the page's own from the start; the others are the chart's tones */
  var SND = ['ring', 'chime', 'bell', 'ding', 'pop'], SDUR = [0, 10, 30, 60], RINGT = null, AC = null;
  function vol() { return P.tradeLook ? P.tradeLook().aVol : 100; }
  function tone(k) {
    if (k && k !== 'ring' && P.tone) { P.tone(k, vol()); return; }
    try {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return; AC = AC || new C(); if (AC.state === 'suspended') AC.resume();
      [0, 0.18].forEach(function (dt, i) { var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + dt; o.frequency.value = i ? 1046 : 784; o.connect(g); g.connect(AC.destination); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.25 * vol() / 100), t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.start(t); o.stop(t + 0.18); });
    } catch (e) { }
  }
  function quiet() { clearInterval(RINGT); RINGT = null; }
  function sound(a) {
    if (!A.st().sound || a.snd === false) return; P._alertTones = (P._alertTones || 0) + 1;      /* counted for the tests */
    var k = SND.indexOf(a.snd) >= 0 ? a.snd : 'ring'; tone(k); quiet();
    var till = Date.now() + (+a.sd || 0) * 1000; if (a.sd > 0) RINGT = setInterval(function () { if (Date.now() > till) return quiet(); tone(k); }, 1500);
  }
  P.alertBeep = function () { tone('ring'); };
  function perm() { return window.Notification ? Notification.permission : 'na'; }
  /* what a tab in the background shows on its own name while something waits to be seen */
  var TITLE = null;
  function flag() { if (!d.hidden || TITLE != null) return; TITLE = d.title; d.title = '🔔 ' + T('alerts') + ' · ' + TITLE; }
  function unflag() { if (TITLE != null) { d.title = TITLE; TITLE = null; } }
  function ring(a, msg) {
    if (a.ts !== false) card(a, msg); sound(a); flag();
    if (a.nt === false || perm() !== 'granted') return;
    /* with the site's own push switched on («فضای من»), Omid's server sends the system notice of the alerts it checks itself */
    if (window.ekPush && ekPush.state && (a.k === 'price' || a.k === 'ind') && ekPush.state().live && /^[A-Z0-9]{1,12}$/.test(a.sym)) return;
    var head = a.nm || (P.pair(a.sym) + ' · entekhab.net'), o = { body: msg.replace(/[\u2066-\u2069]/g, ''), tag: 'ekpro-' + a.id, renotify: true, icon: '/assets/icon-192.png', data: { u: '/market/' } };
    try { var n = new Notification(head, o); n.onclick = function () { try { window.focus(); } catch (e) { } if (A.active().cfg.sym !== a.sym) A.applySym(a.sym); n.close(); }; }
    catch (e) { if (navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(function (r) { if (r) r.showNotification(head, o); }).catch(function () { }); }   /* Chrome on Android takes notices only this way */
  }
  /* the notice on the page: a small card, up to three of them */
  function card(a, msg) {
    var host = $('#pro .al-pops') || (function () { var x = h('<div class="al-pops" role="status" aria-live="assertive"></div>'); ($('#pro') || d.body).appendChild(x); return x; })();
    var c = h('<div class="al-pop"><img alt="" width="22" height="22"><div class="al-popb"><b></b><p></p><small></small></div><button type="button" class="pm-ib al-px">' + ic('x') + '</button><div class="al-popa"><button type="button" class="pm-link" data-p="open"></button><button type="button" class="pm-link" data-p="edit"></button><button type="button" class="pm-link" data-p="mute" hidden></button></div></div>');
    c.dir = A.RTL() ? 'rtl' : 'ltr'; $('img', c).src = P.logo(a.sym); $('b', c).textContent = a.nm || T('al_rang', { s: name(a.sym) }); $('p', c).textContent = msg; $('small', c).textContent = A.fmtD(Math.floor(Date.now() / 1000));
    $('[data-p=open]', c).textContent = T('openChart'); $('[data-p=edit]', c).textContent = T('al_edit'); var mu = $('[data-p=mute]', c); mu.textContent = T('al_hush'); mu.hidden = !(a.sd > 0 && A.st().sound && a.snd !== false);
    if (A.st().sound && a.snd !== false && navigator.userActivation && !navigator.userActivation.hasBeenActive) $('small', c).textContent += ' · ' + T('al_nosound');
    function shut() { c.remove(); if (!mu.hidden) quiet(); }
    $('.al-px', c).setAttribute('aria-label', T('close')); $('.al-px', c).onclick = shut; mu.onclick = function () { quiet(); mu.hidden = true; };
    $('[data-p=open]', c).onclick = function () { shut(); A.applySym(a.sym); }; $('[data-p=edit]', c).onclick = function () { shut(); edit(byId(a.id) || a); };
    host.insertBefore(c, host.firstChild); while (host.children.length > 3) host.lastChild.remove();
    if (A.look().aHide) setTimeout(function () { c.remove(); }, 9000);            /* «Automatically hide toasts» */
  }

  /* ================================================================ checking: the live price */
  function rt(a) { return RT[a.id] || (RT[a.id] = {}); }
  /* from when on (seconds) this page answers for an alert: since it was made, restarted or last rang, and never from before
     alerts were last looked at in this browser (START: alerts that came while this page was open) */
  var START = {};
  function since(a) { return Math.max(+a.from || +a.at || 0, +a.last || 0, START[a.id] || ALIVE0) / 1000; }
  function livePx(sym) { var t = P.tickers.d[sym]; return t && !t.kept && t.c ? t : null; }
  var LIVE = {}, CHK = {}, HOLDP = {}, SLOW = /^(ir|fx2|gm|fxr|bs)$/;       /* SLOW: sources whose price changes every minutes or hours by nature */
  function onPx(sym, p) {
    var now = Date.now(), was = LIVE[sym]; LIVE[sym] = now; if (!isFinite(p)) return;
    /* nothing read for a while: what happened in between is asked for, and this price is only the new starting point */
    var hole = LEAD && was && now - was > 150000 && !SLOW.test(kind(sym)); if (hole) HOLDP[sym] = { p: p, t: now };
    if (HOLDP[sym]) { HOLDP[sym].p = p; if (now - HOLDP[sym].t < 12000) { if (hole) { CHK[sym] = Math.min(CHK[sym] || 1e12, Math.floor(was / 60000) * 60); setTimeout(round, 30); } return; } delete HOLDP[sym]; }
    feedPx(sym, p);
  }
  function feedPx(sym, p) { AL.slice().forEach(function (a) { if (a.on && a.sym === sym && ticking(a)) tick(a, p); }); }
  function tick(a, p) {
    var r = rt(a), now = Date.now() / 1000, q = r.p, t0 = r.t;
    r.p = p; r.t = now;
    if (q == null && KEPT.p && Date.now() - ALIVE0 < 150000 && since(a) * 1000 <= ALIVE0 && KEPT.p[a.sym]) { q = +KEPT.p[a.sym]; t0 = ALIVE0 / 1000; }
    if (q == null) { if (!STATE[a.c]) return; q = p; t0 = now; }
    var lv = hitOf(a, q, p, t0, now); if (lv != null) fire(a.id, { p: p, lv: lv });
  }
  P.tickers.on(function (sym) { var t = livePx(sym); if (t && !PXF[sym]) onPx(sym, t.c); });          /* a kept price never sets off an alert */
  /* a new or restarted alert counts from the price of this moment, so the very next move is not missed */
  function arm(a) {
    var r = RT[a.id] = {}, t = livePx(a.sym); if (t && !PXF[a.sym] && Date.now() - t.at < 30000) { r.p = t.c; r.t = Date.now() / 1000; }
    if (CHK[a.sym] == null) CHK[a.sym] = Math.floor(Date.now() / 60000) * 60;
  }

  /* ---- what the live price did not show, from candles: [o, high and low in the order the candle suggests, c] */
  function hist(sym, tf, from) {
    var now = Date.now();
    return P.history(sym, tf, from * 1000, now).catch(function (e) {
      if (kind(sym) !== 'usdt' || secOf(tf) > 900) throw e;
      /* Binance does not answer on this network: the same pair on OKX, as the price list does */
      return P.ifUp('okx', function () { return P.getJSON('https://www.okx.com/api/v5/market/candles?instId=' + sym + '-USDT&bar=' + tf + '&limit=300', 9000); }).then(function (j) {
        var B = (j && j.data || []).map(function (k) { return { t: Math.floor(k[0] / 1000), o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }; }).reverse().filter(function (b) { return b.c > 0 && b.t >= from; });
        return P._sameCoin && B.length ? P._sameCoin(sym, B[B.length - 1].c).then(function () { return B; }) : B;
      });
    });
  }
  function gapTF(sym, len) {                                  /* the finest candle this market has, coarser for a long absence */
    var m = minSec(sym), L = [['1m', 60], ['5m', 300], ['15m', 900], ['1h', 3600], ['4h', 14400]];
    for (var i = 0; i < L.length; i++) if (L[i][1] >= m && len / L[i][1] <= 900) return L[i];
    return m > 14400 ? null : L[4];
  }
  function lateOK(sym, first) { var k = kind(sym); return first ? 120 : /^(ir|fx2|gm|fxr)$/.test(k) ? 10800 : 900; }
  function walk(a, B, from, sec, first) {                     /* the closed candles from «from» on, in order */
    var r = rt(a), now = Date.now() / 1000, st = since(a), q = r.p != null && r.t <= from + sec ? r.p : null, qt = r.t, lim = lateOK(a.sym, first), told = false;
    for (var i = 0; i < B.length; i++) {
      var b = B[i]; if (b.t < from || b.t + sec > now) continue;
      if (b.t < st) { q = b.c; qt = b.t + sec; continue; }    /* it began before the alert, or before the alert last rang */
      if (q == null) { q = b.o; qt = b.t; }
      var path = b.c >= b.o ? [b.o, b.l, b.h, b.c] : [b.o, b.h, b.l, b.c];
      for (var j = 0; j < 4; j++) {
        var t = b.t + sec * j / 3.0001, lv = hitOf(a, q, path[j], qt, t); q = path[j]; qt = t;
        if (lv == null || told || !a.on) continue;
        if (now - (b.t + sec) <= lim) { if (fire(a.id, { p: path[j], lv: lv, at: t * 1000, b: b }) && a.mode === 'once') return; }
        else if (!STATE[a.c]) { told = true; missed(a.id, { at: Math.round(t * 1000), lv: lv, p: path[j] }); }
      }
    }
    if (q != null && (r.p == null || r.t < qt)) { r.p = q; r.t = qt; }
  }
  var BUSY = false, FIRST = {};
  function round() {
    if (!LEAD || BUSY) return Promise.resolve(); BUSY = true;
    var now = Date.now(), syms = {}; AL.forEach(function (a) { if (a.on && ticking(a)) syms[a.sym] = 1; });
    var Q = Object.keys(syms).filter(function (s) {
      if (CHK[s] == null) { CHK[s] = Math.floor((ALIVE0 && ALIVE0 < now ? ALIVE0 : now) / 60000) * 60; FIRST[s] = 1; }
      var k = kind(s), polled = k === 'perp' || k === 'fut', gap = now / 1000 - CHK[s];
      if (SLOW.test(k) && !FIRST[s]) { if (!d.hidden) { CHK[s] = Math.floor(now / 60000) * 60; return false; } return gap >= 300; }
      if (HOLDP[s]) return true;
      if (!d.hidden && !polled && LIVE[s] && now - LIVE[s] < 20000 && gap < 150) { CHK[s] = Math.floor(now / 60000) * 60; delete FIRST[s]; return false; }   /* the live price saw everything */
      return d.hidden || gap >= 63;
    });
    function one() {
      var s = Q.shift(); if (!s) return Promise.resolve();
      var from = CHK[s], g = gapTF(s, now / 1000 - from), first = !!FIRST[s]; if (!g) return one();
      from = Math.floor(from / g[1]) * g[1];
      return hist(s, g[0], from).then(function (B) {
        B = (B || []).filter(function (b) { return b && b.c > 0 || b && b.c < 0; }); if (!B.length) return;
        var L = AL.filter(function (a) { return a.on && a.sym === s && ticking(a); }), z = B[B.length - 1], done = z.t + g[1] <= Date.now() / 1000 ? z.t + g[1] : z.t;
        L.forEach(function (a) { walk(a, B, from, g[1], first); }); CHK[s] = Math.max(CHK[s], done); delete FIRST[s];
        if (d.hidden && Date.now() - (LIVE[s] || 0) > 15000) { LIVE[s] = Date.now(); L.forEach(function (a) { if (a.on) tick(a, z.c); }); }      /* the price of now, while the socket sleeps */
      }).catch(function () { }).then(function () { var z = HOLDP[s]; if (z) { delete HOLDP[s]; feedPx(s, z.p); } }).then(one);
    }
    return Promise.all([one(), one(), one(), one()]).then(function () { BUSY = false; }, function () { BUSY = false; });
  }
  P._alertRound = round; P._alertChk = CHK; P._alertStart = START; P._alertRT = RT;

  /* ================================================================ checking: candles */
  var SUBS = {}, PXF = {};
  function barKind(a) { return a.k === 'ind' || a.k === 'multi' || a.k === 'our' || a.k === 'move' || a.mode === 'close'; }
  function subTF(a) { return a.k === 'ind' || a.k === 'multi' || a.k === 'our' ? a.tf : barTF(a); }
  function syncSubs() {
    var need = {}, pf = {}, syms = [];
    AL.forEach(function (a) {
      if (!a.on) return;
      if (barKind(a) || wantsBar(a) || (a.k === 'draw' && gapsKind(a.sym))) need[a.sym + '|' + subTF(a)] = 1;
      if (ticking(a) || a.k === 'move') { syms.push(a.sym); if (kind(a.sym) === 'ratio') pf[a.sym] = 1; }
    });
    Object.keys(SUBS).forEach(function (k) { if (!need[k]) { if (SUBS[k].sub) SUBS[k].sub.off(); delete SUBS[k]; } });
    Object.keys(need).forEach(function (k) {
      if (SUBS[k]) return; var i = k.lastIndexOf('|'), s = k.slice(0, i), tf = k.slice(i + 1), q = SUBS[k] = { sym: s, tf: tf, sec: secOf(tf), F: null };
      q.sub = P.feed(s, tf, function (what, F, x) { if (SUBS[k] !== q) return; q.F = F; if (what === 'reset' || what === 'tick') onBars(q, F, x); });
    });
    /* a ratio has no ticker of its own: its price comes from the candle now forming */
    Object.keys(PXF).forEach(function (s) { if (!pf[s]) { PXF[s].off(); delete PXF[s]; } });
    Object.keys(pf).forEach(function (s) {
      if (PXF[s]) return; var g = gapTF(s, 60); if (!g) return;
      var f = P.feed(s, g[0], function (what, F) { var B = F.bars; if (B.length && what !== 'more' && what !== 'state' && Date.now() / 1000 - B[B.length - 1].t < Math.max(600, 3 * g[1])) onPx(s, B[B.length - 1].c); }); if (f) PXF[s] = f;
    });
    if (P.want) P.want('alerts', syms);
  }
  function gapsKind(s) { return !/^(usdt|xq|perp|irt|fiat|fut|bs|ratio)$/.test(kind(s)); }

  function indSeries(a, bars) {
    var x = a.ind, I = P.ind, c = function () { return bars.map(function (b) { return b.c; }); };
    if (x.id === 'pubc') { if (!I.PUB) return null; var sr = I.PUB.alertSeries(x.def, a.sym, a.tf, bars, x.ov); return sr && sr[x.k] ? { v: sr[x.k] } : null; }
    if (x.id === 'gen') { if (!I.DEF[x.def]) return null; var gr = I.compute(x.def, bars, x.p || {}) || {}; return gr[x.k] ? { v: gr[x.k], ref: x.k2 ? gr[x.k2] : null } : null; }
    if (x.id === 'rsi') return { v: I.compute('rsi', bars, { len: x.len }).v };
    if (x.id === 'ma') return { v: c(), ref: I.compute(x.ma === 'sma' ? 'sma' : 'ema', bars, { len: x.len }).v };
    if (x.id === 'macd') { var r = I.compute('macd', bars, {}); return { v: r.macd, ref: r.signal }; }
    if (x.id === 'bb') { var bb = I.compute('bb', bars, { len: x.len || 20, mult: 2 }); return { v: c(), up: bb.up, lo: bb.lo }; }
    if (x.id === 'st') return { v: I.compute('st', bars, { len: x.len || 10, mult: 3 }).dir };
    if (x.id === 'stoch') return { v: I.compute('stoch', bars, { len: x.len || 14, k: 3, d: 3 }).k };
    if (x.id === 'vol') { var vv = bars.map(function (b) { return b.v || 0; }); return { v: vv, ref: I.sma(vv, x.len || 20) }; }
    if (x.id === 'xma') return { v: I.compute('ema', bars, { len: x.len || 9 }).v, ref: I.compute('ema', bars, { len: x.len2 || 21 }).v };
    return null;
  }
  function hitInd(a, s, i) {                                 /* the condition on candle i */
    var j = i - 1, id = a.ind.id, ok = P.ind.ok; if (!s || j < 1) return false;
    var v1 = s.v[i], v0 = s.v[j]; if (!ok(v1) || !ok(v0)) return false;
    if (id === 'pubc') return v1 === 1;
    if (id === 'gen') {                         /* any built-in indicator: its line against a value, a channel or another line */
      if (a.c === 'in' || a.c === 'ex' || a.c === 'ins' || a.c === 'outs') { var lo = Math.min(a.v, a.v2), hi = Math.max(a.v, a.v2), n1 = v1 >= lo && v1 <= hi, n0 = v0 >= lo && v0 <= hi; return a.c === 'ins' ? n1 : a.c === 'outs' ? !n1 : a.c === 'in' ? n1 && !n0 : !n1 && n0; }
      var g1 = s.ref ? s.ref[i] : a.v, g0 = s.ref ? s.ref[j] : a.v; if (!ok(g1) || !ok(g0)) return false;
      return a.c === 'up' ? v0 < g0 && v1 >= g1 : a.c === 'down' ? v0 > g0 && v1 <= g1 : a.c === 'cross' ? (v0 < g0 && v1 >= g1) || (v0 > g0 && v1 <= g1) : a.c === 'gt' ? v1 > g1 : v1 < g1;
    }
    if (id === 'rsi' || id === 'stoch') { var L = a.v; return a.c === 'up' ? v0 < L && v1 >= L : a.c === 'down' ? v0 > L && v1 <= L : a.c === 'gt' ? v1 > L : v1 < L; }
    if (id === 'st') return a.c === 'up' ? v0 > 0 && v1 < 0 : v0 < 0 && v1 > 0;          /* dir < 0: the line is under the price */
    if (id === 'vol') return ok(s.ref[j]) && s.ref[j] > 0 && v1 >= a.v * s.ref[j] && !(v0 >= a.v * (s.ref[j - 1] || Infinity));
    if (id === 'bb') return a.c === 'gt' ? ok(s.up[i]) && v1 > s.up[i] : ok(s.lo[i]) && v1 < s.lo[i];
    var r1 = s.ref[i], r0 = s.ref[j]; if (!ok(r1) || !ok(r0)) return false;
    return a.c === 'up' ? v0 < r0 && v1 >= r1 : v0 > r0 && v1 <= r1;
  }
  P.alertEval = function (a, bars) { return bars.length >= 3 && hitInd(a, indSeries(a, bars), bars.length - 1); };              /* for the tests */
  /* «moves up by v within n bars»: how far the price of candle i stands above the lowest close of the n candles before it */
  function hitMove(a, B, i) {
    var n = Math.max(1, a.nb | 0), up = /^mup/.test(a.c), pc = /p$/.test(a.c), ref = null, j;
    if (i - n < 0) return null; for (j = i - n; j < i; j++) if (ref == null || (up ? B[j].c < ref : B[j].c > ref)) ref = B[j].c;
    var m = up ? B[i].c - ref : ref - B[i].c; if (pc) { if (!(ref > 0)) return null; m = m / ref * 100; }
    return m >= a.v ? ref : null;
  }
  P._alertMove = hitMove;
  var COND = {};
  function hitBars(a, B) {                                   /* → fn(i): the condition on closed candle i */
    if (a.k === 'multi') {
      var c = P.script ? COND[a.expr] || (COND[a.expr] = P.script.cond(a.expr)) : null; if (!c || !c.ok) return null;
      var off = Math.max(0, B.length - 1500), s = c.series(B.slice(off)); return function (i) { i -= off; return i > 0 && s[i] > 0 && !(s[i - 1] > 0) ? {} : null; };
    }
    if (a.k === 'ind') { var sr = indSeries(a, B); return sr && function (i) { return hitInd(a, sr, i) ? {} : null; }; }
    if (a.k === 'move') return function (i) { var r = hitMove(a, B, i); return r == null ? null : {}; };
    if (a.k === 'our') { var o = ourSig(a, B); return o && function (i) { return o[i] ? {} : null; }; }
    var sec = secOf(barTF(a)); return function (i) { if (i < 1) return null; var lv = hitOf(a, B[i - 1].c, B[i].c, B[i].t, B[i].t + sec); return lv == null ? null : { lv: lv }; };
  }
  /* the signals of one of Entekhab's own strategies, as the chart reads them (ours.js works for the market in I.cur) */
  function ourSig(a, B) {
    var I = P.ind, f = I.USER && I.USER[a.ind.def], was = I.cur, r; if (!f) return null;
    try { I.cur = { cfg: { sym: a.sym, tf: a.tf } }; r = f(B); } catch (e) { r = null; } I.cur = was;
    if (!r || !r._b) return null; return a.c === 'buy' ? r._b : a.c === 'sell' ? r._s : a.c === 'exit' ? r._x : B.map(function (b, i) { return r._b[i] || r._s[i] || r._x[i] ? 1 : 0; });
  }
  /* the last closed candle: the one before the newest, or the newest itself once its time is over (a market that sleeps opens no
     new one; a source that comes an hour late gets two hours, so an unfinished candle is not taken for a closed one) */
  function lastClosed(q, B, x) {
    var n = B.length, b = B[n - 1]; if (x && x.closed) return n - 1;
    return Date.now() / 1000 >= b.t + q.sec + (gapsKind(q.sym) ? 7200 : 15) && q.sec < 2592000 ? n - 1 : n - 2;
  }
  function onBars(q, F, x) {
    var B = F.bars, n = B.length; if (n < 3) return;
    var ci = lastClosed(q, B, x), now = Date.now(), W = Math.max(0, ci + 1 - 3000), C = null;
    AL.slice().forEach(function (a) {
      if (!a.on || !barKind(a) || a.sym !== q.sym || subTF(a) !== q.tf || (a.exp && now > a.exp)) return;
      var r = rt(a), first = r.cb == null; if (first) r.cb = since(a);
      var i0 = ci; while (i0 >= 0 && B[i0].t + q.sec > r.cb) i0--; i0++;
      if (a.k === 'our') { if (now - (r.ot || 0) < 15000) return; r.ot = now; i0 = Math.max(0, i0 - 3); }      /* the server needs a moment after the close: the last candles are looked at again */
      if (i0 <= ci) {
        C = C || B.slice(W, ci + 1); var hit = hitBars(a, C), lim = a.k === 'our' ? 1800 : lateOK(a.sym, first), sg = a.sg || 0;
        if (hit) for (var i = Math.max(i0, W + 1); i <= ci && a.on; i++) {
          var b = B[i], end = b.t + q.sec; if (end <= since(a) || (a.k === 'our' && b.t <= sg)) continue;
          var z = hit(i - W); if (!z) continue;
          if (a.k === 'our') { sg = b.t; keepSg(a, sg); }
          if (a.rt && a.last && a.last / 1000 >= b.t) continue;          /* it already rang inside this candle */
          if (now / 1000 - end <= lim) fire(a.id, { p: b.c, lv: z.lv, bar: b.t, at: end * 1000, b: b });
          else missed(a.id, { at: end * 1000, lv: z.lv, p: b.c });
        }
        r.cb = Math.max(r.cb, B[ci].t + q.sec);
      }
      /* the open candle */
      if (a.mode === 'close' || ci === n - 1 || now / 1000 - B[n - 1].t > q.sec * 2) return;
      if (a.k === 'move') { if (hitMove(a, B, n - 1) != null) fire(a.id, a.mode === 'bar' ? { p: B[n - 1].c, bar: B[n - 1].t } : { p: B[n - 1].c }); return; }
      if (a.k !== 'ind' || !a.rt || now - (r.ct || 0) < 1000) return; r.ct = now;
      var R = B.slice(-1500), s = indSeries(a, R), on = !!s && hitInd(a, s, R.length - 1), stt = STATE[a.c];
      if (on && (stt || r.was === false)) fire(a.id, a.mode === 'bar' ? { p: B[n - 1].c, bar: B[n - 1].t } : { p: B[n - 1].c }); r.was = on;
    });
  }
  function keepSg(a, t) { if (!LEAD) return; fresh(); var z = byId(a.id); if (z) { z.sg = t; save(); } }

  /* the same rules for the checking service on Omid's server (server/alerts/alerts.mjs loads this very file) */
  P._alertCore = { hit: hitOf, bars: hitBars, late: lateOK, gap: gapTF, barTF: barTF, sec: secOf, ticking: ticking, STATE: STATE, PCT: PCT, KOK: KOK };

  /* expiry: an alert with an end date switches itself off */
  function sweep() {
    var now = Date.now(); if (!LEAD || !AL.some(function (a) { return a.on && a.exp && now > a.exp; })) return;
    fresh(); AL.forEach(function (a) { if (a.on && a.exp && now > a.exp) { a.on = false; a.expd = 1; LOG.unshift({ t: now, id: a.id, sym: a.sym, nm: a.nm, msg: saying(a) + ' · ' + T('expired') }); } });
    save(); after();
  }
  P._alerts = function () { return AL; }; P._alertSweep = sweep; P._alertTick = function (sym) { var t = P.tickers.d[sym]; if (t && !t.kept) onPx(sym, t.c); };
  P._alertBarClose = function (sym, tf, bars, x) { onBars({ sym: sym, tf: tf, sec: secOf(tf) }, { bars: bars }, x || { closed: true }); };     /* for the tests */

  /* in the background the charts' socket sleeps: candles are asked for when one should have closed (once a minute for an
     indicator read on the open candle) */
  function wakeBars() {
    if (!d.hidden || !LEAD) return; var now = Date.now();
    Object.keys(SUBS).forEach(function (k) {
      var q = SUBS[k], F = q.F, B = F && F.bars; if (!B || !B.length || typeof F.catchup !== 'function' || now - (q.wk || 0) < 55000) return;
      var live = AL.some(function (a) { return a.on && a.sym === q.sym && subTF(a) === q.tf && (a.rt || (a.k === 'move' && a.mode !== 'close')); });
      if (now / 1000 > B[B.length - 1].t + q.sec + 3 || live) { q.wk = now; try { F.catchup(); } catch (e) { } }
      else onBars(q, F);
    });
  }
  function beat() { alive(); sweep(); round(); wakeBars(); }
  setInterval(beat, 20000);
  addEventListener('pagehide', alive);
  function seen() { if (d.hidden) return; unflag(); if (navigator.locks && !LEAD) hold(true); setTimeout(round, 1500); }
  d.addEventListener('visibilitychange', function () { if (d.hidden) { alive(); setTimeout(round, 2000); } else seen(); }); addEventListener('focus', seen);
  if (navigator.locks && navigator.locks.request) hold(!d.hidden);

  /* ================================================================ what the rest of the page uses */
  function lined(a) { return a.k === 'price' || a.k === 'range'; }
  P.alertLines = function (sym, all) {
    var o = [], DRAG = E.DRAG, PV = E.PV; AL.forEach(function (a) {
      if (!(a.on || all) || !lined(a) || a.sym !== sym || (DRAG && DRAG.id === a.id) || (PV && PV.id === a.id)) return;
      (a.k === 'range' ? [a.v, a.v2] : targets(a)).forEach(function (v) { var od = /^ODM /.test(a.msg || ''); o.push({ v: v, id: a.id, odm: od, t: od ? a.msg.slice(4, 24) : '', off: !a.on }); });
    }); return o;
  };
  P.isLineAlert = function (a, sym) { return !!(a && a.on && lined(a) && a.sym === sym); };
  /* take alerts off (the right-click menu and ODM use these); the ones taken off come back so they can be put back */
  P.delAlerts = function (fn) {
    fresh(); var gone = AL.filter(fn); if (!gone.length) return gone;
    AL = AL.filter(function (a) { return gone.indexOf(a) < 0; }); save(); after(); return gone;
  };
  P.putAlerts = function (list) { fresh(); (list || []).forEach(function (a) { if (valid(a) && !byId(a.id)) { AL.push(a); arm(a); } }); save(); after(); };
  P.alertsAll = function () { return AL.slice(); };
  P.alertLog = function (list) { if (list) { LOG = list.slice(0, MAXLOG); save(); } return LOG.slice(); };
  P.isOdmAlert = function (a, sym) { return !!(a && a.on && a.k === 'price' && a.sym === sym && /^ODM /.test(a.msg || '')); };
  P.odmAlertCount = function (sym) { return AL.filter(function (a) { return P.isOdmAlert(a, sym); }).length; };
  function addAlert(a) { fresh(); a.from = a.from || Date.now(); AL.unshift(a); START[a.id] = Date.now(); arm(a); save(); after(); }
  P.addAlert = addAlert;
  function delOne(a) { var g = P.delAlerts(function (z) { return z.id === a.id; }); if (g.length) A.toast(T('ctxAlGone', { n: 1 }), '', { label: T('undo'), act: function () { P.putAlerts(g); } }); }
  function toggle(a, on) {
    fresh(); a = byId(a.id); if (!a) return; a.on = on == null ? !a.on : on;
    if (a.on) { a.from = Date.now(); delete a.bar; delete a.ms; if (a.exp && Date.now() > a.exp) delete a.exp; delete a.expd; var t = livePx(a.sym); if (lined(a) || a.k === 'draw') a.px = t ? t.c : null; if (PCT[a.c] && t) a.base = t.c; START[a.id] = Date.now(); arm(a); }
    save(); after();
  }
  function edit(a) { if (!a) return; if (a.k === 'multi') { (a.spec && P.smartAlert ? P.smartAlert(A.active(), a.spec, { edit: a }) : P.multiAlert(A.active(), { edit: a })); return; } P.alertDialog(A.active(), { edit: a }); }
  P.alertEdit = function (id) { edit(byId(id)); };
  function copyOf(a) {
    var z = JSON.parse(JSON.stringify(a)); z.id = P.uid(); z.at = z.from = Date.now(); z.on = true; ['n', 'last', 'bar', 'expd', 'ms', 'wb', 'sg'].forEach(function (k) { delete z[k]; });
    if (z.exp && z.exp < Date.now()) delete z.exp; if (z.nm) z.nm = (z.nm + ' 2').slice(0, 60); addAlert(z); A.toast(T('al_copied', { c: saying(z) }));
  }

  /* Telegram: the bot watches the price even when this page is closed (t.me deep link; the bot asks before saving).
     It watches dollar coins (a_<COIN>_<PRICE>) and Iran's prices in toman (t_<ASSET>_<PRICE>, its own asset names); coins in toman
     are worked out here, so they stay on this page */
  var BOT_IR = { USD: 'USD', EUR: 'EUR', GBP: 'GBP', AED: 'AED', TRY: 'TRY', GERAM18: 'GOLD_18', MESGHAL: 'GOLD_MESGHAL', SEKEE: 'COIN_EMAMI', USDT: 'USDT' };
  function botArg(a) {
    var I = P.inst ? P.inst(a.sym) : null, v = plainNum(a.v);
    if (!I || !/^\d{1,12}(\.\d{1,18})?$/.test(v)) return null;
    if (I.kind === 'usdt' && /^[A-Z0-9]{1,12}$/.test(a.sym)) return 'a_' + a.sym + '_' + v.replace('.', 'd');
    if (I.kind === 'ir' && BOT_IR[I.base]) return 't_' + BOT_IR[I.base] + '_' + v.replace('.', 'd');
    return null;
  }
  P._botArg = botArg;
  function botOK(a) { return a.k === 'price' && !PCT[a.c] && !!botArg(a); }
  function sendToBot(a) { var arg = botArg(a); if (!arg) { A.toast(T('badValue')); return; } window.open('https://t.me/' + BOT + '?start=' + arg, '_blank', 'noopener'); }
  /* for ODM: one price alert per level, in the same list as every other alert; and the bot's deep link for a level */
  P.addPriceAlert = function (sym, v, c, msg) {
    if (!A.SYM_RE.test(sym) || !(v > 0) || ['up', 'down', 'cross'].indexOf(c) < 0) return null;
    if (AL.some(function (x) { return x.on && x.k === 'price' && x.sym === sym && x.c === c && Math.abs(x.v - v) <= Math.abs(v) * 1e-9; })) return 'dup';
    var t = livePx(sym), a = { id: P.uid(), sym: sym, k: 'price', c: c, v: v, mode: 'once', on: true, at: Date.now(), msg: String(msg || '').slice(0, 80), px: t ? t.c : null };
    addAlert(a); return a;
  };
  P.botLink = function (sym, v) { var arg = botArg({ sym: sym, v: v }); return arg ? 'https://t.me/' + BOT + '?start=' + arg : null; };
  /* every level of one ODM plan in one link: o_<COIN>_<k><PRICE>-… (k: e entry, s stop, x exit, t trailing start).
     A start parameter holds 64 characters (the bot takes 63, so its «add all» button fits too) and at most 8 levels:
     when not all fit, the stop goes first, then the exits, the trailing start, and entries; shown in the plan's order.
     Dollar coins only (the bot prices them); returns {url, n, total} or null. */
  P.botOdmLink = function (sym, levels) {
    var I = P.inst ? P.inst(sym) : null;
    if (!I || I.kind !== 'usdt' || !/^[A-Z0-9]{1,12}$/.test(sym)) return null;
    var pr = { s: 0, x: 1, t: 2, e: 3 }, got = {}, L = [];
    (levels || []).forEach(function (lv, i) {
      var v = plainNum(lv.v);
      if (!(lv.k in pr) || !/^\d{1,12}(\.\d{1,18})?$/.test(v)) return;
      var tok = lv.k + v.replace('.', 'd');
      if (got[tok]) return; got[tok] = 1; L.push({ i: i, tok: tok, p: pr[lv.k] });
    });
    if (!L.length) return null;
    var head = 'o_' + sym + '_', pick = [], len = head.length - 1;
    L.slice().sort(function (a, b) { return a.p - b.p || a.i - b.i; }).forEach(function (z) {
      if (pick.length < 8 && len + 1 + z.tok.length <= 63) { pick.push(z); len += 1 + z.tok.length; }
    });
    if (!pick.length) return null;
    pick.sort(function (a, b) { return a.i - b.i; });
    return { url: 'https://t.me/' + BOT + '?start=' + head + pick.map(function (z) { return z.tok; }).join('-'), n: pick.length, total: L.length };
  };

  /* ================================================================ the window, the panel and the dragging, loaded when needed */
  function put(a, old) {                                    /* a new alert, or an edited one in its old place */
    a.from = Date.now(); if (!old) return addAlert(a);
    var z = JSON.parse(JSON.stringify(a)); fresh(); var was = byId(z.id);      /* a copy: reading the saved list again puts the old values back into a */
    if (!was) AL.unshift(was = z); else { Object.keys(was).forEach(function (k) { if (!(k in z)) delete was[k]; }); Object.assign(was, z); }
    START[was.id] = Date.now(); arm(was); save(); after();
  }
  var E = P._al = { numIn: numIn, dec: dec, prec: prec, fmtP: fmtP, boxP: boxP, lri: lri, fsi: fsi, span: span, px: px, name: name, kind: kind, minSec: minSec, PCT: PCT, STATE: STATE, MODES: MODES, MODE_T: MODE_T, LINES: LINES, HOLD: HOLD, SND: SND, SDUR: SDUR,
    list: function () { return AL; }, log: function () { return LOG; }, setLog: function (L) { fresh(); LOG = L; save(); }, byId: byId, fresh: fresh, put: put, toggle: toggle, edit: edit, copyOf: copyOf, delOne: delOne, targets: targets, secOf: secOf, levelsAt: levelsAt, drawingOf: drawingOf,
    hitOf: hitOf, gv: gv, condText: condText, modeText: modeText, saying: saying, expand: expand, livePx: livePx, indSeries: indSeries, ourSig: ourSig, lined: lined, botOK: botOK, sendToBot: sendToBot, tone: tone, perm: perm, redraw: redraw, paint: null, PV: null, DRAG: null };
  function paintViews() { if (E.paint) E.paint(); }
  /* the file loads once; what was asked for meanwhile waits its turn. A network that fails says so, and the next press tries again */
  var UIQ = [], UIST = 0;
  function ui(fn, still) {
    if (UIST === 2) return fn(); UIQ.push(fn); if (UIST) return; UIST = 1;
    var me = d.querySelector('script[src*="/pro/alert.js"]'), v = me && (/[?&]v=(\d+)/.exec(me.src) || [])[1], x = d.createElement('script'); x.src = '/assets/pro/alertui.js?v=' + (v || 1);
    x.onload = function () { UIST = 2; var l = UIQ; UIQ = []; l.forEach(function (f) { f(); }); }; x.onerror = function () { UIST = 0; UIQ = []; if (!still) A.toast(T('al_eLoad')); }; d.head.appendChild(x);
  }
  P.alertUI = ui;
  P.alertDialog = function (cell, o) { ui(function () { E.dialog(cell, o); }); };
  P.multiAlert = function (cell, o) { ui(function () { E.multi(cell, o); }); };
  A.panels.alerts = function (box) { box.innerHTML = ''; var mark = box._alw = {}; ui(function () { if (box.isConnected && box._alw === mark && !box.firstChild) E.panel(box); }); };
  /* one row for the right-click menus of the chart and of the price scale: «Add an alert at 64,000» */
  P.alertHereItem = function (cell, price) { return price == null || !isFinite(price) || cell.blind ? null : { label: T('al_at_p', { p: lri(fmtP(cell.cfg.sym, price)) }), icon: 'bell', hint: 'Alt + A', act: function () { P.alertDialog(cell, { price: price }); } }; };
  /* with an alert line on a chart, the dragging is brought in quietly once the page has settled */
  setTimeout(function () { if (AL.some(function (a) { return a.on && lined(a); })) ui(function () { }, true); }, 6000);

  A.on('storage', function (key) {                          /* another tab of this browser, or the account, changed them */
    if (key !== KA && key !== KL) return;
    var ids = {}; AL.forEach(function (a) { ids[a.id] = a.on; }); fresh();
    AL.forEach(function (a) { if (!(a.id in ids) || (a.on && !ids[a.id])) { START[a.id] = Date.now(); arm(a); } });
    syncSubs(); paintViews(); redraw();
  });
  addEventListener('ek-alerts', function () { fresh(); syncSubs(); paintViews(); });
  A.on('ready', syncSubs); syncSubs(); setTimeout(beat, 4000);
  if (A.st().side === 'alerts' && A.cells().length) A.setSide('alerts', true);          /* the panel was left open last time */
})();
