# spec07 — batch 07: candlestick patterns and price-action bar types (20 indicators)

Conventions. Bars o,h,l,c; i is the current bar. Every output is a shape array: 1 on the bar where the pattern fires, NaN elsewhere. Bull keys are drawn below the bar, bear keys above. No settings unless listed.

Candle geometry (TA-Lib): top=max(o,c), bot=min(o,c), RB=top−bot, HL=h−l, US=h−top, LS=bot−l, col=+1 if c>=o else −1 (white/black).
TA-Lib default candle settings, `X(j)` = factor × (sum of the measure over the `per` bars j−per … j−1) / per, divided by 2 for the "both shadows" measure (US+LS); per 0 means the measure of bar j itself; NaN while j<per (comparisons with NaN are false):
| setting | measure | per | factor | used as |
|---|---|---|---|---|
| BodyLong | RB | 10 | 1.0 | RB > X |
| BodyShort | RB | 10 | 1.0 | RB < X |
| BodyDoji | HL | 10 | 0.1 | RB <= X |
| ShadowLong | RB | 0 | 1.0 | shadow > X |
| ShadowVeryLong | RB | 0 | 2.0 | shadow > X |
| ShadowShort | US+LS (÷2) | 10 | 1.0 | shadow < X |
| ShadowVeryShort | HL | 10 | 0.1 | shadow < X |
| Near | HL | 5 | 0.2 | |
| Far | HL | 5 | 0.6 | |
| Equal | HL | 5 | 0.05 | |

24/7 adaptation (crypto never gaps: each bar opens at the last close). A TA-Lib real-body gap up `min(o,c)[a] > max(o,c)[b]` is read as `gu(a,b): bot[a] >= top[b] − Equal(b)`; gap down `gd(a,b): top[a] <= bot[b] + Equal(b)` (the bodies do not overlap by more than TA-Lib's Equal tolerance). Patterns whose whole meaning is an opening gap cannot form on 24/7 data and were left out (see the end).

### dojistar
Doji Star (Nison; TA-Lib CDLDOJISTAR). RB[i−1] > BodyLong(i−1) and RB[i] <= BodyDoji(i). bear: col[i−1]=+1 and gu(i,i−1); bull: col[i−1]=−1 and gd(i,i−1).

### tristar
Tri-Star (Nison; TA-Lib CDLTRISTAR). d=BodyDoji(i−2); RB[i−2], RB[i−1], RB[i] all <= d. bear: gu(i−1,i−2) and top[i] < top[i−1]; else bull: gd(i−1,i−2) and bot[i] > bot[i−1].

### advblock
Advance Block (Nison; TA-Lib CDLADVANCEBLOCK) → key `adv` (bearish warning). Three white candles, c[i]>c[i−1]>c[i−2]; o[i−1]>o[i−2] and o[i−1] <= c[i−2]+Near(i−2); o[i]>o[i−1] and o[i] <= c[i−1]+Near(i−1); RB[i−2] > BodyLong(i−2); US[i−2] < ShadowShort(i−2); weakening W(US): (RB[i−1] < RB[i−2]−Far(i−2) and RB[i] < RB[i−1]+Near(i−1)) or RB[i] < RB[i−1]−Far(i−1) or (RB[i]<RB[i−1] and RB[i−1]<RB[i−2] and (US[i] > ShadowShort(i) or US[i−1] > ShadowShort(i−1))) or (RB[i]<RB[i−1] and US[i] > ShadowLong(i)).
Descent Block (Bulkowski's mirror) → key `desc` (bullish warning): three black candles, c[i]<c[i−1]<c[i−2]; o[i−1]<o[i−2] and o[i−1] >= c[i−2]−Near(i−2); o[i]<o[i−1] and o[i] >= c[i−1]−Near(i−1); RB[i−2] > BodyLong(i−2); LS[i−2] < ShadowShort(i−2); W(LS).

### stalled
Stalled Pattern / Deliberation (Nison; TA-Lib CDLSTALLEDPATTERN), key `bear`. Three white candles with c[i]>c[i−1]>c[i−2]; RB[i−2] > BodyLong(i−2); RB[i−1] > BodyLong(i−1); US[i−1] < ShadowVeryShort(i−1); o[i−1]>o[i−2] and o[i−1] <= c[i−2]+Near(i−2); RB[i] < BodyShort(i); o[i] >= c[i−1] − RB[i] − Near(i−1).

### xgap3m
Upside / Downside Gap Three Methods (Nison; TA-Lib CDLXSIDEGAP3METHODS). col[i−2]=col[i−1], col[i]=−col[i−1]; with e=Equal(i−1): bot[i−1]−e < o[i] < top[i−1]+e (opens in the 2nd body; ±e is the 24/7 adaptation of TA-Lib's strict "inside"); bot[i−2] < c[i] < top[i−2] (closes in the 1st body). bull (upside gap, continuation up): col[i−2]=+1 and gu(i−1,i−2); bear: col[i−2]=−1 and gd(i−1,i−2).

### clmaru
Closing Marubozu (Nison; TA-Lib CDLCLOSINGMARUBOZU). RB > BodyLong(i); bull: white and US < ShadowVeryShort(i); bear: black and LS < ShadowVeryShort(i).

### longline
Long Line (Morris; TA-Lib CDLLONGLINE). RB > BodyLong(i), US < ShadowShort(i), LS < ShadowShort(i); bull if white, bear if black.

### shortline
Short Line (Morris; TA-Lib CDLSHORTLINE). RB < BodyShort(i), US < ShadowShort(i), LS < ShadowShort(i); bull if white, bear if black.

### highwave
High-Wave (Nison; TA-Lib CDLHIGHWAVE). RB < BodyShort(i), US > 2·RB and LS > 2·RB (ShadowVeryLong). One key `v` (indecision, either colour).

### rickshaw
Rickshaw Man (Morris; TA-Lib CDLRICKSHAWMAN). RB <= BodyDoji(i), LS > RB, US > RB (ShadowLong), and with mid = l + HL/2: bot <= mid + Near(i) and top >= mid − Near(i). Key `v`.

### hikkmod
Modified Hikkake (TA-Lib CDLHIKKAKEMOD, after Dan Chesler). Pattern at i: h[i−2]<h[i−3], l[i−2]>l[i−3], h[i−1]<h[i−2], l[i−1]>l[i−2], and either (h[i]<h[i−1], l[i]<l[i−1], c[i−2] <= l[i−2]+Near(i−2)) → pending bull, or (h[i]>h[i−1], l[i]>l[i−1], c[i−2] >= h[i−2]−Near(i−2)) → pending bear; remember p=i. Otherwise (no new pattern on the bar), if i <= p+3: bull confirmation when c[i] > h[p−1], bear when c[i] < l[p−1]; the confirmation is marked (`bull`/`bear`) and the pending pattern is cleared. A new pattern replaces a pending one.

### newlines8
Eight New Price Lines (Nison). nlines=8 (3–20). Count of consecutive bars with h[i]>h[i−1] (reset to 0 otherwise); `top` (bear) on the bar where the count equals nlines. Same with l[i]<l[i−1] → `bot` (bull). Fires once per run.

### hatrend
Heikin-Ashi Trend Candles (Dan Valcu, TASC 2004). haC=(o+h+l+c)/4; haO[0]=(o[0]+c[0])/2, haO[i]=(haO[i−1]+haC[i−1])/2. Strong up: haC>haO and l>=haO (no lower HA shadow); strong down: haC<haO and h<=haO (no upper HA shadow). `bull` on the first strong-up bar after a bar that was not strong-up (i>=1); `bear` likewise.

### keyrev
Key Reversal Day (Schwager's reversal day). len=10 (2–100). bull: l[i] < min(l[i−len…i−1]) and c[i] > c[i−1]; bear: h[i] > max(h[i−len…i−1]) and c[i] < c[i−1].

### threebar
Three-Bar Reversal (classic price action). bull: c[i−2]<o[i−2], l[i−1]<l[i−2], l[i−1]<l[i], c[i]>o[i], c[i]>h[i−1]. bear: c[i−2]>o[i−2], h[i−1]>h[i−2], h[i−1]>h[i], c[i]<o[i], c[i]<l[i−1].

### hsmash
Hidden Smash Day (Larry Williams). pct=25 (5–45). Setup j=i−1 with range r=h[j]−l[j]>0: buy setup c[j] > c[j−1] and c[j]−l[j] <= pct%·r; sell setup c[j] < c[j−1] and h[j]−c[j] <= pct%·r. Marked on bar i: bull if h[i] > h[j], bear if l[i] < l[j].

### irb
Inventory Retracement Bar (Rob Hoffman). pct=45 (20–49), len=20. r=h−l>0, body RB < pct%·r; e=ema(c,len). bull: e[i] > e[i−1] and top < h − pct%·r (the top pct% of the bar is wick); bear: e[i] < e[i−1] and bot > l + pct%·r. Hoffman asks for a 20 EMA at ≥45°; a chart angle depends on scaling, so the EMA's direction stands in for it (approximation).

### iipat
ii / iii (Al Brooks). inside(a,b): h[a]<=h[b], l[a]>=l[b] and (h[a]<h[b] or l[a]>l[b]). ii at i: inside(i,i−1) and inside(i−1,i−2); if also inside(i−2,i−3) the bar gets `iii` instead of `ii`.

### ioi
ioi / oo (Al Brooks). outside(a,b): h[a]>=h[b], l[a]<=l[b] and (h[a]>h[b] or l[a]<l[b]). `ioi`: inside(i,i−1), outside(i−1,i−2), inside(i−2,i−3). `oo`: outside(i,i−1) and outside(i−1,i−2).

### rundays
Run Days (Jack Schwager, Technical Analysis). len=5 (2–20), rp 20 (drawn len bars after the bar). TH[j]=max(h[j],c[j−1]), TL[j]=min(l[j],c[j−1]). Up run day at j: TH[j] > max TH[j−len…j−1] and TL[j] < min TL[j+1…j+len] (key `up`); down run day: TL[j] < min TL[j−len…j−1] and TH[j] > max TH[j+1…j+len] (key `dn`). Only for j+len <= last bar.

## Left out
Built by batch 18 at the same time (left to it so nothing is built twice): Williams' smash day (naked close, `wsmash`), Bill Williams' divergent bar (`bwdiv`), Crabel's ID/NR4 (`idnr4`), DeMark's TD Differential (`tddiff`).
Already on the page: engulfing, hammer/hanging man, shooting star/inverted hammer, doji, dragonfly/gravestone, morning/evening star (and the doji-star form, which `ababy` is on 24/7 data), three white soldiers/black crows, harami, harami cross, piercing/dark cloud, marubozu, tweezers, inside/outside bar, pin bar, NR7 (NR4 is the same with len 4), three line strike, hikkake, three inside/outside, spinning top, rising/falling three methods, abandoned baby, kicking, belt hold, tasuki gap, wide range bar, swing failure, gaps; takuri differs from dragonfly only by a threshold; TA-Lib's long-legged doji (doji with any shadow longer than its body) is the plain doji.
Cannot form on 24/7 data (the open is always the previous close, never outside the previous range): two crows, upside gap two crows, separating lines, counterattack/meeting lines, in-neck, on-neck, thrusting, gap side-by-side white lines, mat hold, ladder bottom, stick sandwich, homing pigeon, matching low, unique three river, concealing baby swallow, breakaway, identical three crows (reduces to three black crows), island reversal, Williams' Oops, Crabel's hook, TD Clop/Open, TD Camouflage and TD Clopwin (tested: they fire only on tick noise), three stars in the south (0 times in 342,000 bars of 20 coins).
