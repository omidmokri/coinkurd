# Author: Omid Dabbaghchi Mokri. Opens the live download page and each file as a reader gets it; reads only.
import hashlib, io, json, re, subprocess, sys, urllib.request, zipfile
S = 'https://entekhab.net'; bad = 0
def get(p):
    r = urllib.request.Request(p if p.startswith('http') else S + p, headers={'User-Agent': 'Mozilla/5.0 Chrome/131', 'Cache-Control': 'no-cache'})
    with urllib.request.urlopen(r, timeout=60) as f: return f.read(), f.headers
def ok(c, m):
    global bad; bad += not c; print('RESULT', 'ok  ' if c else 'FAIL', m)
A = json.loads(get('/app/app.json')[0]); W = json.loads(get('/app/windows.json')[0]); X = json.loads(get('/extension/latest.json')[0])
ok(A['version'] == '1.6.0', 'app.json ' + A['version']); ok(W['version'] == '1.4.0', f"windows.json {W['version']} ci {W.get('ci_run')}"); ok('1.12.0' in json.dumps(X), 'extension ' + json.dumps(X)[:160])
files = []
for l in ('', '/krd', '/en', '/ar', '/kmr'):
    try: h = get(l + '/app/')[0].decode()
    except Exception as e: ok(False, f'{l}/app/ {e}'); continue
    f = sorted(set(re.findall(r'href="([^"]+\.(?:apk|exe|zip|xpi))"', h)))
    ok('entekhab-v1.6.0.apk' in h and 'EntekhabSetup-x64-1.4.0.exe' in h and 'v1.5.0.apk' not in h, f'{l or "/fa"}/app/: {f}')
    ok(A['sha256'] in h and W['sha256'] in h, f'{l or "/fa"}/app/ prints both fingerprints')
    if not l: files = f
    v = re.findall(r'/assets/chrome\.js\?v=(\d+)', h); ok('77' in v, f'chrome.js on {l or "/fa"}/app/ is {v}')
files += [X[k]['file'] for k in ('chrome', 'firefox') if X.get(k)]
for u in files:
    b, hd = get(u); n = u.split('/')[-1]; open('/tmp/' + n, 'wb').write(b); s = hashlib.sha256(b).hexdigest()
    if n.endswith('.apk'):
        c = subprocess.run(['apksigner', 'verify', '--verbose', '--print-certs', '/tmp/' + n], capture_output=True, text=True).stdout
        cert = re.search(r'SHA-256 digest: (\w+)', c)[1]; ok(cert == A['cert_sha256'].replace(':', '').lower() and 'Verifies' in c, f'{n}: signature verifies, key {cert[:12]}')
        i = subprocess.run(['aapt', 'dump', 'badging', '/tmp/' + n], capture_output=True, text=True).stdout
        ok(s == A['sha256'] and len(b) == A['size'] and "versionName='1.6.0'" in i and "versionCode='9'" in i, f'{n}: {len(b)} bytes {s[:12]} type {hd.get("Content-Type")}')
    elif n.endswith('.exe'):
        e = subprocess.run(['exiftool', '-ProductVersion', '-FileVersion', '-ProductName', '/tmp/' + n], capture_output=True, text=True).stdout
        ok(s == W['sha256'] and len(b) == W['size'] and b[:2] == b'MZ' and '1.4.0' in e, f'{n}: {len(b)} bytes {s[:12]} {" ".join(e.split())}')
    else:
        z = zipfile.ZipFile(io.BytesIO(b)); m = json.loads(z.read('manifest.json')); ok(z.testzip() is None and m['version'] == '1.12.0', f"{n}: {len(b)} bytes, manifest {m['version']}, whole")
c = get('/assets/chrome.js?v=77')[0].decode(); a = re.search(r".{60}account/.{90}", c); print(len(c), 'bytes;', a and a[0]); ok(bool(re.search(r"config['\"]\s*\?\s*7|\?\s*7\s*:\s*6", c)), 'chrome.js asks for the newest account settings'); ok('EntekhabApp' in c and '__ek' in c or 'ekStore' in c, "chrome.js has the older apps' cure: " + str([k for k in ('EntekhabApp', 'ekStore', 'createObjectURL', 'ek-tgf') if k in c]))
w = get('/sw.js')[0].decode(); ok('codeOf' in w and 'WARM_LOOK' in w, 'sw.js is the new offline copy')
p = get('/privacy/')[0].decode(); ok('Resend' in p and 'microphone' in p.lower(), 'privacy: Resend and the microphone')
m = json.loads(get('/manifest.webmanifest')[0]); ok(len(m['shortcuts']) > 3, 'shortcuts ' + str([x['url'] for x in m['shortcuts']]))
g = get('/assets/account/config.js?v=7')[0].decode(); ok('mail: true' in g or 'mail:true' in g, 'e-mail alerts are on')
sys.exit(bad > 0)
