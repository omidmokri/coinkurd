/* /dex/ — the signing core (assets/dex/dexcore.js) against the exchanges' own reference code.
   Hyperliquid: tests/fixtures/dex_hl_vectors.json, signed by hyperliquid-python-sdk (generator beside it).
   CoW: tests/fixtures/dex_cow_vectors.json, computed by @cowprotocol/cow-sdk 9.3.5 (generator beside it).
   Run: node tests/test_dex.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const A = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
vm.runInThisContext(A('assets/dex/dexlib.js')); vm.runInThisContext(A('assets/dex/dexcore.js'));
const K = globalThis.EKDXCORE, L = globalThis.EKDXLIB;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : 'FAIL  ') + m); if (!c) fails++; };
const HL = JSON.parse(A('tests/fixtures/dex_hl_vectors.json')), COW = JSON.parse(A('tests/fixtures/dex_cow_vectors.json'));
const key = L.unhex(HL.key);
ok(L.addrOf(key).toLowerCase() === HL.addr.toLowerCase(), 'address from key matches the SDK');
for (const c of HL.cases) {
  if (c.kind === 'l1') {
    ok(L.hex(K.hlActionHash(c.action, c.nonce)) === c.hash, `[${c.name}] action hash matches the SDK`);
    const sig = K.rsv(L.sign(K.typedDigest(K.hlL1Typed(c.action, c.nonce)), key));
    ok(sig.r === c.sig.r && sig.s === c.sig.s && sig.v === c.sig.v, `[${c.name}] API-wallet signature matches the SDK byte for byte`);
  } else {
    const prim = c.action.type === 'approveAgent' ? 'HyperliquidTransaction:ApproveAgent' : 'HyperliquidTransaction:ApproveBuilderFee';
    const d = K.typedDigest(K.hlUserTyped(prim, c.action));
    ok(L.recover(d, c.sig.r, c.sig.s, c.sig.v).toLowerCase() === HL.addr.toLowerCase(), `[${c.name}] the wallet's typed data is what the SDK signed`);
  }
}
// orders rebuilt from the page's own inputs give the same action the SDK built
const o1 = K.hlOrderAction([K.hlOrderWire({ asset: 0, isBuy: true, px: '96012.0', sz: '0.01230', reduceOnly: false, tif: 'Gtc' })], { b: '0xe9D4C279e2c6BBf170Cbe5d54719Aa6A4A0253d0', f: 50 });
ok(JSON.stringify(o1) === JSON.stringify(HL.cases[0].action), 'order built from typed-in decimals is the SDK\'s action, key order included');
const ab = K.hlApproveBuilder('0xe9D4C279e2c6BBf170Cbe5d54719Aa6A4A0253d0', K.hlRate(50), 1764360000006, '0x1');
ok(JSON.stringify(K.hlUserTyped('HyperliquidTransaction:ApproveBuilderFee', ab).message) === JSON.stringify(K.hlUserTyped('HyperliquidTransaction:ApproveBuilderFee', HL.cases[6].action).message), 'builder approval is the SDK\'s ("0.05%")');
for (const [x, w] of HL.wire) { try { ok(K.hlWire(String(x).includes('e') ? Number(x).toFixed(8) : String(x)) === w, `wire ${x} -> ${w}`); } catch (e) { ok(false, `wire ${x}: ${e.message}`); } }
ok(K.hlPx(96012.37, 5) === '96012' && K.hlPx(3012.456, 4) === '3012.5' && K.hlPx(0.000123456, 0) === '0.000123', 'prices: 5 significant figures, 6 - szDecimals decimals');
ok(K.hlSz(0.012399, 4) === '0.0123' && K.hlSz(0.00001, 3) === '0', 'sizes round down to the lot');
let bad = 0; for (const f of [() => K.hlOrderAction([], { b: '0x12', f: 50 }), () => K.hlOrderAction([], { b: HL.addr, f: 101 }), () => K.hlOrderWire({ asset: 0, isBuy: 1, px: '1e3', sz: '1', tif: 'Gtc' }), () => K.hlOrderWire({ asset: -1, px: '1', sz: '1', tif: 'Gtc' }), () => K.hlOrderWire({ asset: 0, px: '1', sz: '1', tif: 'X' })]) { try { f(); } catch (e) { bad++; } }
ok(bad === 5, 'refused: a bad builder, a builder fee above 0.1%, a non-decimal price, a negative asset, an unknown time-in-force');
// CoW
ok(L.hex(L.keccak(K.encType('Order', { Order: K.ORDER_TYPE }))) === COW.orderTypeHash, 'CoW order type hash is the SDK\'s');
ok(JSON.stringify(K.ORDER_TYPE) === JSON.stringify(COW.orderFields), 'CoW order fields are the SDK\'s, in order');
let same = 0;
for (const c of COW.cases) { const r = K.cowSellAmounts(c.q, c.slip, c.pbps, c.prot); if (String(r.sellAmount) === c.sign.sellAmount && String(r.buyAmount) === c.sign.buyAmount && String(r.partnerFee) === c.partner && String(r.protocolFee) === c.protocol && String(r.expected) === c.expected) same++; }
ok(same === COW.cases.length, `CoW amounts to sign equal the SDK's in all ${COW.cases.length} cases (fees, slippage, protocol fee)`);
const ad = K.cowAppData('entekhab', 50, 30, '0xe9D4C279e2c6BBf170Cbe5d54719Aa6A4A0253d0');
ok(ad.hash === '0xbcd9031bbeaf0fdaab1fe7b85026cda4dfc281822908e786c047b5cc3088424d', 'app data (partner fee) hashes as the SDK does; schema v1.16.0 validated by the SDK');
const ord = K.cowOrder({ sellToken: HL.addr, buyToken: '0xe9D4C279e2c6BBf170Cbe5d54719Aa6A4A0253d0', receiver: HL.addr, sellAmount: 5n, buyAmount: 4n, validTo: 1, appDataHash: ad.hash });
ok(ord.feeAmount === '0' && ord.kind === 'sell' && ord.receiver === HL.addr && ord.partiallyFillable === false, 'the order pays the person themselves, fee field 0, sell, fill-or-kill');
ok(K.erc20Approve(K.COW_RELAYER, 5n) === '0x095ea7b3000000000000000000000000c92e8bdf79f0507f65a392b0ab4667716bfe01100000000000000000000000000000000000000000000000000000000000000005', 'approval is for the CoW relayer and the exact amount');
ok(K.toUnits('1.5', 6) === 1500000n && K.fromUnits(1500000n, 6) === '1.5', 'units round trip');
let r2 = 0; for (const x of ['1e3', '-1', '1.1234567', '', '.5']) { try { K.toUnits(x, 6); } catch (e) { r2++; } } ok(r2 === 5, 'refused amounts: exponent, negative, too many decimals, empty, bare point');
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
