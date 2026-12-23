#!/usr/bin/env python3
"""Writes the page shell of each Bitcoin Arcade game: games/<id>/index.html — «هفت بازی، ۲۱ بیت‌کوین».
Author: Omid Dabbaghchi Mokri

The game itself is games/<id>/game.js on the shared engine assets/arcade/{core,kit}.js; three.js is a trimmed copy in the
same folder. The shell has its own strict CSP: scripts only from this site, no other host, no camera, no microphone.
Run it after changing GAMES, VER or the shell; the pages are committed (they are static, like /station/).
/games/ itself is built by scripts/build_games.py, which reads GAMES from here."""
import html
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VER = "1"      # raise with every change to assets/arcade/ or a game (also the ?v= of the imports, see stamp())
SITE = "https://entekhab.net"


def T(fa, ckb, kmr, ar, en):
    return {"fa": fa, "ckb": ckb, "kmr": kmr, "ar": ar, "en": en}


GAMES = [
    {"id": "pass", "code": "HALVING PASS",
     "t": T("گردنهٔ هاوینگ", "گەدووکی هاڤینگ", "Gerdena Halving", "ممر التنصيف", "Halving Pass"),
     "d": T("با دریفت از پیچ‌های زاگرس پایین برو. از هر دروازهٔ هاوینگ که بگذری، پاداش هر سکه نصف می‌شود.",
            "بە دریفت لە پێچەکانی زاگرۆسەوە بڕۆ خوارێ. لە هەر دەروازەیەکی هاڤینگ تێپەڕیت، پاداشتی هەر سکەیەک نیوە دەبێت.",
            "Bi drîftê ji pêçên Zagrosê dakeve. Li her deriyê halvingê, xelata her sikkeyê dibe nîv.",
            "انزلق عبر منعطفات زاغروس. عند كل بوابة تنصيف تنخفض مكافأة كل عملة إلى النصف.",
            "Drift down the hairpins of the Zagros. At every halving gate, the reward per coin is cut in half.")},
    {"id": "coin", "code": "ROLLING COIN",
     "t": T("سکهٔ غلتان", "سکەی غلۆر", "Sikkeya Gêr", "العملة المتدحرجة", "Rolling Coin"),
     "d": T("تو خود سکه‌ای. از قلهٔ زمستان کریپتو تا درهٔ بهار غلت بزن و از بهمن ترس جلو بمان.",
            "تۆ خودی سکەکەیت. لە لووتکەی زستانی کریپتۆوە تا دۆڵی بەهار غلۆر ببەوە و لە پێش ڕنووی ترسەوە بمێنە.",
            "Tu bi xwe sikke yî. Ji lûtkeya zivistana krîpto heta geliyê biharê gêr bibe û li pêşiya aşîta tirsê bimîne.",
            "أنت العملة نفسها. تدحرج من قمة شتاء الكريبتو إلى وادي الربيع وابقَ أمام انهيار الخوف.",
            "You are the coin. Roll from the peak of crypto winter to the valley of spring, ahead of the avalanche of fear.")},
    {"id": "chain", "code": "THE CHAIN",
     "t": T("زنجیره", "زنجیرە", "Zincîr", "السلسلة", "The Chain"),
     "d": T("پارکور اول‌شخص روی بلوک‌های معلق. بدو، از دیوار بگذر، شتاب بگیر و زنجیره را تا آخرین بلوک ادامه بده.",
            "پارکۆری یەکەم کەس لەسەر بلۆکە هەڵواسراوەکان. ڕابکە، بەسەر دیواردا بڕۆ، خێرا ببە و زنجیرەکە تا دوا بلۆک درێژە پێ بدە.",
            "Parkûra kesê yekem li ser blokên daliqandî. Bireve, li ser dîwaran here, bilez bibe û zincîrê heta bloka dawî bidomîne.",
            "باركور بمنظور الشخص الأول فوق كتل معلّقة. اركض، اعبر الجدران، انطلق وأكمل السلسلة حتى آخر كتلة.",
            "First-person parkour over floating blocks. Run, ride the walls, surge, and carry the chain to its last block.")},
    {"id": "torch", "code": "NEWROZ TORCH",
     "t": T("مشعل نوروز", "مەشخەڵی نەورۆز", "Meşaleya Newrozê", "شعلة نوروز", "Newroz Torch"),
     "d": T("آتش را از کوچه‌های روستای پلکانی به قله برسان، پیش از آن‌که دیوار توفان خاموشش کند.",
            "ئاگرەکە لە کۆڵانەکانی گوندی پلەپلەوە بگەیەنە لووتکە، پێش ئەوەی دیواری گەردەلوول بیکوژێنێتەوە.",
            "Agir ji kolanên gundê pêlekanî bigihîne lûtkeyê, berî ku dîwarê bagerê wî bitefîne.",
            "أوصل النار عبر أزقة القرية المدرّجة إلى القمة قبل أن يطفئها جدار العاصفة.",
            "Carry the fire through a stepped mountain village to the summit before the wall of storm puts it out.")},
    {"id": "sea", "code": "LIQUIDITY SEA",
     "t": T("دریای نقدینگی", "دەریای نەختینەیی", "Deryaya Lîkîdîteyê", "بحر السيولة", "Liquidity Sea"),
     "d": T("ناخدای کشتی خودت باش. باد را بگیر، پهلو بده، توپ‌ها را شلیک کن و گنج نهنگ‌ها را از آب بگیر.",
            "کاپتنی کەشتییەکەی خۆت بە. با بگرە، لا بدە، تۆپەکان بتەقێنە و گەنجی نەهەنگەکان لە ئاو دەربهێنە.",
            "Bibe kaptanê keştiya xwe. Bayê bigire, kêleka xwe bide, topan biavêje û xezîneya balînan ji avê derxe.",
            "كن قبطان سفينتك. خذ الريح، أدر جانبك، أطلق المدافع والتقط كنز الحيتان من الماء.",
            "Captain your own ship. Take the wind, turn your side, fire the cannons and lift the whales’ treasure from the water.")},
    {"id": "node", "code": "NODE KEEPER",
     "t": T("نگهبان نود", "پاسەوانی نۆد", "Parêzgerê Nodê", "حارس العقدة", "Node Keeper"),
     "d": T("سه نود، یک تفنگ پالسی و موج پهپادهای حملهٔ ۵۱٪. شبکه را تا بلوک آخر روشن نگه دار.",
            "سێ نۆد، تفەنگێکی پاڵسی و شەپۆلی درۆنەکانی هێرشی ٥١٪. تۆڕەکە تا دوا بلۆک بە داگیرساوی بهێڵەوە.",
            "Sê nod, tifingek pûlsî û pêlên dronên êrîşa 51%. Torê heta bloka dawî vêxistî bihêle.",
            "ثلاث عقد وبندقية نبضية وموجات مسيّرات هجوم 51%. أبقِ الشبكة مضاءة حتى آخر كتلة.",
            "Three nodes, one pulse rifle, and waves of 51%-attack drones. Keep the network lit until the last block.")},
    {"id": "tower", "code": "CONTROLLED FALL",
     "t": T("فروریزش", "داڕمان", "Hilweşîn", "الانهيار", "Controlled Fall"),
     "d": T("برج حباب را با چند خرج انفجاری مهندسی‌شده پایین بیاور؛ گاوصندوق بیت‌کوین باید سالم بنشیند.",
            "تاوەری بڵقەکە بە چەند بارێکی تەقینەوەی ئەندازەکراو بڕووخێنە؛ گەنجینەی بیتکۆینەکە دەبێت بە ساغی بنیشێتەوە.",
            "Birca peqîjokê bi çend teqemeniyên endezyarî hilweşîne; divê xezîneya bitcoinê saxlem dakeve.",
            "أسقط برج الفقاعة ببضع شحنات محسوبة؛ ويجب أن تهبط خزنة البيتكوين سليمة.",
            "Bring the bubble tower down with a few well-placed charges. The bitcoin vault has to land in one piece.")},
]
BY = {g["id"]: g for g in GAMES}


def shell(g, i, wasm=False):
    e = html.escape
    t, d = g["t"]["fa"], g["d"]["fa"]
    url = f"{SITE}/games/{g['id']}/"
    ld = {"@context": "https://schema.org", "@type": "VideoGame", "name": g["t"]["en"], "alternateName": [g["t"][k] for k in ("fa", "ckb", "kmr", "ar")],
          "description": g["d"]["en"], "url": url, "image": f"{SITE}/assets/arcade/posters/{g['id']}.webp", "inLanguage": ["fa", "ckb", "ku", "ar", "en"],
          "gamePlatform": "Web browser", "applicationCategory": "Game", "operatingSystem": "Any", "isAccessibleForFree": True,
          "author": {"@type": "Person", "name": "Omid Dabbaghchi Mokri"}, "publisher": {"@type": "Organization", "name": "entekhab.net", "url": SITE + "/"},
          "isPartOf": {"@type": "CollectionPage", "name": "Bitcoin Arcade", "url": f"{SITE}/games/"}}
    csp = ("default-src 'none'; script-src 'self'" + (" 'wasm-unsafe-eval'" if wasm else "") + "; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; "
           "connect-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'")
    return f"""<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<!-- entekhab.net · Bitcoin Arcade {i}/7. Author: Omid Dabbaghchi Mokri. Written by scripts/build_arcade.py -->
<meta http-equiv="Content-Security-Policy" content="{csp}">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>{e(t)} | بازی بیت‌کوین انتخاب</title>
<meta name="description" content="{e(d)}">
<meta name="author" content="Omid Dabbaghchi Mokri">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="entekhab.net"><meta property="og:url" content="{url}">
<meta property="og:title" content="{e(t)} · {e(g['t']['en'])}"><meta property="og:description" content="{e(d)}">
<meta property="og:image" content="{SITE}/assets/arcade/posters/{g['id']}-og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#050505"><meta name="color-scheme" content="dark">
<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
<link rel="stylesheet" href="/assets/arcade/arcade.css?v={VER}">
<link rel="modulepreload" href="/assets/arcade/three.js"><link rel="modulepreload" href="/assets/arcade/core.js"><link rel="modulepreload" href="/assets/arcade/strings.js"><link rel="modulepreload" href="/assets/arcade/kit.js">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')}</script>
</head>
<body class="arc">
<main id="a-root">
<canvas id="a-c" aria-label="{e(t)}"></canvas>
<div id="a-hud" aria-hidden="true"></div>
<div id="a-touch"></div>
<div id="a-toast" role="status" aria-live="polite"></div>
<div id="a-ui"></div>
<div id="a-load"><div class="c"></div><b>{e(t)}</b><i></i><noscript><p>{e(d)}<br>{e(g['d']['ckb'])}<br>{e(g['d']['ar'])}<br>{e(g['d']['en'])}</p><p><a href="/games/">entekhab.net/games/</a></p></noscript></div>
</main>
<script type="module" src="/games/{g['id']}/game.js"></script>
</body>
</html>
"""


def main():
    only = sys.argv[1:]
    for i, g in enumerate(GAMES, 1):
        d = os.path.join(ROOT, "games", g["id"])
        if not os.path.exists(os.path.join(d, "game.js")) or (only and g["id"] not in only):
            continue
        with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
            f.write(shell(g, i, wasm=g["id"] == "tower"))
        print("arcade:", g["id"])


if __name__ == "__main__":
    main()
