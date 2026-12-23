# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri.
"""
Omid Dabbaghchi Mokri's name as he writes it, in every translation the site keeps.

The family name is «مکری» (never «موکری», «موكري», «مقري»). A translator working from "Omid Dabbaghchi Mokri" writes
it in Arabic letters by sound and gets it wrong; this puts his own spelling back: «امید دباغچی مکری» in Urdu, Pashto,
Balochi and Persian, «ئومێد دەباغچی مکری» where the text is Kurdish, and in Arabic, which has no چ or Persian ک/ی,
«أميد دباغجي مكري» (the family name مكري, never موكري). Used by scripts/i18n_site.py, i18n_ar.py and i18n_gt.py
before a cache is written, and by scripts/owner_l10n.py.
"""
import re

NAME = re.compile(r"[أاإئآ]و?م[يیێى]د\s+(?:د[ەه]?)?ب[ّ]?اغ[جچ][يیىێ]\s+م[وۆ]?[كکق]ر[يیىێ]")
FA, CKB, AR = "امید دباغچی مکری", "ئومێد دەباغچی مکری", "أميد دباغجي مكري"


def fix(text, code=""):
    """the text with every Arabic-letter spelling of his name replaced by his own (code: the language)"""
    if not isinstance(text, str) or "ب" not in text:
        return text

    def one(m):
        if "ە" in m.group(0) or "ێ" in m.group(0) or code in ("ckb", "kmr"):
            return CKB
        return AR if code == "ar" else FA
    return NAME.sub(one, text)


def fix_all(d, code=""):
    """fix() on every value of a {english: translation} cache, in place; returns how many changed"""
    n = 0
    for k, v in list(d.items()):
        w = fix(v, code)
        if w != v:
            d[k] = w
            n += 1
    return n
