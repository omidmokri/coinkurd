// Author: Omid Dabbaghchi Mokri
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Entekhab
{
    /// <summary>
    /// The security window: overview and score, Microsoft Defender (or whichever antivirus is on), the Windows Firewall,
    /// start-up programs, open connections, Wi-Fi, files and links, and the list of what was changed. Author: Omid Dabbaghchi Mokri.
    ///
    /// The app is not an antivirus and does not claim to be: it shows what Windows' own protection says and asks that
    /// protection to act. How the window is kept closed to others:
    ///  • its page is packed inside the program (windows/security) and answered from memory; the window can reach no
    ///    other address, its policy allows no other script, and it opens no second window;
    ///  • the page can only ask for the commands in Do(); a path, a rule or a start-up entry counts only when this window
    ///    itself listed it before, so even a broken page could not name a file of its own choosing;
    ///  • a change is made only after the person says yes in a Windows message box, and those that need the administrator
    ///    get Windows' own consent window as well. Nothing is deleted by this app: quarantine is Defender's.
    /// </summary>
    sealed class SecurityForm : Form
    {
        const string Host = "https://security.entekhab.invalid/";              // ".invalid" can never be a real site
        static readonly Color Bg = Color.FromArgb(11, 11, 12);
        static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 1 << 24 };

        readonly WebView2 web = new WebView2();
        readonly string data; readonly Action<string> openSite;
        public readonly TaskCompletionSource<bool> Ready = new TaskCompletionSource<bool>();
        /// <summary>tests answer the yes/no questions themselves; a person always gets the box</summary>
        public Func<string, bool> Answer;

        // what this window has listed: only these can be acted on
        readonly HashSet<string> exes = new HashSet<string>(StringComparer.OrdinalIgnoreCase), rules = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        readonly Dictionary<string, Startup.Item> starts = new Dictionary<string, Startup.Item>();
        readonly Dictionary<string, string> shown = new Dictionary<string, string>();          // the list of changes, as it stood on the screen

        public SecurityForm(string dataDir, Action<string> openSite)
        {
            data = dataDir; this.openSite = openSite;
            Text = S.Get("secTitle"); BackColor = Bg; StartPosition = FormStartPosition.CenterScreen;
            ClientSize = new Size(1080, 740); MinimumSize = new Size(560, 520);
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
            web.Dock = DockStyle.Fill; web.DefaultBackgroundColor = Bg; Controls.Add(web);
            Load += async (o, e) => { try { await Init(); } catch (Exception x) { Ready.TrySetException(x); } };
        }

        protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); Native.DarkFrame(Handle); }
        protected override void OnShown(EventArgs e) { base.OnShown(e); Native.DarkFrame(Handle); }

        // ───────────────────────────────────────────── the page
        const string Policy = "default-src 'none'; script-src https://security.entekhab.invalid/; style-src https://security.entekhab.invalid/; font-src https://security.entekhab.invalid/; " +
                              "img-src https://security.entekhab.invalid/; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
        static readonly Dictionary<string, string> Files = new Dictionary<string, string>
        {
            ["index.html"] = "text/html; charset=utf-8", ["sec.css"] = "text/css; charset=utf-8", ["sec.js"] = "text/javascript; charset=utf-8", ["words.js"] = "text/javascript; charset=utf-8",
            ["logo.png"] = "image/png", ["vazir.woff2"] = "font/woff2", ["vazir-bold.woff2"] = "font/woff2"
        };

        async Task Init()
        {
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(data, "WebView2"));
            await web.EnsureCoreWebView2Async(env);
            var c = web.CoreWebView2;
            c.Settings.AreDevToolsEnabled = false; c.Settings.AreDefaultContextMenusEnabled = false; c.Settings.IsStatusBarEnabled = false; c.Settings.AreBrowserAcceleratorKeysEnabled = false;
            c.Settings.IsPasswordAutosaveEnabled = false; c.Settings.IsGeneralAutofillEnabled = false; c.Settings.AreHostObjectsAllowed = false; c.Settings.AreDefaultScriptDialogsEnabled = false;
            c.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            c.WebResourceRequested += (o, e) =>
            {
                var name = e.Request.Uri.StartsWith(Host, StringComparison.Ordinal) ? e.Request.Uri.Substring(Host.Length).Split('?', '#')[0] : null; if (name == "") name = "index.html";
                Stream body = null; if (name != null && Files.TryGetValue(name, out var type)) body = Assembly.GetExecutingAssembly().GetManifestResourceStream(name == "logo.png" ? name : "security/" + name); else type = "text/plain";
                e.Response = body == null ? env.CreateWebResourceResponse(null, 404, "Not found", "")
                    : env.CreateWebResourceResponse(body, 200, "OK", "Content-Type: " + type + "\r\nContent-Security-Policy: " + Policy + "\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nCache-Control: no-store");
            };
            c.NavigationStarting += (o, e) => { if (!(e.Uri ?? "").StartsWith(Host, StringComparison.Ordinal)) e.Cancel = true; };
            c.FrameNavigationStarting += (o, e) => e.Cancel = true;
            c.NewWindowRequested += (o, e) => e.Handled = true;
            c.DownloadStarting += (o, e) => e.Cancel = true;
            c.PermissionRequested += (o, e) => e.State = CoreWebView2PermissionState.Deny;
            c.WebMessageReceived += async (o, e) =>
            {
                if (!(e.Source ?? "").StartsWith(Host, StringComparison.Ordinal)) return;
                string m = null; try { m = e.TryGetWebMessageAsString(); } catch { }
                if (m != null && m.Length < 20000) await FromPage(m);
            };
            Scanner.Changed += ScanChanged; FormClosed += (o, e) => Scanner.Changed -= ScanChanged;
            c.Navigate(Host);
        }

        void ScanChanged() { try { if (!IsDisposed) BeginInvoke(new Action(() => Post(new { ev = "scan", d = Scanner.View() }))); } catch { } }
        void Post(object o) { try { if (!IsDisposed) web.CoreWebView2?.PostWebMessageAsString(Json.Serialize(o)); } catch { } }
        /// <summary>the reader changed the site's language</summary>
        public void Speak() { Text = S.Get("secTitle"); Post(new { ev = "lang", d = S.Lang }); }
        public Task<string> Script(string js) => web.CoreWebView2.ExecuteScriptAsync(js);
        public Task Picture(Stream s) => web.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, s);

        async Task FromPage(string m)
        {
            await Task.Yield();                                                            // out of the browser's own event first: a question box must not stand inside it
            Dictionary<string, object> q; try { q = Json.Deserialize<Dictionary<string, object>>(m); } catch { return; }
            if (q == null || !(q.TryGetValue("id", out var id) && id is int) || !(q.TryGetValue("c", out var cv) && cv is string cmd)) return;
            object d = null; string err = null;
            try { d = await Do(cmd, k => q.TryGetValue(k, out var v) ? v as string ?? "" : "", k => q.TryGetValue(k, out var v) && v is bool b && b); }
            catch (Refuse r) { err = r.Message; }
            catch (Exception x) { err = "error"; Debug.WriteLine(x); }
            Post(new { id, d, err });
        }

        sealed class Refuse : Exception { public Refuse(string why) : base(why) { } }

        bool Ask(string text)
        {
            if (Answer != null) return Answer(text);
            return MessageBox.Show(this, text, S.Get("secTitle"), MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2,
                S.Rtl ? MessageBoxOptions.RtlReading | MessageBoxOptions.RightAlign : 0) == DialogResult.Yes;
        }
        void Must(string text) { if (!Ask(text)) throw new Refuse("no"); }
        /// <summary>what a file name may show in a question: no line breaks and no marks that turn the text around</summary>
        static string Clean(string s, int max = 160) { s = Regex.Replace(s ?? "", @"[\p{Cc}\p{Cf}]", ""); return s.Length > max ? s.Substring(0, max / 2) + " … " + s.Substring(s.Length - max / 2) : s; }

        async Task<object> Change(Func<(bool ok, string err)> run, SecLog.Entry log)
        {
            var (ok, err) = await Task.Run(run);
            if (!ok) throw new Refuse(new[] { "cancelled", "guard", "bent", "path" }.Contains(err) ? err : "failed");
            return new { saved = log == null || SecLog.Add(log) };
        }

        // ───────────────────────────────────────────── what the page may ask for
        async Task<object> Do(string cmd, Func<string, string> s, Func<string, bool> b)
        {
            switch (cmd)
            {
                case "hello": Ready.TrySetResult(true); return new { lang = S.Lang, v = Program.Version, scan = Scanner.View() };
                case "health":
                    return await Task.Run(() => { var av = Av.Read(true); var l = Health.Read(av); return new { score = Health.Score(l), checks = l.Select(c => new { id = c.Id, st = c.State, v = Clean(c.Value) }) }; });

                // antivirus: Defender's own state, scans and updates
                case "av":
                    return await Task.Run(() =>
                    {
                        var a = Av.Read(true);
                        return new
                        {
                            state = a.On,
                            defender = a.Defender, rt = a.RealTime, svc = a.Service, tamper = a.Tamper, mode = a.Mode, ver = a.Version, upd = Ms(a.Updated), quick = Ms(a.Quick), full = Ms(a.Full), other = Clean(a.Other), tool = Av.Tool() != null,
                            products = a.Products.Select(p => new { n = Clean(p.Name), on = p.On, fresh = p.Fresh }),
                            threats = a.Threats?.Select(t => new { n = Clean(t.Name), w = Clean(t.Where), st = t.Status, sev = t.Severity, at = Ms(t.At), open = Av.Open(t) })
                        };
                    });
                case "scan":
                    {
                        var kind = s("k"); string target = null;
                        if (kind == "folder") { target = PickFolder(); if (target == null) throw new Refuse("no"); }
                        else if (kind != "quick" && kind != "full") throw new Refuse("bad");
                        if (!Scanner.Start(kind, target)) throw new Refuse(Scanner.Busy ? "busy" : "notool");
                        return Scanner.View();
                    }
                case "defs":
                    if (b("admin")) Must(S.Get("askDefs"));
                    return await Task.Run(() => Scanner.UpdateLists(b("admin"), out var e) ? (object)true : throw new Refuse(e));
                case "open":
                    {
                        var where = new Dictionary<string, string> { ["av"] = "windowsdefender://threat/", ["history"] = "windowsdefender://history/", ["avset"] = "windowsdefender://threatsettings/", ["fw"] = "windowsdefender://network/", ["home"] = "windowsdefender:",
                            ["update"] = "ms-settings:windowsupdate", ["smart"] = "windowsdefender://smartscreenpua/", ["proxy"] = "ms-settings:network-proxy", ["rdp"] = "ms-settings:remotedesktop", ["disk"] = "ms-settings:deviceencryption", ["wifi"] = "ms-settings:network-wifi",
                            ["uac"] = Sec.Sys("UserAccountControlSettings.exe"), ["startup"] = "ms-settings:startupapps", ["boot"] = "windowsdefender://devicesecurity/" };
                        if (!where.TryGetValue(s("p"), out var u)) throw new Refuse("bad");
                        if (Answer == null) Process.Start(new ProcessStartInfo(u) { UseShellExecute = true });
                        return true;
                    }

                // firewall
                case "fw":
                    {
                        var r = await Task.Run(() => { var all = Fw.Rules(); return (on: new[] { Fw.ProfileOn(0), Fw.ProfileOn(1), Fw.ProfileOn(2) }, cur: Fw.Current(), unread: all == null, apps: Fw.Allowed(all ?? new List<Fw.Rule>()),
                            cut: (all ?? new List<Fw.Rule>()).Where(x => Sec.OwnRule(x.Name) && !x.Allow && !x.Inbound && x.Enabled).GroupBy(x => x.Name).Select(g => g.First()).ToList()); });
                        foreach (var a in r.apps) if (!a.Any) exes.Add(a.Path); foreach (var x in r.cut) rules.Add(x.Name);
                        return new
                        {
                            r.on, r.cur, r.unread,
                            cut = r.cut.Select(x => new { rule = x.Name, n = Clean(FileInfoOf.Title(x.App)), p = Clean(x.App, 400) }),
                            apps = r.apps.Select(a => new { p = a.Path, n = Clean(a.Name), pub = a.Public, win = a.Windows, gone = a.Missing, any = a.Any, ports = Clean(a.Ports), by = Clean(a.Signer), cut = r.cut.Any(x => x.App.Equals(a.Path, StringComparison.OrdinalIgnoreCase)), ok = !a.Any && Sec.Usable(a.Path) && !Sec.Guard(a.Path) })
                        };
                    }
                case "fwon":
                    {
                        if (!int.TryParse(s("n"), out var n) || n < 0 || n > 2) throw new Refuse("bad");
                        Must(string.Format(S.Get("askFwOn"), S.Get("net" + n)));
                        return await Change(() => (Sec.ProfileOn(n, out var e), e), new SecLog.Entry { Kind = "fwon", Net = n, Name = "" });
                    }
                case "cut":
                    {
                        var exe = s("p");
                        if (b("pick")) { exe = PickExe(); if (exe == null) throw new Refuse("no"); } else if (!exes.Contains(exe)) throw new Refuse("bad");
                        return await Cut(exe, new SecLog.Entry { Kind = "cut" });
                    }
                case "allow":
                    {
                        var rule = s("r"); if (!rules.Contains(rule) || !Sec.OwnRule(rule)) throw new Refuse("bad");
                        return await GiveBack(rule, new SecLog.Entry { Kind = "allow" });
                    }

                // programs that start with Windows
                case "start":
                    {
                        var (l, whole) = await Task.Run(() => { var x = Startup.Read(); return (x, Startup.Whole); }); starts.Clear(); int i = 0; var o = new List<object>();
                        foreach (var x in l) { var k = "s" + i++; starts[k] = x; o.Add(new { k, n = Clean(x.Title), e = Clean(x.Name), p = Clean(x.Command, 500), by = Clean(x.Signer), on = x.On, all = x.Machine, ro = x.ReadOnly, note = x.Note, win = FileInfoOf.InWindows(x.Path), task = x.Place == "task" }); }
                        return new { list = o, whole };
                    }
                case "startset":
                    {
                        if (!starts.TryGetValue(s("k"), out var x) || x.ReadOnly) throw new Refuse("bad");
                        return await Switch(x, b("on"), new SecLog.Entry { Kind = "start" });
                    }

                // connections and Wi-Fi
                case "net":
                    {
                        var l = await Task.Run(() => Net.Read()); if (l == null) throw new Refuse("read"); foreach (var a in l) if (a.Path != null) exes.Add(a.Path);
                        return l.Select(a => new { n = Clean(a.Name), p = a.Path ?? "", open = a.Open, local = a.Local, to = a.To, win = a.Windows, hid = a.Hidden, by = Clean(a.Signer), ok = a.Path != null && !a.Windows && Sec.Usable(a.Path) && !Sec.Guard(a.Path) });
                    }
                case "wifi": return await Task.Run(() => { var w = Wifi.Read(); return new { bad = w.Failed, on = w.Connected, n = Clean(w.Name), auth = w.Auth, lv = w.Level, kind = w.Kind }; });

                // files: fingerprints to the checker, and Defender's own look at one file
                case "file": { var f = PickFile(); if (f == null) throw new Refuse("no"); return await Files_.One(f); }
                case "programs": return await Files_.Many(n => BeginInvoke(new Action(() => Post(new { ev = "prog", d = n }))));
                case "link":
                    {
                        var u = s("u").Trim(); if (u.Length < 4 || u.Length > 2000) throw new Refuse("bad");
                        openSite("safety/#u=" + Uri.EscapeDataString(u)); return true;             // filled in on the site; the person presses "check" there
                    }

                // what was changed, and back again
                case "log":
                    {
                        var l = SecLog.All(); var whole = SecLog.Whole; shown.Clear(); foreach (var e in l) shown[e.Id] = SecLog.Print(e);
                        return new { whole, list = l.Select(e => new { id = e.Id, at = e.At * 1000, k = e.Kind, n = Clean(e.Name), p = Clean(e.Exe, 400), net = e.Net, on = e.On, u = e.Undone, back = e.Kind != "fwon" }) };
                    }
                case "undo": return await Undo(s("i"));
                default: throw new Refuse("bad");
            }
        }

        // ───────────────────────────────────────────── the four changes. An undo comes through here too: same questions, same refusals.
        async Task<object> Cut(string exe, SecLog.Entry log)
        {
            if (!Sec.Usable(exe)) throw new Refuse("path"); if (Sec.Guard(exe)) throw new Refuse("guard");
            if (string.Equals(Path.GetFullPath(exe), Path.GetFullPath(Application.ExecutablePath), StringComparison.OrdinalIgnoreCase)) throw new Refuse("self");
            Must(string.Format(S.Get(FileInfoOf.InWindows(exe) ? "askCutWin" : "askCut"), Clean(FileInfoOf.Title(exe)), Clean(exe, 400)));
            if (log != null) { log.Name = FileInfoOf.Title(exe); log.Exe = exe; log.Rule = Sec.RuleName(exe); }
            return await Change(() => (Sec.Block(exe, out var e), e), log);
        }

        /// <summary>the question names the program that stands in the live rule, not one from a list or a file</summary>
        async Task<object> GiveBack(string rule, SecLog.Entry log)
        {
            if (!Sec.OwnRule(rule)) throw new Refuse("bad");
            var all = await Task.Run(() => Fw.Rules()); if (all == null) throw new Refuse("read");
            var apps = all.Where(x => x.Name.Equals(rule, StringComparison.OrdinalIgnoreCase)).Select(x => x.App).Distinct(StringComparer.OrdinalIgnoreCase).ToList(); if (apps.Count == 0) throw new Refuse("gone");
            Must(string.Format(S.Get("askAllow"), Clean(FileInfoOf.Title(apps[0]))) + "\n\n" + string.Join("\n", apps.Take(4).Select(x => Clean(x, 400))));
            if (log != null) { log.Name = FileInfoOf.Title(apps[0]); log.Exe = apps[0]; log.Rule = rule; }
            return await Change(() => (Sec.Allow(rule, out var e), e), log);
        }

        async Task<object> Switch(Startup.Item x, bool on, SecLog.Entry log)
        {
            Must(string.Format(S.Get(on ? "askStartOn" : "askStartOff"), Clean(x.Title)) + "\n\n" + Clean(x.Name) + "\n" + Clean(x.Command, 400));
            if (log != null) { log.Name = x.Name; log.List = x.List; log.Machine = x.Machine; log.On = on; log.Exe = x.Path ?? ""; }
            return await Change(() => (Startup.Set(x.Machine, x.List, x.Name, on, out var e), e), log);
        }

        /// <summary>what was listed on the screen has to be, word for word, what is still in the file; and what it speaks of has to exist in Windows now.
        /// Turning the firewall on is not undone from here: Windows' own settings do that.</summary>
        async Task<object> Undo(string id)
        {
            var e = SecLog.Find(id); if (e == null || e.Undone || !shown.TryGetValue(id, out var p) || p != SecLog.Print(e)) throw new Refuse("bad");
            object r;
            switch (e.Kind)
            {
                case "cut": r = await GiveBack(e.Rule, null); break;
                case "allow": r = await Cut(e.Exe, null); break;
                case "start":
                    var x = (await Task.Run(() => Startup.Read())).FirstOrDefault(i => !i.ReadOnly && i.Machine == e.Machine && i.List == e.List && i.Name == e.Name); if (x == null) throw new Refuse("gone");
                    r = await Switch(x, !e.On, null); break;
                default: throw new Refuse("bad");
            }
            return SecLog.Mark(e.Id) ? r : new { saved = false };
        }

        static long Ms(DateTime? d) => d == null ? 0 : new DateTimeOffset(DateTime.SpecifyKind(d.Value, DateTimeKind.Utc)).ToUnixTimeMilliseconds();

        /// <summary>tests put the file here instead of clicking through Windows' own file window</summary>
        public string TestFile, TestExe, TestFolder;
        string PickExe() { if (Answer != null) return TestExe; using (var d = new OpenFileDialog { Filter = "*.exe|*.exe", Title = S.Get("fwBlock") }) return d.ShowDialog(this) == DialogResult.OK ? d.FileName : null; }
        string PickFile() { if (Answer != null) return TestFile; using (var d = new OpenFileDialog { Title = S.Get("fcPick") }) return d.ShowDialog(this) == DialogResult.OK ? d.FileName : null; }
        string PickFolder() { if (Answer != null) return TestFolder; using (var d = new FolderBrowserDialog { Description = S.Get("pickFolder"), ShowNewFolderButton = false }) return d.ShowDialog(this) == DialogResult.OK ? d.SelectedPath : null; }
    }

    /// <summary>one scan at a time, run by Microsoft Defender itself; it goes on when the window is closed</summary>
    static class Scanner
    {
        public static event Action Changed;
        static readonly object Gate = new object();
        static string kind = "", state = "", detail = ""; static DateTime began, ended; static int found;
        public static bool Busy { get { lock (Gate) return state == "run"; } }
        public static object View() { lock (Gate) return new { k = kind, st = state, n = found, why = detail, from = began.Year < 2000 ? 0 : new DateTimeOffset(began).ToUnixTimeMilliseconds(), to = ended.Year < 2000 ? 0 : new DateTimeOffset(ended).ToUnixTimeMilliseconds() }; }

        /// <summary>a path inside quotes for a Microsoft command-line tool: a backslash before the closing quote would escape it</summary>
        public static string Quote(string p) => "\"" + (p.EndsWith("\\") ? p + "\\" : p) + "\"";

        public static bool Start(string k, string target)
        {
            var tool = Av.Tool(); if (tool == null) return false;
            if (k == "folder" && (!Sec.Plain(target) || !Path.IsPathRooted(target) || !(Directory.Exists(target) || File.Exists(target)))) return false;
            lock (Gate) { if (state == "run") return false; kind = k; state = "run"; found = 0; detail = ""; began = DateTime.UtcNow; ended = default(DateTime); }
            Changed?.Invoke();
            var args = "-Scan -ScanType " + (k == "quick" ? "1" : k == "full" ? "2" : "3 -File " + Quote(target));
            Task.Run(() =>
            {
                var (st, n, why) = Read(Sec.Run(tool, args, false, k == "full" ? 24 * 3600 * 1000 : 3 * 3600 * 1000));
                // in a folder's scan, what the live watch took out of the way first counts too; what lies elsewhere does not
                if (st != "failed") try { var t = Av.Threats(out _); if (t != null) n = Math.Max(n, t.Count(x => k == "folder" ? x.At > began.AddSeconds(-30) && x.Where.StartsWith(target.TrimEnd('\\') + "\\", StringComparison.OrdinalIgnoreCase) : x.At > began)); if (n > 0) st = "found"; } catch { }
                lock (Gate) { state = st; found = n; detail = why; ended = DateTime.UtcNow; }
                Changed?.Invoke();
            });
            return true;
        }

        /// <summary>the tool's own words: "found no threats", "found 1 threats", "was skipped", or a failure with its code. "clean" only when it says so;
        /// "done" when it only says, by its exit code 0, that nothing is left that needs the person.</summary>
        public static (string st, int n, string why) Read(Sec.Result r)
        {
            var o = r.Output ?? ""; var m = Regex.Match(o, @"found (\d+) threat", RegexOptions.IgnoreCase);
            if (m.Success) return ("found", int.Parse(m.Groups[1].Value), "");
            if (Regex.IsMatch(o, "(was|were|been) skipped|skipping", RegexOptions.IgnoreCase)) return ("skipped", 0, "");
            if (Regex.IsMatch(o, "found no threats", RegexOptions.IgnoreCase)) return ("clean", 0, "");
            if (r.Code == 0) return ("done", 0, "");
            var hr = Regex.Match(o, "0x[0-9a-fA-F]{8}"); return ("failed", 0, hr.Success ? hr.Value : "exit " + r.Code);
        }

        public static bool UpdateLists(bool admin, out string err)
        {
            err = "failed"; var tool = Av.Tool(); if (tool == null) { err = "notool"; return false; }
            if (admin) return Sec.AdminOk(tool, "-SignatureUpdate", 300000, out err);
            var r = Sec.Run(tool, "-SignatureUpdate", false, 300000); if (r.Code == 0) return true;
            err = "needadmin"; return false;
        }
    }

    /// <summary>file checks: the fingerprint goes to entekhab's checker (VirusTotal), the file itself stays here</summary>
    static class Files_
    {
        static readonly string[] Risky = "exe msi scr com bat cmd ps1 vbs vbe js jse wsf hta lnk dll jar iso img docm xlsm pptm doc xls rtf pdf zip rar 7z apk".Split(' ');
        const long Max = 300L * 1024 * 1024;

        public static async Task<object> One(string f)
        {
            string sha = null, by = ""; long size = 0; try { await Task.Run(() => { size = new FileInfo(f).Length; sha = Sec.Sha256(f); by = FileInfoOf.Signer(f); }); } catch { }
            if (sha == null) return new { n = Path.GetFileName(f), st = "unread" };
            Sec.Verdict v = null; for (int i = 0; i < 4; i++) { v = await Sec.Lookup(sha); if (v == null || v.V != "pending") break; await Task.Delay(12000); }
            string d = "none"; var tool = Av.Tool();
            if (tool != null && Sec.Plain(f)) d = await Task.Run(() => Scanner.Read(Sec.Run(tool, "-Scan -ScanType 3 -File " + Scanner.Quote(f), false, 600000)).st);
            if (d == "clean" && !File.Exists(f)) d = "found";                                     // Defender has already taken it away
            return new { n = Path.GetFileName(f), sha, size, by, st = v == null ? "net" : v.V, c = v?.N ?? 0, src = v?.Src ?? "", def = d, two = Double(f) };
        }

        /// <summary>a program dressed as a document: invoice.pdf.exe, or a name turned around by hidden marks</summary>
        public static bool Double(string f)
        {
            var n = Path.GetFileName(f); return Regex.IsMatch(n, @"[\u202a-\u202e\u2066-\u2069]") || Regex.IsMatch(n, @"\.(pdf|docx?|xlsx?|pptx?|jpe?g|png|gif|mp4|mp3|txt|zip)\s*\.(exe|scr|com|bat|cmd|ps1|vbs|js|hta|lnk|msi)$", RegexOptions.IgnoreCase);
        }

        /// <summary>programs running now, programs that start with Windows, and risky kinds of files in Downloads and on the desktop; Windows' own files and Microsoft's signed ones are left out</summary>
        public static List<string> Gather(out bool all)
        {
            bool full = false, whole = true;
            var l = new HashSet<string>(StringComparer.OrdinalIgnoreCase); Action<string> add = p => { if (p == null || !File.Exists(p) || FileInfoOf.InWindows(p) || FileInfoOf.Microsoft(FileInfoOf.Signer(p))) return; if (l.Count < 300) l.Add(p); else if (!l.Contains(p)) full = true; };
            foreach (var p in Process.GetProcesses()) { try { var f = p.Id > 4 ? Net.PathOf(p.Id) : null; if (f == null && p.Id > 4 && p.ProcessName != "Registry" && p.ProcessName != "Memory Compression" && p.ProcessName != "Secure System") whole = false; add(f); } catch { } finally { p.Dispose(); } }
            foreach (var i in Startup.Read()) add(i.Path); whole &= Startup.Whole;
            foreach (var d in new[] { Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads"), Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory) })
                try { foreach (var f in new DirectoryInfo(d).EnumerateFiles().Where(f => Risky.Contains(f.Extension.TrimStart('.').ToLowerInvariant()) && f.Length > 0).OrderByDescending(f => f.LastWriteTimeUtc).Take(200)) add(f.FullName); } catch (DirectoryNotFoundException) { } catch { whole = false; }
            all = whole && !full; return l.ToList();
        }

        public static async Task<object> Many(Action<int[]> progress)
        {
            var (files, whole) = await Task.Run(() => { var l = Gather(out var a); return (l, a); }); var by = new Dictionary<string, string>(); int done = 0, left = 0;
            await Task.Run(() => { foreach (var f in files) { try { if (new FileInfo(f).Length < Max) by[Sec.Sha256(f)] = f; else left++; } catch { left++; } if (++done % 5 == 0) progress(new[] { done, files.Count }); } });
            var ans = new Dictionary<string, Sec.Verdict>(); bool net = true;
            for (int round = 0; round < 3 && net; round++)
            {
                var ask = by.Keys.Where(k => !ans.TryGetValue(k, out var v) || v.V == "pending").ToList(); if (ask.Count == 0) break; if (round > 0) await Task.Delay(15000);
                for (int i = 0; i < ask.Count; i += 100) { var r = await Sec.LookupMany(ask.Skip(i).Take(100).ToList()); if (r == null) { net = false; break; } foreach (var kv in r) ans[kv.Key] = kv.Value; }
            }
            return new
            {
                total = by.Count, net, whole, left, wait = net ? by.Keys.Count(k => !ans.TryGetValue(k, out var v) || v.V == "pending" || v.V == "nocheck") : 0, unk = by.Keys.Count(k => ans.TryGetValue(k, out var v) && v.V == "unknown"),
                hits = by.Where(kv => ans.TryGetValue(kv.Key, out var v) && (v.V == "bad" || v.V == "sus")).Select(kv => new { n = Path.GetFileName(kv.Value), p = kv.Value, st = ans[kv.Key].V, c = ans[kv.Key].N, src = ans[kv.Key].Src })
            };
        }
    }
}
