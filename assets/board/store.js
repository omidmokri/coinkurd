/* Author: Omid Dabbaghchi Mokri. entekhab.net: where the drawing boards are kept: IndexedDB «ek_board» of the visitor's own browser, nothing leaves it.
   boards {id, name, bg, pat, els, view, c, u, th small picture, n note, lu, del}  files {id, blob, w, h}  old {k: id|time, …board}: earlier states
   tpl {id, name, els, th}: the visitor's own templates. Everything read is checked by core.js. */
(function () {
  'use strict';
  var w = window, C = w.EKBC, S = {}, DB = null, OPEN = null, KEEP = 10; if (!C) return;
  function req(r) { return new Promise(function (ok, no) { r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; }); }
  function db() {
    if (DB) return Promise.resolve(DB); if (OPEN) return OPEN; OPEN = new Promise(function (ok, no) {
      var r; try { r = w.indexedDB.open('ek_board', 1); } catch (e) { no(e); return; } var tm = setTimeout(function () { no(new Error('slow')); }, 8000);
      r.onupgradeneeded = function () { ['boards', 'files', 'tpl'].forEach(function (n) { r.result.createObjectStore(n, { keyPath: 'id' }); }); r.result.createObjectStore('old', { keyPath: 'k' }); };
      r.onsuccess = function () { clearTimeout(tm); DB = r.result; DB.onversionchange = DB.onclose = function () { try { DB.close(); } catch (e) { } DB = null; OPEN = null; }; ok(DB); }; r.onerror = r.onblocked = function () { clearTimeout(tm); OPEN = null; no(r.error || new Error('blocked')); };
    }); OPEN.catch(function () { OPEN = null; }); return OPEN;
  }
  function tx(name, mode, f) { return db().then(function (D) { return new Promise(function (ok, no) { var t = D.transaction(name, mode), r = f(t.objectStore(name)); t.oncomplete = function () { ok(r && 'result' in r ? r.result : undefined); }; t.onerror = t.onabort = function () { no(t.error || new Error('stopped')); }; }); }); }
  S.ok = function () { return db().then(function () { return true; }, function () { return false; }); };
  S.get = function (id) { return tx('boards', 'readonly', function (s) { return s.get(id); }).then(C.board); };
  S.all = function () { return tx('boards', 'readonly', function (s) { return s.getAll(); }).then(function (L) { return L.map(function (r) { return { id: r.id, name: r.name || '', c: r.c, u: r.u, th: r.th, n: r.n, del: r.del, k: (r.els || []).length, lu: r.lu }; }).filter(function (r) { return C.idOk(r.id); }).sort(function (a, b) { return b.u - a.u; }); }); };
  /* written only when nobody else (another tab) wrote it since `was`; answers 'ok' or 'newer' */
  S.put = function (b, was) { var a = 'ok'; return tx('boards', 'readwrite', function (s) { var g = s.get(b.id); g.onsuccess = function () { if (was != null && g.result && g.result.u > was) { a = 'newer'; return; } s.put(b); }; }).then(function () { return a; }); };
  S.patch = function (id, o) { return tx('boards', 'readwrite', function (s) { var g = s.get(id); g.onsuccess = function () { var r = g.result; if (!r) return; Object.keys(o).forEach(function (k) { if (o[k] === undefined) delete r[k]; else r[k] = o[k]; }); s.put(r); }; }); };
  S.trash = function (id) { return S.patch(id, { del: Date.now() }); }; S.back = function (id) { return S.patch(id, { del: undefined }); };
  S.del = function (id) { return tx('boards', 'readwrite', function (s) { s.delete(id); }).then(function () { return S.olds(id); }).then(function (L) { return tx('old', 'readwrite', function (s) { L.forEach(function (r) { s.delete(r.k); }); }); }).then(S.sweep); };
  /* earlier states of a board: one when it is opened, then one every quarter of an hour of work; the last ten stay */
  S.olds = function (id) { return tx('old', 'readonly', function (s) { return s.getAll(w.IDBKeyRange.bound(id + '|', id + '|\uffff')); }).then(function (L) { return (L || []).sort(function (a, b) { return b.at - a.at; }); }); };
  S.mark = function (b) { var at = Date.now(); if (!b.els.length) return Promise.resolve(); return S.olds(b.id).then(function (L) { if (L[0] && L[0].b.u === b.u) return; return tx('old', 'readwrite', function (s) { s.put({ k: b.id + '|' + at, at: at, b: { id: b.id, name: b.name, bg: b.bg, vs: b.vs, pat: b.pat, els: b.els, u: b.u, c: b.c, th: b.th } }); L.slice(KEEP - 1).forEach(function (r) { s.delete(r.k); }); }); }); };
  S.file = function (id) { return tx('files', 'readonly', function (s) { return s.get(id); }); };
  S.putFile = function (f) { return tx('files', 'readwrite', function (s) { s.put(f); }); };
  /* pictures no board, earlier state or template needs any more; boards a month in the bin */
  S.sweep = function () {
    return Promise.all([tx('boards', 'readonly', function (s) { return s.getAll(); }), tx('old', 'readonly', function (s) { return s.getAll(); }), tx('tpl', 'readonly', function (s) { return s.getAll(); }), tx('files', 'readonly', function (s) { return s.getAll(); })]).then(function (R) {
      var m = {}, month = Date.now() - 30 * 864e5, gone = R[0].filter(function (b) { return b.del && b.del < month; }).map(function (b) { return b.id; }); function use(L) { C.files(L || []).forEach(function (i) { m['$' + i] = 1; }); } R[0].forEach(function (b) { if (gone.indexOf(b.id) < 0) use(b.els); }); R[1].forEach(function (r) { use(r.b.els); }); R[2].forEach(function (r) { use(r.els); });
      var day = Date.now() - 864e5, F = R[3].filter(function (f) { return !m['$' + f.id] && !(f.at > day); }).map(function (f) { return f.id; });                       /* a picture of the last day may be on the undo list of an open board */
      return tx('files', 'readwrite', function (s) { F.forEach(function (i) { s.delete(i); }); }).then(function () { return tx('boards', 'readwrite', function (s) { gone.forEach(function (i) { s.delete(i); }); }); });
    });
  };
  S.tpls = function () { return tx('tpl', 'readonly', function (s) { return s.getAll(); }).then(function (L) { return L.map(function (r) { return { id: r.id, name: C.str(r.name, 80), els: C.els(r.els), th: r.th, at: r.at }; }).filter(function (r) { return r.els.length; }).sort(function (a, b) { return b.at - a.at; }); }); };
  S.putTpl = function (t) { return tx('tpl', 'readwrite', function (s) { s.put(t); }); }; S.delTpl = function (id) { return tx('tpl', 'readwrite', function (s) { s.delete(id); }); };
  /* ask the browser not to clear the boards when its disk runs low */
  S.hold = function () { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () { }); } catch (e) { } };

  /* ---- a file to carry: {kind, v, boards: [board], files: {id: data url}} */
  function b64(blob) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsDataURL(blob); }); }
  function unb64(u) { var m = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(u || ''); if (!m) return null; var s = atob(m[2]), a = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: m[1] }); }
  S.pack = function (B) { var F = {}, ids = {}; B.forEach(function (b) { C.files(b.els).forEach(function (i) { ids[i] = 1; }); }); return Object.keys(ids).reduce(function (p, i) { return p.then(function () { return S.file(i); }).then(function (f) { return f && f.blob ? b64(f.blob).then(function (u) { F[i] = { u: u, w: f.w, h: f.h }; }) : 0; }).catch(function () { }); }, Promise.resolve()).then(function () { return new Blob([JSON.stringify({ kind: 'entekhab-board', v: 1, by: 'entekhab.net', at: new Date().toISOString(), boards: B, files: F })], { type: 'application/json' }); }); };
  /* the boards of a file, as new boards (never over one that is here), with their pictures kept; null when it is not such a file */
  S.unpack = function (text) {
    var o = null; try { o = JSON.parse(text); } catch (e) { } if (!o || o.kind !== 'entekhab-board' || !Array.isArray(o.boards)) return Promise.resolve(null);
    var m = {}, F = o.files && typeof o.files === 'object' ? o.files : {}, B = o.boards.slice(0, 200).map(C.board).filter(Boolean); if (!B.length) return Promise.resolve(null);
    var need = {}; B.forEach(function (b) { C.files(b.els).forEach(function (i) { need[i] = 1; }); });
    return Object.keys(need).reduce(function (p, i) { return p.then(function () { var f = Object.prototype.hasOwnProperty.call(F, i) ? F[i] : null, x = f && unb64(f.u); m[i] = C.id(); return x ? S.putFile({ id: m[i], blob: x, w: +f.w || 0, h: +f.h || 0, at: Date.now() }) : 0; }); }, Promise.resolve()).then(function () {
      B.forEach(function (b) { b.id = 'b' + C.id(); delete b.n; delete b.lu; delete b.del; b.els = b.els.map(function (e) { return e.t === 'img' ? C.with(e, { i: m[e.i] }) : e; }); }); return B;
    });
  };
  w.EKBS = S;
})();
