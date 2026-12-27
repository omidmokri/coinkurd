// Author: Omid Dabbaghchi Mokri
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Entekhab
{
    /// <summary>The few words the app itself says (everything else is the site, in the reader's own language).
    /// Order of the languages everywhere: Sorani, Persian, Arabic, English, Kurmanji.</summary>
    static class S
    {
        public static string Lang = "fa";

        static readonly Dictionary<string, string[]> T = new Dictionary<string, string[]>
        {
            //                       ckb                                   fa                                   ar                                  en                                  kmr
            ["open"]        = new[] { "کردنەوەی ئینتیخاب",                 "باز کردن انتخاب",                   "فتح انتخاب",                       "Open Entekhab", "Entekhab veke" },
            ["reload"]      = new[] { "نوێکردنەوەی پەڕە",                  "بارگذاری دوبارهٔ صفحه",             "إعادة تحميل الصفحة",               "Reload page", "Rûpelê nû bike" },
            ["home"]        = new[] { "پەڕەی سەرەکی",                      "صفحهٔ اصلی",                        "الصفحة الرئيسية",                  "Home page", "Rûpela sereke" },
            ["inBrowser"]   = new[] { "کردنەوەی ئەم پەڕەیە لە وێبگەڕدا",   "باز کردن این صفحه در مرورگر",       "فتح هذه الصفحة في المتصفح",        "Open this page in my browser", "Vê rûpelê di gerokê min de veke" },
            ["update"]      = new[] { "پشکنینی وەشانی نوێ",                "بررسی نسخهٔ تازه",                  "البحث عن تحديث",                   "Check for updates", "Li guhertoya nû bigere" },
            ["exit"]        = new[] { "داخستن",                            "خروج",                              "خروج",                             "Exit", "Derkeve" },
            ["newTitle"]    = new[] { "وەشانی نوێی ئینتیخاب ئامادەیە",      "نسخهٔ تازهٔ انتخاب آماده است",       "إصدار جديد من انتخاب جاهز",        "A new version of Entekhab is ready", "Guhertoyeke nû ya Entekhab amade ye" },
            ["newText"]     = new[] { "وەشانی {0} — بۆ داگرتن کلیک بکە.",   "نسخهٔ {0} — برای دریافت کلیک کنید.", "الإصدار {0} — انقر للتنزيل.",       "Version {0} — click to download.", "Guhertoya {0} — ji bo daxistinê bitikîne." },
            ["upToDate"]    = new[] { "ئەم وەشانە نوێترینە.",              "این نسخه تازه‌ترین است.",            "هذا هو أحدث إصدار.",               "You have the latest version.", "Guhertoya herî nû li cem te ye." },
            ["noCheck"]     = new[] { "پشکنین سەرکەوتوو نەبوو؛ پاشان هەوڵ بدەرەوە.", "بررسی انجام نشد؛ بعداً دوباره امتحان کنید.", "تعذّر التحقق؛ حاول لاحقًا.", "Could not check right now; try again later.", "Niha nehat kontrolkirin; paşê dîsa biceribîne." },
            ["offTitle"]    = new[] { "پەیوەندی نییە",                     "اتصال برقرار نیست",                 "لا يوجد اتصال",                    "You are offline", "Tu ne serhêl î" },
            ["retry"]       = new[] { "دووبارە هەوڵ بدە",                  "تلاش دوباره",                       "أعد المحاولة",                     "Try again", "Dîsa biceribîne" },
            // nearby (Bluetooth) chat (Mesh.cs) — Omid Dabbaghchi Mokri
            ["meshMsg"] = new[] { "نامەی تایبەتی نوێ لە نزیکەوە", "پیام خصوصی تازه از نزدیک", "رسالة خاصة جديدة من قريب", "New private message nearby", "Peyameke nû ya taybet ji nêzîk" },
            ["meshMsgBody"] = new[] { "بۆ خوێندنەوە چاتەکە بکەرەوە", "برای خواندن، چت را باز کنید", "افتح الدردشة للقراءة", "Open the chat to read it", "Ji bo xwendinê sohbetê veke" },
            // the microphone, on the chat's and the board's page (MainForm.cs)
            ["askMic"] = new[] { "ماڵپەڕی ئینتیخاب دەیەوێت مایکرۆفۆنەکەت بەکاربهێنێت، بۆ نامەی دەنگی یان تۆمارکردنی دەنگی وانە. تا داخستنی بەرنامەکە ڕێگەی پێ بدرێت؟", "سایت انتخاب می‌خواهد از میکروفون استفاده کند، برای پیام صوتی یا ضبط صدای کلاس. تا بسته شدن برنامه اجازه می‌دهید؟", "يريد موقع انتخاب استخدام الميكروفون لرسالة صوتية أو لتسجيل صوت الدرس. هل تسمح بذلك حتى إغلاق البرنامج؟", "The Entekhab site wants to use your microphone, for a voice message or the voice of a recorded class. Allow it until you close the app?", "Malpera Entekhab dixwaze mîkrofona te bi kar bîne, ji bo peyama dengî an tomarkirina dengê dersê. Heta girtina bernameyê destûr didî?" },
            // the security window (SecurityForm.cs): its menu name and the questions Windows asks before a change; the rest is in security/words.js — Omid Dabbaghchi Mokri
            ["secMenu"] = new[] { "ئاسایشی ئەم کۆمپیوتەرە…", "امنیت این رایانه…", "أمان هذا الحاسوب…", "Security of this computer…", "Ewlehiya vê komputerê…" },
            ["secTitle"] = new[] { "ئینتیخاب — ئاسایشی کۆمپیوتەر", "انتخاب — امنیت رایانه", "انتخاب — أمان الحاسوب", "Entekhab — computer security", "Entekhab — ewlehiya komputerê" },
            ["net0"] = new[] { "تۆڕی کارگە", "شبکهٔ محل کار", "شبكة العمل", "work network", "tora kar" },
            ["net1"] = new[] { "تۆڕی تایبەت (ماڵ)", "شبکهٔ خصوصی (خانه)", "الشبكة الخاصة (المنزل)", "private network (home)", "tora taybet (mal)" },
            ["net2"] = new[] { "تۆڕی گشتی", "شبکهٔ عمومی", "الشبكة العامة", "public network", "tora giştî" },
            ["askFwOn"] = new[] { "فایەروۆڵی ویندۆز بۆ «{0}» چالاک بکرێت؟\n\nویندۆز ڕەزامەندیی بەڕێوەبەر دەخوازێت.", "فایروال ویندوز برای «{0}» روشن شود؟\n\nویندوز اجازهٔ مدیر سیستم را می‌پرسد.", "هل تريد تشغيل جدار حماية ويندوز لـ«{0}»؟\n\nسيطلب ويندوز إذن المسؤول.", "Turn the Windows Firewall on for the {0}?\n\nWindows will ask for the administrator's consent.", "Fîrewalla Windowsê ji bo {0} bê vekirin?\n\nWindows dê destûra rêveber bixwaze." },
            ["askDefs"] = new[] { "لیستی ڤایرۆسەکانی Defender بە دەسەڵاتی بەڕێوەبەر نوێ بکرێتەوە؟\n\nویندۆز ڕەزامەندیی بەڕێوەبەر دەخوازێت.", "فهرست ویروس‌های Defender با دسترسی مدیر سیستم به‌روز شود؟\n\nویندوز اجازهٔ مدیر سیستم را می‌پرسد.", "هل تريد تحديث قائمة فيروسات Defender بصلاحية المسؤول؟\n\nسيطلب ويندوز إذن المسؤول.", "Update Defender's virus list as administrator?\n\nWindows will ask for the administrator's consent.", "Lîsteya vîrusan a Defenderê wek rêveber bê nûkirin?\n\nWindows dê destûra rêveber bixwaze." },
            ["askCut"] = new[] { "ئینتەرنێتی «{0}» ببڕدرێت؟\n{1}\n\nویندۆز ڕەزامەندیی بەڕێوەبەر دەخوازێت. هەر کاتێک بتەوێت دەیگەڕێنیتەوە.", "اینترنت «{0}» قطع شود؟\n{1}\n\nویندوز اجازهٔ مدیر سیستم را می‌پرسد. هر وقت بخواهید برش می‌گردانید.", "هل تريد قطع الإنترنت عن «{0}»؟\n{1}\n\nسيطلب ويندوز إذن المسؤول، ويمكنك إعادته متى شئت.", "Cut the internet of “{0}”?\n{1}\n\nWindows will ask for the administrator's consent. You can give it back at any time.", "Înterneta “{0}” bê birîn?\n{1}\n\nWindows dê destûra rêveber bixwaze. Tu dikarî her gav vegerînî." },
            ["askCutWin"] = new[] { "«{0}» بەشێکە لە خودی ویندۆز. بڕینی ئینتەرنێتەکەی لەوانەیە نوێکردنەوە یان تۆڕ تێک بدات.\n{1}\n\nهەر ببڕدرێت؟", "«{0}» بخشی از خود ویندوز است. قطع اینترنتش ممکن است به‌روزرسانی یا شبکه را از کار بیندازد.\n{1}\n\nباز هم قطع شود؟", "«{0}» جزء من ويندوز نفسه. قد يعطّل قطع الإنترنت عنه التحديثات أو الشبكة.\n{1}\n\nهل تريد قطعه رغم ذلك؟", "“{0}” is part of Windows itself. Cutting its internet may break updates or the network.\n{1}\n\nCut it anyway?", "“{0}” beşek ji Windowsê ye. Birîna înterneta wê dikare nûkirin an torê xera bike.\n{1}\n\nDîsa jî bê birîn?" },
            ["askAllow"] = new[] { "ئینتەرنێتی «{0}» بگەڕێتەوە؟", "اینترنت «{0}» برگردد؟", "هل تريد إعادة الإنترنت إلى «{0}»؟", "Give “{0}” its internet back?", "Înterneta “{0}” vegere?" },
            ["askStartOff"] = new[] { "«{0}» چیتر لەگەڵ ویندۆزدا دەست پێ نەکات؟ خودی بەرنامەکە دەمێنێت و خۆت دەتوانیت بیکەیتەوە.", "«{0}» دیگر با ویندوز باز نشود؟ خود برنامه سر جایش می‌ماند و خودتان می‌توانید بازش کنید.", "هل تريد ألا يبدأ «{0}» مع ويندوز؟ يبقى البرنامج في مكانه ويمكنك فتحه بنفسك.", "Stop “{0}” from starting with Windows? The program stays, and you can open it yourself.", "“{0}” êdî bi Windowsê re dest pê neke? Bername dimîne û tu dikarî bi xwe vekî." },
            ["askStartOn"] = new[] { "«{0}» لەگەڵ ویندۆزدا دەست پێ بکات؟", "«{0}» با ویندوز باز شود؟", "هل تريد أن يبدأ «{0}» مع ويندوز؟", "Let “{0}” start with Windows?", "“{0}” bi Windowsê re dest pê bike?" },
            ["pickFolder"] = new[] { "ئەو بوخچەیە هەڵبژێرە کە Defender بیپشکنێت", "پوشه‌ای را که Defender بررسی کند انتخاب کنید", "اختر المجلد الذي سيفحصه Defender", "Choose the folder for Defender to scan", "Peldanka ku Defender bişopîne hilbijêre" },
            ["leftCut"] = new[] { "ئینتەرنێتی {0} بەرنامە هێشتا لە فایەروۆڵی ویندۆزدا بە دەستی ئینتیخاب بڕاوە. ئێستا بگەڕێتەوە؟", "اینترنت {0} برنامه هنوز با انتخاب در فایروال ویندوز قطع است. همین حالا برگردد؟", "ما زال الإنترنت مقطوعًا عن {0} برنامج عبر انتخاب في جدار حماية ويندوز. هل تريد إعادته الآن؟", "{0} programs still have their internet cut by Entekhab in the Windows Firewall. Give it back now?", "Înterneta {0} bernameyan hîn ji aliyê Entekhab ve di fîrewalla Windowsê de birî ye. Niha vegere?" },
            ["fwBlock"] = new[] { "بڕینی ئینتەرنێتی بەرنامەیەک…", "قطع اینترنت یک برنامه…", "قطع الإنترنت عن برنامج…", "Cut a program's internet…", "Înterneta bernameyekê bibire…" },
            ["fcPick"] = new[] { "هەڵبژاردنی فایل…", "انتخاب فایل…", "اختيار ملف…", "Choose a file…", "Pelekê hilbijêre…" },
            ["wv2"]         = new[] {
                "ئینتیخاب پێویستی بە Microsoft Edge WebView2 هەیە، کە لەسەر ئەم کۆمپیوتەرە نییە. ئێستا پەڕەی داگرتنی دەکرێتەوە؛ دوای دامەزراندن، ئینتیخاب دووبارە بکەرەوە.",
                "انتخاب به Microsoft Edge WebView2 نیاز دارد که روی این رایانه نصب نیست. صفحهٔ دریافت آن باز می‌شود؛ پس از نصب، انتخاب را دوباره باز کنید.",
                "يحتاج انتخاب إلى Microsoft Edge WebView2 غير المثبّت على هذا الحاسوب. ستُفتح صفحة تنزيله الآن؛ بعد التثبيت أعد فتح انتخاب.",
                "Entekhab needs Microsoft Edge WebView2, which is not installed on this computer. Its download page opens now; after installing it, open Entekhab again.",
                "Entekhab hewceyî Microsoft Edge WebView2 ye, ku li ser vê komputerê tune. Rûpela daxistina wê niha vedibe; piştî sazkirinê Entekhab dîsa veke." },
        };

        static int Index(string l) => l == "ckb" ? 0 : l == "ar" ? 2 : l == "en" ? 3 : l == "kmr" ? 4 : 1;

        public static string Get(string key) => T.TryGetValue(key, out var v) ? v[Index(Lang)] : key;   // every line has all five languages: checked by --sectest
        public static bool Whole => T.Values.All(v => v.Length == 5 && v.All(x => !string.IsNullOrWhiteSpace(x)));

        public static bool Rtl => Lang != "en" && Lang != "kmr";

        /// <summary>the site speaks 66 languages; the app's own few words are in five of them. Any other language the
        /// reader picked on the site gets the English words (left to right), never Persian by mistake.</summary>
        public static string Known(string l)
        {
            l = (l ?? "").Trim().ToLowerInvariant();
            if (l.Length == 0) return null;
            if (l.StartsWith("ckb")) return "ckb";
            if (l == "kmr" || l == "ku") return "kmr";
            if (l == "fa" || l.StartsWith("fa-")) return "fa";
            if (l == "ar" || l.StartsWith("ar-")) return "ar";
            return "en";
        }

        /// <summary>first run: the language Windows speaks, else Persian</summary>
        public static string FromWindows()
        {
            var n = CultureInfo.CurrentUICulture.Name.ToLowerInvariant();
            if (n.StartsWith("ckb") || n.StartsWith("ku-arab")) return "ckb";
            if (n.StartsWith("ku") || n.StartsWith("kmr")) return "kmr";
            if (n.StartsWith("ar")) return "ar";
            if (n.StartsWith("en")) return "en";
            return "fa";
        }
    }
}
