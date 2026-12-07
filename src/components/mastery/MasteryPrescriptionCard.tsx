import { memo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, ShieldCheck } from 'lucide-react';
import type { MicroSkillNode } from '../../data/microSkillGraph';
import { formatCourseDisplayKcCode } from '../../hooks/progress/courseLessonScope';
import type { CourseId } from '../../types/course';
import type { DrillSkillFocus, LessonMasteryGateStatus } from '../../types/workbench';

interface MasteryPrescriptionCardProps {
  activeCourseId: CourseId;
  displayLessonNumber: number;
  skillLabel: string;
  activeSkillPct: number;
  primarySkill: Exclude<DrillSkillFocus, 'auto'>;
  activeGate: LessonMasteryGateStatus | null;
  stepsDoneCount: number;
  stepsReqCount: number;
  predictDoneCount: number;
  predictReqCount: number;
  drillDoneCount: number;
  drillReqCount: number;
  needsPredictFirst: boolean;
  lessonKcs: readonly MicroSkillNode[];
  onStartPredict: () => void;
  onProveSkillInDrill: (skill: Exclude<DrillSkillFocus, 'auto'>, microSkillId?: string) => void;
  onOpenSynthSprint: () => void;
  onLaunchSynthDrill: () => void;
}

export const MasteryPrescriptionCard = memo(function MasteryPrescriptionCard({
  activeCourseId,
  displayLessonNumber,
  skillLabel,
  activeSkillPct,
  primarySkill,
  activeGate,
  stepsDoneCount,
  stepsReqCount,
  predictDoneCount,
  predictReqCount,
  drillDoneCount,
  drillReqCount,
  needsPredictFirst,
  lessonKcs,
  onStartPredict,
  onProveSkillInDrill,
  onOpenSynthSprint,
  onLaunchSynthDrill,
}: MasteryPrescriptionCardProps) {
  const [showLessonSubSkills, setShowLessonSubSkills] = useState(false);
  const primaryKc = lessonKcs[0];
  const synthDoneCount =
    (activeGate?.synthesisSprintPassed ? 1 : 0) +
    ((activeGate?.synthesisCombinedDrillCount ?? 0) >= 1 ? 1 : 0);
  const needsSynthesisAction = Boolean(
    activeGate?.requiresSynthesis &&
      activeGate.lessonMasteryPassed &&
      !activeGate.synthesisPassed
  );

  return (
    <div
      data-testid="mastery-guide-prescription"
      className="p-3 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-strong)] space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 min-w-0">
          <ShieldCheck
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: 'var(--course-accent)' }}
            aria-hidden="true"
          />
          <span className="truncate">{skillLabel}</span>
          <span className="text-[var(--text-muted)] font-mono font-normal tabular-nums shrink-0">
            · {activeSkillPct}%
          </span>
        </div>
        <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap">
          <span className={stepsDoneCount >= stepsReqCount ? 'text-emerald-400' : ''}>
            Steps {stepsDoneCount}/{stepsReqCount}
          </span>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <span
            className={
              predictDoneCount >= predictReqCount
                ? 'text-emerald-400'
                : 'text-[var(--text-primary)]'
            }
          >
            Predict {predictDoneCount}/{predictReqCount}
          </span>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <span
            className={
              drillDoneCount >= drillReqCount
                ? 'text-emerald-400'
                : 'text-[var(--text-primary)]'
            }
          >
            Drill {drillDoneCount}/{drillReqCount}
          </span>
          {activeGate?.requiresSynthesis && (
            <>
              <span aria-hidden="true" className="text-white/25">
                ·
              </span>
              <span
                data-testid="mastery-prescription-synthesis-status"
                className={activeGate.synthesisPassed ? 'text-emerald-400' : 'text-amber-300'}
              >
                Synth L1–{displayLessonNumber} {synthDoneCount}/2
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            data-testid="mastery-prescribed-predict-btn"
            onClick={onStartPredict}
            style={
              needsPredictFirst
                ? { backgroundColor: 'var(--course-accent)', borderColor: 'var(--course-accent)' }
                : undefined
            }
            className={`min-h-8 px-3 py-1.5 text-xs font-semibold rounded-[4px] border transition-all whitespace-nowrap ${
              needsPredictFirst
                ? 'tactile-primary text-white hover:brightness-110'
                : 'bg-[var(--surface-interactive)] hover:bg-white/[0.08] text-[var(--text-secondary)] border-[var(--border-strong)]'
            }`}
          >
            Start Predict
          </button>
          <button
            type="button"
            data-testid="mastery-prescribed-drill-btn"
            onClick={() => onProveSkillInDrill(primarySkill, primaryKc?.id)}
            style={
              !needsPredictFirst && !needsSynthesisAction
                ? { backgroundColor: 'var(--course-accent)', borderColor: 'var(--course-accent)' }
                : undefined
            }
            className={`min-h-8 px-3 py-1.5 text-xs font-semibold rounded-[4px] border transition-all whitespace-nowrap ${
              !needsPredictFirst && !needsSynthesisAction
                ? 'tactile-primary text-white hover:brightness-110'
                : 'bg-[var(--surface-interactive)] hover:bg-white/[0.08] text-[var(--text-secondary)] border-[var(--border-strong)]'
            }`}
          >
            Start Drill
          </button>
          {activeGate?.requiresSynthesis && !activeGate.synthesisPassed && (
            <>
              {!activeGate.synthesisSprintPassed && (
                <button
                  type="button"
                  data-testid="mastery-prescribed-synth-exam-btn"
                  onClick={onOpenSynthSprint}
                  style={
                    needsSynthesisAction
                      ? { backgroundColor: 'var(--course-accent)', borderColor: 'var(--course-accent)' }
                      : undefined
                  }
                  className={`min-h-8 px-3 py-1.5 text-xs font-semibold rounded-[4px] border transition-all whitespace-nowrap ${
                    needsSynthesisAction
                      ? 'tactile-primary text-white hover:brightness-110'
                      : 'bg-[var(--surface-interactive)] hover:bg-white/[0.08] text-[var(--text-secondary)] border-[var(--border-strong)]'
                  }`}
                >
                  Exam L1–{displayLessonNumber}
                </button>
              )}
              {activeGate.synthesisCombinedDrillCount < 1 && (
                <button
                  type="button"
                  data-testid="mastery-prescribed-synth-drill-btn"
                  onClick={onLaunchSynthDrill}
                  style={
                    needsSynthesisAction && activeGate.synthesisSprintPassed
                      ? { backgroundColor: 'var(--course-accent)', borderColor: 'var(--course-accent)' }
                      : undefined
                  }
                  className={`min-h-8 px-3 py-1.5 text-xs font-semibold rounded-[4px] border transition-all whitespace-nowrap ${
                    needsSynthesisAction && activeGate.synthesisSprintPassed
                      ? 'tactile-primary text-white hover:brightness-110'
                      : 'bg-[var(--surface-interactive)] hover:bg-white/[0.08] text-[var(--text-secondary)] border-[var(--border-strong)]'
                  }`}
                >
                  Synthesize L1–{displayLessonNumber}
                </button>
              )}
            </>
          )}
        </div>

        <button
          type="button"
          aria-expanded={showLessonSubSkills}
          onClick={() => setShowLessonSubSkills((v) => !v)}
          className="min-h-8 text-xs text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1 transition-colors whitespace-nowrap"
        >
          {showLessonSubSkills ? (
            <ChevronDown
              className="w-3 h-3"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
          ) : (
            <ChevronRight
              className="w-3 h-3"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
          )}
          <span>Sub-skills ({lessonKcs.length})</span>
        </button>
      </div>

      {showLessonSubSkills && (
        <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[var(--border-subtle)]">
          {lessonKcs.map((kc) => {
            const verified = activeGate?.verifiedMicroSkillIds?.includes(kc.id);
            const kcLabel = formatCourseDisplayKcCode(kc.code, activeCourseId);
            return (
              <button
                key={kc.id}
                type="button"
                data-testid={`mastery-kc-chip-${kc.id}`}
                onClick={() => onProveSkillInDrill(kc.parentSkill, kc.id)}
                className={`min-h-8 px-2.5 py-1 text-xs font-mono rounded-[4px] border inline-flex items-center gap-1 transition-colors ${
                  verified
                    ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                    : 'bg-[var(--surface-interactive)] hover:bg-white/[0.08] text-[var(--text-secondary)] hover:text-white border-[var(--border-strong)]'
                }`}
              >
                {verified && (
                  <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" aria-hidden="true" />
                )}
                <span style={{ color: 'var(--course-accent)' }}>{kcLabel}</span> · {kc.shortLabel}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});
