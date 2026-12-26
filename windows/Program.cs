// Author: Omid Dabbaghchi Mokri
using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

namespace Entekhab
{
    static class Program
    {
        /// The version the app says it is: read from the file itself, which the build stamps from
        /// windows/Entekhab.csproj. Written by hand it drifts, and an app that believes it is older than it is
        /// tells its owner forever that an update is waiting.
        public static readonly string Version = ReadVersion();

        static string ReadVersion()
        {
            try
            {
                var v = FileVersionInfo.GetVersionInfo(Assembly.GetExecutingAssembly().Location);
                var n = v.FileMajorPart + "." + v.FileMinorPart + "." + v.FileBuildPart;
                if (n != "0.0.0") return n;
            }
            catch { }
            return "0.0.0";
        }

        [STAThread]
        static int Main(string[] args)
        {
            string selftest = null, start = null;
            // --fwtest report.json: the firewall and file-check test, run in CI on a real Windows machine (Omid Dabbaghchi Mokri)
            // (it changes the firewall, so it only runs where somebody is administrator already: no other program can use it to raise a consent window)
            if (args.Length == 2 && args[0] == "--fwtest")
            {
                ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12 | (SecurityProtocolType)12288;
                return Sec.SelfTest(args[1]).GetAwaiter().GetResult();
            }
            // --meshtest <site folder> <report.json>: the nearby-chat bridge between the page and the app, in CI (Omid Dabbaghchi Mokri)
            if (args.Length == 3 && args[0] == "--meshtest")
            {
                Application.EnableVisualStyles();
                MainForm.TestData = Path.Combine(Path.GetTempPath(), "ek-meshtest-" + Guid.NewGuid().ToString("N").Substring(0, 8));
                var mf = new MainForm(args[2], null) { MeshTestRoot = args[1] };
                Application.Run(mf);
                return mf.ExitCode;
            }
            // --sectest report.json [user]: every section of the security window on this machine, in CI; "user" is the run without administrator rights
            if (args.Length >= 2 && args[0] == "--sectest")
            {
                ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12 | (SecurityProtocolType)12288;
                Application.EnableVisualStyles();
                var user = args.Length > 2 && args[2] == "user"; if (!user && !Sec.Elevated()) return 5;      // it says yes to its own questions: never outside a test machine
                return SecTest.Go(args[1], user);
            }
            // --release-blocks: the uninstaller offers to give cut programs their internet back before the app goes
            if (args.Length == 1 && args[0] == "--release-blocks") return Release();
            bool security = Array.IndexOf(args, "--security") >= 0;
            for (int i = 0; i < args.Length; i++)
            {
                if (args[i] == "--selftest" && i + 1 < args.Length) selftest = args[++i];
                else if (MainForm.IsSite(args[i])) start = args[i];
            }

            // one window: a second launch brings the first one forward (the self-test always runs on its own)
            bool first;
            using (var one = new Mutex(true, selftest == null ? "Entekhab.Desktop.Single" : "Entekhab.Desktop.Test." + Guid.NewGuid(), out first))
            {
                if (!first) { Native.ActivateExisting(security); return 0; }
                ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12 | (SecurityProtocolType)12288;   // TLS 1.2 + 1.3
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                var form = new MainForm(selftest, start, security);
                Application.Run(form);
                return form.ExitCode;
            }
        }

        static int Release()
        {
            var l = Sec.Blocked(); if (l == null || l.Count == 0) return 0;
            S.Lang = S.FromWindows();
            if (MessageBox.Show(string.Format(S.Get("leftCut"), l.Count), "Entekhab", MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button1,
                    S.Rtl ? MessageBoxOptions.RtlReading | MessageBoxOptions.RightAlign : 0) == DialogResult.Yes) Sec.AllowAll(l, out _);
            return 0;
        }
    }
}
