# spec19 — batch 19: statistics and quant measures (49 indicators)

Conventions. `r` = log return ln(c[i]/c[i−1]) (NaN at bar 0 and where a close is not positive); `s` = simple return c[i]/c[i−1]−1. "Window" = the last `len` values ending at the current bar; a bar gets a value only when every value in its window is defined (so a series of returns is first defined at bar `len`). Moments, variances and standard deviations are population ones (÷n). `quantile(p)` of a window = linear interpolation between order statistics at position p·(n−1) of the sorted window (NumPy's default `linear`). `median` = quantile(0.5). `ppy` (bars per year) = 365·86400 / bar spacing, the bar spacing being `barSec` of ind.js (median gap of the first 60 bars); a 365-day year because crypto trades every day. OLS on time uses x = 0..n−1 (oldest first). Any division by zero, a non-positive variance or a non-finite result gives NaN (never Infinity). Every output key is a pane line unless marked hist/dots; signals hold 1 on firing bars, NaN elsewhere. Nothing repaints: each value uses bars 0..i only.

## Distribution of returns

### zscoreret
z = (r − sma(r,len)) / stdev(r,len) (ind.js sma/stdev, population). len=50. Key v (hist). Levels ±2.
Source: classic standard score applied to returns.

### kurtosis
Window of len=30 log returns: excess kurtosis m4/m2² − 3 (population central moments). Key v. Level 0.
Source: classic (Pearson's moment kurtosis).

### jarquebera
Window of len=100 log returns: S = m3/m2^1.5, K = m4/m2²; JB = n/6·(S² + (K−3)²/4). Key v. Level 5.99 (χ²₂ at 95 %).
Source: C. Jarque & A. Bera (1980), "Efficient tests for normality, homoscedasticity and serial independence".

### tukeyfence
Window of len=100 log returns (current one included): Q1 = quantile(0.25), Q3 = quantile(0.75), IQR = Q3−Q1. Keys (all in %, ×100): v = r (hist), up = Q3 + mult·IQR, lo = Q1 − mult·IQR, ext = v where r > upper fence or r < lower fence (dots, sparse). mult=1.5.
Source: J. Tukey, Exploratory Data Analysis (1977), the 1.5·IQR fences.

### hilltail
Window of len=100 |log returns| sorted descending X(1) ≥ X(2) ≥ …; k = min(hillk, len−1), hillk=10. ξ = (1/k)·Σ_{j=1..k} ln(X(j)/X(k+1)) (needs X(k+1) > 0); tail index α = 1/ξ (ξ > 0). Key v. Levels 3, 2.
Source: B. Hill (1975), "A simple general approach to inference about the tail of a distribution".

## Dependence and randomness tests

### autocorr
Window of len=50 log returns, mean m: ρ_k = Σ_{t=k..n−1}(r_t−m)(r_{t−k}−m) / Σ_t (r_t−m)², k = min(acflag, len−2), acflag=1. Keys v = ρ_k (hist), up = +1.96/√len and dn = −1.96/√len (the white-noise 95 % band, drawn where v is defined). Range −1…1.
Source: the sample autocorrelation function of Box & Jenkins, Time Series Analysis (1970).

### ljungbox
Window of len=100 log returns, mean m, d = r−m: ρ_k as in autocorr for k = 1..h, h = min(lblags, len−2), lblags=10; Q = n(n+2)·Σ ρ_k²/(n−k). crit = the χ²_h 95 % point by the Wilson–Hilferty approximation h·(1 − 2/(9h) + 1.6448536·√(2/(9h)))³ (18.29 for h = 10; table 18.307). Keys v = Q, crit.
Source: G. Ljung & G. Box (1978), "On a measure of lack of fit in time series models".

### varratio
Window of len=100 log returns, mean μ, q = min(vrq, floor(len/2)), vrq=4. σ1² = Σ(r−μ)²/len; S_t = sum of q consecutive returns for each of the len−q+1 overlapping blocks in the window; σq² = mean of (S_t − qμ)²; VR = σq²/(q·σ1²). Key v. Level 1. (The plain overlapping estimator, without Lo–MacKinlay's small-sample bias factors.)
Source: A. Lo & C. MacKinlay (1988), "Stock market prices do not follow random walks".

### runstest
Window of the last len=50 price changes c[i]−c[i−1]; zero changes are dropped; n1 = ups, n2 = downs, n = n1+n2, R = number of runs (1 + sign changes in the remaining sequence). μ = 2n1n2/n + 1, σ² = 2n1n2(2n1n2−n)/(n²(n−1)); Z = (R−μ)/σ (needs n1, n2 > 0). Key v (hist). Levels ±1.96. Negative = moves cluster (trend), positive = they alternate.
Source: A. Wald & J. Wolfowitz (1940), the runs test.

### markovud
u_t = 1 if c_t > c_{t−1} else 0 (t ≥ 1). Over the len=100 transitions (u_{t−1} → u_t) for t = i−len+1..i (first at i = len+1): uu = 100·#(1→1)/#(prev 1), du = 100·#(0→1)/#(prev 0). Keys uu, du. Level 50, range 0…100.
Source: classic two-state Markov chain transition probabilities.

### lzcomplex
Window of len=64 values of u (as in markovud). c = Lempel–Ziv (1976) complexity (number of phrases of the exhaustive-history parsing; computed with the Kaspar–Schuster scan, the last incomplete phrase counted). v = c·log2(n)/n. Key v. Level 1. Note: for short windows a random sequence reads somewhat above 1 (≈1.2 at n=64).
Source: A. Lempel & J. Ziv (1976), "On the complexity of finite sequences"; algorithm F. Kaspar & H. Schuster (1987).

## Complexity: entropy and fractal dimension

### shannonent
Window of len=50 log returns, min mn, max mx; bins = entbins=10; each return goes to bin min(bins−1, floor((r−mn)/(mx−mn)·bins)); p_j = count/len; H = −Σ p_j ln p_j / ln(bins), 0…1 (0 when mx = mn). Key v. Level 0.8.
Source: C. Shannon (1948), "A mathematical theory of communication", applied to the return histogram.

### sampleent
Window x of len=60 log returns, tolerance tol = entr·σ (entr=0.2, σ population std of the window), m=2. Templates i = 0..n−m−1 (n−m of them, for both lengths). B = number of pairs i<j whose length-2 templates are within tol (Chebyshev: every element |x_{i+k}−x_{j+k}| ≤ tol), A = pairs also within tol at the third element. SampEn = −ln(A/B) (NaN when A or B is 0). Key v.
Source: J. Richman & R. Moorman (2000), "Physiological time-series analysis using approximate entropy and sample entropy".

### approxent
Window x of len=60 log returns, tol = entr·σ (entr=0.2). For m = 2 and 3: templates i = 0..n−m (n−m+1 of them); C_i = share of templates j (self included) within tol of template i (Chebyshev); Φ_m = mean ln C_i. ApEn = Φ_2 − Φ_3. Key v. (Biased low for short windows, as is ApEn itself.)
Source: S. Pincus (1991), "Approximate entropy as a measure of system complexity".

### permentropy
Window of len=50 closes (at least order+1), order d = pemord=3, delay 1. For each of the len−d+1 runs of d closes the ordinal pattern (ranking of the values; ties ranked by position, earlier = smaller); p = relative frequency of each pattern; H = −Σ p ln p / ln(d!), 0…1. Key v. Level 0.9.
Source: C. Bandt & B. Pompe (2002), "Permutation entropy: a natural complexity measure for time series".

### sevcikfd
Window y of len=30 closes; y* = (y − min)/(max − min), x* = k/(n−1); L = Σ_{k=1..n−1} √((Δy*)² + (Δx*)²); D = 1 + (ln L + ln 2)/ln(2(n−1)). NaN when max = min. Key v. Level 1.5, range 1…2.
Source: C. Sevcik (1998), "A procedure to estimate the fractal dimension of waveforms". (Different method from the existing `fdi`, which is the high/low box form.)

### katzfd
Window x of len=30 closes, n = len−1 steps: L = Σ|x_k − x_{k−1}|, d = max_k |x_k − x_0|; D = log10(n) / (log10(n) + log10(d/L)) (NaN when L or d is 0 or the denominator ≤ 1e−9). Key v. Level 1.5. (One-dimensional form, as in common open-source implementations, so it does not depend on the price scale.)
Source: M. Katz (1988), "Fractals and the analysis of waveforms".

### higuchifd
Window x of len=100 closes, N1 = len−1, kmax = max(2, min(higk, floor(len/2))), higk=10. For k = 1..kmax and m = 0..k−1 with cnt = floor((N1−m)/k) ≥ 1: L_m(k) = [Σ_{j=1..cnt} |x_{m+jk} − x_{m+(j−1)k}|]·N1/(cnt·k)/k; L(k) = mean over m. FD = OLS slope of ln L(k) on ln(1/k). Key v. Level 1.5, range 1…2.
Source: T. Higuchi (1988), "Approach to an irregular time series on the basis of the fractal theory".

### petrosianfd
Window of len=50 closes, N = len; N_Δ = number of sign changes of the first difference (Δ_k·Δ_{k−1} < 0); D = log10 N / (log10 N + log10(N/(N + 0.4·N_Δ))). Key v.
Source: A. Petrosian (1995), "Kolmogorov complexity of finite sequences and recognition of different preictal EEG patterns".

### dfalpha
Window of len=100 log returns; profile Y = cumulative sum of (r − mean). Scales s = 4, 8, 16, … while s ≤ floor(len/4). For each s: floor(len/s) non-overlapping boxes from the window start; each box detrended by its OLS line; F(s) = √(mean over boxes of the mean squared residual). α = OLS slope of ln F(s) on ln s (≥ 2 scales). Key v. Level 0.5. (DFA-1 on small scales reads a little above 0.5 for white noise, ≈0.6 at the default scales 4/8/16.)
Source: C.-K. Peng et al. (1994), "Mosaic organization of DNA nucleotides" (detrended fluctuation analysis).

### hjorth
Window x of len=50 log returns, d1 = first differences, d2 = second differences (inside the window): mob = √(var d1 / var x), comp = √(var d2 / var d1) / mob. Keys mob, comp.
Source: B. Hjorth (1970), "EEG analysis based on time domain properties".

## Trend statistics

### regtstat
Window of len=20 closes, OLS on time: slope b, residuals e, SSE = Σe²; t = b / √(SSE/(n−2) / Σ(x−x̄)²). NaN when SSE ≤ 1e−12·Σ(y−ȳ)² (a perfect line). Key v (hist). Levels ±2.
Source: classic t-test of a regression slope.

### mannkendall
Window of len=30 closes: S = Σ_{a<b} sign(x_b − x_a); var = n(n−1)(2n+5)/18 (no tie correction); Z = (S−1)/√var if S>0, (S+1)/√var if S<0, else 0. Key v (hist). Levels ±1.96.
Source: H. Mann (1945) and M. Kendall (1975), the Mann–Kendall trend test.

### theilsen
Window of len=20 closes: median of the slopes (x_b − x_a)/(b − a) over all pairs a<b, in price per bar. Key v (hist), fmt price.
Source: H. Theil (1950) and P. K. Sen (1968), the Theil–Sen estimator.

### durbinwat
Window of len=20 closes, residuals e of the OLS line on time: DW = Σ_{k≥1}(e_k − e_{k−1})² / Σ e_k². Key v. Level 2, range 0…4.
Source: J. Durbin & G. Watson (1950), "Testing for serial correlation in least squares regression".

### clenowmom
Window of len=90 values of ln c: OLS slope b and R² = Sxy²/(Sxx·Syy) (0 if Syy = 0). raw = 100·(e^{b·ppy} − 1) when ann=1 (annualised growth %), 100·(e^b − 1) when ann=0 (% per bar); v = raw·R². Keys v (adjusted slope), raw. Level 0. (Clenow annualises with 250 trading days for stocks; here the year follows the bar spacing with 365 days.)
Source: A. Clenow, Stocks on the Move (2015): exponential-regression slope annualised and multiplied by R².

## Mean reversion

### mrhalflife
y = ln c, window of len=100 values, regression of y_t on y_{t−1} over the len−1 pairs: slope b; λ = b − 1 (the coefficient of the change Δy_t on y_{t−1}); half-life = −ln 2 / λ when λ < 0, else NaN; capped at 1000 bars. Key v (bars).
Source: E. Chan, Algorithmic Trading (2013), half-life of mean reversion from the Ornstein–Uhlenbeck fit (Chan's −ln2/λ form).

### dickeyful
Same regression as mrhalflife on len=100 values of ln c (with constant, no lags): m = len−1 pairs, SSE of the AR(1) fit, t = (b−1) / √(SSE/(m−2) / Σ(y_{t−1} − mean)²). Key v. Levels −2.57, −2.86, −3.43 (MacKinnon 10 %, 5 %, 1 % with constant). This is the plain Dickey–Fuller test; no augmentation lags.
Source: D. Dickey & W. Fuller (1979), "Distribution of the estimators for autoregressive time series with a unit root".

### ousscore
Window of len=60 values of y = ln c, AR(1) fit y_t = a + b·y_{t−1} + e over the len−1 pairs. Only when 0 < b < 1: m = a/(1−b), σ_eq = √(mean(e²)/(1−b²)), s = (y_i − m)/σ_eq. Key v. Levels ±1.25 (the paper's entry thresholds), 0. Adaptation: the paper fits the residual of a stock against factors; here the fit is on the log price itself.
Source: M. Avellaneda & J.-H. Lee (2010), "Statistical arbitrage in the US equities market" (s-score).

### modzscore
Window of len=20 closes: med = median, MAD = median |x − med|; M = 0.6745·(c − med)/MAD (MAD > 0). Key v (hist). Levels ±3.5.
Source: B. Iglewicz & D. Hoaglin (1993), How to Detect and Handle Outliers.

## Dispersion

### coefvar
CV = 100·stdev(c,len)/sma(c,len) (ind.js, population), len=20. Key v.
Source: classic coefficient of variation.

### meanabsdev
Window of len=20 closes: mean |c − mean|. Key v, fmt price.
Source: classic mean absolute deviation.

### pvcorr
Pearson correlation of close and volume over the last len=20 bars (NaN if either is constant). Key v, range −1…1, levels ±0.5, 0.
Source: classic correlation coefficient (as ta.correlation(close, volume, len)).

## Risk and performance of the returns

### rollmaxdd
Window of len=100 closes; drawdown from the running peak since the window's first bar. mdd = −100·max drawdown (≤ 0); dd = 100·(c/max(window) − 1). Keys mdd, dd. Level 0.
Source: classic maximum drawdown over a rolling window.

### ddduration
Running peak of the close; v = bars since the last bar whose close was ≥ every earlier close (0 on a new high). No settings. Key v.
Source: classic drawdown duration ("time under water").

### painindex
Window of len=100 closes: mean of the drawdowns (%) from the running peak since the window's first bar. Key v.
Source: T. Becker, Zephyr Associates — Pain Index.

### calmarr
Window of the len+1 closes c[i−len..i], len=365, ann=1. g = (c_i/c_{i−len})^(ppy/len) − 1 when ann=1, c_i/c_{i−len} − 1 when ann=0; MDD = max drawdown fraction in the window (running peak from its first close); v = g/MDD. Key v. Levels 1, 0.
Source: T. Young (1991), Calmar ratio.

### martinratio
Same window and g as calmarr. UI = √(mean of (100·drawdown)²) over the len+1 closes (Ulcer Index from the running peak since the window start); v = 100·g / UI. Key v. Levels 1, 0. (No risk-free rate.)
Source: P. Martin & B. McCann, The Investor's Guide to Fidelity Funds (1989): Ulcer Performance Index.

### kellyf
Window of len=60 simple returns: f = mean / variance (population). Key v (hist). Level 0.
Source: J. L. Kelly (1956); the continuous approximation f = μ/σ² as given by E. Thorp.

### omegaratio
Window of len=60 simple returns, threshold L = omthr/100 (omthr = 0 %): Ω = Σ max(s−L, 0) / Σ max(L−s, 0). Key v. Level 1.
Source: C. Keating & W. Shadwick (2002), "A universal performance measure".

### upsidepot
Window of len=60 simple returns, MAR 0: UPR = mean(max(s,0)) / √(mean(min(s,0)²)). Key v. Level 1.
Source: F. Sortino, R. van der Meer & A. Plantinga (1999), upside potential ratio.

### payoffr
Window of len=50 simple returns: (mean of the positive ones) / (mean of |negative ones|); zero returns ignored; NaN without gains or losses. Key v. Level 1.
Source: classic payoff ratio (average win / average loss).

### tharpexp
Window of len=50 simple returns: E = mean(s) / (mean |s| of the negative returns) — the average result in units of the average loss (R), equal to (P_win·avg win − P_loss·avg loss)/avg loss. Key v (hist). Level 0.
Source: Van K. Tharp, Trade Your Way to Financial Freedom (expectancy in R-multiples).

### probsharpe
Window of len=100 simple returns: μ, σ (population), SR = μ/σ (per bar), γ3 = m3/σ³, γ4 = m4/σ⁴ (not excess). den = 1 − γ3·SR + (γ4−1)/4·SR²; PSR = 100·Φ(SR·√(n−1)/√den) (benchmark SR* = 0; den > 0). Φ = standard normal CDF (Hart's double-precision approximation as published by G. West; verified against erfc to < 1e−6). Key v. Levels 95, 50, 5; range 0…100.
Source: D. Bailey & M. López de Prado (2012), "The Sharpe ratio efficient frontier".

### histvar
Window of len=100 simple returns: v = 100·quantile((100 − varconf)/100), varconf=95 (a negative %: the return beaten to the downside in 5 % of bars). Key v. Level 0.
Source: classic historical-simulation Value at Risk.

### expshort
Window and quantile as histvar: v = 100·mean of the returns ≤ that quantile. Key v. Level 0.
Source: classic expected shortfall / CVaR (Artzner et al. 1999; Acerbi & Tasche 2002).

### tailratio
Window of len=100 simple returns: |quantile(0.95)| / |quantile(0.05)|. Key v. Level 1.
Source: classic tail ratio (as in Quantopian's pyfolio/empyrical).

### rachevratio
Window of len=100 simple returns, tail a = racht/100 (racht = 5): hi = mean of returns ≥ quantile(1−a), lo = mean of returns ≤ quantile(a); v = hi/(−lo) (lo < 0). Key v. Level 1.
Source: S. Rachev et al. (2004), the Rachev ratio (ETL of gains over ETL of losses).

## Events

### cusumflt
On price, shapes only. h_i = mult·stdev(r,len)_i (ind.js stdev, len=50, mult=2). Starting at 0 and only on bars where r and h are defined: S+ = max(0, S+ + r), S− = min(0, S− + r); if S+ > h: up=1 and S+ = 0; if S− < −h: dn=1 and S− = 0. Keys up (U, below), dn (D, above).
Source: M. López de Prado, Advances in Financial Machine Learning (2018), the symmetric CUSUM filter (after E. Page 1954).
