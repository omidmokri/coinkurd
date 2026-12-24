#!/usr/bin/env python3
# Author: Omid Dabbaghchi Mokri
# Entekhab server: once a day an encrypted copy of what exists only on this server (the site visitors' alerts and the
# trade bot's history) goes to Omid's own chat with his bot. It is locked with his SSH key: only the private key on his
# computer opens it, not this server, not Telegram. Two messages in all, both silent: one renewed every day, one every week.
#   python3 copy.py install      entekhab-copy run | status
# To open one:  age -d -i ~/.ssh/id_ed25519 entekhab-copy.age > copy.tar.gz
import datetime, fcntl, io, json, os, re, sqlite3, subprocess, sys, tarfile, tempfile, time, urllib.error, urllib.request, uuid

R = os.environ.get("TEST_ROOT", "")
API = os.environ.get("TEST_API", "https://api.telegram.org") if R else "https://api.telegram.org"
PUSH, DB = R + "/var/lib/entekhab/push", R + "/opt/entekhab/trade-bot/user_data/entekhab-bot.sqlite"
SEC, KEYS = R + "/etc/entekhab/tgbot.json", R + "/root/.ssh/authorized_keys"
DIR, BIN, UNITS = R + "/etc/entekhab/copy", R + "/usr/local/sbin/entekhab-copy", R + "/etc/systemd/system"
KEY, STATE = DIR + "/recipient", DIR + "/state.json"
MAX = 45 * 1024 * 1024


class Stop(Exception):
    """a reason that is safe to print: never holds a token or data"""


def state():
    try:
        return json.load(open(STATE))
    except (OSError, ValueError):
        return {}


def keep(s):
    with open(STATE + ".new", "w") as f:
        json.dump(s, f)
        f.flush()
        os.fsync(f.fileno())
    os.replace(STATE + ".new", STATE)


def telegram(method, fields, blob=None):
    d = json.load(open(SEC))
    token = d.get("REF_BOT_TOKEN") or d.get("TG_BOT_TOKEN") or ""
    if not token:
        raise Stop("the bot's token is not on this server")
    b, body = uuid.uuid4().hex, io.BytesIO()
    for k, v in fields.items():
        body.write(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    if blob is not None:
        body.write(f'--{b}\r\nContent-Disposition: form-data; name="document"; filename="entekhab-copy.age"\r\n'
                   'Content-Type: application/octet-stream\r\n\r\n'.encode() + blob + b"\r\n")
    body.write(f"--{b}--\r\n".encode())
    q = urllib.request.Request(f"{API}/bot{token}/{method}", body.getvalue(), {"Content-Type": "multipart/form-data; boundary=" + b})
    for n in range(4):
        try:
            with urllib.request.urlopen(q, timeout=180) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            try:
                j = json.load(e)
            except ValueError:
                j = {"ok": False, "error_code": e.code}
            if e.code != 429 and e.code < 500:
                return j
            wait = min(60, (j.get("parameters") or {}).get("retry_after", 5 * (n + 1)))
        except OSError:
            wait = 5 * (n + 1)
        time.sleep(0 if R else wait)
    raise Stop("Telegram did not answer")


def owner():
    ids = [int(x) for x in str(json.load(open(SEC)).get("ADMIN_IDS", "")).split(",") if x.strip().isdigit()]
    if not ids:
        raise Stop("the bot's settings name no admin")
    return min(ids)                                   # the same account the bot itself takes as its owner


def trades(tmp):
    """the trade bot's database as it stands this moment, without stopping it"""
    src = DB
    with open(DB, "rb") as f:
        wal = f.read(20)[18:20] == b"\x02\x02"
    if wal and not os.path.exists(DB + "-shm"):       # the bot is stopped: read a copy, so nothing is made beside its file
        src = tmp + "/stopped.sqlite"
        for x in ("", "-wal"):
            if os.path.exists(DB + x):
                with open(DB + x, "rb") as a, open(src + x, "wb") as b:
                    b.write(a.read())
    out = tmp + "/trades.sqlite"
    a = sqlite3.connect(f"file:{src}?mode=ro", uri=True, timeout=30)
    b = sqlite3.connect(out)
    try:
        a.backup(b)
        if b.execute("PRAGMA quick_check").fetchone()[0] != "ok":
            raise Stop("the trade bot's database does not check out")
        n = b.execute("SELECT count(*) FROM trades").fetchone()[0]
    finally:
        a.close()
        b.close()
    return open(out, "rb").read(), n


def alerts():
    raw, key = open(PUSH + "/db.json", "rb").read(), open(PUSH + "/vapid.json", "rb").read()
    subs = json.loads(raw)["subs"]
    if not json.loads(key).get("jwk"):
        raise Stop("the notifications key is empty")
    return raw, key, len(subs), sum(len(s.get("a") or []) for s in subs.values())


def lock(data):
    p = subprocess.run(["age", "-R", KEY], input=data, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    if p.returncode or not p.stdout.startswith(b"age-encryption.org/v1\n-> ssh-"):
        raise Stop("could not lock the copy")
    return p.stdout


def deliver(s, slot, blob, caption):
    me = owner()
    mid = (s.get("msg") or {}).get(slot)
    if mid and s.get("chat") == me:
        r = telegram("editMessageMedia", {"chat_id": me, "message_id": mid,
                     "media": json.dumps({"type": "document", "media": "attach://document", "caption": caption})}, blob)
        if r.get("ok"):
            return
        if r.get("error_code") != 400:
            raise Stop(f"Telegram refused the copy ({r.get('error_code')})")
    r = telegram("sendDocument", {"chat_id": me, "caption": caption, "disable_notification": "true"}, blob)
    if not r.get("ok"):
        raise Stop(f"Telegram refused the copy ({r.get('error_code')})")
    s["chat"] = me
    s.setdefault("msg", {})[slot] = r["result"]["message_id"]
    keep(s)


def copy():
    s, now = state(), datetime.datetime.now(datetime.timezone.utc)
    with tempfile.TemporaryDirectory(dir=DIR) as tmp:
        raw, key, subs, al = alerts()
        db, tr = trades(tmp)
    was = s.get("last") or {}
    for name, n, old in (("alerts", subs, was.get("subs", 0)), ("trades", tr, was.get("trades", 0))):
        if n == 0 and old >= 3:                       # suddenly empty: the good copy is not written over
            raise Stop(f"{name} is suddenly empty here; the last good copy stays")
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as t:
        for name, b in (("push/db.json", raw), ("push/vapid.json", key), ("trade-bot/entekhab-bot.sqlite", db)):
            i = tarfile.TarInfo(name)
            i.size, i.mtime, i.mode = len(b), int(now.timestamp()), 0o600
            t.addfile(i, io.BytesIO(b))
    blob = lock(buf.getvalue())
    if len(blob) > MAX:
        raise Stop("the copy is too big for Telegram")
    head = f"بکاپ رمزدار سرور، {now:%Y-%m-%d %H:%M} UTC"
    foot = "هشدارهای سایت و سابقه‌ی ربات ترید. فقط با کلید SSH خودت باز میشه."
    deliver(s, "day", blob, f"{head}\nهر روز همین پیام تازه میشه. {foot}")
    if now.timestamp() - s.get("week", 0) > 6.5 * 86400:
        deliver(s, "week", blob, f"{head}\nنسخه‌ی هفتگی. {foot}")
        s["week"] = int(now.timestamp())
    s["last"], s["bad"] = {"at": f"{now:%F %H:%M} UTC", "subs": subs, "alerts": al, "trades": tr, "size": len(blob)}, 0
    s.pop("told", None)
    keep(s)
    return s["last"]


def run():
    lk = open(DIR + "/lock", "w")
    fcntl.flock(lk, fcntl.LOCK_EX)
    try:
        x = copy()
    except Exception as e:                            # noqa: BLE001 - the reason is kept, and he hears of it once
        why = str(e) if isinstance(e, Stop) else type(e).__name__
        s = state()
        s["bad"], s["why"] = s.get("bad", 0) + 1, why
        keep(s)
        if s["bad"] >= 3 and not s.get("told"):
            try:
                if telegram("sendMessage", {"chat_id": owner(), "text": "بکاپ رمزدار سرور سه روزه تازه نشده. به Claude بگو نگاهش کنه."}).get("ok"):
                    s["told"] = 1
                    keep(s)
            except Exception:                         # noqa: BLE001
                pass
        print("[FAIL]", why)
        return 1
    print(f"[OK] copy sent {x['at']}: {x['subs']} visitors with {x['alerts']} alerts, {x['trades']} trades, {x['size'] // 1024 + 1} KB")
    return 0


def recipient():
    ks = []
    for x in open(KEYS):
        m = re.search(r"\b(ssh-ed25519|ssh-rsa) (AAAA[0-9A-Za-z+/=]+)(?: +(\S.*))?$", x.strip())
        if m and not x.lstrip().startswith("#"):
            ks.append((f"{m[1]} {m[2]}", (m[3] or "")[:40]))
    if len(ks) != 1:
        raise Stop(f"this server has {len(ks)} sign-in keys; it should have exactly one, yours. Nothing was changed")
    return ks[0]


UNIT = """# Author: Omid Dabbaghchi Mokri
[Unit]
Description=Entekhab: the daily encrypted copy of the alerts and the trade history
Wants=network-online.target
After=network-online.target
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/entekhab-copy run
UMask=0077
PrivateTmp=yes
ProtectHome=yes
NoNewPrivileges=yes
TimeoutStartSec=30min
"""
TIMER = """# Author: Omid Dabbaghchi Mokri
[Unit]
Description=Entekhab: daily encrypted copy
[Timer]
OnCalendar=*-*-* 03:40:00 UTC
Persistent=true
RandomizedDelaySec=10min
[Install]
WantedBy=timers.target
"""


def sh(*a, **k):
    return subprocess.run(a, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **k).returncode


def install():
    print(f"=== Entekhab: encrypted copy outside this server — {datetime.datetime.now(datetime.timezone.utc):%F %H:%M} UTC — {os.uname().nodename} ===", flush=True)
    for f in (SEC, PUSH + "/db.json", PUSH + "/vapid.json", DB, KEYS):
        if not os.path.exists(f):
            raise Stop("missing here: " + f[len(R):])
    line, name = recipient()
    who = telegram("getChat", {"chat_id": owner()})
    if not who.get("ok") or who["result"].get("type") != "private":
        raise Stop("the bot cannot reach your own chat; send it /start and run this again")
    if sh("age", "--version") if not sh("which", "age") else 1:
        print("[..] installing age (Ubuntu's own package)", flush=True)
        env = {**os.environ, "DEBIAN_FRONTEND": "noninteractive"}
        sh("apt-get", "update", "-q", env=env)
        if sh("apt-get", "install", "-y", "-q", "age", env=env):
            raise Stop("could not install age; nothing was changed")
    os.umask(0o077)
    os.makedirs(DIR, mode=0o700, exist_ok=True)
    with open(KEY, "w") as f:
        f.write(line + "\n")
    print(f"[OK] locked with your key {name or '(no name)'}; goes to {who['result'].get('first_name', '')[:30]}'s chat with the bot", flush=True)
    with open(sys.argv[0], "rb") as a, open(BIN + ".new", "wb") as b:
        b.write(a.read())
    os.chmod(BIN + ".new", 0o755)
    os.replace(BIN + ".new", BIN)
    if run():
        raise Stop("the first copy did not go; the daily one is not switched on")
    for n, t in (("service", UNIT), ("timer", TIMER)):
        with open(f"{UNITS}/entekhab-copy.{n}", "w") as f:
            f.write(t)
        os.chmod(f.name, 0o644)
    if sh("systemctl", "daemon-reload") or sh("systemctl", "enable", "--now", "entekhab-copy.timer"):
        raise Stop("the copy went, but the daily timer did not start")
    print("=== DONE copy: every day about 03:40 UTC ===")
    return 0


def main():
    if os.geteuid():
        raise Stop("run as root")
    c = sys.argv[1] if len(sys.argv) > 1 else "status"
    if c == "install":
        return install()
    if c == "run":
        return run()
    s = state()
    print(json.dumps({"last": s.get("last"), "failed_in_a_row": s.get("bad", 0), "why": s.get("why") if s.get("bad") else None}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Stop as e:
        print("[FAIL]", e)
        sys.exit(1)
