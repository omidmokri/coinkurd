/* Author: Omid Dabbaghchi Mokri. entekhab.net: the note pad (side panel, bottom sheet on phones) and the page /notes/.
   Fetched by assets/pad/pad.js on the first open. Two parts:
     EKPADC  the arithmetic and the store, no page needed (tests/test_pad.mjs)
     ekPadApp the panel and the library page
   Where things are kept (this browser only, and the visitor's own account when they signed in):
     ek_pad_0 … ek_pad_15  lists of records, each list under 45 KB, so two devices' lists joined still fit in one value
     ek_pad_h              {y: place of the handle, off: 1 hidden, old: 1 the old notebook was brought in, s: order of the lists}
   A note:  {id, k:'n', c made, u changed, x text, g [tags], p page, pt its title, y coin, yl its name, f timeframe, tr {i, y, s}, n 1 pinned, px price}
   A board: {id, k:'b', n: note id, c, u, s: [shapes]}   (shapes: see shape() below; v: when it was drawn, once it has been in the bin and back)
   A picture of a chart: {id, k:'p', n: note id, c, u, s small picture as text, m what it shows}, in lists of its own,
                         ek_padp_0 … ek_padp_5; the full-size one stays in this browser's IndexedDB (ek_pad_pics)
   Deleted: z, the moment it went to the bin, on the record itself; after 30 days (or when room runs out) only
            {id, k:'x', u} is left, so that another device's old copy does not bring it back.
   w: {device: moment}, the last change of each device this version knows of: assets/account/merge.js joins two devices' lists
      by it, note by note, and keeps both texts when each side changed the same note without having seen the other.
   Every record is read back field by field; every write reads the storage again first, so two open tabs do not undo each other. */
(function (root) {
  'use strict';
  var CH = 16, CAP = 45000, REC = 40000, BMAX = 28000, TXT = 18000, PER = 4, BOARDS = 24, DAY = 864e5, PCH = 6, PMAX = 14600, PPER = 4, PICS = 16;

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
    return more(n, r);
  }
  /* the bin's mark and what each device last did, on any kind of record */
  function more(n, r) {
    var o = {}, k = 0; if (ts(r.z)) n.z = ts(r.z);
    if (r.w && typeof r.w === 'object' && !Array.isArray(r.w)) { Object.keys(r.w).filter(function (x) { return /^[a-z0-9]{4,8}$/.test(x) && ts(r.w[x]); }).sort(function (a, b) { return r.w[b] - r.w[a]; }).slice(0, 6).forEach(function (x) { o[x] = ts(r.w[x]); k++; }); if (k) n.w = o; }
    return n;
  }
  function pic(r) {
    if (!r || typeof r !== 'object' || !idOk(r.id) || !idOk(r.n) || typeof r.s !== 'string' || r.s.length > PMAX || !/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+\/]+=*$/.test(r.s)) return null;
    return more({ id: r.id, k: 'p', n: r.n, c: ts(r.c) || Date.now(), u: ts(r.u) || Date.now(), s: r.s, m: str(r.m, 80) }, r);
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
    var s = r.s.slice(0, 2000).map(shape).filter(Boolean), b = { id: r.id, k: 'b', n: r.n, c: ts(r.c) || Date.now(), u: ts(r.u) || Date.now(), s: s }; if (ts(r.v)) b.v = ts(r.v);
    more(b, r); return s.length && JSON.stringify(b).length <= REC ? b : null;
  }
  function rec(r) { return !r || typeof r !== 'object' ? null : r.k === 'x' ? (idOk(r.id) && ts(r.u) ? { id: r.id, k: 'x', u: ts(r.u) } : null) : r.k === 'b' ? board(r) : r.k === 'p' ? pic(r) : note(r); }
  function dead(r) { return r.k === 'x' || !!r.z; }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ================================================================ the store */
  function hash(s, m) { var h = 7, i; for (i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % m; }
  function Store(ls, pre, CH, me) {
    pre = pre || 'ek_pad_'; CH = CH || C.CH; me = me || '';
    function get(k) { try { return ls.getItem(k); } catch (e) { return null; } }
    function set(k, v) { try { if (v == null) ls.removeItem(k); else ls.setItem(k, v); return true; } catch (e) { return false; } }
    var works = true; try { ls.getItem('ek_pad_h'); } catch (e) { works = false; }
    /* each list as {raw, bad, it: [{r, j}]}; a list that is not ours to read is left alone and never written over */
    function read() {
      var out = [], i; for (i = 0; i < CH; i++) {
        var raw = get(pre + i), c = { raw: raw, bad: false, it: [] }, a = null;
        if (raw) { try { a = JSON.parse(raw); } catch (e) { } if (!Array.isArray(a)) c.bad = true; else a.forEach(function (x) { var r = rec(x); if (r) c.it.push({ r: r, j: JSON.stringify(r) }); }); }
        out.push(c);
      } return out;
    }
    function len(c) { var n = 2; c.it.forEach(function (x) { n += x.j.length + 1; }); return n; }
    function text(c) { return c.it.length ? '[' + c.it.map(function (x) { return x.j; }).join(',') + ']' : null; }
    /* put one record into its list; the lists that changed, the one that receives it first */
    function place(L, r) {
      var j, was = [], i, k, to = -1, W = {}, old = 0;
      for (i = 0; i < CH; i++) if (!L[i].bad) L[i].it.forEach(function (x) { if (x.r.id === r.id) { was.push(i); if (dead(x.r)) old = Math.max(old, x.r.u); Object.keys(x.r.w || {}).forEach(function (q) { W[q] = Math.max(W[q] || 0, x.r.w[q]); }); } });
      if (!dead(r) && old >= r.u) { if (r.k === 'b' && !r.v) r.v = r.u; r.u = Math.max(Date.now(), old + 1); }                 /* put back from the bin: newer than its deletion, on every device */
      if (me && r.k !== 'x') { W[me] = r.u; r.w = W; more(r, r); }
      j = JSON.stringify(r); if (j.length > REC) return 'big';
      function rest(i) { return { it: L[i].it.filter(function (x) { return x.r.id !== r.id; }) }; }
      was.forEach(function (i) { if (to < 0 && len(rest(i)) + j.length + 1 <= CAP) to = i; });
      for (k = 0; k < CH && to < 0; k++) { i = (hash(r.id, CH) + k) % CH; if (!L[i].bad && len(L[i]) + j.length + 1 <= CAP) to = i; }
      if (to < 0) return 'full';
      was.forEach(function (i) { if (i !== to) L[i].it = rest(i).it; });
      var spot = -1; L[to].it.forEach(function (x, q) { if (x.r.id === r.id) spot = q; }); if (spot < 0) L[to].it.push({ r: r, j: j }); else L[to].it[spot] = { r: r, j: j };
      return [to].concat(was.filter(function (i) { return i !== to; }));
    }
    function put(r) {
      r = rec(r); if (!r) return 'bad'; if (!works) return 'off'; var q; do { q = put1(r); } while (q === 'full' && room(4)); return q;
    }
    function put1(r) {
      var L = read(), ch = place(L, r), i; if (typeof ch === 'string') return ch;
      for (i = 0; i < ch.length; i++) if (!set(pre + ch[i], text(L[ch[i]]))) return i ? 'ok' : 'full';
      return 'ok';
    }
    /* change records where they stand: fn gives the new record, null to drop it, or the same one to leave it */
    function each(fn) { var L = read(), n = 0; L.forEach(function (c, i) { if (c.bad) return; var ch = 0; c.it = c.it.map(function (x) { var r = fn(x.r); if (r === x.r) return x; ch++; return r ? { r: r, j: JSON.stringify(r) } : null; }).filter(Boolean); if (ch) { if (set(pre + i, text(c))) n += ch; else n = -1e6; } }); return n; }
    function stone(r, at) { return { id: r.id, k: 'x', u: at || Math.max(r.u, r.z || 0) }; }
    /* room for something new: what lay longest in the bin goes for good, a few at a time */
    function room(k) { var D = every().filter(function (r) { return r.k !== 'x' && r.z; }).sort(function (a, b) { return a.z - b.z; }).slice(0, k), ids = D.map(function (r) { return r.id; }); return D.length > 0 && each(function (r) { return r.z && ids.indexOf(r.id) >= 0 ? stone(r) : r; }) > 0; }
    /* into the bin; in a browser with no room even for the mark, gone at once */
    function bin(ids) { var now = Date.now(); function one(f) { return each(function (r) { return ids.indexOf(r.id) < 0 || dead(r) ? r : f(r, Math.max(now, r.u + 1)); }) >= 0; } return one(function (r, at) { var o = Object.assign({}, r, { z: at, u: at }); if (r.k === 'b') o.v = r.v || r.u; if (me) { o.w = Object.assign({}, r.w); o.w[me] = at; } return o; }) || one(stone); }
    function purge(ids) { var now = Date.now(); return each(function (r) { return ids.indexOf(r.id) >= 0 && r.k !== 'x' ? stone(r, Math.max(now, r.u + 1)) : r; }); }
    function tidy() { var now = Date.now(); each(function (r) { return r.k === 'x' ? (r.u < now - 180 * DAY ? null : r) : r.z && r.z < now - 30 * DAY ? stone(r) : r; }); }
    /* many at once (a file brought in): in one go, or one by one when the browser runs out of room on the way */
    function putAll(R) {
      if (!works) return R.length; var L = read(), dirty = {}, left = 0, done = [], i, ok = true;
      R.forEach(function (r) { r = rec(r); var ch = r ? place(L, r) : 'bad'; if (typeof ch === 'string') left++; else { done.push(r); ch.forEach(function (i) { dirty[i] = 1; }); } });
      var keys = Object.keys(dirty); for (i = 0; i < keys.length && ok; i++) ok = set(pre + keys[i], text(L[keys[i]]));
      if (ok) return left;
      keys.forEach(function (i) { set(pre + i, null); }); keys.forEach(function (i) { if (L[i].raw != null) set(pre + i, L[i].raw); });
      done.forEach(function (r) { if (put(r) !== 'ok') left++; }); return left;
    }
    /* one version of each: the newest; of two of the same moment the deleted one */
    function every() { var m = {}, o = []; read().forEach(function (c) { c.it.forEach(function (x) { var q = m[x.r.id]; if (!q || x.r.u > q.u || (x.r.u === q.u && dead(x.r))) m[x.r.id] = x.r; }); }); Object.keys(m).forEach(function (k) { o.push(m[k]); }); return o; }
    function all() { return every().filter(function (r) { return !dead(r); }); }
    function head() { var h = null; try { h = JSON.parse(get('ek_pad_h')); } catch (e) { } h = h && typeof h === 'object' ? h : {}; return { y: h.y === 't' || h.y === 'b' ? h.y : 'm', off: h.off === 1 ? 1 : 0, old: h.old === 1 ? 1 : 0, s: /^[coy]$/.test(h.s) ? h.s : 'u' }; }
    function setHead(o) { var h = head(); Object.keys(o).forEach(function (k) { h[k] = o[k]; }); return set('ek_pad_h', JSON.stringify(h)); }
    /* the notebook «My space» used to have (ek_notes): its notes come in once, and stay where they were */
    function old() {
      if (!works || head().old) return 0; var a = null, R; try { a = JSON.parse(get('ek_notes')); } catch (e) { }
      R = Array.isArray(a) ? a.slice(0, 500).map(oldNote).filter(Boolean) : [];
      if (R.length && putAll(R)) return 0; setHead({ old: 1 }); return R.length;
    }
    return {
      works: works, put: put, putAll: putAll, del: bin, purge: purge, tidy: tidy, all: all, every: every,
      trash: function () { return every().filter(function (r) { return r.z && r.k !== 'x'; }).sort(function (a, b) { return b.z - a.z; }); }, head: head, setHead: setHead, old: old,
      one: function (id) { return all().filter(function (r) { return r.id === id; })[0] || null; },
      notes: function () { return sort(all().filter(function (r) { return r.k === 'n'; })); },
      boards: function () { return all().filter(function (r) { return r.k === 'b'; }).sort(function (a, b) { return a.c - b.c; }); },
      size: function () { var n = 0, i; for (i = 0; i < CH; i++) n += (get(pre + i) || '').length; every().forEach(function (r) { if (r.z) n -= JSON.stringify(r).length; }); return { n: n, max: CH * CAP, part: n / (CH * CAP) }; }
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

  /* ================================================================ how a note looks when it is read: **bold**, *slanted*, # heading, - list,
     - [ ] and - [x] a box to tick. The text is made harmless first; the marks only ever add the pad's own tags */
  function safe(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function md(x, from) {
    return String(x).split('\n').map(function (l, i) {
      var m, h = safe(l).replace(/\*\*([^*]+)\*\*/g, '<span class="fb">$1</span>').replace(/(^|[^*\w])\*([^*\s](?:[^*]*[^*\s])?)\*(?![*\w])/g, '$1<span class="sl">$2</span>');
      if ((m = /^\s*[-*] \[( |x|X)\] ?/.exec(l))) return '<span class="ck" data-i="' + (i + (from || 0)) + '">' + (m[1] === ' ' ? '☐' : '☑') + '</span> ' + h.replace(/^\s*[-*] \[( |x|X)\] ?/, '');
      if (/^\s*[-*] /.test(l)) return '• ' + h.replace(/^\s*[-*] /, ''); if (/^#{1,3} /.test(l)) return '<span class="fb">' + h.replace(/^#{1,3} /, '') + '</span>'; return h;
    }).join('\n');
  }
  function flat(l) { return l.replace(/^\s*(#{1,3} |[-*] (\[( |x|X)\] ?)?)/, '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/(^|[^*\w])\*([^*\s](?:[^*]*[^*\s])?)\*(?![*\w])/g, '$1$2'); }

  /* ================================================================ files */
  function iso(ms) { return new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'; }
  function bare(r) { var o = Object.assign({}, r); delete o.w; return o; }
  function toJSON(N, B, P) { return JSON.stringify({ kind: 'entekhab-notes', v: 1, at: new Date().toISOString(), notes: N.map(bare), boards: B.map(bare), pics: (P || []).map(bare) }, null, 1); }
  /* Markdown for reading elsewhere; one hidden line a note carries its stamps, so the same file can come back */
  function toMD(N, B) {
    return '# entekhab.net\n' + N.map(function (n) {
      var m = {}, bits = [iso(n.c), n.yl || n.y || '', n.f || '', n.p ? 'https://entekhab.net' + n.p : '', tagsOf(n).map(function (t) { return '#' + t; }).join(' '), B.some(function (b) { return b.n === n.id; }) ? '[whiteboard: in the JSON file]' : ''].filter(Boolean).join(' · ');
      Object.keys(n).forEach(function (k) { if (k !== 'x' && k !== 'k' && k !== 'w') m[k] = n[k]; });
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
    var L = Array.isArray(o) ? o : o && Array.isArray(o.notes) ? o.notes : null, R = { notes: [], boards: [], pics: [], bad: 0 }, ids = {}; if (!L) return null;
    L.forEach(function (x) { var n = x && typeof x === 'object' ? ('x' in x ? note(x) : 'title' in x || 'body' in x ? oldNote(x) : null) : null; if (n) { R.notes.push(n); ids[n.id] = 1; } else R.bad++; });
    (o && Array.isArray(o.boards) ? o.boards : []).forEach(function (x) { var b = board(x); if (b && ids[b.n]) R.boards.push(b); else R.bad++; });
    (o && Array.isArray(o.pics) ? o.pics : []).forEach(function (x) { var b = pic(x); if (b && ids[b.n]) R.pics.push(b); else R.bad++; });
    return R.notes.length ? R : null;
  }
  /* what a file changes: a note already here is replaced only by a newer version of itself */
  function mergeIn(S, R, P) {
    var m = {}, o = { add: 0, upd: 0, same: 0, left: 0, bad: R.bad }, put = [], nb = 0; S.all().forEach(function (r) { m[r.id] = r; if (r.k === 'b') nb++; });
    R.notes.concat(R.boards).forEach(function (r) {
      var q = m[r.id], b = r.k === 'b'; if (q && (q.k !== r.k || q.u >= r.u)) { if (!b) o.same++; return; }
      if (b && !q && ++nb > BOARDS) { o.left++; return; } m[r.id] = r; put.push(r); if (!b) o[q ? 'upd' : 'add']++;
    });
    var left = put.length ? S.putAll(put) : 0; if (left) { o.left += left; var now = {}; S.notes().forEach(function (n) { now[n.id] = n.u; }); o.add = o.upd = 0; put.forEach(function (r) { if (r.k === 'n' && now[r.id] === r.u) o.add++; }); }
    if (P && R.pics && R.pics.length) { var have = {}, np = 0; P.all().forEach(function (r) { have[r.id] = 1; np++; }); R.pics.forEach(function (r) { if (have[r.id] || !S.one(r.n)) return; if (++np > PICS || P.put(r) !== 'ok') o.left++; }); }
    return o;
  }

  var C = { Store: Store, note: note, board: board, pic: pic, dead: dead, md: md, shape: shape, tag: tag, tagsIn: tagsIn, tagsOf: tagsOf, split: split, rank: rank, find: find, count: count, plain: plain, toJSON: toJSON, toMD: toMD, fromFile: fromFile, mergeIn: mergeIn, uid: uid, sort: sort,
    CH: CH, CAP: CAP, REC: REC, BMAX: BMAX, TXT: TXT, PER: PER, BOARDS: BOARDS, PCH: PCH, PPER: PPER, PICS: PICS };
  if (typeof module === 'object' && module.exports) { module.exports = C; return; }
  root.EKPADC = C;
  if (root.ekPadApp || !root.ekPad) return;

  /* ================================================================ the panel */
  var w = root, d = document, de = d.documentElement, PAD = w.ekPad, LS = null; try { LS = w.localStorage; LS.getItem('ek_pad_h'); } catch (e) { LS = null; }
  /* this browser's own short name in the notes' w (never sent anywhere by itself: a key ending in _cache stays on the device) */
  function me() { var k = 'ek_pad_dev_cache', v = ''; try { v = LS.getItem(k) || ''; if (!/^[a-z0-9]{8}$/.test(v)) { v = (Math.random().toString(36) + '00000000').slice(2, 10); LS.setItem(k, v); } } catch (x) { } return v; }
  var BOX = LS || { getItem: function () { throw 0; } }, ID = me(), S = Store(BOX, 'ek_pad_', CH, ID), P = Store(BOX, 'ek_padp_', PCH, ID);
  /* words: Persian, Sorani, English, Arabic */
  var W = {
    pad: ['دفترچه', 'دەفتەر', 'Notes', 'المفكرة'], close: ['بستن', 'داخستن', 'Close', 'إغلاق'], lib: ['همهٔ یادداشت‌ها', 'هەموو تێبینییەکان', 'All notes', 'كل الملاحظات'], set: ['تنظیم، خروجی و ورودی', 'ڕێکخستن، هەناردە و هێنان', 'Settings, export and import', 'الإعدادات والتصدير والاستيراد'], place: ['جای زبانه', 'شوێنی زمانە', 'Handle place', 'مكان المقبض'],
    why: ['هر یادداشت به نماد و صفحهٔ روبه‌رویت وصل می‌شود و در همین مرورگر می‌ماند. با ورود به حساب، در دستگاه‌های دیگرت هم هست.', 'هەر تێبینییەک بە هێما و پەڕەی بەردەمتەوە دەبەسترێت و لەم وێبگەڕەدا دەمێنێتەوە. ئەگەر بچیتە هەژمارەکەتەوە، لە ئامێرەکانی ترتیشدا هەیە.', 'Each note is tied to the symbol and page in front of you and stays in this browser. Sign in and your other devices have it too.', 'ترتبط كل ملاحظة بالرمز والصفحة أمامك وتبقى في هذا المتصفح. سجّل الدخول لتجدها على أجهزتك الأخرى.'],
    whya: ['هر یادداشت به نماد و صفحهٔ روبه‌رویت وصل می‌شود و در این مرورگر و حساب خودت می‌ماند.', 'هەر تێبینییەک بە هێما و پەڕەی بەردەمتەوە دەبەسترێت و لەم وێبگەڕە و لە هەژماری خۆتدا دەمێنێتەوە.', 'Each note is tied to the symbol and page in front of you and is kept in this browser and in your own account.', 'ترتبط كل ملاحظة بالرمز والصفحة أمامك وتُحفظ في هذا المتصفح وفي حسابك.'],
    ph: ['بنویس… خودش ذخیره می‌شود.', 'بنووسە… خۆی پاشەکەوت دەبێت.', 'Write here. It saves itself.', 'اكتب هنا، ويُحفظ تلقائيًا.'], tags: ['برچسب‌ها', 'تاگەکان', 'Tags', 'الوسوم'], tph: ['برچسب، با فاصله جدا کن', 'تاگ، بە بۆشایی جیایان بکەوە', 'Tags, separated by a space', 'وسوم تفصل بينها مسافة'],
    fresh: ['یادداشت تازه', 'تێبینیی نوێ', 'New note', 'ملاحظة جديدة'], bd: ['تخته', 'تەختە', 'Whiteboard', 'لوح'], bdo: ['باز کردن تخته', 'کردنەوەی تەختە', 'Open the whiteboard', 'فتح اللوح'], bdx: ['حذف این تخته', 'سڕینەوەی ئەم تەختەیە', 'Delete this whiteboard', 'حذف هذا اللوح'], big: ['تختهٔ بزرگ', 'تەختە گەورەکە', 'The big board', 'اللوح الكبير'],
    shot: ['عکس چارت', 'وێنەی چارت', 'Chart picture', 'صورة الرسم'], poz: ['بزرگ دیدن عکس', 'بینینی وێنەکە بە گەورەیی', 'See the picture larger', 'تكبير الصورة'], pox: ['حذف این عکس', 'سڕینەوەی ئەم وێنەیە', 'Delete this picture', 'حذف هذه الصورة'], pdl: ['دانلود عکس', 'داگرتنی وێنە', 'Download the picture', 'تنزيل الصورة'],
    psm: ['نسخهٔ بزرگ در مرورگری است که عکس در آن گرفته شد؛ این نسخهٔ کوچک آن است.', 'وێنە گەورەکە لەو وێبگەڕەدایە کە تێیدا گیراوە؛ ئەمە وێنە بچووکەکەیەتی.', 'The full size is in the browser where it was taken. This is its small copy.', 'الحجم الكامل في المتصفح الذي التُقطت فيه الصورة، وهذه نسختها الصغيرة.'],
    pgone: ['عکس به سطل رفت', 'وێنەکە چووە سەتڵەکە', 'Picture moved to the bin', 'نُقلت الصورة إلى السلة'], pper: ['هر یادداشت تا ۴ عکس می‌گیرد.', 'هەر تێبینییەک تا ٤ وێنە دەگرێت.', 'A note holds up to 4 pictures.', 'تتسع الملاحظة لأربع صور.'], pmax: ['جا برای عکس دیگری نیست. یکی از عکس‌های قبلی را حذف کن.', 'شوێن بۆ وێنەیەکی تر نییە. یەکێک لە وێنە کۆنەکان بسڕەوە.', 'There is no room for another picture. Delete an earlier one first.', 'لا مكان لصورة أخرى. احذف صورة سابقة أولًا.'], pbad: ['از این چارت عکس گرفته نشد. کمی بعد دوباره بزن.', 'وێنەی ئەم چارتە نەگیرا. دوای کەمێک دووبارە لێی بدە.', 'No picture came from this chart. Try again in a moment.', 'لم تُلتقط صورة لهذا الرسم. حاول بعد لحظة.'], pbl: ['در آزمون بی‌نام عکس گرفته نمی‌شود تا نام نماد پنهان بماند.', 'لە تاقیکردنەوەی بێناودا وێنە ناگیرێت تا ناوی هێماکە بە شاراوەیی بمێنێتەوە.', 'No pictures during a blind test, so the symbol stays hidden.', 'لا تُلتقط صور أثناء الاختبار الأعمى كي يبقى الرمز مخفيًا.'],
    fb: ['پررنگ', 'تۆخ', 'Bold', 'غامق'], fi: ['کج', 'لار', 'Italic', 'مائل'], fh: ['عنوان', 'سەردێڕ', 'Heading', 'عنوان'], fl: ['فهرست', 'لیست', 'List', 'قائمة'], fc: ['کار با تیک', 'کاری بە نیشانە', 'Checkbox', 'مهمة بمربع'], fmt: ['قالب متن', 'شێوەی دەق', 'Text format', 'تنسيق النص'],
    pin: ['سنجاق کردن', 'هەڵواسین', 'Pin', 'تثبيت'], unpin: ['برداشتن سنجاق', 'لابردنی هەڵواسین', 'Unpin', 'إلغاء التثبيت'], copy: ['کپی متن', 'کۆپیی دەق', 'Copy text', 'نسخ النص'], del: ['حذف', 'سڕینەوە', 'Delete', 'حذف'], undo: ['برگردان', 'بیگەڕێنەوە', 'Undo', 'تراجع'], rev: ['برگشت به متن پیش از این ویرایش', 'گەڕانەوە بۆ دەقی پێش ئەم دەستکارییە', 'Back to the text before this edit', 'العودة إلى النص قبل هذا التعديل'], go: ['باز کردن این نماد روی چارت', 'کردنەوەی ئەم هێمایە لەسەر چارت', 'Open this symbol on the chart', 'فتح هذا الرمز على الرسم'],
    gone: ['یادداشت به سطل رفت', 'تێبینییەکە چووە سەتڵەکە', 'Note moved to the bin', 'نُقلت الملاحظة إلى السلة'], bgone: ['تخته به سطل رفت', 'تەختەکە چووە سەتڵەکە', 'Whiteboard moved to the bin', 'نُقل اللوح إلى السلة'], copied: ['کپی شد', 'کۆپی کرا', 'Copied', 'تم النسخ'], nocopy: ['مرورگر اجازهٔ کپی نداد', 'وێبگەڕەکە ڕێگەی کۆپیی نەدا', 'The browser did not allow copying', 'لم يسمح المتصفح بالنسخ'],
    both: ['این یادداشت جای دیگری هم تغییر کرده بود. هر دو متن نگه داشته شد.', 'ئەم تێبینییە لە شوێنێکی تریش گۆڕدرابوو. هەردوو دەقەکە هێڵرانەوە.', 'This note was also changed somewhere else. Both texts were kept.', 'عُدّلت هذه الملاحظة في مكان آخر أيضًا. احتُفظ بالنصين.'],
    saved: ['ذخیره شد', 'پاشەکەوت کرا', 'Saved', 'حُفظت'], saving: ['در حال ذخیره…', 'پاشەکەوت دەکرێت…', 'Saving…', 'جارٍ الحفظ…'], here: ['قبلاً همین‌جا نوشته‌ای', 'پێشتر لێرە نووسیوتە', 'Your earlier notes here', 'ملاحظاتك السابقة هنا'], ony: ['یادداشت‌های {y}', 'تێبینییەکانی {y}', 'Notes on {y}', 'ملاحظات {y}'], nony: ['برای {y} هنوز یادداشتی نداری.', 'هێشتا بۆ {y} هیچ تێبینییەکت نییە.', 'No notes on {y} yet.', 'لا ملاحظات عن {y} بعد.'], rest: ['یادداشت‌های دیگر', 'تێبینییەکانی تر', 'Other notes', 'ملاحظات أخرى'], hits: ['یافته‌ها', 'دۆزراوەکان', 'Found', 'النتائج'], noy: ['بی‌نماد', 'بێ هێما', 'No symbol', 'بلا رمز'],
    none: ['هنوز یادداشتی نداری. همین بالا بنویس.', 'هێشتا هیچ تێبینییەکت نییە. لە سەرەوە بنووسە.', 'No notes yet. Start writing above.', 'لا ملاحظات بعد. ابدأ الكتابة في الأعلى.'], stamp: ['یادداشت به این‌ها وصل می‌شود. برای جدا کردن، رویش بزن.', 'تێبینییەکە بەمانەوە دەبەسترێت. بۆ لابردن لێی بدە.', 'The note is tied to these. Press one to remove it.', 'ترتبط الملاحظة بهذه. اضغط على أحدها لإزالته.'],
    page: ['صفحه', 'پەڕە', 'Page', 'الصفحة'], coin: ['نماد', 'هێما', 'Symbol', 'الرمز'], trade: ['معامله', 'مامەڵە', 'Trade', 'الصفقة'], long: ['لانگ', 'لۆنگ', 'long', 'شراء'], short: ['شورت', 'شۆرت', 'short', 'بيع'], when: ['قیمت آن لحظه', 'نرخی ئەو کاتە', 'Price then', 'السعر حينها'],
    full: ['جا تمام شد و آخرین تغییر ذخیره نشد. متن هنوز اینجاست: کپی‌اش کن، خروجی بگیر، یا یادداشت کهنه‌ای را حذف کن.', 'شوێن نەما و دوایین گۆڕانکاری پاشەکەوت نەکرا. دەقەکە هێشتا لێرەیە: کۆپیی بکە، هەناردەی بکە، یان تێبینییەکی کۆن بسڕەوە.', 'There is no room left and the last change was not saved. Your text is still here: copy it, export your notes, or delete an old one.', 'لم يبقَ مكان ولم يُحفظ آخر تغيير. نصك ما زال هنا: انسخه، أو صدّر ملاحظاتك، أو احذف ملاحظة قديمة.'],
    toobig: ['این یادداشت به سقف اندازه‌اش رسید. ادامه را در یادداشت تازه بنویس.', 'ئەم تێبینییە گەیشتە سنووری قەبارەی. درێژەکەی لە تێبینییەکی نوێدا بنووسە.', 'This note has reached its size limit. Continue in a new note.', 'بلغت هذه الملاحظة حدها الأقصى. تابع في ملاحظة جديدة.'],
    off: ['این مرورگر اجازهٔ ذخیره نمی‌دهد. با بستن صفحه، نوشته از دست می‌رود؛ پیش از آن کپی‌اش کن.', 'ئەم وێبگەڕە ڕێگەی پاشەکەوتکردن نادات. بە داخستنی پەڕەکە نووسینەکە دەفەوتێت؛ پێش ئەوە کۆپیی بکە.', 'This browser does not allow saving. Your text is lost when the page closes, so copy it first.', 'هذا المتصفح لا يسمح بالحفظ. سيضيع نصك عند إغلاق الصفحة، فانسخه أولًا.'],
    near: ['جا رو به پایان است. از یادداشت‌ها خروجی بگیر و کهنه‌ها را حذف کن. قدیمی‌ترین‌های سنجاق‌نشده:', 'شوێن خەریکە تەواو دەبێت. تێبینییەکان هەناردە بکە و کۆنەکان بسڕەوە. کۆنترینە هەڵنەواسراوەکان:', 'Room is running out. Export your notes and delete old ones. The oldest that are not pinned:', 'المكان يوشك أن ينفد. صدّر ملاحظاتك واحذف القديمة. أقدم غير المثبتة:'],
    bmax: ['جا برای تختهٔ دیگری نیست. یکی از تخته‌های قبلی را حذف کن.', 'شوێن بۆ تەختەیەکی تر نییە. یەکێک لە تەختە کۆنەکان بسڕەوە.', 'There is no room for another whiteboard. Delete an earlier one first.', 'لا مكان للوح آخر. احذف لوحًا سابقًا أولًا.'], bper: ['هر یادداشت تا ۴ تخته می‌گیرد.', 'هەر تێبینییەک تا ٤ تەختە دەگرێت.', 'A note holds up to 4 whiteboards.', 'تتسع الملاحظة لأربعة ألواح.'],
    bdown: ['تخته باز نشد. اینترنت را ببین و دوباره بزن.', 'تەختەکە نەکرایەوە. ئینتەرنێت ببینە و دووبارە لێی بدە.', 'The whiteboard did not open. Check your connection and try again.', 'لم يُفتح اللوح. تحقق من الاتصال وحاول ثانية.'],
    ht: ['بالا', 'سەرەوە', 'Top', 'أعلى'], hm: ['وسط', 'ناوەڕاست', 'Middle', 'وسط'], hb: ['پایین', 'خوارەوە', 'Bottom', 'أسفل'], ho: ['پنهان', 'شاراوە', 'Hidden', 'مخفي'], hk: ['کلید N در همهٔ صفحه‌ها و Alt+N در بازار زنده دفترچه را باز می‌کند. هنگام نوشتن، Ctrl+B پررنگ و Ctrl+I کج می‌کند.', 'کلیلی N لە هەموو پەڕەکان و Alt+N لە بازاڕی زیندوو دەفتەرەکە دەکاتەوە. لە کاتی نووسیندا Ctrl+B تۆخی دەکات و Ctrl+I لاری دەکات.', 'The key N on every page, and Alt+N on the live market, opens the pad. While writing, Ctrl+B is bold and Ctrl+I is italic.', 'المفتاح N في كل الصفحات وAlt+N في السوق الحي يفتح المفكرة. أثناء الكتابة Ctrl+B للغامق وCtrl+I للمائل.'],
    empty: ['بی‌متن', 'بێ دەق', 'No text', 'بلا نص'], bin: ['سطل', 'سەتڵ', 'Bin', 'السلة'], notes: ['یادداشت‌ها', 'تێبینییەکان', 'Notes', 'الملاحظات'], binw: ['هر چه حذف کنی ۳۰ روز اینجا می‌ماند. اگر جا کم بیاید، قدیمی‌ترها زودتر می‌روند.', 'هەرچی بیسڕیتەوە ٣٠ ڕۆژ لێرە دەمێنێتەوە. ئەگەر شوێن کەم بێت، کۆنترەکان زووتر دەڕۆن.', 'What you delete stays here for 30 days. If room runs short, the oldest go sooner.', 'يبقى ما تحذفه هنا 30 يومًا. إذا ضاق المكان، تُزال الأقدم قبل ذلك.'], bin0: ['سطل خالی است.', 'سەتڵەکە بەتاڵە.', 'The bin is empty.', 'السلة فارغة.'], back: ['برگرداندن', 'گەڕاندنەوە', 'Restore', 'استعادة'], ever: ['حذف برای همیشه', 'سڕینەوەی هەمیشەیی', 'Delete for good', 'حذف نهائي'], evall: ['خالی کردن سطل', 'بەتاڵکردنی سەتڵ', 'Empty the bin', 'إفراغ السلة'], sure: ['برنمی‌گردد؛ دوباره بزن', 'ناگەڕێتەوە؛ دووبارە لێی بدە', 'No way back; press again', 'لا رجعة؛ اضغط ثانية'], came: ['برگشت سر جایش', 'گەڕایەوە شوێنی خۆی', 'Back in its place', 'عادت إلى مكانها'], pic1: ['عکس چارت', 'وێنەی چارت', 'Chart picture', 'صورة الرسم'],
    q: ['جستجو در همهٔ یادداشت‌ها', 'گەڕان لە هەموو تێبینییەکان', 'Search all notes', 'البحث في كل الملاحظات'], at: ['همهٔ برچسب‌ها', 'هەموو تاگەکان', 'All tags', 'كل الوسوم'], ac: ['همهٔ نمادها', 'هەموو هێماکان', 'All symbols', 'كل الرموز'], ap: ['همهٔ صفحه‌ها', 'هەموو پەڕەکان', 'All pages', 'كل الصفحات'],
    qs: ['جستجوی یادداشت', 'گەڕان لە تێبینی', 'Search notes', 'بحث في الملاحظات'], srt: ['ترتیب', 'ڕیزکردن', 'Order', 'الترتيب'], su: ['آخرین تغییر', 'دوا گۆڕان', 'Last changed', 'آخر تعديل'], sc: ['تازه‌ترین', 'نوێترین', 'Newest', 'الأحدث'], so: ['قدیمی‌ترین', 'کۆنترین', 'Oldest', 'الأقدم'], sy: ['نماد', 'هێما', 'Symbol', 'الرمز'],
    ej: ['خروجی JSON', 'هەناردەی JSON', 'Export JSON', 'تصدير JSON'], em: ['خروجی Markdown', 'هەناردەی Markdown', 'Export Markdown', 'تصدير Markdown'], im: ['آوردن فایل', 'هێنانی فایل', 'Import a file', 'استيراد ملف'],
    first: ['هنوز یادداشتی نداری. در هر صفحهٔ سایت کلید N یا زبانهٔ کنار صفحه را بزن و بنویس؛ همه اینجا جمع می‌شوند.', 'هێشتا هیچ تێبینییەکت نییە. لە هەر پەڕەیەکی ماڵپەڕ کلیلی N یان زمانەی لای پەڕەکە لێبدە و بنووسە؛ هەموویان لێرە کۆ دەبنەوە.', 'No notes yet. On any page of the site press N or the handle at the edge and write; everything gathers here.', 'لا ملاحظات بعد. في أي صفحة اضغط N أو المقبض عند الحافة واكتب، وسيجتمع كل شيء هنا.'],
    nohit: ['با این جستجو چیزی پیدا نشد.', 'بەم گەڕانە هیچ نەدۆزرایەوە.', 'Nothing matches this search.', 'لا نتائج لهذا البحث.'], clear: ['پاک کردن جستجو', 'سڕینەوەی گەڕان', 'Clear the search', 'مسح البحث'], n: ['یادداشت', 'تێبینی', 'notes', 'ملاحظات'], use: ['جای مصرف‌شده', 'شوێنی بەکارهاتوو', 'Room used', 'المساحة المستخدمة'], more: ['بیشتر', 'زیاتر', 'Show more', 'المزيد'],
    dam: ['این فایل خراب است یا فایل یادداشت نیست. چیزی تغییر نکرد.', 'ئەم فایلە تێکچووە یان فایلی تێبینی نییە. هیچ نەگۆڕا.', 'This file is damaged or is not a notes file. Nothing was changed.', 'هذا الملف تالف أو ليس ملف ملاحظات. لم يتغير شيء.'], huge: ['این فایل خیلی بزرگ است.', 'ئەم فایلە زۆر گەورەیە.', 'This file is too large.', 'هذا الملف كبير جدًا.'],
    r_add: ['تازه', 'نوێ', 'added', 'أضيفت'], r_upd: ['به‌روز شد', 'نوێ کرایەوە', 'updated', 'حُدّثت'], r_same: ['از قبل بود', 'پێشتر هەبوو', 'already here', 'موجودة من قبل'], r_left: ['جا نشد', 'جێگەی نەبووەوە', 'did not fit', 'لم تتسع'], r_bad: ['خراب بود و کنار گذاشته شد', 'تێکچوو بوو و لادرا', 'damaged, left out', 'تالفة واستُبعدت']
  };
  var LI = { fa: 0, ckb: 1, en: 2, ar: 3 };
  function L() { return PAD.lang(); }
  function t(k) { return W[k][LI[L()]] || W[k][2]; }
  function ty(k, y) { return e(t(k)).replace('{y}', '<bdi translate="no">' + e(y) + '</bdi>'); }
  function e(s) { return safe(s); }
  function dg(s) { var l = L(); s = String(s); return l === 'en' ? s : s.replace(/\d/g, function (c) { return String.fromCharCode((l === 'fa' ? 1776 : 1632) + +c); }); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function hm(ms) { var D = new Date(ms); return p2(D.getHours()) + ':' + p2(D.getMinutes()); }
  function day(ms) {
    var D = new Date(ms), s = D.getFullYear() + '-' + p2(D.getMonth() + 1) + '-' + p2(D.getDate());
    if (L() === 'fa') try { var X = {}; new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(D).forEach(function (x) { X[x.type] = x.value; }); var y = X.year || X.relatedYear; if (y > 1300 && y < 1500) s = y + '/' + p2(+X.month) + '/' + p2(+X.day); } catch (x) { }
    return s;
  }
  /* bdo: with Arabic digits a browser would turn «2026-12-26 19:00» round, part by part */
  function when(ms) { return '<bdo dir="ltr">' + dg(day(ms) + ' ' + hm(ms)) + '</bdo>'; }
  var IC = { x: 'M6 6l12 12M18 6 6 18', lib: 'M4 5h16M4 12h16M4 19h10', set: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', plus: 'M12 5v14M5 12h14', bd: 'M4 5h16v11H4zM8 20l2-4M16 20l-2-4M7.500 12.500l3-3.500 2.500 2 3.500-3.500', pin: 'M9 4h6l-1 6 3.500 3.500h-11L10 10zM12 13.500V20', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', del: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5',
    cam: 'M4 8h4l1.500-2.500h5L16 8h4v11H4zM12 10a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400', rev: 'M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H9', dl: 'M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14', fl: 'M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01', fc: 'M4 5h15v14H4zM8 12l3 3 5-6', out: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6' };
  function ic(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + IC[k] + '"/></svg>'; }
  function ib(a, k, l, x) { return '<button type="button" class="ib" data-a="' + a + '" aria-label="' + e(l) + '" title="' + e(l) + '"' + (x || '') + '>' + ic(k) + '</button>'; }
  function tb(a, l, k, x) { return '<button type="button" class="tb" data-a="' + a + '"' + (x || '') + '>' + (k ? ic(k) : '') + '<span>' + e(l) + '</span></button>'; }
  function link(h, l, k) { return '<a class="tb" href="' + h + '"' + (PAD.market ? ' target="_blank" rel="noopener"' : '') + '>' + (k ? ic(k) : '') + '<span>' + e(l) + '</span></a>'; }          /* from the live market in a tab of its own: the chart stays */
  function say(m, act, fn) {
    var o = d.querySelector('.ekpn-t'); if (o) o.remove(); var b = d.createElement('div'); b.className = 'ekpn-t'; b.setAttribute('role', 'status'); b.dir = PAD.rtl() ? 'rtl' : 'ltr'; b.innerHTML = '<span>' + e(m) + '</span>' + (act ? '<button type="button">' + e(act) + '</button>' : '');
    over().appendChild(b); if (act) b.querySelector('button').onclick = function () { b.remove(); fn(); }; setTimeout(function () { b.remove(); }, act ? 9000 : 3500);
  }
  function over() { var f = d.fullscreenElement; return f && !/^(CANVAS|VIDEO|IMG|IFRAME)$/.test(f.tagName) ? f : d.body; }
  /* on a laptop's live market the pad is a column beside the chart, as in TradingView, so the price scale is never covered; elsewhere a sheet over the page */
  function dock() { return PAD.market && w.innerWidth >= 900 ? d.querySelector('#pro .pm-body') : null; }
  function host() { return dock() || over(); }
  function seat() { if (!B) return; var h = host(); if (B.parentNode !== h) { var f = d.activeElement, in1 = f && B.contains(f) ? f : null; h.appendChild(B); if (in1) in1.focus({ preventScroll: true }); } var k = !!dock(); B.classList.toggle('dk', k); B.setAttribute('role', k ? 'complementary' : 'dialog'); size(); }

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
  var B = null, back = null, ED = null, CX = {}, timer = 0, err = '', setOpen = 0, Q = '', BIN = 0, LN = 6, hooked = 0;
  function blank() { CX = ctx(); ED = { id: null, st: Object.assign({}, CX), x: '', g: '', n: 0 }; err = S.works ? '' : 'off'; }
  function chips(n, act) {
    var o = [], a = act ? ' <u aria-hidden="true">×</u>' : '';
    function one(k, l, v, ltr) {
      var s = '<small>' + e(l) + '</small><b translate="no"' + (ltr ? ' dir="ltr"' : ' dir="auto"') + '>' + e(v) + '</b>';
      o.push(act ? '<button type="button" class="ch" data-a="cut" data-v="' + k + '">' + s + a + '</button>' : k === 'p' ? '<a class="ch" href="' + e(n.p) + '">' + s + '</a>' : k === 'y' && PAD.market ? '<button type="button" class="ch" data-a="go" data-v="' + e(n.id) + '" title="' + e(t('go')) + '">' + s + '</button>' : '<span class="ch">' + s + '</span>');
    }
    if (n.tr) one('tr', t('trade'), (n.tr.y ? n.tr.y + ' · ' : '') + t(n.tr.s < 0 ? 'short' : 'long')); if (n.y) one('y', t('coin'), (n.yl || n.y) + (n.f ? ' · ' + n.f : ''), !n.yl || !/[\u0600-\u06ff]/.test(n.yl)); if (n.p && !(PAD.market && n.p === PAD.path)) one('p', t('page'), n.pt || n.p); if (n.px && !act) one('px', t('when'), String(n.px), 1);
    return o.join('');
  }
  /* the first line with words in it is the title; the lines under it, a few of them, are the body, with their boxes still tickable */
  function title(n) { var a = n.x.split('\n'), i = 0; while (i < a.length && !a[i].trim()) i++; return { i: i, a: a, h: flat(a[i] || '').trim().slice(0, 140) }; }
  function body(T) { var o = [], left = 300, i; for (i = T.i + 1; i < T.a.length && left > 0; i++) if (T.a[i].trim()) { o.push(md(T.a[i].slice(0, left), i)); left -= T.a[i].length + 20; } return o.join('\n'); }
  function pics(id) { return P.all().filter(function (r) { return r.k === 'p' && r.n === id; }).sort(function (a, b) { return a.c - b.c; }); }
  function strip(id, BD, PC, x) {
    return BD.filter(function (b) { return b.n === id; }).map(function (b) { return '<span class="bw"><button type="button" class="bo" data-a="' + (x ? 'bopen' : 'edit') + '" data-v="' + e(x ? b.id : id) + '" aria-label="' + e(t('bdo')) + '"><canvas width="192" height="120" data-t="' + e(b.id) + '"></canvas></button>' + (x ? '<button type="button" class="bx" data-a="bdel" data-v="' + e(b.id) + '" aria-label="' + e(t('bdx')) + '">×</button>' : '') + '</span>'; }).join('') +
      PC.filter(function (r) { return r.n === id; }).map(function (r) { return '<span class="bw"><button type="button" class="bo" data-a="pic" data-v="' + e(r.id) + '" aria-label="' + e(t('poz') + ' ' + r.m) + '"><img src="' + e(r.s) + '" alt=""></button>' + (x ? '<button type="button" class="bx" data-a="pdel" data-v="' + e(r.id) + '" aria-label="' + e(t('pox')) + '">×</button>' : '') + '</span>'; }).join('');
  }
  function item(n, BD, PC, z) {
    var T = title(n), g = tagsOf(n), v = ' data-v="' + e(n.id) + '"', m = body(T), s = strip(n.id, BD, PC);
    var word = '<b dir="auto" translate="no">' + (T.h ? (/^\s*[-*] \[( |x|X)\]/.test(T.a[T.i]) ? md(T.a[T.i].slice(0, 150), T.i) : e(T.h)) : '<i>' + e(t('empty')) + '</i>') + '</b>' + (m ? '<span dir="auto" translate="no">' + m + '</span>' : '');
    return '<li' + (n.n && !z ? ' class="pin"' : '') + '>' + (z ? '<div class="in">' + word + '</div>' : '<button type="button" class="in" data-a="edit"' + v + '>' + word + '</button>') + (s && !z ? '<div class="ths">' + s + '</div>' : '') +
      '<p class="mt">' + when(z ? n.z : n.u) + (g.length ? ' <em translate="no">' + g.map(function (x) { return '#' + e(x); }).join(' ') + '</em>' : '') + '</p><div class="ft"><div class="chs">' + chips(n) + '</div><div class="ac">' + (z ? tb('zb', t('back'), 'rev', v) + ib('zx', 'del', t('ever'), v) : ib('pin', 'pin', t(n.n ? 'unpin' : 'pin'), v + ' aria-pressed="' + !!n.n + '"') + ib('copy', 'copy', t('copy'), v) + ib('del', 'del', t('del'), v)) + '</div></div></li>';
  }
  function near() {
    var z = S.size(); if (z.part < 0.75 && err !== 'full') return ''; var o = S.notes().filter(function (n) { return !n.n && (!ED || n.id !== ED.id); }).sort(function (a, b) { return a.u - b.u; }).slice(0, 3); if (!o.length) return '';
    return '<div class="wn" role="note"><p>' + e(t('near')) + '</p>' + o.map(function (n) { return '<div><span dir="auto" translate="no">' + e(title(n).h || '#') + '</span>' + ib('del', 'del', t('del'), ' data-v="' + e(n.id) + '"') + '</div>'; }).join('') + '<div class="rw">' + tb('ej', t('ej')) + '</div></div>';
  }
  /* the order the visitor chose; pinned ones stay on top of their group */
  function order(A, by) { return A.slice().sort(function (a, b) { return (b.n || 0) - (a.n || 0) || (by === 'c' ? b.c - a.c : by === 'o' ? a.c - b.c : 0) || b.u - a.u || (a.id < b.id ? 1 : -1); }); }
  function groups(A, by, max, BD, PC) {
    var o = '', left = max; A = order(A, by); if (by !== 'y') return '<ul>' + A.slice(0, max).map(function (n) { return item(n, BD, PC); }).join('') + '</ul>';
    count(A, function (n) { return [n.y || ' ']; }).forEach(function (g) { if (left <= 0) return; var G = A.filter(function (n) { return (n.y || ' ') === g[0]; }); o += '<h4><bdi translate="no">' + e(g[0] === ' ' ? t('noy') : G[0].yl || g[0]) + '</bdi> <small>' + dg(g[1]) + '</small></h4><ul>' + G.slice(0, left).map(function (n) { return item(n, BD, PC); }).join('') + '</ul>'; left -= G.length; }); return o;
  }
  function sorts(by) { return '<select class="so" data-f="sort" aria-label="' + e(t('srt')) + '" title="' + e(t('srt')) + '">' + ['u', 'c', 'o', 'y'].map(function (k) { return '<option value="' + k + '"' + (k === by ? ' selected' : '') + '>' + e(t('s' + k)) + '</option>'; }).join('') + '</select>'; }
  /* the bin: each deleted note with what went with it, then boards and pictures deleted by themselves */
  function binList() {
    var N = S.trash(), Z = N.filter(function (r) { return r.k === 'n'; }), id = {}, one = N.concat(P.trash()).filter(function (r) { return r.k !== 'n'; }), nm = {}; Z.forEach(function (n) { id[n.id] = 1; }); S.notes().forEach(function (n) { nm[n.id] = title(n).h; });
    one = one.filter(function (r) { return !id[r.n]; }); return { n: Z.length + one.length, html: function () {
      return '<p class="em">' + e(t('binw')) + '</p>' + (Z.length + one.length ? '<ul>' + Z.map(function (n) { return item(n, [], [], 1); }).join('') + one.map(function (r) {
        return '<li><div class="ths"><span class="bw"><span class="bo">' + (r.k === 'b' ? '<canvas width="192" height="120" data-t="' + e(r.id) + '"></canvas>' : '<img src="' + e(r.s) + '" alt="">') + '</span></span><p class="mt"><b dir="auto">' + e(t(r.k === 'b' ? 'bd' : 'pic1')) + (nm[r.n] ? ' · <bdi translate="no">' + e(nm[r.n]) + '</bdi>' : '') + '</b><br>' + when(r.z) + '</p></div><div class="ft"><div class="chs"></div><div class="ac">' + tb('zb', t('back'), 'rev', ' data-v="' + e(r.id) + '"') + ib('zx', 'del', t('ever'), ' data-v="' + e(r.id) + '"') + '</div></div></li>';
      }).join('') + '</ul><div class="rw">' + tb('zall', t('evall'), 'del') + '</div>' : '<p class="em">' + e(t('bin0')) + '</p>'); } };
  }
  function paintList() {
    if (!B) return; var A = S.notes(), BD = S.boards(), PC = P.all(), O = A.filter(function (n) { return n.id !== ED.id; }), X = split(O, CX), isLib = !!d.getElementById('pn'), by = S.head().s, h = near(), Z = binList(), R, yl = CX.yl || CX.y, f = B.querySelector('.fd');
    f.hidden = !A.length && !Z.n; f.querySelector('.sg').hidden = isLib || (!Z.n && !BIN); f.querySelector('.fr').hidden = !!BIN || (O.length < 2 && !Q); [].forEach.call(f.querySelectorAll('.sg button'), function (b) { var z = b.getAttribute('data-v') === 'z'; b.setAttribute('aria-pressed', z === !!BIN); b.querySelector('u').textContent = dg(z ? Z.n : A.length); });
    if (BIN) h += Z.html();
    else if (plain(Q).trim()) { R = find(O, { q: Q }); h += '<h3>' + e(t('hits')) + ' <small>' + dg(R.length) + '</small></h3>' + (R.length ? groups(R, by, LN + 14, BD, PC) + (R.length > LN + 14 ? '<div class="rw">' + tb('pmore', t('more')) + '</div>' : '') : '<p class="em">' + e(t('nohit')) + '</p>'); }
    else {
      if (X.here.length) h += '<h3>' + (CX.y && !CX.tr ? ty('ony', yl) : e(t('here'))) + ' <small>' + dg(X.here.length) + '</small></h3>' + groups(X.here, by === 'y' ? 'u' : by, 30, BD, PC); else if (A.length && PAD.market && CX.y) h += '<p class="em">' + ty('nony', yl) + '</p>';
      if (X.rest.length && !isLib) h += '<h3>' + e(t('rest')) + ' <small>' + dg(X.rest.length) + '</small></h3>' + groups(X.rest, by, LN, BD, PC) + (X.rest.length > LN ? '<div class="rw">' + tb('pmore', t('more')) + '</div>' : '');
      if (!A.length && !ED.id) h += '<p class="em">' + e(t('none')) + '</p>';
    }
    if (!isLib) h += '<div class="rw">' + link('/notes/', t('lib'), 'lib') + '</div>'; B.querySelector('.ls').innerHTML = h; thumbs(B);
  }
  function paintBoards() { if (!B) return; B.querySelector('.bds').innerHTML = ED.id ? strip(ED.id, S.boards(), P.all(), 1) : ''; thumbs(B); }
  function paintStamp() { if (B) { var c = chips(ED.st, 1); B.querySelector('.st').innerHTML = c ? '<div class="chs" role="group" aria-label="' + e(t('stamp')) + '" title="' + e(t('stamp')) + '">' + c + '</div>' : ''; } }
  /* the line that says when this very text was last written to the browser */
  function state(k) { if (!B) return; var s = B.querySelector('.ok'), r = B.querySelector('.er'), m = err === 'big' ? 'toobig' : err || (ED.x.length >= TXT ? 'toobig' : ''); if (!k && !m && ED.id && !ED.dirty && ED.at) k = 'saved'; s.innerHTML = k === 'saved' ? e(t(k)) + ' · <bdo dir="ltr">' + dg((Date.now() - ED.at > DAY / 2 ? day(ED.at) + ' ' : '') + hm(ED.at)) + '</bdo>' : k ? e(t(k)) : ''; s.classList.toggle('on', k === 'saved'); r.hidden = !m; r.textContent = m ? t(m) : ''; }
  function tools() { if (!B) return; var b = B.querySelector('[data-a="epin"]'), has = !!ED.id; b.setAttribute('aria-pressed', !!ED.n); b.setAttribute('aria-label', t(ED.n ? 'unpin' : 'pin')); b.title = t(ED.n ? 'unpin' : 'pin'); B.querySelector('[data-a="edel"]').disabled = !has; B.querySelector('[data-a="new"]').hidden = !has; B.querySelector('[data-a="rev"]').hidden = !ED.was || ED.was === ED.x; }
  function signed() { try { return !!(w.EKSync ? w.EKSync.state() : LS.getItem('ek_sync')); } catch (x) { return false; } }
  function fileBtn() { return '<label class="tb"><span>' + e(t('im')) + '</span><input type="file" class="fi" accept=".json,.md,.markdown,.txt,application/json,text/markdown,text/plain"></label>'; }
  function paint() {
    if (!B) return; var r = PAD.rtl(), o = S.head(), a = d.activeElement, keep = a && B.contains(a) && /^(TEXTAREA|INPUT)$/.test(a.tagName) ? a.className : '', sel = keep && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null, lb = L() === 'ckb' ? 'ckb' : L();
    B.className = 'ekpn ' + (r ? 'r' : 'l') + (d.querySelector('#pro.pm-fs') ? ' fs' : '') + (dock() ? ' dk' : ''); B.dir = r ? 'rtl' : 'ltr'; B.lang = lb; B.setAttribute('aria-label', t('pad'));
    function f(k, x) { return '<button type="button" class="ib f" data-a="f" data-v="' + k + '" aria-label="' + e(t('f' + k)) + '" title="' + e(t('f' + k)) + (k === 'b' ? ' (Ctrl+B)' : k === 'i' ? ' (Ctrl+I)' : '') + '">' + x + '</button>'; }
    B.innerHTML = '<div class="hd"><h2>' + e(t('pad')) + '</h2><span class="ok" role="status"></span>' + ib('set', 'set', t('set'), ' aria-expanded="' + !!setOpen + '"') + ib('close', 'x', t('close')) + '</div><div class="bd"><p class="wy">' + e(t(signed() ? 'whya' : 'why')) + '</p>' +
      (setOpen ? '<div class="se">' + (PAD.market ? '' : '<div class="sg" role="group" aria-label="' + e(t('place')) + '">' + [['t', 'ht'], ['m', 'hm'], ['b', 'hb'], ['o', 'ho']].map(function (x) { var on = x[0] === 'o' ? o.off : !o.off && o.y === x[0]; return '<button type="button" data-a="place" data-v="' + x[0] + '" aria-pressed="' + !!on + '">' + e(t(x[1])) + '</button>'; }).join('') + '</div>') + '<p>' + e(t('hk')) + '</p><div class="rw">' + tb('ej', t('ej')) + tb('em', t('em')) + fileBtn() + '</div><p class="rs" role="status"></p><p class="er2" role="alert" hidden></p></div>' : '') +
      '<div class="ed"><div class="st"></div><div class="bx1"><div class="fm" role="toolbar" aria-label="' + e(t('fmt')) + '">' + f('b', '<b>B</b>') + f('i', '<i>I</i>') + f('h', '<b>H</b>') + f('l', ic('fl')) + f('c', ic('fc')) + '</div><textarea class="tx" rows="5" maxlength="' + TXT + '" dir="auto" translate="no" aria-label="' + e(t('fresh')) + '" placeholder="' + e(t('ph')) + '"></textarea></div><div class="bds"></div><input class="tg" type="text" maxlength="200" dir="auto" autocomplete="off" autocapitalize="off" list="ekpn-tl" aria-label="' + e(t('tags')) + '" placeholder="' + e(t('tph')) + '"><datalist id="ekpn-tl"></datalist>' +
      '<p class="er" role="alert" hidden></p><div class="tl">' + ib('rev', 'rev', t('rev'), ' hidden') + ib('epin', 'pin', t('pin')) + ib('ecopy', 'copy', t('copy')) + ib('edel', 'del', t('del')) + '</div><div class="rw">' + (PAD.market ? tb('shot', t('shot'), 'cam') : '') + tb('board', t('bd'), 'bd') + link('/board/', t('big'), 'out') + '</div><div class="rw">' + tb('new', t('fresh'), 'plus') + '</div></div>' +
      '<div class="fd"><div class="sg" role="group">' + [['n', 'notes'], ['z', 'bin']].map(function (x) { return '<button type="button" data-a="tab" data-v="' + x[0] + '">' + e(t(x[1])) + ' <u></u></button>'; }).join('') + '</div><div class="fr"><input type="search" class="qs" dir="auto" autocomplete="off" aria-label="' + e(t('q')) + '" placeholder="' + e(t('qs')) + '">' + sorts(o.s) + '</div></div><div class="ls"></div></div>';
    B.querySelector('.tx').value = ED.x; B.querySelector('.tg').value = ED.g; B.querySelector('.qs').value = Q; B.querySelector('datalist').innerHTML = count(S.notes(), tagsOf).slice(0, 40).map(function (x) { return '<option value="' + e(x[0]) + '">'; }).join('');
    paintStamp(); paintBoards(); paintList(); tools(); state(); size(); if (keep) { var q = B.querySelector('.' + keep.split(' ')[0]); if (q) { q.focus({ preventScroll: true }); if (sel) try { q.setSelectionRange(sel[0], sel[1]); } catch (x) { } } }
  }
  /* the sheet begins under the site's header, so the logo is never covered (on phones it comes from the bottom) */
  function size() { if (!B) return; var y = 0; ['#ekh', '#pro .pm-mlogo', '#pro .pm-top'].forEach(function (q) { var x = d.querySelector(q), r = x && x.getBoundingClientRect(); if (r && r.height && r.top > -8 && r.top < 90 && r.bottom < 160) y = Math.max(y, r.bottom); }); B.style.setProperty('--pt', Math.round(y) + 'px'); }

  /* ---- writing and saving */
  function fields() { if (!B) return; ED.x = B.querySelector('.tx').value; ED.g = B.querySelector('.tg').value; }
  function cur() { return { id: ED.id, k: 'n', c: ED.c || Date.now(), u: Date.now(), x: ED.x, g: ED.g.split(/[\s,،#]+/), n: ED.n, px: ED.px, p: ED.st.p, pt: ED.st.pt, y: ED.st.y, yl: ED.st.yl, f: ED.st.f, tr: ED.st.tr }; }
  function hasMore(id) { return S.boards().some(function (b) { return b.n === id; }) || pics(id).length > 0; }
  function save(force) {
    clearTimeout(timer); timer = 0; if (!ED || !ED.dirty) return true; fields();
    if (!force && !ED.x.trim() && !ED.id) return true;
    if (!ED.id) { ED.id = uid('n'); ED.c = Date.now(); keepAsk(); }
    /* another tab or device wrote this note after it was opened here: its text stays too, as a note of its own */
    var q = ED.base ? S.one(ED.id) : null, r, n; if (q && q.u > ED.base.u && q.x !== ED.base.x && q.x !== ED.x && q.x.trim()) { q = Object.assign({}, q, { id: uid('n') }); delete q.n; if (S.put(q) === 'ok') say(t('both')); }
    n = note(cur()); r = S.put(n); err = r === 'ok' ? '' : r === 'big' || r === 'off' ? r : 'full'; if (r === 'ok') { ED.dirty = 0; ED.base = S.one(ED.id) || n; ED.at = Date.now(); if (ED.x.trim()) ED.full = ED.base; } state(r === 'ok' ? 'saved' : ''); tools(); if (r !== 'ok') paintList(); changed(); return r === 'ok';
  }
  /* Chrome drops a site's storage last when asked to; no other browser is asked, since they put a question to the visitor */
  function keepAsk() { try { if (w.chrome && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () { }); } catch (x) { } }
  function typed() { fields(); if (!ED.id && !ED.touched) { ED.touched = 1; if (!ED.cut) { var c = ctx(); CX = c; ED.st = Object.assign({}, c); paintStamp(); } } ED.dirty = 1; ED.warned = 0; if (!err) state('saving'); B.querySelector('[data-a="rev"]').hidden = !ED.was || ED.was === ED.x; clearTimeout(timer); timer = setTimeout(save, 400); }
  /* text that could not be saved is not let go at the first press: the message says why, a second press leaves */
  function held() { save(); if (!(ED && ED.dirty && err && ED.x.trim()) || ED.warned) return false; ED.warned = 1; state(); var r = B.querySelector('.er'); if (r.scrollIntoView) r.scrollIntoView({ block: 'nearest' }); return true; }
  /* leaving a note: what is typed is saved; a note emptied on purpose goes to the bin with the words it last had */
  function leave() {
    save(); if (!ED || !ED.id || err || ED.x.trim() || hasMore(ED.id)) return; var f = ED.full, id = ED.id; if (!f) { S.del([id]); changed(); return; }
    S.put(Object.assign({}, f, { u: Date.now() })); S.del([id]); changed(); say(t('gone'), t('undo'), function () { S.put(f); if (B) paintList(); changed(); });
  }
  function load(n) { ED = { id: n.id, c: n.c, x: n.x, g: n.g.join(' '), n: n.n || 0, px: n.px, st: { p: n.p, pt: n.pt, y: n.y, yl: n.yl, f: n.f, tr: n.tr }, full: n, base: n, was: n.x, at: n.u, touched: 1 }; paint(); }
  function edit(id) { var n = S.notes().filter(function (x) { return x.id === id; })[0]; if (!n) { paintList(); return; } if (held()) return; leave(); err = ''; BIN = 0; load(n); B.querySelector('.bd').scrollTop = 0; B.querySelector('.tx').focus(); }
  function changed() { PAD.paint(); if (LIB) LIB(); }
  /* a note goes to the bin with its boards and pictures, and comes back with them */
  function family(id) { return { s: S.all().filter(function (r) { return r.id === id || (r.k === 'b' && r.n === id); }), p: pics(id) }; }
  function ids(A) { return A.map(function (r) { return r.id; }); }
  function remove(id) {
    if (ED && ED.id === id) save(); var R = family(id); if (!R.s.length) return; S.del(ids(R.s)); P.del(ids(R.p));
    if (ED && ED.id === id) { clearTimeout(timer); blank(); paint(); } else if (ED && ED.dirty) { save(); if (B) paintList(); } else if (B) paintList(); changed();
    say(t('gone'), t('undo'), function () { var bad = S.putAll(R.s) + P.putAll(R.p); if (bad) { err = 'full'; state(); } if (B) { paintBoards(); paintList(); } changed(); });
  }
  function trashed(id) { return S.trash().concat(P.trash()).filter(function (r) { return r.id === id; })[0]; }
  function live(r) { var o = Object.assign({}, r); delete o.z; o.u = Date.now(); return o; }
  function restore(id) {
    var r = trashed(id), bad; if (!r) { paintList(); return; } var Z = r.k === 'n' ? S.trash().filter(function (x) { return x.id === id || (x.n === id && Math.abs(x.z - r.z) < 3000); }) : r.k === 'b' ? [r] : [], Y = r.k === 'n' ? P.trash().filter(function (x) { return x.n === id && Math.abs(x.z - r.z) < 3000; }) : r.k === 'p' ? [r] : [];
    bad = S.putAll(Z.map(live)) + P.putAll(Y.map(live)); Z.forEach(function (x) { if (x.k === 'b' && w.EKBOARD) w.EKBOARD.back(x.id); }); if (bad) { err = 'full'; if (B) state(); } else say(t('came')); if (B) { paintBoards(); paintList(); } changed();
  }
  function purge(id) { function f(r) { return !id || r.id === id || r.n === id; } var a = S.trash().filter(f), b = P.trash().filter(f); S.purge(ids(a)); P.purge(ids(b)); full(ids(b), null); if (B) paintList(); changed(); }
  /* for good only at a second press within four seconds */
  function sure(b, fn) { if (b.getAttribute('data-s')) { fn(); return; } b.setAttribute('data-s', 1); var h = b.innerHTML, c = b.className; b.className = 'tb sr'; b.innerHTML = '<span>' + e(t('sure')) + '</span>'; setTimeout(function () { b.removeAttribute('data-s'); b.className = c; b.innerHTML = h; }, 4000); }
  function pin(id) { var n = S.one(id); if (!n) return; if (n.n) delete n.n; else n.n = 1; n.u++; if (ED && ED.id === id) { ED.n = n.n || 0; tools(); } if (S.put(n) !== 'ok') { err = 'full'; state(); } if (B) paintList(); changed(); }
  /* a box ticked on a card: only that line of the text changes */
  function tick(id, i) {
    var n = S.one(id), a = n && n.x.split('\n'); if (!a || a[i] == null) return; a[i] = a[i].replace(/^(\s*[-*] \[)( |x|X)\]/, function (_, h, c) { return h + (c === ' ' ? 'x' : ' ') + ']'; }); n.x = a.join('\n'); n.u = Date.now(); if (S.put(n) !== 'ok') { err = 'full'; if (B) state(); } if (B) paintList(); changed();
  }
  function copy(s) {
    function done(ok) { say(t(ok ? 'copied' : 'nocopy')); }
    function hand() { var a = d.createElement('textarea'), f = d.activeElement, ok = false; a.value = s; a.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; (B || d.body).appendChild(a); a.select(); try { ok = d.execCommand('copy'); } catch (x) { } a.remove(); if (f && f.focus) f.focus(); done(ok); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(function () { done(1); }, hand); else hand();
  }
  function down(name, type, s) { var u = type ? URL.createObjectURL(new Blob([s], { type: type + ';charset=utf-8' })) : s, a = d.createElement('a'); a.href = u; a.download = name; d.body.appendChild(a); a.click(); a.remove(); if (type) setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  function out(k) { save(); var n = 'entekhab-notes-' + new Date().toISOString().slice(0, 10); if (k === 'md') down(n + '.md', 'text/markdown', toMD(S.notes(), S.boards())); else down(n + '.json', 'application/json', toJSON(S.notes(), S.boards(), P.all())); }

  /* ---- the text's looks: marks around the chosen words or before the chosen lines, typed the way a hand would, so Ctrl+Z takes them back */
  function type(a, from, to, s) { a.focus(); a.setSelectionRange(from, to); var ok = false; try { ok = d.execCommand(s ? 'insertText' : 'delete', false, s); } catch (x) { } if (!ok) { a.value = a.value.slice(0, from) + s + a.value.slice(to); a.setSelectionRange(from + s.length, from + s.length); } typed(); }
  function look(k) {
    var a = B.querySelector('.tx'), v = a.value, f = a.selectionStart, g = a.selectionEnd, s = v.slice(f, g), m = k === 'b' ? '**' : '*', n = m.length;
    if (k === 'b' || k === 'i') {
      if (v.slice(f - n, f) === m && v.slice(g, g + n) === m && !(k === 'i' && v.slice(f - 2, f) === '**' && v.slice(f - 3, f) !== '***')) { type(a, f - n, g + n, s); a.setSelectionRange(f - n, g - n); return; }
      var h = /^\s*/.exec(s)[0].length, z = /\s*$/.exec(s)[0].length; if (h === s.length) z = 0; f += h; g -= z; s = v.slice(f, g); type(a, f, g, m + s + m); a.setSelectionRange(f + n, f + n + s.length); return;
    }
    var i = v.lastIndexOf('\n', f - 1) + 1, j = v.indexOf('\n', g); if (j < 0) j = v.length; var A = v.slice(i, j).split('\n'), re = k === 'h' ? /^#{1,3} / : k === 'c' ? /^\s*[-*] \[( |x|X)\] ?/ : /^\s*[-*] (?!\[( |x|X)\])/, all = A.every(function (l) { return re.test(l); });
    s = A.map(function (l) { return all ? l.replace(re, '') : (k === 'h' ? '# ' : k === 'c' ? '- [ ] ' : '- ') + l.replace(/^\s*(#{1,3} |[-*] (\[( |x|X)\] ?)?)/, ''); }).join('\n'); type(a, i, j, s); a.setSelectionRange(A.length > 1 ? i : i + s.length, i + s.length);
  }
  /* Enter inside a list goes on with the list; on an empty line of it, it ends */
  function enter(ev) {
    var a = ev.target, v = a.value, f = a.selectionStart; if (f !== a.selectionEnd) return; var i = v.lastIndexOf('\n', f - 1) + 1, m = /^\s*[-*] (\[( |x|X)\] )?/.exec(v.slice(i, f)); if (!m) return; ev.preventDefault();
    if (m[0].length === f - i && !v.slice(f).split('\n')[0].trim()) type(a, i, f, ''); else type(a, f, f, '\n' + m[0].replace(/\[(x|X)\]/, '[ ]'));
  }

  /* ---- pictures of the chart: a small one in the note (it travels with the account), the full one in this browser's IndexedDB */
  function idb(fn) { try { var q = w.indexedDB.open('ek_pad_pics', 1); q.onupgradeneeded = function () { q.result.createObjectStore('p'); }; q.onsuccess = function () { try { fn(q.result.transaction('p', 'readwrite').objectStore('p')); } catch (x) { fn(null); } var b = q.result; setTimeout(function () { b.close(); }, 3000); }; q.onerror = function () { fn(null); }; } catch (x) { fn(null); } }
  function full(id, s, got) { if (Array.isArray(id) && !id.length) return; idb(function (o) { if (!o) { if (got) got(null); return; } if (Array.isArray(id)) id.forEach(function (i) { o.delete(i); }); else if (got) { var q = o.get(id); q.onsuccess = function () { got(typeof q.result === 'string' && /^data:image\/(webp|jpeg|png);base64,/.test(q.result) ? q.result : null); }; q.onerror = function () { got(null); }; } else o.put(s, id); }); }
  /* full pictures whose note is gone for good make room */
  function sweep() { idb(function (o) { if (!o || !o.getAllKeys) return; var q = o.getAllKeys(); q.onsuccess = function () { var m = {}; P.every().forEach(function (r) { if (r.k === 'p') m[r.id] = 1; }); (q.result || []).forEach(function (k) { if (!m[k]) o.delete(k); }); }; }); }
  function shot() {
    var A = w.PRO && w.PRO.app, c = A && A.active(), cv = null, lk; if (!c || !c.chart) return; if (c.blind) { say(t('pbl')); return; } if (ED.id && pics(ED.id).length >= PPER) { say(t('pper')); return; } if (P.all().length >= PICS) { say(t('pmax')); return; }
    try { lk = A.st().look || {}; w.PRO._noPos = !lk.tSnap; if (c.drawer) c.drawer.update(); cv = c.chart.takeScreenshot(true); } catch (x) { } w.PRO._noPos = false; try { if (c.drawer) c.drawer.update(); } catch (x) { }
    var name = (w.PRO.pair ? w.PRO.pair(c.cfg.sym) : c.cfg.sym) + ' · ' + (A.tfLabel ? A.tfLabel(c.cfg.tf) : c.cfg.tf), at = Date.now(), r = null;
    function draw(W0, q, type) {
      var k = Math.min(1, W0 / cv.width), W1 = Math.round(cv.width * k), H1 = Math.round(cv.height * k), hd = W1 > 600 ? 30 : 18, o = d.createElement('canvas'), g; o.width = W1; o.height = H1 + hd; g = o.getContext('2d'); g.fillStyle = '#0b0b0c'; g.fillRect(0, 0, W1, H1 + hd); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, hd, W1, H1);
      g.textBaseline = 'middle'; g.fillStyle = '#f7931a'; g.direction = 'ltr'; g.font = '700 ' + (hd > 20 ? 15 : 11) + 'px Vazirmatn, Tahoma, sans-serif'; g.fillText('\u2066' + name + '\u2069 · ' + new Date(at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC', 8, hd / 2); return o.toDataURL(type, q);
    }
    if (!cv || !cv.width || !cv.height) { say(t('pbad')); return; }
    try { [[440, 0.6], [400, 0.45], [360, 0.35], [300, 0.3], [220, 0.25]].some(function (x) { return ['image/webp', 'image/jpeg'].some(function (m) { var s = draw(x[0], x[1], m); if (s.indexOf('data:' + m) === 0 && s.length <= PMAX) r = s; return r; }); }); } catch (x) { r = null; } if (!r) { say(t('pbad')); return; }
    if (!ED.id) { ED.dirty = 1; if (!save(1)) return; } var p = { id: uid('p'), k: 'p', n: ED.id, c: at, u: at, s: r, m: name }, a = P.put(p); if (a !== 'ok') { say(t(a === 'off' ? 'off' : 'pmax')); return; }
    try { var big = draw(1280, 0.85, 'image/webp'); full(p.id, big.indexOf('data:image/webp') === 0 ? big : draw(1280, 0.85, 'image/jpeg')); } catch (x) { } ED.touched = 1; state('saved'); tools(); paintBoards(); changed();
  }
  function view(id) {
    var r = P.one(id), o = d.createElement('div'), f = d.activeElement, src, pr = PAD.rtl(); if (!r) return; src = r.s; o.className = 'ekpn ekpn-v'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', t('pic1')); o.dir = pr ? 'rtl' : 'ltr';
    o.innerHTML = '<div class="vb"><div class="hd"><h2><bdi dir="ltr" translate="no">' + e(r.m) + '</bdi> <small>' + when(r.c) + '</small></h2><a class="ib" data-d role="button" tabindex="0" aria-label="' + e(t('pdl')) + '" title="' + e(t('pdl')) + '">' + ic('dl') + '</a>' + ib('vx', 'x', t('close')) + '</div><img alt="' + e(t('pic1') + ' ' + r.m) + '"><p class="em" hidden>' + e(t('psm')) + '</p></div>'; var im = o.querySelector('img'), dl = o.querySelector('[data-d]'); im.src = src;
    function set(s) { src = s || r.s; im.src = src; o.querySelector('.em').hidden = !!s; } function shut() { o.remove(); if (f && f.isConnected) f.focus(); } full(id, null, set);
    function get() { down('entekhab-' + r.m.replace(/[^A-Za-z0-9]+/g, '_') + '-' + new Date(r.c).toISOString().slice(0, 10) + '.' + (/webp/.test(src.slice(0, 16)) ? 'webp' : /png/.test(src.slice(0, 16)) ? 'png' : 'jpg'), '', src); }
    o.addEventListener('click', function (ev) { if (ev.target === o || ev.target.closest('[data-a="vx"]')) shut(); else if (ev.target.closest('[data-d]')) get(); }); o.addEventListener('keydown', function (ev) { ev.stopPropagation(); var q = d.activeElement === dl; if (ev.key === 'Escape') { ev.preventDefault(); shut(); } else if (ev.key === 'Tab') { ev.preventDefault(); (q ? o.querySelector('[data-a="vx"]') : dl).focus(); } else if (q && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); get(); } });
    over().appendChild(o); o.querySelector('[data-a="vx"]').focus();
  }
  function dropPic(id) { var r = P.one(id); if (!r) return; P.del([id]); paintBoards(); paintList(); changed(); say(t('pgone'), t('undo'), function () { P.put(r); if (B) { paintBoards(); paintList(); } changed(); }); }

  /* ---- whiteboards */
  var bw = null;
  function boardJs(fn, no) {
    if (w.EKBOARD) { fn(); return; } if (bw) { bw.push([fn, no]); return; } bw = [[fn, no]]; var s = d.createElement('script'); s.src = '/assets/pad/board.js?v=' + PAD.v;
    s.onload = function () { var q = bw; bw = null; q.forEach(function (x) { if (w.EKBOARD) x[0](); }); }; s.onerror = function () { var q = bw; bw = null; s.remove(); q.forEach(function (x) { if (x[1]) x[1](); }); }; d.body.appendChild(s);
  }
  function thumbs(box) { var c = box.querySelectorAll('canvas[data-t]'); if (!c.length) return; boardJs(function () { var m = {}; S.every().forEach(function (b) { if (b.k === 'b') m[b.id] = b; }); [].forEach.call(c, function (x) { var b = m[x.getAttribute('data-t')]; if (b && x.isConnected) w.EKBOARD.thumb(x, b.s); }); }); }
  function openBoard(id) {
    save(); var all = S.boards(), b = all.filter(function (x) { return x.id === id; })[0], mine = all.filter(function (x) { return x.n === ED.id; }).length;
    if (!b && mine >= PER) { say(t('bper')); return; } if (!b && all.length >= BOARDS) { say(t('bmax')); return; }
    boardJs(function () {
      var bid = b ? b.id : uid('b'), made = b ? b.c : Date.now(), E = ED;
      var nt = E.x ? flat(E.x.split('\n')[0]).slice(0, 60) : '';
      w.EKBOARD.open({ id: bid, name: b ? '' : nt, n: E.id || undefined, u: b ? b.v || b.u : 0, shapes: b ? b.s : [], lang: L() === 'ar' ? 'en' : L(), rtl: L() === 'ar' ? false : PAD.rtl(), host: over(), fs: !!d.querySelector('#pro.pm-fs'), save: function (s, u) {
        if (!s.length) { S.del([bid]); changed(); return 'ok'; }
        if (!E.id) { E.dirty = 1; if (!save(1)) return err; } var r = S.put({ id: bid, k: 'b', n: E.id, c: made, u: u || Date.now(), s: s }); changed(); return { a: r, n: E.id };
      }, done: function () { paintBoards(); paintList(); tools(); var x = B && B.querySelector('[data-a="board"]'); if (x) x.focus(); } }).catch(function () { say(t('bdown')); });
    }, function () { say(t('bdown')); });
  }
  function dropBoard(id) { var b = S.boards().filter(function (x) { return x.id === id; })[0]; if (!b) return; S.del([id]); if (w.EKBOARD) w.EKBOARD.drop(id); paintBoards(); paintList(); changed(); say(t('bgone'), t('undo'), function () { S.put(b); if (w.EKBOARD) w.EKBOARD.back(id); if (B) { paintBoards(); paintList(); } changed(); }); }
  /* a note's symbol and timeframe, on the chart in front */
  function goSym(id) { var n = S.one(id), A = w.PRO && w.PRO.app, c = A && A.active(); if (!n || !n.y || !c || c.blind) return; A.applySym(n.y); if (n.f) { (A.st().sync.tf ? A.cells() : [A.active()]).forEach(function (x) { if (!x.blind) x.setTF(n.f); }); A.paintTop(); } }

  /* ---- buttons */
  function click(ev) {
    var k = ev.target.closest && ev.target.closest('.ck'), b; if (k && (b = k.closest('.in[data-v]'))) { tick(b.getAttribute('data-v'), +k.getAttribute('data-i')); return; }
    b = ev.target.closest && ev.target.closest('[data-a]'); if (!b || b.disabled) return; var a = b.getAttribute('data-a'), v = b.getAttribute('data-v');
    if (a === 'close') close(); else if (a === 'set') { fields(); setOpen = !setOpen; paint(); B.querySelector('[data-a="set"]').focus(); }
    else if (a === 'place') { S.setHead(v === 'o' ? { off: 1 } : { off: 0, y: v }); fields(); paint(); B.querySelector('[data-a="place"][data-v="' + v + '"]').focus(); PAD.paint(); }
    else if (a === 'cut') { fields(); ED.cut = 1; delete ED.st[v]; if (v === 'p') delete ED.st.pt; if (v === 'y') { delete ED.st.yl; delete ED.st.f; } paintStamp(); if (ED.id || ED.x.trim()) { ED.dirty = 1; save(); } B.querySelector('.tx').focus(); }
    else if (a === 'new') { if (held()) return; leave(); blank(); paint(); B.querySelector('.tx').focus(); } else if (a === 'edit') { if (!B) open({ id: v }); else edit(v); } else if (a === 'pin') pin(v);
    else if (a === 'copy') { var n = S.one(v); if (n) copy(n.x); } else if (a === 'del') remove(v); else if (a === 'epin') { ED.n = ED.n ? 0 : 1; if (ED.id) { ED.dirty = 1; save(); } tools(); }
    else if (a === 'ecopy') { fields(); if (ED.x) copy(ED.x); } else if (a === 'edel') { if (ED.id) { remove(ED.id); B.querySelector('.tx').focus(); } } else if (a === 'rev') { var x = B.querySelector('.tx'); type(x, 0, x.value.length, ED.was); tools(); }
    else if (a === 'f') look(v); else if (a === 'shot') shot(); else if (a === 'pic') view(v); else if (a === 'pdel') dropPic(v); else if (a === 'go') goSym(v);
    else if (a === 'board') openBoard(null); else if (a === 'bopen') openBoard(v); else if (a === 'bdel') dropBoard(v);
    else if (a === 'tab') { BIN = v === 'z' ? 1 : 0; paintList(); } else if (a === 'pmore') { LN += 20; paintList(); } else if (a === 'zb') restore(v); else if (a === 'zx') sure(b, function () { purge(v); }); else if (a === 'zall') sure(b, function () { purge(null); });
    else if (a === 'ej') out('json'); else if (a === 'em') out('md');
  }
  function keys(ev) {
    ev.stopPropagation(); var c = ev.ctrlKey || ev.metaKey, tx = ev.target.className === 'tx'; if (ev.key === 'Escape' && !ev.isComposing) { ev.preventDefault(); close(); return; }
    if (tx && c && !ev.altKey && !ev.shiftKey && (ev.code === 'KeyB' || ev.code === 'KeyI')) { ev.preventDefault(); look(ev.code === 'KeyB' ? 'b' : 'i'); return; } if (tx && ev.key === 'Enter' && !c && !ev.shiftKey && !ev.isComposing) { enter(ev); return; }
    if (ev.key !== 'Tab' || dock()) return;                                                       /* a column beside the chart is part of the page: Tab goes on */
    var f = [].filter.call(B.querySelectorAll('button,a[href],input,textarea,select'), function (x) { return !x.disabled && !x.hidden && !(x.closest && x.closest('[hidden]')); }); if (!f.length) return;
    if (ev.shiftKey && d.activeElement === f[0]) { ev.preventDefault(); f[f.length - 1].focus(); } else if (!ev.shiftKey && d.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
  }
  /* another symbol, timeframe or chart: its notes come up, and a note not begun yet is tied to it */
  function follow() { if (!B) return; var c = ctx(); if (JSON.stringify(c) === JSON.stringify(CX)) return; var y = CX.y; CX = c; fields(); if (!ED.id && !ED.x.trim() && !ED.cut) { ED.st = Object.assign({}, c); paintStamp(); } if (y !== c.y) paintList(); }
  function hook() { var A = w.PRO && w.PRO.app; if (hooked || !PAD.market || !A || !A.on) return; hooked = 1; ['sym', 'tf', 'active', 'grid'].forEach(function (k) { A.on(k, function () { setTimeout(follow, 0); }); }); A.on('lang', relang); }
  function open(o) {
    o = o || {}; hook(); if (!B) {
      S.old(); S.tidy(); P.tidy(); sweep(); back = d.activeElement; B = d.createElement('div'); B.id = 'ekpn'; Q = ''; BIN = 0; LN = 6; blank(); B.addEventListener('click', click); B.addEventListener('keydown', keys);
      B.addEventListener('input', function (ev) { var c = ev.target.className; if (/^(tx|tg)$/.test(c)) typed(); else if (c === 'qs') { Q = ev.target.value.slice(0, 200); LN = 6; clearTimeout(qp); qp = setTimeout(paintList, 120); } }); B.addEventListener('change', function (ev) { if (ev.target.className === 'so') { S.setHead({ s: ev.target.value }); paintList(); if (LIB) { SHELL = 0; LIB(); } } else if (ev.target.className === 'fi' && ev.target.files && ev.target.files[0]) { take(ev.target.files[0], B); try { ev.target.value = ''; } catch (x) { } } });
      host().appendChild(B); de.classList.add('ekpn-on'); setOpen = 0; paint(); seat(); w.addEventListener('resize', seat);
    } else { seat(); follow(); }
    if (o.id) { edit(o.id); return; } if (o.fresh && ED.id && !held()) { leave(); blank(); paint(); }
    /* on a touch screen a tap shows the earlier notes first; the keyboard comes up with a tap on the box */
    var touch = w.matchMedia && matchMedia('(pointer:coarse)').matches; if (o.key || o.fresh || !touch || !B.querySelector('.ls li')) B.querySelector('.tx').focus({ preventScroll: true }); else B.querySelector('[data-a="close"]').focus({ preventScroll: true });
  }
  var qp = 0;
  function close() {
    if (!B || held()) return; leave();
    B.remove(); B = null; ED = null; de.classList.remove('ekpn-on'); w.removeEventListener('resize', seat); PAD.paint(); if (back && back !== d.body && back.isConnected && back.focus) back.focus(); else { var h = d.getElementById('ekpd'); if (h) h.focus(); } back = null;
  }
  d.addEventListener('visibilitychange', function () { if (d.hidden) save(); }); w.addEventListener('pagehide', function () { save(); }); w.addEventListener('pageshow', function (ev) { if (ev.persisted) outside(); });
  /* another tab or another device changed the notes: what is open here and not being typed in follows; what is being typed is settled in save() */
  function outside() {
    if (B && ED && !ED.dirty) {
      if (ED.id && ED.base) { var n = S.one(ED.id); if (!n && !ED.x.trim()) n = null; if (!n) { blank(); paint(); } else if (n.u > ED.base.u && (n.x !== ED.x || n.g.join(' ') !== ED.g || (n.n || 0) !== ED.n)) load(n); else ED.base = n; } paintBoards(); paintList();
    } if (LIB) LIB();
  }
  w.addEventListener('storage', function (ev) { if (!ev.key || /^ek_padp?_/.test(ev.key)) outside(); }); w.addEventListener('ek:sync', outside);
  function relang() { setTimeout(function () { if (B) { fields(); seat(); paint(); } if (LIB) { SHELL = 0; LIB(); } }, 0); }
  w.addEventListener('ek-lang', relang); w.addEventListener('ek-clang', relang);

  /* ================================================================ the page /notes/ */
  var LIB = null, SHELL = 0, F = { q: '', tag: '', coin: '', page: '', n: 40, z: 0 }, PN = d.getElementById('pn');
  function opts(A, any, v, name) { if (v && !A.some(function (x) { return x[0] === v; })) A = [[v, 0]].concat(A); return '<option value="">' + e(any) + '</option>' + A.map(function (x) { return '<option value="' + e(x[0]) + '"' + (x[0] === v ? ' selected' : '') + ' translate="no">' + e(name ? name(x[0]) : x[0]) + ' (' + dg(x[1]) + ')</option>'; }).join(''); }
  function lib() {
    var A = S.notes(), BD = S.boards(), PC = P.all(), z = S.size(), R, pt = {}, yl = {}, Z = binList(), by = S.head().s;
    if (!SHELL) {
      SHELL = 1; PN.className = 'ekpn pg'; PN.dir = PAD.rtl() ? 'rtl' : 'ltr'; PN.lang = L();
      PN.innerHTML = '<div class="top">' + tb('fresh', t('fresh'), 'plus', ' data-p') + link('/board/', t('big'), 'bd') + tb('ej', t('ej')) + tb('em', t('em')) + fileBtn() + tb('bin', t('bin'), 'del', ' aria-pressed="false"') + '</div><p class="rs" role="status"></p><p class="er er2" role="alert" hidden></p>' +
        '<div class="fl"><input type="search" class="qs" dir="auto" aria-label="' + e(t('q')) + '" placeholder="' + e(t('q')) + '"><select data-f="tag" aria-label="' + e(t('tags')) + '"></select><select data-f="coin" aria-label="' + e(t('coin')) + '"></select><select data-f="page" aria-label="' + e(t('page')) + '"></select>' + sorts(by) + '</div><p class="ct" role="status"></p><div class="ls"></div>';
      PN.querySelector('.qs').value = F.q;
    }
    A.forEach(function (n) { if (n.p && !pt[n.p]) pt[n.p] = n.pt || n.p; if (n.y && !yl[n.y]) yl[n.y] = n.yl || n.y; });
    PN.querySelector('[data-f="tag"]').innerHTML = opts(count(A, tagsOf), t('at'), F.tag, function (x) { return '#' + x; }); PN.querySelector('[data-f="coin"]').innerHTML = opts(count(A, function (n) { return [n.y]; }), t('ac'), F.coin, function (x) { return yl[x] || x; }); PN.querySelector('[data-f="page"]').innerHTML = opts(count(A, function (n) { return [n.p]; }), t('ap'), F.page, function (x) { return pt[x] || x; });
    if (F.z && !Z.n) F.z = 0; var bb = PN.querySelector('[data-a="bin"]'); bb.hidden = !Z.n; bb.setAttribute('aria-pressed', !!F.z); bb.querySelector('span').textContent = t('bin') + ' (' + dg(Z.n) + ')';
    PN.querySelector('.fl').hidden = !A.length || !!F.z; [].forEach.call(PN.querySelectorAll('[data-a="ej"],[data-a="em"]'), function (b) { b.disabled = !A.length; });
    R = find(A, F); PN.querySelector('.ct').innerHTML = A.length && !F.z ? '<span>' + dg(R.length) + ' ' + e(t('n')) + '</span><span>' + e(t('use')) + ' <bdi dir="ltr">' + dg(Math.max(z.n ? 1 : 0, Math.round(z.part * 100))) + '%</bdi></span>' : '';
    PN.querySelector('.ls').innerHTML = F.z ? Z.html() : !A.length ? '<div class="em0"><p>' + e(t('first')) + '</p></div>' : near() + (R.length ? groups(R, by, F.n, BD, PC) + (R.length > F.n ? '<div class="rw">' + tb('more', t('more')) + '</div>' : '') : '<div class="em0"><p>' + e(t('nohit')) + '</p>' + tb('clear', t('clear')) + '</div>');
    var x = PN.querySelector('.er'); if (!S.works) { x.hidden = false; x.textContent = t('off'); } thumbs(PN);
  }
  function take(file, box) {
    function el(q) { return (box === B ? B : PN).querySelector(q); } function put(q, s) { var x = el(q); if (x) { x.textContent = s; if (q === '.er2') x.hidden = !s; } } put('.er2', ''); put('.rs', ''); function no(k) { put('.er2', t(k)); }
    if (file.size > 6e6) { no('huge'); return; } var R = new FileReader(); R.onerror = function () { no('dam'); };
    R.onload = function () { save(); var f = fromFile(R.result, file.name), o; if (!f) { no('dam'); return; } o = mergeIn(S, f, P); if (LIB) lib(); if (B) { outside(); } PAD.paint(); put('.rs', ['add', 'upd', 'same', 'left', 'bad'].filter(function (k) { return o[k] || k === 'add'; }).map(function (k) { return dg(o[k]) + ' ' + t('r_' + k); }).join(' · ')); };
    R.readAsText(file);
  }
  if (PN) {
    LIB = lib; S.old(); S.tidy(); P.tidy(); sweep(); var qt = 0; PN.addEventListener('click', function (ev) { var b = ev.target.closest('[data-a]'), a = b && b.getAttribute('data-a'); if (a === 'fresh') open({ fresh: 1 }); else if (a === 'bin') { F.z = !F.z; lib(); } else if (a === 'more') { F.n += 60; lib(); } else if (a === 'clear') { F.q = F.tag = F.coin = F.page = ''; PN.querySelector('.qs').value = ''; lib(); PN.querySelector('.qs').focus(); } else click(ev); });
    PN.addEventListener('input', function (ev) { if (ev.target.className === 'qs') { F.q = ev.target.value.slice(0, 200); F.n = 40; clearTimeout(qt); qt = setTimeout(lib, 120); } });
    PN.addEventListener('change', function (ev) { var k = ev.target.getAttribute('data-f'); if (k === 'sort') { S.setHead({ s: ev.target.value }); lib(); if (B) paint(); } else if (k) { F[k] = ev.target.value; F.n = 40; lib(); } else if (ev.target.className === 'fi' && ev.target.files && ev.target.files[0]) { take(ev.target.files[0], PN); try { ev.target.value = ''; } catch (x) { } } }); lib();
  }
  w.ekPadApp = { open: open, close: close, ctx: ctx, store: S, pics: P };
})(typeof window === 'object' ? window : this);
