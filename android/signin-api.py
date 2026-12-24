# Author: Omid Dabbaghchi Mokri. Stand-in account service for .github/workflows/android-signin-test.yml (no real account).
import json, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
IN = set()

class H(BaseHTTPRequestHandler):
    def out(self, code, body):
        o = self.headers.get('Origin') or '*'
        b = json.dumps(body).encode()
        self.send_response(code)
        for k, v in (('Access-Control-Allow-Origin', o), ('Access-Control-Allow-Credentials', 'true'), ('Access-Control-Allow-Headers', 'content-type'),
                     ('Access-Control-Allow-Methods', 'GET, POST'), ('Content-Type', 'application/json'), ('Content-Length', str(len(b)))):
            self.send_header(k, v)
        self.end_headers(); self.wfile.write(b)

    def do_OPTIONS(self): self.out(200, {})

    def do_GET(self):
        o = self.headers.get('Origin') or ''
        print(time.strftime('%X'), 'GET', o, self.path, flush=True)
        if self.path.startswith('/v1/data'): return self.out(200, {'rev': 0, 'items': []})
        base = {'providers': {'google': True, 'github': True, 'passkey': True, 'wallet': True}}
        self.out(200, {'signedIn': True, 'account': 'test01', 'created': 1, 'methods': [{'provider': 'google', 'label': 'test', 'ref': 'r'}], **base} if o in IN else {'signedIn': False, **base})

    def do_POST(self):
        o = self.headers.get('Origin') or ''
        b = self.rfile.read(int(self.headers.get('Content-Length') or 0)).decode()
        print(time.strftime('%X'), 'POST', o, self.path, b[:120] if self.path != '/report' else '', flush=True)
        if self.path == '/reset': IN.clear(); return self.out(200, {})
        if self.path == '/report': print('REPORT', json.dumps(json.loads(b)), flush=True); return self.out(200, {})
        if self.path == '/v1/auth/hand/redeem': IN.add(o); return self.out(200, {'result': 'in', 'ret': '/me/'})
        self.out(200, {'applied': [], 'stale': [], 'quota': [], 'rev': 0})

    def log_message(self, *a): pass

ThreadingHTTPServer(('0.0.0.0', 8002), H).serve_forever()
