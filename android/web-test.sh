#!/bin/bash
# Author: Omid Dabbaghchi Mokri.
# The site inside the real Android app: for each served version (8001 = main, 8000 = the branch under test) it opens the
# home page, taps «همه», takes screenshots while the menu opens, waits through the phone rest time, taps the first menu
# group, then opens /chat/. Each screenshot is printed as one log line: SHOT <version> <step> <base64 jpeg>.
set -u
APK=$1; PKG=net.entekhab.app
adb install -r "$APK" >/dev/null 2>&1 || adb install -r "$APK"
adb shell settings put system screen_off_timeout 1800000
adb shell input keyevent 82
adb shell wm size 720x1520; adb shell wm density 320; sleep 2   # a usual phone: 360 x 760 css pixels
adb shell dumpsys webviewupdate | grep -i "current webview package" || true
W=$(adb shell wm size | tail -1 | sed 's/.*: //;s/x.*//'); H=$(adb shell wm size | tail -1 | sed 's/.*x//' | tr -d '\r')
shot() { timeout 20 adb exec-out screencap -p > /tmp/s.png; convert /tmp/s.png -resize 300x -quality 55 /tmp/s.jpg; echo "SHOT $1 $2 $(base64 -w0 /tmp/s.jpg)"; }
tapText() {   # tap a node of the WebView whose text is $1; fall back to the given x,y
  : > /tmp/u.xml; timeout 20 adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1 && timeout 10 adb shell cat /sdcard/u.xml > /tmp/u.xml 2>/dev/null
  local b; b=$(python3 - "$1" <<'PY'
import re, sys
t = sys.argv[1]; s = open('/tmp/u.xml', encoding='utf-8', errors='ignore').read()
for m in re.finditer(r'<node [^>]*>', s):
    n = m.group(0)
    tx = re.search(r' text="([^"]*)"', n); cd = re.search(r'content-desc="([^"]*)"', n)
    if (tx and tx.group(1).strip() == t) or (cd and cd.group(1).strip() == t):
        b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n)
        if b:
            x1, y1, x2, y2 = map(int, b.groups()); print((x1 + x2) // 2, (y1 + y2) // 2); break
PY
)
  echo "ui dump: $(wc -c < /tmp/u.xml) bytes, $(grep -o '<node' /tmp/u.xml | wc -l) nodes"
  if [ -n "$b" ]; then echo "tap '$1' at $b"; adb shell input tap $b; else echo "tap '$1' by fallback $2 $3"; adb shell input tap $2 $3; fi
}
for v in old new; do
  port=8001; [ $v = new ] && port=8000
  adb shell am force-stop $PKG; adb shell pm clear $PKG >/dev/null
  timeout 40 adb shell am start -W -a android.intent.action.VIEW -d "http://10.0.2.2:$port/" -n $PKG/.MainActivity >/dev/null
  sleep 25; shot $v home
  tapText "همه" $((W * 135 / 1000)) $((H - 96 - 84))
  sleep 0.4; shot $v menu-0.4s
  sleep 1.6; shot $v menu-2s
  sleep 10; shot $v menu-after-rest
  adb shell input swipe $((W / 2)) $((H * 6 / 10)) $((W / 2)) $((H * 4 / 10)) 300; sleep 1; shot $v menu-scrolled
  tapText "امنیت گوشی" $((W * 7 / 10)) $((H * 3 / 10)); sleep 1.5; shot $v menu-group
  adb shell input keyevent 4; sleep 2; shot $v menu-closed
  timeout 40 adb shell am start -W -a android.intent.action.VIEW -d "http://10.0.2.2:$port/chat/" -n $PKG/.MainActivity >/dev/null
  sleep 20; shot $v chat
done
adb logcat -d -s chromium:E | tail -40
exit 0
