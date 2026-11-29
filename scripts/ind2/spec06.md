# Batch 06 spec (49 indicators)

Conventions. SMA/EMA/RMA/stdev(population)/highest/lowest/ATR(Wilder RMA of true range, tr[0]=h-l)/RSI/MFI/CCI/Stoch/Willr/OBV/MACD/BB/Keltner/Donchian/Ichimoku are the TradingView-compatible ind.js ones (MA seeded with the SMA of the first n values, NaN before). `xo(a,b,i)` = a[i]>b[i] and a[i-1]<=b[i-1] (both defined); `xu` the mirror (a[i]<b[i], a[i-1]>=b[i-1]). Shapes = 1 on firing bar else NaN. day = floor(t/86400); week = floor((t/86400+3)/7); month = UTC year*12+month. "trail(dir,x)": up = x where dir>0, dn = x where dir<=0.
Pivot (len): bar j=i-len is a pivot high at bar i if j>=len, h[j] > h[j-k] and h[j] >= h[j+k] for k=1..len; pivot low: l[j] < l[j-k] and l[j] <= l[j+k]; high wins if both.

### insync
len=14. r=RSI(c,len), m=MFI(h,l,c,v,len), s=Stoch %K(len, smoothing 1), w=Willr(len), cc=CCI(h,l,c,len). v = (r + m + s + (w+100) + clamp(50+cc/4, 0, 100)) / 5 when all defined. Levels 80/50/20.

### obvdiv
len=20, sig=20. obv=OBV(c,v); sig=EMA(obv,sig). For i>=len: pl=min(l[i-len..i-1]), ph=max(h[..]), ol=min(obv[i-len..i-1]), oh=max(obv[..]). bull=1 if l[i]<pl and obv[i]>ol; bear=1 if h[i]>ph and obv[i]<oh. Outputs obv, sig, bull, bear.

### vspike
len=20, mult=2. a=SMA(v,len). r=v/a (a>0). v out = r-1; sp = r-1 only where r>=mult.

### obvmacd
fast 12, slow 26, sig 9: MACD(OBV(c,v)); outputs hist, macd, signal.

### bspress
len=14. per bar range=h-l; if range>0: buy=v*(c-l)/range, sell=v*(h-c)/range else buy=sell=v/2. Output SMA(buy,len), SMA(sell,len).

### volsw
len=20, rank=100. r[i]=ln(c[i]/c[i-1]); sd=stdev(r,len) (population); v = percentrank(sd, rank) = 100*count(previous `rank` values <= current)/rank (TradingView ta.percentrank).

### adrp
len=20. Groups: intraday data (median bar < 86400s) group by UTC day; otherwise each bar is a group. A group closed when the next group starts; its value (maxH/minL - 1)*100. At bar i (including the first bar of a new group): v = mean of the last len *completed* group values (current group excluded), NaN until len completed.

### raff
len=100. Window of last len closes at x=0..len-1; OLS fit y=a+b*x on closes. d = max over the window of max(h-fit, fit-l). mid = a+b*(len-1) (end of the fitted line), up=mid+d, lo=mid-d. Recomputed each bar (no anchoring).

### hvp
len=20, lb=252. r=ln return; hv=stdev(r,len)*sqrt(365)*100; v=percentrank(hv, lb) (as in volsw).

### tmab
len=20, mult=2. tma=SMA(SMA(c, ceil((len+1)/2)), floor(len/2)+1); up/lo = tma ± mult*ATR(len); mid=tma.

### pac
len=34: up=EMA(h,len), mid=EMA(c,len), lo=EMA(l,len).

### pchan
len=20: up=highest(h,len), lo=lowest(l,len), mid=(up+lo)/2.

### tscore
len=20: v[i] = sum_{k=1..len} sign(c[i]-c[i-k]) (+1,0,-1); i>=len.

### tcf
len=35. d=c[i]-c[i-1]; pc=max(d,0), mc=max(-d,0). pf[i]= pc[i]>0 ? pf[i-1](0 if undefined)+pc[i] : 0; mf likewise with mc. plus = sum(pc,len) - sum(mf,len); minus = sum(mc,len) - sum(pf,len). (sum = NaN until len defined values; pc defined from i=1.)

### hurst
len=100. r=ln returns. For bar i>=len window = r[i-len+1..i]. Sizes s = len, floor(len/2), ... while s>=8. For each s: m=floor(len/s) consecutive chunks from the window start; per chunk: mean, cumulative deviations from mean, R=max(cum,0)-min(cum,0) (cum includes running series, max/min start at 0), S=population stdev; keep chunk if S>1e-12 and R>0; RS_s = mean(R/S) over kept chunks. OLS slope of ln(RS_s) on ln(s) over sizes with a value (needs >=2 sizes) = H.

### mmi
len=300. Window w = last len closes (oldest first), median m (average of the two middle values for even len). count pairs j=0..len-2 with (w[j]>m and w[j+1]<w[j]) or (w[j]<m and w[j+1]>w[j]). v=100*count/(len-1).

### most
len=3, pct=2. ma=EMA(c,len). Loop (state long=short=NaN, dir=1): f=ma*pct/100; ls=ma-f; ss=ma+f; pl=prev long (or ls if none), ps=prev short (or ss). if ma>pl: ls=max(ls,pl). if ma<ps: ss=min(ss,ps). if dir==-1 and ma>ps: dir=1; elif dir==1 and ma<pl: dir=-1 (ps/pl are the previous bar's values). long=ls, short=ss; stop = dir==1 ? ls : ss. Output up/dn = trail(dirSign, stop) where sign = ma>stop ? 1 : -1; ma; buy = xo(ma,stop), sell = xu(ma,stop).

### tott
len=40, pct=0.5, coeff=0.001. ma=VAR(c,len): VIDYA with alpha=2/(len+1), seed = first close; at bar i su/sd = sum of positive / negative close changes over the last 9 changes (as available), cmo=(su-sd)/(su+sd) (0 if none), w=alpha*|cmo|, VAR=w*c+(1-w)*VAR_prev. stop and OTT computed as in `most` on ma with pct, and ott = ma>stop ? stop*(200+pct)/200 : stop*(200-pct)/200. o2 = ott shifted by 2 bars (ott[i-2]). up=o2*(1+coeff), dn=o2*(1-coeff). buy = xo(ma,up), sell = xu(ma,dn).

### sott
len=500, pct=0.5. raw=%K of close over len with highest(h)/lowest(l) (50 if hh==ll). k = VAR(raw+1000, 2) - 1000. OTT as in tott on (raw+1000)-VAR then minus 1000, shifted 2 bars. buy=xo(k,ott), sell=xu(k,ott).

### dtr
len=20. For k=0..9, channel length L=len-k: trend_k = 1 if c[i] > highest(h,L)[i-1]; -1 if c[i] < lowest(l,L)[i-1]; else trend_k[i-1] (start 0). v = sum of the 10 trends (-10..10), from bar 1.

### ttmt
len=6: a=SMA((h+l)/2,len); dir = c>a ? 1 : -1; up/dn = trail(dir,a).

### modf
len=20. alpha=2/(len+1). U0=Lw0=c[0]. For i>=1: pu=U, pl=Lw; U = c>pu ? c : pu+alpha(c-pu); Lw = c<pl ? c : pl+alpha(c-pl); os=1 if c>=pu; os=-1 if c<=pl (else keep, start 0). out = os==1 ? Lw : U. up/dn=trail(os,out). (Own reconstruction.)

### estoch
len=20, hpf=48, lpf=10. f = SuperSmoother(lpf) of HighPass2(hpf) of close (Ehlers; HP: a=cos(.707*2pi/P), s=sin(...), al=(a+s-1)/a, HP=(1-al/2)^2(x-2x1+x2)+2(1-al)HP1-(1-al)^2HP2 with x1=x2=first close, HP1=HP2=0; SS: a=exp(-1.414pi/P), c2=2a cos(1.414pi/P), c3=-a^2, c1=1-c2-c3, F=c1(x+xprev)/2+c2F1+c3F2, F1=F2=xprev=first value). s=100*(f-lowest(f,len))/(highest-lowest) (50 if equal). v = SuperSmoother(lpf)(s).

### ehp
len=48: HighPass2 of close as above.

### bpf
len=20, bw=0.3. be=cos(2pi/len); ga=1/cos(4pi*bw/len); al=ga-sqrt(ga^2-1); BP=0.5(1-al)(c[i]-c[i-2])+be(1+al)BP1-al*BP2, BP1=BP2=0 start, from i=2.

### h52
len=52 weeks: win=max(1,round(len*7*86400/barSec)) bars; hi=rolling max of h, lo=rolling min of l over win bars (expanding while fewer than win bars exist).

### gaps
pct=0.1. up=1 if l[i] > h[i-1]*(1+pct/100); dn=1 if h[i] < l[i-1]*(1-pct/100). (Crypto 24/7 data rarely gaps, so few marks.)

### fibext
len=10. Pivots (rule above, confirmed len bars later) alternate high/low; two same-type in a row keep the more extreme. With the last three A,B,C (oldest first) and d=B-A: level_r = C + d*r for r=0.618, 1, 1.618, 2.618 (keys f1..f4); NaN if level <= 0.25*C or >= 4*C. Defined from the third pivot on, value held until pivots change.

### pivw / pivm
Previous completed week (month) H,L,C (UTC; aggregated from bars). P=(H+L+C)/3, R1=2P-L, S1=2P-H, R2=P+(H-L), S2=P-(H-L), R3=H+2(P-L), S3=L-2(H-P); any of r1..r3,s1..s3 <= 0.3P is NaN. NaN until one period has completed.

### orb
len=30 minutes. Per UTC day: bars whose start offset from 00:00 UTC < len*60 form the opening range (running max h / min l, not plotted). Later bars of the day: hi/lo = OR high/low. buy = c>hi and c[i-1]<=hi; sell = c<lo and c[i-1]>=lo. Daily or longer bars give nothing.

### hod
hi/lo = running high/low of the current UTC day up to the bar; phi/plo = full high/low of the previous UTC day (NaN on the first day).

### fractsr
n=2. At bar i, j=i-n (j>=n): up fractal if h[j] > h[j-k] and h[j] > h[j+k] for k=1..n -> res=h[j]; down fractal if l[j] < both sides -> sup=l[j]. Lines hold the last value.

### dthrust
len=4, mult=0.7. Using the previous len bars (ending i-1): rg=max(HH-LC, HC-LL) (HH highest high, LC lowest close, HC highest close, LL lowest low). up=o[i]+mult*rg, lo=o[i]-mult*rg. buy on the first bar where c>up (previous bar not above its own up), sell likewise below lo.

### hhll
len=5 (rp=5). Pivots as above, mark placed on the pivot bar. A pivot high above the previous pivot high: hh; below: lh (equal: none); pivot low above previous pivot low: hl; below: ll.

### bmsb
wsma=20, wema=21 weeks. sma=SMA(c, round(20*7*86400/barSec)), ema=EMA(c, round(21*...)) (a daily-bar approximation of the weekly closes; NaN when the chart has fewer bars).

### wrb
len=7. range=h-l; mark when range > max(range of previous len bars) and range>0; bull if c>o, bear if c<o.

### hcross
len=10. body=|c-o|; doji if range>0 and body<=0.1*range; previous body > SMA(body,len) at i-1; doji's o and c both within [min,max] of previous (o,c). bull if previous bearish, bear if previous bullish.

### tasuki
Bull: c1>o1, c2>o2, min(o2,c2)>max(o1,c1) (body gap up), c3<o3, o3<c2 and o3>o2, c3<o2, c3>c1 (close inside the gap). Bear is the mirror (all inequalities reversed). Uses body gaps.

### belt
len=10. body>SMA(body,len) at i-1, body>=0.6*range. Bull: c>o, o-l<=0.05*range, c[i-1]<c[i-4]. Bear: c<o, h-o<=0.05*range, c[i-1]>c[i-4].

### threeout
Up: c1<o1, c2>o2, o2<=c1, c2>=o1 (engulf, at least one side strict), c3>o3, c3>c2. Down mirror.

### tkx
conv 9, base 26, span 52: Tenkan/Kijun = (highest h + lowest l)/2. buy = xo(conv,base), sell = xu(conv,base).

### macdx
12/26/9 MACD; buy=xo(macd,signal), sell=xu.

### stochx
len=14,k=3,d=3,lo=20,hi=80. Stoch %K smoothed k, %D = SMA(K,d). buy = xo(K,D) and K[i-1]<lo; sell = xu(K,D) and K[i-1]>hi.

### bbrev
len=20, mult=2. buy if c[i-1]<lo[i-1] and c[i]>lo[i]; sell if c[i-1]>up[i-1] and c[i]<up[i].

### kcbo
len=20, mult=2, atr=10: Keltner (EMA ± mult*ATR(atr)). buy=xo(c,up), sell=xu(c,lo).

### knox
len=150, mom=20, rsi=21, lo=30, hi=70. mo=c-c[mom]. bull: c < min(c over previous len), mo > min(mo over previous len), RSI<lo. bear mirror (hi). Starts at bar len+mom.

### rbrev
len=20, mult=2, lo=20, hi=80. K,D = Stoch(14,3,3). buy: xo(K,D), K[i-1]<lo, and min(l[i],l[i-1],l[i-2]) <= BB lower[i-2]. sell mirror with h and upper.

### ttms
res = last confirmed 3-bar pivot high (h[j]>h[j-1] and h[j]>h[j+1], known at bar j+1); sup = last 3-bar pivot low. State: buy (state 1) when c>res and state != 1; sell (state -1) when c<sup and state != -1.

## SKIPPED
None.

## UNSURE
- insync: Norm North's exact component set is not pinned down; this is an average of five common oscillators.
- volsw: McEwan's exact switch rule unknown; a volatility percentile rank is plotted.
- tmab: band width uses ATR(len)*mult (published scripts vary).
- most/tott/sott: the VAR seeding (first value, not 0), the 2-bar OTT shift and the SOTT stochastic length (500) are from memory of the public scripts.
- modf: reconstruction of Alex Grover's idea, not a line-for-line port.
- knox, rbrev, ttms: simplified from the published descriptions.
- hurst: classic R/S regression with halving sizes; the original book used other window schemes.
- orb/hod: UTC day, since crypto has no exchange session.
