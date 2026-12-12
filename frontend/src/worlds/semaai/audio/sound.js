// Optional sound layer, generated with the Web Audio API (no files, no library).
// This module is only ever loaded by a dynamic import the first time the speaker toggle is
// turned on, so nothing audio-related ships or runs before that.
export function createSound(sim) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  let on = false;
  let birdTimer = null;

  const tone = (freq, dur, gain = 0.05, { to = null, type = "sine", delay = 0 } = {}) => {
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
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
  const burst = (dur, gain, cutoff) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(dur);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    src.connect(f).connect(g).connect(master);
    src.start();
  };

  // late-afternoon ambience: low filtered noise for wind at about -32 dB, looping
  const wind = ctx.createBufferSource();
  wind.buffer = noiseBuffer(4);
  wind.loop = true;
  const wf = ctx.createBiquadFilter();
  wf.type = "lowpass";
  wf.frequency.value = 380;
  const wg = ctx.createGain();
  wg.gain.value = 0.025; // about -32 dB
  wind.connect(wf).connect(wg).connect(master);
  wind.start();

  const bird = () => {
    if (on) {
      const f = 2400 + Math.random() * 1000;
      tone(f, 0.12, 0.012, { to: f * (0.85 + Math.random() * 0.4) });
    }
    birdTimer = setTimeout(bird, 4000 + Math.random() * 6000);
  };
  birdTimer = setTimeout(bird, 3000);

  const play = {
    tap: () => tone(660, 0.12, 0.05),
    thud: () => {
      tone(110, 0.15, 0.09);
      burst(0.08, 0.04, 900);
    },
    beeper: () => {
      for (let i = 0; i < 4; i++) tone(900, 0.15, 0.018, { delay: i * 0.35 });
    },
    sparkle: () => [523, 659, 784].forEach((f, i) => tone(f, 0.4 - i * 0.05, 0.03, { delay: i * 0.11 })),
    next: () => tone(660, 0.18, 0.02),
    back: () => tone(520, 0.18, 0.02),
  };

  const offs = [
    sim.on("ORDER", () => on && play.tap()),
    sim.on("THUD", () => on && play.thud()),
    sim.on("REVERSE", () => on && play.beeper()),
    sim.on("RECOVER", () => on && play.sparkle()),
  ];

  return {
    setOn(value) {
      on = value;
      if (value && ctx.state === "suspended") ctx.resume();
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(value ? 1 : 0, t + 0.4); // 400 ms fade
    },
    chime(kind) {
      if (on && play[kind]) play[kind]();
    },
    dispose() {
      offs.forEach((off) => off());
      clearTimeout(birdTimer);
      ctx.close();
    },
  };
}
