// Tiny synthesized rink sounds: stone clicks, release slide, sweep hush.
// No audio files, nothing loaded from anywhere.

let ctx = null;
let sweepNodes = null;
let muted = false;

// M toggles every rink sound; sweeping hush stops at once.
export function setMuted(on) {
  muted = on;
  if (muted) setSweeping(false);
}

function ensureContext() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function unlockAudio() {
  ensureContext();
}

function noiseBuffer(context, seconds) {
  const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// Granite click when stones meet; louder for a heavier hit.
export function playStoneClick(impact) {
  const context = ensureContext();
  if (!context) return;
  const strength = Math.min(1, impact / 420);
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + strength * 900, context.currentTime);
  osc.frequency.exponentialRampToValueAtTime(720, context.currentTime + 0.07);
  gain.gain.setValueAtTime(0.02 + strength * 0.16, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.11);
  osc.connect(gain).connect(context.destination);
  osc.start();
  osc.stop(context.currentTime + 0.12);
}

// Soft whoosh as a stone leaves the hand.
export function playRelease() {
  const context = ensureContext();
  if (!context) return;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context, 0.5);
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(420, context.currentTime);
  filter.frequency.exponentialRampToValueAtTime(150, context.currentTime + 0.45);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.09, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.5);
  source.connect(filter).connect(gain).connect(context.destination);
  source.start();
}

// Looping brush hush while sweeping; call setSweeping(false) to stop.
export function setSweeping(on) {
  if (on && muted) return;
  const context = ctx || ensureContext();
  if (!context) return;
  if (on && !sweepNodes) {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(context, 1.2);
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2400;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.045, context.currentTime + 0.12);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
    sweepNodes = { source, gain };
  } else if (!on && sweepNodes) {
    const { source, gain } = sweepNodes;
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.1);
    source.stop(context.currentTime + 0.12);
    sweepNodes = null;
  }
}

// Two-note chime when an end is scored.
export function playEndChime(playerScored) {
  const context = ensureContext();
  if (!context) return;
  const notes = playerScored ? [659, 880] : [523, 392];
  notes.forEach((freq, i) => {
    const osc = context.createOscillator();
    const gain = context.createGain();
    const at = context.currentTime + i * 0.16;
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.08, at + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.34);
    osc.connect(gain).connect(context.destination);
    osc.start(at);
    osc.stop(at + 0.36);
  });
}
