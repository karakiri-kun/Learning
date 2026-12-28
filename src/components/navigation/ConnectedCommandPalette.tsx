import { lazy, memo, Suspense, useCallback, useEffect, useState } from 'react';
import { useCourseHubState } from '../../context/courseHubContext';
import { useShellState } from '../../context/WorkbenchContext';
import { isCatalogMathCourseId } from '../../data/courseSummaryCatalog';
import { useGlobalKeyboardShortcuts } from '../../hooks/useGlobalKeyboardShortcuts';
import type { CourseId } from '../../types/course';
import type { CommandPaletteItem } from '../../utils/commandPaletteIndex';
import { toggleUiLanguage } from '../../utils/i18n';
import { openInteractiveLab } from '../../utils/labRegistry';
import {
  subscribeUtilityOverlay,
  type UtilityOverlayId,
} from '../../utils/ui/utilityOverlayBus';

const CommandPaletteModal = lazy(() =>
  import('./CommandPaletteModal').then((m) => ({
    default: m.CommandPaletteModal,
  }))
);
const UtilityOverlaysHost = lazy(() =>
  import('./UtilityOverlaysHost').then((m) => ({
    default: m.UtilityOverlaysHost,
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
  const {
    handleOpenRulesModal,
    handleToggleMentor,
    onGuardedSelectMathModule,
  } = useShellState();
  const { openPlannerDrawer } = useCourseHubState();
  const [isOpen, setIsOpen] = useState(false);
  const [activeOverlay, setActiveOverlay] = useState<UtilityOverlayId | null>(null);

  useEffect(() => {
    return subscribeUtilityOverlay((id) => {
      setActiveOverlay(id);
    });
  }, []);

  const handleTogglePalette = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const handleToggleShortcuts = useCallback(() => {
    setActiveOverlay((prev) => (prev === 'shortcuts' ? null : 'shortcuts'));
  }, []);

  const handleOpenGraph = useCallback(() => {
    setActiveOverlay('knowledge-graph');
  }, []);

  const handleOpenObservatory = useCallback(() => {
    setActiveOverlay('observatory');
  }, []);

  const handleClosePalette = useCallback(() => {
    setIsOpen(false);
  }, []);

  const handleCloseOverlay = useCallback(() => {
    setActiveOverlay(null);
  }, []);

  useGlobalKeyboardShortcuts({
    onToggleCommandPalette: handleTogglePalette,
    onToggleShortcutsModal: handleToggleShortcuts,
    onGoHome,
    onOpenKnowledgeGraph: handleOpenGraph,
    onOpenObservatory: handleOpenObservatory,
    onOpenPlanner: openPlannerDrawer,
    onToggleMentor: handleToggleMentor,
    onOpenRules: handleOpenRulesModal,
  });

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
          case 'open-manage-courses':
            setActiveOverlay('manage-courses');
            return;
          case 'open-chess-workbench':
            setActiveOverlay(null);
            openInteractiveLab('chess-workbench');
            return;
          case 'open-knowledge-graph':
            setActiveOverlay('knowledge-graph');
            return;
          case 'open-observatory':
            setActiveOverlay('observatory');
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
          case 'open-shortcuts':
            setActiveOverlay('shortcuts');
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

  if (!isOpen && activeOverlay === null) return null;

  return (
    <>
      {isOpen && (
        <Suspense fallback={null}>
          <CommandPaletteModal
            isOpen={isOpen}
            onClose={handleClosePalette}
            onSelectItem={handleSelectItem}
          />
        </Suspense>
      )}
      {activeOverlay !== null && (
        <Suspense fallback={null}>
          <UtilityOverlaysHost
            activeOverlay={activeOverlay}
            onClose={handleCloseOverlay}
            onOpenCourse={onOpenCourse}
            onLaunchRustLesson={onLaunchRustLesson}
          />
        </Suspense>
      )}
    </>
  );
});
