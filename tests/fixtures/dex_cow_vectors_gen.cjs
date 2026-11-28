const OB = require('@cowprotocol/sdk-order-book');
const C = require('@cowprotocol/sdk-contracts-ts');
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const big = (d) => BigInt(Math.floor(rnd() * 1e9) + 1) * 10n ** BigInt(Math.floor(rnd() * d));
const cases = [];
for (let i = 0; i < 60; i++) {
  const sell = big(18), buy = big(18), fee = i % 7 === 0 ? 0n : sell / BigInt(Math.floor(rnd() * 900) + 50);
  const slip = [0, 5, 50, 100, 300][i % 5], pbps = [0, 30, 25, 100, 1][i % 5], prot = [0, 0, 2, 0.3, 1.5][i % 5];
  const r = OB.getQuoteAmountsAndCosts({ orderParams: { kind: 'sell', sellAmount: String(sell), buyAmount: String(buy), feeAmount: String(fee) }, slippagePercentBps: slip, partnerFeeBps: pbps, protocolFeeBps: prot });
  cases.push({ q: { sellAmount: String(sell), buyAmount: String(buy), feeAmount: String(fee) }, slip, pbps, prot,
    sign: { sellAmount: String(r.amountsToSign.sellAmount), buyAmount: String(r.amountsToSign.buyAmount) },
    partner: String(r.costs.partnerFee.amount), protocol: String(r.costs.protocolFee.amount), expected: String(r.afterPartnerFees.buyAmount) });
}
console.log(JSON.stringify({ orderTypeHash: C.ORDER_TYPE_HASH, orderFields: C.ORDER_TYPE_FIELDS, cases }, null, 0));
