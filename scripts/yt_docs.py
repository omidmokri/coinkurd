#!/usr/bin/env python3
# Author: Omid Dabbaghchi Mokri
"""Word files of the Coin_Kurd YouTube subtitles: one .docx per video, named by the video's published title.

Reads the .srt tracks in data/yt-subs/<video id>/ (fa, ckb, en) for every video in data/yt-subs/done.json, looks
up each video's title with YouTube's public oEmbed page, and writes data/yt-docs/<title>.docx plus one zip of
them all (data/yt-docs/CoinKurd-subtitles.zip) for downloading in one go. Titles are kept in
data/yt-docs/titles.json so a video is looked up once.
"""
import json, os, re, sys, zipfile
import requests
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from docx.shared import Pt, RGBColor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SUBS = os.path.join(ROOT, "data", "yt-subs")
OUT = os.path.join(ROOT, "data", "yt-docs")
ZIP = os.path.join(OUT, "CoinKurd-subtitles.zip")
LANGS = [("fa", "فارسی", True, "Tahoma"), ("ckb", "کوردی (سۆرانی)", True, "Tahoma"), ("en", "English", False, "Calibri")]
TEAL = RGBColor(0x0E, 0x8C, 0x8C)


def srt(path):
    """[(seconds, text)] from an .srt file."""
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
    return f"{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}" if s >= 3600 else f"{s // 60:02d}:{s % 60:02d}"


def title_of(vid, cache):
    if vid in cache:
        return cache[vid]
    try:
        r = requests.get("https://www.youtube.com/oembed",
                         params={"url": f"https://www.youtube.com/watch?v={vid}", "format": "json"}, timeout=30)
        t = r.json()["title"].strip() if r.ok else ""
    except Exception as e:
        print(f"  {vid}: no title ({e})")
        t = ""
    if t:
        cache[vid] = t
    return t or vid


def safe_name(t):
    t = re.sub("[\\\\/:*?\"<>|\u200b\u200e\u200f\u202a-\u202e\r\n\t]+", " ", t)
    t = re.sub(r"\s+", " ", t).strip(" .")
    return (t[:120].strip(" .") or "video")


def rtl(par, on):
    ppr = par._p.get_or_add_pPr()
    if on:
        b = OxmlElement("w:bidi")
        ppr.append(b)
        par.alignment = WD_ALIGN_PARAGRAPH.RIGHT


def run(par, text, font, size, is_rtl, bold=False, color=None):
    r = par.add_run(text)
    r.font.name, r.font.size, r.bold = font, Pt(size), bold
    rpr = r._r.get_or_add_rPr()
    fonts = rpr.find(qn("w:rFonts"))
    if fonts is None:
        fonts = OxmlElement("w:rFonts")
        rpr.append(fonts)
    for k in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        fonts.set(qn(k), font)
    if is_rtl:
        rpr.append(OxmlElement("w:rtl"))
        cs = OxmlElement("w:szCs")
        cs.set(qn("w:val"), str(size * 2))
        rpr.append(cs)
        if bold:
            rpr.append(OxmlElement("w:bCs"))
    if color is not None:
        r.font.color.rgb = color
    return r


def paragraphs(lines, span=40):
    """Groups subtitle lines into readable paragraphs of about `span` seconds, each with its start time."""
    out, cur, start = [], [], None
    for s, t in lines:
        if start is None:
            start = s
        cur.append(t)
        if s - start >= span or t.rstrip().endswith((".", "!", "?", "؟", "。")) and s - start >= span / 2:
            out.append((start, " ".join(cur)))
            cur, start = [], None
    if cur:
        out.append((start, " ".join(cur)))
    return out


def build(vid, title, path):
    doc = Document()
    sec = doc.sections[0]
    sec.left_margin = sec.right_margin = Pt(60)
    h = doc.add_paragraph()
    rtl(h, True)
    run(h, title, "Tahoma", 18, True, bold=True, color=TEAL)
    link = doc.add_paragraph()
    run(link, f"https://www.youtube.com/watch?v={vid}", "Calibri", 10, False, color=RGBColor(0x55, 0x55, 0x55))
    run(doc.add_paragraph(), "Coin_Kurd · youtube.com/@coin_kurd", "Calibri", 10, False, color=RGBColor(0x55, 0x55, 0x55))
    for code, name, is_rtl, font in LANGS:
        f = os.path.join(SUBS, vid, f"{code}.srt")
        if not os.path.exists(f):
            continue
        hp = doc.add_paragraph()
        hp.paragraph_format.space_before = Pt(18)
        rtl(hp, is_rtl)
        run(hp, name, font, 15, is_rtl, bold=True, color=TEAL)
        for s, text in paragraphs(srt(f)):
            p = doc.add_paragraph()
            p.paragraph_format.space_after = Pt(6)
            rtl(p, is_rtl)
            run(p, f"[{stamp(s)}]  ", "Calibri", 9, False, color=RGBColor(0x88, 0x88, 0x88))
            run(p, text, font, 11, is_rtl)
    doc.save(path)


def main():
    os.makedirs(OUT, exist_ok=True)
    tf = os.path.join(OUT, "titles.json")
    cache = json.load(open(tf, encoding="utf-8")) if os.path.exists(tf) else {}
    done = json.load(open(os.path.join(SUBS, "done.json"), encoding="utf-8"))
    used, made = {}, []
    for vid in done:
        if not os.path.isdir(os.path.join(SUBS, vid)):
            continue
        name = safe_name(title_of(vid, cache))
        if name in used:
            name = f"{name} ({vid})"
        used[name] = vid
        path = os.path.join(OUT, name + ".docx")
        build(vid, cache.get(vid, vid), path)
        made.append(path)
        print(f"  {vid} -> {name}.docx")
    json.dump(cache, open(tf, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    keep = {os.path.basename(p) for p in made} | {"titles.json", os.path.basename(ZIP)}
    for f in os.listdir(OUT):
        if f not in keep:
            os.remove(os.path.join(OUT, f))
    with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorted(made):
            z.write(p, os.path.basename(p))
    print(f"made {len(made)} Word file(s)")


if __name__ == "__main__":
    sys.exit(main())
