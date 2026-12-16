/** Quiet synthesized air, a low hum, and the odd distant bird. Off until asked. */

let ctx = null;
let master = null;
let built = false;
let enabled = false;
let birdTimer = 0;

function chirp() {
  if (!ctx || !enabled) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  const start = 980 + Math.random() * 520;
  osc.frequency.setValueAtTime(start, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(220, start * 0.62), t + 0.18);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.03, t + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + 0.24);
}

function scheduleBird() {
  window.clearTimeout(birdTimer);
  if (!enabled) return;
  birdTimer = window.setTimeout(() => {
    chirp();
    scheduleBird();
  }, 8000 + Math.random() * 9000);
}

function build() {
  if (built) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  const seconds = 2;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const wind = ctx.createBufferSource();
  wind.buffer = buffer;
  wind.loop = true;
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 420;
  const windGain = ctx.createGain();
  windGain.gain.value = 0.09;
  wind.connect(low);
  low.connect(windGain);
  windGain.connect(master);
  wind.start();

  const droneGain = ctx.createGain();
  droneGain.gain.value = 0.015;
  droneGain.connect(master);
  for (const freq of [174.6, 220]) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    osc.connect(droneGain);
    osc.start();
  }
  built = true;
}

export async function setSound(on) {
  enabled = on;
  if (!on) {
    window.clearTimeout(birdTimer);
    if (master && ctx) master.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    return false;
  }
  build();
  if (!ctx || !master) {
    enabled = false;
    return false;
  }
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      enabled = false;
      return false;
    }
  }
  master.gain.setTargetAtTime(1, ctx.currentTime, 0.45);
  scheduleBird();
  return true;
}

export function soundEnabled() {
  return enabled;
}

export function paperTap() {
  if (!enabled || !ctx || !master) return;
  const frames = Math.floor(ctx.sampleRate * 0.045);
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / frames) * (1 - i / frames);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 900;
  const gain = ctx.createGain();
  gain.gain.value = 0.22;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start();
}
