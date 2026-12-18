// Generates short Web Audio cues without loading samples or starting on boot.
// Silence is always safe: audio failures never affect game state.
let context = null;
let muted = false;

export function unlockSound() {
  if (muted) return;
  try {
    const AudioConstructor = window.AudioContext || window.webkitAudioContext;
    if (!context && AudioConstructor) context = new AudioConstructor();
    if (context?.state === 'suspended') context.resume().catch(function ignoreBlockedAudio() {});
  } catch {
    context = null;
  }
}

export function setMuted(value) {
  muted = Boolean(value);
  return muted;
}

function note(frequency, offset, length, type, volume, endFrequency = frequency) {
  const start = context.currentTime + offset;
  const stop = start + length;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(endFrequency, stop);
  gain.gain.setValueAtTime(.001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + .012);
  gain.gain.exponentialRampToValueAtTime(.001, stop);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(stop + .01);
  oscillator.onended = function disconnectNote() {
    oscillator.disconnect();
    gain.disconnect();
  };
}

export function playSound(cue) {
  if (muted || !context || context.state !== 'running') return;
  try {
    if (cue === 'play') {
      note(310, 0, .11, 'triangle', .09, 510);
    } else if (cue === 'hit' || cue === 'life') {
      note(125, 0, .115, 'triangle', .12, 48);
      note(390, 0, .058, 'sine', .045, 82);
    } else if (cue === 'death') {
      note(212, 0, .16, 'sawtooth', .028, 49);
    } else if (cue === 'resonance') {
      [523, 659, 784, 1047].forEach(function ringTone(pitch, index) {
        note(pitch, index * .052, .25, 'sine', .065);
      });
    } else if (cue === 'win' || cue === 'lose') {
      const pitches = cue === 'win' ? [392, 494, 587, 784] : [392, 349, 277, 196];
      pitches.forEach(function playStinger(pitch, index) {
        note(pitch, index * .13, index === 3 ? .63 : .29, 'triangle', .078);
      });
    }
  } catch {
    // A device can suspend audio while a note is being scheduled.
  }
}
