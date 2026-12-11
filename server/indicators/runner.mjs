// Entekhab indicator runner for Omid's own server.
// Signs in to his vault with the server key (read-only runner sign-in), opens the vault's /runner page in a
// headless Chromium and leaves its automatic mode running day and night. The indicators run inside that page,
// exactly as on his PC; only their results go to the site. This file never reads, logs or stores indicator code:
// it logs only the page's one-line state.
import { chromium } from 'playwright-core';
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const VAULT = (process.env.VAULT_URL || '').replace(/\/+$/, '');
if (!(/^https:\/\/[a-z0-9.-]+$/i.test(VAULT) || (process.env.RUNNER_TEST === '1' && /^http:\/\/127\.0\.0\.1:\d+$/.test(VAULT)))) { console.error('VAULT_URL must be https://host'); process.exit(2); }
const KEY = createPrivateKey(readFileSync(process.env.KEY_FILE || '/run/secrets/runner.key'));
const RELOGIN_MS = 20 * 3600e3, LOOK_MS = 60e3;
const log = (...a) => console.log(new Date().toISOString().slice(0, 19).replace('T', ' '), ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));

function signature() {
  const ts = Date.now();
  return { ts, sig: sign(null, Buffer.from('entekhab-runner-login|' + ts), KEY).toString('base64') };
}
// the browser signs in itself, so the vault's cookie lands in it exactly as it does on a PC
async function signIn() {
  const st = await page.evaluate(async b => {
    const r = await fetch('/auth/machine', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
    return r.status;
  }, signature());
  if (st !== 200) throw new Error('sign-in refused (' + st + ')');
}

let ctx, page, signedAt = 0, lastState = '', sameSince = Date.now();
async function open() {
  if (!page || page.isClosed()) {
    page = await ctx.newPage();
    page.on('crash', () => { log('page crashed; opening it again'); page = null; });
  }
  await page.goto(VAULT + '/runner', { waitUntil: 'domcontentloaded', timeout: 60e3 });
  await signIn(); signedAt = Date.now();
  await page.goto(VAULT + '/runner', { waitUntil: 'domcontentloaded', timeout: 60e3 });
  await page.waitForSelector('#state', { timeout: 60e3 });
  log('runner page open; automatic mode:', await page.$eval('#auto', e => e.checked ? 'on' : 'off'));
}

async function look() {
  const st = await page.$eval('#state', e => e.textContent.trim().slice(0, 200)).catch(() => null);
  if (st === null) throw new Error('runner page is not showing');
  if (/ورودت تموم شده/.test(st)) throw new Error('signed out');
  if (st !== lastState) { log('state:', st); lastState = st; sameSince = Date.now(); }
}

async function main() {
  ctx = await chromium.launchPersistentContext(process.env.PROFILE_DIR || '/tmp/profile', {
    headless: true, args: ['--disable-dev-shm-usage', '--js-flags=--max-old-space-size=2048'], viewport: { width: 1280, height: 900 }, locale: 'fa-IR',
  });
  let fails = 0;
  for (;;) {
    try {
      if (!page || page.isClosed() || Date.now() - signedAt > RELOGIN_MS) await open();
      await look(); fails = 0;
    } catch (e) {
      fails++; log('problem:', String(e && e.message || e).slice(0, 200), '- trying again');
      try { if (page && !page.isClosed()) await page.close(); } catch { }
      page = null;
      await sleep(Math.min(30 * 60e3, 30e3 * 2 ** Math.min(fails, 6)));
      continue;
    }
    await sleep(LOOK_MS);
  }
}
process.on('SIGTERM', async () => { try { await ctx?.close(); } catch { } process.exit(0); });
main().catch(e => { log('stopped:', String(e && e.message || e).slice(0, 200)); process.exit(1); });
