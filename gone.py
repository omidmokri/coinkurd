# Author: Omid Dabbaghchi Mokri. Why the app left the front on Android 14: ten openings of each version, with the system's own record.
import re, sys, time
src = open('m/android/files-test.py', encoding='utf-8').read(); sys.argv = ['x', 'a', 'b', 'c']; API = 34; exec(src[:src.index('API = int(')])
V = sys.argv and __import__('os').environ['V']
open('/tmp/wv', 'w').write('_ --disable-webgl --disable-3d-apis --disable-gpu-rasterization'); adb('push', '/tmp/wv', '/data/local/tmp/webview-command-line'); sh('svc power stayon true; wm dismiss-keyguard; input keyevent 82')
print(adb('install', f'm/app/entekhab-v{V}.apk', t=120).strip()[-20:], ver(), sh('grep MemTotal /proc/meminfo').strip()); gone = 0
for k in range(12):
    page = ('/me/', '/privacy/', '/app/')[k % 3]; adb('logcat', '-b', 'all', '-c'); sh(f'am force-stop {P}; am start -W -n {P}/.MainActivity -a android.intent.action.VIEW -d https://entekhab.net{page}')
    for s in range(7):
        time.sleep(2); f = front()
        if P not in f: break
    if P not in f:
        gone += 1; print(f'GONE V{V} {page} after {2*(s+1)}s, front {f}, pid {sh("pidof " + P).strip()!r}')
        for x in adb('logcat', '-d', '-b', 'all').splitlines():
            if re.search(r'am_(proc_died|kill|crash|anr|low_memory)|wm_(finish|pause|stop|destroy|set_resumed|task_moved)|lowmemorykiller|has died|Fatal signal|DEBUG   :|Force finish|START u0|render.{0,20}(gone|crash|kill)|Killing ', x): print('     ', x[6:300])
print(f'RESULT V{V}: left the front {gone} of 12')
