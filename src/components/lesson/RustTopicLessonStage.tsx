import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { getConceptSequenceForRustLesson } from '../../data/lessons/rustConceptRegistry';
import type { LessonSpec, MasteryStats } from '../../types/workbench';
import { loadLessonStageProgress, saveLessonStageProgress } from '../../utils/sessionContinuity';
import { getTopicAnchorGoal } from '../../utils/math/topicAnchorGoals';
import { ConceptSequenceBridgeCard } from '../math/conceptEngine/ConceptSequenceBridgeCard';
import { GuidedConceptBriefing } from './GuidedConceptBriefing';

const LazyIeee754BitLab = lazy(() =>
  import('../visualizers/Ieee754BitLab').then((m) => ({ default: m.Ieee754BitLab }))
);
const LazyRustBitwiseLab = lazy(() =>
  import('../visualizers/RustBitwiseLab').then((m) => ({ default: m.RustBitwiseLab }))
);

export type RustLessonChapterId = 'concepts' | 'syntax' | 'bit-lab';

interface RustLessonChapter {
  id: RustLessonChapterId;
  shortLabel: string;
}

interface RustTopicLessonStageProps {
  lesson: LessonSpec;
  masteryStats: MasteryStats;
  justLoadedKey: string | null;
  onLoadStarterClick: () => void;
  onLoadPracticeCode?: (code: string, title: string) => void;
  onPrefetchCode?: (code: string) => void;
  onOpenFullGlossary: () => void;
  onStartPractice?: () => void;
}

function getIeeePresetIdForLesson(lessonId: number) {
  if (lessonId === 11) return 'six' as const;
  if (lessonId === 13) return 'min-sub' as const;
  if (lessonId === 14) return 'qnan' as const;
  return 'point-one' as const;
}

export const RustTopicLessonStage = memo(function RustTopicLessonStage({
  lesson,
  masteryStats,
  justLoadedKey,
  onLoadStarterClick,
  onLoadPracticeCode,
  onPrefetchCode,
  onOpenFullGlossary,
  onStartPractice,
}: RustTopicLessonStageProps) {
  const storageKey = `rust-${lesson.id}`;
  const anchorGoal = getTopicAnchorGoal(storageKey);
  const isIeeeBitLesson = lesson.id >= 11 && lesson.id <= 14;
  const isRustBitLesson = lesson.id === 6 || lesson.id === 9 || lesson.id === 10;
  const hasBitLab = isIeeeBitLesson || isRustBitLesson;
  const rustConceptSeq = getConceptSequenceForRustLesson(lesson.id);

  const chapters = useMemo<RustLessonChapter[]>(() => {
    const list: RustLessonChapter[] = [];
    if (rustConceptSeq) {
      list.push({ id: 'concepts', shortLabel: 'Visual Concepts' });
    }
    list.push({ id: 'syntax', shortLabel: 'Code & Syntax' });
    if (hasBitLab) {
      list.push({
        id: 'bit-lab',
        shortLabel: isIeeeBitLesson ? 'IEEE Bit Lab' : 'Bitwise Lab',
      });
    }
    return list;
  }, [hasBitLab, isIeeeBitLesson, rustConceptSeq]);

  const defaultChapterId = chapters[0].id;
  const [savedInitial] = useState(() => loadLessonStageProgress(storageKey));
  const resolvedInitialChapter: RustLessonChapterId =
    savedInitial && chapters.some((c) => c.id === savedInitial.chapterId)
      ? (savedInitial.chapterId as RustLessonChapterId)
      : defaultChapterId;

  const [chapterId, setChapterId] = useState<RustLessonChapterId>(resolvedInitialChapter);
  const [completedChapters, setCompletedChapters] = useState<ReadonlySet<RustLessonChapterId>>(
    () => new Set((savedInitial?.completedChapters ?? []) as RustLessonChapterId[])
  );
  const [conceptsPendingState, setConceptsPendingState] = useState<{ key: string; pending: boolean }>({
    key: '',
    pending: false,
  });

  const lastStorageKeyRef = useRef<string>(storageKey);
  const chaptersRef = useRef(chapters);
  chaptersRef.current = chapters;
  const defaultChapterRef = useRef(defaultChapterId);
  defaultChapterRef.current = defaultChapterId;

  useEffect(() => {
    if (lastStorageKeyRef.current === storageKey) return;
    lastStorageKeyRef.current = storageKey;
    const saved = loadLessonStageProgress(storageKey);
    const nextChapter =
      saved && chaptersRef.current.some((c) => c.id === saved.chapterId)
        ? (saved.chapterId as RustLessonChapterId)
        : defaultChapterRef.current;
    setChapterId(nextChapter);
    setCompletedChapters(new Set((saved?.completedChapters ?? []) as RustLessonChapterId[]));
  }, [storageKey]);

  useEffect(() => {
    if (lastStorageKeyRef.current !== storageKey) return;
    saveLessonStageProgress(storageKey, {
      chapterId,
      completedChapters: [...completedChapters],
      labMissionIdx: 0,
      labMissionComplete: completedChapters.has('bit-lab'),
    });
  }, [chapterId, completedChapters, storageKey]);

  const markChapterDone = useCallback((id: RustLessonChapterId) => {
    setCompletedChapters((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const goToChapter = useCallback(
    (target: RustLessonChapterId) => {
      if (target !== chapterId) {
        markChapterDone(chapterId);
      }
      setChapterId(target);
    },
    [chapterId, markChapterDone]
  );

  const handleLessonStarterClick = useCallback(() => {
    onLoadStarterClick();
    onStartPractice?.();
  }, [onLoadStarterClick, onStartPractice]);

  const handleLessonPracticeCode = useCallback(
    (code: string, title: string) => {
      if (onLoadPracticeCode) {
        onLoadPracticeCode(code, title);
      } else {
        onLoadStarterClick();
      }
      onStartPractice?.();
    },
    [onLoadPracticeCode, onLoadStarterClick, onStartPractice]
  );

  const activeIdx = Math.max(0, chapters.findIndex((c) => c.id === chapterId));
  const activeChapter = chapters[activeIdx] ?? chapters[0];
  const currentRustChapterKey = `${lesson.id}:${activeChapter.id}`;
  const handleConceptsPendingChange = useCallback(
    (pending: boolean) => {
      setConceptsPendingState((prev) =>
        prev.key === currentRustChapterKey && prev.pending === pending
          ? prev
          : { key: currentRustChapterKey, pending }
      );
    },
    [currentRustChapterKey]
  );
  const conceptsPending =
    conceptsPendingState.key === currentRustChapterKey && conceptsPendingState.pending;
  const prevChapter = activeIdx > 0 ? chapters[activeIdx - 1] : null;
  const nextChapter = activeIdx < chapters.length - 1 ? chapters[activeIdx + 1] : null;
  const progressPct = Math.round(((activeIdx + 1) / Math.max(1, chapters.length)) * 100);

  return (
    <div
      data-testid="rust-lesson-stage"
      data-lesson-chapter={activeChapter.id}
      className="space-y-4 max-w-[1060px] w-full mx-auto"
    >
      {/* Whisper-Thin Progress Hairline */}
      <div className="h-[2px] w-full bg-white/[0.05] rounded-full overflow-hidden" aria-hidden="true">
        <div
          className="h-full transition-all duration-300"
          style={{ width: `${progressPct}%`, backgroundColor: 'var(--course-accent)' }}
        />
      </div>

      {/* Horizontal Chapter Rail */}
      <nav
        aria-label="Rust lesson chapters"
        role="tablist"
        className="flex items-center gap-1 overflow-x-auto pb-1.5 border-b border-white/[0.07]"
      >
        {chapters.map((ch) => {
          const isSelected = ch.id === activeChapter.id;
          const isDone = completedChapters.has(ch.id);
          return (
            <button
              key={ch.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-testid={`rust-lesson-chapter-${ch.id}`}
              onClick={() => goToChapter(ch.id)}
              className={`px-3 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                isSelected
                  ? 'bg-white/[0.1] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/[0.04]'
              }`}
            >
              {isDone && !isSelected && (
                <Check className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
              )}
              <span>{ch.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Pinned Running Anchor Goal */}
      {anchorGoal && (
        <div
          data-testid="lesson-anchor-goal"
          className="rounded-xl bg-white/[0.025] border border-white/[0.07] px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--text-secondary)] max-w-3xl"
        >
          <span className="font-mono font-semibold text-sky-200 px-2 py-0.5 rounded-md bg-sky-500/12 border border-sky-400/25 shrink-0">
            {anchorGoal.target}
          </span>
          <span className="truncate sm:whitespace-normal">{anchorGoal.summary}</span>
        </div>
      )}

      {/* Single Active Chapter Stage */}
      {activeChapter.id === 'concepts' && rustConceptSeq && (
        <div data-testid="rust-visual-concept-stage">
          <ConceptSequenceBridgeCard
            key={rustConceptSeq.moduleId}
            sequence={rustConceptSeq}
            onComplete={() => markChapterDone('concepts')}
            onPendingChange={handleConceptsPendingChange}
          />
        </div>
      )}

      {activeChapter.id === 'syntax' && (
        <GuidedConceptBriefing
          lesson={lesson}
          masteryStats={masteryStats}
          defaultCollapsed={false}
          justLoadedKey={justLoadedKey}
          onLoadStarterClick={handleLessonStarterClick}
          onLoadPracticeCode={handleLessonPracticeCode}
          onPrefetchCode={onPrefetchCode}
          onOpenFullGlossary={onOpenFullGlossary}
        />
      )}

      {activeChapter.id === 'bit-lab' && hasBitLab && (
        <section aria-label="Interactive Bit Lab" className="space-y-2">
          <Suspense
            fallback={
              <div className="rounded-xl border border-[var(--border-subtle)] bg-black/20 p-4 text-xs font-mono text-[var(--text-muted)]">
                Loading interactive bit lab…
              </div>
            }
          >
            {isIeeeBitLesson ? (
              <LazyIeee754BitLab
                key={`ieee-${lesson.id}`}
                initialPresetId={getIeeePresetIdForLesson(lesson.id)}
              />
            ) : (
              <LazyRustBitwiseLab
                key={`rust-bit-${lesson.id}`}
                initialMode={lesson.id === 6 ? 'cast' : 'bitwise'}
                castOnly={lesson.id === 6}
              />
            )}
          </Suspense>
        </section>
      )}

      {/* Bottom Navigation Row */}
      <div className="flex items-center justify-between gap-4 flex-wrap pt-2 border-t border-[var(--border-subtle)]">
        <div>
          {prevChapter && (
            <button
              type="button"
              data-testid="rust-lesson-prev-chapter-btn"
              onClick={() => setChapterId(prevChapter.id)}
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2.5 flex-wrap justify-end">
          {nextChapter ? (
            <>
              <button
                type="button"
                data-testid="rust-start-practice-btn"
                onClick={() => onStartPractice?.()}
                className="px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <span>Skip to Practice</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              {activeChapter.id === 'concepts' && conceptsPending ? (
                <button
                  type="button"
                  data-testid="rust-lesson-next-chapter-btn"
                  onClick={() => goToChapter(nextChapter.id)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] border border-white/[0.08] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <span>Skip to {nextChapter.shortLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="rust-lesson-next-chapter-btn"
                  onClick={() => goToChapter(nextChapter.id)}
                  style={{ backgroundColor: 'var(--course-accent)', color: '#FFFFFF' }}
                  className="tactile-primary px-5 py-2 rounded-xl hover:brightness-110 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-all"
                >
                  <span>Continue to {nextChapter.shortLabel}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              data-testid="rust-start-practice-btn"
              onClick={() => onStartPractice?.()}
              style={{ backgroundColor: 'var(--course-accent)', color: '#FFFFFF' }}
              className="tactile-primary px-5 py-2 rounded-xl hover:brightness-110 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-all"
            >
              <span>Start Practice Steps</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
});
