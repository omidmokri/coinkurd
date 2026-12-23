/* Author: Omid Dabbaghchi Mokri.
   entekhab.net /quotes/ — Omid Dabbaghchi Mokri's quotes on markets, all of them, with search, a category filter and a
   link to each one (#q-<n>). The list is /data/quotes/<fa|ckb|en>.json (the same file as the line of the day on /me/);
   a language whose file is not there yet shows the Persian one. Drawn in the browser 50 at a time, so a phone never
   lays out a thousand cards at once. Every value read from the file is treated as a stranger's writing: only short
   strings are kept and everything is escaped where it is drawn. Uses $, esc, lang, I, T and uiLang from /assets/ui.js. */
(function () {
  'use strict';
  Object.assign(I.fa, {
    h1: 'جمله‌هایی برای ذهن معامله‌گر',
    lead: 'نوشتهٔ امید دباغچی مکری؛ دربارهٔ ریسک، چرخه‌های بازار، ذهن معامله‌گر و آیندهٔ پول. جست‌وجو کن، یک دسته را انتخاب کن و لینک هر جمله را برای دیگران بفرست.',
    nfa: 'آموزشی است، توصیهٔ مالی نیست.',
    ph: 'جست‌وجو در جمله‌ها…', sL: 'جست‌وجو در جمله‌ها', cL: 'دسته', all: 'همهٔ دسته‌ها', unit: 'جمله', of: 'از',
    more: 'بیشتر', left: 'مانده', link: 'لینک', linkL: 'کپی لینک این جمله', share: 'اشتراک', copied: 'کپی شد ✓',
    none: 'جمله‌ای با این جست‌وجو پیدا نشد.', load: 'در حال خواندن…',
    fail: 'فهرست جمله‌ها خوانده نشد؛ اتصال را بررسی کن و صفحه را دوباره باز کن.'
  });
  Object.assign(I.ckb, {
    h1: 'ڕستەکان بۆ مێشکی مامەڵەکار',
    lead: 'نووسینی ئومێد دەباغچی مکری؛ دەربارەی مەترسی، خولەکانی بازاڕ، مێشکی مامەڵەکار و داهاتووی پارە. بگەڕێ، پۆلێک هەڵبژێرە و بەستەری هەر ڕستەیەک بۆ کەسانی تر بنێرە.',
    nfa: 'فێرکارییە، ئامۆژگاریی دارایی نییە.',
    ph: 'گەڕان لە ڕستەکان…', sL: 'گەڕان لە ڕستەکان', cL: 'پۆل', all: 'هەموو پۆلەکان', unit: 'ڕستە', of: 'لە',
    more: 'زیاتر', left: 'ماوە', link: 'بەستەر', linkL: 'لەبەرگرتنەوەی بەستەری ئەم ڕستەیە', share: 'هاوبەشکردن', copied: 'لەبەرگیرایەوە ✓',
    none: 'هیچ ڕستەیەک بەم گەڕانە نەدۆزرایەوە.', load: 'خوێندنەوە…',
    fail: 'لیستی ڕستەکان نەخوێندرایەوە؛ پەیوەندییەکەت بپشکنە و پەڕەکە دووبارە بکەرەوە.'
  });
  Object.assign(I.en, {
    h1: "Lines for a trader's mind",
    lead: "By Omid Dabbaghchi Mokri: on risk, market cycles, the trader's mind and the future of money. Search, pick a category, and send anyone the link to a single line.",
    nfa: 'Educational, not financial advice.',
    ph: 'Search the quotes…', sL: 'Search the quotes', cL: 'Category', all: 'All categories', unit: 'quotes', of: 'of',
    more: 'More', left: 'left', link: 'Link', linkL: 'Copy the link to this quote', share: 'Share', copied: 'Copied ✓',
    none: 'No quote matches this search.', load: 'Loading…',
    fail: 'The quotes could not be loaded; check your connection and open the page again.'
  });

  var AU = { fa: 'امید دباغچی مکری', ckb: 'ئومێد دەباغچی مکری', en: 'Omid Dabbaghchi Mokri' };
  var PAGE = 50;
  var L = function () { return lang === 'ckb' || lang === 'en' ? lang : 'fa'; };
  /* a reader in one of the site's world languages (the globe, a /de/quotes/ copy, or the Arabic layer) reads the page
     in English underneath; the quotes then come from /data/quotes/<code>.json, Omid's lines translated by
     scripts/owner_l10n.py, and fall back to English while that file is not there yet */
  var RTL = { ar: 1, ur: 1, ps: 1, bal: 1, iw: 1 };
  function WL() {
    if (L() !== 'en') return '';
    var g = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
    var c = (window.EKLP && window.EKLP.c) || (g('ek_ar') === '1' ? 'ar' : g('ek_l')) || '';
    return /^[a-z]{2,4}$/.test(c) && c !== 'fa' && c !== 'ckb' && c !== 'en' ? c : '';
  }
  function FL() { return WL() || L(); }
  var cl = function (s) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim(); };
  var FD = '۰۱۲۳۴۵۶۷۸۹', AD = '٠١٢٣٤٥٦٧٨٩';
  function dg(n) { var s = String(n), l = L(); return l === 'en' ? s : s.replace(/\d/g, function (d) { return (l === 'ckb' ? AD : FD)[+d]; }); }
  /* search folds the letters people type differently (Arabic ي ك, Persian ی ک, Kurdish ە/ه), joiners, marks and digits */
  function fold(s) {
    return String(s || '').toLowerCase()
      .replace(/[\u200c\u200d\u200e\u200f\u0640\u064b-\u065f\u0670]/g, '')
      .replace(/[يىێ]/g, 'ی').replace(/ك/g, 'ک').replace(/[ةۀەە]/g, 'ه').replace(/[أإآ]/g, 'ا').replace(/ؤ/g, 'و')
      .replace(/[۰-۹]/g, function (d) { return FD.indexOf(d); }).replace(/[٠-٩]/g, function (d) { return AD.indexOf(d); })
      .replace(/\s+/g, ' ').trim();
  }

  var S = { data: {}, busy: {}, list: [], cats: [], q: '', c: -1, s: -1, shown: PAGE, src: 'fa', au: '', l: null };
  /* the seven parts of the collection, as in Omid's book of the quotes; the dropdown offers these (a fine category,
     from the chip on a card, is added to it while it is the filter) */
  var SEC = [[1, 150], [151, 300], [301, 450], [451, 600], [601, 750], [751, 900], [901, 1000]];
  var SECN = {
    fa: ['گزیدهٔ آغازین', 'روان معامله‌گر و رفتار جمعی', 'ریسک، احتمال و زمان', 'پول، اقتصاد کلان و چرخه‌ها', 'کریپتو و بلاکچین', 'فناوری و آیندهٔ مالی', 'فلسفهٔ ارزش، تحلیل و آموزش'],
    ckb: ['هەڵبژاردەی سەرەتا', 'دەروونی مامەڵەکار و ڕەفتاری بەکۆمەڵ', 'ڕیسک، ئەگەر و کات', 'پارە، ئابووریی گشتی و خولەکان', 'کریپتۆ و بلۆکچەین', 'تەکنەلۆژیا و داهاتووی دارایی', 'فەلسەفەی بەها، شیکاری و فێرکاری'],
    en: ['Opening selection', "The trader's mind and the crowd", 'Risk, probability and time', 'Money, macro and cycles', 'Crypto and blockchain', 'Technology and the future of finance', 'Value, analysis and teaching']
  };
  function clean(j, want) {
    if (!j || typeof j !== 'object' || !Array.isArray(j.quotes)) return null;
    var seen = {}, out = [];
    j.quotes.slice(0, 5000).forEach(function (q) {
      if (!q || typeof q !== 'object' || typeof q.t !== 'string' || q.t.length > 600) return;
      var n = q.n, t = cl(q.t);
      if (!t || typeof n !== 'number' || !isFinite(n) || n < 1 || n > 100000 || n % 1 || seen[n]) return;
      seen[n] = 1;
      var c = typeof q.c === 'string' && q.c.length <= 80 ? cl(q.c) : '';
      out.push({ n: n, t: t, c: c, k: fold(t + ' ' + c) });
    });
    if (!out.length) return null;
    out.sort(function (a, b) { return a.n - b.n; });
    var au = j.author && typeof j.author === 'object' && typeof j.author[want] === 'string' && j.author[want].length <= 80 ? cl(j.author[want]) : '';
    if (!au && j.author && typeof j.author === 'object' && typeof j.author.en === 'string' && j.author.en.length <= 80) au = cl(j.author.en);
    return { src: j.lang === want ? want : 'fa', au: au, list: out };
  }
  function get(l) {
    return fetch('/data/quotes/' + l + '.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function load(l) {
    if (S.data[l]) return Promise.resolve(S.data[l]);
    if (!S.busy[l]) S.busy[l] = get(l).then(function (j) {
      var d = clean(j, l);
      if (d || l === 'fa') return d;
      var back = WL() === l ? 'en' : 'fa';     /* a world language not translated yet: English, as the page around it */
      return get(back).then(function (f) { var x = clean(f, back); if (x) { x.src = back; x.au = x.au || AU[back]; } return x; });
    }).then(function (d) { if (d) S.data[l] = d; S.busy[l] = null; return d; });
    return S.busy[l];
  }

  var box = $('#qxL'), more = $('#qxM'), cnt = $('#qxN'), inp = $('#qxS'), sel = $('#qxC');
  function filtered() {
    var q = fold(S.q), num = /^#?\d+$/.test(q) ? +q.replace('#', '') : 0, c = S.c >= 0 ? S.cats[S.c] : null, r = S.s >= 0 ? SEC[S.s] : null;
    return S.list.filter(function (x) {
      if (c !== null && x.c !== c) return false;
      if (r && (x.n < r[0] || x.n > r[1])) return false;
      if (!q) return true;
      return (num && x.n === num) || x.k.indexOf(q) >= 0;
    });
  }
  function card(x) {
    var ql = S.src, dir = ql === 'fa' || ql === 'ckb' || RTL[ql] ? 'rtl' : 'ltr', nt = WL() ? ' translate="no"' : '', ci = S.cats.indexOf(x.c), canShare = !!navigator.share;
    return '<article class="card qx-q" id="q-' + x.n + '">' +
      '<p class="qx-t" lang="' + ql + '" dir="' + dir + '"' + nt + '>' + esc(x.t) + '</p>' +
      '<p class="qx-a"' + nt + '>— ' + esc(S.au || AU[L()]) + '</p>' +
      '<div class="row qx-f"><a class="chip num" href="#q-' + x.n + '">#' + dg(x.n) + '</a>' +
      (x.c ? '<button type="button" class="chip qx-c" data-ci="' + ci + '" lang="' + ql + '" dir="' + dir + '"' + nt + '>' + esc(x.c) + '</button>' : '') +
      '<button type="button" class="btn qx-s" data-n="' + x.n + '" aria-label="' + esc(T('linkL')) + '">🔗 ' + esc(canShare ? T('share') : T('link')) + '</button></div>' +
      '</article>';
  }
  function draw() {
    var f = filtered(), part = f.slice(0, S.shown);
    box.innerHTML = part.length ? part.map(card).join('') : '<p class="disc qx-none">' + esc(S.list.length ? T('none') : T('load')) + '</p>';
    cnt.textContent = f.length === S.list.length ? dg(S.list.length) + ' ' + T('unit') : dg(f.length) + ' ' + T('of') + ' ' + dg(S.list.length) + ' ' + T('unit');
    var rest = f.length - part.length;
    more.hidden = rest <= 0;
    if (rest > 0) more.textContent = T('more') + ' (' + dg(rest) + ' ' + T('left') + ')';
  }
  function fillCats() {
    var by = {}, names = SECN[L()] || SECN.fa;
    S.list.forEach(function (x) { if (x.c) by[x.c] = (by[x.c] || 0) + 1; });
    S.cats = Object.keys(by).sort(function (a, b) { return by[b] - by[a] || a.localeCompare(b, S.src); });
    var o = '<option value="a">' + esc(T('all')) + ' (' + dg(S.list.length) + ')</option>' +
      SEC.map(function (r, i) {
        var k = S.list.filter(function (x) { return x.n >= r[0] && x.n <= r[1]; }).length;
        return k ? '<option value="s' + i + '">' + esc(names[i]) + ' (' + dg(k) + ')</option>' : '';
      }).join('');
    if (S.c >= 0 && S.cats[S.c]) o += '<option value="c' + S.c + '">' + esc(T('cL')) + ': ' + esc(S.cats[S.c]) + ' (' + dg(by[S.cats[S.c]]) + ')</option>';
    sel.innerHTML = o;
    sel.value = S.c >= 0 ? 'c' + S.c : S.s >= 0 ? 's' + S.s : 'a';
  }
  /* #q-<n>: show that quote (filters cleared if they hide it), scroll to it and mark it */
  function toHash(smooth) {
    var m = /^#q-(\d{1,6})$/.exec(location.hash || '');
    if (!m || !S.list.length) return;
    var n = +m[1];
    if (!S.list.some(function (x) { return x.n === n; })) return;
    var f = filtered(), i = -1;
    f.forEach(function (x, k) { if (x.n === n) i = k; });
    if (i < 0) { S.q = ''; S.c = -1; S.s = -1; inp.value = ''; fillCats(); f = filtered(); f.forEach(function (x, k) { if (x.n === n) i = k; }); }
    if (i >= S.shown) S.shown = Math.ceil((i + 1) / PAGE) * PAGE;
    draw();
    var el = document.getElementById('q-' + n);
    if (el) {
      [].forEach.call(box.querySelectorAll('.qx-q.on'), function (o) { o.classList.remove('on'); });
      el.classList.add('on');
      el.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' });
    }
  }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, no) {
      var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy') ? ok() : no(); } catch (e) { no(e); }
      t.remove();
    });
  }

  function start() {
    var l = FL();
    inp.placeholder = T('ph'); inp.setAttribute('aria-label', T('sL')); sel.setAttribute('aria-label', T('cL'));
    if (S.l === l && S.list.length) { fillCats(); draw(); return; }
    S.l = l; S.list = []; S.c = -1; S.s = -1; S.shown = PAGE;
    draw();
    load(l).then(function (d) {
      if (S.l !== l) return;
      if (!d) { box.innerHTML = '<p class="disc qx-none">' + esc(T('fail')) + '</p>'; cnt.textContent = ''; more.hidden = true; return; }
      S.list = d.list; S.src = d.src; S.au = d.au;
      fillCats(); draw(); toHash(false);
    });
  }

  var tm = 0;
  inp.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { S.q = inp.value.slice(0, 120); S.shown = PAGE; draw(); }, 120); });
  sel.addEventListener('change', function () {
    var v = String(sel.value), n = parseInt(v.slice(1), 10);
    S.s = v.charAt(0) === 's' && n >= 0 && n < SEC.length ? n : -1;
    S.c = v.charAt(0) === 'c' && n >= 0 && n < S.cats.length ? n : -1;
    S.shown = PAGE; fillCats(); draw();
  });
  more.addEventListener('click', function () { S.shown += PAGE; draw(); });
  box.addEventListener('click', function (e) {
    var c = e.target.closest('.qx-c');
    if (c) { var v = parseInt(c.getAttribute('data-ci'), 10); if (v >= 0 && v < S.cats.length) { S.c = v; S.s = -1; fillCats(); S.shown = PAGE; draw(); window.scrollTo({ top: sel.getBoundingClientRect().top + scrollY - 90 }); } return; }
    var b = e.target.closest('.qx-s');
    if (!b) return;
    var n = parseInt(b.getAttribute('data-n'), 10), x = null;
    S.list.forEach(function (q) { if (q.n === n) x = q; });
    if (!x) return;
    var url = location.origin + location.pathname + '#q-' + n;
    if (navigator.share) { navigator.share({ text: x.t + '\n— ' + (S.au || AU[L()]), url: url }).catch(function () { }); return; }
    var was = b.textContent;
    copy(url).then(function () { b.textContent = T('copied'); setTimeout(function () { b.textContent = was; }, 1600); }, function () { });
  });
  addEventListener('hashchange', function () { toHash(true); });
  uiLang(start);
})();
