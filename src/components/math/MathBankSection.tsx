import { memo, useState } from 'react';
import type { MathCourseId, MathProblem } from '../../types/course';
import type { UnifiedProblemRecord } from '../../data/unifiedProblemBankDb';
import type {
  CloudCustomProblemRecord,
  CloudProblemAttemptRecord,
} from '../../utils/cloudSyncMerge';
import { CourseProblemBankPanel } from '../bank/CourseProblemBankPanel';
import { CustomMathProblemForm } from '../bank/CustomMathProblemForm';

interface MathBankSectionProps {
  courseId: MathCourseId;
  courseTitle: string;
  defaultModuleId: string;
  customAuthoringEnabled: boolean;
  isCloudSignedIn: boolean;
  customProblems: readonly CloudCustomProblemRecord[];
  recentAttempts: readonly CloudProblemAttemptRecord[];
  activeRecordId: string;
  isSolved: (record: UnifiedProblemRecord) => boolean;
  onSelectRecord: (record: UnifiedProblemRecord) => void;
  onSaveCustomProblem: (record: CloudCustomProblemRecord) => void;
  onDeleteCustomProblem: (problemId: string) => void;
  onSelectProblem: (moduleId: string, problemId: string) => void;
}

export const MathBankSection = memo(function MathBankSection({
  courseId,
  courseTitle,
  defaultModuleId,
  customAuthoringEnabled,
  isCloudSignedIn,
  customProblems,
  recentAttempts,
  activeRecordId,
  isSolved,
  onSelectRecord,
  onSaveCustomProblem,
  onDeleteCustomProblem,
  onSelectProblem,
}: MathBankSectionProps) {
  const [isAddCustomOpen, setIsAddCustomOpen] = useState(false);
  const [editingCustomProblem, setEditingCustomProblem] = useState<MathProblem | null>(null);

  return (
    <div className="space-y-4">
      {customAuthoringEnabled && isAddCustomOpen && (
        <CustomMathProblemForm
          key={editingCustomProblem?.id ?? `new-${courseId}-problem`}
          courseId={courseId}
          defaultModuleId={defaultModuleId}
          isCloudSignedIn={isCloudSignedIn}
          initialProblem={editingCustomProblem}
          onSave={(problem, cloudRecord) => {
            onSaveCustomProblem(cloudRecord);
            setIsAddCustomOpen(false);
            setEditingCustomProblem(null);
            onSelectProblem(problem.moduleId, problem.id);
          }}
          onCancel={() => {
            setIsAddCustomOpen(false);
            setEditingCustomProblem(null);
          }}
        />
      )}
      <CourseProblemBankPanel
        courseId={courseId}
        courseTitle={courseTitle}
        customProblems={customProblems}
        recentAttempts={recentAttempts}
        isSolved={isSolved}
        onSelectRecord={onSelectRecord}
        onEditCustom={(rec) => {
          if (!rec.customMathProblem) return;
          setEditingCustomProblem(rec.customMathProblem);
          setIsAddCustomOpen(true);
        }}
        onDeleteCustom={onDeleteCustomProblem}
        onOpenAddCustom={
          customAuthoringEnabled
            ? () => {
                setEditingCustomProblem(null);
                setIsAddCustomOpen((v) => !v);
              }
            : undefined
        }
        activeRecordId={activeRecordId}
      />
    </div>
  );
});
