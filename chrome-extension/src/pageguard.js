/* Entekhab browser extension: the guard inside pages. Author: Omid Dabbaghchi Mokri.
   Runs only after the reader turned on "Protection inside pages". It looks at three things and stays silent otherwise:
     1. an address is copied, and the page put another one on the clipboard; or a pasted address is not the copied one
     2. a page asks for a recovery phrase or a private key
     3. a recovery phrase is pasted or typed into a page
   Text of a page never leaves it: only a wallet address that was copied or pasted goes to the extension's own memory, for
   three minutes. The notice is drawn in a closed shadow root with text only, and only events the reader made are heeded. */
'use strict';
(() => {
  if (self.__ekPage || !document.documentElement || !/^(text\/html|application\/xhtml\+xml)$/.test(document.contentType)) return; self.__ekPage = true;
  const K = self.EKS, TX = {
    /* fa, ckb, kmr, ar, en */
    brand: ['هشدار امنیتی انتخاب', 'ئاگاداریی ئاسایشی ئینتیخاب', 'Hişyariya ewlehiyê ya Entekhab', 'تحذير أمني من انتخاب', 'Entekhab security warning'],
    swap: ['این صفحه نشانی کیف پولی را که کپی کردید عوض کرد. آن را نچسبانید.', 'ئەم پەڕەیە ناونیشانی ئەو جزدانەی کۆپیت کرد گۆڕی. مەیلکێنە.', 'Vê rûpelê navnîşana berîka ku te kopî kir guhert. Wê nexe.', 'غيّرت هذه الصفحة عنوان المحفظة الذي نسخته. لا تلصقه.', 'This page changed the wallet address you copied. Do not paste it.'],
    twin: ['این نشانی فقط اول و آخرش شبیه نشانی‌ای است که کپی کردید. پول نفرستید؛ به احتمال زیاد عوض شده است.', 'ئەم ناونیشانە تەنها سەرەتا و کۆتایی لەو ناونیشانە دەچێت کە کۆپیت کرد. پارە مەنێرە؛ بە ئەگەری زۆر گۆڕدراوە.', 'Ev navnîşan tenê bi serî û dawiya xwe dişibe ya ku te kopî kir. Pere neşîne; bi îhtimaleke mezin hatiye guhertin.', 'هذا العنوان يشبه ما نسخته في بدايته ونهايته فقط. لا ترسل المال؛ الأرجح أنه استُبدل.', 'This address only looks like the one you copied at its two ends. Do not send money; it has most likely been swapped.'],
    other: ['این نشانی با آخرین نشانی‌ای که در مرورگر کپی کردید فرق دارد. اگر خودتان نشانی دیگری کپی نکرده‌اید، پول نفرستید.', 'ئەم ناونیشانە لەگەڵ دوایین ناونیشانێک کە لە وێبگەڕدا کۆپیت کرد جیاوازە. ئەگەر خۆت ناونیشانێکی ترت کۆپی نەکردووە، پارە مەنێرە.', 'Ev navnîşan ne ya dawî ye ku te di gerokê de kopî kir. Heke te bi xwe yeke din kopî nekiribe, pere neşîne.', 'يختلف هذا العنوان عن آخر عنوان نسخته في المتصفح. إن لم تنسخ غيره بنفسك فلا ترسل المال.', 'This is not the address you last copied in the browser. If you did not copy another one yourself, do not send money.'],
    ask: ['این صفحه عبارت بازیابی یا کلید خصوصی می‌خواهد. هیچ سایت، صرافی یا پشتیبانی درستی آن را نمی‌خواهد؛ هر کس آن را داشته باشد همه‌ی دارایی کیف پول را می‌برد.', 'ئەم پەڕەیە ڕستەی گەڕاندنەوە یان کلیلی تایبەت داوا دەکات. هیچ ماڵپەڕ، ئاڵوگۆڕکار یان پشتگیرییەکی دروست داوای ناکات؛ هەر کەسێک هەیبێت هەموو سامانی جزدانەکە دەبات.', 'Ev rûpel hevoka vegerandinê an kilîla taybet dixwaze. Tu malper, borse an piştgiriya rast wê naxwaze; kî wê hebe, hemû samanê berîkê dibe.', 'تطلب هذه الصفحة عبارة الاسترداد أو المفتاح الخاص. لا يطلبها أي موقع أو منصة أو دعم سليم؛ من يملكها يأخذ كل ما في المحفظة.', 'This page asks for a recovery phrase or private key. No honest site, exchange or support team does; whoever has it takes everything in the wallet.'],
    seed: ['داشتید عبارت بازیابی کیف پول را در یک سایت می‌چسباندید؛ جلویش را گرفتیم. اگر کاملاً مطمئنید، یک بار دیگر بچسبانید.', 'خەریک بوویت ڕستەی گەڕاندنەوەی جزدانت لە ماڵپەڕێک بلکێنیت؛ ڕێگەمان لێ گرت. ئەگەر بە تەواوی دڵنیایت، جارێکی تر بیلکێنە.', 'Tu hevoka vegerandinê ya berîkê dixist malperekê; me rê lê girt. Heke tu bi tevahî piştrast î, careke din bixe.', 'كنت على وشك لصق عبارة استرداد المحفظة في موقع، فأوقفنا ذلك. إن كنت متأكدًا تمامًا فالصقها مرة أخرى.', 'You were about to paste a wallet’s recovery phrase into a website, so we stopped it. If you are completely sure, paste it once more.'],
    typed: ['چیزی که می‌نویسید شبیه عبارت بازیابی کیف پول است. ادامه ندهید و آن را پاک کنید.', 'ئەوەی دەینووسیت لە ڕستەی گەڕاندنەوەی جزدان دەچێت. بەردەوام مەبە و بیسڕەوە.', 'Tiştê ku tu dinivîsî dişibe hevoka vegerandinê ya berîkê. Berdewam neke û jê bibe.', 'ما تكتبه يشبه عبارة استرداد محفظة. توقّف وامسحه.', 'What you are typing looks like a wallet’s recovery phrase. Stop, and delete it.'],
    ok: ['فهمیدم', 'تێگەیشتم', 'Min fêm kir', 'فهمت', 'Got it'], you: ['کپی‌شده', 'کۆپیکراو', 'Kopîkirî', 'المنسوخ', 'Copied'], now: ['چسبانده‌شده', 'لکێنراو', 'Xistî', 'الملصوق', 'Pasted']
  };
  let LI = 0; const say = m => { try { const p = chrome.runtime.sendMessage(m); return p && p.catch ? p.catch(() => null) : Promise.resolve(null); } catch (e) { return Promise.resolve(null); } };
  const t = k => TX[k][LI], began = say({ sec: 'hello' }).then(l => { const i = ['fa', 'ckb', 'kmr', 'ar', 'en'].indexOf(l); if (i >= 0) LI = i; });

  /* ---------- the notice */
  let box = null, off = 0; const el = (n, css, txt) => { const e = document.createElement(n); e.style.cssText = css; if (txt) e.textContent = txt; return e; };
  async function warn(k, lines) {
    await began; if (box) box.remove(); clearTimeout(off);
    const red = k !== 'other', col = red ? '#ff6b66' : '#f7b34a', kind = k === 'typed' ? 'seed' : k; box = document.createElement('div');
    box.style.cssText = 'all:initial!important;position:fixed!important;inset:14px 0 auto 0!important;margin:0 auto!important;width:min(460px,calc(100vw - 24px))!important;z-index:2147483647!important;display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;transform:none!important';
    const root = box.attachShadow({ mode: 'closed' }), c = el('div', `all:initial;display:block;box-sizing:border-box;direction:${LI === 4 || LI === 2 ? 'ltr' : 'rtl'};font:14px/1.9 Vazirmatn,"Segoe UI",Tahoma,system-ui,sans-serif;color:#f4f4f2;background:#17120f;border:1px solid ${col};border-radius:16px;padding:14px 16px;box-shadow:0 18px 50px rgba(0,0,0,.55)`);
    c.setAttribute('role', 'alert'); c.append(el('b', `display:block;color:${col};font-size:13px;margin-bottom:4px`, t('brand')), el('span', 'display:block', t(k)));
    for (const [h, v] of lines || []) { const r = el('div', 'display:block;margin-top:6px;font-size:12px;color:#b9b7b0', t(h) + ': '); r.append(el('bdi', 'direction:ltr;unicode-bidi:isolate;font-family:ui-monospace,Consolas,monospace;color:#f4f4f2;word-break:break-all', v)); c.append(r); }
    const b = el('button', 'all:initial;display:inline-block;margin-top:10px;background:#f7931a;color:#111;font:700 13px/1 Vazirmatn,"Segoe UI",Tahoma,sans-serif;border-radius:10px;padding:10px 18px;cursor:pointer', t('ok')), gone = box;
    b.addEventListener('click', e => { if (e.isTrusted) gone.remove(); }); c.append(b); root.append(c); document.documentElement.append(box); off = setTimeout(() => gone.remove(), 60000);
    say({ sec: 'warned', k: kind });
  }

  /* ---------- 1. addresses */
  const picked = () => { const a = document.activeElement; try { if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.type !== 'password' && a.selectionStart !== a.selectionEnd) return a.value.slice(a.selectionStart, a.selectionEnd); } catch (e) { } return String(document.getSelection() || ''); };
  let mine = '', mineAt = 0;
  function copied(e) {
    if (!e.isTrusted) return; const sel = picked().trim(); let put = ''; try { put = e.defaultPrevented ? String(e.clipboardData.getData('text/plain') || '').trim() : ''; } catch (x) { }
    if (K.kind(sel) && put && K.kind(put) && !K.same(sel, put)) { mine = sel; mineAt = Date.now(); say({ sec: 'copy', a: sel }); warn('swap'); return; }
    const a = K.kind(sel) ? sel : K.kind(put) ? put : ''; mine = a; mineAt = Date.now(); say({ sec: 'copy', a });
  }
  /* the page may change what goes to the clipboard: we look last. Each time a copy begins, our listener is put at the end of
     the line again; if the page stops the event before it reaches us, what was remembered is forgotten */
  for (const k of ['copy', 'cut']) addEventListener(k, e => {
    if (!e.isTrusted) return; let came = false; const last = x => { came = true; copied(x); }; addEventListener(k, last, false);
    setTimeout(() => { removeEventListener(k, last, false); if (!came) { mine = ''; say({ sec: 'copy', a: '' }); } }, 0);
  }, true);
  /* a "copy" button writes the clipboard without a copy event: what was remembered is no longer what is on the clipboard */
  addEventListener('click', e => {
    if (!e.isTrusted) return; let n = e.composedPath()[0], s = ''; for (let i = 0; n && n.nodeType === 1 && i < 4; i++, n = n.parentElement) s += ' ' + [n.id, n.getAttribute('class'), n.getAttribute('aria-label'), n.getAttribute('title'), n.getAttribute('data-clipboard-text') ? 'copy' : '', (n.textContent || '').length < 60 ? n.textContent : ''].join(' ');
    if (/cop(y|i)|clip|کپی|رونوشت|کۆپی|لەبەر|نسخ|kop[iî]/i.test(s)) { mine = ''; say({ sec: 'copy', a: '' }); }
  }, true);

  /* ---------- 2 and 3. recovery phrases */
  let SET = null; const word = w => (SET || (SET = new Set(self.EK_BIP.split(' ')))).has(w), LEN = new Set([12, 15, 18, 21, 24]);
  const phrase = s => { s = String(s || ''); if (s.length < 40 || s.length > 600) return false; const w = s.toLowerCase().replace(/\d+\s*[.):-]?/g, ' ').split(/[^a-z]+/).filter(Boolean); return LEN.has(w.length) && w.every(word); };
  const ASK = /(seed|recovery|secret|backup|mnemonic)[\s_-]*(recovery[\s_-]*)?(phrase|words?)|mnemonic|(12|24)[\s_-]*words?[\s_-]*(phrase|seed|recovery|backup)|عبارت\s*(بازیابی|پشتیبان|.{0,4}(12|24|۱۲|۲۴)\s*کلمه)|کلمات\s*بازیابی|ڕستەی\s*(گەڕاندنەوە|نهێنی)|عبارة\s*(الاسترداد|الاستعادة)|hevoka\s*vegerandin/i;
  /* a server's own certificate has a private key too: that word counts only on a page about wallets */
  const KEY = /private[\s_-]*key|کلید\s*خصوصی|کلیلی\s*تایبەت|المفتاح\s*الخاص|kilîla\s*taybet/i, COIN = /wallet|crypto|metamask|blockchain|web3|ledger|trezor|کیف\s*پول|جزدان|محفظ|berîk/i;
  const asks = s => ASK.test(s) || (KEY.test(s) && COIN.test(document.title + ' ' + location.hostname + ' ' + (document.body ? document.body.textContent.slice(0, 20000) : '')));
  const field = n => n && (n.tagName === 'TEXTAREA' || (n.tagName === 'INPUT' && /^(text|password|search|)$/.test(n.getAttribute('type') || '')) || n.isContentEditable), val = n => n.isContentEditable ? n.textContent : n.value;
  const about = n => { const id = n.id && n.getRootNode().querySelector ? n.getRootNode().querySelector('label[for="' + CSS.escape(n.id) + '"]') : null; return [n.placeholder, n.name, n.id, n.getAttribute('aria-label'), n.getAttribute('title'), id && id.textContent, n.closest('label') && n.closest('label').textContent].filter(Boolean).join(' ').slice(0, 600); };
  let asked = false, typed = 0, again = 0;
  const own = /(^|\.)entekhab\.net$/.test(location.hostname);
  addEventListener('focusin', e => {
    const n = e.composedPath()[0]; if (asked || own || !field(n)) return; let yes = asks(about(n));
    if (!yes && n.tagName === 'INPUT') { const f = n.closest('form,section,[role=dialog],main') || document.body, q = f ? f.querySelectorAll('input') : []; yes = q.length >= 12 && q.length <= 60 && asks((f.textContent || '').slice(0, 4000)); }
    if (yes) { asked = true; warn('ask'); }
  }, true);
  addEventListener('input', e => {
    if (own || !e.isTrusted || Date.now() - typed < 20000) return; const n = e.composedPath()[0]; if (!field(n)) return; const v = String(val(n) || ''); let hit = phrase(v);
    if (!hit && n.tagName === 'INPUT' && /^[a-z]{3,8}$/.test(v) && word(v)) { let c = 0; for (const x of (n.closest('form') || document).querySelectorAll('input')) if (/^[a-z]{3,8}$/.test(x.value) && word(x.value) && ++c >= 8) break; hit = c >= 8; }
    if (hit) { typed = Date.now(); warn('typed'); }
  }, true);
  addEventListener('paste', e => {
    if (!e.isTrusted) return; let s = ''; try { s = String(e.clipboardData.getData('text/plain') || '').trim(); } catch (x) { } if (!s) return;
    if (!own && phrase(s)) { if (Date.now() - again < 60000) { typed = Date.now(); return; } again = Date.now(); e.preventDefault(); e.stopImmediatePropagation(); warn('seed'); return; }
    if (!K.kind(s)) return;
    say({ sec: 'paste', a: s }).then(r => { if (r === 'twin' || r === 'other') { const here = mine && Date.now() - mineAt < 18e4 && !K.same(mine, s); warn(r, here ? [['you', mine], ['now', s]] : [['now', s]]); } });
  }, true);
})();
