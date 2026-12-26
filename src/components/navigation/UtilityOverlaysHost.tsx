import { lazy, memo, Suspense, useCallback } from 'react';
import { useCourseHubState } from '../../context/courseHubContext';
import { useShellState } from '../../context/WorkbenchContext';
import { isCatalogMathCourseId } from '../../data/courseSummaryCatalog';
import type { CourseId } from '../../types/course';
import type { UtilityOverlayId } from '../../utils/ui/utilityOverlayBus';
import type { KnowledgeGraphJumpTarget } from './KnowledgeGraphModal';

const KnowledgeGraphModal = lazy(() =>
  import('./KnowledgeGraphModal').then((m) => ({
    default: m.KnowledgeGraphModal,
  }))
);
const KeyboardShortcutsModal = lazy(() =>
  import('./KeyboardShortcutsModal').then((m) => ({
    default: m.KeyboardShortcutsModal,
  }))
);
const MethodDiscriminationModal = lazy(() =>
  import('../mastery/MethodDiscriminationModal')
);
const MasteryObservatoryModal = lazy(() =>
  import('../diagnostics/MasteryObservatoryModal')
);

export interface UtilityOverlaysHostProps {
  activeOverlay: UtilityOverlayId;
  onClose: () => void;
  onOpenCourse: (courseId: CourseId) => void;
  onLaunchRustLesson: (lessonId: number) => void;
}

export const UtilityOverlaysHost = memo(function UtilityOverlaysHost({
  activeOverlay,
  onClose,
  onOpenCourse,
  onLaunchRustLesson,
}: UtilityOverlaysHostProps) {
  const { completedLessons, onGuardedSelectMathModule } = useShellState();
  const { mathProgressByCourse } = useCourseHubState();

  const handleJumpFromGraph = useCallback(
    (target: KnowledgeGraphJumpTarget) => {
      onOpenCourse(target.courseId);
      if (target.courseId === 'rust' && target.lessonId) {
        onLaunchRustLesson(target.lessonId);
      } else if (target.moduleId && isCatalogMathCourseId(target.courseId)) {
        onGuardedSelectMathModule(target.courseId, target.moduleId);
      }
    },
    [onGuardedSelectMathModule, onLaunchRustLesson, onOpenCourse]
  );

  const handleOpenCourseFromObservatory = useCallback(
    (courseId: CourseId) => {
      onClose();
      onOpenCourse(courseId);
    },
    [onClose, onOpenCourse]
  );

  return (
    <Suspense fallback={null}>
      {activeOverlay === 'knowledge-graph' && (
        <KnowledgeGraphModal
          isOpen
          onClose={onClose}
          completedLessons={completedLessons}
          mathProgressByCourse={mathProgressByCourse}
          onJumpToTarget={handleJumpFromGraph}
        />
      )}
      {activeOverlay === 'shortcuts' && (
        <KeyboardShortcutsModal isOpen onClose={onClose} />
      )}
      {activeOverlay === 'method-discrimination' && (
        <MethodDiscriminationModal isOpen onClose={onClose} />
      )}
      {activeOverlay === 'observatory' && (
        <MasteryObservatoryModal
          isOpen
          onClose={onClose}
          completedLessons={completedLessons}
          mathProgressByCourse={mathProgressByCourse}
          onOpenCourse={handleOpenCourseFromObservatory}
        />
      )}
    </Suspense>
  );
});
