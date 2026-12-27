# Author: Omid Dabbaghchi Mokri. Steps of .github/workflows/android-release-signin-test.yml on the emulator.
# The published APKs with the real entekhab.net: 1. the older one, 2. the update over it, 3. the sign-in buttons of
# «My space», 4. Google and GitHub open the phone's browser, 5. the passkey button opens Android's own sheet.
# Nothing is signed in and no account is made: each step stops at the provider's page or at Android's sheet.
import re, subprocess, sys, time
BTN = r'(?i)^(?:continue with|ادامه با)?\s*(?:%s)$'      # the app opens in Persian
P = 'net.entekhab.app'; OLD, NEW = sys.argv[1:3]; bad = []

def adb(*a, t=60):
    try: return subprocess.run(['adb', *a], capture_output=True, timeout=t).stdout.decode('utf-8', 'replace')
    except subprocess.TimeoutExpired: return ''
def sh(c, t=60): return adb('shell', c, t=t)
def alive(when):
    if adb('get-state', t=20).strip() != 'device': print('STOP: the emulator itself died', when, '(not measured)', flush=True); sys.exit(3)
def say(ok, m): print('RESULT', 'ok  ' if ok else 'FAIL', m, flush=True); ok or bad.append(m)
def front(): return (re.search(r'topResumedActivity=\S+ \S+ (\S+)', sh('dumpsys activity activities')) or [0, '?'])[1]
def nodes():
    sh('uiautomator dump /sdcard/u.xml', 40); x = sh('cat /sdcard/u.xml'); out = []
    for n in re.findall(r'<node [^>]*>', x):
        g = dict(re.findall(r'([\w-]+)="([^"]*)"', n)); b = list(map(int, re.findall(r'-?\d+', g.get('bounds', '0 0 0 0'))))
        out.append(((g.get('text', '') + ' ' + g.get('content-desc', '')).strip(), b))
    return out
def find(rx, tries=14, scroll=True):
    last = []
    for i in range(tries):
        last = nodes()
        for t, b in last:
            if re.search(rx, t) and b[2] - b[0] > 40 and b[3] - b[1] > 30 and b[1] > 250 and b[3] < 2150: return t, b
        if scroll: sh('input swipe 540 1500 540 1050 400')
        time.sleep(2)
    print('not found:', rx, '| on the screen:', [t for t, b in last if t][-60:], flush=True)
def tap(hit): b = hit[1]; sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}')
def me(): sh(f"am start -n {P}/.MainActivity -a android.intent.action.VIEW -d 'https://entekhab.net/me/'"); time.sleep(22); alive('with the site open')
def ver(): return (re.search(r'versionName=(\S+)', sh(f'dumpsys package {P}')) or [0, '-'])[1]
def first(): return (re.search(r'firstInstallTime=(.*)', sh(f'dumpsys package {P}')) or [0, '-'])[1].strip()

# the runner has no graphics card and the emulator dies on the site's 3D background: 3D off in the WebView, all else as on a phone
sh("echo '_ --disable-webgl --disable-3d-apis --disable-gpu-rasterization' > /data/local/tmp/webview-command-line")
print(adb('shell', 'dumpsys webviewupdate').split('Current WebView package')[-1].splitlines()[0])
vof = lambda f: re.search(r'v([\d.]+)\.apk', f)[1]
print(adb('install', OLD, t=120).strip()); v, f = ver(), first(); say(v == vof(OLD), f'older version installed: {v}')
sh('svc power stayon true'); me()
u = find(r'installs over this one|App update|1\.5\.0', 2, False); say(bool(u), f'the site offers the update inside {v}: {u and u[0]}')
if u and (x := find(r'^close$', 1, False)): tap(x)
o = find(BTN % 'Google|گوگل'); say(bool(o), f'before, sign-in buttons show: {o and o[0]}')
n = [t for t, b in nodes() if re.search('passkey', t, re.I)]; print('before, words about passkeys:', n[:4])

r = adb('install', '-r', NEW, t=120).strip(); say('Success' in r and ver() == vof(NEW) and first() == f, f'update over it: {r.splitlines()[-1:]} now {ver()}, first installed {first()}')
time.sleep(3); print('App Links:', sh(f'pm verify-app-links --re-verify {P}'), end=''); time.sleep(15); print(sh(f'pm get-app-links {P}'))
me()
for name, want in (('Google|گوگل', 'google'), ('GitHub|گیت.?هاب', 'github')):
    h = find(BTN % name)
    if not h: say(False, f'{name} button'); me(); continue
    adb('logcat', '-c'); tap(h); time.sleep(12); w = front(); lg = adb('logcat', '-d')
    urls = [x[:90] for x in re.findall(r'dat=(https://[^\s}]+)', lg) if 'entekhab' in x or want in x]
    say(P not in w and w != '?', f'{name}: in front is {w}, opened {urls[:1]}')
    sh('input keyevent KEYCODE_HOME'); time.sleep(2); me()
h = find(BTN % 'passkey'); say(bool(h), f'passkey button in the released app: {h and h[0]}')
if h:
    tap(h); time.sleep(4); m = find(r'(?i)not yet, make one|هنوز نه، یکی بساز', 6)
    say(bool(m), 'it asks: make one, or sign in')
    if m:
        adb('logcat', '-c'); tap(m); time.sleep(14); w = front(); s = [t for t, b in nodes() if t][:12]
        say('credential' in w.lower() or 'gms' in w, f'passkey for the real site: in front is {w} | {s}')
        lg = adb('logcat', '-d'); print('\n'.join(x[:230] for x in lg.splitlines() if re.search(r'cr_|RP ID|assetlink|rpId|CredentialManager:|EntekhabPasskey|Fido', x))[-3500:])
        sh('input keyevent KEYCODE_BACK'); time.sleep(6); print('after closing it:', [t for t, b in nodes() if re.search('passkey|Passkey|not found|try', t)][:6])
say(not re.search(rf'FATAL EXCEPTION[\s\S]{{0,300}}{P}', adb('logcat', '-d')), 'no crash')
print('failed:', bad); sys.exit(bool(bad))
