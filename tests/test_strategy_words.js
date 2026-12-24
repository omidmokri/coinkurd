/* Author: Omid Dabbaghchi Mokri. node tests/test_strategy_words.js — the strategy lab's plain-words reader: what people write in Persian,
   Sorani, Kurmanji and English, and the rule it must become. Format: text | in | out | rest (coin tf side sl/tp/hold from), '' = not checked. */
const SW = require('../assets/strategy-words.js');
const o = x => x.k === 'num' ? String(x.v) : x.k === 'reg' ? x.v : x.k + (x.p || ''), f = (l, m) => l.map(c => o(c.a) + ' ' + c.op + ' ' + o(c.b)).join(m === 'any' ? ' | ' : ' & ');
let n = 0, bad = 0; const eq = (a, b, m) => { n++; if (a !== b) { bad++; console.log('✗', m, '\n   got :', a, '\n   want:', b); } };
const C = [
  // Persian
  ['سقف ۲۰ روزه را با حجم ۱٫۵ برابر میانگین شکست، اتریوم بخر. زیر میانگین ۲۰ بفروش. حد ضرر ۸٪', 'close > hh20 & vr20 > 1.5', 'close < sma20', { coin: 'ETH', sl: 8 }],
  ['وقتی کف ۱۰ روزه رو با حجم بالا بشکنه شورت', 'close < ll10 & vr20 > 1.5', '', { side: 'short' }],
  ['کاتێک لوتکەی ٢٠ ڕۆژە بە قەبارەی دوو هێندەی ناوەندی بشکێنێت بکڕە', 'close > hh20 & vr20 > 2', ''],
  ['Buy when RSI is below 30 and price is above the 200-day average, sell when RSI is above 60, stop 8%', 'rsi14 < 30 & close > sma200', 'rsi14 > 60', { sl: 8 }],
  ['buy when price crosses above the 50 day average, sell when it closes below the 20-day exponential average', 'close xa sma50', 'close < ema20'],
  ['وقتی RSI زیر ۳۰ رفت بخر و وقتی بالای ۶۰ رفت بفروش، حد ضرر ۵ درصد', 'rsi14 < 30', 'rsi14 > 60', { sl: 5, side: 'long' }],
  ['بخر وقتی قیمت بالای میانگین ۲۰۰ روزه است و RSI زیر ۴۰. بفروش وقتی RSI بالای ۶۰', 'close > sma200 & rsi14 < 40', 'rsi14 > 60'],
  ['روی اتریوم ۴ ساعته، اگه میانگین ۵۰ میانگین ۲۰۰ رو از پایین قطع کرد بخر، استاپ ۴٪ تارگت ۲ برابر ریسک', 'sma50 xa sma200', '', { coin: 'ETH', tf: '4h', sl: 4, tp: 8 }],
  ['خرید در ترس شدید، خروج وقتی ترس و طمع بالای ۶۵ شد، از سال ۱۳۹۹', 'fng < 25', 'fng > 65', { from: '2020-03-21' }],
  ['اگه بیت‌کوین در ۳ روز ۱۰ درصد ریخته باشه بخر و بعد از ۵ روز ببند', 'ret3 < -10', '', { hold: 5, coin: 'BTC' }],
  ['وقتی MACD خط سیگنالش رو رو به بالا قطع کرد بخر، وقتی رو به پایین قطع کرد خارج شو', 'macd xa macds', 'macd xb macds'],
  ['وقتی قیمت زیر باند پایین بولینگر رفت بخر، با حد سود ۴ و حد ضرر ۳', 'close < bbl20', '', { sl: 3, tp: 4 }],
  ['خرید اتریوم وقتی سقف ۲۰ روزه بشکنه و حجم بیشتر از ۱/۵ برابر میانگین باشه؛ خروج وقتی کف ۱۰ روزه بشکنه', 'close > hh20 & vr20 > 1.5', 'close < ll10', { coin: 'ETH' }],
  ['RSI کمتر از ۳۰ و بازار صعودی، خرید. فروش: RSI بیشتر از ۷۰', 'rsi14 < 30 & rule is bull', 'rsi14 > 70'],
  ['شورت وقتی RSI بالای ۷۸ رفت، خروج وقتی RSI زیر ۵۰ اومد، حد ضرر ۴٪', 'rsi14 > 78', 'rsi14 < 50', { side: 'short', sl: 4 }],
  ['سولانا هفتگی: وقتی قیمت بالای EMA 20 بود بخر، زیرش رفت بفروش', 'close > ema20', 'close < ema20', { coin: 'SOL', tf: '1w' }],
  ['وقتی میانگین نمایی ۹ میانگین نمایی ۲۱ را رو به بالا قطع کرد بخر و برعکس شد بفروش', 'ema9 xa ema21', 'ema9 xb ema21'],
  ['تقاطع طلایی بخر، تقاطع مرگ بفروش', 'sma50 xa sma200', 'sma50 xb sma200'],
  ['اشباع فروش در روند صعودی بخر، اشباع خرید بفروش', 'rsi14 < 30 & close > sma200', 'rsi14 > 70'],
  ['قیمت ۱۰٪ زیر میانگین ۲۰۰ باشه بخر، حد سود ۱۵ درصد', 'dist200 < -10', '', { tp: 15 }],
  ['وقتی RSI از ۳۰ کمتر شد یا ترس شدید بود بخر. وقتی RSI به بالای ۵۵ رسید بفروش', 'rsi14 < 30 | fng < 25', 'rsi14 > 55'],
  ['فاندینگ منفی و قیمت بالای میانگین ۵۰: خرید؛ حداکثر ۷ روز نگه دار', 'fund < 0 & close > sma50', '', { hold: 7 }],
  ['وقتی کندل سبز بود و حجم بالا بود بخر، بعد از ۳ کندل ببند', 'close > open & vr20 > 1.5', '', { hold: 3 }],
  ['دوج‌کوین: شکست سقف ۵۵ روزه بخر. شکست کف ۲۰ روزه بفروش. حد ضرر ۸', 'close > hh55', 'close < ll20', { coin: 'DOGE', sl: 8 }],
  ['وقتی واگرایی دیدی بخر', '', ''],
  ['وقتی RSI برگشت بالای ۳۰ بخر، حد ضرر ۵ درصد، ریسک به ریوارد ۱ به ۳', 'rsi14 xa 30', '', { sl: 5, tp: 15 }],
  ['وقتی ATR زیر ۲ درصد بود و قیمت سقف ۲۰ روزه رو شکست بخر، حد ضرر ۵', 'atr14 < 2 & close > hh20', '', { sl: 5 }],
  ['کارمزد ۰.۰۵ درصد. وقتی RSI 7 زیر 20 بود بخر، بالای 50 بفروش', 'rsi7 < 20', 'rsi7 > 50', { fee: 0.05 }],
  // Sorani
  ['کاتێک RSI لە ٣٠ کەمتر بوو بکڕە و کاتێک لە ٦٠ زیاتر بوو بیفرۆشە، سنووری زیان ٥٪', 'rsi14 < 30', 'rsi14 > 60', { sl: 5 }],
  ['لە سۆلانا بکڕە کاتێک نرخ لە سەرووی ناوەندی ٥٠ بێت و قەبارە ٢ هێندەی ناوەند بێت، دەرچوون دوای ١٠ ڕۆژ', 'close > sma50 & vr20 > 2', '', { coin: 'SOL', hold: 10 }],
  ['بیتکۆین ٤ کاتژمێری: کاتێک ناوەندی ٥٠ لە خوارەوە ناوەندی ٢٠٠ ببڕێت بکڕە، سنووری زیان ٤٪، ئامانج ٨٪', 'sma50 xa sma200', '', { coin: 'BTC', tf: '4h', sl: 4, tp: 8 }],
  ['بکڕە لە ترسی زۆردا نا، کاتێک ترس و تەماح لە خوار ٢٠ بێت. بفرۆشە کاتێک ترس و تەماح لە سەرووی ٧٠ بێت', 'fng < 20', 'fng > 70'],
  ['کاتێک نرخ لەسەر ناوەندی ٢٠٠ بوو و RSI لە ژێر ٤٠ بوو بکڕە، کاتێک RSI لە سەرووی ٦٥ بوو دەربچۆ', 'close > sma200 & rsi14 < 40', 'rsi14 > 65'],
  ['شۆرت بکە کاتێک RSI لە ٨٠ زیاتر بێت، دەربچۆ کاتێک لە ٥٠ کەمتر بێت، ستۆپ ٥٪', 'rsi14 > 80', 'rsi14 < 50', { side: 'short', sl: 5 }],
  ['شکاندنی لوتکەی ٢٠ ڕۆژە بکڕە، شکاندنی بنی ١٠ ڕۆژە بفرۆشە', 'close > hh20', 'close < ll10'],
  ['کاتێک لوتکەی ٥٥ ڕۆژە بشکێنێت بکڕە، سنووری زیان ٧', 'close > hh55', '', { sl: 7 }],
  ['ئیتەریۆم: یەکتربڕینی زێڕین بکڕە، پێچەوانە بوو بفرۆشە', 'sma50 xa sma200', 'sma50 xb sma200', { coin: 'ETH' }],
  ['کاتێک MACD لە هێڵی سیگناڵ زیاتر بێت بکڕە و کاتێک کەمتر بێت بفرۆشە', 'macd > macds', 'macd < macds'],
  ['بکڕە کاتێک نرخ لە خوار بۆلینگەری خوارەوە بێت، بفرۆشە کاتێک نرخ لە سەرووی ناوەندی ٢٠ بێت', 'close < bbl20', 'close > sma20'],
  ['زیادە فرۆشتن و دۆخی بەرزبوونەوە: بکڕە. زیادە کڕین: بفرۆشە', 'rsi14 < 30 & rule is bull', 'rsi14 > 70'],
  // Kurmanji
  ['Dema RSI ji 30 kêmtir bû bikire, dema ji 60 zêdetir bû bifiroşe, stop 5%', 'rsi14 < 30', 'rsi14 > 60', { sl: 5 }],
  ['Bikire dema biha li ser EMA 50 be û RSI li jêr 45 be. Bifiroşe dema RSI li ser 65 be', 'close > ema50 & rsi14 < 45', 'rsi14 > 65'],
  ['Eger biha ji navînî 200 zêdetir be bikire, stop 6%, armanc 12%', 'close > sma200', '', { sl: 6, tp: 12 }],
  ['bitcoin 4h: golden cross bikire, berevajî bifiroşe', 'sma50 xa sma200', 'sma50 xb sma200', { tf: '4h' }],
  ['kurt dema RSI li ser 80 be, derkeve dema RSI li jêr 50 be, stop 4', 'rsi14 > 80', 'rsi14 < 50', { side: 'short', sl: 4 }],
  // English
  ['buy bitcoin when price breaks the 20-day high with volume 2x average, exit when price closes below the 20 sma, stop 8%', 'close > hh20 & vr20 > 2', 'close < sma20', { sl: 8 }],
  ['Buy when the 50 ema crosses above the 200 ema and sell when it crosses below', 'ema50 xa ema200', 'ema50 xb ema200'],
  ['short when rsi(14) > 78 on 4h, cover when rsi < 50, stop loss 4%, take profit 6%, max 30 bars', 'rsi14 > 78', 'rsi14 < 50', { side: 'short', tf: '4h', sl: 4, tp: 6, hold: 30 }],
  ['buy sol if it dropped 15% in 7 days or rsi below 25; exit after 10 days; stop 10%', 'ret7 < -15 | rsi14 < 25', '', { coin: 'SOL', hold: 10, sl: 10 }],
  ['buy when price is 10% below the 200 day moving average, target 2R, stop 5%', 'dist200 < -10', '', { sl: 5, tp: 10 }],
  ['sell when rsi above 70 and price below 200 sma, stop 5, target 10', 'rsi14 > 70 & close < sma200', '', { side: 'short', sl: 5, tp: 10 }],
  ['enter long: golden cross. exit: death cross', 'sma50 xa sma200', 'sma50 xb sma200'],
  ['Buy the macd crossing above its signal line, exit on the opposite', 'macd xa macds', 'macd xb macds'],
  ['long when close crosses above upper bollinger band, exit when close crosses below the 20 sma', 'close xa bbu20', 'close xb sma20'],
  ['buy extreme fear, sell when fear and greed is above 65, since 2020', 'fng < 25', 'fng > 65', { from: '2020-01-01' }],
  ['Buy when RSI(2) is below 10 and price is above the 200-day moving average. Sell when RSI(2) is above 70.', 'rsi2 < 10 & close > sma200', 'rsi2 > 70'],
  ['on the daily chart buy eth oversold in an uptrend, sell overbought', 'rsi14 < 30 & close > sma200', 'rsi14 > 70', { coin: 'ETH', tf: '1d' }],
  ['go long if volume is above average and green candle, hold for 5 days', 'vr20 > 1 & close > open', '', { hold: 5 }],
  ['buy when negative funding and bull market, take profit 8%, stop 4%', 'fund < 0 & rule is bull', '', { sl: 4, tp: 8 }],
  ['Buy new 55-day highs; exit on 20-day low break; 1h chart', 'close > hh55', '', { tf: '1d' }],
  ['weekly bitcoin: buy above 20 ema, sell below 20 ema', 'close > ema20', 'close < ema20', { tf: '1w' }],
  ['buy when 1.5% above open? no: price rose 5% in 1 day, exit after 2 weeks', '', '', { hold: 14 }],
  ['buy when ichimoku cloud breaks', '', ''],
  ['Buy when ATR(14) is under 3% and price crosses above the 50 sma; reward 3 to 1 risk; stop loss of 2.5%', 'atr14 < 3 & close xa sma50', '', { sl: 2.5 }],
  ['xrp 4 hour: buy when ema 9 > ema 21, exit when ema 9 < ema 21', 'ema9 > ema21', 'ema9 < ema21', { coin: 'XRP', tf: '4h' }],
  ['short bitcoin when price breaks the 20 day low, buy back when price breaks the 10 day high', 'close < ll20', 'close > hh10', { side: 'short' }],
  ['Buy dips: price fell more than 7% in 2 days while above the 200 sma, target 6%, stop 6%', 'ret2 < -7 & close > sma200', '', { sl: 6, tp: 6 }],
  ['buy when rsi crosses above 30, sell when rsi crosses above 70', 'rsi14 xa 30', 'rsi14 xa 70'],
  ['bnb: long above sma 100, fee 0.1%, target 3x risk, stop 3%', 'close > sma100', '', { coin: 'BNB', sl: 3, tp: 9 }]
];
C.forEach(([t, a, b, x]) => { const r = SW.parse(t), s = r.st; if (a) eq(f(s.entry, s.entryMode), a, 'in: ' + t); if (b) eq(f(s.exit, s.exitMode), b, 'out: ' + t); for (const k in x || {}) eq(s[k], x[k], k + ': ' + t); });
const P = SW.parse, has = (r, k) => r.notes.some(x => x[0] === k);
eq(P('وقتی واگرایی دیدی بخر').ok, false, 'an unknown tool is not guessed'); eq(P('وقتی واگرایی دیدی بخر').miss.join(), 'واگرایی', 'and is named'); eq(P('buy when ichimoku cloud breaks').miss.includes('ichimoku'), true, 'ichimoku named');
eq(P('سلام خوبی؟').ok, false, 'small talk is no rule'); eq(has(P('buy when rsi < 30, target 2R'), 'n_r'), true, 'a target in R needs a stop'); eq(P('buy when rsi < 30, target 2R').st.tp, 0, 'and no number is made up');
eq(has(P('buy when rsi < 30'), 'n_noexit'), true, 'no way out is said'); eq(has(P('1h chart: buy when rsi < 30 stop 5'), 'n_tf'), true, 'a timeframe the lab does not have'); eq(P('buy when rsi < 30 banana split').left.includes('banana'), true, 'words left unread are shown');
eq(P('x'.repeat(9000)).ok, false, 'very long text'); eq(P(null).ok, false, 'null'); for (const j of ['(((', '%%% 5% 5%', 'rsi rsi rsi < < <', '<img src=x onerror=1>', '۹۹۹۹۹۹۹۹۹۹ زیر']) { let ok = true; try { P(j); } catch (e) { ok = false; } eq(ok, true, 'does not break: ' + j); }
eq(P('buy eth when rsi < 30', { coin: 'SOL', tf: '4h' }).st.tf, '4h', 'what is not said stays as the form had it');
eq(P('میانگین ۵۰ میانگین ۲۰۰ رو قطع کرد بخر').ok, false, 'a cross without a direction is not guessed'); eq(P('میانگین ۵۰ میانگین ۲۰۰ رو قطع کرد بخر').miss.length, 1, 'and is shown');
// the page's own example sentences are read whole, in every language
{ const T = require('fs').readFileSync(require('path').join(__dirname, '../assets/strategy-plus.js'), 'utf8').split('\n').slice(38, 56).join('\n').split(/\n  function /)[0], L = [...T.matchAll(/'([^'\n]{25,})'/g)].map(m => m[1]).filter(t => !/[{}]/.test(t)); eq(L.length, 9, 'nine examples'); L.forEach(t => { const r = P(t); eq(r.ok && !r.left.length && !r.miss.length && r.st.entry.length > 0, true, 'example read whole: ' + t); }); }
// every number typed in another way
['rsi < ۳۰', 'rsi < ٣٠', 'rsi زیر ۳۰'].forEach(t => eq(f(P('buy ' + t).st.entry), 'rsi14 < 30', t));
console.log(bad ? `${bad} of ${n} failed` : `ok: ${n} checks (${C.length} sentences)`); process.exit(bad ? 1 : 0);
