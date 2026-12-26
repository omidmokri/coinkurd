/* Author: Omid Dabbaghchi Mokri
   The Tools menu of /market/, item by item (owner 2026-12-26: «همه این قسمت را به بهترین شیوه ارتقا بده»).
   Usage: node tests/pro_tools.js [outdir]     ONLY=menu,portfolio … runs some parts. Each tool has its own file, tests/tools_<name>.js,
   which exports async (S, L) => { … }; this file runs them one after the other in one browser (tests/tools_lib.js). */
const fs = require('fs'), path = require('path'), L = require('./tools_lib');
const ALL = ['menu'].concat(fs.readdirSync(__dirname).map(f => (/^tools_(\w+)\.js$/.exec(f) || [])[1]).filter(n => n && n !== 'lib'));
const WORDS = (() => { const vm = require('vm'), sb = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(L.ROOT, 'assets/pro/i18n.js'), 'utf8'), sb); return sb.window.PRO.STR; })();

/* the menu itself: fifteen items, each with its own picture and name, each opening something that carries ITS name */
async function menu(S) {
  for (const lang of ['fa', 'en']) {
    const { page, ctx } = await S.open({ lang, lazy: 1 }), T = k => WORDS[lang][k];
    await page.click('#pm-xt');
    const M = await page.evaluate(() => [...document.querySelectorAll('.pm-menu .pm-mi')].map(b => ({ t: b.querySelector('span').textContent, svg: (b.querySelector('svg') || {}).innerHTML, all: b.textContent.trim() })));
    L.ok(`[${lang}] the Tools menu: every item has a name and a picture no other item has`, M.length >= 15 && new Set(M.map(x => x.t)).size === M.length && new Set(M.map(x => x.svg)).size === M.length && M.every(x => x.svg), M.map(x => x.t).join(' · '));
    await S.shot(page, 'menu_' + lang);
    const title = async name => { await S.tool(page, name); const t = await page.evaluate(() => (document.querySelector('.pm-modal .pm-mhead b') || {}).textContent || ''); await page.keyboard.press('Escape'); await page.evaluate(() => PRO.app.closeModal()); return t; };
    for (const [item, words] of [['pfShort', 'pfTitle'], ['screenerBtn', 'screenerBtn'], ['xt_deriv', 'xt_deriv'], ['xt_ratio', 'xt_ratio'], ['xt_season', 'xt_season'], ['rcTitle', 'rcTitle']]) {
      const t = await title(T(item)); L.ok(`[${lang}] «${T(item)}» opens under its own title`, t.includes(T(words)), t);
    }
    /* the heavy tools come with their first press; a file that did not come is said in words and asked for again at the next press */
    if (lang === 'en') {
      const p2 = await S.open({ lang, lazy: 1 }), n0 = await p2.page.evaluate(() => performance.getEntriesByType('resource').filter(x => /\/pro\/(w_)?(portfolio|screener|risk|deriv|season)\.js/.test(x.name)).length); let cut = true;
      await p2.page.route('**/assets/pro/season.js*', r => cut ? r.abort() : r.continue()); await S.tool(p2.page, T('xt_season')); await p2.page.waitForTimeout(300);
      const said = await p2.page.evaluate(() => [!!document.querySelector('.pm-modal'), (document.querySelector('.pm-toast') || {}).textContent || document.body.innerText.slice(-200)]); cut = false;
      await S.tool(p2.page, T('xt_season')); const t = await p2.page.evaluate(() => (document.querySelector('.pm-modal .pm-mhead b') || {}).textContent || '');
      L.ok('the heavy tools are fetched at the first press; a file that did not come is said so, and the next press brings it', n0 === 0 && !said[0] && /could not|did not|load/i.test(said[1]) && t.includes(T('xt_season')), JSON.stringify([n0, said, t])); await p2.ctx.close();
    }
    /* the switch of the automatic levels carries one tick, not two */
    await S.tool(page, 13); await page.click('#pm-xt'); const two = await page.evaluate(() => { const b = [...document.querySelectorAll('.pm-menu .pm-mi.on')].map(b => b.textContent + (getComputedStyle(b, '::after').content || '')); return b.map(t => (t.match(/✓/g) || []).length); });
    L.ok(`[${lang}] an item that is on shows one tick`, two.length === 1 && two[0] === 1, two);
    /* the arrow keys walk the menu, Escape gives the button its focus back */
    await page.keyboard.press('Escape'); await page.focus('#pm-xt'); await page.keyboard.press('Enter'); await page.waitForSelector('.pm-menu');
    const at = () => page.evaluate(() => { const a = document.activeElement; return a.closest('.pm-menu') ? [...document.querySelectorAll('.pm-menu .pm-mi')].indexOf(a) : a.id; }), K = [];
    for (const k of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'Home', 'End', 'ArrowDown', 'Escape']) { await page.keyboard.press(k); K.push(await at()); }
    L.ok(`[${lang}] the arrow keys, Home and End walk the menu, Escape goes back to the button`, JSON.stringify(K) === JSON.stringify([0, 1, 0, M.length - 1, 0, M.length - 1, 0, 'pm-xt']), K);
    await page.keyboard.press('Enter'); await page.keyboard.press('End'); await page.keyboard.press('Enter'); await page.waitForSelector('.pm-modal'); L.ok(`[${lang}] Enter opens the row the keys stand on`, !(await page.$('.pm-menu')));
    /* nothing of the site lies on an open window */
    L.ok(`[${lang}] the help button steps aside for an open window`, await page.evaluate(() => { const b = document.getElementById('ask-fab') || document.body.appendChild(Object.assign(document.createElement('button'), { id: 'ask-fab' })); const on = getComputedStyle(b).visibility; PRO.app.closeModal(); return on === 'hidden' && getComputedStyle(b).visibility === 'visible'; }));
    await ctx.close();
  }
}

(async () => {
  const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), S = await L.start();
  for (const n of ALL) if (!ONLY.length || ONLY.includes(n)) { try { await (n === 'menu' ? menu : require('./tools_' + n))(S, L); } catch (e) { L.ok(n + ': the check ran to its end', false, e.stack); } }
  await S.done();
})();
