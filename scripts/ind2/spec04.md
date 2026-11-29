# spec04: batch 04 formulas
Conventions: c,o,h,l,v = columns; hl2=(h+l)/2; ema/sma/rma/wma/stdev/atr/rsi/tr/obv/adx as in L (TradingView-style, SMA seed, NaN skipped, population stdev; atr = rma(tr, n), tr[0]=h-l). sum(x,n) = rolling sum, NaN until n defined values. hi/lo(x,n) = rolling max/min over n bars, NaN if any NaN. i = bar index, arrays NaN where not stated.
Filters (shared): HP2(x,per): w=0.707*2π/per, a=(cos w+sin w-1)/cos w; HP[i]=(1-a/2)²(x[i]-2x[i-1]+x[i-2])+2(1-a)HP[i-1]-(1-a)²HP[i-2]; HP[0]=HP[1]=0.
HP1(x,per): w=2π/per, a=(1-sin w)/cos w; HP[0]=0; HP[i]=0.5(1+a)(x[i]-x[i-1])+a·HP[i-1].
SS(x,per[,start]): a=exp(-1.414π/per), c2=2a·cos(1.414π/per), c3=-a², c1=1-c2-c3; F[i]=c1(x[i]+x[i-1])/2+c2F[i-1]+c3F[i-2]; F[0]=F[1]=x[0],x[1] when start='x', else 0.
Annualisation factor ann = 365*86400/barSec(t).

### amom
e=ema(c,sm=6); m=sma(c,2*len+1) (len=8); v=100*(e/m-1). (Stefenel: ratio of smoothed price to a longer anchor average.)
### aslrsi
x=ema(c,sm=5); v=rsi(x,len=14) (Wilder RSI on the smoothed price).
### aeco
len=14, fast=5, slow=32 (f=min,s=max), sig=9. From i=len: er=|c[i]-c[i-len]|/Σ_{k<len}|c[i-k]-c[i-k-1]| (0 if the sum is 0); N=f+(s-f)(1-er); al=2/(N+1). x=c-o, y=h-l. First bar (i=len): a1=a2=x, b1=b2=y. Later: a1+=al(x-a1); a2+=al(a1-a2); b1+=al(y-b1); b2+=al(b1-b2). v=100*a2/b2 (b2>0). sig=ema(v,9).
### bbimp
len=20,mult=2,sm=3. b=bb(c,len,mult); raw[i]=100*(c[i]-c[i-1])/(up-lo) (i>=1, up>lo); v=ema(raw,sm). Histogram.
### cvi
len=8. v=(c-sma(c,len))/(atr(len)*sqrt(len)) (atr>0).
### dmistoch
len=10, stoch=10, sm=3. a=adx(h,l,c,len,len); d=pdi-mdi; hh/ll=hi/lo(d,stoch); raw=(d-ll)/(hh-ll)*100 (50 if hh==ll); v=sma(raw,sm).
### projosc
len=14, sm=3. Projection bands (see projb) up/lo; v=100*(c-lo)/(up-lo) (up>lo); sig=ema(v,sm).
### projb
len=14. For window of len bars ending at i, slope bh (bl) = least-squares slope of highs (lows) against k=0..len-1 (k=len-1 is bar i). up=max_k(h[i-len+1+k]+bh*(len-1-k)); lo=min_k(l[...]+bl*(len-1-k)).
### szo
len=14. R[i]=+1 if c[i]>c[i-1] else -1 (i>=1); v=100*ema(R,len).
### stiff
len=100, win=60, sm=3. bound=sma(c,len)-0.2*stdev(c,len); ab=1 if c>bound else 0; v=ema(sum(ab,win)*100/win, sm).
### vqi
fast=9, slow=200. For i>=1: tr=true range, rg=h-l; if tr>0 and rg>0: vq=((c-c[i-1])/tr+(c-o)/rg)/2 else vq keeps the previous value (0 at start). vqi=|vq|*((c-c[i-1])+(c-o))/2; cum=running sum from i=1 (cum[0] NaN). Outputs cum, fast=sma(cum,fast), slow=sma(cum,slow).
### volr
len=14. v=tr/ema(tr,len) (i>=1).
### obvosc
len=20. v=obv(c,v)-ema(obv,len).
### cumrsi
rsi=2, len=2. v=sum(rsi(c,2),2).
### ibs
sm=3. v=(c-l)/(h-l) where h>l; s=sma(v,sm).
### clv
v=((c-l)-(h-c))/(h-l) where h>l.
### cgosc
len=10, s=hl2. v[i]=(len+1)/2 - Σ_{k<len}(k+1)s[i-k]/Σs[i-k] (k=0 is the current bar). trig[i]=v[i-1].
### cyber
alpha=0.07, p=hl2. sm[i]=(p+2p1+2p2+p3)/6 (i>=3). cy[i]=0 for i<2; (p-2p1+p2)/4 for 2<=i<7; else (1-α/2)²(sm-2sm1+sm2)+2(1-α)cy1-(1-α)²cy2. v=cy for i>=3 (NaN before), trig[i]=cy[i-1] for i>=4.
### roof
hp=48, ss=10. v=SS(HP2(c,hp),ss) with zero start, NaN for i<3.
### ebsw
hp=40, ss=10. f=SS(HP1(c,hp),ss) zero start. wave=(f+f1+f2)/3; pwr=(f²+f1²+f2²)/3; v=wave/sqrt(pwr) (pwr>0), i>=3.
### univ
ss=20. wn[i]=(c[i]-c[i-2])/2 (0 for i<2); f=SS(wn,ss) zero start; pk=0.991*pk (pk starts 0), if |f|>pk then pk=|f|; v=f/pk for i>=3 (pk>0).
### reflex
len=20. f=SS(c,max(2,len/2),start='x'); from i=len: slope=(f[i-len]-f[i])/len; sm=Σ_{k=1..len}(f[i]+k·slope-f[i-k])/len; ms=0.04sm²+0.96ms (ms starts 0, updated each bar from i=len); v=sm/sqrt(ms).
### tflex
len=20. same f; sm=Σ_{k=1..len}(f[i]-f[i-k])/len; ms as reflex; v=sm/sqrt(ms).
### decosc
hp=125, hp2=100. v=100*(HP2(c,hp2)-HP2(c,hp))/c for i>=3.
### cti
len=20. Pearson correlation between c[i-len+1..i] and k=0..len-1 (k increases with time); clamp to [-1,1].
### eacgo
dc[i] = dominant cycle period from the homodyne discriminator (see UNSURE; Ehlers' formulas; integer floor(smoothPeriod+0.5), NaN for i<32) on s=hl2. m=clamp(round(dc/2),2,25). v=(m+1)/2-Σ_{k<m}(k+1)s[i-k]/Σs[i-k]; trig[i]=v[i-1].
### eot
hp=100, ss=10, k1=0.8, k2=0.4. f=SS(HP2(c,hp),ss); pk=0.991*pk, if |f|>pk pk=|f|; x=f/pk (i>=3). q1=(x+k1)/(k1·x+1); q2=(x+k2)/(k2·x+1) (Ehlers' quotient transform, K=0.8 and 0.4).
### esam
ss=10. dc as in eacgo (on hl2). mo[i]=c[i]-c[i-dc[i]] where dc defined (0 before the first such bar); f=SS(mo,ss) zero start; v=f from (first defined bar)+3.
### fdi
len=16; hf=floor(len/2); w=2hf. N1=(max h-min l over last hf bars)/hf; N2 same over the hf bars before them; N3=(max h-min l over all w bars)/w. v=clamp((ln(N1+N2)-ln N3)/ln 2, 1, 2).
### dco
len=20. v=100*(c[i-sh]-sma(c,len)[i])/sma[i], sh=floor(len/2)+1.
### hcc
scl=10, scm=1, mcl=30, mcm=3. For length n: hf=max(1,floor(n/2)); m=sma(c,hf); a=atr(hf); channel at bar i = m[i-hf] ± mult·a[i-hf] (a lagged copy: displaced forward by hf bars). Outputs su/sl (n=scl, scm), mu/ml (n=mcl, mcm).
### atrp
len=14. v=100*atr/c.
### chvol
len=10, roc=10. e=ema(h-l,len); v=100*(e[i]-e[i-roc])/e[i-roc].
### ulcer
len=14. hh=highest(c,len); R=100*(c-hh)/hh; v=sqrt(sma(R²,len)).
### seb
len=21, mult=2, sm=3. Per window of len closes: OLS line y=a+bk (k=0..len-1); fit=a+b(len-1); se=sqrt(Σresid²/(len-2)). mid=sma(fit,sm); w=sma(se,sm); up/lo=mid±mult·w.
### parkv
len=30. term=ln(h/l)²/(4 ln2); v=100*sqrt(max(0,sma(term,len)))*sqrt(ann).
### gkv
len=30. term=0.5·ln(h/l)²-(2ln2-1)·ln(c/o)²; v=100*sqrt(max(0,sma(term,len)))*sqrt(ann).
### yzv
len=30. oo=ln(o/c[i-1]), cc=ln(c/o), rs=ln(h/c)ln(h/o)+ln(l/c)ln(l/o). Over last len bars: σo²,σc² = sample variances (n-1) of oo, cc; σrs²=mean(rs); k=0.34/(1.34+(len+1)/(len-1)); v=100*sqrt(max(0,σo²+kσc²+(1-k)σrs²))*sqrt(ann).
### atrb
len=20, atr=14, mult=2. mid=sma(c,len); up/lo=mid±mult·atr(14).
### starc
len=6, atr=15, mult=2. mid=sma(c,6); up/lo=mid±2·atr(15).
### fcb
n=2. Williams fractal at bar j: h[j]>h[j±k] (k=1..n) for highs, l[j]<l[j±k] for lows. At bar i the pivot j=i-n is tested (j>=n); up=most recent confirmed fractal high, lo=most recent fractal low (step lines, NaN until the first).
### accb
len=20, mult=4. w=mult(h-l)/(h+l); up=sma(h(1+w),len); lo=sma(l(1-w),len); mid=sma(c,len).
### kco
len=10, mult=1. tp=(h+l+c)/3; mid=sma(tp,len); w=sma(h-l,len); up/lo=mid±mult·w.
### autoenv
len=26, win=100, mult=2.7. e=ema(c,26); dv=c-e; sd=stdev(dv,win); up/lo=e±mult·sd.
### variance
len=20. v=stdev(c,len)² (population).
### therm
len=22, mult=3. t[i]=0 if h<h1 and l>l1 (inside bar) else max(|h-h1|,|l-l1|) (i>=1); ma=ema(t,len); hot=t where t>mult·ma else NaN.
### tmf
len=21. th=max(h,c1), tl=min(l,c1); adv=v·((c-tl)-(th-c))/(th-tl) (0 if th==tl), i>=1; v=rma(adv,len)/rma(v,len).
### vzo
len=14. R=+v if c>c1 else -v; v=100*ema(R,len)/ema(v,len).
### pzo
len=14. R=+c if c>c1 else -c; v=100*ema(R,len)/ema(c,len).
### nvi
len=255. nvi[0]=1000; if v>=... for i>=1: if v[i]<v[i-1] nvi=nvi*c/c1 else nvi unchanged. ma=ema(nvi,len).

## Homodyne discriminator (eacgo, esam)
sm=(4p+3p1+2p2+p3)/10; adj=0.075·per1+0.54; de=(.0962sm+.5769sm2-.5769sm4-.0962sm6)·adj; q1=same filter on de ·adj; i1=de[3 back]; jI,jQ = same filter on i1, q1 (·adj); i2=0.2(i1-jQ)+0.8·i2_1; q2=0.2(q1+jI)+0.8·q2_1; re=i2·i2_1+q2·q2_1, im=i2·q2_1-q2·i2_1, each smoothed 0.2x+0.8x1; pr=2π/atan(im/re) (0 if either is 0), limited to [0.67,1.5]×previous (if previous>0), then to [6,50]; per=0.2pr+0.8per1; sp=0.33per+0.67sp1; dc=floor(sp+0.5), NaN for i<32. All states start at 0.

## SKIPPED
none

## UNSURE
- amom: Stefenel's exact anchor/threshold form; used 100*(EMA(c,6)/SMA(c,17)-1).
- aslrsi: Apirine's Slow RSI smoothing form (here RSI of an EMA(5) of the close).
- aeco: Blau's adaptive scheme; here the smoothing length adapts with Kaufman's efficiency ratio between fast and slow.
- bbimp: LazyBear's exact definition; here price change over band width, EMA-smoothed.
- cvi: Chartmill normalisation (here ATR*sqrt(len) with a simple average of the close, len 8).
- szo: Khalil's SZO may use extra smoothing; here 100*EMA(+1/-1).
- esam, eacgo, eot: LazyBear/Ehlers variants (length from dominant cycle/2, momentum over one cycle, quotient constants k1=.8 k2=.4).
- decosc: the two high-pass periods (125 and 100) from memory of Ehlers' article.
- hcc: displaced averages and ATR multiples follow the common clone (SMA(n/2) and ATR(n/2) shifted forward n/2 bars).
- autoenv: width taken as 2.7 standard deviations of (close - EMA) over 100 bars rather than a percentile fit.
- aeco/vqi etc. start values (first bar) are set as written above.
