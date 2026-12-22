// Author: Omid Dabbaghchi Mokri
using System;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace Entekhab
{
    /// <summary>The "Firewall and file check" window, opened from the tray menu. Author: Omid Dabbaghchi Mokri.</summary>
    sealed class SecurityForm : Form
    {
        static readonly Color Bg = Color.FromArgb(14, 15, 18), Card = Color.FromArgb(24, 26, 31), Ink = Color.FromArgb(236, 235, 230),
            Mute = Color.FromArgb(155, 154, 148), Acc = Color.FromArgb(247, 147, 26), Red = Color.FromArgb(239, 83, 80), Green = Color.FromArgb(38, 166, 154);
        readonly ListBox list = new ListBox();
        readonly Label fwState = new Label(), fileState = new Label();
        readonly Button block = new Button(), allow = new Button(), check = new Button();

        public SecurityForm()
        {
            Text = S.Get("secTitle");
            RightToLeft = S.Rtl ? RightToLeft.Yes : RightToLeft.No;
            RightToLeftLayout = S.Rtl;
            BackColor = Bg; ForeColor = Ink;
            Font = new Font("Segoe UI", 10f);
            StartPosition = FormStartPosition.CenterScreen;
            ClientSize = new Size(560, 600);
            MinimumSize = new Size(480, 520);
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            var flow = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, WrapContents = false, AutoScroll = true, Padding = new Padding(18) };
            Controls.Add(flow);
            int w = 500;
            flow.Controls.Add(L(S.Get("fwHead"), 14f, Ink, true, w));
            flow.Controls.Add(L(S.Get("fwIntro"), 9.5f, Mute, false, w));
            list.Width = w; list.Height = 170; list.BackColor = Card; list.ForeColor = Ink; list.BorderStyle = BorderStyle.FixedSingle;
            list.RightToLeft = RightToLeft.No;
            flow.Controls.Add(list);
            var row = new FlowLayoutPanel { AutoSize = true, FlowDirection = S.Rtl ? FlowDirection.RightToLeft : FlowDirection.LeftToRight, Margin = new Padding(0, 6, 0, 0) };
            Btn(block, S.Get("fwBlock"), true); block.Click += async (o, e) => await DoBlock();
            Btn(allow, S.Get("fwAllow"), false); allow.Click += async (o, e) => await DoAllow();
            row.Controls.Add(block); row.Controls.Add(allow);
            flow.Controls.Add(row);
            fwState.ForeColor = Mute; fwState.AutoSize = true; fwState.MaximumSize = new Size(w, 0);
            flow.Controls.Add(fwState);

            flow.Controls.Add(new Label { Height = 18, Width = w });
            flow.Controls.Add(L(S.Get("fcHead"), 14f, Ink, true, w));
            flow.Controls.Add(L(S.Get("fcIntro"), 9.5f, Mute, false, w));
            Btn(check, S.Get("fcPick"), true); check.Click += async (o, e) => await DoCheck();
            flow.Controls.Add(check);
            fileState.AutoSize = true; fileState.MaximumSize = new Size(w, 0); fileState.ForeColor = Mute;
            flow.Controls.Add(fileState);
            Shown += async (o, e) => await Refresh2();
        }

        static Label L(string t, float size, Color c, bool bold, int w) =>
            new Label { Text = t, AutoSize = true, MaximumSize = new Size(w, 0), ForeColor = c, Font = new Font("Segoe UI", size, bold ? FontStyle.Bold : FontStyle.Regular), Margin = new Padding(0, 4, 0, 4) };

        static void Btn(Button b, string t, bool primary)
        {
            b.Text = t; b.AutoSize = true; b.MinimumSize = new Size(150, 38); b.FlatStyle = FlatStyle.Flat;
            b.BackColor = primary ? Acc : Card; b.ForeColor = primary ? Color.FromArgb(17, 17, 17) : Ink;
            b.FlatAppearance.BorderColor = primary ? Acc : Color.FromArgb(60, 62, 68); b.Margin = new Padding(0, 4, 8, 4);
        }

        async Task Refresh2()
        {
            fwState.Text = S.Get("fwReading");
            var names = await Task.Run(() => Sec.Blocked());
            list.Items.Clear();
            foreach (var n in names) list.Items.Add(n.Substring(Sec.Prefix.Length));
            fwState.Text = names.Count == 0 ? S.Get("fwNone") : string.Format(S.Get("fwCount"), names.Count);
            allow.Enabled = names.Count > 0;
        }

        async Task DoBlock()
        {
            using (var d = new OpenFileDialog { Filter = "Programs (*.exe)|*.exe", Title = S.Get("fwBlock") })
            {
                if (d.ShowDialog(this) != DialogResult.OK) return;
                var exe = d.FileName;
                if (!Sec.Usable(exe)) { fwState.Text = S.Get("fwBadPath"); fwState.ForeColor = Red; return; }
                if (string.Equals(exe, Application.ExecutablePath, StringComparison.OrdinalIgnoreCase)) { fwState.Text = S.Get("fwSelf"); fwState.ForeColor = Red; return; }
                Enable(false);
                string err = null;
                var ok = await Task.Run(() => Sec.Block(exe, out err));
                Enable(true);
                await Refresh2();
                fwState.Text = ok ? string.Format(S.Get("fwDone"), Path.GetFileName(exe)) : err == "cancelled" ? S.Get("fwCancelled") : S.Get("fwFailed");
                fwState.ForeColor = ok ? Green : Red;
            }
        }

        async Task DoAllow()
        {
            if (list.SelectedItem == null) { fwState.Text = S.Get("fwPick"); fwState.ForeColor = Mute; return; }
            var name = Sec.Prefix + list.SelectedItem;
            Enable(false);
            string err = null;
            var ok = await Task.Run(() => Sec.Allow(name, out err));
            Enable(true);
            await Refresh2();
            fwState.Text = ok ? S.Get("fwAllowed") : err == "cancelled" ? S.Get("fwCancelled") : S.Get("fwFailed");
            fwState.ForeColor = ok ? Green : Red;
        }

        async Task DoCheck()
        {
            using (var d = new OpenFileDialog { Title = S.Get("fcPick") })
            {
                if (d.ShowDialog(this) != DialogResult.OK) return;
                check.Enabled = false; fileState.ForeColor = Mute; fileState.Text = S.Get("fcWorking");
                string sha = null;
                try { sha = await Task.Run(() => Sec.Sha256(d.FileName)); } catch { }
                Sec.Verdict v = null;
                if (sha != null) for (int i = 0; i < 4; i++) { v = await Sec.Lookup(sha); if (v == null || v.V != "pending") break; await Task.Delay(15000); }
                check.Enabled = true;
                var name = Path.GetFileName(d.FileName);
                if (sha == null) { fileState.Text = S.Get("fcRead"); fileState.ForeColor = Red; return; }
                if (v == null) { fileState.Text = S.Get("fcNoNet"); fileState.ForeColor = Red; return; }
                switch (v.V)
                {
                    case "bad": fileState.Text = string.Format(S.Get("fcBad"), name, v.N, v.Src); fileState.ForeColor = Red; break;
                    case "sus": fileState.Text = string.Format(S.Get("fcSus"), name, v.N, v.Src); fileState.ForeColor = Acc; break;
                    case "ok": fileState.Text = string.Format(S.Get("fcOk"), name); fileState.ForeColor = Green; break;
                    case "pending": fileState.Text = S.Get("fcPending"); fileState.ForeColor = Mute; break;
                    default: fileState.Text = string.Format(S.Get("fcUnknown"), name); fileState.ForeColor = Mute; break;
                }
            }
        }

        void Enable(bool on) { block.Enabled = on; allow.Enabled = on; Cursor = on ? Cursors.Default : Cursors.WaitCursor; }
    }
}
