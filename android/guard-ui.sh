#!/bin/bash
# Author: Omid Dabbaghchi Mokri.
# The phone guard screen on an emulator: opened, turned on with its one button, followed while it checks, and its
# "what is checked, and how" part. Each screenshot is one log line: SHOT <step> <base64 jpeg>.
set -u
APK=$1; OUTD=${2:-/tmp/out}; PKG=net.entekhab.app; mkdir -p "$OUTD"
adb install -r "$APK" >/dev/null 2>&1 || adb install -r "$APK"
adb shell settings put system screen_off_timeout 1800000
adb shell input keyevent 82
shot() { timeout 20 adb exec-out screencap -p > /tmp/s.png; convert /tmp/s.png -resize 360x -quality 70 "$OUTD/$1.jpg"; echo "shot $1"; }
tapText() {
  : > /tmp/u.xml; timeout 30 adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1 && timeout 10 adb shell cat /sdcard/u.xml > /tmp/u.xml
  local b; b=$(python3 - "$1" <<'PY'
import re, sys
t = sys.argv[1]; s = open('/tmp/u.xml', encoding='utf-8', errors='ignore').read()
for m in re.finditer(r'<node [^>]*>', s):
    n = m.group(0); tx = re.search(r' text="([^"]*)"', n)
    if tx and tx.group(1).strip() == t:
        b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n)
        x1, y1, x2, y2 = map(int, b.groups()); print((x1 + x2) // 2, (y1 + y2) // 2); break
PY
)
  if [ -n "$b" ]; then echo "tap '$1' at $b"; adb shell input tap $b; else echo "NOT FOUND: '$1'"; fi
}
timeout 40 adb shell am start -W -n $PKG/.GuardActivity >/dev/null
sleep 6; shot off
tapText "روشن کردن و بررسی همین حالا"
sleep 3; adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS 2>/dev/null; adb shell input keyevent 4 2>/dev/null; sleep 1
timeout 40 adb shell am start -W -n $PKG/.GuardActivity >/dev/null; sleep 2; shot busy
sleep 180; shot result
adb shell input swipe 500 1600 500 400 400; sleep 2; shot how
adb shell input swipe 500 1600 500 400 400; sleep 2; shot end
timeout 30 adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1 && timeout 10 adb shell cat /sdcard/u.xml | grep -o 'text="[^"]\+"' > "$OUTD/texts.txt"
adb logcat -d | grep -i "AndroidRuntime\|FATAL\|entekhab" | tail -60 > "$OUTD/log.txt"
exit 0
