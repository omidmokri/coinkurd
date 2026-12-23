// Entekhab nearby mesh — Author: Omid Dabbaghchi Mokri
// Licence: GNU GPL v3 or later (see LICENSE), author attribution kept.
// The same check as android/MeshEvent.java: a well-formed chat event whose id is the SHA-256 of its content.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace Entekhab
{
    public sealed class MeshEvent
    {
        static readonly int[] Kinds = { 0, 1, 3, 6, 7, 42, 1059, 20000, 20001 };
        public string Id, Pubkey, Sig, Content;
        public long CreatedAt;
        public int Kind;
        public List<List<string>> Tags = new List<List<string>>();

        public static MeshEvent Check(byte[] utf8, long nowSec)
        {
            try
            {
                if (utf8 == null || utf8.Length < 100 || utf8.Length > MeshCore.MAX_MSG) return null;
                var p = new P(new UTF8Encoding(false, true).GetString(utf8));
                var e = new MeshEvent();
                p.Ws(); p.Eat('{');
                bool first = true; int got = 0;
                while (true)
                {
                    p.Ws();
                    if (p.Peek() == '}') { p.I++; break; }
                    if (!first) { p.Eat(','); p.Ws(); }
                    first = false;
                    var k = p.Str(); p.Ws(); p.Eat(':'); p.Ws();
                    switch (k)
                    {
                        case "id": e.Id = p.Str(); got |= 1; break;
                        case "pubkey": e.Pubkey = p.Str(); got |= 2; break;
                        case "sig": e.Sig = p.Str(); got |= 4; break;
                        case "content": e.Content = p.Str(); got |= 8; break;
                        case "created_at": e.CreatedAt = p.Num(); got |= 16; break;
                        case "kind": e.Kind = (int)p.Num(); got |= 32; break;
                        case "tags": e.Tags = p.TagList(); got |= 64; break;
                        default: return null;
                    }
                }
                p.Ws();
                if (p.I != p.S.Length || got != 127) return null;
                if (!Hex(e.Id, 64) || !Hex(e.Pubkey, 64) || !Hex(e.Sig, 128)) return null;
                if (Array.IndexOf(Kinds, e.Kind) < 0 || e.CreatedAt < 1_600_000_000L || e.CreatedAt > nowSec + 600) return null;
                if (e.Tags.Count > 64) return null;
                using (var sha = SHA256.Create())
                    return MeshCore.Hex(sha.ComputeHash(Encoding.UTF8.GetBytes(e.Serial()))) == e.Id ? e : null;
            }
            catch { return null; }
        }

        /// [0,pubkey,created_at,kind,tags,content] written as JSON.stringify writes it.
        string Serial()
        {
            var b = new StringBuilder(256 + Content.Length);
            b.Append("[0,"); Q(b, Pubkey); b.Append(',').Append(CreatedAt.ToString(CultureInfo.InvariantCulture)).Append(',').Append(Kind.ToString(CultureInfo.InvariantCulture)).Append(",[");
            for (int i = 0; i < Tags.Count; i++)
            {
                if (i > 0) b.Append(',');
                b.Append('[');
                for (int j = 0; j < Tags[i].Count; j++) { if (j > 0) b.Append(','); Q(b, Tags[i][j]); }
                b.Append(']');
            }
            b.Append("],"); Q(b, Content); b.Append(']');
            return b.ToString();
        }

        static void Q(StringBuilder b, string s)
        {
            b.Append('"');
            for (int i = 0; i < s.Length; i++)
            {
                char c = s[i];
                switch (c)
                {
                    case '"': b.Append("\\\""); break;
                    case '\\': b.Append("\\\\"); break;
                    case '\b': b.Append("\\b"); break;
                    case '\f': b.Append("\\f"); break;
                    case '\n': b.Append("\\n"); break;
                    case '\r': b.Append("\\r"); break;
                    case '\t': b.Append("\\t"); break;
                    default:
                        bool lone = char.IsSurrogate(c) && !(char.IsHighSurrogate(c) && i + 1 < s.Length && char.IsLowSurrogate(s[i + 1]))
                                    && !(char.IsLowSurrogate(c) && i > 0 && char.IsHighSurrogate(s[i - 1]));
                        if (c < 0x20 || lone) b.Append("\\u").Append(((int)c).ToString("x4"));
                        else b.Append(c);
                        break;
                }
            }
            b.Append('"');
        }

        static bool Hex(string s, int n)
        {
            if (s == null || s.Length != n) return false;
            foreach (var c in s) if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return false;
            return true;
        }

        sealed class P
        {
            public readonly string S; public int I;
            public P(string s) { S = s; }
            public char Peek() { if (I >= S.Length) throw new FormatException(); return S[I]; }
            public void Ws() { while (I < S.Length && " \t\n\r".IndexOf(S[I]) >= 0) I++; }
            public void Eat(char c) { if (Peek() != c) throw new FormatException(); I++; }
            public long Num()
            {
                int st = I;
                if (Peek() == '-') I++;
                while (I < S.Length && S[I] >= '0' && S[I] <= '9') I++;
                if (I == st || I - st > 16) throw new FormatException();
                return long.Parse(S.Substring(st, I - st), CultureInfo.InvariantCulture);
            }
            public string Str()
            {
                Eat('"');
                var b = new StringBuilder();
                while (true)
                {
                    char c = Peek(); I++;
                    if (c == '"') return b.ToString();
                    if (c < 0x20) throw new FormatException();
                    if (c != '\\') { b.Append(c); continue; }
                    char e = Peek(); I++;
                    switch (e)
                    {
                        case '"': b.Append('"'); break;
                        case '\\': b.Append('\\'); break;
                        case '/': b.Append('/'); break;
                        case 'b': b.Append('\b'); break;
                        case 'f': b.Append('\f'); break;
                        case 'n': b.Append('\n'); break;
                        case 'r': b.Append('\r'); break;
                        case 't': b.Append('\t'); break;
                        case 'u':
                            if (I + 4 > S.Length) throw new FormatException();
                            b.Append((char)int.Parse(S.Substring(I, 4), NumberStyles.HexNumber, CultureInfo.InvariantCulture)); I += 4; break;
                        default: throw new FormatException();
                    }
                    if (b.Length > MeshCore.MAX_MSG) throw new FormatException();
                }
            }
            public List<List<string>> TagList()
            {
                var o = new List<List<string>>();
                Eat('['); Ws();
                if (Peek() == ']') { I++; return o; }
                while (true)
                {
                    Ws(); Eat('['); Ws();
                    var t = new List<string>();
                    if (Peek() != ']') while (true) { Ws(); t.Add(Str()); Ws(); if (Peek() == ',') { I++; continue; } break; }
                    Eat(']'); o.Add(t); Ws();
                    if (Peek() == ',') { I++; continue; }
                    Eat(']'); return o;
                }
            }
        }
    }
}
