# Author: Omid Dabbaghchi Mokri. The site as the emulator sees it in android/files-test.py: https://entekhab.net itself, except the
# files under test, which come from this copy of the repository, and one test page with the site's own security policy.
import http.server, json, os, ssl, subprocess, sys, urllib.request
sys.path.insert(0, 'scripts'); ROOT = os.getcwd()
LOCAL = tuple(os.environ.get('LOCAL', '/assets/chrome.js').split())
def policy():
    s = open('scripts/chrome.py', encoding='utf-8').read(); i = s.index('CSP = ("default-src'); j = s.index('CSP_META =', i); g = {}
    exec(s[i:j], g); return g['CSP'].replace('; upgrade-insecure-requests', '')
CSP = policy()
PAGE = '''<!doctype html><html lang="fa"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta http-equiv="Content-Security-Policy" content="%s"><script src="/assets/chrome.js"></script></head>
<body style="margin:0"><div id="b" style="position:fixed;top:0;left:0;width:100%%;height:100%%;z-index:2147483647;background:#123;color:#fff;font:40px sans-serif">TESTPAGE</div>
<script>
var s = new URLSearchParams(location.search).get('s'), say = function (k, v) { fetch('/__t?s=' + s + '&k=' + k + '&v=' + encodeURIComponent(String(v))); };
document.addEventListener('securitypolicyviolation', function (e) { say('csp', e.violatedDirective + ' ' + e.blockedURI); });
var link = function (h, n) { var a = document.createElement('a'); a.href = h; if (n != null) a.download = n; document.body.appendChild(a); a.click(); a.remove(); };
var A = {
  csv: function () { var u = URL.createObjectURL(new Blob(['a,b\\n1,2\\n'], { type: 'text/csv' })); link(u, 'ek-test.csv'); setTimeout(function () { URL.revokeObjectURL(u); }, 1500); },
  json: function () { var u = URL.createObjectURL(new Blob(['{"ek":1}'], { type: 'application/json' })); link(u, 'ek-backup.json'); URL.revokeObjectURL(u); },
  png: function () { var c = document.createElement('canvas'); c.width = c.height = 8; link(c.toDataURL('image/png'), 'ek-test.png'); },
  ics: function () { link(URL.createObjectURL(new Blob(['BEGIN:VCALENDAR\\nEND:VCALENDAR\\n'], { type: 'text/calendar' })), 'ek-test.ics'); },
  apk: function () { link('/app/entekhab-v1.5.0.apk'); }, exe: function () { link('/app/windows/EntekhabSetup-x64-1.3.0.exe'); },
  zip: function () { link('/extension/entekhab-chrome-1.12.0.zip'); }, webcal: function () { link('webcal://data.entekhab.net/data/cal/crypto.ics'); },
  one: function () { pick('.csv,.ekboard,application/json', false); }, many: function () { pick('image/*', true); },
  mic: function () { media({ audio: true }); }, cam: function () { media({ video: true }); }
};
function pick(acc, many) { var i = document.createElement('input'); i.type = 'file'; i.accept = acc; i.multiple = many; i.onchange = function () {
  say('files', [].map.call(i.files, function (f) { return f.name + ':' + f.size; }).join('|')); }; i.oncancel = function () { say('files', 'cancel'); }; i.click(); }
function media(o) { navigator.mediaDevices.getUserMedia(o).then(function (m) { say('media', 'given ' + m.getTracks().length); m.getTracks().forEach(function (t) { t.stop(); }); }, function (e) { say('media', e.name); }); }
addEventListener('click', function (e) { if (e.isTrusted) say('click', e.target.tagName + '#' + e.target.id + '.' + e.target.className + ' ' + e.clientX + ',' + e.clientY); }, true);
var done = 0; document.getElementById('b').onclick = function () { if (done) return; done = 1; say('tap', 1); try { A[s](); } catch (e) { say('error', e); } };
try { if (s === 'set') localStorage.setItem('ek_keep', 'yes'); say('ready', localStorage.getItem('ek_keep') + ' ' + navigator.userAgent.match(/EntekhabApp\\S*/)); } catch (e) { say('error', e); }
</script></body></html>''' % CSP
class H(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): open("/tmp/server.log", "a").write(self.path[:120] + "\n")
    def do_GET(self):
        p, _, q = self.path.partition('?')
        if p == '/__t': open('/tmp/said.txt', 'a').write(q + '\n'); return self.out(b'1', 'text/plain')
        if 't=1' in q.split('&'): return self.out(PAGE.encode(), 'text/html; charset=utf-8')
        if p in LOCAL: return self.out(open(ROOT + p, 'rb').read(), 'text/javascript')
        try:
            r = urllib.request.urlopen(urllib.request.Request('https://entekhab.net' + self.path, headers={'User-Agent': 'EntekhabTest', 'Accept-Encoding': 'identity'}), timeout=25)
            self.out(r.read(), r.headers.get('Content-Type', 'application/octet-stream'))
        except Exception as e: self.out(str(e).encode(), 'text/plain', getattr(e, 'code', 502))
    def out(self, b, t, c=200):
        try:
            self.send_response(c); self.send_header('Content-Type', t); self.send_header('Content-Length', str(len(b))); self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(b)
        except OSError: pass
if __name__ == '__main__':
    subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', '/tmp/k.pem', '-out', '/tmp/c.pem', '-days', '2', '-subj', '/CN=entekhab.net', '-addext', 'subjectAltName=DNS:entekhab.net'], check=True, capture_output=True)
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 8443), H); x = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); x.load_cert_chain('/tmp/c.pem', '/tmp/k.pem')
    s.socket = x.wrap_socket(s.socket, server_side=True); s.serve_forever()
