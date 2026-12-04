# spec27 — batch 27 (7 indicators): TradingView built-ins / Pine ta.* functions and open-source scripts of TradingView authors

Source of the batch: TradingView's built-in indicators and Pine `ta.*` functions not yet on the page, plus open-source
scripts of TradingView authors not used in round 1, written only from their published logic (tradingview.com was not
opened). Most built-ins are already on the page; three more that were written here (Williams Variable A/D = `ta.wvad`,
Auto Pitchfork, the On Neck candle) were dropped because batches 26, 25 and 24 list the same concepts.

Conventions as in spec01.md: `ema/rma/sma/wma/highest/lowest/tr/sum` are the ind.js library functions (ema/rma seeded with
the SMA of the first n defined values; tr[0] = h−l). "cross up(a,b)" = a[i] > b[i] and a[i−1] <= b[i−1]. A signal array
holds 1 on firing bars and NaN elsewhere. `trail(dir, x)`: key `up` = x where dir > 0, key `dn` = x where dir <= 0.

### leledc — Leledc Exhaustion Bar [glaz]
Source: glaz's open-source TradingView script (a port of the MT4 "Leledc exhaustion bar"). For each of two settings sets —
major (lemajq 6, lemajl 30) and minor (leminq 5, leminl 5) — a separate state machine with counters b = s = 0:
for i >= 4: if c[i] > c[i−4] → b += 1; if c[i] < c[i−4] → s += 1 (both tests use the same bar, before any reset);
then if b > quality and c[i] < o[i] and h[i] >= highest(h, len)[i] → b = 0 and a bearish exhaustion fires;
if s > quality and c[i] > o[i] and l[i] <= lowest(l, len)[i] → s = 0 and a bullish exhaustion fires.
The counters are never reset otherwise. Keys: `sell`/`buy` = major bearish/bullish, `msell`/`mbuy` = minor ones (glaz shows
the major ones by default; the minor set is drawn here as small x marks).

### lrsife — RSI in Laguerre Time, self-adjusting with Fractal Energy [Mobius]
Source: Mobius (thinkScript Lounge, "RSI in Laguerre Time Self Adjusting With Fractal Energy", V03.06.15.2016, the version with
the Gaussian pre-filter), ported to TradingView by several authors. Defaults fen (nFE) 13, fegl (Glength) 13, febd (betaDev) 8.
1. Gaussian 4-pole filter applied separately to open, high, low, close: w = 2π/fegl; β = (1 − cos w) / (1.414^(2/febd) − 1);
   α = −β + sqrt(β² + 2β); G[i] = α⁴x[i] + 4(1−α)G[i−1] − 6(1−α)²G[i−2] + 4(1−α)³G[i−3] − (1−α)⁴G[i−4].
   Start-up (only difference from the thinkScript, whose recursion starts from 0 and needs ~100 bars to settle): G[i] = x[i]
   for i < 4. → Go, Gh, Gl, Gc.
2. For i >= 1: tr'[i] = max(Gh[i], Gc[i−1]) − min(Gl[i], Gc[i−1]).
3. Fractal energy (the Laguerre gamma), for i >= fen: γ = ln( Σ_{k=0}^{fen−1} tr'[i−k] / (max Gh[i−fen+1..i] − min Gl[i−fen+1..i]) ) / ln(fen);
   undefined (NaN, state kept) when the sum is 0 or the range is <= 1e−6·|max Gh| (a flat stretch: the decaying filter leaves only rounding noise there). Key `fe` = γ.
4. Bar price: o' = (Go[i] + Gc[i−1])/2, h' = max(Gh[i], Gc[i−1]), l' = min(Gl[i], Gc[i−1]), c' = (o' + h' + l' + Gc[i]) / 4.
5. Laguerre with that γ (previous values L0..L3 seeded with c' on the first defined bar):
   L0 = (1−γ)c' + γL0p; L1 = −γL0 + L0p + γL1p; L2 = −γL1 + L1p + γL2p; L3 = −γL2 + L2p + γL3p.
6. CU = Σ of the positive differences among (L0−L1, L1−L2, L2−L3) (a difference >= 0 counts to CU), CD = Σ of the magnitudes of
   the negative ones; key `rsi` = CU/(CU+CD), 0 when both are 0 (Mobius' rule).
Levels 0.8 / 0.2 (RSI) and 0.618 / 0.382 (FE: high = consolidation, low = trend).

### mobst — SuperTrend [Mobius]
Source: Mobius' thinkScript SuperTrend (chat-room request, V03.10.2015), ported to TradingView. Defaults atr (nATR) 4, mult 1.
A = Hull average of the true range: wma(2·wma(TR, floor(atr/2)) − wma(TR, atr), round(sqrt(atr))).
UP = hl2 + mult·A, DN = hl2 − mult·A. ST[i] = c[i] < ST[i−1] ? UP : DN, with ST before the first defined bar = 0 (so the first
value is DN). No ratchet: each bar takes the fresh band. dir = c < ST ? −1 : +1; keys up/dn = trail(dir, ST).
buy: c[i] > ST[i] and c[i−1] <= ST[i−1]; sell: c[i] < ST[i] and c[i−1] >= ST[i−1].

### bankerff — Banker Fund Flow Trend Oscillator [blackcat1402]
Source: blackcat1402's open-source TradingView script (a port of a Chinese TDX formula). Fixed constants in the original,
exposed here as len 27, long 34, ema 13.
- raw = (c − lowest(l, len)) / (highest(h, len) − lowest(l, len)) · 100 (NaN when the range is 0).
- xsa(x, N, M) — TDX SMA as blackcat writes it: running sum S[i] = nz(S[i−1]) − nz(x[i−N]) + x[i] (NaN when x[i] is NaN);
  ma[i] = S[i]/N if x[i−N] exists (else NaN); out[i] = out[i−1] defined ? (x[i]·M + out[i−1]·(N−M))/N : ma[i].
- ft = (3·xsa(raw,5,1) − 2·xsa(xsa(raw,5,1),3,1) − 50)·1.032 + 50 (key `ft`, the fund-flow trend).
- typ = (2c + h + l + o)/5; bbl = ema((typ − lowest(l, long)) / (highest(h, long) − lowest(l, long)) · 100, ema) (key `bbl`, the
  bull-bear line; NaN inputs where the range is 0 are skipped by the EMA).
- buy ("banker entry", yellow in the original) = cross up(ft, bbl) and bbl < 25. Levels 90, 80, 20, 10 as in the original.
(The original's candle colours — ft above/below bbl, ft dropping 5% — are states, not drawn here.)

### bwdivbar — Bill Williams Divergent Bar
Source: Bill Williams, Trading Chaos (2nd ed.) — the "bullish/bearish divergent bar" (first Wiseman signal), as many open-source
TradingView scripts implement it. Alligator (hl2 median price, SMMA = rma): jaw = rma(hl2,13) shifted 8 bars, teeth =
rma(hl2,8) shifted 5, lips = rma(hl2,5) shifted 3 (value at i is the average at i−shift, so nothing looks ahead).
bull: l[i] < l[i−1] and c[i] > (h[i]+l[i])/2 and h[i] < min(jaw, teeth, lips);
bear: h[i] > h[i−1] and c[i] < (h[i]+l[i])/2 and l[i] > max(jaw, teeth, lips).
(Choice made here where implementations differ: the whole bar must lie outside the Alligator's mouth; Williams' optional
"angulation" filter is not applied.)

### kcw — Keltner Channel Width
Source: Pine's ta.kcw (TradingView built-in function). basis = ema(c, len); r = ema(TR, len) (true range, TR[0] = h−l);
v = (upper − lower)/basis = 2·mult·r/basis (NaN if basis = 0). Defaults len 20, mult 2 (those of the Keltner Channels built-in).

### pctch — Percentile Channel
Source: Pine's ta.percentile_nearest_rank (TradingView built-in function) applied to the close. For the last len closes sorted
ascending (s[1..len]): P(p) = s[k] with k = ceil(p·len) clamped to 1..len (a 1e−9 tolerance absorbs float noise).
hi = P(ph), mid = P(0.5), lo = P(1 − ph). Defaults len 50, ph 0.9.
