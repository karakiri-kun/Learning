import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Headphones, Mic, MicOff, Pause, Play, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseSummaryCatalog';
import { useLanguage } from '../../hooks/useLanguage';
import { getSpeechRecognitionCtor, type SpeechRecognitionLike } from '../../hooks/useVoiceDictation';
import type { FsrsRating, FsrsReviewQueueItem } from '../../types/fsrs';
import { recordFsrsReviewEvent } from '../../utils/fsrs/fsrsRuntime';
import { getLocalizedCourseText } from '../../utils/i18n';
import {
  formatCardForSpeech,
  parseVoiceRatingCommand,
  THINK_PAUSE_OPTIONS,
  type AudioReviewPhase,
  type ThinkPauseSeconds,
} from '../../utils/retention/audioReviewSession';
import { Button } from '../ui/Button';
import { ModalDialog } from '../ui/ModalDialog';
import { OverlayShell } from '../ui/OverlayShell';

const COURSE_BY_ID = new Map(COURSE_CATALOG.map((c) => [c.id, c]));
const RING_RADIUS = 48;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const VISUAL_FALLBACK_MS = 1800;

const RATING_BUTTONS: ReadonlyArray<{ rating: FsrsRating; en: string; id: string; toneClass: string }> = [
  { rating: 1, en: 'Again', id: 'Ulang', toneClass: 'border-rose-400/40 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25' },
  { rating: 2, en: 'Hard', id: 'Sulit', toneClass: 'border-amber-400/40 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25' },
  { rating: 3, en: 'Good', id: 'Baik', toneClass: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25' },
  { rating: 4, en: 'Easy', id: 'Mudah', toneClass: 'border-sky-400/40 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25' },
];

export interface AudioFsrsReviewModalProps {
  isOpen: boolean;
  cards: readonly FsrsReviewQueueItem[];
  onCardRated?: (item: FsrsReviewQueueItem, rating: FsrsRating) => void;
  onClose: () => void;
}

const hasSpeechSynthesis = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.speechSynthesis !== 'undefined' &&
  typeof window.SpeechSynthesisUtterance !== 'undefined';

function cancelSpeechSafely(): void {
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') return;
  try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
}

export const AudioFsrsReviewModal = memo(function AudioFsrsReviewModal({
  isOpen,
  cards,
  onCardRated,
  onClose,
}: AudioFsrsReviewModalProps) {
  const { lang, pick } = useLanguage();
  const [speechSupported] = useState<boolean>(hasSpeechSynthesis);
  const [voiceSupported] = useState<boolean>(() => getSpeechRecognitionCtor() !== null);
  const [sessionCards, setSessionCards] = useState<readonly FsrsReviewQueueItem[]>(cards);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [phase, setPhase] = useState<AudioReviewPhase>('idle');
  const [thinkPauseSec, setThinkPauseSec] = useState<ThinkPauseSeconds>(5);
  const [remainingMs, setRemainingMs] = useState(5000);
  const [isPaused, setIsPaused] = useState(false);
  const [voiceRatingEnabled, setVoiceRatingEnabled] = useState(false);
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const [lastVoiceNote, setLastVoiceNote] = useState<string | null>(null);
  const [reviewedCount, setReviewedCount] = useState(0);

  const speechTokenRef = useRef(0);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const stopVoiceRecognition = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      try { rec.abort(); } catch { /* ignore */ }
      recognitionRef.current = null;
    }
    setIsListeningVoice(false);
  }, []);

  const handleClose = useCallback(() => {
    speechTokenRef.current += 1;
    cancelSpeechSafely();
    stopVoiceRecognition();
    onClose();
  }, [onClose, stopVoiceRecognition]);

  useEffect(() => {
    if (!isOpen) {
      speechTokenRef.current += 1;
      cancelSpeechSafely();
      stopVoiceRecognition();
      return;
    }
    setSessionCards(cards);
    setCurrentIndex(0);
    setReviewedCount(0);
    setIsPaused(false);
    setLastVoiceNote(null);
    setRemainingMs(thinkPauseSec * 1000);
    setPhase(cards.length > 0 ? 'speaking-prompt' : 'done');
    // Snapshot once when opening so live deck updates do not shift active cards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => () => {
    speechTokenRef.current += 1;
    cancelSpeechSafely();
    stopVoiceRecognition();
  }, [stopVoiceRecognition]);

  const currentCard = sessionCards[currentIndex];
  const formatted = useMemo(() => (currentCard ? formatCardForSpeech(currentCard) : null), [currentCard]);

  useEffect(() => {
    if (!isOpen || !formatted || isPaused) return;
    if (phase !== 'speaking-prompt' && phase !== 'speaking-answer') return;

    const token = ++speechTokenRef.current;
    const textToSpeak = phase === 'speaking-prompt' ? formatted.promptSpeech : formatted.answerSpeech;
    const advance = () => {
      if (speechTokenRef.current !== token) return;
      if (phase === 'speaking-prompt') {
        setRemainingMs(thinkPauseSec * 1000);
        setPhase('thinking-pause');
      } else {
        setPhase('awaiting-rating');
      }
    };

    if (!speechSupported || !textToSpeak) {
      const timer = window.setTimeout(advance, VISUAL_FALLBACK_MS);
      return () => window.clearTimeout(timer);
    }

    cancelSpeechSafely();
    const utterance = new window.SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = formatted.locale;
    utterance.rate = 0.96;
    utterance.onend = advance;
    utterance.onerror = advance;
    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      const timer = window.setTimeout(advance, VISUAL_FALLBACK_MS);
      return () => window.clearTimeout(timer);
    }
    return () => {
      if (speechTokenRef.current === token) {
        speechTokenRef.current += 1;
        cancelSpeechSafely();
      }
    };
  }, [formatted, isOpen, isPaused, phase, speechSupported, thinkPauseSec]);

  useEffect(() => {
    if (!isOpen || phase !== 'thinking-pause' || isPaused) return;
    const interval = window.setInterval(() => {
      setRemainingMs((prev) => {
        if (prev <= 100) {
          window.clearInterval(interval);
          setPhase('speaking-answer');
          return 0;
        }
        return prev - 100;
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [isOpen, isPaused, phase]);

  const handleRate = useCallback(
    (rating: FsrsRating) => {
      if (!currentCard) return;
      speechTokenRef.current += 1;
      cancelSpeechSafely();
      stopVoiceRecognition();
      recordFsrsReviewEvent({ courseId: currentCard.courseId, itemId: currentCard.itemId, rating, force: true });
      onCardRated?.(currentCard, rating);
      setReviewedCount((c) => c + 1);
      setIsPaused(false);
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      if (nextIdx >= sessionCards.length) {
        setPhase('done');
      } else {
        setRemainingMs(thinkPauseSec * 1000);
        setPhase('speaking-prompt');
      }
    },
    [currentCard, currentIndex, onCardRated, sessionCards.length, stopVoiceRecognition, thinkPauseSec]
  );

  useEffect(() => {
    if (!isOpen || !voiceRatingEnabled || !voiceSupported || phase !== 'awaiting-rating' || isPaused) {
      stopVoiceRecognition();
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => setIsListeningVoice(true);
    rec.onend = () => { setIsListeningVoice(false); recognitionRef.current = null; };
    rec.onerror = () => { setIsListeningVoice(false); recognitionRef.current = null; };
    rec.onresult = (event) => {
      const transcript = event.results[event.resultIndex]?.[0]?.transcript ?? '';
      const parsed = parseVoiceRatingCommand(transcript);
      if (parsed) {
        setLastVoiceNote(`"${transcript.trim()}" → ${parsed}`);
        handleRate(parsed);
      } else if (transcript.trim()) {
        setLastVoiceNote(pick(`Heard "${transcript.trim()}" — say Again, Hard, Good, or Easy`, `Terdengar "${transcript.trim()}" — ucapkan Again, Hard, Good, atau Easy`));
      }
    };
    recognitionRef.current = rec;
    try { rec.start(); } catch { recognitionRef.current = null; setIsListeningVoice(false); }
    return () => stopVoiceRecognition();
  }, [handleRate, isOpen, isPaused, phase, pick, stopVoiceRecognition, voiceRatingEnabled, voiceSupported]);

  const handleAdvanceOrSkip = useCallback(() => {
    speechTokenRef.current += 1;
    cancelSpeechSafely();
    if (phase === 'idle') setPhase(sessionCards.length > 0 ? 'speaking-prompt' : 'done');
    else if (phase === 'speaking-prompt') { setRemainingMs(thinkPauseSec * 1000); setPhase('thinking-pause'); }
    else if (phase === 'thinking-pause') { setRemainingMs(0); setPhase('speaking-answer'); }
    else if (phase === 'speaking-answer') setPhase('awaiting-rating');
  }, [phase, sessionCards.length, thinkPauseSec]);

  const togglePause = useCallback(() => {
    setIsPaused((prev) => {
      if (!prev) { speechTokenRef.current += 1; cancelSpeechSafely(); stopVoiceRecognition(); }
      return !prev;
    });
  }, [stopVoiceRecognition]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); handleClose(); return; }
      if (e.key === ' ' && phase !== 'awaiting-rating' && phase !== 'done') {
        e.preventDefault();
        handleAdvanceOrSkip();
        return;
      }
      if ((phase === 'awaiting-rating' || phase === 'speaking-answer') && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        handleRate(Number(e.key) as FsrsRating);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAdvanceOrSkip, handleClose, handleRate, isOpen, phase]);

  if (!isOpen) return null;

  const totalCards = sessionCards.length;
  const course = currentCard ? COURSE_BY_ID.get(currentCard.courseId) : undefined;
  const courseTitle = course ? getLocalizedCourseText(course, lang).shortTitle : (currentCard?.courseId ?? '');
  const progressRatio = phase === 'thinking-pause' ? Math.max(0, remainingMs / (thinkPauseSec * 1000)) : 0;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progressRatio);
  const secondsDisplay = Math.max(0, Math.ceil(remainingMs / 1000));
  const phaseLabel =
    phase === 'speaking-prompt' ? pick('Listening to prompt…', 'Mendengarkan soal…')
      : phase === 'thinking-pause' ? pick('Think pause — tap or Space for answer', 'Jeda berpikir — ketuk atau Spasi untuk jawaban')
      : phase === 'speaking-answer' ? pick('Speaking key insight…', 'Membacakan inti jawaban…')
      : phase === 'awaiting-rating' ? pick('Rate your recall (1–4)', 'Nilai ingatanmu (1–4)')
      : pick('Ready', 'Siap');

  return (
    <ModalDialog
      isOpen={isOpen}
      ariaLabel={pick('Hands-Free Audio Commute Review', 'Ulasan Audio Bebas Genggam')}
      backdropClassName="z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      bare
      dismissOnEscape={false}
      onClose={handleClose}
    >
      <div className="w-full max-w-md max-h-[92vh]" onClick={(e) => e.stopPropagation()}>
        <OverlayShell
        data-testid="audio-fsrs-review-modal"
        title={pick('Audio Commute Mode', 'Mode Audio Komuter')}
        icon={<Headphones className="w-4 h-4 text-sky-300" aria-hidden="true" />}
        headerExtra={
          <span className="text-xs font-mono text-ink-muted tabular-nums">
            {totalCards > 0 ? `${Math.min(currentIndex + 1, totalCards)}/${totalCards}` : '0/0'}
          </span>
        }
        onClose={handleClose}
        closeAriaLabel={pick('Close audio review', 'Tutup ulasan audio')}
        className="w-full max-w-md max-h-[92vh]"
      >
        <div className="p-4 space-y-4 overflow-y-auto">
          {phase === 'done' || !currentCard ? (
            <div data-testid="audio-review-done" className="text-center py-4 space-y-4">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" aria-hidden="true" />
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-ink-primary">{pick('Audio Commute Complete', 'Sesi Audio Selesai')}</h3>
                <p className="text-xs text-ink-secondary">
                  {pick(`${reviewedCount} FSRS-6 ${reviewedCount === 1 ? 'card' : 'cards'} scheduled hands-free.`, `${reviewedCount} kartu FSRS-6 dijadwalkan secara bebas genggam.`)}
                </p>
              </div>
              <Button variant="primary" size="md" onClick={handleClose}>{pick('Done', 'Selesai')}</Button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="px-2 py-0.5 rounded-md bg-surface-panel border border-subtle font-medium text-ink-primary">{courseTitle}</span>
                <div className="flex items-center gap-1.5 text-ink-muted">
                  {speechSupported ? <Volume2 className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" /> : <VolumeX className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />}
                  <span>{speechSupported ? formatted?.locale : pick('Visual-only fallback', 'Mode visual saja')}</span>
                </div>
              </div>

              <div className="rounded-xl bg-surface-elevated border border-subtle p-4 space-y-3 text-center">
                <p className="text-xs font-medium text-sky-300" data-testid="audio-review-phase">{isPaused ? pick('Paused', 'Dijeda') : phaseLabel}</p>
                <button
                  type="button"
                  data-testid="audio-review-countdown-ring"
                  onClick={handleAdvanceOrSkip}
                  className="mx-auto relative w-28 h-28 flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  aria-label={pick('Tap to skip to next stage', 'Ketuk untuk lanjut ke tahap berikutnya')}
                >
                  <svg className="w-28 h-28 -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
                    <circle cx="56" cy="56" r={RING_RADIUS} fill="none" stroke="currentColor" strokeWidth="6" className="text-surface-panel" />
                    <circle
                      cx="56" cy="56" r={RING_RADIUS} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round"
                      strokeDasharray={RING_CIRCUMFERENCE} strokeDashoffset={phase === 'thinking-pause' ? strokeDashoffset : 0}
                      className={phase === 'thinking-pause' ? 'text-amber-300 transition-all duration-100' : phase === 'awaiting-rating' ? 'text-emerald-400' : 'text-sky-400'}
                    />
                  </svg>
                  <span className="absolute text-lg font-mono font-semibold text-ink-primary tabular-nums">
                    {phase === 'thinking-pause' ? `${secondsDisplay}s` : phase === 'awaiting-rating' ? '1–4' : '♪'}
                  </span>
                </button>

                <div className="space-y-1.5 text-left pt-1">
                  <h3 className="text-sm font-semibold text-ink-primary leading-snug">{currentCard.title}</h3>
                  {(phase === 'speaking-answer' || phase === 'awaiting-rating') && (
                    <p data-testid="audio-review-answer" className="text-xs text-emerald-200/90 bg-emerald-500/10 border border-emerald-400/25 rounded-lg p-2.5">
                      {formatted?.answerSpeech}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1" role="group" aria-label={pick('Think pause duration', 'Durasi jeda berpikir')}>
                  <span className="text-ink-muted mr-1">{pick('Pause:', 'Jeda:')}</span>
                  {THINK_PAUSE_OPTIONS.map((sec) => (
                    <button
                      key={sec} type="button" data-testid={`audio-pause-${sec}s`}
                      onClick={() => { setThinkPauseSec(sec); if (phase === 'thinking-pause') setRemainingMs(sec * 1000); }}
                      className={`px-2 py-1 rounded-md border font-mono transition-colors ${thinkPauseSec === sec ? 'border-sky-400/60 bg-sky-500/20 text-sky-200' : 'border-subtle bg-surface-panel text-ink-secondary hover:text-ink-primary'}`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <Button variant="secondary" size="sm" onClick={togglePause}>
                    {isPaused ? <Play className="w-3.5 h-3.5" aria-hidden="true" /> : <Pause className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>{isPaused ? pick('Resume', 'Lanjut') : pick('Pause', 'Jeda')}</span>
                  </Button>
                  {phase !== 'awaiting-rating' && (
                    <Button variant="secondary" size="sm" onClick={handleAdvanceOrSkip}>
                      <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{pick('Skip', 'Lewati')}</span>
                    </Button>
                  )}
                  <button
                    type="button" disabled={!voiceSupported} data-testid="audio-voice-rating-toggle"
                    onClick={() => setVoiceRatingEnabled((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs transition-colors ${voiceRatingEnabled && voiceSupported ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200' : 'border-subtle bg-surface-panel text-ink-secondary disabled:opacity-45'}`}
                  >
                    {voiceRatingEnabled && voiceSupported ? <Mic className="w-3.5 h-3.5" aria-hidden="true" /> : <MicOff className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>{isListeningVoice ? pick('Listening…', 'Mendengar…') : pick('Voice', 'Suara')}</span>
                  </button>
                </div>
              </div>

              {lastVoiceNote && <p className="text-xs text-ink-muted text-center">{lastVoiceNote}</p>}

              <div className="grid grid-cols-2 gap-2.5" role="group" aria-label={pick('Rate recall hands-free', 'Nilai ingatan bebas genggam')}>
                {RATING_BUTTONS.map((btn) => (
                  <button
                    key={btn.rating} type="button" data-testid={`audio-review-rate-${btn.rating}`}
                    onClick={() => handleRate(btn.rating)}
                    className={`rounded-xl border px-3 py-3.5 text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${btn.toneClass}`}
                  >
                    <span>{pick(btn.en, btn.id)}</span>
                    <span className="font-mono text-xs opacity-80">({btn.rating})</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </OverlayShell>
      </div>
    </ModalDialog>
  );
});
