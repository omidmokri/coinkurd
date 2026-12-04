# spec23 — batch 23 (40 indicators): TASC 2015–2026, articles and Traders' Tips (Ehlers excluded)

Conventions as in spec01: `ema/sma/rma/wma/stdev/atr/rsi/adx/vwma/linreg/sum/roc/bb/tr/highest/lowest` are the ind.js library functions (ema/rma seeded with the SMA of the first n defined values; stdev population; tr[0]=h-l; rsi Wilder; roc in %; adx(h,l,c,n,n) gives adx, pdi, mdi; vwma NaN when the volume sum is 0). `hh(x,n)/ll(x,n)` = highest/lowest of the last n values, NaN when any of them is NaN. `norm(x,n)` = (x-ll(x,n))/(hh(x,n)-ll(x,n)), 0 when hh=ll. "cross up(a,b)" = a>b and a[i-1]<=b[i-1] (all four defined); "cross up(x,k)" for a constant k likewise. A signal array holds 1 on firing bars, NaN otherwise. `adapt(c,rate)`: v is seeded with c on the first bar where rate is defined, then v += min(1,rate)·(c-v); output v (held on bars where rate is NaN). The original TradeStation/MetaStock listings seed their XAverage with the first price; the library ema is SMA-seeded, so the first bars differ and converge after warm-up. Sources are the traders.com Traders' Tips page of the given month (public), which reprints each author's method.

### svsi
Slow Volume Strength Index. e=ema(c,ema=6). pos=v if c>e else 0; neg=v if c<e else 0 (only where e is defined). ap=rma(pos,len=14), an=rma(neg,14). s = an≠0 ? ap/an : 100; v = 100-100/(1+s) when s≠0, else the previous v is held. Levels 80/50/20.
Source: Vitali Apirine, TASC Aug 2015 (Traders' Tips page of that issue).

### hhlls
Higher High Lower Low Strength. For i≥1 with windows defined: HHS raw = (h-ll(h,len))/(hh(h,len)-ll(h,len)) if h>h[i-1] and the range>0, else 0; LLS raw = (hh(l,len)-l)/(hh(l,len)-ll(l,len)) if l<l[i-1] and the range>0, else 0. Keys hhs=100·ema(raw,len), lls likewise (len=20). Levels 60/50/10.
Source: Vitali Apirine, TASC Feb 2016 (Traders' Tips page of that issue).

### mhlma
Moving High-Low Midpoint Average. mid=(hh(h,len=3)+ll(l,len))/2; v=sma(mid,ma=10); cma=sma(c,ma). buy: cross up(cma,v); sell: cross down(cma,v).
Source: Vitali Apirine, TASC Aug 2016 (Traders' Tips page of that issue).

### esdb
Exponential Standard Deviation Bands. mid=ema(c,len=20); sd=sqrt(Σ_{k=0..len-1}(c[i-k]-mid[i])²/len) (deviations from the current EMA); up/lo = mid ± mult(2)·sd.
Source: Vitali Apirine, TASC Feb 2017 (Traders' Tips page of that issue).

### edb
Exponential Deviation Bands. mid=ema(c,len=20); ed=ema(|mid-c|,len); up/lo = mid ± mult(2)·ed.
Source: Vitali Apirine, TASC Jul 2019 (Traders' Tips page of that issue).

### wdmacd
Weekly & Daily MACD. wk = ema(c,fast·wkmul)-ema(c,slow·wkmul) (12,26, wkmul 5: the weekly MACD on daily bars); rel = wk + (ema(c,fast)-ema(c,slow)). buy: cross up(rel,wk); sell: cross down. Levels 0.
Source: Vitali Apirine, TASC Dec 2017 (Traders' Tips page of that issue).

### apama
Adaptive Price-zone AMA vs KAMA. fs=2/(fast+1), ss=2/(slow+1) (2,30). AMA: pds=len+1 (len 10); with H=hh(h,pds), Lo=ll(l,pds): m=|(c-Lo)-(H-c)|/(H-Lo) (0 if H=Lo); sc=(m(fs-ss)+ss)²; seeded with c[i-1] on the first defined bar, then a+=sc(c-a). KAMA: from i=len, er=|c-c[i-len]|/Σ_{k<len}|c[i-k]-c[i-k-1]| (0 if the sum is 0), sc=(er(fs-ss)+ss)², seeded with c[i-1], k+=sc(c-k). buy: cross up(ama,kama); sell: cross down. Doubt: the seeds are our choice.
Source: Vitali Apirine, TASC Apr 2018 (Traders' Tips page of that issue).

### aema
Adjusted EMA. From i0=max(len,rngl)-1: v=sma(c,len) on the first bar, then m2=|(c-ll(l,rngl))-(hh(h,rngl)-c)|/(hh-ll) (0 if flat), v += 2/(len+1)·(1+m2)·(c-v). Defaults len 10, rngl 10.
Source: Vitali Apirine, TASC Apr 2019 (Traders' Tips page of that issue).

### rocbands
ROC with RMS bands. r=roc(c,roc=12) (%); v=ema(r,sm=3); up=sqrt(sma(r²,len=12)), lo=-up. Level 0.
Source: Vitali Apirine, TASC Mar 2021 (Traders' Tips page of that issue).

### mab
Moving Average Bands. a=ema(c,slow=50), b=ema(c,fast=10); dev=sqrt(sum((a-b)²,fast)/fast)·mult(1); up/lo = a ± dev; keys up, mid=a, lo, fast=b.
Source: Vitali Apirine, TASC Aug 2021 (Traders' Tips page of that issue).

### mabw
Moving Average Band Width. With dev as in mab: v=200·dev/a (a≠0); llv=ll(v,slow) (lowest width, the squeeze reference).
Source: Vitali Apirine, TASC Aug 2021 (Traders' Tips page of that issue).

### rsema
Relative Strength Adjusted EMA. u=max(c-c[i-1],0), d=max(c[i-1]-c,0) from bar 1; eu=ema(u,adjlen), ed=ema(d,adjlen); RS=|eu-ed|/(eu+ed+0.00001); rate=2/(len+1)·(1+adjmul·RS); v=adapt(c,rate). Defaults 50,50,10.
Source: Vitali Apirine, TASC May 2022 (Traders' Tips page of that issue).

### rsvaema
Relative Strength Volume-Adjusted EMA. As rsema but u=v on up closes (else 0), d=v on down closes (else 0). Defaults 10,10,10.
Source: Vitali Apirine, TASC Oct 2022 (Traders' Tips page of that issue).

### lradjema
Linear Regression Adjusted EMA. dist=|linreg(c,adjlen,0)-c|; st=norm(dist,adjlen); rate=2/(len+1)·(1+adjmul·st); v=adapt(c,rate). Defaults 50,50,3.
Source: Vitali Apirine, TASC Sep 2022 (Traders' Tips page of that issue).

### tradjema
True Range Adjusted EMA. TR=max(c[i-1],h)-min(c[i-1],l) from bar 1; st=norm(TR,adjlen); rate=2/(len+1)·(1+adjmul·st); v=adapt(c,rate). Defaults 40,40,10.
Source: Vitali Apirine, TASC Jan 2023 (Traders' Tips page of that issue).

### sdo
Stochastic Distance Oscillator. d=|c-c[i-len]| (len 12); z=norm(d,sdolb=200); s = +z if c>c[i-len], -z if c<, 0 if equal; v=100·ema(s,sm=3). Levels ±40, range ±100. Doubt: the TradeStation listing takes the lowest distance over Period; the article and the other listings use the look-back (sdolb), which we follow.
Source: Vitali Apirine, TASC Jun 2023 (Traders' Tips page of that issue).

### camind
CAM indicator (coloured dots at the close). a=adx(len=10).adx; macd=ema(c,12)-ema(c,26). ar=a>a[i-1], mr=macd>macd[i-1]. cup (both rising), cpb (both falling, pullback), cdn (ADX rising, MACD falling), cct (ADX falling, MACD rising, counter-trend); each key = close on its bars, NaN otherwise.
Source: Barbara Star, TASC Jan 2018 (Traders' Tips page of that issue).

### starmacd
Star's WMA/EMA zones and Aroon. w=wma(c,wma=34), e=ema(c,ema=55). top=1 on the first bar of the zone c<w and c≥e; bot=1 on the first bar of the zone e>w and c>w (the article colours every bar of the zone; we mark only its start so the chart stays readable). Aroon over len+1 bars (len 25): bh/bl = bars since the highest high / lowest low in [i-len,i] (ties go to the most recent bar); au=100(len-bh)/len, ad=100(len-bl)/len. aup: cross up(au,ad); adn: cross down. Doubt: the article also colours MACD bars; we draw only the zones and Aroon crosses.
Source: Barbara Star, TASC May 2016 (Traders' Tips page of that issue).

### svestrsi
SVE Stochastic RSI. r=rsi(c,rsi=13); v=100·sma(r-ll(r,sl),sm)/(0.1+sma(hh(r,sl)-ll(r,sl),sm)) (sl 5, sm 8). Levels 80/50/20.
Source: Sylvain Vervoort, TASC Feb 2019 (Traders' Tips page of that issue).

### congama
Congestion-adaptive MA. α=(hh(h,len)-ll(l,len))/sum(tr,len) (1 when the sum is 0) (len 20). From the first defined bar, seeded with c[i-1]: v=α·c+(1-α)·v. buy (V, valley): v>v[i-1] and v[i-1]<v[i-2]; sell (P, peak) mirrored. Doubt: the valley/peak marks follow the Zorro sample in the Tips.
Source: Scott Cong, TASC May 2023 (Traders' Tips page of that issue).

### vacc
Velocity and Acceleration. raw=Σ_{k=1..len}(c-c[i-k])/k / len (len 21); av=ema(raw,sm=5); v=200·av/len (velocity line). a=100·Σ_{k=1..len}(av-av[i-k])/k / len (acceleration, hist). Doubt: the TradeStation indicator plots only the velocity; the acceleration scale is ours.
Source: Scott Cong, TASC Nov 2023 (Traders' Tips page of that issue).

### tti
Trend Thrust Indicator. f=vwma(c,fast=13), s=vwma(c,slow=26); m=(f/s)²; tti=f·m-s/m; sg=sma(tti,sig=9); h=tti-sg (hist). Level 0.
Source: Buff Pelz Dormeier, TASC Aug 2024 (Traders' Tips page of that issue).

### dormsys
Dormeier's ADX / TTI / VPCI system. tti and sg as above; ax=adx(len=14).adx; VPCI = (vwma(c,long)-sma(c,long))·(vwma(c,short)/sma(c,short))·(sma(v,short)/sma(v,long)) (5,25). State flat/long: when long, exit (key exit) when VPCI<0; when flat, buy when ax>adxth (30), tti>sg and VPCI>0.
Source: Buff Pelz Dormeier, TASC Aug 2024 (Traders' Tips page of that issue, system rules).

### tpr
Trend Persistence Rate. s=sma(c,sm=5); slope=100(s-s[i-1])/s[i-1] (% per bar); up=1 when slope>tprthr, dn=1 when slope<-tprthr; v=|100(sum(up,len)-sum(dn,len))/len| (len 20). Level 50. Doubt: the original threshold is in pips/points (forex); ours is a % of price, default 0.2%.
Source: Richard Poster, TASC Feb 2021 (Traders' Tips page of that issue).

### rodc
Rate of Directional Change. For each bar, a zigzag on the closes c[i-win]…c[i-1] (win 30), walked oldest first: start up with extreme x=c[i-win], count 1; going up, a higher close moves x, a drop of ≥rodcpct % from x reverses (count+1, x=that close); going down mirrored. raw=100·count/win; v=sma(raw,sm=3). Doubt: the original zigzag threshold is in pips (forex); ours is a % of price, default 3%; the listing's loop order looked reversed, we walk chronologically.
Source: Richard Poster, TASC Mar 2024 (Traders' Tips page of that issue).

### adxosc
ADX oscillator. r=adx(len=10); v = adx if pdi-mdi≥0 else -adx. Keys (hist): nt=v when adx<lo (15, no trend), else up=v when v≥0, dn=v when v<0. Levels ±40, ±15, 0. Sparse (keys are colours of one histogram).
Source: Neil Jon Harrington, TASC Dec 2024 (Traders' Tips page of that issue).

### batrsi
Bufi's adaptive-threshold RSI(2). r=rsi(c,rsi=2); from i=len (8): when stdev(c,len)≠0, bat=clamp(((c-c[i-len])/len)/stdev(c,len), -0.5, 0.5), else bat keeps its previous value (starts 0); th=lo·batk·bat (14·6). State: flat → buy when r<th; long → exit when i-entry>exit (29 bars). Doubt: the dollar stop is ignored; the slope is the end-to-end slope (TLSlopeEasy), stdev population as in TradeStation.
Source: Francesco Bufi, TASC Oct 2024 (Traders' Tips page of that issue).

### plchart
Points & Line chart. box=plbox(c) (price <0.25→0.025, <0.5→0.05, <1→0.1, <5→0.25, <20→0.5, <100→1, <200→2, <500→5, <1000→10, <2000→20, <5000→50, <10000→100, <20000→200, else 500); base=floor(c/box)·box. last=base on the first bar, dir=+1. Up: base≥last+box → last=base; else c≤last-plrev·box (plrev 3) → dir=-1, last=base, sell. Down mirrored (base≤last-box continues; c≥last+plrev·box reverses, buy). Keys up=last when dir=+1, dn=last when dir=-1 (step lines). Sparse.
Source: Mohamed Ashraf Mahfouz & Mohamed Meregy, TASC Nov 2025 (Traders' Tips page of that issue).

### mtfvote
Multi-timeframe stochastic vote. For each Q in [63,31,15,21,10,5] the closes at bars with i mod Q = 0 form a sampled series; once it has ≥stoch samples (21), K=100(c-min)/(max-min) over its last stoch samples (current close c; 0 when flat). A daily K from hh(h,stoch)/ll(l,stoch) is added. bp = number of K<lo (20), sp = number of K>hi (80), reported once the daily K is defined. Levels 5, 0. Doubt: the article samples true weekly/monthly bars; we sample every Q bars by index.
Source: F. Arden Thomas, TASC Nov 2020 (Traders' Tips page of that issue).

### tagwk
Tagher weekly trend count. UTC week = floor((floor(t/86400)+3)/7). Weeks are taken in order of appearance, each with its high, low and last close. At the first bar of a new week, once two weeks have ended: nt = +1 if the last close of the week just ended is above the high of the week before it, -1 if below that week's low, else unchanged; on a change the counter resets (buy on a flip to +1, sell on a flip to -1, not from the initial 0). Each bar: up=++count while +1, dn=-(++count) while -1. Sparse. Doubt: evaluated on the first bar of the next week (as the listing does when Friday is missing).
Source: Alfred François Tagher, TASC Feb 2024 (Traders' Tips page of that issue).

### katrate
Katsanos stock rating (single-symbol part). vf=ema(VFI(len=130,coef 0.2,vcoef 2.5),3) with VFI: tp=hlc3, inter=ln tp-ln tp[i-1], vin=stdev(inter,30), cut=coef·vin·c, va=sma(v,len), vc=min(v,va[i-1]·vcoef), vcp=±vc when tp-tp[i-1] is beyond ±cut else 0, VFI=sum(vcp,len)/va[i-1]. m=sma(c,ma=100). v = [vf>0] + [c>m] + [m>m[i-4]] + [sum(c<m,63)<7] (0…4). Doubt: the SPY/market term and the 268-bar listing gate are dropped (single symbol).
Source: Markos Katsanos, TASC Jun 2018 (Traders' Tips page of that issue).

### calatrbo
Calhoun ATR breakout setup. at=sma(tr,atr=14); m=sma(c,ma=100); rg=h-l. buy when cross up(c,m), at ≥ max(at[i-1..i-len]) (len 14), and rg>sma(rg,wrlb=5)·mult(1.5). Doubt: dollar entry offsets and the trailing stop are dropped; the mark is on the setup bar.
Source: Ken Calhoun, TASC Jun 2016 (Traders' Tips page of that issue).

### caladxbo
Calhoun ADX breakout. a=adx(len=14).adx; buy when cross up(a,adxth=40) and v≥sma(v,volavg=20)·volmul(1.1).
Source: Ken Calhoun, TASC Mar 2016 (Traders' Tips page of that issue).

### calgcbo
Calhoun golden-cross breakout. f=sma(c,fast=50), s=sma(c,slow=200). On cross up(f,s): level=highest(h,len=20), armed. On cross down(f,s): disarmed. Per bar after that: if long and cross down(c,f) → exit; else if armed, flat, c>level and v≥sma(v,fast)·volmul(1.5) → buy, long, disarmed. lvl=level while armed. Sparse.
Source: Ken Calhoun, TASC Mar 2017 (Traders' Tips page of that issue).

### cal4day
Calhoun four-day up pattern. pat(j)= four white candles c>o at j-3…j. On a new pattern (pat(i) and not pat(i-1)) level=max(h[i-3..i]). buy when h>level on one of the maxwait bars (2) after the pattern bar (checked before a new pattern is looked for on that bar; a new pattern replaces a pending one). lvl=level on the pattern bar and the next maxwait-1 bars while no buy has fired. Sparse.
Source: Ken Calhoun, TASC Nov 2017 (Traders' Tips page of that issue).

### calmr
Calhoun channel mean-reversion. ub=highest(h,len=20), lb=lowest(l,len); m=sma(c,ma=50). From i=len-1: l==lb → lr=l, LOK=false, SOK=true; h==ub → hr=h, LOK=true, SOK=false (checked after). trig=(hr+lr)/2 once both exist. buy when LOK at the previous bar and now, cross up(c,trig) and c>m (then LOK=false); sell mirrored with SOK, cross down and c<m.
Source: Ken Calhoun, TASC Jan 2017 (Traders' Tips page of that issue).

### bbengulf
Bollinger-band bullish engulfing. b=bb(c,len=20,mult=2). buy when bullish engulfing (c>o, c[i-1]<o[i-1], c>o[i-1], o<c[i-1]) and c[i-1]<lo[i-1] and c>lo and l<lo. Keys up/mid/lo, buy.
Source: Pawel Kosinski, TASC Oct 2019 (Traders' Tips page of that issue).

### garnerzs
Garner z-score system. m=sma(c,len=10); sd = sample stdev of the last len closes about m; z=(c-m)/sd. f=sma(c,fast=10), s=sma(c,slow=100). State: long → exit when cross down(f,s) or z crosses up through -zexit (0.5); short → exit when cross up(f,s) or z crosses down through +zexit; flat → buy when z crosses down through -zent (1) and f>s; sell when z crosses up through +zent and f<s.
Source: Anthony Garner, TASC May 2019 (Traders' Tips page of that issue).

### luorsi
Luo trend-filtered RSI. r=rsi(c,14). Swing on closes, confirmed at j=i-1: high when c[j]>c[j-1] and c[j]≥c[i] (checked first), low when c[j]<c[j-1] and c[j]≤c[i]. The first swing seeds sp. A high ≥sp·(1+luoret%) with dir≤0 → dir=+1, sp=that high; with dir=+1 a higher high updates sp. Lows mirrored with (1-luoret%) (20%). State: flat → buy when r crosses down through lo (30) and dir=+1; long → exit when r crosses up through hi (70) or dir=-1. Doubt: our reading of the swing rule (one confirming bar).
Source: Kevin Luo, TASC Jun 2015 (Traders' Tips page of that issue).

### condcandle
Conditioned candle segments. rg=h-l; ar=sma(rg,len=12); rm=min(1,rg/ar); seg=100/segs (5). ho=floor(((h-o)/(rg/100))·rm/seg+0.5); hc same with h-c; ol same with o-l. NaN when rg or ar is 0. Step lines.
Source: David Cline, TASC Feb 2015 (Traders' Tips page of that issue).
