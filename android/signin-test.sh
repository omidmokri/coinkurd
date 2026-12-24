#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri. Steps of .github/workflows/android-signin-test.yml on the emulator.
# $1 the app before (1.4.1), $2 the app after; both signed with the same throwaway key.
set -u
P=net.entekhab.app; S=http://localhost:8000; L=/tmp/api.log; bad=0
for p in 8000 8002; do adb reverse tcp:$p tcp:$p; done
adb shell dumpsys webviewupdate | grep -i "current webview package"
go() { adb shell "am start -W -n $P/.MainActivity -a android.intent.action.VIEW -d '$1'" | grep -E 'Error|Warning'; }
seen() { for _ in $(seq "$2"); do grep -q "$1" $L && return 0; sleep 2; done; return 1; }
say() { echo "RESULT $1"; }
closed() {   # $1 step number, $2 name, $3 must it work: the phone closes the app while the browser is in front
  local code; code=$(printf "%032d" "$1" | tr 0 A); curl -s -X POST -d '{}' http://127.0.0.1:8002/reset >/dev/null
  go "$S/me/?s=$1"; seen "REPORT .*s=$1&" 60 || { say "$2: not measured, the page did not open"; bad=1; return; }
  sleep 3; adb shell input keyevent KEYCODE_HOME; sleep 6
  for _ in 1 2 3 4 5; do adb shell am kill $P; sleep 2; [ -z "$(adb shell pidof $P)" ] && break; done
  [ -z "$(adb shell pidof $P)" ] || { say "$2: not measured, Android kept the app open"; bad=1; return; }
  go "$S/me/#ek_hand=$code"
  if seen "hand/redeem.*$code" 30; then say "$2: the app took the code"; else say "$2: the app did NOT take the code"; [ "$3" = no ] || bad=1; fi
}
adb install -r "$1"; go "$S/me/?s=0"; seen "REPORT .*s=0&" 60 || sleep 20
closed 1 "before, app closed by Android" yes
echo "--- update over the older version"; adb install -r "$2" || bad=1
adb shell dumpsys package $P | grep -E "versionName|firstInstallTime|lastUpdateTime"
closed 2 "after, app closed by Android" yes
a=$(grep "REPORT .*s=0&" $L | grep -o '"mark": "[0-9]*"' | tail -1); b=$(grep "REPORT .*s=2&" $L | grep -o '"mark": "[0-9]*"' | tail -1)
if [ -n "$a" ] && [ "$a" = "$b" ]; then say "update: installed over the older version, the data is kept"; else say "update: data NOT kept ($a / $b)"; bad=1; fi
grep "REPORT .*s=1&" $L | grep -q '"tile": false' && say "before: no passkey button in the app"
adb logcat -d -s EntekhabPasskey | tail -2
curl -s -X POST -d '{}' http://127.0.0.1:8002/reset >/dev/null; go "$S/me/?s=3"; seen "REPORT .*s=3&" 40
if grep "REPORT .*s=3&" $L | grep -q '"tile": true'; then say "after: passkey button is in the app"; else say "after: NO passkey button in the app"; bad=1; fi
# this throwaway app is not in anybody's assetlinks.json, so Android must refuse the passkey itself: that it answers shows the way is open
adb logcat -c; go "$S/me/?s=4&create=1"; seen "REPORT .*s=4&" 40; sleep 12
say "passkey request: in front is $(adb shell dumpsys activity activities | grep -m1 -o 'topResumedActivity=.*' | cut -c1-160)"
timeout 30 adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; echo "on the screen:"; adb shell cat /sdcard/u.xml | grep -oE '(text|content-desc)="[^"]+"' | head -15
adb exec-out screencap -p > /tmp/passkey.png
if ! grep -q "REPORT .*made" $L; then adb shell input keyevent KEYCODE_BACK; seen "REPORT .*made" 20 || say "passkey request: no answer yet"; fi
grep -o '"made": "[^"]*", "why": "[^"]*", "ms": [0-9]*' $L | sed 's/^/RESULT passkey request, answer to the page: /'
adb logcat -d | grep -iE "fido2?\.|assetlinks|rp ?id|CredentialManager[: ]|cr_.*(webauth|cred)" | grep -v PrefCtrl | cut -c1-260 | tail -25
echo "--- account service log"; cat $L
exit $bad
