import type { ChimeTone } from '../types/workbench';

let sharedAudioCtx: AudioContext | null = null;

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

const CHIME_PATTERNS: Record<ChimeTone, Array<{ freq: number; delay: number; dur: number }>> = {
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

/**
 * Plays a subtle, non-jarring harmonic chime using Web Audio API.
 * Silently no-ops in headless browsers or when audio is blocked.
 */
export function playNotificationChime(tone: ChimeTone): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes = CHIME_PATTERNS[tone] ?? CHIME_PATTERNS.nudge;

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.delay);

      gain.gain.setValueAtTime(0.0001, now + note.delay);
      gain.gain.exponentialRampToValueAtTime(0.06, now + note.delay + 0.02);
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
