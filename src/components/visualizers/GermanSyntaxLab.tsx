import { lazy, memo, Suspense, useEffect, useMemo, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  FoldHorizontal,
  Mic,
  Square,
  UnfoldHorizontal,
  Volume2,
} from 'lucide-react';
import { SurfaceCard } from '../ui/SurfaceCard';
import {
  SYNTAX_SENTENCES,
  groupFoldableTokens,
  type SyntaxToken,
} from '../../data/courses/germanReading/germanSyntaxLabData';
import type { FsrsDeck } from '../../types/fsrs';
import { makeFsrsCardKey } from '../../utils/fsrs/fsrsGradeMapper';
import { recordFsrsReviewEvent, subscribeFsrsDeck } from '../../utils/fsrs/fsrsRuntime';
import { loadFsrsDeckFromStorage } from '../../utils/fsrs/fsrsStorage';
import {
  isGermanSpeechSupported,
  speakGermanText,
  stopGermanSpeech,
} from '../../utils/germanSpeech';

const LazyGermanShadowingPanel = lazy(() =>
  import('../german/GermanShadowingPanel').then((m) => ({ default: m.GermanShadowingPanel })),
);
const LazyGermanCustomReaderModal = lazy(() =>
  import('../german/GermanCustomReaderModal').then((m) => ({ default: m.GermanCustomReaderModal })),
);

const TONE_CLASS_MAP: Readonly<Record<SyntaxToken['tone'], string>> = {
  sky: 'border-sky-500/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20',
  amber: 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20',
  emerald: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20',
  rose: 'border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20',
};

type SpeechMode = 'idle' | 'normal' | 'slow' | 'word';

interface GermanSyntaxLabProps {
  moduleId?: string;
}

/** Interactive German Satzklammer, Clause-Folding, Audio & FSRS Vocab Decoder. */
export const GermanSyntaxLab = memo(function GermanSyntaxLab({ moduleId }: GermanSyntaxLabProps) {
  const initialIdx = Math.max(0, SYNTAX_SENTENCES.findIndex((s) => s.moduleId === moduleId));
  const [sentenceIdx, setSentenceIdx] = useState<number>(initialIdx);
  const [tokenIdx, setTokenIdx] = useState<number>(0);
  const [folded, setFolded] = useState<boolean>(false);
  const [expandedGroups, setExpandedGroups] = useState<ReadonlySet<string>>(() => new Set());
  const [speechSupported, setSpeechSupported] = useState<boolean>(false);
  const [speechMode, setSpeechMode] = useState<SpeechMode>('idle');
  const [fsrsDeck, setFsrsDeck] = useState<FsrsDeck>(() => loadFsrsDeckFromStorage());
  const [showShadowing, setShowShadowing] = useState<boolean>(false);
  const [customReaderOpen, setCustomReaderOpen] = useState<boolean>(false);

  useEffect(() => {
    setSpeechSupported(isGermanSpeechSupported());
    setFsrsDeck(loadFsrsDeckFromStorage());
    const unsubscribe = subscribeFsrsDeck((nextDeck) => setFsrsDeck(nextDeck));
    return () => {
      unsubscribe();
      stopGermanSpeech();
    };
  }, []);

  const activeSentence = SYNTAX_SENTENCES[sentenceIdx] ?? SYNTAX_SENTENCES[0];
  const activeToken = activeSentence.tokens[tokenIdx] ?? activeSentence.tokens[0];

  const renderItems = useMemo(
    () => groupFoldableTokens(activeSentence.tokens, folded, expandedGroups),
    [activeSentence.tokens, folded, expandedGroups],
  );

  const sentenceText = useMemo(
    () => activeSentence.tokens.map((t) => t.text).join(' '),
    [activeSentence.tokens],
  );

  const vocabItemId = `vocab:${activeSentence.id}:${tokenIdx}`;
  const vocabCardKey = makeFsrsCardKey('german-reading', vocabItemId);
  const isTrackedInFsrs = Boolean(fsrsDeck[vocabCardKey]);

  const handleSelectSentence = (idx: number): void => {
    stopGermanSpeech();
    setSpeechMode('idle');
    setSentenceIdx(idx);
    setTokenIdx(0);
    setExpandedGroups(new Set());
  };

  const handleToggleFold = (): void => {
    setFolded((prev) => !prev);
    setExpandedGroups(new Set());
  };

  const handleExpandGroup = (groupId: string, firstTokenIndex: number): void => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      next.add(groupId);
      return next;
    });
    setTokenIdx(firstTokenIndex);
  };

  const handleSpeakSentence = (mode: 'normal' | 'slow'): void => {
    if (speechMode === mode) {
      stopGermanSpeech();
      setSpeechMode('idle');
      return;
    }
    const rate = mode === 'slow' ? 0.72 : 0.95;
    const started = speakGermanText(sentenceText, {
      rate,
      onEnd: () => setSpeechMode('idle'),
    });
    setSpeechMode(started ? mode : 'idle');
  };

  const handleSpeakWord = (): void => {
    if (speechMode === 'word') {
      stopGermanSpeech();
      setSpeechMode('idle');
      return;
    }
    const started = speakGermanText(activeToken.text, {
      rate: 0.9,
      onEnd: () => setSpeechMode('idle'),
    });
    setSpeechMode(started ? 'word' : 'idle');
  };

  const handleSaveToFsrs = (): void => {
    const nextDeck = recordFsrsReviewEvent({
      courseId: 'german-reading',
      itemId: vocabItemId,
      rating: 2,
      force: true,
    });
    setFsrsDeck(nextDeck);
  };

  return (
    <SurfaceCard elevation="panel" padding="none" data-testid="german-syntax-lab" className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-mono uppercase tracking-wider text-ink-muted">
            Clause &amp; Case Decoder
          </div>
          <div className="text-xs text-ink-secondary">
            Fold nested clauses to see the core spine, or tap any word to inspect &amp; capture
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="german-fold-spine-btn"
            aria-pressed={folded}
            onClick={handleToggleFold}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              folded
                ? 'bg-surface-interactive border-strong text-ink-primary'
                : 'bg-surface-elevated border-subtle text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {folded ? <UnfoldHorizontal className="w-3.5 h-3.5" /> : <FoldHorizontal className="w-3.5 h-3.5" />}
            {folded ? 'Expand All Clauses' : 'Fold to Core Spine'}
          </button>

          {speechSupported && (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                data-testid="german-tts-btn"
                aria-pressed={speechMode === 'normal'}
                onClick={() => handleSpeakSentence('normal')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  speechMode === 'normal'
                    ? 'bg-surface-interactive border-strong text-ink-primary'
                    : 'bg-surface-elevated border-subtle text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {speechMode === 'normal' ? <Square className="w-3 h-3" /> : <Volume2 className="w-3.5 h-3.5" />}
                Listen
              </button>
              <button
                type="button"
                data-testid="german-tts-slow-btn"
                aria-pressed={speechMode === 'slow'}
                onClick={() => handleSpeakSentence('slow')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  speechMode === 'slow'
                    ? 'bg-surface-interactive border-strong text-ink-primary'
                    : 'bg-surface-elevated border-subtle text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {speechMode === 'slow' ? <Square className="w-3 h-3" /> : <Volume2 className="w-3.5 h-3.5" />}
                Slow
              </button>
            </div>
          )}

          <button
            type="button"
            data-testid="german-shadowing-toggle-btn"
            aria-pressed={showShadowing}
            onClick={() => setShowShadowing((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              showShadowing
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                : 'bg-surface-elevated border-subtle text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            Shadow
          </button>

          <button
            type="button"
            data-testid="german-open-custom-reader-btn"
            onClick={() => setCustomReaderOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border bg-surface-elevated border-subtle text-ink-secondary hover:text-ink-primary transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            BYO Passage
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Sample German sentences">
        {SYNTAX_SENTENCES.map((sent, idx) => {
          const active = idx === sentenceIdx;
          return (
            <button
              key={sent.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelectSentence(idx)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors border cursor-pointer ${
                active
                  ? 'bg-surface-interactive border-strong text-ink-primary'
                  : 'bg-surface-elevated border-subtle text-ink-muted hover:text-ink-primary'
              }`}
            >
              {sent.topicLabel}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 py-2" aria-label="Interactive German sentence tokens">
        {renderItems.map((item) => {
          if (item.kind === 'fold') {
            return (
              <button
                key={`${activeSentence.id}-${item.groupId}`}
                type="button"
                data-testid={`ger-fold-group-${item.startIndex}`}
                onClick={() => handleExpandGroup(item.groupId, item.startIndex)}
                className="px-3 py-2 rounded-xl border border-dashed border-strong bg-surface-elevated text-ink-secondary hover:text-ink-primary hover:bg-surface-interactive transition-colors text-xs font-mono cursor-pointer"
                title="Expand collapsed clause group"
              >
                [+ {item.label} ({item.tokens.length})]
              </button>
            );
          }

          const { token: tok, index: idx } = item;
          return (
            <button
              key={`${activeSentence.id}-${tok.text}-${idx}`}
              type="button"
              data-testid={`ger-token-${idx}`}
              aria-pressed={idx === tokenIdx}
              onClick={() => setTokenIdx(idx)}
              className={`px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${TONE_CLASS_MAP[tok.tone]} ${
                idx === tokenIdx ? 'ring-2 ring-white/40 scale-[1.02]' : 'opacity-85'
              }`}
            >
              <div className="text-sm font-semibold leading-tight">{tok.text}</div>
              <div className="text-[11px] font-mono opacity-85 mt-0.5">{tok.caseTag}</div>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-subtle bg-surface-elevated p-3.5 space-y-2.5" data-testid="ger-token-inspector">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-sm font-semibold text-ink-primary">
              <span className="font-mono">{activeToken.text}</span>
              <span className="text-ink-muted font-normal"> · {activeToken.role}</span>
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-md border border-subtle bg-surface-canvas text-ink-secondary">
              {activeToken.caseTag}
            </span>
            {activeToken.lemma && (
              <span
                data-testid="ger-token-lemma"
                className="text-[11px] font-mono px-2 py-0.5 rounded-md border border-subtle bg-surface-canvas text-ink-muted"
              >
                Lemma: {activeToken.lemma}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {speechSupported && (
              <button
                type="button"
                data-testid="german-word-tts-btn"
                aria-label={`Pronounce ${activeToken.text}`}
                onClick={handleSpeakWord}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border border-subtle bg-surface-canvas text-ink-secondary hover:text-ink-primary transition-colors cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Say
              </button>
            )}

            <button
              type="button"
              data-testid="german-fsrs-capture-btn"
              onClick={handleSaveToFsrs}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                isTrackedInFsrs
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-strong bg-surface-interactive text-ink-primary hover:bg-surface-canvas'
              }`}
            >
              {isTrackedInFsrs ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5" />
                  Tracked in FSRS
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Save to FSRS
                </>
              )}
            </button>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">{activeToken.rule}</p>

        <div className="pt-2 border-t border-subtle text-xs text-ink-muted">
          Translation: <span className="text-ink-primary font-medium">{activeSentence.translation}</span>
        </div>
      </div>

      {showShadowing && (
        <Suspense fallback={<div className="text-xs font-mono text-ink-muted py-2">Loading Shadowing Lab…</div>}>
          <LazyGermanShadowingPanel targetSentence={sentenceText} compact />
        </Suspense>
      )}

      {customReaderOpen && (
        <Suspense fallback={null}>
          <LazyGermanCustomReaderModal isOpen={customReaderOpen} onClose={() => setCustomReaderOpen(false)} />
        </Suspense>
      )}
    </SurfaceCard>
  );
});
