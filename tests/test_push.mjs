/* Tests for server/push/push.mjs, the alert notification service — Author: Omid Dabbaghchi Mokri.
   Run: node tests/test_push.mjs  (no network: Binance and the push services are stand-ins) */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
process.env.NO_START = '1'; process.env.DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'ekpush-'));
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };
const P = await import('../server/push/push.mjs');

/* VAPID: a valid ES256 token for the push service's origin, signed by the key the browser was given */
const tok = P.vapid('https://fcm.googleapis.com'), [h, p, s] = tok.split('.');
const raw = Buffer.from(P.V.pub, 'base64url');
const pub = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') }, format: 'jwk' });
ok(raw.length === 65 && raw[0] === 4, 'vapid: public key is an uncompressed P-256 point');
ok(crypto.verify('sha256', Buffer.from(h + '.' + p), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')), 'vapid: signature verifies');
const pl = JSON.parse(Buffer.from(p, 'base64url'));
ok(pl.aud === 'https://fcm.googleapis.com' && pl.exp > Date.now() / 1000 && pl.exp < Date.now() / 1000 + 86400 && /^https:\/\/entekhab\.net/.test(pl.sub), 'vapid: claims');

/* only known push services */
ok(P.epOK('https://fcm.googleapis.com/fcm/send/abc') && P.epOK('https://updates.push.services.mozilla.com/wpush/v2/x') && P.epOK('https://web.push.apple.com/Q'), 'endpoint: real push services pass');
ok(!P.epOK('https://evil.com/x') && !P.epOK('http://fcm.googleapis.com/x') && !P.epOK('https://fcm.googleapis.com:8443/x') && !P.epOK('https://u:p@fcm.googleapis.com/x') && !P.epOK('https://fcm.googleapis.com.evil.com/x'), 'endpoint: anything else is refused');

/* alerts are cleaned to the shape the page saves */
ok(P.clean({ id: 'x', sym: 'btc', on: true, k: 'price', c: 'gt', v: 1 }) === null, 'clean: lower-case symbol refused');
ok(P.clean({ id: 'a b', sym: 'BTC', k: 'price', c: 'gt', v: 1 }) === null, 'clean: odd id refused');
const c1 = P.clean({ id: 'a1', sym: 'BTC', on: true, k: 'price', c: 'gt', v: '100', msg: 'hi\u202ethere\u0007', extra: 'x' });
ok(c1 && c1.v === 100 && c1.msg === 'hithere' && !('extra' in c1), 'clean: numbers, hidden characters, unknown fields');
ok(P.clean({ id: 'i', sym: 'ETH', on: true, k: 'ind', c: 'up', v: 30, ind: { id: 'evil' }, tf: '1h' }) === null, 'clean: unknown indicator refused');

/* the checker: prices and candles from a stand-in Binance, pushes to a stand-in push service */
let price = 100, pushes = [], kl = null;
globalThis.fetch = async (u, o) => {
  u = String(u);
  if (u.includes('ticker/price')) { const syms = JSON.parse(decodeURIComponent(u.split('symbols=')[1])); return { ok: true, json: async () => syms.map(x => ({ symbol: x, price: String(price) })) }; }
  if (u.includes('klines')) return { ok: true, json: async () => kl };
  pushes.push({ u, o }); return { ok: true, status: 201 };
};
const ep = 'https://fcm.googleapis.com/fcm/send/test1', id = P.idOf(ep);
P.db.subs[id] = { ep, lang: 'fa', q: [], log: [], a: [
  P.clean({ id: 'once1', sym: 'BTC', on: true, k: 'price', c: 'up', v: 105, mode: 'once' }),
  P.clean({ id: 'ev1', sym: 'BTC', on: true, k: 'price', c: 'gt', v: 101, mode: 'every' })] };
await P.tick();
ok(pushes.length === 0 && P.db.subs[id].q.length === 0, 'checker: nothing fires below the levels');
price = 106; await P.tick();
const S = P.db.subs[id];
ok(S.q.length === 2 && pushes.length === 2, 'checker: both alerts fire when price crosses');
ok(/^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/.test(pushes[0].o.headers.Authorization) && pushes[0].o.headers.TTL === '86400', 'push: VAPID header and one-day TTL');
ok(S.a[0].on === false && S.a[1].on === true, 'checker: a once-alert turns itself off, an every-time alert stays on');
ok(S.q[0].body.includes('BTC/USDT') && S.q[0].set && S.q[0].set.on === false, 'checker: the event carries its text and the new state');
await P.tick();
ok(S.q.length === 2, 'checker: an every-time alert waits a minute before firing again');
/* RSI crossing up on a closed candle */
const closes = []; for (let i = 0; i < 60; i++) closes.push(100 - i); closes.push(140);   /* a long fall, then a jump */
const t0 = Date.now() - 62 * 36e5; kl = closes.map((c, i) => [t0 + i * 36e5, 0, 0, 0, String(c), 0, t0 + (i + 1) * 36e5 - 1]); kl.push([Date.now(), 0, 0, 0, '140', 0, Date.now() + 36e5]);
S.a.push(P.clean({ id: 'rsi1', sym: 'ETH', on: true, k: 'ind', c: 'up', v: 30, tf: '1h', mode: 'once', at: 1, ind: { id: 'rsi', len: 14 } }));
pushes = []; await P.tick();
ok(S.q.some(e => e.aid === 'rsi1' && e.body.includes('RSI 14')), 'checker: RSI crossing 30 on a closed candle fires');

/* a once-alert that fired on the server stays off when an older copy comes from the page, but the owner can switch it on again */
{
  const { default: http } = await import('node:http');
  await new Promise(r => P.server.listen(0, '127.0.0.1', r)); const port = P.server.address().port;
  const post = (b) => new Promise(r => { const q = http.request({ port, host: '127.0.0.1', path: '/push/sub', method: 'POST', headers: { origin: 'https://entekhab.net', 'content-type': 'application/json' } }, res => { let d = ''; res.on('data', c => d += c); res.on('end', () => r({ s: res.statusCode, j: JSON.parse(d) })); }); q.end(JSON.stringify(b)); });
  const fired = S.a.find(a => a.id === 'once1');
  let r = await post({ ep, lang: 'fa', alerts: [{ id: 'once1', sym: 'BTC', on: true, k: 'price', c: 'up', v: 105, mode: 'once' }] });
  ok(r.s === 200 && P.db.subs[id].a[0].on === false, 'merge: an old page copy does not switch a fired once-alert back on');
  r = await post({ ep, lang: 'fa', alerts: [{ id: 'once1', sym: 'BTC', on: true, k: 'price', c: 'up', v: 105, mode: 'once', last: fired.last }] });
  ok(r.s === 200 && P.db.subs[id].a[0].on === true, 'merge: switching it on after seeing the firing works');
  r = await post({ ep: 'https://evil.example/x', alerts: [] });
  ok(r.s === 400, 'http: unknown push host refused');
  P.server.close();
}
console.log((n - fails) + '/' + n + ' passed'); process.exit(fails ? 1 : 0);
