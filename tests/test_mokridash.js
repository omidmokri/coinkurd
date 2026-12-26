/* The dashboard of Kurdistani Mokri Strategy (assets/pro/mokridash.js) shows every word, figure and explanation of the
   strategy's own panel, in the four languages, and nothing it does not know is dropped. Author: Omid Dabbaghchi Mokri
   Run: node tests/test_mokridash.js */
global.window = global; const doc = { documentElement: { classList: { contains: () => false } } }; global.document = doc; global.localStorage = { getItem: () => null, setItem() { } }; global.setTimeout = () => 0;
global.PRO = { Pine: {} }; require('../assets/pro/mokri.js'); require('../assets/pro/mokridash.js');
const A = require('assert'), M = PRO.Mokri, H = PRO.MDash.html, L = '\u200e', c = (r, k, tx, tc, tt, bg, mc) => ({ r, c: k, tx, tc: tc || '#e9eef8ff', bg: bg || '#131b31ff', tt: tt || '', mc, ts: '14' });
const five = (r, a, tc, tt) => a.map((x, i) => c(r, 4 - i, ' ' + x + ' ', tc, tt && tt[i]));
const panel = { T: [{ pos: 'top_right', nc: 6, nr: 27, cells: [c(0, 0, 'KURDISTANI MOKRI', '#ffc857ff', 'طراحی: مهندس امید دباغچی مکری', 0, 4), c(1, 0, L + 'BTCUSDT  ·  1h  +  2h 4h', '#8593b0ff', '', 0, 4), c(3, 0, `▲ خرید باز ×3  ${L}+3.64%`, '#07101fff', 'x "y" <z>', '#22e3a5ff', 4), c(4, 0, `💵 ${L}57,861.65  ·  💰 TP3 ${L}39,539.53`, '#07101fff', '', '#22e3a5ff', 4), c(5, 0, `⚡ قدرت سیگنال  ${L}▰▰▱  عادی`, '#ffc857ff', '', 0, 4),
  ...five(7, ['روند', 'جا', 'RSI', 'هزینه', 'کارنامه'], '#8593b0ff'), ...five(8, [L + '▼46', L + '25%', L + '44', L + '3.6%', L + '−0.29R'], '#ff4f72ff', ['', 'حداقل: ' + L + '75%', '', 'حداکثر: ' + L + '40%', '']),
  ...five(10, ['سطح', 'مسیر', 'برخورد', 'فاصله', 'کارنامه']), ...five(11, ['✗ 1h', '▲', '×3', L + '5.53%', L + '−0.29R']), ...five(16, ['موتور', 'باز', 'معامله', 'برد', 'جمع']), ...five(17, ['شکست مکری', '—', '25', L + '32%', L + '+12.95R'], '#22e3a5ff'),
  ...five(22, ['برد', 'فاکتور', 'میانگین', 'افت', 'معامله']), ...five(23, [L + '57%', L + '1.40', L + '+0.23R', L + '10.0%', '109']), c(24, 0, `ریسک بعدی ${L}0.88%`, '#ffc857ff', '', 0, 2), c(24, 3, `سود ${L}+13.01%`, '#22e3a5ff', '', 0, 4), c(25, 0, 'آخرین‌ها  🟢🔴🔴🟢🟡', '#8593b0ff', '', 0, 4), c(28, 0, 'ZZ 9,876', '#e9eef8ff', 'later', 0, 4)] },
  { pos: 'bottom_left', nc: 2, nr: 5, cells: [c(0, 0, '🔔 هشدارها', '#ffc857ff', '', 0, 1), c(1, 0, '2026-11-30', '#8593b0ff'), c(1, 1, `💰 خروج ${L}+0.19R`, '#22e3a5ff')] }] };
const un = s => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
['fa', 'ckb', 'kmr', 'en'].forEach(l => {
  const sc = M.view(panel, { in_0: M.OPT[l] }), h = H(sc), tx = un(h.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]*>/g, '\u0001')).replace(/\u0001/g, ''), tips = [...h.matchAll(/data-tip="([^"]*)"/g)].map(m => un(m[1]));
  sc.T.forEach(t => t.cells.forEach(q => { q.tx.replace(/[\u200e]/g, '').split(/\s+/).forEach(w => { w = w.replace(/💵|💰|🔔|⚡|▲|▼|🟢|🔴|🟡|▰|▱|·/gu, ''); A(tx.includes(w), l + ': ' + w); }); if (q.tt) A(tips.includes(q.tt.trim()), l + ' tip ' + q.tt); }));
  A.strictEqual((h.match(/class="on"/g) || []).length, 14); A.strictEqual((h.match(/<i class="(up|dn|au)"><\/i>/g) || []).length, 5); A(!/<z>/.test(h)); A(/mk-hero up open/.test(h)); A(H(sc, 1).includes('+13.01%'));
});
console.log('mokri dashboard: ok');
