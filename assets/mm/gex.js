/* entekhab.net — the market map (/liquidity/): options gamma exposure (GEX) from Deribit.
   Author: Omid Dabbaghchi Mokri.
   Data: Deribit's public get_book_summary_by_currency (every option of BTC or ETH: open interest in coins, mark IV,
   the future of its expiry), read in the visitor's browser every 5 minutes while the page is in view, no key.
   Arithmetic, all of it here:
     gamma of one option   Black's gamma from its own mark IV, the future F of its expiry and the time to expiry T:
                           φ(d1) ÷ (F σ √T), d1 = (ln(F/K) + σ²T/2) ÷ (σ√T) (rates left out, as in Deribit's coin options)
     GEX of one option     gamma × open interest × F² × 1 %: the dollars of the underlying a holder of the other side
                           would buy or sell for a 1 % move
     sign                  the assumption every GEX tool makes and the page states: the dealers hold the other side of the
                           traders, long the calls and short the puts, so call GEX counts plus and put GEX minus
     call / put wall       the strike with the most call GEX / put GEX
     zero-gamma level      the price at which the total would change sign, every option recomputed at that price
                           (same IV, each future moved by the same per cent), looked for within ±20 % of the price
   Deribit holds most crypto options but not all (CME and other exchanges are not here). Not a forecast.
   It joins the large-orders card (walls.js) by wrapping MM.walls.mount / pick / unmount, so liq.js is unchanged. */
(function () {
  'use strict';
  var MM = window.MM; if (!MM || !MM.walls) return;
  var d = document, T = MM.T, esc = MM.esc, h = MM.h, W = MM.walls, DAY = 86400000, YEAR = 365 * DAY;
  var DB = 'https://www.deribit.com/api/v2/public/get_book_summary_by_currency?kind=option&currency=';
  var OK = { BTC: 1, ETH: 1 }, BAND = 0.15;

  var STR = {
    en: {
      gxT: 'Options gamma (GEX) on Deribit', gxSub: 'The gamma at each strike of Deribit\'s open options, from Black\'s formula with each option\'s own mark IV, in dollars per 1 % move of the price. The assumption every GEX tool makes: the dealers hold the other side of the traders, so call gamma counts plus and put gamma minus; where they really stand is not known.',
      gxExp: 'Expiries', gxAll: 'All', gx7: 'Up to 7 days', gx30: 'Up to 30 days', gxNext: 'Nearest',
      gxNet: 'Net gamma (per 1 %)', gxCw: 'Call wall', gxPw: 'Put wall', gxFlip: 'Zero-gamma level', gxNone: 'not within ±20 %',
      gxPos: 'Net gamma is positive: under that assumption, the dealers\' hedging tends to calm moves.',
      gxNeg: 'Net gamma is negative: under that assumption, the dealers\' hedging tends to speed moves up.',
      gxCalls: 'Calls', gxPuts: 'Puts', gxNetS: 'Net', gxStrike: 'Strike', gxPrice: 'Price',
      gxOnly: 'Deribit has options with enough open interest only for Bitcoin and Ether: pick one of the two.',
      gxWait: 'Reading Deribit\'s options…', gxErr: 'Deribit did not answer; it will be tried again.',
      gxRead: 'Read {t} · refreshed every 5 minutes',
      gxNote: 'Deribit\'s options only: CME and other exchanges are not counted. Gamma is not a price forecast.'
    },
    fa: {
      gxT: 'گامای آپشن‌ها (GEX) در دریبیت', gxSub: 'گامای هر قیمت اعمال از آپشن‌های باز دریبیت، با فرمول بلک و IV خود هر آپشن، به دلار برای هر ۱٪ حرکت قیمت. فرضی که همهٔ ابزارهای GEX می‌کنند: بازارسازها طرف مقابل معامله‌گرها هستند، پس گامای کال مثبت و گامای پوت منفی شمرده می‌شود؛ جای واقعی آن‌ها معلوم نیست.',
      gxExp: 'سررسید', gxAll: 'همه', gx7: 'تا ۷ روز', gx30: 'تا ۳۰ روز', gxNext: 'نزدیک‌ترین',
      gxNet: 'گامای خالص (هر ۱٪)', gxCw: 'دیوار کال', gxPw: 'دیوار پوت', gxFlip: 'مرز صفر گاما', gxNone: 'در ±۲۰٪ نیست',
      gxPos: 'گامای خالص مثبت است: با همین فرض، پوشش ریسک بازارسازها حرکت‌ها را آرام‌تر می‌کند.',
      gxNeg: 'گامای خالص منفی است: با همین فرض، پوشش ریسک بازارسازها حرکت‌ها را تندتر می‌کند.',
      gxCalls: 'کال‌ها', gxPuts: 'پوت‌ها', gxNetS: 'خالص', gxStrike: 'قیمت اعمال', gxPrice: 'قیمت',
      gxOnly: 'دریبیت فقط برای بیت‌کوین و اتریوم آپشن با حجم باز کافی دارد؛ یکی از این دو را انتخاب کنید.',
      gxWait: 'در حال خواندن آپشن‌های دریبیت…', gxErr: 'دریبیت جواب نداد؛ دوباره امتحان می‌شود.',
      gxRead: 'خوانده‌شده {t} · هر ۵ دقیقه تازه می‌شود',
      gxNote: 'فقط آپشن‌های دریبیت؛ CME و صرافی‌های دیگر حساب نشده‌اند. گاما پیش‌بینی قیمت نیست.'
    },
    ckb: {
      gxT: 'گامای ئۆپشنەکان (GEX) لە دێریبیت', gxSub: 'گامای هەر نرخێکی جێبەجێکردن لە ئۆپشنە کراوەکانی دێریبیت، بە هاوکێشەی بلاک و IVی هەر ئۆپشنێک خۆی، بە دۆلار بۆ هەر ١٪ جوڵەی نرخ. ئەو گریمانەیەی هەموو ئامرازەکانی GEX دەیکەن: بازارسازەکان لایەنی بەرامبەری بازرگانەکانن، بۆیە گامای کۆڵ ئەرێنی و گامای پوت نەرێنی دەژمێردرێت؛ شوێنی ڕاستەقینەیان نەزانراوە.',
      gxExp: 'بەسەرچوون', gxAll: 'هەموو', gx7: 'تا ٧ ڕۆژ', gx30: 'تا ٣٠ ڕۆژ', gxNext: 'نزیکترین',
      gxNet: 'گامای پوخت (هەر ١٪)', gxCw: 'دیواری کۆڵ', gxPw: 'دیواری پوت', gxFlip: 'سنووری گامای سفر', gxNone: 'لە ±٢٠٪دا نییە',
      gxPos: 'گامای پوخت ئەرێنییە: بەپێی هەمان گریمانە، پاراستنی مەترسیی بازارسازەکان جوڵەکان ئارامتر دەکات.',
      gxNeg: 'گامای پوخت نەرێنییە: بەپێی هەمان گریمانە، پاراستنی مەترسیی بازارسازەکان جوڵەکان خێراتر دەکات.',
      gxCalls: 'کۆڵەکان', gxPuts: 'پوتەکان', gxNetS: 'پوخت', gxStrike: 'نرخی جێبەجێکردن', gxPrice: 'نرخ',
      gxOnly: 'دێریبیت تەنها بۆ بیتکۆین و ئیتریۆم ئۆپشنی بە بڕی کراوەی پێویست هەیە؛ یەکێک لەم دووانە هەڵبژێرە.',
      gxWait: 'خوێندنەوەی ئۆپشنەکانی دێریبیت…', gxErr: 'دێریبیت وەڵامی نەدایەوە؛ دووبارە هەوڵ دەدرێتەوە.',
      gxRead: 'خوێندرایەوە {t} · هەر ٥ خولەک نوێ دەبێتەوە',
      gxNote: 'تەنها ئۆپشنەکانی دێریبیت؛ CME و ئاڵوگۆڕخانەکانی تر حیساب نەکراون. گاما پێشبینیی نرخ نییە.'
    },
    ar: {
      gxT: 'غاما الخيارات (GEX) في ديريبت', gxSub: 'غاما كل سعر تنفيذ من الخيارات المفتوحة في ديريبت، بمعادلة بلاك وبالتقلب الضمني لكل خيار، بالدولار لكل حركة 1٪ في السعر. الافتراض الذي تضعه كل أدوات GEX: صناع السوق في الطرف المقابل للمتداولين، فتُحسب غاما الكول موجبة وغاما البوت سالبة؛ ومراكزهم الحقيقية غير معروفة.',
      gxExp: 'الاستحقاق', gxAll: 'الكل', gx7: 'حتى 7 أيام', gx30: 'حتى 30 يومًا', gxNext: 'الأقرب',
      gxNet: 'صافي غاما (لكل 1٪)', gxCw: 'جدار الكول', gxPw: 'جدار البوت', gxFlip: 'مستوى الغاما الصفرية', gxNone: 'ليس ضمن ±20٪',
      gxPos: 'صافي غاما موجب: وفق هذا الافتراض، يميل تحوّط صناع السوق إلى تهدئة الحركات.',
      gxNeg: 'صافي غاما سالب: وفق هذا الافتراض، يميل تحوّط صناع السوق إلى تسريع الحركات.',
      gxCalls: 'الكول', gxPuts: 'البوت', gxNetS: 'الصافي', gxStrike: 'سعر التنفيذ', gxPrice: 'السعر',
      gxOnly: 'لدى ديريبت خيارات بفائدة مفتوحة كافية للبيتكوين والإيثر فقط؛ اختر أحدهما.',
      gxWait: 'جارٍ قراءة خيارات ديريبت…', gxErr: 'لم تُجب ديريبت؛ ستُعاد المحاولة.',
      gxRead: 'قُرئت {t} · تُحدَّث كل 5 دقائق',
      gxNote: 'خيارات ديريبت فقط؛ لم تُحسب CME والمنصات الأخرى. الغاما ليست توقعًا للسعر.'
    }
  };
  if (MM.STRINGS) Object.keys(STR).forEach(function (l) { var o = MM.STRINGS[l] = MM.STRINGS[l] || {}; Object.keys(STR[l]).forEach(function (k) { if (o[k] == null) o[k] = STR[l][k]; }); });

  /* ---------------------------------------------------------------- arithmetic (pure) */
  var MON = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };
  function parse(name) {
    var m = /^([A-Z]+)-(\d{1,2})([A-Z]{3})(\d{2})-(\d+(?:d\d+)?)-([CP])$/.exec(String(name || ''));
    if (!m || MON[m[3]] == null) return null;
    var k = +m[5].replace('d', '.'); if (!(k > 0)) return null;
    return { ts: Date.UTC(2000 + (+m[4]), MON[m[3]], +m[2], 8), k: k, c: m[6] === 'C' };
  }
  function gamma(F, K, t, iv) {
    var s = iv / 100 * Math.sqrt(t); if (!(F > 0 && K > 0 && s > 0)) return 0;
    var d1 = (Math.log(F / K) + s * s / 2) / s;
    return Math.exp(-d1 * d1 / 2) / Math.sqrt(2 * Math.PI) / (F * s);
  }
  /* rows of the book summary → the options that count (open interest, IV, not expired) */
  function opts(rows, now) {
    var o = [], idx = null;
    (rows || []).forEach(function (x) {
      var n = parse(x && x.instrument_name); if (!n || n.ts <= now) return;
      if (idx == null && x.estimated_delivery_price > 0) idx = x.estimated_delivery_price;
      if (!(x.open_interest > 0 && x.mark_iv > 0 && x.underlying_price > 0)) return;
      o.push({ k: n.k, c: n.c, ts: n.ts, oi: x.open_interest, iv: x.mark_iv, F: x.underlying_price });
    });
    return { idx: idx, o: o };
  }
  /* which options the expiry choice keeps */
  function pickExp(o, win, now) {
    if (win === '7' || win === '30') { var lim = now + (+win) * DAY; return o.filter(function (q) { return q.ts <= lim; }); }
    if (win === 'next') { var t = Infinity; o.forEach(function (q) { if (q.ts < t && q.ts - now > 3600000) t = q.ts; }); return o.filter(function (q) { return q.ts === t; }); }
    return o;
  }
  /* GEX of every option at a price P (the index), each future moved by the same per cent */
  function gexAt(o, idx, P, now, per) {
    var tot = 0, r = P / idx;
    for (var i = 0; i < o.length; i++) {
      var q = o[i], F = q.F * r, t = (q.ts - now) / YEAR, g = gamma(F, q.k, t, q.iv) * q.oi * F * F * 0.01 * (q.c ? 1 : -1);
      tot += g; if (per) { var s = per[q.k] || (per[q.k] = { k: q.k, c: 0, p: 0 }); if (q.c) s.c += g; else s.p += g; }
    }
    return tot;
  }
  function calc(rows, win, now) {
    var A = opts(rows, now), o = pickExp(A.o, win, now), idx = A.idx;
    if (!(idx > 0) || !o.length) return null;
    var per = {}, net = gexAt(o, idx, idx, now, per), all = Object.keys(per).map(function (k) { return per[k]; }).sort(function (a, b) { return a.k - b.k; });
    var cw = null, pw = null; all.forEach(function (s) { if (!cw || s.c > cw.c) cw = s; if (!pw || s.p < pw.p) pw = s; });
    /* zero gamma: the sign change of the total nearest the price, on a 0.25 % grid within ±20 % */
    var flip = null, prev = null;
    for (var j = -80; j <= 80; j++) {
      var P = idx * (1 + j * 0.0025), v = gexAt(o, idx, P, now);
      if (prev && (prev.v < 0) !== (v < 0)) { var z = prev.P + (P - prev.P) * (0 - prev.v) / (v - prev.v); if (flip == null || Math.abs(z - idx) < Math.abs(flip - idx)) flip = z; }
      prev = { P: P, v: v };
    }
    return { idx: idx, net: net, strikes: all.filter(function (s) { return s.k >= idx * (1 - BAND) && s.k <= idx * (1 + BAND); }), cw: cw && cw.c > 0 ? cw.k : null, pw: pw && pw.p < 0 ? pw.k : null, flip: flip, n: o.length };
  }
  var G = MM.gex = { calc: calc, gamma: gamma, parse: parse };

  /* ---------------------------------------------------------------- the card */
  var st = null;
  function cfg() { try { var v = localStorage.getItem('ek_mm_gex'); return /^(all|7|30|next)$/.test(v || '') ? v : 'all'; } catch (e) { return 'all'; } }
  function save(v) { try { localStorage.setItem('ek_mm_gex', v); } catch (e) {} }
  function mount(host) {
    unmount();
    st = { win: cfg(), cur: null, rows: null, res: null, t: 0, gen: 0, hov: -1 };
    if (!d.getElementById('gx-css')) d.head.appendChild(h('<style id="gx-css">.gx-kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:10px 0}.gx-kpi>div{background:#141416;border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:8px 10px}.gx-kpi span{display:block;font-size:.72rem;color:#85857f}.gx-kpi b{font-size:1rem}.gx-kpi .up{color:#26a69a}.gx-kpi .dn{color:#ef5350}.gx-chart{background:#0e0e10;border-radius:12px;padding:6px 4px;min-height:280px;position:relative}.gx-chart canvas{display:block;touch-action:pan-y}.gx-say{margin:6px 0 0}</style>'));
    var opt = ['all', '30', '7', 'next'].map(function (k) { return '<option value="' + k + '">' + esc(T({ all: 'gxAll', '30': 'gx30', '7': 'gx7', next: 'gxNext' }[k])) + '</option>'; }).join('');
    st.box = h('<section class="mm-card gx-card"><div class="mm-ch"><h3>' + esc(T('gxT')) + '</h3></div><p class="mm-sub">' + esc(T('gxSub')) + '</p>' +
      '<div class="lw-ctl"><label class="mm-sel">' + esc(T('gxExp')) + '<select class="gx-win">' + opt + '</select></label><span class="mm-sub gx-read"></span></div>' +
      '<div class="gx-body"></div><div class="gx-kpi"></div><p class="mm-sub gx-say"></p>' +
      '<div class="gx-chart"><canvas role="img" aria-label="' + esc(T('gxT')) + '"></canvas></div>' +
      '<p class="mm-p-note">' + esc(T('gxNote')) + '</p></section>');
    st.box.querySelector('.gx-win').value = st.win;
    var after = host.parentNode.querySelector('.lw-card') || host;
    after.parentNode.insertBefore(st.box, after.nextSibling);
    st.box.addEventListener('change', function (e) { if (e.target.classList.contains('gx-win') && st) { st.win = e.target.value; save(st.win); work(); } });
    var cv = st.box.querySelector('canvas');
    cv.addEventListener('mousemove', function (e) { if (!st || !st.geo) return; var r = cv.getBoundingClientRect(), x = e.clientX - r.left, g = st.geo, i = Math.floor((x - g.L) / g.bw); st.hov = i >= 0 && i < g.n ? i : -1; draw(); });
    cv.addEventListener('mouseleave', function () { if (st) { st.hov = -1; draw(); } });
    st.onVis = function () { if (st && !d.hidden && Date.now() - st.t > 300000) load(); };
    d.addEventListener('visibilitychange', st.onVis);
    st.tick = setInterval(function () { if (st && !d.hidden && st.cur && Date.now() - st.t >= (MM.saver && MM.saver() ? 900000 : 300000)) load(); }, 30000);
    st.onRs = function () { draw(); }; window.addEventListener('resize', st.onRs);
  }
  function unmount() {
    if (!st) return;
    st.gen++; clearInterval(st.tick); d.removeEventListener('visibilitychange', st.onVis); window.removeEventListener('resize', st.onRs);
    if (st.box && st.box.parentNode) st.box.parentNode.removeChild(st.box);
    st = null;
  }
  function pick(c) {
    if (!st) return;
    var cur = c && OK[c.s] ? c.s : null;
    st.cur = cur; st.rows = null; st.res = null; st.gen++;
    if (!cur) { body(T('gxOnly')); kpis(); draw(); return; }
    body(T('gxWait')); kpis(); draw(); load();
  }
  function body(msg) { if (st) st.box.querySelector('.gx-body').innerHTML = msg ? '<div class="mm-wait">' + esc(msg) + '</div>' : ''; }
  function load() {
    if (!st || !st.cur || d.hidden) return;
    var g = ++st.gen, cur = st.cur; st.t = Date.now();
    MM.getJSON(DB + cur, 30000).then(function (j) {
      if (!st || g !== st.gen) return;
      if (!j || !Array.isArray(j.result)) throw new Error('deribit');
      st.rows = j.result; st.read = Date.now(); work();
    }).catch(function () { if (st && g === st.gen) { if (!st.res) body(T('gxErr')); st.t = Date.now() - 240000; } });
  }
  function work() {
    if (!st || !st.rows) return;
    st.res = calc(st.rows, st.win, Date.now());
    body(st.res ? '' : T('gxErr')); kpis(); draw();
  }
  function kpis() {
    if (!st) return; var k = st.box.querySelector('.gx-kpi'), say = st.box.querySelector('.gx-say'), rd = st.box.querySelector('.gx-read'), R = st.res;
    if (!R) { k.innerHTML = ''; say.textContent = ''; rd.textContent = ''; return; }
    var cell = function (t, v, cl) { return '<div><span>' + esc(T(t)) + '</span><b class="mm-n ' + (cl || '') + '" dir="ltr">' + esc(v) + '</b></div>'; };
    k.innerHTML = cell('gxPrice', MM.fmtP(R.idx)) + cell('gxNet', MM.fmtSigned(R.net), R.net >= 0 ? 'up' : 'dn') +
      cell('gxCw', R.cw ? MM.fmtP(R.cw) : '—', 'up') + cell('gxPw', R.pw ? MM.fmtP(R.pw) : '—', 'dn') + cell('gxFlip', R.flip ? MM.fmtP(R.flip) : T('gxNone'));
    say.textContent = T(R.net >= 0 ? 'gxPos' : 'gxNeg');
    var t = new Date(st.read || Date.now()); rd.textContent = '· ' + T('gxRead', { t: ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2) });
  }
  /* bars by strike: calls up (green), puts down (red), net as a narrow bar; the price and the zero-gamma level as lines */
  function draw() {
    if (!st) return;
    var box = st.box.querySelector('.gx-chart'), cv = box.querySelector('canvas'), R = st.res;
    var W0 = Math.max(260, box.clientWidth - 8 || 600), H0 = 280, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(W0 * dpr) || cv.height !== Math.round(H0 * dpr)) { cv.width = Math.round(W0 * dpr); cv.height = Math.round(H0 * dpr); cv.style.width = W0 + 'px'; cv.style.height = H0 + 'px'; }
    var x = cv.getContext('2d'), rtl = MM.rtl(); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W0, H0);
    x.font = '600 11px Vazirmatn,"Space Grotesk",sans-serif'; x.textBaseline = 'middle';
    var S = R && R.strikes; st.geo = null;
    if (!S || !S.length) return;
    var top = 1; S.forEach(function (s) { top = Math.max(top, Math.abs(s.c), Math.abs(s.p)); });
    var L = 58, Rr = W0 - 8, T0 = 24, B0 = H0 - 30, mid = (T0 + B0) / 2, n = S.length, bw = (Rr - L) / n;
    var Y = function (v) { return mid - v / top * (mid - T0); };
    st.geo = { L: L, bw: bw, n: n };
    /* grid and the axis on the left: the largest value above and below */
    x.strokeStyle = 'rgba(255,255,255,.08)'; x.beginPath(); [T0, mid, B0].forEach(function (y) { x.moveTo(L, Math.round(y) + 0.5); x.lineTo(Rr, Math.round(y) + 0.5); }); x.stroke();
    x.fillStyle = '#85857f'; x.textAlign = 'right'; x.direction = 'ltr';
    x.fillText(MM.fmtUsd(top), L - 6, T0); x.fillText('0', L - 6, mid); x.fillText('-' + MM.fmtUsd(top), L - 6, B0);
    var at = function (px) { if (px <= S[0].k) return L; if (px >= S[n - 1].k) return Rr; for (var i = 1; i < n; i++) if (px <= S[i].k) return L + (i - 1 + 0.5 + (px - S[i - 1].k) / (S[i].k - S[i - 1].k)) * bw; return Rr; };
    S.forEach(function (s, i) {
      var x0 = L + i * bw, w = Math.max(1, bw - 2), hv = st.hov === i;
      x.fillStyle = hv ? 'rgba(38,166,154,.95)' : 'rgba(38,166,154,.55)'; x.fillRect(x0 + 1, Y(s.c), w, mid - Y(s.c));
      x.fillStyle = hv ? 'rgba(239,83,80,.95)' : 'rgba(239,83,80,.55)'; x.fillRect(x0 + 1, mid, w, Y(s.p) - mid);
      var nt = s.c + s.p, nw = Math.max(1, w * 0.34); x.fillStyle = nt >= 0 ? '#26a69a' : '#ef5350'; x.fillRect(x0 + 1 + (w - nw) / 2, Math.min(Y(nt), mid), nw, Math.abs(Y(nt) - mid));
    });
    /* strike labels, as many as fit */
    x.fillStyle = '#85857f'; x.textAlign = 'center'; var every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((Rr - L) / 64))));
    S.forEach(function (s, i) { if (i % every === 0) x.fillText(s.k >= 1000 ? (s.k / 1000) + 'K' : String(s.k), L + (i + 0.5) * bw, H0 - 14); });
    /* the price (orange) and the zero-gamma level (dashed) */
    /* each label sits on the side of its line away from the other line, and inside the chart */
    var line = function (px, col, dash, lab, right) {
      var X = Math.round(at(px)) + 0.5; x.strokeStyle = col; x.setLineDash(dash); x.lineWidth = 1.2; x.beginPath(); x.moveTo(X, T0 - 6); x.lineTo(X, B0); x.stroke(); x.setLineDash([]);
      x.direction = rtl ? 'rtl' : 'ltr'; var tw = x.measureText(lab).width;
      if (right && X + 4 + tw > W0 - 2) right = false; if (!right && X - 4 - tw < 2) right = true;
      x.fillStyle = col; x.textAlign = 'center'; x.fillText(lab, right ? X + 4 + tw / 2 : X - 4 - tw / 2, T0 - 12); x.direction = 'ltr';
    };
    var hasFlip = R.flip && R.flip >= S[0].k && R.flip <= S[n - 1].k;
    if (hasFlip) line(R.flip, 'rgba(236,235,230,.75)', [4, 4], T('gxFlip'), R.flip > R.idx);
    line(R.idx, '#f7931a', [], MM.fmtP(R.idx), !(hasFlip && R.flip > R.idx));
    /* legend */
    x.direction = rtl ? 'rtl' : 'ltr'; x.textAlign = rtl ? 'right' : 'left';
    var lx = rtl ? Rr : L, items = [['#26a69a', 'gxCalls'], ['#ef5350', 'gxPuts']];
    items.forEach(function (z) { x.fillStyle = z[0]; var tx = '● ' + T(z[1]); x.fillText(tx, lx, H0 - 2 - 0); lx += (rtl ? -1 : 1) * (x.measureText(tx).width + 14); });
    /* the strike under the pointer */
    if (st.hov >= 0 && S[st.hov]) {
      var I = function (v) { return '\u2066' + v + '\u2069'; };   /* each figure kept left-to-right inside right-to-left text */
      var s = S[st.hov], tx = T('gxStrike') + ' ' + I(MM.fmtP(s.k)) + ' · ' + T('gxCalls') + ' ' + I(MM.fmtSigned(s.c)) + ' · ' + T('gxPuts') + ' ' + I(MM.fmtSigned(s.p)) + ' · ' + T('gxNetS') + ' ' + I(MM.fmtSigned(s.c + s.p));
      x.direction = rtl ? 'rtl' : 'ltr'; var tw = x.measureText(tx).width + 14, bx = Math.min(Math.max(L, L + st.hov * bw - tw / 2), W0 - tw - 2);
      x.fillStyle = 'rgba(20,20,22,.94)'; x.fillRect(bx, T0 + 2, tw, 20); x.strokeStyle = 'rgba(255,255,255,.15)'; x.strokeRect(bx + 0.5, T0 + 2.5, tw - 1, 19);
      x.fillStyle = '#ecebe6'; x.textAlign = 'center'; x.fillText(tx, bx + tw / 2, T0 + 12);
    }
    x.direction = 'ltr';
  }

  /* ---------------------------------------------------------------- join the large-orders card */
  var om = W.mount, op = W.pick, ou = W.unmount;
  W.mount = function (host) { var r = om.apply(W, arguments); try { mount(host); } catch (e) {} return r; };
  W.pick = function (c) { var r = op.apply(W, arguments); try { pick(c); } catch (e) {} return r; };
  W.unmount = function () { try { unmount(); } catch (e) {} return ou.apply(W, arguments); };
  G.state = function () { return st ? { cur: st.cur, win: st.win, res: st.res } : null; };   /* for the tests */
})();
