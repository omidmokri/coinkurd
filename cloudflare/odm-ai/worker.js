/* entekhab.net: ODM "pick for this plan" (Cloudflare Worker, Workers AI free tier).

   POST /pick with the plan's shape only (side, contract, timeframe in seconds, leverage, risk %, entry and exit counts,
   ATR as % of price, bar count, the tool keys). No account, balance, price, symbol or anything about the visitor is sent.
   Answer: {"keys": [...]} — a subset of the tool keys. Any failure answers 503 and the page uses its own rules instead.

   Deployed as Worker entekhab-odm on the owner's account (https://entekhab-odm.omid-mokri.workers.dev), edited in the
   Cloudflare dashboard; mirror changes here. Bindings (Cloudflare dashboard): AI = Workers AI. Limits: 8 picks an hour per visitor address, 300 a day per instance. */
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
const hits = new Map(); let day = '', dayN = 0;

function cors(o) {
  return { 'access-control-allow-origin': o, 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400', vary: 'Origin', 'content-type': 'application/json', 'cache-control': 'no-store' };
}
const out = (o, code, body) => new Response(JSON.stringify(body), { status: code, headers: cors(o) });
const n = (v, lo, hi) => { v = +v; return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo; };

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '', o = ORIGINS.includes(origin) ? origin : ORIGINS[0];
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
    if (url.pathname !== '/pick' || req.method !== 'POST') return out(o, 404, { error: 'not found' });
    if (!ORIGINS.includes(origin)) return out(o, 403, { error: 'origin' });
    if (!env.AI) return out(o, 503, { error: 'off' });

    const today = new Date().toISOString().slice(0, 10); if (today !== day) { day = today; dayN = 0; hits.clear(); }
    if (dayN >= 300) return out(o, 503, { error: 'busy' });
    const ip = req.headers.get('cf-connecting-ip') || '?', now = Date.now(), h = (hits.get(ip) || []).filter(t => now - t < 3600e3);
    if (h.length >= 8) return out(o, 429, { error: 'slow down' });
    h.push(now); hits.set(ip, h); dayN++;

    let b; try { const t = await req.text(); if (t.length > 4000) throw 0; b = JSON.parse(t); } catch (e) { return out(o, 400, { error: 'bad body' }); }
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
    try {
      const r = await Promise.race([env.AI.run(MODEL, { messages: msgs, max_tokens: 220, temperature: 0.2 }), new Promise((_, j) => setTimeout(() => j(new Error('timeout')), 7000))]);
      const s = String(r && r.response || ''), m = s.match(/\[[\s\S]*?\]/); const ra = Array.isArray(r && r.response) ? r.response : null; if (!m && !ra) throw new Error('no list');
      let pick = (ra || JSON.parse(m[0])).filter(k => keys.includes(k));
      if (p.contract === 'spot') pick = pick.filter(k => k !== 'crowd' && k !== 'liqc');
      pick = [...new Set(pick)];
      if (pick.length < 4 || pick.length > 20) throw new Error('too few');
      return out(o, 200, { keys: pick });
    } catch (e) { return out(o, 503, { error: 'model', why: String(e && e.message || e).slice(0, 160) }); }
  }
};
