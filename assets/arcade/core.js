/* entekhab.net · Bitcoin Arcade engine — «هفت بازی، ۲۱ بیت‌کوین»
   Author: Omid Dabbaghchi Mokri · https://entekhab.net/games/
   One small engine shared by the seven games: renderer and film look, sky, fog, light, input (keyboard, mouse, touch,
   gamepad), synthesised sound, screens, five languages and the 21-coin vault.
   No camera, no microphone, no account, no third-party request. The bitcoins here are game points, never real money.
   Progress lives in this browser (localStorage ek_arcade); the site's optional account carries it to other devices. */
import * as T from './three.js';
import { STR } from './strings.js';
export { T };

/* ------------------------------------------------------------------ small maths */
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const TAU = Math.PI * 2;
export const angd = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const col = c => new T.Color(c);
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
/* 2-D gradient noise, about −1…1 */
export function noise2(seed = 1) {
  const r = rng(seed), p = new Uint8Array(512), gx = new Float32Array(256), gy = new Float32Array(256);
  const a = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 0; i < 512; i++) p[i] = a[i & 255];
  for (let i = 0; i < 256; i++) { const t = r() * TAU; gx[i] = Math.cos(t); gy[i] = Math.sin(t); }
  const f = t => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, xi = X & 255, yi = Y & 255;
    const h = (i, j, dx, dy) => { const k = p[p[i & 255] + (j & 255)]; return gx[k] * dx + gy[k] * dy; };
    const fu = f(u), fv = f(v);
    return 1.5 * lerp(lerp(h(xi, yi, u, v), h(xi + 1, yi, u - 1, v), fu), lerp(h(xi, yi + 1, u, v - 1), h(xi + 1, yi + 1, u - 1, v - 1), fu), fv);
  };
}
export const fbm = (n, x, y, o = 4, l = 2.03, g = .5) => { let a = 1, s = 0, t = 0; for (let i = 0; i < o; i++) { s += a * n(x, y); t += a; x = x * l + 17.3; y = y * l - 9.1; a *= g; } return s / t; };

/* ------------------------------------------------------------------ storage (every value is checked on the way in) */
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { } }
};
export const GAMES = ['pass', 'coin', 'chain', 'torch', 'sea', 'node', 'tower'];
const WK = 'ek_arcade';
export const wallet = {
  all() {
    let o = {}; try { o = JSON.parse(store.get(WK) || '{}'); } catch (e) { }
    const out = {};
    GAMES.forEach(g => {
      const x = o && typeof o === 'object' && o[g] && typeof o[g] === 'object' ? o[g] : {};
      const n = (v, m) => { v = +v; return isFinite(v) && v > 0 ? Math.min(v, m) : 0; };
      out[g] = { g1: x.g1 ? 1 : 0, g2: x.g2 ? 1 : 0, g3: x.g3 ? 1 : 0, best: n(x.best, 1e9), time: n(x.time, 1e6), n: n(x.n, 1e6) | 0, x: (x.x && typeof x.x === 'object') ? x.x : {} };
    });
    return out;
  },
  game(g) { return this.all()[g]; },
  save(g, v) { const o = this.all(); o[g] = v; store.set(WK, JSON.stringify(o)); },
  total() { const o = this.all(); return GAMES.reduce((s, g) => s + o[g].g1 + o[g].g2 + o[g].g3, 0); }
};

/* ------------------------------------------------------------------ language */
export const LANGS = [['ckb', 'کوردی'], ['kmr', 'Kurmancî'], ['fa', 'فارسی'], ['ar', 'العربية'], ['en', 'English']];
const RTL = { fa: 1, ckb: 1, ar: 1 };
export const L = { code: 'fa', rtl: true, s: {} };
let GAME_STR = null;
function readLang() {
  let q = null; try { q = new URLSearchParams(location.search).get('lang'); } catch (e) { }
  if (q && LANGS.some(l => l[0] === q)) return q;
  if (store.get('ek_ar') === '1') return 'ar';
  const w = store.get('ek_l'); if (w === 'kmr') return 'kmr'; if (w) return 'en';
  const c = store.get('ck_lang'); return c === 'ckb' || c === 'en' ? c : 'fa';
}
export function setLang(c, keep) {
  L.code = c; L.rtl = !!RTL[c]; L.s = Object.assign({}, STR.en, STR[c], GAME_STR ? GAME_STR.en : null, GAME_STR ? GAME_STR[c] : null);
  const h = document.documentElement; h.lang = c === 'kmr' ? 'ku' : c; h.dir = L.rtl ? 'rtl' : 'ltr';
  if (keep) {   /* the site's own keys, so the rest of the site follows */
    store.set('ek_ar', c === 'ar' ? '1' : null); store.set('ek_l', c === 'kmr' ? 'kmr' : null);
    store.set('ck_lang', c === 'fa' || c === 'ckb' ? c : 'en');
  }
}
export const tr = (k, ...a) => { let s = L.s[k]; if (s == null) s = k; a.forEach((v, i) => { s = s.split('{' + (i + 1) + '}').join(v); }); return s; };
const DG = { fa: '۰۱۲۳۴۵۶۷۸۹', ckb: '٠١٢٣٤٥٦٧٨٩', ar: '٠١٢٣٤٥٦٧٨٩' };
const loc = s => { const g = DG[L.code]; return g ? s.replace(/[0-9]/g, c => g[c]).replace(/,/g, '٬').replace(/\./g, '٫') : s; };
export const num = (n, d = 0) => loc((+n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
export const mmss = t => { t = Math.max(0, t); const m = t / 60 | 0, s = t - m * 60; return loc(m + ':' + (s < 10 ? '0' : '') + s.toFixed(1)).replace('٫', '.'); };
/* n = satoshis of the run */
export const btc = n => loc((n / 1e8).toFixed(8).replace(/0{1,4}$/, ''));

/* ------------------------------------------------------------------ quality */
export const TOUCH = (typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches) || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer:fine)').matches);
export const CALM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const PRE = [
  { name: 'low', dpr: TOUCH ? 1.25 : 1, msaa: 0, shadow: 1024, bloom: 4, ao: false, veg: .5, far: .75, clouds: 3 },
  { name: 'mid', dpr: TOUCH ? 1.6 : 1.35, msaa: 4, shadow: 2048, bloom: 5, ao: false, veg: .8, far: 1, clouds: 4 },
  { name: 'high', dpr: 2, msaa: 4, shadow: 2048, bloom: 6, ao: true, veg: 1, far: 1, clouds: 5 }
];
function pickQuality(gl) {
  const s = store.get('arc_q'); if (s === '0' || s === '1' || s === '2') return +s;
  let g = ''; try { const x = gl.getExtension('WEBGL_debug_renderer_info'); g = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch (e) { }
  if (/swiftshader|llvmpipe|basic render|software/i.test(g)) return 0;
  const mem = navigator.deviceMemory || 4, cpu = navigator.hardwareConcurrency || 4;
  if (TOUCH) return /apple gpu/i.test(g) || (mem >= 6 && cpu >= 8) ? 1 : 0;
  if (/intel/i.test(g) && !/arc/i.test(g)) return mem >= 8 ? 1 : 0;
  return 2;
}

/* ------------------------------------------------------------------ fog: distance + ground mist, warmed toward the sun */
export const GU = { uTime: { value: 0 }, uFSun: { value: V(0, 1, 0) }, uFSunC: { value: col('#ffb060') }, uFH: { value: new T.Vector4(.03, 0, 0, 1) }, uFP: { value: new T.Vector2(6, .8) }, uWind: { value: new T.Vector3(1, .3, 1) } };
const C = T.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\nvFogV=mvPosition.xyz;\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor;varying vec3 vFogV;uniform float fogDensity;uniform vec3 uFSun,uFSunC;uniform vec4 uFH;uniform vec2 uFP;
vec3 arcFog(vec3 c,vec3 v){float d=length(v);vec3 w=normalize((vec4(v,0.)*viewMatrix).xyz);
float od=fogDensity*d,k=uFH.x,s=w.y*k,b=uFH.z*exp(-clamp((cameraPosition.y-uFH.y)*k,-4.,30.));
od+=max(b*(abs(s)>1e-4?(1.-exp(-clamp(s*d,-8.,40.)))/s:d),0.);
float f=min(1.-exp(-od),uFH.w);vec3 fc=mix(fogColor,uFSunC,pow(max(dot(w,uFSun),0.),uFP.x)*uFP.y);return mix(c,fc,f);}
#endif`;
C.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb=arcFog(gl_FragColor.rgb,vFogV);\n#endif';
/* a mirror-like highlight must not overflow the half-float picture: at its edge the average would turn into a black ring */
C.opaque_fragment = C.opaque_fragment.replace('vec4( outgoingLight', 'vec4( min( outgoingLight, vec3( 14. ) )');
const baseHook = function (s) { Object.assign(s.uniforms, GU); };
Object.getPrototypeOf(T.MeshBasicMaterial.prototype).onBeforeCompile = baseHook;
/* add shader code to a stock material: {u, vp, v, n, fp, map, rough, em, out} */
let hookN = 0;
export function hook(m, h) {
  const id = 'h' + (++hookN);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, GU, h.u || {});
    const R = (w, a, b) => { if (b) s[w] = s[w].replace('#include <' + a + '>', b); };
    R('vertexShader', 'common', '#include <common>\n' + (h.vp || ''));
    if (h.n) R('vertexShader', 'beginnormal_vertex', '#include <beginnormal_vertex>\n' + h.n);
    if (h.v) R('vertexShader', 'begin_vertex', '#include <begin_vertex>\n' + h.v);
    if (h.w) R('vertexShader', 'project_vertex', h.w + '\n#include <project_vertex>');
    R('fragmentShader', 'common', '#include <common>\n' + (h.fp || ''));
    if (h.map) R('fragmentShader', 'map_fragment', '#include <map_fragment>\n' + h.map);
    if (h.col) R('fragmentShader', 'color_fragment', '#include <color_fragment>\n' + h.col);
    if (h.rough) R('fragmentShader', 'roughnessmap_fragment', '#include <roughnessmap_fragment>\n' + h.rough);
    if (h.metal) R('fragmentShader', 'metalnessmap_fragment', '#include <metalnessmap_fragment>\n' + h.metal);
    if (h.nrm) R('fragmentShader', 'normal_fragment_maps', '#include <normal_fragment_maps>\n' + h.nrm);
    if (h.em) R('fragmentShader', 'emissivemap_fragment', '#include <emissivemap_fragment>\n' + h.em);
    if (h.out) R('fragmentShader', 'opaque_fragment', h.out + '\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => id;
  return m;
}

/* ------------------------------------------------------------------ GPU helpers: full-screen passes and baked textures */
const VS = 'precision highp float;in vec3 position;out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const fsGeo = new T.BufferGeometry(); fsGeo.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const fsScene = new T.Scene(), fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsMesh = new T.Mesh(fsGeo); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
export function pass(frag, u, o) {
  return new T.RawShaderMaterial(Object.assign({ glslVersion: '300 es', vertexShader: VS, fragmentShader: 'precision highp float;precision highp int;in vec2 v;out vec4 o;\n' + frag, uniforms: u || {}, depthTest: false, depthWrite: false, fog: false }, o || {}));
}
function draw(R, m, rt) { fsMesh.material = m; R.setRenderTarget(rt); R.render(fsScene, fsCam); }
/* for games that keep their own off-screen pictures (the sea's foam map) */
export const gpu = { draw(m, rt) { draw(R, m, rt); R.setRenderTarget(null); }, over(sc, cam, rt) { const a = R.autoClear; R.autoClear = false; R.setRenderTarget(rt); R.render(sc, cam); R.setRenderTarget(null); R.autoClear = a; } };
/* tiling noise for baked textures: every function takes the period, so the picture repeats without a seam */
export const GLN = `
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*1.0137);}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 h3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float vn(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
#define H(a) h1(mod(i+a,P)+.5)
return mix(mix(H(vec2(0,0)),H(vec2(1,0)),f.x),mix(H(vec2(0,1)),H(vec2(1,1)),f.x),f.y);}
float fb(vec2 p,float P,int n){float a=.5,s=0.,t=0.;for(int i=0;i<n;i++){s+=a*vn(p,P);t+=a;p*=2.;P*=2.;a*=.5;}return s/t;}
float rdg(vec2 p,float P,int n){float a=.5,s=0.,t=0.;for(int i=0;i<n;i++){s+=a*(1.-abs(vn(p,P)*2.-1.));t+=a;p*=2.;P*=2.;a*=.5;}return s/t;}
vec4 vor(vec2 p,float P,float j){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,P);vec2 r=g+.5+(h2(c+.5)-.5)*j-f;float d=dot(r,r);if(d<a){b=a;a=d;id=c;}else if(d<b)b=d;}return vec4(sqrt(a),sqrt(b),id);}
`;

/* ------------------------------------------------------------------ the engine */
export const E = { state: 'load', ts: 1, t: 0, dt: 0, q: 0, Q: PRE[0], w: 1, h: 1, scale: 1, shake: 0, test: false };

const F_DOWN = `uniform sampler2D a;uniform vec2 px;uniform float th;
/* one broken pixel (not a number) must not spread through the glow */
vec3 ok(vec3 c){return vec3(c.r>=0.?min(c.r,60.):0.,c.g>=0.?min(c.g,60.):0.,c.b>=0.?min(c.b,60.):0.);}
void main(){
vec3 s=ok(texture(a,v).rgb)*.125,t;
#define S(x,y) ok(texture(a,v+px*vec2(x,y)).rgb)
s+=(S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.))*.125;s+=(S(-2.,0.)+S(2.,0.)+S(0.,-2.)+S(0.,2.))*.0625;s+=(S(-2.,-2.)+S(2.,-2.)+S(-2.,2.)+S(2.,2.))*.03125;
if(th>0.){s=min(s,vec3(24.));float l=max(s.r,max(s.g,s.b));float k=max(l-th,0.);k=max(k*k/(4.*th*.5+1e-4+k),l-th*1.35);s*=clamp(k/max(l,1e-4),0.,1.);}
o=vec4(max(s,0.),1.);}`;
const F_UP = `uniform sampler2D a;uniform vec2 px;uniform float k;void main(){vec3 s=texture(a,v).rgb*4.;
#define S(x,y) texture(a,v+px*vec2(x,y)).rgb
s+=(S(-1.,0.)+S(1.,0.)+S(0.,-1.)+S(0.,1.))*2.+S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.);o=vec4(s/16.*k,1.);}`;
const F_AO = `uniform sampler2D d;uniform vec4 pr;uniform vec2 px,nf;uniform float rad,inten,sd;
float lz(float z){return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}
vec3 P(vec2 u){float z=lz(texture(d,u).r);return vec3((u*2.-1.)*pr.xy*z,z);}
void main(){vec3 p=P(v);if(p.z>nf.y*.5||p.z>160.){o=vec4(1.,p.z,0.,1.);return;}
vec3 r=P(v+vec2(px.x,0.))-p,l=p-P(v-vec2(px.x,0.)),u=P(v+vec2(0.,px.y))-p,b=p-P(v-vec2(0.,px.y));
vec3 dx=abs(r.z)<abs(l.z)?r:l,dy=abs(u.z)<abs(b.z)?u:b;vec3 n=normalize(cross(dx,dy));if(n.z>0.)n=-n;
float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,s=0.;float R=rad*(1.+p.z*.012);vec2 sc=R/(pr.xy*p.z)*.5;sc=min(sc,vec2(.18));
for(int i=0;i<10;i++){float f=(float(i)+.5)/10.;float g=a+float(i)*2.399963;vec2 q=v+vec2(cos(g),sin(g))*sqrt(f)*sc;vec3 w=P(q)-p;float dd=dot(w,w);float x=max(dot(w,n)-.02-p.z*.0012,0.);s+=x/(dd+.05*R*R)*smoothstep(R*R*1.6,R*R*.3,dd)*R;}
o=vec4(clamp(1.-s*inten/10.,0.,1.),p.z,0.,1.);}`;
const F_AOB = `uniform sampler2D a;uniform vec2 px;void main(){vec2 c=texture(a,v).rg;float s=c.r,w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 q=texture(a,v+px*float(i)).rg;float k=exp(-abs(q.g-c.g)/(c.g*.02+.05))*(1.-abs(float(i))*.18);s+=q.r*k;w+=k;}o=vec4(s/w,c.g,0.,1.);}`;
const F_OUT = `uniform sampler2D a,b,ao;uniform float bk,ex,vg,gr,ca,bl,t,sat,con,ak,fade;uniform vec3 lift,gain,flash,fc;uniform vec3 sun;uniform vec2 px;uniform float fx;
vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;vec3 x=c*(c+.0245786)-.000090537,y=c*(.983729*c+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(x/y),0.,1.);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 u=v,c=v-.5;vec3 s;float r2=dot(c,c);
if(bl>.001){vec3 q=vec3(0.);float j=h(gl_FragCoord.xy+t)*.5+.5;float m=smoothstep(.02,.34,r2);for(int i=0;i<8;i++){float f=(float(i)+j)/8.*bl*m;vec2 w=u-c*f;q+=vec3(texture(a,w-c*ca*r2).r,texture(a,w).g,texture(a,w+c*ca*r2).b);}s=q/8.;}
else if(ca>.0001)s=vec3(texture(a,u-c*ca*r2).r,texture(a,u).g,texture(a,u+c*ca*r2).b);
else s=texture(a,u).rgb;
if(fx>.5){float l0=dot(s,vec3(.3,.6,.1));vec3 A=texture(a,u+vec2(px.x,0.)*.75).rgb,B=texture(a,u-vec2(px.x,0.)*.75).rgb,D=texture(a,u+vec2(0.,px.y)*.75).rgb,G=texture(a,u-vec2(0.,px.y)*.75).rgb;vec3 mn=min(min(A,B),min(D,G)),mx=max(max(A,B),max(D,G));float e=dot(mx-mn,vec3(.3,.6,.1))/(dot(mx,vec3(.3,.6,.1))+.05);s=mix(s,(A+B+D+G+s)/5.,smoothstep(.15,.6,e)*.75);}
if(ak>0.)s*=mix(1.,texture(ao,u).r,ak);
vec3 bb=texture(b,u).rgb;s+=bb*bk;
if(sun.z>.001){vec2 d=(u-sun.xy)*.9;float w=1.,W=0.;vec3 g=vec3(0.);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));for(int i=0;i<20;i++){vec2 q=u-d*(float(i)+j)/20.;g+=min(textureLod(b,q,0.).rgb,vec3(3.))*w;W+=w;w*=.94;}s+=g/W*sun.z;}
s*=ex;s*=1.-vg*smoothstep(.08,.62,r2*1.5);s=aces(s);
s=pow(max(s,0.),vec3(1./2.2));s=(s-.5)*con+.5;s=s*gain+lift*(1.-s);float l=dot(s,vec3(.299,.587,.114));s=mix(vec3(l),s,sat);
s+=flash;s=mix(s,fc,fade);s+=(h(gl_FragCoord.xy+fract(t)*61.7)-.5)*gr*(1.1-l);o=vec4(clamp(s,0.,1.),1.);}`;

export const post = { bloom: .55, th: 1.1, exp: 1, vig: .55, grain: .035, ca: .006, blur: 0, sat: 1.06, con: 1.04, ao: .9, aoR: 1.1, aoI: 1.35, fade: 0, fadeC: col('#000'), lift: V(0, 0, 0), gain: V(1, 1, 1), flash: V(0, 0, 0), rays: 0, sun: null };

let R, canvas, rt, dn = [], mDown, mUp, mAO, mAOB, mOut, aoA, aoB, nBloom = 5;
function mkRT(w, h, o) { return new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), Object.assign({ type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }, o || {})); }
function resize(force) {
  const q = E.Q, w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  let d = Math.min(devicePixelRatio || 1, q.dpr) * E.scale; const mx = E.q === 2 ? 2.4e6 : E.q === 1 ? 1.7e6 : 1.0e6; if (w * h * d * d > mx) d = Math.sqrt(mx / (w * h));
  const W = Math.max(2, Math.round(w * d)), H = Math.max(2, Math.round(h * d));
  if (!force && W === E.w && H === E.h) return;
  E.w = W; E.h = H; R.setPixelRatio(1); R.setSize(W, H, false);
  if (rt) { rt.dispose(); rt.depthTexture && rt.depthTexture.dispose(); dn.forEach(x => x.dispose()); aoA && aoA.dispose(); aoB && aoB.dispose(); }
  const dt = q.ao ? new T.DepthTexture(W, H, T.UnsignedIntType) : null;
  rt = mkRT(W, H, { depthBuffer: true, samples: q.msaa, depthTexture: dt }); if (!dt) rt.resolveDepthBuffer = false;
  dn = []; nBloom = q.bloom; let a = W, b = H; for (let i = 0; i < nBloom; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); dn.push(mkRT(a, b)); }
  if (q.ao) { aoA = mkRT(W >> 1, H >> 1); aoB = mkRT(W >> 1, H >> 1); } else aoA = aoB = null;
  if (E.cam) { E.cam.aspect = w / h; E.cam.updateProjectionMatrix(); }
  E.aspect = w / h; if (E.onresize) E.onresize();
}
const sunV = V();
export function render(scene, cam) {
  R.info.reset();
  cam.updateMatrixWorld();
  R.setRenderTarget(rt); R.clear(); R.render(scene, cam);
  const q = E.Q;
  if (q.ao && post.ao > 0) {
    const u = mAO.uniforms; u.d.value = rt.depthTexture; const ty = Math.tan(cam.fov * Math.PI / 360); u.pr.value.set(ty * cam.aspect, ty, 0, 0); u.px.value.set(1 / rt.width, 1 / rt.height); u.nf.value.set(cam.near, cam.far); u.rad.value = post.aoR; u.inten.value = post.aoI;
    draw(R, mAO, aoA); mAOB.uniforms.a.value = aoA.texture; mAOB.uniforms.px.value.set(1 / aoA.width, 0); draw(R, mAOB, aoB); mAOB.uniforms.a.value = aoB.texture; mAOB.uniforms.px.value.set(0, 1 / aoA.height); draw(R, mAOB, aoA);
  }
  let src = rt;
  for (let i = 0; i < nBloom; i++) { const u = mDown.uniforms; u.a.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.th.value = i ? 0 : post.th; draw(R, mDown, dn[i]); src = dn[i]; }
  R.autoClear = false;
  for (let i = nBloom - 1; i > 0; i--) { const u = mUp.uniforms; u.a.value = dn[i].texture; u.px.value.set(1 / dn[i].width, 1 / dn[i].height); u.k.value = .82; draw(R, mUp, dn[i - 1]); }
  R.autoClear = true;
  const u = mOut.uniforms; u.a.value = rt.texture; u.b.value = dn[0].texture; u.ao.value = aoA ? aoA.texture : null; u.ak.value = q.ao ? post.ao : 0;
  u.bk.value = post.bloom; u.ex.value = post.exp; u.vg.value = post.vig; u.gr.value = post.grain; u.ca.value = CALM ? 0 : post.ca; u.bl.value = CALM ? 0 : post.blur; u.t.value = E.t % 100; u.sat.value = post.sat; u.con.value = post.con; u.fade.value = post.fade; u.fc.value.copy(post.fadeC); u.lift.value.copy(post.lift); u.gain.value.copy(post.gain); u.flash.value.copy(post.flash); u.px.value.set(1 / rt.width, 1 / rt.height); u.fx.value = q.msaa ? 0 : 1;
  let z = 0; if (post.rays > 0 && post.sun && E.q > 0) { sunV.copy(post.sun).multiplyScalar(500).add(cam.position).project(cam); const e = Math.max(Math.abs(sunV.x), Math.abs(sunV.y)); if (sunV.z < 1 && e < 1.5) z = post.rays * (1 - sstep(.7, 1.5, e)); u.sun.value.set(sunV.x * .5 + .5, sunV.y * .5 + .5, z); } else u.sun.value.z = 0;
  draw(R, mOut, null);
}
/* a tiling texture painted on the GPU: body = GLSL giving `vec4 col` (sRGB look, a = height 0…1) and `float ro` */
export function bake(body, size = 512, o = {}) {
  const rtA = new T.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 8 });
  const m = pass(GLN + 'void main(){vec2 u=v;vec4 col=vec4(.5);float ro=.8;\n' + body + '\no=col;}');
  draw(R, m, rtA); m.dispose();
  const out = { map: rtA.texture }; rtA.texture.colorSpace = T.NoColorSpace;
  if (o.normal !== 0) {
    const rtN = new T.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 8 });
    const n = pass(`uniform sampler2D a;void main(){float e=1./${size}.;float l=texture(a,v-vec2(e,0.)).a,r=texture(a,v+vec2(e,0.)).a,d=texture(a,v-vec2(0.,e)).a,t=texture(a,v+vec2(0.,e)).a;vec3 n=normalize(vec3((l-r)*${(o.normal || 4).toFixed(2)},(d-t)*${(o.normal || 4).toFixed(2)},1.));o=vec4(n*.5+.5,texture(a,v).a);}`, { a: { value: rtA.texture } });
    draw(R, n, rtN); n.dispose(); out.normalMap = rtN.texture;
  }
  R.setRenderTarget(null);
  return out;
}

/* ------------------------------------------------------------------ sky dome, also the source of the ambient light */
const F_SKY = `varying vec3 d;uniform vec3 zen,hor,gnd,sunD,sunC,clL,clD;uniform vec4 k;uniform vec4 cl;uniform float star,uTime;uniform vec4 rg;uniform vec3 rgC,rgS;
${GLN}
float cn(vec2 p){float a=.5,s=0.;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<OCT;i++){s+=a*vn(p,1024.);p=m*p+3.1;a*=.5;}return s;}
void main(){vec3 r=normalize(d);float h=r.y,u=max(h,0.);vec3 c=mix(hor,zen,1.-exp(-u*k.x));float mu=max(dot(r,sunD),0.);
c+=sunC*(pow(mu,k.y)*k.z+pow(mu,k.y*14.)*k.z*1.6);
#ifdef STARS
if(star>0.&&h>0.){vec3 a=abs(r);vec2 q=a.y>a.x&&a.y>a.z?r.xz/a.y:a.x>a.z?r.yz/a.x+7.:r.xy/a.z+13.;vec2 g=q*70.,i=floor(g);vec3 e=h3(i);vec2 f=fract(g)-.5-(e.xy-.5)*.7;float s=step(.86,e.z)*smoothstep(.09,.0,length(f))*(.35+3.*pow(fract(e.z*57.),6.));c+=s*star*mix(vec3(.75,.85,1.),vec3(1.,.8,.6),fract(e.x*9.))*smoothstep(0.,.25,h)*(.75+.25*sin(uTime*2.+e.y*40.));
float mw=vn(r.xz*3.+r.y*2.,64.)*exp(-pow(dot(r,normalize(vec3(.6,.35,-.7)))*3.2,2.));c+=mw*star*vec3(.05,.055,.08);}
#endif
float sd=smoothstep(k.w,k.w+(1.-k.w)*.25,mu);c+=sunC*sd*DISC;
#ifdef CLOUDS
if(cl.x>0.&&h>.005){vec2 p=r.xz/(h+.12)*cl.y+vec2(uTime*.006,uTime*.002);float n=cn(p+cn(p*.6)*.7);float cv=smoothstep(1.-cl.x,1.-cl.x+cl.z,n);float n2=cn(p+sunD.xz*.22+cn(p*.6)*.7);float li=clamp((n-n2)*3.2+.45,0.,1.);
vec3 cc=mix(clD,clL,li);cc+=sunC*pow(mu,8.)*(1.-cv)*.6;cv*=smoothstep(.0,.16,h)*cl.w;c=mix(c,cc,cv);}
#endif
#ifdef RIDGE
float az=atan(r.x,-r.z)*.1591549+.5;for(int i=2;i>=0;i--){float fi=float(i),f=floor(rg.z*(1.+fi*.55));float n=rdg(vec2(az*f,fi*3.7+.4),f,6);float H=rg.x+fi*rg.w+n*n*rg.y*(1.-fi*.12);float m=smoothstep(H+.0016,H-.0016,h);if(m>0.){float q=rdg(vec2(az*f*3.+h*9.,h*34.+fi*5.),f*3.,5),z=.18+fi*.24;float si=smoothstep(.42,.62,q+(h-H)*2.2+.1);vec3 mc=mix(rgC,rgS*(.55+.75*smoothstep(.35,.8,rdg(vec2(az*f*2.+.13+h*7.,h*21.+fi),f*2.,4))),si);mc=mix(mc,hor+sunC*pow(mu,k.y)*k.z,clamp(z+smoothstep(H,rg.x-.05,h)*.5,0.,.96));c=mix(c,mc,m);}}
#endif
c=mix(c,gnd,smoothstep(.0,-.12,h));gl_FragColor=vec4(c,1.);}`;
export function makeSky(o) {
  const u = { zen: { value: col(o.zen) }, hor: { value: col(o.hor) }, gnd: { value: col(o.gnd || o.hor) }, sunD: { value: o.sun.clone().normalize() }, sunC: { value: col(o.sunC || '#ffd0a0').multiplyScalar(o.sunI == null ? 1 : o.sunI) }, clL: { value: col(o.clL || '#fff') }, clD: { value: col(o.clD || '#8a90a0') },
    k: { value: new T.Vector4(o.fall || 3.2, o.glow || 8, o.glowI == null ? .35 : o.glowI, o.disc || .9994) }, cl: { value: new T.Vector4(o.clouds || 0, o.clS || 1.1, o.clE || .3, o.clA == null ? .9 : o.clA) }, star: { value: o.stars || 0 }, uTime: GU.uTime, rg: { value: new T.Vector4(...(o.ridge || [0, .1, 9, .02])) }, rgC: { value: col(o.ridgeC || '#39434f') }, rgS: { value: col(o.ridgeS || '#dfe8f4') } };
  const def = env => (env ? '#define OCT 3\n#define DISC 0.\n#define CLOUDS\n' : `#define OCT ${E.Q.clouds}\n#define DISC ${(o.discI == null ? 6 : o.discI).toFixed(1)}\n` + (o.clouds ? '#define CLOUDS\n' : '') + (o.ridge ? '#define RIDGE\n' : '') + (o.stars != null ? '#define STARS\n' : ''));
  const vs = 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}';
  const mk = env => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: def(env) + F_SKY, uniforms: u, side: T.BackSide, depthWrite: false, fog: false });
  const m = new T.Mesh(new T.SphereGeometry(1, 32, 20), mk(false)); m.frustumCulled = false; m.renderOrder = -1000; m.matrixAutoUpdate = false;
  const pm = new T.PMREMGenerator(R), es = new T.Scene(), em = new T.Mesh(new T.SphereGeometry(10, 32, 20), new T.ShaderMaterial({ vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: def(true) + F_SKY, uniforms: u, side: T.BackSide, depthWrite: false })); es.add(em);
  let env = null;
  return { mesh: m, u, env() { const r = pm.fromScene(es, 0.02, .1, 100); if (env) env.dispose(); env = r; return r.texture; } };
}
/* sun light whose shadow box follows the player, snapped to whole shadow texels so edges don't crawl */
export function makeSun(scene, dir, color, inten, size = 60, depth = 260) {
  const l = new T.DirectionalLight(color, inten), s = E.Q.shadow; l.castShadow = true; l.shadow.mapSize.set(s, s);
  const c = l.shadow.camera; c.left = c.bottom = -size; c.right = c.top = size; c.near = 1; c.far = depth; l.shadow.bias = -.0004; l.shadow.normalBias = size / s * 2.2; l.shadow.radius = 2.2;
  scene.add(l, l.target); const d = dir.clone().normalize(), z = d, x = new T.Vector3().crossVectors(V(0, 1, 0), z).normalize(), y = new T.Vector3().crossVectors(z, x), tx = size * 2 / s;
  l.follow = p => { const a = Math.round(p.dot(x) / tx) * tx, b = Math.round(p.dot(y) / tx) * tx, k = p.dot(z); l.target.position.set(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, k); l.position.copy(l.target.position).addScaledVector(d, depth * .5); l.target.updateMatrixWorld(); l.updateMatrixWorld(); };
  l.setDir = v => { d.copy(v).normalize(); x.crossVectors(V(0, 1, 0), z).normalize(); y.crossVectors(z, x); };
  return l;
}

/* ------------------------------------------------------------------ input */
export const inp = { down: {}, edge: {}, mx: 0, my: 0, ax: 0, ay: 0, stick: { x: 0, y: 0, on: false }, lookOn: false, sens: 1, locked: false, btn: {}, gp: null };
const map = {};      /* action → key codes */
export function bind(m) { Object.keys(m).forEach(k => { map[k] = [].concat(m[k]); }); }
export const on = a => !!(inp.btn[a] || (map[a] && map[a].some(c => inp.down[c])) || (inp.gpA && inp.gpA[a]));
export const hit = a => { const e = inp.edge[a]; inp.edge[a] = false; return !!e; };
function press(code) { Object.keys(map).forEach(a => { if (map[a].includes(code)) inp.edge[a] = true; }); }
let gpMap = {}; export const gamepad = m => { gpMap = m; };
function pollPad() {
  const ps = navigator.getGamepads ? navigator.getGamepads() : []; let g = null; for (const p of ps) if (p && p.connected && p.mapping === 'standard') { g = p; break; }
  inp.gpA = null; if (!g) return; const dz = v => Math.abs(v) < .16 ? 0 : v;
  const o = inp.gpOld || {}, A = {}; Object.keys(gpMap).forEach(a => { const b = [].concat(gpMap[a]); A[a] = b.some(i => g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > .4)); if (A[a] && !o[a]) inp.edge[a] = true; });
  const st = g.buttons[9] && g.buttons[9].pressed; if (st && !o._s) { if (E.state === 'play') pause(); else if (E.state === 'pause') resume(); else if (E.state === 'menu' || E.state === 'end') { const b = document.querySelector('.a-main'); b && b.click(); } } A._s = st;
  inp.gpA = A; inp.gpOld = A; inp.gp = { x: dz(g.axes[0]), y: dz(g.axes[1]), lx: dz(g.axes[2]), ly: dz(g.axes[3]) };
}
/* −1…1 from keys, touch stick and gamepad together */
export function axis(neg, pos, which) { let v = (on(pos) ? 1 : 0) - (on(neg) ? 1 : 0); const s = which === 'y' ? inp.stick.y : inp.stick.x; if (inp.stick.on) v += s; if (inp.gpA && inp.gp) v += which === 'y' ? inp.gp.y : inp.gp.x; return clamp(v, -1, 1); }
export function takeLook(dt) { let x = inp.mx, y = inp.my; inp.mx = inp.my = 0; if (inp.gpA && inp.gp) { x += inp.gp.lx * Math.abs(inp.gp.lx) * 900 * dt; y += inp.gp.ly * Math.abs(inp.gp.ly) * 620 * dt; } return [x * inp.sens, y * inp.sens]; }
let wantLock = false;
export function lockPointer(v) { wantLock = v; if (v && !TOUCH && canvas.requestPointerLock && !E.test) { try { const p = canvas.requestPointerLock(); p && p.catch && p.catch(() => { }); } catch (e) { } } else if (!v && document.pointerLockElement) document.exitPointerLock(); }
function wireInput() {
  addEventListener('keydown', e => {
    if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (E.state === 'play') pause(); else if (E.state === 'pause' && !e.repeat) resume(); return; }
    if (E.state === 'play') { if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); if (!e.repeat) { inp.down[e.code] = true; press(e.code); } }
    else if ((e.code === 'Enter' || e.code === 'Space') && !/^(BUTTON|A)$/.test((e.target && e.target.tagName) || '')) { const b = document.querySelector('.a-main'); if (b && b.offsetParent) { e.preventDefault(); b.click(); } }
  });
  addEventListener('keyup', e => { inp.down[e.code] = false; });
  addEventListener('blur', () => { inp.down = {}; inp.btn = {}; if (E.state === 'play' && !E.test) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && E.state === 'play') pause(); });
  document.addEventListener('pointerlockchange', () => { inp.locked = document.pointerLockElement === canvas; if (!inp.locked && wantLock && E.state === 'play' && !TOUCH && !E.test) pause(); });
  addEventListener('contextmenu', e => { if (E.state === 'play') e.preventDefault(); });
  canvas.addEventListener('mousedown', e => { if (E.state !== 'play' || TOUCH) return; const c = 'Mouse' + e.button; if (wantLock && !inp.locked) lockPointer(true); inp.down[c] = true; press(c); });
  addEventListener('mouseup', e => { inp.down['Mouse' + e.button] = false; });
  addEventListener('mousemove', e => { inp.px = e.clientX; inp.py = e.clientY; if (E.state !== 'play') return; if (inp.locked || (inp.lookOn && (e.buttons & 1) && !TOUCH)) { inp.mx += clamp(e.movementX, -200, 200); inp.my += clamp(e.movementY, -200, 200); } });
  addEventListener('wheel', e => { inp.wheel = (inp.wheel || 0) + Math.sign(e.deltaY); }, { passive: true });
}
/* touch controls: {stick:'xy'|'x', look:true, buttons:[[action, icon, class]]} */
export function touchUI(o) {
  if (!TOUCH && !E.forceTouch) return; const root = $('#a-touch'); root.innerHTML = '';
  const cap = (el, f) => { const ids = new Set(); el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) { } ids.add(e.pointerId); f('d', e); }); el.addEventListener('pointermove', e => { if (ids.has(e.pointerId)) f('m', e); }); const up = e => { if (ids.delete(e.pointerId)) f('u', e); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); };
  if (o.look) { const l = mk('div', 'a-look', root); let x = 0, y = 0, id = null; cap(l, (k, e) => { if (k === 'd' && id === null) { id = e.pointerId; x = e.clientX; y = e.clientY; } else if (e.pointerId !== id) return; else if (k === 'm') { inp.mx += (e.clientX - x) * 1.9; inp.my += (e.clientY - y) * 1.9; x = e.clientX; y = e.clientY; } else if (k === 'u') id = null; }); }
  if (o.stick) {
    const z = mk('div', 'a-stickz', root), s = mk('div', 'a-stick', z), n = mk('i', '', s); let ox = 0, oy = 0, id = null;
    cap(z, (k, e) => {
      if (k === 'd' && id === null) { id = e.pointerId; const b = z.getBoundingClientRect(); ox = e.clientX; oy = e.clientY; s.style.left = clamp(ox - b.left, 60, b.width - 60) + 'px'; s.style.top = clamp(oy - b.top, 60, b.height - 60) + 'px'; s.classList.add('on'); inp.stick.on = true; }
      if (e.pointerId !== id) return;
      if (k === 'u') { id = null; inp.stick.on = false; inp.stick.x = inp.stick.y = 0; n.style.transform = ''; s.classList.remove('on'); return; }
      let x = (e.clientX - ox) / 52, y = o.stick === 'x' ? 0 : (e.clientY - oy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } inp.stick.x = x; inp.stick.y = y; n.style.transform = `translate(${x * 40}px,${y * 40}px)`;
    });
  }
  (o.buttons || []).forEach(b => { const el = mk('button', 'a-tb ' + (b[2] || ''), root); el.type = 'button'; el.innerHTML = ICON[b[1]] || b[1]; el.setAttribute('aria-label', tr(b[3] || b[0])); if (b[4]) { el.classList.add('rg'); hud.ring[b[4]] = el; } cap(el, k => { if (k === 'd') { inp.btn[b[0]] = true; inp.edge[b[0]] = true; el.classList.add('on'); if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) { } } else if (k === 'u') { inp.btn[b[0]] = false; el.classList.remove('on'); } }); });
}

/* ------------------------------------------------------------------ screens */
export const $ = (s, r = document) => r.querySelector(s);
export function mk(tag, cls, par, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (par) par.appendChild(e); return e; }
const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const ICON = {
  back: svg('<path d="M19 12H5m6-6-6 6 6 6"/>'), snd: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'), mute: svg('<path d="M11 5 6 9H3v6h3l5 4zM16 9.5l5 5m0-5-5 5"/>'),
  gear: svg('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6m0 13.2v2.6M2.8 12h2.6m13.2 0h2.6M5.5 5.5l1.8 1.8m9.4 9.4 1.8 1.8m0-13-1.8 1.8m-9.4 9.4-1.8 1.8"/>'), full: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'), pause: svg('<path d="M8 5v14M16 5v14"/>'),
  up: svg('<path d="M12 19V5m-6 6 6-6 6 6"/>'), bolt: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 2 4 14h6.5L9.5 22 20 9.5h-7z"/></svg>', drift: svg('<path d="M4 18c6 0 5-12 12-12h4m-4-4 4 4-4 4"/>'), fire: svg('<circle cx="12" cy="12" r="7"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>'), down: svg('<path d="M12 5v14m-6-6 6 6 6-6"/>'), bomb: svg('<circle cx="11" cy="14" r="7"/><path d="m16 9 3-3m-2-2 4 4"/>'), left: svg('<path d="M15 5l-7 7 7 7"/>'), right: svg('<path d="m9 5 7 7-7 7"/>'), wrench: svg('<path d="M14.5 6.5a4 4 0 0 0 5 5L11 20a2.5 2.5 0 0 1-4-4z"/>'), brake: svg('<rect x="6" y="6" width="12" height="12" rx="2"/>'), share: svg('<path d="M12 15V4m-4 4 4-4 4 4M5 13v6h14v-6"/>'), check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), sail: svg('<path d="M12 3v14M12 4c5 2 7 6 7 10h-7M12 7c-4 1.500-6 4-6 7h6M4 19c3 2.500 13 2.500 16 0"/>')
};
const COIN = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18"/><path d="M15.5 11.500h6.200c2.700 0 4.300 1.300 4.300 3.500 0 1.700-1 2.900-2.500 3.300 2 .4 3.200 1.700 3.200 3.800 0 2.600-1.900 4.200-5 4.200h-6.200m2-14.800v14.800m0-7.900h5M18.600 8.700v2.800m3.600-2.800v2.800m-3.600 14.800v2.800m3.600-2.800v2.800" transform="rotate(9 20 20)"/></svg>';
let G = null, root, snd;
const app = () => $('#a-ui');
function btnRow() {
  const r = mk('div', 'a-top'); const back = mk('a', 'a-ib', r, ICON.back); back.href = '/games/'; back.setAttribute('aria-label', tr('hub')); back.title = tr('hub');
  mk('a', 'a-brand', r, '<img src="/assets/logo-h.webp" alt="entekhab.net" width="96" height="60">').href = '/';
  mk('span', 'a-gap', r);
  const v = mk('a', 'a-vault', r, `<i>${COIN}</i><b dir="ltr">${num(wallet.total())}/${num(21)}</b>`); v.href = '/games/'; v.title = tr('vault');
  const s = mk('button', 'a-ib', r, S.on ? ICON.snd : ICON.mute); s.type = 'button'; s.setAttribute('aria-label', tr('sound')); s.onclick = () => { S.set(!S.on); s.innerHTML = S.on ? ICON.snd : ICON.mute; };
  if (document.fullscreenEnabled) { const f = mk('button', 'a-ib', r, ICON.full); f.type = 'button'; f.setAttribute('aria-label', tr('full')); f.onclick = toggleFull; }
  const g = mk('button', 'a-ib', r, ICON.gear); g.type = 'button'; g.setAttribute('aria-label', tr('settings')); g.onclick = () => settings();
  return r;
}
function toggleFull() { try { if (document.fullscreenElement) document.exitFullscreen(); else { const p = document.documentElement.requestFullscreen(); p && p.then && p.then(() => { try { const q = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); q && q.catch && q.catch(() => { }); } catch (e) { } }).catch(() => { }); } } catch (e) { } }
function goalsHTML(st, fresh) {
  return '<ul class="a-goals">' + [1, 2, 3].map(i => { const d = st['g' + i]; return `<li class="${d ? 'on' : ''}${fresh && fresh[i] ? ' new' : ''}" style="--i:${i}"><i>${COIN}</i><span>${tr('goal' + i)}</span></li>`; }).join('') + '</ul>';
}
function menu() {
  E.state = 'menu'; lockPointer(false); document.body.className = 'arc menu'; const st = wallet.game(G.id), u = app(); u.innerHTML = ''; u.appendChild(btnRow());
  const s = mk('section', 'a-start', u); s.innerHTML = `<p class="a-code" dir="ltr"><em dir="ltr" style="font-style:normal"><bdi>${num(GAMES.indexOf(G.id) + 1)}</bdi> / <bdi>${num(7)}</bdi></em><span>${G.code}</span></p><h1>${tr('title')}</h1><p class="a-story">${tr('story')}</p>${goalsHTML(st)}`;
  const a = mk('div', 'a-act', s), b = mk('button', 'a-btn a-main', a, tr(st.n ? 'again' : 'start')); b.type = 'button'; b.onclick = begin;
  if (G.modes) { const m = mk('div', 'a-modes', a); G.modes().forEach(x => { const c = mk('button', 'a-chip' + (x.on ? ' on' : ''), m, x.label); c.type = 'button'; c.disabled = !!x.lock; c.onclick = () => { x.pick(); menu(); }; }); }
  if (st.best) mk('span', 'a-best', a, `${tr('best')} <b dir="ltr">₿ ${btc(st.best)}</b>`);
  mk('div', 'a-keys', s, tr(TOUCH ? 'keysT' : 'keys')); mk('p', 'a-note', s, tr('note'));
  if (G.onmenu) G.onmenu();
}
function begin() { S.wake(); S.ui(); document.body.className = 'arc play'; app().innerHTML = ''; inp.edge = {}; inp.down = {}; inp.btn = {}; hud.show(); G.reset(); E.ts = 1; E.state = 'play'; if (G.lock) lockPointer(true); const st = wallet.game(G.id); st.n++; wallet.save(G.id, st); S.music(G.music); if (G.onstart) G.onstart(); }
export function pause() {
  if (E.state !== 'play') return; E.state = 'pause'; lockPointer(false); S.duck(true); inp.down = {}; inp.btn = {}; document.body.classList.add('paused');
  const u = app(); u.innerHTML = ''; const p = mk('section', 'a-pause', u, `<h2>${tr('paused')}</h2>`);
  const add = (k, f, c) => { const b = mk('button', 'a-btn ' + (c || 'a-ghost'), p, tr(k)); b.type = 'button'; b.onclick = f; };
  add('resume', resume, 'a-main'); add('restart', () => { S.duck(false); document.body.classList.remove('paused'); begin(); }); add('settings', () => settings(true)); const x = mk('a', 'a-btn a-ghost', p, tr('hub')); x.href = '/games/';
}
export function resume() { if (E.state !== 'pause') return; app().innerHTML = ''; document.body.classList.remove('paused'); S.duck(false); S.wake(); E.state = 'play'; if (G.lock) lockPointer(true); }
function settings() {
  const back = mk('div', 'a-modal', document.body), p = mk('section', 'a-set', back, `<h2>${tr('settings')}</h2>`), row = (k, el) => { const r = mk('div', 'a-row', p, `<span>${tr(k)}</span>`); r.appendChild(el); };
  const seg = (list, cur, f) => { const d = mk('div', 'a-seg'); list.forEach(([v, t]) => { const b = mk('button', v === cur ? 'on' : '', d, t); b.type = 'button'; b.onclick = () => { f(v); d.querySelectorAll('button').forEach(q => q.classList.toggle('on', q === b)); }; }); return d; };
  row('language', seg(LANGS, L.code, v => { setLang(v, true); close(); if (E.state === 'menu') menu(); else if (E.state === 'pause') { E.state = 'play'; pause(); } if (G.onlang) G.onlang(); hud.lang(); }));
  row('sound', seg([[true, tr('on')], [false, tr('off')]], S.on, v => S.set(v))); row('music', seg([[true, tr('on')], [false, tr('off')]], S.mus, v => S.setMusic(v)));
  row('quality', seg([[0, tr('low')], [1, tr('mid')], [2, tr('high')]], E.q, v => { store.set('arc_q', String(v)); location.reload(); }));
  if (G.lock) row('sens', seg([[.6, tr('slow')], [1, tr('mid')], [1.6, tr('fast')]], inp.sens, v => { inp.sens = v; store.set('arc_s', String(v)); }));
  const b = mk('button', 'a-btn a-main', p, tr('close')); b.type = 'button'; const close = () => back.remove(); b.onclick = close; back.onclick = e => { if (e.target === back) close(); };
}
/* end of a run: r = {win, sats, goals:[b,b,b], stats:[[label,value]], title?, fact?} */
export function finish(r) {
  if (E.state !== 'play') return; E.state = 'end'; lockPointer(false); S.end(r.win); document.body.className = 'arc end'; inp.down = {}; inp.btn = {};
  const st = wallet.game(G.id), fresh = {}; r.goals.forEach((g, i) => { if (g && !st['g' + (i + 1)]) { st['g' + (i + 1)] = 1; fresh[i + 1] = 1; } });
  const rec = r.sats > st.best; if (rec) st.best = Math.round(r.sats); if (r.time && r.win && (!st.time || r.time < st.time)) st.time = +r.time.toFixed(2); wallet.save(G.id, st);
  const tot = wallet.total(), u = app(); u.innerHTML = ''; u.appendChild(btnRow());
  const s = mk('section', 'a-end', u); s.innerHTML = `<p class="a-code" dir="ltr"><span>${G.code}</span></p><h1>${r.title || tr(r.win ? 'win' : 'lose')}</h1><p class="a-haul" dir="ltr"><small>₿</small> ${btc(r.sats)}${rec && st.n > 1 ? `<em>${tr('record')}</em>` : ''}</p>${goalsHTML(st, fresh)}` +
    `<dl class="a-stats">${(r.stats || []).map(x => `<div><dt>${x[0]}</dt><dd dir="ltr">${x[1]}</dd></div>`).join('')}</dl>` + (r.fact ? `<p class="a-fact">${r.fact}</p>` : '');
  const a = mk('div', 'a-act', s), b = mk('button', 'a-btn a-main', a, tr(G.nextLabel ? G.nextLabel(r) : 'again')); b.type = 'button'; b.onclick = begin;
  const nx = GAMES[(GAMES.indexOf(G.id) + 1) % 7], n = mk('a', 'a-btn a-ghost', a, tr('next')); n.href = '/games/' + nx + '/';
  const sh = mk('button', 'a-btn a-ghost', a, ICON.share + tr('share')); sh.type = 'button'; sh.onclick = () => share(r, tot, sh);
  mk('p', 'a-note', s, tr(tot === 21 ? 'all21' : 'note')); hud.hide(); clearTimeout(toastT); $('#a-toast').className = ''; if (Object.keys(fresh).length) S.vault(Object.keys(fresh).length);
}
function share(r, tot, b) {
  const url = 'https://entekhab.net/games/' + G.id + '/', txt = tr('shareT', tr('title'), '₿' + btc(r.sats), num(tot)) + '\n' + url;
  if (navigator.share) navigator.share({ text: txt }).catch(() => { }); else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => { b.lastChild.textContent = tr('copied'); }).catch(() => { });
}
export const hud = {
  el: null, it: {}, ring: {}, /* ring: on touch, a charge bar becomes a ring around its own button */ show() { this.el.classList.add('on'); }, hide() { this.el.classList.remove('on'); },
  add(id, cls, html) { const e = mk('div', 'h ' + cls, this.el, html); e.dataset.id = id; this.it[id] = e; return e; },
  set(id, h) { const e = this.it[id]; if (e && e._h !== h) { e._h = h; e.innerHTML = h; } },
  bar(id, v) { const e = this.it[id]; v = Math.round(clamp(v) * 1000) / 10; if (e && e._v !== v) { e._v = v; e.style.setProperty('--v', v + '%'); const r = this.ring[id]; if (r) { r.style.setProperty('--v', v + '%'); e.style.display = 'none'; } } },
  lang() { if (this.onlang) this.onlang(); }
};
let toastT = 0;
export function toast(t, kind = '', ms = 1700) { const e = $('#a-toast'); e.className = 'on ' + kind; e.innerHTML = t; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; clearTimeout(toastT); toastT = setTimeout(() => { e.className = ''; }, ms); }

/* ------------------------------------------------------------------ sound: everything is synthesised, nothing is downloaded */
export const S = {
  on: store.get('arc_snd') !== '0', mus: store.get('arc_mus') !== '0', c: null, loops: {}, inten: .5,
  wake() { if (!this.c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { this.c = new A({ latencyHint: 'interactive' }); } catch (e) { return; } const c = this.c; this.master = c.createGain(); this.master.gain.value = this.on ? .9 : 0; const k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; k.attack.value = .004; k.release.value = .18; this.fx = c.createGain(); this.mg = c.createGain(); this.mg.gain.value = this.mus ? .55 : 0; this.rev = this.reverb(2.4); const rg = c.createGain(); rg.gain.value = .5; this.rev.connect(rg); rg.connect(this.master); this.fx.connect(this.master); this.mg.connect(this.master); this.master.connect(k); k.connect(c.destination);
      const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { d[i] = Math.random() * 2 - 1; } this.nb = b; const br = c.createBuffer(1, n, c.sampleRate), e = br.getChannelData(0); for (let i = 0; i < n; i++) { l = (l + .02 * d[i]) / 1.02; e[i] = l * 3.5; } this.bb = br; } if (this.c.state === 'suspended') this.c.resume().catch(() => { }); },
  reverb(s) { const c = this.c, n = c.sampleRate * s | 0, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6) * (i < 400 ? i / 400 : 1); } const v = c.createConvolver(); v.buffer = b; return v; },
  set(v) { this.on = v; store.set('arc_snd', v ? '1' : '0'); if (this.c) this.master.gain.setTargetAtTime(v ? .9 : 0, this.c.currentTime, .05); else if (v) this.wake(); },
  setMusic(v) { this.mus = v; store.set('arc_mus', v ? '1' : '0'); if (this.c) this.mg.gain.setTargetAtTime(v ? .55 : 0, this.c.currentTime, .2); },
  duck(v) { if (this.c) { this.fx.gain.setTargetAtTime(v ? 0 : 1, this.c.currentTime, .06); this.mg.gain.setTargetAtTime(this.mus ? (v ? .18 : .55) : 0, this.c.currentTime, .1); } },
  tone(f, t, o = {}) { const c = this.c; if (!c || c.state !== 'running') return; const w = c.currentTime + (o.at || 0), s = c.createOscillator(), g = c.createGain(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, w); if (o.to) s.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), w + (o.glide || t)); const v = o.v == null ? .2 : o.v; g.gain.setValueAtTime(0, w); g.gain.linearRampToValueAtTime(v, w + (o.a || .004)); g.gain.exponentialRampToValueAtTime(.0004, w + t); let n = s; if (o.lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(o.lp, w); if (o.lp2) q.frequency.exponentialRampToValueAtTime(o.lp2, w + t); q.Q.value = o.q || .7; n.connect(q); n = q; } n.connect(g); this.out(g, o); s.start(w); s.stop(w + t + .03); },
  noise(t, o = {}) { const c = this.c; if (!c || c.state !== 'running') return; const w = c.currentTime + (o.at || 0), s = c.createBufferSource(), g = c.createGain(), q = c.createBiquadFilter(); s.buffer = o.brown ? this.bb : this.nb; s.loop = true; s.playbackRate.value = o.rate || 1; q.type = o.type || 'bandpass'; q.frequency.setValueAtTime(o.f || 1000, w); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to, w + (o.glide || t)); q.Q.value = o.q || .8; const v = o.v == null ? .2 : o.v; g.gain.setValueAtTime(0, w); g.gain.linearRampToValueAtTime(v, w + (o.a || .003)); g.gain.exponentialRampToValueAtTime(.0004, w + t); s.connect(q); q.connect(g); this.out(g, o); s.start(w, Math.random() * 1.5); s.stop(w + t + .03); },
  out(g, o) { const c = this.c; let n = g; if (o.pan) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); g.connect(p); n = p; } n.connect(o.bus || this.fx); if (o.rev) { const r = c.createGain(); r.gain.value = o.rev; n.connect(r); r.connect(this.rev); } },
  loop(id, o) { const c = this.c; if (!c) return null; if (this.loops[id]) return this.loops[id]; const g = c.createGain(); g.gain.value = 0; const q = c.createBiquadFilter(); q.type = o.type || 'lowpass'; q.frequency.value = o.f || 800; q.Q.value = o.q || .7; let src; if (o.osc) { src = o.osc.map(x => { const s = c.createOscillator(); s.type = x[0]; s.frequency.value = x[1]; const a = c.createGain(); a.gain.value = x[2]; s.connect(a); a.connect(q); s.start(); return s; }); } else { const s = c.createBufferSource(); s.buffer = o.brown ? this.bb : this.nb; s.loop = true; s.connect(q); s.start(); src = [s]; } q.connect(g); g.connect(this.fx); return this.loops[id] = { g, q, src, base: o.osc ? o.osc.map(x => x[1]) : null, vol(v, k = .08) { g.gain.setTargetAtTime(v, c.currentTime, k); }, freq(f, k = .06) { q.frequency.setTargetAtTime(f, c.currentTime, k); }, pitch(m, k = .04) { src.forEach((s, i) => { if (s.frequency) s.frequency.setTargetAtTime(this.base[i] * m, c.currentTime, k); else s.playbackRate.setTargetAtTime(m, c.currentTime, k); }); } }; },
  quiet() { Object.keys(this.loops).forEach(k => this.loops[k].vol(0, .15)); },
  ui() { this.tone(660, .09, { type: 'triangle', v: .12 }); this.tone(990, .14, { type: 'triangle', v: .1, at: .05 }); },
  coin(n = 0) { const f = 988 * Math.pow(2, Math.min(n, 14) / 12); this.tone(f, .1, { type: 'square', v: .055, lp: 5200 }); this.tone(f * 1.335, .34, { type: 'square', v: .06, lp: 6200, lp2: 1800, at: .055, rev: .25 }); this.tone(f * 4, .25, { v: .02, at: .055 }); },
  good() { [0, 4, 7, 12].forEach((s, i) => this.tone(523 * Math.pow(2, s / 12), .4, { type: 'triangle', v: .12, at: i * .07, rev: .4 })); },
  bad() { this.tone(180, .5, { type: 'sawtooth', v: .14, to: 70, lp: 900 }); this.noise(.3, { f: 300, v: .2, brown: true, type: 'lowpass' }); },
  boom(v = 1, pan = 0) { this.tone(120, .9, { v: .55 * v, to: 28, pan }); this.noise(1.3, { brown: true, type: 'lowpass', f: 1400, to: 90, v: .7 * v, rev: .5, pan }); this.noise(.16, { f: 2200, v: .25 * v, q: .5, pan }); },
  vault(n) { for (let i = 0; i < n; i++) { const d = .7 + i * .45; [0, 7, 12, 16].forEach((s, k) => this.tone(392 * Math.pow(2, (s + i * 2) / 12), .8, { type: 'triangle', v: .13, at: d + k * .05, rev: .6 })); this.noise(.5, { f: 6000, v: .05, at: d, q: .4 }); } },
  end(win) { this.quiet(); this.stopMusic(1.2); if (win) [0, 4, 7, 11, 14].forEach((s, i) => this.tone(262 * Math.pow(2, s / 12), 2.2, { type: 'triangle', v: .13, at: i * .09, rev: .7 })); else [0, -3, -7].forEach((s, i) => this.tone(220 * Math.pow(2, s / 12), 1.5, { type: 'triangle', v: .14, at: i * .22, rev: .6 })); },
  /* adaptive music: p = {bpm, root, scale, ch:[degrees], style}; S.inten 0…1 opens the layers */
  music(p) {
    this.stopMusic(.05); if (!p || !this.c) return; const c = this.c, bus = c.createGain(); bus.gain.value = 1; bus.connect(this.mg); const st = { bus, i: 0, next: c.currentTime + .12, p }; this.cur = st; const sp = 60 / p.bpm / 4, sc = p.scale || [0, 2, 3, 5, 7, 8, 10];
    const hz = (d, o) => { const n = sc.length, k = Math.floor(d / n); return p.root * Math.pow(2, (sc[((d % n) + n) % n] + 12 * (k + o)) / 12); }, r = rng(p.seed || 7), arp = Array.from({ length: 16 }, () => [0, 2, 4, 7, 9][r() * 5 | 0]);
    const at = (f, t, w, o) => { const a = Object.assign({ bus, at: w - c.currentTime }, o); this.tone(f, t, a); };
    st.id = setInterval(() => {
      if (c.state !== 'running') { st.next = Math.max(st.next, c.currentTime + .1); return; }
      while (st.next < c.currentTime + .22) {
        const w = Math.max(st.next, c.currentTime + .005), b = st.i % 16, bar = st.i / 16 | 0, ch = p.ch[bar % p.ch.length], I = this.inten, d = w - c.currentTime;
        if (b === 0) [0, 2, 4].forEach((k, j) => at(hz(ch + k, 1), sp * 17, w, { type: 'sawtooth', v: .028, a: sp * 5, lp: 420 + I * 900, pan: (j - 1) * .5, rev: .5 }));
        if (p.style === 'daf') {      /* a frame drum in six-eight: dum, tek and the rings */
          const k = st.i % 12, D = { 0: 1, 5: .45, 6: .8, 10: .4 }, Te = { 2: .5, 3: .9, 7: .4, 8: .5, 9: 1, 11: .6 };
          if (D[k]) { at(118, .32, w, { v: .34 * D[k], to: 62, glide: .12 }); this.noise(.06, { bus, at: d, f: 420, v: .10 * D[k], q: .7 }); }
          if (Te[k] && I > .2) this.noise(.05, { bus, at: d, f: 2100, v: .13 * Te[k], q: 1.1, rev: .15 });
          if (I > .35) this.noise(.05, { bus, at: d, f: 7600, type: 'highpass', v: .016 + (k % 3 === 0 ? .02 : 0) });
          if (I > .45 && k % 3 === 0) at(hz(ch + [0, 2, 1, 0, 3, 2, 1, 0][(st.i / 3 | 0) % 8], 1), sp * 3.4, w, { type: 'sawtooth', v: .035 + .03 * I, lp: 1500, q: 2, rev: .5 });
          if (k % 6 === 0) at(hz(ch, -1), sp * 5, w, { type: 'triangle', v: .14, lp: 300 });
          st.i++; st.next += sp * 1.28; continue;
        }
        if (p.style !== 'calm' && (b % 4 === 0) && I > .25) { at(130, .22, w, { v: .32 * Math.min(1, I + .3), to: 42, glide: .1 }); }
        if (b % 8 === 4 && I > .45) this.noise(.17, { bus, at: d, f: 1900, v: .1, q: .6, rev: .2 });
        if (I > .35 && (b % 2 === (p.style === 'drive' ? 0 : 1))) this.noise(.04, { bus, at: d, f: 9000, type: 'highpass', v: .028 + .02 * (b % 4 === 2) });
        if (b % 2 === 0 && (p.style === 'drive' || b % 4 !== 2)) at(hz(ch, -1), sp * 1.8, w, { type: 'sawtooth', v: .1, lp: 260 + I * 700, lp2: 160, q: 3 });
        if (I > .55 || (p.style === 'calm' && b % 2 === 0)) at(hz(ch + arp[(b + bar * 3) % 16], 2), sp * 2.4, w, { type: p.lead || 'triangle', v: .035 + .02 * I, lp: 2600, rev: .45, pan: Math.sin(st.i * 1.7) * .6 });
        st.i++; st.next += sp;
      }
    }, 60);
  },
  stopMusic(t = .4) { const m = this.cur; if (!m) return; clearInterval(m.id); const g = m.bus.gain, c = this.c; g.setTargetAtTime(0, c.currentTime, t / 3); setTimeout(() => { try { m.bus.disconnect(); } catch (e) { } }, t * 1500 + 300); this.cur = null; }
};

/* ------------------------------------------------------------------ models: gzip + base64 inside a .js file, so they are cached and work offline like the code */
export async function unpack(b64) {
  const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  const buf = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), dv = new DataView(buf), hl = dv.getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))); let o = 4 + hl; const by = new Uint8Array(buf), out = {};
  const plane = (n, k) => { const a = new Int32Array(n * k); for (let j = 0; j < k; j++) { let p = 0; for (let i = 0; i < n; i++) { const v = by[o + i] | by[o + n + i] << 8; p = (p + v) & 65535; a[i * k + j] = p; } o += n * 2; } return a; };
  const bytes = (n, k) => { const a = new Uint8Array(n * k); for (let j = 0; j < k; j++) { let p = 0; for (let i = 0; i < n; i++) { p = (p + by[o + i]) & 255; a[i * k + j] = p; } o += n; } return a; };
  H.m.forEach(m => {
    const n = m.v, g = new T.BufferGeometry(), q = plane(n, 3), P = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) P[i * 3 + j] = m.q[j] + q[i * 3 + j] * m.q[3 + j];
    g.setAttribute('position', new T.BufferAttribute(P, 3)); const nb = bytes(n, 2), N = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { let x = nb[i * 2] / 127.5 - 1, y = nb[i * 2 + 1] / 127.5 - 1, z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = x; x = (1 - Math.abs(y)) * (a < 0 ? -1 : 1); y = (1 - Math.abs(a)) * (y < 0 ? -1 : 1); } const l = Math.hypot(x, y, z) || 1; N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l; }
    g.setAttribute('normal', new T.BufferAttribute(N, 3));
    if (m.c) { const c = bytes(n, m.c), Cc = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const x = c[i * m.c + (m.c === 1 ? 0 : j)] / 255; Cc[i * 3 + j] = x * x; } g.setAttribute('color', new T.BufferAttribute(Cc, 3)); }
    if (m.u) { const a = plane(n, 2), U = new Float32Array(n * 2); for (let i = 0; i < n; i++) { U[i * 2] = m.u[0] + a[i * 2] * m.u[2]; U[i * 2 + 1] = m.u[1] + a[i * 2 + 1] * m.u[3]; } g.setAttribute('uv', new T.BufferAttribute(U, 2)); }
    const ni = m.i, I = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let hi = 0; for (let i = 0; i < ni; i++) { const v = by[o + i] | by[o + ni + i] << 8 | by[o + ni * 2 + i] << 16; const x = hi - v; I[i] = x; if (v === 0) hi++; } o += ni * 3;
    g.setIndex(new T.BufferAttribute(I, 1)); (m.g || []).forEach(x => g.addGroup(x[0], x[1], x[2])); g.computeBoundingSphere(); g.computeBoundingBox(); g.userData = { mats: m.mats || [], x: m.x || null }; out[m.n] = g;
  });
  return out;
}
export const loadTex = (u, o = {}) => new Promise(r => new T.TextureLoader().load(u, t => { t.anisotropy = 8; if (o.srgb !== false) t.colorSpace = T.SRGBColorSpace; if (o.repeat) t.wrapS = t.wrapT = T.RepeatWrapping; r(t); }, undefined, () => { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = o.fallback || '#999'; x.fillRect(0, 0, 4, 4); r(new T.CanvasTexture(c)); }));

/* ------------------------------------------------------------------ boot */
let fps = 60, slow = 0, fast = 0;
function adapt(ms) {
  if (E.test || E.state !== 'play') return; fps = lerp(fps, 1000 / Math.max(ms, 1), .04);
  if (fps < 47) { slow += ms; fast = 0; } else if (fps > 57) { fast += ms; slow = Math.max(0, slow - ms); } else slow = Math.max(0, slow - ms * .5);
  if (slow > 1100 && E.scale > .52) { E.scale = Math.max(.5, E.scale * .86); slow = 0; resize(); } else if (fast > 14000 && E.scale < 1) { E.scale = Math.min(1, E.scale * 1.07); fast = 0; resize(); }
}
export function tick(dt) {
  dt = Math.min(dt, .05); E.dt = dt; pollPad();
  if (E.state !== 'pause') {
    const g = dt * (E.state === 'play' ? E.ts : 1); E.t += dt; GU.uTime.value = E.t;
    if (E.state === 'play' && G.step) { const n = Math.max(1, Math.ceil(g / (G.h || 1 / 120))); for (let i = 0; i < n && E.state === 'play'; i++) G.step(g / n); }
    if (G.frame) G.frame(dt, g);
  }
  if (E.state !== 'play') inp.edge = {};
}
export const paint = () => { if (G.render) G.render(); else render(G.scene, G.cam); };
const wait = () => new Promise(r => E.test ? setTimeout(r, 0) : requestAnimationFrame(() => setTimeout(r, 0)));
export async function boot(game) {
  G = game; GAME_STR = game.str; setLang(readLang()); document.title = tr('title') + ' · entekhab.net';
  E.test = !!navigator.webdriver && /[?&]t=1/.test(location.search); if (/[?&]touch=1/.test(location.search) && navigator.webdriver) E.forceTouch = true;
  root = $('#a-root'); canvas = $('#a-c'); hud.el = $('#a-hud'); const bar = $('#a-load i'), msg = $('#a-load b'); msg.textContent = tr('title');
  const step = async p => { bar.style.setProperty('--p', p + '%'); await wait(); };
  let gl = null; try { R = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' }); gl = R.getContext(); } catch (e) { }
  if (!gl) { $('#a-load').classList.add('err'); msg.textContent = tr('nogl'); return; }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); $('#a-load').className = 'err'; msg.textContent = tr('lost'); E.state = 'pause'; S.quiet(); });
  E.R = R; E.q = pickQuality(gl); const fq = /[?&]q=([012])/.exec(location.search); if (fq) E.q = +fq[1]; E.Q = PRE[E.q]; const se = +store.get('arc_s'); if (se > .2 && se < 4) inp.sens = se;
  R.toneMapping = T.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.info.autoReset = false; R.setClearColor(0x000000, 1);
  const U = (...k) => { const o = {}; k.forEach(x => { o[x[0]] = { value: x[1] }; }); return o; };
  mDown = pass(F_DOWN, U(['a', null], ['px', new T.Vector2()], ['th', 0])); mUp = pass(F_UP, U(['a', null], ['px', new T.Vector2()], ['k', 1]), { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true });
  mAO = pass(F_AO, U(['d', null], ['pr', new T.Vector4()], ['px', new T.Vector2()], ['nf', new T.Vector2()], ['rad', 1], ['inten', 1], ['sd', 0])); mAOB = pass(F_AOB, U(['a', null], ['px', new T.Vector2()]));
  mOut = pass(F_OUT, U(['a', null], ['b', null], ['ao', null], ['bk', 0], ['ex', 1], ['vg', 0], ['gr', 0], ['ca', 0], ['bl', 0], ['t', 0], ['sat', 1], ['con', 1], ['ak', 0], ['fade', 0], ['fc', col('#000')], ['lift', V()], ['gain', V(1, 1, 1)], ['flash', V()], ['sun', V()], ['px', new T.Vector2()], ['fx', 0]));
  E.cam = G.cam = new T.PerspectiveCamera(G.fov || 62, 1, G.near || .15, G.far || 1600); G.scene = new T.Scene();
  resize(true); addEventListener('resize', () => resize()); addEventListener('orientationchange', () => setTimeout(resize, 250)); wireInput();
  try { await step(6); await G.build(step); await step(96); if (R.compileAsync && !E.test) await R.compileAsync(G.scene, G.cam).catch(() => { }); } catch (e) { console.error(e); $('#a-load').classList.add('err'); msg.textContent = tr('fail'); if (E.test) throw e; return; }
  if (TOUCH || E.forceTouch) document.documentElement.classList.add('touch'); { const z = mk('button', 'a-ib', document.body, ICON.pause); z.type = 'button'; z.id = 'a-pz'; z.setAttribute('aria-label', tr('paused')); z.onclick = pause; }
  touchUI(G.touch || {}); G.reset(); menu(); await step(100); tick(1 / 60); paint(); $('#a-load').classList.add('off');
  if (E.test) { window.ARC = { E, G, S, inp, tick, paint, begin, pause, resume, finish, wallet, setLang, menu, post, step(n, dt = 1 / 60) { for (let i = 0; i < n; i++) tick(dt); }, info: () => ({ calls: R.info.render.calls, tris: R.info.render.triangles, tex: R.info.memory.textures, geo: R.info.memory.geometries }) }; return; }
  let last = performance.now(); const loop = t => { requestAnimationFrame(loop); const ms = t - last; if (ms < 3) return; last = t; adapt(ms); tick(ms / 1000); if (!document.hidden && !(E.state === 'pause' && slowPaint++ % 6)) paint(); }; let slowPaint = 0; requestAnimationFrame(loop);
}
