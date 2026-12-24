#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
CRYPTO MASTER ACADEMY — ساخت صفحات ثابت /academy/

  /academy/                       صفحهٔ اصلی: نقشهٔ راه دانشکده‌ها، جست‌وجو، سطح‌بندی، ادامهٔ مسیر
  /academy/<fid>/                 صفحهٔ دانشکده: دوره‌ها، درس‌ها، آزمون جامع، پروژهٔ عملی، گواهی
  /academy/<fid>/<lesson-id>/     درس: سه سطح توضیح، مثال واقعی، واژگان، تمرین، آزمون تطبیقی، پرسش تشریحی، دستیار
  /academy/me/                    داشبورد دانشجو
  /academy/review/                مرور هوشمند (تکرار فاصله‌دار)
  /academy/placement/             آزمون تعیین سطح
  /academy/glossary/              بانک اصطلاحات فارسی/انگلیسی
  /academy/lab/                   آزمایشگاه: شبیه‌ساز معامله، ماشین‌حساب‌ها، هش، امضا، تراکنش، ژورنال، بک‌تست
  /academy/data/*.json            بانک سؤال، نمایهٔ دستیار، کندل‌های پشتیبان (برای وقتی Binance در دسترس نیست)

پیشرفت هر دانشجو فقط در مرورگر خودش (localStorage) ذخیره می‌شود و قابل خروجی‌گرفتن/بازگردانی است.
اجرا:  python scripts/build_academy.py   (build_pages.py هم آن را صدا می‌زند)
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import academy_data as AD  # noqa: E402
import academy_lab as LAB  # noqa: E402
import build_pages as BP  # noqa: E402
import academy_ku as KU  # noqa: E402
import krd_paths  # noqa: E402
from academy_content import moves as MV  # noqa: E402

e = BP.e
SITE = BP.SITE
OUT = os.path.join(BP.ROOT, "academy")
def _ver():
    """version tag for the academy's own css and js: a short hash of the files, so a browser that kept an older copy
    loads the new one after every change (a fixed tag kept old scripts in browsers after the faculty 12 change)"""
    import hashlib
    h = hashlib.sha1()
    for n in ("academy.css", "academy.js", "academy-lab.js"):
        fp = os.path.join(BP.ROOT, "assets", n)
        if os.path.exists(fp):
            h.update(open(fp, "rb").read())
    return h.hexdigest()[:8]


VER = _ver()
GLOW = {"f13"}          # دانشکده‌هایی که در فهرست و در سربرگ، حاشیهٔ نور چرخان می‌گیرند (کلاس ekg)
N_FAC = len(AD.FACULTIES)          # شمار دانشکده‌ها — از academy_data خوانده می‌شود، نه دستی
N_LAB = len(LAB.NAV)                # شمار ابزارهای آزمایشگاه — از academy_lab.NAV
SECS = [("beginner", "🌱 توضیح ساده"), ("intermediate", "📘 توضیح متوسط"), ("expert", "🔬 توضیح تخصصی")]
SEC_FA = {"beginner": "توضیح ساده", "intermediate": "توضیح متوسط", "expert": "توضیح تخصصی", "example": "مثال واقعی",
          "key": "نکات کلیدی", "mistakes": "اشتباهات رایج"}
LV_FA = {n: fa for n, _, fa, _ in AD.LEVELS}
LV_EN = {n: en for n, en, _, _ in AD.LEVELS}
FADIG = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")


KUDIG = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
LG = "fa"               # زبان صفحه‌ای که ساخته می‌شود: fa، یا ckb برای صفحه‌های کوردی دانشکده‌های ODM و اطلس (build_ckb)
BIG = 30                # دانشکدهٔ بزرگ‌تر از این، بانک سؤال و نمایهٔ دستیارش را در فایل جدا دارد تا صفحه‌ها سبک بمانند
ODM_FILM_DATE = "2026-12-14"


def is_big(f):
    return f["id"] == "f12" or len(f["lessons"]) > BIG


def fa(n):
    return str(n).translate(KUDIG if LG == "ckb" else FADIG)


def U(s):
    """a fixed piece of the page's wording in the page's language (scripts/academy_ku.py holds the Kurdish)"""
    return s if LG == "fa" else KU.KU[s]


def lvname(n):
    return KU.LV_CKB[n] if LG == "ckb" else LV_FA[n]


def ku_facs():
    """faculties that also have Kurdish pages: their content module carries CKB (the same lessons in Sorani)"""
    return {fid for fid, m in AD.load_content().items() if getattr(m, "CKB", None)}


KU_FACS = set()


def acbase(f):
    fid = f if isinstance(f, str) else f["id"]
    return "/ckb/academy" if LG == "ckb" and fid in KU_FACS else "/academy"


def alt_of(f, lid=None):
    """the same page in the other language, for faculties with Kurdish pages: (href, label, onclick)"""
    if f["id"] not in KU_FACS:
        return None
    tail = f"{f['id']}/{lid}/" if lid else f"{f['id']}/"
    if LG == "fa":
        return (f"/ckb/academy/{tail}", "🌐 کوردی", "try{sessionStorage.removeItem('acFa')}catch(e){}")
    return (f"/academy/{tail}", U("🌐 کوردی"), "try{sessionStorage.setItem('acFa','1')}catch(e){}")


def alt_head(f, lid=None):
    if f["id"] not in KU_FACS:
        return ""
    tail = f"{f['id']}/{lid}/" if lid else f"{f['id']}/"
    h = (f'<link rel="alternate" hreflang="fa" href="{SITE}/academy/{tail}">'
         f'<link rel="alternate" hreflang="ckb" href="{SITE}/ckb/academy/{tail}">')
    if LG == "fa":   # a visitor who chose Kurdish on the site goes to the Kurdish page, unless they just asked for Persian
        h += ("<script>try{if(localStorage.getItem('ck_lang')==='ckb'&&!sessionStorage.getItem('acFa'))"
              f"location.replace('/ckb/academy/{tail}'+location.hash)}}catch(e){{}}</script>")
    return h


HEAD = (f'<link rel="stylesheet" href="/assets/academy.css?v={VER}">'
        "<script>try{var t=JSON.parse(localStorage.getItem('ek_academy')||'{}').theme;if(t)document.documentElement.dataset.acTheme=t}catch(e){}</script>")


MAP_V = {}              # زبان -> نشان نسخهٔ نقشهٔ آکادمی (data/map.js، data/map-ckb.js)


def foot_js(extra=""):
    """the map of the academy (unlock rules, lesson titles) is one file for all pages; it stands before academy.js"""
    m = f'<script src="/academy/data/map{"-ckb" if LG == "ckb" else ""}.js?v={MAP_V.get(LG, VER)}" defer></script>'
    return f'{m}<script src="/assets/academy.js?v={VER}" defer></script>{extra}'


def topbar(crumbs, alt=None):
    c = " / ".join(crumbs)
    lang = (f'<a class="ac-chip ac-lang" href="{alt[0]}" hreflang="{"ckb" if LG == "fa" else "fa"}" onclick="{alt[2]}">{alt[1]}</a>' if alt else "")
    return (f'<div class="meta">{c}</div>'
            f'<div class="ac-top"><a class="ac-chip" href="/academy/">{U("🏛 آکادمی")}</a><a class="ac-chip" href="/academy/me/">{U("📊 داشبورد من")}</a>'
            f'<a class="ac-chip" href="/academy/review/">{U("🔁 مرور")} <b class="ac-due" hidden></b></a><a class="ac-chip" href="/academy/lab/">{U("🧪 آزمایشگاه")}</a>'
            f'<a class="ac-chip" href="/academy/glossary/">{U("📖 اصطلاحات")}</a>{lang}<button class="ac-chip" id="acTheme" type="button" aria-label="{U("تغییر حالت روشن و تاریک")}">🌓</button></div>')


def ordered():
    """faculties with their content module, courses and lessons in teaching order"""
    content = AD.load_content()
    out = []
    for f in AD.FACULTIES:
        m = content.get(f["id"])
        courses = []
        if m:
            for c in m.COURSES:
                courses.append({**c, "lessons": [L for L in m.LESSONS if L["course"] == c["id"]]})
        out.append({**f, "mod": m, "courses": courses, "lessons": [L for c in courses for L in c["lessons"]],
                    "project": getattr(m, "PROJECT", None)})
    return out


def acmap(F):
    """the small map every academy page reads (write_map): unlock rules and navigation"""
    facs, lessons = [], []
    for f in F:
        facs.append({"id": f["id"], "n": f["n"], "t": f["title"], "i": f["icon"], "live": bool(f["mod"]),
                     "free": 1 if f.get("free") else 0, "after": f.get("after", ""),
                     **({"was": f["was"]} if f.get("was") else {}), **({"part": 1} if getattr(f["mod"], "PART", None) else {}),
                     **({"big": 1} if is_big(f) else {}), "ls": [L["id"] for L in f["lessons"]]})
        extra = {c["id"] for c in f["courses"] if c.get("opt")}
        for L in f["lessons"]:
            lessons.append({**({"o": 1} if L["course"] in extra else {}), "id": L["id"], "f": f["id"], "t": L["title"], "lv": L["level"], "m": L["minutes"],
                            "pre": L.get("prereq", []), "u": f"{acbase(f)}/{f['id']}/{L['id']}/", "nq": len(L["quiz"])})
    return {"facs": facs, "lessons": lessons, "pass": AD.PASS,
            "levels": [{"n": n, "en": en, "fa": fa_, "xp": xp} for n, en, fa_, xp in AD.LEVELS]}


def write_map(M):
    """/academy/data/map.js or map-ckb.js; its version tag is a hash of what it holds"""
    import hashlib
    t = "window.EKACMAP=" + json.dumps(M, ensure_ascii=False, separators=(",", ":")) + ";\n"
    t = t.replace('"/ckb/academy/', '"/krd/academy/')      # krd_paths.py rewrites links in pages and JSON, not in scripts
    MAP_V[LG] = hashlib.sha1(t.encode("utf-8")).hexdigest()[:8]
    os.makedirs(os.path.join(OUT, "data"), exist_ok=True)
    with open(os.path.join(OUT, "data", f'map{"-ckb" if LG == "ckb" else ""}.js'), "w", encoding="utf-8") as fh:
        fh.write(t)


def paras(ps):
    return "".join(f"<p>{e(p)}</p>" for p in ps)


# ------------------------------------------------------------------ lesson
def video_html(v):
    """the chapter's teaching film: a still from YouTube and a play button; the player (youtube.com, so a signed-in viewer
    skips YouTube's "not a bot" check) loads when the box comes on screen, muted; a link opens it on YouTube itself"""
    if not v:
        return ""
    vid = re.sub(r"[^A-Za-z0-9_-]", "", v)
    return (f'<section id="video" class="ac-box ac-video"><h2>{U("🎬 فیلم آموزشی این فصل")}</h2>'
            f'<div class="ac-yt" data-yt="{vid}"><button type="button" class="ac-yt-b" aria-label="{U("پخش فیلم")}">'
            f'<img src="https://i.ytimg.com/vi/{vid}/hqdefault.jpg" alt="" loading="lazy" width="480" height="360"><span class="ac-play" aria-hidden="true">▶</span></button></div>'
            f'<p class="note">{U("فیلم از یوتیوب پخش می‌شود.")} <a href="https://www.youtube.com/watch?v={vid}" target="_blank" rel="noopener">{U("دیدن در یوتیوب ↗")}</a></p></section>')


def table_html(rows, head=True):
    """a table of the book, as it is"""
    th = ("<tr>" + "".join(f"<th>{e(c)}</th>" for c in rows[0]) + "</tr>") if head else ""
    return (f'<div class="lab-scroll"><table class="ac-tbl">{th}'
            + "".join("<tr>" + "".join(f"<td>{e(c)}</td>" for c in r) + "</tr>" for r in rows[1 if head else 0:]) + "</table></div>")


def card_html(L):
    """the style's identity card from the Atlas: what kind of rule it is, its golden principle and its evidence grade"""
    c = L.get("card")
    if not c:
        return ""
    gold = f'<div class="ac-goal"><b>{U("✨ اصل طلایی:")}</b> {e(c["golden"])}</div>' if c.get("golden") else ""
    return (f'<section id="card" class="ac-box"><h2>{U("🪪 کارت شناسایی سبک")}</h2>{gold}{table_html(c["rows"], False)}</section>')


def lesson_page(f, L, prev, nxt, M, pre_titles):
    lid = L["id"]
    ab = acbase(f)
    tabs = "".join(f'<button type="button" role="tab" class="ac-tab" data-tab="{k}" aria-controls="{k}">{U(t)}</button>' for k, t in SECS)
    panes = "".join(f'<section class="ac-pane" id="{k}" role="tabpanel" data-pane="{k}"><h3>{U(t)}</h3>{paras(L[k])}</section>' for k, t in SECS)
    terms = "".join(f'<div class="ac-term" id="t-{i}"><b>{e(t["fa"])}</b> <span class="ac-en" dir="ltr">({e(t["en"])})</span>'
                    f'<p>{e(t["def"])}</p><p class="ac-ex">{U("مثال:")} {e(t["ex"])}</p></div>' for i, t in enumerate(L["terms"]))
    ex = L["exercise"]
    tool = (f'<p><a class="ac-btn ghost" href="{e(ex["tool"])}">{U("🧪 باز کردن ابزار مربوط")}</a></p>' if ex.get("tool") else "")
    pre = ("".join(f'<a class="ac-pre" data-pre="{p}" href="{e(next((x["u"] for x in M["lessons"] if x["id"] == p), "#"))}">{e(pre_titles.get(p, p))}</a>'
                   for p in L.get("prereq", [])) or U("ندارد"))
    src = "".join(f'<li><a href="{e(BP.su(s["u"]))}" rel="noopener nofollow" target="_blank">{e(s["t"])}</a></li>' if s.get("u")
                  else f'<li>{e(s["t"])}</li>' for s in L["sources"])
    quiz = [{"q": q["q"], "o": q["o"], "a": q["a"], "why": q["why"], "sec": q["sec"], "k": q["kind"]} for q in L["quiz"]]
    nav = ""
    if prev:
        nav += f'<a class="ac-btn ghost" href="{acbase(prev[0])}/{prev[0]}/{prev[1]["id"]}/">→ {e(prev[1]["title"])}</a>'
    if nxt:
        nav += f'<a class="ac-btn ghost ac-next" href="{acbase(nxt[0])}/{nxt[0]}/{nxt[1]["id"]}/">{e(nxt[1]["title"])} ←</a>'
    vid = video_html(L.get("video"))
    course = next(c for c in f["courses"] if c["id"] == L["course"])
    body = (
        topbar([f'<a href="/academy/">{U("آکادمی")}</a>', f'<a href="{ab}/{f["id"]}/">{e(f["title"])}</a>', e(L["title"])], alt_of(f, lid))
        + f'<div id="ac" data-page="lesson" data-lid="{lid}" data-fid="{f["id"]}" data-base="{ab}">'
        f'<p class="ac-kicker">{f["icon"]} {U("دانشکدهٔ")} {fa(f["n"])} · {e(course["title"])}</p>'
        f'<h1>{e(L["title"])}</h1><p class="ac-en" dir="ltr">{e(L["en"])}</p>'
        f'<div class="ac-facts"><span>{U("سطح")} {fa(L["level"])} · {lvname(L["level"])} <small dir="ltr">({LV_EN[L["level"]]})</small></span>'
        f'<span>⏱ {fa(L["minutes"])} {U("دقیقه")}</span><span>❓ {fa(len(L["quiz"]))} {U("سؤال در بانک")}</span><span class="ac-state" id="acState"></span></div>'
        f'<div class="ac-lock" id="acLock" hidden></div>'
        f'<div class="ac-goal"><b>{U("🎯 هدف آموزشی:")}</b> {e(L["goal"])}<br><b>{U("پیش‌نیازها:")}</b> {pre}</div>'
        f'<nav class="ac-toc" aria-label="{U("بخش‌های درس")}">' + (f'<a href="#video">{U("فیلم")}</a>' if vid else "")
        + f'<a href="#learn">{U("آموزش")}</a><a href="#example">{U("مثال" if L["example"].get("hypo") else "مثال واقعی")}</a><a href="#terms">{U("واژگان")}</a>'
        f'<a href="#key">{U("نکات کلیدی")}</a><a href="#mistakes">{U("اشتباهات رایج")}</a><a href="#exercise">{U("تمرین عملی")}</a><a href="#quiz">{U("آزمون")}</a>'
        f'<a href="#essay">{U("پرسش تشریحی")}</a><a href="#tutor">{U("دستیار")}</a></nav>{vid}{card_html(L)}'
        f'<section id="learn"><h2>{U("📚 آموزش در سه سطح")}</h2><p class="note">{U("از سطح ساده شروع کنید؛ اگر روشن بود، سطح بعد را بخوانید. سطح مناسب شما ذخیره می‌شود.")}</p>'
        f'<div class="ac-tabs" role="tablist">{tabs}</div>{panes}</section>'
        + "".join(f'<section class="ac-box"><h2>📊 {e(t["title"])}</h2>{table_html(t["rows"])}</section>' for t in L.get("tables", [])) +
        f'<section id="example" class="ac-box"><h2>{U("🧮 مثال با عددهای فرضی:" if L["example"].get("hypo") else "🌍 مثال واقعی:")} {e(L["example"]["title"])}</h2>{paras(L["example"]["body"])}</section>'
        f'<section id="terms"><h2>{U("🔤 واژگان تخصصی")}</h2><div class="ac-terms">{terms}</div></section>'
        f'<section id="key"><h2>{U("🔑 نکات کلیدی")}</h2><ul class="ac-list">{"".join(f"<li>{e(x)}</li>" for x in L["key"])}</ul></section>'
        f'<section id="mistakes"><h2>{U("⚠️ اشتباهات رایج")}</h2><ul class="ac-list warn">{"".join(f"<li>{e(x)}</li>" for x in L["mistakes"])}</ul></section>'
        f'<section id="exercise" class="ac-box"><h2>{U("🛠 تمرین عملی:")} {e(ex["title"])}</h2><ol class="ac-steps">{"".join(f"<li>{e(s)}</li>" for s in ex["steps"])}</ol>'
        f'<p><b>{U("✅ معیار درستی:")}</b> {e(ex["check"])}</p>{tool}'
        f'<p class="ac-safe">{U("🔒 در هیچ تمرینی از سرمایهٔ واقعی، عبارت بازیابی (Seed Phrase)، کلید خصوصی یا اتصال کیف پول اصلی استفاده نکنید.")}</p>'
        f'<label class="ac-check"><input type="checkbox" id="acEx"> {U("تمرین را انجام دادم و با معیار بالا بررسی کردم")}</label></section>'
        f'<section id="quiz"><h2>{U("📝 آزمون تطبیقی")}</h2><p class="note">'
        + U("هر بار ۵ سؤال از بانک {n} سؤالی این درس انتخاب می‌شود؛ سؤال‌هایی که قبلاً اشتباه زده‌اید زودتر برمی‌گردند. حدنصاب قبولی {p}٪ (۴ از ۵) است و درس بعد با قبولی باز می‌شود.").format(n=fa(len(L["quiz"])), p=fa(int(AD.PASS * 100)))
        + '</p><div id="acQuiz" class="ac-quiz"></div></section>'
        f'<section id="essay" class="ac-box"><h2>{U("✍️ پرسش تشریحی")}</h2><p><b>{e(L["essay"]["q"])}</b></p>'
        f'<textarea id="acEssay" rows="6" placeholder="{U("پاسخ خود را اینجا بنویسید؛ فقط در مرورگر خودتان ذخیره می‌شود.")}"></textarea>'
        f'<details class="ac-rub"><summary>{U("بعد از نوشتن، پاسخ خود را با این معیارها بسنجید")}</summary><p class="note">{U("خودارزیابی: هر نکته‌ای را که پاسخ شما به‌روشنی پوشش داده علامت بزنید.")}</p>'
        + "".join(f'<label class="ac-check"><input type="checkbox" class="acRub" data-i="{i}"> {e(r)}</label>' for i, r in enumerate(L["essay"]["rubric"]))
        + f'<p class="ac-out" id="acEssayOut"></p></details></section>'
        f'<section id="tutor" class="ac-box"><h2>{U("🤖 دستیار آموزشی")}</h2><p class="note">{U("دستیار آفلاین آکادمی: پاسخ‌ها فقط از متن درس‌ها و واژگان همین آکادمی پیدا می‌شوند و منبع هر پاسخ نشان داده می‌شود. هوش مصنوعی مولد نیست، حدس نمی‌زند و هیچ سیگنال خرید و فروشی نمی‌دهد.")}</p>'
        f'<div class="ac-tutor"><div id="acChat" class="ac-chat" aria-live="polite"></div>'
        f'<form id="acAsk" class="ac-ask"><input id="acQ" maxlength="200" placeholder="{U("مثلاً: فرق کلید عمومی و خصوصی چیست؟")}" autocomplete="off"><button class="ac-btn" type="submit">{U("بپرس")}</button></form>'
        f'<div class="ac-quick"><button type="button" class="ac-chip" data-tq="simple">{U("ساده‌تر توضیح بده")}</button><button type="button" class="ac-chip" data-tq="example">{U("مثال بزن")}</button>'
        f'<button type="button" class="ac-chip" data-tq="quizme">{U("از من سؤال بپرس")}</button><button type="button" class="ac-chip" data-tq="weak">{U("نقطهٔ ضعف من چیست؟")}</button></div></div></section>'
        f'<section id="sources"><h2>{U("📎 منابع مطالعاتی")}</h2><ul class="ac-list">{src}</ul>'
        f'<p class="ac-mastery"><b>{U("🏁 معیار تسلط بر این درس:")}</b> {e(L["mastery"])}</p></section>'
        f'<div class="ac-nav">{nav}</div></div>'
        f'<script type="application/json" id="acQ0">{BP.sj(quiz)}</script>'
    )
    ld = {"@context": "https://schema.org", "@type": "LearningResource", "name": L["title"], "inLanguage": LG, "isAccessibleForFree": True,
          "educationalLevel": LV_EN[L["level"]], "timeRequired": f"PT{L['minutes']}M", "teaches": L["goal"],
          "isPartOf": {"@type": "Course", "name": f"CRYPTO MASTER ACADEMY — {f['title']}", "url": f"{SITE}{ab}/{f['id']}/"},
          "provider": {"@type": "Organization", "name": "entekhab.net"}}
    if L.get("video"):
        ld["video"] = {"@type": "VideoObject", "name": L["title"], "description": L["goal"], "embedUrl": f"https://www.youtube-nocookie.com/embed/{L['video']}",
                       "thumbnailUrl": f"https://i.ytimg.com/vi/{L['video']}/hqdefault.jpg", "uploadDate": ODM_FILM_DATE}
    return BP.page(f"{ab.strip('/')}/{f['id']}/{lid}/", f"{L['title']} — {U('آکادمی کریپتو')}", L["goal"], body,
                   HEAD + alt_head(f, lid) + f'<script type="application/ld+json">{BP.sj(ld)}</script>' + foot_js(), lang=LG)


# ------------------------------------------------------------------ faculty
def project_html(pj, x="", head="🧩 پروژهٔ عملی:"):
    tool = f'<p><a class="ac-btn ghost" href="{e(pj["tool"])}">{U("🧪 ابزار پروژه")}</a></p>' if pj.get("tool") else ""
    return (f'<section id="project{x}" class="ac-box"><h2>{U(head)} {e(pj["title"])}</h2><p>{e(pj["brief"])}</p>'
            f'<h3>{U("خروجی‌های لازم")}</h3><ol class="ac-steps">{"".join(f"<li>{e(x)}</li>" for x in pj["deliverables"])}</ol>{tool}'
            f'<h3>{U("تحویل و ارزیابی")}</h3><p class="note">{U("گزارش یا خلاصهٔ پروژه را بنویسید (یا لینک سند خود را بگذارید)، سپس با معیارهای زیر خودارزیابی کنید. پروژه وقتی پذیرفته می‌شود که همهٔ معیارها برقرار باشد. هرگز عبارت بازیابی، کلید خصوصی یا اطلاعات حساب را در گزارش ننویسید.")}</p>'
            f'<textarea id="acProj{x}" rows="7" placeholder="{U("گزارش پروژه یا لینک آن…")}"></textarea>'
            + "".join(f'<label class="ac-check"><input type="checkbox" class="acPR{x}" data-i="{i}"> {e(r)}</label>' for i, r in enumerate(pj["rubric"]))
            + f'<p><button class="ac-btn" id="acProjBtn{x}" type="button">{U("ثبت پروژه")}</button> <span class="ac-out" id="acProjOut{x}"></span></p></section>')


def faculty_page(f, M):
    ab = acbase(f)
    if f["mod"]:
        cs = ""
        for c in f["courses"]:
            items = "".join(f'<li class="ac-li" data-lid="{L["id"]}"><a href="{ab}/{f["id"]}/{L["id"]}/"><span class="ac-dot"></span>'
                            f'<span class="ac-lt">{e(L["title"])}</span><small>{U("سطح")} {fa(L["level"])} · {fa(L["minutes"])} {U("دقیقه")}{" · 🎬" if L.get("video") else ""}</small><span class="ac-sc"></span></a></li>'
                            for L in c["lessons"])
            cs += f'<div class="ac-course"><h3>{e(c["title"])} <small class="ac-en" dir="ltr">{e(c.get("en", ""))}</small></h3><ul class="ac-ul">{items}</ul></div>'
        pj = f["project"]
        proj = project_html(pj)
        if any(c.get("opt") for c in f["courses"]):
            cs += '<p class="note">دوره‌هایی که «تکمیلی» نوشته شده‌اند مثل بقیه درس و آزمون دارند، ولی آزمون جامع دانشکده منتظر آن‌ها نمی‌ماند.</p>'
        p2 = getattr(f["mod"], "PROJECT2", None)
        if p2:   # the project of the faculty whose lessons came here (web3.py); saved under its own key
            proj += project_html(p2, "2", "🧩 تکمیلی،")
        exam = (f'<section id="exam" class="ac-box"><h2>{U("🏛 آزمون جامع دانشکده")}</h2><p class="note">{U("۱۵ سؤال تصادفی از همهٔ درس‌های دانشکده؛ حدنصاب قبولی ۸۰٪. بعد از تسلط بر همهٔ درس‌ها باز می‌شود. قبولی در این آزمون، دانشکدهٔ بعد را باز می‌کند.")}</p><div id="acExam" class="ac-quiz"></div></section>')
        cert = (f'<section id="cert" class="ac-box"><h2>{U("🏅 گواهی دانشکده")}</h2><div id="acCert"></div>'
                f'<p class="note">{U("گواهی درون‌سامانه‌ای entekhab.net است و مدرک رسمی یا مجوز حرفه‌ای محسوب نمی‌شود.")}</p></section>')
        extra = {c["id"] for c in f["courses"] if c.get("opt")}
        bank = [{"l": L["id"], "i": i, "q": q["q"], "o": q["o"], "a": q["a"], "why": q["why"], "sec": q["sec"], "t": L["title"]}
                for L in f["lessons"] if L["course"] not in extra for i, q in enumerate(L["quiz"])]
        main = (f'<div class="pbar"><i id="acFacBar" style="width:0"></i></div><p class="note" id="acFacTxt"></p>'
                f'<h2>{U("📚 دوره‌ها و درس‌ها")}</h2>{cs}{exam}{proj}{cert}'
                + ("" if is_big(f) else f'<script type="application/json" id="acBank">{BP.sj(bank)}</script>'))
    else:
        pl = "".join(f'<div class="ac-course planned"><h3>{e(t)}</h3><ul class="ac-ul">{"".join(f"<li><span class=ac-dot></span> {e(x)}</li>" for x in ls)}</ul></div>'
                     for t, ls in f.get("planned", []))
        main = (f'<div class="ac-wip">🛠 محتوای کامل این دانشکده در حال تولید است. سرفصل‌های برنامه‌ریزی‌شده در زیر آمده است؛ '
                f'درس‌ها پس از تکمیل محتوای علمی، تمرین و آزمون منتشر می‌شوند. تا آن زمان می‌توانید از <a href="/academy/lab/">آزمایشگاه</a> استفاده کنید.</div>'
                f'<h2>🗺 سرفصل‌های برنامه‌ریزی‌شده</h2>{pl}')
    lo, hi = f["lv"]
    note = f.get("moved", {}).get(LG, "")
    note = f'<p class="note">{note}</p>' if note else ""
    part = getattr(f["mod"], "PART", {}).get(LG, "") if f["mod"] else ""
    note += f'<p class="ac-wip">{e(part)}</p>' if part else ""
    free = f'<p class="note">{U("این دانشکده برای همه باز است و پیش‌نیاز دانشکده‌های دیگر را ندارد.")}</p>' if f.get("free") else ""
    body = (topbar([f'<a href="/academy/">{U("آکادمی")}</a>', e(f["title"])], alt_of(f))
            + f'<div id="ac" data-page="faculty" data-fid="{f["id"]}" data-base="{ab}">'
            + f'<div class="ac-head{" ekg" if f["id"] in GLOW else ""}"><p class="ac-kicker">{U("دانشکدهٔ")} {fa(f["n"])} {U("از")} {fa(N_FAC)}</p>'
            f'<h1>{f["icon"]} {e(f["title"])}</h1><p class="ac-en" dir="ltr">{e(f["en"])}</p>'
            f'<div class="ac-facts"><span>{U("سطح")} {fa(lo)} {U("تا")} {fa(hi)} · {lvname(lo)} {U("تا")} {lvname(hi)}</span>'
            + (f'<span>{fa(len(f["lessons"]))} {U("درس")}</span><span>{fa(sum(len(L["quiz"]) for L in f["lessons"]))} {U("سؤال")}</span>' if f["mod"] else '<span>در حال تولید</span>')
            + '</div></div>'
            + f'<div class="ac-lock" id="acLock" hidden></div><p class="txt">{e(f["summary"])}</p>{free}{note}<div class="ac-goal"><b>{U("🎯 خروجی دانشکده:")}</b> {e(f["outcome"])}</div>'
            f'{main}</div>')
    return BP.page(f"{ab.strip('/')}/{f['id']}/", f"{f['title']} — {U('آکادمی کریپتو entekhab')}", f["summary"], body,
                   HEAD + alt_head(f) + foot_js(), lang=LG)


# ------------------------------------------------------------------ home
def home_page(F, M):
    n_l = sum(len(f["lessons"]) for f in F)
    n_q = sum(len(L["quiz"]) for f in F for L in f["lessons"])
    rows = ""
    for f in F:
        lo, hi = f["lv"]
        st = f'{fa(len(f["lessons"]))} درس' if f["mod"] else "در حال تولید"
        rows += (f'<a class="ac-fac{"" if f["mod"] else " wip"}{" ekg" if f["id"] in GLOW else ""}" data-fid="{f["id"]}" href="/academy/{f["id"]}/"><span class="ac-n">{fa(f["n"])}</span>'
                 f'<span class="ac-fi">{f["icon"]}</span><span class="ac-ft"><b>{e(f["title"])}</b><small>{e(f["outcome"])}</small></span>'
                 f'<span class="ac-fm"><small>سطح {fa(lo)} تا {fa(hi)} · {st}</small><span class="pbar"><i style="width:0"></i></span><span class="ac-fs"></span></span></a>')
    levels = "".join(f'<li data-lv="{n}"><b>{fa(n)}. {fa_}</b> <small dir="ltr">{en}</small></li>' for n, en, fa_, _ in AD.LEVELS)
    cycle = "".join(f"<li><b>{a}</b> {b}</li>" for a, b in [
        ("آموزش مفهومی", "در سه سطح ساده، متوسط و تخصصی"), ("مثال واقعی", "رویدادهای تاریخ‌دار و قابل بررسی"),
        ("دستیار آموزشی", "پرسش و پاسخ با ارجاع به متن درس"), ("تمرین عملی", "با ابزارهای آزمایشگاه و محیط آزمایشی"),
        ("آزمون تطبیقی", "سؤال‌های سناریومحور و محاسباتی"), ("تحلیل اشتباه", "توضیح هر پاسخ و بازگشت به بخش مربوط"),
        ("مجوز مرحلهٔ بعد", "فقط با کسب ۸۰٪ باز می‌شود")])
    body = (topbar(['<a href="/academy/">آکادمی</a>'])
            + '<div id="ac" data-page="home"><section class="ac-hero"><p class="ac-kicker">CRYPTO MASTER ACADEMY</p>'
            '<h1 data-ds-ripple>آکادمی کریپتو؛ از صفر تا متخصص بازار دارایی‌های دیجیتال</h1>'
            '<p class="txt">یک مسیر دانشگاهی، مرحله‌ای و ارزیابی‌محور: می‌خوانید، تمرین می‌کنید، آزمون می‌دهید، در شبیه‌ساز با پول مجازی معامله می‌کنید و تا مهارتی را واقعاً یاد نگرفته‌اید، به مرحلهٔ بعد نمی‌روید. رایگان و بدون ثبت‌نام.</p>'
            f'<div class="ac-stats"><div><b>{fa(N_FAC)}</b><small>دانشکده</small></div><div><b>{fa(n_l)}</b><small>درس منتشرشده</small></div>'
            f'<div><b>{fa(n_q)}</b><small>سؤال آزمون</small></div><div><b>{fa(N_LAB)}</b><small>ابزار آزمایشگاه</small></div></div>'
            '<div class="ac-cta"><a class="ac-btn" id="acGo" href="/academy/f1/">شروع از درس اول</a><a class="ac-btn ghost" href="/academy/placement/">آزمون تعیین سطح</a>'
            '<a class="ac-btn ghost" href="/academy/me/">داشبورد من</a></div><p class="note" id="acHello"></p></section>'
            '<div class="ac-search"><input id="acSearch" type="search" placeholder="جست‌وجوی درس، مفهوم یا اصطلاح… (مثلاً هش، استیبل‌کوین، فیشینگ)" aria-label="جست‌وجو در درس‌ها"><div id="acSearchOut"></div></div>'
            '<section class="ac-tree-s"><div class="ac-tree-h"><h2>🌳 درخت مهارت</h2>'
            '<div class="ac-seg" role="radiogroup" aria-label="نمایش درس‌ها"><i class="ac-seg-t" aria-hidden="true"></i>'
            '<button type="button" role="radio" aria-checked="true" data-k="all">همه</button><button type="button" role="radio" aria-checked="false" data-k="open">قابل خواندن</button>'
            '<button type="button" role="radio" aria-checked="false" data-k="done">آموخته‌شده</button></div></div>'
            '<p class="note">هر مکعب یک درس است. مکعب روشن یعنی آن مهارت را با قبولی در آزمون (۸۰٪) کسب کرده‌اید، مکعب با لبهٔ نورانی یعنی درس باز است، و مکعب تیره هنوز پیش‌نیاز دارد. دانشکده‌هایی که در حال تولیدند، مکعبی ندارند.</p>'
            '<div class="ac-tree" id="acTree"><p class="note">درخت مهارت با جاوااسکریپت ساخته می‌شود؛ فهرست دانشکده‌ها در پایین هست.</p></div>'
            '<div class="ac-tree-sum" id="acTreeSum"></div></section>'
            f'<h2>🗺 نقشهٔ راه: {fa(N_FAC)} دانشکده</h2><div class="ac-facs">{rows}</div>'
            f'<h2>🔄 چرخهٔ یادگیری هر درس</h2><ol class="ac-cycle">{cycle}</ol>'
            f'<h2>🪜 سطح‌بندی</h2><p class="note">ارتقای سطح فقط با شواهد یادگیری انجام می‌شود: امتیاز آزمون‌ها و پروژه‌ها، و تعداد دانشکده‌هایی که آزمون جامعشان را قبول شده‌اید.</p><ol class="ac-levels" id="acLevels">{levels}</ol>'
            '<div class="ac-box"><h2>🔒 اصل امنیت</h2><p>در تمام تمرین‌ها استفاده از سرمایهٔ واقعی، وارد کردن عبارت بازیابی یا کلید خصوصی و اتصال کیف پول اصلی ممنوع است. '
            'این آکادمی هرگز رمز، عبارت بازیابی یا کلید خصوصی شما را نمی‌خواهد. پیشرفت شما فقط در مرورگر خودتان ذخیره می‌شود؛ از داشبورد می‌توانید از آن نسخهٔ پشتیبان بگیرید.</p>'
            '<p class="note">آموزشی است و توصیهٔ مالی، سیگنال خرید و فروش یا وعدهٔ سود نیست.</p></div></div>')
    ld = {"@context": "https://schema.org", "@type": "Course", "name": "CRYPTO MASTER ACADEMY — آکادمی کریپتو entekhab.net",
          "description": "آموزش جامع و تعاملی ارزهای دیجیتال به فارسی، از صفر تا سطح تخصصی، با آزمون تطبیقی، تمرین عملی، شبیه‌ساز معامله و پروژه",
          "provider": {"@type": "Organization", "name": "entekhab.net", "sameAs": "https://t.me/Coin_Kurd"}, "inLanguage": "fa", "isAccessibleForFree": True,
          "hasCourseInstance": {"@type": "CourseInstance", "courseMode": "online", "courseWorkload": "PT40H"}}
    return BP.page("academy/", "آکادمی کریپتو — آموزش جامع ارز دیجیتال از صفر تا حرفه‌ای با آزمون و شبیه‌ساز",
                   f"CRYPTO MASTER ACADEMY: {fa(N_FAC)} دانشکده آموزش کریپتو به فارسی؛ بلاک‌چین، کیف پول و امنیت، تحلیل تکنیکال، فاندامنتال، آنچین و مدیریت ریسک با آزمون تطبیقی، تمرین عملی و شبیه‌ساز معامله",
                   body, HEAD + f'<script type="application/ld+json">{BP.sj(ld)}</script>' + foot_js())


def simple_page(path, title, desc, crumb, inner, M, extra=""):
    body = topbar(['<a href="/academy/">آکادمی</a>', e(crumb)]) + inner
    return BP.page(path, title, desc, body, HEAD + foot_js(extra))


def glossary_page(F, M):
    seen, cards = set(), []
    for f in F:
        for L in f["lessons"]:
            for t in L["terms"]:
                k = re.sub(r"\W+", "", t["en"].lower())
                if k in seen:
                    continue
                seen.add(k)
                cards.append((t["fa"], f'<div class="ac-term" data-s="{e((t["fa"] + " " + t["en"] + " " + t["def"]).lower())}"><b>{e(t["fa"])}</b> '
                                        f'<span class="ac-en" dir="ltr">({e(t["en"])})</span><p>{e(t["def"])}</p><p class="ac-ex">مثال: {e(t["ex"])}</p>'
                                        f'<a class="note" href="/academy/{f["id"]}/{L["id"]}/#terms">درس: {e(L["title"])}</a></div>'))
    cards.sort(key=lambda x: x[0])
    inner = (f'<div id="ac" data-page="glossary"><h1>📖 بانک اصطلاحات آکادمی</h1><p class="txt">{fa(len(cards))} اصطلاح فارسی و انگلیسی با تعریف دقیق و مثال کاربردی، هرکدام با پیوند به درسی که آن را آموزش می‌دهد. '
             f'واژه‌نامهٔ عمومی سایت هم در <a href="/glossary/">/glossary/</a> است.</p>'
             f'<input id="acGl" type="search" class="ac-in" placeholder="جست‌وجو به فارسی یا انگلیسی…"><p class="note" id="acGlN"></p>'
             f'<div class="ac-terms" id="acGlList">{"".join(c for _, c in cards)}</div></div>')
    return simple_page("academy/glossary/", "بانک اصطلاحات کریپتو فارسی و انگلیسی — آکادمی entekhab",
                       "اصطلاحات بلاک‌چین، رمزارز، کیف پول و بازار با نام فارسی و انگلیسی، تعریف دقیق و مثال", "اصطلاحات", inner, M)


def lab_page(M):
    return simple_page("academy/lab/", "آزمایشگاه آکادمی کریپتو — شبیه‌ساز معامله، ماشین‌حساب‌ها، هش، امضا و بک‌تست",
                       "شبیه‌ساز معامله با پول مجازی روی کندل‌های تاریخی بدون دیدن آینده، ماشین‌حساب اندازهٔ پوزیشن، ریسک به بازده، لیکوئید، کارمزد و توکنومیکس، آزمایشگاه هش و امضای دیجیتال، بررسی تراکنش واقعی و بک‌تست آموزشی",
                       "آزمایشگاه", LAB.HTML, M, f'<script src="/assets/academy-lab.js?v={VER}" defer></script>')


# ------------------------------------------------------------------ data files
def norm(t):
    t = t.replace("ي", "ی").replace("ك", "ک").replace("‌", " ").replace("ۀ", "ه").replace("ة", "ه")
    t = re.sub(r"[ً-ٰٟ]", "", t)
    return t


def write_json(name, obj):
    os.makedirs(os.path.join(OUT, "data"), exist_ok=True)
    with open(os.path.join(OUT, "data", name), "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False, separators=(",", ":"))


def bank_of(f):
    return [{"l": L["id"], "f": f["id"], "i": i, "q": q["q"], "o": q["o"], "a": q["a"], "why": q["why"], "sec": q["sec"], "k": q["kind"], "t": L["title"]}
            for L in f["lessons"] for i, q in enumerate(L["quiz"])]


def index_of(f):
    """what the offline tutor searches: every paragraph, point and term of the faculty's lessons"""
    idx = []
    for L in f["lessons"]:
        u, l, t = f"{acbase(f)}/{f['id']}/{L['id']}/", L["id"], L["title"]
        for k, ps in [(k, L[k]) for k in ("beginner", "intermediate", "expert")] + [("example", L["example"]["body"]), ("key", L["key"]), ("mistakes", L["mistakes"])]:
            idx += [{"l": l, "s": k, "u": u + "#" + k, "t": t, "x": p} for p in ps]
        idx += [{"l": l, "s": "term", "u": u + "#terms", "t": t, "x": f'{x["fa"]} ({x["en"]}): {x["def"]} {"نموونە" if LG == "ckb" else "مثال"}: {x["ex"]}',
                 "term": [norm(x["fa"]).lower(), x["en"].lower()]} for x in L["terms"]]
    return idx


def data_files(F):
    """the question bank and the tutor's index; a big faculty (the Atlas) has files of its own, loaded only where needed"""
    t = "-ckb" if LG == "ckb" else ""
    bank, idx, n = [], [], [0, 0]
    for f in F:
        if LG == "ckb" and f["id"] not in KU_FACS:
            continue
        b, i = bank_of(f), index_of(f)
        n = [n[0] + len(b), n[1] + len(i)]
        if is_big(f):
            write_json(f"bank-{f['id']}{t}.json", b)
            write_json(f"index-{f['id']}{t}.json", i)
        else:
            bank += b
            idx += i
    if LG == "fa":
        write_json("bank.json", bank)
    write_json(f"index{t}.json", idx)
    return n


def candles():
    """Fallback candles for the lab, fetched at build time (the browser tries Binance live first).
    Visitors whose network blocks Binance still get history served from entekhab.net itself."""
    try:
        import requests
    except Exception:  # noqa: BLE001
        return 0
    n = 0
    for sym in ("BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT"):
        for iv in ("1d", "4h", "1h"):
            try:
                r = requests.get("https://data-api.binance.vision/api/v3/klines", params={"symbol": sym, "interval": iv, "limit": 1000}, timeout=20)
                r.raise_for_status()
                k = [[int(x[0]), float(x[1]), float(x[2]), float(x[3]), float(x[4]), round(float(x[5]), 3)] for x in r.json()]
                if len(k) > 100:
                    write_json(f"k_{sym}_{iv}.json", k)
                    n += 1
            except Exception as ex:  # noqa: BLE001
                print("academy candles:", sym, iv, ex)
                if not n:
                    return 0  # network unreachable — don't wait on every symbol
    return n


def ckb_faculties(F):
    """the faculties as the Kurdish pages see them: Kurdish title, courses, lessons and project where there are any"""
    out = []
    for f in F:
        m = f["mod"]
        if f["id"] not in KU_FACS:
            out.append(f)
            continue
        k = f.get("ckb", {})
        ls = {L["id"]: L for L in m.CKB}
        courses = [{**c, "title": c.get("ckb", c["title"]), "lessons": [ls[L["id"]] for L in c["lessons"]]} for c in f["courses"]]
        out.append({**f, "title": k.get("title", f["title"]), "summary": k.get("summary", f["summary"]), "outcome": k.get("outcome", f["outcome"]),
                    "courses": courses, "lessons": [L for c in courses for L in c["lessons"]],
                    "project": getattr(m, "PROJECT_CKB", f["project"])})
    return out


def build_ckb(F):
    """Kurdish (Sorani) pages for the faculties that have them (ODM, the Atlas): /ckb/academy/<fid>/… (scripts/krd_paths.py then moves
    them to /krd/academy/<fid>/…). Progress is shared with the Persian pages: same lesson ids, same localStorage."""
    global LG
    LG = "ckb"
    try:
        FK = ckb_faculties(F)
        M = acmap(FK)
        write_map(M)
        urls = []
        for f in FK:
            if f["id"] not in KU_FACS:
                continue
            titles = {L["id"]: L["title"] for L in f["lessons"]}
            ls = f["lessons"]
            for i, L in enumerate(ls):
                urls.append(lesson_page(f, L, (f["id"], ls[i - 1]) if i else None, (f["id"], ls[i + 1]) if i + 1 < len(ls) else None, M, titles))
            urls.append(faculty_page(f, M))
        data_files(FK)
        return urls
    finally:
        LG = "fa"


def forwards(F):
    """a page at every address a lesson had before it changed faculty, Persian and Kurdish, sending visitor and search
    engine to where the lesson is now (academy_content/moves.py)"""
    titles = {L["id"]: L["title"] for f in F for L in f["lessons"]}
    n = 0
    for old, new in MV.MOVED.items():
        of, nf = old.split("-")[0], new.split("-")[0]
        to = [(f"academy/{of}/{old}", f"/academy/{nf}/{new}/", "fa")]
        if nf in KU_FACS:
            to += [(f"{b}/academy/{of}/{old}", f"/krd/academy/{nf}/{new}/", "ckb") for b in ("krd", "ckb")]
        for path, url, lang in to:
            d = os.path.join(BP.ROOT, *path.split("/"))
            os.makedirs(d, exist_ok=True)
            with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as fh:
                fh.write(krd_paths.stub(SITE + url, titles[new], lang=lang))
            n += 1
    return n


def build():
    KU_FACS.clear()
    KU_FACS.update(ku_facs())
    F = ordered()
    M = acmap(F)
    write_map(M)
    urls = [home_page(F, M)]
    titles = {L["id"]: L["title"] for f in F for L in f["lessons"]}
    seq = [(f["id"], L) for f in F for L in f["lessons"]]
    for i, (fid, L) in enumerate(seq):
        f = next(x for x in F if x["id"] == fid)
        urls.append(lesson_page(f, L, seq[i - 1] if i else None, seq[i + 1] if i + 1 < len(seq) else None, M, titles))
    for f in F:
        urls.append(faculty_page(f, M))
    urls.append(simple_page("academy/me/", "داشبورد دانشجو — آکادمی کریپتو", "پیشرفت، نمرات، مهارت‌ها، نقاط ضعف، نشان‌ها و گواهی‌های شما در آکادمی کریپتو",
                            "داشبورد من", '<div id="ac" data-page="me"><h1>📊 داشبورد دانشجو</h1><div id="acMe"><p class="note">در حال بارگذاری…</p></div></div>', M))
    urls.append(simple_page("academy/review/", "مرور هوشمند — آکادمی کریپتو", "مرور فاصله‌دار سؤال‌هایی که اشتباه زده‌اید یا موعد تکرارشان رسیده است",
                            "مرور هوشمند", '<div id="ac" data-page="review"><h1>🔁 مرور هوشمند</h1><p class="txt">تکرار فاصله‌دار: سؤال‌هایی که اشتباه زده‌اید فوراً، و سؤال‌هایی که درست زده‌اید با فاصلهٔ ۱، ۳، ۷، ۱۶ و ۳۵ روز دوباره می‌آیند تا فراموش نشوند.</p><div id="acRev" class="ac-quiz"></div></div>', M))
    urls.append(simple_page("academy/placement/", "آزمون تعیین سطح — آکادمی کریپتو", "اگر از قبل با کریپتو آشنایید، با آزمون تعیین سطح دانشکده‌هایی را که بلدید رد کنید",
                            "آزمون تعیین سطح", '<div id="ac" data-page="placement"><h1>🧭 آزمون تعیین سطح</h1><p class="txt">برای هر دانشکدهٔ منتشرشده ۶ سؤال سناریومحور می‌آید. '
                            'اگر در یک دانشکده دست‌کم ۵ از ۶ پاسخ درست بدهید، آن دانشکده «معاف با آزمون» می‌شود و دانشکدهٔ بعدی باز می‌شود. '
                            'معافیت جای گواهی را نمی‌گیرد؛ برای گواهی باید آزمون جامع و پروژهٔ همان دانشکده را بگذرانید.</p><div id="acPl" class="ac-quiz"></div></div>', M))
    urls.append(glossary_page(F, M))
    urls.append(lab_page(M))
    urls += build_ckb(F)
    nb, ni = data_files(F)
    nf = forwards(F)
    nc = candles()
    print(f"academy pages: {len(urls)} · forwards {nf} · bank {nb} · index {ni} · candle files {nc}")
    return urls


if __name__ == "__main__":
    build()
