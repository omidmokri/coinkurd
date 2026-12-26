// Author: Omid Dabbaghchi Mokri
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Security.Principal;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace Entekhab
{
    /// <summary>
    /// Entekhab for Windows: the few things the security window may change, and the file check (owner 2026-12-22: the
    /// firewall goes into every app; 2026-12-26: the same security sections as the Android app). Author: Omid Dabbaghchi Mokri.
    ///  • Firewall: cutting a program's internet adds two rules to the Windows Firewall itself (outbound and inbound,
    ///    named "Entekhab block: …"); Windows asks for the administrator's consent each time (UAC), and allowing the
    ///    program again removes exactly those two rules. Of the rest of the firewall only the on/off of a kind of network
    ///    can be changed, and only when the person asks. The rules keep working when this app is closed or uninstalled (they can also be removed in Windows Defender Firewall).
    ///  • File check: only the file's SHA-256 fingerprint is sent to entekhab's checker (MalwareBazaar + VirusTotal);
    ///    the file never leaves the computer.
    /// </summary>
    static class Sec
    {
        public const string Prefix = "Entekhab block: ";
        const string Api = "https://guard.77-216-236-152.sslip.io/guard/hashes";

        // ───────────────────────────────────────── firewall
        public static string RuleName(string exe)
        {
            string tag;
            using (var h = SHA1.Create()) tag = Hex(h.ComputeHash(Encoding.UTF8.GetBytes(exe.ToLowerInvariant()))).Substring(0, 8);
            return Prefix + Path.GetFileName(exe) + " [" + tag + "]";
        }

        /// <summary>a path netsh can take safely: a full, existing .exe path on this computer with no quote, percent sign or line break</summary>
        public static bool Usable(string exe)
        {
            if (!Plain(exe) || exe.Length > 1000 || exe.StartsWith("\\\\")) return false;
            try { return Path.IsPathRooted(exe) && File.Exists(exe) && exe.EndsWith(".exe", StringComparison.OrdinalIgnoreCase); }
            catch { return false; }   // .NET Framework throws on characters a path cannot hold
        }

        /// <summary>the programs of Microsoft Defender itself: cut off, it would miss its updates and its cloud checks, so that is not done from here</summary>
        public static bool Guard(string exe)
        {
            string p; try { p = Path.GetFullPath(exe); } catch { return true; }
            foreach (var f in new[] { Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.CommonApplicationData })
                foreach (var d in new[] { @"Windows Defender", @"Windows Defender Advanced Threat Protection", @"Microsoft\Windows Defender" })
                    if (p.StartsWith(Path.Combine(Environment.GetFolderPath(f), d) + "\\", StringComparison.OrdinalIgnoreCase)) return true;
            var n = Path.GetFileName(p).ToLowerInvariant(); return n == "msmpeng.exe" || n == "nissrv.exe" || n == "mpcmdrun.exe" || n == "mpdefendercoreservice.exe" || n == "mssense.exe" || n == "securityhealthservice.exe";
        }

        /// <summary>names of the rules this app made, read from the Windows Firewall's own list (any language, any script); null when that list could not be read</summary>
        public static List<string> Blocked()
        {
            var names = new SortedSet<string>(StringComparer.OrdinalIgnoreCase); var all = Fw.Rules(); if (all == null) return null;
            foreach (var r in all) if (r.Name.StartsWith(Prefix, StringComparison.Ordinal) && !r.Inbound && !r.Allow && r.Enabled) names.Add(r.Name);
            return names.ToList();
        }

        /// <summary>cut a program's internet: one consent for both rules; false when cancelled or refused</summary>
        public static bool Block(string exe, out string err)
        {
            err = null;
            if (!Usable(exe)) { err = "path"; return false; }
            if (Guard(exe)) { err = "guard"; return false; }
            var n = RuleName(exe);
            var add = "advfirewall firewall add rule name=\"" + n + "\" action=block program=\"" + exe + "\" enable=yes profile=any dir=";
            return Netsh(out err, "advfirewall firewall delete rule name=\"" + n + "\"", add + "out", add + "in") && Exists(n) == true;
        }

        /// <summary>a rule name this app could have made itself, and nothing that could leave its quotes</summary>
        public static bool OwnRule(string name) => name != null && name.Length < 400 && name.StartsWith(Prefix, StringComparison.Ordinal) && Plain(name);

        /// <summary>allow it again: removes only the rules with this name, which this app made</summary>
        public static bool Allow(string name, out string err)
        {
            err = null;
            if (!OwnRule(name)) { err = "name"; return false; }
            return Netsh(out err, "advfirewall firewall delete rule name=\"" + name + "\"") && Exists(name) == false;
        }

        /// <summary>all of them (used by the uninstaller); as many at a time, with one consent, as a command line holds</summary>
        public static bool AllowAll(List<string> names, out string err)
        {
            err = null; var part = new List<string>(); int size = 0; var all = names.Where(OwnRule).Select(n => "advfirewall firewall delete rule name=\"" + n + "\"").ToList();
            for (int i = 0; i <= all.Count; i++)
            {
                if (part.Count > 0 && (i == all.Count || size + all[i].Length > 6000)) { if (!Netsh(out err, part.ToArray())) return false; part.Clear(); size = 0; }
                if (i < all.Count) { part.Add(all[i]); size += all[i].Length + 50; }
            }
            return true;
        }

        /// <summary>null when the firewall's list could not be read</summary>
        public static bool? Exists(string name) => Blocked()?.Contains(name, StringComparer.OrdinalIgnoreCase);

        /// <summary>turns the firewall of one kind of network on (0 domain, 1 private, 2 public). There is no way to turn it off from this app.</summary>
        public static bool ProfileOn(int p, out string err)
        {
            err = null;
            if (p < 0 || p > 2) { err = "name"; return false; }
            var ok = Netsh(out err, "advfirewall set " + new[] { "domainprofile", "privateprofile", "publicprofile" }[p] + " state on");
            return ok && Fw.ProfileOn(p) == true;
        }

        /// <summary>no quote, percent sign, exclamation mark or control character: what stays inside a pair of quotes on a command line</summary>
        public static bool Plain(string s)
        {
            if (string.IsNullOrEmpty(s)) return false;
            foreach (var c in s) if (c == '"' || c == '%' || c == '!' || c < ' ' || c == '\u007f') return false;
            return true;
        }

        /// <summary>
        /// Runs netsh as administrator after Windows' own consent window. The commands travel on the command line and
        /// nowhere else. Until 1.2.1 they were written to a file in the temp folder, which another program of the same
        /// user could have swapped between the writing and the consent; there is no such file any more.
        /// </summary>
        static bool Netsh(out string err, params string[] commands)
        {
            err = null;
            var netsh = Sys("netsh.exe"); if (commands.Length == 1) return Admin(netsh, commands[0], 60000, out err);       // one command needs no shell
            var line = string.Join(" & ", commands.Select(c => "\"" + netsh + "\" " + c));
            return Admin(Sys("cmd.exe"), "/d /v:off /s /c \"" + line + "\"", 60000, out err);
        }

        /// <summary>one program of Windows itself, once, as administrator; every admin step of the app goes through here</summary>
        public static bool Admin(string file, string args, int ms, out string err)
        {
            err = null;
            if (NoAdmin) { err = "cancelled"; return false; }
            if (Bent()) { err = "bent"; return false; }
            var r = Run(file, args, true, ms);
            if (r.Cancelled) { err = "cancelled"; return false; }
            last = r.Code; return true;                     // whether it worked is read back from Windows by the caller
        }
        static int last;
        /// <summary>as Admin, and the program has to say that it went well</summary>
        public static bool AdminOk(string file, string args, int ms, out string err) { last = -1; if (!Admin(file, args, ms, out err)) return false; if (last == 0) return true; err = "failed"; return false; }

        /// <summary>Windows decides what "start a program" means in the registry, and a person's own part of it comes first. A bad program that
        /// changed it could put itself behind our consent window, so while such a change stands nothing is raised to administrator from here.</summary>
        static bool Bent()
        {
            try
            {
                using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Classes\exefile\shell")) if (k != null) return true;
                using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Classes\.exe")) if (k?.GetValue(null) is string s && s.Length > 0 && !s.Equals("exefile", StringComparison.OrdinalIgnoreCase)) return true;
                using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Classes\.exe\shell")) return k != null;
            }
            catch { return true; }
        }

        /// <summary>is this process already running as administrator? the tests that change this computer refuse to run otherwise, so that no
        /// other program can use them to raise a consent window in the name of Entekhab</summary>
        public static bool Elevated() { try { using (var i = WindowsIdentity.GetCurrent()) return new WindowsPrincipal(i).IsInRole(WindowsBuiltInRole.Administrator); } catch { return false; } }

        /// <summary>tests as a person without administrator rights: never raise a consent window nobody can answer</summary>
        public static bool NoAdmin;

        public static string Sys(string exe) => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), exe);

        public sealed class Result { public int Code = -1; public string Output; public bool Cancelled; }

        public static Result Run(string file, string args, bool admin, int ms)
        {
            var r = new Result();
            var psi = new ProcessStartInfo(file, args) { CreateNoWindow = true, WindowStyle = ProcessWindowStyle.Hidden, WorkingDirectory = Environment.SystemDirectory };
            if (admin) { psi.UseShellExecute = true; psi.Verb = "runas"; }
            else { psi.UseShellExecute = false; psi.RedirectStandardOutput = true; psi.StandardOutputEncoding = Oem(); }
            try
            {
                using (var p = Process.Start(psi))
                {
                    var o = new StringBuilder(); var end = new System.Threading.ManualResetEventSlim(admin);           // read on the side: a program that hangs is stopped when its time is over
                    if (!admin) { p.OutputDataReceived += (s, e) => { if (e.Data == null) { end.Set(); return; } lock (o) if (o.Length < 1 << 20) o.Append(e.Data).Append('\n'); }; p.BeginOutputReadLine(); }
                    if (!p.WaitForExit(ms)) { try { p.Kill(); } catch { } lock (o) r.Output = o.ToString(); return r; }
                    end.Wait(5000); lock (o) r.Output = o.ToString(); r.Code = p.ExitCode;
                }
            }
            catch (Win32Exception e) when (e.NativeErrorCode == 1223) { r.Cancelled = true; }   // the person said no to UAC
            catch (Exception) { }
            return r;
        }

        // ───────────────────────────────────────── file check
        public static string Sha256(string path)
        {
            using (var h = SHA256.Create()) using (var s = File.OpenRead(path)) return Hex(h.ComputeHash(s));
        }

        public static string Sha256(byte[] data) { using (var h = SHA256.Create()) return Hex(h.ComputeHash(data)); }

        /// <summary>the checker's verdict for one fingerprint: bad, sus, ok, unknown, pending; null when it cannot be reached</summary>
        public static async Task<Verdict> Lookup(string sha)
        {
            var r = await LookupMany(new List<string> { sha }).ConfigureAwait(false);
            return r != null && r.TryGetValue(sha ?? "", out var v) ? v : null;
        }

        /// <summary>up to 100 fingerprints at once; null when the checker cannot be reached. Only fingerprints are sent, no name and no path.</summary>
        public static async Task<Dictionary<string, Verdict>> LookupMany(List<string> shas)
        {
            shas = shas.Where(x => Regex.IsMatch(x ?? "", "^[0-9a-f]{64}$")).Distinct().Take(100).ToList();
            if (shas.Count == 0) return null;
            try
            {
                using (var c = new HttpClient { Timeout = TimeSpan.FromSeconds(25), MaxResponseContentBufferSize = 1 << 20 })
                {
                    c.DefaultRequestHeaders.UserAgent.ParseAdd("EntekhabWindows/" + Program.Version);
                    var body = new StringContent("{\"h\":[" + string.Join(",", shas.Select(x => "{\"s\":\"" + x + "\"}")) + "]}", Encoding.UTF8, "application/json");
                    var res = await c.PostAsync(Api, body).ConfigureAwait(false);
                    if (!res.IsSuccessStatusCode) return null;
                    var j = await res.Content.ReadAsStringAsync().ConfigureAwait(false);
                    var r = new Dictionary<string, Verdict>();
                    foreach (Match m in Regex.Matches(j, "\"([0-9a-f]{64})\"\\s*:\\s*\\{([^}]*)\\}"))
                    {
                        if (!shas.Contains(m.Groups[1].Value)) continue;
                        var v = new Verdict(); var t = m.Groups[2].Value;
                        var a = Regex.Match(t, "\"v\"\\s*:\\s*\"([a-z]{1,12})\""); v.V = a.Success ? a.Groups[1].Value : "pending";
                        a = Regex.Match(t, "\"n\"\\s*:\\s*(\\d{1,4})"); v.N = a.Success ? int.Parse(a.Groups[1].Value) : 0;
                        a = Regex.Match(t, "\"src\"\\s*:\\s*\"([^\"]{0,60})\""); v.Src = a.Success ? a.Groups[1].Value : "";
                        r[m.Groups[1].Value] = v;
                    }
                    return r.Count == 0 ? null : r;
                }
            }
            catch { return null; }
        }

        public sealed class Verdict { public string V; public int N; public string Src; }

        public static Encoding Oem() { try { return Encoding.GetEncoding(System.Globalization.CultureInfo.CurrentCulture.TextInfo.OEMCodePage); } catch { return Encoding.UTF8; } }

        static string Hex(byte[] b) { var sb = new StringBuilder(b.Length * 2); foreach (var x in b) sb.Append(x.ToString("x2")); return sb.ToString(); }

        // ───────────────────────────────────────── CI test (--fwtest report.json): run by .github/workflows/windows-app.yml
        public static async Task<int> SelfTest(string report)
        {
            if (!Elevated()) return 5;
            var log = new StringBuilder("{\n");
            bool ok = true;
            Action<string, string, bool> add = (k, v, pass) => { log.Append("  \"" + k + "\": \"" + v.Replace("\\", "/").Replace("\"", "'") + "\",\n"); if (!pass) ok = false; };
            try
            {
                var dir = Path.Combine(Path.GetTempPath(), "ek-fwtest"); Directory.CreateDirectory(dir);
                var exe = Path.Combine(dir, "ekcurl.exe");
                File.Copy(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "curl.exe"), exe, true);
                Func<string> net = () => { var r = Run(exe, "-s -o NUL -w %{http_code} --max-time 15 https://example.com/", false, 30000); return r.Code == 0 ? (r.Output ?? "").Trim() : "fail(" + r.Code + ")"; };
                var n0 = net(); add("before", n0, n0 == "200");
                string err; var b = Block(exe, out err); add("block", b + (err ?? ""), b);
                var listed = (Blocked() ?? new List<string>()).Contains(RuleName(exe)); add("listed", listed.ToString(), listed);
                var n1 = net(); add("whileBlocked", n1, n1.StartsWith("fail"));
                var a = Allow(RuleName(exe), out err); add("allow", a + (err ?? ""), a);
                var n2 = net(); add("afterAllow", n2, n2 == "200");
                var eicar = Encoding.ASCII.GetBytes("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*");
                Verdict v = null; for (int i = 0; i < 3 && (v == null || v.V == "pending"); i++) { v = await Lookup(Sha256(eicar)); if (v == null || v.V == "pending") await Task.Delay(20000); }
                add("eicar", v == null ? "unreachable" : v.V + " " + v.N + " " + v.Src, v == null || v.V == "bad" || v.V == "pending");   // the checker may be busy or away, and the window then says so; what may never come back is "clean"
                var clean = await Lookup(Sha256(Encoding.UTF8.GetBytes("entekhab clean test " + Guid.NewGuid())));
                add("clean", clean == null ? "unreachable" : clean.V, clean == null || clean.V == "unknown" || clean.V == "ok" || clean.V == "pending");
                add("pathGuard", (!Usable("C:\\x\"&del.exe")).ToString(), !Usable("C:\\x\"&del.exe"));
            }
            catch (Exception e) { add("error", e.GetType().Name + ": " + e.Message, false); }
            log.Append("  \"pass\": " + (ok ? "true" : "false") + "\n}\n");
            try { File.WriteAllText(report, log.ToString(), new UTF8Encoding(false)); } catch { }
            return ok ? 0 : 1;
        }
    }
}
