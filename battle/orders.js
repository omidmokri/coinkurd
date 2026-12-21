/* entekhab.net — «نبرد من» · large orders on five more exchanges
   Author: Omid Dabbaghchi Mokri.
   The field's own armies are the Binance order book. This file adds the large orders on Binance futures, Bybit, OKX,
   Hyperliquid and Coinbase (crypto markets only; nothing else trades there), follows each one (new, still standing,
   cancelled, reached by the price), reads the large trades and sweeps on Binance futures and Bybit, and hands every one
   of those events to a unit that already exists on the field. Free public data, read in this browser; no keys, no server.
   Loaded before battle.js for its strings; everything else starts after the page has booted. */
'use strict';
(function () {
  const F = {
    fa: { xwallB: 'سفارش خرید بزرگ', xwallA: 'سفارش فروش بزرگ', xfort: 'سفارش بزرگ پابرجا', xwallPulled: 'سفارش بزرگ برداشته شد', xwallHit: 'قیمت به سفارش بزرگ رسید', xfBuy: 'خرید بزرگ فیوچرز', xfSell: 'فروش بزرگ فیوچرز', xswBuy: 'جاروی خرید فیوچرز', xswSell: 'جاروی فروش فیوچرز' },
    ckb: { xwallB: 'داواکاریی کڕینی گەورە', xwallA: 'داواکاریی فرۆشتنی گەورە', xfort: 'داواکاریی گەورە چەسپاوە', xwallPulled: 'داواکاریی گەورە هەڵگیرا', xwallHit: 'نرخ گەیشتە داواکاریی گەورە', xfBuy: 'کڕینی گەورەی فیوچەرز', xfSell: 'فرۆشتنی گەورەی فیوچەرز', xswBuy: 'گەسکی کڕینی فیوچەرز', xswSell: 'گەسکی فرۆشتنی فیوچەرز' },
    en: { xwallB: 'Large buy order', xwallA: 'Large sell order', xfort: 'Large order holding', xwallPulled: 'Large order pulled', xwallHit: 'Price reached a large order', xfBuy: 'Large futures buy', xfSell: 'Large futures sell', xswBuy: 'Futures buy sweep', xswSell: 'Futures sell sweep' }
  };
  const G = {
    fa: {
      h2x: 'سفارش‌های بزرگ پنج صرافی دیگر',
      px: '<p>میدان خودش اوردربوک بایننس است. در بازارهای ارز دیجیتال، سفارش‌های بزرگ فیوچرز بایننس، بای‌بیت، OKX، هایپرلیکوئید و کوین‌بیس هم دنبال می‌شوند (جدید، پابرجا، برداشته‌شده، رسیدن قیمت) و هر کدام به یکی از ادوات میدان سپرده می‌شود. «یک دیوار» یعنی سفارشی به اندازهٔ ۱۸ سرباز. نام صرافی کنار هر رویداد نوشته می‌شود.</p><ul>' +
        '<li><b>سفارش بزرگ تازه</b> (خرید برای گاوها، فروش برای خرس‌ها): <b>کامیون‌های تدارکات</b> آن را تا قیمتش می‌برند و حلقهٔ نشانه با نام صرافی و مبلغ روی زمین می‌نشیند. از ۳ دیوار به بالا <b>فرماندهٔ دسته</b> با بی‌سیم خبر می‌دهد و <b>ماهواره</b> روی آن عبور می‌کند؛ از ۱۰ دیوار به بالا <b>جت گشت</b> از ناو بلند می‌شود.</li>' +
        '<li><b>سفارشی که ۲ دقیقه بماند</b> و دست‌کم ۳۶ سرباز باشد: بی‌سیم «استحکامات برپا شد» و <b>ربات‌های انسان‌نما و سگ‌های رباتیک</b> پشت همان خط نگهبانی می‌دهند. (کیسه‌شن، خط مانع و سنگر بتنی برای دیوارهای خود بایننس ساخته می‌شوند.)</li>' +
        '<li><b>برداشته‌شدن سفارش</b> پیش از رسیدن قیمت: شیپور عقب‌نشینی و <b>رادار ساحلی</b> با حلقهٔ نشانه جای خالی را علامت می‌زند.</li>' +
        '<li><b>رسیدن قیمت به سفارش</b>: طرفی که قیمت را آن‌جا برده به همان خط حمله می‌کند، به اندازهٔ سفارش: تا ۱٫۵ دیوار <b>پهپاد انتحاری</b>، تا ۲٫۵ <b>توپخانه</b>، تا ۴ <b>کامیون‌های راکت‌انداز</b>، تا ۷ <b>بالگردها</b> از عرشهٔ ناو، تا ۱۲ <b>جت‌های ناو هواپیمابر</b> با <b>موشک کروز</b> ناوشکن، تا ۲۰ <b>موشک بالستیک</b> و <b>زیردریایی</b> (که <b>آتشبار پدافند ساحلی</b> و <b>ناوچه</b> بخشی را می‌زنند)، و بالاتر <b>بمب‌افکن</b>.</li>' +
        '<li><b>معامله‌های بزرگ فیوچرز</b> بایننس و بای‌بیت با همان نردبان معامله‌های اسپات شلیک می‌شوند: تا ۵۰ هزار دلار <b>تفنگدار و تیربارچی</b>، ۵۰ تا ۱۰۰ هزار <b>ضدتانک</b>، ۱۰۰ تا ۲۵۰ هزار توپ <b>تانک یا نفربر</b>، ۲۵۰ تا ۵۰۰ هزار <b>توپخانه</b>، ۵۰۰ هزار تا ۱ میلیون <b>ناوچه</b>، و از ۱ میلیون <b>ناوشکن</b> همراه <b>قایق گشتی</b>.</li>' +
        '<li><b>جاروی فیوچرز</b> (یک سفارش بازار که دست‌کم ۴ سطح و ۱۰۰ هزار دلار را بخورد): <b>تیم واکنش سریع ربات‌ها</b> بیرون می‌رود.</li></ul>'
    },
    ckb: {
      h2x: 'داواکارییە گەورەکانی پێنج ئاڵوگۆڕی تر',
      px: '<p>مەیدانەکە خۆی دەفتەری داواکاریی بایننسە. لە بازاڕەکانی دراوی دیجیتاڵدا، داواکارییە گەورەکانی فیوچەرزی بایننس، بایبیت، OKX، هایپەرلیکویید و کۆینبەیس-یش بەدوادا دەچن (نوێ، چەسپاو، هەڵگیراو، گەیشتنی نرخ) و هەر یەکەیان دەدرێتە یەکێک لە کەرەستەکانی مەیدان. «دیوارێک» واتە داواکارییەک بە ئەندازەی ١٨ سەرباز. ناوی ئاڵوگۆڕەکە لە تەنیشت هەر ڕووداوێک دەنووسرێت.</p><ul>' +
        '<li><b>داواکاریی گەورەی نوێ</b> (کڕین بۆ گاکان، فرۆشتن بۆ ورچەکان): <b>بارهەڵگرەکانی پێداویستی</b> دەیبەنە سەر نرخەکەی و ئەڵقەیەکی نیشانە بە ناوی ئاڵوگۆڕ و بڕەکەی لەسەر زەوی دادەنرێت. لە ٣ دیوار بەرەوسەر <b>فەرماندەی دەستە</b> بە بێسیم ڕادەگەیەنێت و <b>مانگی دەستکرد</b> بەسەریدا تێدەپەڕێت؛ لە ١٠ دیوار بەرەوسەر <b>فڕۆکەی پاسەوانی</b> لە کەشتییەکە هەڵدەستێت.</li>' +
        '<li><b>داواکارییەک کە ٢ خولەک بمێنێتەوە</b> و لانیکەم ٣٦ سەرباز بێت: بێسیم «سەنگەر دروست کرا» و <b>ڕۆبۆتە مرۆڤئاساکان و سەگە ڕۆبۆتییەکان</b> لە پشت هەمان هێڵ پاسەوانی دەکەن. (کیسەی خۆڵ، هێڵی بەربەست و سەنگەری کۆنکریت بۆ دیوارەکانی خودی بایننس دروست دەکرێن.)</li>' +
        '<li><b>هەڵگرتنی داواکاری</b> پێش گەیشتنی نرخ: شمشاڵی پاشەکشە و <b>ڕاداری کەنار</b> بە ئەڵقەی نیشانە شوێنە بەتاڵەکە دیاری دەکات.</li>' +
        '<li><b>گەیشتنی نرخ بە داواکاری</b>: ئەو لایەنەی نرخەکەی بردۆتە ئەوێ هێرش دەکاتە سەر هەمان هێڵ، بە ئەندازەی داواکارییەکە: تا ١٫٥ دیوار <b>درۆنی خۆکوژ</b>، تا ٢٫٥ <b>تۆپخانە</b>، تا ٤ <b>بارهەڵگری ڕۆکێتهاوێژ</b>، تا ٧ <b>هەلیکۆپتەرەکان</b> لە سەر کەشتییەکە، تا ١٢ <b>فڕۆکەکانی کەشتیی فڕۆکەهەڵگر</b> لەگەڵ <b>مووشەکی کرووز</b>ی کەشتیی شەڕکەر، تا ٢٠ <b>مووشەکی بالیستی</b> و <b>ژێردەریایی</b> (کە <b>تۆپخانەی بەرگریی ئاسمانیی کەنار</b> و <b>فریگەیت</b> هەندێکیان دەخەنە خوارەوە)، و زیاتر <b>بۆمبهاوێژ</b>.</li>' +
        '<li><b>مامەڵە گەورەکانی فیوچەرز</b>ی بایننس و بایبیت بە هەمان پەیژەی مامەڵەکانی سپۆت تەقە دەکەن: تا ٥٠ هەزار دۆلار <b>تفەنگچی و دۆشکەچی</b>، ٥٠ تا ١٠٠ هەزار <b>دژەتانک</b>، ١٠٠ تا ٢٥٠ هەزار تۆپی <b>تانک یان زرێپۆش</b>، ٢٥٠ تا ٥٠٠ هەزار <b>تۆپخانە</b>، ٥٠٠ هەزار تا ١ ملیۆن <b>فریگەیت</b>، و لە ١ ملیۆنەوە <b>کەشتیی شەڕکەر</b> لەگەڵ <b>بەلەمی پاسەوانی</b>.</li>' +
        '<li><b>گەسکی فیوچەرز</b> (داواکارییەکی بازاڕ کە لانیکەم ٤ ئاست و ١٠٠ هەزار دۆلار بخوات): <b>تیمی کاردانەوەی خێرای ڕۆبۆتەکان</b> دەچێتە دەرەوە.</li></ul>'
    },
    en: {
      h2x: 'Large orders on five more exchanges',
      px: '<p>The field itself is the Binance order book. In crypto markets the large orders on Binance futures, Bybit, OKX, Hyperliquid and Coinbase are followed too (new, holding, pulled, reached by the price), and each event goes to one of the field’s units. “One wall” means an order worth 18 soldiers. The exchange is named beside every event.</p><ul>' +
        '<li><b>A new large order</b> (buys for the bulls, sells for the bears): the <b>supply lorries</b> carry it to its price and a marker ring with the exchange and amount is set on the ground. From 3 walls up the <b>squad leader</b> reports it by radio and the <b>satellite</b> passes over it; from 10 walls up a <b>patrol jet</b> leaves the carrier.</li>' +
        '<li><b>An order that holds for 2 minutes</b> and is worth at least 36 soldiers: the radio calls the fortification and the <b>humanoid robots and robot dogs</b> stand guard behind that line. (Sandbags, barrier lines and concrete bunkers are built for Binance’s own walls.)</li>' +
        '<li><b>An order pulled</b> before the price got there: the retreat is sounded and the <b>coastal radar</b> marks the empty spot with a ring.</li>' +
        '<li><b>The price reaches an order</b>: the side that pushed the price there attacks that line, by the order’s size: up to 1.5 walls a <b>one-way attack drone</b>, up to 2.5 the <b>artillery</b>, up to 4 the <b>rocket trucks</b>, up to 7 <b>helicopters</b> off the carrier’s deck, up to 12 the <b>carrier jets</b> with the destroyer’s <b>cruise missiles</b>, up to 20 <b>ballistic missiles</b> and the <b>submarine</b> (the <b>coastal air-defence battery</b> and the <b>frigate</b> shoot some down), and above that the <b>bomber</b>.</li>' +
        '<li><b>Large futures trades</b> on Binance and Bybit fire on the same ladder as spot trades: up to $50k <b>riflemen and machine-gunners</b>, $50k–100k an <b>anti-tank</b> gunner, $100k–250k a <b>tank or IFV</b> gun, $250k–500k the <b>artillery</b>, $500k–1M the <b>frigate</b>, and from $1M the <b>destroyer</b> with the <b>patrol boat</b>.</li>' +
        '<li><b>A futures sweep</b> (one market order that eats at least 4 levels and $100k): the <b>robot quick-reaction team</b> goes out.</li></ul>'
    }
  };
  /* the guide's "life on the front" line called the lorries, the radar and the patrol jet scenery only; now they also carry these events */
  const LIFE = {
    fa: ['فقط فضای جبهه‌اند و معنی بازاری ندارند؛ هیچ‌کدام شلیک نمی‌کنند.', 'در حالت عادی فقط فضای جبهه‌اند و شلیک نمی‌کنند؛ وقتی سفارش بزرگی در صرافی‌های دیگر پیدا یا برداشته می‌شود، همین‌ها خبرش را می‌آورند (بخش پایین‌تر).'],
    ckb: ['تەنها کەشی بەرەکەن و واتای بازاڕییان نییە؛ هیچیان تەقە ناکەن.', 'لە بارودۆخی ئاساییدا تەنها کەشی بەرەکەن و تەقە ناکەن؛ کاتێک داواکارییەکی گەورە لە ئاڵوگۆڕەکانی تر دەردەکەوێت یان هەڵدەگیرێت، هەر ئەمانە هەواڵەکەی دەهێنن (بەشی خوارەوە).'],
    en: ['are atmosphere only and stand for nothing in the market; none of them fires.', 'are atmosphere and never fire; when a large order appears or is pulled on another exchange, these are the ones that bring the news (see below).']
  };
  for (const l of ['fa', 'ckb', 'en']) { if (typeof I === 'undefined' || !I[l]) continue; Object.assign(I[l], G[l]); if (I[l].f) Object.assign(I[l].f, F[l]);
    if (typeof I[l].pa === 'string') I[l].pa = I[l].pa.replace(LIFE[l][0], LIFE[l][1]); }

  /* ---------------- venues: each reads one book and returns [[price, qty], ...] for bids and asks ---------------- */
  const J = (u, o) => fetch(u, Object.assign({ cache: 'no-store' }, o)).then(r => r.ok ? r.json() : null).catch(() => null);
  const pairs = a => (a || []).map(x => [+x[0], +x[1]]);
  const VEN = {
    bnf: { n: 'Binance Futures', ms: 8000, get: m => J(`https://fapi.binance.com/fapi/v1/depth?symbol=${m.x}USDT&limit=1000`).then(d => d && d.bids ? { b: pairs(d.bids), a: pairs(d.asks) } : null) },
    byf: { n: 'Bybit', ms: 8000, get: m => J(`https://api.bybit.com/v5/market/orderbook?category=linear&symbol=${m.x}USDT&limit=500`).then(d => d && d.result && d.result.b ? { b: pairs(d.result.b), a: pairs(d.result.a) } : null) },
    okx: { n: 'OKX', ms: 9000, get: m => J(`https://www.okx.com/api/v5/market/books?instId=${m.x}-USDT&sz=400`).then(d => d && d.data && d.data[0] ? { b: pairs(d.data[0].bids), a: pairs(d.data[0].asks) } : null) },
    hl: { n: 'Hyperliquid', ms: 9000, get: m => J('https://api.hyperliquid.xyz/info', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'l2Book', coin: m.x }) }).then(d => d && d.levels ? { b: d.levels[0].map(x => [+x.px, +x.sz]), a: d.levels[1].map(x => [+x.px, +x.sz]) } : null) },
    cb: { n: 'Coinbase', ms: 120000, big: true, get: m => J(`https://api.exchange.coinbase.com/products/${m.x}-USD/book?level=2`).then(d => d && d.bids ? { b: pairs(d.bids), a: pairs(d.asks) } : null) }
  };
  const st = { mk: null, gen: 0, W: {}, timers: [], ws: [], fq: [], sw: {}, cd: {}, stand: {} };
  const live = () => typeof L !== 'undefined' && typeof VIEW !== 'undefined' && VIEW === L && L.round && L.UN;
  const wallUsd = () => Math.max(2e5, L.UN * UK.wall);
  const fx = () => typeof R3 !== 'undefined' && R3 && PREF.layers.fx;
  const E5 = () => window.GFX5 && WORLD.env5 ? GFX5 : null;
  const cool = (k, ms) => { const t = Date.now(); if (t - (st.cd[k] || 0) < ms) return false; st.cd[k] = t; return true; };
  const zl = () => (Math.random() * 56 - 28);

  /* ---------------- book scan and tracking: buckets as wide as the field's own (step / 5) ---------------- */
  function scan(v, B) {
    const r = L.round, bw = L.step / 5, lo = r.low - r.R * .3, hi = r.high + r.R * .3, out = [];
    for (const sd of ['b', 'a']) { const m = new Map(); for (const [p, q] of B[sd]) { if (p < lo || p > hi) continue; const k = Math.floor(p / bw), u = p * q, o = m.get(k); if (o) o.usd += u; else m.set(k, { k, p: (k + .5) * bw, usd: u }); }
      for (const o of m.values()) out.push({ id: v + sd + o.k, v, sd, p: o.p, usd: o.usd }); }
    return out;
  }
  function track(v, B) {
    if (!live()) return; const tn = Date.now(), W = wallUsd(), now = {}, first = !st.W[v];
    for (const o of scan(v, B)) if (o.usd >= W) now[o.id] = o;
    const prev = st.W[v] || {};
    for (const id in now) { const o = now[id], p = prev[id]; if (p) { o.t = p.t; o.fort = p.fort; o.max = Math.max(p.max, o.usd); } else { o.t = tn; o.max = o.usd; if (!first && Math.abs(X(o.p)) < XMAX) onNew(o); } }
    for (const id in now) { const o = now[id]; if (!o.fort && tn - o.t >= 120000 && o.usd >= L.UN * UK.fort) { o.fort = true; onFort(o); } }
    for (const id in prev) if (!now[id]) { const o = prev[id]; if (tn - o.t < 1500 || Math.abs(X(o.p)) >= XMAX) continue; const bw = L.step / 5, px = L.price;
      const hit = o.sd === 'b' ? px <= o.p + bw : px >= o.p - bw; hit ? onHit(o) : onPull(o); }
    st.W[v] = now;
  }
  const sideOf = o => o.sd === 'b' ? 'bull' : 'bear';
  const ev = (k, o, extra) => evt(L, Object.assign({ k, usd: o.usd, p: o.p, src: VEN[o.v] ? VEN[o.v].n : o.v, side: o.sd === 'b' ? 'buy' : 'sell' }, extra || {}));
  function mark(o, col) { const E = E5(); if (E && fx()) E.mark(X(o.p), zl() * .5, col, `${VEN[o.v].n} ${fmtU(o.usd)}`); }

  function onNew(o) {
    ev(o.sd === 'b' ? 'xwallB' : 'xwallA', o); if (!fx()) return; const sd = sideOf(o), x = X(o.p), r = o.usd / wallUsd();
    if (cool('cv' + sd, 2500)) ARMY.convoy(sd, x);                                         // supply lorries
    if (cool('mk', 1200)) mark(o, o.sd === 'b' ? 0x4ade80 : 0xf87171);
    if (r >= 3 && cool('ld' + sd, 8000)) { if (window.GFX4 && GFX4.relay) GFX4.relay(sd); HUD.radio('hold'); }   // the squad leader's radio
    const E = E5(); if (r >= 3 && E && cool('sat', 180000)) E.scan(sd, [{ x, z: 0, col: o.sd === 'b' ? 0x4ade80 : 0xf87171, txt: fmtU(o.usd) }]);   // a satellite pass
    if (r >= 10 && window.GFX6 && GFX6.patrol && cool('pj' + sd, 60000)) GFX6.patrol(sd);   // a patrol jet off the carrier
  }
  function onFort(o) {
    ev('xfort', o); if (!fx()) return; const sd = sideOf(o);
    if (cool('ft', 6000)) { HUD.radio('wall'); AUDIO.play('build', { x: X(o.p), z: 0, vol: .5 }); }
    const R = window.GFX6 && GFX6.RB, S6 = R && R.ready && R.sides && R.sides[sd];                // robots and dogs on guard behind that line
    if (S6 && S6.state !== 'out' && PREF.layers.units && cool('rb' + sd, 90000)) { const t = vt(); S6.last = t; R.deploy(S6, Math.max(-XMAX + 3, Math.min(XMAX - 3, X(o.p) + S6.dir * 8.5)), Math.random() * 30 - 15, t); }
  }
  function onPull(o) {
    ev('xwallPulled', o); if (!fx()) return;
    if (cool('pl', 3000)) AUDIO.play('retreat', { x: X(o.p), z: 0, vol: .5 });
    if (cool('rd', 2500)) mark(o, 0x94a3b8);                                                // the coastal radar marks the empty spot
  }
  /* the side that pushed the price into the order attacks that line; the heavier the order, the heavier the weapon */
  function onHit(o) {
    ev('xwallHit', o); if (!fx()) return;
    const att = o.sd === 'b' ? 'bear' : 'bull', tx = Math.max(-70, Math.min(70, X(o.p))), tz = zl(), r = o.usd / wallUsd(), E = E5(), A4 = window.GFX4 && GFX4.air && GFX4.air.ready ? GFX4.air : null;
    const tier = r < 1.5 ? 0 : r < 2.5 ? 1 : r < 4 ? 2 : r < 7 ? 3 : r < 12 ? 4 : r < 20 ? 5 : 6;
    if (!cool('hit' + tier, [1500, 3000, 4000, 8000, 15000, 30000, 90000][tier])) return;
    if (tier === 0) { if (!(E && E.fpv(att, tx, tz))) FX.explode(tx, tz, .7, 0xffc070); return; }
    if (tier === 1) { ARMY.gunFire(att, tx, tz, o.usd); return; }
    if (tier === 2) { ARMY.rocketFire(att, tx, tz, o.usd); return; }
    HUD.radio('incoming');
    if (tier === 3) { FX.heli(att, tx, tz, o.usd); return; }
    if (tier === 4) { const E6 = window.GFX6 && E && GFX6.cv && GFX6.cv[att] ? GFX6 : null; if (!(E6 && E6.sortie(att, tx, tz, 2, o.usd))) { if (A4) A4.formation(att, tx, tz, 2, o.usd, 0); else FX.jet(att, tx, tz, o.usd); }
      if (E && E.naval.cruise(att, tx, tz, 2)) HUD.radio('cruise'); return; }
    if (tier === 5) { if (A4) A4.ballistic(att, tx, tz, 2, o.usd); if (E) E.naval.sub(att, tx, tz, 1, o.usd); HUD.radio('missile'); return; }
    FX.bomber(att, tx, tz, o.usd);
  }

  /* ---------------- large futures trades and sweeps (Binance futures aggTrade, Bybit publicTrade) ---------------- */
  function trade(v, p, q, sell, T) {
    if (!live()) return; const usd = p * q, sd = sell ? 'sell' : 'buy';
    const w = st.sw[v]; if (w && w.sell === sell && T - w.T <= 40) { w.usd += usd; w.T = T; if (p !== w.p) { w.n++; w.p = p; } } else { sweep(v); st.sw[v] = { sell, T, usd, n: 1, p }; }
    if (usd < 2e4) return;
    if (usd >= 1e5) evt(L, { k: sell ? 'xfSell' : 'xfBuy', usd, p, src: VEN[v].n, side: sd });
    if (!fx() || st.fq.length > 12) return; st.fq.push([sd, usd, p]);
  }
  function sweep(v) { const w = st.sw[v]; st.sw[v] = null; if (!w || w.n < 4 || w.usd < 1e5) return; evt(L, { k: w.sell ? 'xswSell' : 'xswBuy', usd: w.usd, p: w.p, n: w.n, src: VEN[v].n, side: w.sell ? 'sell' : 'buy' });
    if (fx() && PREF.layers.units && window.GFX6 && cool('sw', 4000)) { const sd = w.sell ? 'bear' : 'bull'; if (GFX6.RB.sweep(sd, X(w.p), w.usd, w.n)) HUD.radio('robots'); } }
  function drain() {   /* at most three shots a second, so a busy tape never weighs on the frame */
    for (let i = 0; i < 3 && st.fq.length; i++) { const [sd, usd, p] = st.fq.shift(); if (!live() || !fx()) continue;
      if (usd >= 1e6) { const E = E5(), sh = sd === 'buy' ? 'bull' : 'bear'; if (E && cool('dd', 6000) && E.naval.fire(sh, Math.max(-72, Math.min(72, X(p))), zl(), usd, 2)) continue; }
      FX.trade(sd, usd, p); }
    for (const v in st.sw) { const w = st.sw[v]; if (w && Date.now() - w.at > 400) sweep(v); }
  }
  function ws(url, sub, on) {
    let s, dead = false, back = 2000; const g = st.gen;
    const open = () => { if (dead || g !== st.gen) return; try { s = new WebSocket(url); } catch (e) { return; }
      s.onopen = () => { back = 2000; if (sub) s.send(JSON.stringify(sub)); };
      s.onmessage = m => { try { on(JSON.parse(m.data)); } catch (e) { } };
      s.onclose = () => { if (!dead && g === st.gen) setTimeout(open, back = Math.min(back * 2, 60000)); }; };
    open(); const ping = setInterval(() => { if (s && s.readyState === 1 && url.includes('bybit')) s.send('{"op":"ping"}'); }, 20000);
    return { close() { dead = true; clearInterval(ping); try { s && s.close(); } catch (e) { } } };
  }

  /* ---------------- start / stop with the market ---------------- */
  function stop() { st.gen++; st.timers.forEach(clearTimeout); st.timers = []; st.ws.forEach(w => w.close()); st.ws = []; st.W = {}; st.fq = []; st.sw = {}; }
  function start(m) {
    stop(); st.mk = m; if (!m || !m.x) return; const g = st.gen;
    Object.keys(VEN).forEach((v, i) => { const V = VEN[v]; if (V.big && innerWidth < 700) return;
      const loop = async () => { if (g !== st.gen) return; if (!document.hidden && live()) { const B = await V.get(m); if (g !== st.gen) return; if (B) { for (const sd of ['b', 'a']) for (const x of B[sd]) if (!(x[0] > 0 && x[1] >= 0)) x[1] = 0; track(v, B); } }
        st.timers.push(setTimeout(loop, V.ms)); };
      st.timers.push(setTimeout(loop, 1500 + i * 1300)); });
    st.ws.push(ws(`wss://fstream.binance.com/ws/${m.x.toLowerCase()}usdt@aggTrade`, null, d => { if (d && d.e === 'aggTrade') { trade('bnf', +d.p, +d.q, !!d.m, d.T); if (st.sw.bnf) st.sw.bnf.at = Date.now(); } }));
    st.ws.push(ws('wss://stream.bybit.com/v5/public/linear', { op: 'subscribe', args: [`publicTrade.${m.x}USDT`] }, d => { if (d && d.data && /^publicTrade/.test(d.topic || '')) for (const t of d.data) { trade('byf', +t.p, +t.v, t.S === 'Sell', +t.T); if (st.sw.byf) st.sw.byf.at = Date.now(); } }));
  }
  function boot() {
    if (typeof MKT === 'undefined' || typeof L === 'undefined') { setTimeout(boot, 1000); return; }
    if (typeof T === 'function') document.querySelectorAll('[data-t="pa"],[data-t="h2x"],[data-t="px"]').forEach(e => { const v = T(e.dataset.t); if (v) e.innerHTML = v; });   /* the page wrote its texts before these were added */
    setInterval(() => { if (MKT !== st.mk) start(MKT); }, 1000);
    setInterval(drain, 333);
    window.EKXO = { state: () => ({ mk: st.mk && st.mk.k, W: st.W, cd: st.cd }), track, trade };   /* for the tests */
  }
  if (document.readyState === 'complete') boot(); else addEventListener('load', boot);
})();
