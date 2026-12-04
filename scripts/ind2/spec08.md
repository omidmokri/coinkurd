# spec08 — batch 08: moving averages and smoothing filters (21 indicators)

Conventions: i = bar index, n = bar count, x = close. `sma/ema/wma/stdev/tema/sum/highest/lowest` are the ind.js library
functions (TradingView-compatible: ema seeded with the SMA of the first len values, NaN before; wma linear weights
1..len with the newest = len; stdev population; tema = 3e1-3e2+e3 of chained emas). `es(x, a)` = exponential smoothing
seeded with the first value: es[0]=x[0], es[i]=es[i-1]+a(x[i]-es[i-1]). `fir(x, w)` = Σ w_k x[i-m+1+k] / Σ w_k over the
last m bars (w_0 the oldest), NaN until m bars exist. "trail(dir, v)": key `up` = v where dir>0, `dn` = v elsewhere.
All lines are on the price. This theme could not honestly give 50: most classic and adaptive averages are already on
the page (see existing.txt), the Ehlers filters belong to batch 09, volume-weighted ones to batch 11 and the MA scripts
of LazyBear, Kivanc/everget, alexgrover, loxx, DonovanWall, LuxAlgo … to batches 14–16. 21 real ones are delivered.

### dinapoli
Joe DiNapoli's displaced moving averages (Trading with DiNapoli Levels): d1 = sma(x, l1=3) shifted 3 bars forward
(d1[i] = sma3[i-3]), d2 = sma(x, l2=7) shifted 5 (d2[i] = sma7[i-5]), d3 = sma(x, l3=25) shifted 5. The shifts are fixed
as published (3x3, 7x5, 25x5); a forward shift uses only past bars, so nothing repaints. Keys d1, d2, d3.
Source: Joe DiNapoli, "Trading with DiNapoli Levels" (1998).

### thma
Triple Hull MA, the "Thma" mode of the open-source Hull Suite (InSilico): r = 3·wma(x, floor(len/3)) − wma(x, floor(len/2))
− wma(x, len); thma = wma(r, len). len = 27 (the Hull Suite passes half its 55 length to this mode). dir = +1 if
thma[i] >= thma[i-2] (or fewer than 2 earlier values), else −1 (Hull Suite colours by the value 2 bars back). Keys up/dn = trail.
Source: Hull Suite by InSilico (TradingView, open source).

### holtlin
Holt's linear trend method with Gardner's damping φ: L[0]=x[0], T[0]=0; for i>=1: L = α x + (1−α)(L₋₁ + φT₋₁);
T = β(L − L₋₁) + (1−β)φT₋₁. α=holta 0.2, β=holtb 0.1, φ=holtphi 1 (plain Holt; <1 damps the trend). Keys v = L
(smoothed level), f = L + φT (forecast of the next bar). Source: C. C. Holt (1957); E. S. Gardner & McKenzie (1985) for φ.

### polyreg
End point of the least-squares polynomial of degree pdeg (2 quadratic, default; 3 cubic) fitted to the last len=20 closes
against the bar position. Because the grid is fixed, the end point is a fixed linear combination: weights w = row 0 of
(XᵀX)⁻¹Xᵀ with X_kj = t_k^j, t_k = (k−(len−1))/len (newest bar at t=0), applied with fir (the weights sum to 1).
Degree 1 would be the LSMA (already on the page), so pdeg is limited to 2–3. Source: classic polynomial least squares
(the causal end-point form of a Savitzky–Golay fit).

### corrma
A. Uhl's Corrected Average: s = sma(x, len=35), v1 = stdev(x, len)²; first value CA = s; then v2 = (CA₋₁ − s)²,
k = 0 if v2 < v1 or v2 = 0, else 1 − v1/v2; CA = CA₋₁ + k (s − CA₋₁). Key v. Source: Andreas Uhl, "Der Corrected Average".

### ma4918
R. C. Allen's 4-9-18 method: m1 = sma(x,4), m2 = sma(x,9), m3 = sma(x,18). state s = +1 if m1>m2>m3, −1 if m1<m2<m3,
else 0. buy = 1 on a bar where s turns +1 from anything else; sell where it turns −1 (not on the first bar with all three
defined). This is the fully confirmed form of Allen's rules (the 4 above the 9 and 18, then the 9 above the 18).
Keys m1, m2, m3, buy, sell. Source: R. C. Allen, "How to Use the 4-Day, 9-Day and 18-Day Moving Averages" (1972).

### vamad
Volatility Adjusted Moving Average [Duyck]: mid = ema(x, len=55); dev = x − mid; vama = mid + (highest(dev, pd=200) +
lowest(dev, pd))/2. Key v. UNSURE: written from the script's documented logic as remembered (mid plus the average of
the highest and lowest deviation over the look-back); defaults 55/200 as remembered. Source: Duyck (TradingView, open source).

### ahrens
Richard Ahrens' MA: internal ma[i] = x[i] for i < len; for i >= len: ma[i] = ma[i-1] + (x[i] − (ma[i-1] + ma[i-len])/2)/len.
Output from i = len (NaN before). len = 9. Source: R. D. Ahrens, "Build a Better Moving Average", TASC Oct 2013.

### hwma
pandas-ta "Holt-Winter Moving Average": F₋₁ = x[0], V₋₁ = A₋₁ = 0; each bar: F = (1−na)(F₋₁+V₋₁+½A₋₁) + na·x;
V = (1−nb)(V₋₁+A₋₁) + nb(F−F₋₁); A = (1−nc)A₋₁ + nc(V−V₋₁); output F + V + ½A. na=hwna 0.2, nb=hwnb 0.1, nc=hwnc 0.1.
Key v. Source: pandas-ta (K. Johnson) hwma, after Holt-Winters smoothing.

### brownes
Brown's exponential smoothing forecast, α = 2/(len+1), len=20. s1 = es(x,α), s2 = es(s1,α), s3 = es(s2,α).
Order brord = 2 (linear): a = 2s1 − s2, b = α/(1−α)(s1 − s2), v = a + b. Order 3 (quadratic): a = 3s1 − 3s2 + s3,
b = α/(2(1−α)²)·((6−5α)s1 − (10−8α)s2 + (4−3α)s3), c = α²/(1−α)²·(s1 − 2s2 + s3), v = a + b + c/2.
v is the one-bar-ahead forecast; the first len bars are NaN (seeding). Source: R. G. Brown, "Smoothing, Forecasting and
Prediction of Discrete Time Series" (1963).

### mcnema
Dennis McNicholl's zero-lag EMA: α = 2/(len+1), e1 = ema(x,len), e2 = ema(e1,len); v = ((2−α)e1 − e2)/(1−α). len = 20.
Source: D. McNicholl, "Better Bollinger Bands", TASC Oct 1998.

### gdema
Tim Tillson's Generalized DEMA: e1 = ema(x,len), e2 = ema(e1,len); v = (1+t3vf)e1 − t3vf·e2. len = 20, t3vf = 0.7
(0 gives the EMA, 1 the DEMA). Source: T. Tillson, "Smoothing Techniques for More Accurate Signals", TASC Jan 1998.

### zltema
Sylvain Vervoort's zero-lagging TEMA: t1 = tema(x,len), t2 = tema(t1,len); v = t1 + (t1 − t2). len = 20.
Source: S. Vervoort, TASC (heikin-ashi / zero-lagging TEMA articles, 2008).

### fwma
pandas-ta Fibonacci's weighted MA: weights 1,1,2,3,5,… (len values, len=10), the largest on the newest bar; fir.
Source: pandas-ta fwma.

### slomnma
Jim Sloman's Natural Moving Average: d[i] = |ln x[i] − ln x[i-1]|; for i >= len (len=40):
num = Σ_{k=0}^{len−1} d[i−k](√(k+1) − √k), den = Σ d[i−k]; r = num/den (0 if den = 0);
nma = nma₋₁ + r (x − nma₋₁), first value nma = x[len]. Key v. UNSURE: written from the widely circulated form of
Sloman's NMA (Ocean Theory); the original book was not available. Source: Jim Sloman, Ocean Theory.

### pwma
pandas-ta Pascal's weighted MA: weights = row len−1 of Pascal's triangle, C(len−1, k), k = 0..len−1 (len=10); fir.
Source: pandas-ta pwma.

### hwseas
Holt-Winters additive seasonal smoothing, season m = hwm 7. Init: L = mean(x[0..m−1]), T = 0, S[j] = x[j] − L (j < m);
output at bar m−1: v = L, f = L + S[0]. For i >= m: L = α(x − S[i−m]) + (1−α)(L₋₁ + T₋₁); T = β(L − L₋₁) + (1−β)T₋₁;
S[i] = γ(x − L) + (1−γ)S[i−m]. Keys v = L (de-seasoned level), f = L + T + S[i−m+1] (forecast of the next bar).
α=holta 0.2, β=holtb 0.05, γ=hwg 0.1. Source: P. R. Winters (1960), C. C. Holt (1957).

### harmma
Harmonic mean: v = len / Σ_{k<len} 1/x[i−k] (len=20; a non-positive close makes the window NaN). Source: classic statistics.

### triggma
Trigg & Leach adaptive-response-rate smoothing: F = x[0]; E = M = 0; for i >= 1: e = x − F₋₁; E = β e + (1−β)E₋₁;
M = β|e| + (1−β)M₋₁; α = |E/M| (β if M = 0); F = F₋₁ + α e. β = trigb 0.2. Key v = F. Source: D. W. Trigg & A. G. Leach,
"Exponential smoothing with an adaptive response rate", Operational Research Quarterly (1967).

### trimma
Trimmed mean: sort the last len=20 closes, drop t = floor(len·trimp/100) from each end (trimp = 20; t is reduced so at
least one value stays), average the rest. Source: classic robust statistics (Tukey).

### spencer
Spencer's 15-point formula applied to the last 15 closes (oldest→newest) with weights
[−3,−6,−5,3,21,46,67,74,67,46,21,3,−5,−6,−3]/320; the value is plotted on the newest bar (a causal filter, 7-bar lag).
Source: J. Spencer (1904), actuarial graduation formula.
