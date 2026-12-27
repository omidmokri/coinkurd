#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# One release in one step: builds the app with the release key, refuses any other key than the one already on people's
# phones (cert_sha256 in app/app.json), then puts the APK and its size, SHA-256 and version in app/ for the download page.
#   KEYSTORE=/secure/place/entekhab-release.p12 KS_PASS='…' android/release.sh      then commit app/
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=$(mktemp -d); export OUT
bash android/build.sh
APK=$(ls "$OUT"/entekhab-v*.apk)
CERT=$(apksigner verify --print-certs "$APK" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p')
python3 - "$APK" "$CERT" <<'PY'
import datetime, hashlib, json, os, re, shutil, sys
apk, cert = sys.argv[1], sys.argv[2].strip().lower()
app = json.load(open('app/app.json', encoding='utf-8'))
if cert != app['cert_sha256'].replace(':', '').lower():
    sys.exit('STOP: this is not the key of the published app; phones would refuse the update. Nothing was changed.')
m = open('android/AndroidManifest.xml', encoding='utf-8').read()
code, name = int(re.search(r'versionCode="(\d+)"', m)[1]), re.search(r'versionName="([^"]+)"', m)[1]
if code <= app['versionCode']:
    sys.exit(f'STOP: versionCode {code} is not newer than the published {app["versionCode"]}. Nothing was changed.')
data = open(apk, 'rb').read(); shutil.copyfile(apk, 'app/' + os.path.basename(apk))
app.update(version=name, versionCode=code, file=os.path.basename(apk), size=len(data),
           sha256=hashlib.sha256(data).hexdigest(), date=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d'))
for p in re.findall(r'<uses-permission[^>]*android:name="([^"]+)"', m):        # the list on the site never falls behind the app
    if not any(x.split(' ')[0] == p for x in app['permissions']): app['permissions'].append(p); print('new permission:', p)
json.dump(app, open('app/app.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1); open('app/app.json', 'a').write('\n')
print('ready in app/:', app['file'], app['version'], app['size'], app['sha256'])
PY
