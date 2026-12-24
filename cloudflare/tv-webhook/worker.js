/* entekhab.net — TradingView webhook receiver (Cloudflare Worker).
   Author: Omid Dabbaghchi Mokri

   TradingView alert → POST https://<worker>/tv  → the alert is kept (Cloudflare KV, the last 60 in each of 4 drawers).
   The Telegram bot on the server (scripts/bot_signals.py) reads GET /alerts?by=bot every few seconds and posts each one
   in the group with the indicator's picture and an explanation. The site reads GET /alerts for Pine Studio (/studio/).

   The plain line this Worker used to send to Telegram itself is now only the spare wheel: it goes out when the bot has
   not asked for alerts in the last 15 minutes, so a signal is never lost and never comes twice.

   Bindings (set in the Cloudflare dashboard, never in this file):
     ALERTS    KV namespace (required)
     HOOK_KEY  secret, optional: when set, an alert must carry it, either as ?key=… in the URL or "key" in a JSON body
     TG_TOKEN  secret, optional: Telegram bot token, for the spare plain line
     TG_CHAT   variable, optional: the Telegram chat or channel id
     TG_THREAD variable, optional: forum topic id inside TG_CHAT

   TradingView "Message" can be plain text or JSON, e.g.
     {"symbol":"{{ticker}}","tf":"{{interval}}","price":{{close}},"text":"EMA cross up","key":"…"} */

const MAX = 200, DRAWERS = 4, EACH = 60, BOT_AWAY = 15 * 60e3, BOT_NOTE = 5 * 60e3;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type' };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS } });
const clip = (s, n) => String(s == null ? '' : s).slice(0, n);
const read = async (env, k) => { try { const l = JSON.parse((await env.ALERTS.get(k)) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
const drawer = a => { let h = 0; for (const c of a.symbol + '|' + a.tf) h = (h * 31 + c.charCodeAt(0)) >>> 0; return 'list' + h % DRAWERS; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* several alerts often arrive in the same second (all charts close a candle together) and KV has no lock: every alert goes
   into the drawer of its own market, then looks a moment later whether it is still there, and goes in again if not */
async function keep(env, a) {
  const k = drawer(a), id = JSON.stringify(a);
  for (let i = 0; i < 4; i++) {
    const l = await read(env, k);
    if (l.some(x => JSON.stringify(x) === id)) return;
    l.unshift(a);
    await env.ALERTS.put(k, JSON.stringify(l.slice(0, EACH)));
    await sleep(1100 + Math.random() * 900);
  }
}

async function plain(env, a) {
  const head = [a.symbol, a.tf, a.side].filter(Boolean).join(' · ');
  const msg = '🔔 TradingView' + (head ? '\n' + head : '') + (a.price != null ? '\n$' + a.price : '') + (a.text ? '\n' + a.text : '');
  try {
    await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.assign({ chat_id: env.TG_CHAT, text: msg, disable_web_page_preview: true }, env.TG_THREAD ? { message_thread_id: Number(env.TG_THREAD) } : {}))
    });
  } catch (e) { /* the alert is stored even if Telegram is unreachable */ }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });

    if (req.method === 'GET' && url.pathname === '/alerts') {
      const keys = ['list', ...Array.from({ length: DRAWERS }, (_, i) => 'list' + i)];      /* 'list': the one drawer of before */
      const list = (await Promise.all(keys.map(k => read(env, k)))).flat().sort((x, y) => y.at - x.at);
      const n = Math.min(MAX, Math.max(1, +url.searchParams.get('limit') || 50));
      if (url.searchParams.get('by') === 'bot') {
        const at = +((await env.ALERTS.get('bot')) || 0);
        if (Date.now() - at > BOT_NOTE) ctx.waitUntil(env.ALERTS.put('bot', String(Date.now())));
      }
      return json({ alerts: list.slice(0, n), count: list.length });
    }

    if (req.method === 'POST' && url.pathname === '/tv') {
      const raw = clip(await req.text(), 4000);
      let body = null;
      try { body = JSON.parse(raw); } catch (e) { /* plain-text message */ }
      if (env.HOOK_KEY) {
        const k = url.searchParams.get('key') || (body && body.key);
        if (k !== env.HOOK_KEY) return json({ ok: false, error: 'bad key' }, 403);
      }
      // a small guard against floods: at most 30 alerts a minute
      const minute = Math.floor(Date.now() / 60000), rk = 'rate:' + minute;
      const used = +((await env.ALERTS.get(rk)) || 0);
      if (used >= 30) return json({ ok: false, error: 'rate limited' }, 429);
      await env.ALERTS.put(rk, String(used + 1), { expirationTtl: 120 });

      const a = {
        at: Date.now(),
        symbol: clip(body && (body.symbol || body.ticker), 40),
        tf: clip(body && (body.tf || body.interval), 12),
        price: body && isFinite(+body.price) ? +body.price : null,
        side: clip(body && (body.side || body.action), 16),
        text: clip(body ? (body.text || body.message || body.comment || '') : raw, 600)
      };
      if (!a.text && body) a.text = clip(JSON.stringify(Object.fromEntries(Object.entries(body).filter(([k]) => k !== 'key'))), 600);
      ctx.waitUntil(keep(env, a));                          /* TradingView gets its answer at once */
      if (env.TG_TOKEN && env.TG_CHAT) {
        const bot = +((await env.ALERTS.get('bot')) || 0);
        if (Date.now() - bot > BOT_AWAY) ctx.waitUntil(plain(env, a));
      }
      return json({ ok: true });
    }

    if (url.pathname === '/') return json({ service: 'entekhab.net TradingView webhook', v: 2, post: '/tv', feed: '/alerts' });
    return json({ ok: false, error: 'not found' }, 404);
  }
};
