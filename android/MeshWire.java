// Entekhab nearby mesh: the wire fixture shared with the Windows app — Author: Omid Dabbaghchi Mokri
// Writes the frames of two fixed messages (tests/data/mesh-frames.txt); the Windows test must produce the very same
// bytes and read these back, so phones and laptops are proven to speak one protocol.
// Run: java -cp /tmp/mt net.entekhab.app.MeshWire ../tests/data/mesh-events.txt ../tests/data/mesh-frames.txt
package net.entekhab.app;

import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;

public final class MeshWire {
    static byte[] fixed() { byte[] b = new byte[5000]; for (int i = 0; i < b.length; i++) b[i] = (byte) ((i * 7) % 251); return b; }

    public static void main(String[] a) throws Exception {
        byte[] ev = Files.readAllLines(Paths.get(a[0]), StandardCharsets.UTF_8).get(0).getBytes(StandardCharsets.UTF_8);
        final List<byte[]> out = new ArrayList<>();
        MeshCore core = new MeshCore(new MeshCore.Host() {
            public void kick(int l) { }
            public void deliver(int t, byte[] d, int f) { }
            public boolean accept(int t, byte[] d) { return true; }
            public long now() { return 1797972819000L; }
        });
        core.linkUp(1, 100);
        core.send(MeshCore.T_MSG, ev);
        core.sendTo(1, MeshCore.T_BUNDLE, fixed());
        byte[] f;
        while ((f = core.poll(1)) != null) out.add(f);
        try (PrintWriter w = new PrintWriter(a[1], "UTF-8")) { for (byte[] x : out) w.println(MeshCore.hex(x)); }
        System.out.println("wrote " + out.size() + " frames");
    }
}
