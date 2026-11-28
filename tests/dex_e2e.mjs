// /dex/ end-to-end check with every outside service mocked and a fake wallet (no network, no real funds).
// Run: (cd repo && python3 -m http.server 8765 &) ; node tests/dex_e2e.mjs [outdir]
// Needs puppeteer-core + @sparticuz/chromium; set SHOT to their node_modules (default /tmp/shot/node_modules).
const NM = process.env.SHOT || '/tmp/shot/node_modules';
const chromium = (await import(NM + '/@sparticuz/chromium/build/index.js')).default;
const puppeteer = (await import(NM + '/puppeteer-core/lib/puppeteer/puppeteer-core.js')).default;
const BASE = process.env.BASE || 'http://127.0.0.1:8765/dex/';
const OUT = process.argv[2] || '/tmp/dexshots';
import fs from 'fs'; fs.mkdirSync(OUT, { recursive: true });
const KEY = '0x' + '0123'.repeat(16), ADDR = '0x17b1ef4ab21e478e683abf44d326d93f69f3ee1d'   // the address of KEY;
const ZAGROS = '0xe9D4C279e2c6BBf170Cbe5d54719Aa6A4A0253d0';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const ALLOWED = ['127.0.0.1:8765', 'api.hyperliquid.xyz', 'api.dydx.exchange', 'api.cow.fi'];

function mocks(geo, log) {
  return async (r) => {
    const u = new URL(r.url()), b = r.postData() ? JSON.parse(r.postData()) : null;
    if (u.protocol === 'data:') return r.continue();
    if (!ALLOWED.includes(u.host)) { log.other.push(r.url()); return r.abort(); }
    const J = (o, s = 200) => r.respond({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST' } });
    if (u.host === 'api.dydx.exchange') return geo ? J({ geo }) : J({ error: 'x' }, 500);
    if (u.host === 'api.hyperliquid.xyz' && u.pathname === '/info') {
      if (b.type === 'metaAndAssetCtxs') return J([{ universe: [{ name: 'BTC', szDecimals: 5, maxLeverage: 40 }, { name: 'ETH', szDecimals: 4, maxLeverage: 25 }] },
        [{ markPx: '90000', midPx: '90000.5', prevDayPx: '88000', funding: '0.0000125', dayNtlVlm: '1000000000' }, { markPx: '3000', midPx: '3000', prevDayPx: '3100', funding: '0.00001', dayNtlVlm: '500000000' }]]);
      if (b.type === 'clearinghouseState') return J(b.user === ZAGROS ? { marginSummary: { accountValue: '150' } } :
        { marginSummary: { accountValue: '500' }, assetPositions: [{ position: { coin: 'ETH', szi: '0.5', entryPx: '2900', unrealizedPnl: '50', liquidationPx: '2000' } }] });
      if (b.type === 'openOrders') return J([{ coin: 'BTC', side: 'B', sz: '0.001', limitPx: '80000', oid: 123 }]);
      if (b.type === 'userFees') return J({ userCrossRate: '0.00045' });
      if (b.type === 'maxBuilderFee') return J(log.builderApproved ? 50 : 0);
      return J(null);
    }
    if (u.host === 'api.hyperliquid.xyz' && u.pathname === '/exchange') {
      log.hl.push(b);
      if (b.action.type === 'approveBuilderFee') log.builderApproved = true;
      if (b.action.type === 'order') return J({ status: 'ok', response: { type: 'order', data: { statuses: [{ filled: { totalSz: b.action.orders[0].s, avgPx: '90010' } }] } } });
      return J({ status: 'ok', response: { type: 'default' } });
    }
    if (u.host === 'api.cow.fi' && u.pathname.endsWith('/api/v1/quote')) {
      log.cowq.push(b);
      return J({ quote: { sellToken: b.sellToken, buyToken: b.buyToken, receiver: b.receiver, sellAmount: String(BigInt(b.sellAmountBeforeFee) - 100000n), buyAmount: '33000000000000000',
        validTo: Math.floor(Date.now() / 1000) + 1800, appData: b.appData, appDataHash: b.appDataHash, feeAmount: '100000', kind: 'sell', partiallyFillable: false,
        sellTokenBalance: 'erc20', buyTokenBalance: 'erc20', signingScheme: 'eip712' }, from: b.from, id: 42, verified: true, protocolFeeBps: '2' });
    }
    if (u.host === 'api.cow.fi' && u.pathname.endsWith('/api/v1/orders') && r.method() === 'POST') { log.cowo.push(b); return J('0x' + 'ab'.repeat(56)); }
    if (u.host === 'api.cow.fi' && u.pathname.includes('/api/v1/orders/')) return J({ status: 'fulfilled' });
    return r.continue();
  };
}

// a fake EIP-1193 wallet that signs with the test key, using the page's own crypto bundle
const WALLET = `(() => {
  let chain = 42161; const calls = []; window.__w = calls;
  window.ethereum = { on() {}, request: async ({ method, params }) => {
    calls.push(method);
    const L = window.EKDXLIB, K = window.EKDXCORE;
    switch (method) {
      case 'eth_requestAccounts': return ['${ADDR}'];
      case 'eth_chainId': return '0x' + chain.toString(16);
      case 'wallet_switchEthereumChain': chain = parseInt(params[0].chainId, 16); return null;
      case 'eth_call': return params[0].data.startsWith('0x70a08231') ? '0x' + (10n ** 12n).toString(16) : '0x0';
      case 'eth_sendTransaction': window.__tx = params[0]; return '0x' + 'cd'.repeat(32);
      case 'eth_getTransactionReceipt': return { status: '0x1' };
      case 'eth_signTypedData_v4': { const td = JSON.parse(params[1]); window.__typed = (window.__typed || []).concat([td]);
        const s = L.sign(K.typedDigest(td), '${KEY.slice(2)}');
        return '0x' + s.r.toString(16).padStart(64, '0') + s.s.toString(16).padStart(64, '0') + (s.v < 27 ? s.v + 27 : s.v).toString(16); }
    }
    throw new Error('unsupported ' + method);
  } };
})();`;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
async function open(geo, log, wallet = true, w = 1280) {
  const p = await browser.newPage(); log.errs = log.errs || [];
  p.on('pageerror', (e) => log.errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|WebSocket connection to 'wss:\/\/data-stream\.binance\.vision/.test(m.text())) log.errs.push(m.text()); });
  await p.setViewport({ width: w, height: 900 });
  await p.setRequestInterception(true); p.on('request', mocks(geo, log));
  if (wallet) await p.evaluateOnNewDocument(WALLET);
  await p.goto(BASE, { waitUntil: 'networkidle0', timeout: 60000 }); await wait(500);
  return p;
}
const vis = (p, id) => p.$eval('#' + id, (e) => !e.closest('[hidden]') && getComputedStyle(e).display !== 'none');
const txt = (p, id) => p.$eval('#' + id, (e) => e.textContent);
const newLog = () => ({ hl: [], cowq: [], cowo: [], other: [] });

// 1 — allowed country: connect, Hyperliquid enable + order, CoW quote + swap
{
  const log = newLog(), p = await open({ country: 'IQ', regionCode: '', blocked: false }, log);
  ok(/IQ/.test(await txt(p, 'dx-geo')), 'geo: country shown');
  ok(!(await vis(p, 'hl-conn')) && await vis(p, 'hl-need'), 'hl: wallet button waits for the attestation');
  await p.click('#hl-ok'); ok(await vis(p, 'hl-conn'), 'hl: wallet button after attestation');
  await p.click('#hl-conn'); await wait(800);
  ok(/0x17b1/.test(await txt(p, 'dx-who')), 'wallet: connected address shown');
  ok(await vis(p, 'hl-enable') && !(await vis(p, 'hl-go')), 'hl: enable shown before trading');
  ok(/500\.00/.test(await txt(p, 'hl-acct')) && (await p.$$('#hl-pos tr')).length === 1 && (await p.$$('#hl-ord tr')).length === 1, 'hl: account, position and open order listed');
  await p.type('#hl-usd', '50'); await wait(200);
  const fees = await txt(p, 'hl-fees');
  ok(/0\.045%/.test(fees) && /0\.05%/.test(fees) && /\$0\.02/.test(fees), 'hl: exchange fee and site fee (0.05%) shown before signing: ' + fees);
  ok(/0\.00055 BTC/.test(await txt(p, 'hl-szv')), 'hl: size from USD value');
  await p.click('#hl-enable'); await wait(1200);
  const types = log.hl.map((x) => x.action.type);
  ok(types.join() === 'approveBuilderFee,approveAgent', 'hl: builder fee then agent approved: ' + types);
  ok(log.hl[0].action.builder === ZAGROS.toLowerCase() && log.hl[0].action.maxFeeRate === '0.05%', 'hl: builder approval is the Zagros wallet at 0.05%');
  const rec = await p.evaluate((ADDR) => { const L = window.EKDXLIB, K = window.EKDXCORE, t = window.__typed;
    return t.map((td) => td.domain.name + ':' + td.primaryType); }, ADDR);
  ok(rec.every((x) => x.startsWith('HyperliquidSignTransaction:')), 'hl: user-signed domain ' + rec);
  ok(await vis(p, 'hl-go'), 'hl: place order shown after enabling');
  await p.click('#hl-go'); await wait(1200);
  const ord = log.hl.find((x) => x.action.type === 'order'), lev = log.hl.find((x) => x.action.type === 'updateLeverage');
  ok(lev && ord, 'hl: leverage set and order sent');
  ok(ord && ord.action.builder && ord.action.builder.b === ZAGROS.toLowerCase() && ord.action.builder.f === 50, 'hl: order carries builder {Zagros, 50}');
  ok(ord && ord.action.orders[0].t.limit.tif === 'Ioc' && ord.action.orders[0].b === true && ord.action.orders[0].s === '0.00055', 'hl: market buy as IOC with the right size');
  const agentOk = await p.evaluate((o, ag) => { const L = window.EKDXLIB, K = window.EKDXCORE;
    const d = K.typedDigest(K.hlL1Typed(o.action, o.nonce)); const r = BigInt(o.signature.r), s = BigInt(o.signature.s);
    return L.recover(d, r, s, o.signature.v).toLowerCase() === ag.toLowerCase(); }, ord, log.hl[1].action.agentAddress);
  ok(agentOk, 'hl: order signature recovers to the approved agent');
  ok(/90010/.test(await txt(p, 'hl-msg')), 'hl: fill reported');

  // CoW on Arbitrum
  await p.$eval('#cow-ok', (e) => e.scrollIntoView({ block: 'center' }));   // the sticky header would cover an edge-scrolled box
  await p.click('#cow-ok'); await wait(300);
  ok(await p.$eval('#cow-chain', (e) => e.value) === '42161', 'cow: wallet network selected');
  ok(await p.$eval('#cow-sell', (e) => e.selectedOptions[0].textContent) === 'USDC' && await p.$eval('#cow-buy', (e) => e.selectedOptions[0].textContent) === 'WETH', 'cow: USDC → WETH default');
  await p.type('#cow-amt', '100'); await wait(1500);
  const q = log.cowq[0];
  ok(q && q.sellAmountBeforeFee === '100000000' && q.from === ADDR && q.receiver === ADDR, 'cow: quote asked for 100 USDC, to the wallet');
  const ad = q && JSON.parse(q.appData);
  ok(ad && ad.metadata.partnerFee.recipient === ZAGROS && ad.metadata.partnerFee.volumeBps === 30, 'cow: partner fee 30 bps to Zagros in appData');
  ok(await vis(p, 'cow-q') && /0\.3%/.test(await txt(p, 'cow-fee')), 'cow: site fee shown before signing: ' + (await txt(p, 'cow-fee')));
  ok(/WETH/.test(await txt(p, 'cow-out')) && /WETH/.test(await txt(p, 'cow-min')), 'cow: receive and minimum shown');
  await p.click('#cow-go'); await wait(2500);
  const tx = await p.evaluate(() => window.__tx);
  ok(tx && tx.data.startsWith('0x095ea7b3') && tx.data.includes('c92e8bdf79f0507f65a392b0ab4667716bfe0110') && tx.data.endsWith(BigInt(100000000).toString(16).padStart(64, '0')), 'cow: approve exact amount to the vault relayer');
  const o = log.cowo[0];
  ok(o && o.receiver === ADDR && o.sellAmount === '100000000' && o.kind === 'sell' && o.feeAmount === '0' && o.quoteId === 42, 'cow: order posted, receiver is the wallet');
  const cowSig = o && await p.evaluate((o, ADDR) => { const L = window.EKDXLIB, K = window.EKDXCORE;
    const ord = { sellToken: o.sellToken, buyToken: o.buyToken, receiver: o.receiver, sellAmount: o.sellAmount, buyAmount: o.buyAmount, validTo: o.validTo, appData: o.appDataHash, feeAmount: o.feeAmount, kind: o.kind, partiallyFillable: o.partiallyFillable, sellTokenBalance: o.sellTokenBalance, buyTokenBalance: o.buyTokenBalance };
    const d = K.typedDigest(K.cowTyped(ord, 42161)); const s = K.splitSig(o.signature);
    return L.recover(d, BigInt(s.r), BigInt(s.s), s.v).toLowerCase() === ADDR.toLowerCase(); }, o, ADDR);
  ok(cowSig, 'cow: order signature recovers to the wallet');
  ok(/fulfilled/.test(await txt(p, 'cow-msg')), 'cow: order tracked to fulfilled');
  const store = await p.evaluate(() => { const o = {}; for (const s of [localStorage, sessionStorage]) for (let i = 0; i < s.length; i++) o[s.key(i)] = s.getItem(s.key(i)); return o; });
  ok(!Object.values(store).some((v) => /[0-9a-fA-F]{64}/.test(v)), 'no key-like value in local or session storage: ' + Object.keys(store));
  ok(log.other.length === 0, 'no request outside the allowed hosts ' + log.other.slice(0, 3));
  ok(log.errs.length === 0, 'no JS errors ' + log.errs.slice(0, 3));
  await p.screenshot({ path: OUT + '/allowed-desk.png', fullPage: true });
  await p.close();
}
// 2 — Iran: both closed
{
  const log = newLog(), p = await open({ country: 'IR', regionCode: '', blocked: true }, log);
  for (const v of ['hl', 'cow']) {
    ok(await vis(p, v + '-lock') && !(await vis(p, v + '-body')) && await p.$eval('#' + v + '-ok', (e) => e.disabled) && await p.$eval('#' + v, (e) => e.classList.contains('dx-closed')), v + ': closed for Iran with the notice');
  }
  await p.screenshot({ path: OUT + '/iran-phone.png', fullPage: false }); await p.close();
}
// 3 — United States: Hyperliquid closed, CoW open
{
  const log = newLog(), p = await open({ country: 'US', regionCode: 'NY', blocked: false }, log);
  ok(await vis(p, 'hl-lock') && !(await vis(p, 'cow-lock')) && await vis(p, 'cow-body'), 'US: Hyperliquid closed, CoW open'); await p.close();
}
// 4 — occupied region and Ontario
{
  const log = newLog(), p = await open({ country: 'UA', regionCode: '43', blocked: false }, log);
  ok(await vis(p, 'hl-lock') && await vis(p, 'cow-lock'), 'Crimea: both closed'); await p.close();
  const l2 = newLog(), p2 = await open({ country: 'CA', regionCode: 'ON', blocked: false }, l2);
  ok(await vis(p2, 'hl-lock') && !(await vis(p2, 'cow-lock')), 'Ontario: Hyperliquid closed, CoW open'); await p2.close();
}
// 5 — geo service down: fail closed
{
  const log = newLog(), p = await open(null, log);
  ok(!(await vis(p, 'hl-body')) && !(await vis(p, 'cow-body')) && await vis(p, 'dx-geo-retry'), 'geo down: both closed, retry offered'); await p.close();
}
// 6 — no wallet installed, English, phone
{
  const log = newLog(), p = await open({ country: 'DE', regionCode: '', blocked: false }, log, false, 390);
  await p.evaluate(() => { const b = document.querySelector('#langs button[data-l="en"]'); if (b) b.click(); }); await wait(400);
  await p.click('#hl-ok'); await p.click('#hl-conn'); await wait(300);
  ok(/No wallet found/.test(await txt(p, 'dx-wmsg')), 'no wallet: clear message (en)');
  ok(log.errs.length === 0, 'no JS errors on phone ' + log.errs.slice(0, 3));
  await p.screenshot({ path: OUT + '/nowallet-phone-en.png', fullPage: true }); await p.close();
}
await browser.close();
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
