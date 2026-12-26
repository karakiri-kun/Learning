import { lazy, memo, Suspense, useCallback, useEffect, useState } from 'react';
import { useCourseHubState } from '../../context/courseHubContext';
import { useShellState } from '../../context/WorkbenchContext';
import { isCatalogMathCourseId } from '../../data/courseSummaryCatalog';
import type { CourseId } from '../../types/course';
import type { CommandPaletteItem } from '../../utils/commandPaletteIndex';
import { toggleUiLanguage } from '../../utils/i18n';
import type { KnowledgeGraphJumpTarget } from './KnowledgeGraphModal';

const CommandPaletteModal = lazy(() =>
  import('./CommandPaletteModal').then((m) => ({
    default: m.CommandPaletteModal,
  }))
);
const KnowledgeGraphModal = lazy(() =>
  import('./KnowledgeGraphModal').then((m) => ({
    default: m.KnowledgeGraphModal,
  }))
);

export interface ConnectedCommandPaletteProps {
  onGoHome: () => void;
  onOpenCourse: (courseId: CourseId) => void;
  onLaunchRustLesson: (lessonId: number) => void;
  onToggleAudio: () => void;
}

export const ConnectedCommandPalette = memo(function ConnectedCommandPalette({
  onGoHome,
  onOpenCourse,
  onLaunchRustLesson,
  onToggleAudio,
}: ConnectedCommandPaletteProps) {
  const { completedLessons, handleOpenRulesModal, onGuardedSelectMathModule } = useShellState();
  const { openPlannerDrawer, mathProgressByCourse } = useCourseHubState();
  const [isOpen, setIsOpen] = useState(false);
  const [isGraphOpen, setIsGraphOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
  }, []);

  const handleSelectItem = useCallback(
    (item: CommandPaletteItem) => {
      if (item.kind === 'course' && item.courseId) {
        onOpenCourse(item.courseId);
        return;
      }
      if (item.kind === 'rust-error' && item.lessonId) {
        onOpenCourse('rust');
        onLaunchRustLesson(item.lessonId);
        return;
      }
      if (item.kind === 'topic') {
        if (item.courseId === 'rust' && item.lessonId) {
          onOpenCourse('rust');
          onLaunchRustLesson(item.lessonId);
          return;
        }
        if (item.courseId && item.moduleId) {
          onOpenCourse(item.courseId);
          if (isCatalogMathCourseId(item.courseId)) {
            onGuardedSelectMathModule(item.courseId, item.moduleId);
          }
          return;
        }
      }
      if (item.kind === 'action') {
        switch (item.actionId) {
          case 'home':
            onGoHome();
            return;
          case 'open-knowledge-graph':
            setIsGraphOpen(true);
            return;
          case 'open-planner':
            openPlannerDrawer();
            return;
          case 'toggle-audio':
            onToggleAudio();
            return;
          case 'open-rules':
            handleOpenRulesModal();
            return;
          case 'toggle-language':
            toggleUiLanguage();
            return;
        }
      }
    },
    [
      handleOpenRulesModal,
      onGoHome,
      onGuardedSelectMathModule,
      onLaunchRustLesson,
      onOpenCourse,
      onToggleAudio,
      openPlannerDrawer,
    ]
  );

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

  if (!isOpen && !isGraphOpen) return null;

  return (
    <>
      {isOpen && (
        <Suspense fallback={null}>
          <CommandPaletteModal
            isOpen={isOpen}
            onClose={handleClose}
            onSelectItem={handleSelectItem}
          />
        </Suspense>
      )}
      {isGraphOpen && (
        <Suspense fallback={null}>
          <KnowledgeGraphModal
            isOpen={isGraphOpen}
            onClose={() => setIsGraphOpen(false)}
            completedLessons={completedLessons}
            mathProgressByCourse={mathProgressByCourse}
            onJumpToTarget={handleJumpFromGraph}
          />
        </Suspense>
      )}
    </>
  );
});
