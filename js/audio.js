// Kestrel Bay - procedural audio: original generated radio stations + sound effects
window.KB = window.KB || {};
(function () {
  'use strict';
  let ctx = null, master, music, sfx, noiseBuf;
  let engOsc, engOsc2, engGain, engFilter, sirenOsc, sirenGain, hornA, hornB, hornGain, screechGain, rotorGain, rotorLfoAmp;
  let muted = false, inCar = false, station = 0, nextTime = 0, step = 0, timer = null;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  // Each station: tempo, chord roots (MIDI), chord quality, and a drum feel. All patterns generated here.
  const STATIONS = [
    { name: 'Coral 98.1  ·  synth sunset', bpm: 104, prog: [45, 41, 48, 43], minor: [1, 0, 0, 0], feel: 'synth' },
    { name: 'Lowtide  ·  lo-fi beats', bpm: 82, prog: [50, 55, 48, 53], minor: [1, 0, 0, 1], feel: 'lofi' },
    { name: 'Tide 101  ·  island groove', bpm: 116, prog: [43, 48, 50, 48], minor: [0, 0, 0, 0], feel: 'latin' },
    { name: 'Radio off', bpm: 100, prog: [0], minor: [0], feel: 'off' }
  ];

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { ctx = null; return; }
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 0; music.connect(master);
    sfx = ctx.createGain(); sfx.gain.value = 0.9; sfx.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // engine
    engFilter = ctx.createBiquadFilter(); engFilter.type = 'lowpass'; engFilter.frequency.value = 600;
    engGain = ctx.createGain(); engGain.gain.value = 0;
    engOsc = ctx.createOscillator(); engOsc.type = 'sawtooth'; engOsc.frequency.value = 50;
    engOsc2 = ctx.createOscillator(); engOsc2.type = 'square'; engOsc2.frequency.value = 25;
    const e2g = ctx.createGain(); e2g.gain.value = 0.5;
    engOsc.connect(engFilter); engOsc2.connect(e2g); e2g.connect(engFilter);
    engFilter.connect(engGain); engGain.connect(sfx);
    engOsc.start(); engOsc2.start();
    // siren
    sirenOsc = ctx.createOscillator(); sirenOsc.type = 'triangle'; sirenOsc.frequency.value = 700;
    sirenGain = ctx.createGain(); sirenGain.gain.value = 0;
    sirenOsc.connect(sirenGain); sirenGain.connect(sfx); sirenOsc.start();
    // horn
    hornGain = ctx.createGain(); hornGain.gain.value = 0; hornGain.connect(sfx);
    const hf = ctx.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 1800; hf.connect(hornGain);
    hornA = ctx.createOscillator(); hornA.type = 'square'; hornA.frequency.value = 392; hornA.connect(hf); hornA.start();
    hornB = ctx.createOscillator(); hornB.type = 'square'; hornB.frequency.value = 494; hornB.connect(hf); hornB.start();
    // tyre screech (looped noise) and helicopter rotor (pulsed low noise)
    const mkLoop = (type, freq, q) => {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(sfx); s.start(); return g;
    };
    screechGain = mkLoop('bandpass', 2300, 5);
    rotorGain = mkLoop('lowpass', 240);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 11; rotorLfoAmp = ctx.createGain(); rotorLfoAmp.gain.value = 0;
    lfo.connect(rotorLfoAmp); rotorLfoAmp.connect(rotorGain.gain); lfo.start();
    nextTime = ctx.currentTime + 0.1;
    timer = setInterval(schedule, 25);
  }

  function env(g, t, a, peak, dec) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function tone(type, freq, t, dur, vol, dest, cutoff) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); f.connect(g); }
    else o.connect(g);
    g.connect(dest || music); env(g, t, 0.01, vol, dur);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  function noise(t, dur, vol, type, freq, dest) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain(); s.connect(f); f.connect(g); g.connect(dest || music);
    env(g, t, 0.003, vol, dur); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  function kick(t, v) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.14);
    o.connect(g); g.connect(music); env(g, t, 0.004, v, 0.28); o.start(t); o.stop(t + 0.35);
  }

  function schedule() {
    if (!ctx) return;
    const st = STATIONS[station];
    const spb = 60 / st.bpm / 4; // 16th notes
    while (nextTime < ctx.currentTime + 0.12) {
      if (st.feel !== 'off' && inCar && !muted) playStep(st, step, nextTime, spb);
      nextTime += spb; step++;
    }
  }

  function playStep(st, s, t, spb) {
    const bar = Math.floor(s / 16), i = s % 16, ci = bar % st.prog.length;
    const root = st.prog[ci], third = st.minor[ci] ? 3 : 4;
    const chord = [root, root + third, root + 7, root + 12];
    if (st.feel === 'synth') {
      if (i % 4 === 0) kick(t, 0.9);
      if (i === 4 || i === 12) noise(t, 0.18, 0.35, 'bandpass', 1800);
      if (i % 2 === 1) noise(t, 0.04, 0.12, 'highpass', 7000);
      if (i % 2 === 0) tone('sawtooth', mtof(root - 12), t, spb * 1.6, 0.22, music, 500 + (i % 8) * 60);
      const arp = chord[(i * 3) % 4] + 12;
      tone('square', mtof(arp), t, spb * 0.9, 0.05, music, 2400);
      if (i === 0) chord.forEach(n => tone('sawtooth', mtof(n + 12), t, spb * 15, 0.03, music, 1200));
    } else if (st.feel === 'lofi') {
      if (i === 0 || i === 7 || i === 10) kick(t, 0.8);
      if (i === 4 || i === 12) noise(t, 0.22, 0.28, 'bandpass', 1200);
      if (i % 2 === 0) noise(t, 0.05, 0.07 + (i % 4 === 2 ? 0.04 : 0), 'highpass', 6000);
      if (i === 0 || i === 8) chord.forEach((n, k) => tone('triangle', mtof(n + 12) * (1 + k * 0.002), t + k * 0.02, spb * 7, 0.06, music, 1500));
      if (i === 0 || i === 6 || i === 10) tone('sine', mtof(root - 12), t, spb * 3, 0.32);
      if ((s * 7 + bar) % 5 === 0 && i % 2 === 0) tone('sine', mtof(chord[(s >> 1) % 4] + 24), t, spb * 2, 0.05);
    } else if (st.feel === 'latin') {
      if (i === 0 || i === 8) kick(t, 0.7);
      if ([0, 3, 6, 10, 12].indexOf(i) >= 0) tone('sine', 1600, t, 0.04, 0.12); // clave-like click
      if ([2, 6, 7, 10, 14].indexOf(i) >= 0) tone('sine', i % 4 === 2 ? 260 : 340, t, 0.12, 0.2); // conga
      if (i % 2 === 0) noise(t, 0.03, 0.06, 'highpass', 8000);
      if ([0, 3, 6, 8, 11, 14].indexOf(i) >= 0) tone('triangle', mtof((i % 6 === 0 ? root : root + 7) - 12), t, spb * 1.5, 0.28);
      if (i % 4 === 2 || i % 4 === 3) chord.slice(0, 3).forEach(n => tone('square', mtof(n + 12), t, spb * 0.6, 0.025, music, 2000));
      if (i % 8 === 0) tone('sawtooth', mtof(chord[(bar + i / 8) % 4] + 24), t, spb * 3, 0.04, music, 2600);
    }
  }

  function oneShot(fn) { if (ctx && !muted) { try { fn(ctx.currentTime); } catch (e) { /* audio is optional */ } } }
  const fx = {
    shot: () => oneShot(t => { noise(t, 0.18, 0.7, 'lowpass', 2500, sfx); tone('square', 120, t, 0.08, 0.3, sfx); }),
    punch: () => oneShot(t => { noise(t, 0.08, 0.5, 'lowpass', 600, sfx); tone('sine', 90, t, 0.1, 0.5, sfx); }),
    crash: v => oneShot(t => { noise(t, 0.35, Math.min(1, 0.3 + v), 'lowpass', 900, sfx); noise(t + 0.02, 0.2, 0.3 * v, 'highpass', 3000, sfx); }),
    pickup: () => oneShot(t => { [72, 76, 79, 84].forEach((n, k) => tone('square', mtof(n), t + k * 0.06, 0.12, 0.12, sfx, 3000)); }),
    pass: () => oneShot(t => { [60, 64, 67, 72, 76, 79].forEach((n, k) => tone('sawtooth', mtof(n), t + k * 0.09, 0.4, 0.12, sfx, 2600)); }),
    fail: () => oneShot(t => { [67, 63, 60, 55].forEach((n, k) => tone('triangle', mtof(n), t + k * 0.18, 0.5, 0.2, sfx)); }),
    door: () => oneShot(t => { noise(t, 0.12, 0.4, 'lowpass', 400, sfx); }),
    star: () => oneShot(t => { tone('square', 880, t, 0.08, 0.1, sfx); tone('square', 660, t + 0.1, 0.1, 0.1, sfx); }),
    boom: v => oneShot(t => { const k = Math.min(1, v == null ? 1 : v); noise(t, 1.2, k, 'lowpass', 650, sfx); tone('sine', 52, t, 0.9, 0.8 * k, sfx); noise(t, 0.35, 0.45 * k, 'highpass', 2400, sfx); }),
    nitro: () => oneShot(t => { noise(t, 0.7, 0.32, 'bandpass', 850, sfx); }),
    land: v => oneShot(t => { noise(t, 0.25, Math.min(0.8, 0.2 + v * 0.03), 'lowpass', 300, sfx); tone('sine', 70, t, 0.2, 0.4, sfx); })
  };

  function update(dt, o) {
    if (!ctx) return;
    const t = ctx.currentTime;
    music.gain.setTargetAtTime(inCar && !muted ? 0.33 : 0, t, 0.4);
    const ev = o.inCar && !muted ? 0.07 + 0.08 * o.rpm : 0;
    engGain.gain.setTargetAtTime(ev, t, 0.08);
    engOsc.frequency.setTargetAtTime(45 + o.rpm * 120, t, 0.05);
    engOsc2.frequency.setTargetAtTime(22 + o.rpm * 60, t, 0.05);
    engFilter.frequency.setTargetAtTime(400 + o.rpm * 1400, t, 0.05);
    const sv = o.sirenDist < 140 && !muted ? 0.09 * (1 - o.sirenDist / 140) : 0;
    sirenGain.gain.setTargetAtTime(sv, t, 0.1);
    sirenOsc.frequency.setTargetAtTime((t * 1.6) % 1 < 0.5 ? 760 : 590, t, 0.03);
    hornGain.gain.setTargetAtTime(o.horn && !muted ? 0.12 : 0, t, 0.02);
    screechGain.gain.setTargetAtTime(o.inCar && !muted ? Math.min(0.13, Math.max(0, (o.slip || 0) - 3) * 0.018) : 0, t, 0.06);
    const hd = o.heliDist == null ? 999 : o.heliDist, hv = hd < 230 && !muted ? 0.22 * (1 - hd / 230) : 0;
    rotorGain.gain.setTargetAtTime(hv, t, 0.2); rotorLfoAmp.gain.setTargetAtTime(hv, t, 0.2);
  }

  KB.audio = {
    init, update, fx,
    setInCar(v) { inCar = v; },
    next() { station = (station + 1) % STATIONS.length; return STATIONS[station].name; },
    name() { return STATIONS[station].name; },
    setMuted(v) { muted = v; if (master && ctx) master.gain.setTargetAtTime(v ? 0 : 0.8, ctx.currentTime, 0.05); },
    isMuted() { return muted; },
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }
  };
})();
