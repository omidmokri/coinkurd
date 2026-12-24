#!/usr/bin/env python3
"""The posts of the Facebook Page Entekhab.net, scheduled from the server, so that no computer has to be on.
Author: Omid Dabbaghchi Mokri

How it works
  - plan.json holds the approved posts: number, time, picture, text. Facebook takes a post up to 30 days ahead; this
    program hands each one over as soon as it can, and Facebook itself publishes it at its time.
  - Before every run it reads what is already scheduled or published on the Page and skips it, also what was scheduled by
    hand in Meta Business Suite. If it cannot see those, it sends nothing.
  - It protects the Page: few posts a run, no links in the text (Facebook limits links per month), never a second try of a
    post whose answer got lost, and it switches itself off, with the reason in `status`, at the first refusal.
It uses the Page key saved once by `entekhab-facebook setup`. The key is never printed, logged or put in an address.
Commands: run | check | status
"""
import datetime, fcntl, hashlib, http.client, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request, uuid

E = os.environ.get
GRAPH = E('FB_GRAPH', 'https://graph.facebook.com/v26.0')
KEY = E('FB_KEY', '/etc/entekhab/facebook/page.json')
CFG = E('FB_CFG', '/etc/entekhab/facebook-posts')
DIR = E('FB_DIR', '/opt/entekhab/facebook-posts')
SWITCH, STATE, PLAN = CFG + '/on', CFG + '/state.json', DIR + '/plan.json'
PAGE_NAME = 'entekhab.net'
MIN = 60
FIRST, LAST = 20 * MIN, 29 * 24 * 60 * MIN      # Facebook: 10 minutes to 30 days ahead
PER_RUN, PER_DAY, GAP = 2, 12, float(E('FB_GAP', '45'))
LINK = re.compile(r'https?:|www\.|\b[\w-]+\.(?:net|com|org|gg|me|io|ir)\b', re.I)


class Graph(Exception):
    def __init__(self, code, sub, text):
        super().__init__(f'{code}/{sub}: {text}')
        self.code, self.sub, self.text = code, sub, text


class Stop(Exception):
    pass


def hide(s):
    return re.sub(r'\bEA[A-Za-z0-9]{20,}|access_token=[^&\s]+', '***', str(s))[:300]


def call(method, path, key, fields=None, picture=None):
    """One Graph API call; the key travels in a header. A picture makes it a file upload."""
    url, data, kind = f'{GRAPH}/{path}', None, None
    if method == 'GET':
        url += '?' + urllib.parse.urlencode(fields or {})
    else:
        b = uuid.uuid4().hex
        parts = [f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in (fields or {}).items()]
        if picture:
            parts += [f'--{b}\r\nContent-Disposition: form-data; name="source"; filename="post.jpg"\r\nContent-Type: image/jpeg\r\n\r\n'.encode(), picture, b'\r\n']
        data, kind = b''.join(parts) + f'--{b}--\r\n'.encode(), 'multipart/form-data; boundary=' + b
    rq = urllib.request.Request(url, data=data, method=method, headers={'Authorization': 'Bearer ' + key})
    if kind:
        rq.add_header('Content-Type', kind)
    try:
        with urllib.request.urlopen(rq, timeout=90) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            x = json.load(e).get('error', {})
        except Exception:
            x = None
        if x is None:                               # a broken answer from a gateway: the post may have arrived
            raise Graph(-2, 0, f'HTTP {e.code}') from None
        raise Graph(x.get('code', e.code), x.get('error_subcode', 0), hide(x.get('error_user_msg') or x.get('message', 'HTTP %s' % e.code))) from None
    except (OSError, ValueError, http.client.HTTPException) as e:
        raise Graph(-2, 0, hide(e) or type(e).__name__) from None


def load(path, default=None):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except FileNotFoundError:
        return default


def save(path, obj):
    fd = os.open(path + '.new', os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False)
    os.replace(path + '.new', path)


def sig(text):
    """What makes a post the same post: its first letters, without spaces, marks or half spaces."""
    return re.sub(r'[\W_]+', '', text or '')[:60]


def day(t):
    return datetime.datetime.fromtimestamp(t, datetime.timezone.utc).strftime('%b %d %H:%M')


def listing(key, edge, fields, since=None):
    out, q = [], {'fields': fields, 'limit': 100, **({'since': since} if since else {})}
    for _ in range(6):
        r = call('GET', 'me/' + edge, key, q)
        out += r.get('data', [])
        after = r.get('paging', {}).get('cursors', {}).get('after')
        if not after or not r.get('paging', {}).get('next'):
            return out
        q['after'] = after
    raise Stop(f'more {edge} than expected on the Page')


def look(key, plan, now):
    """Numbers of the plan that are already on the Page, scheduled or published."""
    me = call('GET', 'me', key, {'fields': 'id,name'})
    if me.get('name', '').strip().lower() != PAGE_NAME:
        raise Stop('the key is not the key of the Page Entekhab.net')
    ahead = {sig(p.get('message')) for p in listing(key, 'scheduled_posts', 'id,message,scheduled_publish_time')}
    past = {sig(p.get('message')) for p in listing(key, 'published_posts', 'id,message,created_time', int(now - 60 * 86400))}
    waiting = [p for p in plan if p.get('suite') and p['at'] > now + 3600]
    if waiting and not any(sig(p['text']) in ahead for p in waiting):
        raise Stop('the posts scheduled by hand do not show here, so doubles could not be ruled out; tell Claude')
    return {p['n'] for p in plan if sig(p['text']) in ahead}, {p['n'] for p in plan if sig(p['text']) in past}


def sound(plan):
    """The files are whole and every text is fit to go."""
    for p in plan:
        if LINK.search(p['text']):
            raise Stop(f"post {p['n']} has a link in its text")
        if p.get('suite'):
            continue
        with open(f"{DIR}/pictures/{os.path.basename(p['img'])}", 'rb') as f:
            if hashlib.sha256(f.read()).hexdigest() != p['sha']:
                raise Stop(f"the picture of post {p['n']} is not whole")
    if len({sig(p['text']) for p in plan}) != len(plan):
        raise Stop('two posts in the plan start the same')


def off(s, why):
    try:
        os.remove(SWITCH)
    except FileNotFoundError:
        pass
    s.update(note='switched itself off: ' + why, blocked=why)
    save(STATE, s)
    print('#off', why, flush=True)


def run():
    if not os.path.exists(SWITCH):
        return
    lock = open(CFG + '/lock', 'w')
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        return
    s = load(STATE, {}) or {}
    s.setdefault('sent', {})
    if s.pop('blocked', None):                      # the switch is back: Omid turned it on again
        s['errors'] = 0
    now = time.time()
    try:
        key, plan = (load(KEY) or {}).get('token'), load(PLAN)
        if not key:
            raise Stop('no Page key yet; run: entekhab-facebook setup')
        sound(plan)
        ahead, past = look(key, plan, now)
        for p in plan:                              # what this program sent must show up, or something is wrong
            t = s['sent'].get(str(p['n']))
            if t and p['n'] not in ahead | past and p['at'] > now and now - t > 1800:
                raise Stop(f"post {p['n']} was sent but does not show on the Page; it is not sent again")
        todo = [p for p in plan if not p.get('suite') and p['n'] not in ahead | past and str(p['n']) not in s['sent'] and now + FIRST < p['at'] < now + LAST]
        room = min(PER_RUN, PER_DAY - sum(now - t < 86400 for t in s['sent'].values()))
        for i, p in enumerate(todo[:max(0, room)]):
            if i:
                time.sleep(GAP)
            if not os.path.exists(SWITCH):
                break
            with open(f"{DIR}/pictures/{os.path.basename(p['img'])}", 'rb') as f:
                pic = f.read()
            s['sent'][str(p['n'])] = time.time()    # written before the call, so that a crash can never send it twice
            save(STATE, s)
            try:
                r = call('POST', 'me/photos', key, {'caption': p['text'], 'published': 'false', 'unpublished_content_type': 'SCHEDULED', 'scheduled_publish_time': p['at']}, pic)
            except Graph as e:
                if e.code != -2:                    # Facebook said no: certainly not sent
                    del s['sent'][str(p['n'])]
                raise
            if not r.get('id'):
                raise Stop('Facebook gave no number for the post')
            print('#sent', p['n'], 'for', day(p['at']), 'UTC', flush=True)
        s.update(errors=0, note='fine', ran=time.time(), left=len([p for p in plan if p['at'] > now and not p.get('suite') and p['n'] not in ahead | past and str(p['n']) not in s['sent']]))
        save(STATE, s)
    except Stop as e:
        off(s, str(e))
    except Graph as e:
        if e.code == -2 or e.code in (1, 2):        # no answer or Facebook's own trouble: look again at the next run
            s.update(errors=s.get('errors', 0) + 1, note='no clear answer, will look again: ' + e.text)
            if s['errors'] >= 12:
                return off(s, 'no clear answer twelve times in a row')
            save(STATE, s)
            print('#wait', e, flush=True)
        elif e.code in (4, 17, 32, 613):
            s.update(note='Facebook asked for fewer requests; next run')
            save(STATE, s)
            print('#wait', e, flush=True)
        else:
            off(s, f'Facebook refused ({e})')
    except (OSError, ValueError, KeyError) as e:
        off(s, f'{type(e).__name__}: {hide(e)}')


def check():
    """Looks only; sends nothing."""
    plan, now = load(PLAN), time.time()
    sound(plan)
    mine = [p for p in plan if not p.get('suite')]
    print(f"[OK] plan: {len(mine)} posts of this server, {day(mine[0]['at'])} to {day(mine[-1]['at'])} UTC, pictures whole, no links")
    key = (load(KEY) or {}).get('token')
    if not key:
        return print('[..] no Page key yet; run once: entekhab-facebook setup')
    ahead, past = look(key, plan, now)
    print(f'[OK] the key works. On the Page now: {len(ahead)} posts of the plan scheduled, {len(past)} published')


def status():
    s = load(STATE, {}) or {}
    print('facebook posts:', 'ON' if os.path.exists(SWITCH) else 'OFF', '· Page key:', 'saved' if os.path.exists(KEY) else 'none')
    print('now:', s.get('note', 'nothing yet'))
    print(f"handed to Facebook from here: {len(s.get('sent', {}))}" + (f", left: {s['left']}, last look {day(s['ran'])} UTC" if 'ran' in s else ''))


if __name__ == '__main__':
    os.umask(0o077)
    f = {'run': run, 'check': check, 'status': status}.get((sys.argv + [''])[1])
    if not f:
        sys.exit(__doc__)
    try:
        f()
    except (Stop, Graph) as e:
        sys.exit(f'[FAIL] {e}')
