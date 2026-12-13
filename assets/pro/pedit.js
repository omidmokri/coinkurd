/* entekhab.net/market — the script editor docked at the right of the chart, as TradingView's Pine Editor is.
   It writes the visitor's own scripts (script.js: a Pine-like language) and puts them on the chart: an indicator is
   drawn on the chart, a strategy() is run by the Strategy Tester under the chart. Scripts stay in this browser only.
   It never shows or holds the code of anyone's private indicators. */
(function () {
  'use strict';
  var P = window.PRO; if (!P || !P.app || !P.script) return;
  var d = document, A = P.app, T = A.T, h = A.h, $ = A.$, $$ = A.$$, esc = A.esc, ic = A.ic;
  var KEY = 'ek_pro_pedit', V = Object.assign({ id: '', draft: null }, P.store.get(KEY, {}) || {});
  var NEW_IND = '//@version=5\nindicator("My script")\nplot(close)\n';
  var NEW_STR = '//@version=5\nstrategy("My strategy", overlay=true)\nfast = input.int(9, "Fast")\nslow = input.int(21, "Slow")\na = ta.ema(close, fast)\nb = ta.ema(close, slow)\nplot(a, "Fast", color=color.green)\nplot(b, "Slow", color=color.red)\nif ta.crossover(a, b)\n    strategy.entry("Long", strategy.long)\nif ta.crossunder(a, b)\n    strategy.entry("Short", strategy.short)\n';
  var view = null, logs = [];
  function keep() { P.store.set(KEY, { id: V.id, draft: V.draft }); }
  function cur() { return V.id ? P.script.list().filter(function (x) { return x.id === V.id; })[0] || null : null; }
  function srcNow() { var c = cur(); return V.draft != null ? V.draft : c ? c.src : NEW_IND; }
  function dirty() { var c = cur(); return V.draft != null && (!c || V.draft !== c.src); }
  function titleOf(src) { var m = /\b(?:indicator|strategy|study)\s*\(\s*["']([^"'\n]{1,60})["']/.exec(src); return m ? m[1] : ''; }
  function isStratSrc(src) { return /^\s*strategy\s*\(/m.test(src); }
  function onChart(id) { var a = A.active(); return !!a && (a.cfg.inds.some(function (x) { return x.id === id; }) || !!(a.cfg.strat && a.cfg.strat.id === id)); }

  /* ---------------------------------------------------------------- colouring (a layer under the text box) */
  var KW = /^(if|else|and|or|not|true|false|na|var|varip|for|while|switch|import|export)$/, TY = /^(float|int|bool|color|string|series|simple|const)$/;
  function paint(src) {
    var out = '', re = /(\/\/[^\n]*)|("[^"\n]*"?|'[^'\n]*'?)|(#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?)|(\b\d+\.?\d*(?:[eE][+-]?\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)(\s*\()?|([^\/"'#A-Za-z_0-9]+|.)/g, m;
    while ((m = re.exec(src))) {
      if (m[1]) out += '<i class="c">' + esc(m[1]) + '</i>';
      else if (m[2]) out += '<i class="s">' + esc(m[2]) + '</i>';
      else if (m[3]) out += '<i class="h" style="--hc:' + m[3].slice(0, 7) + '">' + esc(m[3]) + '</i>';
      else if (m[4]) out += '<i class="n">' + esc(m[4]) + '</i>';
      else if (m[5]) {
        var w = m[5], cls = KW.test(w) ? 'k' : TY.test(w) ? 't' : m[6] ? 'f' : /^(ta|math|strategy|input|color|plot|location|shape|hline|size|display)\./.test(w) ? 'v' : w === 'open' || w === 'high' || w === 'low' || w === 'close' || w === 'volume' || w === 'time' || w === 'bar_index' || w === 'hl2' || w === 'hlc3' || w === 'ohlc4' ? 'b' : '';
        out += cls ? '<i class="' + cls + '">' + esc(w) + '</i>' : esc(w); if (m[6]) out += esc(m[6]);
      } else out += esc(m[7]);
    }
    return out + '\n';
  }

  /* ---------------------------------------------------------------- the console at the foot (TradingView's Pine console) */
  function stamp() { var t = new Date(); return ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2) + ':' + ('0' + t.getSeconds()).slice(-2); }
  function log(kind, text) { logs.push({ k: kind, t: stamp(), m: text }); if (logs.length > 40) logs.shift(); drawLog(); }
  function drawLog() {
    if (!view) return; var c = $('.pm-pecon', view.el);
    c.innerHTML = logs.map(function (x) { return '<div class="pm-pel ' + x.k + '"><time>' + x.t + '</time><span></span></div>'; }).join('');
    $$('.pm-pel span', c).forEach(function (s, i) { s.textContent = logs[i].m; });
    c.scrollTop = c.scrollHeight;
  }

  /* ---------------------------------------------------------------- the panel */
  function build(box) {
    var el = h('<div class="pm-pe" dir="ltr">' +
      '<div class="pm-peh"><button type="button" class="pm-tb pm-pepick"><b></b>' + ic('chev', 'sm') + '</button><i class="pm-pedot" hidden></i><span class="pm-grow"></span>' +
        '<button type="button" class="pm-ib" data-a="save">' + ic('save') + '</button>' +
        '<button type="button" class="pm-btn pri pm-peadd" data-a="add"></button>' +
        '<button type="button" class="pm-ib" data-a="more">' + ic('menu') + '</button></div>' +
      '<div class="pm-pebox"><div class="pm-pegut" aria-hidden="true"></div><div class="pm-pecode"><pre class="pm-pehl" aria-hidden="true"></pre>' +
        '<textarea class="pm-peta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" maxlength="20000"></textarea></div></div>' +
      '<div class="pm-pefoot"><b></b><span class="pm-grow"></span><small></small></div><div class="pm-pecon" role="log" aria-live="polite"></div></div>');
    box.appendChild(el); box.classList.add('pm-pein');
    var ta = $('.pm-peta', el), hl = $('.pm-pehl', el), gut = $('.pm-pegut', el), sc = $('.pm-pebox', el);
    view = { el: el, ta: ta, err: 0 };
    ta.setAttribute('aria-label', T('scriptEd'));
    $('[data-a="save"]', el).title = T('pe_save'); $('[data-a="more"]', el).title = T('pe_more'); $('[data-a="more"]', el).setAttribute('aria-label', T('pe_more'));
    $('.pm-pefoot b', el).textContent = T('pe_console'); $('.pm-pefoot small', el).textContent = T('pe_local');
    ta.value = srcNow();
    function sync() {
      var v = ta.value, n = v.split('\n').length, g = '';
      for (var i = 1; i <= n; i++) g += '<span' + (i === view.err ? ' class="bad"' : '') + '>' + i + '</span>';
      gut.innerHTML = g; hl.innerHTML = paint(v);
      ta.style.height = '0px'; ta.style.width = '0px';
      ta.style.height = Math.max(sc.clientHeight - 2, ta.scrollHeight) + 'px'; ta.style.width = Math.max($('.pm-pecode', el).clientWidth, ta.scrollWidth) + 'px';
      hl.style.width = ta.style.width; hl.style.height = ta.style.height;
    }
    view.sync = sync;
    ta.addEventListener('input', function () { V.draft = ta.value; if (view.err) view.err = 0; keep(); sync(); head(); });
    ta.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(false); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); save(true); return; }
      if (e.key === 'Tab') { e.preventDefault(); var a = ta.selectionStart; ta.setRangeText('    ', a, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); return; }
      if (e.key === 'Enter' && !e.shiftKey) {             /* keep the indent; one more after a line that opens a block */
        var s0 = ta.selectionStart, line = ta.value.slice(ta.value.lastIndexOf('\n', s0 - 1) + 1, s0), ind = /^\s*/.exec(line)[0] + (/^\s*if\b/.test(line) ? '    ' : '');
        e.preventDefault(); ta.setRangeText('\n' + ind, s0, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input'));
      }
    });
    $('.pm-pepick', el).onclick = function (e) { pick(e.currentTarget); };
    $('[data-a="save"]', el).onclick = function () { save(false); };
    $('[data-a="add"]', el).onclick = function () { save(true); };
    $('[data-a="more"]', el).onclick = function (e) { more(e.currentTarget); };
    if (window.ResizeObserver) new ResizeObserver(function () { if (el.isConnected) sync(); }).observe(sc);
    head(); drawLog(); setTimeout(sync, 0);
  }
  function head() {
    if (!view) return; var c = cur(), src = view.ta.value;
    $('.pm-pepick b', view.el).textContent = titleOf(src) || (c && c.name) || T('pe_untitled');
    var dt = $('.pm-pedot', view.el); dt.hidden = !dirty(); dt.title = T('pe_unsaved');
    $('[data-a="add"]', view.el).textContent = c && onChart(c.id) ? T('pe_upd') : T('pe_add');
  }
  function load(id, src) {
    V.id = id || ''; V.draft = src != null ? src : null; view && (view.err = 0); keep();
    if (view) { view.ta.value = srcNow(); view.sync(); head(); view.ta.scrollTop = 0; }
  }
  function leave(go) { if (!dirty()) { go(); return; } A.confirm(T('pe_discardT'), T('pe_discard'), go); }
  function pick(anchor) {
    var L = P.script.list(), items = [{ head: T('pe_mine') }];
    if (!L.length) items.push({ label: T('pe_none'), disabled: true });
    L.forEach(function (s) { items.push({ label: s.name || T('pe_untitled'), icon: P.script.isStrat(s.id) ? 'bt' : 'fx', on: s.id === V.id, act: function () { leave(function () { load(s.id); }); } }); });
    items.push({ sep: 1 }, { label: T('pe_newInd'), icon: 'plus', act: function () { leave(function () { load('', NEW_IND); }); } }, { label: T('pe_newStr'), icon: 'plus', act: function () { leave(function () { load('', NEW_STR); }); } });
    items.push({ sep: 1 }, { head: T('pe_ex') });
    P.script.EXAMPLES.forEach(function (x) { items.push({ label: x[0], icon: isStratSrc(x[1]) ? 'bt' : 'fx', act: function () { leave(function () { load('', x[1]); }); } }); });
    A.menu(anchor, items);
  }
  function more(anchor) {
    var c = cur(), items = [];
    items.push({ label: T('pe_copy'), icon: 'copy', act: function () { load('', view.ta.value.replace(/((?:indicator|strategy)\s*\(\s*["'])([^"'\n]*)/, function (m0, a, b) { return a + (b + ' (copy)').slice(0, 60); })); log('i', T('pe_copied')); } });
    if (c) items.push({ label: T('pe_del'), icon: 'trash', act: function () { A.confirm(T('pe_del'), c.name || T('pe_untitled'), function () { A.dropScript(c.id); load('', NEW_IND); log('i', T('pe_deleted')); }); } });
    items.push({ sep: 1 }, { label: T('pe_ref'), icon: 'help', act: ref });
    A.menu(anchor, items);
  }
  function ref() {
    var b = h('<div class="pm-peref" dir="ltr"><pre></pre></div>');
    $('pre', b).textContent = 'Indicators:  indicator("name", overlay=true)  plot(x, "title", color=#f7931a, style=plot.style_columns)  hline(v)  plotshape(cond, "t", location=location.belowbar, text="B")\n' +
      'Inputs:      input(def, "title")  input.int  input.float  input.bool\n' +
      'Strategies:  strategy("name", overlay=true, initial_capital=10000, default_qty_type=strategy.percent_of_equity, default_qty_value=10, commission_value=0.1)\n' +
      '             if cond\n                 strategy.entry("Long", strategy.long)   strategy.entry("Short", strategy.short)\n                 strategy.close("Long")   strategy.close_all()\n' +
      '             (or one line: strategy.entry("Long", strategy.long, when=cond))\n' +
      'Series:      open high low close volume hl2 hlc3 ohlc4 time bar_index · x[n] · + - * / % < > <= >= == != and or not  c ? a : b\n' +
      'ta.*:        sma ema rma wma hma vwma stdev dev highest lowest sum cum change mom roc rsi atr tr stoch cci linreg percentrank correlation crossover crossunder cross rising falling barssince valuewhen\n' +
      'Other:       nz fixnan · math.abs sqrt log log10 exp pow round floor ceil sign max min avg · color.new color.rgb\n' +
      'Keys:        Ctrl+S save · Ctrl+Enter add to chart · Tab indent';
    A.modal(T('pe_ref'), b, { wide: true });
  }
  function save(apply) {
    if (!view) return; var src = view.ta.value, r = P.script.check(src);
    if (!r.ok) { view.err = r.line; view.sync(); log('e', T('scriptLine', { n: r.line }) + ': ' + r.err); var ln = view.ta.value.split('\n').slice(0, r.line - 1).join('\n').length + (r.line > 1 ? 1 : 0); view.ta.focus(); view.ta.setSelectionRange(ln, ln); return; }
    var c = cur(), s = P.script.save(c ? c.id : null, (r.meta && r.meta.title) || (c && c.name) || T('pe_untitled'), src);
    if (!s.ok) { view.err = s.line; view.sync(); log('e', T('scriptLine', { n: s.line }) + ': ' + s.err); return; }
    V.id = s.id; V.draft = null; view.err = 0; keep(); view.sync();
    log('o', T('pe_compiled'));
    if (apply) { var k = A.applyScript(s.id); log('o', T(k === 'strat' ? 'pe_strat' : k === 'upd' ? 'pe_updated' : 'pe_added')); }
    else if (onChart(s.id)) A.applyScript(s.id);
    head(); A.save();
  }

  A.panels.pedit = function (box) { build(box); };
  P.pedit = {
    open: function (id) {
      var go = function () { if (id) load(id); A.setSide('pine'); };
      if (id && id !== V.id) leave(go); else go();
    }
  };
  A.panels.pine = A.panels.pedit;
  A.on && A.on('active', function () { head(); });
  A.on && A.on('lang', function () { if (view && view.el.isConnected) { var b = view.el.parentNode; view.el.remove(); build(b); } });
})();
