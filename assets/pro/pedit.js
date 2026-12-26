/* entekhab.net/market — the script editor docked at the right of the chart, as TradingView's Pine Editor is.
   Author: Omid Dabbaghchi Mokri
   It writes the visitor's own Pine scripts (kept and run by upine.js) and puts them on the chart: the name with its state
   (unsaved, saved here, saved in the account), save, save as, rename, delete, open, a console that names the line of a mistake.
   It never shows or holds the code of anyone's private indicators. */
(function () {
  'use strict';
  var P = window.PRO; if (!P || !P.app || !P.UP) return;
  var d = document, A = P.app, U = P.UP, T = A.T, h = A.h, $ = A.$, $$ = A.$$, esc = A.esc, ic = A.ic;
  /* the unfinished text stays on this device (the name ends in _cache, so it never goes to the account) */
  var KEY = 'ek_pro_pedit_cache', OLDK = 'ek_pro_pedit', LH = 20;
  var V = P.store.get(KEY, null); if (!V || typeof V !== 'object') { V = P.store.get(OLDK, null) || {}; try { localStorage.removeItem(OLDK); } catch (e) { } }
  V = { id: typeof V.id === 'string' ? V.id : '', draft: typeof V.draft === 'string' ? V.draft : null };
  var NEW_IND = '//@version=6\nindicator("My script")\nplot(close)\n';
  var NEW_STR = '//@version=6\nstrategy("My strategy", overlay=true, margin_long=100, margin_short=100)\n\nlongCondition = ta.crossover(ta.sma(close, 14), ta.sma(close, 28))\nif (longCondition)\n    strategy.entry("My Long Entry Id", strategy.long)\n\nshortCondition = ta.crossunder(ta.sma(close, 14), ta.sma(close, 28))\nif (shortCondition)\n    strategy.entry("My Short Entry Id", strategy.short)\n';
  var view = null, logs = [], busy = false, kt = 0;
  function keepNow() { clearTimeout(kt); kt = 0; P.store.set(KEY, { id: V.id, draft: V.draft }); }
  function keep() { if (!kt) kt = setTimeout(keepNow, 400); }
  window.addEventListener('pagehide', function () { if (kt) keepNow(); });
  function cur() { return V.id ? U.get(V.id) : null; }
  function srcNow() { var c = cur(); return V.draft != null ? V.draft : c ? c.src : NEW_IND; }
  function dirty() { var c = cur(); return V.draft != null && (!c || V.draft !== c.src); }
  function titleOf(src) { var m = /(?:^|\n)[ \t]*(?:indicator|strategy|study)\s*\(\s*(?:title\s*=\s*)?(["'])((?:(?!\1)[^\n])*)\1/.exec(src); return m ? m[2].trim().slice(0, 80) : ''; }
  function isStratSrc(src) { return /(?:^|\n)[ \t]*strategy\s*\(/.test(src); }
  function isOver(src) { var m = /(?:^|\n)[ \t]*(?:indicator|strategy|study)\s*\([^\n]*/.exec(src); return m && /overlay\s*=\s*true/.test(m[0]) ? 1 : 0; }
  function onChart(id) { var a = A.active(); return !!a && a.cfg.inds.some(function (x) { return x.id === id; }); }

  /* ---------------------------------------------------------------- colouring (a layer under the text box) */
  var KW = /^(if|else|and|or|not|true|false|na|var|varip|for|to|by|in|while|switch|break|continue|import|export|method|type|enum)$/, TY = /^(float|int|bool|color|string|series|simple|const|array|matrix|map|line|label|box|table|linefill|polyline)$/;
  function paint(src) {
    var out = '', re = /(\/\/[^\n]*)|("[^"\n]*"?|'[^'\n]*'?)|(#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?)|(\b\d+\.?\d*(?:[eE][+-]?\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)(\s*\()?|([^\/"'#A-Za-z_0-9]+|.)/g, m;
    while ((m = re.exec(src))) {
      if (m[1]) out += '<i class="c">' + esc(m[1]) + '</i>';
      else if (m[2]) out += '<i class="s">' + esc(m[2]) + '</i>';
      else if (m[3]) out += '<i class="h" style="--hc:' + m[3].slice(0, 7) + '">' + esc(m[3]) + '</i>';
      else if (m[4]) out += '<i class="n">' + esc(m[4]) + '</i>';
      else if (m[5]) {
        var w = m[5], cls = KW.test(w) ? 'k' : TY.test(w) ? 't' : m[6] ? 'f' : /^(ta|math|strategy|input|color|plot|location|shape|hline|size|display|str|syminfo|timeframe|barstate|request|array|matrix|map|line|label|box|table|extend|xloc|yloc|position|format|barmerge|session|ticker|text|order|chart)\./.test(w) ? 'v' : w === 'open' || w === 'high' || w === 'low' || w === 'close' || w === 'volume' || w === 'time' || w === 'bar_index' || w === 'hl2' || w === 'hlc3' || w === 'ohlc4' ? 'b' : '';
        out += cls ? '<i class="' + cls + '">' + esc(w) + '</i>' : esc(w); if (m[6]) out += esc(m[6]);
      } else out += esc(m[7]);
    }
    return out;
  }

  /* ---------------------------------------------------------------- the console at the foot (TradingView's Pine console) */
  function stamp() { var t = new Date(); return ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2) + ':' + ('0' + t.getSeconds()).slice(-2); }
  function log(kind, text, line, col) { logs.push({ k: kind, t: stamp(), m: String(text).slice(0, 600), l: line || 0, c: col || 0 }); if (logs.length > 60) logs.shift(); drawLog(); }
  function drawLog() {
    if (!view) return; var c = $('.pm-pecon', view.el); c.innerHTML = '';
    logs.forEach(function (x) { var r = h('<div class="pm-pel ' + x.k + '"><time>' + x.t + '</time><span dir="auto"></span></div>'), s = $('span', r); s.textContent = x.m; if (x.l) { r.classList.add('go'); r.setAttribute('role', 'button'); r.tabIndex = 0; r.onclick = function () { goTo(x.l, x.c); }; r.onkeydown = function (e) { if (e.key === 'Enter') goTo(x.l, x.c); }; } c.appendChild(r); });
    c.scrollTop = c.scrollHeight;
  }
  function goTo(line, col) {
    var v = view.ta.value, p = 0; for (var i = 1; i < line; i++) { var q = v.indexOf('\n', p); if (q < 0) break; p = q + 1; } var e = v.indexOf('\n', p); p = Math.min(e < 0 ? v.length : e, p + Math.max(0, (col || 1) - 1));
    view.ta.focus({ preventScroll: true }); view.ta.setSelectionRange(p, p); var sc = $('.pm-pebox', view.el), y = (line - 1) * LH; if (y < sc.scrollTop + LH || y > sc.scrollTop + sc.clientHeight - 3 * LH) sc.scrollTop = Math.max(0, y - sc.clientHeight / 2); view.draw(); caret();
  }
  function caret() { if (!view) return; var ta = view.ta, b = ta.value.slice(0, ta.selectionStart), l = b.split('\n'); $('.pm-pepos', view.el).textContent = T('pe_pos', { l: l.length, c: l[l.length - 1].length + 1 }); }

  /* ---------------------------------------------------------------- the panel */
  function build(box) {
    var el = h('<div class="pm-pe" dir="ltr">' +
      '<div class="pm-peh"><button type="button" class="pm-tb pm-pepick"><b dir="auto"></b>' + ic('chev', 'sm') + '</button><span class="pm-pest" role="status" aria-live="polite" dir="auto"></span><span class="pm-grow"></span>' +
        '<button type="button" class="pm-btn pm-pesave" data-a="save"></button>' +
        '<button type="button" class="pm-btn pri pm-peadd" data-a="add"></button>' +
        '<button type="button" class="pm-ib" data-a="more">' + ic('menu') + '</button></div>' +
      '<div class="pm-pebox" lang="en"><div class="pm-pegut" aria-hidden="true"></div><div class="pm-pecode"><pre class="pm-pehl" aria-hidden="true"></pre>' +
        '<textarea class="pm-peta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off"></textarea></div></div>' +
      '<div class="pm-pefoot"><b></b><span class="pm-pepos pm-num"></span><span class="pm-grow"></span><small dir="auto"></small></div><div class="pm-pecon" role="log" aria-live="polite"></div></div>');
    box.appendChild(el); box.classList.add('pm-pein');
    var ta = $('.pm-peta', el), hl = $('.pm-pehl', el), gut = $('.pm-pegut', el), sc = $('.pm-pebox', el);
    view = { el: el, ta: ta, err: 0 };
    ta.setAttribute('aria-label', T('scriptEd'));
    $('[data-a="save"]', el).title = T('pe_save'); $('[data-a="more"]', el).title = T('pe_more'); $('[data-a="more"]', el).setAttribute('aria-label', T('pe_more'));
    $('.pm-pefoot b', el).textContent = T('pe_console');
    ta.value = srcNow();
    var LN = [], WD = 0;
    /* only the lines in sight are coloured, so a script of thousands of lines types as lightly as a short one */
    function draw() {
      var a = Math.max(0, Math.floor(sc.scrollTop / LH) - 12), z = Math.min(LN.length, a + Math.ceil(sc.clientHeight / LH) + 26), g = '', c = '';
      for (var i = a; i < z; i++) { g += '<span' + (i + 1 === view.err ? ' class="bad"' : '') + '>' + (i + 1) + '</span>'; c += '<div' + (i + 1 === view.err ? ' class="bad"' : '') + '>' + paint(LN[i].slice(0, 2000)) + '\n</div>'; }
      gut.innerHTML = '<div style="height:' + a * LH + 'px"></div>' + g; hl.innerHTML = c; hl.style.top = a * LH + 'px';
    }
    function sync() {
      LN = ta.value.split('\n'); var w = 0; for (var i = 0; i < LN.length; i++) if (LN[i].length > w) w = LN[i].length; var tabs = /\t/.test(ta.value); WD = Math.ceil((w + (tabs ? 24 : 2)) * view.cw) + 20;
      gut.style.minWidth = (String(LN.length).length + 2) + 'ch'; gut.style.height = LN.length * LH + 12 + 'px'; ta.style.height = Math.max(sc.clientHeight - 2, LN.length * LH + 12) + 'px'; ta.style.width = Math.max($('.pm-pecode', el).clientWidth, WD) + 'px'; hl.style.width = ta.style.width; draw();
    }
    var ruler = h('<span style="position:absolute;visibility:hidden;white-space:pre">0000000000</span>'); $('.pm-pecode', el).appendChild(ruler); view.cw = ruler.getBoundingClientRect().width / 10 || 8;
    view.sync = sync; view.draw = draw;
    ta.addEventListener('input', function () { V.draft = ta.value; view.err = 0; keep(); sync(); head(); caret(); });
    ['keyup', 'click', 'focus', 'select'].forEach(function (k) { ta.addEventListener(k, caret); });
    var raf = 0; sc.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; draw(); }); }, { passive: true });
    function put(text, a, b, sel) { ta.focus({ preventScroll: true }); ta.setSelectionRange(a, b); var ok = false; try { ok = d.execCommand(text === '' ? 'delete' : 'insertText', false, text); } catch (e) { } if (!ok) { ta.setRangeText(text, a, b, 'end'); ta.dispatchEvent(new Event('input')); } if (sel) ta.setSelectionRange(sel[0], sel[1]); }   /* through the browser's own undo */
    function block(f) { var v = ta.value, a = v.lastIndexOf('\n', ta.selectionStart - 1) + 1, e = ta.selectionEnd; if (e > a && v[e - 1] === '\n' && e > ta.selectionStart) e--; var z = v.indexOf('\n', e); if (z < 0) z = v.length; var t = v.slice(a, z).split('\n'), u = f(t).join('\n'); put(u, a, z, [a, a + u.length]); }
    ta.addEventListener('keydown', function (e) {
      e.stopPropagation(); var mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (mod && k === 's') { e.preventDefault(); save(false); return; }
      if (mod && e.key === 'Enter') { e.preventDefault(); save(true); return; }
      if (mod && (k === '/' || e.code === 'Slash')) { e.preventDefault(); block(function (L) { var all = L.every(function (x) { return !x.trim() || /^\s*\/\//.test(x); }); return L.map(function (x) { return all ? x.replace(/^(\s*)\/\/ ?/, '$1') : x.trim() ? '//' + x : x; }); }); return; }
      if (mod && k === 'o') { e.preventDefault(); openList(); return; }
      if (e.key === 'Tab') { e.preventDefault(); var a = ta.selectionStart, b = ta.selectionEnd; if (e.shiftKey) block(function (L) { return L.map(function (x) { return x.replace(/^(?: {1,4}|\t)/, ''); }); }); else if (ta.value.slice(a, b).indexOf('\n') >= 0) block(function (L) { return L.map(function (x) { return x ? '    ' + x : x; }); }); else put('    ', a, b); return; }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {             /* keep the indent; one more after a line that opens a block */
        var s0 = ta.selectionStart, line = ta.value.slice(ta.value.lastIndexOf('\n', s0 - 1) + 1, s0), ind = /^\s*/.exec(line)[0] + (/^\s*(?:if|else|for|while|switch|type|enum)\b/.test(line) || /=>\s*$/.test(line) || /=\s*(?:if|for|while|switch)\b/.test(line) ? '    ' : '');
        e.preventDefault(); put('\n' + ind, s0, ta.selectionEnd);
      }
    });
    $('.pm-pepick', el).onclick = function (e) { pick(e.currentTarget); };
    $('[data-a="save"]', el).onclick = function () { save(false); };
    $('[data-a="add"]', el).onclick = function () { save(true); };
    $('[data-a="more"]', el).onclick = function (e) { more(e.currentTarget); };
    if (window.ResizeObserver) new ResizeObserver(function () { if (el.isConnected) sync(); }).observe(sc);
    head(); drawLog(); setTimeout(function () { sync(); caret(); }, 0); U.warm();
  }
  var ST = { here: 'pe_sHere', account: 'pe_sAcc', going: 'pe_sGoing', offline: 'pe_sOff', quota: 'pe_sFull' };
  function head() {
    if (!view || !view.el.isConnected) return; var c = cur(), un = dirty(), w = c && !un ? U.where(c.id) : '', st = $('.pm-pest', view.el);
    $('.pm-pepick b', view.el).textContent = c ? c.name : titleOf(view.ta.value) || T('pe_untitled');
    st.textContent = un || !c ? T('pe_unsaved1') : T(ST[w] || 'pe_sHere'); st.className = 'pm-pest ' + (un || !c ? 'un' : w === 'account' || w === 'here' ? 'ok' : 'wait'); st.title = un ? T('pe_unsaved') : w === 'offline' ? T('pe_offT') : w === 'quota' ? T('pe_fullT') : '';
    $('[data-a="save"]', view.el).textContent = T('pe_saveB'); $('[data-a="save"]', view.el).disabled = !!c && !un;
    var ab = $('[data-a="add"]', view.el); ab.textContent = c && onChart(c.id) ? T('pe_upd') : T('pe_add'); ab.disabled = busy;
    var sm = $('.pm-pefoot small', view.el); if (U.signed()) sm.textContent = T('pe_acc'); else { sm.textContent = T('pe_guest') + ' '; var a = h('<a href="/me/"></a>'); a.textContent = T('pe_signin'); sm.appendChild(a); }
  }
  function load(id, src) {
    V.id = id || ''; V.draft = src != null ? src : null; if (view) view.err = 0; keepNow();
    if (view) { view.ta.value = srcNow(); view.ta.setSelectionRange(0, 0); $('.pm-pebox', view.el).scrollTop = 0; view.sync(); head(); caret(); }
  }
  function leave(go) { if (V.draft == null || V.draft === NEW_IND || V.draft === NEW_STR || !dirty()) { go(); return; } A.confirm(T('pe_discardT'), T('pe_discard'), go); }
  function fresh(src) { leave(function () { load('', src); }); }

  /* the name's menu, as TradingView's: save, copy, rename, new, open, the newest scripts */
  function pick(anchor) {
    var c = cur(), L = U.list(), items = [{ label: T('pe_saveB'), icon: 'save', hint: 'Ctrl+S', disabled: !!c && !dirty(), act: function () { save(false); } }, { label: T('pe_saveAs') + '…', icon: 'copy', act: saveAs }];
    if (c) items.push({ label: T('pe_rename') + '…', icon: 'edit', act: function () { rename(c.id); } });
    items.push({ sep: 1 }, { label: T('pe_newInd'), icon: 'plus', act: function () { fresh(NEW_IND); } }, { label: T('pe_newStr'), icon: 'plus', act: function () { fresh(NEW_STR); } }, { sep: 1 }, { label: T('pe_open') + '…', icon: 'fx', hint: 'Ctrl+O', act: openList });
    if (L.length) items.push({ head: T('pe_recent') }); else items.push({ label: T('pe_none'), disabled: true });
    L.slice(0, 6).forEach(function (s) { items.push({ label: s.name, icon: s.kind === 'str' ? 'bt' : 'fx', on: s.id === V.id, act: function () { if (s.id !== V.id) leave(function () { load(s.id); }); } }); });
    items.push({ sep: 1 }, { label: T('pe_ex'), icon: 'help', sub: P.script.EXAMPLES.map(function (x) { return { label: x[0], icon: isStratSrc(x[1]) ? 'bt' : 'fx', act: function () { fresh((/@version/.test(x[1]) ? '' : '//@version=6\n') + x[1]); } }; }) });
    A.menu(anchor, items);
  }
  function more(anchor) {
    var c = cur(), items = [{ label: T('pe_saveAs') + '…', icon: 'copy', act: saveAs }];
    if (c) items.push({ label: T('pe_rename') + '…', icon: 'edit', act: function () { rename(c.id); } }, { label: T('pe_del'), icon: 'trash', act: function () { del(c.id); } });
    if (c && onChart(c.id)) items.push({ label: T('pe_off'), icon: 'x', act: function () { offChart(c.id); } });
    items.push({ sep: 1 }, { label: T('pe_dl'), icon: 'down', act: function () { A.download((cur() ? cur().name : titleOf(view.ta.value) || 'script').replace(/[^\w\u0600-\u06ff -]+/g, '_') + '.pine', view.ta.value, 'text/plain'); } }, { label: T('pe_clearLog'), icon: 'trash', act: function () { logs = []; drawLog(); } }, { sep: 1 }, { label: T('pe_ref'), icon: 'help', act: ref });
    A.menu(anchor, items);
  }
  function offChart(id) { var a = A.active(); a.cfg.inds = a.cfg.inds.filter(function (x) { return x.id !== id; }); a.indsChanged(); head(); }
  function del(id, done) { var s = U.get(id); if (!s) return; A.confirm(T('pe_del'), T('pe_delQ', { n: s.name }) + (U.signed() ? ' ' + T('pe_delAcc') : ''), function () { var was = V.id === id; A.dropScript(id); if (was) load('', NEW_IND); log('i', T('pe_deletedN', { n: s.name })); if (done) done(); }, T('pe_delY')); }
  function rename(id, done) { var s = U.get(id); if (!s) return; A.ask(T('pe_rename'), s.name, function (v) { if (!v || v === s.name) { if (done) done(); return; } var r = U.put(id, { name: U.freeName(v, id) }); if (!r.ok) fault(r.why); else { A.cells().forEach(function (c) { if (c.cfg.inds.some(function (x) { return x.id === id; })) c.legend(); }); head(); } if (done) done(); }); }
  function saveAs() {
    var c = cur(), src = view.ta.value; A.ask(T('pe_saveAs'), U.freeName((c ? c.name : titleOf(src)) || T('pe_untitled')), function (v) { if (!v) return; store(null, U.freeName(v), src, function (id) { log('o', T('pe_savedN', { n: U.get(id).name })); }); });
  }

  /* «Open script», as TradingView's dialog: a search box and every script with its last change */
  function openList() {
    var f = h('<div class="pm-pelist"><input class="pm-in" type="search"><div class="pm-pels" role="list"></div><p class="pm-note"></p></div>'), q = $('input', f), box = $('.pm-pels', f); q.placeholder = T('pe_open'); q.setAttribute('aria-label', T('pe_open'));
    function row(s) {
      var r = h('<div class="pm-pelr' + (s.id === V.id ? ' on' : '') + '" role="listitem"><button type="button" class="pm-pelo">' + ic(s.kind === 'str' ? 'bt' : 'fx') + '<span><b><bdi></bdi></b><small></small></span></button><button type="button" class="pm-ib" data-a="ren">' + ic('edit') + '</button><button type="button" class="pm-ib" data-a="del">' + ic('trash') + '</button></div>');
      $('bdi', r).textContent = s.name; $('small', r).textContent = '\u2066' + A.fmtT(Math.floor(s.u / 1000)) + '\u2069 · ' + T(ST[U.where(s.id)] || 'pe_sHere') + (s.copy ? ' · ' + T('pe_twin') : ''); $('[data-a="ren"]', r).title = T('pe_rename'); $('[data-a="del"]', r).title = T('pe_del'); $('[data-a="ren"]', r).setAttribute('aria-label', T('pe_rename') + ' ' + s.name); $('[data-a="del"]', r).setAttribute('aria-label', T('pe_del') + ' ' + s.name);
      $('.pm-pelo', r).onclick = function () { A.closeModal(); if (s.id !== V.id) leave(function () { load(s.id); }); }; $('[data-a="ren"]', r).onclick = function () { A.closeModal(); rename(s.id, openList); }; $('[data-a="del"]', r).onclick = function () { A.closeModal(); del(s.id, openList); }; return r;
    }
    function paintL() { var t = q.value.trim().toLowerCase(), L = U.list().filter(function (s) { return !t || s.name.toLowerCase().indexOf(t) >= 0; }); box.innerHTML = ''; L.forEach(function (s) { box.appendChild(row(s)); }); if (!L.length) { var e = h('<p class="pm-empty"></p>'); e.textContent = T('pe_none'); box.appendChild(e); } }
    q.oninput = paintL; q.onkeydown = function (e) { if (e.key === 'Escape') return; e.stopPropagation(); if (e.key === 'Enter') { var b = $('.pm-pelo', box); if (b) b.click(); } };
    $('.pm-note', f).textContent = U.signed() ? T('pe_acc') : T('pe_guestL'); paintL(); A.modal(T('pe_open'), f, { wide: true }); setTimeout(function () { q.focus(); }, 40);
  }
  function ref() {
    var b = h('<div class="pm-peref" dir="ltr"><pre></pre></div>');
    $('pre', b).textContent = 'Pine Script versions 1 to 6 (//@version=6)\n\n' +
      'Runs here:   indicator()  strategy()  plot plotshape plotchar plotarrow plotcandle plotbar hline fill bgcolor barcolor alertcondition\n' +
      '             line.* label.* box.* table.* polyline.* linefill.* chart.point.*   array.* map.* matrix.*   type, enum, method, functions\n' +
      '             if else for while switch, var varip, x[1]   input.*   ta.* math.* str.* color.* time.* syminfo.* timeframe.* barstate.*\n' +
      '             strategy.entry order exit close close_all cancel …   request.security  request.security_lower_tf  ticker.heikinashi\n' +
      'Not here:    import of libraries, request.financial / earnings / economic, margin calls, calc_on_order_fills\n\n' +
      'Keys:        Ctrl+S save · Ctrl+Enter add to chart · Ctrl+O open · Ctrl+/ comment · Tab / Shift+Tab indent';
    A.modal(T('pe_ref'), b, { wide: true });
  }
  function fault(why) { log('e', T('pe_f_' + why, { n: U.MAXN })); }
  function store(id, name, src, done, extra) {
    var r = U.put(id, Object.assign({ src: src, kind: isStratSrc(src) ? 'str' : 'ind', ov: isOver(src) }, name != null ? { name: name } : {}, extra || {})); if (!r.ok) { fault(r.why); return null; }
    V.id = r.id; V.draft = null; keepNow(); head(); if (done) done(r.id); return r.id;
  }
  /* save, and with `apply` put it on the chart. As on TradingView a script with a mistake is saved too, but it does not go on the chart */
  function save(apply) {
    if (!view || busy) return; var c = cur(), src = view.ta.value; if (src.length > U.MAXSRC) { fault('long'); return; }
    if (!c && !apply) { A.ask(T('pe_nameT'), U.freeName(titleOf(src) || T('pe_untitled')), function (v) { if (!v) return; go(U.freeName(v)); }); return; }
    go(c ? null : U.freeName(titleOf(src) || T('pe_untitled')));
    function go(name) {
      var id = store(c ? c.id : null, name, src); if (!id) return; var s = U.get(id); if (name != null || !apply) log('o', T('pe_savedN', { n: s.name })); view.err = 0; view.draw(); busy = true; head();
      var a = A.active(); U.test(src, a).then(function (r) {
        busy = false; if (!view) return; var here = view.ta.value === src && V.id === id, e = r && !r.ok && r.errors && r.errors[0];
        if (e) { U.put(id, { bad: 1 }); log('e', U.say(e), e.line, e.col); if (here) { view.err = e.line; view.draw(); if (e.line) goTo(e.line, e.col); } if (onChart(id)) A.applyScript(id); head(); return; }
        (r.warns || []).forEach(function (w) { log('w', U.say(w), w.line, w.col); }); (r.logs || []).slice(-20).forEach(function (x) { log(x.k === 'error' ? 'e' : x.k === 'warning' ? 'w' : 'i', x.s); });
        var meta = { bad: 0, al: (r.alerts || []).map(function (q, i) { return q.t || 'Alert ' + (i + 1); }) }; if (r.scene) { meta.kind = r.kind === 'strategy' ? 'str' : 'ind'; meta.ov = r.scene.d.ov; } var o = U.get(id); if (o && (o.bad || o.kind !== (meta.kind || o.kind) || o.ov !== (meta.ov == null ? o.ov : meta.ov) || JSON.stringify(o.al) !== JSON.stringify(meta.al))) U.put(id, meta);
        log('o', T('pe_compiled')); if (apply || onChart(id)) { var was = onChart(id), k = A.applyScript(id); if (apply) log('o', T(k === 'strat' ? 'pe_strat' : was ? 'pe_updated' : 'pe_added')); } head(); A.save();
      });
    }
  }

  A.panels.pedit = function (box) { build(box); };
  P.pedit = {
    open: function (id) {
      var go = function () { if (id) load(id); A.setSide('pine'); };
      if (id && id !== V.id) leave(go); else go();
    }
  };
  A.panels.pine = A.panels.pedit;
  /* a script changed elsewhere: another tab, or another computer through the account. An untouched text follows it; an edited one stays as it is */
  U.on(function (x) {
    if (x && x.run) { return; } if (V.id && !U.get(V.id)) { if (V.draft == null) { V.id = ''; if (view) { V.draft = view.ta.value; } keepNow(); } else { V.id = ''; keepNow(); } }
    var c = cur(); if (view && view.el.isConnected) { if (c && V.draft == null && view.ta.value !== c.src) { var p = view.ta.selectionStart; view.ta.value = c.src; view.ta.setSelectionRange(p, p); view.err = 0; view.sync(); log('i', T('pe_newer', { n: c.name })); } head(); }
  });
  if (A.on) { ['active', 'inds', 'grid'].forEach(function (k) { A.on(k, function () { head(); }); }); A.on('lang', function () { if (view && view.el.isConnected) { var b = view.el.parentNode; view.el.remove(); build(b); } }); }
})();
