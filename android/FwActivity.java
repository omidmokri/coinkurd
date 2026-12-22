package net.entekhab.app;

/* Entekhab firewall: its screen. The user turns it on (Android asks once for VPN consent), then picks the apps whose
   internet is cut. Opened from entekhab.net/app/firewall/ inside the app, from the phone guard's screen, or from
   Android's VPN notice. Author: Omid Dabbaghchi Mokri. */

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.net.VpnService;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.Switch;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public class FwActivity extends Activity {
    private static final int BG = 0xFF0B0C0F, CARD = 0xFF15171C, INK = 0xFFECEBE6, MUTE = 0xFF9B9A94, ACC = 0xFFF7931A,
            AMBER = 0xFFFFB35C, GREEN = 0xFF26A69A, RED = 0xFFEF5350;
    private static final int ASK_VPN = 31;

    static final class App { String pkg, label, low; boolean system; Drawable icon; }

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final List<App> all = new ArrayList<App>(), shown = new ArrayList<App>();
    private String lang = "fa", query = "";
    private boolean showSystem;
    private LinearLayout head;
    private TextView status;
    private Button toggle;
    private Adapter adapter;
    private boolean wantOn;

    private String s(String k) { return GuardCore.s(k, lang); }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        lang = getSharedPreferences(GuardJob.PREFS, 0).getString("lang", "fa");
        getWindow().setFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE, android.view.WindowManager.LayoutParams.FLAG_SECURE);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BG);
        root.setFilterTouchesWhenObscured(true);
        root.setLayoutDirection(GuardCore.rtl(lang) ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        int p = dp(16);
        head = new LinearLayout(this);
        head.setOrientation(LinearLayout.VERTICAL);
        head.setPadding(p, p, p, dp(6));
        root.addView(head);

        head.addView(tv(s("fw_title"), 22, INK, true));
        head.addView(tv(s("fw_intro"), 13, MUTE, false));
        status = tv("", 15, MUTE, true);
        head.addView(status);
        toggle = new Button(this);
        toggle.setAllCaps(false);
        toggle.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { onToggle(); } });
        head.addView(toggle, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)));
        TextView warn = tv(s("fw_vpn_note"), 12, AMBER, false);
        head.addView(warn);

        EditText search = new EditText(this);
        search.setHint(s("fw_search"));
        search.setHintTextColor(MUTE);
        search.setTextColor(INK);
        search.setSingleLine(true);
        search.setTextSize(15);
        GradientDrawable g = new GradientDrawable();
        g.setColor(CARD);
        g.setCornerRadius(dp(12));
        g.setStroke(dp(1), 0x33FFFFFF);
        search.setBackground(g);
        search.setPadding(dp(12), 0, dp(12), 0);
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(46));
        slp.topMargin = dp(8);
        head.addView(search, slp);
        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence a, int b, int c, int d) { }
            @Override public void onTextChanged(CharSequence a, int b, int c, int d) { }
            @Override public void afterTextChanged(Editable e) { query = e.toString().trim().toLowerCase(Locale.ROOT); filter(); }
        });
        CheckBox sys = new CheckBox(this);
        sys.setText(s("fw_system"));
        sys.setTextColor(MUTE);
        sys.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
            @Override public void onCheckedChanged(CompoundButton b, boolean on) { showSystem = on; filter(); }
        });
        head.addView(sys);

        ListView list = new ListView(this);
        list.setDivider(null);
        list.setPadding(p, 0, p, p);
        list.setClipToPadding(false);
        adapter = new Adapter();
        list.setAdapter(adapter);
        root.addView(list, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        setContentView(root);
        load();
    }

    @Override
    protected void onResume() {
        super.onResume();
        FwVpn.apply(this);   // brings the tunnel back if Android stopped it while the app was closed
        ui.postDelayed(new Runnable() { @Override public void run() { if (!isFinishing()) renderStatus(); } }, 600);
        renderStatus();
    }

    private void renderStatus() {
        boolean on = FwVpn.enabled(this);
        int n = FwVpn.blocked(this).size();
        if (!on) {
            boolean revoked = FwVpn.sp(this).getBoolean("revoked", false);
            status.setText("○ " + s(revoked ? "fw_revoked" : "fw_off"));
            status.setTextColor(revoked ? AMBER : MUTE);
        } else if (n == 0) {
            status.setText("● " + s("fw_on_none"));
            status.setTextColor(GREEN);
        } else {
            status.setText("● " + s("fw_on") + " · " + n + " " + s("fw_blocked_n"));
            status.setTextColor(GREEN);
        }
        toggle.setText(on ? s("fw_turn_off") : s("fw_turn_on"));
        toggle.setTextColor(on ? INK : 0xFF111111);
        GradientDrawable g = new GradientDrawable();
        g.setColor(on ? CARD : ACC);
        g.setCornerRadius(dp(12));
        if (on) g.setStroke(dp(1), 0x33FFFFFF);
        toggle.setBackground(g);
    }

    private void onToggle() {
        if (FwVpn.enabled(this)) {
            FwVpn.sp(this).edit().putBoolean("on", false).apply();
            FwVpn.apply(this);
            renderStatus();
            return;
        }
        Intent ask = VpnService.prepare(this);   // Android's own consent dialog, once
        if (ask != null) {
            wantOn = true;
            try { startActivityForResult(ask, ASK_VPN); } catch (Exception e) { wantOn = false; }
            return;
        }
        turnOn();
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        if (code == ASK_VPN && wantOn && result == RESULT_OK) turnOn();
        wantOn = false;
        renderStatus();
    }

    private void turnOn() {
        FwVpn.sp(this).edit().putBoolean("on", true).putBoolean("revoked", false).apply();
        FwVpn.apply(this);
        renderStatus();
    }

    private void flip(App a) {
        Set<String> b = FwVpn.blocked(this);
        if (!b.remove(a.pkg)) b.add(a.pkg);
        FwVpn.setBlocked(this, b);
        FwVpn.apply(this);
        adapter.notifyDataSetChanged();
        renderStatus();
    }

    // ───────────────────────────────────────── the apps that may use the internet
    private void load() {
        final PackageManager pm = getPackageManager();
        new Thread(new Runnable() {
            @Override public void run() {
                final List<App> out = new ArrayList<App>();
                for (ApplicationInfo ai : pm.getInstalledApplications(0)) {
                    if (ai.packageName.equals(getPackageName())) continue;
                    if (pm.checkPermission("android.permission.INTERNET", ai.packageName) != PackageManager.PERMISSION_GRANTED) continue;
                    App a = new App();
                    a.pkg = ai.packageName;
                    a.label = String.valueOf(ai.loadLabel(pm));
                    a.low = (a.label + " " + a.pkg).toLowerCase(Locale.ROOT);
                    a.system = (ai.flags & ApplicationInfo.FLAG_SYSTEM) != 0 && (ai.flags & ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) == 0;
                    try { a.icon = ai.loadIcon(pm); } catch (Throwable ignored) { }
                    out.add(a);
                }
                ui.post(new Runnable() { @Override public void run() { all.clear(); all.addAll(out); filter(); } });
            }
        }, "entekhab-fw-apps").start();
    }

    private void filter() {
        final Set<String> b = FwVpn.blocked(this);
        shown.clear();
        for (App a : all) {
            if (a.system && !showSystem && !b.contains(a.pkg)) continue;
            if (query.length() > 0 && !a.low.contains(query)) continue;
            shown.add(a);
        }
        Collections.sort(shown, new Comparator<App>() {
            @Override public int compare(App x, App y) {
                boolean bx = b.contains(x.pkg), by = b.contains(y.pkg);
                if (bx != by) return bx ? -1 : 1;
                return x.label.compareToIgnoreCase(y.label);
            }
        });
        adapter.notifyDataSetChanged();
    }

    private final class Adapter extends BaseAdapter {
        @Override public int getCount() { return shown.size(); }
        @Override public Object getItem(int i) { return shown.get(i); }
        @Override public long getItemId(int i) { return i; }

        @Override
        public View getView(int i, View v, ViewGroup parent) {
            Row r;
            if (v == null) {
                r = new Row();
                LinearLayout row = new LinearLayout(FwActivity.this);
                row.setOrientation(LinearLayout.HORIZONTAL);
                row.setGravity(Gravity.CENTER_VERTICAL);
                row.setPadding(dp(4), dp(8), dp(4), dp(8));
                r.icon = new ImageView(FwActivity.this);
                row.addView(r.icon, new LinearLayout.LayoutParams(dp(36), dp(36)));
                LinearLayout txt = new LinearLayout(FwActivity.this);
                txt.setOrientation(LinearLayout.VERTICAL);
                txt.setPadding(dp(12), 0, dp(12), 0);
                r.name = tv("", 15, INK, false);
                r.sub = tv("", 11, MUTE, false);
                txt.addView(r.name);
                txt.addView(r.sub);
                row.addView(txt, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                r.sw = new Switch(FwActivity.this);
                r.sw.setClickable(false);
                r.sw.setFocusable(false);
                row.addView(r.sw);
                row.setTag(r);
                v = row;
            } else {
                r = (Row) v.getTag();
            }
            final App a = shown.get(i);
            boolean blocked = FwVpn.blocked(FwActivity.this).contains(a.pkg);
            r.icon.setImageDrawable(a.icon);
            r.name.setText(a.label);
            r.sub.setText((blocked ? s("fw_cut") : s("fw_free")) + " · " + a.pkg);
            r.sub.setTextColor(blocked ? RED : MUTE);
            r.sw.setChecked(blocked);
            r.sw.setContentDescription(a.label);
            v.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View x) { flip(a); } });
            return v;
        }
    }

    static final class Row { ImageView icon; TextView name, sub; Switch sw; }

    private TextView tv(String t, int sp, int color, boolean bold) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(sp);
        v.setTextColor(color);
        v.setLineSpacing(0, 1.2f);
        if (bold) v.setTypeface(Typeface.DEFAULT_BOLD);
        v.setTextDirection(GuardCore.rtl(lang) ? View.TEXT_DIRECTION_RTL : View.TEXT_DIRECTION_LTR);
        v.setPadding(0, dp(3), 0, dp(3));
        return v;
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
}
