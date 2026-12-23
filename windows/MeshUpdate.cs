// Entekhab nearby mesh: the site copy from device to device — Author: Omid Dabbaghchi Mokri
// Licence: GNU GPL v3 or later (see LICENSE), author attribution kept.
// The same protocol as android/MeshUpdate.java (see there for the wire): a copy of the site signed with the site's
// update key (ECDSA P-256) passes between neighbours; every file is checked against its SHA-256. A person's own
// messages always go first; update data only moves when no message waits on any link.
using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace Entekhab
{
    public sealed class MeshUpdate
    {
        public const string PUB = "f684999af0ee6fadcb5fd1fdd5a365b80ba52825a03437c5fd0eaef1e2a5ed2d1e1f0e6cf055c64da448efb3c16acec0446039e1861c1568a7e3a73d4e66b24b";              // the site's update key (public half); empty = off
        const string Base = "https://entekhab.net/offline/mesh/";
        const int MaxFiles = 300, Chunk = 60000;
        const long MaxFile = 3L << 20, MaxTotal = 12L << 20;
        static readonly Regex PathRe = new Regex("^/[a-z0-9/._-]{0,160}$");
        public static string PubKey = PUB;

        public sealed class Manifest { public long V; public byte[] Raw, Sig; public readonly Dictionary<string, (string p, long n, long z, string t)> Files = new Dictionary<string, (string, long, long, string)>(); }

        readonly MeshCore core;
        readonly string dir, fdir;
        readonly object gate = new object();
        Manifest cur, want;
        int wantFrom = -1, badFrom;
        DateTime wantAt, fetchedAt;
        string getting; MemoryStream part;
        readonly Dictionary<int, List<string>> serve = new Dictionary<int, List<string>>();
        readonly Dictionary<int, long> serving = new Dictionary<int, long>();
        readonly HashSet<int> haveNewer = new HashSet<int>();
        readonly HashSet<int> links = new HashSet<int>();
        readonly HashSet<string> checkedFiles = new HashSet<string>();
        public bool Online = true;                 // false in tests: never fetch from the site
        public event Action Changed;

        public MeshUpdate(MeshCore core, string dataDir)
        {
            this.core = core; dir = Path.Combine(dataDir, "mesh"); fdir = Path.Combine(dir, "f");
            Directory.CreateDirectory(fdir);
            Load();
        }

        public long Version { get { lock (gate) return cur == null ? 0 : cur.V; } }

        void Load()
        {
            try
            {
                var m = Parse(Read(Path.Combine(dir, "m.json")), Read(Path.Combine(dir, "m.sig")));
                if (m != null && m.Files.Keys.All(h => File.Exists(Path.Combine(fdir, h + ".gz")))) cur = m;
            }
            catch { }
        }

        public static Manifest Parse(byte[] raw, byte[] sig)
        {
            if (raw == null || sig == null || raw.Length > 200_000 || !Verify(raw, sig)) return null;
            try
            {
                var s = Encoding.UTF8.GetString(raw);
                var m = new Manifest { Raw = raw, Sig = sig };
                var v = Regex.Match(s, "\"v\":(\\d{9,11})");
                if (!v.Success) return null;
                m.V = long.Parse(v.Groups[1].Value);
                long total = 0;
                foreach (Match f in Regex.Matches(s, "\\{\"h\":\"([0-9a-f]{64})\",\"n\":(\\d{1,8}),\"p\":\"([^\"\\\\]{1,170})\",\"t\":\"([a-z0-9/+.;= -]{1,60})\",\"z\":(\\d{1,8})\\}"))
                {
                    var p = f.Groups[3].Value; long n = long.Parse(f.Groups[2].Value), z = long.Parse(f.Groups[5].Value);
                    if (!PathRe.IsMatch(p) || p.Contains("..") || n > MaxFile || z > MaxFile) return null;
                    total += n;
                    m.Files[f.Groups[1].Value] = (p, n, z, f.Groups[4].Value);
                }
                if (m.Files.Count == 0 || m.Files.Count > MaxFiles || total > MaxTotal) return null;
                return m;
            }
            catch { return null; }
        }

        public static bool Verify(byte[] msg, byte[] p1363)
        {
            try
            {
                if (PubKey.Length != 128 || p1363.Length != 64) return false;
                byte[] Hx(string h) => Enumerable.Range(0, h.Length / 2).Select(i => Convert.ToByte(h.Substring(i * 2, 2), 16)).ToArray();
                using (var ec = ECDsa.Create(new ECParameters { Curve = ECCurve.NamedCurves.nistP256, Q = new ECPoint { X = Hx(PubKey.Substring(0, 64)), Y = Hx(PubKey.Substring(64)) } }))
                    return ec.VerifyData(msg, p1363, HashAlgorithmName.SHA256);
            }
            catch { return false; }
        }

        // ------------------------------------------------------------------- online
        public void Tick()
        {
            var t = DateTime.UtcNow;
            if (Online && PubKey.Length == 128 && t - fetchedAt > TimeSpan.FromHours(3)) { fetchedAt = t; _ = Fetch(); }
            lock (gate)
            {
                if (want != null && t - wantAt > TimeSpan.FromSeconds(60)) { wantAt = t; getting = null; part = null; foreach (var l in haveNewer) { wantFrom = l; AskNext(); break; } }
            }
            foreach (var l in serve.Keys.ToList()) Idle(l);
        }

        async Task Fetch()
        {
            try
            {
                using (var http = new HttpClient { Timeout = TimeSpan.FromSeconds(30) })
                {
                    var m = await http.GetByteArrayAsync(Base + "m.json");
                    var g = Convert.FromBase64String(Encoding.ASCII.GetString(await http.GetByteArrayAsync(Base + "m.sig")).Trim());
                    var x = Parse(m, g);
                    if (x == null || x.V <= Version) return;
                    foreach (var kv in x.Files)
                    {
                        var f = Path.Combine(fdir, kv.Key + ".gz");
                        if (File.Exists(f)) continue;
                        var z = await http.GetByteArrayAsync(Base + "f/" + kv.Key + ".gz");
                        if (!FileOk(kv.Key, z, kv.Value.n)) return;
                        File.WriteAllBytes(f, z);
                    }
                    lock (gate) Commit(x);
                }
            }
            catch { }
        }

        // ------------------------------------------------------------------- neighbours
        public void LinkUp(int link) { lock (gate) links.Add(link); long v = Version; if (v > 0) core.SendTo(link, MeshCore.T_HAVE, Encoding.UTF8.GetBytes("{\"v\":" + v + "}")); }

        public void LinkDown(int link)
        {
            lock (gate)
            {
                links.Remove(link); serve.Remove(link); serving.Remove(link); haveNewer.Remove(link);
                if (link == wantFrom) { wantFrom = -1; getting = null; part = null; foreach (var l in haveNewer) { wantFrom = l; AskNext(); break; } }
            }
        }

        public void OnData(int type, byte[] d, int from)
        {
            lock (gate)
            {
                try
                {
                    if (type == MeshCore.T_HAVE)
                    {
                        var v = Regex.Match(Encoding.UTF8.GetString(d), "^\\{\"v\":(\\d{9,11})\\}$");
                        if (!v.Success || PubKey.Length != 128) return;
                        long nv = long.Parse(v.Groups[1].Value);
                        if (nv <= (cur == null ? 0 : cur.V)) return;
                        if (want != null && nv <= want.V) { if (nv == want.V) { haveNewer.Add(from); if (wantFrom < 0) { wantFrom = from; wantAt = DateTime.UtcNow; AskNext(); } } return; }
                        haveNewer.Add(from);
                        if (wantFrom < 0 || want == null) { wantFrom = from; wantAt = DateTime.UtcNow; core.SendTo(from, MeshCore.T_WANT, Encoding.UTF8.GetBytes("{\"m\":1}")); }
                    }
                    else if (type == MeshCore.T_WANT)
                    {
                        var s = Encoding.UTF8.GetString(d);
                        var h = Regex.Match(s, "^\\{\"h\":\"([0-9a-f]{64})\"\\}$");
                        if (!serve.TryGetValue(from, out var q)) serve[from] = q = new List<string>();
                        if (s == "{\"m\":1}" && cur != null) { if (!q.Contains("m")) q.Insert(0, "m"); }
                        else if (h.Success && cur != null && cur.Files.ContainsKey(h.Groups[1].Value) && q.Count < MaxFiles && !q.Contains(h.Groups[1].Value)) q.Add(h.Groups[1].Value);
                    }
                    else if (type == MeshCore.T_BUNDLE && d.Length > 0)
                    {
                        if (d[0] == 0 && d.Length > 3)
                        {
                            int sl = (d[1] << 8) | d[2];
                            if (sl != 64 || d.Length < 3 + sl + 10) return;
                            var x = Parse(d.Skip(3 + sl).ToArray(), d.Skip(3).Take(sl).ToArray());
                            if (x == null || x.V <= (cur == null ? 0 : cur.V) || (want != null && x.V <= want.V)) return;
                            want = x; wantFrom = from; wantAt = DateTime.UtcNow; getting = null; part = null;
                            AskNext();
                        }
                        else if (d[0] == 1 && d.Length > 41 && want != null)
                        {
                            var h = MeshCore.Hex(d.Skip(1).Take(32).ToArray());
                            long off = U32(d, 33), total = U32(d, 37);
                            if (h != getting || part == null || off != part.Length || total > MaxFile) return;
                            part.Write(d, 41, d.Length - 41);
                            wantAt = DateTime.UtcNow;
                            if (part.Length > total) { getting = null; part = null; AskNext(); return; }
                            if (part.Length < total) return;
                            var z = part.ToArray(); getting = null; part = null;
                            if (want.Files.TryGetValue(h, out var meta) && FileOk(h, z, meta.n)) { File.WriteAllBytes(Path.Combine(fdir, h + ".gz"), z); badFrom = 0; }
                            else if (++badFrom >= 2) { haveNewer.Remove(wantFrom); wantFrom = -1; badFrom = 0; foreach (var l in haveNewer) { wantFrom = l; break; } }
                            AskNext();
                        }
                    }
                }
                catch { }
            }
            if (type == MeshCore.T_WANT) Idle(from);
        }

        void AskNext()
        {
            if (want == null) return;
            foreach (var h in want.Files.Keys)
            {
                if (File.Exists(Path.Combine(fdir, h + ".gz"))) continue;
                if (wantFrom < 0) return;
                getting = h; part = new MemoryStream();
                core.SendTo(wantFrom, MeshCore.T_WANT, Encoding.UTF8.GetBytes("{\"h\":\"" + h + "\"}"));
                return;
            }
            Commit(want);
            want = null; wantFrom = -1; haveNewer.Clear();
        }

        void Commit(Manifest x)
        {
            try
            {
                if (cur != null && x.V <= cur.V) return;
                File.WriteAllBytes(Path.Combine(dir, "m.json.new"), x.Raw);
                File.WriteAllBytes(Path.Combine(dir, "m.sig.new"), x.Sig);
                File.Copy(Path.Combine(dir, "m.json.new"), Path.Combine(dir, "m.json"), true);
                File.Copy(Path.Combine(dir, "m.sig.new"), Path.Combine(dir, "m.sig"), true);
                cur = x;
                foreach (var l in links) core.SendTo(l, MeshCore.T_HAVE, Encoding.UTF8.GetBytes("{\"v\":" + x.V + "}"));   // tell the neighbours already here
                foreach (var f in Directory.GetFiles(fdir, "*.gz")) if (!x.Files.ContainsKey(Path.GetFileNameWithoutExtension(f))) File.Delete(f);
                Changed?.Invoke();
            }
            catch { }
        }

        /// A link has nothing waiting: if no message waits on any link, send that neighbour the next piece it asked for.
        public void Idle(int link)
        {
            byte[] outb = null;
            lock (gate)
            {
                if (!serve.TryGetValue(link, out var q) || q.Count == 0 || cur == null || !core.Idle) return;
                var h = q[0];
                try
                {
                    if (h == "m")
                    {
                        outb = new byte[3 + cur.Sig.Length + cur.Raw.Length];
                        outb[0] = 0; outb[1] = (byte)(cur.Sig.Length >> 8); outb[2] = (byte)cur.Sig.Length;
                        Buffer.BlockCopy(cur.Sig, 0, outb, 3, cur.Sig.Length); Buffer.BlockCopy(cur.Raw, 0, outb, 3 + cur.Sig.Length, cur.Raw.Length);
                        q.RemoveAt(0);
                    }
                    else
                    {
                        var path = Path.Combine(fdir, h + ".gz");
                        var z = Read(path);
                        if (z != null && !checkedFiles.Contains(h))
                        {
                            if (FileOk(h, z, cur.Files[h].n)) checkedFiles.Add(h); else { File.Delete(path); z = null; }
                        }
                        if (z == null) { q.Clear(); serving.Remove(link); return; }
                        serving.TryGetValue(link, out var off);
                        int len = (int)Math.Min(Chunk, z.Length - off);
                        outb = new byte[41 + len];
                        outb[0] = 1;
                        var hb = Enumerable.Range(0, 32).Select(i => Convert.ToByte(h.Substring(i * 2, 2), 16)).ToArray();
                        Buffer.BlockCopy(hb, 0, outb, 1, 32); Put32(outb, 33, off); Put32(outb, 37, z.Length);
                        Buffer.BlockCopy(z, (int)off, outb, 41, len);
                        off += len;
                        if (off >= z.Length) { q.RemoveAt(0); serving.Remove(link); } else serving[link] = off;
                    }
                }
                catch { q.Clear(); serving.Remove(link); return; }
            }
            if (outb != null) core.SendTo(link, MeshCore.T_BUNDLE, outb);
        }

        // ------------------------------------------------------------------- for the page
        public string StateJson() { lock (gate) return "\"uv\":" + (cur == null ? 0 : cur.V) + ",\"ug\":" + (want == null ? 0 : want.V); }

        public string FromPage(Dictionary<string, object> o)
        {
            var t = o.TryGetValue("t", out var tv) ? tv as string : null;
            lock (gate)
            {
                if (t == "uq")
                {
                    if (cur == null) return "{\"t\":\"uv\",\"v\":0}";
                    return "{\"t\":\"uv\",\"v\":" + cur.V + ",\"m\":" + Q(Encoding.UTF8.GetString(cur.Raw)) + ",\"s\":\"" + Convert.ToBase64String(cur.Sig) + "\"}";
                }
                if (t == "uf" && o.TryGetValue("h", out var hv) && hv is string h && Regex.IsMatch(h, "^[0-9a-f]{64}$"))
                {
                    byte[] raw = null;
                    if (cur != null && cur.Files.TryGetValue(h, out var meta))
                    {
                        raw = Unzip(Read(Path.Combine(fdir, h + ".gz")), meta.n);
                        if (raw != null && (raw.Length != meta.n || Sha(raw) != h)) raw = null;
                    }
                    return "{\"t\":\"ufd\",\"h\":\"" + h + "\",\"d\":" + (raw == null ? "null" : "\"" + Convert.ToBase64String(raw) + "\"") + "}";
                }
            }
            return null;
        }

        static string Q(string s)
        {
            var b = new StringBuilder("\"");
            foreach (var c in s)
            {
                if (c == '"' || c == '\\') b.Append('\\').Append(c);
                else if (c < 0x20) b.Append("\\u").Append(((int)c).ToString("x4"));
                else b.Append(c);
            }
            return b.Append('"').ToString();
        }

        // ------------------------------------------------------------------- helpers
        public static string Sha(byte[] b) { using (var s = SHA256.Create()) return MeshCore.Hex(s.ComputeHash(b)); }
        public static bool FileOk(string h, byte[] gz, long n) { var raw = Unzip(gz, n); return raw != null && raw.Length == n && Sha(raw) == h; }
        public static byte[] Unzip(byte[] gz, long n)
        {
            if (gz == null) return null;
            try
            {
                using (var i = new GZipStream(new MemoryStream(gz), CompressionMode.Decompress))
                using (var o = new MemoryStream())
                {
                    var buf = new byte[16384]; int r;
                    while ((r = i.Read(buf, 0, buf.Length)) > 0) { o.Write(buf, 0, r); if (o.Length > Math.Min(n, MaxFile)) return null; }
                    return o.ToArray();
                }
            }
            catch { return null; }
        }
        static byte[] Read(string f) { try { var i = new FileInfo(f); return i.Exists && i.Length <= MaxFile + 1 ? File.ReadAllBytes(f) : null; } catch { return null; } }
        static long U32(byte[] b, int o) => ((long)b[o] << 24) | ((long)b[o + 1] << 16) | ((long)b[o + 2] << 8) | b[o + 3];
        static void Put32(byte[] b, int o, long v) { b[o] = (byte)(v >> 24); b[o + 1] = (byte)(v >> 16); b[o + 2] = (byte)(v >> 8); b[o + 3] = (byte)v; }
    }
}
