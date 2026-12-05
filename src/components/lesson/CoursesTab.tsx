import { memo, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react';
import { useCourseHubState } from '../../context/courseHubContext';
import { CURRICULUM_TRACK_ORDER, getLessonTrack, TRACK_META } from '../../data/lessonRegistry';
import { CURRICULUM_VERSION_LABEL } from '../../data/curriculumManifest';
import { getCourseDisplayLessonNumber } from '../../hooks/progress/courseLessonScope';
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

function formatLessonIndex(id: number): string {
  return id < 10 ? `0${id}.` : `${id}.`;
}

function getTrackAccentTextClass(track: CurriculumTrackId): string {
  if (track === 'ieee-754') return 'text-sky-300';
  if (track === 'expressions-bits') return 'text-amber-300';
  return 'text-[#E05A2B]';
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

  const renderLessonCard = (item: LessonSpec) => {
    const displayNum = getCourseDisplayLessonNumber(item.id, activeCourseId);
    const isActive = item.id === lesson.id;
    const gateStatus = gateSnapshot.byLessonId[item.id];
    const isUnlocked = gateStatus ? gateStatus.isUnlocked : displayNum === 1;
    const staleStepsInLesson = item.miniTasks.filter((t) => staleTaskIds.includes(t.id));
    const needsReverify = isUnlocked && staleStepsInLesson.length > 0;
    const isDone = isUnlocked && !needsReverify && Boolean(gateStatus?.gatePassed);
    const doneSteps = gateStatus?.verifiedTaskCount ?? 0;
    const isModified = Boolean(modifiedLessonIds?.has(item.id));
    const topErrorEntry = Object.entries(errorCountsByLesson[item.id] ?? {})
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])[0];

    if (!isUnlocked) {
      return (
        <div
          key={item.id}
          data-testid={`course-card-${item.id}`}
          data-locked="true"
          data-reverify="false"
          className="rounded-md border border-[#23262F] bg-[#14161B] opacity-75"
        >
          <button
            type="button"
            disabled
            aria-label={`Lesson ${displayNum}: ${item.title} (Locked). ${gateStatus?.unlockRequirementSummary ?? 'Complete previous lesson Mastery Gate to unlock.'}`}
            className="w-full text-left p-3.5 cursor-not-allowed"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono mb-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[#6B7280] tabular-nums">{formatLessonIndex(displayNum)}</span>
                <span className="text-[#6B7280] truncate">
                  {item.sections[0]?.startsWith('§')
                    ? `Ref ${item.sections.join(', ')}`
                    : item.sections.join(', ')}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#8B92A0] shrink-0">
                <Lock className="w-3 h-3 text-amber-400/80 shrink-0" aria-hidden="true" />
                <span>Locked</span>
              </span>
            </div>

            <div className="text-[14px] font-semibold text-[#9CA3AF] leading-snug">
              {item.title}
            </div>

            <p className="mt-1.5 text-xs leading-relaxed text-[#7C8393] line-clamp-2">
              {item.summary}
            </p>

            <div className="mt-2.5 pt-2 border-t border-[#1F222A] flex items-center justify-between gap-2 text-[11px] font-mono text-amber-300/85">
              <span className="truncate">
                {gateStatus?.unlockRequirementSummary ?? 'Complete prior Mastery Gate to unlock'}
              </span>
            </div>
          </button>
        </div>
      );
    }

    return (
      <div
        key={item.id}
        data-testid={`course-card-${item.id}`}
        data-locked="false"
        data-reverify={needsReverify ? 'true' : 'false'}
        className={`rounded-md border transition-colors ${
          isActive
            ? 'bg-[#20242D] border-[#E05A2B]/65'
            : needsReverify
              ? 'bg-[#1D1915] border-amber-500/45 hover:bg-[#231E18] hover:border-amber-400/60'
              : isDone
                ? 'bg-[#171E1B] border-emerald-500/35 hover:border-emerald-400/55'
                : 'bg-[#1A1C22] border-[#292D36] hover:bg-[#1E2129] hover:border-[#3A404F]'
        }`}
      >
        <button
          type="button"
          aria-current={isActive ? 'page' : undefined}
          onClick={() => onSelectLessonFromList(item.id)}
          onPointerEnter={() => onPrefetchLesson?.(item.id)}
          onFocus={() => onPrefetchLesson?.(item.id)}
          className="w-full min-w-0 text-left p-3.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded-md"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono mb-1">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="text-[#E05A2B] tabular-nums">{formatLessonIndex(displayNum)}</span>
              <span className="text-[#8B92A0] truncate">
                {item.sections[0]?.startsWith('§')
                  ? `Ref ${item.sections.join(', ')}`
                  : item.sections.join(', ')}
              </span>
              {needsReverify && (
                <span className="text-amber-300 font-semibold">
                  <span aria-hidden="true" className="text-[#525866] mr-2">·</span>Re-verify
                </span>
              )}
              {isActive && (
                <span className="text-[#F3A683]">
                  <span aria-hidden="true" className="text-[#525866] mr-2">·</span>Current
                </span>
              )}
              {isModified && (
                <span className="text-sky-300/90">
                  <span aria-hidden="true" className="text-[#525866] mr-2">·</span>Edited
                </span>
              )}
            </div>

            {needsReverify ? (
              <RotateCcw className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            ) : isDone ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-[#E05A2B]/80 shrink-0" aria-hidden="true" />
            )}
          </div>

          <div className="text-[14px] font-semibold text-[#F3F4F6] leading-snug">
            {item.title}
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-[#9CA3AF] line-clamp-2">
            {item.summary}
          </p>

          <div className="mt-2.5 pt-2 border-t border-[#252933] flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={
                  needsReverify
                    ? 'text-amber-300'
                    : isDone
                      ? 'text-emerald-400'
                      : doneSteps === item.miniTasks.length
                        ? 'text-sky-300'
                        : 'text-[#8B92A0]'
                }
              >
                {doneSteps}/{item.miniTasks.length} steps
                {isDone
                  ? ' · Gate passed'
                  : doneSteps === item.miniTasks.length
                    ? ' · Gate pending'
                    : ''}
              </span>
              {topErrorEntry && (
                <span className="text-[#F3A683] truncate">
                  · {topErrorEntry[0]} ×{topErrorEntry[1]}
                </span>
              )}
            </div>
            <span className="text-[#C4C9D4] flex items-center gap-1 shrink-0">
              <span>
                {needsReverify
                  ? 'Re-verify'
                  : isActive
                    ? 'Open lesson'
                    : isDone
                      ? 'Review'
                      : 'Continue'}
              </span>
              <ArrowRight className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
            </span>
          </div>
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Course Overview Card */}
      <section
        aria-labelledby="course-overview-heading"
        className="p-3.5 rounded-md bg-[#1B1E25] border border-[#2A2E38] space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className={`text-[11px] font-mono ${isIeeeStandalone ? 'text-sky-300' : 'text-[#E05A2B]'}`}>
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
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono text-[#F38C63] bg-[#E05A2B]/10 hover:bg-[#E05A2B]/20 border border-[#E05A2B]/30 transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
              >
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                <span>What&apos;s new in v4</span>
              </button>
            )}
            <span className="text-[11px] font-mono tabular-nums text-[#9CA3AF]">
              {courseProgressPct}%
            </span>
          </div>
        </div>

        <div>
          <h1 id="course-overview-heading" className="text-base font-semibold text-[#F5F7FA] tracking-tight">
            {isIeeeStandalone
              ? 'IEEE Std 754-2019 Floating-Point Standard'
              : 'Rust Types, Operators, Bit Representation & IEEE 754 Floats'}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
            {isIeeeStandalone
              ? 'Unlocked from Lesson 1 with zero Rust prerequisites. Verify floating-point representations, bit layouts, subnormals, NaN payloads, and decimal rounding in rustc.'
              : "Sequential Mastery Gates: pass each lesson's rustc steps, deep mastery checks, and cumulative 1–K synthesis to unlock the next lesson."}
          </p>
        </div>

        <div className="space-y-1.5 pt-0.5">
          <div
            role="progressbar"
            aria-valuenow={courseProgressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Course lesson completion"
            className="h-1.5 w-full rounded-full bg-[#111214] border border-[#24272E] overflow-hidden"
          >
            <div
              className={`h-full transition-all duration-300 ${
                courseProgressPct === 100 ? 'bg-emerald-500' : 'bg-[#E05A2B]'
              }`}
              style={{ width: `${courseProgressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-x-3 gap-y-1 flex-wrap text-[11px] font-mono tabular-nums text-[#8B92A0]">
            <span>
              {completedLessons.length}/{lessons.length} verified ·{' '}
              {gateSnapshot.unlockedLessonIds.length}/{lessons.length} unlocked
              {staleLessonCount > 0 && (
                <span className="text-amber-300">
                  {' '}
                  · {staleLessonCount}{' '}
                  {staleLessonCount === 1 ? 'lesson needs' : 'lessons need'} re-verify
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
            aria-label="Filter lessons by curriculum track"
            className="pt-2 border-t border-[#252933] flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => setTrackFilter('all')}
              aria-pressed={trackFilter === 'all'}
              className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors ${
                trackFilter === 'all'
                  ? 'bg-[#E05A2B] text-white font-semibold'
                  : 'bg-[#14161B] text-[#9CA3AF] hover:text-[#F3F4F6] border border-[#2A2E38]'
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
                      ? 'bg-[#E05A2B] text-white font-semibold'
                      : 'bg-[#14161B] text-[#9CA3AF] hover:text-[#F3F4F6] border border-[#2A2E38]'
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
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#252933] pb-2">
                <div>
                  <div className={`text-[11px] font-mono ${section.accentTextClass}`}>
                    {section.badge}
                  </div>
                  <h2 className="text-sm font-semibold text-[#F3F4F6]">{section.title}</h2>
                  <p className="text-xs text-[#8B92A0] mt-0.5">{section.subtitle}</p>
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[#8B92A0] shrink-0">
                  {doneInTrack}/{section.lessons.length} lessons · {doneStepsInTrack}/{stepsInTrack}{' '}
                  steps
                </div>
              </div>

              <nav
                aria-label={`${section.title} lesson list`}
                className="grid grid-cols-1 @2xl:grid-cols-2 gap-3"
              >
                {section.lessons.map(renderLessonCard)}
              </nav>
            </section>
          );
        })}
      </div>

      {nextIncompleteLesson && nextIncompleteLesson.id !== lesson.id ? (
        <div className="pt-2 border-t border-[#24272E]">
          <button
            type="button"
            onClick={() => onSelectLessonFromList(nextIncompleteLesson.id)}
            onPointerEnter={() => onPrefetchLesson?.(nextIncompleteLesson.id)}
            onFocus={() => onPrefetchLesson?.(nextIncompleteLesson.id)}
            className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#F3F4F6] bg-[#20242D] hover:bg-[#2A2F3B] border border-[#323745] rounded-md transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <span>
              Resume Lesson {getCourseDisplayLessonNumber(nextIncompleteLesson.id, activeCourseId)}:{' '}
              {nextIncompleteLesson.shortLabel}
            </span>
            <ArrowRight className="w-4 h-4 text-[#E05A2B] shrink-0" aria-hidden="true" />
          </button>
        </div>
      ) : completedLessons.length === lessons.length && staleTaskIds.length === 0 ? (
        <div className="pt-2 border-t border-[#24272E]">
          <button
            type="button"
            onClick={onOpenMastery}
            className="w-full px-3.5 py-2.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-md transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
          >
            <span>All {lessons.length} lessons complete — Open Mastery &amp; Sprints</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
});
