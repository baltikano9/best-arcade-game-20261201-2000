/* audio.js - tiny WebAudio bleeps, no files and no network. Silent until the first key/click. */
(function () {
  'use strict';
  const VH = window.VH;
  const A = (VH.Audio = { muted: false });
  let ac = null;
  let master = null;
  let noiseBuf = null;

  A.init = function () {
    if (ac) {
      if (ac.state === 'suspended') ac.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      ac = new Ctor();
      master = ac.createGain();
      master.gain.value = A.muted ? 0 : 0.45;
      master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.6), ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) {
      ac = null;
    }
  };

  A.toggle = function () {
    A.muted = !A.muted;
    if (master) master.gain.value = A.muted ? 0 : 0.45;
    return A.muted;
  };

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ac || A.muted) return;
    const t = ac.currentTime + (delay || 0);
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function noise(dur, vol, fFrom, fTo, delay) {
    if (!ac || A.muted) return;
    const t = ac.currentTime + (delay || 0);
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(fFrom, t);
    f.frequency.exponentialRampToValueAtTime(fTo, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + dur + 0.03);
  }

  // Collect chime: climbs a whole tone per multiplier step, so a long combo audibly rises.
  A.collect = function (mult, gold) {
    const f = 520 * Math.pow(2, ((mult - 1) * 2) / 12);
    tone(f, 0.12, 'triangle', 0.32);
    tone(f * 1.5, 0.16, 'triangle', 0.26, null, 0.05);
    if (gold) tone(f * 2, 0.22, 'sine', 0.24, null, 0.1);
  };
  A.hit = function () {
    tone(120, 0.35, 'sawtooth', 0.4, 38);
    noise(0.4, 0.7, 1800, 80);
  };
  A.pulse = function () {
    tone(180, 0.28, 'sine', 0.3, 900);
    noise(0.28, 0.25, 600, 4000);
  };
  A.wave = function () {
    [392, 523, 659, 784].forEach((f, i) => tone(f, 0.16, 'square', 0.16, null, i * 0.07));
  };
  A.split = function () {
    tone(300, 0.1, 'square', 0.12, 140);
  };
  A.warn = function () {
    tone(880, 0.1, 'square', 0.12);
    tone(880, 0.1, 'square', 0.12, null, 0.16);
  };
  A.over = function () {
    [392, 330, 262, 196, 130].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.2, f * 0.9, i * 0.17));
  };
})();
