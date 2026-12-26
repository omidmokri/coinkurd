#!/usr/bin/env python3
"""/trade-bot/guide/: the trade bot's own guides (entekhab-bot/docs/*.md) as a page of the site, in Persian, Sorani and English.

The «install guide» button of /trade-bot/ opened the bare text file until 2026-12-26: Persian set from the left, with its marks
(#, **, |) in sight. The same files are read here on every build, so the page and the package can never say two things.
Only the marks those files use are understood: headings, lists, tables, code, bold and links. Run after build_pages.py.
Author: Omid Dabbaghchi Mokri
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_pages as BP  # noqa: E402
import build_reality as BR  # noqa: E402
from reality_common import L  # noqa: E402

e = BP.e
DOCS = os.path.join(BP.ROOT, "entekhab-bot", "docs")
PARTS = {"fa": (("start", "01-quickstart.fa.md"), ("risk", "02-risk.fa.md"), ("strategies", "03-strategies.fa.md"), ("telegram", "04-telegram.fa.md")),
         "ckb": (("start-ckb", "quickstart.ckb.md"),), "en": (("start-en", "quickstart.en.md"),)}
ANCHOR = {f: k for v in PARTS.values() for k, f in v}
# the headings the other two languages' «before real money» links open
MARK = {"Read this before going live": "risk-en", "پێش ئەوەی بە پارەی ڕاستەقینە دەست پێبکەیت": "risk-ckb"}
T = {
    "title": L("راهنمای ربات معامله‌گر انتخاب", "ڕێنمایی بۆتی بازرگانیی ئینتیخاب", "Entekhab trading bot: the guide"),
    "desc": L("نصب ربات معامله‌گر انتخاب روی سرور خودتان، دادهٔ تاریخی، بک‌تست، هشدارهای ریسک، انتخاب و تبدیل استراتژی و کنترل از تلگرام.",
              "دامەزراندنی بۆتی بازرگانیی ئینتیخاب لەسەر سێرڤەری خۆت، داتای مێژوویی، باکتێست و ئەوەی پێش پارەی ڕاستەقینە پێویستە بیزانیت.",
              "Installing the Entekhab trading bot on your own server: price history, backtests and what to know before real money."),
    "home": L("خانه", "ماڵەوە", "Home"), "bot": L("ربات معامله‌گر", "بۆتی بازرگانی", "Trading bot"),
    "parts": L("بخش‌ها", "بەشەکان", "Parts"),
}
CSS = """
.bd pre{direction:ltr;text-align:left;overflow:auto;background:#07090d;border:1px solid var(--line);border-radius:12px;padding:12px 14px;font-size:.86rem;line-height:1.75}
.bd code{direction:ltr;unicode-bidi:isolate;font-family:'Space Grotesk',ui-monospace,Menlo,Consolas,Vazirmatn,VzF,monospace}
.bd :not(pre)>code{background:#ffffff12;border-radius:6px;padding:1px 6px;font-size:.88em;overflow-wrap:anywhere}
.bd h2{margin-top:44px}.bd h3{margin-top:26px}.bd h2,.bd h3{scroll-margin-top:96px}.bd p,.bd li{line-height:2}.bd li{margin:4px 0}.bd ul,.bd ol{padding-inline-start:30px}
.bd [lang=fa] ol{list-style-type:persian}.bd [lang=ckb] ol{list-style-type:arabic-indic}
.bd .bd-t{overflow-x:auto}.bd table{border-collapse:collapse;min-width:min(100%,440px)}.bd th,.bd td{border-bottom:1px solid var(--line);padding:8px 10px;text-align:start;vertical-align:top}
.bd-n{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0}.bd-n a{border:1px solid var(--line);border-radius:99px;padding:7px 16px}
"""
# a link to a part that exists in another language only (the risk notes are Persian) shows that part under the reader's own
JS = """(function(){function go(h){var t=h.length>1&&document.getElementById(h.slice(1)),b=t&&t.closest('[data-rl]');
if(b&&b.hidden){b.hidden=false;setTimeout(function(){t.scrollIntoView()},30)}}
document.addEventListener('click',function(x){var a=x.target.closest&&x.target.closest('.bd a[href^="#"]');if(a)go(a.getAttribute('href'))});
addEventListener('load',function(){go(location.hash)})})();"""


def inline(s):
    """bold, code and links of one line; everything else is plain text and is escaped"""
    keep = []

    def put(h):
        keep.append(h)
        return f"\x00{len(keep) - 1}\x00"

    def link(m):
        text, to = m.group(1), m.group(2)
        name = to.rsplit("/", 1)[-1]
        if name in ANCHOR:
            href, ext = "#" + ANCHOR[name], ""
        elif to.startswith("../"):
            href, ext = "/entekhab-bot/" + to[3:], ""
        elif to.startswith("https://entekhab.net/"):
            href, ext = to[len("https://entekhab.net"):], ""
        elif to.startswith("https://"):
            href, ext = to, ' target="_blank" rel="noopener"'
        else:
            raise SystemExit(f"build_bot_docs: a link that leads nowhere: {to}")
        return put(f'<a href="{e(href)}"{ext}>{inline(text)}</a>')

    s = re.sub(r"\[((?:[^\]`]|`[^`]*`)+)\]\(([^)\s]+)\)", link, s)
    s = re.sub(r"<(https://[^>\s]+)>", lambda m: put(
        f'<a href="{e(m.group(1))}" target="_blank" rel="noopener" dir="ltr">{e(m.group(1)[8:].rstrip("/"))}</a>'), s)
    s = re.sub(r"`([^`]+)`", lambda m: put(f"<code>{e(m.group(1))}</code>"), s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", e(s))
    while "\x00" in s:
        s = re.sub("\x00(\\d+)\x00", lambda m: keep[int(m.group(1))], s)
    return s


def render(md, anchor):
    """the page's own title is its first heading, so every heading of a guide goes one step down"""
    out, para, i, lines = [], [], 0, md.split("\n")

    def flush():
        if para:
            out.append(f"<p>{inline(' '.join(para))}</p>")
            para.clear()

    def cells(row):
        return [inline(c.strip()) for c in re.split(r"(?<!\\)\|", row.strip().strip("|"))]

    while i < len(lines):
        ln = lines[i]
        if ln.startswith("```"):
            flush()
            j = i + 1
            while not lines[j].startswith("```"):
                j += 1
            out.append(f"<pre><code>{e(chr(10).join(lines[i + 1:j]))}</code></pre>")
            i = j + 1
            continue
        m = re.match(r"(#{1,3}) (.+)", ln)
        if m:
            flush()
            n = len(m.group(1)) + 1
            hid = anchor if n == 2 else MARK.get(m.group(2).strip(), "")
            out.append((f'<h{n} id="{hid}">' if hid else f"<h{n}>") + f"{inline(m.group(2))}</h{n}>")
        elif ln.startswith("|"):
            flush()
            j = i
            while j < len(lines) and lines[j].startswith("|"):
                j += 1
            head, body = cells(lines[i]), [cells(r) for r in lines[i + 2:j]]
            out.append("<div class='bd-t'><table><tr>" + "".join(f"<th>{c}</th>" for c in head) + "</tr>"
                       + "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in body) + "</table></div>")
            i = j
            continue
        elif re.match(r"(?:- |[0-9۰-۹]+\. )", ln):
            flush()
            tag, items = ("ul" if ln.startswith("- ") else "ol"), []
            while i < len(lines) and lines[i].strip() and not lines[i].startswith(("#", "```", "|")):
                m = re.match(r"(?:- |[0-9۰-۹]+\. )(.*)", lines[i])
                if m:
                    items.append(m.group(1))
                else:
                    items[-1] += " " + lines[i].strip()
                i += 1
            out.append(f"<{tag}>" + "".join(f"<li>{inline(x)}</li>" for x in items) + f"</{tag}>")
            continue
        elif ln.strip():
            para.append(ln.strip())
        else:
            flush()
        i += 1
    flush()
    return "".join(out)


def page():
    texts = {lg: [(k, open(os.path.join(DOCS, f), encoding="utf-8").read()) for k, f in PARTS[lg]] for lg in PARTS}

    def block(lg):
        nav = ""
        if len(texts[lg]) > 1:
            nav = f"<nav class='bd-n' aria-label='{e(T['parts'][lg])}'>" + "".join(
                f"<a href='#{k}'>{inline(re.match(r'# (.+)', md).group(1))}</a>" for k, md in texts[lg]) + "</nav>"
        return (f"<div class='meta'><a href='/'>{T['home'][lg]}</a> / <a href='/trade-bot/'>{T['bot'][lg]}</a> / {e(T['title'][lg])}</div>"
                f"<h1>{e(T['title'][lg])}</h1><p class='rc-lead'>{e(T['desc'][lg])}</p>{nav}"
                + "".join(render(md, k) for k, md in texts[lg]))

    body = f"<div class='bd'>{BR.tri(block)}</div><script>{BR.LANG_JS}</script><script>{JS}</script>"
    return BP.page("trade-bot/guide/", T["title"]["fa"], T["desc"]["fa"], body, f"<style>{BR.RCSS}{CSS}</style>")


def main():
    url = page()
    BR.add_to_sitemap([url])
    print("bot guide:", url)


if __name__ == "__main__":
    main()
