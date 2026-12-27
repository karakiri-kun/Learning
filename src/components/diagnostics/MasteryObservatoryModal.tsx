import { memo, useEffect, useMemo, useState } from 'react';
import { Activity, Brain, Clock, Flame, ShieldAlert, Sparkles, Target, TrendingDown, TrendingUp } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseSummaryCatalog';
import type { CourseId, MathCourseId, MathCourseProgress } from '../../types/course';
import {
  buildMasteryObservatorySnapshot,
  type ActivityHeatmapDay,
  type CourseReadinessMetric,
  type MasteryObservatorySnapshot,
} from '../../utils/diagnostics/masteryAnalyticsEngine';
import { openUtilityOverlay } from '../../utils/ui/utilityOverlayBus';
import { Button } from '../ui/Button';
import { OverlayShell } from '../ui/OverlayShell';

export interface MasteryObservatoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  completedLessons?: readonly number[];
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
  enrolledCourseIds?: readonly CourseId[];
  onOpenCourse?: (courseId: CourseId) => void;
  snapshotOverride?: MasteryObservatorySnapshot;
}

const HEATMAP_OPACITY: Readonly<Record<0 | 1 | 2 | 3 | 4, number>> = { 0: 0.08, 1: 0.3, 2: 0.54, 3: 0.78, 4: 1 };
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;
const STATUS_META: Readonly<Record<CourseReadinessMetric['status'], { label: string; toneVar: string; badgeCls: string }>> = {
  ready: { label: 'Exam Ready', toneVar: 'var(--tone-ok)', badgeCls: 'bg-tone-ok/15 text-tone-ok border-tone-ok/30' },
  building: { label: 'Building', toneVar: 'var(--tone-info)', badgeCls: 'bg-tone-info/15 text-tone-info border-tone-info/30' },
  'needs-focus': { label: 'Needs Focus', toneVar: 'var(--tone-warn)', badgeCls: 'bg-tone-warn/15 text-tone-warn border-tone-warn/30' },
  'not-started': { label: 'Not Started', toneVar: 'var(--text-muted)', badgeCls: 'bg-surface-elevated text-ink-muted border-subtle' },
};

export const MasteryObservatoryModal = memo(function MasteryObservatoryModal({
  isOpen,
  onClose,
  completedLessons,
  mathProgressByCourse,
  enrolledCourseIds,
  onOpenCourse,
  snapshotOverride,
}: MasteryObservatoryModalProps) {
  const [hoveredDay, setHoveredDay] = useState<ActivityHeatmapDay | null>(null);
  const [showAllCourses, setShowAllCourses] = useState(false);

  const canScopeEnrolled = Boolean(
    enrolledCourseIds !== undefined && enrolledCourseIds.length < COURSE_CATALOG.length && !snapshotOverride
  );
  const scopedToEnrolled = canScopeEnrolled && !showAllCourses;
  const isEmptyEnrolled = Boolean(
    enrolledCourseIds !== undefined && enrolledCourseIds.length === 0 && !showAllCourses && !snapshotOverride
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const snapshot = useMemo(() => {
    if (!isOpen) return null;
    return (
      snapshotOverride ??
      buildMasteryObservatorySnapshot({
        completedLessons,
        mathProgressByCourse,
        enrolledCourseIds: scopedToEnrolled ? enrolledCourseIds : undefined,
      })
    );
  }, [completedLessons, enrolledCourseIds, isOpen, mathProgressByCourse, scopedToEnrolled, snapshotOverride]);

  if (!isOpen || !snapshot) return null;

  const peakBucket = snapshot.circadianBuckets.find((b) => b.isPeak) ?? null;
  const hasCircadianData = snapshot.circadianBuckets.some((b) => b.attempts > 0);
  const firstWeekday = snapshot.activityHeatmap30d[0]?.weekday ?? 0;
  const heatmapCells = snapshot.activityHeatmap30d.map((day, idx) => ({
    day,
    col: Math.floor((firstWeekday + idx) / 7),
    row: (firstWeekday + idx) % 7,
  }));
  const totalCols = Math.max(5, Math.ceil((firstWeekday + snapshot.activityHeatmap30d.length) / 7));
  const cellSize = 16;
  const cellGap = 4;
  const heatmapWidth = 22 + totalCols * (cellSize + cellGap);
  const heatmapHeight = 7 * (cellSize + cellGap) + 4;

  const kpis = [
    { label: 'Active Readiness', value: `${snapshot.overallReadinessPct}%`, sub: 'Mean across started courses', Icon: Target, cls: 'text-tone-ok' },
    { label: '30d Consistency', value: `${snapshot.totalActiveDays30d} / 30d`, sub: `Streak: ${snapshot.currentStreakDays}d · ${snapshot.totalEvents30d} events`, Icon: Flame, cls: 'text-tone-warn' },
    { label: 'FSRS Recall', value: snapshot.fsrsOverallRetrievabilityPct !== null ? `${snapshot.fsrsOverallRetrievabilityPct}%` : '—', sub: `${snapshot.fsrsTotalTrackedCards} tracked memory cards`, Icon: Brain, cls: 'text-tone-info' },
    { label: 'Focused Time', value: `${snapshot.focusedMinutes30d}m`, sub: `${snapshot.completedBlocks30d} planner blocks completed`, Icon: Clock, cls: 'text-tone-info' },
  ];

  return (
    <div
      data-testid="mastery-observatory-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Longitudinal Mastery & Peak-Performance Observatory"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <OverlayShell
        title="Longitudinal Mastery & Peak-Performance Observatory"
        icon={<Activity className="w-4 h-4 text-tone-ok" aria-hidden="true" />}
        headerExtra={
          <span className="hidden sm:inline-flex items-center text-[11px] font-mono px-2 py-0.5 rounded-full bg-surface-elevated border border-subtle text-ink-muted">
            30-Day Local Telemetry
          </span>
        }
        onClose={onClose}
        closeAriaLabel="Close Mastery Observatory"
        className="w-full max-w-5xl max-h-[90vh]"
      >
        <div className="overflow-y-auto p-4 sm:p-5 space-y-5 bg-surface-canvas/60">
          {isEmptyEnrolled ? (
            <div
              data-testid="observatory-empty-enrolled-state"
              className="flex flex-col items-center justify-center py-12 px-4 text-center"
            >
              <div className="max-w-md rounded-2xl border border-subtle bg-surface-panel p-6 space-y-4 shadow-lg">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-tone-ok/30 bg-tone-ok/10">
                  <Activity className="w-5 h-5 text-tone-ok" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-ink-primary">No courses in My Courses yet</h2>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    Enroll in at least one course to track readiness, FSRS recall, and focus trends — or preview the full catalog.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <Button
                    variant="primary"
                    data-testid="observatory-open-manage-courses-btn"
                    onClick={() => openUtilityOverlay('manage-courses')}
                  >
                    Manage Courses
                  </Button>
                  <Button
                    variant="secondary"
                    data-testid="observatory-preview-all-btn"
                    onClick={() => setShowAllCourses(true)}
                  >
                    Preview All 8 Courses
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Top KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {kpis.map(({ label, value, sub, Icon, cls }) => (
              <div key={label} className="rounded-xl bg-surface-panel border border-subtle p-3 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                  <span>{label}</span>
                  <Icon className={`w-3.5 h-3.5 ${cls}`} aria-hidden="true" />
                </div>
                <div className="text-2xl font-semibold text-ink-primary tabular-nums">{value}</div>
                <p className="text-[11px] text-ink-muted">{sub}</p>
              </div>
            ))}
          </div>

          {/* Row 2: 30-Day Activity Heatmap + Circadian Peak-Performance Bar Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <section aria-label="30-Day Activity Heatmap" className="lg:col-span-5 rounded-xl bg-surface-panel border border-subtle p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">30-Day Activity Heatmap</h2>
                  <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">FSRS reviews, exams, attempts &amp; focus blocks</p>
                </div>
                <div
                  data-testid="observatory-heatmap-tooltip"
                  className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-surface-elevated border border-subtle text-ink-secondary tabular-nums min-h-[22px]"
                >
                  {hoveredDay ? `${hoveredDay.label}: ${hoveredDay.count} ${hoveredDay.count === 1 ? 'event' : 'events'}` : 'Hover a day'}
                </div>
              </div>

              <div className="flex items-center justify-center py-1 overflow-x-auto">
                <svg
                  data-testid="observatory-heatmap-svg"
                  viewBox={`0 0 ${heatmapWidth} ${heatmapHeight}`}
                  className="w-full max-w-64 h-auto"
                  role="img"
                  aria-label={`30-day study activity heatmap with ${snapshot.totalEvents30d} total events`}
                >
                  {WEEKDAYS.map((wd, row) => (
                    <text key={`${wd}-${row}`} x={6} y={row * (cellSize + cellGap) + 12} fontSize="9" fill="var(--text-muted)" fontFamily="var(--font-mono)" textAnchor="middle">
                      {row % 2 === 1 ? wd : ''}
                    </text>
                  ))}
                  {heatmapCells.map(({ day, col, row }) => {
                    const isHovered = hoveredDay?.dateKey === day.dateKey;
                    return (
                      <rect
                        key={day.dateKey}
                        x={20 + col * (cellSize + cellGap)}
                        y={row * (cellSize + cellGap) + 1}
                        width={cellSize}
                        height={cellSize}
                        rx={3.5}
                        fill={day.intensity === 0 ? 'var(--text-muted)' : 'var(--tone-ok)'}
                        fillOpacity={HEATMAP_OPACITY[day.intensity]}
                        stroke={isHovered ? 'var(--text-primary)' : 'var(--border-subtle)'}
                        strokeWidth={isHovered ? 1.5 : 0.75}
                        className="cursor-pointer transition-opacity"
                        onMouseEnter={() => setHoveredDay(day)}
                        onMouseLeave={() => setHoveredDay(null)}
                        onFocus={() => setHoveredDay(day)}
                        tabIndex={0}
                      >
                        <title>{`${day.dateKey} (${day.label}): ${day.count} activities`}</title>
                      </rect>
                    );
                  })}
                </svg>
              </div>

              <div className="flex items-center justify-between text-[11px] text-ink-muted">
                <span>Less</span>
                <div className="flex items-center gap-1">
                  {([0, 1, 2, 3, 4] as const).map((level) => (
                    <span
                      key={level}
                      className="w-3 h-3 rounded-sm border border-subtle inline-block"
                      style={{ backgroundColor: level === 0 ? 'var(--text-muted)' : 'var(--tone-ok)', opacity: HEATMAP_OPACITY[level] }}
                    />
                  ))}
                </div>
                <span>More</span>
              </div>
            </section>

            <section aria-label="Circadian Peak-Performance Windows" className="lg:col-span-7 rounded-xl bg-surface-panel border border-subtle p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Circadian Peak-Performance Window</h2>
                  <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">Accuracy by time of day across timed exams &amp; problem attempts</p>
                </div>
                {peakBucket && (
                  <span
                    data-testid="observatory-peak-window-badge"
                    className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-full bg-tone-ok/15 text-tone-ok border border-tone-ok/30"
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    Peak: {peakBucket.label} ({peakBucket.avgScorePct}%)
                  </span>
                )}
              </div>

              <div className="w-full overflow-x-auto">
                <svg
                  data-testid="observatory-circadian-svg"
                  viewBox="0 0 420 165"
                  className="w-full h-auto min-w-[300px]"
                  role="img"
                  aria-label="Circadian peak performance accuracy bar chart"
                >
                  {[0, 50, 100].map((tick) => {
                    const y = 122 - (tick / 100) * 96;
                    return (
                      <g key={tick}>
                        <line x1={32} y1={y} x2={406} y2={y} stroke="var(--border-subtle)" strokeDasharray={tick === 0 ? undefined : '3 3'} />
                        <text x={26} y={y + 3} fontSize="9" fill="var(--text-muted)" fontFamily="var(--font-mono)" textAnchor="end">{tick}%</text>
                      </g>
                    );
                  })}
                  {snapshot.circadianBuckets.map((bucket, idx) => {
                    const barW = 62;
                    const x = 52 + idx * 92;
                    const barH = bucket.attempts > 0 ? Math.max(6, ((bucket.avgScorePct ?? 0) / 100) * 96) : 4;
                    const y = 122 - barH;
                    const fill = bucket.isPeak ? 'var(--tone-ok)' : bucket.attempts > 0 ? 'var(--tone-info)' : 'var(--text-muted)';
                    return (
                      <g key={bucket.id}>
                        <rect x={x} y={y} width={barW} height={barH} rx={6} fill={fill} fillOpacity={bucket.attempts > 0 ? (bucket.isPeak ? 0.92 : 0.65) : 0.2}>
                          <title>{`${bucket.label}: ${bucket.avgScorePct !== null ? `${bucket.avgScorePct}%` : 'No data'} (${bucket.attempts} attempts)`}</title>
                        </rect>
                        <text x={x + barW / 2} y={y - 6} fontSize="10" fontWeight={bucket.isPeak ? '700' : '500'} fill={bucket.isPeak ? 'var(--tone-ok)' : 'var(--text-primary)'} fontFamily="var(--font-mono)" textAnchor="middle">
                          {bucket.avgScorePct !== null ? `${bucket.avgScorePct}%` : '—'}
                        </text>
                        <text x={x + barW / 2} y={138} fontSize="9.5" fill="var(--text-secondary)" textAnchor="middle">{bucket.label.split(' ')[0]}</text>
                        <text x={x + barW / 2} y={151} fontSize="8.5" fill="var(--text-muted)" fontFamily="var(--font-mono)" textAnchor="middle">
                          {bucket.attempts} {bucket.attempts === 1 ? 'run' : 'runs'}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
              {!hasCircadianData && (
                <p className="text-xs text-ink-muted text-center">No timed exams or scored attempts logged yet — your peak focus window will emerge automatically.</p>
              )}
            </section>
          </div>

          {/* Row 3: Course Exam-Readiness Forecast Grid */}
          <section aria-label="Course Exam-Readiness Forecast" className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Course Exam-Readiness Forecast ({snapshot.courseReadiness.length} Courses)
                </h2>
                {canScopeEnrolled && enrolledCourseIds && (
                  <button
                    type="button"
                    data-testid="observatory-scope-toggle"
                    onClick={() => setShowAllCourses((prev) => !prev)}
                    className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-subtle bg-surface-elevated text-ink-secondary hover:border-strong hover:text-ink-primary transition-colors"
                  >
                    {scopedToEnrolled ? `Show All ${COURSE_CATALOG.length}` : `My Courses (${enrolledCourseIds.length})`}
                  </button>
                )}
              </div>
              <span className="text-[11px] text-ink-muted">Blends completion (45%), FSRS recall (30%) &amp; exam trend (25%)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {snapshot.courseReadiness.map((course) => {
                const meta = STATUS_META[course.status];
                const clickable = Boolean(onOpenCourse);
                return (
                  <div
                    key={course.courseId}
                    data-testid={`observatory-course-${course.courseId}`}
                    onClick={clickable ? () => onOpenCourse?.(course.courseId) : undefined}
                    role={clickable ? 'button' : undefined}
                    tabIndex={clickable ? 0 : undefined}
                    onKeyDown={clickable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpenCourse?.(course.courseId); } } : undefined}
                    className={`rounded-xl bg-surface-panel border border-subtle p-3 space-y-2.5 ${clickable ? 'hover:bg-surface-elevated hover:border-strong cursor-pointer transition-colors' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-mono text-ink-muted">{course.courseCode}</span>
                      <span className={`text-[11px] font-mono px-1.5 py-0.5 rounded border ${meta.badgeCls}`}>{meta.label}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-ink-primary truncate">{course.shortTitle}</span>
                      <span className="text-base font-semibold font-mono text-ink-primary tabular-nums">{course.readinessPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface-elevated overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${course.readinessPct}%`, backgroundColor: meta.toneVar }} />
                    </div>
                    <div className="grid grid-cols-3 gap-1 text-[11px] font-mono text-ink-muted tabular-nums pt-0.5">
                      <div><span className="block text-ink-muted/75">Done</span><span className="text-ink-secondary">{course.completionPct}%</span></div>
                      <div><span className="block text-ink-muted/75">FSRS</span><span className="text-ink-secondary">{course.fsrsMeanRetrievabilityPct !== null ? `${course.fsrsMeanRetrievabilityPct}%` : '—'}</span></div>
                      <div>
                        <span className="block text-ink-muted/75">Exam</span>
                        <span className="text-ink-secondary inline-flex items-center gap-0.5">
                          {course.recentExamScorePct !== null ? `${course.recentExamScorePct}%` : '—'}
                          {course.examTrendDeltaPct !== null && course.examTrendDeltaPct > 0 && <TrendingUp className="w-2.5 h-2.5 text-tone-ok" aria-hidden="true" />}
                          {course.examTrendDeltaPct !== null && course.examTrendDeltaPct < 0 && <TrendingDown className="w-2.5 h-2.5 text-tone-error" aria-hidden="true" />}
                        </span>
                      </div>
                    </div>
                    <div className="text-[11px] font-mono text-ink-muted border-t border-subtle pt-1.5">
                      {course.estimatedDaysToTarget === 0 ? 'Target 85% readiness reached' : course.estimatedDaysToTarget !== null ? `Est. ~${course.estimatedDaysToTarget}d to 85% target` : 'Start first topic to forecast'}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Row 4: Focus-Drift & Retention Summary Strip */}
          <section
            data-testid="observatory-focus-drift-strip"
            aria-label="Focus-Drift and Retention Summary"
            className="rounded-xl bg-surface-panel border border-subtle p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <ShieldAlert className="w-4 h-4 text-tone-warn shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-ink-primary">Focus-Drift &amp; Retention Summary (30d)</div>
                <p className="text-xs text-ink-secondary mt-0.5">{snapshot.focusDriftSummary.insight}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0 text-[11px] font-mono tabular-nums text-ink-muted">
              <span className="px-2 py-1 rounded-lg bg-surface-elevated border border-subtle">
                Drifts: <strong className="text-ink-primary">{snapshot.focusDriftSummary.totalInterruptions30d}</strong>
              </span>
              <span className="px-2 py-1 rounded-lg bg-surface-elevated border border-subtle">
                Away: <strong className="text-ink-primary">{snapshot.focusDriftSummary.totalAwayMinutes30d}m</strong>
              </span>
              {snapshot.focusDriftSummary.avgSessionAccuracyPct !== null && (
                <span className="px-2 py-1 rounded-lg bg-surface-elevated border border-subtle">
                  Avg Acc: <strong className="text-tone-ok">{snapshot.focusDriftSummary.avgSessionAccuracyPct}%</strong>
                </span>
              )}
            </div>
          </section>
            </>
          )}
        </div>
      </OverlayShell>
    </div>
  );
});

export default MasteryObservatoryModal;
