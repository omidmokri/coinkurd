# spec18 — batch 18: complete buy/sell signal systems from published trading rules (50 indicators)

Conventions. Library functions are those of ind.js (TradingView-compatible): `sma/ema/rma/wma/stdev/highest/lowest/rsi/cci/mfi/uo/roc/prank/streak/adx/stoch/bb/ichimoku/sum/back/tr` — ema/rma seeded with the SMA of the first n defined values (NaN inputs before the seed are skipped); stdev population (epsilon rule); rsi uses rma; adx(h,l,c,n,n) gives {adx,pdi,mdi}; TR[0]=h-l unless stated otherwise; `back(x,k)` draws x[i-k] at bar i. `hl2=(h+l)/2`, `hlc3=(h+l+c)/3`. "cross up(a,b)" = a[i]>b[i] and a[i-1]<=b[i-1] (all four defined); "cross down" mirrored. `t` = sma(c,len) (the trend filter, key `trend`). A signal array holds 1 on firing bars, NaN otherwise. Pivot high at bar j with (left,right): h[j] > h[j-k] for k=1..left and h[j] >= h[j+k] for k=1..right; pivot low mirrored (< and <=); known at bar j+right. Inside bar at j: h[j]<h[j-1] and l[j]>l[j-1].

**Position machine** (`run`, used where "machine" is written). Per bar, in order: if long and lx → mark `xl`, flat; else if short and sx → mark `xs`, flat. Then with a = le and not se, b = se and not le: if a and not long → `buy`, long (reverses a short); else if b and not short → `sell`, short. le and se true on the same bar cancel. Systems without exits only reverse. SH4 = keys buy (B, below), sell (S, above), xl (X, above), xs (X, below); SH2 = buy/sell only.

All signals use only bars up to i (entry on a stop level of the current bar is decided with the current bar's high/low, never with later bars).

## Larry Connors

### cdbl7 — Double 7's
le: c>t and c<=lowest(c,pd); se: c<t and c>=highest(c,pd); lx: c>=highest(c,pd); sx: c<=lowest(c,pd). Machine, SH4. Defaults len 200, pd 7. Key trend.
Source: L. Connors & C. Alvarez, "Short Term Trading Strategies That Work" (2009), "Double 7's" (long rule; short side is the mirror).

### cpctb — %b strategy
pb = (c-lo)/(up-lo) of bb(c,bbl=5,mult=1) (NaN if up<=lo). le: pb<lo(0.2) on each of the last `days`(3) bars and c>t; se: pb>hi(0.8) on each of the last 3 bars and c<t; lx: pb>hi; sx: pb<lo. Machine, SH4. Key trend.
Source: L. Connors & C. Alvarez, "High Probability ETF Trading" (2009), %b strategy. Approximation: the bands are the commonly quoted 5-bar / 1 standard deviation; the short side is the mirror.

### c3hl — 3 lower highs and lows
le: c>t, c<x=sma(c,ma=5), and on each of the last `days`(3) bars h[j]<h[j-1] and l[j]<l[j-1]; se mirrored (higher highs and higher lows, c<t, c>x). lx: c>x; sx: c<x. Machine, SH4. Keys trend, x.
Source: Connors & Alvarez, "High Probability ETF Trading" (2009).

### ctps — RSI 25/75 (two bars)
r=rsi(c,rsi=2). le: c>t and r[i]<lo(25) and r[i-1]<lo; se: c<t and r[i]>hi(75) and r[i-1]>hi. lx: r>xhi(70); sx: r<xlo(30). Machine, SH4. Key trend.
Source: Connors & Alvarez, "High Probability ETF Trading" (2009), RSI 25/75 strategy (scaling-in omitted).

### crsi4 — RSI(4) 25/75
r=rsi(c,4). le: c>t and r<lo(25); se: c<t and r>hi(75); lx: r>xhi(55); sx: r<xlo(45). Machine, SH4. Key trend.
Source: Connors & Alvarez, "Short Term Trading Strategies That Work" (2009), RSI 25/75 with 4-period RSI.

### cmdu — Multiple days down (up)
Over the last 5 closes compared with the previous close: dn = count of c[j]<c[j-1], up = count of c[j]>c[j-1]. le: c>t, c<x=sma(c,ma=5), dn>=4; se: c<t, c>x, up>=4. lx: c>x; sx: c<x. Machine, SH4. Keys trend, x.
Source: Connors & Alvarez, "High Probability ETF Trading" (2009), "Multiple Days Up / Multiple Days Down" (4 of 5 version).

### cr3 — R3
r=rsi(c,2). le: c>t, r[i]<r[i-1]<r[i-2]<r[i-3], r[i-2]<60, r[i]<lo(10). se: c<t, r[i]>r[i-1]>r[i-2]>r[i-3], r[i-2]>40, r[i]>hi(90). lx: r>xhi(70); sx: r<xlo(30). Machine, SH4. Key trend.
Source: Connors & Alvarez, "High Probability ETF Trading" (2009), R3. Approximation: "the first drop starts below 60" is read as r[i-2]<60; the short side is the mirror.

### ccumrsi — Cumulative RSI
r=rsi(c,2); cu=r[i]+r[i-1]. le: c>t and cu<lo(35); se: c<t and cu>hi(165). lx: r>xhi(65); sx: r<xlo(35). Machine, SH4. Key trend.
Source: Connors & Alvarez, "Short Term Trading Strategies That Work" (2009), Cumulative RSI. The short side is a mirror added here (the book trades the long side).

### crsistr — ConnorsRSI strategy (long only)
CRSI = (rsi(c,rsi=3) + rsi(streak(c),streak=2) + prank(roc(c,1),rank=100))/3. le: c>t and CRSI<lo(10); lx: CRSI>xhi(70). Machine with no short side; keys trend, buy (B), xl (X).
Source: L. Connors, C. Alvarez & M. Radtke, "An Introduction to ConnorsRSI" (2012).

## Linda Bradford Raschke

### holyg — Holy Grail
a=adx(14,14), e=ema(c,ema=20). Setup bar i: adx>adxth(30), pdi>mdi, l<=e. buy at bar i+1 if h[i+1]>h[i]. Sell setup: adx>30, mdi>pdi, h>=e; sell at i+1 if l[i+1]<l[i]. No position machine (each setup fires independently). Key ema.
Source: L. Raschke & L. Connors, "Street Smarts" (1995), Holy Grail. Approximation: "ADX above 30 and rising" simplified to ADX>30; the stop entry above the setup bar's high is shown on the bar that trades through it.

### tsoup — Turtle Soup
PL = min(l over i-len..i-1) (len 20), jl = latest bar holding that minimum; PH/jh mirrored. buy: l<PL, i-jl>=tsgap(4), c>PL. sell: h>PH, i-jh>=4, c<PH. Keys up=PH, lo=PL (prior-bar channel).
Source: Raschke & Connors, "Street Smarts" (1995), Turtle Soup. Approximation: the re-entry stop at the old low is confirmed by a close back above it on the same bar.

### tsoup1 — Turtle Soup Plus One
Setup bar s: l[s]<PL(s), s-jl>=tsgap(3), c[s]<=PL(s); store PL(s). buy at bar s+1 if h>=PL(s). Sell mirrored (h[s]>PH, c[s]>=PH; sell if l[s+1]<=PH). Keys up, lo as in tsoup.
Source: Raschke & Connors, "Street Smarts" (1995), Turtle Soup Plus One.

### r8020 — 80-20's
Previous bar s=i-1 with R=h-l>0. buy: o[s]>=l[s]+(1-pct)R and c[s]<=l[s]+pct·R (pct 20%), then l[i]<l[s] and c[i]>l[s]. sell mirrored (o[s]<=l[s]+pct·R, c[s]>=l[s]+(1-pct)R, h[i]>h[s], c[i]<h[s]). No lines.
Source: Raschke & Connors, "Street Smarts" (1995), 80-20's. Approximation: the re-entry through yesterday's low is confirmed with the close.

### ranti — Anti
K = 100(c-lowest(l,7))/(highest(h,7)-lowest(l,7)) (NaN if flat); D = sma(K,d=10). buy: D[i]>D[i-1]>D[i-2] and K[i-1]<K[i-2] and K[i]>K[i-1] (K hooks back up while D keeps rising). sell mirrored. Keys k, d (pane, 0–100).
Source: Raschke & Connors, "Street Smarts" (1995), "The Anti". Approximation: my formalisation of the slope rule; K is the raw 7-bar stochastic.

### boomer — Boomer
s=i-1; bars s and s-1 are both inside bars and adx(14)[s]>adxth(30). buy: pdi[s]>mdi[s] and h[i]>h[s-1]; sell: mdi[s]>pdi[s] and l[i]<l[s-1]. No lines.
Source: Raschke & Connors, "Street Smarts" (1995), Boomers. Approximation: written from memory of the published rule.

## Toby Crabel, Larry Williams, R-Breaker

### crabstr — Crabel stretch breakout
m = min(h-o, o-l); stretch = sma(m,len=10)[i-1]; up=o+stretch, lo=o-stretch. buy: h>=up and not l<=lo; sell: l<=lo and not h>=up. Keys up, lo.
Source: T. Crabel, "Day Trading with Short Term Price Patterns and Opening Range Breakout" (1990), stretch.

### wvbo — Williams volatility breakout
up = o + mult·(h[i-1]-l[i-1]), lo = o - mult·(h[i-1]-l[i-1]) (mult 0.5). buy: h>=up and not l<=lo; sell mirrored. Keys up, lo.
Source: L. Williams, "Long-Term Secrets to Short-Term Trading" (1999), volatility breakout. The factor (published values range around 0.5–1) is a setting.

### rbreak — R-Breaker
Period: the UTC day when bars are shorter than a day (H,L,C = previous day's high, low, last close); otherwise the previous bar. P=(H+L+C)/3, R=H-L. bbk=H+2(P-L); sse=P+R; sen=2P-L; ben=2P-H; bse=P-R; sbk=L-2(H-P); a level <=0 is NaN. buy: c>bbk and the previous close was not above its own defined bbk; sell: c<sbk likewise. rbuy (R): period low so far < bse and c>ben (not already above ben on the previous bar); rsell (R): period high so far > sse and c<sen (not already below). Keys bbk, sse, sen, ben, bse, sbk (step).
Source: R-Breaker, attributed to Richard Saidenberg (1990s; widely published in futures-trading literature). Attribution and the reversal confirmation are approximations.

## Bollinger, Elder and oscillator systems

### bbsqbo — Bollinger squeeze breakout
bb(c,20,2); bw=(up-lo)/mid. Armed when bw<=min of the last sqlb(125) bw values (window fully defined). While armed: first close above up → buy (disarm); below lo → sell (disarm). Keys up, mid, lo.
Source: J. Bollinger, "Bollinger on Bollinger Bands" (2001), Method I (squeeze). Approximation: arming has no expiry; the head-fake rule is not modelled.

### bbm2 — Bollinger Method II
pb = %b of bb(c,20,2); mf=mfi(10). le: pb>0.8 and mf>80; se: pb<0.2 and mf<20. Machine without exits. Keys up, mid, lo.
Source: Bollinger, "Bollinger on Bollinger Bands" (2001), Method II (trend following with %b and MFI).

### triscr — Triple Screen
tide = ema(c,65); efi = ema((c-c[i-1])·v, 2). Setup bar i: tide rising and efi<0 → buy at i+1 if h>h[i]. Setup: tide falling and efi>0 → sell at i+1 if l<l[i]. Key tide.
Source: A. Elder, "Trading for a Living" (1993), Triple Screen (weekly tide approximated by a 65-day EMA, Force Index as second screen, trailing buy-stop as third).

### stpop — Stochastic Pop
K = stoch(14, smoothed 3).k. le: K crosses above hi(80); lx: K<80. se: K crosses below lo(20); sx: K>20. Machine, SH4. Key k.
Source: Jake Bernstein, Stochastic Pop (1990s; also in Raschke & Connors, "Street Smarts", 1995).

### rsixs — RSI strategy (TradingView built-in)
r=rsi(14). le: cross up(r,30); se: cross down(r,70). Machine without exits. Key v.
Source: TradingView built-in "RSI Strategy".

### ccilam — CCI ±100
v=cci(20). le: cross up(v,hi=100); lx: v<100. se: cross down(v,-100); sx: v>-100. Machine, SH4. Key v.
Source: D. Lambert, "Commodity Channel Index", Commodities (1980), trading rule.

### dixw — DI crossover with extreme point
pdi/mdi/adx of adx(14,14). When pdi crosses above mdi, eL = h of that bar; on a later bar, while pdi>mdi, buy if h>eL (eL cancelled when pdi<=mdi). Short mirrored with eS = l. Triggers are checked before a new cross is registered. Keys pdi, mdi, adx.
Source: J. W. Wilder, "New Concepts in Technical Trading Systems" (1978), Directional Movement system (extreme point rule).

### vtxsys — Vortex system
VI+ = sum(|h-l[i-1]|,14)/sum(TR,14), VI- = sum(|l-h[i-1]|,14)/sum(TR,14), TR[0]=NaN. Same extreme-point entry as dixw with VI+/VI-. Keys vp, vm.
Source: E. Botes & D. Siepman, "The Vortex Indicator", TASC (Jan 2010).

### rsifs — RSI failure swing
Buy state machine on r=rsi(14): 0→1 when r<lo(30); 1→2 when r>=lo, B=r; in 2: r<lo→1, r>B→B=r, r<r[i-1]→3; in 3: r<lo→1, r>B→buy and back to 0. Sell mirrored with hi(70). Key v.
Source: Wilder, "New Concepts" (1978), failure swings.

### coppbuy — Coppock buy signal
v = wma(roc(c,14)+roc(c,11),10). buy: v[i-1]<0, v[i]>v[i-1], v[i-1]<=v[i-2] (turns up below zero). Buy only. Key v.
Source: E. S. C. Coppock, Barron's (1962).

## Ichimoku, Joe Ross

### kumobo — Kumo breakout
Cloud as drawn: A=spanA, B=spanB shifted forward 25 bars (fixed); top=max, bot=min. buy: c>top and c[i-1]<=top[i-1]; sell: c<bot and c[i-1]>=bot[i-1]. Keys top, bot.
Source: Goichi Hosoda, Ichimoku Kinko Hyo. Approximation: the displacement stays 26 bars (25 shift) whatever base is set.

### r123 — Ross 1-2-3
Pivots (left 3, right 3). When pivot low p is confirmed, with previous pivot low pl: if p-pl>=2 and l[p]>l[pl], point 2 = max h over pl+1..p-1; arm only if max h over p+1..i <= point 2 (not already broken). Stored aL=point 2, stop sL=l[p]. Each later bar: l<sL → cancel; else h>aL → buy. Shorts mirrored with pivot highs. Keys lvl/lvs (armed levels, dots). Sparse.
Source: Joe Ross, "Trading by the Book" / Law of Charts (1-2-3 formation). Approximation: points 1 and 3 are fractal pivots.

### rhook — Ross hook
Trend set by r123 breakouts (ex = h of the breakout bar). In an up trend: if no hook is armed and h>ex, ex=h; if no hook and h<=ex, hook=ex (first bar failing a new high). With a hook armed: h>hook → buy, clear hook, ex=h. Down trend mirrored. Key hk (dots); shapes H. Sparse.
Source: Joe Ross, Law of Charts (Ross hook). Approximation as for r123.

## Bill Williams

### bwfrac — Fractal breakout beyond the teeth
teeth = back(rma(hl2,8),5). A strict 5-bar up fractal at j (known at j+2) is valid if h[j]>teeth[j]: U=h[j]. Down fractal below the teeth: D=l[j]. Triggers are checked first: h>U → buy (clear); l<D → sell (clear). Keys teeth, fu, fd. Sparse.
Source: B. Williams, "Trading Chaos" (1995) / "New Trading Dimensions" (1998), first-dimension fractal signal.

### aosig — Awesome Oscillator signals
ao = sma(hl2,5)-sma(hl2,34); x=ao[i], y=ao[i-1], z=ao[i-2]. zb/zs (Z): zero cross up/down. sb (SC, saucer): x,y,z>0, y<z, x>y; ss mirrored below 0. tb (TP, twin peaks): x,y<0, y<z, x>y (a trough) and y > the previous trough T1 of the same below-zero run (T1 reset when x>=0); ts mirrored with peaks above zero. Key v (hist).
Source: B. Williams, "New Trading Dimensions" (1998), the three AO buy/sell signals.

### acsig — Accelerator signals
ac = ao - sma(ao,5). Count rising (g) and falling (r) runs. buy once per run when (g>=2 and ac[i]>0 and ac[i-1]>0) or g>=3; sell mirrored. Key v (hist).
Source: B. Williams, "New Trading Dimensions" (1998), AC signals (two green bars above zero, three below).

## Breakout systems

### aberr — Aberration
bb(c,35,2). le: c>up; se: c<lo; lx: c<mid; sx: c>mid. Machine, SH4. Keys up, mid, lo.
Source: Keith Fitschen, Aberration (1993; Futures Truth hall of fame).

### dynbo — Dynamic Breakout II
hv=stdev(c,30). lb starts at tmin(20); when hv[i], hv[i-1] defined and hv[i]>0: lb = clamp(lb·(1+(hv[i]-hv[i-1])/hv[i]), tmin, tmax(60)). m=round(lb); mid/up/lo = mean ± 2·sd of the last m closes; bp/sp = highest h / lowest l of the last m bars. le: c[i-1]>up[i-1] and h[i]>=bp[i-1]; se mirrored. lx: l[i]<=mid[i-1]; sx: h[i]>=mid[i-1]. Machine, SH4. Keys up, mid, lo.
Source: G. Pruitt & J. Hill, "Building Winning Trading Systems with TradeStation" (2003), Dynamic Break Out II (as recalled).

### bbandit — Bollinger Bandit
bb(c,50,1); p=i-1; rc=c[p]-c[p-30]. Exit orders from the previous bar are checked first (long: l<=liq order → xl; short: h>=liq order → xs). Entries: rc>0 and h>=up[p] → buy; rc<0 and l<=lo[p] → sell (reversal allowed). liqDays = 50 while flat, else max(liqDays-1, liqmin=10). liq = mean of the last liqDays closes; a long exit order is placed at liq only if liq<up[i], a short one only if liq>lo[i]. Keys up, lo, liq (dots). Sparse.
Source: Pruitt & Hill (2003), Bollinger Bandit (as recalled).

### kingk — King Keltner
m=sma(hlc3,40); at=sma(TR,40); up/lo = m ± at. p=i-1: le: m[p]>m[p-1] and h>=up[p]; se: m[p]<m[p-1] and l<=lo[p]; lx: l<=m[p]; sx: h>=m[p]. Machine, SH4. Keys up, mid, lo.
Source: Pruitt & Hill (2003), King Keltner (Chester Keltner's 1960 channel).

## Trend templates and timing rules

### minerv — Trend Template
a=sma(c,50), b=sma(c,150), s=sma(c,200). Template: c>b and c>s; b>s; s>s[i-21]; a>b and a>s; c>a; c>=1.3·lowest(l,252); c>=0.75·highest(h,252). buy (TT) when the template starts holding; xl when it stops. Long only. Keys a, b, c.
Source: M. Minervini, "Trade Like a Stock Market Wizard" (2013). Approximation: 52 weeks = 252 bars; the relative-strength rating is omitted.

### alexflt — Alexander filter
f=pct/100 (5%). Closes only. State 0 (start, hi=lo=c[0]): update hi/lo; c>=lo(1+f) → buy (long, hi=c) else c<=hi(1-f) → sell (short, lo=c). Long: hi=max(hi,c); c<=hi(1-f) → sell. Short: lo=min(lo,c); c>=lo(1+f) → buy. Keys up = hi(1-f) while long, dn = lo(1+f) while short. Sparse.
Source: S. Alexander, "Price Movements in Speculative Markets: Trends or Random Walks", Industrial Management Review (1961).

### faber — Faber 10-month timing
On the first bar of a new UTC month, push the previous bar's close (month close). Once `months`(10) are stored: ma = mean of the last 10; state = that month close > ma. Machine buy/sell on state changes. Key ma (step). Sparse.
Source: M. Faber, "A Quantitative Approach to Tactical Asset Allocation", Journal of Wealth Management (2007).

### pocketp — Pocket pivot
Up day (c>c[i-1]), c>sma(c,50), v > the largest volume of the down days among the previous pd(10) bars, and v>0. Shape PP. Key ma.
Source: G. Morales & C. Kacher, "Trade Like an O'Neil Disciple" (2010). Approximation: the 10-day-line proximity condition is omitted.

### ftd — Follow-through day
On a new len(20)-bar low (l<=lowest(l,20)): b=l, day=0. Undercut l<b: b=l, day=0. Day 0 → 1 on the first up close. Then day++ each bar; buy when day>=ftdday(4), the close gain >= pct(1.5)% and v>v[i-1]; then reset. Key bot (dots). Sparse.
Source: W. O'Neil, "How to Make Money in Stocks" (follow-through day). Approximation: the thresholds are my formalisation.

### uosys — Ultimate Oscillator system
u=uo(7,14,28). Bullish divergence: price pivot lows (5,5) pl<p with l[p]<l[pl], u[p]>u[pl], u[pl]<lo(30), all u between defined, p-pl>=2. trig = max u between the lows; cancel if l<l[p]; buy when u>trig (can fire on the confirmation bar). Sell mirrored with pivot highs, u[ph]>hi(70). Key v.
Source: L. Williams, "The Ultimate Oscillator", TASC (1985). Approximation: divergence measured at price pivots.

### eraysig — Elder-ray signals
e=ema(c,13); bull=h-e, bear=l-e. buy on the first bar of: e rising and bear<0 and bear rising; sell on the first bar of: e falling and bull>0 and bull falling. Key ema.
Source: A. Elder, "Trading for a Living" (1993), Elder-ray.

## TradingView built-in strategies

### tvmom — Momentum strategy
m0=c-c[i-12]; m1=m0-m0[i-1]. le: on the previous bar m0>0 and m1>0, then h>h[i-1]; se: m0<0 and m1<0, then l<l[i-1]. Machine without exits. No lines.
Source: TradingView built-in "Momentum Strategy". Approximation: the stop order at the high is shown on the bar that trades through the previous high.

### tvconsec — Consecutive up/down
ups/dns = counts of consecutive higher/lower closes. le: ups>=cup(3); se: dns>=cdn(3). Machine.
Source: TradingView built-in "Consecutive Up/Down Strategy".

### tvvolty — Volty expansion close
TR[0]=NaN; a=sma(TR,5). p=i-1 (p>=len): up=c[p]+0.75·a[p], lo=c[p]-0.75·a[p]. le: h>=up; se: l<=lo. Machine. Keys up, lo.
Source: TradingView built-in "Volty Expan Close Strategy".

### tvmacx — Moving average cross
m=sma(c,9); counts of consecutive closes above / below m. le: count above == cfb(1); se: count below == cfb. Machine. Key ma.
Source: TradingView built-in "MovingAvg Cross Strategy".

### pivext — Pivot extension
Pivot low (4,2) confirmed at bar i → le; pivot high → se. Machine.
Source: TradingView built-in "Pivot Extension Strategy".

## Dropped
idnr4, tddiff, wsmash, bwdiv (batch 07 has them), ma4918 (batch 08), mpin (batch 10's mpinball): duplicates. tdcam (TD Camouflage): it needs opening gaps and fired once on BTC 1d; replaced by ccumrsi.
