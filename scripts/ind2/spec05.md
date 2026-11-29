# Batch 05 spec (n = bar count; i = bar index; all averages as L.*: sma/ema/rma seed with the SMA of the first len defined values, NaN before; "dv" = a/b or NaN if b is 0/NaN)

### pvi
pvi[0]=1000; for i>=1: pvi[i]=pvi[i-1]*c[i]/c[i-1] if v[i]>v[i-1] (and c[i-1]>0) else pvi[i-1]. sig=EMA(pvi,len=255). Keys v, sig.

### asi
For i>=1: c1,o1 previous close/open; a=|h-c1|, b=|l-c1|, r=|h-l|, k=max(a,b).
R = a-0.5b+0.25|c1-o1| if a>=b and a>=r; else b-0.5a+0.25|c1-o1| if b>=a and b>=r; else r+0.25|c1-o1|.
SI = 50*(c-c1+0.5(c-o)+0.25(c1-o1))/R*(k/lim) (0 if R<=0), lim=0.5 (limit move, price units). ASI = cumulative sum of SI from i=1; bar 0 NaN. Key v.

### netvol
v_signed = +v if c>c[i-1], -v if c<c[i-1], 0 if equal; bar 0 NaN. Key v (hist).

### vpci
VPC=VWMA(c,v,long)-SMA(c,long); VPR=VWMA(c,v,short)/SMA(c,short); VM=SMA(v,short)/SMA(v,long); VPCI=VPC*VPR*VM (short=5,long=25). VWMA = SMA(c*v,n)/SMA(v,n). sig=SMA(VPCI,8). Keys v, sig.

### rvol
v/SMA(v,20) (NaN if the average is 0). Key v.

### tvi
dir starts 0; for i>=1: d=c-c1; if d>tick dir=1 elif d<-tick dir=-1 (else unchanged); TVI += dir*v[i] (starts at 0, bar 0 NaN). tick=0.5 price units.

### wad
For i>=1: trh=max(h,c1), trl=min(l,c1); ad = c-trl if c>c1; c-trh if c<c1; 0 if equal. WAD=cumulative sum (bar 0 NaN).

### iii
ii=(2c-h-l)/(h-l)*v (0 if h==l); iii=100*sum(ii,21)/sum(v,21) (NaN if volume sum is 0). Key v (hist).

### vroc
100*(v[i]-v[i-len])/v[i-len], len=25, NaN if v[i-len]<=0.

### majority
s=+1 if c>o, -1 if c<o, else 0; v=100*sum(s,len=20)/len. UNSURE: TradingView's exact Majority Rule definition not known; this is the common up-bars minus down-bars share.

### murrey
hi=highest(h,64), lo=lowest(l,64), R=hi-lo (>0). S=2^ceil(log2 R); bottom=floor(lo/(S/4))*(S/4); while hi>bottom+S*1.000001: S*=2, bottom recomputed (max 60 times). m_k=bottom+S*k/8, k=0..8. A line is plotted only if fl<=m_k<=ce where fl=max(lo-0.25R, 0.5*lo), ce=hi+0.25R; otherwise NaN. UNSURE: Murrey's original fractal table is not used; power-of-two octaves are used instead (own simplification).

### darvas
n=3. State: candidate high cand=h[0], ci=0, cnt=0, box inactive. For i>=1: if active: close>top -> buy[i]=1, box off, cand=h[i], ci=i, cnt=0; elif close<bot -> sell[i]=1, same reset; else top[i]=top, bot[i]=bot. If not active: if h[i]>cand -> cand=h[i], ci=i, cnt=0; else cnt++ and when cnt>=n: box on, top=cand, bot=min(l[ci..i]), top[i],bot[i] set. Keys top, bot, buy, sell.

### tsf
Least-squares line over the last len=14 closes, evaluated one bar ahead of the last bar (L.linreg offset -1). Key v.

### lrangle
Slope of the OLS line over len=14 closes (x=0..len-1, oldest first); angle = atan(slope/ATR(len, RMA))*180/pi. Key v (hist).

### pinbar
pct=66. range=h-l>0; lower=min(o,c)-l; upper=h-max(o,c). bull: lower>=pct% of range and l<l[i-1]. bear: upper>=pct% of range and h>h[i-1]. Keys bull, bear.

### tls
Bull at i: c[i-3]<o[i-3], c[i-2]<o[i-2], c[i-1]<o[i-1], c[i-2]<c[i-3], c[i-1]<c[i-2], c[i]>o[i], o[i]<=c[i-1], c[i]>o[i-3]. Bear mirrored (>,<,>=, c[i]<o[i-3]).

### nr7
len=7: mark bar i if (h-l)[i] < (h-l)[i-k] for k=1..len-1. Key v.

### sfp
len=20; ph=highest(h,len)[i-1], pl=lowest(l,len)[i-1] (previous bars only). bear: h[i]>ph and c[i]<ph. bull: l[i]<pl and c[i]>pl.

### outside
h>h1 and l<l1; bull if c>o, bear if c<o.

### hikkake
inside bar at i-1 (h[i-1]<h[i-2], l[i-1]>l[i-2]). At bar i: if h[i]<h[i-1] and l[i]<l[i-1] -> pending bull, level=h[i-1]; if h[i]>h[i-1] and l[i]>l[i-1] -> pending bear, level=l[i-1]; pending lives for the next 3 bars (i+1..i+3). Signal bull at first later bar with close>level, bear with close<level; then cleared. A new pattern overwrites pending. Pending is checked before a new pattern is detected on the same bar.

### threein
body=|c-o|, ab=SMA(body,10). Bar i-2 long: body>ab[i-2]. Up: c[i-2]<o[i-2], c[i-1]>o[i-1], o[i-1]>=c[i-2], c[i-1]<=o[i-2], body[i-1]<body[i-2], c[i]>o[i], c[i]>c[i-1], c[i]>o[i-2]. Down mirrored.

### spin
pct=30: range>0, body<=pct% of range, upper>body and lower>body. Key v (above bars).

### dfgd
pct=10: range>0, body<=pct% range; bull (dragonfly) if upper<=pct% range; else bear (gravestone) if lower<=pct% range.

### r3m
b=i-4; ab as in threein; bar b long (body>ab[b]). Bull: c[b]>o[b], c[i]>o[i], c[i]>c[b]; for j=b+1..i-1: h[j]<=h[b], l[j]>=l[b], body[j]<body[b], c[j]<o[j], c[j]<c[j-1]. Bear mirrored (bar b bearish, middle bars bullish with rising closes, c[i]<o[i], c[i]<c[b]). UNSURE: TA-Lib also needs bar i to open above bar i-1 close; dropped because it made the pattern almost never appear.

### ababy
pct=10; bar i-2 long (body>SMA(body,10)); bar i-1 doji: range>0, body<=pct% range. No gaps exist on 24/7 data, so the morning/evening doji star form is used: Bull: c[i-2]<o[i-2], max(o,c)[i-1]<=c[i-2], c[i]>o[i], c[i]>(o[i-2]+c[i-2])/2. Bear: c[i-2]>o[i-2], min(o,c)[i-1]>=c[i-2], c[i]<o[i], c[i]<mid.

### kick
pct=80; marubozu: range>0 and body>=pct% of range, needed on bars i-1 and i. No gaps on 24/7 data, so: Bull: bar i-1 bearish, bar i bullish, c[i]>o[i-1]. Bear: bar i-1 bullish, bar i bearish, c[i]<o[i-1].

### usmooth
len=20. a1=exp(-1.414*pi/len); c2=2*a1*cos(1.414*pi/len); c3=-a1^2; c1=(1+c2-c3)/4. us[i]=x[i] for i<2; else (1-c1)x[i]+(2c1-c2)x[i-1]-(c1+c3)x[i-2]+c2*us[i-1]+c3*us[i-2]; x=close. The first len bars are set to NaN (warm-up). Key v.

### ema4
EMA(close, 20/50/100/200) keys m1..m4.

### gma
exp(SMA(ln(close),len=20)); close<=0 gives NaN in the log series.

### kijun
v=(highest(h,26)+lowest(l,26))/2; up=v where c>=v else NaN; dn=v where c<v else NaN.

### macdv
(EMA(c,12)-EMA(c,26))/ATR(26, RMA)*100; sig=EMA(v,9); hist=v-sig.

### stochdiv
st=L.stoch(h,l,c,14,3,3) (K=SMA(raw%K,3), D=SMA(K,3)). Pivot at p: K[p] strictly lower than the left=5 bars and <= the right=5 bars (strict greater/ >= for highs), all defined. Previous pivot of the same kind within 100 bars. Bull at p: l[p]<previous pivot low's low and K[p]>previous K. Bear at p: h[p]>previous pivot high's high and K[p]<previous K. Marks placed at the pivot bar (rp=5). Keys k, d, bull, bear.

### madist
(close/SMA(close,50)-1)*100.

### athdd
running max of high; (close/maxhigh-1)*100.

### sharpe
r=c/c1-1; v=SMA(r,len=60)/stdev_pop(r,60)*sqrt(365*86400/barSec) (ann=1; ann=0 gives no scaling). NaN if sd=0. barSec=median bar spacing.

### sortino
v=SMA(r,len)/sqrt(SMA(min(r,0)^2,len))*sqrt(365*86400/barSec) (ann=1).

### skew
lr=ln(c/c1); m=SMA(lr,30), sd=population stdev; skew=(sum over window (lr-m)^3 / len)/sd^3.

### harsi
RSI(rsi=7) of open, high, low, close separately (RMA based). hc=(ro+rh+rl+rc)/4-50. ho: first=(ro+rc)/2-50, then ho=(ho_prev*smooth+hc_prev)/(smooth+1), smooth=7. Keys hc, ho. UNSURE: original draws full candles with extra stochastic lines; only the two lines are produced.

### cyrsi
cyc=20, vib=10, lev=10. rs=RSI(c, round(cyc/2)); tq=2/(vib+1); lag=floor((vib-1)/2)=4. crsi=rs on the first defined bar else tq*(2rs[i]-rs[i-lag])+(1-tq)*crsi[i-1] (rs[i-lag] falls back to rs[i] if undefined). Window mem=2*cyc bars; up/lo = values at sorted index ceil((1-lev/100)(mem-1)) / floor(lev/100(mem-1)) of the window (percentile approximation). UNSURE: original searches the bands iteratively; percentile used.

### macdrl
Plain MACD(12,26,9) with EMA: keys hist, macd, signal. UNSURE: the original's extra options (MA type) are not implemented.

### lwti
w=(c-o)/(h-l)*v (0 if h==l); v=100*sum(w,20)/sum(v,20). UNSURE: Williams' exact Large Trade Index formula could not be confirmed; this volume weighted form was used.

### ttmw
Wave A = MACD hist(8,34,sig 5); B = hist(34,89,5); C = hist(8,89,5) (MACD hist = macd - EMA(macd,5)). UNSURE: Carter's exact lengths are not published here; Fibonacci lengths used.

### stochmacd
m=EMA(c,12)-EMA(c,26); k=(m-lowest(m,45))/(highest(m,45)-lowest(m,45))*100; sig=EMA(k,9).

### sroc
e=EMA(c,13); v=(e/e[i-21]-1)*100.

### vwrsi
u=max(dc,0)*v, d=max(-dc,0)*v; RMA each (len 14); v=100*u/(u+d) (50 if both 0).

### osma
MACD(12,26,9) histogram (macd-signal).

### lagppo
Laguerre filter, gamma=1-2/(len+1), L0=(1-g)x+g L0'; L1=-g L0+L0'+g L1'; L2=-g L1+L1'+g L2'; L3=-g L2+L2'+g L3' (all start at x[0]); f=(L0+2L1+2L2+L3)/6. fast len 4, slow len 8; v=(f_fast-f_slow)/f_slow*100, first slow bars NaN; sig=EMA(v,9). UNSURE: the original lengths/gamma mapping and its percent-rank lines.

### dnstoch
L.stoch(h,l,c,8,3,3): K=SMA(raw%K(8),3), D=SMA(K,3).

### macdbb
m=MACD line(12,26); mid=SMA(m,20), up/lo=mid±2*stdev_pop(m,20). UNSURE: original bands length/multiplier.

### bbtrend
BB(c,20,2) short and BB(c,50,2) long (population stdev); v=(|lo_s-lo_l|-|up_s-up_l|)/mid_s*100.

## SKIPPED
none

## UNSURE
majority, murrey, r3m, harsi, cyrsi, macdrl, lwti, ttmw, lagppo, macdbb (see above)
