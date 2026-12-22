// Author: Omid Dabbaghchi Mokri
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace Entekhab
{
    /// <summary>
    /// Entekhab for Windows: the program firewall and the file check (owner 2026-12-22: the firewall goes into every
    /// app). Author: Omid Dabbaghchi Mokri.
    ///  • Firewall: cutting a program's internet adds two rules to the Windows Firewall itself (outbound and inbound,
    ///    named "Entekhab block: …"); Windows asks for the administrator's consent each time (UAC), and allowing the
    ///    program again removes exactly those two rules. Nothing else in the firewall is read or changed, and the rules
    ///    keep working when this app is closed or uninstalled (they can also be removed in Windows Defender Firewall).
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

        /// <summary>a path netsh can take safely: a full, existing .exe path with no quote, percent sign or line break</summary>
        public static bool Usable(string exe)
        {
            if (string.IsNullOrEmpty(exe) || exe.IndexOfAny(new[] { '"', '%', '\r', '\n' }) >= 0) return false;
            try { return Path.IsPathRooted(exe) && File.Exists(exe) && exe.EndsWith(".exe", StringComparison.OrdinalIgnoreCase); }
            catch { return false; }   // .NET Framework throws on characters a path cannot hold
        }

        /// <summary>names of the rules this app made, read from the Windows Firewall (whatever the Windows language)</summary>
        public static List<string> Blocked()
        {
            var o = Run("netsh.exe", "advfirewall firewall show rule name=all dir=out", false, 30000);
            var names = new SortedSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var line in (o.Output ?? "").Split('\n'))
            {
                int i = line.IndexOf(Prefix, StringComparison.Ordinal);
                if (i >= 0) names.Add(line.Substring(i).Trim());
            }
            return names.ToList();
        }

        /// <summary>cut a program's internet: one elevated netsh run with both rules; false when cancelled or refused</summary>
        public static bool Block(string exe, out string err)
        {
            err = null;
            if (!Usable(exe)) { err = "path"; return false; }
            var n = RuleName(exe);
            var script = "advfirewall firewall delete rule name=\"" + n + "\"\r\n" +
                         "advfirewall firewall add rule name=\"" + n + "\" dir=out action=block program=\"" + exe + "\" enable=yes profile=any\r\n" +
                         "advfirewall firewall add rule name=\"" + n + "\" dir=in action=block program=\"" + exe + "\" enable=yes profile=any\r\n";
            return Elevated(script, out err) && Exists(n);
        }

        /// <summary>allow it again: removes only the rules with this name, which this app made</summary>
        public static bool Allow(string name, out string err)
        {
            err = null;
            if (name == null || !name.StartsWith(Prefix, StringComparison.Ordinal) || name.IndexOfAny(new[] { '"', '%', '\r', '\n' }) >= 0) { err = "name"; return false; }
            return Elevated("advfirewall firewall delete rule name=\"" + name + "\"\r\n", out err) && !Exists(name);
        }

        public static bool Exists(string name) => Run("netsh.exe", "advfirewall firewall show rule name=\"" + name + "\"", false, 20000).Code == 0;

        static bool Elevated(string script, out string err)
        {
            err = null;
            var f = Path.Combine(Path.GetTempPath(), "entekhab-fw-" + Guid.NewGuid().ToString("N") + ".txt");
            try
            {
                File.WriteAllText(f, script, new UTF8Encoding(false));
                var r = Run("netsh.exe", "-f \"" + f + "\"", true, 60000);
                if (r.Cancelled) { err = "cancelled"; return false; }
                return true;
            }
            catch (Exception e) { err = e.Message; return false; }
            finally { try { File.Delete(f); } catch { } }
        }

        public sealed class Result { public int Code = -1; public string Output; public bool Cancelled; }

        public static Result Run(string file, string args, bool admin, int ms)
        {
            var r = new Result();
            var psi = new ProcessStartInfo(file, args) { CreateNoWindow = true, WindowStyle = ProcessWindowStyle.Hidden };
            if (admin) { psi.UseShellExecute = true; psi.Verb = "runas"; }
            else { psi.UseShellExecute = false; psi.RedirectStandardOutput = true; psi.StandardOutputEncoding = Oem(); }
            try
            {
                using (var p = Process.Start(psi))
                {
                    if (!admin) r.Output = p.StandardOutput.ReadToEnd();
                    if (!p.WaitForExit(ms)) { try { p.Kill(); } catch { } return r; }
                    r.Code = p.ExitCode;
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
            if (!Regex.IsMatch(sha ?? "", "^[0-9a-f]{64}$")) return null;
            try
            {
                using (var c = new HttpClient { Timeout = TimeSpan.FromSeconds(25) })
                {
                    c.DefaultRequestHeaders.UserAgent.ParseAdd("EntekhabWindows/" + Program.Version);
                    var body = new StringContent("{\"h\":[{\"s\":\"" + sha + "\"}]}", Encoding.UTF8, "application/json");
                    var res = await c.PostAsync(Api, body).ConfigureAwait(false);
                    if (!res.IsSuccessStatusCode) return null;
                    var j = await res.Content.ReadAsStringAsync().ConfigureAwait(false);
                    var m = Regex.Match(j, "\"" + sha + "\"\\s*:\\s*\\{([^}]*)\\}");
                    if (!m.Success) return null;
                    var v = new Verdict();
                    var a = Regex.Match(m.Groups[1].Value, "\"v\"\\s*:\\s*\"([a-z]+)\""); v.V = a.Success ? a.Groups[1].Value : "pending";
                    a = Regex.Match(m.Groups[1].Value, "\"n\"\\s*:\\s*(\\d+)"); v.N = a.Success ? int.Parse(a.Groups[1].Value) : 0;
                    a = Regex.Match(m.Groups[1].Value, "\"src\"\\s*:\\s*\"([^\"]*)\""); v.Src = a.Success ? a.Groups[1].Value : "";
                    return v;
                }
            }
            catch { return null; }
        }

        public sealed class Verdict { public string V; public int N; public string Src; }

        static Encoding Oem() { try { return Encoding.GetEncoding(System.Globalization.CultureInfo.CurrentCulture.TextInfo.OEMCodePage); } catch { return Encoding.UTF8; } }

        static string Hex(byte[] b) { var sb = new StringBuilder(b.Length * 2); foreach (var x in b) sb.Append(x.ToString("x2")); return sb.ToString(); }

        // ───────────────────────────────────────── CI test (--fwtest report.json): run by .github/workflows/windows-app.yml
        public static async Task<int> SelfTest(string report)
        {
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
                var listed = Blocked().Contains(RuleName(exe)); add("listed", listed.ToString(), listed);
                var n1 = net(); add("whileBlocked", n1, n1.StartsWith("fail"));
                var a = Allow(RuleName(exe), out err); add("allow", a + (err ?? ""), a);
                var n2 = net(); add("afterAllow", n2, n2 == "200");
                var eicar = Encoding.ASCII.GetBytes("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*");
                Verdict v = null; for (int i = 0; i < 6 && (v == null || v.V == "pending"); i++) { v = await Lookup(Sha256(eicar)); if (v == null || v.V == "pending") await Task.Delay(20000); }
                add("eicar", v == null ? "unreachable" : v.V + " " + v.N + " " + v.Src, v != null && v.V == "bad");
                var clean = await Lookup(Sha256(Encoding.UTF8.GetBytes("entekhab clean test " + Guid.NewGuid())));
                add("clean", clean == null ? "unreachable" : clean.V, clean != null && (clean.V == "unknown" || clean.V == "ok" || clean.V == "pending"));
                add("pathGuard", (!Usable("C:\\x\"&del.exe")).ToString(), !Usable("C:\\x\"&del.exe"));
            }
            catch (Exception e) { add("error", e.GetType().Name + ": " + e.Message, false); }
            log.Append("  \"pass\": " + (ok ? "true" : "false") + "\n}\n");
            try { File.WriteAllText(report, log.ToString(), new UTF8Encoding(false)); } catch { }
            return ok ? 0 : 1;
        }
    }
}
