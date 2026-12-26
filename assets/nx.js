/* entekhab.net — interface v3 "Nexus": what every page gets on top of the v2 engine. Author: Omid Dabbaghchi Mokri.
   The live Bitcoin price in the header (one Binance market-data socket through assets/live.js, with the site's own
   last recorded price shown until it connects — and labelled as such if it never does), and buttons that lean towards the pointer. */
(function () {
  'use strict';
  var d = document, de = d.documentElement, w = window;
  if (!de.classList.contains('ek-v3')) return;
  var RM = !!(w.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var FINE = !!(w.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches);
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* a world language (assets/i18n.js, localStorage ek_l) translates the English labels, so they show in English here */
  /* … but only while the site itself is not switched to Persian or Kurdish: the page's own language wins over a saved one */
  function world() { try { var c = localStorage.getItem('ck_lang'); return !!localStorage.getItem('ek_l') && localStorage.getItem('ek_ar') !== '1' && c !== 'fa' && c !== 'ckb'; } catch (e) { return false; } }
  function lang() { if (world() || de.classList.contains('ek-ar')) return 'en'; var b = d.querySelector('#langs button.on'), l = (b && b.getAttribute('data-l')) || de.lang || 'fa'; if (l === 'ar') l = 'en'; return l === 'ckb' || l === 'en' ? l : 'fa'; }
  function pick(fa, ckb, en) { return { fa: fa, ckb: ckb, en: en }[lang()]; }
  function tri(fa, ckb, en, tag, cls) {
    tag = tag || 'span';
    return '<' + tag + ' class="ek-i' + (cls ? ' ' + cls : '') + '" data-fa="' + esc(fa) + '" data-ckb="' + esc(ckb) + '" data-en="' + esc(en) + '">' + esc(pick(fa, ckb, en)) + '</' + tag + '>';
  }
  function dg(n) { var l = lang(), z = l === 'fa' ? '۰۱۲۳۴۵۶۷۸۹' : l === 'ckb' ? '٠١٢٣٤٥٦٧٨٩' : null; return z ? String(n).replace(/\d/g, function (c) { return z[+c]; }) : String(n); }
  function magnet(el, k) {
    if (!el || !FINE || RM) return;
    el.addEventListener('pointermove', function (e) { var r = el.getBoundingClientRect(); el.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * (k || .22)).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * (k || .22)).toFixed(1) + 'px)'; });
    el.addEventListener('pointerleave', function () { el.style.transform = ''; });
  }
  /* a browser that draws without a graphics chip (hardware acceleration off, remote desktop, no driver) pays ~20 ms a frame
     for blurred glass and ~7 ms for the 3D wall — measured on such a machine. It gets the same layout with flat, solid glass. */
  function known() { var v = null, m; try { v = localStorage.getItem('ek_gpu'); } catch (e) { } m = /^(sw|hw):(\d+)$/.exec(v || ''); return m && Date.now() - (+m[2]) < 864e5 ? m[1] : null; }
  function gpu() {
    var r = 'hw';
    try {
      var c = d.createElement('canvas'), g = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!g) r = 'sw'; else {
        var x = g.getExtension('WEBGL_debug_renderer_info'), s = String((x && g.getParameter(x.UNMASKED_RENDERER_WEBGL)) || g.getParameter(g.RENDERER) || '');
        if (/swiftshader|llvmpipe|software|basic render/i.test(s)) r = 'sw';
        var l = g.getExtension('WEBGL_lose_context'); if (l) l.loseContext();
      }
    } catch (e) { }
    try { localStorage.setItem('ek_gpu', r + ':' + Date.now()); } catch (e) { }
    return r;
  }
  /* asking the graphics chip its name takes from a tenth of a second to a few seconds, and the page stood still for it before
     its first paint. It is asked in a quiet moment after the page has loaded, once a day; the homepage's 3D coin waits for the
     answer (w.ekChip, assets/nx-home.js) while the still coin is on the screen. A phone always has a chip: nobody asks it
     (Omid Dabbaghchi Mokri, 2026-12-25; the homepage and phones 2026-12-26) */
  (function () {
    var k = known(), told = [], home = de.classList.contains('ek-deck');
    var set = function (r) { k = r; de.classList.toggle('nx-lite', r === 'sw'); var q = told; told = []; q.forEach(function (f) { f(r); }); };
    w.ekChip = function (f) { if (k) f(k); else told.push(f); };
    if (!k && (/EntekhabApp\//.test(navigator.userAgent) || w.matchMedia && matchMedia('(pointer:coarse)').matches)) k = 'hw';
    if (k) { set(k); return; }
    var ask = function () { (w.requestIdleCallback || function (f) { return setTimeout(f, 1); })(function () { set(gpu()); }, { timeout: home ? 1500 : 8000 }); }, rest = home ? 0 : 1500;
    if (d.readyState === 'complete') setTimeout(ask, rest); else w.addEventListener('load', function () { setTimeout(ask, rest); });
  })();
  var tick = null, tickP = null;
  function ticker() { return tickP || (tickP = fetch('/data/ticker.json?v=' + Math.floor(Date.now() / 3e5)).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) { tick = j; return j; })); }
  function live() { if (w.liveRefresh) { w.liveRefresh(); return; } if (d.querySelector('script[data-nx-live]')) return; var s = d.createElement('script'); s.src = '/assets/live.js?v=3'; s.setAttribute('data-nx-live', '1'); d.body.appendChild(s); }
  /* a coin price recorded in tether, shown in the visitor's unit: the US dollar by default, or tether (window.ekUnit, assets/chrome.js) */
  function fmtUsd(p) { var dgt = p >= 1000 ? 0 : p >= 1 ? 2 : p >= .01 ? 5 : 8; return w.ekUnit ? w.ekUnit.fmt(p, dgt) : '$' + p.toLocaleString('en-US', { maximumFractionDigits: dgt }); }
  /* the unit changed: numbers that still show a recorded price follow it (live ones are redrawn by assets/live.js) */
  d.addEventListener('ek-unit', function () { [].forEach.call(d.querySelectorAll('[data-live][data-seed]'), function (b) { var p = +b.dataset.seed; if (!b.dataset.v && p > 0) b.textContent = fmtUsd(p); }); });
  function hhmm(iso) { try { var t = new Date(iso); return ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2); } catch (e) { return ''; } }

  /* until the socket speaks, every live price on the page shows the site's last recorded one (data/ticker.json) */
  function seed() {
    if (!tick || !tick.c) return;
    Object.keys(tick.c).forEach(function (s) {
      var c = tick.c[s];
      [].forEach.call(d.querySelectorAll('[data-live="' + s + '"]'), function (b) { if (!b.dataset.v && (!b.textContent || b.textContent === '—')) { b.dataset.seed = c.p; b.textContent = fmtUsd(c.p); } });
      if (c.ch != null) [].forEach.call(d.querySelectorAll('[data-livechg="' + s + '"]'), function (g) { if (!g.textContent || g.textContent === '—') { g.textContent = (c.ch >= 0 ? '+' : '') + c.ch.toFixed(2) + '%'; g.classList.add(c.ch >= 0 ? 'up' : 'down'); } });
    });
  }
  /* The price chip in the header, on every page and in the apps: it takes turns through coins, gold, silver, currencies,
     indices and big stocks, one every few seconds, all in US dollars. Coins are live (Binance socket, assets/live.js,
     through hidden probes); the rest come from /data/quotes.json (scripts/quotes.py, Yahoo; gold and silver the spot ounce, live below).
     Hover or focus holds it still; with reduced motion it changes without moving, more slowly. */
  var Q = [
    ['BTC', 'c', 'بیت‌کوین', 'بیتکۆین', 'Bitcoin', 'BTC'],
    ['GOLD', 'm', 'طلا (هر اونس)', 'زێڕ (هەر ئۆنسێک)', 'Gold (per ounce)', ['طلا', 'زێڕ', 'Gold']],
    ['EURUSD', 'f', 'یورو به دلار', 'یۆرۆ بە دۆلار', 'Euro in dollars', 'EUR/USD'],
    ['NDX', 'i', 'شاخص نزدک ۱۰۰', 'پێوەری نازداک ١٠٠', 'Nasdaq 100 index', 'NASDAQ'],
    ['ETH', 'c', 'اتریوم', 'ئیتریۆم', 'Ethereum', 'ETH'],
    ['SILVER', 'm', 'نقره (هر اونس)', 'زیو (هەر ئۆنسێک)', 'Silver (per ounce)', ['نقره', 'زیو', 'Silver']],
    ['AAPL', 's', 'سهام اپل', 'پشکی ئەپڵ', 'Apple stock', 'AAPL'],
    ['NVDA', 's', 'سهام انویدیا', 'پشکی ئێنڤیدیا', 'Nvidia stock', 'NVDA'],
    ['SPX', 'i', 'شاخص S&P 500', 'پێوەری S&P 500', 'S&P 500 index', 'S&P 500'],
    ['SOL', 'c', 'سولانا', 'سۆلانا', 'Solana', 'SOL'],
    ['GBPUSD', 'f', 'پوند به دلار', 'پاوەند بە دۆلار', 'Pound in dollars', 'GBP/USD'],
    ['MSFT', 's', 'سهام مایکروسافت', 'پشکی مایکرۆسۆفت', 'Microsoft stock', 'MSFT'],
    ['TSLA', 's', 'سهام تسلا', 'پشکی تێسلا', 'Tesla stock', 'TSLA'],
    ['USDJPY', 'f', 'دلار به ین ژاپن', 'دۆلار بە یەنی ژاپۆن', 'Dollar in yen', 'USD/JPY'],
    ['AMZN', 's', 'سهام آمازون', 'پشکی ئەمازۆن', 'Amazon stock', 'AMZN'],
    ['GOOGL', 's', 'سهام گوگل', 'پشکی گووگڵ', 'Google stock', 'GOOGL'],
    ['META', 's', 'سهام متا', 'پشکی مێتا', 'Meta stock', 'META']
  ];
  function chip() {
    var H = d.getElementById('ekh'), tools = H && H.querySelector('.ek-tools'); if (!tools) return;
    var a = tools.querySelector('.nx-tick'), had = !!a; if (!a) { a = d.createElement('a'); a.className = 'nx-tick'; a.href = '/#market'; }   /* in the markup since 2026-12-25 (scripts/chrome.py), so the header does not grow after it is drawn */
    var probes = '';
    Q.forEach(function (q) { if (q[1] === 'c') probes += '<b hidden data-live="' + q[0] + '"></b><s hidden data-livechg="' + q[0] + '"></s>'; });
    a.innerHTML = tri('قیمت‌های زنده، باز کردن بازار:', 'نرخە زیندووەکان، کردنەوەی بازاڕ:', 'Live prices, open the market:', 'span', 'nx-vh') + '<i aria-hidden="true"></i><span class="nx-tv" aria-hidden="true"><span class="nx-sym">BTC</span><b>—</b><span class="nx-chg"></span></span><span class="nx-vh nx-now"></span>' + probes;
    if (!had) tools.insertBefore(a, tools.firstChild);
    a.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !w.ekDeck) return;
      e.preventDefault(); w.ekDeck.open('market', (w.ekNX && w.ekNX.door && w.ekNX.door('market')) || a);
    });
    var tv = a.querySelector('.nx-tv'), sy = tv.querySelector('.nx-sym'), pb = tv.querySelector('b'), cg = tv.querySelector('.nx-chg'), now = a.querySelector('.nx-now');
    var quotes = {}, k = 0, held = false, timer = null, spotQ = {}, spotT = null;
    /* in a world language (German, Urdu …) the English name goes through the page translator (assets/i18n.js) by
       itself: joined to its price it has no entry, and the chip and its spoken text stayed English */
    function W(t) { return world() && w.ekTr ? w.ekTr(t) : t; }
    function L(q) { var l = lang(); return l === 'ckb' ? q[3] : l === 'en' ? W(q[4]) : q[2]; }
    function sym(q) { var l = lang(); return typeof q[5] === 'string' ? q[5] : (l === 'ckb' ? q[5][1] : l === 'en' ? W(q[5][2]) : q[5][0]); }
    function num(v, dgt) { return v.toLocaleString('en-US', { minimumFractionDigits: dgt, maximumFractionDigits: dgt }); }
    /* the price and 24h change of one item now, or null */
    function val(q) {
      if (q[1] === 'c') {
        var pr = a.querySelector('b[data-live="' + q[0] + '"]'), ch = a.querySelector('s[data-livechg="' + q[0] + '"]'), p = pr && +pr.dataset.v, c = ch && parseFloat(ch.textContent);
        if (p > 0) return { t: fmtUsd(p), c: isNaN(c) ? null : c, live: true };
        var tk = tick && tick.c && tick.c[q[0]], r = tk ? { p: tk.p, ch: tk.ch, t: tick.t } : quotes[q[0]];
        if (!r || !(r.p > 0)) return null;
        return { t: fmtUsd(r.p), c: r.ch != null ? r.ch : r.pc > 0 ? (r.p / r.pc - 1) * 100 : null, at: r.t };
      }
      var o = quotes[q[0]], sp = spotQ[q[0]];
      /* gold and silver: the live bid when it is newer than the recorded price; the previous close stays the recorded one */
      if (sp && (!o || !(o.t > sp.t))) return { t: '$' + num(sp.p, o && o.d != null ? o.d : (q[0] === 'GOLD' ? 1 : 2)), c: o && o.pc > 0 ? (sp.p / o.pc - 1) * 100 : null, live: Date.now() / 1000 - sp.t < 120, at: sp.t };
      if (!o || !(o.p > 0)) return null;
      var dgt = o.d != null ? o.d : o.p >= 1000 ? 0 : 2;
      return { t: (q[1] === 'f' || q[1] === 'i' ? '' : '$') + num(o.p, dgt), c: o.pc > 0 ? (o.p / o.pc - 1) * 100 : null, at: o.t };
    }
    function paint(q, v) {
      if (sy.textContent !== sym(q)) sy.textContent = sym(q); if (pb.textContent !== v.t) pb.textContent = v.t;
      cg.textContent = v.c == null ? '' : (v.c >= 0 ? '+' : '') + v.c.toFixed(2) + '%';
      cg.classList.toggle('up', v.c != null && v.c >= 0); cg.classList.toggle('down', v.c != null && v.c < 0);
      tv.setAttribute('data-k', q[1]);
      a.title = L(q) + (v.live ? '' : v.at ? ' · ' + pick('قیمت ', 'نرخ ', W('price at') + ' ') + hhmm(v.at) : '');
      now.textContent = L(q) + ' ' + v.t;
    }
    function show(step) {
      for (var n = 0; n < Q.length; n++) {
        var j = (k + (step ? 1 : 0) + n) % Q.length, v = val(Q[j]);
        if (v) {
          k = j;
          if (step && !RM && tv.animate) {
            tv.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-55%)' }], { duration: 230, easing: 'ease-in' }).onfinish = function () {
              paint(Q[j], v); tv.animate([{ opacity: 0, transform: 'translateY(55%)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
            };
          } else paint(Q[j], v);
          return;
        }
      }
    }
    /* gold and silver follow the spot ounce live, as /market's gold chart does: the site's own server reads the bid
       every few seconds (77-216-236-152.sslip.io/v1/spot, Swissquote), and the chip asks it every 10 seconds while the
       page is in view. Without it, the recorded price of /data/quotes.json stays (Omid Dabbaghchi Mokri, 2026-12-23) */
    var SPOTU = 'https://77-216-236-152.sslip.io/v1/spot', SPOTK = { XAUUSD: 'GOLD', XAGUSD: 'SILVER' };
    function spotLive() {
      clearTimeout(spotT); spotT = setTimeout(spotLive, 10000);
      if (d.hidden || !w.fetch || de.getAttribute('data-csp') === 'own') return;   /* a page with its own strict rule asks no outside host for a chip */
      fetch(SPOTU).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !j.q || typeof j.q !== 'object') return;
        var now = Date.now() / 1000, ch = false;
        Object.keys(SPOTK).forEach(function (pr) {
          var o = j.q[pr], p = o && +o.p, t = o && +o.t;
          if (!(p > 0) || !isFinite(p) || !(t > 0) || now - t > 4 * 86400) return;
          spotQ[SPOTK[pr]] = { p: p, t: t }; ch = true;
        });
        if (ch && (Q[k][0] === 'GOLD' || Q[k][0] === 'SILVER')) { var v = val(Q[k]); if (v) paint(Q[k], v); }
      }, function () { });
    }
    d.addEventListener('visibilitychange', function () { if (!d.hidden) spotLive(); });
    function run() { clearInterval(timer); timer = setInterval(function () { if (!held && !d.hidden) show(true); }, RM ? 8000 : 4200); }
    ['mouseenter', 'focus'].forEach(function (ev) { a.addEventListener(ev, function () { held = true; }); });
    ['mouseleave', 'blur'].forEach(function (ev) { a.addEventListener(ev, function () { held = false; }); });
    /* the item on show follows its own live price */
    d.addEventListener('ek-unit', function () { show(false); });
    var mo = w.MutationObserver && new MutationObserver(function () { if (Q[k][1] === 'c') { var v = val(Q[k]); if (v) paint(Q[k], v); } });
    if (mo) Q.forEach(function (q) { if (q[1] === 'c') { mo.observe(a.querySelector('b[data-live="' + q[0] + '"]'), { attributes: true, attributeFilter: ['data-v'] }); } });
    fetch('/data/quotes.json?v=' + Math.floor(Date.now() / 3e5)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && j.q) quotes = j.q; show(false); }, function () { });
    /* until the socket speaks, coins show the site's recorded price, and the title says when it was recorded */
    ticker().then(function () { seed(); show(false); }, function () { });
    run(); live(); spotLive();
    /* back online after a drop (assets/offline.js): fresh recorded prices, then the live feed again */
    w.addEventListener('ek-online', function () {
      tickP = null;
      fetch('/data/quotes.json?v=' + Date.now()).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && j.q) quotes = j.q; show(false); }, function () { });
      ticker().then(function () { seed(); show(false); }, function () { });
      live(); spotLive();
    });
  }
  w.nxUI = { seed: seed, esc: esc, lang: lang, pick: pick, tri: tri, dg: dg, magnet: magnet, ticker: ticker, live: live, fmtUsd: fmtUsd, hhmm: hhmm, RM: RM, FINE: FINE };
  function init() { chip(); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})();
