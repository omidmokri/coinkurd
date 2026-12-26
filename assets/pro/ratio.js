/* entekhab.net — /market/: ratio, spread and formula charts, as TradingView's spread charts. Author: Omid Dabbaghchi Mokri.
     RT_<A>__<B>   A ÷ B       SP_<A>__<B>   A − B       (the first two kinds; charts saved with them open as before)
     EX_<tokens>   any other formula of up to six symbols with + − × ÷, numbers and brackets, written with the letters a symbol
                   may have: symbols as they are, p + , m − , x × , d ÷ , o ( , c ) , n a minus sign, k1p5 the number 1.5
   A candle is worked out from the candles all the symbols have at the same time: open with open, high with high, low with low,
   close with close, and the high and low are widened to hold the four, as TradingView does. Where the markets open their
   candles at different hours (forex days start at 17:00 New York, Tehran's hours on the half hour, Iran's weeks on Saturday), the
   chart is built from hourly, half-hourly or daily candles they do have in common. Nothing is filled in for a closed market.
   This file loads before app.js, so that a saved ratio chart is a known symbol when the workspace starts.
   The maths is in P.xcalc (pure; tests/test_pro_xtools.js). */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, d = document, X = P.xcalc = P.xcalc || {}, MAXS = 6;

  /* ================================================================ maths (pure) */
  var PREC = { '+': 1, '-': 1, '*': 2, '/': 2 }, CODE = { '+': 'p', '-': 'm', '*': 'x', '/': 'd', '(': 'o', ')': 'c' }, UNC = { p: '+', m: '-', x: '*', d: '/', o: '(', c: ')' };
  function num(s) { return /^\d{1,12}(\.\d{1,10})?$/.test(s) ? +s : NaN; }
  function err(k, w) { var e = new Error(k); e.k = k; e.w = w; return e; }
  /* tokens [{ s: symbol } | { n: number } | { o: operator or bracket }] → a tree */
  function tree(tok) {
    var i = 0;
    function peek(o) { return tok[i] && tok[i].o === o; }
    function sum() { var a = prod(); while (peek('+') || peek('-')) { var o = tok[i++].o; a = { o: o, a: a, b: prod() }; } return a; }
    function prod() { var a = unary(); while (peek('*') || peek('/')) { var o = tok[i++].o; a = { o: o, a: a, b: unary() }; } return a; }
    function unary() { if (peek('-')) { i++; return { neg: unary() }; } if (peek('+')) { i++; return unary(); } return atom(); }
    function atom() {
      var t = tok[i++]; if (!t) throw err('end');
      if (t.s) return { s: t.s }; if (t.n != null) return { n: t.n };
      if (t.o === '(') { var a = sum(); if (!peek(')')) throw err('end'); i++; return a; }
      throw err('syn');
    }
    var r = sum(); if (i < tok.length) throw err('syn'); return r;
  }
  /* a tree → tokens with no bracket too many */
  function flat(a, out) {
    out = out || [];
    function br(x, need) { if (need) out.push({ o: '(' }); flat(x, out); if (need) out.push({ o: ')' }); }
    if (a.s) out.push({ s: a.s }); else if (a.n != null) out.push({ n: a.n });
    else if (a.neg) { out.push({ o: 'neg' }); br(a.neg, !!a.neg.o || !!a.neg.neg); }
    else { br(a.a, a.a.o && PREC[a.a.o] < PREC[a.o]); out.push({ o: a.o }); br(a.b, !!a.b.neg || (a.b.o && (PREC[a.b.o] < PREC[a.o] || (PREC[a.b.o] === PREC[a.o] && (a.o === '-' || a.o === '/'))))); }
    return out;
  }
  function syms(a, out) { out = out || []; if (a.s) { if (out.indexOf(a.s) < 0) out.push(a.s); } else if (a.neg) syms(a.neg, out); else if (a.o) { syms(a.a, out); syms(a.b, out); } return out; }
  function val(a, V) { return a.s ? V[a.s] : a.n != null ? a.n : a.neg ? -val(a.neg, V) : a.o === '+' ? val(a.a, V) + val(a.b, V) : a.o === '-' ? val(a.a, V) - val(a.b, V) : a.o === '*' ? val(a.a, V) * val(a.b, V) : (function (q) { return q ? val(a.a, V) / q : NaN; })(val(a.b, V)); }
  X.tree = tree; X.flat = flat; X.val = val; X.syms = syms;
  /* a typed formula → { ast, syms }; find(word) names the page's symbol for a word, or null. Throws { k: 'empty' | 'end' |
     'syn' | 'sym' | 'num' | 'one' | 'many', w } */
  X.parse = function (text, find) {
    var s = String(text == null ? '' : text).replace(/[\u06F0-\u06F9]/g, function (c) { return c.charCodeAt(0) - 0x06F0; }).replace(/[\u0660-\u0669]/g, function (c) { return c.charCodeAt(0) - 0x0660; }).replace(/\u066B/g, '.').replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '')
      .replace(/[×✕·∙]/g, '*').replace(/[÷∕⁄]/g, '/').replace(/[−–—]/g, '-').replace(/[[{]/g, '(').replace(/[\]}]/g, ')').trim();
    if (!s) throw err('empty');
    /* a pair written with its own stroke or dash is one symbol, not a formula: BTC/USDT, EUR/USD, BTC-USDT */
    s = s.replace(/([A-Za-z0-9]{2,12})\s*[/-]\s*(USDT|USDC|USD|EUR|JPY|GBP|CHF|CAD|AUD|NZD|TRY)(?![A-Za-z0-9_.])/gi, function (m, a, b) { return find((a + b).toUpperCase()) ? a + b : m; });
    var tok = [], re = /\s*([+\-*/()])|\s*([^+\-*/()]+)/g, m;
    while ((m = re.exec(s))) {
      if (m[1]) { tok.push({ o: m[1] }); continue; }
      var w = m[2].trim(); if (!w) continue;
      if (/^[\d.,\s]+$/.test(w)) { var v = num(w.replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.')); if (!isFinite(v)) throw err('num', w); tok.push({ n: v }); continue; }
      var y = find(w); if (!y) throw err('sym', w); tok.push({ s: y });
    }
    var a = tree(tok), L = syms(a); if (!L.length) throw err('one'); if (L.length > MAXS) throw err('many');
    return { ast: a, syms: L };
  };
  /* candle lists by symbol → one list, on the times all of them have */
  X.mix = function (ast, L) {
    var k = Object.keys(L), at = k.map(function () { return 0; }), out = [], n = k.length, F = ['o', 'h', 'l', 'c'], V = {}, i, f;
    if (!n) return out;
    for (;;) {
      var t = -Infinity; for (i = 0; i < n; i++) { if (at[i] >= L[k[i]].length) return out; t = Math.max(t, L[k[i]][at[i]].t); }
      var same = true; for (i = 0; i < n; i++) if (L[k[i]][at[i]].t < t) { at[i]++; same = false; }
      if (!same) continue;
      var r = [], good = true;
      for (f = 0; f < 4; f++) { for (i = 0; i < n; i++) V[k[i]] = L[k[i]][at[i]][F[f]]; r[f] = val(ast, V); if (!isFinite(r[f])) good = false; }
      if (good) out.push({ t: t, o: r[0], h: Math.max(r[0], r[1], r[2], r[3]), l: Math.min(r[0], r[1], r[2], r[3]), c: r[3], v: 0 });
      for (i = 0; i < n; i++) at[i]++;
    }
  };
  X.combine = function (A, B, op) { return X.mix({ o: op, a: { s: 'a' }, b: { s: 'b' } }, { a: A, b: B }); };
  /* where the last close stands among the last n closes: mean, deviation, z, and the share of them at or below it */
  X.place = function (bars, n) {
    var a = bars.slice(-n).map(function (b) { return b.c; }), m = 0, v = 0, z = a[a.length - 1], le = 0; if (a.length < 10) return null;
    a.forEach(function (x) { m += x; }); m /= a.length; a.forEach(function (x) { v += (x - m) * (x - m); if (x <= z) le++; }); v = Math.sqrt(v / (a.length - 1));
    return { n: a.length, cur: z, avg: m, sd: v, z: v > Math.abs(m) * 1e-12 ? (z - m) / v : null, pc: le / a.length * 100, lo: Math.min.apply(null, a), hi: Math.max.apply(null, a) };
  };
  /* Pearson's correlation of two markets' day-to-day changes, over the last n changes they share */
  X.corr = function (A, B, n) {
    var by = {}, r = [], pa = null, pb = null; B.forEach(function (b) { by[b.t] = b.c; });
    A.forEach(function (a) { var b = by[a.t]; if (b == null || !(b > 0) || !(a.c > 0)) return; if (pa != null) r.push([Math.log(a.c / pa), Math.log(b / pb)]); pa = a.c; pb = b; });
    r = r.slice(-n); if (r.length < 10) return null; var mx = 0, my = 0, sxy = 0, sx = 0, sy = 0; r.forEach(function (x) { mx += x[0]; my += x[1]; }); mx /= r.length; my /= r.length;
    r.forEach(function (x) { sxy += (x[0] - mx) * (x[1] - my); sx += (x[0] - mx) * (x[0] - mx); sy += (x[1] - my) * (x[1] - my); });
    return sx > 0 && sy > 0 ? { r: sxy / Math.sqrt(sx * sy), n: r.length } : null;
  };

  if (!P.inst || !P.feed) return;                                        /* the tests load the maths alone */

  /* ================================================================ the symbols */
  var LEG = '[A-Z0-9]{1,12}(?:_[A-Z0-9]{1,12})?', LRE = new RegExp('^' + LEG + '$'), RRE = new RegExp('^(RT|SP)_(' + LEG + ')__(' + LEG + ')$'), ERE = /^EX_[A-Za-z0-9_-]{2,110}$/, DEF = {};
  var inst0 = P.inst, pair0 = P.pair, prec0 = P.precFor, feed0 = P.feed, hist0 = P.history, first0 = P.firstBars, watch0 = P.tickers.watch, markets0 = P.markets;
  if (P.SYM_RE) P.SYM_RE = new RegExp('(?:' + P.SYM_RE.source + ')|(?:' + ERE.source + ')');
  function is(sym) { sym = String(sym || ''); return RRE.test(sym) || ERE.test(sym); }
  function okLeg(x) { return LRE.test(x) && !/^(RT|SP|EX)_/.test(x) && !!inst0(x); }
  function enc(ast) {
    if (ast.o && ast.a.s && ast.b.s && ast.a.s !== ast.b.s && (ast.o === '/' || ast.o === '-')) return (ast.o === '/' ? 'RT_' : 'SP_') + ast.a.s + '__' + ast.b.s;
    return 'EX_' + flat(ast).map(function (t) { return t.s ? t.s : t.n != null ? 'k' + String(t.n).replace('.', 'p') : t.o === 'neg' ? 'n' : CODE[t.o]; }).join('-');
  }
  /* a symbol of the three kinds → { ast, syms }, or null when it is not a clean one */
  function def(sym) {
    sym = String(sym || ''); if (DEF.hasOwnProperty(sym)) return DEF[sym];
    var m = RRE.exec(sym), r = null;
    if (m) r = m[2] !== m[3] && okLeg(m[2]) && okLeg(m[3]) ? { ast: { o: m[1] === 'RT' ? '/' : '-', a: { s: m[2] }, b: { s: m[3] } }, syms: [m[2], m[3]] } : null;
    else if (ERE.test(sym)) {
      try {
        var a = tree(sym.slice(3).split('-').map(function (t) { if (UNC[t]) return { o: UNC[t] }; if (t === 'n') return { o: '-' }; var k = /^k(\d+(?:p\d+)?)$/.exec(t); if (k) return { n: num(k[1].replace('p', '.')) }; if (!okLeg(t)) throw err('sym', t); return { s: t }; })), L = syms(a);
        if (L.length && L.length <= MAXS && enc(a) === sym) r = { ast: a, syms: L };
      } catch (e) { r = null; }
    }
    return (DEF[sym] = r);
  }
  function sh(x) { var I = inst0(x); return I && I.kind === 'usdt' ? I.base : pair0(x, true); }
  var SIGN = { '+': ' + ', '-': ' − ', '*': ' × ', '/': ' ÷ ', '(': '(', ')': ')', neg: '−' };
  /* a formula that starts or ends with a digit or a bracket holds its direction inside right-to-left text */
  function label(D, say) { var s = flat(D.ast).map(function (t) { return t.s ? (say || sh)(t.s) : t.n != null ? String(t.n) : SIGN[t.o]; }).join(''); return /^[A-Z].*[A-Z0-9]$/i.test(s) ? s : '\u200E' + s + '\u200E'; }
  P.inst = function (sym) {
    if (!is(sym)) return inst0(sym);
    var D = def(sym); if (!D) return null;
    /* base and unit are what the top bar writes: the first market, then the rest of the formula */
    var I = D.syms.map(inst0), l = label(D), f = sh(D.syms[0]), first = l.indexOf(f + ' ') === 0;
    var o = { sym: sym, kind: 'ratio', base: first ? f : l, quote: D.syms[1] ? sh(D.syms[1]) : '', op: D.ast.o || '', legs: D.syms.slice(), unit: first ? l.slice(f.length) : ' ', logo: I[0].logo, coin: null, src: 'entekhab', minSec: Math.max.apply(null, I.map(function (x) { return x.minSec || 1; })) };
    o.name = P.app ? P.app.T('rx_kind') : '';
    return o;
  };
  P.pair = function (sym, short) { var D = is(sym) ? def(sym) : null; return D ? label(D) : pair0(sym, short); };
  P.precFor = function (sym, p) { if (!is(sym)) return prec0(sym, p); p = Math.abs(p); return p >= 1000 ? 2 : p >= 100 ? 3 : p >= 1 ? 4 : p >= 0.01 ? 6 : p > 0 ? Math.min(14, Math.ceil(-Math.log(p) / Math.LN10) + 4) : 4; };
  P.isRatio = is;
  P.ratioSym = function (a, b, op) { var s = (op === '-' ? 'SP_' : 'RT_') + a + '__' + b; return P.inst(s) ? s : null; };

  /* ================================================================ the candles */
  /* which hours a market's candles of this timeframe open at; two markets of one grid are combined as they are */
  function grid(I, tf) {
    if (tf.sec >= 86400) return tf.u === 'M' || (tf.u === 'd' && tf.n === 1) ? 'day' : tf.u === 'w' ? (I.kind === 'ir' || I.kind === 'gm' ? 'sat' : 'mon') : I.kind;
    return I.kind === 'ir' && tf.sec >= 3600 ? 'teh' : I.kind === 'fx2' && tf.sec > 3600 ? 'ny' : 'utc';
  }
  /* the timeframe the legs are read at: the chart's own, or the finer one they share */
  function baseTf(D, tf) {
    var g = D.syms.map(function (s) { return grid(inst0(s), tf); });
    if (g.every(function (x) { return x === g[0]; })) return tf.id;
    return tf.sec >= 86400 ? '1d' : g.indexOf('teh') >= 0 ? '30m' : '1h';
  }
  function bucket(t, tf) { return tf.u === 'w' ? t - (((t - 345600) % tf.sec) + tf.sec) % tf.sec : P.bucket(t, { sec: tf.sec, ratio: 2, mon: tf.u === 'M' ? tf.mon || tf.n : 0 }); }
  function join(bars, tf) {
    var out = [], c = null; bars.forEach(function (b) { var k = bucket(b.t, tf); if (!c || c.t !== k) out.push(c = { t: k, o: b.o, h: b.h, l: b.l, c: b.c, v: 0 }); else { if (b.h > c.h) c.h = b.h; if (b.l < c.l) c.l = b.l; c.c = b.c; } }); return out;
  }
  function make(D, lists, tf, fine) { var r = X.mix(D.ast, lists); return fine ? join(r, tf) : r; }

  var RF = {}, WANT = 420;
  function RFeed(sym, tf) {
    this.sym = sym; this.tf = tf; this.key = sym + '|' + tf.id; this.D = def(sym); this.bars = []; this.subs = []; this.refs = 0; this.legs = [];
    this.base = baseTf(this.D, tf); this.fine = this.base !== tf.id; this.state = 'load'; this.src = 'ratio'; this.at = null; this.err = null; this.full = false; this.busy = false; this.dead = false; this.fills = 0;
  }
  RFeed.prototype.tell = function (what, x) { var s = this; this.subs.slice().forEach(function (f) { try { f(what, s, x); } catch (e) { if (window.console) console.error(e); } }); };
  RFeed.prototype.lists = function (from) { var L = {}; this.legs.forEach(function (h, i) { var b = h.feed.bars, k = b.length; if (from != null) { while (k > 0 && b[k - 1].t >= from) k--; b = b.slice(k); } L[this.D.syms[i]] = b; }, this); return L; };
  RFeed.prototype.start = function () {
    var self = this, D = this.D;
    function feeds() { return self.legs.length === D.syms.length && self.legs.every(function (h) { return h && h.feed; }) ? self.legs.map(function (h) { return h.feed; }) : null; }
    function state() {
      var F = feeds(), bad = F.filter(function (f) { return f.state === 'error'; })[0]; function any(s) { return F.some(function (f) { return f.state === s; }); }
      if (bad) { self.state = 'error'; self.err = bad.err || 'nodata'; } else { self.err = null; self.state = F.every(function (f) { return f.state === 'live'; }) ? 'live' : any('snap') ? 'snap' : any('load') ? (self.bars.length ? self.state : 'load') : 'poll'; }
      self.tell('state');
    }
    function on(what) {
      if (self.dead) return; var F = feeds(); if (!F) return;
      if (what === 'state') return state();
      if (!F.every(function (f) { return f.bars.length; })) return;
      if (what === 'tick' && self.bars.length) {
        var last = self.bars[self.bars.length - 1], ts = F.map(function (f) { return f.bars[f.bars.length - 1].t; });
        if (!ts.every(function (t) { return t === ts[0]; })) return;             /* one market has opened a candle the others have not yet, or is closed */
        make(D, self.lists(last.t), self.tf, self.fine).forEach(function (b) {
          if (b.t < last.t) return; var isNew = b.t > last.t; if (isNew) self.bars.push(b); else self.bars[self.bars.length - 1] = b; last = b;
          self.at = Date.now(); self.tell('tick', { bar: b, isNew: isNew, closed: false });
        });
        return;
      }
      var before = self.bars.length; self.bars = make(D, self.lists(), self.tf, self.fine); self.at = Math.min.apply(null, F.map(function (f) { return f.at || Date.now(); })); self.full = F.some(function (f) { return f.full; }) && F.every(function (f) { return f.full || f.bars[0].t <= Math.max.apply(null, F.map(function (g) { return g.bars[0].t; })); });
      if (self.bars.length && self.state === 'load') state();
      self.tell(what === 'more' ? 'more' : 'reset', self.bars.length - before);
      /* few candles in common (a long candle built from hours, two young markets): the past is read on, a few times */
      if (self.bars.length < WANT && !self.full && self.fills < 8) { self.fills++; self.more(); }
    }
    var L = D.syms.map(function (s) { return P.feed(s, self.base, on); });
    if (!L.every(Boolean)) { L.forEach(function (h) { if (h) h.off(); }); this.state = 'error'; this.err = 'tf'; this.tell('state'); return; }
    this.legs = L; state(); on('reset');
  };
  RFeed.prototype.more = function () {
    var self = this, F = this.legs.map(function (h) { return h.feed; });
    if (this.busy || !F.length || !F.every(function (f) { return f.bars.length; })) return Promise.resolve(false);
    this.busy = true;
    /* the market whose history starts latest limits the chart: it is asked, with those that start together with it */
    var t = Math.max.apply(null, F.map(function (f) { return f.bars[0].t; })), ask = F.filter(function (f) { return f.bars[0].t === t; });
    if (ask.some(function (f) { return f.full; })) { this.busy = false; this.full = true; return Promise.resolve(false); }
    return Promise.all(ask.map(function (f) { return f.more ? f.more() : false; })).then(function (r) { self.busy = false; return r.some(Boolean); }, function () { self.busy = false; return false; });
  };
  RFeed.prototype.catchup = function () { };
  RFeed.prototype.stop = function () { this.dead = true; this.legs.forEach(function (h) { h.off(); }); delete RF[this.key]; };
  P.feed = function (sym, tfId, fn, ex) {
    if (!is(sym)) return feed0(sym, tfId, fn, ex);
    var tf = P.parseTF(tfId); if (!tf || tf.tick || !def(sym)) return null;
    var key = sym + '|' + tf.id, F = RF[key];
    if (!F) { F = RF[key] = new RFeed(sym, tf); F.start(); }
    clearTimeout(F.killT); F.subs.push(fn); F.refs++;
    if (F.bars.length) setTimeout(function () { if (F.subs.indexOf(fn) >= 0) fn('reset', F); }, 0);
    else if (F.state === 'error') setTimeout(function () { if (F.subs.indexOf(fn) >= 0) fn('state', F); }, 0);
    return { feed: F, off: function () { var i = F.subs.indexOf(fn); if (i < 0) return; F.subs.splice(i, 1); if (--F.refs <= 0) F.killT = setTimeout(function () { if (F.refs <= 0) F.stop(); }, 20000); } };
  };
  P.history = function (sym, tfId, s, e) {
    if (!is(sym)) return hist0(sym, tfId, s, e);
    var D = def(sym), tf = P.parseTF(tfId); if (!D || !tf) return Promise.reject(new Error('sym'));
    var base = baseTf(D, tf), a = base === tf.id ? s : Math.max(0, bucket(Math.floor(s / 1000), tf) * 1000);
    return Promise.all(D.syms.map(function (x) { return hist0(x, base, a, e); })).then(function (r) { var L = {}; D.syms.forEach(function (x, i) { L[x] = r[i]; }); return make(D, L, tf, base !== tf.id).filter(function (b) { return b.t * 1000 >= a; }); });
  };
  /* the first candle of a ratio is the first one of its youngest market */
  P.firstBars = function (sym, tfId) {
    if (!is(sym)) return first0(sym, tfId);
    var D = def(sym), tf = P.parseTF(tfId); if (!D || !tf) return Promise.reject(new Error('sym'));
    var base = baseTf(D, tf); return Promise.all(D.syms.map(function (x) { return first0(x, base); })).then(function (r) { var t = Math.max.apply(null, r.map(function (b) { return b.length ? b[0].t : 0; })) * 1000; return P.history(sym, tfId, t, Math.min(Date.now(), t + 1000 * tf.sec * 1000)); });
  };

  /* prices for the watchlist and the market lists: worked out from the prices of the legs (a list row was an empty «—») */
  var RW = [];
  function price(s) {
    var D = def(s), c = {}, o = {}, t = Infinity, kept = false; if (!D) return;
    if (!D.syms.every(function (x) { var k = P.tickers.d[x]; if (!k || !(k.c > 0)) return false; c[x] = k.c; o[x] = k.o > 0 ? k.o : k.c; t = Math.min(t, k.t || Date.now()); kept = kept || !!k.kept; return true; })) return;
    var a = val(D.ast, c), b = val(D.ast, o); if (!isFinite(a) || !isFinite(b)) return;
    P._tkPut(s, { c: a, o: b, h: Math.max(a, b), l: Math.min(a, b), q: 0, src: 'ratio', t: t, kept: kept });
  }
  P.tickers.on(function (x) { for (var i = 0; i < RW.length; i++) if (def(RW[i]).syms.indexOf(x) >= 0) price(RW[i]); });
  P.tickers.watch = function (list) {
    var rest = [], seen = {}; RW = [];
    function add(x) { if (!seen[x]) { seen[x] = 1; rest.push(x); } }
    (list || []).forEach(function (s) { if (!is(s)) return add(s); var D = def(s); if (D) { RW.push(s); D.syms.forEach(add); } });
    watch0(rest); RW.forEach(price);
  };

  /* ================================================================ from what is typed to a symbol of the page */
  var MK = null, HAVE = {}, ALIAS = { GOLD: 'FX_XAUUSD', XAU: 'FX_XAUUSD', SILVER: 'FX_XAGUSD', XAG: 'FX_XAGUSD', BTCDOM: 'GM_BTCD' }, WORD = {};
  if (markets0) P.markets = function () {
    return markets0.apply(P, arguments).then(function (m) {
      MK = [].concat(P.metals ? P.metals() : [], m.usdt || [], m.fx2 || [], m.gm || [], m.dom || [], m.xq || [], m.perp || [], m.ir || [], m.irt || [], m.fut || [], m.bs || [], m.loc || []); HAVE = {}; WORD = {}; MK.forEach(function (x) { HAVE[x] = 1; }); return m;
    });
  };
  function find(word) {
    var w = String(word).trim().toUpperCase().replace(/^[A-Z0-9_]+:/, ''), m, i;
    if (/[^A-Z0-9_. ]/.test(w)) {                                          /* a name in Persian, Kurdish or Arabic: the one market it names outright */
      if (WORD.hasOwnProperty(word)) return WORD[word]; var K = P.xkit, r = MK && K && K.app() && P.fsearch ? K.find(word, MK, 1) : [], I = r[0] && inst0(r[0]);
      return (WORD[word] = I && P.fsearch.score(word, P.fsearch.index([I.name && typeof I.name === 'object' ? [I.name.fa, I.name.ckb, I.name.ar].join(' ') : '', I.name && I.name.fa, I.name && I.name.ckb, I.name && I.name.ar], [])) >= 300 ? r[0] : null);
    }
    w = w.replace(/\s+/g, ''); if (ALIAS[w]) return ALIAS[w]; if (HAVE[w]) return w;
    if ((m = /^([A-Z0-9]+?)(?:USDT?)?\.P$/.exec(w))) return HAVE[m[1] + '_PERP'] ? m[1] + '_PERP' : null;
    var b = w.replace(/\./g, '');
    if ((m = /^([A-Z0-9]+)USDT$/.exec(b)) && HAVE[m[1]]) return m[1];
    for (i = 0; i < 3; i++) if (HAVE[['FX_', 'GM_', 'IR_'][i] + b]) return ['FX_', 'GM_', 'IR_'][i] + b;
    if ((m = /^([A-Z0-9]+)(BTC|ETH|BNB|IRT|IRR|TMN)$/.exec(b))) { var q = /^I|^T/.test(m[2]) ? 'IRT' : m[2]; if (HAVE[m[1] + '_' + q]) return m[1] + '_' + q; if (q === 'IRT' && HAVE['IR_' + m[1]]) return 'IR_' + m[1]; }
    if ((m = /^([A-Z0-9]+)USD$/.exec(b))) return HAVE[m[1] + '_BS'] ? m[1] + '_BS' : HAVE[m[1]] ? m[1] : null;
    return null;
  }
  P.exprSym = function (text) { var r = X.parse(text, find), s = enc(r.ast); if (r.ast.s) return r.ast.s; if (!def(s)) throw err('long'); return s; };
  /* the symbol search shows the chart of a typed formula as its first row, as TradingView's does */
  P.exprHits = function (text) { if (!/[/*×÷+−]|[A-Za-z0-9)]\s*-\s*[A-Za-z0-9(]/.test(text)) return []; try { var s = P.exprSym(text); return is(s) ? [s] : []; } catch (e) { return []; } };
  /* the short code of a symbol, as it is typed; the page's own name where the short one would mean another market */
  function code(x) { var I = inst0(x), c = I.kind === 'usdt' ? x + 'USDT' : I.kind === 'perp' ? I.base + 'USDT.P' : I.kind === 'xq' ? I.base + I.quote : x.replace(/^(FX|GM|IR)_/, ''); return find(c) === x ? c : x; }
  function write(sym) { var D = is(sym) ? def(sym) : { ast: { s: sym } }; return flat(D.ast).map(function (t) { return t.s ? code(t.s) : t.n != null ? String(t.n) : t.o === 'neg' ? '-' : t.o; }).join(''); }

  /* ================================================================ the dialog */
  var KEY = 'ek_pro_ratio', WIN = 90;
  function kept() { var o = P.store.get(KEY, null); return (o && Array.isArray(o.l) ? o.l : []).filter(function (s) { return typeof s === 'string' && !!def(s); }).slice(0, 8); }
  function used(s) { P.store.set(KEY, { l: [s].concat(kept().filter(function (x) { return x !== s; })).slice(0, 8) }); }
  var READY = [['ETH', 'BTC'], ['SOL', 'ETH'], ['BTC', 'FX_XAUUSD'], ['FX_XAUUSD', 'FX_XAGUSD'], ['BTC', 'GM_NDX'], ['GM_TOTAL3', 'GM_TOTAL'], ['FX_XAUUSD', 'GM_OIL'], ['GM_SPX', 'FX_XAUUSD'], ['IR_USDT', 'IR_USD'], ['IR_SEKEE', 'IR_GERAM18']];
  function dialog() {
    var K = P.xkit, A = K.app(); if (!A) return; var T = A.T, el = K.el, btn = K.btn, h = A.h;
    var cur0 = A.active().cfg.sym, sym = is(cur0) && def(cur0) ? cur0 : null, sub = null, dead = false, timer = 0, chart = null, F = null, bad = null;
    if (!sym) { var a0 = okLeg(cur0) ? cur0 : 'BTC'; sym = P.ratioSym(a0, a0 === 'BTC' ? 'ETH' : 'BTC', '/'); }
    var box = h('<div class="pm-rx"><p class="pm-note pm-rxn"></p><div class="pm-rx2"><div class="pm-rxl"><div class="pm-rxb"></div><div class="pm-rxf"><label></label><div class="pm-rxi"><input class="pm-in" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" dir="ltr" maxlength="160"><div class="pm-xkpl" role="listbox" hidden></div></div><div class="pm-rxk" role="group"></div><p class="pm-rxe" role="status"></p></div><div class="pm-rxc"></div></div><div class="pm-rxp"></div></div><details class="pm-xkh"><summary></summary></details><div class="pm-rxg"></div></div>');
    var $ = A.$, inp = $('input', box), list = $('.pm-xkpl', box), msg = $('.pm-rxe', box), pv = $('.pm-rxp', box), row = $('.pm-rxb', box), chips = $('.pm-rxc', box);
    $('.pm-rxn', box).textContent = T('rx_lead'); $('.pm-rxf label', box).textContent = T('rx_form'); inp.id = 'pm-rxin'; $('.pm-rxf label', box).htmlFor = 'pm-rxin'; inp.placeholder = 'BTCUSDT/ETHUSDT';
    /* the simple way: two symbols and what is done with them */
    function two() { var D = def(sym); return D && D.ast.o && D.ast.a.s && D.ast.b.s ? D.ast : null; }
    var opts = { list: K.markets, label: function (x) { return P.pair(x); } };
    var pA = K.picker(Object.assign({ cur: def(sym).syms[0], title: T('rx_a'), onpick: function () { from(); } }, opts)), pB = K.picker(Object.assign({ cur: def(sym).syms[1] || 'BTC', title: T('rx_b'), onpick: function () { from(); } }, opts)), op = (two() || { o: '/' }).o;
    var ops = K.chips([['/', '÷'], ['-', '−'], ['+', '+'], ['*', '×']], op, function (o) { op = o; from(); }, T('rx_op')), sw = btn('pm-btn sm pm-rxw', '⇄', function () { var a = pA.cur; pA.set(pB.cur); pB.set(a); from(); }); sw.title = T('rx_swap'); sw.setAttribute('aria-label', T('rx_swap'));
    ops.classList.add('pm-rxo'); [pA, sw, pB, ops].forEach(function (x) { row.appendChild(x); });
    function from() { put({ o: op, a: { s: pA.cur }, b: { s: pB.cur } }); }
    function put(ast) { var s = enc(ast); if (ast.a && ast.a.s && ast.a.s === (ast.b || {}).s) { bad = 'rx_eSame'; inp.value = code(ast.a.s) + ast.o + code(ast.b.s); return say(); } if (def(s)) set(s); }
    function set(s, typed) {
      sym = s; bad = null; if (!typed) inp.value = write(s); var t = two();
      if (t) { op = t.o; pA.set(t.a.s); pB.set(t.b.s); } [].forEach.call(ops.children, function (b) { var on = !!t && b.getAttribute('data-v') === op; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); say(); preview();
    }
    /* the formula: a suggestion list for the word being typed, the signs as buttons, and one line that says how it is read */
    function word() { var p = inp.selectionStart == null ? inp.value.length : inp.selectionStart, l = inp.value.slice(0, p).search(/[^+\-*/()×÷−]*$/), r = inp.value.slice(p).search(/[+\-*/()×÷−]/); return { a: l, b: r < 0 ? inp.value.length : p + r, w: inp.value.slice(l, r < 0 ? inp.value.length : p + r).trim() }; }
    var S = K.suggest(inp, list, function (q, paint) { paint(MK && q && !/^[\d.,\s]+$/.test(K.latin(q)) ? K.find(q, MK, 8) : []); list.hidden = !S.shown().length; }, { label: function (x) { return P.pair(x); }, onpick: function (x) { var w = word(); inp.value = inp.value.slice(0, w.a) + code(x) + inp.value.slice(w.b); list.hidden = true; inp.focus(); var c = w.a + code(x).length; inp.setSelectionRange(c, c); read(); }, onclose: function () { list.hidden = true; } });
    function hint() { var w = word().w; list.hidden = true; if (w && !(find(w) && w.length > 5)) S.draw(w); }
    function read() {
      var s; try { s = P.exprSym(inp.value); if (!is(s)) throw err('one'); } catch (e) { bad = ({ empty: 'rx_eEmpty', end: 'rx_eEnd', sym: MK ? 'rx_eSym' : 'loading', num: 'rx_eNum', many: 'rx_eMany', long: 'rx_eMany', one: 'rx_eOne' })[e.k] || 'rx_eSyn'; if (e.k === 'one' && is(sym) && /\D/.test(inp.value) && def(sym) && (function () { try { return X.parse(inp.value, find).ast.o; } catch (x) { return 0; } })()) bad = 'rx_eSame'; say(e.w); return; }
      set(s, true);
    }
    inp.oninput = function () { hint(); clearTimeout(timer); timer = setTimeout(read, 300); };
    inp.onkeydown = function (e) { if (S.key(e)) return; if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); read(); if (!bad) go(); } }; inp.onblur = function () { setTimeout(function () { list.hidden = true; }, 150); };
    [['÷', '/'], ['×', '*'], ['+', '+'], ['−', '-'], ['(', '('], [')', ')']].forEach(function (k) { var b = btn('pm-chip', k[0], function () { var p = inp.selectionStart == null ? inp.value.length : inp.selectionStart, q = inp.selectionEnd == null ? p : inp.selectionEnd; inp.value = inp.value.slice(0, p) + k[1] + inp.value.slice(q); inp.focus(); inp.setSelectionRange(p + 1, p + 1); inp.oninput(); }); b.dir = 'ltr'; b.onmousedown = function (e) { e.preventDefault(); }; $('.pm-rxk', box).appendChild(b); });
    var inv = btn('pm-chip', '1/x', function () { if (bad) return; var a = def(sym).ast; set(enc(a.o === '/' ? (a.a.n === 1 && a.b.s ? a : { o: '/', a: a.b, b: a.a }) : { o: '/', a: { n: 1 }, b: a })); }); inv.dir = 'ltr'; inv.title = T('rx_inv'); $('.pm-rxk', box).appendChild(inv);
    function say(w) {
      msg.classList.toggle('bad', !!bad); gob.disabled = !!bad; pv.classList.toggle('old', !!bad);
      if (bad) K.say(msg, bad, { w: w, n: MAXS }); else K.say(msg, 'rx_is', { s: P.pair(sym) });
    }
    function told(x) { var I = inst0(x), n = I && I.name; n = n && typeof n === 'object' ? n[A.LANG()] || n.en : ''; return n && n.length < 25 ? '\u2068' + n + '\u2069' : sh(x); }                 /* gold and the dollar by their names, a coin by its letters */
    /* ready pairs, of the symbols this page has, and the last ones opened */
    function pills() {
      chips.textContent = ''; var last = kept(), rd = READY.filter(function (p) { return HAVE[p[0]] && HAVE[p[1]]; }).map(function (p) { return P.ratioSym(p[0], p[1], '/'); }).filter(Boolean);
      [[last, 'rx_last'], [rd, 'rx_ready']].forEach(function (g) { if (!g[0].length) return; var r = el('div', 'pm-rxr'); r.appendChild(el('small', null, T(g[1]))); g[0].forEach(function (s) { var b = btn('pm-chip', label(def(s), told), function () { set(s); }); b.dir = 'ltr'; b.title = write(s); r.appendChild(b); }); chips.appendChild(r); });
    }
    /* the preview: a year of daily closes, live, and where the last one stands */
    pv.innerHTML = '<div class="pm-rxh"><b class="pm-num" dir="ltr"></b><span class="pm-num" dir="ltr"></span><i></i></div><div class="pm-rxv"></div><div class="pm-rxm"></div><div class="pm-xdc"></div><p class="pm-note"></p>';
    var note = $('.pm-note', pv), cards = $('.pm-xdc', pv);
    $('.pm-rxm', pv).appendChild(el('small', null, T('rx_win'))); $('.pm-rxm', pv).appendChild(K.chips([['30', '30'], ['90', '90'], ['365', '365']], String(WIN), function (v) { WIN = +v; paint(); }, T('rx_win')));
    function preview() {
      if (sub) sub.off(); sub = null; F = null; var s = sym; note.textContent = T('loading'); cards.textContent = ''; $('.pm-rxh b', pv).textContent = ''; $('.pm-rxh span', pv).textContent = ''; $('.pm-rxh i', pv).textContent = ''; if (chart) chart.set([], null);
      sub = P.feed(s, '1d', function (what, f) { if (dead || s !== sym) return; F = f; if (what === 'state' && f.state !== 'error') return; clearTimeout(preview.t); preview.t = setTimeout(paint, what === 'tick' ? 700 : 60); });
      if (!sub) note.textContent = T('rx_none');
    }
    function card(k, v, s, tip) { var c = el('div', 'pm-xc'); c.appendChild(el('small', null, T(k))); c.appendChild(K.ltr(v, 'pm-xkb1')); if (s) c.appendChild(s); if (tip) c.title = tip; cards.appendChild(c); }
    function line(key, a) { var i = el('i'); return K.say(i, key, a); }
    function paint() {
      if (dead || !F) return; var b = F.bars, D = def(sym), z = b[b.length - 1]; cards.textContent = '';
      if (!b.length) { K.say(note, F.state === 'error' ? 'rx_down' : F.state === 'load' ? 'loading' : 'rx_none'); if (F.state === 'error') note.appendChild(btn('pm-link pm-xkt', T('xk_again'), preview)); return; }
      var pr = P.precFor(sym, z.c), fmt = function (v) { return P.fmt(v, pr); }, y = b[b.length - 2];
      $('.pm-rxh b', pv).textContent = fmt(z.c); var ch = y && y.c > 0 && z.c > 0 ? (z.c / y.c - 1) * 100 : null, sp = $('.pm-rxh span', pv); sp.textContent = ch == null ? (y ? (z.c >= y.c ? '+' : '') + fmt(z.c - y.c) : '') : K.pct(ch); sp.className = 'pm-num ' + (y && z.c >= y.c ? 'up' : 'dn'); $('.pm-rxh i', pv).textContent = T('rx_day');
      if (!chart) chart = K.chart($('.pm-rxv', pv), { h: 190, legend: false, axis: 74, aria: T('xt_ratio'), yfmt: function (v) { return P.fmt(v, P.precFor(sym, Math.max(Math.abs(v), 1e-14))); }, xfmt: function (t) { return K.day(t); }, ticks: K.timeTicks });
      var n = Math.max(WIN, 90), L = b.slice(-n); chart.set([{ id: 'r', n: P.pair(sym), c: '#f7931a', k: 'line', gap: 6 * 86400, pts: L.map(function (x) { return [x.t, x.c]; }) }], L.length > 1 ? [L[0].t, L[L.length - 1].t] : null);
      var q = X.place(b, WIN);
      if (q) {
        card('rx_avg', fmt(q.avg), line('rx_range', { a: fmt(q.lo), b: fmt(q.hi) })); card('rx_z', q.z == null ? '—' : (q.z > 0 ? '+' : '') + q.z.toFixed(2), line('rx_zs')); card('rx_pc', q.pc.toFixed(0) + '%', line('rx_pcs', { p: q.pc.toFixed(0) + '%', n: q.n }));
      }
      var lg = F.legs || []; if (D.syms.length === 2 && lg.length === 2) { var c = F.base === '1d' || F.tf.id === '1d' ? X.corr(lg[0].feed.bars, lg[1].feed.bars, WIN) : null; if (c) card('rx_cor', (c.r > 0 ? '+' : '') + c.r.toFixed(2), line(c.r >= 0.7 ? 'rx_corHi' : c.r <= -0.3 ? 'rx_corNeg' : c.r < 0.3 ? 'rx_corLo' : 'rx_corMid', { n: c.n })); }
      var mixed = D.syms.map(function (s) { var I = inst0(s); return I.kind === 'fx2' ? 'fx' : I.kind === 'ir' ? 'ir' : I.kind === 'gm' && !I.dom ? 'gm' : 'c'; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).length > 1;
      K.say(note, mixed ? 'rx_mixed' : 'rx_fresh', { n: Math.min(b.length, WIN), d: K.day(b[0].t), t: K.day(z.t) });
    }
    var H = $('.pm-xkh', box); $('summary', H).textContent = T('rx_how'); ['rx_h1', 'rx_h2', 'rx_h3', 'rx_h4'].forEach(function (k) { H.appendChild(el('p', null, T(k))); });
    var gob = btn('pm-btn pri', T('rx_go'), go); $('.pm-rxg', box).appendChild(gob);
    function go() { if (bad || !def(sym)) return; used(sym); A.closeModal(); A.applySym(sym); }
    var m = A.modal(T('xt_ratio'), box, { wide: 1, nofocus: true, onclose: function () { dead = true; clearTimeout(timer); clearTimeout(preview.t); if (sub) sub.off(); if (chart) chart.destroy(); pA.close(); pB.close(); } });
    if (m) $('.pm-mbox', m).classList.add('pm-xwide');
    set(sym); pills(); P.markets().then(function () { if (!dead) { pills(); inp.value = write(sym); } }, function () { });
  }
  P.xtools = P.xtools || {};
  P.xtools.ratio = dialog;
  P._ratio = { def: def, find: find, write: write, enc: enc, baseTf: baseTf, feeds: RF };          /* for the tests */
})();
