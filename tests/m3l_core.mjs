/* The layers, their settings and the zoom of the 3D view, worked with the real mouse. Author: Omid Dabbaghchi Mokri
   layers():   each press of a switch must change what is seen, or its row must say why it cannot
   settings(): each slider, choice and colour of each layer must change what is seen, and must still be there after a reload (asked by the caller)
   zoom():     what is pointed at stays under the pointer; buttons, frame, axes, a step back, everything in view
   Used by m3l_live.mjs (the live page, real prices) and by the bench. */
export const LAY = ['liq', 'prof', 'relief', 'netf', 'call', 'strip', 'draws', 'ahead', 'flow'];
const eyeOf = p => k => p.evaluate(k => { const V = PRO.m3d.kit.V(), R = V.renderer, gl = R.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, a = new Uint8Array(W * H * 4); PRO.m3d.kit.trim && PRO.m3d.kit.trim(); R.render(V.scene, V.cam); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a);
  const L = [...V.el.querySelectorAll('.m3d-labs > *')].filter(e => e.style.display !== 'none').map(e => e.className + e.innerText + e.style.color + e.style.fontSize + e.style.opacity).sort().join('|'), E = window.__eye = window.__eye || {}; let r = null; if (k === 'b') { let n = 0; const b = E.a; if (b.length !== a.length) r = { px: 1e6, lab: 1 }; else { for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 18) n++; r = { px: Math.round(n / (W / V.cv.clientWidth) ** 2), lab: L !== E.L ? 1 : 0 }; } } E.a = a; E.L = L; return r; }, k);
export const stillOf = p => async () => { let n = 0; for (let i = 0; i < 80 && n < 2; i++) { await p.waitForTimeout(80); n = await p.evaluate(() => { const s = PRO.m3d.state(); return s.moving || s.loading; }) ? 0 : n + 1; } /* two drawn frames, so the words stand where they belong */ await p.evaluate(() => new Promise(r => { PRO.m3d.kit.V().dirty = true; requestAnimationFrame(() => requestAnimationFrame(() => { PRO.m3d.kit.V().dirty = true; requestAnimationFrame(() => requestAnimationFrame(r)); })); })); };
/* the sheet has come to rest */
const rest = async p => { let y = null; for (let i = 0; i < 30; i++) { await p.waitForTimeout(90); const n = await p.evaluate(() => { const e = document.querySelector('.mu-pop'); return e ? e.getBoundingClientRect().top + ' ' + e.offsetHeight : ''; }); if (n === y) return; y = n; } };
const at = (p, q) => p.evaluate(q => { const e = document.querySelector(q); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return { x: b.left + b.width / 2, y: b.top + b.height / 2, l: b.left, w: b.width, free: !!t && (t === e || e.contains(t) || t.contains(e)), off: e.getAttribute('aria-disabled') === 'true', on: e.getAttribute('aria-checked'), say: (e.querySelector('small') || e).innerText }; }, q);
const pick = (p, s) => p.evaluate(s => { const x = document.querySelector(s); if (x && !x.classList.contains('on')) x.click(); }, s);

export async function layers(p, { styles, cams, tag = '', say = () => 0 }) {
  const still = stillOf(p), eye = eyeOf(p), out = [], off = {}; let n = 0;
  for (const st of styles) { await pick(p, `.m3d-sub [data-k="${st}"]`); await p.waitForTimeout(500); await still();
    for (const cam of cams) { await pick(p, `.m3d-cams [data-k="${cam}"]`); await p.waitForTimeout(200); await still(); await p.evaluate(() => PRO.m3u.open('layers')); await p.waitForTimeout(900); await rest(p);
      for (const k of LAY) { const id = [tag, st, cam, k].join(' '), q = `.mu-pop .mu-sw[data-k="${k}"]`, r = await at(p, q); if (!r) { out.push(id + ': no row'); continue; } if (!r.free) out.push(id + ': something lies on the switch');
        if (r.off) { off[k] = r.say; if (r.say.length < 9) out.push(id + ': off without a reason'); continue; } let was = r.on; await eye('a');
        for (let i = 0; i < 2; i++) { await p.mouse.click(r.x, r.y); await p.waitForTimeout(60); await still(); const d = await eye('b'), now = await p.evaluate(q => document.querySelector(q).getAttribute('aria-checked'), q); n++; if (!(d.px > 12 || d.lab)) out.push(id + (now === 'true' ? ' on' : ' off') + ': nothing seen ' + JSON.stringify(d)); if (now === was) out.push(id + ': the switch did not move'); was = now; } }
      await p.evaluate(() => PRO.m3u.open(null)); say(tag, st, cam, 'presses', n, 'faults', out.length); } }
  return { n, off, out };
}

export async function settings(p, { tag = '', keys = LAY.concat(['candles']), say = () => 0 } = {}) {
  const still = stillOf(p), eye = eyeOf(p), out = []; let n = 0;
  await p.evaluate(() => PRO.m3u.open('layers')); await p.waitForTimeout(300); for (const k of LAY) { const r = await at(p, `.mu-pop .mu-sw[data-k="${k}"]`); if (r && !r.off && r.on !== 'true') { await p.mouse.click(r.x, r.y); await p.waitForTimeout(150); await still(); } }
  for (const k of keys) {
    const st = k === 'candles' || k === 'form'; await p.evaluate(w => { PRO.m3u.open(null); PRO.m3u.open(w); }, st ? 'style' : 'layers'); await rest(p); const g = await at(p, `.mu-pop [data-g="${k}"]`); if (!g) { const r = await at(p, `.mu-pop .mu-sw[data-k="${k}"]`); if (!(r && r.off)) out.push(tag + ' ' + k + ': no settings button'); continue; }
    await p.mouse.click(g.x, g.y); await p.waitForTimeout(200); const C = await p.evaluate(() => ({ r: [...document.querySelectorAll('.mu-cf input')].map(e => [e.type, e.dataset.l]), v: [...document.querySelectorAll('.mu-cf [data-lv]:not(.on)')].map(e => e.dataset.lv) })); if (!C.r.length && !C.v.length) out.push(tag + ' ' + k + ': an empty panel');
    const tell = async (id, small) => { await p.waitForTimeout(60); await still(); const d = await eye('b'); n++; if (!(d.px > 1 || d.lab)) out.push(tag + ' ' + id + ': nothing seen ' + JSON.stringify(d)); };
    await eye('a');
    for (const [ty, l] of C.r) { const q = `.mu-cf [data-l="${l}"]`; if (ty === 'range') { const b = await at(p, q); await p.mouse.move(b.x, b.y); await p.mouse.down(); await p.mouse.move(b.l + b.w * (l === 'liq|sz' ? 0.85 : 0.12), b.y, { steps: 4 }); await p.mouse.up(); } else await p.evaluate(q => { const e = document.querySelector(q); e.value = '#22ff88'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, q); await tell(l); }
    for (const l of C.v) { const b = await at(p, `.mu-cf [data-lv="${l}"]`); if (!b) { out.push(tag + ' ' + l + ': gone'); continue; } await p.mouse.click(b.x, b.y); await tell(l); }
    const r = await at(p, `.mu-cf [data-lr="${k}"]`); if (!r) out.push(tag + ' ' + k + ': no way back'); else { await p.mouse.click(r.x, r.y); await p.waitForTimeout(60); await still(); if (await p.evaluate(k => Object.keys(PRO.m3d.kit.C().ly[k] || {}).length, k)) out.push(tag + ' ' + k + ': not put back'); }
    say(tag, k, 'settings', n, 'faults', out.length);
  }
  await p.evaluate(() => PRO.m3u.open(null)); return { n, out };
}

export async function zoom(p, { tag = '', say = () => 0, wheel = true } = {}) {
  const still = stillOf(p), out = [], S = () => p.evaluate(() => PRO.m3z.state()), box = await p.evaluate(() => { const b = PRO.m3d.kit.V().cv.getBoundingClientRect(), m = PRO.m3d.kit.V().room || { t: 0, r: 0, b: 0, l: 0 }; return { x: b.left, y: b.top, w: b.width, h: b.height, m }; });
  const ok = (c, s) => { if (!c) out.push(tag + ' ' + s); }, but = async k => { const b = await at(p, `.mz [data-z="${k}"]`); ok(b && b.free, 'button ' + k + ' is covered'); await p.mouse.click(b.x, b.y); await p.waitForTimeout(350); await still(); };
  /* a candle a third of the way in: where it stands on the screen */
  const bar = f => p.evaluate(f => { const K = PRO.m3d.kit, V = K.V(), W = window.__bar = window.__bar || {}; if (!W[f]) { const c = V.cols[Math.floor(V.cols.length * f)]; W[f] = [c.t + V.colSec / 2, c.c]; } const v = V.tgt.clone().set(V.X(W[f][0]), V.Y(W[f][1]), 0), H = V.cv.getBoundingClientRect(); V.cam.updateMatrixWorld(); v.project(V.cam); return [H.left + (v.x + 1) / 2 * H.width, H.top + (1 - v.y) / 2 * H.height]; }, f);
  const s0 = await S(); let a = await bar(0.3), b, s1;
  if (wheel) { await p.mouse.move(a[0], a[1]); for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, -120); await p.waitForTimeout(60); } await still(); s1 = await S(); b = await bar(0.3); ok(s1.d < s0.d * 0.7, 'wheel does not come closer ' + s0.d + ' ' + s1.d); ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 6, 'the candle under the pointer moved ' + Math.hypot(a[0] - b[0], a[1] - b[1]).toFixed(1) + 'px');
    for (let i = 0; i < 30; i++) await p.mouse.wheel(0, -240); await still(); const n = (await S()).d; for (let i = 0; i < 60; i++) await p.mouse.wheel(0, 240); await still(); const f = (await S()).d; ok(n < 14 && n > 3, 'nearest ' + n); ok(f <= s0.fit * 2 + 1, 'furthest ' + f + ' of ' + s0.fit); }
  await but('fit'); let s2 = await S(); ok(Math.abs(s2.d - s0.d) < s0.d * 0.05, 'fit: ' + s2.d + ' for ' + s0.d);
  await but('in'); await but('in'); s1 = await S(); ok(s1.d < s2.d * 0.6, 'the + button ' + s1.d); await but('out'); ok((await S()).d > s1.d * 1.2, 'the − button'); await but('fit');
  await but('back'); ok(Math.abs((await S()).d - s2.d) > 1, 'a step back');
  await but('fit'); if (await p.evaluate(() => { const e = document.querySelector('.mz [data-z=box]'); return !!e && e.offsetWidth > 0; })) { await but('box'); ok((await S()).box, 'the frame does not start'); a = await bar(0.5); await p.mouse.move(a[0] - 90, a[1] - 60); await p.mouse.down(); await p.mouse.move(a[0] + 90, a[1] + 60, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(500); await still(); s1 = await S(); b = await bar(0.5); ok(!s1.box && s1.d < s2.d * 0.6, 'the frame ' + s1.d); const mid = [box.x + (box.w + box.m.l - box.m.r) / 2, box.y + (box.h + box.m.t - box.m.b) / 2]; ok(Math.hypot(b[0] - mid[0], b[1] - mid[1]) < 70, 'the framed candle is not in the middle: ' + Math.hypot(b[0] - mid[0], b[1] - mid[1]).toFixed(0) + 'px'); }
  await but('fit');
  if (wheel) for (const [ax, cls, dx, dy, k] of [['prices', 'm3d-px', 0, -90, 'sy'], ['dates', 'm3d-day', -110, 0, 'sx']]) {
    const e = await p.evaluate(c => { const l = [...document.querySelectorAll('.m3d-labs .' + c)].filter(e => e.style.display !== 'none'); const x = l[Math.floor(l.length / 2)]; if (!x) return null; const b = x.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, cls); if (!e) { out.push(tag + ' no ' + ax); continue; }
    await p.mouse.move(e[0], e[1]); await p.mouse.down(); for (let i = 1; i <= 6; i++) { await p.mouse.move(e[0] + dx * i / 6, e[1] + dy * i / 6); await p.waitForTimeout(50); } await p.mouse.up(); await still(); s1 = await S(); ok(s1[k] > 1.15, 'pulling the ' + ax + ' ' + s1[k]); await p.screenshot({ path: `${process.env.SHOT || '/tmp'}/z_${ax}.jpg`, type: 'jpeg', quality: 80 }).catch(() => 0); await but('fit'); ok((await S())[k] === 1, 'fit leaves the ' + ax + ' stretched');
  }
  say(tag, 'zoom faults', out.length); return { out };
}
