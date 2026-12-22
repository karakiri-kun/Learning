import { memo, useMemo, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useCourseHubState } from '../../context/courseHubContext';
import { CURRICULUM_TRACK_ORDER, getLessonTrack, TRACK_META } from '../../data/lessonRegistry';
import { CURRICULUM_VERSION_LABEL } from '../../data/curriculumManifest';
import { getCourseDisplayLessonNumber } from '../../hooks/progress/courseLessonScope';
import { CourseTrackLessonCard } from './CourseTrackLessonCard';
import { CrossCourseBridgeBanner } from './CrossCourseBridgeBanner';
import type { CurriculumGateSnapshot, CurriculumTrackId, LessonSpec } from '../../types/workbench';

interface CoursesTabProps {
  lesson: LessonSpec;
  lessons: LessonSpec[];
  completedLessons: number[];
  gateSnapshot: CurriculumGateSnapshot;
  completedTaskIds: string[];
  staleTaskIds?: string[];
  modifiedLessonIds?: ReadonlySet<number>;
  errorCountsByLesson: Record<number, Record<string, number>>;
  onSelectLessonFromList: (lessonId: number) => void;
  onPrefetchLesson?: (lessonId: number) => void;
  onOpenMastery: () => void;
  onOpenWhatsNew?: () => void;
}

type TrackFilter = 'all' | CurriculumTrackId;

interface TrackSectionMeta {
  id: CurriculumTrackId;
  badge: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  accentTextClass: string;
  lessons: LessonSpec[];
}

function getTrackAccentTextClass(track: CurriculumTrackId): string {
  if (track === 'ieee-754') return 'text-sky-300';
  if (track === 'expressions-bits') return 'text-amber-300';
  return 'text-[var(--course-accent)]';
}

export const CoursesTab = memo(function CoursesTab({
  lesson,
  lessons,
  completedLessons,
  gateSnapshot,
  completedTaskIds,
  staleTaskIds = [],
  modifiedLessonIds,
  errorCountsByLesson,
  onSelectLessonFromList,
  onPrefetchLesson,
  onOpenMastery,
  onOpenWhatsNew,
}: CoursesTabProps) {
  const { activeCourseId, activeCourse, selectCourse } = useCourseHubState();
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('all');
  const isIeeeStandalone = activeCourseId === 'ieee754';

  const staleLessonCount = useMemo(
    () =>
      lessons.filter((item) => item.miniTasks.some((t) => staleTaskIds.includes(t.id))).length,
    [lessons, staleTaskIds]
  );

  const totalPracticeTasks = useMemo(
    () => lessons.reduce((sum, item) => sum + item.miniTasks.length, 0),
    [lessons]
  );

  const completedPracticeTasks = useMemo(
    () =>
      lessons.reduce(
        (sum, item) =>
          sum + item.miniTasks.filter((t) => completedTaskIds.includes(t.id)).length,
        0
      ),
    [lessons, completedTaskIds]
  );

  const courseProgressPct =
    lessons.length > 0 ? Math.round((completedLessons.length / lessons.length) * 100) : 0;

  const unlockedSet = useMemo(
    () => new Set(gateSnapshot.unlockedLessonIds),
    [gateSnapshot.unlockedLessonIds]
  );

  const nextIncompleteLesson = useMemo(
    () =>
      lessons.find((item) => unlockedSet.has(item.id) && !completedLessons.includes(item.id)) ??
      null,
    [lessons, completedLessons, unlockedSet]
  );

  const trackSections = useMemo<TrackSectionMeta[]>(() => {
    const sections: TrackSectionMeta[] = [];
    for (const trackId of CURRICULUM_TRACK_ORDER) {
      const trackLessons = lessons.filter((item) => getLessonTrack(item) === trackId);
      if (trackLessons.length === 0) continue;
      const meta = TRACK_META[trackId];
      sections.push({
        id: trackId,
        badge: `${meta.badgeLabel} · ${meta.specReference}`,
        shortTitle: meta.shortTitle,
        title: meta.heading,
        subtitle: meta.subtitle,
        accentTextClass: getTrackAccentTextClass(trackId),
        lessons: trackLessons,
      });
    }
    return sections;
  }, [lessons]);

  const visibleSections = useMemo(
    () =>
      trackFilter === 'all'
        ? trackSections
        : trackSections.filter((section) => section.id === trackFilter),
    [trackFilter, trackSections]
  );

  const renderLessonCard = (item: LessonSpec) => (
    <CourseTrackLessonCard
      key={item.id}
      item={item}
      displayNum={getCourseDisplayLessonNumber(item.id, activeCourseId)}
      isActive={item.id === lesson.id}
      gateStatus={gateSnapshot.byLessonId[item.id]}
      staleTaskIds={staleTaskIds}
      isModified={Boolean(modifiedLessonIds?.has(item.id))}
      lessonErrors={errorCountsByLesson[item.id]}
      onSelectLessonFromList={onSelectLessonFromList}
      onPrefetchLesson={onPrefetchLesson}
    />
  );

  return (
    <div className="space-y-5">
      {/* Course Overview Card */}
      <section
        aria-labelledby="course-overview-heading"
        className="p-3.5 rounded-md bg-surface-elevated border border-subtle space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className={`text-[11px] font-mono ${isIeeeStandalone ? 'text-sky-300' : 'text-[var(--course-accent)]'}`}>
            {isIeeeStandalone
              ? 'Standalone Course · IEEE Std 754-2019 Clause 3 (§3.1–§3.7)'
              : '3-Track Curriculum · Rust Reference Ch. 8 & 10 + IEEE Std 754-2019'}
          </span>
          <div className="flex items-center gap-2">
            {onOpenWhatsNew && !isIeeeStandalone && (
              <button
                type="button"
                onClick={onOpenWhatsNew}
                title={`View upgrades in ${CURRICULUM_VERSION_LABEL}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono text-[var(--course-accent)] bg-[var(--course-accent)]/10 hover:bg-[var(--course-accent)]/20 border border-[var(--course-accent)]/30 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
              >
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                <span>What&apos;s new in v4</span>
              </button>
            )}
            <span className="text-[11px] font-mono tabular-nums text-ink-muted">
              {courseProgressPct}%
            </span>
          </div>
        </div>

        <div>
          <h1 id="course-overview-heading" className="text-base font-semibold text-ink-primary tracking-tight">
            {isIeeeStandalone
              ? 'IEEE Std 754-2019 Floating-Point Standard'
              : 'Rust Types, Operators, Bit Representation & IEEE 754 Floats'}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            {isIeeeStandalone
              ? 'Unlocked from Topic 1 with zero Rust prerequisites. Verify floating-point representations, bit layouts, subnormals, NaN payloads, and decimal rounding in rustc.'
              : "Sequential Mastery Gates: pass each topic's rustc steps, deep mastery checks, and cumulative 1–K synthesis to unlock the next topic."}
          </p>
        </div>

        <div className="space-y-1.5 pt-0.5">
          <div
            role="progressbar"
            aria-valuenow={courseProgressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Course topic completion"
            className="h-1.5 w-full rounded-full bg-surface-canvas border border-subtle overflow-hidden"
          >
            <div
              className={`h-full transition-all duration-300 ${
                courseProgressPct === 100 ? 'bg-emerald-500' : 'bg-[var(--course-accent)]'
              }`}
              style={{ width: `${courseProgressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-x-3 gap-y-1 flex-wrap text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
            <span>
              {completedLessons.length}/{lessons.length} verified ·{' '}
              {gateSnapshot.unlockedLessonIds.length}/{lessons.length} unlocked
              {staleLessonCount > 0 && (
                <span className="text-amber-300">
                  {' '}
                  · {staleLessonCount}{' '}
                  {staleLessonCount === 1 ? 'topic needs' : 'topics need'} re-verify
                </span>
              )}
            </span>
            <span>
              {completedPracticeTasks}/{totalPracticeTasks} practice steps
            </span>
          </div>
        </div>

        {/* 3-Track Filter Bar */}
        {trackSections.length > 1 && (
          <div
            role="group"
            aria-label="Filter topics by curriculum track"
            className="pt-2 border-t border-subtle flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => setTrackFilter('all')}
              aria-pressed={trackFilter === 'all'}
              className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors ${
                trackFilter === 'all'
                  ? 'bg-[var(--course-accent)] text-white font-semibold'
                  : 'bg-surface-panel text-ink-muted hover:text-ink-primary border border-subtle'
              }`}
            >
              All Tracks ({lessons.length})
            </button>
            {trackSections.map((section) => {
              const doneInTrack = section.lessons.filter((l) =>
                completedLessons.includes(l.id)
              ).length;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setTrackFilter(section.id)}
                  aria-pressed={trackFilter === section.id}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors ${
                    trackFilter === section.id
                      ? 'bg-[var(--course-accent)] text-white font-semibold'
                      : 'bg-surface-panel text-ink-muted hover:text-ink-primary border border-subtle'
                  }`}
                >
                  {section.shortTitle} ({doneInTrack}/{section.lessons.length})
                </button>
              );
            })}
          </div>
        )}
      </section>

      {activeCourse.crossCourseBridge && (
        <CrossCourseBridgeBanner bridge={activeCourse.crossCourseBridge} onSwitchCourse={selectCourse} />
      )}

      {/* Track Sections & Lesson Grids */}
      <div className="space-y-6">
        {visibleSections.map((section) => {
          const doneInTrack = section.lessons.filter((l) =>
            completedLessons.includes(l.id)
          ).length;
          const stepsInTrack = section.lessons.reduce((s, l) => s + l.miniTasks.length, 0);
          const doneStepsInTrack = section.lessons.reduce(
            (s, l) => s + l.miniTasks.filter((t) => completedTaskIds.includes(t.id)).length,
            0
          );

          return (
            <section
              key={section.id}
              data-testid={`track-section-${section.id}`}
              aria-label={section.title}
              className="space-y-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-subtle pb-2">
                <div>
                  <div className={`text-[11px] font-mono ${section.accentTextClass}`}>
                    {section.badge}
                  </div>
                  <h2 className="text-sm font-semibold text-ink-primary">{section.title}</h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">{section.subtitle}</p>
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                  {doneInTrack}/{section.lessons.length} topics · {doneStepsInTrack}/{stepsInTrack}{' '}
                  steps
                </div>
              </div>

              <nav
                aria-label={`${section.title} topic list`}
                className="grid grid-cols-1 @2xl:grid-cols-2 gap-3"
              >
                {section.lessons.map(renderLessonCard)}
              </nav>
            </section>
          );
        })}
      </div>

      {nextIncompleteLesson && nextIncompleteLesson.id !== lesson.id ? (
        <div className="pt-2 border-t border-subtle">
          <button
            type="button"
            onClick={() => onSelectLessonFromList(nextIncompleteLesson.id)}
            onPointerEnter={() => onPrefetchLesson?.(nextIncompleteLesson.id)}
            onFocus={() => onPrefetchLesson?.(nextIncompleteLesson.id)}
            className="w-full px-3.5 py-2.5 text-xs font-semibold text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-md transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            <span>
              Resume Topic {getCourseDisplayLessonNumber(nextIncompleteLesson.id, activeCourseId)}:{' '}
              {nextIncompleteLesson.shortLabel}
            </span>
            <ArrowRight className="w-4 h-4 text-[var(--course-accent)] shrink-0" aria-hidden="true" />
          </button>
        </div>
      ) : completedLessons.length === lessons.length && staleTaskIds.length === 0 ? (
        <div className="pt-2 border-t border-subtle">
          <button
            type="button"
            onClick={onOpenMastery}
            className="w-full px-3.5 py-2.5 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 rounded-md transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            <span>All {lessons.length} topics complete — Open Mastery &amp; Sprints</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
});
