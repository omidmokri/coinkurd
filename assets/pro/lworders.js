/* entekhab.net/market — «سفارش‌های بزرگ»: the large resting orders of six exchanges as lines on the price chart.
   Author: Omid Dabbaghchi Mokri.
   A layer in the Indicators dialog (the «Entekhab» tab), off until it is added, as on /liquidity/: the public order books of
   Binance spot and futures, Bybit futures, OKX spot, Hyperliquid and Coinbase, read by this browser while a chart with the
   layer is open (every 10 seconds, Coinbase every 60, everything every 30 with Data Saver on). A price level within 10 % of
   the price whose orders are worth at least the coin's size (Bitcoin $1M, Ether $500K, others $100K) is drawn as a dashed
   line with its exchange and size; the biggest eight on each side are kept so the chart stays readable.
   Crypto markets only (a coin, its perpetual or its Bitstamp market); nothing is drawn anywhere else. */
(function () {
  'use strict';
  var P = window.PRO; if (!P) return;
  var STR = {
    en: { ly_walls: 'Large orders (6 exchanges)', ind_walls: 'Resting orders of $1M+ on Bitcoin ($500K Ether, $100K others) in the public books of Binance, Bybit, OKX, Hyperliquid and Coinbase, as lines. Crypto only.' },
    fa: { ly_walls: 'سفارش‌های بزرگ (۶ صرافی)', ind_walls: 'سفارش‌های منتظرِ ۱ میلیون دلار به بالا در بیت‌کوین (اتریوم ۵۰۰ هزار، بقیه ۱۰۰ هزار) در دفتر سفارش بایننس، بای‌بیت، OKX، هایپرلیکوئید و کوین‌بیس، به شکل خط. فقط ارز دیجیتال.' },
    ckb: { ly_walls: 'داواکارییە گەورەکان (٦ ئاڵوگۆڕ)', ind_walls: 'داواکارییە چاوەڕوانەکانی ١ ملیۆن دۆلار بەرەوسەر لە بیتکۆین (ئیتەریۆم ٥٠٠ هەزار، ئەوانی تر ١٠٠ هەزار) لە دەفتەری داواکاریی بایننس، بایبیت، OKX، هایپەرلیکویید و کۆینبەیس، وەک هێڵ. تەنها دراوی دیجیتاڵ.' },
    ar: { ly_walls: 'الأوامر الكبيرة (٦ منصات)', ind_walls: 'أوامر منتظرة بقيمة مليون دولار فأكثر على بيتكوين (٥٠٠ ألف للإيثر، ١٠٠ ألف لغيرهما) في دفاتر بينانس وبايبت وOKX وهايبرليكويد وكوينبيس، كخطوط. للعملات الرقمية فقط.' }
  };
  var S = P.STR = P.STR || {};
  Object.keys(STR).forEach(function (l) { S[l] = S[l] || {}; Object.keys(STR[l]).forEach(function (k) { S[l][k] = STR[l][k]; }); });

  var SH = { bns: 'Binance S', bnf: 'Binance F', byf: 'Bybit F', okx: 'OKX', hl: 'Hyperliquid', cb: 'Coinbase' };
  function J(u, o) {
    var c = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (c) c.abort(); }, 12000);
    return fetch(u, Object.assign({ cache: 'no-store' }, o || {}, c ? { signal: c.signal } : {})).then(function (r) { clearTimeout(t); return r.ok ? r.json() : null; }, function () { clearTimeout(t); return null; });
  }
  function rows(a) { var o = []; (a || []).forEach(function (r) { var p = +r[0], q = +r[1]; if (p > 0 && q > 0) o.push([p, q]); }); return o; }
  var VEN = {
    bns: { every: 10, read: function (c) { return J('https://data-api.binance.vision/api/v3/depth?symbol=' + c + 'USDT&limit=1000').then(function (j) { return j && j.bids ? { b: rows(j.bids), a: rows(j.asks) } : null; }); } },
    bnf: { every: 10, read: function (c) { return J('https://fapi.binance.com/fapi/v1/depth?symbol=' + c + 'USDT&limit=1000').then(function (j) { return j && j.bids ? { b: rows(j.bids), a: rows(j.asks) } : null; }); } },
    byf: { every: 10, read: function (c) { return J('https://api.bybit.com/v5/market/orderbook?category=linear&symbol=' + c + 'USDT&limit=500').then(function (j) { var r = j && j.retCode === 0 && j.result; return r && r.b ? { b: rows(r.b), a: rows(r.a) } : null; }); } },
    okx: { every: 10, read: function (c) { return J('https://www.okx.com/api/v5/market/books?instId=' + c + '-USDT&sz=400').then(function (j) { var r = j && j.code === '0' && j.data && j.data[0]; return r && r.bids ? { b: rows(r.bids), a: rows(r.asks) } : null; }); } },
    hl: { every: 10, read: function (c) { return J('https://api.hyperliquid.xyz/info', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'l2Book', coin: c }) }).then(function (j) { return j && j.levels && j.levels.length === 2 ? { b: j.levels[0].map(function (x) { return [+x.px, +x.sz]; }).filter(function (x) { return x[0] > 0 && x[1] > 0; }), a: j.levels[1].map(function (x) { return [+x.px, +x.sz]; }).filter(function (x) { return x[0] > 0 && x[1] > 0; }) } : null; }); } },
    cb: { every: 60, big: true, read: function (c) { return J('https://api.exchange.coinbase.com/products/' + c + '-USD/book?level=2').then(function (j) { return j && j.bids ? { b: rows(j.bids), a: rows(j.asks) } : null; }); } }
  };
  var VK = Object.keys(VEN);
  function minOf(c) { return c === 'BTC' ? 1e6 : c === 'ETH' ? 5e5 : 1e5; }
  /* the coin behind a chart's market: a coin, its perpetual or its Bitstamp market; nothing else (Iran, forex, gold indexes) */
  function coinOf(sym) { var m = /^([A-Z0-9]{2,12})(?:_PERP|_BS)?$/.exec(sym || ''); return m && !/^(?:IR|FX|GM|ST)$/.test(m[1]) ? m[1] : null; }
  function scan(B, min) {
    if (!B || !B.b.length || !B.a.length) return null;
    var bb = -Infinity, ba = Infinity; B.b.forEach(function (r) { if (r[0] > bb) bb = r[0]; }); B.a.forEach(function (r) { if (r[0] < ba) ba = r[0]; });
    var mid = (bb + ba) / 2, far = mid * 0.1, big = [];
    B.b.forEach(function (r) { var u = r[0] * r[1]; if (u >= min && mid - r[0] <= far) big.push({ s: 'b', p: r[0], u: u }); });
    B.a.forEach(function (r) { var u = r[0] * r[1]; if (u >= min && r[0] - mid <= far) big.push({ s: 'a', p: r[0], u: u }); });
    return big;
  }

  /* one record per coin: what each venue holds now, when each venue is next due, and the cells that show it */
  var C = {}, seen = [];
  function on(cell) { return !!(cell && cell.cfg && Array.isArray(cell.cfg.inds) && cell.cfg.inds.some(function (x) { return x.id === 'walls' && !x.off; })); }
  function tick() {
    var now = Date.now(), want = {};
    seen = seen.filter(function (cell) { return cell.el && document.body.contains(cell.el); });
    seen.forEach(function (cell) { var c = coinOf(cell.cfg.sym); if (c && on(cell)) (want[c] = want[c] || []).push(cell); });
    Object.keys(C).forEach(function (c) { if (!want[c]) delete C[c]; });
    if (document.hidden) return;
    Object.keys(want).forEach(function (c) {
      var R = C[c] = C[c] || { v: {}, due: {}, dead: {}, cells: [] }; R.cells = want[c];
      VK.forEach(function (v) {
        var V = VEN[v]; if (V.big && innerWidth < 700) return; if (R.dead[v] && now < R.dead[v]) return;
        if (now < (R.due[v] || 0)) return; R.due[v] = now + (P.saver ? 30 : V.every) * 1000;
        V.read(c).then(function (B) {
          if (C[c] !== R) return; var big = scan(B, minOf(c));
          if (!big) { R.v[v] = null; R.dead[v] = Date.now() + 6e5; }          /* not listed there (or not reachable): ask again in 10 minutes */
          else R.v[v] = big;
          R.cells.forEach(function (cell) { if (cell.ovl && cell.ovl.update) cell.ovl.update(); });
        });
      });
    });
  }
  setInterval(tick, 1000);

  function usd(u) { return '$' + (u >= 1e9 ? (u / 1e9).toFixed(2) + 'B' : u >= 1e6 ? (u / 1e6).toFixed(u >= 1e7 ? 1 : 2) + 'M' : Math.round(u / 1e3) + 'K'); }
  /* drawn under the alert lines: a dashed line across the chart, its label on the left (the price scale keeps the right edge) */
  (P.ovHooks = P.ovHooks || []).push(function (ctx, W, H, cell) {
    if (seen.indexOf(cell) < 0) seen.push(cell);
    if (!on(cell) || cell.blind || !cell.main) return;
    var c = coinOf(cell.cfg.sym), R = c && C[c]; if (!R) return;
    var all = []; VK.forEach(function (v) { (R.v[v] || []).forEach(function (o) { all.push({ v: v, s: o.s, p: o.p, u: o.u }); }); });
    var keep = [];
    ['b', 'a'].forEach(function (s) { keep = keep.concat(all.filter(function (o) { return o.s === s; }).sort(function (x, y) { return y.u - x.u; }).slice(0, 8)); });
    if (!keep.length) return;
    var top = keep.reduce(function (m, o) { return Math.max(m, o.u); }, 0), used = [];
    ctx.save(); ctx.font = '600 11px Vazirmatn, Tahoma, sans-serif'; ctx.textBaseline = 'middle';
    keep.sort(function (x, y) { return y.u - x.u; }).forEach(function (o) {
      var y = cell.main.priceToCoordinate(o.p); if (y == null || y < 0 || y > H) return;
      var col = o.s === 'b' ? '8,153,129' : '242,54,69', a = 0.45 + 0.5 * Math.min(1, o.u / top);
      ctx.setLineDash([6, 4]); ctx.lineWidth = o.u >= top * 0.6 ? 2 : 1; ctx.strokeStyle = 'rgba(' + col + ',' + a.toFixed(2) + ')';
      y = Math.round(y) + 0.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); ctx.setLineDash([]);
      if (used.some(function (u) { return Math.abs(u - y) < 15; })) return; used.push(y);   /* two labels never sit on each other; the bigger order keeps its label */
      var txt = usd(o.u) + ' · ' + SH[o.v], tw = ctx.measureText(txt).width + 10;
      ctx.fillStyle = 'rgba(' + col + ',0.92)'; ctx.fillRect(6, y - 9, tw, 18); ctx.fillStyle = '#ffffff'; ctx.fillText(txt, 11, y + 0.5);
    });
    ctx.restore();
  });
  P.lwOrders = { state: function () { return C; }, coinOf: coinOf };   /* for the tests */
})();
