// Author: Omid Dabbaghchi Mokri
/* The comments and the blanks that keep this repository readable are not downloaded by the visitors.

   On the finished site, just before it is packed, every script and style sheet of our own is written again without them: the same
   names, the same words, the same code, nothing renamed or reordered. Measured 2026-12-26 on the shared files of a page: 32 KB less of
   script and 8 KB less of the style sheets that the first picture waits for (compressed sizes, on each of 14,800 pages).

     node scripts/squeeze_assets.mjs [site root]        esbuild comes from scripts/squeeze/ (npm ci --ignore-scripts)

   Left exactly as they are: other people's libraries, files that are already packed or protected, the service workers, and every
   file a page asks for by its fingerprint (integrity="…"), which would refuse a changed file. A file that cannot be read, or that
   would not become smaller, stays as it is too. The author's line stays on top of the files that carry it. */
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NOT = new Set(['.git', '.github', 'node_modules', 'scripts', 'tests', 'server', 'cloudflare', 'android', 'windows', 'chrome-extension', 'data', 'downloads', 'content', 'vendor', 'arcade', 'fonts', 'lite', 'p', 'tts', 'i18n']);
/* the pages with a policy of their own ask for these by fingerprint, some of them from a script (assets/chat/chat.js) */
const SEALED = /^\/assets\/(?:chat|dex|swap|time)\//;
const BY = 'Author: Omid Dabbaghchi Mokri';

/* style sheets: the comments and the indentation, read letter by letter so that a string or an address keeps what it holds */
export function css(s) {
  let o = '', i = 0; const n = s.length;
  while (i < n) {
    const c = s[i];
    if (c === '"' || c === "'") { let j = i + 1; while (j < n && s[j] !== c) j += s[j] === '\\' ? 2 : 1; o += s.slice(i, j + 1); i = j + 1; continue; }
    if ((c === 'u' || c === 'U') && /^url\(\s*[^"'\s)]/i.test(s.slice(i, i + 12))) { let j = s.indexOf(')', i); if (j < 0) j = n; o += s.slice(i, j + 1); i = j + 1; continue; }
    if (c === '/' && s[i + 1] === '*') {
      let j = s.indexOf('*/', i + 2); j = j < 0 ? n : j + 2; const a = o[o.length - 1] || '\n', b = s[j] || '\n';
      if (!/[\s{};,]/.test(a) && !/[\s{};,]/.test(b)) o += '/**/';      /* it holds two words apart: an empty one does the same */
      i = j; continue;
    }
    if (c === '\n' || c === '\r') { while (i < n && /\s/.test(s[i])) i++; while (/[ \t]$/.test(o)) o = o.slice(0, -1); if (o && !/[{};,]$/.test(o)) o += '\n'; continue; }
    o += c; i++;
  }
  return o.trim() + '\n';
}

export function list(root) {
  const sealed = new Set(), out = [];
  const pages = (d, depth) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) { if (depth < 1 && !NOT.has(f.name) && f.name !== 'assets') pages(p, depth + 1); } else if (f.name.endsWith('.html')) { const t = fs.readFileSync(p, 'utf8'); if (/sha(?:256|384|512)-/.test(t)) for (const m of t.matchAll(/(\/assets\/[\w./-]+\.(?:js|css))[^<>{}]{0,160}?sha(?:256|384|512)-|sha(?:256|384|512)-[^<>{}]{0,160}?(\/assets\/[\w./-]+\.(?:js|css))/g)) sealed.add(m[1] || m[2]); } } };
  pages(root, 0);
  const walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name), web = '/' + path.relative(root, p).split(path.sep).join('/'); if (f.isDirectory()) { if (!NOT.has(f.name) && !f.name.startsWith('.')) walk(p); } else if (/\.(js|css)$/.test(f.name) && !/\.min\.|^sw\b|^service-worker/.test(f.name) && !SEALED.test(web) && !sealed.has(web)) out.push(p); } };
  walk(root); return out;
}

export function squeeze(text, kind, esbuild) {
  if (/_0x[0-9a-f]{4,}/.test(text)) return text;                            /* protected (scripts/protect…): not touched */
  const own = text.slice(0, 2500).includes('Omid Dabbaghchi Mokri');
  const o = kind === 'css' ? css(text) : esbuild.transformSync(text, { loader: 'js', minifyWhitespace: true, legalComments: 'none', charset: 'utf8', target: 'esnext', logLevel: 'silent' }).code;
  const r = (own ? '/* ' + BY + ' */\n' : '') + o;
  return Buffer.byteLength(r) < Buffer.byteLength(text) ? r : text;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(process.argv[2] || '.'), esbuild = createRequire(path.join(HERE, 'squeeze', 'package.json'))('esbuild');
  let n = 0, a = 0, b = 0; const bad = [];
  for (const p of list(root)) {
    const t = fs.readFileSync(p, 'utf8'); let r;
    try { r = squeeze(t, p.endsWith('.css') ? 'css' : 'js', esbuild); } catch (e) { bad.push(path.relative(root, p) + ': ' + String(e.message).split('\n')[1]); continue; }
    if (r !== t) { fs.writeFileSync(p, r); n++; a += Buffer.byteLength(t); b += Buffer.byteLength(r); }
  }
  console.log(`squeeze: ${n} files, ${Math.round(a / 1024)} KB -> ${Math.round(b / 1024)} KB` + (bad.length ? `; ${bad.length} left as they are: ${bad.slice(0, 5).join(' | ')}` : ''));
}
