/* پشتیبان انتخاب — جستجوگر هوشمند سایت.
   از نمایهٔ /data/assistant.json (ساختهٔ scripts/build_assistant.py) و فایل‌های زندهٔ خود سایت جواب می‌دهد.
   هیچ کلید API در مرورگر نیست. وقتی کاربر دکمهٔ «گفتگو با پشتیبان» را بزند، متن در کلیپ‌بورد کپی و گفتگوی تلگرام باز می‌شود.
   پاسخ هوش مصنوعی (امید، ۲۰۲۶-۱۲-۱۲: «راه ۱ با سقف رایگان»): خود سؤال، چند تکه از همان راهنمای عمومی سایت که جستجوی این
   صفحه پیدا کرده و سه سؤال قبلی همین پنجره به Worker «entekhab-ask» روی Workers AI کلادفلر می‌رود (cloudflare/ask-ai/worker.js)
   و جواب کوتاه زیر جواب خود صفحه می‌آید. Worker سقف روزانهٔ رایگان دارد؛ اگر نبود، پر بود یا خطا داد، فقط جواب خود صفحه می‌ماند. */
(function () {
  "use strict";
  if (window.__ekAsk) return; window.__ekAsk = 1;
  var IDX = null, SYN = {}, LOAD = null, ADMIN = "Kurdistan_Coin", HIST = [];
  var AIU = "https://entekhab-ask.omid-mokri.workers.dev/ask", AIOFF = false;

  /* The assistant speaks the language the page shows (owner 2026-12-04: "it must follow the site's language").
     It writes in the site's own three; any other language is the English text put into that language by the
     layer the page already runs: assets/ar.js for Arabic, assets/i18n.js for the 63 others, or, on a /market/<code>/
     page that layer does not run on, the same dictionaries read here (/i18n/<code>/js/ask.json, ask-x.json).
     Until 2026-12-04 it read ck_lang alone, which a page with its own switch leaves as it was, so a Persian page
     could get an English assistant. */
  var DE = document.documentElement;
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  /* the other language the page is shown in, and who puts it there: "ar", "layer" (i18n.js), "self" (this file) */
  function other() {
    if (DE.classList.contains("ek-ar")) return { by: "ar", code: "ar" };
    var hl = (DE.getAttribute("lang") || "").toLowerCase(), ek = (ls("ek_l") || "").toLowerCase();
    /* the page's own scripts (assets/ui.js uiLang) can put lang="en" back after i18n.js set it, so the layer's own
       mark (data-ek-lname, set when it starts translating) counts as well: on /de/tools/ the answers stayed English */
    if (ek && (hl === ek || DE.hasAttribute("data-ek-lname")) && ls("ek_ar") !== "1") return { by: "layer", code: ek };
    var pl = (DE.getAttribute("data-pro-lang") || "").toLowerCase();
    if (pl && ["fa", "ckb", "en", "ar"].indexOf(pl) < 0) return { by: "self", code: pl };
    return null;
  }
  function lang() {
    if (other()) return "en";
    var c = window.EKCL;                                   /* the menus' language (assets/chrome.js) */
    if (["fa", "ckb", "en"].indexOf(c) >= 0) return c;
    var hl = (DE.getAttribute("lang") || "").toLowerCase();
    if (/^fa/.test(hl)) return "fa";
    if (/^(ckb|ku)/.test(hl)) return "ckb";
    if (/^en/.test(hl)) return "en";
    var l = ls("ck_lang");
    return (["fa", "ckb", "en"].indexOf(l) >= 0) ? l : "fa";
  }
  /* the page's direction for the 63 and Arabic; the site's own three set their own */
  var RTL = /^(ar|he|iw|ur|ps|sd|ug|yi|dv|ks|syr|bal)(-|$)/;
  function dir() { var o = other(); return o ? (DE.getAttribute("dir") === "rtl" || RTL.test(o.code) ? "rtl" : "ltr") : (lang() === "en" ? "ltr" : "rtl"); }

  /* "self": the dictionaries of i18n.js, read here. A text with numbers is looked up with each number as {1}, {2}…,
     the same keys scripts/i18n_site.py writes. What has no entry yet stays in English. */
  var SD = null, SDC = null;
  function selfDict(code) {
    if (SDC === code && SD) return SD;
    SDC = code;
    SD = Promise.all(["ask", "ask-x"].map(function (n) {
      return fetch("/i18n/" + encodeURIComponent(code) + "/js/" + n + ".json").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
    })).then(function (a) { var m = {}; a.forEach(function (d) { for (var k in d) if (!(k in m)) m[k] = d[k]; }); return m; });
    return SD;
  }
  var NUM = /(^|[^A-Za-z{0-9])(\d[\d,]*(?:\.\d+)?)/g;
  function look(M, t, no) {
    var core = t.trim(); if (!core || !/[A-Za-z]{2}/.test(core)) return null;
    if (M[core]) return t.replace(core, M[core]);
    var nums = [], k = core.replace(NUM, function (m, p, n) { nums.push(n); return p + "{" + nums.length + "}"; });
    var v = M[k]; if (!v) { var c2 = k.replace(/[\s:·…]+$/, ""); v = M[c2] && M[c2] + k.slice(c2.length); }
    if (!v) return comp(M, t, core, no);
    return t.replace(core, v.replace(/\{(\d+)\}/g, function (m, i) { return nums[i - 1] != null ? nums[i - 1] : m; }));
  }
  /* An answer joins a phrase and a name in one text ("Live price of BTC", "In US dollar"), which no dictionary
     holds whole: split it once at a word, and translate each side that is a phrase; a symbol (BTC, ETH/USDT) stays. */
  var TOK = /^[A-Z0-9$€£¥%.,:+\/()\-]+(\s+[A-Z0-9$€£¥%.,:+\/()\-]+)*$/;
  function one(M, s) { if (TOK.test(s)) return s; var y = look(M, s, 1); return y == null ? null : y; }
  function comp(M, t, core, no) {
    if (no) return null;
    var w = core.split(/\s+/); if (w.length < 2 || w.length > 14) return null;
    for (var i = w.length - 1; i > 0; i--) {
      var a = w.slice(0, i).join(" "), b = w.slice(i).join(" ");
      if (TOK.test(a) && TOK.test(b)) return null;
      /* the whole phrase first ("Live price of {1}"), so the name lands where the language puts it */
      var ka = M[a + " {1}"], kb = M["{1} " + b], x;
      if (ka && (x = one(M, b)) != null) return t.replace(core, ka.replace("{1}", x));
      if (kb && (x = one(M, a)) != null) return t.replace(core, kb.replace("{1}", x));
      var ta = one(M, a); if (ta == null) continue;
      var tb = one(M, b); if (tb == null) continue;
      return t.replace(core, ta + " " + tb);
    }
    return null;
  }
  function selfTr(el) {
    var o = other(); if (!el || !o) return;   /* also after i18n.js / ar.js, for what their whole-text lookup misses */
    selfDict(o.code).then(function (M) {
      var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n, all = [];
      while ((n = w.nextNode())) all.push(n);
      all.forEach(function (x) { var y = look(M, x.nodeValue); if (y != null && y !== x.nodeValue) x.nodeValue = y; });
      [].forEach.call(el.querySelectorAll("[placeholder],[aria-label]"), function (e) {
        ["placeholder", "aria-label"].forEach(function (a) { var v = e.getAttribute(a), y = v && look(M, v); if (y) e.setAttribute(a, y); });
      });
    });
  }
  function T(o) { var l = lang(); return (o && (o[l] || o.fa || o.en)) || ""; }

  var S = {
    title: { fa: "ساتوشی ناکاموتو · راهنمای مجازی انتخاب", ckb: "ساتۆشی ناکامۆتۆ · ڕێنمای مەجازیی Entekhab", en: "Satoshi Nakamoto · Entekhab's virtual guide" },
    sub: { fa: "قیمت زنده، ماشین‌حساب و راهنمای همهٔ ابزارها", ckb: "نرخی زیندوو، ژمێرەر و ڕێنمایی هەموو ئامرازەکان", en: "Live prices, a calculator and a guide to every tool" },
    fab: { fa: "پشتیبانی", ckb: "پشتگیری", en: "Help" },
    ph: { fa: "سؤالتان را بنویسید…", ckb: "پرسیارەکەت بنووسە…", en: "Ask a question…" },
    hi: {
      fa: "سلام 👋 من ساتوشی ناکاموتو هستم، راهنمای مجازی انتخاب (یک شخصیت راهنما، نه خود ساتوشی). قیمت لحظه‌ای هر ارز را به دلار، تتر و تومان می‌گویم، حد ضرر منطقی و حجم پوزیشن و قیمت لیکویید را با روش محاسبه حساب می‌کنم، ماشین‌حساب و درصد هم بلدم، و طرز کار همهٔ صفحه‌ها و ابزارهای سایت را توضیح می‌دهم.",
      ckb: "سڵاو 👋 من ساتۆشی ناکامۆتۆم، ڕێنمای مەجازیی Entekhab (کەسایەتییەکی ڕێنما، نەک خودی ساتۆشی). نرخی ئێستای هەر دراوێک بە دۆلار و تەتەر و تمەن دەڵێم، حەدی زیانی ژیرانە و قەبارەی پۆزیشن و نرخی لیکویدەیشن دەژمێرم، ژمێرەر و سەدی دەزانم، و چۆنیەتی کارکردنی هەموو پەڕە و ئامرازەکانی سایت ڕوون دەکەمەوە.",
      en: "Hi 👋 I'm Satoshi Nakamoto, Entekhab's virtual guide (a guide character, not the real Satoshi). I give live prices for any coin in dollars and tether, work out a sensible stop loss, position size and liquidation price with the working shown, do sums and percentages, and explain how every page and tool on the site works."
    },
    none: {
      fa: "چیزی که دقیقاً به این بخورد پیدا نکردم. می‌توانید جور دیگری بپرسید، یا مستقیم با پشتیبان حرف بزنید:",
      ckb: "شتێکی تەواو لەبارم نەدۆزییەوە. بە شێوەیەکی تر بپرسە، یان ڕاستەوخۆ لەگەڵ پشتگیری بدوێ:",
      en: "I couldn't find a close match. Try rephrasing, or talk to a human directly:"
    },
    found: { fa: "این‌ها را پیدا کردم:", ckb: "ئەمانەم دۆزییەوە:", en: "Here's what I found:" },
    maybe: { fa: "دقیقاً مطمئن نیستم؛ شاید منظورتان یکی از این‌ها بود:", ckb: "تەواو دڵنیا نیم؛ لەوانەیە مەبەستت یەکێک لەمانە بێت:", en: "I'm not certain — did you mean one of these?" },
    tg: { fa: "گفتگو با پشتیبان در تلگرام", ckb: "گفتوگۆ لەگەڵ پشتگیری لە تەلەگرام", en: "Talk to a human on Telegram" },
    copied: { fa: "متن گفتگو کپی شد — در تلگرام فقط بچسبانید و بفرستید.", ckb: "دەقەکە کۆپی کرا — لە تەلەگرام تەنها بیلکێنە.", en: "The conversation was copied — just paste it in Telegram." },
    err: { fa: "نتوانستم نمایه را بخوانم. اینترنت را بررسی کنید یا بعداً دوباره امتحان کنید.", ckb: "نەمتوانی ئیندێکس بخوێنمەوە.", en: "I couldn't load the index. Check your connection and try again." },
    load: { fa: "یک لحظه…", ckb: "چرکەیەک…", en: "One moment…" },
    aiWait: { fa: "دارم جواب کامل‌تری می‌نویسم…", ckb: "وەڵامێکی تەواوتر دەنووسم…", en: "Writing a fuller answer…" },
    aiTag: { fa: "پاسخ هوش مصنوعی از راهنمای سایت · ممکن است اشتباه کند", ckb: "وەڵامی ژیریی دەستکرد لە ڕێنمایی سایت · لەوانەیە هەڵە بێت", en: "AI answer from the site's help · it can be wrong" },
    inBot: { fa: "همین بخش در ربات تلگرام", ckb: "هەمان بەش لە بۆتی تێلێگرام", en: "The same section in the Telegram bot" },
    note: { fa: "قیمت‌ها از بایننس و دادهٔ خود سایت؛ توصیهٔ مالی نیست.", ckb: "نرخەکان لە Binance و داتای سایتەوەن؛ ئامۆژگاریی دارایی نییە.", en: "Prices from Binance and the site's own data; not financial advice." },
    sug: {
      fa: ["قیمت بیت‌کوین الان", "حد ضرر منطقی اتریوم", "سرمایه ۱۰۰۰ ریسک ۱٪ ورود ۱۰۰ حد ضرر ۹۵", "۲۵۰ × ۱۲ ÷ ۳", "بیشترین رشد امروز", "چطور هشدار قیمت بگذارم؟", "چه کارهایی بلدی؟"],
      ckb: ["نرخی بیتکۆین ئێستا", "حەدی زیانی ژیرانەی ئیتریۆم", "سەرمایە ١٠٠٠ ڕیسک ١٪ چوونە ١٠٠ حەدی زیان ٩٥", "٢٥٠ × ١٢ ÷ ٣", "چۆن ئاگاداریی نرخ دابنێم؟"],
      en: ["Bitcoin price now", "Sensible stop loss for ETH", "capital 1000 risk 1% entry 100 stop 95", "250 × 12 ÷ 3", "Top gainers today", "How do I set a price alert?", "What can you do?"]
    },
    live: {
      fng: { fa: "شاخص ترس و طمع الان", ckb: "پێوەری ترس و تەماح ئێستا", en: "Fear & Greed right now" },
      fr: { fa: "اصطکاک محلی ایران", ckb: "لێکخشانی ناوخۆیی ئێران", en: "Iran local friction" },
      acc: { fa: "دقیق‌ترین منبع در دفتر سیگنال‌ها", ckb: "وردترین سەرچاوە لە تۆمارەکەدا", en: "Most accurate source in the ledger" },
      locked: { fa: "پیش‌بینی قفل‌شده", ckb: "پێشبینیی قوفڵکراو", en: "locked calls" },
      of100: { fa: "از ۱۰۰", ckb: "لە ١٠٠", en: "/ 100" },
      more: { fa: "جزئیات کامل", ckb: "وردەکاریی تەواو", en: "Full details" }
    },
    g: {
      page: { fa: "صفحه", ckb: "پەڕە", en: "Page" }, term: { fa: "دانشنامه", ckb: "زانستنامە", en: "Encyclopedia" },
      post: { fa: "پست کانال", ckb: "پۆستی کەناڵ", en: "Channel post" }, academy: { fa: "آکادمی", ckb: "ئەکادیمیا", en: "Academy" },
      faq: { fa: "راهنما", ckb: "ڕێنمایی", en: "Guide" }, live: { fa: "زنده", ckb: "زیندوو", en: "Live" },
      feature: { fa: "امکانات", ckb: "تایبەتمەندی", en: "Feature" }, bot: { fa: "ربات", ckb: "بۆت", en: "Bot" },
      calc: { fa: "ابزار", ckb: "ئامراز", en: "Tool" }
    }
  };

  /* ---------- text normalisation (Persian / Kurdish / English) ---------- */
  var FAD = "۰۱۲۳۴۵۶۷۸۹", ARD = "٠١٢٣٤٥٦٧٨٩";
  function norm(s) {
    s = String(s || "").toLowerCase();
    var o = "";
    for (var i = 0; i < s.length; i++) {
      var c = s[i], k = FAD.indexOf(c); if (k < 0) k = ARD.indexOf(c);
      if (k >= 0) { o += k; continue; }
      if (c === "ي" || c === "ى" || c === "ﻰ") c = "ی";
      else if (c === "ك") c = "ک";
      else if (c === "ۀ" || c === "ة") c = "ه";
      else if (c === "أ" || c === "إ" || c === "آ" || c === "ٱ") c = "ا";
      else if (c === "ؤ") c = "و";
      else if (c === "‌" || c === "‏" || c === "‎" || c === "ً") c = " ";
      else if ("َُِّْـ".indexOf(c) >= 0) continue;
      else if (/[^\p{L}\p{N}]/u.test(c)) c = " ";
      o += c;
    }
    return o.replace(/\s+/g, " ").trim();
  }
  var STOP = {};
  ("چیست چیه است را به از در که با این برای می چه چطور چگونه بدون دارید دارین داری هست هستید هستش کنم کنیم کرد کجا کجاست یک هم آیا شما ما من چی بگم بخوام میخواهم میخوام لطفا رو و یا " +
   "یعنی چیا معنی معنای منظور توضیح بده بگو بهم درباره دربارهٔ چییە چین واتە واتای مانای بڵێ " +
   "بۆ لە و چۆن چی هەیە ئایا من ئێوە بە دەکرێت " +
   "the is a an of how what to do does i my and you your can there have are for in on with be where which mean means meaning explain tell me about").split(" ").forEach(function (w) { if (w) STOP[w] = 1; });
  /* the question without its question words, for "what is X": the whole of it must be the name of the thing, so one letter (R) is enough */
  function core(s) { return norm(s).split(" ").filter(function (t) { return t && !STOP[t]; }).join(" "); }
  function toks(s) { return norm(s).split(" ").filter(function (t) { return t.length > 1 && !STOP[t]; }); }

  /* ---------- index ---------- */
  function load() {
    if (LOAD) return LOAD;
    LOAD = fetch("/data/assistant.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      IDX = j; ADMIN = j.admin || ADMIN;
      (j.docs || []).forEach(function (d) { d._h = norm([T(d.t), d.t && d.t.fa, d.t && d.t.en, d.k || "", d.d ? T(d.d) : ""].join(" ")); d._n = d.t ? [d.t.fa, d.t.ckb, d.t.en].map(core) : []; });
      (j.faq || []).forEach(function (f) {
        f._h = norm([(f.q || []).join(" "), T(f.t), f.t && f.t.fa, f.t && f.t.ckb, f.t && f.t.en].join(" "));
        f._n = (f.q || []).concat(f.t ? [f.t.fa, f.t.ckb, f.t.en] : []).map(core);
        f._a = norm([f.a && f.a.fa, f.a && f.a.ckb, f.a && f.a.en].join(" "));
      });
      SYN = {};
      (j.syn || []).forEach(function (g) {
        var ns = g.map(norm).filter(Boolean);
        ns.forEach(function (w) { SYN[w] = (SYN[w] || []).concat(ns.filter(function (x) { return x !== w; })); });
      });
      return j;
    });
    return LOAD;
  }
  var BOOST = { mkt: 2.6, faq: 2.2, feature: 2.0, page: 1.5, academy: 1.1, term: 1.0, post: .65 };
  function hit(hay, t) {
    var at = hay.indexOf(t);
    if (at < 0) return 0;
    var whole = (at === 0 || hay[at - 1] === " ") && (at + t.length === hay.length || hay[at + t.length] === " ");
    return whole ? 3 : 1.4;
  }
  function score(hay, tk, q, ex) {
    var s = 0;
    for (var i = 0; i < tk.length; i++) {
      var h = hit(hay, tk[i]);
      if (!h && ex[tk[i]]) {                     /* a synonym counts, a little less than the user's own word */
        for (var k = 0; k < ex[tk[i]].length && !h; k++) h = hit(hay, ex[tk[i]][k]) * .7;
      }
      s += h;
    }
    if (q.length > 3 && hay.indexOf(q) >= 0) s += 5;
    return s;
  }
  function search(qs) {
    var tk = toks(qs), q = norm(qs), out = [], ex = {};
    var name = core(qs); if ((!tk.length && !name) || !IDX) return out;
    tk.forEach(function (t) { if (SYN[t]) ex[t] = SYN[t]; });
    (IDX.faq || []).forEach(function (f) {
      var s = score(f._h, tk, q, ex) + score(f._a || "", tk, "", {}) * .25;
      var own = !!name && f._n.indexOf(name) >= 0; if (own) s += 9;
      if (s > 0) out.push({ s: s * (BOOST[f.g] || BOOST.faq), faq: f, own: own });
    });
    (IDX.docs || []).forEach(function (d) {
      var s = score(d._h, tk, q, ex); var own = name && d._n.indexOf(name) >= 0; if (own) s += d.g === "term" ? 30 : 9; if (s > 0) out.push({ s: s * (BOOST[d.g] || 1), doc: d, own: own });
    });
    out.sort(function (a, b) { return b.s - a.s; });
    var min = tk.length >= 2 ? 4 : 2.5;
    var strong = out.filter(function (x) { return x.s >= min; }).slice(0, 5);
    /* when the thing itself was named, what merely shares a word with it stays out */
    if (strong.length && strong[0].s >= 25) strong = strong.filter(function (x) { return x.s >= strong[0].s * .3; });
    if (strong.length) return strong;
    var weak = out.filter(function (x) { return x.s >= 2.4; }).slice(0, 3);   // "did you mean" rather than a dead end
    weak.forEach(function (x) { x.weak = 1; });
    return weak;
  }

  /* ---------- live answers from the site's own JSON ---------- */
  var CACHE = {};
  function j(url) { if (!CACHE[url]) CACHE[url] = fetch(url, { cache: "no-store" }).then(function (r) { return r.json(); }).catch(function () { return null; }); return CACHE[url]; }
  function fmt(n, d) { if (n === null || n === undefined) return "—"; return Number(n).toLocaleString(lang() === "en" ? "en-US" : "fa-IR", { maximumFractionDigits: d === undefined ? 2 : d }); }

  function liveAnswer(qs) {
    var q = norm(qs);
    if (/تر(س|ش)|طمع|fear|greed|احساسات|تەماح/.test(q)) {
      return j("/data/market.json").then(function (m) {
        if (!m || !m.fng) return null;
        return { html: "<b>" + T(S.live.fng) + ":</b> <span class='ask-big'>" + fmt(m.fng.value, 0) + "</span> <small>" + T(S.live.of100) + "</small> — " + (m.fng.class || ""), u: "/" };
      });
    }
    if (/اصطکاک|تتر|تەتەر|دلار ازاد|حباب|friction|tether|لێکخشان/.test(q)) {
      return j("/data/friction.json").then(function (f) {
        if (!f || f.score === null || f.score === undefined) return null;
        var c = { green: "#22c55e", yellow: "#eab308", red: "#ef4444" }[f.level] || "#ccc";
        var g = (f.components || []).filter(function (x) { return x.id === "c1"; })[0];
        var extra = g && g.value !== null ? "<br>" + (lang() === "en" ? "Tether vs free dollar: " : lang() === "ckb" ? "تەتەر بەرامبەر دۆلار: " : "اختلاف تتر با دلار آزاد: ") + "<span dir='ltr'>" + fmt(g.value) + "%</span>" : "";
        return { html: "<b>" + T(S.live.fr) + ":</b> <span class='ask-big' style='color:" + c + "'>" + fmt(f.score, 0) + "</span> <small>" + T(S.live.of100) + "</small>" + extra, u: "/iran-friction/" };
      });
    }
    if (/دقت|کارنامه|ledger|accurac|accurate|وردی|دفتر سیگنال|track record/.test(q)) {
      return j("/data/ledger.json").then(function (d) {
        if (!d || !d.n) return null;
        var top = (d.board || [])[0], st = top && d.stats ? d.stats[top] : null;
        var nm = top && d.sources && d.sources[top] ? T(d.sources[top].name) : "";
        var line = "<b>" + fmt(d.n, 0) + "</b> " + T(S.live.locked);
        if (st && st.acc !== null) line += "<br>" + T(S.live.acc) + ": <b>" + nm + "</b> — <span dir='ltr'>" + fmt(st.acc, 0) + "%</span>";
        return { html: line, u: "/ledger/" };
      });
    }
    if (/خروج خاموش|نهنگ|silent|whale/.test(q)) {
      return j("/data/silent_exit.json").then(function (d) {
        if (!d || !d.assets) return null;
        var out = Object.keys(d.assets).map(function (c) {
          var lv = d.assets[c].level, col = { none: "#94a3b8", yellow: "#eab308", orange: "#f97316", red: "#ef4444" }[lv] || "#ccc";
          return "<b>" + c + "</b> <span style='color:" + col + "'>" + lv + "</span>";
        }).join(" · ");
        return { html: out, u: "/silent-exit/" };
      });
    }
    return Promise.resolve(null);
  }

  /* ---------- UI ---------- */
  var panel, body, input, fab,
    /* The figure without its round background: owner's ask 2026-12-04, approved for everyone the same day */
    V2 = true,
    AV = "<span class='ask-av' aria-hidden='true'><img src='" + (V2 ? "/assets/ask-sat.webp" : "/assets/space/guide-2.webp") + "' alt='' decoding='async' draggable='false'></span>";
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function add(cls, html) {
    var d = document.createElement("div");
    d.className = "ask-msg " + cls; d.innerHTML = html;
    body.appendChild(d); if (panel.classList.contains("on")) body.scrollTop = body.scrollHeight;   /* closed, there is nothing to scroll, and asking for its height made the browser lay out the whole page */
    if (cls !== "ask-me") selfTr(d); return d;
  }
  function card(url, title, sub, tag) {
    return "<a class='ask-res' href='" + esc(url) + "'>" + (tag ? "<u>" + esc(tag) + "</u>" : "") + esc(title) +
      (sub ? "<i>" + esc(sub) + "</i>" : "") + "</a>";
  }
  function tgBtn() {
    return "<button class='ask-tg' type='button' data-tg='1'>✈ " + esc(T(S.tg)) + "</button>";
  }
  function chips() {
    var list = T(S.sug) || [];
    return "<div class='ask-chips'>" + list.map(function (q) { return "<button type='button' data-q='" + esc(q) + "'>" + esc(q) + "</button>"; }).join("") + "</div>";
  }

  /* the engine (assets/ask-x.js): live prices, stop loss, trade maths, calculator. Loaded on first open. */
  var XL = null;
  function loadX() {
    if (XL) return XL;
    XL = new Promise(function (ok) {
      if (window.EKX) return ok(window.EKX);
      var sc = document.createElement("script");
      sc.src = "/assets/ask-x.js?v=5"; sc.async = true;
      sc.onload = function () { ok(window.EKX || null); };
      sc.onerror = function () { XL = null; ok(null); };
      document.head.appendChild(sc);
    });
    return XL;
  }
  function xAnswer(qs) {
    return loadX().then(function (X) { return X ? X.answer(qs, lang()) : null; }).catch(function () { return null; });
  }

  function ask(qs) {
    qs = (qs || "").trim(); if (!qs) return;
    HIST.push(qs);
    add("ask-me", esc(qs));
    input.value = "";
    var wait = add("ask-bot", esc(T(S.load)));
    Promise.all([load().catch(function () { return null; }), liveAnswer(qs), xAnswer(qs)]).then(function (r) {
      var lv = r[1], xa = r[2];
      if (xa && xa.html) {
        wait.innerHTML = xa.html + (xa.u ? card(xa.u, xa.label || T(S.live.more), "", T(S.g[xa.tag] || S.g.live)) : ""); selfTr(wait);
        body.scrollTop = Math.max(0, wait.offsetTop - body.offsetTop - 8);
        return;
      }
      if (!IDX && !lv) { wait.innerHTML = esc(T(S.err)) + tgBtn(); selfTr(wait); return; }
      var hits = search(qs), html = "";
      if (lv) html += lv.html + card(lv.u, T(S.live.more), "", T(S.g.live));
      if (hits.length) {
        if (!lv) html += esc(hits[0].weak ? T(S.maybe) : T(S.found));
        var shown = 0;
        hits.forEach(function (h) {
          if (h.faq && !shown && !h.weak && !(hits[0].doc && hits[0].own)) {
            shown = 1;
            html += "<div style='margin-top:7px'>" + esc(T(h.faq.a)) + "</div>" + card(h.faq.u, T(h.faq.t), "", T(S.g[h.faq.g] || S.g.faq));
            if (h.faq.u2) html += card(h.faq.u2, T(S.inBot), "", T(S.g.bot));
          } else if (h.faq) html += card(h.faq.u, T(h.faq.t), "", T(S.g[h.faq.g] || S.g.faq));
          else html += card(h.doc.u, T(h.doc.t), h.doc.d ? T(h.doc.d) : (h.doc.dt || ""), T(S.g[h.doc.g] || S.g.page));
        });
      }
      if (!html) html = esc(T(S.none)) + tgBtn();
      else if (!lv && (!hits.length || hits[0].weak)) html += tgBtn();
      wait.innerHTML = html; selfTr(wait);
      body.scrollTop = body.scrollHeight;
      /* the site's own words for the very thing that was asked need no second answer under them (it was weak in Kurdish, and the free daily cap is kept for real questions) */
      if (!lv && !(hits[0] && hits[0].faq && hits[0].own)) aiAnswer(qs, hits);
    });
  }

  /* a fuller answer written by Workers AI from the help the search found; any failure leaves the page's own answer alone */
  function aiCtx(hits) {
    return (hits || []).slice(0, 6).map(function (h) {
      if (h.faq) return { t: T(h.faq.t), a: T(h.faq.a), u: h.faq.u };
      return { t: T(h.doc.t), a: h.doc.d ? T(h.doc.d) : "", u: h.doc.u };
    }).filter(function (c) { return c.t || c.a; });
  }
  function aiLang() { var o = other(); return o && o.code === "ar" ? "ar" : lang(); }
  function aiHtml(a) {
    return esc(a).replace(/https:\/\/(?:www\.)?entekhab\.net(\/[\w\-.\/?=&#%]*)?/g, function (m, path) {
      return "<a href='" + esc("/" + String(path || "/").replace(/^\/+/, "")) + "'>" + m + "</a>";
    });
  }
  function aiAnswer(qs, hits) {
    if (AIOFF || !window.fetch || !AIU) return;
    var box = add("ask-bot ask-ai", "<small class='ask-aitag'>" + esc(T(S.aiTag)) + "</small><span class='ask-aiw'>" + esc(T(S.aiWait)) + "</span>");
    var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 25000);
    fetch(AIU, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q: qs.slice(0, 400), lang: aiLang(), ctx: aiCtx(hits), hist: HIST.slice(-4, -1) }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (j) {
        if (!j || typeof j.a !== "string" || !j.a.trim()) throw 0;
        box.innerHTML = "<small class='ask-aitag'>" + esc(T(S.aiTag)) + "</small>" + aiHtml(j.a.trim());
        body.scrollTop = Math.max(0, box.offsetTop - body.offsetTop - 8);
      })
      .catch(function () { AIOFF = true; box.remove(); })
      .then(function () { clearTimeout(tm); });
  }

  function toTelegram() {
    var txt = HIST.length ? HIST.join("\n") : "";
    var pre = { fa: "سلام، از سایت entekhab.net آمدم:", ckb: "سڵاو، لە entekhab.net هاتووم:", en: "Hi, I came from entekhab.net:" }[lang()];
    var full = pre + "\n" + txt;
    try { navigator.clipboard && navigator.clipboard.writeText(full); } catch (e) {}
    add("ask-bot", esc(T(S.copied)));
    var a = document.createElement("a");
    a.href = "https://t.me/" + ADMIN; a.target = "_blank"; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
  }

  function build() {
    if (V2) document.documentElement.classList.add('ask-v2');
    fab = document.createElement("button");
    fab.id = "ask-fab"; fab.type = "button"; fab.setAttribute("aria-label", T(S.fab));
    /* Satoshi Nakamoto (renamed from Nima, owner 2026-11-27 11:23), the masked guide character (owner, 2026-11-27: his own picture, the background removed): the assistant's face */
    fab.innerHTML = AV + "<span class='ask-lbl'>" + esc(T(S.fab)) + "</span>";
    document.body.appendChild(fab);

    panel = document.createElement("div");
    panel.id = "ask-panel";
    panel.innerHTML =
      "<div class='ask-hd'>" + AV + "<span class='ask-dot'></span><div><b>" + esc(T(S.title)) + "</b><small>" + esc(T(S.sub)) + "</small></div>" +
      "<button class='ask-x' type='button' aria-label='close'>×</button></div>" +
      "<div class='ask-body'></div>" +
      "<div class='ask-note'>" + esc(T(S.note)) + "</div>" +
      "<div class='ask-ft'><input type='text' placeholder='" + esc(T(S.ph)) + "'><button type='button' aria-label='send'>↑</button></div>";
    document.body.appendChild(panel);
    body = panel.querySelector(".ask-body");
    input = panel.querySelector("input");
    hiEl = add("ask-bot", esc(T(S.hi)) + chips());
    panel.setAttribute("dir", dir()); fab.setAttribute("dir", dir()); MODE = mode(); selfTr(fab); selfTr(panel);

    fab.onclick = function () { panel.classList.toggle("on"); if (panel.classList.contains("on")) { load(); loadX(); input.focus(); if (body.childNodes.length > 1) body.scrollTop = body.scrollHeight; } };
    panel.querySelector(".ask-x").onclick = function () { panel.classList.remove("on"); };
    panel.querySelector(".ask-ft button").onclick = function () { ask(input.value); };
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") ask(input.value); });
    panel.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.q) ask(b.dataset.q);
      else if (b.dataset.tg) toTelegram();
    });
    /* the language can change without a reload: the site's own switch, a page's own i18n (<html lang>), the menus */
    window.addEventListener("ek-lang", later);
    window.addEventListener("ek-clang", later);
    try { new MutationObserver(later).observe(DE, { attributes: true, attributeFilter: ["lang", "dir", "class", "data-pro-lang", "data-ek-lname"] }); } catch (e) {}
  }
  var hiEl = null, MODE = "", tk = 0;
  function mode() { var o = other(); return lang() + "|" + (o ? o.by + ":" + o.code : "") + "|" + dir(); }
  function later() { clearTimeout(tk); tk = setTimeout(function () { if (panel && mode() !== MODE) relabel(); }, 60); }
  function relabel() {
    if (!panel) return;
    MODE = mode();
    panel.setAttribute("dir", dir()); fab.setAttribute("dir", dir());
    if (hiEl) hiEl.innerHTML = esc(T(S.hi)) + chips();
    fab.querySelector(".ask-lbl").textContent = T(S.fab); fab.setAttribute("aria-label", T(S.fab));
    panel.querySelector(".ask-hd b").textContent = T(S.title);
    panel.querySelector(".ask-hd small").textContent = T(S.sub);
    panel.querySelector(".ask-note").textContent = T(S.note);
    input.placeholder = T(S.ph);
    selfTr(fab); selfTr(panel);
    if (IDX) { (IDX.docs || []).forEach(function (d) { d._h = norm([T(d.t), d.t.fa, d.t.en, d.k || ""].join(" ")); }); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();
