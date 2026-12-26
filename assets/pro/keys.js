/* entekhab.net/market: keyboard shortcuts. Author: Omid Dabbaghchi Mokri
   owner 2026-12-14: shortcuts like TradingView's for the whole page, each one changeable by the visitor on a page under
   Tools (the keys are kept with the visitor's other settings, in ek_keys). A key is read by its place on the keyboard
   (event.code), so Alt+T or Ctrl+Z also work with the Persian, Kurdish or Arabic keyboard on.
   app.js asks P.keys.match(event) which action a key press means and runs it. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, d = document;
  var ACTS = [
    ['undo', ['Ctrl+Z']], ['redo', ['Ctrl+Y', 'Ctrl+Shift+Z']], ['save', ['Ctrl+S']], ['palette', ['Ctrl+K']], ['symbol', []],
    ['inds', ['/']], ['alert', ['Alt+A']], ['shot', ['Alt+S']], ['full', ['Shift+F']], ['maxc', ['Alt+Enter']], ['live', ['Alt+Shift+ArrowLeft']], ['reset', ['Alt+R']],
    ['trend', ['Alt+T']], ['hline', ['Alt+H', 'Ctrl+H']], ['hray', ['Alt+J']], ['vline', ['Alt+V', 'Ctrl+V']], ['cross', ['Alt+C']], ['fib', ['Alt+F']], ['rect', ['Alt+Shift+R']],
    ['del', ['Delete', 'Backspace']], ['hideDraw', ['Ctrl+Alt+H']], ['hideInds', ['Ctrl+Alt+I']], ['keys', ['Ctrl+/']],
    ['scInv', ['Alt+I']], ['scLog', ['Alt+L']], ['scPct', ['Alt+P']],
    ['goto', ['Alt+G']], ['watch', ['Alt+W']], ['zoomIn', ['Ctrl+ArrowUp']], ['zoomOut', ['Ctrl+ArrowDown']], ['barL', ['ArrowLeft']], ['barR', ['ArrowRight']]
  ];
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
  function show(c) {
    return c.split('+').map(function (p) {
      if (p === 'Ctrl') return MAC ? '⌘' : 'Ctrl'; if (p === 'Alt') return MAC ? '⌥' : 'Alt'; if (p === 'Shift') return MAC ? '⇧' : 'Shift';
      return ARW[p] || p;
    }).join(MAC ? '' : ' + ');
  }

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

  /* ---- the shortcuts page (Tools ▸ Keyboard shortcuts) */
  var CSS = '.pm-kbt td{vertical-align:middle;padding:6px 6px}.pm-kbt td:first-child{width:46%}' +
    '.pm-kbc{display:inline-flex;align-items:center;gap:1px;margin:2px 6px 2px 0;white-space:nowrap}' +
    '.pm-kbc button{border:0;background:none;color:inherit;opacity:.5;cursor:pointer;font-size:15px;line-height:1;padding:0 4px}.pm-kbc button:hover{opacity:1;color:#ef5350}' +
    '.pm-kbadd{min-width:30px;justify-content:center;margin:2px 0}.pm-kbadd.on{border-color:var(--acc);color:var(--acc)}' +
    '.pm-kbmsg{font-size:12px;color:var(--acc);min-height:18px;margin:4px 0}.pm-kbfix{opacity:.7}.pm-kbscroll{max-height:62vh;overflow:auto}';
  function css() { if (d.getElementById('pm-kbcss')) return; var s = d.createElement('style'); s.id = 'pm-kbcss'; s.textContent = CSS; d.head.appendChild(s); }

  P.keysDialog = function () {
    var A = P.app; if (!A) return; if (!map) load(); css();
    var T = A.T, esc = A.esc;
    var box = A.h('<div class="pm-kb"><p class="pm-p"></p><div class="pm-kbmsg" role="status"></div><div class="pm-kbscroll"><table class="pm-tbl pm-keys pm-kbt"></table></div>' +
      '<div class="pm-row"><button type="button" class="pm-btn sm" data-reset></button></div></div>');
    var tb = box.querySelector('table'), msg = box.querySelector('.pm-kbmsg');
    box.querySelector('p').textContent = T('kbNote');
    box.querySelector('[data-reset]').textContent = T('kbReset');
    function stopRec() { if (P.keys.rec) { d.removeEventListener('keydown', P.keys.rec, true); P.keys.rec = null; } }
    function paint() {
      tb.innerHTML = ACTS.map(function (a) {
        var id = a[0];
        return '<tr><td>' + esc(T('kb_' + id)) + '</td><td>' + map[id].map(function (c, i) {
          return '<span class="pm-kbc"><kbd dir="ltr">' + esc(show(c)) + '</kbd><button type="button" data-rm="' + id + '" data-i="' + i + '" aria-label="' + esc(T('kbRm')) + ' ' + esc(show(c)) + '">×</button></span>';
        }).join('') + '<button type="button" class="pm-btn sm pm-kbadd" data-add="' + id + '" aria-label="' + esc(T('kbAdd')) + '">+</button></td></tr>';
      }).join('') +
        '<tr class="pm-kbfix"><td>' + esc(T('shEsc')) + '</td><td><kbd dir="ltr">Esc</kbd></td></tr>' +
        '<tr class="pm-kbfix"><td>' + esc(T('shSearch')) + '</td><td><kbd dir="ltr">A–Z</kbd></td></tr>';
    }
    function record(id, btn) {
      stopRec(); paint();
      var b = tb.querySelector('[data-add="' + id + '"]') || btn; b.classList.add('on'); b.textContent = T('kbPress'); msg.textContent = '';
      var f = function (e) {
        e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        if (e.key === 'Escape') { e.preventDefault(); stopRec(); paint(); return; }
        var c = combo(e); if (!c) return;                      /* a modifier alone: wait for the key */
        e.preventDefault();
        var was = rev[c], note = '';
        if (was && was !== id) { map[was] = map[was].filter(function (x) { return x !== c; }); note = T('kbMoved', { k: show(c), a: T('kb_' + was) }); }
        if (map[id].indexOf(c) < 0) map[id].push(c); if (map[id].length > 4) map[id].shift();
        stopRec(); keep(); paint(); msg.textContent = note || T('kbDone', { k: show(c) });
      };
      P.keys.rec = f; d.addEventListener('keydown', f, true);
    }
    tb.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-add')) { record(t.getAttribute('data-add'), t); return; }
      if (t.hasAttribute('data-rm')) { stopRec(); var id = t.getAttribute('data-rm'); map[id].splice(+t.getAttribute('data-i'), 1); keep(); paint(); msg.textContent = ''; }
    });
    box.querySelector('[data-reset]').onclick = function () { stopRec(); map = {}; ACTS.forEach(function (a) { map[a[0]] = a[1].slice(); }); keep(); paint(); msg.textContent = T('kbResetDone'); };
    paint();
    A.modal(T('shTitle'), box, { wide: 1, nofocus: 1, onclose: stopRec });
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
