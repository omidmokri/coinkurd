// Entekhab nearby mesh — Author: Omid Dabbaghchi Mokri
// Licence: GNU GPL v3 or later (see LICENSE), author attribution kept.
package net.entekhab.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattServer;
import android.bluetooth.BluetoothGattServerCallback;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.AdvertiseCallback;
import android.bluetooth.le.AdvertiseData;
import android.bluetooth.le.AdvertiseSettings;
import android.bluetooth.le.BluetoothLeAdvertiser;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanRecord;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.ParcelUuid;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * The nearby network over Bluetooth Low Energy (on only when the user turns it on in the chat; Author: Omid Dabbaghchi Mokri).
 * Every phone is at once seen (it advertises and runs a small GATT server) and looking (it scans and connects to the
 * phones it sees), so phones join into one network with no internet and no server. The Windows app speaks the same
 * protocol (same service, same frames, see MeshCore).
 *
 * What travels: the chat's own signed events, exactly as the site sends them to its relays (so private messages and
 * groups stay end-to-end encrypted and every message is checked by its signature on the page), and the signed site
 * update. Nothing is sent to any server by this service.
 */
public class MeshService extends Service implements MeshCore.Host, MeshUpdate.Owner {

    static final UUID SVC = UUID.fromString("7e1c0001-5a3d-4c8e-9b2f-0e6b1d3a7c41");
    static final UUID CHR = UUID.fromString("7e1c0002-5a3d-4c8e-9b2f-0e6b1d3a7c41");
    static final UUID CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    static final String ACT_STOP = "net.entekhab.app.MESH_STOP";
    static final String PREF_ON = "mesh_on";
    static final int MAX_CLIENTS = 5, NOTE_ID = 7201, NOTE_MSG = 7202;

    /** What the open chat page listens to (set by MainActivity, same process). */
    interface Listener { void onMeshEvent(String json); void onMeshState(); }

    static volatile MeshService live;
    static boolean LOG = false;                                  // the CI test build turns this on
    static void log(String m) { if (LOG) android.util.Log.d("EkMesh", m); }
    static volatile Listener listener;

    final MeshCore core = new MeshCore(this);
    MeshUpdate upd;
    private HandlerThread thread;
    Handler h;
    private BluetoothManager bm;
    private BluetoothAdapter ad;
    private BluetoothGattServer server;
    private BluetoothGattCharacteristic serverChr;
    private BluetoothLeAdvertiser adv;
    private BluetoothLeScanner scanner;
    private int nodeId;
    private int nextLink = 1;
    private boolean serverBusy, running;
    String problem = "";
    private final Set<String> mine = Collections.synchronizedSet(new HashSet<String>());
    private int unseen;
    private long noteAt;

    static final class Peer {
        int link; String addr; BluetoothDevice dev; BluetoothGatt gatt; BluetoothGattCharacteristic ch;
        int mtu = 23; boolean ready, busy, dead, retry; byte[] pending; int tries, fails; long busyAt;
    }
    private final Map<Integer, Peer> byLink = new HashMap<>();
    private final Map<String, Peer> clients = new HashMap<>();   // we connected to them
    private final Map<String, Peer> servers = new HashMap<>();   // they connected to us
    private final Map<String, Long> cool = new HashMap<>();

    // ───────────────────────────────────────── service life

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        byte[] r = new byte[4];
        new SecureRandom().nextBytes(r);
        nodeId = ((r[0] & 0x7F) << 24) | ((r[1] & 0xFF) << 16) | ((r[2] & 0xFF) << 8) | (r[3] & 0xFF);
        if (nodeId == 0) nodeId = 1;
        thread = new HandlerThread("mesh");
        thread.start();
        h = new Handler(thread.getLooper());
        registerReceiver(btState, new IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED));
        upd = new MeshUpdate(this, core, new java.io.File(getFilesDir(), "mesh"));
        upd.load();
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        if (i != null && ACT_STOP.equals(i.getAction())) {
            getSharedPreferences(GuardJob.PREFS, 0).edit().putBoolean(PREF_ON, false).apply();
            stopSelf();
            return START_NOT_STICKY;
        }
        foreground();
        live = this;
        h.post(new Runnable() { @Override public void run() { startBle(); } });
        h.postDelayed(watchdog, 3000);
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        live = null;
        try { unregisterReceiver(btState); } catch (Exception ignored) { }
        final HandlerThread t = thread;
        h.removeCallbacksAndMessages(null);
        h.post(new Runnable() { @Override public void run() { stopBle(); t.quitSafely(); } });
        changed();
        super.onDestroy();
    }

    private final BroadcastReceiver btState = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            final int s = i.getIntExtra(BluetoothAdapter.EXTRA_STATE, -1);
            h.post(new Runnable() { @Override public void run() {
                if (s == BluetoothAdapter.STATE_ON) startBle();
                else if (s == BluetoothAdapter.STATE_TURNING_OFF || s == BluetoothAdapter.STATE_OFF) stopBle();
            } });
        }
    };

    // ───────────────────────────────────────── Bluetooth on / off

    private void startBle() {
        if (running) return;
        bm = (BluetoothManager) getSystemService(BLUETOOTH_SERVICE);
        ad = bm == null ? null : bm.getAdapter();
        if (ad == null) { problem = "nobt"; changed(); return; }
        if (!ad.isEnabled()) { problem = "btoff"; changed(); return; }
        try {
            server = bm.openGattServer(this, serverCb);
            if (server != null) {
                BluetoothGattService s = new BluetoothGattService(SVC, BluetoothGattService.SERVICE_TYPE_PRIMARY);
                serverChr = new BluetoothGattCharacteristic(CHR,
                        BluetoothGattCharacteristic.PROPERTY_WRITE | BluetoothGattCharacteristic.PROPERTY_NOTIFY,
                        BluetoothGattCharacteristic.PERMISSION_WRITE);
                BluetoothGattDescriptor d = new BluetoothGattDescriptor(CCCD,
                        BluetoothGattDescriptor.PERMISSION_READ | BluetoothGattDescriptor.PERMISSION_WRITE);
                serverChr.addDescriptor(d);
                s.addCharacteristic(serverChr);
                server.addService(s);                       // advertising starts in onServiceAdded
            }
            scanner = ad.getBluetoothLeScanner();
            if (scanner != null) {
                List<ScanFilter> f = new ArrayList<>();
                f.add(new ScanFilter.Builder().setServiceUuid(new ParcelUuid(SVC)).build());
                scanner.startScan(f, new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_BALANCED).build(), scanCb);
            }
            running = true;
            problem = server == null && scanner == null ? "nobt" : "";
        } catch (SecurityException e) {
            problem = "perm";
        } catch (Exception e) {
            problem = "fail";
        }
        changed();
    }

    private void advertise() {
        try {
            adv = ad.getBluetoothLeAdvertiser();
            if (adv == null) return;                        // this phone can only look, not be seen; it still connects
            byte[] id = { (byte) (nodeId >> 24), (byte) (nodeId >> 16), (byte) (nodeId >> 8), (byte) nodeId };
            adv.startAdvertising(
                    new AdvertiseSettings.Builder().setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_BALANCED)
                            .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_MEDIUM).setConnectable(true).build(),
                    new AdvertiseData.Builder().setIncludeDeviceName(false).addServiceUuid(new ParcelUuid(SVC)).build(),
                    new AdvertiseData.Builder().setIncludeDeviceName(false).addServiceData(new ParcelUuid(SVC), id).build(),
                    advCb);
        } catch (Exception ignored) { adv = null; }
    }

    private void stopBle() {
        running = false;
        try { if (scanner != null) scanner.stopScan(scanCb); } catch (Exception ignored) { }
        try { if (adv != null) adv.stopAdvertising(advCb); } catch (Exception ignored) { }
        for (Peer p : new ArrayList<>(byLink.values())) drop(p);
        for (Peer p : new ArrayList<>(clients.values())) drop(p);
        try { if (server != null) server.close(); } catch (Exception ignored) { }
        scanner = null; adv = null; server = null; serverChr = null; serverBusy = false;
        changed();
    }

    private final AdvertiseCallback advCb = new AdvertiseCallback() {
        @Override public void onStartFailure(int e) { }
    };

    // ───────────────────────────────────────── looking for phones (we connect to them)

    private final ScanCallback scanCb = new ScanCallback() {
        @Override public void onScanResult(int type, final ScanResult r) { h.post(new Runnable() { @Override public void run() { seen(r); } }); }
        @Override public void onBatchScanResults(final List<ScanResult> rs) { h.post(new Runnable() { @Override public void run() { for (ScanResult r : rs) seen(r); } }); }
        @Override public void onScanFailed(int e) { }
    };

    private void seen(ScanResult r) {
        if (!running || r == null || r.getDevice() == null) return;
        String addr = r.getDevice().getAddress();
        if (clients.containsKey(addr) || clients.size() >= MAX_CLIENTS) return;
        Long c = cool.get(addr);
        if (c != null && System.currentTimeMillis() < c) return;
        ScanRecord rec = r.getScanRecord();
        byte[] sd = rec == null ? null : rec.getServiceData(new ParcelUuid(SVC));
        if (sd != null && sd.length >= 4) {
            int pid = ((sd[0] & 0x7F) << 24) | ((sd[1] & 0xFF) << 16) | ((sd[2] & 0xFF) << 8) | (sd[3] & 0xFF);
            if (pid == nodeId) return;
            if (adv != null && pid < nodeId) return;        // one link per pair: the smaller number connects
        }
        Peer p = new Peer();
        p.addr = addr; p.dev = r.getDevice();
        clients.put(addr, p);
        cool.put(addr, System.currentTimeMillis() + 15000);
        try {
            p.gatt = Build.VERSION.SDK_INT >= 23
                    ? p.dev.connectGatt(this, false, clientCb, BluetoothDevice.TRANSPORT_LE)
                    : p.dev.connectGatt(this, false, clientCb);
        } catch (Exception e) { clients.remove(addr); return; }
        if (p.gatt == null) clients.remove(addr);
    }

    private Peer client(BluetoothGatt g) { for (Peer p : clients.values()) if (p.gatt == g) return p; return null; }

    private final BluetoothGattCallback clientCb = new BluetoothGattCallback() {
        @Override public void onConnectionStateChange(final BluetoothGatt g, final int status, final int st) {
            h.post(new Runnable() { @Override public void run() {
                Peer p = client(g);
                if (p == null) { try { g.close(); } catch (Exception ignored) { } return; }
                if (st == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
                    try { if (!g.requestMtu(517)) g.discoverServices(); } catch (Exception e) { drop(p); }
                } else drop(p);
            } });
        }
        @Override public void onMtuChanged(final BluetoothGatt g, final int mtu, int status) {
            h.post(new Runnable() { @Override public void run() {
                Peer p = client(g); if (p == null) return;
                if (mtu > 23) p.mtu = Math.min(mtu, 517);
                try { if (Build.VERSION.SDK_INT >= 21) g.requestConnectionPriority(BluetoothGatt.CONNECTION_PRIORITY_HIGH); } catch (Exception ignored) { }
                try { g.discoverServices(); } catch (Exception e) { drop(p); }
            } });
        }
        @Override public void onServicesDiscovered(final BluetoothGatt g, int status) {
            h.post(new Runnable() { @Override public void run() {
                Peer p = client(g); if (p == null) return;
                try {
                    BluetoothGattService s = g.getService(SVC);
                    p.ch = s == null ? null : s.getCharacteristic(CHR);
                    BluetoothGattDescriptor d = p.ch == null ? null : p.ch.getDescriptor(CCCD);
                    if (d == null) { drop(p); return; }
                    g.setCharacteristicNotification(p.ch, true);
                    d.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
                    if (!g.writeDescriptor(d)) drop(p);
                } catch (Exception e) { drop(p); }
            } });
        }
        @Override public void onDescriptorWrite(final BluetoothGatt g, BluetoothGattDescriptor d, final int status) {
            h.post(new Runnable() { @Override public void run() {
                Peer p = client(g); if (p == null) return;
                if (status != BluetoothGatt.GATT_SUCCESS) { drop(p); return; }
                up(p);
            } });
        }
        @Override public void onCharacteristicWrite(final BluetoothGatt g, BluetoothGattCharacteristic c, final int status) {
            h.post(new Runnable() { @Override public void run() { Peer p = client(g); if (p != null) sent(p, status == BluetoothGatt.GATT_SUCCESS); } });
        }
        @Override public void onCharacteristicChanged(final BluetoothGatt g, BluetoothGattCharacteristic c) {
            byte[] v = c.getValue();
            final byte[] f = v == null ? null : v.clone();
            h.post(new Runnable() { @Override public void run() { Peer p = client(g); log("notified " + (f == null ? 0 : f.length) + "B ready=" + (p != null && p.ready)); if (p != null && p.ready && f != null) core.onFrame(p.link, f); } });
        }
    };

    // ───────────────────────────────────────── being seen (they connect to us)

    private final BluetoothGattServerCallback serverCb = new BluetoothGattServerCallback() {
        @Override public void onServiceAdded(int status, BluetoothGattService s) { h.post(new Runnable() { @Override public void run() { advertise(); } }); }
        @Override public void onConnectionStateChange(final BluetoothDevice d, final int status, final int st) {
            h.post(new Runnable() { @Override public void run() {
                String a = d.getAddress();
                if (st == BluetoothProfile.STATE_CONNECTED) {
                    if (!servers.containsKey(a)) { Peer p = new Peer(); p.addr = a; p.dev = d; servers.put(a, p); }
                } else { Peer p = servers.get(a); if (p != null) drop(p); }
            } });
        }
        @Override public void onMtuChanged(final BluetoothDevice d, final int mtu) {
            h.post(new Runnable() { @Override public void run() {
                Peer p = servers.get(d.getAddress());
                if (p != null && mtu > 23) { p.mtu = Math.min(mtu, 517); if (p.ready) core.linkFrame(p.link, p.mtu - 3); }
            } });
        }
        @Override public void onDescriptorWriteRequest(final BluetoothDevice d, int req, BluetoothGattDescriptor desc, boolean prep, boolean resp, int off, final byte[] v) {
            try { if (resp && server != null) server.sendResponse(d, req, BluetoothGatt.GATT_SUCCESS, 0, null); } catch (Exception ignored) { }
            if (!CCCD.equals(desc.getUuid())) return;
            h.post(new Runnable() { @Override public void run() {
                Peer p = servers.get(d.getAddress());
                if (p == null) return;
                boolean on = v != null && v.length >= 1 && (v[0] & 1) == 1;
                if (on && !p.ready) up(p); else if (!on && p.ready) { core.linkDown(p.link); byLink.remove(p.link); p.ready = false; changed(); }
            } });
        }
        @Override public void onCharacteristicWriteRequest(final BluetoothDevice d, int req, BluetoothGattCharacteristic c, boolean prep, boolean resp, int off, byte[] v) {
            boolean ok = !prep && off == 0 && CHR.equals(c.getUuid());
            try { if (resp && server != null) server.sendResponse(d, req, ok ? BluetoothGatt.GATT_SUCCESS : 6 /* request not supported */, 0, null); } catch (Exception ignored) { }
            if (!ok || v == null) return;
            final byte[] f = v.clone();
            h.post(new Runnable() { @Override public void run() { Peer p = servers.get(d.getAddress()); log("written " + f.length + "B ready=" + (p != null && p.ready)); if (p != null && p.ready) core.onFrame(p.link, f); } });
        }
        @Override public void onNotificationSent(final BluetoothDevice d, final int status) {
            h.post(new Runnable() { @Override public void run() {
                serverBusy = false;
                Peer p = servers.get(d.getAddress());
                if (p != null) sent(p, status == BluetoothGatt.GATT_SUCCESS);
                pumpAll();
            } });
        }
    };

    // ───────────────────────────────────────── links

    private void up(Peer p) {
        log("link up " + (p.gatt != null ? "client" : "server") + " mtu=" + p.mtu);
        p.link = nextLink++;
        p.ready = true;
        byLink.put(p.link, p);
        core.linkUp(p.link, p.mtu - 3);
        upd.linkUp(p.link);
        changed();
        pump(p);
    }

    private void drop(Peer p) {
        if (p.dead) return;
        p.dead = true;
        if (p.ready) { core.linkDown(p.link); upd.linkDown(p.link); byLink.remove(p.link); }
        p.ready = false;
        if (p.gatt != null) {
            clients.remove(p.addr);
            cool.put(p.addr, System.currentTimeMillis() + 8000);
            try { p.gatt.disconnect(); } catch (Exception ignored) { }
            try { p.gatt.close(); } catch (Exception ignored) { }
            p.gatt = null;
        } else {
            servers.remove(p.addr);
            if (p.busy) serverBusy = false;
        }
        changed();
    }

    /** Write the next waiting frame to this neighbour (one at a time; notifications one at a time across all). */
    void pump(Peer p) {
        if (!p.ready || p.busy) return;
        if (p.pending == null) p.pending = core.poll(p.link);
        if (p.pending == null) { upd.idle(p.link); return; }
        boolean ok;
        try {
            if (p.gatt != null) {
                p.ch.setValue(p.pending);
                p.ch.setWriteType(BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT);
                ok = p.gatt.writeCharacteristic(p.ch);
            } else {
                if (serverBusy || server == null) return;
                serverChr.setValue(p.pending);
                ok = server.notifyCharacteristicChanged(p.dev, serverChr, false);
                if (ok) serverBusy = true;
            }
        } catch (Exception e) { ok = false; }
        log("send link=" + p.link + (p.gatt != null ? " write " : " notify ") + p.pending.length + "B type=" + (p.pending[2] & 0xFF) + " part=" + (((p.pending[12] & 0xFF) << 8) | (p.pending[13] & 0xFF)) + "/" + (((p.pending[14] & 0xFF) << 8) | (p.pending[15] & 0xFF)) + " ok=" + ok);
        if (ok) { p.busy = true; p.busyAt = System.currentTimeMillis(); p.fails = 0; return; }
        if (++p.fails > 60) { log("link stuck, reconnecting"); drop(p); return; }    // the Bluetooth stack refuses for ~4 s: start the link again
        if (p.retry) return;
        p.retry = true;
        final Peer q = p;
        h.postDelayed(new Runnable() { @Override public void run() { q.retry = false; pump(q); } }, 60);
    }

    private void sent(Peer p, boolean ok) {
        log("sent link=" + p.link + " ok=" + ok + " tries=" + p.tries);
        p.busy = false;
        if (ok || ++p.tries >= 3) { p.pending = null; p.tries = 0; }
        pump(p);
    }

    private void pumpAll() { for (Peer p : new ArrayList<>(byLink.values())) pump(p); }

    /** A lost callback must never freeze a link. */
    private final Runnable watchdog = new Runnable() {
        @Override public void run() {
            long t = System.currentTimeMillis();
            for (Peer p : new ArrayList<>(byLink.values())) {
                if (p.busy && t - p.busyAt > 6000) { log("no answer for 6 s, reconnecting"); if (p.gatt == null) serverBusy = false; drop(p); }   // a lost callback leaves the stack busy: start over
            }
            for (Peer p : new ArrayList<>(clients.values())) {        // a connection that never finished
                if (!p.ready && p.gatt != null && cool.containsKey(p.addr) && t > cool.get(p.addr)) drop(p);
            }
            pumpAll();
            upd.tick();
            h.postDelayed(this, 3000);
        }
    };

    // ───────────────────────────────────────── MeshCore.Host

    @Override public void kick(final int link) {
        h.post(new Runnable() { @Override public void run() { Peer p = byLink.get(link); if (p != null) pump(p); } });
    }

    @Override public long now() { return System.currentTimeMillis(); }

    @Override public boolean accept(int type, byte[] data) {
        return type != MeshCore.T_MSG || MeshEvent.check(data, System.currentTimeMillis() / 1000) != null;
    }

    @Override public void deliver(int type, byte[] data, int from) {
        log("deliver type=" + type + " " + data.length + "B from=" + from);
        if (type != MeshCore.T_MSG) { upd.onData(type, data, from); return; }
        String json = new String(data, StandardCharsets.UTF_8);
        Listener l = listener;
        if (l != null) l.onMeshEvent(json);
        else privateNote(json);
    }

    // ───────────────────────────────────────── for the chat page (MainActivity)

    /** The page sends one of its signed events to everyone around. */
    boolean publish(String json) {
        final byte[] b = json.getBytes(StandardCharsets.UTF_8);
        if (MeshEvent.check(b, System.currentTimeMillis() / 1000) == null) return false;
        h.post(new Runnable() { @Override public void run() { core.send(MeshCore.T_MSG, b); } });
        return true;
    }

    List<String> kept() {
        List<String> out = new ArrayList<>();
        for (byte[] b : core.keptMessages()) out.add(new String(b, StandardCharsets.UTF_8));
        return out;
    }

    int neighbours() { return core.linkCount(); }

    boolean on() { return running; }

    /** The page's own public keys (public, not secret): a private message to one of them while the app is closed shows a notice. */
    void setMine(Set<String> pubs) { mine.clear(); mine.addAll(pubs); unseen = 0; cancelNote(); }

    private void privateNote(String json) {
        if (mine.isEmpty() || !json.contains("\"kind\":1059")) return;
        MeshEvent e = MeshEvent.check(json.getBytes(StandardCharsets.UTF_8), System.currentTimeMillis() / 1000);
        if (e == null) return;
        boolean forMe = false;
        for (List<String> t : e.tags) if (t.size() >= 2 && "p".equals(t.get(0)) && mine.contains(t.get(1))) forMe = true;
        if (!forMe) return;
        unseen++;
        long t = System.currentTimeMillis();
        if (t - noteAt < 60000) return;
        noteAt = t;
        String lang = getSharedPreferences(GuardJob.PREFS, 0).getString("lang", "fa");
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm == null) return;
        Notification.Builder b = builder("mesh_msg", s("ch_msg", lang), 4);
        Intent i = new Intent(this, MainActivity.class).setAction(Intent.ACTION_VIEW)
                .setData(android.net.Uri.parse(chatUrl(lang))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        b.setSmallIcon(android.R.drawable.stat_notify_chat)
                .setContentTitle(s("n_msg", lang))
                .setContentText(s("n_msg_body", lang))
                .setNumber(unseen)
                .setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(this, 2, i, PendingIntent.FLAG_UPDATE_CURRENT | 0x04000000));
        nm.notify(NOTE_MSG, b.build());
    }

    private void cancelNote() { try { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).cancel(NOTE_MSG); } catch (Exception ignored) { } }

    static String chatUrl(String lang) {
        return "ckb".equals(lang) ? "https://entekhab.net/krd/chat/" : "kmr".equals(lang) ? "https://entekhab.net/krd/kmr/chat/" : "https://entekhab.net/chat/";
    }

    /** a newer saved copy of the site is complete: the open page may take it */
    @Override public void updChanged() { changed(); }

    /** The page asks for the saved copy: {t:"uq"} the signed list, {t:"uf",h} one file (unzipped, base64). */
    String updFromPage(org.json.JSONObject o) {
        String t = o.optString("t");
        if (t.equals("uq")) {
            String m = upd.manifestText(); byte[] g = upd.manifestSig();
            if (m == null || g == null) return "{\"t\":\"uv\",\"v\":0}";
            return "{\"t\":\"uv\",\"v\":" + upd.version() + ",\"m\":" + org.json.JSONObject.quote(m) + ",\"s\":\"" + MeshUpdate.b64e(g) + "\"}";
        }
        if (t.equals("uf")) {
            String h = o.optString("h");
            if (!h.matches("[0-9a-f]{64}")) return null;
            byte[] raw = upd.fileRaw(h);
            return "{\"t\":\"ufd\",\"h\":\"" + h + "\",\"d\":" + (raw == null ? "null" : "\"" + MeshUpdate.b64e(raw) + "\"") + "}";
        }
        return null;
    }

    private void changed() {
        Listener l = listener;
        if (l != null) l.onMeshState();
        if (live == this) foreground();
    }

    // ───────────────────────────────────────── the "nearby network is on" notification

    private int lastN = -1;
    private String lastP = null;

    @SuppressWarnings("deprecation")
    private void foreground() {
        int n = core.linkCount();
        if (n == lastN && problem.equals(lastP)) return;
        lastN = n; lastP = problem;
        String lang = getSharedPreferences(GuardJob.PREFS, 0).getString("lang", "fa");
        Notification.Builder b = builder("mesh", s("ch", lang), 2);
        Intent open = new Intent(this, MainActivity.class).setAction(Intent.ACTION_VIEW)
                .setData(android.net.Uri.parse(chatUrl(lang))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        Intent stop = new Intent(this, MeshService.class).setAction(ACT_STOP);
        String text = problem.equals("btoff") ? s("btoff", lang) : problem.length() > 0 ? s("fail", lang)
                : n == 0 ? s("none", lang) : s("some", lang).replace("%d", num(n, lang));
        b.setSmallIcon(android.R.drawable.stat_sys_data_bluetooth)
                .setContentTitle(s("title", lang))
                .setContentText(text)
                .setOngoing(true)
                .setContentIntent(PendingIntent.getActivity(this, 3, open, PendingIntent.FLAG_UPDATE_CURRENT | 0x04000000))
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, s("stop", lang),
                        PendingIntent.getService(this, 4, stop, PendingIntent.FLAG_UPDATE_CURRENT | 0x04000000));
        Notification note = b.build();
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                Service.class.getMethod("startForeground", int.class, Notification.class, int.class)
                        .invoke(this, NOTE_ID, note, 0x10 /* FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE */);
            } else startForeground(NOTE_ID, note);
        } catch (Exception e) {
            try { startForeground(NOTE_ID, note); } catch (Exception ignored) { }
        }
    }

    @SuppressWarnings("deprecation")
    private Notification.Builder builder(String ch, String name, int importance) {
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                Class<?> nc = Class.forName("android.app.NotificationChannel");
                Object channel = nc.getConstructor(String.class, CharSequence.class, int.class).newInstance(ch, name, importance);
                NotificationManager.class.getMethod("createNotificationChannel", nc).invoke(nm, channel);
                return (Notification.Builder) Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(this, ch);
            } catch (Exception ignored) { }
        }
        Notification.Builder b = new Notification.Builder(this);
        b.setPriority(importance >= 4 ? Notification.PRIORITY_HIGH : Notification.PRIORITY_LOW);
        return b;
    }

    // ───────────────────────────────────────── start / stop from the app

    static void start(Context c) {
        c.getSharedPreferences(GuardJob.PREFS, 0).edit().putBoolean(PREF_ON, true).apply();
        Intent i = new Intent(c, MeshService.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) Context.class.getMethod("startForegroundService", Intent.class).invoke(c, i);
            else c.startService(i);
        } catch (Exception e) {
            try { c.startService(i); } catch (Exception ignored) { }
        }
    }

    static void stop(Context c) {
        c.getSharedPreferences(GuardJob.PREFS, 0).edit().putBoolean(PREF_ON, false).apply();
        c.stopService(new Intent(c, MeshService.class));
    }

    static boolean wanted(Context c) { return c.getSharedPreferences(GuardJob.PREFS, 0).getBoolean(PREF_ON, false); }

    // ───────────────────────────────────────── words (fa · ckb · kmr · ar · en)

    static String num(int n, String lang) {
        String d = "fa".equals(lang) ? "۰۱۲۳۴۵۶۷۸۹" : "ckb".equals(lang) || "ar".equals(lang) ? "٠١٢٣٤٥٦٧٨٩" : null;
        String s = Integer.toString(n);
        if (d == null) return s;
        StringBuilder b = new StringBuilder();
        for (char c : s.toCharArray()) b.append(d.charAt(c - '0'));
        return b.toString();
    }

    static String s(String k, String lang) {
        String[] v = W.get(k);
        if (v == null) return k;
        int i = "ckb".equals(lang) ? 1 : "kmr".equals(lang) ? 2 : "ar".equals(lang) ? 3 : "en".equals(lang) ? 4 : 0;
        return v[i];
    }

    private static final Map<String, String[]> W = new HashMap<>();
    static {
        W.put("ch", new String[] { "شبکهٔ نزدیک", "تۆڕی نزیک", "Tora nêzîk", "الشبكة القريبة", "Nearby network" });
        W.put("ch_msg", new String[] { "پیام‌های نزدیک", "نامەکانی نزیک", "Peyamên nêzîk", "رسائل قريبة", "Nearby messages" });
        W.put("title", new String[] { "چت بلوتوثی انتخاب روشن است", "چاتی بلوتوسی هەڵبژاردن کارایە", "Çeta bluetoothê ya Entekhab vekirî ye", "دردشة انتخاب عبر البلوتوث تعمل", "Entekhab Bluetooth chat is on" });
        W.put("none", new String[] { "هنوز گوشی دیگری در دسترس نیست", "هێشتا مۆبایلێکی تر لە نزیک نییە", "Hîn têlefoneke din nêzîk nîne", "لا يوجد هاتف آخر قريب بعد", "No other phone in range yet" });
        W.put("some", new String[] { "%d دستگاه در دسترس", "%d ئامێر لە نزیکە", "%d amûr nêzîk in", "%d جهاز في المتناول", "%d devices in range" });
        W.put("btoff", new String[] { "بلوتوث خاموش است", "بلوتوس کوژاوەتەوە", "Bluetooth girtî ye", "البلوتوث مطفأ", "Bluetooth is off" });
        W.put("fail", new String[] { "بلوتوث این گوشی آماده نیست", "بلوتوسی ئەم مۆبایلە ئامادە نییە", "Bluetootha vê têlefonê ne amade ye", "بلوتوث هذا الهاتف غير جاهز", "This phone's Bluetooth is not ready" });
        W.put("stop", new String[] { "خاموش کردن", "کوژاندنەوە", "Bigire", "إيقاف", "Turn off" });
        W.put("n_msg", new String[] { "پیام خصوصی تازه از نزدیک", "نامەی تایبەتی نوێ لە نزیکەوە", "Peyameke taybet a nû ji nêzîk", "رسالة خاصة جديدة من قريب", "New private message nearby" });
        W.put("n_msg_body", new String[] { "برای خواندن، چت را باز کنید", "بۆ خوێندنەوە چاتەکە بکەرەوە", "Ji bo xwendinê çetê veke", "افتح الدردشة للقراءة", "Open the chat to read it" });
    }
}
