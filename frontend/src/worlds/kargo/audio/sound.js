// Optional sound layer, generated with the Web Audio API (no files, no library).
// This module is only loaded by a dynamic import the first time the speaker toggle is turned
// on, so nothing audio-related ships or runs before that.
export function createSound(sim) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  let on = false;
  let paused = false;

  const tone = (freq, dur, gain = 0.05, { to = null, type = "sine", delay = 0 } = {}) => {
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  };
  const noiseBuffer = (secs) => {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * secs), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  };

  // ambience: a distant diesel idle (low-passed noise plus a low oscillator), very quiet, looping
  const amb = ctx.createGain();
  amb.gain.value = 1;
  amb.connect(master);
  const hum = ctx.createBufferSource();
  hum.buffer = noiseBuffer(4);
  hum.loop = true;
  const hf = ctx.createBiquadFilter();
  hf.type = "lowpass";
  hf.frequency.value = 160;
  const hg = ctx.createGain();
  hg.gain.value = 0.05;
  hum.connect(hf).connect(hg).connect(amb);
  hum.start();
  const idle = ctx.createOscillator();
  idle.type = "triangle";
  idle.frequency.value = 46;
  const ig = ctx.createGain();
  ig.gain.value = 0.02;
  idle.connect(ig).connect(amb);
  idle.start();

  const play = {
    ding: () => {
      tone(784, 0.5, 0.045); // a soft two-note ding on each match
      tone(1047, 0.6, 0.04, { delay: 0.14 });
    },
    rumble: () => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(0.9);
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 120;
      const g = ctx.createGain();
      const t0 = ctx.currentTime;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
      src.connect(f).connect(g).connect(master);
      src.start();
    },
    beeper: () => {
      for (let i = 0; i < 3; i++) tone(980, 0.16, 0.014, { delay: i * 0.5 }); // at most 3 quiet beeps
    },
    next: () => tone(660, 0.18, 0.02),
    back: () => tone(520, 0.18, 0.02),
  };

  const offs = [
    sim.on("MATCH", () => on && play.ding()),
    sim.on("DEPART", () => on && play.rumble()),
    sim.on("REVERSE", (e) => on && e.where !== "BAY" && play.beeper()),
  ];

  const ramp = (param, value, secs = 0.4) => {
    const t = ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.linearRampToValueAtTime(value, t + secs);
  };

  return {
    setOn(value) {
      on = value;
      if (value && ctx.state === "suspended") ctx.resume();
      ramp(master.gain, value ? 1 : 0); // 400 ms fade
    },
    setPaused(value) {
      if (value === paused) return;
      paused = value;
      ramp(amb.gain, value ? 0 : 1, 0.3); // pausing the scene mutes the ambience
    },
    chime(kind) {
      if (on && play[kind]) play[kind]();
    },
    dispose() {
      offs.forEach((off) => off());
      ctx.close();
    },
  };
}
