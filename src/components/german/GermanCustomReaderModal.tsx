import { memo, useEffect, useMemo, useState } from 'react';
import {
  BookmarkCheck, BookmarkPlus, BookOpen, FoldHorizontal, Mic, Plus,
  Save, Sparkles, Square, Trash2, UnfoldHorizontal, Volume2, X,
} from 'lucide-react';
import type { SyntaxToken } from '../../data/courses/germanReading/germanSyntaxLabData';
import type { FsrsDeck } from '../../types/fsrs';
import { makeFsrsCardKey } from '../../utils/fsrs/fsrsGradeMapper';
import { recordFsrsReviewEvent, subscribeFsrsDeck } from '../../utils/fsrs/fsrsRuntime';
import { loadFsrsDeckFromStorage } from '../../utils/fsrs/fsrsStorage';
import { groupFoldableTokens } from '../../utils/germanClauseFold';
import { isGermanSpeechSupported, speakGermanText, stopGermanSpeech } from '../../utils/germanSpeech';
import {
  analyzeGermanSentenceTokens, deleteCustomPassage, FREUD_SAMPLE_PASSAGE,
  loadCustomPassages, MAX_CUSTOM_PASSAGE_CHARS, MAX_CUSTOM_PASSAGES,
  saveCustomPassage, segmentGermanSentences, type GermanCustomPassage,
} from '../../utils/german/customPassageStore';
import { GermanShadowingPanel } from './GermanShadowingPanel';

const TONE_CLASS_MAP: Readonly<Record<SyntaxToken['tone'], string>> = {
  sky: 'border-sky-500/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20',
  amber: 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20',
  emerald: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20',
  rose: 'border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20',
};

interface GermanCustomReaderModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

export const GermanCustomReaderModal = memo(function GermanCustomReaderModal({
  isOpen,
  onClose,
}: GermanCustomReaderModalProps) {
  const [passages, setPassages] = useState<readonly GermanCustomPassage[]>(() => loadCustomPassages());
  const [activePassageId, setActivePassageId] = useState<string | undefined>(undefined);
  const [titleDraft, setTitleDraft] = useState('');
  const [textDraft, setTextDraft] = useState('');
  const [sentenceIdx, setSentenceIdx] = useState(0);
  const [tokenIdx, setTokenIdx] = useState(0);
  const [folded, setFolded] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<ReadonlySet<string>>(() => new Set());
  const [showShadowing, setShowShadowing] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [speechMode, setSpeechMode] = useState<'idle' | 'normal' | 'slow' | 'word'>('idle');
  const [fsrsDeck, setFsrsDeck] = useState<FsrsDeck>(() => loadFsrsDeckFromStorage());
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  useEffect(() => {
    setSpeechSupported(isGermanSpeechSupported());
    setFsrsDeck(loadFsrsDeckFromStorage());
    const unsubscribe = subscribeFsrsDeck((nextDeck) => setFsrsDeck(nextDeck));
    return () => {
      unsubscribe();
      stopGermanSpeech();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setPassages(loadCustomPassages());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      stopGermanSpeech();
    };
  }, [isOpen, onClose]);

  const sentences = useMemo(() => segmentGermanSentences(textDraft), [textDraft]);
  const safeSentenceIdx = sentences.length > 0 ? Math.min(sentenceIdx, sentences.length - 1) : 0;
  const activeSentence = sentences[safeSentenceIdx] ?? '';

  const tokens = useMemo(() => analyzeGermanSentenceTokens(activeSentence), [activeSentence]);
  const safeTokenIdx = tokens.length > 0 ? Math.min(tokenIdx, tokens.length - 1) : 0;
  const activeToken = tokens[safeTokenIdx];

  const renderItems = useMemo(
    () => groupFoldableTokens(tokens, folded, expandedGroups),
    [tokens, folded, expandedGroups],
  );

  const lemmaKeyPart = (activeToken?.lemma ?? activeToken?.text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9äöüß]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const vocabItemId = `custom-vocab:${lemmaKeyPart || 'token'}`;
  const vocabCardKey = makeFsrsCardKey('german-reading', vocabItemId);
  const isTrackedInFsrs = Boolean(activeToken && fsrsDeck[vocabCardKey]);

  if (!isOpen) return null;

  const resetSelection = (): void => {
    stopGermanSpeech();
    setSpeechMode('idle');
    setSentenceIdx(0);
    setTokenIdx(0);
    setExpandedGroups(new Set());
    setSaveNotice(null);
  };

  const handleLoadFreud = (): void => {
    resetSelection();
    setActivePassageId(undefined);
    setTitleDraft(FREUD_SAMPLE_PASSAGE.title);
    setTextDraft(FREUD_SAMPLE_PASSAGE.text);
  };

  const handleNewPassage = (): void => {
    resetSelection();
    setActivePassageId(undefined);
    setTitleDraft('');
    setTextDraft('');
  };

  const handleSavePassage = (): void => {
    const result = saveCustomPassage({ id: activePassageId, title: titleDraft, text: textDraft });
    if (!result.saved) return;
    setPassages(result.passages);
    setActivePassageId(result.saved.id);
    setTitleDraft(result.saved.title);
    setTextDraft(result.saved.text);
    setSaveNotice(`Saved "${result.saved.title}" (${result.passages.length}/${MAX_CUSTOM_PASSAGES}).`);
  };

  const handleSelectSaved = (passage: GermanCustomPassage): void => {
    resetSelection();
    setActivePassageId(passage.id);
    setTitleDraft(passage.title);
    setTextDraft(passage.text);
  };

  const handleDeleteSaved = (id: string): void => {
    const next = deleteCustomPassage(id);
    setPassages(next);
    if (activePassageId === id) {
      setActivePassageId(undefined);
    }
  };

  const handleSpeak = (mode: 'normal' | 'slow' | 'word'): void => {
    if (speechMode === mode) {
      stopGermanSpeech();
      setSpeechMode('idle');
      return;
    }
    const text = mode === 'word' ? (activeToken?.text ?? '') : activeSentence;
    const rate = mode === 'slow' ? 0.75 : mode === 'word' ? 0.9 : 1.0;
    const started = speakGermanText(text, {
      rate,
      onEnd: () => setSpeechMode('idle'),
    });
    setSpeechMode(started ? mode : 'idle');
  };

  const handleSaveToFsrs = (): void => {
    if (!activeToken) return;
    const nextDeck = recordFsrsReviewEvent({
      courseId: 'german-reading',
      itemId: vocabItemId,
      rating: 2,
      force: true,
    });
    setFsrsDeck(nextDeck);
  };

  const handleExpandGroup = (groupId: string, firstTokenIndex: number): void => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      next.add(groupId);
      return next;
    });
    setTokenIdx(firstTokenIndex);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bring Your Own German Passage Reader"
      data-testid="german-custom-reader-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl border border-strong bg-surface-panel flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-subtle flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-4 h-4 shrink-0" style={{ color: 'var(--course-accent)' }} />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-ink-primary truncate">
                Bring Your Own Passage · German Reader &amp; Shadowing Lab
              </h2>
              <p className="text-xs text-ink-muted truncate">
                Paste any German text for Satzklammer folding, Lemma FSRS capture, de-DE TTS &amp; shadowing
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Custom German Reader"
            data-testid="german-custom-reader-close-btn"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-surface-elevated transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Passage Input + Controls */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="german-load-freud-btn"
                  onClick={handleLoadFreud}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-strong bg-surface-interactive text-ink-primary hover:bg-surface-elevated transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  Load Sample Freud Excerpt
                </button>
                <button
                  type="button"
                  onClick={handleNewPassage}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New
                </button>
              </div>
              <span className="text-[11px] font-mono text-ink-muted tabular-nums">
                {textDraft.length.toLocaleString()} / {MAX_CUSTOM_PASSAGE_CHARS.toLocaleString()} chars
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                data-testid="german-custom-title-input"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                placeholder="Optional title (e.g. Freud — Die Traumdeutung)"
                className="flex-1 rounded-lg border border-subtle bg-surface-canvas px-3 py-2 text-xs sm:text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-strong"
              />
              <button
                type="button"
                data-testid="german-custom-save-btn"
                disabled={!textDraft.trim()}
                onClick={handleSavePassage}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-subtle bg-surface-elevated text-ink-primary hover:bg-surface-interactive disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save Passage
              </button>
            </div>

            <textarea
              data-testid="german-custom-text-input"
              value={textDraft}
              maxLength={MAX_CUSTOM_PASSAGE_CHARS}
              onChange={(e) => {
                setTextDraft(e.target.value);
                setSentenceIdx(0);
                setTokenIdx(0);
                setExpandedGroups(new Set());
              }}
              rows={3}
              placeholder="Paste any German paragraph (Freud, Nietzsche, Kant, news, or academic paper)…"
              className="w-full rounded-xl border border-subtle bg-surface-canvas px-3 py-2.5 text-xs sm:text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-strong resize-y"
            />

            {saveNotice && (
              <p className="text-xs text-emerald-200/90">{saveNotice}</p>
            )}

            {passages.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                  Saved Passages ({passages.length}/{MAX_CUSTOM_PASSAGES})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {passages.map((p) => {
                    const selected = p.id === activePassageId;
                    return (
                      <div
                        key={p.id}
                        className={`inline-flex items-center gap-1 rounded-lg border text-xs ${
                          selected
                            ? 'bg-surface-interactive border-strong text-ink-primary'
                            : 'bg-surface-elevated border-subtle text-ink-secondary'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectSaved(p)}
                          className="px-2.5 py-1 text-left max-w-[200px] truncate hover:text-ink-primary cursor-pointer"
                        >
                          {p.title}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${p.title}`}
                          onClick={() => handleDeleteSaved(p.id)}
                          className="pr-2 py-1 text-ink-muted hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Segmented Sentence Analysis + Clause Folding + FSRS + Shadowing */}
          {sentences.length > 0 ? (
            <div className="rounded-xl border border-subtle bg-surface-elevated/50 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Segmented German sentences">
                  {sentences.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      role="tab"
                      aria-selected={idx === safeSentenceIdx}
                      onClick={() => {
                        stopGermanSpeech();
                        setSpeechMode('idle');
                        setSentenceIdx(idx);
                        setTokenIdx(0);
                        setExpandedGroups(new Set());
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                        idx === safeSentenceIdx
                          ? 'bg-surface-interactive border-strong text-ink-primary'
                          : 'bg-surface-canvas border-subtle text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      Sentence {idx + 1}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="custom-reader-fold-btn"
                    aria-pressed={folded}
                    onClick={() => {
                      setFolded((prev) => !prev);
                      setExpandedGroups(new Set());
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      folded
                        ? 'bg-surface-interactive border-strong text-ink-primary'
                        : 'bg-surface-canvas border-subtle text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    {folded ? <UnfoldHorizontal className="w-3.5 h-3.5" /> : <FoldHorizontal className="w-3.5 h-3.5" />}
                    {folded ? 'Expand Clauses' : 'Fold Core Spine'}
                  </button>

                  {speechSupported &&
                    (['normal', 'slow'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => handleSpeak(mode)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-subtle bg-surface-canvas text-ink-secondary hover:text-ink-primary cursor-pointer"
                      >
                        {speechMode === mode ? <Square className="w-3 h-3" /> : <Volume2 className="w-3.5 h-3.5" />}
                        {mode === 'normal' ? 'Listen' : 'Slow'}
                      </button>
                    ))}

                  <button
                    type="button"
                    data-testid="custom-reader-shadow-toggle"
                    aria-pressed={showShadowing}
                    onClick={() => setShowShadowing((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      showShadowing
                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                        : 'border-subtle bg-surface-canvas text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    Shadowing Lab
                  </button>
                </div>
              </div>

              {/* Token Bar */}
              <div className="flex flex-wrap items-center gap-2 py-1">
                {renderItems.map((item) => {
                  if (item.kind === 'fold') {
                    return (
                      <button
                        key={`custom-${item.groupId}`}
                        type="button"
                        onClick={() => handleExpandGroup(item.groupId, item.startIndex)}
                        className="px-3 py-2 rounded-xl border border-dashed border-strong bg-surface-canvas text-ink-secondary hover:text-ink-primary text-xs font-mono cursor-pointer"
                      >
                        [+ {item.label} ({item.tokens.length})]
                      </button>
                    );
                  }
                  const { token: tok, index: idx } = item;
                  return (
                    <button
                      key={`custom-${tok.text}-${idx}`}
                      type="button"
                      aria-pressed={idx === safeTokenIdx}
                      onClick={() => setTokenIdx(idx)}
                      className={`px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${TONE_CLASS_MAP[tok.tone]} ${
                        idx === safeTokenIdx ? 'ring-2 ring-white/40 scale-[1.02]' : 'opacity-85'
                      }`}
                    >
                      <div className="text-sm font-semibold leading-tight">{tok.text}</div>
                      <div className="text-[11px] font-mono opacity-85 mt-0.5">{tok.caseTag}</div>
                    </button>
                  );
                })}
              </div>

              {/* Token Lemma + FSRS Capture Inspector */}
              {activeToken && (
                <div className="rounded-xl border border-subtle bg-surface-canvas p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink-primary font-mono">{activeToken.text}</span>
                      <span className="text-xs text-ink-muted">· {activeToken.role}</span>
                      {activeToken.lemma && (
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-md border border-subtle bg-surface-elevated text-ink-secondary">
                          Lemma: {activeToken.lemma}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {speechSupported && (
                        <button
                          type="button"
                          onClick={() => handleSpeak('word')}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border border-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          Say
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid="custom-reader-fsrs-btn"
                        onClick={handleSaveToFsrs}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          isTrackedInFsrs
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                            : 'border-strong bg-surface-interactive text-ink-primary hover:bg-surface-elevated'
                        }`}
                      >
                        {isTrackedInFsrs ? <BookmarkCheck className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                        {isTrackedInFsrs ? 'Tracked in FSRS' : 'Save to FSRS'}
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-ink-secondary leading-relaxed">{activeToken.rule}</p>
                </div>
              )}

              {showShadowing && <GermanShadowingPanel targetSentence={activeSentence} compact />}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-subtle bg-surface-canvas/50 p-6 text-center space-y-2">
              <p className="text-sm text-ink-secondary">
                Paste any German passage above — or click <strong>Load Sample Freud Excerpt</strong> to try Satzklammer folding &amp; shadowing immediately.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
