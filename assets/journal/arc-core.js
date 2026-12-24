/* Author: Omid Dabbaghchi Mokri. entekhab.net — /journal/: the life line of one plan. The arithmetic only: no page, no network, no clock
   (tests/test_journal_arc.js). The page is assets/journal/arc.js.

   A story = everything that happened to one plan, kept in its own key ek_jx_a_<plan id>:
     {v: 1, p: the plan as it was FIRST filed (never changed), ev: [events], ca: {off, done, to} (reading the candles), nl: [trades that are not
      this plan's], h: the finished result of the untouched plan}
   An event: {id, t (ms), k: kind, …}   ct on a fill or a moment: its price is not a live one but the close of the candle that began then
     r revision  {v: {e, sl, tp, lad, legs}, y: why}            f fill {d: 1 in | −1 out, p, w: share of the planned size in %, au: 1 when read
     m moment    {ty: f feeling | d decision | n note, x: which, rs: [reasons], n: text, p: price, r: R}                       from the candles}
     x called off {ty: o called off | s let go, rs, n}          a aftermath {n}          h later thought {n, im: [pictures]}
   Definitions
     1R      = planned size · |price of the first fill − the stop valid at that moment|. It never changes afterwards, whatever is revised.
               A plan with several entries is measured from their planned average, so all filled and stopped = −1R
     average = the average price of what is still open; an exit leaves it as it is, an added entry moves it
     banked  = what one exit took: its share · (price − average) ÷ 1R         R now = the open share · (price now − average) ÷ 1R
     R of a moment = where the price stood: (price − average entry) ÷ 1R's distance; before an entry, from the planned entry
   Candles: a bar is [t, open, high, low, close, length]. In every run over them:
     - an entry fills at its own planned level once price has traded through it; only candles that begin after the filing count
     - once a target has been reached, entries still waiting are called off
     - the stop comes first when one candle holds the stop and a target; a candle that opens beyond a level fills at its open
     - in the candle of an entry the stop counts and a target does not, because the order inside that candle is unknown
     - a break-even written in the plan (be: after this many R, from the average entry): the candle that reaches it moves the stop to the average
       entry from the next candle on, after the stop and the targets of that candle, as J.replay of core.js does for the playbook card; the candle
       of an entry does not count here either. A stop revised to a better place stays. Entries still waiting are called off, as after a target
   Fees are not in these figures; the result of an imported trade has them. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.JXR = factory(root.JX);
})(typeof self !== 'undefined' ? self : this, function (J) {
  'use strict';
  var R = {}, MIN = 6e4, HR = 36e5, DAY = 864e5, EPS = 1e-7;
  R.LIM = 90000; R.WATCH = 30 * DAY; R.MAXWAIT = 60 * DAY; R.NEAR = 30 * MIN; R.FEW = 5;
  R.FEEL = ['calm', 'nerv', 'fomo', 'tilt', 'bored', 'sure', 'greed', 'tired']; R.DEC = ['stop', 'part', 'close', 'add', 'held'];
  R.WHY = ['level', 'fast', 'lock', 'hope', 'news', 'chat', 'view', 'size', 'rush', 'back']; R.OFF = ['gone', 'view', 'news', 'mood', 'risk', 'better', 'time'];

  function n0(v, lo, hi) { return typeof v === 'number' && isFinite(v) && v >= lo && v <= hi; }
  function txt(s, n) { return typeof s === 'string' ? s.replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n) : ''; }
  function idOk(s) { return typeof s === 'string' && /^[\w-]{1,40}$/.test(s); }
  function pairs(a, n) { return (Array.isArray(a) ? a : []).filter(function (l) { return Array.isArray(l) && n0(l[0], 1e-15, 1e15) && n0(l[1], 1e-6, 1000); }).slice(0, n).map(function (l) { return [l[0], l[1]]; }); }
  function sum(a) { return a.reduce(function (p, x) { return p + x; }, 0); }
  R.key = function (id) { return 'ek_jx_a_' + (idOk(id) ? id : 'h' + J.hash(String(id))); };

  /* ---------------------------------------------------------------- reading what is stored: known fields and sane values only */
  function levels(v) {
    if (!v || !n0(v.e, 1e-15, 1e15) || !n0(v.sl, 1e-15, 1e15)) return null; var o = { e: v.e, sl: v.sl }, L = pairs(v.lad, 10), G = pairs(v.legs, 10);
    if (L.length) { o.lad = L; o.tp = L[0][0]; } else if (n0(v.tp, 1e-15, 1e15)) o.tp = v.tp; if (G.length > 1) o.legs = G; if (n0(v.be, 1e-6, 1000)) o.be = v.be; return o;
  }
  R.levels = levels;
  R.cleanPlan = function (p) {
    if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !p.id || p.id.length > 40 || !/^[A-Z0-9]{1,12}$/.test(p.c || '') || !n0(p.at, 9e11, 4.2e12)) return null; var o = levels(p); if (!o) return null;
    o.id = p.id; o.at = p.at; o.c = p.c; o.s = p.s === 'short' ? 'short' : 'long'; if (n0(p.rk, 0, 100)) o.rk = p.rk; if (n0(p.xp, 1, 1e4)) o.xp = p.xp; if (n0(p.cv, 1, 5)) o.cv = p.cv;
    ['pb', 'md'].forEach(function (k) { if (idOk(p[k])) o[k] = p[k]; }); var w = txt(p.why, 400); if (w) o.why = w;
    if (Array.isArray(p.ck) && p.ck.length) { o.ck = p.ck.slice(0, 12).map(function (x) { return x ? 1 : 0; }); if (Array.isArray(p.ct)) o.ct = p.ct.slice(0, 12).map(function (x) { return txt(x, 120); }); } if (p.demo) o.demo = 1; return o;
  };
  function codes(a, L) { return (Array.isArray(a) ? a : []).filter(function (x, i, A) { return L.indexOf(x) >= 0 && A.indexOf(x) === i; }).slice(0, 6); }
  R.event = function (v) {
    if (!v || typeof v !== 'object' || !idOk(v.id) || !n0(v.t, 9e11, 4.2e12)) return null; var o = { id: v.id, t: v.t, k: v.k }, s;
    if (v.k === 'r') { o.v = levels(v.v); if (!o.v) return null; s = txt(v.y, 300); if (s) o.y = s; return o; }
    if (v.k === 'f') {
      if ((v.d !== 1 && v.d !== -1) || !n0(v.p, 1e-15, 1e15) || !n0(v.w, 1e-6, 1000)) return null; o.d = v.d; o.p = v.p; o.w = v.w; ['au', 'lv'].forEach(function (k) { if (v[k]) o[k] = 1; }); if (/^(entry|stop|target|be)$/.test(v.why)) o.why = v.why; if (n0(v.ct, 9e11, 4.2e12)) o.ct = v.ct; if (n0(v.n, 1, 10)) o.n = v.n;
      s = txt(v.y, 300); if (s) o.y = s; if (idOk(v.pl)) o.pl = v.pl; if (v.fz && n0(v.fz.r, -1e5, 1e5)) { o.fz = { r: v.fz.r }; if (n0(v.fz.h, -1e5, 1e5)) o.fz.h = v.fz.h; if (/^(stop|target|be|end|done)$/.test(v.fz.w)) o.fz.w = v.fz.w; } return o;
    }
    if (v.k === 'm') {
      o.ty = v.ty === 'f' || v.ty === 'd' ? v.ty : 'n'; if (o.ty !== 'n') { if ((o.ty === 'f' ? R.FEEL : R.DEC).indexOf(v.x) < 0) return null; o.x = v.x; } o.rs = codes(v.rs, R.WHY); o.n = txt(v.n, 600); if (o.ty === 'n' && !o.n) return null;
      if (n0(v.p, 1e-15, 1e15)) { o.p = v.p; if (n0(v.r, -1e5, 1e5)) o.r = v.r; if (n0(v.ct, 9e11, 4.2e12)) o.ct = v.ct; } if (o.ty === 'd' && idOk(v.pl)) o.pl = v.pl; if (v.fz && n0(v.fz.r, -1e5, 1e5)) o.fz = { r: v.fz.r }; return o;
    }
    if (v.k === 'x') { o.ty = v.ty === 's' ? 's' : 'o'; o.rs = codes(v.rs, R.OFF); s = txt(v.n, 400); if (s) o.n = s; return o; }
    if (v.k === 'a' || v.k === 'h') { o.n = txt(v.n, v.k === 'a' ? 2000 : 1000); if (v.k === 'h') { var im = (Array.isArray(v.im) ? v.im : []).filter(idOk).slice(0, 4); if (im.length) o.im = im; } return o.n || o.im ? o : null; }
    return null;
  };
  R.clean = function (s) {
    if (!s || typeof s !== 'object') return null; var p = R.cleanPlan(s.p); if (!p) return null; var seen = {}, o = { v: 1, p: p, ev: [] };
    (Array.isArray(s.ev) ? s.ev : []).slice(0, 600).forEach(function (v) { v = R.event(v); if (v && !seen[v.id] && !((v.k === 'a' || v.k === 'x') && seen['.' + v.k])) { seen[v.id] = seen['.' + v.k] = 1; o.ev.push(v); } }); sort(o);
    var c = s.ca || {}; o.ca = {}; ['off', 'done'].forEach(function (k) { if (c[k]) o.ca[k] = 1; }); if (n0(c.to, 9e11, 4.2e12)) o.ca.to = c.to;
    o.nl = (Array.isArray(s.nl) ? s.nl : []).filter(idOk).slice(-60); if (s.h && n0(s.h.R, -1e5, 1e5)) { o.h = { R: s.h.R, w: /^(stop|target|be|end)$/.test(s.h.w) ? s.h.w : 'end' }; if (n0(s.h.t, 9e11, 4.2e12)) o.h.t = s.h.t; } return o;
  };
  R.story = function (plan) { var p = R.cleanPlan(plan); return p && { v: 1, p: p, ev: [], ca: {}, nl: [] }; };
  /* by time; what was written first stays first when two carry the same time */
  function sort(st) { st.ev = st.ev.map(function (v, i) { return [v, i]; }).sort(function (a, b) { return a[0].t - b[0].t || a[1] - b[1]; }).map(function (x) { return x[0]; }); return st; }
  R.sort = sort;

  /* ---------------------------------------------------------------- levels and their versions */
  R.targets = function (v) { return v.lad && v.lad.length ? v.lad : v.tp > 0 ? [[v.tp, 100]] : []; };
  R.legs = function (v) { return v.legs && v.legs.length ? v.legs : [[v.e, 100]]; };
  function mid(L) { return sum(L.map(function (l) { return l[0] * l[1]; })) / sum(L.map(function (l) { return l[1]; })); } R.mid = mid;
  R.dir = function (p) { return p.s === 'short' ? -1 : 1; };
  /* [{t, v: levels, y: why, ch: what changed}] — the first one is the plan as filed. The break-even rule of the plan stays in every version */
  R.versions = function (st) { var L = [{ t: st.p.at, v: levels(st.p), y: '', ch: [] }]; st.ev.forEach(function (x) { if (x.k !== 'r') return; var a = L[L.length - 1].v, v = a.be && !x.v.be ? Object.assign({}, x.v, { be: a.be }) : x.v; L.push({ t: x.t, v: v, y: x.y || '', id: x.id, ch: R.diff(a, v) }); }); return L; };
  /* a story filed before the break-even rule was kept takes it from its plan; what was worked out without it is worked out again. true: something was added */
  R.keepBe = function (st, be) { if (st.p.be || !n0(be, 1e-6, 1000)) return false; st.p.be = be; delete st.h; delete st.ca.done; st.ev.forEach(function (x) { if (x.fz && x.d < 0) { delete x.fz.h; delete x.fz.w; } }); return true; };
  R.at = function (st, t) { var L = R.versions(st), v = L[0]; L.forEach(function (x) { if (x.t <= t) v = x; }); return v.v; };
  R.last = function (st) { var L = R.versions(st); return L[L.length - 1].v; };
  /* [{k: 'e' | 'sl' | 'tp' | 'w', n: target or entry number, a: before (null: new), b: after (null: gone)}] */
  R.diff = function (a, b) {
    var o = [], cmp = function (A, B, kp, kw) { for (var i = 0; i < Math.max(A.length, B.length); i++) { var x = A[i], y = B[i], n = Math.max(A.length, B.length) > 1 ? i + 1 : 0; if (!x || !y || x[0] !== y[0]) o.push({ k: kp, n: n, a: x ? x[0] : null, b: y ? y[0] : null }); if (x && y && x[1] !== y[1]) o.push({ k: kw, n: n, a: x[1], b: y[1] }); } };
    cmp(R.legs(a), R.legs(b), 'e', 'ew'); if (a.sl !== b.sl) o.push({ k: 'sl', n: 0, a: a.sl, b: b.sl }); cmp(R.targets(a), R.targets(b), 'tp', 'w'); return o;
  };
  /* may these levels be saved? Before a fill the stop belongs on the losing side of the entry; afterwards it may follow the price into profit */
  R.valid = function (v, s, filled) {
    v = levels(v); if (!v) return false; var T = R.targets(v), w = sum(T.map(function (x) { return x[1]; })); if (!filled && (v.e - v.sl) * s <= 0) return false; if (w > 100.01) return false; if (v.legs && (sum(v.legs.map(function (x) { return x[1]; })) > 100.01 || (!filled && v.legs.some(function (l) { return (l[0] - v.sl) * s <= 0; })))) return false;
    return T.every(function (x) { return (x[0] - (filled ? v.sl : v.e)) * s > 0; });
  };

  /* ---------------------------------------------------------------- all fills as one position */
  R.fills = function (st) { return st.ev.filter(function (x) { return x.k === 'f'; }); };
  R.hand = function (st) { return st.ev.some(function (x) { return x.k === 'f' && !x.au; }); };
  /* → {n, D: 1R as a price distance, sl: the stop it was measured on, open, inn, out (% of the planned size), avg, ain, aout, banked, t0, t1, by: {id: {r, avg, open, q}}} */
  R.book = function (st) {
    var s = R.dir(st.p), b = { n: 0, D: null, sl: null, open: 0, inn: 0, out: 0, avg: null, ain: null, aout: null, banked: 0, t0: null, t1: null, by: {}, s: s }, iv = 0, ov = 0;
    R.fills(st).forEach(function (f) {
      if (f.d > 0) {
        if (b.D == null) { var v = R.at(st, f.t); b.sl = v.sl; b.D = ((v.legs ? mid(v.legs) : f.p) - v.sl) * s; if (!(b.D > 0)) b.D = Math.abs(v.e - v.sl); b.t0 = f.t; }
        b.avg = (b.open * (b.avg || 0) + f.w * f.p) / (b.open + f.w); b.open += f.w; b.inn += f.w; iv += f.w * f.p; b.ain = iv / b.inn; b.n++; b.by[f.id] = { q: f.w, avg: b.avg, open: b.open }; return;
      }
      var q = Math.min(f.w, b.open); if (!(q > EPS)) { b.by[f.id] = { bad: 1, q: 0, open: b.open }; return; }
      var r = q * (f.p - b.avg) * s / (b.D * 100); b.banked += r; b.open -= q; if (b.open < 1e-6) b.open = 0; b.out += q; ov += q * f.p; b.aout = ov / b.out; b.t1 = f.t; b.n++; b.by[f.id] = { q: q, r: r, avg: b.avg, open: b.open };
    });
    return b;
  };
  R.openR = function (b, px) { return b.open > 0 && px > 0 ? b.open * (px - b.avg) * b.s / (b.D * 100) : 0; };
  /* where a price stands, in R, seen from the entry */
  R.priceR = function (st, b, px) { if (!(px > 0)) return null; if (b.n) return (px - b.avg) * b.s / b.D; var v = R.last(st), d = Math.abs(v.e - v.sl); return d > 0 ? (px - v.e) * R.dir(st.p) / d : null; };
  R.openAt = function (st, t) { var q = 0; R.fills(st).forEach(function (f) { if (f.t <= t) q = f.d > 0 ? q + f.w : Math.max(0, q - f.w); }); return q > EPS; };

  /* wait: not in yet · in: open · taken: over, was in · skip, off, exp: over, never in */
  R.status = function (p, st, trades, now) {
    var b = st ? R.book(st) : null, x = st && st.ev.filter(function (v) { return v.k === 'x'; })[0]; if (trades && trades.length) return 'taken'; if (b && b.n) return b.open > 0 ? 'in' : 'taken';
    if (x) return x.ty === 's' ? 'skip' : 'off'; if (p && p.cx) return 'off'; if (p && p.st === 'done') return 'taken'; var q = p || st.p; return q.xp && q.at + q.xp * HR < now ? 'exp' : 'wait';
  };
  R.over = function (s) { return s !== 'wait' && s !== 'in'; };

  /* ---------------------------------------------------------------- running levels over candles */
  function mark(o, b, fine) { if (!o.need && b[5] > fine && !b[6]) o.need = [b[0], b[5]]; }
  function beyond(s, b, px, up) { return up ? (s > 0 ? b[1] > px : b[1] < px) : (s > 0 ? b[1] < px : b[1] > px); }     /* opens past a target (up) or past the stop */
  function hitS(s, b, px) { return s > 0 ? b[3] <= px : b[2] >= px; } function hitT(s, b, px) { return s > 0 ? b[2] >= px : b[3] <= px; }
  /* one candle for an open position: the stop, then the targets, then the break-even. Z: {s, open, base (what the target shares are a part of), hit: {},
     avg, be (price distance after which the stop goes to avg, 0: never), bs (that stop, once it stands), mk (tells of a candle that set it)}; add(px, w, why, n) */
  function step(Z, b, sl, T, fresh, add) {
    var be = Z.bs != null && (Z.bs - sl) * Z.s > 0; if (be) sl = Z.bs; if (hitS(Z.s, b, sl)) { add(!fresh && beyond(Z.s, b, sl, 0) ? b[1] : sl, Z.open, be ? 'be' : 'stop', 0); Z.open = 0; return; }
    if (fresh) return; var full = sum(T.map(function (x) { return x[1]; })) >= 99.9;
    T.forEach(function (x, i) { if (Z.hit[i] || Z.open <= EPS || !hitT(Z.s, b, x[0])) return; Z.hit[i] = 1; var left = T.filter(function (_, k) { return !Z.hit[k]; }).length, w = full && !left ? Z.open : Math.min(Z.open, x[1] / 100 * Z.base); add(beyond(Z.s, b, x[0], 1) ? b[1] : x[0], w, 'target', i + 1); Z.open -= w; if (Z.open < 1e-6) Z.open = 0; });
    if (Z.be > 0 && Z.bs == null && Z.open > EPS && hitT(Z.s, b, Z.avg + Z.s * Z.be)) { Z.bs = Z.avg; if (Z.mk) Z.mk(b); }
  }
  /* the waiting entries of a plan, then its stop and targets, on the candles since the filing. Levels are the ones valid at each candle.
     → {f: fills, why: 'wait' | 'exp' | 'in' | 'stop' | 'target' | 'be', done, to, need: [t, length] of the first candle too long to trust} */
  R.settle = function (st, B, now, fine) {
    var p = st.p, s = R.dir(p), x = st.ev.filter(function (v) { return v.k === 'x'; })[0], end = Math.min(p.at + (p.xp ? p.xp * HR : R.MAXWAIT), x ? x.t : Infinity), o = { f: [], why: 'wait', done: 0, to: p.at, need: null }, Z = { s: s, open: 0, base: 0, hit: {}, avg: 0, D: 0, be: 0, bs: null, mk: function (b) { mark(o, b, fine); } }, got = {}, prev = null; fine = fine || MIN;
    function add(b, d, px, w, why, n) { mark(o, b, fine); var f = { t: b[0], d: d, p: px, w: w, au: 1, why: why }; if (n) f.n = n; o.f.push(f); }
    for (var i = 0; i < B.length && !o.done; i++) {
      var b = B[i]; if (b[0] < p.at) { if (b[0] + b[5] > p.at) prev = b[4]; continue; } var v = R.at(st, b[0]), fresh = 0, lo = Math.min(b[3], prev == null ? b[3] : prev), hi = Math.max(b[2], prev == null ? b[2] : prev);
      if (b[0] < end) R.legs(v).forEach(function (l, k) { if (got[k] || Z.gone || lo > l[0] || hi < l[0]) return; got[k] = 1; fresh = 1; if (!Z.D) { Z.D = ((v.legs ? mid(v.legs) : l[0]) - v.sl) * s; if (!(Z.D > 0)) Z.D = Math.abs(v.e - v.sl); } Z.avg = (Z.open * Z.avg + l[1] * l[0]) / (Z.open + l[1]); Z.open += l[1]; Z.base += l[1]; add(b, 1, l[0], l[1], 'entry', R.legs(v).length > 1 ? k + 1 : 0); });
      else if (!Z.base) { o.why = 'exp'; o.done = 1; break; }
      if (Z.open > 0) { Z.be = (v.be || 0) * Z.D; step(Z, b, v.sl, R.targets(v), fresh, function (px, w, why, n) { add(b, -1, px, w, why, n); o.why = why; }); if (!Z.open) o.done = 1; else o.why = 'in'; if (Object.keys(Z.hit).length || Z.bs != null) Z.gone = 1; }
      prev = b[4]; o.to = b[0] + b[5];
    }
    if (!o.done && !Z.base && now >= end && o.to >= Math.min(end, now) - HR) { o.why = 'exp'; o.done = 1; } return o;
  };
  /* the automatic fills of a story replaced by what the candles say; ids come from what they are, so nothing changes when nothing changed */
  R.putAuto = function (st, r) {
    var old = {}; R.fills(st).forEach(function (f) { if (f.au) old[f.id] = f; }); st.ev = st.ev.filter(function (x) { return !(x.k === 'f' && x.au); });
    r.f.forEach(function (f) { var id = 'c' + J.hash([st.p.id, f.t, f.d, f.why, f.n || 0].join('|')), k = old[id]; f = Object.assign({ id: id, k: 'f' }, f); if (k) ['pl', 'y', 'fz'].forEach(function (z) { if (k[z] != null) f[z] = k[z]; }); st.ev.push(f); }); st.ca.to = r.to; if (r.done) st.ca.done = 1; else delete st.ca.done; return sort(st);
  };
  /* a fill made by hand takes the book over: an entry replaces everything read from the candles, an exit keeps what was read before it */
  R.addHand = function (st, f) { st.ev = st.ev.filter(function (x) { return !(x.k === 'f' && x.au) || (f.d < 0 && x.t <= f.t); }); st.ev.push(f); thaw(st); return sort(st); };
  /* frozen figures belong to the fills they were worked out from */
  function thaw(st) { delete st.h; st.ev.forEach(function (x) { delete x.fz; }); } R.thaw = thaw;

  /* the written stop, targets and break-even (as they stood at the first fill) on the visitor's own entries → {R, why, end, px, open, need} */
  R.held = function (st, B, fine) {
    var b0 = R.book(st); if (!b0.n) return null; var v = R.at(st, b0.t0), E = R.fills(st).filter(function (f) { return f.d > 0; }), Z = { s: b0.s, open: 0, base: 0, hit: {}, avg: 0, be: (v.be || 0) * b0.D, bs: null, mk: function (b) { mark(o, b, fine); } }, k = 0, o = { R: 0, why: 'open', end: null, px: null, open: 0, need: null, seen: 0 }, last = null; fine = fine || MIN;
    for (var i = 0; i < B.length; i++) {
      var b = B[i], fresh = 0; if (b[0] + b[5] <= b0.t0) continue; o.seen = 1;
      while (k < E.length && E[k].t < b[0] + b[5]) { Z.avg = (Z.open * Z.avg + E[k].w * E[k].p) / (Z.open + E[k].w); Z.open += E[k].w; Z.base += E[k].w; k++; fresh = 1; }
      if (Z.open > 0) step(Z, b, v.sl, R.targets(v), fresh, function (px, w, why) { mark(o, b, fine); o.R += w * (px - Z.avg) * b0.s / (b0.D * 100); o.why = why; o.end = b[0]; o.px = px; });
      last = b; if (!Z.open && Z.base) break;
    }
    if (!o.seen) return null; if (Z.open > 0) { o.R += Z.open * (last[4] - Z.avg) * b0.s / (b0.D * 100); o.why = 'open'; o.end = last[0] + last[5]; o.px = last[4]; o.open = Z.open; } return o;
  };
  /* one exit: what the same share would have brought from that moment on, had the written plan been left to run. The part the plan itself had meant
     to sell by that price, less what was sold before, counts at the visitor's own price; the rest rides the targets not reached yet and the stop.
     {done: 1}: nothing was left to ride, because the exit was the plan's own or the written plan was over by then */
  R.ride = function (st, B, id, fine) {
    var bk = R.book(st), f = st.ev.filter(function (x) { return x.id === id; })[0], g = bk.by[id]; if (!f || !g || !(g.q > 0) || f.d > 0) return null;
    var v = R.at(st, bk.t0), T = R.targets(v), hit = {}, o = { R: 0, why: 'open', end: null, need: null, seen: 0 }, last = null, stop = (f.p - v.sl) * bk.s <= 0, inn = 0, before = 0, past = 0, be = (v.be || 0) * bk.D, bs = null; fine = fine || MIN;
    function ain(t) { var q = 0, a = 0; R.fills(st).forEach(function (x) { if (x.d > 0 && x.t < t) { a += x.w * x.p; q += x.w; } }); return a / q; }
    B.forEach(function (b) {
      if (b[0] + b[5] <= bk.t0 || b[0] + b[5] > f.t) return; if (hitS(bk.s, b, bs != null && (bs - v.sl) * bk.s > 0 ? bs : v.sl)) stop = true; if (b[0] >= bk.t0) T.forEach(function (x, i) { if (hitT(bk.s, b, x[0])) hit[i] = 1; });
      if (be > 0 && bs == null && b[0] > bk.t0) { var a = ain(b[0] + b[5]); if (hitT(bk.s, b, a + bk.s * be)) bs = a; }
    });
    if (be > 0 && bs == null && (f.p - g.avg - bk.s * be) * bk.s >= 0) bs = g.avg; if (bs != null && (f.p - bs) * bk.s <= 0) stop = true;
    T.forEach(function (x, i) { if ((f.p - x[0]) * bk.s >= 0) hit[i] = 1; }); var used = sum(T.map(function (x, i) { return hit[i] ? x[1] : 0; })); if (stop || used >= 99.9) return { done: 1 };
    R.fills(st).forEach(function (x) { if (x === f) past = 1; if (past) return; if (x.d > 0) inn += x.w; else before += (bk.by[x.id] || {}).q || 0; });
    var own = Math.max(0, Math.min(g.q, used / 100 * inn - before)), left = g.q - own; if (left <= 1e-6) return { done: 1 }; o.R = own * (f.p - g.avg) * bk.s / (bk.D * 100);
    var Z = { s: bk.s, open: left, base: left * 100 / (100 - used), hit: hit, avg: g.avg, be: be, bs: bs, mk: function (b) { mark(o, b, fine); } };
    for (var i = 0; i < B.length && Z.open > 0; i++) { var b = B[i]; if (b[0] < f.t) continue; o.seen = 1; last = b; step(Z, b, v.sl, T, 0, function (px, w, why) { mark(o, b, fine); o.R += w * (px - g.avg) * bk.s / (bk.D * 100); o.why = why; o.end = b[0]; }); }
    if (!o.seen) return null; if (Z.open > 0) { o.R += Z.open * (last[4] - g.avg) * bk.s / (bk.D * 100); o.why = 'open'; o.end = last[0] + last[5]; } return o;
  };
  /* a long candle replaced by the short ones inside it; when there are none it is kept and no longer asked for */
  R.splice = function (B, t, F) { var o = []; B.forEach(function (b) { if (b[0] !== t) { o.push(b); return; } var I = F.filter(function (x) { return x[0] >= t && x[0] < t + b[5]; }); if (I.length) I.forEach(function (x) { o.push(x); }); else { b = b.slice(); b[6] = 1; o.push(b); } }); return o; };

  /* what an ended plan came to, kept for good. An exit's comparison waits until the untouched plan has ended too, or 30 days have passed.
     → the number of figures that were added */
  R.freeze = function (st, B, now) {
    var b = R.book(st), n = 0; if (!b.n || b.open > 0) return 0; var over = function (r, t) { return r && (r.why !== 'open' || (now >= t + R.WATCH && r.end >= t + R.WATCH - DAY)); };
    st.ev.forEach(function (x) {
      if (x.k === 'f' && !(b.by[x.id] || {}).bad) { var r = x.d > 0 ? b.banked : b.by[x.id].r; if (!x.fz) { x.fz = { r: r }; n++; } if (x.d < 0 && x.fz.w == null && B) { var z = R.ride(st, B, x.id); if (z && z.done) { x.fz.w = 'done'; n++; } else if (over(z, x.t)) { x.fz.h = z.R; x.fz.w = z.why === 'open' ? 'end' : z.why; n++; } } }
      if (x.k === 'm' && x.ty === 'd' && x.pl && !x.fz) { x.fz = { r: b.banked }; n++; }
    });
    if (!st.h && B) { var h = R.held(st, B); if (over(h, b.t1)) { st.h = { R: h.R, w: h.why === 'open' ? 'end' : h.why, t: h.end }; n++; } } return n;
  };
  R.frozen = function (st) { var b = R.book(st); return !!(b.n && !b.open && st.h && st.ev.every(function (x) { return x.k !== 'f' || (b.by[x.id] || {}).bad || (x.fz && (x.d > 0 || x.fz.w != null)); })); };

  /* ---------------------------------------------------------------- the ledger of a play */
  R.wilson = function (k, n) { if (!n) return null; var z = 1.959963984540054, p = k / n, d = 1 + z * z / n, m = (p + z * z / (2 * n)) / d, h = z / d * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [Math.max(0, m - h), Math.min(1, m + h)]; };
  function tally(A) { var F = A.filter(function (x) { return x.r != null; }), k = F.filter(function (x) { return x.r > 0; }).length, E = A.filter(function (x) { return x.out && x.d != null; }); return { n: A.length, done: F.length, wait: A.length - F.length, avg: J.mean(F.map(function (x) { return x.r; })), pos: F.length ? k / F.length : null, rng: R.wilson(k, F.length), k: k, en: E.length, ed: J.mean(E.map(function (x) { return x.d; })), ew: A.filter(function (x) { return x.out && x.d == null && !x.nov; }).length }; }
  /* S: [{st, pb}] every story. Entry and decision: the whole result of the plan; exit: what that exit banked. Only frozen figures count */
  R.ledger = function (S, id) {
    var A = []; S.forEach(function (z) { var bk = null; z.st.ev.forEach(function (x) { if (x.pl !== id) return; bk = bk || R.book(z.st); if (x.k === 'f' && (bk.by[x.id] || {}).bad) return; var out = x.k === 'f' && x.d < 0; A.push({ st: z.st, x: x, pb: z.pb || '', out: out, r: x.fz ? x.fz.r : null, d: out && x.fz && x.fz.h != null ? x.fz.r - x.fz.h : null, nov: x.fz && x.fz.w === 'done' }); }); });
    var o = tally(A), G = {}; A.forEach(function (x) { (G[x.pb] = G[x.pb] || []).push(x); }); o.uses = A; o.pbs = Object.keys(G).map(function (k) { return Object.assign({ pb: k }, tally(G[k])); }).sort(function (a, b) { return b.n - a.n; }); return o;
  };

  /* ---------------------------------------------------------------- all moments of all plans. S: [{st, trades: [{t0, t1}]}] */
  R.review = function (S) {
    var G = {}, P = [], all = 0; S.forEach(function (z) {
      var ex = R.fills(z.st).filter(function (f) { return f.d < 0 && !f.au; }).map(function (f) { return f.t; }); (z.trades || []).forEach(function (t) { if (t.t1 && !t.d0) ex.push(t.t1); });
      z.st.ev.forEach(function (m) {
        if (m.k !== 'm') return; all++; if (m.ty === 'n') return; var k = m.ty + '_' + m.x, g = G[k] = G[k] || { ty: m.ty, x: m.x, n: 0, r: [], of: 0, ex: 0, rs: {} }; g.n++; if (m.r != null) g.r.push(m.r); (m.rs || []).forEach(function (c) { g.rs[c] = (g.rs[c] || 0) + 1; });
        if (m.ty === 'f' && (R.openAt(z.st, m.t) || (z.trades || []).some(function (t) { return t.t0 && t.t0 <= m.t && t.t1 > m.t; }))) { g.of++; if (ex.some(function (t) { return t >= m.t && t <= m.t + R.NEAR; })) g.ex++; }
      });
    });
    var L = Object.keys(G).map(function (k) { var g = G[k]; g.med = J.q(g.r, 0.5); g.nr = g.r.length; g.rs = Object.keys(g.rs).map(function (c) { return [c, g.rs[c]]; }).sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); }); g.ok = g.n >= R.FEW; return g; }).sort(function (a, b) { return b.n - a.n || (a.x < b.x ? -1 : 1); });
    L.forEach(function (g) {
      if (g.of >= R.FEW && g.ex / g.of >= 0.5) P.push({ k: 'exit', ty: g.ty, x: g.x, n: g.ex, of: g.of }); if (g.nr >= R.FEW && Math.abs(g.med) >= 0.25) P.push({ k: g.med < 0 ? 'below' : 'above', ty: g.ty, x: g.x, n: g.nr, med: g.med });
      if (g.n >= R.FEW && g.rs[0] && g.rs[0][1] / g.n >= 0.5) P.push({ k: 'why', ty: g.ty, x: g.x, rs: g.rs[0][0], n: g.rs[0][1], of: g.n });
    });
    return { all: all, by: L, pat: P };
  };

  /* ---------------------------------------------------------------- which imported trades look like this plan's. Coin and side must be the same; then the price
     (0.3% or a quarter of 1R; from a plan without fills 0.5% or 35% of the stop's distance) and the time (30 minutes; without fills: any time while
     the plan was alive). → [{t, why: [{k, v}]}], the closest first */
  R.match = function (st, L) {
    var p = st.p, s = R.dir(p), b = R.book(st), v = R.last(st), D = b.D || Math.abs(v.e - v.sl), ref = b.n ? b.ain : v.e, near = b.n ? Math.max(ref * 0.003, D * 0.25) : Math.max(ref * 0.005, D * 0.35), end = p.at + (p.xp ? p.xp * HR : R.MAXWAIT), out = [];
    L.forEach(function (t) {
      if (t.pl || t.rr != null || t.y !== p.c || t.s !== s || st.nl.indexOf(t.id) >= 0 || !(t.e > 0) || t.k === 'b') return; var dp = Math.abs(t.e - ref), W = [{ k: 'coin' }, { k: 'side' }], dt; if (dp > near) return; W.push({ k: 'price', v: (t.e - ref) / ref });
      if (b.n) {
        if (t.t0 && !t.d0) { dt = Math.abs(t.t0 - b.t0); if (dt > R.NEAR) return; W.push({ k: 'time', v: dt }); } else { dt = 0; if (Math.floor(t.t1 / DAY) !== Math.floor((b.t1 || b.t0) / DAY)) return; W.push({ k: 'day' }); }
        if (b.aout) { var X = R.fills(st).filter(function (f) { return f.d < 0 && t.t1 && !t.d0 && Math.abs(f.t - t.t1) <= R.NEAR && Math.abs(f.p - t.x) <= near; })[0]; if (X) W.push({ k: 'exit', v: (t.x - X.p) / X.p }); }
      } else { if (!t.t0 || t.t0 < p.at - 5 * MIN || t.t0 > end) return; dt = t.t0 - p.at; W.push({ k: 'life' }); }
      out.push({ t: t, why: W, sc: W.length * 10 - dp / near - dt / (b.n ? R.NEAR : R.MAXWAIT) });
    });
    return out.sort(function (x, y) { return y.sc - x.sc; });
  };
  return R;
});
