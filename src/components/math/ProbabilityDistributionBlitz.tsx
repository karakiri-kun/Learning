import { memo, useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Flame, RefreshCw, RotateCcw, XCircle, Zap } from 'lucide-react';
import {
  DISTRIBUTION_BLITZ_ITEMS,
  type DistributionBlitzItem,
} from '../../data/courses/probability/cramLessonsData';
import type { CourseId } from '../../types/course';
import {
  loadCramBktStore,
  recordBktAttemptInStore,
  saveCramBktStore,
} from '../../utils/math/cramBktMastery';
import {
  buildProceduralBlitzDeck,
  type ProceduralBlitzItem,
} from '../../utils/math/proceduralBlitzGenerator';
import { MathFormula } from './MathFormula';

type BlitzDeckItem = DistributionBlitzItem | ProceduralBlitzItem;

function isProceduralBlitzItem(item: BlitzDeckItem): item is ProceduralBlitzItem {
  return 'conceptId' in item && typeof item.conceptId === 'string';
}

function highlightCueWords(prompt: string, cueWords: readonly string[], reveal: boolean) {
  if (!reveal || cueWords.length === 0) return prompt;
  const escaped = cueWords.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = prompt.split(regex);
  return parts.map((part, idx) =>
    cueWords.some((w) => w.toLowerCase() === part.toLowerCase()) ? (
      <mark key={idx} className="px-1 py-0.5 rounded bg-emerald-500/25 text-emerald-200 font-medium">
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

function shuffleStrings(items: readonly string[]): string[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function shuffleItems(items: readonly DistributionBlitzItem[]): DistributionBlitzItem[] {
  const copy = items.map((item) => ({ ...item, choices: shuffleStrings(item.choices) }));
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const ProbabilityDistributionBlitz = memo(function ProbabilityDistributionBlitz({
  courseId = 'probability',
  items = DISTRIBUTION_BLITZ_ITEMS,
  title = 'Spot the Distribution Blitz',
  description = 'Read 1-sentence disguised exam prompts with zero chapter hints and pick the right model. Cue words light up right inside the prompt after each pick.',
  isActive = true,
  onActivePhaseChange,
}: {
  courseId?: CourseId;
  items?: readonly DistributionBlitzItem[];
  title?: string;
  description?: string;
  isActive?: boolean;
  onActivePhaseChange?: (active: boolean) => void;
}) {
  const [mode, setMode] = useState<'procedural' | 'curated'>('procedural');
  const [blitzSeed, setBlitzSeed] = useState<number>(() => (Date.now() % 8999) + 1000);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'summary'>('ready');
  const [deck, setDeck] = useState<BlitzDeckItem[]>(() => [...items]);
  const [idx, setIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [missed, setMissed] = useState<BlitzDeckItem[]>([]);

  useEffect(() => {
    if (phase !== 'playing' || !isActive) return;
    const t = window.setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [isActive, phase]);

  useEffect(() => {
    onActivePhaseChange?.(phase === 'playing' && isActive);
  }, [isActive, onActivePhaseChange, phase]);

  useEffect(() => {
    if (phase === 'playing' && secondsLeft === 0) {
      setPhase('summary');
    }
  }, [phase, secondsLeft]);

  const current = deck[idx] ?? null;

  const startBlitz = (overrideMode?: 'procedural' | 'curated') => {
    const activeMode = overrideMode ?? mode;
    const nextSeed = ((blitzSeed * 41 + Date.now() + 17) % 8999) + 1000;
    setBlitzSeed(nextSeed);
    const nextDeck: BlitzDeckItem[] =
      activeMode === 'procedural'
        ? buildProceduralBlitzDeck({ courseId, seed: nextSeed, count: Math.max(12, items.length) })
        : shuffleItems(items);
    setDeck(nextDeck);
    setIdx(0);
    setSecondsLeft(60);
    setPicked(null);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setMissed([]);
    setPhase('playing');
  };

  const handlePick = (choice: string) => {
    if (!current || picked !== null) return;
    setPicked(choice);
    const isCorrect = choice === current.correctModel;
    if (isProceduralBlitzItem(current)) {
      const nextBkt = recordBktAttemptInStore(loadCramBktStore(), {
        conceptId: current.conceptId,
        stageId: current.stageId,
        isCorrect,
        isNumericInput: false,
      });
      saveCramBktStore(nextBkt);
    }
    if (isCorrect) {
      setScore((s) => s + 1);
      setStreak((st) => {
        const next = st + 1;
        setBestStreak((b) => Math.max(b, next));
        return next;
      });
    } else {
      setStreak(0);
      setMissed((prev) => [...prev, current]);
    }
  };

  const handleNext = () => {
    if (idx + 1 < deck.length) {
      setIdx((i) => i + 1);
      setPicked(null);
    } else {
      setPhase('summary');
    }
  };

  useEffect(() => {
    if (!isActive || phase !== 'playing' || !current) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (picked === null) {
        const num = Number(e.key) - 1;
        if (num >= 0 && num < current.choices.length) {
          handlePick(current.choices[num]);
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const attempted = useMemo(
    () => (phase === 'summary' ? score + missed.length : idx + (picked ? 1 : 0)),
    [idx, missed.length, phase, picked, score]
  );

  if (phase === 'ready') {
    const promptCount = mode === 'procedural' ? Math.max(12, items.length) : items.length;
    return (
      <div data-testid="distribution-blitz-ready" className="rounded-xl bg-[var(--surface-elevated)] p-5 space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>60-Second Exam Recognition Game</span>
            </div>
            <div
              data-testid="blitz-mode-toggle"
              className="inline-flex rounded-md bg-white/[0.04] border border-[var(--border-subtle)] p-0.5 text-[11px]"
            >
              <button
                type="button"
                data-testid="blitz-mode-procedural-btn"
                aria-pressed={mode === 'procedural'}
                onClick={() => setMode('procedural')}
                className={`px-2.5 py-1 rounded font-medium transition-colors whitespace-nowrap ${
                  mode === 'procedural'
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'text-[var(--text-muted)] hover:text-white'
                }`}
              >
                New Numbers
              </button>
              <button
                type="button"
                data-testid="blitz-mode-curated-btn"
                aria-pressed={mode === 'curated'}
                onClick={() => setMode('curated')}
                className={`px-2.5 py-1 rounded font-medium transition-colors whitespace-nowrap ${
                  mode === 'curated'
                    ? 'bg-white/[0.12] text-white'
                    : 'text-[var(--text-muted)] hover:text-white'
                }`}
              >
                Original
              </button>
            </div>
          </div>
          <h3 className="text-lg font-semibold text-[var(--text-primary)]">
            {title}
          </h3>
          <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
            {mode === 'procedural'
              ? 'Generates freshly parameterized exam prompts on-site every run, weighted toward your lowest-mastery concepts. Cue words light up inside each prompt after you pick.'
              : description}
          </p>
        </div>
        <button
          type="button"
          data-testid="start-distribution-blitz-btn"
          onClick={() => startBlitz()}
          style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
          className="px-4 py-2.5 rounded-md text-xs font-semibold hover:brightness-110 inline-flex items-center gap-1.5"
        >
          <Zap className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Start 60s Blitz ({promptCount} {mode === 'procedural' ? 'Fresh' : ''} Prompts)</span>
        </button>
      </div>
    );
  }

  if (phase === 'summary') {
    const pct = attempted > 0 ? Math.round((score / attempted) * 100) : 0;
    return (
      <div data-testid="distribution-blitz-summary" className="space-y-4">
        <div className="rounded-xl bg-[var(--surface-elevated)] p-5 flex items-center justify-between gap-4 flex-wrap">
          <div className="space-y-1">
            <div className="text-xs font-mono text-[var(--text-muted)]">60s Recognition Blitz Complete</div>
            <div className="text-xl font-semibold text-[var(--text-primary)] tabular-nums">
              {score}/{attempted} spotted ({pct}%) · Best streak: {bestStreak}
            </div>
          </div>
          <button
            type="button"
            data-testid="blitz-play-again-btn"
            onClick={() => startBlitz()}
            className="px-3.5 py-2 rounded-md text-xs font-medium text-white bg-white/[0.08] hover:bg-white/[0.14] inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{mode === 'procedural' ? 'New Numbers Run' : 'Play Again'}</span>
          </button>
        </div>

        {missed.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-mono text-amber-300">Models to Review ({missed.length})</div>
            <div className="space-y-2">
              {missed.map((item) => (
                <div key={item.id} className="rounded-xl bg-[var(--surface-elevated)] p-3.5 space-y-1.5 text-xs">
                  <div className="font-semibold text-emerald-300">{item.correctModel}</div>
                  <p className="text-[var(--text-secondary)]">
                    {highlightCueWords(item.prompt, item.cueWords, true)}
                  </p>
                  <p className="text-[var(--text-muted)]">{item.why}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!current) return null;

  return (
    <div data-testid="distribution-blitz-active" className="space-y-4">
      <div className="flex items-center justify-between gap-3 text-xs font-mono tabular-nums">
        <div className="flex items-center gap-2 text-[var(--text-secondary)]">
          <span style={{ color: 'var(--course-accent)' }}>
            {idx + 1}/{deck.length}
          </span>
          <span aria-hidden="true" className="opacity-40">·</span>
          <span>Score {score}</span>
          {streak >= 2 && (
            <span className="inline-flex items-center gap-1 text-amber-300">
              <Flame className="w-3 h-3" aria-hidden="true" />
              {streak} streak
            </span>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          {mode === 'procedural' && (
            <button
              type="button"
              data-testid="blitz-reroll-deck-btn"
              onClick={() => startBlitz('procedural')}
              className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-sans font-medium text-[var(--text-secondary)] hover:text-white inline-flex items-center gap-1 transition-colors"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>Fresh Deck</span>
            </button>
          )}
          <span className={`inline-flex items-center gap-1 ${secondsLeft <= 10 ? 'text-rose-300' : 'text-[var(--text-primary)]'}`}>
            <Clock className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            <span>{secondsLeft}s</span>
          </span>
          <button
            type="button"
            onClick={() => setPhase('summary')}
            className="text-[var(--text-muted)] hover:text-white underline underline-offset-2"
          >
            Finish
          </button>
        </div>
      </div>

      <div className="rounded-xl bg-[var(--surface-elevated)] p-5 space-y-4">
        <p data-testid="blitz-active-prompt" className="text-[15px] text-[var(--text-primary)] leading-relaxed">
          {highlightCueWords(current.prompt, current.cueWords, picked !== null)}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {current.choices.map((choice, cIdx) => {
            const isCorrect = choice === current.correctModel;
            const isChosen = picked === choice;
            return (
              <button
                key={choice}
                type="button"
                disabled={picked !== null}
                onClick={() => handlePick(choice)}
                className={`text-left px-3.5 py-2.5 rounded-md border text-[13px] font-medium transition-colors ${
                  picked !== null
                    ? isCorrect
                      ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-100'
                      : isChosen
                        ? 'bg-rose-500/15 border-rose-500/45 text-rose-100'
                        : 'bg-white/[0.02] border-[var(--border-subtle)] text-[var(--text-muted)]'
                    : 'bg-white/[0.04] border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-white/[0.09]'
                }`}
              >
                <span className="font-mono text-[var(--text-muted)] mr-2">{cIdx + 1}.</span>
                {choice}
              </button>
            );
          })}
        </div>

        {picked !== null && (
          <div className="animate-pop pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
            <div className="flex items-start gap-2 text-[13px]">
              {picked === current.correctModel ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span className="text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">{current.correctModel}:</strong> {current.why}
              </span>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[var(--surface-panel)] text-xs overflow-x-auto">
              <MathFormula formulaId={current.formulaId} expression={current.formulaFallback} />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleNext}
                style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
                className="px-4 py-1.5 rounded-md text-xs font-semibold hover:brightness-110 inline-flex items-center gap-1.5"
              >
                <span>{idx + 1 < deck.length ? 'Next Prompt (Enter)' : 'View Results'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
