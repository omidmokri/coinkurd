"""
The site's own places in the bot. Author: Omid Dabbaghchi Mokri.

  * "new"     «تازه‌های سایت»: what the site got lately, one line each, and a button per page;
  * "mine"    «فضای من»: the account, the journal, the shared space, the board, the notes and the chat;
  * "station" «جهان انتخاب» and "arcade" the Bitcoin games, in the games group.

A page opens inside Telegram (Web App). My space opens in the browser: Google does not sign anybody in inside another
program's window, and one browser keeps one sign-in for the whole site. Nothing is stored or sent from here.
A new feature of the site: one entry in NEW (newest first, at most ten), nothing else.        Self-test: python3 scripts/bot_site.py
"""
from bot_i18n import pick

SITE = "https://entekhab.net"
BROWSER = {"me", "mail"}                             # these need a sign-in, which Google refuses inside Telegram's window


def M(fa, ckb, kmr, ar, en):
    return {"fa": fa, "ckb": ckb, "kmr": kmr, "ar": ar, "en": en}


# (page, icon, name, one line)
P = {
    "mail": ("/market/", "📧", M("هشدار چارت با ایمیل", "ئاگادارکەرەوەی چارت بە ئیمەیڵ", "Hişyariya grafîkê bi e-nameyê", "تنبيه الرسم عبر البريد", "Chart alerts by e-mail"),
             M("در پنجرهٔ هشدار، بخش «خبر دادن»، ایمیلت را یک بار با کد تأیید کن تا هشدار با سایت بسته هم برسد. ورود به «فضای من» لازم دارد.",
               "لە پەنجەرەی ئاگادارکەرەوەدا ئیمەیڵەکەت جارێک بە کۆد پشتڕاست بکەرەوە، تا ئاگادارکەرەوە بە داخراویی ماڵپەڕیش بگات. چوونەژوورەوەی «بۆشاییی من» پێویستە.",
               "Di pencereya hişyariyê de e-nameya xwe carekê bi kodê piştrast bike; hişyarî gava malper girtî be jî tê. Têketina «Cihê min» pêwîst e.",
               "في نافذة التنبيه أكّد بريدك مرة واحدة برمز، فيصلك التنبيه والموقع مغلق أيضًا. يلزم الدخول إلى «مساحتي».",
               "In the alert window, confirm your address once with a code, and the alert reaches you with the site closed too. Needs a sign-in to My space.")),
    "3d": ("/market/", "🧊", M("بازار سه‌بعدی، تار و پود و جان روند", "بازاڕی سێ‌ڕەهەندی، تان و پۆ و گیانی ڕەوت", "Bazara 3D û mûmên nû", "السوق ثلاثي الأبعاد، السدى واللحمة وحياة الاتجاه", "3D market, Warp and Weft, Trend Life"),
           M("منظره‌ی سه‌بعدی با لایه‌هایی که خودت کم و زیاد می‌کنی، و دو نوع نمودار که فقط اینجا هست.", "دیمەنی سێ‌ڕەهەندی بە چینەکانی کە خۆت کەم و زیادیان دەکەیت، و دوو جۆر چارت کە تەنها لێرە هەن.",
             "Dîmena 3D bi qatên ku tu bi xwe eyar dikî, û du cureyên grafîkê yên tenê li vir.", "مشهد ثلاثي الأبعاد بطبقات تضبطها بنفسك، ونوعان من الرسوم لا يوجدان إلا هنا.", "A 3D view whose layers you set yourself, and two chart types found only here.")),
    "journal": ("/journal/", "📓", M("ژورنال معامله‌گر", "ژۆرناڵی مامەڵەکار", "Rojnivîska bazirganiyê", "سجل التداول", "Trade journal"),
                M("فایل صرافی‌ات را بیاور و کارنامه، پلی‌بوک و پلن خودت را ببین.", "فایلی ئاڵوگۆڕگەکەت بهێنە و کارنامە، پلەیبووک و پلانی خۆت ببینە.", "Pelê borsaya xwe bîne û karname, playbook û plana xwe bibîne.",
                  "أحضر ملف منصتك وشاهد سجلك وخططك.", "Bring your exchange's file and see your record, playbooks and plans.")),
    "floor": ("/floor/", "🤝", M("فضای مشترک تریدرها", "فەزای هاوبەشی بازرگانان", "Cihê hevpar ê bazirganan", "مساحة المتداولين المشتركة", "Traders' shared space"),
              M("پلی‌بوک، پلن و اتاق زنده، همه به R و بدون مبلغ.", "پلەیبووک، پلان و ژووری زیندوو، هەمووی بە R و بێ بڕی پارە.", "Playbook, plan û odeyên zindî, hemû bi R û bê mîqdar.",
                "خطط وغرف مباشرة، كلها بوحدة R ومن دون مبالغ.", "Playbooks, plans and live rooms, all in R and with no amounts.")),
    "board": ("/board/", "🖊", M("تختهٔ طراحی کلاس", "تەختەی وێنەکێشانی وانە", "Texteya dersê", "سبورة الدرس", "Class drawing board"),
              M("تختهٔ بی‌نهایت با ده جور قلم، چارت واقعی و کلاس زنده با شاگردها.", "تەختەی بێسنوور بە دە جۆر پێنووس، چارتی ڕاستەقینە و وانەی زیندوو لەگەڵ خوێندکاران.",
                "Texteyek bêdawî bi deh cure pênûsan, grafîkên rastîn û dersa zindî.", "سبورة بلا حدود بعشرة أقلام ورسوم حقيقية ودرس مباشر مع الطلاب.", "An endless board with ten pens, real charts and a live class with your students.")),
    "station": ("/station/", "🌕", M("جهان انتخاب", "جیهانی ئینتیخاب", "Cîhana Entekhab", "عالم انتخاب", "Entekhab world"),
                M("پایگاهی روی ماه که خودت روشنش می‌کنی: شش مأموریت، ماه‌نورد و بلوک‌های واقعی بیت‌کوین.", "بنکەیەک لەسەر مانگ کە خۆت دایدەگیرسێنیت: شەش ئەرک، مانگڕەو و بلۆکی ڕاستەقینەی بیتکۆین.",
                  "Binkeyek li ser Heyvê ku tu bi xwe vêdixî: şeş erk, gerok û blokên rastîn ên Bitcoinê.", "قاعدة على القمر تضيئها بنفسك: ست مهمات وعربة قمرية وكتل بيتكوين حقيقية.",
                  "A base on the Moon that you light up: six missions, a rover and real Bitcoin blocks.")),
    "academy": ("/academy/", "🎓", M("دوره‌های ODM و اطلس در آکادمی", "خولەکانی ODM و ئەتڵەس لە ئەکادیمیا", "Dersên ODM û Atlasê li Akademiyê", "دورتا ODM والأطلس في الأكاديمية", "ODM and Atlas courses in the Academy"),
                M("۱۳ دانشکده از صفر تا حرفه‌ای، با آزمون و شبیه‌ساز.", "١٣ کۆلێژ لە سفرەوە تا پرۆفیشناڵ، بە تاقیکردنەوە و سیمولەیتەر.", "13 fakulte ji sifirê heta pisporiyê, bi azmûn û simulator.",
                  "١٣ كلية من الصفر إلى الاحتراف مع اختبارات ومحاكٍ.", "13 faculties, zero to pro, with quizzes and a simulator.")),
    "keys": ("/safety/passwords/", "🔐", M("نگهداری امن رمزها", "پاراستنی وشە نهێنییەکان", "Parastina şîfreyan", "حفظ كلمات المرور", "Keeping passwords safe"),
             M("راهنمای قدم‌به‌قدم KeePassXC: نصب، استفاده و پشتیبان‌گیری.", "ڕێنمایی هەنگاو بە هەنگاوی KeePassXC: دامەزراندن، بەکارهێنان و پاشەکەوت.", "Rêbera KeePassXC gav bi gav: sazkirin, bikaranîn û kopî.",
               "دليل KeePassXC خطوة بخطوة: التثبيت والاستخدام والنسخ الاحتياطي.", "KeePassXC step by step: install, use and back up.")),
    "apps": ("/app/", "🛡", M("امنیت در برنامه‌ی ویندوز و افزونه", "ئاسایش لە بەرنامەی ویندۆز و پێوەکراو", "Ewlehî di Windows û pêvekê de", "الأمان في برنامج ويندوز والإضافة", "Security in the Windows app and the extension"),
             M("پنجره‌ی امنیت کامپیوتر، و هشدار سایت‌های فیشینگ پیش از باز شدن.", "پەنجەرەی ئاسایشی کۆمپیوتەر، و ئاگادارکردنەوە لە ماڵپەڕی فیشینگ پێش کرانەوە.", "Pencereya ewlehiya komputerê û hişyariya malperên phishingê berî vebûnê.",
               "نافذة أمان الحاسوب، وتحذير من مواقع التصيد قبل فتحها.", "A security window for the computer, and a warning before a phishing site opens.")),
    "trader": ("/trader/", "🪜", M("مسیر تریدر: چهار سطح", "ڕێڕەوی بازرگان: چوار ئاست", "Riya bazirgan: çar ast", "مسار المتداول: أربعة مستويات", "The trader's path: four levels"),
               M("از مبتدی تا فوق‌حرفه‌ای، هر کدام با زبان خودش.", "لە سەرەتاییەوە تا زۆر پرۆفیشناڵ، هەریەکە بە زمانی خۆی.", "Ji destpêkê heta super-pro, her yek bi zimanê xwe.", "من المبتدئ إلى الخبير، كلٌّ بلغته.", "Beginner to super-pro, each in its own words.")),
    "me": ("/me/", "👤", M("فضای من", "بۆشاییی من", "Cihê min", "مساحتي", "My space"),
           M("واچ‌لیست، هشدارها، معاملهٔ آزمایشی و چیدمان چارت‌هایت؛ با ورود، روی هر دستگاهی همان‌ها را داری.", "لیستی چاودێری، ئاگادارکەرەوە، مامەڵەی تاقیکاری و ڕێکخستنی چارتەکانت؛ بە چوونەژوورەوە لەسەر هەر ئامێرێک هەمان شتت هەیە.",
             "Lîsteya çavdêriyê, hişyarî, bazirganiya ceribandinê û rêzkirina grafîkan; bi têketinê li ser her amûrê heman tişt.", "قائمة المتابعة والتنبيهات والتداول التجريبي وترتيب رسومك؛ وبعد الدخول تجدها على كل جهاز.",
             "Watchlist, alerts, paper trading and your chart layouts; sign in and they are there on every device.")),
    "notes": ("/notes/", "📝", M("یادداشت‌های من", "تێبینییەکانم", "Têbîniyên min", "ملاحظاتي", "My notes"),
              M("دفترچه‌ای که در همهٔ صفحه‌ها همراهت است.", "دەفتەرێک کە لە هەموو پەڕەکان لەگەڵتە.", "Defterek ku li her rûpelê bi te re ye.", "دفتر يرافقك في كل صفحة.", "The note pad that follows you on every page.")),
    "chat": ("/chat/", "💬", M("چت انتخاب", "چاتی ئینتیخاب", "Çata Entekhab", "دردشة انتخاب", "Entekhab Chat"),
             M("گفت‌وگوی ناشناس بر اساس مکان؛ بدون حساب و شماره.", "گفتوگۆی بێناو بەپێی شوێن؛ بێ هەژمار و ژمارە.", "Sohbeta bênav li gorî cih; bê hesab û hejmar.", "دردشة مجهولة حسب المكان؛ بلا حساب ولا رقم.", "Anonymous chat by place; no account and no phone number.")),
    "games": ("/games/", "🎮", M("بازی‌های بیت‌کوین", "یارییەکانی بیتکۆین", "Lîstikên Bitcoinê", "ألعاب البيتكوين", "Bitcoin games"),
              M("هفت بازی سه‌بعدی با گاوصندوق ۲۱ بیت‌کوین، و یک بازی آموزشی ترید؛ رایگان و بدون پول واقعی.", "حەوت یاریی سێ‌ڕەهەندی بە گەنجینەی ٢١ بیتکۆین، و یارییەکی فێرکاریی ترەید؛ بێبەرامبەر و بەبێ پارەی ڕاستەقینە.",
                "Heft lîstikên 3D bi kaseya 21 Bitcoinan û lîstikek fêrkirina bazirganiyê; belaş û bê pereyê rastîn.", "سبع ألعاب ثلاثية الأبعاد بخزنة ٢١ بيتكوين ولعبة لتعلّم التداول؛ مجانية وبلا مال حقيقي.",
                "Seven 3D games with a 21-bitcoin vault, and a game that teaches trading; free, with no real money.")),
}
NEW = ["mail", "apps", "keys", "station", "3d", "board", "journal", "floor", "academy", "trader"]     # newest first
MINE = ["me", "journal", "floor", "board", "notes", "chat"]
PAGES = {"new": NEW, "mine": MINE, "station": ["station"], "arcade": ["games"]}
SITE_PATH = {"new": "/", "mine": "/me/", "station": "/station/", "arcade": "/games/"}

TXT = {
    "new": M("🆕 <b>تازه‌های سایت</b>", "🆕 <b>نوێیەکانی ماڵپەڕ</b>", "🆕 <b>Nûyên malperê</b>", "🆕 <b>جديد الموقع</b>", "🆕 <b>New on the site</b>"),
    "mine": M("👤 <b>فضای من و کارهای من</b>", "👤 <b>بۆشاییی من و کارەکانم</b>", "👤 <b>Cihê min û karên min</b>", "👤 <b>مساحتي وأعمالي</b>", "👤 <b>My space and my work</b>"),
    "mine_note": M("«فضای من» در مرورگر باز می‌شود تا ورود با گوگل یا گیت‌هاب کار کند؛ بقیه همین‌جا داخل تلگرام.", "«بۆشاییی من» لە وێبگەڕ دەکرێتەوە تا چوونەژوورەوە بە گووگڵ یان گیت‌هەب کار بکات؛ ئەوانی تر هەر لێرە لەناو تێلێگرام.",
                   "«Cihê min» di gerokê de vedibe da ku têketina bi Google an GitHub bixebite; yên din li vir di Telegramê de.", "تُفتح «مساحتي» في المتصفح ليعمل الدخول بحساب Google أو GitHub؛ والباقي هنا داخل تيليغرام.",
                   "My space opens in your browser, so signing in with Google or GitHub works; the rest opens here inside Telegram."),
    "web": M("🌐 باز کردن در مرورگر", "🌐 کردنەوە لە وێبگەڕ", "🌐 Di gerokê de veke", "🌐 افتح في المتصفح", "🌐 Open in the browser"),
}


def button(k, lang):
    path, ic, name, _ = P[k]
    url = SITE + path
    return {"text": f"{ic} {pick(name, lang)}"[:60], **({"url": url} if k in BROWSER else {"web_app": {"url": url}})}


def section(key, lang):
    if key in ("station", "arcade"):
        _, ic, name, line = P[PAGES[key][0]]
        return f"{ic} <b>{pick(name, lang)}</b>\n\n{pick(line, lang)}"
    out = [pick(TXT[key], lang)]
    for k in PAGES[key]:
        _, ic, name, line = P[k]
        out.append(f"{ic} <b>{pick(name, lang)}</b>\n{pick(line, lang)}")
    if key == "mine":
        out.append("<i>" + pick(TXT["mine_note"], lang) + "</i>")
    return "\n\n".join(out)


def open_rows(key, lang):
    ks = PAGES[key]
    if len(ks) == 1:
        return [[button(ks[0], lang)], [{"text": pick(TXT["web"], lang), "url": SITE + P[ks[0]][0]}]]
    long = any(len(pick(P[k][2], lang)) > 17 for k in ks)          # two short names share a row, long ones keep their own
    step = 1 if long and key == "new" else 2
    b = [button(k, lang) for k in ks]
    return [b[i:i + step] for i in range(0, len(b), step)]


if __name__ == "__main__":
    import os
    import re
    bad = 0
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    import chrome as C
    menu = {h for c in C.NAV for h, *_ in c["items"]}
    for k, (path, ic, name, line) in P.items():
        if path not in menu:
            print("FAIL not in the site's menu:", path)
            bad += 1
        for d in (name, line):
            if set(d) != {"fa", "ckb", "kmr", "ar", "en"} or not all(d.values()):
                print("FAIL languages", k)
                bad += 1
            if re.search(r"[؀-ۿ]", d["en"] + d["kmr"]) or not re.search(r"[؀-ۿ]", d["fa"]) or re.search(r"[ڕڵێۆە]", d["fa"] + d["ar"]) or "—" in "".join(d.values()):
                print("FAIL letters", k, d)
                bad += 1
    for lang in ("fa", "ckb", "kmr", "ar", "en"):
        for key in PAGES:
            s, rows = section(key, lang), open_rows(key, lang)
            if len(s) > 4000 or s.count("<b>") != s.count("</b>") or not rows or any(len(r) > 2 for r in rows):
                print("FAIL", lang, key, len(s))
                bad += 1
            for b in (x for r in rows for x in r):
                u = b.get("url") or b["web_app"]["url"]
                if not u.startswith(SITE + "/") or ("web_app" in b and u.endswith("/me/")):
                    print("FAIL button", b)
                    bad += 1
    print(f"bot_site self-test: {bad} failures")
    raise SystemExit(1 if bad else 0)
