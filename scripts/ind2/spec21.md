# spec21 — batch 21 (13 indicators): Technical Analysis of Stocks & Commodities (1990-2004), price-target, reverse-engineered and candle-balance studies

Conventions. `sma/ema/rma/stdev/highest/lowest/linreg/sum/tr` are the library functions of ind.js (ema/rma seeded with the SMA of
the first n defined values; stdev population; tr[0] = h − l; windows containing NaN give NaN). "cross up(a,b)" = a[i] > b[i] and
a[i−1] ≤ b[i−1]. A signal array holds 1 on firing bars, NaN otherwise. Every value at bar i uses bars 0..i only. All authors'
work appeared in TASC (articles or Traders' Tips); John Ehlers' work is left out.

### bogiepx — MA Crossover Target Price (BogiePX)
x = fast (10), y = slow (20); NaN everywhere if x = y. Sx = sum(c, x−1), Sy = sum(c, y−1) (the last x−1 / y−1 closes, current
bar included). P = (y·Sx − x·Sy)/(x − y) is the next close at which sma(c,x) and sma(c,y) become equal. Key `pct` =
100·(P − c)/c (NaN when c ≤ 0). Pane, level 0. Bounds fast [2,200], slow [3,400]. Shown as % distance because P can lie far
from price (or below zero). Source: Benjamin Cotton, "BogiePX", TASC Nov 1999 (Traders' Tips Feb 2000).

### bbtarget — Bollinger Band Target Price
m = len − 1 (len 20), k = mult (2). m′ = sma(c, m), s′ = stdev(c, m) (population, last m closes incl. current). If m − k² ≤ 0
everything is NaN. f = sqrt(len/(m − k²)). `up` = m′ + k·s′·f, `dn` = m′ − k·s′·f: the next close that would land exactly on the
upper / lower Bollinger Band (len, k) that includes it. (Closed form of: P − mean_len = ±k·stdev_len with P as the len-th value.)
On price. Bounds len [10,300], mult [0.5,3] float. Source: Benjamin Cotton, Bollinger-band "Bogie" target, TASC Traders' Tips Jul 2000.

### revrsi — Reverse Engineering RSI
n = rsi (14). u = max(Δc, 0), d = max(−Δc, 0) (Δc NaN on bar 0); AUC = rma(u, n), ADC = rma(d, n). For a level V:
x = (n−1)·(ADC·V/(100−V) − AUC); price = c + x if x ≥ 0, else c + x·(100−V)/V; NaN if price ≤ 0 or |price − c| > c/2 (a
move of more than 50% in one bar is treated as out of reach; keeps the line near price after violent runs). Keys `up` (V = hi, 70),
`mid` (V = 50), `dn` (V = lo, 30): the next close that would put Wilder's RSI(n) exactly at V. On price. Bounds rsi [2,100],
hi [51,95], lo [5,49]. Source: Giorgos Siligardos, "Reverse Engineering RSI", TASC June 2003.

### ics — Index of Chart Sentiment
Per bar: Body = |o − c|; Lshd = c ≥ o ? o − l : c − l; Ushd = c ≥ o ? h − c : h − o. For each of the three series X with
len (55): Tbot = sma(X,len) − stdev(X,len)/2, Ttop = sma(X,len) + stdev(X,len)/2. Candle weight W =
 (c = o): Ushd ≥ Lshd ? 64 : −64; (c ≠ o): sgn·(Body ≤ TbotB ? 80 : Body ≤ TtopB ? 96 : 112), sgn = c > o ? 1 : −1;
 plus (c ≥ o ? −4 : 4)·(Lshd = 0 ? 3 : 0 < Lshd < TbotL ? 2 : TbotL < Lshd ≤ TtopL ? 1 : 0);
 plus (c ≥ o ? 1 : −1)·(0 < Ushd ≤ TbotU ? 4 : TbotU < Ushd ≤ TtopU ? 8 : Ushd > TtopU ? 12 : 0).
Key `ics` = sma(sma(W, ma), ma) (ma 24). Pane, level 0. Bounds len [10,300], ma [2,100]. The original's channel drawn from the
last bar's values is left out (it repaints). Source: Viktor Likhovidov, "Index of Chart Sentiment", TASC Sept 2003 (AmiBroker listing).

### bbbal — Bull and Bear Balance
p = previous close (bar 0 NaN). Bull power BU and bear power BE per bar, M = max:
c<o: p<o → BU = M(h−p, c−l), BE = h−l; p≥o → BU = M(h−o, c−l), BE = M(p−o, h−l).
c>o: p>o → BU = h−l, BE = M(p−l, h−c); p≤o → BU = M(o−p, h−l), BE = M(o−l, h−c).
c=o and h−c > c−l: p<o → BU = M(h−p, c−l), BE = h−l; p≥o → BU = h−o, BE = M(p−o, h−l).
c=o and h−c < c−l: p>o → BU = h−l, BE = M(p−l, h−c); p≤o → BU = M(o−p, h−l), BE = o−l.
c=o, equal shadows: p>o → BU = M(h−o, c−l), BE = M(p−o, h−l); p<o → BU = M(o−p, h−l), BE = M(o−l, h−c); p=o → both h−l.
Key `bbb` = sma(ema(BU, ema) − ema(BE, ema), ma) (ema 20, ma 30). `buy` at i ≥ 2 when bbb[i] > bbb[i−1], not (bbb[i−1] >
bbb[i−2]) with bbb[i−2] defined, and bbb[i] < 0 (turns up below zero); `sell` mirrored (turns down, bbb[i] > 0). Pane, level 0.
Bounds ema [2,200], ma [1,200]. Source: Vadim Gimelfarb, "Bull And Bear Balance Indicator", TASC Oct 2003 (smoothing as in
the AmiBroker Traders' Tip; signals from the Wealth-Lab tip).

### trsv — True Range Specified Volume
Key `v` = vol / tr (NaN when tr = 0). `spike` when v[i] > mult·v[i−1] (mult 1.5) and v[i−1] > 0. Pane, histogram. Bounds mult
[1,10] float. Source: Vadim Gimelfarb, "True Range Specified Volume", TASC Nov 2004. The article's buy/sell direction for a spike
(from the bar's bull and bear power) is not reproduced; the mark only flags the volume surge.

### landry220 — 2/20-Day EMA Breakout
e = ema(c, ema) (20). Position state starts flat. For i ≥ 2 with e[i], e[i−1], e[i−2] defined, in this order:
long → `ex` and flat when l[i] ≤ e[i]; short → `ex` and flat when h[i] ≥ e[i] (no new entry on that bar);
flat → `buy` (go long) when l[i−1] > e[i−1], l[i−2] > e[i−2] and h[i] > max(h[i−1], h[i−2]);
else `sell` (go short) when h[i−1] < e[i−1], h[i−2] < e[i−2] and l[i] < min(l[i−1], l[i−2]).
Keys e (on price), buy, sell, ex. Bounds ema [2,200]. Source: David Landry, "The 2/20-Day EMA Breakout System", TASC Dec 1996.

### brkrange — Breakout Range
k = brklb (4). hh[i] = highest(h, k) at i−1 (the k bars before i). ev[i] = h[i] > hh[i]. bs = number of bars from the last
earlier ev to bar i−1 (i − 1 − j for the latest j < i with ev[j]; none → −1). Key `v` = ev[i] and bs ≥ k ? bs : 0 (defined where
hh is). `brk` when v > 0. Pane, histogram. Bounds brklb [2,100]. Source: Mark Vakkur, "Breakout Range", TASC Aug 2000.

### tfssys — TFS Trend Following System
tether = (highest(h, len) + lowest(l, len))/2 (len 50). sv = c>o ? v : c<o ? −v : 0; vo = sma(sv, tfsvol) (7).
mbo = sma(c, fast) − sma(c, slow) (25, 200). `buy` when cross up(c, tether) and vo > 0 and mbo[i] > mbo[i−1]; `sell` (exit mark)
when c crosses below tether (c[i] < t[i] and c[i−1] ≥ t[i−1]). Keys tether (on price), buy, sell. Bounds len [2,300],
tfsvol [1,100], fast [2,200], slow [3,400]. Source: Bryan Strain, "TFS: Trend Following System", TASC June 2000.

### cringdev — Deviation Oscillator
pd = c − ema(c, len) (40); H = highest(pd, 2·len), L = lowest(pd, 2·len); key `osc` = (pd − L)·200/(H − L) − 100 (NaN if H = L).
Pane, levels −100, 0, 100. Bounds len [2,250]. Source: William Cringan, "Zigzag Targets" deviation oscillator, TASC Feb 2003.

### hadiff — Heikin-Ashi haDiffCO
haC = (o+h+l+c)/4; haO[0] = (o[0]+c[0])/2, haO[i] = (haO[i−1] + haC[i−1])/2. Key `d` = haC − haO (histogram), `s` = sma(d, ma)
(3). Pane, level 0. Bounds ma [1,50]. Source: Dan Valcu, "Using The Heikin-Ashi Technique", TASC Feb 2004.

### ie2 — IE/2 Moving Average
n = len (15). lr0 = linreg(c, n, 0), lr1 = linreg(c, n, 1), slope = lr0 − lr1. Key `ie` = (sma(c, n) + slope + lr0)/2
(the average of the integral of the regression slope, sma + slope, and the end-point MA). On price. Bounds len [3,300].
Source: Tim Tillson, "Smoothing Techniques For More Accurate Signals", TASC Jan 1998.

### armsvama — Volume-Adjusted Moving Average
av = sma(vol, vamavol) (50); I = inc·av[i] (inc 0.67). Walking back from j = i (at most 500 bars, j ≥ 0): w_j = vol_j / I
(w = 1 when I ≤ 0; stop with NaN if vol is not a number ≥ 0). Accumulate cw and S = Σ c_j·w_j until cw + w_j ≥ len (20): that
bar adds c_j·(len − cw) and the value is S/len. If len is not reached, NaN. Key `vama` on price. Bounds len [2,200], inc [0.05,5]
float, vamavol [5,500]. Source: Richard W. Arms Jr., "Volume-Adjusted Moving Averages", TASC Mar 1990. Note: the original takes
the increment from the whole chart's average volume (which would repaint); here it is the trailing vamavol-bar average.
