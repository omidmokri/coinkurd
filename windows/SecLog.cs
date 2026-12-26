// Author: Omid Dabbaghchi Mokri
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Web.Script.Serialization;

namespace Entekhab
{
    /// <summary>
    /// Every change the security window made on this computer, newest first, with the way back. Kept only in
    /// %LOCALAPPDATA%\Entekhab\security-log.json. Any program of the same person can write to that file, so nothing in it
    /// is trusted: undoing builds its command from the few plain fields below and checks each of them again, exactly as
    /// for a new change. Author: Omid Dabbaghchi Mokri.
    /// </summary>
    static class SecLog
    {
        public sealed class Entry
        {
            public string Id { get; set; }
            public long At { get; set; }                 // Unix seconds
            public string Kind { get; set; }             // cut, allow, fwon, fwoff, start
            public string Name { get; set; }             // what the person sees
            public string Exe { get; set; }              // cut, allow: the program
            public string Rule { get; set; }             // cut, allow: our rule's name
            public int Net { get; set; }                 // fwon, fwoff: 0 domain, 1 private, 2 public
            public string List { get; set; }             // start: Run, Run32 or StartupFolder
            public bool Machine { get; set; }            // start: for everybody, or for this person
            public bool On { get; set; }                 // start: what it was set to
            public bool Undone { get; set; }
        }

        static readonly object Gate = new object();
        static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 1 << 21 };
        public static string File_ = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Entekhab", "security-log.json");

        public static List<Entry> All()
        {
            lock (Gate)
                try
                {
                    var f = new FileInfo(File_); if (!f.Exists || f.Length > 1 << 20) return new List<Entry>();
                    return (Json.Deserialize<List<Entry>>(File.ReadAllText(File_, Encoding.UTF8)) ?? new List<Entry>()).Where(e => e != null && !string.IsNullOrEmpty(e.Id) && e.Id.Length <= 40).Take(300).ToList();
                }
                catch { return new List<Entry>(); }
        }

        static void Save(List<Entry> l)
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(File_)); var t = File_ + ".new"; File.WriteAllText(t, Json.Serialize(l), new UTF8Encoding(false));
                if (File.Exists(File_)) File.Replace(t, File_, null); else File.Move(t, File_);
            }
            catch { }
        }

        public static Entry Add(Entry e)
        {
            e.Id = Guid.NewGuid().ToString("N"); e.At = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            lock (Gate) { var l = All(); l.Insert(0, e); Save(l.Take(300).ToList()); }
            return e;
        }

        static void Mark(string id) { lock (Gate) { var l = All(); var e = l.FirstOrDefault(x => x.Id == id); if (e != null) { e.Undone = true; Save(l); } } }

        public static Entry Find(string id) => All().FirstOrDefault(e => e.Id == id);

        /// <summary>take one change back; the entry stays in the list, marked</summary>
        public static bool Undo(Entry e, out string err)
        {
            err = "name"; bool ok = false;
            if (e == null || e.Undone) return false;
            switch (e.Kind)
            {
                case "cut": ok = Sec.Allow(e.Rule, out err); break;
                case "allow": ok = Sec.Block(e.Exe, out err); break;
                case "fwon": ok = Sec.Profile(e.Net, false, out err); break;
                case "fwoff": ok = Sec.Profile(e.Net, true, out err); break;
                case "start": ok = Startup.Set(e.Machine, e.List, e.Name, !e.On, out err); break;
            }
            if (ok) Mark(e.Id);
            return ok;
        }
    }
}
