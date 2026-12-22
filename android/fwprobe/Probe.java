package net.entekhab.fwprobe;

/* Test-only app for android/fw-test.sh (never published): one web request, its result in the log as "FWPROBE OPEN …"
   or "FWPROBE CUT …". Author: Omid Dabbaghchi Mokri. */

import android.app.Activity;
import android.os.Bundle;
import android.util.Log;

import java.net.HttpURLConnection;
import java.net.URL;

public class Probe extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        new Thread(new Runnable() {
            @Override public void run() {
                String r;
                try {
                    HttpURLConnection h = (HttpURLConnection) new URL("http://1.1.1.1/")   /* an address, so no name lookup can hang */.openConnection();
                    h.setConnectTimeout(8000);
                    h.setReadTimeout(8000);
                    r = "OPEN " + h.getResponseCode();
                    h.disconnect();
                } catch (Exception e) {
                    r = "CUT " + e.getClass().getSimpleName();
                }
                Log.i("FWPROBE", r);
                finish();
            }
        }).start();
    }
}
