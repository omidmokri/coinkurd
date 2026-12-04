# spec13 — batch 13: trend-following lines, trailing stops and trend-strength/regime measures (20 indicators)

Conventions as in spec01: `sma/ema/rma/stdev/highest/lowest/atr/adx/alma/tema/bb/sum/ichimoku` are the ind.js library functions (TradingView-compatible; ema/rma seeded with the SMA of the first n defined values; stdev population). `hl2=(h+l)/2`, `ohlc4=(o+h+l+c)/4`. A signal array holds 1 on firing bars, NaN elsewhere. `trail(dir,x)`: key `up` = x where dir>0, key `dn` = x where dir<=0. "flips(dir)": `buy`=1 on a bar where dir becomes +1 and the previous defined dir was −1; `sell` likewise to −1 from +1 (the first defined dir never fires). Several indicators below are written from a published description rather than a formula listing; where the original leaves something open the choice made here is stated, and approximations are marked as such.

Dropped while building (already taken by neighbouring batches): DiNapoli DMAs (08), Blau DTI and Pee TDI (10), Clenow momentum (19), Valcu Heikin-Ashi (07), Minervini template (18), Andrews pitchfork, TD Lines, Gann swing chart and Speed Resistance Lines (17).

### kasedev — Kase DevStops (APPROXIMATION)
Source: Cynthia Kase, "Trading with the Odds" (1996). Kase's exact DevStop (with her skew correction) is not public; this is the commonly published approximation, marked as such in the name. len=30, fast=10, slow=21. Two-bar range R2[i] (i>=2) = max(h[i],h[i-1],c[i-2]) − min(l[i],l[i-1],c[i-2]). av=sma(R2,len), sd=stdev(R2,len). Trend d=+1 if sma(c,fast)>sma(c,slow) else −1. For k in (0, 1, 2.2, 3.6) → keys w, d1, d2, d3: raw = d>0 ? max(h[i],h[i-1]) − (av+k·sd) : min(l[i],l[i-1]) + (av+k·sd). Ratchet: if d equals the previous bar's d (and that bar had a value) the line is max(raw, prev) for d>0, min(raw, prev) for d<0; on a trend change it restarts at raw. No signals.

### vervatr — Modified ATR Trailing Stop
Source: Sylvain Vervoort, "Average True Range Trailing Stops", TASC June 2009. len=5, mult=3.5. HiLo=min(h−l, 1.5·sma(h−l,len)); Href = l<=h[i-1] ? h−c[i-1] : (h−c[i-1]) − 0.5(l−h[i-1]); Lref = h>=l[i-1] ? c[i-1]−l : (c[i-1]−l) − 0.5(l[i-1]−h); diff=max(HiLo,Href,Lref) (from bar 1); loss=mult·rma(diff,len). Trail: first defined bar c−loss; then if c>prev and c[i-1]>prev → max(prev, c−loss); elif c<prev and c[i-1]<prev → min(prev, c+loss); elif c>prev → c−loss; else c+loss. dir=+1 if c>trail else −1. Keys up/dn=trail(dir,trail), buy/sell=flips(dir).

### guppycbl — Guppy Count Back Line
Source: Daryl Guppy, "Trend Trading" (2004). len=10. For each bar i>=len−1: mh = bar of the highest high in [i−len+1, i] (latest bar on ties); starting with ref=l[mh], go back from mh−1 (at most 100 bars) and each time a bar has l<ref set ref to it; after two such bars (three bars counted with mh) the long CBL = ref (else NaN). Short CBL mirrored from the lowest low bar ml (latest on ties) with highs > ref. State d (starts 0): if short CBL defined and c>shortCBL → +1; elif long CBL defined and c<longCBL → −1; else unchanged. Line = long CBL when d=+1, short CBL when d=−1 (only after d≠0). Keys up/dn, buy/sell=flips.

### bbstop / pcstop / vcstop — igorad's channel stops (APPROXIMATION of the logic)
Source: igorad's MetaTrader "BBands_Stop", "PriceChannel_Stop" and "VoltyChannel_Stop" (2005–2006), written from their published logic as known; exact original details (initialisation) may differ. Common core over a channel (smax, smin) per bar: with pmax/pmin = the previous bar's (ratcheted) channel: if c>pmax → tr=+1; elif c<pmin → tr=−1; elif tr==0 (first decision, added here so the stop starts) → tr = c>=(pmax+pmin)/2 ? +1 : −1. Then if tr>0 and smin<pmin → smin=pmin; if tr<0 and smax>pmax → smax=pmax. Adjusted stops (bmax,bmin)=adj(smax,smin), ratcheted the same way against the previous bar's bmax/bmin. Line = bmin when tr>0, bmax when tr<0. Keys up/dn, buy/sell=flips(tr).
- bbstop: len=20, mult=2, mrisk=1: smax/smin = bb(c,len,mult) upper/lower; adj: w=0.5(mrisk−1)(smax−smin), (smax+w, smin−w).
- pcstop: len=9, pcrisk=0.3: H=highest(h,len), Lw=lowest(l,len), d=(H−Lw)·pcrisk; smax=H−d, smin=Lw+d; adj = identity.
- vcstop: len=1 (MA length), atr=10, mult=4: m=sma(c,len), smax=m+mult·atr(atr), smin=m−mult·atr; adj = identity.

### bullbear — Bull and Bear Market Regime
Source: A. Lunde & A. Timmermann, "Duration Dependence in Stock Prices" (JBES 2004): a bull market ends after a fall of λ from its peak, a bear market after a rise of λ from its trough (here bbrise=bbdrop=20 %, on closes). State st=0 at bar 0 with hi=lo=c[0]: while 0, track hi/lo of closes; c>=lo(1+rise) → bull with peak=c; elif c<=hi(1−drop) → bear with trough=c. Bull: peak=max(peak,c); c<=peak(1−drop) → bear, trough=c. Bear: trough=min(trough,c); c>=trough(1+rise) → bull, peak=c. Line = peak(1−drop) in a bull, trough(1+rise) in a bear. Keys up/dn, buy/sell=flips.

### renkotr — Renko Trend Line (percent box)
Source: Renko as described by Steve Nison, "Beyond Candlesticks" (1994); the box is a fixed percent (log-scale bricks) so it is causal. pct=2, bx=ln(1+pct/100), x=ln(c), x0=ln(c[0]), E=1e-9. d=0: x>=x0+bx → k=floor((x−x0)/bx+E), top=x0+k·bx, bot=top−bx, d=1; x<=x0−bx → k=floor((x0−x)/bx+E), bot=x0−k·bx, top=bot+bx, d=−1. d=1: x>=top+bx → top+=floor((x−top)/bx+E)·bx, bot=top−bx; elif x<=bot−bx → bot−=floor((bot−x)/bx+E)·bx, top=bot+bx, d=−1. d=−1 mirrored (reversal needs a close one box beyond the other side of the last brick, i.e. two boxes). Line = exp(top) if d=1 else exp(bot). Keys up/dn, buy/sell=flips.

### lbtrend — Three Line Break Trend
Source: Steve Nison, "Beyond Candlesticks" (1994). lbn=3, closes. ref=c[0]; the first line is (o=ref, c=c[i]) at the first close ≠ ref. Then with a = last line, up = a.c>a.o, hi/lo = max/min of o and c over the last lbn lines (before adding): if (up ? c>a.c : c<a.c) add (o=a.c, c=c); elif (up ? c<lo : c>hi) add (o=a.o, c=c). After the update, with b = last line: dir = b.c>b.o ? +1 : −1, line = dir>0 ? min of the last lbn lines' o/c : max of them (the level a close must cross to reverse). Keys up/dn, buy/sell=flips.

### kagitr — Kagi Trend Line
Source: Steve Nison, "Beyond Candlesticks" (1994). pct=4 (percent reversal), closes. Start st=c[0]; the first line begins when |c−st|>=st·pct/100 (and c≠st): up = c>st, ext=c, yang=up. Up line: c>ext → ext=c, and if !yang and a shoulder exists and ext>shoulder → yang; c<=ext(1−r) → shoulder=ext, line turns down, ext=c, and if yang and a waist exists and c<waist → yin. Down line mirrored (c<ext extends, yang lost when ext<waist; c>=ext(1+r) → waist=ext, turns up, yang if c>shoulder). Keys: up/dn=trail(yang?+1:−1, ext), lv = waist while yang, shoulder while yin (the level that switches it), buy/sell=flips.

### pnftr — Point & Figure Trend
Source: classic point-and-figure charting (A. W. Cohen; Dorsey). pct=1 (box in percent, log scale), pnfrev=3, closes. bx=ln(1+pct/100); x=ln(c)/bx; up=floor(x+1e-9), dn=ceil(x−1e-9); k0=round(ln(c[0])/bx) (JS Math.round). No column: up>=k0+1 → X column lo=k0, hi=up; dn<=k0−1 → O column hi=k0, lo=dn. X: up>hi → hi=up; elif dn<=hi−rev → previous X top pxh=hi, O column hi=hi−1, lo=dn. O: dn<lo → lo=dn; elif up>=lo+rev → previous O bottom pol=lo, X column lo=lo+1, hi=up. Once per column: buy (DT) when an X column's hi>pxh; sell (DB) when an O column's lo<pol. Line = exp((hi−rev)·bx) in an X column (reversal level), exp((lo+rev)·bx) in an O column; keys up/dn by column.

### trendq — Trend Quality Indicator
Source: David Sepiashvili, "The Trend Quality Indicator", Technical Analysis of Stocks & Commodities (2004). fast=7, slow=15, tqtrend=4, tqnoise=250, coeff=2 (correction factor). m=ema(c,fast)−ema(c,slow) from its first defined bar; reversal when (m>=0) differs from the previous bar's (m>=0). cpc = 0 on the first bar and on a reversal bar, else cpc_prev + c−c[i-1]. trend=ema(cpc,tqtrend); dt=cpc−trend; noise=coeff·sqrt(sma(dt²,tqnoise)); v=trend/noise (only noise>0).

### trendilo — Trendilo
Source: TradingView script "Trendilo" by dudeowns (open source). chgbars=1, len=50, offset=0.85, sigma=6, mult=1. pch=(c−c[i−chgbars])/c·100; v=alma(pch,len,offset,sigma); rms=mult·sqrt(sum(v²,len)/len); up=rms, lo=−rms. d = v>rms ? 1 : v<−rms ? −1 : 0; buy when d changes to 1, sell when it changes to −1 (from the second defined bar).

### wzones — Williams Trading Zones
Source: Bill Williams, "Trading Chaos" (2nd ed., 2004). ao=sma(hl2,5)−sma(hl2,34); ac=ao−sma(ao,5). v=+1 if ao and ac both rose from the previous bar, −1 if both fell, else 0.

### dmiosc — DMI Oscillator
Source: J. Welles Wilder's directional movement (1978); the oscillator form is +DI − −DI. len=14: v = adx(h,l,c,len,len).pdi − .mdi.

### adxbo — Rob Booker – ADX Breakout
Source: TradingView built-in "Rob Booker – ADX Breakout", written from its documented idea. len=14, smooth=14, pd=20, rbadx=18. a=adx(len,smooth).adx; hb[i]=highest(h,pd)[i−1], lb[i]=lowest(l,pd)[i−1] (the previous pd bars). Box keys top/bot = hb/lb where a<rbadx. buy when a[i−1]<rbadx and c crosses above hb (c>hb and c[i−1]<=hb[i−1]); sell when a[i−1]<rbadx and c crosses below lb.

### ichiscore — Ichimoku Trend Score
Source: the five classic Ichimoku conditions (Goichi Hosoda's system) summed; the summing is a common community form ("classic"). conv=9, base=26, span=52, disp=26, D=disp−1 (the lib draws leads D bars ahead). cloud at i = spanA[i−D], spanB[i−D]. s1=+1 if c>max(cloud), −1 if c<min(cloud), else 0; s2=sign(conv−base); s3=sign(c−base); s4=sign(c[i]−c[i−D]) (lagging line); s5=sign(spanA[i]−spanB[i]) (future cloud). v=s1+…+s5 (all parts defined).

### weinstein — Weinstein Stage Analysis (APPROXIMATION of a discretionary method)
Source: Stan Weinstein, "Secrets for Profiting in Bull and Bear Markets" (1988). len=150 (30 weeks of 5 days), slp=10, wth=1. ma=sma(c,len); s=100(ma[i]/ma[i−slp]−1); up=s>wth, dn=s<−wth. Stage: up and c>ma → 2; elif dn and c<ma → 4; elif previous stage was 2 or 3 → 3; else 1. Key v (1–4).

### haco — Heikin-Ashi Candlestick Oscillator
Source: Sylvain Vervoort, "Heikin-Ashi Candlestick Oscillator", TASC 2008 (MetaStock formula). len=34 (the same for the up and down parts). haOpen[0]=(o+c)/2, haOpen[i]=(ohlc4[i−1]+haOpen[i−1])/2; haC=(ohlc4+haOpen+max(h,haOpen)+min(l,haOpen))/4. zl(x)=2·tema(x,len)−tema(tema(x,len),len); zd=zl(hl2)−zl(haC). Read with AND before OR: keepingU = (haC>=haO now or on the previous bar) or zd>=0; keepallU = keepingU or (keepingU[−1] and c>=o) or c>=c[−1]; keep3U = |c−o|<(h−l)·0.35 and h>=l[−1]; utr = keepallU or (keepallU[−1] and keep3U). Down: keepingD = (haC<haO now or previous) or zd<0; keepallD = keepingD or (keepingD[−1] and c<o) or c<c[−1]; keep3D = |c−o|<(h−l)·0.35 and l<=h[−1]; dtr = keepallD or (keepallD[−1] and keep3D). upw = !dtr and dtr[−1] and utr → state +1; dnw = !utr and utr[−1] and dtr → −1; otherwise unchanged (shown from the first switch; MetaStock's 1/0 is shown here as +1/−1). Each flag exists from the first bar with zd defined; a flag that needs the previous bar's flag starts one bar later. buy/sell=flips.

### tsmom — Time-Series Momentum
Source: T. Moskowitz, Y. H. Ooi & L. H. Pedersen, "Time Series Momentum" (JFE 2012). len=365 (12 months of daily crypto bars), volcom=60. r=ln(c/c[i−1]); s2 = EWMA of r² with α=1/(1+volcom), started at the first r² (squared returns, not demeaned — a simplification of the paper's estimator). v = ln(c/c[i−len]) / (sqrt(s2)·sqrt(len)) for i>=len and s2>0. buy when v crosses above 0 (v>0, previous <=0), sell when it crosses below.
