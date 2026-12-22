// Entekhab nearby mesh: site copy from phone to phone, tests — Author: Omid Dabbaghchi Mokri
// Run by tests/mesh_update_test.sh (it makes a signed copy with a throwaway key first).
package net.entekhab.app;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class MeshUpdateTest {
    static long clock = 1797972819000L;
    static int pass, fail;
    static void check(String w, boolean ok) { if (ok) pass++; else { fail++; System.out.println("FAIL " + w); } }

    static final class Node implements MeshCore.Host {
        final MeshCore core = new MeshCore(this); MeshUpdate upd; final List<String> got = new ArrayList<>();
        final Map<Integer, Object[]> wires = new HashMap<>(); final List<Integer> order = new ArrayList<>();
        Node(File dir) { upd = new MeshUpdate(null, core, dir); upd.load(); }
        public void kick(int l) { }
        public void deliver(int t, byte[] d, int f) { if (t == MeshCore.T_MSG) got.add(new String(d, StandardCharsets.UTF_8)); else upd.onData(t, d, f); }
        public boolean accept(int t, byte[] d) { return true; }
        public long now() { return clock; }
    }
    static int next = 1;
    static void connect(Node a, Node b) {
        int la = next++, lb = next++;
        a.wires.put(la, new Object[] { b, lb }); b.wires.put(lb, new Object[] { a, la });
        a.core.linkUp(la, 180); b.core.linkUp(lb, 180); a.upd.linkUp(la); b.upd.linkUp(lb);
    }
    /** move frames; when a link has nothing waiting, the update may use it (as MeshService.pump does) */
    static void pump(List<Node> all, int maxFrames, Runnable mid) {
        int moved = 0; boolean any = true;
        while (any && moved < maxFrames) {
            any = false;
            for (Node a : all) for (Map.Entry<Integer, Object[]> e : new ArrayList<>(a.wires.entrySet())) {
                byte[] f = a.core.poll(e.getKey());
                if (f == null) { a.upd.idle(e.getKey()); f = a.core.poll(e.getKey()); }
                if (f == null) continue;
                any = true; moved++; a.order.add(f[2] & 0xFF);
                ((Node) e.getValue()[0]).core.onFrame((Integer) e.getValue()[1], f);
                if (moved == 40 && mid != null) mid.run();
            }
        }
    }

    public static void main(String[] a) throws Exception {
        MeshUpdate.pubKey = a[0];
        File dirA = new File(a[1]), dirB = Files.createTempDirectory("mub").toFile(), dirC = Files.createTempDirectory("muc").toFile();
        final Node A = new Node(dirA), B = new Node(dirB), C = new Node(dirC);
        check("A has the signed copy", A.upd.version() > 0);
        check("B has none", B.upd.version() == 0);
        connect(A, B);
        final int[] msgAt = { -1 };
        pump(List.of(A, B), 100000, new Runnable() { public void run() { msgAt[0] = A.order.size(); A.core.send(MeshCore.T_MSG, "a person's message sent in the middle".getBytes(StandardCharsets.UTF_8)); } });
        check("B now has the same copy", B.upd.version() == A.upd.version());
        check("B got the person's message", B.got.contains("a person's message sent in the middle"));
        int firstMsgAfter = -1, lastMsg = -1;
        for (int i = msgAt[0]; i < A.order.size(); i++) if (A.order.get(i) == MeshCore.T_MSG) { if (firstMsgAfter < 0) firstMsgAfter = i; lastMsg = i; }
        boolean noBundleBetween = true;
        for (int i = msgAt[0]; i < lastMsg; i++) if (A.order.get(i) == MeshCore.T_BUNDLE) noBundleBetween = false;
        check("the person's message went out before any more update data", firstMsgAfter == msgAt[0] && noBundleBetween);
        String text = A.upd.manifestText();
        String h = text.replaceAll("(?s).*?\"h\":\"([0-9a-f]{64})\".*", "$1");
        byte[] ra = A.upd.fileRaw(h), rb = B.upd.fileRaw(h);
        check("a file is the same on both", ra != null && rb != null && java.util.Arrays.equals(ra, rb));

        // no update data while a person's message waits on ANY link
        Node D = new Node(Files.createTempDirectory("mud").toFile()), E = new Node(Files.createTempDirectory("mue").toFile());
        connect(B, D); connect(B, E);
        int lbe = -1; for (Map.Entry<Integer, Object[]> en : B.wires.entrySet()) if (en.getValue()[0] == E) lbe = en.getKey();
        B.core.send(MeshCore.T_MSG, new byte[40000]);                 // a big message waiting for D and E
        int bundlesBefore = 0; for (int t : B.order) if (t == MeshCore.T_BUNDLE) bundlesBefore++;
        for (Map.Entry<Integer, Object[]> en : B.wires.entrySet()) B.upd.idle(en.getKey());
        int lo = 0; byte[] f; List<byte[]> held = new ArrayList<>();
        while ((f = B.core.poll(lbe)) != null) { if ((f[2] & 0xFF) == MeshCore.T_BUNDLE) lo++; held.add(f); }
        check("no update piece is queued while a message waits elsewhere", lo == 0);

        // a copy signed with another key is refused
        String good = MeshUpdate.pubKey;
        MeshUpdate.pubKey = good.substring(0, 126) + (good.endsWith("0") ? "1" : "0") + good.substring(127, 128);
        Node F = new Node(dirA);
        check("a copy that does not match the key is not loaded", F.upd.version() == 0);
        MeshUpdate.pubKey = good;

        // a damaged file is refused and the copy is not switched
        File dirG = Files.createTempDirectory("mug").toFile();
        Node G = new Node(dirG);
        File[] fs = new File(dirA, "f").listFiles();
        File victim = fs[0]; byte[] orig = Files.readAllBytes(victim.toPath()); byte[] bad = orig.clone(); bad[bad.length / 2] ^= 0x55;
        Files.write(victim.toPath(), bad);
        Node A2 = new Node(dirA);              // loads the list (files present), serves the damaged one
        connect(A2, G);
        pump(List.of(A2, G), 100000, null);
        check("a damaged file stops the copy from being taken", G.upd.version() == 0);
        check("and the phone that had it stops passing it on", !victim.exists());

        System.out.println("mesh update: " + pass + " passed, " + fail + " failed");
        if (fail > 0) System.exit(1);
    }
}
