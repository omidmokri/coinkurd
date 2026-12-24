/* Author: Omid Dabbaghchi Mokri. entekhab.net — /floor/: the shared space, the protocol only. No page, no network, no clock of its own
   (tests/test_floor.js). The page is assets/floor/floor.js; signing, checking and the relay pool are assets/chat/core.js (window.EKCN).

   Everything is an ordinary signed Nostr event with the tag t=ekfloor and a second tag t=ekf-<type>:
     kind 30078 (replaceable by its d tag)  pb  a playbook   ev  one member's evidence for a playbook   rt  a rating
                                            md  what an admin of the site hides for everyone here (keys and posts; counts only from a key the site names)
     kind 30023 (NIP-23, replaceable)       les a lesson
     kind 8765  (stays as written)          rv  what changed in a playbook   pl  a plan   ch  a change to a plan   cx  a plan called off
                                            q   a question   an  an answer   cm  a comment   ses a live session   up  one update of a session
                                            fp  one part of a file, base64, found by the file's own SHA-256 (tag x) and never read as a post
     kind 7     like, helpful               kind 5  a request to delete      kind 1059  a private message (NIP-17, chat/core.js)
   A question, an answer, a comment, a line of a room and a lesson may carry one file: {n name, t type, s bytes, h SHA-256, p parts}. What is
   in it is checked by shield.js before it goes out and again before it opens at a reader; this file only sees that the parts fit together.
   The content is JSON with v:1 and only the fields named in CLEAN below. Whatever else an event holds is dropped on reading, and never
   written: there is no field for money, size, balance, account, address, mail or a list of trades, so none can go out by mistake.

   Figures travel as sums, in R only: {n trades, w wins, s sum of R, q sum of R², gw won, gl lost, dd deepest fall, h histogram}, and the
   reader's own browser works out the rest. Sums that do not agree with each other are refused.
     expectancy = s ÷ n     win rate = w ÷ n with Wilson's 95% range     profit factor = gw ÷ gl
     SQN = √min(n, 100) · mean ÷ sd,  sd = √((q − s²/n) ÷ (n − 1))       (the same as the journal's)
     histogram: how many results are ≤ −1.5, −0.5, 0, 0.5, 1, 2, 3, 5 and above 5; the first three together are the losses
   All of it is what members say about themselves. A signature proves which key wrote it and that nobody changed it, not that it is true. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../journal/core.js'), require('../journal/arc-core.js'));
  else root.JXS = factory(root.JX, root.JXR);
})(typeof self !== 'undefined' ? self : this, function (J, R) {
  'use strict';
  var F = {}, MIN = 6e4, DAY = 864e5, HEX = /^[0-9a-f]{64}$/, DID = /^[a-z0-9]{6,24}$/;
  F.K = { set: 30078, log: 8765, art: 30023, like: 7, del: 5 };
  F.TYPES = { pb: 30078, ev: 30078, rt: 30078, md: 30078, les: 30023, rv: 8765, pl: 8765, ch: 8765, cx: 8765, q: 8765, an: 8765, cm: 8765, ses: 8765, up: 8765 };
  F.MAX = 60000; F.PIC = 32000; F.PART = 30000; F.PARTS = 14; F.EDGE = [-1.5, -0.5, 0, 0.5, 1, 2, 3, 5]; F.EV_MIN = 8; F.EV_SHOW = 3; F.SOON = 300; F.LATE = 120;
  /* the most of one kind that one key can put on the page in a day; what is beyond that is counted and left out */
  F.CAP = { md: 600, pb: 40, ev: 60, rt: 60, les: 20, rv: 60, pl: 20, ch: 60, cx: 20, q: 20, an: 40, cm: 60, ses: 12, up: 600, like: 200, del: 60 };

  /* ---------------------------------------------------------------- small checks */
  function n0(v, lo, hi) { return typeof v === 'number' && isFinite(v) && v >= lo && v <= hi; }
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function r6(v) { return +v.toPrecision(12); }
  function sum(a) { return a.reduce(function (p, x) { return p + x; }, 0); }
  /* marks that turn the direction of the text around or cannot be seen (all but the ZWNJ Persian needs), and control characters */
  var BAD = /[\u061C\u200B\u200D-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\uFFF9-\uFFFB]/g, CTRL = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g;
  function txt(s, n) { return typeof s === 'string' ? Array.from(s.replace(/\r\n?/g, '\n').replace(BAD, '').replace(CTRL, ' ').replace(/\n{4,}/g, '\n\n\n').trim()).slice(0, n).join('') : ''; }
  function line(s, n) { return txt(typeof s === 'string' ? s.replace(/\s+/g, ' ') : '', n); }
  F.text = txt; F.line = line;
  F.name = function (s) { return line(s, 60).replace(/^[@#\s]+/, '').slice(0, 24).trim(); };
  function lines(a, k, n) { return (Array.isArray(a) ? a : []).map(function (x) { return line(x, n); }).filter(Boolean).slice(0, k); }
  function tags(a) { return (Array.isArray(a) ? a : []).map(function (x) { return line(String(x), 24).toLowerCase().replace(/^#+/, '').replace(/[^\p{L}\p{M}\p{N}_\u200c]/gu, ''); }).filter(function (x, i, A) { return x && A.indexOf(x) === i; }).slice(0, 6); }
  F.tags = tags;
  F.hashtags = function (s) { return tags((String(s || '').match(/(^|\s)#[\p{L}\p{M}\p{N}_\u200c]{2,24}/gu) || []).map(function (x) { return x.trim(); })); };
  F.short = function (pub) { return '#' + String(pub).slice(-4); };

  /* an address of a replaceable event: kind:key:d */
  F.addr = function (type, pub, id) { return F.TYPES[type] + ':' + pub + ':ekf-' + type + ':' + id; };
  F.unaddr = function (a) { var m = /^(30078|30023):([0-9a-f]{64}):ekf-(pb|ev|rt|les|md):([a-z0-9]{6,24})$/.exec(String(a)); return m && F.TYPES[m[3]] === +m[1] ? { type: m[3], pub: m[2], id: m[4], a: a } : null; };
  F.newId = function (rnd) { var s = ''; rnd = rnd || Math.random; while (s.length < 12) s += Math.floor(rnd() * 36).toString(36); return s; };

  /* ---------------------------------------------------------------- figures in R */
  /* results (numbers, in the order the trades ended) → the sums that travel */
  F.measure = function (A) {
    A = A.filter(function (x) { return typeof x === 'number' && isFinite(x); }); if (!A.length) return null;
    var o = { n: A.length, w: 0, s: 0, q: 0, gw: 0, gl: 0, dd: 0, h: F.EDGE.map(function () { return 0; }).concat([0]) }, c = 0, top = 0;
    A.forEach(function (x) { x = r3(x); o.s += x; o.q += x * x; if (x > 0) { o.w++; o.gw += x; } else o.gl -= x; c += x; if (c > top) top = c; if (top - c > o.dd) o.dd = top - c; for (var i = 0; i < F.EDGE.length && x > F.EDGE[i]; i++); o.h[i]++; });
    ['s', 'gw', 'gl', 'dd'].forEach(function (k) { o[k] = r3(o[k]); }); o.q = Math.round(o.q * 1e6) / 1e6; return o;
  };
  /* sums from somebody else: refused unless they can belong to one real list of results */
  F.sums = function (o) {
    if (!o || typeof o !== 'object' || !n0(o.n, 1, 1e5) || (o.n | 0) !== o.n || !n0(o.w, 0, o.n) || (o.w | 0) !== o.w || !n0(o.s, -1e5, 1e5) || !n0(o.q, 0, 1e9) || !n0(o.gw, 0, 1e5) || !n0(o.gl, 0, 1e5)) return null;
    var e = 0.01 + o.n * 0.001; if (Math.abs(o.gw - o.gl - o.s) > e || o.q < o.s * o.s / o.n - e || (o.w === 0) !== (o.gw === 0) || (o.w === o.n && o.gl > 0) || o.q > (o.gw + o.gl) * (o.gw + o.gl) + e) return null;
    var out = { n: o.n, w: o.w, s: r3(o.s), q: Math.round(o.q * 1e6) / 1e6, gw: r3(o.gw), gl: r3(o.gl) }; if (n0(o.dd, 0, 1e5) && o.dd >= -o.s - e && o.dd <= o.gl + e) out.dd = r3(o.dd);
    if (Array.isArray(o.h) && o.h.length === F.EDGE.length + 1 && o.h.every(function (x) { return n0(x, 0, 1e5) && (x | 0) === x; }) && sum(o.h) === o.n && o.h[0] + o.h[1] + o.h[2] === o.n - o.w) out.h = o.h.slice(); return out;
  };
  F.figures = function (o) {
    if (!o) return null; var m = o.s / o.n, v = o.n > 1 ? (o.q - o.s * o.s / o.n) / (o.n - 1) : null, sd = v != null && v > 1e-9 ? Math.sqrt(v) : null;
    return { n: o.n, win: o.w / o.n, rng: R.wilson(o.w, o.n), exp: m, pf: o.gl > 0 ? o.gw / o.gl : o.gw > 0 ? Infinity : null, sd: sd, sqn: sd ? Math.sqrt(Math.min(o.n, 100)) * m / sd : null, dd: o.dd == null ? null : o.dd, sum: o.s, h: o.h || null };
  };
  /* a visitor's trades of one playbook, live, paper and back-test apart. rows: JX.rows(…), paper(j): is that journal a paper one?
     on: every live trade was read from a public address, none typed in or taken from a file */
  F.record = function (rows, pb, paper) {
    var G = { l: [], p: [], b: [] }, on = 1; rows.forEach(function (r) { if (r.t.pb !== pb || r.R == null) return; var k = r.t.k === 'l' && paper && paper(r.t.j) ? 'p' : r.t.k; G[k].push(r.R); if (k === 'l' && !/^0x[0-9a-fA-F]{8}$/.test(r.t.im || '')) on = 0; });
    var o = {}; ['l', 'p', 'b'].forEach(function (k) { var m = F.measure(G[k]); if (m) o[k] = m; }); if (o.l && on) o.on = 1; return o;
  };

  /* ---------------------------------------------------------------- judgement against the plan: own result − the written plan left to itself */
  /* one trade and the plan it came from, on its candles → {own, plan, late} in the plan's own R, or null while the plan has not ended */
  F.against = function (t, p, bars) {
    var s = p.s === 'short' ? -1 : 1, d = (t.e - p.sl) * t.s; if (s !== t.s || !(p.sl > 0) || !(d > 0) || !(t.t1 > 0)) return null;
    var T = (p.lad && p.lad.length ? p.lad : p.tp > 0 ? [[p.tp, 100]] : []).filter(function (x) { return (x[0] - t.e) * s > 0; }); if (!T.length) return null;
    var z = Object.assign({}, t, { sl: p.sl }), own = J.calc(z, 0), cm = own.m; z.cm = cm; var r = J.replay(z, bars, { sl: 'orig', ts: T.map(function (x) { return [(x[0] - t.e) * s / d, x[1]]; }) });
    return !r || r.why === 'open' || own.R == null ? null : { own: own.R, plan: r.R, late: p.at > t.t1 ? 1 : 0 };
  };
  /* plans written after the trade had closed are counted apart: they prove nothing */
  F.judge = function (L) {
    var A = L.filter(function (x) { return x && !x.late; }), B = L.filter(function (x) { return x && x.late; }), f = function (a) { return r3(sum(a.map(function (x) { return x.own - x.plan; }))); }; if (!A.length && !B.length) return null;
    return { n: A.length, s: f(A), ln: B.length, ls: f(B) };
  };
  function cleanJ(o) { return o && n0(o.n, 0, 1e5) && (o.n | 0) === o.n && n0(o.s, -1e5, 1e5) && n0(o.ln, 0, 1e5) && (o.ln | 0) === o.ln && n0(o.ls, -1e5, 1e5) && o.n + o.ln > 0 ? { n: o.n, s: r3(o.s), ln: o.ln, ls: r3(o.ls) } : null; }

  /* ---------------------------------------------------------------- the content of every type: known fields and sane values only */
  function origin(o) { return o && HEX.test(o.p) && DID.test(o.d) ? { p: o.p, n: F.name(o.n) || 'anon', d: o.d } : null; }
  function levels(o) { var v = R.levels(o); if (!v) return null; if (v.legs) delete v.legs; if (v.lad) { v.lad = v.lad.map(function (x) { return [r6(x[0]), r3(x[1])]; }); delete v.tp; } return v; }
  F.levels = levels;
  function planOf(o) {
    var v = levels(o), s = o && (o.s === 'short' || o.s === -1) ? 'short' : 'long'; if (!v || !/^[A-Z0-9]{1,12}$/.test(String(o.c || '')) || !R.valid(v, s === 'short' ? -1 : 1, 0)) return null;
    v.c = o.c; v.s = s; if (n0(o.rk, 0.01, 100)) v.rk = r3(o.rk); if (n0(o.xp, 1, 1440)) v.xp = Math.round(o.xp); var w = txt(o.why, 600); if (w) v.why = w; return v;
  }
  F.plan = planOf;
  /* what can be hidden: a key, or a post by its id, or a changing post by its address so that an edit does not bring it back */
  var HIDE = /^([0-9a-f]{64}|(30078|30023):[0-9a-f]{64}:ekf-[a-z]{2,3}:[a-z0-9]{6,24})$/;
  function list(a, re) { return (Array.isArray(a) ? a : []).filter(function (x, i, A) { return typeof x === 'string' && re.test(x) && A.indexOf(x) === i; }).slice(-300); }
  var PICT = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]{40,}={0,2}$/;
  /* a file as a post names it; the ending decides the type, so a name cannot say one thing and the type another */
  var FT = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', txt: 'text/plain', md: 'text/plain', pine: 'text/plain', csv: 'text/csv', json: 'application/json' };
  F.file = function (o) {
    if (!o || typeof o !== 'object') return null; var n = line(o.n, 60), m = /^[^\\/:*?"<>|.]{1,50}\.([a-z]{2,5})$/.exec(n), t = m && Object.prototype.hasOwnProperty.call(FT, m[1]) ? FT[m[1]] : ''; if (!t || o.t !== t || !HEX.test(o.h) || !n0(o.s, 1, F.PART * F.PARTS) || (o.s | 0) !== o.s || o.p !== Math.ceil(o.s / F.PART)) return null;
    return { n: n, t: t, s: o.s, h: o.h, p: o.p };
  };
  function filed(c, o) { var f = F.file(o.f); if (f) c.f = f; return c; }
  var FLD = ['n', 'd', 'c', 'r', 'im'];
  var CLEAN = {
    pb: function (o) {
      if (o.x) return { x: 1 }; var n = line(o.n, 60); if (!n) return null; var c = { n: n, d: txt(o.d, 1500), c: lines(o.c, 12, 120), rv: n0(o.rv, 1, 1e5) ? Math.round(o.rv) : 1 }; if (n0(o.r, 0.01, 100)) c.r = r3(o.r);
      if (typeof o.im === 'string' && o.im.length <= F.PIC && PICT.test(o.im)) c.im = o.im;
      ['l', 'p', 'b'].forEach(function (k) { var s = F.sums(o[k]); if (s) c[k] = s; }); if (c.l && o.on === 1) c.on = 1; var j = cleanJ(o.j); if (j) c.j = j; var g = origin(o.o), h = origin(o.via); if (g) c.o = g; if (h && g) c.via = h; return c;
    },
    rv: function (o) { var ch = (Array.isArray(o.ch) ? o.ch : []).filter(function (x) { return x && FLD.indexOf(x.f) >= 0; }).slice(0, 5).map(function (x) { return { f: x.f, a: txt(x.a, 1500), b: txt(x.b, 1500) }; }), c = { rv: n0(o.rv, 1, 1e5) ? Math.round(o.rv) : 1, ch: ch }, y = txt(o.y, 300); if (y) c.y = y; return ch.length || y ? c : null; },
    ev: function (o) { if (o.x) return { x: 1 }; var s = F.sums(o); if (!s) return null; delete s.h; if (o.on === 1) s.on = 1; return s; },
    rt: function (o) { return n0(o.c, 1, 5) && n0(o.d, 1, 5) ? { c: Math.round(o.c), d: Math.round(o.d) } : null; },
    md: function (o) { return { p: list(o.p, HEX), h: list(o.h, HIDE) }; },
    pl: planOf,
    ch: function (o) { var v = levels(o); if (!v) return null; var y = txt(o.y, 300); if (y) v.y = y; return v; },
    cx: function (o) { var y = txt(o.y, 300); return y ? { y: y } : {}; },
    q: function (o) { var x = txt(o.x, 1000); return x ? filed({ x: x }, o) : null; }, an: function (o) { var x = txt(o.x, 2000); return x ? filed({ x: x }, o) : null; }, cm: function (o) { var x = txt(o.x, 1000); return x ? filed({ x: x }, o) : null; },
    ses: function (o) { var p = planOf(o); if (!p) return null; delete p.why; p.ti = line(o.ti, 80); return p; },
    up: function (o) {
      var c = { k: o.k, i: n0(o.i, 1, 1e5) ? Math.round(o.i) : 1, tg: tags(o.tg) }, x = txt(o.x, 600); if (x) c.x = x;
      if (o.k === 'f') { if ((o.d !== 1 && o.d !== -1) || !n0(o.p, 1e-15, 1e15) || !n0(o.w, 0.01, 1000)) return null; c.d = o.d; c.p = r6(o.p); c.w = r3(o.w); return c; }
      if (o.k === 'r') { var v = levels(o); if (!v) return null; c.e = v.e; c.sl = v.sl; if (v.lad) c.lad = v.lad; else if (v.tp) c.tp = v.tp; return c; }
      return o.k === 'z' ? c : o.k === 't' && x ? filed(c, o) : null;
    }
  };

  /* ---------------------------------------------------------------- writing: an event without its key, time and signature */
  /* o: {id, a: root playbook address, e: event it belongs to, pv: the update before, p: [keys it concerns], name} → {type, kind, tags, content} */
  F.draft = function (type, content, o) {
    o = o || {}; var t = [], who = F.name(o.name), c, kind = F.TYPES[type]; if (!who) throw new Error('name');
    if (type === 'les') { c = content && content.x === 1 ? { ti: '', su: '', x: '', tg: [] } : F.lesson(content); if (!c) throw new Error('content'); } else { c = CLEAN[type](content || {}); if (!c) throw new Error('content'); }
    if (kind >= 30000) { if (!DID.test(o.id || '')) throw new Error('id'); t.push(['d', 'ekf-' + type + ':' + o.id]); }
    if (o.a) { if (!F.unaddr(o.a)) throw new Error('a'); t.push(['a', o.a]); } if (type === 'pb' && c.o) t.push(['a', F.addr('pb', c.o.p, c.o.d)]);
    if (o.e) { if (!HEX.test(o.e)) throw new Error('e'); t.push(['e', o.e, '', 'root']); } if (o.pv) { if (!HEX.test(o.pv)) throw new Error('pv'); t.push(['e', o.pv, '', 'reply']); }
    (o.p || []).filter(function (x, i, A) { return HEX.test(x) && A.indexOf(x) === i; }).slice(0, 4).forEach(function (x) { t.push(['p', x]); });
    t.push(['t', 'ekfloor'], ['t', 'ekf-' + type], ['n', who]);
    if (type === 'les') { if (c.ti) t.push(['title', c.ti]); if (c.su) t.push(['summary', c.su]); c.tg.forEach(function (x) { t.push(['t', x]); }); if (c.f) t.push(['file', c.f.n, c.f.t, String(c.f.s), c.f.h, String(c.f.p)]); if (o.first) t.push(['published_at', String(o.first)]); return { type: type, kind: kind, tags: t, content: c.x }; }
    t.push(['alt', 'entekhab.net shared record: ' + type]); return { type: type, kind: kind, tags: t, content: JSON.stringify(Object.assign({ v: 1 }, c)) };
  };
  F.like = function (r, name) { return { type: 'like', kind: 7, tags: [['e', r.id], ['p', r.pub], ['k', String(r.kind)], ['t', 'ekfloor'], ['n', F.name(name) || 'anon']], content: '+' }; };
  /* asks the relays to drop what this key wrote: NIP-09. rs: events read by F.read, a: address */
  F.erase = function (ids, a, name) { return { type: 'del', kind: 5, tags: ids.filter(function (x) { return HEX.test(x); }).slice(0, 40).map(function (x) { return ['e', x]; }).concat(a ? [['a', a]] : [], [['t', 'ekfloor'], ['n', F.name(name) || 'anon']]), content: '' }; };

  /* a playbook of the journal as it would go out. b: the journal's {n, d, c, r}; m: {o, via, rv, im}; rec: F.record(…); j: F.judge(…) */
  F.book = function (b, m, rec, j) {
    var u = F.uncredit(b.d || ''), o = { n: b.n, d: u.d, c: b.c, r: b.r, rv: (m && m.rv) || 1 }; if (m && m.im) o.im = m.im; rec = rec || {}; ['l', 'p', 'b', 'on'].forEach(function (k) { if (rec[k]) o[k] = rec[k]; }); if (j) o.j = j;
    var g = (m && m.o) || u.o; if (g) { o.o = g; if (m && m.via) o.via = m.via; } return CLEAN.pb(o);
  };
  /* what a new version changes in the rules; the figures move with every trade and are not listed */
  F.changes = function (a, b) {
    var f = function (o, k) { var v = o ? o[k] : null; return k === 'c' ? (v || []).join('\n') : k === 'im' ? (v ? '[' + J.hash(v) + ']' : '') : v == null ? '' : String(v); };
    return FLD.filter(function (k) { return f(a, k) !== f(b, k); }).map(function (k) { return { f: k, a: f(a, k), b: f(b, k) }; });
  };

  /* the author's credit rides in the rules text of a local copy too, so it survives the journal's own backup and share code:
     ✍ name · key · id   (the last line; the page puts it back into fields before anything is published) */
  var CRED = /\n*✍ ([^\n]{1,24}) · ([0-9a-f]{64}) · ([a-z0-9]{6,24})\s*$/;
  F.credit = function (d, o) { return txt(d, 1350) + '\n\n✍ ' + (F.name(o.n) || 'anon') + ' · ' + o.p + ' · ' + o.d; };
  F.uncredit = function (d) { var m = CRED.exec(String(d || '')); return m ? { d: d.slice(0, m.index).trim(), o: { n: m[1], p: m[2], d: m[3] } } : { d: d, o: null }; };
  /* another member's playbook → one's own list, the first author kept for good */
  F.copy = function (r, id) { var c = r.c, me = { p: r.pub, n: r.name, d: r.did }, o = c.o || me; return { book: { id: id, n: c.n, d: F.credit(c.d, o), c: c.c.slice(), r: c.r || null, er: [] }, o: o, via: c.o ? me : null }; };
  F.root = function (r) { return r.c.o ? F.addr('pb', r.c.o.p, r.c.o.d) : r.a; };

  /* ---------------------------------------------------------------- lessons: long text, plain. "## " starts a section, "- " a list line */
  F.lesson = function (o) { var ti = line(o.ti, 120), x = txt(o.x, 40000); if (!ti || x.length < 2) return null; return filed({ ti: ti, su: line(o.su, 300), x: x, tg: tags(o.tg) }, o); };
  F.sections = function (x) {
    var S = [], c = { h: '', b: [] }, li = null; S.push(c); String(x).split('\n').forEach(function (l) {
      var m = /^#{1,4}\s+(.{1,160})$/.exec(l); if (m) { c = { h: m[1].trim(), b: [] }; S.push(c); li = null; return; } m = /^\s*[-*•]\s+(.+)$/.exec(l); if (m) { if (!li) { li = { l: [] }; c.b.push(li); } li.l.push(m[1]); return; }
      if (!l.trim()) { li = null; c.p = null; return; } li = null; if (c.p) c.p.p += '\n' + l; else { c.p = { p: l }; c.b.push(c.p); }
    }); return S.filter(function (s) { delete s.p; return s.h || s.b.length; });
  };
  /* Arabic and Persian letters that look the same count as the same, digits too */
  F.plain = function (s) { return J.latin(String(s == null ? '' : s)).toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/ە/g, 'ه').replace(/[أإٱآ]/g, 'ا').replace(/[\u064b-\u0652\u0640]/g, '').replace(/\s+/g, ' '); };
  F.find = function (L, q, of) { var W = F.plain(q).split(' ').filter(Boolean); if (!W.length) return L; return L.map(function (r) { var P = of(r), a = F.plain(P[0]), b = F.plain(P[1]), k = 0; for (var i = 0; i < W.length; i++) { if (a.indexOf(W[i]) >= 0) k += 3; else if (b.indexOf(W[i]) >= 0) k++; else return null; } return [k, r]; }).filter(Boolean).sort(function (x, y) { return y[0] - x[0] || y[1].at - x[1].at; }).map(function (x) { return x[1]; }); };

  /* text → pieces: plain, or a link that is http(s) and carries its host beside it. Nothing else can be pressed */
  F.parts = function (s) {
    var out = [], re = /https?:\/\/[^\s<>"'`\\]{4,400}/gi, at = 0, m; s = String(s || ''); while ((m = re.exec(s))) { var u = m[0].replace(/[).,;:!?؟،؛»\]]+$/, ''), h = /^https?:\/\/([a-z0-9.-]+\.[a-z0-9-]{2,}|\[?[0-9a-f:.]+\]?)(:\d{1,5})?(?:[/?#]|$)/i.exec(u); if (!h) continue; if (m.index > at) out.push({ x: s.slice(at, m.index) }); out.push({ u: u, h: h[1].toLowerCase() }); at = m.index + u.length; re.lastIndex = at; }
    if (at < s.length) out.push({ x: s.slice(at) }); return out;
  };

  /* things that must not leave by mistake inside a text of one's own. hard: refused; soft: said, and the visitor decides */
  F.spill = function (s) {
    s = J.latin(String(s || '')); var o = []; if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(s)) o.push('mail'); if (/\b0x[0-9a-f]{40}\b|\b(bc1|tb1)[02-9ac-hj-np-z]{20,}\b|\b[13][1-9A-HJ-NP-Za-km-z]{25,34}\b|\bT[1-9A-HJ-NP-Za-km-z]{33}\b/i.test(s)) o.push('addr');
    if (/\b(nsec1[02-9ac-hj-np-z]{20,}|(?:xprv|zprv)[1-9A-HJ-NP-Za-km-z]{40,}|ekf1-[0-9a-f]{20,})/i.test(s)) o.push('key'); if (/(\+|\b00)\d[\d\s().-]{8,16}\d|\b09\d{9}\b|\b07\d{9}\b/.test(s)) o.push('phone');
    if (/(\d[\d.,]*\s*(\$|usd[tc]?\b|dollars?\b|دلار|تومان|تمەن|دۆلار|تتر))|([$€£]\s*\d)/i.test(s)) o.push('money'); return o;
  };
  F.HARD = ['mail', 'addr', 'key', 'phone', 'ad'];
  /* does a text hold one of the words the site does not carry (invitations, sale of signals)? */
  F.barred = function (s, W) { s = F.plain(s); return lines(W, 60, 40).some(function (w) { return s.indexOf(F.plain(w)) >= 0; }); };
  /* every text a draft would carry, for the check above */
  F.words = function (d) { var out = []; (function go(v) { if (typeof v === 'string') { if (!/^data:image\//.test(v)) out.push(v); } else if (v && typeof v === 'object') { if (F.file(v)) return out.push(v.n); Object.keys(v).forEach(function (k) { if (k !== 'p' || typeof v[k] !== 'string' || !HEX.test(v[k])) go(v[k]); }); } })(d.type === 'les' ? { x: d.content, t: d.tags.filter(function (t) { return t[0] === 'title' || t[0] === 'summary' || t[0] === 'file'; }).map(function (t) { return t[1]; }) } : d.content && d.content[0] === '{' ? JSON.parse(d.content) : d.content); return out.join('\n'); };

  /* ---------------------------------------------------------------- a little work before a post goes out (NIP-13): costs a person a blink and a spammer hours */
  F.bits = function (id) { var n = 0; for (var i = 0; i < id.length; i++) { var v = parseInt(id[i], 16); if (!v) { n += 4; continue; } return n + (v >= 8 ? 0 : v >= 4 ? 1 : v >= 2 ? 2 : 3); } return n; };
  /* the parts of a file cost no work: nobody is shown one, it is only asked for by its hash and its writer once a post (which did cost work) names it */
  function sort1(ev) { for (var i = 0; i < ev.tags.length; i++) if (ev.tags[i][0] === 't' && /^ekf-[a-z]+$/.test(ev.tags[i][1])) return ev.tags[i][1]; return ''; }
  F.need = function (ev) { return ev.kind === 5 || ev.kind === 0 || (ev.kind === F.K.log && sort1(ev) === 'ekf-fp') ? 0 : ev.content.length > 4000 ? 8 : 12; };
  F.worked = function (ev) { var n = F.need(ev), t = ev.tags.filter(function (x) { return x[0] === 'nonce'; })[0]; return !n || !!(t && +t[2] >= n && F.bits(ev.id) >= n); };
  /* C: window.EKCN. → the signed event, by callback; works in short turns so the page stays alive */
  F.seal = function (C, d, sk, at, done, wait) {
    var need = F.need(d), pub = C.pubOf(sk), e = { pubkey: pub, created_at: at, kind: d.kind, tags: d.tags.concat(need ? [['nonce', '0', String(need)]] : []), content: d.content }, i = 0, last = e.tags[e.tags.length - 1]; if (!need) return done(C.sign(e, sk));
    (function turn() { for (var k = 0; k < 400; k++) { last[1] = String(i++); if (F.bits(C.eventId(e)) >= need) return done(C.sign(e, sk)); } (wait || setTimeout)(turn, 0); })();
  };

  /* ---------------------------------------------------------------- files: in parts small enough for every relay */
  function b64(u) { var s = ''; for (var i = 0; i < u.length; i += 8190) s += String.fromCharCode.apply(null, u.subarray(i, i + 8190)); return btoa(s); }
  F.cut = function (f, bytes, name) { var o = []; for (var i = 0; i < f.p; i++) o.push({ type: 'fp', kind: F.K.log, tags: [['x', f.h], ['i', String(i)], ['t', 'ekfloor'], ['t', 'ekf-fp'], ['n', F.name(name) || 'anon']], content: b64(bytes.subarray(i * F.PART, (i + 1) * F.PART)) }); return o; };
  /* a part that arrived → [its place, its bytes], or null when it is not a part of this file by this writer */
  F.part = function (ev, f, pub) {
    if (!ev || ev.kind !== F.K.log || ev.pubkey !== pub || typeof ev.content !== 'string' || ev.content.length > F.PART * 4 / 3 + 4) return null; var T = {}; ev.tags.forEach(function (t) { if (T[t[0]] == null) T[t[0]] = t[1]; }); var i = /^\d{1,2}$/.test(T.i || '') ? +T.i : -1; if (T.x !== f.h || i < 0 || i >= f.p || !/^[A-Za-z0-9+/]+={0,2}$/.test(ev.content)) return null;
    try { var s = atob(ev.content), u = new Uint8Array(s.length); for (var k = 0; k < s.length; k++) u[k] = s.charCodeAt(k); return u.length === (i < f.p - 1 ? F.PART : f.s - F.PART * (f.p - 1)) ? [i, u] : null; } catch (x) { return null; }
  };
  F.join = function (P, f) { var u = new Uint8Array(f.s); for (var i = 0; i < f.p; i++) { if (!P[i]) return null; u.set(P[i], i * F.PART); } return u; };

  /* ---------------------------------------------------------------- reading: a checked event (signature already verified) → a clean record, or null */
  F.read = function (ev) {
    if (!ev || typeof ev.content !== 'string' || !Array.isArray(ev.tags) || ev.content.length > F.MAX) return null; var T = Object.create(null), type = '', e = [], i, r = { id: ev.id, pub: ev.pubkey, at: ev.created_at, kind: ev.kind };
    ev.tags.forEach(function (t) { if (t[0] === 't' && /^ekf-[a-z]+$/.test(t[1])) type = type || t[1].slice(4); else if (t[0] === 'e' && HEX.test(t[1])) e.push(t); else if (T[t[0]] == null) T[t[0]] = t[1]; });
    var mine = ev.tags.some(function (t) { return t[0] === 't' && t[1] === 'ekfloor'; }); if (!mine) return null; r.name = F.name(T.n) || 'anon'; r.ps = ev.tags.filter(function (t) { return t[0] === 'p' && HEX.test(t[1]); }).map(function (t) { return t[1]; }).slice(0, 4);
    if (ev.kind === 7) { if (!e.length || ev.content === '-') return null; r.type = 'like'; r.e = e[e.length - 1][1]; return r; }
    if (ev.kind === 5) { r.type = 'del'; r.es = e.map(function (t) { return t[1]; }); r.as = ev.tags.filter(function (t) { return t[0] === 'a' && F.unaddr(t[1]) && F.unaddr(t[1]).pub === ev.pubkey; }).map(function (t) { return t[1]; }); return r; }
    if (!Object.prototype.hasOwnProperty.call(F.TYPES, type) || F.TYPES[type] !== ev.kind) return null; r.type = type;
    if (ev.kind >= 30000) { var m = /^ekf-([a-z]+):([a-z0-9]{6,24})$/.exec(T.d || ''); if (!m || m[1] !== r.type) return null; r.did = m[2]; r.a = F.addr(r.type, r.pub, r.did); }
    if (T.a) { var a = F.unaddr(T.a); if (a && a.type === 'pb') r.ref = T.a; } for (i = 0; i < e.length; i++) { if (e[i][3] === 'reply') r.pv = e[i][1]; else if (!r.e) r.e = e[i][1]; }
    if (r.type === 'les') { r.c = F.lesson({ ti: T.title, su: T.summary, x: ev.content, tg: ev.tags.filter(function (t) { return t[0] === 't' && !/^ekf/.test(t[1]); }).map(function (t) { return t[1]; }), f: ev.tags.filter(function (t) { return t[0] === 'file'; }).map(function (t) { return { n: t[1], t: t[2], s: +t[3], h: t[4], p: +t[5] }; })[0] }); if (!r.c) return ev.content === '' ? Object.assign(r, { c: { x: '', gone: 1 } }) : null; r.first = Math.min(r.at, n0(+T.published_at, 1.7e9, 4e9) ? +T.published_at : r.at); return r; }
    var o; try { o = JSON.parse(ev.content); } catch (x) { return null; } if (!o || typeof o !== 'object' || o.v !== 1) return null; r.c = CLEAN[r.type](o); if (!r.c) return null;
    if (r.type === 'pb' && r.c.o) { if (r.ref !== F.addr('pb', r.c.o.p, r.c.o.d) || r.ref === r.a) return null; } if (/^(ev|rt|rv|q|an|pl|ses)$/.test(r.type) && !r.ref) return null; if (/^(an|cm|ch|cx|ses|up)$/.test(r.type) && !r.e) return null;
    if (r.type === 'rv' && F.unaddr(r.ref).pub !== r.pub) return null; if (r.type === 'pl' || r.type === 'ses') { if (F.unaddr(r.ref).pub !== r.pub) r.other = 1; } return r;
  };

  /* ================================================================ everything that was read, and the views made from it */
  F.State = function () {
    var S = { by: {}, adr: {}, held: {}, n: 0 }, day = {}, gone = {}, goneA = {}, kids = {}, likes = {}, ver = 0, SITE = null, SB = null, turn = 0;
    function push(o, k, r) { (o[k] = o[k] || []).push(r); } function cmp(a, b) { return a.at - b.at || (a.id < b.id ? -1 : 1); }
    /* ev: a verified event · got: the second it arrived live, 0 when it came from the store · now: seconds · made: 1 for the page's own sample, which
       carries no signature and no work and never leaves the page. → the record, or null */
    S.add = function (ev, got, now, made) {
      if (!ev || S.by[ev.id] || (now && ev.created_at > now + F.SOON) || ev.created_at < 1.7e9) return null; if (!made && !F.worked(ev)) return null; var r = F.read(ev); if (!r) return null; if (got) r.got = got;
      var k = r.pub + r.type + Math.floor(r.at / 86400); if ((day[k] = (day[k] || 0) + 1) > (F.CAP[r.type] || 60)) { S.held[r.pub] = (S.held[r.pub] || 0) + 1; return null; }
      if (S.n > 6000 || (day[r.pub] = (day[r.pub] || 0) + 1) > 1500) return null; if (r.type === 'del') { r.es.forEach(function (x) { gone[x + r.pub] = Math.max(gone[x + r.pub] || 0, r.at); }); r.as.forEach(function (x) { goneA[x] = Math.max(goneA[x] || 0, r.at); }); S.by[r.id] = r; S.n++; ver++; return r; }
      if (r.a) { var o = S.adr[r.a]; if (o && (o.at > r.at || (o.at === r.at && o.id < r.id))) return null; if (o) { delete S.by[o.id]; S.n--; drop(o); } S.adr[r.a] = r; }
      if (r.type === 'md') SB = null; S.by[r.id] = r; S.n++; ver++; if (r.type === 'like') { (likes[r.e] = likes[r.e] || {})[r.pub] = r; return r; } if (r.ref) push(kids, r.ref + '|' + r.type, r); if (r.e) push(kids, r.e + '|' + r.type, r); return r;
    };
    function drop(o) { [o.ref, o.e].forEach(function (k) { var a = k && kids[k + '|' + o.type]; if (a) { var i = a.indexOf(o); if (i >= 0) a.splice(i, 1); } }); }
    /* hidden on this site for everyone: the list the site ships with (o: {mods, p, h, w}) and what the keys in mods added. The words count for
       everybody but the admins themselves */
    S.setSite = function (o) { o = o || {}; SITE = { mods: list(o.mods, HEX), p: list(o.p, HEX), h: list(o.h, HIDE), w: o.w }; SB = null; ver++; };
    S.mod = function (p) { return !!SITE && SITE.mods.indexOf(p) >= 0; };
    function hidden(r) {
      if (!SITE || r.type === 'md' || S.mod(r.pub)) return false; if (!SB) { var P = SITE.p.slice(), H = SITE.h.slice(); Object.keys(S.by).forEach(function (k) { var m = S.by[k]; if (m.type === 'md' && S.mod(m.pub)) { P = P.concat(m.c.p); H = H.concat(m.c.h); } }); SB = F.Block({ p: P, h: H, w: SITE.w }); turn++; }
      if (r.hk !== turn) { r.hk = turn; r.hv = SB.hides(r); } return r.hv;
    }
    S.hidden = hidden;
    S.ver = function () { return ver; }; S.get = function (x) { var r = S.by[x] || S.adr[x] || null; return r && hidden(r) ? null : r; };
    /* what an admin has hidden, for the admin's own list: the record as it is, hidden or not */
    S.raw = function (x) { return S.by[x] || S.adr[x] || null; };
    /* taken back by its writer? */
    S.gone = function (r) { return !!((gone[r.id + r.pub] || 0) >= r.at || (r.a && (goneA[r.a] || 0) >= r.at) || (r.c && (r.c.x === 1 || r.c.gone))); };
    S.kids = function (key, type) { return (kids[key + '|' + type] || []).filter(function (r) { return (r.type === 'pl' || !S.gone(r)) && !hidden(r); }).sort(cmp); };
    S.all = function (type) { return Object.keys(S.by).map(function (k) { return S.by[k]; }).filter(function (r) { return r.type === type && (type === 'pl' || type === 'ses' || !S.gone(r)) && !hidden(r); }).sort(function (a, b) { return cmp(b, a); }); };
    S.likes = function (r) { return Object.keys(likes[r.id] || {}).filter(function (p) { return p !== r.pub && !S.gone(likes[r.id][p]) && !hidden(likes[r.id][p]); }); };
    /* a setup and every published copy of it, the first one on top */
    S.versions = function (r) { var a = F.root(r), o = S.adr[a], L = S.kids(a, 'pb').filter(function (x) { return x.a !== a; }); return (o && !S.gone(o) && !hidden(o) ? [o] : []).concat(L); };
    /* the pooled record: one entry per key, live trades only, the first author's own figures included */
    S.pool = function (r, hide) { var a = F.root(r), M = {}; S.versions(r).forEach(function (x) { if (x.c.l) M[x.pub] = { c: x.c.l, on: x.c.on, at: x.at }; }); S.kids(a, 'ev').forEach(function (x) { if (!M[x.pub] || M[x.pub].at <= x.at) M[x.pub] = { c: x.c, on: x.c.on, at: x.at }; }); return F.pool(Object.keys(M).filter(function (p) { return !hide || !hide(p); }).map(function (p) { return { pub: p, c: M[p].c, on: M[p].on }; })); };
    S.rating = function (r, hide) { var A = S.kids(r.a, 'rt').filter(function (x) { return x.pub !== r.pub && !(hide && hide(x.pub)); }), f = function (k) { return A.length ? sum(A.map(function (x) { return x.c[k]; })) / A.length : null; }; return { n: A.length, c: f('c'), d: f('d'), by: A }; };
    /* questions with their answers; answered: somebody other than the one who asked replied */
    S.qa = function (r, hide) { return S.kids(r.a, 'q').filter(function (q) { return !(hide && hide(q.pub)); }).map(function (q) { var A = S.kids(q.id, 'an').filter(function (x) { return !(hide && hide(x.pub)); }).map(function (x) { return { r: x, help: S.likes(x).length }; }).sort(function (x, y) { return y.help - x.help || cmp(x.r, y.r); }); return { r: q, an: A, done: A.some(function (x) { return x.r.pub !== q.pub; }) }; }).reverse(); };
    /* a plan with all that was added to it. Only the writer's own changes count, none after it was called off; an erased plan stays, marked */
    S.chain = function (p) {
      var st = R.story(Object.assign({}, p.c, { id: p.id.slice(0, 24), at: p.at * 1000 })), X = S.kids(p.id, 'cx').filter(function (x) { return x.pub === p.pub && x.at >= p.at; })[0], g = gone[p.id + p.pub], end = X ? X.at : g || Infinity, s = R.dir(st.p);
      S.kids(p.id, 'ch').forEach(function (x) { if (x.pub === p.pub && x.at >= p.at && x.at <= end && R.valid(x.c, s, 1)) st.ev.push({ id: x.id.slice(0, 24), t: x.at * 1000, k: 'r', v: R.levels(x.c), y: x.c.y || '' }); }); R.sort(st);
      if (X || g) st.ev.push({ id: 'x' + p.id.slice(0, 20), t: end * 1000, k: 'x', ty: 'o', rs: [] }); return { r: p, st: st, L: R.versions(st), v: R.last(st), off: X ? { at: X.at, y: X.c.y || '' } : g ? { at: g, y: '', erased: 1 } : null, over: !!(p.c.xp && (p.at + p.c.xp * 3600)) && p.at + p.c.xp * 3600 };
    };
    S.room = function (s) { return F.room(s, S.kids(s.id, 'up')); };
    S.person = function (pub) {
      var o = { pub: pub, name: '', first: 0, help: 0 }, last = 0; ['pb', 'pl', 'ses', 'les', 'an', 'q'].forEach(function (k) { o[k] = S.all(k).filter(function (r) { return r.pub === pub && !(k !== 'pl' && k !== 'ses' && S.gone(r)); }); }); Object.keys(S.by).forEach(function (k) { var r = S.by[k]; if (r.pub !== pub || !r.name || hidden(r)) return; if (r.at > last && r.name !== 'anon') { last = r.at; o.name = r.name; } if (!o.first || r.at < o.first) o.first = r.at; });
      o.help = sum(o.an.map(function (x) { return S.likes(x).length; })); o.name = o.name || 'anon'; return o;
    };
    /* news: what followed people published (each kind can be switched per person), and what concerns one's own things. since: seconds */
    S.news = function (me, fol, set, hide) {
      var K = { pb: 'pb', rv: 'pb', pl: 'pl', ch: 'pl', cx: 'pl', ses: 'ses', les: 'les' }, out = [], mine = function (x) { var u = F.unaddr(x || ''); return (u && u.pub === me) || (S.by[x] && S.by[x].pub === me); };
      Object.keys(S.by).forEach(function (k) {
        var r = S.by[k]; if (r.pub === me || r.type === 'md' || hidden(r) || (hide && hide(r.pub)) || (r.type !== 'pl' && S.gone(r))) return; var f = fol[r.pub], g = K[r.type]; if (f && g && set[g] !== 0 && !(f.off && f.off[g])) return out.push({ k: r.type, r: r, why: 'fol' });
        if (set.me === 0) return; if (/^(q|rt|ev)$/.test(r.type) && mine(r.ref)) out.push({ k: r.type, r: r, why: 'me' }); else if (/^(an|cm|like)$/.test(r.type) && mine(r.e)) out.push({ k: r.type, r: r, why: 'me' }); else if (r.type === 'pb' && r.c.o && r.c.o.p === me) out.push({ k: 'copy', r: r, why: 'me' });
      }); return out.sort(function (a, b) { return cmp(b.r, a.r); });
    };
    return S;
  };

  /* evidence of many hands. A member counts from 8 live trades; nothing is shown before three members count */
  F.pool = function (A) {
    var B = A.filter(function (x) { return x.c.n >= F.EV_MIN; }), o = { few: A.length - B.length, m: B.length, ok: B.length >= F.EV_SHOW }; if (!o.ok) return o;
    var T = { n: 0, w: 0, s: 0, q: 0, gw: 0, gl: 0 }; B.forEach(function (x) { Object.keys(T).forEach(function (k) { T[k] += x.c[k]; }); }); o.sum = T; o.f = F.figures(T); o.pos = B.filter(function (x) { return x.c.s > 0; }).length; o.on = B.filter(function (x) { return x.on; }).length;
    o.each = sum(B.map(function (x) { return x.c.s / x.c.n; })) / B.length; o.top = Math.max.apply(null, B.map(function (x) { return x.c.n; })) / T.n; return o;
  };
  /* two versions beside each other: the lines both have, the lines only one has, and their figures */
  F.compare = function (a, b) {
    function L(c) { return c.d.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); } function split(x, y) { var k = y.map(F.plain), m = x.map(F.plain); return { both: x.filter(function (z, i) { return k.indexOf(m[i]) >= 0; }), a: x.filter(function (z, i) { return k.indexOf(m[i]) < 0; }), b: y.filter(function (z, i) { return m.indexOf(k[i]) < 0; }) }; }
    return { d: split(L(a.c), L(b.c)), c: split(a.c.c, b.c.c), fa: F.figures(a.c.l), fb: F.figures(b.c.l), r: [a.c.r || null, b.c.r || null] };
  };

  /* ---------------------------------------------------------------- live rooms */
  /* a session and its updates → the position as it stands, every line with what is wrong with it. An entry needs a valid stop at that moment.
     bad: 'stop' no stop on the right side · 'open' nothing open to close · chain: 'gap' the line before it is missing or another one */
  F.room = function (s, U, till) {
    var st = R.story(Object.assign({}, s.c, { id: s.id.slice(0, 24), at: s.at * 1000 })), o = { r: s, st: st, L: [], end: null, tg: Object.create(null), gap: 0 }, dir = R.dir(st.p), prev = s.id, clock = s.at, seen = {};
    U.filter(function (u) { return u.pub === s.pub && u.at >= s.at; }).sort(function (a, b) { return a.at - b.at || a.c.i - b.c.i || (a.id < b.id ? -1 : 1); }).forEach(function (u) {
      if (o.end || (till && u.at > till)) return; var x = { u: u }, v = R.last(st), id = u.id.slice(0, 24); if (u.pv !== prev || seen[u.pv]) { x.gap = 1; o.gap++; } seen[u.pv] = 1; prev = u.id; clock = u.at;
      if (u.c.k === 'r') { if (R.valid(u.c, dir, 1)) { x.ch = R.diff(v, R.levels(u.c)); st.ev.push({ id: id, t: u.at * 1000, k: 'r', v: R.levels(u.c), y: u.c.x || '' }); } else x.bad = 'stop'; }
      if (u.c.k === 'f') { if (u.c.d > 0 && !((u.c.p - v.sl) * dir > 0)) x.bad = 'stop'; else if (u.c.d < 0 && !(R.book(st).open > 0)) x.bad = 'open'; else st.ev.push({ id: id, t: u.at * 1000, k: 'f', d: u.c.d, p: u.c.p, w: u.c.w }); }
      if (u.c.k === 'z') o.end = u.at; u.c.tg.forEach(function (t) { o.tg[t] = (o.tg[t] || 0) + 1; }); x.b = R.book(st); o.L.push(x);
    });
    o.b = R.book(st); o.v = R.last(st); o.last = clock; return o;
  };
  /* may this line be written now? The writer's page asks first, every reader's page asks again */
  F.may = function (room, c) { var d = R.dir(room.st.p); if (room.end) return 'end'; if (c.k === 'f' && c.d > 0 && !((c.p - room.v.sl) * d > 0)) return 'stop'; if (c.k === 'f' && c.d < 0 && !(room.b.open > 0)) return 'open'; if (c.k === 'r' && !R.valid(c, d, 1)) return 'stop'; return ''; };
  /* the price the writer gave beside the public candle of the event's own minute. A price that never traded then is visible */
  F.seen = function (p, at, B) {
    var t = at * 1000, C = B.filter(function (b) { return b[0] <= t + 30e3 && b[0] + b[5] > t - 60e3 && b[5] <= 15 * MIN; }); if (!C.length) return null; var lo = Math.min.apply(null, C.map(function (b) { return b[3]; })), hi = Math.max.apply(null, C.map(function (b) { return b[2]; })), pad = 0.0005;
    return { lo: lo, hi: hi, ok: p >= lo * (1 - pad) && p <= hi * (1 + pad), off: p > hi ? p / hi - 1 : p < lo ? p / lo - 1 : 0 };
  };
  /* seconds between the time an event says and the moment it reached this page; only known for what arrived live */
  F.late = function (r) { return r.got ? Math.max(0, r.got - r.at) : null; };

  /* ---------------------------------------------------------------- the paper desk. An order = a plan and the moment it was placed; the candles since then
     decide everything, so the answer is the same whenever it is worked out, with the page open or closed */
  F.paper = function (o) {
    if (!o || typeof o !== 'object' || !/^[\w-]{4,24}$/.test(o.id || '') || !n0(o.at, 9e11, 4.2e12)) return null; var v = planOf(o); if (!v || !(v.lad || v.tp)) return null; v.id = o.id; v.at = o.at; if (/^[\w-]{1,24}$/.test(o.pb || '')) v.pb = o.pb; if (HEX.test(o.ses || '')) v.ses = o.ses; if (n0(o.cx, 9e11, 4.2e12)) v.cx = o.cx;
    if (o.done && typeof o.done === 'object' && n0(o.done.R, -1e4, 1e4) && /^(stop|target|exp|off|shut)$/.test(o.done.why)) v.done = { R: r3(o.done.R), why: o.done.why, t: n0(o.done.t, 9e11, 4.2e12) ? o.done.t : o.at }; return v;
  };
  /* → {st, b, why, done, need}. An order called off before its entry leaves nothing; one closed by hand ends at the candle of that moment */
  F.settle = function (o, B, now, fine) {
    var st = R.story(o), end = o.cx || Infinity, x = R.settle(st, o.cx ? B.filter(function (b) { return b[0] < o.cx; }) : B, now, fine); R.putAuto(st, x); var b = R.book(st), z = { st: st, b: b, why: x.why, done: !!x.done, need: x.need };
    if (o.cx && !x.done) { if (!b.n) { z.why = 'off'; z.done = true; } else { var c = B.filter(function (q) { return q[0] <= end && q[0] + q[5] > end; })[0] || B.filter(function (q) { return q[0] >= end; })[0]; if (c) { if (c[5] > (fine || MIN) && !c[6]) z.need = [c[0], c[5]]; st.ev.push({ id: 'shut' + o.id, k: 'f', d: -1, t: end, p: c[4], w: b.open, au: 1 }); z.b = R.book(st); z.why = 'shut'; z.done = true; } } }
    return z;
  };
  /* a finished order as a trade of the journal: paper, sized so that 1R is 100 units of play money */
  F.trade = function (o, z, jid) {
    var b = z.b; if (!z.done || !b.n || b.open > 0) return null; var q = 100 / b.D; return J.clean({ id: 'fp' + J.hash(o.id + o.at), j: jid, y: o.c, yr: o.c, mk: J.sym(o.c).k, s: b.s, q: q * b.inn / 100, e: b.ain, x: b.aout, sl: b.ain - b.s * b.D, tp: (R.targets(o)[0] || [])[0], t0: b.t0, t1: Math.max(b.t1, b.t0), f: 0, k: 'p', pb: o.pb || '', src: 'paper desk', nt: o.why || '' });
  };

  /* a plan for the visitor's own ticket: /journal/#plan=…  The credit goes where the reason is */
  F.ticket = function (r, v, npub) { var o = { c: r.c.c, s: r.c.s, e: v.e, sl: v.sl }; if (v.lad) o.lad = v.lad; else if (v.tp) o.tp = v.tp; o.why = txt((r.c.why ? r.c.why + '\n' : '') + '✍ ' + r.name + ' · ' + npub, 400); return '/journal/#plan=' + encodeURIComponent(JSON.stringify(o)); };

  /* what the visitor does not want to see: keys, single posts, words */
  F.Block = function (o) {
    o = o && typeof o === 'object' ? o : {}; var L = function (a, re, n) { return (Array.isArray(a) ? a : []).filter(function (x) { return typeof x === 'string' && re.test(x); }).slice(-n); }, B = { p: L(o.p, HEX, 500), h: L(o.h, HIDE, 500), w: lines(o.w, 60, 40) };
    B.pub = function (p) { return B.p.indexOf(p) >= 0; };
    B.hides = function (r) { if (B.pub(r.pub) || B.h.indexOf(r.id) >= 0 || (r.a && B.h.indexOf(r.a) >= 0)) return true; if (!B.w.length || !r.c) return false; var s = F.plain(r.name + ' ' + F.words(r.type === 'les' ? { type: 'x', content: JSON.stringify([r.c.ti, r.c.su, r.c.x]) } : { type: 'x', content: JSON.stringify(r.c) }) + (r.type === 'les' ? r.c.x : '')); return B.w.some(function (w) { return s.indexOf(F.plain(w)) >= 0; }); }; return B;
  };
  /* the key as a line of text the visitor can keep; the last four letters catch a typing mistake */
  F.keep = function (sk) { return 'ekf1-' + sk + '-' + ('000' + J.hash('floor' + sk)).slice(-4); };
  F.unkeep = function (s) { var m = /^\s*ekf1-([0-9a-f]{64})-([0-9a-z]{4})\s*$/.exec(String(s || '').toLowerCase()); return m && F.keep(m[1]).slice(-4) === m[2] ? m[1] : null; };
  return F;
});
