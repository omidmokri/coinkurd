# spec20 — batch 20 (20 indicators): Bitcoin long-cycle valuation from price alone, and calendar / seasonality measures

Conventions. `sma/ema` are the library functions of ind.js (TradingView-compatible; ema seeded with the SMA of its first n values).
`bs` = the bar interval in seconds = `L.barSec(t)` (median of the first 59 time steps). A length given in days becomes
`bars(days) = max(1, round(days·86400/bs))` bars (as in picycle/grm), so the day-based indicators work on any timeframe.
Times are bar open times in UTC seconds. `ret[i] = (c[i]/c[i-1] − 1)·100` (NaN on bar 0 or when c[i-1] ≤ 0).
Weekday `wd(t) = (floor(t/86400) + 4) mod 7` (0 = Sunday … 6 = Saturday, UTC). Month key `mk(t) = year·12 + month(0..11)` (UTC).
A signal array holds 1 on firing bars, NaN otherwise. Nothing here looks ahead: every value at bar i uses bars 0..i only, and the
"expectation" measures (seasonality) use only bars before i.

The Bitcoin indicators are meant for BTC (daily chart). On any other symbol they run without errors and simply show the formula
(the time-based models do not depend on the symbol at all).

**Bitcoin schedule (shared by btcs2f, btcs2fdev, halvprog, halvmarks, halvroi).** Anchors: genesis block 2009-01-03 18:15:05 UTC
(height 0) and the four halvings at heights 210 000·k: 2012-11-28 15:24:38, 2016-07-09 16:46:13, 2020-05-11 19:23:43,
2024-04-20 00:09:27 UTC. Later epoch boundaries are projected at the 600 s target block time from the 2024 halving
(next ≈ 2028-04-17). `height(t)` is linear in time between consecutive anchors (0 before genesis). `supply(t)` = 50 coins per block
for the first 210 000 blocks, then halving every 210 000 blocks (fractional heights allowed). Only halvings 1–4 are treated as real
events (marks, ROI); the projection is used only as the end of the running epoch. These dates must be extended when the 2028 halving
has happened.

### pibottom — Pi Cycle Bottom Indicator
a = sma(close, bars(slow = 471)) × mult (0.745); b = ema(close, bars(fast = 150)). `bot` = 1 when b crosses below a
(b[i] < a[i] and b[i−1] ≥ a[i−1]). Keys a, b, bot. Check: on BTC daily it fires on 2018-12-18 and 2022-07-13, the documented
Pi Cycle Bottom hits. Source: Philip Swift (LookIntoBitcoin).

### btclogreg — Bitcoin Logarithmic Regression Bands
x = log10(days since 2009-01-03 00:00 UTC), y = log10(close) (bars with days > 0 and close > 0). At every bar i, an ordinary
least-squares line y = A + B·x is fitted to all such bars 0..i (expanding window, past bars only; running co-moments), once at
least 100 points exist. σ = sqrt(mean squared residual of that fit) (population). m = A + B·x[i]. Keys: mid = 10^m,
u1/l1 = 10^(m ± σ), u2/l2 = 10^(m ± mult·σ) (mult 2). Source: the logarithmic-regression ("rainbow") growth curve of Bitcoin first
posted by Trolololo (BitcoinTalk, 2014), log price against log time. Honest note: no published constants are used; the line is
refitted on the chart's own past (on the site: BTC daily from 2017), so it differs from fits that start in 2010, and the ±σ bands
replace the original's hand-placed colour bands.

### btcplcorr — Bitcoin Power-Law Corridor
Same expanding fit as btclogreg (A, B at bar i). With B fixed, the corridor lines are the fit shifted to pass through the most
extreme past points: top = 10^(B·x[i] + max_{j≤i}(y[j] − B·x[j])), floor = 10^(B·x[i] + min_{j≤i}(y[j] − B·x[j])),
mid = 10^(A + B·x[i]). (Computed with incremental upper/lower convex hulls; equal to the brute-force max/min of the residuals.)
Keys top, mid, floor. Source: Harold Christopher Burger, "Bitcoin's natural long-term power-law corridor of growth" (2019).
Approximation: Burger's corridor is drawn from his own fit since 2010 with support/resistance lines; here the lines are parallel to
the fit and pass through the lowest/highest past deviation, refitted on the chart's past bars only.

### btcs2f — Stock-to-Flow Model (a model, not a forecast)
SF(t) = supply(t) / (supply(t) − supply(t − 365 days)) (stock over the coins issued in the last 365 days). PlanB's published
regression ln(market value) = 3.3·ln(SF) + 14.6 gives the model price v = e^14.6 · SF^3.3 / supply(t). Depends on time only.
`free: true` because the model can sit far away from the price (≈ $850k at the end of 2026; and on other symbols). Key v.
With the 365-day flow window the model steps up over the year after each halving. Check: SF ≈ 27 in April 2020, ≈ 56 a year
after the 2020 halving (model ≈ $70k), in line with the paper's SF 25 → 56. Source: PlanB, "Modeling Bitcoin's Value with
Scarcity" (2019).

### btcs2fdev — Stock-to-Flow Multiple
v = close / btcs2f model price (pane, level 1). Source: PlanB's model (above).

### halvprog — Bitcoin Halving Cycle Progress
For bar time t ≥ genesis in epoch [E_k, E_{k+1}) (genesis and halving times, projected after 2024): v = 100·(t − E_k)/(E_{k+1} − E_k).
Pane 0–100. Key v. Source: the Bitcoin issuance schedule (classic).

### halvmarks — Bitcoin Halving Dates
`h` = 1 on the bar that holds each real halving time H (t[i] ≤ H < t[i] + bs). Shapes only. Source: classic.

### halvroi — ROI Since Halving
At bar i, the latest real halving H with H < t[i] + bs (i.e. at or before the end of this bar); r = the bar holding H (if it is on the
chart). v = close[i] / close[r] (1 on the halving bar). NaN until a halving bar is on the chart. Key v. Source: classic.

### athdays — Days Since All-Time High
ATH = running maximum of the high (a new ATH needs a strictly higher high); v = (t[i] − t[ATH bar])/86400. Key v. Source: classic
(the existing athdd shows the depth of the drawdown; this shows its length).

### wma200heat — 200 Week Moving Average Heatmap
ma = sma(close, bars(weeks·7)) (weeks 200); k = bars(chgweeks·7) (chgweeks 4); v = (ma[i]/ma[i−k] − 1)·100 (hist). The original
colours price by this monthly % increase of the 200WMA. Source: Philip Swift (LookIntoBitcoin).

### profdays — Bitcoin Profitable Days
v = 100 · #{j ≤ i : close[j] < close[i]} / (number of bars 0..i): the share of the chart's history on which buying would be in
profit now (expanding window, Fenwick tree). Range 0–100. Source: classic Bitcoin metric (all-history percent rank of the close).

### seasdow — Day-of-Week Seasonality
Group bars by wd(t). For bar i: avg = mean of the last `samples` (52) defined ret values of the same weekday at bars j < i
(needs at least min(3, samples) of them); base = mean of the 7 (or fewer) group means that have at least that many samples,
given where avg is defined. Keys avg (hist), base. Source: classic day-of-week effect (French 1980).

### seashod — Hour-of-Day Seasonality
Only when bs < 86400 (intraday), else NaN (sparse). Groups = UTC hour of the bar. avg/base as in seasdow with samples 30. Source:
classic intraday seasonality.

### hodvola — Hour-of-Day Volatility
Intraday only. rg = (high − low)/open·100. Per UTC hour the mean of the last `samples` (30) rg values before bar i (at least
min(3, samples)); v = mean of the current hour / mean of all hour-group means (> 0). Key v (1 = average hour). Source: classic.

### wkendrng — Weekend vs Weekday Range Ratio
rg = (high − low)/open·100; window = the last bars(weeks·7) bars including i (weeks 12). v = mean rg of bars with wd ∈ {Sat, Sun}
/ mean rg of the other bars, once the window is full and both sides have bars (weekday mean > 1e-12). Key v. Source: classic.

### tomeffect — Turn-of-the-Month Effect
Turn-of-month bar: UTC day-of-month ≤ 3, or the next calendar day is the 1st (last day of the month). Window = the W = bars(days)
bars before bar i (days 730, bars i−W … i−1). tom = mean ret of the window's turn-of-month bars, rest = mean ret of the other
bars (both need at least one; defined from bar W). Keys tom, rest. Source: Lakonishok & Smidt (1988) window (−1…+3); Ariel (1987).

### halloween — Halloween Effect (Sell in May)
Completed month return R(k) = last close of month k / last close of month k−1 − 1 (%), both months on the chart. At bar i (month M)
over all k < M with R defined: win = mean R of Nov–Apr months, sum = mean R of May–Oct months. Keys win, sum.
Source: Bouman & Jacobsen, "The Halloween Indicator, 'Sell in May and Go Away'" (2002).

### seasmoy — Monthly Seasonality
R(k) as in halloween. avg = mean of R(k) for completed months k < M with the same calendar month as M; mtd = (close/last close of
month M−1 − 1)·100. Keys avg (hist), mtd. Source: classic month-of-year seasonality.

### seasytd — Seasonality (YTD vs Average Year)
For year Y: ref = close of the bar just before the first bar of Y, if that bar is in Y−1. ytd = (close/ref − 1)·100.
off = t − (Jan 1 of Y). avg = mean over earlier years Y' (with ytd values) of Y's ytd at its last bar with offset ≤ off. Keys ytd,
avg. Source: classic seasonal chart (as TradingView's Seasonals view: this year against past years).

### moonphase — Moon Phases
New moons (k) and full moons (k + 0.5): Meeus, Astronomical Algorithms ch. 49 (mean phase, E, M, M′, F, Ω and the 15 main
periodic terms; the 14 small planetary terms are left out, < 1 min), JDE → unix seconds, minus 69 s for ΔT. Marked on the bar that
holds the instant (t[i] ≤ T < t[i] + bs): `full` (○, above) and `new` (●, below). Check: Meeus' example 49.a within 61 s (the left-out terms), and the
eclipses of 2017-08-21, 2022-11-08, 2024-04-08, 2024-09-18 and 2025-03-14 within 1.1 min. Source: TradingView built-in "Moon
Phases" (the times computed here from Meeus).
