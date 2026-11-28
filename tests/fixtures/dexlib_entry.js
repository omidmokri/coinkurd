import { secp256k1 } from '@noble/curves/secp256k1';
import { keccak_256 } from '@noble/hashes/sha3';
import { encode } from '@msgpack/msgpack';
const enc = new TextEncoder();
function hex(b){let s='0x';for(const x of b)s+=x.toString(16).padStart(2,'0');return s}
function unhex(h){h=h.replace(/^0x/,'');if(h.length%2||/[^0-9a-fA-F]/.test(h))throw new Error('bad hex');const o=new Uint8Array(h.length/2);for(let i=0;i<o.length;i++)o[i]=parseInt(h.substr(i*2,2),16);return o}
function kec(x){return keccak_256(typeof x==='string'?enc.encode(x):x)}
function addrOf(priv){const pub=secp256k1.getPublicKey(priv,false);return hex(kec(pub.slice(1)).slice(12))}
function sign(digest,priv){const s=secp256k1.sign(digest,priv,{lowS:true});return {r:s.r,s:s.s,v:27+s.recovery}}
function recover(digest,r,s,v){const sig=new secp256k1.Signature(BigInt(r),BigInt(s)).addRecoveryBit(v-27);const pub=sig.recoverPublicKey(digest).toRawBytes(false);return hex(kec(pub.slice(1)).slice(12))}
function newKey(){return secp256k1.utils.randomPrivateKey()}
const api = Object.freeze({ keccak: kec, hex, unhex, msgpack: (v)=>encode(v), addrOf, sign, recover, newKey });
Object.defineProperty(globalThis, 'EKDXLIB', { value: api, writable: false, configurable: false });
