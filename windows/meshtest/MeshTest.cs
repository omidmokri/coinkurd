// Entekhab nearby mesh tests (Windows side) — Author: Omid Dabbaghchi Mokri
// Run: dotnet run --project windows/meshtest -- tests/data
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;

namespace Entekhab
{
    static class MeshTest
    {
        static long clock = 1797972819000L;
        static int pass, fail;
        static void Check(string what, bool ok) { if (ok) pass++; else { fail++; Console.WriteLine("FAIL " + what); } }

        sealed class Node : MeshCore.IHost
        {
            public readonly MeshCore Core; public readonly List<string> Got = new List<string>(); public readonly List<int> Types = new List<int>();
            public readonly Dictionary<int, (Node other, int otherLink)> Wires = new Dictionary<int, (Node, int)>();
            public readonly List<int> Order = new List<int>();
            public Node() { Core = new MeshCore(this); }
            public void Kick(int l) { }
            public void Deliver(int t, byte[] d, int f) { Types.Add(t); Got.Add(Encoding.UTF8.GetString(d)); }
            public bool Accept(int t, byte[] d) => !Encoding.UTF8.GetString(d).StartsWith("BAD");
            public long Now() => clock;
        }
        static int next = 1;
        static void Connect(Node a, Node b, int frame) { int la = next++, lb = next++; a.Wires[la] = (b, lb); b.Wires[lb] = (a, la); a.Core.LinkUp(la, frame); b.Core.LinkUp(lb, frame); }
        static void Pump(params Node[] all)
        {
            bool any = true;
            while (any)
            {
                any = false;
                foreach (var a in all) foreach (var w in a.Wires.ToList())
                {
                    var f = a.Core.Poll(w.Key); if (f == null) continue;
                    any = true; a.Order.Add(f[2]); w.Value.other.Core.OnFrame(w.Value.otherLink, f);
                }
            }
        }
        static byte[] B(string s) => Encoding.UTF8.GetBytes(s);
        static byte[] Unhex(string h) { var b = new byte[h.Length / 2]; for (int i = 0; i < b.Length; i++) b[i] = Convert.ToByte(h.Substring(i * 2, 2), 16); return b; }


        sealed class UNode : MeshCore.IHost
        {
            public readonly MeshCore Core; public readonly MeshUpdate U; public readonly List<string> Got = new List<string>();
            public readonly Dictionary<int, (UNode other, int otherLink)> Wires = new Dictionary<int, (UNode, int)>();
            public readonly List<int> Order = new List<int>(); public int Mid = -1;
            public UNode(string dir) { Core = new MeshCore(this); U = new MeshUpdate(Core, dir) { Online = false }; }
            public void Kick(int l) { }
            public void Deliver(int t, byte[] d, int f) { if (t == MeshCore.T_MSG) Got.Add(Encoding.UTF8.GetString(d)); else U.OnData(t, d, f); }
            public bool Accept(int t, byte[] d) => true;
            public long Now() => clock;
        }
        static void ULink(UNode a, UNode b) { int la = next++, lb = next++; a.Wires[la] = (b, lb); b.Wires[lb] = (a, la); a.Core.LinkUp(la, 180); b.Core.LinkUp(lb, 180); a.U.LinkUp(la); b.U.LinkUp(lb); }
        static int UPump(UNode[] all, Action mid)
        {
            int moved = 0; bool any = true;
            while (any && moved < 200000)
            {
                any = false;
                foreach (var a in all) foreach (var w in a.Wires.ToList())
                {
                    var f = a.Core.Poll(w.Key);
                    if (f == null) { a.U.Idle(w.Key); f = a.Core.Poll(w.Key); }
                    if (f == null) continue;
                    any = true; moved++; a.Order.Add(f[2]);
                    w.Value.other.Core.OnFrame(w.Value.otherLink, f);
                    if (moved == 40 && mid != null) { all[0].Mid = all[0].Order.Count; mid(); }
                }
            }
            return moved;
        }
        static void CopyDir(string from, string to)
        {
            Directory.CreateDirectory(to);
            foreach (var f in Directory.GetFiles(from)) File.Copy(f, Path.Combine(to, Path.GetFileName(f)), true);
            foreach (var d in Directory.GetDirectories(from)) CopyDir(d, Path.Combine(to, Path.GetFileName(d)));
        }

        static int Main(string[] args)
        {
            var dir = args.Length > 0 ? args[0] : "tests/data";
            // 1) chain: the far end gets it once
            Node A = new Node(), Bn = new Node(), C = new Node(), D = new Node();
            Connect(A, Bn, 180); Connect(Bn, C, 244); Connect(C, D, 36);
            A.Core.Send(MeshCore.T_MSG, B("{\"kind\":20000,\"content\":\"سلام از A\"}"));
            Pump(A, Bn, C, D);
            Check("chain: D got A's message once", D.Got.Count == 1 && D.Got[0].Contains("سلام از A"));
            Check("chain: sender does not get its own", A.Got.Count == 0);
            // 2) big message over small frames
            var big = new string(Enumerable.Range(0, 60000).Select(i => (char)('a' + i % 26)).ToArray());
            D.Core.Send(MeshCore.T_MSG, B(big)); Pump(A, Bn, C, D);
            Check("big: 60 KB arrives whole", A.Got.Contains(big));
            // 3) loop: once each
            Node E = new Node(), F = new Node(), G = new Node();
            Connect(E, F, 100); Connect(F, G, 100); Connect(G, E, 100);
            E.Core.Send(MeshCore.T_MSG, B("triangle")); Pump(E, F, G);
            Check("loop: once each", F.Got.Count == 1 && G.Got.Count == 1 && E.Got.Count == 0);
            // 4) store and forward
            var H = new Node(); Connect(G, H, 120); Pump(E, F, G, H);
            Check("store-and-forward", H.Got.Contains("triangle"));
            // 5) priority
            Node P = new Node(), Q = new Node(); Connect(P, Q, 120);
            int lpq = P.Wires.Keys.First();
            P.Core.SendTo(lpq, MeshCore.T_BUNDLE, new byte[3000]);
            P.Core.Send(MeshCore.T_MSG, B("user message after the update block"));
            Pump(P, Q);
            Check("priority: messages before update data", P.Order.IndexOf(MeshCore.T_BUNDLE) > P.Order.LastIndexOf(MeshCore.T_MSG) && P.Order.LastIndexOf(MeshCore.T_MSG) >= 0);
            Check("update block arrived", Q.Types.Contains(MeshCore.T_BUNDLE));
            // 6) refused messages are not passed on
            var R = new Node(); Connect(Q, R, 120); Pump(P, Q, R);
            int r0 = R.Got.Count; P.Core.Send(MeshCore.T_MSG, B("BAD junk")); Pump(P, Q, R);
            Check("refused message not shown or passed on", R.Got.Count == r0);
            // 7) flood limit and age
            Node X = new Node(), Y = new Node(); Connect(X, Y, 200);
            for (int i = 0; i < 400; i++) X.Core.Send(MeshCore.T_MSG, B("spam " + i));
            Pump(X, Y);
            Check("flood: limited", Y.Got.Count <= 240 && Y.Got.Count > 100);
            clock += 7L * 3600 * 1000; var Z = new Node(); Connect(Y, Z, 200); Pump(X, Y, Z);
            Check("age: 7-hour-old messages not handed on", Z.Got.Count == 0);
            clock -= 7L * 3600 * 1000;

            // 8) real events signed by the site's chat code pass; changed ones fail (same fixture as Android)
            var lines = File.ReadAllLines(Path.Combine(dir, "mesh-events.txt"), Encoding.UTF8).Where(l => l.Trim().Length > 0).ToList();
            long now = 1797972819L + 30;
            foreach (var l in lines)
            {
                Check("real event passes", MeshEvent.Check(B(l), now) != null);
                Check("changed event fails", MeshEvent.Check(B(l.Replace("\"content\":\"", "\"content\":\"x")), now) == null);
                Check("future event fails", MeshEvent.Check(B(l), 1700000000L) == null);
            }

            // 9) the wire: the same frames as the Android code, byte for byte, and Android's frames read back
            var want = File.ReadAllLines(Path.Combine(dir, "mesh-frames.txt")).Where(l => l.Length > 0).ToList();
            var w1 = new Node(); w1.Core.LinkUp(1, 100);
            w1.Core.Send(MeshCore.T_MSG, B(lines[0]));
            var fixedBytes = Enumerable.Range(0, 5000).Select(i => (byte)((i * 7) % 251)).ToArray();
            w1.Core.SendTo(1, MeshCore.T_BUNDLE, fixedBytes);
            var mine = new List<string>(); byte[] fr; while ((fr = w1.Core.Poll(1)) != null) mine.Add(MeshCore.Hex(fr));
            Check("wire: " + mine.Count + " frames equal to Android's " + want.Count, mine.SequenceEqual(want));
            var rd = new Node(); rd.Core.LinkUp(7, 100);
            foreach (var h in want) rd.Core.OnFrame(7, Unhex(h));
            Check("wire: Android's frames read back (message)", rd.Got.Count == 2 && rd.Got[0] == lines[0]);
            Check("wire: Android's frames read back (update block)", rd.Types.Count == 2 && rd.Types[1] == MeshCore.T_BUNDLE);

            // 10) the signed site copy (made by scripts/mesh_bundle.py with a throwaway key, as in tests/mesh_update_test.sh)
            if (args.Length >= 3)
            {
                MeshUpdate.PubKey = args[1];
                var tmp = Path.Combine(Path.GetTempPath(), "mu-" + Guid.NewGuid().ToString("N"));
                Directory.CreateDirectory(Path.Combine(tmp, "A", "mesh"));
                CopyDir(args[2], Path.Combine(tmp, "A", "mesh"));
                var UA = new UNode(Path.Combine(tmp, "A")); var UB = new UNode(Path.Combine(tmp, "B"));
                Check("copy: A has it", UA.U.Version > 0);
                Check("copy: B has none", UB.U.Version == 0);
                ULink(UA, UB);
                int moved = UPump(new[] { UA, UB }, () => UA.Core.Send(MeshCore.T_MSG, B("a person's message")));
                Check("copy: B now has A's copy (" + moved + " frames)", UB.U.Version == UA.U.Version);
                Check("copy: the person's message arrived", UB.Got.Contains("a person's message"));
                int mi = UA.Order.IndexOf(MeshCore.T_MSG), lastMsg = UA.Order.LastIndexOf(MeshCore.T_MSG);
                bool clean = mi >= 0 && UA.Order.Skip(UA.Mid).Take(lastMsg - UA.Mid).All(t => t != MeshCore.T_BUNDLE) && UA.Order[UA.Mid] == MeshCore.T_MSG;
                Check("copy: the person's message went before any more update data", clean);
                var good = MeshUpdate.PubKey;
                MeshUpdate.PubKey = good.Substring(0, 126) + (good.EndsWith("0") ? "1" : "0") + good.Substring(127);
                Check("copy: a different key refuses it", new MeshUpdate(new MeshCore(UA), Path.Combine(tmp, "A")).Version == 0);
                MeshUpdate.PubKey = good;
                var page = UB.U.FromPage(new Dictionary<string, object> { ["t"] = "uq" });
                Check("copy: the page gets the signed list", page != null && page.Contains("\"v\":" + UB.U.Version));
            }

            Console.WriteLine("mesh (windows): " + pass + " passed, " + fail + " failed");
            return fail > 0 ? 1 : 0;
        }
    }
}
