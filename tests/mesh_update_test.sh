#!/bin/bash
# Author: Omid Dabbaghchi Mokri. The site copy over the nearby network: a throwaway key signs a small copy of a test
# site (scripts/mesh_bundle.py), then the Java test passes it between simulated phones (android/MeshUpdateTest.java).
set -euo pipefail
cd "$(dirname "$0")/.."
T=$(mktemp -d)
mkdir -p "$T/site/assets" "$T/site/data" "$T/site/chat"
printf '<html><script src="/assets/ui.js?v=1"></script><link href="/assets/ui.css" rel="stylesheet">سلام</html>' > "$T/site/index.html"
printf '<html>chat</html>' > "$T/site/chat/index.html"
head -c 150000 /dev/urandom | base64 > "$T/site/assets/ui.js"
printf 'body{}' > "$T/site/assets/ui.css"
printf '{"t":"2026-12-22T21:00:00Z","p":{"BTC":1}}' > "$T/site/data/ticker.json"
PUB=$(python3 - "$T" <<'PY'
import sys, os, importlib.util
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives import serialization
T = sys.argv[1]
k = ec.generate_private_key(ec.SECP256R1())
pem = k.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
spec = importlib.util.spec_from_file_location('mb', 'scripts/mesh_bundle.py'); mb = importlib.util.module_from_spec(spec); spec.loader.exec_module(mb)
n, t = mb.build(T + '/site', T + '/web', pem)
# the app keeps the signature as raw bytes; the site serves it as base64
import base64, shutil
os.makedirs(T + '/A/f')
shutil.copy(T + '/web/m.json', T + '/A/m.json')
open(T + '/A/m.sig', 'wb').write(base64.b64decode(open(T + '/web/m.sig').read()))
for f in os.listdir(T + '/web/f'): shutil.copy(T + '/web/f/' + f, T + '/A/f/' + f)
nums = k.public_key().public_numbers()
print(nums.x.to_bytes(32, 'big').hex() + nums.y.to_bytes(32, 'big').hex())
PY
)
echo "copy: $(ls "$T/A/f" | wc -l) files"
mkdir -p "$T/cls"
javac -nowarn -d "$T/cls" android/MeshCore.java android/MeshUpdate.java android/MeshUpdateTest.java 2>&1 | grep -v "JAVA_TOOL\|^Note" || true
cp -r "$T/A" "$T/A0"                     # a clean copy for the Windows test (the Java test damages one file on purpose)
set +e
java -cp "$T/cls" net.entekhab.app.MeshUpdateTest "$PUB" "$T/A" 2>&1 | grep -v JAVA_TOOL; J=${PIPESTATUS[0]}
W=0
if command -v dotnet >/dev/null; then dotnet run --project windows/meshtest -- tests/data "$PUB" "$T/A0" 2>&1 | grep -E "FAIL|passed"; W=${PIPESTATUS[0]}; fi
set -e
rm -rf "$T"
exit $(( J || W ))
