#!/bin/bash
# Author: Omid Dabbaghchi Mokri.
# Installs OLD, then NEW over it as an update, opens the app and the phone guard screen, and writes what happened to OUT.
set -u
OLD=$1; NEW=$2; OUT=$3; PKG=net.entekhab.app; mkdir -p "$OUT"; R="$OUT/result.txt"
ADB=$(command -v adb); adb() { timeout 120 "$ADB" "$@"; }  # a dead emulator must not hang the job
# the home page's 3D brings a software-drawn emulator down (with the published app too), so its WebView goes without it
echo "_ --disable-webgl --disable-3d-apis --disable-gpu-rasterization" > /tmp/wv; adb push /tmp/wv /data/local/tmp/webview-command-line > /dev/null
adb install "$OLD" > "$OUT/install-old.txt" 2>&1; echo "old install: $(tail -1 "$OUT/install-old.txt")" >> "$R"
adb shell dumpsys package $PKG | grep -m2 "versionName\|versionCode" >> "$R"
timeout 40 adb shell am start -W -n $PKG/.MainActivity >/dev/null; sleep 8
adb install -r "$NEW" > "$OUT/install-new.txt" 2>&1; echo "update install: $(tail -1 "$OUT/install-new.txt")" >> "$R"
adb shell dumpsys package $PKG | grep -m2 "versionName\|versionCode" >> "$R"
adb shell dumpsys package $PKG | grep -m3 "firstInstallTime\|lastUpdateTime" >> "$R"
adb logcat -c
timeout 40 adb shell am start -W -n $PKG/.MainActivity > "$OUT/start.txt" 2>&1; sleep 10
echo "main activity: $(grep -m1 Status "$OUT/start.txt")" >> "$R"
timeout 40 adb shell am start -W -a android.intent.action.VIEW -d "https://entekhab.net/app/guard/" -n $PKG/.MainActivity > "$OUT/guard.txt" 2>&1; sleep 8
echo "top activity: $(adb shell dumpsys activity activities | grep -m1 -o 'net.entekhab.app/[.A-Za-z]*' )" >> "$R"
: > /tmp/u.xml; timeout 30 adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1 && timeout 10 adb shell cat /sdcard/u.xml | grep -o 'text="[^"]\+"' | head -12 > "$OUT/texts.txt"
adb logcat -d | grep -i "FATAL\|AndroidRuntime: \(java\|Caused\)" | head -20 > "$OUT/crash.txt"
echo "crash lines: $(wc -l < "$OUT/crash.txt")" >> "$R"
cat "$R"
exit 0
