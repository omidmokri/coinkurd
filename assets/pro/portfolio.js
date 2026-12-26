/* Author: Omid Dabbaghchi Mokri. entekhab.net — /market/ portfolio: what you bought and sold, valued at the page's prices.
   A portfolio is a list of transactions (buy, sell, deposit, withdraw, income, cost); everything on screen is worked out
   from them. It lives in this browser and, for a visitor who signed in, in their own account. Nothing else is sent
   anywhere and it never asks for an exchange key.
   The arithmetic is P.pf (pure functions, tests/test_pro_portfolio.js). The rules, in one place:
   - a sale takes what was bought first (FIFO), as TradingView does; or, when chosen, every sale is counted at the average
     cost of the whole position (env.how 'avg'); the average price on screen is that of what is still held;
   - the fee of a purchase is part of its cost, the fee of a sale is taken off what the sale brought;
   - nobody can sell more than they held at that moment, nor withdraw more cash than there was;
   - each amount is turned into the portfolio's currency at the rate of its own day; what is held now at the rate of now;
   - a market whose price or rate cannot be read is left out of every total, and named. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, M = P.pf = {};
  var KINDS = ['b', 's', 'd', 'w', 'i', 'c'], RANK = { d: 0, i: 1, b: 2, s: 3, c: 4, w: 5 }, EPS = 1e-9;
  M.KINDS = KINDS;
  function num(x) { x = +x; return isFinite(x) ? x : 0; }
  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }

  /* ================================================================ the book: reading, upgrading, writing */
  function fp(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36) + '.' + s.length.toString(36); }
  /* the same upgrade as assets/account/merge.js pfUp: an old row (coin, amount, average price) becomes an undated opening
     purchase whose id comes from its content, so two devices that upgrade one old copy get one book, not two */
  M.up = function (o) {
    var out = { X: {}, lists: [], v: 2 }; if (!isObj(o) || !Array.isArray(o.lists)) return out;
    if (isObj(o.X)) Object.keys(o.X).forEach(function (i) { var t = num(o.X[i]); if (t > 0) out.X[i] = t; });
    o.lists.forEach(function (l) {
      if (!isObj(l)) return;
      if (Array.isArray(l.tx) && l.id != null) { out.lists.push({ cur: String(l.cur || 'USDT'), id: String(l.id), n: String(l.n || ''), rows: Array.isArray(l.rows) ? l.rows : [], tx: l.tx.filter(function (x) { return isObj(x) && x.id != null; }), u: num(l.u) }); return; }
      if (!Array.isArray(l.rows)) return;
      var R = l.rows.filter(function (r) { return isObj(r) && typeof r.s === 'string' && num(r.q) > 0 && num(r.p) >= 0; }).map(function (r) { return { p: num(r.p), q: num(r.q), s: r.s }; }), id = 'm' + fp(String(l.n || '') + '|' + JSON.stringify(R));
      out.lists.push({ cur: 'USDT', id: id, n: String(l.n || ''), rows: R, tx: R.map(function (r, i) { return { id: 'o' + fp(id + i), k: 'b', o: 1, p: r.p, q: r.q, s: r.s, t: 0, u: 0 }; }), u: 0 });
    });
    return out;
  };
  /* one transaction, checked; keys in alphabetical order, empty ones left out (the account compares the text) */
  M.clean = function (x, symRe) {
    if (!isObj(x) || KINDS.indexOf(x.k) < 0 || !(num(x.q) > 0) || num(x.t) < 0) return null;
    var tr = x.k === 'b' || x.k === 's', r = {};
    if (tr && (typeof x.s !== 'string' || (symRe && !symRe.test(x.s)) || !(num(x.p) >= 0))) return null;
    if (!tr) r.c = /^[A-Z]{3,5}$/.test(x.c || '') ? x.c : 'USDT';
    if (tr && num(x.f) > 0) r.f = num(x.f);
    r.id = String(x.id).slice(0, 40); r.k = x.k; if (x.n) r.n = String(x.n).slice(0, 128); if (x.o) r.o = 1;
    if (tr) r.p = num(x.p); r.q = num(x.q); if (tr || (x.k === 'i' && typeof x.s === 'string' && (!symRe || symRe.test(x.s)))) r.s = x.s; r.t = Math.floor(num(x.t)); r.u = num(x.u);
    return r;
  };
  M.order = function (a, b) { return num(a.t) - num(b.t) || RANK[a.k] - RANK[b.k] || (String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0); };

  /* ================================================================ the ledger
     env: { base: currency code, rate(code, t) → USDT for one unit of that currency at time t (seconds; 0 = now) or null,
            quote(symbol) → the currency its price is in, how: 'avg' = average cost, else first in first out }                                                        */
  function Book(env) { this.env = env; this.pos = {}; this.cash = {}; this.tracked = false; this.real = 0; this.income = 0; this.cost = 0; this.bought = 0; this.err = null; this.lost = {}; }
  Book.prototype.cv = function (v, from, to, t) {
    if (!v) return 0; if (from === to) return v;
    var a = this.env.rate(from, t), b = this.env.rate(to, t); return a > 0 && b > 0 ? v * a / b : NaN;
  };
  Book.prototype.total = function (t) { var s = 0, me = this; Object.keys(this.cash).forEach(function (c) { s += me.cv(me.cash[c], c, me.env.base, t); }); return s; };
  /* cash out: first the pocket of that currency, then the other pockets at that day's rate. Returns what is missing, in
     that currency: money that came from outside without a deposit being written down */
  Book.prototype.spend = function (c, v, t) {
    var me = this, have = this.cash[c] || 0, take = Math.min(have, v); this.cash[c] = have - take; v -= take;
    Object.keys(this.cash).sort().forEach(function (k) {
      if (!(v > 0) || !(me.cash[k] > 0) || k === c) return; var w = me.cv(me.cash[k], k, c, t); if (!(w > 0)) return;
      var u = Math.min(w, v); me.cash[k] *= 1 - u / w; v -= u;
    });
    Object.keys(this.cash).forEach(function (k) { if (Math.abs(me.cash[k]) < 1e-12) delete me.cash[k]; });
    return v > 1e-12 ? v : 0;
  };
  Book.prototype.earn = function (c, v) { this.cash[c] = (this.cash[c] || 0) + v; };
  /* what a sale of q takes out of the purchases, the oldest first; returns what those had cost */
  function first(lots, q) {
    var out = { cost: 0, costB: 0 };
    while (q > 0 && lots.length) {
      var l = lots[0], k = q >= l.q * (1 - EPS) ? 1 : q / l.q; out.cost += l.cost * k; out.costB += l.costB * k; q -= l.q * k;
      if (k === 1) lots.shift(); else { l.q *= 1 - k; l.cost *= 1 - k; l.costB *= 1 - k; }
    }
    return out;
  }
  /* one transaction; returns { flow: money from outside in the portfolio's currency (+ in, − out), real: realised profit } or
     null when it cannot be (this.err says why) */
  Book.prototype.add = function (x) {
    var B = this.env.base, t = x.t, out = { flow: 0, real: 0 }, r;
    if (x.k === 'b' || x.k === 's') {
      var Q = this.env.quote(x.s) || 'USDT', o = this.pos[x.s] || (this.pos[x.s] = { q: 0, cost: 0, costB: 0, real: 0, realB: 0, inB: 0, quote: Q, n: 0, lots: [] }), f = num(x.f); o.n++;
      if (x.k === 'b') {
        var a = x.q * x.p + f; r = this.cv(a, Q, B, t); o.q += x.q; o.lots.push({ q: x.q, cost: a, costB: r }); o.cost += a; o.costB += r; o.inB += r; if (isFinite(r)) this.bought += r;
        out.flow = this.tracked ? this.cv(this.spend(Q, a, t), Q, B, t) : r; out.amt = r;
      } else {
        if (x.q > o.q * (1 + EPS)) { this.err = { why: 'over', x: x, held: o.q }; o.n--; return null; }
        var k = Math.min(1, x.q / o.q), got = x.q * x.p - f, gb = this.cv(got, Q, B, t), was = 1 - k < EPS ? { cost: o.cost, costB: o.costB } : this.env.how === 'avg' ? { cost: o.cost * k, costB: o.costB * k } : first(o.lots, x.q), re = got - was.cost, rb = gb - was.costB;
        o.real += re; o.realB += rb; if (isFinite(rb)) this.real += rb; o.q -= x.q;
        if (1 - k < EPS) { o.q = o.cost = o.costB = 0; o.lots = []; }
        else if (this.env.how === 'avg') { o.cost *= 1 - k; o.costB *= 1 - k; }
        else { o.cost = o.costB = 0; o.lots.forEach(function (l) { o.cost += l.cost; o.costB += l.costB; }); }      /* added up anew: a purchase without a rate no longer spoils the rest once it is sold */
        if (this.tracked) this.earn(Q, got); else out.flow = -gb; out.amt = gb; out.real = rb; out.realQ = re;
      }
      return out;
    }
    r = this.cv(x.q, x.c, B, t);
    if (x.k === 'd') { this.earn(x.c, x.q); out.flow = r; }
    else if (x.k === 'i') { this.income += isFinite(r) ? r : 0; if (this.tracked) this.earn(x.c, x.q); else out.flow = -r; out.real = r; }
    else if (x.k === 'w') {
      var have = this.total(t), need = r; if (need > have * (1 + EPS) + 1e-9) { this.err = { why: 'cash', x: x, held: this.cv(have, B, x.c, t) }; return null; }
      this.spend(x.c, x.q, t); out.flow = -r;
    } else if (x.k === 'c') { this.cost += isFinite(r) ? r : 0; out.real = -r; out.flow = this.tracked ? this.cv(this.spend(x.c, x.q, t), x.c, B, t) : r; }
    return out;
  };
  /* cash is followed as soon as one deposit or withdrawal is written down; without any, purchases simply come from outside */
  function start(tx, env) { var b = new Book(env); b.tracked = tx.some(function (x) { return x.k === 'd' || x.k === 'w'; }); return b; }
  M.run = function (tx, env, each) {
    tx = tx.slice().sort(M.order); var b = start(tx, env);
    for (var i = 0; i < tx.length; i++) { var r = b.add(tx[i]); if (!r) return b; if (each) each(tx[i], r, b); }
    return b;
  };
  /* what is held now. px(symbol) → { c: price, o: the day's first price, t: when it was made (ms) } or null */
  M.holdings = function (tx, env, px, now) {
    var b = M.run(tx, env), rows = [], T = { val: 0, cost: 0, un: 0, day: 0, dayBase: 0, real: b.real, income: b.income, costs: b.cost, bought: b.bought, cash: 0, left: [] }, S = tx.slice().sort(M.order);
    Object.keys(b.pos).forEach(function (s) {
      var o = b.pos[s], k = px(s), c = k ? num(k.c) : 0, fx = b.cv(1, o.quote, env.base, 0), r = { s: s, quote: o.quote, q: o.q, avg: o.q > 0 ? o.cost / o.q : NaN, cost: o.cost, costB: o.costB, real: o.realB, inB: o.inB, px: c > 0 ? c : NaN, t: k && k.t };
      r.val = o.q > 0 ? (c > 0 && fx > 0 ? o.q * c * fx : NaN) : 0; r.un = o.q > 0 ? r.val - o.costB : 0; r.unQ = o.q > 0 ? o.q * c - o.cost : 0;
      /* the day: what was held when the day opened times the day's move, and today's own trades from their own price */
      var op = k ? num(k.o) : 0, d0 = Math.floor(Math.min(k && k.t > 0 ? k.t : now, now) / 864e5) * 86400, q0 = o.q, flow = 0;
      if (op > 0 && c > 0) {
        S.forEach(function (x) { if (x.s !== s || !(x.t >= d0) || !x.t) return; if (x.k === 'b') { q0 -= x.q; flow -= x.q * x.p + num(x.f); } else if (x.k === 's') { q0 += x.q; flow += x.q * x.p - num(x.f); } });
        r.day = (o.q * c - q0 * op + flow) * fx; r.dayBase = (q0 * op - Math.min(0, flow)) * fx; r.dayP = r.dayBase > 0 ? r.day / r.dayBase * 100 : NaN; r.chg = (c / op - 1) * 100;
      } else r.day = r.dayBase = r.dayP = r.chg = NaN;
      if (o.q > 0) {
        if (isFinite(r.val) && isFinite(r.costB)) { T.val += r.val; T.cost += r.costB; T.un += r.un; if (isFinite(r.day)) { T.day += r.day; T.dayBase += r.dayBase; } }
        else { r.out = c > 0 ? 'rate' : 'price'; T.left.push(s); }
      }
      rows.push(r);
    });
    var pock = Object.keys(b.cash).filter(function (c) { return b.cash[c] > 1e-9; }).map(function (c) { var v = b.cv(b.cash[c], c, env.base, 0); if (isFinite(v)) T.cash += v; else T.left.push(c); return { c: c, q: b.cash[c], val: v }; });
    T.hold = T.val; T.val += T.cash; rows.forEach(function (r) { r.share = T.val > 0 && r.q > 0 && !r.out ? r.val / T.val * 100 : NaN; }); pock.forEach(function (p) { p.share = T.val > 0 ? p.val / T.val * 100 : NaN; });
    if (T.left.length && !(T.val > 0)) T.val = T.un = T.day = NaN;                              /* nothing could be read: no figure, not a zero */
    T.gain = T.un + T.real + T.income - T.costs; T.err = b.err;
    return { rows: rows, cash: pock, T: T, tracked: b.tracked, book: b };
  };
  /* the first transaction that cannot be (a sale of more than was held, a withdrawal of more than there was), or null */
  M.check = function (tx, env) { return M.run(tx, env).err; };

  /* ================================================================ the portfolio over time
     close(symbol, day) → the last known close at the end of that day (days since 1970, UTC) or null.
     One point a day: v value, m money put in so far, r the time-weighted return since the start (deposits and purchases
     from outside do not count as profit). An undated opening purchase stands from the first dated day, at that day's price. */
  M.series = function (tx, env, close, today) {
    var S = tx.slice().sort(M.order), dated = S.filter(function (x) { return x.t > 0; }); if (!dated.length) return [];
    var d = Math.floor(dated[0].t / 86400), b = start(S, env), i = 0, out = [], prev = 0, idx = 1, put = 0, lost = {};
    for (; d <= today; d++) {
      var end = Math.min((d + 1) * 86400 - 1, env.now || Infinity), inn = 0, ex = 0, val = 0;
      while (i < S.length && S[i].t < (d + 1) * 86400) {
        var x = S[i++], r = b.add(x); if (!r) return out; var f = isFinite(r.flow) ? r.flow : 0;
        put += f; if (!x.t && x.k === 'b') { var c0 = close(x.s, d); if (c0 > 0) f = b.cv(x.q * c0, env.quote(x.s) || 'USDT', env.base, end) || 0; }
        if (f > 0) inn += f; else ex -= f;
      }
      Object.keys(b.pos).forEach(function (s) { var o = b.pos[s]; if (!(o.q > 0)) return; var c = close(s, d), v = c > 0 ? b.cv(o.q * c, o.quote, env.base, end) : NaN; if (!isFinite(v)) { v = isFinite(o.costB) ? o.costB : 0; lost[s] = 1; } val += v; });   /* no price that day: at cost */
      val += b.total(end) || 0;
      if (prev + inn > 0) idx *= (val + ex) / (prev + inn);
      out.push({ d: d, v: val, m: put, r: (idx - 1) * 100 }); prev = val;
    }
    out.lost = Object.keys(lost); return out;
  };
  /* a stretch of the series on its own: its return from 0, the benchmark beside it, the deepest fall */
  M.stretch = function (ser, from, bench) {
    var L = ser.filter(function (p) { return p.d >= from; }); if (!L.length) return null;
    /* the return counts from the close before the first day shown (from the money itself when the portfolio starts there) */
    var bf = ser[ser.length - L.length - 1], r0 = 1 + (bf ? bf.r : 0) / 100, b0 = bench ? bench(L[0].d - 1) || bench(L[0].d) : null, pk = 1, dd = 0, best = null, worst = null, was = 1;
    var pts = L.map(function (p) { var g = (1 + p.r / 100) / r0, k = (g / was - 1) * 100; was = g; if (!best || k > best.v) best = { v: k, d: p.d }; if (!worst || k < worst.v) worst = { v: k, d: p.d }; pk = Math.max(pk, g); dd = Math.min(dd, g / pk - 1); var c = bench ? bench(p.d) : null; return { d: p.d, v: p.v, m: p.m, r: (g - 1) * 100, b: c > 0 && b0 > 0 ? (c / b0 - 1) * 100 : null }; });
    var e = pts[pts.length - 1]; return { pts: pts, ret: e.r, bench: e.b, dd: dd * 100, best: best, worst: worst };
  };

  /* ================================================================ CSV
     TradingView's own columns: Symbol, Side, Qty, Fill Price, Commission, Closing Time (cash rows: symbol $CASH). Ours are
     the same six, and three more so that a file made here opens here again without a loss. */
  M.csvRows = function (text) {
    var s = String(text).replace(/^\uFEFF/, ''), hd = s.split(/\r?\n/)[0] || '', sep = [',', ';', '\t'].map(function (c) { return [hd.split(c).length, c]; }).sort(function (a, b) { return b[0] - a[0]; })[0][1], out = [], row = [], cur = '', q = false, line = 1, at = 1;
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else { if (c === '\n') line++; cur += c; } }
      else if (c === '"' && !cur) q = true; else if (c === sep) { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur.replace(/\r$/, '')); if (row.some(function (v) { return v.trim(); })) out.push({ n: at, v: row }); row = []; cur = ''; line++; at = line; }
      else cur += c;
    }
    row.push(cur); if (row.some(function (v) { return v.trim(); })) out.push({ n: at, v: row }); return out;
  };
  var HEAD = { symbol: 's', ticker: 's', side: 'k', type: 'k', qty: 'q', quantity: 'q', amount: 'q', fillprice: 'p', price: 'p', avgprice: 'p', commission: 'f', fee: 'f', closingtime: 't', time: 't', date: 't', status: 'st', note: 'n', notes: 'n', currency: 'c', opening: 'o' };
  var SIDE = { buy: 'b', sell: 's', deposit: 'd', withdrawal: 'w', withdraw: 'w', income: 'i', dividend: 'i', reward: 'b', taxesandfees: 'c', cost: 'c', fee: 'c' };
  function digits(v) { return String(v).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/٫/g, '.').replace(/−/g, '-'); }
  M.num = function (v) { v = digits(v).replace(/[,٬\s\u200e\u200f]/g, ''); return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(v) ? +v : NaN; };
  /* find(text) → { s: symbol } | null; opts.base: the portfolio's currency; returns { tx, bad: [{ n: line, why, w }] } */
  M.fromCSV = function (text, find, opts) {
    var R = M.csvRows(text), out = { tx: [], bad: [] }; if (R.length < 1) { out.bad.push({ n: 1, why: 'empty' }); return out; }
    var H = R[0].v.map(function (h) { return HEAD[h.toLowerCase().replace(/[^a-z]/g, '')] || ''; });
    if (H.indexOf('s') < 0 || H.indexOf('q') < 0) { out.bad.push({ n: 1, why: 'head' }); return out; }
    R.slice(1, 5001).forEach(function (r) {
      var o = {}; H.forEach(function (k, i) { if (k && o[k] == null) o[k] = (r.v[i] || '').trim(); });
      function no(why, w) { out.bad.push({ n: r.n, why: why, w: String(w == null ? '' : w).slice(0, 40) }); }
      if (o.st && !/^filled$/i.test(o.st)) return no('status', o.st);
      var sd = (o.k || 'buy').toLowerCase().replace(/[^a-z]/g, ''), k = SIDE[sd], q = M.num(o.q || ''), p = o.p ? M.num(o.p) : sd === 'reward' ? 0 : NaN, f = o.f ? M.num(o.f) : 0, t = 0;
      if (!k) return no('side', o.k); if (!(q > 0)) return no('qty', o.q); if (!(f >= 0)) return no('fee', o.f);
      var x = { id: '', k: k, q: q, u: 0 };
      if (o.t) { var m = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d))?(?:\.\d+)?(Z)?)?$/.exec(digits(o.t)); if (!m) return no('time', o.t); t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] || 0, +m[5] || 0, +m[6] || 0) / 1000; if (!(t > 0) || new Date(t * 1000).getUTCDate() !== +m[3] || +m[2] > 12) return no('time', o.t); if (m[4] && !m[7] && opts.off) t -= opts.off(t); if (t > opts.now + 86400) return no('future', o.t); }
      else if (!o.o && o.t != null && H.indexOf('t') >= 0) return no('time', '');
      x.t = t; if (!t) x.o = 1; if (o.n) x.n = o.n.replace(/^'(?=[=+\-@])/, '').slice(0, 128);
      if (k === 'b' || k === 's') {
        var g = find(o.s || ''); if (!g) return no('sym', o.s); if (!(p >= 0)) return no('price', o.p); x.s = g; x.p = p; x.f = f;
      } else { var cc = (o.c || o.s || '').toUpperCase(); if (sd === 'dividend') { var gs = find(o.s || ''); if (!gs) return no('sym', o.s); x.s = gs; x.c = opts.quote(gs); } else x.c = /^[A-Z]{3,5}$/.test(cc) ? cc : opts.base; if (!opts.cur(x.c)) return no('cur', x.c); }
      out.tx.push(x);
    });
    return out;
  };
  /* tv(symbol) → TradingView's name of a market, or '' */
  M.toCSV = function (tx, tv, own, stamp, base) {
    var NAME = { b: 'buy', s: 'sell', d: 'deposit', w: 'withdrawal', i: 'income', c: 'taxes and fees' };
    function cell(v) { v = String(v == null ? '' : v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    function safe(v) { return /^[=+\-@]/.test(v) ? "'" + v : v; }                                        /* a note is never run as a formula */
    var L = [own ? 'Symbol,Side,Qty,Fill Price,Commission,Closing Time,Currency,Opening,Note' : 'Symbol,Side,Qty,Fill Price,Commission,Closing Time'];
    tx.slice().sort(M.order).forEach(function (x) {
      var tr = x.k === 'b' || x.k === 's', r = [tr ? (own ? x.s : tv(x.s) || x.s) : own ? (x.k === 'i' && x.s) || '$CASH' : x.c === base ? '$CASH' : x.c, own && x.k === 'i' && x.s ? 'dividend' : NAME[x.k], x.q, tr ? x.p : '', tr && x.f ? x.f : '', x.t ? stamp(x.t) : own ? '' : stamp(0)];
      if (own) r.push(tr ? '' : x.c, x.t ? '' : 1, safe(x.n || '')); L.push(r.map(cell).join(','));
    });
    return '\uFEFF' + L.join('\r\n') + '\r\n';
  };

  /* ================================================================ the tool */
  var A = P.app; if (!A) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$, S = P.store, KEY = 'ek_pro_pf', VKEY = 'ek_pro_pfv', KEPT = 'ek_pro_pf_cache';
  var COLS = ['#f7931a', '#38bdf8', '#34d399', '#a78bfa', '#f472b6', '#facc15', '#ff5a4d', '#22d3ee', '#a3e635', '#94a3b8'];
  function nowS() { return Math.floor(Date.now() / 1000); }

  /* ---- the saved book. It is read again before every change, so another tab's or the account's newer copy is never overwritten */
  function load() {
    var raw = S.get(KEY, null), B = M.up(raw), was = raw && !raw.v && S.get(KEPT, null);
    if (was && was.v === 2) {                           /* a tab still open on the old version wrote only what is held: the transactions come back from the copy */
      var K = M.up(was); B.lists.forEach(function (l) { if (!K.lists.some(function (m) { return m.id === l.id || (m.n === l.n && JSON.stringify(m.rows) === JSON.stringify(l.rows)); })) K.lists.push(l); }); B = K;
    }
    B.lists.forEach(function (l) { var ids = {}; l.n = l.n.replace(/[<>]/g, '').slice(0, 40); if (!curOk(l.cur)) l.cur = 'USDT'; l.tx = l.tx.map(function (x) { return M.clean(x, A.SYM_RE); }).filter(function (x) { if (!x || ids[x.id]) return false; ids[x.id] = 1; return true; }); });
    if (!B.lists.length) B.lists.push({ cur: homeCur(), id: B.X.main ? 'l' + P.uid() : 'main', n: '', rows: [], tx: [], u: 0 });
    return B;
  }
  function store(B) {
    B.lists.forEach(function (l) {                      /* rows: what is held, for a page that knows only the old shape */
      l.tx.sort(function (a, b) { return a.t - b.t || (a.id < b.id ? -1 : 1); }); var b = M.run(l.tx, { base: 'USDT', rate: function () { return 1; }, quote: quote });
      l.rows = Object.keys(b.pos).filter(function (s) { return b.pos[s].q > 0; }).map(function (s) { return { p: +(b.pos[s].cost / b.pos[s].q).toPrecision(12), q: +b.pos[s].q.toPrecision(12), s: s }; });
    });
    var X = {}; Object.keys(B.X).sort().forEach(function (i) { if (B.X[i] > Date.now() - 120 * 864e5) X[i] = B.X[i]; });
    var o = { X: X, cur: 0, lists: B.lists.slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; }).map(function (l) { return { cur: l.cur, id: l.id, n: l.n, rows: l.rows, tx: l.tx, u: l.u }; }), v: 2 };
    var ok = S.set(KEY, o); S.set(KEPT, o); if (ok === false) A.toast(T('pf_full')); else if (JSON.stringify(o).length > 99000) A.toast(T('pf_big'));
  }
  var UNDO = [], PF = null;
  function change(fn, say) {
    PF = load(); var was = JSON.stringify(PF); fn(PF); if (JSON.stringify(PF) === was) return;
    store(PF); keepV(); UNDO.push(was); if (UNDO.length > 30) UNDO.shift(); PF = load(); demand();
    if (say) A.toast(say, '', { label: T('undo'), act: undo }); redraw();
  }
  function undo() {
    if (!UNDO.length) return; var was = JSON.parse(UNDO.pop()), B = load(), t = Date.now(), have = {}, L = {};
    Object.keys(B.X).forEach(function (i) { t = Math.max(t, B.X[i] + 1); });
    B.lists.forEach(function (l) { L[l.id] = l; l.tx.forEach(function (x) { have[x.id] = JSON.stringify(x); }); });
    var keep = {}; was.lists.forEach(function (l) { keep[l.id] = 1; var c = L[l.id]; if (!c || c.n !== l.n || c.cur !== l.cur) l.u = t; l.tx.forEach(function (x) { keep[x.id] = 1; if (have[x.id] !== JSON.stringify(x)) x.u = t; }); });
    B.lists.forEach(function (l) { if (!keep[l.id]) B.X[l.id] = t; else l.tx.forEach(function (x) { if (!keep[x.id]) B.X[x.id] = t; }); });
    Object.keys(keep).forEach(function (i) { delete B.X[i]; }); store({ X: B.X, lists: was.lists }); PF = load(); demand(); A.toast(T('pf_undone')); redraw();
  }

  /* ---- what is looked at (the list, the tab, the chart's range), apart from the book itself */
  var V = S.get(VKEY, {}); if (!isObj(V)) V = {};
  function keepV() { S.set(VKEY, { b: V.b, g: V.g, how: V.how === 'avg' ? 'avg' : '', l: V.l, m: V.m, r: V.r, sold: V.sold ? 1 : 0, so: V.so, tab: V.tab }); }
  function list() { return PF.lists.filter(function (l) { return l.id === V.l; })[0] || PF.lists[0]; }
  function nameOf(l) { return l.n || T('pfName', { n: PF.lists.indexOf(l) + 1 }); }

  /* ---- markets, currencies, prices */
  function inst(s) { return P.inst(s) || null; }
  function quote(s) { var I = inst(s); return I && /^[A-Z]{3,5}$/.test(I.quote || '') ? I.quote : 'USDT'; }
  /* only what can be owned: an index, a ratio, a bubble or a leveraged contract is not */
  function can(s) { var I = inst(s); return !!I && (/^(usdt|xq|irt|fiat|fxr|bs|fx2)$/.test(I.kind) || (I.kind === 'ir' && I.base !== 'BUBBLE') || (I.kind === 'gm' && (I.grp === 'stock' || I.grp === 'commodity'))); }
  function group(s) { var I = inst(s) || {}, k = I.kind, g = I.grp || ''; return (k === 'fx2' && I.metal) || /gold|coin|silver/.test(g) || /^(PAXG|XAUT)$/.test(I.base) ? 'gold' : k === 'fx2' || k === 'fxr' || g === 'fx' || /^(USDT|USDC|DAI|FDUSD|TUSD|USD1)$/.test(I.base) ? 'fx' : g === 'stock' ? 'stock' : k === 'gm' ? 'cmd' : 'coin'; }
  function curOk(c) { return c === 'USDT' || c === 'USD' || c === 'IRT' || curs().indexOf(c) >= 0; }
  var CL = null;
  function curs() { if (CL) return CL; var o = {}; Object.keys(P.CCCUR || {}).forEach(function (k) { o[P.CCCUR[k]] = 1; }); ['USDT', 'USD', 'IRR'].forEach(function (k) { delete o[k]; }); o.IRT = 1; return (CL = Object.keys(o).sort()); }
  function homeCur() { var c = P.fx ? P.fx.cur() : 'USD'; return c === 'USD' ? 'USDT' : c === 'USN' ? 'USD' : c; }              /* the page's own code: USD is its plain tether pairs, USN the real dollar */
  function cl(c) { return c === 'IRT' ? T('toman') : c; }
  function cName(c) { return c === 'USDT' ? 'USDT · Tether' : c === 'IRT' ? P.fx.name('IRT') : c + ' · ' + P.fx.name(c === 'USD' ? 'USN' : c); }
  /* USDT for one unit of a currency at a time (0: now) */
  function rate(c, t) {
    if (c === 'USDT') return 1;
    if (c === 'BTC' || c === 'ETH' || c === 'BNB') { if (t) { var v = closeOf(c, Math.floor(t / 86400)); if (v > 0) return v; if (HIST[c] || t < nowS() - 172800) return null; } var k = P.tickers.d[c]; return k && k.c > 0 ? k.c : null; }
    var R = P.quoteRate && P.quoteRate(c), r = R ? R.at(t || Date.now() / 1000) : null; return r > 0 ? 1 / r : null;
  }
  /* the currencies, for the risk centre too */
  P.money = { rate: rate, quote: quote, name: cName, label: cl, list: function (first) { var top = ['USDT', 'USD', 'IRT', homeCur(), 'EUR'].concat(first || []).filter(function (x, i, a) { return a.indexOf(x) === i; }); return top.concat(curs().filter(function (x) { return top.indexOf(x) < 0; })); },
    load: function (c) { if (c === 'USDT') return Promise.resolve(true); if (/^(BTC|ETH|BNB)$/.test(c)) return Promise.resolve(!!rate(c, 0)); return P.quoteRate ? P.quoteRate(c).load().then(function () { return true; }) : Promise.reject(new Error('no rate')); } };
  function env(l) { return { base: l.cur, rate: rate, quote: quote, now: nowS(), how: V.how }; }
  /* the price of now; when no list has one, the last daily close, with its own age */
  function tick(s) {
    var k = P.tickers.d[s]; if (k && k.c > 0) return k; var L = HIST[s] && HIST[s].a, n = L ? L.length : 0; if (!n || L[n - 1][0] < nowS() / 86400 - 12) return null;
    return { c: L[n - 1][1], o: n > 1 ? L[n - 2][1] : L[n - 1][1], t: Math.min(Date.now(), (L[n - 1][0] + 1) * 864e5) };
  }
  function px(s) { var k = tick(s); return k ? { c: k.c, o: k.o, t: k.t } : null; }
  function symsOf(l) { var o = {}; l.tx.forEach(function (x) { if (x.s) o[x.s] = 1; }); return Object.keys(o); }
  /* the currencies a list needs, each read once and kept fresh while the tool is open */
  var USED = {}, RATEBAD = {};
  function rates(on) {
    var want = {}; if (on) { want[list().cur] = 1; symsOf(list()).forEach(function (s) { want[quote(s)] = 1; }); list().tx.forEach(function (x) { if (x.c) want[x.c] = 1; }); if (F && F.c) want[F.c] = 1; if (F && F.s) want[quote(F.s)] = 1; }
    ['USDT', 'BTC', 'ETH', 'BNB'].forEach(function (c) { delete want[c]; });
    Object.keys(USED).forEach(function (c) { if (want[c]) return; var R = P.quoteRate(c), i = R.subs.indexOf(USED[c]); if (i >= 0) R.subs.splice(i, 1); R.use(false); delete USED[c]; });
    Object.keys(want).forEach(function (c) {
      if (USED[c]) return; var R = P.quoteRate(c); USED[c] = function () { delete RATEBAD[c]; soon(); }; R.subs.push(USED[c]); R.use(true);
      R.load().then(function () { delete RATEBAD[c]; full(); }, function () { RATEBAD[c] = 1; full(); });
    });
  }
  function demand() {
    if (!P.want) return; if (!OPEN) { P.want('pf', []); rates(false); return; }
    var o = {}; symsOf(list()).forEach(function (s) { o[s] = 1; var q = quote(s); if (/^(BTC|ETH|BNB)$/.test(q)) o[q] = 1; }); if (F && F.s) o[F.s] = 1; P.want('pf', Object.keys(o)); rates(true);
  }

  /* ---- daily closes of a market, back to the day they are needed from */
  var HIST = {};
  function dayOf(t) { return Math.floor((t + 43200) / 86400); }                          /* the forex day opens the evening before, Tehran's day three and a half hours before */
  function closeOf(s, d) { var H = HIST[s], a = H && H.a; if (!a || !a.length || d < a[0][0]) return null; var lo = 0, hi = a.length - 1; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (a[m][0] <= d) lo = m; else hi = m - 1; } return a[lo][1]; }
  function viaFeed(s, from) {                                                             /* forex, gold and silver, and any market whose history has no other door */
    return new Promise(function (ok, no) {
      var H = null, end = false, t = setTimeout(function () { fin(new Error('slow')); }, 30000), busy = false;
      function fin(e, b) { if (end) return; end = true; clearTimeout(t); setTimeout(function () { if (H) H.off(); }, 0); if (e) no(e); else ok(b); }
      function step(k, f) {
        f = f || (H && H.feed); if (end || busy || !f) return; if (f.state === 'error') return fin(new Error(f.err || 'nodata')); if (!f.bars.length || f.state === 'load') return;
        if (f.bars[0].t <= from || !f.more) return fin(null, f.bars.slice());
        busy = true; Promise.resolve(f.more()).then(function (m) { busy = false; if (m) step('', f); else fin(null, f.bars.slice()); }, function () { fin(null, f.bars.slice()); });
      }
      H = P.feed(s, '1d', step); if (!H) return fin(new Error('no feed')); setTimeout(step, 50);
    });
  }
  function hist(s, from) {
    var H = HIST[s]; if (H && H.from <= from && (H.p || H.a) && Date.now() - H.at < 6e5) return H.p || Promise.resolve();
    var I = inst(s) || {}, old = H && H.a, a = (from - 3 * 86400) * 1000, z = Date.now(), days = Math.ceil((z - a) / 864e5) + 3, q;
    if (I.kind === 'usdt' && P.storeRows) q = P.storeRows(s, '1d', days, null).then(function (r) { if (!r.rows.length || r.last < z / 1000 - 3 * 86400) throw new Error('old'); return r.rows; }).catch(function () { return P.history(s, '1d', a, z); });
    else q = I.kind === 'fx2' ? viaFeed(s, from) : P.history(s, '1d', a, z).then(function (r) { if (!r.length) throw new Error('empty'); return r; }).catch(function () { return viaFeed(s, from); });
    H = HIST[s] = { from: from, at: Date.now(), a: old };
    H.p = q.then(function (r) { var by = {}; (r || []).forEach(function (b) { if (b.c > 0) by[dayOf(b.t)] = b.c; }); var a = Object.keys(by).map(Number).sort(function (x, y) { return x - y; }).map(function (d) { return [d, by[d]]; }); H.p = null; if (!a.length) { H.bad = 1; H.at = 0; } else H.a = a; }, function () { H.p = null; H.bad = 1; H.at = 0; });
    return H.p;
  }

  /* ---- figures on screen: Latin digits, always in their own order inside right-to-left text */
  function grp(v, dg, fix) { return Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: dg, minimumFractionDigits: fix ? dg : 0 }); }
  function dig(c, v) { v = Math.abs(v); return c === 'IRT' ? (v >= 100 ? 0 : 2) : v > 0 && v < 1 ? 4 : (P.CUR_DIG && P.CUR_DIG[c] != null) ? P.CUR_DIG[c] : 2; }
  function sgn(v, s) { return +s.replace(/[^\d.]/g, '') === 0 ? '' : v < 0 ? '−' : '+'; }
  function bd(t, c) { return '<bdi dir="ltr" class="pm-num' + (c ? ' ' + c : '') + '">' + esc(t) + '</bdi>'; }
  function ud(v) { return v > 0 ? 'up' : v < 0 ? 'dn' : ''; }
  function amt(v, c) { return isFinite(v) ? bd((v < 0 ? '−' : '') + grp(v, dig(c, v), dig(c, v) < 4)) : bd('—'); }
  function gain(v, c) { if (!isFinite(v)) return bd('—'); var s = grp(v, dig(c, v), dig(c, v) < 4); return bd(sgn(v, s) + s, ud(v)); }
  function pct(v, plain) { if (!isFinite(v)) return ''; var s = grp(v, Math.abs(v) >= 1000 ? 0 : 2, 1); return bd((plain ? '' : sgn(v, s)) + s + '%', plain ? '' : ud(v)); }
  function price(s, v) { return isFinite(v) ? bd(P.fmt(v, P.precFor ? P.precFor(s, v) : P.prec(v))) : bd('—'); }
  function qty(v) { return bd(isFinite(v) ? v.toLocaleString('en-US', { maximumFractionDigits: v >= 1000 ? 2 : 8 }) : '—'); }
  function unit(c) { return '<small class="pm-fou">' + esc(cl(c)) + '</small>'; }
  /* a name, a date or an amount inside a sentence keeps its own direction (Unicode isolates) */
  function iso(x) { return '\u2068' + x + '\u2069'; }
  function pn(s) { return iso(P.pair(s)); }
  function dn(t) { return iso(day(t)); }
  function day(t) { return t ? A.fmtD(t, 'date') : T('pf_noDate'); }
  function symCell(s) { var I = A.symInfo(s); return '<span class="pm-fosy"><img src="' + esc(P.logo(s)) + '" alt="" width="22" height="22" loading="lazy"><span><b dir="auto">' + esc(P.pair(s)) + '</b><small>' + esc(I.d) + '</small></span></span>'; }
  function hideBroken(r) { $$('img', r).forEach(function (i) { i.onerror = function () { i.style.visibility = 'hidden'; }; }); }

  /* ================================================================ the window */
  var OPEN = null, H = null, BIND = [], F = null, IMP = null, T1 = 0;
  function calc() { H = M.holdings(list().tx, env(list()), px, Date.now()); return H; }
  /* live parts: a function of the holdings, written again when a price moves; nothing else on screen is touched */
  function b(fn) { BIND.push(fn); return '<span data-b="' + (BIND.length - 1) + '">' + fn(H) + '</span>'; }
  function live() { if (!OPEN || !OPEN.isConnected) return; calc(); $$('[data-b]', OPEN).forEach(function (e) { var s = BIND[+e.getAttribute('data-b')](H); if (e._s !== s) { e._s = s; e.innerHTML = s; } }); }
  function soon() { if (!T1) T1 = setTimeout(function () { T1 = 0; live(); }, 700); }
  function full() { if (OPEN && !F && !IMP && !(document.activeElement && OPEN.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName))) redraw(); else soon(); }
  function redraw() { if (!OPEN || !OPEN.isConnected) return; BIND = []; calc(); if (F) drawForm(); else if (IMP) drawImport(); else drawMain(); hideBroken(OPEN); }
  function row(H, s) { return H.rows.filter(function (r) { return r.s === s; })[0] || {}; }

  P.portfolio = function () {
    PF = load(); var raw = S.get(KEY, null); if (raw && !raw.v) { var at = M.up(raw).lists[raw.cur | 0]; if (at && !V.l) { V.l = at.id; keepV(); } S.set('ek_pro_pf_old_cache', raw); store(PF); PF = load(); }      /* the first opening on the new version: the old copy stays beside it */
    var box = h('<div class="pm-fo"></div>'), off = null, off2;
    var m = A.modal(T('pfTitle'), box, { wide: true, nofocus: true, onclose: function () { if (off) off(); clearTimeout(T1); T1 = 0; removeEventListener('storage', other); removeEventListener('ek:sync', other); if (OPEN === box) { OPEN = null; demand(); } } });
    $('.pm-mbox', m).classList.add('pm-xwide', 'pm-fom'); OPEN = box;
    function other(e) { if (e.type === 'storage' ? e.key === KEY || e.key === null : e.detail && e.detail.changed && e.detail.changed.indexOf(KEY) >= 0) { PF = load(); demand(); full(); } }
    addEventListener('storage', other); addEventListener('ek:sync', other);
    box.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.code === 'KeyZ' && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); e.stopPropagation(); undo(); } });
    var S0 = {}; off = P.tickers.on(function (s) { if (!S0.at || Date.now() - S0.at > 5000) { S0 = { at: Date.now() }; symsOf(list()).forEach(function (x) { S0[x] = 1; }); if (F && F.s) S0[F.s] = 1; } if (S0[s] || s === 'BTC') soon(); });
    demand(); redraw(); setTimeout(function () { if (OPEN === box) needClose(); }, 5000); return m;
  };

  /* ---------------------------------------------------------------- the main page */
  function drawMain() {
    var l = list(), c = l.cur, n = l.tx.length, tab = ['hold', 'tx', 'perf', 'alloc'].indexOf(V.tab) >= 0 ? V.tab : 'hold';
    function card(t, v, sub, tip) { return '<div class="pm-btc"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><small>' + esc(t) + '</small><b>' + v + '</b>' + (sub ? '<span class="pm-fosub">' + sub + '</span>' : '') + '</div>'; }
    OPEN.innerHTML = '<p class="pm-note pm-foi">' + esc(T('pf_intro')) + '</p><div class="pm-fobar"><button type="button" class="pm-btn pm-fopick" data-a="list" aria-haspopup="menu">' + A.ic('wallet') + '<span></span>' + A.ic('chev') + '</button><label class="pm-focur"><span>' + esc(T('pf_cur')) + '</span><select class="pm-in" data-a="cur" aria-label="' + esc(T('pf_cur')) + '"></select></label><span class="pm-sp"></span>' +
      '<button type="button" class="pm-ib" data-a="undo" title="' + esc(T('undo')) + '" aria-label="' + esc(T('undo')) + '">' + A.ic('undo') + '</button><button type="button" class="pm-ib" data-a="more" title="' + esc(T('pf_file')) + '" aria-label="' + esc(T('pf_file')) + '">' + A.ic('more') + '</button><button type="button" class="pm-btn pri" data-a="add">' + A.ic('plus') + '<span>' + esc(T('pf_add')) + '</span></button></div>' +
      (n ? '<div class="pm-btg pm-focards">' + card(T('pfValue'), b(function (H) { return amt(H.T.val, c) + unit(c); }), H.tracked ? b(function (H) { return esc(T('pf_cash')) + ' ' + amt(H.T.cash, c); }) : '') +
        card(T('pf_day'), b(function (H) { return gain(H.T.day, c); }), b(function (H) { return H.T.dayBase > 0 ? pct(H.T.day / H.T.dayBase * 100) : ''; }), T('pf_dayTip')) +
        card(T('pf_un'), b(function (H) { return gain(H.T.un, c); }), b(function (H) { return H.T.cost > 0 ? pct(H.T.un / H.T.cost * 100) : ''; }), T('pf_unTip')) +
        card(T('pf_real'), b(function (H) { return gain(H.T.real + H.T.income - H.T.costs, c); }), '', T(V.how === 'avg' ? 'pf_realTip' : 'pf_realTipF')) +
        card(T('pf_gain'), b(function (H) { return gain(H.T.gain, c); }), b(function (H) { return H.T.bought > 0 ? pct(H.T.gain / H.T.bought * 100) : ''; }), T('pf_gainTip')) + '</div>' +
        '<div class="pm-foleft">' + b(leftText) + '</div><div class="pm-dtabs" role="tablist">' + ['hold', 'tx', 'perf', 'alloc'].map(function (k) { return '<button type="button" role="tab" class="pm-dtab' + (k === tab ? ' on' : '') + '" aria-selected="' + (k === tab) + '" data-tab="' + k + '">' + esc(T('pf_t_' + k)) + '</button>'; }).join('') + '</div><div class="pm-fobody"></div>' :
        '<div class="pm-foempty">' + A.ic('wallet') + '<b>' + esc(T('pf_empty')) + '</b><p>' + esc(T('pf_emptyWhy')) + '</p><div class="pm-row"><button type="button" class="pm-btn pri" data-a="add">' + A.ic('plus') + '<span>' + esc(T('pf_first')) + '</span></button><button type="button" class="pm-btn" data-a="imp">' + esc(T('pf_import')) + '</button></div></div>');
    $('.pm-fopick span', OPEN).textContent = nameOf(l);
    var sel = $('[data-a="cur"]', OPEN); P.money.list().forEach(function (x) { sel.appendChild(new Option(cName(x), x)); }); sel.value = c;
    sel.onchange = function () { var v = sel.value; sel.blur(); change(function (B) { B.lists.forEach(function (x) { if (x.id === l.id) { x.cur = v; x.u = Date.now(); } }); if (!B.lists.some(function (x) { return x.id === l.id; })) B.lists[0].cur = v; }); };
    $$('[data-a="add"]', OPEN).forEach(function (x) { x.onclick = function () { if (!F) F = blank(); demand(); redraw(); }; });
    var u = $('[data-a="undo"]', OPEN); u.disabled = !UNDO.length; u.onclick = undo;
    $('[data-a="list"]', OPEN).onclick = listMenu; $('[data-a="more"]', OPEN).onclick = fileMenu; var im = $('[data-a="imp"]', OPEN); if (im) im.onclick = importOpen;
    if (!n) return;
    $$('[data-tab]', OPEN).forEach(function (x) { x.onclick = function () { V.tab = x.getAttribute('data-tab'); keepV(); redraw(); }; });
    var body = $('.pm-fobody', OPEN); ({ hold: tabHold, tx: tabTx, perf: tabPerf, alloc: tabAlloc })[tab](body, l);
    var again = $('[data-a="again"]', OPEN); if (again) again.onclick = retry;
    OPEN.onclick = function (e) { if (e.target.closest && e.target.closest('[data-a="again"]')) retry(); };
  }
  /* what is missing from the totals, by name, and why */
  function leftText(H) {
    var L = H.T.left; if (!L.length) return H.T.err ? '<div class="pm-cw2">' + esc(errText(H.T.err)) + '</div>' : '';
    var R = H.rows.filter(function (r) { return r.out === 'rate'; }), waiting = L.every(function (s) { return !inst(s) || !(OPEN && Date.now() - (OPEN._at = OPEN._at || Date.now()) > 8000); });
    return '<div class="' + (waiting ? 'pm-note' : 'pm-cw2') + '"><span>' + esc(T(waiting ? 'pf_wait' : R.length === L.length ? 'pf_leftRate' : 'pf_left', { s: L.map(function (s) { return inst(s) && s.length > 3 || !curOk(s) ? pn(s) : cl(s); }).join('، ').replace(/، /g, A.RTL() ? '، ' : ', ') })) + '</span>' + (waiting ? '' : ' <button type="button" class="pm-btn sm" data-a="again">' + esc(T('pf_again')) + '</button>') + '</div>';
  }
  /* held, and still without a price from any list: its daily candles are asked */
  function needClose() { symsOf(list()).forEach(function (s) { if (!tick(s) && inst(s)) hist(s, nowS() - 30 * 86400).then(full); }); setTimeout(full, 3500); }
  function retry() { OPEN._at = Date.now(); RATEBAD = {}; HIST = {}; Object.keys(USED).forEach(function (c) { P.quoteRate(c).load().then(full, full); }); P.want('pf', []); demand(); redraw(); setTimeout(needClose, 1500); }
  function listMenu() {
    var l = list(), it = PF.lists.map(function (x) { return { label: nameOf(x), on: x === l, act: function () { V.l = x.id; keepV(); OPEN._at = Date.now(); demand(); redraw(); } }; });
    it.push({ sep: 1 }, { label: T('pf_new'), icon: 'plus', act: function () { rename(null); } }, { label: T('pf_ren'), icon: 'pen', act: function () { rename(l); } },
      { label: T('pf_copy'), icon: 'copy', act: function () { var id = 'l' + P.uid(), t = Date.now(); V.l = id; keepV(); change(function (B) { B.lists.push({ cur: l.cur, id: id, n: (nameOf(l) + ' 2').slice(0, 40), rows: [], tx: l.tx.map(function (x) { var y = M.clean(x); y.id = P.uid(); y.u = t; return y; }), u: t }); }, T('pf_copied')); } },
      { label: T('pf_del'), icon: 'trash', act: function () { change(function (B) { B.X[l.id] = Date.now(); B.lists = B.lists.filter(function (x) { return x.id !== l.id; }); }, T('pf_deleted', { n: nameOf(l) })); } });
    A.menu($('[data-a="list"]', OPEN), it);
  }
  /* the name is typed in place of the button, so the window stays where it is */
  function rename(l) {
    var bt = $('[data-a="list"]', OPEN), f = h('<form class="pm-foname"><input class="pm-in" maxlength="40"><button class="pm-btn pri" type="submit"></button><button class="pm-btn" type="button"></button></form>'), i = $('input', f), B = $$('button', f), done = false;
    i.value = l ? l.n : ''; i.placeholder = T('pf_newPh'); B[0].textContent = T('ok'); B[1].textContent = T('cancel'); B[1].onclick = function () { done = true; redraw(); };
    i.onkeydown = function (e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); done = true; redraw(); } };
    f.onsubmit = function (e) {
      e.preventDefault(); if (done) return; var n = i.value.trim().replace(/[<>]/g, '').slice(0, 40), t = Date.now(); i.blur();
      if (l) change(function (B) { B.lists.forEach(function (x) { if (x.id === l.id) { x.n = n; x.u = t; } }); if (!B.lists.some(function (x) { return x.id === l.id; })) B.lists[0].n = n; }); else { var id = 'l' + P.uid(); V.l = id; keepV(); var cur = list().cur; change(function (B) { B.lists.push({ cur: cur, id: id, n: n, rows: [], tx: [], u: t }); }); }
      redraw();
    };
    bt.replaceWith(f); i.focus(); i.select();
  }
  function stamp(t) { return t ? new Date((t + A.tzOffset(t)) * 1000).toISOString().slice(0, 19).replace('T', ' ') : ''; }
  function tvName(s) { var I = inst(s) || {}, k = I.kind; return k === 'usdt' ? 'BINANCE:' + (P.bsym ? P.bsym(s) : s + 'USDT') : k === 'xq' ? 'BINANCE:' + I.base + I.quote : k === 'bs' ? 'BITSTAMP:' + I.base + 'USD' : k === 'fx2' ? (I.metal ? 'OANDA:' : 'FX:') + I.base + I.quote : k === 'gm' && I.grp === 'stock' ? 'NASDAQ:' + I.base : k === 'gm' ? { OIL: 'TVC:USOIL', BRENT: 'TVC:UKOIL' }[I.base] || '' : k === 'fiat' && I.quote === 'USD' ? 'COINBASE:' + I.base + 'USD' : ''; }
  function fileMenu() {
    var l = list(), nm = 'entekhab_portfolio_' + new Date().toISOString().slice(0, 10); function save(own) { A.download(nm + (own ? '' : '_tradingview') + '.csv', M.toCSV(l.tx, tvName, own, stamp, l.cur), 'text/csv'); }
    A.menu($('[data-a="more"]', OPEN), [{ label: T('pf_import'), icon: 'down', act: importOpen }, { sep: 1 }, { label: T('pf_exp'), icon: 'save', disabled: !l.tx.length, act: function () { save(true); } }, { label: T('pf_expTv'), icon: 'share', disabled: !l.tx.length, act: function () { save(false); } }]);
  }

  /* ---------------------------------------------------------------- holdings */
  var HC = [['sym', 'symbol'], ['qty', 'pfQty'], ['avg', 'pfAvg'], ['px', 'pfNow'], ['val', 'pfValue'], ['share', 'pf_share'], ['day', 'pf_day'], ['un', 'pf_un'], ['real', 'pf_real']];
  function tabHold(body, l) {
    var c = l.cur, so = Array.isArray(V.so) && HC.some(function (x) { return x[0] === V.so[0]; }) ? V.so : ['val', -1], sold = H.rows.filter(function (r) { return !(r.q > 0); }), key = { qty: 'q', avg: 'avg', px: 'chg', val: 'val', share: 'share', day: 'day', un: 'un', real: 'real' }[so[0]];
    var R = H.rows.filter(function (r) { return r.q > 0 || V.sold; }).sort(function (a, z) { if (!key) return P.pair(a.s).localeCompare(P.pair(z.s)) * so[1]; var x = isFinite(a[key]) ? a[key] : -Infinity, y = isFinite(z[key]) ? z[key] : -Infinity; return x === y ? (a.s < z.s ? -1 : 1) : (x - y) * so[1]; });
    function age(s) { var k = tick(s), a = k ? P.pxAge(k) : ''; return a ? '<small class="pm-old" title="' + esc(P.pxWhen(k)) + '">' + esc(a) + '</small>' : ''; }
    body.innerHTML = '<div class="pm-tw"><table class="pm-tbl pm-fot"><thead><tr>' + HC.map(function (x) { return '<th class="c-' + x[0] + '" aria-sort="' + (so[0] === x[0] ? (so[1] > 0 ? 'ascending' : 'descending') : 'none') + '"><button type="button" data-so="' + x[0] + '">' + esc(T(x[1])) + (so[0] === x[0] ? '<i aria-hidden="true">' + (so[1] > 0 ? '▲' : '▼') + '</i>' : '') + '</button></th>'; }).join('') + '<th class="c-act"></th></tr></thead><tbody>' +
      R.map(function (r) {
        var s = r.s, q = r.quote, held = r.q > 0; function td(k, v) { return '<td class="c-' + k + '">' + v + '</td>'; }
        return '<tr data-s="' + esc(s) + '"' + (held ? '' : ' class="pm-fosold"') + '>' + td('sym', symCell(s)) + td('qty', held ? qty(r.q) : '<small>' + esc(T('pf_soldAll')) + '</small>') + td('avg', held ? price(s, r.avg) + unit(q) : bd('—')) +
          td('px', b(function (H) { var r = row(H, s); return isFinite(r.px) ? price(s, r.px) + (age(s) || (isFinite(r.chg) ? '<small>' + pct(r.chg) + '</small>' : '')) : '<small>' + esc(T('pf_noPx')) + '</small>'; })) +
          td('val', b(function (H) { var r = row(H, s); return held ? (r.out ? bd('—') : amt(r.val, c)) : bd('—'); })) + td('share', b(function (H) { var r = row(H, s); return isFinite(r.share) ? pct(r.share, 1) : bd('—'); })) +
          td('day', b(function (H) { var r = row(H, s); return held && !r.out ? gain(r.day, c) + '<small>' + pct(r.dayP) + '</small>' : bd('—'); })) +
          td('un', b(function (H) { var r = row(H, s); return held && !r.out ? gain(r.un, c) + '<small>' + (r.costB > 0 ? pct(r.un / r.costB * 100) : '') + '</small>' : bd('—'); })) + td('real', r.real ? gain(r.real, c) : bd('—')) +
          '<td class="c-act"><button type="button" class="pm-ib" data-m aria-label="' + esc(T('pf_acts') + ' · ' + P.pair(s)) + '">' + A.ic('more') + '</button></td></tr>';
      }).join('') + H.cash.map(function (p) { return '<tr class="pm-focashr"><td class="c-sym"><span class="pm-fosy">' + A.ic('wallet') + '<span><b>' + esc(T('pf_cash')) + '</b><small>' + esc(cl(p.c)) + '</small></span></span></td><td class="c-qty">' + amt(p.q, p.c) + '</td><td class="c-avg"></td><td class="c-px"></td><td class="c-val">' + b(function (H) { var x = H.cash.filter(function (y) { return y.c === p.c; })[0]; return x ? amt(x.val, c) : bd('—'); }) + '</td><td class="c-share">' + pct(p.share, 1) + '</td><td class="c-day"></td><td class="c-un"></td><td class="c-real"></td><td class="c-act"></td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="pm-fofoot">' + (sold.length ? '<button type="button" class="pm-chip' + (V.sold ? ' on' : '') + '" data-sold aria-pressed="' + !!V.sold + '">' + esc(T('pf_sold', { n: sold.length })) + '</button>' : '') + '<span class="pm-foh" role="group" aria-label="' + esc(T('pf_how')) + '"><small>' + esc(T('pf_how')) + '</small>' + [['', 'pf_fifo'], ['avg', 'pf_avgM']].map(function (x) { var on = (V.how === 'avg' ? 'avg' : '') === x[0]; return '<button type="button" class="pm-chip' + (on ? ' on' : '') + '" data-how="' + x[0] + '" aria-pressed="' + on + '">' + esc(T(x[1])) + '</button>'; }).join('') + '</span><span class="pm-note">' + esc(T(V.how === 'avg' ? 'pf_foot' : 'pf_footF') + (R.some(function (r) { return r.quote !== c && !(/^USD[TC]?$/.test(r.quote) && /^USD[TC]?$/.test(c)); }) ? ' ' + T('pf_footCur', { c: cl(c) }) : '')) + '</span></div>';
    $$('[data-so]', body).forEach(function (x) { x.onclick = function () { var k = x.getAttribute('data-so'); V.so = so[0] === k ? [k, -so[1]] : [k, k === 'sym' ? 1 : -1]; keepV(); redraw(); }; });
    $$('[data-how]', body).forEach(function (x) { x.onclick = function () { V.how = x.getAttribute('data-how'); keepV(); redraw(); }; });
    var sb = $('[data-sold]', body); if (sb) sb.onclick = function () { V.sold = !V.sold; keepV(); redraw(); };
    $$('[data-m]', body).forEach(function (x) {
      var s = x.closest('tr').getAttribute('data-s'), r = row(H, s);
      x.onclick = function () { A.menu(x, [can(s) ? { label: T('pf_buyMore'), icon: 'plus', act: function () { F = blank('b', s); demand(); redraw(); } } : null, r.q > 0 ? { label: T('pf_sellIt'), icon: 'short', act: function () { F = blank('s', s); demand(); redraw(); } } : null, { label: T('pf_txOf'), icon: 'table', act: function () { V.tab = 'tx'; V.f = s; keepV(); redraw(); } }, { sep: 1 }, { label: T('pf_chart'), icon: 'candle', act: function () { A.closeModal(); A.applySym(s); } }]); };
    });
  }

  /* ---------------------------------------------------------------- transactions */
  function errText(e) { var x = e.x; return e.why === 'over' ? T('pf_e_over', { s: pn(x.s), q: iso(qtyT(e.held)), d: dn(x.t) }) : T('pf_e_cash', { q: iso(grp(e.held || 0, dig(x.c, e.held || 0)) + ' ' + cl(x.c)), d: dn(x.t) }); }
  function qtyT(v) { return v.toLocaleString('en-US', { maximumFractionDigits: 8 }); }
  var KCLS = { b: 'up', s: 'dn', d: '', w: '', i: 'up', c: 'dn' };
  function tabTx(body, l) {
    var out = {}, e = env(l); M.run(l.tx, e, function (x, r) { out[x.id] = r; }); if (V.f && symsOf(l).indexOf(V.f) < 0) V.f = '';
    var L = l.tx.filter(function (x) { return !V.f || x.s === V.f; }).sort(M.order).reverse(), more = V.more ? L.length : 200;
    body.innerHTML = '<div class="pm-fotop"><select class="pm-in"></select><span class="pm-note">' + esc(T('pf_txN', { n: L.length })) + '</span></div><div class="pm-tw"><table class="pm-tbl pm-fot pm-fott"><thead><tr>' + [['date', 'pf_date'], ['kind', 'pf_kind'], ['sym', 'symbol'], ['qty', 'pfQty'], ['avg', 'pf_price'], ['fee', 'pf_fee'], ['val', 'pf_total'], ['real', 'pf_real']].map(function (x) { return '<th class="c-' + x[0] + '">' + esc(T(x[1])) + '</th>'; }).join('') + '<th class="c-act"></th></tr></thead><tbody>' + L.slice(0, more).map(function (x) {
      var tr = x.k === 'b' || x.k === 's', q = tr ? quote(x.s) : x.c, tot = tr ? x.q * x.p + (x.k === 'b' ? 1 : -1) * num(x.f) : x.q, r = out[x.id];
      return '<tr data-id="' + esc(x.id) + '"><td class="c-date">' + (x.t ? '<bdi>' + esc(day(x.t)) + '</bdi>' : '<small>' + esc(T('pf_noDate')) + '</small>') + '</td><td class="c-kind"><span class="' + KCLS[x.k] + '">' + esc(T('pf_k_' + x.k)) + '</span></td><td class="c-sym">' + (x.s ? symCell(x.s) : esc(T('pf_cash'))) + (x.n ? '<small class="pm-fon"><bdi>' + esc(x.n) + '</bdi></small>' : '') + '</td><td class="c-qty">' + (tr ? qty(x.q) : '') + '</td><td class="c-avg">' + (tr ? price(x.s, x.p) : '') + '</td><td class="c-fee">' + (x.f ? amt(x.f, q) : '') + '</td><td class="c-val">' + amt(tot, q) + unit(q) + '</td><td class="c-real">' + (x.k === 's' && r ? gain(r.real, l.cur) : '') + '</td>' +
        '<td class="c-act"><button type="button" class="pm-ib" data-e aria-label="' + esc(T('pf_edit')) + '" title="' + esc(T('pf_edit')) + '">' + A.ic('pen') + '</button><button type="button" class="pm-ib" data-d aria-label="' + esc(T('remove')) + '" title="' + esc(T('remove')) + '">' + A.ic('trash') + '</button></td></tr>';
    }).join('') + '</tbody></table></div>' + (L.length > more ? '<button type="button" class="pm-btn sm" data-more>' + esc(T('pf_all', { n: L.length })) + '</button>' : '') + (l.tx.some(function (x) { return !x.t; }) ? '<p class="pm-note">' + esc(T('pf_noDateWhy')) + '</p>' : '');
    var se = $('select', body); se.appendChild(new Option(T('pf_allSym'), '')); symsOf(l).sort().forEach(function (s) { se.appendChild(new Option(P.pair(s), s)); }); se.value = V.f || ''; se.onchange = function () { V.f = se.value; se.blur(); redraw(); };
    var mo = $('[data-more]', body); if (mo) mo.onclick = function () { V.more = 1; redraw(); };
    function of(b) { var id = b.closest('tr').getAttribute('data-id'); return l.tx.filter(function (x) { return x.id === id; })[0]; }
    $$('[data-e]', body).forEach(function (b) { b.onclick = function () { F = edit(of(b)); demand(); redraw(); }; });
    $$('[data-d]', body).forEach(function (b) { b.onclick = function () { var x = of(b), rest = l.tx.filter(function (y) { return y.id !== x.id; }), er = M.check(rest, env(l)); if (er) { A.toast(T(er.why === 'over' ? 'pf_e_delOver' : 'pf_e_delCash', { s: er.x.s ? pn(er.x.s) : '', d: dn(er.x.t) })); return; } change(function (B) { B.X[x.id] = Date.now(); B.lists.forEach(function (y) { if (y.id === l.id) y.tx = y.tx.filter(function (z) { return z.id !== x.id; }); }); }, T('pf_txGone')); }; });
  }

  /* ---------------------------------------------------------------- the form */
  function local(t) { return new Date((t + A.tzOffset(t)) * 1000).toISOString(); }
  function blank(k, s) { var c = A.active(), g = s || (c && c.cfg && can(c.cfg.sym) ? c.cfg.sym : 'BTC'), t = nowS(); return { k: k || 'b', s: g, q: '', p: '', f: '', c: list().cur, d: local(t).slice(0, 10), h: local(t).slice(11, 16), n: '', auto: 1, now: 1 }; }
  function edit(x) { var i = x.t ? local(x.t) : ''; return { id: x.id, k: x.k, s: x.s || 'BTC', keepS: x.s, q: String(x.q), p: x.p == null ? '' : String(x.p), f: x.f ? String(x.f) : '', c: x.c || list().cur, d: i.slice(0, 10), h: i.slice(11, 16), n: x.n || '', o: x.o, t: x.t }; }
  function whenOf(f) { if (!f.d) return 0; var m = Date.parse(f.d + 'T' + (f.h || '00:00') + ':00Z') / 1000; if (!(m > 0)) return NaN; return m - A.tzOffset(m - A.tzOffset(m)); }
  function heldAt(f, t) { var L = list().tx.filter(function (x) { return x.id !== f.id && x.s === f.s && (!x.t || x.t <= t); }), b = M.run(L, env(list())); return b.pos[f.s] ? b.pos[f.s].q : 0; }
  function drawForm() {
    var f = F, l = list(), trade = f.k === 'b' || f.k === 's', q = trade ? quote(f.s) : f.c, I = trade && A.symInfo(f.s);
    OPEN.innerHTML = '<form class="pm-fof" novalidate><div class="pm-fofh"><button type="button" class="pm-btn sm" data-x>' + esc(T('pf_back')) + '</button><b>' + esc(T(f.id ? 'pf_edit' : 'pf_add')) + '</b><small></small></div><div class="pm-seg pm-fok" role="radiogroup" aria-label="' + esc(T('pf_kind')) + '">' + KINDS.map(function (k) { return '<button type="button" role="radio" data-k="' + k + '" class="' + (k === f.k ? 'on' : '') + '" aria-checked="' + (k === f.k) + '">' + esc(T('pf_k_' + k)) + '</button>'; }).join('') + '</div><p class="pm-note">' + esc(T('pf_h_' + f.k + (f.k === 's' && V.how !== 'avg' ? 'F' : ''))) + '</p>' +
      (trade ? '<button type="button" class="pm-fosym" data-sym>' + symCell(f.s) + '<small dir="ltr">' + esc(I.ex) + '</small><span class="pm-btn sm">' + esc(T('pf_change')) + '</span></button>' : '') +
      '<div class="pm-fog">' + (trade ? '<label class="pm-cf"><span>' + esc(T('pfQty')) + '</span><input class="pm-in" name="q" inputmode="decimal" dir="ltr" autocomplete="off"><small data-held></small></label><label class="pm-cf"><span>' + esc(T('pf_price')) + '&nbsp;' + unit(q) + '</span><input class="pm-in" name="p" inputmode="decimal" dir="ltr" autocomplete="off"><small data-pxs></small></label><label class="pm-cf"><span>' + esc(T('pf_fee')) + '&nbsp;' + unit(q) + '</span><input class="pm-in" name="f" inputmode="decimal" dir="ltr" autocomplete="off" placeholder="0"><small>' + esc(T('pf_feeWhy')) + '</small></label>' :
        '<label class="pm-cf"><span>' + esc(T('pf_amount')) + '</span><input class="pm-in" name="q" inputmode="decimal" dir="ltr" autocomplete="off"><small data-held></small></label><label class="pm-cf"><span>' + esc(T('pf_curOf')) + '</span><select class="pm-in" name="c"></select></label>') +
      '<label class="pm-cf"><span>' + esc(T('pf_date')) + '</span><input class="pm-in" name="d" type="date" min="1980-01-01" dir="ltr"><small data-day></small></label><label class="pm-cf"><span>' + esc(T('pf_time')) + '</span><input class="pm-in" name="h" type="time" dir="ltr"></label><label class="pm-cf pm-fow"><span>' + esc(T('pf_note')) + '</span><input class="pm-in" name="n" maxlength="128" dir="auto" autocomplete="off"></label></div>' +
      '<div class="pm-fosum"></div><div class="pm-foerr" role="alert"></div><div class="pm-row"><button class="pm-btn pri" type="submit">' + esc(T(f.id ? 'pf_saveEdit' : 'pf_save')) + '</button><button type="button" class="pm-btn" data-x>' + esc(T('cancel')) + '</button></div></form>';
    var fm = $('form', OPEN); $('.pm-fofh small', fm).textContent = nameOf(l);
    ['q', 'p', 'f', 'd', 'h', 'n'].forEach(function (k) { if (fm[k]) fm[k].value = f[k]; }); fm.d.max = local(nowS()).slice(0, 10);
    if (fm.c) { P.money.list([l.cur]).forEach(function (x) { fm.c.appendChild(new Option(cName(x), x)); }); fm.c.value = f.c; }
    function read() { ['q', 'p', 'f', 'd', 'h', 'n', 'c'].forEach(function (k) { if (fm[k]) f[k] = fm[k].value; }); }
    function auto() {                                         /* the price: filled in from the market until the visitor types one, and it says where it is from */
      if (!trade || !f.auto) return; var t = whenOf(f), k = P.tickers.d[f.s];
      if (f.now || t > nowS() - 3600) { f.src = k && k.c > 0 ? 'now' : ''; if (k && k.c > 0) { f.p = String(+(+k.c).toPrecision(10)); fm.p.value = f.p; } }
      else { var d = Math.floor(t / 86400), s = f.s, set = function () { if (F !== f || f.s !== s || !f.auto || Math.floor(whenOf(f) / 86400) !== d) return; var v = closeOf(s, d); f.src = v > 0 ? 'day' : 'none'; f.p = v > 0 ? String(+v.toPrecision(10)) : ''; fm.p.value = f.p; paint(); }; f.src = 'wait'; f.p = fm.p.value = ''; hist(s, t).then(set); }
    }
    function paint() {
      var t = whenOf(f), Q = M.num(f.q), p = M.num(f.p), fee = f.f ? M.num(f.f) : 0, sum = $('.pm-fosum', fm), hd = $('[data-held]', fm);
      $('[data-day]', fm).textContent = t ? day(t) : T('pf_noDate');
      if (trade) {
        $('[data-pxs]', fm).textContent = f.auto ? { now: T('pf_pxNow'), day: T('pf_pxDay'), wait: T('loading'), none: T('pf_pxNone') }[f.src] || '' : '';
        var held = heldAt(f, t || Infinity);
        if (f.k === 's') { hd.innerHTML = ''; hd.appendChild(document.createTextNode(T('pf_held') + ' ')); var al = h('<button type="button" class="pm-chip sm" dir="ltr"></button>'); al.textContent = qtyT(held); al.title = T('pf_sellAll'); al.onclick = function () { f.q = fm.q.value = String(held); paint(); }; hd.appendChild(al); }
        sum.innerHTML = Q > 0 && p >= 0 && fee >= 0 ? '<span>' + esc(T(f.k === 'b' ? 'pf_pay' : 'pf_get')) + ' <b>' + amt(Q * p + (f.k === 'b' ? fee : -fee), q) + unit(q) + '</b></span>' : '';
        if (f.k === 's' && Q > 0 && Q <= held * (1 + EPS) && p >= 0) { var x = mk(f, t), r = null; M.run(l.tx.filter(function (y) { return y.id !== f.id; }).concat(x), env(l), function (y, o) { if (y === x) r = o; }); if (r && isFinite(r.real)) sum.innerHTML += '<span>' + esc(T('pf_thisSale')) + ' <b>' + gain(r.real, l.cur) + unit(l.cur) + '</b></span>'; }
      } else if (f.k === 'w') { var bk = M.run(l.tx.filter(function (y) { return y.id !== f.id && (!t || y.t <= t); }), env(l)), cash = bk.cv(bk.total(t || 0), l.cur, f.c, t || 0); hd.textContent = T('pf_cashThen', { q: isFinite(cash) ? iso(grp(cash, dig(f.c, cash)) + ' ' + cl(f.c)) : '—' }); }
    }
    function say(t, el) { $('.pm-foerr', fm).innerHTML = t ? '<div class="pm-cw2"></div>' : ''; if (t) $('.pm-cw2', fm).textContent = t; if (el) el.focus(); }
    fm.addEventListener('input', function (e) { read(); if (e.target.name === 'p') { f.auto = !fm.p.value.trim(); } if (e.target.name === 'd' || e.target.name === 'h') { f.now = 0; auto(); } say(''); paint(); });
    if (fm.c) fm.c.onchange = function () { read(); demand(); paint(); };
    $$('[data-k]', fm).forEach(function (b) { b.onclick = function () { read(); f.k = b.getAttribute('data-k'); redraw(); }; });
    $$('[data-x]', fm).forEach(function (b) { b.onclick = function () { F = null; demand(); redraw(); }; });
    var sy = $('[data-sym]', fm); if (sy) sy.onclick = function () { read(); pickSym(function (s) { if (!s || s === f.s) return; if (!can(s)) { A.toast(T('pf_noHold', { s: pn(s) })); return; } f.s = s; f.p = ''; f.auto = 1; }); };
    fm.onsubmit = function (e) {
      e.preventDefault(); read(); var t = whenOf(f), Q = M.num(f.q), p = M.num(f.p), fee = f.f.trim() ? M.num(f.f) : 0;
      if (!(Q > 0)) return say(T(trade ? 'pf_e_qty' : 'pf_e_amt'), fm.q); if (trade && !(p >= 0)) return say(T('pf_e_price'), fm.p); if (!(fee >= 0)) return say(T('pf_e_fee'), fm.f);
      if (!(t >= 0) || (!t && !f.o)) return say(T('pf_e_date'), fm.d); if (t > nowS() + 60) return say(T('pf_e_future'), fm.d);
      if (f.k === 's' && Q * p < fee) return say(T('pf_e_feeBig'), fm.f);
      var x = mk(f, t), rest = l.tx.filter(function (y) { return y.id !== f.id; }), er = M.check(rest.concat(x), env(l));
      if (er) return say(er.x === x ? (er.why === 'over' ? T(er.held > 0 ? 'pf_e_over' : 'pf_e_none', { s: pn(f.s), q: iso(qtyT(er.held)), d: dn(t) }) : errText(er)) : T('pf_e_later', { s: er.x.s ? pn(er.x.s) : T('pf_cash'), d: dn(er.x.t) }), fm.q);
      F = null; V.tab = V.tab === 'tx' ? 'tx' : f.id ? V.tab : 'hold'; change(function (B) { var L = B.lists.filter(function (y) { return y.id === l.id; })[0] || B.lists[0]; L.tx = L.tx.filter(function (y) { return y.id !== x.id; }); L.tx.push(x); }, T(f.id ? 'pf_changed' : 'pf_added')); demand(); redraw();
    };
    if (f.auto) auto(); paint(); F.paint = function () { if (f.auto && (f.now || f.src === 'now')) auto(); paint(); };
    BIND.push(function () { if (F === f && fm.isConnected) f.paint(); return ''; }); fm.appendChild(h('<i hidden data-b="' + (BIND.length - 1) + '"></i>'));
    if (innerWidth > 700) fm.q.focus({ preventScroll: true });
  }
  function mk(f, t) { return M.clean({ id: f.id || (f.nid = f.nid || P.uid()), k: f.k, s: f.k === 'i' ? f.keepS : f.s, q: M.num(f.q), p: M.num(f.p), f: f.f && f.f.trim() ? M.num(f.f) : 0, c: f.c, t: t || 0, o: t ? 0 : f.o, n: f.n.trim(), u: Date.now() }); }
  /* the page's own symbol search, then back to the form exactly as it was (also when the search is closed without a choice) */
  function pickSym(cb) {
    var got = null, back = false, root = $('#pro') || document.body; function home() { if (back) return; back = true; ob.disconnect(); if ($('.pm-modal')) return; if (got) cb(got); P.portfolio(); }
    var ob = new MutationObserver(function () { if (!$('.pm-modal .pm-ss')) home(); });
    A.symbolSearch('', function (s) { got = s; }); ob.observe(root, { childList: true });
  }

  /* ---------------------------------------------------------------- import */
  var KNOWN = null;
  function known() { return P.markets().then(function (m) { KNOWN = {}; ['usdt', 'xq', 'irt', 'ir', 'loc', 'fx2', 'gm', 'bs'].forEach(function (k) { (m[k] || []).forEach(function (s) { KNOWN[s] = 1; }); }); P.metals().forEach(function (s) { KNOWN[s] = 1; }); }, function () { }); }
  function find(txt) {
    var t = String(txt).trim().toUpperCase(), m = /^([A-Z_0-9]+):(.+)$/.exec(t), ex = m ? m[1] : '', s = (m ? m[2] : t).replace(/[\/\-\s]/g, ''), K = KNOWN || {}, stock = /^(NASDAQ|NYSE|AMEX|BATS)$/.test(ex), a;
    function ok(x) { return K[x] && can(x) ? x : null; }
    if (stock) return ok('GM_' + s); if (!m && (a = ok(t))) return a; if (!m && inst(t) && can(t) && /_/.test(t) && A.SYM_RE.test(t) && (P.hasLogo(t))) return t;
    if ((a = /^(.+?)(USDT|USDC|BUSD|FDUSD)(\.P)?$/.exec(s)) && !a[3] && ok(a[1])) return a[1];
    if (/^(GOLD|XAU)$/.test(s)) return 'FX_XAUUSD'; if (/^(SILVER|XAG)$/.test(s)) return 'FX_XAGUSD'; if (/^(USOIL|WTI)$/.test(s)) return 'GM_OIL'; if (/^(UKOIL)$/.test(s)) return 'GM_BRENT';
    if (ex === 'BITSTAMP' && (a = /^(.+)USD$/.exec(s)) && ok(a[1] + '_BS')) return a[1] + '_BS'; if (ok('FX_' + s)) return 'FX_' + s;
    if ((a = /^(.+)([A-Z]{3})$/.exec(s)) && ok(a[1])) { if (/^(BTC|ETH|BNB)$/.test(a[2])) return ok(a[1] + '_' + a[2]); if (a[2] === 'USD' || curOk(a[2])) return a[1] + '_' + a[2]; }
    return !m ? ok('GM_' + s) || ok(s) : null;
  }
  function importOpen() { IMP = { text: '' }; F = null; redraw(); known().then(function () { if (IMP) redraw(); }); }
  function importRead(text) {
    var l = list(), r = M.fromCSV(text, find, { base: l.cur, now: nowS(), off: A.tzOffset, cur: curOk, quote: quote }), key = function (x) { return [x.k, x.s || x.c, x.q, x.p || 0, x.f || 0, x.t].join('|'); }, have = {}, base = l.tx.slice(), t = Date.now();
    l.tx.forEach(function (x) { have[key(x)] = 1; }); r.dup = 0; r.add = [];
    r.tx.sort(M.order).forEach(function (x) { if (have[key(x)]) { r.dup++; return; } x.id = P.uid(); x.u = t; var y = M.clean(x, A.SYM_RE); if (!y) return; var er = M.check(base.concat(y), env(l)); if (er) { r.bad.push({ n: 0, why: er.why, w: (y.s ? pn(y.s) : cl(y.c)) + ' · ' + dn(y.t) }); return; } base.push(y); r.add.push(y); });
    return r;
  }
  function drawImport() {
    OPEN.innerHTML = '<div class="pm-fof"><div class="pm-fofh"><button type="button" class="pm-btn sm" data-x>' + esc(T('pf_back')) + '</button><b>' + esc(T('pf_import')) + '</b><small></small></div><p class="pm-note">' + esc(T('pf_impWhy')) + '</p><code class="pm-foc" dir="ltr">Symbol,Side,Qty,Fill Price,Commission,Closing Time<br>BINANCE:BTCUSDT,buy,0.05,64200,1.6,2024-03-01 10:30:00<br>$CASH,deposit,5000,,,2024-02-28</code><div class="pm-row"><label class="pm-btn pri"><input type="file" accept=".csv,text/csv,text/plain" hidden>' + esc(T('pf_impFile')) + '</label></div><textarea class="pm-in pm-fota" rows="5" dir="ltr" spellcheck="false" placeholder="' + esc(T('pf_impPaste')) + '"></textarea><div class="pm-foir"></div></div>';
    $('.pm-fofh small', OPEN).textContent = nameOf(list()); var ta = $('textarea', OPEN), res = $('.pm-foir', OPEN), fi = $('input[type=file]', OPEN); ta.value = IMP.text;
    $('[data-x]', OPEN).onclick = function () { IMP = null; redraw(); };
    function show() {
      res.innerHTML = ''; IMP.text = ta.value; if (!ta.value.trim()) return; if (!KNOWN) { res.innerHTML = '<p class="pm-note">' + esc(T('loading')) + '</p>'; return; }
      var r = importRead(ta.value), n = r.add.length;
      res.innerHTML = '<p class="pm-foirt">' + esc(T('pf_impRead', { n: n })) + (r.dup ? ' ' + esc(T('pf_impDup', { n: r.dup })) : '') + '</p>' + (r.bad.length ? '<div class="pm-cw2"><b>' + esc(T('pf_impBad', { n: r.bad.length })) + '</b><ul>' + r.bad.slice(0, 40).map(function (b) { return '<li>' + (b.n ? esc(T('pf_impLine', { n: b.n })) + ' ' : '') + esc(T('pf_i_' + b.why)) + (b.w ? ' ' + (b.n ? '<bdi>' + esc(b.w) + '</bdi>' : esc(b.w)) : '') + '</li>'; }).join('') + (r.bad.length > 40 ? '<li>…</li>' : '') + '</ul></div>' : '') + '<div class="pm-row"><button type="button" class="pm-btn pri" data-go></button></div>';
      var go = $('[data-go]', res); go.textContent = T('pf_impGo', { n: n }); go.disabled = !n;
      go.onclick = function () { var l = list(); IMP = null; V.tab = 'tx'; V.f = ''; change(function (B) { var L = B.lists.filter(function (y) { return y.id === l.id; })[0] || B.lists[0]; L.tx = L.tx.concat(r.add); }, T('pf_impDone', { n: n })); redraw(); };
    }
    fi.onchange = function () { var x = fi.files && fi.files[0]; if (!x) return; if (x.size > 3e6) { A.toast(T('pf_impBig')); return; } x.text().then(function (t) { ta.value = t; show(); }); };
    ta.oninput = A.debounce(show, 250); show();
  }

  /* ---------------------------------------------------------------- allocation */
  function tabAlloc(body, l) {
    var by = ['sym', 'type', 'cur'].indexOf(V.g) >= 0 ? V.g : 'sym', c = l.cur;
    function parts(H) {
      var o = {}; function add(k, n, v) { (o[k] = o[k] || { k: k, n: n, v: 0 }).v += v; }
      H.rows.forEach(function (r) { if (!(r.q > 0) || r.out) return; var g = group(r.s); if (by === 'sym') add(r.s, P.pair(r.s), r.val); else if (by === 'type') add(g, T('pf_g_' + g), r.val); else add(r.quote, cl(r.quote), r.val); });
      H.cash.forEach(function (p) { if (!isFinite(p.val)) return; if (by === 'cur') add(p.c, cl(p.c), p.val); else add('cash', T('pf_cash'), p.val); });
      var L = Object.keys(o).map(function (k) { return o[k]; }).filter(function (x) { return x.v > 0; }).sort(function (a, z) { return z.v - a.v; }); if (L.length > 10) { var rest = L.splice(9); L.push({ k: '…', n: T('pf_rest', { n: rest.length }), v: rest.reduce(function (s, x) { return s + x.v; }, 0) }); }
      var t = L.reduce(function (s, x) { return s + x.v; }, 0); L.forEach(function (x, i) { x.p = x.v / t * 100; x.c = COLS[i % COLS.length]; }); L.t = t; return L;
    }
    function paint(H) {
      var L = parts(H), a = 0, R = 42, C = 2 * Math.PI * R; if (!L.length) return '<p class="pm-note">' + esc(T('pf_allocNone')) + '</p>';
      return '<div class="pm-foal"><svg viewBox="0 0 120 120" role="img" aria-label="' + esc(L.map(function (x) { return x.n + ' ' + x.p.toFixed(1) + '%'; }).join(', ')) + '">' + L.map(function (x) { var s = '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="' + x.c + '" stroke-width="17" stroke-dasharray="' + Math.max(0.1, x.p / 100 * C - (L.length > 1 ? 1 : 0)).toFixed(2) + ' ' + C.toFixed(2) + '" stroke-dashoffset="' + (-a / 100 * C).toFixed(2) + '" transform="rotate(-90 60 60)"/>'; a += x.p; return s; }).join('') + '<text x="60" y="58" text-anchor="middle" class="pm-foac">' + L.length + '</text><text x="60" y="71" text-anchor="middle" class="pm-foas">' + esc(T('pf_parts')) + '</text></svg><ul>' +
        L.map(function (x) { return '<li><i style="background:' + x.c + '"></i><b dir="auto">' + esc(x.n) + '</b><span>' + pct(x.p, 1) + '</span><span>' + amt(x.v, c) + unit(c) + '</span><u><i style="width:' + x.p.toFixed(1) + '%;background:' + x.c + '"></i></u></li>'; }).join('') + '</ul></div>';
    }
    body.innerHTML = '<div class="pm-fotop"><div class="pm-idt">' + ['sym', 'type', 'cur'].map(function (k) { return '<button type="button" class="pm-chip' + (k === by ? ' on' : '') + '" aria-pressed="' + (k === by) + '" data-g="' + k + '">' + esc(T('pf_by_' + k)) + '</button>'; }).join('') + '</div></div>' + b(paint).replace('<span data-b', '<div data-b').replace(/<\/span>$/, '</div>');
    $$('[data-g]', body).forEach(function (x) { x.onclick = function () { V.g = x.getAttribute('data-g'); keepV(); redraw(); }; });
  }

  /* ---------------------------------------------------------------- performance */
  var RNG = [['1m', 30], ['3m', 91], ['ytd', 0], ['1y', 365], ['all', 1e6]], BEN = ['BTC', 'FX_XAUUSD', 'GM_SPX', 'IR_USD'];
  function tabPerf(body, l) {
    var dated = l.tx.filter(function (x) { return x.t; }).sort(M.order); if (!dated.length) { body.innerHTML = '<div class="pm-foempty">' + A.ic('cal') + '<b>' + esc(T('pf_perfNoDate')) + '</b><p>' + esc(T('pf_perfNoDateWhy')) + '</p><button type="button" class="pm-btn" data-tx>' + esc(T('pf_t_tx')) + '</button></div>'; $('[data-tx]', body).onclick = function () { V.tab = 'tx'; keepV(); redraw(); }; return; }
    var bs = BEN.indexOf(V.b) >= 0 ? V.b : V.b === '-' ? '' : l.cur === 'IRT' ? 'IR_USD' : 'BTC', mode = V.m === 'v' ? 'v' : 'r', rng = RNG.some(function (r) { return r[0] === V.r; }) ? V.r : 'all', from = dated[0].t, need = {};
    symsOf(l).forEach(function (s) { need[s] = 1; var q = quote(s); if (/^(BTC|ETH|BNB)$/.test(q)) need[q] = 1; }); if (bs) need[bs] = 1;
    body.innerHTML = '<div class="pm-fotop"><div class="pm-seg"><button type="button" data-m="r" class="' + (mode === 'r' ? 'on' : '') + '">' + esc(T('pf_m_r')) + '</button><button type="button" data-m="v" class="' + (mode === 'v' ? 'on' : '') + '">' + esc(T('pf_m_v')) + '</button></div><div class="pm-idt">' + RNG.map(function (r) { return '<button type="button" class="pm-chip' + (r[0] === rng ? ' on' : '') + '" data-r="' + r[0] + '">' + esc(T('pf_r_' + r[0])) + '</button>'; }).join('') + '</div>' + (mode === 'r' ? '<label class="pm-focur"><span>' + esc(T('pf_bench')) + '</span><select class="pm-in"></select></label>' : '') + '</div><div class="pm-foch"><p class="pm-note">' + esc(T('pf_perfLoad')) + '</p></div>';
    $$('[data-m]', body).forEach(function (x) { x.onclick = function () { V.m = x.getAttribute('data-m'); keepV(); redraw(); }; }); $$('[data-r]', body).forEach(function (x) { x.onclick = function () { V.r = x.getAttribute('data-r'); keepV(); redraw(); }; });
    var se = $('select', body); if (se) { BEN.forEach(function (s) { se.appendChild(new Option(P.pair(s), s)); }); se.appendChild(new Option(T('pf_benchNo'), '-')); se.value = bs || '-'; se.onchange = function () { V.b = se.value; keepV(); se.blur(); redraw(); }; }
    var K = Object.keys(need), box = $('.pm-foch', body);
    Promise.all(K.map(function (s) { return hist(s, s === bs ? from - 5 * 86400 : from); }).concat(bs && quote(bs) !== 'USDT' && P.quoteRate ? [P.quoteRate(quote(bs)).load().catch(function () { })] : [])).then(function () {
      if (!box.isConnected) return; var today = Math.floor(nowS() / 86400), e = env(l);
      function close(s, d) { if (d >= today) { var k = P.tickers.d[s]; if (k && k.c > 0) return k.c; } return closeOf(s, d); }
      function draw() {
        var ser = M.series(l.tx, e, close, today), y = new Date(), f = rng === 'ytd' ? Date.UTC(y.getUTCFullYear(), 0, 1) / 864e5 : today - RNG.filter(function (r) { return r[0] === rng; })[0][1];
        var bk = M.run([], e), st = ser.length ? M.stretch(ser, f, bs && mode === 'r' ? function (d) { var c = close(bs, d); return c > 0 ? bk.cv(c, quote(bs), l.cur, Math.min((d + 1) * 86400 - 1, e.now)) : null; } : null) : null;
        if (!st) { box.innerHTML = '<p class="pm-note">' + esc(T('pf_perfNone')) + '</p>'; return; }
        var lost = (ser.lost || []).filter(function (s) { return !HIST[s] || !HIST[s].a; }); chart(box, st, mode, l.cur, bs, lost);
      }
      draw();
    });
  }
  function nice(lo, hi, n) { var r = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log10(r))), s = [1, 2, 2.5, 5, 10].filter(function (k) { return k * p >= r; })[0] * p, o = []; for (var v = Math.ceil(lo / s) * s; v <= hi + 1e-9; v += s) o.push(+v.toPrecision(12)); return o; }
  function short(v) { var a = Math.abs(v), k = a >= 1e12 ? [1e12, 'T'] : a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : a >= 1e4 ? [1e3, 'K'] : [1, '']; return (v < 0 ? '−' : '') + grp(v / k[0], a < 1 ? 4 : 2) + k[1]; }
  function chart(box, st, mode, c, bs, lost) {
    var W = Math.max(280, box.clientWidth), Hh = W < 500 ? 210 : 250, R = 58, B = 22, L = st.pts, n = L.length, lo = Infinity, hi = -Infinity, two = mode === 'v' ? 'm' : 'b', one = mode === 'v' ? 'v' : 'r', has2 = L.some(function (p) { return p[two] != null; });
    L.forEach(function (p) { [p[one], has2 ? p[two] : null].forEach(function (v) { if (v != null && isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }); }); if (mode === 'r') { lo = Math.min(lo, 0); hi = Math.max(hi, 0); } if (hi - lo < 1e-9) { hi += Math.abs(hi) * 0.01 + 1; lo -= Math.abs(lo) * 0.01 + 1; } var pad = (hi - lo) * 0.06; hi += pad; lo -= mode === 'v' && lo >= 0 && lo - pad < 0 ? lo : pad;
    function X(i) { return n > 1 ? 4 + i / (n - 1) * (W - R - 8) : (W - R) / 2; } function Y(v) { return 6 + (hi - v) / (hi - lo) * (Hh - B - 8); }
    function line(k) { var s = '', on = false; L.forEach(function (p, i) { if (p[k] == null || !isFinite(p[k])) { on = false; return; } s += (on ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[k]).toFixed(1); on = true; }); return s; }
    var ys = nice(lo, hi, 4), xs = [], step = Math.max(1, Math.ceil(n / Math.floor((W - R) / 92))); for (var i = Math.floor(step / 2); i < n; i += step) xs.push(i); if (n === 1) xs = [0];
    var A1 = line(one), nmA = mode === 'v' ? T('pfValue') : T('pf_mine'), nmB = mode === 'v' ? T('pf_put') : bs ? P.pair(bs) : '';
    box.innerHTML = '<div class="pm-folg"><span></span><span><i style="background:#f7931a"></i>' + esc(nmA) + ' <b></b></span>' + (has2 ? '<span><i style="background:#38bdf8"></i><bdi>' + esc(nmB) + '</bdi> <b></b></span>' : '') + '</div><svg class="pm-fosvg" dir="ltr" width="' + W + '" height="' + Hh + '" viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="' + esc(T('pf_t_perf')) + '">' +
      ys.map(function (v) { return '<path class="g' + (v === 0 ? ' z' : '') + '" d="M0 ' + Y(v).toFixed(1) + 'H' + (W - R) + '"/><text x="' + (W - R + 6) + '" y="' + (Y(v) + 4).toFixed(1) + '">' + (mode === 'v' ? short(v) : (v < 0 ? '−' : '') + grp(v, 2) + '%') + '</text>'; }).join('') + xs.map(function (i) { return '<text class="x" text-anchor="middle" x="' + Math.max(24, Math.min(W - R - 24, X(i))).toFixed(1) + '" y="' + (Hh - 5) + '">' + esc(A.fmtT(L[i].d * 86400 + 43200, n > 500 ? 'm' : 'd') + (n > 500 ? ' ' + A.fmtT(L[i].d * 86400 + 43200, 'y') : '')) + '</text>'; }).join('') +
      (mode === 'v' && n > 1 ? '<path fill="rgba(247,147,26,.12)" d="' + A1 + 'L' + X(n - 1).toFixed(1) + ' ' + (Hh - B) + 'L' + X(0).toFixed(1) + ' ' + (Hh - B) + 'Z"/>' : '') + (has2 ? '<path fill="none" stroke="#38bdf8" stroke-width="1.6"' + (mode === 'v' ? ' stroke-dasharray="5 4"' : '') + ' d="' + line(two) + '"/>' : '') + '<path fill="none" stroke="#f7931a" stroke-width="2.2" stroke-linejoin="round" d="' + A1 + '"/>' + (n === 1 ? '<circle cx="' + X(0) + '" cy="' + Y(L[0][one]) + '" r="3.5" fill="#f7931a"/>' : '') + '<path class="h" d=""/><circle class="p" r="3.5" fill="#f7931a" cx="-9" cy="-9"/></svg>' +
      (mode === 'r' ? '<div class="pm-btg pm-focards">' + [[T('pf_ret'), pct(st.ret)], bs && st.bench != null ? [nmB, pct(st.bench)] : null, bs && st.bench != null ? [T('pf_diff'), pct(st.ret - st.bench)] : null, [T('pf_dd'), pct(st.dd)], n > 1 ? [T('pf_best'), pct(st.best.v) + '<small>' + esc(day(st.best.d * 86400 + 43200)) + '</small>'] : null, n > 1 ? [T('pf_worst'), pct(st.worst.v) + '<small>' + esc(day(st.worst.d * 86400 + 43200)) + '</small>'] : null].filter(Boolean).map(function (x) { return '<div class="pm-btc"><small>' + esc(x[0]) + '</small><b>' + x[1] + '</b></div>'; }).join('') + '</div>' : '') +
      (bs && mode === 'r' && st.bench == null ? '<div class="pm-cw2">' + esc(T('pf_benchBad', { s: iso(nmB) })) + '</div>' : '') + (lost.length ? '<div class="pm-cw2">' + esc(T('pf_perfLost', { s: lost.map(pn).join(A.RTL() ? '، ' : ', ') })) + ' <button type="button" class="pm-btn sm" data-a="again">' + esc(T('pf_again')) + '</button></div>' : '') + '<p class="pm-note">' + esc(T(mode === 'v' ? 'pf_perfV' : 'pf_perfR')) + '</p>';
    var svg = $('svg', box), lg = $('.pm-folg', box), bb = $$('b', lg);
    function at(i) { var p = L[i]; lg.firstChild.textContent = day(p.d * 86400 + 43200); bb[0].innerHTML = mode === 'v' ? amt(p.v, c) : pct(p.r); if (bb[1]) bb[1].innerHTML = p[two] == null ? bd('—') : mode === 'v' ? amt(p.m, c) : pct(p.b); }
    function mv(e) { var r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) - 4) / (W - R - 8) * (n - 1)))); if (n === 1) i = 0; at(i); $('.h', svg).setAttribute('d', 'M' + X(i).toFixed(1) + ' 4V' + (Hh - B)); $('.p', svg).setAttribute('cx', X(i)); $('.p', svg).setAttribute('cy', Y(L[i][one])); }
    svg.onpointermove = svg.onpointerdown = mv; svg.onpointerleave = function () { at(n - 1); $('.h', svg).setAttribute('d', ''); $('.p', svg).setAttribute('cx', -9); }; at(n - 1);
  }
})();
