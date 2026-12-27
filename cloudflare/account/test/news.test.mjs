/* Author: Omid Dabbaghchi Mokri
   The weekly newsletter (src/news.js) through the whole account service, on a real SQLite. No mail leaves: what would go to the
   mail service is caught here.   node --test cloudflare/account/test/news.test.mjs */
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { registerHooks } from 'node:module'; import { DatabaseSync } from 'node:sqlite'; import crypto from 'node:crypto';
registerHooks({ resolve(s, c, next) { return s.startsWith('@noble/') ? { url: 'data:text/javascript,export const secp256k1={},keccak_256=()=>{}', shortCircuit: true } : next(s, c); } });
const { default: worker } = await import('../src/index.js'), { NL, readIssue, room, run, issueMail } = await import('../src/news.js'), S = await import('../src/store.js');
const sql = new DatabaseSync(':memory:'); sql.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
const st = (q, a = []) => ({ bind: (...x) => st(q, x), first: async () => sql.prepare(q).get(...a) || null, all: async () => ({ results: sql.prepare(q).all(...a) }), run: async () => ({ meta: { changes: Number(sql.prepare(q).run(...a).changes) } }) });
const env = { DB: { prepare: q => st(q), batch: async l => { for (const x of l) await x.run(); } }, DATA_KEY: crypto.randomBytes(32).toString('base64url'), SITE_ORIGIN: 'https://entekhab.net', RESEND_KEY: 'k', NEWS_FROM: 'entekhab.net <news@mail.example>' };
Math.random = () => 0.5; const day = t => new Date(t).toISOString().slice(0, 10), two = s => ({ fa: s + ' فا', ckb: s + ' کو' });
let ISSUE = { id: day(Date.now() - 864e5), items: [{ u: '/learn/articles/a-b/', t: two('عنوان <b>'), d: two('شرح'), m: 5, k: '/krd/learn/articles/a-b/' }], tool: { u: '/board/', t: two('تخته'), d: two('توضیح') }, quote: two('جمله') }, status = 200; const one = [], batch = [];
globalThis.fetch = async (u, o) => { if (u.startsWith('https://entekhab.net/data/newsletter.json')) return new Response(JSON.stringify(ISSUE)); const b = JSON.parse(o.body); if (u.endsWith('/emails')) one.push(b); else { assert.equal(u, 'https://api.resend.com/emails/batch'); batch.push(b); } return status ? new Response('{}', { status }) : Promise.reject(Error('cut')); };
console.error = () => { }; let ip = 1; const ctx = { waitUntil() { } };
async function call(p, json, o = {}) { const h = { origin: 'https://entekhab.net', 'cf-connecting-ip': '10.0.0.' + (o.ip || ++ip), ...o.h }; if (json) h['content-type'] = 'application/json'; const r = await worker.fetch(new Request('https://api.entekhab.net' + p, { method: o.m || (json ? 'POST' : 'GET'), headers: h, body: json ? JSON.stringify(json) : undefined }), env, ctx), t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { } return { st: r.status, j, r }; }
const n = () => sql.prepare('SELECT count(*) n FROM nl_subs').get().n, code = m => /\n(\d{6})\n/.exec(m.text)[1], clear = () => { sql.exec("DELETE FROM al_meta; DELETE FROM rate"); };
async function join(to, lang = 'fa') { const a = await call('/v1/news/start', { email: to, lang }); assert.equal(a.st, 200, JSON.stringify(a.j)); const c = await call('/v1/news/confirm', { flow: a.j.flow, code: code(one.at(-1)) }); assert.equal(c.st, 200); return a.j; }

test('joining needs the code; nothing readable is kept', async () => {
  const a = await call('/v1/news/start', { email: 'One@Example.com', lang: 'ckb' }); assert.equal(n(), 0); assert.equal(one[0].to[0], 'one@example.com'); assert.ok(!JSON.stringify(a.j).includes('one@example.com'));
  const c = code(one[0]), bad = String((+c + 1) % 1e6).padStart(6, '0'); assert.equal((await call('/v1/news/confirm', { flow: a.j.flow, code: bad })).j.error, 'bad_code'); assert.equal(n(), 0);
  assert.equal((await call('/v1/news/confirm', { flow: a.j.flow, code: c })).st, 200); assert.equal((await call('/v1/news/confirm', { flow: a.j.flow, code: c })).st, 410); assert.equal(n(), 1);
  const row = sql.prepare('SELECT * FROM nl_subs').get(); assert.equal(row.lang, 'ckb'); assert.ok(!JSON.stringify(row).includes('example')); await join('one@example.com', 'fa'); assert.equal(n(), 1); assert.equal(sql.prepare('SELECT lang FROM nl_subs').get().lang, 'fa');
  assert.equal((await call('/v1/news/start', { email: 'x@y' })).j.error, 'bad_email'); assert.equal((await call('/v1/news/start', { email: 'q@example.com' }, { h: { origin: 'https://evil.example' } })).st, 403);
});
test('an issue goes once, reads right in both languages, and one click leaves', async () => {
  clear(); await join('two@example.com', 'ckb'); assert.equal(await run(S, env), 2); assert.equal(await run(S, env), 'all sent'); assert.equal(batch.length, 1);
  const [a, b] = batch[0]; assert.deepEqual([a.to.length, b.to.length], [1, 1]); const k = batch[0].find(x => x.to[0].startsWith('two')), f = batch[0].find(x => x.to[0].startsWith('one'));
  assert.match(f.html, /dir="rtl"/); assert.match(f.html, /lang="fa"/); assert.match(k.html, /lang="ckb"/); assert.ok(f.html.includes('عنوان &lt;b&gt; فا') && k.text.includes('عنوان <b> کو') && k.html.includes('/krd/learn/articles/a-b/"') && f.html.includes('net/learn/articles/a-b/"') && k.html.includes('net/board/"'));
  for (const m of [f, k]) for (const u of m.html.match(/href="[^"]+/g)) assert.ok(u.startsWith('href="https://entekhab.net/'), u);
  const url = /<(.+)>/.exec(k.headers['List-Unsubscribe'])[1]; assert.equal(k.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click'); const g = await call(url.slice('https://api.entekhab.net'.length)); assert.equal(g.st, 302); assert.equal(n(), 2, 'opening the link alone changes nothing');
  assert.equal((await call(url.slice('https://api.entekhab.net'.length), null, { m: 'POST', h: { origin: '' } })).st, 200); assert.equal(n(), 1); const t = /ek_nlstop=([\w-]{32})/.exec(f.text)[1]; await call('/v1/news/stop', { t }); assert.equal(n(), 0);
});
test('a refusal is tried again, a cut line is not: nobody gets an issue twice', async () => {
  clear(); await join('three@example.com'); const b0 = batch.length; status = 429; assert.equal(await run(S, env), 'refused'); status = 200; assert.equal(await run(S, env), 1); sql.exec("UPDATE nl_subs SET last=''"); status = 0; await run(S, env); status = 200; assert.equal(await run(S, env), 'all sent'); assert.equal(batch.length, b0 + 3);
});
test('the alerts come first: the share of the day and of the month', async () => {
  clear(); const at = (d, h = 23) => Date.UTC(2027, 2, d, h, 30), set = (k, v) => sql.prepare('INSERT OR REPLACE INTO al_meta(k,n) VALUES(?,?)').run(k, v);
  assert.equal(await room(env, at(1)), NL.run); set('mail:2027-03-01', 80); assert.equal(await room(env, at(1)), 5); set('mail:2027-03-01', 90); assert.equal(await room(env, at(1)), 0);
  set('news:2027-03-02', 60); assert.equal(await room(env, at(2)), 0); set('mail:2027-03', 2999 - 80 * 28); assert.equal(await room(env, at(3)), 1); set('mail:2027-03', 2400); assert.equal(await room(env, at(10)), 0); assert.equal(await room(env, at(31)), NL.run);
});
test('no new issue, an old one or a broken one sends nothing; off is off; full is said', async () => {
  clear(); sql.exec("UPDATE nl_subs SET last=''"); const was = ISSUE, b = batch.length; for (const x of [{ ...was, items: [] }, { ...was, id: day(Date.now() - 8 * 864e5) }, { ...was, items: [{ ...was.items[0], u: '//evil.example/' }] }, null, { id: 'x' }]) { ISSUE = x; assert.match(await run(S, env), /^no issue/); } ISSUE = was; assert.equal(batch.length, b); assert.equal(readIssue({ ...was, tool: { u: 'https://evil.example/', t: two('a'), d: two('b') } }).tool, null);
  const from = env.NEWS_FROM; env.NEWS_FROM = ''; assert.equal(await run(S, env), 'off'); assert.equal((await call('/v1/news')).j.on, false); assert.equal((await call('/v1/news/start', { email: 'a@example.com' })).st, 404); env.NEWS_FROM = from;
  for (let i = 0; i < NL.max; i++) sql.prepare("INSERT INTO nl_subs VALUES(?,?,?,'x','fa',0,'9')").run('i' + i, 'k' + i, 's' + i); assert.deepEqual((await call('/v1/news')).j, { on: true, full: true }); assert.equal((await call('/v1/news/start', { email: 'a@example.com' })).j.error, 'full');
});
test('one address cannot be flooded, nor the day used up', async () => {
  sql.exec('DELETE FROM nl_subs'); clear(); for (let i = 0; i < 3; i++) assert.equal((await call('/v1/news/start', { email: 'v@example.com' })).st, 200); assert.equal((await call('/v1/news/start', { email: 'v@example.com' })).st, 429); let ok = 0; for (let i = 0; i < 20; i++) ok += (await call('/v1/news/start', { email: `w${i}@example.com` })).st === 200; assert.ok(ok + 3 <= NL.codes);
});
