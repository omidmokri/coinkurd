/* entekhab.net — the Observatory: bitcoin on public company balance sheets (/charts/treasuries/).
   scripts/treasury.py writes /data/obs/treasury.json from CoinGecko's public treasury list — the companies' own
   filings — with the price taken from the site's own market file, and keeps one reading a day so the page can draw
   how the holdings grew. Strategy (MSTR) leads the page because it holds more than anyone; every other listed
   company is in the table below it, which is the part a single-company tracker cannot show. */
(function () {
  'use strict';
  var OB = window.OB, T = OB.T, esc = OB.esc, $ = OB.$, d = document;
  var S = { sort: 'btc', q: '', only: '' };
  var V = { el: null, ts: null, D: null, seq: 0 };
  var TS = {
    fa: { sortby: 'مرتب‌سازی', lead: 'استراتژی', held: 'بیت‌کوین در خزانه', worth: 'ارزش امروز', paid: 'بهای تمام‌شده', avg: 'میانگین خرید', pl: 'سود/زیان باز',
      supply: 'از کل عرضهٔ بیت‌کوین', share: 'سهم از خزانهٔ شرکت‌ها', all: 'همهٔ شرکت‌ها', cos: 'شرکت', n: 'شرکت بورسی',
      tbl: 'خزانهٔ شرکت‌های بورسی', q: 'جستجوی شرکت…', col_c: 'شرکت', col_b: 'بیت‌کوین', col_v: 'ارزش', col_p: 'بهای تمام‌شده',
      col_pl: 'سود/زیان', col_s: 'سهم از عرضه', chart: 'رشد خزانه‌ها', mstr: 'استراتژی (MSTR)', tot: 'همهٔ شرکت‌ها',
      wait: 'نمودار از فردا رسم می‌شود: سایت هر روز یک اندازه‌گیری نگه می‌دارد و هنوز فقط یک روز دارد.',
      src: 'منبع: فهرست خزانهٔ عمومی CoinGecko (برگرفته از اظهارنامه‌های خود شرکت‌ها) · قیمت از دادهٔ همین سایت' },
    ckb: { sortby: 'ڕیزکردن', lead: 'ستراتیجی', held: 'بیتکۆین لە گەنجینە', worth: 'بەهای ئەمڕۆ', paid: 'تێچووی کڕین', avg: 'تێکڕای کڕین', pl: 'قازانج/زیانی کراوە',
      supply: 'لە کۆی دابینکراوی بیتکۆین', share: 'بەش لە گەنجینەی کۆمپانیاکان', all: 'هەموو کۆمپانیاکان', cos: 'کۆمپانیا', n: 'کۆمپانیای بۆرسە',
      tbl: 'گەنجینەی کۆمپانیا بۆرسییەکان', q: 'گەڕان بۆ کۆمپانیا…', col_c: 'کۆمپانیا', col_b: 'بیتکۆین', col_v: 'بەها', col_p: 'تێچوو',
      col_pl: 'قازانج/زیان', col_s: 'بەش لە دابینکراو', chart: 'گەشەی گەنجینەکان', mstr: 'ستراتیجی (MSTR)', tot: 'هەموو کۆمپانیاکان',
      wait: 'نەخشە لە سبەینێوە دەکێشرێت: سایت ڕۆژی یەک پێوانە هەڵدەگرێت و هێشتا تەنها یەک ڕۆژی هەیە.',
      src: 'سەرچاوە: لیستی گەنجینەی گشتیی CoinGecko (لە ڕاگەیاندنی خودی کۆمپانیاکان) · نرخ لە داتای هەمین سایت' },
    ar: { sortby: 'الترتيب', lead: 'ستراتيجي', held: 'بيتكوين في الخزانة', worth: 'القيمة اليوم', paid: 'الكلفة', avg: 'متوسط الشراء', pl: 'الربح/الخسارة المفتوحة',
      supply: 'من إجمالي معروض بيتكوين', share: 'الحصة من خزائن الشركات', all: 'كل الشركات', cos: 'شركة', n: 'شركة مدرجة',
      tbl: 'خزائن الشركات المدرجة', q: 'ابحث عن شركة…', col_c: 'الشركة', col_b: 'بيتكوين', col_v: 'القيمة', col_p: 'الكلفة',
      col_pl: 'ربح/خسارة', col_s: 'من المعروض', chart: 'نمو الخزائن', mstr: 'ستراتيجي (MSTR)', tot: 'كل الشركات',
      wait: 'يُرسم الرسم من الغد: الموقع يحفظ قياسًا واحدًا في اليوم ولديه يوم واحد حتى الآن.',
      src: 'المصدر: قائمة خزائن CoinGecko العامة (من إفصاحات الشركات نفسها) · السعر من بيانات هذا الموقع' },
    en: { sortby: 'Sort by', lead: 'Strategy', held: 'Bitcoin held', worth: 'Worth today', paid: 'Paid for it', avg: 'Average buy', pl: 'Open profit/loss',
      supply: 'of all the bitcoin there is', share: 'of every company treasury', all: 'All companies', cos: 'company', n: 'listed companies',
      tbl: 'The treasuries of listed companies', q: 'Find a company…', col_c: 'Company', col_b: 'Bitcoin', col_v: 'Worth', col_p: 'Paid',
      col_pl: 'Profit/loss', col_s: 'Of supply', chart: 'How the treasuries grew', mstr: 'Strategy (MSTR)', tot: 'All companies',
      wait: 'The chart starts tomorrow: the site keeps one reading a day and has only one day so far.',
      src: 'Source: CoinGecko public treasuries (from the companies’ own filings) · price from this site’s own data' }
  };
  function R(k) { var o = TS[OB.lang()] || TS.en; return o[k] || TS.en[k] || k; }
  function btc(v) { return OB.loc('₿' + (v >= 1000 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2))); }
  function usd(v) { return OB.fmtUsd(v, 0); }
  function pct(v, dp) { return OB.loc((v >= 0 ? '+' : '−') + Math.abs(v).toFixed(dp == null ? 1 : dp) + '%'); }

  function tile(label, value, sub, cls) {
    return '<div class="ob-tile"><small>' + esc(label) + '</small><b class="ob-n' + (cls ? ' ' + cls : '') + '">' + value + '</b>' +
      (sub ? '<span>' + sub + '</span>' : '') + '</div>';
  }
  function status(h) { var e = $('#ob-status', V.el); if (e) e.innerHTML = h; }

  function load(force) {
    var seq = ++V.seq;
    status('<span class="ob-spin"></span> ' + esc(T('loading')));
    OB.getJSON('/data/obs/treasury.json' + (force ? '?r=' + Date.now() : ''), 20000).then(function (j) {
      if (seq !== V.seq) return;
      V.D = j; status(''); render();
    }, function (e) {
      if (seq !== V.seq) return;
      if (window.console) console.error(e);
      status('<b>' + esc(T('err_file')) + '</b><br><span>' + esc(T('err_file_d')) + '</span>');
    });
  }

  function render() {
    var j = V.D; if (!j || !V.el) return;
    var cos = j.companies || [], tot = j.total || {}, me = null;
    for (var i = 0; i < cos.length; i++) if (cos[i].sym === 'MSTR') { me = cos[i]; break; }
    if (!me && cos.length) me = cos[0];

    /* the leader's own card */
    var tiles = '';
    if (me) {
      var pl = me.cost > 0 ? (me.value - me.cost) / me.cost * 100 : 0;
      tiles =
        tile(R('held'), btc(me.btc), esc(me.name)) +
        tile(R('worth'), usd(me.value), esc(R('paid') + ': ' + usd(me.cost))) +
        tile(R('avg'), me.btc ? usd(me.cost / me.btc) : '—', esc(R('pl')) + ' <b class="' + (pl >= 0 ? 'up' : 'dn') + '">' + pct(pl) + '</b>') +
        tile(R('supply'), OB.loc(me.pct.toFixed(3) + '%'), esc(R('share')) + ' ' + OB.loc((tot.btc ? me.btc / tot.btc * 100 : 0).toFixed(1) + '%')) +
        tile(R('all'), btc(tot.btc || 0), OB.loc(String(tot.n || cos.length)) + ' ' + esc(R('n')));
    }
    $('#ob-tiles', V.el).innerHTML = tiles;

    /* how the treasuries grew, from the site's own daily readings */
    var hist = j.hist || {}, tl = (hist._total || []).map(function (r) { return [r[0] * 1000, r[1]]; });
    var ml = ((me && hist[me.sym]) || []).map(function (r) { return [r[0] * 1000, r[1]]; });
    var box = $('#ob-ts', V.el);
    if (tl.length < 2) {
      if (V.ts) { V.ts.destroy(); V.ts = null; }
      if (box) box.innerHTML = '<p class="ob-wait">' + esc(R('wait')) + '</p>';
    } else {
      if (!V.ts) { if (box) box.innerHTML = ''; V.ts = new OB.TS(box); }
      V.ts.set({
        label: T('aria_treasury'), daily: true,
        panes: [{
          weight: 1, title: R('chart'), fmt: function (v) { return OB.loc(OB.compact(v)); },
          series: [
            { name: R('tot'), type: 'area', color: '#f7931a', width: 2, data: tl },
            { name: R('mstr'), type: 'line', color: '#00d0ff', width: 2, data: ml }
          ]
        }]
      });
    }

    /* every listed company, which a single-company tracker cannot show */
    var q = S.q.trim().toLowerCase();
    var list = cos.filter(function (c) { return !q || c.sym.toLowerCase().indexOf(q) >= 0 || c.name.toLowerCase().indexOf(q) >= 0; });
    list = list.slice().sort(function (a, b) {
      if (S.sort === 'pl') return ((b.value - b.cost) / (b.cost || 1)) - ((a.value - a.cost) / (a.cost || 1));
      if (S.sort === 'cost') return b.cost - a.cost;
      return b.btc - a.btc;
    });
    var rows = list.map(function (c, i) {
      var p = c.cost > 0 ? (c.value - c.cost) / c.cost * 100 : 0;
      return '<tr><td class="ob-rk">' + OB.loc(String(i + 1)) + '</td>' +
        '<td class="ob-co"><b>' + esc(c.sym) + '</b><span>' + esc(c.name) + '</span></td>' +
        '<td class="ob-n">' + btc(c.btc) + '</td>' +
        '<td class="ob-n">' + usd(c.value) + '</td>' +
        '<td class="ob-n">' + (c.cost ? usd(c.cost) : '—') + '</td>' +
        '<td class="ob-n ' + (p >= 0 ? 'up' : 'dn') + '">' + (c.cost ? pct(p) : '—') + '</td>' +
        '<td class="ob-n">' + OB.loc(c.pct.toFixed(3) + '%') + '</td></tr>';
    }).join('');
    $('#ob-tbody', V.el).innerHTML = rows;
    var note = $('#ob-note', V.el); if (note) note.textContent = T('note_treasury') + ' ' + R('src');
  }

  function csv() {
    var j = V.D || {}, rows = [['symbol', 'company', 'country', 'btc', 'cost_usd', 'value_usd', 'pct_of_supply']];
    (j.companies || []).forEach(function (c) { rows.push([c.sym, c.name, c.country, c.btc, c.cost, c.value, c.pct]); });
    OB.csv('entekhab-treasuries', rows);
  }

  function mount(el) {
    V.el = el; V.seq++;
    el.innerHTML =
      '<div class="ob-tools">' +
      '<label class="ob-lbl"><span>' + esc(R('sortby')) + '</span>' + OB.ui.seg('ob-sort', [['btc', R('col_b')], ['cost', R('col_p')], ['pl', R('col_pl')]], S.sort) + '</label>' +
      OB.ui.acts(true) + '</div>' +
      '<div class="ob-tiles" id="ob-tiles"></div>' +
      '<div class="ob-tsbox ob-trbox"><div class="ob-ts" id="ob-ts"></div><div class="ob-status" id="ob-status"></div></div>' +
      '<div class="ob-trh"><h2>' + esc(R('tbl')) + '</h2>' +
      '<input class="ob-q" id="ob-q" type="search" placeholder="' + esc(R('q')) + '" aria-label="' + esc(R('q')) + '"></div>' +
      '<div class="ob-tbw"><table class="ob-tb"><thead><tr><th></th><th>' + esc(R('col_c')) + '</th><th>' + esc(R('col_b')) + '</th>' +
      '<th>' + esc(R('col_v')) + '</th><th>' + esc(R('col_p')) + '</th><th>' + esc(R('col_pl')) + '</th><th>' + esc(R('col_s')) + '</th>' +
      '</tr></thead><tbody id="ob-tbody"></tbody></table></div>' +
      '<p class="ob-note" id="ob-note"></p>';

    el.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
      var seg = b.parentNode ? b.parentNode.id : null;
      if (seg === 'ob-sort') { S.sort = b.dataset.v; OB.ui.setSeg(el, 'ob-sort', S.sort); render(); }
      else if (b.id === 'ob-csv') csv();
      else if (b.id === 'ob-refresh') load(true);
      else if (b.id === 'ob-full') OB.fullscreen(d.getElementById('ob'));
      else if (b.id === 'ob-png') { if (V.ts && V.D) V.ts.png(R('chart'), R('src'), 'entekhab-treasuries.png'); }
      else if (b.id === 'ob-share') OB.ui.share({ sort: S.sort });
    });
    var q = $('#ob-q', el);
    if (q) q.addEventListener('input', function () { S.q = q.value || ''; render(); });
    load(false);
  }
  function unmount() { V.seq++; if (V.ts) V.ts.destroy(); V.ts = null; V.D = null; V.el = null; }

  OB.views.treasury = { mount: mount, unmount: unmount };
  OB._tr = { V: V, S: S, render: function () { render(); } };
})();
