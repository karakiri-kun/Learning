import { useCallback, useEffect, useMemo, useState } from 'react';
import { getInterpretiveCourse } from '../../data/interpretive/interpretiveCourseRegistry.ts';
import type {
  InterpretiveCourseProgressMap,
  InterpretiveCourseSpec,
  InterpretiveTopicProgress,
  OrganicUnderstandingState,
} from '../../types/interpretive.ts';
import {
  createEmptyTopicProgress,
  loadInterpretiveProgress,
  saveInterpretiveProgress,
  updateInterpretiveTopicProgress,
} from '../../utils/interpretive/interpretiveProgress.ts';
import type { ActiveTopicMode } from '../../utils/topicFocusMode.ts';
import { TopicModeHeader } from '../navigation/TopicModeHeader';
import { Button } from '../ui/Button';
import { SurfaceCard } from '../ui/SurfaceCard';
import { InsightReflectionPane } from './InsightReflectionPane';
import { InterpretiveInsightLog, type InsightLogEntry } from './InterpretiveInsightLog';
import { PassageParserPane } from './PassageParserPane';
import { TensionLensExplorer } from './TensionLensExplorer';

export interface InterpretiveWorkspaceProps {
  courseId: string;
  courseSpec?: InterpretiveCourseSpec;
  onBack?: () => void;
  onAskSocraticMirror?: (prompt: string) => void | Promise<void>;
  socraticMirrorResponse?: string | null;
  isSocraticMirrorLoading?: boolean;
}

const STATE_LABELS: Record<OrganicUnderstandingState, string> = {
  unseen: 'Unseen',
  foggy: 'Still Foggy',
  unpacking: 'Unpacking',
  breakthrough: 'Breakthrough',
};

const STATE_TONE_CLASSES: Record<OrganicUnderstandingState, string> = {
  unseen: 'text-ink-muted',
  foggy: 'text-tone-warn',
  unpacking: 'text-tone-info',
  breakthrough: 'text-tone-ok',
};

export function InterpretiveWorkspace({
  courseId,
  courseSpec,
  onBack,
  onAskSocraticMirror,
  socraticMirrorResponse,
  isSocraticMirrorLoading,
}: InterpretiveWorkspaceProps) {
  const course = courseSpec ?? getInterpretiveCourse(courseId);
  const [mode, setMode] = useState<ActiveTopicMode>('lesson');
  const [progressMap, setProgressMap] = useState<InterpretiveCourseProgressMap>(() =>
    loadInterpretiveProgress(courseId)
  );
  const [activeTopicId, setActiveTopicId] = useState<string>(() => course?.topics[0]?.id ?? '');

  useEffect(() => {
    saveInterpretiveProgress(courseId, progressMap);
  }, [courseId, progressMap]);

  const activeTopic = useMemo(() => {
    if (!course || course.topics.length === 0) return null;
    return course.topics.find((t) => t.id === activeTopicId) ?? course.topics[0];
  }, [course, activeTopicId]);

  const activeProgress = useMemo<InterpretiveTopicProgress>(
    () => (activeTopic ? (progressMap[activeTopic.id] ?? createEmptyTopicProgress()) : createEmptyTopicProgress()),
    [activeTopic, progressMap]
  );

  const patchActiveTopic = useCallback(
    (patch: Partial<InterpretiveTopicProgress>) => {
      if (!activeTopic) return;
      setProgressMap((prev) => updateInterpretiveTopicProgress(prev, activeTopic.id, patch));
    },
    [activeTopic]
  );

  const handleOpenGloss = useCallback(
    (glossId: string) => {
      if (!activeTopic) return;
      setProgressMap((prev) => {
        const current = prev[activeTopic.id] ?? createEmptyTopicProgress();
        if (current.openedGlossIds.includes(glossId)) return prev;
        return updateInterpretiveTopicProgress(prev, activeTopic.id, {
          openedGlossIds: [...current.openedGlossIds, glossId],
        });
      });
    },
    [activeTopic]
  );

  const { breakthroughItems, foggyItems } = useMemo(() => {
    const breakthroughs: InsightLogEntry[] = [];
    const foggy: InsightLogEntry[] = [];
    for (const topic of course?.topics ?? []) {
      const entry = progressMap[topic.id];
      if (!entry) continue;
      if (entry.state === 'breakthrough') {
        breakthroughs.push({ topicId: topic.id, number: topic.number, title: topic.title, progress: entry });
      } else if (entry.state === 'foggy') {
        foggy.push({ topicId: topic.id, number: topic.number, title: topic.title, progress: entry });
      }
    }
    return { breakthroughItems: breakthroughs, foggyItems: foggy };
  }, [course, progressMap]);

  if (!course || !activeTopic) {
    return (
      <div className="h-full overflow-y-auto bg-surface-canvas p-6 flex items-center justify-center">
        <SurfaceCard elevation="panel" padding="lg" className="max-w-lg w-full space-y-3">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted font-medium">
            Interpretive Track
          </p>
          <h2 className="text-xl font-semibold text-ink-primary">Reading room is ready</h2>
          <p className="text-sm leading-relaxed text-ink-secondary">
            No passages are registered for this course yet. Once a reading sequence is added,
            passages, tension lenses, and your Insight Log will appear here.
          </p>
          {onBack && (
            <Button variant="secondary" size="sm" onClick={onBack}>
              Return to catalog
            </Button>
          )}
        </SurfaceCard>
      </div>
    );
  }

  const savedInsightsCount = breakthroughItems.length + foggyItems.length;

  return (
    <div className="h-full flex flex-col bg-surface-canvas text-ink-primary overflow-hidden">
      <TopicModeHeader
        mode={mode}
        onSelectMode={setMode}
        topicLabel={course.title}
        itemSubtitle={`Passage ${activeTopic.number}`}
        lessonTabLabel="Reading"
        practiceTabLabel="Insight Log"
        practiceProgressLabel={savedInsightsCount > 0 ? String(savedInsightsCount) : undefined}
        backLabel="Courses"
        onBack={onBack}
      />

      {mode === 'lesson' ? (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <aside
            aria-label="Course passages"
            className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-subtle bg-surface-panel overflow-x-auto lg:overflow-y-auto p-3"
          >
            <p className="hidden lg:block text-[11px] uppercase tracking-wider text-ink-muted font-medium px-2 mb-2">
              Passages
            </p>
            <nav className="flex lg:flex-col gap-1.5 min-w-max lg:min-w-0">
              {course.topics.map((topic) => {
                const entryState = progressMap[topic.id]?.state ?? 'unseen';
                const isSelected = topic.id === activeTopic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    data-testid={`interpretive-topic-btn-${topic.id}`}
                    onClick={() => setActiveTopicId(topic.id)}
                    className={[
                      'text-left rounded-lg px-2.5 py-2 border transition-colors min-w-[170px] lg:min-w-0',
                      isSelected
                        ? 'bg-surface-elevated border-strong text-ink-primary'
                        : 'border-transparent text-ink-secondary hover:bg-surface-elevated/60 hover:text-ink-primary',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-ink-muted">#{topic.number}</span>
                      <span className={`text-[11px] font-medium ${STATE_TONE_CLASSES[entryState]}`}>
                        {STATE_LABELS[entryState]}
                      </span>
                    </div>
                    <p className="text-xs font-medium mt-0.5 truncate">{topic.title}</p>
                  </button>
                );
              })}
            </nav>
          </aside>

          <main className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
            <div className="max-w-4xl mx-auto space-y-5">
              <header className="space-y-1">
                <p className="text-[11px] uppercase tracking-wider text-ink-muted font-medium">
                  Passage {activeTopic.number} of {course.topics.length}
                </p>
                <h2 className="text-2xl font-semibold text-ink-primary">{activeTopic.title}</h2>
                <p className="text-sm text-ink-secondary max-w-[66ch]">{activeTopic.subtitle}</p>
              </header>

              <SurfaceCard elevation="panel" padding="lg" className="space-y-2.5">
                <label
                  htmlFor={`opening-intuition-${activeTopic.id}`}
                  className="block text-[11px] uppercase tracking-wider text-ink-muted font-medium"
                >
                  Stage 1 · Opening Intuition
                </label>
                <p className="text-sm font-medium text-ink-primary max-w-[66ch]">
                  {activeTopic.openingIntuitionPrompt}
                </p>
                <textarea
                  id={`opening-intuition-${activeTopic.id}`}
                  data-testid="opening-intuition-input"
                  value={activeProgress.beforeIntuition}
                  onChange={(e) => patchActiveTopic({ beforeIntuition: e.target.value })}
                  rows={2}
                  placeholder="Write your first hunch before unpacking the passage..."
                  className="w-full max-w-[66ch] rounded-xl bg-surface-canvas border border-subtle px-3 py-2 text-sm leading-relaxed text-ink-primary placeholder:text-ink-muted focus:border-strong"
                />
              </SurfaceCard>

              <PassageParserPane
                key={`passage-${activeTopic.id}`}
                passage={activeTopic.passage}
                openedGlossIds={activeProgress.openedGlossIds}
                onOpenGloss={handleOpenGloss}
              />

              <TensionLensExplorer key={`lenses-${activeTopic.id}`} lenses={activeTopic.lenses} />

              <InsightReflectionPane
                key={`reflect-${activeTopic.id}`}
                topic={activeTopic}
                progress={activeProgress}
                onChangeReflection={(reflectionNote) => patchActiveTopic({ reflectionNote })}
                onChangeState={(state) => patchActiveTopic({ state })}
                onChangeBreakthroughSummary={(breakthroughSummary) =>
                  patchActiveTopic({ breakthroughSummary })
                }
                onAskSocraticMirror={onAskSocraticMirror}
                socraticMirrorResponse={socraticMirrorResponse}
                isSocraticMirrorLoading={isSocraticMirrorLoading}
              />
            </div>
          </main>
        </div>
      ) : (
        <InterpretiveInsightLog
          breakthroughItems={breakthroughItems}
          foggyItems={foggyItems}
          onOpenTopic={(topicId) => {
            setActiveTopicId(topicId);
            setMode('lesson');
          }}
        />
      )}
    </div>
  );
}
