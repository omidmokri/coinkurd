// entekhab.net 24/7 YouTube live («تلویزیون انتخاب» at /tv/?stream=1, or «نبرد من» at /battle/?stream=1). A real Chromium window on a virtual screen (Xvfb) shows the page,
// PulseAudio collects its sound, ffmpeg sends picture + sound to YouTube. MODE=bench only measures and prints one line.
// The stream key is read from KEY_FILE and never written to the log.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const E = process.env;
const MODE = E.MODE || 'live';
const W = +E.WIDTH || 1920, H = +E.HEIGHT || 1080, FPS = +E.FPS || 30;
// RENDER_SCALE < 1 draws the page on a smaller screen and lets ffmpeg enlarge it to WIDTHxHEIGHT: far less work for a busy
// processor, same picture, a little softer. The page is laid out exactly as at full size (device scale factor = RENDER_SCALE).
const RS = Math.min(1, Math.max(.4, +E.RENDER_SCALE || 1)), RW = 2 * Math.round(W * RS / 2), RH = 2 * Math.round(H * RS / 2);
const VB = +E.VBITRATE || 8000, PRESET = E.PRESET || 'veryfast', GL = E.GL || 'swiftshader';
const PANEL = E.PANEL === '1';
const URL1 = E.PAGE_URL || 'https://entekhab.net/battle/?stream=1';
// The panel lives in /tv/dual.html for now (the plain /tv/ page has no panel), so PANEL mode opens that page.
const URLP = PANEL ? URL1.replace(/\/tv\/(index\.html)?(?=[?#]|$)/, '/tv/dual.html') : URL1;
const URL0 = PANEL && !/[?&]dual=1/.test(URLP) ? URLP + (URLP.includes('?') ? '&' : '?') + 'dual=1' : URLP;
const INGEST = E.INGEST || 'rtmps://a.rtmps.youtube.com:443/live2';
const BENCH_S = +E.BENCH_SECONDS || 20;
const RELAY = E.RELAY_PORT === '0' ? 0 : (+E.RELAY_PORT || 5010);   // local copy for Instagram; 0 turns it off
// PANEL=1: the page (with &dual=1) also draws the upright 9:16 phone panel to the right of the 16:9 picture. The window
// grows to hold both; YouTube's picture is still cut from the top left exactly as before, and the panel's place on the
// virtual screen is written to /tmp/panel.geo for 'entekhab-stream instagram' (Omid, Dec 15). Off: nothing changes.
const PWC = PANEL ? Math.round(H * 15 / 16) : 0, PHC = PANEL ? Math.round(H * 5 / 3) : 0;   // panel, CSS px (675×1200 for 720p)
const WW = W + PWC, WH = Math.max(H, PHC);                                                // the whole window, CSS px
const SW = 2 * Math.round(WW * RS / 2), SH = 2 * Math.round(WH * RS / 2);                 // the virtual screen, real px
const PGEO = PANEL ? { w: 2 * Math.floor(PWC * RS / 2), h: 2 * Math.floor(PHC * RS / 2), x: Math.ceil(W * RS), y: 0 } : null;
const DISP = ':99';
let KEY = '';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clean = s => (KEY ? String(s).split(KEY).join('***') : String(s));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), clean(a.join(' ')));
const fatal = m => { log('#fatal', m); process.exit(1); };

if (MODE === 'live') {
  try { KEY = readFileSync(E.KEY_FILE || '/run/secrets/youtube.key', 'utf8').trim(); } catch (e) { fatal('no stream key file'); }
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(KEY)) fatal('the stream key does not look right');
}

function run(cmd, args, name, env) {
  const p = spawn(cmd, args, { env: { ...process.env, ...(env || {}) }, stdio: ['ignore', 'pipe', 'pipe'] });
  p.stderr.on('data', d => { const t = String(d).trim(); if (t && !/^\s*$/.test(t)) for (const l of t.split('\n').slice(-3)) log(`[${name}]`, l.slice(0, 300)); });
  return p;
}
async function waitFor(path, ms) { const t = Date.now(); while (!existsSync(path)) { if (Date.now() - t > ms) return false; await sleep(200); } return true; }

/* 1. virtual screen and sound card */
const xvfb = run('Xvfb', [DISP, '-screen', '0', `${SW}x${SH}x24`, '-nolisten', 'tcp', '-nocursor'], 'xvfb');
xvfb.on('exit', c => fatal('virtual screen stopped (' + c + ')'));
if (!(await waitFor('/tmp/.X11-unix/X99', 15000))) fatal('virtual screen did not start');
mkdirSync('/tmp/xdg', { recursive: true, mode: 0o700 });
let AUDIO = true;
const pulse = run('pulseaudio', ['--daemonize=no', '--exit-idle-time=-1', '--disallow-exit', '--disable-shm=yes', '-n',
  '--load=module-native-protocol-unix', '--load=module-null-sink sink_name=s sink_properties=device.description=stream',
  '--load=module-always-sink'], 'pulse');
pulse.on('exit', c => { if (AUDIO) log('#warn sound card stopped (' + c + '), stream goes on without sound after the next restart'); AUDIO = false; });
if (!(await waitFor('/tmp/xdg/pulse/native', 15000))) { AUDIO = false; log('#warn no sound card; the stream will be silent'); }

/* 2. the browser */
const GLARGS = GL === 'llvmpipe' ? ['--use-gl=angle', '--use-angle=gl'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
/* one persistent window: --kiosk only covers the browser's first window, so the page must live in it (no tab bar, no address bar) */
const PROFILE = '/tmp/chrome-profile';
mkdirSync(PROFILE + '/Default', { recursive: true });
writeFileSync(PROFILE + '/Default/Preferences', JSON.stringify({ translate: { enabled: false }, translate_blocked_languages: ['fa', 'en', 'ku'],
  intl: { accept_languages: 'fa,en' }, browser: { has_seen_welcome_page: true }, profile: { exit_type: 'Normal', exited_cleanly: true } }));
const ctx = await chromium.launchPersistentContext(PROFILE, {
  headless: false, viewport: null, locale: 'fa-IR', timezoneId: 'UTC',
  env: { ...process.env, DISPLAY: DISP },
  ignoreDefaultArgs: ['--enable-automation', '--mute-audio', '--hide-scrollbars'],
  args: ['--kiosk', '--start-fullscreen', `--window-size=${WW},${WH}`, '--window-position=0,0', '--autoplay-policy=no-user-gesture-required', '--lang=fa',
    '--no-first-run', '--noerrdialogs', '--disable-infobars', '--disable-session-crashed-bubble', '--hide-crash-restore-bubble',
    '--disable-translate', '--ignore-gpu-blocklist', `--force-device-scale-factor=${RS}`, ...GLARGS],
}).catch(e => fatal('browser did not start: ' + e.message));
let CLOSING = false;
ctx.on('close', () => { if (!CLOSING) fatal('browser closed'); });
const browser = ctx;
await ctx.addInitScript({ content: readFileSync('/app/overlay.js', 'utf8') });
const page = ctx.pages()[0] || await ctx.newPage();
for (const p of ctx.pages()) if (p !== page) await p.close().catch(() => {});
page.on('crash', () => { log('#warn page crashed, reloading'); page.reload({ timeout: 90000 }).catch(() => fatal('page did not come back')); });
page.on('pageerror', e => log('[page]', String(e.message || e).slice(0, 200)));
await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(e => fatal('page did not open: ' + e.message));
const gpu = await page.evaluate(() => { try { const c = document.createElement('canvas').getContext('webgl'), x = c.getExtension('WEBGL_debug_renderer_info'); return c.getParameter(x.UNMASKED_RENDERER_WEBGL); } catch (e) { return 'none'; } }).catch(() => 'none');
if (PGEO) writeFileSync('/tmp/panel.geo', `${PGEO.w}x${PGEO.h}+${PGEO.x}+${PGEO.y}\n`);
log(`#start ${W}x${H}${RS < 1 ? ` (drawn at ${RW}x${RH})` : ''}${PGEO ? ` + phone panel ${PGEO.w}x${PGEO.h}` : ''}@${FPS} ${VB}k ${PRESET} gl=${GL} (${String(gpu).slice(0, 80)}) sound=${AUDIO ? 'on' : 'off'} mode=${MODE}`);
await sleep(25000);   // the scene loads, connects to the exchanges and settles

const pageFps = async (s = 8) => page.evaluate(ms => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(+(n * 1000 / (performance.now() - t0)).toFixed(1)); }; requestAnimationFrame(f); }), s * 1000).catch(() => 0);
const price = () => page.evaluate(() => (document.querySelector('#px,#tv-btc') || {}).textContent || '').catch(() => '');

/* 3. ffmpeg */
function ffArgs(out) {
  const a = ['-hide_banner', '-loglevel', 'error', '-nostats', '-progress', 'pipe:1',
    '-thread_queue_size', '1024', '-f', 'x11grab', '-draw_mouse', '0', '-framerate', String(FPS), '-video_size', `${RW}x${RH}`, '-i', `${DISP}.0+0,0`];
  if (AUDIO) a.push('-thread_queue_size', '1024', '-f', 'pulse', '-i', 's.monitor');
  else a.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100');
  if (RS < 1) a.push('-vf', `scale=${W}:${H}:flags=bicubic`);
  a.push('-c:v', 'libx264', '-preset', PRESET, '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-b:v', VB + 'k', '-maxrate', VB + 'k', '-bufsize', 2 * VB + 'k', '-g', String(2 * FPS), '-keyint_min', String(2 * FPS), '-sc_threshold', '0',
    '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', '-shortest');
  if (out === 'null') return [...a, '-f', 'null', '-'];
  // live: the same encoded picture goes to YouTube and, as a copy on this container's own loopback, to RELAY_PORT, where
  // 'entekhab-stream instagram' can pick it up without encoding again. Nothing listening there costs nothing, and a failure
  // of that copy is ignored (onfail=ignore), so it can never stop the YouTube live.
  if (RELAY > 0) return [...a, '-map', '0:v', '-map', '1:a', '-flags', '+global_header', '-f', 'tee',
    `[f=flv:flvflags=no_duration_filesize]${out}|[f=mpegts:onfail=ignore]udp://127.0.0.1:${RELAY}?pkt_size=1316`];
  return [...a, '-f', 'flv', '-flvflags', 'no_duration_filesize', out];
}
let prog = {};
function startFf(out) {
  const p = run('ffmpeg', ffArgs(out), 'ffmpeg', { DISPLAY: DISP });
  let buf = '';
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); const m = /^(\w+)=(.*)$/.exec(l.trim()); if (m) prog[m[1]] = m[2]; } });
  return p;
}

if (MODE === 'bench') {
  if (E.SHOT) await new Promise(r => spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'x11grab', '-video_size', `${RW}x${RH}`, '-i', `${DISP}.0+0,0`, '-frames:v', '1', E.SHOT]).on('exit', r));
  if (E.SHOT && AUDIO) await new Promise(r => { let o = ''; const f = spawn('ffmpeg', ['-hide_banner', '-nostats', '-f', 'pulse', '-i', 's.monitor', '-t', '8', '-af', 'volumedetect', '-f', 'null', '-']);
    f.stderr.on('data', d => o += d); f.on('exit', () => { log('#sound', (o.match(/(mean|max)_volume: [-\d.]+ dB/g) || ['none']).join(' · ')); r(); }); });
  const idle = await pageFps(8);
  const ff = startFf('null'); prog = {};
  // with the panel: a second encode of the panel alone, the same settings as 'entekhab-stream instagram' uses
  const pf = PGEO ? run('nice', ['-n', '10', 'ffmpeg', '-hide_banner', '-loglevel', 'error', '-nostats', '-f', 'x11grab', '-draw_mouse', '0', '-framerate', String(FPS),
    '-video_size', `${PGEO.w}x${PGEO.h}`, '-i', `${DISP}.0+${PGEO.x},${PGEO.y}`, '-vf', 'scale=720:1280:flags=bicubic', '-c:v', 'libx264', '-preset', 'ultrafast',
    '-tune', 'zerolatency', '-threads', '2', '-pix_fmt', 'yuv420p', '-b:v', '2500k', '-f', 'null', '-'], 'panel', { DISPLAY: DISP }) : null;
  const cpu = () => { const a = readFileSync('/proc/stat', 'utf8').split('\n')[0].trim().split(/\s+/).slice(1).map(Number); return [a.reduce((x, y) => x + y, 0), a[3] + (a[4] || 0)]; };
  await sleep(5000); const t0 = Date.now(), f0 = +prog.frame || 0, c0 = cpu();
  const busy = await pageFps(BENCH_S - 6);
  await sleep(1000);
  const enc = ((+prog.frame || 0) - f0) / ((Date.now() - t0) / 1000), c1 = cpu();
  const cpuBusy = +(100 * (1 - (c1[1] - c0[1]) / Math.max(1, c1[0] - c0[0]))).toFixed(1);
  ff.kill('SIGINT'); if (pf) pf.kill('SIGINT');
  const p = await price();
  console.log('#bench ' + JSON.stringify({ w: W, h: H, rs: RS, fps: FPS, gl: GL, gpu: String(gpu).slice(0, 60), pageFpsIdle: idle, pageFpsEncoding: busy, encodeFps: +enc.toFixed(1), speed: prog.speed || '', cpuBusyPct: cpuBusy, panel: PGEO ? `${PGEO.w}x${PGEO.h}` : 'off', sound: AUDIO, price: p }));
  CLOSING = true; await browser.close().catch(() => {}); process.exit(0);
}

/* live: keep ffmpeg running, restart it when it drops; report once every 5 minutes */
const OUT = `${INGEST}/${KEY}`;
const fails = [];
let ff;
const loopFf = () => {
  prog = {}; ff = startFf(OUT);
  ff.on('exit', code => {
    const now = Date.now(); fails.push(now); while (fails.length && now - fails[0] > 600e3) fails.shift();
    log(`#warn sending stopped (code ${code}); again in 10 s`);
    if (fails.length >= 6) fatal('sending to YouTube failed 6 times in 10 minutes');
    setTimeout(loopFf, 10000);
  });
};
loopFf();
const report = async () => log(`#state page ${await pageFps(5)} fps · sent ${prog.fps || '?'} fps · speed ${prog.speed || '?'} · ${(+prog.total_size / 1e9 || 0).toFixed(2)} GB this run · price ${await price()}`);
setTimeout(report, 60000); setInterval(report, 300000);
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { try { ff && ff.kill('SIGINT'); } catch (e) {} setTimeout(() => process.exit(0), 1500); });
