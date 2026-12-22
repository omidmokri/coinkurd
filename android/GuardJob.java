package net.entekhab.app;

/* Entekhab phone guard: the background check (JobScheduler: runs every 15 minutes even when the app is closed,
   and again after a restart of the phone). Author: Omid Dabbaghchi Mokri.
   Each run: (1) installed apps that are new or updated since the last run are fingerprinted (SHA-256 of their APK);
   (2) once a day, while the battery is not low, files of risky types in shared storage are fingerprinted, unchanged
   files are skipped; (3) fingerprints still without an answer are sent to entekhab's checker, which looks them up in
   MalwareBazaar's list and VirusTotal; (4) anything new that is harmful raises one notification.
   Only fingerprints leave the phone. System apps are not checked. */

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Environment;

import org.json.JSONObject;

import java.io.File;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

public class GuardJob extends JobService {
    static final int JOB_PERIODIC = 7101, JOB_NOW = 7102;
    static final String PREFS = "guard";
    private Thread worker;

    // ───────────────────────────────────────── scheduling
    static void schedule(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        JobInfo.Builder b = new JobInfo.Builder(JOB_PERIODIC, new ComponentName(c, GuardJob.class))
                .setPeriodic(15 * 60 * 1000L)
                .setPersisted(true);
        js.schedule(b.build());
    }

    static void runNow(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        JobInfo.Builder b = new JobInfo.Builder(JOB_NOW, new ComponentName(c, GuardJob.class))
                .setOverrideDeadline(1000);
        js.schedule(b.build());
    }

    static void cancel(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        js.cancel(JOB_PERIODIC);
        js.cancel(JOB_NOW);
    }

    static boolean enabled(Context c) { return c.getSharedPreferences(PREFS, 0).getBoolean("on", false); }

    static boolean filesAllowed(Context c) {
        if (Build.VERSION.SDK_INT >= 30) {
            try { return (Boolean) Environment.class.getMethod("isExternalStorageManager").invoke(null); }
            catch (Exception e) { return false; }
        }
        if (Build.VERSION.SDK_INT >= 23) return c.checkSelfPermission("android.permission.READ_EXTERNAL_STORAGE") == PackageManager.PERMISSION_GRANTED;
        return true;
    }

    // ───────────────────────────────────────── JobService
    @Override
    public boolean onStartJob(final JobParameters p) {
        if (!enabled(this)) { cancel(this); return false; }
        worker = new Thread(new Runnable() {
            @Override public void run() {
                try { scan(GuardJob.this, false); } catch (Throwable ignored) { }
                jobFinished(p, false);
            }
        }, "entekhab-guard");
        worker.setPriority(Thread.MIN_PRIORITY);
        worker.start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        if (worker != null) worker.interrupt();
        return true;
    }

    // ───────────────────────────────────────── the check itself
    static synchronized void scan(Context c, boolean full) throws Exception {
        SharedPreferences sp = c.getSharedPreferences(PREFS, 0);
        JSONObject apps = obj(sp.getString("apps", "{}")), files = obj(sp.getString("files", "{}"));
        sp.edit().putBoolean("busy", true).apply();
        try {
            scanApps(c, apps);
            long lastFiles = sp.getLong("filesAt", 0);
            if (filesAllowed(c) && (full || System.currentTimeMillis() - lastFiles > 24 * 3600e3) && (full || !batteryLow(c))) {
                scanFiles(Environment.getExternalStorageDirectory(), files, 0, new int[] { 0 });
                sp.edit().putLong("filesAt", System.currentTimeMillis()).apply();
            }
            boolean net = lookup(apps) & lookup(files);
            int before = sp.getInt("alerted", 0), now = count(apps, 2) + count(files, 2);
            sp.edit().putString("apps", apps.toString()).putString("files", files.toString())
                    .putLong("at", System.currentTimeMillis()).putBoolean("net", net).putString("err", net ? "" : lastError).putInt("alerted", now).apply();
            if (now > before) notifyFound(c, sp.getString("lang", "fa"));
        } finally {
            sp.edit().putBoolean("busy", false).apply();
        }
    }

    private static void scanApps(Context c, JSONObject apps) throws Exception {
        PackageManager pm = c.getPackageManager();
        List<PackageInfo> list = pm.getInstalledPackages(PackageManager.GET_PERMISSIONS | PackageManager.GET_SERVICES | PackageManager.GET_RECEIVERS);
        java.util.HashSet<String> seen = new java.util.HashSet<String>();
        for (PackageInfo pi : list) {
            ApplicationInfo ai = pi.applicationInfo;
            if (ai == null || (ai.flags & ApplicationInfo.FLAG_SYSTEM) != 0 || pi.packageName.equals(c.getPackageName())) continue;
            seen.add(pi.packageName);
            JSONObject o = apps.optJSONObject(pi.packageName);
            if (o != null && o.optLong("upd") == pi.lastUpdateTime) continue;   // unchanged since the last run
            if (Thread.currentThread().isInterrupted()) return;
            o = new JSONObject();
            o.put("upd", pi.lastUpdateTime);
            o.put("name", String.valueOf(pm.getApplicationLabel(ai)));
            try { o.put("sha", GuardCore.sha256(new File(ai.sourceDir))); } catch (Exception e) { continue; }
            String inst = null;
            try { inst = pm.getInstallerPackageName(pi.packageName); } catch (Exception ignored) { }
            boolean sideloaded = inst == null || !(inst.equals("com.android.vending") || inst.equals("com.huawei.appmarket")
                    || inst.equals("com.sec.android.app.samsungapps") || inst.equals("com.xiaomi.market") || inst.equals("com.amazon.venezia"));
            boolean acc = false, admin = false, sms = false, overlay = false;
            if (pi.services != null) for (ServiceInfo si : pi.services) if ("android.permission.BIND_ACCESSIBILITY_SERVICE".equals(si.permission)) acc = true;
            if (pi.receivers != null) for (android.content.pm.ActivityInfo ri : pi.receivers) if ("android.permission.BIND_DEVICE_ADMIN".equals(ri.permission)) admin = true;
            if (pi.requestedPermissions != null) for (String perm : pi.requestedPermissions) {
                if ("android.permission.READ_SMS".equals(perm) || "android.permission.RECEIVE_SMS".equals(perm)) sms = true;
                if ("android.permission.SYSTEM_ALERT_WINDOW".equals(perm)) overlay = true;
            }
            o.put("heur", GuardCore.heuristic(sideloaded, acc, overlay, sms, admin));
            o.put("v", "new");
            apps.put(pi.packageName, o);
        }
        for (Iterator<String> it = apps.keys(); it.hasNext(); ) if (!seen.contains(it.next())) it.remove();   // uninstalled
    }

    private static void scanFiles(File dir, JSONObject files, int depth, int[] budget) throws Exception {
        if (depth > 8 || budget[0] > 60000 || dir == null) return;
        File[] list = dir.listFiles();
        if (list == null) return;
        for (File f : list) {
            if (Thread.currentThread().isInterrupted()) return;
            budget[0]++;
            String n = f.getName();
            if (f.isDirectory()) { if (!GuardCore.skipDir(n)) scanFiles(f, files, depth + 1, budget); continue; }
            if (!GuardCore.risky(n) || f.length() <= 0 || f.length() > GuardCore.MAX_FILE) continue;
            String key = f.getAbsolutePath();
            JSONObject o = files.optJSONObject(key);
            if (o != null && o.optLong("size") == f.length() && o.optLong("mt") == f.lastModified()) { o.put("seen", true); continue; }
            o = new JSONObject();
            o.put("size", f.length());
            o.put("mt", f.lastModified());
            o.put("name", n);
            try { o.put("sha", GuardCore.sha256(f)); } catch (Exception e) { continue; }
            o.put("v", "new");
            o.put("seen", true);
            files.put(key, o);
        }
        if (depth == 0) {                       // forget files that are gone
            for (Iterator<String> it = files.keys(); it.hasNext(); ) {
                String k = it.next();
                JSONObject o = files.optJSONObject(k);
                if (o == null || !o.optBoolean("seen") || !new File(k).exists()) it.remove(); else o.remove("seen");
            }
        }
    }

    /** asks the checker about every fingerprint that has no final answer yet; false when the network failed */
    private static boolean lookup(JSONObject items) {
        ArrayList<String> keys = new ArrayList<String>(), hs = new ArrayList<String>();
        for (Iterator<String> it = items.keys(); it.hasNext(); ) {
            String k = it.next();
            JSONObject o = items.optJSONObject(k);
            if (o == null) continue;
            String v = o.optString("v");
            long at = o.optLong("vat");
            boolean stale = ("unknown".equals(v) && System.currentTimeMillis() - at > 3 * 86400e3)
                    || ("ok".equals(v) && System.currentTimeMillis() - at > 30 * 86400e3);
            if ("new".equals(v) || "pending".equals(v) || "nocheck".equals(v) || stale) { keys.add(k); hs.add(o.optString("sha")); }
        }
        boolean ok = true;
        for (int i = 0; i < hs.size(); i += 100) {
            List<String> part = hs.subList(i, Math.min(hs.size(), i + 100));
            JSONObject r = post(GuardCore.body(part));
            if (r == null) { ok = false; break; }
            JSONObject res = r.optJSONObject("r");
            if (res == null) continue;
            for (int j = i; j < Math.min(hs.size(), i + 100); j++) {
                JSONObject a = res.optJSONObject(hs.get(j));
                JSONObject o = items.optJSONObject(keys.get(j));
                if (a == null || o == null) continue;
                try {
                    o.put("v", a.optString("v", "pending"));
                    o.put("n", a.optInt("n"));
                    o.put("src", a.optString("src"));
                    o.put("vat", System.currentTimeMillis());
                } catch (Exception ignored) { }
            }
        }
        return ok;
    }

    private static JSONObject post(String body) {
        HttpURLConnection h = null;
        try {
            h = (HttpURLConnection) new URL(GuardCore.API).openConnection();
            if (h instanceof javax.net.ssl.HttpsURLConnection) {
                javax.net.ssl.SSLSocketFactory f = tls();
                if (f != null) ((javax.net.ssl.HttpsURLConnection) h).setSSLSocketFactory(f);
            }
            h.setConnectTimeout(15000);
            h.setReadTimeout(20000);
            h.setRequestMethod("POST");
            h.setDoOutput(true);
            h.setRequestProperty("content-type", "application/json");
            byte[] b = body.getBytes("UTF-8");
            OutputStream out = h.getOutputStream();
            out.write(b);
            out.close();
            if (h.getResponseCode() != 200) return null;
            InputStream in = h.getInputStream();
            java.io.ByteArrayOutputStream buf = new java.io.ByteArrayOutputStream();
            byte[] x = new byte[8192];
            int n;
            while ((n = in.read(x)) > 0 && buf.size() < 2_000_000) buf.write(x, 0, n);
            in.close();
            return new JSONObject(buf.toString("UTF-8"));
        } catch (Exception e) {
            lastError = e.getClass().getSimpleName();
            return null;
        } finally {
            if (h != null) h.disconnect();
        }
    }

    static volatile String lastError = "";

    /* Phones older than Android 7.1.1 do not know the Let's Encrypt root that the checker's certificate chains to. The
       phone's own roots are always tried first; only if they fail are the two Let's Encrypt roots (ISRG Root X1, X2,
       public certificates) tried as well. Host name checking stays Android's own. */
    private static javax.net.ssl.SSLSocketFactory tlsF;
    private static synchronized javax.net.ssl.SSLSocketFactory tls() {
        if (tlsF != null) return tlsF;
        try {
            javax.net.ssl.TrustManagerFactory sys = javax.net.ssl.TrustManagerFactory.getInstance(javax.net.ssl.TrustManagerFactory.getDefaultAlgorithm());
            sys.init((java.security.KeyStore) null);
            java.security.KeyStore ks = java.security.KeyStore.getInstance(java.security.KeyStore.getDefaultType());
            ks.load(null, null);
            java.security.cert.CertificateFactory cf = java.security.cert.CertificateFactory.getInstance("X.509");
            ks.setCertificateEntry("isrg-x1", cf.generateCertificate(new java.io.ByteArrayInputStream(ISRG_X1.getBytes("US-ASCII"))));
            ks.setCertificateEntry("isrg-x2", cf.generateCertificate(new java.io.ByteArrayInputStream(ISRG_X2.getBytes("US-ASCII"))));
            javax.net.ssl.TrustManagerFactory extra = javax.net.ssl.TrustManagerFactory.getInstance(javax.net.ssl.TrustManagerFactory.getDefaultAlgorithm());
            extra.init(ks);
            final javax.net.ssl.X509TrustManager a = x509(sys), b = x509(extra);
            javax.net.ssl.X509TrustManager both = new javax.net.ssl.X509TrustManager() {
                @Override public void checkClientTrusted(java.security.cert.X509Certificate[] c, String t) throws java.security.cert.CertificateException { a.checkClientTrusted(c, t); }
                @Override public void checkServerTrusted(java.security.cert.X509Certificate[] c, String t) throws java.security.cert.CertificateException {
                    try { a.checkServerTrusted(c, t); } catch (java.security.cert.CertificateException e) { b.checkServerTrusted(c, t); }
                }
                @Override public java.security.cert.X509Certificate[] getAcceptedIssuers() { return a.getAcceptedIssuers(); }
            };
            javax.net.ssl.SSLContext ctx = javax.net.ssl.SSLContext.getInstance("TLS");
            ctx.init(null, new javax.net.ssl.TrustManager[] { both }, null);
            tlsF = ctx.getSocketFactory();
        } catch (Exception e) {
            tlsF = null;
        }
        return tlsF;
    }

    private static javax.net.ssl.X509TrustManager x509(javax.net.ssl.TrustManagerFactory f) {
        for (javax.net.ssl.TrustManager t : f.getTrustManagers()) if (t instanceof javax.net.ssl.X509TrustManager) return (javax.net.ssl.X509TrustManager) t;
        throw new IllegalStateException("no X509TrustManager");
    }

    private static final String ISRG_X1 =
            "-----BEGIN CERTIFICATE-----\n" +
            "MIIFazCCA1OgAwIBAgIRAIIQz7DSQONZRGPgu2OCiwAwDQYJKoZIhvcNAQELBQAw\n" +
            "TzELMAkGA1UEBhMCVVMxKTAnBgNVBAoTIEludGVybmV0IFNlY3VyaXR5IFJlc2Vh\n" +
            "cmNoIEdyb3VwMRUwEwYDVQQDEwxJU1JHIFJvb3QgWDEwHhcNMTUwNjA0MTEwNDM4\n" +
            "WhcNMzUwNjA0MTEwNDM4WjBPMQswCQYDVQQGEwJVUzEpMCcGA1UEChMgSW50ZXJu\n" +
            "ZXQgU2VjdXJpdHkgUmVzZWFyY2ggR3JvdXAxFTATBgNVBAMTDElTUkcgUm9vdCBY\n" +
            "MTCCAiIwDQYJKoZIhvcNAQEBBQADggIPADCCAgoCggIBAK3oJHP0FDfzm54rVygc\n" +
            "h77ct984kIxuPOZXoHj3dcKi/vVqbvYATyjb3miGbESTtrFj/RQSa78f0uoxmyF+\n" +
            "0TM8ukj13Xnfs7j/EvEhmkvBioZxaUpmZmyPfjxwv60pIgbz5MDmgK7iS4+3mX6U\n" +
            "A5/TR5d8mUgjU+g4rk8Kb4Mu0UlXjIB0ttov0DiNewNwIRt18jA8+o+u3dpjq+sW\n" +
            "T8KOEUt+zwvo/7V3LvSye0rgTBIlDHCNAymg4VMk7BPZ7hm/ELNKjD+Jo2FR3qyH\n" +
            "B5T0Y3HsLuJvW5iB4YlcNHlsdu87kGJ55tukmi8mxdAQ4Q7e2RCOFvu396j3x+UC\n" +
            "B5iPNgiV5+I3lg02dZ77DnKxHZu8A/lJBdiB3QW0KtZB6awBdpUKD9jf1b0SHzUv\n" +
            "KBds0pjBqAlkd25HN7rOrFleaJ1/ctaJxQZBKT5ZPt0m9STJEadao0xAH0ahmbWn\n" +
            "OlFuhjuefXKnEgV4We0+UXgVCwOPjdAvBbI+e0ocS3MFEvzG6uBQE3xDk3SzynTn\n" +
            "jh8BCNAw1FtxNrQHusEwMFxIt4I7mKZ9YIqioymCzLq9gwQbooMDQaHWBfEbwrbw\n" +
            "qHyGO0aoSCqI3Haadr8faqU9GY/rOPNk3sgrDQoo//fb4hVC1CLQJ13hef4Y53CI\n" +
            "rU7m2Ys6xt0nUW7/vGT1M0NPAgMBAAGjQjBAMA4GA1UdDwEB/wQEAwIBBjAPBgNV\n" +
            "HRMBAf8EBTADAQH/MB0GA1UdDgQWBBR5tFnme7bl5AFzgAiIyBpY9umbbjANBgkq\n" +
            "hkiG9w0BAQsFAAOCAgEAVR9YqbyyqFDQDLHYGmkgJykIrGF1XIpu+ILlaS/V9lZL\n" +
            "ubhzEFnTIZd+50xx+7LSYK05qAvqFyFWhfFQDlnrzuBZ6brJFe+GnY+EgPbk6ZGQ\n" +
            "3BebYhtF8GaV0nxvwuo77x/Py9auJ/GpsMiu/X1+mvoiBOv/2X/qkSsisRcOj/KK\n" +
            "NFtY2PwByVS5uCbMiogziUwthDyC3+6WVwW6LLv3xLfHTjuCvjHIInNzktHCgKQ5\n" +
            "ORAzI4JMPJ+GslWYHb4phowim57iaztXOoJwTdwJx4nLCgdNbOhdjsnvzqvHu7Ur\n" +
            "TkXWStAmzOVyyghqpZXjFaH3pO3JLF+l+/+sKAIuvtd7u+Nxe5AW0wdeRlN8NwdC\n" +
            "jNPElpzVmbUq4JUagEiuTDkHzsxHpFKVK7q4+63SM1N95R1NbdWhscdCb+ZAJzVc\n" +
            "oyi3B43njTOQ5yOf+1CceWxG1bQVs5ZufpsMljq4Ui0/1lvh+wjChP4kqKOJ2qxq\n" +
            "4RgqsahDYVvTH9w7jXbyLeiNdd8XM2w9U/t7y0Ff/9yi0GE44Za4rF2LN9d11TPA\n" +
            "mRGunUHBcnWEvgJBQl9nJEiU0Zsnvgc/ubhPgXRR4Xq37Z0j4r7g1SgEEzwxA57d\n" +
            "emyPxgcYxn/eR44/KJ4EBs+lVDR3veyJm+kXQ99b21/+jh5Xos1AnX5iItreGCc=\n" +
            "-----END CERTIFICATE-----\n";
    private static final String ISRG_X2 =
            "-----BEGIN CERTIFICATE-----\n" +
            "MIICGzCCAaGgAwIBAgIQQdKd0XLq7qeAwSxs6S+HUjAKBggqhkjOPQQDAzBPMQsw\n" +
            "CQYDVQQGEwJVUzEpMCcGA1UEChMgSW50ZXJuZXQgU2VjdXJpdHkgUmVzZWFyY2gg\n" +
            "R3JvdXAxFTATBgNVBAMTDElTUkcgUm9vdCBYMjAeFw0yMDA5MDQwMDAwMDBaFw00\n" +
            "MDA5MTcxNjAwMDBaME8xCzAJBgNVBAYTAlVTMSkwJwYDVQQKEyBJbnRlcm5ldCBT\n" +
            "ZWN1cml0eSBSZXNlYXJjaCBHcm91cDEVMBMGA1UEAxMMSVNSRyBSb290IFgyMHYw\n" +
            "EAYHKoZIzj0CAQYFK4EEACIDYgAEzZvVn4CDCuwJSvMWSj5cz3es3mcFDR0HttwW\n" +
            "+1qLFNvicWDEukWVEYmO6gbf9yoWHKS5xcUy4APgHoIYOIvXRdgKam7mAHf7AlF9\n" +
            "ItgKbppbd9/w+kHsOdx1ymgHDB/qo0IwQDAOBgNVHQ8BAf8EBAMCAQYwDwYDVR0T\n" +
            "AQH/BAUwAwEB/zAdBgNVHQ4EFgQUfEKWrt5LSDv6kviejM9ti6lyN5UwCgYIKoZI\n" +
            "zj0EAwMDaAAwZQIwe3lORlCEwkSHRhtFcP9Ymd70/aTSVaYgLXTWNLxBo1BfASdW\n" +
            "tL4ndQavEi51mI38AjEAi/V3bNTIZargCyzuFJ0nN6T5U6VR5CmD1/iQMVtCnwr1\n" +
            "/q4AaOeMSQ+2b1tbFfLn\n" +
            "-----END CERTIFICATE-----\n";

    static int count(JSONObject items, int minLevel) {
        int n = 0;
        for (Iterator<String> it = items.keys(); it.hasNext(); ) {
            JSONObject o = items.optJSONObject(it.next());
            if (o != null && GuardCore.level(o.optString("v"), o.optInt("heur")) >= minLevel) n++;
        }
        return n;
    }

    static JSONObject obj(String s) {
        try { return new JSONObject(s); } catch (Exception e) { return new JSONObject(); }
    }

    private static boolean batteryLow(Context c) {
        try {
            BatteryManager bm = (BatteryManager) c.getSystemService(Context.BATTERY_SERVICE);
            int pct = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
            return pct > 0 && pct < 20;
        } catch (Exception e) { return false; }
    }

    // ───────────────────────────────────────── notification
    @SuppressWarnings("deprecation")
    static void notifyFound(Context c, String lang) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        String ch = "guard";
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                Class<?> nc = Class.forName("android.app.NotificationChannel");
                Object channel = nc.getConstructor(String.class, CharSequence.class, int.class).newInstance(ch, GuardCore.s("ch", lang), 4);
                NotificationManager.class.getMethod("createNotificationChannel", nc).invoke(nm, channel);
                b = (Notification.Builder) Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(c, ch);
            } catch (Exception e) { b = new Notification.Builder(c); }
        } else {
            b = new Notification.Builder(c);
            b.setPriority(Notification.PRIORITY_HIGH);
        }
        Intent i = new Intent(c, GuardActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | 0x04000000 /* FLAG_IMMUTABLE */);
        b.setSmallIcon(android.R.drawable.stat_sys_warning)
                .setContentTitle(GuardCore.s("n_title", lang))
                .setContentText(GuardCore.s("n_body", lang))
                .setContentIntent(pi)
                .setAutoCancel(true);
        nm.notify(7101, b.build());
    }
}
