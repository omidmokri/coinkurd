# spec15 — batch 15: KivancOzbilgic's and everget's open-source libraries (7 indicators)

Conventions as in spec01 (library functions of ind.js: sma, wma, ema/rma seeded with the SMA of the first n defined values,
atr = rma of true range, rsi with rma, highest/lowest, cci on hlc3, willr, mfi, uo). xo(a,b) at i: a[i]>b[i] and a[i-1]<=b[i-1]
(all four defined); xu mirrored. A signal array is 1 on firing bars, NaN elsewhere. x[i-k] reads "k bars back" (NaN before bar k).

Shared (B15):
- VAR(x,len) (the CMO-steered average of Ozeksi's OTT family): alpha=2/(len+1). On the first defined bar f, VAR=x[f]. For i>f:
  over the last 9 changes d=x[j]-x[j-1], j=i-8..i (only when i-9>=f; |d|<=1e-10·max(1,|x[j]|) counts as 0): su=sum of d>0,
  sd=sum of -d for d<0, cmo=(su-sd)/(su+sd) if su+sd>0 else 0 (also 0 when fewer than 9 changes exist); w=alpha·|cmo|;
  VAR[i]=w·x[i]+(1-w)·VAR[i-1].
- OTT(m,pct): f=m·pct/100, l=m-f, s=m+f; lp/sp = previous l/s (own values on the first bar); if m>lp: l=max(l,lp); if m<sp: s=min(s,sp);
  dir (starts 1): if dir=-1 and m>sp → 1, elif dir=1 and m<lp → -1; MT = dir=1 ? l : s; OTT = m>MT ? MT·(200+pct)/200 : MT·(200-pct)/200.
- stk(len) = 100·(c-lowest(l,len))/(highest(h,len)-lowest(l,len)), NaN if the range is 0.
- cciC(x,len) = (x-mean)/(0.015·meandev) over the last len values of x (close), NaN when meandev<=1e-12·max(1,|mean|).

### hottlott — HOTT-LOTT [KivancOzbilgic] (Anil Ozeksi's method)
len=2, pct=0.6, hllen=10. HOTT=OTT(VAR(highest(h,hllen),len),pct), LOTT=OTT(VAR(lowest(l,hllen),len),pct). Keys hott=HOTT[i-2],
lott=LOTT[i-2] (the 2-bar shift of the OTT family). buy = xo(high, hott); sell = xu(low, lott).
Doubtful: reconstructed from the published description (OTT of the n-bar highest high / lowest low, high above HOTT buys, low
below LOTT sells, sideways between); the defaults and the VAR step on the highest/lowest series are from memory of the script.

### risotto — RISOTTO [KivancOzbilgic] (Anil Ozeksi's RSI OTT)
rsi=100, len=2, pct=0.2. x=rsi(c,rsi)+1000; v=VAR(x,len); o=OTT(v,pct). Keys k=v-1000 (the VAR-smoothed RSI), ott=o[i-2]-1000.
buy = xo(k,ott); sell = xu(k,ott).
Doubtful: same construction as Stochastic OTT (the +1000 offset, VAR len 2, 2-bar shift); the defaults are from memory, not checked.

### bbpt — Bull Bear Power Trend [KivancOzbilgic] (Andreas Thalassinos)
len=50, atr=5. a=atr(atr). bull=(c-lowest(l,len))/a; bear=-(highest(h,len)-c)/a; trend=bull+bear. NaN where a<=0.
Keys bull, bear (histograms), trend; levels ±2.

### fibzone — Fibonacci Zone [KivancOzbilgic]
len=21. hh=highest(h,len), ll=lowest(l,len), r=hh-ll. f236=hh-0.236r, f382=hh-0.382r, f618=hh-0.618r, f764=hh-0.764r.
Keys hh, f236, f382, f618, f764, ll (hh–f236 is the upper zone, f382–f618 the centre, f764–ll the lower zone).

### tke — TKE Indicator [KivancOzbilgic] (Yasar Erdinc)
len=14, ema=5. mom=100·c/c[i-len]; tke=(uo(7,14,28)+mfi(len)+mom+cci(len)+rsi(len)+willr(len)+stk(len))/7 (willr in -100..0,
cci on hlc3); NaN when any part is NaN or c[i-len]=0. Keys tke, ema=ema(tke,ema). Levels 80/20 (with %R negative and momentum near 100 the neutral value is about 36, not 50).
Doubtful: the seven components are as published; the CCI source (typical price here) and willr sign are as I recall them.

### iftcombo — Inverse Fisher Transform COMBO STO+RSI+CCI v2 [KivancOzbilgic]
rsi=5, stoch=5, ccilen=5, wma=9. a=wma(0.1·(rsi(c,rsi)-50),wma); b=wma(0.1·(stk(stoch)-50),wma); d=wma(0.1·cciC(c,ccilen)/4,wma).
v=(tanh(a)+tanh(b)+tanh(d))/3 (tanh(x)=(e^2x-1)/(e^2x+1), the inverse Fisher transform). Key v, levels ±0.5, range −1…1.

### didi — Didi Index [everget] (Odir Aguiar)
short=3, mid=8, long=20. s=sma(c,short)/sma(c,mid); l=sma(c,long)/sma(c,mid). Keys s, l (level 1 = the middle average).
buy = xo(s,l) (the "agulhada"/needle up), sell = xu(s,l). The lines are kept as ratios (not ratio−1).
