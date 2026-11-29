# Batch 02 spec (all 50 ids). Notation: c,o,h,l,v = columns; x[k] = k bars back; NaN until every input is defined.
Library (TradingView-style): sma = mean of n (NaN before n values); ema alpha 2/(n+1) and rma alpha 1/n, both seeded with the SMA of the first n values; stdev population; highest/lowest over n including current bar; rsi Wilder (rma); atr = rma(true range, n), TR(0)=h-l; hl2=(h+l)/2; hlc3=(h+l+c)/3; sum(x,n) rolling sum (NaN until n values). Day = floor(t/86400), ISO week = floor((t/86400+3)/7), month = year*12+UTC month. days->bars: B = max(1, round(days*86400/barSec)) with barSec = median bar spacing of the first 60 bars (not capped; NaN if fewer bars). cross-up(a,b,i): a[i]>b[i] and a[i-1]<=b[i-1] (all defined); cross-down mirrored. Arrow keys are 1 on the firing bar, NaN elsewhere.

### mayer
v = c / sma(c,200) (NaN if sma<=0). Pane, levels 2.4, 1, 0.8. Setting len=200.
### grm
B = bars(days=350); ma = sma(c,B). Outputs ma, x16=1.6*ma, x2=2*ma, x3=3*ma (the 5x/8x/13x/21x multiples of the original are not drawn, they would flatten the price scale).
### ma2y
B = bars(730 days); ma = sma(c,B); x5 = 5*ma.
### wma200
v = sma(c, bars(weeks*7 days)), weeks=200.
### rmi
m=5 (mlen), len=14. u[i]=max(c[i]-c[i-m],0), d[i]=max(c[i-m]-c[i],0) for i>=m. RMI = 100*rma(u,len)/(rma(u,len)+rma(d,len)); NaN if the sum is 0. rma seeded with SMA of first len values (the rma sees NaN for i<m, so first value at i = m+len-1).
### vmca
n1=9, n2=12, sig=3. ap=hlc3; esa=ema(ap,n1); dd=ema(|ap-esa|,n1); ci=(ap-esa)/(0.015*dd) (NaN if dd<=0); wt1=ema(ci,n2); wt2=sma(wt1,sig). h=wt1-wt2. mf = sma(raw,60)-2.5 where raw=(c-o)/(h-l)*150 (0 if h==l). Signals: buy when cross-up(wt1,wt2) and wt2<0; sell when cross-down and wt2>0. Outputs h,wt1,wt2,mf,buy,sell. Levels 60,53,0,-53,-60.
### sling
f=ema(c,38), s=ema(c,62). pbUp(k)= c[k]>s[k] and c[k]<f[k]; pbDn(k)= c[k]<s[k] and c[k]>f[k]. buy at i: f>s and pbUp(i-1) and c[i]>f[i]. sell: f<s and pbDn(i-1) and c[i]<f[i]. Outputs f,s,buy,sell.
### gx
f=sma(c,50), s=sma(c,200); buy (golden cross) = cross-up(f,s), sell (death cross) = cross-down. Outputs f,s,buy,sell.
### turtle
len=20, exit=10. up=highest(h,len)[1], lo=lowest(l,len)[1], xl=lowest(l,exit)[1], xs=highest(h,exit)[1] (previous bar's value, i.e. excluding the current bar). buy at i when c[i]>up[i] and not (c[i-1]>up[i-1]) (first close above); sell when c[i]<lo[i] and not (c[i-1]<lo[i-1]). Outputs up,lo,xl,xs,buy,sell.
### emax
f=ema(c,9), s=ema(c,21); buy cross-up, sell cross-down.
### rsi2
rsi=2,len=200,exit=5,lo=10,hi=90. r=rsi(c,2), t=sma(c,200), x=sma(c,5). condB = c>t and r<lo; condS = c<t and r>hi. buy fires on the first bar where condB turns true (previous bar false; the state starts false); sell likewise with condS. Outputs trend=t, x, buy, sell.
### pivrev
left=4,right=2. Pivot high at p=i-right when h[p]>h[p-j] for j=1..left and h[p]>=h[p+j] for j=1..right (needs p>=left); pivot low mirrored (l[p]<l[p-j], l[p]<=l[p+j]). Levels ph, pl = price of the latest confirmed pivot (updated on the confirming bar i, held afterwards; NaN before the first). A pivot confirmed at i arms its side. buy at i if armed-high and h[i]>ph where ph is the level held from the end of bar i-1 (checked before the update of bar i); it disarms. sell: armed-low and l[i]<pl. Outputs ph,pl,buy,sell.
### macddiv
fast 12, slow 26, sig 9, left 5, right 5. M=macd(c,12,26,9). On bar i, p=i-right (p>=left): pivot low at p as in pivrev (strict left, non-strict right) and M.macd[p] defined: if a previous pivot low pL exists with p-pL<=60 and l[p]<l[pL] and macd[p]>macd[pL] then bull[i]=1; then pL=p. Pivot high analogue: bear[i]=1 if h[p]>h[pH] and macd[p]<macd[pH]. Marks sit on the confirming bar i. Outputs h=hist, m=macd, s=signal, bull, bear.
### rsima
len=14, ma=14, mult=2. r=rsi(c,len); m=sma(r,ma); sd=stdev(r,ma); up=m+mult*sd; lo=m-mult*sd. Outputs rsi,ma,up,lo.
### chopzone
len=34. e=ema(c,34); hh=highest(h,34); ll=lowest(l,34); av=hlc3. span = 25/(hh-ll)*ll; y=(e[1]-e)/av*span; v = -round(atan(y)*180/pi). NaN where hh<=ll. (Positive = rising EMA.) Pane histogram, levels 5,0,-5.
### trama
len=99. hi=highest(c,len), lo=lowest(c,len); flag[i]=1 if hi[i]>hi[i-1] or lo[i]<lo[i-1] else 0 (i>=1 where defined); tc=sma(flag,len); ama: first defined tc -> ama=c, afterwards ama += tc^2*(c-ama). dir=+1 if ama>=ama[1] else -1. Outputs up/dn = trail(dir, ama).
### predr
len=200, mult=6. A=atr(h,l,c,200)*mult. At first defined atr: avg=c, hold=A/2. Afterwards: if c-avg>A then avg+=A; elif avg-c>A then avg-=A; if avg changed then hold=A/2 (else hold unchanged). r1=avg+hold, r2=avg+2hold, s1=avg-hold, s2=avg-2hold. Outputs avg,r1,r2,s1,s2.
### liqsw
len=14. Pivot high at p=i-len (p>=len): h[p]>h[p-j] j=1..len and h[p]>=h[p+j] j=1..len; pivot low mirrored. Resistance level res = latest pivot high price, support sup = latest pivot low; at each bar i after the update, res is cleared (NaN) if c[i]>res, sup cleared if c[i]<sup. Swing volume labels of the original are not drawn.
### pdhl
Previous UTC day's high and low (running max/min over that day's bars), held for the whole current day; NaN on the first day. Outputs h,l.
### pwhl
Same with ISO week (Monday start, UTC).
### dwmo
d,w,m = open of the first bar of the current UTC day / ISO week / month, held for the period.
### pivfib
Period = auto like TradingView: barSec<86400: <=900s -> day else week; barSec<7d -> month; else year (UTC). Levels of the finished period shown during the next one: P=(H+L+C)/3, R=H-L; r1=P+.382R, r2=P+.618R, r3=P+R; s1..s3 minus. H,L,C of the finished period; first period shows nothing.
### pivcam
Same periods. R=H-L, C=close: r_k=C+1.1R/{12,6,4,2}, s_k=C-1.1R/{12,6,4,2} (k=1..4), p=(H+L+C)/3.
### pivwood
Same periods. O = open of the CURRENT period (known at its first bar). P=(H+L+2*O)/4; r1=2P-L; s1=2P-H; r2=P+(H-L); s2=P-(H-L). (R3/S3/R4/S4 omitted: S3 goes negative on large ranges.)
### pivdm
Same periods. Prev period O,H,L,C: X = H+2L+C if C<O; 2H+L+C if C>O; H+L+2C if equal. p=X/4; r1=X/2-L; s1=X/2-H.
### satyatr
len=14. Aggregate bars into UTC days (H,L,C). Daily TR[k]=H-L for k=0 else max(H-L,|H-C[k-1]|,|L-C[k-1]|); ATR=rma(TR,14) over days. For a bar in day k: base=C[k-1] (close of previous day), a=ATR[k-1]; levels base + r*a for r in {1,.618,.382,.236,0,-.236,-.382,-.618,-1} (keys u1,u618,u382,u236,pc,d236,d382,d618,d1). NaN while ATR[k-1] undefined.
### atrsl
len=14, mult=1.5. a=atr(h,l,c,14) (rma). ls=h-a*mult (long stop), ss=l+a*mult (short stop), per bar.
### safezone
len=10, mult=2.5. pd[i]=l[i-1]-l[i] if l[i]<l[i-1] else 0; pu[i]=h[i]-h[i-1] if h[i]>h[i-1] else 0. Over the last len bars (i-len+1..i): avgDown = sum(pd>0)/count(pd>0) (0 if none), avgUp likewise. ls[i]=l[i]-mult*avgDown, ss[i]=h[i]+mult*avgUp (stop for the next bar). First value at i=len. No 3-bar ratchet.
### vma
len=6, k=1/len. States start 0 at bar 0. For i>=1: pdm=max(c-c[1],0), mdm=max(c[1]-c,0); pS=(1-k)pS+k*pdm; mS likewise; s=pS+mS; pdi=pS/s, mdi=mS/s (0 if s=0); pI=(1-k)pI+k*pdi; mI likewise; d=|pI-mI|/(pI+mI) (0 if sum 0); iS=(1-k)iS+k*d. vI=(iS-lowest(iS,len))/(highest(iS,len)-lowest(iS,len)) (0 if range 0), defined for i>=len. vma = first c, then (1-k*vI)*vma[1]+k*vI*c.
### emarib
first=20, step=5. e1..e8 = ema(c, first+(j-1)*step).
### rainbow
len=2. r1=sma(c,len), r_{j+1}=sma(r_j,len), j up to 10.
### kalman
len=20, qn=0.1. s=stdev(c-c[1], len) (population). On bars with s>0: R=s^2, Q=qn^2*R. First such bar: x=c, v=0, P=[[R,0],[0,R]]. Next bars (state x,v; P00,P01,P11): predict xp=x+v; a00=P00+2P01+P11+Q; a01=P01+P11; a11=P11+0.1Q; S=a00+R; k0=a00/S; k1=a01/S; e=c-xp; x=xp+k0 e; v+=k1 e; P00=(1-k0)a00; P01=(1-k0)a01; P11=a11-k1 a01. Output line x; dir=+1 if x>=x[1]. Outputs up/dn=trail(dir,x). This is my own constant-velocity Kalman, not a transcription of one script.
### rema
len=12, lam=0.5, al=2/(len+1). r=c on bar 0 (r1=r2=c); then r=(r1+al*(c-r1)+lam*(2*r1-r2))/(1+lam) where r1,r2 = previous two outputs.
### median
len=3, ma=14, atr=14, mult=2. src=hl2; v=median of the last len values of src (mean of the middle two when even); ma=ema(v,14); up/lo = ma ± mult*atr(14).
### hamma
len=20. weights w_i = 0.54-0.46*cos(2*pi*i/(len-1)), i=0 (oldest)..len-1 (newest); v = sum(w_i*c)/sum(w_i).
### trima
len=20. odd len: sma(sma(c,(len+1)/2),(len+1)/2); even: a=len/2: sma(sma(c,a),a+1).
### ehma
len=20. ema( 2*ema(c,floor(len/2)) - ema(c,len), round(sqrt(len)) ).
### evwma
len=20. nb=sum(v,len). Start at first bar with nb defined: e=c. Then if nb>0: e=(nb-v)*e/nb + v*c/nb; else e unchanged.
### sinwma
len=14. weights sin((i+1)*pi/(len+1)), i=0 oldest..len-1; normalized by their sum.
### bw2
len=20. w=sqrt2*pi/len; a1=exp(-w); c2=2*a1*cos(w); c3=-a1^2; c1=(1-c2-c3)/4. f[0..1]=c; f[i]=c1*(c+2c[1]+c[2])+c2*f[1]+c3*f[2].
### dsma
len=40. w=sqrt2*pi/(0.5*len); a1=exp(-w); c2=2*a1*cos(w); c3=-a1^2; c1=1-c2-c3. z[i]=c[i]-c[i-2] (0 for i<2). f[i]=0 for i<2 else c1*(z+z[1])/2+c2*f[1]+c3*f[2]. rms=sqrt(sum(f^2,len)/len) defined from i=len-1. alpha=min(1, |f/rms|*5/len) (0 if rms=0). dsma = first c, then alpha*c+(1-alpha)*dsma[1]. (Clamp to 1 added for stability.)
### lagf
gamma=0.7. L0..L3 = c on bar 0. L0=(1-g)c+g*L0[1]; L1=-g*L0+L0[1]+g*L1[1]; L2=-g*L1+L1[1]+g*L2[1]; L3=-g*L2+L2[1]+g*L3[1] (L_k on the right are previous values, L0..L2 on the left are the NEW values of this bar). v=(L0+2L1+2L2+L3)/6.
### decyc
per=125. w=0.707*2*pi/per; al=(cos w+sin w-1)/cos w; hp=0 for i<2 else (1-al/2)^2*(c-2c[1]+c[2])+2(1-al)hp[1]-(1-al)^2 hp[2]. v=c-hp.
### adxvma
len=14. ad=adx(h,l,c,len,len).adx; hh=highest(ad,len); k=(2/(len+1))*ad/hh (0 if hh=0); v: first defined -> c; then v+=k*(c-v).
### rvwap
days=10. B=bars(days). v=sum(hlc3*vol,B)/sum(vol,B) (NaN if volume sum is 0).
### vwapw
Anchored VWAP restarting every ISO week (UTC): cumulative sum(hlc3*vol)/cumulative sum(vol) since the first bar of the week; NaN while cumulative volume is 0.
### vwapm
Same, restarting each UTC month.
### twap
Running mean of hlc3 since the period start; period = UTC day if barSec<86400 else UTC month.
### midp
len=14. v=(highest(h,14)+lowest(l,14))/2 (TA-Lib MIDPRICE).
### stsig
len=10, mult=3. Library supertrend(h,l,c,len,mult) (hl2 source, ATR rma). dir -1 = uptrend. buy when dir turns from +1 to -1, sell when -1 to +1. Lines up/dn = trail of the SuperTrend line (up when dir=-1).

## SKIPPED
none.

## UNSURE
- vmca: Cipher A has more elements (EMA ribbon, RSI+MFI area, Stoch RSI dots); only WaveTrend, the money-flow line and the WT cross dots (zero-line condition) are implemented.
- chopzone: the exact normaliser of the slope (I use hlc3) and the 25-scale are from memory; the plot is the angle itself instead of constant columns coloured by zone.
- sling: conservative entry rule (pullback on the previous bar, then close back beyond the fast EMA) assumed.
- kalman: own constant-velocity filter (see above), not Alex Grover's exact code.
- median: TradingView's "Median" built-in is assumed to be median(hl2,3) + EMA(14) + ATR(14)*2 bands.
- hamma: Hamming weights 0.54-0.46cos form assumed (endpoint weight 0.08).
- adxvma: the ADX-scaled smoothing factor is my reading of the common form.
- safezone: no 3-bar ratchet; stop for the next bar is plotted on the current bar.
- grm: only 1.6x, 2x, 3x drawn. pivwood: R3/S3/R4/S4 omitted. liqsw: no volume labels.
- twap: the daily/monthly anchor choice is mine.
