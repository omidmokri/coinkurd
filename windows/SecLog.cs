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
    /// is trusted: undoing (SecurityForm.Undo) looks up the live rule or the live start-up entry, asks the person with what
    /// Windows itself says about it, and goes through the same refusals as a new change. Author: Omid Dabbaghchi Mokri.
    /// </summary>
    static class SecLog
    {
        public sealed class Entry
        {
            public string Id { get; set; }
            public long At { get; set; }                 // Unix seconds
            public string Kind { get; set; }             // cut, allow, fwon, start
            public string Name { get; set; }             // what the person sees
            public string Exe { get; set; }              // cut, allow: the program
            public string Rule { get; set; }             // cut, allow: our rule's name
            public int Net { get; set; }                 // fwon: 0 domain, 1 private, 2 public
            public string List { get; set; }             // start: Run, Run32 or StartupFolder
            public bool Machine { get; set; }            // start: for everybody, or for this person
            public bool On { get; set; }                 // start: what it was set to
            public bool Undone { get; set; }
        }

        static readonly object Gate = new object();
        static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 1 << 21 };
        public static string File_ = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Entekhab", "security-log.json");

        static readonly string[] Kinds = { "cut", "allow", "fwon", "start" };
        /// <summary>false when the list is there and could not be read</summary>
        public static bool Whole { get; private set; } = true;

        public static List<Entry> All()
        {
            lock (Gate)
                try
                {
                    Whole = true; var f = new FileInfo(File_); if (!f.Exists) return new List<Entry>(); if (f.Length > 1 << 20) { Whole = false; return new List<Entry>(); }
                    long now = DateTimeOffset.UtcNow.ToUnixTimeSeconds() + 86400;
                    return (Json.Deserialize<List<Entry>>(File.ReadAllText(File_, Encoding.UTF8)) ?? new List<Entry>())
                        .Where(e => e != null && !string.IsNullOrEmpty(e.Id) && e.Id.Length <= 40 && Kinds.Contains(e.Kind) && e.At > 1700000000 && e.At < now && e.Net >= 0 && e.Net <= 2).Take(300).ToList();
                }
                catch { Whole = false; return new List<Entry>(); }
        }

        static bool Save(List<Entry> l)
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(File_)); var t = File_ + ".new"; File.WriteAllText(t, Json.Serialize(l), new UTF8Encoding(false));
                if (File.Exists(File_)) File.Replace(t, File_, null); else File.Move(t, File_);
                return true;
            }
            catch { return false; }
        }

        /// <summary>false when it could not be written down. A list that cannot be read is put aside, not written over.</summary>
        public static bool Add(Entry e)
        {
            e.Id = Guid.NewGuid().ToString("N"); e.At = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            lock (Gate)
            {
                var l = All(); if (!Whole) try { File.Move(File_, File_ + ".unread-" + e.At); } catch { return false; }
                l.Insert(0, e); return Save(l.Take(300).ToList());
            }
        }

        public static bool Mark(string id) { lock (Gate) { var l = All(); var e = l.FirstOrDefault(x => x.Id == id); if (e == null) return false; e.Undone = true; return Save(l); } }

        public static Entry Find(string id) => All().FirstOrDefault(e => e.Id == id);

        /// <summary>everything an entry says, in one line: what was on the screen is compared with what is in the file when the person presses "undo"</summary>
        public static string Print(Entry e) => Json.Serialize(e);
    }
}
