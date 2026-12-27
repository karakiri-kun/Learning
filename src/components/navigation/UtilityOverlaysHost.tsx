import { lazy, memo, Suspense, useCallback, useMemo } from 'react';
import { useCourseHubState } from '../../context/courseHubContext';
import { useShellState } from '../../context/WorkbenchContext';
import { getCachedCourseModuleCatalog } from '../../data/courseModuleCatalogCache';
import {
  CATALOG_MATH_COURSE_IDS,
  COURSE_CATALOG,
  getMathCourseTotalItems,
  isCatalogMathCourseId,
} from '../../data/courseSummaryCatalog';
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
const MasteryObservatoryModal = lazy(() =>
  import('../diagnostics/MasteryObservatoryModal')
);
const ManageCoursesModal = lazy(() =>
  import('../courses/ManageCoursesModal').then((m) => ({
    default: m.ManageCoursesModal,
  }))
);
const ChessWorkbenchModal = lazy(() =>
  import('../chess/ChessWorkbenchModal').then((m) => ({
    default: m.ChessWorkbenchModal,
  }))
);

const RUST_LESSON_IDS = new Set(
  COURSE_CATALOG.find((c) => c.id === 'rust')?.codeLessonIds ?? [
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
  ]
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
  const {
    enrolledCourseIds,
    enrollCourse,
    unenrollCourse,
    mathProgressByCourse,
  } = useCourseHubState();

  const progressByCourse = useMemo(() => {
    const summary: Partial<Record<CourseId, { done: number; total: number }>> = {
      rust: {
        done: completedLessons.filter((id) => RUST_LESSON_IDS.has(id)).length,
        total: RUST_LESSON_IDS.size,
      },
    };
    const moduleCatalog = getCachedCourseModuleCatalog();
    for (const courseId of CATALOG_MATH_COURSE_IDS) {
      const prog = mathProgressByCourse[courseId];
      const total = getMathCourseTotalItems(courseId);
      if (!prog) {
        summary[courseId] = { done: 0, total };
        continue;
      }
      const curatedIndex = moduleCatalog?.getMathCuratedItemIdSet(courseId);
      const done = curatedIndex
        ? prog.completedProblemIds.filter((id) => curatedIndex.has(id)).length +
          prog.passedTrapIds.filter((id) => curatedIndex.has(id)).length
        : Math.min(total, prog.completedProblemIds.length + prog.passedTrapIds.length);
      summary[courseId] = { done, total };
    }
    return summary;
  }, [completedLessons, mathProgressByCourse]);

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

  const handleOpenCourseAndClose = useCallback(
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
          enrolledCourseIds={enrolledCourseIds}
          onJumpToTarget={handleJumpFromGraph}
        />
      )}
      {activeOverlay === 'shortcuts' && (
        <KeyboardShortcutsModal isOpen onClose={onClose} />
      )}
      {activeOverlay === 'observatory' && (
        <MasteryObservatoryModal
          isOpen
          onClose={onClose}
          completedLessons={completedLessons}
          mathProgressByCourse={mathProgressByCourse}
          enrolledCourseIds={enrolledCourseIds}
          onOpenCourse={handleOpenCourseAndClose}
        />
      )}
      {activeOverlay === 'manage-courses' && (
        <ManageCoursesModal
          isOpen
          onClose={onClose}
          enrolledCourseIds={enrolledCourseIds}
          progressByCourse={progressByCourse}
          onEnrollCourse={enrollCourse}
          onUnenrollCourse={unenrollCourse}
          onOpenCourse={handleOpenCourseAndClose}
        />
      )}
      {activeOverlay === 'chess-workbench' && (
        <ChessWorkbenchModal isOpen onClose={onClose} />
      )}
    </Suspense>
  );
});
