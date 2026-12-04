# spec12 — batch 12: volatility, bands, channels and envelopes (21 indicators)

Conventions as in spec01 (library functions of ind.js: `sma` needs n defined values in a row; `ema`/`rma` seeded with the SMA of the first n defined values; `stdev` = population stdev as TradingView's ta.stdev; `atr` = rma of true range with TR[0] = h−l; `keltner` = TradingView's EMA ± mult·ATR). Own helpers (B12): `r` = log return ln(c[i]/c[i−1]) (NaN on bar 0); `sstd(x,n)` = sample stdev (divisor n−1) of the last n values, NaN if any is missing; `ann` = bars per year = 365·86400 / median bar spacing (first 60 bars); `volpct(term,n)` = 100·sqrt(max(0, sma(term,n))·ann) (annualised percent). `ex(x,a)` = exponential average with alpha a, seeded with the first value. A signal array holds 1 on firing bars, NaN elsewhere.

Why only 21: much of this theme is already on the page (Bollinger %B/BandWidth/BBWP/BBTrend/Fibonacci BB, Keltner modern and original, STARC, acceleration bands, ATR/TMA bands, envelopes, Elder autoenvelope, standard-error and projection bands, Raff/linear-regression channels, Donchian/price channel, fractal chaos bands, Chaikin volatility, HV/HVP, Parkinson, Garman-Klass, Yang-Zhang, ATR %, ADR/ADR %, Ulcer, Mass, Choppiness, RVI, volatility ratio (Schwager), volatility switch, volatility stop (= Wilder's volatility system)). The rest of the coordinator's ideas were dropped as duplicates (NATR = ATR %, Wilder volatility system = Volatility Stop, Keltner width ≈ 4 × ATR %, Donchian %B = raw stochastic, MA channel / Raghee 34-EMA wave ≈ Price Action Channel) or because I could not state the published formula with confidence (Apirine's Moving Average Bands, Bomar bands, Vervoort's bands, Holt-Winters channel).

### rsvol — Rogers-Satchell Volatility
len=30. term = ln(h/c)·ln(h/o) + ln(l/c)·ln(l/o); v = volpct(term, len). Key v.
Source: L.C.G. Rogers & S.E. Satchell, "Estimating Variance from High, Low and Closing Prices", Annals of Applied Probability 1991 (drift-independent estimator).

### gkyzv — Garman-Klass-Yang-Zhang Volatility
len=30. term = ln(o/c[i−1])² + 0.5·ln(h/l)² − (2 ln2 − 1)·ln(c/o)² (from bar 1); v = volpct(term, len). Key v.
Source: Garman-Klass estimator extended with the opening-jump term, Yang & Zhang, Journal of Business 2000 (as listed in E. Sinclair, Volatility Trading).

### ewmav — EWMA Volatility (RiskMetrics)
ewlam=0.94. r² = r²; seed: at the first bar where sma(r²,20) is defined, σ² = that mean; afterwards σ²[i] = λ·σ²[i−1] + (1−λ)·r²[i] (a missing r² keeps σ²). This is the current-bar estimate (includes r[i]). v = 100·sqrt(σ²·ann). Key v.
Source: J.P. Morgan / Reuters, RiskMetrics Technical Document (1996), λ = 0.94 for daily data.

### rvbv — Realized Volatility and Bipower Variation
len=30 (n). RV = Σ_{last n} r²; BV = (π/2)·n/(n−1)·Σ_{last n−1} |r[k]|·|r[k−1]| (the pairs inside the same n returns). rv = 100·sqrt(RV/n·ann); bv = 100·sqrt(max(0,BV)/n·ann) (bv only where rv is defined). rv is the zero-mean close-to-close (realized) volatility; the gap rv − bv is the jump part.
Source: Andersen & Bollerslev (realized volatility, 1998); Barndorff-Nielsen & Shephard, "Power and Bipower Variation with Stochastic Volatility and Jumps", J. Financial Econometrics 2004.

### semivol — Realized Semivariance (Up/Down Volatility)
len=30. a = r² if r>0 else 0; b = r² if r<0 else 0; up = 100·sqrt(Σ_{len} a / len · ann); dn likewise with b (up² + dn² = rv²).
Source: Barndorff-Nielsen, Kinnebrock & Shephard, "Measuring Downside Risk: Realised Semivariance" (2010).

### hvr — Historical Volatility Ratio
fast=6, slow=100, hvrth=0.5. v = sstd(r,fast)/sstd(r,slow) (slow > 0). set = 1 when v < hvrth and the bar is an inside bar (h<h[1] and l>l[1]) or an NR4 (h−l smaller than each of the previous 3 bars' ranges). Keys v, set (shape "HV").
Source: L. Connors & B. Hayward, Investment Secrets of a Hedge Fund Manager (1995); also Connors & Raschke, Street Smarts (1995): 6/100-day historical volatility below 50 % plus an inside day or NR4 sets up a breakout.

### hvrank — Historical Volatility Rank
len=20, hvrlb=252. hv = sstd(r,len)·sqrt(ann)·100; v = 100·(hv − min)/(max − min) over the last hvrlb hv values including the current one (NaN if max = min). Key v (0–100). Differs from HV Percentile (hvp), which counts how many past values are lower.
Source: the "volatility rank" (IV rank) convention of options traders, applied to historical volatility (classic; no single author).

### damiani — Damiani Volatmeter
dvatr=13, dvstd=20, dsatr=40, dsstd=100, dthr=1.4, dlag=0.5 (lag suppressor on). vol[i] = atr(dvatr)/atr(dsatr) + dlag·(vol[i−1] − vol[i−3]) with missing earlier vol counted as 0; t[i] = dthr − stdev(c,dvstd)/stdev(c,dsstd). Keys vol (green), t (grey). vol above t = enough volatility to trade.
Source: Luis Damiani's Volatmeter (MetaTrader indicator, freely published); written from its documented logic; ATR is Wilder's (rma) as in the TradingView ports. Licence note: a freely published MT4 tool, listed here as a published method.

### rangeind — Range Indicator
len=10, sm=3. v1 = TR/(c − c[1]) when c > c[1], else TR (from bar 1); st = 100·(v1 − lowest(v1,len))/(highest − lowest) (NaN if equal); v = ema(st, sm). Key v (0–100).
Source: Jack L. Weinberg, "The Range Indicator", Technical Analysis of Stocks & Commodities, June 1995 (formula as in its MetaStock form). Note: written from my recollection of the published formula; the ratio/raw-TR split is as published, but I could not re-check the original article here.

### sigspike — Sigma Spike
len=20. r = c/c[1] − 1; v = r[i] / sstd(r over bars i−len … i−1) (the stdev of the previous len returns, not including today). Key v (hist).
Source: Adam Grimes, The Art and Science of Technical Analysis (2012) and his "sigma spike" articles.

### corwin — Corwin-Schultz High-Low Spread
len=20. For bar i (with i−1): β = ln(h/l)² + ln(h[1]/l[1])²; γ = ln(max(h,h[1])/min(l,l[1]))²; k = 3 − 2√2; α = (√(2β) − √β)/k − √(γ/k); S = max(0, 2(e^α − 1)/(1 + e^α)); v = 100·sma(S, len) (percent). Negative two-bar estimates set to 0 as in the paper; no overnight adjustment (crypto trades continuously). Key v.
Source: S. Corwin & P. Schultz, "A Simple Way to Estimate Bid-Ask Spreads from Daily High and Low Prices", Journal of Finance 2012.

### volosc — Volatility Oscillator [veryfid]
len=100. v = c − o; up = stdev(v, len); dn = −up. Keys v, up, dn.
Source: veryfid's open-source TradingView script "Volatility Oscillator" (logic: bar spike close−open against ±1 standard deviation of the spike).

### bbsqz — Bollinger Squeeze (BandWidth low)
len=20, mult=2, sqlb=125. bw = 100·(upper − lower)/middle of bb(c,len,mult); low = lowest(bw, sqlb) including the current bar; sq = 1 when bw ≤ low (BandWidth at a new sqlb-bar low). Keys bw, low, sq (shape "SQ").
Source: John Bollinger, Bollinger on Bollinger Bands (2001), "The Squeeze": BandWidth at its lowest level in six months.

### kcpb — Keltner Channel %B
len=20, mult=2, atr=10 (TradingView Keltner defaults: EMA basis, ATR bands). v = (c − lower)/(upper − lower). Key v; levels 1, 0.5, 0.
Source: classic %B construction (Bollinger's %b) applied to the Keltner channel, as in the open "ta" Python library (keltner_channel_pband).

### dcw — Donchian Channel Width
len=20. v = 100·(highest(h,len) − lowest(l,len)) / ((highest + lowest)/2). Key v.
Source: classic (Donchian channel width, e.g. "ta" library donchian_channel_wband).

### dbb — Double Bollinger Bands
len=20, dbin=1, dbout=2. mid = sma(c,len); sd = stdev(c,len); u1/l1 = mid ± dbin·sd; u2/l2 = mid ± dbout·sd. Keys u2, u1, mid, l1, l2. Closes in the u1–u2 zone favour longs, in the l1–l2 zone shorts, between u1 and l1 no trend.
Source: Kathy Lien, Day Trading and Swing Trading the Currency Market (2004/2008), "Double Bollinger Bands".

### kirsh — Kirshenbaum Bands
len=20, mult=2. mid = ema(c,len); se = sqrt(Σ residual² / (len − 2)) of the least-squares line of the last len closes; up/lo = mid ± mult·se.
Source: Paul Kirshenbaum's bands (EMA centre, standard error of the linear regression as width), as documented in MetaStock-style references. Defaults (20, 2) are this site's choice; I could not confirm the original default multiplier.

### apz — Adaptive Price Zone
len=20, mult=2. a = 2/(√len + 1); mid = ex(ex(c,a),a); rng = ex(ex(h−l,a),a); up/lo = mid ± mult·rng; all NaN before bar len−1 (warm-up). Keys up, mid, lo.
Source: Lee Leibfarth, "Trading With An Adaptive Price Zone", Technical Analysis of Stocks & Commodities, Sept 2006.

### bbb — Better Bollinger Bands
len=20, mult=2. α = 2/(len+1). Bar 0: mt = ut = c; afterwards mt = α·c + (1−α)·mt[1], ut = α·mt + (1−α)·ut[1]; dt = ((2−α)·mt − ut)/(1−α). mt2 (start 0) = α·|c − dt| + (1−α)·mt2[1]; ut2 (start 0) = α·mt2 + (1−α)·ut2[1]; dt2 = ((2−α)·mt2 − ut2)/(1−α). up/lo = dt ± mult·dt2, mid = dt; shown from bar len−1.
Source: Dennis McNicholl, "Better Bollinger Bands", Technical Analysis of Stocks & Commodities, Oct 1998.

### hvband — Historical Volatility Expected Range
len=20, dbin=1, dbout=2. s = sstd(r,len) at bar i−1; base = c[i−1]; u1/l1 = base·exp(±dbin·s); u2/l2 = base·exp(±dbout·s) (step lines; the range expected for bar i, fixed before it opens). Keys u2, u1, l1, l2.
Source: classic log-normal one/two-standard-deviation expected move (options "expected move" with historical instead of implied volatility).

### hampel — Hampel Filter Bands
len=20, mult=3. On x = ln(c): md = median of the last len x; mad = median |x − md| over the same window; s = 1.4826·mad; up/lo = exp(md ± mult·s), mid = exp(md). ohi = 1 when x > md + mult·s, olo = 1 when x < md − mult·s (outliers). Log prices keep the bands positive in fast markets.
Source: F. Hampel, "The influence curve and its role in robust estimation", JASA 1974 (Hampel identifier: median ± 3 × 1.4826 × MAD).
