#!/usr/bin/env python3
"""Author: Omid Dabbaghchi Mokri. Cuts the nearby-network bridge out of assets/chat/chat.js into
tests/mesh-emu/bridge.js, so the Bluetooth tests (Android emulators, Windows) run the very code the chat runs."""
import os, re
root = os.path.join(os.path.dirname(__file__), '..', '..')
s = open(os.path.join(root, 'assets/chat/chat.js'), encoding='utf-8').read()
i = s.index('  (function (w) {\n    if (w.ekMesh) { return; }')
j = s.index('  })(win);\n', i) + len('  })(win);\n')
open(os.path.join(os.path.dirname(__file__), 'bridge.js'), 'w', encoding='utf-8').write(
    '/* cut from assets/chat/chat.js by tests/mesh-emu/mkbridge.py */\n' + s[i:j].replace('})(win);', '})(window);'))
print('bridge.js written')
