// Author: Omid Dabbaghchi Mokri
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Management;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Win32;

namespace Entekhab
{
    // Entekhab for Windows, the security window: everything here only READS what Windows knows about itself, as the
    // person who is signed in, without administrator rights. Nothing is sent anywhere. What cannot be read is reported
    // as "not known", never as "fine". Author: Omid Dabbaghchi Mokri.

    /// <summary>late-bound COM, so the app needs no interop package</summary>
    static class Com
    {
        public static object New(string progId) { var t = Type.GetTypeFromProgID(progId, false); return t == null ? null : Activator.CreateInstance(t); }
        public static object Get(object o, string name, params object[] a) => o.GetType().InvokeMember(name, BindingFlags.GetProperty, null, o, a);
        public static object Call(object o, string name, params object[] a) => o.GetType().InvokeMember(name, BindingFlags.InvokeMethod, null, o, a);
        public static string Str(object o, string name) { try { return Get(o, name) as string ?? ""; } catch { return ""; } }
        public static int Int(object o, string name) { try { return Convert.ToInt32(Get(o, name)); } catch { return 0; } }
        public static bool Bool(object o, string name) { try { return Convert.ToBoolean(Get(o, name)); } catch { return false; } }
    }

    static class Reg
    {
        static RegistryKey Open(RegistryHive h, bool wow, string path)
        {
            using (var b = RegistryKey.OpenBaseKey(h, wow ? RegistryView.Registry32 : RegistryView.Registry64)) return b.OpenSubKey(path);
        }
        public static object Get(RegistryHive h, string path, string name, bool wow = false)
        {
            try { using (var k = Open(h, wow, path)) return k?.GetValue(name, null, RegistryValueOptions.DoNotExpandEnvironmentNames); } catch { return null; }
        }
        public static int? Int(RegistryHive h, string path, string name) { var v = Get(h, path, name); return v is int i ? i : (int?)null; }
        public static Dictionary<string, object> All(RegistryHive h, string path, bool wow = false)
        {
            var r = new Dictionary<string, object>();
            try { using (var k = Open(h, wow, path)) if (k != null) foreach (var n in k.GetValueNames()) if (n.Length > 0) r[n] = k.GetValue(n, null, RegistryValueOptions.DoNotExpandEnvironmentNames); } catch { }
            return r;
        }
    }

    // ─────────────────────────────────────────────────────────────────────────── the Windows Firewall
    static class Fw
    {
        public sealed class Rule { public string Name = "", App = "", Ports = "", Group = ""; public bool Inbound, Allow, Enabled; public int Profiles, Proto; }

        static object Policy() => Com.New("HNetCfg.FwPolicy2");
        static readonly int[] Bits = { 1, 2, 4 };                    // domain, private, public

        /// <summary>is the firewall on for this kind of network? null when Windows does not say</summary>
        public static bool? ProfileOn(int p)
        {
            try { return Convert.ToBoolean(Com.Get(Policy(), "FirewallEnabled", Bits[p])); } catch { return null; }
        }

        /// <summary>which kinds of network this computer is on right now</summary>
        public static int Current() { try { return Com.Int(Policy(), "CurrentProfileTypes"); } catch { return 0; } }

        public static List<Rule> Rules()
        {
            var o = new List<Rule>();
            try
            {
                var rules = Com.Get(Policy(), "Rules") as System.Collections.IEnumerable;
                if (rules == null) return o;
                foreach (var r in rules)
                {
                    try
                    {
                        o.Add(new Rule
                        {
                            Name = Com.Str(r, "Name"), App = Com.Str(r, "ApplicationName"), Inbound = Com.Int(r, "Direction") == 1, Allow = Com.Int(r, "Action") == 1,
                            Enabled = Com.Bool(r, "Enabled"), Profiles = Com.Int(r, "Profiles"), Group = Com.Str(r, "Grouping"), Proto = Com.Int(r, "Protocol"), Ports = Com.Str(r, "LocalPorts")
                        });
                    }
                    finally { if (Marshal.IsComObject(r)) Marshal.ReleaseComObject(r); }
                }
            }
            catch { }
            return o;
        }

        public sealed class App { public string Path, Name; public bool Public, Windows, Missing; public string Signer; }

        /// <summary>programs that other computers may reach (inbound, allowed, switched on), one line each</summary>
        public static List<App> Allowed(List<Rule> rules)
        {
            var d = new Dictionary<string, App>(StringComparer.OrdinalIgnoreCase);
            foreach (var r in rules)
            {
                if (!r.Inbound || !r.Allow || !r.Enabled || r.App.Length < 4 || r.App.Equals("System", StringComparison.OrdinalIgnoreCase)) continue;
                string p; try { p = Environment.ExpandEnvironmentVariables(r.App); } catch { continue; }
                if (!d.TryGetValue(p, out var a)) d[p] = a = new App { Path = p, Name = FileInfoOf.Title(p), Windows = FileInfoOf.InWindows(p), Missing = !File.Exists(p) };
                if ((r.Profiles & 4) != 0) a.Public = true;
            }
            foreach (var a in d.Values) if (!a.Windows && !a.Missing) a.Signer = FileInfoOf.Signer(a.Path);
            return d.Values.OrderBy(a => a.Windows).ThenBy(a => a.Name, StringComparer.CurrentCultureIgnoreCase).ToList();
        }
    }

    // ─────────────────────────────────────────────────────────────────────────── files: names and signatures
    static class FileInfoOf
    {
        static readonly string Win = Environment.GetFolderPath(Environment.SpecialFolder.Windows).TrimEnd('\\') + "\\";
        public static bool InWindows(string p) => p != null && p.StartsWith(Win, StringComparison.OrdinalIgnoreCase);

        public static string Title(string p)
        {
            try { if (File.Exists(p)) { var d = FileVersionInfo.GetVersionInfo(p).FileDescription; if (!string.IsNullOrWhiteSpace(d) && d.Length < 90) return d.Trim(); } } catch { }
            try { return System.IO.Path.GetFileName(p); } catch { return p; }
        }

        static readonly Dictionary<string, string> Cache = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

        /// <summary>who signed the file, only when Windows itself finds the signature valid; "" when unsigned or not valid.
        /// (Files signed through a catalogue, as Windows' own are, carry no signature inside and also give "".)</summary>
        public static string Signer(string p)
        {
            string key; try { var f = new FileInfo(p); if (!f.Exists) return ""; key = f.FullName + "|" + f.Length + "|" + f.LastWriteTimeUtc.Ticks; } catch { return ""; }
            lock (Cache) if (Cache.TryGetValue(key, out var c)) return c;
            var s = "";
            try
            {
                if (Trust.Valid(p))
                    using (var x = new X509Certificate2(X509Certificate.CreateFromSignedFile(p))) s = x.GetNameInfo(X509NameType.SimpleName, false) ?? "";
            }
            catch { }
            lock (Cache) Cache[key] = s;
            return s;
        }

        static class Trust
        {
            [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] sealed class FI { public int cb = Marshal.SizeOf(typeof(FI)); public IntPtr path; public IntPtr h, subj; }
            [StructLayout(LayoutKind.Sequential)]
            sealed class WTD
            {
                public int cb = Marshal.SizeOf(typeof(WTD)); public IntPtr policy, sip; public int ui = 2, revoke = 0, union = 1; public IntPtr file;
                public int action = 1; public IntPtr state, url; public int flags = 0x1010, context = 0; public IntPtr settings;   // offline: no revocation download, cached chain only
            }
            [DllImport("wintrust.dll", ExactSpelling = true)] static extern int WinVerifyTrust(IntPtr hwnd, [MarshalAs(UnmanagedType.LPStruct)] Guid action, IntPtr data);
            public static bool Valid(string p)
            {
                IntPtr ps = Marshal.StringToHGlobalUni(p), pf = IntPtr.Zero, pd = IntPtr.Zero; var id = new Guid("00AAC56B-CD44-11d0-8CC2-00C04FC295EE");
                try
                {
                    var fi = new FI { path = ps }; pf = Marshal.AllocHGlobal(Marshal.SizeOf(typeof(FI))); Marshal.StructureToPtr(fi, pf, false);
                    var d = new WTD { file = pf }; pd = Marshal.AllocHGlobal(Marshal.SizeOf(typeof(WTD))); Marshal.StructureToPtr(d, pd, false);
                    var r = WinVerifyTrust(new IntPtr(-1), id, pd);
                    d = (WTD)Marshal.PtrToStructure(pd, typeof(WTD)); d.action = 2; Marshal.StructureToPtr(d, pd, false); WinVerifyTrust(new IntPtr(-1), id, pd);
                    return r == 0;
                }
                finally { Marshal.FreeHGlobal(ps); if (pf != IntPtr.Zero) Marshal.FreeHGlobal(pf); if (pd != IntPtr.Zero) Marshal.FreeHGlobal(pd); }
            }
        }
    }

    // ─────────────────────────────────────────────────────────────────────────── antivirus: Microsoft Defender and others
    static class Av
    {
        public sealed class Product { public string Name; public bool On, Fresh; }
        public sealed class Threat { public string Name, Where; public int Status, Severity; public DateTime? At; }
        public sealed class State
        {
            public bool Defender, RealTime, Service, Tamper; public string Mode = "", Version = ""; public DateTime? Updated, Quick, Full;
            public List<Product> Products = new List<Product>(); public List<Threat> Threats; public string Other;     // Other: the antivirus that is on instead of Defender
        }

        static IEnumerable<ManagementBaseObject> Query(string ns, string q)
        {
            var o = new System.Management.EnumerationOptions { Timeout = TimeSpan.FromSeconds(20), ReturnImmediately = false, Rewindable = false };
            var scope = new ManagementScope(@"\\.\" + ns, new ConnectionOptions { Timeout = TimeSpan.FromSeconds(10) });
            using (var s = new ManagementObjectSearcher(scope, new ObjectQuery(q), o)) using (var c = s.Get()) foreach (ManagementBaseObject x in c) yield return x;
        }
        static T V<T>(ManagementBaseObject o, string n) { try { var v = o[n]; return v == null ? default(T) : (T)Convert.ChangeType(v, typeof(T), CultureInfo.InvariantCulture); } catch { return default(T); } }
        static DateTime? D(ManagementBaseObject o, string n)
        {
            try { var v = o[n] as string; if (string.IsNullOrEmpty(v)) return null; var d = ManagementDateTimeConverter.ToDateTime(v).ToUniversalTime(); return d.Year < 2005 ? (DateTime?)null : d; } catch { return null; }
        }

        public static State Read(bool threats)
        {
            var s = new State();
            try
            {
                foreach (var o in Query(@"root\Microsoft\Windows\Defender", "SELECT * FROM MSFT_MpComputerStatus"))
                {
                    s.Service = V<bool>(o, "AMServiceEnabled"); s.Defender = V<bool>(o, "AntivirusEnabled"); s.RealTime = V<bool>(o, "RealTimeProtectionEnabled"); s.Tamper = V<bool>(o, "IsTamperProtected");
                    s.Mode = V<string>(o, "AMRunningMode") ?? ""; s.Version = V<string>(o, "AntivirusSignatureVersion") ?? "";
                    s.Updated = D(o, "AntivirusSignatureLastUpdated"); s.Quick = D(o, "QuickScanEndTime"); s.Full = D(o, "FullScanEndTime");
                    if (s.Mode.IndexOf("Passive", StringComparison.OrdinalIgnoreCase) >= 0) s.RealTime = false;
                }
            }
            catch { }
            try
            {
                foreach (var o in Query(@"root\SecurityCenter2", "SELECT displayName, productState FROM AntiVirusProduct"))
                {
                    var st = V<uint>(o, "productState"); var name = (V<string>(o, "displayName") ?? "").Trim();
                    if (name.Length == 0) continue;
                    s.Products.Add(new Product { Name = name, On = Decode(st, out var fresh), Fresh = fresh });
                }
            }
            catch { }                                                  // Windows Server has no Security Center
            var other = s.Products.FirstOrDefault(p => p.On && !IsDefender(p.Name));
            s.Other = other?.Name;
            if (threats) s.Threats = Threats();
            return s;
        }

        public static bool IsDefender(string n) => n.IndexOf("Defender", StringComparison.OrdinalIgnoreCase) >= 0;

        /// <summary>Security Center's productState: the middle byte says on (0x10, 0x11) or off/snoozed, the low byte says up to date (0x00)</summary>
        public static bool Decode(uint st, out bool fresh) { fresh = (st & 0xF0) == 0; return ((st >> 12) & 0xF) == 1; }

        /// <summary>what Defender itself remembers of threats it met; null when Windows keeps that list from this user</summary>
        public static List<Threat> Threats()
        {
            try
            {
                var names = new Dictionary<string, (string n, int sev)>();
                foreach (var o in Query(@"root\Microsoft\Windows\Defender", "SELECT ThreatID, ThreatName, SeverityID FROM MSFT_MpThreat")) names[V<string>(o, "ThreatID") ?? ""] = (V<string>(o, "ThreatName") ?? "", V<int>(o, "SeverityID"));
                var l = new List<Threat>();
                foreach (var o in Query(@"root\Microsoft\Windows\Defender", "SELECT * FROM MSFT_MpThreatDetection"))
                {
                    var id = V<string>(o, "ThreatID") ?? ""; names.TryGetValue(id, out var n); string where = "";
                    try { where = (o["Resources"] as string[] ?? new string[0]).FirstOrDefault() ?? ""; } catch { }
                    l.Add(new Threat { Name = string.IsNullOrEmpty(n.n) ? "#" + id : n.n, Severity = n.sev, Status = V<int>(o, "ThreatStatusID"), Where = Regex.Replace(where, "^[a-z]+:_?", ""), At = D(o, "InitialDetectionTime") });
                }
                return l.OrderByDescending(t => t.At ?? DateTime.MinValue).Take(60).ToList();
            }
            catch { return null; }
        }

        /// <summary>still there: found, or Defender's own step failed</summary>
        public static bool Open(Threat t) => t.Status == 1 || t.Status == 102 || t.Status == 103 || t.Status == 107;

        /// <summary>Defender's own command-line tool, only from the two folders Windows protects; null when Defender is not there</summary>
        public static string Tool()
        {
            var pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles); var pd = Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData);
            var dirs = new List<string>();
            var reg = Reg.Get(RegistryHive.LocalMachine, @"SOFTWARE\Microsoft\Windows Defender", "InstallLocation") as string;
            if (!string.IsNullOrEmpty(reg)) dirs.Add(Environment.ExpandEnvironmentVariables(reg));
            dirs.Add(Path.Combine(pf, "Windows Defender"));
            foreach (var d in dirs)
            {
                try
                {
                    var f = Path.GetFullPath(Path.Combine(d, "MpCmdRun.exe"));
                    if (!f.StartsWith(Path.Combine(pf, "Windows Defender") + "\\", StringComparison.OrdinalIgnoreCase) && !f.StartsWith(Path.Combine(pd, @"Microsoft\Windows Defender\Platform") + "\\", StringComparison.OrdinalIgnoreCase)) continue;
                    if (File.Exists(f)) return f;
                }
                catch { }
            }
            return null;
        }
    }

    // ─────────────────────────────────────────────────────────────────────────── programs that start with Windows
    static class Startup
    {
        public const string Approved = @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\";
        public sealed class Item
        {
            public string Name, Command, Path, Signer, Place, List, Note; public bool Machine, On, ReadOnly;   // List: Run, Run32 or StartupFolder
            public string Title;
        }

        public static List<Item> Read()
        {
            var l = new List<Item>(); const string run = @"Software\Microsoft\Windows\CurrentVersion\Run";
            Keys(l, RegistryHive.CurrentUser, run, false, "Run"); Keys(l, RegistryHive.LocalMachine, run, false, "Run"); Keys(l, RegistryHive.LocalMachine, run, true, "Run32");
            Folder(l, Environment.SpecialFolder.Startup, false); Folder(l, Environment.SpecialFolder.CommonStartup, true);
            try { Tasks(l); } catch { }
            foreach (var i in l)
            {
                var gone = i.Path == null || !File.Exists(i.Path); var win = i.Path != null && FileInfoOf.InWindows(i.Path);
                i.Title = gone ? i.Name : FileInfoOf.Title(i.Path); i.Signer = gone || win ? "" : FileInfoOf.Signer(i.Path);
                i.Note = Judge(i, gone, win);
            }
            return l;
        }

        /// <summary>a reason to look twice, never a verdict: gone, script (started through a Windows script host), hidden (unsigned, from a temp or profile folder)</summary>
        static string Judge(Item i, bool gone, bool win)
        {
            if (gone) return i.Path == null ? "" : "gone";
            var n = Path.GetFileName(i.Path).ToLowerInvariant();
            if (win && new[] { "powershell.exe", "pwsh.exe", "wscript.exe", "cscript.exe", "mshta.exe", "cmd.exe", "rundll32.exe", "regsvr32.exe", "bitsadmin.exe", "certutil.exe" }.Contains(n)) return "script";
            if (win || i.Signer.Length > 0) return "";
            foreach (var d in new[] { Path.GetTempPath(), Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), Environment.GetFolderPath(Environment.SpecialFolder.UserProfile) + "\\Downloads", Environment.GetEnvironmentVariable("PUBLIC") })
                if (!string.IsNullOrEmpty(d) && i.Path.StartsWith(d.TrimEnd('\\') + "\\", StringComparison.OrdinalIgnoreCase)) return "hidden";
            return "unsigned";
        }

        static void Keys(List<Item> l, RegistryHive h, string path, bool wow, string list)
        {
            foreach (var kv in Reg.All(h, path, wow))
                if (kv.Value is string cmd && cmd.Trim().Length > 0)
                    l.Add(new Item { Name = kv.Key, Command = cmd, Path = Exe(cmd), Machine = h == RegistryHive.LocalMachine, List = list, Place = "reg", On = IsOn(h == RegistryHive.LocalMachine, list, kv.Key) });
        }

        static void Folder(List<Item> l, Environment.SpecialFolder f, bool machine)
        {
            string dir; try { dir = Environment.GetFolderPath(f); if (dir.Length == 0 || !Directory.Exists(dir)) return; } catch { return; }
            foreach (var p in Directory.GetFiles(dir))
            {
                var n = Path.GetFileName(p); if (n.Equals("desktop.ini", StringComparison.OrdinalIgnoreCase)) continue;
                var target = p; if (n.EndsWith(".lnk", StringComparison.OrdinalIgnoreCase)) target = Link(p) ?? p;
                l.Add(new Item { Name = n, Command = target, Path = target, Machine = machine, List = "StartupFolder", Place = "folder", On = IsOn(machine, "StartupFolder", n) });
            }
        }

        static string Link(string p) { try { var t = Com.Str(Com.Call(Com.New("WScript.Shell"), "CreateShortcut", p), "TargetPath"); return t.Length > 0 ? t : null; } catch { return null; } }

        /// <summary>scheduled jobs that run at sign-in or at start-up, outside Microsoft's own folder: shown, not switched from here</summary>
        static void Tasks(List<Item> l)
        {
            var svc = Com.New("Schedule.Service"); if (svc == null) return;
            Com.Call(svc, "Connect"); var todo = new Queue<object>(); todo.Enqueue(Com.Call(svc, "GetFolder", "\\")); int n = 0;
            while (todo.Count > 0 && n++ < 200)
            {
                var f = todo.Dequeue();
                try { foreach (var sub in (System.Collections.IEnumerable)Com.Call(f, "GetFolders", 0)) if (!Com.Str(sub, "Path").StartsWith(@"\Microsoft", StringComparison.OrdinalIgnoreCase)) todo.Enqueue(sub); } catch { }
                System.Collections.IEnumerable tasks; try { tasks = (System.Collections.IEnumerable)Com.Call(f, "GetTasks", 1); } catch { continue; }
                foreach (var t in tasks)
                    try
                    {
                        var def = Com.Get(t, "Definition"); bool at = false;
                        foreach (var tr in (System.Collections.IEnumerable)Com.Get(def, "Triggers")) { var ty = Com.Int(tr, "Type"); if (ty == 8 || ty == 9) at = true; }
                        if (!at) continue; string exe = null;
                        foreach (var a in (System.Collections.IEnumerable)Com.Get(def, "Actions")) if (Com.Int(a, "Type") == 0) { exe = Com.Str(a, "Path"); break; }
                        if (exe == null) continue;
                        l.Add(new Item { Name = Com.Str(t, "Name"), Command = exe, Path = Exe(exe), Machine = true, List = "", Place = "task", On = Com.Bool(t, "Enabled"), ReadOnly = true });
                    }
                    catch { }
            }
        }

        /// <summary>the program inside a start command: quoted, with spaces, with arguments, or a bare name found by Windows</summary>
        public static string Exe(string cmd)
        {
            try
            {
                cmd = Environment.ExpandEnvironmentVariables(cmd.Trim()); string p;
                if (cmd.StartsWith("\"")) { int q = cmd.IndexOf('"', 1); p = q > 0 ? cmd.Substring(1, q - 1) : cmd.Trim('"'); }
                else
                {
                    p = null; for (int i = cmd.IndexOf(' '); i > 0 && p == null; i = cmd.IndexOf(' ', i + 1)) { var c = cmd.Substring(0, i); if (File.Exists(c)) p = c; else if (File.Exists(c + ".exe")) p = c + ".exe"; }
                    if (p == null) { var m = Regex.Match(cmd, @"^(.+?\.exe)\b", RegexOptions.IgnoreCase); p = m.Success ? m.Groups[1].Value : cmd; }
                }
                if (!Path.IsPathRooted(p))
                    foreach (var d in new[] { Environment.GetFolderPath(Environment.SpecialFolder.System), Environment.GetFolderPath(Environment.SpecialFolder.Windows) })
                        foreach (var x in new[] { p, p + ".exe" }) if (File.Exists(Path.Combine(d, x))) return Path.Combine(d, x);
                return p;
            }
            catch { return null; }
        }

        public static byte[] Bytes(bool machine, string list, string name) => Reg.Get(machine ? RegistryHive.LocalMachine : RegistryHive.CurrentUser, Approved + list, name) as byte[];
        /// <summary>Windows keeps the on/off of Task Manager's list here: no entry or an even first byte is on, an odd one is off</summary>
        public static bool IsOn(bool machine, string list, string name) { var b = Bytes(machine, list, name); return b == null || b.Length == 0 || (b[0] & 1) == 0; }

        public static readonly string[] Lists = { "Run", "Run32", "StartupFolder" };

        /// <summary>the same switch as Task Manager's "Startup apps": the program and its entry stay where they are</summary>
        public static bool Set(bool machine, string list, string name, bool on, out string err)
        {
            err = null;
            if (!Lists.Contains(list) || !Sec.Plain(name) || name.StartsWith("/") || name.EndsWith("\\") || name.Length > 250) { err = "name"; return false; }
            var b = new byte[12]; b[0] = (byte)(on ? 2 : 3); if (!on) BitConverter.GetBytes(DateTime.UtcNow.ToFileTimeUtc()).CopyTo(b, 4);
            if (!machine)
                try { using (var k = Registry.CurrentUser.CreateSubKey(Approved + list)) k.SetValue(name, b, RegistryValueKind.Binary); } catch (Exception e) { err = e.Message; return false; }
            else if (!Sec.Admin(Sec.Sys("reg.exe"), "add \"HKLM\\" + Approved + list + "\" /v \"" + name + "\" /t REG_BINARY /d " + BitConverter.ToString(b).Replace("-", "") + " /f /reg:64", 30000, out err)) return false;
            return IsOn(machine, list, name) == on;
        }
    }

    // ─────────────────────────────────────────────────────────────────────────── open ports and connections
    static class Net
    {
        public sealed class App { public string Name, Path; public int Pid; public SortedSet<int> Open = new SortedSet<int>(), Local = new SortedSet<int>(); public List<string> To = new List<string>(); public bool Windows; public string Signer = ""; }

        [DllImport("iphlpapi.dll")] static extern int GetExtendedTcpTable(IntPtr t, ref int size, bool sort, int af, int cls, int res);
        [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr OpenProcess(int access, bool inherit, int pid);
        [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, int flags, StringBuilder s, ref int n);

        public static string PathOf(int pid)
        {
            var h = OpenProcess(0x1000, false, pid); if (h == IntPtr.Zero) return null;
            try { var sb = new StringBuilder(1024); int n = sb.Capacity; return QueryFullProcessImageName(h, 0, sb, ref n) ? sb.ToString() : null; } finally { CloseHandle(h); }
        }

        static int Port(byte[] b, int i) => (b[i] << 8) | b[i + 1];

        public static List<App> Read()
        {
            var d = new Dictionary<string, App>(StringComparer.OrdinalIgnoreCase);
            Table(2, 24, d); Table(23, 56, d);
            foreach (var a in d.Values) if (a.Path != null && !a.Windows) a.Signer = FileInfoOf.Signer(a.Path);
            return d.Values.OrderBy(a => a.Windows).ThenByDescending(a => a.To.Count + a.Open.Count).ToList();
        }

        static void Table(int af, int row, Dictionary<string, App> d)
        {
            int size = 0; GetExtendedTcpTable(IntPtr.Zero, ref size, false, af, 5, 0); if (size <= 0) return; size += 4096; var p = Marshal.AllocHGlobal(size);
            byte[] b;
            try { if (GetExtendedTcpTable(p, ref size, false, af, 5, 0) != 0) return; b = new byte[size]; Marshal.Copy(p, b, 0, size); } finally { Marshal.FreeHGlobal(p); }
            int n = BitConverter.ToInt32(b, 0);
            for (int i = 0, o = 4; i < n && o + row <= b.Length; i++, o += row)
            {
                int state, pid, lp, rp; IPAddress la, ra;
                if (af == 2) { state = BitConverter.ToInt32(b, o); la = new IPAddress(BitConverter.ToUInt32(b, o + 4)); lp = Port(b, o + 8); ra = new IPAddress(BitConverter.ToUInt32(b, o + 12)); rp = Port(b, o + 16); pid = BitConverter.ToInt32(b, o + 20); }
                else { la = new IPAddress(b.Skip(o).Take(16).ToArray()); lp = Port(b, o + 20); ra = new IPAddress(b.Skip(o + 24).Take(16).ToArray()); rp = Port(b, o + 44); state = BitConverter.ToInt32(b, o + 48); pid = BitConverter.ToInt32(b, o + 52); }
                if (state != 2 && state != 5) continue;                                                       // listening, or a live connection
                if (state == 5 && (IPAddress.IsLoopback(ra) || pid == 0)) continue;
                var path = pid > 4 ? PathOf(pid) : null; string name; try { name = pid <= 4 ? "Windows" : path != null ? FileInfoOf.Title(path) : Process.GetProcessById(pid).ProcessName; } catch { name = "PID " + pid; }
                var key = path ?? name; if (!d.TryGetValue(key, out var a)) d[key] = a = new App { Name = name, Path = path, Pid = pid, Windows = pid <= 4 || path == null || FileInfoOf.InWindows(path) };
                if (state == 2) (IPAddress.IsLoopback(la) ? a.Local : a.Open).Add(lp);
                else { var to = (ra.AddressFamily == System.Net.Sockets.AddressFamily.InterNetworkV6 ? "[" + ra + "]" : ra.ToString()) + ":" + rp; if (a.To.Count < 40 && !a.To.Contains(to)) a.To.Add(to); }
            }
        }
    }

    // ─────────────────────────────────────────────────────────────────────────── Wi-Fi
    static class Wifi
    {
        public sealed class State { public bool Connected; public string Name = "", Auth = "", Level = ""; public int Kind; }       // Level: ok, warn, bad
        public static State Read()
        {
            var s = new State();
            try { ReadInner(s); } catch { }
            return s;
        }
        [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
        static void ReadInner(State s)
        {
            foreach (var p in Windows.Networking.Connectivity.NetworkInformation.GetConnectionProfiles())
            {
                if (!p.IsWlanConnectionProfile || p.GetNetworkConnectivityLevel() == Windows.Networking.Connectivity.NetworkConnectivityLevel.None) continue;
                s.Connected = true; s.Name = p.ProfileName ?? ""; s.Kind = Fw.Current();
                var a = p.NetworkSecuritySettings.NetworkAuthenticationType.ToString(); var e = p.NetworkSecuritySettings.NetworkEncryptionType.ToString();
                Judge(s, a, e); return;
            }
        }
        /// <summary>open or WEP: anyone near can listen; the first WPA or TKIP: old and breakable; WPA2, WPA3 and "enhanced open": fine</summary>
        public static void Judge(State s, string a, string e)
        {
            if (a.StartsWith("Wpa3")) { s.Auth = "WPA3"; s.Level = "ok"; }
            else if (a == "Owe") { s.Auth = "OWE"; s.Level = "ok"; }
            else if (a.StartsWith("Rsna")) { s.Auth = "WPA2"; s.Level = e == "Tkip" ? "warn" : "ok"; }
            else if (a.StartsWith("Wpa")) { s.Auth = "WPA"; s.Level = "warn"; }
            else if (e.StartsWith("Wep") || a == "SharedKey80211") { s.Auth = "WEP"; s.Level = "bad"; }
            else if (a == "Open80211" || a == "None" || e == "None") { s.Auth = "open"; s.Level = "bad"; }
            else { s.Auth = a; s.Level = ""; }
        }
    }

    // ─────────────────────────────────────────────────────────────────────────── the overview and its score
    static class Health
    {
        public sealed class Check { public string Id, State, Value = ""; public int Weight; }      // State: ok, warn, bad, na (not known: left out of the score)

        /// <summary>names a changed hosts file is used to steal from: exchanges, wallets, and the sites that keep Windows safe</summary>
        static readonly string[] Watch = ("binance.com coinbase.com kraken.com bybit.com okx.com kucoin.com bitget.com gate.io gate.com mexc.com htx.com bingx.com lbank.com toobit.com coinex.com metamask.io trustwallet.com ledger.com trezor.io " +
            "uniswap.org tonkeeper.com tronlink.org phantom.app phantom.com nobitex.ir wallex.ir ramzinex.com bitpin.ir bitpin.org tabdeal.org abantether.com excoino.com exir.io entekhab.net tradingview.com etherscan.io telegram.org google.com gmail.com paypal.com " +
            "microsoft.com windowsupdate.com virustotal.com").Split(' ');

        public static List<Check> Read(Av.State av)
        {
            var l = new List<Check>(); Action<string, int, string, string> add = (id, w, st, v) => l.Add(new Check { Id = id, Weight = w, State = st, Value = v ?? "" });
            bool known = av.Service || av.Defender || av.Products.Count > 0;
            var on = av.Other != null || av.RealTime;
            add("av", 25, !known ? "na" : on ? "ok" : "bad", av.Other ?? (av.RealTime ? "Microsoft Defender" : ""));
            if (av.Other != null) add("fresh", 10, av.Products.First(p => p.Name == av.Other).Fresh ? "ok" : "warn", "");
            else if (av.Updated != null) { var days = (int)(DateTime.UtcNow - av.Updated.Value).TotalDays; add("fresh", 10, days <= 3 ? "ok" : days <= 10 ? "warn" : "bad", Math.Max(0, days).ToString()); }
            else add("fresh", 10, "na", "");
            var open = av.Threats == null ? -1 : av.Threats.Count(Av.Open);
            add("threats", 10, open < 0 ? "na" : open == 0 ? "ok" : "bad", Math.Max(0, open).ToString());

            var cur = Fw.Current(); var fw = new[] { Fw.ProfileOn(0), Fw.ProfileOn(1), Fw.ProfileOn(2) };
            if (fw.All(x => x == null)) add("fw", 20, "na", "");
            else { bool nowOff = false, off = false; for (int i = 0; i < 3; i++) if (fw[i] == false) { off = true; if ((cur & (1 << i)) != 0) nowOff = true; } add("fw", 20, nowOff ? "bad" : off ? "warn" : "ok", ""); }

            const string pol = @"SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System"; var lua = Reg.Int(RegistryHive.LocalMachine, pol, "EnableLUA"); var cons = Reg.Int(RegistryHive.LocalMachine, pol, "ConsentPromptBehaviorAdmin");
            add("uac", 10, lua == null ? "na" : lua == 0 ? "bad" : cons == 0 ? "warn" : "ok", "");
            var ssp = Reg.Int(RegistryHive.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\System", "EnableSmartScreen"); var ss = Reg.Get(RegistryHive.LocalMachine, @"SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer", "SmartScreenEnabled") as string;
            add("smart", 8, ssp == 0 || (ssp == null && string.Equals(ss, "Off", StringComparison.OrdinalIgnoreCase)) ? "bad" : "ok", "");
            var up = LastUpdate(); if (up == null) add("updates", 10, "na", ""); else { var days = (int)(DateTime.UtcNow - up.Value).TotalDays; add("updates", 10, days <= 45 ? "ok" : days <= 90 ? "warn" : "bad", Math.Max(0, days).ToString()); }
            var hosts = Hosts(); add("hosts", 8, hosts == null ? "na" : hosts.Count > 0 ? "bad" : "ok", hosts == null ? "" : string.Join(", ", hosts.Take(4)));
            add("proxy", 4, Proxy(out var px), px);
            var rdp = Reg.Int(RegistryHive.LocalMachine, @"SYSTEM\CurrentControlSet\Control\Terminal Server", "fDenyTSConnections"); add("rdp", 4, rdp == null ? "na" : rdp == 0 ? "warn" : "ok", "");
            var bl = BitLocker(); add("disk", 5, bl == 0 ? "na" : bl == 1 || bl == 3 ? "ok" : "warn", "");
            var sb = Reg.Int(RegistryHive.LocalMachine, @"SYSTEM\CurrentControlSet\Control\SecureBoot\State", "UEFISecureBootEnabled"); add("boot", 4, sb == null ? "na" : sb == 1 ? "ok" : "warn", "");
            var w = Wifi.Read(); if (w.Connected) add("wifi", 6, w.Level.Length == 0 ? "na" : w.Level, w.Auth);
            return l;
        }

        /// <summary>out of 100, from what could be read; half for a warning; what is not known counts neither way</summary>
        public static int Score(List<Check> l)
        {
            double t = 0, g = 0; foreach (var c in l) { if (c.State == "na") continue; t += c.Weight; g += c.State == "ok" ? c.Weight : c.State == "warn" ? c.Weight * .5 : 0; }
            var s = t == 0 ? 0 : (int)Math.Round(100 * g / t);
            if (l.Any(c => c.State == "bad" && (c.Id == "av" || c.Id == "fw" || c.Id == "threats" || c.Id == "hosts"))) s = Math.Min(s, 59);   // one open door is not hidden by many shut ones
            return s;
        }

        static DateTime? LastUpdate()
        {
            DateTime? best = null;
            try
            {
                using (var s = new ManagementObjectSearcher(new ManagementScope(@"\\.\root\cimv2"), new ObjectQuery("SELECT InstalledOn FROM Win32_QuickFixEngineering"), new System.Management.EnumerationOptions { Timeout = TimeSpan.FromSeconds(20) }))
                    foreach (ManagementBaseObject o in s.Get())
                    {
                        var v = o["InstalledOn"] as string; if (string.IsNullOrEmpty(v)) continue; DateTime d;
                        if (Regex.IsMatch(v, "^[0-9a-fA-F]{16}$")) d = DateTime.FromFileTimeUtc(Convert.ToInt64(v, 16));
                        else if (!DateTime.TryParseExact(v, new[] { "M/d/yyyy", "MM/dd/yyyy", "yyyyMMdd" }, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out d)) continue;
                        if (best == null || d > best) best = d;
                    }
            }
            catch { }
            return best;
        }

        public static List<string> Hosts()
        {
            try { return HostsIn(File.ReadLines(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), @"drivers\etc\hosts")).Take(200000)); } catch { return null; }
        }
        public static List<string> HostsIn(IEnumerable<string> lines)
        {
            var r = new List<string>();
            foreach (var line in lines)
            {
                var t = line.Split('#')[0].Split(new[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries);
                if (t.Length < 2 || !IPAddress.TryParse(t[0], out var ip) || IPAddress.IsLoopback(ip) || ip.Equals(IPAddress.Any) || ip.Equals(IPAddress.IPv6Any)) continue;   // sent nowhere: a block list, not a trick
                foreach (var h in t.Skip(1)) { var x = h.ToLowerInvariant().TrimEnd('.'); if (Watch.Any(w => x == w || x.EndsWith("." + w)) && !r.Contains(x)) r.Add(x); }
            }
            return r;
        }

        /// <summary>a proxy on this computer itself (what a filter-breaker sets) is normal; one on another machine is worth a look</summary>
        static string Proxy(out string v)
        {
            v = ""; const string k = @"Software\Microsoft\Windows\CurrentVersion\Internet Settings";
            var pac = Reg.Get(RegistryHive.CurrentUser, k, "AutoConfigURL") as string; var on = Reg.Int(RegistryHive.CurrentUser, k, "ProxyEnable"); var srv = Reg.Get(RegistryHive.CurrentUser, k, "ProxyServer") as string;
            var list = new List<string>(); if (!string.IsNullOrEmpty(pac)) list.Add(pac); if (on == 1 && !string.IsNullOrEmpty(srv)) list.Add(srv);
            if (list.Count == 0) return "ok";
            v = string.Join(" ", list); if (v.Length > 80) v = v.Substring(0, 80) + "…";
            return list.All(x => Regex.IsMatch(x, @"^([a-z]+=)?([a-z]+://)?(127\.\d+\.\d+\.\d+|localhost|\[::1\])(:\d+)?([/;]|$)", RegexOptions.IgnoreCase)) ? "ok" : "warn";
        }

        /// <summary>what Explorer shows as the lock on the drive: 1 on, 2 off, 3 being encrypted, 5 suspended, 0 not known (Windows Home has none)</summary>
        static int BitLocker()
        {
            int r = 0;
            var t = new System.Threading.Thread(() =>
            {
                try
                {
                    var root = Path.GetPathRoot(Environment.GetFolderPath(Environment.SpecialFolder.Windows)); var ns = Com.Call(Com.New("Shell.Application"), "NameSpace", root);
                    var v = Com.Call(Com.Get(ns, "Self"), "ExtendedProperty", "System.Volume.BitLockerProtection"); if (v != null) r = Convert.ToInt32(v);
                }
                catch { }
            });
            t.SetApartmentState(System.Threading.ApartmentState.STA); t.IsBackground = true; t.Start(); t.Join(8000); return r;
        }
    }
}
