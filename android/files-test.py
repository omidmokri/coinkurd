# Author: Omid Dabbaghchi Mokri. Files, links and the microphone inside the Android app (emulator), as a reader would press them.
# usage: files-test.py PUBLISHED.apk OLD-testkey.apk NEW-testkey.apk
#   1. the published app with the site's cure for it (assets/chrome.js), 2. the new app, installed over the older one.
# https://entekhab.net is android/files-test-server.py on this machine: the WebView of the emulator is told so by its own switches.
import re, subprocess, sys, time, urllib.parse
P = 'net.entekhab.app'; PUB, OLD, NEW = sys.argv[1:4]; bad = []; SAID = '/tmp/said.txt'
def adb(*a, t=60):
    try: return subprocess.run(['adb', *a], capture_output=True, timeout=t).stdout.decode('utf-8', 'replace')
    except subprocess.TimeoutExpired: return ''
def sh(c, t=60): return adb('shell', c, t=t)
def say(ok, m): print('RESULT', 'ok  ' if ok else 'FAIL', m, flush=True); ok or bad.append(m)
def front(): return (re.search(r'(?:topResumedActivity|mResumedActivity)[=:]\s*\S+ \S+ (\S+)', sh('dumpsys activity activities')) or [0, '?'])[1]
def said(s, k):
    try: r = [dict(urllib.parse.parse_qsl(x)) for x in open(SAID).read().splitlines()]
    except OSError: return []
    return [x.get('v', '') for x in r if x.get('s') == s and x.get('k') == k]
def nodes():
    sh('uiautomator dump /sdcard/u.xml', 40); x = sh('cat /sdcard/u.xml'); out = []
    for n in re.findall(r'<node [^>]*>', x):
        g = dict(re.findall(r'([\w-]+)="([^"]*)"', n)); b = list(map(int, re.findall(r'-?\d+', g.get('bounds', '0 0 0 0'))))
        out.append(((g.get('text') or g.get('content-desc') or '').strip(), b))
    return out
def find(rx, tries=5):
    last = []
    for _ in range(tries):
        last = nodes()
        for t, b in last:
            if re.search(rx, t): return t, b
        time.sleep(1)
    print('   not on the screen:', rx, '|', [t for t, _ in last if t][:25], flush=True)
def tap(h, long=False): x, y = (h[1][0] + h[1][2]) // 2, (h[1][1] + h[1][3]) // 2; sh(f'input swipe {x} {y} {x} {y} 900' if long else f'input tap {x} {y}')
def touch(x, y, hold=.12):   # Android 11: «input tap» has no finger in it and the file window waits for one, so the emulator's own touch screen is pressed
    if API >= 31: return sh(f'input swipe {x} {y} {x} {y} 900' if hold > .5 else f'input tap {x} {y}')
    adb('emu', 'event', 'mouse', str(x), str(y), '0', '1'); time.sleep(hold); adb('emu', 'event', 'mouse', str(x), str(y), '0', '0')
def mid(h): return (h[1][0] + h[1][2]) // 2, (h[1][1] + h[1][3]) // 2
def clean():
    for _ in range(3):
        if P in front(): return
        sh('input keyevent KEYCODE_BACK'); time.sleep(1)
def step(s, page='/market/'):
    open(SAID, 'w').close(); sh(f'am force-stop {P}; am force-stop com.android.chrome; am force-stop com.google.android.documentsui; am force-stop com.android.documentsui; input keyevent KEYCODE_HOME'); time.sleep(.5)
    sh(f"am start -n {P}/.MainActivity -a android.intent.action.VIEW -d 'https://entekhab.net{page}?t=1&s={s}'")
    for _ in range(25):
        if said(s, 'ready'): break
        time.sleep(1)
    else:
        say(False, f'{s}: the page did not open, in front is {front()}, on the screen {[t for t, _ in nodes() if t][:6]}'); return False
    time.sleep(1.5); adb('logcat', '-c')
    for n in range(5):
        sh('input tap 540 1100')
        for _ in range(6):
            if said(s, 'tap'): return True
            time.sleep(.4)
        h = find(r"(?i)^(wait|close app|got it|ok)$", 1); h and tap(h)      # a slow emulator's own window in front
    print('   in front', front(), 'app alive', sh(f'pidof {P}').strip(), *[x[6:260] for x in adb('logcat', '-d', '-b', 'all').splitlines() if re.search(r'(am_|wm_)(proc_died|kill|crash|anr|finish_activity|pause_activity|set_resumed|on_top_resumed)|Force (stop|finish)|has died|HOME', x)][-14:], sep='\n     ')
    say(False, f'{s}: the press did not reach the page; {said(s, "click")} {[t for t, _ in nodes() if t][:8]}'); return False
def starts(): return [x[31:300] for x in adb('logcat', '-d').splitlines() if ' START u0 ' in x and 'from uid 2000' not in x]
def save(s, name, body):
    sh(f'rm -f /sdcard/Download/{name}')
    if not step(s): return
    b = find(r'(?i)^save$', 7)
    if not b: say(False, f'{s}: no window to save {name}; csp {said(s, "csp")}'); return
    n = [t for t, _ in nodes() if name in t]; tap(b); time.sleep(2.5)
    if 'documentsui' in front(): print('   the window still stands: Save again'); b = find(r'(?i)^save$', 2); b and tap(b); time.sleep(2)
    got = sh(f'cat /sdcard/Download/{name}') or (time.sleep(3), sh(f'cat /sdcard/Download/{name}; ls -l /sdcard/Download'))[1]
    for x in adb('logcat', '-d', '-s', 'EntekhabSave').splitlines()[1:]: print('   ', x[31:200])
    say(body in got and bool(n), f'{s}: saved as {name}: {got[:30]!r}, name shown {n[:1]}')
    if body not in got: print('   in the folder:', repr(got[-300:]), front(), [t for t, _ in nodes() if t][:14], [x[31:230] for x in adb('logcat', '-d').splitlines() if re.search(r'EntekhabSave|FATAL|am_kill|Force stopping', x)][-8:])
    if s == 'ics': print('   after the calendar file, in front:', front(), starts()[-1:])
def link(s, want):
    if not step(s): return
    time.sleep(6); st = starts(); back = sum(1 for x in st if P + '/.MainActivity' in x); print('  ', st[:3])
    say(back == 0 and any(want in x for x in st), f'{s}: opened {[re.sub(r"flg=.*?cmp=", "cmp=", x)[:150] for x in st[:1]]}, came back {back} times')
def pick(s, names):
    for n in names: sh(f'echo {n} > /sdcard/Download/{n}'); sh(f'am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/{n}')
    if not step(s): return
    time.sleep(2); print('  ', starts()[:2])
    if not find('^' + re.escape(names[0]), 1):
        r = find(r'(?i)show roots|navigate|menu', 2)
        if r:
            tap(r); time.sleep(1.5); g = [x for x in nodes() if re.search(r'(?i)^downloads$', x[0])]
            if g: tap(g[-1]); time.sleep(2)
    if 'photopicker' in front().lower():                          # newer Androids: pictures come from the system's own photo window
        ph = [x for x in nodes() if re.search(r'(?i)photo taken|^photo', x[0]) and x[1][3] - x[1][1] > 150][:len(names)]
        for x in ph: tap(x); time.sleep(.7)
        o = find(r'(?i)^(add|done|select)', 3); o and tap(o); time.sleep(3); got = (said(s, 'files') or ['nothing'])[-1]
        say(got.count(':') == len(names), f'{s}: the page got {got} from the photo window'); clean(); return
    h = find('^' + re.escape(names[0]), 3)
    if not h: say(False, f'{s}: {names[0]} is not in the list'); clean(); return
    if len(names) == 1:
        touch(*mid(h)); time.sleep(2)
    else:
        touch(*mid(h), .9); time.sleep(1)
        for n in names[1:]:
            x = find('^' + re.escape(n), 2); x and touch(*mid(x))
        time.sleep(1); o = find(r'(?i)^(open|select)$', 3) or find(r'(?i)open|select', 1); o and tap(o)
    for _ in range(8):
        if said(s, 'files'): break
        time.sleep(1)
    else:
        subprocess.run("adb exec-out screencap -p > /tmp/s.png && convert /tmp/s.png -resize 360x -quality 50 /tmp/s.jpg && echo SHOT $(base64 -w0 /tmp/s.jpg)", shell=True, timeout=40)
        print('   after the tap:', h, front(), [t for t, _ in nodes() if t][:14], [x[31:200] for x in adb('logcat', '-d').splitlines() if re.search(r'(?i)chromium|filechooser|EntekhabApp', x)][-6:])
    got = (said(s, 'files') or ['nothing'])[-1]; say(all(n in got for n in names), f'{s}: the page got {got}'); clean()
def media(s, page, allow):
    if not step(s, page): return
    time.sleep(2); w = front(); d = 'permission' in w.lower()
    if d:
        h = find(r'(?i)while using the app|^allow$|only this time', 4); h and tap(h); time.sleep(2)
    time.sleep(1); got = (said(s, 'media') or ['no answer'])[-1]
    say((got.startswith('given') and d) if allow else (not d and not got.startswith('given')), f'{s} on {page}: Android asked: {d}, the page got: {got}')
def ver(): return (re.search(r'versionName=(\S+)', sh(f'dumpsys package {P}')) or [0, '-'])[1]
def links():   # the app gets the entekhab.net links, as on a phone with the real key
    api = int(sh('getprop ro.build.version.sdk') or 0)
    sh(f'pm set-app-links --package {P} 2 entekhab.net; pm set-app-links-user-selection --user 0 --package {P} true entekhab.net' if api >= 31 else f'pm set-app-link --user 0 {P} always')
    print('   entekhab.net opens in', sh("cmd package resolve-activity --brief -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d https://entekhab.net/app/x.apk").split()[-1:])

API = int(sh('getprop ro.build.version.sdk') or 0)
SW = '--disable-webgl --disable-3d-apis --disable-gpu-rasterization --ignore-certificate-errors --use-fake-device-for-media-stream --host-resolver-rules="MAP entekhab.net 10.0.2.2:8443"'
open('/tmp/wv', 'w').write('_ ' + SW); adb('push', '/tmp/wv', '/data/local/tmp/webview-command-line'); sh('svc power stayon true; wm dismiss-keyguard; settings put global hide_error_dialogs 1; input keyevent 82')
print(sh('dumpsys webviewupdate').split('Current WebView package')[-1].splitlines()[0])
sh('rm -f /sdcard/Download/ek-*')
part = sys.argv[4] if len(sys.argv) > 4 else 'old,new'
if 'old' in part:
    print('==== the published app', adb('install', PUB, t=120).strip()); sh(f'pm verify-app-links --re-verify {P}'); time.sleep(8); links()
    say(ver() == '1.5.0', f'version {ver()}')
    save('csv', 'ek-test.csv', '1,2'); save('json', 'ek-backup.json', '"ek":1'); save('png', 'ek-test.png', 'PNG')
    if step('apk'):                                                # the update: a word, the «Save as» window, a whole file
        sh('rm -f /sdcard/Download/entekhab-v*'); h = find(r'نسخهٔ تازه|new version', 10); o = find(r'(?i)^(ok|تأیید|باشه)$', 3); o and tap(o); b = find(r'(?i)^save$', 10); b and tap(b)
        want = __import__('hashlib').sha256(open(PUB, 'rb').read()).hexdigest(); got = ''
        for _ in range(12):
            time.sleep(1); got = sh('sha256sum /sdcard/Download/entekhab-v1.5.0.apk').split(' ')[0]
            if got == want: break
        say(got == want, f'apk: said {h and h[0][:40]}, saved whole: {got[:12]} {want[:12]}, came back {sum(P + "/.MainActivity" in x for x in starts())} times'); clean()
    for k in ('exe', 'zip'):
      if step(k): time.sleep(2); h = find(r'کامپیوتر|computer', 3); say(bool(h) and not starts(), f'{k}: the app says {h and h[0][:60]}, in front {front()}, {said("zip", "error")} {starts()[:2]}'); clean()
    sh(f'pm uninstall {P}')
if 'new' in part:
    print('==== the new app', adb('install', OLD, t=120).strip()); step('set'); time.sleep(3)
    r = adb('install', '-r', NEW, t=120).strip(); step('csv'); say(ver() == '1.6.0' and (said('csv', 'ready') or [''])[0].startswith('yes EntekhabApp/1.6.0'), f'the update went over the older app and kept its data: {r.splitlines()[-1:]} {said("csv", "ready")[:1]}'); clean()
    links()
    save('csv', 'ek-test.csv', '1,2'); save('json', 'ek-backup.json', '"ek":1'); save('png', 'ek-test.png', 'PNG'); save('ics', 'ek-test.ics', 'VCALENDAR')
    for k in ('apk', 'exe', 'zip'): link(k, 'dat=https://entekhab.net/... flg=0x10000000 pkg=com.android.chrome' if API >= 31 else 'dat=https://entekhab.net/')
    if step('webcal'): time.sleep(4); say(any('webcal:' in x for x in starts()) or bool(re.search('No app|webcal', adb('logcat', '-d'))), f'webcal: {starts()[:1] or "no calendar app here, the app says so"}, in front {front()}'); clean()
    pick('one', ['ek-a.ekboard']); pick('one', ['ek-b.csv']); pick('many', ['ek-1.png', 'ek-2.png'])
    media('mic', '/chat/', True); media('mic', '/market/', False); media('cam', '/chat/', False)
say(not re.search(rf'FATAL EXCEPTION[\s\S]{{0,300}}{P}', adb('logcat', '-d', '-b', 'crash')), 'no crash')
print('failed:', bad); sys.exit(bool(bad))
