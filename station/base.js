/* entekhab.net · the Entekhab world (/station/) — the base: where everything stands, what is solid, what lights up.
   Author: Omid Dabbaghchi Mokri */
import { T, E, GU, V, col, clamp, lerp, sstep, rng, TAU, hook, unpack } from '../assets/arcade/core.js';
import { fuse, partMat, nature, leafMat, coinKit } from '../assets/arcade/kit.js';
import { H, slope, land, lit, HALF, late, lateGo, lateTex } from './land.js';

/* ------------------------------------------------------------------ the plan */
export const D = {      /* the six districts */
  mine: { x: -226, z: 62, r: 46, c: '#ffb454' }, obs: { x: -150, z: -188, r: 32, c: '#7cc4ff' }, bridge: { x: 104, z: -100, r: 11, c: '#5fe3a1' },
  guard: { x: 232, z: 22, r: 34, c: '#ff7a66' }, aca: { x: 128, z: 122, r: 22, c: '#d9b8ff' }, rally: { x: -74, z: 196, r: 13, c: '#ffe08a' }
};
export const KEYS = Object.keys(D);
export const BR = { x0: 104, z0: -100, x1: 262, z1: -222, n: 30 };
export const GAMESET = ['pass', 'coin', 'chain', 'torch', 'sea', 'node', 'tower'];
export const FR = GAMESET.map((id, i) => { const a = (i - 3) * .345; return { id, x: Math.sin(a) * 45, z: -Math.cos(a) * 45, a: -a, i }; });
export const PLACE = { spawn: [7, 78, 0], lander: [0, 92], sat: [-7.5, 27], shop: [15.5, 20], site: [-16.5, 13], rover: [9, 44], coin: [0, -27] };
export const RIGS = [[-244, 48], [-212, 46], [-238, 82], [-208, 78]], DISH = [[-172, -196], [-150, -214], [-126, -198]], GUN = [232, 40], SOL = Array.from({ length: 8 }, (_, i) => [208 + (i % 4) * 14.5, 4 + (i / 4 | 0) * 14]);
export const pads = () => [{ x: 0, z: 0, r: 62, soft: 26, y: 0 }, { x: 0, z: 92, r: 15, soft: 14, y: 0 }, { x: D.obs.x, z: D.obs.z, r: 38, soft: 46, y: 15 }, { x: D.aca.x, z: D.aca.z, r: 22, soft: 20 }, { x: D.guard.x, z: D.guard.z, r: 36, soft: 24 }, { x: BR.x0 - 5, z: BR.z0 + 4, r: 9, soft: 26, y: 8.5 }, { x: BR.x1 + 1, z: BR.z1 - 1, r: 15, soft: 34, y: 0 }, { x: D.rally.x, z: D.rally.z, r: 14, soft: 14 }];
export const bowls = [{ x: D.mine.x, z: D.mine.z, r: 54, d: 13 }, { x: 184, z: -162, r: 74, d: 17, age: .3 }, { x: -60, z: -300, r: 50, d: 12 }, { x: 60, z: 290, r: 62, d: 13, age: .4 }, { x: -300, z: -70, r: 40, d: 11 }, { x: 330, z: 160, r: 46, d: 12 }];

/* ------------------------------------------------------------------ solid things */
const CELL = 14, grid = new Map(), ck = (a, b) => (a + 400) * 1000 + b + 400;
export const solid = [];
export function addSolid(s) { const R = s.r || Math.hypot(s.hx, s.hz); s.R = R; s.c = Math.cos(s.a || 0); s.s = Math.sin(s.a || 0); solid.push(s); for (let i = Math.floor((s.x - R - 1) / CELL); i <= Math.floor((s.x + R + 1) / CELL); i++) for (let j = Math.floor((s.z - R - 1) / CELL); j <= Math.floor((s.z + R + 1) / CELL); j++) { const k = ck(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); } return s; }
export const nearSolid = (x, z) => grid.get(ck(Math.floor(x / CELL), Math.floor(z / CELL))) || [];
/* pushes a round thing (radius w, from y to y+h) out of whatever it touches; tells what it could stand on */
export function bump(p, w, h, step = .45) {
  let top = null, hitN = null; for (const s of nearSolid(p.x, p.z)) {
    if (s.off) continue; const dx = p.x - s.x, dz = p.z - s.z; if (dx * dx + dz * dz > (s.R + w) * (s.R + w)) continue;
    let nx, nz, d; if (s.r && s.ring) { const l = Math.hypot(dx, dz) || 1e-3, q = l - s.r; if (s.gate && Math.abs(Math.atan2(dx, dz)) * l < s.gate) continue; d = Math.abs(q) - s.ring - w; if (d > 0) continue; const g = Math.sign(q) || 1; nx = dx / l * g; nz = dz / l * g; }
    else if (s.r) { const l = Math.hypot(dx, dz) || 1e-3; d = l - s.r - w; if (d > 0) continue; nx = dx / l; nz = dz / l; if (p.y >= s.y1 - step && l < s.r + w * .4) { if (!top || s.y1 > top.y1) top = s; continue; } }
    else { const u = dx * s.c - dz * s.s, v = dx * s.s + dz * s.c, a = Math.abs(u) - s.hx - w, b = Math.abs(v) - s.hz - w; if (a > 0 || b > 0) continue; if (p.y >= s.y1 - step) { if (Math.abs(u) < s.hx + w * .4 && Math.abs(v) < s.hz + w * .4 && (!top || s.y1 > top.y1)) top = s; continue; } let lx = 0, lz = 0; if (a > b) { d = a; lx = Math.sign(u) || 1; } else { d = b; lz = Math.sign(v) || 1; } nx = lx * s.c + lz * s.s; nz = -lx * s.s + lz * s.c; }
    if (p.y + h < s.y0 || p.y >= s.y1 - step) continue; p.x -= nx * d; p.z -= nz * d; hitN = { x: nx, z: nz, s };
  } return { top, hit: hitN };
}

/* ------------------------------------------------------------------ paint: [colour, metal, roughness, glow, kind]; kinds: 1 foil, 2 solar cells, 3 blinking, 4 lamps and windows */
const PAL = { suit: ['#c4c1b8', 0, .86, 0], suit2: ['#aeaca5', 0, .72, 0], rubber: ['#17181b', 0, .9, 0], metal: ['#aeb2b8', .9, .38, 0], dark: ['#1b1d21', .25, .7, 0], gold: ['#d8a240', 1, .3, 0], orange: ['#e2660a', .05, .5, 0], visor: ['#c9811c', 1, .07, 0], lamp: ['#fff1d6', 0, .4, 5, 4], glow: ['#ff9a2a', 0, .4, 4.5, 4], red: ['#ff2f1c', 0, .4, 6, 3], foil: ['#d79a35', 1, .34, 0, 1], white: ['#b4b2ab', .04, .5, 0], panel: ['#6d7076', .45, .55, 0], solar: ['#0a1c48', .65, .22, 0, 2], glass: ['#9fd0ff', 0, .1, 0], win: ['#ffc277', 0, .3, 2.6, 4], screen: ['#48b8ff', 0, .3, 2.2, 4], soil: ['#6f6a62', 0, .97, 0], blue: ['#4cc3ff', .1, .15, 2.4], none: ['#888', 0, .8, 0] };
export const pal = o => Object.assign({}, PAL, o || {});
const EXTRA = {
  fp: 'float gK;', col: `gK=vM.w;diffuseColor.rgb*=(1.-.07*wr.b)/(1.-.35*wr.b*(1.-vM.z));if(gK>3.5)diffuseColor.rgb*=mix(.05,1.,clamp(uGl,0.,1.));
if(gK>1.5&&gK<2.5){vec2 q=fract(vOP.xz*vec2(2.2,2.2));vec2 q2=fract(vOP.xz*vec2(17.6,4.4));float ln=max(step(.955,q.x),step(.955,q.y));diffuseColor.rgb=mix(diffuseColor.rgb*(1.+.25*q2.x),vec3(.45,.5,.58),max(ln,step(.93,q2.x)*.25));}`,
  em: `float gw=vM.z;if(vM.w>2.5&&vM.w<3.5)gw*=.12+.88*pow(max(0.,sin(uTime*2.6+vWP.x*.7+vWP.z*.9)),6.);`
};
export function paint(o = {}) {
  const m = partMat(Object.assign({}, o, { fp: EXTRA.fp + (o.fp || ''), col: EXTRA.col + (o.col || ''), em: EXTRA.em + (o.em || '') })), was = m.onBeforeCompile;
  /* crumpled foil */
  m.onBeforeCompile = s => { was(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(vM.w>.5&&vM.w<1.5){vec3 fq=vOP*3.4;vec3 fn=vec3(texture2D(tW,fq.yz).r,texture2D(tW,fq.xz+.3).r,texture2D(tW,fq.xy+.6).r)-vec3(texture2D(tW,fq.yz+.021).r,texture2D(tW,fq.xz+.321).r,texture2D(tW,fq.xy+.621).r);normal=normalize(normal+(viewMatrix*vec4(fn,0.)).xyz*4.2);}'); };
  m.userData.u = o.u; return m;
}
export const put = (g, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => { const q = g.clone(); q.userData = g.userData; q.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V(s, s, s) : V(...s))); return q; };

export const base = { on: {}, gl: {} };
/* light that lies on the ground */
function pools(list, gl, scene) {
  if (!list.length) return; const P = [], U = [], C = [], I = [], n = 8; list.forEach(([x, z, r, c, k]) => { const s = P.length / 3, q = col(c); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, v = j / n * 2 - 1; P.push(x + u * r, H(x + u * r, z + v * r) + .045, z + v * r); U.push(u, v); C.push(q.r * k, q.g * k, q.b * k); if (i < n && j < n) { const a = s + j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { k: gl, tG: { value: land.grain.map } }, vertexShader: 'attribute vec3 color;varying vec2 q;varying vec3 c,w;void main(){q=uv;c=color;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;varying vec3 c,w;uniform float k;uniform sampler2D tG;void main(){float r=dot(q,q);if(r>1.)discard;float a=pow(1.-r,2.2);gl_FragColor=vec4(c*a*k*(.55+.9*texture2D(tG,w.xz*.21).r),1.);}', transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); m.renderOrder = 3; scene.add(m); return m;
}
/* a cable of light on the ground from a district to the tower */
function cable(pts, c, scene) {
  const P = [], U = [], I = [], L = []; let s = 0; const cv = new T.CatmullRomCurve3(pts.map(p => V(p[0], 0, p[1]))), len = cv.getLength(), n = Math.ceil(len / 1.6), t = V(); for (let i = 0; i <= n; i++) { const p = cv.getPointAt(i / n); cv.getTangentAt(i / n, t); L.push(p); const w = .17; for (const k of [-1, 1]) { const x = p.x - t.z * w * k, z = p.z + t.x * w * k; P.push(x, H(x, z) + .07, z); U.push(k, i / n * len); } if (i < n) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const u = { uP: { value: 0 }, uL: { value: len }, uC: { value: col(c) }, uTime: GU.uTime }, m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform float uP,uL,uTime;uniform vec3 uC;void main(){float e=1.-abs(q.x);float on=step(q.y,uP*uL);float pu=pow(.5+.5*sin(q.y*.35-uTime*5.),10.);float hd=smoothstep(6.,0.,abs(q.y-uP*uL))*step(.001,uP)*step(uP,.999);vec3 c=vec3(.035,.036,.04)*(.6+e);c+=uC*on*(1.1+3.2*pu)*smoothstep(0.,.7,e);c+=vec3(1.,.9,.7)*hd*9.;gl_FragColor=vec4(c,1.);}', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); m.renderOrder = 2; scene.add(m); return { u, len, cv, m, at: k => cv.getPointAt(clamp(k)) };
}
export async function buildBase(scene, step) {
  const M = base.M = await import('../assets/arcade/m-world.js').then(x => unpack(x.default)), r = rng(5); lateGo(); await step(48);
  const parts = {}, lamps = {}, add = (k, ...g) => { (parts[k] = parts[k] || []).push(...g); }, lamp = (k, x, z, rr, c = '#ffd9a0', p = .30) => { (lamps[k] = lamps[k] || []).push([x, z, rr, c, p]); }, S = addSolid;
  const post = (k, x, z, a) => { add(k, put(M.post, x, H(x, z), z, a)); lamp(k, x + Math.sin(a) * .95, z + Math.cos(a) * .95, 7.5); S({ x, z, r: .14, y0: -50, y1: 90 }); };
  /* the middle */
  add('hub', put(M.tower, 0, 0, 0)); S({ x: 0, z: 0, hx: 3.1, hz: 3.1, y0: -5, y1: .6 }); S({ x: 0, z: 0, hx: 1.9, hz: 1.9, y0: .6, y1: 44 }); lamp('hub', 0, 0, 26, '#ffb45a', .20);
  const hab = (k, x, z, a, door = 1) => { const y = H(x, z); add(k, put(M.hab, x, y, z, a)); S({ x, z, hx: 5.5, hz: 2.25, a, y0: y - 2, y1: y + 4.85 }); const dx = Math.sin(a), dz = Math.cos(a); if (door) { const lx = x + dx * 3.1, lz = z + dz * 3.1; add(k, put(M.lock, lx, H(lx, lz), lz, a)); S({ x: lx, z: lz, hx: 1.6, hz: 1.15, a, y0: y - 2, y1: y + 3.3 }); lamp(k, lx + dx * 2.6, lz + dz * 2.6, 6, '#ffcf8a', .5); base.shelter.push([lx + dx * 2.2, lz + dz * 2.2]); } for (const q of [-2.6, 2.6]) lamp(k, x + Math.cos(a) * q + dx * 4.2, z - Math.sin(a) * q + dz * 4.2, 3.4, '#ffb866', .35); };
  base.shelter = []; hab('hub', -33, 9, Math.PI / 2 + .1); hab('hub', 34, 11, -Math.PI / 2 - .1); hab('hub', -26, 38, 2.30); hab('hub', 29, 40, -2.25);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .31, q = 56; if (Math.abs(Math.sin(a) * q) < 9) continue; post('hub', Math.sin(a) * q, Math.cos(a) * q, a + Math.PI); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) post('hub', s * 6.5, 40 + i * 14, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  { const [x, z] = PLACE.lander; add('hub', put(M.lander, x, H(x, z), z, 0)); S({ x, z, r: 2.4, y0: -5, y1: 5.6 }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + TAU / 8; S({ x: x + Math.cos(a) * 3.6, z: z + Math.sin(a) * 3.6, r: .5, y0: -5, y1: 1.2 }); } for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, X = x + Math.cos(a) * 13, Z = z + Math.sin(a) * 13; lamp('hub', X, Z, 1.5, '#ff9a3a', 1.6); } }
  const crate = (k, x, z, a, g = 'crate') => { const y = H(x, z); add(k, put(M[g], x, y, z, a)); S({ x, z, hx: g === 'crate' ? 1.12 : 1, hz: g === 'crate' ? .8 : 1, a, y0: y - 1, y1: y + (g === 'crate' ? 1.46 : 1.5) }); };
  [[-41, 24, .3], [-43.5, 22, .2], [42, 27, 1.2], [20, 50, .8, 'tanks'], [23, 52, .5, 'tanks'], [-18, 50, 1.4], [-20, 52.5, .2, 'tanks'], [46, 2, 0], [-47, -6, 1.1]].forEach(c => crate('hub', ...c));
  add('hub', put(M.kiosk, PLACE.shop[0], 0, PLACE.shop[1], -2.35), put(M.kiosk, PLACE.site[0], 0, PLACE.site[1], 2.0)); [PLACE.shop, PLACE.site].forEach(([x, z]) => { S({ x, z, r: .5, y0: -2, y1: 1.4 }); lamp('hub', x, z, 3, '#59bfff', .5); });
  FR.forEach(f => { add('hub', put(M.frame, f.x, H(f.x, f.z), f.z, f.a)); S({ x: f.x, z: f.z, hx: 2.8, hz: .3, a: f.a, y0: -5, y1: 4.6 }); lamp('hub', f.x + Math.sin(f.a) * 2.6, f.z + Math.cos(f.a) * 2.6, 4.6, '#ffc27a', .4); });
  await step(54);
  /* mine */
  RIGS.forEach(([x, z]) => { add('mine', put(M.rig, x, H(x, z), z, 0)); S({ x, z, r: .55, y0: -90, y1: H(x, z) + 2.6 }); lamp('mine', x, z, 7, '#ffb454', .45); }); crate('mine', -262, 30, .5); crate('mine', -259, 28, .1, 'tanks'); hab('mine', -186, 98, -2.2);
  /* observatory: feet only, the bowls move */
  DISH.forEach(([x, z]) => { const y = H(x, z); add('obs', put(M.dishb, x, y, z, 0)); S({ x, z, r: 1.8, y0: y - 2, y1: y + 3.4 }); lamp('obs', x, z + 3, 6, '#8fd0ff', .4); }); hab('obs', -150, -168, .0); crate('obs', -128, -176, .4); crate('obs', -170, -175, 1.2, 'tanks');
  /* defence: panels and gun foot */
  SOL.forEach(([x, z]) => { add('guard', put(M.solarb, x, H(x, z), z, 0)); S({ x, z, r: .4, y0: -90, y1: H(x, z) + 3 }); }); { const [x, z] = GUN; add('guard', put(M.gunb, x, H(x, z), z, 0)); S({ x, z, r: 1.6, y0: -90, y1: H(x, z) + 1.75 }); lamp('guard', x, z, 9, '#ff9a7a', .4); } hab('guard', 205, 44, 2.5); crate('guard', 251, 42, .3);
  /* the dome of the academy, one and a half times the model */
  { const { x, z } = D.aca, y = H(x, z), s = 1.55; base.dome = { x, z, y, r: 8 * s }; add('aca', put(M.domef, x, y - .05, z, 0, s)); S({ x, z, r: 8 * s, ring: .35, gate: 2.1, y0: y - 5, y1: y + 14 }); lamp('aca', x, z + 17, 8, '#e3c8ff', .4); for (const q of [-4, 4]) post('aca', x + q, z + 17, 0);
    const g = new T.Mesh(put(M.domeg, x, y - .05, z, 0, s), new T.MeshStandardMaterial({ color: '#bfe3ff', metalness: .9, roughness: .06, transparent: true, opacity: .13, depthWrite: false, side: T.DoubleSide })); g.renderOrder = 6; scene.add(g); base.shelter.push([x, z]); }
  /* rally and bridge gates */
  { const { x, z } = D.rally; crate('rally', x - 10, z + 6, .3); crate('rally', x - 10.4, z + 9, .1); crate('rally', x + 11, z + 5, 1.1, 'tanks'); for (const s of [-1, 1]) post('rally', x + s * 6, z, s > 0 ? -Math.PI / 2 : Math.PI / 2); post('bridge', BR.x0 - 9, BR.z0 - 2, 1.2); post('bridge', BR.x0 - 1, BR.z0 + 9, 2.8); post('bridge', BR.x1 + 9, BR.z1 + 1, -1.9); crate('bridge', BR.x0 - 11, BR.z0 + 9, .6); }
  await step(60);
  /* cables, with a lamp post every thirty metres */
  base.cable = {}; const way = { mine: [[-206, 52], [-160, 36], [-108, 16], [-62, 6], [-4, 2]], obs: [[-138, -160], [-104, -118], [-66, -66], [-30, -22], [-3, -3]], bridge: [[96, -92], [74, -64], [46, -32], [4, -3]], guard: [[198, 26], [150, 26], [96, 14], [52, -4], [4, 0]], aca: [[122, 104], [96, 78], [62, 52], [44, 24], [4, 3]], rally: [[-70, 182], [-58, 140], [-38, 98], [-12, 62], [-1, 4]] };
  KEYS.forEach(k => { const c = base.cable[k] = cable(way[k], D[k].c, scene), n = Math.floor(c.len / 30), t = V(); for (let i = 0; i < n; i++) { const u = (i + .6) / n, p = c.at(u); if (Math.hypot(p.x, p.z) < 66) continue; c.cv.getTangentAt(u, t); const s = i % 2 ? 1 : -1, x = p.x - t.z * 2.4 * s, z = p.z + t.x * 2.4 * s; post(k, x, z, Math.atan2(p.x - x, p.z - z)); } });
  Object.keys(parts).forEach(k => { const gl = base.gl[k] = { value: k === 'hub' ? .0 : 0 }, m = paint({ wear: .35, u: {} }); const was = m.onBeforeCompile; m.onBeforeCompile = s => { was(s); s.uniforms.uGl = gl; }; const q = new T.Mesh(fuse(parts[k], pal()), m); q.castShadow = q.receiveShadow = true; scene.add(q); base[k + 'M'] = q; pools(lamps[k] || [], gl, scene); });
  await step(66);
  /* loose rocks */
  const rk = new T.MeshStandardMaterial({ color: '#5c5852', roughness: 1, vertexColors: true }), im = [0, 1, 2].map(i => []), q4 = new T.Quaternion(), m4 = new T.Matrix4(), n = V(), up = V(0, 1, 0), c = new T.Color(), cnt = [420, 900, 1500][E.q];
  for (let i = 0; i < cnt; i++) { let x = (r() - .5) * 880, z = (r() - .5) * 880; if (i < 150) { x *= .3; z *= .3; } const s = .12 + .16 * Math.pow(r(), -.55) * (i < 150 ? .6 : 1); if (s > 3.4 || Math.hypot(x, z) < 60 || Math.hypot(x, z - 92) < 17 || Math.hypot(x - D.aca.x, z - D.aca.z) < 22 || Math.hypot(x - D.guard.x, z - D.guard.z) < 34 || Math.hypot(x - D.obs.x, z - D.obs.z) < 36 || Math.hypot(x - D.rally.x, z - D.rally.z) < 13) continue; if (s > .7 && Object.values(way).some(w => w.some(p => Math.hypot(p[0] - x, p[1] - z) < 13))) continue; im[i % 3].push([x, z, s, r() * TAU]); if (s > .55) S({ x, z, r: s * .86, y0: -90, y1: H(x, z) + s * .5, rock: 1 }); }
  const cells = {}; im.forEach((l, i) => l.forEach(q => { const big = q[2] > .6, w = big ? 220 : 90, k = i + (big ? 'b' : 's') + Math.floor(q[0] / w) + ',' + Math.floor(q[1] / w); (cells[k] = cells[k] || Object.assign([], { i, big })).push(q); })); base.rocks = [];
  Object.values(cells).forEach(l => { const mesh = new T.InstancedMesh(M['rock' + l.i + (l.big ? '' : 's')], rk, l.length); l.forEach(([x, z, s, a], j) => { slope(x, z, n); q4.setFromUnitVectors(up, n).multiply(new T.Quaternion().setFromAxisAngle(up, a)); m4.compose(V(x, H(x, z) + s * .12, z), q4, V(s, s * (.7 + .5 * ((j * 7) % 10) / 10), s)); mesh.setMatrixAt(j, m4); const b = lerp(.12, 1, lit(x, z)); mesh.setColorAt(j, c.setRGB(b, b, b)); }); mesh.computeBoundingSphere(); mesh.castShadow = l.big || E.q > 0; mesh.receiveShadow = true; mesh.userData.max = l.big ? 1e9 : 130; base.rocks.push(mesh); scene.add(mesh); });
  await step(72);
  await gardens(scene); return M;
}
/* under the dome: soil, grass and the oak that grows with every right answer */
async function gardens(scene) {
  const { x, z, y, r } = base.dome, R = rng(8);
  const soil = new T.Mesh(new T.CircleGeometry(r * .985, 64), new T.MeshStandardMaterial({ color: '#4a4a2c', roughness: 1, map: land.grain.map })); soil.geometry.rotateX(-Math.PI / 2); soil.position.set(x, y + .06, z); soil.receiveShadow = true; const uv = soil.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * 7); scene.add(soil);
  /* grass: crossed blades, one draw call */
  const n = [2600, 6000, 11000][E.q], P = [], C = [], I = []; for (let i = 0; i < n; i++) { const a = R() * TAU, q = Math.sqrt(R()) * (r - .7), X = Math.cos(a) * q, Z = Math.sin(a) * q; if (Z > 0 && Math.abs(X) < 1.2) continue; let skip = false; for (let k = 0; k < 3; k++) { const p = base.padAt(k); if (Math.hypot(p[0] - x - X, p[1] - z - Z) < 1.65) skip = true; } if (skip) continue; const h = .07 + R() * R() * .30, b = R() * TAU, w = .008 + R() * .012, s = P.length / 3, g = .35 + R() * .6; P.push(X - Math.cos(b) * w, 0, Z - Math.sin(b) * w, X + Math.cos(b) * w, 0, Z + Math.sin(b) * w, X + Math.sin(b) * h * .5, h, Z - Math.cos(b) * h * .5); C.push(.030 * g, .045 * g, .014 * g, .030 * g, .045 * g, .014 * g, .11 * g, .155 * g, .045 * g); I.push(s, s + 1, s + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); const nn = new Float32Array(P.length); for (let i = 1; i < nn.length; i += 3) nn[i] = 1; g.setAttribute('normal', new T.BufferAttribute(nn, 3)); const gm = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); gm.position.set(x, y + .07, z); gm.receiveShadow = true; scene.add(gm);
  base.oak = new T.Object3D(); base.oakS = base.oakT = 0;
  late(async () => {
    const nat = await nature(), bark = hook(new T.MeshStandardMaterial({ map: nat.bark.map, normalMap: nat.bark.normalMap, roughness: 1, vertexColors: true, color: '#6a5a4c' }), {}), lf = leafMat(nat, { a: '#0d1a0a', b: '#38471c', sway: .012, trans: .14, snow: { value: 0 } }), lw = lf.onBeforeCompile; lf.onBeforeCompile = q => { lw(q); q.fragmentShader = '#ifndef USE_FOG\nuniform vec3 uFSun,uFSunC;\n#endif\n' + q.fragmentShader; };
    const oak = base.oak = new T.Mesh(nat.oak, [bark, lf]); oak.castShadow = true; oak.position.set(x, y, z - 1.5); oak.scale.setScalar(.001); scene.add(oak);
  });
  const b2 = new T.Group(); base.pads = []; for (let k = 0; k < 3; k++) { const p = base.padAt(k), u = { c: { value: col(['#ffb454', '#7cc4ff', '#7be0a0'][k]) }, on: { value: 0 }, uTime: GU.uTime }, m = new T.Mesh(new T.CylinderGeometry(1.45, 1.55, .16, 48), [new T.MeshStandardMaterial({ color: '#85888e', metalness: .7, roughness: .4 }), new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform vec3 c;uniform float on,uTime;void main(){float r=length(q),a=atan(q.y,q.x)/6.2831853+.5;float k=smoothstep(.93,.90,r)*smoothstep(.80,.83,r);float f=step(a,on)*k;vec3 o=vec3(.03)+c*(k*.35+f*3.2)+c*.10*smoothstep(.8,0.,r)*(1.+on*4.);gl_FragColor=vec4(o,1.);}' }), new T.MeshStandardMaterial({ color: '#444' })]); m.position.set(p[0], y + .12, p[1]); m.receiveShadow = true; scene.add(m); base.pads.push({ x: p[0], z: p[1], u, m }); }
}
base.padAt = k => [D.aca.x + (k - 1) * 4.3, D.aca.z + 4.4 + (k === 1 ? 1.0 : 0)];
/* the seven pictures of the hall, each with its three coin sockets */
export async function buildHall(scene, posters) {
  base.sock = []; base.shots = []; base.big = new T.Object3D(); const g = new T.PlaneGeometry(4.86, 3.42);
  FR.forEach(f => {
    const y = H(f.x, f.z), c = Math.cos(f.a), s = Math.sin(f.a), asp = { value: 1 }, u = { t: { value: lateTex(posters(f.id), { fallback: '#223', srgb: 1, done: i => { asp.value = i.width / i.height / (4.86 / 3.42); } }) }, k: base.gl.hub, h: { value: 0 }, uTime: GU.uTime };
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: Object.assign(u, { a: asp }), vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D t;uniform float k,h,uTime,a;varying vec2 q;void main(){vec2 p=q-.5;if(a>1.)p.x/=a;else p.y*=a;p*=1.-.05*h;vec3 c=texture2D(t,p+.5).rgb;float n=fract(sin(dot(floor(q*vec2(150.,105.)),vec2(12.9,78.2))+floor(uTime*14.))*4375.5);float b=smoothstep(.0,1.,k);vec3 off=vec3(.006,.008,.011)+n*.012;vec2 e=smoothstep(vec2(0.),vec2(.02),q)*smoothstep(vec2(0.),vec2(.02),1.-q);gl_FragColor=vec4(mix(off,c*c*(1.15+.35*h),b)*e.x*e.y+vec3(1.,.55,.15)*h*b*(1.-e.x*e.y)*2.,1.);}` })); m.position.set(f.x + s * .055, y + 2.45, f.z + c * .055); m.rotation.y = f.a; scene.add(m); base.shots[f.i] = u;
  });
  /* the coins of the sockets and the big one come with their own pictures */
  late(async () => {
  const kit = await coinKit(), cr = kit.small, mOn = new T.MeshStandardMaterial({ map: kit.map, normalMap: kit.nm, metalness: .95, roughness: .28, emissive: '#5a3a10', envMapIntensity: 1.6 }), mOff = new T.MeshStandardMaterial({ color: '#23252a', metalness: .6, roughness: .6 }); 
  FR.forEach(f => { const y = H(f.x, f.z), c = Math.cos(f.a), s = Math.sin(f.a);
    for (let i = 0; i < 3; i++) { const q = new T.Mesh(cr, mOff); q.scale.setScalar(.30); q.position.set(f.x + c * (i - 1) * .95 + s * .1, y + 5.02, f.z - s * (i - 1) * .95 + c * .1); q.rotation.y = f.a; q.castShadow = true; scene.add(q); base.sock.push({ m: q, g: f.id, k: i + 1, on: false, ry: f.a }); }
  }); base.mOn = mOn; base.mOff = mOff;
  /* the big coin in front of the hall */
  const big = new T.Mesh(kit.hero, kit.heroMat); big.scale.setScalar(2.1); big.position.set(PLACE.coin[0], 3.5, PLACE.coin[1]); big.castShadow = true; scene.add(big); base.big = big; const ped = new T.Mesh(new T.CylinderGeometry(1.5, 1.9, .9, 48), new T.MeshStandardMaterial({ color: '#33363c', metalness: .7, roughness: .35 })); ped.position.set(PLACE.coin[0], .45, PLACE.coin[1]); ped.castShadow = ped.receiveShadow = true; scene.add(ped); if (base.onCoins) base.onCoins();
  });
  addSolid({ x: PLACE.coin[0], z: PLACE.coin[1], r: 1.9, y0: -2, y1: .9 });
}
/* light a district: k = key, now = no waiting */
export function power(k, v) { if (base.gl[k]) base.gl[k].value = v; }
