/* Author: Omid Dabbaghchi Mokri. entekhab.net/board/: the visitor's boards on the visitor's other computers. Asked for once, by a press; the key is made in the browser
   (localStorage «ek_board_box») and goes to the other computers with the account of «فضای من» (assets/account/sync.js), so a sign-in there is all it
   takes. Boards and pictures are sealed with that key (AES-GCM, live.js) before they leave; our server (server/board, /box) keeps what it cannot read.
   The newest copy counts; when the same board was changed on two computers both stay, one of them as a copy. «ek_board_cs_cache» = what this device
   has seen of the box: {k key's mark, b: {board: {r, u, d}}, x: {board: 1 = deleted for good here}}; it never leaves the device. */
(function () {
  'use strict';
  var w = window, C = w.EKBC, S = w.EKBS, X = w.EKBL, Y = {}, Z = w.crypto && w.crypto.subtle, KEY = 'ek_board_box', ST = 'ek_board_cs_cache', K = null, RUN = null, REM = {}, FILES = {}, INFO = { s: 0, max: 0, err: '', at: 0 }, MONTH = 30 * 864e5; if (!C || !S || !X || !Z || w.EKBX) return;
  var te = new TextEncoder(), td = new TextDecoder(), LS = null; try { LS = w.localStorage; } catch (e) { }
  function get(k) { try { return JSON.parse(LS.getItem(k)); } catch (e) { return null; } } function set(k, v) { try { LS.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function hex(u) { return Array.prototype.map.call(u, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); } function unhex(s) { return new Uint8Array(s.match(/../g).map(function (x) { return parseInt(x, 16); })); } function unb64(s) { s = atob(s); var u = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  Y.on = function () { var q = get(KEY); return !!(q && /^[0-9a-f]{64}$/.test(q.k || '')); }; Y.signed = function () { var q = get('ek_sync'); return !!(q && q.on); }; Y.info = INFO; Y.remote = function () { var o = {}; Object.keys(REM).forEach(function (i) { if (!REM[i].m.gone) o[i] = REM[i]; }); return o; };
  function keys() {
    var q = get(KEY), raw; if (!q || !/^[0-9a-f]{64}$/.test(q.k || '')) return Promise.reject(new Error('off')); if (K && K.k === q.k) return Promise.resolve(K); raw = unhex(q.k);
    return Z.importKey('raw', raw, 'HKDF', false, ['deriveBits', 'deriveKey']).then(function (b) { function d(i, n) { return Z.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: te.encode('entekhab-board-box-v1'), info: te.encode(i) }, b, n).then(function (x) { return new Uint8Array(x); }); } return Promise.all([d('id', 128), d('token', 128), d('seal', 256), d('names', 256)]); })
      .then(function (r) { return Promise.all([Z.importKey('raw', r[2], 'AES-GCM', false, ['encrypt', 'decrypt']), Z.importKey('raw', r[3], { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])]).then(function (s) { K = { k: q.k, id: hex(r[0]), tok: hex(r[1]), key: s[0], mac: s[1] }; return K; }); });
  }
  function name(s) { return Z.sign('HMAC', K.mac, te.encode(s)).then(function (b) { return hex(new Uint8Array(b).slice(0, 16)); }); }
  function call(m, n, body, was, q) { return fetch(X.API + '/box/' + K.id + (n ? '/' + n : '') + (q || ''), { method: m, cache: 'no-store', headers: Object.assign({ 'x-box': K.tok }, was == null ? {} : { 'x-was': String(was) }), body: body }).then(function (r) { if (r.ok) return r; return r.json().catch(function () { return {}; }).then(function (j) { var e = new Error(j.e || 'failed'); e.code = r.status; throw e; }); }); }
  function put(n, meta, data, was) { return Promise.all([X.seal(K.key, te.encode(JSON.stringify(meta))), X.seal(K.key, data)]).then(function (r) { var h = new Uint8Array(4); new DataView(h.buffer).setUint32(0, r[0].length); return call('PUT', n, new Blob([h, r[0], r[1]]), was); }).then(function (r) { return r.json(); }); }
  function fetchIt(n) { return call('GET', n).then(function (r) { return r.arrayBuffer().then(function (b) { return X.openIt(K.key, new Uint8Array(b)); }).then(function (u) { return { u: u, r: +r.headers.get('x-rev') || 0 }; }); }); }
  /* the list, kept for the next visit so that only a changed one comes again */
  var CU = '/board/box-list'; function kept() { return w.caches ? caches.open('ek-board-box').then(function (c) { return c.match(CU); }).then(function (r) { return r ? r.json() : null; }).then(function (j) { return j && j.id === K.id ? j : null; }).catch(function () { return null; }) : Promise.resolve(null); }
  function list() { return kept().then(function (o) { return call('GET', '', undefined, null, o ? '?r=' + o.r : '').then(function (r) { return r.json(); }).then(function (j) { INFO.s = j.s; INFO.max = j.max; if (j.same && o) return o; j.id = K.id; if (w.caches) caches.open('ek-board-box').then(function (c) { return c.put(CU, new Response(JSON.stringify(j))); }).catch(function () { }); return j; }); }).then(function (j) { REM = {}; FILES = {}; return Promise.all(Object.keys(j.f).map(function (n) { var f = j.f[n]; return X.openIt(K.key, unb64(f.m)).then(function (u) { var m = JSON.parse(td.decode(u)); if (m.k === 'f' && C.idOk(m.i)) FILES[m.i] = { n: n, m: m }; else if (m.k === 'b' && C.idOk(m.id)) REM[m.id] = { n: n, r: f.r, s: f.s, m: { id: m.id, name: C.str(m.name || '', 120), u: +m.u || 0, c: +m.c || 0, del: +m.del || 0, gone: +m.gone || 0, th: typeof m.th === 'string' && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(m.th) ? m.th : '', f: Array.isArray(m.f) ? m.f.filter(C.idOk) : [] } }; }).catch(function () { }); })); }); }
  function small(th) { return new Promise(function (ok) { if (!th) { ok(''); return; } var i = new Image(); i.onload = function () { try { var c = document.createElement('canvas'); c.width = 256; c.height = 160; c.getContext('2d').drawImage(i, 0, 0, 256, 160); var u = c.toDataURL('image/webp', 0.5); if (!/webp/.test(u)) u = c.toDataURL('image/jpeg', 0.5); ok(u.length < 24000 ? u : ''); } catch (e) { ok(''); } }; i.onerror = function () { ok(''); }; i.src = th; }); }
  function state() { var s = get(ST); if (!s || s.k !== K.id || !s.b) s = { k: K.id, b: {}, x: {} }; s.x = s.x || {}; return s; }
  function each(L, f) { return L.reduce(function (p, x) { return p.then(function () { return f(x); }); }, Promise.resolve()); }
  function up(b, was, s) {
    return S.get(b.id).then(function (r) {
      if (!r) return; var F = C.files(r.els); return each(F, function (i) { if (FILES[i]) return; return S.file(i).then(function (f) { if (!f || !f.blob) return; return Promise.all([name('f' + i), f.blob.arrayBuffer()]).then(function (q) { if (q[1].byteLength > 8.5e6) return; var m = { k: 'f', i: i, w: f.w, h: f.h, t: f.blob.type }; return put(q[0], m, new Uint8Array(q[1])).then(function () { FILES[i] = { n: q[0], m: m }; }); }); }); })
        .then(function () { return Promise.all([name('b' + r.id), small(r.th)]); }).then(function (q) { var full = { id: r.id, name: r.name, bg: r.bg, vs: r.vs, pat: r.pat, els: r.els, view: r.view, c: r.c, u: r.u, th: r.th, del: r.del }, m = { k: 'b', id: r.id, name: r.name, u: r.u, c: r.c, del: r.del, th: q[1], f: F }; return put(q[0], m, te.encode(JSON.stringify(full)), was).then(function (j) { s.b[r.id] = { r: j.r, u: r.u, d: r.del || 0 }; REM[r.id] = { n: q[0], r: j.r, m: m }; set(ST, s); }); });
    });
  }
  function down(id, s) {
    var R = REM[id]; return fetchIt(R.n).then(function (q) {
      var b = C.board(JSON.parse(td.decode(q.u))); if (!b || b.id !== id) throw new Error('shape'); return each(C.files(b.els), function (i) { return S.file(i).catch(function () { return null; }).then(function (f) { if (f || !FILES[i]) return; return fetchIt(FILES[i].n).then(function (p) { var m = FILES[i].m; if (!/^image\/(png|jpeg|webp|gif)$/.test(m.t)) return; return S.putFile({ id: i, w: +m.w || 0, h: +m.h || 0, blob: new Blob([p.u], { type: m.t }), at: Date.now() }); }).catch(function () { }); }); })
        .then(function () { return S.get(id); }).then(function (o) { if (o) { if (o.n) { b.n = o.n; b.lu = o.lu; } return S.mark(o).catch(function () { }); } }).then(function () { return S.put(b); }).then(function () { s.b[id] = { r: q.r || R.r, u: b.u, d: b.del || 0 }; set(ST, s); });
    });
  }
  function busy(id) { return !!(w.EKB && w.EKB.now && w.EKB.now.state().B.id === id); }
  function round() {
    var ch = 0, s; return keys().then(list).then(function () { s = state(); return S.all(); }).then(function (A) {
      var here = {}, J = []; A.forEach(function (b) { here[b.id] = b; });
      Object.keys(s.x).forEach(function (id) { J.push(function () { return (REM[id] && !REM[id].m.gone ? put(REM[id].n, { k: 'b', id: id, gone: Date.now() }, new Uint8Array(0)) : Promise.resolve()).then(function () { delete REM[id]; delete s.x[id]; delete s.b[id]; set(ST, s); }); }); });
      A.forEach(function (b) {
        if (s.x[b.id] || (!b.k && !b.name)) return; var R = REM[b.id], t = s.b[b.id], dirty = !t || t.u !== b.u || t.d !== (b.del || 0);
        if (!R) { if (!(b.del && (!t || b.del < Date.now() - MONTH))) J.push(function () { return up(b, 0, s); }); return; }
        /* deleted for good on another computer: only that word removes a board here, never a missing one */
        if (R.m.gone) { if (dirty && t && b.u > R.m.gone) J.push(function () { return up(b, R.r, s); }); else if (!busy(b.id)) J.push(function () { ch++; delete s.b[b.id]; set(ST, s); return S.del(b.id); }); return; }
        if (!t && R.m.u === b.u) { s.b[b.id] = { r: R.r, u: b.u, d: R.m.del || 0 }; set(ST, s); return; } if (t && R.r === t.r) { if (dirty) J.push(function () { return up(b, t.r, s); }); return; }
        if (busy(b.id)) return; if (!dirty) { J.push(function () { ch++; return down(b.id, s); }); return; }
        J.push(function () { return S.get(b.id).then(function (o) { if (!o) return; o.id = 'b' + C.id(); o.name = (o.name || Y.word('un')) + ' (' + Y.word('here') + ')'; delete o.n; delete o.lu; return S.put(o); }).then(function () { ch++; return down(b.id, s); }); });
      });
      var far = Object.keys(REM).filter(function (id) { return !here[id] && !s.x[id]; }).sort(function (a, b) { return REM[b].m.u - REM[a].m.u; }), lite = navigator.connection && navigator.connection.saveData; far.forEach(function (id, i) { var m = REM[id].m; if (m.gone ? m.gone < Date.now() - 6 * MONTH : m.del && m.del < Date.now() - MONTH) J.push(function () { return call('DELETE', REM[id].n).then(function () { delete REM[id]; delete s.b[id]; set(ST, s); }); }); else if (!m.del && !m.gone && i < 30 && !lite && REM[id].s < 1e6) J.push(function () { ch++; return down(id, s); }); });
      return each(J, function (f) { return f().catch(function (e) { if (e.code === 507) INFO.err = 'full'; else if (e.code !== 409 && e.message !== 'shape') throw e; }); });
    }).then(function () { var used = {}; Object.keys(REM).forEach(function (id) { (REM[id].m.f || []).forEach(function (i) { used[i] = 1; }); }); return each(Object.keys(FILES).filter(function (i) { return !used[i]; }), function (i) { return call('DELETE', FILES[i].n).then(function () { delete FILES[i]; }); }); }).then(function () { INFO.at = Date.now(); return ch; });
  }
  /* one round at a time, also between tabs */
  Y.sync = function () { if (RUN) return RUN; INFO.err = ''; RUN = (navigator.locks ? navigator.locks.request('ek-board-box', round) : round()).then(function (n) { RUN = null; return n; }, function (e) { RUN = null; INFO.err = e.message === 'off' ? '' : e.code === 507 ? 'full' : e.code === 429 ? 'often' : e.code === 403 ? 'key' : 'net'; return 0; }); return RUN; };
  /* a board that is only in the box yet: fetched when it is opened */
  Y.bring = function (id) { return keys().then(function () { return REM[id] ? null : list(); }).then(function () { if (!REM[id] || REM[id].m.gone) throw new Error('none'); return down(id, state()); }); };
  Y.kill = function (id) { return keys().then(function () { var s = state(); s.x[id] = 1; set(ST, s); }).catch(function () { }); };
  Y.start = function () { var E = w.EKSync, p = E ? Promise.resolve(E.now()).catch(function () { }) : Promise.resolve(); return p.then(function () { if (!Y.on()) { var a = w.crypto.getRandomValues(new Uint8Array(32)); if (!set(KEY, { k: hex(a), at: Date.now() })) throw new Error('store'); } return E ? E.now() : 0; }).catch(function () { }).then(Y.sync); };
  Y.word = function (k) { return k; }; w.EKBX = Y;
})();
