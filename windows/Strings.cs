// Author: Omid Dabbaghchi Mokri
using System.Collections.Generic;
using System.Globalization;

namespace Entekhab
{
    /// <summary>The few words the app itself says (everything else is the site, in the reader's own language).
    /// Order of the languages everywhere: Kurdish, Persian, Arabic, English.</summary>
    static class S
    {
        public static string Lang = "fa";

        static readonly Dictionary<string, string[]> T = new Dictionary<string, string[]>
        {
            //                       ckb                                   fa                                   ar                                  en
            ["open"]        = new[] { "کردنەوەی ئینتیخاب",                 "باز کردن انتخاب",                   "فتح انتخاب",                       "Open Entekhab" },
            ["reload"]      = new[] { "نوێکردنەوەی پەڕە",                  "بارگذاری دوبارهٔ صفحه",             "إعادة تحميل الصفحة",               "Reload page" },
            ["home"]        = new[] { "پەڕەی سەرەکی",                      "صفحهٔ اصلی",                        "الصفحة الرئيسية",                  "Home page" },
            ["inBrowser"]   = new[] { "کردنەوەی ئەم پەڕەیە لە وێبگەڕدا",   "باز کردن این صفحه در مرورگر",       "فتح هذه الصفحة في المتصفح",        "Open this page in my browser" },
            ["update"]      = new[] { "پشکنینی وەشانی نوێ",                "بررسی نسخهٔ تازه",                  "البحث عن تحديث",                   "Check for updates" },
            ["exit"]        = new[] { "داخستن",                            "خروج",                              "خروج",                             "Exit" },
            ["newTitle"]    = new[] { "وەشانی نوێی ئینتیخاب ئامادەیە",      "نسخهٔ تازهٔ انتخاب آماده است",       "إصدار جديد من انتخاب جاهز",        "A new version of Entekhab is ready" },
            ["newText"]     = new[] { "وەشانی {0} — بۆ داگرتن کلیک بکە.",   "نسخهٔ {0} — برای دریافت کلیک کنید.", "الإصدار {0} — انقر للتنزيل.",       "Version {0} — click to download." },
            ["upToDate"]    = new[] { "ئەم وەشانە نوێترینە.",              "این نسخه تازه‌ترین است.",            "هذا هو أحدث إصدار.",               "You have the latest version." },
            ["noCheck"]     = new[] { "پشکنین سەرکەوتوو نەبوو؛ پاشان هەوڵ بدەرەوە.", "بررسی انجام نشد؛ بعداً دوباره امتحان کنید.", "تعذّر التحقق؛ حاول لاحقًا.", "Could not check right now; try again later." },
            ["offTitle"]    = new[] { "پەیوەندی نییە",                     "اتصال برقرار نیست",                 "لا يوجد اتصال",                    "You are offline" },
            ["retry"]       = new[] { "دووبارە هەوڵ بدە",                  "تلاش دوباره",                       "أعد المحاولة",                     "Try again" },
            // nearby (Bluetooth) chat (Mesh.cs) — Omid Dabbaghchi Mokri
            ["meshMsg"] = new[] { "نامەی تایبەتی نوێ لە نزیکەوە", "پیام خصوصی تازه از نزدیک", "رسالة خاصة جديدة من قريب", "New private message nearby" },
            ["meshMsgBody"] = new[] { "بۆ خوێندنەوە چاتەکە بکەرەوە", "برای خواندن، چت را باز کنید", "افتح الدردشة للقراءة", "Open the chat to read it" },
            // firewall and file check (Security.cs, SecurityForm.cs) — Omid Dabbaghchi Mokri
            ["secMenu"] = new[] { "فایەروۆڵ و پشکنینی فایل…", "فایروال و بررسی فایل…", "جدار الحماية وفحص الملفات…", "Firewall and file check…" },
            ["secTitle"] = new[] { "ئینتیخاب — فایەروۆڵ و پشکنینی فایل", "انتخاب — فایروال و بررسی فایل", "انتخاب — جدار الحماية وفحص الملفات", "Entekhab — firewall and file check" },
            ["fwHead"] = new[] { "فایەروۆڵی بەرنامەکان", "فایروال برنامه‌ها", "جدار حماية البرامج", "Program firewall" },
            ["fwIntro"] = new[] { "ئینتەرنێتی هەر بەرنامەیەک کە هەڵیبژێریت لە فایەروۆڵی خودی ویندۆزدا دەبڕێت. ویندۆز بۆ هەر گۆڕانکارییەک ڕەزامەندیی بەڕێوەبەر دەخوازێت. یاساکان دوای داخستنی ئینتیخابیش کار دەکەن.", "اینترنت هر برنامه‌ای را که انتخاب کنید در فایروال خود ویندوز قطع می‌کند. ویندوز برای هر تغییر اجازهٔ مدیر سیستم را می‌پرسد. قانون‌ها بعد از بستن انتخاب هم کار می‌کنند.", "يقطع الإنترنت عن أي برنامج تختاره في جدار حماية ويندوز نفسه. يطلب ويندوز إذن المسؤول لكل تغيير، وتبقى القواعد فعّالة بعد إغلاق انتخاب.", "Cuts the internet of any program you choose, in Windows' own firewall. Windows asks for the administrator's consent for each change, and the rules keep working after Entekhab is closed." },
            ["fwBlock"] = new[] { "بڕینی ئینتەرنێتی بەرنامەیەک…", "قطع اینترنت یک برنامه…", "قطع الإنترنت عن برنامج…", "Cut a program's internet…" },
            ["fwAllow"] = new[] { "ڕێگەدانەوە بە هەڵبژێردراو", "اجازهٔ دوباره به انتخاب‌شده", "السماح للمحدَّد مجددًا", "Allow the selected one again" },
            ["fwReading"] = new[] { "خوێندنەوەی فایەروۆڵ…", "خواندن فایروال…", "قراءة جدار الحماية…", "Reading the firewall…" },
            ["fwNone"] = new[] { "هیچ بەرنامەیەک لێرەوە نەبڕاوە.", "هنوز هیچ برنامه‌ای از اینجا قطع نشده است.", "لم يُقطع أي برنامج من هنا بعد.", "No program has been cut from here yet." },
            ["fwCount"] = new[] { "{0} بەرنامە ئینتەرنێتیان بڕاوە.", "اینترنت {0} برنامه قطع است.", "الإنترنت مقطوع عن {0} برنامج.", "{0} programs have their internet cut." },
            ["fwBadPath"] = new[] { "ئەم فایلە ناتوانرێت بەکاربهێنرێت (دەبێت فایلێکی ‎.exe‎ بێت).", "این فایل قابل استفاده نیست (باید یک فایل ‎.exe‎ باشد).", "لا يمكن استخدام هذا الملف (يجب أن يكون ملف ‎.exe‎).", "This file can't be used (it has to be an .exe file)." },
            ["fwSelf"] = new[] { "ئینتیخاب ناتوانێت ئینتەرنێتی خۆی ببڕێت.", "انتخاب نمی‌تواند اینترنت خودش را قطع کند.", "لا يستطيع انتخاب قطع الإنترنت عن نفسه.", "Entekhab can't cut its own internet." },
            ["fwDone"] = new[] { "ئینتەرنێتی {0} بڕا.", "اینترنت {0} قطع شد.", "تم قطع الإنترنت عن {0}.", "{0} has no internet now." },
            ["fwCancelled"] = new[] { "ویندۆز ڕێگەی نەدا (ڕەزامەندی نەدرا). هیچ شتێک نەگۆڕا.", "ویندوز اجازه نداد (تأیید داده نشد). چیزی تغییر نکرد.", "لم يسمح ويندوز (لم تُمنح الموافقة). لم يتغيّر شيء.", "Windows didn't allow it (no consent given). Nothing changed." },
            ["fwFailed"] = new[] { "گۆڕانکارییەکە سەرکەوتوو نەبوو.", "تغییر انجام نشد.", "لم يتم التغيير.", "The change didn't go through." },
            ["fwPick"] = new[] { "سەرەتا بەرنامەیەک لە لیستەکە هەڵبژێرە.", "اول یک برنامه را از فهرست انتخاب کنید.", "اختر برنامجًا من القائمة أولًا.", "Pick a program in the list first." },
            ["fwAllowed"] = new[] { "ئینتەرنێتی بەرنامەکە گەڕایەوە.", "اینترنت برنامه برگشت.", "عاد الإنترنت للبرنامج.", "The program has its internet back." },
            ["fcHead"] = new[] { "پشکنینی فایل", "بررسی فایل", "فحص ملف", "Check a file" },
            ["fcIntro"] = new[] { "تەنها پەنجەمۆری (SHA-256) فایلەکە لەگەڵ MalwareBazaar و VirusTotal بەراورد دەکرێت؛ خودی فایلەکە لە کۆمپیوتەرەکە ناچێتە دەرەوە.", "فقط اثر انگشت (SHA-256) فایل با MalwareBazaar و VirusTotal مقایسه می‌شود؛ خود فایل از رایانه بیرون نمی‌رود.", "تُقارن بصمة الملف (SHA-256) فقط مع MalwareBazaar وVirusTotal؛ الملف نفسه لا يغادر الحاسوب.", "Only the file's fingerprint (SHA-256) is compared with MalwareBazaar and VirusTotal; the file itself never leaves the computer." },
            ["fcPick"] = new[] { "هەڵبژاردنی فایل…", "انتخاب فایل…", "اختيار ملف…", "Choose a file…" },
            ["fcWorking"] = new[] { "پشکنین…", "در حال بررسی…", "جارٍ الفحص…", "Checking…" },
            ["fcRead"] = new[] { "فایلەکە نەخوێندرایەوە.", "فایل خوانده نشد.", "تعذّرت قراءة الملف.", "The file couldn't be read." },
            ["fcNoNet"] = new[] { "پشکنەر بەردەست نەبوو؛ پاشان هەوڵ بدەرەوە.", "بررسی‌کننده در دسترس نبود؛ بعداً دوباره امتحان کنید.", "تعذّر الوصول إلى الفاحص؛ حاول لاحقًا.", "The checker couldn't be reached; try again later." },
            ["fcBad"] = new[] { "مەترسیدار: {0} — {1} دژەڤایرۆس ({2}). ئەم فایلە مەکەرەوە و بیسڕەوە.", "خطرناک: {0} — {1} آنتی‌ویروس ({2}). این فایل را باز نکنید و حذفش کنید.", "خطير: {0} — {1} مضاد فيروسات ({2}). لا تفتح هذا الملف واحذفه.", "Harmful: {0} — {1} antivirus engines ({2}). Don't open this file; delete it." },
            ["fcSus"] = new[] { "گوماناوی: {0} — {1} دژەڤایرۆس ({2}). بە ئاگاییەوە مامەڵەی لەگەڵ بکە.", "مشکوک: {0} — {1} آنتی‌ویروس ({2}). با احتیاط رفتار کنید.", "مشبوه: {0} — {1} مضاد فيروسات ({2}). تعامل معه بحذر.", "Suspicious: {0} — {1} antivirus engines ({2}). Be careful with it." },
            ["fcOk"] = new[] { "{0}: هیچ دژەڤایرۆسێک بە مەترسیداری نەناساندووە.", "{0}: هیچ آنتی‌ویروسی آن را خطرناک نشناخته است.", "{0}: لم يصنّفه أي مضاد فيروسات كخطير.", "{0}: no antivirus engine flags it." },
            ["fcPending"] = new[] { "هێشتا لە ڕیزی VirusTotal دایە؛ چەند خولەکی تر دووبارە بیپشکنە.", "هنوز در صف VirusTotal است؛ چند دقیقهٔ دیگر دوباره بررسی کنید.", "ما زال في قائمة انتظار VirusTotal؛ أعد الفحص بعد دقائق.", "Still waiting for VirusTotal; check again in a few minutes." },
            ["fcUnknown"] = new[] { "{0}: لە لیستەکاندا نییە (نەناسراو). ئەمە بە واتای سەلامەتی نییە.", "{0}: در فهرست‌ها نیست (ناشناخته). این به معنای امن بودن نیست.", "{0}: غير موجود في القوائم (غير معروف). هذا لا يعني أنه آمن.", "{0}: not in the lists (unknown). That doesn't mean it's safe." },
            ["wv2"]         = new[] {
                "ئینتیخاب پێویستی بە Microsoft Edge WebView2 هەیە، کە لەسەر ئەم کۆمپیوتەرە نییە. ئێستا پەڕەی داگرتنی دەکرێتەوە؛ دوای دامەزراندن، ئینتیخاب دووبارە بکەرەوە.",
                "انتخاب به Microsoft Edge WebView2 نیاز دارد که روی این رایانه نصب نیست. صفحهٔ دریافت آن باز می‌شود؛ پس از نصب، انتخاب را دوباره باز کنید.",
                "يحتاج انتخاب إلى Microsoft Edge WebView2 غير المثبّت على هذا الحاسوب. ستُفتح صفحة تنزيله الآن؛ بعد التثبيت أعد فتح انتخاب.",
                "Entekhab needs Microsoft Edge WebView2, which is not installed on this computer. Its download page opens now; after installing it, open Entekhab again." },
        };

        static int Index(string l) => l == "ckb" ? 0 : l == "ar" ? 2 : l == "en" ? 3 : 1;

        public static string Get(string key) => T.TryGetValue(key, out var v) ? v[Index(Lang)] : key;

        public static bool Rtl => Lang != "en";

        /// <summary>the site speaks 66 languages; the app's own few words are in four of them. Any other language the
        /// reader picked on the site gets the English words (left to right), never Persian by mistake.</summary>
        public static string Known(string l)
        {
            l = (l ?? "").Trim().ToLowerInvariant();
            if (l.Length == 0) return null;
            if (l.StartsWith("ckb")) return "ckb";
            if (l == "fa" || l.StartsWith("fa-")) return "fa";
            if (l == "ar" || l.StartsWith("ar-")) return "ar";
            return "en";
        }

        /// <summary>first run: the language Windows speaks, else Persian</summary>
        public static string FromWindows()
        {
            var n = CultureInfo.CurrentUICulture.Name.ToLowerInvariant();
            if (n.StartsWith("ckb") || n.StartsWith("ku")) return "ckb";
            if (n.StartsWith("ar")) return "ar";
            if (n.StartsWith("en")) return "en";
            return "fa";
        }
    }
}
