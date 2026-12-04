# spec17 — batch 17: levels and market structure (26 indicators)

Conventions. Bar times `t` are UTC seconds. Period keys (UTC): D = calendar day, W = week starting Monday, M = calendar month, Q = calendar quarter (Jan, Apr, Jul, Oct), Y = calendar year. "Previous period" = the last completed period before the running one (the first period of the data has none, NaN). Automatic period (as `piv` / TradingView "Auto"): bar spacing ≤ 15 min → D, other intraday → W, daily → M, longer → Y (bar spacing = median of the first 59 gaps). `atr` = library ATR (Wilder RMA of true range, TR[0] = h − l, seeded with the SMA of the first 14). Pivots (as B1): bar j is a pivot high with (len, len) when h[j] > h[j−k] for k = 1..len and h[j] ≥ h[j+k] for k = 1..len; pivot low mirrored; known at bar j + len. When both a high and a low are confirmed on the same bar, the high is processed first. **Swing list** (zigzag of confirmed pivots, as `fibext`): a confirmed pivot of the same kind as the last swing replaces it only if more extreme, otherwise it is ignored; a pivot of the other kind is appended. "Changed" = the list was appended to or its last point replaced on this bar. **Guard** for sloped lines: drawn only where the value lies within [close/3, 3·close], NaN elsewhere. **Zone lists**: a zone is removed by the invalidation rule on a bar before new zones are added; lists keep the 100 most recent; the plotted zone of each side is the most recently created one still in the list. Signals are 1 on firing bars, NaN elsewhere. Nothing uses a future bar; every pivot-based line starts on the bar the pivot is confirmed (no back-drawing), so only harm (marks placed on the pattern's last pivot) declares rp.

## Period levels

### pmhl / pqhl / pyhl — previous month / quarter / year high and low
h, l = highest high and lowest low of the previous M / Q / Y period; m = (h + l)/2. Step lines. Source: classic period levels (as pdhl/pwhl, longer periods).

### monr — Monday range
For the running week (W key): MH, ML = high and low of the Monday (UTC) bars of that week. Monday bars: NaN. Tuesday–Sunday: h = MH, l = ML, m = (MH + ML)/2 (NaN if the week had no Monday bar). Source: classic crypto "Monday range".

### cpr — Central Pivot Range
Automatic period; H, L, C of the previous period: P = (H + L + C)/3, BC = (H + L)/2, TC = P − BC + P. Keys p = P, tc = max(TC, BC), bc = min(TC, BC). Source: Frank Ochoa, *Secrets of a Pivot Boss* (2010).

### gann9 — Gann square of 9 levels (gdeg 90, 15–360)
Anchor A = close of the previous automatic period (key a). If A < 100 it is multiplied by 10 until ≥ 100 (factor sc; the levels are divided back by sc — the usual decimal shift). s = √(A·sc), st = gdeg/180 (180° = one unit of the square root, 360° = two). uk = (s + k·st)²/sc, dk = (s − k·st)²/sc (only if s − k·st > 0), k = 1, 2, 3. Check: from 100 with 180° steps → 121, 144 and 81. Source: W. D. Gann's square of nine (square-root spiral).

### adrlv — ADR projection levels (len 14)
UTC days. When a day ends its range H − L is stored (the first, possibly partial, day included). ADR = mean of the last len stored ranges (NaN until len exist). On every bar of the running day, with O = the day's first open and HOD/LOD = high/low so far including this bar: up = LOD + ADR, dn = HOD − ADR, oh = O + ADR/2, ol = O − ADR/2. Source: classic ADR projection.

### round — round-number levels (rdiv 4, 1–20)
step = 10^floor(log10(close)) / rdiv; base = floor(close/step)·step. d1 = base, u1 = base + step, u2 = base + 2·step, d2 = base − step (NaN if ≤ 0). Recomputed from each bar's close (step lines). Source: classic psychological / round-number levels.

## Sessions (only on bars of 1 hour or less; NaN on longer bars)

### sess — trading sessions high/low (UTC, no daylight saving)
Windows of the UTC day: Asia [00:00, 09:00), London [07:00, 16:00), New York [13:00, 22:00) by bar open time. Inside a window the running high/low since the window's first bar of that day; after it, the last values are held until the same window opens the next day. Keys ah/al, lh/ll, nh/nl. Source: classic forex/crypto market sessions (Tokyo, London, New York hours in UTC).

### killz — ICT killzones (New York time)
Same mechanism on New York local time (EST/EDT: daylight time from the second Sunday of March 07:00 UTC to the first Sunday of November 06:00 UTC): Asia [20:00, 24:00), London [02:00, 05:00), New York [07:00, 10:00). Keys ah/al, lh/ll, nh/nl. Source: ICT (Michael J. Huddleston) killzones.

### nymo — New York midnight open
New York local days (as above). The first local day of the data is skipped (NaN). mo = open of the first bar of the local day, held all day. o830 = open of the first bar of the day whose local start time is ≥ 08:30, held to the end of the day (NaN before it). Source: ICT midnight open / 08:30 open.

### ibal — Initial Balance (len 60 minutes, 5–720)
UTC days. IB bars = bars of the day whose open time is < len minutes after 00:00 UTC; IBH/IBL = their high/low (no IB that day if none). On the later bars of the day: ibh, ibl, ibm = (IBH + IBL)/2, R = IBH − IBL, u1 = IBH + 0.5R, u2 = IBH + R, d1 = IBL − 0.5R, d2 = IBL − R (the 1.5× and 2× IB extensions measured from the opposite end). On daily bars the IB is the whole day, so nothing is drawn. Source: J. Peter Steidlmayer's Market Profile initial balance (crypto has no open; the UTC day is used).

## Swing structure

### lwswing — Larry Williams swing points
Short-term high at j: h[j] > h[j−1] and h[j] > h[j+1], known at j + 1 (short-term low mirrored with <). Intermediate-term high: a short-term high whose value is greater than both the previous and the next short-term high (known when the next one is confirmed); long-term high: an intermediate high greater than the previous and next intermediate highs. Keys ith, itl, lth, ltl = the value of the latest confirmed one, held (step). Source: Larry Williams, *Long-Term Secrets to Short-Term Trading*.

### pdz — premium and discount zones (len 10)
Pivots (len, len). On a confirmed pivot high T = its high; on a pivot low B = its low. Then every bar T = max(T, h), B = min(B, l) (trailing extremes). top = T, bot = B, eq = (T + B)/2 once both exist; above eq = premium, below = discount. Source: ICT dealing range / equilibrium.

### aavwap — anchored VWAP from swing high and low (len 20, 2–100)
Pivots (len, len). Anchor aH = bar of the latest confirmed pivot high, aL = of the latest pivot low. hi[i] = Σ_{k=aH..i} hlc3·v / Σ v (NaN if Σ v = 0); lo likewise from aL. Starts when the pivot is confirmed. Source: Brian Shannon's anchored VWAP from swing points (*Maximum Trading Gains with Anchored VWAP*).

### tdst — TD Setup Trend
Buy setup: starts on a bearish price flip (c[i] < c[i−4] and c[i−1] > c[i−5]) with count 1; each next bar with c < c[4 bars earlier] adds 1, any other bar resets to 0 (and a new flip is needed). When the count reaches 9 the setup is complete (count back to 0): res = highest true high (max(h[k], c[k−1])) of its 9 bars. Sell setup mirrored (bullish flip c[i] > c[i−4] and c[i−1] < c[i−5]); sup = lowest true low (min(l[k], c[k−1])). Levels are held until the next completed setup of the same kind. buy: c[i] > res and c[i−1] ≤ res (res in force before bar i's update); sell: c[i] < sup and c[i−1] ≥ sup. Counting starts at bar 5. Source: Tom DeMark, *New Market Timing Techniques* (TD Setup Trend).

### srch — Support Resistance Channels [LonesomeTheBlue] (n 10, chw 5 %, loopb 290)
Pivots (n, n) of highs and lows; their values and bars are collected (high first on a shared bar); pivots older than loopb bars are dropped. Recomputed only on bars where a pivot is confirmed: cw = (highest high − lowest low of the last min(300, i+1) bars)·chw/100. For each stored pivot x (newest first): hi = lo = x; for every stored pivot y (newest first): width = y ≤ hi ? hi − y : y − lo; if width ≤ cw → widen (lo = min(lo, y) if y ≤ hi, else hi = max(hi, y)) and strength += 20. Then strength += number of bars k in [i − loopb, i] whose high or low lies inside [lo, hi]. Selection (up to 4 channels): repeatedly take the channel with the largest strength (first on ties, strength ≥ 20), then set to −1 the strength of every channel whose hi or lo lies inside the chosen [lo, hi] (the chosen one included). z1 = strongest … z4; each zt/zb = top/bottom, held until the next recompute. buy: for a channel in force at bar i−1, c[i−1] ≤ top < c[i]; sell: c[i−1] ≥ bottom > c[i]. Differences from the original: 4 channels drawn instead of 6, minimum strength 1 fixed, the 300-bar width window shrinks at the start of the data.

## ICT / smart-money zones (mechanical approximations of discretionary concepts)

FVG at bar i (i ≥ 2): bullish if l[i] > h[i−2] (top = l[i], bottom = h[i−2]); bearish if h[i] < l[i−2] (top = l[i−2], bottom = h[i]). Output keys of the zone indicators: bt/bb = top/bottom of the latest live bullish zone, st/sb of the latest live bearish one, bu/be = a bullish/bearish zone was created on this bar.

### ifvg — Inversion fair value gaps (len 100 = max FVG age, 5–1000)
Per bar: (1) inverted zones are dropped when the close goes back through them (bullish IFVG: c < bottom; bearish: c > top). (2) Each stored FVG older than len bars is discarded; a bullish FVG whose close falls below its bottom becomes a bearish IFVG (same top/bottom, be = 1); a bearish FVG whose close rises above its top becomes a bullish IFVG (bu = 1); the rest stay. (3) An FVG formed on this bar is stored. Source: ICT inversion fair value gap.

### bpr — Balanced price range (len 20)
Stored FVGs older than len bars are dropped. When an FVG F forms, the newest stored FVG G of the opposite direction that has not been used is taken (only that one): overlap = [max(bottoms), min(tops)]; if top > bottom it becomes a BPR in F's direction (both F and G marked used). A bullish BPR is removed when c < bottom, a bearish one when c > top. F is then stored. Source: ICT balanced price range.

### breaker — Breaker blocks (len 5; approximation)
Pivots (len, len); a newly confirmed pivot replaces the last swing high SH (or low SL) and is unused. Per bar: (1) breakers are removed when c < bottom (bullish) / c > top (bearish); (2) a bullish order block whose close falls below its low becomes a bearish breaker [its low, its high] (be); a bearish order block closed above its high becomes a bullish breaker (bu); (3) break of structure: if SH is unused and c > SH → SH used, bullish order block = high/low of the last down candle (c < o) searching from i−1 back to SH.bar − len; else if SL unused and c < SL → bearish order block from the last up candle. This is an approximation of ICT's breaker (the failed order block of a structure break), from confirmed swings only.

### sdzone — Supply and demand zones (mult 1.5, basen 3; approximation)
Leg-out candle i: range ≥ mult·atr[i−1] (ATR 14), body ≥ half its range. Base = the consecutive candles just before it (newest first, at most basen, at least 1) whose body ≤ half their range. Bullish leg-out → demand zone: proximal = highest body top (max(o, c)) of the base, distal = lowest low of the base; kept only if c[i] > proximal (dz = 1). Bearish → supply: proximal = lowest body bottom, distal = highest high; kept if c[i] < proximal (sz = 1). A zone is removed when a close is beyond its distal line (demand c < distal, supply c > distal). Keys dp/dd (demand proximal/distal), sp/sd (supply). Approximation of Sam Seiden's "rally/drop–base–rally/drop" zones (Online Trading Academy); the thresholds are this implementation's.

### npoc — Naked points of control (rows 24)
Periods: UTC day on intraday bars, month on daily and longer bars. When a period ends, its POC: range lo..hi of the period, rows equal bins; each bar's volume is spread over the bins in proportion to the overlap of [l, h] with the bin (a bar with h = l puts all its volume in its bin); POC = centre of the fullest bin (lowest bin on ties); no POC if the period's volume is 0 (if hi = lo the POC is lo). The POC joins the naked list (200 kept). On every bar, a naked POC with l ≤ POC ≤ h is removed (also on the first bar of the next period). up = the nearest naked POC above the close, dn = the nearest below. Source: Market Profile / volume profile "naked" (untested) POC.

## Chart patterns (from the swing list)

### dbltop — Double top and bottom (len 5, eqatr 0.5)
On a changed swing list with ≥ 3 swings (a, m, b = last three) and atr defined: if |b − a| ≤ eqatr·atr[i]: b a high → pending top (neckline = m, invalid above max(a, b)); b a low → pending bottom (neckline = m, invalid below min(a, b)); otherwise nothing pending (any change clears the old pattern first). Each bar with a pattern pending: top: c < neckline → sell (nl drawn on that bar), pattern ends; else c > invalid → ends; else nl = neckline. Bottom mirrored (buy on c > neckline). Source: classic chart pattern (Edwards & Magee; Bulkowski).

### hns — Head and shoulders (len 5)
On a changed swing list with ≥ 5 swings LS, N1, H, N2, RS: top if RS is a high, H > LS, H > RS, min(LS, RS) > max(N1, N2) and |LS − RS| ≤ 0.5·(H − max(N1, N2)); inverse if RS is a low with the mirrored rules (|LS − RS| ≤ 0.5·(min(N1, N2) − H)). Neckline through (N1.bar, N1) and (N2.bar, N2), extended. Top: c < neckline → sell, ends; c > H → ends; else nl drawn. Inverse mirrored (buy). nl is guarded. Source: classic chart pattern (Edwards & Magee).

### tri — Triangles, wedges and rectangles (len 5, eqatr 0.5)
On a changed swing list with ≥ 4 swings and atr defined: the last four hold two highs H1, H2 and two lows L1, L2 (older first). tol = eqatr·atr[i], dh = H2 − H1, dl = L2 − L1, su/sl = the slopes per bar of the lines H1–H2 and L1–L2. Pattern if: ascending (|dh| ≤ tol, dl > tol), descending (dh < −tol, |dl| ≤ tol), symmetrical (dh < −tol, dl > tol), rising wedge (dh > tol, dl > tol, sl > su), falling wedge (dh < −tol, dl < −tol, sl > su), rectangle (|dh| ≤ tol, |dl| ≤ tol). Each bar while pending: up = H2 + su·(i − H2.bar), dn = L2 + sl·(i − L2.bar); if up ≤ dn the pattern ends (apex passed, nothing drawn); c > up → buy, ends; c < dn → sell, ends; tu/tl = up/dn (guarded), drawn on the signal bar too. Source: Edwards & Magee, *Technical Analysis of Stock Trends*.

### harm — Harmonic patterns (len 5, htol 0.1)
On a changed swing list with ≥ 5 swings X, A, B, C, D: XA = |A − X|, AB = |A − B|, BC = |C − B|, CD = |C − D|, AD = |A − D| (skip if XA, AB or BC is 0). A ratio r fits [a, b] when a·(1 − htol) ≤ r ≤ b·(1 + htol). Checked in order (first match): Gartley AB/XA 0.618, BC/AB 0.382–0.886, CD/BC 1.272–1.618, AD/XA 0.786; Bat 0.382–0.5, 0.382–0.886, 1.618–2.618, 0.886; Butterfly 0.786, 0.382–0.886, 1.618–2.24, 1.27–1.618; Crab 0.382–0.618, 0.382–0.886, 2.24–3.618, 1.618. The mark is placed on D's bar (5 bars before the confirmation bar, so rp = len = 5): bullish (D a low) keys gb, tb, fb, cb; bearish gs, ts, fs, cs. Source: Scott Carney, *Harmonic Trading* (ratios); Gartley 1935.
