/* entekhab.net · Bitcoin Arcade — the shared art kit: the two-sided coin, pick-ups, smoke and sparks, trails, foliage, rock.
   Author: Omid Dabbaghchi Mokri */
import { T, E, GU, V, col, clamp, lerp, sstep, rng, noise2, fbm, TAU, hook, bake, pass, unpack, loadTex, S, num } from './core.js';

/* ------------------------------------------------------------------ the coin (the site's own two faces, assets/coin-*.webp) */
let coinP = null;
export function coinKit() {
  return coinP || (coinP = (async () => {
    const [f, b, fb, bb] = await Promise.all(['coin-front', 'coin-back', 'coin-front-bump', 'coin-back-bump'].map(n => loadTex('/assets/' + n + '.webp', { srgb: false, fallback: '#e09a28' })));
    const atlas = (a, c, fill, sz) => { const k = document.createElement('canvas'); k.width = sz * 2; k.height = sz; const x = k.getContext('2d'); x.fillStyle = fill; x.fillRect(0, 0, sz * 2, sz); x.drawImage(a.image, 0, 0, sz, sz); x.drawImage(c.image, sz, 0, sz, sz); return k; };
    const cm = new T.CanvasTexture(atlas(f, b, '#d9952b', 512)); cm.colorSpace = T.SRGBColorSpace; cm.anisotropy = 8;
    /* relief → normal map */
    const k = atlas(fb, bb, '#808080', 512), w = 1024, h = 512, d = k.getContext('2d').getImageData(0, 0, w, h).data, o = new Uint8Array(w * h * 4), H = (x, y) => d[(clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x - 1, y) - H(x + 1, y)) * 2.6, dy = (H(x, y + 1) - H(x, y - 1)) * 2.6, l = Math.hypot(dx, dy, 1), i = ((h - 1 - y) * w + x) * 4; o[i] = (dx / l * .5 + .5) * 255; o[i + 1] = (dy / l * .5 + .5) * 255; o[i + 2] = (1 / l * .5 + .5) * 255; o[i + 3] = 255; }
    const nm = new T.DataTexture(o, w, h, T.RGBAFormat); nm.generateMipmaps = true; nm.minFilter = T.LinearMipmapLinearFilter; nm.magFilter = T.LinearFilter; nm.anisotropy = 8; nm.needsUpdate = true;
    const geo = (seg, hi) => {      /* radius 1, axis along z */
      const P = [], N = [], U = [], I = [], th = .11, ring = (r, z, nr, nz, u0, side) => { const s = P.length / 3; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, c = Math.cos(a), q = Math.sin(a), l = Math.hypot(nr, nz); P.push(c * r, q * r, z); N.push(c * nr / l, q * nr / l, nz / l); if (side == null) U.push(.02 + .004 * (i % 2), .5); else U.push(u0 + (c * side * r * .497 + .5) * .5, q * r * .497 + .5); } return s; };
      const join = (a, b, fl) => { for (let i = 0; i < seg; i++) { const x = a + i, y = b + i; fl ? I.push(x, x + 1, y, x + 1, y + 1, y) : I.push(x, y, x + 1, x + 1, y, y + 1); } };
      [1, -1].forEach(z => { const u0 = z > 0 ? 0 : .5, s = z; const c = ring(0, th * .8 * z, 0, z, u0, s), a = ring(.93, th * .8 * z, 0, z, u0, s); join(c, a, z < 0); if (hi) { const b0 = ring(.93, th * .8 * z, -.7, z * .7, u0, s), b1 = ring(.95, th * z, -.4, z, u0, s), b2 = ring(.985, th * z, .3, z, u0, s), b3 = ring(1, th * .86 * z, 1, z * .5, u0, s); join(b0, b1, z < 0); join(b1, b2, z < 0); join(b2, b3, z < 0); } else { const b = ring(1, th * .9 * z, .4, z, u0, s); join(a, b, z < 0); } });
      const e0 = ring(1, th * .88, 1, .12), e1 = ring(1, -th * .88, 1, -.12); join(e0, e1, false);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
    };
    const mat = () => new T.MeshStandardMaterial({ map: cm, normalMap: nm, metalness: .98, roughness: .24, envMapIntensity: 1.7, color: '#ffe2ae' });
    const m = hook(mat(), { fp: 'varying vec3 vCP;', vp: 'varying vec3 vCP;', v: 'vCP=position;', nrm: `float rr=length(vCP.xy);if(rr>.992&&abs(vCP.z)<.096){float an=atan(vCP.y,vCP.x);vec3 tg=normalize(cross(vec3(0.,0.,1.),vec3(vCP.xy,0.)));normal=normalize(normal+(mat3(viewMatrix)*mat3(uM)*tg)*sin(an*150.)*.55);}`, u: {} });
    /* the reeded edge needs the model matrix in the fragment: one hero coin only */
    m.onBeforeCompile = (p => s => { p(s); s.uniforms.uM = m.userData.uM; s.fragmentShader = s.fragmentShader.replace('varying vec3 vCP;', 'varying vec3 vCP;uniform mat4 uM;'); })(m.onBeforeCompile); m.userData.uM = { value: new T.Matrix4() };
    return { hero: geo(128, true), small: geo(28, false), tiny: geo(14, false), heroMat: m, mat, map: cm, nm };
  })());
}
/* a field of coins to pick up: list = [{p:Vector3, r, v (sats), big}] */
export class Pickups {
  constructor(scene, kit, list, o = {}) {
    this.l = list; this.n = list.length; this.s = scene; const g = kit.small.clone(), ph = new Float32Array(this.n), st = this.st = new Float32Array(this.n).fill(-1); list.forEach((c, i) => { ph[i] = c.ph == null ? i * .35 : c.ph; });
    g.setAttribute('aPh', new T.InstancedBufferAttribute(ph, 1)); this.at = new T.InstancedBufferAttribute(st, 1); this.at.setUsage(T.DynamicDrawUsage); g.setAttribute('aSt', this.at);
    const m = hook(new T.MeshStandardMaterial({ map: kit.map, normalMap: kit.nm, metalness: .92, roughness: .32, envMapIntensity: 1.3, emissive: '#ffe3ac', emissiveIntensity: o.glow == null ? .28 : o.glow }), {
      vp: 'attribute float aPh,aSt;uniform float uTime;mat3 rY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}', n: 'mat3 cR=rY(uTime*2.6+aPh);objectNormal=cR*objectNormal;',
      v: 'float cd=aSt<0.?0.:clamp((uTime-aSt)*2.6,0.,1.);transformed*=1.+.6*sin(cd*3.14)-cd;transformed=rY(uTime*2.6+aPh+cd*9.)*transformed;transformed.y+=sin(uTime*2.+aPh)*.09+cd*2.4;', em: 'totalEmissiveRadiance*=diffuseColor.rgb;' });
    /* split into cells so far coins are not drawn */
    const cell = o.cell || 120, by = {}; list.forEach((c, i) => { const k = Math.floor(c.p.x / cell) + ',' + Math.floor(c.p.z / cell); (by[k] = by[k] || []).push(i); }); this.meshes = []; const mt = new T.Matrix4();
    Object.values(by).forEach(ids => { const gg = g.clone(); gg.setAttribute('aPh', new T.InstancedBufferAttribute(new Float32Array(ids.map(i => ph[i])), 1)); const a = new T.InstancedBufferAttribute(new Float32Array(ids.length).fill(-1), 1); a.setUsage(T.DynamicDrawUsage); gg.setAttribute('aSt', a); const im = new T.InstancedMesh(gg, m, ids.length); ids.forEach((i, j) => { const c = list[i]; mt.makeScale(c.r || .5, c.r || .5, c.r || .5).setPosition(c.p); im.setMatrixAt(j, mt); c._a = a; c._j = j; }); im.computeBoundingSphere(); im.castShadow = !!o.shadow; im.frustumCulled = true; scene.add(im); this.meshes.push(im); });
    /* hash for picking */
    this.c = o.hash || 6; this.h = new Map(); list.forEach((c, i) => { const k = this.key(c.p.x, c.p.z); if (!this.h.has(k)) this.h.set(k, []); this.h.get(k).push(i); }); this.got = 0;
  }
  key(x, z) { return Math.floor(x / this.c) * 73856093 ^ Math.floor(z / this.c) * 19349663; }
  reset() { this.st.fill(-1); this.l.forEach(c => { c._a.array[c._j] = -1; }); this.meshes.forEach(m => { m.geometry.attributes.aSt.needsUpdate = true; }); this.got = 0; }
  /* calls f(coin, index) for every coin within rad of p */
  take(p, rad, f) { const x0 = Math.floor((p.x - rad) / this.c), x1 = Math.floor((p.x + rad) / this.c), z0 = Math.floor((p.z - rad) / this.c), z1 = Math.floor((p.z + rad) / this.c); for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const a = this.h.get(x * 73856093 ^ z * 19349663); if (!a) continue; for (const i of a) { if (this.st[i] >= 0) continue; const c = this.l[i], r = rad + (c.r || .5) * .6; if (c.p.distanceToSquared(p) < r * r) { this.st[i] = E.t; c._a.array[c._j] = E.t; c._a.needsUpdate = true; this.got++; f(c, i); } } } }
}

/* ------------------------------------------------------------------ particles: lit smoke, snow, dust, sparks — one draw call */
export class Fx {
  constructor(scene, n = 700, o = {}) {
    n = Math.round(n * [.55, .8, 1][E.q]); this.n = n; this.i = 0; const q = new T.InstancedBufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new Float32Array(n * 4); this.b = new Float32Array(n * 4); this.d = new Float32Array(n * 4); this.p = []; for (let i = 0; i < n; i++) this.p.push({ t: 0, l: 0, v: V(), o: V() });
    [['aP', this.a], ['aC', this.b], ['aR', this.d]].forEach(([k, a]) => { const t = new T.InstancedBufferAttribute(a, 4); t.setUsage(T.DynamicDrawUsage); q.setAttribute(k, t); }); this.g = q; q.instanceCount = 0;
    this.u = Object.assign({ uL: { value: V(0, 1, 0) }, uLC: { value: col('#fff') }, uAm: { value: col('#8899aa') }, uN: { value: null }, fogColor: { value: col('#888') }, fogDensity: { value: 0 } }, GU);
    const noise = bake('float n=fb(u*4.,4.,5);float m=fb(u*8.+3.7,8.,4);col=vec4(n,m,0.,n);', 128, { normal: 0 }); this.u.uN.value = noise.map;
    const m = this.m = new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, defines: { USE_FOG: '' }, vertexShader: `attribute vec4 aP,aC,aR;varying vec2 q;varying vec4 c;varying vec4 r;varying vec3 wx,wy;varying vec3 vFogV;
void main(){q=position.xy;c=aC;r=aR;vec4 mv=viewMatrix*vec4(aP.xyz,1.);float a=aR.x,co=cos(a),si=sin(a);vec2 k=mat2(co,si,-si,co)*position.xy;
if(aR.w>1.5){/* streak along screen velocity */vec3 d=(viewMatrix*vec4(cos(aR.x)*aR.y,aR.z,sin(aR.x)*aR.y,0.)).xyz;float l=length(d.xy)+1e-4;vec2 e=d.xy/l;k=e*position.x*(1.+l*2.5)+vec2(-e.y,e.x)*position.y*.35;}
mv.xy+=k*aP.w;vFogV=mv.xyz;wx=(vec4(co,si,0.,0.)*viewMatrix).xyz;wy=(vec4(-si,co,0.,0.)*viewMatrix).xyz;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `#include <common>
${T.ShaderChunk.fog_pars_fragment}
varying vec2 q;varying vec4 c;varying vec4 r;varying vec3 wx,wy;uniform sampler2D uN;uniform vec3 uL,uLC,uAm;uniform float uTime;
void main(){float d=length(q);if(d>1.)discard;vec3 o;float a;
if(r.w>.5){float g=pow(1.-d,2.2);a=g*c.a;o=c.rgb*a*(1.+2.*g);gl_FragColor=vec4(o,r.w>2.5?a:0.);return;}
vec2 u=q*.23+r.yz;float n=texture2D(uN,u).r*.65+texture2D(uN,u*2.3+.3).g*.35;a=smoothstep(1.,.25,d+(n-.5)*1.15);a*=a*c.a;if(a<.004)discard;
float h=sqrt(max(0.,1.-d*d));vec3 N=normalize(wx*(q.x+(n-.5)*.9)+wy*(q.y+(n-.5)*.9)+normalize(cross(wx,wy))*h);float l=dot(N,uL)*.5+.5;o=c.rgb*(uAm+uLC*l*l*(.55+.6*n));o=arcFog(o,vFogV);gl_FragColor=vec4(o*a,a);}` });
    this.mesh = new T.Mesh(q, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; scene.add(this.mesh);
  }
  light(dir, c, amb, scene) { this.u.uL.value.copy(dir).normalize(); this.u.uLC.value.copy(c); this.u.uAm.value.copy(amb); if (scene.fog) { this.u.fogColor.value = scene.fog.color; this.scene = scene; } }
  /* o: p, v, life, s0, s1, c (Color), a, drag, g (gravity), k: 0 smoke · 1 glow · 2 streak · 3 solid dot, spin, grow */
  add(o) { const i = this.i = (this.i + 1) % this.n, x = this.p[i]; x.t = 0; x.l = o.life || 1; x.v.copy(o.v || V()); x.o.copy(o.p); x.s0 = o.s0 || .2; x.s1 = o.s1 == null ? x.s0 : o.s1; x.c = o.c; x.a = o.a == null ? 1 : o.a; x.dr = o.drag || 0; x.g = o.g || 0; x.k = o.k || 0; x.r = Math.random() * TAU; x.sp = (Math.random() - .5) * (o.spin == null ? 1 : o.spin); x.u = Math.random(); x.w = Math.random(); x.fl = o.floor; x.in = o.fin == null ? .08 : o.fin; }
  step(dt) {
    if (this.scene) this.u.fogDensity.value = this.scene.fog.density; let n = 0; const { a, b, d } = this;
    for (const x of this.p) {
      if (x.t >= x.l) continue; x.t += dt; if (x.t >= x.l) continue; const f = Math.exp(-x.dr * dt); x.v.multiplyScalar(f); x.v.y += x.g * dt; x.o.addScaledVector(x.v, dt); if (x.fl != null && x.o.y < x.fl) { x.o.y = x.fl; x.v.y *= -.3; x.v.x *= .6; x.v.z *= .6; }
      const t = x.t / x.l, i = n * 4, s = x.k === 0 ? x.s0 + (x.s1 - x.s0) * (1 - (1 - t) * (1 - t)) : lerp(x.s0, x.s1, t), al = x.a * Math.min(1, t / x.in) * (x.k === 0 ? (1 - t) * (1 - t * .4) : 1 - t * t); x.r += x.sp * dt;
      a[i] = x.o.x; a[i + 1] = x.o.y; a[i + 2] = x.o.z; a[i + 3] = s; b[i] = x.c.r; b[i + 1] = x.c.g; b[i + 2] = x.c.b; b[i + 3] = al;
      if (x.k === 2) { const h = Math.hypot(x.v.x, x.v.z); d[i] = Math.atan2(x.v.z, x.v.x); d[i + 1] = h * .05; d[i + 2] = x.v.y * .05; } else { d[i] = x.r; d[i + 1] = x.u; d[i + 2] = x.w; } d[i + 3] = x.k; n++;
    }
    this.g.instanceCount = n; ['aP', 'aC', 'aR'].forEach(k => { const t = this.g.attributes[k]; t.clearUpdateRanges && t.clearUpdateRanges(); t.addUpdateRange && t.addUpdateRange(0, n * 4); t.needsUpdate = true; }); this.mesh.visible = n > 0;
  }
  clear() { this.p.forEach(x => { x.t = x.l = 0; }); }
}

/* a box with rounded edges, centred; r = radius, n = steps of the round */
export function rbox(w, h, d, r = .05, n = 2) {
  const g = new T.BoxGeometry(1, 1, 1, n * 2 + 1, n * 2 + 1, n * 2 + 1), p = g.attributes.position, N = g.attributes.normal, q = V(), c = V(), S = [w / 2, h / 2, d / 2], R = Math.min(r, w / 2, h / 2, d / 2), k = 2 * n + 1;
  const map = (v, s) => { const i = Math.round((v + .5) * k); return i <= n ? [-(s - R), -(1 - i / n)] : [s - R, (i - n - 1) / n]; };
  for (let i = 0; i < p.count; i++) { const a = [p.getX(i), p.getY(i), p.getZ(i)].map((v, j) => map(v, S[j])); q.set(a[0][1], a[1][1], a[2][1]); q.set(Math.tan(q.x * Math.PI / 4), Math.tan(q.y * Math.PI / 4), Math.tan(q.z * Math.PI / 4)).normalize(); p.setXYZ(i, a[0][0] + q.x * R, a[1][0] + q.y * R, a[2][0] + q.z * R); N.setXYZ(i, q.x, q.y, q.z); }
  g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}

/* ------------------------------------------------------------------ a ribbon laid on the ground (snow groove, skid marks, wake) */
export class Ribbon {
  constructor(scene, n, mat) { this.n = n; this.P = new Float32Array(n * 2 * 3); this.A = new Float32Array(n * 2 * 2); this.N = new Float32Array(n * 2 * 3).fill(0); const g = new T.BufferGeometry(); this.g = g; g.setAttribute('position', new T.BufferAttribute(this.P, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('uv', new T.BufferAttribute(this.A, 2).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(this.N, 3).setUsage(T.DynamicDrawUsage)); const I = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I); this.m = new T.Mesh(g, mat); this.m.frustumCulled = false; this.m.renderOrder = 2; scene.add(this.m); this.clear(); }
  clear() { this.k = 0; this.g.setDrawRange(0, 0); this.last = null; }
  /* p centre, r half-width vector, nr normal, al strength (0 = gap) */
  push(p, r, nr, al, minD = .5) { if (this.last && this.last.distanceToSquared(p) < minD * minD) return; this.last = (this.last || V()).copy(p); const n = this.n; if (this.k >= n) { this.P.copyWithin(0, 6); this.A.copyWithin(0, 4); this.N.copyWithin(0, 6); this.k = n - 1; } const i = this.k++, o = i * 6, u = i * 4; const { P, A, N } = this; P[o] = p.x - r.x; P[o + 1] = p.y - r.y; P[o + 2] = p.z - r.z; P[o + 3] = p.x + r.x; P[o + 4] = p.y + r.y; P[o + 5] = p.z + r.z; A[u] = 0; A[u + 1] = al; A[u + 2] = 1; A[u + 3] = al; for (let j = 0; j < 2; j++) { N[o + j * 3] = nr.x; N[o + j * 3 + 1] = nr.y; N[o + j * 3 + 2] = nr.z; } ['position', 'uv', 'normal'].forEach(q => { this.g.attributes[q].needsUpdate = true; }); this.g.setDrawRange(0, Math.max(0, (this.k - 1) * 6)); }
}

/* ------------------------------------------------------------------ nature */
let natP = null;
export function nature() {
  return natP || (natP = (async () => {
    const [m, t] = await Promise.all([import('./m-nature.js').then(x => unpack(x.default)), loadTex('/assets/arcade/tex/foliage.webp', { srgb: false, fallback: '#567' })]); t.anisotropy = 4;
    const bark = bake('float a=rdg(vec2(u.x*7.+fb(u*4.,4.,3)*1.4,u.y*2.),1024.,4);float b=fb(u*vec2(24.,8.),1024.,3);float h=a*.7+b*.3;col=vec4(mix(vec3(.12,.095,.075),vec3(.42,.36,.30),h),h);', 256, { normal: 3 });
    bark.map.colorSpace = T.NoColorSpace;
    return Object.assign(m, { atlas: t, bark });
  })());
}
/* leaf material: a and b are the two leaf tints; snow = {value} 0…1; flower tint */
export function leafMat(nat, o = {}) {
  const u = { uA: { value: col(o.a || '#1b3a20') }, uB: { value: col(o.b || '#4c6a2c') }, uM: { value: col(o.m || '#eaf2ff') }, uSn: o.snow || { value: 1 }, uSw: { value: o.sway == null ? .02 : o.sway }, uTr: { value: o.trans == null ? .5 : o.trans } };
  const m = new T.MeshLambertMaterial({ map: nat.atlas, vertexColors: true, alphaTest: .45, side: T.DoubleSide, alphaToCoverage: E.Q.msaa > 0 });
  return hook(m, { u, vp: 'uniform float uTime,uSw;', v: `#ifdef USE_INSTANCING
vec4 iw=instanceMatrix*vec4(0.,0.,0.,1.);float ph=iw.x*.37+iw.z*.23;transformed.xz+=vec2(sin(uTime*1.7+ph+position.y*4.),cos(uTime*1.3+ph+position.x*9.))*uSw*position.y*position.y;
#endif`, fp: 'uniform vec3 uA,uB,uM;uniform float uSn,uTr;', map: 'vec3 lf=sampledDiffuseColor.rgb;float sw=smoothstep(.35,.65,lf.g)*uSn;diffuseColor.rgb=mix(mix(uA,uB,lf.b)*(.25+1.5*lf.r),uM*(.45+.6*lf.r),sw);' + (o.map || ''), nrm: 'if(!gl_FrontFacing)normal=-normal;normal=normalize(vNormal);', em: `totalEmissiveRadiance+=diffuseColor.rgb*uFSunC*uTr*.9*pow(max(dot(normalize((vec4(-vViewPosition,0.)*viewMatrix).xyz),uFSun),0.),3.);` });
}
/* instanced scatter in cells: list of [x,y,z,scale,rotY,tint?] */
export function scatter(scene, geo, mats, list, o = {}) {
  const cell = o.cell || 110, by = {}, out = [], m4 = new T.Matrix4(), q = new T.Quaternion(), up = V(0, 1, 0), s = V(), p = V(), c = new T.Color(); list.forEach(t => { const k = Math.floor(t[0] / cell) + ',' + Math.floor(t[2] / cell); (by[k] = by[k] || []).push(t); });
  Object.values(by).forEach(l => [geo, o.lo].forEach((ge, lo) => {
    if (!ge) return; const im = new T.InstancedMesh(ge, mats, l.length);
    l.forEach((t, i) => { q.setFromAxisAngle(up, t[4] || 0); if (t[6]) q.multiply(t[6]); const k = t[3]; if (typeof k === 'number') s.setScalar(k); else s.set(k[0], k[1], k[2]); m4.compose(p.set(t[0], t[1], t[2]), q, s); im.setMatrixAt(i, m4); if (o.tint) im.setColorAt(i, c.setRGB(...(t[5] || [1, 1, 1]))); });
    im.computeBoundingSphere(); im.castShadow = o.cast !== false && !lo; im.receiveShadow = !!o.receive; scene.add(im); out.push(im); const u = im.userData; u.min = lo ? o.near : 0; u.max = lo || !o.lo ? (o.max || 1e9) : o.near;
  }));
  return out;
}
/* hides instanced cells farther than their limit */
export function cull(list, p) { for (const m of list) { const b = m.boundingSphere; if (b) { const d = Math.max(0, b.center.distanceTo(p) - b.radius), u = m.userData; m.visible = d < u.max * E.Q.far && d >= (u.min || 0) * E.Q.far; } } }
export const rockTex = () => bake('vec2 w=vec2(fb(u*5.,5.,4),fb(u*5.+2.5,5.,4));float a=rdg(u*6.+w*1.6,1024.,6),st=fb(vec2(u.x*3.+w.x*1.2,u.y*26.+w.y*5.),1024.,4);vec4 c=vor(u*7.+w*1.4,1024.,1.),c2=vor(u*19.+w*2.,1024.,1.);float cr=smoothstep(.0,.05,c.y-c.x),cf=smoothstep(.0,.07,c2.y-c2.x);float f=fb(u*48.,48.,3);float fc=h1(c.zw+.5)*.16+h1(c2.zw+1.5)*.08;float h=clamp(a*.40+st*.28+f*.16+fc+cr*.05-.05,0.,1.);col=vec4(vec3(.31,.29,.27)*(.42+1.2*h)*mix(.72,1.,cr)*mix(.86,1.,cf),h*mix(.8,1.,cr));', 512, { normal: 6 });
/* join meshes of a pack into one draw call: colour, metal, roughness, glow and a kind number ride on the vertices.
   pal = {material: [colour, metal, roughness, glow, kind]} */
export function fuse(list, pal) {
  const P = [], N = [], U = [], K = [], M = [], I = []; [].concat(list).forEach(g => {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color, ix = g.index.array, gr = g.groups.length ? g.groups : [{ start: 0, count: ix.length, materialIndex: 0 }];
    gr.forEach(r => { const q = pal[g.userData.mats[r.materialIndex]] || ['#888', 0, .8, 0, 0], k = col(q[0]), m = new Map(); for (let i = r.start; i < r.start + r.count; i++) { const v = ix[i]; let j = m.get(v); if (j == null) { j = P.length / 3; m.set(v, j); P.push(p.getX(v), p.getY(v), p.getZ(v)); N.push(n.getX(v), n.getY(v), n.getZ(v)); U.push(u ? u.getX(v) : 0, u ? u.getY(v) : 0); const a = c ? c.getX(v) : 1; K.push(k.r * a, k.g * a, k.b * a); M.push(q[1], q[2], q[3], q[4] || 0); } I.push(j); } });
  });
  const g = new T.BufferGeometry(); [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', K, 3], ['aM', M, 4]].forEach(([k, a, s]) => g.setAttribute(k, new T.Float32BufferAttribute(a, s))); g.setIndex(I); g.computeBoundingSphere(); return g;
}
let wearT = null;
/* the material that reads them; o = {glow, cap (snow on top), wear, local (wear moves with the part), u, vp, v, fp, col, em} */
export function partMat(o = {}) {
  wearT = wearT || bake('vec2 w=vec2(fb(u*5.,5.,4),fb(u*5.+3.,5.,4))-.5;float a=fb(u*7.+w,7.,6),b=fb(u*40.,40.,3),s=1.-smoothstep(.0,.05,abs(fb(u*9.+w*2.,9.,5)-.5));col=vec4(a,b,s,a*.5+b*.5);', 512, { normal: 0 }).map;
  return hook(new T.MeshStandardMaterial({ vertexColors: true }), { u: Object.assign({ tW: { value: wearT }, uGl: { value: o.glow == null ? 1 : o.glow }, uCp: { value: o.cap || 0 } }, o.u || {}), vp: 'attribute vec4 aM;varying vec4 vM;varying vec3 vOP,vWP,vWN;' + (o.vp || ''), v: 'vM=aM;vOP=position;' + (o.v || ''),
    w: 'vec4 wpq=vec4(transformed,1.);vec3 wnq=objectNormal;\n#ifdef USE_INSTANCING\nwpq=instanceMatrix*wpq;wnq=mat3(instanceMatrix)*wnq;\n#endif\nvWP=(modelMatrix*wpq).xyz;vWN=normalize(mat3(modelMatrix)*wnq);',
    fp: 'varying vec4 vM;varying vec3 vOP,vWP,vWN;uniform sampler2D tW;uniform float uGl,uCp,uTime;float gC;' + (o.fp || ''),
    col: `vec3 aN=abs(vWN);vec2 wu=aN.y>.6?vWP.xz:aN.x>aN.z?vWP.zy:vWP.xy;vec4 wr=texture2D(tW,(${o.local ? 'vOP.zy+vOP.x' : 'wu'})*${(o.wear || .35).toFixed(3)});diffuseColor.rgb*=(.72+.5*wr.r)*(1.-.35*wr.b*(1.-vM.z));gC=uCp*smoothstep(.55,.8,vWN.y+(wr.a-.5)*.7);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.86,.95),gC);` + (o.col || ''), rough: 'roughnessFactor=mix(clamp(vM.y+(wr.g-.5)*.28,.05,1.),.92,gC);', metal: 'metalnessFactor=vM.x*(1.-gC);', em: (o.em || 'float gw=vM.z;') + 'totalEmissiveRadiance+=vColor.rgb*gw*uGl;' });
}
/* a mountain that stands alone: unit radius and height, ridged, for far horizons */
export function peakGeo(seed, n = 64) {
  const a = noise2(seed), P = [], N = [], I = [], w = n + 1, h = new Float32Array(w * w), at = (x, z) => { const r = Math.hypot(x, z), k = Math.max(0, 1 - Math.pow(r, .82)), rg = 1 - Math.abs(fbm(a, x * 2.3 + 9, z * 2.3 - 4, 5) * 1.9), wx = .16 * fbm(a, x * 1.4, z * 1.4 + 20, 3); return k * (.62 + .42 * rg) + wx * k * (1 - k) * 1.6 - .02; };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) h[j * w + i] = at(i / n * 2 - 1, j / n * 2 - 1); let m = 0; h.forEach(v => { m = Math.max(m, v); });
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const g = (x, y) => h[clamp(y, 0, n) * w + clamp(x, 0, n)] / m, e = 4 / n, gx = (g(i + 1, j) - g(i - 1, j)) / e, gz = (g(i, j + 1) - g(i, j - 1)) / e, l = Math.hypot(gx, 1, gz); P.push(i / n * 2 - 1, g(i, j), j / n * 2 - 1); N.push(-gx / l, 1 / l, -gz / l); if (i < n && j < n) { const q = j * w + i; I.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
/* triplanar stone with an optional white cap that follows the slope; cap = {value} */
export function rockMat(tex, o = {}) {
  const m = new T.MeshStandardMaterial({ roughness: .95, vertexColors: o.vc !== false, color: o.color || '#fff' });
  return hook(m, { u: { tR: { value: tex.map }, tRn: { value: tex.normalMap }, uCap: o.cap || { value: 0 }, uCapC: { value: col(o.capC || '#eef4ff') }, uRs: { value: o.scale || .22 } }, vp: 'varying vec3 vWP,vWN;', v: `vec4 wq=vec4(transformed,1.);vec3 wn=objectNormal;
#ifdef USE_INSTANCING
wq=instanceMatrix*wq;wn=mat3(instanceMatrix)*wn;
#endif
vWP=(modelMatrix*wq).xyz;vWN=normalize(mat3(modelMatrix)*wn);`, fp: `varying vec3 vWP,vWN;uniform sampler2D tR,tRn;uniform float uCap,uRs;uniform vec3 uCapC;float gCap;`,
    col: `vec3 bw=pow(abs(normalize(vWN)),vec3(4.));bw/=bw.x+bw.y+bw.z;vec3 rp=vWP*uRs;vec4 rx=texture2D(tR,rp.zy),ry=texture2D(tR,rp.xz),rz=texture2D(tR,rp.xy);vec4 rc=rx*bw.x+ry*bw.y+rz*bw.z;diffuseColor.rgb*=rc.rgb*rc.rgb*2.2+rc.rgb*.35;gCap=smoothstep(.45,.72,normalize(vWN).y+(rc.a-.5)*.5)*uCap;diffuseColor.rgb=mix(diffuseColor.rgb,uCapC,gCap);`,
    nrm: `{vec3 nx=texture2D(tRn,vWP.zy*uRs).xyz*2.-1.,ny=texture2D(tRn,vWP.xz*uRs).xyz*2.-1.,nz=texture2D(tRn,vWP.xy*uRs).xyz*2.-1.;vec3 bb=pow(abs(normalize(vWN)),vec3(4.));bb/=bb.x+bb.y+bb.z;vec3 dn=vec3(0.,nx.y,nx.x)*bb.x+vec3(ny.x,0.,ny.y)*bb.y+vec3(nz.x,nz.y,0.)*bb.z;normal=normalize(normal+(viewMatrix*vec4(dn,0.)).xyz*(1.-gCap*.8)*.9);}` });
}
