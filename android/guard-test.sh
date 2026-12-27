#!/usr/bin/env bash
# Entekhab phone guard: emulator test (run by .github/workflows/android-guard-test.yml). Author: Omid Dabbaghchi Mokri.
# $1 test APK (debuggable, throwaway key)  $2 an app from outside a store (F-Droid)  $3 folder for results
set -u
APK=$1; OTHER=$2; OUT=$3; PKG=net.entekhab.app
mkdir -p "$OUT"
shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
tap_text() {                        # taps the first view whose text is $1
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1
  python3 - "$OUT/ui.xml" "$1" <<'PY' > /tmp/xy || return 1
import re, sys
x = open(sys.argv[1], encoding='utf-8').read()
for m in re.finditer(r'<node [^>]*text="([^"]*)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x):
    if m.group(1) == sys.argv[2]:
        a, b, c, d = map(int, m.groups()[1:]); print((a + c) // 2, (b + d) // 2); break
else:
    sys.exit(1)
PY
  adb shell input tap $(cat /tmp/xy)
}
prefs() { adb shell run-as $PKG cat shared_prefs/guard.xml > "$OUT/guard.xml" 2>/dev/null; }

adb install -r -g "$APK" || exit 1
adb install -r "$OTHER" || echo "second app not installed"
adb shell appops set $PKG MANAGE_EXTERNAL_STORAGE allow 2>/dev/null || true
echo WDVPIVAlQEFQWzRcUFpYNTQoUF4pN0NDKTd9JEVJQ0FSLVNUQU5EQVJELUFOVElWSVJVUy1URVNULUZJTEUhJEgrSCo= | base64 -d > /tmp/eicar.com
printf 'a clean test file %s\n' "$(date +%s%N)" > /tmp/clean.pdf
adb shell mkdir -p /sdcard/Download
adb push /tmp/eicar.com /sdcard/Download/eicar.com
adb push /tmp/clean.pdf /sdcard/Download/clean.pdf

adb shell am start -n $PKG/.GuardActivity
sleep 6; shot 1-off
tap_text "روشن کردن و بررسی همین حالا" || { echo "turn-on button not found"; cp "$OUT/ui.xml" "$OUT/ui-fail.xml"; }
sleep 8; shot 2-on
for i in $(seq 1 12); do
  adb shell cmd jobscheduler run -f $PKG 7101 >/dev/null 2>&1 || adb shell cmd jobscheduler run -f $PKG 7102 >/dev/null 2>&1
  sleep 25; prefs
  if grep -q 'eicar.com' "$OUT/guard.xml" && python3 - "$OUT/guard.xml" <<'PY'
import re, sys, json, html
x = open(sys.argv[1], encoding='utf-8').read()
m = re.search(r'<string name="files">(.*?)</string>', x, re.S)
f = json.loads(html.unescape(m.group(1))) if m else {}
e = [v for k, v in f.items() if k.endswith('/eicar.com')]
sys.exit(0 if e and e[0].get('v') == 'bad' else 1)
PY
  then break; fi
done
adb shell am start -n $PKG/.GuardActivity
sleep 4; shot 3-result
adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml "$OUT/ui-result.xml" >/dev/null 2>&1
adb shell dumpsys jobscheduler 2>/dev/null | grep -A3 "$PKG" | head -40 > "$OUT/jobs.txt"
python3 - "$OUT/guard.xml" > "$OUT/summary.txt" <<'PY'
import re, sys, json, html
x = open(sys.argv[1], encoding='utf-8').read()
def get(n):
    m = re.search(r'<string name="%s">(.*?)</string>' % n, x, re.S)
    return json.loads(html.unescape(m.group(1))) if m else {}
apps, files = get('apps'), get('files')
print('on', 'name="on" value="true"' in x)
m = re.search(r'<string name="err">(.*?)</string>', x); print('err', m.group(1) if m else '')
print('apps', {k: (v.get('name'), v.get('v'), v.get('src'), v.get('heur')) for k, v in apps.items()})
print('files', {k.rsplit('/', 1)[-1]: (v.get('v'), v.get('n'), v.get('src')) for k, v in files.items()})
e = [v for k, v in files.items() if k.endswith('/eicar.com')]
c = [v for k, v in files.items() if k.endswith('/clean.pdf')]
ok = bool(e) and e[0].get('v') == 'bad' and bool(c) and c[0].get('v') in ('ok', 'unknown', 'pending') and bool(apps)
print('PASS' if ok else 'FAIL')
PY
python3 - "$OUT/ui-result.xml" <<'PY' >> "$OUT/summary.txt"
import re, sys, html
x = open(sys.argv[1], encoding='utf-8').read()
print('screen:', ' | '.join(html.unescape(t) for t in re.findall(r' text="([^"]+)"', x)))
PY
cat "$OUT/summary.txt"
grep -q PASS "$OUT/summary.txt"
