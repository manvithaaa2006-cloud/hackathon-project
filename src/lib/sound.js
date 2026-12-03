// Dependency-free Web Audio feedback engine.
// Synthesises short UI sounds (no asset files, no libraries) so the app can
// give tactile feedback on taps, seal scans, alerts and successful actions.
//
// Usage:
//   import { sound } from '../lib/sound.js';
//   sound.click();  sound.scan();  sound.success();  sound.alert();
//
// A library-free "addEventListener"-style store keeps React components in sync
// with the mute state via `subscribeMute`.

const STORAGE_KEY = 'farmlink.sound.muted';

const listeners = new Set();
let muted = readMuted();
let ctx = null;

function readMuted() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function emit() {
  listeners.forEach((fn) => {
    try {
      fn(muted);
    } catch {
      /* ignore listener errors */
    }
  });
}

function ensureCtx() {
  if (muted) return null;
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      ctx = null;
    }
  }
  // Browsers suspend the context until a user gesture; resume opportunistically.
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** Play a single oscillator tone with an exponential decay envelope. */
function tone({ freq, toFreq, type = 'sine', duration = 0.08, gain = 0.06, delay = 0 }) {
  const ac = ensureCtx();
  if (!ac) return;
  const start = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (toFreq && toFreq !== freq) osc.frequency.exponentialRampToValueAtTime(toFreq, start + duration);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(amp).connect(ac.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** Short filtered white-noise burst (camera shutter / seal tear). */
function noise({ duration = 0.06, gain = 0.05, delay = 0 }) {
  const ac = ensureCtx();
  if (!ac) return;
  const start = ac.currentTime + delay;
  const frames = Math.floor(ac.sampleRate * duration);
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, start);
  src.connect(amp).connect(ac.destination);
  src.start(start);
}

export const sound = {
  get muted() {
    return muted;
  },
  setMuted(next) {
    muted = !!next;
    try {
      localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch {
      /* ignore */
    }
    emit();
  },
  toggle() {
    this.setMuted(!muted);
    if (!muted) tone({ freq: 880, toFreq: 1320, duration: 0.09, gain: 0.05 });
  },
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** Crisp high-to-low chirp on taps, OTP digits and navigation. */
  click() {
    tone({ freq: 1200, toFreq: 640, type: 'sine', duration: 0.04, gain: 0.05 });
  },
  /** Rising triangle sweep for barcode / seal scans. */
  scan() {
    tone({ freq: 420, toFreq: 1300, type: 'triangle', duration: 0.09, gain: 0.05 });
  },
  /** Camera shutter burst. */
  camera() {
    noise({ duration: 0.06, gain: 0.05 });
  },
  /** Dual sawtooth descending buzzer for alerts / disputes. */
  alert() {
    tone({ freq: 320, toFreq: 240, type: 'sawtooth', duration: 0.18, gain: 0.045 });
    tone({ freq: 320, toFreq: 240, type: 'sawtooth', duration: 0.18, gain: 0.045, delay: 0.2 });
  },
  /** Ascending 4-tone arpeggio (C5, E5, G5, C6) on success. */
  success() {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) =>
      tone({ freq, type: 'sine', duration: 0.12, gain: 0.05, delay: i * 0.075 })
    );
  },
};

export default sound;
