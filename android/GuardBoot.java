package net.entekhab.app;

/* Entekhab phone guard: puts the 15-minute check back after the phone restarts or the app is updated, and checks
   at once when an app is installed (Android 7 and older deliver that broadcast; newer ones are covered by the
   15-minute check). Also turns the app firewall back on after a restart or an update. Author: Omid Dabbaghchi Mokri. */

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class GuardBoot extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String act = i.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(act) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(act)) FwVpn.apply(c);  // firewall back on
        if (!GuardJob.enabled(c)) return;
        GuardJob.schedule(c);
        String a = i.getAction();
        if (Intent.ACTION_PACKAGE_ADDED.equals(a) || Intent.ACTION_PACKAGE_REPLACED.equals(a)) GuardJob.runNow(c);
    }
}
