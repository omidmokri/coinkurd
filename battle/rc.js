/* entekhab.net — Bitcoin Battlefield · Radiance Cascades light (screen space)
   Author: Omid Dabbaghchi Mokri.
   Our own code for the radiance cascades method (Alexander Sannikov's paper); no outside code is used.
   Bright things on screen (fires, explosions, tracers, flares) send coloured light across the field: the ground,
   soldiers and vehicles near them pick it up in their own colours. Runs on strong graphics tiers only and switches
   itself off on a phone or when the frame rate drops, so weak devices never pay for it. */
(function () {
'use strict';
const G = window.GFX; if (!G || !window.THREE || !THREE.Pass || !THREE.FullScreenQuad) return;
const N = 5, STEPS = 16;   /* cascades 0..4 reach 1, 4, 16, 64, 256 probe pixels: across the whole field at 384 wide */
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const mat = (fs, u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false });
const EMIT = `precision highp float;uniform sampler2D tSrc;uniform vec2 uPx;uniform float uThr;varying vec2 vUv;
void main(){vec3 c=vec3(0.);for(int i=0;i<2;i++)for(int j=0;j<2;j++)c+=texture2D(tSrc,vUv+(vec2(float(i),float(j))-.5)*uPx).rgb;c*=.25;
float av=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++)av+=dot(texture2D(tSrc,(vec2(float(i),float(j))+.5)/4.).rgb,vec3(.2126,.7152,.0722));float th=max(uThr,av/16.*2.4);
float l=dot(c,vec3(.2126,.7152,.0722));float k=smoothstep(th,th*2.2,l);gl_FragColor=vec4(min(c,vec3(8.)),k);}`;
const CASC = `precision highp float;uniform sampler2D tEmit,tUp;uniform vec2 uRes;uniform float uLv,uTop;varying vec2 vUv;
vec3 up(vec2 pr,float d,float s){vec2 t=pr*s+vec2(mod(d,s),floor(d/s));return texture2D(tUp,(t+.5)/(uRes*2.)).rgb;}
void main(){vec2 px=floor(vUv*uRes*2.);float sp=exp2(uLv),side=2.*sp,A=side*side;vec2 pr=floor(px/side),ib=px-pr*side;float d=ib.y*side+ib.x;
vec2 pos=(pr+.5)*sp;float ang=(d+.5)/A*6.2831853;vec2 dir=vec2(cos(ang),sin(ang));
float len=exp2(2.*uLv),t0=(len-1.)/3.,n=min(len,${STEPS}.),st=len/n;vec3 rad=vec3(0.);float T=1.;
for(int k=0;k<${STEPS};k++){if(float(k)>=n)break;vec2 p=pos+dir*(t0+(float(k)+.5)*st);
if(p.x<0.||p.y<0.||p.x>uRes.x||p.y>uRes.y)break;vec4 e=texture2D(tEmit,p/uRes);rad+=T*e.rgb*e.a;T*=1.-e.a;if(T<.01)break;}
if(uTop<.5&&T>.01){float s2=sp*2.,su=side*2.;vec2 q=pos/s2-.5,b=floor(q),f=q-b,g=floor(uRes/s2)-1.;vec3 c00=vec3(0.),c10=vec3(0.),c01=vec3(0.),c11=vec3(0.);
vec2 p00=clamp(b,vec2(0.),g),p10=clamp(b+vec2(1.,0.),vec2(0.),g),p01=clamp(b+vec2(0.,1.),vec2(0.),g),p11=clamp(b+1.,vec2(0.),g);
for(int j=0;j<4;j++){float du=d*4.+float(j);c00+=up(p00,du,su);c10+=up(p10,du,su);c01+=up(p01,du,su);c11+=up(p11,du,su);}
rad+=T*.25*mix(mix(c00,c10,f.x),mix(c01,c11,f.x),f.y);}
gl_FragColor=vec4(rad,T);}`;
const IRR = `precision highp float;uniform sampler2D tC;uniform vec2 uRes;varying vec2 vUv;
void main(){vec2 pr=floor(vUv*uRes);vec3 s=vec3(0.);for(int j=0;j<4;j++){vec2 t=pr*2.+vec2(mod(float(j),2.),floor(float(j)/2.));s+=texture2D(tC,(t+.5)/(uRes*2.)).rgb;}gl_FragColor=vec4(s*.25,1.);}`;
const COMP = `precision highp float;uniform sampler2D tDiffuse,tIrr,tE;uniform float uGain,uAlb,uAdd,uDbg;varying vec2 vUv;
void main(){vec4 c=texture2D(tDiffuse,vUv);vec3 i=texture2D(tIrr,vUv).rgb*uGain;gl_FragColor=uDbg>1.5?vec4(texture2D(tE,vUv).rgb*texture2D(tE,vUv).a,1.):uDbg>.5?vec4(i,1.):vec4(c.rgb+(c.rgb*uAlb+uAdd)*i,c.a);}`;
class RCPass extends THREE.Pass {
  constructor(ren) {
    super(); this.needsSwap = true;
    const t = ren.capabilities.isWebGL2 || ren.extensions.get('OES_texture_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.o = { type: t, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false };
    this.mE = mat(EMIT, { tSrc: { value: null }, uPx: { value: new THREE.Vector2() }, uThr: { value: .5 } });
    this.mC = mat(CASC, { tEmit: { value: null }, tUp: { value: null }, uRes: { value: new THREE.Vector2() }, uLv: { value: 0 }, uTop: { value: 1 } });
    this.mI = mat(IRR, { tC: { value: null }, uRes: { value: new THREE.Vector2() } });
    this.mX = mat(COMP, { tDiffuse: { value: null }, tIrr: { value: null }, tE: { value: null }, uGain: { value: 2.6 }, uAlb: { value: 1.8 }, uAdd: { value: .06 }, uDbg: { value: 0 } });
    this.q = new THREE.FullScreenQuad(this.mE); this.C = []; this.W = 0;
  }
  setSize(w, h) {
    const W = Math.max(64, Math.round(Math.min(384, w) / 16) * 16), H = Math.max(32, Math.round(W * h / w / 16) * 16);
    if (W === this.W && H === this.H) return; this.W = W; this.H = H; this.dispose();
    const lin = Object.assign({}, this.o, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.E = new THREE.WebGLRenderTarget(W, H, lin); this.I = new THREE.WebGLRenderTarget(W, H, lin);
    for (let i = 0; i < N; i++) this.C.push(new THREE.WebGLRenderTarget(W * 2, H * 2, this.o));
  }
  dispose() { [this.E, this.I].concat(this.C).forEach(r => r && r.dispose()); this.C = []; }
  draw(ren, m, rt) { this.q.material = m; ren.setRenderTarget(rt); this.q.render(ren); }
  render(ren, write, read) {
    if (!this.W) this.setSize(read.width, read.height);
    const R = new THREE.Vector2(this.W, this.H);
    this.mE.uniforms.tSrc.value = read.texture; this.mE.uniforms.uPx.value.set(1 / read.width, 1 / read.height); this.draw(ren, this.mE, this.E);
    const u = this.mC.uniforms; u.tEmit.value = this.E.texture; u.uRes.value.copy(R);
    for (let i = N - 1; i >= 0; i--) { u.uLv.value = i; u.uTop.value = i === N - 1 ? 1 : 0; u.tUp.value = i < N - 1 ? this.C[i + 1].texture : null; this.draw(ren, this.mC, this.C[i]); }
    this.mI.uniforms.tC.value = this.C[0].texture; this.mI.uniforms.uRes.value.copy(R); this.draw(ren, this.mI, this.I);
    this.mX.uniforms.tDiffuse.value = read.texture; this.mX.uniforms.tIrr.value = this.I.texture; this.mX.uniforms.tE.value = this.E.texture;
    this.draw(ren, this.mX, this.renderToScreen ? null : write);
  }
}
/* who gets it: strong tiers on a computer only; a slow minute turns it off for this visit */
G.rcOK = tier => (tier === 'high' || tier === 'ultra') && innerWidth >= 760 && !/[?&]rc=0/.test(location.search) && !G.rcOff;
G.rcPass = ren => {
  const p = G.rcLast = new RCPass(ren); let n = 0, slow = 0, last = 0;
  p.watch = () => { const t = performance.now(); if (last) { const dt = t - last; if (dt < 500) { n++; if (dt > 1000 / 38) slow++; } } last = t;
    if (n >= 240) { if (slow / n > .5) { p.enabled = false; G.rcOff = true; } n = slow = 0; } };
  return p;
};
G.RCPass = RCPass;
})();
