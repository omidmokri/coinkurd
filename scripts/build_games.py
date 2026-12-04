#!/usr/bin/env python3
"""Builds /games/ — open-source trading learning games, self-hosted (fa / ckb / en in one page; the other languages
come from build_lang_pages.py and assets/i18n.js like every other page). Run after build_pages.py.

Each game is a copy of an MIT-licensed project kept in its own folder under games/ with its LICENSE file and a
note of what was changed. This page only frames it and credits the author by name.
  games/trading-game/  The Trading Game, Michael Schwartz, MIT (github.com/michaelsboost/TheTradingGame)
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_pages as BP  # noqa: E402
import build_reality as BR  # noqa: E402
from reality_common import L  # noqa: E402

e = BP.e
VER = "1"

T = {
    "title": L("بازی‌های آموزشی ترید", "یارییە فێرکارییەکانی ترەید", "Trading learning games"),
    "desc": L("با بازی یاد بگیر: ریاضی معامله، اندازهٔ پوزیشن، هزینه‌ها و ریسک را بدون پول واقعی امتحان کن. بازی‌های متن‌باز و رایگان، روی همین سایت.",
              "بە یاری فێربە: بیرکاریی مامەڵە، قەبارەی پۆزیشن، تێچوون و مەترسی بەبێ پارەی ڕاستەقینە تاقی بکەرەوە. یاریی سەرچاوە-کراوە و بێبەرامبەر، لەسەر هەمان ماڵپەڕ.",
              "Learn by playing: try the maths of trading, position size, costs and risk with no real money. Free, open-source games, right on this site."),
    "home": L("خانه", "ماڵەوە", "Home"),
    "local": L("همه‌چیز در مرورگر خودت اجرا می‌شود. نه حسابی لازم است، نه کیف پولی، و هیچ پول یا داده‌ای از تو جایی فرستاده نمی‌شود.",
               "هەموو شتێک لە وێبگەڕی خۆتدا دەکرێت. نە هەژمار پێویستە، نە جزدان، و هیچ پارە یان داتایەکی تۆ بۆ هیچ شوێنێک نانێردرێت.",
               "Everything runs in your own browser. No account, no wallet, and no money or data of yours is sent anywhere."),
    "ttg": L("بازی ترید (The Trading Game)", "یاریی ترەید (The Trading Game)", "The Trading Game"),
    "ttg_d": L("شبیه‌ساز مونت‌کارلو: درصد برد، ریسک هر معامله، حد سود و ضرر، کارمزد و لغزش قیمت را تنظیم کن و هزاران آیندهٔ ممکن حسابت را ببین؛ سود میانگین، بیشترین افت، طولانی‌ترین زنجیرهٔ باخت و احتمال این‌که دیگر نتوانی ادامه بدهی. نیم ریسک، ریسک عادی و دو برابر ریسک را روی همان معامله‌ها کنار هم مقایسه می‌کند.",
               "هاوشێوەکەری مۆنتی‌کارلۆ: ڕێژەی بردنەوە، مەترسیی هەر مامەڵەیەک، سنووری قازانج و زەرەر، کرێ و خلیسکانی نرخ ڕێک بخە و هەزاران داهاتووی گونجاوی هەژمارەکەت ببینە؛ تێکڕای قازانج، گەورەترین داکەوتن، درێژترین زنجیرەی دۆڕان و ئەگەری ئەوەی چیتر نەتوانیت بەردەوام بیت. نیوە مەترسی، مەترسیی ئاسایی و دوو هێندە مەترسی لەسەر هەمان مامەڵەکان بەراورد دەکات.",
               "A Monte Carlo simulator: set your win rate, risk per trade, stop and target, fees and slippage, and see thousands of possible futures for your account: average result, deepest drawdown, longest losing streak and the chance you can no longer continue. It compares half, normal and double risk on the same trades."),
    "markets": L("بازارها: کریپتو، فیوچرز، فارکس، سهام، آپشن و باینری آپشن", "بازاڕەکان: کریپتۆ، فیوچەرز، فۆرێکس، پشک، ئۆپشن و باینەری ئۆپشن",
                 "Markets: crypto, futures, forex, stocks, options and binary options"),
    "en_ui": L("متن خود بازی انگلیسی است.", "دەقی خودی یارییەکە ئینگلیزییە.", "The game itself is in English."),
    "full": L("باز کردن در صفحهٔ کامل", "کردنەوە لە پەڕەی تەواو", "Open full screen"),
    "by": L("ساختهٔ", "دروستکراوی", "Made by"),
    "lic": L("متن‌باز با مجوز MIT", "سەرچاوە-کراوە بە مۆڵەتی MIT", "Open source under the MIT licence"),
    "src": L("کد منبع", "کۆدی سەرچاوە", "Source code"),
    "lictxt": L("متن مجوز", "دەقی مۆڵەت", "Licence text"),
    "edu": L("این بازی آموزشی است و توصیهٔ مالی نیست. نتیجه‌ها از فرض‌های خودت می‌آیند، نه از قیمت واقعی بازار، و سود در شبیه‌سازی یعنی سود در بازار واقعی نیست.",
             "ئەم یارییە فێرکارییە و ئامۆژگاریی دارایی نییە. ئەنجامەکان لە گریمانەکانی خۆتەوە دێن، نەک لە نرخی ڕاستەقینەی بازاڕ، و قازانج لە هاوشێوەکردندا واتای قازانج لە بازاڕی ڕاستەقینە نییە.",
             "An educational game, not financial advice. Results come from your own assumptions, not live market prices, and profit in a simulation is not profit in a real market."),
}

CSS = """
.gm-card{background:linear-gradient(160deg,rgba(255,255,255,.05),rgba(255,255,255,.015));border:1px solid var(--line);border-radius:18px;padding:16px 18px;margin:16px 0}
.gm-card h2{margin:0 0 8px;font-size:1.2rem}.gm-card p{margin:6px 0;color:#d6d6d0;line-height:1.9;font-size:.93rem}
.gm-tags{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.gm-tags span{border:1px solid var(--line);border-radius:12px;padding:2px 10px;font-size:.78rem;color:var(--mute)}
.gm-act{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px;align-items:center}
.gm-btn{display:inline-flex;align-items:center;gap:6px;background:var(--acc);color:#000;border-radius:99px;padding:8px 16px;font-weight:800;font-size:.9rem;text-decoration:none}
.gm-btn:hover{text-decoration:none;filter:brightness(1.08)}
.gm-cred{font-size:.82rem;color:var(--mute);margin-top:10px;line-height:1.9}.gm-cred a{color:var(--ink)}
.gm-frame{display:block;width:100%;height:1400px;border:1px solid var(--line);border-radius:16px;background:#0b101b;margin:12px 0 0;color-scheme:dark}
@media(max-width:640px){.gm-card{padding:13px 13px}.gm-frame{border-radius:12px;height:2200px}}
"""

# the iframe reports its height (games/trading-game/ek.js); only a message from this origin and from that frame counts
JS = r"""(function(){var f=document.getElementById('gm-ttg');if(!f)return;
window.addEventListener('message',function(ev){if(ev.origin!==location.origin||ev.source!==f.contentWindow)return;
var d=ev.data;if(!d||d.ek!=='ttg-h')return;var h=Math.max(600,Math.min(20000,+d.h||0));if(h)f.style.height=(h+4)+'px'})})();"""

SRC_URL = "https://github.com/michaelsboost/TheTradingGame"


def page():
    def intro(lg):
        return (f"<div class='meta'><a href='/'>{T['home'][lg]}</a> / {e(T['title'][lg])}</div>"
                f"<h1>{e(T['title'][lg])}</h1><p class='rc-lead'>{e(T['desc'][lg])}</p><p class='note'>{e(T['local'][lg])}</p>")

    def card(lg):
        return (f"<section class='gm-card'><h2>🎲 {e(T['ttg'][lg])}</h2><p>{e(T['ttg_d'][lg])}</p>"
                f"<div class='gm-tags'><span>{e(T['markets'][lg])}</span><span>{e(T['en_ui'][lg])}</span></div>"
                f"<div class='gm-act'><a class='gm-btn' href='/games/trading-game/'>{e(T['full'][lg])} ↗</a></div>"
                f"<p class='gm-cred'>{e(T['by'][lg])} <b dir='ltr'>Michael Schwartz</b> · {e(T['lic'][lg])} · "
                f"<a href='{SRC_URL}' target='_blank' rel='noopener noreferrer'>{e(T['src'][lg])}</a> · "
                f"<a href='/games/trading-game/LICENSE.md' target='_blank' rel='noopener'>{e(T['lictxt'][lg])}</a></p>"
                f"<p class='note'>{e(T['edu'][lg])}</p></section>")

    frame = ("<iframe id='gm-ttg' class='gm-frame' src='/games/trading-game/' title='The Trading Game' loading='lazy' "
             "referrerpolicy='same-origin'></iframe>")
    body = BR.tri(intro) + BR.tri(card) + frame + f"<script>{BR.LANG_JS}</script><script>{JS}</script>"
    ld = {"@context": "https://schema.org", "@type": "CollectionPage", "name": T["title"]["en"], "description": T["desc"]["en"],
          "url": "https://entekhab.net/games/", "inLanguage": ["fa", "ckb", "en"], "isAccessibleForFree": True,
          "hasPart": [{"@type": "VideoGame", "name": "The Trading Game", "url": "https://entekhab.net/games/trading-game/",
                       "author": {"@type": "Person", "name": "Michael Schwartz"}, "license": "https://opensource.org/licenses/MIT",
                       "isBasedOn": SRC_URL, "gamePlatform": "Web browser", "isAccessibleForFree": True}]}
    extra = f"<style>{BR.RCSS}{CSS}</style><script type='application/ld+json'>{BP.sj(ld)}</script>"
    return BP.page("games/", T["title"]["fa"], T["desc"]["fa"], body, extra)


def main():
    url = page()
    BR.add_to_sitemap([url])
    print("games:", url)


if __name__ == "__main__":
    main()
