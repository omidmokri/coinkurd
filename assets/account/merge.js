/* entekhab.net — account data merge rules, shared by the browser (assets/account/sync.js) and the account
   Worker (cloudflare/account). Pure functions, no I/O. Author: Omid Dabbaghchi Mokri.

   A saved item is one localStorage entry: a key, its text value (null when deleted) and the time it last changed.
   Two rules:
   - Day to day, the newer change of a key wins (last-writer-wins), so a deletion on one device stays deleted.
   - A visitor's own Pine scripts (ek_ps_…) are never overwritten unseen: see mergeScript below.
   - When two sets of data meet for the first time (a device signs in, or two accounts are joined), nothing may be
     lost: lists are united, objects are merged field by field (the newer side wins a field both have), and for a
     plain value the newer one is kept. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EKMerge = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var KEY_RE = /^(ek|ck|ekn|wl|ps)_[A-Za-z0-9_.:-]{1,80}$/;
  // device-only flags, caches and the display language (each device keeps its own): never leave the device
  var SKIP_RE = /^(ek_sync|ek_acct|ek_gpu|ek_bf_gpu|ek_ar_test|ek_splash_|ek_ios_dismiss|ek_app_dismiss|ek_upd_seen|ek_uic$|ek_pro_px$|ek_reach$|ck_lang$|ek_pro_lang$)|_cache$/;
  var MAX_VALUE = 100 * 1024;          // characters of one value
  var MAX_DEPTH = 6;

  function syncable(k) { return typeof k === 'string' && KEY_RE.test(k) && !SKIP_RE.test(k); }

  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }

  function stable(x) {
    if (Array.isArray(x)) return '[' + x.map(stable).join(',') + ']';
    if (isObj(x)) return '{' + Object.keys(x).sort().map(function (k) { return JSON.stringify(k) + ':' + stable(x[k]); }).join(',') + '}';
    return JSON.stringify(x === undefined ? null : x);
  }

  // an object in a list is the same item on both sides when it carries the same id-like field
  var ID_FIELDS = ['id', 'uid', 'key', 'slug', 'created', 'at', 'ts', 'time'];
  function itemId(x) {
    if (isObj(x)) {
      for (var i = 0; i < ID_FIELDS.length; i++) {
        var v = x[ID_FIELDS[i]];
        if (typeof v === 'string' || (typeof v === 'number' && isFinite(v))) return ID_FIELDS[i] + '\u0000' + v;
      }
    }
    return 'v\u0000' + stable(x);
  }

  // newer list first (its order and its version of a shared item win), then what only the older list has
  function uniteLists(newer, older) {
    var seen = Object.create(null), out = [];
    function add(x) { var id = itemId(x); if (!seen[id]) { seen[id] = 1; out.push(x); } }
    newer.forEach(add); older.forEach(add);
    return out;
  }

  function mergeValues(newer, older, depth) {
    if (depth > MAX_DEPTH) return newer;
    if (Array.isArray(newer) && Array.isArray(older)) return uniteLists(newer, older);
    if (isObj(newer) && isObj(older)) {
      var out = {};
      Object.keys(older).forEach(function (k) { out[k] = older[k]; });
      Object.keys(newer).forEach(function (k) {
        out[k] = Object.prototype.hasOwnProperty.call(older, k) ? mergeValues(newer[k], older[k], depth + 1) : newer[k];
      });
      return out;
    }
    return newer === undefined ? older : newer;
  }

  function parse(s) { try { return { ok: true, v: JSON.parse(s) }; } catch (e) { return { ok: false }; } }

  /* Join two versions of one key on first contact. a and b are {v: string|null, t: number}.
     Returns {v, t}: the value to keep everywhere. */
  function joinKey(a, b) {
    if (!a) return b;
    if (!b) return a;
    var an = a.t > b.t || (a.t === b.t && String(a.v) >= String(b.v));
    var newer = an ? a : b, older = an ? b : a;
    if (newer.v === older.v) return newer;
    if (newer.v && older.v && scriptObj(newer.v) && scriptObj(older.v) && scriptObj(newer.v).v === 1 && scriptObj(newer.v).u) return num(scriptObj(older.v).u) > num(scriptObj(newer.v).u) ? older : newer;   // a script is never mixed line by line
    if (newer.v == null) return older.v == null ? newer : older;      // first contact: a deletion never wipes data
    if (older.v == null) return newer;
    var pn = parse(newer.v), po = parse(older.v);
    if (pn.ok && po.ok && isBook(pn.v) && isBook(po.v)) {               // a portfolio book has its own rule (below)
      var bk = mergePf(newer.v, older.v);
      if (bk.length <= MAX_VALUE) return { v: bk, t: Math.max(a.t, b.t) };
    }
    if (pn.ok && po.ok && ((Array.isArray(pn.v) && Array.isArray(po.v)) || (isObj(pn.v) && isObj(po.v)))) {
      var s = JSON.stringify(mergeValues(pn.v, po.v, 0));
      if (s.length <= MAX_VALUE) return { v: s, t: Math.max(a.t, b.t) };
    }
    return newer;
  }

  /* Day-to-day rule: does change c replace the stored s? */
  function wins(c, s) {
    if (!s) return true;
    return c.t > s.t;                   // equal times: the stored copy stays, so every copy ends the same
  }

  // a small, fast fingerprint of a value (FNV-1a 32-bit + length), to notice local changes
  function fp(s) {
    if (s == null) return '';
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(36) + '.' + s.length.toString(36);
  }

  /* /market drawings (owner 2026-12-13: a chart's drawings must never be lost). They live in 16 keys ek_pd_0 … ek_pd_f,
     each {SYM: {L: [drawing…], X: {id: deleted at}}}, and every drawing carries u, the time it last changed (ms).
     Two copies of a key always join without loss, whichever device or tab wrote last: every drawing is kept, the newer
     version of one drawing wins, and a deletion wins only over an older version. The result is the same whichever copy
     comes first, so devices settle on one value instead of passing it back and forth. */
  var DRAW_RE = /^ek_pd_[0-9a-f]$/, TOMB_MS = 120 * 864e5;
  function isDraw(k) { return typeof k === 'string' && DRAW_RE.test(k); }
  function drawObj(s) { if (s == null) return {}; var p = typeof s === 'string' ? parse(s) : { ok: true, v: s }; return p.ok && isObj(p.v) ? p.v : {}; }
  function num(x) { x = +x; return isFinite(x) ? x : 0; }
  function stampOf(L, X) { var m = 0; L.forEach(function (x) { m = Math.max(m, num(x.u)); }); Object.keys(X).forEach(function (i) { m = Math.max(m, num(X[i])); }); return m; }
  function mergeSym(a, b, now) {
    a = isObj(a) ? a : {}; b = isObj(b) ? b : {};
    var La = Array.isArray(a.L) ? a.L.filter(function (x) { return isObj(x) && x.id != null; }) : [],
        Lb = Array.isArray(b.L) ? b.L.filter(function (x) { return isObj(x) && x.id != null; }) : [],
        Xa = isObj(a.X) ? a.X : {}, Xb = isObj(b.X) ? b.X : {}, X = {}, cut = now - TOMB_MS;
    [Xa, Xb].forEach(function (o) { Object.keys(o).forEach(function (i) { var t = num(o[i]); if (t > cut && !(X[i] >= t)) X[i] = t; }); });
    var sa = stampOf(La, Xa), sb = stampOf(Lb, Xb);
    var aFirst = sa > sb || (sa === sb && stable(a) >= stable(b)), first = aFirst ? La : Lb, second = aFirst ? Lb : La;
    var best = {};
    function pick(x) { var id = String(x.id), o = best[id]; if (!o || num(x.u) > num(o.u) || (num(x.u) === num(o.u) && stable(x) > stable(o))) best[id] = x; }
    La.forEach(pick); Lb.forEach(pick);
    var out = [], seen = {};
    function add(x) { var id = String(x.id); if (seen[id]) return; seen[id] = 1; var y = best[id]; if (X[id] != null && X[id] >= num(y.u)) return; out.push(y); }
    first.forEach(add);
    second.filter(function (x) { return !seen[String(x.id)]; }).sort(function (p, q) { return String(p.id) < String(q.id) ? -1 : String(p.id) > String(q.id) ? 1 : 0; }).forEach(add);
    return { L: out, X: X };
  }
  function mergeDraw(sa, sb) {
    var a = drawObj(sa), b = drawObj(sb), out = {}, now = Date.now();
    Object.keys(a).concat(Object.keys(b)).forEach(function (s) {
      if (out[s]) return;
      var m = mergeSym(a[s], b[s], now);
      if (m.L.length || Object.keys(m.X).length) out[s] = m;
    });
    return stable(out);
  }

  /* the visitor's Pine scripts of /market/ (assets/pro/upine.js): one key each, ek_ps_<id>, {n: name, s or z: the text, u: when it
     was changed}. When both sides hold a different text and neither is simply the older state of the other, the newer one keeps
     the name and the other is kept beside it as a script of its own; its id comes from its text, so every device makes the same
     second copy and copies do not multiply. Omid Dabbaghchi Mokri */
  var SCRIPT_RE = /^ek_ps_[a-z0-9]{4,24}$/;
  function isScript(k) { return typeof k === 'string' && SCRIPT_RE.test(k); }
  function scriptObj(s) { var p = s == null ? { ok: false } : parse(s); return p.ok && isObj(p.v) && (typeof p.v.s === 'string' || typeof p.v.z === 'string') ? p.v : null; }
  /* → {v: what this key holds from now on, copy: null or {k, v}} */
  function mergeScript(k, a, b) {
    if (a === b || b == null) return { v: a, copy: null }; if (a == null) return { v: b, copy: null };
    var x = scriptObj(a), y = scriptObj(b); if (!x || !y) return { v: x || !y ? a : b, copy: null };
    var first = num(x.u) > num(y.u) || (num(x.u) === num(y.u) && a > b), n = first ? x : y, o = first ? y : x, nv = first ? a : b;
    if ((n.s != null ? n.s : '\u0000' + n.z) === (o.s != null ? o.s : '\u0000' + o.z)) return { v: nv, copy: null };       // the same text: only its name or its notes differ
    var c = {}; Object.keys(o).forEach(function (q) { c[q] = o[q]; }); c.n = (String(o.n || 'Script').slice(0, 70) + ' (2)').replace(/ \(2\) \(2\)$/, ' (3)'); c.cp = 1; delete c.e;
    var h = fp(o.s != null ? o.s : o.z).split('.')[0], id = k.slice(6).replace(/x[a-z0-9]{6}$/, '').slice(0, 16) + 'x' + ('000000' + h).slice(-6);
    return { v: nv, copy: { k: 'ek_ps_' + id, v: JSON.stringify(c) } };
  }

  /* /market portfolio (Omid Dabbaghchi Mokri): one key, ek_pro_pf = {v: 2, lists: [{id, n, cur, u, tx: [transaction…], rows}], X: {id: deleted at}}.
     Every list and every transaction carries an id and u, the time it last changed, so two copies always join without
     loss, as the drawings do. Until December 2026 it was {lists: [{n, rows: [{s, q, p}]}], cur}: a coin, an amount and an
     average price. pfUp turns such a row into an undated opening purchase whose id comes from its content, so two devices
     that upgrade the same old copy on their own arrive at the same book. assets/pro/portfolio.js holds the same pfUp. */
  var PF_KEY = 'ek_pro_pf';
  function isPf(k) { return k === PF_KEY; }
  function isBook(o) { return isObj(o) && Array.isArray(o.lists) && o.lists.every(function (l) { return isObj(l) && (Array.isArray(l.rows) || Array.isArray(l.tx)); }); }
  function pfUp(o) {
    var out = { X: {}, lists: [], v: 2 }; if (!isBook(o)) return out;
    if (isObj(o.X)) Object.keys(o.X).forEach(function (i) { var t = num(o.X[i]); if (t > 0) out.X[i] = t; });
    o.lists.forEach(function (l) {
      if (Array.isArray(l.tx) && l.id != null) { out.lists.push({ cur: String(l.cur || 'USDT'), id: String(l.id), n: String(l.n || ''), rows: Array.isArray(l.rows) ? l.rows : [], tx: l.tx.filter(function (x) { return isObj(x) && x.id != null; }), u: num(l.u) }); return; }
      var R = (l.rows || []).filter(function (r) { return isObj(r) && typeof r.s === 'string' && num(r.q) > 0 && num(r.p) >= 0; }).map(function (r) { return { p: num(r.p), q: num(r.q), s: r.s }; }), id = 'm' + fp(String(l.n || '') + '|' + JSON.stringify(R));
      out.lists.push({ cur: 'USDT', id: id, n: String(l.n || ''), rows: R, tx: R.map(function (r, i) { return { id: 'o' + fp(id + i), k: 'b', o: 1, p: r.p, q: r.q, s: r.s, t: 0, u: 0 }; }), u: 0 });
    });
    return out;
  }
  function pfOrder(a, b) { return num(a.t) - num(b.t) || (String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0); }
  function mergePf(sa, sb) {
    if (sa === sb) return sa;
    var pa = parse(sa), pb = parse(sb); if (!pa.ok || !isBook(pa.v)) return sb; if (!pb.ok || !isBook(pb.v)) return sa;
    var A = pfUp(pa.v), B = pfUp(pb.v), X = {}, cut = Date.now() - TOMB_MS;
    [A.X, B.X].forEach(function (o) { Object.keys(o).forEach(function (i) { if (o[i] > cut && !(X[i] >= o[i])) X[i] = o[i]; }); });
    /* a page that was still open on the old version writes only what is held: that is no second portfolio */
    function echo(l, other) { return l.id.charAt(0) === 'm' && l.tx.length && l.tx.every(function (x) { return !x.u; }) && !other.lists.some(function (m) { return m.id === l.id; }) && other.lists.some(function (m) { return m.n === l.n && stable(m.rows) === stable(l.rows); }); }
    var La = A.lists.filter(function (l) { return !echo(l, B); }), Lb = B.lists.filter(function (l) { return !echo(l, A); });
    function best(p, q) { return !p ? q : !q ? p : num(p.u) !== num(q.u) ? (num(p.u) > num(q.u) ? p : q) : stable(p) >= stable(q) ? p : q; }
    var by = {}; La.concat(Lb).forEach(function (l) { by[l.id] = 1; });
    var out = Object.keys(by).map(function (id) {
      var a = La.filter(function (l) { return l.id === id; })[0], b = Lb.filter(function (l) { return l.id === id; })[0], head = best(a, b), T = {}, last = num(head.u);
      [a, b].forEach(function (l) { if (l) l.tx.forEach(function (x) { T[x.id] = best(T[x.id], x); }); });
      var tx = Object.keys(T).map(function (i) { return T[i]; }).filter(function (x) { last = Math.max(last, num(x.u)); return !(X[x.id] >= num(x.u) && X[x.id] > 0); }).sort(pfOrder);
      if (X[id] > 0 && X[id] >= last) return null;                       /* deleted, and nothing in it changed after that */
      /* rows (what is held) belongs to its own transactions: a joined list gets it again from portfolio.js at the next change */
      var rows = [a, b].filter(function (l) { return l && stable(l.tx) === stable(tx); }).map(function (l) { return l.rows; }).sort(function (p, q) { return stable(p) < stable(q) ? 1 : -1; })[0] || [];
      return { cur: head.cur, id: id, n: head.n, rows: rows, tx: tx, u: num(head.u) };
    }).filter(Boolean).sort(function (p, q) { return p.id < q.id ? -1 : p.id > q.id ? 1 : 0; });
    return stable({ X: X, cur: 0, lists: out, v: 2 });
  }
  /* The notes (assets/pad/pad-app.js, Omid Dabbaghchi Mokri, 2026-12-26). Each of ek_pad_0 … ek_pad_15 and ek_padp_0 … ek_padp_5 is a
     list of many notes, so «the newer list wins» threw away what the other device had written in the meantime. Two copies
     join note by note: the newer version of one note wins, one of the same moment that is deleted wins, and a deletion is a
     newer version too. w says which device's changes a version has seen: when each side changed a note without having seen the
     other, the older text is kept as a note of its own beside it. Both devices come to the same result. */
  var PAD_RE = /^ek_padp?_\d{1,2}$/;
  function isPad(k) { return typeof k === 'string' && PAD_RE.test(k); }
  function gone(x) { return x.k === 'x' || !!x.z; }
  function blind(win, los) {                       // the winner has not seen the loser's last change
    if (!isObj(win.w) || !isObj(los.w)) return false;
    return Object.keys(los.w).some(function (d) { return num(los.w[d]) === num(los.u) && !(num(win.w[d]) >= num(los.u)); });
  }
  function mergePad(sa, sb) {
    if (sa == null) return sb; if (sb == null || sa === sb) return sa;
    var pa = parse(sa), pb = parse(sb); if (!pa.ok || !Array.isArray(pa.v)) return pb.ok && Array.isArray(pb.v) ? sb : sa; if (!pb.ok || !Array.isArray(pb.v)) return sa;
    var m = {}, twins = [];
    function better(x, y) { return num(x.u) !== num(y.u) ? num(x.u) > num(y.u) : gone(x) !== gone(y) ? gone(x) : stable(x) >= stable(y); }
    function take(x) {
      if (!isObj(x) || typeof x.id !== 'string') return; var q = m['$' + x.id]; if (!q) { m['$' + x.id] = x; return; }
      var win = better(x, q) ? x : q, los = win === x ? q : x;
      if (!gone(los) && typeof los.x === 'string' && los.x.trim() && los.x !== win.x && blind(win, los)) { var t = {}; Object.keys(los).forEach(function (k) { t[k] = los[k]; }); t.id = los.id.slice(0, 28) + '-' + num(los.u).toString(36); delete t.n; twins.push(t); }
      if (isObj(win.w) && isObj(los.w) && Object.keys(los.w).some(function (d) { return !(num(win.w[d]) >= num(los.w[d])); })) { var w = {}, c = {}; [los.w, win.w].forEach(function (o) { Object.keys(o).forEach(function (d) { w[d] = Math.max(w[d] || 0, num(o[d])); }); }); Object.keys(win).forEach(function (k) { c[k] = win[k]; }); c.w = w; win = c; }
      m['$' + x.id] = win;
    }
    pa.v.forEach(take); pb.v.forEach(take); twins.forEach(function (t) { if (!m['$' + t.id]) m['$' + t.id] = t; });
    var out = Object.keys(m).sort().map(function (k) { return m[k]; });
    function same(L) { var o = {}; L.forEach(function (x) { if (isObj(x)) o['$' + x.id] = stable(x); }); return Object.keys(o).length === out.length && L.length === out.length && out.every(function (x) { return o['$' + x.id] === stable(x); }); }
    return same(pb.v) ? sb : same(pa.v) ? sa : JSON.stringify(out);      // nothing new: that very text, so the devices do not hand it back and forth
  }
  /* the keys whose two copies are always joined, whichever was written last */
  function isJoin(k) { return isDraw(k) || isPf(k) || isPad(k); }
  function mergeJoin(k, sa, sb) { return isPad(k) ? mergePad(sa, sb) : isPf(k) ? (sa == null ? sb : sb == null ? sa : mergePf(sa, sb)) : mergeDraw(sa, sb); }

  return { isPad: isPad, mergePad: mergePad, isScript: isScript, mergeScript: mergeScript, isPf: isPf, isJoin: isJoin, mergeJoin: mergeJoin, mergePf: mergePf, pfUp: pfUp, syncable: syncable, joinKey: joinKey, wins: wins, mergeValues: mergeValues, uniteLists: uniteLists,
           fp: fp, stable: stable, KEY_RE: KEY_RE, SKIP_RE: SKIP_RE, MAX_VALUE: MAX_VALUE,
           isDraw: isDraw, mergeDraw: mergeDraw, mergeSym: mergeSym };
});
