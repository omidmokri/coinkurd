# Author: Omid Dabbaghchi Mokri. The published 1.5.0 on the live site: the word about the newer app, its button, the saved file, the update.
import hashlib, re, sys, time
src = open('m/android/files-test.py', encoding='utf-8').read(); sys.argv = ['x', 'm/app/entekhab-v1.5.0.apk', 'm/app/entekhab-v1.5.0.apk', 'm/app/entekhab-v1.6.0.apk']
API = 30; exec(src[:src.index('API = int(')]); API = int(sh('getprop ro.build.version.sdk') or 0)
open('/tmp/wv', 'w').write('_ --disable-webgl --disable-3d-apis --disable-gpu-rasterization'); adb('push', '/tmp/wv', '/data/local/tmp/webview-command-line'); sh('svc power stayon true; wm dismiss-keyguard; settings put global hide_error_dialogs 1; input keyevent 82; rm -f /sdcard/Download/entekhab-v*')
print(adb('install', PUB, t=120).strip()[-20:], ver())
sh(f"am start -n {P}/.MainActivity -a android.intent.action.VIEW -d https://entekhab.net/privacy/"); time.sleep(12)
u = find(r'نسخهٔ تازهٔ اپ|App update|وەشانی نوێی', 12); say(bool(u), f'the live site offers the newer app inside {ver()}: {u and u[0]}')
v = [t for t, _ in nodes() if '1.6.0' in t or '۱.۶.۰' in t]; say(bool(v), f'it names the version: {v[:1]}')
b = find(r'^(به‌روزرسانی|Update|نوێکردنەوە)$', 3)
if b:
    tap(b); h = find(r'نسخهٔ تازه آماده|new version', 20); print('   ', h and h[0][:140]); o = find(r'(?i)^(ok|تأیید|باشه)$', 3); o and tap(o)
    s = find(r'(?i)^save$', 12); s and tap(s); want = hashlib.sha256(open(NEW, 'rb').read()).hexdigest(); got = ''
    for _ in range(20):
        time.sleep(1); got = sh('sha256sum /sdcard/Download/entekhab-v1.6.0.apk').split(' ')[0]
        if got == want: break
    say(got == want, f'saved whole from the live site: {got[:16]} {want[:16]}')
    r = sh('rm -f /sdcard/u.xml; cp /sdcard/Download/entekhab-v1.6.0.apk /data/local/tmp/n.apk && pm install -r /data/local/tmp/n.apk', 90).strip(); say('Success' in r and ver() == '1.6.0', f'that very file updates the app: {r} {ver()}')
for page in ('/privacy/', '/app/', '/me/'):
    adb('logcat', '-c'); print(sh(f"am force-stop {P}; am start -W -n {P}/.MainActivity -a android.intent.action.VIEW -d https://entekhab.net{page}").replace(chr(10), ' ')[:300]); time.sleep(8)
    n = []
    for _ in range(8):
        n = [t for t, _ in nodes() if t]
        if len(n) > 5: break
        print('   dump says:', sh('uiautomator dump /sdcard/u.xml 2>&1', 40).strip()[:120], 'front', front()); time.sleep(2)
    subprocess.run(['bash', '-c', 'adb exec-out screencap -p > /tmp/s.png; python3 -c "from PIL import Image;Image.open(\'/tmp/s.png\').convert(\'RGB\').resize((270,600)).save(\'/tmp/s.jpg\',quality=40)" && echo SHOT $(base64 -w0 /tmp/s.jpg)'], timeout=40)
    say(len(n) > 5 and P in front(), f'1.6.0 shows {page}: {len(n)} texts, {n[:3]}'); say(not any('نسخهٔ تازهٔ اپ' in t for t in n), 'and offers no update'); say(not re.search('FATAL EXCEPTION', adb('logcat', '-d', '-b', 'crash')), 'no crash')
print('failed:', bad); sys.exit(bool(bad))
