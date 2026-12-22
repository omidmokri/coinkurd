#!/usr/bin/env bash
# Entekhab app firewall: emulator test (run by .github/workflows/android-firewall-test.yml). Author: Omid Dabbaghchi Mokri.
# Cuts the internet of a small test-only app (android/fwprobe: one web request, its result in the log) from the
# firewall's own screen, checks that its request fails while it is cut, still fails after the firewall has been in the
# background for 90 seconds, and works again once it is allowed and once the firewall is off.
# $1 test APK (debuggable, throwaway key)  $2 results  $3 the probe app
set -u
APK=$1; OUT=$2; PROBE=$3; PKG=net.entekhab.app; T=net.entekhab.fwprobe
mkdir -p "$OUT"
shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
dump() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1; }
tap() {                              # taps the first view whose text is $1 (exact) or, with $2=part, contains $1
  dump
  python3 - "$OUT/ui.xml" "$1" "${2:-}" <<'PY' > /tmp/xy || return 1
import re, sys, html
x = open(sys.argv[1], encoding='utf-8').read()
for m in re.finditer(r'<node [^>]*text="([^"]*)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x):
    t = html.unescape(m.group(1))
    if t == sys.argv[2] or (sys.argv[3] == 'part' and sys.argv[2] in t):
        a, b, c, d = map(int, m.groups()[1:]); print((a + c) // 2, (b + d) // 2); break
else:
    sys.exit(1)
PY
  adb shell input tap $(cat /tmp/xy)
}
tap_edit() {                         # taps the search box
  dump
  python3 - "$OUT/ui.xml" <<'PY' > /tmp/xy || return 1
import re, sys
x = open(sys.argv[1], encoding='utf-8').read()
m = re.search(r'<node [^>]*class="android.widget.EditText"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x)
if not m: sys.exit(1)
a, b, c, d = map(int, m.groups()); print((a + c) // 2, (b + d) // 2)
PY
  adb shell input tap $(cat /tmp/xy)
}
screen() { dump; python3 - "$OUT/ui.xml" <<'PY'
import re, sys, html
x = open(sys.argv[1], encoding='utf-8').read()
print('screen:', ' | '.join(html.unescape(t) for t in re.findall(r' text="([^"]+)"', x))[:900])
PY
}
net() {                              # OPEN when the probe app reaches the internet, CUT when it cannot
  adb logcat -c; adb shell am force-stop $T; adb shell am start -n $T/.Probe >/dev/null 2>&1
  local r=""; for i in $(seq 1 30); do r=$(adb logcat -d -s FWPROBE:I | grep -oE "(OPEN|CUT) [A-Za-z0-9]+" | tail -1); [ -n "$r" ] && break; sleep 1; done
  echo "$r" >> "$OUT/probe.txt"
  case "$r" in OPEN*) echo OPEN;; *) echo CUT;; esac   # no answer within 30 s counts as cut
}
setblock() {                         # writes the firewall's saved choice directly (test build is debuggable)
  adb shell am force-stop $PKG
  local items=""; for p in "$@"; do items="$items<string>$p</string>"; done
  printf '<?xml version="1.0" encoding="utf-8" standalone="yes" ?>\n<map>\n<boolean name="on" value="true" />\n<set name="block">%s</set>\n</map>\n' "$items" > /tmp/fw.xml
  adb push /tmp/fw.xml /data/local/tmp/fw.xml >/dev/null
  adb shell "run-as $PKG sh -c 'mkdir -p shared_prefs && cat /data/local/tmp/fw.xml > shared_prefs/fw.xml'"
  adb shell am start -n $PKG/.FwActivity >/dev/null; sleep 5
}
tun() { adb shell "ip addr 2>/dev/null | grep -c 10.111.222.1" | tr -d '\r'; }

adb install -r -g "$APK" || exit 1
adb install -r "$PROBE" || exit 1
adb shell appops set $PKG ACTIVATE_VPN allow || echo "no appops ACTIVATE_VPN"
R=""; ok=1
b0=$(net); R="$R before:$b0"; [ "$b0" = OPEN ] || { echo "no internet on the emulator at the start"; ok=0; }

adb shell am start -n $PKG/.FwActivity; sleep 5; shot 1-off; screen > "$OUT/s1.txt"
tap "روشن کردن فایروال" || { echo "turn-on button not found"; ok=0; }
sleep 3; shot 2-on; screen > "$OUT/s2.txt"
tap_edit && { sleep 1; adb shell input text fwprobe; sleep 2; }
adb shell input keyevent 111 2>/dev/null   # hide the keyboard
sleep 1
if tap "· net.entekhab.fwprobe" part; then R="$R ui-row:ok"; else R="$R ui-row:missing"; echo "probe row not found; setting the choice directly"; setblock net.entekhab.fwprobe; fi
sleep 4; shot 3-cut; screen > "$OUT/s3.txt"
c1=$(net); t1=$(tun); R="$R cut:$c1 tun:$t1"; [ "$c1" = CUT ] || ok=0

adb shell input keyevent 3          # home: the app goes to the background
sleep 90
c2=$(net); R="$R after90s:$c2"; [ "$c2" = CUT ] || ok=0
adb shell dumpsys connectivity 2>/dev/null | grep -iE "VPN|tun" | head -8 > "$OUT/conn.txt"

adb shell am start -n $PKG/.FwActivity >/dev/null; sleep 5
if tap "· net.entekhab.fwprobe" part; then R="$R ui-allow:ok"; sleep 4; else R="$R ui-allow:missing"; setblock; fi   # allow it again: the tunnel stops
o1=$(net); t2=$(tun); R="$R allowed:$o1 tun:$t2"; [ "$o1" = OPEN ] || ok=0
setblock net.entekhab.fwprobe; c3=$(net); R="$R cut-again:$c3"; [ "$c3" = CUT ] || ok=0
tap "خاموش کردن فایروال" || { sleep 4; tap "خاموش کردن فایروال"; } || { echo "turn-off button not found"; ok=0; }
sleep 4; o2=$(net); R="$R off:$o2"; [ "$o2" = OPEN ] || ok=0
shot 4-off; screen > "$OUT/s4.txt"
{ echo "result$R"; echo "probe: $(tr '\n' ' ' < "$OUT/probe.txt")"; tail -c 700 "$OUT/s3.txt"; echo; cat "$OUT/conn.txt"; [ $ok = 1 ] && echo PASS || echo FAIL; } | tee "$OUT/summary.txt"
grep -q PASS "$OUT/summary.txt"
