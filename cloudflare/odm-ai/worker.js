/* entekhab.net: ODM helpers on Workers AI (Cloudflare Worker, free tier).

   POST /pick with the plan's shape only (side, contract, timeframe in seconds, leverage, risk %, entry and exit counts,
   ATR as % of price, bar count, the tool keys). No account, balance, symbol or anything about the visitor is sent.
   Answer: {"keys": [...]} — a subset of the tool keys.

   POST /fix with one mistake in a plan: its code, the page's own plain explanation, the plan's prices and shares, and the
   fixes the page has already worked out and checked. Answer: {"why": "...", "best": i} — a short explanation for the
   trader and the number of the best fix. The page checks every number in the text and keeps its own if any is new.

   Any failure answers 503 and the page uses its own rules instead.

   Deployed as Worker entekhab-odm on the owner's account (https://entekhab-odm.omid-mokri.workers.dev), edited in the
   Cloudflare dashboard; mirror changes here. Bindings (Cloudflare dashboard): AI = Workers AI.
   Limits, both routes together: 12 calls an hour per visitor address, 300 a day per instance. */
const ORIGINS = ['https://entekhab.net', 'https://www.entekhab.net'];
const MODEL = '@cf/meta/llama-3.1-8b-instruct-fast';
const TOOLS = {
  trend: 'skip test starts against the EMA 200 / ADX trend', vol: 'skip starts where the stop sits inside one ATR of noise',
  volu: 'volume and VWAP filter', struct: 'stop must be beyond the last swing low/high', crowd: 'funding crowding filter (futures)',
  kelly: 'fractional Kelly risk, needs 30+ trades', score: 'plan quality score 0-100', mae: 'stop from past winners adverse excursion, needs long history',
  hour: 'time exit after N candles', stress: 'crash stress test on worst candles', zone: 'entry zone: how far price may run before entry',
  news: 'high-impact US news warning', alt: 'same plan on other coins and timeframes', twin: 'same plan in the opposite direction',
  budget: 'daily loss budget', emerg: 'emergency plan for a sudden move', liq: 'order book liquidity and real slippage',
  whatif: 'what if I had entered on a past date', journal: 'automatic journal', conf: 'confidence calibration', mem: 'behaviour memory of past weak spots',
  edu: 'explain each figure for beginners', lvl: 'level memory: repeated turning levels', hunt: 'stop-hunt map from wicks', scale: 'smart scaled entry shares',
  regret: 'regret factor for closed plans', mtf: 'higher-timeframe agreement', regime: 'results per market regime',
  liqc: 'targets at liquidation clusters (futures)', expire: 'cancel plan if price runs away before fill', split: 'target split optimizer'
};
const LANGS = { en: 'English', fa: 'Persian (Farsi)', ckb: 'Central Kurdish (Sorani, Arabic script)', ar: 'Arabic' };
const CODES = ['num', 'risk', 'inverse', 'spotShort', 'lev', 'noEntry', 'many', 'entryPct', 'stop', 'atr', 'side', 'tp', 'order', 'pctOver', 'trail', 'act'];
const hits = new Map(); let day = '', dayN = 0;

function cors(o) {
  return { 'access-control-allow-origin': o, 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400', vary: 'Origin', 'content-type': 'application/json', 'cache-control': 'no-store' };
}
const out = (o, code, body) => new Response(JSON.stringify(body), { status: code, headers: cors(o) });
const n = (v, lo, hi) => { v = +v; return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo; };
const txt = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').slice(0, max);
const ask = (env, msgs, max) => Promise.race([env.AI.run(MODEL, { messages: msgs, max_tokens: max, temperature: 0.2 }), new Promise((_, j) => setTimeout(() => j(new Error('timeout')), 7000))]);

async function pick(b, env, o) {
  const keys = (Array.isArray(b.tools) ? b.tools : []).filter(k => typeof k === 'string' && TOOLS[k]);
  if (keys.length < 3) return out(o, 400, { error: 'no tools' });
  const p = {
    side: b.side === 'short' ? 'short' : 'long', contract: ['spot', 'linear', 'inverse'].includes(b.contract) ? b.contract : 'linear',
    timeframe_minutes: Math.round(n(b.tfSec, 60, 2592000) / 60), leverage: n(b.lev, 1, 200), risk_pct: n(b.riskPct, 0, 100),
    entries: Math.round(n(b.entries, 0, 10)), exits: Math.round(n(b.exits, 0, 8)), atr_pct_of_price: n(b.atrPct, 0, 100), candles: Math.round(n(b.bars, 0, 100000))
  };
  const list = keys.map(k => `${k}: ${TOOLS[k]}`).join('\n');
  const msgs = [
    { role: 'system', content: 'You help a trader pick analysis tools for one trade plan. Choose the tools that matter for this plan: usually 8 to 14, never more than 16. Leave out tools that do not fit this plan. Futures-only tools never for spot. Reply with only a JSON array of tool keys from the list, nothing else.' },
    { role: 'user', content: `Plan: ${JSON.stringify(p)}\nTools:\n${list}` }
  ];
  const r = await ask(env, msgs, 220);
  const s = String(r && r.response || ''), m = s.match(/\[[\s\S]*?\]/); const ra = Array.isArray(r && r.response) ? r.response : null; if (!m && !ra) throw new Error('no list');
  let k2 = (ra || JSON.parse(m[0])).filter(k => keys.includes(k));
  if (p.contract === 'spot') k2 = k2.filter(k => k !== 'crowd' && k !== 'liqc');
  k2 = [...new Set(k2)];
  if (k2.length < 4 || k2.length > 20) throw new Error('too few');
  return out(o, 200, { keys: k2 });
}

async function fix(b, env, o) {
  const code = CODES.includes(b.code) ? b.code : null, lang = LANGS[b.lang] ? b.lang : 'en';
  const cands = (Array.isArray(b.cands) ? b.cands : []).slice(0, 4).map(c => txt(c, 160)).filter(Boolean);
  if (!code || !cands.length) return out(o, 400, { error: 'no mistake' });
  const nums = a => (Array.isArray(a) ? a : []).slice(0, 10).map(x => (Array.isArray(x) ? x : []).slice(0, 2).map(v => n(v, 0, 1e12)));
  const p = { mistake: code, side: b.side === 'short' ? 'short' : 'long', contract: ['spot', 'linear', 'inverse'].includes(b.contract) ? b.contract : 'linear',
    average_entry: n(b.avg, 0, 1e12), stop: n(b.sl, 0, 1e12), entries_price_share: nums(b.entries), exits_price_share: nums(b.exits) };
  const msgs = [
    { role: 'system', content: `You help a trader fix one mistake in a trade plan. Explain the mistake in ${LANGS[lang]}, in one or two short, plain, friendly sentences a beginner understands, and say which fix is best for this plan. Use only numbers that appear in the plan, the page's note or the fixes; never invent a price. Reply with only JSON: {"why": "...", "best": <number of the best fix>}.` },
    { role: 'user', content: `Plan: ${JSON.stringify(p)}\nPage's note: ${txt(b.rule, 400)}\nFixes, each already checked:\n${cands.map((c, i) => `${i + 1}. ${c}`).join('\n')}` }
  ];
  const r = await ask(env, msgs, 260);
  let j = r && r.response;
  if (typeof j === 'string') { const m = j.match(/\{[\s\S]*\}/); if (!m) throw new Error('no json'); j = JSON.parse(m[0]); }
  if (!j || typeof j !== 'object') throw new Error('no json');
  const why = txt(j.why, 400).trim(), best = Math.round(+j.best);
  if (why.length < 8 || !(best >= 1 && best <= cands.length)) throw new Error('bad answer');
  return out(o, 200, { why, best: best - 1 });
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '', o = ORIGINS.includes(origin) ? origin : ORIGINS[0];
    const url = new URL(req.url), route = url.pathname === '/pick' ? pick : url.pathname === '/fix' ? fix : null;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
    if (!route || req.method !== 'POST') return out(o, 404, { error: 'not found' });
    if (!ORIGINS.includes(origin)) return out(o, 403, { error: 'origin' });
    if (!env.AI) return out(o, 503, { error: 'off' });

    const today = new Date().toISOString().slice(0, 10); if (today !== day) { day = today; dayN = 0; hits.clear(); }
    if (dayN >= 300) return out(o, 503, { error: 'busy' });
    const ip = req.headers.get('cf-connecting-ip') || '?', now = Date.now(), h = (hits.get(ip) || []).filter(t => now - t < 3600e3);
    if (h.length >= 12) return out(o, 429, { error: 'slow down' });
    h.push(now); hits.set(ip, h); dayN++;

    let b; try { const t = await req.text(); if (t.length > 4000) throw 0; b = JSON.parse(t); } catch (e) { return out(o, 400, { error: 'bad body' }); }
    try { return await route(b, env, o); } catch (e) { return out(o, 503, { error: 'model', why: String(e && e.message || e).slice(0, 160) }); }
  }
};
