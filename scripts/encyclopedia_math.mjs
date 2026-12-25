// Author: Omid Dabbaghchi Mokri
/* The formulas of the encyclopedia's term pages (encyclopedia/t/<lang>/<term>.html), drawn into the page itself.

   Until 2026-12-25 every term page fetched KaTeX (stylesheet, 270 KB of script, fonts) from cdnjs.cloudflare.com and drew
   its formula in the reader's browser: with that host slow or closed, as it often is from Iran, the reader saw raw TeX, and
   the pages without a formula paid for it too. Now the formula is in the page, for the eye and for a screen reader
   (MathML), it needs no script, and the stylesheet and fonts come from this site (assets/vendor/katex, KaTeX 0.19.2,
   MIT licence) on the pages that have a formula only.

   Run after adding or changing a term page:  node scripts/encyclopedia_math.mjs [--check]
   --check changes nothing and fails when a page is not up to date (tests/test_encyclopedia.py). */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const katex = createRequire(import.meta.url)(path.join(ROOT, 'assets/vendor/katex/katex.min.js'));
const V = katex.version, CHECK = process.argv.includes('--check');
const CSS = `<link rel="stylesheet" href="/assets/vendor/katex/katex.min.css?v=${V}">`;
const un = s => s.replace(/&(lt|gt|quot|amp|#x27|#39);/g, (_, k) => ({ lt: '<', gt: '>', quot: '"', amp: '&', '#x27': "'", '#39': "'" })[k]);

/* the element's own end: KaTeX's output nests the same tags, so a page already drawn is matched by counting them */
function draw(doc) {
  const open = /<(div|span|p)\b([^<>]*?)\sdata-tex="([^"]*)"([^<>]*)>/g;
  let out = '', at = 0, n = 0, m;
  while ((m = open.exec(doc))) {
    const tag = m[1], re = new RegExp(`<(/?)${tag}\\b[^<>]*>`, 'g'); re.lastIndex = open.lastIndex; let depth = 1, e;
    while (depth && (e = re.exec(doc))) depth += e[1] ? -1 : 1;
    if (depth) throw new Error('no end for a formula');
    const tex = un(m[3]), display = /\sdata-display\b/.test(m[2] + m[4]);
    const html = katex.renderToString(tex, { displayMode: display, throwOnError: true, strict: false });
    out += doc.slice(at, open.lastIndex) + html + `</${tag}>`; at = re.lastIndex; open.lastIndex = at; n++;
  }
  return [out + doc.slice(at), n];
}

/* the table of symbols under a formula held raw TeX («r^{\\log}_t», «\\sigma_S») on 693 pages: a symbol is drawn too, a word (COGS, Tenkan-sen) stays a word */
const SYM = /[\\_^{}]|^[A-Za-z]'?(\([A-Za-z]\))?(\s*[-+,]\s*[A-Za-z]'?(\([A-Za-z]\))?)*$/;
const symbols = doc => doc.replace(/<tr><td class="mono">([^<>"]*)<\/td>/g, (all, x) => SYM.test(un(x)) ? `<tr><td><span dir="ltr" data-tex="${x}"></span></td>` : all);

let changed = 0, pages = 0, formulas = 0;
for (const lang of ['en', 'fa', 'krd']) {
  const dir = path.join(ROOT, 'encyclopedia/t', lang);
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.html')).sort()) {
    const p = path.join(dir, f), old = fs.readFileSync(p, 'utf8');
    let [doc, n] = draw(symbols(old));
    doc = doc.replace(/<link rel="stylesheet" href="[^"]*katex[^"]*"[^<>]*>\n?/gi, '')
      .replace(/<script src="[^"]*katex[^"]*"[^<>]*><\/script>\n?/gi, '')
      .replace(/<script>document\.querySelectorAll\('\[data-tex\]'\)[\s\S]*?<\/script>\n?/g, '');
    if (n) doc = doc.replace(/(<link rel="stylesheet" href="[^"]*app\.css[^"]*">)/, CSS + '\n$1');
    pages++; formulas += n;
    if (doc !== old) { changed++; if (!CHECK) fs.writeFileSync(p, doc); }
  }
}
console.log(`encyclopedia_math: ${formulas} formulas on ${pages} pages, ${changed} pages ${CHECK ? 'out of date' : 'written'} (KaTeX ${V})`);
if (CHECK && changed) process.exit(1);
