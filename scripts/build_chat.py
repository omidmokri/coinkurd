#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
/chat/ — Entekhab Chat: anonymous chat by place, in the browser. No account, no phone number, no server of ours:
messages travel over public free Nostr relays, location channels by area code (geohash), private messages
end-to-end encrypted (NIP-17 / NIP-44). Asked for by the owner on 2026-12-21.

  * assets/chat/noble.js   secp256k1, SHA-256, HMAC, HKDF, ChaCha20 (the noble libraries, MIT)
  * assets/chat/core.js    the protocol: events, keys, encryption, relay pool (no DOM, reusable by the apps)
  * assets/chat/chat.js    the page; assets/chat/chat.css its look
  * data/chat/relays.json  the public relays and their places (scripts/chat_relays.py; refreshed by a scheduled job)
  * assets/chat/cashu.js   the cashu-ts library (MIT), for the optional ecash wallet; assets/chat/wallet.js its screen
  * assets/chat/THIRD_PARTY.txt  licences
Tests: node tests/test_chat.js        Build: python3 scripts/build_chat.py
"""

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "chat", "index.html")
CSS = "assets/chat/chat.css"
JS = ("assets/chat/noble.js", "assets/chat/core.js", "assets/chat/chat.js")
# ui2.js, nx.js and deep.js (and their CSS) are written by chrome.UI2_TAG, which sits in the CSP meta of the head;
# listing them here too loaded them twice: two menu buttons and a header wider than a phone (Omid Dabbaghchi Mokri, 2026-12-22)
SITE_SCRIPTS = ("chrome.js",)

# preset channels: places most of the site's readers know (city-sized channels, written as "from afar")
CITIES = [
    ("سلیمانیه", "سلێمانی", "Sulaymaniyah", 35.5617, 45.4329),
    ("اربیل", "هەولێر", "Erbil", 36.1911, 44.0092),
    ("دهوک", "دهۆک", "Duhok", 36.8669, 42.9503),
    ("کرکوک", "کەرکووک", "Kirkuk", 35.4681, 44.3922),
    ("حلبچه", "هەڵەبجە", "Halabja", 35.1778, 45.9861),
    ("سنندج", "سنە", "Sanandaj", 35.3219, 46.9862),
    ("مهاباد", "مەهاباد", "Mahabad", 36.7631, 45.7222),
    ("کرمانشاه", "کرماشان", "Kermanshah", 34.3142, 47.0650),
    ("ارومیه", "ورمێ", "Urmia", 37.5527, 45.0761),
    ("سقز", "سەقز", "Saqqez", 36.2499, 46.2735),
    ("بانه", "بانە", "Baneh", 35.9975, 45.8853),
    ("مریوان", "مەریوان", "Marivan", 35.5269, 46.1760),
    ("تهران", "تاران", "Tehran", 35.6892, 51.3890),
    ("قامشلی", "قامشلۆ", "Qamishli", 37.0522, 41.2297),
    ("دیاربکر", "ئامەد", "Diyarbakir", 37.9144, 40.2306),
    ("استانبول", "ئەستەنبوڵ", "Istanbul", 41.0082, 28.9784),
    ("برلین", "بەرلین", "Berlin", 52.5200, 13.4050),
    ("لندن", "لەندەن", "London", 51.5072, -0.1276),
]


def tri(fa, ckb, en, tag="span", cls=""):
    """one piece of text in the site's three page languages ([data-lang] blocks; Persian shows before any script)"""
    c = f' class="{cls}"' if cls else ""
    return (f'<{tag}{c} data-lang="fa">{fa}</{tag}><{tag}{c} data-lang="ckb" hidden>{ckb}</{tag}>'
            f'<{tag}{c} data-lang="en" lang="en" dir="ltr" hidden>{en}</{tag}>')


def page():
    import chrome                       # here, not at the top: chrome.py imports page builders for its menu
    import build_swap as SW
    title = "چت انتخاب: گفت‌وگوی ناشناس و رمزنگاری‌شده بر اساس مکان | entekhab.net"
    desc = ("چت انتخاب: با آدم‌های شهر و منطقهٔ خودتان گفت‌وگو کنید؛ بدون ثبت‌نام، بدون شماره تلفن و بدون سرور مرکزی. "
            "پیام خصوصی رمزنگاری‌شدهٔ سرتاسری، فارسی و کوردی.")
    styles = f'<link rel="stylesheet" href="/assets/chrome.css?v={chrome.VER}">'
    vers = {"ui2.js": chrome.UI2_VER, "nx.js": chrome.NX_VER, "deep.js": chrome.DEEP_VER, "chrome.js": chrome.VER}
    own = "".join(f'<script src="/{j}{SW.ver(j)}" integrity="{SW.sri(j)}" defer></script>' for j in JS)
    scripts = own + "".join(f'<script src="/assets/{f}?v={vers[f]}" defer></script>' for f in SITE_SCRIPTS)
    css = f'<link rel="stylesheet" href="/{CSS}{SW.ver(CSS)}" integrity="{SW.sri(CSS)}">'
    P = parts()
    cfg, chat, side, welcome, menu = P["cfg"], P["chat"], P["side"], P["welcome"], P["menu"]
    doc = f"""<!doctype html><html lang="fa" dir="rtl" data-csp="relays"><head><meta charset="utf-8">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width,initial-scale=1,interactive-widget=resizes-content">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="https://entekhab.net/chat/">
<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}"><meta property="og:url" content="https://entekhab.net/chat/"><meta property="og:site_name" content="entekhab.net">
<meta property="og:image" content="https://entekhab.net/assets/og.jpg"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f7931a">{chrome.FONTS}
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48"><link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32.png"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
{styles}{css}
<script type="application/json" id="ch-cfg">{cfg}</script>{wallet_assets()}
</head><body class="ch-body">
{chrome.header("fa")}
<main class="ch-wrap" id="ch-main">
<div class="ch-hero">
<h1>{tri("چت انتخاب", "چاتی ئینتیخاب", "Entekhab Chat")}</h1>
<p class="ch-lead">{tri("با آدم‌های شهر و منطقهٔ خودتان گفت‌وگو کنید؛ بدون ثبت‌نام، بدون شماره تلفن و بدون سرور مرکزی. پیام‌های خصوصی سرتاسری رمزنگاری می‌شوند.",
                         "لەگەڵ خەڵکی شار و ناوچەکەی خۆت گفتوگۆ بکە؛ بێ تۆمارکردن، بێ ژمارەی تەلەفۆن و بێ سێرڤەری ناوەندی. نامە تایبەتەکان لە سەرەوە تا خوارەوە نهێنی دەکرێن.",
                         "Talk with people in your own city and area; no sign-up, no phone number and no central server. Private messages are end-to-end encrypted.")}</p>
</div>
{nojs()}
<div class="ch-app" id="ch-app" hidden>
{chat}
{side}
<div class="ch-scrim" id="ch-scrim" aria-hidden="true"></div>
</div>
{welcome}
{menu}
<section class="ch-about">
<h2>{tri("چطور کار می‌کند", "چۆن کار دەکات", "How it works")}</h2>
<ul>
<li>{tri("هر ناحیه یک کانال عمومی دارد: منطقه، استان، شهر و محله. هرچه کانال کوچک‌تر باشد، آدم‌هایش به شما نزدیک‌ترند.",
          "هەر ناوچەیەک کەناڵێکی گشتیی هەیە: هەرێم، پارێزگا، شار و گەڕەک. تا کەناڵەکە بچووکتر بێت، خەڵکەکەی لێت نزیکترن.",
          "Every area has a public channel: region, province, city and neighbourhood. The smaller the channel, the closer its people are to you.")}</li>
<li>{tri("پیام‌ها از راه رله‌های عمومی و رایگان شبکهٔ Nostr می‌روند و جایی ذخیره نمی‌شوند؛ پیام‌های کانال فقط برای کسانی است که همان لحظه آنلاین‌اند.",
          "نامەکان بە ڕێگەی ڕیلە گشتی و بێبەرامبەرەکانی تۆڕی Nostr دەڕۆن و لە هیچ شوێنێک پاشەکەوت ناکرێن؛ نامەکانی کەناڵ تەنها بۆ ئەوانەن کە لەو کاتەدا سەرهێڵن.",
          "Messages travel through public, free relays of the Nostr network and are not stored; channel messages reach only the people online at that moment.")}</li>
<li>{tri("پیام خصوصی با رمزنگاری سرتاسری (NIP-44) بسته‌بندی می‌شود؛ حتی رله‌ها نمی‌بینند چه کسی به چه کسی چه نوشته است.",
          "نامەی تایبەت بە نهێنیکردنی سەرتاسەری (NIP-44) دادەپۆشرێت؛ تەنانەت ڕیلەکانیش نابینن کێ چی بۆ کێ نووسیوە.",
          "Private messages are sealed with end-to-end encryption (NIP-44); not even the relays can see who wrote what to whom.")}</li>
<li>{tri("حساب کاربری وجود ندارد. کلیدها فقط در همین مرورگر می‌مانند و دکمهٔ «پاک کردن همه‌چیز» همه را از بین می‌برد.",
          "هەژماری بەکارهێنەر نییە. کلیلەکان تەنها لەم وێبگەڕەدا دەمێننەوە و دوگمەی «سڕینەوەی هەموو شتێک» هەموویان لەناو دەبات.",
          "There is no account. The keys stay only in this browser, and the \u201cErase everything\u201d button destroys them all.")}</li>
<li>{tri("مراقب باشید: کانال‌ها عمومی‌اند. اطلاعات شخصی، رمز یا عبارت بازیابی کیف پول را هرگز ننویسید و به لینک‌های ناشناس اعتماد نکنید.",
          "ئاگاداربە: کەناڵەکان گشتین. هەرگیز زانیاریی کەسی، وشەی نهێنی یان ڕستەی گەڕاندنەوەی جزدان مەنووسە و متمانە بە بەستەرە نەناسراوەکان مەکە.",
          "Take care: channels are public. Never write personal details, passwords or a wallet's recovery phrase, and do not trust unknown links.")}</li>
</ul>
<p class="ch-src"><a href="/assets/chat/THIRD_PARTY.txt">{tri("مجوز کتابخانه‌ها", "مۆڵەتی کتێبخانەکان", "Library licences")}</a></p>
</section>
</main>
{chrome.bottom("fa")}{chrome.footer("fa")}
{scripts}
</body></html>
"""
    return doc


GUIDE = [
    ("💬", ("چت انتخاب چیست؟", "چاتی ئینتیخاب چییە؟", "What is Entekhab Chat?"), [
        ("جایی برای گپ زدن با آدم‌های شهر و منطقهٔ خودتان، مثل یک میدان شهر آنلاین: سؤال بپرسید، خبر محل را بگویید، هم‌شهری پیدا کنید.",
         "شوێنێک بۆ قسەکردن لەگەڵ خەڵکی شار و ناوچەکەت، وەک گۆڕەپانێکی ئۆنلاینی شار: پرسیار بکە، هەواڵی ناوچە بڵێ، هاوشاری بدۆزەرەوە.",
         "A place to talk with people in your own city and area, like an online town square: ask questions, share local news, meet neighbours."),
        ("هم کانال عمومی دارد و هم پیام خصوصی رمزنگاری‌شده.", "هەم کەناڵی گشتیی هەیە و هەم نامەی تایبەتی نهێنیکراو.", "It has public channels and encrypted private messages."),
    ]),
    ("🔑", ("چرا ثبت‌نام و شماره لازم نیست؟", "بۆچی تۆمارکردن و ژمارە پێویست نییە؟", "Why no account or phone number?"), [
        ("مرورگر شما یک کلید مخفی برایتان می‌سازد و همان کلید هویت شماست. هیچ ایمیل، شماره یا رمزی از شما خواسته نمی‌شود.",
         "وێبگەڕەکەت کلیلێکی نهێنیت بۆ دروست دەکات و هەر ئەو کلیلە ناسنامەتە. هیچ ئیمەیڵ، ژمارە یان وشەی نهێنییەکت لێ ناخوازرێت.",
         "Your browser makes a secret key for you, and that key is your identity. Nobody asks for an email, a number or a password."),
        ("پیام‌ها از راه رله‌های عمومی و رایگان شبکهٔ Nostr می‌روند؛ سرور مرکزی‌ای وجود ندارد که اطلاعات شما را جمع کند.",
         "نامەکان بە ڕێگەی ڕیلە گشتی و بێبەرامبەرەکانی تۆڕی Nostr دەڕۆن؛ سێرڤەرێکی ناوەندی نییە زانیارییەکانت کۆ بکاتەوە.",
         "Messages travel over public, free relays of the Nostr network; there is no central server collecting your data."),
        ("کلید فقط در همین مرورگر است: در گوشی یا مرورگر دیگر، شما یک نفر تازه‌اید.",
         "کلیلەکە تەنها لەم وێبگەڕەدایە: لە مۆبایل یان وێبگەڕێکی تر، تۆ کەسێکی نوێیت.",
         "The key lives only in this browser: on another phone or browser you are a new person."),
    ]),
    ("📍", ("کانال‌های ناحیه چطور کار می‌کنند؟", "کەناڵەکانی ناوچە چۆن کار دەکەن؟", "How do area channels work?"), [
        ("هر ناحیه یک کانال دارد و پنج اندازه هست: منطقه، استان، شهر، محله و چند خیابان. هرچه کوچک‌تر، آدم‌ها نزدیک‌تر.",
         "هەر ناوچەیەک کەناڵێکی هەیە و پێنج قەبارە هەیە: هەرێم، پارێزگا، شار، گەڕەک و چەند شەقام. تا بچووکتر، خەڵکەکە نزیکتر.",
         "Every area has a channel, in five sizes: region, province, city, neighbourhood and a few streets. The smaller, the closer the people."),
        ("سه راه برای رفتن به کانال: «کانال ناحیهٔ من» (مرورگر یک بار جای تقریبی شما را می‌پرسد)، انتخاب یکی از شهرها، یا نوشتن کد ناحیه مثل #sv8.",
         "سێ ڕێگا بۆ چوونە ناو کەناڵ: «کەناڵی ناوچەکەم» (وێبگەڕەکە جارێک شوێنی نزیکەییت دەپرسێت)، هەڵبژاردنی شارێک، یان نووسینی کۆدی ناوچە وەک #sv8.",
         "Three ways in: “My area's channel” (the browser asks once for your rough place), pick one of the cities, or type an area code such as #sv8."),
        ("با دکمه‌های بالای پیام‌ها اندازهٔ کانال را عوض کنید. اگر از جای دیگری به کانال شهری بیایید، کنار نامتان «از دور» دیده می‌شود.",
         "بە دوگمەکانی سەرەوەی نامەکان قەبارەی کەناڵ بگۆڕە. ئەگەر لە شوێنێکی ترەوە بێیتە کەناڵی شارێک، لە تەنیشت ناوت «لە دوورەوە» دەردەکەوێت.",
         "Change the channel size with the buttons above the messages. If you join a city's channel from elsewhere, people see “from afar” next to your name."),
    ]),
    ("📈", ("اتاق‌های بازار", "ژوورەکانی بازاڕ", "Market rooms"), [
        ("هفت اتاق عمومی برای همه، هر جا که باشند: بیت‌کوین، اتریوم، آلت‌کوین‌ها، فیوچرز و مشتقات، تحلیل تکنیکال، دیفای و پرسش و پاسخ. از «کانال‌ها» یا صفحهٔ اول چت بازشان کنید.",
         "حەوت ژووری گشتی بۆ هەمووان، لە هەر کوێیەک بن: بیتکۆین، ئیتریۆم، ئاڵتکۆینەکان، فیوچەرز و دارێژراوەکان، شیکاریی تەکنیکی، دیفای و پرسیار و وەڵام. لە «کەناڵەکان» یان پەڕەی یەکەمی چاتەکە بیانکەرەوە.",
         "Seven public rooms for everyone, wherever they are: Bitcoin, Ethereum, altcoins, futures and derivatives, technical analysis, DeFi, and Q&A. Open them from “Channels” or the chat's first screen."),
        ("برخلاف کانال‌های ناحیه، پیام‌های اتاق تا یک روز روی رله‌ها می‌مانند؛ کسی که دیرتر بیاید گفت‌وگوی امروز را می‌بیند.",
         "بە پێچەوانەی کەناڵەکانی ناوچە، نامەکانی ژوور تا ڕۆژێک لەسەر ڕیلەکان دەمێننەوە؛ ئەوەی درەنگتر بێت گفتوگۆی ئەمڕۆ دەبینێت.",
         "Unlike area channels, room messages stay on the relays for a day; whoever comes later sees today's conversation."),
        ("در هر اتاق نام و کلیدتان جداست، پس کسی نمی‌تواند پیام‌هایتان در اتاق‌ها و کانال‌ها را به هم وصل کند. توصیهٔ خرید و فروش و وعدهٔ سود را باور نکنید.",
         "لە هەر ژوورێکدا ناو و کلیلەکەت جیایە، بۆیە کەس ناتوانێت نامەکانت لە ژوور و کەناڵەکاندا پێکەوە گرێ بدات. باوەڕ بە ئامۆژگاریی کڕین و فرۆشتن و بەڵێنی قازانج مەکە.",
         "Each room gives you a separate name and key, so nobody can link your messages across rooms and channels. Don't trust buy or sell tips or promises of profit."),
    ]),
    ("📰", ("فید تحلیل", "فیدی شیکاری", "Analysis feed"), [
        ("تحلیلت را بنویس و با هشتگ‌هایی مثل #btc بفرست. هر تحلیل یک یادداشت عمومی Nostr با #entekhab است، پس در اپ‌های دیگر Nostr مثل Damus، Primal یا Amethyst هم دیده می‌شود.",
         "شیکارییەکەت بنووسە و بە هاشتاگی وەک #btc بینێرە. هەر شیکارییەک تێبینییەکی گشتیی Nostrە بە #entekhab، بۆیە لە ئەپەکانی تری Nostr وەک Damus، Primal یان Amethystیش دەبینرێت.",
         "Write your analysis and send it with hashtags such as #btc. Each one is a public Nostr note marked #entekhab, so it shows in other Nostr apps such as Damus, Primal or Amethyst too."),
        ("زیر هر تحلیل: ❤ پسندیدن، 🔁 بازنشر (دو بار بزن) و «دنبال کن». در بخش «دنبال‌شده‌ها» فقط تحلیل کسانی را می‌بینی که دنبال می‌کنی.",
         "لە ژێر هەر شیکارییەک: ❤ پەسەندکردن، 🔁 دووبارە بڵاوکردنەوە (دوو جار دابگرە) و «بەدوادا چوون». لە بەشی «بەدواداچووەکان» تەنها شیکاریی ئەوانە دەبینیت کە بەدوایاندا دەچیت.",
         "Under each analysis: ❤ like, 🔁 repost (tap twice) and Follow. “Following” shows only the people you follow."),
        ("فید یک کلید جدا دارد. «نشانی من در Nostr» را به دیگران بده تا دنبالت کنند. «کلید خصوصی» فقط برای وارد شدن به اپ Nostr خودت است؛ آن را به هیچ‌کس نده.",
         "فید کلیلێکی جیای هەیە. «ناونیشانم لە Nostr» بدە بە کەسانی تر بۆ ئەوەی بەدواتدا بێن. «کلیلی تایبەت» تەنها بۆ چوونە ناو ئەپی Nostrی خۆتە؛ بە کەسی مەدە.",
         "The feed has its own key. Share “My Nostr address” so people can follow you. The “Private key” is only for signing in to your own Nostr app; never give it to anyone."),
    ]),
    ("🔒", ("پیام خصوصی", "نامەی تایبەت", "Private messages"), [
        ("روی نام کسی در کانال بزنید و «پیام خصوصی» را انتخاب کنید. گفت‌وگوها در بخش «گفت‌وگوهای خصوصی» می‌مانند و پیام تازه با عدد نشان داده می‌شود.",
         "لەسەر ناوی کەسێک لە کەناڵدا دابگرە و «نامەی تایبەت» هەڵبژێرە. گفتوگۆکان لە بەشی «گفتوگۆ تایبەتەکان» دەمێننەوە و نامەی نوێ بە ژمارە پیشان دەدرێت.",
         "Tap someone's name in a channel and choose “Private message”. Conversations stay under “Private conversations”, with a count for new messages."),
        ("پیام خصوصی سرتاسری رمزنگاری می‌شود: فقط شما دو نفر می‌توانید بخوانیدش، نه رله‌ها و نه ما. تیک ✓ یعنی پیام به رله رسید.",
         "نامەی تایبەت سەرتاسەری نهێنی دەکرێت: تەنها ئێوە دوو کەس دەتوانن بیخوێننەوە، نە ڕیلەکان و نە ئێمە. نیشانەی ✓ واتە نامەکە گەیشتە ڕیلە.",
         "Private messages are end-to-end encrypted: only the two of you can read them, not the relays and not us. A ✓ means the message reached a relay."),
        ("اگر اینترنت قطع باشد، پیامی که می‌نویسید با ⏳ «در صف» در همین مرورگر می‌ماند و وقتی اتصال برگشت خودش فرستاده می‌شود، حتی اگر صفحه را بسته باشید. پیام خصوصی و گروهی تا یک روز منتظر می‌ماند.",
         "ئەگەر ئینتەرنێت پچڕابێت، ئەو نامەیەی دەینووسیت بە ⏳ «لە ڕیزدایە» لەم وێبگەڕەدا دەمێنێتەوە و کە پەیوەندی گەڕایەوە خۆی دەنێردرێت، تەنانەت ئەگەر پەڕەکەت داخستبێت. نامەی تایبەت و گرووپ تا ڕۆژێک چاوەڕێ دەکات.",
         "Without internet, a message you write waits in this browser marked ⏳ “waiting” and goes out by itself when the connection is back, even if you closed the page. Private and group messages wait up to a day."),
    ]),
    ("👥", ("گروه‌های خصوصی", "گرووپە تایبەتەکان", "Private groups"), [
        ("از «کانال‌ها» ← «گروه‌های خصوصی» یک گروه بسازید. همهٔ پیام‌های گروه رمزنگاری می‌شوند و فقط اعضا آن‌ها را می‌خوانند؛ پیام‌های ۷ روز اخیر برای اعضا می‌ماند.",
         "لە «کەناڵەکان» ← «گرووپە تایبەتەکان» گرووپێک دروست بکە. هەموو نامەکانی گرووپ نهێنی دەکرێن و تەنها ئەندامان دەیانخوێننەوە؛ نامەکانی ٧ ڕۆژی ڕابردوو بۆ ئەندامان دەمێنێتەوە.",
         "Make a group under “Channels” → “Private groups”. Every group message is encrypted and only members can read it; the last 7 days stay for members."),
        ("گروه بدون رمز: دکمهٔ «کد دعوت» را بزنید و کد را در پیام خصوصی برای دوستتان بفرستید؛ در پیام، کد به شکل دکمهٔ «پیوستن» دیده می‌شود. هر کس کد را داشته باشد عضو است، پس آن را در کانال عمومی نگذارید.",
         "گرووپی بێ وشەی نهێنی: دوگمەی «کۆدی بانگهێشت» دابگرە و کۆدەکە لە نامەی تایبەتدا بۆ هاوڕێکەت بنێرە؛ لە نامەدا کۆدەکە وەک دوگمەی «چوونە ناو گرووپ» دەردەکەوێت. هەر کەسێک کۆدەکەی هەبێت ئەندامە، بۆیە لە کەناڵی گشتیدا دایمەنێ.",
         "A group without a password: press “Invitation code” and send it to your friend in a private message; there it shows as a “Join the group” button. Whoever has the code is a member, so never post it in a public channel."),
        ("گروه رمزدار: هر کس نام گروه و رمز را بداند وارد می‌شود، مثل یک اتاق قفل‌دار. رمز را سخت و دست‌کم ۸ نویسه بگذارید؛ رمز ساده را می‌شود حدس زد.",
         "گرووپی وشەی نهێنیدار: هەر کەسێک ناوی گرووپ و وشەی نهێنی بزانێت دەچێتە ژوورەوە، وەک ژوورێکی قوفڵدار. وشەی نهێنی قورس و لانیکەم ٨ پیت بێت؛ وشەی نهێنیی ئاسان دەکرێت بزانرێت.",
         "A password group: anyone who knows the group name and the password gets in, like a locked room. Use a hard password of at least 8 characters; an easy one can be guessed."),
        ("خروج از گروه فقط آن را از این مرورگر برمی‌دارد؛ هر کس کد یا رمز را داشته باشد همچنان در گروه است. برای کنار گذاشتن کسی، یک گروه تازه بسازید.",
         "دەرچوون لە گرووپ تەنها لەم وێبگەڕە لای دەبات؛ هەر کەسێک کۆد یان وشەی نهێنی هەبێت هێشتا لە گرووپدایە. بۆ دوورخستنەوەی کەسێک، گرووپێکی نوێ دروست بکە.",
         "Leaving a group only removes it from this browser; anyone with the code or password is still in. To leave someone out, make a new group."),
    ]),
    ("📶", ("چت بلوتوثی بدون اینترنت", "چاتی بلوتوسی بێ ئینتەرنێت", "Bluetooth chat with no internet"), [
        ("در اپ انتخاب (اندروید و ویندوز)، کانال «نزدیک من» بدون اینترنت و بدون هیچ سروری کار می‌کند: گوشی‌ها و لپ‌تاپ‌ها با بلوتوث پیام‌ها را به هم می‌رسانند و هر دستگاه پیام را به نزدیکان خودش هم می‌دهد، پس پیام تا چند دستگاه آن‌طرف‌تر هم می‌رود.",
         "لە ئەپی ئینتیخاب (ئەندرۆید و ویندۆز)، کەناڵی «نزیکی من» بێ ئینتەرنێت و بێ هیچ سێرڤەرێک کار دەکات: مۆبایل و لاپتۆپەکان بە بلوتوس نامەکان بە یەک دەگەیەنن و هەر ئامێرێک نامەکە دەداتە نزیکەکانی خۆیشی، کەواتە نامەکە بۆ چەند ئامێر ئەولاتریش دەچێت.",
         "In the Entekhab app (Android and Windows), the Nearby channel works with no internet and no server: phones and laptops pass messages to each other over Bluetooth, and each one hands them to its own neighbours, so a message travels several devices further."),
        ("گفت‌وگوی خصوصی، گروه، عکس، فایل و پیام صوتی هم از همین راه می‌روند و همان رمزنگاری سرتاسری را دارند؛ دستگاه‌هایی که پیام را دست‌به‌دست می‌کنند نمی‌توانند آن را بخوانند یا تغییر دهند.",
         "گفتوگۆی تایبەت، گرووپ، وێنە، فایل و نامەی دەنگیش بەم ڕێگەیەدا دەچن و هەمان نهێنیکاریی سەرتاسەرییان هەیە؛ ئەو ئامێرانەی نامەکە دەستاودەست دەکەن ناتوانن بیخوێننەوە یان بیگۆڕن.",
         "Private conversations, groups, photos, files and voice messages travel the same way with the same end-to-end encryption; the devices that pass them on cannot read or change them."),
        ("اگر یکی از دستگاه‌های نزدیک اینترنت داشته باشد، پیام‌های شما (جز کانال «نزدیک من») از طریق او به بقیهٔ دنیا هم می‌رسد. پیامی که وقتی کسی نزدیک نیست می‌فرستید نگه داشته می‌شود و به اولین دستگاهی که نزدیک شود می‌رسد (تا ۶ ساعت).",
         "ئەگەر یەکێک لە ئامێرە نزیکەکان ئینتەرنێتی هەبێت، نامەکانت (جگە لە کەناڵی «نزیکی من») لە ڕێگەی ئەوەوە دەگەنە باقی جیهانیش. ئەو نامەیەی کاتێک کەس لە نزیک نییە دەینێریت هەڵدەگیرێت و دەگاتە یەکەم ئامێر کە نزیک بێتەوە (تا ٦ کاتژمێر).",
         "If one device nearby is online, your messages (except the Nearby channel) reach the rest of the world through it. A message sent when nobody is near is kept and reaches the first device that comes near (up to 6 hours)."),
        ("علامت 📶 کنار پیام یعنی به دستگاه‌های نزدیک رسیده؛ ✓ یعنی به سرورهای پیام اینترنتی هم رسیده. بلوتوث فقط وقتی روشن می‌شود که خودتان «روشن کردن چت بلوتوثی» را بزنید و هر وقت بخواهید از همان‌جا یا از اعلان گوشی خاموشش می‌کنید.",
         "نیشانەی 📶 لە تەنیشت نامە واتە گەیشتووەتە ئامێرە نزیکەکان؛ ✓ واتە گەیشتووەتە سێرڤەرەکانی نامەی ئینتەرنێتیش. بلوتوس تەنها کاتێک هەڵدەکرێت کە خۆت «هەڵکردنی چاتی بلوتوسی» دابگریت و هەر کاتێک بتەوێت لە هەمان شوێن یان لە ئاگادارکردنەوەی مۆبایلەکەوە دەیکوژێنیتەوە.",
         "📶 next to a message means it reached nearby devices; ✓ means it reached the internet message servers too. Bluetooth only turns on when you press “Turn on Bluetooth chat”, and you turn it off there or from the phone's notification whenever you like."),
    ]),
    ("📎", ("عکس، فایل و پیام صوتی", "وێنە، فایل و نامەی دەنگی", "Photos, files and voice messages"), [
        ("در گفت‌وگوی خصوصی و گروه، دکمهٔ 📎 عکس یا فایل می‌فرستد و دکمهٔ 🎤 صدا. این‌ها هم مثل متن سرتاسری رمزنگاری می‌شوند. در کانال‌های عمومی این دو دکمه نیست.",
         "لە گفتوگۆی تایبەت و گرووپدا، دوگمەی 📎 وێنە یان فایل دەنێرێت و دوگمەی 🎤 دەنگ. ئەمانەش وەک دەق سەرتاسەری نهێنی دەکرێن. لە کەناڵە گشتییەکاندا ئەم دوو دوگمەیە نییە.",
         "In private conversations and groups, the 📎 button sends a photo or file and the 🎤 button sends your voice. They are end-to-end encrypted like text. Public channels don't have these buttons."),
        ("برای پیام صوتی دکمهٔ 🎤 را نگه دارید و حرف بزنید (تا ۶۰ ثانیه)، رها کنید تا فرستاده شود؛ اگر انگشت را از دکمه دور کنید و رها کنید لغو می‌شود. با صفحه‌کلید: یک بار Enter برای شروع، یک بار برای فرستادن.",
         "بۆ نامەی دەنگی دوگمەی 🎤 دابگرە و قسە بکە (تا ٦٠ چرکە)، بەری بدە تا بنێردرێت؛ ئەگەر پەنجە لە دوگمەکە دوور بخەیتەوە و بەری بدەیت هەڵدەوەشێتەوە. بە تەختەکلیل: جارێک Enter بۆ دەستپێکردن، جارێک بۆ ناردن.",
         "For a voice message, hold 🎤 and talk (up to 60 seconds), then let go to send; slide your finger away before letting go to cancel. With a keyboard: Enter once to start, once more to send."),
        ("اندازهٔ هر فایل تا ۲۰۰ کیلوبایت است. عکس‌ها پیش از فرستادن در همین مرورگر کوچک می‌شوند و اطلاعات پنهانشان مثل محل عکاسی پاک می‌شود.",
         "قەبارەی هەر فایلێک تا ٢٠٠ کیلۆبایتە. وێنەکان پێش ناردن لەم وێبگەڕەدا بچووک دەکرێنەوە و زانیارییە شاراوەکانیان وەک شوێنی گرتنی وێنە دەسڕێتەوە.",
         "Each file can be up to 200 KB. Photos are made smaller in this browser before sending, and their hidden details, such as where the photo was taken, are removed."),
        ("فایل‌ها پس از رسیدن با اثر انگشت دیجیتالشان بررسی می‌شوند؛ فایل ناقص یا دست‌کاری‌شده نشان داده نمی‌شود. فایلی جز عکس و صدا را فقط از کسی که می‌شناسید باز کنید.",
         "فایلەکان دوای گەیشتن بە پەنجەمۆری دیجیتاڵییان پشکنین دەکرێن؛ فایلی ناتەواو یان دەستکاریکراو پیشان نادرێت. فایلێک جگە لە وێنە و دەنگ تەنها لە کەسێکەوە بکەرەوە کە دەیناسیت.",
         "Files are checked against their digital fingerprint when they arrive; a broken or altered file is not shown. Open a file other than a photo or voice clip only from someone you know."),
    ]),
    ("🏷️", ("نام، منشن و بی‌صدا کردن", "ناو، ئاماژە و بێدەنگکردن", "Names, mentions and muting"), [
        ("نامتان را در بخش «نام من» عوض کنید. عدد کوچک بعد از هر نام (مثل #746f) از کلید آن شخص می‌آید و جعل‌کردنش سخت است.",
         "ناوەکەت لە بەشی «ناوەکەم» بگۆڕە. ژمارە بچووکەکەی دوای هەر ناوێک (وەک #746f) لە کلیلی ئەو کەسەوە دێت و ساختەکردنی سەختە.",
         "Change your name under “My name”. The short code after each name (like #746f) comes from that person's key and is hard to fake."),
        ("روی نام هر کس بزنید تا منشنش کنید یا بی‌صدایش کنید؛ پیام‌های کسی که بی‌صدا شده دیگر برایتان نمی‌آید.",
         "لەسەر ناوی هەر کەسێک دابگرە بۆ ئاماژەپێکردن یان بێدەنگکردنی؛ نامەکانی کەسی بێدەنگکراو ئیتر بۆت نایەن.",
         "Tap anyone's name to mention or mute them; a muted person's messages stop reaching you."),
    ]),
    ("💰", ("کیف پول چت از صفر: ساتوشی، Cashu و مینت یعنی چه؟", "جزدانی چات لە سفرەوە: ساتۆشی، Cashu و مینت واتای چین؟", "The chat wallet from zero: what are a satoshi, Cashu and a mint?"), [
        ("ساتوشی: کوچک‌ترین تکهٔ بیت‌کوین. هر یک بیت‌کوین صد میلیون ساتوشی است. کیف پول چت با ساتوشی کار می‌کند.",
         "ساتۆشی: بچووکترین پارچەی بیتکۆین. هەر یەک بیتکۆین سەد ملیۆن ساتۆشییە. جزدانی چات بە ساتۆشی کار دەکات.",
         "Satoshi: the smallest piece of bitcoin. One bitcoin is a hundred million satoshi. The chat wallet counts in satoshi (sat)."),
        ("مینت: شرکت یا شخصی که بیت‌کوین شما را نگه می‌دارد و به جایش ژتون می‌دهد؛ مثل شهربازی که پول می‌گیرد و ژتون می‌دهد. ژتون را که پس بدهید، پول را برمی‌گرداند.",
         "مینت: کۆمپانیایەک یان کەسێک کە بیتکۆینەکەت هەڵدەگرێت و لە جیاتی ژیتۆن دەدات؛ وەک شاری یاری کە پارە وەردەگرێت و ژیتۆن دەدات. کە ژیتۆنەکە بدەیتەوە، پارەکە دەگەڕێنێتەوە.",
         "Mint: a company or person that keeps your bitcoin and gives you chips for it, like a fairground that takes money and hands out chips. Give the chips back and it returns the money."),
        ("توکن: همان ژتون است، ولی به شکل یک متن بلند که با cashu شروع می‌شود. می‌شود آن را در پیام فرستاد. هر کس متن را داشته باشد می‌تواند خرجش کند.",
         "تۆکن: هەر ئەو ژیتۆنەیە، بەڵام وەک دەقێکی درێژ کە بە cashu دەست پێ دەکات. دەکرێت لە نامەدا بنێردرێت. هەر کەسێک دەقەکەی هەبێت دەتوانێت خەرجی بکات.",
         "Token: that same chip, but as a long piece of text that starts with cashu. You can send it in a message. Whoever has the text can spend it."),
        ("Cashu: نام همین روش است؛ رایگان و متن‌باز. پول واقعی نزد مینت می‌ماند، نه نزد شما و نه نزد سایت انتخاب.",
         "Cashu: ناوی هەر ئەم ڕێگایەیە؛ بێبەرامبەر و سەرچاوە کراوە. پارەی ڕاستەقینە لای مینت دەمێنێتەوە، نە لای تۆ و نە لای ماڵپەڕی ئینتیخاب.",
         "Cashu: the name of this method; free and open source. The real money stays with the mint, not with you and not with Entekhab."),
        ("کیف پول چت همین‌جا داخل چت است و دانلود نمی‌خواهد: «کانال‌ها» را باز کنید، پایین فهرست «باز کردن کیف پول» را بزنید. تا خودتان روشنش نکنید خاموش است.",
         "جزدانی چات هەر لێرە لە ناو چاتەکەدایە و داگرتنی ناوێت: «کەناڵەکان» بکەرەوە، لە خوارەوەی لیستەکە «کردنەوەی جزدان» دابگرە. تا خۆت هەڵی نەکەیت کوژاوەیە.",
         "The chat wallet is right here inside the chat, with nothing to download: open “Channels” and press “Open the wallet” at the bottom of the list. It stays off until you switch it on."),
    ], {"id": "wallet", "draw": True, "act": ["wallet"]}),
    ("🧪", ("اول با پول آزمایشی تمرین کنید", "سەرەتا بە پارەی تاقیکاری ڕابێ", "Practise with test money first"), [
        ("کیف پول را باز کنید، چهار نکته‌اش را بخوانید و روشنش کنید.",
         "جزدانەکە بکەرەوە، چوار خاڵەکەی بخوێنەوە و هەڵی بکە.",
         "Open the wallet, read its four points and switch it on."),
        ("«گرفتن ۱۰۰ ساتوشی آزمایشی» را بزنید. این پول هیچ ارزشی ندارد و فقط برای یاد گرفتن است.",
         "«وەرگرتنی ١٠٠ ساتۆشیی تاقیکاری» دابگرە. ئەم پارەیە هیچ نرخێکی نییە و تەنها بۆ فێربوونە.",
         "Press “Get 100 test sat”. This money is worth nothing; it is only for learning."),
        ("در بخش «ارسال» یک مبلغ کوچک بنویسید، مثلاً ۲۱، و «ساخت توکن» را بزنید.",
         "لە بەشی «ناردن» بڕێکی بچووک بنووسە، بۆ نموونە ٢١، و «دروستکردنی تۆکن» دابگرە.",
         "Under “Send”, write a small amount such as 21 and press “Make token”."),
        ("«گذاشتن در پیام» را بزنید و در پیام خصوصی برای دوستتان بفرستید؛ او «دریافت در کیف» را می‌زند. اگر تنها هستید، در فهرست پایین همان صفحه «پس گرفتن» را بزنید.",
         "«دانان لە نامە» دابگرە و لە نامەی تایبەتدا بۆ هاوڕێکەت بنێرە؛ ئەو «وەرگرتن لە جزدان» دادەگرێت. ئەگەر بە تەنیایت، لە لیستی خوارەوەی هەمان پەڕە «وەرگرتنەوە» دابگرە.",
         "Press “Put in message” and send it to a friend in a private message; they press “Receive to wallet”. If you are alone, press “Take back” in the list at the bottom of the same page."),
    ], {"num": True, "act": ["wallet"]}),
    ("🔁", ("پول چطور وارد، جابه‌جا و خارج می‌شود؟", "پارە چۆن دێتە ناوەوە، دەگوازرێتەوە و دەچێتە دەرەوە؟", "How does money get in, move, and get out?"), [
        ("وارد کردن: یک کیف پول لایتنینگ لازم است، مثل Wallet of Satoshi. در کیف پول چت «دریافت» را باز کنید، مبلغ را بنویسید، «ساخت صورتحساب» را بزنید و کد QR یا متنش را با کیف پول لایتنینگ بپردازید.",
         "هێنانە ناوەوە: جزدانێکی لایتنینگ پێویستە، وەک Wallet of Satoshi. لە جزدانی چاتدا «وەرگرتن» بکەرەوە، بڕەکە بنووسە، «دروستکردنی پسوڵە» دابگرە و کۆدی QR یان دەقەکەی بە جزدانی لایتنینگ بدە.",
         "Getting in: you need a Lightning wallet, such as Wallet of Satoshi. In the chat wallet open “Receive”, write the amount, press “Create invoice”, and pay its QR code or text from the Lightning wallet."),
        ("لایتنینگ راه پرداخت سریع بیت‌کوین است. صورتحساب هم یک متن است که با lnbc شروع می‌شود و می‌گوید چقدر به چه کسی پرداخت شود.",
         "لایتنینگ ڕێگای خێرای پارەدانی بیتکۆینە. پسوڵەش دەقێکە کە بە lnbc دەست پێ دەکات و دەڵێت چەند بە کێ بدرێت.",
         "Lightning is the fast way of paying in bitcoin. An invoice is a piece of text that starts with lnbc and says how much goes to whom."),
        ("فرستادن در چت: در گفت‌وگوی خصوصی یا گروه، دکمهٔ ₿ کنار پیام را بزنید، مبلغ را بنویسید، توکن بسازید، «گذاشتن در پیام» را بزنید و پیام را بفرستید. گیرنده روی «دریافت در کیف» می‌زند.",
         "ناردن لە چاتدا: لە گفتوگۆی تایبەت یان گرووپدا، دوگمەی ₿ لە تەنیشت نامە دابگرە، بڕەکە بنووسە، تۆکن دروست بکە، «دانان لە نامە» دابگرە و نامەکە بنێرە. وەرگر «وەرگرتن لە جزدان» دادەگرێت.",
         "Sending in the chat: in a private conversation or group, press the ₿ button beside the message, write the amount, make the token, press “Put in message” and send. The other person presses “Receive to wallet”."),
        ("پشیمان شدید؟ تا وقتی گیرنده توکن را برنداشته، در بخش «ارسال» کنار همان توکن «پس گرفتن» را بزنید.",
         "پەشیمان بوویتەوە؟ تا وەرگر تۆکنەکەی هەڵنەگرتبێت، لە بەشی «ناردن» لە تەنیشت هەمان تۆکن «وەرگرتنەوە» دابگرە.",
         "Changed your mind? Until the other person has taken the token, press “Take back” beside it under “Send”."),
        ("بیرون بردن: در کیف پول لایتنینگ خودتان «دریافت» را بزنید، مبلغ را بنویسید و صورتحسابش را کپی کنید. بعد در کیف پول چت، بخش «ارسال»، آن را بگذارید. پیش از پرداخت، کارمزد مینت و شبکه را می‌بینید. بار اول با مبلغ خیلی کم امتحان کنید.",
         "بردنە دەرەوە: لە جزدانی لایتنینگی خۆتدا «وەرگرتن» دابگرە، بڕەکە بنووسە و پسوڵەکەی کۆپی بکە. پاشان لە جزدانی چات، بەشی «ناردن»، دایبنێ. پێش دان، کرێی مینت و تۆڕ دەبینیت. جاری یەکەم بە بڕێکی زۆر کەم تاقی بکەرەوە.",
         "Getting out: in your own Lightning wallet press “Receive”, write the amount and copy its invoice. Then paste it in the chat wallet under “Send”. You see the fee of the mint and the network before paying. Try it with a very small amount the first time."),
    ]),
    ("🛰️", ("فرستادن پول با بلوتوث، بدون اینترنت", "ناردنی پارە بە بلوتوس، بێ ئینتەرنێت", "Sending money over Bluetooth, with no internet"), [
        ("چه لازم است: هر دو نفر اپ انتخاب را روی گوشی اندروید یا کامپیوتر ویندوز داشته باشند. در مرورگر و روی آیفون شدنی نیست، و کیف‌های لایتنینگ مثل Wallet of Satoshi هم این راه را ندارند.",
         "چی پێویستە: هەردوو کەس ئەپی ئینتیخاب لەسەر مۆبایلی ئەندرۆید یان کۆمپیوتەری ویندۆز هەبێت. لە وێبگەڕ و لەسەر ئایفۆن ناکرێت، و جزدانە لایتنینگەکان وەک Wallet of Satoshiش ئەم ڕێگایەیان نییە.",
         "What you need: both people have the Entekhab app on an Android phone or a Windows computer. It does not work in a browser or on an iPhone, and Lightning wallets such as Wallet of Satoshi cannot do it either."),
        ("از قبل، وقتی اینترنت دارید: هر دو نفر یک بار کیف پول را در اپ باز و روشن کنند، و فرستنده توکن را با همان مبلغ بسازد. توکن در فهرست «توکن‌های فرستاده‌شده» می‌ماند.",
         "پێشتر، کاتێک ئینتەرنێتتان هەیە: هەردوو کەس جارێک جزدانەکە لە ئەپەکەدا بکەنەوە و هەڵی بکەن، و نێرەر تۆکنەکە بە هەمان بڕ دروست بکات. تۆکنەکە لە لیستی «تۆکنە نێردراوەکان» دەمێنێتەوە.",
         "Beforehand, while you are online: both people open the wallet in the app once and switch it on, and the sender makes a token of the right amount. It stays in the “Tokens sent” list."),
        ("نزدیک هم که هستید: هر دو «نزدیک من» را باز کنید و «روشن کردن چت بلوتوثی» را بزنید. گیرنده یک سلام بنویسد تا نامش را ببینید؛ روی نامش بزنید و «پیام خصوصی» را انتخاب کنید.",
         "کە لە نزیک یەکترن: هەردووکتان «نزیکی من» بکەنەوە و «هەڵکردنی چاتی بلوتوسی» دابگرن. وەرگر سڵاوێک بنووسێت تا ناوەکەی ببینیت؛ لەسەر ناوەکەی دابگرە و «نامەی تایبەت» هەڵبژێرە.",
         "When you are near each other: both open “Nearby” and press “Turn on Bluetooth chat”. The receiver writes a hello so you see their name; tap the name and choose “Private message”."),
        ("در آن گفت‌وگو دکمهٔ ₿ را بزنید، کنار توکن «گذاشتن در پیام» را بزنید و پیام را بفرستید. علامت 📶 یعنی به دستگاه نزدیک رسید.",
         "لەو گفتوگۆیەدا دوگمەی ₿ دابگرە، لە تەنیشت تۆکنەکە «دانان لە نامە» دابگرە و نامەکە بنێرە. نیشانەی 📶 واتە گەیشتە ئامێرە نزیکەکە.",
         "In that conversation press the ₿ button, press “Put in message” beside the token and send. A 📶 mark means it reached the nearby device."),
        ("گیرنده «دریافت در کیف» را می‌زند. بدون اینترنت، توکن «نگه داشته شد؛ هنوز تأیید نشده» می‌ماند و وقتی اینترنت بیاید، مینت آن را تأیید می‌کند.",
         "وەرگر «وەرگرتن لە جزدان» دادەگرێت. بێ ئینتەرنێت، تۆکنەکە وەک «هەڵگیرا؛ هێشتا پشتڕاست نەکراوە» دەمێنێتەوە و کە ئینتەرنێت هات، مینت پشتڕاستی دەکاتەوە.",
         "The receiver presses “Receive to wallet”. Without internet the token stays “Kept; not confirmed yet”, and the mint confirms it when the internet is back."),
        ("مهم: بدون اینترنت هیچ‌کس نمی‌تواند بفهمد توکن قبلاً خرج شده یا نه. پس این راه فقط بین کسانی است که به هم اعتماد دارند. در خود کانال «نزدیک من» هم توکن نگذارید؛ هر کس نزدیک باشد می‌تواند برش دارد.",
         "گرنگ: بێ ئینتەرنێت کەس ناتوانێت بزانێت تۆکنەکە پێشتر خەرج کراوە یان نا. کەواتە ئەم ڕێگایە تەنها بۆ ئەوانەیە کە متمانەیان بە یەکتر هەیە. لە خودی کەناڵی «نزیکی من»یشدا تۆکن دامەنێ؛ هەر کەسێک لە نزیک بێت دەتوانێت هەڵیبگرێت.",
         "Important: without internet nobody can tell whether a token was already spent. So this is only for people who trust each other. Do not post a token in the Nearby channel itself either; anyone near you can take it."),
    ], {"act": ["near", "app"]}),
    ("📲", ("کیف پول‌های دیگر و لینک رسمی دانلود", "جزدانەکانی تر و بەستەری فەرمیی داگرتن", "Other wallets, with their official download links"), [], {"wallets": True}),
    ("⚠️", ("پیش از پول واقعی این‌ها را بدانید", "پێش پارەی ڕاستەقینە ئەمانە بزانە", "Know this before using real money"), [
        ("فقط مبلغی نگه دارید که اگر از دست برود ناراحتتان نکند. مینت ممکن است بسته شود یا پول را ندهد و کسی نمی‌تواند آن را برگرداند.",
         "تەنها بڕێک هەڵبگرە کە ئەگەر لەدەست بچێت خەمبارت نەکات. لەوانەیە مینت دابخرێت یان پارەکە نەدات و کەس ناتوانێت بیگەڕێنێتەوە.",
         "Keep only an amount you can afford to lose. A mint can close or refuse to pay, and nobody can get the money back."),
        ("مینت را خودتان انتخاب می‌کنید. ببینید گرداننده‌اش کیست، چند وقت است کار می‌کند و دیگران چه گفته‌اند. ما هیچ مینتی را پیشنهاد نمی‌کنیم.",
         "مینت خۆت هەڵیدەبژێریت. سەیر بکە بەڕێوەبەرەکەی کێیە، چەند کاتە کار دەکات و کەسانی تر چییان وتووە. ئێمە هیچ مینتێک پێشنیار ناکەین.",
         "You choose the mint yourself. Look at who runs it, how long it has worked and what others say. We recommend no mint."),
        ("پیش از پاک کردن مرورگر یا عوض کردن گوشی، از بخش «پشتیبان» فایل بگیرید. آن فایل خودِ پول است؛ به کسی ندهید. دکمهٔ «پاک کردن همه‌چیز» چت، کیف پول را پاک نمی‌کند؛ کیف دکمهٔ خودش را دارد.",
         "پێش سڕینەوەی وێبگەڕ یان گۆڕینی مۆبایل، لە بەشی «یەدەگ» فایل وەربگرە. ئەو فایلە خودی پارەکەیە؛ بە کەسی مەدە. دوگمەی «سڕینەوەی هەموو شتێک»ی چات جزدانەکە ناسڕێتەوە؛ جزدان دوگمەی خۆی هەیە.",
         "Before clearing the browser or changing phones, download a file under “Backup”. That file is the money itself; give it to nobody. The chat's “Erase everything” button does not erase the wallet; the wallet has its own button."),
        ("توکنی که «آزمایشی» نوشته پول نیست. اگر کسی با آن خرید کرد، چیزی نگرفته‌اید.",
         "تۆکنێک کە «تاقیکاری»ی لەسەر نووسراوە پارە نییە. ئەگەر کەسێک پێی شتێکی کڕی، هیچت وەرنەگرتووە.",
         "A token marked “test money” is not money. If someone pays you with it, you have received nothing."),
        ("این راهنما برای یاد گرفتن است و توصیهٔ خرید یا سرمایه‌گذاری نیست.",
         "ئەم ڕێنماییە بۆ فێربوونە و ئامۆژگاریی کڕین یان وەبەرهێنان نییە.",
         "This guide is for learning; it is not advice to buy or invest."),
    ]),
    ("👁️", ("چه چیزی خصوصی است و چه چیزی نه؟", "چی تایبەتە و چی نا؟", "What is private and what is not?"), [
        ("پیام‌های کانال عمومی‌اند: هر کسی که همان موقع در کانال باشد آن‌ها را می‌بیند. چیزی ننویسید که نمی‌خواهید غریبه‌ها بخوانند.",
         "نامەکانی کەناڵ گشتین: هەر کەسێک لەو کاتەدا لە کەناڵدا بێت دەیانبینێت. شتێک مەنووسە کە ناتەوێت نەناسراوان بیخوێننەوە.",
         "Channel messages are public: anyone in the channel at the time sees them. Do not write what you would not want strangers to read."),
        ("جای دقیق شما هرگز فرستاده نمی‌شود: فقط وقتی خودتان دکمه را بزنید، مرورگر یک کد ناحیهٔ تقریبی می‌سازد و مختصات را دور می‌ریزد.",
         "شوێنی وردت هەرگیز نانێردرێت: تەنها کاتێک خۆت دوگمەکە دادەگریت، وێبگەڕەکە کۆدێکی نزیکەیی ناوچە دروست دەکات و هێڵەکانی شوێن فڕێ دەدات.",
         "Your exact position is never sent: only when you press the button does the browser make a rough area code, and it throws the coordinates away."),
        ("در هر کانال کلید جدایی دارید، پس کسی نمی‌تواند نوشته‌های شما در کانال‌های مختلف را به هم وصل کند. سایت هیچ ردیاب و کوکی‌ای برای چت ندارد.",
         "لە هەر کەناڵێکدا کلیلێکی جیات هەیە، بۆیە کەس ناتوانێت نووسینەکانت لە کەناڵە جیاوازەکاندا پێکەوە گرێ بدات. ماڵپەڕەکە هیچ شوێنپێهەڵگر و کووکییەکی بۆ چات نییە.",
         "You have a separate key in every channel, so nobody can link what you write in different channels. The site uses no trackers or cookies for the chat."),
    ]),
    ("🧹", ("«پاک کردن همه‌چیز»", "«سڕینەوەی هەموو شتێک»", "“Erase everything”"), [
        ("این دکمه کلیدها، نام، فهرست بی‌صداها و گفت‌وگوهای خصوصی این مرورگر را پاک می‌کند و شما یک نفر تازه می‌شوید. برگشت ندارد.",
         "ئەم دوگمەیە کلیلەکان، ناو، لیستی بێدەنگەکان و گفتوگۆ تایبەتەکانی ئەم وێبگەڕە دەسڕێتەوە و دەبیتە کەسێکی نوێ. گەڕانەوەی نییە.",
         "This button erases the keys, your name, the mute list and the private conversations in this browser, and you become a new person. It cannot be undone."),
        ("روی رایانهٔ مشترک یا کافی‌نت، بعد از کارتان از آن استفاده کنید.", "لەسەر کۆمپیوتەری هاوبەش یان کافێی ئینتەرنێت، دوای تەواوبوونی کارەکەت بەکاری بهێنە.",
         "On a shared computer or in an internet café, use it when you are done."),
    ]),
    ("📡", ("بدون اینترنت و حریم خصوصی بیشتر", "بێ ئینتەرنێت و تایبەتمەندیی زیاتر", "Without internet, and more privacy"), [
        ("چت در مرورگر به اینترنت نیاز دارد. چت بدون اینترنت، با بلوتوث، در اپ انتخاب برای اندروید و ویندوز کار می‌کند.",
         "چات لە وێبگەڕدا پێویستی بە ئینتەرنێتە. چاتی بێ ئینتەرنێت، بە بلوتوس، لە ئەپی ئینتیخاب بۆ ئەندرۆید و ویندۆز کار دەکات.",
         "In a browser the chat needs the internet. Chat with no internet, over Bluetooth, works in the Entekhab app for Android and Windows."),
        ("برای پنهان‌تر ماندن نشانی اینترنتی‌تان از رله‌ها، می‌توانید چت را در مرورگر Tor باز کنید.",
         "بۆ شاردنەوەی زیاتری ناونیشانی ئینتەرنێتەکەت لە ڕیلەکان، دەتوانیت چاتەکە لە وێبگەڕی Tor بکەیتەوە.",
         "To hide your internet address from the relays, you can open the chat in Tor Browser."),
    ]),
    ("🛡️", ("نکته‌های امنیتی", "ئامۆژگارییە ئاسایشییەکان", "Safety tips"), [
        ("هرگز عبارت بازیابی کیف پول، رمز، کد تأیید یا اطلاعات شخصی (آدرس خانه، شماره کارت) را ننویسید؛ نه در کانال و نه در پیام خصوصی.",
         "هەرگیز ڕستەی گەڕاندنەوەی جزدان، وشەی نهێنی، کۆدی پشتڕاستکردنەوە یان زانیاریی کەسی (ناونیشانی ماڵ، ژمارەی کارت) مەنووسە؛ نە لە کەناڵ و نە لە نامەی تایبەت.",
         "Never write a wallet recovery phrase, a password, a verification code or personal details (home address, card number), in a channel or a private message."),
        ("هر کسی می‌تواند هر نامی بگذارد. کسی از طرف انتخاب در چت از شما پول، کلید یا رمز نمی‌خواهد.",
         "هەر کەسێک دەتوانێت هەر ناوێک دابنێت. کەس لە جیاتی ئینتیخاب لە چاتدا پارە، کلیل یان وشەی نهێنیت لێ ناخوازێت.",
         "Anyone can choose any name. Nobody from Entekhab will ask you for money, keys or passwords in the chat."),
        ("به لینک‌های ناشناس و پیشنهاد سود تضمینی اعتماد نکنید و آزاردهنده‌ها را بی‌صدا کنید.",
         "متمانە بە بەستەرە نەناسراوەکان و پێشنیاری قازانجی گەرەنتیکراو مەکە و ئازاردەران بێدەنگ بکە.",
         "Do not trust unknown links or promises of guaranteed profit, and mute anyone who bothers you."),
    ]),
]


# Wallets named in the guide. Every address was taken on 2026-12-24 from the maker's own site or official README (named
# in the comment), never from a search result; check them again the same way before changing one. No paid or referral links.
WALLETS_CASHU = [
    ("Cashu.me", (       # links: cashu.me
        "ساختهٔ خود پروژهٔ Cashu. روی کامپیوتر، کروم یا هر مرورگری بدون نصب باز می‌شود. در فروشگاه‌ها نام منتشرکننده‌اش Floating Point Systems است.",
        "دروستکراوی خودی پڕۆژەی Cashu. لەسەر کۆمپیوتەر، کرۆم یان هەر وێبگەڕێک بێ دامەزراندن دەکرێتەوە. لە فرۆشگاکاندا ناوی بڵاوکەرەوەکەی Floating Point Systemsە.",
        "Made by the Cashu project itself. On a computer, in Chrome or any browser, it opens without installing. In the app stores its publisher is called Floating Point Systems."), [
        ("web", "https://wallet.cashu.me"), ("ios", "https://apps.apple.com/app/cashu-me/id6787133197"),
        ("android", "https://play.google.com/store/apps/details?id=com.cashu.me")]),
    ("Minibits", (       # links: www.minibits.cash
        "کیف پول Cashu برای گوشی. سازنده‌اش می‌گوید هنوز آزمایشی است؛ مبلغ زیاد در آن نگذارید.",
        "جزدانی Cashu بۆ مۆبایل. دروستکەرەکەی دەڵێت هێشتا تاقیکارییە؛ بڕی زۆری تێدا دامەنێ.",
        "A Cashu wallet for phones. Its maker says it is still experimental; do not keep much in it."), [
        ("ios", "https://apps.apple.com/us/app/minibits/id6744454479"),
        ("android", "https://play.google.com/store/apps/details?id=com.minibits_wallet")]),
]
WALLETS_LN = [
    ("Wallet of Satoshi", (       # links: www.walletofsatoshi.com
        "ساده‌ترین برای شروع. دو حالت دارد: یا کلید دست خودتان است (۱۲ کلمه)، یا در بعضی منطقه‌ها شرکت پول را نگه می‌دارد؛ خود اپ هنگام شروع بر اساس منطقه تعیین می‌کند. فقط برای گوشی است؛ نسخهٔ کامپیوتر یا کروم ندارد.",
        "سادەترین بۆ دەستپێکردن. دوو دۆخی هەیە: یان کلیل لای خۆتە (١٢ وشە)، یان لە هەندێک ناوچە کۆمپانیاکە پارەکە هەڵدەگرێت؛ خودی ئەپەکە لە دەستپێکدا بەپێی ناوچە دیاری دەکات. تەنها بۆ مۆبایلە؛ وەشانی کۆمپیوتەر یان کرۆمی نییە.",
        "The simplest to start with. It has two modes: either you hold the key (12 words) or, in some regions, the company holds the money; the app picks one by region when you start. Phones only; there is no computer or Chrome version."), [
        ("ios", "https://apps.apple.com/app/wallet-of-satoshi/id1438599608"),
        ("android", "https://play.google.com/store/apps/details?id=com.livingroomofsatoshi.wallet")]),
    ("Phoenix", (       # links: README of github.com/ACINQ/phoenix
        "کیف پول لایتنینگ شرکت ACINQ. کلید و پول دست خودتان است.",
        "جزدانی لایتنینگی کۆمپانیای ACINQ. کلیل و پارە لای خۆتە.",
        "A Lightning wallet by the company ACINQ. You hold the key and the money yourself."), [
        ("ios", "https://apps.apple.com/us/app/phoenix-wallet/id1544097028"),
        ("android", "https://play.google.com/store/apps/details?id=fr.acinq.phoenix.mainnet")]),
    ("Alby", (       # links: README of github.com/getAlby/lightning-browser-extension
        "افزونهٔ کروم برای لایتنینگ. به تنهایی کیف پول نیست و باید به یک کیف پول دیگر وصل شود؛ برای تازه‌کارها سخت است.",
        "زیادکراوی کرۆم بۆ لایتنینگ. بە تەنیا جزدان نییە و دەبێت بە جزدانێکی ترەوە ببەسترێت؛ بۆ تازەکاران سەختە.",
        "A Chrome extension for Lightning. It is not a wallet by itself and must be connected to another one; hard for beginners."), [
        ("chrome", "https://chromewebstore.google.com/detail/alby-bitcoin-wallet-for-l/iokeahhehimjnekafflcihljlcjccdbe")]),
]
WLINK = {"web": ("کامپیوتر و کروم", "کۆمپیوتەر و کرۆم", "Computer and Chrome"), "ios": ("آیفون", "ئایفۆن", "iPhone"),
         "android": ("اندروید", "ئەندرۆید", "Android"), "chrome": ("افزونهٔ کروم", "زیادکراوی کرۆم", "Chrome extension")}


def wallets():
    """other wallets and their official links, inside the guide"""
    def block(title, rows):
        out = [f'<p class="ch-gw-h">{tri(*title)}</p>']
        for name, text, links in rows:
            ls = "".join(f'<a class="ch-btn" href="{u}" target="_blank" rel="noopener noreferrer">{tri(*WLINK[k])}</a>' for k, u in links)
            out.append(f'<div class="ch-gw"><b translate="no" dir="ltr">{name}</b><p>{tri(*text)}</p><div class="ch-gwl">{ls}</div></div>')
        return "".join(out)
    return ('<div class="ch-gws">'
            + f'<p>{tri("برای شروع هیچ‌کدام لازم نیست؛ کیف پول چت همین‌جاست. این‌ها وقتی به کار می‌آیند که کیف جدا بخواهید یا بخواهید پول را با لایتنینگ بیاورید و ببرید.", "بۆ دەستپێکردن هیچیان پێویست نین؛ جزدانی چات هەر لێرەیە. ئەمانە کاتێک بەکار دێن کە جزدانێکی جیات بوێت یان بتەوێت پارە بە لایتنینگ بهێنیت و ببەیت.", "You need none of these to start; the chat wallet is right here. They help when you want a separate wallet, or to bring money in and out over Lightning.")}</p>'
            + f'<p>{tri("کیف پول جعلی زیاد است. این لینک‌ها را روز ۲۴ دسامبر ۲۰۲۶ از صفحهٔ خود سازنده‌ها برداشته‌ایم؛ از لینک تبلیغ و پیام نصب نکنید.", "جزدانی ساختە زۆرە. ئەم بەستەرانەمان ڕۆژی ٢٤ی دیسەمبەری ٢٠٢٦ لە پەڕەی خودی دروستکەرەکانەوە وەرگرتووە؛ لە بەستەری ڕیکلام و نامەوە دایمەمەزرێنە.", "Fake wallets are common. We took these links from the makers’ own pages on 24 December 2026; never install from an advert or a message.")}</p>'
            + block(("کیف پول‌های Cashu (همین توکن‌ها را می‌خوانند)", "جزدانەکانی Cashu (هەر ئەم تۆکنانە دەخوێننەوە)", "Cashu wallets (they read these same tokens)"), WALLETS_CASHU)
            + f'<p>{tri("برای کروم افزونهٔ رسمی Cashu پیدا نکردیم؛ همان نسخهٔ «کامپیوتر و کروم» را باز کنید. در کیف Cashu هم پول نزد مینت است.", "بۆ کرۆم زیادکراوێکی فەرمیی Cashumان نەدۆزییەوە؛ هەر وەشانی «کۆمپیوتەر و کرۆم» بکەرەوە. لە جزدانی Cashuشدا پارەکە لای مینتە.", "We found no official Cashu extension for Chrome; open the “Computer and Chrome” version instead. In a Cashu wallet, too, the money sits with the mint.")}</p>'
            + block(("کیف پول‌های لایتنینگ (برای آوردن و بردن پول؛ توکن Cashu را نمی‌خوانند)", "جزدانەکانی لایتنینگ (بۆ هێنان و بردنی پارە؛ تۆکنی Cashu ناخوێننەوە)", "Lightning wallets (to bring money in and out; they do not read Cashu tokens)"), WALLETS_LN)
            + f'<p>{tri("کشور شما: بعضی‌ها شاید در فروشگاه کشور شما نباشند. سازندهٔ Wallet of Satoshi می‌گوید ساکنان منطقه‌های محدودشده اجازهٔ استفاده ندارند، ولی نام کشوری را نیاورده است. پیش از نصب شرایط خود سازنده را بخوانید.", "وڵاتەکەت: هەندێکیان لەوانەیە لە فرۆشگای وڵاتەکەتدا نەبن. دروستکەری Wallet of Satoshi دەڵێت دانیشتووانی ناوچە سنووردارکراوەکان ڕێگەی بەکارهێنانیان نییە، بەڵام ناوی هیچ وڵاتێکی نەهێناوە. پێش دامەزراندن مەرجەکانی خودی دروستکەر بخوێنەوە.", "Your country: some may be missing from your country’s app store. The maker of Wallet of Satoshi says people living in restricted regions may not use it, but names no country. Read the maker’s own terms before installing.")}</p></div>')


def drawing():
    """the way money goes, as a small row of boxes that turns into a column on a phone"""
    box = lambda ic, t: f'<span class="ch-gd-b"><i aria-hidden="true">{ic}</i>{tri(*t)}</span>'
    ar = lambda g: f'<span class="ch-gd-a" aria-hidden="true">{g}</span>'
    return ('<div class="ch-gd">' + box("⚡", ("کیف پول لایتنینگ", "جزدانی لایتنینگ", "Lightning wallet")) + ar("⇄")
            + box("🏦", ("مینت (پول اینجاست)", "مینت (پارەکە لێرەیە)", "Mint (the money is here)")) + ar("⇄")
            + box("💰", ("کیف پول چت", "جزدانی چات", "Chat wallet")) + ar("⇄") + box("💬", ("پیام یا بلوتوث", "نامە یان بلوتوس", "Message or Bluetooth")) + '</div>')


GACT = {"wallet": ("باز کردن کیف پول", "کردنەوەی جزدان", "Open the wallet"),
        "near": ("📶 نزدیک من (بلوتوث)", "📶 نزیکی من (بلوتوس)", "📶 Nearby (Bluetooth)"),
        "app": ("دریافت اپ", "وەرگرتنی ئەپ", "Get the app")}


def guide():
    """the guide: short, one topic per fold, opened from the Help button, the welcome screen and the first-visit tip"""
    items = []
    for i, row in enumerate(GUIDE):
        ic, h, lines = row[:3]
        o = row[3] if len(row) > 3 else {}
        op = " open" if i == 0 else ""
        gid = f' id="ch-g-{o["id"]}"' if o.get("id") else ""
        lis = "".join(f"<li>{tri(*ln)}</li>" for ln in lines)
        tg = "ol" if o.get("num") else "ul"
        acts = "".join(f'<a class="ch-btn" href="/app/">{tri(*GACT[a])}</a>' if a == "app" else
                       f'<button type="button" class="ch-btn ch-pri" data-gact="{a}">{tri(*GACT[a])}</button>' for a in o.get("act", []))
        body = (drawing() if o.get("draw") else "") + (f"<{tg}>{lis}</{tg}>" if lis else "") + (wallets() if o.get("wallets") else "") \
            + (f'<div class="ch-gacts">{acts}</div>' if acts else "")
        items.append(f'<details class="ch-g"{gid}{op}><summary><span class="ch-gi" aria-hidden="true">{ic}</span>{tri(*h)}</summary>{body}</details>')
    return (f'<div class="ch-help" id="ch-help" role="dialog" aria-modal="true" aria-labelledby="ch-help-h" hidden>'
            f'<div class="ch-hbox"><div class="ch-hhead"><p class="ch-hh" id="ch-help-h">{tri("راهنمای چت انتخاب", "ڕێنمایی چاتی ئینتیخاب", "Entekhab Chat guide")}</p>'
            f'<button type="button" class="ch-x" id="ch-help-x" aria-label="close">×</button></div>'
            f'<div class="ch-hbody">{"".join(items)}</div>'
            f'<div class="ch-hfoot"><button type="button" class="ch-btn ch-pri" id="ch-help-ok">{tri("فهمیدم، شروع کنیم", "تێگەیشتم، دەست پێ بکەین", "Got it, let's start")}</button></div>'
            f'</div></div>')


def parts():
    """the chat's own blocks, shared by /chat/ and the chat tab of «فضای من» (/me/)"""
    import pro_langs
    locs = {r[0]: ("ku" if r[0] == "kmr" else r[3]) for r in pro_langs.LANGS}
    cities = [{"fa": a, "ckb": b, "en": c, "lat": la, "lon": lo} for a, b, c, la, lo in CITIES]
    cfg = json.dumps({"loc": locs, "cities": cities}, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    welcome = f"""<template id="ch-welcome-t"><div class="ch-welcome">
<p class="ch-wh">{tri("کجا گفت‌وگو کنیم؟", "لە کوێ گفتوگۆ بکەین؟", "Where shall we talk?")}</p>
<p>{tri("هر ناحیه یک کانال دارد. کانال ناحیهٔ خودتان را باز کنید یا یکی از شهرها را انتخاب کنید.",
         "هەر ناوچەیەک کەناڵێکی هەیە. کەناڵی ناوچەی خۆت بکەرەوە یان یەکێک لە شارەکان هەڵبژێرە.",
         "Every area has a channel. Open the channel of your own area, or pick one of the cities.")}</p>
<ul class="ch-wpts">
<li>{tri("<b>بدون ثبت‌نام:</b> نه ایمیل، نه شماره تلفن. فقط یک نام بگذارید و بنویسید.", "<b>بێ تۆمارکردن:</b> نە ئیمەیڵ، نە ژمارەی تەلەفۆن. تەنها ناوێک دابنێ و بنووسە.", "<b>No sign-up:</b> no email, no phone number. Pick a name and write.")}</li>
<li>{tri("<b>کانال عمومی:</b> هرچه در کانال بنویسید، همهٔ کسانی که آنجا هستند می‌بینند.", "<b>کەناڵی گشتی:</b> هەرچی لە کەناڵدا بنووسیت، هەموو ئەوانەی لەوێن دەیبینن.", "<b>Public channels:</b> everyone in a channel sees what you write there.")}</li>
<li>{tri("<b>اتاق‌های بازار:</b> بیت‌کوین، اتریوم، آلت‌کوین‌ها، فیوچرز، تحلیل تکنیکال، دیفای و پرسش و پاسخ؛ پیام‌ها تا یک روز می‌مانند.", "<b>ژوورەکانی بازاڕ:</b> بیتکۆین، ئیتریۆم، ئاڵتکۆینەکان، فیوچەرز، شیکاریی تەکنیکی، دیفای و پرسیار و وەڵام؛ نامەکان تا ڕۆژێک دەمێننەوە.", "<b>Market rooms:</b> Bitcoin, Ethereum, altcoins, futures, technical analysis, DeFi and Q&amp;A; messages stay a day.")}</li>
<li>{tri("<b>پیام خصوصی:</b> روی نام کسی بزنید؛ فقط شما دو نفر آن را می‌خوانید.", "<b>نامەی تایبەت:</b> لەسەر ناوی کەسێک دابگرە؛ تەنها ئێوە دوو کەس دەیخوێننەوە.", "<b>Private messages:</b> tap someone's name; only the two of you can read them.")}</li>
</ul>
<div class="ch-wbtns"><button type="button" class="ch-btn ch-pri" data-act="locate">{tri("کانال ناحیهٔ من", "کەناڵی ناوچەکەم", "My area's channel")}</button>
<button type="button" class="ch-btn" data-act="cities">{tri("انتخاب شهر", "هەڵبژاردنی شار", "Pick a city")}</button>
<button type="button" class="ch-btn" data-act="rooms">{tri("اتاق‌های بازار", "ژوورەکانی بازاڕ", "Market rooms")}</button>
<button type="button" class="ch-btn" data-act="near">{tri("📶 نزدیک من (بلوتوث)", "📶 نزیکی من (بلوتوس)", "📶 Nearby (Bluetooth)")}</button>
<button type="button" class="ch-btn" data-act="feed">{tri("فید تحلیل", "فیدی شیکاری", "Analysis feed")}</button>
<button type="button" class="ch-btn" data-act="help">{tri("راهنمای کامل", "ڕێنمایی تەواو", "Full guide")}</button></div>
<p class="ch-note">{tri("موقعیت دقیق شما هیچ‌جا فرستاده نمی‌شود: مرورگر فقط یک کد ناحیهٔ تقریبی می‌سازد.",
                        "شوێنی وردت هیچ کوێیەک نانێردرێت: وێبگەڕەکە تەنها کۆدێکی نزیکەیی ناوچە دروست دەکات.",
                        "Your exact position is never sent: the browser only makes a rough area code.")}</p>
</div></template>"""
    side = f"""<aside class="ch-side" id="ch-side" aria-label="channels">
<div class="ch-sidehead"><b>{tri("کانال‌ها", "کەناڵەکان", "Channels")}</b><button type="button" class="ch-x" id="ch-side-close" aria-label="close">×</button></div>
<section class="ch-sec"><h3>{tri("ناحیهٔ من", "ناوچەکەم", "My area")}</h3>
<button type="button" class="ch-btn ch-pri ch-wide" id="ch-locate">{tri("پیدا کردن کانال ناحیهٔ من", "دۆزینەوەی کەناڵی ناوچەکەم", "Find my area's channel")}</button>
<p class="ch-note" id="ch-locst" role="status" aria-live="polite"></p></section>
<section class="ch-sec"><h3>{tri("نزدیک من · بدون اینترنت", "نزیکی من · بێ ئینتەرنێت", "Nearby · no internet")}</h3><p class="ch-note">{tri("با بلوتوث، بین گوشی‌ها و لپ‌تاپ‌هایی که اپ انتخاب دارند.", "بە بلوتوس، لە نێوان ئەو مۆبایل و لاپتۆپانەی ئەپی ئینتیخابیان هەیە.", "Over Bluetooth, between phones and laptops with the Entekhab app.")}</p><button type="button" class="ch-btn ch-wide" id="ch-near-btn">{tri("📶 ورود به کانال نزدیک", "📶 چوونە ناو کەناڵی نزیک", "📶 Open the Nearby channel")}</button></section>
<section class="ch-sec"><h3>{tri("اتاق‌های بازار", "ژوورەکانی بازاڕ", "Market rooms")}</h3><div class="ch-cities" id="ch-rooms"></div></section>
<section class="ch-sec"><h3>{tri("فید تحلیل", "فیدی شیکاری", "Analysis feed")}</h3><p class="ch-note">{tri("تحلیل بنویس، دنبال کن، بپسند و بازنشر کن؛ در همهٔ اپ‌های Nostr هم دیده می‌شود.", "شیکاری بنووسە، بەدوادا بچۆ، پەسەند بکە و دووبارە بڵاوی بکەرەوە؛ لە هەموو ئەپەکانی Nostrیش دەبینرێت.", "Write analyses, follow, like and repost; they show in every Nostr app too.")}</p><button type="button" class="ch-btn ch-wide" id="ch-feed-btn">{tri("باز کردن فید تحلیل", "کردنەوەی فیدی شیکاری", "Open the analysis feed")}</button></section>
<section class="ch-sec"><h3>{tri("شهرها", "شارەکان", "Cities")}</h3><div class="ch-cities" id="ch-cities"></div></section>
<section class="ch-sec"><h3>{tri("رفتن با کد ناحیه", "چوون بە کۆدی ناوچە", "Go to an area code")}</h3>
<form class="ch-row" id="ch-code-f" autocomplete="off"><input id="ch-code" type="text" maxlength="9" dir="ltr" spellcheck="false" autocapitalize="off" placeholder="#sv8" aria-label="area code">
<button type="submit" class="ch-btn">{tri("برو", "بڕۆ", "Go")}</button></form></section>
<section class="ch-sec"><h3>{tri("گفت‌وگوهای خصوصی", "گفتوگۆ تایبەتەکان", "Private conversations")}</h3><div class="ch-dms" id="ch-dms"></div></section>
<section class="ch-sec"><h3>{tri("گروه‌های خصوصی", "گرووپە تایبەتەکان", "Private groups")}</h3><div class="ch-dms" id="ch-grps"></div>
<details class="ch-gform"><summary>{tri("+ ساخت گروه تازه", "+ دروستکردنی گرووپی نوێ", "+ Make a new group")}</summary>
<form id="ch-gnew-f" autocomplete="off">
<input id="ch-gnew-n" type="text" maxlength="40" dir="auto" spellcheck="false" aria-label="group name">
<input id="ch-gnew-p" type="password" maxlength="200" autocomplete="new-password" aria-label="group password">
<p class="ch-note">{tri("اول نام گروه، بعد رمز (اختیاری). بدون رمز، فقط کسی که کد دعوت را از شما بگیرد وارد می‌شود. با رمز، هر کس نام و رمز را بداند وارد می‌شود؛ رمز دست‌کم ۸ نویسه و سخت باشد.",
"سەرەتا ناوی گرووپ، پاشان وشەی نهێنی (ئارەزوومەندانە). بێ وشەی نهێنی، تەنها ئەو کەسەی کۆدی بانگهێشتت لێ وەردەگرێت دەچێتە ژوورەوە. بە وشەی نهێنی، هەر کەسێک ناو و وشەی نهێنی بزانێت دەچێتە ژوورەوە؛ وشەی نهێنی لانیکەم ٨ پیت و قورس بێت.",
"First the group name, then a password (optional). Without a password, only someone you give the invitation code to can join. With one, anyone who knows the name and the password can; use at least 8 characters and make it hard to guess.")}</p>
<button type="submit" class="ch-btn ch-pri ch-wide">{tri("ساخت گروه", "دروستکردنی گرووپ", "Make the group")}</button></form></details>
<details class="ch-gform"><summary>{tri("پیوستن به گروه", "چوونە ناو گرووپ", "Join a group")}</summary>
<form id="ch-gjoin-f" autocomplete="off">
<input id="ch-gjoin-n" type="text" maxlength="400" dir="auto" spellcheck="false" aria-label="invitation code or group name">
<input id="ch-gjoin-p" type="password" maxlength="200" autocomplete="off" aria-label="group password">
<p class="ch-note">{tri("کد دعوتی که گرفته‌اید را در خانهٔ اول بگذارید و رمز را خالی بگذارید؛ یا نام گروه رمزدار را بنویسید و رمزش را.",
"ئەو کۆدی بانگهێشتەی وەرتگرتووە لە خانەی یەکەمدا دابنێ و وشەی نهێنی بەتاڵ بهێڵە؛ یان ناوی گرووپی وشەی نهێنیدار و وشەی نهێنییەکەی بنووسە.",
"Paste the invitation code you were given in the first box and leave the password empty, or write the name of a password group and its password.")}</p>
<button type="submit" class="ch-btn ch-wide">{tri("پیوستن", "چوونە ژوورەوە", "Join")}</button></form></details></section>
<section class="ch-sec"><h3>{tri("نام من", "ناوەکەم", "My name")}</h3>
<form class="ch-row" id="ch-nick-f" autocomplete="off"><input id="ch-nick" type="text" maxlength="24" dir="auto" spellcheck="false" aria-label="nickname">
<button type="submit" class="ch-btn">{tri("ذخیره", "پاشەکەوت", "Save")}</button></form>
<p class="ch-note">{tri("در هر کانال یک کلید جدا دارید، پس کسی نمی‌تواند پیام‌های شما را در کانال‌های مختلف به هم ربط بدهد.",
                        "لە هەر کەناڵێکدا کلیلێکی جیات هەیە، بۆیە کەس ناتوانێت نامەکانت لە کەناڵە جیاوازەکاندا پێکەوە گرێ بدات.",
                        "You have a separate key in every channel, so nobody can link what you write in different channels.")}</p></section>
<section class="ch-sec"><h3>{tri("کیف پول چت (اختیاری)", "جزدانی چات (ئارەزوومەندانە)", "Chat wallet (optional)")}</h3><p class="ch-note">{tri("مبلغ‌های کوچک بیت‌کوین را بگیرید و در پیام بفرستید. تازه‌کار هستید؟ اول راهنما را ببینید.", "بڕی بچووکی بیتکۆین وەربگرە و لە نامەدا بینێرە. تازەکاریت؟ سەرەتا ڕێنماییەکە ببینە.", "Receive small amounts of bitcoin and send them in messages. New to this? See the guide first.")}</p><button type="button" class="ch-btn ch-wide" id="ch-wguide-btn">{tri("راهنمای کیف پول از صفر", "ڕێنمایی جزدان لە سفرەوە", "Wallet guide from zero")}</button><button type="button" class="ch-btn ch-wide" id="ch-wallet-btn">{tri("باز کردن کیف پول", "کردنەوەی جزدان", "Open the wallet")}</button></section>
<section class="ch-sec ch-danger"><p class="ch-note" id="ch-mutes"></p>
<button type="button" class="ch-link" id="ch-unmute">{tri("برداشتن همهٔ بی‌صداها", "لابردنی هەموو بێدەنگەکان", "Unmute everyone")}</button>
<button type="button" class="ch-btn ch-warn ch-wide" id="ch-wipe">{tri("پاک کردن همه‌چیز در این مرورگر", "سڕینەوەی هەموو شتێک لەم وێبگەڕەدا", "Erase everything in this browser")}</button></section>
</aside>"""
    chat = f"""<div class="ch-main">
<header class="ch-bar">
<button type="button" class="ch-ib ch-back" id="ch-back" hidden aria-label="back"><span aria-hidden="true">‹</span></button>
<div class="ch-head"><h2 class="ch-title" id="ch-title"></h2><p class="ch-sub" id="ch-sub"></p></div>
<button type="button" class="ch-btn ch-helpbtn" id="ch-help-btn" aria-controls="ch-help" aria-haspopup="dialog"><span class="ch-q" aria-hidden="true">؟</span>{tri("راهنما", "ڕێنمایی", "Help", cls="ch-hl")}</button>
<button type="button" class="ch-btn ch-sidebtn" id="ch-side-btn" aria-controls="ch-side" aria-expanded="false"><svg class="ch-sic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 6h16M4 12h16M4 18h10"/></svg>{tri("کانال‌ها", "کەناڵەکان", "Channels")}</button>
</header>
<div class="ch-gbar" id="ch-gbar" hidden><button type="button" class="ch-btn" id="ch-g-inv">{tri("کد دعوت", "کۆدی بانگهێشت", "Invitation code")}</button><button type="button" class="ch-btn ch-warn" id="ch-g-leave">{tri("خروج از گروه", "دەرچوون لە گرووپ", "Leave the group")}</button></div>
<div class="ch-ginv" id="ch-ginv" hidden><p class="ch-note">{tri("هر کس این کد را داشته باشد می‌تواند پیام‌های گروه را بخواند و بنویسد. فقط به آدم‌های مطمئن و در پیام خصوصی بدهید.",
"هەر کەسێک ئەم کۆدەی هەبێت دەتوانێت نامەکانی گرووپ بخوێنێتەوە و بنووسێت. تەنها بیدە بە کەسانی متمانەپێکراو و لە نامەی تایبەتدا.",
"Anyone with this code can read and write in the group. Give it only to people you trust, in a private message.")}</p>
<div class="ch-row"><input id="ch-ginv-code" type="text" readonly dir="ltr" spellcheck="false" aria-label="invitation code"><button type="button" class="ch-btn ch-pri" id="ch-ginv-copy">{tri("کپی", "کۆپی", "Copy")}</button></div></div>
<div class="ch-levels" id="ch-levels" role="group" aria-label="channel size" hidden></div>
<div class="ch-status" id="ch-status" role="status"></div>
<div class="ch-tip" id="ch-tip" hidden><span>{tri("تازه آمده‌اید؟ راهنمای یک‌دقیقه‌ای چت را ببینید.", "تازە هاتوویت؟ ڕێنمایی یەک خولەکیی چاتەکە ببینە.", "New here? Read the one-minute guide to the chat.")}</span><button type="button" class="ch-btn ch-pri" data-act="help">{tri("دیدن راهنما", "بینینی ڕێنمایی", "Open the guide")}</button><button type="button" class="ch-x" id="ch-tip-x" aria-label="close">×</button></div>
<div class="ch-list" id="ch-list" aria-live="polite"></div>
<div class="ch-rec" id="ch-rec" role="status" hidden></div>
<form class="ch-form" id="ch-form" autocomplete="off">
<button type="button" class="ch-tool" id="ch-att" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.5 6.5 8.4 14.6a2 2 0 0 0 2.8 2.8l8.1-8.1a4 4 0 0 0-5.7-5.7L5.5 11.7a6 6 0 0 0 8.5 8.5l6.5-6.5"/></svg></button>
<button type="button" class="ch-tool ch-pay" id="ch-pay" hidden><span aria-hidden="true">₿</span></button>
<input type="file" id="ch-file" hidden tabindex="-1">
<textarea id="ch-in" rows="1" maxlength="4000" dir="auto" aria-label="message" enterkeyhint="send"></textarea>
<span class="ch-count" id="ch-count" aria-live="polite"></span>
<button type="button" class="ch-tool" id="ch-mic" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg></button>
<button type="submit" class="ch-send" id="ch-send" aria-label="send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 21 3l-8.5 18-2.2-7.3Z"/></svg></button>
</form>
</div>"""
    menu = """<div class="ch-menu" id="ch-menu" role="menu" hidden><p class="ch-mname" id="ch-m-name" translate="no" dir="auto"></p>
<button type="button" role="menuitem" id="ch-m-dm"></button><button type="button" role="menuitem" id="ch-m-at"></button><button type="button" role="menuitem" id="ch-m-mute"></button></div>
<div class="ch-toast" id="ch-toast" role="status" hidden></div>"""
    help_ = guide()
    return {"cfg": cfg, "chat": chat, "side": side, "welcome": welcome, "menu": menu + "\n" + help_}


WALLET = ("assets/vendor/qrcode.js", "assets/chat/cashu.js", "assets/chat/wallet.js")


def wallet_assets():
    """the wallet's scripts, loaded by chat.js only on first use, each with its integrity hash"""
    import build_swap as SW
    aj = json.dumps([{"t": "js", "u": "/" + j + SW.ver(j), "i": SW.sri(j)} for j in WALLET], separators=(",", ":"))
    return f'<script type="application/json" id="ch-wassets">{aj.replace("<", "\\u003c")}</script>'


def nojs():
    return (f'<p class="ch-nojs" id="ch-nojs-t">{tri("چت انتخاب در مرورگر شما اجرا می‌شود و به جاوااسکریپت نیاز دارد.", "چاتی ئینتیخاب لە وێبگەڕەکەتدا کار دەکات و پێویستی بە جاڤاسکریپتە.", "Entekhab Chat runs in your browser and needs JavaScript.")}</p>\n'
            f'<p class="ch-nojs" id="ch-nojs" hidden>{tri("این مرورگر از چیزهایی که چت لازم دارد پشتیبانی نمی‌کند. لطفاً نسخهٔ تازه‌تری از مرورگر را امتحان کنید.", "ئەم وێبگەڕە پشتگیریی ئەو شتانە ناکات کە چاتەکە پێویستی پێیانە. تکایە وەشانێکی نوێتری وێبگەڕ تاقی بکەرەوە.", "This browser does not support what the chat needs. Please try a newer browser.")}</p>')


ME = os.path.join(ROOT, "me", "index.html")
ME_A, ME_B = "<!--ch:embed-->", "<!--/ch:embed-->"


def embed():
    """the chat inside «فضای من»: the same app, same keys, names and channels (one browser store); the page loads the
    scripts only when the tab is opened (assets listed in #ch-assets with their integrity hashes)"""
    import build_swap as SW
    P = parts()
    assets = [{"t": "css", "u": "/" + CSS + SW.ver(CSS), "i": SW.sri(CSS)}] + \
             [{"t": "js", "u": "/" + j + SW.ver(j), "i": SW.sri(j)} for j in JS]
    aj = json.dumps(assets, separators=(",", ":")).replace("<", "\\u003c")
    return (f'{ME_A}<div class="ch-wrap ch-embed" id="ch-main" data-embed="1">\n'
            f'<script type="application/json" id="ch-cfg">{P["cfg"]}</script><script type="application/json" id="ch-assets">{aj}</script>{wallet_assets()}\n'
            f'{nojs()}\n<div class="ch-app" id="ch-app" hidden>\n{P["chat"]}\n{P["side"]}\n<div class="ch-scrim" id="ch-scrim" aria-hidden="true"></div>\n</div>\n'
            f'{P["welcome"]}\n{P["menu"]}\n'
            f'<p class="ch-emb-more"><a href="/chat/">{tri("صفحهٔ کامل چت انتخاب و توضیح طرز کار", "پەڕەی تەواوی چاتی ئینتیخاب و ڕوونکردنەوەی کارکردنی", "The full Entekhab Chat page and how it works")}</a></p>\n'
            f'</div>{ME_B}')


def inject_me():
    with open(ME, encoding="utf-8") as f:
        doc = f.read()
    a, b = doc.find(ME_A), doc.find(ME_B)
    if a < 0 or b < a:
        raise SystemExit("build_chat: the chat markers are missing in me/index.html")
    doc = doc[:a] + embed() + doc[b + len(ME_B):]
    with open(ME, "w", encoding="utf-8") as f:
        f.write(doc)
    print("build_chat: «فضای من» chat tab written")


def main():
    import chrome
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(chrome.inject_doc(page()))
    print("build_chat: /chat/ written")
    inject_me()
    return 0


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    sys.exit(main())
