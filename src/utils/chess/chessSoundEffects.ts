import { isAudioMuted } from '../audioChime.ts';

export type ChessSoundKind = 'move' | 'capture' | 'check' | 'offline' | 'complete';

export function classifyChessMoveSound(move: {
  san?: string;
  captured?: string;
}): 'move' | 'capture' | 'check' {
  if (move.san && (move.san.includes('+') || move.san.includes('#'))) {
    return 'check';
  }
  if (move.captured) {
    return 'capture';
  }
  return 'move';
}

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  now: number,
  freqStart: number,
  freqEnd: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
  delay = 0
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = now + delay;
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.015);
}

function playFilteredNoiseBurst(
  ctx: AudioContext,
  now: number,
  duration: number,
  cutoffHz: number,
  gainPeak: number,
  delay = 0
): void {
  const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoffHz, now + delay);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainPeak, now + delay);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(now + delay);
}

export function playChessMoveSound(kind: ChessSoundKind): void {
  if (typeof window === 'undefined' || isAudioMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    if (kind === 'move') {
      playFilteredNoiseBurst(ctx, now, 0.04, 900, 0.09);
      playTone(ctx, now, 220, 120, 0.055, 0.08, 'sine');
    } else if (kind === 'capture') {
      playFilteredNoiseBurst(ctx, now, 0.045, 1600, 0.14);
      playTone(ctx, now, 260, 110, 0.06, 0.12, 'triangle');
      playFilteredNoiseBurst(ctx, now, 0.03, 1200, 0.08, 0.045);
    } else if (kind === 'check') {
      playTone(ctx, now, 880, 740, 0.12, 0.08, 'triangle');
      playTone(ctx, now, 1320, 1180, 0.1, 0.05, 'sine', 0.02);
    } else if (kind === 'offline') {
      playTone(ctx, now, 165, 110, 0.12, 0.08, 'sine');
    } else if (kind === 'complete') {
      playTone(ctx, now, 523.25, 523.25, 0.22, 0.07, 'sine', 0);
      playTone(ctx, now, 659.25, 659.25, 0.28, 0.075, 'sine', 0.09);
    }
  } catch {
    // Ignore audio restrictions or autoplay errors
  }
}
