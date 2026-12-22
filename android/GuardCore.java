package net.entekhab.app;

/* Entekhab phone guard: the parts that need no Android (fingerprints, file types, the server's answer, texts).
   Author: Omid Dabbaghchi Mokri.
   Only SHA-256 fingerprints leave the phone; files and apps are never uploaded. */

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

final class GuardCore {
    private GuardCore() { }

    static final String API = "https://guard.77-216-236-152.sslip.io/guard/hashes";
    static final long MAX_FILE = 150L * 1024 * 1024;

    /** file types worth a look: installers, programs, scripts and office files that can carry macros */
    private static final String[] RISKY = { "apk", "apks", "xapk", "apkm", "dex", "jar", "exe", "msi", "scr", "com", "bat", "cmd",
            "ps1", "vbs", "vbe", "js", "jse", "wsf", "hta", "lnk", "dll", "sh", "elf", "bin", "docm", "xlsm", "pptm", "doc", "xls",
            "rtf", "pdf", "zip", "rar", "7z", "iso" };

    static boolean risky(String name) {
        int d = name.lastIndexOf('.');
        if (d < 0 || d == name.length() - 1) return false;
        String ext = name.substring(d + 1).toLowerCase(Locale.ROOT);
        for (String r : RISKY) if (r.equals(ext)) return true;
        return false;
    }

    /** folders that are never walked: other apps' private data, caches and thumbnails */
    static boolean skipDir(String name) {
        return name.startsWith(".") || name.equals("Android") || name.equals("LOST.DIR") || name.equalsIgnoreCase("thumbnails");
    }

    static String sha256(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        InputStream in = new FileInputStream(f);
        try {
            byte[] b = new byte[64 * 1024];
            int n;
            while ((n = in.read(b)) > 0) md.update(b, 0, n);
        } finally {
            in.close();
        }
        return hex(md.digest());
    }

    static String sha256(byte[] data) throws Exception {
        return hex(MessageDigest.getInstance("SHA-256").digest(data));
    }

    static String hex(byte[] d) {
        StringBuilder sb = new StringBuilder(d.length * 2);
        for (byte x : d) sb.append(String.format(Locale.ROOT, "%02x", x & 0xff));
        return sb.toString();
    }

    /** a local hint, never a verdict on its own: an app installed from outside a store that can read the screen
        (accessibility), draw over other apps and read text messages behaves like the banking trojans of the region */
    static int heuristic(boolean sideloaded, boolean accessibility, boolean overlay, boolean sms, boolean deviceAdmin) {
        if (!sideloaded) return 0;
        int n = (accessibility ? 1 : 0) + (overlay ? 1 : 0) + (sms ? 1 : 0) + (deviceAdmin ? 1 : 0);
        return accessibility && n >= 3 ? 2 : (accessibility && sms) || (deviceAdmin && sms) ? 1 : 0;
    }

    /** level for the list: 3 harmful, 2 suspicious, 1 a warning from the phone's own check, 0 clean or not known */
    static int level(String v, int heur) {
        if ("bad".equals(v)) return 3;
        if ("sus".equals(v)) return 2;
        return heur > 0 ? 1 : 0;
    }

    // ───────────────────────────────────────── texts (fa · ckb · en)
    private static final Map<String, String[]> T = new HashMap<String, String[]>();
    private static void t(String k, String fa, String ckb, String en) { T.put(k, new String[] { fa, ckb, en }); }
    static {
        t("title", "محافظ گوشی انتخاب", "پارێزەری مۆبایلی ئینتیخاب", "Entekhab phone guard");
        t("intro", "برنامه‌های نصب‌شده و فایل‌های گوشی را حتی وقتی اپ بسته است بررسی می‌کند و برنامهٔ تازه‌نصب‌شده را در بررسی بعدی (حداکثر ۱۵ دقیقه) می‌بیند. فقط اثر انگشت (هش) فایل‌ها با فهرست بدافزارهای MalwareBazaar و VirusTotal مقایسه می‌شود؛ خود فایل و برنامه هیچ‌وقت از گوشی بیرون نمی‌رود.",
                "بەرنامە دامەزراوەکان و فایلەکانی مۆبایل دەپشکنێت تەنانەت کاتێک ئەپەکە داخراوە، و بەرنامەی تازە دامەزراو لە پشکنینی داهاتوودا (زۆرترین ١٥ خولەک) دەبینێت. تەنها پەنجەمۆری (هاش) فایلەکان لەگەڵ لیستی نەرمەواڵە زیانبەخشەکانی MalwareBazaar و VirusTotal بەراورد دەکرێت؛ خودی فایل و بەرنامە هەرگیز لە مۆبایلەکە ناچێتە دەرەوە.",
                "Checks the apps and files on this phone even when the app is closed, and sees a newly installed app at the next check (within 15 minutes). Only fingerprints (hashes) are compared with the MalwareBazaar and VirusTotal malware lists; your files and apps never leave the phone.");
        t("on", "محافظ روشن است", "پارێزەر چالاکە", "Guard is on");
        t("off", "محافظ خاموش است", "پارێزەر ناچالاکە", "Guard is off");
        t("turn_on", "روشن کردن محافظ", "چالاککردنی پارێزەر", "Turn the guard on");
        t("turn_off", "خاموش کردن محافظ", "ناچالاککردنی پارێزەر", "Turn the guard off");
        t("scan", "بررسی همین حالا", "ئێستا بپشکنە", "Check now");
        t("files_perm", "اجازهٔ بررسی فایل‌ها", "ڕێگەدان بە پشکنینی فایلەکان", "Allow checking files");
        t("files_why", "برای بررسی فایل‌های دانلودشده، تلگرام و واتساپ، اندروید اجازهٔ «دسترسی به همهٔ فایل‌ها» می‌خواهد. فایل‌ها فقط روی گوشی خوانده می‌شوند.",
                "بۆ پشکنینی فایلە داگیراوەکان، تێلێگرام و واتسئەپ، ئەندرۆید ڕێگەی «دەستگەیشتن بە هەموو فایلەکان» دەخوازێت. فایلەکان تەنها لەسەر مۆبایلەکە دەخوێندرێنەوە.",
                "To check downloads, Telegram and WhatsApp files, Android asks for \"All files access\". Files are only read on the phone.");
        t("notif_perm", "اجازهٔ اعلان", "ڕێگەدان بە ئاگادارکردنەوە", "Allow notifications");
        t("last", "آخرین بررسی", "دوایین پشکنین", "Last check");
        t("never", "هنوز بررسی نشده", "هێشتا نەپشکنراوە", "Not checked yet");
        t("apps", "برنامه", "بەرنامە", "apps");
        t("files", "فایل", "فایل", "files");
        t("waiting", "در صف بررسی VirusTotal", "لە ڕیزی پشکنینی VirusTotal", "waiting for VirusTotal");
        t("clean", "چیز خطرناکی پیدا نشد.", "هیچ شتێکی مەترسیدار نەدۆزرایەوە.", "Nothing harmful found.");
        t("found", "موارد پیداشده", "ئەوەی دۆزرایەوە", "Found");
        t("lv3", "خطرناک", "مەترسیدار", "Harmful");
        t("lv2", "مشکوک", "گوماناوی", "Suspicious");
        t("lv1", "هشدار: رفتار شبیه بدافزارهای بانکی (برنامهٔ بیرون از فروشگاه با دسترسی به صفحه و پیامک)",
                "ئاگاداری: هەڵسوکەوتی وەک نەرمەواڵەی بانکی (بەرنامەی دەرەوەی فرۆشگا بە دەستگەیشتن بە شاشە و نامە)",
                "Warning: behaves like banking malware (installed outside a store, can read the screen and text messages)");
        t("engines", "آنتی‌ویروس", "دژەڤایرۆس", "antivirus engines");
        t("uninstall", "حذف برنامه", "سڕینەوەی بەرنامە", "Uninstall");
        t("details", "تنظیمات برنامه", "ڕێکخستنی بەرنامە", "App settings");
        t("delete", "حذف فایل", "سڕینەوەی فایل", "Delete file");
        t("delete_q", "این فایل برای همیشه حذف شود؟", "ئەم فایلە بۆ هەمیشە بسڕدرێتەوە؟", "Delete this file for good?");
        t("yes", "بله، حذف کن", "بەڵێ، بیسڕەوە", "Yes, delete");
        t("no", "نه", "نەخێر", "No");
        t("deleted", "فایل حذف شد", "فایلەکە سڕایەوە", "File deleted");
        t("scanning", "در حال بررسی…", "پشکنین…", "Checking…");
        t("n_title", "انتخاب: برنامه یا فایل خطرناک پیدا شد", "ئینتیخاب: بەرنامە یان فایلی مەترسیدار دۆزرایەوە", "Entekhab: a harmful app or file was found");
        t("n_body", "برای دیدن و حذف آن بزنید.", "بۆ بینین و سڕینەوەی لێی بدە.", "Tap to see and remove it.");
        t("ch", "محافظ گوشی", "پارێزەری مۆبایل", "Phone guard");
        t("sources", "منبع: MalwareBazaar (abuse.ch) و VirusTotal", "سەرچاوە: MalwareBazaar (abuse.ch) و VirusTotal", "Sources: MalwareBazaar (abuse.ch) and VirusTotal");
        t("no_net", "اینترنت در دسترس نبود؛ بررسی بعدی دوباره امتحان می‌کند.", "ئینتەرنێت نەبوو؛ پشکنینی داهاتوو دووبارە هەوڵ دەداتەوە.", "No internet; the next check will try again.");
        // 1.3.0: the screen says plainly what is checked and how (owner 2026-12-22: «اصلا معلوم نیست چطوری میخواد اسکن کنه»)
        // Omid Dabbaghchi Mokri
        t("start", "روشن کردن و بررسی همین حالا", "چالاککردن و ئێستا پشکنین", "Turn on and check now");
        t("busy_t", "در حال بررسی برنامه‌ها و فایل‌ها… چند دقیقه طول می‌کشد و می‌توانید اپ را ببندید؛ نتیجه همین‌جا می‌آید.",
                "بەرنامە و فایلەکان دەپشکنرێن… چەند خولەکێک دەخایەنێت و دەتوانیت ئەپەکە دابخەیت؛ ئەنجامەکە لێرە دێت.",
                "Checking apps and files… it takes a few minutes and you can close the app; the result appears here.");
        t("res_clean", "✓ %1$d برنامه و %2$d فایل بررسی شد؛ چیز خطرناکی پیدا نشد.", "✓ %1$d بەرنامە و %2$d فایل پشکنران؛ هیچ شتێکی مەترسیدار نەدۆزرایەوە.",
                "✓ %1$d apps and %2$d files checked; nothing harmful found.");
        t("res_found", "⚠ %1$d مورد پیدا شد؛ پایین‌تر ببینید و حذف کنید.", "⚠ %1$d شت دۆزرایەوە؛ لە خوارەوە ببینە و بیسڕەوە.", "⚠ %1$d found; see them below and remove them.");
        t("no_files", "فایل‌ها هنوز بررسی نمی‌شوند، چون اجازهٔ فایل داده نشده. فعلاً فقط برنامه‌ها بررسی می‌شوند.",
                "فایلەکان هێشتا ناپشکنرێن، چونکە ڕێگەی فایل نەدراوە. ئێستا تەنها بەرنامەکان دەپشکنرێن.",
                "Files are not checked yet because file access is not allowed. For now only apps are checked.");
        t("how_t", "چه چیزی و چطور بررسی می‌شود؟", "چی و چۆن دەپشکنرێت؟", "What is checked, and how?");
        t("how1", "۱. همهٔ برنامه‌های نصب‌شده روی گوشی.", "١. هەموو ئەو بەرنامانەی لەسەر مۆبایلەکە دامەزراون.", "1. Every app installed on the phone.");
        t("how2", "۲. فایل‌های خطرناک در حافظهٔ گوشی، دانلودها، تلگرام و واتساپ: فایل نصبی (APK)، برنامه و اسکریپت، فایل آفیس، PDF و فایل فشرده.",
                "٢. فایلە مەترسیدارەکان لە بیرگەی مۆبایل، داگیراوەکان، تێلێگرام و واتسئەپ: فایلی دامەزراندن (APK)، بەرنامە و سکریپت، فایلی ئۆفیس، PDF و فایلی پەستێنراو.",
                "2. Risky files in the phone's storage, downloads, Telegram and WhatsApp: installers (APK), programs and scripts, office files, PDFs and archives.");
        t("how3", "۳. از هر کدام یک «اثر انگشت» (SHA-256) ساخته و با فهرست بدافزارهای شناخته‌شدهٔ MalwareBazaar و VirusTotal (بیش از ۷۰ آنتی‌ویروس) مقایسه می‌شود. خود برنامه‌ها و فایل‌ها هیچ‌وقت از گوشی بیرون نمی‌روند.",
                "٣. لە هەر یەکێکیان «پەنجەمۆرێک» (SHA-256) دروست دەکرێت و لەگەڵ لیستی نەرمەواڵە ناسراوەکانی MalwareBazaar و VirusTotal (زیاتر لە ٧٠ دژەڤایرۆس) بەراورد دەکرێت. خودی بەرنامە و فایلەکان هەرگیز لە مۆبایلەکە ناچنە دەرەوە.",
                "3. A fingerprint (SHA-256) of each is compared with the known-malware lists of MalwareBazaar and VirusTotal (70+ antivirus engines). The apps and files themselves never leave the phone.");
        t("how4", "۴. برنامه‌ای که از بیرون فروشگاه نصب شده و به صفحه، پیامک و نمایش روی برنامه‌های دیگر دسترسی دارد، هشدار می‌گیرد.",
                "٤. ئەو بەرنامەیەی لە دەرەوەی فرۆشگا دامەزراوە و دەستی بە شاشە، نامە و پیشاندان لەسەر بەرنامەکانی تر هەیە، ئاگاداری وەردەگرێت.",
                "4. An app installed outside a store that can read the screen, text messages and draw over other apps gets a warning.");
        t("how5", "۵. وقتی محافظ روشن است، هر ۱۵ دقیقه خودکار تکرار می‌شود، حتی وقتی اپ بسته است، و اگر چیزی پیدا شود اعلان می‌آید.",
                "٥. کاتێک پارێزەر چالاکە، هەموو ١٥ خولەک خۆکارانە دووبارە دەبێتەوە، تەنانەت کاتێک ئەپەکە داخراوە، و ئەگەر شتێک بدۆزرێتەوە ئاگادارکردنەوە دێت.",
                "5. While the guard is on it repeats every 15 minutes by itself, even with the app closed, and you get a notification if something is found.");
        // firewall (FwActivity, FwVpn) — Omid Dabbaghchi Mokri
        t("fw_title", "فایروال برنامه‌ها", "فایەروۆڵی بەرنامەکان", "App firewall");
        t("fw_intro", "اینترنت هر برنامه‌ای را که انتخاب کنید قطع می‌کند، بدون روت. اندروید این کار را با یک VPN محلی روی خود گوشی انجام می‌دهد: فقط برنامه‌های قطع‌شده به آن وصل می‌شوند و بستهٔ آن‌ها جایی فرستاده نمی‌شود؛ ترافیک بقیهٔ برنامه‌ها از این اپ نمی‌گذرد و چیزی ثبت نمی‌شود.",
                "ئینتەرنێتی هەر بەرنامەیەک کە هەڵیبژێریت دەبڕێت، بێ ڕووت. ئەندرۆید ئەمە بە VPNێکی ناوخۆیی لەسەر خودی مۆبایلەکە دەکات: تەنها بەرنامە بڕاوەکان پێیەوە دەبەسترێن و پاکێتەکانیان بۆ هیچ شوێنێک نانێردرێن؛ هاتوچۆی بەرنامەکانی تر بەم ئەپەدا تێناپەڕێت و هیچ شتێک تۆمار ناکرێت.",
                "Cuts the internet of any app you choose, without root. Android does this with a local VPN on the phone itself: only the cut apps are routed into it and their packets go nowhere; other apps' traffic never passes through this app and nothing is logged.");
        t("fw_on", "فایروال روشن است", "فایەروۆڵ چالاکە", "Firewall is on");
        t("fw_on_none", "فایروال روشن است؛ هنوز برنامه‌ای قطع نشده", "فایەروۆڵ چالاکە؛ هێشتا هیچ بەرنامەیەک نەبڕاوە", "Firewall is on; no app is cut yet");
        t("fw_off", "فایروال خاموش است", "فایەروۆڵ ناچالاکە", "Firewall is off");
        t("fw_revoked", "فایروال خاموش شد (از تنظیمات اندروید یا با روشن شدن VPN دیگری)", "فایەروۆڵ ناچالاک بوو (لە ڕێکخستنەکانی ئەندرۆیدەوە یان بە چالاکبوونی VPNێکی تر)", "The firewall was turned off (in Android's settings, or another VPN started)");
        t("fw_turn_on", "روشن کردن فایروال", "چالاککردنی فایەروۆڵ", "Turn the firewall on");
        t("fw_turn_off", "خاموش کردن فایروال", "ناچالاککردنی فایەروۆڵ", "Turn the firewall off");
        t("fw_blocked_n", "برنامه قطع است", "بەرنامە بڕاوە", "apps cut");
        t("fw_vpn_note", "اندروید فقط یک VPN را هم‌زمان روشن نگه می‌دارد: اگر فیلترشکن یا VPN دیگری روشن است، روشن کردن فایروال آن را قطع می‌کند.",
                "ئەندرۆید تەنها یەک VPN لە یەک کاتدا چالاک دەهێڵێتەوە: ئەگەر فلتەرشکێن یان VPNێکی تر چالاکە، چالاککردنی فایەروۆڵ ئەوە دەبڕێت.",
                "Android keeps only one VPN on at a time: if a filter-breaker or another VPN is on, turning the firewall on stops it.");
        t("fw_search", "جستجوی برنامه", "گەڕان بۆ بەرنامە", "Search apps");
        t("fw_system", "برنامه‌های سیستمی را هم نشان بده", "بەرنامەکانی سیستەمیش پیشان بدە", "Show system apps too");
        t("fw_cut", "اینترنت قطع", "ئینتەرنێت بڕاوە", "Internet cut");
        t("fw_free", "اینترنت آزاد", "ئینتەرنێت ئازاد", "Internet allowed");
        t("fw_open", "فایروال برنامه‌ها (قطع اینترنت هر برنامه)", "فایەروۆڵی بەرنامەکان (بڕینی ئینتەرنێتی هەر بەرنامەیەک)", "App firewall (cut any app's internet)");
    }

    static String s(String key, String lang) {
        String[] v = T.get(key);
        if (v == null) return key;
        return "ckb".equals(lang) || "kmr".equals(lang) ? v[1] : "en".equals(lang) ? v[2] : "ar".equals(lang) ? v[2] : v[0];
    }

    static boolean rtl(String lang) { return !"en".equals(lang); }

    // ───────────────────────────────────────── the server's answer, without a JSON library (testable on any JVM)
    /** request body for up to 100 fingerprints */
    static String body(java.util.List<String> hashes) {
        StringBuilder sb = new StringBuilder("{\"h\":[");
        for (int i = 0; i < hashes.size(); i++) {
            if (i > 0) sb.append(',');
            sb.append("{\"s\":\"").append(hashes.get(i)).append("\"}");
        }
        return sb.append("]}").toString();
    }
}
