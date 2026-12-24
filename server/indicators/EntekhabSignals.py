# Author: Omid Dabbaghchi Mokri
# EntekhabSignals: the Entekhab trade bot («انتخاب») trading on Omid's own indicators.
#
# The indicators run on this server (the indicator runner); this strategy only reads their finished buy / sell / exit
# marks from the runner's read-only API. It never sees any indicator code.
#
# Settings (in the bot's .env):
#   ENTEKHAB_SIG_API   where the marks are read (default: the runner's own HTTPS address, set by the installer)
#   ENTEKHAB_SIG_TF    the indicators' timeframe (default 1h); the bot's own candles may be shorter
#   ENTEKHAB_SIG_IDS   which indicators count, comma-separated ids; empty = all of them
#   ENTEKHAB_SIG_MIN   how many indicators must agree on the same closed candle to buy or to sell (default 2)
#   ENTEKHAB_SIG_FRESH how many minutes after its candle closed a signal may still be acted on (default 20)
#
# A mark reaches the API a minute or more after its candle closed, because the runner works it out first. Freqtrade acts
# on the newest candle only, so a mark pinned to the candle that had just closed was nearly always missed. A signal is
# now given to the newest candle the moment it is first seen, once, and only while it is still fresh. Older marks keep
# their own candle, so the past on a chart stays as it was.
# Two indicators whose marks are all the same (a copy of one script) count as one.
#
# The bot keeps paper trading (dry_run) until Omid himself turns real trading on.
import json
import os
import time
import urllib.request

import pandas as pd
from pandas import DataFrame

from freqtrade.strategy import IStrategy

API = os.environ.get("ENTEKHAB_SIG_API", "http://entekhab-indicators:8080/v1").rstrip("/")
SIG_TF = os.environ.get("ENTEKHAB_SIG_TF", "1h")
IDS = {x.strip() for x in os.environ.get("ENTEKHAB_SIG_IDS", "").split(",") if x.strip()}
MIN_AGREE = max(1, int(os.environ.get("ENTEKHAB_SIG_MIN", "2") or 2))
FRESH = max(1, int(os.environ.get("ENTEKHAB_SIG_FRESH", "20") or 20)) * 60
SEC = {"1m": 60, "3m": 180, "5m": 300, "15m": 900, "30m": 1800, "45m": 2700, "1h": 3600, "2h": 7200, "3h": 10800,
       "4h": 14400, "6h": 21600, "8h": 28800, "12h": 43200, "1d": 86400, "3d": 259200, "1w": 604800, "1M": 2592000}


class EntekhabSignals(IStrategy):
    INTERFACE_VERSION = 3
    timeframe = "5m"
    can_short = False
    minimal_roi = {"0": 10}          # exits come from the indicators' own sell / exit marks
    stoploss = -0.10
    process_only_new_candles = True
    startup_candle_count = 0

    _cache = {}
    _given = {}      # {(market, time the mark was known, side): open time of the candle that got the signal}

    def _marks(self, base: str):
        """The indicators' marks for one market: {time the mark was known: (buys, sells)}."""
        now = time.time()
        hit = self._cache.get(base)
        if hit and now - hit[0] < 60:
            return hit[1]
        out = {}
        try:
            url = f"{API}/sig?s={base}&tf={SIG_TF}"
            with urllib.request.urlopen(urllib.request.Request(url, headers={"accept": "application/json"}), timeout=10) as r:
                j = json.loads(r.read().decode("utf-8"))
            step = SEC.get(SIG_TF, 3600)
            seen = set()
            for ind_id, v in sorted((j.get("ind") or {}).items()):
                if IDS and ind_id not in IDS:
                    continue
                same = tuple((int(m[0]), m[1]) for m in v.get("s") or [])
                if not same or (len(same) >= 3 and same in seen):   # nothing to say, or a copy of one already counted
                    continue
                seen.add(same)
                for t, side, _price in v.get("s") or []:
                    known = int(t) + step                       # a mark is known when its candle closes
                    b, s = out.get(known, (set(), set()))
                    (b if side == "b" else s).add(ind_id)
                    out[known] = (b, s)
        except Exception:
            out = hit[1] if hit else {}
        self._cache[base] = (now, out)
        return out

    def populate_indicators(self, dataframe: DataFrame, metadata: dict) -> DataFrame:
        pair = metadata.get("pair", "")
        base, _, quote = pair.partition("/")
        quote = quote.split(":")[0]
        dataframe["ent_buy"] = 0
        dataframe["ent_sell"] = 0
        if quote != "USDT" or not base:
            return dataframe
        marks = self._marks(base)
        if not marks:
            return dataframe
        step = SEC.get(self.timeframe, 300)
        opened = [int(pd.Timestamp(d).timestamp()) for d in dataframe["date"]]
        if not opened:
            return dataframe
        row = {o: i for i, o in enumerate(opened)}
        buys, sells = [0] * len(opened), [0] * len(opened)
        now = opened[-1] + step                          # the newest candle has just closed
        last_buy = max([k for k in marks if k <= now and len(marks[k][0]) >= MIN_AGREE and not marks[k][1]] or [0])
        for k in sorted(marks):
            if k > now or k <= opened[0]:
                continue
            nb, ns = len(marks[k][0]), len(marks[k][1])
            own = opened[0] + ((k - opened[0] - 1) // step) * step   # the candle that was open when the mark's candle closed
            for side, n, against, col in (("b", nb, ns, buys), ("s", ns, 0, sells)):
                if n < MIN_AGREE or (side == "b" and against):
                    continue
                key = (base, k, side)
                if key not in self._given:
                    # an exit that arrives late still closes the trade, unless a newer buy came after it
                    fresh = FRESH if side == "b" else (max(FRESH, 4 * SEC.get(SIG_TF, 3600)) if k > last_buy else FRESH)
                    self._given[key] = opened[-1] if now - k < fresh else own
                i = row.get(self._given[key])
                if i is not None:
                    col[i] = max(col[i], n)
        if len(self._given) > 20000:
            old = now - 7 * 86400
            for key in [q for q in self._given if q[1] < old]:
                del self._given[key]
        dataframe["ent_buy"] = buys
        dataframe["ent_sell"] = sells
        return dataframe

    def populate_entry_trend(self, dataframe: DataFrame, metadata: dict) -> DataFrame:
        dataframe.loc[(dataframe["ent_buy"] >= MIN_AGREE) & (dataframe["ent_sell"] == 0), ["enter_long", "enter_tag"]] = (1, "entekhab")
        return dataframe

    def populate_exit_trend(self, dataframe: DataFrame, metadata: dict) -> DataFrame:
        dataframe.loc[dataframe["ent_sell"] >= MIN_AGREE, ["exit_long", "exit_tag"]] = (1, "entekhab")
        return dataframe
