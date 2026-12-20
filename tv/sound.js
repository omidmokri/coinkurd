/* entekhab.net/tv — sound. Author: Omid Dabbaghchi Mokri
   Everything is made here, in the viewer's own browser, so nothing is licensed from anyone (and nothing can be
   claimed by YouTube's Content ID: there is no recording, only code that plays live):
   - music: a slow generative ambient piece written in code (original, copyright-free); its mood follows the market —
     brighter major chords when Bitcoin is up on the day, softer minor ones when it is down;
   - cues: a bell for a new Bitcoin block, a low whoosh for a whale, a rising chime for an indicator signal;
   - voice: the site's own free Persian voice (Piper "amir", the same one as the site's read-aloud), run in a worker;
   - ducking: the music steps down whenever the voice or a cue plays.
   On the stream (?stream=1) it starts by itself; a visitor turns it on with the button (browsers need one click). */
(function () {
  'use strict';
  var d = document, STREAM = /[?&]stream=1(?:&|$)/.test(location.search);
  var ctx = null, master, music, cues, voice, verb, on = false, mood = 0, chordT = null, plT = null, ducks = 0;
  var MV = 0.16;   /* music level under nothing */

  function ac() {
    if (ctx) return ctx;
    var A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
    ctx = new A();
    master = ctx.createGain(); master.gain.value = 0.9;
    var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 0; cues = ctx.createGain(); cues.gain.value = 0.55; voice = ctx.createGain(); voice.gain.value = 1.15;
    /* a small hall: decaying noise as the impulse */
    verb = ctx.createConvolver(); var n = ctx.sampleRate * 3.2, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var ch = b.getChannelData(c); for (var i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    verb.buffer = b; var wet = ctx.createGain(); wet.gain.value = 0.42; verb.connect(wet); wet.connect(master);
    music.connect(master); music.connect(verb); cues.connect(master); cues.connect(verb); voice.connect(master);
    return ctx;
  }
  function duck(down) {
    if (!ctx) return; ducks = Math.max(0, ducks + (down ? 1 : -1));
    var t = ctx.currentTime; music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(ducks ? MV * 0.22 : MV, t, ducks ? 0.12 : 0.8);
  }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* ---------- music: calm, generative, never the same twice (Omid, Dec 20: «صداهای آرامش‌بخش ... متنوع و متفاوت ... تکرار ثابتی نداشته باشند») ----------
     Each colour theme of the channel has its own «room»: a scale, a key, a tempo, its instruments and a nature bed
     (ocean, rain, wind, a brook, a night garden or plain air). Inside a room the melody is written note by note by a
     slow random walk with phrases and rests, so nothing loops; every few minutes the room moves to a new key and a new
     pairing of instruments, crossfaded. The market still colours it: a brighter scale when Bitcoin is up on the day. */
  var SC = {   /* scale steps above the root */
    majP: [0, 2, 4, 7, 9], minP: [0, 3, 5, 7, 10], lyd: [0, 2, 4, 6, 7, 9, 11], dor: [0, 2, 3, 5, 7, 9, 10],
    sus: [0, 2, 5, 7, 10], mix: [0, 2, 4, 5, 7, 9, 10], aeo: [0, 2, 3, 5, 7, 8, 10]
  };
  var ROOMS = [   /* one per colour theme; voices: bell, kal (kalimba), flute, glass, harp */
    { name: 'شب بنفش', up: 'lyd', dn: 'dor', roots: [60, 62, 57], gap: [1600, 3600], v: ['bell', 'harp'], bed: 'night', pad: 0.9 },
    { name: 'شفق قطبی', up: 'majP', dn: 'sus', roots: [62, 64, 59], gap: [1900, 4200], v: ['glass', 'flute'], bed: 'wind', pad: 1 },
    { name: 'غروب طلایی', up: 'mix', dn: 'aeo', roots: [57, 55, 60], gap: [1500, 3200], v: ['harp', 'kal'], bed: 'stream', pad: 0.8 },
    { name: 'اقیانوس آرام', up: 'majP', dn: 'minP', roots: [55, 57, 53], gap: [2200, 4800], v: ['bell', 'flute'], bed: 'ocean', pad: 1 },
    { name: 'نئون شب', up: 'lyd', dn: 'aeo', roots: [61, 58, 63], gap: [1400, 3000], v: ['glass', 'kal'], bed: 'rain', pad: 0.85 },
    { name: 'زمرد و طلا', up: 'majP', dn: 'dor', roots: [59, 62, 64], gap: [1800, 3900], v: ['harp', 'flute'], bed: 'brook', pad: 0.9 }
  ];
  var room = ROOMS[0], root = 60, vi = 0, cur = [60, 64, 67, 71], pad = [], step = 2, phrase = 0, mvT = null, bed = null;
  function scale() { return SC[mood > 0.6 ? room.up : mood < -0.6 ? room.dn : (Math.random() < 0.5 ? room.up : room.dn)]; }
  function note(k) { var s = scale(), o = Math.floor(k / s.length), i = ((k % s.length) + s.length) % s.length; return root + o * 12 + s[i]; }
  function chord() {   /* a slow pad on degrees of the room's scale */
    var deg = [0, 3, 4, 2, 5][Math.floor(Math.random() * 5)], t = ctx.currentTime, old = pad; pad = [];
    cur = [note(deg), note(deg + 2), note(deg + 4), note(deg + 6)];
    old.forEach(function (o) { o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, 2.4); o.o.stop(t + 10); });
    cur.forEach(function (m, k) {
      var o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = k ? 'triangle' : 'sine'; o.frequency.value = hz(m - (k ? 12 : 24)); o.detune.value = (Math.random() - 0.5) * 10;
      f.type = 'lowpass'; f.frequency.value = 520 + k * 220; f.Q.value = 0.3;
      g.gain.value = 0; g.gain.setTargetAtTime((k ? 0.055 : 0.09) * room.pad, t, 3.2);
      o.connect(f); f.connect(g); g.connect(music); o.start(t); pad.push({ o: o, g: g });
    });
  }
  function voiceNote(kind, m, t, vol) {   /* soft instruments, each a few oscillators with its own envelope */
    var g = ctx.createGain(), o = ctx.createOscillator(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; o.frequency.value = hz(m);
    var len = 2.8, att = 0.02, peak = vol;
    if (kind === 'flute') { o.type = 'sine'; att = 0.35; len = 2.4; f.frequency.value = 2400; var lf = ctx.createOscillator(), lg = ctx.createGain(); lf.frequency.value = 4.6; lg.gain.value = 3; lf.connect(lg); lg.connect(o.detune); lf.start(t); lf.stop(t + len + 0.1); peak = vol * 0.8; }
    else if (kind === 'kal') { o.type = 'triangle'; len = 1.4; f.frequency.value = 1800; }
    else if (kind === 'glass') { o.type = 'sine'; len = 4.2; f.frequency.value = 5000; var o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.frequency.value = hz(m) * 2.76; g2.gain.value = 0.25; o2.connect(g2); g2.connect(g); o2.start(t); o2.stop(t + len); }
    else if (kind === 'harp') { o.type = 'triangle'; len = 3.2; f.frequency.value = 2600; }
    else { o.type = 'sine'; len = 3.4; f.frequency.value = 4000; var o3 = ctx.createOscillator(), g3 = ctx.createGain(); o3.frequency.value = hz(m) * 2; g3.gain.value = 0.18; o3.connect(g3); g3.connect(g); o3.start(t); o3.stop(t + len); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0006, t + len);
    o.connect(g); g.connect(f); f.connect(music); o.start(t); o.stop(t + len + 0.1);
  }
  function pluck() {   /* the melody: a random walk on the scale, in phrases of 3 to 7 notes with breaths between */
    if (!on) return; var t = ctx.currentTime;
    step = Math.max(-2, Math.min(12, step + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
    voiceNote(room.v[vi % room.v.length], note(step) + 12, t, 0.05);
    if (Math.random() < 0.18) voiceNote(room.v[(vi + 1) % room.v.length], note(step + 2) + 12, t + 0.05, 0.03);   /* a soft third now and then */
    var g = room.gap, wait = g[0] + Math.random() * (g[1] - g[0]);
    if (--phrase <= 0) { phrase = 3 + Math.floor(Math.random() * 5); wait += 2500 + Math.random() * 4000; vi++; }   /* a breath */
    plT = setTimeout(pluck, mood > 0.6 ? wait * 0.85 : wait);
  }
  /* nature beds, all made from filtered noise: no recording anywhere */
  var NB = null;
  function noise() { if (NB) return NB; var n = ctx.sampleRate * 9; NB = ctx.createBuffer(1, n, ctx.sampleRate); var ch = NB.getChannelData(0), last = 0; for (var i = 0; i < n; i++) { var w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; ch[i] = w * 0.6 + last * 3; } return NB; }
  function lfo(param, rate, depth, base) { var o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(param); param.value = base; o.start(); return o; }
  function makeBed(kind) {
    if (kind === 'air') return null;
    var src = ctx.createBufferSource(); src.buffer = noise(); src.loop = true; src.playbackRate.value = 0.9 + Math.random() * 0.2;
    var f = ctx.createBiquadFilter(), g = ctx.createGain(), L = [];
    g.gain.value = 0;
    if (kind === 'ocean') { f.type = 'lowpass'; f.Q.value = 0.5; L.push(lfo(f.frequency, 0.07, 420, 620)); L.push(lfo(g.gain, 0.07, 0.035, 0.05)); }
    else if (kind === 'rain') { f.type = 'highpass'; f.frequency.value = 1400; L.push(lfo(g.gain, 0.03, 0.006, 0.03)); }
    else if (kind === 'wind') { f.type = 'bandpass'; f.Q.value = 1.4; L.push(lfo(f.frequency, 0.045, 380, 700)); L.push(lfo(g.gain, 0.05, 0.02, 0.035)); }
    else if (kind === 'stream' || kind === 'brook') { f.type = 'bandpass'; f.Q.value = 0.9; L.push(lfo(f.frequency, 0.6, 500, kind === 'brook' ? 1900 : 1300)); L.push(lfo(g.gain, 0.21, 0.008, 0.028)); }
    else { f.type = 'lowpass'; f.frequency.value = 380; L.push(lfo(g.gain, 0.02, 0.006, 0.02)); }   /* night: a low hush, with crickets below */
    src.connect(f); f.connect(g); g.connect(master); src.start();
    var b = { src: src, g: g, L: L, k: kind, t: null };
    if (kind === 'night') b.t = setInterval(function () { if (on && Math.random() < 0.5) { var t = ctx.currentTime; for (var c = 0; c < 3; c++) tone(4200 + Math.random() * 300, t + c * 0.09, 0.05, 0.004, 'sine', master); } }, 2600);
    if (kind === 'rain') b.t = setInterval(function () { if (on) { var t = ctx.currentTime; for (var c = 0; c < 4; c++) tone(2200 + Math.random() * 2600, t + Math.random() * 0.9, 0.04, 0.003, 'sine', master); } }, 900);
    return b;
  }
  function dropBed(b) { if (!b) return; var t = ctx.currentTime; clearInterval(b.t); b.g.gain.cancelScheduledValues(t); b.L.forEach(function (o) { try { o.stop(); } catch (e) { } }); b.g.gain.setTargetAtTime(0, t, 2.5); b.src.stop(t + 9); }
  function movement() {   /* every few minutes: a new key and a new pairing of voices inside the room */
    root = room.roots[Math.floor(Math.random() * room.roots.length)] + (Math.random() < 0.3 ? 12 : 0) - 12 * (Math.random() < 0.3 ? 1 : 0);
    vi = Math.floor(Math.random() * 4); step = 2 + Math.floor(Math.random() * 4);
    clearTimeout(mvT); mvT = setTimeout(movement, (240 + Math.random() * 300) * 1000);
  }
  function setRoom(i) {   /* called when the channel's colour theme changes */
    room = ROOMS[((i % ROOMS.length) + ROOMS.length) % ROOMS.length];
    if (!on || !ctx) return; movement(); chord();
    var old = bed; bed = makeBed(room.bed); dropBed(old);
  }

  /* ---------- cues ---------- */
  function tone(f, at, len, vol, type, dest) {
    var o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, at + len);
    o.connect(g); g.connect(dest || cues); o.start(at); o.stop(at + len + 0.05);
  }
  var CUE = {
    block: function (t) { tone(988, t, 2.4, 0.22); tone(1482, t, 1.6, 0.09); tone(1976, t + 0.02, 0.9, 0.05); tone(659, t + 0.18, 2.2, 0.12); },
    whale: function (t) {
      var n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * 2.4, ctx.sampleRate), ch = b.getChannelData(0);
      for (var i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      n.buffer = b; var f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = 2.5;
      f.frequency.setValueAtTime(1300, t); f.frequency.exponentialRampToValueAtTime(140, t + 2.2);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32, t + 0.5); g.gain.exponentialRampToValueAtTime(0.001, t + 2.3);
      n.connect(f); f.connect(g); g.connect(cues); n.start(t);
      var o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(42, t + 2);
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(0.35, t + 0.3); og.gain.exponentialRampToValueAtTime(0.001, t + 2.4);
      o.connect(og); og.connect(cues); o.start(t); o.stop(t + 2.5);
    },
    signal: function (t, up) { (up === false ? [84, 79, 76, 72] : [72, 76, 79, 84]).forEach(function (m, k) { tone(hz(m), t + k * 0.13, 1.2, 0.16, 'triangle'); }); },
    news: function (t) { tone(hz(81), t, 0.5, 0.14); tone(hz(76), t + 0.16, 0.8, 0.14); }
  };
  function cue(name, arg) {
    if (!on || !ctx || !CUE[name]) return; duck(true); CUE[name](ctx.currentTime + 0.03, arg); setTimeout(function () { duck(false); }, 2200);
  }

  /* ---------- the Persian voice (the site's own Piper "amir") ---------- */
  var W = null, wid = 0, wait = {}, R = null, busy = false, queue = [];
  function worker() {
    if (W) return W;
    W = new Worker('/assets/reader-worker.js?v=9', { type: 'module' });
    W.onmessage = function (e) { var m = e.data || {}; if (m.id && wait[m.id]) { wait[m.id](m); delete wait[m.id]; } };
    return W;
  }
  function synth(text) { return new Promise(function (res) { var id = ++wid; wait[id] = res; worker().postMessage({ id: id, op: 'synth', lang: 'fa', text: text, rate: 0.96 }); setTimeout(function () { if (wait[id]) { delete wait[id]; res({ ok: false }); } }, 120000); }); }
  function lib() { return R ? Promise.resolve(R) : import('/assets/reader.js?v=9').then(function (m) { R = m; return m; }); }
  function playPcm(pcm, sr) {
    return new Promise(function (res) {
      var b = ctx.createBuffer(1, pcm.length, sr); b.copyToChannel(pcm, 0);
      var s = ctx.createBufferSource(); s.buffer = b; s.connect(voice); s.onended = res; s.start();
    });
  }
  function speak(text, opt) {   /* queue one bulletin; returns when it has been read (or failed) */
    return new Promise(function (done) { queue.push({ t: text, done: done, cb: opt && opt.onStart }); pump(); });
  }
  function pump() {
    if (busy || !queue.length) return; if (!on || !ctx) { queue.splice(0).forEach(function (q) { q.done(false); }); return; }
    busy = true; var q = queue.shift();
    lib().then(function (m) {
      var parts = [];
      m.normalize(q.t, 'fa').split(/(?<=[.!?؟؛])\s+/).forEach(function (sn) { sn = sn.trim(); if (!sn) return; m.chunk(sn, 'fa').forEach(function (r) { var x = sn.slice(r[0], r[1]).trim(); if (x) parts.push(x); }); });
      var i = 0, started = false;
      /* render the next part while this one plays */
      var nextP = parts.length ? synth(parts[0]) : null;
      function step() {
        if (i >= parts.length) return finish(true);
        nextP.then(function (r) {
          i++; nextP = i < parts.length ? synth(parts[i]) : null;
          if (!r || !r.ok) return finish(false);
          if (!started) { started = true; duck(true); if (q.cb) try { q.cb(); } catch (e) { } }
          playPcm(r.pcm, r.sr).then(function () { if (nextP) step(); else finish(true); });
        });
      }
      function finish(ok) { if (started) duck(false); busy = false; q.done(ok); pump(); }
      if (!parts.length) return finish(false); step();
    }, function () { busy = false; q.done(false); pump(); });
  }

  /* ---------- on / off ---------- */
  function start() {
    if (on) return; if (!ac()) return; on = true;
    if (ctx.state === 'suspended') ctx.resume();
    movement(); chord(); chordT = setInterval(chord, 14000); plT = setTimeout(pluck, 1500); bed = makeBed(room.bed);
    music.gain.setTargetAtTime(MV, ctx.currentTime, 2.5);
    btn && btn.classList.add('on'); try { localStorage.setItem('ek_tv_snd', '1'); } catch (e) { }
  }
  function stop() {
    if (!on) return; on = false; clearInterval(chordT); clearTimeout(plT); clearTimeout(mvT); dropBed(bed); bed = null;
    music.gain.setTargetAtTime(0, ctx.currentTime, 0.4); btn && btn.classList.remove('on');
    try { localStorage.setItem('ek_tv_snd', '0'); } catch (e) { }
  }
  var btn = null;
  function button() {
    if (STREAM) return; btn = d.createElement('button'); btn.className = 'tv-snd'; btn.type = 'button';
    btn.innerHTML = '<i></i><span class="a">پخش صدا</span><span class="b">قطع صدا</span>';
    btn.onclick = function () { on ? stop() : start(); }; d.body.appendChild(btn);
  }
  function setMood(chg24) { mood = isFinite(chg24) ? chg24 : 0; }

  function init() {
    button();
    if (STREAM) {   /* the stream's browser plays without a click; keep trying until the context runs */
      start(); var k = setInterval(function () { if (ctx && ctx.state === 'running') clearInterval(k); else if (ctx) ctx.resume(); }, 2000);
      worker(); lib();   /* warm the voice up before the first bulletin */
    }
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();

  window.TVSND = { room: setRoom, rooms: ROOMS, cue: cue, speak: speak, start: start, stop: stop, setMood: setMood, get on() { return on; },
    credit: 'موسیقی: ساختهٔ خود انتخاب، بی‌کپی‌رایت • صدای فارسی: Piper (amir)' };
})();
