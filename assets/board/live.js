/* Author: Omid Dabbaghchi Mokri. entekhab.net: a class drawing on one board together (server/board on our own server passes the messages on).
   The class code (12 letters, about 59 bits) is made in the teacher's browser and travels in the link behind «#», which browsers never send. The
   room's name and the key both come out of it by PBKDF2, so the server and the network see ciphertext only (AES-GCM). Who may draw is the server's
   word, stamped on each message; every browser also keeps to one rule: a student changes only what that student drew.
   SH = the board as the room has it, HK.L() = the board here; what differs goes out as a change {s: elements, r: places, d: gone, o: order}. A change
   of ours that the room has not confirmed yet wins over one that came before it in the room's order. A stroke under way, the laser and the teacher's
   view travel as passing messages that may be lost. EKBL.diff and .apply are plain arithmetic: tests/test_live.mjs. */
(function (root) {
  'use strict';
  var C = root.EKBC, X = {}, AB = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; if (!C) return;
  function dict(L) { var m = Object.create(null); L.forEach(function (e) { m[e.id] = e; }); return m; }
  /* ================================================================ the arithmetic */
  /* only what changed of a chart: its candles are long and only the last one moves */
  function patch(a, b) { var k, o = { id: b.id, _: 1, k: {}, x: [] }, i, n = Math.min(a.d.length, b.d.length); for (k in b) if (k !== 'd' && k !== 'id' && JSON.stringify(a[k]) !== JSON.stringify(b[k])) o.k[k] = b[k]; for (k in a) if (!(k in b) || b[k] === undefined) if (a[k] !== undefined) o.x.push(k); for (i = 0; i < n && (a.d[i] === b.d[i] || a.d[i].join() === b.d[i].join()); i++); o.i = i; o.d = b.d.slice(i); if (b.d.length < a.d.length) o.n = b.d.length; return o; }
  function unpatch(a, o) { if (!a || a.t !== 'chart' || !(o.i >= 0) || o.i > a.d.length || !Array.isArray(o.d)) return null; var b = {}, k; for (k in a) b[k] = a[k]; for (k in o.k || {}) b[k] = o.k[k]; (o.x || []).forEach(function (q) { delete b[q]; }); b.id = a.id; b.t = 'chart'; b.d = a.d.slice(0, o.i).concat(o.d); return C.el(b); }
  X.diff = function (A, B) {
    var a = dict(A), b = dict(B), s = [], d = [], r = [], prev = '', run = null, last = ''; A.forEach(function (e) { if (!b[e.id]) d.push(e.id); else last = e.id; });
    B.forEach(function (e) { var x = a[e.id]; if (x) { if (x !== e) s.push(x.t === 'chart' && e.t === 'chart' && x.d.length > 30 ? patch(x, e) : e); prev = e.id; run = null; } else { s.push(e); if (run) run[1]++; else r.push(run = [prev === last ? '$' : prev, 1, s.length - 1]); } });
    if (!s.length && !d.length) { var same = A.length === B.length && A.every(function (e, i) { return e.id === B[i].id; }); return same ? null : { o: B.map(function (e) { return e.id; }) }; }
    var op = {}; if (s.length) op.s = s; if (d.length) op.d = d; if (r.length) op.r = r; var T = X.apply(A, op); if (T.length !== B.length || T.some(function (e, i) { return e.id !== B[i].id; })) op.o = B.map(function (e) { return e.id; }); return op;
  };
  /* skip(id): what must stay as it is here */
  X.apply = function (L, op, skip) {
    var m = dict(L), gone = {}, set = Object.create(null), fresh = [], S = op.s || [], out; (op.d || []).forEach(function (i) { if (!skip || !skip(i)) gone[i] = 1; });
    S.forEach(function (e) { if (skip && skip(e.id)) return; if (e._) { var x = m[e.id] && unpatch(m[e.id], e); if (x) set[e.id] = x; } else if (m[e.id] && !gone[e.id]) set[e.id] = e; else { fresh.push(e); gone[e.id] = 1; } });
    out = L; if (S.length || (op.d && op.d.length)) { out = []; L.forEach(function (e) { if (!gone[e.id]) out.push(set[e.id] || e); }); }
    if (fresh.length) {
      var f = dict(fresh), at = Object.create(null), end = [], q = S.filter(function (e) { return f[e.id] === e; }), known = dict(out); (op.r || []).forEach(function (r) { var a = r[0], i = r[2] | 0; S.slice(i, i + (r[1] | 0)).forEach(function (e) { if (f[e.id] !== e) return; if (a === '' || (a !== '$' && known[a])) (at['$' + a] = at['$' + a] || []).push(e); else end.push(e); }); });
      var put = dict([].concat.apply(end.slice(), Object.keys(at).map(function (k) { return at[k]; }))); q.forEach(function (e) { if (!put[e.id]) end.push(e); });
      if (Object.keys(at).length) { var o2 = (at.$ || []).slice(); out.forEach(function (e) { o2.push(e); if (at['$' + e.id]) o2.push.apply(o2, at['$' + e.id]); }); out = o2; } out = out.concat(end);
    }
    if (op.o && op.o.length) { var w = dict(out), R = [], seen = {}; op.o.forEach(function (i) { if (w[i] && !seen[i]) { seen[i] = 1; R.push(w[i]); } }); out.forEach(function (e, j) { if (!seen[e.id]) R.push(e); }); out = R; } return out;
  };
  /* what a student may not touch comes back as it was */
  X.guard = function (L, N, mine) { var n = dict(N), l = dict(L), any = L.some(function (e) { return !mine(e.id) && n[e.id] !== e; }); if (!any) return N; return L.filter(function (e) { return !mine(e.id) || n[e.id]; }).map(function (e) { return mine(e.id) ? n[e.id] : e; }).concat(N.filter(function (e) { return !l[e.id]; })); };
  /* a change as it came over the network: each element checked, and only what its sender may change */
  X.clean = function (op, n, own, has) {
    if (!op || typeof op !== 'object') return null; function ids(a) { return Array.isArray(a) ? a.filter(C.idOk).slice(0, 20000) : []; } function free(i) { return !n || own(i) === n || !has(i); } var o = {}, S = Array.isArray(op.s) ? op.s.slice(0, 20000) : [];
    o.s = S.map(function (e) { if (!e || typeof e !== 'object' || !C.idOk(e.id) || !free(e.id)) return null; if (e._) return { id: e.id, _: 1, k: e.k && typeof e.k === 'object' ? e.k : {}, x: Array.isArray(e.x) ? e.x : [], i: e.i | 0, d: Array.isArray(e.d) ? e.d.slice(0, 6000) : [] }; return C.el(e); }).filter(Boolean); o.d = ids(op.d).filter(function (i) { return !n || own(i) === n; });
    if (Array.isArray(op.r) && S.length === o.s.length) o.r = op.r.filter(function (r) { return Array.isArray(r) && typeof r[0] === 'string' && r[1] > 0 && r[2] >= 0; }); if (!n && op.o) o.o = ids(op.o); return o;
  };
  X.code = function () { var a = new Uint8Array(1), s = ''; while (s.length < 12) { root.crypto.getRandomValues(a); if (a[0] < 248) s += AB[a[0] % 31]; } return s; };
  X.read = function (s) { s = String(s || ''); var m = /#c=([A-Za-z0-9-]{12,20})/.exec(s); s = (m ? m[1] : s).toUpperCase().replace(/[\s-]/g, ''); return s.length === 12 && s.split('').every(function (c) { return AB.indexOf(c) >= 0; }) ? s : null; };
  X.nice = function (c) { return c.replace(/(.{4})(?=.)/g, '$1-'); };
  X.sum = function (L) { var h = 0; L.forEach(function (e) { var i, q = 7; for (i = 0; i < e.id.length; i++) q = (q * 31 + e.id.charCodeAt(i)) | 0; h = (h + q) | 0; }); return [L.length, h]; };

  /* ================================================================ sealing */
  var te = new TextEncoder(), td = new TextDecoder(), Z = root.crypto && root.crypto.subtle;
  function keys(code) { return Z.importKey('raw', te.encode(code), 'PBKDF2', false, ['deriveBits']).then(function (k) { return Z.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('entekhab-board-class-v1'), iterations: 150000 }, k, 384); }).then(function (b) { b = new Uint8Array(b); return Z.importKey('raw', b.slice(16, 48), 'AES-GCM', false, ['encrypt', 'decrypt']).then(function (k) { return { room: hex(b.slice(0, 16)), key: k }; }); }); }
  function hex(u) { var s = '', i; for (i = 0; i < u.length; i++) s += ('0' + u[i].toString(16)).slice(-2); return s; } function rnd(n) { return root.crypto.getRandomValues(new Uint8Array(n)); }
  function pipe(u, S) { return new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  function join() { var n = 0, a = arguments, i, o, p = 0; for (i = 0; i < a.length; i++) n += a[i].length; o = new Uint8Array(n); for (i = 0; i < a.length; i++) { o.set(a[i], p); p += a[i].length; } return o; }
  function seal(k, u) { return (u.length > 160 && root.CompressionStream ? pipe(u, new CompressionStream('deflate-raw')).then(function (z) { return z.length < u.length ? join([1], z) : join([0], u); }) : Promise.resolve(join([0], u))).then(function (p) { var iv = rnd(12); return Z.encrypt({ name: 'AES-GCM', iv: iv }, k, p).then(function (c) { return join(iv, new Uint8Array(c)); }); }); }
  function openIt(k, u) { return Z.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, k, u.slice(12)).then(function (p) { p = new Uint8Array(p); return p[0] === 1 ? pipe(p.slice(1), new DecompressionStream('deflate-raw')) : p.slice(1); }); }
  X.seal = seal; X.openIt = openIt; X.keys = keys; function str(o) { return te.encode(JSON.stringify(o)); } function obj(u) { return JSON.parse(td.decode(u)); } function b64(u) { var s = '', i; for (i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); } function unb64(s) { s = atob(s); var u = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }

  X.API = root.EK_BOARD_API || 'https://board.77-216-236-152.sslip.io'; X.ok = root.EKBL_OK;
  /* ================================================================ one class, seen from this browser. o: {code, host: token or '', name} */
  X.start = function (HK, o) {
    var N = { host: !!o.host, code: o.code, n: null, may: o.host ? 1 : 0, all: 0, lock: 0, door: 0, ppl: [], cnt: 0, up: 0, over: '', teacher: 1, follow: 1, hand: 0 }, K = null, ws = null, SH = [], OW = Object.create(null), pend = [], out = Promise.resolve(), inn = Promise.resolve(), ep = null, seq = -1, W = null, tries = 0, tm = 0, poll = 0, FILES = {}, WANT = {}, gh = {}, ptr = {}, gx = null, lk = '', vs = null, last = {}, box = null, dev, shown = null, synced = 0, bad = 0, pingT = 0, HAVE = {}, lose = 0;
    try { dev = localStorage.getItem('ek_board_dev_cache'); if (!/^[0-9a-f]{32}$/.test(dev || '')) localStorage.setItem('ek_board_dev_cache', dev = hex(rnd(16))); } catch (e) { dev = hex(rnd(16)); }
    function own(i) { return OW[i]; } function mine(i) { return N.host || (N.may && OW[i] === N.n) || !dictHas(i); } function dictHas(i) { return SHM[i]; } var SHM = {}; function setSH(L) { SH = L; SHM = dict(L); }
    N.mine = function (e) { return mine(typeof e === 'string' ? e : e.id); }; N.guard = function (L, M) { return N.host ? M : X.guard(L, M, mine); };
    function tell(t) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(t)); } N.tell = function (t) { tell(t); };
    /* outgoing data keeps its order; sealing takes time */
    function send(kind, u, pre, easy) { var s = ws; out = out.then(function () { if (!s || s !== ws || s.readyState !== 1 || (easy && s.bufferedAmount > 40000)) return; return seal(K.key, u).then(function (c) { if (s === ws && s.readyState === 1) s.send(join([kind], pre || [], c)); }); }).catch(function () { }); return out; }
    function pinned(i) { for (var q = 0; q < pend.length; q++) if (pend[q][i]) return 1; return 0; }
    /* ---- our changes */
    function flush() {
      if (!N.up || !synced) return; var L = HK.L(); if (L === SH) return; if (!N.may) { if (!N.host) HK.set(SH); return; } var op = X.diff(SH, L); if (!op) { setSH(L); return; } var ids = {}; (op.s || []).forEach(function (e) { ids[e.id] = 1; if (!N.host && !SHM[e.id]) OW[e.id] = N.n; }); (op.d || []).forEach(function (i) { ids[i] = 1; delete OW[i]; });
      pics(op.s || []); pend.push(ids); setSH(L); send(1, str(op));
    }
    function pics(S) { S.forEach(function (e) { if (e.t === 'img' && !FILES[e.i]) { FILES[e.i] = 1; sendPic(e.i); } }); }
    function fkey(i) { return Z.digest('SHA-256', te.encode(K.room + i)).then(function (b) { return new Uint8Array(b).slice(0, 16); }); }
    function sendPic(i) { HK.file(i).then(function (f) { if (!f || !f.blob) return; return Promise.all([fkey(i), f.blob.arrayBuffer()]).then(function (r) { var kx = hex(r[0]); if (HAVE[kx]) return; HAVE[kx] = 1; if (r[1].byteLength > 3.9e6) { HK.say('lvbig'); return; } var h = str({ i: i, w: f.w, h: f.h, t: f.blob.type }); return send(5, join([h.length >> 8, h.length & 255], h, new Uint8Array(r[1])), r[0]); }); }).catch(function () { }); }
    N.need = function (i) { if (WANT[i] || !K) return; WANT[i] = 1; setTimeout(function () { delete WANT[i]; }, 20000); fkey(i).then(function (k) { tell({ t: 'need', k: hex(k) }); }); };
    function snap() { flush(); var s = seq, ow = {}, L = HK.L(); L.forEach(function (e) { if (OW[e.id]) ow[e.id] = OW[e.id]; }); pics(L); send(4, str({ els: L, ow: ow }), [s >>> 24, (s >>> 16) & 255, (s >>> 8) & 255, s & 255]); }
    /* ---- what the room says */
    function change(n, op) {
      op = X.clean(op, n, own, dictHas); if (!op) return; var l = HK.L(), lm = dict(l), sk = function (i) { return pinned(i); }, dirty = function (i) { return pinned(i) || lm[i] !== SHM[i]; }, was = SHM;
      (op.s || []).forEach(function (e) { if (n && !was[e.id]) OW[e.id] = n; if (n) delete gh[n]; }); (op.d || []).forEach(function (i) { delete OW[i]; }); delete gh[n]; var S2 = X.apply(SH, op, sk), m2 = null, op2 = C.with(op, { s: (op.s || []).map(function (e) { if (!e._) return e; if (!m2) m2 = dict(S2); return m2[e.id]; }).filter(Boolean) }), L2 = l === SH ? S2 : X.apply(l, op2, dirty); setSH(S2); HK.remote(L2, function (P) { return X.apply(P, op2); });
    }
    function adopt() {
      var n = W; W = null; var l = HK.L(), base = SH, ld = null; if (base.length || synced) { var B0 = base.filter(function (e) { return !pinned(e.id); }), gone = []; pend.forEach(function (p) { for (var i in p) if (!SHM[i]) gone.push(i); }); ld = X.diff(B0, l) || {}; if (gone.length) ld.d = (ld.d || []).concat(gone); delete ld.o; } if (lose) { lose = 0; ld = null; }
      pend = []; if (N.host && !base.length && !n.snap && !n.ops) { setSH(l); return; } if (n.snap || n.ops) { OW = n.ow; if (N.host && !base.length) HK.mark(); setSH(n.els); var M = ld && N.may ? X.apply(n.els, N.host ? ld : X.clean(ld, N.n, function (i) { return n.ow[i]; }, (function (h) { return function (i) { return h[i]; }; })(dict(n.els))) || {}) : n.els; HK.set(M); } else if (!N.host) { setSH([]); HK.set([]); } else setSH([]);
    }
    function look(q) { if (N.host || !q || typeof q !== 'object') return; HK.look(q); if (q.v) goto(q.v); }
    function goto(v) { if (!Array.isArray(v) || v.length !== 4 || !v.every(function (x) { return typeof x === 'number' && isFinite(x); }) || v[2] <= v[0] || v[3] <= v[1]) return; box = v; if (N.follow && !N.host && !HK.busy()) { HK.show(v); shown = HK.V(); vs = HK.size(); } }
    N.back = function () { N.follow = 1; if (box) { HK.show(box); shown = HK.V(); } paint(); };
    function passing(n, q) {
      if (!q || typeof q !== 'object') return; var t = Date.now(); if (q.v && !n) goto(q.v); if (Array.isArray(q.h) && !n && !pend.length && q.q === seq && HK.L() === SH) { var a = X.sum(SH); if (a[0] !== q.h[0] || a[1] !== q.h[1]) { if (++bad > 1) { bad = 0; tell({ t: 'whole' }); } } else bad = 0; }
      if (q.m) ptr[n] = Array.isArray(q.m) && isFinite(q.m[0]) && isFinite(q.m[1]) ? { x: +q.m[0], y: +q.m[1], t: t } : null; if (Array.isArray(q.z) && q.z.length < 400) HK.laser(q.z); if (q.g === 0) { delete gh[n]; HK.over(); return; }
      if (q.g) { var e = q.g, G = gh[n]; if (e.t === 'pen') { if (!Array.isArray(q.p)) return; if (!q.a) { G = gh[n] = { p: [], k: q.k, x: 0, y: 0 }; } if (!G || G.k !== q.k || G.p.length !== q.a || G.p.length > 60000) return; for (var i = 0; i + 2 < q.p.length; i += 3) { G.x += +q.p[i] || 0; G.y += +q.p[i + 1] || 0; G.p.push(G.x / 10, G.y / 10, (+q.p[i + 2] || 0) / 100); } e.p = G.p; G.e = C.el(e); } else G = gh[n] = { e: C.el(e), p: [] }; if (G.e) { G.e.id = '_g' + n; G.t = t; } else delete gh[n]; HK.over(); } if (q.m) HK.over();
    }
    N.ghosts = function () { var r = [], t = Date.now(); for (var n in gh) { if (gh[n].e && t - gh[n].t < 6000) r.push(gh[n].e); else if (t - gh[n].t >= 6000) delete gh[n]; } return r; };
    N.points = function () { var r = [], t = Date.now(); for (var n in ptr) if (ptr[n] && t - ptr[n].t < 2500) r.push(ptr[n]); return r; };
    N.tags = function () { if (!N.host) return []; var r = []; for (var n in gh) { var e = gh[n].e, p = N.ppl.filter(function (q) { return q.n === +n; })[0]; if (e && p) { var b = C.box(e); r.push([p.name, b[0], b[1]]); } } return r; };
    function text(m) {
      if (m.t === 'hi') { N.n = m.n; N.cnt = Math.max(0, m.c - 1); if (ep && ep !== m.ep) { seq = -1; } ep = m.ep; N.fresh = m.fresh; if (m.files) { FILES = {}; HAVE = {}; m.files.forEach(function (k) { HAVE[k] = 1; }); } N.wait = 0; }
      else if (m.t === 'me') { var was = N.may; N.may = N.host ? 1 : m.d; N.lock = m.lock; N.all = m.all; N.door = m.door; if (!N.host && was !== N.may) { if (N.may) N.hand = 0; HK.role(N.may, synced); } paint(); }
      else if (m.t === 'whole') W = { els: [], ow: Object.create(null), snap: 0, ops: 0 }; else if (m.t === 'sync') { seq = m.s; if (W) adopt(); else if (pend.length) { W = null; pend.forEach(function (p) { for (var i in p) { if (SHM[i]) delete SHM[i]; else SHM[i] = { id: i }; } }); pend = []; SH = SH.filter(function (e) { return SHM[e.id]; }).concat(Object.keys(SHM).filter(function (i) { return !SHM[i].t; }).map(function (i) { return SHM[i]; })); } synced = 1; N.up = 1; tries = 0; paint(); if (N.host && N.fresh) { OW = Object.create(null); setSH(HK.L()); snap(); lk = ''; } flush(); HK.over(); }
      else if (m.t === 'ack') { pend.shift(); seq = m.s; } else if (m.t === 'nack') { pend.shift(); if (m.big) { HK.say('lvbig'); lose = 1; } tell({ t: 'whole' }); } else if (m.t === 'big') HK.say('lvbig'); else if (m.t === 'snap') snap();
      else if (m.t === 'who') { var old = N.ppl; Promise.all(m.l.map(function (p) { var o1 = old.filter(function (x) { return x.n === p.n && x.nm === p.nm; })[0]; if (o1) { o1.d = p.d; var h0 = o1.h; o1.h = p.h; if (p.h && !h0) HK.say('lvhandup', o1.name); return o1; } p.name = '؟'; return openIt(K.key, unb64(p.nm)).then(function (u) { p.name = C.str(td.decode(u), 24).trim() || '؟'; if (p.h) HK.say('lvhandup', p.name); return p; }, function () { return p; }); })).then(function (l) { N.ppl = l; N.cnt = l.length; paint(); }); } else if (m.t === 'cnt') { N.cnt = m.c; paint(); } else if (m.t === 'host') { N.teacher = m.v; paint(); }
      else if (m.t === 'no' && !N.host && (m.w === 'none' || m.w === 'often' || m.w === 'busy')) { N.wait = 1; tries = synced ? 3 : 9; paint(); } else if (m.t === 'no') stop(m.w); else if (m.t === 'end') stop(N.host && m.w === 'end' ? 'done' : m.w === 'time' ? 'time' : 'end'); else if (m.t === 'twice') stop('twice');
    }
    function bin(u) {
      var k = u[0], n = (u[1] << 8) | u[2]; if (k === 1) { var s = ((u[3] << 24) | (u[4] << 16) | (u[5] << 8) | u[6]) >>> 0; return openIt(K.key, u.slice(7)).then(obj).then(function (op) { if (W) { var m0 = dict(W.els); op = X.clean(op, n, function (i) { return W.ow[i]; }, function (i) { return m0[i]; }); if (op) { (op.s || []).forEach(function (e) { if (n && !m0[e.id]) W.ow[e.id] = n; }); W.els = X.apply(W.els, op); W.ops++; } } else if (s > seq) return rest().then(function () { seq = s; change(n, op); }); }, function () { }); }
      if (k === 2) return openIt(K.key, u.slice(3)).then(obj).then(function (q) { passing(n, q); }, function () { }); if (k === 3) return openIt(K.key, u.slice(1)).then(obj).then(look, function () { });
      if (k === 4) return openIt(K.key, u.slice(5)).then(obj).then(function (q) { if (!W || !q || !Array.isArray(q.els)) return; W.els = C.els(q.els); W.snap = 1; W.ow = Object.create(null); var i; for (i in q.ow || {}) if (C.idOk(i) && q.ow[i] > 0) W.ow[i] = q.ow[i] | 0; }, function () { });
      if (k === 5) return openIt(K.key, u.slice(17)).then(function (p) { var n1 = (p[0] << 8) | p[1], h = obj(p.slice(2, 2 + n1)); if (!C.idOk(h.i) || !/^image\/(png|jpeg|webp|gif)$/.test(h.t)) return; FILES[h.i] = 1; return HK.gotFile({ id: h.i, w: +h.w || 0, h: +h.h || 0, blob: new Blob([p.slice(2 + n1)], { type: h.t }), at: Date.now() }); }, function () { });
    }
    /* a hand that is moving something is not disturbed */
    function rest() { return new Promise(function (ok) { (function f() { if (N.over || !HK.busy()) ok(); else setTimeout(f, 40); })(); }); }
    /* ---- the line itself */
    function dial() {
      if (N.over) return; clearTimeout(tm); var s; try { s = ws = new WebSocket(X.API.replace(/^http/, 'ws') + '/live'); } catch (e) { retry(); return; } s.binaryType = 'arraybuffer'; inn = Promise.resolve(); out = Promise.resolve();
      s.onopen = function () { seal(K.key, te.encode(o.name || '')).then(function (c) { if (s !== ws || s.readyState !== 1) return; s.send(JSON.stringify({ t: 'join', r: K.room, d: dev, h: o.host || undefined, open: o.host ? 1 : undefined, nm: N.host ? '' : b64(c), ep: ep || undefined, s: synced && seq >= 0 ? seq : undefined })); }); };
      s.onmessage = function (e) { var x = e.data; last.in = Date.now(); inn = inn.then(function () { if (s !== ws) return; return typeof x === 'string' ? text(JSON.parse(x)) : bin(new Uint8Array(x)); }).catch(function (er) { if (root.EKBL_LOG) root.EKBL_LOG(String(er && er.stack)); }); }; s.onclose = function () { if (s !== ws) return; ws = null; N.up = 0; W = null; paint(); retry(); };
    }
    function retry() { if (N.over) return; clearTimeout(tm); tm = setTimeout(dial, Math.min(15000, 700 * Math.pow(1.8, tries++)) * (0.8 + Math.random() * 0.4)); }
    function net() { if (!N.over && !ws) { tries = 0; dial(); } } root.addEventListener('online', net);
    function stop(why) { if (N.over) return; N.over = why || 'left'; N.up = 0; clearInterval(poll); clearTimeout(tm); root.removeEventListener('online', net); var s = ws; ws = null; if (s) { s.onclose = null; try { s.close(); } catch (e) { } } gh = {}; HK.ended(N.over); }
    N.leave = function () { flush(); var q = out; q.then(function () { stop('left'); }); return q; }; N.end = function () { tell({ t: 'end' }); setTimeout(function () { stop('done'); }, 1500); };
    N.clear = function (n) { var L = HK.L(), M = L.filter(function (e) { return n ? OW[e.id] !== n : !OW[e.id]; }); if (M.length !== L.length) HK.commit(M); }; N.count = function (n) { return HK.L().filter(function (e) { return n ? OW[e.id] === n : OW[e.id]; }).length; };
    N.raise = function () { N.hand = N.hand ? 0 : 1; tell({ t: 'hand', v: N.hand }); paint(); }; function paint() { HK.bar(); }
    /* ---- ten times a second: what changed here goes out */
    function tick() {
      if (!N.up || !synced) return; var t = Date.now(); if (!HK.busy()) { if (HK.L() !== SH) flush(); } if (last.in && t - last.in > 40000 && t - pingT > 15000) { pingT = t; tell({ t: 'ping' }); if (t - last.in > 70000 && ws) { var s = ws; s.onclose = null; try { s.close(); } catch (e) { } ws = null; N.up = 0; paint(); retry(); return; } }
      var V = HK.V(), z = HK.size(), q = {}, any = 0, g = HK.live();
      if (N.host) { if (V !== shown || z !== vs) { if (t - (last.v || 0) > 160) { shown = V; vs = z; last.v = t; q.v = HK.box(); any = 1; last.vv = 1; } } var lq = JSON.stringify(HK.lookOf()); if (lq !== lk || (last.vv && t - (last.l || 0) > 3000)) { lk = lq; last.vv = 0; last.l = t; var o1 = JSON.parse(lq); o1.v = HK.box(); send(3, str(o1)); } if (t - (last.h || 0) > 20000 && !pend.length && HK.L() === SH) { last.h = t; q.h = X.sum(SH); q.q = seq; any = 1; } }
      else if (z !== vs) { vs = z; if (N.follow && box) { HK.show(box); shown = HK.V(); } } else if (N.follow && box && V !== shown) { N.follow = 0; paint(); }
      if (!N.may) { if (any) send(2, str(q), null, 1); return; }
      if (g) { var e = g, p, a, i, d; if (e.t === 'pen') { if (!gx || gx.g !== HK.G()) gx = { g: HK.G(), n: 0, x: 0, y: 0, k: (Math.random() * 1e9) | 0 }; p = e.p; a = gx.n; if (p.length > a || !a) { d = []; for (i = a; i + 2 < p.length; i += 3) { var x1 = Math.round(p[i] * 10), y1 = Math.round(p[i + 1] * 10); d.push(x1 - gx.x, y1 - gx.y, Math.round(p[i + 2] * 100)); gx.x = x1; gx.y = y1; } gx.n = p.length; e = C.with(e, { p: undefined }); q.g = e; q.p = d; q.a = a; q.k = gx.k; any = 1; } } else { var js = JSON.stringify(e); if (!gx || gx.j !== js) { gx = { j: js }; q.g = e; any = 1; } } } else if (gx) { gx = null; q.g = 0; any = 1; }
      var c = HK.ptr(); if (c) { if (!last.m || last.m[0] !== c[0] || last.m[1] !== c[1] || t - last.mt > 1500) { q.m = c; last.m = c; last.mt = t; any = 1; } } else if (last.m) { last.m = null; q.m = 1; any = 1; } var ls = HK.newLaser(); if (ls.length) { q.z = ls; any = 1; }
      if (any) send(2, str(q), null, 1);
    }
    N.state = function () { return { sh: SH, seq: seq, pend: pend.length, ow: OW, ep: ep }; }; N.cut = function () { if (ws) ws.close(); };
    N.ready = keys(o.code).then(function (k) { K = k; N.room = k.room; dial(); poll = setInterval(tick, 90); }); return N;
  };
  root.EKBL = X;
})(typeof window !== 'undefined' ? window : globalThis);
