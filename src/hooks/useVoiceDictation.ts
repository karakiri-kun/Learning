import { useCallback, useEffect, useRef, useState } from 'react';
import { getUiLanguage, subscribeUiLanguage } from '../utils/i18n.ts';

export type DictationLang = 'en-US' | 'id-ID';

interface SpeechRecognitionAlternativeLike {
  readonly transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike | undefined;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

export function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as WindowWithSpeechRecognition;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function formatSpeechError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission denied. Allow mic access in your browser bar to dictate.';
    case 'audio-capture':
      return 'No microphone detected on this device.';
    case 'no-speech':
      return 'No speech detected — tap the mic and try again.';
    case 'network':
      return 'Browser speech service requires an active connection; you can still type offline.';
    default:
      return '';
  }
}

export interface UseVoiceDictationOptions {
  initialLang?: DictationLang;
  onFinalTranscript: (chunk: string) => void;
}

export interface UseVoiceDictationResult {
  isSupported: boolean;
  isListening: boolean;
  lang: DictationLang;
  interimTranscript: string;
  error: string | null;
  start: () => void;
  stop: () => void;
  toggle: () => void;
  toggleLang: () => void;
  setLang: (next: DictationLang) => void;
}

/**
 * Zero-dependency Web Speech API dictation hook with bilingual EN/ID support,
 * live interim transcript, and silent degradation on unsupported browsers / SSR.
 */
export function useVoiceDictation({
  initialLang,
  onFinalTranscript,
}: UseVoiceDictationOptions): UseVoiceDictationResult {
  const [isSupported] = useState<boolean>(() => getSpeechRecognitionCtor() !== null);
  const [isListening, setIsListening] = useState(false);
  const [lang, setLangState] = useState<DictationLang>(
    () => initialLang ?? (getUiLanguage() === 'id' ? 'id-ID' : 'en-US')
  );
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialLang) return;
    return subscribeUiLanguage(() => {
      setLangState(getUiLanguage() === 'id' ? 'id-ID' : 'en-US');
    });
  }, [initialLang]);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onFinalRef = useRef(onFinalTranscript);
  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  const stop = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) return;
    try {
      rec.stop();
    } catch {
      // Ignore stop errors if already stopped
    }
    recognitionRef.current = null;
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const start = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    if (recognitionRef.current) {
      stop();
    }

    setError(null);
    setInterimTranscript('');

    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      setIsListening(true);
    };

    rec.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const alt = result?.[0];
        if (!result || !alt) continue;
        if (result.isFinal) {
          finalChunk += alt.transcript;
        } else {
          interimChunk += alt.transcript;
        }
      }
      setInterimTranscript(interimChunk.trim());
      if (finalChunk.trim()) {
        onFinalRef.current(finalChunk.trim());
      }
    };

    rec.onerror = (event) => {
      const msg = formatSpeechError(event.error);
      if (msg) setError(msg);
      setIsListening(false);
      setInterimTranscript('');
      recognitionRef.current = null;
    };

    rec.onend = () => {
      setIsListening(false);
      setInterimTranscript('');
      recognitionRef.current = null;
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setError('Could not start voice dictation. Check microphone permissions.');
    }
  }, [lang, stop]);

  const toggle = useCallback(() => {
    if (isListening) {
      stop();
    } else {
      start();
    }
  }, [isListening, start, stop]);

  const setLang = useCallback(
    (next: DictationLang) => {
      if (isListening) stop();
      setLangState(next);
      setError(null);
    },
    [isListening, stop]
  );

  const toggleLang = useCallback(() => {
    setLang(lang === 'en-US' ? 'id-ID' : 'en-US');
  }, [lang, setLang]);

  useEffect(() => {
    return () => {
      const rec = recognitionRef.current;
      if (rec) {
        try {
          rec.abort();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    lang,
    interimTranscript,
    error,
    start,
    stop,
    toggle,
    toggleLang,
    setLang,
  };
}
