import { memo, useCallback, useMemo, useState } from 'react';
import { isCodingDrillRecordSolved } from '../../data/problemBankDb';
import type {
  ActiveBankCourseId,
  CustomCodeDrillPayload,
  UnifiedProblemRecord,
} from '../../data/unifiedProblemBankDb';
import {
  useLessonPaneState,
  useMasteryPaneState,
  useProblemBankCloudState,
} from '../../context/WorkbenchContext';
import { useGovernanceState } from '../../context/governanceContext';
import { CourseProblemBankPanel } from './CourseProblemBankPanel';
import { CustomCodeProblemForm } from './CustomCodeProblemForm';
import type { MasteryTab } from '../MasteryView';

interface CodeCourseBankTabProps {
  courseId: Extract<ActiveBankCourseId, 'rust'>;
  courseTitle: string;
  onSwitchSubTab: (tab: MasteryTab) => void;
  onOpenPredictQuestion: (questionId: string, lessonId: number) => void;
}

export const CodeCourseBankTab = memo(function CodeCourseBankTab({
  courseId,
  courseTitle,
  onSwitchSubTab,
  onOpenPredictQuestion,
}: CodeCourseBankTabProps) {
  const { lessons, completedTaskIds, onLoadMiniTask, onSelectLesson } = useLessonPaneState();
  const {
    isCloudSignedIn,
    customProblems,
    recentAttempts,
    saveCustomProblem,
    deleteCustomProblem,
  } = useProblemBankCloudState();
  const {
    activeLesson,
    masteryStats: stats,
    drillConfig,
    onDrillConfigChange,
    onRunDrill,
    onLoadPracticeCode,
    gateSnapshot,
  } = useMasteryPaneState();

  const gov = useGovernanceState();
  const customAuthoringEnabled =
    gov.isMaintainer && gov.config.featureFlags.customBankAuthoringEnabled;

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingDrill, setEditingDrill] = useState<CustomCodeDrillPayload | null>(null);

  const completedTaskSet = useMemo(() => new Set(completedTaskIds), [completedTaskIds]);
  const passedPredictSet = useMemo(() => new Set(stats.passedQuestionIds), [stats.passedQuestionIds]);
  const solvedDrillSet = useMemo(() => new Set(stats.solvedDrillIds ?? []), [stats.solvedDrillIds]);

  const isBankRecordSolved = useCallback(
    (rec: UnifiedProblemRecord) => {
      if (rec.modality === 'guided-task') return completedTaskSet.has(rec.id);
      if (rec.modality === 'coding-drill') return isCodingDrillRecordSolved(rec, solvedDrillSet);
      return passedPredictSet.has(rec.id);
    },
    [completedTaskSet, passedPredictSet, solvedDrillSet]
  );

  const handleSelectBankRecord = useCallback(
    (rec: UnifiedProblemRecord) => {
      const targetLessonId = rec.lessonId ?? activeLesson.id;

      if (rec.source === 'custom' && rec.customCodeDrill) {
        if (targetLessonId !== activeLesson.id && gateSnapshot.unlockedLessonIds.includes(targetLessonId)) {
          onSelectLesson(targetLessonId);
        }
        onLoadPracticeCode(rec.customCodeDrill.starterCode, rec.customCodeDrill.title);
        return;
      }

      if (rec.modality === 'guided-task') {
        const targetLesson = lessons.find((l) => l.id === targetLessonId);
        const targetTask = targetLesson?.miniTasks.find((t) => t.id === rec.id);
        if (targetLessonId !== activeLesson.id && gateSnapshot.unlockedLessonIds.includes(targetLessonId)) {
          onSelectLesson(targetLessonId);
        }
        if (targetTask && targetLessonId === activeLesson.id) {
          onLoadMiniTask(targetTask);
        }
        return;
      }
      if (rec.modality === 'coding-drill') {
        const nextConfig = {
          ...drillConfig,
          lessonIds: [targetLessonId],
          microSkillId: rec.microSkillId,
        };
        onDrillConfigChange(nextConfig);
        onSwitchSubTab('focused');
        onRunDrill('fix-bug', nextConfig);
        return;
      }
      if (rec.modality === 'camp-diagnostic') {
        onSwitchSubTab('camp');
        return;
      }
      if (targetLessonId !== activeLesson.id && gateSnapshot.unlockedLessonIds.includes(targetLessonId)) {
        onSelectLesson(targetLessonId);
      }
      onOpenPredictQuestion(rec.id, targetLessonId);
    },
    [
      activeLesson.id,
      drillConfig,
      gateSnapshot.unlockedLessonIds,
      lessons,
      onDrillConfigChange,
      onLoadMiniTask,
      onLoadPracticeCode,
      onOpenPredictQuestion,
      onRunDrill,
      onSelectLesson,
      onSwitchSubTab,
    ]
  );

  const handleEditCustom = useCallback((rec: UnifiedProblemRecord) => {
    if (!rec.customCodeDrill) return;
    setEditingDrill(rec.customCodeDrill);
    setIsFormOpen(true);
  }, []);

  const scopedAttempts = useMemo(
    () => recentAttempts.filter((a) => !a.courseId || a.courseId === courseId),
    [recentAttempts, courseId]
  );

  return (
    <div className="space-y-4">
      {customAuthoringEnabled && isFormOpen && (
        <CustomCodeProblemForm
          key={editingDrill?.id ?? 'new-code-drill'}
          courseId={courseId}
          courseTitle={courseTitle}
          lessons={lessons}
          defaultLessonId={activeLesson.id}
          isCloudSignedIn={isCloudSignedIn}
          initialDrill={editingDrill}
          onSave={(drill, cloudRecord) => {
            saveCustomProblem(cloudRecord);
            setIsFormOpen(false);
            setEditingDrill(null);
            onLoadPracticeCode(drill.starterCode, drill.title);
          }}
          onCancel={() => {
            setIsFormOpen(false);
            setEditingDrill(null);
          }}
        />
      )}

      <CourseProblemBankPanel
        courseId={courseId}
        courseTitle={courseTitle}
        customProblems={customProblems}
        recentAttempts={scopedAttempts}
        isSolved={isBankRecordSolved}
        onSelectRecord={handleSelectBankRecord}
        onEditCustom={customAuthoringEnabled ? handleEditCustom : undefined}
        onDeleteCustom={customAuthoringEnabled ? deleteCustomProblem : undefined}
        onOpenAddCustom={
          customAuthoringEnabled
            ? () => {
                setEditingDrill(null);
                setIsFormOpen((v) => !v);
              }
            : undefined
        }
      />
    </div>
  );
});
