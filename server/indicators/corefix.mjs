// Changes the runner page's engine code (runner-core.js) in memory, on this server only, before the page runs it.
// None of them changes what Omid's code means: they only let the engine (PineTS 0.13.1) run code that TradingView
// already runs. His code is never read, kept or sent by this file; it only rewrites the runner's own functions.
//   1. Pine v4: a script's own *variable* named like a built-in (atr = atr(14)) no longer stops the call being renamed
//   2. Pine v4: names that v5 reserves (range, text, …) used as the script's own names get a trailing _
//   3. for int i = 0 to n / for float x in a: the type word is dropped (the engine's parser does not take it)
//   4. invisible characters outside strings and comments (no-break space, zero-width joiners, direction marks, BOM)
//   5. input.int: whole numbers written as 100.0 or 1e3 become 100 and 1000; a v4 input() with a fractional
//      minval, maxval or step is a float input
//   6. error notes: names of old built-ins are shown (they say what is missing, never anything of his code)
//   7. markets TradingView names outside the exchanges: CRYPTOCAP totals and dominance, US indices and ETFs, BTC
//      network data, MVRV, XBT, 1000SHIB-style coins and A/B ratio tickers
export const CORE_VER = '2026-12-12b';   // a new one makes the server check the vault's failing scripts again
export const CORE_FIXES = [
  // 1 + 2: own functions only block a rename; v5 reserved names
  ["  const ren = (s, from, to) => own.has(from) ? s : s.replace(",
   "  const ownFn = new Set(); for (const m of s.matchAll(/^\\s*([A-Za-z_]\\w*)\\s*\\([^\\n]*?\\)\\s*=>/gm)) ownFn.add(m[1]);\n"
   + "  const ren = (s, from, to) => ownFn.has(from) ? s : s.replace("],
  ["  s = s.replace(/\\bresolution(\\s*=(?!=))/g, 'timeframe$1')",
   "  for (const n of V5_RESERVED) if (own.has(n) || new RegExp('[(,]\\\\s*' + n + '\\\\s*[,)]').test(s)) s = s.replace(new RegExp('(^|[^\\\\w.])' + n + '\\\\b(?!\\\\s*\\\\.)', 'g'), (m, p, off, all) => {\n"
   + "    const after = all.slice(off + m.length), before = all.slice(0, off + p.length);\n"
   + "    if (/^\\s*=(?!=)/.test(after) && /[(,]\\s*$/.test(before)) return m;   // a named argument (label.new(text = …))\n"
   + "    if (/^\\s*\\(/.test(after) && !ownFn.has(n)) return m;                  // a call of the built-in\n"
   + "    return p + n + '_';\n  });\n"
   + "  s = s.replace(/\\bresolution(\\s*=(?!=))/g, 'timeframe$1')"],
  ["const V4_TA_VAR = ",
   "const V5_RESERVED = ['catch', 'class', 'do', 'ellipse', 'is', 'polygon', 'range', 'return', 'struct', 'text', 'throw', 'try'];\nconst V4_TA_VAR = "],
  // 5 (v4 part): a fractional minval/maxval/step makes the input a float one
  ["      if (/^-?\\d+$/.test(d)) kind = 'int';",
   "      if (/^-?\\d+$/.test(d)) kind = keepA.some(x => /^\\s*(minval|maxval|step)\\s*=\\s*-?\\d*\\.\\d*[1-9]/.test(x)) ? 'float' : 'int';"],
  // 3 + 4 + 5: before every run, v4 or not
  ["  code = constInputs(code);\n  const pt = new PineTS(",
   "  code = fixLoopsChars(code);\n  code = constInputs(code);\n  const pt = new PineTS("],
  ["function constInputs(code) {",
   "function fixLoopsChars(code) {\n"
   + "  const { o, keep } = hide(code);\n"
   + "  let s = o.replace(/[\\u00a0\\u1680\\u2000-\\u200a\\u202f\\u205f\\u3000]/g, ' ').replace(/[\\u200b-\\u200f\\u202a-\\u202e\\u2060-\\u2064\\u2066-\\u2069\\ufeff]/g, '');\n"
   + "  const T = '(?:int|float|bool|string|color|label|line|box|table|linefill|polyline|chart\\\\.point|\\\\w+(?:<[\\\\w<>, .]+>)?)';\n"
   + "  s = s.replace(new RegExp('(^|[^\\\\w.])for(\\\\s+)' + T + '\\\\s+([A-Za-z_]\\\\w*)(\\\\s*=(?!=)|\\\\s+in\\\\b)', 'g'), (m, p, sp, v, tail) => p + 'for' + sp + v + tail);\n"
   + "  s = s.replace(new RegExp('(^|[^\\\\w.])for(\\\\s*)\\\\[\\\\s*(?:' + T + '\\\\s+)?([A-Za-z_]\\\\w*)\\\\s*,\\\\s*(?:' + T + '\\\\s+)?([A-Za-z_]\\\\w*)\\\\s*\\\\]', 'g'), (m, p, sp, a, b) => p + 'for' + sp + '[' + a + ', ' + b + ']');\n"
   + "  s = eachCall(s, 'input.int', (t, at, p, { args }) => {\n"
   + "    let ch = false;\n"
   + "    const tx = args.map((a, i) => { const x = t.slice(a.s, a.e), m = /^(\\s*(?:(?:defval|minval|maxval|step)\\s*=\\s*)?)(-?)(\\d+)(?:\\.0*)?(?:e(\\d{1,2}))?(\\s*)$/i.exec(x);\n"
   + "      if (!m || (i > 0 && !m[1].includes('=')) || !(/\\./.test(x) || m[4])) return x;\n"
   + "      ch = true; return m[1] + m[2] + String(+m[3] * Math.pow(10, +(m[4] || 0))) + m[5]; });\n"
   + "    return ch ? t.slice(at, p) + '(' + tx.join(',') + ')' : null;\n  });\n"
   + "  s = ownReserved(s);\n"
   + "  return s === o ? code : unhide(s, keep);\n}\n"
   // names the engine reserves (range, text, …) used as the script's own names in any version: a trailing _ (type fields left alone)
   + "function ownReserved(s) {\n"
   + "  const L = s.split('\\n'), inT = []; let t = false;\n"
   + "  for (let i = 0; i < L.length; i++) { if (/^(?:export\\s+)?type\\s+\\w+/.test(L[i])) { t = true; inT[i] = true; continue; } if (t && /^\\s+\\S/.test(L[i])) { inT[i] = true; continue; } if (/\\S/.test(L[i])) t = false; inT[i] = false; }\n"
   + "  const plain = L.map((x, i) => (inT[i] ? '' : x)).join('\\n');\n"
   + "  for (const n of V5_RESERVED) {\n"
   + "    if (!new RegExp('(^|[^\\\\w.])' + n + '\\\\b').test(plain)) continue;\n"
   + "    const fn = new RegExp('^\\\\s*(?:export\\\\s+|method\\\\s+)*' + n + '\\\\s*\\\\([^\\\\n]*\\\\)\\\\s*=>', 'm').test(plain);\n"
   + "    const own = fn || new RegExp('^\\\\s*(?:(?:var|varip)\\\\s+)?(?:[A-Za-z_][\\\\w.]*(?:<[^>\\\\n]*>)?\\\\s+)?' + n + '\\\\s*(?::=|=(?!=))', 'm').test(plain)\n"
   + "      || new RegExp('(^|[^\\\\w.])for\\\\s+' + n + '\\\\b').test(plain) || new RegExp('\\\\[[\\\\w\\\\s,]*\\\\b' + n + '\\\\b[\\\\w\\\\s,]*\\\\]\\\\s*(?::=|=(?!=))').test(plain)\n"
   + "      || L.some((x, i) => !inT[i] && (/^\\s*(?:export\\s+|method\\s+)*\\w+\\s*\\(([^\\n]*)\\)\\s*=>/.exec(x) || [])[1] !== undefined && new RegExp('(^|[(,]\\\\s*)(?:[A-Za-z_][\\\\w.]*(?:<[^>]*>)?\\\\s+)?' + n + '\\\\s*(?:=[^,)]*)?\\\\s*(?:[,)]|$)').test(/^\\s*(?:export\\s+|method\\s+)*\\w+\\s*\\(([^\\n]*)\\)\\s*=>/.exec(x)[1] + ')'));\n"
   + "    if (!own) continue;\n"
   + "    for (let i = 0; i < L.length; i++) {\n"
   + "      if (inT[i]) continue;\n"
   + "      L[i] = L[i].replace(new RegExp('(^|[^\\\\w.])' + n + '\\\\b(?!\\\\s*\\\\.)', 'g'), (m, p, off, all) => {\n"
   + "        const after = all.slice(off + m.length), before = (i ? L.slice(Math.max(0, i - 3), i).join('\\n') + '\\n' : '') + all.slice(0, off + p.length);\n"
   + "        if (/^\\s*=(?!=)/.test(after) && /[(,]\\s*$/.test(before)) return m;\n"
   + "        if (/^\\s*\\(/.test(after) && !fn) return m;\n"
   + "        return p + n + '_';\n      });\n    }\n  }\n"
   + "  // a field of the script's own type named so (string text): the field, its .uses and Type.new(name = …) get the _\n"
   + "  let tn = '';\n"
   + "  const fields = new Map();\n"
   + "  for (let i = 0; i < L.length; i++) { const h = /^(?:export\\s+)?type\\s+(\\w+)/.exec(L[i]); if (h) { tn = h[1]; continue; } if (!inT[i]) continue;\n"
   + "    const f = /^(\\s+(?:[A-Za-z_][\\w.]*(?:<[^>]*>)?\\s+)?)([A-Za-z_]\\w*)(\\s*(?:=|$))/.exec(L[i]);\n"
   + "    if (f && V5_RESERVED.includes(f[2])) { L[i] = f[1] + f[2] + '_' + L[i].slice(f[1].length + f[2].length); if (!fields.has(f[2])) fields.set(f[2], new Set()); fields.get(f[2]).add(tn); } }\n"
   + "  let out = L.join('\\n');\n"
   + "  for (const [n, types] of fields) {\n"
   + "    out = out.replace(new RegExp('\\\\.' + n + '\\\\b(?!\\\\s*\\\\()', 'g'), '.' + n + '_');\n"
   + "    for (const T of types) out = eachCall(out, T + '.new', (t, at, p, { args }) => {\n"
   + "      let ch = false; const tx = args.map(x => { const v = t.slice(x.s, x.e), m = new RegExp('^(\\\\s*)' + n + '(\\\\s*=(?!=))').exec(v); if (!m) return v; ch = true; return m[1] + n + '_' + v.slice(m[1].length + n.length); });\n"
   + "      return ch ? t.slice(at, p) + '(' + tx.join(',') + ')' : null; });\n"
   + "  }\n"
   + "  return out;\n}\n"
   + "function constInputs(code) {"],
  // 6: old built-in names in error notes
  ["const MSG_WORDS = ",
   "const OLD_NAMES = new Set(('alma atr bb bbw cci change cmo cog correlation cross crossover crossunder cum dev dmi ema falling highest highestbars hma kc kcw linreg lowest lowestbars macd median mfi mode mom percentrank pivothigh pivotlow range rising rma roc rsi sar sma stdev stoch supertrend swma tsi valuewhen variance vwma wma wpr barssince vwap tr obv accdist iii nvi pvi pvt wad wvad '\n"
   + "  + 'abs acos asin atan avg ceil cos exp floor log log10 max min pow random round sign sin sqrt sum tan todegrees toradians security financial quandl tostring tonumber heikinashi renko tickerid study '\n"
   + "  + 'offset red green blue lime aqua orange purple yellow white black gray silver maroon navy olive teal fuchsia period interval isintraday isdaily isweekly ismonthly n when constructor prototype context').split(' '));\n"
   + "const MSG_WORDS = "],
  ["    if (q) out.push(FEAT_NS.test(q[1]) || FEAT_WORDS.has(q[1]) ? '\"' + q[1] + '\"' : '…');",
   "    if (q) out.push(FEAT_NS.test(q[1]) || FEAT_WORDS.has(q[1]) || OLD_NAMES.has(q[1]) ? '\"' + q[1] + '\"' : '…');"],
  // 7: markets
  ["export function toSite(t) {\n  let s = String(t || '').toUpperCase().trim().replace(/^[A-Z0-9_]+:/, '');\n",
   "const EXT_TV = { TOTAL: 'E_TOTAL', TOTAL2: 'E_TOTAL2', TOTAL3: 'E_TOTAL3', 'BTC.D': 'E_BTCD', 'ETH.D': 'E_ETHD', 'USDT.D': 'E_USDTD',\n"
   + "  NDX: 'E_NDX', NAS100: 'E_NDX', US100: 'E_NDX', SPX: 'E_SPX', SPX500: 'E_SPX', US500: 'E_SPX', DJI: 'E_DJI', VIX: 'E_VIX', DXY: 'E_DXY', US10Y: 'E_US10Y',\n"
   + "  QQQ: 'E_QQQ', SPY: 'E_SPY', BITB: 'E_BITB', IBIT: 'E_IBIT', GBTC: 'E_GBTC', FBTC: 'E_FBTC', ARKB: 'E_ARKB', HODL: 'E_HODL', ETHA: 'E_ETHA', MSTR: 'E_MSTR', COIN: 'E_COIN',\n"
   + "  BTC_MVRV: 'E_MVRV', BTC_MARKETCAP: 'CH_MKTCP', BTC_HASHRATE: 'CH_HRATE', BTC_DIFFICULTY: 'CH_DIFF', BTC_TXCOUNT: 'CH_NTRAN', BTC_SUPPLY: 'CH_TOTBC',\n"
   + "  BTC_MARKETCAPREAL: 'E_RCAP', BTC_REALIZEDCAP: 'E_RCAP', BTCW: 'E_BTCW', BTCO: 'E_BTCO', BRRR: 'E_BRRR', EZBC: 'E_EZBC', DEFI: 'E_DEFI', BITO: 'E_BITO',\n"
   + "  ETHE: 'E_ETHE', FETH: 'E_FETH', ETHW: 'E_ETHW', CETH: 'E_CETH', EZET: 'E_EZET', QETH: 'E_QETH', ETHV: 'E_ETHV' };\n"
   + "export function toSite(t) {\n  let s = String(t || '').toUpperCase().trim().replace(/^[A-Z0-9_]+:/, '');\n"
   + "  if (EXT_TV[s]) return EXT_TV[s];\n"
   + "  const oi = /^([A-Z0-9]{2,8})USDT\\.P_OI$/.exec(s); if (oi) return 'E_OI' + oi[1];\n"
   + "  if (/^XBT/.test(s)) s = 'BTC' + s.slice(3);\n"],
  // ratio tickers (BTCUSDT/XAUUSD): each part fetched as usual, divided bar by bar where both have the bar
  ["  rows(t, tf) {\n    const ha = isHA(t), s = toSite(plainTicker(t));\n",
   "  rows(t, tf) {\n"
   + "    const rt = !isHA(t) && !toSite(plainTicker(t)) && /^\\s*([^\\/*()+\\-\\s]+)\\s*\\/\\s*([^\\/*()+\\-\\s]+)\\s*$/.exec(plainTicker(t));\n"
   + "    if (rt) {\n      const rk = 'R|' + rt[1] + '|' + rt[2] + '|' + tf;\n"
   + "      if (!this.cache.has(rk)) this.cache.set(rk, Promise.all([this.rows(rt[1], tf), this.rows(rt[2], tf)]).then(([a, b]) => {\n"
   + "        const B = new Map(b.map(k => [k.openTime, k])), o = [];\n"
   + "        for (const k of a) { const d = B.get(k.openTime); if (!d || !(d.open > 0 && d.high > 0 && d.low > 0 && d.close > 0)) continue;\n"
   + "          const op = k.open / d.open, cl = k.close / d.close, hi = k.high / d.high, lo = k.low / d.low;\n"
   + "          o.push({ ...k, open: op, high: Math.max(op, cl, hi, lo), low: Math.min(op, cl, hi, lo), close: cl, volume: 0 }); }\n"
   + "        return o; }));\n      return this.cache.get(rk);\n    }\n"
   + "    const ha = isHA(t), s = toSite(plainTicker(t));\n"],
  ["const SITE_RE = /^(?:[A-Z0-9]{1,12}(?:_[A-Z]{3}|_F1|_IRT)|IR_[A-Z0-9]{2,12}|FX_[A-Z]{6}|X_[A-Z0-9]{5,20}|CH_[A-Z]{4,6})$/;",
   "const SITE_RE = /^(?:[A-Z0-9]{1,12}(?:_[A-Z]{3}|_F1|_IRT)|IR_[A-Z0-9]{2,12}|FX_[A-Z]{6}|X_[A-Z0-9]{5,20}|CH_[A-Z]{4,6}|E_[A-Z0-9]{2,10})$/;"],
  // v4 built-in variables that became namespaced in v5 (tickerid, period, isintraday …), when the script has no own name for them
  ["  for (const n of V4_TA_VAR) if (!own.has(n))",
   "  for (const [n, to] of Object.entries({ tickerid: 'syminfo.tickerid', period: 'timeframe.period', interval: 'timeframe.multiplier', isintraday: 'timeframe.isintraday', isdaily: 'timeframe.isdaily', isweekly: 'timeframe.isweekly', ismonthly: 'timeframe.ismonthly', isdwm: 'timeframe.isdwm' }))\n"
   + "    if (!own.has(n)) s = s.replace(new RegExp('(^|[^\\\\w.])' + n + '\\\\b(?!\\\\s*(?:\\\\(|=(?!=)|:=))', 'g'), (m, p, off, all) => /[(,]\\s*$/.test(all.slice(0, off + p.length)) && /^\\s*=(?!=)/.test(all.slice(off + m.length)) ? m : p + to);\n"
   + "  for (const n of V4_TA_VAR) if (!own.has(n))"],
  // an undeclared name: the line it is on, given as Pine's own names there and a masked shape (his names become x, values 0)
  [" e.feat = featuresAt(code, m ? +m[1] : 0); } catch { } }",
   " e.feat = featuresAt(code, m ? +m[1] : 0);\n"
   + "      const q = /Undeclared identifier \"([A-Za-z_]\\w{0,40})\"/.exec(msg);\n"
   + "      if (q) { const ln = lineOfName(code, q[1]); if (ln) { e.ln = ln; e.feat = featuresAt(code, ln); e.shape = shapeAt(code, ln); } } } catch { } }"],
  ["function featuresAt(code, line) {",
   "function lineOfName(code, n) {\n"
   + "  const L = code.split('\\n'), re = new RegExp('(^|[^\\\\w.])' + n + '\\\\b');\n"
   + "  for (let i = 0; i < L.length; i++) if (re.test(L[i].replace(/\"(?:[^\"\\\\\\n]|\\\\.)*\"|'(?:[^'\\\\\\n]|\\\\.)*'/g, '\"\"').replace(/\\/\\/.*$/, ''))) return i + 1;\n"
   + "  return 0;\n}\n"
   + "const SHAPE_KW = new Set('if else for to by in while switch var varip and or not true false na type method export import int float bool string color array matrix map'.split(' '));\n"
   + "function shapeAt(code, line) {\n"
   + "  const l = String(code.split('\\n')[line - 1] || '').replace(/\"(?:[^\"\\\\\\n]|\\\\.)*\"|'(?:[^'\\\\\\n]|\\\\.)*'/g, '\"\"').replace(/\\/\\/.*$/, '');\n"
   + "  return l.replace(/\\b\\d[\\d.]*(?:e[-+]?\\d+)?\\b/gi, '0').replace(/[A-Za-z_][\\w.]*/g, w => (FEAT_NS.test(w) || FEAT_WORDS.has(w) || OLD_NAMES.has(w) || SHAPE_KW.has(w) ? w : 'x')).replace(/\\s+/g, ' ').trim().slice(0, 140);\n}\n"
   + "function featuresAt(code, line) {"],
  ["return { kind: 'undeclared', line, feat: e.feat,",
   "return { kind: 'undeclared', line: line || e.ln, shape: e.shape, feat: e.feat,"],
  // a library that does not have a function the script calls (another version of it): the library's public function name
  ["  if (name === 'SyntaxError' || /transpil|parse|unexpected token/i.test(msg))",
   "  { const lf = /Could not find function or function reference \"\\w+\\.([A-Za-z_]\\w{0,40})\": library \"([\\w\\/.-]{1,80})\" does not export it/.exec(msg); if (lf) return { kind: 'libfn', fn: lf[1], lib: lf[2] }; }\n"
   + "  if (name === 'SyntaxError' || /transpil|parse|unexpected token/i.test(msg))"],
  // words of JavaScript's own runtime messages
  ["new Set(('the a an of to in on at ",
   "new Set(('read reading properties property undefined null setting length bounds index the a an of to in on at "],
];
export function patchCore(body) {
  const missed = [];
  for (const [a, b] of CORE_FIXES) { if (body.includes(a)) body = body.replace(a, () => b); else missed.push(a.slice(0, 40)); }
  return { body, missed };
}
