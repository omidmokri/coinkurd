# spec14 — batch 14: LazyBear's open-source TradingView library (14 indicators)

Only 14, not 50: most of LazyBear's well-known scripts are already on the page (squeeze, WaveTrend, Waddah Attar, Impulse MACD, Coral, VFI, Weis wave, PMO, MAMA, FRAMA, VMA, REMA, EVWMA, Laguerre filter, decycler, PSO, RMO, derivative osc., CBCI, Special K, MACD leader, VW-MACD, TTF, 3-10, anchored momentum, Apirine slow RSI, AECO, BB impulse, CVI, DMI stochastic, projection osc./bands, SZO, stiffness, VQI, OBV osc., Ehlers ACG/EOT/ESAM, Hurst cycle channel, Elder thermometer, Insync), and the rest of his library is either plain classics owned by other batches (Ehlers → 09, bands → 12 …), scripts that need other symbols or open interest, or scripts whose exact logic I could not write faithfully from memory (HACO, SVE volatility bands, SVAPO, Better Volume, BB breakout oscillator, EFI with ATR channels, Mirrored MACD). Those were left out rather than guessed.

Conventions as in spec01: `ema/rma` seeded with the SMA of the first n defined values; `stdev` population; `rsi` uses rma; `sum`/`sma` need n consecutive defined values; `obv` = running sum of ±volume by the sign of the close change (0 on bar 0). `x[k]` = value k bars back. Signals: 1 on firing bars, NaN elsewhere. All licences O (open source on TradingView under its house rules, author LazyBear).

### maczlb — MAC-Z VWAP Indicator
z = zvwap(close, vwzlen=25) (see zvwaplb); macd = sma(c, fast=12) − sma(c, slow=25); `macz` = z·maczw + macd / (stdev(c, sdl=25)·macmw) with maczw=1 (−2…2), macmw=1 (0.1…2); NaN if the divisor is ~0. `sig` = sma(macz, sig=9); `hist` = macz − sig. (LazyBear's optional Laguerre smoothing of the result is off by default and not offered.) Source: LazyBear, "MAC-Z VWAP Indicator" (his combination of the VWAP z-score and a volatility-scaled MACD).

### zvwaplb — Z distance from VWAP
m = sum(c·v, len) / sum(v, len) (len 20; NaN when the volume sum is 0); sd = sqrt(sma((c − m)², len)) where each bar's square uses that bar's own m; `v` = (c − m)/sd (NaN when sd ≈ 0). Levels ±2.5 and 0. Source: LazyBear, "Z distance from VWAP".

### rsibandslb — RSI Bands
François Bertrand's RSI bands (TASC, April 2008) as LazyBear published them: ep = 2·len − 1 (len 14); auc = ema(max(c − c[1], 0), ep); adc = ema(max(c[1] − c, 0), ep). For a level L: x = (len − 1)·(adc·L/(100 − L) − auc); band = x ≥ 0 ? c + x : c + x·(100 − L)/L. `ub` uses L = hi (70), `lb` L = lo (30): the closes at which RSI(len) would reach 70 / 30 on the next bar. `mid` = (ub + lb)/2. Display limit (my addition, documented): a band value outside (0.5·close, 2·close) is set to NaN (and `mid` with it), because it would crush the chart scale; this happens only in extreme bars (e.g. BTC 7 Dec 2017, lower band at 217 with the close at 16 599). Source: LazyBear, "RSI Bands, RSI %B and RSI Bandwidth" (from Bertrand).

### lbrpaint — LBR PaintBars
aatr = mult·sma(atr(atr), atr) with atr = 9, mult = 2.5; `b1` = lowest(low, len=16) + aatr; `b2` = highest(high, len) − aatr. Bull bar: close > b1 and close > b2; bear bar: close < b1 and close < b2. LazyBear paints those bars; here `buy` fires on the first bull bar after a non-bull bar and `sell` on the first bear bar after a non-bear bar (both lines defined on that bar and the one before). Source: LazyBear, "LBR PaintBars" (Linda Bradford Raschke's paint-bar method).

### fvelb — Finite Volume Elements (FVE)
tp = hlc3; mf = c − (h + l)/2 + tp − tp[1]; vpm = mf > cut ? v : mf < −cut ? −v : 0 with cut = fvecut·c/100 (fvecut 0.3); vpm is NaN on bar 0. `v` = 100·sum(vpm, len)/sum(v, len) (len 22; = sum/(sma(v)·len); NaN when the volume sum is 0). Source: LazyBear, "Finite Volume Elements (FVE)", from Markos Katsanos (TASC, 2003). Possible overlap with the volume batch (11) if it also took the classic FVE.

### colvolbars — Colored Volume Bars
For each bar i ≥ pd (pd 10): dp = c − c[pd], dv = v − v[pd]. LazyBear's four colours become a signed histogram plus dots, because the page colours histograms by sign: `v` = +volume when dp > 0 (green if dv > 0, blue if dv < 0), −volume when dp < 0 (red if dv > 0, orange if dv < 0), 0 when dp = 0 or dv = 0 (LazyBear's grey). `vu` = v on bars where dv > 0 and dp ≠ 0 (the green and red bars: volume growing). Source: LazyBear, "Colored Volume Bars".

### wilsonrpc — Wilson Relative Price Channel
r = rsi(c, len=34); for a level x: line = c − c·ema(r − x, sm)/100 (sm = 1, i.e. no smoothing). `up` uses x = hi (70), `lo` x = lo (30), `nzu` x = wrpnzh (55), `nzl` x = wrpnzl (45); the neutral zone nzu–nzl is filled. Source: LazyBear, "Wilson Relative Price Channel", from Leon Wilson (TASC, 2006).

### tironelb — Tirone Levels
hh = highest(high, len=20), ll = lowest(low, len), r = hh − ll. tirmode 1 (midpoint, default): `top` = hh − r/3, `cen` = ll + r/2, `bot` = ll + r/3. tirmode 2 (mean): am = (hh + ll + close)/3; `am`; `eh` = am + r; `rh` = 2·am − ll; `rl` = 2·am − hh; `el` = am − r. The keys of the other method are NaN. Source: LazyBear, "Tirone Levels", from John Tirone's midpoint and mean methods.

### belkhtime — Belkhayate Timing
Over the last 5 bars (i − 4 … i): mid = mean of (h + l)/2, scale = 0.2·mean of (h − l). `c` = (close − mid)/scale, `h` = (high − mid)/scale, `l` = (low − mid)/scale (NaN when scale ≈ 0). Levels ±4, ±8. No settings (fixed 5 bars and 0.2 as in the method). Source: LazyBear, "Belkhayate Timing", from Mostafa Belkhayate's timing method. (LazyBear draws the normalised candles; here close is a line and high/low are dots.)

### pivdetosc — Pivot Detector Oscillator
m = sma(c, ma=200), r = rsi(c, rsi=14). `v` = c > m ? (r − 35)/(85 − 35)·100 : (r − 20)/(70 − 20)·100. Levels 100 and 0 (crossing up through 0 / down through 100 = possible pivot). Source: LazyBear, "Pivot Detector Oscillator", from Giorgos Siligardos (TASC, 2009).

### rangeidlb — Range Identifier
up[i] = (c[i] < up[i−1] and c[i] > dn[i−1]) ? up[i−1] : h[i]; dn[i] the same condition ? dn[i−1] : l[i]; bar 0: up = h, dn = l. `mid` = (up + dn)/2. A level change starts a new range (drawn with breaks, as LazyBear's default of not connecting ranges). Source: LazyBear, "Range Identifier".

### fireflyosc — Firefly Oscillator
v2 = (h + l + 2c)/4; v3 = ema(v2, len=10); v4 = stdev(v2, len); v5 = (v2 − v3)·100/(v4 = 0 ? 1 : v4); v6 = ema(v5, sm=3) (LazyBear's optional second smoothing is off by default and not offered); `ww` = (ema(v6, len) + 100)/2 − 4. `d` = ww > 50 ? highest(ww, sm) : lowest(ww, sm) (defined when the last sm values of ww are). Levels 80/50/20. Source: LazyBear, "Firefly Oscillator" (written from his published logic; the constants are his). Doubtful: written from memory of LazyBear's script description; the original author of the method is not stated here.

### mktdirlb — Market Direction Indicator
cp2 = (fast·sum(c, slow − 1) − slow·sum(c, fast − 1))/(slow − fast) with fast 13, slow 55: the close at which the fast and slow SMAs would be equal on the next bar. `v` = 100·(cp2[1] − cp2)/((c + c[1])/2), from the second bar where cp2 is defined (LazyBear's nz() would give a spike on the first). NaN everywhere if fast = slow. Source: LazyBear, "Market Direction Indicator".

### cciobvlb — CCI coded OBV
o = obv(c, v); cc = cci of the close alone (Pine cci(close, len): (c − sma(c, len))/(0.015 · mean absolute deviation), len 20). `up` = o where cc ≥ 0, `dn` = o elsewhere (also before cc is defined). Source: LazyBear, "CCI coded OBV".
