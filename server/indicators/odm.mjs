/* entekhab.net ODM helper on Omid's own server (it was the Cloudflare Worker entekhab-odm).
   POST /odm/pick: the plan's shape only (side, contract, timeframe, leverage, risk %, entry and exit counts, ATR as % of
   price, bar count, the tool keys). Answer {"keys": [...]}: the tools that matter for this plan, by fixed rules.
   POST /odm/fix: one mistake in a plan, the page's own note and the fixes the page already worked out and checked.
   Answer {"why": "...", "best": i}: the page's own note and the fix that keeps the plan closest to what was written.
   No model and no guessing: the same plan always gets the same answer, at once, so the page (which waits about
   8 seconds) never falls back. Nothing about the visitor is stored. Limits: 30 calls an hour per address,
   5000 a day in all. Node only, no packages. */
import http from 'node:http';

const PORT = +(process.env.PORT || 8090);
const ORIGINS = ['https://entekhab.net', 'https://www.entekhab.net'];
const KEYS = ['trend', 'vol', 'volu', 'struct', 'crowd', 'kelly', 'score', 'mae', 'hour', 'stress', 'zone', 'news', 'alt', 'twin',
  'budget', 'emerg', 'liq', 'whatif', 'journal', 'conf', 'mem', 'edu', 'lvl', 'hunt', 'scale', 'regret', 'mtf', 'regime', 'liqc', 'expire', 'split'];
const CODES = ['num', 'risk', 'inverse', 'spotShort', 'lev', 'noEntry', 'many', 'entryPct', 'stop', 'atr', 'side', 'tp', 'order', 'pctOver', 'trail', 'act'];
const FUT = new Set(['crowd', 'liqc']);
const n = (v, lo, hi) => { v = +v; return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo; };
const txt = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/* the tools for one plan: a score for each tool from the plan's shape; the 8 to 14 best, never a futures-only tool
   on spot, never a tool that needs more history than the chart has */
export function pick(b) {
  const have = new Set((Array.isArray(b.tools) ? b.tools : []).filter(k => typeof k === 'string' && KEYS.includes(k)));
  if (have.size < 3) return [400, { error: 'no tools' }];
  const spot = b.contract === 'spot', tf = n(b.tfSec, 60, 2592000) / 60, lev = spot ? 1 : n(b.lev, 1, 200), risk = n(b.riskPct, 0, 100);
  const ent = Math.round(n(b.entries, 0, 10)), ex = Math.round(n(b.exits, 0, 8)), atr = n(b.atrPct, 0, 100), bars = Math.round(n(b.bars, 0, 100000));
  const intra = tf < 240, scalp = tf <= 15, swing = tf >= 1440, hot = atr >= (intra ? 1.5 : 6), big = lev >= 10 || risk > 2;
  const s = {
    score: 100, stress: 90, struct: 88, vol: 86, trend: 84, mtf: 80, zone: ent ? 74 : 0, expire: ent ? 66 : 0,
    budget: big ? 82 : risk > 1 ? 64 : 40, emerg: big || hot ? 78 : 30,
    hunt: tf <= 1440 ? 70 : 45, lvl: 58 + (swing ? 12 : 0),
    scale: ent >= 2 ? 76 : 0, split: ex >= 2 ? 72 : 0,
    hour: intra ? 68 : 20, news: tf <= 240 ? 62 : 35, liq: scalp || lev >= 5 ? 70 : 30, volu: intra ? 60 : 44,
    crowd: spot ? 0 : lev >= 3 ? 74 : 56, liqc: spot ? 0 : lev >= 5 ? 72 : 40,
    regime: bars >= 500 ? 60 + (swing ? 8 : 0) : 0, whatif: bars >= 300 ? 50 : 0, mae: bars >= 1500 ? 58 : 0,
    kelly: bars >= 2000 ? 52 : 0, conf: bars >= 1000 ? 46 : 0,
    alt: 38, twin: 30, edu: 26, journal: 24, mem: 22, regret: 18
  };
  if (hot) { s.vol += 6; s.stress += 4; s.hunt += 6; }
  let keys = KEYS.filter(k => have.has(k) && s[k] > 0 && !(spot && FUT.has(k))).sort((a, b) => s[b] - s[a] || KEYS.indexOf(a) - KEYS.indexOf(b));
  const keep = Math.max(8, Math.min(14, keys.filter(k => s[k] >= 55).length));
  keys = keys.slice(0, keep);
  if (keys.length < 4) return [422, { error: 'too few' }];
  return [200, { keys }];
}

/* one mistake: the page's own explanation, and of the fixes the page already checked, the one that changes the
   fewest numbers of the plan (the page lists its fixes in its own order of preference, so a tie keeps the first) */
export function fix(b) {
  const code = CODES.includes(b.code) ? b.code : null;
  const cands = (Array.isArray(b.cands) ? b.cands : []).slice(0, 4).map(c => txt(c, 160)).filter(Boolean);
  if (!code || !cands.length) return [400, { error: 'no mistake' }];
  const why = txt(b.rule, 400);
  if (why.length < 8) return [422, { error: 'no note' }];
  const changes = c => (c.match(/\d[\d.,٬٫]*/g) || []).length;
  let best = 0; for (let i = 1; i < cands.length; i++) if (changes(cands[i]) < changes(cands[best])) best = i;
  return [200, { why, best }];
}

const hits = new Map(); let day = '', dayN = 0;
function cors(o) {
  return { 'access-control-allow-origin': o, 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400', vary: 'Origin', 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
}
export function handle(req, res) {
  const origin = String(req.headers.origin || ''), o = ORIGINS.includes(origin) ? origin : ORIGINS[0];
  const send = (code, body) => { res.writeHead(code, cors(o)); res.end(JSON.stringify(body)); };
  const path = (req.url || '').split('?')[0], route = path === '/odm/pick' ? pick : path === '/odm/fix' ? fix : null;
  if (req.method === 'OPTIONS') { res.writeHead(204, cors(o)); return res.end(); }
  if (path === '/odm/health' && req.method === 'GET') return send(200, { ok: true, today: dayN });
  if (!route || req.method !== 'POST') return send(404, { error: 'not found' });
  if (!ORIGINS.includes(origin)) return send(403, { error: 'origin' });
  const today = new Date().toISOString().slice(0, 10); if (today !== day) { day = today; dayN = 0; hits.clear(); }
  if (dayN >= 5000) return send(503, { error: 'busy' });
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '?').split(',')[0].trim().slice(0, 64);
  const now = Date.now(), h = (hits.get(ip) || []).filter(t => now - t < 3600e3);
  if (h.length >= 30) return send(429, { error: 'slow down' });
  h.push(now); hits.set(ip, h); dayN++;
  let size = 0, chunks = [], gone = false;
  req.on('data', c => { size += c.length; if (size > 4000) { gone = true; send(400, { error: 'bad body' }); req.destroy(); } else chunks.push(c); });
  req.on('end', () => {
    if (gone) return;
    let b; try { b = JSON.parse(Buffer.concat(chunks).toString('utf8')); if (!b || typeof b !== 'object') throw 0; } catch { return send(400, { error: 'bad body' }); }
    try { const [code, body] = route(b); send(code, body); } catch { send(503, { error: 'rules' }); }
  });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const srv = http.createServer(handle);
  srv.requestTimeout = 10000; srv.headersTimeout = 8000;
  srv.listen(PORT, '0.0.0.0', () => console.log('odm helper on', PORT));
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some(t => now - t < 3600e3)) hits.delete(k); }, 600e3).unref();
}
