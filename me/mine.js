/* Author: Omid Dabbaghchi Mokri. entekhab.net «فضای من» — the personal part a reader comes back for: a line for the trader's mind, their own trade
   journal, what they read and saved, and a "for you" feed ranked by what they themselves did on this site.
   Everything is read from and written to this browser's own store (ek_journal, ek_saved, ek_recent, ek_taste…), which
   the optional account carries to the reader's other devices. Nothing here talks to anyone else: no tracker, no
   counter, no third party. Every stored value is read back as a stranger's writing and checked before use. */
(function () {
  'use strict';
  var L3 = function () { return lang === 'ckb' || lang === 'en' ? lang : 'fa'; };
  var D = {
    fa: {
      dkT: 'میز کار من', dkL: 'همهٔ بخش‌های معامله‌گری‌ات از یک جا. هر چه اینجاست مال خودت است؛ فقط چیزی که خودت منتشر کنی در فضای مشترک دیده می‌شود.', dkN: 'نام تو در سایت', dkNs: 'یک نام برای چت و فضای مشترک', dkNe: 'نامی ۲ تا ۲۴ حرفی بنویس؛ ایمیل و شماره نه.', dkNo: 'ذخیره شد. در چت و فضای مشترک هم همین نامی.', u: ['معامله', 'پلن', 'پلی‌بوک', 'یادداشت', 'نوشته از تو'], rows: ['ژورنال معامله‌ها', 'پلن‌ها', 'پلی‌بوک‌ها', 'یادداشت‌ها', 'فضای مشترک', 'آزمایشگاه استراتژی', 'سطح‌های مهم', 'تقویم اقتصادی'], subs: ['ثبت و آمار', 'پیش از ورود', 'قانون‌های خودت', 'و تختهٔ رسم', 'پلن و اتاق زنده', 'بک‌تست با زبان ساده', 'روی چارت بازار', 'رویدادهای پیش رو'],
      qT: 'جملهٔ امروز برای ذهن معامله‌گر', qNext: 'یکی دیگر',
      jT: 'ژورنال معاملاتی من', jL: 'هر معامله را بنویس تا الگوی خودت را ببینی.', jN: 'معامله', jW: 'برد', jNet: 'سود و زیان', jR: 'میانگین R',
      jAdd: '+ ثبت معامله', jSave: 'ذخیره', jUpd: 'به‌روزرسانی', jCancel: 'انصراف', jAll: 'همهٔ ابزار ژورنال', jEmpty: 'هنوز معامله‌ای ننوشته‌ای. اولین معامله‌ات را ثبت کن؛ از سومی به بعد الگوهایت پیدا می‌شود.',
      jF: { d: 'تاریخ', p: 'نماد', s: 'جهت', q: 'مقدار', e: 'ورود', x: 'خروج', sl: 'حد ضرر', f: 'کارمزد', n: 'درس این معامله' }, long: 'لانگ', short: 'شورت',
      jBad: 'نماد، مقدار، ورود و خروج را درست وارد کن.', jEdit: 'ویرایش', jDel: 'حذف',
      ins: { nosl: function (a, b) { return 'معامله‌های بی‌حد ضررت ' + a + ' دلار و بقیه ' + b + ' دلار نتیجه داده‌اند.'; }, streakL: function (n) { return n + ' ضرر پشت سر هم؛ قبل از معاملهٔ بعدی یک نفس عمیق و یک بار مرور برنامه.'; }, streakW: function (n) { return n + ' برد پشت سر هم؛ حجم را بزرگ نکن، روند را نگه دار.'; }, ok: 'نرخ بردت را با R کنار هم ببین؛ برد کم با R بالا هم سودده است.' },
      rT: 'خوانده‌ها و ذخیره‌ها', rCont: 'ادامه بده', rSaved: 'ذخیره‌شده‌ها', rNoCont: 'هنوز چیزی نخوانده‌ای. از فید «برای تو» شروع کن.', rNoSaved: 'هر خبری را با ★ ذخیره کنی، اینجا دسته‌بندی‌شده می‌ماند.', rAll: 'همه',
      fT: 'برای تو', fL: 'از روی آنچه خواندی، ذخیره کردی و دنبال می‌کنی چیده شده؛ با 👍 و 👎 بهش یاد بده.', fMore: 'بیشتر', fNone: 'خبر تازه‌ای برای چیدن نیست.',
      fWhy: { rel: function (t) { return 'مرتبط با «' + t + '» که خواندی'; }, c: function (x) { return 'چون ' + x + ' را دنبال می‌کنی'; }, g: function (x) { return 'چون به ' + x + ' سر می‌زنی'; }, e: function (x) { return 'دربارهٔ ' + x; }, fresh: 'تازه و داغ', new: 'چیزی تازه برای کشف' },
      fUp: 'بیشتر از این', fDown: 'کمتر از این', fSave: 'ذخیره', fUpOk: 'باشه، بیشتر از این نشانت می‌دهم.', fDownOk: 'باشه، کمترش می‌کنم.', fInt: 'علاقه‌هایت:', fMute: 'حذف از علاقه‌ها',
      cat: { news: 'خبر', etf_institutional: 'ETF و نهادها', regulation: 'قانون‌گذاری', onchain: 'آنچین', community: 'جامعه', security: 'امنیت', education: 'آموزش', products: 'محصول', technical: 'تحلیل تکنیکال', signal: 'سیگنال' }
    },
    ckb: {
      dkT: 'مێزی کاری من', dkL: 'هەموو بەشەکانی مامەڵەکردنت لە یەک شوێن. هەرچی لێرەیە هی خۆتە؛ تەنها ئەوەی خۆت بڵاوی بکەیتەوە لە فەزای هاوبەشدا دەبینرێت.', dkN: 'ناوی تۆ لە ماڵپەڕەکەدا', dkNs: 'یەک ناو بۆ چات و فەزای هاوبەش', dkNe: 'ناوێکی ٢ تا ٢٤ پیتی بنووسە؛ ئیمەیڵ و ژمارە نا.', dkNo: 'پاشەکەوت کرا. لە چات و فەزای هاوبەشیشدا هەمان ناوت هەیە.', u: ['مامەڵە', 'پلان', 'پلەیبووک', 'تێبینی', 'نووسینی تۆ'], rows: ['ژورناڵی مامەڵەکان', 'پلانەکان', 'پلەیبووکەکان', 'تێبینییەکان', 'فەزای هاوبەش', 'تاقیگەی ستراتیژ', 'ئاستە گرنگەکان', 'ڕۆژژمێری ئابووری'], subs: ['تۆمار و ئامار', 'پێش چوونەژوورەوە', 'یاساکانی خۆت', 'و تەختەی کێشان', 'پلان و ژووری زیندوو', 'باکتێست بە زمانی سادە', 'لەسەر چارتی بازاڕ', 'ڕووداوەکانی داهاتوو'],
      qT: 'ڕستەی ئەمڕۆ بۆ مێشکی مامەڵەکار', qNext: 'یەکێکی تر',
      jT: 'ژورناڵی مامەڵەکانم', jL: 'هەر مامەڵەیەک بنووسە تا شێوازی خۆت ببینیت.', jN: 'مامەڵە', jW: 'بردنەوە', jNet: 'قازانج و زیان', jR: 'تێکڕای R',
      jAdd: '+ تۆمارکردنی مامەڵە', jSave: 'پاشەکەوت', jUpd: 'نوێکردنەوە', jCancel: 'هەڵوەشاندنەوە', jAll: 'هەموو ئامرازەکانی ژورناڵ', jEmpty: 'هێشتا هیچ مامەڵەیەکت نەنووسیوە. یەکەمیان تۆمار بکە؛ لە سێیەمەوە شێوازەکانت دەردەکەون.',
      jF: { d: 'بەروار', p: 'هێما', s: 'ئاراستە', q: 'بڕ', e: 'چوونەژوورەوە', x: 'دەرچوون', sl: 'ستۆپ لۆس', f: 'کرێ', n: 'وانەی ئەم مامەڵەیە' }, long: 'لۆنگ', short: 'شۆرت',
      jBad: 'هێما، بڕ، چوونەژوورەوە و دەرچوون بە دروستی بنووسە.', jEdit: 'دەستکاری', jDel: 'سڕینەوە',
      ins: { nosl: function (a, b) { return 'مامەڵە بێ ستۆپەکانت ' + a + ' دۆلار و ئەوانی تر ' + b + ' دۆلاریان هێناوە.'; }, streakL: function (n) { return n + ' زیانی یەک لە دوای یەک؛ پێش مامەڵەی داهاتوو هەناسەیەکی قووڵ و یەک جار پلانەکەت ببینەوە.'; }, streakW: function (n) { return n + ' بردنەوەی یەک لە دوای یەک؛ قەبارە گەورە مەکە، ڕێڕەوەکە ڕابگرە.'; }, ok: 'ڕێژەی بردنەوە و R پێکەوە ببینە؛ بردنەوەی کەم بە R بەرز هەر قازانجە.' },
      rT: 'خوێندراوەکان و پاشەکەوتەکان', rCont: 'بەردەوام بە', rSaved: 'پاشەکەوتکراوەکان', rNoCont: 'هێشتا هیچت نەخوێندووەتەوە. لە فیدی «بۆ تۆ» دەست پێبکە.', rNoSaved: 'هەر هەواڵێک بە ★ پاشەکەوت بکەیت، لێرە بە پۆلێنکراوی دەمێنێتەوە.', rAll: 'هەموو',
      fT: 'بۆ تۆ', fL: 'لەسەر ئەوەی خوێندووتەتەوە، پاشەکەوتت کردووە و دوای دەکەویت ڕیزکراوە؛ بە 👍 و 👎 فێری بکە.', fMore: 'زیاتر', fNone: 'هەواڵی نوێ نییە بۆ ڕیزکردن.',
      fWhy: { rel: function (t) { return 'پەیوەندیدار بە «' + t + '» کە خوێندتەوە'; }, c: function (x) { return 'چونکە دوای ' + x + ' دەکەویت'; }, g: function (x) { return 'چونکە سەردانی ' + x + ' دەکەیت'; }, e: function (x) { return 'دەربارەی ' + x; }, fresh: 'نوێ و گەرم', new: 'شتێکی نوێ بۆ دۆزینەوە' },
      fUp: 'زیاتر لەمە', fDown: 'کەمتر لەمە', fSave: 'پاشەکەوت', fUpOk: 'باشە، زیاتر لەمەت پیشان دەدەم.', fDownOk: 'باشە، کەمی دەکەمەوە.', fInt: 'ئارەزووەکانت:', fMute: 'لابردن لە ئارەزووەکان',
      cat: { news: 'هەواڵ', etf_institutional: 'ETF و دامەزراوەکان', regulation: 'یاسادانان', onchain: 'ئانچەین', community: 'کۆمەڵگا', security: 'ئاسایش', education: 'فێرکاری', products: 'بەرهەم', technical: 'شیکاری تەکنیکی', signal: 'سیگناڵ' }
    },
    en: {
      dkT: 'My desk', dkL: 'Every part of your trading in one place. What is here is yours; only what you publish yourself is seen in the shared space.', dkN: 'Your name on the site', dkNs: 'One name for the chat and the shared space', dkNe: 'Write a name of 2 to 24 letters, not a mail address or a number.', dkNo: 'Saved. It is your name in the chat and the shared space too.', u: ['trades', 'plans', 'playbooks', 'notes', 'posts by you'], rows: ['Trade journal', 'Plans', 'Playbooks', 'Notes', 'Shared space', 'Strategy lab', 'Key levels', 'Economic calendar'], subs: ['Log and figures', 'Before the entry', 'Your own rules', 'And a drawing board', 'Plans and live rooms', 'Back-test in plain words', 'On the market chart', 'What comes next'],
      qT: "Today's line for a trader's mind", qNext: 'Another one',
      jT: 'My trading journal', jL: 'Write down every trade to see your own patterns.', jN: 'Trades', jW: 'Win rate', jNet: 'Net P&L', jR: 'Avg R',
      jAdd: '+ Log a trade', jSave: 'Save', jUpd: 'Update', jCancel: 'Cancel', jAll: 'All journal tools', jEmpty: "You haven't logged a trade yet. Log your first; from the third on, your patterns show up.",
      jF: { d: 'Date', p: 'Symbol', s: 'Side', q: 'Size', e: 'Entry', x: 'Exit', sl: 'Stop', f: 'Fee', n: 'Lesson from this trade' }, long: 'Long', short: 'Short',
      jBad: 'Enter the symbol, size, entry and exit correctly.', jEdit: 'Edit', jDel: 'Delete',
      ins: { nosl: function (a, b) { return 'Your trades without a stop made $' + a + ', the rest $' + b + '.'; }, streakL: function (n) { return n + ' losses in a row. Before the next trade, take a breath and reread your plan.'; }, streakW: function (n) { return n + ' wins in a row. Keep the size, keep the process.'; }, ok: 'Read your win rate next to R: a low win rate with a high R still pays.' },
      rT: 'Read and saved', rCont: 'Continue', rSaved: 'Saved', rNoCont: "You haven't read anything yet. Start with the For you feed.", rNoSaved: 'Save any post with ★ and it stays here, sorted by category.', rAll: 'All',
      fT: 'For you', fL: 'Ranked from what you read, saved and follow; teach it with 👍 and 👎.', fMore: 'More', fNone: 'No fresh posts to rank.',
      fWhy: { rel: function (t) { return 'Related to "' + t + '", which you read'; }, c: function (x) { return 'Because you follow ' + x; }, g: function (x) { return 'Because you read ' + x; }, e: function (x) { return 'About ' + x; }, fresh: 'Fresh and trending', new: 'Something new to discover' },
      fUp: 'More like this', fDown: 'Less like this', fSave: 'Save', fUpOk: "Got it, you'll see more like this.", fDownOk: "Got it, you'll see less.", fInt: 'Your interests:', fMute: 'Remove from interests',
      cat: { news: 'News', etf_institutional: 'ETFs & institutions', regulation: 'Regulation', onchain: 'On-chain', community: 'Community', security: 'Security', education: 'Education', products: 'Products', technical: 'Technical analysis', signal: 'Signals' }
    }
  };
  function t() { return D[L3()]; }
  function cl(s) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' '); }
  function e(s) { return esc(cl(s)); }

  /* ---------------------------------------------------------------- the line of the day: Omid Dabbaghchi Mokri's own
     quotes (/data/quotes/<fa|ckb|en>.json, the same list as /quotes/). Fetched once per language and kept in memory; a
     language whose file is not there yet falls back to the Persian one. Every fetched value is read as a stranger's
     writing: only short strings are kept, and they are escaped where they are drawn. */
  var QA = { fa: 'امید دباغچی مکری', ckb: 'ئومێد دەباغچی مکری', en: 'Omid Dabbaghchi Mokri' };
  /* if the file cannot be read at all (offline before it was ever cached): a few of the same quotes, in Persian */
  var QF = { lang: 'fa', au: null, list: [
    { n: 57, t: 'در بازار، دیر پذیرفتن اشتباه گران‌تر از خود اشتباه است.' },
    { n: 150, t: 'آموزش تنها سرمایه‌گذاری‌ای است که بازار نمی‌تواند لیکوییدش کند.' },
    { n: 163, t: 'رشد یعنی روزی برسد که ضرر دیگر تحقیرت نکند، فقط به تو اطلاعات بدهد.' },
    { n: 173, t: 'انضباط یعنی وفاداری به قاعده‌ای که امروز حوصله‌اش را نداری.' },
    { n: 233, t: 'بازار بدترین جا برای ثابت‌کردن خودت است و بهترین جا برای شناختن خودت.' }] };
  var QD = {}, QP = {}, qOff = 0;
  function qClean(j, want) {
    if (!j || typeof j !== 'object' || !Array.isArray(j.quotes)) return null;
    var seen = {}, list = j.quotes.slice(0, 5000).filter(function (q) {
      if (!q || typeof q !== 'object' || typeof q.t !== 'string' || !q.t.trim() || q.t.length > 600) return false;
      var n = q.n; if (typeof n !== 'number' || !isFinite(n) || n < 1 || n > 100000 || n % 1 || seen[n]) return false;
      seen[n] = 1; return true;
    }).map(function (q) { return { n: q.n, t: cl(q.t).replace(/\s+/g, ' ').trim() }; })
      .sort(function (a, b) { return a.n - b.n; });
    if (!list.length) return null;
    var au = j.author && typeof j.author === 'object' && typeof j.author[want] === 'string' && j.author[want].length <= 80 ? cl(j.author[want]).trim() : null;
    if (!au && j.author && typeof j.author.en === 'string' && j.author.en.length <= 80) au = cl(j.author.en).trim();
    return { lang: j.lang === want ? want : 'fa', au: au, list: list };
  }
  function qGet(l) {
    return fetch('/data/quotes/' + l + '.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function qLoad(l) {
    if (!QP[l]) QP[l] = qGet(l).then(function (j) {
      var d = qClean(j, l);
      if (d || l === 'fa') return d;
      var back = QW() === l ? 'en' : 'fa';
      return qGet(back).then(function (f) { var x = qClean(f, back); if (x) x.lang = back; return x; });
    }).then(function (d) { QD[l] = d || QF; return QD[l]; });
    return QP[l];
  }
  /* a reader in a world language (the globe, a page copy, Arabic) gets the line in that language when
     /data/quotes/<code>.json is there (scripts/owner_l10n.py), else the English one */
  var QRTL = { ar: 1, ur: 1, ps: 1, bal: 1, iw: 1 };
  function QW() {
    if (L3() !== 'en') return '';
    var g = function (k) { try { return localStorage.getItem(k); } catch (x) { return null; } };
    var c = (window.EKLP && window.EKLP.c) || (g('ek_ar') === '1' ? 'ar' : g('ek_l')) || '';
    return /^[a-z]{2,4}$/.test(c) && c !== 'fa' && c !== 'ckb' && c !== 'en' ? c : '';
  }
  function day() { return Math.floor(Date.now() / 864e5); }   /* whole UTC days: the same quote as the Telegram bot (scripts/bot_quotes.py) */
  function renderQuote() {
    var l = QW() || L3(), d = QD[l], box = $('#mnQ');
    if (!box) return;
    if (!d) {
      /* the release wrote today's line into the page in three languages (scripts/prefill.py): it stays while the list is on its way */
      var here = !QW() && +box.getAttribute('data-qn') === day() % 1000 + 1 && box.querySelector('div[data-rl="' + l + '"]');
      if (here) [].forEach.call(box.querySelectorAll('[data-rl]'), function (x) { x.hidden = x.getAttribute('data-rl') !== l; });
      else box.innerHTML = '<span class="mn-qk" aria-hidden="true">❝</span><div><small>' + e(t().qT) + '</small><p>…</p></div>';
      qLoad(l).then(function () { if ((QW() || L3()) === l) renderQuote(); });
      return;
    }
    var Q = d.list, i = ((day() + qOff) % Q.length + Q.length) % Q.length, q = Q[i], ql = /^[a-z]{2,4}$/.test(d.lang) ? d.lang : 'fa', qd = ql === 'fa' || ql === 'ckb' || QRTL[ql] ? 'rtl' : 'ltr';
    box.innerHTML = '<span class="mn-qk" aria-hidden="true">❝</span><div><small>' + e(t().qT) + '</small>' +
      '<p lang="' + ql + '" dir="' + qd + '"' + (QW() ? ' translate="no"' : '') + '>' + e(q.t) + '</p>' +
      '<small class="mn-qa"' + (QW() ? ' translate="no"' : '') + '><a href="/quotes/#q-' + q.n + '">— ' + e(d.au || QA[l] || QA.en) + '</a></small></div>' +
      '<button class="btn mn-qn" type="button" id="mnQn">↻ ' + e(t().qNext) + '</button>';
    $('#mnQn').onclick = function () { qOff++; renderQuote(); };
  }

  /* ---------------------------------------------------------------- the journal (same store and rules as /tools/#journal) */
  var JK = 'ek_journal', JMAX = 400, jEditing = -1, jOpen = false;
  function jNum(v) { var n = parseFloat(String(v).replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); }).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[٫,]/g, '.')); return isFinite(n) ? n : NaN; }
  function jOk(r) {
    return r && typeof r === 'object' && typeof r.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.d) &&
      typeof r.p === 'string' && r.p.length > 0 && r.p.length <= 16 && (r.s === 'long' || r.s === 'short') &&
      ['q', 'e', 'x'].every(function (k) { return typeof r[k] === 'number' && isFinite(r[k]) && r[k] > 0 && r[k] < 1e15; }) &&
      typeof r.f === 'number' && isFinite(r.f) && r.f >= 0 && r.f < 1e15 &&
      (r.sl === null || (typeof r.sl === 'number' && isFinite(r.sl) && r.sl > 0 && r.sl < 1e15)) &&
      typeof r.n === 'string' && r.n.length <= 120;
  }
  function jLoad() { var a = ls.get(JK, []); return Array.isArray(a) ? a.filter(jOk).slice(0, JMAX) : []; }
  function jSave(a) { ls.set(JK, a.slice(0, JMAX)); }
  function jPnl(r) { var g = (r.x - r.e) * r.q * (r.s === 'long' ? 1 : -1), net = g - r.f, risk = r.sl ? Math.abs(r.e - r.sl) * r.q : 0; return { net: net, R: risk > 0 ? net / risk : null }; }
  function money(v) { var a = Math.abs(v), s = a >= 1000 ? a.toFixed(0) : a.toFixed(2); return (v > 0 ? '+' : v < 0 ? '−' : '') + hN(s.replace(/\B(?=(\d{3})+(?!\d))/g, L3() === 'en' ? ',' : '٬')); }
  function insight(a) {
    var I = t().ins; if (a.length < 3) return '';
    var run = 0, sign = 0; for (var i = 0; i < a.length; i++) { var s = jPnl(a[i]).net >= 0 ? 1 : -1; if (!sign) sign = s; if (s !== sign) break; run++; }
    if (run >= 3) return sign < 0 ? I.streakL(hN(run)) : I.streakW(hN(run));
    var ns = a.filter(function (r) { return !r.sl; }), ws = a.filter(function (r) { return r.sl; });
    if (ns.length >= 2 && ws.length >= 2) {
      var sa = 0, sb = 0; ns.forEach(function (r) { sa += jPnl(r).net; }); ws.forEach(function (r) { sb += jPnl(r).net; });
      if (sa < sb) return I.nosl(money(sa), money(sb));
    }
    return I.ok;
  }
  function renderJournal() {
    var T3 = t(), a = jLoad(), box = $('#mnJb');
    var head = '<div class="mn-h"><h3>📓 ' + e(T3.jT) + '</h3><a class="mn-lk" href="/journal/">' + e(T3.jAll) + ' ' + T('hArr') + '</a></div><p class="lead mn-sub">' + e(T3.jL) + '</p>';
    var body = '';
    if (!a.length) body = '<p class="disc">' + e(T3.jEmpty) + '</p>';
    else {
      var w = 0, net = 0, R = 0, Rn = 0;
      a.forEach(function (r) { var v = jPnl(r); net += v.net; if (v.net >= 0) w++; if (v.R !== null) { R += v.R; Rn++; } });
      body = '<div class="mn-st">' + [[T3.jN, hN(a.length)], [T3.jW, hN(Math.round(w / a.length * 100)) + (L3() === 'en' ? '%' : '٪')], [T3.jNet, money(net) + ' $', net >= 0 ? 'up' : 'dn'], [T3.jR, Rn ? hN((R / Rn).toFixed(2)) : '—']]
        .map(function (x) { return '<div><small>' + e(x[0]) + '</small><b class="' + (x[2] || '') + '">' + e(x[1]) + '</b></div>'; }).join('') + '</div>';
      var ins = insight(a); if (ins) body += '<p class="mn-ins">💡 ' + e(ins) + '</p>';
      body += '<ul class="mn-jl">' + a.slice(0, 5).map(function (r, i) {
        var v = jPnl(r);
        return '<li><span class="mn-sd ' + r.s + '">' + e(T3[r.s]) + '</span><bdi dir="ltr" class="mn-pr">' + e(r.p) + '</bdi><span class="mn-dt"><bdi dir="ltr">' + e(r.d) + '</bdi>' + (r.n ? ' · ' + e(r.n) : '') + '</span>' +
          '<b class="' + (v.net >= 0 ? 'up' : 'dn') + '">' + e(money(v.net)) + '</b>' +
          '<button type="button" class="mn-ib" data-je="' + i + '" aria-label="' + e(T3.jEdit) + '" title="' + e(T3.jEdit) + '">✎</button>' +
          '<button type="button" class="mn-ib" data-jd="' + i + '" aria-label="' + e(T3.jDel) + '" title="' + e(T3.jDel) + '">×</button></li>';
      }).join('') + '</ul>';
    }
    var F = T3.jF, cur = jEditing >= 0 ? a[jEditing] : null, v = function (k) { return cur && cur[k] != null ? e(cur[k]) : ''; };
    var form = jOpen ? '<form class="mn-jf" id="mnJf" novalidate>' +
      '<label>' + e(F.p) + '<input name="p" dir="ltr" maxlength="16" placeholder="BTCUSDT" value="' + v('p') + '" required></label>' +
      '<label>' + e(F.s) + '<select name="s"><option value="long"' + (cur && cur.s === 'short' ? '' : ' selected') + '>' + e(T3.long) + '</option><option value="short"' + (cur && cur.s === 'short' ? ' selected' : '') + '>' + e(T3.short) + '</option></select></label>' +
      '<label>' + e(F.d) + '<input name="d" type="date" dir="ltr" value="' + (cur ? v('d') : new Date().toISOString().slice(0, 10)) + '"></label>' +
      '<label>' + e(F.q) + '<input name="q" inputmode="decimal" dir="ltr" value="' + v('q') + '" required></label>' +
      '<label>' + e(F.e) + '<input name="e" inputmode="decimal" dir="ltr" value="' + v('e') + '" required></label>' +
      '<label>' + e(F.x) + '<input name="x" inputmode="decimal" dir="ltr" value="' + v('x') + '" required></label>' +
      '<label>' + e(F.sl) + '<input name="sl" inputmode="decimal" dir="ltr" value="' + v('sl') + '"></label>' +
      '<label>' + e(F.f) + '<input name="f" inputmode="decimal" dir="ltr" value="' + (cur ? v('f') : '') + '"></label>' +
      '<label class="mn-wide">' + e(F.n) + '<input name="n" maxlength="120" value="' + v('n') + '"></label>' +
      '<p class="mn-err" id="mnJe" role="alert" hidden></p>' +
      '<div class="mn-wide mn-row"><button class="btn p" type="submit">' + e(cur ? T3.jUpd : T3.jSave) + '</button><button class="btn" type="button" id="mnJx">' + e(T3.jCancel) + '</button></div></form>'
      : '<button class="btn p mn-add" type="button" id="mnJa">' + e(T3.jAdd) + '</button>';
    box.innerHTML = head + body + form;
    var ja = $('#mnJa'); if (ja) ja.onclick = function () { jOpen = true; jEditing = -1; renderJournal(); var i = box.querySelector('[name=p]'); if (i) i.focus(); };
    var jx = $('#mnJx'); if (jx) jx.onclick = function () { jOpen = false; jEditing = -1; renderJournal(); };
    box.querySelectorAll('[data-je]').forEach(function (b) { b.onclick = function () { jEditing = +b.dataset.je; jOpen = true; renderJournal(); var i = box.querySelector('[name=p]'); if (i) i.focus(); }; });
    box.querySelectorAll('[data-jd]').forEach(function (b) { b.onclick = function () { var x = jLoad(); x.splice(+b.dataset.jd, 1); jSave(x); jEditing = -1; renderJournal(); }; });
    var f = $('#mnJf'); if (f) f.onsubmit = function (ev) {
      ev.preventDefault(); var g = function (k) { return f.elements[k].value; };
      var r = { d: /^\d{4}-\d{2}-\d{2}$/.test(g('d')) ? g('d') : new Date().toISOString().slice(0, 10), p: g('p').trim().toUpperCase().replace(/[^A-Z0-9/.-]/g, '').slice(0, 16),
        s: g('s') === 'short' ? 'short' : 'long', q: jNum(g('q')), e: jNum(g('e')), x: jNum(g('x')), f: g('f').trim() === '' ? 0 : jNum(g('f')),
        sl: g('sl').trim() === '' ? null : jNum(g('sl')), n: cl(g('n')).slice(0, 120) };
      if (!jOk(r)) { var er = $('#mnJe'); er.textContent = T3.jBad; er.hidden = false; return; }
      var x = jLoad(); if (jEditing >= 0 && jEditing < x.length) x[jEditing] = r; else x.unshift(r);
      x.sort(function (p, q) { return p.d < q.d ? 1 : p.d > q.d ? -1 : 0; }); jSave(x); jOpen = false; jEditing = -1; renderJournal();
    };
  }

  /* ---------------------------------------------------------------- the posts, the reader's own signals, and the ranking */
  /* the page's own list (getPL and plWords in me/index.html): fetched once, whoever asks first */
  function posts() { return getPL().then(function (a) { return plWords().then(function () { return a || []; }); }).catch(function () { return []; }); }
  function title(p) { var tr = p.tr && p.tr[L3()]; return cl((L3() !== 'fa' && tr && tr.title) || p.title || '').replace(/\s+/g, ' ').slice(0, 150); }
  function coins(p) { return Array.isArray(p.coins) ? p.coins.filter(function (c) { return typeof c === 'string' && /^[A-Z0-9]{1,12}$/.test(c); }) : []; }
  function ents(p) { return Array.isArray(p.ents) ? p.ents.filter(function (x) { return typeof x === 'string' && x.length < 40; }) : []; }
  function saved() { var a = ls.get('ek_saved', []); return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'number'; }) : []; }
  function readLog() {
    var a = ls.get('ek_recent', []), o = [];
    (Array.isArray(a) ? a : []).forEach(function (x) { var m = x && typeof x.p === 'string' && /^\/p\/(\d{1,9})\/?$/.exec(x.p); if (m) o.push({ id: +m[1], at: +x.at || 0 }); });
    return o;
  }
  function taste() { var x = ls.get('ek_taste', null); return x && typeof x === 'object' && !Array.isArray(x) ? { up: x.up && typeof x.up === 'object' ? x.up : {}, dn: x.dn && typeof x.dn === 'object' ? x.dn : {} } : { up: {}, dn: {} }; }
  var FOLLOW = { btc: ['c:BTC'], eth: ['c:ETH'], etf: ['g:etf_institutional'], reg: ['g:regulation'], chain: ['g:onchain'], sec: ['g:security'], edu: ['g:education'], ta: ['g:technical', 'g:signal'] };
  function keysOf(p) { var k = coins(p).slice(0, 4).map(function (c) { return 'c:' + c; }); if (p.category) k.push('g:' + p.category); ents(p).slice(0, 3).forEach(function (x) { k.push('e:' + x); }); return k; }
  function profile(byId) {
    var W = {}, add = function (k, v) { if (/^[cge]:.{1,40}$/.test(k)) W[k] = (W[k] || 0) + v; }, now = Date.now();
    readLog().forEach(function (r) { var p = byId[r.id]; if (!p) return; var f = Math.pow(.5, Math.max(0, now - r.at) / (14 * 864e5)); keysOf(p).forEach(function (k) { add(k, (k[0] === 'e' ? 1 : 2) * f); }); });
    saved().forEach(function (id) { var p = byId[id]; if (p) keysOf(p).forEach(function (k) { add(k, k[0] === 'e' ? 2 : 4); }); });
    (ls.get('ek_follow', []) || []).forEach(function (f) { (FOLLOW[f] || []).forEach(function (k) { add(k, 3); }); });
    (ls.get('ek_watch', []) || []).forEach(function (c) { if (typeof c === 'string') add('c:' + c.toUpperCase(), 2); });
    var tz = taste(); Object.keys(tz.up).forEach(function (k) { add(k, 3 * Math.min(5, +tz.up[k] || 0)); }); Object.keys(tz.dn).forEach(function (k) { add(k, -4 * Math.min(5, +tz.dn[k] || 0)); });
    return W;
  }
  function label(k) { var C = t().cat, v = k.slice(2); return k[0] === 'g' ? (C[v] || v) : v; }
  var fN = 8, flash = {};
  function rank(all, byId) {
    var W = profile(byId), read = {}, sv = {}, now = Date.now();
    readLog().forEach(function (r) { read[r.id] = 1; }); saved().forEach(function (id) { sv[id] = 1; });
    var recentRead = readLog().slice(0, 8).map(function (r) { return byId[r.id]; }).filter(Boolean);
    var pool = all.filter(function (p) { return p.q !== 'low' && ['promo', 'notice'].indexOf(p.kind) < 0 && !read[p.id] && now - Date.parse(p.date) < 21 * 864e5; }).slice(0, 400);
    var cold = !Object.keys(W).some(function (k) { return W[k] > 0; });
    pool.forEach(function (p) {
      var hrs = Math.max(0, now - Date.parse(p.date)) / 36e5, best = null, s = 2.2 * Math.exp(-hrs / 48) + Math.min(1, Math.log10(1 + (parseFloat(p.views) || 0)) / 4);
      keysOf(p).forEach(function (k) { var w = (W[k] || 0) * (k[0] === 'e' ? .5 : 1); s += w; if (w > 0 && (!best || w > best.w)) best = { k: k, w: w }; });
      var rel = null; recentRead.some(function (q) { if (q.id === p.id) return false; var sh = ents(q).filter(function (x) { return ents(p).indexOf(x) >= 0; }).length + coins(q).filter(function (c) { return coins(p).indexOf(c) >= 0 && c !== 'BTC'; }).length; if (sh >= 2) { rel = q; return true; } return false; });
      if (rel) s += 1.5;
      p._s = s; p._b = best; p._r = rel;
    });
    pool.sort(function (a, b) { return b._s - a._s; });
    var out = [], used = {}, rest = pool.slice();
    while (out.length < fN && rest.length) {
      if (!cold && out.length % 5 === 4) {   // every fifth card looks past the reader's habits, so the feed doesn't close in on itself
        var ex = rest.filter(function (p) { return !p._b && !used[p.category]; })[0];
        if (ex) { ex._x = 1; out.push(ex); rest.splice(rest.indexOf(ex), 1); continue; }
      }
      var bi = 0, bs = -1e9; rest.slice(0, 40).forEach(function (p, i) { var v = p._s * Math.pow(.6, used[p.category] || 0) * Math.pow(.7, (p._b && used[p._b.k]) || 0); if (v > bs) { bs = v; bi = i; } });
      var pk = rest.splice(bi, 1)[0]; used[pk.category] = (used[pk.category] || 0) + 1; if (pk._b) used[pk._b.k] = (used[pk._b.k] || 0) + 1; out.push(pk);
    }
    return { list: out, W: W, more: pool.length > out.length };
  }
  function why(p) {
    var Y = t().fWhy;
    if (p._x) return Y.new; if (p._r) return Y.rel(title(p._r).slice(0, 48) + (title(p._r).length > 48 ? '…' : ''));
    if (p._b) return p._b.k[0] === 'c' ? Y.c(label(p._b.k)) : p._b.k[0] === 'g' ? Y.g(label(p._b.k)) : Y.e(label(p._b.k));
    return Y.fresh;
  }
  function teach(k, dir) { if (!/^[cge]:.{1,40}$/.test(k)) return; var tz = taste(), a = dir > 0 ? tz.up : tz.dn, b = dir > 0 ? tz.dn : tz.up; a[k] = Math.min(5, (+a[k] || 0) + 1); if (b[k]) { b[k] = Math.max(0, b[k] - 1); if (!b[k]) delete b[k]; } ls.set('ek_taste', tz); }
  function toggleSave(id) { var a = saved(), i = a.indexOf(id); if (i >= 0) a.splice(i, 1); else a.push(id); ls.set('ek_saved', a.slice(-500)); }

  function renderFeedMine(all, byId) {
    var T3 = t(), R = rank(all, byId), sv = saved();
    var top = Object.keys(R.W).filter(function (k) { return R.W[k] > 1.5 && k[0] !== 'e'; }).sort(function (a, b) { return R.W[b] - R.W[a]; }).slice(0, 6);
    var h = '<div class="mn-h"><h3>✨ ' + e(T3.fT) + '</h3></div><p class="lead mn-sub">' + e(T3.fL) + '</p>';
    if (top.length) h += '<div class="mn-int"><small>' + e(T3.fInt) + '</small>' + top.map(function (k) { return '<button type="button" class="chip mn-tg" data-mute="' + e(k) + '" title="' + e(T3.fMute) + '">' + e(label(k)) + ' <span aria-hidden="true">×</span></button>'; }).join('') + '</div>';
    if (!R.list.length) h += '<p class="disc">' + e(T3.fNone) + '</p>';
    h += '<div class="mn-fd">' + R.list.map(function (p) {
      var k = (p._b && p._b.k) || (p.category ? 'g:' + p.category : ''), ph = Array.isArray(p.photos) && typeof p.photos[0] === 'string' && /^\/data\/(?:deepimg|postimg)\/[\w.-]+\.(jpe?g|png|webp)$/i.test(p.photos[0]) ? p.photos[0] : '';
      return '<article class="mn-card' + (flash[p.id] ? ' fl' : '') + '">' + (ph ? '<a class="mn-im" href="/p/' + p.id + '/" tabindex="-1" aria-hidden="true"><img src="' + e(ph.replace(/(\/deepimg\/[\w.-]+)\.jpe?g$/i, '$1-540.webp')) + '" data-j="' + e(ph) + '" onerror="this.onerror=null;this.src=this.dataset.j" alt="" loading="lazy" decoding="async"></a>' : '') +
        '<div class="mn-cb"><small class="mn-why">' + e(why(p)) + '</small><a class="mn-tt" href="/p/' + p.id + '/">' + e(title(p)) + '</a><small class="mn-meta">' + e(ago(p.date)) + (p.category ? ' · ' + e(label('g:' + p.category)) : '') + (coins(p).length ? ' · <bdi dir="ltr">' + e(coins(p).slice(0, 3).join(' ')) + '</bdi>' : '') + '</small>' +
        (flash[p.id] ? '<small class="mn-ok">' + e(flash[p.id]) + '</small>' : '') +
        '<div class="mn-act"><button type="button" class="mn-ib' + (sv.indexOf(p.id) >= 0 ? ' on' : '') + '" data-sv="' + p.id + '" aria-pressed="' + (sv.indexOf(p.id) >= 0) + '" title="' + e(T3.fSave) + '" aria-label="' + e(T3.fSave) + '">' + (sv.indexOf(p.id) >= 0 ? '★' : '☆') + '</button>' +
        (k ? '<button type="button" class="mn-ib" data-up="' + p.id + '" data-k="' + e(k) + '" title="' + e(T3.fUp) + '" aria-label="' + e(T3.fUp) + '">👍</button><button type="button" class="mn-ib" data-dn="' + p.id + '" data-k="' + e(k) + '" title="' + e(T3.fDown) + '" aria-label="' + e(T3.fDown) + '">👎</button>' : '') + '</div></div></article>';
    }).join('') + '</div>';
    if (R.more) h += '<button class="btn mn-more" type="button" id="mnFm">' + e(T3.fMore) + '</button>';
    var box = $('#mnF'); box.innerHTML = h;
    box.querySelectorAll('[data-sv]').forEach(function (b) { b.onclick = function () { toggleSave(+b.dataset.sv); renderMine(); }; });
    box.querySelectorAll('[data-up]').forEach(function (b) { b.onclick = function () { teach(b.dataset.k, 1); flash = {}; flash[+b.dataset.up] = T3.fUpOk; renderMine(); }; });
    box.querySelectorAll('[data-dn]').forEach(function (b) { b.onclick = function () { teach(b.dataset.k, -1); flash = {}; renderMine(); }; });
    box.querySelectorAll('[data-mute]').forEach(function (b) { b.onclick = function () { var k = b.dataset.mute; for (var i = 0; i < 3; i++) teach(k, -1); renderMine(); }; });
    var m = $('#mnFm'); if (m) m.onclick = function () { fN += 8; renderMine(); };
  }

  /* ---------------------------------------------------------------- my desk: every trading part of the site from here, with
     what this browser holds of each; and the one name of the visitor (ek_chat_nick: the chat and /floor/ read the same) */
  function kArr(k) { var a = ls.get(k, []); return Array.isArray(a) ? a : []; }
  function kAll(re) { var o = []; try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (re.test(k)) o = o.concat(kArr(k)); } } catch (x) { /* no storage */ } return o.filter(function (x) { return x && typeof x === 'object'; }); }
  function myName() { var n = ls.get('ek_chat_nick', ''); n = typeof n === 'string' ? cl(n).trim().slice(0, 24) : ''; return /^anon\d{4}$/.test(n) ? '' : n; }
  var nMsg = '';
  function renderDesk() {
    var box = $('#mnD'); if (!box) return; var T3 = t(), H = ls.get('ek_jx', null), bk = H && Array.isArray(H.pb) ? H.pb.length : 0, own = {};
    kAll(/^ek_floor_own\d_cache$/).forEach(function (x) { if ((x.kind === 30078 || x.kind === 30023) && typeof x.id === 'string') own[(x.tags && x.tags[0] || [])[1] || x.id] = 1; });
    var n = [jLoad().length + kAll(/^ek_jx_t_/).length, kArr('ek_ideas').length, bk, kAll(/^ek_pad_\d+$/).filter(function (x) { return x.k === 'n' && !x.z; }).length, Object.keys(own).length];
    var to = ['/journal/', '/journal/#plan', '/journal/#book', '/notes/', '/floor/', '/strategy-lab/', '/market/', '/calendar/'], ic = ['📓', '🎯', '📘', '📝', '👥', '🧪', '📈', '📅'], nm = myName();
    var h = '<div class="mn-h"><h3>🗂 ' + e(T3.dkT) + '</h3></div><p class="lead mn-sub">' + e(T3.dkL) + '</p>' +
      '<form class="mn-nm" id="mnNf" autocomplete="off"><label for="mnNi"><b>' + e(T3.dkN) + '</b><small>' + e(T3.dkNs) + '</small></label><input id="mnNi" name="n" maxlength="24" dir="auto" spellcheck="false" value="' + e(nm) + '"><button class="btn' + (nm ? '' : ' p') + '" type="submit">' + e(T3.jSave) + '</button><p class="mn-nmm" role="status">' + e(nMsg) + '</p></form>' +
      '<div class="mn-dk">' + to.map(function (u, i) { return '<a class="hb-row" href="' + u + '"><span class="hb-ic" aria-hidden="true">' + ic[i] + '</span><span><b>' + e(T3.rows[i]) + '</b><small>' + (n[i] ? hN(n[i]) + ' ' + e(n[i] === 1 && L3() === 'en' ? T3.u[i].replace(/s( |$)/, '$1') : T3.u[i]) : e(T3.subs[i])) + '</small></span></a>'; }).join('') + '</div>';
    box.innerHTML = h;
    $('#mnNf').onsubmit = function (ev) {
      ev.preventDefault(); var v = cl($('#mnNi').value).replace(/\s+/g, ' ').trim().replace(/^[@#\s]+/, ''), num = v.replace(/[۰-۹٠-٩\s+()-]/g, '1');
      if (Array.from(v).length < 2 || /\S@\S/.test(v) || /^[\d]+$/.test(num) || /https?:|www\./i.test(v)) { nMsg = T3.dkNe; $('.mn-nmm').textContent = nMsg; $('#mnNi').focus(); return; }
      ls.set('ek_chat_nick', v); var c = $('#ch-nick'); if (c) { c.value = v; c.form.dispatchEvent(new Event('submit', { cancelable: true })); }   /* the open chat takes it too */
nMsg = T3.dkNo; renderDesk(); nMsg = '';
    };
  }

  var rTab = 'c', rCat = '';
  function renderReading(byId) {
    var T3 = t(), h = '<div class="mn-h"><h3>📚 ' + e(T3.rT) + '</h3></div><div class="mn-tabs" role="tablist">' +
      ['c', 's'].map(function (k) { return '<button type="button" role="tab" aria-selected="' + (rTab === k) + '" class="' + (rTab === k ? 'on' : '') + '" data-rt="' + k + '">' + e(k === 'c' ? T3.rCont : T3.rSaved) + (k === 's' ? ' <b>' + hN(saved().filter(function (id) { return byId[id]; }).length) + '</b>' : '') + '</button>'; }).join('') + '</div>';
    if (rTab === 'c') {
      var a = ls.get('ek_recent', []), rows = (Array.isArray(a) ? a : []).filter(function (x) { return x && typeof x.p === 'string' && /^\/[\w\-\/%.]*$/.test(x.p) && x.p !== '/me/'; }).slice(0, 7);
      var enc = ls.get('enc:hist', null);
      h += rows.length ? '<ul class="mn-rl">' + rows.map(function (x) {
        var m = /^\/p\/(\d+)\/?$/.exec(x.p), p = m && byId[+m[1]];
        return '<li><a href="' + e(x.p) + '"><span aria-hidden="true">' + (p ? '📰' : '🧭') + '</span><span><b>' + e(p ? title(p) : (x.t || x.p).slice(0, 90)) + '</b><small>' + e(ago(x.at)) + '</small></span><i aria-hidden="true">' + T('hArr') + '</i></a></li>';
      }).join('') + '</ul>' : '<p class="disc">' + e(T3.rNoCont) + '</p>';
      if (enc && Array.isArray(enc) && enc.length) h += '';
    } else {
      var ids = saved().slice().reverse().map(function (id) { return byId[id]; }).filter(Boolean), cats = {};
      ids.forEach(function (p) { if (p.category) cats[p.category] = (cats[p.category] || 0) + 1; });
      if (ids.length) {
        h += '<div class="mn-int">' + ['' ].concat(Object.keys(cats)).map(function (c) { return '<button type="button" class="chip' + (rCat === c ? ' on' : '') + '" data-rc="' + e(c) + '">' + e(c ? label('g:' + c) : T3.rAll) + ' ' + hN(c ? cats[c] : ids.length) + '</button>'; }).join('') + '</div>';
        h += '<ul class="mn-rl">' + ids.filter(function (p) { return !rCat || p.category === rCat; }).slice(0, 20).map(function (p) {
          return '<li><a href="/p/' + p.id + '/"><span aria-hidden="true">★</span><span><b>' + e(title(p)) + '</b><small>' + e(ago(p.date)) + ' · ' + e(label('g:' + p.category)) + '</small></span></a><button type="button" class="mn-ib on" data-us="' + p.id + '" aria-label="' + e(T3.fSave) + '">★</button></li>';
        }).join('') + '</ul>';
      } else h += '<p class="disc">' + e(T3.rNoSaved) + '</p>';
    }
    var box = $('#mnR'); box.innerHTML = h;
    box.querySelectorAll('[data-rt]').forEach(function (b) { b.onclick = function () { rTab = b.dataset.rt; renderMine(); }; });
    box.querySelectorAll('[data-rc]').forEach(function (b) { b.onclick = function () { rCat = b.dataset.rc; renderMine(); }; });
    box.querySelectorAll('[data-us]').forEach(function (b) { b.onclick = function () { toggleSave(+b.dataset.us); renderMine(); }; });
  }

  function renderMine() {
    if (!$('#mnF')) return;
    try { renderQuote(); } catch (x) { console.error(x); }
    try { window.renderDesk(); } catch (x) { console.error(x); }
    try { renderJournal(); } catch (x) { console.error(x); }
    posts().then(function (all) {
      var byId = {}; all.forEach(function (p) { byId[p.id] = p; });
      try { renderReading(byId); } catch (x) { console.error(x); }
      try { renderFeedMine(all, byId); } catch (x) { console.error(x); }
    });
  }
  window.renderMine = renderMine;
  window.renderDesk = function () { if (!(document.activeElement && document.activeElement.id === 'mnNi')) renderDesk(); };
  window.addEventListener('ek:sync', function () { if (!jOpen) renderMine(); });
  renderMine();
  /* the account box keeps its place while the account service answers (me/mine.css); if it never comes, the place closes */
  setTimeout(function () { var h = $('.mx-hr'); if (h && !h.querySelector('.ek-ac-out,.ek-ac-bar,.ek-ac-top')) h.classList.add('mx-none'); }, 8000);
})();
