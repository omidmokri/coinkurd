/* Entekhab browser guard: warning page (Author: Omid Dabbaghchi Mokri) */
'use strict';
const TX = {
  fa: ['این سایت در فهرست‌های کلاهبرداری است', 'این نشانی در فهرست‌های عمومی سایت‌های فیشینگ و کلاهبرداری کریپتو آمده است. این سایت‌ها معمولاً عبارت بازیابی را می‌دزدند یا با یک امضا کیف پول را خالی می‌کنند.', 'برگرد به جای امن', 'می‌دانم، باز هم باز کن', 'منبع: MetaMask، ScamSniffer، Phishing.Database و OpenPhish. سایت‌هایی که باز می‌کنید به جایی فرستاده نمی‌شود.', 'rtl'],
  ckb: ['ئەم ماڵپەڕە لە لیستەکانی فێڵدایە', 'ئەم ناونیشانە لە لیستە گشتییەکانی ماڵپەڕی فیشینگ و فێڵی کریپتۆدا هاتووە. ئەم ماڵپەڕانە زۆرجار ڕستەی گەڕاندنەوە دەدزن یان بە واژۆیەک جزدان بەتاڵ دەکەن.', 'بگەڕێوە بۆ شوێنی سەلامەت', 'دەزانم، هەر بیکەرەوە', 'سەرچاوە: MetaMask، ScamSniffer، Phishing.Database و OpenPhish. ئەو ماڵپەڕانەی دەیانکەیتەوە بۆ هیچ شوێنێک نانێردرێن.', 'rtl'],
  ar: ['هذا الموقع مدرج في قوائم الاحتيال', 'هذا العنوان مدرج في القوائم العامة لمواقع التصيّد والاحتيال في العملات الرقمية. غالبًا ما تسرق هذه المواقع عبارة الاسترداد أو تفرغ المحفظة بتوقيع واحد.', 'عُد إلى مكان آمن', 'أعرف المخاطر، افتحه على أي حال', 'المصدر: MetaMask وScamSniffer وPhishing.Database وOpenPhish. لا تُرسَل المواقع التي تفتحها إلى أي مكان.', 'rtl'],
  kmr: ['Ev malper di lîsteyên xapandinê de ye', 'Ev navnîşan di lîsteyên giştî yên malperên phishing û xapandina krîptoyê de ye. Ev malper pir caran hevoka vegerandinê didizin an bi îmzeyekê berîkê vala dikin.', 'Vegere cihê ewle', 'Dizanim, dîsa jî veke', 'Çavkanî: MetaMask, ScamSniffer, Phishing.Database û OpenPhish. Malperên ku tu vedikî ji tu cihî re nayên şandin.', 'ltr'],
  en: ['This site is on scam lists', 'This address is on public lists of crypto phishing and scam sites. Such sites usually steal recovery phrases or empty a wallet with a single signature.', 'Back to safety', 'I understand, open it anyway', 'Source: MetaMask, ScamSniffer, Phishing.Database and OpenPhish. The sites you open are not sent anywhere.', 'ltr'],
};
/* the address waits in the browser's memory under a random name; it is shown as text and opened only if it is a web address */
let url = '', host = '';
const HOW = location.search;                                /* '' listed · ?l look-alike · ?m not confirmed · ?b the reader's own list */
/* the reader's own block list (site firewall): another title, no "open anyway" (Omid Dabbaghchi Mokri) */
const MINE = HOW === '?b';
const TB = {
  fa: ['این سایت را خودتان مسدود کرده‌اید', 'این نشانی در فهرست سایت‌های مسدود افزونهٔ انتخاب است. برای باز کردن دوباره، آن را در تنظیمات افزونه از فهرست بردارید.', 'برای این سایت فهرست خودتان، نه فهرست‌های عمومی، استفاده شده است.'],
  ckb: ['خۆت ئەم ماڵپەڕەت داخستووە', 'ئەم ناونیشانە لە لیستی ماڵپەڕە داخراوەکانی پێوەکراوی ئینتیخابدایە. بۆ کردنەوەی دووبارە، لە ڕێکخستنەکانی پێوەکراوەکەدا لە لیستەکە لایبە.', 'بۆ ئەم ماڵپەڕە لیستی خۆت بەکارهاتووە، نەک لیستە گشتییەکان.'],
  ar: ['لقد حظرتَ هذا الموقع بنفسك', 'هذا العنوان في قائمة المواقع المحظورة في إضافة انتخاب. لفتحه مجددًا، أزِله من القائمة في إعدادات الإضافة.', 'استُخدمت قائمتك أنت لهذا الموقع، لا القوائم العامة.'],
  kmr: ['Te ev malper bi xwe asteng kiriye', 'Ev navnîşan di lîsteya malperên astengkirî ya pêveka Entekhab de ye. Ji bo vekirina wê dîsa, wê di pêvekê de ji lîsteyê rake.', 'Ji bo vê malperê lîsteya te bi xwe hat bikaranîn, ne lîsteyên giştî.'],
  en: ['You blocked this site', 'This address is on the Entekhab extension\'s list of blocked sites. To open it again, remove it from the list in the extension\'s settings.', 'Your own list was used for this site, not the public lists.'],
};
(async () => {
  const { lang } = await chrome.storage.local.get('lang'), was = await chrome.runtime.sendMessage({ sec: 'gp', id: location.hash.slice(1) }).catch(() => null);
  try { const u = new URL(was); if (/^https?:$/.test(u.protocol)) { url = u.href; host = EKS.parse(url).host; } } catch (e) { }
  const t = TX[lang] || TX.fa, w = EKW.w(lang), $ = id => document.getElementById(id);
  document.documentElement.lang = lang || 'fa'; document.documentElement.dir = t[5];
  $('h').textContent = t[0]; $('p').textContent = t[1]; $('back').textContent = t[2]; $('go').textContent = t[3]; $('s').textContent = t[4]; $('host').textContent = host.split('.').map(EKS.puny).join('.');
  /* not "back": the page before this one can be the dangerous page itself */
  $('back').onclick = () => location.replace('https://entekhab.net/safety/');
  $('go').onclick = () => { if (host) chrome.runtime.sendMessage({ guard: 'allow', host }, () => location.replace(url)); };
  if (!host) $('go').hidden = true;
  if (HOW === '?l') {
    $('h').textContent = w('wLikeH'); $('p').textContent = w('wLikeP'); $('s').textContent = w('wLikeS'); const l = url && EKS.link(url);
    if (l) for (const y of l.why.filter(x => x.lv === 'r')) { const li = document.createElement('li'); li.textContent = w(y.k, y.v); $('why').append(li); $('why').hidden = false; }
    /* the real address comes from our own list, never from this page's address */
    if (l && l.like && l.like.to && EKS.OFFICIAL.has(l.like.to)) { $('real').hidden = false; $('real').textContent = w('wReal', l.like.to); $('real').onclick = () => location.replace('https://' + l.like.to + '/'); }
  }
  if (HOW === '?m') { $('h').textContent = w('wMayH'); $('p').textContent = w('wMayP'); }
  if (MINE) { const b = TB[lang] || TB.fa; $('h').textContent = b[0]; $('p').textContent = b[1]; $('s').textContent = b[2]; $('go').hidden = true; }
})();
