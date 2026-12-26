// Author: Omid Dabbaghchi Mokri
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Entekhab
{
    /// <summary>
    /// --sectest report.json [user]: the security window on a real Windows, in CI (.github/workflows/windows-app.yml).
    /// The real window is opened, its real buttons are pressed, and what they did is read back from Windows by other means.
    /// "user" is the run by a person without administrator rights: everything must read, and nothing may pretend to have changed.
    /// Author: Omid Dabbaghchi Mokri.
    /// </summary>
    static class SecTest
    {
        static readonly List<object> Log = new List<object>(); static bool all = true;
        static string file; static bool asUser;
        /// <summary>written after every line, so that a run that hangs still says how far it came</summary>
        static void Ok(string what, bool ok, object got = null) { if (!ok) all = false; Log.Add(new { what, ok, got = got?.ToString(), at = DateTime.UtcNow.ToString("HH:mm:ss") }); Save(false); }
        static void Save(bool end) { try { File.WriteAllText(file, new JavaScriptSerializer().Serialize(new { pass = all && end, end, user = asUser, log = Log }), new UTF8Encoding(false)); } catch { } }

        public static int Go(string report, bool user)
        {
            file = report; asUser = user; Ok("started", true, Environment.UserName); var dir = Path.GetDirectoryName(Path.GetFullPath(report)); var data = Path.Combine(Path.GetTempPath(), "ek-sectest-" + Guid.NewGuid().ToString("N").Substring(0, 8)); Directory.CreateDirectory(data);
            SecLog.File_ = Path.Combine(data, "security-log.json"); S.Lang = "fa"; Sec.NoAdmin = user;
            string link = null; var asked = new List<string>(); bool say = true;
            var f = new SecurityForm(data, u => link = u) { Answer = q => { asked.Add(q); return say; } };
            f.Shown += async (o, e) =>
            {
                try { await Run(f, dir, data, user, asked, v => say = v, () => link); } catch (Exception x) { Ok("no exception", false, x); }
                Save(true); f.Close();
            };
            Application.Run(f); try { Directory.Delete(data, true); } catch { }
            return all ? 0 : 1;
        }

        static async Task Run(SecurityForm f, string dir, string data, bool user, List<string> asked, Action<bool> answer, Func<string> link)
        {
            await Task.WhenAny(f.Ready.Task, Task.Delay(60000)); Ok("the page says hello", f.Ready.Task.IsCompleted && !f.Ready.Task.IsFaulted, f.Ready.Task.Exception);
            Ok("every native line is in five languages", S.Whole); Units();
            Func<string, int, Task<bool>> until = async (js, ms) => { for (int i = 0; i < ms / 250; i++) { if (await f.Script("!!(" + js + ")") == "true") return true; await Task.Delay(250); } return false; };
            Func<string, Task<string>> val = async js => new JavaScriptSerializer().Deserialize<string>(await f.Script("String(" + js + ")")) ?? "";
            Func<string, Task> go = async k => { await f.Script("document.getElementById('main').dataset.at='';ekGo('" + k + "')"); Ok("section " + k + " opens", await until("document.getElementById('main').dataset.at==='" + k + "'", 90000)); };
            Func<string, Task> pic = async n => { await Task.Delay(1000); using (var s = File.Create(Path.Combine(dir, "sec-" + (user ? "user-" : "") + n + ".png"))) await f.Picture(s); };

            // the window reaches nothing outside and its policy refuses other scripts
            await f.Script("window.__n='';fetch('https://entekhab.net/').then(()=>window.__n='open',()=>window.__n='shut');var s=document.createElement('script');s.textContent='window.__x=1';document.body.append(s)");
            Ok("the page cannot reach any address", await until("window.__n==='shut'", 15000), await val("window.__n")); Ok("a script put into the page does not run", await val("typeof window.__x") == "undefined");
            await f.Script("setTimeout(()=>{location.href='https://example.com/'},0);window.open('https://example.com/')"); await Task.Delay(1500); Ok("it cannot be led away", (await val("location.href")).StartsWith("https://security.entekhab.invalid/"));

            await go("home"); var score = await val("document.getElementById('score').firstChild.textContent"); Ok("a score of 0 to 100", score.Length > 0, score);
            Ok("at least ten checks", await until("document.querySelectorAll('.row[data-id]').length>=10", 2000), await val("[...document.querySelectorAll('.row[data-id]')].map(r=>r.dataset.id+':'+r.dataset.st).join(' ')")); await pic("home");
            foreach (var l in new[] { "ckb", "ar", "en", "kmr" }) { S.Lang = l; f.Speak(); await until("document.documentElement.lang==='" + l + "'&&document.querySelectorAll('.row[data-id]').length>=10", 60000); Ok(l + " runs " + (S.Rtl ? "right to left" : "left to right"), await val("document.documentElement.dir") == (S.Rtl ? "rtl" : "ltr")); await pic("home-" + l); }
            S.Lang = "fa"; f.Speak(); await Task.Delay(500);

            // antivirus: what the page says is what Windows says
            await go("av"); var av = await Task.Run(() => Av.Read(true)); Ok("Defender's state is read", av.Service || av.Products.Count > 0, "service " + av.Service + ", real-time " + av.RealTime + ", mode " + av.Mode + ", lists " + av.Version + ", threats " + (av.Threats == null ? "hidden" : av.Threats.Count.ToString()) + ", products " + string.Join("; ", av.Products.Select(p => p.Name + " " + p.On)));
            Ok("Defender's tool is found where Windows keeps it", Av.Tool() != null, Av.Tool()); await pic("av");

            // a harmless test file every antivirus knows (EICAR), put together here so that this program does not contain it
            var bad = Path.Combine(data, "virus-test"); Directory.CreateDirectory(bad); var eicar = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$" + "EICAR-STANDARD-ANTIVIRUS" + "-TEST-FILE!$H+H*"; var ef = Path.Combine(bad, "eicar.com"); try { File.WriteAllText(ef, eicar, Encoding.ASCII); } catch { }
            f.TestFolder = bad; await f.Script("document.getElementById('b_folder').click()"); await until("document.getElementById('scanres')", 240000); var sr = await val("(document.getElementById('scanres')||{dataset:{}}).dataset.st"); Ok("a folder scan finds the test virus, or the live watch was faster", sr == "found" || (user && !File.Exists(ef)), sr + " " + await val("(document.getElementById('scanres')||{}).textContent")); await pic("av-found");
            var clean = Path.Combine(data, "clean"); Directory.CreateDirectory(clean); File.WriteAllText(Path.Combine(clean, "note.txt"), "just a note"); f.TestFolder = clean; await f.Script("document.getElementById('b_folder').click()"); await Task.Delay(1500); await until("document.getElementById('scanres')&&document.getElementById('scanres').dataset.st!=='found'", 240000);
            sr = await val("(document.getElementById('scanres')||{dataset:{}}).dataset.st"); Ok("a clean folder is clean", sr == "clean", sr + " " + await val("(document.getElementById('scanres')||{}).textContent"));

            // firewall: cut a program for real, see it fail, give it back from the list of changes
            await go("fw"); Ok("three kinds of network", await until("document.querySelectorAll('[data-net]').length===3", 1000), await val("[...document.querySelectorAll('[data-net]')].map(x=>x.dataset.net+'='+x.dataset.on).join(' ')")); await pic("fw");
            var exe = Path.Combine(data, "ek تست & (1).exe"); File.Copy(Sec.Sys("curl.exe"), exe, true); f.TestExe = exe;       // a name with Persian letters, an ampersand and brackets
            Func<string> net = () => { var r = Sec.Run(exe, "-s -o NUL -w %{http_code} --max-time 12 https://example.com/", false, 25000); return r.Code == 0 ? (r.Output ?? "").Trim() : "fail(" + r.Code + ")"; };
            var n0 = await Task.Run(net); answer(false); await f.Script("document.getElementById('b_cut').click()"); await Task.Delay(2500); Ok("a no changes nothing", Sec.Exists(Sec.RuleName(exe)) == false && SecLog.All().Count == 0, asked.LastOrDefault()); answer(true);
            await f.Script("document.getElementById('b_cut').click()"); await until("document.querySelectorAll('#cuts .b').length>0", user ? 5000 : 40000);
            if (user) { Ok("without an administrator nothing is cut, and nothing is said to be", Sec.Exists(Sec.RuleName(exe)) == false && SecLog.All().Count == 0 && await val("document.querySelectorAll('#cuts .b').length") == "0", await val("document.getElementById('toast').textContent")); await pic("fw-refused"); }
            else
            {
                Ok("the program is cut", Sec.Exists(Sec.RuleName(exe)) == true); var n1 = await Task.Run(net); Ok("it had internet, and has none now", n0 == "200" && n1.StartsWith("fail"), n0 + " → " + n1); await pic("fw-cut");
                await go("log"); await pic("log");
                // a list another program has rewritten: what is on the screen no longer is what is in the file, and nothing is done
                var keep = File.ReadAllText(SecLog.File_); File.WriteAllText(SecLog.File_, keep.Replace("\"cut\"", "\"allow\"")); var a0 = asked.Count; await f.Script("document.querySelector('#log .b').click()"); await Task.Delay(3000); Ok("a rewritten list of changes is refused, without a question", asked.Count == a0 && Sec.Exists(Sec.RuleName(exe)) == true); File.WriteAllText(SecLog.File_, keep);
                await go("log"); await f.Script("document.querySelector('#log .b').click()"); await until("!document.querySelector('#log .b')", 40000); var n2 = await Task.Run(net); Ok("undo gives it back", Sec.Exists(Sec.RuleName(exe)) == false && n2 == "200", n2);
                var odd = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "Temp", "ek-odd.exe"); File.Copy(exe, odd, true); Ok("a strange file inside the Windows folder is not taken for Windows", !FileInfoOf.InWindows(odd)); try { File.Delete(odd); } catch { }
                Ok("the question names the program of the live rule", asked.Last().Contains(exe), asked.Last());
                try
                {
                Sec.Run(Sec.Sys("netsh.exe"), "advfirewall set publicprofile state off", false, 30000); await go("fw"); Ok("a firewall that is off is shown as off", await val("document.querySelector('[data-net=\"2\"]').dataset.on") == "false"); await f.Script("document.querySelector('[data-net=\"2\"] .b').click()"); await until("document.querySelector('[data-net=\"2\"]').dataset.on==='true'", 40000); Ok("and is turned on from here", Fw.ProfileOn(2) == true); await go("log"); Ok("which is not undone from here", await val("document.querySelectorAll('#log .row').length") == "2" && await val("document.querySelectorAll('#log .b').length") == "0", await val("document.querySelectorAll('#log .b').length"));
                }
                finally { Sec.Run(Sec.Sys("netsh.exe"), "advfirewall set publicprofile state on", false, 30000); }
            }

            // start-up programs: the same switch as Task Manager's, on an entry made for this test
            const string run = @"Software\Microsoft\Windows\CurrentVersion\Run", me = "Entekhab test (safe)"; using (var k = Registry.CurrentUser.CreateSubKey(run)) k.SetValue(me, "\"" + exe + "\" --version");
            try
            {
                await go("start"); var q = "document.querySelector('[data-e=\"" + me + "\"] .sw')"; Ok("the entry is listed and on", await val(q + ".getAttribute('aria-checked')") == "true"); await pic("start"); await f.Script(q + ".click()"); await until(q + "&&" + q + ".getAttribute('aria-checked')==='false'", 30000);
                var b = Startup.Bytes(false, "Run", me); Ok("switched off the way Task Manager does it, entry kept", b != null && b.Length == 12 && b[0] == 3 && Reg.All(RegistryHive.CurrentUser, run).ContainsKey(me), b == null ? "none" : BitConverter.ToString(b));
                await go("log"); await f.Script("document.querySelector('#log .b').click()"); await until("!document.querySelector('#log .b')", 20000); Ok("undo switches it on again", Startup.IsOn(false, "Run", me));
            }
            finally { using (var k = Registry.CurrentUser.CreateSubKey(run)) k.DeleteValue(me, false); using (var k = Registry.CurrentUser.CreateSubKey(Startup.Approved + "Run")) k.DeleteValue(me, false); }
            if (!user)
            {
                using (var k = Registry.LocalMachine.CreateSubKey(run)) k.SetValue(me, "\"" + exe + "\"");
                try { string err; var off = Startup.Set(true, "Run", me, false, out err); var on = Startup.Set(true, "Run", me, true, out err); Ok("an entry for every user, through the consent window", off && on, err); }
                finally { using (var k = Registry.LocalMachine.CreateSubKey(run)) k.DeleteValue(me, false); using (var k = Registry.LocalMachine.CreateSubKey(Startup.Approved + "Run")) k.DeleteValue(me, false); }
            }

            // connections: a door opened here must be seen, with the right side of it
            var srv = new System.Net.Sockets.TcpListener(System.Net.IPAddress.Any, 0); srv.Start(); var port = ((System.Net.IPEndPoint)srv.LocalEndpoint).Port; var seen = await Task.Run(() => Net.Read()) ?? new List<Net.App>(); Ok("every program with a connection has a file", seen.All(a => !a.Hidden), string.Join(", ", seen.Where(a => a.Hidden).Select(a => a.Name))); Ok("an open port of this program is seen", seen.Any(a => a.Open.Contains(port)), port + " in " + seen.Count + " programs"); await go("net"); await pic("net"); srv.Stop();

            // files
            await go("files"); f.TestFile = exe; await f.Script("document.getElementById('b_file').click()"); await until("document.querySelector('#fileres [data-lv]')", 200000); Ok("a clean file is not called dangerous", new[] { "ok", "na" }.Contains(await val("(document.querySelector('#fileres [data-lv]')||{dataset:{}}).dataset.lv")), await val("(document.querySelector('#fileres')||{}).textContent"));
            var pdf = Path.Combine(data, "invoice.pdf.exe"); File.Copy(exe, pdf, true); f.TestFile = pdf; await f.Script("document.getElementById('fileres').replaceChildren();document.getElementById('b_file').click()"); await until("document.querySelector('#fileres [data-lv]')", 200000); Ok("a program dressed as a document is suspicious", await val("(document.querySelector('#fileres [data-lv]')||{dataset:{}}).dataset.lv") == "warn");
            await f.Script("document.getElementById('b_prog').click()"); await until("document.querySelector('#progres [data-lv]')", 240000); Ok("programs and downloads are checked", int.TryParse(await val("(document.querySelector('#progres [data-lv]')||{dataset:{}}).dataset.total"), out var total) && total > 0, await val("(document.querySelector('#progres')||{}).textContent")); await pic("files");
            await f.Script("document.getElementById('link').value='http://xn--bnance-n2a.com/a#b&c';[...document.querySelectorAll('.in .b')][0].click()"); await Task.Delay(1500); Ok("a link goes to the site's checker whole, behind the #", link() == "safety/#u=" + Uri.EscapeDataString("http://xn--bnance-n2a.com/a#b&c"), link());

            // a page gone bad: commands and paths it was never given
            foreach (var m in new[] { "{id:9001,c:'cut',p:'C:\\\\\\\\Windows\\\\\\\\explorer.exe\\\" & calc'}", "{id:9002,c:'allow',r:'Entekhab block: x\\\" dir=in'}", "{id:9003,c:'startset',k:'s999',on:false}", "{id:9004,c:'open',p:'calc.exe'}", "{id:9005,c:'fwon',n:'7'}", "{id:9006,c:'undo',i:'../x'}", "{id:9007,c:'format'}" })
            { var before = SecLog.All().Count; await f.Script("window.__r=null;chrome.webview.addEventListener('message',e=>{const d=JSON.parse(e.data);if(d.id>9000)window.__r=d.err||'done'},{once:false});chrome.webview.postMessage(JSON.stringify(" + m + "))"); await until("window.__r", 8000); Ok("refused: " + m.Substring(9, Math.Min(14, m.Length - 9)), await val("window.__r") == "bad" && SecLog.All().Count == before, await val("window.__r")); }
            await Task.Delay(300);
        }

        static void Units()
        {
            bool fr; Ok("Security Center: on and fresh", Av.Decode(397568, out fr) && fr); Ok("Security Center: off", !Av.Decode(393472, out fr)); Ok("Security Center: on, lists old", Av.Decode(397584, out fr) && !fr);
            foreach (var x in new[] { ("RsnaPsk", "Ccmp", "ok"), ("RsnaPsk", "Tkip", "warn"), ("WpaPsk", "Tkip", "warn"), ("Open80211", "None", "bad"), ("Open80211", "Wep104", "bad"), ("Wpa3Sae", "Ccmp", "ok"), ("Owe", "Ccmp", "ok"), ("Unknown", "Unknown", "") }) { var s = new Wifi.State(); Wifi.Judge(s, x.Item1, x.Item2); Ok("Wi-Fi " + x.Item1 + "/" + x.Item2, s.Level == x.Item3, s.Level); }
            var h = Health.HostsIn(new[] { "# 1.2.3.4 binance.com", "127.0.0.1 localhost", "0.0.0.0 telemetry.microsoft.com", "5.6.7.8\twww.binance.com binance.com # x", "5.6.7.8 notbinance.com", "::1 metamask.io" }); Ok("hosts: only real redirections of real names", string.Join(",", h) == "www.binance.com,binance.com", string.Join(",", h));
            foreach (var p in new[] { "C:\\x\"&del.exe", "C:\\%TEMP%\\a.exe", "C:\\a!b!.exe", "\\\\host\\share\\a.exe", "a.exe", "C:\\a\nb.exe", null }) Ok("path refused", !Sec.Usable(p), p); Ok("a rule that is not ours is never touched", !Sec.OwnRule("Core Networking") && !Sec.OwnRule("Entekhab block: a\" name=all"));
            foreach (var n in new[] { "/f", "a\"b", "x%y", "back\\", "" }) Ok("start-up name refused: " + n, !Startup.Set(false, "Run", n, false, out _)); Ok("start-up list refused", !Startup.Set(true, "..\\Run", "x", false, out _));
            Ok("command: quoted", Startup.Exe("\"C:\\Program Files\\A b\\c.exe\" -x") == "C:\\Program Files\\A b\\c.exe"); Ok("command: bare name", (Startup.Exe("rundll32 a,b") ?? "").EndsWith("\\rundll32.exe", StringComparison.OrdinalIgnoreCase), Startup.Exe("rundll32 a,b"));
            Ok("quotes survive a last backslash", Scanner.Quote("C:\\") == "\"C:\\\\\""); Ok("only the tool's own words mean clean", Scanner.Read(new Sec.Result { Code = 0, Output = "Scan finished." }).st == "done" && Scanner.Read(new Sec.Result { Code = 0, Output = "Scanning x was skipped." }).st == "skipped"); Ok("the tool's words", Scanner.Read(new Sec.Result { Code = 0, Output = "Scanning x found no threats." }).st == "clean" && Scanner.Read(new Sec.Result { Code = 2, Output = "found 3 threats" }).n == 3 && Scanner.Read(new Sec.Result { Code = 2, Output = "hr = 0x80508023" }).why == "0x80508023");
            foreach (var x in new[] { ("a.pdf.exe", true), ("photo.jpg   .scr", true), ("ek\u202Efdp.exe", true), ("setup.exe", false), ("v1.2.exe", false), ("a.zip", false) }) Ok("dressed up: " + x.Item1, Files_.Double("C:\\" + x.Item1) == x.Item2);
            var good = new List<Health.Check> { new Health.Check { Id = "av", State = "bad", Weight = 25 }, new Health.Check { Id = "uac", State = "ok", Weight = 200 } }; Ok("one open door caps the score", Health.Score(good) == 59, Health.Score(good)); Ok("no score without the firewall", Health.Score(new List<Health.Check> { new Health.Check { Id = "fw", State = "na", Weight = 9 }, new Health.Check { Id = "b", State = "ok", Weight = 9 } }) == null);
            Ok("a proxy setting is local only when all of it is", Health.Local("http=127.0.0.1:80;https=localhost:81") && Health.Local("[::1]:1080") && !Health.Local("http=127.0.0.1:80;https=10.1.1.5:80") && !Health.Local("127.0.0.1:80@evil.example") && !Health.Local("127.0.0.1.evil.example:80") && !Health.Local(""));
            Ok("Windows' own file is known as such", FileInfoOf.InWindows(Sec.Sys("cmd.exe")) && FileInfoOf.InWindows(Sec.Sys("netsh.exe"))); Ok("a path that walks out of Windows is not Windows", !FileInfoOf.InWindows(Sec.Sys("..\\..\\pagefile.sys")) && !FileInfoOf.InWindows(null));
            Ok("Defender's own programs are not cut", Av.Tool() == null || Sec.Guard(Av.Tool())); Ok("threats: allowed or unknown is not settled", new[] { 1, 5, 0, 102, 104, 106 }.All(x => Av.Open(new Av.Threat { Status = x })) && new[] { 2, 3, 4, 6 }.All(x => !Av.Open(new Av.Threat { Status = x })));
            Ok("no name signs as Microsoft but Microsoft", FileInfoOf.Microsoft("Microsoft Corporation") && !FileInfoOf.Microsoft("Microsoft Support Ltd") && !FileInfoOf.Microsoft("")); Ok("what is not known does not count", Health.Score(new List<Health.Check> { new Health.Check { Id = "a", State = "ok", Weight = 1 }, new Health.Check { Id = "b", State = "na", Weight = 9 } }) == 100);
        }
    }
}
