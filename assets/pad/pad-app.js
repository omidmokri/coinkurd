/* Author: Omid Dabbaghchi Mokri. entekhab.net: the note pad (side panel, bottom sheet on phones) and the page /notes/.
   Fetched by assets/pad/pad.js on the first open. Two parts:
     EKPADC  the arithmetic and the store, no page needed (tests/test_pad.mjs)
     ekPadApp the panel and the library page
   Where things are kept (this browser only, and the visitor's own account when they signed in):
     ek_pad_0 … ek_pad_15  lists of records, each list under 45 KB, so two devices' lists joined still fit in one value
     ek_pad_h              {y: place of the handle, off: 1 hidden, old: 1 the old notebook was brought in}
   A note:  {id, k:'n', c made, u changed, x text, g [tags], p page, pt its title, y coin, yl its name, f timeframe, tr {i, y, s}, n 1 pinned, px price}
   A board: {id, k:'b', n: note id, c, u, s: [shapes]}   (shapes: see shape() below)
   Every record is read back field by field; every write reads the storage again first, so two open tabs do not undo each other. */
(function (root) {
  'use strict';
  var CH = 16, CAP = 45000, REC = 40000, BMAX = 28000, TXT = 18000, PER = 4, BOARDS = 24, DAY = 864e5;

  /* ================================================================ reading back, field by field */
  function str(v, n) {
    if (typeof v !== 'string') return '';
    v = v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, '');
    if (v.length > n) { v = v.slice(0, n); if (/[\ud800-\udbff]$/.test(v)) v = v.slice(0, -1); }
    return v;
  }
  function idOk(v) { return typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v); }
  function ts(v) { v = +v; if (!isFinite(v) || v <= 0) return 0; return Math.min(Math.round(v), Date.now()); }
  function tag(v) { v = str(typeof v === 'number' ? String(v) : v, 60).replace(/^#+/, '').replace(/[\s#,،;؛.:!?؟()\[\]{}<>"'«»\/\\|`]+/g, ' ').trim().split(' ')[0] || ''; v = v.slice(0, 30).toLowerCase(); return /^\d*$/.test(v) ? '' : v; }
  function uniq(a) { var o = {}, r = []; a.forEach(function (x) { if (x && !o['$' + x]) { o['$' + x] = 1; r.push(x); } }); return r; }
  function tagsIn(text) { var r = [], re = /(^|[\s(])#([^\s#,،;؛.:!?؟()\[\]{}<>"'«»\/\\|`]{1,30})/g, m; while ((m = re.exec(text))) { r.push(tag(m[2])); } return uniq(r).slice(0, 12); }
  function tagsOf(n) { return uniq((n.g || []).concat(tagsIn(n.x || ''))); }
  function path(v) { return typeof v === 'string' && /^\/(?!\/)[^\s<>"'\\`]{0,200}$/.test(v) ? v : ''; }
  function mark(v) { return typeof v === 'string' && /^[A-Z0-9][A-Z0-9_.\-]{0,23}$/.test(v) ? v : ''; }
  function note(r) {
    if (!r || typeof r !== 'object' || !idOk(r.id)) return null;
    var n = { id: r.id, k: 'n', c: ts(r.c) || ts(r.u) || Date.now(), u: ts(r.u) || ts(r.c) || Date.now(), x: str(r.x, TXT), g: uniq((Array.isArray(r.g) ? r.g : []).slice(0, 20).map(tag)).slice(0, 12) }, v;
    if ((v = path(r.p))) n.p = v; if ((v = str(r.pt, 120).replace(/\s+/g, ' ').trim())) n.pt = v;
    if ((v = mark(r.y))) { n.y = v; v = str(r.yl, 40).trim(); if (v && v !== n.y) n.yl = v; }
    if (/^\d{1,3}[mhdwM]$/.test(r.f)) n.f = r.f;
    if (r.tr && typeof r.tr === 'object' && idOk(r.tr.i)) n.tr = { i: r.tr.i, y: str(r.tr.y, 24), s: r.tr.s === -1 ? -1 : 1 };
    if (r.n === 1) n.n = 1; v = +r.px; if (isFinite(v) && v > 0 && v < 1e15) n.px = v;
    return n;
  }
  /* shapes: p pen {d: [x, y, dx, dy …] in half points} · l line, a arrow, z zone {a: [x1, y1, x2, y2]} · h level {y, t} · t text {x, y, t}; c colour 0-5, w 1-3 */
  function shape(s) {
    if (!s || typeof s !== 'object') return null; var c = s.c >= 0 && s.c <= 5 && s.c % 1 === 0 ? s.c : 0, w = s.w === 2 || s.w === 3 ? s.w : 1, o = { k: s.k, c: c, w: w }, x, y, i;
    function num(v) { return typeof v === 'number' && isFinite(v) && Math.abs(v) <= 2e6 ? Math.round(v) : null; }
    if (s.k === 'p') {
      if (!Array.isArray(s.d) || s.d.length < 2 || s.d.length > 8000 || s.d.length % 2) return null; x = y = 0;
      for (i = 0; i < s.d.length; i++) { var q = num(s.d[i]); if (q == null) return null; if (i % 2) y += q; else x += q; if (Math.abs(x) > 2e6 || Math.abs(y) > 2e6) return null; }
      o.d = s.d.map(Math.round); return o;
    }
    if (s.k === 'l' || s.k === 'a' || s.k === 'z') { if (!Array.isArray(s.a) || s.a.length !== 4) return null; o.a = s.a.map(num); if (o.a.indexOf(null) >= 0) return null; if (s.k === 'z' && s.t) o.t = str(s.t, 120); return o; }
    if (s.k === 'h') { if ((o.y = num(s.y)) == null) return null; o.t = str(s.t, 40); return o; }
    if (s.k === 't') { o.x = num(s.x); o.y = num(s.y); o.t = str(s.t, 120); return o.x == null || o.y == null || !o.t.trim() ? null : o; }
    return null;
  }
  function board(r) {
    if (!r || typeof r !== 'object' || !idOk(r.id) || !idOk(r.n) || !Array.isArray(r.s)) return null;
    var s = r.s.slice(0, 2000).map(shape).filter(Boolean), b = { id: r.id, k: 'b', n: r.n, c: ts(r.c) || Date.now(), u: ts(r.u) || Date.now(), s: s };
    return s.length && JSON.stringify(b).length <= REC ? b : null;
  }
  function rec(r) { return r && r.k === 'b' ? board(r) : note(r); }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ================================================================ the store */
  function hash(s) { var h = 7, i; for (i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % CH; }
  function Store(ls) {
    function get(k) { try { return ls.getItem(k); } catch (e) { return null; } }
    function set(k, v) { try { if (v == null) ls.removeItem(k); else ls.setItem(k, v); return true; } catch (e) { return false; } }
    var works = true; try { ls.getItem('ek_pad_h'); } catch (e) { works = false; }
    /* each list as {raw, bad, it: [{r, j}]}; a list that is not ours to read is left alone and never written over */
    function read() {
      var out = [], i; for (i = 0; i < CH; i++) {
        var raw = get('ek_pad_' + i), c = { raw: raw, bad: false, it: [] }, a = null;
        if (raw) { try { a = JSON.parse(raw); } catch (e) { } if (!Array.isArray(a)) c.bad = true; else a.forEach(function (x) { var r = rec(x); if (r) c.it.push({ r: r, j: JSON.stringify(r) }); }); }
        out.push(c);
      } return out;
    }
    function len(c) { var n = 2; c.it.forEach(function (x) { n += x.j.length + 1; }); return n; }
    function text(c) { return c.it.length ? '[' + c.it.map(function (x) { return x.j; }).join(',') + ']' : null; }
    /* put one record into its list; the lists that changed, the one that receives it first */
    function place(L, r) {
      var j = JSON.stringify(r), was = [], i, k, to = -1; if (j.length > REC) return 'big';
      for (i = 0; i < CH; i++) if (!L[i].bad && L[i].it.some(function (x) { return x.r.id === r.id; })) was.push(i);
      function rest(i) { return { it: L[i].it.filter(function (x) { return x.r.id !== r.id; }) }; }
      was.forEach(function (i) { if (to < 0 && len(rest(i)) + j.length + 1 <= CAP) to = i; });
      for (k = 0; k < CH && to < 0; k++) { i = (hash(r.id) + k) % CH; if (!L[i].bad && len(L[i]) + j.length + 1 <= CAP) to = i; }
      if (to < 0) return 'full';
      was.forEach(function (i) { if (i !== to) L[i].it = rest(i).it; });
      var spot = -1; L[to].it.forEach(function (x, q) { if (x.r.id === r.id) spot = q; }); if (spot < 0) L[to].it.push({ r: r, j: j }); else L[to].it[spot] = { r: r, j: j };
      return [to].concat(was.filter(function (i) { return i !== to; }));
    }
    function put(r) {
      r = rec(r); if (!r) return 'bad'; if (!works) return 'off'; var L = read(), ch = place(L, r), i; if (typeof ch === 'string') return ch;
      for (i = 0; i < ch.length; i++) if (!set('ek_pad_' + ch[i], text(L[ch[i]]))) return i ? 'ok' : 'full';
      return 'ok';
    }
    /* many at once (a file brought in): in one go, or one by one when the browser runs out of room on the way */
    function putAll(R) {
      if (!works) return R.length; var L = read(), dirty = {}, left = 0, done = [], i, ok = true;
      R.forEach(function (r) { r = rec(r); var ch = r ? place(L, r) : 'bad'; if (typeof ch === 'string') left++; else { done.push(r); ch.forEach(function (i) { dirty[i] = 1; }); } });
      var keys = Object.keys(dirty); for (i = 0; i < keys.length && ok; i++) ok = set('ek_pad_' + keys[i], text(L[keys[i]]));
      if (ok) return left;
      keys.forEach(function (i) { set('ek_pad_' + i, null); }); keys.forEach(function (i) { if (L[i].raw != null) set('ek_pad_' + i, L[i].raw); });
      done.forEach(function (r) { if (put(r) !== 'ok') left++; }); return left;
    }
    function all() { var m = {}, o = []; read().forEach(function (c) { c.it.forEach(function (x) { var q = m[x.r.id]; if (!q || x.r.u > q.u) m[x.r.id] = x.r; }); }); Object.keys(m).forEach(function (k) { o.push(m[k]); }); return o; }
    function del(ids) { var L = read(), ok = true; L.forEach(function (c, i) { if (c.bad) return; var n = c.it.length; c.it = c.it.filter(function (x) { return ids.indexOf(x.r.id) < 0; }); if (c.it.length !== n) ok = set('ek_pad_' + i, text(c)) && ok; }); return ok; }
    function head() { var h = null; try { h = JSON.parse(get('ek_pad_h')); } catch (e) { } h = h && typeof h === 'object' ? h : {}; return { y: h.y === 't' || h.y === 'b' ? h.y : 'm', off: h.off === 1 ? 1 : 0, old: h.old === 1 ? 1 : 0 }; }
    function setHead(o) { var h = head(); Object.keys(o).forEach(function (k) { h[k] = o[k]; }); return set('ek_pad_h', JSON.stringify(h)); }
    /* the notebook «My space» used to have (ek_notes): its notes come in once, and stay where they were */
    function old() {
      if (!works || head().old) return 0; var a = null, R; try { a = JSON.parse(get('ek_notes')); } catch (e) { }
      R = Array.isArray(a) ? a.slice(0, 500).map(oldNote).filter(Boolean) : [];
      if (R.length && putAll(R)) return 0; setHead({ old: 1 }); return R.length;
    }
    return {
      works: works, put: put, putAll: putAll, del: del, all: all, head: head, setHead: setHead, old: old,
      notes: function () { return sort(all().filter(function (r) { return r.k === 'n'; })); },
      boards: function () { return all().filter(function (r) { return r.k === 'b'; }).sort(function (a, b) { return a.c - b.c; }); },
      size: function () { var n = 0, i; for (i = 0; i < CH; i++) n += (get('ek_pad_' + i) || '').length; return { n: n, max: CH * CAP, part: n / (CH * CAP) }; }
    };
  }
  function oldNote(n) {
    if (!n || typeof n !== 'object') return null; var t = str(n.title, 200).trim(), b = str(n.body, TXT), x = b.indexOf(t) === 0 ? b : t + (b ? '\n' + b : ''), at = ts(n.t) || ts(n.at) || Date.now();
    if (!x.trim()) return null; return note({ id: 'o' + String(n.id == null ? at : n.id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 38), c: at, u: at, x: x, g: String(n.tags || '').split(/[\s,،#]+/), y: String(n.coin || '').toUpperCase(), px: n.px, p: '/me/' });
  }
  function sort(L) { return L.sort(function (a, b) { return (b.n || 0) - (a.n || 0) || b.u - a.u || (a.id < b.id ? 1 : -1); }); }
  /* notes that belong to what is on screen: the same trade first, then the same coin, then the same page (a note about
     another coin or trade on that page is not one of them) */
  function rank(n, C) {
    if (C.tr) { if (n.tr && n.tr.i === C.tr.i) return 3; if (n.tr) return 0; }
    if (C.y && n.y === C.y) return 2;
    if (C.p && n.p === C.p && !(C.y && n.y)) return 1; return 0;
  }
  function split(L, C) { var h = [], o = []; L.forEach(function (n) { (rank(n, C) ? h : o).push(n); }); h.sort(function (a, b) { return (b.n || 0) - (a.n || 0) || rank(b, C) - rank(a, C) || b.u - a.u; }); return { here: h, rest: o }; }

  /* ================================================================ search */
  function plain(s) { return String(s || '').toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u200d\u200e\u200f\u0640\u064b-\u0652]/g, '').replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }); }
  function find(L, o) {
    var W = plain(o.q).split(/\s+/).filter(Boolean);
    return L.filter(function (n) {
      if (o.tag && tagsOf(n).indexOf(o.tag) < 0) return false; if (o.coin && n.y !== o.coin) return false; if (o.page && n.p !== o.page) return false;
      if (!W.length) return true; var s = plain([n.x, n.pt, n.p, n.y, n.yl, tagsOf(n).map(function (t) { return '#' + t; }).join(' ')].join(' ')); return W.every(function (w) { return s.indexOf(w) >= 0; });
    });
  }
  function count(L, f) { var m = {}; L.forEach(function (n) { f(n).forEach(function (k) { if (k) m['$' + k] = (m['$' + k] || 0) + 1; }); }); return Object.keys(m).map(function (k) { return [k.slice(1), m[k]]; }).sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); }); }

  /* ================================================================ files */
  function iso(ms) { return new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'; }
  function toJSON(N, B) { return JSON.stringify({ kind: 'entekhab-notes', v: 1, at: new Date().toISOString(), notes: N, boards: B }, null, 1); }
  /* Markdown for reading elsewhere; one hidden line a note carries its stamps, so the same file can come back */
  function toMD(N, B) {
    return '# entekhab.net\n' + N.map(function (n) {
      var m = {}, bits = [iso(n.c), n.yl || n.y || '', n.f || '', n.p ? 'https://entekhab.net' + n.p : '', tagsOf(n).map(function (t) { return '#' + t; }).join(' '), B.some(function (b) { return b.n === n.id; }) ? '[whiteboard: in the JSON file]' : ''].filter(Boolean).join(' · ');
      Object.keys(n).forEach(function (k) { if (k !== 'x' && k !== 'k') m[k] = n[k]; });
      return '\n<!-- note ' + JSON.stringify(m).replace(/--/g, '\\u002d\\u002d').replace(/>/g, '\\u003e') + ' -->\n> ' + bits + '\n\n' + n.x.replace(/^(\\*)<!-- note /gm, '\\$1<!-- note ') + '\n';
    }).join('');
  }
  function parts(t) { var r = []; while (t.trim()) { var c = t.length <= TXT ? t.length : Math.max(t.lastIndexOf('\n', TXT), t.lastIndexOf(' ', TXT)); if (c < TXT / 2) c = Math.min(TXT, t.length); r.push(t.slice(0, c).trim()); t = t.slice(c); } return r; }
  function fromMD(t) {
    var R = { notes: [], boards: [], bad: 0 }, re = /^<!-- note (\{.*\}) -->[ \t]*$/gm, m, at = []; while ((m = re.exec(t))) at.push([m.index, re.lastIndex, m[1]]);
    if (!at.length) { var now = Date.now(); parts(t).forEach(function (x, i) { R.notes.push(note({ id: uid('n') + i, c: now, u: now - i, x: x })); }); return R; }
    at.forEach(function (a, i) {
      var x = t.slice(a[1], i + 1 < at.length ? at[i + 1][0] : t.length).replace(/^\n/, '').replace(/^> .*\n?/, '').replace(/^\n/, '').replace(/\n{1,2}$/, '').replace(/^\\(\\*<!-- note )/gm, '$1'), o = null;
      try { o = JSON.parse(a[2]); } catch (e) { } if (o) o.x = x; o = note(o); if (!o && x.trim()) o = note({ id: uid('n') + i, x: x }); if (o) R.notes.push(o); else R.bad++;
    }); return R;
  }
  /* {notes, boards, bad} or null when the file is damaged or not a notes file: then nothing here changes */
  function fromFile(t, name) {
    t = String(t == null ? '' : t).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'); if (!t.trim() || /\u0000/.test(t)) return null;
    var js = /\.json$/i.test(name || '') || /^\s*\{/.test(t), o = null; try { o = JSON.parse(t); } catch (e) { if (js) return null; } if (!js && !(o && typeof o === 'object')) return fromMD(t);
    var L = Array.isArray(o) ? o : o && Array.isArray(o.notes) ? o.notes : null, R = { notes: [], boards: [], bad: 0 }, ids = {}; if (!L) return null;
    L.forEach(function (x) { var n = x && typeof x === 'object' ? ('x' in x ? note(x) : 'title' in x || 'body' in x ? oldNote(x) : null) : null; if (n) { R.notes.push(n); ids[n.id] = 1; } else R.bad++; });
    (o && Array.isArray(o.boards) ? o.boards : []).forEach(function (x) { var b = board(x); if (b && ids[b.n]) R.boards.push(b); else R.bad++; });
    return R.notes.length ? R : null;
  }
  /* what a file changes: a note already here is replaced only by a newer version of itself */
  function mergeIn(S, R) {
    var m = {}, o = { add: 0, upd: 0, same: 0, left: 0, bad: R.bad }, put = [], nb = 0; S.all().forEach(function (r) { m[r.id] = r; if (r.k === 'b') nb++; });
    R.notes.concat(R.boards).forEach(function (r) {
      var q = m[r.id], b = r.k === 'b'; if (q && (q.k !== r.k || q.u >= r.u)) { if (!b) o.same++; return; }
      if (b && !q && ++nb > BOARDS) { o.left++; return; } m[r.id] = r; put.push(r); if (!b) o[q ? 'upd' : 'add']++;
    });
    var left = put.length ? S.putAll(put) : 0; if (left) { o.left += left; var now = {}; S.notes().forEach(function (n) { now[n.id] = n.u; }); o.add = o.upd = 0; put.forEach(function (r) { if (r.k === 'n' && now[r.id] === r.u) o.add++; }); }
    return o;
  }

  var C = { Store: Store, note: note, board: board, shape: shape, tag: tag, tagsIn: tagsIn, tagsOf: tagsOf, split: split, rank: rank, find: find, count: count, plain: plain, toJSON: toJSON, toMD: toMD, fromFile: fromFile, mergeIn: mergeIn, uid: uid, sort: sort,
    CH: CH, CAP: CAP, REC: REC, BMAX: BMAX, TXT: TXT, PER: PER, BOARDS: BOARDS };
  if (typeof module === 'object' && module.exports) { module.exports = C; return; }
  root.EKPADC = C;
  if (root.ekPadApp || !root.ekPad) return;

  /* ================================================================ the panel */
  var w = root, d = document, de = d.documentElement, PAD = w.ekPad, LS = null; try { LS = w.localStorage; } catch (e) { }
  var S = Store(LS || { getItem: function () { throw 0; } });
  var W = {
    pad: ['دفترچه', 'دەفتەر', 'Notes'], close: ['بستن', 'داخستن', 'Close'], lib: ['همهٔ یادداشت‌ها', 'هەموو تێبینییەکان', 'All notes'], set: ['جای زبانه', 'شوێنی زمانە', 'Handle place'],
    ph: ['بنویس… خودش ذخیره می‌شود.', 'بنووسە… خۆی پاشەکەوت دەبێت.', 'Write here. It saves itself.'], tags: ['برچسب‌ها', 'تاگەکان', 'Tags'], tph: ['برچسب، با فاصله جدا کن', 'تاگ، بە بۆشایی جیایان بکەوە', 'Tags, separated by a space'],
    fresh: ['یادداشت تازه', 'تێبینیی نوێ', 'New note'], bd: ['تختهٔ طراحی', 'تەختەی وێنەکێشان', 'Whiteboard'], bdo: ['باز کردن تخته', 'کردنەوەی تەختە', 'Open the whiteboard'], bdx: ['حذف این تخته', 'سڕینەوەی ئەم تەختەیە', 'Delete this whiteboard'],
    pin: ['سنجاق کردن', 'هەڵواسین', 'Pin'], unpin: ['برداشتن سنجاق', 'لابردنی هەڵواسین', 'Unpin'], copy: ['کپی متن', 'کۆپیی دەق', 'Copy text'], del: ['حذف', 'سڕینەوە', 'Delete'], undo: ['برگردان', 'بیگەڕێنەوە', 'Undo'],
    gone: ['یادداشت حذف شد', 'تێبینییەکە سڕایەوە', 'Note deleted'], bgone: ['تخته حذف شد', 'تەختەکە سڕایەوە', 'Whiteboard deleted'], copied: ['کپی شد', 'کۆپی کرا', 'Copied'], nocopy: ['مرورگر اجازهٔ کپی نداد', 'وێبگەڕەکە ڕێگەی کۆپیی نەدا', 'The browser did not allow copying'],
    saved: ['ذخیره شد', 'پاشەکەوت کرا', 'Saved'], saving: ['در حال ذخیره…', 'پاشەکەوت دەکرێت…', 'Saving…'], here: ['قبلاً همین‌جا نوشته‌ای', 'پێشتر لێرە نووسیوتە', 'Your earlier notes here'], rest: ['آخرین یادداشت‌ها', 'دوایین تێبینییەکان', 'Latest notes'],
    none: ['هنوز یادداشتی نداری. همین بالا بنویس.', 'هێشتا هیچ تێبینییەکت نییە. لە سەرەوە بنووسە.', 'No notes yet. Start writing above.'], stamp: ['یادداشت به این‌ها وصل می‌شود. برای جدا کردن، رویش بزن.', 'تێبینییەکە بەمانەوە دەبەسترێت. بۆ لابردن لێی بدە.', 'The note is tied to these. Press one to remove it.'],
    page: ['صفحه', 'پەڕە', 'Page'], coin: ['ارز', 'دراو', 'Coin'], trade: ['معامله', 'مامەڵە', 'Trade'], long: ['لانگ', 'لۆنگ', 'long'], short: ['شورت', 'شۆرت', 'short'], when: ['قیمت آن لحظه', 'نرخی ئەو کاتە', 'Price then'],
    full: ['جا تمام شد و آخرین تغییر ذخیره نشد. متن هنوز اینجاست: کپی‌اش کن، خروجی بگیر، یا یادداشت کهنه‌ای را حذف کن.', 'شوێن نەما و دوایین گۆڕانکاری پاشەکەوت نەکرا. دەقەکە هێشتا لێرەیە: کۆپیی بکە، هەناردەی بکە، یان تێبینییەکی کۆن بسڕەوە.', 'There is no room left and the last change was not saved. Your text is still here: copy it, export your notes, or delete an old one.'],
    big: ['این یادداشت به سقف اندازه‌اش رسید. ادامه را در یادداشت تازه بنویس.', 'ئەم تێبینییە گەیشتە سنووری قەبارەی. درێژەکەی لە تێبینییەکی نوێدا بنووسە.', 'This note has reached its size limit. Continue in a new note.'],
    off: ['این مرورگر اجازهٔ ذخیره نمی‌دهد. با بستن صفحه، نوشته از دست می‌رود؛ پیش از آن کپی‌اش کن.', 'ئەم وێبگەڕە ڕێگەی پاشەکەوتکردن نادات. بە داخستنی پەڕەکە نووسینەکە دەفەوتێت؛ پێش ئەوە کۆپیی بکە.', 'This browser does not allow saving. Your text is lost when the page closes, so copy it first.'],
    near: ['جا رو به پایان است. از یادداشت‌ها خروجی بگیر و کهنه‌ها را حذف کن. قدیمی‌ترین‌های سنجاق‌نشده:', 'شوێن خەریکە تەواو دەبێت. تێبینییەکان هەناردە بکە و کۆنەکان بسڕەوە. کۆنترینە هەڵنەواسراوەکان:', 'Room is running out. Export your notes and delete old ones. The oldest that are not pinned:'],
    bmax: ['جا برای تختهٔ دیگری نیست. یکی از تخته‌های قبلی را حذف کن.', 'شوێن بۆ تەختەیەکی تر نییە. یەکێک لە تەختە کۆنەکان بسڕەوە.', 'There is no room for another whiteboard. Delete an earlier one first.'], bper: ['هر یادداشت تا ۴ تخته می‌گیرد.', 'هەر تێبینییەک تا ٤ تەختە دەگرێت.', 'A note holds up to 4 whiteboards.'],
    bdown: ['تخته باز نشد. اینترنت را ببین و دوباره بزن.', 'تەختەکە نەکرایەوە. ئینتەرنێت ببینە و دووبارە لێی بدە.', 'The whiteboard did not open. Check your connection and try again.'],
    ht: ['بالا', 'سەرەوە', 'Top'], hm: ['وسط', 'ناوەڕاست', 'Middle'], hb: ['پایین', 'خوارەوە', 'Bottom'], ho: ['پنهان', 'شاراوە', 'Hidden'], hk: ['کلید N در همهٔ صفحه‌ها و Alt+N در بازار زنده دفترچه را باز می‌کند.', 'کلیلی N لە هەموو پەڕەکان و Alt+N لە بازاڕی زیندوو دەفتەرەکە دەکاتەوە.', 'The key N on every page, and Alt+N on the live market, opens the pad.'],
    empty: ['بی‌متن', 'بێ دەق', 'No text'],
    q: ['جستجو در همهٔ یادداشت‌ها', 'گەڕان لە هەموو تێبینییەکان', 'Search all notes'], at: ['همهٔ برچسب‌ها', 'هەموو تاگەکان', 'All tags'], ac: ['همهٔ ارزها', 'هەموو دراوەکان', 'All coins'], ap: ['همهٔ صفحه‌ها', 'هەموو پەڕەکان', 'All pages'],
    ej: ['خروجی JSON', 'هەناردەی JSON', 'Export JSON'], em: ['خروجی Markdown', 'هەناردەی Markdown', 'Export Markdown'], im: ['آوردن فایل', 'هێنانی فایل', 'Import a file'],
    first: ['هنوز یادداشتی نداری. در هر صفحهٔ سایت کلید N یا زبانهٔ کنار صفحه را بزن و بنویس؛ همه اینجا جمع می‌شوند.', 'هێشتا هیچ تێبینییەکت نییە. لە هەر پەڕەیەکی ماڵپەڕ کلیلی N یان زمانەی لای پەڕەکە لێبدە و بنووسە؛ هەموویان لێرە کۆ دەبنەوە.', 'No notes yet. On any page of the site press N or the handle at the edge and write; everything gathers here.'],
    nohit: ['با این جستجو چیزی پیدا نشد.', 'بەم گەڕانە هیچ نەدۆزرایەوە.', 'Nothing matches this search.'], clear: ['پاک کردن جستجو', 'سڕینەوەی گەڕان', 'Clear the search'], n: ['یادداشت', 'تێبینی', 'notes'], use: ['جای مصرف‌شده', 'شوێنی بەکارهاتوو', 'Room used'], more: ['بیشتر', 'زیاتر', 'Show more'], open: ['باز کردن', 'کردنەوە', 'Open'],
    dam: ['این فایل خراب است یا فایل یادداشت نیست. چیزی تغییر نکرد.', 'ئەم فایلە تێکچووە یان فایلی تێبینی نییە. هیچ نەگۆڕا.', 'This file is damaged or is not a notes file. Nothing was changed.'], huge: ['این فایل خیلی بزرگ است.', 'ئەم فایلە زۆر گەورەیە.', 'This file is too large.'],
    r_add: ['تازه', 'نوێ', 'added'], r_upd: ['به‌روز شد', 'نوێ کرایەوە', 'updated'], r_same: ['از قبل بود', 'پێشتر هەبوو', 'already here'], r_left: ['جا نشد', 'جێگەی نەبووەوە', 'did not fit'], r_bad: ['خراب بود و کنار گذاشته شد', 'تێکچوو بوو و لادرا', 'damaged, left out']
  };
  function L() { return PAD.lang(); }
  function t(k) { return W[k][{ fa: 0, ckb: 1, en: 2 }[L()]]; }
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function dg(s) { var l = L(); s = String(s); return l === 'en' ? s : s.replace(/\d/g, function (c) { return String.fromCharCode((l === 'fa' ? 1776 : 1632) + +c); }); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function when(ms) {
    var D = new Date(ms), h = p2(D.getHours()) + ':' + p2(D.getMinutes()), s = D.getFullYear() + '-' + p2(D.getMonth() + 1) + '-' + p2(D.getDate());
    if (L() === 'fa') try { var P = {}; new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(D).forEach(function (x) { P[x.type] = x.value; }); var y = P.year || P.relatedYear; if (y > 1300 && y < 1500) s = y + '/' + p2(+P.month) + '/' + p2(+P.day); } catch (x) { }
    return '<bdi dir="ltr">' + dg(s + ' ' + h) + '</bdi>';
  }
  var IC = { x: 'M6 6l12 12M18 6 6 18', lib: 'M4 5h16M4 12h16M4 19h10', set: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', plus: 'M12 5v14M5 12h14', bd: 'M4 5h16v11H4zM8 20l2-4M16 20l-2-4M7.500 12.500l3-3.500 2.500 2 3.500-3.500', pin: 'M9 4h6l-1 6 3.500 3.500h-11L10 10zM12 13.500V20', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', del: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5' };
  function ic(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + IC[k] + '"/></svg>'; }
  function ib(a, k, l, x) { return '<button type="button" class="ib" data-a="' + a + '" aria-label="' + e(l) + '" title="' + e(l) + '"' + (x || '') + '>' + ic(k) + '</button>'; }
  function tb(a, l, k, x) { return '<button type="button" class="tb" data-a="' + a + '"' + (x || '') + '>' + (k ? ic(k) : '') + '<span>' + e(l) + '</span></button>'; }
  function say(m, act, fn) {
    var o = d.querySelector('.ekpn-t'); if (o) o.remove(); var b = d.createElement('div'); b.className = 'ekpn-t'; b.setAttribute('role', 'status'); b.dir = PAD.rtl() ? 'rtl' : 'ltr'; b.innerHTML = '<span>' + e(m) + '</span>' + (act ? '<button type="button">' + e(act) + '</button>' : '');
    host().appendChild(b); if (act) b.querySelector('button').onclick = function () { b.remove(); fn(); }; setTimeout(function () { b.remove(); }, act ? 9000 : 3500);
  }
  function host() { var f = d.fullscreenElement; return f && !/^(CANVAS|VIDEO|IMG|IFRAME)$/.test(f.tagName) ? f : d.body; }

  /* ---- what is on screen now: the page always, the coin, timeframe and trade when the page tells */
  function ctx() {
    var o = { p: path(PAD.path) || '/', pt: str(d.title, 200).replace(/\s*\|\s*entekhab\.net\s*$/i, '').slice(0, 120) }, m, X, c;
    try {
      if (typeof w.ekPadPage === 'function') { X = w.ekPadPage() || {}; o.y = mark(X.y); o.f = X.f; o.tr = X.tr; }        /* any page may say more about itself */
      else if (PAD.market && w.PRO && w.PRO.app) {
        c = w.PRO.app.active(); if (c && !c.blind && c.cfg) {                                                               /* a blind test never gives its coin away */
          var y = String(c.cfg.sym || ''), I = w.PRO.inst ? w.PRO.inst(y) : null; o.y = mark(I && I.kind === 'usdt' && I.coin ? I.coin : y); o.f = c.cfg.tf; if (o.y) o.yl = str(w.PRO.pair ? w.PRO.pair(y) : '', 40);
        }
      } else if ((m = /^\/(?:coins|dna)\/([a-z0-9]{1,12})\//i.exec(o.p))) o.y = m[1].toUpperCase();
      else if ((m = /[?&#](?:c|coin|sym|symbol)=([A-Z0-9]{2,12})(?:&|$)/.exec(location.search + location.hash))) o.y = m[1];
      if ((X = w.JXA) && !X.demo && (c = d.querySelector('.jx-m #jx-tf [data-a="del1"]')) && X.find) { m = X.find(c.getAttribute('data-v'), c.getAttribute('data-j')); if (m) { o.tr = { i: String(m.id), y: String(m.yr || m.y || ''), s: m.s }; o.y = mark(String(m.y || '').toUpperCase()); } }
    } catch (x) { }
    var n = note({ id: 'x', p: o.p, pt: o.pt, y: o.y, yl: o.yl, f: o.f, tr: o.tr }) || {}; return { p: n.p, pt: n.pt, y: n.y, yl: n.yl, f: n.f, tr: n.tr };
  }

  /* ---- panel */
  var B = null, back = null, ED = null, CX = {}, timer = 0, err = '', setOpen = 0, ROOM = '';
  function blank() { CX = ctx(); ED = { id: null, st: Object.assign({}, CX), x: '', g: '', n: 0 }; err = S.works ? '' : 'off'; }
  function chips(n, act) {
    var o = [], a = act ? ' <u aria-hidden="true">×</u>' : '';
    function one(k, l, v, ltr) { var s = '<small>' + e(l) + '</small><b translate="no"' + (ltr ? ' dir="ltr"' : ' dir="auto"') + '>' + e(v) + '</b>'; o.push(act ? '<button type="button" class="ch" data-a="cut" data-v="' + k + '">' + s + a + '</button>' : k === 'p' ? '<a class="ch" href="' + e(n.p) + '">' + s + '</a>' : '<span class="ch">' + s + '</span>'); }
    if (n.tr) one('tr', t('trade'), (n.tr.y ? n.tr.y + ' · ' : '') + t(n.tr.s < 0 ? 'short' : 'long')); if (n.y) one('y', t('coin'), (n.yl || n.y) + (n.f ? ' · ' + n.f : ''), !n.yl || !/[\u0600-\u06ff]/.test(n.yl)); if (n.p) one('p', t('page'), n.pt || n.p); if (n.px && !act) one('px', t('when'), String(n.px), 1);
    return o.join('');
  }
  function title(n) { var l = n.x.split('\n').filter(function (s) { return s.trim(); }), h = (l[0] || '').trim(); return { h: h.slice(0, 140), b: (h.length > 140 ? h.slice(140) + ' ' : '') + l.slice(1).join('\n') }; }
  function thumbs(BD, id) { return BD.filter(function (b) { return b.n === id; }).map(function (b) { return '<canvas width="192" height="120" data-t="' + e(b.id) + '"></canvas>'; }).join(''); }
  function item(n, BD) {
    var h = title(n), g = tagsOf(n), v = ' data-v="' + e(n.id) + '"';
    return '<li' + (n.n ? ' class="pin"' : '') + '><button type="button" class="in" data-a="edit"' + v + '><b dir="auto" translate="no">' + (h.h ? e(h.h) : '<i>' + e(t('empty')) + '</i>') + '</b>' + (h.b ? '<span dir="auto" translate="no">' + e(h.b.slice(0, 260)) + '</span>' : '') + '<span class="ths">' + thumbs(BD, n.id) + '</span>' +
      '<small>' + when(n.u) + (g.length ? ' <em translate="no">' + g.map(function (x) { return '#' + e(x); }).join(' ') + '</em>' : '') + '</small></button><div class="chs">' + chips(n) + '</div><div class="ac">' + ib('pin', 'pin', t(n.n ? 'unpin' : 'pin'), v + ' aria-pressed="' + !!n.n + '"') + ib('copy', 'copy', t('copy'), v) + ib('del', 'del', t('del'), v) + '</div></li>';
  }
  function near() {
    var z = S.size(); if (z.part < 0.75 && err !== 'full') return ''; var o = S.notes().filter(function (n) { return !n.n && (!ED || n.id !== ED.id); }).sort(function (a, b) { return a.u - b.u; }).slice(0, 3); if (!o.length) return '';
    return '<div class="wn" role="note"><p>' + e(t('near')) + '</p>' + o.map(function (n) { return '<div><span dir="auto" translate="no">' + e(title(n).h || '#') + '</span>' + ib('del', 'del', t('del'), ' data-v="' + e(n.id) + '"') + '</div>'; }).join('') + '<div class="rw">' + tb('ej', t('ej')) + '</div></div>';
  }
  function paintList() {
    if (!B) return; var A = S.notes(), BD = S.boards(), P = split(A.filter(function (n) { return n.id !== ED.id; }), CX), lib = !!d.getElementById('pn'), h = near();
    if (P.here.length) h += '<h3>' + e(t('here')) + '</h3><ul>' + P.here.slice(0, 30).map(function (n) { return item(n, BD); }).join('') + '</ul>';
    if (P.rest.length && !lib) h += '<h3>' + e(t('rest')) + '</h3><ul>' + P.rest.slice(0, 6).map(function (n) { return item(n, BD); }).join('') + '</ul>';
    if (!A.length && !ED.id) h += '<p class="em">' + e(t('none')) + '</p>'; else if (!lib) h += '<div class="rw"><a class="tb" href="/notes/"><span>' + e(t('lib')) + '</span></a></div>';
    B.querySelector('.ls').innerHTML = h; paintThumbs(B);
  }
  function paintBoards() {
    if (!B) return; var L0 = ED.id ? S.boards().filter(function (b) { return b.n === ED.id; }) : [];
    B.querySelector('.bds').innerHTML = L0.map(function (b) { return '<span class="bw"><button type="button" class="bo" data-a="bopen" data-v="' + e(b.id) + '" aria-label="' + e(t('bdo')) + '"><canvas width="192" height="120" data-t="' + e(b.id) + '"></canvas></button><button type="button" class="bx" data-a="bdel" data-v="' + e(b.id) + '" aria-label="' + e(t('bdx')) + '">×</button></span>'; }).join(''); paintThumbs(B);
  }
  function paintStamp() { if (B) { var c = chips(ED.st, 1); B.querySelector('.st').innerHTML = c ? '<div class="chs" role="group" aria-label="' + e(t('stamp')) + '" title="' + e(t('stamp')) + '">' + c + '</div>' : ''; } }
  function state(k) { if (!B) return; var s = B.querySelector('.ok'), r = B.querySelector('.er'), m; m = err || (ED.x.length >= TXT ? 'big' : ''); s.textContent = k ? t(k) : ''; r.hidden = !m; r.textContent = m ? t(m) : ''; }
  function tools() { if (!B) return; var b = B.querySelector('[data-a="epin"]'), has = !!ED.id; b.setAttribute('aria-pressed', !!ED.n); b.setAttribute('aria-label', t(ED.n ? 'unpin' : 'pin')); b.title = t(ED.n ? 'unpin' : 'pin'); B.querySelector('[data-a="edel"]').disabled = !has; B.querySelector('[data-a="new"]').hidden = !has; }
  function paint() {
    if (!B) return; var r = PAD.rtl(), o = S.head(), keep = d.activeElement && B.contains(d.activeElement) && /^(TEXTAREA|INPUT)$/.test(d.activeElement.tagName) ? d.activeElement.className : '';
    B.className = 'ekpn ' + (r ? 'r' : 'l') + (d.querySelector('#pro.pm-fs') ? ' fs' : ''); B.dir = r ? 'rtl' : 'ltr'; B.lang = L(); B.setAttribute('aria-label', t('pad'));
    B.innerHTML = '<div class="hd"><h2>' + e(t('pad')) + '</h2><a class="ib" href="/notes/" aria-label="' + e(t('lib')) + '" title="' + e(t('lib')) + '">' + ic('lib') + '</a>' + ib('set', 'set', t('set'), ' aria-expanded="' + !!setOpen + '"') + ib('close', 'x', t('close')) + '</div><div class="bd">' +
      (setOpen ? '<div class="se"><div class="sg" role="group" aria-label="' + e(t('set')) + '">' + [['t', 'ht'], ['m', 'hm'], ['b', 'hb'], ['o', 'ho']].map(function (x) { var on = x[0] === 'o' ? o.off : !o.off && o.y === x[0]; return '<button type="button" data-a="place" data-v="' + x[0] + '" aria-pressed="' + !!on + '">' + e(t(x[1])) + '</button>'; }).join('') + '</div><p>' + e(t('hk')) + '</p></div>' : '') +
      '<div class="ed"><div class="st"></div><textarea class="tx" rows="5" maxlength="' + TXT + '" dir="auto" translate="no" aria-label="' + e(t('fresh')) + '" placeholder="' + e(t('ph')) + '"></textarea><div class="bds"></div><input class="tg" type="text" maxlength="200" dir="auto" autocomplete="off" autocapitalize="off" list="ekpn-tl" aria-label="' + e(t('tags')) + '" placeholder="' + e(t('tph')) + '"><datalist id="ekpn-tl"></datalist>' +
      '<p class="er" role="alert" hidden></p><div class="tl">' + tb('board', t('bd'), 'bd') + '<span class="ok" role="status"></span>' + ib('epin', 'pin', t('pin')) + ib('ecopy', 'copy', t('copy')) + ib('edel', 'del', t('del')) + '</div><div class="rw">' + tb('new', t('fresh'), 'plus') + '</div></div><div class="ls"></div></div>';
    B.querySelector('.tx').value = ED.x; B.querySelector('.tg').value = ED.g; B.querySelector('datalist').innerHTML = count(S.notes(), tagsOf).slice(0, 40).map(function (x) { return '<option value="' + e(x[0]) + '">'; }).join('');
    paintStamp(); paintBoards(); paintList(); tools(); state(); size(); if (keep) { var f = B.querySelector('.' + keep.split(' ')[0]); if (f) f.focus(); }
  }
  /* the panel begins under the site's header, so the logo is never covered (on phones it is a sheet from the bottom) */
  function size() { if (!B) return; var y = 0; ['#ekh', '#pro .pm-mlogo', '#pro .pm-top'].forEach(function (q) { var x = d.querySelector(q), r = x && x.getBoundingClientRect(); if (r && r.height && r.top > -8 && r.top < 90 && r.bottom < 160) y = Math.max(y, r.bottom); }); B.style.setProperty('--pt', Math.round(y) + 'px'); }

  /* ---- writing and saving */
  function fields() { if (!B) return; ED.x = B.querySelector('.tx').value; ED.g = B.querySelector('.tg').value; }
  function cur() { return { id: ED.id, k: 'n', c: ED.c || Date.now(), u: Date.now(), x: ED.x, g: ED.g.split(/[\s,،#]+/), n: ED.n, px: ED.px, p: ED.st.p, pt: ED.st.pt, y: ED.st.y, yl: ED.st.yl, f: ED.st.f, tr: ED.st.tr }; }
  function hasBoard(id) { return S.boards().some(function (b) { return b.n === id; }); }
  function save(force) {
    clearTimeout(timer); timer = 0; if (!ED || !ED.dirty) return true; fields();
    if (!force && !ED.x.trim() && !ED.id) return true;
    if (!ED.id) { ED.id = uid('n'); ED.c = Date.now(); }
    var r = S.put(cur()); err = r === 'ok' ? '' : r === 'big' || r === 'off' ? r : 'full'; if (r === 'ok') { ED.dirty = 0; if (ED.x.trim()) ED.full = note(cur()); } state(r === 'ok' ? 'saved' : ''); tools(); if (r !== 'ok') paintList(); changed(); return r === 'ok';
  }
  function typed() { fields(); if (!ED.id && !ED.touched) { ED.touched = 1; if (!ED.cut) { var c = ctx(); CX = c; ED.st = Object.assign({}, c); paintStamp(); } } ED.dirty = 1; ED.warned = 0; if (!err) state('saving'); clearTimeout(timer); timer = setTimeout(save, 400); }
  /* text that could not be saved is not let go at the first press: the message says why, a second press leaves */
  function held() { save(); if (!(ED && ED.dirty && err && ED.x.trim()) || ED.warned) return false; ED.warned = 1; state(); var r = B.querySelector('.er'); if (r.scrollIntoView) r.scrollIntoView({ block: 'nearest' }); return true; }
  /* leaving a note: what is typed is saved; a note emptied on purpose goes away, with a way back */
  function leave() {
    save(); if (!ED || !ED.id || err || ED.x.trim() || hasBoard(ED.id)) return; var f = ED.full; S.del([ED.id]); changed(); if (f) say(t('gone'), t('undo'), function () { S.put(f); if (B) paintList(); changed(); });
  }
  function edit(id) {
    var n = S.notes().filter(function (x) { return x.id === id; })[0]; if (!n) { paintList(); return; } if (held()) return; leave(); err = '';
    ED = { id: n.id, c: n.c, x: n.x, g: n.g.join(' '), n: n.n || 0, px: n.px, st: { p: n.p, pt: n.pt, y: n.y, yl: n.yl, f: n.f, tr: n.tr }, full: n, touched: 1 }; paint(); B.querySelector('.bd').scrollTop = 0; B.querySelector('.tx').focus();
  }
  function changed() { PAD.paint(); if (LIB) LIB(); }
  function remove(id) {
    if (ED && ED.id === id) save(); var R = S.all().filter(function (r) { return r.id === id || (r.k === 'b' && r.n === id); }); if (!R.length) return; S.del(R.map(function (r) { return r.id; }));
    if (ED && ED.id === id) { clearTimeout(timer); blank(); paint(); } else if (ED && ED.dirty) save(); else if (B) paintList(); changed();
    say(t('gone'), t('undo'), function () { var bad = S.putAll(R); if (bad) { err = 'full'; state(); } if (B) paintList(); changed(); });
  }
  function pin(id) { var n = S.notes().filter(function (x) { return x.id === id; })[0]; if (!n) return; if (n.n) delete n.n; else n.n = 1; if (ED && ED.id === id) { ED.n = n.n || 0; tools(); } if (S.put(n) !== 'ok') { err = 'full'; state(); } if (B) paintList(); changed(); }
  function copy(s) {
    function done(ok) { say(t(ok ? 'copied' : 'nocopy')); }
    function hand() { var a = d.createElement('textarea'), f = d.activeElement, ok = false; a.value = s; a.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; (B || d.body).appendChild(a); a.select(); try { ok = d.execCommand('copy'); } catch (x) { } a.remove(); if (f && f.focus) f.focus(); done(ok); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(function () { done(1); }, hand); else hand();
  }
  function down(name, type, s) { var a = d.createElement('a'), u = URL.createObjectURL(new Blob([s], { type: type + ';charset=utf-8' })); a.href = u; a.download = name; d.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  function out(k) { save(); var n = 'entekhab-notes-' + new Date().toISOString().slice(0, 10); if (k === 'md') down(n + '.md', 'text/markdown', toMD(S.notes(), S.boards())); else down(n + '.json', 'application/json', toJSON(S.notes(), S.boards())); }

  /* ---- whiteboards */
  var bw = null;
  function boardJs(fn, no) {
    if (w.EKBOARD) { fn(); return; } if (bw) { bw.push([fn, no]); return; } bw = [[fn, no]]; var s = d.createElement('script'); s.src = '/assets/pad/board.js?v=' + PAD.v;
    s.onload = function () { var q = bw; bw = null; q.forEach(function (x) { if (w.EKBOARD) x[0](); }); }; s.onerror = function () { var q = bw; bw = null; s.remove(); q.forEach(function (x) { if (x[1]) x[1](); }); }; d.body.appendChild(s);
  }
  function paintThumbs(box) { var c = box.querySelectorAll('canvas[data-t]'); if (!c.length) return; boardJs(function () { var m = {}; S.boards().forEach(function (b) { m[b.id] = b; }); [].forEach.call(c, function (x) { var b = m[x.getAttribute('data-t')]; if (b && x.isConnected) w.EKBOARD.thumb(x, b.s); }); }); }
  function openBoard(id) {
    save(); var all = S.boards(), b = all.filter(function (x) { return x.id === id; })[0], mine = all.filter(function (x) { return x.n === ED.id; }).length;
    if (!b && mine >= PER) { say(t('bper')); return; } if (!b && all.length >= BOARDS) { say(t('bmax')); return; }
    boardJs(function () {
      var bid = b ? b.id : uid('b'), made = b ? b.c : Date.now(), E = ED;
      var nt = E.x ? E.x.split('\n')[0].slice(0, 60) : '';
      w.EKBOARD.open({ id: bid, name: b ? '' : nt, n: E.id || undefined, u: b ? b.u : 0, shapes: b ? b.s : [], lang: L(), rtl: PAD.rtl(), host: host(), fs: !!d.querySelector('#pro.pm-fs'), save: function (s, u) {
        if (!s.length) { S.del([bid]); changed(); return 'ok'; }
        if (!E.id) { E.dirty = 1; if (!save(1)) return err; } var r = S.put({ id: bid, k: 'b', n: E.id, c: made, u: u || Date.now(), s: s }); changed(); return { a: r, n: E.id };
      }, done: function () { paintBoards(); paintList(); tools(); var x = B && B.querySelector('[data-a="board"]'); if (x) x.focus(); } }).catch(function () { say(t('bdown')); });
    }, function () { say(t('bdown')); });
  }
  function dropBoard(id) { var b = S.boards().filter(function (x) { return x.id === id; })[0]; if (!b) return; S.del([id]); if (w.EKBOARD) w.EKBOARD.drop(id); paintBoards(); changed(); say(t('bgone'), t('undo'), function () { S.put(b); if (w.EKBOARD) w.EKBOARD.back(id); paintBoards(); changed(); }); }

  /* ---- buttons */
  function click(ev) {
    var b = ev.target.closest && ev.target.closest('[data-a]'); if (!b || b.disabled) return; var a = b.getAttribute('data-a'), v = b.getAttribute('data-v');
    if (a === 'close') close(); else if (a === 'set') { fields(); setOpen = !setOpen; paint(); B.querySelector('[data-a="set"]').focus(); }
    else if (a === 'place') { S.setHead(v === 'o' ? { off: 1 } : { off: 0, y: v }); fields(); paint(); B.querySelector('[data-a="place"][data-v="' + v + '"]').focus(); PAD.paint(); }
    else if (a === 'cut') { fields(); ED.cut = 1; delete ED.st[v]; if (v === 'p') delete ED.st.pt; if (v === 'y') { delete ED.st.yl; delete ED.st.f; } paintStamp(); if (ED.id || ED.x.trim()) { ED.dirty = 1; save(); } B.querySelector('.tx').focus(); }
    else if (a === 'new') { if (held()) return; leave(); blank(); paint(); B.querySelector('.tx').focus(); } else if (a === 'edit') { if (!B) open({ id: v }); else edit(v); } else if (a === 'pin') pin(v);
    else if (a === 'copy') { var n = S.notes().filter(function (x) { return x.id === v; })[0]; if (n) copy(n.x); } else if (a === 'del') remove(v); else if (a === 'epin') { ED.n = ED.n ? 0 : 1; if (ED.id) { ED.dirty = 1; save(); } tools(); }
    else if (a === 'ecopy') { fields(); if (ED.x) copy(ED.x); } else if (a === 'edel') { if (ED.id) { remove(ED.id); B.querySelector('.tx').focus(); } } else if (a === 'board') openBoard(null); else if (a === 'bopen') openBoard(v); else if (a === 'bdel') dropBoard(v);
    else if (a === 'ej') out('json'); else if (a === 'em') out('md');
  }
  function keys(ev) {
    ev.stopPropagation(); if (ev.key === 'Escape' && !ev.isComposing) { ev.preventDefault(); close(); return; } if (ev.key !== 'Tab') return;
    var f = [].filter.call(B.querySelectorAll('button,a[href],input,textarea'), function (x) { return !x.disabled && !x.hidden && !(x.closest && x.closest('[hidden]')); }); if (!f.length) return;
    if (ev.shiftKey && d.activeElement === f[0]) { ev.preventDefault(); f[f.length - 1].focus(); } else if (!ev.shiftKey && d.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
  }
  function open(o) {
    o = o || {}; if (!B) {
      S.old(); back = d.activeElement; B = d.createElement('div'); B.setAttribute('role', 'dialog'); B.id = 'ekpn'; blank(); B.addEventListener('click', click); B.addEventListener('keydown', keys); B.addEventListener('input', function (ev) { if (/^(tx|tg)$/.test(ev.target.className)) typed(); });
      host().appendChild(B); de.classList.add('ekpn-on'); setOpen = 0; paint(); w.addEventListener('resize', size);
    } else if (B.parentNode !== host()) host().appendChild(B);
    if (o.id) { edit(o.id); return; } if (o.fresh && ED.id && !held()) { leave(); blank(); paint(); }
    /* on a touch screen a tap shows the earlier notes first; the keyboard comes up with a tap on the box */
    var touch = w.matchMedia && matchMedia('(pointer:coarse)').matches; if (o.key || o.fresh || !touch || !B.querySelector('.ls li')) B.querySelector('.tx').focus({ preventScroll: true }); else B.querySelector('[data-a="close"]').focus({ preventScroll: true });
  }
  function close() {
    if (!B || held()) return; leave();
    B.remove(); B = null; ED = null; de.classList.remove('ekpn-on'); w.removeEventListener('resize', size); PAD.paint(); if (back && back !== d.body && back.isConnected && back.focus) back.focus(); else { var h = d.getElementById('ekpd'); if (h) h.focus(); } back = null;
  }
  d.addEventListener('visibilitychange', function () { if (d.hidden) save(); }); w.addEventListener('pagehide', function () { save(); });
  function outside() { if (B && !(ED && ED.dirty)) { if (ED && ED.id) { var n = S.notes().filter(function (x) { return x.id === ED.id; })[0]; if (n && n.u > (ED.full ? ED.full.u : 0) && n.x !== ED.x) { edit(n.id); } } paintBoards(); paintList(); } if (LIB) LIB(); }
  w.addEventListener('storage', function (ev) { if (!ev.key || /^ek_pad_/.test(ev.key)) outside(); }); w.addEventListener('ek:sync', outside);
  function relang() { setTimeout(function () { if (B) { fields(); paint(); } if (LIB) { SHELL = 0; LIB(); } }, 0); }
  w.addEventListener('ek-lang', relang); w.addEventListener('ek-clang', relang);

  /* ================================================================ the page /notes/ */
  var LIB = null, SHELL = 0, F = { q: '', tag: '', coin: '', page: '', n: 40 }, PN = d.getElementById('pn');
  function opts(A, any, v, name) { if (v && !A.some(function (x) { return x[0] === v; })) A = [[v, 0]].concat(A); return '<option value="">' + e(any) + '</option>' + A.map(function (x) { return '<option value="' + e(x[0]) + '"' + (x[0] === v ? ' selected' : '') + ' translate="no">' + e(name ? name(x[0]) : x[0]) + ' (' + dg(x[1]) + ')</option>'; }).join(''); }
  function lib() {
    var A = S.notes(), BD = S.boards(), z = S.size(), R, pt = {}, yl = {};
    if (!SHELL) {
      SHELL = 1; PN.className = 'ekpn pg'; PN.dir = PAD.rtl() ? 'rtl' : 'ltr'; PN.lang = L();
      PN.innerHTML = '<div class="top">' + tb('fresh', t('fresh'), 'plus', ' data-p') + tb('ej', t('ej')) + tb('em', t('em')) + '<label class="tb"><span>' + e(t('im')) + '</span><input type="file" class="fi" accept=".json,.md,.markdown,.txt,application/json,text/markdown,text/plain"></label></div><p class="rs" role="status"></p><p class="er" role="alert" hidden></p>' +
        '<div class="fl"><input type="search" class="qs" dir="auto" aria-label="' + e(t('q')) + '" placeholder="' + e(t('q')) + '"><select data-f="tag" aria-label="' + e(t('tags')) + '"></select><select data-f="coin" aria-label="' + e(t('coin')) + '"></select><select data-f="page" aria-label="' + e(t('page')) + '"></select></div><p class="ct" role="status"></p><div class="ls"></div>';
      PN.querySelector('.qs').value = F.q;
    }
    A.forEach(function (n) { if (n.p && !pt[n.p]) pt[n.p] = n.pt || n.p; if (n.y && !yl[n.y]) yl[n.y] = n.yl || n.y; });
    PN.querySelector('[data-f="tag"]').innerHTML = opts(count(A, tagsOf), t('at'), F.tag, function (x) { return '#' + x; }); PN.querySelector('[data-f="coin"]').innerHTML = opts(count(A, function (n) { return [n.y]; }), t('ac'), F.coin, function (x) { return yl[x] || x; }); PN.querySelector('[data-f="page"]').innerHTML = opts(count(A, function (n) { return [n.p]; }), t('ap'), F.page, function (x) { return pt[x] || x; });
    PN.querySelector('.fl').hidden = !A.length; [].forEach.call(PN.querySelectorAll('[data-a="ej"],[data-a="em"]'), function (b) { b.disabled = !A.length; });
    R = find(A, F); PN.querySelector('.ct').innerHTML = A.length ? '<span>' + dg(R.length) + ' ' + e(t('n')) + '</span><span>' + e(t('use')) + ' <bdi dir="ltr">' + dg(Math.max(z.n ? 1 : 0, Math.round(z.part * 100))) + '%</bdi></span>' : '';
    PN.querySelector('.ls').innerHTML = !A.length ? '<div class="em0"><p>' + e(t('first')) + '</p></div>' : near() + (R.length ? '<ul>' + R.slice(0, F.n).map(function (n) { return item(n, BD); }).join('') + '</ul>' + (R.length > F.n ? '<div class="rw">' + tb('more', t('more')) + '</div>' : '') : '<div class="em0"><p>' + e(t('nohit')) + '</p>' + tb('clear', t('clear')) + '</div>');
    var x = PN.querySelector('.er'); if (!S.works) { x.hidden = false; x.textContent = t('off'); } paintThumbs(PN);
  }
  function take(file) {
    var x = PN.querySelector('.er'), r = PN.querySelector('.rs'); x.hidden = true; r.textContent = ''; function no(k) { x.hidden = false; x.textContent = t(k); }
    if (file.size > 6e6) { no('huge'); return; } var R = new FileReader(); R.onerror = function () { no('dam'); };
    R.onload = function () { save(); var f = fromFile(R.result, file.name), o; if (!f) { no('dam'); return; } o = mergeIn(S, f); r.textContent = ['add', 'upd', 'same', 'left', 'bad'].filter(function (k) { return o[k] || k === 'add'; }).map(function (k) { return dg(o[k]) + ' ' + t('r_' + k); }).join(' · '); lib(); if (B) paintList(); PAD.paint(); };
    R.readAsText(file);
  }
  if (PN) {
    LIB = lib; S.old(); var qt = 0; PN.addEventListener('click', function (ev) { var b = ev.target.closest('[data-a]'), a = b && b.getAttribute('data-a'); if (a === 'fresh') open({ fresh: 1 }); else if (a === 'more') { F.n += 60; lib(); } else if (a === 'clear') { F.q = F.tag = F.coin = F.page = ''; PN.querySelector('.qs').value = ''; lib(); PN.querySelector('.qs').focus(); } else click(ev); });
    PN.addEventListener('input', function (ev) { if (ev.target.className === 'qs') { F.q = ev.target.value.slice(0, 200); F.n = 40; clearTimeout(qt); qt = setTimeout(lib, 120); } });
    PN.addEventListener('change', function (ev) { var k = ev.target.getAttribute('data-f'); if (k) { F[k] = ev.target.value; F.n = 40; lib(); } else if (ev.target.className === 'fi' && ev.target.files && ev.target.files[0]) { take(ev.target.files[0]); try { ev.target.value = ''; } catch (x) { } } }); lib();
  }
  w.ekPadApp = { open: open, close: close, ctx: ctx, store: S };
})(typeof window === 'object' ? window : this);
