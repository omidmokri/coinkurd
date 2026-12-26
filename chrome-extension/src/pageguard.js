/* Entekhab browser extension: the guard inside pages. Author: Omid Dabbaghchi Mokri.
   Runs only after the reader turned on "Protection inside pages". It looks at three things and stays silent otherwise:
     1. an address is copied, and the page put another one on the clipboard; or a pasted address is not the copied one
     2. a page asks for a recovery phrase or a private key
     3. a recovery phrase is pasted or typed into a page
   Text of a page never leaves it: only a wallet address that was copied or pasted goes to the extension's own memory, for
   three minutes. The notice is drawn in a closed shadow root with text only, and only events the reader made are heeded.
   The page is taken for an enemy: it may name its fields after the browser's own functions, wipe every listener with
   document.open(), stop events, or remove the notice. So the browser's functions are taken from their prototypes, the
   listeners are put back whenever they may be gone, and a notice that vanished is said by the browser itself. */
'use strict';
(() => {
  const get = (C, k) => { const d = Object.getOwnPropertyDescriptor(C.prototype, k); return o => d.get.call(o); }, fn = (C, k) => { const f = C.prototype[k]; return (o, ...a) => f.apply(o, a); };
  const rootOf = get(Document, 'documentElement'), bodyOf = get(Document, 'body'), titleOf = get(Document, 'title'), typeOf = get(Document, 'contentType'), focusOf = get(Document, 'activeElement'), selOf = fn(Document, 'getSelection'), make = fn(Document, 'createElementNS'), hitOf = fn(Document, 'elementFromPoint'), all = fn(Element, 'querySelectorAll'), allDoc = fn(Document, 'querySelectorAll');
  const textOf = get(Node, 'textContent'), attr = fn(Element, 'getAttribute'), near = fn(Element, 'closest'), tagOf = get(Element, 'tagName'), up = get(Node, 'parentElement'), inVal = get(HTMLInputElement, 'value'), areaVal = get(HTMLTextAreaElement, 'value'), labelsOf = get(HTMLInputElement, 'labels'), labelsA = get(HTMLTextAreaElement, 'labels'), rectOf = fn(Element, 'getBoundingClientRect');
  const isIn = n => n instanceof HTMLInputElement, isArea = n => n instanceof HTMLTextAreaElement;
  if (self.__ekPage || !rootOf(document) || !/^(text\/html|application\/xhtml\+xml|application\/xml|text\/xml|image\/svg\+xml)$/.test(typeOf(document))) return; self.__ekPage = true;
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
  let box = null, off = 0; const XH = 'http://www.w3.org/1999/xhtml', el = (n, css, txt) => { const e = make(document, XH, n); e.style.cssText = css; if (txt) e.textContent = txt; return e; };
  const seen = b => { try { if (!b.isConnected) return false; const r = rectOf(b); if (r.height < 40 || r.width < 100) return false; return hitOf(document, r.left + r.width / 2, r.top + r.height / 2) === b; } catch (e) { return false; } };
  /* draws, then looks twice whether it is still there and on top; if not, the browser says it. → true when it stayed */
  async function warn(k, lines) {
    await began; const red = k !== 'other', kind = k === 'typed' ? 'seed' : k; let mine = null, closed = false; say({ sec: 'warned', k: kind });
    try {
      if (box) box.remove(); clearTimeout(off); const col = red ? '#ff6b66' : '#f7b34a'; mine = box = el('div', '');
      box.style.cssText = 'all:initial!important;position:fixed!important;inset:14px 0 auto 0!important;margin:0 auto!important;width:min(460px,calc(100vw - 24px))!important;z-index:2147483647!important;display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;transform:none!important';
      const root = box.attachShadow({ mode: 'closed' }), c = el('div', `all:initial;display:block;box-sizing:border-box;direction:${LI === 4 || LI === 2 ? 'ltr' : 'rtl'};font:14px/1.9 Vazirmatn,"Segoe UI",Tahoma,system-ui,sans-serif;color:#f4f4f2;background:#17120f;border:1px solid ${col};border-radius:16px;padding:14px 16px;box-shadow:0 18px 50px rgba(0,0,0,.55)`);
      c.setAttribute('role', 'alert'); c.append(el('b', `display:block;color:${col};font-size:13px;margin-bottom:4px`, t('brand')), el('span', 'display:block', t(k)));
      for (const [h, v] of lines || []) { const r = el('div', 'display:block;margin-top:6px;font-size:12px;color:#b9b7b0', t(h) + ': '); r.append(el('bdi', 'direction:ltr;unicode-bidi:isolate;font-family:ui-monospace,Consolas,monospace;color:#f4f4f2;word-break:break-all', v)); c.append(r); }
      const b = el('button', 'all:initial;display:inline-block;margin-top:10px;background:#f7931a;color:#111;font:700 13px/1 Vazirmatn,"Segoe UI",Tahoma,sans-serif;border-radius:10px;padding:10px 18px;cursor:pointer', t('ok')), gone = box;
      b.addEventListener('click', e => { if (e.isTrusted) { closed = true; gone.remove(); } }); c.append(b); root.append(c); rootOf(document).append(box); off = setTimeout(() => gone.remove(), 60000);
    } catch (e) { mine = null; }
    for (const ms of [250, 900]) { await new Promise(r => setTimeout(r, ms)); if (closed || (mine && box !== mine)) return true; if (!mine || !seen(mine)) { if (red) say({ sec: 'hidden', k: /^(seed|ask)$/.test(kind) ? 'nSeed' : 'nAddr' }); return false; } }
    return true;
  }

  /* ---------- 1. addresses */
  const picked = () => { const a = focusOf(document); try { if ((isIn(a) || isArea(a)) && a.selectionStart !== a.selectionEnd && attr(a, 'type') !== 'password') return (isIn(a) ? inVal(a) : areaVal(a)).slice(a.selectionStart, a.selectionEnd); } catch (e) { } return String(selOf(document) || ''); };
  let mine = '', mineAt = 0, handAt = 0, clickAt = 0, clickCopy = false; const hold = a => { mine = a; mineAt = Date.now(); };
  function copied(e, sel) {
    let put = ''; try { put = e.defaultPrevented ? String(e.clipboardData.getData('text/plain') || '').trim() : ''; } catch (x) { }
    if (K.kind(sel) && put && K.kind(put) && !K.same(sel, put)) { hold(sel); say({ sec: 'copy', a: sel }); warn('swap'); return; }
    remember(K.kind(sel) ? sel : K.kind(put) ? put : '');
  }
  /* copied by the reader's own hand (keys, the menu), or by the page after a click somewhere else on it */
  function remember(a) {
    const how = handAt < clickAt && !clickCopy && Date.now() - clickAt < 6000 ? 'page' : 'user'; if (how === 'user') hold(a);
    say({ sec: 'copy', a, how }).then(r => { if (r === 'kept') warn('swap'); });
  }
  /* the page may change what goes to the clipboard: we look last. Each time a copy begins, our listener is put at the end of the
     line again; if the page stops the event before it gets there, what was selected is what the reader meant to copy */
  function onCopy(e) {
    if (!e.isTrusted) return; const sel = picked().trim(), k = e.type; let came = false; const lastOne = x => { came = true; copied(x, sel); }; addEventListener(k, lastOne, false);
    setTimeout(() => { removeEventListener(k, lastOne, false); if (!came) remember(K.kind(sel) ? sel : ''); }, 0);
  }
  /* a "copy" button writes the clipboard without a word to us: what was remembered may no longer be what is on the clipboard */
  const toks = s => String(s || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z]+/), COPY = /\b(copy|copied)\b|کپی|رونوشت|کۆپی|لەبەرگر|نسخ|\bkop[iî]\b/i;
  function onClick(e) {
    if (!e.isTrusted) return; clickAt = Date.now(); clickCopy = false; let n = e.composedPath()[0]; if (!(n instanceof Element)) return; if (isIn(n) || isArea(n)) return;
    for (let i = 0; n && i < 4 && !clickCopy; i++, n = up(n)) { const x = textOf(n) || ''; clickCopy = COPY.test([attr(n, 'aria-label'), attr(n, 'title'), x.length < 60 ? x : ''].join(' ')) || attr(n, 'data-clipboard-text') !== null || toks(attr(n, 'class') + ' ' + attr(n, 'id')).some(w => w === 'copy' || w === 'clipboard'); }
    if (clickCopy) say({ sec: 'copy', a: '', how: 'soft' });
  }
  function onHand(e) { if (e.isTrusted && (e.type === 'contextmenu' || ((e.ctrlKey || e.metaKey) && /^(c|x|insert|ؤ|ط|ز)$/i.test(e.key)) || ((e.ctrlKey || e.metaKey) && /^Key[CX]$/.test(e.code)))) handAt = Date.now(); }

  /* ---------- 2 and 3. recovery phrases */
  let SET = null; const word = w => (SET || (SET = new Set(self.EK_BIP.split(' ')))).has(w), LEN = new Set([12, 15, 18, 21, 24]);
  const phrase = s => { s = String(s || ''); if (s.length < 40 || s.length > 600) return false; const w = s.toLowerCase().replace(/\d+\s*[.):-]?/g, ' ').split(/[^a-z]+/).filter(Boolean); return LEN.has(w.length) && w.every(word); };
  /* said by nobody but wallets */
  const SURE = /seed[\s_-]*(phrase|words)|mnemonic[\s_-]*(phrase|words|code|seed)|(12|24)[\s_-]*words?[\s_-]*(phrase|seed|recovery|backup)|عبارت\s*.{0,4}(12|24|۱۲|۲۴)\s*کلمه|hevoka\s*vegerandin/i;
  /* said by others too (a mail account's recovery phrase, a server's private key): only on a page about wallets */
  const ASK = /(recovery|secret|backup)[\s_-]*(recovery[\s_-]*)?(phrase|words)|mnemonic|private[\s_-]*key|عبارت\s*(بازیابی|پشتیبان)|کلمات\s*بازیابی|کلید\s*خصوصی|ڕستەی\s*(گەڕاندنەوە|نهێنی)|کلیلی\s*تایبەت|عبارة\s*(الاسترداد|الاستعادة)|المفتاح\s*الخاص|kilîla\s*taybet/i;
  const COIN = /wallet|\bcrypto(currency|currencies)?\b|metamask|blockchain|web3|\bledger\b|trezor|phantom|airdrop|bitcoin|ethereum|\bdefi\b|\btokens?\b|کیف\s*پول|رمزارز|ارز\s*دیجیتال|بیت\s*کوین|جزدان|محفظ|berîk/i;
  const page = () => { const b = bodyOf(document); return titleOf(document) + ' ' + location.hostname + ' ' + (b ? (textOf(b) || '').slice(0, 20000) : ''); }, asks = s => SURE.test(s) || (ASK.test(s) && COIN.test(page()));
  const field = n => isArea(n) || (isIn(n) && /^(text|password|search|)$/.test(attr(n, 'type') || '')) || (n instanceof HTMLElement && n.isContentEditable === true), val = n => isIn(n) ? inVal(n) : isArea(n) ? areaVal(n) : textOf(n);
  const about = n => { const ls = isIn(n) ? labelsOf(n) : isArea(n) ? labelsA(n) : null; return ['placeholder', 'name', 'id', 'aria-label', 'title'].map(k => attr(n, k)).concat(ls ? [...ls].slice(0, 3).map(textOf) : []).filter(Boolean).join(' ').slice(0, 600); };
  let asked = 0, typed = 0, again = 0; const own = /(^|\.)entekhab\.net$/.test(location.hostname);
  function onFocus(e) {
    const n = e.composedPath()[0]; if (Date.now() - asked < 60000 || own || !(n instanceof Element) || !field(n)) return; let yes = asks(about(n));
    if (!yes && isIn(n)) { const f = near(n, 'form,section,[role=dialog],main') || bodyOf(document), q = f ? all(f, 'input') : []; yes = q.length >= 12 && q.length <= 60 && asks((textOf(f) || '').slice(0, 4000)); }
    if (yes) { asked = Date.now(); warn('ask'); }
  }
  function onInput(e) {
    if (own || !e.isTrusted || Date.now() - typed < 20000) return; const n = e.composedPath()[0]; if (!(n instanceof Element) || !field(n)) return; const v = String(val(n) || ''); let hit = phrase(v);
    if (!hit && isIn(n) && /^[a-z]{3,8}$/.test(v) && word(v)) { const f = near(n, 'form'); let c = 0; for (const x of f ? all(f, 'input') : allDoc(document, 'input')) { const y = inVal(x); if (/^[a-z]{3,8}$/.test(y) && word(y) && ++c >= 8) break; } hit = c >= 8; }
    if (hit) { typed = Date.now(); warn('typed'); }
  }
  function onPaste(e) {
    if (!e.isTrusted) return; let s = ''; try { s = String(e.clipboardData.getData('text/plain') || '').trim(); } catch (x) { } if (!s) return;
    if (!own && phrase(s)) {
      if (Date.now() - again < 60000) { typed = Date.now(); return; }
      /* a second paste goes through only if the notice was really there to be read */
      e.preventDefault(); e.stopImmediatePropagation(); warn('seed').then(ok => { if (ok) again = Date.now(); }); return;
    }
    if (!K.kind(s)) return;
    say({ sec: 'paste', a: s }).then(r => { if (r === 'twin' || r === 'other') { const here = mine && Date.now() - mineAt < 18e4 && !K.same(mine, s); warn(r, here ? [['you', mine], ['now', s]] : [['now', s]]); } });
  }

  /* the same function added twice counts once, so this may run as often as needed: after document.open() all of them are gone */
  const arm = () => { for (const [k, f] of [['copy', onCopy], ['cut', onCopy], ['click', onClick], ['keydown', onHand], ['contextmenu', onHand], ['focusin', onFocus], ['input', onInput], ['paste', onPaste]]) addEventListener(k, f, true); };
  arm(); new MutationObserver(arm).observe(document, { childList: true }); setInterval(arm, 1500);
})();
