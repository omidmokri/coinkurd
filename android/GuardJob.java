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
                    .putLong("at", System.currentTimeMillis()).putBoolean("net", net).putInt("alerted", now).apply();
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
            return null;
        } finally {
            if (h != null) h.disconnect();
        }
    }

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
