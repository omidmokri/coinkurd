// Entekhab nearby mesh: the site update from phone to phone — Author: Omid Dabbaghchi Mokri
// Licence: GNU GPL v3 or later (see LICENSE), author attribution kept.
package net.entekhab.app;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.math.BigInteger;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.ECFieldFp;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPublicKeySpec;
import java.security.spec.EllipticCurve;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;

/**
 * The saved copy of the site (pages, scripts, today's prices) travels from phone to phone with no internet.
 * The site signs each copy (scripts/mesh_bundle.py, ECDSA P-256); the app only accepts a copy signed with the key
 * below and whose every file matches its SHA-256, so a stranger nearby cannot slip in a fake site.
 * Owner's rule (Dec 22): what people send always goes first; update data only moves when no message is waiting.
 *
 * Wire (MeshCore types, between two neighbours only, never passed further):
 *   HAVE {"v":N}                    on every new link, when this device has a copy
 *   WANT {"m":1} | {"h":"<sha256>"} ask for the signed list, or for one file
 *   BUNDLE 0x00 len(2) sig list     the signed list
 *   BUNDLE 0x01 hash(32) off(4) total(4) bytes   one piece of one gzip file
 */
final class MeshUpdate {

    /** The site's update key (public half; the private half is only in the site's publishing job). Empty = off. */
    static final String PUB = "f684999af0ee6fadcb5fd1fdd5a365b80ba52825a03437c5fd0eaef1e2a5ed2d1e1f0e6cf055c64da448efb3c16acec0446039e1861c1568a7e3a73d4e66b24b";
    static final String BASE = "https://entekhab.net/offline/mesh/";
    static final int MAX_FILES = 300, CHUNK = 60000;
    static final long MAX_FILE = 3L << 20, MAX_TOTAL = 12L << 20;
    static final Pattern PATH = Pattern.compile("^/[a-z0-9/._-]{0,160}$");

    static final class Manifest {
        long v; byte[] raw, sig; final LinkedHashMap<String, String[]> files = new LinkedHashMap<>(); // hash -> {path, n, z, type}
    }

    /** The app side (MeshService): told when a newer copy is complete. Null in tests (no fetching from the site). */
    interface Owner { void updChanged(); }

    private final Owner svc;
    private final MeshCore core;
    private final File dir, fdir;
    private Manifest cur, want;
    private int wantFrom = -1;
    private long wantAt;
    private String getting;                 // the hash being received
    private ByteArrayOutputStream part;
    private final Map<Integer, List<String>> serve = new HashMap<>();   // link -> hashes it asked for (or "m")
    private final Map<Integer, long[]> serving = new HashMap<>();       // link -> {offset} of the file being sent
    private final Set<Integer> haveNewer = new HashSet<>();
    private final Set<Integer> links = new HashSet<>();
    private final Set<String> checked = new HashSet<>();               // own files proven whole before they are served
    private int badFrom;                                                // damaged files from the current neighbour
    private long fetchedAt;
    private volatile boolean fetching;

    MeshUpdate(Owner s, MeshCore core, File dir) {
        this.svc = s; this.core = core; this.dir = dir; this.fdir = new File(dir, "f");
    }

    // ───────────────────────────────────────── the saved copy

    void load() {
        fdir.mkdirs();
        try {
            byte[] m = read(new File(dir, "m.json")), g = read(new File(dir, "m.sig"));
            Manifest x = parse(m, g);
            if (x != null && complete(x)) cur = x;
        } catch (Exception ignored) { }
    }

    long version() { return cur == null ? 0 : cur.v; }

    private boolean complete(Manifest m) {
        for (String h : m.files.keySet()) if (!new File(fdir, h + ".gz").isFile()) return false;
        return true;
    }

    /** Check the signature and the list; null if anything is wrong. */
    static Manifest parse(byte[] raw, byte[] sig) {
        if (raw == null || sig == null || raw.length > 200000 || !verify(raw, sig)) return null;
        try {
            String s = new String(raw, StandardCharsets.UTF_8);
            Manifest m = new Manifest();
            m.raw = raw; m.sig = sig;
            Matcher v = Pattern.compile("\"v\":(\\d{9,11})").matcher(s);
            if (!v.find()) return null;
            m.v = Long.parseLong(v.group(1));
            Matcher f = Pattern.compile("\\{\"h\":\"([0-9a-f]{64})\",\"n\":(\\d{1,8}),\"p\":\"([^\"\\\\]{1,170})\",\"t\":\"([a-z0-9/+.;= -]{1,60})\",\"z\":(\\d{1,8})\\}").matcher(s);
            long total = 0;
            while (f.find()) {
                String p = f.group(3);
                long n = Long.parseLong(f.group(2)), z = Long.parseLong(f.group(5));
                if (!PATH.matcher(p).matches() || p.contains("..") || n > MAX_FILE || z > MAX_FILE) return null;
                total += n;
                m.files.put(f.group(1), new String[] { p, Long.toString(n), Long.toString(z), f.group(4) });
            }
            if (m.files.isEmpty() || m.files.size() > MAX_FILES || total > MAX_TOTAL) return null;
            return m;
        } catch (Exception e) { return null; }
    }

    // ───────────────────────────────────────── signature (P-256, the key above)

    static final BigInteger P = new BigInteger("ffffffff00000001000000000000000000000000ffffffffffffffffffffffff", 16);
    static final BigInteger A = new BigInteger("ffffffff00000001000000000000000000000000fffffffffffffffffffffffc", 16);
    static final BigInteger B = new BigInteger("5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b", 16);
    static final BigInteger GX = new BigInteger("6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296", 16);
    static final BigInteger GY = new BigInteger("4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5", 16);
    static final BigInteger N = new BigInteger("ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551", 16);
    static String pubKey = PUB;             // tests set their own key

    static boolean verify(byte[] msg, byte[] p1363) {
        try {
            if (pubKey.length() != 128 || p1363.length != 64) return false;
            ECParameterSpec spec = new ECParameterSpec(new EllipticCurve(new ECFieldFp(P), A, B), new ECPoint(GX, GY), N, 1);
            PublicKey pk = KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(
                    new ECPoint(new BigInteger(pubKey.substring(0, 64), 16), new BigInteger(pubKey.substring(64), 16)), spec));
            Signature s = Signature.getInstance("SHA256withECDSA");
            s.initVerify(pk);
            s.update(msg);
            return s.verify(der(p1363));
        } catch (Exception e) { return false; }
    }

    static byte[] der(byte[] rs) {
        byte[] r = int2(rs, 0), s = int2(rs, 32);
        byte[] out = new byte[6 + r.length + s.length];
        out[0] = 0x30; out[1] = (byte) (4 + r.length + s.length);
        out[2] = 0x02; out[3] = (byte) r.length; System.arraycopy(r, 0, out, 4, r.length);
        out[4 + r.length] = 0x02; out[5 + r.length] = (byte) s.length; System.arraycopy(s, 0, out, 6 + r.length, s.length);
        return out;
    }

    private static byte[] int2(byte[] b, int off) {
        int i = off; while (i < off + 31 && b[i] == 0) i++;
        int len = off + 32 - i; boolean pad = (b[i] & 0x80) != 0;
        byte[] o = new byte[len + (pad ? 1 : 0)];
        System.arraycopy(b, i, o, pad ? 1 : 0, len);
        return o;
    }

    // ───────────────────────────────────────── online: fetch the newest copy from the site

    void tick() {
        long t = System.currentTimeMillis();
        if (svc != null && !fetching && pubKey.length() == 128 && t - fetchedAt > 3 * 3600 * 1000L) {
            fetchedAt = t; fetching = true;
            new Thread(new Runnable() { @Override public void run() { try { fetch(); } finally { fetching = false; } } }, "mesh-fetch").start();
        }
        if (want != null && t - wantAt > 60000) {                       // a neighbour went quiet: ask another
            wantAt = t; getting = null; part = null;
            for (int l : haveNewer) { wantFrom = l; askNext(); break; }
        }
        for (int l : new ArrayList<>(serve.keySet())) idle(l);
    }

    private void fetch() {
        try {
            byte[] m = get(BASE + "m.json", 200000), g = get(BASE + "m.sig", 200);
            Manifest x = parse(m, b64(g));
            if (x == null || (cur != null && x.v <= cur.v)) return;
            for (Map.Entry<String, String[]> e : x.files.entrySet()) {
                File f = new File(fdir, e.getKey() + ".gz");
                if (f.isFile()) continue;
                byte[] z = get(BASE + "f/" + e.getKey() + ".gz", (int) MAX_FILE);
                if (!fileOk(e.getKey(), z, Long.parseLong(e.getValue()[1]))) return;
                write(f, z);
            }
            synchronized (this) { commit(x); }
        } catch (Exception ignored) { }
    }

    private static byte[] get(String url, int max) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setInstanceFollowRedirects(false);
        try {
            if (c.getResponseCode() != 200) throw new IllegalStateException();
            return readAll(c.getInputStream(), max);
        } finally { c.disconnect(); }
    }

    // ───────────────────────────────────────── between neighbours

    synchronized void linkUp(int link) {
        links.add(link);
        if (cur != null) core.sendTo(link, MeshCore.T_HAVE, ("{\"v\":" + cur.v + "}").getBytes(StandardCharsets.UTF_8));
    }

    synchronized void linkDown(int link) {
        links.remove(link);
        serve.remove(link); serving.remove(link); haveNewer.remove(link);
        if (link == wantFrom) { wantFrom = -1; getting = null; part = null; for (int l : haveNewer) { wantFrom = l; askNext(); break; } }
    }

    synchronized void onData(int type, byte[] d, int from) {
        try {
            if (type == MeshCore.T_HAVE) {
                Matcher v = Pattern.compile("^\\{\"v\":(\\d{9,11})\\}$").matcher(new String(d, StandardCharsets.UTF_8));
                if (!v.find() || pubKey.length() != 128) return;
                long nv = Long.parseLong(v.group(1));
                if (nv <= version()) return;
                if (want != null && nv <= want.v) {
                    if (nv == want.v) { haveNewer.add(from); if (wantFrom < 0) { wantFrom = from; wantAt = System.currentTimeMillis(); askNext(); } }
                    return;
                }
                haveNewer.add(from);
                if (wantFrom < 0 || want == null) { wantFrom = from; wantAt = System.currentTimeMillis(); core.sendTo(from, MeshCore.T_WANT, "{\"m\":1}".getBytes(StandardCharsets.UTF_8)); }
            } else if (type == MeshCore.T_WANT) {
                String s = new String(d, StandardCharsets.UTF_8);
                Matcher h = Pattern.compile("^\\{\"h\":\"([0-9a-f]{64})\"\\}$").matcher(s);
                List<String> q = serve.get(from);
                if (q == null) { q = new ArrayList<>(); serve.put(from, q); }
                if (s.equals("{\"m\":1}") && cur != null) { if (!q.contains("m")) q.add(0, "m"); }
                else if (h.find() && cur != null && cur.files.containsKey(h.group(1)) && q.size() < MAX_FILES && !q.contains(h.group(1))) q.add(h.group(1));
                idle(from);
            } else if (type == MeshCore.T_BUNDLE && d.length > 0) {
                if (d[0] == 0 && d.length > 3) {
                    int sl = ((d[1] & 0xFF) << 8) | (d[2] & 0xFF);
                    if (sl != 64 || d.length < 3 + sl + 10) return;
                    byte[] sig = new byte[sl], raw = new byte[d.length - 3 - sl];
                    System.arraycopy(d, 3, sig, 0, sl); System.arraycopy(d, 3 + sl, raw, 0, raw.length);
                    Manifest x = parse(raw, sig);
                    if (x == null || x.v <= version() || (want != null && x.v <= want.v)) return;
                    want = x; wantFrom = from; wantAt = System.currentTimeMillis(); getting = null; part = null;
                    askNext();
                } else if (d[0] == 1 && d.length > 41 && want != null) {
                    String h = MeshCore.hex(java.util.Arrays.copyOfRange(d, 1, 33));
                    long off = u32(d, 33), total = u32(d, 37);
                    if (!h.equals(getting) || part == null || off != part.size() || total > MAX_FILE) return;
                    part.write(d, 41, d.length - 41);
                    wantAt = System.currentTimeMillis();
                    if (part.size() > total) { getting = null; part = null; askNext(); return; }
                    if (part.size() < total) return;
                    byte[] z = part.toByteArray(); getting = null; part = null;
                    String[] meta = want.files.get(h);
                    if (meta != null && fileOk(h, z, Long.parseLong(meta[1]))) { write(new File(fdir, h + ".gz"), z); badFrom = 0; }
                    else if (++badFrom >= 2) {                         // this neighbour's copy is damaged: try another
                        haveNewer.remove(wantFrom); wantFrom = -1; badFrom = 0;
                        for (int l : haveNewer) { wantFrom = l; break; }
                    }
                    askNext();
                }
            }
        } catch (Exception ignored) { }
    }

    /** Ask the neighbour for the next file this device lacks; when none is missing, the new copy becomes the current one. */
    private void askNext() {
        if (want == null) return;
        for (String h : want.files.keySet()) {
            if (new File(fdir, h + ".gz").isFile()) continue;
            if (wantFrom < 0) return;
            getting = h; part = new ByteArrayOutputStream();
            core.sendTo(wantFrom, MeshCore.T_WANT, ("{\"h\":\"" + h + "\"}").getBytes(StandardCharsets.UTF_8));
            return;
        }
        commit(want);
        want = null; wantFrom = -1; haveNewer.clear();
    }

    private void commit(Manifest x) {
        try {
            if (cur != null && x.v <= cur.v) return;
            write(new File(dir, "m.json.new"), x.raw);
            write(new File(dir, "m.sig.new"), x.sig);
            new File(dir, "m.json.new").renameTo(new File(dir, "m.json"));
            new File(dir, "m.sig.new").renameTo(new File(dir, "m.sig"));
            cur = x;
            for (int l : links) core.sendTo(l, MeshCore.T_HAVE, ("{\"v\":" + x.v + "}").getBytes(StandardCharsets.UTF_8));   // tell the neighbours already here
            File[] all = fdir.listFiles();                                   // files no copy needs any more
            if (all != null) for (File f : all) { String n = f.getName(); if (n.endsWith(".gz") && !x.files.containsKey(n.substring(0, n.length() - 3))) f.delete(); }
            if (svc != null) svc.updChanged();
        } catch (Exception ignored) { }
    }

    /** A link has nothing waiting: if no message waits on ANY link, send this neighbour the next piece it asked for. */
    synchronized void idle(int link) {
        List<String> q = serve.get(link);
        if (q == null || q.isEmpty() || cur == null || !core.idle()) return;
        String h = q.get(0);
        try {
            if (h.equals("m")) {
                byte[] out = new byte[3 + cur.sig.length + cur.raw.length];
                out[0] = 0; out[1] = (byte) (cur.sig.length >> 8); out[2] = (byte) cur.sig.length;
                System.arraycopy(cur.sig, 0, out, 3, cur.sig.length);
                System.arraycopy(cur.raw, 0, out, 3 + cur.sig.length, cur.raw.length);
                q.remove(0);
                core.sendTo(link, MeshCore.T_BUNDLE, out);
                return;
            }
            byte[] z = read(new File(fdir, h + ".gz"));
            if (z != null && !checked.contains(h)) {
                if (fileOk(h, z, Long.parseLong(cur.files.get(h)[1]))) checked.add(h);
                else { new File(fdir, h + ".gz").delete(); z = null; }      // never pass on a damaged file
            }
            if (z == null) { q.clear(); serving.remove(link); return; }
            long[] off = serving.get(link);
            if (off == null) { off = new long[] { 0 }; serving.put(link, off); }
            int len = (int) Math.min(CHUNK, z.length - off[0]);
            byte[] out = new byte[41 + len];
            out[0] = 1;
            byte[] hb = unhex(h);
            System.arraycopy(hb, 0, out, 1, 32);
            put32(out, 33, off[0]); put32(out, 37, z.length);
            System.arraycopy(z, (int) off[0], out, 41, len);
            off[0] += len;
            if (off[0] >= z.length) { q.remove(0); serving.remove(link); }
            core.sendTo(link, MeshCore.T_BUNDLE, out);
        } catch (Exception e) { q.remove(0); serving.remove(link); }
    }

    // ───────────────────────────────────────── for the page (it puts the files into the site's own offline store)

    String stateJson() { return "\"uv\":" + version() + ",\"ug\":" + (want == null ? 0 : want.v); }

    synchronized String manifestText() { return cur == null ? null : new String(cur.raw, StandardCharsets.UTF_8); }
    synchronized byte[] manifestSig() { return cur == null ? null : cur.sig; }

    /** One file of the current copy, unzipped and checked again, or null. */
    synchronized byte[] fileRaw(String h) {
        if (cur == null || !cur.files.containsKey(h)) return null;
        long n = Long.parseLong(cur.files.get(h)[1]);
        byte[] raw = unzip(read(new File(fdir, h + ".gz")), n);
        try { return raw != null && raw.length == n && MeshCore.hex(MessageDigest.getInstance("SHA-256").digest(raw)).equals(h) ? raw : null; }
        catch (Exception e) { return null; }
    }

    // ───────────────────────────────────────── helpers

    static boolean fileOk(String hash, byte[] gz, long n) {
        byte[] raw = unzip(gz, n);
        if (raw == null || raw.length != n) return false;
        try { return MeshCore.hex(MessageDigest.getInstance("SHA-256").digest(raw)).equals(hash); } catch (Exception e) { return false; }
    }

    static byte[] unzip(byte[] gz, long n) {
        if (gz == null) return null;
        try (InputStream in = new GZIPInputStream(new java.io.ByteArrayInputStream(gz))) { return readAll(in, (int) Math.min(n + 1, MAX_FILE + 1)); }
        catch (Exception e) { return null; }
    }

    static byte[] readAll(InputStream in, int max) throws Exception {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[16384]; int r;
        while ((r = in.read(buf)) > 0) { b.write(buf, 0, r); if (b.size() > max) throw new IllegalStateException("too big"); }
        return b.toByteArray();
    }

    static byte[] read(File f) {
        if (!f.isFile() || f.length() > MAX_FILE + 1) return null;
        try (InputStream in = new FileInputStream(f)) { return readAll(in, (int) MAX_FILE + 1); } catch (Exception e) { return null; }
    }

    static void write(File f, byte[] b) throws Exception { try (FileOutputStream o = new FileOutputStream(f)) { o.write(b); } }

    static final String B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

    /** base64 (standard alphabet) both ways, the same on every Android version */
    static String b64e(byte[] b) {
        StringBuilder o = new StringBuilder((b.length + 2) / 3 * 4);
        for (int i = 0; i < b.length; i += 3) {
            int n = (b[i] & 0xFF) << 16 | (i + 1 < b.length ? (b[i + 1] & 0xFF) << 8 : 0) | (i + 2 < b.length ? b[i + 2] & 0xFF : 0);
            o.append(B64.charAt(n >> 18 & 63)).append(B64.charAt(n >> 12 & 63))
             .append(i + 1 < b.length ? B64.charAt(n >> 6 & 63) : '=').append(i + 2 < b.length ? B64.charAt(n & 63) : '=');
        }
        return o.toString();
    }

    static byte[] b64(byte[] s) {
        if (s == null) return null;
        String t = new String(s, StandardCharsets.US_ASCII).trim().replace("=", "");
        if (t.length() > 400000) return null;
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        int acc = 0, bits = 0;
        for (int i = 0; i < t.length(); i++) {
            int v = B64.indexOf(t.charAt(i));
            if (v < 0) return null;
            acc = acc << 6 | v; bits += 6;
            if (bits >= 8) { bits -= 8; o.write(acc >> bits & 0xFF); }
        }
        return o.toByteArray();
    }

    static long u32(byte[] b, int o) { return ((long) (b[o] & 0xFF) << 24) | ((b[o + 1] & 0xFF) << 16) | ((b[o + 2] & 0xFF) << 8) | (b[o + 3] & 0xFF); }
    static void put32(byte[] b, int o, long v) { b[o] = (byte) (v >> 24); b[o + 1] = (byte) (v >> 16); b[o + 2] = (byte) (v >> 8); b[o + 3] = (byte) v; }
    static byte[] unhex(String h) { byte[] b = new byte[h.length() / 2]; for (int i = 0; i < b.length; i++) b[i] = (byte) Integer.parseInt(h.substring(i * 2, i * 2 + 2), 16); return b; }
}
