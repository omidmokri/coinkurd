/* entekhab.net/market: keyboard shortcuts. Author: Omid Dabbaghchi Mokri
   owner 2026-12-14: shortcuts like TradingView's for the whole page, each one changeable by the visitor on a page under
   Tools (the keys are kept with the visitor's other settings, in ek_keys). A key is read by its place on the keyboard
   (event.code), so Alt+T or Ctrl+Z also work with the Persian, Kurdish or Arabic keyboard on.
   app.js asks P.keys.match(event) which action a key press means and runs it; the actions in RUN below are run here.
   The window (Tools ▸ Keyboard shortcuts, or «?») is laid out like TradingView's: groups, a search box, the names of both
   Windows and Mac. New words are in w_keys.js. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, d = document;
  var ACTS = [
    ['undo', ['Ctrl+Z']], ['redo', ['Ctrl+Y', 'Ctrl+Shift+Z']], ['save', ['Ctrl+S']], ['palette', ['Ctrl+K']], ['symbol', []],
    ['inds', ['/']], ['alert', ['Alt+A']], ['shot', ['Alt+S']], ['full', ['Shift+F']], ['maxc', ['Alt+Enter']], ['live', ['Alt+Shift+ArrowLeft']], ['reset', ['Alt+R']],
    ['trend', ['Alt+T']], ['hline', ['Alt+H']], ['hray', ['Alt+J']], ['vline', ['Alt+V']], ['cross', ['Alt+C']], ['fib', ['Alt+F']], ['rect', ['Alt+Shift+R']],
    ['del', ['Delete', 'Backspace']], ['hideDraw', ['Ctrl+Alt+H']], ['hideInds', ['Ctrl+Alt+I']], ['keys', ['Ctrl+/', 'Shift+/']],
    ['scInv', ['Alt+I']], ['scLog', ['Alt+L']], ['scPct', ['Alt+P']],
    ['goto', ['Alt+G']], ['watch', ['Alt+W']], ['zoomIn', ['Ctrl+ArrowUp']], ['zoomOut', ['Ctrl+ArrowDown']], ['barL', ['ArrowLeft']], ['barR', ['ArrowRight']],
    ['interval', [',']], ['farL', ['Ctrl+ArrowLeft']], ['farR', ['Ctrl+ArrowRight']], ['wNext', ['Space']], ['wPrev', ['Shift+Space']]
  ];
  /* Dec 26, 2026: Ctrl+H and Ctrl+V left the defaults: Ctrl+V is «paste the copied drawing», and one key can't be two things */
  var CODE = { Slash: '/', NumpadDivide: '/', Backslash: '\\', IntlBackslash: '\\', Comma: ',', Period: '.', Minus: '-', NumpadSubtract: '-', Equal: '=', NumpadAdd: '=',
    BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backquote: '`', NumpadEnter: 'Enter' };
  var NAMED = /^(Arrow(Left|Right|Up|Down)|F([1-9]|1[0-2])|Delete|Backspace|Enter|Home|End|PageUp|PageDown|Insert|Space)$/;
  var OK = /^(Ctrl\+)?(Alt\+)?(Shift\+)?([A-Z0-9\/\\,.\-=\[\];'`]|Arrow(Left|Right|Up|Down)|F([1-9]|1[0-2])|Delete|Backspace|Enter|Home|End|PageUp|PageDown|Insert|Space)$/;
  var map = null, rev = {};

  function keyName(e) {
    var c = e.code || '', k = e.key || '', m;
    if ((m = /^Key([A-Z])$/.exec(c))) return m[1];
    if ((m = /^(?:Digit|Numpad)(\d)$/.exec(c))) return m[1];
    if (CODE[c]) return CODE[c];
    if (NAMED.test(c)) return c;
    if (/^[a-z0-9]$/i.test(k)) return k.toUpperCase();
    if (k === ' ') return 'Space';
    if (NAMED.test(k)) return k;
    if (k.length === 1 && '/\\,.-=[];\'`'.indexOf(k) >= 0) return k;
    return null;
  }
  function combo(e) {
    if (/^(Control|Alt|AltGraph|Shift|Meta|OS|CapsLock|Escape|Tab|Dead|Process|Unidentified)$/.test(e.key || '') || /^(Control|Alt|Shift|Meta|OS)/.test(e.code || '')) return null;
    var k = keyName(e); if (!k) return null;
    return (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + k;
  }
  function store() { return P.store; }
  function index() { rev = {}; Object.keys(map).forEach(function (a) { map[a].forEach(function (c) { if (!rev[c]) rev[c] = a; }); }); }
  function load() {
    var u = null; try { u = store() && store().get('ek_keys', null); } catch (e) { }
    if (!u || typeof u !== 'object') u = null;
    map = {};
    var mine = {};                                    /* keys the visitor set: a new default key never takes one of them (Omid Dabbaghchi Mokri) */
    ACTS.forEach(function (a) {
      var v = u && Array.isArray(u[a[0]]) ? u[a[0]].filter(function (c, i, l) { return typeof c === 'string' && OK.test(c) && l.indexOf(c) === i; }).slice(0, 4) : null;
      map[a[0]] = v; if (v) v.forEach(function (c) { mine[c] = 1; });
    });
    ACTS.forEach(function (a) { if (!map[a[0]]) map[a[0]] = a[1].filter(function (c) { return !mine[c]; }); });
    index();
  }
  function keep() {
    var o = {};
    ACTS.forEach(function (a) { if (map[a[0]].join('|') !== a[1].join('|')) o[a[0]] = map[a[0]].slice(); });
    try { if (store()) store().set('ek_keys', o); } catch (e) { }
    index();
  }
  addEventListener('storage', function (e) { if (e.key === 'ek_keys') map = null; });
  addEventListener('ek:sync', function () { map = null; });

  var MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  var ARW = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };
  function parts(c, mac) {
    return c.split('+').map(function (p) {
      if (p === 'Ctrl') return mac ? '⌘' : 'Ctrl'; if (p === 'Alt') return mac ? '⌥' : 'Alt'; if (p === 'Shift') return mac ? '⇧' : 'Shift'; if (p === 'Space' && P.app) return P.app.T('kx_space');
      if (mac && p === 'Backspace') return '⌫'; if (mac && p === 'Enter') return '⏎'; return ARW[p] || p;
    });
  }
  function show(c) { return parts(c, MAC).join(MAC ? '' : ' + '); }

  P.keys = {
    rec: null,
    match: function (e) { if (!map) load(); var c = combo(e); return c ? rev[c] || null : null; },
    /* the first key of a drawing tool, as TradingView prints it in its tool menus («Alt + T») */
    tool: function (t) { if (!map) load(); return map[t] && map[t].length ? show(map[t][0]) : ''; },
    list: function () { if (!map) load(); return ACTS.map(function (a) { return [a[0], map[a[0]].slice()]; }); },
    show: show,
    /* the rows of the help panel's short table: the keys in use now */
    help: function () {
      if (!map) load();
      var one = function (a) { return map[a].length ? map[a].map(show).join(' · ') : ''; };
      var draw = ['trend', 'hline', 'hray', 'vline', 'cross', 'fib', 'rect'].map(one).filter(Boolean).join(' · ');
      return [['A–Z', 'shSearch'], [draw, 'shDraw'], ['Esc', 'shEsc'], [one('del'), 'shDel'], [[one('undo'), one('redo')].filter(Boolean).join(' · '), 'shUndo']].filter(function (r) { return r[0]; });
    }
  };

  /* ================================================================ the actions run here */
  function chart() { var A = P.app, c = A && A.active && A.active(); return c && c.chart ? c : null; }
  function shift(c, k) { var ts = c.chart.timeScale(), r = ts.getVisibleLogicalRange(); if (!r) return false; var w = (r.to - r.from) * k; ts.setVisibleLogicalRange({ from: r.from + w, to: r.to + w }); return true; }
  /* the next market of the watchlist that is open beside the chart; with the panel shut, of «My watchlist» */
  function step(c, k) {
    if (c.replay || c.blind) return false; var L = [].map.call(d.querySelectorAll('.pm-wl .pm-wr[data-s]'), function (x) { return x.getAttribute('data-s'); }); if (!L.length) L = P.watchSyms ? P.watchSyms() : [];
    if (!L.length) { P.app.toast(P.app.T('kx_noList')); return true; } var i = L.indexOf(c.cfg.sym); P.app.applySym(L[i < 0 ? (k > 0 ? 0 : L.length - 1) : (i + k + L.length) % L.length]); return true;
  }
  var RUN = {
    interval: function (c) { if (c.blind) return false; interval(''); return true; }, farL: function (c) { return !c.replay && shift(c, -0.5); }, farR: function (c) { return !c.replay && shift(c, 0.5); },
    wNext: function (c) { return step(c, 1); }, wPrev: function (c) { return step(c, -1); }
  };
  function digits(s) { return String(s).replace(/[۰-۹]/g, function (x) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(x); }).replace(/[٠-٩]/g, function (x) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(x); }); }
  /* what is typed → a timeframe, as TradingView reads it: a bare number is minutes (240 is 4 hours), then S, H, D, W, M; a small m is minutes too */
  function tfOf(t) {
    var m = /^(\d{1,5})?\s*(s|m|h|d|w|M|S|H|D|W|mo)?$/.exec(digits(t).trim()); if (!m || (!m[1] && !m[2])) return null; var n = +(m[1] || 1), u = m[2] || 'm'; if (!n) return null; u = u === 'mo' ? 'M' : u === 'M' ? 'M' : u.toLowerCase();
    if (u === 's' && n % 60 === 0) { n /= 60; u = 'm'; } if (u === 'm' && n % 60 === 0) { n /= 60; u = 'h'; } if (u === 'h' && n % 24 === 0) { n /= 24; u = 'd'; } if (u === 'd' && n === 7) { n = 1; u = 'w'; }
    return P.parseTF && P.parseTF(n + u) ? n + u : null;
  }
  /* «Change interval»: a digit pressed over the chart opens it with that digit already in the box */
  function interval(first) {
    var A = P.app, T = A.T, c = chart(); if (!c) return;
    var f = A.h('<form class="pm-ask pm-kiv"><input class="pm-in" dir="ltr" maxlength="7" autocomplete="off" spellcheck="false"><p class="pm-note" role="status"></p><div class="pm-row"><button class="pm-btn pri" type="submit"></button></div></form>'), inp = f.querySelector('input'), say = f.querySelector('p');
    f.querySelector('button').textContent = T('ok'); inp.value = first; inp.setAttribute('aria-label', T('kb_interval'));
    function paint() {
      var tf = tfOf(inp.value), I = P.inst ? P.inst(c.cfg.sym) : null, no = tf && I && I.minSec > P.parseTF(tf).sec;
      say.textContent = !inp.value.trim() ? T('kx_ivHint') : !tf ? T('kx_ivBad') : no ? T('kx_ivNo', { tf: '\u2066' + A.tfLabel(tf) + '\u2069' }) : T('kx_ivTo', { tf: '\u2066' + A.tfLabel(tf) + '\u2069' }); f._tf = no ? null : tf; f.querySelector('button').disabled = !f._tf;
    }
    inp.oninput = paint; f.onsubmit = function (e) { e.preventDefault(); var tf = f._tf; if (!tf) return; A.closeModal(); (A.st().sync && A.st().sync.tf ? A.cells() : [c]).forEach(function (x) { if (!x.blind) x.setTF(tf); }); A.paintTop(); };
    paint(); A.modal(T('kb_interval'), f, { nofocus: 1 }); inp.focus(); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (er) { }
  }
  d.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || P.keys.rec || e.isComposing || !d.getElementById('pro')) return; var t = e.target, el = t && t.closest ? t : null;
    if (el && (t.isContentEditable || el.closest('input,textarea,select,[contenteditable]'))) return; if (d.querySelector('#pro .pm-modal')) return; var c = chart(); if (!c) return;
    var a = P.keys.match(e), num = /^(?:Digit|Numpad)(\d)$/.exec(e.code || '');
    if (a && RUN[a]) {
      if ((e.code === 'Space' || e.code === 'Enter') && el && el.closest('button,a,summary,[role=button],[role=menuitem]')) return;      /* there the key presses the button */
      if (RUN[a](c) === false) return; e.preventDefault(); e.stopImmediatePropagation(); return;
    }
    if (!a && num && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && !c.blind) { e.preventDefault(); e.stopImmediatePropagation(); interval(num[1]); }
  });

  /* ================================================================ the shortcuts window (Tools ▸ Keyboard shortcuts, or «?») */
  /* keys that can't be given to an action: the browser acts on them before the page hears of it, or everybody needs them there */
  var KEPT = {
    tab: ['Ctrl+N', 'Ctrl+T', 'Ctrl+W', 'Ctrl+Shift+N', 'Ctrl+Shift+T', 'Ctrl+Shift+W', 'Ctrl+F4', 'Alt+F4', 'Ctrl+1', 'Ctrl+2', 'Ctrl+3', 'Ctrl+4', 'Ctrl+5', 'Ctrl+6', 'Ctrl+7', 'Ctrl+8', 'Ctrl+9', 'Ctrl+Q', 'Ctrl+Shift+Q'],
    load: ['F5', 'Ctrl+F5', 'Ctrl+R', 'Ctrl+Shift+R', 'Alt+ArrowLeft', 'Alt+ArrowRight', 'Alt+Home'], find: ['Ctrl+F', 'Ctrl+G', 'F3', 'Ctrl+L', 'Alt+D', 'F6'], page: ['Ctrl+P', 'Ctrl+D', 'Ctrl+J', 'Ctrl+O', 'Ctrl+U', 'Ctrl+=', 'Ctrl+-', 'Ctrl+0', 'Ctrl+Shift+Delete'],
    dev: ['F1', 'F10', 'F11', 'F12', 'Ctrl+Shift+I', 'Ctrl+Shift+J', 'Ctrl+Shift+C', 'Ctrl+Alt+Delete', 'Alt+Space'], clip: ['Ctrl+C', 'Ctrl+V', 'Ctrl+X', 'Ctrl+A'], rep: ['Shift+B', 'Shift+S', 'Shift+ArrowDown'], note: ['Alt+N']
  };
  function kept(c) { var k = Object.keys(KEPT).filter(function (x) { return KEPT[x].indexOf(c) >= 0; })[0]; return k || null; }
  /* group → its actions in order; ['=name', keys…] is a key that is always the same; the mouse's row names its gesture instead */
  var GROUPS = [
    ['chart', ['palette', 'symbol', 'interval', 'inds', 'goto', 'save', 'undo', 'redo', 'shot', 'full', 'keys', ['=notes', 'Alt+N'], ['=esc', 'Escape']]],
    ['view', ['barL', 'barR', 'farL', 'farR', 'live', 'zoomIn', 'zoomOut', 'reset', 'maxc', 'scInv', 'scLog', 'scPct']],
    ['draw', ['trend', 'hline', 'hray', 'vline', 'cross', 'fib', 'rect', 'del', ['=copy', 'Ctrl+C'], ['=paste', 'Ctrl+V'], ['=nudge', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], 'hideDraw', 'hideInds']],
    ['watch', ['wNext', 'wPrev', 'watch']], ['alerts', ['alert']],
    ['replay', [['=rpPlay', 'Space', 'Shift+ArrowDown'], ['=rpNext', 'ArrowRight'], ['=rpPrev', 'ArrowLeft'], ['=rpBuy', 'Shift+B'], ['=rpSell', 'Shift+S']]],
    ['mouse', ['*wheel', '*drag', '*scale', '*scale2', '*candle', '*pane', '*right', '*ctrl', '*shift']]
  ];
  var TYPED = { symbol: 'A – Z', interval: '0 – 9' };                              /* what starts it by simply being typed */
  var CSS = '#pro .pm-mbox.wide.pm-kxw{width:min(960px,100%)}.pm-kx{display:flex;flex-direction:column;gap:10px}.pm-kx p{margin:0}.pm-kxh{display:flex;flex-wrap:wrap;gap:8px;align-items:center;position:sticky;top:-10px;z-index:2;background:#131315;padding:10px 0;margin-top:-10px}.pm-kxh .pm-in{flex:1 1 220px;width:auto}.pm-kxh .pm-seg button{padding:5px 14px;font-size:12.5px}#pro.pm-light .pm-kxh{background:#fff}' +
    '.pm-kxm{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 11px;border-radius:10px;background:rgba(247,147,26,.1);border-inline-start:3px solid var(--acc);font-size:12.5px;line-height:1.7}#pro .pm-kxm{background:#241a0e}#pro.pm-light .pm-kxm{background:#fff4e5}.pm-kxm:empty{display:none}.pm-kxm span{flex:1 1 200px}' +
    '.pm-kxg{columns:2;column-gap:26px}.pm-kxg section{break-inside:avoid;margin-bottom:14px}.pm-kxg h4{margin:0 0 2px;font-size:12px;color:var(--acc);font-weight:700}.pm-kxn{font-size:11.5px;color:var(--mute)}' +
    '.pm-kxr{display:flex;align-items:center;gap:8px;min-height:36px;padding:4px 0;border-bottom:1px solid var(--line);font-size:13px}.pm-kxr>span:first-child{flex:1;min-width:0;line-height:1.45}.pm-kxk{display:inline-flex;flex-wrap:wrap;gap:3px 6px;align-items:center;justify-content:flex-end;color:var(--mute);font-size:11.5px}.pm-kxk bdi{display:inline-flex;gap:3px}' +
    '.pm-kxk kbd,.pm-kxe kbd{font:600 11.5px "Space Grotesk",Vazirmatn,sans-serif;border:1px solid rgba(255,255,255,.18);border-bottom-width:2px;border-radius:6px;padding:2px 7px;background:#1c1c20;color:#ececE6;white-space:nowrap}#pro.pm-light .pm-kxk kbd,#pro.pm-light .pm-kxe kbd{background:#f4f4f1;border-color:#cfcfca;color:#20201e}' +
    '.pm-kxb{border:0;background:none;color:var(--mute);font:inherit;font-size:12px;cursor:pointer;padding:4px 2px;min-width:44px;text-align:end}.pm-kxb:hover,.pm-kxr.on .pm-kxb{color:var(--acc)}.pm-kxr .fx{min-width:44px;text-align:end;font-size:11px;color:var(--mute);opacity:.7}' +
    '.pm-kxe{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 10px 10px;border-bottom:1px solid var(--line);background:rgba(255,255,255,.03);font-size:12.5px}.pm-kxe div{display:inline-flex;align-items:center;gap:6px}.pm-kxe .rec{border-color:var(--acc);color:var(--acc)}.pm-kxr i{font-style:normal;width:6px;height:6px;border-radius:50%;background:var(--acc);display:inline-block;margin-inline-start:6px;vertical-align:middle}' +
    '@media (max-width:760px){.pm-kxg{columns:1}}';
  function css() { if (d.getElementById('pm-kbcss')) return; var s = d.createElement('style'); s.id = 'pm-kbcss'; s.textContent = CSS; d.head.appendChild(s); }

  P.keysDialog = function () {
    var A = P.app; if (!A) return; if (!map) load(); css();
    var T = A.T, esc = A.esc, mac = MAC, open = null, ask = null, BACK = [], q = '';
    var box = A.h('<div class="pm-kx"><p class="pm-note"></p><div class="pm-kxh"><input class="pm-in" type="search" autocomplete="off" spellcheck="false"><div class="pm-seg" role="group"><button type="button" data-os="0">Windows</button><button type="button" data-os="1">Mac</button></div><button type="button" class="pm-btn sm" data-reset></button><div class="pm-kxm" role="status"></div></div><div class="pm-kxg"></div></div>');
    var list = box.querySelector('.pm-kxg'), msg = box.querySelector('.pm-kxm'), inp = box.querySelector('input');
    box.querySelector('p').textContent = T('kx_note'); inp.placeholder = T('kx_find'); inp.setAttribute('aria-label', T('kx_find')); box.querySelector('[data-reset]').textContent = T('kx_resetAll');
    function stopRec() { if (P.keys.rec) { d.removeEventListener('keydown', P.keys.rec, true); P.keys.rec = null; } }
    function kbds(c) { return '<bdi dir="ltr">' + parts(c, mac).map(function (x) { return '<kbd>' + esc(x) + '</kbd>'; }).join('') + '</bdi>'; }
    function keysHtml(L, typed) { var a = L.map(kbds); if (typed) a.unshift('<bdi dir="ltr"><kbd>' + esc(typed) + '</kbd></bdi>'); return a.length ? a.join('<span>' + esc(T('kx_or')) + '</span>') : '<span>' + esc(T('kx_none')) + '</span>'; }
    function dflt(id) { return ACTS.filter(function (a) { return a[0] === id; })[0][1]; }
    function changed(id) { return map[id].join('|') !== dflt(id).join('|'); }
    function say(t, undo) {
      msg.innerHTML = ''; if (!t) return; msg.appendChild(A.h('<span></span>')).textContent = t;
      if (undo && BACK.length) { var b = A.h('<button type="button" class="pm-btn sm" data-undo></button>'); b.textContent = T('kx_undo'); b.onclick = function () { map = JSON.parse(BACK.pop()); keep(); ask = null; say(T('kx_undone')); paint(); }; msg.appendChild(b); }
    }
    function snap() { BACK.push(JSON.stringify(map)); if (BACK.length > 20) BACK.shift(); }
    function hay(name, L, typed) { return norm(name + ' ' + L.map(function (c) { return parts(c, false).join('+') + ' ' + parts(c, false).join(' ') + ' ' + parts(c, true).join(''); }).join(' ') + ' ' + (typed || '')); }
    function norm(s) { return String(s).toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u200f]/g, ' ').replace(/[ًٌٍَُِّْ]/g, ''); }
    function hit(h) { return !q || norm(q).split(/\s+/).filter(Boolean).every(function (w) { return h.indexOf(w) >= 0; }); }
    function paint() {
      var known = {}, html = '', n = 0; GROUPS.forEach(function (g) { g[1].forEach(function (x) { known[x] = 1; }); }); var extra = ACTS.map(function (a) { return a[0]; }).filter(function (x) { return !known[x]; });      /* an action added to ACTS later stands in the first group */
      GROUPS.forEach(function (g, gi) {
        var rows = ''; g[1].concat(gi ? [] : extra).forEach(function (x) {
          if (typeof x !== 'string') { var nm = T('kx_' + x[0].slice(1)); if (hit(hay(nm, x.slice(1)))) { n++; rows += '<div class="pm-kxr" data-fix="' + x[0].slice(1) + '"><span>' + esc(nm) + '</span><span class="pm-kxk">' + (x[0] === '=nudge' ? '<bdi dir="ltr">' + x.slice(1).map(function (c) { return '<kbd>' + ARW[c] + '</kbd>'; }).join('') + '</bdi>' : keysHtml(x.slice(1).map(function (c) { return c === 'Escape' ? 'Esc' : c; }))) + '</span><span class="fx">' + esc(T('kx_fixed')) + '</span></div>'; } return; }
          if (x.charAt(0) === '*') { var m = T('kx_m_' + x.slice(1)), h = T('kx_g_' + x.slice(1)); if (hit(norm(m + ' ' + h))) { n++; rows += '<div class="pm-kxr"><span>' + esc(m) + '</span><span class="pm-kxk">' + esc(h).replace(/\[(\w+)\]/g, function (_, c) { return kbds(c); }) + '</span></div>'; } return; }
          if (!map[x]) return; var name = T('kb_' + x), on = open === x; if (!on && !hit(hay(name, map[x], TYPED[x]))) return; n++;
          rows += '<div class="pm-kxr' + (on ? ' on' : '') + '" data-id="' + x + '"><span>' + esc(name) + (changed(x) ? '<i title="' + esc(T('kx_changed')) + '"></i>' : '') + '</span><span class="pm-kxk">' + keysHtml(map[x], TYPED[x]) + '</span><button type="button" class="pm-kxb" data-ed="' + x + '" aria-expanded="' + on + '" aria-label="' + esc(T(on ? 'kx_done' : 'kx_edit') + ': ' + name) + '">' + esc(T(on ? 'kx_done' : 'kx_edit')) + '</button></div>';
          if (on) rows += '<div class="pm-kxe">' + map[x].map(function (c, i) { return '<div>' + kbds(c) + '<button type="button" class="pm-btn sm" data-rm="' + i + '">' + esc(T('kbRm')) + '</button></div>'; }).join('') +
            (ask ? '<div><button type="button" class="pm-btn sm pri" data-take>' + esc(T('kx_take')) + '</button><button type="button" class="pm-btn sm" data-no>' + esc(T('cancel')) + '</button></div>' : '<button type="button" class="pm-btn sm' + (P.keys.rec ? ' rec' : '') + '" data-add>' + esc(T(P.keys.rec ? 'kbPress' : 'kx_new')) + '</button>') + (changed(x) ? '<button type="button" class="pm-btn sm" data-one>' + esc(T('kx_resetOne')) + '</button>' : '') + '</div>';
        });
        if (rows) html += '<section data-g="' + g[0] + '"><h4>' + esc(T('kx_h_' + g[0])) + '</h4>' + (g[0] === 'replay' ? '<div class="pm-kxn">' + esc(T('kx_repN')) + '</div>' : '') + rows + '</section>';
      });
      list.innerHTML = html || '<p class="pm-enote">' + esc(T('kx_nothing')) + '</p>'; list.style.columns = n < 8 ? 'auto' : '';
      [].forEach.call(box.querySelectorAll('[data-os]'), function (b) { var on = (b.getAttribute('data-os') === '1') === mac; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    }
    function put(id, c) {
      snap(); var was = rev[c]; if (was && was !== id) map[was] = map[was].filter(function (x) { return x !== c; });
      if (map[id].indexOf(c) < 0) map[id].push(c); if (map[id].length > 4) map[id].shift(); keep(); say(was && was !== id ? T('kbMoved', { k: '\u2066' + show(c) + '\u2069', a: T('kb_' + was) }) : T('kbDone', { k: '\u2066' + show(c) + '\u2069' }) + (/^[A-Z]$/.test(c) ? ' ' + T('kx_letter') : ''), 1);
    }
    function record(id) {
      stopRec(); ask = null; say(T('kx_recHint'));
      var f = function (e) {
        e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        if (e.key === 'Escape') { e.preventDefault(); stopRec(); say(''); paint(); return; }
        var c = combo(e); if (!c) return; e.preventDefault();                          /* a modifier alone: wait for the key */
        var why = kept(c), k = '\u2066' + show(c) + '\u2069', was = rev[c]; stopRec();
        if (why) say(T(why === 'rep' || why === 'note' ? 'kx_ours' : 'kx_kept', { k: k, w: T('kx_w_' + why) })); else if (was === id) say(T('kbDone', { k: k })); else if (was) { ask = c; say(T('kx_taken', { k: k, a: T('kb_' + was) })); } else put(id, c);
        paint(); var b = list.querySelector('[data-take],[data-add]'); if (b) b.focus();
      };
      P.keys.rec = f; d.addEventListener('keydown', f, true); paint();
    }
    list.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return; var id = open;
      if (t.hasAttribute('data-ed')) { stopRec(); ask = null; id = t.getAttribute('data-ed'); open = open === id ? null : id; say(''); paint(); var b = list.querySelector('[data-ed="' + id + '"]'); if (b) b.focus(); return; }
      if (t.hasAttribute('data-add')) { if (P.keys.rec) { stopRec(); say(''); paint(); } else record(id); return; }
      if (t.hasAttribute('data-take')) { var c = ask; ask = null; put(id, c); paint(); return; } if (t.hasAttribute('data-no')) { ask = null; say(''); paint(); return; }
      stopRec(); ask = null;
      if (t.hasAttribute('data-rm')) { snap(); var x = map[id].splice(+t.getAttribute('data-rm'), 1)[0]; keep(); say(T('kx_removed', { k: '\u2066' + show(x) + '\u2069' }), 1); paint(); return; }
      if (t.hasAttribute('data-one')) { snap(); var lost = []; map[id] = dflt(id).slice(); map[id].forEach(function (k) { Object.keys(map).forEach(function (o) { if (o !== id && map[o].indexOf(k) >= 0) { map[o] = map[o].filter(function (v) { return v !== k; }); lost.push(T('kb_' + o)); } }); }); keep(); say(T('kx_oneDone', { a: T('kb_' + id) }) + (lost.length ? ' ' + T('kx_lost', { a: lost.join('، ') }) : ''), 1); paint(); }
    });
    box.querySelector('[data-reset]').onclick = function () { stopRec(); ask = null; snap(); map = {}; ACTS.forEach(function (a) { map[a[0]] = a[1].slice(); }); keep(); say(T('kbResetDone'), 1); paint(); };
    [].forEach.call(box.querySelectorAll('[data-os]'), function (b) { b.onclick = function () { mac = b.getAttribute('data-os') === '1'; paint(); }; });
    inp.oninput = function () { q = digits(inp.value); paint(); };
    paint(); var m = A.modal(T('shTitle'), box, { wide: 1, nofocus: 1, onclose: stopRec }); m.querySelector('.pm-mbox').classList.add('pm-kxw'); if (!('ontouchstart' in window)) setTimeout(function () { inp.focus(); }, 30);
  };

  /* ---- words (the site's four; other languages fall back to English) */
  var W = {
    en: { kbNote: 'Each action can have up to four keys. Press + and then the keys you want; a key that belongs to another action moves here. Your keys are saved with your other settings.',
      kbAdd: 'Add a key', kbRm: 'Remove', kbPress: 'Press the keys…', kbReset: 'Back to the defaults', kbResetDone: 'The default keys are back.', kbDone: '{k} is set.',
      kbMoved: '{k} was the key of “{a}” and now belongs to this action.', kbSaved: 'Saved', kbMenu: 'Keyboard shortcuts',
      kb_scInv: 'Invert the price scale', kb_scLog: 'Logarithmic price scale', kb_scPct: 'Percentage price scale', kb_goto: 'Go to date', kb_watch: 'Add symbol to watchlist', kb_zoomIn: 'Zoom in', kb_zoomOut: 'Zoom out', kb_barL: 'Move the chart one bar left', kb_barR: 'Move the chart one bar right',
      kb_undo: 'Undo', kb_redo: 'Redo', kb_save: 'Save the layout', kb_palette: 'Search commands', kb_symbol: 'Symbol search', kb_inds: 'Indicators',
      kb_alert: 'New alert', kb_shot: 'Picture of the chart', kb_full: 'Full screen', kb_maxc: 'One chart of the layout full size, and back', kb_live: 'Back to the live candle', kb_reset: 'Reset chart view', kb_trend: 'Trend line',
      kb_hline: 'Horizontal line', kb_vline: 'Vertical line', kb_hray: 'Horizontal ray', kb_cross: 'Cross line', kb_fib: 'Fibonacci retracement', kb_rect: 'Rectangle', kb_del: 'Delete the selected drawing',
      kb_hideDraw: 'Hide or show the drawings', kb_hideInds: 'Hide or show the indicators', kb_keys: 'This shortcuts page' },
    fa: { kbNote: 'هر کار می‌تواند تا چهار کلید داشته باشد. + را بزنید و بعد کلیدهای دلخواه را فشار دهید. کلیدی که مال کار دیگری باشد به این کار منتقل می‌شود. کلیدهای شما همراه بقیهٔ تنظیمات‌تان ذخیره می‌شوند.',
      kbAdd: 'افزودن کلید', kbRm: 'حذف', kbPress: 'کلید را بزنید…', kbReset: 'برگشت به کلیدهای پیش‌فرض', kbResetDone: 'کلیدهای پیش‌فرض برگشتند.', kbDone: '{k} تنظیم شد.',
      kbMoved: '{k} قبلاً کلید «{a}» بود و حالا مال این کار است.', kbSaved: 'ذخیره شد', kbMenu: 'کلیدهای میان‌بر',
      kb_scInv: 'وارونه کردن مقیاس قیمت', kb_scLog: 'مقیاس لگاریتمی', kb_scPct: 'مقیاس درصدی', kb_goto: 'رفتن به تاریخ', kb_watch: 'افزودن نماد به واچ‌لیست', kb_zoomIn: 'بزرگ‌نمایی', kb_zoomOut: 'کوچک‌نمایی', kb_barL: 'یک کندل به چپ', kb_barR: 'یک کندل به راست',
      kb_undo: 'آندو (برگشت)', kb_redo: 'ریدو (انجام دوباره)', kb_save: 'ذخیرهٔ چیدمان', kb_palette: 'جست‌وجوی فرمان‌ها', kb_symbol: 'جست‌وجوی نماد', kb_inds: 'اندیکاتورها',
      kb_alert: 'هشدار تازه', kb_shot: 'عکس چارت', kb_full: 'تمام‌صفحه', kb_maxc: 'بزرگ کردن یک چارت از چیدمان و برگشت', kb_live: 'برگشت به کندل زنده', kb_reset: 'بازنشانی نمای چارت', kb_trend: 'خط روند',
      kb_hline: 'خط افقی', kb_vline: 'خط عمودی', kb_hray: 'پرتو افقی', kb_cross: 'خط متقاطع', kb_fib: 'فیبوناچی اصلاحی', kb_rect: 'مستطیل', kb_del: 'حذف ترسیم انتخاب‌شده',
      kb_hideDraw: 'پنهان یا نمایان کردن ترسیم‌ها', kb_hideInds: 'پنهان یا نمایان کردن اندیکاتورها', kb_keys: 'همین صفحهٔ کلیدهای میان‌بر' },
    ckb: { kbNote: 'هەر کارێک دەتوانێت تا چوار کلیلی هەبێت. + دابگرە و پاشان ئەو کلیلانەی دەتەوێت. کلیلێک کە هی کارێکی ترە دەگوازرێتەوە بۆ ئەم کارە. کلیلەکانت لەگەڵ ڕێکخستنەکانی ترت پاشەکەوت دەکرێن.',
      kbAdd: 'زیادکردنی کلیل', kbRm: 'لابردن', kbPress: 'کلیلەکە دابگرە…', kbReset: 'گەڕانەوە بۆ کلیلە بنەڕەتییەکان', kbResetDone: 'کلیلە بنەڕەتییەکان گەڕانەوە.', kbDone: '{k} دانرا.',
      kbMoved: '{k} پێشتر کلیلی «{a}» بوو و ئێستا هی ئەم کارەیە.', kbSaved: 'پاشەکەوت کرا', kbMenu: 'کلیلە کورتەکان',
      kb_scInv: 'پێچەوانەکردنەوەی پێوەری نرخ', kb_scLog: 'پێوەری لۆگاریتمی', kb_scPct: 'پێوەری لەسەدی', kb_goto: 'چوون بۆ بەروار', kb_watch: 'زیادکردنی هێما بۆ لیستی چاودێری', kb_zoomIn: 'گەورەکردن', kb_zoomOut: 'بچووککردن', kb_barL: 'یەک مۆم بۆ چەپ', kb_barR: 'یەک مۆم بۆ ڕاست',
      kb_undo: 'گەڕانەوە (Undo)', kb_redo: 'دووبارەکردنەوە (Redo)', kb_save: 'پاشەکەوتکردنی ڕێکخستن', kb_palette: 'گەڕانی فەرمانەکان', kb_symbol: 'گەڕان بۆ هێما', kb_inds: 'ئیندیکاتۆرەکان',
      kb_alert: 'ئاگادارکردنەوەی نوێ', kb_shot: 'وێنەی چارت', kb_full: 'پڕ بە شاشە', kb_maxc: 'گەورەکردنی یەک چارت لە ڕیزبەندییەکە و گەڕانەوە', kb_live: 'گەڕانەوە بۆ مۆمی زیندوو', kb_reset: 'ڕێکخستنەوەی دیمەنی چارت', kb_trend: 'هێڵی ڕەوت',
      kb_hline: 'هێڵی ئاسۆیی', kb_vline: 'هێڵی ستوونی', kb_hray: 'تیشکی ئاسۆیی', kb_cross: 'هێڵی خاچ', kb_fib: 'فیبۆناچی گەڕانەوە', kb_rect: 'لاکێشە', kb_del: 'سڕینەوەی وێنەکێشانی هەڵبژێردراو',
      kb_hideDraw: 'شاردنەوە یان پیشاندانی وێنەکێشانەکان', kb_hideInds: 'شاردنەوە یان پیشاندانی ئیندیکاتۆرەکان', kb_keys: 'ئەم پەڕەی کلیلە کورتانە' },
    ar: { kbNote: 'يمكن لكل إجراء أن يحمل حتى أربعة مفاتيح. اضغط + ثم المفاتيح التي تريدها؛ والمفتاح الذي يخص إجراءً آخر ينتقل إلى هذا الإجراء. تُحفظ مفاتيحك مع بقية إعداداتك.',
      kbAdd: 'إضافة مفتاح', kbRm: 'إزالة', kbPress: 'اضغط المفاتيح…', kbReset: 'العودة إلى المفاتيح الافتراضية', kbResetDone: 'عادت المفاتيح الافتراضية.', kbDone: 'تم تعيين {k}.',
      kbMoved: 'كان {k} مفتاح «{a}» وأصبح الآن لهذا الإجراء.', kbSaved: 'تم الحفظ', kbMenu: 'اختصارات لوحة المفاتيح',
      kb_scInv: 'عكس مقياس السعر', kb_scLog: 'مقياس لوغاريتمي', kb_scPct: 'مقياس نسبة مئوية', kb_goto: 'الانتقال إلى تاريخ', kb_watch: 'إضافة الرمز إلى قائمة المراقبة', kb_zoomIn: 'تكبير', kb_zoomOut: 'تصغير', kb_barL: 'شمعة واحدة لليسار', kb_barR: 'شمعة واحدة لليمين',
      kb_undo: 'تراجع', kb_redo: 'إعادة', kb_save: 'حفظ التخطيط', kb_palette: 'بحث الأوامر', kb_symbol: 'بحث الرمز', kb_inds: 'المؤشرات',
      kb_alert: 'تنبيه جديد', kb_shot: 'صورة الرسم', kb_full: 'ملء الشاشة', kb_maxc: 'تكبير رسم واحد من التخطيط ثم العودة', kb_live: 'العودة إلى الشمعة الحية', kb_reset: 'إعادة ضبط عرض الرسم البياني', kb_trend: 'خط اتجاه',
      kb_hline: 'خط أفقي', kb_vline: 'خط عمودي', kb_hray: 'شعاع أفقي', kb_cross: 'خط متقاطع', kb_fib: 'تصحيح فيبوناتشي', kb_rect: 'مستطيل', kb_del: 'حذف الرسم المحدد',
      kb_hideDraw: 'إخفاء الرسومات أو إظهارها', kb_hideInds: 'إخفاء المؤشرات أو إظهارها', kb_keys: 'صفحة الاختصارات هذه' }
  };
  function words() { var S = P.STR; if (!S) return false; Object.keys(W).forEach(function (l) { if (S[l]) Object.assign(S[l], W[l]); }); return true; }
  if (!words()) d.addEventListener('DOMContentLoaded', words);
})();
