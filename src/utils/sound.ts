// Lightweight sound-effects engine built on the Web Audio API.
// No external audio files: every effect is a short synthesized tone, so there
// is nothing to download and no licensing concerns.
import { useSettingsStore } from '../store/settingsStore';

let ctx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctx) ctx = new AudioCtx();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

interface Tone {
  freq: number;
  start: number;   // seconds from now
  duration: number; // seconds
  type?: OscillatorType;
  gain?: number;
}

function playTones(tones: Tone[]) {
  const audioCtx = getContext();
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  for (const tone of tones) {
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    osc.type = tone.type ?? 'sine';
    osc.frequency.value = tone.freq;
    const peak = tone.gain ?? 0.18;
    const t0 = now + tone.start;
    const t1 = t0 + tone.duration;
    gainNode.gain.setValueAtTime(0, t0);
    gainNode.gain.linearRampToValueAtTime(peak, t0 + 0.015);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t1);
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t1 + 0.02);
  }
}

function isSoundEnabled(): boolean {
  return useSettingsStore.getState().soundEnabled;
}

export function playCorrectSound() {
  if (!isSoundEnabled()) return;
  // Bright rising two-note chime.
  playTones([
    { freq: 880,  start: 0,    duration: 0.11, type: 'triangle', gain: 0.16 },
    { freq: 1318, start: 0.09, duration: 0.16, type: 'triangle', gain: 0.18 },
  ]);
}

export function playWrongSound() {
  if (!isSoundEnabled()) return;
  // Short low buzz.
  playTones([
    { freq: 220, start: 0,    duration: 0.14, type: 'sawtooth', gain: 0.12 },
    { freq: 165, start: 0.10, duration: 0.16, type: 'sawtooth', gain: 0.12 },
  ]);
}

export function playTimeoutSound() {
  if (!isSoundEnabled()) return;
  // Descending three-note "time's up" phrase.
  playTones([
    { freq: 523, start: 0,    duration: 0.12, type: 'square', gain: 0.10 },
    { freq: 440, start: 0.12, duration: 0.12, type: 'square', gain: 0.10 },
    { freq: 349, start: 0.24, duration: 0.20, type: 'square', gain: 0.10 },
  ]);
}

export function playTickSound() {
  if (!isSoundEnabled()) return;
  // Single short tick, used once when the timer enters the urgent zone
  // and then on every subsequent second while it stays urgent.
  playTones([{ freq: 740, start: 0, duration: 0.06, type: 'square', gain: 0.09 }]);
}
