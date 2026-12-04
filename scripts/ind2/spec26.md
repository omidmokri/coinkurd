# spec26 — batch 26 (18 indicators): built-in libraries of other platforms

Source theme: indicators that ship with platforms other than TradingView — Tongdaxin (通达信) / Wenhua (文华) Chinese formula
libraries and the Chan theory (缠论) taught with them, the Japanese Ichimoku and Sakata tradition, the Russian MetaTrader
classics (Kravchuk's digital filters, igorad's NonLagMA) and a TradeStation ShowMe study. MetaStock, NinjaTrader and
thinkorswim built-ins were walked too, but every single-symbol one there is already on the page (or is TASC/book work owned by
other batches), so none is added from them.

Conventions as in spec01.md: `sma/ema/sum/highest/lowest` are the ind.js library functions (ema seeded with the SMA of the first
n values; sma/sum need n consecutive defined values). `CSMA(x,N,M)` = Tongdaxin `SMA(X,N,M)`: `y = (M·x + (N−M)·y′)/N`, started at
the first defined x (helper B26.csma). `FIR(x,w)[i] = Σ_k w[k]·x[i−k]` (w newest first), NaN until w.length values exist.
A signal array holds 1 on firing bars, NaN elsewhere. Pivot (B26.piv, len L): bar j = i−L is a pivot high if `h[j] > h[j−k]` and
`h[j] >= h[j+k]` for k=1..L (pivot low mirrored with `<`/`<=`; a bar that is both counts as a high); it is known at bar i = j+L.
Swing list (B26.swings): confirmed pivots appended in order, two of the same type in a row keep the more extreme. Lines that sit on
the price and could leave its neighbourhood are NaN when outside (0.25·ref, 4·ref) (ref named per indicator).

## Tongdaxin / Wenhua

### mike — MIKE Support and Resistance (麦克指标)
`TYP=(h+l+c)/3`, `HH=highest(h,len)`, `LL=lowest(l,len)`. `wr=TYP+(TYP−LL)`, `mr=TYP+(HH−LL)`, `sr=2HH−LL`,
`ws=TYP−(HH−TYP)`, `ms=TYP−(HH−LL)`, `ss=2LL−HH` (weak, medium, strong resistance / support). Default len 10. Each NaN outside
(0.25·TYP, 4·TYP). Source: Tongdaxin system formula MIKE (formula as published e.g. by cftsc.com and MBA智库).

### bbi — BBI Bull and Bear Index with BBIBOLL bands (多空指标)
`bbi=(sma(c,3)+sma(c,6)+sma(c,12)+sma(c,24))/4` (l1..l4); `up = bbi + mult·STD(bbi,bbl)`, `lo = bbi − mult·STD(bbi,bbl)` with STD
the **sample** standard deviation (Tongdaxin STD, n−1), bbl 11, mult 6 (Tongdaxin BBIBOLL defaults); lo NaN when ≤ 0.25·bbi.
Source: Tongdaxin BBI and BBIBOLL.

### pbx — PBX Waterfall Lines (瀑布线)
For each base m in (pbx1..pbx6) = (4, 6, 9, 13, 18, 24): `p = (ema(c,m) + ema(c,2m) + ema(c,4m))/3`. Keys p1..p6. Source: Tongdaxin
PBX (the system version uses EMA; some packages publish the same formula with simple MA).

### gdx — GDX Track Line Channel (轨道线 / 鬼道线)
`AA = |(2c+h+l)/4 − sma(c,len)| / sma(c,len)` (capped at 1, a guard); `JAX = DMA(c, AA)`: from the first bar with sma defined,
`JAX = c`, then `JAX = AA·c + (1−AA)·JAX′`. `up = (1+pct/100)·JAX`, `lo = (1−pct/100)·JAX`. Defaults len 30, pct 9 (published
parameter defaults). Source: Tongdaxin GDX (formula quoted by Sohu "GDX指标").

### wvad — Williams Variable Accumulation Distribution
`x = (c−o)/(h−l)·v` (0 when h==l); `v = sum(x,len)`; `ma = sma(v,ma)`. Defaults len 24, ma 6 (Tongdaxin WVAD). The Tongdaxin
version divides by 10000 for display; we do not (scale only). Source: Larry Williams' WVAD as carried in Chinese libraries.

### lonql — LON Long-Term Line (钱龙长线)
From bar 1: `VID = (v + v[i−1]) / ((max(h,h[i−1]) − min(l,l[i−1]))·100)` (0 when that range is 0); `RC = (c − c[i−1])·VID`;
`LONG = cumulative sum of RC`; `DIFF = CSMA(LONG,fast,1)`, `DEA = CSMA(LONG,slow,1)`; `lon = DIFF − DEA` (hist); `ma = sma(lon,ma)`.
Defaults fast 10, slow 20, ma 10. LON does not depend on where the data starts (a constant added to LONG cancels).
Source: Qianlong LON formula (常用长线指标LON) as published on Sina/cfchi.

### ddi — DDI Directional Deviation Index (方向标准离差指数)
From bar 1: `TR = max(|h−h[i−1]|, |l−l[i−1]|)`; `DMZ = TR if h+l > h[i−1]+l[i−1] else 0`; `DMF = TR if h+l < h[i−1]+l[i−1] else 0`.
`SZ=sum(DMZ,len)`, `SF=sum(DMF,len)`; `ddi = (SZ−SF)/(SZ+SF)` (= DIZ − DIF; 0 when both sums are 0); `addi = CSMA(ddi, ddisl, ddiw)`
(ddiw capped at ddisl); `ad = sma(addi, ma)`. Defaults len 13, ddisl 26, ddiw 1, ma 5. Source: Tongdaxin DDI (definition and
defaults N=13, N1=26, M=1, M1=5 as given by raqsoft 乾学院).

### chanbi — Chan Theory Strokes (缠论 笔)
Online, bar by bar (B26.chan): 1) **containment** — if the new bar contains the last merged bar or is contained by it, they merge:
in an up direction (the last merged bar's high above the one before it, or only one merged bar) high = max of highs, low = max of
lows; in a down direction both = min; otherwise the bar starts a new merged bar. 2) **fractals** — when a new merged bar appears,
the previous one is a top fractal if its high is above both neighbours' highs, else a bottom fractal if its low is below both
neighbours' lows; it is final at that bar (later merging can only move the newest bar away from it). 3) **strokes** — keep a
pending endpoint P (the first fractal starts it). A fractal of P's type replaces P if more extreme (the stroke extends). A
fractal of the other type makes a new stroke when it is at least 4 merged bars away from P and beyond it (a bottom below a top /
a top above a bottom): P is then a **confirmed vertex** (at this bar) and the new fractal becomes P. Outputs: `hi`/`lo` = price of
the latest confirmed top / bottom vertex (steps); `top`/`bot` marks on the bar where a vertex is confirmed (not back-dated, so
nothing repaints). Source: 缠中说禅 (Chan Zhong Shuo Chan, 2006–2008 blog lessons) as implemented in Chinese charting packages;
the "4 merged bars" rule is the common old-stroke (老笔) rule.

### chanzs — Chan Theory Pivot Zone (中枢)
Strokes = consecutive confirmed vertices of chanbi (each confirmed when its end vertex is). For a new stroke s (index m, range
[lo, hi]): if a zone Z exists and s overlaps it (`lo < ZG and hi > ZD`) the zone extends (Z.end = m). Otherwise: if Z exists and
m−1 == Z.end (s is the first stroke after the one that left the zone): a down stroke with `lo > ZG` gives **3B** (third-type buy);
an up stroke with `hi < ZD` gives **3S** (third-type sell). Then a new zone is formed from strokes m−2, m−1, m when m ≥ 2 and
(no zone yet or m−2 > Z.end): `ZG = min of their highs`, `ZD = max of their lows`, valid if ZG > ZD. Keys zg, zd (the latest
zone, steps, filled band), buy, sell (marked at the bar where the stroke is confirmed). Source: 缠中说禅 中枢 and 第三类买卖点;
the zone-extension and new-zone rules are the simplified mechanical forms used in Chinese Chan plug-ins.

## Japanese tradition

### ichitgt — Ichimoku Wave Price Targets (N, V, E, NT)
Swing list with pivots of len n (default 10). With the last three swings A, B, C (oldest first): `V = B + (B−C)`, `N = C + (B−A)`,
`E = B + (B−A)`, `NT = C + (C−A)` (the same formulas serve up and down waves). Held until the swings change; NaN outside
(0.25·C, 4·C). Source: Goichi Hosoda, Ichimoku Kinko Hyo price theory (計算値: V, N, E, NT).

### ichitime — Ichimoku Time Theory (Kihon Suchi)
Pivots of len n (default 5; a count shorter than n cannot be seen, so n ≤ 8 is needed for the 9 count). The latest confirmed pivot
(either type) is the origin; bars exactly 9, 17, 26, 33, 42, 65 or 76 bars after it get the mark k9…k76. Source: Goichi Hosoda,
Ichimoku time theory (基本数値).

### sanku — Sakata Sanku (三空, three gaps)
Gap up at bar i: `l[i] > h[i−1]`; gap down: `h[i] < l[i−1]`. A gap up clears the gap-down list and joins the gap-up list (entries
older than len bars dropped, i.e. kept if `j > i−len`); when the list holds exactly 3 the bar is marked `sell` (三空踏み上げ:
exhausted rise). Mirror for gaps down → `buy` (三空叩き込み). Default len 10 (our window; the tradition says only "three gaps in a
row"). Note: 24/7 crypto bars open at the last close and almost never gap; this fires on stocks, futures and gold.
Source: Sakata's five methods (酒田五法), attributed to Munehisa Homma.

## TradeStation ShowMe

### island — Island Reversal
At bar i, for each island start s with i−islmax ≤ s ≤ i−1 (s ≥ 1), island = bars s..i−1: **top** if `h[i] < min(l[s..i−1])` and
`h[s−1] < min(l[s..i−1])` (gapped up into it, gapped down out of it); **bot** if `l[i] > max(h[s..i−1])` and
`l[s−1] > max(h[s..i−1])`. Marked at bar i. Default islmax 5. Like sanku it needs real gaps (stocks, futures, gold).
Source: the classic island reversal (TradeStation's Island Reversal ShowMe, Edwards & Magee).

## Russian MetaTrader classics

### nonlag — NonLag Moving Average (NonLagMA)
Cycle 4, Coeff 3π, Phase = len−1, taps = 4·len + Phase. t starts at 0; for each tap k (newest first): `g = 1` if t ≤ 0.5 else
`1/(Coeff·t + 1)`; `w[k] = g·cos(π·t)`; then `t += 1/(Phase−1)` if t < 1, else `t += (2·Cycle−1)/(Cycle·len−1)` (if t < taps−1).
`NLMA = FIR(c, w)/Σw`. Default len 9 (min 3). Keys up/dn: the line where it rises (or is flat) / falls; on a turning bar the value
is in both so the line has no gap. Source: igorad's NonLagMA v7 for MetaTrader 4 (weight scheme as described in the published code).

### kfatl — FATL and RFTL Digital Filters
`fatl = FIR(c, FATL)` (39 taps), `rftl = FIR(c, RFTL)` (44 taps), weights listed in B26 (they sum to 1). Source: Vladimir
Kravchuk's adaptive digital filters (Finware, "Валютный спекулянт", 2000); weights of the set distributed with MetaTrader (FATL
weights checked against the MQL5 article "Practical Implementation of Digital Filters in MQL5"; a second published copy of RFTL
and SATL differs from these only in the 6th–7th decimal).

### ksatl — SATL and RSTL Digital Filters
`satl = FIR(c, SATL)` (65 taps), `rstl = FIR(c, RSTL)` (91 taps). Source as kfatl.

### kftlm — FTLM and STLM Digital Momentum
`ftlm = FATL − RFTL` (hist), `stlm = SATL − RSTL` (line). Source: Kravchuk (FTLM/STLM, MQL5 code base "FTLM-STLM").

### kpcci — PCCI (Perfect Commodity Channel Index)
`v = c − FATL` (hist). Source: Kravchuk; definition "PCCI(k) = close(k) − FATL(k)" (MQL5 article 3456). The adaptive MQL5
variant later divides by 0.015·mean deviation; this is the classic, unscaled form.

## Dropped while choosing
VR (Chinese volume ratio) = udvr; BIAS = disp; DMA (平行线差) and QACD = price oscillator / MACD; CDP = classic pivots; ACD = wad;
CYW = intraday intensity; EXPMA, AMV, HMA/LMA/VMA, UDL, DKX = plain averages; SRDM ≈ ddi; RBCI (Kravchuk) — its 56 weights could not
be confirmed from a reachable source; XS (薛斯通道), ZLMM, JLHB, Kase Peak Oscillator, thinkorswim Market Forecast / Persons Pivots /
FairValueBands — formulas not confirmable; Vegas tunnel = EMA cloud with other lengths; SilverTrend / ASCTrend / BrainTrend —
no attributable published method.
