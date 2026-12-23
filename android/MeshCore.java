// Entekhab nearby mesh — Author: Omid Dabbaghchi Mokri
// Licence: GNU GPL v3 or later (see LICENSE), author attribution kept.
package net.entekhab.app;

import java.security.MessageDigest;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The transport-independent heart of the Bluetooth mesh (the same protocol is spoken by the Windows app).
 * Plain Java, no Android classes, so it is tested on any JVM (MeshCoreTest.java).
 *
 * Frame on the wire (one Bluetooth write / notification):
 *   [0] 0xEB  [1] version 1  [2] type  [3] ttl  [4..11] message id  [12..13] part index  [14..15] part count  [16..] data
 * A message is cut into parts that fit the link; the id is the first 8 bytes of SHA-256 of the whole message, so a
 * message that was changed or put together wrongly on the way is dropped. Every phone keeps the recent messages and
 * passes each new one on to its other neighbours with ttl - 1 (flooding with de-duplication), and hands what it kept to
 * a neighbour that just arrived (store and forward), so messages cross people who are never in range at the same time.
 *
 * Priority (owner's rule, Dec 22): what people send (type MSG) always leaves before site/app update data (type BUNDLE);
 * update data only uses a link when no message is waiting on it.
 */
public final class MeshCore {

    public static final int MAGIC = 0xEB, VERSION = 1, HDR = 16;
    public static final int T_MSG = 1;      // a signed chat event (JSON text); the page checks the signature
    public static final int T_HAVE = 2;     // "I have update version N" (small, sent on every new link)
    public static final int T_WANT = 3;     // "send me update version N"
    public static final int T_BUNDLE = 4;   // one block of the signed site/app update
    public static final int TTL = 7;
    public static final int MAX_MSG = 96 * 1024;          // largest message (a photo part is ~30 KB)
    public static final int MAX_PARTS = 4096;          // ~16 bytes a part on the smallest links
    static final int SEEN_MAX = 8000, STORE_MAX = 500, PARTIALS_MAX = 64;
    static final long STORE_BYTES = 8L << 20, STORE_AGE = 6L * 3600 * 1000, PARTIAL_AGE = 90 * 1000;
    static final int PER_LINK_PER_MIN = 240;             // whole messages a neighbour may hand us in a minute

    /** What a platform (Android BLE, Windows BLE, a test) does for the core. */
    public interface Host {
        void kick(int link);                               // a frame waits on this link: call poll(link) when it can write
        void deliver(int type, byte[] data, int fromLink); // a new whole message for this device
        boolean accept(int type, byte[] data);             // a quick check before a message is kept or passed on
        long now();
    }

    static final class Msg { final int type; int ttl; final byte[] id; final byte[] data; final long at;
        Msg(int type, int ttl, byte[] id, byte[] data, long at) { this.type = type; this.ttl = ttl; this.id = id; this.data = data; this.at = at; } }
    static final class Partial { final int type, ttl, count; final byte[][] parts; int got, size; final long at;
        Partial(int type, int ttl, int count, long at) { this.type = type; this.ttl = ttl; this.count = count; this.parts = new byte[count][]; this.at = at; } }
    static final class Link { final int id; int frame; final ArrayDeque<byte[]> hi = new ArrayDeque<>(), lo = new ArrayDeque<>();
        long winAt; int winN; Link(int id, int frame) { this.id = id; this.frame = frame; } }

    private final Host host;
    private final LinkedHashMap<String, Long> seen = new LinkedHashMap<String, Long>(256, 0.75f, true) {
        @Override protected boolean removeEldestEntry(Map.Entry<String, Long> e) { return size() > SEEN_MAX; } };
    private final LinkedHashMap<String, Msg> store = new LinkedHashMap<>();
    private long storeBytes;
    private final HashMap<String, Partial> partials = new HashMap<>();
    private final LinkedHashMap<Integer, Link> links = new LinkedHashMap<>();

    public MeshCore(Host host) { this.host = host; }

    // ───────────────────────────────────────── links

    /** A neighbour connected; frame = the largest write this link takes (MTU - 3). Kept messages go to it first. */
    /** largest frame: one ATT attribute value is at most 512 bytes, whatever the link's MTU */
    public static final int MAX_FRAME = 512;

    public synchronized void linkUp(int id, int frame) {
        Link L = new Link(id, Math.max(HDR + 4, Math.min(MAX_FRAME, frame)));
        links.put(id, L);
        prune();
        for (Msg m : store.values()) {
            if (m.type == T_MSG && m.ttl > 0) queue(L, m.type, m.ttl - 1, m.id, m.data);
        }
        if (!L.hi.isEmpty()) host.kick(id);
    }

    public synchronized void linkDown(int id) {
        links.remove(id);
        Iterator<Map.Entry<String, Partial>> it = partials.entrySet().iterator();
        while (it.hasNext()) if (it.next().getKey().startsWith(id + "/")) it.remove();
    }

    public synchronized void linkFrame(int id, int frame) { Link L = links.get(id); if (L != null) L.frame = Math.max(HDR + 4, Math.min(MAX_FRAME, frame)); }

    public synchronized int linkCount() { return links.size(); }

    /** The next frame to write on this link (messages before update blocks), or null. */
    public synchronized byte[] poll(int id) {
        Link L = links.get(id);
        if (L == null) return null;
        byte[] f = L.hi.poll();
        return f != null ? f : L.lo.poll();
    }

    /** True when no message waits on any link (update data may then be offered). */
    public synchronized boolean idle() { for (Link L : links.values()) if (!L.hi.isEmpty()) return false; return true; }

    // ───────────────────────────────────────── sending

    /** This device sends a new message to everyone around. Returns its id (hex) or null if it is too big. */
    public synchronized String send(int type, byte[] data) {
        if (data == null || data.length == 0 || data.length > MAX_MSG) return null;
        byte[] id = idOf(data);
        String k = hex(id);
        if (seen.containsKey(k)) return k;
        if (!host.accept(type, data)) return null;
        seen.put(k, host.now());
        if (type == T_MSG) keep(new Msg(type, TTL, id, data, host.now()));
        for (Link L : links.values()) { queue(L, type, TTL, id, data); host.kick(L.id); }
        return k;
    }

    /** Send only to one neighbour (update offers and blocks), never relayed further. */
    public synchronized void sendTo(int link, int type, byte[] data) {
        Link L = links.get(link);
        if (L == null || data == null || data.length == 0 || data.length > MAX_MSG) return;
        queue(L, type, 0, idOf(data), data);
        host.kick(link);
    }

    private void queue(Link L, int type, int ttl, byte[] id, byte[] data) {
        int room = L.frame - HDR, n = (data.length + room - 1) / room;
        if (n > MAX_PARTS) return;
        ArrayDeque<byte[]> q = type == T_BUNDLE ? L.lo : L.hi;
        for (int i = 0; i < n; i++) {
            int off = i * room, len = Math.min(room, data.length - off);
            byte[] f = new byte[HDR + len];
            f[0] = (byte) MAGIC; f[1] = VERSION; f[2] = (byte) type; f[3] = (byte) ttl;
            System.arraycopy(id, 0, f, 4, 8);
            f[12] = (byte) (i >> 8); f[13] = (byte) i; f[14] = (byte) (n >> 8); f[15] = (byte) n;
            System.arraycopy(data, off, f, HDR, len);
            q.add(f);
        }
    }

    // ───────────────────────────────────────── receiving

    /** A frame arrived from a neighbour. Anything malformed is dropped silently. The whole message is handed to the
     *  device outside this object's lock, so the app may call back into it (no lock-order deadlock). */
    public void onFrame(int linkId, byte[] f) {
        Object[] got;
        synchronized (this) { got = take(linkId, f); }
        if (got != null) host.deliver((Integer) got[0], (byte[]) got[1], linkId);
    }

    private Object[] take(int linkId, byte[] f) {
        Link L = links.get(linkId);
        if (L == null || f == null || f.length < HDR + 1 || (f[0] & 0xFF) != MAGIC || f[1] != VERSION) return null;
        int type = f[2] & 0xFF, ttl = Math.min(TTL, f[3] & 0xFF);
        if (type < T_MSG || type > T_BUNDLE) return null;
        int idx = ((f[12] & 0xFF) << 8) | (f[13] & 0xFF), n = ((f[14] & 0xFF) << 8) | (f[15] & 0xFF);
        if (n < 1 || n > MAX_PARTS || idx >= n) return null;
        byte[] id = new byte[8];
        System.arraycopy(f, 4, id, 0, 8);
        String k = hex(id);
        if (type == T_MSG && seen.containsKey(k)) return null;
        byte[] part = new byte[f.length - HDR];
        System.arraycopy(f, HDR, part, 0, part.length);
        byte[] whole;
        if (n == 1) whole = part;
        else {
            String pk = linkId + "/" + k;
            Partial p = partials.get(pk);
            if (p == null) {
                prunePartials();
                if (partials.size() >= PARTIALS_MAX) return null;
                p = new Partial(type, ttl, n, host.now());
                partials.put(pk, p);
            }
            if (p.count != n || p.type != type || p.parts[idx] != null) return null;
            p.parts[idx] = part; p.got++; p.size += part.length;
            if (p.size > MAX_MSG) { partials.remove(pk); return null; }
            if (p.got < n) return null;
            partials.remove(pk);
            whole = new byte[p.size];
            int o = 0;
            for (byte[] b : p.parts) { System.arraycopy(b, 0, whole, o, b.length); o += b.length; }
        }
        if (whole.length > MAX_MSG || !eq8(idOf(whole), id)) return null;   // changed or badly joined on the way
        long t = host.now();
        if (t - L.winAt > 60000) { L.winAt = t; L.winN = 0; }
        if (++L.winN > PER_LINK_PER_MIN) return null;                      // a neighbour flooding us
        if (type == T_MSG) {
            if (seen.containsKey(k)) return null;
            seen.put(k, t);
            if (!host.accept(type, whole)) return null;
            keep(new Msg(type, ttl, id, whole, t));
            if (ttl > 0) for (Link o : links.values()) if (o.id != linkId) { queue(o, type, ttl - 1, id, whole); host.kick(o.id); }
        }
        return new Object[] { type, whole };
    }

    // ───────────────────────────────────────── kept messages

    private void keep(Msg m) {
        store.put(hex(m.id), m);
        storeBytes += m.data.length;
        prune();
    }

    private void prune() {
        long t = host.now();
        Iterator<Msg> it = store.values().iterator();
        while (it.hasNext()) {
            Msg m = it.next();
            if (store.size() <= STORE_MAX && storeBytes <= STORE_BYTES && t - m.at <= STORE_AGE) break;
            storeBytes -= m.data.length; it.remove();
        }
    }

    private void prunePartials() {
        long t = host.now();
        Iterator<Partial> it = partials.values().iterator();
        while (it.hasNext()) if (t - it.next().at > PARTIAL_AGE) it.remove();
    }

    public synchronized int kept() { return store.size(); }

    /** The kept messages, oldest first (the page asks for them when it opens). */
    public synchronized List<byte[]> keptMessages() {
        prune();
        List<byte[]> out = new ArrayList<>();
        for (Msg m : store.values()) out.add(m.data);
        return out;
    }

    // ───────────────────────────────────────── helpers

    static byte[] idOf(byte[] data) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(data);
            byte[] id = new byte[8];
            System.arraycopy(h, 0, id, 0, 8);
            return id;
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    static boolean eq8(byte[] a, byte[] b) { int d = 0; for (int i = 0; i < 8; i++) d |= a[i] ^ b[i]; return d == 0; }

    static String hex(byte[] b) {
        char[] c = new char[b.length * 2];
        String h = "0123456789abcdef";
        for (int i = 0; i < b.length; i++) { c[i * 2] = h.charAt((b[i] >> 4) & 15); c[i * 2 + 1] = h.charAt(b[i] & 15); }
        return new String(c);
    }
}
