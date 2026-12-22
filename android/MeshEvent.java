// Entekhab nearby mesh — Author: Omid Dabbaghchi Mokri
// Licence: GNU GPL v3 or later (see LICENSE), author attribution kept.
package net.entekhab.app;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;

/**
 * The check a phone makes before it keeps or passes on a chat message it cannot read (plain Java, tested on any JVM).
 * A message is one signed chat event (the same JSON the site sends to its relays). It must be well formed, of a chat
 * kind, not from the far future, and its id must be the SHA-256 of its content (so nothing in it was changed on the
 * way). The signature itself is checked by the chat page before anything is shown.
 */
public final class MeshEvent {

    static final int[] KINDS = { 0, 1, 3, 6, 7, 42, 1059, 20000, 20001 };

    public String id, pubkey, sig, content;
    public long createdAt;
    public int kind;
    public List<List<String>> tags = new ArrayList<>();

    /** @return the event, or null when it is not a well-formed chat event whose id matches its content. */
    public static MeshEvent check(byte[] utf8, long nowSec) {
        try {
            if (utf8 == null || utf8.length < 100 || utf8.length > MeshCore.MAX_MSG) return null;
            P p = new P(new String(utf8, StandardCharsets.UTF_8));
            MeshEvent e = new MeshEvent();
            p.ws(); p.eat('{');
            boolean first = true; int got = 0;
            while (true) {
                p.ws();
                if (p.peek() == '}') { p.i++; break; }
                if (!first) { p.eat(','); p.ws(); }
                first = false;
                String k = p.str(); p.ws(); p.eat(':'); p.ws();
                switch (k) {
                    case "id": e.id = p.str(); got |= 1; break;
                    case "pubkey": e.pubkey = p.str(); got |= 2; break;
                    case "sig": e.sig = p.str(); got |= 4; break;
                    case "content": e.content = p.str(); got |= 8; break;
                    case "created_at": e.createdAt = p.num(); got |= 16; break;
                    case "kind": e.kind = (int) p.num(); got |= 32; break;
                    case "tags": e.tags = p.tags(); got |= 64; break;
                    default: return null;                      // nothing else belongs in a chat event
                }
            }
            p.ws();
            if (p.i != p.s.length() || got != 127) return null;
            if (!hex(e.id, 64) || !hex(e.pubkey, 64) || !hex(e.sig, 128)) return null;
            boolean kindOk = false;
            for (int k : KINDS) if (k == e.kind) kindOk = true;
            if (!kindOk || e.createdAt < 1_600_000_000L || e.createdAt > nowSec + 600) return null;
            if (e.tags.size() > 64) return null;
            byte[] h = MessageDigest.getInstance("SHA-256").digest(e.serial().getBytes(StandardCharsets.UTF_8));
            return MeshCore.hex(h).equals(e.id) ? e : null;
        } catch (Exception x) {
            return null;
        }
    }

    /** The text whose SHA-256 is the event id: [0,pubkey,created_at,kind,tags,content], written as JSON.stringify writes it. */
    String serial() {
        StringBuilder b = new StringBuilder(256 + content.length());
        b.append("[0,"); q(b, pubkey); b.append(',').append(createdAt).append(',').append(kind).append(",[");
        for (int i = 0; i < tags.size(); i++) {
            if (i > 0) b.append(',');
            b.append('[');
            List<String> t = tags.get(i);
            for (int j = 0; j < t.size(); j++) { if (j > 0) b.append(','); q(b, t.get(j)); }
            b.append(']');
        }
        b.append("],"); q(b, content); b.append(']');
        return b.toString();
    }

    static void q(StringBuilder b, String s) {
        b.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"': b.append("\\\""); break;
                case '\\': b.append("\\\\"); break;
                case '\b': b.append("\\b"); break;
                case '\f': b.append("\\f"); break;
                case '\n': b.append("\\n"); break;
                case '\r': b.append("\\r"); break;
                case '\t': b.append("\\t"); break;
                default:
                    if (c < 0x20) b.append(String.format("\\u%04x", (int) c));
                    else if (Character.isSurrogate(c) && !(Character.isHighSurrogate(c) && i + 1 < s.length() && Character.isLowSurrogate(s.charAt(i + 1)))
                            && !(Character.isLowSurrogate(c) && i > 0 && Character.isHighSurrogate(s.charAt(i - 1)))) {
                        b.append(String.format("\\u%04x", (int) c));       // a lone surrogate, as JSON.stringify writes it
                    } else b.append(c);
            }
        }
        b.append('"');
    }

    static boolean hex(String s, int n) {
        if (s == null || s.length() != n) return false;
        for (int i = 0; i < n; i++) { char c = s.charAt(i); if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return false; }
        return true;
    }

    /** A small strict JSON reader: strings, whole numbers and the tags array only. */
    static final class P {
        final String s; int i;
        P(String s) { this.s = s; }
        char peek() { if (i >= s.length()) throw new IllegalArgumentException(); return s.charAt(i); }
        void ws() { while (i < s.length() && " \t\n\r".indexOf(s.charAt(i)) >= 0) i++; }
        void eat(char c) { if (peek() != c) throw new IllegalArgumentException(); i++; }
        long num() {
            int st = i;
            if (peek() == '-') i++;
            while (i < s.length() && Character.isDigit(s.charAt(i))) i++;
            if (i == st || i - st > 16) throw new IllegalArgumentException();
            return Long.parseLong(s.substring(st, i));
        }
        String str() {
            eat('"');
            StringBuilder b = new StringBuilder();
            while (true) {
                char c = peek(); i++;
                if (c == '"') return b.toString();
                if (c < 0x20) throw new IllegalArgumentException();
                if (c != '\\') { b.append(c); continue; }
                char e = peek(); i++;
                switch (e) {
                    case '"': b.append('"'); break;
                    case '\\': b.append('\\'); break;
                    case '/': b.append('/'); break;
                    case 'b': b.append('\b'); break;
                    case 'f': b.append('\f'); break;
                    case 'n': b.append('\n'); break;
                    case 'r': b.append('\r'); break;
                    case 't': b.append('\t'); break;
                    case 'u':
                        if (i + 4 > s.length()) throw new IllegalArgumentException();
                        b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; break;
                    default: throw new IllegalArgumentException();
                }
                if (b.length() > MeshCore.MAX_MSG) throw new IllegalArgumentException();
            }
        }
        List<List<String>> tags() {
            List<List<String>> out = new ArrayList<>();
            eat('['); ws();
            if (peek() == ']') { i++; return out; }
            while (true) {
                ws(); eat('['); ws();
                List<String> t = new ArrayList<>();
                if (peek() != ']') {
                    while (true) { ws(); t.add(str()); ws(); if (peek() == ',') { i++; continue; } break; }
                }
                eat(']'); out.add(t); ws();
                if (peek() == ',') { i++; continue; }
                eat(']'); return out;
            }
        }
    }
}
