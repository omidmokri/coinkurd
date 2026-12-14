/* entekhab.net/tv — sound. Everything is made here, in the viewer's own browser, so nothing is licensed from anyone:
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

  /* ---------- music ---------- */
  /* chord roots and colours: up = Lydian/major warmth, down = Dorian/minor, flat = suspended */
  var UP = [[60, 64, 67, 71, 74], [57, 64, 67, 72, 76], [65, 69, 72, 76, 79], [62, 66, 69, 74, 78]],
      DN = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 69], [55, 58, 62, 65, 70], [50, 57, 60, 65, 69]],
      FL = [[60, 62, 67, 72, 74], [57, 62, 64, 69, 71], [53, 55, 60, 65, 67], [55, 60, 62, 67, 69]];
  var ci = 0, cur = UP[0], pad = [];
  function chord() {
    var set = mood > 0.6 ? UP : mood < -0.6 ? DN : FL; ci = (ci + 1 + (Math.random() < 0.3 ? 1 : 0)) % set.length; cur = set[ci];
    var t = ctx.currentTime, old = pad; pad = [];
    old.forEach(function (o) { o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, 1.6); o.o.stop(t + 7); });
    cur.slice(0, 4).forEach(function (m, k) {
      var o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = k ? 'triangle' : 'sine'; o.frequency.value = hz(m - (k ? 12 : 24)); o.detune.value = (Math.random() - 0.5) * 9;
      f.type = 'lowpass'; f.frequency.value = 700 + k * 260; f.Q.value = 0.4;
      g.gain.value = 0; g.gain.setTargetAtTime(k ? 0.07 : 0.11, t, 2.2);
      o.connect(f); f.connect(g); g.connect(music); o.start(t); pad.push({ o: o, g: g });
    });
  }
  function pluck() {   /* a soft bell arpeggio over the pad */
    if (!on) return; var t = ctx.currentTime, m = cur[Math.floor(Math.random() * cur.length)] + (Math.random() < 0.4 ? 12 : 0);
    var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = hz(m);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + 2.6);
    o.connect(g); g.connect(music); o.start(t); o.stop(t + 2.8);
    plT = setTimeout(pluck, (mood > 0.6 ? 700 : 1100) + Math.random() * 1400);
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
    chord(); chordT = setInterval(chord, 9000); plT = setTimeout(pluck, 1500);
    music.gain.setTargetAtTime(MV, ctx.currentTime, 2.5);
    btn && btn.classList.add('on'); try { localStorage.setItem('ek_tv_snd', '1'); } catch (e) { }
  }
  function stop() {
    if (!on) return; on = false; clearInterval(chordT); clearTimeout(plT);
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

  window.TVSND = { cue: cue, speak: speak, start: start, stop: stop, setMood: setMood, get on() { return on; },
    credit: 'موسیقی: ساختهٔ خود انتخاب، بی‌کپی‌رایت • صدای فارسی: Piper (amir)' };
})();
