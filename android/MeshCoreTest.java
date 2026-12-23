// Entekhab nearby mesh tests — Author: Omid Dabbaghchi Mokri
// Run: javac -d /tmp/mt MeshCore.java MeshCoreTest.java && java -cp /tmp/mt net.entekhab.app.MeshCoreTest
package net.entekhab.app;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/** Simulated phones joined by simulated Bluetooth links (each link: a frame size, writes in order). */
public final class MeshCoreTest {

    static long clock = 1_000_000;
    static int fails = 0, passes = 0;

    static final class Node implements MeshCore.Host {
        final String name; final MeshCore core = new MeshCore(this);
        final List<String> got = new ArrayList<>(); final List<Integer> gotTypes = new ArrayList<>();
        final Map<Integer, Object[]> wires = new HashMap<>();   // my link id -> {other node, other's link id}
        final List<Integer> order = new ArrayList<>();          // types in the order frames left this node
        Node(String n) { name = n; }
        @Override public void kick(int link) { }
        @Override public void deliver(int type, byte[] data, int from) { gotTypes.add(type); got.add(new String(data, StandardCharsets.UTF_8)); }
        @Override public long now() { return clock; }
        @Override public boolean accept(int type, byte[] data) { return !new String(data, StandardCharsets.UTF_8).startsWith("BAD"); }
    }

    static int nextLink = 1;
    static void connect(Node a, Node b, int frame) {
        int la = nextLink++, lb = nextLink++;
        a.wires.put(la, new Object[] { b, lb }); b.wires.put(lb, new Object[] { a, la });
        a.core.linkUp(la, frame); b.core.linkUp(lb, frame);
    }
    static void cut(Node a, Node b) {
        for (Map.Entry<Integer, Object[]> e : new ArrayList<>(a.wires.entrySet())) if (e.getValue()[0] == b) {
            int la = e.getKey(), lb = (Integer) e.getValue()[1];
            a.wires.remove(la); b.wires.remove(lb); a.core.linkDown(la); b.core.linkDown(lb);
        }
    }
    /** Move every waiting frame across every link until the air is quiet; corrupt = flip a byte in the n-th frame. */
    static int pump(List<Node> all, int corruptNth) {
        int moved = 0, n = 0; boolean any = true;
        while (any) {
            any = false;
            for (Node a : all) for (Map.Entry<Integer, Object[]> e : new ArrayList<>(a.wires.entrySet())) {
                byte[] f = a.core.poll(e.getKey());
                if (f == null) continue;
                any = true; moved++;
                a.order.add(f[2] & 0xFF);
                if (++n == corruptNth) f[f.length - 1] ^= 0x55;
                Node b = (Node) e.getValue()[0];
                b.core.onFrame((Integer) e.getValue()[1], f);
            }
        }
        return moved;
    }
    static void check(String what, boolean ok) { if (ok) passes++; else { fails++; System.out.println("FAIL " + what); } }
    static byte[] b(String s) { return s.getBytes(StandardCharsets.UTF_8); }

    public static void main(String[] a) {
        // 1) a chain A-B-C-D: A and D are never in range of each other
        Node A = new Node("A"), B = new Node("B"), C = new Node("C"), D = new Node("D");
        List<Node> all = List.of(A, B, C, D);
        connect(A, B, 180); connect(B, C, 244); connect(C, D, 20 + 16);
        A.core.send(MeshCore.T_MSG, b("{\"kind\":20000,\"content\":\"سلام از A\"}"));
        pump(all, 0);
        check("chain: D got A's message once", D.got.size() == 1 && D.got.get(0).contains("سلام از A"));
        check("chain: B and C got it once", B.got.size() == 1 && C.got.size() == 1);
        check("chain: the sender does not get its own message", A.got.isEmpty());

        // 2) a big message (a photo part) over small frames, both ways
        StringBuilder sb = new StringBuilder(); Random r = new Random(7);
        while (sb.length() < 60000) sb.append((char) ('a' + r.nextInt(26)));
        String big = sb.toString();
        D.core.send(MeshCore.T_MSG, b(big));
        pump(all, 0);
        check("big: A got the 60 KB message whole", A.got.contains(big));

        // 3) a frame changed on the way: the whole message is dropped, nothing half-made is shown
        int before = B.got.size();
        A.core.send(MeshCore.T_MSG, b("this one is damaged on the way, long enough to need several parts over the link ...................................................................................................................."));
        pump(all, 2);
        check("corrupt: B shows nothing from the damaged message", B.got.size() == before);

        // 4) the same message twice (from two neighbours) is shown once
        Node E = new Node("E"), F = new Node("F"), G = new Node("G");
        List<Node> tri = List.of(E, F, G);
        connect(E, F, 100); connect(F, G, 100); connect(G, E, 100);
        E.core.send(MeshCore.T_MSG, b("triangle"));
        pump(tri, 0);
        check("loop: F and G got it exactly once", F.got.size() == 1 && G.got.size() == 1 && E.got.isEmpty());

        // 5) store and forward: H was away, meets G later and still gets what E said
        Node H = new Node("H");
        connect(G, H, 120);
        pump(List.of(E, F, G, H), 0);
        check("store-and-forward: H got the earlier message", H.got.contains("triangle"));

        // 6) priority: messages leave before update blocks on the same link
        Node P = new Node("P"), Q = new Node("Q");
        connect(P, Q, 120);
        int lpq = P.wires.keySet().iterator().next();
        byte[] blk = new byte[3000];
        P.core.sendTo(lpq, MeshCore.T_BUNDLE, blk);
        P.core.send(MeshCore.T_MSG, b("user message after the update block was queued"));
        pump(List.of(P, Q), 0);
        int firstBundle = P.order.indexOf(MeshCore.T_BUNDLE), lastMsg = P.order.lastIndexOf(MeshCore.T_MSG);
        check("priority: every message frame left before the first update frame", firstBundle > lastMsg && lastMsg >= 0);
        check("priority: the update block still arrived", Q.gotTypes.contains(MeshCore.T_BUNDLE));
        Node R2 = new Node("R2");
        connect(Q, R2, 120);
        pump(List.of(P, Q, R2), 0);
        int lqr = -1; for (Map.Entry<Integer, Object[]> e : Q.wires.entrySet()) if (e.getValue()[0] == R2) lqr = e.getKey();
        Q.core.sendTo(lqr, MeshCore.T_BUNDLE, new byte[500]);
        pump(List.of(P, Q, R2), 0);
        check("update blocks are not relayed further", !P.gotTypes.contains(MeshCore.T_BUNDLE) && R2.gotTypes.contains(MeshCore.T_BUNDLE));
        int r2 = R2.got.size();
        Q.core.send(MeshCore.T_MSG, b("BAD junk"));
        P.core.send(MeshCore.T_MSG, b("BAD from P"));
        pump(List.of(P, Q, R2), 0);
        check("a message the check refuses is neither shown nor passed on", R2.got.size() == r2);

        // 7) junk, foreign frames and wrong sizes are ignored without a crash
        int qBefore = Q.got.size();
        Q.core.onFrame(P.wires.get(lpq) == null ? 0 : (Integer) P.wires.get(lpq)[1], new byte[] { 1, 2, 3 });
        byte[] junk = new byte[40]; junk[0] = (byte) 0xEB; junk[1] = 1; junk[2] = 1; junk[14] = (byte) 0xFF; junk[15] = (byte) 0xFF;
        Q.core.onFrame((Integer) P.wires.get(lpq)[1], junk);
        check("junk: nothing shown", Q.got.size() == qBefore);

        // 8) a neighbour flooding: past the per-minute limit its messages are dropped
        Node X = new Node("X"), Y = new Node("Y");
        connect(X, Y, 200);
        for (int i = 0; i < 400; i++) X.core.send(MeshCore.T_MSG, b("spam " + i));
        pump(List.of(X, Y), 0);
        check("flood: Y kept at most the per-minute limit", Y.got.size() <= MeshCore.PER_LINK_PER_MIN && Y.got.size() > 100);

        // 9) old messages are forgotten after 6 hours (not handed to newcomers)
        clock += 7L * 3600 * 1000;
        Node Z = new Node("Z");
        connect(Y, Z, 200);
        pump(List.of(X, Y, Z), 0);
        check("age: a newcomer does not get 7-hour-old messages", Z.got.isEmpty());

        // 10) a message too big is refused
        check("size: over 96 KB refused", A.core.send(MeshCore.T_MSG, new byte[MeshCore.MAX_MSG + 1]) == null);

        System.out.println("mesh core: " + passes + " passed, " + fails + " failed");
        if (fails > 0) System.exit(1);
    }
}
