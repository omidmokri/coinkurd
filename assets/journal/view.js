/* Author: Omid Dabbaghchi Mokri. entekhab.net — /journal/: how the journal looks on this device: dark or light, one of five accents, three text sizes,
   two densities. Joins the page through window.JXMOD (see app.js); load it after core.js and before the other modules and app.js, view.css last.
   Kept in ek_jx_view_cache: the account never takes a key that ends in _cache (assets/account/merge.js), so each device keeps its own look.
   The choice sits as data-jv-… on #jx and on the journal's own dialogs and notices, never on the site's header or menu.
   How it works: view.css holds the variables of each look. A colour that is written out in a journal style sheet, or on one of its charts,
   goes through one function, tint(): the site's orange becomes the chosen accent; in the light tone greys turn over and colours are
   darkened until they reach 4.6 : 1 on the darkest light surface. With the first look (dark, orange, medium) nothing is changed.
   Tests: node tests/test_journal_view.mjs /tmp/jt */
(window.JXMOD = window.JXMOD || []).push(function (X) {
  'use strict';
  var KEY = 'ek_jx_view_cache', t = X.t, e = X.e, d = document, root = X.root;
  var OPT = { tone: ['dark', 'light'], acc: ['orange', 'gold', 'blue', 'violet', 'pink'], size: ['s', 'm', 'l'], dens: ['roomy', 'tight'] }, DEF = { tone: 'dark', acc: 'orange', size: 'm', dens: 'roomy' }, NUM = { s: 0.92, m: 1, l: 1.14 };
  /* each accent on the dark and on the light tone; the same figures stand in view.css */
  var ACC = { orange: ['#f7931a', '#944400'], gold: ['#eab308', '#6b5000'], blue: ['#38bdf8', '#075985'], violet: ['#a78bfa', '#5b21b6'], pink: ['#f472b6', '#9d174d'] }, SITE = [247, 147, 26], SOFT = ['255,195,107', '255,185,94', '226,178,122'], SURF = [232, 226, 215];

  X.words({
    jv_h: ['ظاهر ژورنال', 'ڕواڵەتی ژۆرناڵ', 'Look of the journal'], jv_p: ['فقط روی همین دستگاه می‌ماند و بقیهٔ سایت را عوض نمی‌کند.', 'تەنها لەم ئامێرەدا دەمێنێتەوە و بەشەکانی تری ماڵپەڕ ناگۆڕێت.', 'It stays on this device and does not change the rest of the site.'],
    jv_tone: ['زمینه', 'پاشبنەما', 'Background'], jv_dark: ['تیره', 'تاریک', 'Dark'], jv_light: ['روشن', 'ڕووناک', 'Light'], jv_acc: ['رنگ اصلی', 'ڕەنگی سەرەکی', 'Main colour'],
    jv_orange: ['نارنجی', 'پرتەقاڵی', 'Orange'], jv_gold: ['طلایی', 'زێڕین', 'Gold'], jv_blue: ['آبی', 'شین', 'Blue'], jv_violet: ['بنفش', 'وەنەوشەیی', 'Violet'], jv_pink: ['صورتی', 'پەمەیی', 'Pink'],
    jv_size: ['اندازهٔ نوشته', 'قەبارەی نووسین', 'Text size'], jv_s: ['ریز', 'بچووک', 'Small'], jv_m: ['معمولی', 'ئاسایی', 'Medium'], jv_l: ['درشت', 'گەورە', 'Large'], jv_dens: ['فاصله‌ها', 'بۆشاییەکان', 'Spacing'], jv_roomy: ['باز', 'فراوان', 'Roomy'], jv_tight: ['فشرده', 'چڕ', 'Compact'], jv_first: ['برگشت به ظاهر اول', 'گەڕانەوە بۆ ڕواڵەتی یەکەم', 'Back to the first look']
  });

  /* ---------------------------------------------------------------- what is kept, read back field by field */
  function clean(o) { var r = {}; Object.keys(OPT).forEach(function (k) { r[k] = o && typeof o === 'object' && OPT[k].indexOf(o[k]) >= 0 ? o[k] : DEF[k]; }); return r; }
  function read() { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch (x) { return clean(null); } }
  function first(o) { return Object.keys(DEF).every(function (k) { return o[k] === DEF[k]; }); }
  var S = read();

  /* ---------------------------------------------------------------- colours */
  function rgb(h) { h = h.replace('#', ''); if (h.length < 5) h = h.replace(/./g, '$&$&'); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function lum(c) { var a = c.map(function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
  function ratio(a, b) { a = lum(a); b = lum(b); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }
  function accent() { return rgb(ACC[S.acc][S.tone === 'light' ? 1 : 0]); }
  function tint(c) {
    var A = rgb(ACC[S.acc][0]), k = c.join(), lite = S.tone === 'light', hi = Math.max.apply(null, c), lo = Math.min.apply(null, c), v, f, o; if (k === SITE.join() || k === A.join()) return accent();
    if (S.acc !== 'orange' && SOFT.indexOf(k) >= 0) { c = A.map(function (x) { return Math.round(x + (255 - x) * 0.3); }); hi = 255; lo = 0; }
    if (!lite) return c; if (hi - lo <= 22) { v = (c[0] + c[1] + c[2]) / 3; v = Math.round(v < 96 ? 255 - v * 0.9 : Math.min(84, 24 + (255 - v) * 0.6)); return [v, Math.max(0, v - 2), Math.max(0, v - 5)]; }
    for (f = 1; f > 0.05; f -= 0.03) { o = c.map(function (x) { return Math.round(x * f); }); if (ratio(o, SURF) >= 4.6) return o; } return o;
  }
  /* every colour in a piece of CSS or in one canvas colour; the alpha stays as it was written */
  function paint(s) {
    return String(s).replace(/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|(rgba?\(\s*)(\d+)[\s,]+(\d+)[\s,]+(\d+)/gi, function (m, h, p, r, g, b) {
      if (!h) return p + tint([+r, +g, +b]).join(', '); var a = h.length === 8 ? h.slice(6) : h.length === 4 ? h[3] + h[3] : '', c = tint(rgb(h)); return a ? 'rgba(' + c.join(', ') + ', ' + (parseInt(a, 16) / 255).toFixed(3) + ')' : 'rgb(' + c.join(', ') + ')';
    });
  }
  function scale(s) { var k = NUM[S.size]; return k === 1 ? s : s.replace(/((?:^|[;\s])font(?:-size)?\s*:[^;]*?)(\d*\.?\d+)rem/gi, function (m, a, n) { return a + +(n * k).toFixed(4) + 'rem'; }); }
  function dress(s) { return scale(paint(s)); }

  /* the journal's own style sheets, written once more in the chosen look, in their own order; this one (view.css) is left out */
  function walk(L) {
    return Array.prototype.map.call(L, function (r) { return r.selectorText && r.style ? r.selectorText + '{' + dress(r.style.cssText) + '}' : r.media && r.cssRules ? '@media ' + r.media.mediaText + '{' + walk(r.cssRules) + '}' : ''; }).join('');
  }
  function sheets() {
    var out = ''; Array.prototype.forEach.call(d.styleSheets, function (s) { var n = s.ownerNode, mine = /\/assets\/journal\/(?!view\.)[\w-]+\.css/.test(s.href || '') || (n && n.hasAttribute && n.hasAttribute('data-jx')); if (!mine) return; try { out += walk(s.cssRules); } catch (x) { } }); return out;
  }
  function mark(el) { Object.keys(OPT).forEach(function (k) { el.setAttribute('data-jv-' + k, S[k]); }); }
  function apply() {
    var o = d.getElementById('jv-css'); if (first(S)) { if (o) o.remove(); } else { if (!o) { o = d.createElement('style'); o.id = 'jv-css'; d.head.appendChild(o); } o.textContent = sheets(); }
    mark(root); Array.prototype.forEach.call(d.querySelectorAll('.jx-m,.jx-toast'), mark);
  }

  /* ---------------------------------------------------------------- charts: a canvas of the journal (class jx-cv) takes its colours through paint().
     The trade chart of look.js draws itself and keeps a dark plate in both tones (view.css) */
  var CP = window.HTMLCanvasElement && window.HTMLCanvasElement.prototype, G0 = CP && CP.getContext;
  if (G0) CP.getContext = function (kind) { var c = G0.apply(this, arguments); if (c && kind === '2d' && this.classList.contains('jx-cv')) hook(c); return c; };
  function hook(c) {
    if (Object.prototype.hasOwnProperty.call(c, 'fillStyle')) return; var pr = Object.getPrototypeOf(c);
    ['fillStyle', 'strokeStyle'].forEach(function (k) { var q = pr && Object.getOwnPropertyDescriptor(pr, k); if (q && q.set && q.get) Object.defineProperty(c, k, { configurable: true, get: function () { return q.get.call(c); }, set: function (v) { q.set.call(c, typeof v === 'string' ? paint(v) : v); } }); });
  }
  var css0 = X.css; X.css = function (v, x) { return v === '--acc' ? ACC[S.acc][0] : css0(v, x); };

  /* ---------------------------------------------------------------- the block in the journal's settings */
  function group(k) {
    return '<div class="jv-r"><span id="jv-l-' + k + '">' + e(t('jv_' + k)) + '</span><div class="jx-seg" role="group" aria-labelledby="jv-l-' + k + '">' + OPT[k].map(function (v) { var on = S[k] === v; return '<button type="button" data-a="jvset" data-v="' + k + ':' + v + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '">' + (k === 'acc' ? '<i class="jv-dot" data-c="' + v + '" aria-hidden="true"></i>' : '') + e(t('jv_' + v)) + '</button>'; }).join('') + '</div></div>';
  }
  function block() { return '<h4>' + e(t('jv_h')) + '</h4><p class="jx-note">' + e(t('jv_p')) + '</p>' + Object.keys(OPT).map(group).join('') + (first(S) ? '' : '<div class="jx-row">' + X.btn('jvset', t('jv_first'), 's', ' data-v="first"') + '</div>'); }
  function add(m) { var f = m.querySelector('#jx-sf'); if (!f || m.querySelector('.jv-set')) return; var s = d.createElement('section'); s.className = 'jv-set'; s.innerHTML = block(); f.parentNode.insertBefore(s, f.nextSibling); }
  function put(o) { S = clean(o); try { if (first(S)) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(S)); } catch (x) { X.toast(t('i_full')); } show(); }
  function show() { apply(); var s = d.querySelector('.jv-set'); if (s) s.innerHTML = block(); X.body(); }
  X.acts.jvset = function (v) {
    var p = String(v).split(':'), o = clean(S), s; if (v === 'first') o = DEF; else if (!Object.prototype.hasOwnProperty.call(OPT, p[0]) || OPT[p[0]].indexOf(p[1]) < 0) return; else o[p[0]] = p[1];
    put(o); s = d.querySelector('.jv-set [data-v="' + (v === 'first' ? 'tone:dark' : p[0] + ':' + p[1]) + '"]'); if (s) s.focus();
  };
  new MutationObserver(function (L) { L.forEach(function (q) { Array.prototype.forEach.call(q.addedNodes, function (n) { if (n.nodeType !== 1 || !n.classList || !(n.classList.contains('jx-m') || n.classList.contains('jx-toast'))) return; mark(n); add(n); }); }); }).observe(d.body, { childList: true });
  window.addEventListener('storage', function (ev) { if (ev.key === KEY || ev.key === null) { S = read(); show(); } });
  if (d.readyState !== 'complete') window.addEventListener('load', function () { if (!first(S)) apply(); });      /* a style sheet that came late */
  apply(); window.JXV = { KEY: KEY, ACC: ACC, OPT: OPT, get: function () { return clean(S); }, set: put, dress: dress, paint: paint, ratio: ratio, rgb: rgb };
});
