/* entekhab.net /dex/ — pure helpers for the two venues the page connects to: no DOM, no network, no keys kept.
   Hyperliquid: the wire format, the action hash and the EIP-712 payloads, exactly as the exchange's own Python SDK
   builds them (hyperliquid-python-sdk, utils/signing.py); tests/dex_core.test.mjs checks every case against vectors
   that SDK signed. CoW Protocol: the order to sign and its amounts, exactly as the official cow-sdk computes them
   (sdk-order-book getQuoteAmountsAndCosts, sdk-trading getOrderToSign); the same test checks them against that SDK.
   Needs window.EKDXLIB (assets/dex/dexlib.js: @noble/curves, @noble/hashes, @msgpack/msgpack). */
(function (root) {
  'use strict';
  var L = root.EKDXLIB;
  var ZERO = '0x0000000000000000000000000000000000000000';
  var ADDR = /^0x[0-9a-fA-F]{40}$/;

  /* ---------- decimal strings (no floats in anything that is signed) ---------- */
  var DEC = /^(\d+)(?:\.(\d+))?$/;
  function normDec(s) {               // "0012.3400" -> "12.34"; "1.000" -> "1"; "0.0" -> "0"
    var m = DEC.exec(String(s));
    if (!m) { throw new Error('not a decimal: ' + s); }
    var i = m[1].replace(/^0+(?=\d)/, ''), f = (m[2] || '').replace(/0+$/, '');
    return f ? i + '.' + f : i;
  }
  function toUnits(s, dec) {          // "1.5", 6 -> 1500000n ; refuses more decimals than the token has
    var m = DEC.exec(String(s).trim());
    if (!m) { throw new Error('not a decimal'); }
    var f = m[2] || '';
    if (f.length > dec) { throw new Error('too many decimals'); }
    return BigInt(m[1] + f.padEnd(dec, '0'));
  }
  function fromUnits(n, dec, keep) {  // 1500000n, 6 -> "1.5"
    n = BigInt(n);
    var neg = n < 0n; if (neg) { n = -n; }
    var s = n.toString().padStart(dec + 1, '0');
    var i = s.slice(0, s.length - dec), f = dec ? s.slice(s.length - dec) : '';
    if (keep != null) { f = f.slice(0, keep); }
    f = f.replace(/0+$/, '');
    return (neg ? '-' : '') + (f ? i + '.' + f : i);
  }

  /* ---------- Hyperliquid ---------- */
  /* a price or size as the wire wants it: at most 8 decimals, trailing zeros removed (float_to_wire) */
  function hlWire(s) {
    var n = normDec(s), d = (n.split('.')[1] || '').length;
    if (d > 8) { throw new Error('more than 8 decimals'); }
    return n;
  }
  /* the exchange's tick rule for perps, as the SDK applies it (_slippage_price): 5 significant figures, then at most
     6 - szDecimals decimals */
  function hlPx(x, szDecimals) {
    if (!(x > 0) || !isFinite(x)) { throw new Error('bad price'); }
    var v = Number(Number(x).toPrecision(5)), s = v.toFixed(Math.max(0, 6 - szDecimals));
    if (!(Number(s) > 0)) { throw new Error('price too small'); }
    return normDec(s);
  }
  function hlSz(x, szDecimals) {                          // a size, rounded down to the lot
    if (!(x > 0) || !isFinite(x)) { throw new Error('bad size'); }
    var f = Math.pow(10, szDecimals), v = Math.floor(x * f + 1e-9);
    return v > 0 ? normDec((v / f).toFixed(szDecimals)) : '0';
  }
  function hlOrderWire(o) {                               // keys in the SDK's order: a b p s r t (c)
    var w = { a: o.asset, b: !!o.isBuy, p: hlWire(o.px), s: hlWire(o.sz), r: !!o.reduceOnly, t: { limit: { tif: o.tif } } };
    if (['Gtc', 'Ioc', 'Alo'].indexOf(o.tif) < 0) { throw new Error('bad tif'); }
    if (!(Number.isInteger(o.asset) && o.asset >= 0)) { throw new Error('bad asset'); }
    return w;
  }
  function hlOrderAction(wires, builder) {
    var a = { type: 'order', orders: wires, grouping: 'na' };
    if (builder) {
      if (!ADDR.test(builder.b) || !(Number.isInteger(builder.f) && builder.f > 0 && builder.f <= 100)) { throw new Error('bad builder'); }
      a.builder = { b: builder.b.toLowerCase(), f: builder.f };
    }
    return a;
  }
  function u64be(n) { var b = new Uint8Array(8), v = BigInt(n); for (var i = 7; i >= 0; i--) { b[i] = Number(v & 255n); v >>= 8n; } return b; }
  function cat(parts) { var len = 0, i; for (i = 0; i < parts.length; i++) { len += parts[i].length; } var o = new Uint8Array(len), p = 0; for (i = 0; i < parts.length; i++) { o.set(parts[i], p); p += parts[i].length; } return o; }
  function hlActionHash(action, nonce) {                  // no vault, no expiry: msgpack(action) ‖ nonce ‖ 0x00
    return L.keccak(cat([L.msgpack(action), u64be(nonce), new Uint8Array([0])]));
  }
  var DOMAIN_TYPE = [{ name: 'name', type: 'string' }, { name: 'version', type: 'string' }, { name: 'chainId', type: 'uint256' }, { name: 'verifyingContract', type: 'address' }];
  function hlL1Typed(action, nonce) {                     // the phantom agent the API wallet signs
    return {
      domain: { chainId: 1337, name: 'Exchange', verifyingContract: ZERO, version: '1' },
      types: { Agent: [{ name: 'source', type: 'string' }, { name: 'connectionId', type: 'bytes32' }], EIP712Domain: DOMAIN_TYPE },
      primaryType: 'Agent',
      message: { source: 'a', connectionId: L.hex(hlActionHash(action, nonce)) }
    };
  }
  var HL_USER_TYPES = {
    'HyperliquidTransaction:ApproveAgent': [{ name: 'hyperliquidChain', type: 'string' }, { name: 'agentAddress', type: 'address' }, { name: 'agentName', type: 'string' }, { name: 'nonce', type: 'uint64' }],
    'HyperliquidTransaction:ApproveBuilderFee': [{ name: 'hyperliquidChain', type: 'string' }, { name: 'maxFeeRate', type: 'string' }, { name: 'builder', type: 'address' }, { name: 'nonce', type: 'uint64' }]
  };
  function hlUserTyped(primary, action) {                 // what the person's own wallet signs
    var types = {}; types[primary] = HL_USER_TYPES[primary]; types.EIP712Domain = DOMAIN_TYPE;
    var msg = {}; HL_USER_TYPES[primary].forEach(function (f) { msg[f.name] = action[f.name]; });
    return {
      domain: { name: 'HyperliquidSignTransaction', version: '1', chainId: parseInt(action.signatureChainId, 16), verifyingContract: ZERO },
      types: types, primaryType: primary, message: msg
    };
  }
  function hlApproveAgent(agent, name, nonce, chainIdHex) {
    return { type: 'approveAgent', agentAddress: agent, agentName: name, nonce: nonce, signatureChainId: chainIdHex, hyperliquidChain: 'Mainnet' };
  }
  function hlApproveBuilder(builder, rate, nonce, chainIdHex) {
    return { type: 'approveBuilderFee', maxFeeRate: rate, builder: builder.toLowerCase(), nonce: nonce, signatureChainId: chainIdHex, hyperliquidChain: 'Mainnet' };
  }
  /* tenths of a basis point -> "0.05%" as approveBuilderFee wants it */
  function hlRate(tenthBps) { return normDec((tenthBps / 1000).toFixed(4)) + '%'; }

  /* ---------- EIP-712 (only to sign with the in-memory API wallet, and for the tests) ---------- */
  function encType(primary, types) {
    var deps = [], seen = {};
    (function walk(t) { if (seen[t] || !types[t]) { return; } seen[t] = 1; if (t !== primary) { deps.push(t); } types[t].forEach(function (f) { walk(f.type.replace(/\[\]$/, '')); }); })(primary);
    deps.sort();
    return [primary].concat(deps).map(function (t) { return t + '(' + types[t].map(function (f) { return f.type + ' ' + f.name; }).join(',') + ')'; }).join('');
  }
  function word(type, v, types) {
    if (types[type]) { return hashStruct(type, v, types); }
    if (type === 'string') { return L.keccak(v); }
    if (type === 'bytes') { return L.keccak(L.unhex(v)); }
    if (type === 'bytes32') { var b = L.unhex(v); if (b.length !== 32) { throw new Error('bytes32'); } return b; }
    if (type === 'address') { if (!ADDR.test(v)) { throw new Error('address'); } var a = new Uint8Array(32); a.set(L.unhex(v), 12); return a; }
    if (type === 'bool') { var o = new Uint8Array(32); o[31] = v ? 1 : 0; return o; }
    if (/^uint\d+$/.test(type)) { var n = BigInt(v); if (n < 0n) { throw new Error('uint'); } var w = new Uint8Array(32); for (var i = 31; i >= 0; i--) { w[i] = Number(n & 255n); n >>= 8n; } return w; }
    throw new Error('type ' + type);
  }
  function hashStruct(primary, data, types) {
    var parts = [L.keccak(encType(primary, types))];
    types[primary].forEach(function (f) { parts.push(word(f.type, data[f.name], types)); });
    return L.keccak(cat(parts));
  }
  function typedDigest(td) {
    var types = {}; Object.keys(td.types).forEach(function (k) { types[k] = td.types[k]; });
    return L.keccak(cat([new Uint8Array([0x19, 0x01]), hashStruct('EIP712Domain', td.domain, types), hashStruct(td.primaryType, td.message, types)]));
  }
  function stripHex(h) { var t = String(h).replace(/^0x/, '').replace(/^0+/, '').toLowerCase(); return '0x' + (t || '0'); }
  /* r, s, v as the Python SDK sends them (hex without leading zeros) */
  function rsv(sig) { return { r: '0x' + sig.r.toString(16), s: '0x' + sig.s.toString(16), v: sig.v }; }
  function splitSig(hex65) {                              // a wallet's 65-byte signature -> {r, s, v}
    var h = String(hex65).replace(/^0x/, '');
    if (!/^[0-9a-fA-F]{130}$/.test(h)) { throw new Error('bad signature'); }
    var v = parseInt(h.slice(128, 130), 16); if (v < 27) { v += 27; }
    return { r: stripHex(h.slice(0, 64)), s: stripHex(h.slice(64, 128)), v: v };
  }

  /* ---------- CoW Protocol ---------- */
  var COW_SETTLEMENT = '0x9008D19f58AAbD9eD0D60971565AA8510560ab41';
  var COW_RELAYER = '0xC92E8bdf79f0507f65a392b0ab4667716BFE0110';
  var COW_API = { 1: 'mainnet', 100: 'xdai', 42161: 'arbitrum_one', 8453: 'base', 137: 'polygon', 43114: 'avalanche', 56: 'bnb', 59144: 'linea' };
  var ORDER_TYPE = [
    { name: 'sellToken', type: 'address' }, { name: 'buyToken', type: 'address' }, { name: 'receiver', type: 'address' },
    { name: 'sellAmount', type: 'uint256' }, { name: 'buyAmount', type: 'uint256' }, { name: 'validTo', type: 'uint32' },
    { name: 'appData', type: 'bytes32' }, { name: 'feeAmount', type: 'uint256' }, { name: 'kind', type: 'string' },
    { name: 'partiallyFillable', type: 'bool' }, { name: 'sellTokenBalance', type: 'string' }, { name: 'buyTokenBalance', type: 'string' }];
  function sortKeys(v) {                                  // the SDK's deterministic stringify: keys sorted
    if (Array.isArray(v)) { return v.map(sortKeys); }
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).sort().forEach(function (k) { o[k] = sortKeys(v[k]); }); return o; }
    return v;
  }
  function cowAppData(appCode, slippageBps, feeBps, recipient) {
    var md = { orderClass: { orderClass: 'market' }, quote: { slippageBips: slippageBps } };
    if (feeBps > 0) {
      if (!ADDR.test(recipient) || !(Number.isInteger(feeBps) && feeBps <= 100)) { throw new Error('bad partner fee'); }
      md.partnerFee = { recipient: recipient, volumeBps: feeBps };
    }
    var full = JSON.stringify(sortKeys({ appCode: appCode, metadata: md, version: '1.16.0' }));
    return { full: full, hash: L.hex(L.keccak(full)) };
  }
  /* a SELL quote from /api/v1/quote -> what is signed and what the person is shown (getQuoteAmountsAndCosts) */
  var BPS = 10000n, PSCALE = 100000n;
  function cowSellAmounts(q, slippageBps, partnerBps, protocolBps) {
    var sell = BigInt(q.sellAmount), buy = BigInt(q.buyAmount), net = BigInt(q.feeAmount);
    if (sell <= 0n || buy <= 0n || net < 0n) { throw new Error('bad quote'); }
    var netInBuy = buy * net / sell;
    var pf = 0n, pfb = BigInt(Math.round((protocolBps || 0) * 100000));
    if (pfb > 0n) { pf = buy * pfb / (BPS * PSCALE - pfb); }
    var beforeAll = { sell: sell + net, buy: buy + netInBuy + pf };
    var partner = partnerBps > 0 ? beforeAll.buy * BigInt(partnerBps) / BPS : 0n;
    var afterPartner = buy - partner;
    var minBuy = afterPartner - afterPartner * BigInt(slippageBps) / BPS;
    return { sellAmount: beforeAll.sell, buyAmount: minBuy, expected: afterPartner, networkInSell: net, networkInBuy: netInBuy, partnerFee: partner, protocolFee: pf };
  }
  function cowOrder(p) {
    [p.sellToken, p.buyToken, p.receiver].forEach(function (a) { if (!ADDR.test(a)) { throw new Error('bad address'); } });
    if (p.sellToken.toLowerCase() === p.buyToken.toLowerCase()) { throw new Error('same token'); }
    return {
      sellToken: p.sellToken, buyToken: p.buyToken, receiver: p.receiver,
      sellAmount: String(p.sellAmount), buyAmount: String(p.buyAmount), validTo: p.validTo,
      appData: p.appDataHash, feeAmount: '0', kind: 'sell', partiallyFillable: false,
      sellTokenBalance: 'erc20', buyTokenBalance: 'erc20'
    };
  }
  function cowTyped(order, chainId) {
    return {
      domain: { name: 'Gnosis Protocol', version: 'v2', chainId: chainId, verifyingContract: COW_SETTLEMENT },
      types: { EIP712Domain: DOMAIN_TYPE, Order: ORDER_TYPE }, primaryType: 'Order', message: order
    };
  }
  /* ERC-20 calls the page makes through the person's own wallet */
  function pad32(hex) { return hex.replace(/^0x/, '').toLowerCase().padStart(64, '0'); }
  function erc20Approve(spender, amount) { return '0x095ea7b3' + pad32(spender) + pad32(BigInt(amount).toString(16)); }
  function erc20Allowance(owner, spender) { return '0xdd62ed3e' + pad32(owner) + pad32(spender); }
  function erc20Balance(owner) { return '0x70a08231' + pad32(owner); }

  root.EKDXCORE = Object.freeze({
    ZERO: ZERO, ADDR: ADDR, normDec: normDec, toUnits: toUnits, fromUnits: fromUnits,
    hlWire: hlWire, hlPx: hlPx, hlSz: hlSz, hlOrderWire: hlOrderWire, hlOrderAction: hlOrderAction, hlActionHash: hlActionHash,
    hlL1Typed: hlL1Typed, hlUserTyped: hlUserTyped, hlApproveAgent: hlApproveAgent, hlApproveBuilder: hlApproveBuilder, hlRate: hlRate,
    typedDigest: typedDigest, encType: encType, rsv: rsv, splitSig: splitSig,
    COW_SETTLEMENT: COW_SETTLEMENT, COW_RELAYER: COW_RELAYER, COW_API: COW_API, ORDER_TYPE: ORDER_TYPE,
    cowAppData: cowAppData, cowSellAmounts: cowSellAmounts, cowOrder: cowOrder, cowTyped: cowTyped,
    erc20Approve: erc20Approve, erc20Allowance: erc20Allowance, erc20Balance: erc20Balance
  });
})(typeof window !== 'undefined' ? window : globalThis);
