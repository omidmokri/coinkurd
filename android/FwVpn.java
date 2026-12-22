package net.entekhab.app;

/* Entekhab firewall: cuts the internet of the apps the user chose, without root.
   Author: Omid Dabbaghchi Mokri.
   How: a local VPN that only the chosen apps are routed into (VpnService.Builder.addAllowedApplication). Their packets
   reach this tunnel and are never sent anywhere, so those apps have no internet; every other app keeps its normal
   connection and none of its traffic passes through this app. Nothing is logged and nothing leaves the phone.
   Android allows one VPN at a time, so turning this on replaces another VPN app that is running. */

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.VpnService;
import android.os.Build;
import android.os.ParcelFileDescriptor;

import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

public class FwVpn extends VpnService {
    static final String PREFS = "fw";
    static final String START = "net.entekhab.app.fw.START", STOP = "net.entekhab.app.fw.STOP";
    private static volatile boolean running;
    private ParcelFileDescriptor tun;

    static SharedPreferences sp(Context c) { return c.getSharedPreferences(PREFS, 0); }
    static boolean enabled(Context c) { return sp(c).getBoolean("on", false); }
    static boolean running() { return running; }

    static Set<String> blocked(Context c) {
        return new HashSet<String>(sp(c).getStringSet("block", Collections.<String>emptySet()));
    }

    static void setBlocked(Context c, Set<String> pkgs) {
        sp(c).edit().putStringSet("block", new HashSet<String>(pkgs)).apply();
    }

    /** start, update or stop the tunnel to match the saved choice; needs the user's VPN consent given once before */
    static void apply(Context c) {
        boolean want = enabled(c) && !blocked(c).isEmpty() && VpnService.prepare(c) == null;
        if (!want && !running) return;
        try {
            c.startService(new Intent(c, FwVpn.class).setAction(want ? START : STOP));
        } catch (Exception ignored) { }   // a background start that Android refuses waits for the next app open or restart
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        String a = i == null ? START : i.getAction();   // null: Android restarted the service after it was killed
        if (STOP.equals(a) || !enabled(this) || blocked(this).isEmpty()) {
            close();
            stopSelf();
            return START_NOT_STICKY;
        }
        establish();
        return START_STICKY;
    }

    private void establish() {
        Builder b = new Builder();
        b.setSession("Entekhab firewall");
        b.addAddress("10.111.222.1", 32);
        b.addRoute("0.0.0.0", 0);
        try {
            b.addAddress("fd00:e7e:ab::1", 128);
            b.addRoute("::", 0);
        } catch (Exception ignored) { }   // a phone without IPv6 still blocks IPv4
        b.setMtu(1500);
        int n = 0;
        for (String p : blocked(this)) {
            if (p.equals(getPackageName())) continue;
            try { b.addAllowedApplication(p); n++; } catch (Exception ignored) { }   // an app that was removed
        }
        if (n == 0) { close(); stopSelf(); return; }
        Intent open = new Intent(this, FwActivity.class);
        int pf = Build.VERSION.SDK_INT >= 23 ? 0x04000000 /* FLAG_IMMUTABLE */ : 0;
        b.setConfigureIntent(PendingIntent.getActivity(this, 7201, open, pf));
        ParcelFileDescriptor old = tun;
        try {
            tun = b.establish();   // the new tunnel replaces the old one without a gap
        } catch (Exception e) {
            tun = null;
        }
        if (old != null && old != tun) try { old.close(); } catch (Exception ignored) { }
        running = tun != null;
        sp(this).edit().putLong("at", System.currentTimeMillis()).putBoolean("up", running).apply();
        // Nothing reads the tunnel: the blocked apps' packets wait in its small queue and are then dropped by the system.
    }

    private void close() {
        if (tun != null) try { tun.close(); } catch (Exception ignored) { }
        tun = null;
        running = false;
        sp(this).edit().putBoolean("up", false).apply();
    }

    @Override
    public void onRevoke() {   // the user turned it off in Android's settings, or another VPN app took over
        sp(this).edit().putBoolean("on", false).putBoolean("revoked", true).apply();
        close();
        stopSelf();
    }

    @Override
    public void onDestroy() {
        close();
        super.onDestroy();
    }
}
