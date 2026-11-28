import json
from eth_account import Account
from hyperliquid.utils.signing import (sign_l1_action, sign_agent, sign_approve_builder_fee, order_request_to_order_wire,
    order_wires_to_order_action, action_hash, float_to_wire)
key="0x0123456789012345678901234567890123456789012345678901234567890123"
w=Account.from_key(key)
out={"key":key,"addr":w.address,"cases":[]}
def l1(name,action,nonce):
    sig=sign_l1_action(w,action,None,nonce,None,True)
    out["cases"].append({"name":name,"kind":"l1","action":action,"nonce":nonce,"hash":"0x"+action_hash(action,None,nonce,None).hex(),"sig":sig})
o1=order_request_to_order_wire({"coin":"BTC","is_buy":True,"sz":0.0123,"limit_px":96012.0,"order_type":{"limit":{"tif":"Gtc"}},"reduce_only":False},0)
l1("order_gtc_builder",order_wires_to_order_action([o1],{"b":"0xe9d4c279e2c6bbf170cbe5d54719aa6a4a0253d0","f":50}),1764360000000)
o2=order_request_to_order_wire({"coin":"ETH","is_buy":False,"sz":1.5,"limit_px":3012.5,"order_type":{"limit":{"tif":"Ioc"}},"reduce_only":True},1)
l1("order_ioc_reduce_nobuilder",order_wires_to_order_action([o2]),1764360000001)
o3=order_request_to_order_wire({"coin":"X","is_buy":True,"sz":120000,"limit_px":0.000123,"order_type":{"limit":{"tif":"Alo"}},"reduce_only":False},187)
l1("order_alo_big_asset",order_wires_to_order_action([o3],{"b":"0xe9d4c279e2c6bbf170cbe5d54719aa6a4a0253d0","f":50}),1764360000002)
l1("cancel",{"type":"cancel","cancels":[{"a":3,"o":123456789012}]},1764360000003)
l1("leverage",{"type":"updateLeverage","asset":5,"isCross":True,"leverage":10},1764360000004)
# user-signed
a={"type":"approveAgent","agentAddress":"0x1111111111111111111111111111111111111111","agentName":"entekhab","nonce":1764360000005,"signatureChainId":"0xa4b1"}
import copy
aa=copy.deepcopy(a); 
from hyperliquid.utils.signing import user_signed_payload, sign_inner
aa["hyperliquidChain"]="Mainnet"
types_agent=[{"name":"hyperliquidChain","type":"string"},{"name":"agentAddress","type":"address"},{"name":"agentName","type":"string"},{"name":"nonce","type":"uint64"}]
sig=sign_inner(w,user_signed_payload("HyperliquidTransaction:ApproveAgent",types_agent,aa))
out["cases"].append({"name":"approve_agent","kind":"user","action":aa,"sig":sig})
b={"type":"approveBuilderFee","maxFeeRate":"0.05%","builder":"0xe9d4c279e2c6bbf170cbe5d54719aa6a4a0253d0","nonce":1764360000006,"signatureChainId":"0x1","hyperliquidChain":"Mainnet"}
types_b=[{"name":"hyperliquidChain","type":"string"},{"name":"maxFeeRate","type":"string"},{"name":"builder","type":"address"},{"name":"nonce","type":"uint64"}]
sig=sign_inner(w,user_signed_payload("HyperliquidTransaction:ApproveBuilderFee",types_b,b))
out["cases"].append({"name":"approve_builder","kind":"user","action":b,"sig":sig})
out["wire"]=[[x,float_to_wire(x)] for x in [96012.0,0.0123,1.5,3012.5,0.000123,120000,1e-8,12.3456789,100.0]]
print(json.dumps(out,indent=1))
