# spec09 — batch 09: John Ehlers' DSP library (48 indicators)

Conventions. Bars are 0-based; `x1 = x[i-1]` etc. `p = hl2 = (h+l)/2`, `c` = close. Angles in the source code are in degrees; here
`cos(360/P)` is written as `cos(2π/P)`. NaN = not shown. "held" = the value keeps its previous bar's value (initial value given).
Shared building blocks (all with the start values given, so the whole series is defined from bar 0):
- `SS(x,P)` SuperSmoother: a=exp(-1.414π/P), c2=2a·cos(1.414π/P), c3=-a², c1=1-c2-c3; y[i]=0 for i<2 (or x[i] when "copy"), else c1(x+x1)/2+c2·y1+c3·y2.
- `US(x,P)` Ultimate Smoother (TASC Apr 2024): same a, c2, c3; c1=(1+c2-c3)/4; y[i]=x[i] for i<2, else (1-c1)x+(2c1-c2)x1-(c1+c3)x2+c2·y1+c3·y2.
- `HP2(x,P)`: w=0.707·2π/P, α=(cos w+sin w-1)/cos w; y=0 for i<2, else (1-α/2)²(x-2x1+x2)+2(1-α)y1-(1-α)²y2.
- `HP1(x,P)`: w=2π/P, α=(1-sin w)/cos w; y[0]=0, else 0.5(1+α)(x-x1)+α·y1.
- `BP(x,P,bw)`: l1=cos(2π/P), g1=cos(bw·2π/P), s1=1/g1-sqrt(1/g1²-1); y=0 for i<2, else 0.5(1-s1)(x-x2)+l1(1+s1)y1-s1·y2.
- `CYBER(p,α)` (Cybernetic Analysis): s[i]=(p+2p1+2p2+p3)/6 (i≥3); cy=0 for i<2; (p-2p1+p2)/4 for 2≤i<7; else (1-α/2)²(s-2s1+s2)+2(1-α)cy1-(1-α)²cy2.
- `CPER(cy)` Cycle Period (Cybernetic Analysis ch. 9), cy[j<0]=0, all states start 0: Q1=(.0962cy+.5769cy2-.5769cy4-.0962cy6)(.5+.08·IP[i-1]); I1=cy3;
  if Q1≠0 and Q1[i-1]≠0 and D=1+I1·I1[i-1]/(Q1·Q1[i-1])≠0: DP=(I1/Q1-I1[i-1]/Q1[i-1])/D, else DP held; clamp DP to [0.1,1.1];
  MD=median(DP[i-4..i]) (DP[i] alone for i<4); DC=15 if MD=0 else 6.28318/MD+0.5; IP=.33DC+.67IP1; Period=.15IP+.85Period1.
- `HT(x,mode)` Hilbert transform pipeline (Rocket Science for Traders 2001, as in TA-Lib's HT_*): sp=(4x+3x1+2x2+x3)/10 (i≥3, else 0); every state is 0 for i<6.
  hb(a)=.0962a+.5769a2-.5769a4-.0962a6; adj=.075·per[i-1]+.54; det=hb(sp)·adj; Q1=hb(det)·adj; I1=det3.
  mode 0 (homodyne) and 1 (dual differentiator): jI=hb(I1)·adj, jQ=hb(Q1)·adj; I2=.2(I1-jQ)+.8I2_1; Q2=.2(Q1+jI)+.8Q2_1; P=per[i-1];
   mode 0: Re=.2(I2·I2_1+Q2·Q2_1)+.8Re1; Im=.2(I2·Q2_1-Q2·I2_1)+.8Im1; if Im≠0 and Re≠0: P=2π/atan(Im/Re).
   mode 1: V=Q2(I2-I2_1)-I2(Q2-Q2_1); if V>0.01: P=2π(I2²+Q2²)/V.
   then P=min(P,1.5per1); P=max(P,.67per1); P=max(P,6); P=min(P,50); per=.2P+.8per1; sper=.33per+.67sper1.
  mode 2 (phase accumulation): sI=.15I1+.85sI1; sQ=.15Q1+.85sQ1; if |sI|>0: φ=atan(|sQ/sI|) in degrees, then sI<0,sQ>0→180-φ; sI<0,sQ<0→180+φ; sI>0,sQ<0→360-φ;
   else φ held. Δ=φ1-φ (if φ1<90 and φ>270: Δ=360+φ1-φ), clamp to [7,60]; add Δ[i], Δ[i-1], … (k=0..40) until the sum exceeds 360: IP=k, else IP held;
   per=.25IP+.75per1 and sper=per.
- `PHASE` (TA-Lib HT_DCPHASE form), from bar 50 when sper>0, φ starts 0: m=floor(sper+.5); re=Σ_{k<m} sin(2πk/m)·sp[i-k]; im=Σ cos(2πk/m)·sp[i-k];
  if |im|>0 φ=atan(re/im)° else (re<0: φ-=90; re>0: φ+=90); φ+=90; φ+=360/sper; if im<0 φ+=180; if φ>315 φ-=360.
- `PEAR(x,y,m)` Pearson correlation of m pairs; undefined when (mΣx²-(Σx)²)(mΣy²-(Σy)²)≤0.
- `ACP(c,lo,hi)` autocorrelation periodogram (Cycle Analytics for Traders 2013, ch. 8): f=SS(HP2(c,hi),lo); for lag 0..hi (when i-lag-2≥0): corr[lag]=PEAR(f[i..i-2], f[i-lag..i-lag-2], 3), held when undefined (start 0);
  MaxPwr=.995·MaxPwr (start 0); for P=lo..hi: a=Σ_{N=3}^{hi} corr[N]cos(2πN/P), b=Σ corr[N]sin(2πN/P), R[P]=.2(a²+b²)²+.8R[P] (start 0), MaxPwr=max(MaxPwr,R[P]);
  w=R[P]/MaxPwr; DC=Σ P·w/Σ w over w≥0.5 (held when no such P; start 0); DC=max(DC,lo).
- Cybernetic "stochasticize/Fisherize" `STZ(x,len,fisher,from)`: from bar from+len-1, V1=(x-min)/(max-min) of x[i-len+1..i], held when max=min (start 0);
  from bar from+len+2: V2=(4V1+3V1_1+2V1_2+V1_3)/10; stochastic: v=2(V2-.5), trig=.96(v[i-1]+.02); Fisher: v=.5ln((1+1.98(V2-.5))/(1-1.98(V2-.5))), trig=v[i-1].
- `CG(p,len)`: (len+1)/2-Σ_{k<len}(k+1)p[i-k]/Σp[i-k] (k=0 current). `RVI(len)`: v1=((c-o)+2(c1-o1)+2(c2-o2)+(c3-o3))/6, v2 the same with (h-l), both 0 for i<3;
  from bar len+2: Σv1/Σv2 over len bars, held when Σv2=0 (start NaN).

### ehbw3
Ehlers 3-pole Butterworth (Cycle Analytics ch. 3). len=20, x=c. a=exp(-π/len), b=2a·cos(1.738π/len), c=a²; k2=b+c, k3=-(c+bc), k4=c², k1=(1-b+c)(1-c)/8.
y=x for i<3, else k1(x+3x1+3x2+x3)+k2y1+k3y2+k4y3. v=y from bar 3.
### ehss3
Ehlers 3-pole SuperSmoother (Cycle Analytics ch. 3). Same a, b, c, k2, k3, k4; k1=1-k2-k3-k4; y=x for i<3, else k1·x+k2y1+k3y2+k4y3. v from bar 3.
### ehalag
Adaptive Laguerre filter (Ehlers, "Time Warp – Without Space Travel" / Cybernetic Analysis ch. 14). p=hl2, len=20. diff[i]=|p-f[i-1]| (i≥1, f = the previous filter value).
From i≥len: HH, LL = max/min of diff over len bars; r[i]=(diff-LL)/(HH-LL) when HH>LL (else undefined). α=median(r[i-4..i]) when HH>LL at bar i and all five r are defined, else α held.
While α is undefined: L0=L1=L2=L3=f=p (not shown). Else L0=αp+(1-α)L0₁; L1=-(1-α)L0+L0₁+(1-α)L1₁; L2=-(1-α)L1+L1₁+(1-α)L2₁; L3=-(1-α)L2+L2₁+(1-α)L3₁; v=f=(L0+2L1+2L2+L3)/6.
(Starting the stages at price instead of 0 is our choice, so the line does not climb from zero.)
### ehlead
Leading indicator (Cybernetic Analysis). p=hl2, ldal1=.25, ldal2=.33. Bar 0: Lead=NetLead=EMA=p. Lead=2p+(α1-2)p1+(1-α1)Lead1; lead=NetLead=α2·Lead+(1-α2)NetLead1; ema=.5p+.5ema1. Shown from bar 5.
### ehpma
Predictive moving average (Rocket Science for Traders). p=hl2. W(x)=(7x+6x1+5x2+4x3+3x4+2x5+x6)/28. w1=W(p) (i≥6), w2=W(w1) (i≥12); pred=2w1-w2 (i≥12); trig=(4pred+3pred1+2pred2+pred3)/10 (i≥15).
buy: pred crosses above trig (pred>trig, pred1≤trig1); sell: trig crosses above pred.
### ehfilt
Ehlers (distance-coefficient) filter (Ehlers, "Ehlers Filters", 2001). p=hl2, len=15. sm=(p+2p1+2p2+p3)/6 (i≥3). D2[j]=Σ_{k=1}^{len-1}(sm[j]-sm[j-k])² (j≥len+2).
From i≥2len+1: v=Σ_{k<len}D2[i-k]·sm[i-k]/Σ D2[i-k]; when Σ D2=0, v=sm[i].
### ehrmf
Recursive median filter (TASC Mar 2018 "Recursive Median Filters"). lpf=12; w=2π/lpf, α=(cos w+sin w-1)/cos w. m=median(c[i-4..i]). RM[4]=m; RM=α·m+(1-α)RM1 for i>4. v=RM from bar 4.
### ehrmo
Recursive median oscillator (same article). RM as ehrmf (lpf=12); hp=30, w2=.707·2π/hp, α2=(cos w2+sin w2-1)/cos w2; R=0 for i<6, else (1-α2/2)²(RM-2RM1+RM2)+2(1-α2)R1-(1-α2)²R2. v=R from bar 10.
### ehuchan
Ultimate Channel (Ehlers, TASC Apr 2024 Ultimate Smoother article and its channel/bands). len=20, strlen=20, mult=1. TR[0]=h-l, TR=max(h,c1)-min(l,c1).
str=US(TR,strlen), mid=US(c,len); up=mid+mult·str, lo=mid-mult·str; shown from bar max(len,strlen).
### ehubands
Ultimate Bands (same source). len=20, mult=1. mid=US(c,len); sd=sqrt(Σ_{k<len}(c[i-k]-mid[i-k])²/len); up/lo=mid±mult·sd; from bar len.
### ehacyc
Adaptive Cyber Cycle (Cybernetic Analysis ch. 9). p=hl2, alpha=.07 (for the cycle measurement). P=CPER(CYBER(p,alpha).cy); a1=2/(P[i]+1);
ac=0 (i<2), (p-2p1+p2)/4 (2≤i<7), else (1-a1/2)²(s-2s1+s2)+2(1-a1)ac1-(1-a1)²ac2 (s from CYBER). v=ac, trig=ac[i-1], shown from bar 40.
### ehcper
Cycle Period of the cyber cycle: v=CPER(CYBER(hl2,alpha=.07).cy), shown from bar 40.
### ehscyc / ehfcyc
Stochastic / Fisher Cyber Cycle (Cybernetic Analysis, "stochasticize and Fisherize"). alpha=.07, stoch=8. STZ(CYBER(hl2,alpha).cy, stoch, false/true, from=7).
### ehscg / ehfcg
Stochastic / Fisher CG oscillator (same chapter). len=10, stoch=8. STZ(CG(hl2,len), stoch, false/true, from=len-1).
### ehsrvi / ehfrvi
Stochastic / Fisher RVI (same chapter). len=10, stoch=8. STZ(RVI(len), stoch, false/true, from=first defined RVI bar).
### eharvi
Adaptive RVI (Cybernetic Analysis). alpha=.07; P=CPER(CYBER(hl2,alpha).cy); m=max(1,floor((4P+3P1+2P2+P3)/20)) (i≥6, half the weighted cycle; Ehlers' listing used lags 0,1,3,4 — we use 0..3);
when i-m+1≥3: rvi=Σ_{k<m}v1[i-k]/Σv2[i-k] (held when Σv2=0, start NaN); v=rvi, trig=v[i-1]; shown from bar 40.
### htdcper
HT_DCPERIOD: sper of HT(c,0), shown from bar 40.
### htdcphase
HT_DCPHASE: PHASE of HT(c,0), shown from bar 50 (range -45..315).
### htsine
HT_SINE (the MESA sine wave): φ=PHASE; sine=sin(φ°), lead=sin((φ+45)°), from bar 50.
### httrend
HT_TRENDMODE (TA-Lib form). From bar 50 with sper>0: m=floor(sper+.5); a=mean(c[i-m+1..i]); tl=(4a+3it1+2it2+it3)/10 then it3=it2, it2=it1, it1=a (start 0).
s=sin φ, l=sin(φ+45); tr=1; if s crosses l (s>l and s1≤l1, or s<l and s1≥l1; not on the first bar): days=0, tr=0; days+=1 (start 0); if days<.5sper: tr=0;
d=φ-φ1: if .67·360/sper<d<1.5·360/sper: tr=0; if tl≠0 and |(sp-tl)/tl|≥.015: tr=1. v=tr (step 0/1) from bar 53.
### htphasor
HT_PHASOR: inph=I1, quad=Q1 of HT(c,0), from bar 40.
### ehdualdiff
Dual differentiator period (Rocket Science for Traders ch. 7, constants as recalled): sper of HT(hl2,1), from bar 40.
### ehphacc
Phase accumulation period (Rocket Science for Traders ch. 7, constants as recalled): sper of HT(hl2,2), from bar 60.
### ehsnr
Signal-to-noise ratio (Rocket Science for Traders; constants as recalled, not checked against the printed listing). HT(hl2,0) gives I1, Q1.
range[0]=h-l; range=.1(h-l)+.9range1. If range>0 and I1²+Q1²>0: snr=.25(10log10((I1²+Q1²)/range²)+6)+.75snr1 (start 0; held otherwise). v from bar 40. Level 6 dB.
### ehacp
Autocorrelation periodogram dominant cycle: tmin=10, tmax=48 (lo=min(tmin,tmax-2)). v=DC of ACP(c,lo,tmax), shown from bar tmax+10.
### ehdft
DFT dominant cycle (TASC Jan 2007 "Fourier Transform for Traders"). p=hl2, hp=40, win=50, tmin=8, tmax=50. h=HP1(p,hp); cd=(h+2h1+3h2+3h3+2h4+h5)/12 (0 for i<5).
From bar win+4: for P=lo..tmax: a=Σ_{k<win}cd[i-k]cos(2πk/P), b=Σ cd[i-k]sin(2πk/P), pw[P]=a²+b²; mx=max pw. If mx>0: db=-10log10(.01/(1-.99pw/mx)), db=min(db,20);
for db<3: num+=P(3-db), den+=3-db. DC=num/den (held when den=0). v from bar win+10.
### ehvoss
Voss predictive filter (TASC Aug 2019 "A Peek Into The Future"). cyc=20, vpred=3, bw=.25; order=3·vpred; f1=cos(2π/cyc), g1=cos(bw·2π/cyc), s1=1/g1-sqrt(1/g1²-1).
filt=voss=0 for i≤5; filt=.5(1-s1)(c-c2)+f1(1+s1)filt1-s1·filt2; sumc=Σ_{k<order}((k+1)/order)·voss[i-(order-k)]; voss=((3+order)/2)filt-sumc. Both from bar 10.
### ehemd
Empirical mode decomposition (Ehlers & Way, TASC Mar 2010). p=hl2, cyc=20, bw=.5 (delta), emdfr=.1. β=cos(2π/cyc), γ=1/cos(4π·bw/cyc), α=γ-sqrt(γ²-1);
bp=0 for i<2, else .5(1-α)(p-p2)+β(1+α)bp1-α·bp2. Peak (start 0) = bp1 when bp1>bp and bp1>bp2; Valley likewise with <.
mean=SMA(bp,2cyc); pk=emdfr·SMA(Peak,50); vl=emdfr·SMA(Valley,50); all from bar max(2cyc,50)-1.
### ehtvigor
Trend Vigor (Cycle Analytics; fixed-period form: the book uses the measured dominant cycle, here the period is the setting cyc=20, bandwidth .1). bp=BP(c,cyc,.1), q=floor(cyc/4);
pw=Σ_{k<cyc}(bp[i-k]²+bp[i-k-q]²); ptp=2·1.414·sqrt(pw/cyc); v=clamp((c-c[i-cyc])/ptp,-2,2) when ptp>0, from bar 2cyc.
### ehccyc
Correlation Cycle (TASC Jun 2020 "Correlation As A Cycle Indicator"). cyc=20. From bar cyc-1: re=PEAR(c[i-k], cos(2πk/cyc)), im=PEAR(c[i-k], -sin(2πk/cyc)), k=0..cyc-1; each held when undefined (start 0).
### ehcangle
Correlation Angle and Market State (same article). From bar cyc-1, a starts 0: pa=a; if im≠0: a=90+atan(re/im)°, and a-=180 when im>0; if pa-a<270 and a<pa: a=pa.
state=±1 when |a-pa|<9 (−1 if a<0, else +1), else 0 (previous state starts 0). ang=a from bar cyc; tup on bars where state becomes +1, tdn where it becomes −1.
### ehtbpf
Truncated bandpass (TASC Jul 2020 "Truncated Indicators"). cyc=20, bw=.1, trlen=10. l1,g1,s1 as BP. From bar trlen+1: t[trlen+2]=t[trlen+1]=0;
for k=trlen..1: t[k]=.5(1-s1)(c[i-k+1]-c[i-k-1])+l1(1+s1)t[k+1]-s1·t[k+2]; v=t[1].
### ehfsm
Fourier series model (TASC Jun 2019 "A Fourier Series Model of the Market"). cyc=20 (fundamental F), bw=.1. b1=BP(c,F,bw), b2=BP(c,F/2,bw), b3=BP(c,F/3,bw); q_k[j]=(F/6.28)(b_k[j]-b_k[j-1]) (0 at j=0).
From bar F-1: P_k=Σ_{j=i-F+1}^{i}(b_k[j]²+q_k[j]²); if P1≠0: wave=b1+sqrt(P2/P1)b2+sqrt(P3/P1)b3 (held, start 0). roc=(F/12.57)(wave-wave[i-2]). Both from bar 2F.
### ehspb
Super Passband filter (TASC Jul 2016). fast=40, slow=60, win=50; a1=5/fast, a2=5/slow. pb=0 for i<2, else (a1-a2)c+(a2(1-a1)-a1(1-a2))c1+((1-a1)+(1-a2))pb1-(1-a1)(1-a2)pb2.
rms=sqrt(Σ_{k<win}pb²/win); keys pb, rp=+rms, rn=-rms from bar max(win-1,20).
### ehrevema
Reverse EMA (TASC Sep 2017 "The Reverse EMA Indicator"). alpha=.1, cc=1-alpha. ema[0]=c0, ema=alpha·c+cc·ema1. Stage k=1..8 with input x_k (x_1=ema, x_{k+1}=out_k):
out_k=cc^(2^(k-1))·x_k+x_k[i-1] (x_k[-1]=x_k[0]). v=ema-alpha·out_8, from bar 20.
### ehmadh
MADH (TASC Nov 2021). short=8, cyc=27 (dominant cycle); long=floor(short+cyc/2). H(x,n)=Σ_{k=1}^{n}w_k·x[i-k+1]/Σw_k with w_k=1-cos(2πk/(n+1)). v=100(H(c,short)-H(c,long))/H(c,long), from bar long-1.
### ehusi
Ultimate Strength Index (TASC Nov 2024). len=28. su=max(c-c1,0), sd=max(c1-c,0) (0 at bar 0); au=Σ_{k<4}su[i-k]/4, ad likewise (missing bars count 0);
U=US(au,len), D=US(ad,len); when U>0 and D>0: usi=(U-D)/(U+D), else held (start NaN). v from bar len.
### eharsi / ehastoch / ehacci
Adaptive RSI / stochastic / CCI (Cycle Analytics ch. 11). tmin=10, tmax=48; (f, DC)=ACP(c,lo,tmax). A ratio r is held when undefined (start 0):
RSI: m=max(1,floor(DC/2)); when i-m≥0: up=Σ_{k<m}max(f[i-k]-f[i-k-1],0), dn likewise; r=up/(up+dn) (if >0).
Stochastic: m=max(2,floor(DC)); when i-m+1≥0: r=(f-min)/(max-min) over f[i-m+1..i] (if max>min).
CCI: same m; avg=mean f over m bars, md=mean|f-avg|; r=(f-avg)/(.015md) (if md>0).
DC is read as DC+1e-9 before floor (a DC equal to one whole period must not lose a bar to rounding). v=SS(r, lo) (zero start), shown from bar tmax+10. Levels .7/.3 (RSI), .8/.2 (stochastic), ±100 (CCI).
### ehnet
Noise Elimination Technology on MyRSI (TASC Dec 2020). rsi=14, netlen=14. From bar rsi: cu=Σ_{k<rsi}max(c[i-k]-c[i-k-1],0), cd likewise; MyRSI=(cu-cd)/(cu+cd), held (start 0). rsi key=MyRSI.
From bar rsi+N-1 (N=netlen): X[a]=MyRSI[i-a+1], a=1..N; num=-Σ_{a=2}^{N}Σ_{b=1}^{a-1}sign(X[a]-X[b]); net=num/(N(N-1)/2).
### rocketrsi
RocketRSI (TASC May 2018). rsi=10, ss=10. mom=c-c[i-rsi+1] (0 for i<rsi-1); f=SS(mom,ss); from bar rsi: cu, cd over the rsi changes f[i-k]-f[i-k-1];
r=clamp((cu-cd)/(cu+cd),-.999,.999) held (start 0); v=.5ln((1+r)/(1-r)) from bar 2rsi+ss. Levels ±2.
### ehrsih
RSIH (TASC Jan 2022). len=14. From bar len: cu=Σ_{k=1}^{len}w_k·max(c[i-k+1]-c[i-k],0), cd likewise, w_k=1-cos(2πk/(len+1)); v=(cu-cd)/(cu+cd), held (start 0).
### ehelegant
Elegant Oscillator (TASC Feb 2022). ss=20 (band edge). d=c-c2 (0 for i<2); from bar 51: rms=sqrt(Σ_{k<50}d[i-k]²/50), x=tanh(d/rms) when rms>0 (else 0); 0 before bar 51.
v=SS(x,ss) (zero start), from bar 55.
### ehfdso
Fisherized Deviation-Scaled Oscillator (Ehlers, TASC Oct 2018; follows his deviation-scaled MA; the exact listing is not at hand, written from its description). len=40.
z=c-c2 (0 for i<2); f=SS(z,len/2); from bar len-1: rms=sqrt(Σ_{k<len}f²/len); x=f/rms; when |x|<2: v=.5ln((1+x/2)/(1-x/2)), else held (start NaN). Shown from bar len+2.
