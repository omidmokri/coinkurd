/* entekhab.net/market — «گامای آپشن‌ها (دریبیت)»: the options gamma levels of Bitcoin and Ether as lines on the price chart.
   Author: Omid Dabbaghchi Mokri.
   A layer in the Indicators dialog (the «Entekhab» tab), off until it is added. While a Bitcoin or Ether chart with it is
   open, this browser reads Deribit's public book summary of every option (get_book_summary_by_currency, no key) every
   5 minutes (15 with Data Saver on) and draws three levels, all expiries together, with the same arithmetic as the GEX card
   on /liquidity/ (assets/mm/gex.js): Black's gamma from each option's mark IV × open interest × F² × 1 %, calls plus and
   puts minus (the assumption every GEX tool makes: the dealers hold the other side of the traders).
     call wall        the strike with the most call GEX
     put wall         the strike with the most put GEX
     zero gamma       the price at which the total would change sign, within ±20 % of the price
   Deribit's options only (CME and other exchanges are not here). Nothing is drawn on any other market. */
(function () {
  'use strict';
  var P = window.PRO; if (!P) return;
  var STR = {
    en: { ly_gex: 'Options gamma levels (Deribit)', ind_gex: 'Call wall, put wall and zero-gamma level from the open options of Bitcoin and Ether on Deribit, all expiries, as lines. Bitcoin and Ether only.', gx_cw: 'Call wall', gx_pw: 'Put wall', gx_zg: 'Zero gamma' },
    fa: { ly_gex: 'سطوح گامای آپشن (دریبیت)', ind_gex: 'دیوار کال، دیوار پوت و مرز صفر گاما از آپشن‌های باز بیت‌کوین و اتریوم در دریبیت، همهٔ سررسیدها، به شکل خط. فقط بیت‌کوین و اتریوم.', gx_cw: 'دیوار کال', gx_pw: 'دیوار پوت', gx_zg: 'صفر گاما' },
    ckb: { ly_gex: 'ئاستەکانی گامای ئۆپشن (دێریبیت)', ind_gex: 'دیواری کۆڵ، دیواری پوت و سنووری گامای سفر لە ئۆپشنە کراوەکانی بیتکۆین و ئیتریۆم لە دێریبیت، هەموو بەسەرچوونەکان، وەک هێڵ. تەنها بیتکۆین و ئیتریۆم.', gx_cw: 'دیواری کۆڵ', gx_pw: 'دیواری پوت', gx_zg: 'گامای سفر' },
    ar: { ly_gex: 'مستويات غاما الخيارات (ديريبت)', ind_gex: 'جدار الكول وجدار البوت ومستوى الغاما الصفرية من الخيارات المفتوحة للبيتكوين والإيثر في ديريبت، كل الاستحقاقات، كخطوط. للبيتكوين والإيثر فقط.', gx_cw: 'جدار الكول', gx_pw: 'جدار البوت', gx_zg: 'غاما صفرية' }
  };
  var S = P.STR = P.STR || {};
  Object.keys(STR).forEach(function (l) { S[l] = S[l] || {}; Object.keys(STR[l]).forEach(function (k) { S[l][k] = STR[l][k]; }); });
  function T(k) { var l = (document.documentElement.lang || 'en').split('-')[0]; return P.tr ? P.tr(l, k) : (STR.en[k] || k); }

  var DB = 'https://www.deribit.com/api/v2/public/get_book_summary_by_currency?kind=option&currency=', YEAR = 365 * 86400000;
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
  function levels(rows, now) {
    var o = [], idx = null;
    (rows || []).forEach(function (x) {
      var n = parse(x && x.instrument_name); if (!n || n.ts <= now) return;
      if (idx == null && x.estimated_delivery_price > 0) idx = x.estimated_delivery_price;
      if (x.open_interest > 0 && x.mark_iv > 0 && x.underlying_price > 0) o.push({ k: n.k, c: n.c, ts: n.ts, oi: x.open_interest, iv: x.mark_iv, F: x.underlying_price });
    });
    if (!(idx > 0) || !o.length) return null;
    var at = function (Px, per) {
      var tot = 0, r = Px / idx;
      for (var i = 0; i < o.length; i++) {
        var q = o[i], F = q.F * r, g = gamma(F, q.k, (q.ts - now) / YEAR, q.iv) * q.oi * F * F * 0.01 * (q.c ? 1 : -1);
        tot += g; if (per) { var s = per[q.k] || (per[q.k] = { k: q.k, c: 0, p: 0 }); if (q.c) s.c += g; else s.p += g; }
      }
      return tot;
    };
    var per = {}; at(idx, per);
    var cw = null, pw = null; Object.keys(per).forEach(function (k) { var s = per[k]; if (!cw || s.c > cw.c) cw = s; if (!pw || s.p < pw.p) pw = s; });
    var flip = null, prev = null;
    for (var j = -80; j <= 80; j++) {
      var Px = idx * (1 + j * 0.0025), v = at(Px);
      if (prev && (prev.v < 0) !== (v < 0)) { var z = prev.P + (Px - prev.P) * (0 - prev.v) / (v - prev.v); if (flip == null || Math.abs(z - idx) < Math.abs(flip - idx)) flip = z; }
      prev = { P: Px, v: v };
    }
    return { cw: cw && cw.c > 0 ? cw.k : null, pw: pw && pw.p < 0 ? pw.k : null, zg: flip };
  }

  function coinOf(sym) { var m = /^(BTC|ETH)(?:_PERP|_BS)?$/.exec(sym || ''); return m ? m[1] : null; }
  function on(cell) { return !!(cell && cell.cfg && Array.isArray(cell.cfg.inds) && cell.cfg.inds.some(function (x) { return x.id === 'gex' && !x.off; })); }
  var C = {}, seen = [];
  function tick() {
    var now = Date.now(), want = {};
    seen = seen.filter(function (cell) { return cell.el && document.body.contains(cell.el); });
    seen.forEach(function (cell) { var c = coinOf(cell.cfg.sym); if (c && on(cell)) (want[c] = want[c] || []).push(cell); });
    Object.keys(C).forEach(function (c) { if (!want[c]) delete C[c]; });
    if (document.hidden) return;
    Object.keys(want).forEach(function (c) {
      var R = C[c] = C[c] || { L: null, due: 0 }; R.cells = want[c];
      if (now < R.due) return; R.due = now + (P.saver ? 900 : 300) * 1000;
      var ac = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ac) ac.abort(); }, 30000);
      fetch(DB + c, Object.assign({ cache: 'no-store' }, ac ? { signal: ac.signal } : {})).then(function (r) { clearTimeout(to); return r.ok ? r.json() : null; }, function () { clearTimeout(to); return null; }).then(function (j) {
        if (C[c] !== R) return;
        if (!j || !Array.isArray(j.result)) { R.due = Date.now() + 60000; return; }    /* not reachable: ask again in a minute */
        R.L = levels(j.result, Date.now());
        R.cells.forEach(function (cell) { if (cell.ovl && cell.ovl.update) cell.ovl.update(); });
      });
    });
  }
  setInterval(tick, 1000);

  /* drawn like the large orders: a line across the chart; its label sits at the right end, inside the plot, so the large-order labels on the left stay clear */
  (P.ovHooks = P.ovHooks || []).push(function (ctx, W, H, cell) {
    if (seen.indexOf(cell) < 0) seen.push(cell);
    if (!on(cell) || cell.blind || !cell.main) return;
    var c = coinOf(cell.cfg.sym), R = c && C[c], L = R && R.L; if (!L) return;
    var rtl = document.documentElement.dir === 'rtl', used = [];
    ctx.save(); ctx.font = '600 11px Vazirmatn, Tahoma, sans-serif'; ctx.textBaseline = 'middle';
    [['cw', '8,153,129', [], 2], ['pw', '242,54,69', [], 2], ['zg', '178,181,190', [3, 3], 1]].forEach(function (z) {
      var p = L[z[0]]; if (!(p > 0)) return;
      var y = cell.main.priceToCoordinate(p); if (y == null || y < 0 || y > H) return;
      y = Math.round(y) + 0.5; ctx.setLineDash(z[2]); ctx.lineWidth = z[3]; ctx.strokeStyle = 'rgba(' + z[1] + ',0.8)';
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); ctx.setLineDash([]);
      var ly = y; while (used.some(function (u) { return Math.abs(u - ly) < 18; })) ly += 18; used.push(ly);
      var txt = T('gx_' + z[0]) + ' · GEX', tw = ctx.measureText(txt).width + 10;
      var lx = W - tw - 8;   /* on the right end, so they never cover the large-order labels on the left */
      ctx.fillStyle = 'rgba(' + z[1] + ',0.92)'; ctx.fillRect(lx, ly - 9, tw, 18); ctx.fillStyle = '#ffffff';
      ctx.direction = rtl ? 'rtl' : 'ltr'; ctx.textAlign = rtl ? 'right' : 'left'; ctx.fillText(txt, rtl ? lx + tw - 5 : lx + 5, ly + 0.5); ctx.direction = 'ltr'; ctx.textAlign = 'left';
    });
    ctx.restore();
  });
  P.lwGex = { state: function () { return C; }, levels: levels, coinOf: coinOf };   /* for the tests */
})();
