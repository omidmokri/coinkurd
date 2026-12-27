-- entekhab.net account service (Cloudflare D1). Apply with:  npx wrangler d1 execute entekhab-account --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS users      (id TEXT PRIMARY KEY, created INTEGER NOT NULL, rev INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS identities (provider TEXT NOT NULL, subject TEXT NOT NULL, user_id TEXT NOT NULL, label TEXT,
                                       created INTEGER NOT NULL, PRIMARY KEY (provider, subject));
CREATE INDEX IF NOT EXISTS identities_user ON identities(user_id);
CREATE TABLE IF NOT EXISTS passkeys   (cred_id TEXT PRIMARY KEY, user_id TEXT NOT NULL, jwk TEXT NOT NULL, alg INTEGER NOT NULL,
                                       counter INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, last_used INTEGER);
CREATE INDEX IF NOT EXISTS passkeys_user ON passkeys(user_id);
CREATE TABLE IF NOT EXISTS sessions   (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created INTEGER NOT NULL,
                                       expires INTEGER NOT NULL, seen INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS data       (user_id TEXT NOT NULL, k TEXT NOT NULL, v TEXT, t INTEGER NOT NULL, rev INTEGER NOT NULL,
                                       size INTEGER NOT NULL, PRIMARY KEY (user_id, k));
CREATE INDEX IF NOT EXISTS data_rev ON data(user_id, rev);
CREATE TABLE IF NOT EXISTS flows      (id TEXT PRIMARY KEY, kind TEXT NOT NULL, data TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rate       (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset INTEGER NOT NULL);
-- the chart's alerts to «فضای من» and e-mail (src/alerts.js). box: sealed with DATA_KEY. ref: the random name the checking service knows a rule by.
CREATE TABLE IF NOT EXISTS al_rules   (user_id TEXT NOT NULL, aid TEXT NOT NULL, ref TEXT NOT NULL UNIQUE, h TEXT, gen INTEGER NOT NULL, dest INTEGER NOT NULL,
                                       exp INTEGER NOT NULL DEFAULT 0, box TEXT, upd INTEGER NOT NULL, t INTEGER NOT NULL, no INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, aid));
CREATE INDEX IF NOT EXISTS al_rules_upd ON al_rules(upd);
CREATE TABLE IF NOT EXISTS al_events  (user_id TEXT NOT NULL, ek TEXT NOT NULL, aid TEXT NOT NULL, t INTEGER NOT NULL, box TEXT, seen INTEGER NOT NULL DEFAULT 0,
                                       hid INTEGER NOT NULL DEFAULT 0, late INTEGER NOT NULL DEFAULT 0, mail INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, ek));
CREATE INDEX IF NOT EXISTS al_events_t ON al_events(user_id, t);
CREATE TABLE IF NOT EXISTS al_mail    (user_id TEXT PRIMARY KEY, eh TEXT NOT NULL, sh TEXT NOT NULL UNIQUE, box TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS al_meta    (k TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, v TEXT);
-- the weekly newsletter (src/news.js): only confirmed addresses, sealed; kh finds the same address again, sh is the stop link's hash, last: the last issue sent
CREATE TABLE IF NOT EXISTS nl_subs    (id TEXT PRIMARY KEY, kh TEXT NOT NULL UNIQUE, sh TEXT NOT NULL UNIQUE, box TEXT NOT NULL, lang TEXT NOT NULL, created INTEGER NOT NULL, last TEXT NOT NULL DEFAULT '');
