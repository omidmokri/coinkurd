package net.entekhab.app;

/* Entekhab phone guard: its screen (turn on/off, permissions, check now, what was found and how to remove it).
   Opened from entekhab.net/app/guard/ inside the app, or from the guard's notification.
   Author: Omid Dabbaghchi Mokri. */

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.format.DateUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.util.Iterator;

public class GuardActivity extends Activity {
    private static final int BG = 0xFF0B0C0F, CARD = 0xFF15171C, INK = 0xFFECEBE6, MUTE = 0xFF9B9A94, ACC = 0xFFF7931A,
            RED = 0xFFEF5350, AMBER = 0xFFFFB35C, GREEN = 0xFF26A69A;
    private LinearLayout box;
    private String lang = "fa";
    private final Handler ui = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().setFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE, android.view.WindowManager.LayoutParams.FLAG_SECURE);
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(BG);
        sv.setFilterTouchesWhenObscured(true);
        box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = dp(18);
        box.setPadding(p, p, p, p);
        sv.addView(box);
        setContentView(sv);
    }

    @Override
    protected void onResume() {
        super.onResume();
        render();
    }

    private String s(String k) { return GuardCore.s(k, lang); }

    private void render() {
        SharedPreferences sp = getSharedPreferences(GuardJob.PREFS, 0);
        lang = sp.getString("lang", "fa");
        box.removeAllViews();
        box.setLayoutDirection(GuardCore.rtl(lang) ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        boolean on = GuardJob.enabled(this);

        text(s("title"), 22, INK, true);
        text(s("intro"), 14, MUTE, false);
        gap(6);
        // the status and the one button that matters first; how it works below (Omid Dabbaghchi Mokri, 1.3.0)
        boolean busy = on && sp.getBoolean("busy", false);
        text(on ? "● " + s("on") : "○ " + s("off"), 17, on ? GREEN : MUTE, true);
        if (!on) {
            button(s("start"), true, new View.OnClickListener() {
                @Override public void onClick(View v) { toggle(); }
            });
        } else {
            button(busy ? s("scanning") : s("scan"), !busy, busy ? null : new View.OnClickListener() {
                @Override public void onClick(View v) { scanNow(); }
            });
        }
        JSONObject apps = GuardJob.obj(sp.getString("apps", "{}")), files = GuardJob.obj(sp.getString("files", "{}"));
        long at = sp.getLong("at", 0);
        int found = GuardJob.count(apps, 1) + GuardJob.count(files, 1);
        if (on) {
            gap(6);
            if (busy) text(s("busy_t"), 14, AMBER, true);
            else if (at != 0 && found == 0) text(String.format(java.util.Locale.ROOT, s("res_clean"), apps.length(), files.length()), 15, GREEN, true);
            else if (found > 0) text(String.format(java.util.Locale.ROOT, s("res_found"), found), 15, RED, true);
            int pend = pending(apps) + pending(files);
            text(s("last") + ": " + (at == 0 ? s("never") : DateUtils.getRelativeTimeSpanString(at, System.currentTimeMillis(), 60000))
                    + " · " + apps.length() + " " + s("apps") + " · " + files.length() + " " + s("files")
                    + (pend > 0 ? " · " + pend + " " + s("waiting") : ""), 13, MUTE, false);
            if (!sp.getBoolean("net", true)) text(s("no_net"), 13, AMBER, false);
            if (!GuardJob.filesAllowed(this)) {
                gap(6);
                text(s("no_files"), 13, AMBER, false);
                button(s("files_perm"), false, new View.OnClickListener() {
                    @Override public void onClick(View v) { askFiles(); }
                });
            }
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                button(s("notif_perm"), false, new View.OnClickListener() {
                    @Override public void onClick(View v) { requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, 2); }
                });
            }
            if (found > 0) {
                gap(8);
                text(s("found"), 16, INK, true);
                for (Iterator<String> it = apps.keys(); it.hasNext(); ) { String k = it.next(); item(k, apps.optJSONObject(k), true); }
                for (Iterator<String> it = files.keys(); it.hasNext(); ) { String k = it.next(); item(k, files.optJSONObject(k), false); }
            }
        }
        gap(16);
        text(s("how_t"), 16, INK, true);
        text(s("how1"), 13, MUTE, false);
        text(s("how2"), 13, MUTE, false);
        text(s("how3"), 13, MUTE, false);
        text(s("how4"), 13, MUTE, false);
        text(s("how5"), 13, MUTE, false);
        gap(10);
        button(s("fw_open"), false, new View.OnClickListener() {   // the firewall's own screen (Omid Dabbaghchi Mokri)
            @Override public void onClick(View v) { open(new Intent(GuardActivity.this, FwActivity.class)); }
        });
        if (on) {
            gap(10);
            button(s("turn_off"), false, new View.OnClickListener() {
                @Override public void onClick(View v) { toggle(); }
            });
        }
        gap(14);
        text(s("sources"), 12, MUTE, false);
        if (busy) refreshSoon();   // follow the check until its result is in
    }

    private int pending(JSONObject items) {
        int n = 0;
        for (Iterator<String> it = items.keys(); it.hasNext(); ) {
            JSONObject o = items.optJSONObject(it.next());
            if (o != null && ("pending".equals(o.optString("v")) || "new".equals(o.optString("v")))) n++;
        }
        return n;
    }

    private void item(final String key, JSONObject o, final boolean app) {
        if (o == null) return;
        int lv = GuardCore.level(o.optString("v"), o.optInt("heur"));
        if (lv < 1) return;
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable g = new GradientDrawable();
        g.setColor(CARD);
        g.setCornerRadius(dp(12));
        g.setStroke(dp(1), lv == 3 ? RED : lv == 2 ? AMBER : 0x33FFFFFF);
        card.setBackground(g);
        card.setPadding(dp(14), dp(12), dp(14), dp(12));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(10);
        box.addView(card, lp);
        TextView t = tv(o.optString("name", key), 15, INK, true);
        card.addView(t);
        String why = lv == 1 ? s("lv1") : s("lv" + lv) + (o.optInt("n") > 0 ? " · " + o.optInt("n") + " " + s("engines") : "") + " · " + o.optString("src");
        card.addView(tv(why, 13, lv == 3 ? RED : lv == 2 ? AMBER : MUTE, false));
        if (!app) card.addView(tv(key, 11, MUTE, false));
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        card.addView(row);
        if (app) {
            row.addView(small(s("uninstall"), new View.OnClickListener() {
                @Override public void onClick(View v) { open(new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + key))); }
            }));
            row.addView(small(s("details"), new View.OnClickListener() {
                @Override public void onClick(View v) { open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + key))); }
            }));
        } else {
            row.addView(small(s("delete"), new View.OnClickListener() {
                @Override public void onClick(View v) { confirmDelete(key); }
            }));
        }
    }

    private void confirmDelete(final String path) {
        new AlertDialog.Builder(this).setMessage(s("delete_q") + "\n" + path)
                .setPositiveButton(s("yes"), new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface d, int w) {
                        File f = new File(path);
                        if (f.delete() || !f.exists()) {
                            SharedPreferences sp = getSharedPreferences(GuardJob.PREFS, 0);
                            JSONObject files = GuardJob.obj(sp.getString("files", "{}"));
                            files.remove(path);
                            sp.edit().putString("files", files.toString()).putInt("alerted", 0).apply();
                            Toast.makeText(GuardActivity.this, s("deleted"), Toast.LENGTH_SHORT).show();
                        }
                        render();
                    }
                })
                .setNegativeButton(s("no"), null).show();
    }

    private void toggle() {
        SharedPreferences sp = getSharedPreferences(GuardJob.PREFS, 0);
        boolean on = !GuardJob.enabled(this);
        sp.edit().putBoolean("on", on).apply();
        if (on) {
            GuardJob.schedule(this);
            GuardJob.runNow(this);
            if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, 2);
            refreshSoon();
        } else {
            GuardJob.cancel(this);
        }
        render();
    }

    private void askFiles() {
        if (Build.VERSION.SDK_INT >= 30) {
            try {
                open(new Intent("android.settings.MANAGE_APP_ALL_FILES_ACCESS_PERMISSION", Uri.parse("package:" + getPackageName())));
            } catch (Exception e) {
                open(new Intent("android.settings.MANAGE_ALL_FILES_ACCESS_PERMISSION"));
            }
        } else if (Build.VERSION.SDK_INT >= 23) {
            requestPermissions(new String[] { "android.permission.READ_EXTERNAL_STORAGE" }, 1);
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (code == 1 && GuardJob.filesAllowed(this)) scanNow();
        render();
    }

    private void scanNow() {
        final android.content.Context c = getApplicationContext();
        new Thread(new Runnable() {
            @Override public void run() {
                try { GuardJob.scan(c, true); } catch (Throwable ignored) { }
                ui.post(new Runnable() { @Override public void run() { if (!isFinishing()) render(); } });
            }
        }, "entekhab-guard-now").start();
        refreshSoon();
    }

    private void refreshSoon() {
        ui.postDelayed(new Runnable() { @Override public void run() { if (!isFinishing()) render(); } }, 1500);
    }

    private void open(Intent i) {
        try { startActivity(i); } catch (ActivityNotFoundException ignored) { }
    }

    // ───────────────────────────────────────── small views
    private TextView tv(String t, int sp, int color, boolean bold) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(sp);
        v.setTextColor(color);
        v.setLineSpacing(0, 1.25f);
        if (bold) v.setTypeface(Typeface.DEFAULT_BOLD);
        v.setTextDirection(GuardCore.rtl(lang) ? View.TEXT_DIRECTION_RTL : View.TEXT_DIRECTION_LTR);
        v.setPadding(0, dp(3), 0, dp(3));
        return v;
    }

    private void text(String t, int sp, int color, boolean bold) { box.addView(tv(t, sp, color, bold)); }

    private void gap(int d) {
        View v = new View(this);
        box.addView(v, new LinearLayout.LayoutParams(1, dp(d)));
    }

    private void button(String label, boolean primary, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(primary ? 0xFF111111 : INK);
        GradientDrawable g = new GradientDrawable();
        g.setColor(primary ? ACC : CARD);
        g.setCornerRadius(dp(12));
        if (!primary) g.setStroke(dp(1), 0x33FFFFFF);
        b.setBackground(g);
        if (l != null) b.setOnClickListener(l); else b.setEnabled(false);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48));
        lp.topMargin = dp(8);
        box.addView(b, lp);
    }

    private Button small(String label, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(13);
        b.setTextColor(INK);
        GradientDrawable g = new GradientDrawable();
        g.setColor(0x22FFFFFF);
        g.setCornerRadius(dp(10));
        b.setBackground(g);
        b.setOnClickListener(l);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(38));
        lp.topMargin = dp(8);
        lp.setMarginEnd(dp(8));
        b.setLayoutParams(lp);
        b.setPadding(dp(12), 0, dp(12), 0);
        return b;
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
}
