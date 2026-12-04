# spec11 — batch 11: volume and money flow (18 indicators)

Conventions as in spec01.md: `ema/sma/rma/stdev/sum/atr/rsi/barSec` are the ind.js library functions (ema/rma seeded with the SMA of the first n defined values and skipping NaN inputs; sma/sum reset on a NaN and are NaN until n defined values in a row; stdev is the population deviation of the last n values around their sma; atr = rma of true range with TR[0] = h−l; rsi with rma). `hlc3 = (h+l+c)/3`, `r = h − l` (bar range). A signal array holds 1 on firing bars, NaN otherwise. A "dot" key holds the value of its line on the bars where its condition holds and NaN elsewhere. Unless said otherwise a division by zero gives NaN.

Most of the classic volume indicators were already on the page (OBV, A/D, CMF, Chaikin oscillator, EFI, EOM, PVT, VO, PVO, NVI/PVI, TVI, WAD, MFI, Bill Williams MFI, VZO, Twiggs, VPCI, RVOL, VROC, VW-MACD, VW-RSI, Klinger, VFI, Weis wave, volume delta and CVD from taker data, OBV oscillator/MACD/divergence, volume spike, intraday intensity, Larry Williams' WVAD), and FVE, Price-Volume Correlation and Pocket Pivot are taken by batches 14, 19 and 18, so this batch is 18 indicators, not 50: that is what the theme still honestly gives.

### dmdidx — Demand Index
Source: James Sibbet (1970s), in the TradeStation `DemandIndex` formulation that most platforms reproduce. wc = h + l + 2c. rg[i] = max(h[i], h[i−1]) − min(l[i], l[i−1]); ar = sma(rg, len); va = sma(v, len). For i ≥ 1 with ar > 0, va > 0 and m = min(wc[i], wc[i−1]) > 0: ratio = (wc[i] − wc[i−1]) / m; vr = v/va; k = min(88, 3·wc[i]/ar·|ratio|); pr = vr / e^k. ratio > 0 → bp = vr, sp = pr; otherwise bp = pr, sp = vr. BP = ema(bp, len), SP = ema(sp, len). v = SP > BP ? 100·(BP/SP − 1) : BP > 0 ? 100·(1 − SP/BP) : 0 (−100…100). Default len 10 (Sibbet's 10 days; TradeStation's XAverage seeds with the first value, ours with the SMA, which only changes the warm-up).

### betvol — Better Volume (approximation)
Source: Barry Taylor (emini-watch.com). The original's code is closed; this follows his published description of the bar types with our own exact rules, so it is marked an approximation. vr = v·r; vd = v/r (only r > 0). Over the last len (20) bars including the current: hv = max vr, hd = max of the defined vd, lv = min v. up = c > o, or c = o and c ≥ c[i−1]. climax = vr > 0 and vr ≥ hv; churn = vd defined, > 0 and ≥ hd. Exactly one key per bar, in this order: `cc` climax and churn (magenta), `cu` climax on an up bar (red), `cd` climax on a down bar (white), `ch` churn (green), `lo` v ≤ lv (yellow); values = v. Also `v` = volume (hist), `ma` = sma(v, len).

### udvr — Up/Down Volume Ratio
Source: Investor's Business Daily (O'Neil's U/D ratio). u = v if c > c[i−1] else 0; d = v if c < c[i−1] else 0 (from bar 1). v = sum(u, len)/sum(d, len) (NaN if the down sum is 0). Default len 50; level 1.

### vsand — VSA No Demand / No Supply
Source: Tom Williams, *Master the Markets* (Volume Spread Analysis). From bar 2, with ar = sma(r, len) and ma = sma(c, len) (len 20) defined: narrow = r < ar; low volume = v < v[i−1] and v < v[i−2]. `nd` (No Demand, mark above) = narrow, low volume, c > c[i−1], close in the middle or low ((c − l) ≤ r/2) and c > ma (in an up-move). `ns` (No Supply, mark below) = narrow, low volume, c < c[i−1], (c − l) ≥ r/2 and c < ma. The book gives the bar rules in words; the "narrow = below its 20-bar average" and "up-move = above the 20 SMA" thresholds are ours.

### vsasv — VSA Stopping Volume / Upthrust
Source: Tom Williams (VSA). From bar len (20), with va = sma(v, len), ma = sma(c, len), r > 0 and hh = max of h over the previous len bars (i−len … i−1): `sv` (below) = c < c[i−1], c < ma, v > mult·va (mult 2, "ultra high"), (c − l) ≥ r/2. `ut` (above) = h > hh, v > va, (c − l) ≤ r/3. Thresholds are ours (the book gives the rules in words).

### effres — Wyckoff Effort vs Result
Source: Richard Wyckoff's law of effort vs result; the concept is classic, the exact ratio form is ours. e = v / sma(v, len) (effort), res = r / sma(r, len) (result), len 20. `ab` (absorption, red dot at e) = e ≥ mult and res < 1; else `ez` (result without effort, green dot at res) = res ≥ mult and e < 1. mult 1.5; level 1.

### vpn — Volume Positive Negative
Source: Markos Katsanos, "Detecting High-Volume Breakouts", TASC April 2021. at = atr(len); mav = sma(v, len). From bar 1 where at is defined: mf = hlc3 − hlc3[i−1], mc = 0.1·at; vp = v if mf > mc else 0; vn = v if mf < −mc else 0. raw = 100·(sum(vp, len) − sum(vn, len)) / (mav·len). `v` = ema(raw, sm), `ma` = sma(v, ma). Defaults len 30, sm 3, ma 30; levels 10 (Katsanos' critical value) and 0.

### mfo — Money Flow Oscillator
Source: Vitali Apirine, TASC 2015. From bar 1: a = h − l[i−1], b = h[i−1] − l, d = a + b; mult = d > 0 ? (a − b)/d : 0. v = sum(mult·v, len)/sum(v, len) (only when the volume sum > 0). Default len 20; level 0.

### pvrank — Price Volume Rank
Source: classic (FM Labs / pandas-ta "pvr"). From bar 1: dc = c − c[i−1], dv = v − v[i−1]; rank = dc ≥ 0 ? (dv ≥ 0 ? 1 : 2) : (dv < 0 ? 3 : 4). `fast` = sma(rank, 5), `slow` = sma(rank, 10); level 2.5 (below = bullish weight).

### heatvol — Heatmap Volume
Source: xdecow's open-source TradingView script (licence not checked here, so marked O). m = sma(v, len), s = stdev(v, sdl) (both 610); z = (v − m)/s where s > 0. `z` (hist). Dots at z: `xh` z > 4, else `hi` z > 2.5, else `md` z > 1, else `lo` z ≤ −0.5 (the original's "normal" band −0.5 … 1 gets no dot). Levels 4, 2.5, 1, −0.5.

### rvat — Relative Volume at Time
Source: TradingView's built-in, cumulative mode. Anchor period: one UTC day when the bar length (barSec) is under a day, one week starting Monday 00:00 UTC for bars from 1 day to under 7 days, one calendar month (UTC) otherwise. Periods are numbered in the order they appear (the first, possibly partial, counts). For bar i in period k: cum = volume summed from the period's first bar to i; off = t − period start. For each of the previous rvatn (10) periods, its cumulative volume at the last bar with offset ≤ off (0 if it has none). v = cum / average of those rvatn values (NaN if k < rvatn or the average is 0). Level 1.

### tbsr — Taker Buy/Sell Volume Ratio
Source: Binance's taker-buy volume field (the ratio is the well-known exchange metric). Per bar: buy = bar.tb clamped to [0, v] when the feed has it; otherwise an estimate v·(c − l)/(h − l) (v/2 when h = l) — on other exchanges and on Heikin-Ashi display it is therefore an estimate. sell = v − buy. `v` = sum(buy, len)/sum(sell, len) (sell sum > 0), `sig` = ema(v, sig). Defaults len 14, sig 9; level 1.

### vrsi — Volume RSI
Source: classic (Chinese charting packages' VRSI). v = rsi(volume, len), len 14; levels 70/50/30.

### vpin — VPIN
Source: Easley, López de Prado and O'Hara, "Flow Toxicity and Liquidity in a High-Frequency World" (2012), with bulk volume classification. Simplification: time bars stand in for the paper's equal-volume buckets. dp = c − c[i−1]; sd = stdev(dp, sdl); f = Φ(dp/sd) (Φ = standard normal CDF; 0.5 when sd = 0); imbalance = v·|2f − 1| (= |buy − sell| with buy = v·f). v = sum(imbalance, len)/sum(v, len). Defaults len 50, sdl 50; range 0–1.

### amihud — Amihud Illiquidity
Source: Yakov Amihud, "Illiquidity and stock returns" (2002). x = 1e10·|c/c[i−1] − 1| / (c·v) where c[i−1] > 0 and c·v > 0, else undefined (= basis points of return per million of quote volume). v = mean of the defined x among the last len (20) bars (from bar len−1; NaN when none).

### kylelam — Kyle's Lambda
Source: Albert Kyle (1985); estimator as in López de Prado, *Advances in Financial Machine Learning* §19.3.1. Tick rule: b = +1 after a rise, −1 after a fall, previous b when unchanged (0 before the first change). dp = c − c[i−1], x = b·v (from bar 1). λ = OLS slope (with intercept) of dp on x over the last len (50) bars (NaN if any value is missing or x is flat). Shown as v = 100·λ·sma(v, len)/c: the % price move that one average bar's volume, all on one side, would cause (a display scale of λ; the regression is the published one).

### hasblam — Hasbrouck's Lambda
Source: Joel Hasbrouck (2009); estimator as in López de Prado §19.3.3. sq = √(c·v) (0 if c·v ≤ 0). From bar 1 with c, c[i−1] > 0: r = ln(c/c[i−1]), x = b·sq (b = tick rule as above). λ = OLS slope of r on x over len (50). Shown as v = 100·λ·sma(sq, len) (display scale, as for Kyle's lambda).

### distdays — Distribution Days
Source: William O'Neil (IBD, *How to Make Money in Stocks*). From bar 1: hv = v > v[i−1]; dist = hv and c < c[i−1]·(1 − pct/100); acc = hv and c > c[i−1]·(1 + pct/100). `dd` = sum(dist, len), `ad` = sum(acc, len). Defaults len 25, pct 0.2; level 5. O'Neil also drops a distribution day once price is 5 % above it; that refinement is not applied.
