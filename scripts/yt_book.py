#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
The Coin_Kurd study booklet (جزوه): Gemini turns the channel's subtitled videos into one coherent, illustrated
Word booklet, one per language.

  1. Chapters. For every video in data/yt-subs/done.json, Gemini reads that language's subtitles and looks at four
     pictures of the video (YouTube's own thumbnail and three still frames) and writes a study chapter: headings,
     clear written paragraphs, key points, terms, and a caption for each picture worth keeping. Only what the video
     says goes in. Saved to data/yt-book/<lang>/ch/<video id>.json, so a run that runs out of quota picks up where
     it stopped the next day.
  2. Plan. One request puts the chapters in a sensible teaching order, in parts, with the booklet's introduction and
     closing words: data/yt-book/<lang>/plan.json.
  3. Word file. Built here without AI: cover, contents, parts, chapters with their pictures and links to the video
     at each section's minute, key points, and a glossary: data/yt-book/CoinKurd-booklet-<lang>.docx.

  python scripts/yt_book.py --lang fa            # chapters as far as the quota goes; plan and Word once all exist
  python scripts/yt_book.py --lang fa --build    # only rebuild the Word file from what is saved
"""
import argparse
import base64
import json
import os
import re
import sys
import time

import requests

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ai  # noqa: E402
from yt_subs import RULES, call  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SUBS = os.path.join(ROOT, "data", "yt-subs")
BOOK = os.path.join(ROOT, "data", "yt-book")
IMG = os.path.join(ROOT, ".yt-book-img")          # pictures are fetched again on each run, never committed
TITLES = os.path.join(ROOT, "data", "yt-docs", "titles.json")
T0 = time.time()
BUDGET = int(os.environ.get("YT_BOOK_BUDGET", "19000"))

LANG = {
    "fa": {"name": "Persian (Farsi)", "rtl": True, "font": "Tahoma",
           "book": "جزوه‌ی آموزشی Coin_Kurd", "author": "مهندس امید دباغچی مکری",
           "contents": "فهرست", "part": "بخش", "chapter": "فصل", "watch": "تماشای ویدیو",
           "from": "در ویدیو از", "points": "نکته‌های کلیدی", "terms": "واژه‌ها", "glossary": "واژه‌نامه",
           "intro": "پیشگفتار", "closing": "سخن پایانی", "fig": "تصویر"},
    "ckb": {"name": "Central Kurdish (Sorani, Arabic script)", "rtl": True, "font": "Tahoma",
            "book": "نامیلکەی فێرکاریی Coin_Kurd", "author": "ئەندازیار ئومێد دەباغچی مکری",
            "contents": "ناوەڕۆک", "part": "بەشی", "chapter": "وانەی", "watch": "سەیرکردنی ڤیدیۆ",
            "from": "لە ڤیدیۆکەدا لە", "points": "خاڵە سەرەکییەکان", "terms": "زاراوەکان",
            "glossary": "فەرهەنگۆک", "intro": "پێشەکی", "closing": "قسەی کۆتایی", "fig": "وێنەی"},
    "en": {"name": "English", "rtl": False, "font": "Calibri",
           "book": "Coin_Kurd Study Booklet", "author": "Omid Dabbaghchi Mokri",
           "contents": "Contents", "part": "Part", "chapter": "Chapter", "watch": "Watch the video",
           "from": "In the video from", "points": "Key points", "terms": "Terms", "glossary": "Glossary",
           "intro": "Introduction", "closing": "Closing words", "fig": "Figure"},
}
FRAMES = ["hqdefault", "hq1", "hq2", "hq3"]


def plain(t):
    """a title without emoji and pictographs, which Word's fonts draw as empty boxes"""
    t = re.sub("[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u200D]+", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def out_of_time():
    return time.time() - T0 > BUDGET


def srt_lines(path):
    out = []
    for block in re.split(r"\n\s*\n", open(path, encoding="utf-8").read().strip()):
        rows = block.strip().splitlines()
        for i, r in enumerate(rows):
            m = re.match(r"(\d+):(\d+):(\d+)[,.]\d+\s*-->", r)
            if m:
                text = " ".join(x.strip() for x in rows[i + 1:] if x.strip())
                if text:
                    out.append((int(m[1]) * 3600 + int(m[2]) * 60 + int(m[3]), text))
                break
    return out


def stamp(s):
    s = int(s)
    return f"{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}" if s >= 3600 else f"{s // 60:02d}:{s % 60:02d}"


def transcript(lines, span=30):
    """subtitle lines as short paragraphs, each led by its time"""
    out, cur, start = [], [], None
    for s, t in lines:
        start = s if start is None else start
        cur.append(t)
        if s - start >= span:
            out.append(f"[{stamp(start)}] " + " ".join(cur))
            cur, start = [], None
    if cur:
        out.append(f"[{stamp(start)}] " + " ".join(cur))
    return "\n".join(out)


def unbar(path):
    """cut the black letterbox bars YouTube adds to 4:3 copies of 16:9 videos"""
    try:
        from PIL import Image, ImageStat
        im = Image.open(path).convert("RGB")
        w, h = im.size
        bar = round((h - w * 9 / 16) / 2)
        if bar < 8:
            return
        top = ImageStat.Stat(im.crop((0, 0, w, bar)).convert("L")).mean[0]
        bot = ImageStat.Stat(im.crop((0, h - bar, w, h)).convert("L")).mean[0]
        if top < 14 and bot < 14:
            im.crop((0, bar, w, h - bar)).save(path, quality=92)
    except Exception as e:
        print(f"  {os.path.basename(path)}: {e}")


FR = os.path.join(ROOT, ".yt-frames")           # the yt-frames branch: still frames taken from the videos themselves


def frames(vid):
    """pictures for one video: the still frames taken from the video itself (the yt-frames branch, named
    <id>_<second>.jpg), or, for a video that has none yet, the four small pictures YouTube serves"""
    if os.path.isdir(FR):
        own = sorted(f for f in os.listdir(FR) if f.startswith(vid + "_") and f.endswith(".jpg"))
        if own:
            return [(n, os.path.join(FR, f)) for n, f in enumerate(own)]
    got = []
    os.makedirs(os.path.join(IMG, vid), exist_ok=True)
    for n, name in enumerate(FRAMES):
        p = os.path.join(IMG, vid, name + ".jpg")
        if not os.path.exists(p):
            # the thumbnail in full size where the video has one; the 480x360 copies carry black bars on 16:9
            # videos, which are cut off
            for src in (["maxresdefault", name] if n == 0 else [name]):
                try:
                    r = requests.get(f"https://i.ytimg.com/vi/{vid}/{src}.jpg", timeout=30)
                except requests.RequestException as e:
                    print(f"  {vid} {src}: {e}")
                    continue
                if r.ok and r.content[:2] == b"\xff\xd8" and len(r.content) > 3000:
                    open(p, "wb").write(r.content)
                    unbar(p)
                    break
        if os.path.exists(p):
            got.append((n, p))
    return got


def pic_time(path):
    """the second of the video a frame was taken at, from its name (<id>_<second>.jpg), or None"""
    m = re.search(r"_(\d{5})\.jpg$", path)
    return int(m.group(1)) if m else None


def chapter_prompt(lang, title, text):
    L = LANG[lang]
    return f"""You are writing one chapter of a printed study booklet (جزوه) for the Coin_Kurd crypto-education channel by {L['author']}.
The chapter is built ONLY from one video of the channel: its title, its subtitles below (with times) and the pictures attached: still frames taken from the video itself, each marked with the time in the video it was taken at (mostly the charts and analyses the teacher draws and explains).

Write in {L['name']}, as clean written teaching text for students: not a transcript, not chat. Turn the spoken lesson into well-ordered headings and paragraphs, keep every real teaching point, example, number, rule and warning the video gives, drop filler, greetings, repetition and channel housekeeping. Never add facts, advice, prices or claims the video does not make. No financial advice of your own.

{RULES}
Return JSON only:
{{
 "title": "a clear chapter title in {L['name']} (use the video's title, tidied)",
 "topic": "2-5 word subject label in English, for grouping chapters (e.g. 'candlestick patterns', 'risk management', 'ODM method', 'market news')",
 "summary": "2-3 sentences: what the student learns in this chapter",
 "sections": [{{"heading": "...", "start": "mm:ss time in the video where this part starts", "paragraphs": ["..."], "points": ["optional short bullet points"]}}],
 "key_points": ["3-7 short takeaways"],
 "terms": [{{"term": "...", "meaning": "one-sentence meaning as the video uses it"}}],
 "pictures": [{{"n": 0, "use": true, "after_section": 0, "caption": "what the picture shows, tied to the lesson, in {L['name']}"}}]
}}
Give every attached picture an entry. This is a teaching book, so the pictures of the analyses matter most: keep every picture that shows a chart, an analysis, a drawing on the chart, an indicator, a slide or a screen the lesson uses, and write its caption as a teaching caption: what the chart shows (symbol and timeframe when visible, the levels, lines, zones, patterns or signals drawn) and what the teacher explains about it at that time in the video, from the subtitles around that time only. Set "use" false only for a picture that is blank, unreadable, shows only a face or an intro or end screen, or nearly repeats another kept picture. "after_section" is the index of the section the picture belongs after: the section whose time covers the picture's time.
Sections: as many as the lesson needs (a short video may have 2, a two-hour class 10-20), each with 1-5 paragraphs.

Video title: {title}

Subtitles:
{text}
"""


def make_chapter(lang, vid, title):
    f = os.path.join(SUBS, vid, f"{lang}.srt")
    if not os.path.exists(f):
        return None
    text = transcript(srt_lines(f))
    parts = [{"text": chapter_prompt(lang, title, text)}]
    pics = frames(vid)
    for n, p in pics:
        t = pic_time(p)
        parts.append({"text": f"Picture {n}" + (f" (at {stamp(t)} in the video):" if t is not None else ":")})
        parts.append({"inlineData": {"mimeType": "image/jpeg", "data": base64.b64encode(open(p, "rb").read()).decode()}})
    data = call(parts, max_tokens=24000)
    if not isinstance(data, dict) or not data.get("sections"):
        raise ValueError("no sections in the answer")
    have = {n for n, _ in pics}
    data["pictures"] = [x for x in data.get("pictures") or [] if isinstance(x, dict) and x.get("n") in have]
    data["vid"] = vid
    if pics and pics[0][1].startswith(FR):
        data["frames"] = "own"
    return data


def pictures_prompt(lang, ch, near):
    L = LANG[lang]
    secs = "\n".join(f"{k}. [{s.get('start', '')}] {s.get('heading', '')}" for k, s in enumerate(ch.get("sections") or []))
    return f"""This is one chapter of a printed teaching book for the Coin_Kurd crypto-education channel by {L['author']}, written from one video. The attached pictures are still frames taken from that video, each marked with its time in the video, mostly the charts and analyses the teacher draws and explains.

Choose and caption the pictures for the chapter, in {L['name']}. Keep every picture that shows a chart, an analysis, a drawing on the chart, an indicator, a slide or a screen the lesson uses, and write a teaching caption for it: what the chart shows (symbol and timeframe when visible, the levels, lines, zones, patterns or signals drawn) and what the teacher explains about it at that time, from the subtitles given for that picture only. Never add facts, prices or advice the video does not give. Set "use" false only for a picture that is blank, unreadable, shows only a face or an intro or end screen, or nearly repeats another kept picture. "after_section" is the index of the chapter section whose time covers the picture's time.

{RULES}
Chapter: {ch.get('title', '')}
Sections (index. [start time] heading):
{secs}

What the teacher says around each picture's time:
{near}

Return JSON only: {{"pictures": [{{"n": 0, "use": true, "after_section": 0, "caption": "..."}}]}} with one entry for every attached picture.
"""


def make_pictures(lang, vid, ch):
    """the pictures of a chapter written before the video's own frames existed: only the pictures are chosen and
    captioned again, from the frames and the subtitles around each, so the chapter text is not paid for twice"""
    pics = frames(vid)
    if not pics or not pics[0][1].startswith(FR):
        return None
    lines = srt_lines(os.path.join(SUBS, vid, f"{lang}.srt"))
    near, parts = [], []
    for n, p in pics:
        t = pic_time(p) or 0
        said = " ".join(x for s, x in lines if t - 45 <= s <= t + 45)
        near.append(f"Picture {n} (at {stamp(t)}): {said[:900]}")
    parts.append({"text": pictures_prompt(lang, ch, "\n".join(near))})
    for n, p in pics:
        parts.append({"text": f"Picture {n} (at {stamp(pic_time(p) or 0)} in the video):"})
        parts.append({"inlineData": {"mimeType": "image/jpeg", "data": base64.b64encode(open(p, "rb").read()).decode()}})
    data = call(parts, max_tokens=8000)
    got = data.get("pictures") if isinstance(data, dict) else data if isinstance(data, list) else None
    if not isinstance(got, list):
        raise ValueError("no pictures in the answer")
    have = {n for n, _ in pics}
    ch["pictures"] = [x for x in got if isinstance(x, dict) and x.get("n") in have]
    ch["frames"] = "own"
    return ch


def plan_prompt(lang, chapters):
    L = LANG[lang]
    rows = "\n".join(f"- {c['vid']} | {c.get('topic', '')} | {c['title']} | {c.get('summary', '')[:300]}" for c in chapters)
    return f"""These are the chapters of a study booklet made from the Coin_Kurd YouTube channel by {L['author']}. Arrange them into one coherent course for a student, from foundations to advanced, grouping related chapters into 4-10 parts. Every chapter id must appear exactly once.

Write in {L['name']}. Only describe what the chapters cover; add no claims of your own.

{RULES}
Return JSON only:
{{
 "subtitle": "one line under the booklet's title",
 "intro": ["2-4 paragraphs: what this booklet is, who it is for, how to study it with the videos"],
 "parts": [{{"title": "...", "intro": "2-3 sentences on what this part teaches", "chapters": ["video id", "..."]}}],
 "closing": ["1-2 short paragraphs"]
}}

Chapters (id | topic | title | summary):
{rows}
"""


def make_plan(lang, chapters):
    data = call([{"text": plan_prompt(lang, chapters)}], max_tokens=16000)
    ids = [c["vid"] for c in chapters]
    seen, parts = set(), []
    for p in data.get("parts") or []:
        keep = [v for v in p.get("chapters") or [] if v in ids and v not in seen]
        seen.update(keep)
        if keep:
            parts.append({"title": p.get("title", ""), "intro": p.get("intro", ""), "chapters": keep})
    rest = [v for v in ids if v not in seen]
    if rest:                       # anything the plan left out still goes in, in channel order
        if parts:
            parts[-1]["chapters"] += rest
        else:
            parts = [{"title": "", "intro": "", "chapters": rest}]
    data["parts"] = parts
    return data


# ---------------------------------------------------------------- Word file

def build(lang, chapters, plan, titles):
    from docx import Document
    from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    from docx.shared import Pt, RGBColor, Cm

    L = LANG[lang]
    R, FONT = L["rtl"], L["font"]
    TEAL, ORANGE, GREY = RGBColor(0x0E, 0x8C, 0x8C), RGBColor(0xE8, 0x7A, 0x1E), RGBColor(0x66, 0x66, 0x66)
    by = {c["vid"]: c for c in chapters}
    digits = {"fa": "۰۱۲۳۴۵۶۷۸۹", "ckb": "٠١٢٣٤٥٦٧٨٩"}.get(lang)

    def N(x):
        x = str(x)
        return x.translate(str.maketrans("0123456789", digits)) if digits else x

    doc = Document()
    for s in doc.sections:
        s.page_height, s.page_width = Cm(29.7), Cm(21.0)
        s.left_margin = s.right_margin = Cm(2.2)
        s.top_margin = s.bottom_margin = Cm(2.0)
    st = doc.styles["Normal"]
    st.font.name, st.font.size = FONT, Pt(11)

    def bidi(par):
        if R:
            par._p.get_or_add_pPr().append(OxmlElement("w:bidi"))
            par.alignment = WD_ALIGN_PARAGRAPH.RIGHT

    def run(par, text, size=11, bold=False, color=None, font=None, rtl=None):
        f = font or FONT
        rr = par.add_run(text)
        rr.font.name, rr.font.size, rr.bold = f, Pt(size), bold
        rpr = rr._r.get_or_add_rPr()
        fonts = rpr.find(qn("w:rFonts"))
        if fonts is None:
            fonts = OxmlElement("w:rFonts")
            rpr.append(fonts)
        for k in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
            fonts.set(qn(k), f)
        if R if rtl is None else rtl:
            rpr.append(OxmlElement("w:rtl"))
            cs = OxmlElement("w:szCs")
            cs.set(qn("w:val"), str(int(size * 2)))
            rpr.append(cs)
            if bold:
                rpr.append(OxmlElement("w:bCs"))
        if color is not None:
            rr.font.color.rgb = color
        return rr

    def para(text="", size=11, bold=False, color=None, style=None, center=False, after=6, before=0):
        p = doc.add_paragraph(style=style)
        bidi(p)
        if center:
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(after)
        p.paragraph_format.space_before = Pt(before)
        if text:
            run(p, text, size, bold, color)
        return p

    def link(par, url, text, size=10):
        rid = par.part.relate_to(url, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
                                 is_external=True)
        h = OxmlElement("w:hyperlink")
        h.set(qn("r:id"), rid)
        tmp = doc.add_paragraph()
        rr = run(tmp, text, size, color=TEAL)
        rr.underline = True
        h.append(rr._r)
        tmp._p.getparent().remove(tmp._p)
        par._p.append(h)

    def bullets(items, size=11):
        for it in items:
            p = para(after=3)
            p.paragraph_format.left_indent = Cm(0 if R else 0.6)
            p.paragraph_format.right_indent = Cm(0.6 if R else 0)
            run(p, "• ", size, color=ORANGE)
            run(p, it, size)

    def page_break():
        doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

    def picture(path, caption, n):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(6)
        if path.startswith(FR):
            # a chart frame goes in the width of the page so the analysis can be read; kept as a 1280 px
            # JPEG of moderate quality so a book of several hundred figures stays a size Word opens easily
            from PIL import Image
            small = os.path.join(IMG, "_doc", os.path.basename(path))
            if not os.path.exists(small):
                os.makedirs(os.path.dirname(small), exist_ok=True)
                Image.open(path).convert("RGB").save(small, "JPEG", quality=78, optimize=True)
            p.add_run().add_picture(small, width=Cm(16))
        else:
            p.add_run().add_picture(path, width=Cm(12))
        c = para(f"{L['fig']} {N(n)}: {caption}", 9, color=GREY, center=True, after=10)
        return c

    def heading(text, level, color):
        p = doc.add_paragraph(style=f"Heading {level}")
        bidi(p)
        p.paragraph_format.space_before = Pt(14 if level == 2 else 0)
        p.paragraph_format.space_after = Pt(8)
        run(p, text, {1: 20, 2: 15, 3: 13}[level], True, color)
        return p

    # cover
    for _ in range(6):
        doc.add_paragraph()
    para(L["book"], 30, True, TEAL, center=True, after=12)
    para(plan.get("subtitle", ""), 14, color=GREY, center=True, after=40)
    para(L["author"], 16, True, center=True, after=6)
    p = para(center=True)
    run(p, "Coin_Kurd · youtube.com/@coin_kurd · entekhab.net", 11, color=GREY, font="Calibri", rtl=False)
    page_break()

    # contents
    heading(L["contents"], 1, TEAL)
    num, fig = 0, 0
    order = []
    for i, part in enumerate(plan["parts"], 1):
        para(f"{L['part']} {N(i)}: {part['title']}".strip(" :"), 12, True, ORANGE, after=2, before=6)
        for vid in part["chapters"]:
            num += 1
            order.append((num, vid))
            para(f"{N(num)}. {by[vid]['title']}", 10.5, after=1)
    page_break()

    # introduction
    if plan.get("intro"):
        heading(L["intro"], 1, TEAL)
        for t in plan["intro"]:
            para(t, 11.5, after=8)
        page_break()

    glossary = {}
    n_of = dict((v, k) for k, v in order)
    for i, part in enumerate(plan["parts"], 1):
        if part.get("title"):
            for _ in range(8):
                doc.add_paragraph()
            para(f"{L['part']} {N(i)}", 16, True, ORANGE, center=True, after=4)
            heading(part["title"], 1, TEAL).alignment = WD_ALIGN_PARAGRAPH.CENTER
            if part.get("intro"):
                para(part["intro"], 12, color=GREY, center=True)
            page_break()
        for vid in part["chapters"]:
            c = by[vid]
            heading(f"{L['chapter']} {N(n_of[vid])}: {c['title']}", 2, TEAL)
            p = para(after=8)
            link(p, f"https://www.youtube.com/watch?v={vid}", f"▶ {L['watch']}: {plain(titles.get(vid, c['title']))}")
            if c.get("summary"):
                para(c["summary"], 11.5, color=GREY, after=10)
            pics = {}
            for x in c.get("pictures") or []:
                if x.get("use") and x.get("caption"):
                    try:
                        k = int(x.get("after_section") or 0)
                    except (TypeError, ValueError):
                        k = 0
                    pics.setdefault(max(0, min(k, len(c["sections"]) - 1)), []).append(x)
            secs = c.get("sections") or []
            for k, s in enumerate(secs):
                heading(s.get("heading", ""), 3, ORANGE)
                if s.get("start"):
                    t = s["start"]
                    try:
                        sec = sum(int(float(v)) * 60 ** j for j, v in enumerate(reversed(str(t).split(":"))))
                    except ValueError:
                        sec = 0
                    lp = para(after=4)
                    link(lp, f"https://www.youtube.com/watch?v={vid}&t={sec}s", f"{L['from']} \u2066{N(stamp(sec))}\u2069", 9)
                for t in s.get("paragraphs") or []:
                    para(t, 11, after=6)
                if s.get("points"):
                    bullets(s["points"])
                for x in pics.get(k, []):
                    path = dict(frames(vid)).get(x["n"])
                    if path and os.path.exists(path):
                        fig += 1
                        picture(path, x["caption"], fig)
            if c.get("key_points"):
                heading(L["points"], 3, ORANGE)
                bullets(c["key_points"])
            if c.get("terms"):
                heading(L["terms"], 3, ORANGE)
                for t in c["terms"]:
                    if t.get("term") and t.get("meaning"):
                        p = para(after=3)
                        run(p, t["term"] + ": ", 10.5, True)
                        run(p, t["meaning"], 10.5)
                        glossary.setdefault(t["term"].strip(), t["meaning"].strip())
            page_break()

    if plan.get("closing"):
        heading(L["closing"], 1, TEAL)
        for t in plan["closing"]:
            para(t, 11.5, after=8)
        page_break()
    if glossary:
        heading(L["glossary"], 1, TEAL)
        for term in sorted(glossary, key=lambda x: x.lower()):
            p = para(after=3)
            run(p, term + ": ", 10.5, True)
            run(p, glossary[term], 10.5)

    # page numbers in the footer
    for s in doc.sections:
        fp = s.footer.paragraphs[0]
        fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = fp.add_run()
        for tag, txt in (("begin", None), (None, "PAGE"), ("end", None)):
            if tag:
                e = OxmlElement("w:fldChar")
                e.set(qn("w:fldCharType"), tag)
            else:
                e = OxmlElement("w:instrText")
                e.set(qn("xml:space"), "preserve")
                e.text = txt
            r._r.append(e)
    path = os.path.join(BOOK, f"CoinKurd-booklet-{lang}.docx")
    doc.save(path)
    return path, num, fig


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lang", default="fa", choices=list(LANG))
    ap.add_argument("--build", action="store_true", help="only rebuild the Word file")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--force", action="store_true", help="plan and build even if some videos have no chapter yet")
    a = ap.parse_args()
    lang = a.lang
    cdir = os.path.join(BOOK, lang, "ch")
    os.makedirs(cdir, exist_ok=True)
    queue = [x["id"] for x in json.load(open(os.path.join(SUBS, "queue.json"), encoding="utf-8"))]
    done = json.load(open(os.path.join(SUBS, "done.json"), encoding="utf-8"))
    vids = [v for v in queue if v in done and os.path.exists(os.path.join(SUBS, v, f"{lang}.srt"))]
    titles = json.load(open(TITLES, encoding="utf-8")) if os.path.exists(TITLES) else {}

    made = 0
    if not a.build:
        for vid in vids:
            f = os.path.join(cdir, f"{vid}.json")
            old = json.load(open(f, encoding="utf-8")) if os.path.exists(f) else None
            own = os.path.isdir(FR) and any(x.startswith(vid + "_") for x in os.listdir(FR))
            if old is not None and (old.get("frames") == "own" or not own):
                continue
            if old is None and os.path.isdir(FR) and not own:
                continue                     # its frames are still being taken: written once they are there
            if out_of_time() or (a.limit and made >= a.limit):
                break
            try:
                ch = make_pictures(lang, vid, old) if old is not None else make_chapter(lang, vid, titles.get(vid, vid))
                if ch is None:
                    continue
            except ai.QuotaError as e:
                print(f"quota: {e}")
                break
            except Exception as e:
                print(f"  {vid}: {e}")
                continue
            json.dump(ch, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
            made += 1
            print(f"  {vid}: {len(ch['sections'])} sections - {ch['title']}")

    chapters = [json.load(open(os.path.join(cdir, f"{v}.json"), encoding="utf-8"))
                for v in vids if os.path.exists(os.path.join(cdir, f"{v}.json"))]
    print(f"{lang}: {len(chapters)} of {len(queue)} chapters written ({made} this run)")
    if len(chapters) < len(queue) and not (a.build or a.force):
        print("waiting for the remaining videos before the plan and the Word file")
        return
    if not chapters:
        return
    pf = os.path.join(BOOK, lang, "plan.json")
    plan = json.load(open(pf, encoding="utf-8")) if os.path.exists(pf) else None
    if plan is None or sorted(v for p in plan["parts"] for v in p["chapters"]) != sorted(c["vid"] for c in chapters):
        try:
            plan = make_plan(lang, chapters)
        except Exception as e:
            print(f"plan: {e}; channel order instead")
            plan = {"subtitle": "", "intro": [], "closing": [],
                    "parts": [{"title": "", "intro": "", "chapters": [c["vid"] for c in chapters]}]}
        json.dump(plan, open(pf, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for v in [c["vid"] for c in chapters]:
        frames(v)
    path, n, figs = build(lang, chapters, plan, titles)
    print(f"booklet: {path} - {n} chapters, {figs} pictures, {len(plan['parts'])} parts")


if __name__ == "__main__":
    sys.exit(main())
