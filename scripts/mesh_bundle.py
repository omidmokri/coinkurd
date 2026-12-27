#!/usr/bin/env python3
"""Author: Omid Dabbaghchi Mokri.
The saved copy of the site that phones and laptops pass to each other over Bluetooth (Android MeshUpdate.java,
Windows MeshUpdate.cs, the page's offline.js). It holds what the site already keeps for reading offline (sw.js: the
core files, the warm pages, the scripts and styles they use, today's data) as gzip files named by their SHA-256,
and a list of them signed with the site's update key (ECDSA P-256, private key only in the MESH_SIGN_KEY secret).

  python3 scripts/mesh_bundle.py <site root> [<out dir>]     (out: <root>/offline/mesh)
Without MESH_SIGN_KEY nothing is written (the apps then simply have no copy to pass on)."""
import gzip, hashlib, json, os, re, sys, time, base64, urllib.parse

CORE = ['/', '/offline.html', '/assets/ui.css', '/assets/ui.js', '/assets/logo-h.webp', '/assets/favicon-32.png', '/assets/icon-192.png',
        '/assets/fonts/Vazirmatn-Regular.woff2', '/assets/fonts/Vazirmatn-Bold.woff2', '/assets/offline.js']
PAGES = ['/', '/today/', '/me/', '/indicators/', '/encyclopedia/', '/glossary/', '/coins/', '/chat/',
         '/krd/', '/krd/chat/', '/krd/me/', '/krd/kmr/', '/krd/kmr/chat/']
DATA = ['/data/quotes.json', '/data/ticker.json', '/data/indicators.json', '/data/kind.json', '/data/live.json', '/data/signals.json',
        '/data/fx/latest.json', '/data/chat/relays.json',
        '/data/quotes/fa.json', '/data/quotes/ckb.json', '/data/quotes/en.json']   # Omid's quotes (/me/, /quotes/); missing ones are skipped
MAX_FILE, MAX_TOTAL, MAX_FILES = 3 << 20, 12 << 20, 300
TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
         '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml'}


def local(root, p):
    f = os.path.join(root, p.lstrip('/'))
    return os.path.join(f, 'index.html') if p.endswith('/') else f


def collect(root):
    paths, seen = [], set()
    def add(p):
        if p in seen or not re.fullmatch(r'/[a-z0-9/._-]{0,160}', p) or '..' in p:
            return
        f = local(root, p)
        if os.path.isfile(f):
            seen.add(p); paths.append(p)
    for p in CORE + PAGES:
        add(p)
    for p in PAGES:
        f = local(root, p)
        if not os.path.isfile(f):
            continue
        html = open(f, encoding='utf-8', errors='ignore').read()
        # the same rule as codeOf() in sw.js: either kind of quotes, any place on this site, relative ones too (2026-12-27)
        for m in re.finditer(r'''<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*(["'])([^"'#?]+\.(?:m?js|css))(?:\?[^"']*)?\1|"u":"(/assets/[^"#?]+\.(?:js|css))''', html):
            u = urllib.parse.urljoin('https://entekhab.net' + p, m.group(2) or m.group(3))
            if u.startswith('https://entekhab.net/'):
                add(u[len('https://entekhab.net'):])
    for p in DATA:
        add(p)
    return paths


def load_key(secret):
    """The update key from the secret: a PEM private key (MESH_SIGN_KEY), or any long random text
    (MESH_SIGN_SEED) from which the same P-256 key is derived every time with HKDF-SHA256."""
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.kdf.hkdf import HKDF
    if secret.lstrip().startswith(b'-----BEGIN'):
        return serialization.load_pem_private_key(secret, password=None)
    if len(secret.strip()) < 32:
        raise SystemExit('mesh_bundle: MESH_SIGN_SEED must be at least 32 characters')
    n = 0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551
    raw = HKDF(hashes.SHA256(), 48, b'entekhab.net mesh', b'site update key v1').derive(secret.strip())
    return ec.derive_private_key(int.from_bytes(raw, 'big') % (n - 1) + 1, ec.SECP256R1())


def pub_hex(key):
    n = key.public_key().public_numbers()
    return '%064x%064x' % (n.x, n.y)


def build(root, out, key_pem, version=None):
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec, utils
    key = load_key(key_pem)
    os.makedirs(os.path.join(out, 'f'), exist_ok=True)
    files, total = [], 0
    for p in collect(root):
        raw = open(local(root, p), 'rb').read()
        if len(raw) > MAX_FILE or total + len(raw) > MAX_TOTAL or len(files) >= MAX_FILES:
            continue
        h = hashlib.sha256(raw).hexdigest()
        z = gzip.compress(raw, 9, mtime=0)
        with open(os.path.join(out, 'f', h + '.gz'), 'wb') as o:
            o.write(z)
        ext = os.path.splitext(p if not p.endswith('/') else 'x.html')[1]
        files.append({'h': h, 'n': len(raw), 'p': p, 't': TYPES.get(ext, 'application/octet-stream'), 'z': len(z)})
        total += len(raw)
    m = json.dumps({'files': files, 'v': int(version or time.time())}, sort_keys=True, separators=(',', ':')).encode()
    der = key.sign(m, ec.ECDSA(hashes.SHA256()))
    r, s = utils.decode_dss_signature(der)
    sig = r.to_bytes(32, 'big') + s.to_bytes(32, 'big')
    open(os.path.join(out, 'm.json'), 'wb').write(m)
    open(os.path.join(out, 'm.sig'), 'w').write(base64.b64encode(sig).decode())
    keep = {f['h'] + '.gz' for f in files}
    for n in os.listdir(os.path.join(out, 'f')):
        if n not in keep:
            os.remove(os.path.join(out, 'f', n))
    return len(files), total


if __name__ == '__main__':
    root = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, 'offline', 'mesh')
    pem = (os.environ.get('MESH_SIGN_KEY', '') or os.environ.get('MESH_SIGN_SEED', '')).strip()
    if not pem:
        print('mesh_bundle: MESH_SIGN_KEY / MESH_SIGN_SEED not set; no copy written')
        sys.exit(0)
    print('mesh_bundle: public key ' + pub_hex(load_key(pem.encode())))  # the public half only; it goes into the apps
    n, t = build(root, out, pem.encode())
    print('mesh_bundle: %d files, %d KB' % (n, t // 1024))
