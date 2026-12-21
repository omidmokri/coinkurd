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
SITE_SCRIPTS = ("ui2.js", "nx.js", "deep.js", "chrome.js")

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
    import pro_langs
    title = "چت انتخاب: گفت‌وگوی ناشناس و رمزنگاری‌شده بر اساس مکان | entekhab.net"
    desc = ("چت انتخاب: با آدم‌های شهر و منطقهٔ خودتان گفت‌وگو کنید؛ بدون ثبت‌نام، بدون شماره تلفن و بدون سرور مرکزی. "
            "پیام خصوصی رمزنگاری‌شدهٔ سرتاسری، فارسی و کوردی.")
    styles = "".join(f'<link rel="stylesheet" href="/assets/{f}?v={v}">' for f, v in (
        ("chrome.css", chrome.VER), ("ui2.css", chrome.UI2_VER), ("nx.css", chrome.NX_VER), ("deep.css", chrome.DEEP_VER)))
    vers = {"ui2.js": chrome.UI2_VER, "nx.js": chrome.NX_VER, "deep.js": chrome.DEEP_VER, "chrome.js": chrome.VER}
    own = "".join(f'<script src="/{j}{SW.ver(j)}" integrity="{SW.sri(j)}" defer></script>' for j in JS)
    scripts = own + "".join(f'<script src="/assets/{f}?v={vers[f]}" defer></script>' for f in SITE_SCRIPTS)
    css = f'<link rel="stylesheet" href="/{CSS}{SW.ver(CSS)}" integrity="{SW.sri(CSS)}">'
    locs = {r[0]: ("ku" if r[0] == "kmr" else r[3]) for r in pro_langs.LANGS}
    cities = [{"fa": a, "ckb": b, "en": c, "lat": la, "lon": lo} for a, b, c, la, lo in CITIES]
    cfg = json.dumps({"loc": locs, "cities": cities}, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    welcome = f"""<template id="ch-welcome-t"><div class="ch-welcome">
<p class="ch-wh">{tri("کجا گفت‌وگو کنیم؟", "لە کوێ گفتوگۆ بکەین؟", "Where shall we talk?")}</p>
<p>{tri("هر ناحیه یک کانال دارد. کانال ناحیهٔ خودتان را باز کنید یا یکی از شهرها را انتخاب کنید.",
         "هەر ناوچەیەک کەناڵێکی هەیە. کەناڵی ناوچەی خۆت بکەرەوە یان یەکێک لە شارەکان هەڵبژێرە.",
         "Every area has a channel. Open the channel of your own area, or pick one of the cities.")}</p>
<div class="ch-wbtns"><button type="button" class="ch-btn ch-pri" data-act="locate">{tri("کانال ناحیهٔ من", "کەناڵی ناوچەکەم", "My area's channel")}</button>
<button type="button" class="ch-btn" data-act="cities">{tri("انتخاب شهر", "هەڵبژاردنی شار", "Pick a city")}</button></div>
<p class="ch-note">{tri("موقعیت دقیق شما هیچ‌جا فرستاده نمی‌شود: مرورگر فقط یک کد ناحیهٔ تقریبی می‌سازد.",
                        "شوێنی وردت هیچ کوێیەک نانێردرێت: وێبگەڕەکە تەنها کۆدێکی نزیکەیی ناوچە دروست دەکات.",
                        "Your exact position is never sent: the browser only makes a rough area code.")}</p>
</div></template>"""
    side = f"""<aside class="ch-side" id="ch-side" aria-label="channels">
<div class="ch-sidehead"><b>{tri("کانال‌ها", "کەناڵەکان", "Channels")}</b><button type="button" class="ch-x" id="ch-side-close" aria-label="close">×</button></div>
<section class="ch-sec"><h3>{tri("ناحیهٔ من", "ناوچەکەم", "My area")}</h3>
<button type="button" class="ch-btn ch-pri ch-wide" id="ch-locate">{tri("پیدا کردن کانال ناحیهٔ من", "دۆزینەوەی کەناڵی ناوچەکەم", "Find my area's channel")}</button>
<p class="ch-note" id="ch-locst" role="status" aria-live="polite"></p></section>
<section class="ch-sec"><h3>{tri("شهرها", "شارەکان", "Cities")}</h3><div class="ch-cities" id="ch-cities"></div></section>
<section class="ch-sec"><h3>{tri("رفتن با کد ناحیه", "چوون بە کۆدی ناوچە", "Go to an area code")}</h3>
<form class="ch-row" id="ch-code-f" autocomplete="off"><input id="ch-code" type="text" maxlength="9" dir="ltr" spellcheck="false" autocapitalize="off" placeholder="#sv8" aria-label="area code">
<button type="submit" class="ch-btn">{tri("برو", "بڕۆ", "Go")}</button></form></section>
<section class="ch-sec"><h3>{tri("گفت‌وگوهای خصوصی", "گفتوگۆ تایبەتەکان", "Private conversations")}</h3><div class="ch-dms" id="ch-dms"></div></section>
<section class="ch-sec"><h3>{tri("نام من", "ناوەکەم", "My name")}</h3>
<form class="ch-row" id="ch-nick-f" autocomplete="off"><input id="ch-nick" type="text" maxlength="24" dir="auto" spellcheck="false" aria-label="nickname">
<button type="submit" class="ch-btn">{tri("ذخیره", "پاشەکەوت", "Save")}</button></form>
<p class="ch-note">{tri("در هر کانال یک کلید جدا دارید، پس کسی نمی‌تواند پیام‌های شما را در کانال‌های مختلف به هم ربط بدهد.",
                        "لە هەر کەناڵێکدا کلیلێکی جیات هەیە، بۆیە کەس ناتوانێت نامەکانت لە کەناڵە جیاوازەکاندا پێکەوە گرێ بدات.",
                        "You have a separate key in every channel, so nobody can link what you write in different channels.")}</p></section>
<section class="ch-sec ch-danger"><p class="ch-note" id="ch-mutes"></p>
<button type="button" class="ch-link" id="ch-unmute">{tri("برداشتن همهٔ بی‌صداها", "لابردنی هەموو بێدەنگەکان", "Unmute everyone")}</button>
<button type="button" class="ch-btn ch-warn ch-wide" id="ch-wipe">{tri("پاک کردن همه‌چیز در این مرورگر", "سڕینەوەی هەموو شتێک لەم وێبگەڕەدا", "Erase everything in this browser")}</button></section>
</aside>"""
    chat = f"""<div class="ch-main">
<header class="ch-bar">
<button type="button" class="ch-ib ch-back" id="ch-back" hidden aria-label="back"><span aria-hidden="true">‹</span></button>
<div class="ch-head"><h2 class="ch-title" id="ch-title"></h2><p class="ch-sub" id="ch-sub"></p></div>
<button type="button" class="ch-btn ch-sidebtn" id="ch-side-btn" aria-controls="ch-side" aria-expanded="false">{tri("کانال‌ها", "کەناڵەکان", "Channels")}</button>
</header>
<div class="ch-levels" id="ch-levels" role="group" aria-label="channel size" hidden></div>
<div class="ch-status" id="ch-status" role="status"></div>
<div class="ch-list" id="ch-list" aria-live="polite"></div>
<form class="ch-form" id="ch-form" autocomplete="off">
<textarea id="ch-in" rows="1" maxlength="4000" dir="auto" aria-label="message" enterkeyhint="send"></textarea>
<span class="ch-count" id="ch-count" aria-live="polite"></span>
<button type="submit" class="ch-send" id="ch-send" aria-label="send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 21 3l-8.5 18-2.2-7.3Z"/></svg></button>
</form>
</div>"""
    menu = """<div class="ch-menu" id="ch-menu" role="menu" hidden><p class="ch-mname" id="ch-m-name" translate="no" dir="auto"></p>
<button type="button" role="menuitem" id="ch-m-dm"></button><button type="button" role="menuitem" id="ch-m-at"></button><button type="button" role="menuitem" id="ch-m-mute"></button></div>
<div class="ch-toast" id="ch-toast" role="status" hidden></div>"""
    doc = f"""<!doctype html><html lang="fa" dir="rtl" class="ek-v2 ek-v3 ek-deep" data-csp="relays"><head><meta charset="utf-8">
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
<script type="application/json" id="ch-cfg">{cfg}</script>
</head><body class="ch-body">
{chrome.header("fa")}
<main class="ch-wrap" id="ch-main">
<div class="ch-hero">
<h1>{tri("چت انتخاب", "چاتی ئەنتخاب", "Entekhab Chat")}</h1>
<p class="ch-lead">{tri("با آدم‌های شهر و منطقهٔ خودتان گفت‌وگو کنید؛ بدون ثبت‌نام، بدون شماره تلفن و بدون سرور مرکزی. پیام‌های خصوصی سرتاسری رمزنگاری می‌شوند.",
                         "لەگەڵ خەڵکی شار و ناوچەکەی خۆت گفتوگۆ بکە؛ بێ تۆمارکردن، بێ ژمارەی تەلەفۆن و بێ سێرڤەری ناوەندی. نامە تایبەتەکان لە سەرەوە تا خوارەوە نهێنی دەکرێن.",
                         "Talk with people in your own city and area; no sign-up, no phone number and no central server. Private messages are end-to-end encrypted.")}</p>
</div>
<p class="ch-nojs" id="ch-nojs-t">{tri("چت انتخاب در مرورگر شما اجرا می‌شود و به جاوااسکریپت نیاز دارد.", "چاتی ئەنتخاب لە وێبگەڕەکەتدا کار دەکات و پێویستی بە جاڤاسکریپتە.", "Entekhab Chat runs in your browser and needs JavaScript.")}</p>
<p class="ch-nojs" id="ch-nojs" hidden>{tri("این مرورگر از چیزهایی که چت لازم دارد پشتیبانی نمی‌کند. لطفاً نسخهٔ تازه‌تری از مرورگر را امتحان کنید.", "ئەم وێبگەڕە پشتگیریی ئەو شتانە ناکات کە چاتەکە پێویستی پێیانە. تکایە وەشانێکی نوێتری وێبگەڕ تاقی بکەرەوە.", "This browser does not support what the chat needs. Please try a newer browser.")}</p>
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


def main():
    import chrome
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(chrome.inject_doc(page()))
    print("build_chat: /chat/ written")
    return 0


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    sys.exit(main())
