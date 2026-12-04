# spec10 — batch 10: classic momentum oscillators (15 indicators)

Conventions as in spec01.md: `ema/rma/sma/sum/rsi` are the library functions of ind.js (ema/rma seeded with the SMA of the
first n defined values; after the seed a NaN input gives NaN at that bar and the state carries on; sma/sum need n
consecutive defined values; rsi uses rma, `rd==0 → 100`, `ru==0 → 0`). `hi(x,n)/lo(x,n)` = highest/lowest of the last n
values, NaN unless all n are defined (batch helper B10.hi/B10.lo). `c1 = c[i-1]`, `o1 = o[i-1]`. A signal array holds 1 on
firing bars, NaN otherwise.

Why only 15: most of the classic momentum list (TSI, SMI, SMI Ergodic, KST, Coppock, Special K, PMO, CMO, DMI, RMI, Connors
RSI, StochRSI, Stochastic CCI/MACD/DMI, Inertia, RVI, RVGI, IMI, Qstick, RWI, VHF, TII, PGO, PSY, Disparity, DeMarker,
TD REI, Premier Stochastic, Derivative Osc, Composite Index, Gator, AO/AC, BOP, Elder Ray, Impulse, APO/PPO, TRIX, UO, %R,
Fisher, DPO, Laguerre RSI, RSX …) is already on the page. These are the remaining real, attributable ones.

### tmomob — True Momentum Oscillator (Mobius)
`data[i] = Σ_{k=0}^{len-1} sign(c[i] − o[i−k])` (i ≥ len−1). `main = ema(ema(data, e1), e2)`, `sig = ema(main, e2)`.
Defaults len 14, e1 5 (calc length), e2 3 (smooth length). Levels ±10 (= round(0.7·len)) and 0.
Source: "Mobius", thinkorswim thinkScript Lounge (True Momentum Oscillator). Not a book: licence column set to P with the
author named; the original is a community thinkScript, not a TradingView script.

### dssbress — DSS Bressert (Double Smoothed Stochastic)
`st(x,h,l,n)` = 100·(x − lo(l,n))/(hi(h,n) − lo(l,n)); when the range is 0 the previous value of st is kept (50 if none).
`s1 = ema(st(c,h,l,len), sm)`; `v = ema(st(s1,s1,s1,len), sm)`. Defaults len 13, sm 8. Levels 80/50/20.
Source: Walter Bressert (double-smoothed stochastic, the form used in his cycle trading work; defaults as in the common
MetaTrader "DSS Bressert" port: EMA 8, stochastic 13).

### dssblau — Blau Double Smoothed Stochastic
`num = ema(ema(c − lo(l,len), e1), e2)`, `den = ema(ema(hi(h,len) − lo(l,len), e1), e2)`, `v = 100·num/den` (den > 0),
`sig = ema(v, sig)`. Defaults len 5, e1 20, e2 5, sig 5. Levels 80/50/20.
Source: William Blau, "Momentum, Direction, and Divergence" (1995) — DSS(q, r, s). Defaults are mine (Blau's book uses
several settings); the signal line is the usual ergodic-style addition.

### dtiblau — Directional Trend Index (DTI)
`HMU = max(h − h[i−1], 0)`, `LMD = max(l[i−1] − l, 0)`, `HLM = HMU − LMD` (from bar 1).
`v = 100·ema(ema(ema(HLM,e1),e2),e3) / ema(ema(ema(|HLM|,e1),e2),e3)` (denominator > 0); `sig = ema(v, sig)`.
Defaults e1 14, e2 10, e3 5 (Blau's DTI(14,10,5)), sig 5. Levels ±25, range ±100.
Source: William Blau, "Momentum, Direction, and Divergence" (1995).

### rainbosc — Rainbow Oscillator
`m1 = sma(c, len)`, `m_k = sma(m_{k−1}, len)` for k = 2..10. `R = hi(c,pd) − lo(c,pd)` (bar needs R > 0 and all ten m
defined). `v = 100·(c − mean(m1..m10))/R` (histogram); `up = 100·(max(m1..m10) − min(m1..m10))/R`, `dn = −up`.
Defaults len 2, pd 10.
Source: Mel Widner, "Rainbow Charts", Technical Analysis of Stocks & Commodities, July 1997.

### tdipee — Trend Detection Index (TDI)
`mom = c − c[i−mom]`; `dir = sum(mom, len)`; `tdi = |dir| − (sum(|mom|, 2·len) − sum(|mom|, len))`.
Keys tdi (histogram: > 0 a trend is present), dir (line: its sign is the trend's direction). Defaults mom 20, len 20.
Source: M. H. Pee, "Trend Detection Index", Technical Analysis of Stocks & Commodities, October 2001.

### mpinball — Momentum Pinball
`m = c − c[i−roc]`; `v = rsi(m, len)` (the RSI of the one-bar momentum series). Defaults len 3, roc 1. Levels 70/50/30.
Source: Linda Bradford Raschke & Laurence Connors, "Street Smarts" (1995). The rate of change is taken as the price
difference (momentum), as in the book's description of a 1-period ROC fed to a 3-period RSI.

### brar — AR-BR Sentiment Indicator
`AR = 100·sum(h − o, len)/sum(o − l, len)`; `BR = 100·sum(max(0, h − c1), len)/sum(max(0, c1 − l), len)` (each only when
its denominator > 0). Default len 26. Levels 150/100/50. On markets where every open equals the previous close (24/7
crypto) BR equals AR.
Source: classic East-Asian (Japanese/Chinese) sentiment indicators AR (人气) and BR (意愿), as in common charting packages.

### crenergy — CR Energy Indicator
`mid = (h[i−1] + l[i−1])/2`; `CR = 100·sum(max(0, h − mid), len)/sum(max(0, mid − l), len)` (denominator > 0).
Four averages shifted back: for M in (l1, l2, l3, l4) = (10, 20, 40, 62), `ma_M[i] = sma(CR, M)[i − k]` with
`k = floor(M/2.5 + 1)` (5, 9, 17, 25). Keys cr, a, b, c, d. Default len 26. Level 100. The shift uses past values only.
Source: classic Chinese CR (中间意愿) indicator as in Tongdaxin-style packages (REF(MA(CR,M), M/2.5+1); the fractional
shift for 62 is floored to 25).

### adtm — ADTM Dynamic Buy-Sell Momentum
From bar 1: `DTM = o ≤ o1 ? 0 : max(h − o, o − o1)`; `DBM = o ≥ o1 ? 0 : max(o − l, o − o1)` (the published formula; since
o − o1 < 0 there, DBM is in effect o − l). `STM = sum(DTM, len)`, `SBM = sum(DBM, len)`;
`v = STM > SBM ? (STM − SBM)/STM : STM == SBM ? 0 : (STM − SBM)/SBM`; `ma = sma(v, ma)`. Defaults len 23, ma 8.
Levels ±0.5 and 0, range ±1.
Source: classic Chinese ADTM (动态买卖气指标) as in Tongdaxin-style packages.

### progo — Pro-Go
`pro = sma(c − o, len)` (professional activity, open to close); `pub = sma(o − c1, len)` (public activity, close to
open). Default len 14. Level 0, in price units. Plain form (no extra indexing/normalising). On 24/7 markets `pub` is ≈ 0.
Source: Larry Williams, "Long-Term Secrets to Short-Term Trading" (1999), Pro-Go.

### rsscopsey — Relative Spread Strength
`sp = ema(c, fast) − ema(c, slow)`; `v = sma(rsi(sp, rsi), sm)`. Defaults fast 10, slow 40, rsi 5, sm 5. Levels 70/50/30.
Source: Ian Copsey, "Integrated Technical Analysis" (1999), Relative Spread Strength.

### cutrsi — Cutler's RSI
`u = max(c − c1, 0)`, `d = max(c1 − c, 0)`; `U = sma(u, len)`, `D = sma(d, len)`;
`v = D == 0 ? 100 : U == 0 ? 0 : 100 − 100/(1 + U/D)` (same edge rules as the library RSI). Default len 14.
Source: classic RSI variant credited to Cutler (simple averages instead of Wilder's smoothing, so the value does not
depend on the start of the data).

### dzrsi — Dynamic Zone RSI
`r = rsi(c, len)`. For each bar with the last `pd` values of r all defined: `up` = (100 − dzp)-th percentile, `lo` = dzp-th
percentile, `mid` = 50th percentile of those pd values (linear interpolation between order statistics, numpy's default).
`buy` when r[i] > lo[i] and r[i−1] ≤ lo[i−1]; `sell` when r[i] < up[i] and r[i−1] ≥ up[i−1].
Defaults len 14, pd 70, dzp 20.
Source: Leo Zamansky & David Stendahl, "Dynamic Zones", Technical Analysis of Stocks & Commodities, July 1998. The zones are
the article's probability levels of the oscillator over a look-back; the look-back, the 20 % level and the
interpolation rule are my choices (the article leaves them to the user).

### dbcd — DBCD (Bias Convergence Divergence)
`bias = 100·(c − sma(c,len))/sma(c,len)`; `dif = bias − bias[i−mom]`; `v = rma(dif, sm)`; `sig = sma(v, sig)`.
Defaults len 5, mom 16, sm 17, sig 5. Level 0.
Source: classic Chinese DBCD (异同离差乖离率) as in Tongdaxin-style packages (BIAS N=5, M=16, SMA(DIF,17,1), MA 5). Two
deliberate differences: bias is in percent (×100) for readability, and SMA(x,17,1) is the library rma (same recursion,
seeded with the SMA of the first 17 values instead of the first value).

## Notes
- New setting keys: `e3` (Third EMA length), `dzp` (Zone percentile %).
- Checked by /tmp/ind2work/b10/verify.py (independent numpy/pandas reference) on BTC 1d and ETH 1h: every key matches.
