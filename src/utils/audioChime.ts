import type { ChimeTone } from '../types/workbench.ts';

export const AUDIO_MUTE_STORAGE_KEY = 'rbw_audio_muted_v1';
const AUDIO_MUTE_EVENT = 'rbw:audio-mute-changed';

export type TactileCue = 'pass' | 'timer-bell' | 'stage-unlock' | 'confidence';

let sharedAudioCtx: AudioContext | null = null;
let cachedMuted: boolean | null = null;

function readMutedFromStorage(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(AUDIO_MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function isAudioMuted(): boolean {
  if (typeof window === 'undefined') return false;
  if (cachedMuted === null) {
    cachedMuted = readMutedFromStorage();
  }
  return cachedMuted;
}

export function setAudioMuted(muted: boolean): void {
  cachedMuted = muted;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore private-mode / quota errors
  }
  try {
    window.dispatchEvent(new CustomEvent<boolean>(AUDIO_MUTE_EVENT, { detail: muted }));
  } catch {
    // Ignore environments without CustomEvent
  }
}

export function toggleAudioMuted(): boolean {
  const next = !isAudioMuted();
  setAudioMuted(next);
  return next;
}

export function subscribeAudioMute(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = () => listener();
  const onStorage = (e: StorageEvent) => {
    if (e.key === AUDIO_MUTE_STORAGE_KEY) {
      cachedMuted = readMutedFromStorage();
      listener();
    }
  };
  window.addEventListener(AUDIO_MUTE_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(AUDIO_MUTE_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function triggerHaptic(pattern: number | number[]): void {
  if (isAudioMuted() || prefersReducedMotion()) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore Safari / unsupported environment errors
  }
}

interface SynthNote {
  freq: number;
  delay: number;
  dur: number;
  gain?: number;
  type?: OscillatorType;
}

function playSynthNotes(notes: readonly SynthNote[]): void {
  if (isAudioMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const peak = note.gain ?? 0.06;
      osc.type = note.type ?? 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.delay);

      gain.gain.setValueAtTime(0.0001, now + note.delay);
      gain.gain.exponentialRampToValueAtTime(peak, now + note.delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.delay);
      osc.stop(now + note.delay + note.dur + 0.02);
    }
  } catch {
    // Ignore autoplay/audio device restrictions
  }
}

const CHIME_PATTERNS: Record<ChimeTone, readonly SynthNote[]> = {
  start: [
    { freq: 523.25, delay: 0, dur: 0.11 },
    { freq: 659.25, delay: 0.09, dur: 0.16 },
  ],
  milestone: [
    { freq: 587.33, delay: 0, dur: 0.12 },
    { freq: 783.99, delay: 0.1, dur: 0.18 },
  ],
  complete: [
    { freq: 523.25, delay: 0, dur: 0.11 },
    { freq: 659.25, delay: 0.09, dur: 0.11 },
    { freq: 783.99, delay: 0.18, dur: 0.24 },
  ],
  nudge: [
    { freq: 440, delay: 0, dur: 0.12 },
    { freq: 523.25, delay: 0.11, dur: 0.15 },
  ],
  lockin: [
    { freq: 349.23, delay: 0, dur: 0.12 },
    { freq: 311.13, delay: 0.11, dur: 0.16 },
  ],
};

const TACTILE_CUE_SPECS: Record<
  TactileCue,
  { notes: readonly SynthNote[]; haptic: number | number[] }
> = {
  pass: {
    notes: [
      { freq: 587.33, delay: 0, dur: 0.08, gain: 0.05 },
      { freq: 880, delay: 0.06, dur: 0.14, gain: 0.055 },
    ],
    haptic: 12,
  },
  'timer-bell': {
    notes: [
      { freq: 783.99, delay: 0, dur: 0.16, gain: 0.055, type: 'triangle' },
      { freq: 1046.5, delay: 0.11, dur: 0.26, gain: 0.06, type: 'sine' },
    ],
    haptic: [20, 40, 20],
  },
  'stage-unlock': {
    notes: [
      { freq: 523.25, delay: 0, dur: 0.09, gain: 0.05 },
      { freq: 659.25, delay: 0.07, dur: 0.09, gain: 0.05 },
      { freq: 783.99, delay: 0.14, dur: 0.11, gain: 0.055 },
      { freq: 1046.5, delay: 0.22, dur: 0.22, gain: 0.06 },
    ],
    haptic: [15, 30, 25],
  },
  confidence: {
    notes: [{ freq: 659.25, delay: 0, dur: 0.055, gain: 0.035 }],
    haptic: 8,
  },
};

/**
 * Plays a subtle, non-jarring harmonic chime using Web Audio API.
 * Respects the global audio mute toggle and silently no-ops in headless browsers.
 */
export function playNotificationChime(tone: ChimeTone): void {
  if (isAudioMuted()) return;
  playSynthNotes(CHIME_PATTERNS[tone] ?? CHIME_PATTERNS.nudge);
  triggerHaptic(tone === 'complete' ? [20, 40, 20] : 12);
}

/**
 * Plays a minimal tactile audio + haptic cue for learning milestones.
 * Respects the single global mute toggle and prefers-reduced-motion.
 */
export function playTactileCue(cue: TactileCue): void {
  if (isAudioMuted()) return;
  const spec = TACTILE_CUE_SPECS[cue];
  if (!spec) return;
  playSynthNotes(spec.notes);
  triggerHaptic(spec.haptic);
}
