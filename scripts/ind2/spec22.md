# spec22 — batch 22: TASC articles and Traders' Tips 2005–2014 (Ehlers excluded) (20 indicators)

Conventions as in spec01 (`ema/sma/rma/wma/stdev/highest/lowest/atr/rsi/adx/psar/linreg/tema/sum/tr` are the ind.js library functions, TradingView-compatible; ema/rma seeded with the SMA of the first n defined values; stdev population; TR[0]=h-l; `linreg(x,n,-1)` = the regression line projected one bar ahead). `hlc3=(h+l+c)/3`, `ohlc4=(o+h+l+c)/4`. "cross up(a,b)": a[i]>b[i] and a[i-1]<=b[i-1] (all four defined); "cross down" mirrored. Signal arrays hold 1 on firing bars, NaN otherwise. `HI(x,n)/LO(x,n)`: max/min of the last n values, NaN if any of them is NaN. `slope(x,n)`: least-squares slope of the last n values against time 0..n-1 (NaN if any is NaN). `trail(dir,x)`: key `up` = x where dir>0, `dn` = x where dir<=0. "flips": `buy` when dir becomes +1 from -1, `sell` when it becomes -1 from +1 (bars without a direction are skipped).
Vervoort Heikin-Ashi (`HA`): haOpen[0]=o[0]; haOpen[i]=(ohlc4[i-1]+haOpen[i-1])/2; haC=(ohlc4+haOpen+max(h,haOpen)+min(l,haOpen))/4.
Sources: the Traders' Tips pages of traders.com for the month given (formula code by the vendors there, written from the article) and the article summaries. Line ranges were not copied; every formula is restated here.

### bergvol — Berg volatility system
Source: Jim Berg, "The Truth About Volatility", TASC Feb 2005 (Traders' Tips Feb 2005).
a=atr(atr=10). ent=LO(l,len=20)+mult(2)·a (entry line); ext=HI(h,20)-2a (exit line); stop=HI(c-2a, bgtrail=15) (trailing stop); ptk=ema(h, ema=13)+2a (profit-taking line). buy: close crosses up ent; sell: close crosses down stop. Keys ent, ext, stop, ptk, buy, sell.

### stardirbo — directional breakout state
Source: Barbara Star, "Directional Breakout", TASC Feb 2005 (Traders' Tips Feb 2005).
m=sma(c,len=20). v=+1 if l>m (whole bar above), -1 if h<m (whole bar below), else 0 (hist). bu when v changes to +1, bd when v changes to -1 (previous v defined and different). Doubt: the article colours bars; the ±1/0 state is our numeric form.

### palmpb — Palmquist moving-average pullbacks
Source: Steve Palmquist, "Moving Average Pullbacks", TASC Apr 2005 (long) and "Short-Side Moving Average Pullbacks", Sep 2005 (Traders' Tips of both months).
From bar i>=40. Long setup at i: min(c[i-4..i]) > max(c[i-39..i-20]) (new high area) and c[k]>=ml[k] for the last ma bars (ml=sma(c,ma=30), all defined) and c-ml < pct(1.5)%·c. buy at i: setup at i-1 and h[i]>h[i-1], not if buy fired at i-1. Short: ms=sma(c,pbsma=35); max(c[i-4..i]) < min(c[i-39..i-20]), c[k]<=ms[k] for the last 15 bars, ms-c < pbspct(1)%·c, l[i]<l[i-1], raw stochastic %K(14)[i-1] < 80; sell fires then, not if sell fired at i-1. Keys ml, ms, buy, sell. Doubt: the articles' stock filters (price, volume) dropped.

### belkuci — Belknap Universal Cycle Index
Source: Stuart Belknap, "Cycles In Time And Money", TASC May 2005 (Traders' Tips May 2005).
len=25 (cycle length), mid=floor(len/2), sh=max(1,floor(mid/2)). ma=sma(c,len); yom[i]=100(c[i-mid]-ma[i])/ma[i]. var=sma(yom²,50)-sma(yom,50)² (floored at 0); som[i]=sqrt(var[i-mid]); sig=sma(som,len). yme=100(ema(c,sh)-ema(c,mid))/ema(c,mid); ys=linreg(yme,6,0); v=100·ys/sig (sig>0). Levels ±50.

### mcentropy — McEwan entropy
Source: Ron McEwan, "Entropic Analysis Of Equity Prices", TASC Nov 2006 (Traders' Tips Nov 2006).
r=ln(c/c[i-1]); P=(sma(r,len=30)/sqrt(sma(r²,30))+1)/2; v=100·P (50 when the rms is 0). 50 = no edge.

### leibtrig — Leibfarth four-switch trigger
Source: Lee Leibfarth, "Developing Your Own Indicators", TASC Jan 2006 (Traders' Tips Jan 2006).
Four ±1 switches: c>psar(0.02,0.02,0.2); rsi(c,rsi=14)>50; sma(c,fast=5)>sma(c,slow=10); Chaikin volatility cv=100(e-e[i-len])/e[i-len] with e=ema(h-l,len=10), cv>0. v=sum (−4..4, step). buy: v reaches +4 while the last signal was not a buy; sell: v reaches -4 while the last was not a sell.

### svapo — short-term volume and price oscillator
Source: Sylvain Vervoort, "Short-Term Volume And Price Oscillator", TASC Nov 2007 (Traders' Tips Nov 2007).
hc=tema(HA close, round(len/1.6)) (len 8); va=sma(v,5·len) of the previous bar; vtr=tema(slope(v,len),len). term=+min(v,2va) if hc>hc[i-1](1+svcut/1000) and (vtr>=vtr[i-1] or vtr[i-1]>=vtr[i-2]); -min(v,2va) if hc<hc[i-1](1-svcut/1000) and (vtr>vtr[i-1] or vtr[i-1]>vtr[i-2]); else 0 (svcut 1). v=tema(sum(term,len)/(va+1),len). up=svdevh(1.5)·stdev(v,sdl=100); lo=-svdevl(1.3)·stdev(v,100). Doubt: follows the MetaStock version (the TradeStation port differs slightly in the volume trend test).

### arsi — asymmetrical RSI
Source: Sylvain Vervoort, "ARSI, The Asymmetrical RSI", TASC Oct 2008 (Traders' Tips Oct 2008).
From bar i=len (14): uc=#bars k in the last len with c[k]>=c[k-1]; dc=len-uc. ub=max(Δc,0), db=max(-Δc,0). um+=(ub-um)/uc if uc>0 (an EMA with period = count of up bars, alpha 1/uc); dm+=(db-dm)/dc if dc>0; both start at 0. v=100-100/(1+um/dm) if dm>0; 100 if only um>0; 50 if both 0. (EMA of period 2·count-1 as in the article, i.e. alpha 1/count, with a period that changes every bar.) Doubt: seed (0) and the zero-count handling are ours.

### svetrends — trailing resistance and support stop (TR&NDS)
Source: Sylvain Vervoort, "Trailing Resistance & Support Stops", TASC Jul 2009 (Traders' Tips Jul 2009).
Modified true range as in vervatr: hilo=min(h-l, 1.5·sma(h-l,atr=10)); href = l<=h[i-1] ? h-c[i-1] : (h-c[i-1])-0.5(l-h[i-1]); lref = h>=l[i-1] ? c[i-1]-l : (c[i-1]-l)-0.5(l[i-1]-h); diff=max(hilo,href,lref); am=rma(diff,10). Support S (from bar 4): if l, l[i-1], l[i-3], l[i-4] all >= l[i-2] → l[i-2]; elif l>h[i-1]·1.0013 → h[i-1]·0.9945; elif l>S[i-1]·1.1 → S[i-1]·1.05; else S[i-1]. res=c+mult(2.8)·am. Trend line t: first S; if h>t[i-1] and h[i-1]>t[i-1] → max(t[i-1],S); elif h<t[i-1] and h[i-1]<t[i-1] → min(t[i-1],res); elif h>=t[i-1] → S; else res. dir=c>t?1:-1. Keys up/dn, buy/sell (flips). Doubt: averaging of the modified range assumed Wilder's (the tip's line was truncated).

### svebbpb — SVE smoothed Bollinger %b
Source: Sylvain Vervoort, "Smoothing The Bollinger %b", TASC May 2010 (Traders' Tips May 2010).
t1=tema(HA close, svtema=8); t2=tema(t1,8); zl=2t1-t2; z=tema(zl,8). sd=stdev(z,len=18); v=25(z+2sd-wma(z,18))/sd. up=50+mult(1.6)·stdev(v,sdl=63); lo=50-1.6·stdev(v,63).

### clearswing — Clear method swing line
Source: Ron Black, "Getting Clear With Short-Term Swings", TASC Sep 2010 (Traders' Tips Sep 2010).
State upswing (start 0, hH=lH=h[0], lL=hL=l[0]). Each bar, first: if upswing: hH=max(hH,h), hL=max(hL,l); if h<hL → upswing off, lL=l, lH=h. Then if not upswing: lL=min(lL,l), lH=min(lH,h); if l>lH → upswing on, hH=h, hL=l. line = hL in upswing, lH in downswing; dir ±1. Keys up/dn, buy/sell (flips).

### konnerrsi — Konner's RSI with RSI
Source: Peter Konner, "Combining RSI With RSI", TASC Jan 2011 (Traders' Tips Jan 2011).
rs=rsi(c,slow=17), rq=rsi(c,fast=5); ml=sma(c,long=40), mq=sma(c,short=10). Two positions (slow, quick), flat at start. Each bar: slow exit if in slow and (rs crosses down lo=40 or c<ml) → ex; quick exit if in quick and (rq crosses down 40 or c<mq) → ex. Then slow entry if not in slow and rs crosses up hi=60 and c>ml → buy (quick position closed, no ex); else quick entry if both flat and rq crosses up 60 and c>mq → qbuy. An entry on the same bar removes ex. Keys rs, rq, buy, qbuy, ex. Doubt: our reading of the quick-trade condition (only while the slow trade is flat).

### ib3bar — three-bar inside bar
Source: Johnan Prathap, "Three-Bar Inside Bar Pattern", TASC Mar 2011 (Traders' Tips Mar 2011).
Bar i-1 inside bar i-2 (h[i-1]<h[i-2] and l[i-1]>l[i-2]). buy: c>c[i-1] and c[i-2]>c[i-3]; sell: c<c[i-1] and c[i-2]<c[i-3]. (The article's fixed % stop and target are left to the user.)

### svestochift — SVE stochastic IFT on price
Source: Sylvain Vervoort, "Applying The Put/Call Ratio Indicator", TASC Dec 2011 (Traders' Tips Dec 2011), the price version.
rb = rainbow: ten successive wma(·, rbwlen=2), rb=(5w1+4w2+3w3+2w4+w5+…+w10)/20. s=100·sum(rb-LO(rb,stoch=30),k=5)/sum(HI(rb,30)-LO(rb,30),5) (denominator >0; the article adds 0.0001 instead). x=0.1(s-50); v=((e^{2x}-1)/(e^{2x}+1)+1)·50. buy: v crosses up 30; sell: crosses down 60.

### revmacd — reversing MACD
Source: Johnny Dough, "Reversing MACD", TASC Jan 2012, and "Reversing MACD: The Sequel", Nov 2013 (Traders' Tips of both).
ax=2/(fast+1), ay=2/(slow+1) (12, 26); ex=ema(c,fast), ey=ema(c,slow), m=ex-ey, s=ema(m,sig=9). base=(1-ay)ey-(1-ax)ex. Close that would give MACD=m next bar: P(m)=(m+base)/(ax-ay). Plotted as % of close: eq=100(P(m)/c-1) (MACD unchanged), zero=100(P(0)/c-1) (MACD = 0), sg=100(P(s)/c-1) (MACD = signal). Doubt: % form is ours (the article plots the prices).

### startmv — TMV bar state and volume surges
Source: Barbara Star, "Trade Breakouts And Retracements With TMV", TASC Feb 2012 (Traders' Tips Feb 2012).
a=adx(len=10,10).adx; m=sma(c,ma=8). v = a>a[i-1] ? (c>m ? 1 : c<m ? -1 : 0) : 0 (hist; +1 green, -1 red, 0 neutral bars). vs where 100(v-sma(v,tmvvol=20))/sma(v,20) > 50 (volume surge). Doubt: partial TMV (the Keltner and CCI parts are existing indicators).

### svevolb — SVE volatility bands
Source: Sylvain Vervoort, "Within The Volatility Band", TASC Aug 2013 (Traders' Tips Aug 2013).
tp=hlc3; r = tp>=tp[i-1] ? tp-l[i-1] : tp[i-1]-l. dh=ema(sma(r,svsum=13)·mult(3.55), len=8); ma=ema(tp,8); up=ema(ma,8)+dh; lo=ema(ma,8)-svlow(0.9)·dh; mid=sma(ma,8). Doubt: written from the tip summary; vendor versions differ in minor details.

### svehatyp — SVE HA / typical-price crossover
Source: Sylvain Vervoort, "An Expert Of A System", TASC Oct 2013 (Traders' Tips Oct 2013).
ty=ema(hlc3,fast=5); hac=ema(HA close,slow=8). State +1 when ty>hac and c>o, -1 when ty<hac and c<o, else held. buy/sell = flips. Keys ty, hac, buy, sell.

### dickfom — relative volume and freedom of movement
Source: Melvin Dickover, "Evidence-Based Support & Resistance", TASC Apr 2014 (Traders' Tips Apr 2014).
P=len=60. rv=(v-sma(v,P))/stdev(v,P). am=|c-c[i-1]|/c[i-1]. sc(x)=1+9(x-LO(x,P))/(HI(x,P)-LO(x,P)) (NaN if flat). vm=sc(rv)/sc(am); fom=(vm-sma(vm,P))/stdev(vm,P). sr where fom>hi (2): bar likely to become support/resistance. Keys fom, rv, sr. Doubt: no zero floor on rv.

### kaufsdiv — Kaufman slope divergence
Source: Perry Kaufman, "Slope Divergence: Capitalizing On Uncertainty", TASC Jun 2014 (Traders' Tips Jun 2014).
k=raw stochastic %K(stoch=10). For m in (kslope1 5, kslope2 8, kslope3 13): ps=slope(c,m), ms=slope(k,m). nb=#(ps>0 and ms<0), ns=#(ps<0 and ms>0); v=nb-ns (hist). Position (start 0): if pos≠0 and (all three ps>0 and all ms>0, or all three <0) → ex, pos=0. Then if nb>ns and pos≠1 → buy, pos=1; elif ns>nb and pos≠-1 → sell, pos=-1. Keys v, buy, sell, ex.
