import { memo, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { useLessonPaneState } from '../../context/WorkbenchContext';
import {
  CURRICULUM_TRACK_ORDER,
  getLessonTrack,
  TRACK_META,
} from '../../data/lessonRegistry';
import type { CurriculumTrackId } from '../../types/workbench';
import {
  resolveBentoColumnSpans,
  resolveCourseLayoutState,
} from '../../utils/ui/adaptiveShellState';
import { Button } from '../ui/Button';
import {
  renderRustLessonSpecimenSvg,
  RUST_LESSON_CARD_TITLE,
} from './rustLessonSpecimenSvgs';

interface RustCourseLobbyViewProps {
  onLaunchLesson: (lessonId: number, targetTab?: 'lesson' | 'mastery' | 'quirk') => void;
}

type TrackFilter = 'all' | CurriculumTrackId;

const SPAN_CLASS: Record<2 | 3 | 6, string> = {
  2: 'md:col-span-2',
  3: 'md:col-span-3',
  6: 'md:col-span-6',
};

const TRACK_SHORT_LABEL: Record<CurriculumTrackId, string> = {
  'rust-core': 'Core Types',
  'expressions-bits': 'Ops & Bits',
  'ieee-754': 'IEEE 754',
};

export const RustCourseLobbyView = memo(function RustCourseLobbyView({
  onLaunchLesson,
}: RustCourseLobbyViewProps) {
  const {
    lesson: activeLesson,
    lessons,
    completedLessons,
    gateSnapshot,
    completedTaskIds,
    onPrefetchLesson,
  } = useLessonPaneState();

  const [trackFilter, setTrackFilter] = useState<TrackFilter>('all');

  const completedLessonSet = useMemo(() => new Set(completedLessons), [completedLessons]);
  const completedTaskSet = useMemo(() => new Set(completedTaskIds), [completedTaskIds]);
  const unlockedSet = useMemo(
    () => new Set(gateSnapshot.unlockedLessonIds),
    [gateSnapshot.unlockedLessonIds]
  );

  const totalItemsAcrossCourse = useMemo(
    () => lessons.reduce((sum, item) => sum + item.miniTasks.length, 0),
    [lessons]
  );
  const totalDoneAcrossCourse = useMemo(
    () =>
      lessons.reduce(
        (sum, item) =>
          sum + item.miniTasks.filter((t) => completedTaskSet.has(t.id)).length,
        0
      ),
    [lessons, completedTaskSet]
  );

  const allLessonsMastered = lessons.length > 0 && completedLessons.length >= lessons.length;

  const courseLayout = useMemo(() => {
    const effectiveDone = allLessonsMastered
      ? totalItemsAcrossCourse
      : Math.min(
          Math.max(totalDoneAcrossCourse, completedLessons.length),
          Math.max(0, totalItemsAcrossCourse - 1)
        );
    return resolveCourseLayoutState({
      totalDoneAcrossCourse: effectiveDone,
      totalItemsAcrossCourse,
      hasCram: false,
    });
  }, [allLessonsMastered, completedLessons.length, totalDoneAcrossCourse, totalItemsAcrossCourse]);

  const focusLesson = useMemo(() => {
    if (unlockedSet.has(activeLesson.id) && !completedLessonSet.has(activeLesson.id)) {
      return activeLesson;
    }
    return (
      lessons.find((l) => unlockedSet.has(l.id) && !completedLessonSet.has(l.id)) ??
      activeLesson
    );
  }, [activeLesson, completedLessonSet, lessons, unlockedSet]);

  const focusMetrics = useMemo(() => {
    const total = focusLesson.miniTasks.length;
    const done = focusLesson.miniTasks.filter((t) => completedTaskSet.has(t.id)).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const nextIdx = focusLesson.miniTasks.findIndex((t) => !completedTaskSet.has(t.id));
    const ctaLabel =
      courseLayout.mode === 'completed'
        ? 'Open Mastery Sprints'
        : nextIdx >= 0
          ? done > 0
            ? `Continue Step ${nextIdx + 1}`
            : `Start Topic ${focusLesson.id}`
          : 'Open Mastery Check';
    return { done, total, pct, ctaLabel };
  }, [completedTaskSet, courseLayout.mode, focusLesson]);

  const gridLessons = useMemo(() => {
    const base = courseLayout.excludeActiveTopicFromGrid
      ? lessons.filter((item) => item.id !== focusLesson.id)
      : lessons;
    if (trackFilter === 'all') return base;
    return base.filter((item) => getLessonTrack(item) === trackFilter);
  }, [courseLayout.excludeActiveTopicFromGrid, focusLesson.id, lessons, trackFilter]);

  const spans = useMemo(
    () => resolveBentoColumnSpans(gridLessons.length),
    [gridLessons.length]
  );

  const focusTrackMeta = TRACK_META[getLessonTrack(focusLesson)];
  const isCompleted = courseLayout.mode === 'completed';

  const heading =
    courseLayout.mode === 'onboarding'
      ? 'Choose a topic'
      : courseLayout.mode === 'completed'
        ? 'Review any topic'
        : 'Other topics';

  return (
    <section
      data-testid="rust-course-lobby"
      aria-label="Rust Language topics"
      className="flex-1 min-w-0 min-h-0 overflow-y-auto bg-surface-canvas"
    >
      <div data-primary-instrument="true" className="max-w-6xl mx-auto px-5 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Returning / Completed Continue Hero (hidden on onboarding when 0 progress) */}
        {courseLayout.showContinueHero && (
          <header className="rounded-2xl bg-surface-panel border border-subtle p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-7 flex flex-col justify-between gap-4 min-w-0">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="font-mono font-semibold shrink-0"
                      style={{ color: isCompleted ? 'var(--tone-ok)' : 'var(--course-accent)' }}
                    >
                      {isCompleted
                        ? `${lessons.length} Topics Complete`
                        : `Topic ${focusLesson.id}`}
                    </span>
                    {!isCompleted && (
                      <>
                        <span aria-hidden="true" className="text-ink-muted/50">
                          ·
                        </span>
                        <span className="font-mono text-ink-muted truncate">
                          {TRACK_SHORT_LABEL[focusTrackMeta.id]}
                        </span>
                      </>
                    )}
                  </div>

                  {isCompleted ? (
                    <span className="inline-flex items-center gap-1 font-medium text-tone-ok shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mastered</span>
                    </span>
                  ) : (
                    <span className="font-mono text-ink-muted tabular-nums shrink-0">
                      {focusMetrics.done}/{focusMetrics.total} · {focusMetrics.pct}%
                    </span>
                  )}
                </div>

                <h1 className="text-xl sm:text-2xl font-semibold text-ink-primary tracking-tight leading-snug text-balance">
                  {isCompleted ? 'Rust Language complete' : focusLesson.title}
                </h1>
              </div>

              <div
                role="progressbar"
                aria-label={
                  isCompleted
                    ? 'Rust Language progress'
                    : `Topic ${focusLesson.id} progress`
                }
                aria-valuenow={isCompleted ? 100 : focusMetrics.pct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden"
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${isCompleted ? 100 : focusMetrics.pct}%`,
                    backgroundColor: isCompleted ? 'var(--tone-ok)' : 'var(--course-accent)',
                  }}
                />
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <Button
                  variant="primary"
                  data-testid="rust-lesson-continue-btn"
                  onClick={() => onLaunchLesson(focusLesson.id, isCompleted ? 'mastery' : 'lesson')}
                  style={{
                    backgroundColor: isCompleted ? 'var(--tone-ok)' : 'var(--course-accent)',
                    color: isCompleted ? 'var(--surface-canvas)' : 'var(--course-accent-fg)',
                  }}
                  className="px-4 py-2 text-xs sm:text-[13px] gap-2"
                >
                  <span>{focusMetrics.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>

                {!isCompleted && (
                  <Button
                    variant="secondary"
                    data-testid="rust-lobby-mastery-btn"
                    onClick={() => onLaunchLesson(focusLesson.id, 'mastery')}
                    className="px-3 py-2 border-subtle text-ink-secondary hover:text-ink-primary"
                  >
                    <ShieldCheck
                      className="w-3.5 h-3.5"
                      style={{ color: 'var(--course-accent)' }}
                      aria-hidden="true"
                    />
                    <span>Mastery Drills</span>
                  </Button>
                )}

                <Button
                  variant="ghost"
                  data-testid="rust-lobby-ref-btn"
                  onClick={() => onLaunchLesson(focusLesson.id, 'quirk')}
                  className="px-2.5 py-2 text-ink-muted hover:text-ink-primary"
                >
                  <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ref &amp; Glossary</span>
                </Button>
              </div>
            </div>

            <div className="md:col-span-5 hidden sm:block">
              <button
                type="button"
                onClick={() => onLaunchLesson(focusLesson.id, 'lesson')}
                className="group relative w-full h-32 sm:h-36 rounded-xl overflow-hidden border border-subtle hover:border-strong text-ink-primary text-left transition-colors"
                style={{
                  background:
                    'radial-gradient(circle at 80% 18%, color-mix(in srgb, var(--course-accent) 16%, transparent), transparent 70%), var(--surface-canvas)',
                }}
              >
                <div className="w-full h-full transition-transform duration-200 ease-out group-hover:scale-[1.02]">
                  {renderRustLessonSpecimenSvg(focusLesson.id)}
                </div>
                <span className="absolute bottom-2 right-2.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 bg-surface-canvas/85 text-[11px] font-medium text-ink-primary opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150">
                  <Terminal
                    className="w-3 h-3"
                    style={{ color: 'var(--course-accent)' }}
                    aria-hidden="true"
                  />
                  <span>Open Code Lab</span>
                </span>
              </button>
            </div>
          </header>
        )}

        {/* Flush Zero-Orphan Visual Specimen Lesson Bento */}
        <section aria-label="Rust curriculum topics" className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            {courseLayout.mode === 'onboarding' ? (
              <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-ink-primary">
                {heading}
              </h1>
            ) : (
              <h2 className="text-xs font-mono uppercase tracking-wider text-ink-muted">
                {heading}
              </h2>
            )}

            <div className="flex items-center gap-4 flex-wrap">
              <div
                role="group"
                aria-label="Filter Rust topics by track"
                className="flex items-center gap-3 text-xs"
              >
                <button
                  type="button"
                  aria-pressed={trackFilter === 'all'}
                  onClick={() => setTrackFilter('all')}
                  className={`transition-colors whitespace-nowrap ${
                    trackFilter === 'all'
                      ? 'font-semibold text-ink-primary'
                      : 'text-ink-muted hover:text-ink-secondary'
                  }`}
                >
                  All
                </button>
                {CURRICULUM_TRACK_ORDER.map((tid) => (
                  <button
                    key={tid}
                    type="button"
                    aria-pressed={trackFilter === tid}
                    onClick={() => setTrackFilter(tid)}
                    className={`transition-colors whitespace-nowrap ${
                      trackFilter === tid
                        ? 'font-semibold text-ink-primary'
                        : 'text-ink-muted hover:text-ink-secondary'
                    }`}
                  >
                    {TRACK_SHORT_LABEL[tid]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
            {gridLessons.map((item, idx) => {
              const spanClass = SPAN_CLASS[spans[idx] ?? 2];
              const isUnlocked = unlockedSet.has(item.id);
              const isComplete = completedLessonSet.has(item.id);
              const done = item.miniTasks.filter((t) => completedTaskSet.has(t.id)).length;
              const total = item.miniTasks.length;
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              const trackLabel = TRACK_SHORT_LABEL[getLessonTrack(item)];
              const cardTitle = RUST_LESSON_CARD_TITLE[item.id] ?? item.title;
              const isPrimaryEntry =
                courseLayout.mode === 'onboarding' && item.id === focusLesson.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!isUnlocked}
                  data-testid={
                    isPrimaryEntry
                      ? 'rust-lesson-continue-btn'
                      : `rust-lesson-card-${item.id}`
                  }
                  onClick={() => {
                    if (isUnlocked) onLaunchLesson(item.id, 'lesson');
                  }}
                  onPointerEnter={() => {
                    if (isUnlocked) onPrefetchLesson?.(item.id);
                  }}
                  className={`${spanClass} group text-left rounded-2xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                    isUnlocked
                      ? 'bg-surface-panel hover:bg-surface-elevated border-subtle hover:border-strong cursor-pointer'
                      : 'bg-surface-canvas/70 border-subtle cursor-not-allowed'
                  }`}
                >
                  <div
                    className="relative w-full h-[108px] rounded-xl overflow-hidden border border-subtle text-ink-primary"
                    style={{
                      background: isUnlocked
                        ? 'radial-gradient(circle at 80% 18%, color-mix(in srgb, var(--course-accent) 16%, transparent), transparent 70%), var(--surface-canvas)'
                        : 'radial-gradient(circle at 80% 18%, color-mix(in srgb, var(--course-accent) 9%, transparent), transparent 70%), var(--surface-canvas)',
                    }}
                  >
                    <div
                      className={`w-full h-full transition-transform duration-200 ease-out ${
                        isUnlocked ? 'group-hover:scale-[1.02]' : ''
                      }`}
                    >
                      {renderRustLessonSpecimenSvg(item.id)}
                    </div>
                    {!isUnlocked && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-surface-canvas/50"
                      />
                    )}
                  </div>

                  <div className="space-y-2.5 flex-1 flex flex-col justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span
                            className="text-xs font-mono font-semibold tabular-nums shrink-0"
                            style={{
                              color: isComplete
                                ? 'var(--tone-ok)'
                                : isUnlocked
                                  ? 'var(--course-accent)'
                                  : 'var(--text-muted)',
                            }}
                          >
                            {String(item.id).padStart(2, '0')}
                          </span>
                          <span
                            className={`text-sm sm:text-[15px] font-semibold truncate ${
                              isUnlocked
                                ? 'text-ink-primary'
                                : 'text-ink-secondary'
                            }`}
                          >
                            {cardTitle}
                          </span>
                        </div>

                        {isComplete ? (
                          <CheckCircle2
                            className="w-4 h-4 text-tone-ok shrink-0"
                            aria-hidden="true"
                          />
                        ) : isUnlocked ? (
                          <ArrowRight
                            className="w-3.5 h-3.5 text-ink-muted group-hover:text-ink-primary group-hover:translate-x-0.5 shrink-0 transition-all"
                            aria-hidden="true"
                          />
                        ) : (
                          <Lock
                            className="w-3.5 h-3.5 text-ink-muted shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      <p
                        className={`text-xs truncate tabular-nums ${
                          isUnlocked
                            ? 'text-ink-secondary'
                            : 'text-ink-muted'
                        }`}
                      >
                        {isComplete
                          ? 'Completed · Ready to review'
                          : isUnlocked
                            ? `${trackLabel} · ${total} steps`
                            : `Unlock after Topic ${item.id - 1}`}
                      </p>
                    </div>

                    {(done > 0 || isComplete) && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted tabular-nums">
                          <span>
                            {done}/{total}
                          </span>
                          <span>{isComplete ? 100 : pct}%</span>
                        </div>
                        <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${isComplete ? 100 : pct}%`,
                              backgroundColor: isComplete
                                ? 'var(--tone-ok)'
                                : 'var(--course-accent)',
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </section>
  );
});
