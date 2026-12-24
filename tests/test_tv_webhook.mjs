/* cloudflare/tv-webhook/worker.js with a made-up KV and Telegram. Author: Omid Dabbaghchi Mokri.
   Run: node tests/test_tv_webhook.mjs */
import { readFileSync } from 'node:fs';
const W = (await import('data:text/javascript;base64,' + Buffer.from(readFileSync(new URL('../cloudflare/tv-webhook/worker.js', import.meta.url))).toString('base64'))).default;
let good = 0, bad = 0; const ok = (c, w) => { c ? good++ : (bad++, console.log('FAILED:', w)); };
const M = new Map(), slow = () => new Promise(r => setTimeout(r, 20 + Math.random() * 30));
const env = { ALERTS: { async get(k) { await slow(); return M.has(k) ? M.get(k) : null; }, async put(k, v) { await slow(); M.set(k, v); } }, TG_TOKEN: 't', TG_CHAT: 'c', TG_THREAD: '7' };
const jobs = [], ctx = { waitUntil(p) { jobs.push(p); } }, tg = [];
globalThis.fetch = async (u, o) => { tg.push(JSON.parse(o.body)); return new Response('{}'); };
const post = o => W.fetch(new Request('https://x/tv', { method: 'POST', body: JSON.stringify(o) }), env, ctx);
const feed = async q => (await (await W.fetch(new Request('https://x/alerts?limit=200' + (q || '')), env, ctx)).json()).alerts;
M.set('list', JSON.stringify([{ at: 5, symbol: 'OLD', tf: '60', price: 1, side: 'buy', text: 'x' }]));
await post({ symbol: 'ADAUSDT', tf: '60', side: 'buy', price: '0.1', text: 'n | L' }); await Promise.all(jobs);
ok(tg.length === 1 && tg[0].message_thread_id === 7, 'the bot never asked: the plain line goes out');
let l = await feed('&by=bot'); await Promise.all(jobs);
ok(l.length === 2 && l[0].symbol === 'ADAUSDT' && l[1].symbol === 'OLD' && M.has('bot'), 'new and old alerts in one feed, newest first; the bot is noted');
const S = ['ADA', 'LINK', 'BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'AVAX'].flatMap(s => ['60', '240'].map(tf => ({ symbol: s + 'USDT', tf, side: 'sell', price: 2, text: 'n | La' })));
await Promise.all(S.map(post)); await Promise.all(jobs);
ok(tg.length === 1, 'the bot is there: no plain line'); 
l = await feed(); ok(l.filter(a => a.text === 'n | La').length === 16, 'sixteen in the same second, none lost: ' + l.length);
M.set('bot', String(Date.now() - 16 * 60e3)); await post(S[0]); await Promise.all(jobs);
ok(tg.length === 2, 'the bot is away again: the plain line is back');
ok((await W.fetch(new Request('https://x/tv', { method: 'POST', body: '{}' }), { ...env, HOOK_KEY: 'k' }, ctx)).status === 403, 'key');
console.log(good + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
