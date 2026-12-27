#!/bin/bash
# Author: Omid Dabbaghchi Mokri.
# Real Bluetooth between two Android emulators on one runner (the emulator's virtual Bluetooth joins every emulator on
# the machine into one radio space). Each runs the real app (test build: loads the runner's address, throwaway key);
# A also holds a signed site copy from the runner. Passes when B receives A's public and private message over
# Bluetooth, A receives B's answer, and B takes A's signed site copy over Bluetooth (B cannot reach the copy online).
set -u
LOG=$1; A=emulator-5554; B=emulator-5556; PKG=net.entekhab.app
for d in $A $B; do
  adb -s $d shell settings put system screen_off_timeout 1800000
  adb -s $d shell input keyevent 82
  adb -s $d shell cmd bluetooth_manager enable 2>/dev/null || adb -s $d shell svc bluetooth enable
done
adb -s $A install -r /tmp/test-a.apk; adb -s $B install -r /tmp/test-b.apk
for d in $A $B; do
  for p in BLUETOOTH_SCAN BLUETOOTH_CONNECT BLUETOOTH_ADVERTISE POST_NOTIFICATIONS; do adb -s $d shell pm grant $PKG android.permission.$p; done
  sleep 2; adb -s $d shell dumpsys bluetooth_manager | grep -iE "^ *state|enabled" | head -3
done
adb -s $A shell am start -a android.intent.action.VIEW -d "http://10.0.2.2:8000/tests/mesh-emu/?dev=a" -n $PKG/.MainActivity
adb -s $B shell am start -a android.intent.action.VIEW -d "http://10.0.2.2:8000/tests/mesh-emu/?dev=b" -n $PKG/.MainActivity
ok=0
for i in $(seq 1 130); do
  sleep 5
  ga=$(grep -c "d=a&k=got&v=20000" "$LOG"); gb=$(grep -c "d=b&k=got&v=20000" "$LOG"); gd=$(grep -c "d=b&k=got&v=1059" "$LOG"); uv=$(grep -c "d=b&k=uv" "$LOG")
  echo "t=$((i*5))s  A heard: $ga  B heard: $gb  B private: $gd  B site copy: $uv"
  if [ "$ga" -gt 0 ] && [ "$gb" -gt 0 ] && [ "$gd" -gt 0 ] && [ "$uv" -gt 0 ]; then ok=1; break; fi
done
echo "---- what the pages reported"; grep -o "GET /r?[^ ]*" "$LOG" | python3 -c "import sys,urllib.parse as u; [print(u.unquote(l.strip())) for l in sys.stdin]" | sort | uniq | tail -60
for d in $A $B; do
  echo "---- $d logcat (mesh)"; adb -s $d logcat -d -s EkMesh:D AndroidRuntime:E | head -150
  echo "---- $d logcat (Bluetooth)"; adb -s $d logcat -d | grep -iE "BluetoothGatt|notif" | tail -25
  timeout 20 adb -s $d exec-out screencap -p > /tmp/s.png && convert /tmp/s.png -resize 300x -quality 55 /tmp/s.jpg && echo "SHOT $d $(base64 -w0 /tmp/s.jpg)"
done
[ $ok = 1 ] && echo "MESH TEST PASSED" || { echo "MESH TEST FAILED"; exit 1; }
