/* Author: Omid Dabbaghchi Mokri. node tests/test_board.mjs: the arithmetic, the words, the lesson pages and the PDF writer of the drawing board
   (assets/board/). Nothing from a file, a clipboard or an older version may reach the board unchecked. */
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const R = path.resolve(new URL('..', import.meta.url).pathname), rq = createRequire(import.meta.url), f = n => path.join(R, 'assets/board', n); globalThis.window = globalThis;
const C = rq(f('core.js')); let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('✗', m); } }, near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
/* ---- every element is read back field by field */
ok(C.el(null) === null && C.el({ t: 'script' }) === null && C.el({ t: 'pen', p: ['x'] }) === null, 'what is not an element is refused');
const T = C.el({ id: '"><img>', t: 'text', x: 1, y: 2, w: 3, h: 4, tx: 'a\u0000b', fs: 9e9, c: 'javascript:1', evil: 1 }); ok(T && /^[A-Za-z0-9_-]+$/.test(T.id) && !('evil' in T) && T.fs < 5000 && !/javascript/.test(T.c || ''), 'a text is cleaned: ' + JSON.stringify(T));
ok(C.el({ t: 'shape', s: 'rect', x: 0, y: 0, w: 9, h: 9, ln: 'javascript:alert(1)' }).ln === undefined, 'only web links are kept'); ok(C.els([{ t: 'pen', p: [0, 0, 1, 5, 5, 1] }, 7, null, { t: 'nope' }]).length === 1, 'a list keeps only its good ones');
/* ---- moving, turning, sizes, ties */
const S = C.el({ id: 'a', t: 'shape', s: 'rect', x: 0, y: 0, w: 100, h: 50 }), S2 = C.el({ id: 'b', t: 'shape', s: 'rect', x: 300, y: 0, w: 100, h: 50 }), M = C.move(S, 10, 20); ok(M.x === 10 && M.y === 20 && S.x === 0, 'moving makes a new one');
let A = C.el({ id: 'l', t: 'line', a: [100, 25, 300, 25], b0: { i: 'a', u: 1, v: 0.5 }, b1: { i: 'b', u: 0, v: 0.5 } }), L = C.retieAll([M, S2, A]); A = L[2]; ok(near(A.a[0], 110, 1) && near(A.a[1], 45, 1), 'a tied line follows its shape: ' + A.a);
const cp = C.copy([S, S2, A], 10, 10); ok(cp.length === 3 && cp[2].b0.i === cp[0].id && cp[0].id !== 'a', 'a copy is tied to its own shapes');
/* ---- the hand's shapes */
const cir = []; for (let i = 0; i <= 40; i++) cir.push(200 + 80 * Math.cos(i / 40 * 6.28), 200 + 78 * Math.sin(i / 40 * 6.28), 0.5); const nt = C.neat(cir); ok(nt && nt.t === 'shape' && nt.s === 'ellipse', 'a drawn circle becomes one'); const ln = []; for (let i = 0; i <= 20; i++) ln.push(i * 10, i * 5 + (i % 2), 0.5); ok((C.neat(ln) || {}).t === 'line', 'a drawn line becomes one');
/* ---- candles and charts: a price stays where it was drawn */
const cd = C.candles([0, 0, .5, 50, 60, .5, 100, 20, .5, 160, 90, .5, 220, 10, .5, 300, 40, .5], 16); ok(cd && cd.d.length > 3 && cd.d.every(q => q[1] <= Math.min(q[0], q[3]) + 1e-6 || q[1] >= 0), 'candles along the hand');
const D = []; for (let i = 0; i < 120; i++) { const o = 100 + 10 * Math.sin(i / 7), c = 100 + 10 * Math.sin((i + 1) / 7); D.push([1.7e9 + i * 3600, o, Math.max(o, c) + 1, Math.min(o, c) - 1, c, 5]); }
let ch = C.el({ id: 'c', t: 'chart', x: 0, y: 0, w: 900, h: 500, d: D, nm: 'T', tf: '1h', i0: 0, n: 120 }); ok(ch && ch.d.length === 120, 'a chart is kept'); const fit = C.fit(ch), s0 = C.scaleOf(fit), y0 = s0.y(104), lv = C.el({ id: 'v', t: 'lvl', a: [0, y0, 500, y0], ch: 'c' }); const next = C.with(fit, { sh: 60 }), re = C.rechart([fit, lv], fit, C.fit(next)); ok(re.length === 2 && near(C.scaleOf(re[0]).p(re[1].a[1]), 104, 0.05), 'a level on a chart keeps its price through the replay');
ok(near(C.risk(C.el({ t: 'pos', a: [0, 100, 50, 105, 85] })).rr, 3), 'reward to risk'); ok(C.fmt(65000) === '65,000', 'a price in words');
/* ---- pages, files, old boards */
const F = C.el({ id: 'f', t: 'frame', x: 0, y: 0, w: 1600, h: 900 }), B = C.board({ id: 'x', name: 'N', els: [F, S], bg: 'zzz', view: { x: 1, y: 2, z: 1e9 } }); ok(C.pages([F, S]).length === 1 && B.els.length === 2 && B.bg === 'dark' && B.view.z <= 100, 'a board file is cleaned');
const O = C.fromShapes([{ k: 'p', c: 1, w: 2, d: [0, 0, 10, 10, 20, -5] }, { k: 'h', c: 2, w: 2, y: 9, t: '65,000' }, { k: 'z', c: 3, w: 1, a: [0, 0, 9, 9] }, { k: 't', c: 0, w: 2, x: 1, y: 2, t: 'سلام' }, { k: 'a', c: 4, w: 2, a: [0, 0, 50, 50] }]); ok(O.length === 5 && C.els(O).length === 5, 'boards saved before open in full'); ok(C.toShapes(O, 28000).length === 5, 'and leave a light copy for the note pad'); const many = Array.from({ length: 900 }, (_, i) => C.el({ t: 'pen', p: Array.from({ length: 90 }, (_, j) => (i * j) % 900) })); ok(JSON.stringify(C.toShapes(many, 28000)).length <= 28000, 'which never grows past its room');
/* ---- words and lesson pages */
rq(f('words.js')); rq(f('templates.js')); const W = globalThis.EKBW; ok(Object.keys(W).length > 200 && Object.entries(W).every(([, v]) => Array.isArray(v) && v.length === 3 && v.every(x => typeof x === 'string' && x)), 'every word in three languages'); ok(Object.values(W).every(v => !/[\u064a\u0643]/.test(v[0] + v[1])), 'Persian letters, not Arabic ones');
const app = fs.readFileSync(f('app.js'), 'utf8'), draw = fs.readFileSync(f('draw.js'), 'utf8'), used = new Set([...(app + draw).matchAll(/\bt\('([a-z0-9_]+)'\)/gi)].map(m => m[1])); used.forEach(k => ok(W[k], 'the word «' + k + '» exists'));
for (const l of [0, 1, 2]) for (const x of globalThis.EKBT.list(l, l < 2)) { const e = C.els(x.els); ok(e.length === x.els.length && e.every(q => { const b = C.box(q); return b[0] > -5 && b[1] > -5 && b[2] < 1605 && b[3] < 905; }), 'lesson page ' + x.k + ' ' + l); }
ok(/BV = '(\w+)'/.exec(fs.readFileSync(path.join(R, 'assets/pad/board.js'), 'utf8'))[1] === /VER = "(\w+)"/.exec(fs.readFileSync(path.join(R, 'scripts/build_board.py'), 'utf8'))[1], 'one version number in the page and in the pad');
console.log(bad ? `${bad} of ${n} failed` : `ok: ${n} checks`); process.exit(bad ? 1 : 0);
