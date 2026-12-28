/* entekhab.net/market — the dashboard of «Kurdistani Mokri Strategy» (Omid, 2026-12-26).
   The strategy writes its panel as two tables that lie on the candles. This file reads those finished tables, every cell and
   every explanation of them, and shows the same words and figures in a column of their own beside the chart, so nothing ever
   lies on the price. Folded, it is one slim line under the chart. No figure is worked out here, none is added and none is left
   out: a row this file does not know is shown as it stands. Nothing here is code of the strategy.
   Author: Omid Dabbaghchi Mokri */
(function () {
  'use strict';
  var P = window.PRO; if (!P || !P.Mokri) return;
  var d = document, KEY = 'ek_mdash', S = { on: null, tab: 'lv' }, D = null;     /* on: open / folded, null: by the room there is */
  try { var s0 = JSON.parse(localStorage.getItem(KEY) || '{}'); if (typeof s0.on === 'boolean') S.on = s0.on; if (/^(lv|en|al)$/.test(s0.tab)) S.tab = s0.tab; } catch (e) { }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  var W = {
    fa: { dash: 'داشبورد مکری استراتژی', fold: 'جمع کردن داشبورد', open: 'باز کردن داشبورد', lang: 'زبان', set: 'تنظیمات استراتژی', s: 'فا' },
    ckb: { dash: 'داشبۆردی مکری ستراتیژی', fold: 'داخستنی داشبۆرد', open: 'کردنەوەی داشبۆرد', lang: 'زمان', set: 'ڕێکخستنەکانی ستراتیژی', s: 'کو' },
    kmr: { dash: 'Panela Mokri Strategy', fold: 'Panelê bigire', open: 'Panelê veke', lang: 'Ziman', set: 'Mîhengên stratejiyê', s: 'Ku' },
    en: { dash: 'Mokri Strategy dashboard', fold: 'Fold the dashboard', open: 'Open the dashboard', lang: 'Language', set: 'Strategy settings', s: 'En' }
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function A() { return P.app; }

  /* ---- the signs the strategy writes as emoji, drawn as one family of line icons */
  function sv(p, f) { return '<svg class="mk-i' + (f ? ' f' : '') + '" viewBox="0 0 16 16" aria-hidden="true">' + p + '</svg>'; }
  var IC = {
    '🛑': sv('<path d="M5.4 1.8h5.2l3.6 3.6v5.2l-3.6 3.6H5.4l-3.6-3.6V5.4z"/><path d="M5.4 8h5.2"/>'),
    '🔒': sv('<rect x="3" y="7" width="10" height="6.6" rx="1.6"/><path d="M5.2 7V5a2.8 2.8 0 0 1 5.6 0v2"/>'),
    '💵': sv('<path d="M8 1.6l5.2 2v4c0 3.3-2.2 5.7-5.2 6.8-3-1.1-5.2-3.5-5.2-6.8v-4z"/><path d="M5.7 8l1.6 1.6 3-3.2"/>'),
    '💰': sv('<circle cx="8" cy="8" r="6.2"/><circle cx="8" cy="8" r="2.5"/>'),
    '🩸': sv('<path d="M8 1.8c2.6 3.3 4.2 5.3 4.2 7.7a4.2 4.2 0 0 1-8.4 0C3.8 7.1 5.4 5.1 8 1.8z"/><path d="M6.2 9.6h3.6"/>'),
    '↩': sv('<path d="M5.6 3L2.8 5.8 5.6 8.6M3 5.8h6.7a3.3 3.3 0 0 1 0 6.6H6"/>'),
    '➕': sv('<path d="M8 3v10M3 8h10"/>'),
    '🔔': sv('<path d="M3.4 11.4h9.2l-1.2-1.8V6.8a3.4 3.4 0 0 0-6.8 0v2.8z"/><path d="M6.7 13.6h2.6"/>'),
    '🧭': sv('<circle cx="8" cy="8" r="6.2"/><path d="M10.6 5.4L9.2 9.2l-3.8 1.4 1.4-3.8z"/>'),
    '⚡': sv('<path d="M9 1.6L3.6 9h3.6L6.8 14.4 12.4 7H8.7z"/>'),
    '⚠': sv('<path d="M8 2.2l6.2 11H1.8z"/><path d="M8 6.6v3M8 11.4v.1"/>'),
    '▲': sv('<path d="M8 3.4l5 9H3z"/>', 1), '▼': sv('<path d="M8 12.6l5-9H3z"/>', 1),
    '🤖': sv('<rect x="3" y="5" width="10" height="8" rx="2"/><path d="M8 5V2.6M6 8.6v.1M10 8.6v.1"/>')
  };
  var SIGN = /(🛑|🔒|💵|💰|🩸|↩|➕|🔔|🧭|⚡|⚠|▲|▼|🤖)\uFE0F?/, NUM = /[+−-]?[\d٠-٩][\d٠-٩.,٫٬]*(?:%|R\b)?/;
  function bare(s) { return String(s || '').replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/^\s+|\s+$/g, ''); }
  var ONE = /([+−×-]?[\dA-Za-z٠-٩][\d٠-٩A-Za-z.,٫٬:/%×_-]*)/, RUN = new RegExp('(' + ONE.source.slice(1, -1) + '(?: ' + ONE.source.slice(1, -1) + ')*)');
  /* a line of the strategy: its signs as icons, its figures kept left to right inside a right-to-left line */
  function rich(s) {
    var t = bare(s); if (D && D.m && D.m.rtl) t = t.replace(/→/g, '←');
    return t.split(new RegExp(SIGN.source, 'g')).map(function (q, i0) {
      if (IC[q]) return IC[q];
      return (i0 ? q.replace(/^\s+/, '') : q).split(D && D.m && D.m.rtl ? RUN : ONE).map(function (z, i) { return i % 2 && /[\d٠-٩]/.test(z) ? '<bdi class="n" dir="ltr">' + esc(z) + '</bdi>' : esc(z); }).join('');
    }).join('');
  }
  /* what a colour of the strategy means here: up, down, gold, quiet or plain; the shade is the page's own, dark or light */
  function tone(c) {
    var m = /^#(..)(..)(..)/.exec(c || ''); if (!m) return '';
    var r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16), hi = Math.max(r, g, b), lo = Math.min(r, g, b);
    if (hi - lo < 60) return hi - lo > 20 || (hi > 90 && hi < 190) ? 'q' : '';
    if (r > g * 1.6) return 'dn'; if (g > r * 1.4 && g >= b) return 'up'; if (r > b * 1.4) return 'au'; return 'q';
  }
  function tip(c) { var t = c && c.tt ? String(c.tt).trim() : ''; return t ? ' data-tip="' + esc(t) + '" tabindex="0"' : ''; }
  function n0(s) { var m = NUM.exec(bare(s).replace(/−/g, '-').replace(/[٠-٩]/g, function (q) { return q.charCodeAt(0) - 1632; }).replace(/,/g, '')); return m ? parseFloat(m[0]) : NaN; }

  /* ---- the tables as rows of cells, first column first in every language */
  function read(sc) {
    var ltr = sc.lang === 'kmr' || sc.lang === 'en', T = (sc.T || []).map(function (t) {
      var R = {}; (t.cells || []).forEach(function (c) { if (!c.tx || !String(c.tx).trim()) return; (R[c.r] = R[c.r] || []).push(c); });
      Object.keys(R).forEach(function (r) { R[r].sort(function (a, b) { return ltr || t.nc < 4 ? a.c - b.c : b.c - a.c; }); });
      return { pos: String(t.pos || ''), nc: t.nc, R: R };
    });
    var main = T.filter(function (t) { return t.nc >= 4; })[0], log = T.filter(function (t) { return t !== main; });
    if (!main) return null;
    var o = { lg: sc.lang || 'fa', rtl: !ltr, main: main.R, log: log, pos: main.pos, used: {} };
    var m = main.R[1] && main.R[1][0]; o.z = m && /^\d+$/.test(m.ts) ? Math.max(0.9, Math.min(1.25, +m.ts / 14)) : 1;
    return o;
  }

  /* ---- the sun of 21 rays: seven rays light for each step of the signal's power; its heart shows the side */
  function sun(st, pw, big) {
    var s = '', i, a, on = Math.round(pw * 7);
    for (i = 0; i < 21; i++) { a = i * 360 / 21; s += '<path class="' + (i < on ? 'on' : '') + '" style="--k:' + i + '" transform="rotate(' + a.toFixed(3) + ' 50 50)" d="M50 3.5L53.7 24h-7.4z"/>'; }
    var h = st === 'up' ? '<path class="g" d="M50 38l12 21H38z"/>' : st === 'dn' ? '<path class="g" d="M50 62l12-21H38z"/>' : '<path class="g" d="M42.5 40h5v20h-5zM52.5 40h5v20h-5z"/>';
    return '<svg class="mk-sun ' + (st || 'no') + '" viewBox="0 0 100 100" aria-hidden="true"><g class="ry">' + s + '</g><circle class="c" cx="50" cy="50" r="22"/>' + h + '</svg>';
  }
  function meter(c, i, v) {
    var x = n0(c.tx), t = String(c.tt || ''), pc, tick;
    if (isNaN(x)) return '<i class="mk-m e"></i>';
    if (i === 4) { pc = Math.max(-1, Math.min(1, x)) * 50; return '<i class="mk-m z"><b class="' + tone(c.tc) + '" style="' + (pc < 0 ? 'inset-inline-end:50%;width:' + -pc : 'inset-inline-start:50%;width:' + pc) + '%"></b></i>'; }
    tick = 50; if (i === 1 || i === 3) { var m = t.replace(/[\u200e\u200f]/g, '').match(/(\d+(?:\.\d+)?)\s*%[^%]*$/); tick = m ? +m[1] : null; }
    pc = Math.max(0, Math.min(100, x));
    return '<i class="mk-m"><b class="' + tone(c.tc) + '" style="width:' + pc + '%"></b>' + (tick == null ? '' : '<u style="inset-inline-start:' + tick + '%"></u>') + '</i>';
  }
  function split2(s) { s = bare(s); var m = /^(.*\S)\s{2,}(\S.*)$/.exec(s); return m ? [m[1], m[2]] : [s, '']; }
  /* «name figure» → the two apart */
  function pair(s) { s = bare(s); var m = /^(.*?\D)\s*([+−-]?[\d٠-٩][\d٠-٩.,٫٬]*\s?%?R?)$/.exec(s); return m ? [m[1].trim(), m[2]] : [s, '']; }
  function runs(s) { return (String(s).match(/🟢|🔴|🟡|⚪/g) || []).map(function (q) { return q === '🟢' ? 'up' : q === '🔴' ? 'dn' : 'au'; }); }
  function bars(s) { return '<span class="mk-run" dir="' + (D.m.rtl ? 'rtl' : 'ltr') + '">' + runs(s).map(function (q) { return '<i class="' + q + '"></i>'; }).join('') + '</span>'; }

  function parts(m) {
    var R = m.main, o = {}, u = {}; function row(r) { if (R[r]) u[r] = 1; return R[r] || []; }
    var c;
    c = row(0)[0]; o.name = c; c = row(1)[0]; o.mk = c; row(2); row(9); row(15); row(21);
    var v = row(3)[0], w = row(4)[0]; o.v = v; o.w = w;
    if (v) { var q = split2(v.tx), sg = /^([▲▼])\s*/.exec(q[0]); o.open = !!v.bg && !!tone(v.bg) && tone(v.bg) !== 'q' && tone(v.tc) !== tone(v.bg) && tone(v.bg) !== 'au'; o.side = sg ? (sg[1] === '▲' ? 'up' : 'dn') : ''; o.vt = q[0].replace(/^[▲▼]\s*/, ''); o.vn = q[1]; }
    c = row(5)[0]; if (c) { o.pw = c; o.pwn = (String(c.tx).match(/▰/g) || []).length; var z = bare(c.tx).replace(/⚡\uFE0F?\s*/, '').split(/\s*[▰▱]+\s*/); o.pwl = z[0]; o.pwv = z[1] || ''; }
    c = row(6)[0]; if (c) { o.rg = c; var a = bare(c.tx).replace(/^🧭\s*/, ''), b = split2(a); o.rgl = b[0]; o.rgv = b[1]; }
    o.ch = []; var l = row(7), k = row(8); l.forEach(function (e, i) { o.ch.push([e, k[i] || { tx: '—' }]); });
    o.lh = row(10); o.lv = [11, 12, 13, 14].map(row).filter(function (e) { return e.length; });
    o.eh = row(16); o.en = [17, 18, 19, 20].map(row).filter(function (e) { return e.length; });
    var h = row(22), g = row(23); o.st = h.map(function (e, i) { return [e, g[i] || { tx: '—' }]; });
    o.tw = row(24); o.la = row(25)[0]; o.wa = row(26)[0];
    o.more = Object.keys(R).filter(function (r) { return !u[r]; }).map(function (r) { return R[r]; });
    o.al = m.log.map(function (t) { var ks = Object.keys(t.R).map(Number).sort(function (x, y) { return x - y; }); return { h: t.R[ks[0]] || [], rows: ks.slice(1).map(function (x) { return t.R[x]; }) }; }).filter(function (t) { return t.h.length; });
    return o;
  }
  function net(o) { var c = o.tw.filter(function (e) { return tone(e.tc) !== 'au'; })[0] || (o.tw.length > 1 ? o.tw[o.tw.length - 1] : null); return c; }

  function levels(o) {
    if (!o.lv.length) return '';
    return '<table class="mk-t lv"><thead><tr>' + o.lh.map(function (c) { return '<th scope="col"' + tip(c) + '>' + rich(c.tx) + '</th>'; }).join('') + '</tr></thead><tbody>' + o.lv.map(function (r) {
      var act = r[0] && r[0].bg && !/^#(131b31|0a0f1d|ffffff|f)/i.test(r[0].bg);
      return '<tr class="' + (act ? 'act' : '') + '">' + r.map(function (c, i) {
        var t = bare(c.tx), k = tone(c.tc), m;
        if (i === 0 && (m = /^([✓✗•◦])\s*(.*)$/.exec(t))) return '<td' + tip(c) + '><span class="mk-lv ' + k + '"><em>' + m[1] + '</em><bdi class="n" dir="ltr">' + esc(m[2]) + '</bdi></span></td>';
        return '<td class="' + k + '"' + tip(c) + '>' + rich(t) + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
  }
  function engines(o) {
    if (!o.en.length) return ''; var mx = Math.max.apply(null, o.en.map(function (r) { return Math.abs(n0((r[4] || {}).tx)) || 0; }).concat([0.01]));
    return '<table class="mk-t en"><thead><tr>' + o.eh.map(function (c) { return '<th scope="col"' + tip(c) + '>' + rich(c.tx) + '</th>'; }).join('') + '</tr></thead><tbody>' + o.en.map(function (r) {
      var tt = r[4] && Math.abs(n0(r[4].tx)) || 0, live = r[0] && r[0].bg && !/^#(131b31|0a0f1d|ffffff|f)/i.test(r[0].bg);
      return '<tr class="' + (live ? 'act' : '') + '">' + r.map(function (c, i) { return '<td class="' + tone(c.tc) + '"' + tip(c) + '>' + (i === 4 ? '<span class="mk-tot">' + rich(c.tx) + '<i><b style="width:' + (tt / mx * 100).toFixed(1) + '%"></b></i></span>' : rich(c.tx)) + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
  }
  function events(o) {
    return o.al.map(function (t) {
      return '<ol class="mk-al">' + t.rows.map(function (r) { var c = r[r.length - 1], w = r.length > 1 ? r[0] : null, s = bare(c.tx), m = SIGN.exec(s), ic = m && m.index === 0 ? IC[m[1]] : ''; if (ic) s = s.slice(m[0].length).trim();
        return '<li class="' + tone(c.tc) + '"' + tip(c) + '><span class="ic">' + ic + '</span><span class="tx">' + s.split(/\s{2,}/).map(function (q) { return '<span>' + rich(q) + '</span>'; }).join('') + '</span>' + (w ? '<time dir="ltr">' + esc(bare(w.tx)) + '</time>' : '') + '</li>'; }).join('') + '</ol>';
    }).join('');
  }
  function plain(rows) { return rows.map(function (r) { return '<div class="mk-pl">' + r.map(function (c) { return '<span class="' + tone(c.tc) + '"' + tip(c) + '>' + rich(c.tx) + '</span>'; }).join('') + '</div>'; }).join(''); }

  function hero(o) {
    var st = o.side, seg = o.w ? bare(o.w.tx).split(/\s+·\s+/) : [];
    return '<div class="mk-hero ' + (st || 'no') + (o.open ? ' open' : '') + '">' +
      '<div class="mk-sw"' + tip(o.pw) + '>' + sun(st, o.pwn || 0) + '</div>' +
      '<div class="mk-vd"><div class="mk-v"' + tip(o.v) + '><strong>' + rich(o.vt) + '</strong>' + (o.vn ? '<bdi class="n mk-vn" dir="ltr">' + esc(o.vn) + '</bdi>' : '') + '</div>' +
      (seg.length ? '<div class="mk-why"' + tip(o.w) + '>' + seg.map(function (q) { return '<span>' + rich(q) + '</span>'; }).join('') + '</div>' : '') +
      (o.pw ? '<div class="mk-pw"' + tip(o.pw) + '><span>' + esc(o.pwl) + '</span> <b>' + esc(o.pwv) + '</b></div>' : '') + '</div></div>';
  }
  function body(o, tall) {
    var s = hero(o), t = net(o), nx = o.tw.filter(function (c) { return c !== t; });
    if (o.rg) s += '<div class="mk-rg"' + tip(o.rg) + '>' + IC['🧭'] + '<span>' + rich(o.rgl) + '</span><b class="' + tone(o.rg.tc) + '">' + rich(o.rgv) + '</b></div>';
    if (o.ch.length) s += '<div class="mk-ch">' + o.ch.map(function (q, i) { var k = tone(q[1].tc); return '<div class="' + k + '"' + tip(q[1].tt ? q[1] : q[0]) + '><small>' + rich(q[0].tx) + '</small><b class="n' + (bare(q[1].tx).length > 6 ? ' lo' : '') + '" dir="ltr">' + rich(q[1].tx) + '</b>' + meter(q[1], i) + '</div>'; }).join('') + '</div>';
    if (o.wa) s += '<div class="mk-wa"' + tip(o.wa) + '>' + rich(o.wa.tx) + '</div>';
    var res = '';
    if (t) { var p = pair(t.tx); res += '<div class="mk-net ' + tone(t.tc) + '"' + tip(t) + '><small>' + esc(p[0]) + '</small><b class="n" dir="ltr">' + esc(p[1]) + '</b></div>'; }
    if (o.la) res += '<div class="mk-la"' + tip(o.la) + '><small>' + esc(bare(o.la.tx).replace(/[🟢🔴🟡⚪]/gu, '').trim()) + '</small>' + bars(o.la.tx) + '</div>';
    if (res) res = '<div class="mk-r1">' + res + '</div>';
    if (o.st.length || nx.length) res += '<dl class="mk-st">' + o.st.map(function (q) { return '<div' + tip(q[1].tt ? q[1] : q[0]) + '><dt>' + rich(q[0].tx) + '</dt><dd class="' + tone(q[1].tc) + '">' + rich(q[1].tx) + '</dd></div>'; }).join('') + nx.map(function (c) { var p2 = pair(c.tx); return '<div class="mk-nr"' + tip(c) + '><dt>' + esc(p2[0]) + '</dt><dd class="' + tone(c.tc) + '">' + rich(p2[1]) + '</dd></div>'; }).join('') + '</dl>';
    if (res) s += '<div class="mk-res">' + res + '</div>';
    var L = [];
    if (o.lv.length) L.push(['lv', bare((o.lh[0] || {}).tx), levels(o)]);
    if (o.en.length) L.push(['en', bare((o.eh[0] || {}).tx), engines(o)]);
    if (o.al.length) L.push(['al', bare(o.al[0].h[0].tx).replace(/^🔔\s*/, ''), events(o), o.al[0].h[0]]);
    if (L.length) {
      if (tall) s += L.map(function (q) { return '<div class="mk-sec ' + q[0] + '">' + (q[0] === 'al' ? '<h4' + tip(q[3]) + '>' + esc(q[1]) + '</h4>' : '') + q[2] + '</div>'; }).join('');
      else {
        var on = L.filter(function (q) { return q[0] === S.tab; })[0] || L[0];
        s += '<div class="mk-tabs"><div class="mk-tb" role="tablist">' + L.map(function (q) { return '<button type="button" role="tab" data-mt="' + q[0] + '" aria-selected="' + (q === on) + '"' + (q[3] ? tip(q[3]).replace(/ tabindex="0"/, '') : '') + '>' + esc(q[1]) + '</button>'; }).join('') + '</div><div class="mk-sec ' + on[0] + '" role="tabpanel">' + on[2] + '</div></div>';
      }
    }
    if (o.more.length) s += '<div class="mk-sec">' + plain(o.more) + '</div>';
    return s;
  }
  function chev(up) { return sv('<path d="' + (up ? 'M3.5 10L8 5.5l4.5 4.5' : 'M3.5 6L8 10.5 12.5 6') + '"/>'); }
  function headHtml(o, m) {
    var w = W[m.lg] || W.fa;
    return '<header class="mk-hd"><div class="mk-id"><b' + tip(o.name) + '>' + esc(o.name ? bare(o.name.tx) : '') + '</b>' + (o.mk ? '<span' + tip(o.mk) + ' dir="ltr">' + esc(bare(o.mk.tx).replace(/\s{2,}/g, ' ')) + '</span>' : '') + '</div>' +
      '<button type="button" class="mk-b lg" data-ma="lang" aria-label="' + esc(w.lang) + '" title="' + esc(w.lang) + '">' + w.s + '</button>' +
      '<button type="button" class="mk-b" data-ma="set" aria-label="' + esc(w.set) + '" title="' + esc(w.set) + '">' + sv('<path d="M2 4.5h6.5M12 4.5h2M2 11.5h2M7.5 11.5H14"/><circle cx="10.2" cy="4.5" r="1.7"/><circle cx="5.7" cy="11.5" r="1.7"/>') + '</button>' +
      '<button type="button" class="mk-b" data-ma="fold" aria-label="' + esc(w.fold) + '" title="' + esc(w.fold) + '">' + chev(false) + '</button></header>';
  }
  function strip(o, m) {
    var w = W[m.lg] || W.fa, t = net(o), p = t ? pair(t.tx) : null;
    return '<button type="button" class="mk-go" data-ma="open" aria-label="' + esc(w.open) + '"><span class="mk-s1">' + sun(o.side, o.pwn || 0) + '<strong>' + rich(o.vt || '') + '</strong>' + (o.vn ? '<bdi class="n mk-vn" dir="ltr">' + esc(o.vn) + '</bdi>' : '') + '</span>' +
      (o.w ? '<span class="mk-s2">' + rich(o.w.tx) + '</span>' : '') +
      (o.ch.length ? '<span class="mk-s3">' + o.ch.map(function (q) { return '<span class="' + tone(q[1].tc) + '"><i></i><small>' + rich(q[0].tx) + '</small><b class="n" dir="ltr">' + rich(q[1].tx) + '</b></span>'; }).join('') + '</span>' : '') +
      (p ? '<span class="mk-s4 ' + tone(t.tc) + '"><small>' + esc(p[0]) + '</small><b class="n" dir="ltr">' + esc(p[1]) + '</b></span>' : '') + (o.la ? '<span class="mk-s5">' + bars(o.la.tx) + '</span>' : '') +
      '<span class="mk-s6">' + chev(true) + '</span></button>';
  }

  /* ---- place, room and life */
  function rec() {
    var a = A() && A().active && A().active(); if (!a || !a.series) return null;
    var u = Object.keys(a.series).filter(function (k) { var r = a.series[k]; return r && r.pine && r.x && r.x.id === P.Mokri.pid && !r.pine.dead; })[0], r = u && a.series[u];
    if (!r || !r.pine.sc || !r.pine.sc.T || !r.pine.sc.T.length || P.Pine.kit.hid(r.pine).t) return null;
    return { cell: a, r: r, sc: r.pine.sc };
  }
  function coming() {
    var a = A() && A().active && A().active(); if (!a || !a.cfg || !a.series) return false;
    return (a.cfg.inds || []).some(function (x) { var r = a.series[x.u]; return x.id === P.Mokri.pid && !x.off && !(r && r.pine && !r.pine.dead); });
  }
  function mob() { return d.documentElement.classList.contains('pm-mob') || window.innerWidth < 900; }
  function mount() {
    var pro = d.getElementById('pro'), b = pro && pro.querySelector('.pm-body'), g = b && b.querySelector('.pm-grid'); if (!g) return null;
    if (D && D.pro === pro && pro.contains(D.dock)) return D;
    D = { pro: pro, body: b, grid: g, dock: d.createElement('aside'), bar: d.createElement('div'), tip: d.createElement('div'), sc: null, m: null };
    D.dock.className = 'mk mk-dock'; D.bar.className = 'mk mk-bar'; D.tip.className = 'mk mk-tip'; D.tip.setAttribute('role', 'tooltip'); D.dock.hidden = D.bar.hidden = D.tip.hidden = true;
    b.insertBefore(D.dock, b.querySelector('.pm-side')); b.parentNode.insertBefore(D.bar, b.nextSibling); pro.appendChild(D.tip);
    [D.dock, D.bar].forEach(function (e) {
      e.addEventListener('click', act); e.addEventListener('pointerover', hov); e.addEventListener('pointerleave', bye); e.addEventListener('focusin', hov); e.addEventListener('focusout', bye);
      /* the chart's own shortcuts and drags stay out of the dashboard */
      e.addEventListener('wheel', function (q) { q.stopPropagation(); }, { passive: true });
    });
    D.dock.addEventListener('scroll', bye, true);
    if (window.ResizeObserver) { D.ro = new ResizeObserver(function () { soon(); }); D.ro.observe(b); }
    return D;
  }
  var q0 = 0; function soon() { if (q0) return; q0 = requestAnimationFrame(function () { q0 = 0; sync(); }); }
  function hide() { if (!D) return; if (D.at) { D.at = 0; D.pro.classList.remove('mk-wait'); } if (!D.dock.hidden || !D.bar.hidden) { D.dock.hidden = D.bar.hidden = true; D.pro.classList.remove('mk-on', 'mk-half'); D.sig = ''; bye(); } }
  /* the strategy is on the chart but this market's result is not made yet: the column stands there all the same and says so. It
     was gone until then, on most coins below 4 hours (Omid Dabbaghchi Mokri, 2026-12-28) */
  var SAY = { calc: 'oursCalc', none: 'oursNoScene', own: 'oursOwn', err: 'oursFail' };
  function waiting() {
    var a = A() && A().active && A().active(); if (!a || !a.cfg || !a.series || S.on === false || mob()) return false;
    var x = (a.cfg.inds || []).filter(function (v) { return v.id === P.Mokri.pid && !v.off; })[0], r = x && a.series[x.u];
    if (!r || !SAY[r.pend] || !mount()) return false;
    var side = D.body.querySelector('.pm-side'); if (S.on == null && D.body.clientWidth - (side && side.offsetWidth || 0) - 42 - 300 < 560) return false;
    var lg = P.Mokri.lang(x.pn && x.pn.ov), rtl = lg !== 'kmr' && lg !== 'en', w = W[lg] || W.fa, t = A().T(SAY[r.pend]), sig = ['w', r.pend, a.cfg.sym, a.cfg.tf, lg, t].join('|');
    if (D.at) { D.at = 0; D.pro.classList.remove('mk-wait'); }
    if (sig === D.sig) return true; D.sig = sig; D.sc = D.sc0 = D.m = D.o = null; D.q = { cell: a, r: r }; bye();
    if (D.dock.parentNode !== D.body) D.body.insertBefore(D.dock, side);
    D.dock.className = 'mk mk-dock tall'; D.dock.setAttribute('dir', rtl ? 'rtl' : 'ltr'); D.dock.setAttribute('lang', lg === 'kmr' ? 'ku' : lg); D.dock.setAttribute('aria-label', w.dash); D.dock.style.order = '';
    D.dock.innerHTML = '<header class="mk-hd"><div class="mk-id"><b>KURDISTANI MOKRI</b><span dir="ltr">' + esc(a.cfg.sym + ' · ' + a.cfg.tf) + '</span></div><button type="button" class="mk-b" data-ma="fold" aria-label="' + esc(w.fold) + '" title="' + esc(w.fold) + '">' + chev(false) + '</button></header>' +
      '<div class="mk-sc"><div class="mk-hero no"><div class="mk-sw">' + sun('', 0) + '</div><div class="mk-vd" role="status"><div class="mk-why"><span>' + esc(t) + '</span></div></div></div></div>';
    D.dock.hidden = false; D.bar.hidden = true; D.pro.classList.add('mk-on'); D.pro.classList.remove('mk-half'); return true;
  }
  function sync() {
    var q = null; try { q = rec(); } catch (e) { }
    if (!q) {
      if (waiting()) return;
      /* another market or timeframe is on its way: the column keeps its place, empty, so the chart does not jump twice; the old figures are never shown for the new market */
      if (coming() && D && D.m && (!D.dock.hidden || !D.bar.hidden) && D.pro.contains(D.dock)) { if (!D.at) { D.at = Date.now(); bye(); D.pro.classList.add('mk-wait'); } if (Date.now() - D.at < 9000) { setTimeout(soon, 400); return; } }
      hide(); return;
    }
    if (!mount()) return;
    if (D.at) { D.at = 0; D.pro.classList.remove('mk-wait'); }
    if (D.sc !== q.sc) { D.sc = q.sc; D.m = read(q.sc); D.o = D.m ? parts(D.m) : null; D.sig = ''; }
    if (!D.m) { hide(); return; }
    D.q = q;
    var ph = mob(), room = D.body.clientWidth, side = D.body.querySelector('.pm-side'), sw = !ph && side && side.offsetWidth || 0;
    var fit = !ph && room - sw - 42 - 300 >= 560, open = S.on == null ? fit : S.on, H = ph ? 0 : D.body.clientHeight;
    var sig = [open, ph, H, S.tab, D.m.lg].join('|');
    /* on a phone the open dashboard stands under the chart, not beside it */
    if (ph && D.dock.parentNode !== D.pro) D.pro.insertBefore(D.dock, D.body.nextSibling); else if (!ph && D.dock.parentNode !== D.body) D.body.insertBefore(D.dock, side);
    D.dock.style.order = !ph && /left/.test(D.m.pos) && placed(q) ? '-1' : '';
    if (sig === D.sig) return; D.sig = sig;
    [D.dock, D.bar, D.tip].forEach(function (e) { e.setAttribute('dir', D.m.rtl ? 'rtl' : 'ltr'); e.setAttribute('lang', D.m.lg === 'kmr' ? 'ku' : D.m.lg); e.style.setProperty('--z', D.m.z); });
    if ((D.m.lg === 'kmr' || D.m.lg === 'en') && !d.getElementById('mk-inter')) { var l = d.createElement('link'); l.id = 'mk-inter'; l.rel = 'stylesheet'; l.href = '/assets/fonts/lang/inter.css'; d.head.appendChild(l); }
    var top = D.sc0 === D.sc ? (D.dock.querySelector('.mk-sc') || {}).scrollTop : 0; D.sc0 = D.sc; bye();
    if (open) {
      D.dock.setAttribute('aria-label', (W[D.m.lg] || W.fa).dash); D.dock.innerHTML = headHtml(D.o, D.m) + '<div class="mk-sc"></div>'; D.dock.hidden = false;
      var sc = D.dock.querySelector('.mk-sc');
      /* everything at once where the column is high enough; closer together, then behind three tabs, where it is not */
      (ph ? [[1, 0]] : [[1, 0], [1, 1], [0, 0], [0, 1]]).some(function (v) { D.dock.className = 'mk mk-dock' + (v[1] ? ' tight' : '') + (v[0] ? ' tall' : ''); if (sc._v !== v[0]) { sc._v = v[0]; sc.innerHTML = body(D.o, !!v[0]); } return sc.scrollHeight <= sc.clientHeight + 1; });
      if (top) sc.scrollTop = top;
    } else D.bar.innerHTML = strip(D.o, D.m);
    D.dock.hidden = !open; D.bar.hidden = open; D.pro.classList.add('mk-on'); D.pro.classList.toggle('mk-half', open && ph);
  }
  /* the visitor chose a side for the panel in the strategy's settings: the column goes there */
  function placed(q) { var v = q.r.x.pn && q.r.x.pn.ov && q.r.x.pn.ov.in_3; return typeof v === 'string' && /left/i.test(v); }
  function act(e) {
    var b = e.target.closest('[data-ma],[data-mt]'); if (!D || !D.q) return;
    /* a finger has no hover: a tap on a figure reads its explanation, a second one closes it */
    if (!b) { var h = e.target.closest('[data-tip]'); if (e.pointerType !== 'mouse') { if (h && h !== over) hov(e); else bye(); } return; }
    bye();
    if (b.hasAttribute('data-mt')) { S.tab = b.getAttribute('data-mt'); keep(); sync(); var n = D.dock.querySelector('[data-mt="' + S.tab + '"]'); if (n) n.focus({ preventScroll: true }); return; }
    var a = b.getAttribute('data-ma'), r = D.q.r, c = D.q.cell;
    if (a === 'fold' || a === 'open') { S.on = a === 'open'; keep(); sync(); var f = (S.on ? D.dock.querySelector('[data-ma=fold]') : D.bar.querySelector('[data-ma=open]')); if (f) f.focus({ preventScroll: true }); }
    else if (a === 'set') P.Pine.settings(c, r.x, r);
    else if (a === 'lang') { bye(); A().menu(b, ['fa', 'ckb', 'kmr', 'en'].map(function (k) { return { label: P.Mokri.OPT[k], on: k === D.m.lg, act: function () { setLang(c, r.x, k); } }; })); }
  }
  function setLang(c, x, k) { var pn = JSON.parse(JSON.stringify(x.pn || {})); pn.ov = pn.ov || {}; pn.ov.in_0 = P.Mokri.OPT[k]; var s = P.Pine.sane(pn); if (s) x.pn = s; else delete x.pn; c.indsChanged(); }

  /* the strategy's explanations: a card beside the figure, never on the candles' newest part when there is room */
  var over = null;
  function hov(e) {
    var t = e.target.closest && e.target.closest('[data-tip]'); if (t === over) return; if (e.type === 'pointerover' && e.pointerType !== 'mouse' || e.type === 'focusin' && !t) return; if (!t || e.type === 'focusin' && !t.matches(':focus-visible')) { bye(); return; }
    over = t; D.tip.innerHTML = t.getAttribute('data-tip').split('\n').map(function (l) { return '<p>' + (l.trim() ? rich(l) : '&nbsp;') + '</p>'; }).join(''); D.tip.hidden = false;
    var r = t.getBoundingClientRect(), o = D.pro.getBoundingClientRect(), k = (t.closest('.mk-dock') || D.pro).getBoundingClientRect(), w = D.tip.offsetWidth, h = D.tip.offsetHeight;
    var x = Math.max(k.left - o.left + 7, Math.min(k.right - o.left - w - 7, r.left - o.left + r.width / 2 - w / 2)), y = r.top - o.top - h - 8; if (y < 6) y = Math.min(o.height - h - 6, r.bottom - o.top + 8);
    D.tip.style.left = x + 'px'; D.tip.style.top = Math.max(6, y) + 'px';
  }
  function bye() { over = null; if (D) D.tip.hidden = true; }

  /* pine.js asks before it lays the tables on the candles; the 3D view asks the same */
  function takes(g) { var y = !!(g && g.x && g.x.id === P.Mokri.pid && g.sc && g.sc.T); if (y) soon(); return y; }
  /* for the tests: the whole dashboard of a picture as text */
  function html(sc, shut) { var d0 = D; D = { m: read(sc) }; try { var o = parts(D.m); return shut ? strip(o, D.m) : headHtml(o, D.m) + body(o, true); } finally { D = d0; } }
  P.MDash = { html: html, takes: takes, sync: sync, read: read, parts: parts, state: function () { return D && { on: !D.dock.hidden || !D.bar.hidden, open: !D.dock.hidden, bar: !D.bar.hidden, m: D.m, o: D.o }; } };
  function start() { if (!P.app || !P.app.on) { setTimeout(start, 120); return; } ['active', 'inds', 'grid', 'sym', 'tf', 'data', 'lang', 'ready', 'tick'].forEach(function (n) { P.app.on(n, soon); }); window.addEventListener('resize', soon); window.addEventListener('keydown', function (e) { if (e.key === 'Escape') bye(); }); soon(); }
  start();
})();
