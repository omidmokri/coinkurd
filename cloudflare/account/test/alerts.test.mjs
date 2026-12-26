/* Author: Omid Dabbaghchi Mokri
   The chart's alerts to «فضای من» and e-mail (src/alerts.js), through the whole account service, on a real SQLite.
   Needs nothing installed:  node --test cloudflare/account/test/alerts.test.mjs
   No mail leaves: what would go to the mail service is caught here. The addresses are example ones. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';

registerHooks({      // the wallet sign-in's curve library is not needed here
  resolve(s, c, next) { return s.startsWith('@noble/') ? { url: 'data:text/javascript,export const secp256k1={},keccak_256=()=>{}', shortCircuit: true } : next(s, c); },
});
const here = new URL('..', import.meta.url).pathname;
const { default: worker } = await import('../src/index.js');
const { plain, cleanRule, LIM } = await import('../src/alerts.js');
const S = await import('../src/store.js');

const sql = new DatabaseSync(':memory:'); sql.exec(readFileSync(here + 'schema.sql', 'utf8'));
const st = (q, a = []) => ({
  bind: (...x) => st(q, x), first: async () => sql.prepare(q).get(...a) || null, all: async () => ({ results: sql.prepare(q).all(...a) }),
  run: async () => ({ meta: { changes: Number(sql.prepare(q).run(...a).changes) } }), now: () => /returning|^\s*select/i.test(q) ? { results: sql.prepare(q).all(...a), meta: {} } : { meta: { changes: Number(sql.prepare(q).run(...a).changes) } },
});
const DB = { prepare: q => st(q), batch: async l => { sql.exec('BEGIN'); try { const r = l.map(x => x.now()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
const pair = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }), jw = pair.publicKey.export({ format: 'jwk' });
const pub = Buffer.concat([Buffer.from([4]), Buffer.from(jw.x, 'base64url'), Buffer.from(jw.y, 'base64url')]).toString('base64url');
const env = { DB, DATA_KEY: crypto.randomBytes(32).toString('base64url'), SITE_ORIGIN: 'https://entekhab.net', RESEND_KEY: 'k', ALERT_FROM: 'entekhab.net <alerts@mail.example>', ALERT_SERVER_KEY: pub };
const SITE = 'https://entekhab.net', out = []; let mailUp = true; const logs = [];
Math.random = () => 0.5;          // the service tidies up on every fiftieth call by chance; here only where a test asks for it
globalThis.fetch = async (u, o) => { assert.equal(u, 'https://api.resend.com/emails'); const m = JSON.parse(o.body); m.idem = o.headers['idempotency-key']; out.push(m); return new Response('{"message":"' + m.to[0] + '"}', { status: mailUp ? 200 : 500 }); };
const ce = console.error; console.error = (...a) => logs.push(a.join(' '));

const wait = []; const ctx = { waitUntil: p => wait.push(p) }; let ipn = 1;
async function call(path, { json, sid, origin = SITE, method, headers = {}, ip } = {}) {
  const h = new Headers(headers); if (origin) h.set('origin', origin); if (sid) h.set('cookie', '__Host-eks=' + sid); h.set('cf-connecting-ip', ip || '10.0.0.' + ipn);
  if (json !== undefined) h.set('content-type', 'application/json');
  const r = await worker.fetch(new Request('https://api.entekhab.net' + path, { method: method || (json !== undefined ? 'POST' : 'GET'), headers: h, body: json !== undefined ? JSON.stringify(json) : undefined }), env, ctx);
  await Promise.all(wait.splice(0)); let j = null; const t = await r.text(); try { j = JSON.parse(t); } catch { } return { st: r.status, j, r };
}
async function server(path, body, o = {}) {
  const t = JSON.stringify(body), ts = o.ts || Date.now(), msg = `ek-alerts-1\n${o.path || path}\n${ts}\n` + crypto.createHash('sha256').update(o.text || t).digest('hex');
  const s = crypto.sign('sha256', Buffer.from(msg), { key: o.key || pair.privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  const r = await worker.fetch(new Request('https://api.entekhab.net' + path, { method: 'POST', headers: { 'x-ek-t': String(ts), 'x-ek-s': s }, body: t }), env, ctx); await Promise.all(wait.splice(0)); return { st: r.status, j: await r.json() };
}
async function person() { ipn++; const uid = await S.newUser(env); return { uid, sid: await S.newSession(env, uid) }; }
const T0 = Date.now() - 60000, rule = (id, x = {}) => ({ a: { id, sym: 'BTC', k: 'price', c: 'up', v: 100000, mode: 'once', from: T0, btf: '1h', ...x }, d: 3, ct: 'به بالا می‌گذرد 100,000', nm: 'سقف', msg: 'ببین http://evil.example/x', sn: 'BTC/USDT' });
let boxN = 0;
async function confirmMail(p, to = `one${++boxN}@example.com`, lang = 'fa') {
  const a = await call('/v1/alerts/mail/start', { json: { email: to, lang, tz: 'Asia/Baghdad' }, sid: p.sid }); assert.equal(a.st, 200, JSON.stringify(a.j));
  const m = out.pop(); assert.deepEqual(m.to, [to]); const code = /\b(\d{6})\b/.exec(m.text)[1]; const c = await call('/v1/alerts/mail/confirm', { json: { flow: a.j.flow, code }, sid: p.sid }); assert.equal(c.st, 200); return m;
}

test('nobody signed out, and no other site, gets in', async () => {
  for (const [p, j] of [['/v1/alerts'], ['/v1/alerts/inbox'], ['/v1/alerts/rules', { put: [] }], ['/v1/alerts/report', { ev: [] }], ['/v1/alerts/mail/start', { email: 'a@example.com' }]]) assert.equal((await call(p, { json: j })).st, 401, p);
  const p = await person(); assert.equal((await call('/v1/alerts/rules', { json: { put: [rule('x')] }, sid: p.sid, origin: 'https://evil.example' })).st, 403);
  assert.equal((await call('/v1/alerts/rules', { json: { put: [rule('x')] }, sid: p.sid, origin: null })).st, 403);
});

test('an alert goes to the server without a name, comes back as one event and one mail, once', async () => {
  const p = await person(); await confirmMail(p);
  const r = await call('/v1/alerts/rules', { json: { put: [rule('a1')] }, sid: p.sid }); assert.equal(r.j.res.a1, 'ok');
  const row = sql.prepare('SELECT * FROM al_rules WHERE aid=?').get('a1'); assert.ok(!/BTC|سقف|100000/.test(JSON.stringify(row)), 'sealed at rest');
  const jobs = (await server('/v1/alerts/jobs', { since: 0, st: { kinds: { usdt: 60 } } })).j; assert.equal(jobs.rules.length, 1); const J = jobs.rules[0];
  assert.ok(!JSON.stringify(jobs).includes(p.uid) && !JSON.stringify(jobs).includes('a1') && !/سقف|evil|example/.test(JSON.stringify(jobs)), 'the checking service sees no account, name, message or address'); assert.equal(J.a.v, 100000);
  const ev = { r: J.r, g: J.g, s: 'o', t: Date.now() - 5000, p: 100001.5 };
  assert.deepEqual((await server('/v1/alerts/fired', { ev: [ev] })).j.res, ['mailed']); assert.equal(out.length, 1); const m = out.pop();
  assert.match(m.subject, /BTC USDT/); assert.match(m.text, /100,001\.5/); assert.ok(!/evil\.example|http:\/\//.test(m.text + m.html), 'no foreign link'); assert.match(m.text, /market\/#chart=BTC&tf=1h/); assert.match(m.text, /Asia\/Baghdad/); assert.ok(m.headers['List-Unsubscribe-Post']);
  assert.deepEqual((await server('/v1/alerts/fired', { ev: [ev] })).j.res, ['gone'], 'a restart that tells it again'); assert.equal(out.length, 0);
  const gone = (await server('/v1/alerts/jobs', { since: jobs.rev })).j; assert.deepEqual(gone.rules, [{ r: J.r }], 'the server is told to drop it');
  const box = (await call('/v1/alerts/inbox', { sid: p.sid })).j.list; assert.equal(box.length, 1); assert.equal(box[0].nm, 'سقف'); assert.equal(box[0].mail, 2); assert.equal(box[0].seen, false);
  assert.equal((await call('/v1/alerts/rules', { json: { put: [rule('a1')] }, sid: p.sid })).j.res.a1, 'done', 'a page that did not hear of it does not switch it on again');
  assert.equal((await call('/v1/alerts/rules', { json: { put: [rule('a1', { from: Date.now() })] }, sid: p.sid })).j.res.a1, 'ok', 'switched on again by the person');
});

test('page and server tell the same firing: one event, one mail; repeats are counted by candle', async () => {
  const p = await person(); await confirmMail(p); const c = Math.floor(Date.now() / 36e5) * 3600;
  await call('/v1/alerts/rules', { json: { put: [rule('b1', { mode: 'bar' })] }, sid: p.sid }); const J = (await server('/v1/alerts/jobs', { since: 0 })).j.rules.at(-1);
  assert.deepEqual((await call('/v1/alerts/report', { json: { ev: [{ aid: 'b1', g: T0, s: 't' + c, t: Date.now(), p: 1 }] }, sid: p.sid })).j.res, ['mailed']);
  assert.deepEqual((await server('/v1/alerts/fired', { ev: [{ r: J.r, g: J.g, s: 't' + c, t: Date.now(), p: 1 }, { r: J.r, g: J.g, s: 't' + (c - 3600), t: Date.now() - 6e5, p: 1 }] })).j.res, ['known', 'mailed']); assert.equal(out.splice(0).length, 2);
  await call('/v1/alerts/rules', { json: { put: [rule('b2', { mode: 'every' })] }, sid: p.sid }); const e = (t) => ({ aid: 'b2', g: T0, s: 'e' + Math.floor(t / 6e4), t, p: 1 }), n = Date.now();
  assert.deepEqual((await call('/v1/alerts/report', { json: { ev: [e(n), e(n - 61e3), e(n - 200e3)] }, sid: p.sid })).j.res, ['mailed', 'known', 'mailed']); out.splice(0);
  const o = await person(); assert.deepEqual((await call('/v1/alerts/report', { json: { ev: [{ aid: 'b1', g: T0, s: 't1', t: n }] }, sid: o.sid })).j.res, ['gone'], 'another account cannot ring it');
});

test('stale: into the inbox with its mark, no mail, and the alert goes on waiting', async () => {
  const p = await person(); await confirmMail(p); await call('/v1/alerts/rules', { json: { put: [rule('c1')] }, sid: p.sid }); const J = (await server('/v1/alerts/jobs', { since: 0 })).j.rules.at(-1);
  assert.deepEqual((await server('/v1/alerts/fired', { ev: [{ r: J.r, g: J.g, s: 'm5', t: Date.now() - 3 * 36e5, p: 1, late: 1 }] })).j.res, ['kept']); assert.equal(out.length, 0);
  const b = (await call('/v1/alerts/inbox', { sid: p.sid })).j.list; assert.equal(b[0].late, true); assert.equal((await call('/v1/alerts', { sid: p.sid })).j.rules.length, 1);
});

test('only what is ticked: mail alone leaves no inbox entry, inbox alone sends no mail; an expired alert is silent', async () => {
  const p = await person(); await confirmMail(p); const n = Date.now();
  await call('/v1/alerts/rules', { json: { put: [{ ...rule('d1'), d: 2 }, { ...rule('d2'), d: 1 }, { ...rule('d3'), d: 0 }, rule('d4', { exp: n - 1000 }), rule('d5', { exp: n + 500 })] }, sid: p.sid }).then(r => assert.deepEqual(r.j.res, { d1: 'ok', d2: 'ok', d3: 'bad', d4: 'expired', d5: 'ok' }));
  await new Promise(f => setTimeout(f, 600));
  assert.deepEqual((await call('/v1/alerts/report', { json: { ev: ['d1', 'd2', 'd3', 'd5'].map(aid => ({ aid, g: T0, s: 'o', t: Date.now(), p: 5 })) }, sid: p.sid })).j.res, ['mailed', 'kept', 'gone', 'expired']);
  assert.equal(out.splice(0).length, 1); assert.deepEqual((await call('/v1/alerts/inbox', { sid: p.sid })).j.list.map(x => x.aid), ['d2']);
});

test('the address: only by the six digits, five tries, on the account that asked; three mails a day to one address', async () => {
  const p = await person(), q = await person(), a = await call('/v1/alerts/mail/start', { json: { email: 'Two@Example.com', lang: 'en' }, sid: p.sid }), code = /\b(\d{6})\b/.exec(out.pop().text)[1], bad = code === '000000' ? '111111' : '000000';
  assert.equal(a.j.to, 'tw***@example.com'); assert.equal((await call('/v1/alerts', { sid: p.sid })).j.mail.to, null, 'nothing before the code');
  assert.equal((await call('/v1/alerts/mail/confirm', { json: { flow: a.j.flow, code }, sid: q.sid })).st, 410);
  for (let i = 0; i < 4; i++) assert.equal((await call('/v1/alerts/mail/confirm', { json: { flow: a.j.flow, code: bad }, sid: p.sid })).st, 400);
  assert.equal((await call('/v1/alerts/mail/confirm', { json: { flow: a.j.flow, code: bad }, sid: p.sid })).st, 429); assert.equal((await call('/v1/alerts/mail/confirm', { json: { flow: a.j.flow, code }, sid: p.sid })).st >= 400, true, 'used up');
  for (const want of [200, 200, 429]) { const z = await person(); assert.equal((await call('/v1/alerts/mail/start', { json: { email: 'two@example.com' }, sid: z.sid })).st, want); } out.splice(0);
  for (const e of ['x', 'a@b', 'a b@example.com', 'a@example.com\r\nBcc: v@example.com', 'a,b@example.com', '<a@example.com>']) assert.equal((await call('/v1/alerts/mail/start', { json: { email: e }, sid: (await person()).sid })).st, 400, e);
});

test('stop: from the mail program, from the link, from the page; then no mail goes', async () => {
  const p = await person(); await confirmMail(p, 'three@example.com', 'ckb'); await call('/v1/alerts/rules', { json: { put: [rule('e1', { mode: 'bar' })] }, sid: p.sid });
  const ring = s => call('/v1/alerts/report', { json: { ev: [{ aid: 'e1', g: T0, s, t: Date.now(), p: 5 }] }, sid: p.sid }); await ring('t1'); const m = out.pop(), url = m.headers['List-Unsubscribe'].slice(1, -1), t = new URL(url).searchParams.get('t');
  assert.match(m.html, /dir="rtl"/); const g = await call('/v1/alerts/unsub?t=' + t, { origin: null }); assert.equal(g.st, 302); assert.match(g.r.headers.get('location'), /^https:\/\/entekhab\.net\/me\/#ek_alstop=/); assert.ok((await call('/v1/alerts', { sid: p.sid })).j.mail.to, 'only opening the link changes nothing');
  assert.equal((await call('/v1/alerts/unsub?t=' + t, { origin: null, method: 'POST' })).st, 200); assert.equal((await call('/v1/alerts', { sid: p.sid })).j.mail.to, null); await ring('t2'); assert.equal(out.length, 0); assert.equal((await call('/v1/alerts/inbox', { sid: p.sid })).j.list.length, 2, 'the inbox goes on');
  await confirmMail(p, 'four@example.com'); await ring('t3'); const t2 = /ek_alstop=([\w-]{32})/.exec(out.pop().text)[1]; assert.equal((await call('/v1/alerts/stop', { json: { t: t2 } })).st, 200); assert.equal((await call('/v1/alerts', { sid: p.sid })).j.mail.to, null);
});

test('limits: mails a day per person, alerts per person; the inbox still gets what no mail went for', async () => {
  const p = await person(); await confirmMail(p, 'five@example.com'); await call('/v1/alerts/rules', { json: { put: [rule('f1', { mode: 'bar' })] }, sid: p.sid });
  for (let i = 0; i < LIM.dayMail + 3; i++) await call('/v1/alerts/report', { json: { ev: [{ aid: 'f1', g: T0, s: 't' + i, t: Date.now(), p: 5 }] }, sid: p.sid });
  assert.equal(out.splice(0).length, LIM.dayMail); const l = (await call('/v1/alerts/inbox', { sid: p.sid })).j.list; assert.equal(l.length, LIM.dayMail + 3); assert.equal(l.filter(x => x.mail === 3).length, 3);
  const many = Array.from({ length: LIM.rules + 5 }, (_, i) => rule('g' + i)); const a = await call('/v1/alerts/rules', { json: { put: many.slice(0, 50) }, sid: p.sid }); assert.equal(Object.values(a.j.res).filter(x => x === 'full').length, 1);
  assert.equal((await call('/v1/alerts/rules', { json: { put: many.slice(50) }, sid: p.sid })).j.res.g54, 'full');
});

test('the mail service is down: the event stays, the logs hold no address; asked again it goes out once under the same name', async () => {
  const p = await person(); await confirmMail(p, 'six@example.com'); await call('/v1/alerts/rules', { json: { put: [rule('h1', { mode: 'bar' })] }, sid: p.sid }); mailUp = false; logs.length = 0;
  await call('/v1/alerts/report', { json: { ev: [{ aid: 'h1', g: T0, s: 't1', t: Date.now(), p: 5 }] }, sid: p.sid }); mailUp = true; assert.ok(logs.length && !/example|BTC/.test(logs.join())); assert.equal((await call('/v1/alerts/inbox', { sid: p.sid })).j.list[0].mail, 4);
  const id = out.pop().idem; sql.prepare('UPDATE al_events SET mail=1 WHERE aid=?').run('h1');       // as if the service had stopped between the row and the mail
  await call('/v1/alerts/report', { json: { ev: [{ aid: 'h1', g: T0, s: 't1', t: Date.now(), p: 5 }] }, sid: p.sid }); assert.equal(out.length, 1); assert.equal(out.pop().idem, id);
});

test('the inbox: read, unread, delete one and all; what is deleted is gone and does not come back', async () => {
  const p = await person(); await call('/v1/alerts/rules', { json: { put: [rule('i1', { mode: 'bar' })] }, sid: p.sid }); const ring = s => call('/v1/alerts/report', { json: { ev: [{ aid: 'i1', g: T0, s, t: Date.now(), p: 5 }] }, sid: p.sid }), list = async () => (await call('/v1/alerts/inbox', { sid: p.sid })).j.list;
  await ring('t1'); await ring('t2'); await ring('t3'); const [x, y] = await list(); await call('/v1/alerts/inbox', { json: { read: [x.id] }, sid: p.sid }); assert.equal((await call('/v1/alerts', { sid: p.sid })).j.unread, 2);
  const o = await person(); await call('/v1/alerts/inbox', { json: { del: 'all' }, sid: o.sid }); await call('/v1/alerts/inbox', { json: { del: [x.id, y.id] }, sid: o.sid }); assert.equal((await list()).length, 3, 'another account deletes nothing here');
  await call('/v1/alerts/inbox', { json: { del: [x.id] }, sid: p.sid }); assert.equal((await list()).length, 2); await ring(x.id.split('.').pop()); assert.equal((await list()).length, 2); await call('/v1/alerts/inbox', { json: { read: 'all' }, sid: p.sid }); await call('/v1/alerts/inbox', { json: { del: 'all' }, sid: p.sid });
  assert.equal((await list()).length, 0); assert.equal(sql.prepare('SELECT COUNT(*) n FROM al_events WHERE user_id=? AND box IS NOT NULL').get(p.uid).n, 0);
});

test('the account is deleted: rules, events and address go with it, the server drops the rules', async () => {
  const p = await person(); await confirmMail(p, 'seven@example.com'); await call('/v1/alerts/rules', { json: { put: [rule('j1', { mode: 'bar' })] }, sid: p.sid }); await call('/v1/alerts/report', { json: { ev: [{ aid: 'j1', g: T0, s: 't1', t: Date.now(), p: 5 }] }, sid: p.sid }); out.splice(0);
  let since = 0, more = true, ref; while (more) { const j = (await server('/v1/alerts/jobs', { since })).j; since = j.rev; more = j.more; ref = j.rules.at(-1)?.r || ref; }
  assert.equal((await call('/v1/account/delete', { json: { confirm: 'delete' }, sid: p.sid })).st, 200);
  for (const t of ['al_rules', 'al_events', 'al_mail']) assert.equal(sql.prepare(`SELECT COUNT(*) n FROM ${t} WHERE user_id=?`).get(p.uid).n, 0, t); assert.deepEqual((await server('/v1/alerts/jobs', { since })).j.rules, [{ r: ref }]);
});

test('the server’s calls: its own key, its own path, the same body, within five minutes', async () => {
  const other = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey; for (const o of [{ key: other }, { path: '/v1/alerts/fired' }, { text: '{}' }, { ts: Date.now() - 6e5 }]) assert.equal((await server('/v1/alerts/jobs', { since: 0 }, o)).st, 403);
  const p = await person(); await server('/v1/alerts/jobs', { since: 0, st: { kinds: { usdt: 70 }, defs: ['rsi'] } }); const j = (await call('/v1/alerts', { sid: p.sid })).j; assert.equal(j.server.kinds.usdt, 70); assert.ok(Date.now() - j.server.seen < 5000);
});

test('plain(): nothing in a mail can become a link; numbers and the three alphabets stay', () => {
  for (const s of ['http://evil.example/a', 'evil.com', 'www.evil.com', 'evil。com', 'evil．com', 'a@b.com', 'tel:+98', '<a href=x>', 'evil\u2024com', '1.2.3.4', 'x.1a.co', 'xn--e1.com', 'evil\u200b.com', 'evil\u2060.com']) assert.ok(!/[\p{L}\p{N}][.\u2024。．][\p{L}]|[/@:]|\d\.\d+\.\d/u.test(plain(s, 200)), s + ' → ' + plain(s, 200));
  assert.equal(plain('RSI (14) به بالای 70.5 رفت، ڕێژەی ۱٫۵٪ −3%', 200), 'RSI (14) به بالای 70.5 رفت، ڕێژەی ۱٫۵٪ −3%'); assert.equal(plain('x'.repeat(500), 60).length, 60);
});

test('cleanRule(): only known fields, checked', () => {
  const a = cleanRule({ id: 'x', sym: 'BTC', k: 'ind', c: 'up', v: 1, tf: '1h', mode: 'evil', evil: 1, ind: { id: 'gen', def: 'rsi', k: 'v', p: { len: 14, __proto__: { z: 1 }, src: 'close', o: {} } } });
  assert.equal(a.mode, 'once'); assert.equal(a.evil, undefined); assert.deepEqual(a.ind.p, { len: 14, src: 'close' });
  for (const b of [null, {}, { id: 'x', sym: 'BTC<', k: 'price', v: 1 }, { id: 'x', sym: 'BTC', k: 'price' }, { id: 'x', sym: 'BTC', k: 'multi', tf: '1h', expr: 'a'.repeat(601) }, { id: '../x', sym: 'BTC', k: 'price', v: 1 }, { id: 'x', sym: 'BTC', k: 'draw', d: { k: 'trend', pts: [{ t: 1 }] } }]) assert.equal(cleanRule(b), null);
});
test.after(() => { console.error = ce; });
