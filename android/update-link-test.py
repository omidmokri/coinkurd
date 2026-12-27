# Author: Omid Dabbaghchi Mokri. What happens when a reader presses «به‌روزرسانی» inside the published app (emulator, real site).
# The site's link points to a file of entekhab.net, and entekhab.net links belong to the app itself: the press must end in the
# phone's browser or its download list, never come back into the app again and again.
import re, subprocess, sys, time
P = 'net.entekhab.app'; APK = sys.argv[1]; URLS = sys.argv[2:]; bad = []
def adb(*a, t=60):
    try: return subprocess.run(['adb', *a], capture_output=True, timeout=t).stdout.decode('utf-8', 'replace')
    except subprocess.TimeoutExpired: return ''
def sh(c, t=60): return adb('shell', c, t=t)
def front(): return (re.search(r'(?:topResumedActivity|mResumedActivity)[=:]\s*\S+ \S+ (\S+)', sh('dumpsys activity activities')) or [0, '?'])[1]
sh("echo '_ --disable-webgl --disable-3d-apis --disable-gpu-rasterization' > /data/local/tmp/webview-command-line")
print(adb('install', APK, t=120).strip()); sh('svc power stayon true')
sh(f'pm verify-app-links --re-verify {P}'); time.sleep(15); print(sh(f'pm get-app-links {P}'))
for u in URLS:
    sh('input keyevent KEYCODE_HOME'); time.sleep(1); adb('logcat', '-c')
    print('open', u); sh(f"am start -n {P}/.MainActivity -a android.intent.action.VIEW -d '{u}'"); time.sleep(20)
    lg = adb('logcat', '-d'); st = [x[31:260] for x in lg.splitlines() if ' START u0 ' in x]
    print('\n'.join(st[:6])); again = sum(1 for x in st if P + '/.MainActivity' in x and 'dat=https://entekhab.net' in x)
    ok = again <= 1; print('RESULT', 'ok  ' if ok else 'FAIL', f'{u}: the app was opened {again} times, in front is {front()}', flush=True); ok or bad.append(u)
    sh(f'am force-stop {P}'); time.sleep(1)
sys.exit(bool(bad))
