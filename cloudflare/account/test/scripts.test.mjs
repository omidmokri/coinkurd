// A visitor's Pine scripts in the account's real store (src/store.js), on SQLite in memory: nothing to install.
// Author: Omid Dabbaghchi Mokri
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import * as S from '../src/store.js';
import M from '../../../assets/account/merge.js';

/* the part of Cloudflare's D1 that the store uses */
function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
  const st = (sql, args = []) => ({ sql, args,
    bind: (...a) => st(sql, a),
    named() { const o = {}; args.forEach((v, i) => { if (new RegExp('\\?' + (i + 1) + '(?!\\d)').test(sql)) o['?' + (i + 1)] = v; }); return o; },
    all() { return { results: db.prepare(sql).all(this.named()) }; },
    first() { return db.prepare(sql).get(this.named()) || null; },
    run() { const r = db.prepare(sql).run(this.named()); return { meta: { changes: Number(r.changes) } }; } });
  return { raw: db, prepare: sql => st(sql), batch: async L => L.map(x => x.run()) };
}

test('scripts: kept per person, encrypted at rest, large ones too, gone when deleted', async () => {
  const DB = d1(), env = { DB, DATA_KEY: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url') };
  const cols = DB.raw.prepare('PRAGMA table_info(users)').all();
  for (const id of ['userA', 'userB']) { const o = {}; cols.forEach(c => { if (c.name === 'id') o.id = id; else if (c.notnull && c.dflt_value == null) o[c.name] = /INT/i.test(c.type) ? 1 : ''; }); DB.raw.prepare(`INSERT INTO users(${Object.keys(o)}) VALUES(${Object.keys(o).map(() => '?')})`).run(...Object.values(o)); }
  const k = 'ek_ps_abc123', src = 'indicator("My private idea")\nplot(ta.ema(close, 77))', v = JSON.stringify({ v: 1, n: 'My private idea', s: src, u: 10 });
  const big = JSON.stringify({ v: 1, n: 'Big', z: 'x'.repeat(100000), u: 10 }); assert.ok(big.length <= M.MAX_VALUE);
  const r = await S.writeData(env, 'userA', [{ k, v, t: 10 }, { k: 'ek_ps_big001', v: big, t: 10 }]);
  assert.deepEqual([r.applied.length, r.stale.length, r.quota.length], [2, 0, 0]);
  const a = await S.readData(env, 'userA', -1);
  assert.equal(a.items.find(x => x.k === k).v, v);
  assert.equal(a.items.find(x => x.k === 'ek_ps_big001').v, big);
  assert.equal((await S.readData(env, 'userB', -1)).items.length, 0);                          // another person: nothing
  const raw = JSON.stringify(DB.raw.prepare('SELECT * FROM data').all());
  assert.ok(!/private idea|ta\.ema|indicator/.test(raw));                                      // the database holds no readable script
  const row = DB.raw.prepare('SELECT v FROM data WHERE k=?').get(k);                           // a row moved to another person can't be opened
  DB.raw.prepare('INSERT INTO data(user_id,k,v,t,rev,size) VALUES(?,?,?,?,?,?)').run('userB', k, row.v, 10, 1, 1);
  await assert.rejects(async () => { const b = await S.readData(env, 'userB', -1); if (b.items.every(x => x.v == null)) throw new Error('closed'); });
  await S.writeData(env, 'userA', [{ k, v: null, t: 20 }]);
  assert.equal((await S.readData(env, 'userA', -1)).items.find(x => x.k === k).v, null);
  assert.equal(DB.raw.prepare('SELECT v FROM data WHERE user_id=? AND k=?').get('userA', k).v, null);
});
