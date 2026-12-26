// Author: Omid Dabbaghchi Mokri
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
//   8. a script's own function named like its own type or a library alias: the function gets a new name (__f)
//   9. drawings made with force_overlay = true (labels, lines, boxes, …): the engine keeps them apart (__labels_overlay__
//      and the like) and the runner read only the usual ones; TradingView draws them on the price chart, so they are read
//      with the others, and FO lists them for a script that has a pane of its own
// Kurdistan Omid D Mokri is shown as the copy published on TradingView (version 2, 2026-11-10) draws it, measured 2026-12-26 on
// BTCUSDT 1h and 1d. In memory only, for this one script only; if the place is not found exactly once, nothing changes. A new
// published version needs a new comparison. Written into the page as text: uses nothing from outside. Omid Dabbaghchi Mokri
export const asPublished = function asPublished(s) {
  if (typeof s !== 'string' || !s.includes('Trades in the backtest come from') || !s.includes('CLONE: min touches')) return s;   // two setting names only it has
  const L = s.split('\n'), ind = x => /^[ \t]*/.exec(x)[0].replace(/\t/g, '    ').length, put = x => (/^\s*(\w+)\.set\(/.exec(x) || [])[1], at = [];
  for (let i = 2; i + 3 < L.length; i++) {
    const d = ind(L[i]), w = put(L[i - 1]);
    if (!w || put(L[i - 2]) !== w || ind(L[i - 1]) !== d || ind(L[i - 2]) !== d || !/^\s*if\s/.test(L[i]) || !/^\s*if\s/.test(L[i + 2]) || ind(L[i + 2]) !== d) continue;
    if (put(L[i + 1]) !== w || put(L[i + 3]) !== w || ind(L[i + 1]) <= d || ind(L[i + 3]) <= d) continue;
    let j = i + 4; while (j < L.length && !L[j].trim()) j++;
    if (j >= L.length || ind(L[j]) < d) at.push(i);
  }
  if (at.length !== 1) return s;
  for (let k = 0; k < 4; k++) L[at[0] + k] = '';
  return L.join('\n');
};
export const CORE_VER = '2026-12-23a';   // a new one makes the server check the vault's failing scripts again
export const CORE_FIXES = [
  // 9: drawings made with force_overlay = true are read too when the script itself sits on the price chart
  ["  const live = (k, max) => { const row = ctx.plots && ctx.plots[k] && ctx.plots[k].data; const all = []; for (const r of Array.isArray(row) ? row : []) for (const z of Array.isArray(r && r.value) ? r.value : []) if (z && !z._deleted) all.push(z); return all.slice(-Math.max(1, Math.min(500, max | 0 || 50))); };",
   "  const live = (k, max) => { { const sc = (ctx.strategy && ctx.strategy.config || {})['max_' + String(k).replace(/_/g, '') + '_count'] | 0; if (sc > 50) max = Math.max(max | 0, sc); } const all = []; for (const kk of [k, k.replace(/__$/, '_overlay__')]) { const row = ctx.plots && ctx.plots[kk] && ctx.plots[kk].data; for (const r of Array.isArray(row) ? row : []) for (const z of Array.isArray(r && r.value) ? r.value : []) if (z && !z._deleted) all.push(z); } return all.slice(-(5 + Math.max(1, Math.min(500, max | 0 || 50)))); };"],
  // labels the chart does not show: how many the script made, deleted, or left without a place (a time or a price),
  // with a few of their texts, kept in the scene as LD so the reason can be read from the result alone
  ["  for (const z of live('__labels__', ind.max_labels_count)) {\n    const t = tOf(z.xloc, z.x); if (t === null || (z.yloc === 'pr' && !fin(z.y))) continue;",
   "  const LD = { all: 0, del: 0, cut: 0, nx: 0, ny: 0, s: [], ds: [] };\n"
   + "  { const row = ctx.plots && [].concat(ctx.plots.__labels__ && ctx.plots.__labels__.data || [], ind.overlay !== false && ctx.plots.__labels_overlay__ && ctx.plots.__labels_overlay__.data || []), seen = new Set(); let on = 0;\n"
   + "    for (const r of Array.isArray(row) ? row : []) for (const z of Array.isArray(r && r.value) ? r.value : []) { if (!z) continue; LD.all++;\n"
   + "      if (z._deleted) { LD.del++; const k = String(TX(z.text) || '').slice(0, 40); if (LD.ds.length < 12 && !seen.has(k)) { seen.add(k); LD.ds.push(k); } } else on++; }\n"
   + "    LD.cut = Math.max(0, on - 5 - Math.max(1, Math.min(500, ind.max_labels_count | 0 || 50))); }\n"
   + "  const ldv = v => (typeof v === 'number' && Number.isFinite(v) ? v : String(v).slice(0, 20));\n"
   + "  for (const z of live('__labels__', ind.max_labels_count)) {\n"
   + "    const t = tOf(z.xloc, z.x); if (t === null || (z.yloc === 'pr' && !fin(z.y))) { if (t === null) LD.nx++; else LD.ny++; if (LD.s.length < 12) LD.s.push([String(TX(z.text) || '').slice(0, 40), String(z.xloc), ldv(z.x), String(z.yloc), ldv(z.y)]); continue; }"],
  ["  if (L.length) scene.L = L; if (G.length) scene.G = G;",
   "  if (ctx.__lst) { LD.cr = ctx.__lst.cr; LD.lim = ctx.__lst.lim; LD.rb = ctx.__lst.rb; LD.dd = ctx.__lst.dd | 0; LD.dt = ctx.__lst.dt; LD.ct = ctx.__lst.ct; LD.ev = ctx.__lst.ev; LD.bs = ctx.__lst.bs; LD.lt = ctx.__lst.lt; LD.mx = ind.max_labels_count | 0 || 50; }\n  if (L.length) scene.L = L; if (LD.all || ctx.__lst) scene.LD = LD; if (G.length) scene.G = G;\n"
   + "  try { scene.FO = foOf(ctx); } catch { }"],
  // which drawings the code puts on the price chart (force_overlay), by their levels: a script with a pane of its own keeps
  // the others there, as on TradingView (Omid Dabbaghchi Mokri)
  ["export function libPatch(src) {",
   "function foOf(ctx) {\n"
   + "  const o = {}, n = v => (typeof v === 'number' && Number.isFinite(v) ? +v.toPrecision(9) : null);\n"
   + "  const get = (k, f) => { const r = ctx.plots && ctx.plots[k] && ctx.plots[k].data, a = []; for (const x of Array.isArray(r) ? r : []) for (const z of Array.isArray(x && x.value) ? x.value : []) if (z && !z._deleted) a.push(f(z)); return a.slice(-505); };\n"
   + "  const L = get('__labels_overlay__', z => [n(z.y), String(z.yloc || 'pr')]), G = get('__lines_overlay__', z => [n(z.y1), n(z.y2)]), B = get('__boxes_overlay__', z => [n(z.top), n(z.bottom)]);\n"
   + "  if (L.length) o.L = L; if (G.length) o.G = G; if (B.length) o.B = B; return o;\n}\n"
   + "export function libPatch(src) {"],
  // 1 + 2: own functions only block a rename; v5 reserved names
  ["  const ren = (s, from, to) => own.has(from) ? s : s.replace(",
   "  const ownFn = new Set(); for (const m of s.matchAll(/^\\s*([A-Za-z_]\\w*)\\s*\\([^\\n]*?\\)\\s*=>/gm)) ownFn.add(m[1]);\n"
   + "  const ren = (s, from, to) => ownFn.has(from) ? s : s.replace("],
  // nested old calls (max(max(…), …)) are renamed too: a look-behind does not use up the "(" before the inner name
  ["new RegExp('(^|[^\\\\w.])' + from + '(\\\\s*\\\\()', 'g'), '$1' + to + '$2')",
   "new RegExp('(?<![\\\\w.])' + from + '(?=\\\\s*\\\\()', 'g'), to)"],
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
   "  code = asPublished(fixLoopsChars(code));\n  code = constInputs(code);\n  const pt = new PineTS("],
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
   + "  s = overloads(ownReserved(loopHist(ternIdx(s))));\n"
   + "  return s === o ? code : unhide(s, keep);\n}\n"
   // names the engine reserves (range, text, …) used as the script's own names in any version: a trailing _ (type fields left alone)
   + "function ownReserved(s) {\n"
   + "  const L = s.split('\\n'), inT = []; let t = false;\n"
   + "  for (let i = 0; i < L.length; i++) { if (/^(?:export\\s+)?type\\s+\\w+/.test(L[i])) { t = true; inT[i] = true; continue; } if (t && /^\\s+\\S/.test(L[i])) { inT[i] = true; continue; } if (/\\S/.test(L[i])) t = false; inT[i] = false; }\n"
   + "  const plain = L.map((x, i) => (inT[i] ? '' : x)).join('\\n');\n"
   + "  for (const n of V5_RESERVED) {\n"
   + "    if (!new RegExp('(^|[^\\\\w.])' + n + '\\\\b').test(plain)) continue;\n"
   + "    const fn = new RegExp('^\\\\s*(?:export\\\\s+|method\\\\s+)*' + n + '\\\\s*\\\\([^\\\\n]*\\\\)\\\\s*=>', 'm').test(plain);\n"
   + "    const own = fn || new RegExp('^\\\\s*(?:(?:var|varip)\\\\s+)?(?:(?:const|simple|series|input)\\\\s+)?(?:[A-Za-z_][\\\\w.]*(?:<[^>\\\\n]*>)?(?:\\\\[\\\\])?\\\\s+)?' + n + '\\\\s*(?::=|=(?!=))', 'm').test(plain)\n"
   + "      || new RegExp('(^|[^\\\\w.])for\\\\s+' + n + '\\\\b').test(plain) || new RegExp('\\\\[[\\\\w\\\\s,]*\\\\b' + n + '\\\\b[\\\\w\\\\s,]*\\\\]\\\\s*(?::=|=(?!=))').test(plain)\n"
   + "      || L.some((x, i) => !inT[i] && (/^\\s*(?:export\\s+|method\\s+)*\\w+\\s*\\(([^\\n]*)\\)\\s*=>/.exec(x) || [])[1] !== undefined && new RegExp('(^|[(,]\\\\s*)(?:(?:const|simple|series|input)\\\\s+)?(?:[A-Za-z_][\\\\w.]*(?:<[^>]*>)?(?:\\\\[\\\\])?\\\\s+)?' + n + '\\\\s*(?:=[^,)]*)?\\\\s*(?:[,)]|$)').test(/^\\s*(?:export\\s+|method\\s+)*\\w+\\s*\\(([^\\n]*)\\)\\s*=>/.exec(x)[1] + ')'));\n"
   + "    if (!own) continue;\n"
   + "    for (let i = 0; i < L.length; i++) {\n"
   + "      if (inT[i]) continue;\n"
   + "      L[i] = L[i].replace(new RegExp('(^|[^\\\\w.])' + n + (n === 'text' ? '\\\\b(?!\\\\s*\\\\.)' : '\\\\b'), 'g'), (m, p, off, all) => {\n"
   + "        const after = all.slice(off + m.length), before = (i ? L.slice(Math.max(0, i - 3), i).join('\\n') + '\\n' : '') + all.slice(0, off + p.length);\n"
   + "        if (/^\\s*=(?!=)/.test(after) && /[(,]\\s*$/.test(before) && !/^\\s*(?:export\\s+|method\\s+)*\\w+\\s*\\([^\\n]*\\)\\s*=>/.test(L[i])) return m;   // a named argument, not a parameter with a default\n"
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
   // the script's own function written twice with a different number of parameters (Pine overloads): each copy gets its own name,
   // and each call goes to the copy that takes that many arguments
   // a history index that is a ?: with a call in it (close[na(n) ? 0 : n]): the engine loses the names there; 0 + (…) is the same number
   + "function ternIdx(s) {\n"
   + "  let out = '', i = 0;\n"
   + "  while (i < s.length) {\n"
   + "    const ch = s[i];\n"
   + "    if (ch === '[' && i > 0 && /[\\w)\\]]/.test(s[i - 1])) {\n"
   + "      let d = 0, j = i;\n"
   + "      for (; j < s.length; j++) { if (s[j] === '[') d++; else if (s[j] === ']' && !--d) break; else if (s[j] === '\\n') { j = -1; break; } }\n"
   + "      if (j > i) {\n"
   + "        const inner = s.slice(i + 1, j);\n"
   + "        out += '[' + (/\\?/.test(inner) && /\\(/.test(inner) && !/^\\s*0 \\+ \\(/.test(inner) ? '0 + (' + ternIdx(inner) + ')' : ternIdx(inner)) + ']'; i = j + 1; continue;\n"
   + "      }\n    }\n"
   + "    out += ch; i++;\n  }\n  return out;\n}\n"
   // a loop's own variable read with history (k[1], p.v[1]): the engine keeps no history of it, so the body starts with a copy
   // (k__h = k) that has one, read the same way
   + "function loopHist(s) {\n"
   + "  const L = s.split('\\n'), ind = x => /^\\s*/.exec(x)[0].replace(/\\t/g, '    ').length;\n"
   + "  for (let i = L.length - 1; i >= 0; i--) {\n"
   + "    const f = /^\\s*for\\s+(?:\\[\\s*(\\w+)\\s*,\\s*(\\w+)\\s*\\]|(\\w+))\\s*(?:=|in\\b)/.exec(L[i]);\n"
   + "    if (!f) continue;\n"
   + "    const base = ind(L[i]); let j = i + 1;\n"
   + "    while (j < L.length && (!/\\S/.test(L[j]) || ind(L[j]) > base)) j++;\n"
   + "    const first = L.slice(i + 1, j).find(x => /\\S/.test(x)); if (!first) continue;\n"
   + "    const pad = /^\\s*/.exec(first)[0], adds = [];\n"
   + "    for (const v of [f[1], f[2], f[3]].filter(Boolean)) {\n"
   + "      const re = new RegExp('(^|[^\\\\w.])' + v + '((?:\\\\.\\\\w+)*\\\\s*\\\\[)', 'g');\n"
   + "      let hit = false;\n"
   + "      for (let k = i + 1; k < j; k++) L[k] = L[k].replace(re, (m, p, rest) => { hit = true; return p + v + '__h' + rest; });\n"
   + "      if (hit) adds.push(pad + v + '__h = ' + v);\n"
   + "    }\n"
   + "    if (adds.length) L.splice(i + 1, 0, ...adds);\n"
   + "  }\n  return L.join('\\n');\n}\n"
   + "function overloads(s) {\n"
   + "  const re = /^((?:export\\s+)?)([A-Za-z_]\\w*)(\\s*)\\(([^\\n]*)\\)(\\s*=>)/gm, defs = new Map();\n"
   + "  const parts = x => { const o = []; let d = 0, c = ''; for (const ch of x) { if ('([{<'.includes(ch)) d++; else if (')]}>'.includes(ch)) d--; if (ch === ',' && !d) { o.push(c); c = ''; } else c += ch; } if (c.trim()) o.push(c); return o; };\n"
   + "  for (const m of s.matchAll(re)) { if (!defs.has(m[2])) defs.set(m[2], []); defs.get(m[2]).push(m); }\n"
   + "  for (const [n, ds] of defs) {\n"
   + "    if (ds.length < 2) continue;\n"
   + "    const info = ds.map(m => { const ps = parts(m[4]); return { req: ps.filter(q => !/=/.test(q)).length, tot: ps.length }; });\n"
   + "    if (new Set(info.map(x => x.tot)).size !== info.length) continue;\n"
   + "    let k = 0;\n"
   + "    s = s.replace(re, (m0, ex, name, sp, ps, ar) => (name === n ? ex + n + '__o' + info[k++].tot + sp + '(' + ps + ')' + ar : m0));\n"
   + "    s = eachCall(s, n, (t, at, p, { args }) => {\n"
   + "      const c = args.filter(x => t.slice(x.s, x.e).trim()).length, i = info.findIndex(x => c >= x.req && c <= x.tot);\n"
   + "      return i < 0 ? null : n + '__o' + info[i].tot + t.slice(at + n.length, p) + '(' + args.map(x => t.slice(x.s, x.e)).join(',') + ')';\n"
   + "    });\n  }\n  return s;\n}\n"
   + "function constInputs(code) {"],
  // 6: old built-in names in error notes
  ["const MSG_WORDS = ",
   "const OLD_NAMES = new Set(('alma atr bb bbw cci change cmo cog correlation cross crossover crossunder cum dev dmi ema falling highest highestbars hma kc kcw linreg lowest lowestbars macd median mfi mode mom percentrank pivothigh pivotlow range rising rma roc rsi sar sma stdev stoch supertrend swma tsi valuewhen variance vwma wma wpr barssince vwap tr obv accdist iii nvi pvi pvt wad wvad '\n"
   + "  + 'abs acos asin atan avg ceil cos exp floor log log10 max min pow random round sign sin sqrt sum tan todegrees toradians security financial quandl tostring tonumber heikinashi renko tickerid study '\n"
   + "  + 'offset red green blue lime aqua orange purple yellow white black gray silver maroon navy olive teal fuchsia period interval isintraday isdaily isweekly ismonthly n when constructor prototype context').split(' '));\n"
   + "const MSG_WORDS = "],
  ["    if (q) out.push(FEAT_NS.test(q[1]) || FEAT_WORDS.has(q[1]) ? '\"' + q[1] + '\"' : '…');",
   "    if (q) out.push(FEAT_NS.test(q[1]) || FEAT_WORDS.has(q[1]) || OLD_NAMES.has(q[1]) || METHOD_NAMES.has(q[1]) ? '\"' + q[1] + '\"' : '…');"],
  // "(reading 'get')": the quote may end in ) too; Pine's own method and field names are shown
  ["    const q = /^[\"'`]([A-Za-z_][\\w.]{0,40})[\"'`][.,:;]?$/.exec(w)",
   "    const q = /^\\(?[\"'`]([A-Za-z_][\\w.]{0,40})[\"'`][.,:;)]*$/.exec(w)"],
  ["function msgShape(msg) {",
   "const METHOD_NAMES = new Set(('get set push pop shift unshift size first last remove insert clear copy slice indexof includes sum avg max min sort join fill rows columns row col keys values contains put '\n"
   + "  + 'x y x1 y1 x2 y2 time price index text xloc yloc style width length value values delete new from').split(' '));\n"
   + "function msgShape(msg) {"],
  // 7: markets
  ["export function toSite(t) {\n  let s = String(t || '').toUpperCase().trim().replace(/^[A-Z0-9_]+:/, '');\n",
   "const EXT_TV = { TOTAL: 'E_TOTAL', TOTAL2: 'E_TOTAL2', TOTAL3: 'E_TOTAL3', 'BTC.D': 'E_BTCD', 'ETH.D': 'E_ETHD', 'USDT.D': 'E_USDTD',\n"
   + "  NDX: 'E_NDX', NAS100: 'E_NDX', US100: 'E_NDX', SPX: 'E_SPX', SPX500: 'E_SPX', US500: 'E_SPX', DJI: 'E_DJI', VIX: 'E_VIX', DXY: 'E_DXY', US10Y: 'E_US10Y',\n"
   + "  QQQ: 'E_QQQ', SPY: 'E_SPY', BITB: 'E_BITB', IBIT: 'E_IBIT', GBTC: 'E_GBTC', FBTC: 'E_FBTC', ARKB: 'E_ARKB', HODL: 'E_HODL', ETHA: 'E_ETHA', MSTR: 'E_MSTR', COIN: 'E_COIN',\n"
   + "  BTC_MVRV: 'E_MVRV', BTC_MARKETCAP: 'CH_MKTCP', BTC_HASHRATE: 'CH_HRATE', BTC_DIFFICULTY: 'CH_DIFF', BTC_TXCOUNT: 'CH_NTRAN', BTC_SUPPLY: 'CH_TOTBC',\n"
   + "  BTC_MARKETCAPREAL: 'E_RCAP', BTC_REALIZEDCAP: 'E_RCAP', BTCW: 'E_BTCW', BTCO: 'E_BTCO', BRRR: 'E_BRRR', EZBC: 'E_EZBC', DEFI: 'E_DEFI', BITO: 'E_BITO',\n"
   + "  ETHE: 'E_ETHE', FETH: 'E_FETH', ETHW: 'E_ETHW', CETH: 'E_CETH', EZET: 'E_EZET', QETH: 'E_QETH', ETHV: 'E_ETHV',\n"
   + "  XAUUSD: 'FX_XAUUSD', GOLD: 'FX_XAUUSD', XAGUSD: 'FX_XAGUSD', SILVER: 'FX_XAGUSD' };\n"
   + "export function toSite(t) {\n  let s = String(t || '').toUpperCase().trim().replace(/^[A-Z0-9_]+:/, '');\n"
   + "  if (EXT_TV[s]) return EXT_TV[s];\n"
   + "  { const pp = /^([A-Z0-9]{1,12}?)USDT\\.P$/.exec(s); if (pp) return pp[1] + '_PERP'; }\n"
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
   "const SITE_RE = /^(?:[A-Z0-9]{1,12}(?:_[A-Z]{3}|_F1|_IRT|_PERP)|IR_[A-Z0-9]{2,12}|FX_[A-Z]{6}|X_[A-Z0-9]{5,20}|CH_[A-Z]{4,6}|E_[A-Z0-9]{2,10})$/;"],
  // a perpetual (XAU_PERP) is the chart's own market: PineTS is told TradingView's name for it (XAUUSDT.P), and that name,
  // in request.security or syminfo.tickerid, reads the same perpetual again; it was taken for BTC before (Omid, Dec 20;
  // Omid Dabbaghchi Mokri)
  ["export const pineTicker = s => (/^[A-Z0-9]{1,12}$/.test(s) ? s + 'USDT' : s);",
   "export const pineTicker = s => (/^[A-Z0-9]{1,12}$/.test(s) ? s + 'USDT' : /^[A-Z0-9]{1,12}_PERP$/.test(s) ? s.slice(0, -5) + 'USDT.P' : /^FX_X(AU|AG)USD$/.test(s) ? s.slice(3) : s);"],
  // spot gold and silver (FX_XAUUSD, FX_XAGUSD) go by TradingView's names, XAUUSD and XAGUSD, and OANDA:XAUUSD in a script
  // reads the same real spot ounce (owner 2026-12-23; Omid Dabbaghchi Mokri)
  // v4 built-in variables that became namespaced in v5 (tickerid, period, isintraday …), when the script has no own name for them
  ["  for (const n of V4_TA_VAR) if (!own.has(n))",
   "  for (const [n, to] of Object.entries({ tickerid: 'syminfo.tickerid', period: 'timeframe.period', interval: 'timeframe.multiplier', isintraday: 'timeframe.isintraday', isdaily: 'timeframe.isdaily', isweekly: 'timeframe.isweekly', ismonthly: 'timeframe.ismonthly', isdwm: 'timeframe.isdwm' }))\n"
   + "    if (!own.has(n)) s = s.replace(new RegExp('(^|[^\\\\w.])' + n + '\\\\b(?!\\\\s*(?:\\\\(|=(?!=)|:=))', 'g'), (m, p, off, all) => /[(,]\\s*$/.test(all.slice(0, off + p.length)) && /^\\s*=(?!=)/.test(all.slice(off + m.length)) ? m : p + to);\n"
   + "  for (const n of V4_TA_VAR) if (!own.has(n))"],
  // an undeclared name: the line it is on, given as Pine's own names there and a masked shape (his names become x, values 0)
  [" e.feat = featuresAt(code, m ? +m[1] : 0); } catch { } }",
   " e.feat = featuresAt(code, m ? +m[1] : 0);\n"
   + "      const q = /Undeclared identifier \"([A-Za-z_]\\w{0,40})\"/.exec(msg);\n"
   + "      if (q) { const ln = lineOfName(code, q[1]); if (ln) { e.ln = ln; e.feat = featuresAt(code, ln); e.shape = roleOf(code, q[1], ln) + ' :: ' + shapeAt(code, ln); }\n"
   + "        else { const b = q[1].replace(/_+$/, ''); e.shape = 'notincode len=' + q[1].length + (V5_RESERVED.includes(b) || FEAT_WORDS.has(b) || OLD_NAMES.has(b) || FEAT_NS.test(b) ? ' name=' + q[1] : '') + (new RegExp('\\\\.' + q[1] + '\\\\b').test(code) ? ' afterdot' : ''); } } } catch { } }"],
  ["function featuresAt(code, line) {",
   // where the name stands: the function it names, which parameter it is, how often it is used and with a dot (no name is shown)
   "function roleOf(code, n, ln) {\n"
   + "  const L = code.split('\\n'), h = /^\\s*(?:export\\s+|method\\s+)*([A-Za-z_]\\w*)\\s*\\(([^\\n]*)\\)\\s*=>/.exec(L[ln - 1] || '');\n"
   + "  let r = 'use';\n"
   + "  if (h) { if (h[1] === n) r = 'fn'; else { const ps = h[2].split(','), i = ps.findIndex(x => new RegExp('(^|[^\\\\w.])' + n + '\\\\b').test(x)); if (i >= 0) r = 'param' + (i + 1) + '/' + ps.length + (/=/.test(ps[i]) ? 'd' : '') + (/^\\s*[A-Za-z_][\\w.<>]*\\s+[A-Za-z_]/.test(ps[i]) ? 't' : ''); } }\n"
   + "  const all = L.map(x => x.replace(/\"(?:[^\"\\\\\\n]|\\\\.)*\"|'(?:[^'\\\\\\n]|\\\\.)*'/g, '\"\"').replace(/\\/\\/.*$/, '')), re = new RegExp('(^|[^\\\\w.])' + n + '\\\\b', 'g');\n"
   + "  let uses = 0, dot = 0, next = 0; all.forEach((x, i) => { const k = (x.match(re) || []).length; uses += k; if (k && !next && i + 1 > ln) next = i + 1; dot += (x.match(new RegExp('(^|[^\\\\w.])' + n + '\\\\s*\\\\.', 'g')) || []).length; });\n"
   + "  return r + ' uses=' + uses + ' dot=' + dot + ' next=' + next + (next ? ' ' + shapeAt(code, next).slice(0, 50) : '');\n}\n"
   + "function lineOfName(code, n) {\n"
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
  // an index outside an array or matrix: the two numbers only (index and size), so the case can be rebuilt without the code
  ["  if (name === 'PineRuntimeError' && e.method && /^[A-Za-z_.]{2,60}$/.test(String(e.method))) return { kind: 'unsupported',",
   "  { const ob = /(Row |Column )?[Ii]ndex (-?[\\d.eE+]+|NaN|undefined|null) is out of bounds, (?:array size is|matrix has) (\\d+)/.exec(msg);\n"
   + "    if (ob) return { kind: 'bounds', fn: String(e.method || ''), line, msg: (ob[1] || '') + 'index ' + ob[2] + ' size ' + ob[3], shape: e.shape, feat: e.feat }; }\n"
   + "  if (name === 'PineRuntimeError' && e.method && /^[A-Za-z_.]{2,60}$/.test(String(e.method))) return { kind: 'unsupported',"],
  ["  if (name === 'SyntaxError' || /transpil|parse|unexpected token/i.test(msg))",
   "  { const lf = /Could not find function or function reference \"\\w+\\.([A-Za-z_]\\w{0,40})\": library \"([\\w\\/.-]{1,80})\" does not export it/.exec(msg); if (lf) return { kind: 'libfn', fn: lf[1], lib: lf[2] }; }\n"
   + "  if (name === 'SyntaxError' || /transpil|parse|unexpected token/i.test(msg))"],
  // words of JavaScript's own runtime messages
  ["new Set(('the a an of to in on at ",
   "new Set(('read reading properties property undefined null setting length bounds index dynamic computed member access the a an of to in on at "],
  // a library gets the same in-memory fixes as a script (v4 names, loop types, reserved names, invisible characters),
  // except overloads, because the script calls its functions by their own names
  ["  s = overloads(ownReserved(loopHist(ternIdx(s))));",
   "  s = ownReserved(loopHist(ternIdx(s))); if (!lib) s = overloads(s);"],
  ["function fixLoopsChars(code) {", "function fixLoopsChars(code, lib) {"],
  ["export function libPatch(src) {",
   "function libFix(c) { if (isV4(c)) c = v4to5(c); return fixLoopsChars(c, true); }\n"
   // the shape of a line an error points at, with >>> where the engine stopped, its indent and the line before (masked)
   + "function maskLine(l) { return String(l || '').replace(/\"(?:[^\"\\\\\\n]|\\\\.)*\"|'(?:[^'\\\\\\n]|\\\\.)*'/g, '\"\"').replace(/\\/\\/.*$/, '').replace(/\\b\\d[\\d.]*(?:e[-+]?\\d+)?\\b/gi, '0').replace(/[A-Za-z_][\\w.]*/g, w => (FEAT_NS.test(w) || FEAT_WORDS.has(w) || OLD_NAMES.has(w) || SHAPE_KW.has(w) || METHOD_NAMES.has(w) ? w : 'x')).replace(/\\s+/g, ' '); }\n"
   + "function shapeCol(code, line, col) {\n"
   + "  const L = String(code || '').split('\\n'), l = String(L[line - 1] || ''), pv = line > 1 ? String(L[line - 2] || '') : '', ind = x => (/^[ \\t]*/.exec(x) || [''])[0].replace(/\\t/g, '    ').length;\n"
   + "  const s = col > 0 ? maskLine(l.slice(0, col - 1)) + ' >>> ' + maskLine(l.slice(col - 1)) : maskLine(l);\n"
   + "  return ('ind=' + ind(l) + '/' + ind(pv) + ' prev: ' + maskLine(pv).trim().slice(-60) + ' || ' + s.trim()).slice(0, 250);\n}\n"
   // a name the script does not have: the library it stands in (its public path) and its masked line there
   + "function libWhere(LIBS, n, code) {\n"
   + "  for (const [p, c] of LIBS) { const ln = lineOfName(c, n); if (ln) return ' inlib=' + p + ' ' + roleOf(c, n, ln) + ' :: ' + shapeAt(c, ln); }\n"
   // a name found nowhere in his code (not even in a string or a comment) is the engine's or a library's, so it is shown
   + "  return ' libs=' + LIBS.size + (/^[$_]|__/.test(n) ? ' gen=' + n.replace(/[$]/g, 'S') : '') + (typeof code === 'string' && !code.includes(n.replace(/_+$/, '')) ? ' id=' + n : '');\n}\n"
   // a pivot_var name: where his own name stands (his names become x, that one P, values 0) and whether a function of that name was found late
   + "function varWhere(n, code) {\n  const b = /_var$/.test(n) ? n.slice(0, -4) : ''; if (!b || typeof code !== 'string') return '';\n  const late = globalThis.__pinLate, o = Array.isArray(late) ? ' late=' + late.length + (late.includes(b) ? '*' : '') : '';\n  const re = new RegExp('(^|[^\\\\w.])' + b + '\\\\b'), hs = [], L = code.split('\\n');\n  for (let i = 0; i < L.length && hs.length < 14; i++) {\n    const x = L[i].replace(/\"(?:[^\"\\\\\\n]|\\\\.)*\"|'(?:[^'\\\\\\n]|\\\\.)*'/g, '\"\"').replace(/\\/\\/.*$/, '');\n    if (!re.test(x)) continue;\n    hs.push((i + 1) + 'i' + (L[i].length - L[i].trimStart().length) + ':' + x.replace(/\\b\\d[\\d.]*(?:e[-+]?\\d+)?\\b/gi, '0').replace(/[A-Za-z_][\\w.]*/g, w => w === b ? 'P' : w.startsWith(b + '.') ? 'P.' + (/^(new|copy)$/.test(w.slice(b.length + 1)) ? w.slice(b.length + 1) : 'x') : (FEAT_NS.test(w) || FEAT_WORDS.has(w) || OLD_NAMES.has(w) || SHAPE_KW.has(w) ? w : 'x')).replace(/\\s+/g, ' ').trim().slice(0, 36));\n  }\n  return o + ' L=' + hs.join(' | ');\n}\n"
   // a runtime message: the engine's own names in it (never a name of the script's)
   + "function rtTokens(msg, code, LIBS, st) {\n"
   + "  const o = []; for (const m of String(msg).matchAll(/['\"`(]([A-Za-z_$][\\w$.]{0,40})['\"`)]|\\b([A-Za-z_$][\\w$.]{1,40}) is not/g)) { const t = m[1] || m[2]; if (o.length > 5) break;\n"
   + "    const re = new RegExp('(^|[^\\\\w.$])' + t.replace(/[.$]/g, '\\\\$&') + '\\\\b'); o.push(re.test(code) ? 'own' : [...LIBS.values()].some(c => re.test(c)) ? 'libname' : 'eng:' + t.replace(/[$]/g, 'S')); }\n"
   + "  { const rd = /reading '(\\d{1,5})'/.exec(String(msg)); if (rd) o.push('idx=' + rd[1]); }\n"
   + "  // where it stopped: the engine's own function names on the stack; a name of his own shows only as own\n"
   + "  for (const f of String(st || '').split('\\n').slice(1, 8)) { const fm = /^\\s*at (?:new |async )?([A-Za-z_$][\\w$.<>]{0,60}) \\(/.exec(f); if (!fm || o.length > 12) continue;\n"
   + "    const b = fm[1].split('.').pop().replace(/[<>]/g, ''); if (!b || b === 'eval') continue;\n"
   + "    o.push(new RegExp('(^|[^\\\\w.$])' + b.replace(/[$]/g, '\\\\$&') + '\\\\b').test(code) ? 'f:own' : 'f:' + fm[1].replace(/[$<>]/g, 'S')); }\n"
   + "  return o.length ? 'rt ' + o.join(' ') : undefined;\n}\n"
   + "export function libPatch(src) {"],
  ["  if (resolver && pt.setImportResolver) pt.setImportResolver(async (path, info) => libPatch(await resolver(path, info)));",
   "  const LIBS = new Map();\n"
   + "  if (resolver && pt.setImportResolver) pt.setImportResolver(async (path, info) => { let c = libPatch(await resolver(path, info)); if (typeof c === 'string') { try { c = libFix(c); } catch { } LIBS.set(String(path || ''), c); } return c; });"],
  ["(new RegExp('\\\\.' + q[1] + '\\\\b').test(code) ? ' afterdot' : ''); } } } catch { } }",
   "(new RegExp('\\\\.' + q[1] + '\\\\b').test(code) ? ' afterdot' : '') + (/@@(.+?)@@/.test(msg) ? ' st=' + /@@(.+?)@@/.exec(msg)[1] : '') + (/##(.+?)##/.test(msg) ? ' fn=' + /##(.+?)##/.exec(msg)[1] : '') + varWhere(q[1], code) + libWhere(LIBS, q[1], code) + (/\"<(.+)$/.test(msg) ? ' p=' + /\"<(.+)$/.exec(msg)[1].replace(/@@.*?@@|##.*?##/g, '').slice(0, 90) : ''); } }\n"
   + "      else if (/dynamic computed member access/.test(msg)) e.shape = (msg.split('not allowed')[1] || '').trim().slice(0, 200) || undefined;\n"
   + "      else if (m) { const lm = /Failed to parse library \"([^\"]{1,160})\"/.exec(msg), src = (lm && LIBS.get(lm[1])) || code, c = / at \\d{1,5}:(\\d{1,4})/.exec(msg);\n"
   + "        e.shape = (lm ? 'lib=' + lm[1] + ' ' : '') + shapeCol(src, +m[1], c ? +c[1] : 0); if (lm) e.feat = featuresAt(src, +m[1]); }\n"
   + "      else if (e.method && /^(array|matrix|map)\\.\\w+$/.test(String(e.method))) { const f = String(e.method).split('.')[1], hits = [];\n"
   + "        code.split('\\n').forEach((x, i) => { if (new RegExp('[.]' + f + '\\\\s*\\\\(').test(x.replace(/\\/\\/.*$/, ''))) hits.push(i + 1); });\n"
   + "        e.shape = 'calls=' + hits.length + ' ' + hits.slice(0, 4).map(i => i + ':' + shapeAt(code, i).slice(0, 55)).join(' | '); }\n"
   + "      else e.shape = rtTokens(msg, code, LIBS, e.stack); } catch { } }"],
  // 8. request.security on a timeframe the site has no candles for (3M, 6M, 12M, 2W, 2D, 90): made from the nearest
  //    one it has, on TradingView's calendar (quarters start in January, April, July, October); a bar still forming
  //    keeps its real close time, so it counts as not yet closed
  ["  async getMarketData(t, iv, limit, sDate, eDate) {\n",
   "  async getMarketData(t, iv, limit, sDate, eDate) {\n"
   + "    const g = tfOfPine(iv) ? null : multiTf(iv);\n"
   + "    if (g) { let rows = await this.rows(t, g.base); if (!rows || !rows.length) throw new DataError('empty', safeTicker(t), g.base);\n"
   + "      rows = groupRows(rows, g); if (sDate) rows = rows.filter(k => k.openTime >= sDate); if (eDate) rows = rows.filter(k => k.openTime <= eDate);\n"
   + "      if (limit) rows = rows.slice(-limit); return rows.map(k => ({ ...k })); }\n"
   // a market no free source has (BTC_MINEROUTFLOWS): that part of the script gets na on BTC's own bar times, so the
   // rest of the script still runs (Omid, Dec 12: turn off the part that cannot run, keep the rest)
   + "    return this.getMarketData0(t, iv, limit, sDate, eDate).catch(async e => { if (!(e && e.why === 'sym')) throw e;\n"
   + "      const b = await this.getMarketData0('BINANCE:BTCUSDT', iv, limit, sDate, eDate); (this.noData || (this.noData = new Set())).add(String(e.sym || ''));\n"
   + "      return b.map(k => ({ ...k, open: NaN, high: NaN, low: NaN, close: NaN, volume: NaN })); });\n  }\n"
   + "  async getMarketData0(t, iv, limit, sDate, eDate) {\n"],
  ["export class DataError extends Error {",
   "export function multiTf(iv) {\n"
   + "  const m = /^(\\d{1,4})\\s*([DWM]?)$/.exec(String(iv || '').toUpperCase().trim()); if (!m) return null;\n"
   + "  const n = +m[1], u = m[2];\n"
   + "  if (u === 'M') return n > 1 && n <= 12 && 12 % n === 0 ? { base: '1M', n, u } : null;\n"
   + "  if (u === 'W') return n > 1 && n <= 52 ? { base: '1w', n, u, ms: 604800000 } : null;\n"
   + "  if (u === 'D') return n > 1 && n <= 365 && n !== 3 ? { base: '1d', n, u, ms: 86400000 } : null;\n"
   + "  if (!(n > 1 && n < 1440)) return null;\n"
   + "  const b = [240, 120, 60, 30, 15, 5, 3, 1].find(x => x < n && n % x === 0 && tfOfPine(String(x)));\n"
   + "  return b ? { base: tfOfPine(String(b)), n, u: 'm', ms: n * 60000 } : null;\n}\n"
   + "export function groupRows(rows, g) {\n"
   + "  const span = k => { const t = k.openTime;\n"
   + "    if (g.u === 'M') { const d = new Date(t), y = d.getUTCFullYear(), q = Math.floor(d.getUTCMonth() / g.n) * g.n; return [y * 12 + q, Date.UTC(y, q, 1), Date.UTC(y, q + g.n, 1)]; }\n"
   + "    if (g.u === 'W') { const i = Math.floor(Math.floor((t - 345600000) / 604800000) / g.n), a = 345600000 + i * g.n * 604800000; return [i, a, a + g.n * 604800000]; }\n"
   + "    if (g.u === 'D') { const i = Math.floor(Math.floor(t / 86400000) / g.n), a = i * g.n * 86400000; return [i, a, a + g.n * 86400000]; }\n"
   + "    const d0 = Math.floor(t / 86400000) * 86400000, a = d0 + Math.floor((t - d0) / g.ms) * g.ms; return [a, a, Math.min(a + g.ms, d0 + 86400000)]; };\n"
   + "  const o = []; let c = null, ck = null;\n"
   + "  for (const k of rows) { const [q, a, b] = span(k);\n"
   + "    if (c && ck === q) { if (k.high > c.high) c.high = k.high; if (k.low < c.low) c.low = k.low; c.close = k.close; c.volume += k.volume || 0; }\n"
   + "    else { c = { ...k, openTime: a, closeTime: b, volume: k.volume || 0 }; ck = q; o.push(c); } }\n"
   + "  return o;\n}\n"
   + "export class DataError extends Error {"],
  ["return { kind: 'syntax', line, feat: e.feat, msg: msgShape(msg) };",
   "return { kind: 'syntax', line, feat: e.feat, msg: msgShape(msg), shape: e.shape };"],
  ["return { kind: 'runtime', line, msg: msgShape(name + ' ' + msg) };",
   "return { kind: 'runtime', line, msg: msgShape(name + ' ' + msg), shape: e.shape };"],
  ["return { kind: 'unsupported', fn: String(e.method), line };",
   "return { kind: 'unsupported', fn: String(e.method), line, msg: msgShape(msg), shape: e.shape };"],

  // 8. a script's own function with the name of its own type or of a library alias (pivot(x) => … beside type pivot,
  //    Drawing(…) => … beside import …/… as Drawing): the function's name and its calls get __f, nothing else changes
  ["  s = ownReserved(loopHist(ternIdx(s))); if (!lib) s = overloads(s);",
   "  s = ownReserved(loopHist(ternIdx(s))); if (!lib) s = overloads(fnClash(s));"],
  ["function fixLoopsChars(code, lib) {",
   asPublished.toString() + "\nfunction fnClash(s) {\n  const own = new Set(); for (const m of s.matchAll(/^(?:export\\s+)?([A-Za-z_]\\w*)\\s*\\([^\\n]*?\\)\\s*=>/gm)) own.add(m[1]);\n  if (!own.size) return s;\n  const other = new Set();\n  for (const m of s.matchAll(/^(?:export\\s+)?type\\s+([A-Za-z_]\\w*)/gm)) other.add(m[1]);\n  for (const m of s.matchAll(/^\\s*import\\s+[^\\n]*?\\bas\\s+([A-Za-z_]\\w*)/gm)) other.add(m[1]);\n  for (const n of own) { if (!other.has(n)) continue; let t = n + '__f'; while (new RegExp('\\\\b' + t + '\\\\b').test(s)) t += '_';\n    s = s.replace(new RegExp('(?<![\\\\w.])' + n + '(?=\\\\s*\\\\()', 'g'), t); }\n  return s;\n}\nfunction fixLoopsChars(code, lib) {"],
];
// Changes to the engine (pinets.js), same rule: only scripts that would otherwise stop are touched.
//   a. a library function the saved library does not export (Trendoscope/ta/1 atr): the built-in ta function of that name
//   b. matrix.get outside the matrix: na instead of stopping the whole script
//   c. loop variables named like a function or type (below)
//   d. a field of an older bar's object inside a call (nz(pivot[1].price)) (below)
//   e. a name the engine never declared: the error says which kinds of code sit above it (his names become x) (below)
//   f. a function the engine's first look missed: the script is read again with the full list of functions (below)
//   g. a drawing method called on an na object (set_…, get_…, delete): nothing happens and get_… gives na, as in Pine (below)
//   m. x[n] of a value that is not a series (a function's result, array.get(…)[1]) (below)
// a copy of a Pine array, matrix, map or object (and what it holds), drawings kept as they are; written into the engine as text
export const pinSnap = function pinSnap(o, seen) {
  if (o === null || typeof o !== 'object') return o;
  if (Array.isArray(o)) return o.map(x => pinSnap(x, seen));
  const k = Array.isArray(o.array) && '_unshift' in o ? 'array' : Array.isArray(o.matrix) ? 'matrix' : o.map instanceof Map ? 'map' : o._udt && o._definition ? 'udt' : '';
  if (!k) return o;
  seen = seen || new Map(); if (seen.has(o)) return seen.get(o);
  const c = Object.assign(Object.create(Object.getPrototypeOf(o)), o); seen.set(o, c);
  if (k === 'map') { c.map = new Map(); for (const [a, b] of o.map) c.map.set(a, pinSnap(b, seen)); }
  else if (k === 'udt') { for (const f of Object.keys(o)) if (f !== '_udt' && f !== '_definition' && f !== 'context') c[f] = pinSnap(o[f], seen); }
  else c[k] = o[k].map(x => pinSnap(x, seen));
  return c;
};
// which of a function's parameters its body reads with history: $.get(p, 1), $.get(p, n). The numbers of those, or 0
// (written into the page as text: nothing from outside). Omid Dabbaghchi Mokri
export const histParams = function histParams(f) {
  try {
    const t = Function.prototype.toString.call(f), m = /^(?:async\s*)?function\s*[\w$]*\s*\(([^)]*)\)/.exec(t); if (!m || !m[1].trim()) return 0;
    const P = m[1].split(',').map(x => x.split('=')[0].trim()), o = [];
    P.forEach((p, i) => { if (/^[\w$]+$/.test(p) && new RegExp('\\$\\.get\\(' + p.replace(/\$/g, '\\$') + ',\\s*(?!0\\s*\\))').test(t)) o.push(i); });
    return o.length ? o : 0;
  } catch { return 0; }
};
// a loop whose last value is kept at the top of a script (x = for i = 0 to 5): the engine looked for the loop's own counter
// among the script's variables, found nothing, and read bar 0 every time (close[i] = close[0]). The counter's own name is
// put back in the code it makes. (written into the page as text: nothing from outside) Omid Dabbaghchi Mokri
export const loopNames = function loopNames(ast) {
  const loop = new Set(), set = new Set(), use = [], seen = new Set();
  const mem = n => n && n.type === 'MemberExpression' && !n.computed && n.object && n.object.type === 'MemberExpression' && !n.object.computed && n.object.object && n.object.object.type === 'Identifier' && n.object.object.name === '$' && n.object.property && n.object.property.name === 'let' && n.property && n.property.type === 'Identifier';
  const ids = d => { for (const x of (d && d.declarations) || []) { if (x.id && x.id.type === 'Identifier') loop.add(x.id.name); if (x.id && x.id.type === 'ArrayPattern') for (const e of x.id.elements || []) if (e && e.name) loop.add(e.name); } };
  const st = [ast];
  while (st.length) {
    const n = st.pop(); if (!n || typeof n !== 'object' || seen.has(n)) continue; seen.add(n);
    if (n.type === 'ForStatement') ids(n.init); if (n.type === 'ForOfStatement') ids(n.left);
    if (n.type === 'AssignmentExpression' && mem(n.left)) set.add(n.left.property.name);
    // for x in list, in the same place: the list is walked as the engine's other loops walk it
    if (n.type === 'ForOfStatement' && n.right && n.right.type === 'CallExpression' && n.right.callee && n.right.callee.type === 'MemberExpression' && n.right.callee.object && n.right.callee.object.name === '$' && n.right.callee.property && n.right.callee.property.name === 'get') {
      const d = n.left && n.left.declarations && n.left.declarations[0];
      n.right = { type: 'CallExpression', callee: { type: 'MemberExpression', object: { type: 'Identifier', name: '$' }, property: { type: 'Identifier', name: d && d.id && d.id.type === 'ArrayPattern' ? 'entries' : 'iter' }, computed: false, optional: false }, arguments: [n.right], optional: false };
    }
    if (mem(n)) use.push(n);
    for (const k of Object.keys(n)) { const v = n[k]; if (Array.isArray(v)) for (const x of v) st.push(x); else if (v && typeof v === 'object') st.push(v); }
  }
  for (const n of use) { const k = n.property.name; if (!loop.has(k) || set.has(k)) continue; delete n.object; delete n.property; delete n.computed; delete n.optional; n.type = 'Identifier'; n.name = k; }
};
let SERIES = 'Series';   // the engine's own name for a series, read from its text below
export const PINETS_FIXES = [
  // c. a loop variable named like a function or type (for pivot in …, for [i, ob] in …): its uses are renamed to
  //    pivot_var by the engine but the loop variable itself was not, so the script stopped with "pivot_var" undeclared
  [/parseForStatement\(\)\{this\.expect\((\w+)\.KEYWORD,"for"\);([\s\S]{0,240}?)\.push\(new (\w+)\(this\.expect\(\1\.IDENTIFIER\)\.value\)\)([\s\S]{0,200}?)const (\w+)=this\.expectName\(\)\.value;(\w+)=new \3\(\5\)\}/,
   (m, B, a, H, c, r, e) => 'parseForStatement(){this.expect(' + B + '.KEYWORD,"for");' + a + '.push(new ' + H + '(this.variableName(this.expect(' + B + '.IDENTIFIER).value)))' + c + 'const ' + r + '=this.variableName(this.expectName().value);' + e + '=new ' + H + '(' + r + ')}'],
  [/linkAliasCall\((\w+),(\w+),(\w+),(\w+)\)\{([\s\S]{0,900}?)if\((\w+)\.has\(\2\)\)return!1;throw new Error\(`Could not find function or function reference/,
   (m, e, i, r, n, mid, E) => m.replace('if(' + E + '.has(' + i + '))return!1;', 'if(' + E + '.has(' + i + '))return!1;if(' + E + '.has("ta")&&' + e + '.callee&&' + e + '.callee.object&&' + e + '.callee.object.type==="Identifier"&&' + e + '.callee.object.name===' + i + '){' + e + '.callee.object.name="ta";return!1}')],
  [/if\((\w+)<0\|\|\1>=(\w+)\)throw new (\w+)\(`Row index \$\{\1\} is out of bounds, matrix has \$\{\2\} rows\.`,"matrix\.get"\);if\((\w+)<0\|\|\4>=(\w+)\)throw new \3\(`Column index \$\{\4\} is out of bounds, matrix has \$\{\5\} columns\.`,"matrix\.get"\);/,
   (m, i, n, E, r, c) => 'if(' + i + '<0||' + i + '>=' + n + '||' + r + '<0||' + r + '>=' + c + ')return NaN;'],
  // d. a call argument that reads a field of an older bar's object (nz(pivot[1].price)): the engine changed the
  //    object only for the hoisted copy and left its name in the code, so the script stopped with "pivot_var" undeclared
  [/(\b(\w+)\?\.type==="MemberExpression"&&\2\.computed&&[\w$]+\(\2\.object,(\w+)\)&&([\w$]+)\(\2,"",\3\);)([\s\S]{0,4000}?)else \2\.object\.type==="MemberExpression"\?([\w$]+)\(\2\.object,(\w+),\3\):\2\.object\.type==="CallExpression"/,
    (m, a, T, I, W, mid, NR, E) => a + mid + 'else ' + T + '.object.type==="MemberExpression"?(' + T + '.object.computed?' + W + '(' + T + '.object,"",' + I + '):' + NR + '(' + T + '.object,' + E + ',' + I + ')):' + T + '.object.type==="CallExpression"'],
  // e. a name the engine never declared (pivot_var): its final check now adds the node kinds above that name to the
  //    error (his names become x, values are left out), so the server's check of failing scripts says where it was
  [/(for\(const (\w) of Object\.keys\((\w)\)\)\{)(if\(\w+\.has\(\2\)\)continue;const (\w)=\3\[\2\];if\(Array\.isArray\(\5\)\)for\(const (\w) of \5\)(\w+)\(\6,\3,\2,(\w),(\w)\);else \5&&typeof \5=="object"&&typeof \5\.type=="string"&&\7\(\5,\3,\2,\8,\9\))\}/,
  (m, head, S, T, body) => head + 'try{' + body + '}catch(Z){if(Z&&/^Undeclared identifier/.test(Z.message)&&(Z._n=(Z._n||0)+1)<=9)try{'
    + 'const K=w=>typeof w!="string"?"-":/^\\$|^(get|set|init|pine|core|let|const|var|params|ta|math|array|nz|na|str|request|matrix|map|color|label|line|box|table|plot|close|open|high|low|volume|time|bar_index|length|push|call|apply|value|__\\w+)$/.test(w)?w.replace(/\\$/g,"S"):/^(glb|fn|blk|_)\\d*_/.test(w)?w.replace(/_.*/,"_x"):"x",'
    + 'D=n=>!n?"-":n.type==="Identifier"?"i:"+K(n.name):n.type==="Literal"?"lit":n.type==="MemberExpression"?D(n.object)+(n.computed?"["+(n.property&&n.property.type==="Literal"?String(n.property.value).slice(0,6):n.property&&n.property.type)+"]":"."+K(n.property&&n.property.name)):n.type.replace(/Expression$/,"E");'
    + 'let p=' + T + '.type.replace(/Expression$/,"E").replace(/Statement$/,"S")+"."+' + S + ';'
    + 'if(' + T + '.type==="MemberExpression")p+="("+(' + T + '.computed?"[]":"dot")+")";'
    + 'else if(' + T + '.type==="CallExpression")p+="("+D(' + T + '.callee).slice(0,30)+")";'
    + '{const TN_=' + T + ';if(!Z._s&&/Statement$|^VariableDeclaration$/.test(TN_.type)){Z._s=1;const B=(Z.message.split(String.fromCharCode(34))[1]||"").replace(/_var$/,""),N=w=>typeof w!="string"?"-":B&&w===B?"P":B&&w===B+"_var"?"P_var":B&&(w.endsWith("_"+B+"_var")||w.endsWith("_"+B))?w.split("_")[0]+"_"+(w.endsWith("_var")?"P_var":"P"):/^(param|init|call|get|set|let|const|var|params|pine|core|new|series|data)$/.test(w)?w:K(w),R=(n,d)=>!n||d>12?"~":n.type==="Identifier"?N(n.name):n.type==="Literal"?"0":n.type==="MemberExpression"?R(n.object,d+1)+(n.computed?"["+R(n.property,d+1)+"]":"."+N(n.property&&n.property.name)):n.type==="CallExpression"?R(n.callee,d+1)+"("+n.arguments.map(a=>R(a,d+1)).join(",")+")":n.type==="AssignmentExpression"?R(n.left,d+1)+"="+R(n.right,d+1):n.type==="ExpressionStatement"?R(n.expression,d):n.type==="VariableDeclaration"?n.kind+" "+n.declarations.map(x=>R(x.id,d+1)+"="+R(x.init,d+1)).join(","):n.type==="ConditionalExpression"?R(n.test,d+1)+"?"+R(n.consequent,d+1)+":"+R(n.alternate,d+1):/Binary|Logical/.test(n.type)?R(n.left,d+1)+n.operator+R(n.right,d+1):/^Array(Expression|Pattern)$/.test(n.type)?"["+n.elements.map(a=>R(a,d+1)).join(",")+"]":n.type==="UnaryExpression"?n.operator+R(n.argument,d+1):n.type==="ReturnStatement"?"return "+R(n.argument,d+1):/Function/.test(n.type)?"fn":n.type.replace(/Expression$/,"E");Z.message+="@@"+R(TN_,0).slice(0,320)+"@@";Z._N=N}if(!Z._a&&/Function/.test(TN_.type)){Z._a=1;const N=Z._N||K;Z.message+="##"+(TN_.id?N(TN_.id.name):"anon")+"("+(TN_.params||[]).map(x=>x.type==="Identifier"?N(x.name):x.type).join(",")+") n="+(TN_.body&&TN_.body.body?TN_.body.body.length:"e")+"##"}}'
    + 'Z.message+="<"+p.replace(/[^A-Za-z0-9._:()\\[\\]-]/g,"")}catch{}throw Z}}'],
  // g. a drawing method called on an na object (lines.get(0).set_xy2(…) while the slot is still na): Pine does nothing,
  //    the engine stopped the whole script with "Cannot read properties of null". The set_…, get_… and delete calls in
  //    the engine's own code for the script now skip an na object (a get_… gives na); a real object works as before.
  [/return new Function\("",(\w)\)\(\)\}/,
   (m, r) => 'return new Function("",' + r + '.replace(/\\.(set_\\w+|get_\\w+|delete)\\(/g,"?.$1?.("))()}'],
  [/new Function\("",`var _r = \$\{(\w)\}\n; return _r;`\)\(this\)/,
   (m, p) => 'new Function("",`var _r = ${' + p + '.replace(/\\.(set_\\w+|get_\\w+|delete)\\(/g,"?.$1?.(")}\n; return _r;`)(this)'],
  // f. a function the engine's first look missed (a name it learns only when it reaches the function): names used
  //    before that point were left as they were and later ones renamed, so a variable of that name went missing
  //    (pivot_var). The script is read again once with the full list of functions; nothing changes for other scripts.
  [/parse\(\)\{const (\w)=\[\];for\(this\.collectTopLevelFunctionNames\(\);/,
   (m, e) => 'parse(){const R=this.__parse0(),L=[...this.functionNames].filter(n=>!this.__f0.has(n));globalThis.__pinLate=L;'
     + 'if(L.length&&!this.__re){this.__re=1;this.pos=0;this.paramScopes=[];this.loopValueCounter=0;this.onceCounter=0;this.forLoopCount=0;'
     + 'this.functionTupleArity=new Map;this.functionParamNames=new Map;this.tupleLiteralStart=new WeakMap;return this.__parse0()}return R}'
     + '__parse0(){const ' + e + '=[];for(this.collectTopLevelFunctionNames(),this.__f0||(this.__f0=new Set(this.functionNames));'],
  // h. request.security inside the script's own functions: the engine ran the secondary series from a cut-down copy of
  //    the script that, with two levels of functions, a loop or an if around the call, never reached the call, so the
  //    script stopped with "Cannot read properties of undefined". As on TradingView the requested value is now always
  //    computed: the whole script is run on the requested series, and if the call still sits behind a condition on the
  //    chart's timeframe, that run sees the chart's timeframe as the caller does on TradingView.
  [/async function ([\w$]+)\(([\w$]+),([\w$]+),([\w$]+)\)\{const ([\w$]+)=typeof \4=="string"\?\4:"",([\w$]+)=\5\.match\(\/p\\d\+\$\/\)\?\.\[0\]\?\?\5,([\w$]+)=\2\._ltfTruncatedBodies\?\.\[\6\];return \3\.runPretranspiled\(\7\?\?\2\.transpiledFn,\2\.inputs\)\}/,
   (m, F, c, pt, nm, r, n, sl) => {
     const ok = '(R&&R.params&&R.params[' + r + '])';
     return 'async function ' + F + '(' + c + ',' + pt + ',' + nm + '){const ' + r + '=typeof ' + nm + '=="string"?' + nm + ':"",' + n + '=' + r + '.match(/p\\d+$/)?.[0]??' + r + ',' + sl + '=' + c + '._ltfTruncatedBodies?.[' + n + '];'
       + 'let R=await ' + pt + '.runPretranspiled(' + sl + '??' + c + '.transpiledFn,' + c + '.inputs);'
       + 'if(' + sl + '&&!' + ok + ')R=await ' + pt + '.runPretranspiled(' + c + '.transpiledFn,' + c + '.inputs);'
       + 'if(!' + ok + '&&' + pt + '.timeframe!==' + c + '.timeframe){const T0=' + pt + '.timeframe;' + pt + '.timeframe=' + c + '.timeframe;try{R=await ' + pt + '.runPretranspiled(' + c + '.transpiledFn,' + c + '.inputs)}finally{' + pt + '.timeframe=T0}}'
       + 'if(!' + ok + ')throw new Error("security value not reached in the requested series (slice "+(' + sl + '?1:0)+", nested "+(' + r + '.length>' + n + '.length?1:0)+", keys "+Object.keys(R&&R.params||{}).length+")");'
       + 'return R}';
   }],
  // i. text joined with an empty (na) text: on TradingView the empty part adds nothing ("1W" + na is "1W"); the engine
  //    wrote "NaN" there, so a label built from timeframe.period read "1DNaN" on the daily chart (Omid, Dec 20). Every
  //    + in the script now goes through a small join, which leaves numbers as they were and drops only an na beside a text
  //    (str.tostring(na) is already the text "NaN" and stays so, as on TradingView). Omid Dabbaghchi Mokri
  [/BinaryExpression:([\w$]+)=function\(([\w$]+),([\w$]+)\)\{const ([\w$]+)=\2\.operator==="in";/,
   (m, V, t, e, i) => 'BinaryExpression:' + V + '=function(' + t + ',' + e + '){if(' + t + '.type==="BinaryExpression"&&' + t + '.operator==="+"){'
     + e + '.write("((__pa,__pb)=>typeof __pa===\\"string\\"?__pa+(typeof __pb===\\"number\\"&&__pb!==__pb?\\"\\":__pb):typeof __pb===\\"string\\"&&typeof __pa===\\"number\\"&&__pa!==__pa?__pb:__pa+__pb)(");this[' + t + '.left.type](' + t + '.left,' + e + ');' + e + '.write(", ");this[' + t + '.right.type](' + t + '.right,' + e + ');' + e + '.write(")");return}'
     + 'const ' + i + '=' + t + '.operator==="in";'],
  // j. a trace of the script's labels, kept as numbers in the scene's LD: how many it made, how many the engine removed
  //    because the script holds more than its max_labels_count (oldest first, as on TradingView), and how many a re-run
  //    of the open bar took back and how many the script deleted itself (with up to 12 kinds of those, and whether they went on the last bar or on the bar that made them), with up to 12 different kinds of removed ones (their words, numbers shown as #). It changes no result; it only shows where
  //    a label TradingView draws was lost. Also up to 16 kinds of the labels it made, and on the last bar the order of makes (N), deletes (D, D* for one taken from label.all) and label.all reads (A). Omid Dabbaghchi Mokri
  [/this\._labels\.push\((\w+)\),this\._enforceMaxCount\(\),\1\}_enforceMaxCount\(\)\{const (\w+)=this\.context\.indicator\?\.max_labels_count\?\?50,([\s\S]{0,160}?)(\w+)\._deleted\|\|\(\4\._deleted=!0,(\w+)\+\+\)/,
   (m, g, e, mid, s2, n) => '(this.context.__lst=this.context.__lst||{cr:0,lim:0,rb:0,lt:[]}).cr++,'
     + '((__k)=>{const L=this.context.__lst;L.ct=L.ct||[];L.ct.length<16&&!L.ct.includes(__k)&&L.ct.push(__k)})(typeof ' + g + '.text==="string"?' + g + '.text.replace(/[0-9.,]+/g,"#").slice(0,40):"?"),'
     + '(this.context.idx===this.context.length-1&&((__k)=>{const L=this.context.__lst;L.ev=L.ev||[];const __t=L.ev[L.ev.length-1];if(__t&&__t.replace(/ x\\d+$/,"")===__k){const __m=/ x(\\d+)$/.exec(__t);L.ev[L.ev.length-1]=__k+" x"+((__m?+__m[1]:1)+1)}else L.ev.length<160&&L.ev.push(__k)})("N:"+(typeof ' + g + '.text==="string"?' + g + '.text.replace(/[0-9.,]+/g,"#").slice(0,30):"?"))),'
     + '(this.context.__lst.q=(this.context.__lst.q|0)+1,' + g + '.__q=this.context.__lst.q),'
     + 'this._labels.push(' + g + '),this._enforceMaxCount(),' + g
     + '}_enforceMaxCount(){const ' + e + '=this.context.indicator?.max_labels_count??50,' + mid + s2 + '._deleted||(' + s2 + '._deleted=!0,' + n + '++,'
     + '(this.context.__lst=this.context.__lst||{cr:0,lim:0,rb:0,lt:[]}).lim++,((__k)=>this.context.__lst.lt.length<12&&!this.context.__lst.lt.includes(__k)&&this.context.__lst.lt.push(__k))(typeof ' + s2 + '.text==="string"?' + s2 + '.text.replace(/[0-9.,]+/g,"#").slice(0,40):"?"))'],
  [/rollbackFromBar\((\w+)\)\{this\._labels=this\._labels\.filter\((\w+)=>\2\._createdAtBar<\1\)/,
   (m, e, i) => 'rollbackFromBar(' + e + '){const __n=this._labels.length;this._labels=this._labels.filter(' + i + '=>' + i + '._createdAtBar<' + e + ');'
     + '(this.context.__lst=this.context.__lst||{cr:0,lim:0,rb:0,lt:[]}).rb+=__n-this._labels.length'],
  [/delete\((\w+)\)\{\1&&\(\1\._deleted=!0\)\}get all\(\)\{return this\._labels/,
   (m, e) => 'delete(' + e + '){' + e + '&&!' + e + '._deleted&&((this.context.__lst=this.context.__lst||{cr:0,lim:0,rb:0,lt:[]}).dd=(this.context.__lst.dd|0)+1,'
     + '((__k)=>{const L=this.context.__lst;L.dt=L.dt||[];L.dt.length<12&&!L.dt.includes(__k)&&L.dt.push(__k)})((typeof ' + e + '.text==="string"?' + e + '.text.replace(/[0-9.,]+/g,"#").slice(0,40):"?")'
     + '+(this.context.idx===this.context.length-1?" @last":"")+(' + e + '._createdAtBar===this.context.idx?" @same":"")),'
     + 'this.context.idx===this.context.length-1&&((__k)=>{const L=this.context.__lst;L.ev=L.ev||[];const __t=L.ev[L.ev.length-1];if(__t&&__t.replace(/ x\\d+$/,"")===__k){const __m=/ x(\\d+)$/.exec(__t);L.ev[L.ev.length-1]=__k+" x"+((__m?+__m[1]:1)+1)}else L.ev.length<160&&L.ev.push(__k)})((' + e + '._va?"D*:":"D:")+(typeof ' + e + '.text==="string"?' + e + '.text.replace(/[0-9.,]+/g,"#").slice(0,30):"?")+" ~"+((this.context.__lst.q|0)-(' + e + '.__q|0))));'
     + e + '&&(' + e + '._deleted=!0)}get all(){return this._labels'],
  [/get all\(\)\{return this\._labels\.filter\((\w+)=>!\1\._deleted\)\}/,
   (m, x) => 'get all(){const __a=this._labels.filter(' + x + '=>!' + x + '._deleted);if(this.context.idx===this.context.length-1){'
     + 'const L=(this.context.__lst=this.context.__lst||{cr:0,lim:0,rb:0,lt:[]});L.ev=L.ev||[];L.ev.length<80&&L.ev.push("A"+__a.length);for(const z of __a)z._va=1}return __a}'],
  // k. barstate.isnew on the last bar: TradingView draws the last bar from its latest realtime update, and every update
  //    after the bar's first has barstate.isnew false (the first update's drawings and var changes are rolled back). The
  //    engine runs the last bar once, as that first update, so a script that keeps a drawing only when isnew is false
  //    lost it here (Kurdistani RSI Helper's pivot labels, Omid, Dec 20). The last bar now reads isnew false, as on
  //    TradingView; earlier bars are unchanged. Reads of isnew and isconfirmed on the last bar are counted in LD.bs.
  //    Omid Dabbaghchi Mokri
  [/get isnew\(\)\{return!this\._live\}/,
   () => 'get isnew(){const __l=this.context.idx===this.context.length-1;if(__l){const L=(this.context.__lst=this.context.__lst||{cr:0,lim:0,rb:0,lt:[]});L.bs=L.bs||{};L.bs.isnew=(L.bs.isnew|0)+1}return!this._live&&!__l}'],
  [/get isconfirmed\(\)\{return this\.context\.data\.closeTime\.data\[this\.context\.idx\]<=Date\.now\(\)\}/,
   () => 'get isconfirmed(){if(this.context.idx===this.context.length-1){const L=(this.context.__lst=this.context.__lst||{cr:0,lim:0,rb:0,lt:[]});L.bs=L.bs||{};L.bs.isconfirmed=(L.bs.isconfirmed|0)+1}return this.context.data.closeTime.data[this.context.idx]<=Date.now()}'],
  [/get islast\(\)\{return this\.context\.idx===this\.context\.length-1\}get isfirst\(\)\{return this\.context\.idx===0\}get ishistory\(\)\{return this\.context\.idx<this\.context\.length-1\}get isrealtime\(\)\{return this\.context\.idx===this\.context\.length-1\}/,
   () => '__bsn(k){if(this.context.idx===this.context.length-1){const L=(this.context.__lst=this.context.__lst||{cr:0,lim:0,rb:0,lt:[]});L.bs=L.bs||{};L.bs[k]=(L.bs[k]|0)+1;'
     + 'if(k==="isrealtime"||k==="islast"){L.ev=L.ev||[];const c=k==="isrealtime"?"R":"S",t=L.ev[L.ev.length-1];if(t&&t.replace(/ x\\d+$/,"")===c){const m=/ x(\\d+)$/.exec(t);L.ev[L.ev.length-1]=c+" x"+((m?+m[1]:1)+1)}else L.ev.length<160&&L.ev.push(c)}}}'
     + 'get islast(){this.__bsn("islast");return this.context.idx===this.context.length-1}get isfirst(){return this.context.idx===0}'
     + 'get ishistory(){this.__bsn("ishistory");return this.context.idx<this.context.length-1}get isrealtime(){this.__bsn("isrealtime");return this.context.idx===this.context.length-1}'],
  // m. x[n] of a value the engine keeps no history for (a function's result f()[1], array.get(a, 0)[1]): the engine gave
  //    the value of this bar, so label.delete(f()[1]) deleted the label the script had just made on the last bar and
  //    Kurdistani RSI Helper's pivot labels (240, D, W, 1M) were lost (Omid, Dec 20). On TradingView x[n] is the value n
  //    bars back, which can never be a drawing made after that bar: such a drawing now reads as na. Everything else is
  //    as before. Omid Dabbaghchi Mokri
  [/get\((\w+),(\w+)\)\{if\(\(\2==null\|\|Number\.isNaN\(\2\)\)&&\(\2=0\),typeof \2=="number"&&!Number\.isInteger\(\2\)&&\(\2=Math\.trunc\(\2\)\),\1 instanceof (\w+)\)return \1\.get\(\2\);if\(Array\.isArray\(\1\)\)\{const (\w+)=\1\.length-1-\2;return \4<0\|\|\4>=\1\.length\?NaN:\1\[\4\]\}return \1\}/,
   (m, e, i, Y, r) => m.slice(0, -('return ' + e + '}').length) + 'return ' + i + '>0&&' + e + '&&typeof ' + e + '=="object"&&typeof ' + e + '._createdAtBar=="number"&&' + e + '._createdAtBar>this.idx-' + i + '?NaN:' + e + '}'],
  // p. an array, matrix, map or object handed out by request.security: on TradingView every bar of the requested series gives
  //    a copy of what it held on that bar. The engine kept the same object for all bars, so the chart read on every old bar
  //    what the array held at the very end. The value is now copied on the requested bar and again where the chart reads it.
  //    Omid Dabbaghchi Mokri
  [/return ([\w$]+)\.params\[([\w$]+)\]\.length===0\?\1\.params\[\2\]\.push\(([\w$]+)\):\1\.params\[\2\]\[\1\.params\[\2\]\.length-1\]=\3,\1\._requestParamSources\|\|/,
   (m, t, r, n) => 'if(' + t + '.isSecondaryContext&&typeof ' + n + '=="object"&&' + n + ')' + n + '=(globalThis.__pinSnap||(globalThis.__pinSnap=' + pinSnap + '))(' + n + ');' + m],
  [/const ([\w$]+)=([\w$]+)\.params\[([\w$]+)\]\[([\w$]+)\];if\(!([\w$]+)&&([\w$]+)\)\{const/,
   m => m.replace(/^const [\w$]+=[\w$]+\.params\[[\w$]+\]\[[\w$]+\]/, x => { const i = x.indexOf('='); return x.slice(0, i + 1) + '(__v=>typeof __v=="object"&&__v&&globalThis.__pinSnap?globalThis.__pinSnap(__v):__v)(' + x.slice(i + 1) + ')'; })],
  [/const ([\w$]+)=([\w$]+)\.params\[([\w$]+)\]\[([\w$]+)\];return!/,
   m => m.replace(/^const [\w$]+=[\w$]+\.params\[[\w$]+\]\[[\w$]+\]/, x => { const i = x.indexOf('='); return x.slice(0, i + 1) + '(__v=>typeof __v=="object"&&__v&&globalThis.__pinSnap?globalThis.__pinSnap(__v):__v)(' + x.slice(i + 1) + ')'; })],
  // q. str.tostring with a format of two parts ("+0.0;-0.0"): TradingView takes the first part for zero and up and the second
  //    for a number below zero, which is then written without its own minus sign. The engine wrote both parts into the text
  //    ("+0.3;-0.0"). Omid Dabbaghchi Mokri
  [/function ([\w$]+)\(([\w$]+),([\w$]+),([\w$]+)\)\{if\(!Number\.isFinite\(\2\)\)return String\(\2\);const\{prefix:/,
   (m, f, t, e, i) => m.replace('{if(', '{if(Number.isFinite(' + t + ')&&typeof ' + e + '=="string"&&' + e + '.indexOf(";")>0){const __p=' + e + '.split(";");if(__p.length===2&&/[#0]/.test(__p[0])&&/[#0]/.test(__p[1]))return ' + t + '<0?' + f + '(-' + t + ',__p[1],' + i + '):' + f + '(' + t + ',__p[0],' + i + ')}if(')],
  // r. every array the engine made carried 43 functions of its own, made anew each time, so a script that makes arrays on
  //    every bar spent its time and memory there. The functions only need the run they belong to: they are made once a run
  //    and shared. No result changes. Omid Dabbaghchi Mokri
  [/(this\.array=([\w$]+),this\.type=([\w$]+),this\.context=([\w$]+)),([\w$]+\(this,"_abs"\),[^{}]*?)\}get length\(\)\{return this\.array\.length\}/,
   (m, head, a, b, c, rest) => {
     const L = [...rest.matchAll(/this\.(_\w+)=([\w$]+)\(this\.context\)/g)]; if (L.length < 30 || rest.replace(/this\._\w+=[\w$]+\(this\.context\),?/g, '').replace(/[\w$]+\(this,"_\w+"\),?/g, '') !== '') return m;
     return head + '}get __gm(){const c=this.context;if(c&&c.__gm)return c.__gm;const m={' + L.map(x => x[1] + ':' + x[2] + '(c)').join(',') + '};if(c)Object.defineProperty(c,"__gm",{value:m,configurable:!0});return m}'
       + L.map(x => 'get ' + x[1] + '(){return this.__gm.' + x[1] + '}').join('') + 'get length(){return this.array.length}';
   }],
  // s. the two fields of every series value set plainly: the same object, made several times faster. Omid Dabbaghchi Mokri
  [/(this\.data=[\w$]+,this\.offset=[\w$]+,)[\w$]+\(this,"beforeStart",NaN\),[\w$]+\(this,"varip"\)/, (m, a) => a + 'this.beforeStart=NaN,this.varip=void 0'],
  // t. a function's own parameter read with history (p[1]): on TradingView a bar without a call keeps the value of the last
  //    call. The engine read the bar before, also when the call stands in an if, a ?: or after an and/or and
  //    was not made on that bar (checked on BTCUSDT 1h, 2026-12-24). Only the functions that read such a history pay for it,
  //    and a call made on every bar gives what it gave. A script's functions are made anew on every bar, so what a function reads
  //    is looked up once for each place it is called from: asked anew each time, it took half of a long run (2026-12-25).
  //    Omid Dabbaghchi Mokri
  [/call\(([\w$]+),([\w$]+),\.\.\.([\w$]+)\)\{this\.pushId\(\2\);try\{const ([\w$]+)=\1\(\.\.\.\3\);/,
   (m, f, i, r, n) => 'call(' + f + ',' + i + ',...' + r + '){this.pushId(' + i + ');try{const __hm=this.__hpm||(this.__hpm=new Map);let __he=__hm.get(' + i + ');if(!__he||__he.n!==' + f + '.name){__he={n:' + f + '.name,h:(' + histParams + ')(' + f + ')};__hm.set(' + i + ',__he)}const __h=__he.h;if(__h)for(const __k of __h)if(__k<' + r + '.length)' + r + '[__k]=this.__ch(this.__ik(this.peekId(),__k),' + r + '[__k],1);const ' + n + '=' + f + '(...' + r + ');'],
  // z. every call of a function wrote its whole path anew as a text ("_fn3|_fn7|…") and looked its values up by it, on every bar.
  //    Each path is now written once and the same text is used again: the same values, found much faster. Omid Dabbaghchi Mokri
  [/pushId\(([\w$]+)\)\{const ([\w$]+)=this\._pathStack\.length>0\?this\._pathStack\[this\._pathStack\.length-1\]:"",([\w$]+)=\2\?\2\+"\|"\+\1:\1;/,
   (m, e, i, r) => '__ik(p,e){const T=this.__pt||(this.__pt=new Map);let c=T.get(p);c||T.set(p,c=new Map);let r=c.get(e);r===void 0&&(r=p?p+"|"+e:""+e,c.set(e,r));return r}pushId(' + e + '){const ' + i + '=this._pathStack.length>0?this._pathStack[this._pathStack.length-1]:"",' + r + '=this.__ik(' + i + ',' + e + ');'],
  [/class ([\w$]+)\{constructor\(([\w$]+),([\w$]+)=0\)\{this\.data=\2,this\.offset=\3,this\.beforeStart=NaN/, (m, c) => { SERIES = c; return m; }],
  [/loopError\(([\w$]+)\)\{throw new ([\w$]+)\(\1\)\}/, m => '__ch(k,v,c){const H=this.__chs||(this.__chs=new Map),S=v&&typeof v==="object"&&Array.isArray(v.data)&&typeof v.get==="function",x=S?v.get(0):v;let e=H.get(k);if(!e){e={b:-1,a:[]};H.set(k,e)}if(e.b===this.idx&&e.a.length)e.a[e.a.length-1]=x;else{if(c&&e.b>=0){let g=Math.min(this.idx-e.b-1,5e3);const l=e.a[e.a.length-1];for(;g>0;g--)e.a.push(l)}e.a.push(x);e.b=this.idx}const R=new ' + SERIES + '(e.a);if(typeof x==="boolean"&&this.pineVersion>=6)R.beforeStart=!1;return R}' + m],
  [/([\w$]+)\.idx>([\w$]+)\.lastIdx&&\(\2\.lastIdx>=0&&\(\2\.prevLastTrueIndex=\2\.currentLastTrueIndex\),\2\.lastIdx=\1\.idx\);const ([\w$]+)=([^;]+);let ([\w$]+)=\2\.prevLastTrueIndex;return \3&&\(\5=\1\.idx\),\2\.currentLastTrueIndex=\5,\5===null\?NaN:\1\.idx-\5/,
   (m, t, n, s, x, a) => t + '.idx>' + n + '.lastIdx&&(' + n + '.lastIdx>=0&&(' + n + '.prevLastTrueIndex=' + n + '.currentLastTrueIndex),' + n + '.lastIdx=' + t + '.idx,' + n + '.__c=(' + n + '.__c|0)+1);const ' + s + '=' + x + ';let ' + a + '=' + n + '.prevLastTrueIndex;return ' + s + '&&(' + a + '=' + n + '.__c),' + n + '.currentLastTrueIndex=' + a + ',' + a + '===null?NaN:' + n + '.__c-' + a],
  // v. the counter of a loop whose value is kept (loopNames above)
  [/([\w$]+)=([\w$]+)\(([\w$]+),(\{generator:[\w$]+,comments:[\w$]+\}\);)/, (m, p, ho, o, rest) => p + '=((' + loopNames + ')(' + o + '),' + ho + ')(' + o + ',' + rest],
  // x. a function that ends with a loop: a break keeps the value of the round before it, as on TradingView; the engine
  //    emptied it at the start of every round. Omid Dabbaghchi Mokri
  [/this\._emitLastValue\(([\w$]+)\.body\.body,([\w$]+)\)\?\(\1\.body\.body\.unshift\(\2\([\w$]+\(\)\)\),/, (m, i, s) => 'this._emitLastValue(' + i + '.body.body,' + s + ')?('],
  // w. time, time_close, year, hour and the like returned by a function in [a, b] were the live thing, not this bar's number,
  //    so a[1] was empty. Only those: strategy.closedtrades and strategy.opentrades are a number with functions of their own
  //    (strategy.closedtrades.profit(i) in a loop), and reading them as a plain number stopped every script with a trade
  //    table (2026-12-25). Omid Dabbaghchi Mokri
  [/get\(([\w$]+),([\w$]+)\)\{(?=if\(\(\2==null\|\|Number\.isNaN\(\2\)\)&&\(\2=0\),typeof \2=="number"&&!Number\.isInteger\(\2\))/, (m, e, i) => m + 'if(' + e + '!==null&&(typeof ' + e + '=="function"||typeof ' + e + '=="object")&&!(' + e + ' instanceof ' + SERIES + ')&&!Array.isArray(' + e + ')&&"__value"in ' + e + '){const V=' + e + '.__value;if(V instanceof ' + SERIES + ')return V.get(' + i + ')}'],
  // y. time_close("240") gave the start of the 4-hour bar; it is its end, as on TradingView (checked on BTCUSDT 1h, 2026-12-24).
  //    Omid Dabbaghchi Mokri
  [/([\w$]+)=this\.context\.data\[this\.dataField\],([\w$]+)=([\w$]+)\.from\(\1\)\.get\(([\w$]+)\);if\(isNaN\(\2\)\|\|\2==null\)return NaN;let ([\w$]+);if\(!([\w$]+)\|\|([^{]+?)\)\5=\2;else\{const ([\w$]+)=([\w$]+)\(\6\);(if\(!\8\)throw[^;]+;const ([\w$]+)=[^;]+;)\5=([\w$]+)\(\2,(\8,[^;]+)\)\}/,
   (m, a, o, y, n, l, tf, same, c, he, mid, u, sy, rest) => a + '=this.context.data[this.dataField],' + o + '=' + y + '.from(' + a + ').get(' + n + ');if(isNaN(' + o + ')||' + o + '==null)return NaN;let ' + l + ';if(!' + tf + '||' + same + ')' + l + '=' + o + ';else{const ' + c + '=' + he + '(' + tf + ');' + mid
     + 'const __cl=this.dataField==="closeTime",__o=__cl?' + y + '.from(this.context.data.openTime).get(' + n + '):' + o + ';' + l + '=' + sy + '(__o,' + rest + ');if(__cl){const M=/^(\\d*)M$/.exec(' + tf + ');if(M){const D=new Date(' + l + ');' + l + '=Date.UTC(D.getUTCFullYear(),D.getUTCMonth()+(+M[1]||1),D.getUTCDate(),D.getUTCHours())}else ' + l + '+=this.context.pine.timeframe.in_seconds(' + tf + ')*1e3}}'],
  // u. ta.rising, ta.falling and ta.barssince count the bars on which they were called, the same way. Omid Dabbaghchi Mokri
  [/(function [\w$]+\(([\w$]+)\)\{return\(([\w$]+),([\w$]+),([\w$]+)\)=>\{const [\w$]+=[\w$]+\.from\(\4\)\.get\(0\),([\w$]+)=)([\w$]+)\.from\(\3\)(;return [\w$]+\(\2,\5,\6,[\w$]+,!0\)\}\})/, (m, h, t, e, i, r, s, y, z) => h + '(' + r + '?' + t + '.__ch("rf|"+' + r + ',' + e + '):' + y + '.from(' + e + '))' + z],
  [/(function [\w$]+\(([\w$]+)\)\{return\(([\w$]+),([\w$]+),([\w$]+)\)=>\{const [\w$]+=[\w$]+\.from\(\4\)\.get\(0\),([\w$]+)=)([\w$]+)\.from\(\3\)(;return [\w$]+\(\2,\5,\6,[\w$]+,!1\)\}\})/, (m, h, t, e, i, r, s, y, z) => h + '(' + r + '?' + t + '.__ch("rf|"+' + r + ',' + e + '):' + y + '.from(' + e + '))' + z],
];
// l. a strategy's own max_lines_count, max_labels_count, max_boxes_count and max_polylines_count: the engine kept them with
//    the strategy but counted with the indicator's, so every strategy lost all but its last 50 drawings (Kurdistani Mokri
//    Strategy on BTCUSDT 4h, 2026-12-24: TradingView 501 lines and 502 boxes, here 50 and 50). Omid Dabbaghchi Mokri
// how far before the chart's first bar a higher timeframe is read, in ms (written into the page as text: nothing from outside)
export const htfBack = function (md, h, ext, ht) {
  const old = Math.max(30 * 864e5, 2 * h); if (!(md?.length > 1) || !(h > md[1].openTime - md[0].openTime)) return old;
  const s = md[0].openTime, e = md[md.length - 1].openTime;
  if (!ht) return Math.max(old, ext * h);
  if (ht >= 1000) { const n = Math.ceil((e - s) / h); return n < ht ? (ht - n) * h : s % h; }
  if (h >= 864e5) return Math.max(old, ext * h);
  const d = new Date(s); return s - (h < 36e5 ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) : Date.UTC(d.getUTCFullYear(), 0, 1));
};
export function patchPinets(body, ext = 0, steps = null, ht = 0) {
  const missed = [];
  for (const [re, f] of PINETS_FIXES) { if (re.test(body)) body = body.replace(re, f); else missed.push(String(re).slice(1, 30)); }
  let n = 0; body = body.replace(/this\.context\.indicator\?\.max_(labels|lines|boxes|polylines)_count\?\?50/g, (m, k) => { n++; return '(this.context.indicator?.max_' + k + '_count??((this.context.strategy?.config?.max_' + k + '_count|0)||50))'; });
  if (!n) missed.push('strategy drawing limits');
  // v. old lines, labels, boxes and polylines are taken away the way TradingView does it (measured there on BTCUSDT 1h,
  //    2026-12-26): their number may grow to five over the script's limit, and only then is it cut back to the limit, all at
  //    once. The oldest go first, but one that a variable still holds (now, or as far back as the script reads that variable's
  //    history) stays; one held only in an array, a map or an object does not. If more than five over the limit would still
  //    stay, the oldest of those go too, down to the limit. The engine cut to the limit at every new one and took also
  //    those a variable held, so a script that asks its old lines for their price got no answer. Omid Dabbaghchi Mokri
  //    A plain variable (no var) whose history the script never reads holds nothing, not even on the bar it is filled (seen
  //    there the same day): the line it points to goes like any other. Omid Dabbaghchi Mokri
  {
    const step = (what, re, f) => { if (re.test(body)) body = body.replace(re, f); else missed.push('old drawings: ' + what); };
    step('fields', /this\.beforeStart=NaN,this\.varip=void 0\}/, () => 'this.beforeStart=NaN,this.varip=void 0,this.dw=-1,this.ib=-1,this.vr=0}');
    step('init', /init\(e,i,r=0\)\{let n;return /, m => '__dw1(s,v){if(typeof v==="object"&&v!==null&&v._createdAtBar!==void 0&&v._deleted!==void 0){if(s.dw<0){s.dw=0;(this.__dwS||(this.__dwS=[])).push(s)}s.ib=this.idx}else if(s.dw>=0)s.ib=this.idx}'
      + '__dwDrop(a,l){const H=new Set;for(const s of this.__dwS||[]){if(!s.vr&&(s.dw<1||s.ib<this.idx-1))continue;const d=s.data,z=d.length-1;for(let k=s.vr||s.ib===this.idx?0:1;k<=s.dw&&k<=z;k++){const v=d[z-k];if(typeof v==="object"&&v!==null)H.add(v)}}'
      + 'const w=a.length-l,o=[],b=[],t=a[a.length-1];for(const x of a){if(o.length>=w)break;x!==t&&!H.has(x)?o.push(x):b.push(x)}if(a.length-o.length>l+5)for(const x of b){if(o.length>=w)break;o.push(x)}return o}'
      + 'init(e,i,r=0){const s=this.__init0(e,i,r);if(s instanceof y)this.__dw1(s,s.data[s.data.length-1]);return s}__init0(e,i,r=0){let n;return ');
    step('var', /const s=this\.typedSeries\(\[n\],n\);return r&&\(s\.varip=!0\),s\}/, () => 'const s=this.typedSeries([n],n);s.vr=1;this.__dw1(s,n);return r&&(s.varip=!0),s}');
    step('set', /set\(e,i\)\{if\(e instanceof y\)\{e\.set\(0,typeof i=="number"\?this\.precision\(i\):i\);return\}/, () => 'set(e,i){if(e instanceof y){if(typeof i=="number")e.set(0,this.precision(i));else{e.set(0,i);this.__dw1(e,i)}return}');
    step('get', /e instanceof y\)return e\.get\(i\);if\(Array\.isArray\(e\)\)\{const r=e\.length-1-i;/, m => m.replace('return e.get(i)', '{i>0&&e.dw>=0&&e.dw<i&&(e.dw=i);return e.get(i)}'));
    step('param', /if\(i\)\{const n=new y\(e\.data,e\.offset\+i\);/, m => m.replace('if(i){', 'if(i){i>0&&e.dw>=0&&e.dw<i&&(e.dw=i);'));
    let k = 0;
    body = body.replace(/if\((\w)\.length>(\w)\)\{const (\w)=\1\.length-\2;let (\w)=0;for\(const (\w) of this\._(lines|labels|boxes|polylines)\)\{if\(\4>=\3\)break;/g,
      (m, i, e, r, n, z) => { k++; return 'if(' + i + '.length>' + e + '+5){let ' + n + '=0;for(const ' + z + ' of this.context.__dwDrop(' + i + ',' + e + ')){'; });
    if (k !== 4) missed.push('old drawings: limits ' + k);
  }
  // w. "var x = f()" with a function of the script's own: Pine works f() out once, on the variable's first bar. The engine called
  //    it on every bar and threw the answer away, so the lines and labels such a function makes were made again on
  //    every bar (seen against TradingView, 2026-12-26). Omid Dabbaghchi Mokri
  {
    const re = /(createInitVarCall\(([\w$]+),([\w$]+),([\w$]+)=!1\)\{[\s\S]{0,260}?return \4&&[\w$]+\.push\(this\.createLiteral\(!0\)\),)(this\.createCallExpression\([\w$]+,[\w$]+\))\}/;
    if (re.test(body)) body = body.replace(re, (m, h, t, e, i, c) => h + '{type:"LogicalExpression",operator:"||",left:{...' + t + '},right:' + c + '}}');
    else missed.push('var from a function');
  }
  // n. a strategy's order size is cut to the market's own smallest step, as on TradingView (0.00001 for BTCUSDT on Binance);
  //    without it the engine cuts at 0.000001 and the money figures drift by a few cents (Omid Dabbaghchi Mokri)
  if (steps) {
    const re = /const ([\w$]+)=([\w$]+)\.pine\?\.syminfo\?\.mincontract;return typeof \1=="number"&&\1>0\?\1:1e-6/;
    if (re.test(body)) body = body.replace(re, (m, e, t) => m.slice(0, -4) + '(__k=>__k>=0?+("1e-"+__k):1e-6)((' + JSON.stringify(steps) + ')[String(' + t + '.pine?.syminfo?.ticker||"")])');
    else missed.push('order size step');
  }
  // m. (only for the scripts worked out on TradingView's depth) request.security on a higher timeframe reads its history from
  //    30 days before the chart's first bar. On TradingView that start follows the higher timeframe itself, as the chart's own
  //    does (checked on BTCUSDT, 2026-12-24): under an hour from the first of the month, from an hour from the first of the
  //    year, the day and longer from the market's beginning. So on a 1-hour chart the 4-hour levels start with the chart, on a
  //    15-minute one they start in January, and the daily ones are there from the first bar.
  //    ext = bars of a higher timeframe read before the chart; ht = 1 the rule above, 0 always ext bars, 1000 or more: that
  //    many bars in all. Omid Dabbaghchi Mokri
  if (ext) {
    const re = /([\w$]+)=Math\.max\(1e3\*60\*60\*24\*30,2\*([\w$]+)\*1e3\)/, q = /([\w$]+)=([\w$]+)\.sDate\|\|\(\2\.marketData\?\.length>0\?\2\.marketData\[0\]\.openTime:void 0\),[\w$]+=[\w$]+\?void 0:\1\?\1-/.exec(body);
    if (re.test(body) && q) body = body.replace(re, (m, v, h) => v + '=(' + htfBack + ')(' + q[2] + '.marketData,' + h + '*1e3,' + (ext | 0) + ',' + (ht | 0) + ')');
    else missed.push('higher timeframe history');
    // o. color.new cuts a transparency of 89.9 down to 89; TradingView keeps the fraction (0x1a, not 0x1c)
    const ct = /\?100:([\w$]+)\(Math\.trunc\(([\w$]+)\),0,100\)/;
    if (ct.test(body)) body = body.replace(ct, '?100:$1($2,0,100)'); else missed.push('transparency');
    //    and works the opacity out as 1 - transparency/100, so 90 gives 0x19 (25.4999), not 0x1a (seen on BTCUSDT 1h, 2026-12-24)
    const al = /Math\.round\(255\*\(100-([\w$]+)\)\/100\)\.toString\(16\)/;
    if (al.test(body)) body = body.replace(al, 'Math.round(255*(1-$1/100)).toString(16)'); else missed.push('opacity');
  }
  return { body, missed };
}
export function patchCore(body) {
  const missed = [];
  for (const [a, b] of CORE_FIXES) { if (body.includes(a)) body = body.replace(a, () => b); else missed.push(a.slice(0, 40)); }
  return { body, missed };
}
