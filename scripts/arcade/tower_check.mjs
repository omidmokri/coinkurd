/* entekhab.net · Bitcoin Arcade — checks Controlled Collapse without a browser. Author: Omid Dabbaghchi Mokri.
   node tower_check.mjs            every building stands by itself, and each job's known solution brings the vault home
   node tower_check.mjs --used f   also write the WebAssembly functions reached (input of rapier.mjs) */
import fs from 'fs'; import { fileURLToPath } from 'url'; const root = fileURLToPath(new URL('../../', import.meta.url)), at = process.argv.indexOf('--used'), used = new Set();
if (at > 0) { const I0 = WebAssembly.instantiate; WebAssembly.instantiate = async (m, i) => { const r = await I0(m, i), w = e => new Proxy({}, { get: (_, k) => { used.add(k); return e[k]; }, has: (_, k) => k in e }); return r.instance ? { module: r.module, instance: { exports: w(r.instance.exports) } } : { exports: w(r.exports) }; }; }
const R = await import(root + 'assets/arcade/rapier.js'), { Sim, LEVELS, SOLVED } = await import(root + 'games/tower/phys.js'); await R.load(); let bad = 0;
for (const L of LEVELS) {
  let S = new Sim(R, L.make), mx = 0; S.run = true; S.parts.forEach(p => p.b.wakeUp()); for (let i = 0; i < 240; i++) S.step(); S.parts.forEach(p => { if (p.on) { const t = p.b.translation(); mx = Math.max(mx, Math.hypot(t.x - p.x0, t.y - p.y0, t.z - p.z0)); } }); const stands = mx < .1; S.free();
  const line = [`job ${L.id}: ${S.parts.length} parts, stands ${stands ? 'yes' : 'NO'} (${mx.toFixed(3)} m)`]; if (!stands) bad++;
  for (const k of (SOLVED && SOLVED[L.id]) || []) { S = new Sim(R, L.make); S.fire(k.map(i => ({ p: S.parts[i], d: 0 }))); let n = 0; while (!S.done && n < 960) { S.step(); n++; } const r = S.result(), v = S.vault.b.translation(); line.push(`${k.length} of ${L.ch} charges -> vault (${v.x.toFixed(1)}, ${v.z.toFixed(1)}), ${r.d.toFixed(1)} m from the centre of ${S.L.pad.r} m, down ${r.down}% ${r.ok ? 'OK' : 'MISSED'}`); if (!r.ok) bad++; S.free(); } console.log(line.join('\n   '));
}
if (at > 0) fs.writeFileSync(process.argv[at + 1], JSON.stringify([...used].filter(k => typeof k === 'string').sort())); console.log(bad ? bad + ' problem(s)' : 'all good'); process.exit(bad ? 1 : 0);
