/* Entekhab browser guard: warning page (Author: Omid Dabbaghchi Mokri) */
'use strict';
const TX = {
  fa: ['این سایت در فهرست‌های کلاهبرداری است', 'این نشانی در فهرست‌های عمومی سایت‌های فیشینگ و کلاهبرداری کریپتو آمده است. این سایت‌ها معمولاً عبارت بازیابی را می‌دزدند یا با یک امضا کیف پول را خالی می‌کنند.', 'برگرد به جای امن', 'می‌دانم، باز هم باز کن', 'منبع: MetaMask، ScamSniffer، Phishing.Database و OpenPhish. سایت‌هایی که باز می‌کنید به جایی فرستاده نمی‌شود.', 'rtl'],
  ckb: ['ئەم ماڵپەڕە لە لیستەکانی فێڵدایە', 'ئەم ناونیشانە لە لیستە گشتییەکانی ماڵپەڕی فیشینگ و فێڵی کریپتۆدا هاتووە. ئەم ماڵپەڕانە زۆرجار ڕستەی گەڕاندنەوە دەدزن یان بە واژۆیەک جزدان بەتاڵ دەکەن.', 'بگەڕێوە بۆ شوێنی سەلامەت', 'دەزانم، هەر بیکەرەوە', 'سەرچاوە: MetaMask، ScamSniffer، Phishing.Database و OpenPhish. ئەو ماڵپەڕانەی دەیانکەیتەوە بۆ هیچ شوێنێک نانێردرێن.', 'rtl'],
  ar: ['هذا الموقع مدرج في قوائم الاحتيال', 'هذا العنوان مدرج في القوائم العامة لمواقع التصيّد والاحتيال في العملات الرقمية. غالبًا ما تسرق هذه المواقع عبارة الاسترداد أو تفرغ المحفظة بتوقيع واحد.', 'عُد إلى مكان آمن', 'أعرف المخاطر، افتحه على أي حال', 'المصدر: MetaMask وScamSniffer وPhishing.Database وOpenPhish. لا تُرسَل المواقع التي تفتحها إلى أي مكان.', 'rtl'],
  en: ['This site is on scam lists', 'This address is on public lists of crypto phishing and scam sites. Such sites usually steal recovery phrases or empty a wallet with a single signature.', 'Back to safety', 'I understand, open it anyway', 'Source: MetaMask, ScamSniffer, Phishing.Database and OpenPhish. The sites you open are not sent anywhere.', 'ltr'],
};
const url = decodeURIComponent(location.hash.slice(1)); let host = ''; try { const u = new URL(url); if (!/^https?:$/.test(u.protocol)) throw 0; host = u.hostname.replace(/^www\./, ''); } catch (e) { }
/* the reader's own block list (site firewall): another title, no "open anyway" (Omid Dabbaghchi Mokri) */
const MINE = location.search === '?b';
const TB = {
  fa: ['این سایت را خودتان مسدود کرده‌اید', 'این نشانی در فهرست سایت‌های مسدود افزونهٔ انتخاب است. برای باز کردن دوباره، آن را در تنظیمات افزونه از فهرست بردارید.', 'برای این سایت فهرست خودتان، نه فهرست‌های عمومی، استفاده شده است.'],
  ckb: ['خۆت ئەم ماڵپەڕەت داخستووە', 'ئەم ناونیشانە لە لیستی ماڵپەڕە داخراوەکانی پێوەکراوی ئینتیخابدایە. بۆ کردنەوەی دووبارە، لە ڕێکخستنەکانی پێوەکراوەکەدا لە لیستەکە لایبە.', 'بۆ ئەم ماڵپەڕە لیستی خۆت بەکارهاتووە، نەک لیستە گشتییەکان.'],
  ar: ['لقد حظرتَ هذا الموقع بنفسك', 'هذا العنوان في قائمة المواقع المحظورة في إضافة انتخاب. لفتحه مجددًا، أزِله من القائمة في إعدادات الإضافة.', 'استُخدمت قائمتك أنت لهذا الموقع، لا القوائم العامة.'],
  en: ['You blocked this site', 'This address is on the Entekhab extension\'s list of blocked sites. To open it again, remove it from the list in the extension\'s settings.', 'Your own list was used for this site, not the public lists.'],
};
chrome.storage.local.get('lang').then(({ lang }) => {
  const t = TX[lang] || TX.fa, $ = id => document.getElementById(id);
  document.documentElement.lang = lang || 'fa'; document.documentElement.dir = t[5];
  $('h').textContent = t[0]; $('p').textContent = t[1]; $('back').textContent = t[2]; $('go').textContent = t[3]; $('s').textContent = t[4]; $('host').textContent = host;
  $('back').onclick = () => { history.back(); setTimeout(() => location.replace('https://entekhab.net/safety/'), 400); };
  $('go').onclick = () => { if (!host) return; chrome.runtime.sendMessage({ guard: 'allow', host }, () => location.replace(url)); };
  if (!host) $('go').hidden = true;
  if (MINE) { const b = TB[lang] || TB.fa; $('h').textContent = b[0]; $('p').textContent = b[1]; $('s').textContent = b[2]; $('go').hidden = true; }
});
