import { memo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useCourseHubState } from '../../context/courseHubContext';
import { getMicroSkillsForLesson } from '../../data/microSkillGraph';
import {
  formatCourseDisplayKcCode,
  getCourseDisplayLessonNumber,
} from '../../hooks/progress/courseLessonScope';
import { normalizeCourseScopedLessonCopy } from '../../utils/guideCalmCopy';
import type {
  LessonMasteryGateStatus,
  LessonSpec,
  MasteryGateCriterion,
  MiniTask,
} from '../../types/workbench';

interface LessonMasteryGateCardProps {
  lesson: LessonSpec;
  gateStatus: LessonMasteryGateStatus;
  nextLessonLabel: string | null;
  onLoadTaskClick: (task: MiniTask) => void;
  onStartLessonMasteryPredict: (lessonId: number, microSkillId?: string) => void;
  onStartLessonMasteryDrill: (lessonId: number, microSkillId?: string) => void;
  onStartSynthesisSprint: (upToLessonId: number) => void;
  onStartSynthesisDrill: (upToLessonId: number) => void;
  onReviewMissedQueue: () => void;
  onNextLesson: () => void;
}

interface StageSectionProps {
  stepTag: string;
  title: string;
  passed: boolean;
  criteria: MasteryGateCriterion[];
  onTriggerCriterion: (criterion: MasteryGateCriterion) => void;
}

const StageSection = memo(function StageSection({
  stepTag,
  title,
  passed,
  criteria,
  onTriggerCriterion,
}: StageSectionProps) {
  return (
    <div className="pt-3.5 border-t border-[var(--border-subtle)] space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 text-xs">
          <span className="font-mono text-[var(--text-muted)] shrink-0">{stepTag}</span>
          <span className="font-semibold text-[var(--text-primary)] truncate">{title}</span>
        </div>
        <span
          className={`text-xs font-medium shrink-0 flex items-center gap-1 ${
            passed ? 'text-emerald-400' : 'text-[var(--text-muted)]'
          }`}
        >
          {passed ? (
            <>
              <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Passed</span>
            </>
          ) : (
            <span>Required</span>
          )}
        </span>
      </div>

      <ul className="divide-y divide-[var(--border-subtle)]">
        {criteria.map((criterion) => (
          <li
            key={criterion.id}
            data-testid={`gate-criterion-${criterion.id}`}
            data-passed={criterion.passed ? 'true' : 'false'}
            className="py-2.5 flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {criterion.passed ? (
                <CheckCircle2
                  className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  className="w-3.5 h-3.5 text-white/25 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <div
                  className={`text-xs font-medium leading-snug ${
                    criterion.passed ? 'text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                  }`}
                >
                  {criterion.label}
                </div>
                {!criterion.passed && (
                  <p className="text-xs leading-snug text-[var(--text-muted)] mt-0.5">
                    {criterion.detail}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`text-xs font-mono tabular-nums whitespace-nowrap ${
                  criterion.passed ? 'text-emerald-400' : 'text-[var(--text-muted)]'
                }`}
              >
                {criterion.currentText}
              </span>
              {!criterion.passed && criterion.actionKind && criterion.actionLabel && (
                <button
                  type="button"
                  onClick={() => onTriggerCriterion(criterion)}
                  className="min-h-8 px-2.5 py-1 text-xs font-medium rounded-md text-[var(--text-primary)] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-[var(--border-subtle)] transition-colors whitespace-nowrap shrink-0"
                >
                  {criterion.actionLabel}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
});

export const LessonMasteryGateCard = memo(function LessonMasteryGateCard({
  lesson,
  gateStatus,
  nextLessonLabel,
  onLoadTaskClick,
  onStartLessonMasteryPredict,
  onStartLessonMasteryDrill,
  onStartSynthesisSprint,
  onStartSynthesisDrill,
  onReviewMissedQueue,
  onNextLesson,
}: LessonMasteryGateCardProps) {
  const { activeCourseId, activeCourse } = useCourseHubState();
  const [isExpanded, setIsExpanded] = useState(false);
  const displayNum = getCourseDisplayLessonNumber(lesson.id, activeCourseId);

  const allCriteria = [
    ...gateStatus.guidedCriteria,
    ...gateStatus.lessonMasteryCriteria,
    ...gateStatus.synthesisCriteria,
  ];
  const passedCount = allCriteria.filter((c) => c.passed).length;
  const totalCount = allCriteria.length;
  const remainingCount = totalCount - passedCount;
  const progressPct = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;
  const nextPendingCriterion = allCriteria.find((c) => !c.passed) ?? null;
  const microSkills = getMicroSkillsForLesson(lesson.id);

  const handleTriggerCriterion = (criterion: MasteryGateCriterion) => {
    switch (criterion.actionKind) {
      case 'load-task': {
        const task = criterion.taskId
          ? lesson.miniTasks.find((t) => t.id === criterion.taskId)
          : lesson.miniTasks[0];
        if (task) onLoadTaskClick(task);
        break;
      }
      case 'lesson-predict':
        onStartLessonMasteryPredict(lesson.id, criterion.microSkillId);
        break;
      case 'lesson-drill':
        onStartLessonMasteryDrill(lesson.id, criterion.microSkillId);
        break;
      case 'synthesis-sprint':
        onStartSynthesisSprint(lesson.id);
        break;
      case 'synthesis-drill':
        onStartSynthesisDrill(lesson.id);
        break;
      case 'review-missed':
        onReviewMissedQueue();
        break;
      default:
        break;
    }
  };

  return (
    <section
      data-testid="lesson-mastery-gate"
      data-gate-passed={gateStatus.gatePassed ? 'true' : 'false'}
      aria-labelledby="mastery-gate-heading"
      className="pt-2 space-y-4"
    >
      {/* Clean Header + Hairline Progress Bar */}
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="mastery-gate-heading"
              className="flex items-center gap-1.5 text-[15px] font-semibold"
              style={{ color: gateStatus.gatePassed ? 'var(--tone-ok)' : activeCourse.accentColor }}
            >
              {gateStatus.gatePassed ? (
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {gateStatus.gatePassed
                  ? `Topic ${displayNum} Mastery Gate Verified`
                  : nextLessonLabel
                    ? `Mastery Gate · Unlocks Topic ${displayNum + 1}`
                    : 'Capstone Mastery Gate'}
              </span>
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
              {gateStatus.gatePassed
                ? nextLessonLabel
                  ? `You proved mastery of Topic ${displayNum}. Topic ${displayNum + 1} is now unlocked.`
                  : 'All mastery and synthesis checks verified.'
                : `Complete the verified steps and mastery checks below to unlock Topic ${displayNum + 1}.`}
            </p>
          </div>

          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0">
            {passedCount}/{totalCount} checks
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Topic ${displayNum} Mastery Gate progress`}
          className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden"
        >
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${progressPct}%`,
              backgroundColor: gateStatus.gatePassed ? 'var(--tone-ok)' : activeCourse.accentColor,
            }}
          />
        </div>
      </div>

      {/* Compact Next-Check Action & Expand Toggle */}
      <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
        <button
          type="button"
          data-testid="mastery-gate-details-toggle"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((v) => !v)}
          className="min-h-8 text-xs font-medium text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1.5 transition-colors"
        >
          {isExpanded ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>
            {isExpanded
              ? 'Hide gate checklist'
              : `Inspect ${totalCount} gate checks & ${microSkills.length} sub-skills`}
          </span>
        </button>

        {!isExpanded && nextPendingCriterion?.actionKind && nextPendingCriterion.actionLabel && (
          <button
            type="button"
            onClick={() => handleTriggerCriterion(nextPendingCriterion)}
            className="min-h-8 px-2.5 py-1 text-xs font-medium rounded-md text-[var(--text-primary)] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-[var(--border-subtle)] transition-colors whitespace-nowrap"
          >
            {nextPendingCriterion.actionLabel}
          </button>
        )}
      </div>

      <div className="space-y-4" hidden={!isExpanded}>
        {/* Compact Hairline Sub-Skills List */}
        {microSkills.length > 0 && (
          <div
            data-testid="lesson-atomic-micro-skills"
            className="pt-3 border-t border-[var(--border-subtle)] space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span className="font-medium text-[var(--text-secondary)]">
                Sub-Skills · Topic {displayNum}
              </span>
              <span className="text-xs">Click to drill</span>
            </div>
            <ul className="divide-y divide-[var(--border-subtle)]">
              {microSkills.map((kc) => {
                const verifiedSet = new Set(gateStatus.verifiedMicroSkillIds ?? []);
                const fullyVerified = verifiedSet.has(kc.id);
                const kcDisplayCode = formatCourseDisplayKcCode(kc.code, activeCourseId);
                return (
                  <li
                    key={kc.id}
                    data-testid={`micro-skill-row-${kc.id}`}
                    data-verified={fullyVerified ? 'true' : 'false'}
                    className="py-2 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex items-center gap-2.5">
                      {fullyVerified ? (
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-white/25 shrink-0" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                          <span
                            className="font-mono"
                            style={{ color: activeCourse.accentColor }}
                          >
                            {kcDisplayCode}
                          </span>{' '}
                          · {kc.shortLabel}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] truncate">{kc.specRef}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`drill-micro-skill-${kc.id}`}
                      onClick={() => onStartLessonMasteryDrill(lesson.id, kc.id)}
                      className="min-h-8 px-2.5 py-1 text-xs font-medium rounded-md text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.07] transition-colors shrink-0 whitespace-nowrap"
                    >
                      Drill {kcDisplayCode}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Stages */}
        <StageSection
          stepTag="Stage 1"
          title="Guided Verification"
          passed={gateStatus.guidedTasksPassed}
          criteria={gateStatus.guidedCriteria}
          onTriggerCriterion={handleTriggerCriterion}
        />

        <StageSection
          stepTag="Stage 2"
          title={`Topic ${displayNum} Deep Mastery`}
          passed={gateStatus.lessonMasteryPassed}
          criteria={gateStatus.lessonMasteryCriteria}
          onTriggerCriterion={handleTriggerCriterion}
        />

        {gateStatus.requiresSynthesis && (
          <StageSection
            stepTag="Stage 3"
            title={`Combined Topics 1–${displayNum} Synthesis`}
            passed={gateStatus.synthesisPassed}
            criteria={gateStatus.synthesisCriteria}
            onTriggerCriterion={handleTriggerCriterion}
          />
        )}
      </div>

      {/* Next Lesson Unlock Footer */}
      {nextLessonLabel && (() => {
        const displayNextLessonLabel = normalizeCourseScopedLessonCopy(
          nextLessonLabel,
          activeCourseId
        );
        return (
          <div className="pt-2">
            {gateStatus.gatePassed ? (
              <button
                type="button"
                data-testid="next-lesson-cta"
                onClick={onNextLesson}
                style={{ backgroundColor: activeCourse.accentColor }}
                className="tactile-primary w-full px-4 py-2.5 text-xs font-semibold text-white rounded-md transition-all hover:brightness-110 flex items-center justify-between gap-2"
              >
                <span>Continue to {displayNextLessonLabel}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                data-testid="next-lesson-locked-cta"
                onClick={() => setIsExpanded((v) => !v)}
                aria-expanded={isExpanded}
                aria-label={`Locked: ${displayNextLessonLabel}. Click to inspect ${remainingCount} remaining mastery gate checks.`}
                className="w-full px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.03] hover:bg-white/[0.06] border border-[var(--border-subtle)] rounded-md flex items-center justify-between gap-2 transition-colors"
              >
                <span className="flex items-center gap-2 min-w-0 truncate">
                  <Lock className="w-3.5 h-3.5 text-amber-400/80 shrink-0" aria-hidden="true" />
                  <span className="truncate">Locked · {displayNextLessonLabel}</span>
                </span>
                <span className="font-mono tabular-nums text-xs text-amber-300/90 whitespace-nowrap shrink-0">
                  {remainingCount} {remainingCount === 1 ? 'check' : 'checks'} left · Inspect
                </span>
              </button>
            )}
          </div>
        );
      })()}
    </section>
  );
});
