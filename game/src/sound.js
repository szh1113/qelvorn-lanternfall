// sound.js — a tiny WebAudio synth for Qelvorn Lanternfall.
// No audio files: every chime, thock and stinger is an oscillator
// envelope, created lazily on the first user gesture.

let context = null;
let muted = false;

export function setMuted(value) {
  muted = Boolean(value);
  return muted;
}

export function isMuted() {
  return muted;
}

function audioContext() {
  if (typeof window === 'undefined') return null;
  const Maker = window.AudioContext || window.webkitAudioContext;
  if (!Maker) return null;
  if (!context) context = new Maker();
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, seconds, type, gain, slideTo) {
  if (muted) return;
  const ctx = audioContext();
  if (!ctx) return;
  const start = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function chord(freqs, seconds, type, gain, delayStep) {
  freqs.forEach((freq, index) => {
    setTimeout(() => tone(freq, seconds, type, gain), index * (delayStep || 90));
  });
}

export const sfx = {
  select() { tone(660, 0.07, 'sine', 0.05); },
  play() { tone(392, 0.14, 'triangle', 0.12, 587); },
  draw() { tone(880, 0.08, 'sine', 0.04, 1174); },
  hit() { tone(160, 0.16, 'square', 0.09, 70); },
  hurt() { tone(220, 0.22, 'sawtooth', 0.08, 110); },
  death() { tone(520, 0.34, 'triangle', 0.1, 130); },
  resonance() { chord([784, 988, 1319], 0.32, 'sine', 0.09, 80); },
  heal() { chord([523, 659], 0.26, 'sine', 0.07, 110); },
  denied() { tone(196, 0.14, 'square', 0.06); },
  turn() { tone(494, 0.12, 'triangle', 0.08, 740); },
  win() { chord([523, 659, 784, 1047], 0.55, 'triangle', 0.12, 150); },
  lose() { chord([392, 330, 262, 196], 0.6, 'triangle', 0.11, 180); },
};
