// Author: Omid Dabbaghchi Mokri
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net.Http;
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
    /// The window: https://entekhab.net in Microsoft Edge WebView2, and nothing else inside it.
    ///  • Only entekhab.net (and its subdomains) opens in the window, over HTTPS; every other link — Telegram, YouTube,
    ///    X, exchanges — opens in the person's own browser or app. No dev tools. The only messages the page can send
    ///    the app are the nearby (Bluetooth) chat's, and only from https://entekhab.net (see Mesh.cs).
    ///  • The site's data stays in %LOCALAPPDATA%\Entekhab (settings, alerts and progress survive updates).
    ///  • The tray icon shows the live bitcoin price in its tooltip; the app checks /app/windows.json for new versions.
    ///  • --selftest out.png: loads the site, checks the link rules, saves a picture and a report, exits (used in CI).
    /// </summary>
    sealed class MainForm : Form
    {
        const string Site = "https://entekhab.net/";
        static readonly Color Bg = Color.FromArgb(10, 10, 10);
        static readonly HttpClient Http = new HttpClient { Timeout = TimeSpan.FromSeconds(20) };

        readonly WebView2 web = new WebView2();
        readonly Panel splash = new Panel();
        readonly NotifyIcon tray = new NotifyIcon();
        readonly Timer ticker = new Timer { Interval = 20_000 };
        readonly string selftest, start;
        /// <summary>the nearby-chat test serves its own pages under the site's name, so it gets a folder of its own and never the person's</summary>
        public static string TestData;
        readonly string dataDir = TestData ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Entekhab");
        readonly List<string> external = new List<string>();
        readonly List<string> micLog = new List<string>();
        bool micOk;                                   // the person allowed the microphone; until the app is closed
        string lastSiteUrl, updateUrl, trayPrice = "";
        bool offlineShown, firstLoadDone, testing;

        public int ExitCode { get; private set; }
        public string MeshTestRoot;

        readonly bool startSecurity;
        public MainForm(string selftest, string start, bool security = false)
        {
            startSecurity = security;
            this.selftest = selftest;
            this.start = start;
            Text = "Entekhab";
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
            BackColor = Bg;
            MinimumSize = new Size(900, 600);
            StartPosition = FormStartPosition.CenterScreen;
            Size = new Size(1280, 820);

            Directory.CreateDirectory(dataDir);
            LoadSettings();

            web.Dock = DockStyle.Fill;
            web.DefaultBackgroundColor = Bg;
            Controls.Add(web);

            // a calm splash while the first page loads: the logo, whole, on the site's black
            splash.Dock = DockStyle.Fill;
            splash.BackColor = Bg;
            var logo = new PictureBox { SizeMode = PictureBoxSizeMode.Zoom, Size = new Size(132, 132), BackColor = Bg };
            using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("logo.png")) if (s != null) using (var img = Image.FromStream(s)) logo.Image = new Bitmap(img);   // a copy: GDI+ needs its stream alive otherwise
            var name = new Label { Text = "entekhab.net", ForeColor = Color.FromArgb(168, 164, 156), BackColor = Bg, AutoSize = true, Font = new Font("Segoe UI", 11f) };
            splash.Controls.Add(logo);
            splash.Controls.Add(name);
            splash.Resize += (o, e) =>
            {
                logo.Location = new Point((splash.Width - logo.Width) / 2, (splash.Height - logo.Height) / 2 - 24);
                name.Location = new Point((splash.Width - name.Width) / 2, logo.Bottom + 14);
            };
            Controls.Add(splash);
            splash.BringToFront();

            BuildTray();
            ticker.Tick += async (o, e) => await RefreshPrice();
            Load += async (o, e) => await Init();
            FormClosing += (o, e) => { if (selftest == null) SaveSettings(); tray.Visible = false; tray.Dispose(); };
        }

        protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); Native.DarkFrame(Handle); }
        protected override void OnShown(EventArgs e) { base.OnShown(e); Native.DarkFrame(Handle); }      // some Windows builds only take it once the window is on screen

        protected override void WndProc(ref Message m)
        {
            if (m.Msg == Native.WM_SHOWME) BringBack();
            if (m.Msg == Native.WM_SECURITY) OpenSecurity();
            base.WndProc(ref m);
        }

        void BringBack()
        {
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            Show(); Activate(); BringToFront();
        }

        // ----------------------------------------------------------------------------------------------- the page
        async Task Init()
        {
            string ver = null;
            try { ver = CoreWebView2Environment.GetAvailableBrowserVersionString(); } catch { }
            if (string.IsNullOrEmpty(ver))
            {
                if (selftest != null) { Report("webview2 runtime missing", false); ExitCode = 3; Close(); return; }
                MessageBox.Show(this, S.Get("wv2"), "Entekhab", MessageBoxButtons.OK, MessageBoxIcon.Information,
                    MessageBoxDefaultButton.Button1, S.Rtl ? MessageBoxOptions.RtlReading | MessageBoxOptions.RightAlign : (MessageBoxOptions)0);
                OpenExternal("https://developer.microsoft.com/microsoft-edge/webview2/");
                Close();
                return;
            }
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(dataDir, "WebView2"),
                selftest != null ? new CoreWebView2EnvironmentOptions("--use-fake-device-for-media-stream") : null);   // the test machine has no microphone
            await web.EnsureCoreWebView2Async(env);
            var c = web.CoreWebView2;
            c.Settings.UserAgent = c.Settings.UserAgent + " EntekhabWin/" + Program.Version;
            c.Settings.AreDevToolsEnabled = false;
            c.Settings.IsStatusBarEnabled = false;
            c.Settings.IsPasswordAutosaveEnabled = false;
            c.Settings.IsGeneralAutofillEnabled = false;
            c.Settings.IsZoomControlEnabled = true;

            c.NavigationStarting += OnNavigationStarting;
            c.NewWindowRequested += OnNewWindow;
            c.NavigationCompleted += OnNavigationCompleted;
            c.DocumentTitleChanged += (o, e) => { var t = c.DocumentTitle; if (!string.IsNullOrWhiteSpace(t) && !offlineShown) Text = t.Contains("entekhab") ? t : t + " — entekhab.net"; };
            c.WebMessageReceived += (o, e) =>
            {
                string m = null; try { m = e.TryGetWebMessageAsString(); } catch { }
                if (m == "retry") { c.Navigate(lastSiteUrl ?? Site); return; }
                if (m != null && m.StartsWith("{") && FromSite(e.Source)) MeshFromPage(m);   // nearby chat (Omid Dabbaghchi Mokri)
            };
            c.ProcessFailed += (o, e) => { try { c.Reload(); } catch { } };
            c.PermissionRequested += (o, e) =>
            {
                // a window that cannot listen, film or locate is the safer default. The one exception: the microphone on the chat's
                // and the board's page (a voice message, the voice of a recorded class), after the app asked the person once
                switch (e.PermissionKind)
                {
                    case CoreWebView2PermissionKind.Microphone:
                        e.SavesInProfile = false;          // a saved answer would count for the whole site, and nobody would be asked again
                        bool here = FromSite(e.Uri) && VoicePage(c.Source);
                        e.State = here && (micOk || testing) ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
                        if (testing) micLog.Add(new Uri(c.Source).AbsolutePath + " " + e.State);
                        else if (here && !micOk)
                        {
                            var wait = e.GetDeferral();
                            BeginInvoke(new Action(() =>
                            {
                                try
                                {
                                    micOk = MessageBox.Show(this, S.Get("askMic"), "Entekhab", MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2,
                                        S.Rtl ? MessageBoxOptions.RtlReading | MessageBoxOptions.RightAlign : (MessageBoxOptions)0) == DialogResult.Yes && VoicePage(c.Source);
                                    if (micOk) e.State = CoreWebView2PermissionState.Allow;
                                }
                                finally { wait.Complete(); }
                            }));
                        }
                        break;
                    case CoreWebView2PermissionKind.Camera:
                    case CoreWebView2PermissionKind.Geolocation:
                    case CoreWebView2PermissionKind.OtherSensors:
                        e.State = CoreWebView2PermissionState.Deny; break;
                }
            };

            // versions before 1.4.0 left a lasting «no» for the whole site behind; it would silence the question above
            try { await c.Profile.SetPermissionStateAsync(CoreWebView2PermissionKind.Microphone, "https://entekhab.net", CoreWebView2PermissionState.Default); } catch { }
            if (MeshTestRoot != null) { await MeshTest(c); return; }
            if (selftest != null)
            {
                testing = true;
                var guard = new Timer { Interval = 120_000 };
                guard.Tick += (o, e) => { guard.Stop(); Report("timed out", false); ExitCode = 2; Close(); };
                guard.Start();
            }
            c.Navigate(start ?? Site + "?source=windows");
            if (startSecurity) OpenSecurity();
            if (meshWanted && selftest == null) _ = MeshStart();   // the person left the nearby chat on
            ticker.Start();
            _ = RefreshPrice();
            if (selftest == null) { await Task.Delay(20_000); await CheckUpdate(false); }
        }

        public static bool IsSite(string url)
        {
            if (!Uri.TryCreate(url, UriKind.Absolute, out var u)) return false;
            if (u.Scheme != Uri.UriSchemeHttps && u.Scheme != Uri.UriSchemeHttp) return false;
            var h = u.Host.ToLowerInvariant();
            return h == "entekhab.net" || h.EndsWith(".entekhab.net");
        }

        /// <summary>the chat and the board: the only two pages that may ask for the microphone (Omid Dabbaghchi Mokri)</summary>
        public static bool VoicePage(string url) => FromSite(url) && Uri.TryCreate(url, UriKind.Absolute, out var u) && Regex.IsMatch(u.AbsolutePath, "^(/[a-z-]{2,8}){0,2}/(chat|board)/(index\\.html)?$");

        void OnNavigationStarting(object sender, CoreWebView2NavigationStartingEventArgs e)
        {
            var url = e.Uri ?? "";
            if (url.StartsWith("about:") || url.StartsWith("data:")) return;          // the offline page
            if (IsSite(url))
            {
                if (SecurityLink(url)) { e.Cancel = true; OpenSecurity(); return; }      // the site's own button for the security window (Omid Dabbaghchi Mokri)
                if (url.StartsWith("http://")) { e.Cancel = true; web.CoreWebView2.Navigate("https://" + url.Substring(7)); }
                return;
            }
            e.Cancel = true;            // anything else belongs to the person's own browser or app
            OpenExternal(url);
        }

        void OnNewWindow(object sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            e.Handled = true;           // no second window: our pages open here, the rest outside
            if (SecurityLink(e.Uri)) OpenSecurity();
            else if (IsSite(e.Uri)) web.CoreWebView2.Navigate(e.Uri.Replace("http://", "https://"));
            else OpenExternal(e.Uri);
        }

        void OpenExternal(string url)
        {
            if (!Uri.TryCreate(url, UriKind.Absolute, out var u)) return;
            if (u.Scheme == Uri.UriSchemeHttp && IsSite(url)) { u = new Uri("https://" + u.Host + u.PathAndQuery + u.Fragment); }
            var ok = new[] { "https", "http", "tg", "mailto", "webcal" };      // webcal: the person's own calendar subscribes to the site's
            if (Array.IndexOf(ok, u.Scheme) < 0) return;              // javascript:, file:, ms-… and the like never leave the window
            external.Add(u.AbsoluteUri);
            if (testing) return;
            try { Process.Start(new ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true }); } catch { }
        }

        async void OnNavigationCompleted(object sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            var c = web.CoreWebView2;
            if (MeshTestRoot != null) { HideSplash(); return; }       // the nearby-chat bridge test reads the page itself
            if (!e.IsSuccess && e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
            {
                ShowOffline();
                HideSplash();
                if (testing) { Report("offline: " + e.WebErrorStatus, false); ExitCode = 4; Close(); }
                return;
            }
            if (!e.IsSuccess) return;
            if (IsSite(c.Source)) { lastSiteUrl = c.Source; offlineShown = false; }
            HideSplash();
            await SyncLanguage();
            if (testing && !firstLoadDone && IsSite(c.Source)) { firstLoadDone = true; await RunSelfTest(); }
            firstLoadDone = true;
        }

        void HideSplash() { if (splash.Visible) { splash.Visible = false; web.Focus(); } }

        void ShowOffline()
        {
            offlineShown = true;
            string html;
            using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("offline.html"))
            using (var r = new StreamReader(s, Encoding.UTF8)) html = r.ReadToEnd();
            string logo = "";
            using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("logo.png"))
            using (var m = new MemoryStream()) { s.CopyTo(m); logo = Convert.ToBase64String(m.ToArray()); }
            html = html.Replace("{{LOGO}}", logo).Replace("{{TITLE}}", S.Get("offTitle")).Replace("{{RETRY}}", S.Get("retry"));
            Text = "Entekhab";
            web.CoreWebView2.NavigateToString(html);
        }

        /// <summary>the app speaks the language the reader chose on the site (Arabic included)</summary>
        async Task SyncLanguage()
        {
            try
            {
                var r = await web.CoreWebView2.ExecuteScriptAsync("(function(){try{return localStorage.getItem('ek_ar')==='1'?'ar':(localStorage.getItem('ck_lang')||document.documentElement.lang||'fa')}catch(e){return ''}})()");
                var l = S.Known((r ?? "").Trim('"'));
                if (l != null && l != S.Lang) { S.Lang = l; BuildTray(); sec?.Speak(); }
            }
            catch { }
        }

        // ----------------------------------------------------------------------------------------------- tray
        void BuildTray()
        {
            var menu = new ContextMenuStrip { RightToLeft = S.Rtl ? RightToLeft.Yes : RightToLeft.No, ShowImageMargin = false };
            menu.Items.Add(S.Get("open"), null, (o, e) => BringBack());
            menu.Items.Add(S.Get("secMenu"), null, (o, e) => OpenSecurity());   // Omid Dabbaghchi Mokri
            menu.Items.Add(S.Get("home"), null, (o, e) => { BringBack(); web.CoreWebView2?.Navigate(Site); });
            menu.Items.Add(S.Get("reload"), null, (o, e) => { BringBack(); web.CoreWebView2?.Reload(); });
            // Some pages need a wallet extension, which this window has none of: /swap/ is one. This hands the page
            // the person is on to their own browser, where their wallet lives.
            menu.Items.Add(S.Get("inBrowser"), null, (o, e) => OpenExternal(web.CoreWebView2?.Source ?? Site));
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add(S.Get("update"), null, async (o, e) => await CheckUpdate(true));
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add(S.Get("exit"), null, (o, e) => Close());
            var old = tray.ContextMenuStrip;
            tray.ContextMenuStrip = menu;
            old?.Dispose();
            tray.Icon = Icon ?? SystemIcons.Application;
            tray.Text = string.IsNullOrEmpty(trayPrice) ? "Entekhab — entekhab.net" : trayPrice;
            tray.Visible = true;
            tray.MouseClick -= TrayClick; tray.MouseClick += TrayClick;
            tray.BalloonTipClicked -= BalloonClick; tray.BalloonTipClicked += BalloonClick;
        }

        /// <summary>https://entekhab.net/app/security… opens the security window; it can carry no command, only open it</summary>
        public static bool SecurityLink(string url) => IsSite(url) && Uri.TryCreate(url, UriKind.Absolute, out var u) && (u.AbsolutePath == "/app/security" || u.AbsolutePath.StartsWith("/app/security/"));

        SecurityForm sec;
        void OpenSecurity()
        {
            if (sec == null || sec.IsDisposed) { sec = new SecurityForm(dataDir, page => { BringBack(); web.CoreWebView2?.Navigate(Site + page); }); sec.Show(); }
            else { if (sec.WindowState == FormWindowState.Minimized) sec.WindowState = FormWindowState.Normal; sec.Activate(); }
        }

        void TrayClick(object o, MouseEventArgs e) { if (e.Button == MouseButtons.Left) BringBack(); }
        void BalloonClick(object o, EventArgs e) { if (updateUrl != null) OpenExternal(updateUrl); }

        /// <summary>The tray tooltip takes turns through prices, one every 20 seconds, all in US dollars: coins from Binance's
        /// public data API at the moment they show; gold, silver, currencies, indices and big stocks from the site's own
        /// /data/quotes.json (scripts/quotes.py, refreshed every 15 minutes), read at most every 10 minutes.</summary>
        static readonly string[][] Rot = {
            new[] { "BTC", "c", "BTC" }, new[] { "GOLD", "m", "Gold" }, new[] { "EURUSD", "f", "EUR/USD" }, new[] { "NDX", "i", "Nasdaq 100" },
            new[] { "ETH", "c", "ETH" }, new[] { "SILVER", "m", "Silver" }, new[] { "AAPL", "s", "Apple" }, new[] { "NVDA", "s", "Nvidia" },
            new[] { "SPX", "i", "S&P 500" }, new[] { "SOL", "c", "SOL" }, new[] { "GBPUSD", "f", "GBP/USD" }, new[] { "MSFT", "s", "Microsoft" },
            new[] { "TSLA", "s", "Tesla" }, new[] { "USDJPY", "f", "USD/JPY" }, new[] { "AMZN", "s", "Amazon" }, new[] { "GOOGL", "s", "Google" },
            new[] { "META", "s", "Meta" } };
        int rotAt = -1;
        string quotesJson = null;
        DateTime quotesAt = DateTime.MinValue;

        async Task RefreshPrice()
        {
            try
            {
                if (quotesJson == null || DateTime.UtcNow - quotesAt > TimeSpan.FromMinutes(10))
                {
                    try { quotesJson = await Http.GetStringAsync("https://entekhab.net/data/quotes.json?v=" + DateTime.UtcNow.Ticks / TimeSpan.TicksPerMinute / 10); quotesAt = DateTime.UtcNow; }
                    catch { quotesAt = DateTime.UtcNow.AddMinutes(-7); /* try again in 3 minutes */ }
                }
                for (int n = 0; n < Rot.Length; n++)
                {
                    var it = Rot[(rotAt + 1 + n) % Rot.Length];
                    double last = 0, prev = 0; int dg = 2;
                    if (it[1] == "c")
                    {
                        try
                        {
                            var j = await Http.GetStringAsync("https://data-api.binance.vision/api/v3/ticker/24hr?symbol=" + it[0] + "USDT&type=MINI");
                            last = Num(j, "lastPrice"); prev = Num(j, "openPrice");
                        }
                        catch { }
                        if (!(last > 0)) Quote(it[0], out last, out prev, out dg);
                        dg = last >= 1000 ? 0 : 2;
                    }
                    else Quote(it[0], out last, out prev, out dg);
                    if (!(last > 0)) continue;
                    rotAt = (rotAt + 1 + n) % Rot.Length;
                    var chg = prev > 0 ? (last / prev - 1) * 100 : 0;
                    var money = it[1] == "f" || it[1] == "i" ? "" : "$";
                    trayPrice = it[2] + " " + money + last.ToString("N" + Math.Max(0, Math.Min(dg, 6)), CultureInfo.InvariantCulture) + (prev > 0 ? " (" + (chg >= 0 ? "+" : "") + chg.ToString("0.00", CultureInfo.InvariantCulture) + "%)" : "") + " — Entekhab";
                    if (trayPrice.Length > 63) trayPrice = trayPrice.Substring(0, 63);
                    tray.Text = trayPrice;
                    return;
                }
            }
            catch { /* no network: the tooltip keeps the last price */ }
        }

        /// <summary>one item of the site's quotes.json: price, previous close, decimals</summary>
        void Quote(string id, out double last, out double prev, out int dg)
        {
            last = 0; prev = 0; dg = 2;
            if (quotesJson == null) return;
            var m = Regex.Match(quotesJson, "\"" + Regex.Escape(id) + "\"\\s*:\\s*\\{([^{}]*)\\}");
            if (!m.Success) return;
            var o = m.Groups[1].Value;
            last = Num(o, "p"); prev = Num(o, "pc");
            var d = Num(o, "d"); dg = d > 0 ? (int)d : last >= 1000 ? 0 : 2;
            if (Regex.IsMatch(o, "\"d\"\\s*:\\s*0\\b")) dg = 0;
        }

        static double Num(string json, string key)
        {
            var m = Regex.Match(json, "\"" + key + "\"\\s*:\\s*\"?([0-9.eE+-]+)");
            return m.Success && double.TryParse(m.Groups[1].Value, NumberStyles.Float, CultureInfo.InvariantCulture, out var v) ? v : 0;
        }

        // ----------------------------------------------------------------------------------------------- updates
        async Task CheckUpdate(bool asked)
        {
            try
            {
                var j = await Http.GetStringAsync(Site + "app/windows.json?t=" + DateTime.UtcNow.Ticks);
                var v = Regex.Match(j, "\"version\"\\s*:\\s*\"([0-9.]+)\"").Groups[1].Value;
                if (v.Length > 0 && Newer(v, Program.Version))
                {
                    updateUrl = Site + "app/#windows";
                    tray.ShowBalloonTip(15000, S.Get("newTitle"), string.Format(S.Get("newText"), v), ToolTipIcon.Info);
                }
                else if (asked) tray.ShowBalloonTip(6000, "Entekhab", S.Get("upToDate"), ToolTipIcon.Info);
            }
            catch { if (asked) tray.ShowBalloonTip(6000, "Entekhab", S.Get("noCheck"), ToolTipIcon.Warning); }
        }

        static bool Newer(string a, string b)
        {
            var x = a.Split('.').Select(s => int.TryParse(s, out var n) ? n : 0).ToArray();
            var y = b.Split('.').Select(s => int.TryParse(s, out var n) ? n : 0).ToArray();
            for (int i = 0; i < 3; i++) { int p = i < x.Length ? x[i] : 0, q = i < y.Length ? y[i] : 0; if (p != q) return p > q; }
            return false;
        }

        // ----------------------------------------------------------------------------------------------- settings
        string SettingsFile => Path.Combine(dataDir, "settings.txt");

        void LoadSettings()
        {
            S.Lang = S.FromWindows();
            try
            {
                if (!File.Exists(SettingsFile)) return;
                var kv = File.ReadAllLines(SettingsFile).Select(l => l.Split(new[] { '=' }, 2)).Where(p => p.Length == 2).ToDictionary(p => p[0], p => p[1]);
                if (kv.TryGetValue("lang", out var l) && S.Known(l) != null) S.Lang = S.Known(l);
                meshWanted = kv.TryGetValue("mesh", out var mw) && mw == "1";
                if (kv.TryGetValue("bounds", out var b))
                {
                    var n = b.Split(',').Select(int.Parse).ToArray();
                    var r = new Rectangle(n[0], n[1], n[2], n[3]);
                    if (r.Width >= 900 && r.Height >= 600 && Screen.AllScreens.Any(s => s.WorkingArea.IntersectsWith(r)))
                    { StartPosition = FormStartPosition.Manual; Bounds = r; }
                }
                if (kv.TryGetValue("max", out var mx) && mx == "1") WindowState = FormWindowState.Maximized;
            }
            catch { }
        }

        void SaveSettings()
        {
            try
            {
                var r = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
                File.WriteAllLines(SettingsFile, new[] { "lang=" + S.Lang, $"bounds={r.X},{r.Y},{r.Width},{r.Height}", "max=" + (WindowState == FormWindowState.Maximized ? "1" : "0"), "mesh=" + (meshWanted ? "1" : "0") });
            }
            catch { }
        }

        // ----------------------------------------------------------------------------------------------- nearby (Bluetooth) chat
        // The page (https://entekhab.net only) and the app speak through chrome.webview: chat events and on/off, nothing
        // else. The Bluetooth side is Mesh.cs, the same network as the Android app. — Omid Dabbaghchi Mokri
        Mesh mesh;
        MeshUpdate meshUpd;
        bool meshWanted;
        readonly HashSet<string> meshMine = new HashSet<string>();
        DateTime meshNoteAt;
        static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 1 << 22 };

        static bool FromSite(string src)
        {
            return Uri.TryCreate(src ?? "", UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps
                   && u.Host.Equals("entekhab.net", StringComparison.OrdinalIgnoreCase);
        }

        void MeshFromPage(string m)
        {
            if (m.Length > 200_000) return;
            Dictionary<string, object> o;
            try { o = Json.Deserialize<Dictionary<string, object>>(m); } catch { return; }
            if (o == null || !(o.TryGetValue("t", out var tv) && tv is string t)) return;
            switch (t)
            {
                case "hello": ToPage("ekmesh1"); ToPage(MeshState()); break;
                case "st": ToPage(MeshState()); break;
                case "on": meshWanted = true; if (MeshTestRoot == null) SaveSettings(); _ = MeshStart(); break;
                case "off":
                    meshWanted = false; if (MeshTestRoot == null) SaveSettings();
                    if (mesh != null) { mesh.Wanted = false; mesh.Stop(); }
                    ToPage(MeshState()); break;
                case "pub": if (mesh != null && mesh.Running && o.TryGetValue("d", out var d) && d is string ev && ev.Length < 100_000) mesh.Publish(ev); break;
                case "kept":
                    if (mesh != null) foreach (var b in mesh.Core.KeptMessages()) ToPage("{\"t\":\"ev\",\"d\":" + Json.Serialize(Encoding.UTF8.GetString(b)) + "}");
                    break;
                case "me":
                    lock (meshMine)
                    {
                        meshMine.Clear();
                        if (o.TryGetValue("p", out var pv) && pv is object[] arr)
                            foreach (var x in arr.Take(64)) if (x is string k && Regex.IsMatch(k, "^[0-9a-f]{64}$")) meshMine.Add(k);
                    }
                    break;
                case "settings":
                    try { Process.Start(new ProcessStartInfo("ms-settings:bluetooth") { UseShellExecute = true }); } catch { }
                    break;
                default:
                    if (t.StartsWith("u") && meshUpd != null) { var r = meshUpd.FromPage(o); if (r != null) ToPage(r); }
                    break;
            }
        }

        async Task MeshStart()
        {
            if (mesh == null)
            {
                mesh = new Mesh();
                meshUpd = new MeshUpdate(mesh.Core, dataDir);
                mesh.LinkUp += meshUpd.LinkUp; mesh.LinkDown += meshUpd.LinkDown; mesh.LinkIdle += meshUpd.Idle; mesh.DataIn += meshUpd.OnData;
                meshUpd.Changed += () => ToPage(MeshState());
                var upd = meshUpd;
                _ = Task.Run(async () => { while (!IsDisposed) { await Task.Delay(3000); try { upd.Tick(); } catch { } } });
                mesh.EventIn += json => { ToPage("{\"t\":\"ev\",\"d\":" + Json.Serialize(json) + "}"); MeshNote(json); };
                mesh.StateChanged += () => ToPage(MeshState());
            }
            mesh.Wanted = true;
            ToPage(MeshState());
            await mesh.Start();
            ToPage(MeshState());
        }

        string MeshState()
        {
            var m = mesh;
            return "{\"t\":\"st\",\"v\":1,\"win\":1,\"want\":" + (meshWanted ? "true" : "false")
                   + ",\"run\":" + (m != null && m.Running ? "true" : "false")
                   + ",\"n\":" + (m == null ? 0 : m.Neighbours)
                   + ",\"perm\":true,\"denied\":false,\"loc\":true"
                   + ",\"hw\":" + (m == null || m.Hardware ? "true" : "false")
                   + ",\"bt\":" + (m == null || m.RadioOn ? "true" : "false")
                   + ",\"peri\":" + (m != null && m.Peripheral ? "true" : "false")
                   + ",\"p\":" + Json.Serialize(m == null ? "" : m.Problem)
                   + (meshUpd == null ? "" : "," + meshUpd.StateJson())
                   + "}";
        }

        void ToPage(string json)
        {
            if (IsDisposed) return;
            if (InvokeRequired) { try { BeginInvoke(new Action(() => ToPage(json))); } catch { } return; }
            var c = web.CoreWebView2;
            if (c == null || !FromSite(c.Source)) return;
            try { c.PostWebMessageAsString(json); } catch { }
        }

        /// A private message to one of the page's own (public) keys while the window is not in front: one small notice.
        void MeshNote(string json)
        {
            if (!json.Contains("\"kind\":1059")) return;
            if (InvokeRequired) { try { BeginInvoke(new Action(() => MeshNote(json))); } catch { } return; }
            if (ContainsFocus && WindowState != FormWindowState.Minimized) return;
            if (DateTime.UtcNow - meshNoteAt < TimeSpan.FromSeconds(60)) return;
            var e = MeshEvent.Check(Encoding.UTF8.GetBytes(json), DateTimeOffset.UtcNow.ToUnixTimeSeconds());
            if (e == null) return;
            bool forMe;
            lock (meshMine) forMe = e.Tags.Any(t => t.Count >= 2 && t[0] == "p" && meshMine.Contains(t[1]));
            if (!forMe) return;
            meshNoteAt = DateTime.UtcNow;
            try { tray.ShowBalloonTip(6000, S.Get("meshMsg"), S.Get("meshMsgBody"), ToolTipIcon.Info); } catch { }
        }

        /// CI: the site folder is served as https://entekhab.net inside this window only; the test page turns the
        /// nearby chat on through the same bridge as the chat and the report says what the page heard back.
        async Task MeshTest(CoreWebView2 c)
        {
            testing = true;
            c.SetVirtualHostNameToFolderMapping("entekhab.net", MeshTestRoot, CoreWebView2HostResourceAccessKind.Allow);
            c.Navigate("https://entekhab.net/tests/mesh-emu/index.html?dev=w");
            await Task.Delay(25000);
            string log = "";
            try { log = Json.Deserialize<string>(await c.ExecuteScriptAsync("document.getElementById('log').textContent")) ?? ""; } catch { }
            bool ok = log.Contains("load app") && log.Contains("port ok") && log.Contains("st {");
            try { File.WriteAllText(selftest, Json.Serialize(new Dictionary<string, object> { ["ok"] = ok, ["log"] = log, ["state"] = MeshState() }), new UTF8Encoding(false)); } catch { }
            ExitCode = ok ? 0 : 1;
            Close();
        }

        // ----------------------------------------------------------------------------------------------- self-test (CI)
        async Task RunSelfTest()
        {
            var c = web.CoreWebView2;
            await Task.Delay(8000);                                   // let the page draw its live parts
            await c.ExecuteScriptAsync("window.open('https://t.me/Coin_Kurd','_blank'); 1");      // must open outside
            await c.ExecuteScriptAsync("setTimeout(function(){location.href='https://example.com/'},10); 1");   // must be refused
            await Task.Delay(2500);
            await c.ExecuteScriptAsync("setTimeout(function(){location.href='webcal://data.entekhab.net/data/cal/crypto.ics'},10); 1");   // the person's calendar
            await c.ExecuteScriptAsync("navigator.mediaDevices.getUserMedia({audio:true}).catch(function(){}); 1");   // the home page: refused without a question
            await Task.Delay(2500);
            var info = await c.ExecuteScriptAsync("JSON.stringify({title:document.title,href:location.href,ua:navigator.userAgent,links:document.links.length,lang:document.documentElement.lang,dir:document.documentElement.dir})");
            long size = 0;
            try
            {
                using (var f = File.Create(selftest)) await c.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, f);
                size = new FileInfo(selftest).Length;
            }
            catch (Exception ex) { external.Add("capture failed: " + ex.Message); }
            c.Navigate(Site + "chat/"); await Task.Delay(9000);
            await c.ExecuteScriptAsync("navigator.mediaDevices.getUserMedia({audio:true}).catch(function(){}); 1");   // the chat: a second request after a refusal elsewhere still gets here
            await Task.Delay(3000);
            bool mic = micLog.Contains("/ Deny") && micLog.Contains("/chat/ Allow") && micLog.Count == 2 && external.Any(u => u.StartsWith("webcal://"))
                       && VoicePage("https://entekhab.net/board/") && !VoicePage("https://entekhab.net/board/x") && !VoicePage("https://a.entekhab.net/chat/") && !VoicePage("https://entekhab.net.evil.com/chat/");
            bool ok = mic && info.Contains("entekhab.net") && info.Contains("EntekhabWin/") && external.Any(u => u.StartsWith("https://t.me/"))
                      && !c.Source.Contains("example.com") && size > 10_000;
            Report(info, ok, size);
            ExitCode = ok ? 0 : 1;
            Close();
        }

        void Report(string info, bool ok, long png = 0)
        {
            if (selftest == null) return;
            string ver = "";
            try { ver = CoreWebView2Environment.GetAvailableBrowserVersionString(); } catch { }
            var sb = new StringBuilder();
            sb.Append("{\"ok\":").Append(ok ? "true" : "false")
              .Append(",\"app\":\"").Append(Program.Version).Append('"')
              .Append(",\"webview2\":\"").Append(J(ver)).Append('"')
              .Append(",\"source\":\"").Append(J(web.CoreWebView2?.Source ?? "")).Append('"')
              .Append(",\"png_bytes\":").Append(png)
              .Append(",\"opened_outside\":[").Append(string.Join(",", external.Select(u => "\"" + J(u) + "\""))).Append(']')
              .Append(",\"microphone\":\"").Append(J(string.Join(", ", micLog))).Append('"')
              .Append(",\"page\":\"").Append(J(info)).Append("\"}");
            try { File.WriteAllText(Path.ChangeExtension(selftest, ".json"), sb.ToString(), new UTF8Encoding(false)); } catch { }
        }

        static string J(string s) => (s ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\n", "\\n").Replace("\r", "");
    }
}
