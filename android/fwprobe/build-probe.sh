#!/usr/bin/env bash
# Builds the test-only probe app for android/fw-test.sh. Author: Omid Dabbaghchi Mokri.
# $1 android.jar  $2 keystore (test key)  $3 keystore password  $4 output APK
set -euo pipefail
cd "$(dirname "$0")"
JAR=$1; KS=$2; PASS=$3; OUT=$4; B=$(mktemp -d)
mkdir -p "$B/obj"
aapt package -f -M AndroidManifest.xml -I "$JAR" -F "$B/res.apk"
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR" -d "$B/obj" Probe.java 2>&1 | grep -v "^warning" || true
dalvik-exchange --dex --min-sdk-version=21 --output="$B/classes.dex" "$B/obj"
cp "$B/res.apk" "$B/unsigned.apk"; (cd "$B" && zip -q unsigned.apk classes.dex)
zipalign -f -p 4 "$B/unsigned.apk" "$B/aligned.apk"
KS_PASS=$PASS apksigner sign --ks "$KS" --ks-pass env:KS_PASS --ks-key-alias entekhab --out "$OUT" "$B/aligned.apk"
echo "probe built: $OUT"
