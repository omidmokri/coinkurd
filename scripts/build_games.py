#!/usr/bin/env python3
"""Builds /games/ — the Bitcoin Arcade (seven 3D games of our own, 21 bitcoins to win as game points) and, below it, the
open-source trading learning game (fa / ckb / en in one page; the other languages come from build_lang_pages.py and
assets/i18n.js like every other page). Run after build_pages.py. Author: Omid Dabbaghchi Mokri

The arcade: games/<id>/ (its page is written by scripts/build_arcade.py, which also holds the titles and words used here),
engine and models in assets/arcade/, model scripts in scripts/arcade/. Progress lives in localStorage.ek_arcade and this
page only reads it. The bitcoins are points: nothing here is real money, and the page says so.
Any other game is a copy of an MIT-licensed project kept in its own folder under games/ with its LICENSE file and a
note of what was changed. This page only frames it and credits the author by name.
  games/trading-game/  The Trading Game, Michael Schwartz, MIT (github.com/michaelsboost/TheTradingGame)
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_arcade as AR  # noqa: E402
import build_pages as BP  # noqa: E402
import build_reality as BR  # noqa: E402
from reality_common import L  # noqa: E402

e = BP.e
VER = "1"

T = {
    "title": L("هفت بازی سه‌بعدی بیت‌کوین", "حەوت یاریی سێ‌ڕەهەندیی بیتکۆین", "Seven 3D bitcoin games"),
    "desc": L("هفت بازی سه‌بعدی رایگان در مرورگر: رانندگی، پارکور، نبرد دریایی و بیشتر. هر بازی ۳ بیت‌کوین دارد، جمعاً ۲۱. امتیاز بازی است، نه پول واقعی.",
              "حەوت یاریی سێ‌ڕەهەندیی بێبەرامبەر لە وێبگەڕدا: لێخوڕین، پارکۆر، جەنگی دەریایی و زیاتر. هەر یارییەک ٣ بیتکۆینی هەیە، کۆی گشتی ٢١. خاڵی یارییە، نەک پارەی ڕاستەقینە.",
              "Seven free 3D games in your browser: driving, parkour, a sea battle and more. Three bitcoins in each, 21 in all. Game points, not real money."),
    "h1": L("هفت بازی، ۲۱ بیت‌کوین", "حەوت یاری، ٢١ بیتکۆین", "Seven games, 21 bitcoins"),
    "lead": L("هر بازی سه هدف دارد و هر هدف یک بیت‌کوین به گاوصندوقت اضافه می‌کند. سر جمع ۲۱ تا، چون بیت‌کوین واقعی هم سقف دارد: ۲۱ میلیون، نه یکی بیشتر.",
              "هەر یارییەک سێ ئامانجی هەیە و هەر ئامانجێک بیتکۆینێک دەخاتە گەنجینەکەتەوە. کۆی گشتی ٢١، چونکە بیتکۆینی ڕاستەقینەش سنووری هەیە: ٢١ ملیۆن، نەک یەک دانە زیاتر.",
              "Every game has three goals, and every goal adds one bitcoin to your vault. 21 in all, because the real thing has a cap too: 21 million, and not one more."),
    "vault": L("گاوصندوق تو", "گەنجینەکەت", "Your vault"), "of": L("از ۲۱", "لە ٢١", "of 21"), "best": L("بهترین دور", "باشترین گەڕ", "Best run"),
    "go": L("شروع بازی", "دەستپێکردنی یاری", "Start playing"), "cont": L("ادامه: {}", "بەردەوامبوون: {}", "Continue: {}"),
    "pts": L("بیت‌کوین‌های این‌جا امتیاز بازی‌اند؛ پول واقعی نیستند و قابل برداشت یا فروش نیستند.", "بیتکۆینەکانی ئێرە خاڵی یارین؛ پارەی ڕاستەقینە نین و ناکرێت دەربهێنرێن یان بفرۆشرێن.",
             "The bitcoins here are game points. They are not real money and cannot be withdrawn or sold."),
    "f1": L("بدون دوربین و حساب", "بێ کامێرا و هەژمار", "No camera, no account"),
    "f1d": L("هیچ بازی‌ای دوربین، میکروفون یا ثبت‌نام نمی‌خواهد و چیزی از دستگاهت جایی فرستاده نمی‌شود. پیشرفتت روی همین دستگاه می‌ماند.",
             "هیچ یارییەک کامێرا، مایکرۆفۆن یان تۆمارکردنی ناوێت و هیچ شتێک لە ئامێرەکەتەوە بۆ هیچ شوێنێک نانێردرێت. پێشکەوتنەکەت لەسەر هەمان ئامێر دەمێنێتەوە.",
             "No game asks for your camera, microphone or a sign-up, and nothing leaves your device. Your progress stays on this device."),
    "f2": L("گوشی، کامپیوتر، دسته", "مۆبایل، کۆمپیوتەر، دەسک", "Phone, computer, gamepad"),
    "f2d": L("با لمس، با کیبورد و ماوس، یا با دستهٔ بازی. اگر روی دستگاهت کند بود، از تنظیمات بازی «کیفیت تصویر» را روی «سبک» بگذار.",
             "بە دەستلێدان، بە کیبۆرد و ماوس، یان بە دەسکی یاری. ئەگەر لەسەر ئامێرەکەت خاو بوو، لە ڕێکخستنی یاری «کوالیتی وێنە» بخەرە سەر «سووک».",
             "Touch, keyboard and mouse, or a gamepad. If it runs slowly on your device, set “Picture quality” to “Light” in the game's settings."),
    "f3": L("پنج زبان", "پێنج زمان", "Five languages"),
    "f3d": L("فارسی، سورانی، کرمانجی، عربی و انگلیسی. زبان را از تنظیمات هر بازی عوض کن.", "فارسی، سۆرانی، کورمانجی، عەرەبی و ئینگلیزی. زمان لە ڕێکخستنی هەر یارییەک بگۆڕە.",
             "Persian, Sorani, Kurmanji, Arabic and English. Change the language in any game's settings."),
    "f4": L("در هر بازی یک نکته", "لە هەر یارییەک خاڵێک", "One idea in each game"),
    "f4d": L("هاوینگ، ترس بازار، زنجیرهٔ بلوک‌ها، شبکهٔ بی‌مرکز، نقدینگی، نود و کلید خصوصی؛ آخر هر دور یک نکتهٔ کوتاه و درست دربارهٔ بیت‌کوین می‌خوانی.",
             "هاڤینگ، ترسی بازاڕ، زنجیرەی بلۆکەکان، تۆڕی بێ ناوەند، نەختینەیی، نۆد و کلیلی تایبەت؛ لە کۆتایی هەر گەڕێکدا خاڵێکی کورت و ڕاست دەربارەی بیتکۆین دەخوێنیتەوە.",
             "The halving, market fear, the chain of blocks, a network without a centre, liquidity, nodes and private keys: every run ends with one short, true fact about bitcoin."),
    "w": L("جهان انتخاب", "جیهانی ئینتیخاب", "The Entekhab world"),
    "wk": L("کاوش روی ماه", "گەڕان لەسەر مانگ", "Exploring on the Moon"),
    "wd": L("پایگاهی خاموش روی ماه که با شش مأموریت روشنش می‌کنی. بلوک‌های واقعی بیت‌کوین آن‌جا فرود می‌آیند و درِ همین هفت بازی هم داخلش است.",
            "بنکەیەکی کوژاوە لەسەر مانگ کە بە شەش ئەرک دایدەگیرسێنیت. بلۆکی ڕاستەقینەی بیتکۆین لەوێ دەنیشنەوە و دەرگای هەر حەوت یارییەکەش لەناویدایە.",
            "A dark base on the Moon that you light with six missions. Real Bitcoin blocks land there, and the doors of these seven games are inside it."),
    "edu_h": L("و یک بازی آموزشی ترید", "و یارییەکی فێرکاریی ترەید", "And one trading learning game"),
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
.ag{--g:#f7931a;--g2:#ffd27a}.ag *{box-sizing:border-box}
.ag-hero{position:relative;overflow:hidden;border-radius:28px;margin:8px 0 18px;min-height:min(620px,78vh);display:flex;flex-direction:column;justify-content:flex-end;padding:clamp(20px,4vw,46px);isolation:isolate;background:#050505}
.ag-hero>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:34% 40%;z-index:-2;animation:agz 26s ease-in-out infinite alternate}
.ag-hero::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(0deg,rgba(5,5,6,.96) 0%,rgba(5,5,6,.80) 34%,rgba(5,5,6,.12) 72%,rgba(5,5,6,.24) 100%),linear-gradient(270deg,rgba(5,5,6,.80) 0%,rgba(5,5,6,.46) 40%,rgba(5,5,6,0) 74%)}
html[dir=ltr] .ag-hero::after{background:linear-gradient(0deg,rgba(5,5,6,.96) 0%,rgba(5,5,6,.80) 34%,rgba(5,5,6,.12) 72%,rgba(5,5,6,.24) 100%),linear-gradient(90deg,rgba(5,5,6,.80) 0%,rgba(5,5,6,.46) 40%,rgba(5,5,6,0) 74%)}
@keyframes agz{from{transform:scale(1.02)}to{transform:scale(1.10)}}
.ag-hero small.k{align-self:flex-start;font:700 .78rem/1 'Space Grotesk',sans-serif;letter-spacing:.22em;color:var(--g2)}
.ag-hero h1{margin:.28em 0 .22em;font-size:clamp(2.1rem,6.2vw,4.3rem);line-height:1.18;font-weight:900;background:linear-gradient(100deg,#fff4d8 0%,#ffd27a 34%,#f7931a 74%);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:none!important;filter:drop-shadow(0 3px 16px rgba(0,0,0,.65))}
.ag-hero p{max-width:720px;margin:0;color:#eceae2;line-height:2;font-size:1rem}
.ag-v{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;margin:20px 0 6px}.ag-v .grp{display:flex;gap:4px}
.ag-v i{width:clamp(21px,2.6vw,29px);aspect-ratio:1;border-radius:50%;border:1.5px dashed rgba(255,255,255,.34);background:rgba(255,255,255,.05);transition:.4s}
.ag i.on{border:0!important;background:url(/assets/coin-front.webp) center/cover!important;box-shadow:0 0 0 1px rgba(255,210,122,.6),0 4px 18px rgba(247,147,26,.45)}
.ag-cnt{font-size:.95rem;color:#cfcdc4}.ag-cnt b{font:800 1.7rem/1 'Space Grotesk',Vazirmatn,sans-serif;color:var(--g2);margin-inline:6px 4px}
.ag-act{display:flex;flex-wrap:wrap;align-items:center;gap:12px 18px;margin-top:16px}.ag-act span{font-size:.8rem;color:#b9b7ae;max-width:520px;line-height:1.8}
.ag-btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:10px 26px;border-radius:15px;font-weight:900;font-size:1.02rem;color:#1a0f00;text-decoration:none;background:linear-gradient(100deg,#ffe3a6,#ffb43c 45%,#f7931a);box-shadow:0 10px 34px rgba(247,147,26,.36),inset 0 1px 0 rgba(255,255,255,.6);transition:transform .15s,filter .15s}
.ag-btn:hover{text-decoration:none;transform:translateY(-2px);filter:brightness(1.06)}
.ag-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:14px;margin:0 0 22px;padding:0;list-style:none}
.ag-grid li{grid-column:span 2;margin:0;min-width:0}.ag-grid li:nth-child(-n+2),.ag-grid li:nth-child(n+6){grid-column:span 3}
.ag-c{position:relative;display:flex;flex-direction:column;justify-content:flex-end;height:100%;min-height:360px;border-radius:22px;overflow:hidden;color:#fff;text-decoration:none;isolation:isolate;background:#0c0c0d;box-shadow:inset 0 0 0 1px rgba(255,255,255,.10);transition:transform .25s,box-shadow .25s}
.ag-grid li:nth-child(-n+2) .ag-c,.ag-grid li:nth-child(n+6) .ag-c{min-height:440px}
.ag-c img{position:absolute;inset:0 0 auto;width:100%;height:78%;object-fit:cover;z-index:-2;transition:transform .7s cubic-bezier(.2,.7,.2,1)}
.ag-c::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(0deg,#0b0b0c 0%,#0b0b0c 23%,rgba(11,11,12,.80) 40%,rgba(11,11,12,.10) 70%,rgba(11,11,12,.16) 100%)}
.ag-c::after{content:"";position:absolute;inset:0;border-radius:22px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.10);pointer-events:none;transition:.25s}
.ag-c:hover,.ag-c:focus-visible{text-decoration:none;transform:translateY(-4px);box-shadow:0 22px 60px rgba(0,0,0,.5)}.ag-c:hover img,.ag-c:focus-visible img{transform:scale(1.06)}.ag-c:hover::after,.ag-c:focus-visible::after{box-shadow:inset 0 0 0 2px rgba(255,180,60,.85)}
.ag-t{padding:18px 20px 18px}.ag-t small{display:inline-block;color:var(--g2);font-weight:800;font-size:.78rem;margin-bottom:4px}
.ag-t h3{margin:0;font-size:clamp(1.3rem,2.4vw,1.75rem);font-weight:900;line-height:1.35;color:#fff}.ag-t p{margin:6px 0 0;color:#dcdad2;font-size:.88rem;line-height:1.85}
.ag-m{display:flex;align-items:center;gap:5px;margin-top:12px;font-size:.8rem;color:#c9c7be}.ag-m i{width:22px;height:22px;border-radius:50%;border:1.5px dashed rgba(255,255,255,.38);background:rgba(0,0,0,.3)}.ag-m .b{margin-inline-start:auto}.ag-m .b b{font-family:'Space Grotesk',sans-serif;color:var(--g2)}
.ag-n{position:absolute;top:14px;inset-inline-start:16px;font:800 .8rem/1 'Space Grotesk',Vazirmatn,sans-serif;padding:8px 11px;border-radius:99px;background:rgba(5,5,6,.62);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}
.ag-f{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:0 0 34px}.ag-f div{border:1px solid var(--line);border-radius:18px;padding:16px 16px 14px;background:linear-gradient(160deg,rgba(255,255,255,.05),rgba(255,255,255,.012))}.ag-f h3{margin:0 0 6px;font-size:1rem;color:var(--g2)}.ag-f p{margin:0;font-size:.85rem;line-height:1.95;color:#d3d1c9}
.ag-h2{margin:6px 0 10px;font-size:clamp(1.25rem,2.6vw,1.7rem)}
.ag-w{min-height:420px;margin:0 0 22px}.ag-w img{height:100%}.ag-w .ag-t{max-width:660px}
@media(max-width:980px){.ag-grid li,.ag-grid li:nth-child(-n+2),.ag-grid li:nth-child(n+6){grid-column:span 3}.ag-grid li:last-child{grid-column:span 6}.ag-f{grid-template-columns:repeat(2,1fr)}}
@media(max-width:640px){.ag-hero{border-radius:22px;min-height:78vh}.ag-hero::after,html[dir=ltr] .ag-hero::after{background:linear-gradient(0deg,rgba(5,5,6,.97) 0%,rgba(5,5,6,.86) 46%,rgba(5,5,6,.44) 64%,rgba(5,5,6,.06) 82%,rgba(5,5,6,.22) 100%)}.ag-hero>img{object-position:26% 40%}.ag-grid{gap:12px}.ag-grid li,.ag-grid li:nth-child(-n+2),.ag-grid li:nth-child(n+6),.ag-grid li:last-child{grid-column:1/-1}.ag-c,.ag-grid li:nth-child(-n+2) .ag-c,.ag-grid li:nth-child(n+6) .ag-c{min-height:min(104vw,430px)}.ag-f{grid-template-columns:1fr}.ag-v{gap:8px 12px}.ag-act .ag-btn{width:100%}}
@media(prefers-reduced-motion:reduce){.ag-hero>img{animation:none}.ag-c,.ag-c img,.ag-btn{transition:none}}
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

# the vault: what this device has won so far (localStorage.ek_arcade, written by assets/arcade/core.js); read only
VAULT_JS = r"""(function(){var G=%s,T=%s,D={fa:'۰۱۲۳۴۵۶۷۸۹',ckb:'٠١٢٣٤٥٦٧٨٩'};
function rd(){var o={};try{o=JSON.parse(localStorage.getItem('ek_arcade')||'{}')||{}}catch(e){}return typeof o==='object'?o:{}}
function dg(s,l){var d=D[l];return d?String(s).replace(/[0-9]/g,function(c){return d[+c]}).replace('.','٫'):String(s)}
function ap(){var o=rd(),n=0,nx=null,any=false;G.forEach(function(g){var x=o[g]&&typeof o[g]==='object'?o[g]:{},k=0;[1,2,3].forEach(function(i){var on=!!x['g'+i];if(on){n++;k++}
document.querySelectorAll('.ag i[data-g="'+g+'"][data-k="'+i+'"]').forEach(function(e){e.classList.toggle('on',on)})});if(+x.n>0)any=true;if(!nx&&k<3)nx=g;
var b=Math.max(0,Math.min(1e10,+x.best||0));document.querySelectorAll('.ag .b[data-g="'+g+'"]').forEach(function(e){var l=e.getAttribute('data-l');e.hidden=!b;if(b)e.querySelector('b').textContent='₿'+dg((b/1e8).toFixed(4),l)})});
document.querySelectorAll('.ag-cnt b').forEach(function(e){e.textContent=dg(n,e.getAttribute('data-l'))});
document.querySelectorAll('.ag-btn[data-l]').forEach(function(e){var l=e.getAttribute('data-l'),g=nx||G[0];e.href='/games/'+g+'/';e.textContent=any?T[l].c.replace('{}',T[l][g]):T[l].s})}
ap();window.addEventListener('storage',ap);window.addEventListener('pageshow',ap)})();"""

SRC_URL = "https://github.com/michaelsboost/TheTradingGame"
POST = "/assets/arcade/posters/"
DIG = {"fa": str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹"), "ckb": str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"), "en": {}}


def page():
    def coins(gid):
        return "".join(f"<i data-g='{gid}' data-k='{k}'></i>" for k in (1, 2, 3))

    def hero(lg):
        vault = "".join(f"<span class='grp'>{coins(g['id'])}</span>" for g in AR.GAMES)
        return (f"<div class='meta'><a href='/'>{T['home'][lg]}</a> / {e(T['title'][lg])}</div><div class='ag'><section class='ag-hero'>"
                f"<img src='{POST}sea.webp' srcset='{POST}sea-s.webp 800w, {POST}sea.webp 1600w' sizes='(max-width:1100px) 100vw, 1100px' alt='' width='1600' height='900' fetchpriority='high' decoding='async'>"
                f"<small class='k' dir='ltr'>BITCOIN ARCADE</small><h1>{e(T['h1'][lg])}</h1><p>{e(T['lead'][lg])}</p>"
                f"<div class='ag-v'>{vault}<span class='ag-cnt'>{e(T['vault'][lg])}<b data-l='{lg}'>{'0'.translate(DIG[lg])}</b>{e(T['of'][lg])}</span></div>"
                f"<div class='ag-act'><a class='ag-btn' data-l='{lg}' href='/games/{AR.GAMES[0]['id']}/'>{e(T['go'][lg])}</a><span>{e(T['pts'][lg])}</span></div></section>"
                "<ul class='ag-grid'>" + "".join(
                    f"<li><a class='ag-c' href='/games/{g['id']}/'><img src='{POST}{g.get('img', g['id'])}-s.webp' srcset='{POST}{g.get('img', g['id'])}-s.webp 800w, {POST}{g.get('img', g['id'])}.webp 1600w' "
                    f"sizes='(max-width:640px) 100vw, 550px' alt='{e(g['t'][lg])}' width='800' height='450' loading='lazy' decoding='async'>"
                    f"<span class='ag-n'>{str(i).translate(DIG[lg])}</span><div class='ag-t'><small>{e(g['k'][lg])}</small><h3 aria-level='2'>{e(g['t'][lg])}</h3><p>{e(g['d'][lg])}</p>"
                    f"<div class='ag-m'>{coins(g['id'])}<span class='b' data-g='{g['id']}' data-l='{lg}' hidden>{e(T['best'][lg])} <b dir='ltr'></b></span></div></div></a></li>"
                    for i, g in enumerate(AR.GAMES, 1)) + "</ul>"
                f"<a class='ag-c ag-w' href='/station/'><img src='{POST}world-s.webp' srcset='{POST}world-s.webp 800w, {POST}world.webp 1600w' sizes='(max-width:1100px) 100vw, 1100px' "
                f"alt='{e(T['w'][lg])}' width='1600' height='900' loading='lazy' decoding='async'><div class='ag-t'><small>{e(T['wk'][lg])}</small><h3 aria-level='2'>{e(T['w'][lg])}</h3><p>{e(T['wd'][lg])}</p></div></a>"
                "<section class='ag-f'>" + "".join(f"<div><h3>{e(T[f'f{i}'][lg])}</h3><p>{e(T[f'f{i}d'][lg])}</p></div>" for i in (1, 2, 3, 4)) + "</section>"
                f"<h2 class='ag-h2'>{e(T['edu_h'][lg])}</h2></div>")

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
    words = {lg: dict({g["id"]: g["t"][lg] for g in AR.GAMES}, s=T["go"][lg], c=T["cont"][lg]) for lg in ("fa", "ckb", "en")}
    vjs = VAULT_JS % (BP.sj([g["id"] for g in AR.GAMES]), BP.sj(words))
    body = BR.tri(hero) + BR.tri(card) + frame + f"<script>{BR.LANG_JS}</script><script>{vjs}</script><script>{JS}</script>"
    ld = {"@context": "https://schema.org", "@type": "CollectionPage", "name": T["title"]["en"], "description": T["desc"]["en"],
          "url": "https://entekhab.net/games/", "inLanguage": ["fa", "ckb", "en"], "isAccessibleForFree": True,
          "hasPart": [{"@type": "VideoGame", "name": g["t"]["en"], "alternateName": [g["t"]["fa"], g["t"]["ckb"], g["t"]["kmr"], g["t"]["ar"]], "description": g["d"]["en"],
                       "url": f"https://entekhab.net/games/{g['id']}/", "image": f"https://entekhab.net{POST}{g.get('img', g['id'])}.webp", "genre": g["k"]["en"],
                       "author": {"@type": "Person", "name": "Omid Dabbaghchi Mokri"}, "gamePlatform": "Web browser", "isAccessibleForFree": True} for g in AR.GAMES] + [
                      {"@type": "VideoGame", "name": "The Entekhab World", "alternateName": [T["w"]["fa"], T["w"]["ckb"]], "description": T["wd"]["en"], "url": "https://entekhab.net/station/",
                       "image": f"https://entekhab.net{POST}world.webp", "author": {"@type": "Person", "name": "Omid Dabbaghchi Mokri"}, "gamePlatform": "Web browser", "isAccessibleForFree": True},
                      {"@type": "VideoGame", "name": "The Trading Game", "url": "https://entekhab.net/games/trading-game/",
                       "author": {"@type": "Person", "name": "Michael Schwartz"}, "license": "https://opensource.org/licenses/MIT",
                       "isBasedOn": SRC_URL, "gamePlatform": "Web browser", "isAccessibleForFree": True}]}
    og = "https://entekhab.net" + POST + "hub2-og.jpg"
    extra = f"<meta property='og:image' content='{og}'><meta property='og:image:width' content='1200'><meta property='og:image:height' content='630'><meta name='twitter:card' content='summary_large_image'><style>{BR.RCSS}{CSS}</style><script type='application/ld+json'>{BP.sj(ld)}</script>"
    return BP.page("games/", T["title"]["fa"], T["desc"]["fa"], body, extra)


def main():
    url = page()
    BR.add_to_sitemap([url] + [f"https://entekhab.net/games/{g['id']}/" for g in AR.GAMES])
    print("games:", url, "+", len(AR.GAMES), "arcade games")


if __name__ == "__main__":
    main()
