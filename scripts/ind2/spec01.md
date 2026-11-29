# spec01 — batch 01 (50 indicators)

Conventions. `ema/sma/rma/wma/stdev/highest/lowest/atr/rsi/cci/adx/hma/vwma/dema/linreg/sum/prank` are the library functions of ind.js (TradingView-compatible: ema/rma seeded with the SMA of the first n defined values; stdev population; atr = rma of true range, TR[0] = h-l; rsi uses rma; NaN inputs are skipped by the averages, windows containing NaN give NaN in sma/wma/sum/highest-style functions). `hlc3=(h+l+c)/3`, `hl2=(h+l)/2`. "cross up(a,b)" = a[i]>b[i] and a[i-1]<=b[i-1]. A signal array holds 1 on firing bars, NaN otherwise. `trail(dir,x)`: key `up` = x where dir>0 else NaN; key `dn` = x where dir<=0 else NaN (only where x is defined). Pivot high at bar j with (left,right): h[j] > h[j-k] for k=1..left and h[j] >= h[j+k] for k=1..right; pivot low mirrored (< and <=); a pivot is known at bar j+right.

### lorentz
Features per bar (all defined needed): f1=rsi(c,14); f2=rsi(c,9); f3=clamp((cci(h,l,c,20)+200)/4,0,100); f4=adx(h,l,c,20,20).adx; f5=clamp((wt+100)/2,0,100) where ap=hlc3, esa=ema(ap,10), d=ema(|ap-esa|,10), ci=(ap-esa)/(0.015 d) (only d>0), wt=ema(ci,11). Label y[j]=sign(c[j+4]-c[j]) (+1,-1,0). For bar i: candidates j = multiples of 4 with max(0,i-kback) <= j <= i-4 and features defined; distance = sum over 5 features of ln(1+|f_i-f_j|); take the knn (default 8) nearest (ties: earlier insertion first); pred = sum of their labels. State: pred>=th → 1, pred<=-th → -1, else keeps previous, with th=max(1,ceil(m/2)) where m = number of neighbours found (th=4 for knn=8; i.e. 75% of the neighbours must agree; added because the plain majority flipped every ~5 bars). `buy`=1 when state changes to +1 from -1 (not from the initial 0); `sell` likewise to -1. Defaults knn=8, kback=500. No lines.

### wae
m=ema(c,fast)-ema(c,slow) (20,40). v[i]=(m[i]-m[i-1])*waes (150). e=bb upper-lower of close (len 20, mult 2, population stdev). dz=rma(TR,100)*3.7. Keys v (hist, signed), e, dz.

### vmcb
ap=hlc3; esa=ema(ap,n1=9); d=ema(|ap-esa|,n1); ci=(ap-esa)/(0.015 d) if d>0; wt1=ema(ci,n2=12); wt2=sma(wt1,smooth=3); vw=wt1-wt2. Money flow raw=(c-o)/(h-l)*150 (0 if h==l); mf=sma(raw,len=60)-2.5. buy: cross up(wt1,wt2) and wt2<=-53; sell: cross down and wt2>=53.

### sqzpro
BB=bb(c,len=20,mult=2); ma=sma(c,len); rg=sma(TR,len). Squeeze grade (checked in this order, a bar gets exactly one of the 4 dot keys, value 0): `o` if BB.lo>ma-rg*1 and BB.up<ma+rg*1; else `r` if inside 1.5; else `k` if inside 2.0; else `g`. Histogram v=linreg(src,len,0) with src=c-((highest(h,len)+lowest(l,len))/2+ma)/2.

### tmagic
cc=cci(h,l,c,20); at=sma(TR,5). up=l-at*mult(1); dn=h+at*mult. mt[i]= cc>=0 ? (up<mt[i-1] ? mt[i-1] : up) : (dn>mt[i-1] ? mt[i-1] : dn); the first value (prev NaN) is up or dn. dir=+1 if cc>=0 else -1. Keys up/dn = trail(dir, mt). buy: dir turns +1 from -1; sell: turns -1 from +1.

### ott
Source close. VAR: up[i]=max(c[i]-c[i-1],0), dn[i]=max(c[i-1]-c[i],0), su=sum(up,9), sd=sum(dn,9), cmo=|su-sd|/(su+sd) (0 if the sum is 0 or undefined); alpha=2/(len+1) (len=2); VAR[i]=alpha*cmo*c[i]+(1-alpha*cmo)*VAR[i-1], VAR[0]=c[0] (first bar: seed = c[0], then the formula applies on bar 0 too). fark=VAR*pct*0.01 (pct 1.4). Stops (B1.stops): l=VAR-fark, s=VAR+fark; lp,sp = previous l,s (own values on the first bar); if VAR>lp: l=max(l,lp); if VAR<sp: s=min(s,sp); dir starts 1; if dir==-1 and VAR>sp(prev, before update) → 1; elif dir==1 and VAR<lp(prev) → -1; MT=dir==1?l:s. OTT = VAR>MT ? MT*(200+pct)/200 : MT*(200-pct)/200. Keys ott, var. buy: VAR[i]>OTT[i-2] and VAR[i-1]<=OTT[i-3]; sell mirrored (OTT is used 2 bars back as in the original).

### pmax
m=ema(hl2,len=10); at=atr(h,l,c,atr=10); f=at*mult(3); same B1.stops as OTT with (m,f). Keys up/dn = trail(dir, line), ma=m. buy: cross up(m, line); sell: cross down.

### twinrf
For (per,mult) = (27,1.6) and (rf2per 55, rf2mult 2): ad=|c[i]-c[i-1]|; r=ema(ema(ad,per),2*per-1)*mult; filter f: first defined bar f=c; then if c>f_prev: t=c-r; f=(t<f_prev ? f_prev : t); else t=c+r; f=(t>f_prev ? f_prev : t). fl=(f1+f2)/2 (both defined). upw/dnw counters: fl>fl[i-1] → upw++, dnw=0; fl<fl[i-1] → dnw++, upw=0. longCond = c>fl and c!=c[i-1] and upw>0; shortCond = c<fl and c!=c[i-1] and dnw>0. ini = longCond?1: shortCond?-1: ini. buy: longCond and previous ini==-1; sell: shortCond and previous ini==1. dir = fl>=fl[i-1] ? 1 : -1; keys up/dn = trail(dir, fl). (Output starts the second bar where fl is defined.)

### coral
cd=ccd(0.4), di=(len-1)/2+1 (len 21), c1=2/(di+1), c2=1-c1. Six cascaded filters s0=c1*close+c2*s0prev, s_k=c1*s_{k-1}+c2*s_kprev, all seeded with close[0]. k3=3(cd²+cd³); k4=-3(2cd²+cd+cd³); k5=3cd+1+cd³+3cd²; k6=-cd³. value=k6*s5+k3*s4+k4*s3+k5*s2, reported from bar index >= len. dir=+1 if value>=prev else -1; keys up/dn trail.

### imacd
src=hlc3; hi=rma(h,34); lo=rma(l,34); mi=dema(src,34)=2*ema-ema(ema). md=mi>hi ? mi-hi : mi<lo ? mi-lo : 0. sb=sma(md,9). Keys md (hist), sb.

### sslh
(hma = Hull MA with the last WMA length round(sqrt(len)) as in TradingView; wma(2*wma(x,floor(len/2))-wma(x,len), round(sqrt(len))).) bs=hma(c,60); at=atr(14). State st: if c>bs+at*0.2 → 1; elif c<bs-at*0.2 → -1; else unchanged; before any breakout st reports 1. Keys bu/bd = trail(st, bs). SSL: hh=hma(h,60), ll=hma(l,60); hv=c>hh?1:c<ll?-1:hv(prev,start 0); su = hv<0 ? ll : hh; sd = hv<0 ? hh : ll. buy: hv turns 1 (prev !=1) and c>bs; sell: hv turns -1 (prev != -1) and c<bs.

### qqemod
QQE(rsiLen=6, sf=5, factor): r=ema(rsi(c,6),5); a[i]=|r[i-1]-r[i]|; dar=ema(ema(a,11),11)*factor (wilders=2*6-1); per bar: nl=r-dar, ns=r+dar; lb=(r[i-1]>lb[i-1] and r>lb[i-1]) ? max(lb[i-1],nl) : nl; sb=(r[i-1]<sb[i-1] and r<sb[i-1]) ? min(sb[i-1],ns) : ns (first bar: nl/ns); trend: if Pine cross(r, sb[i-1]) (either direction using sb[i-2],r[i-1]) → 1; elif cross(lb[i-1], r) (either direction, lb[i-2], r[i-1]) → -1; else keep (start 1); tl = trend==1 ? lb : sb. QQE1 uses factor qqe=3, QQE2 factor qqe2=1.61. x=tl1-50; basis=sma(x,50); dev=0.35*stdev(x,50); upper=basis+dev, lower=basis-dev. v=r2-50 (hist); tl=tl2-50. green = v>3 and r1-50>upper; red = v<-3 and r1-50<lower. buy fires on the first bar of a green run, sell on the first bar of a red run.

### ewo
v = sma(hl2,5) - sma(hl2,35).

### lrsi
gamma=0.5; L0=(1-g)x+g L0p; L1=-g L0 + L0p + g L1p; L2=-g L1 + L1p + g L2p; L3=-g L2 + L2p + g L3p (all previous values seeded with close[0]). cu = sum of positive (L0-L1, L1-L2, L2-L3), cd = sum of the magnitudes of negative ones (a difference >=0 counts to cu); value=cu/(cu+cd) (0.5 if both 0). Output starts at bar index 5.

### rsidiv
r=rsi(c,14). Pivot low of r at j (left 5, right 5) found at bar j+5; previous pivot low at pj: if 5<=j-pj<=60 and r[j]>r[pj] and low[j]<low[pj] → bull[j]=1 (placed on the pivot bar j). Pivot high: 5<=j-ph<=60, r[j]<r[ph], high[j]>high[ph] → bear[j]=1. Previous pivot is updated at every pivot (also when no divergence). rp=5.

### tdseq
bs = count of consecutive bars with c<c[i-4] (reset to 0 otherwise); ss likewise with c>c[i-4]. s9b[i]=1 when bs==9 exactly (counting continues beyond 9 without firing again); s9s likewise. Countdown: when s9b fires: buy countdown starts (cnt=0, c8 unset) and the sell countdown is cancelled; s9s starts the sell countdown and cancels the buy one. On each bar i>=2 (including the setup bar itself): buy countdown: if c[i]<=l[i-2]: if cnt<12 → cnt++ (when cnt becomes 8, c8=c[i]); else (cnt==12) if l[i]<=c8 → c13b[i]=1 and the countdown ends. Sell countdown: c[i]>=h[i-2]; qualifier h[i]>=c8.

### t3
e1..e6 = six successive ema(·,len=5) of close; a=t3vf(0.7); c1=-a³; c2=3a²+3a³; c3=-6a²-3a-3a³; c4=1+3a+a³+3a²; T3=c1*e6+c2*e5+c3*e4+c4*e3. dir=+1 if T3>=prev else -1; keys up/dn trail.

### vidya
cmo=|su-sd|/(su+sd) with su/sd=sum of positive/negative close changes over vlen=9 bars (0 if denominator 0); alpha=2/(len+1) (len 9); V=alpha*cmo*c+(1-alpha*cmo)*Vprev, first V=c at the first bar where su/sd are defined. dir=+1 if V>=prev; keys up/dn trail.

### mavilim
Lengths: l0=mvf(3), l1=mvs(5), l_k=l_{k-1}+l_{k-2} → 3,5,8,13,21,34. x = six successive wma of close with those lengths. dir=+1 if x>=prev else -1; keys up/dn trail.

### ppst
P=left (2). At bar i, j=i-P: if pivot high at j (left=right=P) pv=h[j]; elif pivot low pv=l[j]. center: first pivot → pv; later center=(2*center+pv)/3. at=atr(10). up=center-mult*at, dn=center+mult*at (mult 3). TUp[i] = c[i-1]>TUp[i-1] ? max(up,TUp[i-1]) : up; TDown[i] = c[i-1]<TDown[i-1] ? min(dn,TDown[i-1]) : dn (first value: up/dn). Trend: c>TDown[i-1] → 1; elif c<TUp[i-1] → -1; else keep (start 1). line = trend==1 ? TUp : TDown. buy/sell on trend flips (only when TUp[i-1] defined).

### st3
Three supertrends from the library (atr period l1,l2,l3 = 10,11,12; factor stm1..3 = 1,2,3). Keys u1/d1... = trail(-dir, line) (library dir -1 = up-trend). buy: all three up (sum of library dirs == -3) when the combined state was down (+3); sell the reverse. Combined state starts 0 and holds in disagreement.

### tlb
P=len (14), at=atr(P), slope=at/P*mult (mult 1). At bar i, j=i-P: pivot high at j (left=right=P) → upper=h[j], slopePh=slope[i]; otherwise upper -= slopePh. Pivot low → lower=l[j], slopePl=slope[i]; otherwise lower += slopePl. Plotted: up = upper - slopePh*P, lo = lower + slopePl*P (the line value on the current bar). upos = 0 on a high-pivot bar, else (c > up ? 1 : upos); dpos = 0 on a low-pivot bar, else (c < lo ? 1 : dpos). buy when upos rises 0→1; sell when dpos rises 0→1.

### techr
Votes in {-1,0,+1}. MA group (15): ema and sma of close for 10,20,30,50,100,200, ichimoku(9,26,52) base line, vwma(c,v,20), hma(c,9); vote +1 if c>MA, -1 if c<MA. ma = mean of the 15 votes (output only where all 15 exist). Oscillator votes (each only if defined): RSI14 (+1: <30 and rising; -1: >70 and falling); Stoch(14,3,3) k,d (+1: k<20,d<20,k>d; -1: k>80,d>80,k<d); CCI20 (+1: <-100 and rising; -1: >100 and falling); ADX(14,14) (+1: adx>20 and +DI crosses up -DI; -1: adx>20 and +DI crosses below -DI); AO=sma(hl2,5)-sma(hl2,34) (+1: AO>0 and AO[1]<0, or AO>0 rising with AO[2]>AO[1]; -1 mirror); Momentum10 = c-c[10] (+1 rising, -1 falling vs previous bar); MACD(12,26,9) macd>signal → +1, < → -1; Williams %R 14 (+1: <-80 and rising; -1: >-20 and falling); Bull/Bear power with ema13 (+1: ema13 rising, bear=l-ema13<0 and rising; -1: ema13 falling, bull=h-ema13>0 and falling); Ultimate Oscillator (7,14,28) (+1 >70, -1 <30). osc = mean of the defined osc votes; all=(ma+osc)/2. buy: all crosses up 0.5; sell: crosses down -0.5.

### lrc
For each bar i>=len-1 fit the least-squares line to the last len closes (x=0..len-1); mid = fitted value at the last bar; sd = sqrt(mean of squared residuals of that fit) (population); up/lo = mid ± mult*sd (len 100, mult 2).

### autofib
Pivots with left=right=len(10) found at bar j+len. Swing list: first pivot starts b; a new pivot of the same type as b replaces b.v only if more extreme (higher high / lower low), otherwise ignored; an opposite pivot makes a=b, b=new. When a and b exist: level r = b.v - r*(b.v - a.v) for r in 0,0.236,0.382,0.5,0.618,0.786,1 (keys f0,f236,f382,f5,f618,f786,f1); constant until the swing changes.

### pivhl
Pivot highs/lows with (left,right)=(10,10). ph[j]=1/pl[j]=1 on the pivot bar j (known at j+right; rp=10). hi/lo = price of the last pivot high/low known at bar i (set at confirmation bar j+right), NaN before the first.

### vstop
at=atr(len=20); am=at*mult(2); src=close. State mx,mn (running highest/lowest close since the last flip, from the first defined bar), stop (starts 0), upt (starts true). Each bar: mx=max(mx,c), mn=min(mn,c); stop = upt ? max(stop, mx-am) : min(stop, mn+am); upt_new = c-stop>=0; if upt_new != upt: mx=mn=c, stop = upt_new ? mx-am : mn+am (signals buy/sell on that bar when a previous direction exists). Keys up/dn = trail(dir, stop).

### cks
p=len(10), x=mult(1), q=smooth(9). at=atr(p); fh=highest(h,p)-x*at; fl=lowest(l,p)+x*at; ss=highest(fh,q) (short stop, red); sl=lowest(fl,q) (long stop, green); both require a fully defined window.

### follow
bb=bb(c,21,1); at=atr(5). sg = c>bb.up ? 1 : c<bb.lo ? -1 : 0. v = sg==1: l-at, and if trend==1 and v<prev then prev; sg==-1: h+at, and if trend==-1 and v>prev then prev; sg==0: prev (needs a previous value). tl=v. trend: v>prev → 1, v<prev → -1 else keep (start 0, plotted as +1). buy when trend becomes 1 from -1, sell reverse. Keys up/dn trail(dir, tl).

### gannhl
sh=sma(h,len=3), sl=sma(l,len). d = c[i]>sh[i-1] ? 1 : c[i]<sl[i-1] ? -1 : 0 (previous bar's averages); hv=d if d else hv. Line = hv==-1 ? sh[i] : sl[i]; defined once hv != 0. Keys up/dn = trail(hv, line).

### nrtr
at=atr(len=40), k=at*mult(2). First defined bar: trend=1, hp=c, nr=c-k. Trend 1: hp=max(hp,c); nr=max(nr,hp-k); if c<nr → trend -1, lp=c, nr=lp+k, sell. Trend -1: lp=min(lp,c); nr=min(nr,lp+k); if c>nr → trend 1, hp=c, nr=hp-k, buy. Line nr; keys up/dn trail(trend, nr).

### vfi
ty=hlc3; inter=ln(ty)-ln(ty[i-1]); vi=stdev(inter,30); va=sma(volume,len=130) shifted one bar (value of bar i-1); cut=coeff(0.2)*vi*close; vc=min(volume, va*vfic(2.5)); mf=ty-ty[i-1]; vcp = mf>cut ? vc : mf<-cut ? -vc : 0; v=sum(vcp,len)/va (only va>0); s=ema(v,sig=5).

### wwv
dir[i]=sign(c[i]-c[i-1]) (keeps previous dir when equal). acc = acc+volume if dir equals previous dir else volume (reset). v=dir*acc. Starts at bar 1.

### kvo
ty=hlc3; sv = (ty-ty[i-1]>=0) ? volume : -volume (from bar 1); v=ema(sv,34)-ema(sv,55); s=ema(v,13).

### mama
price=hl2. Ehlers' MAMA with fastlimit mamaf(0.5), slowlimit mamas(0.05): smooth=(4p+3p1+2p2+p3)/10; detrender=(0.0962 sm+0.5769 sm[2]-0.5769 sm[4]-0.0962 sm[6])*(0.075*period[1]+0.54); Q1 = same filter of detrender; I1=detrender[3]; jI = same filter applied to I1 (i.e. detrender[3],[5],[7],[9]); jQ = same filter on Q1; I2=0.2(I1-jQ)+0.8 I2p; Q2=0.2(Q1+jI)+0.8 Q2p; Re=0.2(I2*I2p+Q2*Q2p)+0.8 Rep; Im=0.2(I2*Q2p-Q2*I2p)+0.8 Imp; period=2π/atan(Im/Re) if Im,Re!=0 (and atan!=0) else previous; period=min(period,1.5 prev), max(.,0.67 prev) (when prev>0); clamp 6..50; period=0.2 period+0.8 prev. phase=atan(Q1/I1) in degrees (previous phase if I1==0); deltaPhase=max(phase[1]-phase,1); alpha=max(fast/deltaPhase, slow); MAMA=alpha*price+(1-alpha)*MAMAp; FAMA=0.5 alpha MAMA+(1-0.5 alpha) FAMAp; MAMA/FAMA seeded with price[0]; all unavailable history terms (indices <0) count as 0; first output at bar 6.

### frama
P=len rounded down to even (16), H=P/2, price=hl2. N1=(max h - min l over last H bars)/H; N2 = same over the H bars before; N3=(max of both - min of both)/P. D=(ln(N1+N2)-ln(N3))/ln2; alpha=exp(w(D-1)), w=ln(2/(slow+1)), clamped to [2/(slow+1), 2/(fast+1)] (fast=1, slow=200). F=alpha*price+(1-alpha)*Fp, first F=price at bar P-1. If N1+N2<=0 or N3<=0 alpha=2/(slow+1). Keys up/dn trail(sign of change).

### jma
Public simplified JMA: beta=0.45(len-1)/(0.45(len-1)+2); alpha=beta^jpow; phaseRatio = jph<-100 ? 0.5 : jph>100 ? 2.5 : jph/100+1.5 (len 7, jph 50, jpow 2). Seed e0=jma=close[0], e1=e2=0. e0=(1-alpha)c+alpha e0; e1=(c-e0)(1-beta)+beta e1; e2=(e0+phaseRatio e1-jma_prev)(1-alpha)²+alpha² e2; jma=e2+jma_prev. Keys up/dn trail on direction of jma.

### zlema
lag=round((len-1)/2) (len 20 → 10, JS rounding half up); data=2c[i]-c[i-lag] (from bar lag); v=ema(data,len).

### itrend
p=hl2, a=ialpha(0.07). For i<7: it=(p+2p1+p2)/4 (internal, hidden); i>=7: it=(a-a²/4)p+0.5a²p1-(a-0.75a²)p2+2(1-a)it1-(1-a)²it2. Outputs are NaN for the first 7 bars. trigger tr=2it-it[2].

### ssf
2-pole super smoother: a1=exp(-√2π/len), c2=2a1cos(√2π/len), c3=-a1², c1=1-c2-c3 (len 20); f[i]=c1(c[i]+c[i-1])/2+c2 f[i-1]+c3 f[i-2]; f[-1],f[-2]=c[0] (and c[-1]=c[0]); first two bars hidden (NaN). Keys up/dn trail on direction.

### nwrq
Rational-quadratic kernel: w(k)=(1+k²/(2 r h²))^(-r) with h=bw(8), r=nwr(8). v[i]=sum_{k=0..min(i,250)} c[i-k] w(k) / sum w(k); output from bar 10. dir=+1 if v>=prev. buy: v[i]>v[i-1] and v[i-1]<=v[i-2]; sell mirrored (slope turns).

### gch
poles P (4), per (144): beta=(1-cos(2π/per))/(1.414^(2/P)-1); a=-beta+sqrt(beta²+2beta). f[i]=a^P x[i]+sum_{k=1..P} s_k C(P,k)(1-a)^k f[i-k] with s_k=(-1)^(k+1), f[<0]=x[0]. Applied to x=hlc3 (f) and to the true range (r). hi=f+r*mult(1.414), lo=f-r*mult. Keys up/dn = trail(sign of f change, f).

### bbwp
bbw=(upper-lower)/basis of bb(c,len=13,mult=1). v=prank(bbw,lb=252) (percent of the previous 252 values <= current); ma=sma(v,bbsm=5).

### fibb
src=hlc3; b=vwma(src,volume,200); sd=stdev(src,200); upper_r=b+r*3*sd, lower_r=b-r*3*sd for r in .236,.382,.5,.618,.764,1 (keys u236,u382,u5,u618,u764,u1,d236...). A lower-band value <= 0.25*b is not drawn (NaN) so it stays on the price scale.

### sha
eo,eh,el,ec=ema of o,h,l,c (len 10). haC=(eo+eh+el+ec)/4; haO = first (eo+ec)/2, then (haO_prev+haC_prev)/2. so=ema(haO,smooth=10), sc=ema(haC,smooth). Key o=so; cu=sc where sc>=so else NaN; cd=sc where sc<so.

### ifrsi
v1=0.1(rsi(c,5)-50); v2=wma(v1,9); v=(e^{2 v2}-1)/(e^{2 v2}+1).

### rsx
Jurik RSX (public port). len=14; f18=3/(len+2), f20=1-f18. v8=100*(c-c[i-1]). Stage(s,x): s1=f20 s1+f18 x; s2=f18 s1+f20 s2; out=1.5 s1-0.5 s2. Chain A: vC=st0(v8); v10=st1(vC); v14=st2(v10). Chain B: v18=st3(|v8|); v1C=st4(v18); v20=st5(v1C). rsx=clamp(v20>0 ? (v14/v20+1)*50 : 50, 0, 100). All stage states start at 0 from bar 1; output from bar index len.

### pmo
roc=(c/c[i-1]-1)*100; ce(x,n): recursive with multiplier 2/n seeded with the first value (no SMA seed). a=ce(roc,35)*10; pmo=ce(a,20) hidden for i<35; signal=ema(pmo,10).

### dmi
adx(h,l,c,len=14,smooth=14) of the library: keys adx, pdi, mdi.

### picycle
Days → bars: n=max(1,round(days*86400/barSec)). a=sma(c,n(111d)); b=mult(2)*sma(c,n(350d)). The lengths are NOT capped to the available bars (a prefix must give the same values as the full series). top=1 where a crosses up b.

## SKIPPED
none.

## UNSURE
- lorentz: the original adds filters (volatility, regime, ADX, kernel); we use the plain kNN prediction with step-4 sampling, 5 features scaled to 0..100. The published script adds more filters; our flip rate is about one per 16 bars on BTC 1d.
- wwv: wave direction by close-to-close sign (traditional method); the original has an optional ATR/threshold zigzag method.
- tmagic: signals use the CCI sign flip (colour change); the original may use close crossing the line.
- follow: the trailing ratchet is applied only while the current trend matches the signal (the exact original ratchet condition is not documented).
- sslh: simplified (baseline channel colour, SSL1 channel, signals); the exit ATR trail of the original is not drawn.
- vmcb: only the WaveTrend, money flow and WT cross signals; the Stoch RSI/RSI parts and divergence marks are not drawn.
- techr: our own rule set modelled on TradingView's Technical Ratings (no Stochastic RSI; 15 MAs + 10 oscillators).
- tdseq: no TDST/perfection/risk lines; the countdown qualifier uses the 8th count bar's close.
- mama/jma/rsx: public re-implementations; first ~50 bars are still converging.
- ott: VAR seeded with close[0] instead of 0 (Pine's nz start).
- qqemod: uses the same RSI/smoothing lengths for both QQE lines.
