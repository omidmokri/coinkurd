/* Author: Omid Dabbaghchi Mokri. entekhab.net: ready pages for the drawing board, first the lessons of technical analysis, then everyday ones.
   EKBT.list(language 0 fa 1 ckb 2 en, rtl) → [{k, name, els}]; every page is 1600 × 900 and everything on it can be changed. */
(function () {
  'use strict';
  var w = window, O = '#f7931a', G = '#22c55e', R = '#ef4444', B = '#38bdf8', Y = '#facc15', M = '#94a3b8';
  w.EKBT = { list: function (L, rtl) {
    var n = 0, E; function t(a) { return typeof a === 'string' ? a : a[L]; } function id() { return 'x' + (++n); }
    function page(title) { E = [{ t: 'frame', id: id(), x: 0, y: 0, w: 1600, h: 900, tx: t(title) }]; txt(rtl ? 1540 : 60, 44, title, 46, { c: O, side: 1 }); }
    /* side 1: x is the edge the words start from; otherwise x is their middle */
    function txt(x, y, s, fs, o) { o = o || {}; var W = o.w || 600, e = { t: 'text', id: id(), x: o.side ? (rtl ? x - W : x) : x - W / 2, y: y, w: W, h: fs * 1.5, tx: t(s), fs: fs, c: o.c || 'ink', al: o.side ? undefined : 'c' }; if (o.b !== 0) e.bo = 1; if (o.wr) e.wr = 1; E.push(e); return e.id; }
    function line(a, o) { o = o || {}; E.push({ t: 'line', id: id(), a: a, c: o.c || 'ink', w: o.w || 4, h1: o.h1 || 0, h0: o.h0 || 0, ds: o.ds, k: 0 }); }
    function path(P, o) { o = o || {}; E.push({ t: 'poly', id: id(), p: P, c: o.c || 'ink', w: o.w || 6, lb: o.lb, ds: o.ds }); }
    /* candles in page points: x of the first, width of one, [open, high, low, close] as y */
    function cnd(x, cw, D) { var a = 1e9, b = -1e9; D.forEach(function (v) { a = Math.min(a, v[1]); b = Math.max(b, v[2]); }); E.push({ t: 'cnd', id: id(), x: x, y: a, w: D.length * cw, h: b - a, d: D.map(function (v) { return v.map(function (q) { return (q - a) / (b - a); }); }) }); }
    function box(x, y, W, H, s, o) { o = o || {}; var i = id(); E.push({ t: 'shape', id: i, s: o.s || 'round', x: x, y: y, w: W, h: H, c: o.c || O, sw: o.sw == null ? 3 : o.sw, f: o.f, fo: o.f ? o.fo || 0.18 : undefined, tx: s ? t(s) : undefined, fs: o.fs || 28 }); return i; }
    function tie(a, b, o) { o = o || {}; E.push({ t: 'line', id: id(), a: [0, 0, 1, 1], c: o.c || 'ink', w: 3, h1: o.h1 == null ? 1 : o.h1, h0: 0, k: o.k || 0, m: o.k === 1 ? [0, 0] : undefined, b0: { i: a, u: o.u0 == null ? 0.5 : o.u0, v: o.v0 == null ? 0.5 : o.v0 }, b1: { i: b, u: o.u1 == null ? 0.5 : o.u1, v: o.v1 == null ? 0.5 : o.v1 }, tx: o.tx ? t(o.tx) : undefined }); }
    function table(x, y, W, H, rows, o) { o = o || {}; E.push({ t: 'table', id: id(), x: x, y: y, w: W, h: H, rows: rows.map(function (r) { return r.map(t); }), hd: 1, fs: o.fs || 28, c: 'ink', cw: o.cw }); }
    function note(x, y, s, f, S) { E.push({ t: 'note', id: id(), x: x, y: y, w: S || 210, h: S || 210, f: f, tx: s ? t(s) : '', fs: 32 }); }
    var out = []; function add(k, name, f) { page(name); f(); out.push({ k: k, name: t(name), els: E }); }

    add('lesson', ['صفحهٔ عنوان درس', 'پەڕەی سەردێڕی وانە', 'Lesson title page'], function () { E.pop(); txt(800, 300, ['عنوان درس', 'سەردێڕی وانە', 'Lesson title'], 96, { c: O, w: 1300 }); txt(800, 480, ['موضوع امروز را اینجا بنویس', 'بابەتی ئەمڕۆ لێرە بنووسە', "Write today's topic here"], 42, { w: 1300, b: 0 }); line([560, 630, 1040, 630], { c: O, w: 5 }); txt(800, 670, 'entekhab.net', 32, { c: M, w: 600 }); });

    add('candle', ['ساختمان کندل', 'پێکهاتەی مۆم', 'Anatomy of a candle'], function () {
      cnd(330, 190, [[640, 180, 760, 300]]); cnd(1080, 190, [[300, 180, 760, 640]]); txt(425, 800, ['کندل صعودی', 'مۆمی سەرکەوتوو', 'Bullish candle'], 36, { c: G }); txt(1175, 800, ['کندل نزولی', 'مۆمی دابەزیو', 'Bearish candle'], 36, { c: R });
      [[180, ['بیشترین قیمت', 'بەرزترین نرخ', 'High'], 0], [760, ['کمترین قیمت', 'نزمترین نرخ', 'Low'], 0]].forEach(function (q) { txt(800, q[0] - 26, q[1], 32, { w: 330 }); line([640, q[0], 445, q[0]], { h1: 1, w: 3, c: M }); line([960, q[0], 1155, q[0]], { h1: 1, w: 3, c: M }); });
      txt(130, 274, ['بسته شدن', 'داخستن', 'Close'], 32, { w: 200 }); line([225, 300, 330, 300], { h1: 1, w: 3, c: M }); txt(130, 614, ['باز شدن', 'کردنەوە', 'Open'], 32, { w: 200 }); line([225, 640, 330, 640], { h1: 1, w: 3, c: M }); txt(1475, 274, ['باز شدن', 'کردنەوە', 'Open'], 32, { w: 200 }); line([1380, 300, 1275, 300], { h1: 1, w: 3, c: M }); txt(1475, 614, ['بسته شدن', 'داخستن', 'Close'], 32, { w: 200 }); line([1380, 640, 1275, 640], { h1: 1, w: 3, c: M });
      txt(800, 440, ['بدنه: فاصلهٔ باز و بسته شدن', 'لەش: مەودای نێوان کردنەوە و داخستن', 'Body: from open to close'], 30, { w: 440, c: O, wr: 1 }); txt(800, 560, ['سایه: جایی که قیمت رفت و برگشت', 'سێبەر: ئەو شوێنەی نرخ چوو و گەڕایەوە', 'Wick: where price went and came back'], 30, { w: 440, c: O, wr: 1 });
    });

    add('patterns', ['الگوهای کندلی', 'شێوازەکانی مۆم', 'Candle patterns'], function () {
      var P = [['چکش', 'چەکوش', 'Hammer'], ['ستارهٔ دنباله‌دار', 'ئەستێرەی کشاو', 'Shooting star'], ['دوجی', 'دۆجی', 'Doji'], ['پوشای صعودی', 'داپۆشەری سەرکەوتوو', 'Bullish engulfing'], ['پوشای نزولی', 'داپۆشەری دابەزیو', 'Bearish engulfing'], ['ستارهٔ صبحگاهی', 'ئەستێرەی بەیانی', 'Morning star']];
      var D = [[[200, 190, 262, 250], [250, 240, 312, 300], [318, 296, 392, 300]], [[330, 268, 340, 280], [280, 218, 290, 230], [214, 140, 238, 232]], [[300, 200, 380, 303]], [[220, 210, 300, 290], [306, 180, 320, 196]], [[300, 210, 310, 220], [204, 190, 330, 316]], [[190, 180, 300, 290], [316, 304, 344, 326], [310, 206, 318, 220]]];
      P.forEach(function (p, i) { var c = i % 3, r = Math.floor(i / 3), x = rtl ? 1070 - c * 505 : 70 + c * 505, y = 130 + r * 380, d = D[i], cw = 62; box(x, y, 460, 350, null, { c: M, sw: 1.5 }); cnd(x + 230 - d.length * cw / 2, cw, d.map(function (v) { return v.map(function (q) { return y - 130 + q + (i === 0 ? -10 : i === 1 ? 10 : 0); }); })); txt(x + 230, y + 288, p, 32, { w: 440 }); });
    });

    add('trend', ['روند صعودی، نزولی و رنج', 'ڕەوتی سەرکەوتوو، دابەزیو و تەخت', 'Uptrend, downtrend and range'], function () {
      path([80, 700, 180, 480, 250, 580, 350, 360, 420, 460, 520, 220], { c: G, lb: ['', 'HH', 'HL', 'HH', 'HL', 'HH'] }); path([590, 240, 690, 470, 760, 360, 860, 590, 930, 480, 1030, 710], { c: R, lb: ['', 'LL', 'LH', 'LL', 'LH', 'LL'] }); path([1100, 580, 1170, 340, 1250, 600, 1330, 340, 1410, 600, 1500, 340], { c: B }); line([1090, 325, 1520, 325], { c: M, ds: 1, w: 3 }); line([1090, 615, 1520, 615], { c: M, ds: 1, w: 3 });
      txt(300, 770, ['سقف‌ها و کف‌ها بالاتر می‌روند', 'لووتکە و بنەکان بەرزتر دەبن', 'Higher highs, higher lows'], 30, { c: G, w: 480 }); txt(810, 770, ['سقف‌ها و کف‌ها پایین‌تر می‌آیند', 'لووتکە و بنەکان نزمتر دەبن', 'Lower highs, lower lows'], 30, { c: R, w: 480 }); txt(1305, 770, ['قیمت بین دو سطح می‌ماند', 'نرخ لەنێوان دوو ئاستدا دەمێنێتەوە', 'Price stays between two levels'], 30, { c: B, w: 480 });
    });

    add('levels', ['حمایت و مقاومت', 'پاڵپشت و بەرگری', 'Support and resistance'], function () {
      line([80, 260, 1520, 260], { c: R, w: 4 }); line([80, 640, 1520, 640], { c: G, w: 4 }); txt(rtl ? 1510 : 90, 190, ['مقاومت', 'بەرگری', 'Resistance'], 36, { c: R, side: 1 }); txt(rtl ? 1510 : 90, 660, ['حمایت', 'پاڵپشت', 'Support'], 36, { c: G, side: 1 }); path([120, 480, 260, 270, 420, 630, 560, 275, 720, 632, 860, 268, 960, 420, 1080, 180, 1200, 255, 1420, 110]);
      E.push({ t: 'shape', id: id(), s: 'ellipse', x: 1140, y: 200, w: 120, h: 110, c: Y, sw: 4, fs: 20 }); txt(1250, 340, ['مقاومت شکسته شد و حالا حمایت است', 'بەرگری شکا و ئێستا پاڵپشتە', 'Broken resistance now acts as support'], 28, { c: Y, w: 480, wr: 1 }); txt(800, 780, ['هر سطح یک ناحیه است، نه یک خط باریک.', 'هەر ئاستێک ناوچەیەکە، نەک هێڵێکی باریک.', 'A level is an area, not a thin line.'], 32, { w: 1200, b: 0 });
    });

    add('fibo', ['اصلاح فیبوناچی', 'گەڕانەوەی فیبۆناچی', 'Fibonacci retracement'], function () {
      path([200, 760, 420, 560, 500, 620, 820, 220, 1010, 420, 1060, 390, 1120, 467, 1360, 180]); E.push({ t: 'fib', id: id(), a: [200, 760, 820, 220], c: M, w: 2 }); txt(1330, 520, ['قیمت معمولاً بخشی از حرکت را پس می‌دهد و بعد ادامه می‌دهد. جایش از پیش معلوم نیست.', 'نرخ زۆرجار بەشێک لە جوڵەکە دەگەڕێنێتەوە و دواتر بەردەوام دەبێت. شوێنەکەی لەپێشەوە دیار نییە.', 'Price often gives back part of a move before it goes on. Where is not known beforehand.'], 30, { w: 440, wr: 1, b: 0 });
    });

    add('risk', ['ریسک و پاداش', 'مەترسی و پاداشت', 'Risk and reward'], function () {
      E.push({ t: 'pos', id: id(), a: [90, 560, 690, 700, 280], c: 'ink', w: 2 }); path([90, 640, 180, 540, 250, 600, 330, 470, 400, 520, 520, 360, 580, 400, 690, 280], { w: 5 });
      table(800, 190, 720, 420, [[['R:R', 'R:R', 'R:R'], ['حداقل درصد برد برای سربه‌سر شدن', 'کەمترین ڕێژەی بردنەوە بۆ یەکسانبوون', 'Win rate needed to break even']], ['1 : 1', '50%'], ['1 : 2', '33.3%'], ['1 : 3', '25%'], ['1 : 4', '20%']], { fs: 32, cw: [0.35, 0.65] }); txt(1160, 660, ['بدون حساب کارمزد. ریسک هر معامله را پیش از ورود معلوم کن.', 'بێ حیسابکردنی کرێ. مەترسیی هەر مامەڵەیەک پێش چوونەژوورەوە دیاری بکە.', 'Fees not counted. Decide the risk of each trade before you enter.'], 28, { w: 700, wr: 1, b: 0 });
    });

    add('classic', ['الگوهای کلاسیک', 'شێوازە کلاسیکەکان', 'Classic patterns'], function () {
      function cell(i, name) { var c = i % 2, r = Math.floor(i / 2), x = (rtl ? 1 - c : c) * 750 + 70, y = 130 + r * 375; box(x, y, 710, 345, null, { c: M, sw: 1.5 }); txt(x + 355, y + 285, name, 30, { w: 640 }); return [x, y]; } function P(q, a, o) { path(a.map(function (v, i) { return i % 2 ? q[1] + v : q[0] + v; }), o); } function Ln(q, a, o) { line([q[0] + a[0], q[1] + a[1], q[0] + a[2], q[1] + a[3]], o); }
      var q = cell(0, ['سر و شانه', 'سەر و شان', 'Head and shoulders']); P(q, [50, 260, 160, 130, 235, 215, 345, 45, 455, 215, 535, 130, 650, 265]); Ln(q, [170, 215, 640, 215], { c: R, ds: 1, w: 3 }); q = cell(1, ['سقف دوقلو', 'لووتکەی دووانە', 'Double top']); P(q, [50, 260, 210, 55, 345, 190, 480, 55, 650, 262]); Ln(q, [220, 190, 650, 190], { c: R, ds: 1, w: 3 });
      q = cell(2, ['مثلث', 'سێگۆشە', 'Triangle']); P(q, [50, 260, 130, 50, 235, 235, 330, 95, 420, 200, 490, 130, 550, 165, 660, 40]); Ln(q, [120, 40, 560, 145], { c: B, w: 3 }); Ln(q, [60, 268, 560, 160], { c: B, w: 3 }); q = cell(3, ['پرچم', 'ئاڵا', 'Flag']); P(q, [60, 265, 260, 60, 320, 125, 375, 85, 435, 155, 490, 110, 660, 20]); Ln(q, [250, 48, 510, 118], { c: B, w: 3 }); Ln(q, [310, 135, 500, 185], { c: B, w: 3 });
    });

    add('plan', ['پلن معامله', 'پلانی مامەڵە', 'Trade plan'], function () { table(70, 140, 1460, 690, [[['بخش', 'بەش', 'Part'], ['پاسخ من', 'وەڵامی من', 'My answer']], [['نماد و تایم‌فریم', 'هێما و تایمفرەیم', 'Symbol and timeframe'], ''], [['روند تایم‌فریم بالاتر', 'ڕەوتی تایمفرەیمی گەورەتر', 'Trend on the higher timeframe'], ''], [['دلیل ورود', 'هۆکاری چوونەژوورەوە', 'Reason to enter'], ''], [['ورود، استاپ و تارگت', 'چوونەژوورەوە، ستۆپ و ئامانج', 'Entry, stop and target'], ''], [['ریسک از کل سرمایه', 'مەترسی لە کۆی سەرمایە', 'Risk from the whole account'], ''], [['کی از ایده‌ام دست می‌کشم؟', 'کەی واز لە بیرۆکەکەم دەهێنم؟', 'What would prove me wrong?'], '']], { fs: 32, cw: [0.36, 0.64] }); });

    add('flow', ['نمودار تصمیم', 'هێڵکاریی بڕیار', 'Decision chart'], function () {
      var a = box(620, 130, 360, 110, ['روند مشخص است؟', 'ڕەوت ڕوونە؟', 'Is the trend clear?'], { f: O }), b = box(620, 330, 360, 110, ['قیمت به سطح مهم رسیده؟', 'نرخ گەیشتووەتە ئاستێکی گرنگ؟', 'Is price at a key level?'], { f: O }), c = box(620, 530, 360, 110, ['ریسک به پاداش خوب است؟', 'مەترسی بۆ پاداشت باشە؟', 'Is the risk to reward good?'], { f: O }), e = box(620, 730, 360, 110, ['ورود طبق پلن', 'چوونەژوورەوە بەپێی پلان', 'Enter as planned'], { c: G, f: G }), x = box(rtl ? 130 : 1130, 330, 340, 110, ['صبر کن', 'چاوەڕێ بکە', 'Wait'], { c: R, f: R }), y = ['بله', 'بەڵێ', 'Yes'], nn = ['نه', 'نەخێر', 'No'], u = rtl ? 0 : 1; tie(a, b, { u0: 0.5, v0: 1, u1: 0.5, v1: 0, tx: y }); tie(b, c, { u0: 0.5, v0: 1, u1: 0.5, v1: 0, tx: y }); tie(c, e, { u0: 0.5, v0: 1, u1: 0.5, v1: 0, tx: y }); tie(a, x, { k: 2, u0: u, v0: 0.5, u1: 0.5, v1: 0 }); tie(b, x, { u0: u, v0: 0.5, u1: 1 - u, v1: 0.5, tx: nn }); tie(c, x, { k: 2, u0: u, v0: 0.5, u1: 0.5, v1: 1 });
    });

    add('mind', ['نقشهٔ ذهنی', 'نەخشەی مێشک', 'Mind map'], function () { var c = box(620, 385, 360, 140, ['موضوع اصلی', 'بابەتی سەرەکی', 'Main topic'], { s: 'ellipse', f: O, fs: 36 }), K = [G, B, Y, R, '#a78bfa', '#f472b6']; [[130, 170], [130, 405], [130, 640], [1150, 170], [1150, 405], [1150, 640]].forEach(function (p, i) { var b = box(p[0], p[1], 320, 100, [['شاخهٔ ' + (i + 1)][0].replace(/\d/, function (q) { return '۰۱۲۳۴۵۶'.charAt(+q); }), ('لقی ' + (i + 1)).replace(/\d/, function (q) { return '٠١٢٣٤٥٦'.charAt(+q); }), 'Branch ' + (i + 1)], { c: K[i], f: K[i] }); tie(c, b, { c: K[i], h1: 0, u1: i < 3 ? 1 : 0, v1: 0.5 }); }); });

    add('compare', ['مقایسهٔ دو چیز', 'بەراوردکردنی دوو شت', 'Compare two things'], function () { table(70, 140, 1460, 690, [['', ['مورد اول', 'یەکەم', 'First'], ['مورد دوم', 'دووەم', 'Second']], [['شباهت', 'لێکچوون', 'Alike'], '', ''], [['تفاوت', 'جیاوازی', 'Different'], '', ''], [['کجا به کار می‌آید', 'لە کوێ بەکاردێت', 'Where it helps'], '', ''], [['نتیجه', 'ئەنجام', 'Conclusion'], '', '']], { fs: 32, cw: [0.24, 0.38, 0.38] }); });

    add('quiz', ['پرسش و پاسخ', 'پرسیار و وەڵام', 'Question and answers'], function () { txt(800, 160, ['سؤال را اینجا بنویس', 'پرسیارەکە لێرە بنووسە', 'Write the question here'], 52, { w: 1400 }); var A = [['الف', 'أ', 'A'], ['ب', 'ب', 'B'], ['ج', 'ج', 'C'], ['د', 'د', 'D']], K = [B, G, Y, '#f472b6']; A.forEach(function (a, i) { var c = i % 2, r = Math.floor(i / 2); box((rtl ? 1 - c : c) * 730 + 90, 350 + r * 230, 690, 190, a, { c: K[i], f: K[i], fs: 46 }); }); });

    add('week', ['برنامهٔ هفته', 'پلانی هەفتە', 'Weekly plan'], function () { var D = L === 2 ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] : L ? ['شەممە', 'یەکشەممە', 'دووشەممە', 'سێشەممە', 'چوارشەممە', 'پێنجشەممە', 'هەینی'] : ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه']; table(50, 140, 1500, 690, [D, D.map(function () { return ''; }), D.map(function () { return ''; }), D.map(function () { return ''; })], { fs: 26 }); E[E.length - 1].rh = [0.1, 0.3, 0.3, 0.3]; });

    add('swot', ['نقاط قوت و ضعف', 'خاڵە بەهێز و لاوازەکان', 'SWOT'], function () { [[['قوت‌ها', 'خاڵە بەهێزەکان', 'Strengths'], G], [['ضعف‌ها', 'خاڵە لاوازەکان', 'Weaknesses'], R], [['فرصت‌ها', 'دەرفەتەکان', 'Opportunities'], B], [['تهدیدها', 'هەڕەشەکان', 'Threats'], Y]].forEach(function (q, i) { var c = i % 2, r = Math.floor(i / 2), x = (rtl ? 1 - c : c) * 735 + 65, y = 130 + r * 375; box(x, y, 715, 350, null, { c: q[1], f: q[1], fo: 0.1, s: 'rect' }); txt(rtl ? x + 690 : x + 25, y + 16, q[0], 36, { c: q[1], side: 1 }); }); });

    add('kanban', ['کارها: مانده، در حال انجام، تمام', 'کارەکان: ماوە، لە جێبەجێکردندایە، تەواو', 'To do, doing, done'], function () { [[['مانده', 'ماوە', 'To do'], M, '#ffe08a'], [['در حال انجام', 'لە جێبەجێکردندایە', 'Doing'], O, '#ffc48a'], [['تمام', 'تەواو', 'Done'], G, '#b9e6a3']].forEach(function (q, i) { var x = (rtl ? 2 - i : i) * 500 + 65; box(x, 130, 470, 730, null, { c: q[1], s: 'rect', f: q[1], fo: 0.06 }); txt(x + 235, 142, q[0], 34, { c: q[1], w: 440 }); note(x + 20, 220, '', q[2]); note(x + 242, 220, '', q[2]); }); });
    return out;
  } };
})();
