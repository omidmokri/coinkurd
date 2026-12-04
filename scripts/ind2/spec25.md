# spec25 — batch 25 (12 indicators): the reference books, entry by entry

Source walked: Colby, *The Encyclopedia of Technical Market Indicators*; Achelis, *Technical Analysis from A to Z*; Kaufman,
*Trading Systems and Methods* (5th ed.); Chande & Kroll / Chande; Pring; Elder; Murphy, *Technical Analysis of the Financial
Markets*; Bulkowski, *Encyclopedia of Chart Patterns* and *Encyclopedia of Candlestick Charts*. Almost every single-symbol
entry of these books is already on the page (see the end of this file); what is left is below.

Conventions as in spec01 (`sma` = library SMA; signal arrays hold 1 on firing bars, NaN elsewhere). `c,o,h,l` = bar prices,
`i` = bar index.

**Swing points (`zz(len)`, used by pitchfork, fibfan, srlines, fibtz).** Pivot high at j: h[j] > h[j-k] and h[j] >= h[j+k]
for k = 1..len; pivot low: l[j] < l[j-k] and l[j] <= l[j+k]. Only j >= len is tested. A pivot at j is known at bar j+len.
At bar i the pivot at j = i-len is tested (high first; a bar that is both counts as a high). Alternating list: a pivot of the
same type as the last listed point replaces it only if more extreme (higher high / lower low; the replacing point takes its
own index); a pivot of the other type is appended. Each bar uses the list as it stands after processing that bar, so no value
looks ahead (no rp is needed). `near(x)` = x if 0.5·c[i] <= x <= 2·c[i], else NaN (projected lines are drawn only near price).

### pitchfork — Andrews' Pitchfork
Alan Andrews' median line ("action and reaction", Kaufman ch. 4; Murphy). Needs three listed points A, B, P (oldest first).
Start (x0, y0) = (A.i, A.v) for pfmode 0 (Andrews); (A.i, (A.v+B.v)/2) for pfmode 1 (Schiff); ((A.i+B.i)/2, (A.v+B.v)/2)
for pfmode 2 (modified Schiff). Midpoint M = ((B.i+P.i)/2, (B.v+P.v)/2); slope s = (M.y−y0)/(M.x−x0).
`mid` = near(y0 + s·(i−x0)); `hi` = near(H.v + s·(i−H.i)), `lo` = near(Lw.v + s·(i−Lw.i)), where H/Lw are the higher/lower
of B and P (ties: P is H). Defaults len 10, pfmode 0 (rounded).

### fibfan — Fibonacci Fan
Achelis ("Fibonacci Studies"), Murphy. Last two listed points A (start) and B (end of the last swing); d = (B.v−A.v)/(B.i−A.i).
Lines from A: `f0` = near(A.v + d·(i−A.i)) (the swing line), `f382` = near(A.v + 0.618·d·(i−A.i)) (through the 38.2 %
retracement at B's bar), `f5` with 0.5, `f618` with 0.382. Default len 10.

### srlines — Speed Resistance Lines
Edson Gould (Achelis, Colby, Murphy). Same A, B as fibfan: `s0` = near(A.v + d·(i−A.i)), `s2` = 2/3 of that rise,
`s1` = 1/3 (i.e. near(A.v + k·d·(i−A.i)) for k = 1, 2/3, 1/3). Default len 10.

### fibtz — Fibonacci Time Zones
Achelis, Murphy. Anchor = the last listed point (index a). `tz`[i] = 1 when i−a is a Fibonacci number (1, 2, 3, 5, 8, 13, 21,
34, 55, …). Zones closer than len bars to the anchor fall before the anchor is confirmed and are therefore never drawn.
Default len 10.

### bomar — Bomar Bands
Bob Bomar (Colby). mid = sma(c, len=21); dev[i] = |c[i]/mid[i] − 1|. Over the last lb = 250 consecutive defined dev values
(window must be full) take the bmpct = 85 % percentile x (linear interpolation between order statistics: r = p·(lb−1),
x = w[⌊r⌋] + (r−⌊r⌋)(w[⌊r⌋+1] − w[⌊r⌋]), w sorted ascending). `up` = mid·(1+x), `lo` = mid·(1−x), `mid`.
Note: Colby says the bands are shifted so that 85 % of the past year's data lies inside them; the exact fitting rule is not
published in detail, so this uses closes and one symmetric width (an interpretation, stated in the description as "85 % of
closes").

### maxcross — Moving Average Projected Crossover
Kaufman, TSM ch. 8 ("Moving average projected crossovers"). f = min(fast, slow), s = max(fast, slow) (defaults 10, 30;
nothing when f = s). With A = sma(c, f), B = sma(c, s): the close P on bar i+1 that makes both next SMAs equal:
P = ((s·B[i] − c[i−s+1])/s − (f·A[i] − c[i−f+1])/f) / (1/f − 1/s). `px` = near(P), `ma1` = A, `ma2` = B.

### wadosc — Williams A/D Oscillator (Daily Raw Figure)
Larry Williams, as given in Kaufman TSM ch. 9: buying power H−O, selling power C−L; raw = 100·((H−O)+(C−L))/(2(H−L))
(50 when H = L): 100 when a bar opens at its low and closes at its high, 0 for the reverse. v = exponential smoothing with
constant alpha = 0.30 (Kaufman's example), seeded with the first raw value: v[i] = v[i−1] + alpha·(raw[i] − v[i−1]).
Keys `v`, `raw`; levels 70/30 (smoothed) as in the text.

### nofri — Nofri Congestion-Phase System
Eugene Nofri (*Success in Commodities: The Congestion Phase System*; Kaufman TSM ch. 4). Rule: in a congestion phase, two
closes in the same direction are followed by a move the other way — buy after two lower closes, sell after two higher ones
(Nofri exits on the next close; the exit is not drawn). The congestion bounds follow the TSM-style rules as published in a
re-implementation (approximation, marked as such): for i >= 3, dn2 = c[i]<c[i−1]<c[i−2], up2 = c[i]>c[i−1]>c[i−2].
First, with the bounds from before this bar: if (CH defined and c[i] > CH) or (CL defined and c[i] < CL) both bounds are
cleared (the phase ended); otherwise, if both are defined and CH > CL: `bull` = 1 when dn2, `bear` = 1 when up2. Then the
bounds update: if h[i−2] > h[i−3] and dn2 → CH = h[i−2]; if l[i−2] < l[i−3] and up2 → CL = l[i−2]. Keys `ch`, `cl` (as
they stand after the bar).

### janbaro — January Barometer
Yale Hirsch (*Stock Trader's Almanac*; Colby). Month key k = 12·year + month (UTC, month 0 = January); lc[k] = the last
close seen in month k. For a bar in February…December of year Y with lc for January Y and December Y−1 known:
`jan` = 100·(lc[Jan Y]/lc[Dec Y−1] − 1) and `rest` = 100·(c[i]/lc[Jan Y] − 1). NaN in January and when either month is
missing (lc is updated after the bar's values are set).

### pipe — Pipe Bottom and Top
Bulkowski, *Encyclopedia of Chart Patterns* ("twin and adjacent downward spikes … confirms when price closes above the
highest high in the pattern"). Made mechanical (the spike length and similarity thresholds are ours, stated here):
rg = h−l, A = sma(rg, len)[p], LL = lowest(l, len)[p], HH = highest(h, len)[p] with a = i−1, p = a−1 (the bar before the
pattern). Pattern bars a and i: both rg >= mult·A (A > 0). Bottom: max(l[a], l[i]) < LL and |l[a]−l[i]| <= 0.3·A →
a pending bottom {top = max h, bot = min l over a..i, at = i}. Top: min(h[a], h[i]) > HH and |h[a]−h[i]| <= 0.3·A.
Each bar first checks the pending patterns (before a new one may replace them): bottom confirms (`bull` = 1) when
c > top; it is dropped when c < bot or more than cfb bars have passed since `at`. Top confirms (`bear` = 1) when c < bot,
dropped when c > top or after cfb bars. Defaults len 10, mult 1.3, cfb 10.

### horn — Horn Bottom and Top
Bulkowski: like the pipe, but the spikes are bars a = i−2 and i with one bar between them; extra condition for a bottom
l[i−1] > max(l[a], l[i]), for a top h[i−1] < min(h[a], h[i]); top/bot over the three bars. Same confirmation, defaults.

### lastengulf — Last Engulfing Top and Bottom
Bulkowski, *Encyclopedia of Candlestick Charts*. Trend before the pattern: p = i−2, c[p] < sma(c, len)[p] = down,
c[p] > sma = up (len 10). Engulfing: max(o,c)[i] >= max(o,c)[i−1], min(o,c)[i] <= min(o,c)[i−1] and |c−o|[i] > |c−o|[i−1].
`bot` = 1: downtrend, white candle i−1 (c>o), black candle i (c<o) engulfing it. `top` = 1: uptrend, black i−1, white i
engulfing it. Bulkowski lists the bottom as a theoretical bullish reversal but measured it as a bearish continuation 65 % of
the time (the top mirrors it); the description says so.

---
Walked and left out (already on the page under another id, multi-symbol, or impossible on 24/7 crypto bars):
Colby/Achelis breadth and sentiment entries (A/D line, Arms, McClellan, STIX, Hindenburg, odd-lot, short ratios, put/call,
TRIN, new highs/lows, Haurlan, Bolton-Tremblay, cumulative volume) — multi-symbol; Herrick Payoff, open interest — need OI;
Swing Index (asi), Standard Deviation/Error Channel (lrc, seb), Raff, Tirone, Projection bands/oscillator, Kirshenbaum,
STARC, Hurst channel, Chaikin volatility, Inertia, RVI, RMI, Qstick, IMI, DMI (dynamic), VIDYA, CMO, Aroon, r², StochRSI,
SMI, TRIX, KST, Special K, Coppock, Elder Ray/Force/Impulse/SafeZone/AutoEnvelope/Thermometer/Triple Screen, Wilder's
volatility system (vstop), Reaction Trend System levels (= floor pivots), Kase DevStop, Market Facilitation, Polarized
Fractal Efficiency, VHF, Trend Detection/Trigger, Demand Index, seasonality (day, month, Halloween, turn of month), Gann
square of nine, Kagi/Renko/line break/P&F, Turtle/Donchian, Wilder's Commodity Selection; Bulkowski's island reversal, two
black gapping candles and other gap patterns (no price gaps on continuous crypto bars), above/below the stomach (the second
body can never sit above the middle of the first when every bar opens at the previous close); Kaufman's Divergence Index and
Strength Oscillator (formula not confirmed from a primary source, so not built); Dunnigan's thrust method (rules not
confirmed); Bulkowski's chart patterns proper (flags, wedges …) belong to batch 28.
