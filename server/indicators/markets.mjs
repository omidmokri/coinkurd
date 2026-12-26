// Author: Omid Dabbaghchi Mokri
// The runner's market data, the same code the vault uses (vault worker markets.js), run on the server itself so candles come
// straight from the exchanges and tgju and no request goes through Cloudflare. Nothing about Omid goes to any source.
// ---- market data for the runner: every market on entekhab.net/market, worked out the way the site works it out
// (coinkurd assets/pro/markets.js, data.js and fx.js), every closed bar and the bar still open now, as TradingView draws it
// (Omid, Dec 20). Nothing about Omid goes to any of these sources.
//   BTC          Binance USDT pair (Bybit, then OKX if Binance is out of reach)
//   BTC_F1       Bybit's coin-margined quarterly future as one continuous chart (not back-adjusted, as the site shows it)
//   BTC_IRT      the Binance candle × tether's toman rate (tgju's daily closes joined by straight lines, then today's price)
//   BTC_EUR      the Binance candle × that currency's rate for one tether (the site's data/fx/<CUR>.json)
//   USDT_EUR     that rate itself, one value a day
//   FX_EURUSD    one currency against another: the 25 main pairs from the site's own candle store (data/fxo, Dukascopy's
//                bid candles with their volume, 1 hour and up, the candles the chart draws); the rest from the daily rates
//   FX_XAUUSD    the world ounce of gold (and FX_XAGUSD of silver) in dollars, real spot as on TradingView's OANDA:XAUUSD:
//                the store's Dukascopy bid candles from 15 minutes up, and the bars after the store's last one from
//                Swissquote's public bid, read here every 5 seconds (owner 2026-12-23, «دادهای طلا ... آپدیت نیست»)
//   IR_USD       Iran's free market from tgju, in toman (÷10); the world ounce of gold and silver stay in dollars
//   IR_GFATASH   the IME gold and silver funds, from tgju, daily, in toman, repaired as the site repairs them
//   BTC_BS       Bitstamp's own USD market
//   GM_FNG       the site's own market files (fear and greed, hash rate, longs and shorts …)
//   X_ETHBTC     any other Binance spot pair (only for request.security inside an indicator)
//   E_TOTAL …    TradingView names outside the exchanges, only for request.security: the whole crypto market's value and
//                dominance (CoinMarketCap's free chart data, hourly and daily), MVRV (Coin Metrics' free community data,
//                daily) and US indices, ETFs and stocks (Yahoo Finance's free charts). Close to TradingView's, not the same feed.
import { AsyncLocalStorage } from 'node:async_hooks';
const DAY = 86400;
const TFX = { '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '45m': 2700, '1h': 3600, '2h': 7200, '3h': 10800, '4h': 14400,
  '6h': 21600, '8h': 28800, '12h': 43200, '1d': 86400, '3d': 259200, '1w': 604800, '1M': 2592000 };
const TF_IDS = Object.keys(TFX);
const SYM_RE = /^(?:[A-Z0-9]{1,12}(?:_[A-Z]{3}|_F1|_IRT|_PERP)?|IR_[A-Z0-9]{2,12}|FX_[A-Z]{6}|X_[A-Z0-9]{5,20}|CH_[A-Z]{4,6}|E_[A-Z0-9]{2,10}|GM_[A-Z0-9]{2,16}|[A-Z0-9]{1,12}_BS)$/;
// Bitcoin network data that TradingView has as QUANDL:BCHAIN/… (daily), from blockchain.info's free charts
const CHAIN = { HRATE: 'hash-rate', DIFF: 'difficulty', MKPRU: 'market-price', MKTCP: 'market-cap', NTRAN: 'n-transactions', MIREV: 'miners-revenue', TRFEE: 'transaction-fees', TOTBC: 'total-bitcoins', NADDU: 'n-unique-addresses', ETRVU: 'estimated-transaction-volume-usd' };
// Iran's market as the site lists it: key -> [tgju grade, group, ÷, daily only, Persian name]
const IRCAT = {
  USD: ['price_dollar_rl', 'fx', 10, 0, 'دلار آمریکا'], EUR: ['price_eur', 'fx', 10, 0, 'یورو'], GBP: ['price_gbp', 'fx', 10, 0, 'پوند انگلیس'],
  AED: ['price_aed', 'fx', 10, 0, 'درهم امارات'], TRY: ['price_try', 'fx', 10, 0, 'لیر ترکیه'], IQD: ['price_iqd', 'fx', 10, 0, 'دینار عراق'],
  CHF: ['price_chf', 'fx', 10, 0, 'فرانک سوئیس'], CNY: ['price_cny', 'fx', 10, 0, 'یوان چین'], JPY: ['price_jpy', 'fx', 10, 0, 'ین ژاپن (۱۰۰ ین)'],
  CAD: ['price_cad', 'fx', 10, 0, 'دلار کانادا'], AUD: ['price_aud', 'fx', 10, 0, 'دلار استرالیا'], RUB: ['price_rub', 'fx', 10, 0, 'روبل روسیه'],
  OMR: ['price_omr', 'fx', 10, 0, 'ریال عمان'], KWD: ['price_kwd', 'fx', 10, 0, 'دینار کویت'], SAR: ['price_sar', 'fx', 10, 0, 'ریال عربستان'],
  QAR: ['price_qar', 'fx', 10, 0, 'ریال قطر'], AFN: ['price_afn', 'fx', 10, 0, 'افغانی'], AZN: ['price_azn', 'fx', 10, 0, 'منات آذربایجان'],
  AMD: ['price_amd', 'fx', 10, 0, 'درام ارمنستان'], INR: ['price_inr', 'fx', 10, 0, 'روپیه هند'], PKR: ['price_pkr', 'fx', 10, 0, 'روپیه پاکستان'],
  GERAM18: ['geram18', 'gold', 10, 0, 'طلای ۱۸ عیار'], GERAM24: ['geram24', 'gold', 10, 0, 'طلای ۲۴ عیار'], MESGHAL: ['mesghal', 'gold', 10, 0, 'مثقال طلا'],
  ABSHODE: ['gold_futures', 'gold', 10, 0, 'آبشده نقدی'], ONS: ['ons', 'gold', 1, 0, 'انس طلا (دلار)'],
  SEKEE: ['sekee', 'coin', 10, 0, 'سکه امامی'], SEKEB: ['sekeb', 'coin', 10, 0, 'سکه بهار آزادی'], NIM: ['nim', 'coin', 10, 0, 'نیم سکه'],
  ROB: ['rob', 'coin', 10, 0, 'ربع سکه'], GERAMI: ['gerami', 'coin', 10, 0, 'سکه گرمی'], BUBBLE: ['coin_blubber', 'coin', 10, 0, 'حباب سکه امامی'],
  SILVER: ['silver', 'silver', 1, 0, 'انس نقره (دلار)'], SILVER999: ['silver_999', 'silver', 10, 0, 'نقره ۹۹۹'],
  USDT: ['crypto-tether-irr', 'crypto', 10, 1, 'تتر (تومان)'],
  // the rest of what the site lists from tgju, so his indicators run on every one of them (Omid Dabbaghchi Mokri)
  ABSHODE2: ['gold_melted_transfer', 'gold', 10, 0, 'آبشده نقدی ۲ (شنبه‌ای)'], GOLD17: ['gold_17', 'gold', 10, 0, 'آبشده جهانی (مثقال به عیار جهانی)'],
  SILVER925: ['silver_925', 'silver', 10, 0, 'نقره ۹۲۵ (گرم)'], SILVERG: ['silver', 'silver', 31.1035, 0, 'گرم نقره جهانی (دلار)'],
  // the gold and silver funds of Iran's commodity exchange (IME): daily, in toman
  GFATASH: ['ime_fund_atash', 'fund', 10, 1, 'صندوق طلای آتش'], GFALTON: ['ime_fund_alton', 'fund', 10, 1, 'صندوق طلای آلتون'],
  GFEMERALD: ['ime_fund_emerald', 'fund', 10, 1, 'صندوق طلای امرالد'], GFTABESH: ['ime_fund_tabesh', 'fund', 10, 1, 'صندوق طلای تابش'],
  GFJAAMTALA: ['ime_fund_jaam_tala', 'fund', 10, 1, 'صندوق طلای جام طلا'], GFJAVAHER: ['ime_fund_javaher', 'fund', 10, 1, 'صندوق طلای جواهر'],
  GFDERAKHSHAN: ['ime_fund_derakhshan', 'fund', 10, 1, 'صندوق طلای درخشان'], GFDORNA: ['ime_fund_dorna', 'fund', 10, 1, 'صندوق طلای درنا'],
  GFROZTORANJ: ['ime_fund_roz_toranj', 'fund', 10, 1, 'صندوق طلای رز ترنج'], GFROSGOLD: ['ime_fund_rosgold', 'fund', 10, 1, 'صندوق طلای رزگلد'],
  GFRITON: ['ime_fund_riton', 'fund', 10, 1, 'صندوق طلای ریتون'], GFZAR: ['ime_fund_zar', 'fund', 10, 1, 'صندوق طلای زر'],
  GFZARFAM: ['ime_fund_zarfam', 'fund', 10, 1, 'صندوق طلای زرفام'], GFZARGAR: ['ime_fund_zargar', 'fund', 10, 1, 'صندوق طلای زرگر'],
  GFZARVAN: ['ime_fund_zarvan', 'fund', 10, 1, 'صندوق طلای زروان'], GFZOMOROD: ['ime_fund_zomorod', 'fund', 10, 1, 'صندوق طلای زمرد'],
  GFAYAR: ['ime_fund_ayar', 'fund', 10, 1, 'صندوق طلای عیار'], GFGHYRAT: ['ime_fund_ghyrat', 'fund', 10, 1, 'صندوق طلای قیراط'],
  GFKAHROBA: ['ime_fund_kahroba', 'fund', 10, 1, 'صندوق طلای کهربا'], GFGOLDA: ['ime_fund_golda', 'fund', 10, 1, 'صندوق طلای گلدا'],
  GFGOLDIS: ['ime_fund_goldis', 'fund', 10, 1, 'صندوق طلای گلدیس'], GFGANJ: ['ime_fund_ganj', 'fund', 10, 1, 'صندوق طلای گنج'],
  GFGOHAR: ['ime_fund_gohar', 'fund', 10, 1, 'صندوق طلای گوهر'], GFLIYAN: ['ime_fund_liyan', 'fund', 10, 1, 'صندوق طلای لیان'],
  GFMESGHAL: ['ime_fund_mesghal', 'fund', 10, 1, 'صندوق طلای مثقال'], GFNAAB: ['ime_fund_naab', 'fund', 10, 1, 'صندوق طلای ناب'],
  GFNAFIS: ['ime_fund_nafis', 'fund', 10, 1, 'صندوق طلای نفیس'], GFNEGINFARS: ['ime_fund_negin_fars', 'fund', 10, 1, 'صندوق طلای نگین فارس'],
  GFHAMIYAN: ['ime_fund_hamiyan', 'fund', 10, 1, 'صندوق طلای همیان'], GFMIRAS: ['ime_fund_miras', 'fund', 10, 1, 'صندوق طلای میراث'],
  GFSAFRON: ['ime_fund_safron', 'fund', 10, 1, 'صندوق طلای سافرون'],
  // seven funds the site lists and this list had missed, so no indicator ran on them (Omid Dabbaghchi Mokri, 2026-12-24)
  GFLOTUSS: ['ime_fund_lotuss', 'fund', 10, 1, 'صندوق طلای لوتوس'], GFNAHAL: ['ime_fund_nahal', 'fund', 10, 1, 'صندوق طلای نهال'],
  SFSILVER: ['ime_fund_silver', 'fund', 10, 1, 'صندوق نقره سیلور'], SFSIMIN: ['ime_fund_simin', 'fund', 10, 1, 'صندوق نقره سیمین'],
  SFNOGHRABI: ['ime_fund_noghrabi', 'fund', 10, 1, 'صندوق نقره نقرابی'], SFNOGHRAN: ['ime_fund_noghran', 'fund', 10, 1, 'صندوق نقره نقران'],
  SFNOGHRIN: ['ime_fund_noghrin', 'fund', 10, 1, 'صندوق نقره نقرین'],
};
const FXP = ['XAUUSD', 'XAGUSD', 'EURUSD', 'USDJPY', 'GBPUSD', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'EURJPY', 'EURGBP', 'GBPJPY', 'EURCHF', 'AUDJPY', 'CADJPY', 'CHFJPY',
  'EURAUD', 'EURCAD', 'AUDNZD', 'GBPAUD', 'GBPCAD', 'USDCNY', 'USDTRY', 'USDINR', 'USDBRL', 'USDMXN', 'USDZAR', 'USDSEK', 'USDNOK', 'USDPLN', 'USDKRW', 'USDRUB'];
// the pairs the site keeps real candles for (coinkurd scripts/fx_ohlc.py and assets/pro/markets.js FXR, Omid Dabbaghchi Mokri)
const FXR = new Set(['EURUSD', 'USDJPY', 'GBPUSD', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'EURJPY', 'EURGBP', 'GBPJPY', 'EURCHF', 'AUDJPY',
  'CADJPY', 'CHFJPY', 'EURAUD', 'EURCAD', 'AUDNZD', 'GBPAUD', 'GBPCAD', 'USDTRY', 'USDMXN', 'USDZAR', 'USDSEK', 'USDNOK', 'USDPLN',
  'XAUUSD', 'XAGUSD']);
// gold and silver keep 15-minute candles in the store since 2025, the currency pairs since September 2026 (owner 2026-12-24:
// his main indicators on 15 minutes, 1 hour, 4 hours and the day on every market), and all of them get a live bar from
// Swissquote (see spotRows). Omid Dabbaghchi Mokri
const M15 = new Set(FXR), METAL = new Set(['XAUUSD', 'XAGUSD']);
const FUTC = ['BTC', 'ETH'];
const SITE = 'https://entekhab.net';
// E_ keys: [source, what]
const EXT = { TOTAL: ['cmc', 'tot'], TOTAL2: ['cmc', 'alt'], TOTAL3: ['cmc', 'alt3'], BTCD: ['cmc', 'btcd'], ETHD: ['cmc', 'ethd'], USDTD: ['cmc', 'usdtd'],
  MVRV: ['cm', 'CapMVRVCur'], RCAP: ['cm', 'RCAP'],
  NDX: ['y', '^NDX'], SPX: ['y', '^GSPC'], DJI: ['y', '^DJI'], VIX: ['y', '^VIX'], DXY: ['y', 'DX-Y.NYB'], US10Y: ['y', '^TNX'], QQQ: ['y', 'QQQ'], SPY: ['y', 'SPY'],
  BITB: ['y', 'BITB'], IBIT: ['y', 'IBIT'], GBTC: ['y', 'GBTC'], FBTC: ['y', 'FBTC'], ARKB: ['y', 'ARKB'], HODL: ['y', 'HODL'], ETHA: ['y', 'ETHA'], MSTR: ['y', 'MSTR'], COIN: ['y', 'COIN'],
  BTCW: ['y', 'BTCW'], BTCO: ['y', 'BTCO'], BRRR: ['y', 'BRRR'], EZBC: ['y', 'EZBC'], DEFI: ['y', 'DEFI'], BITO: ['y', 'BITO'], BTC: ['y', 'BTC'],
  ETHE: ['y', 'ETHE'], ETH: ['y', 'ETH'], FETH: ['y', 'FETH'], ETHW: ['y', 'ETHW'], CETH: ['y', 'CETH'], EZET: ['y', 'EZET'], QETH: ['y', 'QETH'], ETHV: ['y', 'ETHV'] };

// coins the exchanges now list under a new ticker (the site's list still uses the old one)
const RENAMED = { TON: 'GRAM' };
// what a symbol is; null when it is none of the above
function kindOf(s) {
  if (typeof s !== 'string' || !SYM_RE.test(s)) return null;
  if (s.startsWith('CH_')) return CHAIN[s.slice(3)] ? { kind: 'chain', key: s.slice(3) } : null;
  if (/^E_OI[A-Z0-9]{2,8}$/.test(s)) return { kind: 'ext', key: s.slice(2), src: 'oi', what: s.slice(4) };
  if (s.startsWith('E_')) return EXT[s.slice(2)] ? { kind: 'ext', key: s.slice(2), src: EXT[s.slice(2)][0], what: EXT[s.slice(2)][1] } : null;
  if (s.startsWith('IR_')) { const k = s.slice(3); return IRCAT[k] ? { kind: 'ir', key: k } : null; }
  if (s.startsWith('GM_')) return { kind: 'gm', key: s.slice(3) };
  if (s.startsWith('FX_')) { const a = s.slice(3, 6), b = s.slice(6); return a !== b && /^[A-Z]{3}$/.test(a) ? { kind: 'fx2', a, b } : null; }
  if (s.startsWith('X_')) return { kind: 'pair', pair: s.slice(2) };
  if (s.endsWith('_BS')) { const b = s.slice(0, -3); return /^[A-Z0-9]{1,12}$/.test(b) ? { kind: 'bs', base: b } : null; }   // Bitstamp's own USD market
  if (s.endsWith('_PERP')) { const b = s.slice(0, -5); return /^[A-Z0-9]{1,12}$/.test(b) ? { kind: 'perp', base: b } : null; }
  if (s.endsWith('_F1')) { const b = s.slice(0, -3); return FUTC.includes(b) ? { kind: 'fut', base: b } : null; }
  if (s.endsWith('_IRT')) return { kind: 'irt', base: RENAMED[s.slice(0, -4)] || s.slice(0, -4) };
  const m = /^([A-Z0-9]{1,12})_([A-Z]{3})$/.exec(s);
  if (m) return m[2] === 'USD' ? null : m[1] === 'USDT' ? { kind: 'fxr', cur: m[2] } : { kind: 'fiat', base: RENAMED[m[1]] || m[1], cur: m[2] };
  return { kind: 'usdt', base: RENAMED[s] || s };
}
// the shortest timeframe each kind has: tgju from 5 minutes (tether daily only), the daily rates from one day
function tfOk(k, tf) {
  if (!k || !TFX[tf]) return false;
  if (k.kind === 'ir') return TFX[tf] >= (IRCAT[k.key][3] ? DAY : 300);
  if (k.kind === 'gm') return TFX[tf] >= DAY || (TFX[tf] >= 3600 && TFX[tf] % 3600 === 0);   // days; hours where the site's file carries them
  if (k.kind === 'fx2' && M15.has(k.a + k.b)) return TFX[tf] >= DAY || (TFX[tf] >= 900 && TFX[tf] % 900 === 0);      // the store's quarters and hours
  if (k.kind === 'fx2' || k.kind === 'fxr') return TFX[tf] >= DAY;
  if (k.kind === 'ext' && k.src === 'cmc') return TFX[tf] >= 3600;
  if (k.kind === 'ext' && k.src === 'oi') return TFX[tf] >= 300;
  return true;
}

// ---- time grid: the site's (data.js bucket); weeks start on Monday as Binance's do, Iran's and the daily rates' on Saturday
const monthStart = t => { const d = new Date(t * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000; };
const nextMonthT = t => { const d = new Date(t * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000; };
function bucketT(t, tf, satWeek) {
  if (tf === '1M') return monthStart(t);
  if (tf === '1w') {
    if (satWeek) { const d = new Date(t * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 1) % 7)) / 1000; }
    return t - (((t - 345600) % 604800) + 604800) % 604800;
  }
  const s = TFX[tf];
  if (s < DAY) { const d0 = t - ((t % DAY) + DAY) % DAY; return d0 + Math.floor((t - d0) / s) * s; }
  return t - ((t % s) + s) % s;
}
const closeT = (t, tf) => (tf === '1M' ? nextMonthT(t) : t + TFX[tf]);
// rows: [t, o, h, l, c, v] sorted by t
function rollUp(rows, tf, satWeek) {
  const out = [];
  let cur = null;
  for (const r of rows) {
    const k = bucketT(r[0], tf, satWeek);
    if (!cur || cur[0] !== k) { cur = [k, r[1], r[2], r[3], r[4], r[5] || 0]; out.push(cur); }
    else { if (r[2] > cur[2]) cur[2] = r[2]; if (r[3] < cur[3]) cur[3] = r[3]; cur[4] = r[4]; cur[5] += r[5] || 0; }
  }
  return out;
}
function dedupRows(rows) {
  rows.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const r of rows) {
    const p = out[out.length - 1];
    if (p && p[0] === r[0]) { if (r[2] > p[2]) p[2] = r[2]; if (r[3] < p[3]) p[3] = r[3]; p[4] = r[4]; } else out.push(r);
  }
  return out;
}
// which native interval to fetch for a timeframe: itself when the source has it, else the longest one that divides it
function planTf(tf, natives) {
  if (natives.includes(tf)) return { base: tf, n: 1 };
  if (tf === '1w' || tf === '1M') return null;
  const s = TFX[tf];
  const b = natives.filter(x => x !== '1w' && x !== '1M' && TFX[x] < s && s % TFX[x] === 0).sort((x, y) => TFX[y] - TFX[x])[0];
  return b ? { base: b, n: s / TFX[b] } : null;
}

// which source answered what, for the runner's "no data" note: only host names and status codes, nothing else
const tr = (T, u, v) => { if (T && T.length < 16) { try { T.push(new URL(u).hostname.split('.').slice(-2, -1)[0] + ':' + v); } catch { } } };
// How many bars a market gives. 1000 for every script, as before; a script worked out from TradingView's own depth (deepRows)
// asks for more through the same sources, and only that call sees it (Omid Dabbaghchi Mokri, 2026-12-24)
const SPAN = new AsyncLocalStorage(), barsN = () => (SPAN.getStore() || { n: 1000 }).n, pagesOf = (want, page) => (SPAN.getStore() ? Math.ceil(want / page) + 1 : 5);
async function getJ(u, ms = 8000, cacheTtl = 0, T = null) {
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), ms);
  try {
    let r;
    try { r = await fetch(u, { signal: ac.signal, headers: { accept: 'application/json', ...(/yahoo\.com|coinmarketcap\.com/.test(u) ? { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64)' } : {}) }, cf: cacheTtl ? { cacheTtl, cacheEverything: true } : { cacheTtl: 0 } }); }
    catch (e) { tr(T, u, ac.signal.aborted ? 'timeout' : 'net'); throw e; }
    if (!r.ok) { tr(T, u, r.status); throw new Error('src'); }
    const j = await r.json();
    tr(T, u, j && j.retCode !== undefined ? 'r' + j.retCode : j && j.code !== undefined && j.code !== '0' ? 'c' + j.code : Array.isArray(j) ? 'n' + j.length : j && Array.isArray(j.data) ? 'n' + j.data.length : 200);
    return j;
  } finally { clearTimeout(tm); }
}
const nums = k => [+k[1], +k[2], +k[3], +k[4], +k[5]];

// ---- crypto: Binance, then Bybit, then OKX, then MEXC (Binance's own format; it lists most of what Binance does)
const BN_NAT = ['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '6h', '8h', '12h', '1d', '3d', '1w', '1M'];
const BY_NAT = { '1m': '1', '3m': '3', '5m': '5', '15m': '15', '30m': '30', '1h': '60', '2h': '120', '4h': '240', '6h': '360', '12h': '720', '1d': 'D', '1w': 'W', '1M': 'M' };
const BY_SEC = { '1': 60, '3': 180, '5': 300, '15': 900, '30': 1800, '60': 3600, '120': 7200, '240': 14400, '360': 21600, '720': 43200, D: 86400, W: 604800, M: 2678400 };
const OK_NAT = { '1m': '1m', '3m': '3m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1H', '2h': '2H', '4h': '4H', '6h': '6Hutc', '12h': '12Hutc', '1d': '1Dutc', '3d': '3Dutc', '1w': '1Wutc', '1M': '1Mutc' };
const MX_NAT = { '1m': '1m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '60m', '4h': '4h', '1d': '1d', '1w': '1W', '1M': '1M' };
async function binanceRows(pair, iv, want, T, hosts = ['https://data-api.binance.vision', 'https://api.binance.com']) {
  for (const h of hosts) {
    // a long history: its pages are asked six at a time, each with its own start and end, the newest first. One after another
    // the four histories of a run (about 70 pages) took longer than a short look's own work (Omid Dabbaghchi Mokri, 2026-12-26)
    const sec = TFX[iv] || 0;
    if (SPAN.getStore() && want > 2000 && sec > 0 && sec <= DAY && DAY % sec === 0) {
      try {
        const N = pagesOf(want, 1000), top = Math.floor(Date.now() / 1000 / sec) * sec, page = p => { const z = top - p * 1000 * sec; return `&startTime=${(z - 999 * sec) * 1000}&endTime=${(z + sec) * 1000 - 1}`; };
        let rows = [];
        for (let p = 0; p < N; p += 6) {
          const got = await Promise.all(Array.from({ length: Math.min(6, N - p) }, (_, i) => getJ(`${h}/api/v3/klines?symbol=${pair}&interval=${iv}&limit=1000${page(p + i)}`, 8000, 0, T)));
          if (got.some(j => !Array.isArray(j))) throw new Error('src');
          for (const j of got) rows = j.map(k => [k[0] / 1000, ...nums(k)]).concat(rows);
          if (!got[got.length - 1].length || rows.length >= want + 1000) break;      // before the market's first day
        }
        if (rows.length) return rows;
      } catch { }                                                    // the pages one by one, as before
    }
    try {
      let rows = [], end = '';
      for (let p = 0; p < pagesOf(want, 1000) && rows.length < want; p++) {
        const j = await getJ(`${h}/api/v3/klines?symbol=${pair}&interval=${iv}&limit=1000${end}`, 6000, 0, T);
        if (!Array.isArray(j)) throw new Error('src');
        if (!j.length) break;
        rows = j.map(k => [k[0] / 1000, ...nums(k)]).concat(rows);
        if (j.length < 1000) break;
        end = '&endTime=' + (j[0][0] - 1);
      }
      if (rows.length) return rows;
    } catch { }
  }
  return [];
}
async function bybitRows(cat, sym, iv, want, start, T, stop = 0) {
  let rows = [], end = '';
  // with a start and no end Bybit answers the FIRST 1000 candles after it, not the newest: a quarterly future asked for more
  // than 1000 bars lost its last ones (4 days on 1 hour, a day on 15 minutes). So the span is asked window by window, each
  // with its own start and end, from the newest back (Omid Dabbaghchi Mokri, 2026-12-24)
  if (start) {
    const step = BY_SEC[iv] * 1000, a = start * 1000; let z = (stop || Math.floor(Date.now() / 1000)) * 1000;
    for (let p = 0; p < 12 && z >= a; p++) {
      const s0 = Math.max(a, z - 999 * step);
      const j = await getJ(`https://api.bybit.com/v5/market/kline?category=${cat}&symbol=${sym}&interval=${iv}&limit=1000&start=${s0}&end=${z}`, 8000, 0, T);
      const d = j && j.retCode === 0 && j.result && Array.isArray(j.result.list) ? j.result.list : null;
      if (!d) throw new Error('src');
      rows = d.slice().reverse().map(k => [+k[0] / 1000, ...nums(k)]).concat(rows);
      if (!d.length || s0 === a) break;
      z = s0 - 1;
    }
    return rows;
  }
  for (let p = 0; p < 10 && rows.length < want; p++) {
    const j = await getJ(`https://api.bybit.com/v5/market/kline?category=${cat}&symbol=${sym}&interval=${iv}&limit=1000${end}`, 8000, 0, T);
    const d = j && j.retCode === 0 && j.result && Array.isArray(j.result.list) ? j.result.list : null;
    if (!d) throw new Error('src');
    if (!d.length) break;
    rows = d.slice().reverse().map(k => [+k[0] / 1000, ...nums(k)]).concat(rows);
    if (d.length < 1000) break;
    end = '&end=' + (+d[d.length - 1][0] - 1);
  }
  return rows;
}
async function okxRows(inst, bar, want, T) {
  let rows = [], after = '';
  for (let p = 0; p < 8 && rows.length < want; p++) {
    const j = await getJ(`https://www.okx.com/api/v5/market/history-candles?instId=${inst}&bar=${bar}&limit=300${after}`, 6000, 0, T);
    const d = j && Array.isArray(j.data) ? j.data : [];
    if (!d.length) break;
    rows = d.slice().reverse().map(k => [+k[0] / 1000, ...nums(k)]).concat(rows);
    after = '&after=' + d[d.length - 1][0];
  }
  return rows;
}
async function cryptoRows(pair, tf, onlyBinance, T) {
  const srcs = [async () => { const p = planTf(tf, BN_NAT); return p ? { p, rows: await binanceRows(pair, p.base, barsN() * p.n + p.n, T) } : null; }];
  if (!onlyBinance && /USDT$/.test(pair)) srcs.push(
    async () => { const p = planTf(tf, Object.keys(BY_NAT)); return p ? { p, rows: await bybitRows('spot', pair, BY_NAT[p.base], 1000 * p.n + p.n, 0, T) } : null; },
    async () => { const p = planTf(tf, Object.keys(OK_NAT)); return p ? { p, rows: await okxRows(pair.replace(/USDT$/, '-USDT'), OK_NAT[p.base], 1000 * p.n + p.n, T) } : null; });
  srcs.push(async () => { const p = planTf(tf, Object.keys(MX_NAT)); return p ? { p, rows: await binanceRows(pair, MX_NAT[p.base], 1000 * p.n + p.n, T, ['https://api.mexc.com']) } : null; });
  const fix = r => (r.p.n === 1 ? dedupRows(r.rows) : rollUp(dedupRows(r.rows), tf));
  // daily and longer: Bybit's spot history starts in 2021 and OKX's in 2018, so both are asked and the longer history
  // is kept (the biggest sample for statistics such as seasonality); shorter timeframes take the first source that answers
  if (!onlyBinance && /USDT$/.test(pair) && LONG_TF.has(tf)) {
    try { const r = await srcs[0](); if (r && r.rows.length) return fix(r); } catch { }
    const got = await Promise.all([srcs[1], srcs[2]].map(f => f().then(r => (r && r.rows.length ? fix(r) : []), () => [])));
    const best = got.filter(x => x.length).sort((a, b) => a[0][0] - b[0][0] || b.length - a.length)[0];
    if (best) return best;
    srcs.splice(0, 3);
  }
  for (const f of srcs) {
    try { const r = await f(); if (r && r.rows.length) return fix(r); } catch { }
  }
  return [];
}
const LONG_TF = new Set(['1d', '3d', '1w', '1M']);

// ---- <BASE>_BS: Bitstamp's USD market (BITSTAMP:BTCUSD on TradingView), so his indicators run on the market the
// chart shows: Bitstamp's own candles, weeks and months made from its days (Omid Dabbaghchi Mokri)
const BS_NAT = { '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '6h': 21600, '12h': 43200, '1d': 86400, '3d': 259200 };
async function bsRows(base, tf, T) {
  const p = planTf(tf, Object.keys(BS_NAT)) || (tf === '1w' || tf === '1M' ? { base: '1d', n: 31 } : null); if (!p) return [];
  const pair = base.toLowerCase() + 'usd', step = BS_NAT[p.base], want = Math.min(4000, 1000 * p.n + p.n);
  let rows = [], end = 0;
  for (let k = 0; k < 4 && rows.length < want; k++) {
    const j = await getJ(`https://www.bitstamp.net/api/v2/ohlc/${pair}/?step=${step}&limit=1000${end ? '&end=' + end : ''}`, 8000, 0, T);
    const d = j && j.data && Array.isArray(j.data.ohlc) ? j.data.ohlc : []; if (!d.length) break;
    rows = d.map(o => [+o.timestamp, +o.open, +o.high, +o.low, +o.close, +o.volume]).concat(rows);
    if (d.length < 1000) break;
    end = +d[0].timestamp - step;
  }
  rows = dedupRows(rows);
  return BS_NAT[tf] === step ? rows : rollUp(rows, tf);
}

// ---- <BASE>_PERP: USDT perpetual futures (gold, silver, oil, index and share contracts too): Binance futures, then Bybit's
// linear perpetuals, then OKX's USDT swaps (OKX lists 1000PEPE as PEPE: its prices are scaled to the contract's unit)
async function fapiRows(pair, iv, want, T) {
  let rows = [], end = '';
  for (let p = 0; p < pagesOf(want, 1500) && rows.length < want; p++) {
    const j = await getJ(`https://fapi.binance.com/fapi/v1/klines?symbol=${pair}&interval=${iv}&limit=1500${end}`, 8000, 0, T);
    if (!Array.isArray(j)) throw new Error('src');
    if (!j.length) break;
    rows = j.map(k => [k[0] / 1000, ...nums(k)]).concat(rows);
    if (j.length < 1500) break;
    end = '&endTime=' + (j[0][0] - 1);
  }
  return rows;
}
async function perpRows(base, tf, T) {
  const pair = base + 'USDT', m = /^1000000/.test(base) ? 1e6 : /^1000/.test(base) ? 1e3 : 1, coin = base.replace(/^1000000|^1000/, '');
  const srcs = [
    async () => { const p = planTf(tf, BN_NAT); return p ? { p, rows: await fapiRows(pair, p.base, barsN() * p.n + p.n, T) } : null; },
    async () => { const p = planTf(tf, Object.keys(BY_NAT)); return p ? { p, rows: await bybitRows('linear', pair, BY_NAT[p.base], 1000 * p.n + p.n, 0, T) } : null; },
    async () => { const p = planTf(tf, Object.keys(OK_NAT)); return p ? { p, rows: (await okxRows(coin + '-USDT-SWAP', OK_NAT[p.base], 1000 * p.n + p.n, T)).map(r => [r[0], r[1] * m, r[2] * m, r[3] * m, r[4] * m, r[5]]) } : null; },
  ];
  for (const f of srcs) {
    try { const r = await f(); if (r && r.rows.length) return r.p.n === 1 ? dedupRows(r.rows) : rollUp(dedupRows(r.rows), tf); } catch { }
  }
  return [];
}

// ---- BTC_F1: Bybit's quarterlies (BTCUSD + H/M/U/Z + year), each bar from the contract still trading when it closes
const MCODE = { 3: 'H', 6: 'M', 9: 'U', 12: 'Z' };
function lastFri(y, m) { const d = new Date(Date.UTC(y, m, 0, 8)); while (d.getUTCDay() !== 5) d.setUTCDate(d.getUTCDate() - 1); return d.getTime() / 1000; }
function expiries(from, to) {
  const out = [];
  for (let y = new Date(from * 1000).getUTCFullYear() - 1; y < 2100; y++) for (let q = 3; q <= 12; q += 3) {
    const e = lastFri(y, q);
    if (e > from) { out.push({ e, code: MCODE[q] + String(y % 100).padStart(2, '0') }); if (e > to) return out; }
  }
  return out;
}
const FUT_NAT = ['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '6h', '12h', '1d', '1w', '1M'];
async function futRows(base, tf, now) {
  const p = planTf(tf, FUT_NAT);
  if (!p) return [];
  const bs = TFX[p.base], want = Math.min(1100 * p.n, bs >= DAY ? 1500 : 6000);
  const from = Math.max(now - want * bs, Date.UTC(2021, 0, 1) / 1000), ex = expiries(from, now + bs);
  const segs = ex.map((x, k) => ({ c: base + 'USD' + x.code, s: Math.max(from, k ? ex[k - 1].e - bs + 1 : from), z: Math.min(now, x.e - bs) })).filter(g => g.z >= g.s - bs).slice(-30);
  const got = await Promise.all(segs.map(g => bybitRows('inverse', g.c, BY_NAT[p.base], Math.ceil((g.z - g.s) / bs) + 2, g.s - bs, null, g.z).catch(() => [])));
  let out = [];
  for (let k = segs.length - 1; k >= 0; k--) {
    const g = segs[k], b = got[k].filter(r => r[0] >= g.s && r[0] <= g.z);
    if (!b.length) { if (k < segs.length - 1 && out.length) break; continue; }
    out = b.concat(out);
  }
  out = dedupRows(out);
  return p.n === 1 ? out : rollUp(out, tf);
}

// ---- tgju: the whole history at one resolution; weeks and months come back as days and are rolled up here
const TG_NAT = [[DAY, '1D'], [14400, '240'], [10800, '180'], [7200, '120'], [3600, '60'], [1800, '30'], [900, '15'], [600, '10'], [300, '5']];
async function tgHist(grade, res, from, now) {
  const j = await getJ(`https://dashboard-api.tgju.org/v1/tv2/history?symbol=${encodeURIComponent(grade)}&resolution=${res}&from=${from}&to=${now}`, 15000);
  if (!j || j.s !== 'ok' || !Array.isArray(j.t) || !j.t.length) throw new Error('src');
  return j;
}
// the site's own repairs of tgju's series (markets.js fixOpens and saneWicks), so a candle here is the one drawn there:
// a series that carries one fixed number as most days' open (the IME funds) opens each day at the close before it and
// leaves out the days that only carry that number; a candle's high and low always hold its open and close (Omid Dabbaghchi Mokri)
function fixOpens(j) {
  let n = j.t.length; if (n < 20 || !j.o || !j.c) return j;
  const cnt = new Map(); let best = 0, K = null;
  for (let i = 0; i < n; i++) { const k = j.o[i], c = (cnt.get(k) || 0) + 1; cnt.set(k, c); if (c > best) { best = c; K = k; } }
  if (best < n * 0.5) return j;
  const keep = []; for (let i = 0; i < n; i++) if (+j.c[i] !== +K) keep.push(i);
  if (keep.length >= 20 && keep.length < n) { for (const f of ['t', 'o', 'h', 'l', 'c', 'v']) if (j[f]) j[f] = keep.map(i => j[f][i]); n = j.t.length; }
  const ix = []; for (let i = 0; i < n; i++) ix.push(i);
  ix.sort((a, b) => j.t[a] - j.t[b]);
  const o = j.o.slice(), h = j.h.slice(), l = j.l.slice(); let prev = 0;
  for (const i of ix) {
    const c = +j.c[i]; if (!(c > 0)) continue;
    const op = prev > 0 ? prev : c, hi = Math.max(op, c), lo = Math.min(op, c);
    o[i] = op; h[i] = +j.h[i] !== +K && +j.h[i] >= hi && +j.h[i] <= hi * 1.15 ? +j.h[i] : hi; l[i] = +j.l[i] !== +K && +j.l[i] > 0 && +j.l[i] <= lo && +j.l[i] >= lo * 0.85 ? +j.l[i] : lo;
    prev = c;
  }
  j.o = o; j.h = h; j.l = l; return j;
}
const BODY_ONLY = { coin_blubber: 1 };
function saneWicks(j, grade) {
  if (!j || !j.c || !j.o) return j;
  const only = BODY_ONLY[grade], h = (j.h || j.c).slice(), l = (j.l || j.c).slice();
  for (let i = 0; i < j.c.length; i++) {
    let op = +j.o[i]; const c = +j.c[i]; if (!(c > 0)) continue; if (!(op > 0)) op = c;
    const hi = Math.max(op, c), lo = Math.min(op, c);
    h[i] = only || !(+h[i] >= hi) ? hi : +h[i]; l[i] = only || !(+l[i] > 0 && +l[i] <= lo) ? lo : +l[i];
  }
  j.h = h; j.l = l; return j;
}
// ---- GM_<ID>: the site's own market files (fear and greed, hash rate, longs and shorts …): days, and hours where a file has them
async function gmRows(key, tf) {
  if (!/^[A-Z0-9]{2,16}$/.test(key)) return [];
  const j = await getJ(`${SITE}/data/markets/${key}.json`, 15000);
  const mp = a => (Array.isArray(a) ? a : []).map(r => [+r[0], +r[1], +r[2], +r[3], +r[4], +r[5] || 0]).filter(r => r[0] > 0 && r[4] > 0);
  const sec = TFX[tf];
  if (sec < DAY) { const hb = dedupRows(mp(j && j.hbars)); return sec === 3600 ? hb : rollUp(hb, tf); }
  const d = dedupRows(mp(j && j.bars));
  return tf === '1d' ? d : rollUp(d, tf, true);
}
const FUND_FILE = new Set('GFAYAR GFMESGHAL GFLOTUSS GFALTON GFZAR GFZARFAM GFGANJ GFGOHAR GFNAAB GFNAFIS GFNAHAL GFROSGOLD GFKAHROBA'.split(' '));
async function irRows(key, tf, now) {
  const [grade, , div] = IRCAT[key], sec = TFX[tf];
  let res, nat;
  if (tf === '1w') { res = 'W'; nat = 604800; } else if (tf === '1M') { res = 'M'; nat = 2592000; }
  else { const r = TG_NAT.find(([s]) => s <= sec && sec % s === 0); if (!r) return []; [nat, res] = r; }
  const from = nat >= DAY ? 0 : Math.floor(now - 1200 * Math.max(nat, sec) * 1.7);
  const j = await tgHist(grade, res, from, now).catch(e => (from ? tgHist(grade, res, 0, now) : Promise.reject(e)));
  fixOpens(j); saneWicks(j, grade);
  let rows = [];
  for (let i = 0; i < j.t.length; i++) if (+j.c[i] > 0) rows.push([+j.t[i], j.o[i] / div, j.h[i] / div, j.l[i] / div, j.c[i] / div, 0]);
  rows = dedupRows(rows);
  if (FUND_FILE.has(key)) {                  // the days before tgju's page of the fund begins, as the site joins them (markets.js fundJoin)
    const f = await getJ(`${SITE}/data/funds/${key}.json?v=2`, 15000, 3600).catch(e => { if (key === 'GFLOTUSS') throw e; return null; });
    const b = (f && Array.isArray(f.bars) ? f.bars : []).filter(r => r && r[0] > 0 && r[4] > 0).map(r => [r[0] * DAY, +r[1], +r[2], +r[3], +r[4], 0]);
    if (b.length) rows = b.concat(key === 'GFLOTUSS' ? [] : rows.filter(r => r[0] > b[b.length - 1][0]));
  }
  if (rows.length > 8) {                     // tgju answers W and M with days: the step the series really has decides
    const g = []; for (let i = Math.max(1, rows.length - 60); i < rows.length; i++) g.push(rows[i][0] - rows[i - 1][0]);
    g.sort((a, b) => a - b); const med = g[g.length >> 1]; if (med > 0 && med < nat) nat = med;
  }
  return nat === sec ? rows : rollUp(rows, tf, true);
}

// ---- rates: tether in toman (tgju daily closes + today's price) and one tether in any other currency (the site's files)
function rateAt(pts, t, strict) {
  const n = pts.length; if (!n) return null;
  if (strict && t < pts[0][0] - 2 * DAY) return null;
  if (t <= pts[0][0]) return pts[0][1];
  if (t >= pts[n - 1][0]) return pts[n - 1][1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (pts[mid][0] <= t) lo = mid; else hi = mid; }
  const a = pts[lo], b = pts[hi]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
}
const RATES = new Map();     // in this isolate, ten minutes
async function cached(key, ms, make) {
  const e = RATES.get(key);
  if (e && Date.now() - e.at < ms) return e.p;
  const p = make().catch(err => { RATES.delete(key); throw err; });
  RATES.set(key, { at: Date.now(), p });
  return p;
}
const tomanRate = now => cached('irt', 600e3, async () => {
  const j = await tgHist('crypto-tether-irr', '1D', 0, now);
  const pts = [];
  for (let i = 0; i < j.t.length; i++) if (+j.c[i] > 0) pts.push([+j.t[i] + DAY, j.c[i] / 10]);
  pts.sort((a, b) => a[0] - b[0]);
  try {                                      // today's price, Tehran time
    const L = await getJ('https://api.tgju.org/v1/market/indicator/today-table-data/crypto-tether-irr?start=0&length=1', 6000);
    const r = L && L.data && L.data[0], p = r ? +String(r[0]).replace(/[^\d.]/g, '') : 0, m = r && /(\d\d):(\d\d):(\d\d)/.exec(String(r[1] || ''));
    if (p > 0) {
      const th = new Date((now + 12600) * 1000);
      let t = m ? Date.UTC(th.getUTCFullYear(), th.getUTCMonth(), th.getUTCDate(), +m[1], +m[2], +m[3]) / 1000 - 12600 : now;
      if (t > now + 120) t -= DAY;
      if (!pts.length || t > pts[pts.length - 1][0]) pts.push([t, p / 10]);
    }
  } catch { }
  if (!pts.length) throw new Error('rate');
  return pts;
});
const fxLatest = () => cached('fxl', 3600e3, () => getJ(SITE + '/data/fx/latest.json', 10000, 600));
function fxParse(j) {
  const out = []; if (!j || !Array.isArray(j.v) || !/^\d{4}-\d\d-\d\d$/.test(j.from || '')) return out;
  const t0 = Date.parse(j.from + 'T00:00:00Z') / 1000;
  for (let i = 0; i < j.v.length; i++) { const v = +j.v[i]; if (j.v[i] != null && v > 0 && Number.isFinite(v)) out.push([t0 + (i + 1) * DAY, v]); }
  return out;
}
const fxRate = code => cached('fx:' + code, 3600e3, async () => {
  if (!/^[A-Z]{3,4}$/.test(code)) throw new Error('rate');
  const [j, L] = await Promise.all([getJ(SITE + '/data/fx/' + code + '.json', 10000, 3600).catch(() => null), fxLatest().catch(() => null)]);
  const pts = fxParse(j), a = L && L.r && L.r[code];
  if (Array.isArray(a) && /^\d{4}-\d\d-\d\d$/.test(L.from || '')) {
    const t0 = Date.parse(L.from + 'T00:00:00Z') / 1000, end = pts.length ? pts[pts.length - 1][0] : -Infinity;
    for (let i = 1; i < a.length; i++) { const v = +a[i], t = t0 + i * DAY; if (a[i] != null && v > 0 && Number.isFinite(v) && t > end) pts.push([t, v]); }
  }
  if (!pts.length) throw new Error('rate');
  return pts;
});
const conv = (rows, tf, pts, strict) => {
  const half = TFX[tf] / 2, out = [];
  for (const r of rows) { const x = rateAt(pts, r[0] + half, strict); if (x) out.push([r[0], r[1] * x, r[2] * x, r[3] * x, r[4] * x, r[5]]); }
  return out;
};
// [day's close time, value], as the daily rates are
async function chainPts(key, T) {
  let j = null, e0 = null;
  try { j = await getJ('https://api.blockchain.info/charts/' + CHAIN[key] + '?timespan=all&format=json&sampled=false', 20000, 3600, T); } catch (e) { e0 = e; }
  const pts = (j && Array.isArray(j.values) ? j.values : []).filter(v => v && v.x > 0 && Number.isFinite(v.y) && v.y > 0).map(v => [Math.floor(v.x / DAY) * DAY + DAY, +v.y]);
  if (pts.length) return pts;
  if (!CH_SITE[key]) { if (e0) throw e0; return pts; }
  // blockchain.info did not answer: the site keeps the same blockchain.com series in its own files, in larger units
  // (EH/s, T, M$), so they are taken back to the units QUANDL:BCHAIN has (Omid Dabbaghchi Mokri)
  const f = await getJ(`${SITE}/data/markets/${key}.json`, 15000, 3600, T), m = CH_SITE[key];
  return (f && Array.isArray(f.bars) ? f.bars : []).filter(r => r && r[0] > 0 && +r[4] > 0).map(r => [Math.floor(r[0] / DAY) * DAY + DAY, +r[4] * m]);
}
const CH_SITE = { HRATE: 1e6, DIFF: 1e12, MIREV: 1e6 };
function dailyRows(pts, tf) {
  // a daily-only series asked for at a shorter timeframe: each bar carries the last day's value, as on TradingView
  if (TFX[tf] < DAY && pts.length) {
    const s = TFX[tf], end = Math.floor(Date.now() / 1000 / s) * s, out = [];
    let i = 0;
    for (let t = end - 1100 * s; t < end; t += s) { while (i + 1 < pts.length && pts[i + 1][0] <= t) i++; if (pts[i][0] <= t) { const v = pts[i][1]; out.push([t, v, v, v, v, 0]); } }
    return out;
  }
  const base = pts.map(([t, v]) => [t - DAY, v, v, v, v, 0]);
  return tf === '1d' ? base : rollUp(base, tf, true);
}
// ---- real forex candles: the site's store, data/fxo/<PAIR>/1h/<YYYY-MM>.json and 1d/<YYYY>.json, rows [t, o, h, l, c, v]
// (the forex day runs 17:00 to 17:00 New York; weeks start on Monday as on TradingView). null: the store has not got the pair
const fxoIndex = () => cached('fxo', 600e3, () => getJ(SITE + '/data/fxo/index.json', 10000));
function fxoChunks(base, a, b) {
  const d = new Date(a * 1000), e = new Date(b * 1000), out = [];
  let y = d.getUTCFullYear(), m = d.getUTCMonth();
  const ey = e.getUTCFullYear(), em = e.getUTCMonth();
  if (base === '15m') { for (let w = a - (((a - 345600) % 604800) + 604800) % 604800; w <= b; w += 604800) out.push(new Date(w * 1000).toISOString().slice(0, 10)); }
  else if (base === '1h') { while (y < ey || (y === ey && m <= em)) { out.push(y + '-' + String(m + 1).padStart(2, '0')); if (++m > 11) { m = 0; y++; } } }
  else for (; y <= ey; y++) out.push(String(y));
  return out;
}
// the forex day starts at 17:00 New York (daylight saving included); intraday bars of 2 hours and more start with it, as on
// TradingView and the brokers (4 hours: 17:00, 21:00, 01:00 … New York), and a day is dated by the day it ends on
const NYO = new Map();
let NYF = null;
function nyOff(t) {
  const k = Math.floor(t / DAY); if (NYO.has(k)) return NYO.get(k);
  let o = 18000;
  try {
    NYF = NYF || new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    const u = (k * DAY + 43200) * 1000, q = {};
    for (const p of NYF.formatToParts(new Date(u))) q[p.type] = +p.value;
    o = Math.round((u - Date.UTC(q.year, q.month - 1, q.day, q.hour % 24, q.minute)) / 1000);
  } catch { }
  NYO.set(k, o); if (NYO.size > 4000) NYO.delete(NYO.keys().next().value);
  return o;
}
function fxDay0(t) { const o = nyOff(t), s = t - o + 25200; return s - ((s % DAY) + DAY) % DAY - 25200 + o; }
const fxDayKey = t => fxDay0(t) + DAY - (((fxDay0(t) + DAY) % DAY) + DAY) % DAY;      // 00:00 UTC of the date the day ends on
function fxBucket(t, tf) {
  if (tf === '1d') return fxDayKey(t);
  if (tf === '1w') { const d = fxDayKey(t); return d - (((d - 345600) % 604800) + 604800) % 604800; }
  if (tf === '1M') return monthStart(fxDayKey(t));
  const s = TFX[tf]; if (s >= DAY) return null;
  const d0 = fxDay0(t); return d0 + Math.floor((t - d0) / s) * s;
}
function fxRoll(rows, tf) {
  const out = []; let cur = null;
  for (const r of rows) {
    const k = fxBucket(r[0], tf);
    if (!cur || cur[0] !== k) { cur = [k, r[1], r[2], r[3], r[4], r[5] || 0]; out.push(cur); }
    else { if (r[2] > cur[2]) cur[2] = r[2]; if (r[3] < cur[3]) cur[3] = r[3]; cur[4] = r[4]; cur[5] += r[5] || 0; }
  }
  return out;
}
// ---- the live bid of gold and silver: Swissquote's public quote feed, every 5 seconds, kept as 1-minute bars (three
// days, written to disk every two minutes so a restart keeps them). Only a quote whose own time moved counts: the market's
// weekend and daily break add no bar.
// The currency pairs of the store too (owner 2026-12-24), each about every 20 seconds, kept for a day: the store is
// one to several hours behind. (Omid Dabbaghchi Mokri)
const SQI = {}; for (const p of ['XAUUSD', 'XAGUSD', ...FXR]) SQI[p] = p.slice(0, 3) + '/' + p.slice(3);
const SPOT = new Map(), SPOT_KEEP = 3 * DAY, keepOf = p => (METAL.has(p) ? SPOT_KEEP : DAY);
const SPOT_FX = Object.keys(SQI).filter(p => !METAL.has(p)); let spotI = 0;
let spotDir = null, spotTimer = null, spotSaved = 0;
async function spotRead(pair) {
  const j = await getJ('https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/' + SQI[pair], 6000);
  if (!Array.isArray(j)) return null;
  for (const p of j) {
    const L = p && Array.isArray(p.spreadProfilePrices) ? p.spreadProfilePrices : [];
    const q = L.find(x => x && x.spreadProfile === 'prime') || L[0];
    if (q && +q.bid > 0 && +p.ts > 0) return { t: Math.floor(+p.ts / 1000), bid: +q.bid };
  }
  return null;
}
function spotPut(pair, t, px) {
  let e = SPOT.get(pair); if (!e) SPOT.set(pair, e = { bars: [], last: 0 });
  if (!(t > e.last)) return; e.last = t;
  const m = t - t % 60, b = e.bars[e.bars.length - 1];
  if (b && b[0] === m) { if (px > b[2]) b[2] = px; if (px < b[3]) b[3] = px; b[4] = px; b[5]++; }
  else if (!b || m > b[0]) { e.bars.push([m, px, px, px, px, 1]); while (e.bars.length && e.bars[0][0] < t - keepOf(pair)) e.bars.shift(); }
}
async function spotTick() {
  const now = [...METAL]; for (let i = 0; i < Math.ceil(SPOT_FX.length / 4); i++) now.push(SPOT_FX[spotI++ % SPOT_FX.length]);
  await Promise.all(now.map(async pair => { try { const q = await spotRead(pair); if (q && q.t <= Date.now() / 1000 + 60) spotPut(pair, q.t, q.bid); } catch { } }));
  if (spotDir && Date.now() - spotSaved > 120e3) {
    spotSaved = Date.now();
    try { const fs = await import('node:fs/promises'); const o = {}; for (const [k, v] of SPOT) o[k] = v; await fs.writeFile(spotDir + '/spot.json.tmp', JSON.stringify(o)); await fs.rename(spotDir + '/spot.json.tmp', spotDir + '/spot.json'); } catch { }
  }
}
async function spotStart(dir) {
  if (spotTimer) return; spotDir = dir || null;
  if (spotDir) { try { const fs = await import('node:fs/promises'); const o = JSON.parse(await fs.readFile(spotDir + '/spot.json', 'utf8')); for (const k of Object.keys(SQI)) if (o[k] && Array.isArray(o[k].bars)) SPOT.set(k, { bars: o[k].bars.filter(b => Array.isArray(b) && b.length === 6 && b[0] > Date.now() / 1000 - keepOf(k)), last: +o[k].last || 0 }); } catch { } }
  spotTimer = setInterval(() => { spotTick().catch(() => { }); }, 5000);
  spotTick().catch(() => { });
}
// the live bars after `from` (the end of what the store holds), in the chart's timeframe
function spotRows(pair, tf, from) {
  const e = SPOT.get(pair); if (!e) return [];
  return fxRoll(e.bars.filter(b => b[0] >= from).map(b => [b[0], b[1], b[2], b[3], b[4], 0]), tf);
}
async function fxoRows(pair, tf, now, T) {
  const ix = await fxoIndex().catch(() => null), sec = TFX[tf];
  const base = sec >= DAY ? '1d' : M15.has(pair) && (sec < 3600 || sec % 3600) ? '15m' : '1h';
  const e = ix && ix.s && ix.s[pair] && ix.s[pair][base];
  if (!Array.isArray(e) || !(e[0] > 0) || !(e[1] >= e[0]) || e[1] < now - 5 * DAY) return null;      // not filled in yet
  const bsec = base === '1d' ? DAY : base === '15m' ? 900 : 3600, need = Math.min(120000, Math.ceil(barsN() * 1.1) * Math.ceil(TFX[tf] / bsec));
  const keys = fxoChunks(base, e[0], e[1]), newest = keys[keys.length - 1];
  let got = [];
  for (let i = keys.length - 1; i >= 0 && got.length < need; i--) {
    const k = keys[i], u = `${SITE}/data/fxo/${pair}/${base}/${k}.json`;
    const a = await cached(u, k === newest ? 600e3 : 6 * 3600e3, () => getJ(u, 15000, 0, T)).catch(() => null);
    if (!Array.isArray(a)) { if (k === newest) return null; break; }
    got = a.filter(x => Array.isArray(x) && x[0] > 0 && x[4] > 0).map(x => [+x[0], +x[1], +x[2], +x[3], +x[4], +x[5] || 0]).concat(got);
  }
  got.sort((p, q) => p[0] - q[0]);
  let out = tf === base ? got : sec < DAY ? fxRoll(got, tf) : rollUp(got, tf, false);
  // gold and silver: the store's last bars and the bar still open, from the live bid (the store ends an hour or two back)
  if (M15.has(pair) && SPOT.has(pair)) {
    const q = ix.s[pair]['15m'], h = ix.s[pair]['1h'];
    const from = Math.max(Array.isArray(q) ? q[1] + 900 : 0, Array.isArray(h) ? h[1] + 3600 : 0), live = from ? spotRows(pair, tf, from) : [];
    for (const r of live) {
      const p = out[out.length - 1];
      if (p && p[0] === r[0]) { if (r[2] > p[2]) p[2] = r[2]; if (r[3] < p[3]) p[3] = r[3]; p[4] = r[4]; }
      else if (!p || r[0] > p[0]) out.push(r);
    }
  }
  return out;
}
function crossRows(pa, pb, tf) {
  const Q = new Map(pb), base = [];
  for (const [t, va] of pa) { const vb = Q.get(t); if (va > 0 && vb > 0) { const v = vb / va; base.push([t - DAY, v, v, v, v, 0]); } }
  return tf === '1d' ? base : rollUp(base, tf, true);
}

// ---- outside the exchanges (see EXT): each answer is kept a while, these sources are slow and limit how often they are asked
async function cmcGlobal(hourly, now) {
  return cached('cmc:' + (hourly ? 'h' : 'd'), hourly ? 900e3 : 3 * 3600e3, async () => {
    const span = hourly ? 40 * DAY : 360 * DAY, start = hourly ? now - 200 * DAY : Date.UTC(2013, 3, 28) / 1000, out = [];
    for (let a = start; a < now; a += span) {
      const j = await getJ(`https://api.coinmarketcap.com/data-api/v3/global-metrics/quotes/historical?format=chart&interval=${hourly ? '1h' : '1d'}&timeStart=${a}&timeEnd=${Math.min(now, a + span)}`, 15000).catch(() => null);
      for (const q of (j && j.data && Array.isArray(j.data.quotes) ? j.data.quotes : [])) {
        const u = Array.isArray(q.quote) ? q.quote[0] : null, t = Date.parse(q.timestamp) / 1000;
        if (u && t > 0 && +u.totalMarketCap > 0) out.push({ t, tot: +u.totalMarketCap, alt: +u.altcoinMarketCap, btcd: +q.btcDominance, ethd: +q.ethDominance });
      }
    }
    if (!out.length) throw new Error('src');
    return out.sort((a, b) => a.t - b.t);
  });
}
const usdtCap = now => cached('cmc:usdt', 3 * 3600e3, async () => {
  const out = [];
  for (let a = Date.UTC(2015, 1, 25) / 1000; a < now; a += 360 * DAY) {
    const j = await getJ(`https://api.coinmarketcap.com/data-api/v3/cryptocurrency/historical?id=825&convertId=2781&timeStart=${a}&timeEnd=${Math.min(now, a + 360 * DAY)}&interval=1d`, 15000).catch(() => null);
    for (const q of (j && j.data && Array.isArray(j.data.quotes) ? j.data.quotes : [])) { const t = Date.parse(q.timeClose) / 1000, v = q.quote && +q.quote.marketCap; if (t > 0 && v > 0) out.push([t, v]); }
  }
  if (!out.length) throw new Error('src');
  return out.sort((a, b) => a[0] - b[0]);
});
async function cmcRows(what, tf, now) {
  const g = await cmcGlobal(TFX[tf] < DAY, now), u = what === 'usdtd' ? await usdtCap(now) : null, base = [];
  for (const x of g) {
    const v = what === 'tot' ? x.tot : what === 'alt' ? x.alt : what === 'alt3' ? x.alt - x.tot * x.ethd / 100 : what === 'btcd' ? x.btcd : what === 'ethd' ? x.ethd : (rateAt(u, x.t) || 0) / x.tot * 100;
    if (v > 0 && Number.isFinite(v)) base.push([x.t, v, v, v, v, 0]);
  }
  return rollUp(base, tf);
}
const cmPts = (metric, now) => cached('cm:' + metric, 3 * 3600e3, async () => {
  let url = `https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=${metric}&frequency=1d&page_size=10000&start_time=2010-07-18`;
  const out = [];
  for (let p = 0; p < 4 && url; p++) {
    const j = await getJ(url, 20000);
    for (const r of (j && Array.isArray(j.data) ? j.data : [])) { const t = Date.parse(r.time) / 1000, v = +r[metric]; if (t > 0 && v > 0) out.push([t, v]); }
    url = j && typeof j.next_page_url === 'string' && j.next_page_url.startsWith('https://community-api.coinmetrics.io/') ? j.next_page_url : '';
  }
  if (!out.length) throw new Error('src');
  return out.sort((a, b) => a[0] - b[0]);
});
// realized cap: Coin Metrics' free data has no CapRealUSD, but its market cap ÷ MVRV is exactly that
async function rcapPts(now) {
  const [mc, mv] = await Promise.all([cmPts('CapMrktCurUSD', now), cmPts('CapMVRVCur', now)]);
  const M = new Map(mv);
  return mc.filter(([t]) => M.get(t) > 0).map(([t, v]) => [t, v / M.get(t)]);
}
// open interest of a Binance USDT perpetual (TradingView's BINANCE:XXXUSDT.P_OI), in coins; Binance keeps the last 30 days
const OI_NAT = ['1d', '12h', '6h', '4h', '2h', '1h', '30m', '15m', '5m'];
async function oiRows(coin, tf, T) {
  const per = OI_NAT.find(x => TFX[tf] % TFX[x] === 0);
  if (!per || !/^[A-Z0-9]{2,8}$/.test(coin)) return [];
  const pts = []; let end = 0;
  for (let pg = 0; pg < 3; pg++) {
    const j = await getJ('https://fapi.binance.com/futures/data/openInterestHist?symbol=' + coin + 'USDT&period=' + per + '&limit=500' + (end ? '&endTime=' + end : ''), 15000, 300, T);
    const a = Array.isArray(j) ? j.filter(r => r && r.timestamp > 0 && +r.sumOpenInterest > 0) : [];
    if (!a.length) break;
    for (const r of a) pts.push([Math.floor(r.timestamp / 1000), +r.sumOpenInterest]);
    end = Math.min(...a.map(r => r.timestamp)) - 1;
    if (a.length < 500) break;
  }
  const base = dedupRows(pts.map(([t, v]) => [t, v, v, v, v, 0]));
  return rollUp(base, tf);
}
const Y_NAT = { '1m': ['1m', '7d'], '5m': ['5m', '60d'], '15m': ['15m', '60d'], '30m': ['30m', '60d'], '1h': ['60m', '730d'], '1d': ['1d', 'max'], '1w': ['1wk', 'max'], '1M': ['1mo', 'max'] };
async function yahooRows(ysym, tf, T) {
  const p = planTf(tf, Object.keys(Y_NAT)); if (!p) return [];
  const [iv, range] = Y_NAT[p.base];
  let j = null;
  for (const h of ['query1', 'query2']) { try { j = await getJ(`https://${h}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ysym)}?range=${range}&interval=${iv}&includePrePost=false`, 12000, 0, T); break; } catch { } }
  const r = j && j.chart && Array.isArray(j.chart.result) ? j.chart.result[0] : null, q = r && r.indicators && r.indicators.quote && r.indicators.quote[0];
  if (!r || !q || !Array.isArray(r.timestamp)) return [];
  const day = TFX[p.base] >= DAY, rows = [];
  for (let i = 0; i < r.timestamp.length; i++) {
    const o = q.open[i], h = q.high[i], l = q.low[i], c = q.close[i];
    if ([o, h, l, c].every(x => x != null && x > 0)) rows.push([day ? (p.base === '1M' ? monthStart(r.timestamp[i]) : Math.floor(r.timestamp[i] / DAY) * DAY) : r.timestamp[i], o, h, l, c, +q.volume[i] || 0]);
  }
  const out = dedupRows(rows);
  return p.n === 1 ? out : rollUp(out, tf);
}

// every bar a symbol has at a timeframe, the one still open now last, oldest first, as [openMs, o, h, l, c, v, closeMs]; [] when there is none
// a market whose source has days only, asked by a script's request.security at a timeframe under a day (Kurdistani RSI
// Helper asks 4H on gold funds and on fear and greed): each day is laid over that day's bars, so the last of them, the one
// a daily chart reads, carries the day itself, as TradingView gives a daily-only symbol (Omid Dabbaghchi Mokri)
async function spreadRows(sym, tf, now, T = null) {
  const k = kindOf(sym), sec = TFX[tf];
  if (!k || !(sec > 0 && sec < DAY) || DAY % sec || !tfOk(k, '1d')) return null;
  const d = await marketRows(sym, '1d', now, T); if (!d || !d.length) return d;
  const n = DAY / sec, out = [];
  for (const r of d.slice(-Math.ceil(barsN() * 1.1 / n) - 1)) {
    const t0 = Math.floor(r[0] / 1000);
    for (let i = 0; i < n; i++) { const t = t0 + i * sec; if (t > now) break; out.push([t * 1000, r[1], r[2], r[3], r[4], r[5] / n, (t + sec) * 1000]); }
  }
  return out.slice(-barsN());
}
async function marketRows(sym, tf, now, T = null) {
  const k = kindOf(sym);
  if (!tfOk(k, tf)) return null;
  // a site file that has no hours: its days, laid over the hours
  if (k.kind === 'gm' && TFX[tf] < DAY) { const g = await gmRows(k.key, tf); if (!g.length) return spreadRows(sym, tf, now, T); }
  let rows = [];
  if (k.kind === 'usdt') {
    rows = await cryptoRows(k.base + 'USDT', tf, false, T);
    // 1000SHIB, 1000PEPE …: futures names; when no spot market has that name, the coin itself × 1000
    const m = !rows.length && /^(1000000|10000|1000|1M)([A-Z0-9]{2,10})$/.exec(k.base);
    if (m) { const x = m[1] === '1M' ? 1e6 : +m[1]; rows = (await cryptoRows(m[2] + 'USDT', tf, false, T)).map(r => [r[0], r[1] * x, r[2] * x, r[3] * x, r[4] * x, r[5] / x]); }
  }
  else if (k.kind === 'perp') rows = await perpRows(k.base, tf, T);
  else if (k.kind === 'bs') rows = await bsRows(k.base, tf, T);
  else if (k.kind === 'ext') rows = k.src === 'cmc' ? await cmcRows(k.what, tf, now) : k.src === 'oi' ? await oiRows(k.what, tf, T)
    : k.src === 'cm' ? dailyRows((k.what === 'RCAP' ? await rcapPts(now) : await cmPts(k.what, now)).map(([t, v]) => [t + DAY, v]), tf) : await yahooRows(k.what, tf, T);
  else if (k.kind === 'pair') {
    rows = await cryptoRows(k.pair, tf, true, T);
    // a pair no exchange lists (SHIBBTC): the two coins' USDT markets divided bar by bar
    const m = !rows.length && /^([A-Z0-9]{2,12})(BTC|ETH|BNB)$/.exec(k.pair);
    if (m && m[1] !== m[2]) {
      const [a, b] = await Promise.all([cryptoRows(m[1] + 'USDT', tf, false, T), cryptoRows(m[2] + 'USDT', tf, false, T)]);
      const B = new Map(b.map(r => [r[0], r]));
      for (const r of a) { const d = B.get(r[0]); if (!d || !(d[1] > 0 && d[2] > 0 && d[3] > 0 && d[4] > 0)) continue;
        const o = r[1] / d[1], h = r[2] / d[2], l = r[3] / d[3], c = r[4] / d[4]; rows.push([r[0], o, Math.max(o, h, l, c), Math.min(o, h, l, c), c, r[5]]); }
    }
  }
  else if (k.kind === 'fut') rows = await futRows(k.base, tf, now);
  else if (k.kind === 'ir') rows = await irRows(k.key, tf, now);
  else if (k.kind === 'gm') rows = await gmRows(k.key, tf);
  else if (k.kind === 'irt') { const [r, pts] = await Promise.all([cryptoRows(k.base + 'USDT', tf), tomanRate(now)]); rows = conv(r, tf, pts, false); }
  else if (k.kind === 'fiat') { const [r, pts] = await Promise.all([cryptoRows(k.base + 'USDT', tf), fxRate(k.cur)]); rows = conv(r, tf, pts, true); }
  else if (k.kind === 'fxr') rows = dailyRows(await fxRate(k.cur), tf);
  else if (k.kind === 'chain') rows = dailyRows(await chainPts(k.key, T), tf);
  else if (k.kind === 'fx2' && FXR.has(k.a + k.b) && (rows = await fxoRows(k.a + k.b, tf, now, T))) { }
  else if (k.kind === 'fx2' && TFX[tf] < DAY) rows = [];
  else if (k.kind === 'fx2') { const [a, b] = await Promise.all([fxRate(k.a === 'USD' ? 'USDT' : k.a), fxRate(k.b === 'USD' ? 'USDT' : k.b)]); rows = crossRows(a, b, tf); }
  const out = [];
  for (const [t, o, h, l, c, v] of rows) {
    if (!(t > 0) || ![o, h, l, c].every(x => Number.isFinite(x) && x > 0)) continue;
    const ct = closeT(t, tf);
    if (t > now || (out.length && t * 1000 <= out[out.length - 1][0])) continue;        // a bar not opened yet; today's open bar is kept
    out.push([t * 1000, o, Math.max(h, o, c), Math.min(l, o, c), c, Number.isFinite(v) ? v : 0, ct * 1000]);
  }
  return out.slice(-barsN());
}

// the markets to pick from: coins by market cap (CoinGecko), only those the site has a logo for and Binance trades
async function universe() {
  const [logos, ticks, cg1, cg2, lat, byb] = await Promise.all([
    getJ(SITE + '/data/logos/index.json', 10000, 3600).catch(() => null),
    getJ('https://data-api.binance.vision/api/v3/ticker/price', 10000).catch(() => null),
    getJ('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1', 10000).catch(() => null),
    getJ('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=2', 10000).catch(() => null),
    fxLatest().catch(() => null),
    getJ('https://api.bybit.com/v5/market/tickers?category=spot', 10000).catch(() => null)]);
  const bybList = byb && byb.result && Array.isArray(byb.result.list) ? byb.result.list.filter(x => x && /^[A-Z0-9]{1,12}USDT$/.test(x.symbol)) : [];
  // what trades: Binance's list, or Bybit's when Binance turns the server away
  const onBn = Array.isArray(ticks) ? new Set(ticks.filter(x => x && /^[A-Z0-9]{1,12}USDT$/.test(x.symbol)).map(x => x.symbol.slice(0, -4)))
    : bybList.length ? new Set(bybList.map(x => x.symbol.slice(0, -4))) : null;
  const rank = new Map();
  let cg = [].concat(Array.isArray(cg1) ? cg1 : [], Array.isArray(cg2) ? cg2 : []);
  // market cap from CoinGecko; when it says no, CoinPaprika's ranking (free, no key)
  if (cg.length < 100) { const cp = await getJ('https://api.coinpaprika.com/v1/tickers', 15000, 3600).catch(() => null); if (Array.isArray(cp)) cg = cp.filter(c => c && c.rank > 0).sort((a, b) => a.rank - b.rank).slice(0, 600); }
  for (const c of cg) {
    const s = String((c && c.symbol) || '').toUpperCase(); if (/^[A-Z0-9]{1,12}$/.test(s) && !rank.has(s)) rank.set(s, rank.size);
  }
  // and if both say no, Bybit's 24-hour turnover (busiest first) still puts the big coins on top
  if (!rank.size) for (const x of bybList.slice().sort((a, b) => (+b.turnover24h || 0) - (+a.turnover24h || 0))) { const s = x.symbol.slice(0, -4); if (!rank.has(s)) rank.set(s, rank.size); }
  let coins = (Array.isArray(logos) ? logos : []).map(String).filter(s => /^[A-Z0-9]{1,12}$/.test(s) && s !== 'USDT' && (!onBn || onBn.has(s)));
  coins.sort((a, b) => (rank.has(a) ? rank.get(a) : 1e6) - (rank.has(b) ? rank.get(b) : 1e6) || (a < b ? -1 : 1));
  if (!coins.length) throw new Error('universe');
  const cur = Object.keys((lat && lat.r) || {}).filter(c => /^[A-Z]{3}$/.test(c)).sort();
  return { coins, ranked: rank.size > 0, fut: FUTC, ir: Object.entries(IRCAT).map(([k, v]) => [k, v[1], v[4]]), fx2: FXP, cur, tfs: TF_IDS };
}

// the newest bid of gold, silver and the currency pairs and when it was read, for the site's price chip in every page's header and the lists of /market/ (Omid Dabbaghchi Mokri, 2026-12-23)
function spotNow() { const o = {}; for (const [k, e] of SPOT) { const b = e.bars[e.bars.length - 1]; if (b && e.last > 0 && b[4] > 0) o[k] = { p: b[4], t: e.last }; } return o; }

// The history TradingView works a script out on: at least `min` bars (20,000 on Omid's own plan), from the first day of
// that month on timeframes under an hour and of that year from an hour up (read on his chart on 2026-12-24: BTCUSDT 15m from
// May 1, 1h from Jan 1, 2024, 4h and 1d from the first bar the exchange has). Omid Dabbaghchi Mokri
function deepBars(tf, now, min = 20000) {
  const sec = tf === '1M' ? 2592000 : TFX[tf], d = new Date((now - min * sec) * 1000);
  if (min < 20000) return Math.max(1000, min);
  if (d.getUTCFullYear() < 2010) return Math.ceil((now - Date.UTC(2010, 0, 1) / 1000) / sec) + 1;
  const from = Date.UTC(d.getUTCFullYear(), sec < 3600 ? d.getUTCMonth() : 0, 1) / 1000;
  return Math.max(1000, Math.min(30000, Math.floor(now / sec) - Math.ceil(from / sec) + 1));
}
const deepRows = (sym, tf, now, min) => SPAN.run({ n: deepBars(tf, now, min) }, () => marketRows(sym, tf, now, []));
export { marketRows, deepRows, deepBars, spreadRows, universe, kindOf, tfOk, TFX, TF_IDS, SYM_RE, spotStart, spotNow, M15, FXR, METAL, IRCAT };
