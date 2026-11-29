# Batch 03 spec (all MAs follow TradingView: ema/rma seeded with SMA of first n values, NaN inputs skipped; sma/sum/highest/lowest need n defined values in a row; stdev = population). c,o,h,l,v = columns; hl2=(h+l)/2; cci = TV ta.cci.

### ccidiv
cci = ta.cci(hlc3, len=20). Pivot at bar p (checked when bar p+right exists, mark placed on p; rp=5): cci[p] strictly < cci[k] for k in p-left..p-1 and <= cci[k] for k in p+1..p+right (pivot low); mirrored for pivot high (strict > on left, >= on right). left=5,right=5. Bull mark (key bull=1): pivot low at p, previous pivot low lp with p-lp<=60, low[p]<low[lp] and cci[p]>cci[lp]. Bear: pivot high, previous pivot high hp, p-hp<=60, high[p]>high[hp], cci[p]<cci[hp]. Previous-pivot memory updated at every pivot. Keys: v=cci, bull, bear.

### ash
d=c-c[1]; bulls=0.5*(|d|+d), bears=0.5*(|d|-d) (bar0 NaN). sb=ema(rma(bulls,len=9),sm=1), se=ema(rma(bears,9),sm). Keys: v=sb-se (hist), bull=sb, bear=se.

### pso
raw=stoch %K of (h,l,c) over len=8, no smoothing (100*(c-LL)/(HH-LL), NaN if HH==LL). x=0.1*(raw-50). s=round(sqrt(len)) (min 1). ss=ema(ema(x,s),s). pso=(e-1)/(e+1), e=exp(ss) (ss clamped ±30).

### rmo
m1=sma(c,2), m_k=sma(m_{k-1},2) up to m10. avg=mean(m1..m10). HH/LL=highest/lowest(c,len=10). s=100*(c-avg)/(HH-LL) (NaN if HH==LL). v=s (hist), ma=ema(s,30), sig=ema(ma,30).

### derosc
r=rsi(c,14) (Wilder). e=ema(ema(r,5),3). sig=sma(e,9). v=e-sig (hist).

### cbci
r=rsi(c,rsi=14). s=sma(r,sm=3). v=r[i]-r[i-mom(9)]+s[i]. fast=sma(v,13), slow=sma(v,33).

### specialk
Daily Pring set; each term = sma(roc(c,a) in percent, b) times weight w: (a,b,w) = (10,10,1)(15,10,2)(20,10,3)(30,15,4)(40,50,1)(65,65,2)(75,75,3)(100,100,4)(195,130,1)(265,130,2)(390,130,3)(530,195,4). v=sum of w*term, defined only when all 12 exist. sig=sma(v,100). Lengths are in bars whatever the timeframe.

### dymi
sd=stdev(c,5), av=sma(sd,10), vi=sd/av (needs >0). td=floor(len/vi) clamped to [min(tmin,tmax), max(tmin,tmax)] (len=14,tmin=5,tmax=30). U=sum of positive changes, D=sum of |negative changes| over the last td changes; v=100*U/(U+D) (NaN if U+D=0).

### scci
cc=ta.cci(hlc3,len=20). st=100*(cc-min)/(max-min) over sl=14 bars of cc (NaN if flat or any NaN). k=sma(st,3), d=sma(k,3).

### woodie
cci = ta.cci(hlc3,14) as hist; turbo = ta.cci(hlc3,6) line. Levels ±100,±200.

### smie
t = tsi(c, long=20, short=5)/100 where tsi = ema(ema(Δc,long),short)/ema(ema(|Δc|,long),short) (Pine ta.tsi range -1..1). sig=ema(t,5). osc=t-sig. Keys osc, erg=t, sig.

### apo
ema(c,12)-ema(c,26).

### cfo
lr=linreg value at the last bar (least squares over len=14 closes). cfo=100*(c-lr)/c. sig=sma(cfo,3).

### imi
u=max(c-o,0), d=max(o-c,0). v=100*sum(u,14)/(sum(u,14)+sum(d,14)); NaN if denominator 0.

### qstick
sma(c-o,8).

### rwi
TR_i = true range (bar0 = h-l). For each bar i>=len and k=2..len: A_k=mean(TR[i-k+1..i]); den=A_k*sqrt(k) (skip if <=0). hi=max_k (h[i]-l[i-k])/den (floor 0), lo=max_k (h[i-k]-l[i])/den (floor 0). len=14.

### pgo
(c-sma(c,89))/ema(trueRange,89).

### pfe
For i>=len+1: d=c[i]-c[i-len]; raw=sign(d)*100*sqrt(d²+len²)/sum_{k=0..len-1} sqrt((c[i-k]-c[i-k-1])²+1). v=ema(raw,sm=5). len=10.

### er
|c-c[len]|/sum_{len bars}|Δc|, len=10, clipped to ≤1; NaN when sum 0.

### tsix
Pearson correlation of c with bar index over len=14 bars (0 if price flat).

### rci
Spearman: for the last len=9 closes, time rank (newest=1,…), price rank (highest=1, ties average rank); rci=100*(1-6*Σd²/(len(len²-1))).

### rci3
Same as rci with lengths r1=9,r2=26,r3=52, keys a,b,c.

### macdl
ef=ema(c,12), es=ema(c,26), m=ef-es, d1=ema(c-ef,12), d2=ema(c-es,26), leader=m+d1-d2, signal=ema(m,9), hist=m-signal. Keys hist,macd,leader,signal.

### zlmacd
zl(x,n)=2*ema(x,n)-ema(ema(x,n),n). macd=zl(c,12)-zl(c,26). signal=ema(macd,9) (plain EMA signal). hist=macd-signal.

### vwmacd
macd=vwma(c,v,12)-vwma(c,v,26) (vwma=sma(c*v)/sma(v), NaN if volume sum 0), signal=ema(macd,9), hist.

### elderray
e=ema(c,13); bull=h-e; bear=l-e.

### gator
m=hl2; jaw=rma(m,13) shifted 8 bars forward (value at i = jaw[i-8]); teeth=rma(m,8) shifted 5; lips=rma(m,5) shifted 3. up=|jaw-teeth|, lo=-|teeth-lips|. rma seeded with SMA.

### mfib
mfi=(h-l)/v if v>0. Compare with previous bar: mfi up & vol up -> g (green), both down -> f (fade), mfi up & vol down -> k (fake), mfi down & vol up -> s (squat); the dot key holds the mfi value on those bars. v = the mfi line. Equal values count as "down".

### psy
100*count(c>c[1] over last 12 bars)/12.

### disp
100*(c-ema(c,14))/ema(c,14).

### lrslope
Least-squares slope per bar over last len=14 closes (price units).

### rsq
Squared Pearson correlation of closes with bar index over len=14 (0 for flat).

### zscore
(c-sma(c,20))/stdev(c,20) (NaN if stdev 0).

### pctrank
ta.percentrank(c,100): 100*count(previous 100 closes <= c)/100.

### aroonosc
aroonUp-aroonDown, aroon per TV (len=25): up=100*(len-barsSinceHighest(h over len+1 bars))/len, same with lows.

### vhf
(highest(c,28)-lowest(c,28))/sum_{28}|Δc|.

### adxr
adx = ta.dmi(len=14, adxSmoothing=14).adx; adxr=(adx[i]+adx[i-len])/2.

### csi
adxr (as above, both 14) * atr(14, Wilder) * 100/(150+cm), cm=0 (Wilder's V/sqrt(M) taken as 1).

### ravi
100*|sma(c,7)-sma(c,65)|/sma(c,65).

### tii
dev=c-sma(c,60) per bar; P=max(dev,0), N=max(-dev,0); tii=100*sum(P,30)/(sum(P,30)+sum(N,30)).

### ttf
HH=highest(h,15), LL=lowest(l,15). buy=HH[i]-LL[i-15]; sell=HH[i-15]-LL[i]; ttf=200*(buy-sell)/(buy+sell).

### impulse
e=ema(c,13), mh=macd(12,26,9).hist. v=+1 if e and mh both rose vs previous bar, -1 if both fell, else n=0 (blue dot).

### wolf
sma(c,3)-sma(c,8).

### osc310
m=hl2; osc=sma(m,3)-sma(m,10); sig=sma(osc,16).

### demark
DeMax=max(h-h[1],0), DeMin=max(l[1]-l,0); sma(DeMax,14)/(sma(DeMax,14)+sma(DeMin,14)).

### rei
Per bar i>=8 with H2=h[i-2], L2=l[i-2]: valid if (h>=l[i-5] or h>=l[i-6]) and (l<=h[i-5] or l<=h[i-6]) and (H2>=c[i-7] or H2>=c[i-8]) and (L2<=c[i-7] or L2<=c[i-8]). a=h-H2, b=l-L2. num=valid?a+b:0, den=valid?|a|+|b|:0. rei=100*sum(num,8)/sum(den,8) (0 if den sum 0).

### gapo
ln(highest(h,5)-lowest(l,5))/ln(5); NaN if range 0. len min 2.

### inertia
sd=stdev(c,10); up=sd if c>c[1] else 0; dn=sd if c<c[1] else 0; rvi=100*ema(up,14)/(ema(up,14)+ema(dn,14)); inertia=linreg(rvi,20) value at last bar.

### wavepm
sd=stdev(c,20); v=100*(sd-min)/(max-min) over the last lb=100 values of sd (50 if flat).

### pvo
pvo=100*(ema(v,12)-ema(v,26))/ema(v,26); signal=ema(pvo,9); hist=pvo-signal.

## SKIPPED
none

## UNSURE
- rmo: the exact published set of lines is not pinned down; histogram = raw swing value, lines = EMA30 and EMA30 of that (common form).
- rei: DeMark's condition set reproduced from the common published form.
- wavepm: original Whistler formula not reliably documented; implemented as the percentile-style position of Bollinger-style std-dev within its recent range.
- wolf: common form (3 vs 8 SMA of close).
- csi: Wilder's V/sqrt(M) factor assumed 1; commission default 0.
- disp: EMA(14) used as the average (original Nison uses a moving average of choice).
- specialk: daily weights used regardless of timeframe (needs ~725 bars to start).
- dymi/pfe/inertia: minor smoothing details follow the common published form.
- elderray, impulse, mfib, gator show colour logic as separate keys/histograms rather than bar colouring.
