/* entekhab.net: the memory of the liquidations in the 3D chart, on Omid's own server, inside the walls service. Author: Omid Dabbaghchi Mokri.
   No free source keeps old liquidations, so the page knew only those since it was opened. This listens to the same two public streams the page
   listens to and keeps the last day: Binance futures (it publishes at most one per coin and second, the newest one) and Bybit (all of them).
   So a day's sum is at least this much, not everything there was.
   GET /liqs?s=BTCUSDT   the day in numbers, and its 500 biggest one by one: [time, price, dollars, 0 a long | 1 a short, 0 Binance | 1 Bybit]
   Nothing about a visitor is read, kept or logged. A fault here never stops the walls. */
import fs from 'node:fs';
import path from 'node:path';

const E = process.env, DIR = E.DATA || '/data', FILE = path.join(DIR, 'liqs.json'), DAY = 86400, MAX = 40000, SHOW = 500, now = () => Date.now() / 1000;
const BN = E.LQ_BN || 'wss://fstream.binance.com/stream?streams=', BY = E.LQ_BY || 'wss://stream.bybit.com/v5/public/linear';
const log = (...a) => console.log(new Date().toISOString().slice(0, 19), 'liqs', ...a);

export function liqs(pairs) {
  const S = new Map(pairs.map(p => [p, []])), up = { bn: 0, by: 0 }; let from = now();
  /* what an earlier run left; a pause of more than ten minutes means the day is not whole before it */
  try { const k = JSON.parse(fs.readFileSync(FILE, 'utf8')); for (const [p, L] of S) for (const x of k.l && k.l[p] || []) if (Array.isArray(x) && x[0] > now() - DAY && x[0] <= now() && x[1] > 0 && x[2] > 0) L.push(x); if (now() - k.at < 600 && k.from > 0) from = k.from; } catch { }
  function add(pair, t, p, q, side, v) {
    const L = S.get(pair); if (!L || !(p > 0 && q > 0) || !(Math.abs(t - now()) < 3600)) return; L.push([Math.round(t), p, Math.round(p * q), side, v]); if (L.length > MAX) L.splice(0, L.length - MAX);
  }
  /* one line to each exchange for all the coins; it comes back by itself, and one that went quiet without closing is opened again */
  function line(k, url, hello, read, ping) {
    let tries = 0, ws = null, at = 0, t = 0;
    const open = () => {
      let w; try { w = ws = new WebSocket(url); } catch (e) { return void setTimeout(open, 60000); } at = Date.now();
      w.onopen = () => { tries = 0; up[k] = now(); if (hello) w.send(hello); clearInterval(t); if (ping) t = setInterval(() => { try { w.send(ping); } catch { } }, 20000); };
      w.onmessage = e => { if (w !== ws) return; at = Date.now(); let j; try { j = JSON.parse(e.data); } catch { return; } try { read(j); } catch { } };
      w.onclose = () => { if (w !== ws) return; up[k] = 0; clearInterval(t); setTimeout(open, Math.min(60000, 2000 * ++tries)); }; w.onerror = () => { };
    };
    open(); setInterval(() => { if (Date.now() - at > (ping ? 60000 : 1800000)) { const w = ws; ws = null; try { w.close(); } catch { } up[k] = 0; clearInterval(t); open(); } }, 15000).unref();
  }
  line('bn', BN + pairs.map(p => p.toLowerCase() + '@forceOrder').join('/'), null, j => { const o = j && j.data && j.data.o; if (o) { add(o.s, (+o.T || Date.now()) / 1000, +o.ap || +o.p, +o.z || +o.q, o.S === 'SELL' ? 0 : 1, 0); } });
  line('by', BY, JSON.stringify({ op: 'subscribe', args: pairs.map(p => 'allLiquidation.' + p) }), j => { if (j && Array.isArray(j.data) && /^allLiquidation\./.test(j.topic || '')) for (const x of j.data) { add(x.s, (+x.T || Date.now()) / 1000, +x.p, +x.v, x.S === 'Buy' ? 0 : 1, 1); } }, '{"op":"ping"}');
  function trim() { const a = now() - DAY; for (const L of S.values()) { let i = 0; while (i < L.length && L[i][0] < a) i++; if (i) L.splice(0, i); } }
  function save() { trim(); try { fs.writeFileSync(FILE + '.new', JSON.stringify({ at: Math.round(now()), from: Math.round(from), l: Object.fromEntries(S) })); fs.renameSync(FILE + '.new', FILE); } catch (e) { log('save', e.message); } }
  setInterval(save, 120000).unref();
  return {
    save, pairs,
    health: () => ({ bn: !!up.bn, by: !!up.by, n: [...S].map(([p, L]) => p + ' ' + L.length).join(', '), from: Math.round(Math.max(from, now() - DAY)) }),
    json(p) {
      const L = S.get(p); if (!L) return null; trim(); const d = { n: L.length, long: 0, short: 0 }; for (const x of L) d[x[3] ? 'short' : 'long'] += x[2];
      const first = L.length >= MAX ? L[0][0] : from; return { v: 1, s: p, t: Math.round(now()), since: Math.round(Math.max(first, now() - DAY)), up: { bn: !!up.bn, by: !!up.by }, day: d, big: (L.length > SHOW ? L.slice().sort((a, b) => b[2] - a[2]).slice(0, SHOW) : L.slice()).sort((a, b) => a[0] - b[0]) };
    }
  };
}
