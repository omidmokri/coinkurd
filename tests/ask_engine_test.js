/* Checks the site assistant's engine (assets/ask-x.js) in node, with Binance, tgju and the site's data files answered
   by fixed numbers, so every figure can be checked.   Usage: node tests/ask_engine_test.js   (exit 1 on a failure) */
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'ask-x.js'), 'utf8');
const PX = { BTCUSDT: 97000, ETHUSDT: 3600, SOLUSDT: 210 }, now = Date.now();
const kl = (b, n) => { const a = []; for (let i = 0; i < n; i++) { const c = b * (1 + 0.01 * Math.sin(i / 5)); a.push([now - (n - i) * 4 * 3600e3, '' + c, '' + c * 1.01, '' + c * 0.99, '' + c, '1']); } return a; };
const R = j => ({ ok: true, status: 200, json: async () => j }), NO = { ok: false, status: 404, json: async () => ({}) };
async function fetchMock(u) {
  u = String(u); const s = (u.match(/symbol=([A-Z]+)/) || [])[1];
  if (u.includes('ticker/24hr')) return PX[s] ? R({ symbol: s, lastPrice: '' + PX[s], priceChangePercent: '2.5', highPrice: '' + PX[s] * 1.03, lowPrice: '' + PX[s] * 0.97, quoteVolume: '123456789', volume: '1' }) : NO;
  if (u.includes('klines')) return PX[s] ? R(kl(PX[s], 200)) : NO;
  if (u.includes('tgju')) return R({ data: [['1,120,000', '12:00', '1', '0.1%']] });
  if (u.includes('fx/latest')) return R({ at: 'x', r: { EUR: ['ecb', 0.92], IQD: ['x', 1310] } });
  if (u.includes('fx/USDT')) return R({ v: [1, 1] });
  if (u.includes('market.json')) return R({ coins: [{ coin: 'BTC', price: 97000, chg24: 2.5, qvol: 5e9 }, { coin: 'PEPE', price: 0.00002, chg24: 18, qvol: 9e7 }, { coin: 'XRP', price: 2.1, chg24: -6, qvol: 8e8 }], fng: { value: 61, class: 'Greed' } });
  if (u.includes('ticker.json')) return R({ c: { BTC: { p: 97000, ch: 2.5 } }, g: { mcap: 3.4e12, btc_d: 57.2, mcap_chg24: 1.2 }, fng: { v: 61, k: 'Greed' } });
  if (u.includes('iran_daily')) return R({ series: { USD: { '2026-12-03': 105000 }, USDT: { '2026-12-03': 112000 }, GOLD18: { '2026-12-03': 8500000 } } });
  return NO;
}
const ctx = { console, setTimeout, clearTimeout, AbortController, Intl, Promise, Math, JSON, Date, fetch: fetchMock, localStorage: { getItem: () => null }, location: { origin: 'https://entekhab.net' } };
ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const E = ctx.EKX;
const plain = h => h.replace(/<[^>]+>/g, ' ').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬,]/g, '').replace(/٫/g, '.').replace(/\s+/g, ' ');
const CASES = [
  ['fa', 'سرمایه ۱۰۰۰ ریسک ۱٪ ورود ۱۰۰ حد ضرر ۹۵ هدف ۱۱۰', [/200 \$/, /1 : 2/, /33\.3/]],
  ['fa', '۲۰ درصد ۵۰۰', [/100/]],
  ['fa', 'از ۸۰ به ۱۰۰ چند درصد', [/\+25/]],
  ['fa', '۲۵۰ ضربدر ۱۲ تقسیم بر ۳', [/= 1000/]],
  ['fa', '(3+4)^2', [/49/]],
  ['fa', '100 + 10%', [/110/]],
  ['fa', '۳۰ از ۱۲۰ چند درصده', [/25%/]],
  ['fa', '۵۰۰ با ۲۰ درصد تخفیف', [/400/]],
  ['fa', 'ورود 60000 اهرم 10 لانگ', [/54271\.36/]],
  ['fa', 'قیمت بیت کوین چنده', [/97000/, /10864000000/]],
  ['fa', 'حد ضرر منطقی اتریوم', [/ETH/, /ATR/, /1R/]],
  ['fa', 'حد ضرر منطقی شورت سولانا', [/SOL/, /شورت/]],
  ['fa', '۱۰۰ دلار چند تومنه', [/10500000/]],
  ['fa', '0.5 بیتکوین به تومان', [/5432000000/]],
  ['fa', 'بیشترین رشد امروز', [/PEPE/], [/XRP/]],
  ['fa', 'بیشترین افت', [/XRP/], [/PEPE/]],
  ['fa', 'قیمت دلار', [/105000/]],
  ['en', 'entry 100 exit 120 leverage 5 margin 200 short', [/liquidated/]],
  ['en', 'sensible stop loss for eth', [/1\.5 × ATR/], [/۱/]],
  ['ckb', 'نرخی بیتکۆین چەندە', [/97000/]],
];
(async () => {
  let fail = 0;
  for (const [lg, q, must, mustNot] of CASES) {
    const r = await E.answer(q, lg), t = r ? plain(r.html) : '';
    const bad = !r || must.some(re => !re.test(t)) || (mustNot || []).some(re => re.test(t));
    console.log((bad ? 'FAIL ' : 'ok   ') + q + (bad ? '\n     ' + t.slice(0, 300) : ''));
    if (bad) fail++;
  }
  for (const q of ['سلام', 'اپلیکیشن اندروید کجاست', 'چطور هشدار قیمت بگذارم']) { const r = await E.answer(q, 'fa'); console.log((r ? 'FAIL ' : 'ok   ') + q + ' → left to the site search'); if (r) fail++; }
  console.log(fail ? fail + ' failed' : 'all passed'); process.exit(fail ? 1 : 0);
})();
