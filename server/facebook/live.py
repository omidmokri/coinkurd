#!/usr/bin/env python3
"""Entekhab TV on the Facebook Page, always live, next to the YouTube live on the same server.
Author: Omid Dabbaghchi Mokri

How it works
  - The YouTube container already encodes one picture and puts a copy of it on its own loopback (udp 5010). This program
    sends that copy to Facebook as it is: no second encode, a separate process, nothing in the YouTube live is changed.
  - Facebook ends every live after 8 hours. This program ends its live a little earlier, opens the next one and goes on.
  - The Page must have 100 followers before Facebook lets it go live. Until then it only looks at the number and waits.
  - It protects the Page: a limited number of new lives a day, longer and longer waits after errors, and it switches itself
    off, with the reason in `status`, when Facebook refuses for abuse, copyright or a dead key.
The Page key is read from a root-only file and never printed, logged or put on a command line.
Commands: run | setup | probe | status
"""
import datetime, getpass, http.client, json, os, re, signal, subprocess, sys, time, urllib.error, urllib.parse, urllib.request

E = os.environ.get
GRAPH = E('FB_GRAPH', 'https://graph.facebook.com/v26.0')
CFG = E('FB_CFG', '/etc/entekhab/facebook')
VAR = E('FB_VAR', '/var/lib/entekhab-facebook')
BOX = E('FB_BOX', 'entekhab-stream')
SPEED = float(E('FB_SPEED', '1'))            # tests only: makes the clock run faster
ANYHOST = E('FB_TEST_HOST', '')              # tests only: a local receiver
TOKEN, SWITCH, STATE = CFG + '/page.json', CFG + '/on', VAR + '/state.json'
PAGE_NAME = 'entekhab.net'
H = 3600
LIVE_MAX = int(7.75 * H)      # Facebook: 8 hours at most
RECONNECT = 130               # Facebook keeps a dropped live open for 2 to 3 minutes
PER_DAY = 6                   # 24 / 7.75 is a little over 3; the rest is room for drops
NEED = 100                    # followers Facebook asks for
POLL = 10


def now():
    return time.time() * SPEED


def nap(s):
    time.sleep(s / SPEED)


def log(*a):
    print(*a, flush=True)


class Graph(Exception):
    def __init__(self, code, sub, text):
        super().__init__(f'{code}/{sub}: {text}')
        self.code, self.sub, self.text = code, sub, text


def hide(s):
    s = re.sub(r'rtmps?://\S+', 'rtmps://***', str(s))
    return re.sub(r'\bEA[A-Za-z0-9]{20,}|access_token=[^&\s]+', '***', s)[:300]


def call(method, path, token, **kw):
    """One Graph API call. The key travels in a header, so it is in no address and in no log."""
    data = urllib.parse.urlencode(kw).encode()
    url = f'{GRAPH}/{path}'
    if method == 'GET' and data:
        url, data = url + '?' + data.decode(), None
    rq = urllib.request.Request(url, data=data if method == 'POST' else None, method=method)
    if token:
        rq.add_header('Authorization', 'Bearer ' + token)
    try:
        with urllib.request.urlopen(rq, timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            x = json.load(e).get('error', {})
        except Exception:
            x = {}
        raise Graph(x.get('code', e.code), x.get('error_subcode', 0), hide(x.get('message', 'HTTP %s' % e.code))) from None
    except urllib.error.URLError as e:          # never reached Facebook
        raise Graph(-1, 0, hide(e.reason)) from None
    except (OSError, ValueError, http.client.HTTPException) as e:    # it may have arrived; only the answer is missing
        raise Graph(-2, 0, hide(e) or type(e).__name__) from None


def save(path, obj):
    fd = os.open(path + '.new', os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w') as f:
        json.dump(obj, f)
    os.replace(path + '.new', path)


def load(path, default=None):
    try:
        with open(path) as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


# ---------------------------------------------------------------- the picture: a copy process inside the YouTube container
def box(*cmd, stdin=None, detach=False):
    a = ['docker', 'exec'] + (['-d'] if detach else []) + (['-i'] if stdin is not None else []) + [BOX, *cmd]
    try:
        return subprocess.run(a, input=stdin, text=True, capture_output=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired) as e:
        return subprocess.CompletedProcess(a, 1, '', hide(e))


SRC = 'udp://127.0.0.1:5010?fifo_size=1000000&overrun_nonfatal=1&timeout=20000000'
PUSH = ('U=$(cat /tmp/fb.url); rm -f /tmp/fb.url; echo $$ > /tmp/fb.pid; '
        'exec nice -n 10 ffmpeg -hide_banner -loglevel error -nostats -fflags +genpts -i "' + SRC + '" -map 0:v:0 -map 0:a:0 '
        '-c copy -bsf:a aac_adtstoasc -rw_timeout 20000000 -f flv -flvflags no_duration_filesize "$U" > /tmp/fb.log 2>&1')


def box_up():
    r = subprocess.run(['docker', 'inspect', '-f', '{{.State.Running}}', BOX], capture_output=True, text=True)
    return r.stdout.strip() == 'true'


def pushing():
    # the pid must still be ffmpeg: after a restart of the container the old number can belong to something else
    return box('sh', '-c', 'p=$(cat /tmp/fb.pid 2>/dev/null) && grep -qa ffmpeg "/proc/$p/cmdline"').returncode == 0


def push_stop():
    box('sh', '-c', 'p=$(cat /tmp/fb.pid 2>/dev/null) && grep -qa ffmpeg "/proc/$p/cmdline" && kill -INT "$p"; '
                    'for i in 1 2 3 4 5; do kill -0 "$p" 2>/dev/null || break; sleep 1; done; kill -9 "$p" 2>/dev/null; rm -f /tmp/fb.pid /tmp/fb.url')


def push_start(url):
    push_stop()
    if box('sh', '-c', 'umask 077; cat > /tmp/fb.url', stdin=url).returncode:
        return False
    box('sh', '-c', PUSH, detach=True)
    time.sleep(6)
    return pushing()


def push_error():
    out = box('sh', '-c', 'tail -n 20 /tmp/fb.log 2>/dev/null').stdout
    bad = [l for l in out.splitlines() if not re.search('PPS|decode_slice|no frame|Last message|non-existing', l)]
    return hide(' | '.join(bad[-3:]))


# ---------------------------------------------------------------- words on the Page
MONTHS = 'فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند'.split()


def jalali(d):
    """Gregorian date to the Persian calendar (33-year rule, right for 1800 to 2200)."""
    gd = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
    y2 = d.year + 1 if d.month > 2 else d.year
    n = 355666 + 365 * d.year + (y2 + 3) // 4 - (y2 + 99) // 100 + (y2 + 399) // 400 + d.day + gd[d.month - 1]
    y = -1595 + 33 * (n // 12053)
    n %= 12053
    y += 4 * (n // 1461)
    n %= 1461
    if n > 365:
        y += (n - 1) // 365
        n = (n - 1) % 365
    return (y, 1 + n // 31, 1 + n % 31) if n < 186 else (y, 7 + (n - 186) // 30, 1 + (n - 186) % 30)


def words(t):
    d = datetime.datetime.fromtimestamp(t, datetime.timezone(datetime.timedelta(hours=3, minutes=30)))   # Tehran
    part = 'بامداد' if d.hour < 5 else 'صبح' if d.hour < 12 else 'ظهر' if d.hour < 14 else 'عصر' if d.hour < 18 else 'شب'
    y, m, day = jalali(d.date())
    date = f'{day} {MONTHS[m - 1]} {y}'.translate(str.maketrans('0123456789', '۰۱۲۳۴۵۶۷۸۹'))
    return f'تلویزیون انتخاب، پخش زنده‌ی بازار | {date}، {part}', (
        'قیمت‌ها، نمودارها و خبرهای بازار کریپتو، همین لحظه و زنده. تصویر و موسیقی رو برنامه‌ی خود سایت انتخاب، لحظه‌به‌لحظه می‌سازه.\n'
        'فێربوونی بێبەرامبەری کریپتۆ بە کوردی و فارسی\n\n'
        'سایت: https://entekhab.net\nکانال تلگرام: https://t.me/Coin_Kurd\nگروه تلگرام: https://t.me/Coin_Kurd_Group\n'
        'یوتیوب: https://youtube.com/@coin_kurd\nاینستاگرام: https://instagram.com/coin_kurd\nدیسکورد: https://discord.gg/TtT2BHmZyJ\n\n'
        'این برنامه آموزشیه و پیشنهاد خرید یا فروش نیست.')


# ---------------------------------------------------------------- the live itself
class Live:
    def __init__(self):
        self.s = load(STATE, {}) or {}
        self.s.setdefault('made', [])
        self.s.setdefault('fails', 0)
        self.key = None

    def put(self, **kw):
        self.s.update(kw)
        save(STATE, self.s)

    def note(self, text):
        if self.s.get('note') != text:
            log(text)
            self.put(note=text)

    def block(self, why):
        """Stop for good until Omid switches it on again: trying on could get the Page limited."""
        self.end('switched off')
        try:
            os.remove(SWITCH)
        except OSError:
            pass
        self.put(blocked=why, note='switched itself off: ' + why)
        log('#off', why)

    def wait(self, seconds, why):
        self.put(next=now() + seconds)
        self.note(f'waiting {int(seconds // 60)} min: {why}')

    def trouble(self, e):
        if e.code == 368:
            return self.block('Facebook called the last action abusive (368)')
        if e.code in (102, 190):
            return self.block('the Page key no longer works; run: entekhab-facebook setup')
        if e.code == 200 and e.sub == 1363144:
            return self.wait(6 * H, 'Facebook still wants 100 followers')
        if e.code == 200 and e.sub == 1363120:
            return self.wait(24 * H, 'Facebook wants an account older than 60 days')
        if e.code in (10, 200) or 200 < e.code < 300:
            return self.block('the Page key has no permission for this: ' + e.text)
        if e.code in (4, 17, 32, 613):
            return self.wait(2 * H, 'Facebook asked for fewer requests')
        n = self.s['fails'] + 1
        self.put(fails=n)
        if e.code > 0 and n >= 8:
            return self.block('eight errors in a row, the last one: ' + e.text)
        self.wait(min(H, 60 * 2 ** (n - 1)), e.text)

    def end(self, why):
        push_stop()
        vid = self.s.get('id')
        if vid:
            for i in range(3):
                try:
                    call('POST', vid, self.key, end_live_video='true')
                    break
                except Graph as e:
                    log('ending:', e)
                    if e.code > 0:
                        break
                    nap(5)
            log('#end', why)
        self.put(id=None, url=None, lost=None)

    def followers(self):
        n = self.s.get('followers', 0)
        if n < NEED or now() - self.s.get('seen', 0) > 24 * H:
            n = int(call('GET', 'me', self.key, fields='followers_count').get('followers_count') or 0)
            self.put(followers=n, seen=now())
        return n

    def begin(self):
        t = now()
        made = [x for x in self.s['made'] if t - x < 24 * H]
        if len(made) >= PER_DAY:
            return self.wait(made[0] + 24 * H - t + 60, f'{PER_DAY} lives in one day are enough for the Page')
        n = self.followers()
        if n < NEED:
            return self.wait(H, f'the Page has {n} of the {NEED} followers Facebook asks for')
        if box('sh', '-c', f'timeout 25 ffprobe -v quiet -show_entries stream=codec_name -of csv=p=0 "{SRC}"').stdout.split()[:1] != ['h264']:
            return self.wait(120, 'the YouTube container gives no picture yet')
        title, text = words(time.time())
        self.put(made=made + [t])          # counted before the call, so that a crash can never open lives in a row
        try:
            r = call('POST', 'me/live_videos', self.key, status='LIVE_NOW', title=title, description=text)
        except Graph as e:
            if e.code != -2:               # certainly no live was opened, so it does not count
                self.put(made=made)
            raise
        url, vid = r.get('secure_stream_url') or '', str(r.get('id') or '')
        host = urllib.parse.urlsplit(url).hostname or ''
        good = vid.isdigit() and (ANYHOST and host == ANYHOST or
                                  url.startswith('rtmps://') and re.search(r'\.(facebook\.com|fbcdn\.net)$', host))
        self.put(id=vid if vid.isdigit() else None, url=url if good else None, born=t, lost=None, checked=t)
        if not good:
            self.end('no usable address')
            return self.wait(H, 'Facebook gave no usable address')
        if not push_start(url):
            log('first try:', push_error())
            self.put(lost=t)               # step() tries again on the same live while Facebook keeps it open
        else:
            log('#live', len(self.s['made']), 'today')
            self.note('live')

    def look(self):
        """Once a minute: does Facebook still call it live? Never more often, their data is no fresher for us."""
        self.put(checked=now())
        try:
            st = call('GET', self.s['id'], self.key, fields='status').get('status', '')
        except Graph as e:
            if e.code in (368, 102, 190):
                self.trouble(e)
            else:
                log('check:', e)
            return
        if st in ('LIVE', 'UNPUBLISHED', ''):
            if now() - self.s['born'] > 600 and self.s['fails']:
                self.put(fails=0)
            return
        early = now() - self.s['born'] < LIVE_MAX - 600
        why = ''
        if early:
            try:
                why = json.dumps(call('GET', self.s['id'] + '/errors', self.key).get('data', []))[:600]
            except Graph:
                pass
        self.end('Facebook closed it: ' + st)
        if 'COPYRIGHT' in why.upper():
            return self.block('Facebook closed the live over copyright')
        if early:
            cut = [x for x in self.s.get('cut', []) if now() - x < 24 * H] + [now()]
            self.put(cut=cut)
            if len(cut) >= 3:
                return self.block('Facebook closed three lives early in one day')
            self.wait(1800 * len(cut), 'Facebook closed the live early')

    def step(self):
        on = os.path.exists(SWITCH)
        page = load(TOKEN)
        self.key = (page or {}).get('token')
        if not on or not self.key:
            if self.s.get('id'):
                self.end('switched off')
            if not self.s.get('blocked'):
                self.note('off' if self.key else 'no Page key yet; run: entekhab-facebook setup')
            return
        if self.s.get('blocked'):          # the switch is back: Omid turned it on again
            self.put(blocked=None, next=0, fails=0, cut=[])
        t = now()
        if not self.s.get('id'):
            if t < self.s.get('next', 0):
                return
            if not box_up():
                return self.note('waiting for the YouTube container')
            try:
                return self.begin()
            except Graph as e:
                return self.trouble(e)
        if t - self.s['born'] >= LIVE_MAX:
            self.end('time for a new one')
            return self.put(next=now() + 20)
        if pushing():
            if self.s.get('lost'):
                self.put(lost=None)
                self.note('live')
            if t - self.s.get('checked', 0) >= 60:
                self.look()
            return
        lost = self.s.get('lost') or t
        self.put(lost=lost)
        if t - lost > RECONNECT:
            self.end('the connection was gone too long')
            return self.wait(120, 'the connection was gone too long')
        self.note('reconnecting: ' + (push_error() or 'the picture stopped'))
        if box_up() and push_start(self.s['url']):
            log('reconnected')


def run():
    os.makedirs(VAR, mode=0o700, exist_ok=True)
    live = Live()
    stop = []
    for g in (signal.SIGTERM, signal.SIGINT):
        signal.signal(g, lambda *a: stop.append(1))
    log('#start')
    while not stop:
        try:
            live.step()
        except Exception as e:              # nothing here may reach the YouTube live; try again in a minute
            log('#error', type(e).__name__, hide(e))
            nap(50)
        nap(POLL)
    # a restart of this program keeps the live: the copy process goes on and is picked up again; `off` ends it


def setup():
    tty = lambda q: input(q).strip()
    print('From your own Meta app (developers.facebook.com). These stay on this server; only the Page key is kept.')
    app = tty('App ID: ')
    secret = getpass.getpass('App secret (hidden): ').strip()
    user = getpass.getpass('User token from Graph API Explorer (hidden): ').strip()
    if not (app.isdigit() and re.fullmatch(r'[0-9a-fA-F]{32}', secret) and re.fullmatch(r'[A-Za-z0-9]{40,}', user)):
        sys.exit('[FAIL] one of the three does not look right; nothing was saved')
    try:
        long = call('GET', 'oauth/access_token', '', grant_type='fb_exchange_token', client_id=app, client_secret=secret, fb_exchange_token=user)['access_token']
        pages = call('GET', 'me/accounts', long, fields='id,name,access_token', limit=100).get('data', [])
        page = next((p for p in pages if p.get('name', '').strip().lower() == PAGE_NAME and p.get('access_token')), None)
        if not page:
            sys.exit('[FAIL] the Page Entekhab.net is not in this token; pick it when Facebook asks for Pages. Nothing was saved')
        d = call('GET', 'debug_token', f'{app}|{secret}', input_token=page['access_token']).get('data', {})
        lack = {'pages_manage_posts', 'pages_read_engagement'} - set(d.get('scopes', []))
        if lack:
            sys.exit('[FAIL] the token lacks: ' + ', '.join(sorted(lack)) + '. Nothing was saved')
        n = call('GET', 'me', page['access_token'], fields='followers_count').get('followers_count', 0)
    except Graph as e:
        sys.exit(f'[FAIL] Facebook said {e}. Nothing was saved')
    os.makedirs(CFG, mode=0o700, exist_ok=True)
    save(TOKEN, {'id': page['id'], 'name': page['name'], 'token': page['access_token']})
    day = lambda x: 'never' if not x else datetime.datetime.fromtimestamp(x, datetime.timezone.utc).strftime('%Y-%m-%d')
    print(f"[OK] key saved for the Page {page['name']}: {n} followers now, {NEED} needed")
    print(f"     the key ends: {day(d.get('expires_at'))} · data access ends: {day(d.get('data_access_expires_at'))}")


def probe():
    """Shows, without sending anything anywhere, that the copy fits: 20 seconds of it, and what it costs."""
    if not box_up():
        sys.exit('[FAIL] the YouTube container is not running')
    if pushing():
        sys.exit('[FAIL] the Facebook live is using the copy right now; nothing to test')
    r = box('sh', '-c', f'nice -n 10 ffmpeg -hide_banner -loglevel error -nostats -benchmark -t 20 -i "{SRC}" -map 0:v:0 -map 0:a:0 -c copy '
                        '-bsf:a aac_adtstoasc -f flv -y /tmp/fb.flv 2>/tmp/fb.log; ffprobe -v error -show_entries '
                        'stream=codec_name,width,height,avg_frame_rate:format=duration,bit_rate -of json /tmp/fb.flv; rm -f /tmp/fb.flv')
    try:
        j = json.loads(r.stdout)
        v = next(s for s in j['streams'] if s['codec_name'] == 'h264')
        next(s for s in j['streams'] if s['codec_name'] == 'aac')
        f = j['format']
    except (ValueError, KeyError, StopIteration):
        sys.exit('[FAIL] no usable copy from the YouTube container: ' + push_error())
    print(f"[OK] the copy: {v['width']}x{v['height']}, h264 + aac, {float(f['duration']):.0f} s, {int(f['bit_rate']) // 1000} kbit/s")


def status():
    s, page = load(STATE, {}) or {}, load(TOKEN)
    print('facebook:', 'ON' if os.path.exists(SWITCH) else 'OFF', '· Page key:', 'saved' if page else 'none')
    print('now:', s.get('note') or 'nothing yet')
    if 'followers' in s:
        print(f"followers at the last look: {s['followers']} (Facebook asks for {NEED})")
    if s.get('id'):
        print(f"this live: {(now() - s['born']) / H:.1f} hours old, sending: {'yes' if pushing() else 'no'}")
    print('new lives in the last 24 hours:', len([x for x in s.get('made', []) if now() - x < 24 * H]))


if __name__ == '__main__':
    os.umask(0o077)
    {'run': run, 'setup': setup, 'probe': probe, 'status': status}.get((sys.argv + [''])[1], lambda: sys.exit(__doc__))()
