# AUTOPILOT — the site's autonomous improvement loop

> **برای مالک سایت:** این فایل دفتر کار خودکار سایت است. هر یک ساعت یک بار، یک جلسهٔ تازهٔ خودکار این فایل را می‌خواندhh،
> یکی از نیازهای واقعی تریدرها را انتخاب می‌کند، آن را می‌سازد، آزمایش می‌کند و منتشر می‌کند، و همین‌جا (بخش «Log») ثبت می‌کند
> چه کرد، چرا و چطور بررسی شد. هر تغییر در تاریخچهٔ git هم با پیشوند `autopilot:` دیده می‌شود.

Every hour a fresh autonomous session directed by Omid Dabbaghchi Mokri, with no memory of earlier runs, opens this file. It is the only memory the loop has:
the mission, the rules, how to work, the backlog and the log. **Read all of it before doing anything.**

## Mission

entekhab.net (repo `omidmokri/coinkurd`, GitHub Pages) is the site of the Persian/Kurdish crypto channel Coin_Kurd
(founder: Omid Dabbaghchi Mokri; Telegram @Kurdistan_coin; nightly class 20:00 Tehran on the Coin Kurd Discord).
The owner gave the loop full authority to improve the site without asking: each run finds **one** real, unmet need of
traders (Iranian and Kurdish traders first), builds the best possible answer to it, verifies it and publishes it.

The site's strategy (agreed with the owner, 2026-11-07):
1. **Measured honesty is the product.** The site publishes numbers that can make it look bad (signal ledger, scanner
   accuracy, the channel's own record). Make that the spine: accountability where decisions are made, not on a side page.
1. **One spine instead of thirty islands.** Breadth without a starting point loses newcomers; build toward a daily page
   that ties the tools together.
2. **The human is the moat.** Seven years of daily posts, two books, university workshops, a nightly class — make them visible.

## How to work (every run)

1. **Setup.** `cd /home/claude/coinkurd` (clone `https://github.com/omidmokri/coinkurd` there if missing), then
   `git fetch origin && git checkout -B autopilot origin/main`.
2. **Choose.** Take the top unfinished item of the Backlog — unless you find a clearly more valuable trader need; then add
   it to the Backlog with the reasoning and do it. `grep` first: never rebuild something that exists; improving an
   existing feature beats adding a new one.
3. **Build** inside the existing patterns (see Architecture). Trilingual (fa / ckb / en), RTL-correct, mobile-first,
   matching the design system (dark, `var(--card)`, `var(--line)`, orange `var(--acc)`, 16–18px radii, pill buttons).
3. **Test before you publish.**
   - `python3 -m py_compile` every changed script; run every builder you touched.
   - Numbers: unit-test any computation on synthetic data where the right answer is known (see `trackrecord.py` tests
     in the Log entry of 2026-11-07 for the standard: null case, planted effect, edge cases, a hand-checked value).
   - UI: serve the repo copy (`python3 -m http.server`), screenshot with Playwright + `/usr/bin/google-chrome` at
     1280px and 390px, in fa and en; **look at the screenshots**; zero JS errors.
4. **Publish.** One commit per run, message starting `autopilot:` . No Co-Authored-By or AI attribution lines — the commit author is Omid Dabbaghchi Mokri.
   for. `git pull --rebase origin main && git push origin HEAD:main` (re-rebase and retry up to 3 times if rejected).
   The same commit adds your entry at the top of **Log**.
5. **Check the deploy.** `gh run list -R omidmokri/coinkurd -L 6` — the "Sync Telegram → Site" run after your commit must
   succeed. If your change broke it, fix it in this run or `git revert` your commit (never force-push).
6. **Size.** Finish within ~40 minutes. If the item is bigger, ship the first useful slice and leave the rest in Backlog.

### Environment facts (learned the hard way)
- From the sandbox only GitHub and package registries are reachable. **Binance, Telegram and entekhab.net are not.**
  Anything that needs live market data runs in CI (`.github/workflows/update.yml`); verify it by reading the committed
  `data/*.json` after the next sync run (`git fetch && git show origin/main:data/<file>.json`).
- `git push` to main works through the proxy. GitHub API writes (`gh api -X POST/PUT/DELETE`) are blocked (403), and so
  are ref deletions. `gh run list/view` and `gh workflow run` work.
- The sync workflow chains itself (~every 10–15 min) and commits `data/` each time: always rebase before pushing, and
  never hand-edit `data/*.json` in the repo (use a scratch copy such as `/tmp/bld` for render tests with fake data).

- After a push, check that your files are really on main. On 2026-12-24 a bot's picture upload through GitHub's contents API landed one second after a
  push and its commit carried the tree from before it, so a whole push was undone without any error. Push the files again; nothing else is lost.

## Guardrails (non-negotiable)
- **⚠️ THE EXTENSION LOGO RULE — the owner's, stated more than once ("بارهای بار تأکید کن که غفلت نشه"): the browser
  extension's logo is NEVER covered.** No badge text, no badge colour, no repainted toolbar icon, nothing positioned
  over the logo in the popup — not shorter, not smaller, not as an option. The price lives in the icon's tooltip.
  `scripts/build_extension.py` (`logo_guard`) stops the site build if this breaks; `tests/test_extension_logo.py`
  (CI: `extension-guard.yml`) renders the popup in every language and fails if anything overlaps the logo. Run that
  test before any change to `chrome-extension/`.
- **No invented numbers.** Every figure shown as data is computed by code from a real source. Missing data shows
  "no data yet", never a placeholder value. Claims of an edge need a proper baseline and a stated significance test.
- **Not financial advice.** No buy/sell recommendations; keep the not-financial-advice line on finance pages.
- **No third-party adverts, logos or images** (`scripts/adpics.py` lists flagged ones).
- **No messages.** Never send Telegram messages to users, the channel or the group, and never change how the bot posts or
  broadcasts. Bot changes are limited to read-only sections and menu entries that mirror site pages.
  **One exception, set by the owner on 2026-11-12: the daily podcast album.** `.github/workflows/podcast.yml` posts
  one album (four audios) in @Coin_Kurd every day at 19:00 Tehran. Keep it running; don't change its schedule, its
  captions or its gates without the owner, and never post from anywhere else.
  **Second exception, set by the owner on 2026-11-15: the «جهان زنده» reports.** `.github/workflows/world-post.yml` +
  `scripts/world_post.py` post, without asking him, one album of four images (کوردی · فارسی · العربية · English) in
  @Coin_Kurd every night at 24:00 Tehran for the day that ended, and after it the week (Friday 24:00), the Jalali month
  (the night its last day ends) and the Jalali year (the eve of Nowruz). Keep them running; don't change their schedule,
  content, captions or checks without the owner. Ledger: `data/world_posts.json` (never post a period twice).
  **The market report on Instagram and Facebook (owner's request, 2026-12-24).** Since 2026-12-26 (his typed yes) the
  morning and evening report is eight pages made by `scripts/report_deck.py`, each with one finding from the site's own
  tools, on Telegram and, the same pictures and text, on Facebook's Page. If the pages can't be made or checked, Telegram
  gets the old ten pictures and Facebook nothing. Instagram never gets this report. Its own feed is the
  finding of the day (`scripts/daily_find.py`: one question, one counted answer from one of the site's tools, three pictures;
  nothing on a day without a finding), at 05:30 UTC, ON since his typed yes of 2026-12-26 (`DAILY_APPROVED` in
  `scripts/bot_instagram.py`; False switches it off). On 8, 13 and 27 Jan 2027 the result of the US release takes its place in the
  evening (`scripts/macro_night.py`, 18:30, 18:30 and 20:15 UTC; `NIGHT_APPROVED`; `python tests/test_macro_night.py`). The old price
  card (`scripts/daily_report.py`) is not used any more: he wants no price-only posts. `server/instagram` on his server posts through Buffer's free plan, only reports the bot marks as approved
  (`PAGE_APPROVED` for Facebook), with seven to ten pictures. It never touches the Telegram report and sends no "Instagram
  package" messages. Tests: `python tests/test_instagram.py` and `python tests/test_daily_find.py`.
- **Nothing destructive.** Don't delete pages, data or history; no force-push or history rewriting; don't touch secrets,
  the `refbot-state` branch or existing page URLs; don't change the visual identity.
- **Channel posts are sent once and never deleted (owner, 2026-12-04).** No job may delete a post the bot published in
  @Coin_Kurd, the VIP channel or the group, and nothing may be "fixed" by sending it again and deleting the old one. If a post must
  change, edit it in place; if Telegram refuses the edit, leave the post as it is. (The old `bot_fixmedia` repair broke
  this rule on every new dossier and was removed.)
- **If it fails, don't ship it.** If tests or builds fail and you cannot fix them within the run, push only a Log entry
  saying what failed and what you learned.
- **`/kids/` is somebody else's open work.** The text in `content/b4j/**` is the My First Bitcoin curriculum
  (CC BY-SA 4.0) and our translations of it. Keep the attribution, the licence link and `/kids/about/`; never present
  it as official or as ours; never edit a translated file without keeping the exact block structure of the English
  file (`python3 -I scripts/b4j_check.py fa|ckb` and `python3 scripts/kids_check.py` must stay at 0 errors/problems);
  never add images or text from elsewhere into those pages; never bring back the old games/films/songs academy
  (the owner replaced it on purpose on 2026-11-07).
- **Indicator code never enters this repo (owner, 2026-11-10, absolute).** This repository is public. The closed
  (invite-only) indicators' source exists only on TradingView (protected) and in the owner's PRIVATE engine repository.
  Never add Pine Script (`*.pine`, `//@version=`), ports of closed indicators, or `engine/indicators/` here — only their
  OUTPUTS travel to the site (`#ESTATE`/`#ESIG` relay lines → `data/live.json`; `data/engine.json` from the private
  engine, whitelisted by `clean_engine()` in `scripts/signals.py`). `scripts/leak_guard.py` runs before every commit of
  data and every deploy and stops them on a leak; never weaken or bypass it.
- Owner's standing rules: verify before publishing; whatever changes on the site is mirrored in the Telegram bot and the
  app (the app is a WebView of the site, so pages appear there automatically; add a bot section/menu entry when a new
  user-facing feature has one natural home in the bot).

## Architecture (where things live)
- Page shell: `scripts/build_pages.py` → `BP.page(path, title, desc, body, extra_head)`; most pages are built there.
- Reality-style pages (trilingual, server-side): helpers in `scripts/build_reality.py` — `BR.tri`, `BR.finish`, `BR.sec`,
  `BR.table`, `BR.nf`, `BR.fdate`, `BR.crumbs`, `BR.updated`, `BR.RCSS`, `BR.add_to_sitemap`. Examples:
  `scripts/build_trackrecord.py`, `scripts/build_opportunity.py`.
- Bitcoin Arcade (`/games/` + seven 3D games): `scripts/build_games.py` (hub, built, git-ignored), `scripts/build_arcade.py`
  (names, texts, `games/<id>/index.html`), `assets/arcade/` (engine `core.js`, `kit.js`, shared words `strings.js`),
  `games/<id>/game.js` (each game and its five languages), `scripts/arcade/` (Blender models, physics; `node
  scripts/arcade/tower_check.mjs` proves the demolition jobs). A game's own text key must not reuse a shared key of
  `strings.js` unless it means to replace it. Posters are cached by name: a changed poster needs a new file name.
- Menu (header + footer of every page): `scripts/chrome.py`, groups of `(path, icon, title L(), description L())`.
  **The top menu is a recessed track with a glass lens (owner's reference clip, 2026-11-14):** `.ek-ink` in
  `assets/ui2.js` (motion, drag, ← →) and the `.ek-lens` block in `assets/nx.css`. The words keep their old spacing —
  the lens overhangs them — so the header's fit-to-width steps are unchanged; keep it that way.
  The same lens rides every other group of choices — footer quick links, columns, legal line, social icons, app badges,
  and inside the full-screen menu the categories, their items, the language switch, apps and social: `glass()` in
  `assets/ui2.js` + the `.ek-gl` block in `assets/nx.css` (v3 only).
  **The footer is short on purpose (owner's brief, 2026-11-13):** four layers — seven quick links (`FOOT_QUICK`), four
  columns of five (`FOOT_COLS`), brand + social icons + app badges, the legal line. It is not the map of the site any
  more (the header menu is; «همهٔ بخش‌ها» in the legal line opens it). A new page goes in `NAV`, not in the footer.
- Site assistant knowledge: `scripts/assistant_kb.py` `FEATURES` (path, bot keys, extension tab) → `build_assistant.py`.
- `/market/` (live market workspace): static `market/index.html` + `assets/pro/*.js|css` + `assets/vendor/lwc5.js`;
  strings in `assets/pro/i18n.js` (fa, ckb, ar, en; `tests/test_pro_i18n.py` checks them); calendar data
  `data/ecocal.json` from `scripts/ecocal.py` + `ecocal_tr.py`; bot side `scripts/bot_pro.py`. Tests: `tests/test_pro_ind.py`,
  `test_pro_i18n.py`, `test_ecocal.py`, `test_bot_pro.py`, `pro_e2e.js` (`ONLY=phones|ar` runs one block).
  **47 languages and the visitor's own currency (owner, 2026-11-15).** The languages: `scripts/pro_langs.py` is the
  table (the owner's list and URL paths: /cn/, /tw/, /iw/, /jp/, /kr/, /gr/, /cz/, /se/, /br/, /cat/ …; menu order Kurdish
  first, English last) and writes `assets/pro/langs.js` (+ the time-zone → country → currency tables from
  `scripts/pro_cldr.json`, CLDR via babel; `--check` / `tests/test_pro_langs.py`). The site's four keep living at `/market/`
  with their hand-written strings; the other 43 each have `/market/<code>/`, built in CI (git-ignored) by
  `scripts/build_market_l10n.py` from the template and the translation cache `data/pro_l10n/<code>.json`, which
  `scripts/pro_l10n.py` fills with the site's free Gemini key a few batches a run (owner's choice: free, automatic;
  checked for placeholders, tags, names, script; `FAIL_MAX` stops endless retries; page text first). **A new English
  string in i18n.js is translated by itself on the next runs — add only fa/ckb/ar/en by hand.** A language is indexable
  (sitemap, hreflang) only once its page text is translated; until then noindex. No ar.js on those pages (`data-noar`).
  `chrome.js`/`ui2.js` show the English menus there; the header's one-button switch opens the 47-language list.
  The currency: `assets/pro/fx.js` (choice + own rate in `ek_pro_fx`; default = the country of the browser's time zone,
  Persian and Kurdish stay in toman, Iraq → dinar) and `markets.js` (`<COIN>_<CUR>` = Binance bar × the rate at the
  bar's middle, exactly as `_IRT`; `USDT_<CUR>` = the daily rate as a chart; USD = plain USDT pairs). Rates:
  `scripts/fx_rates.py` (update.yml step) → `data/fx/<CUR>.json` (one value a day per USDT: ECB since 2017 for its ~30
  currencies, exchange-api since 2024-03-02 for the rest, × that day's dollar value of a tether; rewritten weekly) and
  `data/fx/latest.json` (the last 14 days of all, daily). No rate before a currency's first day — those bars are left out.
  Tests: `test_fx_rates.py`, `test_pro_l10n.py`, `test_market_l10n.py`, `test_pro_langs.py`, `pro_e2e.js` `ONLY=fx|langs`.
- Market map — `/heatmap/` `/bubbles/` `/money-flow/` `/liquidity/` `/etf/` (one app, five addresses): static pages
  from `scripts/build_mm.py` (then `chrome.py`), engine `assets/mm/{i18n,core,heat,bubbles,space3d,panel,flow,liq,etf}.js`
  + `mm.css`, three.js only when 3D is asked for. Data: `scripts/mm_data.py` → `data/mm.json` (top 250, 9 timeframes,
  sectors), `data/mm_flow.json` (Binance taker flow per window, depth bands, stablecoins), `data/logos/atlas-<hash>.webp`
  + `atlas.json` (the name changes with the content: the service worker keeps pictures by path); `scripts/etf.py` →
  `data/etf.json` (Farside ETF flows, CoinGecko treasuries). Strings `assets/mm/i18n.js` (fa, ckb, ar, en). Bot side
  `scripts/bot_mm.py` (section `mmap`). Tests: `tests/test_mm_data.py`, `test_etf.py`, `test_mm_i18n.py`, `test_bot_mm.py`,
  `mm_e2e.py` (`python3 tests/mm_fixture.py /tmp/mmfx` first; `ONLY=heatmap|bubbles|flow|liq|etf|arlayer|langs`).
- Telegram bot: labels in `scripts/bot_menu.py` `S` (fa, ckb, kmr, ar, en) and `GROUPS`; reality sections in
  `scripts/bot_reality.py` `SECTIONS`; other sections in `scripts/refbot.py` `SECTIONS` via `scripts/bot_data.py`.
  The bot restarts from main about hourly, so menu changes go live on their own.
- Workflows: `update.yml` (data + full rebuild + deploy; add data steps with `continue-on-error: true` and page builders
  near the end), `pages.yml` (light rebuild, dispatched by the bot).
- Data: `data/posts.json` (archive), `impact.json` (post outcomes), `trackrecord.json` (tested channel record),
  `ledger.json`, `scanstats.json`, `scanlog.json`, `market.json`, `score.json`, `brain.json`, `friction.json`, …
- Learning: the academy's content is `scripts/academy_content/f<n>.py` (65 lessons, 195 cited sources in f1–f4 and f13);
  `/learn/` and `/glossary/` come from `scripts/learn_data.py` inside `build_pages.build_learn()`. **`/map/` is the view
  over all of it** — `scripts/build_map.py` + `scripts/map_data.py` (Kurdish titles and the map's own strings) +
  `assets/map.{css,js}`, and it writes `data/map.json` for the bot. The map holds no teaching content of its own: it
  collects what already exists and checks every internal link against the built tree, so adding an academy faculty
  grows the map by itself. Put new Kurdish lesson titles in `map_data.LES_CKB`.

- **The Observatory — `/charts/` and one address per chart** (owner, 2026-11-13: "everything Glassnode, CoinGlass and
  CryptoQuant offer", built in stages — see the Log and the Backlog): static pages from `scripts/build_obs.py` (it puts
  the header/footer/CSP in itself; its folders join `chrome.STATIC` by `build_obs.folders()`, the sitemap by the same
  list, and the assistant by `build_obs.catalog()`), app `assets/obs/{i18n,core,src,liqmodel,liq,ts,deriv,optmath,opt,
  chainmath,chain,flowmath,flow,prem}.js` + `obs.css` (bump `V` in build_obs.py and `OB.V` in core.js with every
  change). `core.js` holds the shell, the tabs
  (`OB.PAGES` = the builder's `PAGES`, the i18n test checks it) and the toolbar pieces every view uses (`OB.ui`: coin
  picker, segments, actions). `src.js` reads public data in the visitor's browser — Binance futures, Bybit, OKX,
  Bitget, Hyperliquid (POST), Gate (every host is in the CSP's connect-src) — and brings everything to one unit:
  price per coin, size in coins (1000PEPE → PEPE × 1000, kPEPE likewise), funding per 8 hours from each contract's
  OWN interval (never assumed: Bitget's comes from a second list, and without it the rate stays empty).
  `liqmodel.js` is the liquidation-level model: pure, documented at its top, never changed without
  `node tests/test_obs_liq.js`. `ts.js` is `OB.TS`, the time-series chart of the other pages: stacked panes on one
  time axis (two measures never share a pane), line/area/step/bars/candle, legend switches, crosshair, zoom, PNG.
  `deriv.js` = open interest, funding rates, long/short. `optmath.js` + `opt.js` = `/charts/options/` (Deribit's public
  book, DVOL and delivery prices read in the browser; `OB.Bars` is its bar chart over strikes and expiries).
  `chainmath.js` + `chain.js` = `/charts/mvrv/`, `/charts/exchange-flows/`, `/charts/network/`, `/charts/bitcoin-cycle/`:
  they read `data/obs/chain_<btc|eth>.json`, one value a day per column, written by `scripts/obs_chain.py` (update.yml
  step, Coin Metrics community API, at most every 3 hours; CC BY-NC, the pages name it) — everything else (realized
  price, NUPL, Z-score, Puell, the moving averages, ranks) is derived in `chainmath.js`, whose head is the list of
  definitions. `obs_chain.summary()` is the same arithmetic in Python for the bot (`data/obs/chain_now.json`);
  **change one and you change the other** — `tests/test_obs_chain.py` runs both on the same file and compares every
  figure. The bands on those charts (MVRV 1 / 3.7, Mayer 0.8 / 2.4 …) are conventions, shown with the share of history
  at or below today's value; the pages never turn them into a verdict.
  `flowmath.js` (pure; its head lists the definitions; `node tests/test_obs_flow.js`) + `flow.js` =
  `/charts/liquidations/` and `/charts/cvd/`; `flowmath.js` + `prem.js` = `/charts/basis/` and `/charts/stablecoins/`.
  *Liquidations:* Gate's `futures/usdt/contract_stats` read in the browser — hourly rows where a bar is complete,
  Gate's own 4-hour rows before that (to about 11 months); its daily rows are NOT used (whole days are empty in them);
  its open interest counts both sides and is halved; its statistics stop now and then for every contract at once, so
  the empty period and the one before it are found on BTC_USDT's rows (zero taker volume there cannot be real) and
  those bars are drawn pale and counted, never filled. OKX's public liquidation orders give the last 24 hours only;
  they are paged with care for orders sharing a millisecond (`okxAfter` / `okxStep`), but OKX's list itself leaves
  orders out in dense bursts, differently for every cursor — so its sum is shown as a floor ("at least"), never as the total. *CVD:* taker delta = 2 × taker buys −
  volume; spot from Binance's public mirror (`data-api.binance.vision`), futures from Binance futures klines or, when
  that host does not answer, from Gate's taker sizes — the page says which. *Basis:* the Coinbase premium comes from
  `data/obs/premium.json` (hourly closes of the last 90 days + `summary`, rewritten every hour) and `premium_d.json`
  (daily closes since 2017-08-17, rewritten once a day), written by `scripts/obs_premium.py` (update.yml step;
  Coinbase Exchange BTC-USD / ETH-USD / USDT-USD and Binance spot candles, closed candles only; the premium itself is
  divided in the page, so every figure can be checked against the two exchanges); the perpetual's premium index is
  Bybit's, read in the browser; the futures curve is Deribit's (a yearly basis is not worked out for an expiry nearer
  than two days). *Stablecoins:* `data/obs/stables.json` (one value a day in millions of dollars: all dollar
  stablecoins, USDT, USDC, Bitcoin's market value, SSR; rewritten only when a number changes) and `stables_now.json`
  (the summary and the coin list) from `scripts/obs_stables.py` (update.yml step, DefiLlama; a row stamped D+1 is the
  supply at the end of day D; Bitcoin's value comes from `chain_btc.json`, so the SSR can be a day behind the supply
  and the tile then names its day). The `summary` blocks of those files are what the tiles and the bot show;
  `python3 tests/test_obs_flowdata.py` runs both steps against pretend sources in the real formats
  (`tests/obs_fakes.py`) and then runs flowmath.js on the written files: page arithmetic = summary. The hub's `HUB["todo"]` in build_obs.py is the
  honest "not built yet" list: move an item into `HUB["secs"]` only when its page exists. (The hub also used to list
  what no free source gives — SOPR, HODL waves, CDD, per-exchange reserves; the owner had that list removed on
  2026-11-14. Do not put it back, and still never fake those figures.) Bot: `scripts/bot_obs.py` (section `obs`: one Web App button per chart, in the order of the
  site's tabs, and the day's figures from `obs/chain_now.json`, `lab.json`, `obs/stables_now.json` and
  `obs/premium.json`; a premium older than six hours is left out). Tests: `node tests/test_obs_liq.js`,
  `node tests/test_obs_chain.js`, `node tests/test_obs_opt.js`, `node tests/test_obs_flow.js`,
  `python3 tests/test_obs_chain.py`, `python3 tests/test_obs_flowdata.py`, `python3 tests/test_obs_i18n.py`,
  `python3 tests/obs_e2e.py` (`ONLY=data|heat|map|oi|funding|ls|hub|langs|errors`; the exchanges are mocked in their
  real formats and units, so totals, shares and 8-hour rates are known in advance), `python3 tests/obs3_e2e.py`
  (`ONLY=options|chain|cycle|langs|errors|hub`; Deribit mocked with a book worked out by hand, the on-chain files built
  by obs_chain.py itself; the site's service worker is blocked there because it would fetch `/data/…` past the mock),
  `python3 tests/obs4_e2e.py` (`ONLY=liq|cvd|basis|stables|langs|errors|hub`; Gate, OKX, Binance, Bybit and Deribit
  mocked in their real formats with holes and same-millisecond orders planted, the premium and stablecoin files
  written by the real CI steps from `tests/obs_fakes.py`), `python3 tests/test_bot_obs.py`.
- `/world/` — **«جهان زنده»** (owner's request 2026-11-15: "like worldometers.info, a different, more attractive design, able to
  produce posts for social media"). Static page `scripts/build_world.py` (writes `world/index.html` and
  `assets/world/facts.json`; "world" is in `chrome.STATIC`, NAV «تحلیل» first item, sitemap), app
  `assets/world/{math,i18n,world,studio}.js` + `world.css` (bump `V` in build_world.py AND world.js with any change; studio.js
  loads on the first «ساخت پست»). **Every counter is a publisher's figure**: `scripts/world_data.py` `FACTS` (UN WPP 2024,
  IMF WEO Oct 2026, SIPRI, WGC, Energy Institute, IEA OMR, Global Carbon Budget 2026, GFW, WHO, UNAIDS, UN IGME, ITU) —
  each with publisher, title, URL, date and year; a yearly total is spread evenly over the visitor's calendar year/day and
  the card says «برآورد ۲۰۲۶» / «با آهنگ سال ۲۰۲۵». Worldometers' unsourced counters (tweets, blog posts, newspapers …)
  were left out on purpose. **Update FACTS when a publisher releases a new edition** (UN WPP next: July 2027; GCB every
  November; SIPRI April; WGC end of January; EI end of June; IEA OMR monthly). Bitcoin is not modelled: issuance from the
  real block height and the subsidy schedule (`math.js` = `world_data.py`, `tests/test_world_data.py` compares them).
  Live: `data/world.json` (update.yml step after etf.py): tip, first block of the UTC day/year (mempool.space, the marks
  once per day/year), US Treasury Debt to the Penny (every 6 h; the page runs on from the last figure at the 91-day pace and
  says so), crypto totals from mm.json. The studio draws 1:1, 4:5, 9:16 and 16:9 images in three colour themes and four
  languages, with a caption ending in four hashtags; it only downloads/copies/shares — nothing is posted by the site.
  Bot: `scripts/bot_world.py` (section `world`, analysis group; Web App button). Tests: `tests/test_world_data.py`,
  `test_world_i18n.py`, `test_bot_world.py`, `world_e2e.py` (offline Chrome, sources mocked; screenshots in /tmp/wlshots).
- **"Deep" — the depth layer of every page except the homepage** (owner, 2026-11-13; it is part of the visual identity
  now, like the homepage stage): `assets/deep.css` (a fixed sky behind the page: stars, the warm light above and the
  cold one to the side, a floor that runs to a lit horizon; glass surfaces; the candle before section titles; the lit
  footer edge; the 404 orbit) and `assets/deep.js` (blocks arrive on scroll, light under the pointer, reading-progress
  line, rail of sections on wide screens, Ctrl/⌘+K search with live results). The switch is in `scripts/chrome.py`
  (`DEEP_VER`, `DEEP_OFF` = `battle|market|kids`, class `ek-deep` on `<html>`, interface v3 only). Colours are the
  brand's own; nothing moves under `prefers-reduced-motion` or `.nx-lite`. A new card class gets the glass by adding
  it to the two `:is(...)` lists in deep.css (and to `LIT` in deep.js for the pointer light). Bump `DEEP_VER` with
  every change. Test: `python3 tests/deep_e2e.py <built tree>` (needs a built copy; see its docstring).
- `scripts/seo_struct.py` — last build step after `seo_tidy.py` (both workflows): adds a BreadcrumbList, the default
  preview picture, a canonical and a WebPage block to every indexable page that lacks one, on the built tree only.
  Test: `python3 tests/test_seo_struct.py`.

- `/battle/` — «نبرد من», the live market as a 3D battle (three.js r128). The model kits are `battle/gfx3.js` to
  `gfx6.js` (units, environment, navy, carriers and robots). The engine is `battle/battle.js` (WORLD, ARMY, FX, CINE,
  THREATS, DIRECTOR, HUD) and ground navigation is `battle/nav.js`. Raise the `?v=` tags in `battle/index.html` with
  every change. Before shipping, run `tests/battle_ground.py`, `tests/battle_geometry.py` and `tests/battle_navy.py`
  (harness: `tests/battle_harness.py`).

- `/kids/` — **Bitcoin for Juniors** (6 modules, 21 activities, ages 8-12; fa · ckb · en). Lesson text lives ONLY in
  `content/b4j/{en,fa,ckb}/**.md` (see `content/b4j/README.md`, provenance in `content/b4j/SOURCE.json`);
  `scripts/b4j_md.py` parses it and proves each translation has the English block skeleton; `scripts/build_kids.py`
  renders the pages (output is git-ignored and rebuilt by `update.yml` / `pages.yml`); `scripts/kids_check.py` checks
  the built pages; `scripts/b4j_check.py` checks the translations; `scripts/b4j_import.py` re-imports the English from a
  clone of `MyFirstBitcoin/mfb-curriculum` (run with `python3 -I`; asserted repairs; writes SOURCE.json). UI strings and the
  About page are in `build_kids.py` (`UI`, `page_about`). Bot screen: `bot_learn.kids_screen` (links only). Nav entry:
  `chrome.py` (`/kids/`). Old addresses `/kids/start|money|chain|safe|chart|studio/` are small redirect pages.

- **Trade journal and the trader's own tools** (owner, 2026-12-24; everything in the visitor's browser, no exchange key, no AI cost): `/journal/`
  = `scripts/build_journal.py` (VER) + `assets/journal/` (`core.js` arithmetic and file readers, `candles.js` a trade's candles, `words.js`
  every word, `app.js` the page; modules join through `window.JXMOD.push(function (X) {…})`: `arc.js` a plan's life, `look.js` the full chart of a
  trade, `model.js` the scaled-entry model). `/notes/` = `scripts/build_notes.py` + `assets/pad/` (the handle and key N come from `chrome.js`).
  Strategy lab in plain words = `assets/strategy-words.js`, `strategy-plus.js`. Levels with their own record on /market/ =
  `assets/pro/levels-core.js`, `levels.js`. Calendar day types = `calendar/days.js`, `scripts/build_daytypes.py`, `data/day_types.json`.
  Keys `ek_jx_*`, `ek_pad*`; pictures stay in IndexedDB. Tests: `tests/test_journal*`, `test_strategy_*`, `test_levels*`, `test_pad.mjs`,
  `test_calendar_page.mjs`, `test_daytypes.py` (the .mjs ones take a folder with jsdom as argument).
- **The drawing board** `/board/` (owner, 2026-12-24: for his classes, "stronger than Microsoft's") = `scripts/build_board.py` (VER, the same number as `BV` in
  `assets/pad/board.js`) + `assets/board/`: `core.js` (arithmetic; every element from a file, a paste or an old version is read back field by field), `draw.js`
  (its look), `app.js` (`EKB.open`: tools, pages, presenting, saving), `store.js` (IndexedDB `ek_board`: boards, pictures, own templates, earlier versions, a
  bin of 30 days), `market.js` (real candles from `/data/ohlc` and `/data/fxo`, the newest from Binance's or OKX's public data), `templates.js` (46 ready pages by subject, a function plotter), `pdf.js`
  (own PDF writer; reading uses Mozilla's pdf.js in `assets/vendor/pdfjs/`), `words.js` (fa, ckb, en), `page.js` (the list on /board/). One board on the
  whole site: the note pad's button opens the same one through `assets/pad/board.js` and keeps a light copy (28 KB) in the note for the account's sync.
  Drawing together (`live.js`) and boards on other computers (`cloud.js`) need our own service `server/board/` (installer `server/board.sh`, helper
  `entekhab-board` on Contabo): both buttons show only while it answers `/health`. Everything is sealed in the browser: the class code travels behind «#»,
  the box key `ek_board_box` with the account of /me/; the service sees names of nothing. Who may draw is the service's word; a student changes only
  that student's own. A missing board in the box never removes one here, only a «gone» mark does. Tests: `node tests/test_live.mjs`, parts `class` and `cloud` below.
  Heavy files come only when a board opens, then stay for use without internet. Tests: `node tests/test_board.mjs`, `tests/test_pad.mjs`, and in a real
  browser `PW=… node tests/board_e2e.mjs <build>` (mouse, touch, three languages, 5000 strokes, files out and in, no internet).
- **The shared space** `/floor/` (owner, 2026-12-24: "open it") = `scripts/build_floor.py` (VER) + `assets/floor/` (`floor-core.js` the protocol and
  every rule, `floor.js` the page) over the chat's own public relays (`data/chat/relays.json`, `dm`). **The switch is `data/floor/site.json`**: `"on": 0`
  closes it for everyone, `mods` = public keys that may hide a post or a writer for everyone from the page, `p`/`h`/`w` = hidden keys, posts, words.
  Only the owner changes that file. Never publish a test post on the real relays; tests run on a pretend one: `tests/test_floor.js`,
  `tests/test_floor_page.mjs`. One visitor = one name on the whole site (`ek_chat_nick`: /me/, the chat, /floor/); who one is on the floor
  (`ek_floor_ids`, `_me`, `_mine`, `_fol`, `_block`, `_desk`) goes with the optional account, everything ending in `_cache` never leaves the device.
  «My space» shows all trading parts in one card (`renderDesk` in `me/mine.js`, `tests/test_me_desk.mjs`).
  Files and links there go through `assets/floor/shield.js` (`tests/test_shield.js`), which asks the /safety/ checker (`server/guard`) and nobody else:
  a file is clean only when the antivirus itself said so, is checked before it goes out and again at the reader before it opens, and travels in parts
  over the relays; links outside `G.KNOWN` carry the checker's mark. Private messages are never sent to it. Do not loosen any of this. `server/guard`
  v7 adds `/guard/seen` (`tests/test_guard_seen.mjs`): the site works without it, with it readers see our own server's word before they open a file.
- **The chat's wallet** (`/chat/#wallet` opens its guide) = `assets/chat/wallet.js` + `cashu.js` (cashu-ts) + `assets/vendor/qrcode.js`, loaded on first
  use from `#ch-wassets`; the guide's texts, the other wallets and their links are in `scripts/build_chat.py` (`GUIDE`, `WALLETS_CASHU`, `WALLETS_LN`).
  A link there comes only from the maker's own site or README, never from a search result. No mint is suggested for real money; the one offered is
  the Cashu project's practice mint (`testnut.*`), shown apart and never in the balance. Money rules: one operation at a time (`lock`), every secret
  written down before it leaves (`S.work`) and asked for again when an answer is lost (`recover`), offline tokens wait in `pend` and are not money
  yet, payments without a result wait in `hold`. Test: `PW=<folder with playwright-core and @sparticuz/chromium> node tests/wallet/e2e.mjs`
  (`ONLY=basics|lost|fees|nearby|looks`), against a mint in memory: never test with real money.

## Backlog (top = next)
- **The Observatory, next stages** (owner's request 2026-11-13: "everything Glassnode, CoinGlass and CryptoQuant
  offer"; see the Log entries of that day; one page per run is fine). Each is a page under `/charts/` built with
  `scripts/build_obs.py` + `assets/obs/`, moved from `HUB["todo"]` to `HUB["secs"]` when it exists. Done (fifteen charts, stage 5 on 2026-11-14): liquidation heatmap and map, real
  liquidations day by day (since 2023, with the site's archive), Hyperliquid's real positions, open interest, funding,
  long/short (with Gate's real account counts), CVD, basis and the Coinbase premium (with the curve's history since
  2019), options (with the smile and term structure), MVRV / realized price / NUPL, exchange reserves and flows,
  stablecoins and the SSR, network and miners, the Bitcoin cycle. `HUB["todo"]` is empty: nothing of the three sites'
  free features is left unbuilt. Possible next, if the owner asks: Hyperliquid coverage beyond ~1,800 accounts (a
  rotation over several runs, with each position's age shown), the curve history for other assets Deribit lists.
  **Which hosts answer from the owner's own connection (measured in his browser, 2026-11-14):** Gate,
  OKX, Bybit, Deribit, `data-api.binance.vision`, DefiLlama and Coin Metrics do; no `*.binance.com` host (fapi, api,
  www) and not `api.exchange.coinbase.com` — so whatever must work for him is read from the first group or by CI,
  and a page that uses Binance futures needs a second source (the CVD page falls back to Gate).
  **Not possible without a paid source — never fake (the hub no longer lists them: owner's choice, 2026-11-14):** SOPR, CDD, HODL waves, long/short-term
  holder supply, per-exchange reserves, miner flows. BGeometrics' free API has them but its terms forbid passing the
  data on. For the owner to decide, not the loop: the channel's own market analysis (`scripts/onchain_data.py`,
  `UNSEEN`) still declares MVRV, NUPL and exchange flows as "not available" — `data/obs/chain_now.json` now has them,
  but feeding them in changes what the bot posts.
- **Why four regimes? BIC model selection on /regime/** (owner's repo list 2026-11-10, idea from DaruFinance/strategy-regime):
  fit K = 2..6 in regime.py (same features, same seeds), publish log-likelihood, parameter count and BIC per K, and
  say on the page whether K = 4 is the BIC choice. Check the CI run time first: today's fit is 4 seeds × 120 iterations.
- **Combined alerts in /me/ and the bot** (owner's comparison file, 2026-11-10): one alert that fires on price AND
  regime AND a scanner finding on a watched coin (e.g. "SOL scanner bullish while the confirmed regime is not bear").
1. **Owner's site review (2026-11-09, received as a document mid-run) — work top-down:**
   - **Broken images — done 2026-11-09** (slice 1: site-wide hide-on-error; slice 2 dropped: no page renders the
     Persian-feed images — `news.js` `noPic` shows Persian news text-only by the owner's choice, and a full build has no
     Iranian-CDN `<img>` anywhere — so caching them in CI would buy nothing). Re-open only if a page starts showing them.
   - **Regime radar stability:** the HMM flips regimes too fast. Add an explainable rule layer (Mayer Multiple, MA200
     slope, weekly RSI, funding z-score) + multi-day hysteresis. Needs the trackrecord.py-style synthetic tests.
   - **Scanner plain-language "why this coin?"** per finding + a "send to roundtable" button.
   - **User strategy lab:** personal rule backtest + permutation test + walk-forward (big; slice it).
   - **/predict/ engagement:** 0 participants on site; show results/leaderboard on the site itself.
   - Medium/low from the review: home-page weight (lazy-load, lighter star animation on mobile), roundtable seat
     history once ≥5 votes, archive search/filter, mobile layout of terminal/lab, onchain/whale caching, a11y
     (alt/contrast/keyboard), mixed UTC/Jalali dates.
2. **`/today/` — per-day snapshots.** Done 2026-11-08 (pages + bot link, which appears by itself from the 2nd recorded day).
3. **The founder and the nightly class.** Home strip (2026-11-07) and `/class/` page + bot section (2026-11-07) shipped.
   Remaining: books/workshops — **blocked on facts** (posts.json has no book titles or syllabus; don't invent them).
5. **Directional study.** Slices 1–2 shipped 2026-11-08 (`stance.py` → `stance.json`; `direction.py` → `direction.json`,
   section on `/track-record/` + bot line). Greeting-quote guard shipped 2026-11-08. Remaining:
   once ≥30 *bearish* days exist, report bullish/bearish days separately (now 65/6 of 71 days, so the test mostly measures bullish days).
6. **Site ↔ bot identity** — design done 2026-11-08; build in slices:
   - Facts: the site's watchlist is `localStorage['ek_watch']` (JSON list of symbols, star buttons from
     `build_pages.WATCH_JS`; read by `assets/news.js`). The bot already routes `?start=s_<section>` (refbot.py ~1161)
     and has per-user alert state (`bot_watch.py`, `refbot.watch_loop`). No server, no accounts: the link is the identity.
   - **Slice A shipped 2026-11-08 (read-only variant):** the bot has no per-user coin list (`x["watch"]` is the tether
     alert), and the guardrail limits the bot to read-only sections, so `w_` shows a market.json snapshot of the coins
     (`scripts/bot_wlink.py`, self-test `python3 scripts/bot_wlink.py`) instead of storing them. Original plan below.
   - Slice A (site→bot, one-way, user-initiated): a "send my watchlist to the bot" pill wherever stars appear →
     `t.me/<bot>?start=w_BTC-ETH-SOL` (Telegram limit: 64 chars of `[A-Za-z0-9_-]`, so ≤ ~12 symbols; longer lists
     are cut with a visible note). Bot: on `w_` show the parsed list and an "add these to my watchlist" button — the
     user confirms, nothing is posted anywhere. Validate symbols against the bot's known coin list; unit-test parsing
     (empty, junk, >64 chars, duplicates, lower-case).
   - **Slice B shipped 2026-11-08** (home `/?w=` + `assets/wimport.js`, not `/news/`, which does not exist). Original plan:
     Slice B (bot→site): bot "open my list on the site" button → `https://entekhab.net/news/?w=BTC,ETH`; the site merges
     `?w=` into `ek_watch` only after a click on "save to this browser" (no silent overwrite).
   - Not planned: secrets/tokens in URLs, cross-device sync server, any change to broadcasting.
7. **Owner action, not for the loop:** stray branch `ck-push-test` (left by a push test on 2026-11-07). The proxy
    cannot delete refs and the safety gate refused deleting it from the GitHub UI; the owner can delete it from the
    repository's Branches page. Harmless meanwhile (it points at a commit already on main). Do not retry.

## Log (newest first)
### 2026-12-27 · Every program of the download page and the bot, up to the site of today (owner: «برنامه های قسمت دانلود اپ رو کامل آپدیت کن … همه رو هم چک کن بدون مشکل باشند … آپدیتهای سایت رو در ربات تلگرامی هم اضفه کن»)
- **Android 1.6.0** (`android/README.md`). The update button never worked in any version up to 1.5.0: the app owns the entekhab.net links, so Android gave it its own download back, over and over. Saving a CSV or a backup failed as well. Both are cured in 1.6.0 and, for phones that still have an older one, by the site itself (`OLD`, top of `assets/chrome.js`: the page fetches the newer app and saves it): **that part stays as long as 1.5.0 is in use.** Also new: several files at once, any kind of file, calendar links, the microphone for the chat's voice messages and the board's recording, on those two pages alone.
- **Windows 1.4.0**: calendar links, the microphone on the same two pages after the app asked in the reader's language. A refusal used to be kept by WebView2 for the whole site (`SavesInProfile`); it is cleared once.
- **Without internet** (`sw.js`, `codeOf`): the journal, the shared space, the board, the notes, My space, the calendar, the station, the trader's path and the encyclopedia opened without their scripts, because only `/assets/…` in double quotes was saved. Now every script and style sheet a page names is, and it is asked for again when its `?v=` changes. **A file that a script fetches by itself has to be named in `WITH`; a data file a page cannot do without, in `WARM_DATA`.** Test: `tests/offline_live.mjs` (branch `check-offline…`), really cut off; Playwright's `setOffline` leaves the worker online.
- **Bot** (`scripts/bot_site.py`): «تازه‌های سایت», «فضای من», «جهان انتخاب» and the games, in five languages. A new feature of the site = one entry in `NEW`. The bot's pages showed nothing in Telegram's web version (our own frame guard); they do now, in web.telegram.org's frame only (`TGF`, `tests/tg_frame_live.mjs`).
- **Extension 1.12.0**: looked through and tested again; nothing of the site's changes concerns it, so its number stays. **iPhone, Mac and Linux** are the site itself; their shortcuts open the market, My space, the board, the chat and the journal first.
- /privacy/ said the Android app asks for the internet only; it lists every permission and why now.
### 2026-12-26 · Security in the browser extension and the Windows app (owner: «برنامه اکستنشین ها باید تونایی امنیت را بتونن انجام بدن … برنامه ویندوز هم باید مثل برنامه اندرویدی بخشهای مختلف امنیت اجرا بشه»)
- **Extension 1.12.0**, tab «امنیت», three switches, all off until the reader turns them on, each asking the browser for its own permission at that moment: phishing and scam sites (`webNavigation`), protection inside pages (all sites), downloads (`downloads`). Code: `sec.js` (the engine, also run in Node), `secbg.js`, `pageguard.js` (inside pages; takes the page for an enemy), `guard.html` (the stop page), `check.html`. Why each permission, and the store texts: `chrome-extension/README.md`. A visited address is compared on the device; two bytes of its fingerprint are all that may leave it, and nothing is stored.
- **THE LOGO RULE holds for all of it:** no badge, no `setIcon`, nothing over the logo; `tests/test_extension_logo.py`.
- **Windows 1.3.0**, the security window: `windows/README.md`. It shows and uses Windows' own protection and never calls itself an antivirus. What Windows does not say is shown as "could not be read", never as fine, and then there is no score.
- **Checker v8** (`server/guard`): version 6 on the server ran out of its 384 MB while loading the lists and started over and over, so /safety/, the Android guard and the extension's list were mostly without an answer. Lists are now read line by line and kept as fingerprints only (about 100 MB). Live since 2026-12-27 01:08 UTC (858,614 names, 105 MB, no restart). After any change on the server push to the branch `check-checker`: `checker-live.yml` tries the live page, the published extension and the published Windows app. MalwareBazaar's public list is gone (410), so file fingerprints rest on VirusTotal; the words say so.
- Tests: `extension-guard.yml` (real Chrome and Firefox on harmless pages, hostile ones too), `windows-app.yml` (four machines at once: the app, the security window as administrator and as an ordinary user, install and uninstall). Both programs were read once by somebody who had not written them; what that found is fixed.
### 2026-12-26 · The header does not move with its price (owner: «اندازه این منو باید ثابت باشه متحرک بشه نه اینکه هر ارزی عوض میشه اونم حرکت کنه»)
- The price chip was as wide as the market it showed (178 to 211 pixels), so every four seconds the tools' capsule changed its size and the menu moved. `.nx-tick` (`assets/nx.css`) has one width now: 200 px in Persian, Kurdish and Arabic, 212 elsewhere (the system's letters are wider), 184 / 140 / 122 on phones. **Never give it a `min-width` or a width that follows the words.** A new market in `Q` (`assets/nx.js`) has to fit: name + price + change of its longest day.
- The chip is wider than before, so the header's steps for the first paint (`ui2.css`, `html:not(.ekh-f)`) were read again.
- Check: `tests/test_header_still.mjs`, every part of the header on each frame of a full round, five languages, 1920 to 320 pixels, also before the numbers come, without a change of the day, and when the numbers do not come; `header-check.yml` runs it on every change of the header's files.

### 2026-12-26 · /market/: the chart layouts and what is kept in step, as in TradingView (owner: «اینها رو بررسی کن ببین درست اجرا میشن»)
- **Sync** (`syncOne`, `syncTime`, `syncJoin`, `crossPut`, `setSync` in `assets/pro/app.js`). The chart that leads is the one last touched, picked or not. *Time*: every chart shows the same moment with its own zoom; a click on a candle brings that moment to the others. *Date range*: the same dates on every chart, scrolled or zoomed in any of them (not for Renko and the other types without a time axis, as in TradingView). *Crosshair*: led only by the chart under the pointer, the same price where the coin is the same, and the row of numbers of every chart tells that candle. *Symbol* takes the exchange with it; *timeframe and type* copies both the moment it is ticked. A moment is counted in candles from their opening (`syncView`), so it has one place on every timeframe: never go back to `setVisibleRange` for this.
- **Layouts**: a change of layout keeps the charts that stay, with their zoom (`buildGrid(true)`), and the chart in use is never the one that goes; new charts open with the first one's indicators. Borders are dragged (`splitters`, kept in `st.sz`, double click = even), Alt+Enter, Alt+click or the navigation button show one chart alone. Phones: the pictures in the menu show what opens there. The pictures are always left to right, like the charts.
- **Speed**: sixteen charts in step took 31 s for one drag on a runner, now 3 s. The cost was asking the browser for a place (`getBoundingClientRect`) right after writing. Write only what changed, and read places together, once a picture (`plgSoon`).
- A view set on a chart is drawn a picture later, so code that notes the view down and puts it back can undo a range just asked for: `_sr` guards that.
- Test: `tests/pro_layouts.js`, real clicks, in CI on a `keep-*` branch (job `layouts`).
### 2026-12-26 · The domain receives mail, and the web3 copy is smaller
- **Two addresses now forward to the owner's Gmail**, through Cloudflare Email Routing on the free plan: `omid@entekhab.net` and `info@entekhab.net`. The records are Cloudflare's own: three MX on the root, DKIM at `cf2024-1._domainkey`, and the SPF at the root is now `v=spf1 include:_spf.mx.cloudflare.net -all` (the strict `-all` stays, so only Cloudflare may carry mail for the domain). DMARC stays `p=reject`. **This is receiving only.** Sending from an address of the domain needs the sending service's own `include:` added to that one SPF record and its DKIM under its own selector (`cloudflare/account/README.fa.md`). Mail to an address with no rule is refused outright, so a new address needs its rule before anyone is told about it; never add a second TXT with `v=spf1`, because two of them break SPF for every receiver.
- **Web3 backup (`ipfs-backup.yml`), which had failed since 25 Dec: 1072 → 1009 MB, and the limit it was measured against was wrong.** Two things were being kept that no page could show: `/lite/`, the twin of every page, carried the 46 languages the copy drops on purpose, and the pictures of the 1,554 posts whose pages the copy drops. `scripts/ipfs_snapshot.py` now reads every rule of `scripts/ipfs_exclude.txt` twice, for the page and for its twin under `/lite/`, and drops `data/postimg/<id>.*` with its post: 65 MB. The 850 MB limit was set to fit **Pinata's free 1 GB, and Pinata is off** (`PINATA_ON` unset in `scripts/ipfs_publish.py`); the copy is pinned on **Filebase**, free 5 GB with the last two copies kept, so a copy has 2.5 GB. The limit is 1400 MB, to catch runaway growth rather than to fit a plan.
- Checked on a runner from the real Pages build: the CAR packs to 964 MB, all 13 main pages open from a local IPFS gateway, and of 1,167 links on six main pages **none** is missing from the copy. Test it again by pushing to the `check-web3` branch (build and check only, nothing published).
- Next 57 MB, if the copy ever has to be smaller: `tts/`, the voice models that read pages aloud (`.onnx` and `.wasm`, not recordings). The pages open and read without them.
### 2026-12-26 · Cloudflare: pages kept near the reader, its counter off, no mail in our name (set in the owner's account, with his word)
- **One Cache Rule** (Cloudflare, Caching, Cache Rules): addresses of entekhab.net that end in `/` or `.html` are kept at Cloudflare for as long as GitHub allows, ten minutes, and then asked for again. Answers from 400 up are never kept, and neither are data files, sitemaps and feeds. `/chat/`, `/dex/`, `/swap/` and `/time/` are left out in every language: they name their files by fingerprint, and a kept page beside newer files would open broken. **A new page built that way (`integrity="sha384-…"` on our own files) has to be added to the rule.**
- **In that rule the browser's time stays on "respect origin".** The zone's own Browser Cache TTL is four hours (it is what the scripts and styles get); without that line every page would carry it too, and a reader would sit on an old page for four hours.
- **A release is seen up to ten minutes later than before, also after Ctrl+F5.** To look at a page right after a release, ask for it with a question mark of your own (`/market/?x=123`): that address has its own copy.
- Cloudflare's Web Analytics is off. It put a script into every page, which our script policy refused: one error in the console of every page, nothing counted.
- DNS: `TXT entekhab.net "v=spf1 -all"` and `TXT _dmarc.entekhab.net "v=DMARC1; p=reject;"`. No mail is sent from the domain, so nobody else can send in its name either. Before sign-in by mail is switched on, the mail service's DKIM record has to be there (`cloudflare/account/README.fa.md`).
- Live before and after, from a machine in the US: 16 of 16 pages kept on the second visit, asked for again after eleven minutes, `max-age=600` for the browser as before; the counter's script in 12 of 12 visits, now in none. Look again with `[edge]` on the `check-audit` branch (`[edge:11]` waits for the ten minutes to pass).
### 2026-12-26 · «تار و پود» forecasts again (twelfth part of the owner's whole-site check)
- The chance of the running four hours stood still from 08:00 UTC on: `scripts/market.py` imports `scripts/fresh.py` since this morning, and the job of `weave-dir.yml` takes only the files on its own list. The file is on the list now. `tests/test_sparse_checkout.py` follows the imports of every job that takes only some files and names what is missing: **run it after adding an import to a script.**
- Live after the last release: 212 kinds of page on phone and laptop without a jump over 0.1; 14,302 addresses inside the site, none broken.
### 2026-12-26 · The homepage asks for the graphics chip later (eleventh part of the owner's whole-site check)
- The homepage asked the graphics chip its name before its first paint, once a day, because the 3D coin needs the answer: a tenth of a second on a good machine, up to seconds on one that draws without a chip, and Google's own speed test runs on such machines. The answer is asked for after the page has loaded, and the coin waits for it (`w.ekChip(f)`, `assets/nx.js`). A phone always has a chip: it is not asked at all, and its 3D coin starts three seconds after the page has loaded, in a quiet moment; the still coin stands there until then.
- `/charts/dormant/`: the numbers above the chart come with the data and pushed it down by 300 px on a phone (the one page of 212 that still jumped, 0.12); their place is kept by width (`#dm-stats:empty`).
### 2026-12-26 · The lab one section at a time, a header that remembers (tenth part of the owner's whole-site check)
- `/lab/` drew its nineteen sections in one go when the data was there and packed two canvases into picture files nobody had asked for: a phone stood still for a whole second. `renderAll()` draws one section after the other from the top with a breath in between, and a picture is packed when somebody reaches for its link (`png()`). Blocked time on a slowed processor 960 → about 200 ms; the text of every section, the heights and the two downloads are the same as before (compared in three languages).
- **The header keeps the steps it took** (`ek_fit`, and `ek_fitm` for the live market: language, width, number of `assets/ui2.js`, steps) and the small script at the top of every page puts them in force before the first paint. The letters of English and of most world languages are the system's own, so the widths measured on one machine (`assets/ui2.css`) are wrong on another: on the live site the English menu grew by two groups after 0.4 seconds. From the second page on it stands still with any letters.
- Live, after the eighth part: 14,302 addresses inside the site asked, none broken; 6,678 pages, all there.
### 2026-12-26 · The coin settles instead of growing (ninth part of the owner's whole-site check)
- The coin of the home page came in at 86% and grew to its size within a second. For a browser a picture that grows is painted again, larger: the largest picture of the page counted as shown after 2.7 seconds on a slow phone, though the reader saw it after 1.6. It comes in at 105% now and settles (`@keyframes nx-coin`, `assets/nx.css`): 1.7 seconds. **An entrance for a page's main picture or heading never starts smaller than it ends.** 105 kinds of page looked at on phone and laptop: the main picture stands within half a second of the first one everywhere but /battle/ (a note for browsers without a graphics chip) and /station/ (the story comes after the start screen, by design).
### 2026-12-26 · The personal page's first line, the last empty labels, a renamed fund (eighth part of the owner's whole-site check)
- `/me/` opened with «…» where the line of the day belongs: on a slow phone the line came after 4.2 seconds, behind the scripts and the list of a thousand lines. `scripts/prefill.py` writes the day's line of the release into the page in three languages (`quote()`, the bot's own day index), `assets/early.js` shows the reader's own, `me/mine.js` keeps it while it is still today's. Now it is there with the first picture (1.7 seconds), and its place has its real height from the start.
- `prefill.py` also fills the labels that hold no Persian letter (the heading of /developers/, the tags of /indicators/, two numbers of /bitcoin/): 623 labels, none left empty.
- `/etf/`: ARKB became **TBIT** (21shares Bitcoin ETF, Cboe) on 2026-12-15; the table showed the new ticker without a name. **When a new ticker stands there with a dash, look its sponsor up and add it to `FUNDS` in `scripts/etf.py`.**
### 2026-12-26 · Small pictures in every release, a personal page that does not fall and rise (seventh part of the owner's whole-site check)
- **The full release made the small WebP copies after the pages.** `build_pages.py` names a copy only when it is there, so the 290 posts with a dossier picture asked for the original (364 KB on average, 92 as WebP, 37 at half width) after every full release and for the copy after every light one. The step stands before the pages now, in both files; `tests/test_pictures.py` keeps the order. The light release reads the kept copies now instead of compressing all 400 pictures again (90 to 110 seconds of every run). The pictures of `/onchain/` have copies too (184 → 50 KB), and the first picture of `/onchain/` and `/dossier/` loads first instead of last (`card_img()`).
- **/me/**: the place held for the account box was an animated `min-height`; Chrome dropped it for a moment in one visit of eight and the page fell and rose by 180 px. It is a plain height now, measured on the live box at eighteen widths in three languages; if the box never comes, `me/mine.js` closes the place after eight seconds. **Do not hold a place with an animation.** A small script stood in the middle of the page's top part and waited for the style sheets, so the first picture showed half of it: such a script belongs in the head. Forty-eight loads after: no dip, jump 0.001 in Persian, 0.017 in English (0.2 to 0.36 before, live).
- /today/: links inside a sentence are underlined, not only coloured (accessibility).
### 2026-12-26 · A header that stands still (sixth part of the owner's whole-site check)
- The menu folded and unfolded in front of the reader while every page opened: in English at 1366 px «Games» and «Security» came in and went out again a quarter of a second later, in Persian at 1536 px the language names became one button and names again. Two reasons: the style sheet's guess for the first paint did not know the globe that `assets/i18n.js` adds to the language row, and `fit()` (`assets/ui2.js`) measured before the letters and the globe were there. Now it waits for both (at most 1.5 seconds), starts from the guess (`guess()`), and takes a step back only when there are thirty pixels of room for it.
- **`assets/ui2.css` holds the guess per language** (`html:not(.ekh-f)`; Arabic has its own now, and the live market too, whose app button is small already). **When an item is added to the header or its words change, measure the widths again** (narrow the window four pixels at a time from 1924 to 1184 and note which of `ekh-c1` … `ekh-c6` stand) and put them there. Measured after: at ten widths between 1200 and 1920 px in Persian, Kurdish and English the menu keeps its width and its place from the first paint (it moves by six pixels at most, when the letters arrive).
### 2026-12-26 · Password manager: KeePassXC recommended in the security section, with a guide (the owner's request)
- `/safety/passwords/` (menu «امنیت», `chrome.STATIC`, `build_lang_pages.CORE`, sitemap list): why, install on Windows, first file, master password, everyday use, browser, backup, phone, what not to keep in it. The page is written by hand; its words are in its own `I.fa/ckb/en` tables, Arabic in `data/i18n_ar.json`, Kurmanji in `data/i18n_fixes.json`, the other languages come by the usual run.
- Checked against the makers' own pages for 2.8.0 (Getting Started, download, verifying signatures, FAQ). Links go only to keepassxc.org and the three browser stores it links to. The CSPN certificate is for 2.7.9 only and the page says so. The site never asks for a password.
- The card on `/safety/` is put in by `assets/guard.js`, like the firewall's: written into the HTML it would have taken 62 translated copies of `/safety/` under the 80% that `build_lang_pages.py` asks for, and out of the sitemap until they were translated.
- Also: a button in the bot's scam check, an answer in the site assistant, the app's own security group.
### 2026-12-26 · A page that leaves with the market leads on (fifth part of the owner's whole-site check)
- `/compare/` holds the pairs of the twelve busiest coins and `/dna/` the forty busiest, so their addresses died as fast as the market turned: thirty in the last three days (`/dna/hbar/`, `/compare/nvdab-vs-doge/` …), each a 404 for whoever came from a search. `gone()` in `scripts/seo_old_addresses.py` reads the published sitemap before each release, and every address of `/compare/`, `/dna/`, `/coins/`, `/sectors/`, `/categories/` that has no page today becomes a forward to the closest one (the pair the other way round, the coin's own page, the list). They are remembered in `/i18n/gone.json`, published with the site, for 400 days, and give way when the page is back. Half a family missing at once counts as a broken build and is not forwarded. **A new family of pages that comes and goes with the market belongs in `FAMILY`.** Test: `tests/test_seo_small.py`.
### 2026-12-26 · Motions that rest, numbers that do not vanish in the morning (fourth part of the owner's whole-site check)
- **On-chain numbers were gone for hours every morning.** Coin Metrics gives a day's price first and the rest of that day hours later; `summary()` read everything on the price's day, so `/charts/mvrv/` showed dashes for MVRV, realized price, NUPL and Z-score of BTC, ETH, LTC, BCH and DOGE (and the bot left the line out). What needs the realized value, the supply, the new coins or the fees is now read on the last day that has them, at most a week back, and that day is named (`val_date`; `scripts/obs_chain.py` and `assets/obs/chainmath.js`, word for word the same). **A new source that fills a day in parts: test the morning case too** (`tests/test_obs_chain.py`).
- **An endless motion is a move or a fade.** The live dot in the header grew a shadow: every page with a live price was painted sixty times a second (65 ms of work a second, 29 now). The dots of the header, home, indicators, world, money flow, news and Satoshi pages have a ring that grows and fades (`::after`, `transform` + `opacity`). `tests/test_quiet_pages.mjs` reads the style sheets and names any new one that paints.
- **What moves out of sight stands still** (`assets/chrome.js`, `data-ek-rest`): style sheet animations that never end and drawings with `<animate>` stop when neither they nor the box around them is within 150 px of the screen. /lab/ 268 → 39 ms of work a second, /academy/ 126 → 34, /indicators/ 126 → 33 (a laptop without a graphics chip). 73 kinds of page scrolled through: nothing in sight rests. A paused motion far below keeps the browser from handing others to the graphics chip, so the footer's line has none until it is seen.
- **Observatory:** the far sky (clouds, band, galaxies) is painted eight times a second on a sheet of its own; the strip under the window read its colours back from the canvas thirty times a second, which makes a graphics card stop and hand the picture over: twice a second now. /charts/mvrv/ 479 → 345. **Never read a canvas back in a loop.** The globe of /world/ computes its points' colours once and draws thirty pictures a second: 471 → 45 ms of script a second.
- **/lab/ waited for nine data files before it wrote its own headline** (3 to 6.6 seconds on a phone, 1.4 now): words first, data when it comes. `/swap/` is turned to an English reader's language before it is painted, like /dex/ (it jumped by 0.72): `assets/early.js` is pinned by its hash and is the only thing that runs before the engine; `tests/test_swap.py` checks that it asks nobody, stores nothing and knows no wallet.
- **/market/ opens with a picture of itself** (the logo, a line that runs, faint candles between the two bars) where a slow phone showed a black page with three dots for up to eight seconds. It is written in the page (`.pm-loading`), needs no file but the logo and goes when the chart is there.
- /onchain/: headings in the reader's language, the Persian method marked as Persian. /dossier/: a card whose picture never reached the repository stands without one (it asked for a file that is not there). The app card's icon 25 → 6 KB, a small astronaut for small screens.
### 2026-12-26 · The live market's words, one language to a reader (third part of the owner's whole-site check)
- `/market/` kept its words in four languages in two files (`assets/pro/i18n.js`, `assets/pro/ind2s.js`), and every reader, in all 67 languages, downloaded all four: 550 KB compressed, the heaviest thing on the page. On the finished site `scripts/market_words.mjs` puts them apart: `words-en.js` (English, which every language falls back to, and the functions) and `words-fa.js`, `words-ckb.js`, `words-ar.js`. The page asks for the reader's own by the rule of `detectLang()`; a switch in place fetches first and turns after (`P.words`). On a slow phone (1.6 Mbit, a quarter of the processor) the page is there after 8.3 seconds in Persian and 7.6 in English; yesterday's page took 11.1 in both. It downloads 1,710 KB in Persian (2,249 yesterday) and 1,514 in English (2,182).
- **The repository keeps the two files whole: write words there, never in the pieces.** The pieces are put together again and compared word for word (24,564 words) before anything is written; if one differs, or the files no longer read as they did, the page keeps the two whole files and the run says so in a warning. **A new file with words for `P.STR.fa/ckb/ar` belongs in `i18n.js` as `S.fa = {…}` or `Object.assign(S.fa, {…})`, a statement of its own.** Test: `node tests/test_market_words.mjs`.
### 2026-12-26 · Pages that rest: the work that never stopped, lighter files, the phone's menu (second part of the owner's whole-site check)
- **An endless loop on every page.** `assets/i18n.js` watched the header and wrote the number of languages into it at every change, which was itself a change: sixteen times a second for as long as a page was open. Only a new number is written now. **An observer never writes what is already there.**
- **The breathing light costs a fifth of what it did.** As style sheet animations the edges and clouds had a laptop's browser style and paint the page sixty times a second (157 ms of work a second at rest, now 25 to 45). `assets/chrome.js` gives a frame its own `br-edge` and two `br-cloud` and moves them by one clock, fifteen times a second, only in sight and only in the tab in front. The assistant's glow, the globe and the footer's line are moved by transform and opacity alone. On a phone a page at rest does 7 ms of work a second, 22 before. **A motion that never ends is transform or opacity, or it is moved by that clock.**
- **Opening a page.** One rule in `chrome.css` (`[class*="cm-"] *`) had the browser style everything under an element whenever a class on it changed; it is gone (it also changed the market's English font with the dot and arrow cursors). Scripts read the page's measures together, before they write (light, signs, header, lens, live prices). `document.fonts.ready`, `innerWidth` on a phone, and writing the same `lang` or `dir` again each lay out or style the whole page on the spot: use the `loadingdone` event, `matchMedia`, and write only what differs. Live prices are drawn once a frame, not once a message.
- **Home page:** the rooms behind the stage are furnished in quiet moments, one at a time.
- **/lab/, /terminal/, /dna/:** the 3D library (600 KB) comes when the reader is near the picture that needs it. The lab's galaxy was drawn sixty times a second eleven screens below the reader; it rests out of sight, and the wheel no longer gets stuck on it (press it first, or hold Ctrl).
- **/me/** reads `data/posts_me.json` (74 KB) instead of the whole archive (650 KB), with `posts_me_ckb.json` and `posts_me_en.json` for the titles of those languages (`scripts/enrich.py` `me_lists`). Its cards show the channel's pictures too, and the feed's titles follow the language.
- **Lighter files.** `scripts/squeeze_assets.mjs` (release step after `signs.py`) publishes our scripts and style sheets without their notes and blanks; the repository keeps them. The fonts lost the features no page uses (small capitals, old-style figures), 46 KB less, every letter and the same picture dot by dot.
- **The phone's menu.** Its search looked dead: the answers were written below the ten groups, off the screen. They take the groups' place now. A tapped group rises to the top instead of sliding out of sight, closed groups are not laid out, and the light runs round the search field's own shape.
- **Places held** where the last pages still moved: the stand-in font `VzF` has Vazirmatn's measures; /charts/ (network value, Hyperliquid, MVRV), /liquidity/, /board/, /dex/ (the panels stay while the country is asked for, still switched off until it is known), /me/ (the account box).
- Small: iPhones do not zoom in when a small field is tapped; coin marks that are not square keep their shape; an on-chain picture that is missing is not asked for; the two unnamed lists of /market/ and /lab/ have names.
- **A reader of English or Kurdish.** 81 of the 223 kinds of page have no address in his language and turned round only when their script ran: Persian from the right, then thrown to the left, by up to the whole screen. `assets/early.js` turns them before the first paint; `scripts/i18n_site.py` (`SPEAKS`, `EARLY`) writes it into the pages that carry their own three languages. **A new page of that kind keeps to `LANG_JS`, `ui.js`, or `mm`/`obs` `core.js`, or is added to `SPEAKS`.**
- **The world's languages.** `btc-live.js`, `satoshi.js`, the alert's and the account's messages fell back to Persian on a German or French page; the fallback is English, which `assets/i18n.js` translates. **`lang()` in a script: fa and ckb by name, everything else English.** An Arabic page says `lang="ar"` when its words are Arabic, and `assets/ar.js` no longer asks for word lists that do not exist (`NOWORDS`; four or five times the whole «not found» page on every visit).
- **/signals/** opens on the signals, under their own title. It used to open as the indicators page and be thrown 7,900 px down (22,300 on a phone) when the data came.
- **/trade-bot/: every command was tried on Freqtrade 2026.11 itself** (made-up market, no network). Before: the page's file was saved where the bot never read it, the strategy that was picked was not the one that ran, all 465 were forced onto five minutes (161 are made for another timeframe), and download, look-ahead test and backtest stopped at once because no settings were given. Now: `config/config.entekhab.json` under its own name, `config/backtest.json` (ten fixed pairs) for history and tests, random secrets for the web panel made in the browser, and commands, checklist and warnings in three languages. «Download ZIP» is a package of 2 MB (`scripts/bot_zip.py`), not the whole repository. The guides are a page, /trade-bot/guide/ (`scripts/build_bot_docs.py` reads `entekhab-bot/docs/*.md` on every build). `tests/test_trade_bot.py` holds page, package and guides together.
- The soft clouds of a frame count as nothing thrown aside when the frame grows: `.br-neb` runs left to right and is contained. The podcast's episode is in the reader's language before its first panel. The site's name has one Sorani spelling, «ئینتیخاب» (`scripts/site_name.py`).
- Tests: `test_quiet_pages.mjs` and `test_early_lang.mjs` (need a built copy and Chrome), `test_early_lang.py`, `test_trade_bot.py`, `test_squeeze.mjs`, `test_post_title.py`; `test_i18n_globe.py` now looks at the turning itself; `test_journal_page.mjs` no longer depends on the hour.

### 2026-12-25 · The whole site checked and repaired: speed, jumps, links, accuracy, security, small design (owner's request in chat, not by the loop)
- **Nothing jumps under the reader.** Before: 94 of 212 pages scored above 0.1 on a laptop, 50 of 159 on a phone. The header's price, language and menu buttons are in the page's own markup (`scripts/chrome.py` `header()`; `nx.js chip()` and `ui2.js island()` fill them), and `ui2.css` folds the menu before the first paint from measured widths. Every block a script fills has its place held: search for «places held until». A new block filled by a script gets the same.
- **Home page: 1.3 MB → 0.86 MB on a phone.** The rooms' data (posts, news, scores …) is asked for when a room is about to open (`index.html` `beforeRoom`), not on every visit. The newest titles come from `data/post_new.json` (`scripts/enrich.py`).
- **Words in the page.** `scripts/prefill.py` (after the language copies) writes the Persian words that a page's own table holds into its empty elements, for search engines, slow phones and /lite/.
- **Links.** Every outside address is asked for by CI on branch `check-audit` (it names itself and leaves sites that refuse robots alone). Moved and dead ones live in one place, `scripts/moved_links.py`; a new post or article passes through it.
- **Titles and names.** A greeting, a language mark or «مقالهٔ تازه در سایت انتخاب» is never a title (`scripts/fetch.py` `is_opening`), 145 posts have their real one. The site's name is not translated as "choice" or "election" (`scripts/site_name.py`). Bold, headings and quotes of a post are drawn, not shown as raw marks. 60 more coins carry their real name (`build_pages.py`, from the market map, only when both prices agree).
- **Numbers.** Ratios near 0 or 1 have three decimals (MVRV 0.995, not 1.00), on the site and in the bot. «-0.94» in a right-to-left line was drawn «0.94-» and 2026-12-06 as 06-12-2026 (37,000 places on 4,200 pages): `scripts/signs.py` (last step before the light copy) and the end of `assets/chrome.js` put a left-to-right mark before them, by one rule (`tests/test_signs.py`). Full Persian dates and Sorani dates are put together by hand: Chrome writes the first in the wrong order and the second in English.
- **No code names for readers.** /ledger/, /status/, /replay/ and the bot's cycle message say «واگرایی منفی RSI», «اطمینان ۳ از ۵», «خرسی (Bear)», not `bear_divergence`, `confidence 3/5`, `buy_zone`. The stored ledger text is part of the hash chain and never changes; `build_reality.py` `note_words()` puts it into words on the page.
- **Encyclopedia.** Formulas and the symbols of their tables are drawn into the 1,518 term pages by `node scripts/encyclopedia_math.mjs` (KaTeX is served from this site, no other host). Run it after adding a term.
- **Security.** `scripts/csp_lock.py`, the step before `pages_keep.py`, names the hash of every inline script in each page's policy, so a script that slips in does not run. **An inline handler (`onclick="…"`) written by a script must be constant text, or better an event listener.** `server/guard/guard.mjs` reads public addresses only, checked at the moment of connecting. `server/guard.sh` installs that version (the owner runs its one line on the server; until then the older one answers). Python packages and the Android emulator action are pinned. `/.well-known/security.txt` is written on every build.
- **Small design.** Persian numbers are drawn with the site's own letters (`'Space Grotesk',Vazirmatn,monospace`, never without Vazirmatn). The notes tab stands at the screen's edge and no longer covers words. The path line stays on one line on phones. /daily/, /compare/ and /coins/ are even cards with logos and real figures instead of bare lists. An undecided Trend Life candle is grey in every theme.
- Tests: `test_prefill`, `test_moved_links`, `test_seo_tidy`, `test_csp_lock`, `test_post_title`, `test_encyclopedia`, `test_signs`, `test_guard_net`; four old ones brought in line with the code they check.

### 2026-12-25 · /market/: the economic events' flags, tidy (owner's request in chat, not by the loop)
- No ring round a flag, and one flag per currency in a column with every event of that currency behind it. Columns are counted from the oldest event, so moving the chart never regroups them and no two flags touch;
  at most four marks in a column, the last one «+n» when more currencies share it. Pointing at a flag lists its events, each with its impact (`P.evTipList`); a press opens the calendar with all of them marked.
- On a light chart the white of a flag is a soft grey. Test: `tests/evflags_e2e.mjs` (PART=laptop|phone|tips|rest; SITE= for the live page).

### 2026-12-25 · /market/: Trend Life («جان روند»), a price form that tells how alive the trend is (owner's request in chat, not by the loop)
- One more entry in the chart types, second in the list; candles stay the default. `assets/pro/life.js` is the rule and the picture (no dependencies), `assets/pro/lifeview.js` the page's side: bigger timeframes
  through `P.feed`, its row in the legend, guide, settings (`st.life`), opened candles borrowed from `weave.js`.
- The rule: a leg runs from one extreme to the next and ends when the price comes back by 4 usual ranges (mean of the last 100 true ranges, freak ones left out, taken again at every new extreme). The number is the
  place of the close between the leg's two prices, which is the chance of meeting the upper one first. Open, high, low and close are never touched; a closed candle never changes; a replay knows nothing early.
- Measured by the owner on 37.4 million candles of 94 markets, 2017 to 2026 (`tests/trend_life.py` on branch `check-life`): the full colour said 90.4 and was 89.1, the medium 72.4 / 72.3, the pale 57.5 / 57.6. Best on forex
  1h and 4h; weakest on crypto 1m and 1w. The 1w row on smaller charts is off by about 8 points (few weeks), so months are not shown. **It is a chance, not a profit: never sell it as a signal.**
- The small guide: `assets/pro/lifehelp.js`, a button at the foot of the chart that opens a card with three pages (what it says, the sum of the candle under the pointer step by step, how right and where weak).
  It opens by itself once on a wide chart, then stays as the reader left it (`ek_lifeg`). The guide with pictures is still in the menu of the chart types and behind a button of the card.
- Fixed on the way, for every chart type: changing the type dropped the pane for a moment, and with it the panes' heights, the event flags and the alert lines (`makeMain` now adds the new series before it removes the old one).
- Tests: `tests/test_life_rule.js` (the paper's worked example on the site's own candles), `tests/life_e2e.mjs` (PART=main|langs|dead|gold|help; SITE= for the live page).
### 2026-12-25 · Warp and Weft: the chance of up or down for 4 hours (owner's request in chat, not by the loop)
- Off by default; chart type menu, under «تار و پود», only while that type is on. `assets/pro/wdir.js` draws two fields right of the last bar and a triangle under each past period that had a view (filled = right, hollow = wrong), plus a line in the legend and its record in a dialog. Never an arrow, never a signal.
- `scripts/weave_dir.py` + `weave-dir.yml` work it out after each 4-hour close for 20 coins, from the price store and Binance's public candles; `data/weave_dir/<year>.csv` keeps every forecast, written before its outcome. The model is fitted again in January and July by the same workflow.
- Test with rules written first, 2025 and 2026: 54.3 % right of 15,287 views, best simple rule 51.1 %; a view in 18 % of the cases; no proven profit after fees; no edge on Bitcoin itself (49.5 %), and the page says so. 12 hours failed with the data the site has at that moment, so it is not there.
- Not tested: 15 minutes, the order book, delisted coins. Checks: `tests/test_weave_dir.py`, `tests/wdir_e2e.mjs` (`SITE=https://entekhab.net` for the live site).
### 2026-12-25 · The board's live class, tried on the real site (owner's request in chat, not by the loop)
- Two browsers on entekhab.net: join by link, strokes both ways, pen for all, lock, hand, wiping a student's drawings, removing, ending. The box of `server/board` answered save, list, read, an old copy (409), a wrong key (403) and delete.
- Board 8: in the open class panel the "clear" buttons wake as soon as a student draws, a Latin name sits on the right side in fa and ckb. The page and the assistant now tell about the class and boards on other computers.
- Not tried: a full class with real students, two computers of one real account.
### 2026-12-24 · What Microsoft's whiteboard had and ours lacked (owner's request in chat, not by the loop)
- Read against Microsoft's own help pages. Added to /board/: votes with eight emoji and their running count (`re`, key I), comments that lie on a thing and go along with it
  (`cm`, key U; no picture, PDF or presentation shows them), YouTube videos that play in their place (`vid`, only a video's 11 letters are kept; youtube-nocookie.com, loaded at a press),
  a ruler (Alt R, turned by the wheel, a pen that starts at its edge stays on it), six sticky notes at once.
- Not there: AI that suggests or sorts notes (needs a paid model), PowerPoint files (save them as PDF first), Loop, Forms and Teams.

### 2026-12-24 · /market/: Warp and Weft («تار و پود»), a price form beside the candles (owner's request in chat, not by the loop)
- One more entry in the chart types; **candles stay the default** (owner's word: never make it the default). `assets/pro/weave.js` is the chart's view, `assets/pro/tarpod.js` the engine shared with 3D (`m3w.js`).
- One thread per period: open, first extreme, second extreme, close, at their true times; thickness = volume. Zoomed in: rows of volume at price (sold left, bought right), then the real road through the
  finer candles. Diamond = much volume, little movement; a frame only = the stronger taker side stood against the direction; dashed = the order is not known. Nothing is guessed: finer candles count only when
  their open and extremes match the chart's own candle, and the numbers are always the chart's own.
- Measured on about 880,000 periods (4h, 12h, 1d): it shows more than a candle, and does **not** tell the next direction better. Never sell it as a signal.
- `tests/weave_e2e.mjs` (PART=main|langs|dead). Finer candles are read only while the form is picked.
### 2026-12-24 · Drawing together with students, and boards on every computer of one account (owner's request in chat, not by the loop)
- A class: the teacher starts it on any board and sends a link or a 12-letter code. Students watch at first; the teacher gives the pen to one or all, locks, closes the
  door, wipes a student's drawings, removes someone, ends it. Strokes are seen while they are drawn, the view follows the teacher, hands go up, everyone's undo is one's own.
- Boards on other computers: one press on /board/, then they travel encrypted with the account of /me/. The newest counts; changed on two computers, both stay.
- `server/board/`: one Node service without packages, classes in memory only, boxes of 80 MB. Tested with three browsers, broken lines and a restarted server; not with a real class yet.
### 2026-12-24 · The board for every subject, with the hand of a charting tool (owner's request in chat, not by the loop)
- Shapes, lines and arrows (13 kinds of line, seven new shapes) are placed by two clicks or by one drag, then picked up again by a click: a small floating bar beside
  the drawing (colour, width, dash, ends, fill, lock, copy, delete), a settings window by double click, Shift for 45 degrees, Ctrl+drag for a copy, Ctrl+click for more
  than one, Alt+T / H / V / F, a magnet, and "keep drawing". Each tool remembers its last look.
- Ten pens, each its own mark (rollerball, ballpoint, felt, brush, fountain, calligraphy, pencil, chalk, watercolour, highlighter), five sizes and a free one, each remembered.
- Any background colour: 16 ready ones and a free picker, kept with the board and in PNG and PDF. On a colour of one's own, ink that would drown is moved lighter or darker.
- For people who don't trade: 46 ready pages by subject (maths, languages and science, planning, ideas and meetings, paper, market), a function plotter, and one switch that puts the trading tools away.
- Boards saved before open with the look they had. Not tried on a real pen or a real phone.
### 2026-12-24 · A professional drawing board for his classes, /board/ (owner's request in chat, not by the loop)
- The note pad's small board (8 tools, one page, 28 KB) became a full-screen board with its own address: endless canvas, three pens with pressure, highlighter, precise
  eraser, shapes that tidy themselves, arrows that stay tied, notes, tables, right-to-left text, pictures and PDF, groups, locks, alignment, 400 steps of undo.
- For trading: real charts with replay, levels and Fibonacci that keep their price on a chart, long/short with R:R, candles by hand, channels, pitchfork, HH/HL,
  head and shoulders, harmonic and wave patterns, 16 ready lesson pages.
- For classes: pages, presenting, laser, spotlight, timer, hidden tools, a curtain over an answer, a chart that follows the running price, recording the lesson to a file. Saved by itself in the browser; PNG, PDF and a file that opens again.
- Boards saved in notes before open in the new one. Menu, assistant, bot link list, light version and the list of kept pages know the new address.
- Not tried on a real pen or a real phone; live drawing together with students is not built (it needs a free relay that is safe).
### 2026-12-24 · The full build fits its 30 minutes again (owner's request in chat, not by the loop)
- Every full run since 06:11 UTC was cut off at `timeout-minutes: 30` before its deploy; only the light rebuild was publishing. A normal run already took
  28 to 30 minutes, and the day's new pages and languages added about five.
- `scripts/scanaudit.py` ran into its 5-minute cap on every run: now once a day (`EVERY_H`, `SCANAUDIT_FORCE=1` for now) and four requests at a time.
- `scripts/logos.py` read CoinGecko's whole list for five coins that no source has a logo for: asked again after a week (80 s a run).
- `scripts/hype.py` is daily, but the chain's own runs forced it: only a run started by hand does now (75 s).
- `scripts/webp.py` compressed all 370 pictures on every run: with `WEBP_CACHE` (update.yml only) unchanged ones come from the cache (100 s). Same bytes.
- `i18n_site.py` and `build_lang_pages.py` do four languages at once where `BUILD_JOBS` is set (update.yml only; the light rebuild is unchanged).
  Compared file by file with one at a time: identical; 127 s became 26 s and 63 s became 29 s here.
- Four runs in a row then finished and deployed, in 25 to 27 minutes. The limit is now 40, only as room for new pages. When a run passes 30, look at the language steps (`i18n_site.py`, `build_lang_pages.py`) first.
### 2026-12-24 · The chat's wallet in plain words, and every step of it made to work (owner's request on a call, not by the loop)
- Guide in the chat, six folds from zero: satoshi, mint, token, Cashu; practice; money in, moving, out; Bluetooth; other wallets with official links
  (Cashu.me, Minibits, Wallet of Satoshi, Phoenix, Alby); the risks. fa, ckb, en by hand, kmr by hand in `data/i18n_fixes.json`, the rest by the usual run.
- Wallet: 100 practice sat with one press, QR codes, a ₿ button in private messages and groups, a token made or taken with no internet, "put in message"
  for a token made earlier. Repaired: a lost answer or a slow Lightning payment no longer loses money; a spent token no longer reads "received"; an
  invoice paid after the page was closed is still collected; two tabs no longer overwrite each other.
- The wallet's files were missing from the offline copy (`sw.js`, `mesh_bundle.py`) and its words from every dictionary (`i18n_ar.late_strings`).
- Verified: `tests/wallet/e2e.mjs`, 58 checks. Not tested: a real Lightning payment, and a token between two real phones over Bluetooth.
### 2026-12-24 · The app download button stands still (owner's request in chat, not by the loop)
- Header button `.ek-appb`: no shine, no pull toward the pointer. The app badges in the full-screen menu: no moving light, no lens. Hover and
  keyboard focus stay visible without movement. Do not add motion to them again. The footer's badges are unchanged.
- New mark, the owner's own pick from a preview: a solid phone with the arrow cut out (`APP_MARK` in `scripts/chrome.py`); the menu's Android badge copies it.

### 2026-12-24 · The programs people download, brought up to the site (owner's request in chat, not by the loop)
- **Extension 1.11.0:** the new menu had gone out three times under the same version, so installed copies were never told. Pages open at the
  reader's own language address (`l` in `pages.js`, from `build_lang_pages.CORE`), `ek` knows every page, and the site's translation script is out
  of `popup.html`. After a menu change raise `version` in `chrome-extension/src/manifest.json`, or nobody hears of it.
- **Windows app, no new installer needed:** Google and GitHub sign-in could never finish (it opens in the person's browser, the app kept the other
  half). It now uses the Android app's one-time code, pasted back in the app (`isWin` in `account.js`).
- **Without internet:** the menu has 86 pages, the saved list stopped at 80 and only 120 files were kept; both limits are raised (`offline.js`, `sw.js`).
- Owner's rule: no app is rebuilt or released when nothing has changed for it.

### 2026-12-24 · Shared space: removal by an admin, files checked for viruses, unknown links with a risk mark (owner's request in chat, not by the loop)
- An admin named in `data/floor/site.json` has «حذف برای همه» under every post, with shutting the writer out as a choice, a list of what was removed
  and a way back for each. The words say that a copy stays on the public relays, which only the writer can erase. Members can delete their own
  question, answer or comment.
- One photo or file up to 400 KB with a lesson, question, answer, comment or room line: programs, scripts, web pages and archives are refused; the
  rest is scanned by ClamAV on the owner's server before publishing and again before it opens. No answer from the scanner is never "clean".
- Links to sites that are not well known carry the scam mark (0 to 100) of the /safety/ checker; high-risk ones cannot be published or opened from here.
- The journal, note pad, strategy lab and shared space no longer turn into their light copy by themselves on a slow line (`APPS` in `build_lite.py`).
### 2026-12-24 · The shared space is open, one name with «My space», every trading part in one card (owner's request in chat, not by the loop)
- `/floor/`: published playbooks, plans, live rooms, questions, lessons; all in R, never an amount, balance or size; the exact text is shown before it
  goes out, and the page itself says that what is published is public and cannot be fully taken back. Invitations to channels, advertising and
  signal sales are refused before publishing and hidden when they come from elsewhere; an admin key can hide a post or a writer for everyone.
- One name for /me/, the chat and /floor/, with no second sign-up; the identity goes with the optional account to the visitor's other devices.
- `/me/` has «میز کار من»: journal, plans, playbooks, notes, shared space, strategy lab, levels and calendar with what this browser holds of each;
  its win rate now counts the full journal too.
### 2026-12-24 · Trade journal, note pad, plain-words back-tests, levels, day types (owner's request in chat, not by the loop)
- New pages `/journal/` and `/notes/`; the strategy lab reads a rule written in Persian, Sorani or English, checks it on unseen data and can follow
  it forward on paper; /market/ can draw daily and weekly levels with how often each kind held; /calendar/ shows the month, the next date of each
  release, subscribable .ics files, and how bitcoin moved on such days against all other days.
- Every figure is computed from the visitor's own trades or public candles; small samples are marked, nothing is invented. Trades and notes stay in
  the browser (or the visitor's own optional sign-in). The quick journal on /me/ and /tools/ stays and is read live by the new one.
- Menu, assistant, bot's tools section and the language list know the new pages. Tests listed under Architecture.
### 2026-12-24 · «جهان انتخاب» (/station/) rebuilt from scratch (owner's request in chat, not by the loop)
- Owner: the old one was useless, nothing happened in it and it was not tied to the games. New: a dark Entekhab base on the real Moon that the
  visitor lights: power, then six districts (mine, observatory, price bridge, meteor defence, knowledge dome, crater rally) and the beam to Earth.
- `station/{land,base,actors,missions,text,game}.js` on the arcade engine (`assets/arcade/core.js`, `kit.js`, unchanged); models are our own
  (`scripts/arcade/world.py` writes `assets/arcade/m-world.js`). Five languages. Save: localStorage `ek_world`; it only reads `ek_arcade`.
- Events come from `/data/` only: a new Bitcoin block lands, fear and greed at 35 or lower is a storm, a day up 1% or more is helium rain, a move
  of 1.5% or more brings meteors, the waiting line gives lights. No data, no event. Helium and coins are game points.
- Works without internet after one visit (`keepOffline()` puts what it loaded into the stores `sw.js` reads).
- Links: Games group (`NAV`), `/games/` (a wide card), the homepage rail. Restore the old one: `git checkout 104cb67 -- station/index.html`.

### 2026-12-24 · Forex on 15 minutes; his main indicators on every market (owner's request in chat)
- `scripts/fx_ohlc.py` keeps 15-minute candles for the 25 currency pairs too (since September 2026, about 0.4 MB a pair),
  read after everyone's newest hours, so the first fill (about three hourly runs) delays nothing.
- `/market/`: those pairs open from 15 minutes up, with the open bar from the owner's server, as gold and silver already do.
  The yuan, rupee, real, won and rouble
  have daily reference rates only, and so do Iran's gold and silver funds and tether in toman: no quarter or hour is made up.
- Server (branch `server-all-markets`, `server/markets.sh`): forex on 1 and 4 hours was refused by the runner page, and the
  bitcoin and ether quarterly futures lost their newest 100 bars on 15 minutes and 1 hour; both are fixed there.
### 2026-12-24 · The homepage shows the site's own work, not channel posts (owner's request in chat, not by the loop)
- Owner: «جریان کانال، دسته‌به‌دسته» and «این هفته چه خوانده شد» must go; what matters most to a visitor takes their place, in a proper category.
- Same frames, new content (`assets/nx-home.js`, reading floor): the newest published article of each market with its real chart, then three
  columns: four steps to learn, four market questions answered with the site's numbers, one new thing a day.
- `scripts/home_picks.py` makes `data/home_picks.json` on every build (called by `build_articles.py`; never committed). Old numbers and
  unpublished articles are left out. No channel post goes back into these two blocks. The archive (`/#feed`) and `/dossier/` are in the menu.
- `/library/#lb-<id>` opens one item. Test: `tests/test_home_picks.py`.

### 2026-12-24 · Menu and homepage in one logical order (owner's request in chat, not by the loop)
- Owner: every group reviewed, a logical category for all, a «بازی‌ها» group; the first page shows everything once, not ten times.
- **Menu:** ten groups, at most 12 pages each (the rule for a new page is written above `NAV` in `scripts/chrome.py`). New: Data, News, Games;
  Archive went into News. No address changed. The header has two more fit steps (`ekh-c5`, `ekh-c6` in `assets/ui2.{js,css}`).
- **Homepage:** panels are market, command room (the dashboard is inside it; `/#intel` still opens it), trade (`/dex/`), swap · today, chat,
  learning, games. The rail has one or two doors per group. «باز کردن میز کامل بازار» stands beside the «بازار زنده» title.
- `/station/` left the menu and the rail that day until its new version was ready (back since, see above). The bot has `g_data` (in analysis) and `g_games` (in more).

### 2026-12-24 · Live chart draws his scripts exactly as TradingView does; indicator pages (owner's request in chat)
- `assets/pro/pine.js`: numeric text sizes are pixels, a cell's text direction follows TradingView's rule, tables stand 10 px
  from the edge and keep a width or height given in per cent, broken and stepped lines are not joined across gaps, and a
  plot that the script hides by default starts hidden (its Style box still switches it on).
- `/market/#ours=<id>&s=<coin>&tf=<timeframe>` opens the live chart with one of his scripts already on it.
- `/indicators/`: pictures on the 33 detail pages keep their proportions (they were stretched), the page fits a 390 px phone
  again, and a new access type `on-site` is ready for a script that runs only on the site: its live window is the script's
  own panel from the server's finished picture (output only, never code).
- Tests: `ONLY=pine node tests/pro_e2e.js` with `tests/fixtures/pine_scene.json`.
### 2026-12-23 · Newroz Torch: Kurdish dress, halparke, tanbur, the sun of 21 rays and Shahmaran (owner's request in chat)
- The torch bearer is remodelled in kewa u pantol, pshten, jamana, faqyane, dagger and klash. Five roofs hold a party: a
  halparke line of men and women with a kerchief leader, and tanbur and daf players. Sun (always exactly 21 rays) and
  Shahmaran hangings, red-yellow-green ribbons, a golden sun behind the summit pyre. Models `scripts/arcade/kurds.py` →
  `assets/arcade/m-kurds.js`; cloth patterns, dance and drawings `games/torch/kurds.js`. Light twins (`*_l`) at a distance.
### 2026-12-23 · Bitcoin Arcade: seven 3D games on /games/ (owner's request in chat)
- Halving Pass, Rolling Coin, The Chain, Newroz Torch, Sea of Liquidity, Node Guardian, Controlled Collapse. Three goals
  each, 21 bitcoins in one vault; they are game points kept in `localStorage.ek_arcade`, never money, and the pages say so.
  No camera, no account, no outside request; a strict CSP on every game page. Own code, models and sound; three.js (MIT)
  and Rapier (Apache-2.0) with their licences in `assets/arcade/`. The Trading Game stays at the bottom of the hub.
- Menu (Learn), the bot's games button and the assistant's answers mention them.
- Tested with scripted players and in headless Chrome in five languages; not yet on a real graphics card or phone.
### 2026-11-28 · /dex/ trading on Hyperliquid and CoW Swap (owner's request in chat)
- **Trade from your own wallet:** `/dex/` now trades perpetuals on Hyperliquid and swaps tokens on CoW Protocol. The
  site holds no funds and no key: CoW orders and approvals are signed in the visitor's wallet (exact-amount approve);
  Hyperliquid orders are signed by an API wallet the visitor approves (trade only, no withdraw), its key only in tab
  memory. Code: `assets/dex/dex.js` (UI), `dexcore.js` (actions, EIP-712, CoW amounts), `dexlib.js` (noble + msgpack
  bundle; entry in `tests/fixtures/dexlib_entry.js`).
- **Fees to the Zagros wallet** through each venue's own program: Hyperliquid builder fee 0.05% (only once the Zagros
  wallet has ≥100 USDC on Hyperliquid, which needs the owner's deposit; until then the page charges 0 and sends no
  builder), CoW partner fee 0.3% (CoW keeps 25%, paid weekly). Shown before any signature. Settings:
  `scripts/dex_config.json`; the build refuses any receiver other than swap_config's donate address.
- **Geoblocking respected:** each venue's barred places (Iran on both) are closed off from dYdX's public geo service,
  failing closed; an attestation box comes first; the page offers no way around it.
- Tests: `node tests/test_dex.js` (vectors from the official Python SDK and cow-sdk), `tests/dex_e2e.mjs` (38 checks,
  mocked APIs + fake wallet). Left for later: more venues, CORS of the live APIs to confirm after deploy.
### 2026-11-27 · Real space: the home Earth, the /station/ world and Nima on support (owner's request in chat, not by the loop)
- Why: the owner wanted a real-space look (reference: visualizebitcoin.org/world), a separate game world outside the main site and a better support mascot from his own two mask pictures. He saw the preview first and said publish.
- Home: `assets/space/nx-earth.js` + `nx-earth.css` (EARTH_VER in chrome.py, `html.ek-earth` set by UI2_TAG on the home page) put a real three.js Earth (`assets/space/space.js`, NASA-style textures, stars from stars.b64.txt) where the coin and galaxy stood. nx-lite, save-data, ≤1 GB memory or no WebGL keep only the still picture (`earth-still*.webp`, also the first paint). If nxEarth is missing the old coin runs as before. Panels, data and buttons unchanged.
- `/station/`: the orbital station game world (`station/index.html`, `assets/space/world.js`, `mascot.js`), its own page with its own CSP; in the menu ("More", first item) so the bot pages list, the extension (pages.js) and the assistant KB get it; a link on the home rail; in the sitemap list of build_pages.py.
- Support: `assets/ask.js`/`ask.css` (v=4) show Nima (`assets/space/guide-2.webp`, background removed) as the face of the help button and the panel header, in every language.
### 2026-11-26 · Every language at its own address: /<code>/ and /<code>/<page>/ (owner's request in chat, not by the loop)
- Why: the owner wants the site found worldwide. A reader who chose German got German on the Persian page's own address (text swapped in the browser), so search engines saw one language. Owner: the home page too, both Kurdish dialects, all 50 languages with their own pages.
- `scripts/build_lang_pages.py` (CI step after seo_struct, before the leak guard, in pages.yml and update.yml): copies of 26 main pages (home, indicators, fear-greed, heatmap, bubbles, liquidity, liquidation heatmap, ETF, money flow, coins, derivatives, world, on-chain, track record, reality, today, calendar, DCA, compare, swap, bitcoin, safety, tools, app, about, podcast) in all 51 codes of pro_langs except fa = 1,300 files (~4 MB a language, ~0.9 MB compressed). Same built HTML, so the design is identical; differences: html lang/dir, translated title/description/canonical/og, a first-in-head script (`#ek-lp`, `window.EKLP`) that sets the language keys for the visit and sends every language switch (bar, menu, globe, its "back") to that language's address, links between main pages kept in the language, relative addresses made absolute (the home page's inline scripts too). /market/ is not copied (its own /market/<code>/).
- Search engines: hreflang both ways on originals and copies (x-default = the Persian original), `/sitemap-langs.xml` + a robots line. A language is indexable when it is ckb/ar/en or the globe offers it (i18n/langs.json, 70%); the rest say noindex and stay out of hreflang/sitemap until translated — nothing to change when they arrive.
- `assets/i18n.js` and `assets/ar.js` take the page's dictionary from `EKLP.src` (VER 9 / 4). `assets/news.js` and `assets/cinema.js` use root addresses (identical on the home page, needed from /<code>/); home page loads them at v=5.
- Tests: `python3 tests/test_lang_pages.py` (links, inline addresses, head, noindex, hreflang reciprocity, sitemap, idempotent rerun, the boot script run in node: keys and every switch). Full scratch build: 1,300 copies in 8 s, no new broken local link in any copy, leak guard clean.

### 2026-11-20 · /studio/ Pine Studio: live Pine, back-test, Pine screener, SMC, Kronos (owner's request in chat)
- **Pine live on the site, no TradingView:** `assets/studio/` runs native Pine v5/v6 with PineTS 0.13.1 (LuxAlgo, AGPL-3.0,
  owner chose it) in a Web Worker on Binance candles; plots, shapes, bgcolor, hlines, labels, lines and boxes are drawn;
  live mode re-runs on each closed candle. That folder is AGPL (README + licence inside; source link on the page).
- **Back-test:** strategy() scripts give net profit, win rate, profit factor, drawdown, Sharpe, Sortino, equity vs buy&hold, trades.
- **Pine screener:** any Pine condition (`plot(cond?1:0,"match")`, other plots = columns) over the top 20/50/100 Binance
  coins (TradingView custom screeners stop at 40 symbols), plus the filter's past edge (forward return after every hit).
- **SMC layer** (`smc.js`, written after joshyattridge/smart-money-concepts): swings, BOS/CHoCH, order blocks, FVG,
  equal-high/low liquidity and sweeps, previous day/week high/low, premium/discount.
- **Kronos:** `scripts/kronos_forecast.py` + `.github/workflows/kronos.yml` (hourly, Kronos-small, 8 samples) write
  `data/kronos/<SYM>_1h.json`; the studio draws them as ghost candles with a 15–85% band.
- Not used: tvdatafeed (unofficial TradingView scraping, against its terms; Binance data instead). ta4j is Java: its
  metrics are covered by PineTS's strategy engine.
- **TradingView webhooks:** Cloudflare Worker `entekhab-tv` on the owner's account (https://entekhab-tv.omid-mokri.workers.dev,
  source `cloudflare/tv-webhook/worker.js`, KV `entekhab-tv-alerts` bound as ALERTS). POST /tv stores alerts (last 200,
  30/min cap), GET /alerts feeds the studio's “TradingView alerts” tab. Optional owner-set secrets: HOOK_KEY (require a
  key), TG_TOKEN + TG_CHAT (forward to Telegram). None set yet. Edit the code in the Cloudflare dashboard, then mirror here.
- **Verified:** `tests/studio_test.py` (every example, error line report, screener on 20 coins, SMC, Kronos; stubbed data).
- **Bot:** new 💻 Pine Studio section (`studio_text`, 5 languages) under Analysis. Menu: Analysis → Pine Studio.
### 2026-11-15 · «جهان زنده» posts in the channel: daily, weekly, monthly, yearly (owner's request in chat, not by the loop)
- Owner: "every day at 24 build the «world today» image and send it, no approval needed; and a detailed plan for weekly,
  monthly and yearly, sent directly without my approval." Built `scripts/world_post.py` + `world-post.yml` (cron 23:35
  Tehran, waits for 24:00, posts; a run more than 6 h late posts nothing; dispatch dry-run with `at` to rehearse any night).
- Calendar: Iranian week (Saturday–Friday), Jalali month and year (jalaali algorithm, checked against ICU for 11 years).
- Each album: births, deaths, Bitcoin mined in the period (block timestamps, mempool.space) with blocks, BTC price at the
  start/end with the change (Binance 1-minute candles), fossil CO₂, military spending, population at the end; drawn by
  the page's studio (`WL.studio.renderPeriod`) in headless Chrome; one caption (Persian in full, a line in each other
  language, four hashtags, the channel signature). Checks stop a period on any missing/odd figure, blank image or long
  caption; the bot must be allowed to post (podcast's `check_bot`).
- Verified: `tests/test_world_post.py` (calendar vs ICU, period selection incl. month end and Nowruz, spreading, faked
  sources in real formats, rendered images looked at in four languages, fake Telegram album order and caption), then a
  dry run in GitHub Actions with the real sources before the first night.
### 2026-11-15 · /world/ «جهان زنده» — live world counters + a post studio (owner's request in chat, not by the loop)
- The owner asked for a page like worldometers.info with a different, more attractive design that can produce posts for
  social networks. Built as the site's own design (sky, glass, orange), not a copy: a hero with the world's population
  ticking over a dotted globe where every birth (green) and death (white) lights a point at the UN's rate, today's strip,
  the year's progress, sticky section chips and 28 cards in six sections (Bitcoin first: issued, mined today/this year,
  left to 21 M, next halving, live price, crypto market value). Every card: its number, today, the pace per second/minute,
  and a source pill that opens publisher, publication, date and link.
- Only sourced figures (see Architecture → /world/); "no data yet" when a live file is missing; Tehran/UTC days are named.
- Post studio: four templates (this number, the world today, every second, Bitcoin & gold) × four sizes × three themes ×
  four languages; caption with emojis, time, source, page link, @Coin_Kurd and four hashtags; download PNG, Web Share
  (with the image), Telegram/X/WhatsApp links, copy, all four languages at once. Fonts fall back to /assets/fonts when
  Google Fonts does not answer (Iran).
- Bot: «🌍 جهان زنده» in the analysis group (snapshot + Web App); app: WebView, so the page is there by itself; assistant
  FEATURES entry.
- Verified: unit tests (known answers: 10.5 M and 19.6875 M BTC supplies, the 2 099 999 997 690 000-sat cap, half a year at
  mid-year, the debt pace; JS = Python), the CI step against faked sources in their real formats (cache, fallbacks, no
  invented marks), bot tests in five languages, the existing bot suites, build_links, seo_struct, leak guard; offline
  Chrome E2E in fa/en/ckb/ar at 1280 and 390 px with zero JS errors of the page's own, every image size checked and looked at.
### 2026-11-15 · /market/ in 47 languages, prices in every country's currency, and your own rate (owner's request in chat, not by the loop)
- The owner's list of 46 languages (+ Kurdish): the site's four stay at /market/; 43 new ones at /market/<code>/ with his
  paths (/cn/ /tw/ /iw/ /jp/ /kr/ /gr/ /cz/ /se/ /br/ /cat/ …; the eleven without a path use their ISO code), and
  /market/fa|ckb|ar|en/ forward to /market/ in that language. Globe button (bottom bar, and the header's one-button
  switch on market pages) → all 47; a choice is remembered and /market/ opens it. Right-to-left for Hebrew and Urdu too.
- Translation: owner chose the free Gemini key in CI (scripts/pro_l10n.py; ~470 requests for all 43; strings not yet
  translated show in English, page text first, noindex until it is in). The free quota is shared with the site's own
  Gemini steps, which come first: ≤10 calls a run and ≤80 a quota day (midnight Pacific; data/pro_l10n/_quota.json),
  on the run's own model only — the first exhausted quota stops it. (The first run, at 30 a run through ai.generate,
  walked two fallback models' day within minutes of Google's reset; fixed the same morning.) So about a week for all 43,
  the largest audiences first (PRIORITY).
- "Instead of toman, your own country's currency": every Binance coin as <COIN>_<CUR>, computed like toman (Binance ×
  the rate at the bar's middle), lists «coins in EUR», market watch «Crypto (EUR)», the backtest's balance and digits,
  USDT_<CUR> = the rate's own daily chart. Daily reference rates from the ECB / exchange-api (scripts/fx_rates.py). Own
  rate: «1 USDT = X» or «1 USD = X» (× tether's dollar value), the same for every bar, said wherever it is used.
- Fixed on the way (old bug): on every visit the logo check sent charts and alerts on BTC_IRT / IR_* back to BTC
  (`L.has(symbol)` instead of the coin's logo, app.js boot + panels.js) — now P.hasLogo; E2E reload check added.
  The news E2E check depended on the minute of the hour (failed after :45): anchored to the hour.
- Bot «بازار زنده»: a line about the languages and currencies in all five languages and a third button
  «🌍 47 languages and your currency» (Web App → /market/#lang opens the language menu). Assistant FAQ entry added.
- Verified: unit tests for the rates (ECB zip/Frankfurter/exchange-api in their real formats; a hand-checked euro rate,
  weekends, tether factor, glitch vs devaluation, incremental runs), the translator (checks, retries, budget), the
  builder (43 pages, hreflang, noindex, packs, forwards, idempotent) and the table; E2E: currency maths bar by bar, own
  rate per USDT/USD, currency switch, market watch, reload, yen digits; German/Hebrew/Japanese pages, the language menu,
  remembered language, the site switch back to Persian; the whole existing suite; a full local build (all steps after
  build_pages, leak guard clean).
### 2026-11-14 · Battle: sound, quieter robots, a clean centre (owner's request in chat, not by the loop)
- **Sound "gone":** with sound saved as on, `AUDIO.init()` ran at load, before any touch, so browsers kept the context
  suspended while the button said 🔊. Now the first pointer/key/touch anywhere (capture listeners) and a return to the
  tab call `AUDIO.unlock()`; the button shows 🔈 with a hint until it runs; `AUDIO.toggle()` does not switch the sound
  off on the press that woke it. A sound whose build throws gives its voice back, and a count stuck at 24 for 8 s resets
  (before, each throw held one of the 24 voices for good). Measured in the owner's tab after the change: context
  running, output peak 0.93.
- **Robots:** `AUDIO.gap` (servo 2.4 s, rifles 0.4 s, `gun` 0.05 s) — 12 robot sounds in 12 s instead of ~80; volumes
  lowered in `gfx6.js`; `sfx.js` rifles without the metallic ping and whir, the servo a low triangle hum.
- **HUD:** the top centre holds only the price + 24 h change and, under it, the 10-minute liquidations (shorts / longs,
  labelled) and the session score. The round targets, trade pressure, intensity, liquidation sources and unit values are
  in `#auxPan` ("market pulse", left, under the status row), which folds to one line (`ek_bf_aux_min`) and scrolls when
  the window is short; hidden on phones, where the mobile "stats" tab gained the round targets. Liquidity panels lost
  "(bull army)/(bear army)". Checked at 1437×840, 1180×760 and 390×844 (no panel overlaps).
### 2026-11-14 · The Observatory, stage 5: options skew, Gate account counts, curve history, liquidations since 2023, Hyperliquid positions (owner's request in chat, not by the loop)
- **Why:** asked what else could be added, the owner said "build all five": the three items left "in the works" plus two
  possible from data already measured. He also had the hub's "not possible with free data" list removed.
- **What:** `/charts/options/` gains two views — *Smile* (the out-of-the-money IV of every strike of one expiry) and
  *Term structure* (at-the-money, 25-delta call and put IV of every expiry) — a fifth tile (30-day 25-delta risk reversal
  with the 30-day ATM IV) and a risk-reversal column in the expiry table (`optmath.js`: Black delta from each option's
  own mark IV and its expiry's future, IV at ±0.25 delta on the line between strikes, 30-day values between expiries).
  `/charts/long-short/` gains Gate's real account counts (`long_users`/`short_users`, and its top traders by number and
  size) and the 3-month and 1-year ranges — the only lines that reach the owner, since no `*.binance.com` host answers
  him. `/charts/basis/` gains *Curve history* (30/90/180-day constant-maturity yearly basis, day by day since 2019-09,
  from `data/obs/curve_hist.json`). `/charts/liquidations/` gains *Since 2023* (Gate's daily rows from 2023-10-11, and
  before Gate's first row the site's own archive `data/obs/liq_archive.json`). New page `/charts/hyperliquid/` (tab 4 of
  15): where real Hyperliquid positions would be liquidated, from `data/obs/hl_liq.json`. Bot: a Web App button for it;
  assistant: in its feature list; hub: its card, the changed cards, the "in the works" section hidden while empty.
- **CI steps (update.yml):** `scripts/obs_curve.py` (Deribit `public/get_tradingview_chart_data` of every monthly and
  quarterly future — **asked as a JSON-RPC POST: Deribit answers the GET form of that method with HTTP 400, from CI and
  from the owner's browser alike, but answers the POST**; candles of expired futures reach back to December 2019; spot =
  Coinbase daily close from `premium_d.json`), `scripts/obs_liqarch.py` (15 coins; the days Gate still gives are worked
  out again each run, the days it no longer gives stay), `scripts/obs_hl.py` (Hyperliquid's leaderboard, 39 MB, lists
  ~48,000 accounts; the step reads `clearinghouseState` of as many as fit in 200 s at 9 a second, the largest and the
  most active in turn — first run: 1,807 accounts, Bitcoin longs 20.5 % and shorts 32.1 % of open interest; the page
  shows that coverage and adds nothing for unread accounts; no addresses are published).
- **Facts learned (measured 2026-11-14):** Gate's daily rows go back to 2023-10-11; 8 % are empty (zero taker volume),
  and **the day before an empty daily row is cut short** (on all ten such days in the 4-hour window its liquidations
  were a fraction of the 4-hour sum, e.g. 2026-11-12: $0.46M against $17.2M) — both are drawn pale, like the hourly rule.
  Daily rows are valued at the day's closing mark price (a few per cent off the 4-hour sums on days the price moved).
  Gate's `from=` parameter is refused for anything older than its 2,000 most recent rows. Hyperliquid's `info` API
  answers GitHub's runners. OKX's liquidation list leaves orders out (stage 4 note) — unchanged.
- **Tests:** `node tests/test_obs_opt.js` (44: delta, 25-delta IV and term structure against hand-worked values),
  `node tests/test_obs_flow.js` (92: daily bars, archive bars, Hyperliquid bins), `python3 tests/test_obs_more.py` (40:
  the three CI steps against pretend sources), `python3 tests/obs5_e2e.py` (127 checks in Chrome: every new view against figures
  worked out in Python; four languages × two widths), the older suites again (`obs_e2e.py` 524: two checks of the
  open-interest change tile had a tolerance tighter than the tile's one decimal and failed at some hours of the day —
  widened to half a decimal; `obs3_e2e.py`: five option tiles, fifteen tabs, empty "in the works"), i18n (516 keys × 4),
  bot, full build in a scratch copy, leak guard clean.
- **After the first CI run — fix (commit 432262b1):** the curve history came out only up to 2022-06-01, its last day with
  a 30-day value of 83 % a year. Cause, measured in the owner's browser: **since mid-2022 Deribit's daily candles run
  08:00→08:00 UTC** (BTC-30DEC22: 153 daily candles at 00:00, 213 at 08:00; BTC-26DEC25: none at 00:00), and the step
  kept only 00:00 candles. It now asks for 2-hour candles (resolution `120`; `240` is refused, hourly is capped at 5,000
  candles) and takes the one opening at 22:00, which closes at 00:00 — equal to the old daily close on 189 of 189 days of
  BTC-27MAR20. A run with any future unanswered keeps the previous file; the file carries `complete: true`, and one without
  it is rebuilt from 2019 (hourly at most). Deribit answered 70 requests in a row from the browser without a rate limit.
  Rebuilt file: 2019-09-28 → 2026-11-13, 2,586 days, 18 days without a value (no future on one side).
- **Live check (2026-11-14, owner's browser):** options term structure — page vs an independent calculation from Deribit's
  book, max 0.0085 IV points; long/short — Gate line = raw row (20,801 long · 10,057 short = 67.409 %); liquidations
  "since 2023" — 1,131 bars from 2023-10-11, all 798 daily bars equal Gate's raw `long_liq_usd`/`short_liq_usd`, the pale
  rule (empty row or the row after it empty) matches on every day; Hyperliquid — tiles = sums from `hl_liq.json`, the
  file's open interest = Hyperliquid's own ($2.56B), 6 of 8 BTC positions of the 40 largest accounts found in the file
  (the other two had changed since the file's hour), no address in the page, `kPEPE` left out (no logo); curve history —
  cm30/cm90/cm180 worked out again from Deribit's 2-hour candles on 8 days (2020-06-15, 2022-06-15, 2024-03-11,
  2026-11-13, BTC and ETH) equal the file within 0.003; its spot closes within 0.1 % of Binance's daily closes.
  The liquidation archive gets the day-before-an-empty-day rule on its next daily run (it only matters for days Gate no
  longer gives, of which there are none yet).
### 2026-11-14 · The Observatory, stage 4: real liquidations, CVD, basis and Coinbase premium, stablecoins and SSR (owner's request in chat, not by the loop)
- **Why:** after stage 3 the hub still listed four items as "in the works"; asked which to build first, the owner answered
  "all together". With them the section has fourteen charts.
- **What (four pages, کوردی · فارسی · العربية · English, each with its own address, text and tab):**
  `/charts/liquidations/` — dollars of longs and shorts really liquidated, bar by bar: 24 h and 3 d in hourly bars, 1 w
  in 4-hour bars, 1 m / 3 m / 1 y in daily bars (shorts up, longs down), under the price and over the open interest;
  tiles (last 24 h on Gate and on OKX, the range's total, the longs' share, the largest bar), a table of the last 14
  bars, and OKX's largest liquidation orders of the last 24 hours. `/charts/cvd/` — cumulative net taker buying on
  spot against futures, 24 h … 1 y, in coins or dollars, under the price. `/charts/basis/` — three views: the Coinbase
  premium (plain and Tether-adjusted, hourly for 90 days and daily since 2017, with the day's rank in history), the
  perpetual's premium index, and the futures curve with the dollar gap, the basis and the yearly basis of every
  expiry. `/charts/stablecoins/` — the supply of dollar stablecoins since 2017, its 30-day change, Tether / USDC /
  the rest, and the SSR against Bitcoin's market value, with a table of the well-known coins (each with its own
  logo; a coin without one is not listed). Zoom, PNG, share link, full screen on every page.
- **Data:** liquidations, CVD, the perpetual's premium and the curve are read in the visitor's browser (Gate, OKX,
  Binance's public mirror, Bybit, Deribit — all already in the CSP). Two new update.yml steps (`continue-on-error`):
  `scripts/obs_premium.py` (Coinbase Exchange and Binance spot candles; hourly) writes `data/obs/premium.json` and
  `premium_d.json`; `scripts/obs_stables.py` (DefiLlama; every 3 hours) writes `data/obs/stables.json` and
  `stables_now.json`. Both keep the previous files when an answer looks broken (too short, a start that moved, a total
  20 % away, a close 10 % away from the other exchange's).
- **Facts learned about the sources (measured from the owner's browser on entekhab.net, 2026-11-14):**
  *Gate* `futures/usdt/contract_stats`: `long_liq_usd`, `short_liq_usd`, `long_taker_size`, `short_taker_size`
  (contracts), `mark_price`, `open_interest_usd`; 2,000 rows at most; `long_liq_usd` is exactly `long_liq_amount`
  (coins) × the period's closing `mark_price`, so 4-hour rows differ from the sum of their hours (BTC, 77 days:
  median 0.13 %, worst day 1.06 %) while taker sizes add up exactly; a row exists for every period of every contract,
  however quiet (checked on a contract with $2 of daily volume); 5-minute rows add up exactly to the hourly ones;
  the statistics stop now and then for every contract at once (the same six hours in 2,000 for BTC and LTC) — the empty
  period has no taker volume on BTC_USDT and the period before it is cut short; the daily rows have whole days
  empty; its open interest is exactly twice `contracts/<name>.position_size` (both sides). Error answers carry no
  CORS headers. *OKX* `public/liquidation-orders`: the last 24 hours only, 100 a page, `after` exclusive, several
  orders can share a millisecond — **and the list is not a clean ledger**: in a dense burst the same 150 ms came back
  with 13 orders for one cursor and 12 partly different ones for another, every answer repeatable; two walks over the
  same day (4,380 and 4,388 orders) shared all but 53 / 61. Nothing returned is invented, something is always left out. *Bybit* `premium-index-price-kline`: newest first, only the close is dependable.
  *Binance:* the public mirror refuses an unknown symbol without CORS headers (a page sees a dead request, so the CVD
  page asks for BTCUSDT to tell "no such market" from "no connection"). *DefiLlama:* `stablecoincharts/all` has one row
  a day since 2017-11-29 with the date as a string of seconds; the per-coin variant has the same shape but sends no
  CORS headers to another origin; the newest row's coin amounts are a snapshot and its dollar value still moves a
  little with prices until the row is closed. **The owner's own connection reaches Gate, OKX, Bybit, Deribit,
  `data-api.binance.vision`, DefiLlama and Coin Metrics, but no `*.binance.com` host and not
  `api.exchange.coinbase.com`** — which is why the premium is read by CI and the CVD page has Gate as a second source.
- **Honesty rules kept:** the liquidation history is Gate's (and OKX's last day), said on the page: Binance and Bybit
  publish liquidations only as they happen, so these are not the whole market's figures; a period the source missed
  is pale and counted in the note, never filled; CVD starts at zero at the left edge and the page says its level
  means nothing by itself; a yearly basis is not worked out for an expiry nearer than two days; the premium is
  divided from stored closes, closed candles only; the SSR names its day when Bitcoin's value is a day behind the
  supply; the hub's "in the works" list now holds what is really not built (history of the curve, IV skew and term
  structure, a liquidation archive longer than 11 months).
- **Tests:** `node tests/test_obs_flow.js` (84), `python3 tests/test_obs_flowdata.py` (69: both CI steps against pretend
  sources in the real formats, then flowmath.js on the written files), `python3 tests/obs4_e2e.py` (478 checks in
  Chrome: the four pages, two widths, four languages, source failures, the hub), the older suites again because the
  chart read-out changed (`obs_e2e.py` 524, `obs3_e2e.py` 346 — its tolerances no longer depend on the day it runs),
  `test_obs_i18n.py` (450 keys × 4), `test_bot_obs.py` and the other bot suites, a full site build in a scratch copy,
  leak guard clean.
- **Live with real data (owner's browser on entekhab.net, 2026-11-14 04:48–08:20 UTC, Persian UI):**
  *Liquidations (BTC, 3 months):* the 24-hour tile $67.96M (longs $60.93M, shorts $7.03M) and the days 11-11, 11-12
  (pale: Gate missed 02:00–03:00), 11-13 and 2026-08-19 (from 4-hour rows) equal plain sums over Gate's raw rows to
  the dollar; 90 bars, 6 pale, 6 from 4-hour rows; the open interest is half of Gate's two-sided figure; the table's
  times are UTC. *CVD:* BTC 1 week spot +388 BTC = 387.94 from the mirror's candles, futures −11.2K BTC = −11,244.68
  from Gate's rows (the page says Binance futures did not answer on this connection and the line is Gate's); PEPE
  3 days in dollars −$4.95M / −$1.15M, both equal to the same sums by hand (Gate's multiplier 10,000,000).
  *Basis:* the premium tiles equal the file's summary (07:00 UTC close: Coinbase 67,311.74, Binance 67,376.01,
  −0.095 %, Tether-adjusted +0.003 %); all 1,000 Binance hours compared with the mirror are identical; the daily file
  has 3,375 of 3,376 days since 2017-08-17 and agrees on every one of the 357 Coinbase and 427 Binance days that
  `silent_exit_store.json` also keeps; Bybit's premium index (mean, high, low, last closed) and Deribit's curve
  (25DEC26: basis +0.582 %, +5.18 % a year) equal the same arithmetic by hand. *Stablecoins:* $286.98B for 11-13,
  USDT $175.19B, USDC $69.20B, the three newest days equal DefiLlama's own rows, SSR 4.77 = 1,369.52B ÷ 286.98B;
  twelve coins in the table, every logo loads. The first CI run wrote all four files (premium back-fill complete:
  `full` lists every Coinbase series); the bot's lines are fed by the same summaries.
- **Changed after seeing real data:** OKX's sum was shown as if the list were complete — the tile now says
  "(at least)", the table's caption and the method text say the list leaves orders out in the busiest seconds
  (measured: a walk holds 98.5–99.7 % of the dollars two walks find together), and the loader's head records it.
  The liquidations page explains how Gate values a period. The CVD page tells "no spot market" from "spot not
  readable": the mirror refuses an unknown symbol without CORS headers, so it asks for BTCUSDT once. `V` is 8.
- **Could not be exercised live:** the Binance-futures line of the CVD page (no `*.binance.com` host answers from the
  owner's connection) — it is covered by the browser suite with Binance's real format only.
- **Owner, same day, after seeing the hub:** remove the section "با دادهٔ رایگان شدنی نیست" and its four items (SOPR,
  holder supply and HODL waves, CDD, per-exchange and miner flows) from `/charts/` — done in all four languages.
- **Left for later, noted in the Backlog:** Gate's statistics also carry `long_users` / `short_users`, the top
  traders' sizes and accounts and `lsr_taker` — a long/short page by real account counts is possible from them.
### 2026-11-13 · The Observatory, stage 3: options, on-chain and the Bitcoin cycle (owner's request in chat, not by the loop)
- **Why:** the owner repeated the request ("everything Glassnode, CoinGlass and CryptoQuant offer"). Stages 1–2 gave the
  CoinGlass side (liquidation heatmap and map, open interest, funding, long/short); this stage builds the four items the
  hub listed as "in the works": options, MVRV / realized price / NUPL, exchange reserves and flows, cycle indicators.
- **What (five pages, کوردی · فارسی · العربية · English, each with its own address, text and tab):**
  `/charts/options/` — Deribit's whole book for BTC and ETH: open interest by strike (all expiries or one, near the price
  or every strike, coins or dollars, index price and max pain marked), by expiry (stacked calls/puts and a table: days
  left, put/call, notional, max pain, ATM IV), and DVOL as candles under the daily index price (1 month … all, paged
  back through Deribit's `continuation`). `/charts/mvrv/` — MVRV, MVRV Z-Score, NUPL (five named bands), market
  against realized value; BTC and ETH. `/charts/exchange-flows/` — exchange reserve with its share of the supply, daily
  net flow with the 30-day sum, inflow and outflow, a table of the last 14 days. `/charts/network/` — active addresses,
  transactions, hash rate with its 30/60-day averages, miner revenue with the fee share, Puell, stock-to-flow (the
  ratio only). `/charts/bitcoin-cycle/` — Mayer, 200-week average, Pi cycle, 2-year multiplier, golden ratio,
  drawdown, and a table of nine measures with today's value, the conventional bands and the share of all days at or
  below today's value. Range 1 y … all, log/linear, zoom, PNG, share link on every page.
- **Data:** `scripts/obs_chain.py` (new update.yml step, `continue-on-error`) reads Coin Metrics' community API (the
  catalogue first, so a measure that leaves the free tier is dropped and named instead of failing the request) and
  writes `data/obs/chain_btc.json`, `chain_eth.json` (12 columns, 6 significant digits, about 0.5 MB for Bitcoin) and
  `chain_now.json` (the day's figures for the bot). It asks at most every 3 hours and rewrites a big file only when a
  number in it changed. Options are read in the visitor's browser from www.deribit.com (already in the CSP).
- **Facts learned about the sources (measured from the owner's browser on entekhab.net, 2026-11-13):** Coin Metrics'
  community tier has 31 daily BTC measures — among them CapMVRVCur, FlowInExNtv / FlowOutExNtv / SplyExNtv (since
  2011-04), HashRate (TH/s), IssTotNtv, FeeTotNtv, AdrActCnt, TxCnt — but no realized cap, SOPR, CDD or per-exchange
  supply; one request returns all 6,523 days (4.5 MB), with no gaps; CapMrktCurUSD = PriceUSD × SplyCur exactly, so the
  market value needs no column of its own; the newest days of the exchange measures carry `-status: flash`
  (provisional). Its catalogue lives at `/v4/catalog-v2/asset-metrics` (the old `/catalog/` refuses `assets`).
  Deribit: the book is one request (978 BTC instruments, 0.5 MB); DVOL is `[t, o, h, l, c]`, 1,000 rows a page;
  `get_delivery_prices` gives 100 days a page whatever `count` says; `get_tradingview_chart_data` has no CORS.
- **Honesty rules kept:** nothing is filled in (a missing day is null and an average that spans it is not drawn);
  max pain is called arithmetic, not a forecast; the bands are called conventions and every banded figure carries its
  rank in history; the cycle table has no verdict; the exchange figures say they cover Coin Metrics' list of
  exchanges and that recent days are provisional; the hub now names what no free source gives (SOPR, CDD, HODL
  waves, holder cohorts, per-exchange reserves, miner flows).
- **Verified:** `tests/test_obs_chain.js` 59 checks (closed forms: a flat market, a straight line, a planted high, a
  gap); `tests/test_obs_opt.js` 33 (a book worked out by hand, ties, decimal strikes); `tests/test_obs_chain.py` 60
  (Coin Metrics' real row shape, the Python summary equal to the JavaScript one to 9 digits on three files, main()
  against a fake API: skipped when fresh, shorter answers refused, dropped measures, unreadable catalogue);
  `tests/obs3_e2e.py` 346 checks in Chrome (every tile, table and series against known answers, all controls, share
  links, PNG, four languages at 1280 and 390 px, Deribit or the data file missing); `tests/obs_e2e.py` 524 (stages
  1–2 unchanged); `test_obs_i18n` (313 keys × 4), `test_bot_obs`, the other bot suites, a full site build in a
  scratch copy (sitemap, menu, assistant index carry the five pages), leak guard clean. One bug found by the tests and
  fixed before publishing: the strike labels dropped zeros (50,000 showed as "5K").
- **Live with real data (owner's browser on entekhab.net, 22:15 UTC, after the first CI run wrote the files — 6,523 days
  of Bitcoin in 0.56 MB, 4,124 of Ether in 0.36 MB):** the tiles equal Coin Metrics' own row for 2026-11-12 read
  directly (price 71,280.42, MVRV 1.3241, exchange supply 2,723,131, inflow 26,241 / outflow 27,151, hash rate
  877.65 EH/s). History comes out where the literature puts it: the Pi lines cross on 2013-04-06, 2013-12-05,
  2017-12-16 and 2021-04-12; MVRV 4.25, Z 8.8, Mayer 3.64, Puell 6.6 on 2017-12-17; MVRV 0.78, Puell 0.43 on
  2022-11-21. The options page's totals (342,517.8 BTC: calls 193,606.3, puts 148,911.5, put/call 0.7691) and the
  max pain of the first five expiries equal an independent recomputation from Deribit's book at the same moment.
  Stage 2's open-interest table was checked the same way: Binance $6.71 B, Bybit $4.74 B, OKX $2.31 B = their own
  endpoints.
- **Changed after seeing real data:** (1) miner revenue is offered for Bitcoin only — Ether has no miners and burns most
  of its fees, so "issuance + fees" is nobody's revenue there. (2) Coin Metrics' exchange supply rose 46.9 K BTC in 30
  days while its daily net flows sum to −54.1 K: the supply also moves when new exchange addresses are identified.
  The page and its note now say so instead of leaving two figures that seem to contradict each other.
- **CI, as it went:** the push runs were replaced by the chain's own next sync run (as update.yml documents); a light
  rebuild (pages.yml) puts the pages up but writes no data, so the charts showed "the data is not here yet" until the
  sync run had run `obs_chain.py` (about 20 minutes after the push).
- **Bot / apps / assistant:** bot section «🔭 رصدخانه» lists the ten charts as Web App buttons and, when the files are
  there, the day's figures (MVRV, NUPL, realized price, exchange reserve and 7-day net flow, Mayer, Puell, drawdown
  from `obs/chain_now.json`; Deribit's put/call and max pain from `lab.json`) in five languages; the site menu has
  «نمودارهای آنچین بیت‌کوین» under «تحلیل»; assistant FEATURES and the sitemap follow `build_obs`. The Android and
  Windows apps load the site, so they have the pages as they are.
- **Stage 2, for the record (commit fb46bb7, same day; its Log entry was never written):** `/charts/open-interest/`,
  `/charts/funding-rate/`, `/charts/long-short/` — six exchanges read in the browser, every funding rate brought to
  8 hours from the contract's own settlement interval, an exchange whose price for a ticker is more than 15 % off left
  out and named; `assets/obs/ts.js` (OB.TS) and `OB.ui` date from it.
- **Limits (also on the pages):** on-chain points are closed UTC days, not live; Coin Metrics' exchange set is not
  every exchange; options are Deribit only (no CME); ETH has no hash rate, Puell or stock-to-flow.
- **Next (Backlog):** real liquidations day by day, futures basis and the Coinbase premium, CVD, stablecoin supply
  against Bitcoin's value, Hyperliquid's real positions.
### 2026-11-13 · Track record «ادعا در برابر نتیجه», academy skill tree, the owner's background clips (owner's request in chat, not by the loop)
- Owner supplied 7 reference clips (000–006, his Desktop\coooode). Used as moving backgrounds (assets/bg/, sound
  stripped, re-encoded small, poster first): **000** light lines → behind the top of /track-record/ and the reality
  pages (/reality/, /ledger/, /iran-friction/, /hype/, /silent-exit/, /iran-correlation/); **006** the reader
  dissolving into his book → beside the /academy/ title. `deep.js` part 6 (`BANDS`) places them; a still poster on
  lite devices, reduced motion, Save-Data and hidden tabs; plays only in view. Used as patterns, not as footage:
  **003** isometric cube field → the academy skill tree; **004** sliding glass pill → the tree's filter switch;
  **005** text ripple → `[data-ds-ripple]` (deep.js part 7, mouse only) on the academy title. **001** and **002**
  not used: light-theme UI, and 002 is another studio's poster design with its own lettering.
- /track-record/: «ادعا در برابر نتیجه» (three usual expectations vs this archive's own number, random baseline,
  p-value; confirmed only at p < 0.05; for "posts come before the move" a significant pre-move refutes it) and
  significant / not-significant cards that look different (lit border vs dashed). fa · ckb · en.
- /academy/: «درخت مهارت» — one isometric cube per lesson, a row per faculty (first lesson next to its name in RTL),
  states from the learner's own progress in this browser (mastered / open / locked, the next lesson pulses);
  faculties in production show «در حال تولید», no cubes. Filter all / open / mastered.
- `DEEP_VER` 3. Verified: screenshots 1280 / 390 px, videos play, no sideways scroll, 0 JS errors; deep_e2e 104,
  test_seo_struct, test_build_links, academy_check 0 problems.
### 2026-11-13 · /calendar/ + bot: each user's own time zone and alert times (owner's request in chat, not by the loop)
- Page (`calendar/cal.js`): besides Tehran / Erbil / UTC / device, a city list (summer time through Intl) or any fixed
  UTC offset (−12 … +14, :30/:45 included). Every time on the page, the clock, the reminders' texts and the bot link follow it.
- Lead time: 5 min … 1 day or any custom minutes, for the browser reminders and the .ics alarm; a new switch rings for
  every red US release automatically. The bot button carries the zone and lead over: `?start=ec_<o±min|zArea-City>_l<min>`.
- Bot (`scripts/bot_econ.py`): «📅 تقویم اقتصادی» gets «منطقهٔ زمانی» (`ec:tz` → `ez:<IANA|o±min>`, same 16 cities +
  38 offsets) and «زمان هشدار» (`ec:ld` → `el:<min>`, several at once: 5/10/15/30/60/120/240/1440). Private heads-ups
  now go per user at each chosen lead, written in the user's clock; one message covers leads passed while the bot was
  down; nothing under a minute before. The group posts (topic 47540, 30 min, Tehran/Erbil/UTC) are unchanged.
- Checks: bot_econ self-test 20/20 (offsets incl. Berlin winter/summer, leads, deep link, late start), offline drive
  of the callbacks and `/start ec_…`, test_bot_v2 / test_bot_pro / test_ecocal pass, Playwright fa/ckb/en at 1280/390
  (times shift right, links, .ics TRIGGER, auto reminder rings, no overflow, no JS errors).

### 2026-11-13 · /dashboard/: the confirmed market regime at the top (owner's request in chat, not by the loop)
- `build_pages.regime_hero()` (+ `RH_CSS`): the confirmed regime of `data/regime.json` `rule.now` (label, days in it,
  a pending change with its days of the confirmation window), its five votes (Mayer, MA200 slope, weekly RSI,
  fear & greed, funding) with their values, four readings — sentiment (`market.json` fng), breadth
  (`brain.json` up/range/down of n coins), BTC momentum (24 h, RSI), risk (HMM top state's probability and switch
  risk) — and the last 180 days of the confirmed regime as a coloured strip (old → new, left → right). Any missing
  source leaves its part out. `RH_` names because `REG_FA` already exists further down (another vocabulary).
- Verified: real data from main, screenshots at 1280 px (fa, en shell) and 390 px; 0 JS errors; deep_e2e 104.
### 2026-11-13 · /market/: Faraz's feature list, done fully — backtests, optimizer, alerts, market watch, news, help, QR (owner's request in chat, not by the loop)
- Backtesting (`assets/pro/backtest.js`, new): one account model for replay and the strategy tester — balance, size (% of
  equity), leverage with liquidation (margin lost, 0.5% maintenance), fee per side, slippage (none on limit fills and
  targets), fixed or trailing stop, limit/stop orders. Each bar is walked as TradingView's broker emulator does (open →
  nearer extreme → farther extreme → close; ties go to the stop; a gap fills at the open). Strategy tester: EMA cross,
  golden/death cross, MACD, RSI, Bollinger, SuperTrend, Parabolic SAR, Donchian/turtles, and on BTC the published
  Kurdistani signals (acted on at the open after their daily bar closed — checked: their price is that bar's close).
  Up to 20,000 bars (older history fetched in windows, no gaps). Optimizer: every combination of ranges (capped by
  bars × runs), ranked by return, PF, Sharpe, win rate or drawdown. Report: 21 figures, equity curve with drawdown,
  trades table, CSV. Replay bar: order form, SL/TP editor, cancel, report, account settings; a new start keeps the results.
- Alerts (`panels.js`): % moves from the price at creation (up, down, either; «every» re-bases), alerts that follow a
  sloped trend line, ray, extended line or both sides of a channel (from the drawing's bell), an end date with a log
  entry, and new indicator conditions (EMA cross, SuperTrend flip, Stochastic level, volume spike ≥ n× average).
- News: a «news on the chart» layer (data/news.json, per bar, coloured by category, click → headlines with links, in the
  reader's language) and news alerts from data/newsreel.json (~13 KB, every 5 min while open; off / watchlist /
  important / all; the first read is a baseline).
- Market watch (`P.screener`): every Binance coin or Iran's market with 24h change, volume, 24h range, the site's 1 h RSI
  and trend; sort, filters (gainers, losers, top volume, RSI < 30 / > 70, at the 24h high/low), breadth, top movers.
- Help & support side panel (guide, shortcuts, assistant, Telegram group/admin, nightly class); QR code of the share
  link (vendored `assets/vendor/qrcode.js`, MIT, loaded only when sharing); CSV with a BOM, a local-time column and a
  file name for every market, plus one CSV for every chart of the layout; tabs of one browser stay in step (storage events
  reload drawings, alerts, lists).
- B-ADJ continuous futures (second push, same day): probed from the owner's browser at entekhab.net — Binance futures
  (fapi/dapi) and data.binance.vision fail there; Bybit and OKX answer with CORS, and Bybit serves expired coin-margined
  quarterlies. `BTC_F1` / `ETH_F1` (shown as BTC1! / ETH1!, kind `fut` in markets.js): the front quarterly (BTCUSD +
  H/M/U/Z + year), a bar belongs to the contract still trading when it closes, roll at expiry (last Friday of the quarter
  month, 08:00 UTC — checked against Bybit's deliveryTime), live bar polled every 5 s, list prices from Bybit's ticker.
  B-ADJ (legend button, remembered per symbol in `ek_pro_badj`): each roll's gap (next − expiring, at the expiring
  contract's last bar) added to every earlier bar. Checked on Bybit's real data in the owner's browser: 1,500 daily bars
  each for BTC and ETH back to 2022-10, 16 rolls, no gaps, every adjusted roll equal to the next contract's real price,
  latest price equal to Bybit's ticker. Tests: `tests/test_pro_fut.js` (17) and the E2E block `fut`.
- Bot «بازار زنده» text (5 languages), the assistant FAQ, the menu line and the page's own text updated. Apps are WebView
  shells of the site.
- Verified: `tests/test_pro_bt.js` (50 hand-worked account/strategy checks), `tests/test_pro_i18n.py`, new E2E blocks
  (bt, al2, news, scr, help) and the full suite.
### 2026-11-13 · The Observatory, stage 1: liquidation heatmap and liquidation map (owner's request in chat, not by the loop)
- **Why:** the owner asked for everything Glassnode, CoinGlass and CryptoQuant offer, at their quality or better, and
  gave CoinGlass's liquidation heatmap as the example. That is months of work, so it is built in stages; stage 1 is
  his example, done properly, plus the frame the rest hangs on (`/charts/`).
- **What:** `/charts/liquidation-heatmap/` — estimated liquidation levels over time and price for every coin with a
  perpetual on Binance or Bybit (both together or each alone), ten ranges (12 h … 1 y), three models, leverage tiers
  5x–100x switched one by one, four colour scales, threshold, zoom/pan/pinch, crosshair read-out, the levels standing
  now as a profile, the largest clusters above and below the price as tables, PNG, share link, full screen; under
  the chart a strip of the REAL liquidation orders (OKX history page by page, Binance or Bybit live from the socket).
  `/charts/liquidation-map/` — the present levels by price band and leverage with running totals from the price,
  look-back 24 h … 1 month, width ±5 … ±20 %. `/charts/` — the hub: these two, the related pages the site already
  had, and a plainly labelled "in the works" list. کوردی · فارسی · العربية · English.
- **Model (assets/obs/liqmodel.js, written out at its top):** a rise in open interest in a candle = new contracts, one
  long and one short each; entries spread over the candle's range; a long at leverage L is liquidated at
  entry × (1 − 1/L + maintenance margin), a short at entry × (1 + 1/L − mm); a level the price reaches is removed, and
  every level shrinks by the share open interest falls. Model 2 weighs the sides by the accounts' long share, model 3
  adds 10 % of volume as turnover. Maximum leverage and maintenance margin come from Bybit's public specification.
  Older, coarser candles before the window (30 days … 2 years) build the levels the window opens with.
  What is assumption and not data — the tiers, their equal weights, the 10 % — is said on the page.
- **Facts learned about the sources (measured from the owner's browser on entekhab.net, 2026-11-13):**
  fapi.binance.com and api.bybit.com answer with CORS; OKX `public/` and `market/` do, its `rubik/` statistics do not;
  Binance's open-interest history reaches back 30 days only and refuses an older `startTime` with HTTP 400 (the loader
  clips; the e2e mock refuses too), Bybit's reaches years; OKX liquidation orders come 100 a page, newest first.
  Also reachable with CORS and unused so far: Deribit, Hyperliquid (POST), Bitget, Gate, dYdX, CoinMetrics community.
  Not usable: BGeometrics' free API (its terms forbid passing the data on; SOPR/HODL-wave style metrics need a paid
  source), DefiLlama's CEX files in the browser (tens of MB: CI only).
- **Verified:** `tests/test_obs_liq.js` 78 checks on candles with hand-computed answers (null case, one jump, sweep,
  decay, tiers, the three models, wide candles, warm-up, sums, clusters, conservation); `tests/obs_e2e.py` 196 checks
  in Chrome with the exchanges mocked in their real formats (the data the model is fed equals the mock, a planted jump
  of open interest appears as the planted contracts at the computed price, every control, long ranges, the map's
  totals, four languages at 1280 and 390 px, unreachable exchanges); `tests/test_obs_i18n.py`; `tests/test_bot_obs.py`
  through refbot's real handlers in five languages; leak guard clean. **Live with real data (owner's browser):** BTC's
  open interest on the page = Binance 99,534 + Bybit 69,835 BTC = $11.71 B, the same as the two exchanges' own
  endpoints; maintenance margin 0.33 % and 150x from Bybit's specification; the bands end where the day's fall crossed
  them, as on CoinGlass's map of the same hours.
- **Changed after seeing real data:** the colour scale is nearly linear now (gamma 0.95, threshold 6 %): at 0.55 every
  band of a month of levels glowed and nothing stood out; clusters are peaks down to half their height (the first rule
  merged a whole band into one "cluster" $4,000 wide); the real liquidations moved from rings over the candles to a
  strip under the chart and are paged back to the start of the window.
- **Limits (also on the page):** an estimate, not positions; only Binance and Bybit feed the model; positions opened
  before the data begins are invisible; OKX's liquidation feed is one exchange.
- **Bot / apps / assistant:** bot section «🔭 رصدخانه» (`scripts/bot_obs.py`, in «تحلیل», Web App buttons for the three
  pages); the menu's «بازار» group lists the heatmap and the hub; assistant FEATURES; sitemap. The Android and Windows
  apps load the site, so they have it as is.
- **Next stages (Backlog):** open interest and funding across exchanges, long/short ratios, options (Deribit), then the
  on-chain charts CoinMetrics' community data allows (MVRV, realized price, NUPL, exchange reserve and flows, Puell…)
  and the cycle indicators computed from price.
### 2026-11-13 · /dna/: «اثر انگشت دارایی» — the 8 genes as one radar shape (owner's request in chat, not by the loop)
- New section on the DNA page (template `dna/index.html`, copied to every `/dna/<coin>/` by `build_dna()`): an SVG
  radar of the coin's 8 gene percentiles from `data/dna.json`, a dashed median ring, and up to two coins laid over
  it (choices: the 3 most similar coins + BTC/ETH/SOL), each with its similarity from the same file. No new number:
  every point is a gene value the page already shows. fa · ckb · en strings (Arabic from the English layer).
- Verified: screenshots at 1280 px (fa, en) and 390 px; no sideways scroll, 0 JS errors; `tests/deep_e2e.py` 104.
### 2026-11-13 · Knowledge network: grouped site search + related-page links (owner's request in chat, not by the loop)
- `scripts/build_links.py` (both workflows, after the builders, before seo_tidy): writes `/search.json` (777 rows:
  coins, glossary terms in fa/ckb/en, academy lessons, encyclopedia entries, indicators, DNA; ~24 kB gzipped,
  fetched only when search opens; git-ignored) and adds a «شبکهٔ دانش این صفحه» block to coin, glossary-term and
  DNA pages: DNA ↔ coin, comparisons, the glossary terms the page's own text uses (≥2 times), lessons whose text
  names the coin/term (≥2 times), the encyclopedia entry with the same English name. Every link is found in the
  pages, never invented; idempotent between `<!--ek:rel-->` markers. 164 pages linked on the first run.
- `assets/deep.js` search shows results in labelled groups (sections, coins, glossary, lessons, indicators, DNA,
  encyclopedia, archive); arrows skip the labels; on phones the descriptions are hidden. `DEEP_VER` 2.
- Verified: `tests/test_build_links.py` (made-up site, known answers, idempotence), `tests/deep_e2e.py` 104 checks,
  0 JS errors, screenshots at 1280 and 390 px.
### 2026-11-13 · /calendar/ «تقویم اقتصادی»: ForexFactory's calendar + FedWatch-style odds, in four languages, with Telegram alerts (owner's request in chat, not by the loop)
- **Page** `calendar/{index.html,cal.js,cal.css}` (built by the session, chrome.py STATIC, first block of the «بازار» menu
  after /market/, sitemap, assistant FEATURES → bot "events"). fa · ckb · en in the page's `I.*` dictionaries + `CAL_KINDS`
  (what each US release is and why it matters for crypto); Arabic from the English through i18n_ar/ar.js.
  Every currency and impact from `data/ecocal.json` (26 weeks), week navigation Sat–Fri, time zone Tehran / Erbil-Baghdad
  / UTC / device, impact + currency filters, "only what moves bitcoin", search, the next red release with a countdown and a
  "volatile window" banner (±30 min). Each row: actual (coloured hawkish/dovish for bitcoin), forecast, previous, BTC 1h/4h
  after the release; click → explanation, how to read a beat or a miss, the last 10 releases of the same title with BTC
  reactions and a bar chart. Bell → browser reminder 15/30/60 min (localStorage `ek_cal_rem`, sound + Notification while
  the page is open), a .ics file with a 30-min alarm, or the bot. "All red US releases this week" as one .ics.
- **Fed odds** (`#fed`): current target range from the latest FOMC statement, Kalshi's odds for every open meeting
  (bars, table, implied rate path, history chart). CME's FedWatch data is not used; the page names Kalshi.
- **Data** `scripts/econ_live.py` (update.yml step after ecocal, continue-on-error) → `data/econ_actual.json` (official
  actuals: BLS v1 API without a key for CPI, core CPI, PPI, core PPI, payrolls, unemployment, hourly earnings — at most
  every 20 min, every run for 3 h after a release; the Fed's statement for the rate) and `data/fed.json` (rate + Kalshi +
  history, one point per 2 h). Logic in `scripts/econ_src.py` (self-test 23 checks: series checked against
  ForexFactory's "previous" — Sept CPI 0.6%, PPI 1.3%, core PPI 0.7%).
- **Telegram** `scripts/bot_econ.py`, called from `refbot.minute_jobs`: 30 min before every red US release (elections
  excluded) a heads-up in @Coin_Kurd_Group topic 47540 (Persian; time, forecast/previous, BTC's past 1h moves, how to read
  it, Kalshi odds), then the result as a reply (official number via BLS/the Fed — site file first —, beat/miss, BTC since the
  release minute from Binance 1m klines). The same two messages go privately to users who opted in (owner's choice: opt-in
  only): section «📅 تقویم اقتصادی» (key "events", now EC.section with an on/off button), callbacks `ec:on`/`ec:off`, deep
  link `?start=ec`. State in `s["econ"]` (state branch); a release missed while the bot was down is never posted late.
- Checked: self-tests (econ_src 23, bot_econ 8), tests/test_bot_v2.py, test_bot_pro.py, test_ecocal.py pass; Playwright
  fa/ckb/en at 1280/390 with real ecocal.json and realistic fed.json: 0 overflow, 0 JS errors; reminder stored, .ics files
  valid, English/UTC switch. The live BLS, Fed RSS/statement and Kalshi formats were read from the owner's browser.

### 2026-11-13 · Every page except the homepage: depth ("Deep" layer), reading tools, search-as-you-type, structured data (owner's request in chat, not by the loop)
- **Why:** the owner sent a redesign brief for the inner pages (UI depth, UX, SEO) and asked for it to be applied with
  the site's own colours, the homepage untouched. The brief's navy/cyan palette was not used: the brand's black, bitcoin
  orange, gold and the far teal stay. Its ideas were applied where the site did not already have them (it already had
  page transitions, breadcrumbs on most generated pages, related links, FAQ blocks, focus rings and hreflang).
- **Look (`assets/deep.css`):** three fixed layers behind the page (two star fields, the light, a vector floor to a lit
  horizon that stays out of the text column), glass on the existing cards with a lit upper edge and a deeper shadow,
  a candle mark before section titles, the breadcrumb as a capsule, a lit edge where the footer begins, orbits on the
  404 page. With scroll timelines (Chrome/Edge/WebView) the stars slip and the floor comes toward the reader.
- **Behaviour (`assets/deep.js`):** blocks below the first screen rise into place once; cards take light under the
  pointer; a progress line on long pages; a rail of the page's sections in the free margin (≥1100 px, ≥3 sections);
  Ctrl/⌘+K opens the site search, which now lists matching sections (from the page's own menu, in all languages)
  and coin pages (from `/api/v1/index.json`) while typing — plain Enter still searches the archive as before.
- **Not touched:** the homepage, `/battle/`, `/market/`, `/kids/` (`DEEP_OFF`); the encyclopedia app has its own
  shell and theme and does not load the site switch. No text, layout, URL or colour of the brand changed.
- **SEO (`scripts/seo_struct.py`, both workflows):** audit of 5,861 built pages — titles, descriptions, one visible
  h1, hreflang and sitemap were already in order; missing were a BreadcrumbList on ~4,300 indexable pages, a preview
  picture on 1,520 encyclopedia pages, any structured data on ~60 pages and a canonical on /lab/. After the step:
  4,966 pages completed, every indexable page has all four; second run changes 0.
- **Also fixed:** `/dna/<coin>/`, `/indicators/<id>/` and `/signals/` are copies of hand-written templates and went
  out with the stale switch of the committed file (ui2.css?v=3, nx.css?v=7); `build_pages.py` now refreshes the
  templates first.
- **Verified:** `tests/deep_e2e.py` on a full build — 100 checks at 1280 and 390 px (layer on/off per page, no
  sideways scroll, every block arrives, progress, rail, search incl. Persian query / coin page / markup-as-text /
  keyboard, reduced motion, lite mode, no JavaScript), 0 JS errors; `tests/test_seo_struct.py` (made-up site with
  known answers, idempotence); `tests/mm_e2e.py` 263/263 with the layer on; `kids_check.py` 0 problems; leak guard
  clean; screenshots looked at: 32 page families at 1280 px in Persian, samples at 390 px and in English.
- **Bot / apps:** the Android and Windows apps load the site, so they show it as is. Nothing here has a place
  in the Telegram bot (no new section or data).
### 2026-11-13 · «نبرد من»: no physical errors, every element fights, Hollywood cinema (owner's request in chat, not by the loop)
- **Nothing passes through anything.** New `battle/nav.js` (hull-exact A* with turn room). Vehicles drive planned routes
  of straight, arc, pivot and reverse legs, each checked against every solid at 0.25 m steps with the hull's own size.
  Each base has a motor-pool shed (`GFX5.GAR`) with a roll-up door that takes one vehicle at a time, and a gate that
  passes one direction at a time; inbound vehicles wait in holding bays. Soldiers, robots and dogs step aside for
  vehicles. Ships keep loops that never bring two hulls, or a hull and the pier, together.
- **Nothing floats or vanishes.** Radar and microwave dishes are solid shells (`G.dishGeo`), so no angle hides them.
  Floating parts (ship superstructure, shed slats, ruin slab) were seated. The pier's bare poles are now real lamp
  posts with an arm, a head and a lit lens, standing clear of the crane's load.
- **Every element has a battle role.** Radars and searchlights track incoming aircraft and missiles (`THREATS`).
  Drones spot targets for the guns. Strikes of tier 5 and up hit an enemy site (dump, yard, hangar, barracks, comm,
  dome, TEL or SAM); the SAM intercepts about 45%, and a hit site burns for 40 s. Helicopters use base helipads, or
  the carrier. Patrol boats fire. Comm masts relay.
- **Cinema** (`CINE` in battle.js): acts (theatre, armies, yard, front, sea, sky) and a shot for each big event (guns,
  heli, jets, missile, raid, wall, naval, robots, sat, sub, win). Hard cuts, FOV punch, shake and handheld drift; the
  camera never sits inside a model, and it side-steps a lamp or flag pole near the lens so no pole splits the frame
  (`CINE.poles`, found live in the owner's browser and fixed the same day).
- **Verified:** `tests/battle_ground.py` (160 s, exact hull against every shape: zero violations),
  `tests/battle_geometry.py` + `battle_audit.js` (no part floats), `tests/battle_navy.py` (no hull touches another or
  the pier); harness `tests/battle_harness.py` (Playwright + SwiftShader); screenshots of bases, harbour and cinema.
- **Bot:** `battle_text` in five languages gained the "nothing is just for show" bullet and the Hollywood camera.
  **App:** it loads the site, so it shows this as is.
### 2026-11-13 · /bitcoin/ «درک بیت‌کوین»: the halving page + a film in Persian and Kurdish (owner's request in chat, not by the loop)
- Static page `bitcoin/index.html` + `bitcoin/bitcoin.{js,css}` (page and films went up 2026-11-12 in 7316fa0; the wiring
  followed 2026-11-13): chrome.py STATIC, «آموزش» menu right after the map, GLOW; sitemap list in build_pages.py;
  assistant FEATURES; a URL button at the top of the bot's Learn menu in 5 languages. Text is fa · ckb · en in the
  page's `I.*` dictionaries (Arabic comes from the English through i18n_ar/ar.js). Edit the dictionaries in
  index.html directly.
- Every supply / reward / halving figure is computed in the browser from Bitcoin Core's rule (50 BTC in sats `>>`
  halvings): max 2,099,999,997,690,000 sats; 20 M at block 939,999; last 40 years 2.4948 BTC; 99% ≈ 2035;
  20,999,000 ≈ 2066. Live values: mempool.space (tip, hash, price, hashrate), Binance price fallback, then
  `/data/btcinfo.json`. The halving ETA uses the 10-minute target (bitcoinblockhalf.com's convention).
- The owner's seven images are redrawn natively (no third-party pictures): his halving table with his "probable price"
  column (labelled as the Coin Kurd model, not a forecast), the binary right-shift table, coin stacks, a 33-notch clock,
  nested halves (area = coins of each era), a monthly log chart with the halvings, days per price decade, a live
  proof-of-work card and (2026-11-13) world wealth in bitcoin: UBS's > $470 trillion ÷ live price vs coins in
  existence (≈ 340× at $68.8k; the owner's Dec-2023 picture said 500×). Plus the retirement-funnel calculator, a DCA
  mini calculator (links to /dca/), wallet-safety steps, the quantum note (BIP-360 not active) and 22 "future headlines".
- 2026-11-13, owner's request: the homepage hero's second button now opens /bitcoin/ «درک بیت‌کوین» instead of
  /satoshi/ (`assets/nx-home.js` template + `scripts/nx_prerender.py` run on index.html). /satoshi/ stays in the menus.
- 2026-11-13 fixes: era legend said "next 25 eras: 0.1%" — it is 27 eras, 1.5625% (≈ 328 k BTC); legend percentages
  no longer show trailing zeros in Persian/Kurdish digits.
- Film: `bitcoin/film-{fa,ckb}.mp4` (2:33, 1280×720, H.264 + AAC, ~8 MB each, preload="none") and posters/og.jpg,
  rendered frame by frame from a deterministic HTML stage with the site's font, coin and logo; the score was
  synthesized in code (no samples). Stage and score sources are not in the repo.
- Checked: Playwright 1280/390 in fa/ckb/en with mempool mocked in its real formats, 0 overflow, 0 JS errors, no video
  bytes before play; bot menu in 5 languages; assistant index lists it. Published from the owner's browser through
  GitHub's upload page (the cloud session had no push credential).

### 2026-11-13 · /market/: toman markets, every Binance coin, and the rest of Faraz's list (owner's request in chat, not by the loop)
- Iran's market in toman (`assets/pro/markets.js`, symbols `IR_<KEY>`): dollar, euro and 19 more currencies, 18k/24k gold,
  mesghal, the melted-gold rate, ounce, five coins and the coin bubble, silver and tether — tgju.org public data in the browser
  (history from its TradingView datafeed, latest price from its tables, `ajax.json` as fallback; rial ÷ 10; 5-minute bars
  at least, tether daily). Any Binance coin in toman (`BTC_IRT`…) is computed: the Binance bar × tether's toman rate
  (daily closes interpolated, today's tick live) and says so. Toman prices: no decimals, grouped digits. CSP: tgju hosts.
- Watchlists: «همهٔ بایننس» (every USDT pair that has a logo; rows on screen stream, the rest get one REST snapshot),
  «بازار ایران», a filter box, search tabs by market, and sections (headers that fold, rename, remove, «move to
  section»; the site-wide `ek_watch` stays symbols only — its headers live in `ek_pro_watch.lay.site`). `scripts/logos.py`
  now fetches logos for every Binance base (CoinGecko pages + CoinCap, 220 a run): a coin without a logo stays hidden.
- The rest of Faraz's list: 17 chart types (volume candles, high-low and HLC area as a custom series; Renko, Line Break,
  Kagi and Point & Figure rebuilt from closes with an ATR(14) box or the user's own, indicators and replay on the rebuilt
  bars); 70 indicators (48 new: HMA, DEMA, TEMA, VWMA, SMMA, ALMA, LSMA, McGinley, MA cross, ribbon, envelopes, Alligator
  drawn ahead, fractals, pivot points by auto period, ZigZag, AO, AC, momentum, TRIX, UO, PPO, TSI, CMO, Connors RSI,
  Fisher, RVGI, KST, Coppock, DPO, Aroon, Vortex, Choppiness, Mass, Bull/Bear power, BOP, %B, BandWidth, stdev, HV, RVI,
  ADR, CMF, A/D, Chaikin osc., EFI, EOM, PVT, volume osc.); calendar ranges (today / tomorrow / this week Sat–Fri / next
  week) and alerts before releases (per event 0–60 min, or every high-impact event of the chosen currencies: toast,
  sound, notification, alert log, once each); «sync indicators» across charts; 20 s / 45 s; replay of all charts on one
  clock with replay intervals.
- Maths fix found by the references: rolling sums over a window of exact zeros now give exactly 0 and stdev drops
  deviations under 1e-10 (relative), as TradingView does — 0/0 cases (no volume, flat stretches) show nothing, not noise.
- Bot: `t_<ASSET>_<PRICE>` links from toman alerts (USD, EUR, GBP, AED, TRY, GOLD_18, GOLD_MESGHAL, COIN_EMAMI, USDT) are
  offered and stored on «add» (`pt:`) as toman alerts through `parse_alert`; the «بازار زنده» text in 5 languages, the
  assistant's FAQ, the home card and the page's own text in 4 languages updated. The Android/Windows apps are WebView
  shells of the site, so they get it all with the deploy.
- Verified: 146,725 indicator values against the Python references (70 indicators × 3 data sets, pivots on 15 m and 1 D),
  i18n in 4 languages, `tests/pro_e2e.js` 99 checks with Binance and tgju mocked in their real formats (new blocks: toman,
  replay2, cal, types, inds2, sections, syncind), bot flows in 5 languages (toman links included), leak guard clean.
- Limits: tgju.org is a third-party public source (named on the page); coin prices in toman are an estimate; the
  calendar still has no "actual" values (the feed has none); price-only chart types use closes.
- Live check after publishing (owner's built-in browser, real tgju/Binance data): the dollar 266,900 toman = tgju's
  2,669,000 rial exactly; all 35 Iranian instruments priced with their icons; BTC in toman = Binance × 270,382; the
  calendar's today/this-week filters and bells on real events; Renko/Kagi/P&F on real BTC; all 70 indicators give values.
  One bug found and fixed the same hour: a live tgju tick on a timeframe that is native on Binance (1h, 1d…) became a bar
  of its own at the tick's second, and tgju's history repeats a few timestamps — both made the chart library throw
  «Value is null» (seen on the ounce and tether, which trade on Fridays). Ticks now go into the bar of tgju's own grid
  (Tehran's :30 hours, 00:00 UTC days), repeated times are merged, and the test mock sends tgju's real alignment and
  repeats (`ONLY=toman`: fails on the old code, passes now; full suite 100 checks).
- «Every Binance coin», checked against Binance's own list (518 bases trading against USDT): the first logo run met
  CoinGecko's 429 and an alphabetical cut-off (406 had logos after two runs). `logos.py` now waits and retries on 429,
  takes the coins CoinGecko knows first, maps multiplier tokens to their coin (1000SATS → SATS, 1MBABYDOGE → BABYDOGE),
  searches CoinGecko by exact symbol for the rest (≤25 a run) and stays inside a 6-minute step. One-letter coins (S, W,
  T, A, G, C, F, U) were shut out by a 2-character symbol rule on the site, in `logos.py` and in the bot's `a_`/`pa:`/`w_`
  parsing — now 1–12. Left out on purpose: Binance's 75 tokenized US stocks (AAPLB, NVDAB…: not crypto, and their only
  logos are the companies' marks) and two tokens with Chinese names (no A–Z symbol).

### 2026-11-12 · The market map: coin360-style heatmap, cryptobubbles-style bubbles, money flow, liquidity, ETFs (owner's request in chat, not by the loop)
- Five addresses, one app (tabs switch in place): `/heatmap/` (squarified treemap by sector, sizes by market cap /
  volume / move / flow / equal, zoom into a sector, search, filters, PNG; **3D "market city"**: a tower per coin on its
  sector's platform, height = move, logo on the roof), `/bubbles/` (physics, drag and throw, ranges of 100, **3D** glass
  spheres), `/money-flow/` (taker-flow river between sectors, leaders, flow-vs-price quadrants, stablecoin supply,
  dominance, leverage), `/liquidity/` (Bookmap-style live order-book heatmap kept by Binance's documented
  snapshot + diff-stream sync, depth, live liquidations, liquidity table), `/etf/` (SoSoValue-style: daily US spot BTC/ETH
  ETF flows per fund, cumulative, streaks; company treasuries; sector movers; distribution). Nine timeframes everywhere:
  5m 15m 1h 2h 4h 1D 1W 1M 1Y. fa · ckb · ar · en; RTL-correct charts (labels mirrored, numbers isolated).
- Tap a coin anywhere: one panel with overview (market, supply, ATH/ATL, toman converter, peers), candles
  (Lightweight Charts), money flow (window table, minute CVD, large trades live), order book (depth, walls), derivatives
  (OKX funding/OI live, long/short, liquidations), and Entekhab's own data (scanner, news, coin/DNA links, price alert
  handed to the bot exactly as `/market/` does).
- Data (update.yml, both `continue-on-error`): `scripts/mm_data.py` (CoinGecko top 250 + categories a few per run,
  Binance klines for 5m–1D and taker flow, depth bands, DefiLlama stablecoins; a Binance pair is used only when its
  price is within 15 % of CoinGecko's) and `scripts/etf.py` (Farside at most hourly; a day not reported yet is not a
  zero). Logos: every coin on the map has its own (placeholders refused), packed in one hashed WebP sheet.
- Bot: section «🗺 نقشهٔ بازار» (`scripts/bot_mm.py`, second item of «تحلیل», also linked from «بازار»): live summary from
  the same files + the five pages as Web App buttons. Assistant: FEATURES for the five pages.
- `scripts/i18n_ar.py` now skips `translate="no"` (as `assets/ar.js` always did): the map has its own Arabic.
- Fixed on the way: in Arabic the map sets `<html lang="en">` like every page in Arabic (the shared header shows its
  English labels for ar.js) — with `lang="ar"` ar.js takes the page for a real /ar/p/ post and sends a reader leaving
  Arabic to `/p/undefined/`. Checked live: Arabic and back to Persian stay on /heatmap/.
- Verified: unit tests for both data scripts with fixtures in the real API formats; i18n parity/digits; bot flows in 5
  languages through refbot's real handlers; Playwright (mm_e2e.py) with Binance/OKX REST and both WebSockets mocked:
  every view and the panel, 3D in SwiftShader, 4 languages × 1280/390 (no sideways scroll, labels inside charts and
  nodes, text at real size), Arabic with ar.js as CI deploys it, language switches both ways.
- Limits: the order-book heatmap builds up while the page is open (no public history of the book); ETF days come from
  Farside's public tables; Binance flow counts Binance only.
- First live run (09:50 UTC, 13 Nov): 246 coins, every one with its own logo (154 fetched, sheet 197 kB), 113 Binance
  pairs (XMR, LIT, BEAM and AUTO refused by the 15 % price check), ETF 2026-11-12 BTC −$47.7M / ETH −$8.0M. CoinGecko's
  `bridged-tokens` list turned out to hold native coins too (SPX6900 showed as "wrapped"): no longer used.

### 2026-11-12 · /market/: the live market — faraz.io's advanced features for every visitor (owner's request in chat, not by the loop)
- New static page `market/index.html` (chrome.py STATIC, first item of the «بازار» menu, sitemap, home CTA in the live
  market box) running `assets/pro/{i18n,ind,data,draw,app,panels,replay}.js` + `pro.css` on a vendored
  `assets/vendor/lwc5.js` (TradingView Lightweight Charts 5.3.0, Apache-2.0, attribution on the page). fa · ckb · ar · en.
- Faraz's list, one by one: 10 chart types (incl. hollow candles, Heikin-Ashi); 1–16 synced charts (symbol, timeframe,
  crosshair, time); seconds timeframes 1/5/10/15/30 s and any custom one (built by aggregation, 00:00 UTC aligned);
  bar replay at 9 speeds with practice trades; 22 indicators matching TradingView's definitions; 19 drawing tools
  (Fibonacci, Gann fan, Andrews pitchfork, long/short positions…); watchlists with six colour flags; price alerts and
  indicator alerts (RSI/MA/MACD/BB on bar close); the economic calendar as a panel and as flags on the chart; templates;
  CSV/JSON export; automatic saving, named layouts and a share link. Entekhab's own layers (posts with outcomes,
  Kurdistani signals, live states) are drawn from their OUTPUT files only. TSE adjusted charts do not apply to crypto
  (said on the page).
- Data: Binance public data in the browser (REST + one shared WebSocket for every chart), OKX REST fallback, then the
  site's own `/data/candles/` snapshot (says so). Data saver for slow Iranian connections. Personal state only in
  localStorage (`ek_pro*`); nothing leaves the browser except the share link the user makes.
- Calendar: `scripts/ecocal.py` (update.yml step, continue-on-error) keeps every currency's events as history in
  `data/ecocal.json` (26 weeks), titles translated deterministically by `scripts/ecocal_tr.py` (fa/ckb/ar), BTC's 1 h and
  4 h move measured from the open of the event's hour. ForexFactory's feed has no "actual" values, so none are shown.
- Bot: section «📈 بازار زنده» (`scripts/bot_pro.py`, first item of «تحلیل») with a Web App button and a browser button;
  the site's ✈ on a price alert opens `t.me/<bot>?start=a_<COIN>_<PRICE>` — the bot only OFFERS it, stores it on «add»
  through the usual `parse_alert` (crypto only, exact price kept). Site assistant: FEATURES + one FAQ entry.
- Verified: indicator maths against an independent Python reference (51,665 values, 0 failures); i18n keys in 4 languages
  (`tests/test_pro_i18n.py`); calendar (`tests/test_ecocal.py`); bot flows in 5 languages through refbot's real handlers
  (`tests/test_bot_pro.py`); Playwright with Binance mocked in its real formats (`tests/pro_e2e.js`, 53 checks: desktop tour,
  4 languages at 1280/390, phones as first opened, Arabic as CI deploys it with ar.js, the logo rule, offline fallback);
  the real Binance/OKX endpoints and socket checked from the owner's browser on entekhab.net (formats, 1 s klines); leak guard clean.
- Limits: alerts on the site sound while the page is open (the bot carries them otherwise); calendar history starts with
  the first CI run (seeded with the USD history of events.json).
- Live check after publishing (owner's built-in browser, real data): 1 s / 5 s bars live, one socket, 4 charts, Arabic via
  ar.js, phone layout. Four fixes followed the same evening: (1) the workspace started from a `setTimeout` that could
  fire between two deferred scripts on a slow connection, leaving the side panel empty and the calendar/alerts unstarted —
  it now starts on DOMContentLoaded (lesson: never boot from a timer in a deferred script; `ONLY=slow` reproduces it);
  (2) opening the page wrote default stars into the site-wide `ek_watch` — now shown, saved only when edited;
  (3) the first real calendar run left 22 of 116 titles in English — dictionary extended (self-test 22 checks);
  (4) a hidden tab kept the socket streaming — it now closes after a minute hidden and catches up on return (`ONLY=hide`).

### 2026-11-12 · Daily podcast «نبض کریپتو» in four languages, posted to the channel at 19:00 Tehran (asked for by the owner)
- **What:** every day `podcast.yml` (13:50 UTC) collects the day's facts from `data/` (`scripts/podcast/collect.py`),
  has Gemini write a Persian master and native Sorani, English and Arabic versions (`write.py`), voices them (Piper
  fa ganji_adabi / ar kareem, Kokoro en, Vekol for Sorani — the site reader's voice), adds original code-made music,
  masters to −16 LUFS MP3 with chapters, cover and SRT (`produce.py`, `mix.py`, `finalize.py`, `covers.py`), checks it
  (`qc.py`, `run.py`) and publishes (`publish.py`): GitHub Release `podcast-<date>` (audio + FLAC archive), then
  `data/podcast/<date>.json` + `index.json`, `/podcast/` pages (`scripts/build_podcast.py`), a menu entry, a bot section
  (`bot_reality.sec_podcast`, key `podcast`), and ONE Telegram album with the four audios, each captioned in its own
  language and tagged (🟢 فارسی · ☀️ کوردی · 🔵 English · 🟠 العربية), four hashtags at the end.
- **Gates:** every figure of the Persian master must trace to facts.json/inputs.json (rounding allowed), the other
  versions must carry the same figures section by section, clock times must be real instants, no Latin left in the
  spoken fa/ckb/ar text, Sorani numbers are read back by an independent parser, audio health (loudness, clipping,
  silences, chapters, cover) and a Whisper listening sample (not Sorani: Whisper has no Kurdish). A failing language
  is held and named on the page; a failing Persian master holds the episode. The Telegram ledger is the `telegram`
  field of `data/podcast/<date>.json`: never posted twice.
- **Voices' licences (told to the owner):** the fa/ar Piper voices derive from a research-only dataset and Vekol is
  CC BY-NC; English (Kokoro) is Apache-2.0. The owner chose to go ahead; a permissive voice would replace them.
- Manual run: Actions → "Daily podcast" → mode `dry-run` (makes and checks, publishes nothing) or `publish`.

### 2026-11-12 · All apps updated and presented on one page; iPhone and Windows added (asked for by the owner)
- **Download center `/app/`** (`scripts/build_apps.py`, built in CI; the old hand-made Android page is gone): one page
  for Android, iPhone & iPad, Windows, the browser extension, the Telegram bot and the trading bot, fa/ckb/en (+ar via
  overlay). The visitor's own platform is detected and its download comes first ("for your device"). Versions, sizes
  and SHA-256 come only from the published files (`app/app.json`, `app/windows.json`, `extension/latest.json`).
- **Windows 64-bit** (`windows/`, C# .NET Framework 4.8 + WebView2, ~0.5 MB installer, NSIS fa/ar/en, per-user):
  `.github/workflows/windows-app.yml` builds on a real Windows runner, runs the app's `--selftest` (site loads, the app
  identifies itself, outside links leave the window, a foreign page is refused), installs silently, runs the installed
  copy, screenshots it, checks a second launch opens no second app, uninstalls (must leave nothing), then publishes
  `app/windows/` + `app/windows.json`. Pictures of every run: branch `ci-windows`. Release = raise both versions.
- **iPhone & iPad:** a web app installed from Safari (the App Store is closed to Iran). `assets/chrome.js` adds the
  iOS tags and draws a splash at the device's exact size (JPEG, once a session) only on iOS; a gentle 14-day prompt
  links to the illustrated guide (`/app/#iphone`, iOS 26 "•••" → Share flow and the older Share button).
- **Extension 1.6.1:** THE LOGO RULE (see Guardrails) — badge removed for good, price in the icon tooltip, old badges
  cleared and the old setting migrated (tested by installing 1.5.2 then upgrading in a real Chromium); four languages
  in the order ckb · fa · ar · en; in-popup update notice (`/extension/latest.json`); popup height adapts to any font.
- **Bot:** new "📲 Apps" section in "Settings & more", five languages. **Android:** the shell is unchanged — its
  signing key is not available in this environment, and a differently signed APK cannot update installed copies; the
  app already shows every site change because it loads the site.

### 2026-11-12 · /satoshi/: the live mempool, as on mempool.space (owner's request in chat, not by the loop)
- assets/btc-live.js (+ CSS in scripts/build_satoshi.py, VER 5). Tapping a waiting cube opens its panel: median fee,
  fee span, total fees, tx count, size, a fee-rate-by-weight curve, and a canvas map of every transaction in that
  projected block (square side ∝ √vsize, packed by fee rate; the grid grows downward rather than drop one). It moves
  live from mempool.space's websocket (`want blocks/stats/mempool-blocks`, `track-mempool-block`, deltas with a
  sequence check that re-asks for the block on a gap). 11 filter chips from mempool's flag bits
  (frontend/src/app/shared/filters.utils.ts; bits past 32 tested arithmetically). Mined blocks get the same map
  from `/v1/block/<hash>/summary` (behind a button for full blocks: ~600 kB). Colour = one orange ramp over the
  block's own 2nd–98th percentile of rates (OKLab L monotonic 0.32→0.95), legend shows the numbers.
- Below it: a live stream of new transactions (ws `transactions`, REST `/mempool/recent` fallback), queue KPIs and
  recent RBF bumps (`track-rbf-summary`). Search now also takes a txid (panel with inputs/outputs, RBF signal,
  CPFP effective rate, rough ETA) and an address (balance, history unless >2,000 txs).
- Data: the socket runs only while the section is on screen and the tab visible, never starts by itself under Data
  Saver / 2g, pauses after 6 quiet minutes (≈300 kB to open the map, then ≈3 kB/s), REST polling is skipped while the
  socket is healthy. CSP: wss://mempool.space added in chrome.py. Bot: next-block + mempool lines in sec_chain and a
  «🔴 live mempool» button to /satoshi/#mempool.
- Verified: message formats against mempool's source and the live socket; unit tests (packing, curve, flags vs
  BigInt, address regexes, scales, ETA); Playwright with a fake socket in the real formats (fa/en/ckb, 1280/390,
  Data Saver); and the exact code against the real network in the owner's browser (map count = nTx, mined block
  2,191/2,191, real tx and address lookups).

### 2026-11-11 · /satoshi/: real 3D block cubes + the way back to block zero (owner's request, done in chat, not by the loop)
- assets/btc-live.js + CSS in scripts/build_satoshi.py (VER 4). Each block is a CSS-3D cube (front/side/top faces, no
  WebGL, no new download); its faces are painted as high as the block was full (weight / 4,000,000). Block 0 is gold.
- New bar above the belt: search by height, block hash or date (Gregorian or Solar Hijri; a date opens its last block,
  UTC), a slider from now to block 0, milestone chips (0, 170, 57,043, 74,638, the four halvings) and an "older blocks"
  cube at the end of the belt that keeps loading 15 more. All from mempool.space in the browser: `/v1/blocks/<h>`,
  `/v1/block/<hash>`, `/v1/mining/blocks/timestamp/<ts>`. Nothing is stored or invented; errors say so in words.
- Checked with Playwright against a mocked API at 1280/390 px, fa + en (height, Persian digits, hash, dates, bad input,
  older ×2 contiguous, slider, chips, back to live; no JS errors) and against the real API in the owner's browser.

### 2026-11-10 · SEO audit (OpenSEO): titles ≤ 60, descriptions ≤ 160 on all 5,498 pages; IndexNow
- build_pages.seo_title / seo_desc (decoration such as ━━━ and emoji removed, cut at a word boundary, "…") in page();
  scripts/seo_tidy.py as the last build step catches the pages with their own templates. og:* tags keep full text.
  Build check: 0 of 5,498 pages over the limits; second run changes nothing. Home title/description shortened.
- IndexNow already ran (scripts/indexnow.py, key 197870bb…, step at update.yml ~315); only OpenSEO's own key file
  79b8346b….txt was added at the root so OpenSEO can verify. (A first version of this change overwrote indexnow.py by
  mistake; it was restored from fe570afc in the next commit.) The OpenSEO project is set to the misspelt domain
  entekhb.net — only the owner can change that in its settings.

### 2026-11-10 · Paper trading in the bot + /leaderboard/ (owner chose "record trades in the bot")
- scripts/bot_paper.py: $10,000 virtual, 12 coins, long/short, 10/25/50% of free cash, 0.1% fee each side, max 5 open,
  no leverage (a short is capped at −100% of its stake). Every open/close is priced by the bot from Binance
  (data-api.binance.vision ticker) at the tap; if no price comes back nothing is recorded. Opt-in with a nickname
  (2–20 chars, no links/@, unique), ranked from 10 closed trades, realised results only; "delete account" removes
  everything. State in s["paper"] (refbot-state); bot_hub.export writes data/leaderboard.json (7/30/90/all).
- Bot: menu "paper" (More group), /paper, deep link t.me/Kurd_kurdistan_bot?start=s_paper, pp:* callbacks,
  "paper_nick" await. Site: /leaderboard/ (build_leaderboard.py + assets/leaderboard.js), home toolbox card, nav.
- Checked: P/L formulas against hand calculation (long +10% → $489.01, short −10% → $257.24, short capped at stake),
  max-open and no-price refusals, nickname rules, opt-in/delete through refbot.handle_callback/handle_private with a
  fake Telegram, board ordering, the page in 3 languages.

### 2026-11-10 · Strategy lab: PBO (CSCV) and Deflated Sharpe on the walk-forward parameter sweep
- When a parameter is optimised, the lab now also reports the Probability of Backtest Overfitting (8 blocks, 70
  combinations, Bailey/Borwein/López de Prado/Zhu 2014) and the Deflated Sharpe Ratio of the best value (Bailey &
  López de Prado 2014), with verdicts. Both match an independent SciPy implementation exactly on fixed data
  (PBO 0.6714, DSR 0.54335 on a random walk — correctly flagged as overfit).

### 2026-11-10 · Owner's priority list: /derivatives/, /dca/ (+ buy-only grid), Calmar, Altcoin Season
- /derivatives/ (build_derivatives.py + assets/derivatives.js, live from data/derivatives.json): BTC/ETH/SOL tabs, four
  cards (funding 8h + APR + extreme tag ≥0.05%/8h + 7-day avg once recorded, OI + 24h change + vs 7-day avg,
  liquidations long/short over a real 24 h from data/liq_store.json — OKX only returns the latest ~100 orders, so
  derivatives.py now keeps every order for 24 h, deduplicated —, long/short accounts) with plain explanations,
  72 h / 48 h charts, hottest/coldest funding, roundtable link. Bot section: SOL, OI 24h, 24 h liquidations.
- /dca/: lump sum vs DCA vs buy-only grid (limits checked against the daily low); every-start-date test.
  Checked against an independent Python implementation on fixed data, and live on real Binance data.
- Lab: Calmar. Deploy: one retry when deploy-pages hits its hard 10-minute cap.

### 2026-11-10 · Live analysis window on every indicator, outputs only (asked for by the owner)
- **Need:** traders tap any indicator and see the live market analysis it produces, while the closed indicators' code
  can never leak (owner: "under no circumstances").
- **Built:** `#ESTATE` relay line (TradingView `alert()` → webhook → Telegram relay channel → `scripts/signals.py`) and
  `data/engine.json` from the owner's private engine, merged into `data/live.json` (latest state per indicator/symbol/
  timeframe, open positions, last signal). `/indicators/`: every card has «📊 تحلیل زنده» with a status line; the modal
  and the detail page show the live window (decision, fields, live Binance chart with entry/SL/TP/Body Way, freshness,
  20 s price refresh, 60 s data refresh). Bot: live block in the Indicators section. Leak guard added to both workflows.
- **Not on yet:** needs the relay channel name in `scripts/make_indicators.py` → `relay.channel`, the owner's alerts,
  and the private engine repo (kit delivered to the owner, not stored here).
- **Checks:** `tests/test_live.py` (23 checks: parsing, paging stop, merge order, engine whitelist); Playwright at
  1280/390 fa+en with synthetic data (not committed), 0 JS errors; leak guard fires on a planted `//@version=6`.
  `tests/test_bot_v2.py` already failed before this change (NameError `page` in the alerts section) — not fixed here.

### 2026-11-10 · Owner's two review files: frozen no-JS snapshot fixed, scanner grouped per coin, daily prediction in the group
- **Root cause of most "critical" items:** the home page's prerendered (no-JS) snapshot — what crawlers, link
  previews and AI reviewers read — had been frozen since 2026-11-07 15:09 UTC. The committed index.html held a
  filled copy and `prerender()` only replaced empty placeholders. `refill()` in build_pages.py now finds each region
  by id (empty or filled, keeping the page's own classes) and refreshes it every build; the committed template was
  emptied again. Two builds in a row give identical output. **Never commit build output over index.html.**
- Scanner: one card per coin (strongest finding first; the rest listed with "all agree" / "conflicting"); same in
  the bot (5 languages) and the snapshot. A finding already shown as a confirmation is not repeated. Telegram share
  link on every card.
- Regime: the hourly label is renamed "24-hour market mood" so it is not read as the confirmed regime flipping; the
  radar shows days in the regime and the model's typical stay (brain.py `radar.days_in`, `radar.mean_days`). The scan
  universe is stated on the page.
- Live class line: no more "starts in —" (hidden until the script runs), local digits, "live now" during class.
- Prediction game: the daily question only lived inside the bot menu (0 votes most days); bot_hub now also posts it
  in the group (`GROUP`) and refreshes the tally on each vote with a direct editMessageText (never `edit()`, whose
  fallback re-posts).
- Data older than 3 h shows ⚠️ next to its age. New home strip "Your own research tools" (lab, regime, track
  record, my space, prediction, roundtable).
- Claims in the review that were already wrong: rule layer + 5-day confirmation + typical stay (/regime/), strategy
  lab with permutation and walk-forward (/strategy-lab/), watchlist/alerts/paper/badges (/me/), learning-map
  progress saved (ck_map), plain-language "why" on each finding.
- Checked: 3 languages, no JS errors, 12 scanner cards with no repeated coin, archive button, bot in 5 languages,
  `new_rounds` with a fake poster (group once, no repeat, GROUP=None unchanged).

### 2026-11-09 · Home feed opens on one week; three.js off the critical path (asked for by the owner)
- Feed opens from `data/posts_week.json` (64 posts, 26 KB on the wire) instead of the whole archive (1129, 448 KB);
  the archive loads on search, filters or "Show older posts". `scripts/enrich.py` writes it (`FEED_DAYS=7`,
  `FEED_MIN=40`). three.min.js is fetched after `load`, before land.js/cinema.js.
- 3 Mbps, 390 px: first card 8.3 s → 2.6 s; first screen 1.08 MB / 64 requests.

### 2026-11-09 · Broken images slice 2 investigated and closed without code (Backlog #1)
- **Need checked:** cache the Iranian news-CDN images (donya-e-eqtesad, eghtesadnews, isna, ecoiran) in CI.
- **Found:** those images live only in `data/news.json` → `regional.items[].img`, and nothing displays them: `assets/news.js`
  has `noPic` (Persian news is text-only, owner's choice), no builder or bot section reads regional `img`, and a full
  `build_pages.py` run on a /tmp/bld copy left zero `<img>` pointing at those CDNs (only article links in friction.json).
  Slice 1's hide-on-error already covers any other broken image.
- **Built then discarded:** `scripts/newsimg.py` (download → ≤480px WebP cache, drop on failure; self-test passed) — not
  shipped, because it would add repo weight for images no page shows. Recreate from this note if the owner turns Persian
  news thumbnails on.
- **Next:** Backlog #1 regime radar stability (rule layer + hysteresis, with trackrecord-style synthetic tests).
### 2026-11-09 · Broken images hidden site-wide (owner review, Backlog #1 first item, slice 1)
- **Need:** the owner's review counted ~40 broken-image icons on home/news/archive (dead Iranian news CDNs, missing local
  files) — visible on every visit, makes the site look abandoned.
- **Built:** `assets/chrome.js` (loaded on every page) now starts with a capture-phase `error` listener + a scan of already-failed
  images: a broken `<img>` is hidden, and its wrapper too when it is an otherwise empty thumb/img/figure/picture box.
  `build_pages.post_img` no longer returns a `/data/postimg|deepimg/` path whose file is missing (falls back to the post's
  photo; currently 0 of 1122 posts affected). `chrome.VER` 10→11 to bust caches (builders rewrite `?v=` in all pages).
- **Verified:** py_compile; build_pages on a /tmp/bld copy; Playwright + Chrome, all external requests aborted, an injected
  `/data/postimg/nope.webp` inside `a.thumb` on /, /crypto-news/, /daily/, /tools/ at 1280 fa / 390 fa+en → 0 visible broken
  images, wrapper hidden, zero JS errors; looked at shot.
- **Next:** Backlog #1 broken images slice 2 (cache allowed news images in CI), then regime radar stability.
### 2026-11-09 · Stablecoin peg check (/tools/#peg) + owner's site review filed into Backlog
- **Need:** Iranian/Kurdish traders hold savings in stablecoins and route transfers through USDC/FDUSD/DAI; a depeg
  (even 1–2%) costs them real money and nothing on the site watched it. #5 still waits (bear days 8/85).
- **Built:** `/tools/` card (fa/ckb/en): live Binance spot `ticker/24hr` for USDC, FDUSD, TUSD, USDP, DAI, USDE, USD1 vs
  USDT — price, deviation from 1, largest 24h deviation (high/low), status at a stated 0.5% rule; per-coin "no data yet"
  when a pair is missing; "implied USDT in USD" = 1/median of the others (n shown), since everything is USDT-quoted and
  USDT itself can't be measured directly — stated on the card. Browser-only. Bot: `bot_reality.TOOLS` entry.
- **Verified:** node tests on pegCalc/pegImplied (on-peg 1.0000→0% !off; 0.99 hi 1.0001 lo 0.98→dev −1%, max 2%, off;
  null/zero→null; median of 3 with a null skipped → 1/1.02; <2 valid → null). Playwright + Chrome, ticker calls mocked
  (incl. one 400 → "no data yet" row): 1280 fa / 390 fa+en, overflow 0, zero JS errors, looked at shots. py_compile.
- **Also:** the owner sent a full site review mid-run; filed it as Backlog #1 (broken images first) — next runs start there.
- **Next:** Backlog #1: broken images (onerror fallback + prune dead deepimg/postimg refs in the builders).
### 2026-11-09 · Market-order slippage from live order-book depth (/tools/#slip; new need, Backlog had nothing open)
- **Need:** traders market-buy thin altcoins with $500–5k and are surprised by the fill; nothing showed what the real book
  would cost them. #5 still waits (bear days 8/85). Not a pure calculator: it reads Binance spot depth (limit 1000) in the browser.
- **Built:** `/tools/` card (fa/ckb/en): coin + buy/sell + USDT size → best price, average fill, slippage %, slippage $, levels
  used, bid/ask spread, snapshot time; "book not deep enough, only $X fills" when 1000 levels run out; error text when no
  USDT pair. Fees excluded (stated). Bot: `bot_reality.TOOLS` entry.
- **Verified:** node tests on a synthetic book (buy 100 → 0%; buy 201 → avg 100.5, 0.5%, $1, 2 levels; sell 296 → $1;
  sell 1e6 → short, filled 688; zero/null/empty → null). Playwright + Chrome with the depth call mocked: 1280 fa / 390 fa+en,
  overflow 0, zero JS errors, looked at shots. py_compile bot_reality.
- **Next:** #5 when ≥30 bearish days; otherwise a fresh non-calculator trader need.
### 2026-11-09 · Target-price reality check (/tools/#mcap; new need, Backlog had nothing open)
- **Need:** channel/group members keep asking "can coin X reach $1?"; nobody shows them the market cap that price implies.
  #5 still waits (bear days 8/85). market.json has no supply data, so the card uses only the user's own inputs.
- **Built:** `/tools/` card (fa/ckb/en): current price + current market cap + target → derived circulating supply, market cap
  needed at target, multiple of today; states it assumes constant supply (unlocks make it worse). Bot: `bot_reality.TOOLS`.
- **Verified:** node tests (0.00001/6e9/1 → supply 6e14, need 6e14, ×100000; 2/100/4 → 50/200/×2; zero/negative/NaN → null).
  Playwright + Chrome 1280 fa / 390 fa+en, overflow 0, zero JS errors, looked at shot. py_compile bot_reality.
- **Next:** #5 when ≥30 bearish days; otherwise a fresh non-calculator trader need (tools/ now has 16 cards).
### 2026-11-09 · Address & network check before sending (/tools/#addr; new need, Backlog had nothing open)
- **Need:** Iranian/Kurdish traders move USDT between exchanges and wallets daily; a mistyped address or the wrong network
  (TRC20 vs BEP20/ERC20) loses the money for good, and nothing on the site checked it. #5 still waits (bear days 8/85).
  Confirmed last run's work: committed events.json has `reaction_stats._all` (n 10, 5 wider, p 1.0).
- **Built:** `/tools/` card (fa/ckb/en): paste an address → network (Tron / Ethereum-style, stating it cannot tell ERC20 from
  BEP20 / Bitcoin / Solana) with real checksum checks (Tron & BTC base58check via SubtleCrypto SHA-256, bech32/bech32m for
  bc1), first/last 6 characters to compare, EIP-55 mixed-case note (not verified — stated). Runs only in the browser.
  Bot: added to `bot_reality.TOOLS`.
- **Verified:** node tests on 13 known addresses (USDT-TRC20 contract, USDT-ERC20, genesis 1A1z…, 3J98…, bc1q…, bc1p…,
  USDC mint on Solana valid; one-char changes, short 0x, junk, empty rejected) → 0 fails. Playwright + Chrome 1280 fa /
  390 fa+en+ckb, overflow 0, zero JS errors, looked at shots (fixed monospace wrapping of the network line). py_compile.
- **Next:** #5 when ≥30 bearish days; otherwise a fresh trader need.
### 2026-11-09 · Baseline + significance test for "BTC reaction to economic events" (home calendar + bot; new need)
- **Need:** the home calendar showed "avg 4h range after this event type" (n=1–2) with no baseline, implying that CPI/NFP
  etc. move BTC more — an untested claim, against the guardrails. Traders plan around these releases. #5 still waits (bear 8/85).
- **Built:** `scripts/events.py` — pure `measure()` now also computes `base_range_4h` (mean 4h range of the same UTC window on
  each of the previous 14 days, one 342-candle Binance call per event, re-measures events ≤30 days old that lack it);
  `reaction_stats()` adds `avg_base_4h` per type and `_all` = wider-than-normal count, means, exact two-sided sign test
  (p only when n≥10, else "not enough events"). Home `#eventsBox` (index.html, fa/ckb/en) shows "normal for that hour" next to
  each type's average and the overall test line; bot `bot_data.sec_events` adds the same line (read-only).
- **Verified:** synthetic candles with a planted 3% event window vs 1% normal → range 3.0, base 1.0, 1h +2.0; missing hour → {};
  sign_p(1,10)=22/1024, (0,10)=(10,10)≈0.002, (5,10)=1; 12 planted events p=0.0005; n<10 → p None; empty → n 0. Playwright +
  Chrome on a /tmp/bld copy with fake data: 1280 fa / 390 fa+en+ckb, overflow 0, zero JS errors, looked at shots; bot text in
  fa/ckb/en/ar. py_compile. Real numbers appear after the next CI sync (check `reaction_stats._all` in data/events.json).
- **Next:** confirm `_all` and `base_range_4h` in committed events.json; #5 when ≥30 bearish days; otherwise a fresh need.
### 2026-11-08 · World market hours & funding clock (/tools/#sessions; new need, Backlog had nothing open)
- **Need:** Iranian/Kurdish traders constantly convert Tokyo/London/New York session times and Binance funding times
  (UTC) into local time by hand, and get DST wrong. #5 still waits (bear days 8 of 85 < 30).
- **Built:** `/tools/` card (fa/ckb/en): zone picker (Tehran default fa, Erbil/Baghdad default ckb, Istanbul, device default en),
  time now, each exchange's regular hours in that zone with open/closed now (weekdays, holidays not modelled — stated),
  next 8-hourly Binance funding (00/08/16 UTC) with countdown; refreshes every 30s. Pure `ssCalc()` via Intl time zones
  (DST-correct). Bot: added to `bot_reality.TOOLS`. Jump-to chip appears by itself.
- **Verified:** node tests: Mon 2026-11-09 12:00Z → Tehran TYO 03:30–10:00, LON 11:30–20:00 open, NY 18:00–00:30, next
  funding 16:00Z in 240 min; July (DST) LON 07:00Z, NY 13:30Z; Sunday all closed. Playwright + Chrome 1280 fa / 390 fa+en+ckb,
  overflow 0, zero JS errors, looked at shots. py_compile bot_reality.
- **Next:** #5 when ≥30 bearish days; otherwise a fresh non-calculator trader need.
### 2026-11-08 · "Jump to" chip row on /tools/ (new need, Backlog had nothing open)
- **Need:** /tools/ now holds 13 calculators; on a phone the one you want is many screens down with no way to reach it.
  #5 still waits (bear days 8 of 85 < 30).
- **Built:** `tools/index.html` — a horizontally scrolling pill row under the hero ("پرش به / بچۆ بۆ / Jump to"), generated
  from every `section.card[id]` h2 (so new cards appear by themselves, in the current language); `scroll-margin-top` so
  anchors don't hide under the header. No bot change (bot already has the Calculators section with per-card links).
- **Verified:** Playwright + Chrome 1280 fa / 390 fa+en (switched via header buttons): 13 chips, labels follow language,
  click scrolls to #pnl, overflow 0, zero JS errors, looked at shots.
- **Next:** #5 when ≥30 bearish days; otherwise a fresh non-calculator trader need.
### 2026-11-08 · Futures PnL & ROE calculator (/tools/#pnl; new need, Backlog had nothing open)
- **Need:** leveraged traders ask "at 10x, what do I make/lose if I close here?" — no tool gave $ PnL and ROE on margin
  with fees. #5 still waits (bearish days 13 of 85 < 30).
- **Built:** `/tools/` card (fa/ckb/en): side, entry, exit, leverage, margin, fee/side → position value, qty, move %, gross,
  fees, net, ROE; warning when ROE ≤ −100% (liquidated first). Pure `pnlCalc()`. Bot: added to `bot_reality.TOOLS`.
- **Verified:** in-page tests: long 100→110 10x $100 0.05% → fee 1.05, net 98.95, ROE 98.95% (hand-checked); short
  100→90 5x $200 → +100, ROE 50%; long →85 10x → −150% + warning; entry 0 / lev <1 → null. Playwright + Chrome
  1280 fa / 390 fa+en, overflow 0, zero JS errors, looked at shots. py_compile bot_reality.
- **Next:** #5 bearish split when ≥30 bearish days; otherwise a fresh trader need (not another calculator unless clearly needed).
### 2026-11-08 · Fix 390px header overflow (Backlog #1)
- **Need:** on phones 381–440px wide (most iPhones/Androids) the header's brand text pushed `.ek-tools`/`.ek-appb` 40px
  off-screen → sideways scroll on every page with the shared header.
- **Built:** `assets/chrome.css` hides the brand wordmark up to 440px (was 380px; logo stays); `chrome.py` VER 9→10 to bust caches.
- **Verified:** Playwright + Chrome measured scrollWidth−clientWidth and off-screen header elements on /, /tools/, /dashboard/,
  /track-record/, /map/, /class/ in fa+en at 390/414/430/441/480: 40px before, 0 after everywhere; screenshots 390 fa/en and
  1280 fa looked at; zero JS errors; py_compile.
- **Next:** #5 bearish split when ≥30 bearish days; otherwise a fresh trader need.
### 2026-11-08 · Break-even win-rate card (/tools/#breakeven; new need, Backlog had nothing open)
- **Need:** traders judge a setup by R:R alone and forget fees; nothing showed the win rate a stop/target pair needs to
  break even, or whether their own win rate makes the system profitable. #5 still waits (bearish days < 30).
- **Built:** `/tools/` card (fa/ckb/en): stop %, target %, fee per side %, optional win rate → net R:R, break-even win rate,
  expectancy per trade (% of size and in R), warning if negative. Pure `beCalc()` (net win t−2f, net loss s+2f). Bot: `bot_reality.TOOLS`.
- **Verified:** in-page tests: 2/4/0.1 fee, 40% → R 1.727, BE 36.67%, E +0.20%, 0.091R (hand-checked); 1/1/0 → 50%;
  fee eats target or stop 0 → error; empty win rate → no expectancy (fixed a `null>=0` bug found by the test). Playwright +
  Chrome 1280 fa / 390 fa+en, zero JS errors, looked at shots. Note: pre-existing 40px horizontal overflow at 390px from
  the header's `.ek-tools`/`.ek-appb` (chrome.py), not from this card — worth a fix.
- **Next:** fix the 390px header overflow (chrome.py `.ek-appb`); #5 bearish split when ≥30 bearish days.
### 2026-11-08 · Stop-vs-noise card (/tools/#noise; new need, Backlog had nothing open)
- **Need:** traders set stops tighter than a coin's normal hourly swing and get stopped by noise; no tool related a stop
  distance to the coin's real volatility. #5 still waits (bearish days < 30).
- **Built:** `/tools/` card (fa/ckb/en): coin (from `market.json`, 48 hourly Binance closes), stop %, holding hours →
  hourly σ of log returns, σ×√h, stop in σ units, hit chance under a driftless random walk (2×(1−Φ(k)), labelled as a
  model, not a forecast), warning when k<1. Pure `nzCalc()`/`nzPhi()`. Bot: added to `bot_reality.TOOLS`.
- **Verified:** in-page tests: alternating ±1% closes → σ 2.021% (=0.02·√(48/47)), stop 1%/1h → k 0.497, p 61.9% (hand-checked),
  4%/4h → k 1.01; Φ(0)=0.5, Φ(1.96)=0.975; <10 closes → "no data yet"; stop 0 → error. Playwright + Chrome 1280 fa / 390 fa+en,
  overflow 0, zero JS errors, looked at shots. py_compile + `sec_tools` render.
- **Next:** #5 bearish split when ≥30 bearish days; otherwise a fresh trader need.
### 2026-11-08 · Liquidation-price calculator (/tools/#liq; new need, Backlog had nothing open)
- **Need:** futures traders using leverage often do not know where they get liquidated, or set a stop that sits beyond the
  liquidation price (so the stop never protects them). No site tool showed it. #5 still waits (8 bearish of 85 days).
- **Built:** new `/tools/` card (fa/ckb/en): side, entry, leverage, maintenance-margin %, optional stop → approx. liquidation
  price, distance %, and a warning if the stop is beyond liquidation. Pure `liqCalc()` (linear USDT-M isolated, no fees:
  long E(1−1/L)/(1−MMR), short E(1+1/L)/(1+MMR); tiers/fees stated as not modelled). Bot: added to `bot_reality.TOOLS`.
- **Verified:** in-page tests: long 100/10x/0.5% → 90.452 (=90/0.995), short → 109.453 (=110/1.005), 1x long → 0, entry 0
  or lev <1 → null; stop 85 on long flagged; Playwright + Chrome 1280 fa / 390 fa+en, overflow 0, zero JS errors, looked at shots.
- **Next:** #5 bearish split when ≥30 bearish days; otherwise a fresh trader need.
### 2026-11-08 · Bot section "Calculators" linking every /tools/ card (new need, Backlog had nothing open)
- **Need:** nine trader calculators shipped on `/tools/` in the last runs, but the bot had no way to reach them (owner's
  mirror rule). #5 still waits (8 bearish of 85 days).
- **Built:** `bot_reality.sec_tools` (key `tools`, in the Analysis & tools group after Coin analysis; labels fa/ckb/kmr/ar/en
  in `bot_menu.S`): one line per calculator with its `/tools/#<id>` deep link (fa/ckb/en) and the not-financial-advice line.
  Links only, no numbers. Assistant index maps `/tools/` to the new key too.
- **Verified:** py_compile; every listed id asserted to exist as a `<section id>` in `tools/index.html`; rendered in all 5
  bot languages (9 links each); `import refbot` sees the key; `build_assistant.py` runs. Bot text only, so no screenshots.
- **Next:** #5 bearish split when ≥30 bearish days; otherwise a fresh trader need. When a new /tools/ card is added, add it to `bot_reality.TOOLS`.
### 2026-11-08 · Take-profit ladder calculator (/tools/#ladder; new need, Backlog had nothing open)
- **Need:** traders who close in 2–3 targets (common in the channel's setups) could not see their real average exit, total
  profit, true R:R, or what happens if the stop hits after TP1; the risk calculator only takes one target.
- **Built:** new `/tools/` card (fa/ckb/en): side, size, entry, stop, up to 3 targets with % closed each → loss at stop,
  profit if all hit, average exit, real R:R, result if stopped after TP1, % left open. Pure `tpCalc()`; validates sides
  and Σ% ≤ 100. Fees/funding excluded (stated). No bot change (bot has no calculators).
- **Verified:** node tests on `tpCalc` (long 100/95, 1000$, 105×50/110×30/120×20 → risk 50, profit 95, avg 109.5, R 1.9,
  after-TP1 0 — hand-checked; short 100→90 R 2; stop/target on wrong side, Σ>100, no levels → null; 40% filled → left 60,
  after-TP1 +10); Playwright + Chrome 1280/390 fa/en: same numbers, overflow 0, zero JS errors, looked at shots.
- **Next:** #5 bearish split when ≥30 bearish days; otherwise a fresh trader need (the bot could get a link list to /tools/ cards).
### 2026-11-08 · Loss-recovery calculator (/tools/#recovery; new need, Backlog had nothing open)
- **Need:** traders after a drawdown underestimate the gain needed to get back (−50% needs +100%); no tool showed it.
  #5 still waits (8 bearish of 85 days).
- **Built:** new `/tools/` card (fa/ckb/en): loss % → gain needed; optional user-entered monthly gain → months needed
  (labelled as the user's assumption, not a forecast); reference row for −10/20/30/50/75/90%. Pure `recCalc()`.
  Ids are `rc*` (first try reused `#rOut`, which belongs to the risk calculator — caught in the screenshot). No bot change.
- **Verified:** in-page tests of `recCalc` (50→100, 0→0, 20%@10%/mo→2.34 months, 100 and −1 → null; 30%→42.86 and
  7.3 months at 5% hand-checked: ln(1.4286)/ln(1.05)=7.31); Playwright + Chrome 1280/390 fa/en: overflow 0, zero JS
  errors, looked at shots.
- **Next:** #5 bearish split when ≥30 bearish days; otherwise a fresh trader need.
### 2026-11-08 · Average-entry calculator for scaled-in buys (/tools/#average; new need, Backlog had nothing open)
- **Need:** traders who buy in steps / average down did not know their true average entry, break-even and P/L; no tool did it.
- **Built:** new `/tools/` card (fa/ckb/en): up to 4 buys (price, $ amount), optional fee per buy, current price → total
  invested, units, average entry incl. fees, P/L ($ and %), move to break-even. Pure `avgCalc()`; warning line that averaging
  down does not reduce risk + not-financial-advice. No bot change (the bot has no calculators).
- **Verified:** node tests on `avgCalc` (100/$500 + 80/$500 → 11.25 units, avg 88.889, P/L +$12.5 at 90; single buy at
  current = 0; 1% fee → avg 101.01, P/L −$10; invalid rows → null; no current price → P/L null); Playwright + Chrome
  1280/390 fa/en: same numbers shown, overflow 0, zero JS errors, looked at shots.
- **Next:** #5 bearish split when ≥30 bearish days; otherwise a fresh trader need.
### 2026-11-08 · Funding-cost calculator for held futures (/tools/#funding; new need, Backlog had nothing open)
- **Need:** traders hold perpetual positions for days without knowing funding (paid every 8h) can eat a large share of
  their margin with leverage; the fee-aware size calculator says "funding not included". #5 still waits (8 bearish of 85 days).
- **Built:** new `/tools/` card (fa/ckb/en): size, side, funding %/8h, days, leverage → payments, total funding (signed:
  negative = received), per day, % of size, % of margin, annualised. Coin picker fills the current rate from
  `data/derivatives.json` (OKX, time shown; "no data yet" if missing). Pure `fundCalc()`. No bot change (bot has no calculators).
- **Verified:** node tests on `fundCalc` (1000/0.01%/30d → 90 payments, $9, 0.9%, ann 10.95%; short sign flips; 10x margin
  −9%; negative rate; 0 days; 8h boundary); Playwright + Chrome 1280/390 fa/en: overflow 0, zero JS errors, looked at shots.
- **Next:** #5 bearish split when ≥30 bearish days; otherwise a fresh trader need.
### 2026-11-08 · Exchange fees in the position-size calculator (new need; Backlog had nothing open)
- **Need:** `/tools/#risk` ignored fees, so with leverage the real loss at the stop was larger than the chosen risk and the
  shown R:R/break-even were too rosy. #5's bearish split still waits (8 bearish of 85 days).
- **Built:** optional "fee per side (%)" input (empty = 0, old behaviour unchanged) in fa/ckb/en; position is sized so the
  loss *including* open+close fees equals the risk; new "fees if stopped" cell; profit, R:R and break-even are net of
  fees; warning when fees eat the whole target. Pure `riskCalc()` function. No bot change (the bot has no calculator).
- **Verified:** node unit tests on `riskCalc` (fee 0 = old numbers, loss incl. fees = risk for long and short, liquidation
  110 for 10x short, fee-kills-profit case); hand-check 1000/1%/100/95/110/0.1% → size $192.49, net profit $18.85
  = shown; Playwright + Chrome 1280/390 fa/en: overflow 0, zero JS errors, looked at shots.
- **Next:** #5 bearish split when ≥30 bearish days; otherwise a fresh trader need (e.g. funding cost for held futures).
### 2026-11-08 · "Your list from the bot" on the site (Backlog #6, slice B — #6 done)
- **Need:** the bot's watchlist screen linked `entekhab.net/news/`, a page that does not exist, and coins seen in the bot
  could not get back into the site's ⭐ list (`ek_watch`, used by the home news "My list" filter).
- **Built:** `assets/wimport.js` (loaded by `index.html`): `/?w=BTC,ETH` shows a fa/ckb/en card listing only coins not
  already saved; nothing is stored until "Save to this browser" (merge, dedupe, max 20), then the URL is cleaned and the
  page reloads at `#newsBox`. Bot `bot_wlink.site_link()` now links `https://entekhab.net/?w=…#newsBox`.
- **Verified:** py_compile + `bot_wlink` self-test (link asserted); node tests of `EKW.parse/merge` (junk, dupes, case,
  `<script>`, >20 cap, merge order); Playwright + Chrome 1280/390 fa/en: card shows ETH·SOL when BTC already saved,
  save → `["BTC","ETH","SOL"]`, URL cleaned, overflow 0, zero JS errors, looked at shots.
- **Next:** #5 bearish split when ≥30 bearish days; otherwise pick a fresh trader need.

### 2026-11-08 · "Send my list to the bot" (Backlog #6, slice A)
- **Need:** coins starred on the site were invisible in the bot; traders re-typed them.
- **Built:** on coin pages, next to the ⭐ button, a pill (fa/ckb/en by page lang) opening
  `t.me/Kurd_kurdistan_bot?start=w_BTC-ETH-…` (≤64 chars; longer lists cut with a visible "first N only" note).
  `refbot` `/start w_…` → `bot_wlink.screen`: price + 24h change per coin from data/market.json, "no data yet" for unknown
  coins, data time, site link, not-financial-advice line. Read-only: nothing stored, nothing posted.
- **Verified:** py_compile; `bot_wlink` self-test (empty/junk/dupes/lower-case/>64 chars, rendered values vs input);
  built pages in /tmp/bld; Playwright + Chrome 1280/390: link = `w_BTC-ETH-SOL`, 20-symbol list → 61-char payload with
  "first 10" note, overflow 0, zero JS errors, looked at shots. Bot not live-tested (Telegram unreachable).
- **Next:** #6 slice B (bot→site `?w=` with explicit save), or #5 bearish split when ≥30 bearish days.

### 2026-11-08 · Design for site ↔ bot watchlist hand-off (Backlog #6, design slice)
- **Need:** a trader stars coins on the site, then has to re-type them in the bot; the two halves of the product don't
  know each other. #5's bearish split still waits (8 bearish days of 85).
- **Built:** no code — a concrete two-slice design in Backlog #6 (deep link `?start=w_…` with user confirmation in the bot;
  `?w=` back to the site with an explicit save), grounded in the existing `ek_watch` storage and `s_` deep-link router.
- **Verified:** read `build_pages.WATCH_JS`, `assets/news.js`, `refbot.py` deep-link handler and `bot_watch.py`; checked
  Telegram's 64-char `start` limit is the binding constraint. Docs-only commit, so no build or screenshots.
- **Next:** build #6 slice A (site pill + bot `w_` handler with tests).

### 2026-11-08 · Direction study shows the "always bullish" baseline (Backlog #5, small slice)
- **Need:** with 77 of 85 days labelled bullish, a 56.5% hit rate means little unless the reader sees that simply saying
  "bullish" every day scored the same; the shuffle baseline alone hides that.
- **Built:** `/track-record/` direction section: second card "If every day had simply said bullish" (`up_rate` from
  direction.json) and, while bearish days < 30, a fa/ckb/en note that the test mostly measures bullish days.
- **Verified:** py_compile; built in /tmp/bld; up_rate hand-recomputed from `days` (85 days, r24>0 → 56.5%) = shown;
  Playwright + Chrome 1280/390 fa/en: overflow 0, zero JS errors, looked at shots.
- **Next:** #6 design, or #5 bearish split when ≥30 bearish days (8 now).

### 2026-11-08 · /tools/#streaks — losing-streak & drawdown simulator (new need, ahead of #6)
- **Need:** traders quit working methods after a normal run of losses, or size too big for the streaks to come; the
  position-size calculator says what one loss costs, nothing said what 100 trades can do. (#5 still waits: 8 bearish days.)
- **Built:** new card on `/tools/` (fa/ckb/en): win rate, win size in R, risk %, trades → 5,000 seeded Monte Carlo paths
  (fixed-fraction compounding, no fees): expectancy, break-even win rate, median / worst-5% capital change, share of losing
  paths, longest losing streak and max drawdown (median · 95th pct), P(DD ≥ 20%/50%). Inputs only — no market numbers.
  Bot: `/tools/` link already exists, no new section.
- **Verified:** node unit tests (always-win/always-lose exact values, zero expectancy, p=.5 N=100 median streak 6 and p95 9
  as theory, single-trade loss share .600, determinism); default case hand-checked (exp +0.35 R, median e^{100·E ln}=+40.3%);
  Playwright + Chrome 1280/390 fa/en: overflow 0, zero JS errors, looked at shots.
- **Next:** #6 design, or #5 bearish split when ≥30 bearish days.

### 2026-11-08 · Bot's "today" section links the recorded past days (Backlog #2, finished)
- **Need:** bot users had no way to reach `/today/days/`, the frozen daily record.
- **Built:** `bot_reality.past_days()` counts dated keys in `data/today_days.json`; `sec_today` adds
  "📅 Past days (N recorded): …/today/days/" (fa/ckb/en) only when N ≥ 2, so it appears by itself tomorrow (1 day now).
- **Verified:** py_compile; unit tests (None/{}/1 day → hidden, 2 days + junk key → 2); rendered fa/ckb/en with 1 and
  2 days. Bot text only, no site UI change, so no screenshots.
- **Next:** #6 design (site ↔ bot identity), or #5 bearish split when ≥30 bearish days.

### 2026-11-08 · /today/ now keeps a recorded copy of every day (Backlog #2)
- **Need:** the daily spine vanished every 24 h; traders (and the strategy's "measured honesty") need to look back at what
  the page said on a given day, frozen, not rebuilt with hindsight.
- **Built:** `build_today.py --snapshot` (new CI step right before "Commit data") stores the page's inputs — only the fields
  it renders — under the UTC date in `data/today_days.json`, overwritten each run so the day's last run stays. The builder
  renders `/today/<YYYY-MM-DD>/` (prev/next links, "snapshot taken at … covers the 24 h before it", no class countdown)
  and the hub `/today/days/`; `/today/` links to it. Recording starts today; no earlier day is reconstructed.
- **Verified:** py_compile; YAML parses; in /tmp/bld: snapshot of the live inputs equals them (post ids, finding count),
  same-day overwrite keeps one entry with the later time; built 3 days + hub; Playwright + Chrome 1280/390 fa/en on day page,
  hub and live page: overflow 0, zero JS errors, looked at shots. ~8 KB per day.
- **Next:** after the next sync run confirm `data/today_days.json` is committed; then a bot link, or #6 design.

### 2026-11-08 · The markets library in the home-page archive (asked for by the owner)
The owner asked for a library of films, documentaries, books, tools, free courses and lives,
inside the existing archive on the home page, in all three languages. `#library` in `index.html`
renders it from `data/library.json`; the entries live in `scripts/libdata/*.py` and are rebuilt by
`scripts/libdata/build.py`, which refuses to write an entry that is missing a language, has a bad
level, a non-https link or the wrong digit set. 62 entries; every fact was checked against the page
in its `url` before it was written, and four entries carry no link because no page could be verified.
Covers are drawn in CSS — never copy a poster or a book cover. Every entry carries its caveat in
`note` (dramatised, dated, ideological, exchange-owned, broker-dependent, self-reported data).
Mirrored in the nav (`chrome.py`, under Archive), the assistant index and the bot
(`bot_learn.library_screen`, five languages). Note for later: the home page's own click handler opens
a post for any `[data-id]`, so the library cards use `data-lib`.


### 2026-11-08 · Stance labels: a greeting line is no longer evidence of a direction (Backlog #5)
- **Need:** the directional study is only as honest as its labels; a bullish/bearish label whose verbatim "evidence" is
  just "با سلام…" proves nothing.
- **Built:** `stance.py` `greeting_line`/`weak_quote`: a non-neutral label is rejected when its quote lies only inside the
  post's first line and that line is a greeting (fa/ckb/en list `GREET`); `drop_weak` removes such stored labels each run
  so they are relabelled; the prompt now says not to quote the greeting.
- **Verified:** py_compile; unit tests (greeting-only quote rejected for bullish/bearish, kept for neutral; Sorani greeting
  after a blank line; "سلام" mid-line not treated as greeting; quote repeated in body kept; empty text; drop_weak removes
  only the weak label and its tries). On the live 555 labels: 0 weak directional labels — a guard, results unchanged.
- **Data now:** direction.json 71 days (65 bullish / 6 bearish), 50.7% vs 52.9% expected, p 0.87.
- **Next:** bearish-split waits for ≥30 bearish days; consider #6 design or #2 snapshots.

### 2026-11-08 · Directional study, slice 2: "was the direction right?" on /track-record/ + bot (Backlog #5)
- **Need:** traders ask whether the channel's bullish/bearish calls were right, not just how price moved after posts.
- **Built:** `scripts/direction.py` → `data/direction.json` (CI step after stance). Unit = UTC day (posts of one day share
  one 24 h window): day stance = sign(#bull−#bear) of BTC posts with complete r24h, outcome = mean r24h; hit = sign match.
  Baseline = day stances shuffled across the same days (20 000 draws, seed 20261108), one-sided add-one p; no verdict
  below 30 days. New trilingual section on `/track-record/` (with not-financial-advice line, links to both JSONs) and one
  line in the bot's track-record section (only when ≥30 days).
- **Result on current data:** 38 days (34 bullish, 4 bearish), 50.0% right vs 50.0% expected, p ≈ 0.70 → not better
  than chance. Published as is.
- **Verified:** py_compile; unit tests (null skill → p 0.76; planted 90% skill → p 0.0002; hand-checked 2-day case incl.
  tie day, neutral and ETH exclusion; empty input); built in /tmp/bld; Playwright + Chrome 1280/390 fa/en: section
  found, overflow 0, zero JS errors, looked at shots; bot rendered fa/ckb/en.
- **Next:** confirm `data/direction.json` is committed by the next sync run.

### 2026-11-08 · The sync chain no longer dies when a commit lands (found while checking Backlog #5)
- **Need:** prices, ledger, stance labels etc. must stay fresh. `data/stance.json` had not changed for an hour: the last
  sync run was 00:33 UTC. Cause: a push queues a sync run that *replaces* the chain's pending dispatched run (GitHub keeps
  one pending run per concurrency group), and push runs never chained — so every code push ended the chain until the
  unreliable cron revived it.
- **Built:** `update.yml` "Start next run" now also runs on push, but only when no other sync run is queued/running
  (`gh run list --json … | length`), so a burst of pushes still gives one chain.
- **Verified:** YAML parses; the jq filter run here against the live run list returns 0 as expected. The push of this
  commit is itself the live test: its run must end by dispatching a new "Sync Telegram → Site" run.
- **#5 check:** stance.json has 46 labels (bullish 12 / bearish 14 / neutral 20, gemini-3.5-flash-lite); read all 46
  headlines-as-quotes — stances plausible; a few quotes are greetings ("با سلام…") which pass the verbatim check but are
  weak evidence; consider requiring the quote to be outside the first greeting line.
- **Next:** confirm the chain ran on after this push; once ≥100 labels, build the hit-rate study (#5).

### 2026-11-08 · Directional study, slice 1: quote-verified stance labels in CI (Backlog #5)
- **Need:** the channel's record says how posts moved price, not whether the channel's *direction* was right — the
  honest question traders ask. Needs a stance per post first.
- **Built:** `scripts/stance.py` (Gemini via `ai.py`, batches of 8, ≤48 posts and ≤240 s per run, newest first); a label
  is kept only if its evidence quote appears verbatim in the post (ZWNJ/space/Arabic-letter normalised), else retried up
  to 3 times; writes `data/stance.json` (labels, tries, counts, model). New `update.yml` step with continue-on-error.
  No page or bot section yet — nothing to show until ≥100 labels and a tested baseline.
- **Verified:** py_compile; YAML parses; unit test on synthetic posts (normalised quote accepted, invented quote / bad
  stance / unknown id / too-short quote rejected, coin cleaned, todo skips labelled and exhausted posts). Live labelling
  only runnable in CI — next run must check `data/stance.json`.
- **Next:** verify stance.json after a sync run; spot-check labels; then the hit-rate study slice.

### 2026-11-07 · `/class/` — the nightly class page, from the channel's own posts (Backlog #3 slice 2; closed #7)
- **Need:** newcomers had no single place saying when/where the nightly class is and how to join.
- **Built:** `scripts/class_facts.py` (invite, schedule quote, announcement count, posts referring back to the class —
  all extracted from `data/posts.json`); `scripts/build_class.py` → `/class/` (fa/ckb/en, live countdown + viewer's local
  time, join button, quoted announcement with source link, not-financial-advice line); nav entry (`chrome.py`), assistant
  KB, `update.yml` + `pages.yml`; bot section `class` (`bot_reality.sec_class`, `bot_menu` label, in `g_news`).
- **#7 closed:** videos feed is not broken — `VIDEOS_PER_DAY` defaults to 0 because the owner turned auto-videos off, and
  no page reads `data/videos.json`. No action.
- **Verified:** py_compile; unit test of `class_facts` on synthetic posts (newest invite wins, counts, mention filter,
  empty input); built in /tmp/bld; Playwright + Chrome 1280 fa/en, 390 fa/ckb: overflow 0, zero JS errors, looked at shots;
  bot section rendered in fa/ckb/en/kmr (countdown 16:00 UTC → 30 min, correct).
- **Next:** #5 (directional study with Gemini in CI) — first slice: labelling script + data/stance.json, no page yet.

### 2026-11-07 · Home page no longer wobbles sideways on phones (Backlog #8)
- **Need:** on 390 px phones the home page was 1 px wider than the screen, so it slid sideways under the thumb.
- **Cause:** the header row's contents (brand + search + language pill + app button, with 8 px gaps) summed to 1 px over
  the width; hiding any one item fixed it (found by toggling each element and re-measuring `scrollWidth`).
- **Built:** one rule in `assets/chrome.css` `@media (max-width:640px)`: header gap 8→6 px, tools gap 6→5 px.
  (Tried letting the brand shrink first — it truncated the wordmark to "entekhab.…", rejected.)
- **Verified:** Playwright + Chrome, home at 360/375/390 px in fa, en, ckb: overflow 0 (baseline on main: 1); 1280 px fa
  unchanged; zero JS errors; looked at the shots. No bot change (CSS only).
- **Next:** Backlog #7 (stale videos feed) — concrete and checkable from CI logs; then #3 from post facts.

### 2026-11-07 · `/kids/` replaced by the open "Bitcoin for Juniors" curriculum (asked for by the owner)
The owner judged the home-made kids academy "very weak" and asked for My First Bitcoin's Bitcoin for Juniors in its place,
complete and accurate in three languages. Done as: English imported verbatim (release 26.10, commit 4ad423b, CC BY-SA 4.0)
with nine asserted formatting repairs in six files; Persian and Sorani translated by AI (all 33 files each), compared block-by-block
with the English by `b4j_check.py`, then reviewed by independent AI reviewers (Sorani also got a separate language audit).
No human has reviewed the translations — the About page says so. Not included: the printable appendices A/B/C and the PDF
(they are not in the open repository). The old worlds/games/films/songs/studio pages and their scripts were removed (git
history keeps them). Mirrored in the nav/footer (`chrome.py`), assistant index, bot (`bot_learn.kids_screen`) and the
hourly rebuild. Do not "improve" the lessons here; improve the pages around them (navigation, print, accessibility) and
keep the checks green.

### 2026-11-07 · Accountability inline on every post page (Backlog #4)
- **Need:** the tested record lived on a side page; a reader deciding on a post never saw how that kind of post has fared.
- **Built:** `build_pages.cat_line(cat, lg)` — one line on `/p/<id>/` (fa) and `/en|ckb/p/<id>/`, under the impact box:
  the post category's row from `data/trackrecord.json` (n, BTC 24h mean vs all-hours base, randomisation p, verdict
  "significant" only if p < 0.05), "too few to test" for small categories, "no test yet" when missing; links to
  `/track-record/`. Skipped for low-quality (promo) posts. Class `catrec`. No bot change (post pages have no bot home).
- **Verified:** py_compile; unit tests on synthetic record (significant case, small case, non-significant, missing
  category, empty file); full `build_pages.py` in /tmp/bld; Playwright + Chrome at 1280/390 on fa and en post pages,
  looked at the shots, zero JS errors. Chose this over #3 because #3 needs facts (books, syllabus) the repo doesn't hold.
- **Next:** Backlog #3 only from facts in the posts archive; else #5 or #7 (stale videos feed).

### 2026-11-07 · Nightly class strip on the home page (Backlog #3, slice 1)
- **Need:** the human moat was invisible — nothing on the home page said there is a live class every night.
- **Built:** `#classStrip` (class `clsS`) under the `/today/` card in `index.html`: "Tonight's live class — 20:00 Tehran
  on Discord" with a live countdown (same UTC 16:30 rule as `/today/`), linking to the channel's existing Discord invite.
  I18N keys `hClass`, `hClassIn`, `hClassGo`, `hClsH`, `hClsM` in fa/ckb/en; countdown re-renders on language switch.
  Bot already shows the countdown in `sec_today`, so no bot change.
- **Verified:** served the repo, Playwright + Chrome at 1280 (fa) and 390 (en, ckb); countdown read 19 h 56 min at 20:34
  UTC (= 16:30 next day, correct); zero JS errors after fixing an apostrophe that broke the I18N string. Looked at the shots.
- **Next:** `/class/` page (Backlog #3 remainder), or Backlog #4.

### 2026-11-07 · `/today/` card on the home page (Backlog #2, slice 3)
- **Need:** the spine had no front door — the home page opened on thirty tiles with no "start here".
- **Built:** a full-width orange-bordered card at the top of the command center (`#todayCard`, class `todayC`, outside
  the draggable `.ccT` tiles) linking to `/today/`; text in fa/ckb/en via `I18N` keys `hToday`/`hTodayd`. Static
  index.html edit; `prerender()` untouched.
- **Verified:** served the repo, Playwright + Chrome at 1280/390 in fa and en, looked at the screenshots (RTL arrow
  correct, mirrored in LTR), card text switches language, zero JS errors. No numbers, so no unit tests.
- **Next:** Backlog #3 (nightly class strip + `/class/`).

### 2026-11-07 · `/today/` in the Telegram bot (Backlog #2, slice 2)
- **Need:** the owner's rule — every site feature mirrored in the bot; `/today/` had no bot home.
- **Built:** `bot_reality.sec_today` (key `today`, first item of the News group, labels in fa/ckb/kmr/ar/en in `bot_menu.S`):
  BTC 24h, fear & greed, breadth, top movers, Iran friction + USDT in toman, counts of scanner findings and channel posts
  in the last 24h, countdown to the 20:00 Tehran class; same data files as the page, "no data yet" when empty. Kept out
  of `summary()` (that list is the reality readings). Assistant index maps `/today/` to the new key.
- **Verified:** py_compile; unit tests for `class_wait` (30 min before, exactly at → 1440, after → 1410) and `count_recent`
  (exclusive/inclusive bounds, bad/missing timestamps, future item); rendered fa/ckb/en from real data; `import refbot` ok.
  No site UI changed, so no screenshots.
- **Next:** home-page card for `/today/`, or Backlog #3.

### 2026-11-07 · `/today/` — the daily spine, slice 1 (Backlog #2)
- **Need:** thirty tools and no starting point; a trader opening the site wants "what happened in the last 24h" in one place.
- **Built:** `scripts/build_today.py` → `/today/` (fa/ckb/en): BTC 24h, fear & greed, breadth and biggest movers from
  `brain.json` (+ the machine summary, collapsed, with its time); Iran friction score, USDT in toman and the BTC gap from
  `friction.json`; scanner findings of the last 24h each with its pattern's tested verdict from `scanaudit.json`; channel
  posts of the last 24h; nightly class 20:00 Tehran with a live countdown. Missing data → "no data yet". Menu entry
  (markets group, before Daily report), assistant index, sitemap, `update.yml` + `pages.yml`. Archive: links to `/daily/`.
- **Verified:** py_compile; `recent()` unit test (window boundaries exclusive/inclusive, bad/missing timestamps, order);
  built on a scratch copy with real data; screenshots fa/en at 1280/390, zero JS errors.
- **Next:** finish `/today/` (home card, bot section) or Backlog #3.

### 2026-11-07 · Scanner audit, part 2 — real result published (Backlog #1)
- **Real result (CI, 16:24 UTC, 196 coins, 5,258 findings, 2026-09-27 → 2026-11-06):** all findings together +0.01% vs
  0.00% at other hours (p = 0.96, no edge). Nominally "better": RSI bearish divergence (+2.20% vs +0.53%, p = 0.018) and
  RSI oversold (+0.70% vs −0.62%, p = 0.021); the other 7 show no edge; none "worse". With 9 tests ~0.45 false positives
  are expected and **none survives Bonferroni (p < 0.0056)** — so the two "better" results are weak evidence.
- **Built:** `/track-record/#scanner` table (fa/ckb/en, sorted by p, verdict chips, Bonferroni line computed by
  `build_trackrecord.bonf()`); the home dashboard's client-side scanner list now shows each finding's tested line
  (after vs other hours, p, n, verdict; "under review" if worse) instead of the raw win %, linking to the table;
  `/methodology/` gained a "scanner pattern test" section. Note: the old backlog said `/opportunity/` — that page is the
  toman opportunity-cost calculator, not the scanner, so the table went to /track-record/. Bot already mirrors (part 1).
- **Verified:** py_compile; `bonf` unit test (empty → 0; 2 tested + 1 too_few + _all → m=2, t=0.025, 1 survives; real
  data → 9, 0); built track-record + pages on a scratch copy with the real audit; screenshots 1280/390 fa/en, zero JS errors.
- **Next:** Backlog #1 — `/today/`.

### 2026-11-07 · `/map/` — the learning map (asked for by the owner)
Modelled on learn-anything.xyz: a force-directed graph of 33 topics (13 faculties + their 20 published courses) on
`/map/`, and under each faculty a `/map/<fid>/` checklist of 411 things you can actually do right now — the academy's
own lessons, the 195 outside sources those lessons cite, the matching glossary terms, the lab tools and the learning
path. Ticking is kept in `localStorage.ck_map` and shared by every page, so the hub's cards and the graph nodes show
each topic's progress ring. Trilingual throughout: `map_data.py` adds the Kurdish titles the academy lacks (13
faculties, 20 courses, 65 lessons, 13 summaries) and the page follows the site's active language. Every internal link
is verified against the built tree at build time; `/track-record/` was caught missing this way, which is why the build
step sits after `build_trackrecord.py`. `data/map.json` ships with the site as open data (git-ignored, never committed, so it cannot go stale). Mirrored into the bot (`bot_learn.map_screen`, callback `lm:`, a button in
both the Learn menu and the academy screen, titles in all five bot languages, from the academy data the bot already reads), the header and
bottom nav (`chrome.py`), the home page, the assistant index and the sitemap.
Also on the home page: `.msg` was overriding `.wrap`'s horizontal padding, which pushed the text and the stats block
against the right edge (20px gap instead of 68px), and the Latin display/mono faces were being applied to Persian
(section headings at 86px, broken letter joining in the counters and buttons). Both fixed under `[dir=rtl]`; English
is untouched.

### 2026-11-07 · Scanner audit, part 1 — each pattern tested against other hours (Backlog #1)
- **Need:** the scanner's raw win rates ("RSI overbought wins 70%") mean nothing without a baseline — in a falling market
  every bearish finding "wins" — and some patterns looked worse than chance. Traders see these findings on coin pages
  and in the bot with no warning.
- **Built:** `scripts/scanaudit.py` (CI step after scanlog): for every finding in `scanlog.json`, the 24h move in the
  signal's direction from the next full-hour open; baseline = all findings of a pattern shifted together by every k hours
  (circular, exact test over all shifts — keeps the cross-coin clustering); two-sided p around the shifts' median;
  verdict better / worse ("under review") / no_edge / too_few (n<30) at p<0.05. Writes `data/scanaudit.json`.
  Coin pages show the tested line instead of the raw win % when a verdict exists; the bot marks "under review" under
  each finding in Opportunities and lists every pattern's test in the Track section (fa/ckb/en). Nothing hidden.
- **Verified:** py_compile; unit tests on synthetic random walks — null findings significant 0/10 seeds, planted +4%
  move caught (bull "better" p=0.0012, its bear mirror "worse" p=0.0012), one move hand-checked (+21.82%); coin pages and
  bot sections rendered on a scratch copy with fake audit data; screenshots 1280/390, zero JS errors. Real figures come
  from the next CI run — not yet seen.
- **Next:** Backlog #1 — read the real audit, then the `/opportunity/` table.

### 2026-11-07 · Public `/autopilot/` log page (Backlog #1)
- **Need:** the loop changes the site every hour; readers (and the owner) had no way to see what changed and why on the
  site itself — accountability for the site's own changes, matching the "measured honesty" strategy.
- **Built:** `scripts/build_autopilot.py` parses this file's Log and renders `/autopilot/` (fa/ckb/en frame, entries in
  English, `**bold**`/`code` only, everything escaped) with links to AUTOPILOT.md's git history and a search of
  `autopilot:` commits; footer link "Autopilot log" next to Methodology (`chrome.py`); builder added to `update.yml`
  and `pages.yml`; sitemap entry. No bot entry: it is a meta page with no natural home in the bot.
- **Verified:** py_compile; parser unit test on synthetic markdown (continuation lines, missing title, section end,
  empty input, HTML escaping); built on a scratch copy; screenshots fa/en at 1280/390, zero JS errors.
- **Next:** Backlog #1 — scanner audit.

### 2026-11-07 · One honest number everywhere (Backlog #1)
- **Need:** coin pages, the home/dashboard "post track record" box and the Entekhab Score still used the raw average
  24h move after posts (no baseline) — in a drifting market that flatters the channel.
- **Built:** `score.py` `channel_component()` — the Score's channel part is 50 (neutral) unless the tested record
  (`data/trackrecord.json`, post hours vs matched random hours) has p < 0.05; then 50 + 8 × (post avg − random avg).
  `build_pages.py` `tested_line()` replaces the raw sentence on every coin page and the server-rendered dashboard box;
  the home page's client-side box (`index.html`, fa/ckb/en) now loads `trackrecord.json` and shows post vs random-hour
  BTC move, p and the verdict, linking to /track-record/. `/methodology/` wording updated.
- **Verified:** unit tests on synthetic inputs (empty → 50; real p=0.28 → 50; p=0.01, +1.3 gap → 60.4; clamp at 0;
  p=0.05 boundary → 50); score + page builders run on a scratch copy (BTC/ETH channel = 50.0); screenshots home fa/en and
  BTC coin page at 1280/390, zero JS errors. Bot "track" section already quotes the tested figure (previous run).
- **Next:** Backlog #1 — public `/autopilot/` log page.

### 2026-11-07 · `/track-record/` — the channel's real record
- **Need:** every reader's first question — "does following this channel help?" — had only a misleading answer: the raw
  average 24h move after posts (+0.53%, 58% up over 524 posts) with no comparison. In the same window bitcoin's average
  day was −0.04% (48% up), so the number needed a real test.
- **Built:** `scripts/trackrecord.py` (CI, Binance 1h): entry at the open of the first full hour after each post, 24h
  hold; the same measures for every hour of the window; posts in one hour count once; matched-cluster randomisation
  (each post-day → a random day with the same number of random hours), 10,000 draws, seed 20031222; also the 4h move
  before the post (reaction) and the 24h range (eventfulness), per category, a histogram and a day-cluster bootstrap CI.
  `scripts/build_trackrecord.py` renders `/track-record/` (fa/ckb/en) with a verdict chosen only by p < 0.05.
- **Mirrored:** menu (reality group), site assistant, first card on `/reality/`, Telegram bot section `trackrec` in the
  reality group; the bot's existing "track" section now quotes the tested number instead of the raw average.
- **Verified:** unit tests — null data never significant (0/10 seeds), planted +1.5% effect caught (p=0.0005), a
  "post after the move" pattern flagged as reaction and not as foresight, duplicates counted once, windows across data
  gaps skipped, one window checked by hand; full study runs in ~3.5 s; page screenshots desktop/mobile, fa/en, no JS
  errors. Real figures produced by CI (run 42372862451, 12:36 UTC) and the live page checked in a browser.
- **Result (real data, 2026-08-04 → 2026-11-06):** 508 posts in 259 distinct hours over 88 days. Bitcoin 24h after posts
  **+0.43%** vs **+0.20%** at matched random hours (95% of random results between −0.19% and +0.64%), **p = 0.29 — not
  significant**. Share of gaining windows 56.4% vs 52.9% (p = 0.47). No sign of posting after moves (4h before: −0.02%
  vs +0.04%, p = 0.32); volatility after posts like any hour (3.07% vs 2.84%, p = 0.22). No category significant.
  Note: a quick estimate earlier the same day (posts +0.53% vs a daily-close baseline of −0.04%) overstated the gap —
  it used a shorter window and daily closes. This result supersedes it.
- **Next:** Backlog #1 — use these figures everywhere the raw average is still shown.

### 2026-11-12 · Arabic (MSA) as a fourth language (asked for by the owner)
- **Scope (owner's choice):** the whole site except the encyclopedia (stays fa/ckb/en); posts from the last 30 days and
  every new one get real Arabic pages; older posts are not translated. Modern Standard Arabic, everything at once.
- **How:** `scripts/i18n_ar.py` (CI, after all builds) extracts the English of every page and of the JS string tables,
  translates only new strings (capped per run) into `data/i18n_ar.json`, writes dictionaries to `i18n/ar/` and adds
  `assets/ar.js` to every page; `ar.js` overlays Arabic on the English page (RTL, numbers/dates kept, later text via
  MutationObserver). Posts: `translate.py` arabic pass (30/run) → `tr.ar` → `/ar/p/<id>/` by `build_pages.py`.
- **Gate:** the «ع» button stays hidden until `data/ar_on` exists, so the cache fills before visitors see it
  (`localStorage.ek_ar_test=1` shows it for checking). App = WebView, follows automatically; bot already has `ar`.
- **Verified locally:** home/satoshi/post desktop+mobile, switch in and out, post `/p/<id>/` → `/ar/p/<id>/`, no JS
  errors; fixed `nx.js`/`ui2.js` reading the «ع» button as Persian.
- **Next:** CI fills translations; check quality, then owner approves and `data/ar_on` is created.

### 2026-11-12 · Language order and full names everywhere (asked for by the owner)
- **Order:** کوردی · فارسی · العربية · English — Kurdish first, English last — in the header, the phone sheet, the
  site menu, the library/glossary/learn/kids switchers and the encyclopedia (which keeps its three). Bot texts listing
  languages reordered the same way (its keyboard already started with Kurdish and ended with English).
- **Header fits itself** (`ui2.js` fit): four full names are wider, so instead of fixed breakpoints the switcher becomes
  one «language» button only while the menu and the tools actually collide; scanned 1180–1940 px in fa/ckb/en/ar, no
  overlap left (before: up to 154 px in English). Arabic mode now also turns `<body dir="ltr">` to rtl.
- «العربية» stays hidden for visitors until `data/ar_on` (owner's approval).
- **2026-11-12:** owner approved → `data/ar_on` created; «العربية» is public in every switcher.

### 2026-12-24 · /market/: a picture shows as soon as the server has made it (asked by the owner: why the indicators load late)
- **Measured:** a ready picture opens in 0.2 to 0.4 s. One the server has to make first took 2 to 40 s, and then the page
  looked again only every 15 s and only when a new price came: on a quiet market (daily rates, funds) it did not show at all.
- **Fix (`ours.js` v18):** the page asks the server alone every 3 s for the first half minute, then every 8 s, for at most
  8 minutes, and only for a chart that is still open. Test with a stand-in server that needs 8 s, on a quiet market: before,
  not shown in 35 s; now 1.1 s after it is ready. The app opens the same page, so it has the change too.

### 2026-12-24 · /market/: Kurdistani Mokri Strategy is open to everyone on 15 minutes, 1 hour, 4 hours and the day (asked for by the owner)
- **Check against TradingView (BTCUSDT):** 1d all 106 trades and 4h all 551 trades have the same entry, exit and name; the
  lines, boxes and labels are the same. In the table the profit figures can differ by a few hundredths, because TradingView
  turns USDT into dollars with that day's rate. After the server's newer version (11:10 UTC) 1h (193 trades) and 15m (36)
  match the same way, so all four are open. A higher timeframe's history starts by TradingView's own rule there.
- The strategy is read only from the owner's server, never from the shorter old run at sig.entekhab.net. No source text in
  any answer of the server (list, picture, values, state, notes).
- The indicator search also finds the owner's indicators by their names in Persian and Kurdish letters («مکری استراتژی»,
  «کردستان روژ», «ایگل ۲»); the names shown did not change.

### 2026-12-24 · The live market and every article at their own address in the site's languages (SEO plan, items 2, 5, 9)
- **Why:** `/market/en|ar|krd/` only sent to `/market/`, whose title is Persian, and an article held Persian, Sorani and
  English on one Persian address. Nobody searching in those languages could find either.
- **Market:** `scripts/build_market_l10n.py` makes real pages at `/market/en/`, `/market/ar/` and `/market/ckb/` (published at
  `/market/krd/`): the built `/market/` itself with the hand-written text it already had, its own title, description and record,
  hreflang both ways. The workspace, its look and `/market/?lang=` links are unchanged. If one cannot be built, its old forward stays.
- **Articles:** `scripts/build_lang_pages.py` (`ART_CODES`) makes `/en/`, `/krd/`, `/ar/` and `/krd/kmr/learn/articles/…`, each with
  its own language's text alone. Sorani and English only where the article has them; Arabic and Kurmanji where 80% is translated.
  The first address keeps every language, because the globe translates the English block there for the other languages; the
  language switch leads to the language's own address where there is one. They are listed in `sitemap-langs.xml`.
- **Size:** about 43 KB compressed for each copy. The package was 824 MB before; at six articles a day the articles add about
  1.4 MB a day, so look at it again before spring, and before adding a language to `ART_CODES`.
- **Home page copies:** the latest post's title and the word for "posts" were still Persian in the HTML of every language.
- **Item 4 rechecked:** the 124 article pairs with similar titles share a median of 3.5% of their wording (13.5% at most), so
  they are different articles on neighbouring subjects, not copies. Nothing was removed.
- Tests: `tests/test_market_l10n.py`, `tests/test_lang_pages.py`, `tests/test_lang_body.py`.
- **Item 1, the part that can be done without Search Console:** `scripts/seo_old_addresses.py` (last steps of pages.yml and
  update.yml) opens today's page on the subject from 13 addresses of the 1402 site that a search still lists (`/chart/` →
  `/market/`, `/dyor/`, `/optimism/`, the wallet articles …). Old subjects with no page today keep their 404. The rest needs the
  full list from Search Console.
- `/market/<code>/` in the other languages: the menu and footer are in the language too, and lead to that language's pages.

### 2026-12-24 · /me/: sign-in from the phone, the app and with a passkey (asked for by the owner: «با گوگل و گیت‌هاب و پسکی نشد»)
- **Android app, Google and GitHub:** after the sign-in in the phone's browser Android brings the open app back with
  `/me/#ek_hand=…`. Only the part after # changes, so the WebView does not load the page again and the code was never read.
  `account.js` now also reads a result on `hashchange`. The button «برگشت به اپ» (another address) worked before too.
- **Phone browser with the app installed:** Android can open the app with a result that belongs to the browser; the app now
  says so and asks for one press there. An expired code no longer leaves every button locked. A tab left open notices a
  sign-in made in another one.
- **Passkey:** the tile went straight to the device's window, which only says that none was found («ورود لغو شد»). The first
  time it now asks: make one, or sign in. In the app a line says that passkeys do not work there yet (WebView).
- **Seen as signed in:** the folded button says «وارد شده‌ای» with the methods; the question about joining data starts with it.
- The service (Worker) did not change. Tests: 21 checks of the panel against the real Worker code; the way back into the app
  on an emulator (`android-signin-test.yml`, before and after).
- **Open:** if Android closed the app while the browser was in front, `MainActivity.onCreate` prefers the saved state and
  drops the link; that and passkeys in the app need a new app build. The bot has no sign-in.

## Persian and Arabic words in the Sorani (2026-12-24)
- `scripts/ckb_words.py`: `fix()` puts right the words with one Sorani form (درصد → %, شاخص → پێوەر, هر → هەر, old ه‌/ك letters);
  `foreign()` lists what is still Persian or Arabic. A word whose Sorani depends on the sentence goes on the PERSIAN list, never in `fix()`.
- `scripts/owner_l10n.py` runs both on every new translation and has Gemini rewrite, beside the Persian source, only the
  sentences that still have such a word (numbers, tickers, quotes checked; four rounds at most). Omid's own quotes are never touched.
  A rewrite may change only the foreign words and their neighbours (`mend_ok`): the first run was free to touch the whole sentence and
  mixed up basis points and percentage points, times and minus; those were put back. Terms with one meaning are in `_TERMS`/`_PHRASES`.
- The Sorani of every article published by Dec 24 was put right by hand and rule; test: `tests/test_ckb_words.py`.

- 2026-12-24 · Android app 1.5.0 (source only, not released yet): passkeys inside the app (`android/WebauthnSwitch.java`),
  and the link back from a sign-in is kept when Android had closed the app. The account page shows the passkey button only
  when the app says it has it (`EntekhabPasskey/1`). `assetlinks.json` lets the released app use entekhab.net passkeys.
  Before the release: `EXTRA_ORIGINS` of the account Worker must hold the app's origin (see `cloudflare/account/wrangler.toml`).
- 2026-12-24 · correction to the entries above: the emulator test shows that the link back from a sign-in was not lost when
  Android had closed the app (Android hands it to `onNewIntent` after the page is restored), so `onCreate` stays as it was.
- 2026-12-24 · `android/release.sh`: one command for an Android release (same key only, newer version only, writes `app/app.json`).
  Emulator, Android 16, WebView 133: 1.5.0 turns passkeys on, the button shows, and Android answers the page's passkey request;
  over 1.4.1 it installs with the data kept. Order of the release: `EXTRA_ORIGINS` on the account Worker first, then the APK.
- "Floating" is never «مەلەوان» (a swimmer; Omid, 2026-12-24): a floating rate, currency or debt is «گۆڕاو», a floating profit or loss «بەدینەهاتوو» (`floating` in `scripts/ckb_words.py`; the channel posts pass it on every sync, `scripts/translate.py`).
- 2026-12-24 · Home page, the post window (`/#p<id>`): it took the whole `data/posts.json` (15 MB) for one post and stayed on the hourglass for good when that did not arrive. Now the text comes from the post's own page (`/p/<id>/`, `/krd/p/…`, `/en/p/…`), the saved archive file serves without internet, and a failure says so and links that page. `sw.js` answers the page before it saves the copy. Tests: `tests/test_home_post.mjs`, `tests/test_sw_net.mjs`.

### 2026-12-24 · Academy: ODM is faculty 11, the Atlas is faculty 12, old faculty 11 spread by subject (asked for by the owner in chat)
- **Where a lesson went:** `scripts/academy_content/moves.py` is the only table of old id -> id today (tracks of the first faculty 12,
  the twelve DeFi/Web3 lessons, ODM). The same table is `MOVED` in `assets/academy.js`; `tests/test_academy_moves.py` compares them.
  An id is never used again: faculty 11 starts at course c6, faculty 12 at c11. The old lessons' text stays in `web3.py` and `tracks.py`;
  `f2.py … f10.py` take theirs with `moves.taken("fN")`.
- **Nothing a learner earned is lost:** results, review cards and the last lesson follow the lesson (site, map, bot). ODM and the Atlas keep
  their exam and project under `S.F.odm` / `S.F.atlas`; `S.F.f11` stays the old DeFi faculty, whose certificate is made on /academy/me/
  and whose project is the second box of faculty 7. `build_academy.forwards()` leaves a forward at every old address, Kurdish too.
- **Extra courses** (`"opt": True`): advanced lessons in an early faculty; the faculty's exam does not wait for them. A prerequisite
  must be in the same or an earlier faculty (`academy_check.py`): since Dec 14 two of them were not, and the exams of faculties 2 and 6
  could not be opened by anyone who went in order.
- **Lighter pages:** the academy's map is one file, `/academy/data/map.js` (and `-ckb`), instead of a copy in every page; a big faculty has
  its question bank and tutor index in files of its own (`bank-f12.json`, `index-f12.json`).
- **The Atlas** (`f12.py`, lessons in `academy_content/atlas/<key>.json`, both languages): a course shows only when all its lessons are
  there; until the book is whole the faculty's exam stays closed. The book itself is in press and never goes into this repository. Whole since
  2026-12-24: 110 lessons in 14 courses. The real-data results in both languages are the Persian edition's (the Sorani edition prints an earlier run).
- `/tv/academy.json` is made by `scripts/tv_academy.py`; run it after lessons change.
- Tests: `python3 tests/test_academy_moves.py`, `node tests/test_academy_progress.mjs` (needs jsdom, after `build_academy.py`).
- 2026-12-24 · Signals in the group with a picture and an explanation (asked for by the owner: «میخوام وقتی سیگنال به این تاپیک میرسه با عکس اندیکاتور و توضیحات کافی باشه»):
  `scripts/bot_signals.py`, a thread of the Telegram bot on the server. It reads the TradingView alerts kept by the Worker `entekhab-tv` (GET /alerts) and posts each new one in topic 33983
  as entekhab.net/market itself with Kurdistan Roj on it, a caption in Persian and Sorani, and the parts of one position as answers to its first post. Levels come only from what the
  indicator drew for that very trade (`match`, `levels`); no trade that fits: plain chart and no level. No picture in 75 s: plain chart first, the indicator's picture replaces it on the
  same message as soon as the server has it, within 6 hours. Ledger: /data/signals/ledger.json on the server (never twice, nothing older than the first start). `signals.json` in the refbot-state branch is the
  server's own check at the start of every round. Look without posting: `python scripts/bot_signals.py OUT 3`. Tests: `tests/test_bot_signals.py`, `tests/test_tv_webhook.mjs`.
  Since Dec 25, 2026: every line of a caption is laid out from the right (`rtl`: U+200F at each line's start and around every Latin run; check with `unicode-bidi: plaintext`). Kurdistan Roj and
  Kurdistani Mokri Strategy go out always, its added steps too (once across timeframes); the hourly cap holds back only Roj RSI. Kurdistan Eagle v2: 1d and 1w, fifteen coins (`FIFTEEN`), its
  marks on closed candles only, no stop and no exit because it gives none; nothing older than the day it was switched on (`eagle` in the ledger).
  Since Dec 26, 2026: `MORE` = gold (FX_XAUUSD), UNI, HBAR, ZEC, NEAR, HYPE, ORDI, INJ, each from the moment it was switched on (`on` in the ledger). On 15m and 1h only while the runner has them on its
  list (`more` in server/indicators/deep.json, seen in /v1/state). `OFF` = what is not followed on gold because its trades are not TradingView's. The reader sends no origin: read as the site, every
  look at a chart would ask the runner for a new long run.
  The meaning of the codes (from the strategy's own published trades): L/S trend line entry, MKL/MKS pattern entry, x the exit, a/b/c its three parts (4 h), h/r its two halves (1 h).
  `cloudflare/tv-webhook/worker.js` v2 waits for the owner's Deploy: until then the old plain line still comes beside each post. v2 sends the plain line only when the bot has not asked
  for 15 minutes, and keeps alerts that arrive in the same second (the old one could overwrite one with the other).
  Since the evening of the same day the signals come from the site's own engine («بذار از سایت خودمون دستور بره … اندیکاتورهایی که با تایم فریممون یکی هست»): class `Scan` asks the
  engine for Kurdistan Roj, Kurdistani Mokri Strategy and Kurdistan Roj RSI on 15m, 1h, 4h, 1D of nine coins right after each candle closes. Entries only from
  settled candles, each price checked on Binance's own candle; exits only of trades that were posted. An alert of TradingView and the engine's trade share one id (`eid`), so one post.
  Limit of new trades (`CAP`): 14 a day, 4 an hour, 5 a day on 15m; Kurdistan Roj on 1h/4h/1D is outside it. Two indicators saying the same on one candle: one post.
  Kurdistan Omid D Mokri was taken out the same evening: on the engine's 1000 candles two runs a few candles apart differed in 229 trades and agreed in 47 (Roj 20 of 20, Roj RSI 79 of 79).
  It needs a run as deep as TradingView's (20,000 candles), like the Mokri Strategy's, before its signals can be trusted.
- 2026-12-25 · **Bar replay inside the 3D view** (`assets/pro/m3r.js`), **the 3D view on a weak computer**, **a day's liquidations**, and the owner's **new face of the 3D view, not live yet**.
  Replay: the flat chart's own replay and state (`replay.js`, `backtest.js`); its bar moves into the 3D view (`cell.repHost`). Nothing later than the replay's clock may be in the scene; the strategy is hidden and says so, since its
  scene knows the whole past. Floors, walls, similar days and the whole market are off meanwhile. `tests/m3r_live.mjs OUT TF [LANG] [COIN] replay` steps through and compares every last candle with the flat chart: 0 late, 0 wrong.
  Speed: the chart's own candles are shown at once and the rest is read behind them; boxes are poured into one mesh (the instanced one stays on layer 1 for the pointer), only the sides that can be seen are drawn, and the picture gets
  coarser by itself only while it moves (`ek_m3q`). `… speed` measures it; compare several rounds of live and new, one round says nothing.
  Liquidations: `server/walls/liqs.mjs` inside the walls service (GET /liqs); without it the page counts from its opening, as before, and says so.
  New face: `assets/pro/m3u.js` + the block «the face» in `m3d.css`, live for everybody since Dec 25, 2026 by the owner's word (15:17 UTC). `localStorage ek_m3u = '0'` brings the old face back for tests only.
  Two more pictures, `assets/pro/m3t.js`, live by the owner's word of Dec 25, 2026 (16:36 UTC): `fan` lays every closed trade of Kurdistani Mokri Strategy over the others from one entry (one entry = one trade; TradingView counts each
  partial exit, so 303 here is 551 there), `plan` stands the reader's ODM plan in front of the price with the walls and shared levels on its way. `tests/m3t_live.mjs OUT TF [COIN]` counts the trades a second time.
  2026-12-26 (owner: «قیمت اصلا دیده نمیشه», «این لایه ها چندتاشون کار نمیکنند», «باید بتونم بزرگ نمایی و کوچک نمایی کنم», «توضیح نداره»): **no layer may ever hide a candle**. Price meshes go through `K.onTop` and are drawn last;
  `tests/m3c_clear.mjs` counts the candle pixels a layer hides and must give 0. Every layer is a row of `LDEF`/`LOPT` in `m3d.js` (size, opacity, least amount, place, colours, kept in `ek_m3d.ly`) with its switch and settings in `m3u.js`;
  a layer that has nothing to show says why (`why(k)`), it is never dead: `tests/m3l_live.mjs` presses every switch and setting with the mouse. `assets/pro/m3z.js` is the zoom (to the pointer, a frame, the axes, a step back).
  A switch of the 3D menu moves at the touch and the picture follows; the panel is never rewritten between press and release. Kept settings, reset and taps: `tests/m3l_keep.mjs`; the view inside Entekhab TV: `tests/m3l_tv.mjs`.
  `assets/pro/m3p.js` (loaded when asked for): the views «One price» and «Hours of the day» and the layer `flow` (bought minus sold, in a room of its own over the chart). Only counts of what happened, with the chance level said on the card; the counting is tested by `tests/test_m3p.mjs`.
  Every view names its coin, what is counted and what each line means on the screen itself; in `fan` one trade can be pointed at or held, and opened on the flat chart.
- 2026-12-25 · Trend Life («جان روند») in the 3D view, `assets/pro/m3j.js` (loaded by `m3d.js` when the style is picked; version `P.M3D_V`), asked for by the owner («جان روند رو سه‌بعدی کن»). It has no rules
  of its own: every number, colour and price comes from the 2D chart type (`P.LifeView`, `TrendLife`), so change the rule only there. Depth of the leaf at the close = how clear the chance is; the floor rows are this
  timeframe and the bigger ones. Candles stay the default. `tests/m3j_live.mjs OUT TF [LANG] [COIN] [THEME]` compares every candle with the flat chart; it must say 0 mismatches.
- 2026-12-24 · The 3D view of /market/ gets a second part, `assets/pro/m3x.js` (loaded with `m3d.js`, one version: `P.M3D_V` in `app.js`), asked for by the owner («میخوام اندیکاتور مکری استراتژی هم روش اجرا بشه»):
  **Kurdistani Mokri Strategy in 3D.** The scene is the very object the 2D chart got from the engine (`P.ind.OURS.sceneOf`), drawn by `pine.js`' own functions (`P.Pine.kit`), only projected. Nothing of the script is
  read, asked for or kept. "Trade corridors" are the 3D view's own layer (floor at the entry price, depth = result, 5 % = full depth) and can be switched off alone. Only 15m, 1h, 4h, 1d. While the strategy
  is on the look is plain candles and a column is never longer than a candle of the chart (`focus`, `lodCheck`); switching it off brings the old look back.
  **Cut and ruler** (`C`, `M`, arrows, Enter, Esc): the exact numbers of one candle, snapped to O/H/L/C, and the distance between two points as on the 2D chart.
  **Warp and Weft («تار و پود») in 3D**, `assets/pro/m3w.js` + the engine `assets/pro/tarpod.js` (shared with the 2D chart, owned by its own task), fetched only when picked: the thread runs at its true times, bought
  rows come towards the reader, sold ones go away, and a candle opens as you zoom (`TarPod.LOD`). Needs the finer candles (`M.fp`), so candles stand in elsewhere. Candles stay the default.
  **Two more views** (`m3m.js`, fetched when opened, `MFILE`; `MODES`/`inMode()` in `m3d.js`): *timeframe floors* (15m, 1h, 4h, 1D on one price axis; a level = at least two turns of eleven-candle extremes within a
  quarter of that timeframe's ATR(14); shared = levels within half an ATR(14) of 1h) and *similar days* (the last 24 hourly closes against every past day at the same hour, about 320 days, in the usual move of their own
  time; the nearest 8, their next 24 hours counted beside the count of all days). Sums tested in `tests/test_m3m.mjs`.
  *Vanishing walls* (`m3v.js`, key 9; similar days is 0): Binance spot's public book (`depth` 5000 + `@depth@1000ms`) in the reader's browser while the view is open. An order counts from $1M on Bitcoin, $500K Ether, $100K others
  (halved, down to a tenth, until six stand within 2 %). Its end is *met* (it was the best bid or ask) or *vanished* (never was); the same size at another price within 3 s is *moved*; under 5 s is no wall. Seen ones stay a day in
  localStorage `ek_m3walls`. The words must keep saying: a sign, not proof.
  `server/walls` (installer `server/walls.sh`, service `entekhab-walls` on Contabo, walls.<server>.sslip.io) keeps the last day for BTC, ETH and SOL by the very same class `Book` out of `m3v.js`; without it the view starts from now. The page gets the newest 400 one by one and the day in numbers (`day`), and draws the 40 biggest that vanished. A new host for the page goes into `CSP` of `scripts/chrome.py`: the build writes it over the one in market/index.html. Check on the live site: `tests/m3v_live.mjs OUT COIN LANG`.
  Real-data check of all of this: push a commit with `tests/m3d_live.mjs` and a workflow to the branch `check-3d`; pictures and numbers come back on `shots-3d` (first run Dec 24: trades equal to the 2D chart on 15m, 1h, 4h, 1D).
- Sitemap (owner, 2026-12-25: the menu and the site's changes must not break it, nor it them): nothing is kept by hand.
  `scripts/sitemap_all.py` lists every indexable page that `sitemap-langs.xml` and the encyclopedia's own sitemap do not have;
  `scripts/sitemap_check.py` (both deploy workflows, only warns) compares menu, pages, sitemaps, canonical, hreflang both ways and the
  Search Console ownership file `googleaad3c5472542e14e.html` (one line, no script may be added to it: `i18n_ar.walk_all`).
  Tests: `python3 tests/test_sitemap_check.py`, `python3 tests/test_lang_body.py`.
- No list, price or chart of /market/ goes empty, and no broken data file is published (owner, 2026-12-25). In the browser,
  `assets/pro/keep.js`: each row's own source, then the same pair on OKX, Bybit or Gate, then the last real price with its age
  (`P.pxAge`); a chart whose sources all fail shows its last candles from this browser (IndexedDB `ek-bars`) with their time;
  `getJSON` in `data.js` asks a broken site file again and then uses its last good copy (cache `ek-v1-keep`). A new kind of
  market needs a branch in `P.tickers.watch` and, if the site stores it, a line in `scripts/last_prices.py` (`data/last.json`, made
  at every build, not committed). On the server side, `scripts/data_keep.py`: `--commit` before every data commit, `--publish` before
  every upload; what it put back is in `data/keep.json`, and `scripts/health.py` reports it with the age of each market group.
  Forex, gold and silver have their own hourly job, `forex.yml`, asked for by `update.yml`. Tests: `python3 tests/test_data_keep.py`,
  `python3 tests/test_last_prices.py`, and `tests/pro_keep.js` (sources cut, slow, empty, half, old) in CI on a `keep-*` branch.
- **Kurdistani Mokri Strategy speaks Kurdish** (owner, 2026-12-26: «در انتخاب اندیکاتور مکری استراتژی باید به زبان کوردی هم داشته باشند»): `assets/pro/mokri.js` says the finished picture's words
  (tables, labels, their explanations, the settings window) in Sorani, Kurmanji and the strategy's own English, chosen in its first setting; Kurdish pages start in Kurdish. Only words: no number, line or
  trade changes and the engine is not asked again (`ours.js` `sceneOf` takes `in_0` out first). A new sentence of the script needs a line in `W`, numbers written as `#`; `P.Mokri.missed()` lists what has
  none. Test: `node tests/test_mokri.js`.
- **The dashboard of Kurdistani Mokri Strategy** (owner, 2026-12-26: «داشبورد را با زیباترین UI UX فوق حرفه ای مزین کن»): `assets/pro/mokridash.js` + `mokridash.css` read the finished tables of the picture and show the
  same words, figures and explanations in a column beside the chart (folded: one line under it; phone: half and half), so nothing lies on the candles. No figure is worked out there; an unknown row is shown as it
  stands. `pine.js` `placeTables` and `m3x.js` `tables()` ask `P.MDash` first. Test: `node tests/test_mokridash.js`. Don't use the class `nx` inside it: `nx.css` gives it a full screen's height.
- **«ارزش بازار» (Market cap)** in the Tools menu of /market/ (owner, 2026-12-26: «اسمش رو به این تغییر بده ارزش بازار … اسامی کوین ها رو وقتی ماوس روشن هست نشان بده»): the window that was called Market heatmap,
  `heat()` in `assets/pro/xtools.js`; the page /heatmap/ keeps its own name. The coin under the pointer is framed and a box beside the pointer names it (symbol, name, change, price, market value, 24h volume); on a
  touch screen the first tap names the coin and the second opens its chart; Tab does the same from the keyboard. The box and the line under the map are made once and only their words change, and the window has no blur behind
  it, so it stays smooth on a slow laptop (four times slower processor: 83 ms a frame before, 17 after). A number with its unit is always one left-to-right piece (`num()`), never plain text inside a Persian sentence.
