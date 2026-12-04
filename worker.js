var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod2) => function __require() {
  try {
    return mod2 || (0, cb[__getOwnPropNames(cb)[0]])((mod2 = { exports: {} }).exports, mod2), mod2.exports;
  } catch (e) {
    throw mod2 = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod2, isNodeMode, target) => (target = mod2 != null ? __create(__getProtoOf(mod2)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod2 || !mod2.__esModule ? __defProp(target, "default", { value: mod2, enumerable: true }) : target,
  mod2
));

// ../../assets/account/merge.js
var require_merge = __commonJS({
  "../../assets/account/merge.js"(exports, module) {
    (function(root, factory) {
      if (typeof module === "object" && module.exports) module.exports = factory();
      else root.EKMerge = factory();
    })(typeof self !== "undefined" ? self : exports, function() {
      "use strict";
      var KEY_RE = /^(ek|ck|ekn|wl|ps)_[A-Za-z0-9_.:-]{1,80}$/;
      var SKIP_RE = /^(ek_sync|ek_acct|ek_gpu|ek_bf_gpu|ek_ar_test|ek_splash_|ek_ios_dismiss|ek_app_dismiss|ek_upd_seen|ek_uic$|ek_pro_px$|ek_reach$|ck_lang$|ek_pro_lang$)|_cache$/;
      var MAX_VALUE = 100 * 1024;
      var MAX_DEPTH = 6;
      function syncable(k) {
        return typeof k === "string" && KEY_RE.test(k) && !SKIP_RE.test(k);
      }
      function isObj(x) {
        return x !== null && typeof x === "object" && !Array.isArray(x);
      }
      function stable(x) {
        if (Array.isArray(x)) return "[" + x.map(stable).join(",") + "]";
        if (isObj(x)) return "{" + Object.keys(x).sort().map(function(k) {
          return JSON.stringify(k) + ":" + stable(x[k]);
        }).join(",") + "}";
        return JSON.stringify(x === void 0 ? null : x);
      }
      var ID_FIELDS = ["id", "uid", "key", "slug", "created", "at", "ts", "time"];
      function itemId(x) {
        if (isObj(x)) {
          for (var i = 0; i < ID_FIELDS.length; i++) {
            var v = x[ID_FIELDS[i]];
            if (typeof v === "string" || typeof v === "number" && isFinite(v)) return ID_FIELDS[i] + "\0" + v;
          }
        }
        return "v\0" + stable(x);
      }
      function uniteLists(newer, older) {
        var seen = /* @__PURE__ */ Object.create(null), out = [];
        function add(x) {
          var id = itemId(x);
          if (!seen[id]) {
            seen[id] = 1;
            out.push(x);
          }
        }
        newer.forEach(add);
        older.forEach(add);
        return out;
      }
      function mergeValues(newer, older, depth) {
        if (depth > MAX_DEPTH) return newer;
        if (Array.isArray(newer) && Array.isArray(older)) return uniteLists(newer, older);
        if (isObj(newer) && isObj(older)) {
          var out = {};
          Object.keys(older).forEach(function(k) {
            out[k] = older[k];
          });
          Object.keys(newer).forEach(function(k) {
            out[k] = Object.prototype.hasOwnProperty.call(older, k) ? mergeValues(newer[k], older[k], depth + 1) : newer[k];
          });
          return out;
        }
        return newer === void 0 ? older : newer;
      }
      function parse(s) {
        try {
          return { ok: true, v: JSON.parse(s) };
        } catch (e) {
          return { ok: false };
        }
      }
      function joinKey(a, b) {
        if (!a) return b;
        if (!b) return a;
        var an = a.t > b.t || a.t === b.t && String(a.v) >= String(b.v);
        var newer = an ? a : b, older = an ? b : a;
        if (newer.v === older.v) return newer;
        if (newer.v == null) return older.v == null ? newer : older;
        if (older.v == null) return newer;
        var pn = parse(newer.v), po = parse(older.v);
        if (pn.ok && po.ok && (Array.isArray(pn.v) && Array.isArray(po.v) || isObj(pn.v) && isObj(po.v))) {
          var s = JSON.stringify(mergeValues(pn.v, po.v, 0));
          if (s.length <= MAX_VALUE) return { v: s, t: Math.max(a.t, b.t) };
        }
        return newer;
      }
      function wins(c, s) {
        if (!s) return true;
        return c.t > s.t;
      }
      function fp(s) {
        if (s == null) return "";
        var h = 2166136261;
        for (var i = 0; i < s.length; i++) {
          h ^= s.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return (h >>> 0).toString(36) + "." + s.length.toString(36);
      }
      return {
        syncable,
        joinKey,
        wins,
        mergeValues,
        uniteLists,
        fp,
        stable,
        KEY_RE,
        SKIP_RE,
        MAX_VALUE
      };
    });
  }
});

// src/util.js
var enc = new TextEncoder();
var dec = new TextDecoder();
function b64u(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unb64u(s) {
  if (typeof s !== "string" || !/^[A-Za-z0-9_-]*={0,2}$/.test(s)) throw new Error("bad base64url");
  const t = s.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  const bin = atob(t + "===".slice((t.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function rand(n) {
  return crypto.getRandomValues(new Uint8Array(n));
}
function randId(n = 24) {
  return b64u(rand(n));
}
function hex(bytes) {
  return [...new Uint8Array(bytes)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function sha256(data) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", typeof data === "string" ? enc.encode(data) : data));
}
async function sha256hex(s) {
  return hex(await sha256(s));
}
async function hmac(keyBytes, data) {
  const k = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, typeof data === "string" ? enc.encode(data) : data));
}
function same(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  let r = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) | 0) ^ (b.charCodeAt(i) | 0);
  return r === 0;
}
function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
function cookies(req) {
  const out = /* @__PURE__ */ Object.create(null);
  for (const part of (req.headers.get("cookie") || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}
function setCookie(name, value, maxAge) {
  return `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}
var SEC = {
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
  "cross-origin-resource-policy": "same-site"
};
function maskEmail(e) {
  const [u, d] = e.split("@");
  return (u.length <= 2 ? u[0] + "*" : u.slice(0, 2) + "***") + "@" + d;
}
function shortAddr(a) {
  return a.slice(0, 6) + "\u2026" + a.slice(-4);
}

// src/store.js
var import_merge = __toESM(require_merge(), 1);
var SESSION_DAYS = 90;
var MAX_KEYS = 600;
var MAX_CHANGES = 80;
var SESSION_MAX_DAYS = 365;
var MAX_BYTES = 3 * 1024 * 1024;
var keyCache = null;
var keyFor = null;
async function dataKey(env) {
  if (keyCache && keyFor === env.DATA_KEY) return keyCache;
  const raw = unb64u(env.DATA_KEY || "");
  if (raw.length !== 32) throw new Error("DATA_KEY must be 32 random bytes, base64url");
  keyCache = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  keyFor = env.DATA_KEY;
  return keyCache;
}
async function seal(env, uid, k, text) {
  if (text == null) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: enc.encode(uid + "\0" + k) },
    await dataKey(env),
    enc.encode(text)
  );
  return b64u(iv) + "." + b64u(ct);
}
async function open(env, uid, k, box) {
  if (box == null) return null;
  const [iv, ct] = box.split(".");
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: unb64u(iv), additionalData: enc.encode(uid + "\0" + k) },
    await dataKey(env),
    unb64u(ct)
  );
  return dec.decode(pt);
}
async function limited(env, name, who2, max, seconds) {
  const k = name + ":" + (await sha256hex((env.DATA_KEY || "") + "|" + who2)).slice(0, 24);
  const now = Date.now();
  const r = await env.DB.prepare(
    `INSERT INTO rate(k,n,reset) VALUES(?1,1,?2) ON CONFLICT(k) DO UPDATE SET
       n = CASE WHEN rate.reset < ?3 THEN 1 ELSE rate.n + 1 END,
       reset = CASE WHEN rate.reset < ?3 THEN ?2 ELSE rate.reset END RETURNING n`
  ).bind(k, now + seconds * 1e3, now).first();
  return !r || r.n > max;
}
async function newFlow(env, kind, data, seconds) {
  const id = randId(24);
  await env.DB.prepare("INSERT INTO flows(id,kind,data,expires) VALUES(?1,?2,?3,?4)").bind(id, kind, JSON.stringify(data), Date.now() + seconds * 1e3).run();
  return id;
}
async function takeFlow(env, id, kind) {
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{32}$/.test(id)) return null;
  const r = await env.DB.prepare("DELETE FROM flows WHERE id=?1 RETURNING kind,data,expires").bind(id).first();
  if (!r || r.kind !== kind || r.expires < Date.now()) return null;
  return JSON.parse(r.data);
}
async function newSession(env, uid) {
  const token = randId(32), now = Date.now();
  await env.DB.prepare("INSERT INTO sessions(id,user_id,created,expires,seen) VALUES(?1,?2,?3,?4,?3)").bind(await sha256hex(token), uid, now, now + SESSION_DAYS * 864e5).run();
  return token;
}
async function session(env, token) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const id = await sha256hex(token), now = Date.now();
  const r = await env.DB.prepare("SELECT user_id,created,expires,seen FROM sessions WHERE id=?1").bind(id).first();
  if (!r || r.expires < now || now - r.created > SESSION_MAX_DAYS * 864e5) return null;
  if (now - r.seen > 864e5)
    await env.DB.prepare("UPDATE sessions SET seen=?2, expires=MIN(?3, created + ?4) WHERE id=?1").bind(id, now, now + SESSION_DAYS * 864e5, SESSION_MAX_DAYS * 864e5).run();
  return { id, uid: r.user_id };
}
async function endSession(env, sid) {
  await env.DB.prepare("DELETE FROM sessions WHERE id=?1").bind(sid).run();
}
async function endAllSessions(env, uid) {
  await env.DB.prepare("DELETE FROM sessions WHERE user_id=?1").bind(uid).run();
}
async function findIdentity(env, provider, subject) {
  const r = await env.DB.prepare("SELECT user_id FROM identities WHERE provider=?1 AND subject=?2").bind(provider, subject).first();
  return r ? r.user_id : null;
}
async function newUser(env) {
  const id = randId(16);
  await env.DB.prepare("INSERT INTO users(id,created,rev) VALUES(?1,?2,0)").bind(id, Date.now()).run();
  return id;
}
function addIdentity(env, uid, provider, subject, label) {
  return env.DB.prepare("INSERT OR IGNORE INTO identities(provider,subject,user_id,label,created) VALUES(?1,?2,?3,?4,?5)").bind(provider, subject, uid, String(label || "").slice(0, 80), Date.now());
}
async function identities(env, uid) {
  const r = await env.DB.prepare("SELECT provider,subject,label,created FROM identities WHERE user_id=?1 ORDER BY created").bind(uid).all();
  return Promise.all(r.results.map(async (x) => ({
    provider: x.provider,
    label: x.label,
    created: x.created,
    ref: (await sha256hex(x.provider + ":" + x.subject)).slice(0, 20),
    subject: x.subject
  })));
}
async function deleteUser(env, uid) {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM data WHERE user_id=?1").bind(uid),
    env.DB.prepare("DELETE FROM passkeys WHERE user_id=?1").bind(uid),
    env.DB.prepare("DELETE FROM identities WHERE user_id=?1").bind(uid),
    env.DB.prepare("DELETE FROM sessions WHERE user_id=?1").bind(uid),
    env.DB.prepare("DELETE FROM users WHERE id=?1").bind(uid)
  ]);
}
async function readData(env, uid, since) {
  const u = await env.DB.prepare("SELECT rev FROM users WHERE id=?1").bind(uid).first();
  const r = await env.DB.prepare("SELECT k,v,t,rev FROM data WHERE user_id=?1 AND rev>?2 ORDER BY rev").bind(uid, since).all();
  const items = [];
  for (const x of r.results) items.push({ k: x.k, v: await open(env, uid, x.k, x.v), t: x.t, rev: x.rev });
  return { rev: u ? u.rev : 0, items };
}
async function writeData(env, uid, changes) {
  if (!changes.length) return { applied: [], stale: [], quota: [] };
  const cur = await env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(size),0) AS b FROM data WHERE user_id=?1").bind(uid).first();
  const old = /* @__PURE__ */ new Map();
  const rows = await env.DB.prepare(`SELECT k,size,t,v IS NULL AS gone FROM data WHERE user_id=?1 AND k IN (${changes.map((_, i) => "?" + (i + 2)).join(",")})`).bind(uid, ...changes.map((c) => c.k)).all();
  for (const x of rows.results) old.set(x.k, x);
  let n = cur.n, b = cur.b;
  const ok = [], quota = [], nothing = [];
  for (const c of changes) {
    const o = old.get(c.k), size = c.v == null ? 0 : c.v.length * 2;
    if (c.v == null && !o) {
      nothing.push(c.k);
      continue;
    }
    const dn = o ? 0 : 1, db = size - (o && !o.gone ? o.size : 0);
    if (c.v != null && (n + dn > MAX_KEYS || b + db > MAX_BYTES)) {
      quota.push(c.k);
      continue;
    }
    if (o && c.t <= o.t) {
      ok.push(c);
      continue;
    }
    n += dn;
    b += db;
    ok.push(c);
  }
  const stmts = [env.DB.prepare("UPDATE users SET rev = rev + ?2 WHERE id=?1").bind(uid, ok.length)];
  for (let i = 0; i < ok.length; i++) {
    const c = ok[i];
    stmts.push(env.DB.prepare(
      `INSERT INTO data(user_id,k,v,t,rev,size) VALUES(?1,?2,?3,?4,(SELECT rev FROM users WHERE id=?1) - ?6,?5)
       ON CONFLICT(user_id,k) DO UPDATE SET v=excluded.v, t=excluded.t, rev=excluded.rev, size=excluded.size
       WHERE excluded.t > data.t`
    ).bind(uid, c.k, await seal(env, uid, c.k, c.v), c.t, c.v == null ? 0 : c.v.length * 2, ok.length - 1 - i));
  }
  const res = await env.DB.batch(stmts);
  const applied = [], staleKeys = [];
  for (let i = 0; i < ok.length; i++) (res[i + 1].meta.changes > 0 ? applied : staleKeys).push(ok[i].k);
  const stale = [];
  for (const k of staleKeys) {
    const r = await env.DB.prepare("SELECT v,t FROM data WHERE user_id=?1 AND k=?2").bind(uid, k).first();
    if (r) stale.push({ k, v: await open(env, uid, k, r.v), t: r.t });
  }
  return { applied: applied.concat(nothing), stale, quota };
}
async function joinUsers(env, into, from) {
  if (into === from) return;
  const a = await readData(env, into, -1), b = await readData(env, from, -1);
  const mine = new Map(a.items.map((x) => [x.k, x]));
  const changes = [];
  for (const x of b.items) {
    const j = import_merge.default.joinKey(mine.get(x.k) || null, { v: x.v, t: x.t });
    const m = mine.get(x.k);
    if (!m || m.v !== j.v) changes.push({ k: x.k, v: j.v, t: Math.max(j.t, m ? m.t + 1 : 0) });
  }
  await env.DB.batch([
    env.DB.prepare("UPDATE identities SET user_id=?1 WHERE user_id=?2").bind(into, from),
    env.DB.prepare("UPDATE passkeys SET user_id=?1 WHERE user_id=?2").bind(into, from),
    env.DB.prepare("DELETE FROM sessions WHERE user_id=?1").bind(from)
  ]);
  for (let i = 0; i < changes.length; i += 50) await writeData(env, into, changes.slice(i, i + 50));
  await deleteUser(env, from);
}
async function sweep(env) {
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM flows WHERE expires<?1").bind(now),
    env.DB.prepare("DELETE FROM sessions WHERE expires<?1").bind(now),
    env.DB.prepare("DELETE FROM rate WHERE reset<?1").bind(now)
  ]);
}

// src/cbor.js
function decodeCbor(bytes, start = 0) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = start;
  function need(n) {
    if (p + n > bytes.length) throw new Error("cbor: short");
  }
  function len(ai) {
    if (ai < 24) return ai;
    if (ai === 24) {
      need(1);
      return bytes[p++];
    }
    if (ai === 25) {
      need(2);
      const x = v.getUint16(p);
      p += 2;
      return x;
    }
    if (ai === 26) {
      need(4);
      const x = v.getUint32(p);
      p += 4;
      return x;
    }
    if (ai === 27) {
      need(8);
      const hi = v.getUint32(p), lo = v.getUint32(p + 4);
      p += 8;
      if (hi > 2097151) throw new Error("cbor: too big");
      return hi * 4294967296 + lo;
    }
    throw new Error("cbor: indefinite length not supported");
  }
  function item(depth) {
    if (depth > 16) throw new Error("cbor: too deep");
    need(1);
    const b = bytes[p++], mt = b >> 5, ai = b & 31;
    switch (mt) {
      case 0:
        return len(ai);
      case 1:
        return -1 - len(ai);
      case 2: {
        const n = len(ai);
        need(n);
        const s = bytes.slice(p, p + n);
        p += n;
        return s;
      }
      case 3: {
        const n = len(ai);
        need(n);
        const s = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(p, p + n));
        p += n;
        return s;
      }
      case 4: {
        const n = len(ai);
        if (n > 1e3) throw new Error("cbor: big array");
        const a = [];
        for (let i = 0; i < n; i++) a.push(item(depth + 1));
        return a;
      }
      case 5: {
        const n = len(ai);
        if (n > 1e3) throw new Error("cbor: big map");
        const m = /* @__PURE__ */ new Map();
        for (let i = 0; i < n; i++) {
          const k = item(depth + 1);
          m.set(k, item(depth + 1));
        }
        return m;
      }
      case 7:
        if (ai === 20) return false;
        if (ai === 21) return true;
        if (ai === 22) return null;
        if (ai === 23) return void 0;
        throw new Error("cbor: unsupported simple/float");
      default:
        throw new Error("cbor: unsupported major type " + mt);
    }
  }
  const value = item(0);
  return { value, end: p };
}

// src/webauthn.js
function parseClientData(b64, type, challenge, origins) {
  const raw = unb64u(b64);
  const c = JSON.parse(dec.decode(raw));
  if (c.type !== type) throw new Error("passkey: wrong type");
  if (typeof c.challenge !== "string" || c.challenge !== challenge) throw new Error("passkey: wrong challenge");
  if (!origins.includes(c.origin)) throw new Error("passkey: wrong origin");
  if (c.crossOrigin === true) throw new Error("passkey: cross-origin");
  return raw;
}
async function parseAuthData(ad, rpId) {
  if (ad.length < 37) throw new Error("passkey: short authData");
  const rpHash = await sha256(rpId);
  for (let i = 0; i < 32; i++) if (ad[i] !== rpHash[i]) throw new Error("passkey: wrong rpId");
  const flags = ad[32];
  if (!(flags & 1)) throw new Error("passkey: user not present");
  const counter = new DataView(ad.buffer, ad.byteOffset + 33, 4).getUint32(0);
  return { flags, counter, uv: !!(flags & 4) };
}
function coseToJwk(m) {
  if (!(m instanceof Map)) throw new Error("passkey: bad key");
  const kty = m.get(1), alg = m.get(3);
  if (kty === 2 && alg === -7 && m.get(-1) === 1) {
    const x = m.get(-2), y = m.get(-3);
    if (!(x instanceof Uint8Array) || !(y instanceof Uint8Array) || x.length !== 32 || y.length !== 32) throw new Error("passkey: bad EC key");
    return { alg: -7, jwk: { kty: "EC", crv: "P-256", x: b64u(x), y: b64u(y), ext: true } };
  }
  if (kty === 3 && alg === -257) {
    const n = m.get(-1), e = m.get(-2);
    if (!(n instanceof Uint8Array) || !(e instanceof Uint8Array) || n.length < 256) throw new Error("passkey: bad RSA key");
    return { alg: -257, jwk: { kty: "RSA", n: b64u(n), e: b64u(e), alg: "RS256", ext: true } };
  }
  throw new Error("passkey: unsupported algorithm");
}
function importKey(alg, jwk) {
  return alg === -7 ? crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]) : crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
}
function derToRaw(der) {
  let p = 0;
  if (der[p++] !== 48) throw new Error("passkey: bad signature");
  let l = der[p++];
  if (l & 128) p += l & 127;
  function int() {
    if (der[p++] !== 2) throw new Error("passkey: bad signature");
    let n = der[p++];
    let v = der.slice(p, p + n);
    p += n;
    while (v.length > 32 && v[0] === 0) v = v.slice(1);
    if (v.length > 32) throw new Error("passkey: bad signature");
    const o = new Uint8Array(32);
    o.set(v, 32 - v.length);
    return o;
  }
  return concat(int(), int());
}
async function verifyRegistration(cred, { challenge, origins, rpId }) {
  if (!cred || cred.type !== "public-key" || !cred.response) throw new Error("passkey: bad credential");
  parseClientData(cred.response.clientDataJSON, "webauthn.create", challenge, origins);
  const att = decodeCbor(unb64u(cred.response.attestationObject)).value;
  if (!(att instanceof Map)) throw new Error("passkey: bad attestation");
  const ad = att.get("authData");
  if (!(ad instanceof Uint8Array)) throw new Error("passkey: bad authData");
  const { flags, counter } = await parseAuthData(ad, rpId);
  if (!(flags & 64)) throw new Error("passkey: no credential data");
  let p = 37 + 16;
  const idLen = ad[p] << 8 | ad[p + 1];
  p += 2;
  if (idLen < 16 || idLen > 1023 || p + idLen > ad.length) throw new Error("passkey: bad credential id");
  const credId = b64u(ad.slice(p, p + idLen));
  p += idLen;
  if (credId !== b64u(unb64u(cred.rawId || cred.id))) throw new Error("passkey: id mismatch");
  const key = coseToJwk(decodeCbor(ad, p).value);
  await importKey(key.alg, key.jwk);
  return { credId, alg: key.alg, jwk: key.jwk, counter };
}
async function verifyAssertion(cred, stored, { challenge, origins, rpId }) {
  if (!cred || cred.type !== "public-key" || !cred.response) throw new Error("passkey: bad credential");
  const cdj = parseClientData(cred.response.clientDataJSON, "webauthn.get", challenge, origins);
  const ad = unb64u(cred.response.authenticatorData);
  const { counter } = await parseAuthData(ad, rpId);
  const sig = unb64u(cred.response.signature);
  const data = concat(ad, await sha256(cdj));
  const key = await importKey(stored.alg, JSON.parse(stored.jwk));
  const ok = stored.alg === -7 ? await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, derToRaw(sig), data) : await crypto.subtle.verify({ name: "RSASSA-PKCS1-v1_5" }, key, sig, data);
  if (!ok) throw new Error("passkey: bad signature");
  if ((counter > 0 || stored.counter > 0) && counter <= stored.counter) throw new Error("passkey: counter went back (cloned key?)");
  return { counter };
}

// node_modules/@noble/hashes/esm/crypto.js
var crypto2 = typeof globalThis === "object" && "crypto" in globalThis ? globalThis.crypto : void 0;

// node_modules/@noble/hashes/esm/utils.js
function isBytes(a) {
  return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array";
}
function anumber(n) {
  if (!Number.isSafeInteger(n) || n < 0)
    throw new Error("positive integer expected, got " + n);
}
function abytes(b, ...lengths) {
  if (!isBytes(b))
    throw new Error("Uint8Array expected");
  if (lengths.length > 0 && !lengths.includes(b.length))
    throw new Error("Uint8Array expected of length " + lengths + ", got length=" + b.length);
}
function ahash(h) {
  if (typeof h !== "function" || typeof h.create !== "function")
    throw new Error("Hash should be wrapped by utils.createHasher");
  anumber(h.outputLen);
  anumber(h.blockLen);
}
function aexists(instance, checkFinished = true) {
  if (instance.destroyed)
    throw new Error("Hash instance has been destroyed");
  if (checkFinished && instance.finished)
    throw new Error("Hash#digest() has already been called");
}
function aoutput(out, instance) {
  abytes(out);
  const min = instance.outputLen;
  if (out.length < min) {
    throw new Error("digestInto() expects output buffer of length at least " + min);
  }
}
function u32(arr) {
  return new Uint32Array(arr.buffer, arr.byteOffset, Math.floor(arr.byteLength / 4));
}
function clean(...arrays) {
  for (let i = 0; i < arrays.length; i++) {
    arrays[i].fill(0);
  }
}
function createView(arr) {
  return new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
}
function rotr(word, shift) {
  return word << 32 - shift | word >>> shift;
}
var isLE = /* @__PURE__ */ (() => new Uint8Array(new Uint32Array([287454020]).buffer)[0] === 68)();
function byteSwap(word) {
  return word << 24 & 4278190080 | word << 8 & 16711680 | word >>> 8 & 65280 | word >>> 24 & 255;
}
function byteSwap32(arr) {
  for (let i = 0; i < arr.length; i++) {
    arr[i] = byteSwap(arr[i]);
  }
  return arr;
}
var swap32IfBE = isLE ? (u) => u : byteSwap32;
var hasHexBuiltin = /* @__PURE__ */ (() => (
  // @ts-ignore
  typeof Uint8Array.from([]).toHex === "function" && typeof Uint8Array.fromHex === "function"
))();
var hexes = /* @__PURE__ */ Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
function bytesToHex(bytes) {
  abytes(bytes);
  if (hasHexBuiltin)
    return bytes.toHex();
  let hex2 = "";
  for (let i = 0; i < bytes.length; i++) {
    hex2 += hexes[bytes[i]];
  }
  return hex2;
}
var asciis = { _0: 48, _9: 57, A: 65, F: 70, a: 97, f: 102 };
function asciiToBase16(ch) {
  if (ch >= asciis._0 && ch <= asciis._9)
    return ch - asciis._0;
  if (ch >= asciis.A && ch <= asciis.F)
    return ch - (asciis.A - 10);
  if (ch >= asciis.a && ch <= asciis.f)
    return ch - (asciis.a - 10);
  return;
}
function hexToBytes(hex2) {
  if (typeof hex2 !== "string")
    throw new Error("hex string expected, got " + typeof hex2);
  if (hasHexBuiltin)
    return Uint8Array.fromHex(hex2);
  const hl = hex2.length;
  const al = hl / 2;
  if (hl % 2)
    throw new Error("hex string expected, got unpadded hex of length " + hl);
  const array = new Uint8Array(al);
  for (let ai = 0, hi = 0; ai < al; ai++, hi += 2) {
    const n1 = asciiToBase16(hex2.charCodeAt(hi));
    const n2 = asciiToBase16(hex2.charCodeAt(hi + 1));
    if (n1 === void 0 || n2 === void 0) {
      const char = hex2[hi] + hex2[hi + 1];
      throw new Error('hex string expected, got non-hex character "' + char + '" at index ' + hi);
    }
    array[ai] = n1 * 16 + n2;
  }
  return array;
}
function utf8ToBytes(str) {
  if (typeof str !== "string")
    throw new Error("string expected");
  return new Uint8Array(new TextEncoder().encode(str));
}
function toBytes(data) {
  if (typeof data === "string")
    data = utf8ToBytes(data);
  abytes(data);
  return data;
}
function concatBytes(...arrays) {
  let sum = 0;
  for (let i = 0; i < arrays.length; i++) {
    const a = arrays[i];
    abytes(a);
    sum += a.length;
  }
  const res = new Uint8Array(sum);
  for (let i = 0, pad = 0; i < arrays.length; i++) {
    const a = arrays[i];
    res.set(a, pad);
    pad += a.length;
  }
  return res;
}
var Hash = class {
};
function createHasher(hashCons) {
  const hashC = (msg) => hashCons().update(toBytes(msg)).digest();
  const tmp = hashCons();
  hashC.outputLen = tmp.outputLen;
  hashC.blockLen = tmp.blockLen;
  hashC.create = () => hashCons();
  return hashC;
}
function randomBytes(bytesLength = 32) {
  if (crypto2 && typeof crypto2.getRandomValues === "function") {
    return crypto2.getRandomValues(new Uint8Array(bytesLength));
  }
  if (crypto2 && typeof crypto2.randomBytes === "function") {
    return Uint8Array.from(crypto2.randomBytes(bytesLength));
  }
  throw new Error("crypto.getRandomValues must be defined");
}

// node_modules/@noble/hashes/esm/_md.js
function setBigUint64(view, byteOffset, value, isLE2) {
  if (typeof view.setBigUint64 === "function")
    return view.setBigUint64(byteOffset, value, isLE2);
  const _32n2 = BigInt(32);
  const _u32_max = BigInt(4294967295);
  const wh = Number(value >> _32n2 & _u32_max);
  const wl = Number(value & _u32_max);
  const h = isLE2 ? 4 : 0;
  const l = isLE2 ? 0 : 4;
  view.setUint32(byteOffset + h, wh, isLE2);
  view.setUint32(byteOffset + l, wl, isLE2);
}
function Chi(a, b, c) {
  return a & b ^ ~a & c;
}
function Maj(a, b, c) {
  return a & b ^ a & c ^ b & c;
}
var HashMD = class extends Hash {
  constructor(blockLen, outputLen, padOffset, isLE2) {
    super();
    this.finished = false;
    this.length = 0;
    this.pos = 0;
    this.destroyed = false;
    this.blockLen = blockLen;
    this.outputLen = outputLen;
    this.padOffset = padOffset;
    this.isLE = isLE2;
    this.buffer = new Uint8Array(blockLen);
    this.view = createView(this.buffer);
  }
  update(data) {
    aexists(this);
    data = toBytes(data);
    abytes(data);
    const { view, buffer, blockLen } = this;
    const len = data.length;
    for (let pos = 0; pos < len; ) {
      const take = Math.min(blockLen - this.pos, len - pos);
      if (take === blockLen) {
        const dataView = createView(data);
        for (; blockLen <= len - pos; pos += blockLen)
          this.process(dataView, pos);
        continue;
      }
      buffer.set(data.subarray(pos, pos + take), this.pos);
      this.pos += take;
      pos += take;
      if (this.pos === blockLen) {
        this.process(view, 0);
        this.pos = 0;
      }
    }
    this.length += data.length;
    this.roundClean();
    return this;
  }
  digestInto(out) {
    aexists(this);
    aoutput(out, this);
    this.finished = true;
    const { buffer, view, blockLen, isLE: isLE2 } = this;
    let { pos } = this;
    buffer[pos++] = 128;
    clean(this.buffer.subarray(pos));
    if (this.padOffset > blockLen - pos) {
      this.process(view, 0);
      pos = 0;
    }
    for (let i = pos; i < blockLen; i++)
      buffer[i] = 0;
    setBigUint64(view, blockLen - 8, BigInt(this.length * 8), isLE2);
    this.process(view, 0);
    const oview = createView(out);
    const len = this.outputLen;
    if (len % 4)
      throw new Error("_sha2: outputLen should be aligned to 32bit");
    const outLen = len / 4;
    const state = this.get();
    if (outLen > state.length)
      throw new Error("_sha2: outputLen bigger than state");
    for (let i = 0; i < outLen; i++)
      oview.setUint32(4 * i, state[i], isLE2);
  }
  digest() {
    const { buffer, outputLen } = this;
    this.digestInto(buffer);
    const res = buffer.slice(0, outputLen);
    this.destroy();
    return res;
  }
  _cloneInto(to) {
    to || (to = new this.constructor());
    to.set(...this.get());
    const { blockLen, buffer, length, finished, destroyed, pos } = this;
    to.destroyed = destroyed;
    to.finished = finished;
    to.length = length;
    to.pos = pos;
    if (length % blockLen)
      to.buffer.set(buffer);
    return to;
  }
  clone() {
    return this._cloneInto();
  }
};
var SHA256_IV = /* @__PURE__ */ Uint32Array.from([
  1779033703,
  3144134277,
  1013904242,
  2773480762,
  1359893119,
  2600822924,
  528734635,
  1541459225
]);

// node_modules/@noble/hashes/esm/_u64.js
var U32_MASK64 = /* @__PURE__ */ BigInt(2 ** 32 - 1);
var _32n = /* @__PURE__ */ BigInt(32);
function fromBig(n, le = false) {
  if (le)
    return { h: Number(n & U32_MASK64), l: Number(n >> _32n & U32_MASK64) };
  return { h: Number(n >> _32n & U32_MASK64) | 0, l: Number(n & U32_MASK64) | 0 };
}
function split(lst, le = false) {
  const len = lst.length;
  let Ah = new Uint32Array(len);
  let Al = new Uint32Array(len);
  for (let i = 0; i < len; i++) {
    const { h, l } = fromBig(lst[i], le);
    [Ah[i], Al[i]] = [h, l];
  }
  return [Ah, Al];
}
var rotlSH = (h, l, s) => h << s | l >>> 32 - s;
var rotlSL = (h, l, s) => l << s | h >>> 32 - s;
var rotlBH = (h, l, s) => l << s - 32 | h >>> 64 - s;
var rotlBL = (h, l, s) => h << s - 32 | l >>> 64 - s;

// node_modules/@noble/hashes/esm/sha2.js
var SHA256_K = /* @__PURE__ */ Uint32Array.from([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]);
var SHA256_W = /* @__PURE__ */ new Uint32Array(64);
var SHA256 = class extends HashMD {
  constructor(outputLen = 32) {
    super(64, outputLen, 8, false);
    this.A = SHA256_IV[0] | 0;
    this.B = SHA256_IV[1] | 0;
    this.C = SHA256_IV[2] | 0;
    this.D = SHA256_IV[3] | 0;
    this.E = SHA256_IV[4] | 0;
    this.F = SHA256_IV[5] | 0;
    this.G = SHA256_IV[6] | 0;
    this.H = SHA256_IV[7] | 0;
  }
  get() {
    const { A, B, C, D, E, F, G, H } = this;
    return [A, B, C, D, E, F, G, H];
  }
  // prettier-ignore
  set(A, B, C, D, E, F, G, H) {
    this.A = A | 0;
    this.B = B | 0;
    this.C = C | 0;
    this.D = D | 0;
    this.E = E | 0;
    this.F = F | 0;
    this.G = G | 0;
    this.H = H | 0;
  }
  process(view, offset) {
    for (let i = 0; i < 16; i++, offset += 4)
      SHA256_W[i] = view.getUint32(offset, false);
    for (let i = 16; i < 64; i++) {
      const W15 = SHA256_W[i - 15];
      const W2 = SHA256_W[i - 2];
      const s0 = rotr(W15, 7) ^ rotr(W15, 18) ^ W15 >>> 3;
      const s1 = rotr(W2, 17) ^ rotr(W2, 19) ^ W2 >>> 10;
      SHA256_W[i] = s1 + SHA256_W[i - 7] + s0 + SHA256_W[i - 16] | 0;
    }
    let { A, B, C, D, E, F, G, H } = this;
    for (let i = 0; i < 64; i++) {
      const sigma1 = rotr(E, 6) ^ rotr(E, 11) ^ rotr(E, 25);
      const T1 = H + sigma1 + Chi(E, F, G) + SHA256_K[i] + SHA256_W[i] | 0;
      const sigma0 = rotr(A, 2) ^ rotr(A, 13) ^ rotr(A, 22);
      const T2 = sigma0 + Maj(A, B, C) | 0;
      H = G;
      G = F;
      F = E;
      E = D + T1 | 0;
      D = C;
      C = B;
      B = A;
      A = T1 + T2 | 0;
    }
    A = A + this.A | 0;
    B = B + this.B | 0;
    C = C + this.C | 0;
    D = D + this.D | 0;
    E = E + this.E | 0;
    F = F + this.F | 0;
    G = G + this.G | 0;
    H = H + this.H | 0;
    this.set(A, B, C, D, E, F, G, H);
  }
  roundClean() {
    clean(SHA256_W);
  }
  destroy() {
    this.set(0, 0, 0, 0, 0, 0, 0, 0);
    clean(this.buffer);
  }
};
var sha2562 = /* @__PURE__ */ createHasher(() => new SHA256());

// node_modules/@noble/hashes/esm/hmac.js
var HMAC = class extends Hash {
  constructor(hash, _key) {
    super();
    this.finished = false;
    this.destroyed = false;
    ahash(hash);
    const key = toBytes(_key);
    this.iHash = hash.create();
    if (typeof this.iHash.update !== "function")
      throw new Error("Expected instance of class which extends utils.Hash");
    this.blockLen = this.iHash.blockLen;
    this.outputLen = this.iHash.outputLen;
    const blockLen = this.blockLen;
    const pad = new Uint8Array(blockLen);
    pad.set(key.length > blockLen ? hash.create().update(key).digest() : key);
    for (let i = 0; i < pad.length; i++)
      pad[i] ^= 54;
    this.iHash.update(pad);
    this.oHash = hash.create();
    for (let i = 0; i < pad.length; i++)
      pad[i] ^= 54 ^ 92;
    this.oHash.update(pad);
    clean(pad);
  }
  update(buf) {
    aexists(this);
    this.iHash.update(buf);
    return this;
  }
  digestInto(out) {
    aexists(this);
    abytes(out, this.outputLen);
    this.finished = true;
    this.iHash.digestInto(out);
    this.oHash.update(out);
    this.oHash.digestInto(out);
    this.destroy();
  }
  digest() {
    const out = new Uint8Array(this.oHash.outputLen);
    this.digestInto(out);
    return out;
  }
  _cloneInto(to) {
    to || (to = Object.create(Object.getPrototypeOf(this), {}));
    const { oHash, iHash, finished, destroyed, blockLen, outputLen } = this;
    to = to;
    to.finished = finished;
    to.destroyed = destroyed;
    to.blockLen = blockLen;
    to.outputLen = outputLen;
    to.oHash = oHash._cloneInto(to.oHash);
    to.iHash = iHash._cloneInto(to.iHash);
    return to;
  }
  clone() {
    return this._cloneInto();
  }
  destroy() {
    this.destroyed = true;
    this.oHash.destroy();
    this.iHash.destroy();
  }
};
var hmac2 = (hash, key, message2) => new HMAC(hash, key).update(message2).digest();
hmac2.create = (hash, key) => new HMAC(hash, key);

// node_modules/@noble/curves/esm/utils.js
var _0n = /* @__PURE__ */ BigInt(0);
var _1n = /* @__PURE__ */ BigInt(1);
function _abool2(value, title = "") {
  if (typeof value !== "boolean") {
    const prefix = title && `"${title}"`;
    throw new Error(prefix + "expected boolean, got type=" + typeof value);
  }
  return value;
}
function _abytes2(value, length, title = "") {
  const bytes = isBytes(value);
  const len = value?.length;
  const needsLen = length !== void 0;
  if (!bytes || needsLen && len !== length) {
    const prefix = title && `"${title}" `;
    const ofLen = needsLen ? ` of length ${length}` : "";
    const got = bytes ? `length=${len}` : `type=${typeof value}`;
    throw new Error(prefix + "expected Uint8Array" + ofLen + ", got " + got);
  }
  return value;
}
function numberToHexUnpadded(num) {
  const hex2 = num.toString(16);
  return hex2.length & 1 ? "0" + hex2 : hex2;
}
function hexToNumber(hex2) {
  if (typeof hex2 !== "string")
    throw new Error("hex string expected, got " + typeof hex2);
  return hex2 === "" ? _0n : BigInt("0x" + hex2);
}
function bytesToNumberBE(bytes) {
  return hexToNumber(bytesToHex(bytes));
}
function bytesToNumberLE(bytes) {
  abytes(bytes);
  return hexToNumber(bytesToHex(Uint8Array.from(bytes).reverse()));
}
function numberToBytesBE(n, len) {
  return hexToBytes(n.toString(16).padStart(len * 2, "0"));
}
function numberToBytesLE(n, len) {
  return numberToBytesBE(n, len).reverse();
}
function ensureBytes(title, hex2, expectedLength) {
  let res;
  if (typeof hex2 === "string") {
    try {
      res = hexToBytes(hex2);
    } catch (e) {
      throw new Error(title + " must be hex string or Uint8Array, cause: " + e);
    }
  } else if (isBytes(hex2)) {
    res = Uint8Array.from(hex2);
  } else {
    throw new Error(title + " must be hex string or Uint8Array");
  }
  const len = res.length;
  if (typeof expectedLength === "number" && len !== expectedLength)
    throw new Error(title + " of length " + expectedLength + " expected, got " + len);
  return res;
}
var isPosBig = (n) => typeof n === "bigint" && _0n <= n;
function inRange(n, min, max) {
  return isPosBig(n) && isPosBig(min) && isPosBig(max) && min <= n && n < max;
}
function aInRange(title, n, min, max) {
  if (!inRange(n, min, max))
    throw new Error("expected valid " + title + ": " + min + " <= n < " + max + ", got " + n);
}
function bitLen(n) {
  let len;
  for (len = 0; n > _0n; n >>= _1n, len += 1)
    ;
  return len;
}
var bitMask = (n) => (_1n << BigInt(n)) - _1n;
function createHmacDrbg(hashLen, qByteLen, hmacFn) {
  if (typeof hashLen !== "number" || hashLen < 2)
    throw new Error("hashLen must be a number");
  if (typeof qByteLen !== "number" || qByteLen < 2)
    throw new Error("qByteLen must be a number");
  if (typeof hmacFn !== "function")
    throw new Error("hmacFn must be a function");
  const u8n = (len) => new Uint8Array(len);
  const u8of = (byte) => Uint8Array.of(byte);
  let v = u8n(hashLen);
  let k = u8n(hashLen);
  let i = 0;
  const reset = () => {
    v.fill(1);
    k.fill(0);
    i = 0;
  };
  const h = (...b) => hmacFn(k, v, ...b);
  const reseed = (seed = u8n(0)) => {
    k = h(u8of(0), seed);
    v = h();
    if (seed.length === 0)
      return;
    k = h(u8of(1), seed);
    v = h();
  };
  const gen2 = () => {
    if (i++ >= 1e3)
      throw new Error("drbg: tried 1000 values");
    let len = 0;
    const out = [];
    while (len < qByteLen) {
      v = h();
      const sl = v.slice();
      out.push(sl);
      len += v.length;
    }
    return concatBytes(...out);
  };
  const genUntil = (seed, pred) => {
    reset();
    reseed(seed);
    let res = void 0;
    while (!(res = pred(gen2())))
      reseed();
    reset();
    return res;
  };
  return genUntil;
}
function _validateObject(object, fields, optFields = {}) {
  if (!object || typeof object !== "object")
    throw new Error("expected valid options object");
  function checkField(fieldName, expectedType, isOpt) {
    const val = object[fieldName];
    if (isOpt && val === void 0)
      return;
    const current = typeof val;
    if (current !== expectedType || val === null)
      throw new Error(`param "${fieldName}" is invalid: expected ${expectedType}, got ${current}`);
  }
  Object.entries(fields).forEach(([k, v]) => checkField(k, v, false));
  Object.entries(optFields).forEach(([k, v]) => checkField(k, v, true));
}
function memoized(fn) {
  const map = /* @__PURE__ */ new WeakMap();
  return (arg, ...args) => {
    const val = map.get(arg);
    if (val !== void 0)
      return val;
    const computed = fn(arg, ...args);
    map.set(arg, computed);
    return computed;
  };
}

// node_modules/@noble/curves/esm/abstract/modular.js
var _0n2 = BigInt(0);
var _1n2 = BigInt(1);
var _2n = /* @__PURE__ */ BigInt(2);
var _3n = /* @__PURE__ */ BigInt(3);
var _4n = /* @__PURE__ */ BigInt(4);
var _5n = /* @__PURE__ */ BigInt(5);
var _7n = /* @__PURE__ */ BigInt(7);
var _8n = /* @__PURE__ */ BigInt(8);
var _9n = /* @__PURE__ */ BigInt(9);
var _16n = /* @__PURE__ */ BigInt(16);
function mod(a, b) {
  const result = a % b;
  return result >= _0n2 ? result : b + result;
}
function pow2(x, power, modulo) {
  let res = x;
  while (power-- > _0n2) {
    res *= res;
    res %= modulo;
  }
  return res;
}
function invert(number, modulo) {
  if (number === _0n2)
    throw new Error("invert: expected non-zero number");
  if (modulo <= _0n2)
    throw new Error("invert: expected positive modulus, got " + modulo);
  let a = mod(number, modulo);
  let b = modulo;
  let x = _0n2, y = _1n2, u = _1n2, v = _0n2;
  while (a !== _0n2) {
    const q = b / a;
    const r = b % a;
    const m = x - u * q;
    const n = y - v * q;
    b = a, a = r, x = u, y = v, u = m, v = n;
  }
  const gcd = b;
  if (gcd !== _1n2)
    throw new Error("invert: does not exist");
  return mod(x, modulo);
}
function assertIsSquare(Fp, root, n) {
  if (!Fp.eql(Fp.sqr(root), n))
    throw new Error("Cannot find square root");
}
function sqrt3mod4(Fp, n) {
  const p1div4 = (Fp.ORDER + _1n2) / _4n;
  const root = Fp.pow(n, p1div4);
  assertIsSquare(Fp, root, n);
  return root;
}
function sqrt5mod8(Fp, n) {
  const p5div8 = (Fp.ORDER - _5n) / _8n;
  const n2 = Fp.mul(n, _2n);
  const v = Fp.pow(n2, p5div8);
  const nv = Fp.mul(n, v);
  const i = Fp.mul(Fp.mul(nv, _2n), v);
  const root = Fp.mul(nv, Fp.sub(i, Fp.ONE));
  assertIsSquare(Fp, root, n);
  return root;
}
function sqrt9mod16(P) {
  const Fp_ = Field(P);
  const tn = tonelliShanks(P);
  const c1 = tn(Fp_, Fp_.neg(Fp_.ONE));
  const c2 = tn(Fp_, c1);
  const c3 = tn(Fp_, Fp_.neg(c1));
  const c4 = (P + _7n) / _16n;
  return (Fp, n) => {
    let tv1 = Fp.pow(n, c4);
    let tv2 = Fp.mul(tv1, c1);
    const tv3 = Fp.mul(tv1, c2);
    const tv4 = Fp.mul(tv1, c3);
    const e1 = Fp.eql(Fp.sqr(tv2), n);
    const e2 = Fp.eql(Fp.sqr(tv3), n);
    tv1 = Fp.cmov(tv1, tv2, e1);
    tv2 = Fp.cmov(tv4, tv3, e2);
    const e3 = Fp.eql(Fp.sqr(tv2), n);
    const root = Fp.cmov(tv1, tv2, e3);
    assertIsSquare(Fp, root, n);
    return root;
  };
}
function tonelliShanks(P) {
  if (P < _3n)
    throw new Error("sqrt is not defined for small field");
  let Q = P - _1n2;
  let S = 0;
  while (Q % _2n === _0n2) {
    Q /= _2n;
    S++;
  }
  let Z = _2n;
  const _Fp = Field(P);
  while (FpLegendre(_Fp, Z) === 1) {
    if (Z++ > 1e3)
      throw new Error("Cannot find square root: probably non-prime P");
  }
  if (S === 1)
    return sqrt3mod4;
  let cc = _Fp.pow(Z, Q);
  const Q1div2 = (Q + _1n2) / _2n;
  return function tonelliSlow(Fp, n) {
    if (Fp.is0(n))
      return n;
    if (FpLegendre(Fp, n) !== 1)
      throw new Error("Cannot find square root");
    let M = S;
    let c = Fp.mul(Fp.ONE, cc);
    let t = Fp.pow(n, Q);
    let R = Fp.pow(n, Q1div2);
    while (!Fp.eql(t, Fp.ONE)) {
      if (Fp.is0(t))
        return Fp.ZERO;
      let i = 1;
      let t_tmp = Fp.sqr(t);
      while (!Fp.eql(t_tmp, Fp.ONE)) {
        i++;
        t_tmp = Fp.sqr(t_tmp);
        if (i === M)
          throw new Error("Cannot find square root");
      }
      const exponent = _1n2 << BigInt(M - i - 1);
      const b = Fp.pow(c, exponent);
      M = i;
      c = Fp.sqr(b);
      t = Fp.mul(t, c);
      R = Fp.mul(R, b);
    }
    return R;
  };
}
function FpSqrt(P) {
  if (P % _4n === _3n)
    return sqrt3mod4;
  if (P % _8n === _5n)
    return sqrt5mod8;
  if (P % _16n === _9n)
    return sqrt9mod16(P);
  return tonelliShanks(P);
}
var FIELD_FIELDS = [
  "create",
  "isValid",
  "is0",
  "neg",
  "inv",
  "sqrt",
  "sqr",
  "eql",
  "add",
  "sub",
  "mul",
  "pow",
  "div",
  "addN",
  "subN",
  "mulN",
  "sqrN"
];
function validateField(field) {
  const initial = {
    ORDER: "bigint",
    MASK: "bigint",
    BYTES: "number",
    BITS: "number"
  };
  const opts = FIELD_FIELDS.reduce((map, val) => {
    map[val] = "function";
    return map;
  }, initial);
  _validateObject(field, opts);
  return field;
}
function FpPow(Fp, num, power) {
  if (power < _0n2)
    throw new Error("invalid exponent, negatives unsupported");
  if (power === _0n2)
    return Fp.ONE;
  if (power === _1n2)
    return num;
  let p = Fp.ONE;
  let d = num;
  while (power > _0n2) {
    if (power & _1n2)
      p = Fp.mul(p, d);
    d = Fp.sqr(d);
    power >>= _1n2;
  }
  return p;
}
function FpInvertBatch(Fp, nums, passZero = false) {
  const inverted = new Array(nums.length).fill(passZero ? Fp.ZERO : void 0);
  const multipliedAcc = nums.reduce((acc, num, i) => {
    if (Fp.is0(num))
      return acc;
    inverted[i] = acc;
    return Fp.mul(acc, num);
  }, Fp.ONE);
  const invertedAcc = Fp.inv(multipliedAcc);
  nums.reduceRight((acc, num, i) => {
    if (Fp.is0(num))
      return acc;
    inverted[i] = Fp.mul(acc, inverted[i]);
    return Fp.mul(acc, num);
  }, invertedAcc);
  return inverted;
}
function FpLegendre(Fp, n) {
  const p1mod2 = (Fp.ORDER - _1n2) / _2n;
  const powered = Fp.pow(n, p1mod2);
  const yes = Fp.eql(powered, Fp.ONE);
  const zero = Fp.eql(powered, Fp.ZERO);
  const no = Fp.eql(powered, Fp.neg(Fp.ONE));
  if (!yes && !zero && !no)
    throw new Error("invalid Legendre symbol result");
  return yes ? 1 : zero ? 0 : -1;
}
function nLength(n, nBitLength) {
  if (nBitLength !== void 0)
    anumber(nBitLength);
  const _nBitLength = nBitLength !== void 0 ? nBitLength : n.toString(2).length;
  const nByteLength = Math.ceil(_nBitLength / 8);
  return { nBitLength: _nBitLength, nByteLength };
}
function Field(ORDER, bitLenOrOpts, isLE2 = false, opts = {}) {
  if (ORDER <= _0n2)
    throw new Error("invalid field: expected ORDER > 0, got " + ORDER);
  let _nbitLength = void 0;
  let _sqrt = void 0;
  let modFromBytes = false;
  let allowedLengths = void 0;
  if (typeof bitLenOrOpts === "object" && bitLenOrOpts != null) {
    if (opts.sqrt || isLE2)
      throw new Error("cannot specify opts in two arguments");
    const _opts = bitLenOrOpts;
    if (_opts.BITS)
      _nbitLength = _opts.BITS;
    if (_opts.sqrt)
      _sqrt = _opts.sqrt;
    if (typeof _opts.isLE === "boolean")
      isLE2 = _opts.isLE;
    if (typeof _opts.modFromBytes === "boolean")
      modFromBytes = _opts.modFromBytes;
    allowedLengths = _opts.allowedLengths;
  } else {
    if (typeof bitLenOrOpts === "number")
      _nbitLength = bitLenOrOpts;
    if (opts.sqrt)
      _sqrt = opts.sqrt;
  }
  const { nBitLength: BITS, nByteLength: BYTES } = nLength(ORDER, _nbitLength);
  if (BYTES > 2048)
    throw new Error("invalid field: expected ORDER of <= 2048 bytes");
  let sqrtP;
  const f = Object.freeze({
    ORDER,
    isLE: isLE2,
    BITS,
    BYTES,
    MASK: bitMask(BITS),
    ZERO: _0n2,
    ONE: _1n2,
    allowedLengths,
    create: (num) => mod(num, ORDER),
    isValid: (num) => {
      if (typeof num !== "bigint")
        throw new Error("invalid field element: expected bigint, got " + typeof num);
      return _0n2 <= num && num < ORDER;
    },
    is0: (num) => num === _0n2,
    // is valid and invertible
    isValidNot0: (num) => !f.is0(num) && f.isValid(num),
    isOdd: (num) => (num & _1n2) === _1n2,
    neg: (num) => mod(-num, ORDER),
    eql: (lhs, rhs) => lhs === rhs,
    sqr: (num) => mod(num * num, ORDER),
    add: (lhs, rhs) => mod(lhs + rhs, ORDER),
    sub: (lhs, rhs) => mod(lhs - rhs, ORDER),
    mul: (lhs, rhs) => mod(lhs * rhs, ORDER),
    pow: (num, power) => FpPow(f, num, power),
    div: (lhs, rhs) => mod(lhs * invert(rhs, ORDER), ORDER),
    // Same as above, but doesn't normalize
    sqrN: (num) => num * num,
    addN: (lhs, rhs) => lhs + rhs,
    subN: (lhs, rhs) => lhs - rhs,
    mulN: (lhs, rhs) => lhs * rhs,
    inv: (num) => invert(num, ORDER),
    sqrt: _sqrt || ((n) => {
      if (!sqrtP)
        sqrtP = FpSqrt(ORDER);
      return sqrtP(f, n);
    }),
    toBytes: (num) => isLE2 ? numberToBytesLE(num, BYTES) : numberToBytesBE(num, BYTES),
    fromBytes: (bytes, skipValidation = true) => {
      if (allowedLengths) {
        if (!allowedLengths.includes(bytes.length) || bytes.length > BYTES) {
          throw new Error("Field.fromBytes: expected " + allowedLengths + " bytes, got " + bytes.length);
        }
        const padded = new Uint8Array(BYTES);
        padded.set(bytes, isLE2 ? 0 : padded.length - bytes.length);
        bytes = padded;
      }
      if (bytes.length !== BYTES)
        throw new Error("Field.fromBytes: expected " + BYTES + " bytes, got " + bytes.length);
      let scalar = isLE2 ? bytesToNumberLE(bytes) : bytesToNumberBE(bytes);
      if (modFromBytes)
        scalar = mod(scalar, ORDER);
      if (!skipValidation) {
        if (!f.isValid(scalar))
          throw new Error("invalid field element: outside of range 0..ORDER");
      }
      return scalar;
    },
    // TODO: we don't need it here, move out to separate fn
    invertBatch: (lst) => FpInvertBatch(f, lst),
    // We can't move this out because Fp6, Fp12 implement it
    // and it's unclear what to return in there.
    cmov: (a, b, c) => c ? b : a
  });
  return Object.freeze(f);
}
function getFieldBytesLength(fieldOrder) {
  if (typeof fieldOrder !== "bigint")
    throw new Error("field order must be bigint");
  const bitLength = fieldOrder.toString(2).length;
  return Math.ceil(bitLength / 8);
}
function getMinHashLength(fieldOrder) {
  const length = getFieldBytesLength(fieldOrder);
  return length + Math.ceil(length / 2);
}
function mapHashToField(key, fieldOrder, isLE2 = false) {
  const len = key.length;
  const fieldLen = getFieldBytesLength(fieldOrder);
  const minLen = getMinHashLength(fieldOrder);
  if (len < 16 || len < minLen || len > 1024)
    throw new Error("expected " + minLen + "-1024 bytes of input, got " + len);
  const num = isLE2 ? bytesToNumberLE(key) : bytesToNumberBE(key);
  const reduced = mod(num, fieldOrder - _1n2) + _1n2;
  return isLE2 ? numberToBytesLE(reduced, fieldLen) : numberToBytesBE(reduced, fieldLen);
}

// node_modules/@noble/curves/esm/abstract/curve.js
var _0n3 = BigInt(0);
var _1n3 = BigInt(1);
function negateCt(condition, item) {
  const neg = item.negate();
  return condition ? neg : item;
}
function normalizeZ(c, points) {
  const invertedZs = FpInvertBatch(c.Fp, points.map((p) => p.Z));
  return points.map((p, i) => c.fromAffine(p.toAffine(invertedZs[i])));
}
function validateW(W, bits) {
  if (!Number.isSafeInteger(W) || W <= 0 || W > bits)
    throw new Error("invalid window size, expected [1.." + bits + "], got W=" + W);
}
function calcWOpts(W, scalarBits) {
  validateW(W, scalarBits);
  const windows = Math.ceil(scalarBits / W) + 1;
  const windowSize = 2 ** (W - 1);
  const maxNumber = 2 ** W;
  const mask = bitMask(W);
  const shiftBy = BigInt(W);
  return { windows, windowSize, mask, maxNumber, shiftBy };
}
function calcOffsets(n, window, wOpts) {
  const { windowSize, mask, maxNumber, shiftBy } = wOpts;
  let wbits = Number(n & mask);
  let nextN = n >> shiftBy;
  if (wbits > windowSize) {
    wbits -= maxNumber;
    nextN += _1n3;
  }
  const offsetStart = window * windowSize;
  const offset = offsetStart + Math.abs(wbits) - 1;
  const isZero = wbits === 0;
  const isNeg = wbits < 0;
  const isNegF = window % 2 !== 0;
  const offsetF = offsetStart;
  return { nextN, offset, isZero, isNeg, isNegF, offsetF };
}
function validateMSMPoints(points, c) {
  if (!Array.isArray(points))
    throw new Error("array expected");
  points.forEach((p, i) => {
    if (!(p instanceof c))
      throw new Error("invalid point at index " + i);
  });
}
function validateMSMScalars(scalars, field) {
  if (!Array.isArray(scalars))
    throw new Error("array of scalars expected");
  scalars.forEach((s, i) => {
    if (!field.isValid(s))
      throw new Error("invalid scalar at index " + i);
  });
}
var pointPrecomputes = /* @__PURE__ */ new WeakMap();
var pointWindowSizes = /* @__PURE__ */ new WeakMap();
function getW(P) {
  return pointWindowSizes.get(P) || 1;
}
function assert0(n) {
  if (n !== _0n3)
    throw new Error("invalid wNAF");
}
var wNAF = class {
  // Parametrized with a given Point class (not individual point)
  constructor(Point, bits) {
    this.BASE = Point.BASE;
    this.ZERO = Point.ZERO;
    this.Fn = Point.Fn;
    this.bits = bits;
  }
  // non-const time multiplication ladder
  _unsafeLadder(elm, n, p = this.ZERO) {
    let d = elm;
    while (n > _0n3) {
      if (n & _1n3)
        p = p.add(d);
      d = d.double();
      n >>= _1n3;
    }
    return p;
  }
  /**
   * Creates a wNAF precomputation window. Used for caching.
   * Default window size is set by `utils.precompute()` and is equal to 8.
   * Number of precomputed points depends on the curve size:
   * 2^(𝑊−1) * (Math.ceil(𝑛 / 𝑊) + 1), where:
   * - 𝑊 is the window size
   * - 𝑛 is the bitlength of the curve order.
   * For a 256-bit curve and window size 8, the number of precomputed points is 128 * 33 = 4224.
   * @param point Point instance
   * @param W window size
   * @returns precomputed point tables flattened to a single array
   */
  precomputeWindow(point, W) {
    const { windows, windowSize } = calcWOpts(W, this.bits);
    const points = [];
    let p = point;
    let base = p;
    for (let window = 0; window < windows; window++) {
      base = p;
      points.push(base);
      for (let i = 1; i < windowSize; i++) {
        base = base.add(p);
        points.push(base);
      }
      p = base.double();
    }
    return points;
  }
  /**
   * Implements ec multiplication using precomputed tables and w-ary non-adjacent form.
   * More compact implementation:
   * https://github.com/paulmillr/noble-secp256k1/blob/47cb1669b6e506ad66b35fe7d76132ae97465da2/index.ts#L502-L541
   * @returns real and fake (for const-time) points
   */
  wNAF(W, precomputes, n) {
    if (!this.Fn.isValid(n))
      throw new Error("invalid scalar");
    let p = this.ZERO;
    let f = this.BASE;
    const wo = calcWOpts(W, this.bits);
    for (let window = 0; window < wo.windows; window++) {
      const { nextN, offset, isZero, isNeg, isNegF, offsetF } = calcOffsets(n, window, wo);
      n = nextN;
      if (isZero) {
        f = f.add(negateCt(isNegF, precomputes[offsetF]));
      } else {
        p = p.add(negateCt(isNeg, precomputes[offset]));
      }
    }
    assert0(n);
    return { p, f };
  }
  /**
   * Implements ec unsafe (non const-time) multiplication using precomputed tables and w-ary non-adjacent form.
   * @param acc accumulator point to add result of multiplication
   * @returns point
   */
  wNAFUnsafe(W, precomputes, n, acc = this.ZERO) {
    const wo = calcWOpts(W, this.bits);
    for (let window = 0; window < wo.windows; window++) {
      if (n === _0n3)
        break;
      const { nextN, offset, isZero, isNeg } = calcOffsets(n, window, wo);
      n = nextN;
      if (isZero) {
        continue;
      } else {
        const item = precomputes[offset];
        acc = acc.add(isNeg ? item.negate() : item);
      }
    }
    assert0(n);
    return acc;
  }
  getPrecomputes(W, point, transform) {
    let comp = pointPrecomputes.get(point);
    if (!comp) {
      comp = this.precomputeWindow(point, W);
      if (W !== 1) {
        if (typeof transform === "function")
          comp = transform(comp);
        pointPrecomputes.set(point, comp);
      }
    }
    return comp;
  }
  cached(point, scalar, transform) {
    const W = getW(point);
    return this.wNAF(W, this.getPrecomputes(W, point, transform), scalar);
  }
  unsafe(point, scalar, transform, prev) {
    const W = getW(point);
    if (W === 1)
      return this._unsafeLadder(point, scalar, prev);
    return this.wNAFUnsafe(W, this.getPrecomputes(W, point, transform), scalar, prev);
  }
  // We calculate precomputes for elliptic curve point multiplication
  // using windowed method. This specifies window size and
  // stores precomputed values. Usually only base point would be precomputed.
  createCache(P, W) {
    validateW(W, this.bits);
    pointWindowSizes.set(P, W);
    pointPrecomputes.delete(P);
  }
  hasCache(elm) {
    return getW(elm) !== 1;
  }
};
function mulEndoUnsafe(Point, point, k1, k2) {
  let acc = point;
  let p1 = Point.ZERO;
  let p2 = Point.ZERO;
  while (k1 > _0n3 || k2 > _0n3) {
    if (k1 & _1n3)
      p1 = p1.add(acc);
    if (k2 & _1n3)
      p2 = p2.add(acc);
    acc = acc.double();
    k1 >>= _1n3;
    k2 >>= _1n3;
  }
  return { p1, p2 };
}
function pippenger(c, fieldN, points, scalars) {
  validateMSMPoints(points, c);
  validateMSMScalars(scalars, fieldN);
  const plength = points.length;
  const slength = scalars.length;
  if (plength !== slength)
    throw new Error("arrays of points and scalars must have equal length");
  const zero = c.ZERO;
  const wbits = bitLen(BigInt(plength));
  let windowSize = 1;
  if (wbits > 12)
    windowSize = wbits - 3;
  else if (wbits > 4)
    windowSize = wbits - 2;
  else if (wbits > 0)
    windowSize = 2;
  const MASK = bitMask(windowSize);
  const buckets = new Array(Number(MASK) + 1).fill(zero);
  const lastBits = Math.floor((fieldN.BITS - 1) / windowSize) * windowSize;
  let sum = zero;
  for (let i = lastBits; i >= 0; i -= windowSize) {
    buckets.fill(zero);
    for (let j = 0; j < slength; j++) {
      const scalar = scalars[j];
      const wbits2 = Number(scalar >> BigInt(i) & MASK);
      buckets[wbits2] = buckets[wbits2].add(points[j]);
    }
    let resI = zero;
    for (let j = buckets.length - 1, sumI = zero; j > 0; j--) {
      sumI = sumI.add(buckets[j]);
      resI = resI.add(sumI);
    }
    sum = sum.add(resI);
    if (i !== 0)
      for (let j = 0; j < windowSize; j++)
        sum = sum.double();
  }
  return sum;
}
function createField(order, field, isLE2) {
  if (field) {
    if (field.ORDER !== order)
      throw new Error("Field.ORDER must match order: Fp == p, Fn == n");
    validateField(field);
    return field;
  } else {
    return Field(order, { isLE: isLE2 });
  }
}
function _createCurveFields(type, CURVE, curveOpts = {}, FpFnLE) {
  if (FpFnLE === void 0)
    FpFnLE = type === "edwards";
  if (!CURVE || typeof CURVE !== "object")
    throw new Error(`expected valid ${type} CURVE object`);
  for (const p of ["p", "n", "h"]) {
    const val = CURVE[p];
    if (!(typeof val === "bigint" && val > _0n3))
      throw new Error(`CURVE.${p} must be positive bigint`);
  }
  const Fp = createField(CURVE.p, curveOpts.Fp, FpFnLE);
  const Fn = createField(CURVE.n, curveOpts.Fn, FpFnLE);
  const _b = type === "weierstrass" ? "b" : "d";
  const params = ["Gx", "Gy", "a", _b];
  for (const p of params) {
    if (!Fp.isValid(CURVE[p]))
      throw new Error(`CURVE.${p} must be valid field element of CURVE.Fp`);
  }
  CURVE = Object.freeze(Object.assign({}, CURVE));
  return { CURVE, Fp, Fn };
}

// node_modules/@noble/curves/esm/abstract/weierstrass.js
var divNearest = (num, den) => (num + (num >= 0 ? den : -den) / _2n2) / den;
function _splitEndoScalar(k, basis, n) {
  const [[a1, b1], [a2, b2]] = basis;
  const c1 = divNearest(b2 * k, n);
  const c2 = divNearest(-b1 * k, n);
  let k1 = k - c1 * a1 - c2 * a2;
  let k2 = -c1 * b1 - c2 * b2;
  const k1neg = k1 < _0n4;
  const k2neg = k2 < _0n4;
  if (k1neg)
    k1 = -k1;
  if (k2neg)
    k2 = -k2;
  const MAX_NUM = bitMask(Math.ceil(bitLen(n) / 2)) + _1n4;
  if (k1 < _0n4 || k1 >= MAX_NUM || k2 < _0n4 || k2 >= MAX_NUM) {
    throw new Error("splitScalar (endomorphism): failed, k=" + k);
  }
  return { k1neg, k1, k2neg, k2 };
}
function validateSigFormat(format) {
  if (!["compact", "recovered", "der"].includes(format))
    throw new Error('Signature format must be "compact", "recovered", or "der"');
  return format;
}
function validateSigOpts(opts, def) {
  const optsn = {};
  for (let optName of Object.keys(def)) {
    optsn[optName] = opts[optName] === void 0 ? def[optName] : opts[optName];
  }
  _abool2(optsn.lowS, "lowS");
  _abool2(optsn.prehash, "prehash");
  if (optsn.format !== void 0)
    validateSigFormat(optsn.format);
  return optsn;
}
var DERErr = class extends Error {
  constructor(m = "") {
    super(m);
  }
};
var DER = {
  // asn.1 DER encoding utils
  Err: DERErr,
  // Basic building block is TLV (Tag-Length-Value)
  _tlv: {
    encode: (tag, data) => {
      const { Err: E } = DER;
      if (tag < 0 || tag > 256)
        throw new E("tlv.encode: wrong tag");
      if (data.length & 1)
        throw new E("tlv.encode: unpadded data");
      const dataLen = data.length / 2;
      const len = numberToHexUnpadded(dataLen);
      if (len.length / 2 & 128)
        throw new E("tlv.encode: long form length too big");
      const lenLen = dataLen > 127 ? numberToHexUnpadded(len.length / 2 | 128) : "";
      const t = numberToHexUnpadded(tag);
      return t + lenLen + len + data;
    },
    // v - value, l - left bytes (unparsed)
    decode(tag, data) {
      const { Err: E } = DER;
      let pos = 0;
      if (tag < 0 || tag > 256)
        throw new E("tlv.encode: wrong tag");
      if (data.length < 2 || data[pos++] !== tag)
        throw new E("tlv.decode: wrong tlv");
      const first = data[pos++];
      const isLong = !!(first & 128);
      let length = 0;
      if (!isLong)
        length = first;
      else {
        const lenLen = first & 127;
        if (!lenLen)
          throw new E("tlv.decode(long): indefinite length not supported");
        if (lenLen > 4)
          throw new E("tlv.decode(long): byte length is too big");
        const lengthBytes = data.subarray(pos, pos + lenLen);
        if (lengthBytes.length !== lenLen)
          throw new E("tlv.decode: length bytes not complete");
        if (lengthBytes[0] === 0)
          throw new E("tlv.decode(long): zero leftmost byte");
        for (const b of lengthBytes)
          length = length << 8 | b;
        pos += lenLen;
        if (length < 128)
          throw new E("tlv.decode(long): not minimal encoding");
      }
      const v = data.subarray(pos, pos + length);
      if (v.length !== length)
        throw new E("tlv.decode: wrong value length");
      return { v, l: data.subarray(pos + length) };
    }
  },
  // https://crypto.stackexchange.com/a/57734 Leftmost bit of first byte is 'negative' flag,
  // since we always use positive integers here. It must always be empty:
  // - add zero byte if exists
  // - if next byte doesn't have a flag, leading zero is not allowed (minimal encoding)
  _int: {
    encode(num) {
      const { Err: E } = DER;
      if (num < _0n4)
        throw new E("integer: negative integers are not allowed");
      let hex2 = numberToHexUnpadded(num);
      if (Number.parseInt(hex2[0], 16) & 8)
        hex2 = "00" + hex2;
      if (hex2.length & 1)
        throw new E("unexpected DER parsing assertion: unpadded hex");
      return hex2;
    },
    decode(data) {
      const { Err: E } = DER;
      if (data[0] & 128)
        throw new E("invalid signature integer: negative");
      if (data[0] === 0 && !(data[1] & 128))
        throw new E("invalid signature integer: unnecessary leading zero");
      return bytesToNumberBE(data);
    }
  },
  toSig(hex2) {
    const { Err: E, _int: int, _tlv: tlv } = DER;
    const data = ensureBytes("signature", hex2);
    const { v: seqBytes, l: seqLeftBytes } = tlv.decode(48, data);
    if (seqLeftBytes.length)
      throw new E("invalid signature: left bytes after parsing");
    const { v: rBytes, l: rLeftBytes } = tlv.decode(2, seqBytes);
    const { v: sBytes, l: sLeftBytes } = tlv.decode(2, rLeftBytes);
    if (sLeftBytes.length)
      throw new E("invalid signature: left bytes after parsing");
    return { r: int.decode(rBytes), s: int.decode(sBytes) };
  },
  hexFromSig(sig) {
    const { _tlv: tlv, _int: int } = DER;
    const rs = tlv.encode(2, int.encode(sig.r));
    const ss = tlv.encode(2, int.encode(sig.s));
    const seq = rs + ss;
    return tlv.encode(48, seq);
  }
};
var _0n4 = BigInt(0);
var _1n4 = BigInt(1);
var _2n2 = BigInt(2);
var _3n2 = BigInt(3);
var _4n2 = BigInt(4);
function _normFnElement(Fn, key) {
  const { BYTES: expected } = Fn;
  let num;
  if (typeof key === "bigint") {
    num = key;
  } else {
    let bytes = ensureBytes("private key", key);
    try {
      num = Fn.fromBytes(bytes);
    } catch (error) {
      throw new Error(`invalid private key: expected ui8a of size ${expected}, got ${typeof key}`);
    }
  }
  if (!Fn.isValidNot0(num))
    throw new Error("invalid private key: out of range [1..N-1]");
  return num;
}
function weierstrassN(params, extraOpts = {}) {
  const validated = _createCurveFields("weierstrass", params, extraOpts);
  const { Fp, Fn } = validated;
  let CURVE = validated.CURVE;
  const { h: cofactor, n: CURVE_ORDER } = CURVE;
  _validateObject(extraOpts, {}, {
    allowInfinityPoint: "boolean",
    clearCofactor: "function",
    isTorsionFree: "function",
    fromBytes: "function",
    toBytes: "function",
    endo: "object",
    wrapPrivateKey: "boolean"
  });
  const { endo } = extraOpts;
  if (endo) {
    if (!Fp.is0(CURVE.a) || typeof endo.beta !== "bigint" || !Array.isArray(endo.basises)) {
      throw new Error('invalid endo: expected "beta": bigint and "basises": array');
    }
  }
  const lengths = getWLengths(Fp, Fn);
  function assertCompressionIsSupported() {
    if (!Fp.isOdd)
      throw new Error("compression is not supported: Field does not have .isOdd()");
  }
  function pointToBytes(_c, point, isCompressed) {
    const { x, y } = point.toAffine();
    const bx = Fp.toBytes(x);
    _abool2(isCompressed, "isCompressed");
    if (isCompressed) {
      assertCompressionIsSupported();
      const hasEvenY = !Fp.isOdd(y);
      return concatBytes(pprefix(hasEvenY), bx);
    } else {
      return concatBytes(Uint8Array.of(4), bx, Fp.toBytes(y));
    }
  }
  function pointFromBytes(bytes) {
    _abytes2(bytes, void 0, "Point");
    const { publicKey: comp, publicKeyUncompressed: uncomp } = lengths;
    const length = bytes.length;
    const head = bytes[0];
    const tail = bytes.subarray(1);
    if (length === comp && (head === 2 || head === 3)) {
      const x = Fp.fromBytes(tail);
      if (!Fp.isValid(x))
        throw new Error("bad point: is not on curve, wrong x");
      const y2 = weierstrassEquation(x);
      let y;
      try {
        y = Fp.sqrt(y2);
      } catch (sqrtError) {
        const err = sqrtError instanceof Error ? ": " + sqrtError.message : "";
        throw new Error("bad point: is not on curve, sqrt error" + err);
      }
      assertCompressionIsSupported();
      const isYOdd = Fp.isOdd(y);
      const isHeadOdd = (head & 1) === 1;
      if (isHeadOdd !== isYOdd)
        y = Fp.neg(y);
      return { x, y };
    } else if (length === uncomp && head === 4) {
      const L = Fp.BYTES;
      const x = Fp.fromBytes(tail.subarray(0, L));
      const y = Fp.fromBytes(tail.subarray(L, L * 2));
      if (!isValidXY(x, y))
        throw new Error("bad point: is not on curve");
      return { x, y };
    } else {
      throw new Error(`bad point: got length ${length}, expected compressed=${comp} or uncompressed=${uncomp}`);
    }
  }
  const encodePoint = extraOpts.toBytes || pointToBytes;
  const decodePoint = extraOpts.fromBytes || pointFromBytes;
  function weierstrassEquation(x) {
    const x2 = Fp.sqr(x);
    const x3 = Fp.mul(x2, x);
    return Fp.add(Fp.add(x3, Fp.mul(x, CURVE.a)), CURVE.b);
  }
  function isValidXY(x, y) {
    const left = Fp.sqr(y);
    const right = weierstrassEquation(x);
    return Fp.eql(left, right);
  }
  if (!isValidXY(CURVE.Gx, CURVE.Gy))
    throw new Error("bad curve params: generator point");
  const _4a3 = Fp.mul(Fp.pow(CURVE.a, _3n2), _4n2);
  const _27b2 = Fp.mul(Fp.sqr(CURVE.b), BigInt(27));
  if (Fp.is0(Fp.add(_4a3, _27b2)))
    throw new Error("bad curve params: a or b");
  function acoord(title, n, banZero = false) {
    if (!Fp.isValid(n) || banZero && Fp.is0(n))
      throw new Error(`bad point coordinate ${title}`);
    return n;
  }
  function aprjpoint(other) {
    if (!(other instanceof Point))
      throw new Error("ProjectivePoint expected");
  }
  function splitEndoScalarN(k) {
    if (!endo || !endo.basises)
      throw new Error("no endo");
    return _splitEndoScalar(k, endo.basises, Fn.ORDER);
  }
  const toAffineMemo = memoized((p, iz) => {
    const { X, Y, Z } = p;
    if (Fp.eql(Z, Fp.ONE))
      return { x: X, y: Y };
    const is0 = p.is0();
    if (iz == null)
      iz = is0 ? Fp.ONE : Fp.inv(Z);
    const x = Fp.mul(X, iz);
    const y = Fp.mul(Y, iz);
    const zz = Fp.mul(Z, iz);
    if (is0)
      return { x: Fp.ZERO, y: Fp.ZERO };
    if (!Fp.eql(zz, Fp.ONE))
      throw new Error("invZ was invalid");
    return { x, y };
  });
  const assertValidMemo = memoized((p) => {
    if (p.is0()) {
      if (extraOpts.allowInfinityPoint && !Fp.is0(p.Y))
        return;
      throw new Error("bad point: ZERO");
    }
    const { x, y } = p.toAffine();
    if (!Fp.isValid(x) || !Fp.isValid(y))
      throw new Error("bad point: x or y not field elements");
    if (!isValidXY(x, y))
      throw new Error("bad point: equation left != right");
    if (!p.isTorsionFree())
      throw new Error("bad point: not in prime-order subgroup");
    return true;
  });
  function finishEndo(endoBeta, k1p, k2p, k1neg, k2neg) {
    k2p = new Point(Fp.mul(k2p.X, endoBeta), k2p.Y, k2p.Z);
    k1p = negateCt(k1neg, k1p);
    k2p = negateCt(k2neg, k2p);
    return k1p.add(k2p);
  }
  class Point {
    /** Does NOT validate if the point is valid. Use `.assertValidity()`. */
    constructor(X, Y, Z) {
      this.X = acoord("x", X);
      this.Y = acoord("y", Y, true);
      this.Z = acoord("z", Z);
      Object.freeze(this);
    }
    static CURVE() {
      return CURVE;
    }
    /** Does NOT validate if the point is valid. Use `.assertValidity()`. */
    static fromAffine(p) {
      const { x, y } = p || {};
      if (!p || !Fp.isValid(x) || !Fp.isValid(y))
        throw new Error("invalid affine point");
      if (p instanceof Point)
        throw new Error("projective point not allowed");
      if (Fp.is0(x) && Fp.is0(y))
        return Point.ZERO;
      return new Point(x, y, Fp.ONE);
    }
    static fromBytes(bytes) {
      const P = Point.fromAffine(decodePoint(_abytes2(bytes, void 0, "point")));
      P.assertValidity();
      return P;
    }
    static fromHex(hex2) {
      return Point.fromBytes(ensureBytes("pointHex", hex2));
    }
    get x() {
      return this.toAffine().x;
    }
    get y() {
      return this.toAffine().y;
    }
    /**
     *
     * @param windowSize
     * @param isLazy true will defer table computation until the first multiplication
     * @returns
     */
    precompute(windowSize = 8, isLazy = true) {
      wnaf.createCache(this, windowSize);
      if (!isLazy)
        this.multiply(_3n2);
      return this;
    }
    // TODO: return `this`
    /** A point on curve is valid if it conforms to equation. */
    assertValidity() {
      assertValidMemo(this);
    }
    hasEvenY() {
      const { y } = this.toAffine();
      if (!Fp.isOdd)
        throw new Error("Field doesn't support isOdd");
      return !Fp.isOdd(y);
    }
    /** Compare one point to another. */
    equals(other) {
      aprjpoint(other);
      const { X: X1, Y: Y1, Z: Z1 } = this;
      const { X: X2, Y: Y2, Z: Z2 } = other;
      const U1 = Fp.eql(Fp.mul(X1, Z2), Fp.mul(X2, Z1));
      const U2 = Fp.eql(Fp.mul(Y1, Z2), Fp.mul(Y2, Z1));
      return U1 && U2;
    }
    /** Flips point to one corresponding to (x, -y) in Affine coordinates. */
    negate() {
      return new Point(this.X, Fp.neg(this.Y), this.Z);
    }
    // Renes-Costello-Batina exception-free doubling formula.
    // There is 30% faster Jacobian formula, but it is not complete.
    // https://eprint.iacr.org/2015/1060, algorithm 3
    // Cost: 8M + 3S + 3*a + 2*b3 + 15add.
    double() {
      const { a, b } = CURVE;
      const b3 = Fp.mul(b, _3n2);
      const { X: X1, Y: Y1, Z: Z1 } = this;
      let X3 = Fp.ZERO, Y3 = Fp.ZERO, Z3 = Fp.ZERO;
      let t0 = Fp.mul(X1, X1);
      let t1 = Fp.mul(Y1, Y1);
      let t2 = Fp.mul(Z1, Z1);
      let t3 = Fp.mul(X1, Y1);
      t3 = Fp.add(t3, t3);
      Z3 = Fp.mul(X1, Z1);
      Z3 = Fp.add(Z3, Z3);
      X3 = Fp.mul(a, Z3);
      Y3 = Fp.mul(b3, t2);
      Y3 = Fp.add(X3, Y3);
      X3 = Fp.sub(t1, Y3);
      Y3 = Fp.add(t1, Y3);
      Y3 = Fp.mul(X3, Y3);
      X3 = Fp.mul(t3, X3);
      Z3 = Fp.mul(b3, Z3);
      t2 = Fp.mul(a, t2);
      t3 = Fp.sub(t0, t2);
      t3 = Fp.mul(a, t3);
      t3 = Fp.add(t3, Z3);
      Z3 = Fp.add(t0, t0);
      t0 = Fp.add(Z3, t0);
      t0 = Fp.add(t0, t2);
      t0 = Fp.mul(t0, t3);
      Y3 = Fp.add(Y3, t0);
      t2 = Fp.mul(Y1, Z1);
      t2 = Fp.add(t2, t2);
      t0 = Fp.mul(t2, t3);
      X3 = Fp.sub(X3, t0);
      Z3 = Fp.mul(t2, t1);
      Z3 = Fp.add(Z3, Z3);
      Z3 = Fp.add(Z3, Z3);
      return new Point(X3, Y3, Z3);
    }
    // Renes-Costello-Batina exception-free addition formula.
    // There is 30% faster Jacobian formula, but it is not complete.
    // https://eprint.iacr.org/2015/1060, algorithm 1
    // Cost: 12M + 0S + 3*a + 3*b3 + 23add.
    add(other) {
      aprjpoint(other);
      const { X: X1, Y: Y1, Z: Z1 } = this;
      const { X: X2, Y: Y2, Z: Z2 } = other;
      let X3 = Fp.ZERO, Y3 = Fp.ZERO, Z3 = Fp.ZERO;
      const a = CURVE.a;
      const b3 = Fp.mul(CURVE.b, _3n2);
      let t0 = Fp.mul(X1, X2);
      let t1 = Fp.mul(Y1, Y2);
      let t2 = Fp.mul(Z1, Z2);
      let t3 = Fp.add(X1, Y1);
      let t4 = Fp.add(X2, Y2);
      t3 = Fp.mul(t3, t4);
      t4 = Fp.add(t0, t1);
      t3 = Fp.sub(t3, t4);
      t4 = Fp.add(X1, Z1);
      let t5 = Fp.add(X2, Z2);
      t4 = Fp.mul(t4, t5);
      t5 = Fp.add(t0, t2);
      t4 = Fp.sub(t4, t5);
      t5 = Fp.add(Y1, Z1);
      X3 = Fp.add(Y2, Z2);
      t5 = Fp.mul(t5, X3);
      X3 = Fp.add(t1, t2);
      t5 = Fp.sub(t5, X3);
      Z3 = Fp.mul(a, t4);
      X3 = Fp.mul(b3, t2);
      Z3 = Fp.add(X3, Z3);
      X3 = Fp.sub(t1, Z3);
      Z3 = Fp.add(t1, Z3);
      Y3 = Fp.mul(X3, Z3);
      t1 = Fp.add(t0, t0);
      t1 = Fp.add(t1, t0);
      t2 = Fp.mul(a, t2);
      t4 = Fp.mul(b3, t4);
      t1 = Fp.add(t1, t2);
      t2 = Fp.sub(t0, t2);
      t2 = Fp.mul(a, t2);
      t4 = Fp.add(t4, t2);
      t0 = Fp.mul(t1, t4);
      Y3 = Fp.add(Y3, t0);
      t0 = Fp.mul(t5, t4);
      X3 = Fp.mul(t3, X3);
      X3 = Fp.sub(X3, t0);
      t0 = Fp.mul(t3, t1);
      Z3 = Fp.mul(t5, Z3);
      Z3 = Fp.add(Z3, t0);
      return new Point(X3, Y3, Z3);
    }
    subtract(other) {
      return this.add(other.negate());
    }
    is0() {
      return this.equals(Point.ZERO);
    }
    /**
     * Constant time multiplication.
     * Uses wNAF method. Windowed method may be 10% faster,
     * but takes 2x longer to generate and consumes 2x memory.
     * Uses precomputes when available.
     * Uses endomorphism for Koblitz curves.
     * @param scalar by which the point would be multiplied
     * @returns New point
     */
    multiply(scalar) {
      const { endo: endo2 } = extraOpts;
      if (!Fn.isValidNot0(scalar))
        throw new Error("invalid scalar: out of range");
      let point, fake;
      const mul = (n) => wnaf.cached(this, n, (p) => normalizeZ(Point, p));
      if (endo2) {
        const { k1neg, k1, k2neg, k2 } = splitEndoScalarN(scalar);
        const { p: k1p, f: k1f } = mul(k1);
        const { p: k2p, f: k2f } = mul(k2);
        fake = k1f.add(k2f);
        point = finishEndo(endo2.beta, k1p, k2p, k1neg, k2neg);
      } else {
        const { p, f } = mul(scalar);
        point = p;
        fake = f;
      }
      return normalizeZ(Point, [point, fake])[0];
    }
    /**
     * Non-constant-time multiplication. Uses double-and-add algorithm.
     * It's faster, but should only be used when you don't care about
     * an exposed secret key e.g. sig verification, which works over *public* keys.
     */
    multiplyUnsafe(sc) {
      const { endo: endo2 } = extraOpts;
      const p = this;
      if (!Fn.isValid(sc))
        throw new Error("invalid scalar: out of range");
      if (sc === _0n4 || p.is0())
        return Point.ZERO;
      if (sc === _1n4)
        return p;
      if (wnaf.hasCache(this))
        return this.multiply(sc);
      if (endo2) {
        const { k1neg, k1, k2neg, k2 } = splitEndoScalarN(sc);
        const { p1, p2 } = mulEndoUnsafe(Point, p, k1, k2);
        return finishEndo(endo2.beta, p1, p2, k1neg, k2neg);
      } else {
        return wnaf.unsafe(p, sc);
      }
    }
    multiplyAndAddUnsafe(Q, a, b) {
      const sum = this.multiplyUnsafe(a).add(Q.multiplyUnsafe(b));
      return sum.is0() ? void 0 : sum;
    }
    /**
     * Converts Projective point to affine (x, y) coordinates.
     * @param invertedZ Z^-1 (inverted zero) - optional, precomputation is useful for invertBatch
     */
    toAffine(invertedZ) {
      return toAffineMemo(this, invertedZ);
    }
    /**
     * Checks whether Point is free of torsion elements (is in prime subgroup).
     * Always torsion-free for cofactor=1 curves.
     */
    isTorsionFree() {
      const { isTorsionFree } = extraOpts;
      if (cofactor === _1n4)
        return true;
      if (isTorsionFree)
        return isTorsionFree(Point, this);
      return wnaf.unsafe(this, CURVE_ORDER).is0();
    }
    clearCofactor() {
      const { clearCofactor } = extraOpts;
      if (cofactor === _1n4)
        return this;
      if (clearCofactor)
        return clearCofactor(Point, this);
      return this.multiplyUnsafe(cofactor);
    }
    isSmallOrder() {
      return this.multiplyUnsafe(cofactor).is0();
    }
    toBytes(isCompressed = true) {
      _abool2(isCompressed, "isCompressed");
      this.assertValidity();
      return encodePoint(Point, this, isCompressed);
    }
    toHex(isCompressed = true) {
      return bytesToHex(this.toBytes(isCompressed));
    }
    toString() {
      return `<Point ${this.is0() ? "ZERO" : this.toHex()}>`;
    }
    // TODO: remove
    get px() {
      return this.X;
    }
    get py() {
      return this.X;
    }
    get pz() {
      return this.Z;
    }
    toRawBytes(isCompressed = true) {
      return this.toBytes(isCompressed);
    }
    _setWindowSize(windowSize) {
      this.precompute(windowSize);
    }
    static normalizeZ(points) {
      return normalizeZ(Point, points);
    }
    static msm(points, scalars) {
      return pippenger(Point, Fn, points, scalars);
    }
    static fromPrivateKey(privateKey) {
      return Point.BASE.multiply(_normFnElement(Fn, privateKey));
    }
  }
  Point.BASE = new Point(CURVE.Gx, CURVE.Gy, Fp.ONE);
  Point.ZERO = new Point(Fp.ZERO, Fp.ONE, Fp.ZERO);
  Point.Fp = Fp;
  Point.Fn = Fn;
  const bits = Fn.BITS;
  const wnaf = new wNAF(Point, extraOpts.endo ? Math.ceil(bits / 2) : bits);
  Point.BASE.precompute(8);
  return Point;
}
function pprefix(hasEvenY) {
  return Uint8Array.of(hasEvenY ? 2 : 3);
}
function getWLengths(Fp, Fn) {
  return {
    secretKey: Fn.BYTES,
    publicKey: 1 + Fp.BYTES,
    publicKeyUncompressed: 1 + 2 * Fp.BYTES,
    publicKeyHasPrefix: true,
    signature: 2 * Fn.BYTES
  };
}
function ecdh(Point, ecdhOpts = {}) {
  const { Fn } = Point;
  const randomBytes_ = ecdhOpts.randomBytes || randomBytes;
  const lengths = Object.assign(getWLengths(Point.Fp, Fn), { seed: getMinHashLength(Fn.ORDER) });
  function isValidSecretKey(secretKey) {
    try {
      return !!_normFnElement(Fn, secretKey);
    } catch (error) {
      return false;
    }
  }
  function isValidPublicKey(publicKey, isCompressed) {
    const { publicKey: comp, publicKeyUncompressed } = lengths;
    try {
      const l = publicKey.length;
      if (isCompressed === true && l !== comp)
        return false;
      if (isCompressed === false && l !== publicKeyUncompressed)
        return false;
      return !!Point.fromBytes(publicKey);
    } catch (error) {
      return false;
    }
  }
  function randomSecretKey(seed = randomBytes_(lengths.seed)) {
    return mapHashToField(_abytes2(seed, lengths.seed, "seed"), Fn.ORDER);
  }
  function getPublicKey(secretKey, isCompressed = true) {
    return Point.BASE.multiply(_normFnElement(Fn, secretKey)).toBytes(isCompressed);
  }
  function keygen(seed) {
    const secretKey = randomSecretKey(seed);
    return { secretKey, publicKey: getPublicKey(secretKey) };
  }
  function isProbPub(item) {
    if (typeof item === "bigint")
      return false;
    if (item instanceof Point)
      return true;
    const { secretKey, publicKey, publicKeyUncompressed } = lengths;
    if (Fn.allowedLengths || secretKey === publicKey)
      return void 0;
    const l = ensureBytes("key", item).length;
    return l === publicKey || l === publicKeyUncompressed;
  }
  function getSharedSecret(secretKeyA, publicKeyB, isCompressed = true) {
    if (isProbPub(secretKeyA) === true)
      throw new Error("first arg must be private key");
    if (isProbPub(publicKeyB) === false)
      throw new Error("second arg must be public key");
    const s = _normFnElement(Fn, secretKeyA);
    const b = Point.fromHex(publicKeyB);
    return b.multiply(s).toBytes(isCompressed);
  }
  const utils = {
    isValidSecretKey,
    isValidPublicKey,
    randomSecretKey,
    // TODO: remove
    isValidPrivateKey: isValidSecretKey,
    randomPrivateKey: randomSecretKey,
    normPrivateKeyToScalar: (key) => _normFnElement(Fn, key),
    precompute(windowSize = 8, point = Point.BASE) {
      return point.precompute(windowSize, false);
    }
  };
  return Object.freeze({ getPublicKey, getSharedSecret, keygen, Point, utils, lengths });
}
function ecdsa(Point, hash, ecdsaOpts = {}) {
  ahash(hash);
  _validateObject(ecdsaOpts, {}, {
    hmac: "function",
    lowS: "boolean",
    randomBytes: "function",
    bits2int: "function",
    bits2int_modN: "function"
  });
  const randomBytes2 = ecdsaOpts.randomBytes || randomBytes;
  const hmac3 = ecdsaOpts.hmac || ((key, ...msgs) => hmac2(hash, key, concatBytes(...msgs)));
  const { Fp, Fn } = Point;
  const { ORDER: CURVE_ORDER, BITS: fnBits } = Fn;
  const { keygen, getPublicKey, getSharedSecret, utils, lengths } = ecdh(Point, ecdsaOpts);
  const defaultSigOpts = {
    prehash: false,
    lowS: typeof ecdsaOpts.lowS === "boolean" ? ecdsaOpts.lowS : false,
    format: void 0,
    //'compact' as ECDSASigFormat,
    extraEntropy: false
  };
  const defaultSigOpts_format = "compact";
  function isBiggerThanHalfOrder(number) {
    const HALF = CURVE_ORDER >> _1n4;
    return number > HALF;
  }
  function validateRS(title, num) {
    if (!Fn.isValidNot0(num))
      throw new Error(`invalid signature ${title}: out of range 1..Point.Fn.ORDER`);
    return num;
  }
  function validateSigLength(bytes, format) {
    validateSigFormat(format);
    const size = lengths.signature;
    const sizer = format === "compact" ? size : format === "recovered" ? size + 1 : void 0;
    return _abytes2(bytes, sizer, `${format} signature`);
  }
  class Signature {
    constructor(r, s, recovery) {
      this.r = validateRS("r", r);
      this.s = validateRS("s", s);
      if (recovery != null)
        this.recovery = recovery;
      Object.freeze(this);
    }
    static fromBytes(bytes, format = defaultSigOpts_format) {
      validateSigLength(bytes, format);
      let recid;
      if (format === "der") {
        const { r: r2, s: s2 } = DER.toSig(_abytes2(bytes));
        return new Signature(r2, s2);
      }
      if (format === "recovered") {
        recid = bytes[0];
        format = "compact";
        bytes = bytes.subarray(1);
      }
      const L = Fn.BYTES;
      const r = bytes.subarray(0, L);
      const s = bytes.subarray(L, L * 2);
      return new Signature(Fn.fromBytes(r), Fn.fromBytes(s), recid);
    }
    static fromHex(hex2, format) {
      return this.fromBytes(hexToBytes(hex2), format);
    }
    addRecoveryBit(recovery) {
      return new Signature(this.r, this.s, recovery);
    }
    recoverPublicKey(messageHash) {
      const FIELD_ORDER = Fp.ORDER;
      const { r, s, recovery: rec } = this;
      if (rec == null || ![0, 1, 2, 3].includes(rec))
        throw new Error("recovery id invalid");
      const hasCofactor = CURVE_ORDER * _2n2 < FIELD_ORDER;
      if (hasCofactor && rec > 1)
        throw new Error("recovery id is ambiguous for h>1 curve");
      const radj = rec === 2 || rec === 3 ? r + CURVE_ORDER : r;
      if (!Fp.isValid(radj))
        throw new Error("recovery id 2 or 3 invalid");
      const x = Fp.toBytes(radj);
      const R = Point.fromBytes(concatBytes(pprefix((rec & 1) === 0), x));
      const ir = Fn.inv(radj);
      const h = bits2int_modN(ensureBytes("msgHash", messageHash));
      const u1 = Fn.create(-h * ir);
      const u2 = Fn.create(s * ir);
      const Q = Point.BASE.multiplyUnsafe(u1).add(R.multiplyUnsafe(u2));
      if (Q.is0())
        throw new Error("point at infinify");
      Q.assertValidity();
      return Q;
    }
    // Signatures should be low-s, to prevent malleability.
    hasHighS() {
      return isBiggerThanHalfOrder(this.s);
    }
    toBytes(format = defaultSigOpts_format) {
      validateSigFormat(format);
      if (format === "der")
        return hexToBytes(DER.hexFromSig(this));
      const r = Fn.toBytes(this.r);
      const s = Fn.toBytes(this.s);
      if (format === "recovered") {
        if (this.recovery == null)
          throw new Error("recovery bit must be present");
        return concatBytes(Uint8Array.of(this.recovery), r, s);
      }
      return concatBytes(r, s);
    }
    toHex(format) {
      return bytesToHex(this.toBytes(format));
    }
    // TODO: remove
    assertValidity() {
    }
    static fromCompact(hex2) {
      return Signature.fromBytes(ensureBytes("sig", hex2), "compact");
    }
    static fromDER(hex2) {
      return Signature.fromBytes(ensureBytes("sig", hex2), "der");
    }
    normalizeS() {
      return this.hasHighS() ? new Signature(this.r, Fn.neg(this.s), this.recovery) : this;
    }
    toDERRawBytes() {
      return this.toBytes("der");
    }
    toDERHex() {
      return bytesToHex(this.toBytes("der"));
    }
    toCompactRawBytes() {
      return this.toBytes("compact");
    }
    toCompactHex() {
      return bytesToHex(this.toBytes("compact"));
    }
  }
  const bits2int = ecdsaOpts.bits2int || function bits2int_def(bytes) {
    if (bytes.length > 8192)
      throw new Error("input is too large");
    const num = bytesToNumberBE(bytes);
    const delta = bytes.length * 8 - fnBits;
    return delta > 0 ? num >> BigInt(delta) : num;
  };
  const bits2int_modN = ecdsaOpts.bits2int_modN || function bits2int_modN_def(bytes) {
    return Fn.create(bits2int(bytes));
  };
  const ORDER_MASK = bitMask(fnBits);
  function int2octets(num) {
    aInRange("num < 2^" + fnBits, num, _0n4, ORDER_MASK);
    return Fn.toBytes(num);
  }
  function validateMsgAndHash(message2, prehash) {
    _abytes2(message2, void 0, "message");
    return prehash ? _abytes2(hash(message2), void 0, "prehashed message") : message2;
  }
  function prepSig(message2, privateKey, opts) {
    if (["recovered", "canonical"].some((k) => k in opts))
      throw new Error("sign() legacy options not supported");
    const { lowS, prehash, extraEntropy } = validateSigOpts(opts, defaultSigOpts);
    message2 = validateMsgAndHash(message2, prehash);
    const h1int = bits2int_modN(message2);
    const d = _normFnElement(Fn, privateKey);
    const seedArgs = [int2octets(d), int2octets(h1int)];
    if (extraEntropy != null && extraEntropy !== false) {
      const e = extraEntropy === true ? randomBytes2(lengths.secretKey) : extraEntropy;
      seedArgs.push(ensureBytes("extraEntropy", e));
    }
    const seed = concatBytes(...seedArgs);
    const m = h1int;
    function k2sig(kBytes) {
      const k = bits2int(kBytes);
      if (!Fn.isValidNot0(k))
        return;
      const ik = Fn.inv(k);
      const q = Point.BASE.multiply(k).toAffine();
      const r = Fn.create(q.x);
      if (r === _0n4)
        return;
      const s = Fn.create(ik * Fn.create(m + r * d));
      if (s === _0n4)
        return;
      let recovery = (q.x === r ? 0 : 2) | Number(q.y & _1n4);
      let normS = s;
      if (lowS && isBiggerThanHalfOrder(s)) {
        normS = Fn.neg(s);
        recovery ^= 1;
      }
      return new Signature(r, normS, recovery);
    }
    return { seed, k2sig };
  }
  function sign(message2, secretKey, opts = {}) {
    message2 = ensureBytes("message", message2);
    const { seed, k2sig } = prepSig(message2, secretKey, opts);
    const drbg = createHmacDrbg(hash.outputLen, Fn.BYTES, hmac3);
    const sig = drbg(seed, k2sig);
    return sig;
  }
  function tryParsingSig(sg) {
    let sig = void 0;
    const isHex = typeof sg === "string" || isBytes(sg);
    const isObj = !isHex && sg !== null && typeof sg === "object" && typeof sg.r === "bigint" && typeof sg.s === "bigint";
    if (!isHex && !isObj)
      throw new Error("invalid signature, expected Uint8Array, hex string or Signature instance");
    if (isObj) {
      sig = new Signature(sg.r, sg.s);
    } else if (isHex) {
      try {
        sig = Signature.fromBytes(ensureBytes("sig", sg), "der");
      } catch (derError) {
        if (!(derError instanceof DER.Err))
          throw derError;
      }
      if (!sig) {
        try {
          sig = Signature.fromBytes(ensureBytes("sig", sg), "compact");
        } catch (error) {
          return false;
        }
      }
    }
    if (!sig)
      return false;
    return sig;
  }
  function verify(signature, message2, publicKey, opts = {}) {
    const { lowS, prehash, format } = validateSigOpts(opts, defaultSigOpts);
    publicKey = ensureBytes("publicKey", publicKey);
    message2 = validateMsgAndHash(ensureBytes("message", message2), prehash);
    if ("strict" in opts)
      throw new Error("options.strict was renamed to lowS");
    const sig = format === void 0 ? tryParsingSig(signature) : Signature.fromBytes(ensureBytes("sig", signature), format);
    if (sig === false)
      return false;
    try {
      const P = Point.fromBytes(publicKey);
      if (lowS && sig.hasHighS())
        return false;
      const { r, s } = sig;
      const h = bits2int_modN(message2);
      const is = Fn.inv(s);
      const u1 = Fn.create(h * is);
      const u2 = Fn.create(r * is);
      const R = Point.BASE.multiplyUnsafe(u1).add(P.multiplyUnsafe(u2));
      if (R.is0())
        return false;
      const v = Fn.create(R.x);
      return v === r;
    } catch (e) {
      return false;
    }
  }
  function recoverPublicKey(signature, message2, opts = {}) {
    const { prehash } = validateSigOpts(opts, defaultSigOpts);
    message2 = validateMsgAndHash(message2, prehash);
    return Signature.fromBytes(signature, "recovered").recoverPublicKey(message2).toBytes();
  }
  return Object.freeze({
    keygen,
    getPublicKey,
    getSharedSecret,
    utils,
    lengths,
    Point,
    sign,
    verify,
    recoverPublicKey,
    Signature,
    hash
  });
}
function _weierstrass_legacy_opts_to_new(c) {
  const CURVE = {
    a: c.a,
    b: c.b,
    p: c.Fp.ORDER,
    n: c.n,
    h: c.h,
    Gx: c.Gx,
    Gy: c.Gy
  };
  const Fp = c.Fp;
  let allowedLengths = c.allowedPrivateKeyLengths ? Array.from(new Set(c.allowedPrivateKeyLengths.map((l) => Math.ceil(l / 2)))) : void 0;
  const Fn = Field(CURVE.n, {
    BITS: c.nBitLength,
    allowedLengths,
    modFromBytes: c.wrapPrivateKey
  });
  const curveOpts = {
    Fp,
    Fn,
    allowInfinityPoint: c.allowInfinityPoint,
    endo: c.endo,
    isTorsionFree: c.isTorsionFree,
    clearCofactor: c.clearCofactor,
    fromBytes: c.fromBytes,
    toBytes: c.toBytes
  };
  return { CURVE, curveOpts };
}
function _ecdsa_legacy_opts_to_new(c) {
  const { CURVE, curveOpts } = _weierstrass_legacy_opts_to_new(c);
  const ecdsaOpts = {
    hmac: c.hmac,
    randomBytes: c.randomBytes,
    lowS: c.lowS,
    bits2int: c.bits2int,
    bits2int_modN: c.bits2int_modN
  };
  return { CURVE, curveOpts, hash: c.hash, ecdsaOpts };
}
function _ecdsa_new_output_to_legacy(c, _ecdsa) {
  const Point = _ecdsa.Point;
  return Object.assign({}, _ecdsa, {
    ProjectivePoint: Point,
    CURVE: Object.assign({}, c, nLength(Point.Fn.ORDER, Point.Fn.BITS))
  });
}
function weierstrass(c) {
  const { CURVE, curveOpts, hash, ecdsaOpts } = _ecdsa_legacy_opts_to_new(c);
  const Point = weierstrassN(CURVE, curveOpts);
  const signs = ecdsa(Point, hash, ecdsaOpts);
  return _ecdsa_new_output_to_legacy(c, signs);
}

// node_modules/@noble/curves/esm/_shortw_utils.js
function createCurve(curveDef, defHash) {
  const create = (hash) => weierstrass({ ...curveDef, hash });
  return { ...create(defHash), create };
}

// node_modules/@noble/curves/esm/secp256k1.js
var secp256k1_CURVE = {
  p: BigInt("0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f"),
  n: BigInt("0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141"),
  h: BigInt(1),
  a: BigInt(0),
  b: BigInt(7),
  Gx: BigInt("0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798"),
  Gy: BigInt("0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8")
};
var secp256k1_ENDO = {
  beta: BigInt("0x7ae96a2b657c07106e64479eac3434e99cf0497512f58995c1396c28719501ee"),
  basises: [
    [BigInt("0x3086d221a7d46bcde86c90e49284eb15"), -BigInt("0xe4437ed6010e88286f547fa90abfe4c3")],
    [BigInt("0x114ca50f7a8e2f3f657c1108d9d44cfd8"), BigInt("0x3086d221a7d46bcde86c90e49284eb15")]
  ]
};
var _2n3 = /* @__PURE__ */ BigInt(2);
function sqrtMod(y) {
  const P = secp256k1_CURVE.p;
  const _3n3 = BigInt(3), _6n = BigInt(6), _11n = BigInt(11), _22n = BigInt(22);
  const _23n = BigInt(23), _44n = BigInt(44), _88n = BigInt(88);
  const b2 = y * y * y % P;
  const b3 = b2 * b2 * y % P;
  const b6 = pow2(b3, _3n3, P) * b3 % P;
  const b9 = pow2(b6, _3n3, P) * b3 % P;
  const b11 = pow2(b9, _2n3, P) * b2 % P;
  const b22 = pow2(b11, _11n, P) * b11 % P;
  const b44 = pow2(b22, _22n, P) * b22 % P;
  const b88 = pow2(b44, _44n, P) * b44 % P;
  const b176 = pow2(b88, _88n, P) * b88 % P;
  const b220 = pow2(b176, _44n, P) * b44 % P;
  const b223 = pow2(b220, _3n3, P) * b3 % P;
  const t1 = pow2(b223, _23n, P) * b22 % P;
  const t2 = pow2(t1, _6n, P) * b2 % P;
  const root = pow2(t2, _2n3, P);
  if (!Fpk1.eql(Fpk1.sqr(root), y))
    throw new Error("Cannot find square root");
  return root;
}
var Fpk1 = Field(secp256k1_CURVE.p, { sqrt: sqrtMod });
var secp256k1 = createCurve({ ...secp256k1_CURVE, Fp: Fpk1, lowS: true, endo: secp256k1_ENDO }, sha2562);

// node_modules/@noble/hashes/esm/sha3.js
var _0n5 = BigInt(0);
var _1n5 = BigInt(1);
var _2n4 = BigInt(2);
var _7n2 = BigInt(7);
var _256n = BigInt(256);
var _0x71n = BigInt(113);
var SHA3_PI = [];
var SHA3_ROTL = [];
var _SHA3_IOTA = [];
for (let round = 0, R = _1n5, x = 1, y = 0; round < 24; round++) {
  [x, y] = [y, (2 * x + 3 * y) % 5];
  SHA3_PI.push(2 * (5 * y + x));
  SHA3_ROTL.push((round + 1) * (round + 2) / 2 % 64);
  let t = _0n5;
  for (let j = 0; j < 7; j++) {
    R = (R << _1n5 ^ (R >> _7n2) * _0x71n) % _256n;
    if (R & _2n4)
      t ^= _1n5 << (_1n5 << /* @__PURE__ */ BigInt(j)) - _1n5;
  }
  _SHA3_IOTA.push(t);
}
var IOTAS = split(_SHA3_IOTA, true);
var SHA3_IOTA_H = IOTAS[0];
var SHA3_IOTA_L = IOTAS[1];
var rotlH = (h, l, s) => s > 32 ? rotlBH(h, l, s) : rotlSH(h, l, s);
var rotlL = (h, l, s) => s > 32 ? rotlBL(h, l, s) : rotlSL(h, l, s);
function keccakP(s, rounds = 24) {
  const B = new Uint32Array(5 * 2);
  for (let round = 24 - rounds; round < 24; round++) {
    for (let x = 0; x < 10; x++)
      B[x] = s[x] ^ s[x + 10] ^ s[x + 20] ^ s[x + 30] ^ s[x + 40];
    for (let x = 0; x < 10; x += 2) {
      const idx1 = (x + 8) % 10;
      const idx0 = (x + 2) % 10;
      const B0 = B[idx0];
      const B1 = B[idx0 + 1];
      const Th = rotlH(B0, B1, 1) ^ B[idx1];
      const Tl = rotlL(B0, B1, 1) ^ B[idx1 + 1];
      for (let y = 0; y < 50; y += 10) {
        s[x + y] ^= Th;
        s[x + y + 1] ^= Tl;
      }
    }
    let curH = s[2];
    let curL = s[3];
    for (let t = 0; t < 24; t++) {
      const shift = SHA3_ROTL[t];
      const Th = rotlH(curH, curL, shift);
      const Tl = rotlL(curH, curL, shift);
      const PI = SHA3_PI[t];
      curH = s[PI];
      curL = s[PI + 1];
      s[PI] = Th;
      s[PI + 1] = Tl;
    }
    for (let y = 0; y < 50; y += 10) {
      for (let x = 0; x < 10; x++)
        B[x] = s[y + x];
      for (let x = 0; x < 10; x++)
        s[y + x] ^= ~B[(x + 2) % 10] & B[(x + 4) % 10];
    }
    s[0] ^= SHA3_IOTA_H[round];
    s[1] ^= SHA3_IOTA_L[round];
  }
  clean(B);
}
var Keccak = class _Keccak extends Hash {
  // NOTE: we accept arguments in bytes instead of bits here.
  constructor(blockLen, suffix, outputLen, enableXOF = false, rounds = 24) {
    super();
    this.pos = 0;
    this.posOut = 0;
    this.finished = false;
    this.destroyed = false;
    this.enableXOF = false;
    this.blockLen = blockLen;
    this.suffix = suffix;
    this.outputLen = outputLen;
    this.enableXOF = enableXOF;
    this.rounds = rounds;
    anumber(outputLen);
    if (!(0 < blockLen && blockLen < 200))
      throw new Error("only keccak-f1600 function is supported");
    this.state = new Uint8Array(200);
    this.state32 = u32(this.state);
  }
  clone() {
    return this._cloneInto();
  }
  keccak() {
    swap32IfBE(this.state32);
    keccakP(this.state32, this.rounds);
    swap32IfBE(this.state32);
    this.posOut = 0;
    this.pos = 0;
  }
  update(data) {
    aexists(this);
    data = toBytes(data);
    abytes(data);
    const { blockLen, state } = this;
    const len = data.length;
    for (let pos = 0; pos < len; ) {
      const take = Math.min(blockLen - this.pos, len - pos);
      for (let i = 0; i < take; i++)
        state[this.pos++] ^= data[pos++];
      if (this.pos === blockLen)
        this.keccak();
    }
    return this;
  }
  finish() {
    if (this.finished)
      return;
    this.finished = true;
    const { state, suffix, pos, blockLen } = this;
    state[pos] ^= suffix;
    if ((suffix & 128) !== 0 && pos === blockLen - 1)
      this.keccak();
    state[blockLen - 1] ^= 128;
    this.keccak();
  }
  writeInto(out) {
    aexists(this, false);
    abytes(out);
    this.finish();
    const bufferOut = this.state;
    const { blockLen } = this;
    for (let pos = 0, len = out.length; pos < len; ) {
      if (this.posOut >= blockLen)
        this.keccak();
      const take = Math.min(blockLen - this.posOut, len - pos);
      out.set(bufferOut.subarray(this.posOut, this.posOut + take), pos);
      this.posOut += take;
      pos += take;
    }
    return out;
  }
  xofInto(out) {
    if (!this.enableXOF)
      throw new Error("XOF is not possible for this instance");
    return this.writeInto(out);
  }
  xof(bytes) {
    anumber(bytes);
    return this.xofInto(new Uint8Array(bytes));
  }
  digestInto(out) {
    aoutput(out, this);
    if (this.finished)
      throw new Error("digest() was already called");
    this.writeInto(out);
    this.destroy();
    return out;
  }
  digest() {
    return this.digestInto(new Uint8Array(this.outputLen));
  }
  destroy() {
    this.destroyed = true;
    clean(this.state);
  }
  _cloneInto(to) {
    const { blockLen, suffix, outputLen, rounds, enableXOF } = this;
    to || (to = new _Keccak(blockLen, suffix, outputLen, enableXOF, rounds));
    to.state32.set(this.state32);
    to.pos = this.pos;
    to.posOut = this.posOut;
    to.finished = this.finished;
    to.rounds = rounds;
    to.suffix = suffix;
    to.outputLen = outputLen;
    to.enableXOF = enableXOF;
    to.destroyed = this.destroyed;
    return to;
  }
};
var gen = (suffix, blockLen, outputLen) => createHasher(() => new Keccak(blockLen, suffix, outputLen));
var keccak_256 = /* @__PURE__ */ (() => gen(1, 136, 256 / 8))();

// src/siwe.js
function checksum(addr) {
  const a = addr.toLowerCase().replace(/^0x/, "");
  const h = hex(keccak_256(enc.encode(a)));
  let out = "0x";
  for (let i = 0; i < 40; i++) out += parseInt(h[i], 16) >= 8 ? a[i].toUpperCase() : a[i];
  return out;
}
function message({ domain, uri, address, chainId, nonce, issuedAt, expiresAt, statement }) {
  return `${domain} wants you to sign in with your Ethereum account:
${checksum(address)}

${statement}

URI: ${uri}
Version: 1
Chain ID: ${chainId}
Nonce: ${nonce}
Issued At: ${issuedAt}
Expiration Time: ${expiresAt}`;
}
function recover(msg, sigHex) {
  if (typeof sigHex !== "string" || !/^0x[0-9a-fA-F]{130}$/.test(sigHex)) throw new Error("wallet: bad signature");
  const bytes = enc.encode(msg);
  const digest = keccak_256(new Uint8Array([...enc.encode("Ethereum Signed Message:\n" + bytes.length), ...bytes]));
  const s = sigHex.slice(2);
  let v = parseInt(s.slice(128, 130), 16);
  if (v >= 27) v -= 27;
  if (v !== 0 && v !== 1) throw new Error("wallet: bad signature");
  const sig = secp256k1.Signature.fromCompact(s.slice(0, 128)).addRecoveryBit(v);
  if (sig.hasHighS()) throw new Error("wallet: bad signature");
  const pub = sig.recoverPublicKey(digest).toRawBytes(false).slice(1);
  return "0x" + hex(keccak_256(pub).slice(12));
}

// src/telegram.js
var FIELDS = ["id", "first_name", "last_name", "username", "photo_url", "auth_date"];
async function checkLogin(data, token, now, maxAge = 600) {
  if (!data || typeof data !== "object" || typeof data.hash !== "string") throw new Error("telegram: bad data");
  const keys = Object.keys(data).filter((k) => k !== "hash");
  for (const k of keys) if (!FIELDS.includes(k)) throw new Error("telegram: unexpected field");
  const dcs = keys.sort().map((k) => `${k}=${data[k]}`).join("\n");
  const want = hex(await hmac(await sha256(token), dcs));
  if (!same(want, data.hash.toLowerCase())) throw new Error("telegram: bad signature");
  const age = now / 1e3 - Number(data.auth_date);
  if (!(age < maxAge && age > -60)) throw new Error("telegram: too old");
  if (!/^\d{1,16}$/.test(String(data.id))) throw new Error("telegram: bad id");
  return { id: String(data.id), username: data.username || "", name: data.first_name || "" };
}

// src/index.js
var import_merge2 = __toESM(require_merge(), 1);
var SID = "__Host-eks";
var FID = "__Host-ekf";
var FLOW_SECONDS = 600;
function conf(env) {
  const site = env.SITE_ORIGIN || "https://entekhab.net";
  const extra = String(env.EXTRA_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return { site, origins: [site, ...extra], api: env.API_ORIGIN || "https://api.entekhab.net", rpId: env.RP_ID || new URL(site).hostname };
}
function providers(env) {
  return {
    github: !!(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
    google: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    telegram: !!(env.TG_BOT_TOKEN && /^\d+:/.test(env.TG_BOT_TOKEN)),
    wallet: true,
    passkey: true,
    email: !!(env.RESEND_KEY && env.EMAIL_FROM)
  };
}
var Fail = class extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
};
function reply(req, env, body2, status = 200, extra = {}) {
  const h = new Headers({ "content-type": "application/json; charset=utf-8", ...SEC, ...extra });
  const o = req.headers.get("origin");
  if (o && conf(env).origins.includes(o)) {
    h.set("access-control-allow-origin", o);
    h.set("access-control-allow-credentials", "true");
  }
  h.set("vary", "Origin");
  return new Response(JSON.stringify(body2), { status, headers: h });
}
function withCookies(res, list) {
  for (const c of list) res.headers.append("set-cookie", c);
  return res;
}
function redirect(url, cookieList = []) {
  const h = new Headers({ location: url, ...SEC });
  for (const c of cookieList) h.append("set-cookie", c);
  return new Response(null, { status: 302, headers: h });
}
function safeReturn(r) {
  return typeof r === "string" && r.length <= 200 && /^\/(?![/\\])[A-Za-z0-9\-._~/%]*$/.test(r) ? r : "/me/";
}
function ipOf(req) {
  const ip = req.headers.get("cf-connecting-ip") || "unknown";
  if (!ip.includes(":")) return ip;
  const full = ip.split("::").length === 2 ? (([a, b]) => {
    const x = a ? a.split(":") : [], y = b ? b.split(":") : [];
    return [...x, ...Array(8 - x.length - y.length).fill("0"), ...y];
  })(ip.split("::")) : ip.split(":");
  return full.slice(0, 4).join(":") + "::/64";
}
async function body(req) {
  const ct = (req.headers.get("content-type") || "").split(";")[0].trim();
  if (ct !== "application/json") throw new Fail(415, "json_only");
  const MAX = 4 * 1024 * 1024, len = +req.headers.get("content-length") || 0;
  if (len > MAX) throw new Fail(413, "too_big");
  const parts = [], rd = req.body ? req.body.getReader() : null;
  let n = 0;
  if (rd) for (; ; ) {
    const { done, value } = await rd.read();
    if (done) break;
    n += value.byteLength;
    if (n > MAX) {
      await rd.cancel();
      throw new Fail(413, "too_big");
    }
    parts.push(value);
  }
  const all = new Uint8Array(n);
  let o = 0;
  for (const x of parts) {
    all.set(x, o);
    o += x.byteLength;
  }
  const t = new TextDecoder().decode(all);
  try {
    const j = JSON.parse(t);
    if (j && typeof j === "object") return j;
  } catch (e) {
  }
  throw new Fail(400, "bad_json");
}
async function who(req, env) {
  return session(env, cookies(req)[SID]);
}
async function mustWho(req, env) {
  const s = await who(req, env);
  if (!s) throw new Fail(401, "signed_out");
  return s;
}
async function finish(env, flow, provider, subject, label, current, ip) {
  const owner = await findIdentity(env, provider, subject);
  if (flow.mode === "link") {
    if (!current || current.uid !== flow.uid) throw new Fail(401, "signed_out");
    if (owner && owner !== current.uid) {
      await joinUsers(env, current.uid, owner);
      return { uid: current.uid, result: "joined" };
    }
    if (!owner) await addIdentity(env, current.uid, provider, subject, label).run();
    return { uid: current.uid, result: "linked" };
  }
  let uid = owner, result = "in";
  if (!uid) {
    if (await limited(env, "new-ip", ip || "unknown", 10, 86400) || await limited(env, "new-all", "all", +env.NEW_DAILY || 2e3, 86400))
      throw new Fail(429, "slow_down");
    uid = await newUser(env);
    await addIdentity(env, uid, provider, subject, label).run();
    result = "new";
  }
  if (current) await endSession(env, current.id);
  return { uid, result, token: await newSession(env, uid) };
}
function sessionCookies(done) {
  const list = [setCookie(FID, "", 0)];
  if (done.token) list.push(setCookie(SID, done.token, SESSION_DAYS * 86400));
  return list;
}
async function startFlow(req, env, kind, data) {
  if (await limited(env, "start", ipOf(req), 40, 600)) throw new Fail(429, "slow_down");
  const mode = data.mode === "link" ? "link" : "login";
  let uid = null;
  if (mode === "link") uid = (await mustWho(req, env)).uid;
  const id = await newFlow(env, kind, { ...data, mode, uid, ret: safeReturn(data.ret) }, FLOW_SECONDS);
  return { id, cookie: setCookie(FID, id, FLOW_SECONDS) };
}
async function takeBound(req, env, id, kind, handOk = false) {
  const c = cookies(req)[FID];
  if (!c || !same(c, String(id || ""))) {
    if (!handOk) throw new Fail(403, "other_browser");
    const f2 = await takeFlow(env, id, kind);
    if (!f2) throw new Fail(410, "expired");
    if (!f2.hand) throw new Fail(403, "other_browser");
    return f2;
  }
  const f = await takeFlow(env, id, kind);
  if (!f) throw new Fail(410, "expired");
  return f;
}
var HAND_SECONDS = 300;
function handOf(v) {
  return typeof v === "string" && /^[A-Za-z0-9_-]{43}$/.test(v) ? v : null;
}
async function handCode(env, f, provider, subject, label, extra = {}) {
  return newFlow(env, "hand", { hand: f.hand, mode: f.mode, uid: f.uid || null, ret: f.ret, provider, subject, label, ...extra }, HAND_SECONDS);
}
var OAUTH = {
  github: {
    auth: "https://github.com/login/oauth/authorize",
    params: (env) => ({ client_id: env.GITHUB_CLIENT_ID, allow_signup: "true" }),
    async identify(env, code, f, redirectUri) {
      const t = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/json", "user-agent": "entekhab-account" },
        body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: redirectUri, code_verifier: f.verifier })
      }).then((r) => r.json());
      if (!t.access_token) throw new Fail(400, "provider_refused");
      const u = await fetch("https://api.github.com/user", {
        headers: { authorization: "Bearer " + t.access_token, accept: "application/vnd.github+json", "user-agent": "entekhab-account" }
      }).then((r) => r.ok ? r.json() : null);
      const revoke = fetch(`https://api.github.com/applications/${env.GITHUB_CLIENT_ID}/token`, {
        method: "DELETE",
        body: JSON.stringify({ access_token: t.access_token }),
        headers: { authorization: "Basic " + btoa(env.GITHUB_CLIENT_ID + ":" + env.GITHUB_CLIENT_SECRET), accept: "application/vnd.github+json", "user-agent": "entekhab-account" }
      }).catch(() => null);
      if (!u || !Number.isInteger(u.id)) throw new Fail(400, "provider_refused");
      return { subject: String(u.id), label: "@" + String(u.login || "").slice(0, 40), after: revoke };
    }
  },
  google: {
    auth: "https://accounts.google.com/o/oauth2/v2/auth",
    params: (env, f) => ({ client_id: env.GOOGLE_CLIENT_ID, response_type: "code", scope: "openid email", nonce: f.nonce, prompt: "select_account" }),
    async identify(env, code, f, redirectUri) {
      const t = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: env.GOOGLE_CLIENT_ID,
          client_secret: env.GOOGLE_CLIENT_SECRET,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
          code_verifier: f.verifier
        })
      }).then((r) => r.json());
      if (typeof t.id_token !== "string") throw new Fail(400, "provider_refused");
      const c = JSON.parse(dec.decode(unb64u(t.id_token.split(".")[1])));
      const now = Date.now() / 1e3;
      if (!["https://accounts.google.com", "accounts.google.com"].includes(c.iss) || c.aud !== env.GOOGLE_CLIENT_ID || !(c.exp > now) || c.nonce !== f.nonce || typeof c.sub !== "string") throw new Fail(400, "provider_refused");
      const label = c.email && c.email_verified ? maskEmail(String(c.email).toLowerCase()) : "Google";
      return { subject: c.sub, label };
    }
  }
};
async function oauthUrl(req, env, p, mode, ret, hand = null) {
  if (!providers(env)[p]) throw new Fail(404, "off");
  const verifier = randId(32), nonce = randId(16);
  const { id, cookie } = await startFlow(req, env, "oauth:" + p, { verifier, nonce, mode, ret, ...hand ? { hand } : {} });
  const o = OAUTH[p], q = new URLSearchParams({
    ...o.params(env, { nonce }),
    redirect_uri: conf(env).api + `/v1/auth/${p}/callback`,
    state: id,
    code_challenge: b64u(await sha256(verifier)),
    code_challenge_method: "S256"
  });
  return { url: o.auth + "?" + q, cookie };
}
async function oauthStart(req, env, p, url) {
  if (url.searchParams.get("mode") === "link") throw new Fail(405, "post_only");
  const { url: to, cookie } = await oauthUrl(req, env, p, "login", url.searchParams.get("return"));
  return redirect(to, [cookie]);
}
async function oauthCallback(req, env, ctx, p, url) {
  const site = conf(env).site;
  let ret = "/me/";
  try {
    if (!providers(env)[p]) throw new Fail(404, "off");
    const state = url.searchParams.get("state"), code = url.searchParams.get("code");
    const f = await takeBound(req, env, state, "oauth:" + p, true);
    ret = f.ret;
    if (url.searchParams.get("error") || !code) throw new Fail(400, "cancelled");
    const id = await OAUTH[p].identify(env, code, f, conf(env).api + `/v1/auth/${p}/callback`);
    if (id.after) ctx.waitUntil(id.after);
    if (f.hand) {
      const h = await handCode(env, f, p, id.subject, id.label);
      return redirect(`${site}${ret}#ek_hand=${h}`, [setCookie(FID, "", 0)]);
    }
    const done = await finish(env, f, p, id.subject, id.label, await who(req, env), ipOf(req));
    return redirect(`${site}${ret}#ek_auth=${done.result}`, sessionCookies(done));
  } catch (e) {
    return redirect(`${site}${ret}#ek_auth=err_${e instanceof Fail ? e.code : "failed"}`, [setCookie(FID, "", 0)]);
  }
}
async function api(req, env, ctx, url) {
  const path = url.pathname, method = req.method;
  const c = conf(env);
  if (method === "OPTIONS") {
    const o = req.headers.get("origin");
    if (!o || !c.origins.includes(o)) return new Response(null, { status: 403, headers: SEC });
    return new Response(null, { status: 204, headers: {
      ...SEC,
      "access-control-allow-origin": o,
      "access-control-allow-credentials": "true",
      "access-control-allow-methods": "GET, POST",
      "access-control-allow-headers": "content-type",
      "access-control-max-age": "600",
      vary: "Origin"
    } });
  }
  let m = path.match(/^\/v1\/auth\/(github|google)\/(start|callback)$/);
  if (m && method === "GET") return m[2] === "start" ? oauthStart(req, env, m[1], url) : oauthCallback(req, env, ctx, m[1], url);
  if (method === "POST") {
    const o = req.headers.get("origin");
    if (!o || !c.origins.includes(o)) throw new Fail(403, "bad_origin");
  } else if (method !== "GET") throw new Fail(405, "method");
  m = path.match(/^\/v1\/auth\/(github|google)\/start$/);
  if (m && method === "POST") {
    const b = await body(req);
    const { url: to, cookie } = await oauthUrl(req, env, m[1], b.mode === "link" ? "link" : "login", b.ret, handOf(b.hand));
    return withCookies(reply(req, env, { url: to }), [cookie]);
  }
  if (path === "/v1/me" && method === "GET") {
    const s = await who(req, env);
    const base = { providers: providers(env), telegram_bot: env.TG_BOT_NAME || "" };
    if (!s) return reply(req, env, { signedIn: false, ...base });
    const u = await env.DB.prepare("SELECT created FROM users WHERE id=?1").bind(s.uid).first();
    if (!u) return withCookies(reply(req, env, { signedIn: false, ...base }), [setCookie(SID, "", 0)]);
    const ids = (await identities(env, s.uid)).map(({ subject, ...x }) => x);
    return reply(req, env, { signedIn: true, account: s.uid.slice(0, 6), created: u.created, methods: ids, ...base });
  }
  if (path === "/v1/data" && method === "GET") {
    const s = await mustWho(req, env);
    const since = Math.max(-1, Math.floor(+url.searchParams.get("since") || 0));
    return reply(req, env, await readData(env, s.uid, since));
  }
  if (path === "/v1/data" && method === "POST") {
    const s = await mustWho(req, env);
    if (await limited(env, "data", s.uid, 600, 3600)) throw new Fail(429, "slow_down");
    const b = await body(req);
    if (!Array.isArray(b.changes) || b.changes.length > MAX_CHANGES) throw new Fail(400, "bad_changes");
    const now = Date.now(), seen = /* @__PURE__ */ new Set(), changes = [];
    for (const x of b.changes) {
      if (!x || !import_merge2.default.syncable(x.k) || seen.has(x.k)) throw new Fail(400, "bad_key");
      if (!(x.v === null || typeof x.v === "string" && x.v.length <= import_merge2.default.MAX_VALUE)) throw new Fail(400, "bad_value");
      if (!Number.isFinite(x.t) || x.t < 0) throw new Fail(400, "bad_time");
      seen.add(x.k);
      changes.push({ k: x.k, v: x.v, t: Math.min(Math.floor(x.t), now) });
    }
    const r = await writeData(env, s.uid, changes);
    const u = await env.DB.prepare("SELECT rev FROM users WHERE id=?1").bind(s.uid).first();
    return reply(req, env, { ...r, rev: u ? u.rev : 0 });
  }
  if (path === "/v1/logout" && method === "POST") {
    const s = await who(req, env);
    let everywhere = false;
    if ((req.headers.get("content-type") || "").startsWith("application/json")) {
      try {
        everywhere = (await body(req)).all === true;
      } catch (e) {
      }
    }
    if (s) await (everywhere ? endAllSessions(env, s.uid) : endSession(env, s.id));
    return withCookies(reply(req, env, { ok: true }), [setCookie(SID, "", 0)]);
  }
  if (path === "/v1/unlink" && method === "POST") {
    const s = await mustWho(req, env), b = await body(req);
    const all = await identities(env, s.uid);
    const x = all.find((i) => same(i.ref, String(b.ref || "")));
    if (!x) throw new Fail(404, "not_found");
    if (all.length < 2) throw new Fail(409, "last_method");
    await env.DB.batch([
      env.DB.prepare("DELETE FROM identities WHERE provider=?1 AND subject=?2 AND user_id=?3").bind(x.provider, x.subject, s.uid),
      env.DB.prepare("DELETE FROM passkeys WHERE cred_id=?1 AND user_id=?2").bind(x.provider === "passkey" ? x.subject : "", s.uid),
      env.DB.prepare("DELETE FROM sessions WHERE user_id=?1 AND id<>?2").bind(s.uid, s.id)
    ]);
    return reply(req, env, { ok: true });
  }
  if (path === "/v1/account/delete" && method === "POST") {
    const s = await mustWho(req, env), b = await body(req);
    if (b.confirm !== "delete") throw new Fail(400, "confirm");
    await deleteUser(env, s.uid);
    return withCookies(reply(req, env, { ok: true }), [setCookie(SID, "", 0)]);
  }
  if (path === "/v1/auth/telegram/start" && method === "POST") {
    if (!providers(env).telegram) throw new Fail(404, "off");
    const b = await body(req);
    const { id, cookie } = await startFlow(req, env, "telegram", { mode: b.mode, ret: b.ret });
    const q = new URLSearchParams({ bot_id: env.TG_BOT_TOKEN.split(":")[0], origin: c.site, return_to: `${c.site}/me/?tgf=${id}` });
    return withCookies(reply(req, env, { flow: id, url: "https://oauth.telegram.org/auth?" + q }), [cookie]);
  }
  if (path === "/v1/auth/telegram/verify" && method === "POST") {
    if (!providers(env).telegram) throw new Fail(404, "off");
    const b = await body(req);
    const f = await takeBound(req, env, b.flow, "telegram");
    let t;
    try {
      t = await checkLogin(b.auth, env.TG_BOT_TOKEN, Date.now());
    } catch (e) {
      throw new Fail(400, "bad_proof");
    }
    const done = await finish(env, f, "telegram", t.id, t.username ? "@" + t.username : t.name, await who(req, env), ipOf(req));
    return withCookies(reply(req, env, { result: done.result, ret: f.ret }), sessionCookies(done));
  }
  if (path === "/v1/auth/wallet/start" && method === "POST") {
    const b = await body(req);
    if (typeof b.address !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(b.address)) throw new Fail(400, "bad_address");
    const chainId = Number.isInteger(b.chainId) && b.chainId > 0 && b.chainId < 2 ** 31 ? b.chainId : 1;
    const now = /* @__PURE__ */ new Date(), nonce = randId(12).replace(/[-_]/g, "x");
    const msg = message({
      domain: new URL(c.site).host,
      uri: c.site,
      address: b.address,
      chainId,
      nonce,
      issuedAt: now.toISOString(),
      expiresAt: new Date(+now + 5 * 6e4).toISOString(),
      statement: "Sign in to entekhab.net. This only proves that you own this address: it is not a transaction, it approves nothing and it costs nothing."
    });
    const hand = handOf(b.hand);
    const { id, cookie } = await startFlow(req, env, "wallet", { mode: hand ? "login" : b.mode, ret: b.ret, address: b.address.toLowerCase(), msg, exp: +now + 5 * 6e4, ...hand ? { hand } : {} });
    return withCookies(reply(req, env, { flow: id, message: msg }), [cookie]);
  }
  if (path === "/v1/auth/wallet/verify" && method === "POST") {
    const b = await body(req);
    const f = await takeBound(req, env, b.flow, "wallet");
    if (Date.now() > f.exp) throw new Fail(410, "expired");
    let addr;
    try {
      addr = recover(f.msg, b.signature);
    } catch (e) {
      throw new Fail(400, "bad_proof");
    }
    if (addr !== f.address) throw new Fail(400, "bad_proof");
    if (f.hand) return reply(req, env, { hand: await handCode(env, f, "wallet", addr, shortAddr(checksum(addr))), ret: f.ret });
    const done = await finish(env, f, "wallet", addr, shortAddr(checksum(addr)), await who(req, env), ipOf(req));
    return withCookies(reply(req, env, { result: done.result, ret: f.ret }), sessionCookies(done));
  }
  if (path === "/v1/auth/passkey/register/start" && method === "POST") {
    const b = await body(req);
    const s = await who(req, env);
    const mode = s ? "link" : "login";
    const challenge = randId(32), handle = s ? s.uid : randId(16);
    let exclude = [];
    if (s) exclude = (await env.DB.prepare("SELECT cred_id FROM passkeys WHERE user_id=?1").bind(s.uid).all()).results.map((r) => ({ type: "public-key", id: r.cred_id }));
    const { id, cookie } = await startFlow(req, env, "passkey:reg", { mode, ret: b.ret, challenge });
    return withCookies(reply(req, env, { flow: id, options: {
      challenge,
      rp: { id: c.rpId, name: "entekhab.net" },
      user: { id: b64u(new TextEncoder().encode(handle)), name: "entekhab.net", displayName: "entekhab.net" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "preferred" },
      attestation: "none",
      timeout: 12e4,
      excludeCredentials: exclude
    } }), [cookie]);
  }
  if (path === "/v1/auth/passkey/register/verify" && method === "POST") {
    const b = await body(req);
    const f = await takeBound(req, env, b.flow, "passkey:reg");
    let r;
    try {
      r = await verifyRegistration(b.credential, { challenge: f.challenge, origins: c.origins, rpId: c.rpId });
    } catch (e) {
      throw new Fail(400, "bad_proof");
    }
    if (await env.DB.prepare("SELECT 1 FROM passkeys WHERE cred_id=?1").bind(r.credId).first()) throw new Fail(409, "exists");
    const current = await who(req, env);
    const done = await finish(env, f, "passkey", r.credId, "Passkey", current, ipOf(req));
    await env.DB.prepare("INSERT INTO passkeys(cred_id,user_id,jwk,alg,counter,created) VALUES(?1,?2,?3,?4,?5,?6)").bind(r.credId, done.uid, JSON.stringify(r.jwk), r.alg, r.counter, Date.now()).run();
    return withCookies(reply(req, env, { result: done.result, ret: f.ret }), sessionCookies(done));
  }
  if (path === "/v1/auth/passkey/login/start" && method === "POST") {
    const b = await body(req);
    const challenge = randId(32);
    const { id, cookie } = await startFlow(req, env, "passkey:get", { mode: "login", ret: b.ret, challenge });
    return withCookies(reply(req, env, { flow: id, options: { challenge, rpId: c.rpId, userVerification: "preferred", timeout: 12e4, allowCredentials: [] } }), [cookie]);
  }
  if (path === "/v1/auth/passkey/login/verify" && method === "POST") {
    const b = await body(req);
    const f = await takeBound(req, env, b.flow, "passkey:get");
    const credId = b.credential && typeof b.credential.rawId === "string" ? b.credential.rawId : "";
    const pk = credId && await env.DB.prepare("SELECT user_id,jwk,alg,counter FROM passkeys WHERE cred_id=?1").bind(credId).first();
    if (!pk) throw new Fail(404, "unknown_passkey");
    let r;
    try {
      r = await verifyAssertion(b.credential, pk, { challenge: f.challenge, origins: c.origins, rpId: c.rpId });
    } catch (e) {
      throw new Fail(400, "bad_proof");
    }
    await env.DB.prepare("UPDATE passkeys SET counter=?2, last_used=?3 WHERE cred_id=?1").bind(credId, r.counter, Date.now()).run();
    const done = await finish(env, f, "passkey", credId, "Passkey", await who(req, env), ipOf(req));
    return withCookies(reply(req, env, { result: done.result, ret: f.ret }), sessionCookies(done));
  }
  if (path === "/v1/auth/hand/redeem" && method === "POST") {
    if (await limited(env, "hand", ipOf(req), 30, 600)) throw new Fail(429, "slow_down");
    const b = await body(req);
    const f = await takeFlow(env, String(b.code || ""), "hand");
    if (!f) throw new Fail(410, "expired");
    if (typeof b.verifier !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(b.verifier) || !same(b64u(await sha256(b.verifier)), f.hand)) throw new Fail(400, "bad_proof");
    const done = await finish(env, f, f.provider, f.subject, f.label, await who(req, env), ipOf(req));
    return withCookies(reply(req, env, { result: done.result, ret: f.ret }), sessionCookies(done));
  }
  if (path === "/v1/auth/email/start" && method === "POST") {
    if (!providers(env).email) throw new Fail(404, "off");
    const b = await body(req);
    const email = String(b.email || "").trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@<>()",;:\\[\]]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,24}$/.test(email)) throw new Fail(400, "bad_email");
    if (await limited(env, "mail-ip", ipOf(req), 5, 3600) || await limited(env, "mail-ip-day", ipOf(req), 10, 86400) || await limited(env, "mail-to", email, 3, 3600) || await limited(env, "mail-all", "all", +env.EMAIL_DAILY || 90, 86400)) throw new Fail(429, "slow_down");
    const token = randId(32);
    const { id, cookie } = await startFlow(req, env, "email", {
      mode: b.mode,
      ret: b.ret,
      eh: await sha256hex("email:" + email),
      label: maskEmail(email),
      th: await sha256hex(token)
    });
    const lang = ["fa", "ckb", "ar", "en"].includes(b.lang) ? b.lang : "fa";
    const sent = await sendMail(env, email, `${c.site}/me/#ek_email=${id}.${token}`, lang);
    if (!sent) throw new Fail(502, "mail_failed");
    return withCookies(reply(req, env, { ok: true }), [cookie]);
  }
  if (path === "/v1/auth/email/verify" && method === "POST") {
    if (!providers(env).email) throw new Fail(404, "off");
    const b = await body(req);
    const f = await takeBound(req, env, b.flow, "email");
    if (!same(await sha256hex(String(b.token || "")), f.th)) throw new Fail(400, "bad_proof");
    const done = await finish(env, f, "email", f.eh, f.label, await who(req, env), ipOf(req));
    return withCookies(reply(req, env, { result: done.result, ret: f.ret }), sessionCookies(done));
  }
  throw new Fail(404, "not_found");
}
var MAIL = {
  fa: ["\u0648\u0631\u0648\u062F \u0628\u0647 entekhab.net", "\u0628\u0631\u0627\u06CC \u0648\u0631\u0648\u062F \u0628\u0647 entekhab.net \u0631\u0648\u06CC \u0627\u06CC\u0646 \u067E\u06CC\u0648\u0646\u062F \u0628\u0632\u0646. \u067E\u06CC\u0648\u0646\u062F \u062A\u0627 \u06F1\u06F0 \u062F\u0642\u06CC\u0642\u0647 \u0648 \u0641\u0642\u0637 \u06CC\u06A9 \u0628\u0627\u0631\u060C \u062F\u0631 \u0647\u0645\u0627\u0646 \u0645\u0631\u0648\u0631\u06AF\u0631\u06CC \u06A9\u0647 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u062F\u0627\u062F\u06CC\u060C \u06A9\u0627\u0631 \u0645\u06CC\u200C\u06A9\u0646\u062F.", "\u0627\u06AF\u0631 \u062A\u0648 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u062F\u0627\u062F\u0647\u200C\u0627\u06CC\u060C \u0627\u06CC\u0646 \u0627\u06CC\u0645\u06CC\u0644 \u0631\u0627 \u0646\u0627\u062F\u06CC\u062F\u0647 \u0628\u06AF\u06CC\u0631\u061B \u0628\u062F\u0648\u0646 \u0627\u06CC\u0646 \u067E\u06CC\u0648\u0646\u062F \u06A9\u0633\u06CC \u0648\u0627\u0631\u062F \u0646\u0645\u06CC\u200C\u0634\u0648\u062F."],
  ckb: ["\u0686\u0648\u0648\u0646\u06D5\u0698\u0648\u0648\u0631\u06D5\u0648\u06D5 \u0628\u06C6 entekhab.net", "\u0628\u06C6 \u0686\u0648\u0648\u0646\u06D5\u0698\u0648\u0648\u0631\u06D5\u0648\u06D5 \u0628\u06C6 entekhab.net \u0626\u06D5\u0645 \u0628\u06D5\u0633\u062A\u06D5\u0631\u06D5 \u0628\u06A9\u06D5\u0631\u06D5\u0648\u06D5. \u0628\u06D5\u0633\u062A\u06D5\u0631\u06D5\u06A9\u06D5 \u062A\u0627 \u0661\u0660 \u062E\u0648\u0644\u06D5\u06A9 \u0648 \u062A\u06D5\u0646\u0647\u0627 \u06CC\u06D5\u06A9 \u062C\u0627\u0631\u060C \u0644\u06D5 \u0647\u06D5\u0645\u0627\u0646 \u0648\u06CE\u0628\u06AF\u06D5\u0695\u062F\u0627 \u06A9\u0627\u0631 \u062F\u06D5\u06A9\u0627\u062A.", "\u0626\u06D5\u06AF\u06D5\u0631 \u062A\u06C6 \u062F\u0627\u0648\u0627\u062A \u0646\u06D5\u06A9\u0631\u062F\u0648\u0648\u06D5\u060C \u0626\u06D5\u0645 \u0626\u06CC\u0645\u06D5\u06CC\u06B5\u06D5 \u067E\u0634\u062A\u06AF\u0648\u06CE \u0628\u062E\u06D5."],
  ar: ["\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0625\u0644\u0649 entekhab.net", "\u0627\u0641\u062A\u062D \u0647\u0630\u0627 \u0627\u0644\u0631\u0627\u0628\u0637 \u0644\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0625\u0644\u0649 entekhab.net. \u064A\u0639\u0645\u0644 \u0627\u0644\u0631\u0627\u0628\u0637 \u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629 \u062E\u0644\u0627\u0644 \u0661\u0660 \u062F\u0642\u0627\u0626\u0642 \u0648\u0641\u064A \u0627\u0644\u0645\u062A\u0635\u0641\u062D \u0646\u0641\u0633\u0647 \u0627\u0644\u0630\u064A \u0637\u0644\u0628\u062A\u0647 \u0645\u0646\u0647.", "\u0625\u0646 \u0644\u0645 \u062A\u0637\u0644\u0628 \u0630\u0644\u0643 \u0641\u062A\u062C\u0627\u0647\u0644 \u0647\u0630\u0647 \u0627\u0644\u0631\u0633\u0627\u0644\u0629."],
  en: ["Sign in to entekhab.net", "Open this link to sign in to entekhab.net. It works once, for 10 minutes, in the same browser you asked from.", "If you didn't ask for this, ignore this email; nobody can sign in without the link."]
};
async function sendMail(env, to, link, lang) {
  const [subject, line, ignore] = MAIL[lang];
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: "Bearer " + env.RESEND_KEY, "content-type": "application/json" },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, text: `${line}

${link}

${ignore}
` })
  }).catch(() => null);
  return !!(r && r.ok);
}
var index_default = {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (Math.random() < 0.02) ctx.waitUntil(sweep(env).catch(() => null));
    if (url.pathname === "/" || url.pathname === "/health")
      return new Response("entekhab.net account service\n", { headers: { "content-type": "text/plain; charset=utf-8", ...SEC } });
    try {
      if (!url.pathname.startsWith("/v1/")) throw new Fail(404, "not_found");
      return await api(req, env, ctx, url);
    } catch (e) {
      if (e instanceof Fail) return reply(req, env, { error: e.code }, e.status);
      console.error("account error", e && e.stack || e);
      return reply(req, env, { error: "server" }, 500);
    }
  }
};
export {
  index_default as default
};
/*! Bundled license information:

@noble/hashes/esm/utils.js:
  (*! noble-hashes - MIT License (c) 2022 Paul Miller (paulmillr.com) *)

@noble/curves/esm/utils.js:
@noble/curves/esm/abstract/modular.js:
@noble/curves/esm/abstract/curve.js:
@noble/curves/esm/abstract/weierstrass.js:
@noble/curves/esm/_shortw_utils.js:
@noble/curves/esm/secp256k1.js:
  (*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) *)
*/
