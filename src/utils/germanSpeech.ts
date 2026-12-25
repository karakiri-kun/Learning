/**
 * Zero-cost, SSR-safe native German (`de-DE`) pronunciation helper using
 * `window.speechSynthesis`. No external dependencies or network requests.
 */

export interface GermanSpeechOptions {
  readonly rate?: number;
  readonly onEnd?: () => void;
}

const MIN_RATE = 0.5;
const MAX_RATE = 1.5;
const DEFAULT_RATE = 0.95;

export function isGermanSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    Boolean(window.speechSynthesis) &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopGermanSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !window.speechSynthesis) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore host speechSynthesis cancellation errors
  }
}

function pickGermanVoice(): SpeechSynthesisVoice | null {
  try {
    const voices = window.speechSynthesis.getVoices?.() ?? [];
    if (!voices.length) return null;
    const exact = voices.find((v) => v.lang?.toLowerCase().replace('_', '-') === 'de-de');
    if (exact) return exact;
    return voices.find((v) => v.lang?.toLowerCase().startsWith('de')) ?? null;
  } catch {
    return null;
  }
}

export function speakGermanText(text: string, options?: GermanSpeechOptions): boolean {
  const trimmed = text.trim();
  if (!trimmed || !isGermanSpeechSupported()) {
    return false;
  }

  stopGermanSpeech();

  try {
    const utterance = new SpeechSynthesisUtterance(trimmed);
    utterance.lang = 'de-DE';
    utterance.rate = Math.min(MAX_RATE, Math.max(MIN_RATE, options?.rate ?? DEFAULT_RATE));

    const voice = pickGermanVoice();
    if (voice) {
      utterance.voice = voice;
    }

    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      options?.onEnd?.();
    };

    utterance.onend = finish;
    utterance.onerror = finish;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
