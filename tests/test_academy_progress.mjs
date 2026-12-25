/* Author: Omid Dabbaghchi Mokri. node tests/test_academy_progress.mjs [folder with node_modules/jsdom]   (after python3 scripts/build_academy.py)
   A learner's saved progress after the faculties moved on 2026-12-24, on the real built pages in jsdom: every lesson keeps its result under
   its new id, ODM's exam and project are ODM's, the old faculty 11 is never read as ODM and its certificate can still be made, a faculty
   that an old exam opened stays open, and extra lessons do not hold the exam back. Nothing is sent anywhere. */
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';

const at = process.argv[2] || '/tmp/jt', req = createRequire(path.resolve(at, 'x.js')), { JSDOM } = req('jsdom');
const ROOT = path.resolve(new URL('..', import.meta.url).pathname), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), wait = ms => new Promise(r => setTimeout(r, ms));
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('✗', m); } };

async function open(url, S, ku) {
  const html = rd(url.slice(1) + 'index.html'), errs = [];
  const d = new JSDOM(html.replace(/<script\b[^>]*src=[^>]*><\/script>/g, '').replace(/<script>[\s\S]*?<\/script>/g, ''), { url: 'https://entekhab.net' + url, runScripts: 'outside-only', pretendToBeVisual: true }), w = d.window;
  w.addEventListener('error', e => errs.push(e.message));
  if (S) w.localStorage.setItem('ek_academy', JSON.stringify(S));
  const asked = [];
  w.fetch = u => { asked.push(String(u)); const f = path.join(ROOT, String(u).split('?')[0]); return fs.existsSync(f) ? Promise.resolve({ ok: true, json: () => Promise.resolve(JSON.parse(fs.readFileSync(f, 'utf8'))) }) : Promise.reject(new Error('404')); };
  w.scrollTo = () => 0; w.HTMLElement.prototype.scrollIntoView = () => 0;
  w.IntersectionObserver = class { observe() { } disconnect() { } };
  const text = [];
  w.HTMLCanvasElement.prototype.getContext = () => new Proxy({ createLinearGradient: () => ({ addColorStop() { } }), fillText: t => text.push(t) }, { get: (o, k) => k in o ? o[k] : () => 0, set: (o, k, v) => { o[k] = v; return true; } });
  w.HTMLCanvasElement.prototype.toDataURL = () => 'data:,';
  w.Image = class { set src(x) { setTimeout(() => this.onerror && this.onerror(), 0); } };
  try { w.eval(rd('academy/data/map' + (ku ? '-ckb' : '') + '.js') + rd('assets/academy.js')); } catch (e) { errs.push(e.stack.slice(0, 400)); }
  await wait(60);
  ok(!errs.length, url + ': ' + errs.join(' | '));
  return { w, S: () => JSON.parse(w.localStorage.getItem('ek_academy')), $: s => w.document.querySelector(s), $$: s => [...w.document.querySelectorAll(s)], asked, text };
}

const pass = b => ({ pass: true, best: b, att: 1, last: b });
const moves = Object.fromEntries([...rd('assets/academy.js').match(/var MOVED = \{([\s\S]*?)\};/)[1].matchAll(/'(f[\w-]+)': '(f[\w-]+)'/g)].map(m => [m[1], m[2]]));

// 1. every old lesson with its own score: each arrives where it belongs, no two on one lesson except the two old names of one lesson
{
  const S = { L: {}, F: {}, srs: {}, wrong: {}, xp: 500 }; let i = 0; const want = {};
  for (const o in moves) { const b = Math.round((0.5 + 0.01 * i++) * 100) / 100; S.L[o] = pass(b); S.srs[o + ':3'] = { b: 2, d: i }; S.wrong[o + ':1'] = i; want[moves[o]] = Math.max(want[moves[o]] || 0, b); }
  S.last = { lid: 'f12-c4-l2', t: 1 };
  const p = await open('/academy/', S), T = p.S();
  for (const o in moves) { ok(!(o in T.L), o + ' still there'); ok(T.L[moves[o]] && T.L[moves[o]].pass && T.L[moves[o]].best === want[moves[o]], o + ' lost its result'); ok(T.srs[moves[o] + ':3'] && T.wrong[moves[o] + ':1'], o + ' lost its review'); }
  ok(Object.keys(T.L).length === Object.keys(want).length, 'a result landed on a lesson of its own accord');
  ok(T.last.lid === 'f11-c7-l2', 'last lesson: ' + T.last.lid); ok(T.xp === 500, 'points changed');
}
// 2. faculty state: ODM's under its own name, old faculty 11 never read as ODM, f12 without the ODM mark is the first faculty 12
{
  const F = { f11: { pass: true, exam: 0.9, passAt: 1.76e12, proj: { done: true, t: 1, text: 'x' } }, f12: { odm: 1, exam: 0.8, pass: true, passAt: 1.766e12 }, f10: {} };
  let p = await open('/academy/f11/', { L: {}, F }), T = p.S();
  ok(T.F.odm && T.F.odm.exam === 0.8 && !T.F.f12, 'ODM exam did not follow'); ok(T.F.f11.exam === 0.9, 'old faculty 11 changed');
  ok(/✅ آزمون جامع قبول \(۸۰/.test(p.$('#acFacTxt').textContent), 'ODM page does not show its exam');
  ok(!/🏅/.test(p.$('#acCert').textContent) && !p.$('#acCm'), 'ODM offers a certificate that was the old faculty’s');
  p = await open('/academy/f12/', { L: {}, F }); ok(!/آزمون جامع قبول/.test(p.$('#acFacTxt').textContent), 'the Atlas shows ODM’s exam');
  p = await open('/academy/me/', { L: {}, F, name: 'Ali' }); const b = p.$('[data-oldcert="f11"]'); ok(b, 'no way to the old certificate');
  if (b) { b.click(); p.$('#acCm').click(); await wait(40); ok(p.text.some(t => /دیفای/.test(t)) && p.text.some(t => /۹۰٪/.test(t)), 'old certificate: ' + p.text.join('|').slice(0, 200)); }
  p = await open('/academy/f13/', { L: {}, F }); ok(p.$('#acLock').hidden, 'faculty 13 closed for someone it was open for');
  p = await open('/academy/f13/', { L: {}, F: {} }); ok(!p.$('#acLock').hidden && /دانشکدهٔ ۱۰/.test(p.$('#acLock').textContent), 'faculty 13 should wait for faculty 10');
  p = await open('/academy/', { L: {}, F: { f12: { exam: 0.7 } } }); T = p.S(); ok(T.F.f12old && T.F.f12old.exam === 0.7 && !T.F.odm, 'the first faculty 12 was read as ODM');
  p = await open('/academy/', { L: {}, F: { odm: { pass: true, exam: 0.8, passAt: 5, proj: { done: true, text: 'a' } }, f12: { odm: 1, exam: 0.9, proj: { text: 'b' } } } }); T = p.S();
  ok(T.F.odm.pass && T.F.odm.exam === 0.9 && T.F.odm.proj.text === 'a', 'two records of ODM were not joined');
}
// 3. the exam: extra lessons do not hold it back, a missing required one does; the exam asks from all lessons
{
  const M = JSON.parse(rd('academy/data/map.js').replace(/^window\.EKACMAP=/, '').replace(/;\s*$/, ''));
  for (const f of M.facs.filter(f => f.live)) {
    const L = {}, F = {}; M.lessons.filter(l => l.f === f.id && !l.o).forEach(l => { L[l.id] = pass(1); });
    M.facs.filter(x => x.n < f.n).forEach(x => { F[x.id] = { pass: true }; });
    const p = await open('/academy/' + f.id + '/', { L, F }); await wait(30);
    if (f.part) { ok(p.$('#acExam .ac-lock'), f.id + ': exam open before the book is whole'); continue; }
    ok(p.$$('#acExam .ac-q').length === 15, f.id + ': exam does not open with every required lesson done');
    delete L[Object.keys(L)[0]]; const q = await open('/academy/' + f.id + '/', { L, F }); ok(q.$('#acExam .ac-lock'), f.id + ': exam open with a lesson missing');
  }
  // in order, from nothing: every lesson of every faculty can be reached
  const done = {}, F = {};
  for (const f of M.facs) { const ls = M.lessons.filter(l => l.f === f.id && !l.o); for (const l of ls) { ok((l.pre || []).every(x => done[x]), l.id + ' is locked when its turn comes: ' + l.pre); done[l.id] = 1; } M.lessons.filter(l => l.f === f.id && l.o).forEach(l => { ok(l.pre.every(x => done[x] || M.lessons.find(y => y.id === x).o), l.id + ' extra lesson locked: ' + l.pre); }); F[f.id] = 1; }
}
// 4. pages: Kurdish ones, review of an Atlas question, going on with the next lesson of the same book, the old project box
{
  let p = await open('/krd/academy/f12/f12-c11-l2/', { L: { 'f12-c11-l1': pass(1) }, F: {} }, true); ok(p.$$('#acQuiz .ac-q').length === 5 && !/[۰-۹]/.test(p.$('#acQuiz').textContent), 'Kurdish Atlas lesson');
  for (const l of ['', '/krd']) { const f = path.join(ROOT, l, 'academy/f12/f12-c12-l5/index.html'); if (fs.existsSync(f)) ok(/id="card"[\s\S]*?<table/.test(fs.readFileSync(f, 'utf8')), 'a style lesson has no card'); }
  p = await open('/krd/academy/f11/f11-c6-l1/', {}, true); ok(p.$$('#acQuiz .ac-q').length === 5, 'Kurdish ODM lesson');
  p = await open('/academy/review/', { L: {}, F: {}, srs: { 'f12-c11-l2:0': { b: 0, d: 1 }, 'f7-c5-l1:0': { b: 0, d: 1 }, 'f12-c3-l1:0': { b: 0, d: 1 } } }); await wait(60); ok(p.$$('#acRev .ac-q').length === 3, 'review shows ' + p.$$('#acRev .ac-q').length);
  p = await open('/academy/f12/f12-c11-l2/', { L: { 'f12-c11-l1': pass(1) }, F: {} });
  p.$$('#acQuiz .ac-q').forEach(q => { q.querySelector('input').checked = true; }); p.$('#acQuiz [data-sub]').click(); await wait(10);
  p.$('#acAsk input').value = 'چکش'; p.$('#acAsk').dispatchEvent(new p.w.Event('submit', { cancelable: true })); await wait(80); ok(p.asked.includes('/academy/data/index-f12.json'), 'tutor index: ' + p.asked);
  p = await open('/academy/f7/', { L: {}, F: { f11: { proj: { text: 'old text' } } } }); ok(p.$('#acProj2') && p.$('#acProj2').value === 'old text' && p.$('#acProj').value === '', 'the old project’s text is not in its box');
  p = await open('/academy/placement/', { L: {}, F: {} }); await wait(80); ok(p.$$('#acPl .ac-q').length === 72, 'placement questions: ' + p.$$('#acPl .ac-q').length);
  p = await open('/academy/', { L: { 'f1-c1-l1': pass(1) }, F: {}, last: { lid: 'f1-c1-l1' } }); ok(/f1-c1-l2/.test(p.$('#acGo').href), 'go on: ' + p.$('#acGo').href);
}
console.log(n + ' checks, ' + bad + ' problems'); process.exit(bad ? 1 : 0);
