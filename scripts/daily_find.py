"""
نکته‌ی روز برای اینستاگرام — one finding a day from the site's own tools for instagram.com/coin_kurd.
Author: Omid Dabbaghchi Mokri.

Three 1080×1350 pictures and one Persian text: the first asks, the second answers with a chart, the third says what it
means and where the tool is. Never a price list. Each finder below reads one tool's own data file, counts, and either
returns its finding or refuses (Skip): old data, too few cases, two halves of the data that disagree, or nothing worth
telling. When every finder refuses, nothing is posted that day.

make(now, seen) → pictures, text, memo. «seen» is the list of memos of the days before ({"id", "day"}): the finder that has rested
longest goes first, and none comes back before its rest is over. It posts nothing itself; bot_instagram.py calls it once a day.
Look without posting:  python scripts/daily_find.py OUT_DIR [finder]
"""
import json
import logging
import os
import re
import sys
from datetime import date, datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import album as A  # noqa: E402
import report_deck as K  # noqa: E402

log = logging.getLogger("find")
n, whole, gday, cell = K.n, K.whole, K.gday, K.cell
INK, GOLD, ICE, GREEN, RED = K.INK, K.GOLD, K.ICE, K.GREEN, K.RED
FOOT = "آموزشیه، پیشنهاد خرید یا فروش نیست."


class Skip(RuntimeError):
    """this finder has nothing to tell today"""


def need(ok, why):
    if not ok:
        raise Skip(why)


def load(name, now, hours, key="updated_at"):
    d = A.site(name) or {}
    at = A.parse_dt(d.get(key)) if d.get(key) else None
    need(at and timedelta(hours=-1) < now - at < timedelta(hours=hours), f"{name}: old or missing")
    return d


def ago(days):
    """so many days in words people use"""
    return {30: "یک ماه", 60: "دو ماه", 90: "سه ماه"}.get(days) or f"{n(round(days / 30.4))} ماه"


def went(v):
    """a move in words, for a sentence"""
    return whole(v) + (" بالا رفت" if v > 0 else " افتاد")


def signed(v):
    return ("+" if v > 0 else "") + ("−" if v < 0 else "") + whole(v)


def shown(v):
    """the figure as the picture shows it"""
    return round(v) if abs(v) >= 9.95 else round(v, 1)


def adds_up(usd_price, rate, toman_price):
    """do the three percentages on the picture fit, multiplied by hand as they stand there? A rounding apart, no more"""
    return abs(((1 + shown(usd_price) / 100) * (1 + shown(rate) / 100) - 1) * 100 - shown(toman_price)) <= 1.2


# ------------------------------------------------------------------ the finders
def toman(now, days):
    """what 100 million toman of some days ago is worth now, in tether, gold, the coin and Bitcoin (tool: /opportunity/).
    Bitcoin in toman is its dollar price times the Iranian tether, as in the tool; so tether, not the banknote dollar, stands
    beside it, and a reader who multiplies the figures on the picture gets the same answer (adds_up)"""
    d = load("opportunity", now, 14)
    D, T, U = d["days"], d["toman"], d["usd"]
    need(D[-1] >= (now - timedelta(days=1)).strftime("%Y-%m-%d"), "opportunity: last day")
    start = (date.fromisoformat(D[-1]) - timedelta(days=days)).isoformat() if days else D[0]
    need(start in D and (days or len(D) > 100), "opportunity: no such day")
    i = D.index(start)
    span = (date.fromisoformat(D[-1]) - date.fromisoformat(start)).days
    r = {"تتر": T["USDT"][-1] / T["USDT"][i], "طلای ۱۸": T["GOLD18"][-1] / T["GOLD18"][i], "سکه": T["COIN"][-1] / T["COIN"][i],
         "بیت‌کوین": U["BTC"][-1] / U["BTC"][i] * T["USDT"][-1] / T["USDT"][i]}
    need(all(.2 < v < 8 for v in r.values()), "opportunity: impossible figure")
    q = sorted(r.items(), key=lambda a: -a[1])
    need(q[0][1] - q[-1][1] >= .08 and q[0][1] - q[1][1] >= .015, "opportunity: no winner")
    val = lambda v: n(round(v * 100))
    best, bv = q[0]
    btc_usd, btc_t, usd = U["BTC"][-1] / U["BTC"][i] - 1, r["بیت‌کوین"] - 1, r["تتر"] - 1
    need(abs(T["USD"][-1] / T["USD"][i] / r["تتر"] - 1) < .08, "opportunity: tether and the free dollar tell two stories")
    need(adds_up(btc_usd * 100, usd * 100, btc_t * 100), "opportunity: the figures shown do not fit each other")
    rows = [[k, round(v * 100, 1), "green" if k == best else "red" if v < 1 else "gold", val(v), signed((v - 1) * 100), K.tone(v - 1)] for k, v in q]
    note = f"همون بیت‌کوین به دلار {whole(btc_usd * 100)} {'رفته بالا' if btc_usd > 0 else 'اومده پایین'}." if abs(btc_usd - btc_t) >= .03 else ""
    say = []
    if btc_usd < 0 and btc_t > btc_usd + .05 and usd > .03:
        say.append(f"بیت‌کوین به دلار {whole(btc_usd * 100)} ریخت، ولی به تومن {'فقط ' + whole(btc_t * 100) if btc_t < -.005 else 'نریخت'}؛ چون خود تتر {whole(usd * 100)} گرون شد.")
    elif btc_t > 0 and usd > .03:
        say.append(f"از سود تومنی بیت‌کوین یه تیکه‌ش مال گرون شدن تتره: تتر تنها {whole(usd * 100)} بالا رفت.")
    else:
        say.append(f"توی این {ago(span)} تتر {went(usd * 100)} و بیت‌کوین به تومن {went(btc_t * 100)}.")
    gap = round(q[0][1] * 100) - round(q[-1][1] * 100)
    say.append(f"فاصله‌ی بهترین و بدترین انتخاب: {n(gap)} میلیون تومن روی هر ۱۰۰ میلیون.")
    say.append("برنده هر دوره عوض میشه. قبل از مقایسه، بازه‌ی خودت رو بذار، نه بازه‌ی بقیه رو.")
    return dict(
        id=f"toman-{days or 'all'}", tool="هزینه فرصت تومان", url="/opportunity/",
        p1=dict(kind="race", hide=1, a="۱۰۰ میلیون تومن،", b=f"{ago(span)} پیش.", cb=GOLD, rows=[[k, 1, "gold"] for k in r],
                note="یکی از این چهارتا بیشتر از همه نگهش داشت.", note2="کدومش؟ حدس بزن، بعد ورق بزن."),
        p2=dict(kind="race", a=f"{best} جلو زد:", b=f"شد {n(round(bv * 100))} میلیون.", cb=GREEN if bv > 1 else RED, rows=rows, line=100, lab="۱۰۰", note=note,
                note2=f"از {gday(start)} تا {gday(D[-1])}، قیمت بازار آزاد ایران. کارمزد حساب نشده."),
        p3=dict(a="یعنی چی؟", b="تومن رو هم ببین.", rows=say, ask=["پول خودت توی کدومش بود؟", "بازه و مبلغ خودت رو توی همین ابزار بزن."]),
        text=f"""اگه {ago(span)} پیش ۱۰۰ میلیون تومن داشتی و باهاش {best} می‌خریدی، الان چقدر بود؟

{chr(10).join(f"{k}: {n(round(v * 100))} میلیون" for k, v in q)}

{say[0]}

پول خودت توی کدومش بود؟

بازه و مبلغ خودت رو اینجا بزن: entekhab.net/opportunity

{gday(start)} تا {gday(D[-1])}، قیمت بازار آزاد ایران، بدون کارمزد.""", tags="#بیت_کوین #تتر #طلا #سکه")


def twins(now):
    """the ten days of the past most like today and what came after them (tool: /lab/)"""
    d = A.site("lab") or {}
    m = d.get("memory") or {}
    at = A.parse_dt((d.get("at") or {}).get("memory"))
    need(at and now - at < timedelta(hours=14), "lab: old")
    L, T = m.get("analogs") or [], m.get("today") or {}
    need(len(L) == 10 and all(len(a["path"]) == 31 for a in L) and m.get("history_days", 0) > 2000, "lab: too few days")
    need(T.get("date", "") >= (now - timedelta(days=1)).strftime("%Y-%m-%d"), "lab: not today")
    k = A.klines("BTC", "1d", 31)
    need(len(k) == 31 and timedelta(0) <= now - datetime.fromtimestamp(k[-1]["t"] / 1000, timezone.utc) < timedelta(hours=25), "no candles of today")
    past = [c["c"] / k[-1]["c"] * 100 for c in k]
    up = sum(a["f30"] > 0 for a in L)
    best, worst = max(a["f30"] for a in L), min(a["f30"] for a in L)
    dips = [min(a["path"]) - 100 for a in L if a["f30"] > 0]
    years = round(m["history_days"] / 365.25)
    split = 4 <= up <= 6
    b = "نصف نصف." if up == 5 else f"{n(up)} تا رفت بالا."
    near = sorted(L, key=lambda a: a["dist"])[0]["date"]
    say = [f"شبیه‌ترین روز به امروز {gday(near)} {n(int(near[:4])).replace('٬', '')} بود. همون یکی رو نشون بدی یه داستان داری، هر ده تا رو نشون بدی یه داستان دیگه."]
    if dips and min(dips) <= -3:
        say.append(f"حتی بین اون‌هایی که آخرش بالا رفتن، یکی وسط راه {whole(min(dips))} افتاد.")
    say.append("«تاریخ میگه حتمی میره بالا» از این ده روز درنمیاد.".replace("حتمی ", "") if split else "ده تا نمونه کمه؛ این یه نشونه‌ست، نه یه قول.")
    return dict(
        id="twins", tool="حافظه‌ی بازار", url="/lab/",
        p1=dict(kind="fan", hide=1, a="بیت‌کوین امروز", b="شبیه کدوم روزهاست؟", cb=ICE, past=past, note=f"ده روزِ {n(years)} سال گذشته که بیشترین شباهت رو به امروز دارن.", note2="۳۰ روز بعدش چی شد؟ ورق بزن."),
        p2=dict(kind="fan", a="ده روزِ شبیه امروز،", b=b, cb=GOLD if split else GREEN if up > 6 else RED, past=past, paths=[[a["path"], a["f30"] > 0] for a in L],
                note="هر خط، ۳۰ روزِ بعد از یکی از اون روزهاست.",
                cells=[cell("بهترینش", signed(best), K.tone(best)), cell("وسطش", signed(m["stats"]["med30"]) if abs(m["stats"]["med30"]) >= .5 else "صفر"), cell("بدترینش", signed(worst), K.tone(worst))]),
        p3=dict(a="یعنی چی؟", b="یه نمودار شبیه کافی نیست.", sb=70, rows=say, ask=["تو به شباهت نمودارها اعتماد می‌کنی؟", "هر روز، ده روزِ شبیهش رو ببین."]),
        text=f"""دیدی یکی نمودار امروز رو می‌ذاره کنار یه روز قدیمی و میگه «ببین، همونه»؟

همه‌ی {n(years)} سال گذشته رو گشتیم و ده روزی رو که بیشترین شباهت رو به امروز دارن درآوردیم. ۳۰ روز بعدش {n(up)} تا بالاتر بود و {n(10 - up)} تا پایین‌تر. بهترینش {went(best)} و بدترینش {went(worst)}.

تو به شباهت نمودارها اعتماد می‌کنی؟

ده روزِ شبیه هر روز: entekhab.net/lab، بخش حافظه‌ی بازار.

داده: کندل روزانه‌ی بایننس از {n(int(m['since'][:4])).replace('٬', '')}.""", tags="#بیت_کوین #تحلیل_تکنیکال #نمودار")


# the scanner's patterns: what is asked, the name in a sentence, does it promise a rise?, what the pattern is
SIGNS = {
    "breakout_up": ("قیمت سقف رو شکست.", "شکست سقف", True, "بسته شدن بالای سقف ۴۸ ساعت آخر"),
    "breakdown": ("قیمت کف رو شکست.", "شکست کف", False, "بسته شدن زیر کف ۴۸ ساعت آخر"),
    "rsi_overbought": ("RSI رفت بالای ۷۰.", "RSI بالای ۷۰", False, "RSI ساعتی بالای ۷۰"),
    "ema_golden_cross": ("کراس طلایی زد.", "کراس طلایی", True, "میانگین ۲۰ ساعته از ۵۰ ساعته رد شد بالا"),
    "ema_death_cross": ("کراس مرگ زد.", "کراس مرگ", False, "میانگین ۲۰ ساعته از ۵۰ ساعته رد شد پایین"),
    "bull_divergence": ("واگرایی مثبت دیدی.", "واگرایی مثبت", True, "قیمت کف پایین‌تر، RSI کف بالاتر"),
    "bear_divergence": ("واگرایی منفی دیدی.", "واگرایی منفی", False, "قیمت سقف بالاتر، RSI سقف پایین‌تر"),
}


def drift(since):
    """Bitcoin's own move since that day, in percent"""
    d = A.site("opportunity") or {}
    D, P = d.get("days") or [], (d.get("usd") or {}).get("BTC") or []
    need(since in D and len(D) == len(P), "no price of Bitcoin for that day")
    return (P[-1] / P[D.index(since)] - 1) * 100


def sign(now, key):
    """how often one of the scanner's patterns kept its promise three days later (tool: /truth/)"""
    d = load("scanstats", now, 14)
    s, halves = d["stats"].get(key) or {}, [d["stats"].get(f"{key}|{h}") or {} for h in ("bt", "live")]
    need((s.get("n72") or 0) >= 300 and all((h.get("n72") or 0) >= 100 for h in halves), f"{key}: too few cases")
    w, avg = s["win72"], s["avg72"]
    good = w >= 57 and all(h["win72"] > 50 for h in halves) and avg > 0
    poor = w <= 43 and all(h["win72"] < 50 for h in halves) and avg < 0
    need(good or poor, f"{key}: the two halves of the data do not agree, or no side wins")
    ask, name, rise, what = SIGNS[key]
    did = "بالاتر" if rise else "پایین‌تر"
    since = d["since"][:10]
    move = avg if rise else -avg                          # the coin's own mean move
    say = [f"«{name}» یعنی {what}.", f"سه روز بعد، قیمت {n(w)} بار از ۱۰۰ بار {did} بود و به طور میانگین {went(move)}."]
    trend = drift(since)                                  # did the whole market lean the same way in that time?
    if abs(trend) >= 5 and (trend < 0) == (move < 0):
        lean = f"توی این مدت خود بیت‌کوین هم {went(trend)}؛ یه بخش این آمار مال جهت کل بازاره."
    else:
        lean = "جهت کل بازار این رو توضیح نمیده: خود بیت‌کوین توی این مدت " + (went(trend) + "." if abs(trend) >= 1 else "تقریباً جابه‌جا نشد.")
    end = "تنهایی دلیل ورود نیست؛ بیشترِ وقت‌ها برعکسش شده." if poor else "بهتر از شیر یا خط بوده، ولی خیلی وقت‌ها هم نشده."
    say += [lean, end]
    return dict(
        id=key, tool="آزمایشگاه حقیقت سیگنال‌ها", url="/truth/",
        p1=dict(kind="dots", hide=1, a=ask, b="میره بالا؟" if rise else "میریزه؟", cb=GOLD, col=GOLD, note="همه میگن آره. ما شمردیم.", note2="از هر ۱۰۰ بار، چند بار شد؟ حدس بزن، بعد ورق بزن."),
        p2=dict(kind="dots", a="از هر ۱۰۰ بار،", b=("فقط " if w < 40 else "") + f"{n(w)} بار شد.", cb=RED if poor else GREEN, col=RED if poor else GREEN, on=w,
                note=f"سه روز بعد از «{name}»، قیمت {did} بود.",
                cells=[cell("شمرده شده", n(s["n72"]), INK, "بار، همه‌ی ارزها"), cell("یک روز بعد", n(s["win24"]) + "٪", INK, "همون سمت رفت"), cell("از کِی", gday(since), INK, "کندل ۱ ساعته")]),
        p3=dict(a="یعنی چی؟", b="اسمش مهم نیست، آمارش مهمه.", sb=66, rows=say, ask=[f"تو با «{name}» معامله می‌کنی؟", "آمار زنده‌ی هر الگو، هر روز تازه میشه."]),
        text=f"""«{name}» رو همه جا میگن. سه روز بعدش چی شد؟

از {gday(since)} تا الان {n(s['n72'])} بار شمردیم: از هر ۱۰۰ بار، {n(w)} بار قیمت {did} بود. قیمت به طور میانگین {went(move)}.

{end} {lean}

تو با «{name}» معامله می‌کنی؟ نتیجه‌ت رو بنویس.

آمار زنده‌ی همه‌ی الگوها: entekhab.net/truth

اسکنر ۱ ساعته‌ی سایت، بدون کارمزد. گذشته قول آینده نیست.""", tags="#تحلیل_تکنیکال #ارز_دیجیتال #آموزش_ترید")


def burst(now):
    """a coin's volume explodes: higher or lower a week later? (tool: /anomalies/)"""
    d = load("anomaly", now, 30)
    v, base = d["backtest"]["vol"]["7d"], d["backtest"]["base"]["7d"]
    need(v["n"] >= 300 and base["n"] >= 3000, "anomaly: too few cases")
    w, today = round(v["up"]), d["counts"]["vol"]
    need(w <= 42 and v["up"] < base["up"] - 2 and v["mean"] < 0, "anomaly: nothing to tell")
    say = [f"از {n(v['n'])} انفجار حجم، هفت روز بعد فقط {n(w)} تا از هر ۱۰۰ تا بالاتر بود. روزهای معمولی: {n(round(base['up']))} تا.",
           f"قیمت توی اون هفته به طور میانگین {went(v['mean'])}.", "حجم زیاد یعنی توجه زیاد. نمیگه پول داره میاد تو یا میره بیرون."]
    return dict(
        id="burst", tool="شکارچی ناهنجاری", url="/anomalies/",
        p1=dict(kind="dots", hide=1, a="حجم یه ارز یهو ترکید.", b="تازه شروعشه؟", cb=GOLD, col=GOLD, note="همون لحظه‌ای که همه میگن «جا نمونی».", note2="از هر ۱۰۰ بار، یه هفته بعد چندتاش بالاتر بود؟ ورق بزن."),
        p2=dict(kind="dots", a="یه هفته بعد،", b=f"فقط {n(w)} تا بالاتر.", cb=RED, col=RED, on=w, note="از هر ۱۰۰ باری که حجم یه ارز یهو منفجر شد.",
                cells=[cell("شمرده شده", n(v["n"]), INK, f"بار، {n(d['coins'])} ارز"), cell("میانگین هفته", signed(v["mean"]), K.tone(v["mean"])), cell("همین دیروز", f"{n(today)} ارز" if today else "هیچی", GOLD, "حجمش ترکید" if today else "")]),
        p3=dict(a="یعنی چی؟", b="دیر رسیدی، نه زود.", rows=say, ask=["آخرین بار کِی دنبال حجم دویدی؟", "ارزهای غیرعادی هر روز رو ببین."]),
        text=f"""حجم یه ارز یهو چند برابر میشه و همه میگن «جا نمونی». یه هفته بعدش چی شد؟

{n(v['n'])} بار شمردیم، روی {n(d['coins'])} ارز. از هر ۱۰۰ بار فقط {n(w)} بار بالاتر بود و قیمت به طور میانگین {went(v['mean'])}. توی روزهای معمولی این عدد {n(round(base['up']))} از ۱۰۰ بود.

حجم زیاد یعنی توجه زیاد، نه لزوماً پول تازه.

آخرین بار کِی دنبال حجم دویدی؟

ارزهای غیرعادی هر روز: entekhab.net/anomalies

کندل روزانه‌ی بایننس از {gday(d['bt_from'])} {n(int(d['bt_from'][:4])).replace('٬', '')}. گذشته قول آینده نیست.""", tags="#ارز_دیجیتال #حجم_معاملات #آموزش_ترید")


def race(now):
    """how many of the big coins did better than Bitcoin in 90 days, and how many of those really rose (tool: /charts/)"""
    d = load("altseason", now, 30)
    C = d["coins"]
    N, beat, rose, btc = d["n"], [c for c in C if c["beat"]], [c for c in C if c["r90"] > 1], d["btc_r90"]
    need(N == len(C) >= 40 and len(beat) == d["beat"] and d["date"] >= (now - timedelta(days=2)).strftime("%Y-%m-%d"), "altseason: does not add up")
    need(all(abs(c["r90"]) >= .3 for c in C), "altseason: a coin that does not move, perhaps a stablecoin")
    k = len(beat)
    need(k / N <= .4 or k / N >= .6, "altseason: undecided")
    order = sorted(C, key=lambda c: -c["r90"])
    show = [["BN LIFE" if c["coin"] == "币安人生" else c["coin"] if re.fullmatch(r"[A-Z0-9]{1,8}", c["coin"]) else "", c["beat"], c["r90"] > 1] for c in order]
    few = k / N <= .4
    say = [f"بیت‌کوین خودش توی این ۹۰ روز {went(btc)}."]
    if btc < 0 and len(rose) < k:
        say.append(f"«بهتر از بیت‌کوین» یعنی کمتر ریختن: از این {n(k)} تا فقط {n(len(rose))} تا واقعاً سود داد." if rose else f"«بهتر از بیت‌کوین» یعنی کمتر ریختن: هیچ‌کدوم از این {n(k)} تا سود نداد.")
    else:
        say.append(f"از همه‌ی {n(N)} تا، {n(len(rose))} تا توی این مدت بالا رفتن.")
    say.append("آلت‌سیزن رو وقتی میگن که سه‌چهارمشون جلو بزنن. الان " + n(d["value"]) + " از ۱۰۰ هستیم.")
    return dict(
        id="altseason", tool="رصدخانه‌ی بازار", url="/charts/",
        p1=dict(kind="coins", hide=1, a="چندتاشون از بیت‌کوین", b="جلو زدن؟", cb=GOLD, coins=show, note=f"{n(N)} ارز بزرگ، ۹۰ روز گذشته. حدس بزن، بعد ورق بزن."),
        p2=dict(kind="coins", a=f"از {n(N)} ارز بزرگ،", b=("فقط " if few else "") + f"{n(k)} تا.", cb=GOLD if few else GREEN, coins=show, note="روشن‌ها جلو زدن. سبزها واقعاً سود هم دادن.",
                cells=[cell("بیت‌کوین، ۹۰ روز", signed(btc), K.tone(btc)), cell("جلو زدن", f"{n(k)} از {n(N)}", GOLD), cell("سود دادن", f"{n(len(rose))} تا", GREEN if rose else RED)]),
        p3=dict(a="یعنی چی؟", b="جلو زدن با سود فرق داره.", sb=74, rows=say, ask=["تو توی این ۹۰ روز آلت داشتی یا بیت‌کوین؟", "شاخص آلت‌سیزن هر روز تازه میشه."]),
        text=f"""میگن «آلت‌کوین بیشتر سود میده». توی ۹۰ روز گذشته چندتاشون از بیت‌کوین جلو زدن؟

از {n(N)} ارز بزرگ، {n(k)} تا. {say[1]}

بیت‌کوین خودش {went(btc)}.

تو توی این مدت آلت داشتی یا بیت‌کوین؟

شاخص آلت‌سیزن: entekhab.net/charts

قیمت‌های بسته‌ی روزانه تا {gday(d['date'])}، بدون استیبل‌کوین‌ها.""", tags="#آلت_کوین #بیت_کوین #آلت_سیزن")


# id → (what makes it, days of rest, family)
FINDERS = {"toman-all": (lambda t: toman(t, 0), 21, "toman"), "toman-90": (lambda t: toman(t, 90), 21, "toman"), "toman-30": (lambda t: toman(t, 30), 21, "toman"),
           "twins": (twins, 7, "twins"), "burst": (burst, 30, "sign"), "altseason": (race, 14, "alt"),
           **{k: ((lambda t, k=k: sign(t, k)), 30, "sign") for k in SIGNS}}
FAMILY_REST = {"toman": 6, "twins": 7, "sign": 2, "alt": 14}


def queue(now, seen):
    """the finders whose rest is over, the longest rested first; two days in a row never look alike"""
    today = now.date()
    last, fam = {}, {}
    for m in seen or []:
        if m.get("id") in FINDERS:
            d = date.fromisoformat(m["day"])
            if d < today:
                f = FINDERS[m["id"]][2]
                last[m["id"]], fam[f] = max(d, last.get(m["id"], d)), max(d, fam.get(f, d))
    old = date(2000, 1, 1)
    free = [k for k, (_, rest, f) in FINDERS.items()
            if (today - last.get(k, old)).days >= rest and (today - fam.get(f, old)).days >= FAMILY_REST[f]]
    return sorted(free, key=lambda k: (fam.get(FINDERS[k][2], old), last.get(k, old)))


def spec(f, now):
    when = f"{A.WEEKDAYS[A.teh(now).weekday()]} {A.jday(now)}"
    pages = []
    for q in (f["p1"], f["p2"], dict(f["p3"], kind="end", cb=GOLD)):
        q = dict(q)
        pages.append(K.page(q.pop("kind"), q.pop("a"), q.pop("b"), q.pop("cb"), f["tool"], f["url"].rstrip("/"), sa=q.pop("sa", 80), sb=q.pop("sb", 80), **q))
    return {"when": when, "name": "نکته‌ی روز", "pages": pages, "notes": []}


def caption(f):
    cap = f["text"] + "\n" + FOOT + "\n\n" + f["tags"]
    if re.search(r"[0-9]", re.sub(r"entekhab\.net/\S+", "", cap)) or "http" in cap or "<" in cap or len(cap) > 2000 or len(re.findall(r"#\w", cap)) > 5 or A.BANNED.search(cap):
        raise K.DeckError("the text of the day does not pass its check")
    return cap


def make(now=None, seen=None, only=None):
    """→ (three JPEGs, the text, the memo) or None when no tool has anything worth telling today"""
    now = now or datetime.now(timezone.utc)
    for key in [only] if only else queue(now, seen):
        try:
            f = FINDERS[key][0](now)
        except Skip as ex:
            log.info("no finding: %s (%s)", key, ex)
            continue
        sp, cap = spec(f, now), caption(f)
        bad = K.check(sp, {})
        if bad:
            raise K.DeckError("; ".join(bad[:4]))
        pics = K.render(sp, more="find.js")
        bad = K.sound(pics, 3)
        if bad:
            raise K.DeckError("; ".join(bad))
        return pics, cap, {"id": key, "day": now.date().isoformat()}
    return None


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    got = make(only=sys.argv[2] if len(sys.argv) > 2 else None)
    if not got:
        raise SystemExit("nothing worth telling today")
    for i, b in enumerate(got[0], 1):
        with open(os.path.join(out, f"{i}.jpg"), "wb") as fh:
            fh.write(b)
    with open(os.path.join(out, "caption.txt"), "w", encoding="utf-8") as fh:
        fh.write(got[1])
    print(json.dumps({"finding": got[2], "caption": got[1]}, ensure_ascii=False, indent=1))
