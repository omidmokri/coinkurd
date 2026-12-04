# spec16 — batch 16 (15 indicators): other famous TradingView authors' open-source scripts

Theme: open-source scripts of well-known TradingView authors other than LazyBear, KivancOzbilgic and everget. Only 15 are delivered:
most of the famous scripts of these authors are already on the page (Vix Fix, Laguerre RSI, Sling Shot, RSI-2, Range Filter,
Gaussian Channel, Pivot SuperTrend, Donchian Trend Ribbon, NW envelope, S&R/trendlines with breaks, TRAMA, Predictive Ranges,
Liquidity Swings, Lorentzian, NW kernel, QQE/SSL Hybrid, Kalman, Modular Filter …), others are plain re-skins of existing ones
(CM MACD / Ultimate MA / Stochastic highlight / RSI EMA, Murrey Math oscillator = a rescaled 100-bar stochastic, Madrid Trend
Squeeze = three EMA spreads), Bull Bear Power Trend is in batch 15, and for the rest I could not recall the published logic well
enough to put the author's name on it.

Conventions as in spec01: `ema/rma/sma/stdev/highest/lowest/atr/rsi/macd/stoch/obv/vwma/cmf/sum` are the ind.js library
functions (ema/rma seeded with the SMA of the first n defined values; stdev population; atr = rma of true range, TR[0]=h-l;
highest/lowest ignore undefined values in the window). Pivot high at j with n bars each side: h[j] > h[j-k] and h[j] >= h[j+k]
for k=1..n, known at bar j+n (lows mirrored). `trail(dir,x)`: up = x where dir>0, dn = x where dir<=0. Signal arrays hold 1 on
firing bars, NaN elsewhere. "Approximation" below means: the structure follows the author's published method as I know it, but
I could not check every detail against the original; those details are written down here and are adjustable where they are settings.

### andean — Andean Oscillator [alexgrover] (MPL-2.0)
a=2/(len+1) (len 50). Bar 0: up1=dn1=c, up2=dn2=c². Then up1=max(c,o,up1-(up1-c)a); up2=max(c²,o²,up2-(up2-c²)a);
dn1=min(c,o,dn1+(c-dn1)a); dn2=min(c²,o²,dn2+(c²-dn2)a). bull=sqrt(max(0,dn2-dn1²)), bear=sqrt(max(0,up2-up1²)),
sig=ema(max(bull,bear), sig=9). Keys bull, bear, sig (price units).
Source: alexgrover, "Andean Oscillator" (TradingView, 2022).

### ursi — Ultimate RSI [LuxAlgo] (CC BY-NC-SA 4.0)
src=close, upper=highest(c,len), lower=lowest(c,len), r=upper-lower (len 14). diff[i] (i>=1) = r if upper[i]>upper[i-1];
else -r if lower[i]<lower[i-1]; else c[i]-c[i-1] (comparisons with an undefined value are false). num=rma(diff,len),
den=rma(|diff|,len); v=num/den*50+50 (only den>0); sig=ema(v, sig=14). Levels 80/50/20.
Source: LuxAlgo, "Ultimate RSI" (default smoothing RMA, signal EMA).

### sqzidx — Squeeze Index [LuxAlgo] (CC BY-NC-SA 4.0)
conv (key sqconv)=50, len=20. Bar 0: max=min=c; then max=max(c, max-(max-c)/conv), min=min(c, min+(c-min)/conv).
d=ln(max-min) (only max>min). v = -50·corr(d, bar index, len) + 50, corr = Pearson over the last len bars (all d defined,
NaN when d is flat: Σ(d-mean)² <= 1e-24·max(1,mean²)·len). High values (>80) = strong squeeze.
Source: LuxAlgo, "Squeeze Index".

### stosclux — SuperTrend Oscillator [LuxAlgo] (CC BY-NC-SA 4.0) — approximation
at=atr(len=10); up=hl2+at·mult, dn=hl2-at·mult (mult 2). First bar with at: upper=up, lower=dn, trend=0. Next bars, in this
order: trend = c>upper_prev ? 1 : c<lower_prev ? 0 : trend; upper = c[i-1]<upper_prev ? min(up,upper_prev) : up;
lower = c[i-1]>lower_prev ? max(dn,lower_prev) : dn. spt = trend ? lower : upper; osc = clamp((c-spt)/(upper-lower), -1, 1)
(0 if upper==lower); ama = first osc, then ama += osc²/len·(osc-ama). Keys osc=100·osc, ama=100·ama, hist=ema(osc-ama, sm=72).
Source: LuxAlgo, "SuperTrend Oscillator" (the order of the trend/band updates is my reading).

### rangedet — Range Detector [LuxAlgo] (CC BY-NC-SA 4.0) — approximation
w=atr(atr=500)·mult (mult 1), ma=sma(c,len=20). cnt = number of the last len closes with |c[i-k]-ma[i]| > w (cnt undefined → -1).
When cnt==0 and the previous cnt != 0: if a range exists and i-len <= t (it overlaps the current one) the range widens:
top=max(ma+w, top), bot=min(ma-w, bot); else a new range top=ma+w, bot=ma-w and its break state os=0. Then t=i. When cnt==0
otherwise, t=i. Levels top/bot/mid=(top+bot)/2 are drawn from the detection bar on and kept until the next range (the original
also draws the box back to bar i-len; that part is left out so nothing is drawn into the past). Marks: up (R+) when c>top and
os!=1 (os=1); dn (R-) when c<bot and os!=-1 (os=-1) — they stand for the box changing colour in the original.
Source: LuxAlgo, "Range Detector".

### stai — SuperTrend AI (Clustering) [LuxAlgo] (CC BY-NC-SA 4.0) — approximation
at=atr(len=10). Factors F_k = stmin + k·ststep, k=0..K-1, K=min(50, floor((stmax-stmin)/ststep)+1) (1, 1.5 … 5 → 9). Each
factor keeps U, D, T, O, P: first bar with at: U=up, D=dn, O=up, P=0, T=0 (up/dn = hl2 ± at·F_k); later: T = c>U ? 1 : c<D ? 0 : T;
U = c[i-1]<U ? min(up,U) : up; D = c[i-1]>D ? max(dn,D) : dn; P += α·((c-c[i-1])·sign(c[i-1]-O) - P) with α=2/(perfa+1)
(perfa 10, O = previous output); O = T==1 ? D : U.
Clustering every bar (the original clusters only the last 10000 bars; here every bar, so nothing depends on the chart length):
1-D k-means of the K performances P, 3 centroids started at the 25th/50th/75th percentiles (linear interpolation of the sorted
values), each value to the nearest centroid (ties to the lower one), new centroid = mean of its members (an empty cluster
keeps its centroid), stop when no centroid changes (max 1000 rounds). Cluster stclus (2 = best, 1 = average, 0 = worst; if
empty, the next lower non-empty one). tf = mean factor of the cluster; pidx = clamp(max(mean P of the cluster, 0) / den, 0, 1)
with den=ema(|c-c[1]|, perfa) (0 if den is 0 or undefined).
Final trailing stop with tf: up=hl2+at·tf, dn=hl2-at·tf; first: U=up, D=dn; later U = c[i-1]<U ? min(up,U) : up,
D = c[i-1]>D ? max(dn,D) : dn; os = c>U ? 1 : c<D ? 0 : os (start 0); ts = os ? D : U. ama = ts first, then ama += pidx·(ts-ama).
Keys up/dn = trail(os?1:-1, ts), ama; buy when os turns 0→1 (not on the first bar), sell when 1→0.
Source: LuxAlgo, "SuperTrend AI (Clustering)". Approximation: band/trend update order, percentile method, clamp of pidx.

### rsiml — RSI Multi Length [LuxAlgo] (CC BY-NC-SA 4.0) — approximation
Lengths L = tmin..tmax (10..20, M=11). diff = c-c[1] (0 on bar 0). For each L (states start at 0, not SMA-seeded):
num_L = diff/L + (1-1/L)·num_L, den_L = |diff|/L + (1-1/L)·den_L, rsi_L = 50·num_L/den_L+50. If any den_L is 0 the bar is
undefined and both adaptive lines restart. avg = mean of the M RSIs; ob/os = how many are > hi (70) / < lo (30).
ub = avg first, then ub += ob/M·(avg-ub); lb likewise with os/M. Keys v=avg, ub, lb.
Source: LuxAlgo, "RSI Multi Length".

### bbbo — Bollinger Bands Breakout Oscillator [LuxAlgo] (CC BY-NC-SA 4.0)
sd=stdev(c,len)·mult, e=ema(c,len) (len 14, mult 1), upper=e+sd, lower=e-sd (per bar). Over the last len bars:
bull = 100·Σmax(c-upper,0) / Σ|c-upper|, bear = 100·Σmax(lower-c,0) / Σ|lower-c| (NaN when the denominator is 0).
Source: LuxAlgo, "Bollinger Bands Breakout Oscillator".

### wt3d — WaveTrend 3D [jdehorty] (MPL-2.0) — approximation
d=c-c[2]; q=sqrt(sum(d²,wtqm)/wtqm) (wtqm 50); nd=d/q (only q>0); th=tanh(nd). Dual-pole filter of th with lookback L:
ω=-99π/(70L), α=e^ω, β=-α², γ=2α·cos ω, δ=1-γ-β; f = 0.5δ(x+x[1]) + γ·f[1] + β·f[2] (undefined history counts as 0; f
undefined where x is). fast/norm/slow = filter with L = len·wtff, len·wtfn, len·wtfs (len 20; 0.75, 1, 1.75).
Source: jdehorty, "WaveTrend 3D". Approximation: the three frequency defaults are from memory (they are settings).

### bofind — Breakout Finder [LonesomeTheBlue] (MPL-2.0) — approximation
P=n (5). Channel width cw = (highest(h,W)-lowest(l,W))·pct/100 with W=max(min(i,300),1) bars (pct 3). Pivot highs of h and lows
of l (P each side) are kept newest first with their bar; those older than kback (200) bars are dropped. hg = max(h[i-P..i-1]),
lw = min(l[i-P..i-1]).
Bull (buy, BO): needs ≥botests (2) pivots, c>o and c>hg. bm=ph[0]; for x=0.. : stop at the first ph[x] >= c, else xx=x and
bm=max(bm,ph[x]). If xx>=botests and o<=bm: num = count of ph[0..xx] within [bm-cw, bm]; fires if num>=botests and hg<bm.
Bear (sell, BD) mirrored with pivot lows (stop at pl[x] <= c, bn=min, o>=bn, count within [bn, bn+cw], lw>bn).
Source: LonesomeTheBlue, "Breakout Finder" (only the marks; the zone box is not drawn).

### divmany — Divergence for Many Indicators [LonesomeTheBlue] (MPL-2.0) — approximation
Indicators: MACD(12,26,9) line and histogram, RSI 14, sma(stoch(c,h,l,14),3), CCI(close,10) (on close, not hlc3), momentum
c-c[10], OBV, vwma(c,12)-vwma(c,26), CMF 21, MFI(close,14). Pivots of the close with n (5) bars each side; the last maxpiv (10)
lows and highs are kept. At bar i, for each indicator s (needs s[i], s[i-1]):
bullish: (s[i]>s[i-1] or c[i]>c[i-1]); for each stored low p (newest first): len=i-p; stop if len>kback (100); skip if len<=5
or s[p] undefined; needs s[i-1]>s[p] and c[i-1]<c[p]; no cut-through: with slopes (s[i-1]-s[p])/(len-1) and
(c[i-1]-c[p])/(len-1), the lines start one step below bar i-1 and for y=2..len-1 s[i-y] and c[i-y] must not be below them (an
undefined s fails); first pivot that passes = divergence. Bearish mirrored with highs (s[i-1]<s[p], c[i-1]>c[p], not above).
Marks: bull (D+) on the first bar of a run where at least one indicator shows a bullish divergence, bear (D-) likewise. (The
original draws lines and a label with the count; here only the first bar of each run is marked.)
Source: LonesomeTheBlue, "Divergence for Many Indicators v4".

### mlast — Machine Learning Adaptive SuperTrend [AlgoAlpha] (open source) — approximation
at=atr(len=10). With T=mltrain (100) defined ATR values: hi/lo = max/min of them; centroids start at lo+(hi-lo)·0.75, 0.5, 0.25.
k-means: each ATR goes to the centroid that is strictly nearest (a tie with any other centroid leaves it out); new centroid = mean
of its members (empty keeps the old one); stop when all three are unchanged (max 100 rounds). The current ATR picks the nearest
centroid (ties: high before medium before low) → ac. SuperTrend (TradingView logic, src hl2, factor mult=3) on ac as the ATR:
lb=hl2-f·ac, ub=hl2+f·ac; lb = (lb>lb_prev or c[i-1]<lb_prev) ? lb : lb_prev; ub = (ub<ub_prev or c[i-1]>ub_prev) ? ub : ub_prev;
dir=1 on the first bar, else if st_prev==ub_prev: dir = c>ub ? -1 : 1, else dir = c<lb ? 1 : -1; st = dir==-1 ? lb : ub.
Keys up/dn = trail(-dir, st); buy when dir -1 after 1, sell when 1 after -1.
Source: AlgoAlpha, "Machine Learning Adaptive SuperTrend".

### zlts — Zero Lag Trend Signals [AlgoAlpha] (open source) — approximation
lag=floor((len-1)/2) (len 70); zl=ema(2c - c[lag], len); vol=highest(atr(len), 3·len)·mult (mult 1.2); U=zl+vol, D=zl-vol.
trend t (start 0): cross up(c,U) → 1; then cross down(c,D) → -1. up/dn = trail(t>0?1:-1, zl); ub = U where t==-1, lb = D where
t==1. buy: t>0 and previous t<=0; sell: t<0 and previous t>=0. ebuy: cross up(c,zl) with t==1 on this and the previous bar;
esell: cross down(c,zl) with t==-1 on both. (Single time frame only; the original's multi-time-frame table is left out.)
Source: AlgoAlpha, "Zero Lag Trend Signals (MTF)".

### atfind — Adaptive Trend Finder (log) [Julien_Eche] (open source) — approximation
y=ln(c). For each bar and each period p = 20, 30 … 200 (only p <= bars so far): least-squares line of y against time over the
last p bars; R = |Pearson r| (0 if y is flat). The period with the largest R wins (ties: the shorter). mid = exp(fit at the last
bar), sd = sqrt(Σresidual²/(p-1)), up/lo = exp(fit ± mult·sd) (mult 2).
Source: Julien_Eche, "Adaptive Trend Finder (log)" (short-term period set; the long-term set and the table are left out).

### stdgauss — STD-Filtered, N-Pole Gaussian Filter [loxx] (open source) — approximation
Ehlers' N-pole Gaussian filter: w=2π/len (len 25), b=(1-cos w)/(1.414^(2/N)-1), a=-b+sqrt(b²+2b) (N=poles 4);
g = a^N·c + Σ_{r=1..N} (-1)^(r+1)·C(N,r)·(1-a)^r·g[i-r] (history before bar 0 = 0). STD filter: th = mult·stdev(g, sdl)
(sdl 10, mult 1); out = |g - out[1]| < th ? out[1] : g (out[1]=0 on bar 0; no filtering while stdev is undefined).
dir: -1 when out falls, +1 when it rises, unchanged when flat (start 1). Keys up/dn = trail(dir, out); the first 2·len bars
are hidden (start-up from zero history).
Source: loxx, "STD-Filtered, N-Pole Gaussian Filter" (filter of John Ehlers); defaults and the stdev input (the filtered level)
are my reading.
