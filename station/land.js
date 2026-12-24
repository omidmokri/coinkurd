/* entekhab.net · the Entekhab world (/station/) — the ground of the Moon, the sky above it and the light.
   Author: Omid Dabbaghchi Mokri
   One kilometre of lunar highland from code: a height map made of noise and three hundred craters, long shadows worked out
   once for the low sun, a nested grid that is fine near the player and coarse far away, and soil that behaves like regolith
   (no gloss, brighter when the sun is behind you). The sky is the real one: catalogued stars, the Milky Way, and the Earth
   from NASA pictures with day, night lights and clouds. */
import { T, E, GU, V, col, clamp, lerp, sstep, rng, noise2, fbm, TAU, hook, bake } from '../assets/arcade/core.js';

export const N = 1024, HALF = 512, LIMIT = 415;
export const SUN = V(.80, .30, .52).normalize(), EARTH = V(-.10, .335, -.94).normalize();
const hgt = new Float32Array(N * N);
const at = (i, j) => hgt[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];
/* height of the ground, the same bilinear surface the graphics card draws */
export function H(x, z) { const u = clamp(x + HALF, 0, N - 1.001), v = clamp(z + HALF, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (hgt[k] * (1 - a) + hgt[k + 1] * a) * (1 - b) + (hgt[k + N] * (1 - a) + hgt[k + N + 1] * a) * b; }
export function slope(x, z, out, e = .8) { return out.set(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize(); }

/* pads = [{x,z,r,y?,soft}] are levelled; bowls = [{x,z,r,d}] are the craters the story needs */
export async function makeLand(o) {
  const n1 = noise2(77), n2 = noise2(78), n3 = noise2(79), r = rng(o.seed || 21), W = o.wait;
  for (let j = 0; j < N; j++) {
    const z = j - HALF; for (let i = 0; i < N; i++) {
      const x = i - HALF, d = Math.hypot(x, z), k = sstep(395, 505, d), a = Math.atan2(z, x);
      let h = 7.5 * n1(x * .0052, z * .0052) + 3.2 * n2(x * .017, z * .017) + .9 * n3(x * .06, z * .06) + .22 * n1(x * .21, z * .21);
      if (k > 0) { const q = 1 - Math.abs(n2(x * .0068 + 4, z * .0068)) * 1.3, s = .55 + .45 * n1(Math.cos(a) * 2.3 + 8, Math.sin(a) * 2.3); h += k * (26 + 62 * Math.max(0, q) * s + 9 * n3(x * .021, z * .021) + 3.5 * n1(x * .075, z * .075)); }
      hgt[j * N + i] = h;
    }
    if (j % 128 === 127) await W(j / N * .5);
  }
  const ray = new Float32Array(N * N), cr = [];
  const hole = (x, z, R, dp, age, br) => {
    const m = R * 2.4, a0 = Math.max(0, x + HALF - m | 0), a1 = Math.min(N - 1, x + HALF + m + 1 | 0), b0 = Math.max(0, z + HALF - m | 0), b1 = Math.min(N - 1, z + HALF + m + 1 | 0), rim = dp * .24 * (1 - age * .55), s = x * 7.1 + z * 3.3;
    for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
      const dx = i - HALF - x, dz = j - HALF - z, an = Math.atan2(dz, dx), wob = 1 + .07 * Math.sin(an * 3 + s) + .045 * Math.sin(an * 7 + s * 2), q = Math.hypot(dx, dz) / (R * wob); if (q > 2.4) continue; const k = j * N + i;
      let h = q < 1 ? -dp + (dp + rim) * Math.pow(q, lerp(2.7, 2, age)) : rim * Math.pow(Math.max(0, 1 - (q - 1) / 1.4), 2.6); if (age > .5 && q < 1.15) h = lerp(h, -dp * .8 * (1 - sstep(.2, 1.15, q)), (age - .5));
      hgt[k] += h; ray[k] = Math.max(ray[k], br * (q < 1 ? .55 + .45 * q : Math.pow(Math.max(0, 1 - (q - 1) / 1.4), 1.4) * (.55 + .45 * Math.abs(Math.sin(an * 5.5 + s) * Math.sin(an * 2.3 - s)))));
    }
  };
  (o.bowls || []).forEach(b => hole(b.x, b.z, b.r, b.d, b.age || .2, .5));
  for (let i = 0; i < 330; i++) { const R = 2.6 * Math.pow(r(), -.62), x = (r() - .5) * 980, z = (r() - .5) * 980, q = r(); if (R > 58) continue; if ((o.pads || []).some(p => Math.hypot(p.x - x, p.z - z) < p.r + R * 1.3)) continue; hole(x, z, R, R * lerp(.36, .20, q), q, q < .2 ? .9 : .15); cr.push([x, z, R]); }
  await W(.62);
  (o.pads || []).forEach(p => { const y = p.y != null ? p.y : H(p.x, p.z), s = p.soft || 16, m = p.r + s; p.y = y; for (let j = Math.max(0, p.z + HALF - m | 0); j <= Math.min(N - 1, p.z + HALF + m | 0); j++) for (let i = Math.max(0, p.x + HALF - m | 0); i <= Math.min(N - 1, p.x + HALF + m | 0); i++) { const k = 1 - sstep(p.r, m, Math.hypot(i - HALF - p.x, j - HALF - p.z)), q = j * N + i; hgt[q] = lerp(hgt[q], y + .05 * n3(i * .3, j * .3), k); ray[q] *= 1 - k * .8; } });
  await W(.7);
  /* the shadow the land throws on itself: walk away from the sun, remember the highest ray */
  const sh = new Float32Array(N * N), L = Math.hypot(SUN.x, SUN.z), dx = SUN.x / L, dz = SUN.z / L, ax = Math.abs(dx) > Math.abs(dz), st = ax ? 1 / Math.abs(dx) : 1 / Math.abs(dz), drop = SUN.y / L * st, top = new Float32Array(N * N), sx = Math.sign(dx), sz = Math.sign(dz);
  for (let a = 0; a < N; a++) {
    const p = (ax ? sx : sz) > 0 ? N - 1 - a : a; for (let b = 0; b < N; b++) {
      const i = ax ? p : b, j = ax ? b : p, k = j * N + i; let pr = -1e9; const ui = i + dx * st, uj = j + dz * st;
      if (ui >= 0 && uj >= 0 && ui <= N - 1 && uj <= N - 1) { if (ax) { const f = Math.floor(uj), t = uj - f, c = Math.round(ui); pr = lerp(top[f * N + c], top[Math.min(N - 1, f + 1) * N + c], t) - drop; } else { const f = Math.floor(ui), t = ui - f, c = Math.round(uj); pr = lerp(top[c * N + f], top[c * N + Math.min(N - 1, f + 1)], t) - drop; } }
      const h = hgt[k]; top[k] = Math.max(h, pr); sh[k] = 1 - sstep(.0, .55, pr - h);
    }
  }
  await W(.8);
  /* normals, light and brightness of the soil go to one half-float picture */
  const hf = new Uint16Array(N * N * 4), fb = new Float32Array(1), ib = new Uint32Array(fb.buffer), half = f => { fb[0] = f; const x = ib[0], s = x >>> 16 & 32768, e = (x >>> 23 & 255) - 112; return e <= 0 ? s : e > 30 ? s | 31743 : s | e << 10 | x >>> 13 & 1023; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, gx = (at(i - 1, j) - at(i + 1, j)) * .5, gz = (at(i, j - 1) - at(i, j + 1)) * .5, l = Math.hypot(gx, 1, gz), c = (at(i - 5, j) + at(i + 5, j) + at(i, j - 5) + at(i, j + 5)) * .25 - hgt[k]; hf[k * 4] = half(gx / l); hf[k * 4 + 1] = half(gz / l); hf[k * 4 + 2] = half(sh[k] + .0001); hf[k * 4 + 3] = half(clamp(.5 + ray[k] * .45 - clamp(c * .10, -.12, .2), .05, 1)); }
  await W(.9);
  const tH = new T.DataTexture(hgt, N, N, T.RedFormat, T.FloatType); tH.needsUpdate = true;
  const tN = new T.DataTexture(hf, N, N, T.RGBAFormat, T.HalfFloatType); tN.magFilter = T.LinearFilter; tN.minFilter = T.LinearMipmapLinearFilter; tN.generateMipmaps = true; tN.anisotropy = 4; tN.needsUpdate = true;
  land.tH = tH; land.tN = tN; land.sh = sh; land.craters = cr; return land;
}
export const land = {};
export const lit = (x, z) => { const i = clamp(x + HALF | 0, 0, N - 1), j = clamp(z + HALF | 0, 0, N - 1); return land.sh[j * N + i]; };

const GRAIN = `
vec2 w=vec2(fb(u*6.,6.,4),fb(u*6.+3.,6.,4))-.5;float h=.5*fb(u*9.+w,9.,6)+.12*fb(u*64.,64.,3);
for(int i=0;i<4;i++){float s=float(i),P=5.*pow(2.,s);vec4 c=vor(u*P+s*3.7,P,.9);float r=.22+.16*h1(c.zw+s*9.1);float q=c.x/r;float on=step(.45,h1(c.zw+s*3.3+.7));h+=on*(.20/pow(1.7,s))*(q<1.?(q*q*1.25-1.):.25*exp(-(q-1.)*4.));}
vec4 p=vor(u*34.,34.,1.);h+=smoothstep(.20,.05,p.x)*step(.80,h1(p.zw+.3))*.22;col=vec4(vec3(clamp(h+.28,0.,1.)),clamp(h*.8+.30,0.,1.));`;

/* the soil, as light treats it; used by the ground and by anything half buried in it */
export function groundMesh(scene) {
  const M = [48, 64, 80][E.q], g1 = bake(GRAIN, 1024, { normal: 9 }), u = { tH: { value: land.tH }, tN: { value: land.tN }, tG: { value: g1.map }, tGn: { value: g1.normalMap }, uC: { value: V() }, uSunD: { value: SUN }, uPw: { value: 0 } };
  const mat = hook(new T.MeshLambertMaterial({ color: '#fff' }), {
    u, vp: `uniform highp sampler2D tH;uniform vec3 uC;varying vec3 vWP;
float hq(vec2 p){vec2 q=clamp(p+${HALF}.,vec2(0.),vec2(${N - 1}.));ivec2 i=ivec2(min(q,vec2(${N - 2}.)));vec2 f=q-vec2(i);return mix(mix(texelFetch(tH,i,0).r,texelFetch(tH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(tH,i+ivec2(0,1),0).r,texelFetch(tH,i+ivec2(1,1),0).r,f.x),f.y);}`,
    n: 'objectNormal=vec3(0.,1.,0.);',
    v: `float cs=position.y;vec2 org=floor(uC.xz/(cs*2.)+.5)*cs*2.;vec2 wp=org+position.xz*cs;vec2 far=abs(position.xz)/${(M / 2).toFixed(1)};float mo=smoothstep(.72,.93,max(far.x,far.y));vec2 od=mod(position.xz,2.);wp-=od*cs*mo;vWP=vec3(wp.x,hq(wp),wp.y);if(max(abs(wp.x),abs(wp.y))>${HALF - 2}.)vWP.y-=60.;transformed=vWP;`,
    fp: `varying vec3 vWP;uniform sampler2D tN,tG,tGn;uniform vec3 uSunD;vec4 gN;float gD;
vec3 dn(vec2 p){vec3 a=texture2D(tGn,p).xyz*2.-1.;return a;}`,
    col: `vec2 guv=(vWP.xz+${HALF}.5)/${N}.;gN=texture2D(tN,guv);gD=length(vWP-cameraPosition);float fa=smoothstep(90.,8.,gD),fb2=smoothstep(420.,40.,gD);
float ga=texture2D(tG,vWP.xz*.21).r,gb=texture2D(tG,vWP.xz*.031+.37).r,gc=texture2D(tG,vWP.xz*.0061+.11).r;
float alb=.115+.17*gN.a+(gb-.5)*.055+(gc-.5)*.05+(ga-.5)*.05*fa;vec3 so=vec3(1.,.965,.915)*alb;
vec3 vd=normalize(cameraPosition-vWP);float ph=acos(clamp(dot(vd,uSunD),-1.,1.));so*=1.+.75*exp(-ph/.16)+.22*exp(-ph/.7);
diffuseColor.rgb=so*mix(.085,1.,clamp(gN.b,0.,1.));`,
    nrm: `{vec3 wn=vec3(gN.r,0.,gN.g);wn.y=sqrt(max(.02,1.-dot(wn.xz,wn.xz)));vec3 a=dn(vWP.xz*.21),b=dn(vWP.xz*.031+.37);wn=normalize(wn+vec3(a.x,0.,a.y)*.85*fa+vec3(b.x,0.,b.y)*.62*fb2);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`
  });
  /* nested squares: every ring is twice as coarse; the outer edge of each melts into the next one, so no cracks show */
  const P = [], I = [], lv = 6; for (let l = 0; l < lv; l++) { const cs = Math.pow(2, l), s = P.length / 3, h = M / 2, hole = l ? M / 4 - 2 : 0; for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) P.push(i - h, cs, j - h); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = i - h, b = j - h; if (l && a >= -hole && a < hole && b >= -hole && b < hole) continue; const q = s + j * (M + 1) + i; I.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(P.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
  const m = new T.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); land.u = u; land.mesh = m; land.grain = g1; return m;
}

/* ------------------------------------------------------------------ the sky */
const RD = Math.PI / 180;
function stars(txt) {
  const b = atob(txt.trim()), n = b.length / 6 | 0, dv = new DataView(new ArrayBuffer(b.length)); for (let i = 0; i < b.length; i++) dv.setUint8(i, b.charCodeAt(i)); const P = [], C = [], S = [], lim = [5.7, 6.4, 7][E.q];
  for (let i = 0; i < n; i++) {
    const o = i * 6, ra = dv.getUint16(o, true) / 180 * RD, de = dv.getInt16(o + 2, true) / 360 * RD, mg = dv.getUint8(o + 4) / 28 - 1.5, bv = clamp((dv.getUint8(o + 5) - 40) / 80, -.4, 2); if (mg > lim) continue;
    P.push(Math.cos(de) * Math.cos(ra), Math.sin(de), -Math.cos(de) * Math.sin(ra)); const t = 46 * (1 / (.92 * bv + 1.7) + 1 / (.92 * bv + .62)), c = x => clamp(x / 255) * .5 + .5; C.push(c(t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -.1332)), c(t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -.0755)), c(t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04)); S.push(Math.pow(10, -.4 * (mg - 1)));
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(S, 1)); return g;
}
const SKYV = 'gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(W,1.);gl_Position.z=gl_Position.w*.99999;';
/* pictures that may come late: the world opens on its own code, then these arrive one by one, the most visible first. On a weak line the
   game used to wait more than a minute for the Earth's clouds. lateGo() starts them; lateDone resolves when all are in. */
const queue = []; let running = 0, open = false, allIn; export const lateDone = new Promise(r => { allIn = r; });
export function late(job) { queue.push(job); if (open) pump(); }
function pump() { while (running < 3 && queue.length) { const j = queue.shift(); running++; Promise.resolve().then(j).catch(e => console.warn('late:', e && e.message)).then(() => { running--; if (!queue.length && !running) allIn(); else pump(); }); } }
export function lateGo() { open = true; pump(); }
const picture = u => new Promise((r, x) => { const i = new Image(); i.onload = () => r(i); i.onerror = x; i.src = u; }), again = async u => { for (let k = 0; ; k++) try { return await picture(u); } catch (e) { if (k > 2) throw new Error('no ' + u.split('/').pop()); await new Promise(r => setTimeout(r, 2500 * (k + 1))); } };
export function lateTex(u, o = {}) {
  const c = document.createElement('canvas'); c.width = c.height = 2; const x = c.getContext('2d'); x.fillStyle = o.fallback || '#000'; x.fillRect(0, 0, 2, 2); const t = new T.CanvasTexture(c); t.anisotropy = 8; if (o.srgb) t.colorSpace = T.SRGBColorSpace; if (o.wrap) t.wrapS = T.RepeatWrapping;
  late(async () => { const i = await again(u); t.dispose(); t.image = i; t.needsUpdate = true; if (o.done) o.done(i); }); return t;
}
export async function makeSky(scene, base) {
  const g = new T.Group(); scene.add(g); const S = '../assets/space/', big = E.q === 2, sky = { g, ex: { value: 1 } };
  const nc = navigator.connection, fast = !(nc && (nc.saveData || nc.downlink < 3)), url = n => new URL(S + n, import.meta.url).href, starFile = async () => { const u = url('stars.b64.txt'); try { const r = await fetch(u); if (r.ok) return await r.text(); } catch (e) { } try { const r = await caches.match(u); return r ? await r.text() : ''; } catch (e) { return ''; } };
  const hi = n => big && fast ? url(n) : '', day = lateTex(url('earth-day-2k.webp'), { fallback: '#1d3d5c' }), milky = lateTex(url('milkyway.webp')); late(async () => { const f = await starFile(); if (f) addStars(f); });
  const night = lateTex(url('earth-night-2k.webp')), mask = lateTex(url('earth-mask.webp')), cloud = lateTex(url('earth-clouds.webp'), { wrap: 1 }); if (hi('x')) late(async () => { for (const [t, n] of [[day, 'earth-day-4k.webp'], [night, 'earth-night-4k.webp']]) { const i = await again(url(n)); t.dispose(); t.image = i; t.needsUpdate = true; } });
  const rot = new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(.62, 2.2, .35)));
  const addStars = f => {
    const m = new T.ShaderMaterial({ uniforms: { uR: { value: rot }, uD: { value: 1 }, uTime: GU.uTime, uX: sky.ex }, vertexShader: `attribute float aS;attribute vec3 color;uniform mat3 uR;uniform float uD;varying vec3 c;void main(){vec3 W=uR*position*900.;${SKYV}float s=pow(aS,.33);gl_PointSize=clamp(1.15+1.7*s,1.3,5.)*uD;c=color*clamp(.16+.95*s,.12,2.6);}`, fragmentShader: 'uniform float uX;varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-r);gl_FragColor=vec4(c*a*a*uX,1.);}', blending: T.AdditiveBlending, depthWrite: false, transparent: true });
    const p = new T.Points(stars(f), m); p.frustumCulled = false; p.renderOrder = -900; g.add(p); sky.star = m;
  };
  const mw = new T.Mesh(new T.SphereGeometry(900, 40, 24), new T.ShaderMaterial({ uniforms: { t: { value: milky }, uR: { value: rot.clone().transpose() }, uX: sky.ex }, vertexShader: `varying vec3 d;void main(){vec3 W=position;d=position;${SKYV}}`, fragmentShader: 'uniform sampler2D t;uniform mat3 uR;uniform float uX;varying vec3 d;void main(){vec3 q=normalize(uR*d);vec2 u=vec2(fract(atan(-q.z,q.x)/6.2831853+1.),.5+asin(clamp(q.y,-1.,1.))/3.1415927);gl_FragColor=vec4(pow(texture2D(t,u).rgb,vec3(2.2))*.16*uX,1.);}', side: T.BackSide, depthWrite: false, blending: T.AdditiveBlending, transparent: true })); mw.frustumCulled = false; mw.renderOrder = -1000; g.add(mw);
  /* the Earth, about eight times as wide as it really looks from there, so its weather can be read */
  const R = 118, D = 860, eu = { dayT: { value: day }, nightT: { value: night }, cloudT: { value: cloud }, maskT: { value: mask }, sunO: { value: V(1, 0, 0) }, camO: { value: V() }, cs: { value: 0 }, li: { value: 1 } };
  const ea = new T.Mesh(new T.SphereGeometry(R, 96, 64), new T.ShaderMaterial({ uniforms: eu, depthWrite: true, vertexShader: 'varying vec3 vN,vP;varying vec2 vUv;void main(){vUv=uv;vN=normal;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.9998;}', fragmentShader: `uniform sampler2D dayT,nightT,cloudT,maskT;uniform vec3 sunO,camO;uniform float cs,li;varying vec3 vN,vP;varying vec2 vUv;vec3 ln(vec3 c){return pow(c,vec3(2.2));}
void main(){vec3 n=normalize(vN),L=normalize(sunO),Vv=normalize(camO-vP);vec3 e=normalize(cross(vec3(0.,1.,0.),n)+1e-5),no=cross(n,e);float h0=texture2D(maskT,vUv).g,hx=texture2D(maskT,vUv+vec2(1./2048.,0.)).g,hy=texture2D(maskT,vUv+vec2(0.,1./1024.)).g;vec3 nb=normalize(n-(e*(hx-h0)+no*(hy-h0))*2.2);
float oc=texture2D(maskT,vUv).r;vec2 cu=vec2(vUv.x+cs,vUv.y);float cl=texture2D(cloudT,cu).r,sh=texture2D(cloudT,cu+vec2(-L.x,L.y)*.0016).r,nl=dot(n,L),dk=smoothstep(-.1,.28,nl);vec3 dy=ln(texture2D(dayT,vUv).rgb)*1.18*(1.-.42*sh*dk);vec3 c=dy*max(dot(nb,L),0.)*smoothstep(-.04,.16,nl);
vec3 Hh=normalize(L+Vv);c+=vec3(1.,.93,.82)*(pow(max(dot(n,Hh),0.),90.)*.5+pow(max(dot(n,Hh),0.),18.)*.08)*oc*(1.-cl)*dk;c=mix(c,vec3(1.)*max(nl*.9+.1,0.),cl*.92*dk);
vec3 ns=texture2D(nightT,vUv).rgb;float nk=1.-smoothstep(-.16,.06,nl),Lc=clamp((ns.r-ns.b*.45-.01)*5.,0.,1.);c+=(vec3(1.,.7,.38)*pow(Lc,1.3)*1.7*li*(1.-cl*.8)+ln(ns)*.06)*nk;
float fr=pow(1.-max(dot(n,Vv),0.),2.4),al=smoothstep(-.15,.4,nl);c=mix(c,mix(vec3(.9,.45,.2),vec3(.3,.56,1.),smoothstep(0.,.3,nl))*al*1.05,fr*.7*al);gl_FragColor=vec4(c*1.25,1.);}` })); ea.renderOrder = -800; ea.frustumCulled = false;
  const at2 = new T.Mesh(new T.SphereGeometry(R * 1.055, 72, 48), new T.ShaderMaterial({ uniforms: { sunO: eu.sunO, camO: eu.camO }, side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec3 vN,vP;void main(){vN=normal;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99985;}', fragmentShader: 'uniform vec3 sunO,camO;varying vec3 vN,vP;void main(){vec3 n=normalize(vN);float nl=dot(n,normalize(sunO)),x=clamp(-dot(n,normalize(camO-vP))/.33,0.,1.);gl_FragColor=vec4(mix(vec3(1.,.5,.22),vec3(.32,.6,1.),smoothstep(-.02,.45,nl))*pow(x,3.2)*smoothstep(-.3,.45,nl)*1.1,1.);}' })); at2.renderOrder = -790; at2.frustumCulled = false;
  const eg = new T.Group(); eg.add(ea, at2); scene.add(eg); ea.rotation.set(.36, -(47 + 90) * RD + .55, 0);
  /* the sun: a small hard disc and the glare of a lens */
  const su = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: { uX: sky.ex }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `varying vec2 q;void main(){q=position.xy*2.;vec3 s=vec3(${SUN.x.toFixed(5)},${SUN.y.toFixed(5)},${SUN.z.toFixed(5)}),x=normalize(cross(vec3(0.,1.,0.),s)),y=cross(s,x);vec3 W=s*900.+(x*position.x+y*position.y)*620.;${SKYV}}`, fragmentShader: 'varying vec2 q;void main(){float r=length(q);float d=smoothstep(.030,.026,r)*26.,g=.020/(r*r*9.+.010)*smoothstep(1.,.2,r),a=atan(q.y,q.x),s=pow(abs(cos(a*3.)),60.)*.05/(r*3.+.12)*smoothstep(.9,.0,r);gl_FragColor=vec4(vec3(1.,.95,.86)*(d+g+s),1.);}' })); su.frustumCulled = false; su.renderOrder = -780; g.add(su);
  const inv = new T.Matrix4(), v3 = V();
  sky.earth = eg; sky.eu = eu; sky.tick = (cam, dt) => { eg.position.copy(cam.position).addScaledVector(EARTH, D); ea.rotation.y += dt * .004; at2.rotation.copy(ea.rotation); eu.cs.value = E.t * .0007; ea.updateMatrixWorld(true); inv.copy(ea.matrixWorld).invert(); eu.sunO.value.copy(SUN).transformDirection(inv); eu.camO.value.copy(v3.copy(cam.position)).applyMatrix4(inv); if (sky.star) sky.star.uniforms.uD.value = Math.max(1, E.h / 900); };
  /* what metal and visors reflect: black sky, sun, grey ground, a blue spot */
  const pm = new T.PMREMGenerator(E.R), es = new T.Scene(); es.add(new T.Mesh(new T.SphereGeometry(10, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { s: { value: SUN }, e: { value: EARTH } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;uniform vec3 s,e;void main(){vec3 r=normalize(d);vec3 c=vec3(.006,.007,.010);float g=smoothstep(.01,-.04,r.y);c=mix(c,vec3(.155,.148,.138)*(.55+.45*smoothstep(-1.,0.,r.y))*(1.+.4*max(0.,-dot(normalize(r.xz+1e-4),normalize(s.xz)))),g);c+=vec3(1.,.95,.86)*38.*smoothstep(.988,.994,dot(r,s));float k=dot(r,e);c+=vec3(.25,.42,.85)*1.1*smoothstep(.988,.992,k);gl_FragColor=vec4(c,1.);}' })));
  sky.env = pm.fromScene(es, .01, .1, 100).texture; return sky;
}
