# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""Corrections to the reading, in the voice's own sound letters: (what the first stage gave, what is right)."""
SPOKEN = {}
PH = [(a, b) for a, b in [
 (r"sh", "S"), (r"kh", "x"), (r"\bmorurar", "morurgar"), (r"\bmorurgare dige", "morurgar dige"), (r"\bmorurgare pAk", "morurgar pAk"), (r"beytkuyn", "bitkoyn"), (r"\bminat\b|\bminet\b", "mint"), (r"\bminataS", "minteS"), (r"keSo", "kaSu"),
 (r"\bto kon bist", "tokene bist"), (r"\btok[oa]n", "token"), (r"\btokone", "tokene"), (r"token(bi)", r"tokene \1"), (r"\bkenAreye\b", "kenAre"), (r"\bbeduneye\b", "bedune"), (r"\bbl[ue]+tuth?e?\b", "bulutus"),
 (r"sAtushi", "sAtuSi"), (r"\brale\b", "rele"), (r"\brallehA", "relehA"), (r"\bmesleye\b", "mesle"), (r"\bxod (\?ape?|sAyt|Cat|kAnAl|projeye|pule|bitkoyn)\b", r"xode \1"), (r"(?<!\S)\?ap \?entexAb", "?ape ?entexAb"), (r"mixad", "mixAd"), (r"sAtuSie\b", "sAtuSiye"), (r"belAkCin", "belAkCeyn"), (r"\?entexAbe dAt", "?entexAb dAt"), (r"Cat \?entexAb", "Cate ?entexAb"), (r"^bulutus har do", "bulutuse har do"),
 (r"nasbe lAzem", "nasb lAzem"), (r"dAt[e]? n[ao]t", "dAt net"), (r"\?esleS", "?eslaS"), (r"\?eslaS \?ap", "?eslaS ?ap"), (r"hoviyyate toe", "hoviyyate to?e"), (r"\?entexAbe (payAmi|hiC)", r"?entexAb \1"),
 (r"\?omumiye Sohre", "?omumiye Sahre"), (r"qesmatnAme", "qesmate nAme"), (r"tarafe hesAbe", "taraf hesAbe"), (r"tarafe (xunde|miyAd)", r"taraf \1"), (r"kilobA\?it", "kilobAyt"), (r"ba\?d \?az kod da\?vat", "ba?d kode da?vat"),
 (r"\bnaz[aA]re?S\b", "nazAreS"), (r"\bnazar$", "nazAr"), (r"xodaS ro dAra", "xodaS ro dAre"), (r"boht mige", "behet mige"), (r"\?in ro mint tamrin", "?in ro minte tamrin"), (r"kAnAl nazdik nazAr", "kAnAle nazdik nazAr"),
 (r"sAxt token", "sAxte token"), (r"fehrestAde Sode", "fehreste tokenhAye ferestAde Sode"), (r"daqiqe kAr minte", "daqiq kAre minte"), (r"guSiye hamdige", "guSi hamdige"), (r"bist \?o yeke sAtu", "bist ?o yek sAtu"), (r"bisto yek", "bist ?o yek"),
 (r"bA pul \?AzmAyeSi", "bA pule ?AzmAyeSi"), (r"bo\?de ferest", "ba?d ferest"), (r"\?emtehAn kani", "?emtehAn koni"), (r"daryAfte ye", "daryAft ye"), (r"girandeye \?online", "girande ?online"), (r"har key", "har ki"), (r"jeddan", "jodA"),
 (r"mure \?infu", "mor ?info"), (r"\?Ani vey", "?eni vey"), (r"moqe\?ye", "moqe?e"), (r"\?avaz mikani|\?ezAfe mikani", lambda m: m.group().replace("kani", "koni")), (r"\?ferestAdan token bitkoyni", "ferestAdane tokene bitkoyni"), (r"ferestAdan token", "ferestAdane tokene"),
 (r"barim sorAqe", "berim sorAqe"), (r"soleymAniyye", "soleymAniye"), (r"ye Cize mohem", "ye Cize mohem"), (r"\?Atriyom", "?eteriyom"), (r"mAle \?une", "mAle ?une"), (r"hamun meno", "hamun menu"), (r"yek bAyad be mint", "yek bAyad be mint"),
 (r"do tokene? mesle", "do token mesle"), (r"\bmint momkene", "mint momkene"), (r"kArmozd|kArmzad", "kArmozd"), (r"dar dastrese", "dar dastrese"), (r"sorAqe mint", "sorAqe mint"), (r"mixunideS", "mixunideS"), (r"moruraret", "morurgaret"), (r"\?ap va (vin)", r"?ap va \1"), (r"surathesAb", "surat hesAb")]]
