// Author: Omid Dabbaghchi Mokri
// The post window of the home page (/#p<id>): it opens from the post's own small page, not from the 15 MB archive file,
// and when the text cannot be had it says so and links that page instead of staying on the hourglass.
// Run: node tests/test_home_post.mjs   (needs jsdom; JSDOM_DIR=folder that has it in node_modules)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { JSDOM, VirtualConsole } = createRequire(process.env.JSDOM_DIR ? process.env.JSDOM_DIR + '/' : import.meta.url)('jsdom');
const INDEX = fs.readFileSync(process.env.INDEX || path.join(ROOT, 'index.html'), 'utf8');
const POSTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/posts.json'), 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* the body scripts/build_pages.py writes: build_post, build_post_lang and rich() */
const rich = t => esc(t).replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" rel="noopener">$1</a>').replace(/(^|[\s(])(https?:\/\/[^\s<]+)/g, '$1<a href="$2">$2</a>').replace(/\n/g, '<br>');
const page = (p, l) => { const t = l === 'fa' ? p : p.tr && p.tr[l]; if (!t || !t.text) return null;
  return `<!DOCTYPE html><html><body><main><div class="meta"><time datetime="${p.date}">x</time></div><h1>${esc(t.title)}</h1><div class="txt">${rich(t.text)}</div>`
    + (l === 'fa' && p.footer && p.footer.length ? '<div class="social">' + p.footer.map(f => `<a href="${esc(f.url)}">👾 ${esc(f.label)}</a>`).join('') + '</div>' : '')
    + `<p class="note"><a href="${p.url}">tg</a></p></main></body></html>`; };
const long = POSTS.filter(p => (p.text || '').length > 900 && p.tr && p.tr.ckb && (p.tr.ckb.text || '').length > 900);
const OLD = long[long.length - 1], short = POSTS.find(p => (p.text || '').length < 200 && (p.text || '').length > 40 && p.q !== 'low');
let bad = 0;
const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; };
const norm = s => String(s || '').replace(/\s+/g, ' ').trim();
const wait = ms => new Promise(r => setTimeout(r, ms));

function open(id, { lang = 'fa', pages = 'ok', full = 'ok', lite = 'ok' } = {}) {
  const asked = [];
  const never = opt => new Promise((_, no) => { if (opt && opt.signal) opt.signal.addEventListener('abort', () => no(new Error('aborted'))); });
  const vc = new VirtualConsole();
  const d = new JSDOM(INDEX, { url: 'https://entekhab.net/#p' + id, runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
    w.localStorage.setItem('ck_lang', lang);
    w.fetch = async (u, opt) => {
      const p = new URL(String(u.url || u), 'https://entekhab.net/').pathname; asked.push(p);
      const m = p.match(/^\/(?:(krd|en)\/)?p\/(\d+)\/$/);
      const mode = m ? pages : p === '/data/posts.json' ? full : p === '/data/posts_lite.json' ? lite : 'ok';
      if (mode === 'never') return never(opt);
      if (mode === 'offline') throw new TypeError('Failed to fetch');
      let t = null;
      if (m) { const q = POSTS.find(x => x.id === +m[2]); t = q && page(q, m[1] === 'krd' ? 'ckb' : m[1] || 'fa'); }
      else { const f = path.join(ROOT, p.slice(1)); if (fs.existsSync(f) && fs.statSync(f).isFile()) t = fs.readFileSync(f, 'utf8'); }
      if (t === null) return { ok: false, status: 404, json: async () => { throw new Error('404'); }, text: async () => '' };
      return { ok: true, status: 200, json: async () => JSON.parse(t), text: async () => t };
    };
    w.matchMedia = () => ({ matches: false, addEventListener() { }, addListener() { } });
    w.IntersectionObserver = w.ResizeObserver = class { observe() { } unobserve() { } disconnect() { } };
    w.scrollTo = () => { }; w.HTMLCanvasElement.prototype.getContext = () => null; w.HTMLCanvasElement.prototype.toDataURL = () => '';
    if (process.env.FAST) { const st = w.setTimeout; w.setTimeout = (f, ms, ...a) => st(f, ms >= 15000 && ms <= 20000 ? 900 : ms, ...a); }
  } });
  return { asked, w: d.window, sheet: () => d.window.document.querySelector('#sheet'), open: () => d.window.document.querySelector('#modal').classList.contains('open'), close: () => d.window.close() };
}
process.on('unhandledRejection', () => { });
/* the hourglass, as text or as the picture emojify() makes of it */
const waits = t => /⏳/.test(t.sheet().textContent) || !!t.sheet().querySelector('img[alt="⏳"]') || !!t.sheet().querySelector('#pmore .count:not([role])');

for (const [lang, text, dir] of [['fa', OLD.text, '/p/'], ['ckb', OLD.tr.ckb.text, '/krd/p/'], ['en', OLD.tr.en && OLD.tr.en.text, '/en/p/']]) {
  if (!text) continue;
  const t = open(OLD.id, { lang }); await wait(4500);
  const s = norm(t.sheet().querySelector('.txt') && t.sheet().querySelector('.txt').textContent);
  const end = norm(text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')).replace(/[^\p{L}\p{N}]/gu, '').slice(-40);
  ok(`${lang}: an old post opens whole`, t.open() && s.replace(/[^\p{L}\p{N}]/gu, '').endsWith(end), [end, s.slice(-80)]);
  const start = norm(text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')).replace(/[^\p{L}\p{N}]/gu, '').slice(0, 40);
  ok(`${lang}: with its first line`, s.replace(/[^\p{L}\p{N}]/gu, '').startsWith(start), [start, s.slice(0, 80)]);
  ok(`${lang}: from its own page, not the 15 MB file`, t.asked.includes(dir + OLD.id + '/') && !t.asked.includes('/data/posts.json'), t.asked);
  ok(`${lang}: no hourglass left`, !waits(t));
  t.close();
}
{ const t = open(OLD.id, { lite: 'never' }); await wait(5500);
  ok('it opens while the list of old posts is still on its way', (t.sheet().querySelector('.txt') || { textContent: '' }).textContent.length > 500 && !waits(t), norm(t.sheet().textContent).slice(0, 120)); t.close(); }
{ const t = open(OLD.id, { pages: 'offline' }); await wait(5000);
  ok('without internet it comes from the saved archive', (t.sheet().querySelector('.txt') || { textContent: '' }).textContent.length > 500, norm(t.sheet().textContent).slice(0, 120)); t.close(); }
{ const t = open(OLD.id, { pages: 'offline', full: 'offline' }); await wait(4000);
  const a = t.sheet().querySelector('a.btn.p');
  ok('nothing to be had: it says so and links the page', !waits(t) && a && a.getAttribute('href') === `/p/${OLD.id}/` && !!t.sheet().querySelector('#pagain'), norm(t.sheet().textContent)); t.close(); }
{ process.env.FAST = '1'; const t = open(OLD.id, { pages: 'never', full: 'never' }); await wait(5500); delete process.env.FAST;
  ok('a connection that never answers ends in the same message', !waits(t) && !!t.sheet().querySelector('#pagain'), norm(t.sheet().textContent)); t.close(); }
{ const t = open(OLD.id, { pages: 'never', full: 'never' }); await wait(2500); const el = t.sheet().querySelector(`a[href="/p/${OLD.id}/"]`);
  ok('while waiting, the link of the page is there', waits(t) && !!el, norm(t.sheet().textContent));
  t.sheet().querySelector('#close').click(); ok('closing it works while waiting', !t.open()); t.close(); }
if (short) { const t = open(short.id); await wait(4500); ok('a short post opens', norm((t.sheet().querySelector('.txt') || {}).textContent).length > 5 && !waits(t), norm(t.sheet().textContent).slice(0, 120)); t.close(); }
console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
