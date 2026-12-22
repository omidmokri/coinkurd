// Entekhab nearby mesh tests — Author: Omid Dabbaghchi Mokri
// Run: javac -d /tmp/mt MeshCore.java MeshEvent.java MeshEventTest.java && java -cp /tmp/mt net.entekhab.app.MeshEventTest ../tests/data/mesh-events.txt
package net.entekhab.app;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.List;

/** Real events signed by the site's chat code (tests/data/mesh-events.txt) must pass; any change must fail. */
public final class MeshEventTest {
    public static void main(String[] a) throws Exception {
        List<String> lines = Files.readAllLines(Paths.get(a[0]), StandardCharsets.UTF_8);
        int pass = 0, fail = 0;
        long now = 1797972819L + 30;
        for (String l : lines) {
            if (l.trim().isEmpty()) continue;
            byte[] b = l.getBytes(StandardCharsets.UTF_8);
            if (MeshEvent.check(b, now) != null) pass++; else { fail++; System.out.println("FAIL real event refused: " + l.substring(0, 80)); }
            String changed = l.replaceFirst("\"content\":\"", "\"content\":\"x");
            if (MeshEvent.check(changed.getBytes(StandardCharsets.UTF_8), now) == null) pass++; else { fail++; System.out.println("FAIL changed event passed"); }
            String extra = l.replaceFirst("\\{", "{\"x\":\"1\",");
            if (MeshEvent.check(extra.getBytes(StandardCharsets.UTF_8), now) == null) pass++; else { fail++; System.out.println("FAIL extra field passed"); }
            if (MeshEvent.check(b, 1700000000L) == null) pass++; else { fail++; System.out.println("FAIL future event passed"); }
        }
        String[] junk = { "", "{}", "[1,2]", "{\"id\":1}", "not json at all, just some words to be long enough ..............................................................." };
        for (String j : junk) if (MeshEvent.check(j.getBytes(StandardCharsets.UTF_8), now) == null) pass++; else { fail++; System.out.println("FAIL junk passed: " + j); }
        System.out.println("mesh events: " + pass + " passed, " + fail + " failed");
        if (fail > 0) System.exit(1);
    }
}
