/* Author: Omid Dabbaghchi Mokri
   The account service (cloudflare/account) in this process, on an SQLite in memory, for the browser checks of the alerts
   (tests/tools_notify.js): what the pages ask api.entekhab.net is answered by the real code. No mail leaves: it is caught in `out`. */
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
registerHooks({ resolve(s, c, next) { return s.startsWith('@noble/') ? { url: 'data:text/javascript,export const secp256k1={},keccak_256=()=>{}', shortCircuit: true } : next(s, c); } });
const root = new URL('../cloudflare/account/', import.meta.url);
export async function account({ mail = true } = {}) {
  const { default: worker } = await import(new URL('src/index.js', root).href), S = await import(new URL('src/store.js', root).href);
  const sql = new DatabaseSync(':memory:'); sql.exec(readFileSync(new URL('schema.sql', root), 'utf8'));
  const run = (q, a) => ({ meta: { changes: Number(sql.prepare(q).run(...a).changes) } });
  const st = (q, a = []) => ({ bind: (...x) => st(q, x), first: async () => sql.prepare(q).get(...a) || null, all: async () => ({ results: sql.prepare(q).all(...a) }), run: async () => run(q, a), now: () => /returning|^\s*select/i.test(q) ? { results: sql.prepare(q).all(...a), meta: {} } : run(q, a) });
  const DB = { prepare: q => st(q), batch: async l => { sql.exec('BEGIN'); try { const r = l.map(x => x.now()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
  const pair = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }), jw = pair.publicKey.export({ format: 'jwk' });
  const env = { DB, DATA_KEY: crypto.randomBytes(32).toString('base64url'), SITE_ORIGIN: 'https://entekhab.net', ALERT_SERVER_KEY: Buffer.concat([Buffer.from([4]), Buffer.from(jw.x, 'base64url'), Buffer.from(jw.y, 'base64url')]).toString('base64url') };
  if (mail) Object.assign(env, { RESEND_KEY: 'test', ALERT_FROM: 'entekhab.net <alerts@mail.example>' });
  const out = [], calls = [], wait = [], ctx = { waitUntil: p => wait.push(p) }, real = globalThis.fetch;
  globalThis.fetch = async (u, o) => { if (u !== 'https://api.resend.com/emails') return real(u, o); out.push(JSON.parse(o.body)); return new Response('{}', { status: 200 }); };
  const ask = async r => { const a = await worker.fetch(r, env, ctx); await Promise.all(wait.splice(0)); return a; };
  /* a page's request → the answer of the service; person.sid is the cookie the browser would hold */
  async function route(page, who, o = {}) {
    await page.route('**/assets/account/config.js*', r => r.fulfill({ contentType: 'application/javascript', body: 'self.EK_ACCT={api:"https://api.entekhab.net",v:1,alerts:true,mail:' + (o.mail !== false) + '};' }));      /* checked switched on, whatever the site stands at */
    await page.route('https://api.entekhab.net/**', async r => {
      const q = r.request(), u = new URL(q.url()), cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type,x-ek-csrf', 'access-control-allow-methods': 'GET,POST,PUT,DELETE' };
      calls.push(q.method() + ' ' + u.pathname); if (o.cut && o.cut()) return r.abort(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      const h = new Headers({ origin: 'https://entekhab.net', 'cf-connecting-ip': '10.1.1.1' }); if (who() && who().sid) h.set('cookie', '__Host-eks=' + who().sid); const body = q.postData(); if (body) h.set('content-type', 'application/json');
      const a = await ask(new Request(q.url(), { method: q.method(), headers: h, body: body || undefined, redirect: 'manual' })); try { await r.fulfill({ status: a.status, headers: cors, contentType: 'application/json', body: await a.text() }); } catch (e) { }
    });
  }
  /* the checking service's signed call */
  async function server(path, body) {
    const t = JSON.stringify(body), ts = Date.now(), msg = `ek-alerts-1\n${path}\n${ts}\n` + crypto.createHash('sha256').update(t).digest('hex'), s = crypto.sign('sha256', Buffer.from(msg), { key: pair.privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
    return (await ask(new Request('https://api.entekhab.net' + path, { method: 'POST', headers: { 'x-ek-t': String(ts), 'x-ek-s': s }, body: t }))).json();
  }
  async function person() { const uid = await S.newUser(env); return { uid, sid: await S.newSession(env, uid) }; }
  return { route, server, person, out, calls, sql, env };
}
