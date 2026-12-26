"""entekhab-bot/entekhab-bot.zip: the trade bot's own folder in one file, for the «Download ZIP» button of /trade-bot/.

Until 2026-12-26 that button asked GitHub for the whole repository of the site (more than a gigabyte, minutes on a slow
line, and it often broke off) to give the reader these twenty files. Written on each build, never committed; the files that
git keeps, nothing else, so a local .env or a log can never slip into it. The same files give the same bytes.
Author: Omid Dabbaghchi Mokri
"""
import os
import re
import subprocess
import zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
TOP = "entekhab-bot"
OUT = os.path.join(ROOT, TOP, "entekhab-bot.zip")
NEVER = re.compile(r"(^|/)\.env$|\.sqlite|\.log$|(^|/)config\.local\.json$|entekhab-bot\.zip$")


def files():
    r = subprocess.run(["git", "-C", ROOT, "ls-files", "-z", TOP], capture_output=True, text=True, check=True)
    return sorted(f for f in r.stdout.split("\0") if f and not NEVER.search(f) and os.path.isfile(os.path.join(ROOT, f)))


def main():
    fs = files()
    if not any(f.endswith("/README.md") for f in fs) or f"{TOP}/LICENSE" not in fs:
        raise SystemExit("bot_zip: the bot's folder is not whole, nothing written")
    tmp = OUT + ".part"
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for f in fs:
            i = zipfile.ZipInfo(f, (2026, 1, 1, 0, 0, 0))
            i.compress_type = zipfile.ZIP_DEFLATED
            i.external_attr = (0o100755 if f.endswith(".sh") else 0o100644) << 16      # install.sh stays a program that can be run
            z.writestr(i, open(os.path.join(ROOT, f), "rb").read())
    os.replace(tmp, OUT)
    print(f"bot_zip: {len(fs)} files, {os.path.getsize(OUT) / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
