#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri. Steps of .github/workflows/android-signin-test.yml on the emulator.
set -u
A=net.entekhab.app/.MainActivity; CODE=AAAABBBBCCCCDDDDEEEEFFFFGGGGHHHH
adb install -r "$1"
go() { adb shell "am start -W -n $A -a android.intent.action.VIEW -d '$1'" | grep -E 'Status|Warning'; }
try() {   # $1 port, $2 name
  go "http://10.0.2.2:$1/me/"
  for i in $(seq 90); do grep -q "GET http://10.0.2.2:$1 /v1/me" /tmp/api.log && break; sleep 2; done
  grep -q "GET http://10.0.2.2:$1 /v1/me" /tmp/api.log || { echo "RESULT $2: not measured, the page was not open yet"; return; }
  sleep 5; adb shell input keyevent KEYCODE_HOME; sleep 2          # the phone's browser is in front meanwhile
  go "http://10.0.2.2:$1/me/#ek_hand=$CODE"
  for i in $(seq 15); do grep -q "POST http://10.0.2.2:$1 /v1/auth/hand/redeem" /tmp/api.log && break; sleep 2; done
  if grep "POST http://10.0.2.2:$1 /v1/auth/hand/redeem" /tmp/api.log | grep -q $CODE; then echo "RESULT $2: the app took the code"; else echo "RESULT $2: the app did NOT take the code"; fi
}
# the app starts cold on the first one, so the page is opened once before anything is measured
go "http://10.0.2.2:8000/"; sleep 40
try 8001 before; try 8000 after
echo "--- account service log"; cat /tmp/api.log
grep -q "POST http://10.0.2.2:8000 /v1/auth/hand/redeem" /tmp/api.log
