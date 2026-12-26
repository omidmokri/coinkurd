// Author: Omid Dabbaghchi Mokri
/* scripts/squeeze_assets.mjs drops the comments and the blanks of the published scripts and style sheets, and nothing else.
   Run: (cd scripts/squeeze && npm ci --ignore-scripts) && node tests/test_squeeze.mjs        without esbuild only the style sheets are tested */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
import { css, squeeze, list } from '../scripts/squeeze_assets.mjs';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))); let bad = 0; const ok = (n, c, x) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) bad++; };

const S = (a, b, n) => { const r = css(a).trim(); ok('style: ' + n, r === b, r); };
S('/* x */\na{\n  color:red; /* why */\n  margin:0 auto;\n}\n\n\nb{top:1px}', 'a{color:red;margin:0 auto;}b{top:1px}', 'comments, blank lines and indentation go');
S('.a::before{content:"/* not a comment */ \\" x"}', '.a::before{content:"/* not a comment */ \\" x"}', 'a string keeps what looks like a comment');
S(".a{background:url(data:image/svg+xml,/*x*/abc)}", ".a{background:url(data:image/svg+xml,/*x*/abc)}", 'an address keeps it too');
S('.a\n.b{x:y}', '.a\n.b{x:y}', 'a descendant on the next line stays a descendant');
S('.a/* c */.b{margin:1px/**/2px}', '.a/**/.b{margin:1px/**/2px}', 'a comment that holds two words apart still does');
S('a{width:calc(1px +\n   2px)}', 'a{width:calc(1px +\n2px)}', 'the blanks of a sum stay');
S('@media (min-width:1px)\n  and (max-width:9px){a{b:c}}', '@media (min-width:1px)\nand (max-width:9px){a{b:c}}', 'a query over two lines');
S('a{grid-template-areas:"a b"\n   "c d"}', 'a{grid-template-areas:"a b"\n"c d"}', 'strings over two lines');

let es = null; try { es = createRequire(path.join(ROOT, 'scripts', 'squeeze', 'package.json'))('esbuild'); } catch (e) { try { es = createRequire(process.env.ESB || '/tmp/esb/')('esbuild'); } catch (e2) { } }
if (!es) console.log('skip  scripts: esbuild is not installed here');
else {
  const src = "/* Author: Omid Dabbaghchi Mokri */\n'use strict';\n/* a long note\n   over lines */\nvar re = /\\/\\*[^/]*\\*\\//g, u = 'https://x.y/z', m = '\\u200e';   // the mark\nvar t = `a /* stays */\n   ${1 + 1 /* goes */} b`;\nfunction strict() { return this === undefined; }\nout = [re.source, u, m.charCodeAt(0), t, strict(), 'سلام \\u200c دنیا', -1 - -2, 1 + +'2'];\n";
  const run = c => { const x = { out: null }; vm.runInNewContext(c, x); return JSON.stringify(x.out); }, r = squeeze(src, 'js', es);
  ok('script: does what it did', run(src) === run(r), [run(src), run(r)]); ok('script: smaller, the notes are gone', r.length < src.length && !/long note|the mark/.test(r), r); ok('script: the author stays on top', r.startsWith('/* Author: Omid Dabbaghchi Mokri */'), r.slice(0, 60)); ok('script: Persian stays Persian', r.includes('سلام'), r);
  ok('script: a protected file is not touched', squeeze('/* x */ var _0x1a2b3c = 1;', 'js', es) === '/* x */ var _0x1a2b3c = 1;');
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'sq-')), w = (f, t) => { fs.mkdirSync(path.dirname(path.join(D, f)), { recursive: true }); fs.writeFileSync(path.join(D, f), t); };
  w('chat/index.html', '<script src="/assets/chat/chat.js?v=1" integrity="sha384-x" defer></script><link rel="stylesheet" href="/assets/chat/chat.css?v=1" integrity="sha384-y">'); w('new/index.html', '<script type="application/json">{"a":[{"u":"/assets/new/late.js?v=2","i":"sha384-z"}]}</script><script integrity="sha256-q" src="/assets/new/early.js"></script>'); for (const f of ['assets/chat/chat.js', 'assets/chat/chat.css', 'assets/vendor/a.js', 'assets/b.min.js', 'sw.js', 'scripts/x.js', 'assets/a.js', 'assets/a.css', 'me/mine.js', 'data/d.js', 'assets/new/late.js', 'assets/new/early.js']) w(f, '/* note */\n' + (f.endsWith('css') ? 'a { b : c }' : 'var  x  =  1;'));
  ok('the files it may touch', list(D).map(p => path.relative(D, p)).sort().join() === 'assets/a.css,assets/a.js,me/mine.js', list(D).map(p => path.relative(D, p)));
  fs.rmSync(D, { recursive: true });
}
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
