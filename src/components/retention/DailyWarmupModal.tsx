import { lazy, memo, Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Flame, Headphones, TrendingDown } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseSummaryCatalog';
import { useLanguage } from '../../hooks/useLanguage';
import type { CourseId } from '../../types/course';
import type { FsrsDeck, FsrsRating, FsrsReviewQueueItem } from '../../types/fsrs';
import { buildFsrsDeckSummary } from '../../utils/fsrs/fsrsQueueBuilder';
import {
  buildInterleavedWarmupQueue,
  buildSevenDayRetentionForecast,
  computeDailyWarmupEstimateMinutes,
  type RetentionForecastPoint,
} from '../../utils/fsrs/fsrsWarmupEngine';
import { getLocalizedCourseText } from '../../utils/i18n';
import { Button } from '../ui/Button';
import { OverlayShell } from '../ui/OverlayShell';

const COURSE_BY_ID = new Map(COURSE_CATALOG.map((c) => [c.id, c]));

const FsrsCalibrationCard = lazy(() =>
  import('./FsrsCalibrationCard').then((m) => ({ default: m.FsrsCalibrationCard }))
);

const AudioFsrsReviewModal = lazy(() =>
  import('./AudioFsrsReviewModal').then((m) => ({ default: m.AudioFsrsReviewModal }))
);

export interface DailyWarmupModalProps {
  isOpen: boolean;
  deck: FsrsDeck;
  queue?: readonly FsrsReviewQueueItem[];
  visibleCourseIds?: ReadonlySet<CourseId>;
  nowMs?: number;
  onRateCard: (item: FsrsReviewQueueItem, rating: FsrsRating) => void;
  onLaunchReviewItem: (item: FsrsReviewQueueItem) => void;
  onClose: () => void;
}

const RATING_OPTIONS: ReadonlyArray<{
  rating: FsrsRating; en: string; id: string; hintEn: string; hintId: string; toneClass: string;
}> = [
  { rating: 1, en: 'Again', id: 'Ulang', hintEn: 'Forgot', hintId: 'Lupa', toneClass: 'border-rose-400/35 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20' },
  { rating: 2, en: 'Hard', id: 'Sulit', hintEn: 'Struggled', hintId: 'Susah', toneClass: 'border-amber-400/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20' },
  { rating: 3, en: 'Good', id: 'Baik', hintEn: 'Recalled', hintId: 'Ingat', toneClass: 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20' },
  { rating: 4, en: 'Easy', id: 'Mudah', hintEn: 'Instant', hintId: 'Cepat', toneClass: 'border-sky-400/35 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20' },
];

function ForecastMiniChart({
  points,
  baselineDay7Pct,
}: {
  points: ReadonlyArray<RetentionForecastPoint>;
  baselineDay7Pct?: number;
}) {
  const { pick } = useLanguage();
  const today = points[0];
  const day7 = points[points.length - 1];
  const delta = baselineDay7Pct !== undefined && day7 ? day7.avgRetentionPct - baselineDay7Pct : 0;

  return (
    <div
      data-testid="fsrs-forgetting-curve-forecast"
      className="rounded-xl bg-surface-panel border border-subtle p-3 space-y-2"
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-medium text-ink-primary">
          <TrendingDown className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
          <span>{pick('7-Day Memory Forecast', 'Prakiraan Memori 7 Hari')}</span>
        </div>
        <div className="flex items-center gap-2 font-mono text-ink-secondary tabular-nums">
          <span>
            {today?.avgRetentionPct ?? 100}% → {day7?.avgRetentionPct ?? 100}%
          </span>
          {delta > 0 && <span className="text-emerald-300 font-semibold">+{delta}%</span>}
        </div>
      </div>

      <div
        className="grid grid-cols-8 gap-1.5 items-end h-14 pt-1"
        role="img"
        aria-label={pick(
          `7-day retention forecast from ${today?.avgRetentionPct ?? 100}% today to ${day7?.avgRetentionPct ?? 100}% on day 7`,
          `Prakiraan retensi 7 hari dari ${today?.avgRetentionPct ?? 100}% hari ini ke ${day7?.avgRetentionPct ?? 100}% di hari ke-7`
        )}
      >
        {points.map((pt) => {
          const barColorClass =
            pt.avgRetentionPct >= 85
              ? 'bg-emerald-400/80'
              : pt.avgRetentionPct >= 70
                ? 'bg-amber-300/85'
                : 'bg-rose-400/85';
          return (
            <div key={pt.dayOffset} className="flex flex-col items-center gap-1 h-full justify-end">
              <div className="w-full flex-1 flex items-end justify-center">
                <div
                  className={`w-full max-w-6 rounded-t-sm transition-all ${barColorClass}`}
                  style={{ height: `${Math.max(12, pt.avgRetentionPct)}%` }}
                  title={`${pt.label}: ${pt.avgRetentionPct}% (${pt.dueCount} due)`}
                />
              </div>
              <span className="text-xs font-mono text-ink-muted leading-none tabular-nums">
                {pt.dayOffset === 0 ? '0d' : `+${pt.dayOffset}`}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span>
          {pick(`${day7?.dueCount ?? 0} due by +7d (R < 90%)`, `${day7?.dueCount ?? 0} jatuh tempo di +7h (R < 90%)`)}
        </span>
        <span className="tabular-nums">{pick('Live FSRS-6 curve', 'Kurva FSRS-6 langsung')}</span>
      </div>
    </div>
  );
}

export const DailyWarmupModal = memo(function DailyWarmupModal({
  isOpen,
  deck,
  queue,
  visibleCourseIds,
  nowMs,
  onRateCard,
  onLaunchReviewItem,
  onClose,
}: DailyWarmupModalProps) {
  const { lang, pick } = useLanguage();
  const effectiveNowMs = nowMs ?? Date.now();

  const initialCards = useMemo(() => {
    const sourceQueue =
      queue ?? buildFsrsDeckSummary(deck, effectiveNowMs, { maxQueueItems: 48, visibleCourseIds }).queue;
    return buildInterleavedWarmupQueue(sourceQueue, 5);
  }, [deck, effectiveNowMs, queue, visibleCourseIds]);

  const [sessionCards, setSessionCards] = useState<FsrsReviewQueueItem[]>(initialCards);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [audioModeOpen, setAudioModeOpen] = useState(false);
  const [baselineDay7Pct, setBaselineDay7Pct] = useState<number>(
    () => buildSevenDayRetentionForecast(deck, effectiveNowMs, visibleCourseIds).at(-1)?.avgRetentionPct ?? 100
  );

  useEffect(() => {
    if (!isOpen) {
      setAudioModeOpen(false);
      return;
    }
    setSessionCards(initialCards);
    setCurrentIndex(0);
    setReviewedCount(0);
    setAudioModeOpen(false);
    const pts = buildSevenDayRetentionForecast(deck, effectiveNowMs, visibleCourseIds);
    setBaselineDay7Pct(pts[pts.length - 1]?.avgRetentionPct ?? 100);
    // Snapshot once on open so live deck updates do not shift cards mid-session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || audioModeOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [audioModeOpen, isOpen, onClose]);

  const forecast = useMemo(
    () => buildSevenDayRetentionForecast(deck, effectiveNowMs, visibleCourseIds),
    [deck, effectiveNowMs, visibleCourseIds]
  );

  if (!isOpen) return null;

  if (audioModeOpen) {
    return (
      <Suspense fallback={null}>
        <AudioFsrsReviewModal
          isOpen={audioModeOpen}
          cards={sessionCards.slice(currentIndex)}
          onCardRated={() => {
            setReviewedCount((c) => c + 1);
            setCurrentIndex((i) => i + 1);
          }}
          onClose={() => setAudioModeOpen(false)}
        />
      </Suspense>
    );
  }

  const totalCards = sessionCards.length;
  const currentCard = sessionCards[currentIndex];
  const isComplete = totalCards > 0 && currentIndex >= totalCards;
  const estimateMin = computeDailyWarmupEstimateMinutes(totalCards);
  const progressPct =
    totalCards > 0 ? Math.min(100, Math.round((Math.min(currentIndex, totalCards) / totalCards) * 100)) : 100;
  const day7RetentionPct = forecast[forecast.length - 1]?.avgRetentionPct ?? 100;
  const course = currentCard ? COURSE_BY_ID.get(currentCard.courseId) : undefined;
  const courseTitle = course ? getLocalizedCourseText(course, lang).shortTitle : (currentCard?.courseId ?? '');

  const handleRate = (rating: FsrsRating) => {
    if (!currentCard) return;
    onRateCard(currentCard, rating);
    setReviewedCount((c) => c + 1);
    setCurrentIndex((i) => i + 1);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pick('5-Minute Daily Warm-Up', 'Pemanasan Harian 5 Menit')}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <OverlayShell
        data-testid="daily-warmup-modal"
        title={pick('5-Minute Interleaved Warm-Up', 'Pemanasan Lintas Kursus 5 Menit')}
        icon={<Flame className="w-4 h-4 text-amber-300" aria-hidden="true" />}
        headerExtra={
          totalCards > 0 ? (
            <div className="flex items-center gap-2">
              {!isComplete && (
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="daily-warmup-audio-commute-btn"
                  onClick={() => setAudioModeOpen(true)}
                >
                  <Headphones className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                  <span>{pick('Audio Commute Mode', 'Mode Audio')}</span>
                </Button>
              )}
              <span className="text-xs font-mono text-ink-muted tabular-nums">~{estimateMin}m</span>
            </div>
          ) : undefined
        }
        onClose={onClose}
        closeAriaLabel={pick('Close warm-up', 'Tutup pemanasan')}
        className="w-full max-w-lg max-h-[90vh]"
      >
        <div className="p-4 space-y-4 overflow-y-auto">
          {totalCards === 0 ? (
            <div className="space-y-4 text-center py-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-ink-primary">
                  {pick('All caught up for today', 'Semua ulasan hari ini selesai')}
                </p>
                <p className="text-xs text-ink-secondary">
                  {pick('No cards are currently queued for warm-up.', 'Belum ada kartu dalam antrean pemanasan.')}
                </p>
              </div>
              <ForecastMiniChart points={forecast} />
              <Suspense fallback={null}>
                <FsrsCalibrationCard deck={deck} />
              </Suspense>
              <div className="flex justify-end">
                <Button variant="primary" size="md" onClick={onClose}>
                  {pick('Done', 'Selesai')}
                </Button>
              </div>
            </div>
          ) : isComplete ? (
            <div data-testid="daily-warmup-complete" className="space-y-4">
              <div className="rounded-xl bg-surface-elevated border border-subtle p-4 flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1 min-w-0">
                  <h3 className="text-sm font-semibold text-ink-primary">
                    {pick('Warm-Up Complete', 'Pemanasan Selesai')}
                  </h3>
                  <p className="text-xs text-ink-secondary">
                    {pick(
                      `${reviewedCount} interleaved ${reviewedCount === 1 ? 'card' : 'cards'} reviewed · Projected +7d retention: ${day7RetentionPct}%`,
                      `${reviewedCount} kartu lintas kursus diulas · Proyeksi retensi +7h: ${day7RetentionPct}%`
                    )}
                  </p>
                </div>
              </div>
              <ForecastMiniChart points={forecast} baselineDay7Pct={baselineDay7Pct} />
              <Suspense fallback={null}>
                <FsrsCalibrationCard deck={deck} />
              </Suspense>
              <div className="flex justify-end">
                <Button variant="primary" size="md" onClick={onClose}>
                  {pick('Back to Home', 'Kembali ke Beranda')}
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-ink-secondary">
                  <span data-testid="daily-warmup-progress" className="font-mono tabular-nums">
                    {pick(`Card ${currentIndex + 1} of ${totalCards}`, `Kartu ${currentIndex + 1} dari ${totalCards}`)}
                  </span>
                  <span className="font-mono text-ink-muted tabular-nums">
                    {currentCard.retrievabilityPct}% {pick('recall', 'ingatan')}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-elevated overflow-hidden">
                  <div className="h-full bg-amber-300 transition-all" style={{ width: `${Math.max(8, progressPct)}%` }} />
                </div>
              </div>

              <div className="rounded-xl bg-surface-elevated border border-subtle p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded-md bg-surface-panel border border-subtle font-medium text-ink-primary">
                    {courseTitle}
                  </span>
                  <span className="font-mono text-amber-300 tabular-nums">{currentCard.statusLabel}</span>
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-ink-primary leading-snug">{currentCard.title}</h3>
                  <p className="text-xs text-ink-secondary">{currentCard.subtitle}</p>
                </div>
                <div className="pt-1 flex items-center justify-between gap-2 border-t border-subtle">
                  <span className="text-xs text-ink-muted">
                    {pick('Rate your recall or jump straight in', 'Nilai ingatanmu atau buka langsung')}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    data-testid="daily-warmup-open-course-btn"
                    onClick={() => {
                      onLaunchReviewItem(currentCard);
                      onClose();
                    }}
                  >
                    <span>{pick('Open in Course', 'Buka di Kursus')}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2" role="group" aria-label={pick('Self-rate recall', 'Nilai ingatan sendiri')}>
                {RATING_OPTIONS.map((opt) => (
                  <button
                    key={opt.rating}
                    type="button"
                    data-testid={`daily-warmup-rate-${opt.rating}`}
                    onClick={() => handleRate(opt.rating)}
                    className={`rounded-lg border px-2 py-2.5 flex flex-col items-center gap-0.5 text-xs transition-colors ${opt.toneClass}`}
                  >
                    <span className="font-semibold">{pick(opt.en, opt.id)}</span>
                    <span className="text-xs opacity-80">{pick(opt.hintEn, opt.hintId)}</span>
                  </button>
                ))}
              </div>

              <ForecastMiniChart points={forecast} baselineDay7Pct={baselineDay7Pct} />
              <Suspense fallback={null}>
                <FsrsCalibrationCard deck={deck} />
              </Suspense>
            </>
          )}
        </div>
      </OverlayShell>
    </div>
  );
});
