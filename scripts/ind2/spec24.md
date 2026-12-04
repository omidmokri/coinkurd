# spec24 — batch 24 (27 indicators): the open-source indicator libraries, function by function

Source walked: TA-Lib (ta_func, every CDL* and non-pattern function), Tulip Indicators, finta, pandas-ta, ta (bukosabino),
ta4j, QuantConnect LEAN, Skender Stock.Indicators (v2), Jesse (jesse.indicators), TTR (R), backtrader. Almost every
single-symbol OHLCV function of these libraries is already on the page by concept; what is left is below. Each entry names
the library whose definition and default are reproduced. Written from the documented formulas; no library code copied.

Conventions as in spec01 (`sma` = library SMA, NaN inside a window gives NaN; `ema` = SMA-seeded EMA; TR[0] = h−l).
`c,o,h,l` = bar prices, `i` = bar index. A pattern key holds 1 on the firing bar (the last bar of the pattern), NaN elsewhere.

## TA-Lib candle patterns (17)

**Candle settings (TA-Lib defaults, never changed).** rb = |c−o|, hl = h−l, white(k) = c[k] >= o[k] (black otherwise),
upper(k) = h−max(o,c), lower(k) = min(o,c)−l, top/bot = max/min(o,c) of the body.
`avg(S,k)` = factor · (sum of src over bars k−p … k−1) / p, with (src, p, factor):
BodyLong = BodyShort = (rb, 10, 1.0); ShadowLong = the bar's own rb × 1.0 (p = 0); ShadowVeryShort `SVS` = (hl, 10, 0.1);
Near = (hl, 5, 0.2); Equal `EQ` = (hl, 5, 0.05). "long(k)" = rb[k] > avg(BodyLong,k); "short(k)" = rb[k] < avg(BodyShort,k)
(<= where noted). `eq(x, ref, t)` = ref−t <= x <= ref+t. The first bar tested is `start` (enough history for every average;
TA-Lib's own lookback); nothing is output before it. Keys `bull` (shape below the bar) and `bear` (above); one-sided
patterns output only their own key. Gaps are body gaps (TA-Lib's RealBodyGapUp: bot(k) > top(k−1)). On 24/7 crypto
bars (open = previous close) the gap patterns rarely or never fire; they are meant for stocks, forex and gold on the page.

### tl2crows — Two Crows (CDL2CROWS), bear, start 12
white(i−2), long(i−2); black(i−1) with bot(i−1) > top(i−2); black(i) with bot(i−1) < o[i] < top(i−1) and o[i−2] < c[i] < c[i−2].

### tlug2crows — Upside Gap Two Crows (CDLUPSIDEGAP2CROWS), bear, start 12
white(i−2), long(i−2); black(i−1), rb[i−1] <= avg(BodyShort,i−1), bot(i−1) > top(i−2); black(i), o[i] > o[i−1], c[i] < c[i−1], c[i] > c[i−2].

### tl3stars — Three Stars in the South (CDL3STARSINSOUTH), bull, start 12
All three black. 1st: long and lower(i−2) > rb[i−2] (ShadowLong). 2nd: rb[i−1] < rb[i−2], c[i−2] < o[i−1] <= h[i−2],
l[i−2] <= l[i−1] < c[i−2], lower(i−1) > avg(SVS,i−1). 3rd: short(i), lower and upper < avg(SVS,i), l[i] > l[i−1], h[i] < h[i−1].

### tlbreakaw — Breakaway (CDLBREAKAWAY), ±, start 14
Bars i−4 … i. Colours: i−4, i−3, i−1 the same, i the opposite; long(i−4). Black first: top(i−3) < bot(i−4), h and l falling over
i−3 → i−2 → i−1 (h[i−2] < h[i−3], l[i−2] < l[i−3], h[i−1] < h[i−2], l[i−1] < l[i−2]), o[i−3] < c[i] < c[i−4] → bull.
White first: mirrored (gap up, rising h and l, c[i−4] < c[i] < o[i−3]) → bear.

### tlcbswal — Concealing Baby Swallow (CDLCONCEALBABYSWALL), bull, start 13
Four black bars. i−3 and i−2 marubozu (lower and upper < avg(SVS,k)). i−1: top(i−1) < bot(i−2), upper(i−1) > avg(SVS,i−1),
h[i−1] > c[i−2]. i: h[i] > h[i−1] and l[i] < l[i−1] (engulfs the third bar with its shadows).

### tlcounter — Counterattack Lines (CDLCOUNTERATTACK), ±, start 11
Opposite colours, long(i−1) and long(i), eq(c[i], c[i−1], avg(EQ,i−1)); bull if bar i is white, bear if black.

### tlgapside — Up/Down-Gap Side-by-Side White Lines (CDLGAPSIDESIDEWHITE), ±, start 7
white(i−1) and white(i); both bodies above top(i−2) (up gap) or both below bot(i−2) (down gap);
|rb[i] − rb[i−1]| <= avg(Near,i−1) (two comparisons); eq(o[i], o[i−1], avg(EQ,i−1)). bull for the up gap, bear for the down gap.

### tlhoming — Homing Pigeon (CDLHOMINGPIGEON), bull, start 11
black(i−1), black(i), long(i−1), rb[i] <= avg(BodyShort,i), o[i] < o[i−1], c[i] > c[i−1].

### tlinneck / tlonneck / tlthrust — In-Neck, On-Neck, Thrusting (CDLINNECK, CDLONNECK, CDLTHRUSTING), bear, start 11
Common: black(i−1), long(i−1), white(i), o[i] < l[i−1]. In-neck: c[i−1] <= c[i] <= c[i−1] + avg(EQ,i−1).
On-neck: eq(c[i], l[i−1], avg(EQ,i−1)). Thrusting: c[i] > c[i−1] + avg(EQ,i−1) and c[i] <= c[i−1] + rb[i−1]·0.5.

### tlladder — Ladder Bottom (CDLLADDERBOTTOM), bull, start 14
i−4, i−3, i−2 black with falling opens and closes; black(i−1) with upper(i−1) > avg(SVS,i−1); white(i), o[i] > o[i−1], c[i] > h[i−1].

### tlmatchlo — Matching Low (CDLMATCHINGLOW), bull, start 6
black(i−1), black(i), eq(c[i], c[i−1], avg(EQ,i−1)).

### tlmathold — Mat Hold (CDLMATHOLD), bull, start 14
Setting `mhpen` (TA-Lib optInPenetration, default 0.5, bounds 0–1). white(i−4), long(i−4); black(i−3), bot(i−3) > top(i−4);
short bodies at i−3, i−2 and i−1 (rb[k] < avg(BodyShort,k)); the bodies of i−2 and i−1 dip into the first body
(bot < c[i−4]) but not deeper than c[i−4] − rb[i−4]·mhpen; falling reaction: top(i−2) < o[i−3], c[i−1] < top(i−2),
o[i−1] < top(i−2); white(i), o[i] > c[i−1], c[i] > max(h[i−3], h[i−2], h[i−1]).

### tlseplines — Separating Lines (CDLSEPARATINGLINES), ±, start 11
Opposite colours, eq(o[i], o[i−1], avg(EQ,i−1)); bar i is a long belt hold: long(i) and (white with lower(i) < avg(SVS,i), or
black with upper(i) < avg(SVS,i)). bull if bar i is white, bear if black.

### tlsticks — Stick Sandwich (CDLSTICKSANDWICH), bull, start 7
black(i−2), white(i−1) with l[i−1] > c[i−2], black(i) with eq(c[i], c[i−2], avg(EQ,i−2)).

### tlu3river — Unique Three River (CDLUNIQUE3RIVER), bull, start 12
black(i−2), long(i−2); black(i−1) with c[i−1] > c[i−2], o[i−1] <= o[i−2], l[i−1] < l[i−2]; white(i), short(i), o[i] > l[i−1].

## Others (10)

### vbmom — Volatility-Based Momentum (finta VBM)
v = (c[i] − c[i−len]) / sma(TR, atr), only where the ATR > 0. Defaults len 12, atr 26 (finta). Pane, level 0. finta's
docstring formula is used: its code subtracts c.shift(len) from c.diff(len), an apparent slip, not reproduced. TTR's SNR is
|VBM| with an RMA ATR and is not added separately.

### vpwma — Variable Power Weighted Moving Average (Jesse vpwma)
Weights w_k = (len − k)^vpwpow for k = 0 … len−2 applied to c[i−k] (newest first); v = Σ w_k c[i−k] / Σ w_k. As in Jesse, only
len−1 closes are used, so the first value is at bar len−2. Defaults len 14 (bounds 2–500), vpwpow 0.382 (0–5).
Powers 2, 3 and 0.5 give Jesse's sqwma, cwma and srwma, so those are not listed separately.

### vlma — Variable Length Moving Average (Jesse vlma)
m = sma(c, tmax), σ = population stdev of c over tmax; bands a = m−1.75σ, b = m−0.25σ, c' = m+0.25σ, d = m+1.75σ.
per[0] = 0, v[0] = c[0]. For i >= 1: p = per[i−1] (tmax when 0); p+1 if b <= c[i] <= c', p−1 if c[i] < a or c[i] > d, else p;
per[i] = clamp(p, tmin, tmax); sc = 2/(per[i]+1); v[i] = sc·c[i] + (1−sc)·v[i−1]. While the bands are NaN (first tmax−1
bars) no condition holds, so the length stays at tmax. Defaults tmin 5, tmax 50 (Jesse).

### relma — Relative Moving Average (QuantConnect LEAN RelativeMovingAverage)
v = sma(c, 3·len) − sma(c, 2·len) + sma(c, len). LEAN has no default period; len 10 chosen (bounds 1–160).

### rpivots — Rolling Pivot Points (Skender GetRollingPivots, Standard type)
Window of `win` bars ending `offset` bars before the previous bar: H = max h and L = min l over bars i−win−offset … i−offset−1,
C = c[i−offset−1]. pp = (H+L+C)/3, r1 = 2pp−L, s1 = 2pp−H, r2 = pp+(H−L), s2 = pp−(H−L). Skender has no defaults; win 14,
offset 0 chosen. R3/S3 are left out (with a 2017-style run they fall far below the page's price range). On price, fmt price.

### pdist — Price Distance (pandas-ta pdist)
v = 2(h−l) − |c−o| + |o − c[i−1]|, from bar 1. Pane histogram, fmt price.

### hwchan — Holt-Winter Channel (pandas-ta hwc)
Settings hwna 0.2, hwnb 0.1, hwnc 0.1, hwcnd 0.1, mult 1 (pandas-ta na, nb, nc, nd, scalar). Start F = c[0], V = A = 0, var = 0,
prevPrice = prevRes = c[0]. Each bar: F = (1−na)(F'+V'+0.5A') + na·c; V = (1−nb)(V'+A') + nb(F−F'); A = (1−nc)A' + nc(V−V');
mid = F+V+0.5A; sd = sqrt(var) (the variance before this bar's update); up/lo = mid ± mult·sd;
then var = (1−nd)var + nd(prevPrice − prevRes)², prevPrice = c, prevRes = mid. Keys mid, up, lo; band up/lo.

### dvivar — DV Intermediate Oscillator (TTR DVI, David Varadi)
r = c/sma(c,3) − 1; mag = sma((sma(r,5) + sma(r,100)/10)/2, 5). s = +1 if c > c[i−1] else −1 (NaN at bar 0);
str = sma((sum(s,10) + sum(s,100)/10)/2, 2). Percent rank over `rank` (252, TTR's n) as TTR runPercentRank(exact 1):
(1 + #{previous n−1 values < x} + #{previous values within 1e−8 of x}) / n. dvi = 0.8·rank(mag) + 0.2·rank(str).
Keys dvi, mag, str (the two ranks), 0–1, level 0.5.

### dv2var — DV2 (backtrader DV2, David Varadi)
x = sma(c/hl2, ma); v = 100 · #{values in the last `rank` bars, current included, < x[i]} / rank. Defaults rank 252, ma 2
(backtrader period and maperiod). 0–100, level 50.

### hadelta — Heikin-Ashi Delta (backtrader HaDelta, Dan Valcu)
haC = (o+h+l+c)/4, haO[0] = (o[0]+c[0])/2, haO[i] = (haO[i−1]+haC[i−1])/2; d = haC − haO (histogram); sm = sma(d, len), len 3.
Pane, level 0, fmt price.

## Looked at and left out
Already on the page or another batch by concept: TSV, WOBV, CFI (force index), Momersion, Augen price spike, SNR, MAAQ (KAMA),
MWDX (EMA), EPMA (LSMA), CWMA/SQWMA/SRWMA (vpwma powers), Kijun v2, KRI (disparity), Value Chart, AMAT, exhaustion count
(TD setup), HWMA, ATMA (TRIMA), Dickson MA, MOBO, VAMA, EV-MACD, aberration, quantile bands, Morning/Evening Doji Star,
Identical Three Crows (a stricter three black crows; on 24/7 bars nearly every one), Takuri, Long-legged doji, Kicking-by-length, ROC with Bands (batch 23 rocbands). Look-ahead or repainting: mab (Jesse),
SGMA (centred). No defaults or unclear definition: SFX TOR.
