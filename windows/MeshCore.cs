// Entekhab nearby mesh — Author: Omid Dabbaghchi Mokri
// Licence: GNU GPL v3 or later (see LICENSE), author attribution kept.
// The same protocol as android/MeshCore.java, frame for frame, so Windows laptops and Android phones are one network.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Cryptography;

namespace Entekhab
{
    /// <summary>
    /// Frame: [0] 0xEB [1] version 1 [2] type [3] ttl [4..11] message id [12..13] part [14..15] parts [16..] data.
    /// The id is the first 8 bytes of SHA-256 of the whole message; a message changed or joined wrongly is dropped.
    /// Messages are passed on (ttl - 1) to every other neighbour, kept 6 hours and handed to neighbours that arrive
    /// later. What people send (MSG) always leaves before update data (BUNDLE) on every link.
    /// </summary>
    public sealed class MeshCore
    {
        public const int MAGIC = 0xEB, VERSION = 1, HDR = 16;
        public const int T_MSG = 1, T_HAVE = 2, T_WANT = 3, T_BUNDLE = 4, TTL = 7;
        public const int MAX_MSG = 96 * 1024, MAX_PARTS = 4096;
        public const int MAX_FRAME = 512;        // one ATT attribute value is at most 512 bytes, whatever the MTU
        const int SEEN_MAX = 8000, STORE_MAX = 500, PARTIALS_MAX = 64, PER_LINK_PER_MIN = 240;
        const long STORE_BYTES = 8L << 20, STORE_AGE = 6L * 3600 * 1000, PARTIAL_AGE = 90 * 1000;

        public interface IHost
        {
            void Kick(int link);
            void Deliver(int type, byte[] data, int fromLink);
            bool Accept(int type, byte[] data);
            long Now();
        }

        sealed class Msg { public int Type, Ttl; public byte[] Id, Data; public long At; }
        sealed class Partial { public int Type, Ttl, Count, Got, Size; public byte[][] Parts; public long At; }
        sealed class Link { public int Id, Frame; public readonly Queue<byte[]> Hi = new Queue<byte[]>(), Lo = new Queue<byte[]>(); public long WinAt; public int WinN; }

        readonly IHost host;
        readonly object gate = new object();
        readonly Dictionary<string, long> seen = new Dictionary<string, long>();
        readonly Queue<string> seenOrder = new Queue<string>();
        readonly List<Msg> store = new List<Msg>();
        long storeBytes;
        readonly Dictionary<string, Partial> partials = new Dictionary<string, Partial>();
        readonly Dictionary<int, Link> links = new Dictionary<int, Link>();

        public MeshCore(IHost host) { this.host = host; }

        // ------------------------------------------------------------------- links
        public void LinkUp(int id, int frame)
        {
            bool kick;
            lock (gate)
            {
                var L = new Link { Id = id, Frame = Math.Max(HDR + 4, Math.Min(MAX_FRAME, frame)) };
                links[id] = L;
                Prune();
                foreach (var m in store) if (m.Type == T_MSG && m.Ttl > 0) Queue(L, m.Type, m.Ttl - 1, m.Id, m.Data);
                kick = L.Hi.Count > 0;
            }
            if (kick) host.Kick(id);
        }

        public void LinkDown(int id)
        {
            lock (gate)
            {
                links.Remove(id);
                foreach (var k in partials.Keys.Where(k => k.StartsWith(id + "/")).ToList()) partials.Remove(k);
            }
        }

        public void LinkFrame(int id, int frame) { lock (gate) if (links.TryGetValue(id, out var L)) L.Frame = Math.Max(HDR + 4, Math.Min(MAX_FRAME, frame)); }
        public int LinkCount { get { lock (gate) return links.Count; } }

        public byte[] Poll(int id)
        {
            lock (gate)
            {
                if (!links.TryGetValue(id, out var L)) return null;
                if (L.Hi.Count > 0) return L.Hi.Dequeue();
                return L.Lo.Count > 0 ? L.Lo.Dequeue() : null;
            }
        }

        public bool Idle { get { lock (gate) return links.Values.All(l => l.Hi.Count == 0); } }

        // ------------------------------------------------------------------- sending
        public string Send(int type, byte[] data)
        {
            if (data == null || data.Length == 0 || data.Length > MAX_MSG) return null;
            var id = IdOf(data); var k = Hex(id);
            List<int> kick;
            lock (gate)
            {
                if (seen.ContainsKey(k)) return k;
                if (!host.Accept(type, data)) return null;
                Seen(k);
                if (type == T_MSG) Keep(new Msg { Type = type, Ttl = TTL, Id = id, Data = data, At = host.Now() });
                foreach (var L in links.Values) Queue(L, type, TTL, id, data);
                kick = links.Keys.ToList();
            }
            foreach (var l in kick) host.Kick(l);
            return k;
        }

        public void SendTo(int link, int type, byte[] data)
        {
            if (data == null || data.Length == 0 || data.Length > MAX_MSG) return;
            lock (gate) { if (!links.TryGetValue(link, out var L)) return; Queue(L, type, 0, IdOf(data), data); }
            host.Kick(link);
        }

        void Queue(Link L, int type, int ttl, byte[] id, byte[] data)
        {
            int room = L.Frame - HDR, n = (data.Length + room - 1) / room;
            if (n > MAX_PARTS) return;
            var q = type == T_BUNDLE ? L.Lo : L.Hi;
            for (int i = 0; i < n; i++)
            {
                int off = i * room, len = Math.Min(room, data.Length - off);
                var f = new byte[HDR + len];
                f[0] = MAGIC; f[1] = VERSION; f[2] = (byte)type; f[3] = (byte)ttl;
                Buffer.BlockCopy(id, 0, f, 4, 8);
                f[12] = (byte)(i >> 8); f[13] = (byte)i; f[14] = (byte)(n >> 8); f[15] = (byte)n;
                Buffer.BlockCopy(data, off, f, HDR, len);
                q.Enqueue(f);
            }
        }

        // ------------------------------------------------------------------- receiving
        public void OnFrame(int linkId, byte[] f)
        {
            byte[] whole; int type; List<int> kick = null;
            lock (gate)
            {
                if (!links.TryGetValue(linkId, out var L) || f == null || f.Length < HDR + 1 || f[0] != MAGIC || f[1] != VERSION) return;
                type = f[2]; int ttl = Math.Min(TTL, (int)f[3]);
                if (type < T_MSG || type > T_BUNDLE) return;
                int idx = (f[12] << 8) | f[13], n = (f[14] << 8) | f[15];
                if (n < 1 || n > MAX_PARTS || idx >= n) return;
                var id = new byte[8]; Buffer.BlockCopy(f, 4, id, 0, 8);
                var k = Hex(id);
                if (type == T_MSG && seen.ContainsKey(k)) return;
                var part = new byte[f.Length - HDR]; Buffer.BlockCopy(f, HDR, part, 0, part.Length);
                if (n == 1) whole = part;
                else
                {
                    var pk = linkId + "/" + k;
                    if (!partials.TryGetValue(pk, out var p))
                    {
                        PrunePartials();
                        if (partials.Count >= PARTIALS_MAX) return;
                        p = new Partial { Type = type, Ttl = ttl, Count = n, Parts = new byte[n][], At = host.Now() };
                        partials[pk] = p;
                    }
                    if (p.Count != n || p.Type != type || p.Parts[idx] != null) return;
                    p.Parts[idx] = part; p.Got++; p.Size += part.Length;
                    if (p.Size > MAX_MSG) { partials.Remove(pk); return; }
                    if (p.Got < n) return;
                    partials.Remove(pk);
                    whole = new byte[p.Size]; int o = 0;
                    foreach (var b in p.Parts) { Buffer.BlockCopy(b, 0, whole, o, b.Length); o += b.Length; }
                }
                if (whole.Length > MAX_MSG || !Eq8(IdOf(whole), id)) return;
                long t = host.Now();
                if (t - L.WinAt > 60000) { L.WinAt = t; L.WinN = 0; }
                if (++L.WinN > PER_LINK_PER_MIN) return;
                if (type == T_MSG)
                {
                    if (seen.ContainsKey(k)) return;
                    Seen(k);
                    if (!host.Accept(type, whole)) return;
                    Keep(new Msg { Type = type, Ttl = ttl, Id = id, Data = whole, At = t });
                    if (ttl > 0)
                    {
                        kick = new List<int>();
                        foreach (var o2 in links.Values) if (o2.Id != linkId) { Queue(o2, type, ttl - 1, id, whole); kick.Add(o2.Id); }
                    }
                }
            }
            if (kick != null) foreach (var l in kick) host.Kick(l);
            host.Deliver(type, whole, linkId);
        }

        // ------------------------------------------------------------------- kept messages
        void Seen(string k)
        {
            if (seen.ContainsKey(k)) return;
            seen[k] = host.Now(); seenOrder.Enqueue(k);
            while (seenOrder.Count > SEEN_MAX) seen.Remove(seenOrder.Dequeue());
        }

        void Keep(Msg m) { store.Add(m); storeBytes += m.Data.Length; Prune(); }

        void Prune()
        {
            long t = host.Now();
            while (store.Count > 0 && (store.Count > STORE_MAX || storeBytes > STORE_BYTES || t - store[0].At > STORE_AGE))
            { storeBytes -= store[0].Data.Length; store.RemoveAt(0); }
        }

        void PrunePartials()
        {
            long t = host.Now();
            foreach (var k in partials.Where(kv => t - kv.Value.At > PARTIAL_AGE).Select(kv => kv.Key).ToList()) partials.Remove(k);
        }

        public int Kept { get { lock (gate) return store.Count; } }
        public List<byte[]> KeptMessages() { lock (gate) { Prune(); return store.Select(m => m.Data).ToList(); } }

        // ------------------------------------------------------------------- helpers
        public static byte[] IdOf(byte[] data) { using (var s = SHA256.Create()) { var h = s.ComputeHash(data); var id = new byte[8]; Buffer.BlockCopy(h, 0, id, 0, 8); return id; } }
        static bool Eq8(byte[] a, byte[] b) { int d = 0; for (int i = 0; i < 8; i++) d |= a[i] ^ b[i]; return d == 0; }
        public static string Hex(byte[] b) { var c = new char[b.Length * 2]; const string h = "0123456789abcdef"; for (int i = 0; i < b.Length; i++) { c[i * 2] = h[(b[i] >> 4) & 15]; c[i * 2 + 1] = h[b[i] & 15]; } return new string(c); }
    }
}
