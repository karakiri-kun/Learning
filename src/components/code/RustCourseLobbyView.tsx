import { memo, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useLessonPaneState } from '../../context/WorkbenchContext';
import {
  CURRICULUM_TRACK_ORDER,
  getLessonTrack,
} from '../../data/lessonRegistry';
import type { CurriculumTrackId } from '../../types/workbench';
import { COURSE_RELEASE_MANIFEST } from '../../utils/governance/releaseManifest';
import {
  buildTopicMemoryKey,
  isTopicLessonUpdated,
  loadTopicSessionMemory,
} from '../../utils/topicFocusMode';
import { resolveCourseLayoutState } from '../../utils/ui/adaptiveShellState';
import {
  renderRustLessonSpecimenSvg,
  RUST_LESSON_CARD_TITLE,
} from './rustLessonSpecimenSvgs';
import {
  resolveSymmetricalColumns,
  SymmetricalCardGrid,
  SymmetricalCardGridItem,
} from '../ui/SymmetricalCardGrid';

interface RustCourseLobbyViewProps {
  onLaunchLesson: (
    lessonId: number,
    targetTab?: 'lesson' | 'mastery' | 'quirk',
    options?: { forceLessonMode?: boolean }
  ) => void;
}

type TrackFilter = 'all' | CurriculumTrackId;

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

  const gridLessons = useMemo(() => {
    if (trackFilter === 'all') return lessons;
    return lessons.filter((item) => getLessonTrack(item) === trackFilter);
  }, [lessons, trackFilter]);

  const lessonGridCols = resolveSymmetricalColumns(gridLessons.length);
  const topicMemory = loadTopicSessionMemory();
  const rustContentRevision = COURSE_RELEASE_MANIFEST.rust.contentRevision;

  return (
    <section
      data-testid="rust-course-lobby"
      data-ui-tier="2"
      aria-label="Rust Language topics"
      className="flex-1 min-w-0 min-h-0 overflow-y-auto bg-surface-canvas"
    >
      <div data-primary-instrument="true" className="max-w-6xl mx-auto px-5 sm:px-8 py-6 sm:py-8 space-y-6">
        <section aria-label="Rust curriculum topics" className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-ink-primary">
              {courseLayout.topicsHeading}
            </h1>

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

              {courseLayout.mode !== 'onboarding' && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="rust-lobby-mastery-btn"
                    onClick={() => onLaunchLesson(focusLesson.id, 'mastery')}
                    className="text-xs font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-subtle bg-surface-elevated hover:border-strong transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ShieldCheck
                      className="w-3.5 h-3.5"
                      style={{ color: 'var(--course-accent)' }}
                      aria-hidden="true"
                    />
                    <span>Mastery Drills</span>
                  </button>
                  <button
                    type="button"
                    data-testid="rust-lobby-ref-btn"
                    onClick={() => onLaunchLesson(focusLesson.id, 'quirk')}
                    className="text-xs font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-subtle bg-surface-elevated hover:border-strong transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ref &amp; Glossary</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <SymmetricalCardGrid
            itemCount={gridLessons.length}
            testId="rust-topics-bento-grid"
          >
            {gridLessons.map((item) => {
              const isUnlocked = unlockedSet.has(item.id);
              const isComplete = completedLessonSet.has(item.id);
              const done = item.miniTasks.filter((t) => completedTaskSet.has(t.id)).length;
              const total = item.miniTasks.length;
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              const trackLabel = TRACK_SHORT_LABEL[getLessonTrack(item)];
              const cardTitle = RUST_LESSON_CARD_TITLE[item.id] ?? item.title;
              const isActiveLesson = isUnlocked && item.id === focusLesson.id;
              const hasProgress = done > 0 || isComplete;
              const topicKey = buildTopicMemoryKey('rust', item.id);
              const lessonVisited = topicMemory.visitedLessonKeys.includes(topicKey);
              const lessonUpdated = isTopicLessonUpdated({
                topicKey,
                completedCount: hasProgress ? Math.max(done, 1) : 0,
                currentRevision: rustContentRevision,
                memory: topicMemory,
              });
              const showLessonShortcut = isUnlocked && (hasProgress || lessonVisited);

              return (
                <SymmetricalCardGridItem key={item.id} cols={lessonGridCols}>
                  <div
                    onPointerEnter={() => {
                      if (isUnlocked) onPrefetchLesson?.(item.id);
                    }}
                    style={
                      isActiveLesson
                        ? { borderColor: 'color-mix(in srgb, var(--course-accent) 45%, transparent)' }
                        : undefined
                    }
                    className={`w-full h-full group rounded-2xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                      isUnlocked
                        ? 'bg-surface-panel hover:bg-surface-elevated border-subtle hover:border-strong'
                        : 'bg-surface-canvas/70 border-subtle'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={!isUnlocked}
                      data-testid={
                        isActiveLesson
                          ? 'rust-lesson-continue-btn'
                          : `rust-lesson-card-${item.id}`
                      }
                      onClick={() => {
                        if (isUnlocked) onLaunchLesson(item.id, 'lesson');
                      }}
                      className={`w-full text-left flex flex-col gap-3.5 flex-1 ${
                        isUnlocked ? 'cursor-pointer' : 'cursor-not-allowed'
                      }`}
                    >
                      <div
                        data-testid={`rust-lesson-specimen-${item.id}`}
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
                              className={`text-sm font-semibold truncate ${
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
                    </button>

                    <div
                      data-testid={`rust-lesson-footer-${item.id}`}
                      className="space-y-1.5 pt-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-ink-muted tabular-nums">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <span>
                            {done}/{total}
                          </span>
                          {isActiveLesson && hasProgress && (
                            <span
                              data-testid={`rust-lesson-active-indicator-${item.id}`}
                              className="inline-flex items-center gap-1 text-ink-secondary"
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: 'var(--course-accent)' }}
                                aria-hidden="true"
                              />
                              <span>Active</span>
                            </span>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-2 shrink-0">
                          {showLessonShortcut && (
                            <button
                              type="button"
                              data-testid={`rust-open-lesson-${item.id}`}
                              onClick={() =>
                                onLaunchLesson(item.id, 'lesson', { forceLessonMode: true })
                              }
                              className={`inline-flex items-center gap-1 font-sans font-medium transition-colors cursor-pointer ${
                                lessonUpdated
                                  ? 'text-tone-info hover:underline'
                                  : 'text-ink-secondary hover:text-ink-primary'
                              }`}
                            >
                              <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{lessonUpdated ? 'Updated Lesson' : 'Lesson'}</span>
                            </button>
                          )}
                          {!isUnlocked ? (
                            <span>Locked</span>
                          ) : hasProgress ? (
                            <span>{isComplete ? 100 : pct}%</span>
                          ) : isActiveLesson ? (
                            <span
                              data-testid={`rust-lesson-active-indicator-${item.id}`}
                              className="inline-flex items-center gap-1 text-ink-secondary"
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: 'var(--course-accent)' }}
                                aria-hidden="true"
                              />
                              <span>Active</span>
                            </span>
                          ) : (
                            <span>Not started</span>
                          )}
                        </span>
                      </div>
                      <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
                        {hasProgress && (
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${isComplete ? 100 : pct}%`,
                              backgroundColor: isComplete
                                ? 'var(--tone-ok)'
                                : 'var(--course-accent)',
                            }}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </SymmetricalCardGridItem>
              );
            })}
          </SymmetricalCardGrid>
        </section>
      </div>
    </section>
  );
});
