/* Author: Omid Dabbaghchi Mokri
   entekhab.net/tv — the segments made of the site's own data (v2, Omid's notes of Dec 14):
   the observatory's views in a fixed, logical order; the site's on-chain posts and on-chain analysis; a glance at the
   Bitcoin network (blocks and live transfers, like the site's mempool copy); the whales, from where to where (the site's
   own labels only); money flow; ETFs, companies and gold; the world's live counters (as on /world/); and a countdown to
   the big economic releases. Each builder returns the card's HTML; `live(el)` makes it tick while it is on screen.
   Nothing here writes anything anywhere. */
(function () {
  'use strict';
  var d = document;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fn(x, dg) { if (x == null || !isFinite(x)) return '—'; return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: dg == null ? 2 : dg, minimumFractionDigits: 0 }).format(x); }
  function px(x) { if (x == null || !isFinite(x)) return '—'; var a = Math.abs(x); return fn(x, a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 2 : 4); }
  function pct(x) { if (x == null || !isFinite(x)) return ''; return (x > 0 ? '+' : x < 0 ? '−' : '') + fn(Math.abs(x), 2) + '٪'; }
  function cls(x) { return x > 0 ? 'up' : x < 0 ? 'dn' : ''; }
  function big(x) { if (x == null || !isFinite(x)) return '—'; var a = Math.abs(x), s = x < 0 ? '−' : ''; return s + (a >= 1e12 ? fn(a / 1e12, 2) + ' تریلیون' : a >= 1e9 ? fn(a / 1e9, 1) + ' میلیارد' : a >= 1e6 ? fn(a / 1e6, 1) + ' میلیون' : a >= 1e3 ? fn(a / 1e3, 1) + ' هزار' : fn(a, 0)); }
  function ago(t) { var s = Math.max(0, Date.now() / 1000 - t); return s < 60 ? 'همین الان' : s < 3600 ? fn(Math.floor(s / 60), 0) + ' دقیقه پیش' : s < 86400 ? fn(Math.round(s / 3600), 0) + ' ساعت پیش' : fn(Math.round(s / 86400), 0) + ' روز پیش'; }
  function K(t) { return '<span class="cd-k">' + esc(t) + '</span>'; }
  function kin(h) { return String(h).split(/(\s+)/).map(function (w, i) { return /^\s+$/.test(w) || !w ? w : '<span class="w" style="animation-delay:' + (0.25 + i * 0.035).toFixed(3) + 's">' + w + '</span>'; }).join(''); }
  /* the stream's browser has no colour emoji font: emoji would come out as empty boxes */
  function noEmoji(s) { return String(s || '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}\u{E0020}-\u{E007F}\u20BF]/gu, '').replace(/[ \t]+/g, ' ').trim(); }
  function J(u, ms) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms || 15000);
    return fetch(u, { cache: 'no-store', signal: c.signal }).then(function (r) { if (!r.ok) throw r; return r.json(); }).finally(function () { clearTimeout(t); });
  }

  /* ---------- data: the site's files, refreshed on their own clocks ---------- */
  var X = {}, FILES = { chain_now: ['/data/obs/chain_now.json', 1800], age_now: ['/data/obs/age_now.json', 1800], stables_now: ['/data/obs/stables_now.json', 1800],
    dormant_now: ['/data/obs/dormant_now.json', 3600], whales: ['/data/whales.json', 300], btcinfo: ['/data/btcinfo.json', 180], chain: ['/data/chain.json', 180],
    onchain_analysis: ['/data/onchain_analysis.json', 3600], world: ['/data/world.json', 600], facts: ['/assets/world/facts.json', 86400] };
  function one(k) { var f = FILES[k]; return J(f[0] + '?t=' + Math.floor(Date.now() / 60000)).then(function (j) { X[k] = j; }, function () { }); }
  function load() { Object.keys(FILES).forEach(function (k) { setInterval(function () { one(k); }, FILES[k][1] * 1000); }); return Promise.all(Object.keys(FILES).map(one)); }

  /* ---------- live Bitcoin network: the newest blocks and transfers (mempool.space, as the site's own mempool page) ---------- */
  var NET = { blocks: null, recent: [], seen: {}, at: 0 };
  function netPoll() {
    J('https://mempool.space/api/v1/blocks', 10000).then(function (b) { if (Array.isArray(b) && b.length) NET.blocks = b; }, function () { });
    J('https://mempool.space/api/mempool/recent', 10000).then(function (a) {
      (a || []).forEach(function (t) { if (t && t.txid && !NET.seen[t.txid]) { NET.seen[t.txid] = 1; NET.recent.unshift({ id: t.txid, v: t.value / 1e8, fee: t.fee, vs: t.vsize, at: Date.now() }); } });
      NET.recent = NET.recent.slice(0, 60); NET.at = Date.now();
      var ks = Object.keys(NET.seen); if (ks.length > 3000) NET.seen = {};
    }, function () { });
  }
  function blocks() {
    var b = NET.blocks; if (b && b.length) return b.map(function (x) { return { h: x.height, t: x.timestamp, n: x.tx_count, sz: x.size, fee: x.extras && x.extras.medianFee, pool: x.extras && x.extras.pool && x.extras.pool.name, tot: x.extras && x.extras.totalFees }; });
    return ((X.chain && X.chain.blocks) || (X.btcinfo && X.btcinfo.blocks) || []).map(function (x) { return { h: x.height, t: x.timestamp, n: x.tx_count, sz: x.size, fee: x.medianFee || (x.extras && x.extras.medianFee), pool: x.pool || (x.extras && x.extras.pool && x.extras.pool.name), tot: x.totalFees || (x.extras && x.extras.totalFees) }; });
  }
  var lastTip = 0, onBlock = null;
  function watchBlocks() { var b = blocks()[0]; if (b && b.h) { if (lastTip && b.h > lastTip && onBlock) onBlock(b); lastTip = Math.max(lastTip, b.h); } }

  /* ---------- the world's counters (the same arithmetic as /world/) ---------- */
  var WN = { pop: 'جمعیت جهان در این لحظه', births: 'تولدها', deaths: 'مرگ‌ها', growth: 'رشد خالص جمعیت', usdebt: 'بدهی ملی آمریکا', military: 'هزینهٔ نظامی جهان',
    gdp: 'تولید ناخالص جهان', gold: 'طلای استخراج‌شده', oil: 'نفت تولیدشده', co2: 'انتشار CO₂ از سوخت‌های فسیلی', online: 'کاربران تازهٔ اینترنت', trees: 'جنگل از دست‌رفته', btc: 'بیت‌کوین‌های ساخته‌شده تا این لحظه' };
  var WU = { people: 'نفر', usd: 'دلار', t: 'تن', bbl: 'بشکه', ha: 'هکتار', btc: 'بیت‌کوین' };
  function fact(k) { return ((X.facts && X.facts.facts) || []).filter(function (f) { return f.k === k; })[0]; }
  function worldRows() {
    var M = window.WL && WL.M, now = new Date(), R = []; if (!M) return R;
    var p = fact('pop'); if (p) R.push({ k: 'pop', big: 1, v: M.stock(p.base, p.epoch, p.per_year, now), u: 'people', dg: 0 });
    /* population is one tile: today's births, deaths and net growth sit under it as one line, never as tiles of their own (Omid, Dec 15) */
    if (R[0]) R[0].sub = ['births', 'deaths', 'growth'].map(function (k) { var f = fact(k); return f ? [k, M.flow(f.per_year, now)[1]] : null; }).filter(Boolean);
    var db = X.world && X.world.usdebt, dv = db && M.debt(db, now); if (dv) R.push({ k: 'usdebt', v: dv, u: 'usd', dg: 0 });
    ['military', 'gdp', 'oil', 'gold', 'co2', 'online'].forEach(function (k) { var f = fact(k); if (f) { var a = M.flow(f.per_year, now); R.push({ k: k, v: a[0], y: null, u: f.unit, dg: f.unit === 't' && f.per_year < 1e5 ? 2 : 0, year: 1 }); } });
    var w = X.world && X.world.btc; if (w && w.tip && M.supplySat) R.push({ k: 'btc', v: M.supplySat(w.tip) / 1e8, u: 'btc', dg: 2 });
    return R;
  }
  function worldRowHtml(r) {
    var nf = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: r.dg, minimumFractionDigits: r.dg });
    var nf0 = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 }), SN = { births: 'تولد', deaths: 'مرگ', growth: 'رشد خالص' };
    return '<span class="wl-v' + (r.big ? ' big' : '') + '">' + (r.u === 'usd' ? '$' : '') + nf.format(r.v) + '</span><span class="wl-u">' + esc(r.u === 'usd' ? '' : WU[r.u] || '') + (r.today ? '، امروز' : r.year ? '، امسال' : '') + '</span>' +
      (r.sub && r.sub.length ? '<span class="wl-sub">امروز: ' + r.sub.map(function (x) { return SN[x[0]] + ' <i>' + nf0.format(x[1]) + '</i>'; }).join('، ') + '</span>' : '');
  }
  function world() {
    var R = worldRows();
    return '<div class="cd tall wl">' + K('جهان زنده، همین لحظه') + '<h2>' + kin('شمارنده‌های زندهٔ جهان') + '</h2><div class="wl-list">' +
      R.map(function (r, i) { return '<div class="wl-row gl' + (r.big ? ' big' : '') + '" data-k="' + r.k + '" style="animation-delay:' + (.5 + i * .08) + 's"><small>' + esc(WN[r.k] || r.k) + '</small><b>' + worldRowHtml(r) + '</b></div>'; }).join('') +
      '</div><p class="note">منبع: سازمان ملل، صندوق بین‌المللی پول، سیپری و خزانه‌داری آمریکا</p></div>';
  }
  function worldLive(el) {
    return setInterval(function () { worldRows().forEach(function (r) { var b = el.querySelector('.wl-row[data-k="' + r.k + '"] b'); if (b) b.innerHTML = worldRowHtml(r); }); }, 120);
  }

  /* ---------- the observatory: its views in a logical order — value, holders, money in, miners, leverage ---------- */
  function C() { return (X.chain_now && X.chain_now.btc) || {}; }
  function A() { return (X.age_now && X.age_now.summary) || {}; }
  function St() { return (X.stables_now && X.stables_now.summary) || {}; }
  function bar(p, lo, hi) {   /* where today stands in the whole history: 0 = the lowest day, 100 = the highest */
    if (p == null || !isFinite(p)) return '';
    return '<div class="ob-bar"><i style="width:' + Math.max(2, Math.min(100, p)).toFixed(1) + '%"></i><span>' + esc(lo) + '</span><span>' + esc(hi) + '</span></div><p class="ob-p">امروز از <b>' + fn(p, 0) + '٪</b> روزهای تاریخ بیت‌کوین بالاتر است.</p>';
  }
  var OBS = [
    { p: '/charts/mvrv/', t: 'MVRV و قیمت تحقق‌یافته', f: function () { var c = C(); return { big: fn(c.mvrv, 2), sub: 'قیمت تحقق‌یافته: $' + px(c.rprice), pct: c.mvrv_pct, lo: 'ارزان', hi: 'گران',
      say: 'MVRV یعنی قیمت امروز تقسیم بر میانگین قیمتی که همهٔ بیت‌کوین‌ها آخرین بار با آن جابه‌جا شده‌اند. ' + (c.mvrv < 1 ? 'زیر ۱ است: دارندهٔ میانگین الان در ضرر است؛ در تاریخ، این ناحیه کم پیش آمده.' : 'بالای ۱ است: دارندهٔ میانگین در سود است.') }; } },
    { p: '/charts/price-models/', t: 'قیمت‌های مدل زنجیره', f: function () { var c = C(); return { big: '$' + px(c.rprice), sub: 'میانگین ۲۰۰ هفته: $' + px(c.ma1400) + '، میانگین ۲۰۰ روز: $' + px(c.ma200), pct: c.w200_pct, lo: 'زیر کف‌ها', hi: 'بالای سقف‌ها',
      say: 'قیمت تحقق‌یافته بهای تمام‌شدهٔ میانگین کل بازار است و میانگین ۲۰۰ هفته کف تاریخی چرخه‌ها. فاصلهٔ قیمت از این خط‌ها نشان می‌دهد بازار کجای چرخه است.' }; } },
    { p: '/charts/sopr/', t: 'SOPR: سود یا زیان کوین‌های خرج‌شده', f: function () { var a = A(); return { big: fn(a.sopr, 3), sub: 'میانگین ۷ روز: ' + fn(a.sopr7, 3) + '، ' + (a.side === 'loss' ? fn(a.side_days, 0) + ' روز پشت سر هم در ضرر' : fn(a.side_days, 0) + ' روز در سود'), pct: a.sopr7_pct, lo: 'فروش در ضرر', hi: 'فروش در سود',
      say: 'زیر ۱ یعنی کسانی که امروز بیت‌کوین جابه‌جا کردند، به‌طور میانگین زیر قیمت خریدشان فروخته‌اند؛ تسلیم شدن فروشنده‌ها معمولاً همین‌جا دیده می‌شود.' }; } },
    { p: '/charts/hodl-waves/', t: 'موج‌های HODL: سن کوین‌ها', f: function () { var a = A(); return { big: fn(a.old1y, 1) + '٪', sub: 'سهم کوین‌هایی که بیش از یک سال تکان نخورده‌اند، تغییر ۳۰ روز: ' + pct(a.old1y_chg30), pct: a.old1y_pct, lo: 'کم', hi: 'زیاد',
      say: 'وقتی سهم کوین‌های قدیمی بالا می‌رود، دارندگان بلندمدت نمی‌فروشند و عرضه در بازار کم می‌شود؛ وقتی پایین می‌آید، قدیمی‌ها دارند سود یا ضرر می‌گیرند.' }; } },
    { p: '/charts/exchange-flows/', t: 'بیت‌کوین صرافی‌ها', f: function () { var c = C(); return { big: fn(c.sex, 0) + ' BTC', sub: 'موجودی صرافی‌ها، خالص ۷ روز: ' + (c.net7 > 0 ? '+' : '') + fn(c.net7, 0) + ' BTC', pct: null,
      say: (c.net7 < 0 ? 'در هفتهٔ گذشته بیت‌کوین بیشتری از صرافی‌ها بیرون رفته تا وارد شده؛ یعنی کوین به کیف‌پول‌های شخصی می‌رود و فشار فروش آماده کمتر است.' : 'در هفتهٔ گذشته بیت‌کوین بیشتری وارد صرافی‌ها شده؛ کوین روی صرافی یعنی آمادهٔ فروش.') }; } },
    { p: '/charts/stablecoins/', t: 'استیبل‌کوین‌ها: پول آماده', f: function () { var s = St(); return { big: '$' + big(s.usd), sub: 'تغییر ۳۰ روز: ' + pct(s.chg30_pct) + '، سهم تتر: ' + fn(s.usdt_share, 0) + '٪', pct: s.ssr_pct, lo: 'قدرت خرید زیاد', hi: 'قدرت خرید کم',
      say: 'استیبل‌کوین‌ها پولی‌اند که آمادهٔ خرید است. نسبت SSR (ارزش بیت‌کوین به استیبل‌کوین‌ها) ' + fn(s.ssr, 2) + ' است؛ هرچه پایین‌تر، قدرت خرید استیبل‌ها نسبت به بیت‌کوین بیشتر.' }; } },
    { p: '/charts/hashprice/', t: 'ماینرها: پوئل و درآمد', f: function () { var c = C(); return { big: fn(c.puell, 2), sub: 'درآمد روزانهٔ ماینرها: $' + big(c.rev_usd) + '، نرخ هش: ' + fn(c.hash, 0) + ' EH/s', pct: c.puell_pct, lo: 'ماینرها در فشار', hi: 'ماینرها پرسود',
      say: 'ضریب پوئل درآمد امروز ماینرها را با میانگین یک سالش می‌سنجد. پایین یعنی ماینرها زیر فشارند؛ در گذشته کف‌های چرخه اغلب با پوئل پایین همراه بوده.' }; } },
    { p: '/charts/bitcoin-cycle/', t: 'شاخص‌های چرخه: مایر و پای سایکل', f: function () { var c = C(); return { big: fn(c.mayer, 2), sub: 'ضریب مایر (قیمت ÷ میانگین ۲۰۰ روز)، افت از سقف: ' + fn(c.dd, 1) + '٪', pct: c.mayer_pct, lo: 'ارزان', hi: 'داغ',
      say: 'ضریب مایر زیر ۱ یعنی قیمت زیر میانگین ۲۰۰ روزه است. بالای ۲٫۴ در گذشته نشانهٔ داغ شدن بازار بوده.' }; } },
    { p: '/charts/dormant/', t: 'کوین‌های خفته بیدار می‌شوند؟', f: function () { var o = X.dormant_now || {}, r = o.running || o.closed || {}; return { big: fn(r.total, 0) + ' BTC', sub: 'کوین‌های ۷ ساله و قدیمی‌تر که امروز جابه‌جا شدند، میانهٔ تاریخ: ' + fn(o.median_all, 0), pct: null,
      say: 'وقتی کوین‌هایی که سال‌ها خوابیده بودند تکان می‌خورند، معمولاً یعنی دارنده‌های خیلی قدیمی تصمیمی گرفته‌اند؛ اوج اخیر ' + fn(o.peak && o.peak.total, 0) + ' بیت‌کوین در یک روز بود.' }; } },
    { p: '/charts/treasuries/', t: 'خزانهٔ بیت‌کوین شرکت‌ها', f: function (E) { var t = E && E.tre && E.tre.btc; return { big: t ? fn(t.total, 0) + ' BTC' : '—', sub: t ? 'ارزش: $' + big(t.value) + '، ' + fn(t.n, 0) + ' شرکت' : '', pct: null,
      say: t && t.top && t.top[0] ? esc(t.top[0].n) + ' به‌تنهایی ' + fn(t.top[0].h, 0) + ' بیت‌کوین دارد؛ شرکت‌ها حالا یکی از بزرگ‌ترین خریدارهای بازارند.' : '' }; } },
    { p: '/charts/onchain-score/', t: 'امتیاز آنچین: دماسنج چرخه', f: function () { var c = C(); return { big: fn(c.pi_pct, 0), sub: 'پای سایکل نسبت به تاریخ، MVRV-Z: ' + fn(c.mvrvz, 2), pct: c.mvrvz_pct, lo: 'سرد', hi: 'داغ',
      say: 'شش شاخص چرخه در یک عدد: هرچه به صفر نزدیک‌تر، بازار سردتر و هرچه به صد نزدیک‌تر، داغ‌تر. این دماسنج بیشتر برای دید بلندمدت است تا معاملهٔ امروز.' }; } },
    { p: '/charts/funding-rate/', t: 'فاندینگ: نبض اهرم', f: function (E, D) { var dv = D.derivatives || {}; return { big: fn((dv.avg_funding || 0) * 100, 4) + '٪', sub: 'اوپن اینترست کل: $' + big(dv.total_oi_usd), pct: null,
      say: (dv.avg_funding < 0 ? 'فاندینگ منفی است: شورت‌ها به لانگ‌ها پول می‌دهند؛ بازار بیشتر روی ریزش شرط بسته.' : 'فاندینگ مثبت است: لانگ‌ها به شورت‌ها پول می‌دهند؛ هرچه بالاتر، لانگ‌ها شلوغ‌تر.') + ' جمعیت یک‌طرفه معمولاً سوخت حرکت مخالف است.' }; } },
    { p: '/charts/cycle-compass/', t: 'قطب‌نمای چرخه', f: function () { var c = C(); return { big: fn(c.nupl * 100, 1) + '٪', sub: 'NUPL: سود یا زیان کاغذی کل بازار', pct: null,
      say: (c.nupl < 0 ? 'کل بازار به‌طور میانگین در زیان کاغذی است؛ این ناحیه در تاریخ بیت‌کوین «تسلیم» نام گرفته.' : 'کل بازار به‌طور میانگین در سود کاغذی است.') + ' قطب‌نما هر روز بیت‌کوین را روی دو محور دما و جریان سرمایه می‌گذارد.' }; } }
  ];
  function obsCard(i, E, D) {
    var o = OBS[i % OBS.length], v = {}; try { v = o.f(E, D) || {}; } catch (e) { }
    return '<div class="cd side-only ob">' + K('رصدخانهٔ انتخاب، ' + fn(i % OBS.length + 1, 0) + ' از ' + fn(OBS.length, 0)) + '<h2>' + kin(esc(o.t)) + '</h2>' +
      '<div class="ob-big gl"><b>' + esc(v.big || '—') + '</b><small>' + esc(v.sub || '') + '</small>' + (v.pct != null ? bar(v.pct, v.lo, v.hi) : '') + '</div>' +
      '<p class="gl ob-say">' + esc(v.say || '') + '</p></div>';
  }

  /* ---------- the site's on-chain section: its posts (with their charts) and its analysis ---------- */
  function onchainItems(D) { return ((D.onchain && D.onchain.items) || []).filter(function (x) { return x && x.fa; }); }
  function onchainCard(it) {
    var L = noEmoji(it.fa).split(/\n+/).map(function (s) { return s.replace(/^[-–•·*\s]+/, '').trim(); }).filter(Boolean), head = L.shift() || '';
    L = L.filter(function (s) { return s.length > 12 && !/^(زمینه|جمع‌بندی|نتیجه|منبع|#)/.test(s); }).slice(0, 4);
    var t = Date.parse(it.at) / 1000;
    return '<div class="cd wide sld oc">' + K(ago(t)) + '<h2>' + kin(esc(head.length > 70 ? head.slice(0, 68) + '…' : head)) + '</h2>' + slideHtml(L.map(function (x) { return { t: x }; }), it.img) + '</div>';
  }
  /* points shown one at a time, big (tv.js turns them); with a picture beside them when there is one */
  function slideHtml(P, img) {
    return '<div class="sl' + (img ? ' th' : '') + '">' + (img ? '<div class="sl-img gl"><img src="' + esc(img) + '" alt=""></div>' : '') + '<div class="sl-st">' +
      P.map(function (q, j) { return '<div class="s gl"><b class="sn">' + fn(j + 1, 0) + '</b><span>' + (q.h ? '<em>' + esc(q.h) + '</em>' : '') + esc(q.t) + '</span></div>'; }).join('') +
      '</div></div><div class="sl-dots">' + P.map(function () { return '<i></i>'; }).join('') + '</div>';
  }
  function analysisCard() {
    var it = ((X.onchain_analysis && X.onchain_analysis.items) || [])[0]; if (!it || !it.fa) return '';
    var txt = noEmoji(it.fa), secs = [], m, re = /(?:^|\n)\s*([۰-۹0-9]+)\.\s*([^\n]+)\n([\s\S]*?)(?=\n\s*[۰-۹0-9]+\.\s|$)/g;
    while ((m = re.exec(txt)) && secs.length < 4) {
      var an = /تحلیل:\s*([^\n]+)/.exec(m[3]), da = /داده:\s*([^\n]+)/.exec(m[3]);
      var line = (an && an[1]) || (da && da[1]) || m[3].split('\n')[0]; if (line) secs.push([m[2].trim(), line.trim()]);
    }
    var t = Date.parse(it.at) / 1000;
    var h0 = noEmoji(txt.split('\n')[0]).replace(/\s+/g, ' ').trim(); if (h0.length > 46 || /[0-9۰-۹$]/.test(h0)) h0 = 'بازار از دید داده‌های زنجیره';
    return '<div class="cd wide sld an-c">' + K(ago(t)) + '<h2>' + kin(esc(h0)) + '</h2>' + slideHtml(secs.map(function (x) { return { h: x[0], t: x[1] }; })) + '</div>';
  }

  /* ---------- a glance at the Bitcoin network ---------- */
  function netCard() {
    var B = blocks().slice(0, 7), nx = (X.btcinfo && X.btcinfo.next) || [], bc = (X.btcinfo && X.btcinfo.bc) || {}, mp = (X.btcinfo && X.btcinfo.mempool) || {}, p = (X.world && X.world.btc && X.world.btc.p) || +(X.btcinfo && X.btcinfo.price) || 0;
    var b0 = B[0] || {}, ten = B.filter(function (b) { return Date.now() / 1000 - b.t <= 600; });
    function cube(b, nextOne, j) {
      var f = nextOne ? b.medianFee : b.fee, hue = Math.max(150, 280 - Math.min(130, (f || 1) * 12));
      return '<div class="nb' + (nextOne ? ' nx' : '') + '" style="--h:' + hue + ';animation-delay:' + (.6 + j * .12) + 's"><b>' + (nextOne ? 'در صف' : '#' + fn(b.h, 0).replace(/٬/g, '')) + '</b><span>~' + fn(f, 1) + ' sat/vB</span><span>' + fn(nextOne ? b.nTx : b.n, 0) + ' تراکنش</span><em>' + (nextOne ? 'بلاک بعدی ' + fn(j + 1, 0) : esc(b.pool || '') + '<br><i data-t="' + b.t + '">' + ago(b.t) + '</i>') + '</em></div>';
    }
    return '<div class="cd wide net">' + K('نگاهی به شبکهٔ بیت‌کوین، زنده') + '<h2>' + kin('آخرین بلاک #' + fn(b0.h, 0).replace(/٬/g, '') + '') + ' <span class="ago" data-t="' + b0.t + '">' + ago(b0.t) + '</span>' + '</h2>' +
      '<div class="net-st"><div class="gl"><small>در ۱۰ دقیقهٔ اخیر</small><b>' + fn(ten.length, 0) + ' بلاک، ' + fn(ten.reduce(function (s, b) { return s + (b.n || 0); }, 0), 0) + ' تراکنش</b></div>' +
      '<div class="gl"><small>جابه‌جا شده در ۲۴ ساعت</small><b>' + (bc.vol_24h ? fn(bc.vol_24h / 1e8, 0) + ' BTC' : '—') + '</b><em>' + (bc.vol_24h && p ? '≈ $' + big(bc.vol_24h / 1e8 * p) : '') + '</em></div>' +
      '<div class="gl"><small>در صف انتظار (مم‌پول)</small><b>' + fn(mp.count, 0) + ' تراکنش</b></div>' +
      '<div class="gl"><small>کارمزد سریع</small><b>' + fn(X.btcinfo && X.btcinfo.fees && X.btcinfo.fees.fastestFee, 0) + ' sat/vB</b></div></div>' +
      '<div class="net-row"><div class="net-bl">' + nx.slice(0, 3).reverse().map(function (b, j) { return cube(b, 1, 2 - j); }).join('') + '<i class="net-sep"></i>' + B.slice(0, 5).map(function (b, j) { return cube(b, 0, j); }).join('') + '</div></div>' +
      '<div class="net-tx gl"><small>انتقال‌های همین لحظه</small><div class="net-txl"></div></div></div>';
  }
  function netLive(el, price) {
    var shown = {}, box = el.querySelector('.net-txl');
    function paint() {
      el.querySelectorAll('[data-t]').forEach(function (e) { e.textContent = ago(+e.getAttribute('data-t')); });
      if (!box) return;
      var L = NET.recent.filter(function (t) { return !shown[t.id] && t.v >= 0.05; }).slice(0, 2).reverse();
      L.forEach(function (t) {
        shown[t.id] = 1; var r = d.createElement('div'); r.className = 'tx' + (t.v >= 10 ? ' big' : '');
        r.innerHTML = '<b>' + fn(t.v, t.v >= 10 ? 1 : 3) + ' BTC</b><span>' + (price ? '$' + big(t.v * price) : '') + '</span><em>' + fn(t.fee / Math.max(1, t.vs), 1) + ' sat/vB</em>';
        box.insertBefore(r, box.firstChild); while (box.children.length > 5) box.removeChild(box.lastChild);
      });
    }
    paint(); return setInterval(paint, 1600);
  }

  /* ---------- whales: from where to where, with the site's own labels only ---------- */
  var KIND = { cex: 'صرافی', entity: 'نهاد', blocked: 'آدرس مسدود', defi: 'دیفای', bridge: 'پل' };
  function side(name, kind, addr) {
    if (name) return { n: name === 'Null Address' ? 'آدرس صفر (سوزاندن یا ساخت)' : name, k: KIND[kind] || 'شناخته‌شده', known: 1 };
    return { n: 'کیف‌پول ناشناس', k: addr ? addr.slice(0, 6) + '…' + addr.slice(-4) : '', known: 0 };
  }
  var AS = { BTC: 'بیت‌کوین', ETH: 'اتریوم', USDT: 'تتر', USDC: 'USDC' };
  function whalePick() {
    var E = ((X.whales && X.whales.events) || []).filter(function (e) { return e && e.usd && Date.now() - Date.parse(e.at) < 12 * 3600e3 && e.from !== e.to; });
    var named = E.filter(function (e) { return e.from_name || e.to_name; }).sort(function (a, b) { return b.usd - a.usd; });
    return named[0] || E.sort(function (a, b) { return b.usd - a.usd; })[0] || null;
  }
  function whaleCard(e) {
    e = e || whalePick(); if (!e) return '';
    var a = side(e.from_name, e.from_kind, e.from), b = side(e.to_name, e.to_kind, e.to), T = (X.whales && X.whales.totals24) || {};
    var t = Date.parse(e.at) / 1000;
    var what = b.k === 'صرافی' ? 'رفتن به صرافی معمولاً یعنی آمادهٔ فروش.' : a.k === 'صرافی' ? 'بیرون آمدن از صرافی معمولاً یعنی نگه‌داری، نه فروش.' : a.n.indexOf('آدرس صفر') === 0 ? 'از آدرس صفر یعنی توکن تازه ساخته شده (چاپ استیبل‌کوین).' : b.n.indexOf('آدرس صفر') === 0 ? 'به آدرس صفر یعنی توکن سوزانده شده.' : 'جابه‌جایی بزرگ میان کیف‌پول‌ها؛ مقصدش را زیر نظر داریم.';
    return '<div class="cd wide wh">' + K('رادار نهنگ‌ها، ' + ago(t)) + '<h2>' + kin(fn(e.amount, e.amount >= 1000 ? 0 : 2) + ' ' + esc(AS[e.asset] || e.asset) + '، $' + big(e.usd)) + '</h2>' +
      '<div class="wh-path"><div class="wh-end gl ' + (a.known ? 'kn' : '') + '"><small>از</small><b>' + esc(a.n) + '</b><em class="ltr">' + esc(a.k) + '</em></div>' +
      '<svg viewBox="0 0 400 120" preserveAspectRatio="none"><defs><linearGradient id="whg" x1="1" x2="0"><stop offset="0" stop-color="#22d3ee"/><stop offset=".5" stop-color="#8b5cf6"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs><path id="whp" d="M392 90 C 300 -10, 100 -10, 8 90" fill="none" stroke="url(#whg)" stroke-width="5" stroke-dasharray="10 10"><animate attributeName="stroke-dashoffset" from="0" to="40" dur="1s" repeatCount="indefinite"/></path><circle r="13" fill="#fbbf24"><animateMotion dur="3s" repeatCount="indefinite"><mpath href="#whp"/></animateMotion></circle></svg>' +
      '<div class="wh-end gl ' + (b.known ? 'kn' : '') + '"><small>به</small><b>' + esc(b.n) + '</b><em class="ltr">' + esc(b.k) + '</em></div></div>' +
      '<p class="wh-say">' + esc(what) + '</p><div class="wh-tot">' + ['BTC', 'ETH', 'USDT', 'USDC'].filter(function (k) { return T[k]; }).map(function (k) { return '<div class="gl"><small>' + esc(AS[k]) + '، ۲۴ ساعت</small><b>' + fn(T[k].n, 0) + ' جابه‌جایی</b><em>$' + big(T[k].usd) + '</em></div>'; }).join('') + '</div></div>';
  }
  var whSeen = null;
  function newWhale() {   /* a fresh labelled move of $50M or more since the last look */
    var E = ((X.whales && X.whales.events) || []); if (whSeen === null) { whSeen = {}; E.forEach(function (e) { whSeen[e.tx || e.at + e.usd] = 1; }); return null; }
    var f = E.filter(function (e) { var k = e.tx || e.at + e.usd; var n = !whSeen[k]; whSeen[k] = 1; return n && e.usd >= 5e7 && (e.from_name || e.to_name) && e.from !== e.to; });
    return f.sort(function (a, b) { return b.usd - a.usd; })[0] || null;
  }

  /* ---------- money flow: where the money went in 24 hours ---------- */
  function flowList(D) {
    var F = (D.mm_flow && D.mm_flow.f) || {}, L = Object.keys(F).map(function (c) { var x = F[c]['1d']; return x && (c === 'BNB' || !/B$/.test(c)) ? { s: c, v: x[0] } : null; }).filter(Boolean);
    var inn = L.filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 4), out = L.filter(function (x) { return x.v < 0; }).sort(function (a, b) { return a.v - b.v; }).slice(0, 4);
    function row(x, j) { return '<div class="gl" style="animation-delay:' + (.6 + j * .12) + 's"><b class="ltr">' + esc(x.s) + '</b><span class="' + cls(x.v) + '">' + (x.v > 0 ? '+' : '') + '$' + big(x.v) + '</span></div>'; }
    return '<div class="fl-box"><div class="fl-col"><h4 class="up">ورود پول</h4>' + inn.map(row).join('') + '</div><div class="fl-col"><h4 class="dn">خروج پول</h4>' + out.map(row).join('') + '</div></div>';
  }
  function flowData(D) {
    var F = (D.mm_flow && D.mm_flow.f) || {};
    return Object.keys(F).map(function (c) { var x = F[c]['1d']; return x && (c === 'BNB' || !/B$/.test(c)) ? { s: c, v: x[0], t: (x[0] >= 0 ? '+' : '−') + '$' + big(Math.abs(x[0])) } : null; }).filter(Boolean)
      .sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); }).slice(0, 8);
  }

  /* ---------- ETFs, companies, gold ---------- */
  function bars10(days) {
    var D = (days || []).slice(-10), mx = Math.max.apply(null, D.map(function (x) { return Math.abs(x[1]); }).concat([1]));
    return '<div class="eb">' + D.map(function (x, j) { var h = Math.max(3, Math.abs(x[1]) / mx * 100); return '<div style="animation-delay:' + (.8 + j * .06) + 's"><i class="' + (x[1] >= 0 ? 'p' : 'n') + '" style="height:' + h.toFixed(0) + '%"></i><span>' + esc(x[0].slice(8)) + '</span></div>'; }).join('') + '</div>';
  }
  function etfSide(e, nm) {
    if (!e || !e.last) return '';
    var by = e.last.by || {}, top = Object.keys(by).filter(function (k) { return by[k]; }).sort(function (a, b) { return Math.abs(by[b]) - Math.abs(by[a]); }).slice(0, 2);
    return '<div class="gl et"><h4>' + esc(nm) + '</h4><div class="et-n"><div><small>آخرین روز</small><b class="' + cls(e.last.t) + '">' + (e.last.t > 0 ? '+' : '') + '$' + fn(e.last.t, 1) + 'M</b></div><div><small>۵ روز</small><b class="' + cls(e.w5 && e.w5.t) + '">' + (e.w5 && e.w5.t > 0 ? '+' : '') + '$' + fn(e.w5 && e.w5.t, 0) + 'M</b></div><div><small>جمع از آغاز</small><b>$' + big((e.cum_total || 0) * 1e6) + '</b></div></div>' +
      bars10(e.days) + '<p>' + top.map(function (k) { var inf = (e.info || {})[k] || []; return esc(inf[0] || k) + ' (' + esc(k) + '): <b class="' + cls(by[k]) + '">' + (by[k] > 0 ? '+' : '') + fn(by[k], 1) + 'M$</b>'; }).join('، ') + '</p></div>';
  }
  function etfCard(E) {
    E = E || {};
    return '<div class="cd wide">' + K('ETFها، پول نهادها') + '<h2>' + kin('صندوق‌های ETF بیت‌کوین و اتریوم') + '</h2><div class="two">' + etfSide(E.btc, 'بیت‌کوین') + etfSide(E.eth, 'اتریوم') + '</div><p class="note">ارقام به میلیون دلار؛ ورود و خروج روزانهٔ صندوق‌ها</p></div>';
  }
  function instCard(E) {
    var t = (E && E.tre) || {}, b = t.btc || {}, e = t.eth || {}, gold = ((E && E.world && E.world.top) || []).filter(function (x) { return x.s === 'GOLD'; })[0];
    function row(x, u, j) { return '<div class="gl" style="animation-delay:' + (.6 + j * .12) + 's"><b>' + esc(x.n) + '</b><span>' + fn(x.h, 0) + ' ' + u + '</span><em>$' + big(x.v) + '</em></div>'; }
    return '<div class="cd wide">' + K('شرکت‌ها، صندوق‌ها و طلا') + '<h2>' + kin('چه کسی بیت‌کوین، اتریوم و طلا نگه می‌دارد؟') + '</h2><div class="ins">' +
      '<div><h4>خزانهٔ بیت‌کوین شرکت‌ها، ' + fn(b.total, 0) + ' BTC</h4><div class="ins-l">' + (b.top || []).slice(0, 4).map(function (x, j) { return row(x, 'BTC', j); }).join('') + '</div></div>' +
      '<div><h4>خزانهٔ اتریوم، ' + fn(e.total, 0) + ' ETH</h4><div class="ins-l">' + (e.top || []).slice(0, 3).map(function (x, j) { return row(x, 'ETH', j + 4); }).join('') + '</div>' +
      (gold ? '<div class="gl gold"><small>طلا، بزرگ‌ترین دارایی جهان</small><b>$' + big(gold.mc) + '</b><em>انس $' + px(gold.p) + '، <span class="' + cls(gold.d1) + '">' + pct(gold.d1) + '</span> امروز</em></div>' : '') + '</div></div></div>';
  }

  /* ---------- the next big releases, counted down ---------- */
  function events(D) { return ((D.ecocal && D.ecocal.events) || []).filter(function (e) { return e && e.t && e.i === 'H'; }); }
  function nextEvents(D) { var now = Date.now() / 1000; return events(D).filter(function (e) { return e.t > now; }).sort(function (a, b) { return a.t - b.t; }).slice(0, 4); }
  var EVC = { USD: 'آمریکا', EUR: 'منطقهٔ یورو', GBP: 'بریتانیا', JPY: 'ژاپن', CAD: 'کانادا', AUD: 'استرالیا', NZD: 'نیوزیلند', CHF: 'سوئیس', CNY: 'چین' };
  /* the country goes first, so a release of another country never reads as the US one already out (Omid, Dec 16) */
  function evName(e) { var n = (e.tr && e.tr.fa) || e.n, c = EVC[e.c] || e.c; return c ? n + ' در ' + c : n; }
  function hms(s) { s = Math.max(0, Math.floor(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, z = function (v) { return (v < 10 ? '0' : '') + v; }; return (h >= 24 ? Math.floor(h / 24) + ' روز  ' + z(h % 24) : z(h)) + ':' + z(m) + ':' + z(x); }
  function before(D, e) {   /* what Bitcoin did an hour after the same release last time */
    var p = events(D).filter(function (x) { return x.n === e.n && x.t < Date.now() / 1000 && x.b1 != null; }).sort(function (a, b) { return b.t - a.t; })[0];
    return p ? 'دفعهٔ قبل، بیت‌کوین یک ساعت بعد ' + pct(p.b1) + ' و چهار ساعت بعد ' + pct(p.b4) + ' حرکت کرد.' : '';
  }
  function countCard(D) {
    var L = nextEvents(D); if (!L.length) return '';
    var e = L[0], fmt = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: false });
    return '<div class="cd wide cnt">' + K('شمارش معکوس خبرهای مهم اقتصادی') + '<h2>' + kin(esc(evName(e))) + '</h2><div class="cnt-big ltr" data-t="' + e.t + '">' + hms(e.t - Date.now() / 1000) + '</div>' +
      '<p class="cnt-s">' + esc(fmt.format(new Date(e.t * 1000))) + ' به وقت تهران، پیش‌بینی: <span class="ltr">' + esc(e.f || '—') + '</span>، قبلی: <span class="ltr">' + esc(e.p || '—') + '</span>' + (before(D, e) ? '<br>' + esc(before(D, e)) : '') + '</p>' +
      '<div class="cnt-l">' + L.slice(1).map(function (x, j) { return '<div class="gl" style="animation-delay:' + (1 + j * .2) + 's"><b>' + esc(evName(x)) + '</b><span class="ltr" data-t="' + x.t + '">' + hms(x.t - Date.now() / 1000) + '</span></div>'; }).join('') + '</div></div>';
  }
  function countLive(el) { return setInterval(function () { el.querySelectorAll('[data-t]').forEach(function (e) { e.textContent = hms(+e.getAttribute('data-t') - Date.now() / 1000); }); }, 250); }

  window.TVSEG = {
    load: load, X: X, net: { poll: netPoll, blocks: blocks, watch: watchBlocks, on: function (f) { onBlock = f; } },
    world: world, worldLive: worldLive, OBS: OBS, obsCard: obsCard, onchainItems: onchainItems, onchainCard: onchainCard, analysisCard: analysisCard,
    netCard: netCard, netLive: netLive, whaleCard: whaleCard, whalePick: whalePick, newWhale: newWhale, flowList: flowList, flowData: flowData,
    etfCard: etfCard, instCard: instCard, countCard: countCard, countLive: countLive, nextEvents: nextEvents, noEmoji: noEmoji
  };
})();
