import { MessageSquare, Send, Square, Trash2 } from 'lucide-react';
import { memo, useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  formatLocalAiModelLabel,
  loadLocalAiConfig,
  streamLocalLlmChat,
} from '../../utils/ai/localLlmClient';
import {
  buildOpeningPracticeCoachMessages,
  type ChessOpeningPracticeTarget,
  type OpeningPracticeCoachChatTurn,
} from '../../utils/chess/chessOpeningPractice';
import { Button } from '../ui/Button';
import { StatusNotice } from '../ui/StatusNotice';
import { StructuredMarkdown } from '../ui/StructuredMarkdown';
import { SurfaceCard } from '../ui/SurfaceCard';

export interface ChessOpeningCoachChatProps {
  target: ChessOpeningPracticeTarget;
  currentFen: string;
  playedSans: readonly string[];
  evalCp: number | null;
  repCount: number;
  targetReps: number;
}

const QUICK_ASK_CHIPS = [
  'Explain this position',
  'My main plan here?',
  'Critique my last move',
  'Key traps to avoid',
] as const;

export const ChessOpeningCoachChat = memo(function ChessOpeningCoachChat({
  target,
  currentFen,
  playedSans,
  evalCp,
  repCount,
  targetReps,
}: ChessOpeningCoachChatProps) {
  const [turns, setTurns] = useState<OpeningPracticeCoachChatTurn[]>([]);
  const [draft, setDraft] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modelLabel, setModelLabel] = useState(() =>
    formatLocalAiModelLabel(loadLocalAiConfig())
  );
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTurns([]);
    setStreamingText('');
    setErrorMsg(null);
  }, [target.eco, target.openingName, target.userColor]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns, streamingText]);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const handleClear = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setTurns([]);
    setStreamingText('');
    setErrorMsg(null);
  }, []);

  const sendQuestion = useCallback(
    async (rawQuestion: string) => {
      const question = rawQuestion.trim();
      if (!question || isStreaming) return;

      const config = loadLocalAiConfig();
      setModelLabel(formatLocalAiModelLabel(config));
      setErrorMsg(null);

      const userTurn: OpeningPracticeCoachChatTurn = { role: 'user', content: question };
      const priorHistory = turns;
      setTurns((prev) => [...prev, userTurn]);
      setDraft('');
      setStreamingText('');
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      const messages = buildOpeningPracticeCoachMessages({
        target,
        currentFen,
        playedSans,
        evalCp,
        repCount,
        targetReps,
        chatHistory: priorHistory,
        userQuestion: question,
      });

      let accumulated = '';
      try {
        const result = await streamLocalLlmChat({
          config,
          messages,
          signal: controller.signal,
          onToken: (visibleAccumulated) => {
            accumulated = visibleAccumulated;
            setStreamingText(visibleAccumulated);
          },
        });
        if (!result.ok) {
          setErrorMsg(result.error);
          return;
        }
        const finalContent = (result.text || accumulated).trim();
        if (finalContent) {
          setTurns((prev) => [...prev, { role: 'assistant', content: finalContent }]);
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          const message =
            err instanceof Error ? err.message : 'Unable to reach the local AI coach.';
          setErrorMsg(message);
        } else if (accumulated.trim()) {
          setTurns((prev) => [...prev, { role: 'assistant', content: accumulated.trim() }]);
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setStreamingText('');
        setIsStreaming(false);
      }
    },
    [currentFen, evalCp, isStreaming, playedSans, repCount, target, targetReps, turns]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if ((e.key === 'Enter' && !e.shiftKey) || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        void sendQuestion(draft);
      }
    },
    [draft, sendQuestion]
  );

  return (
    <SurfaceCard className="flex flex-col h-full p-3 gap-2.5">
      <div className="flex items-center justify-between gap-2 border-b border-subtle pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="h-4 w-4 shrink-0 text-accent" />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-ink-primary truncate">
              AI Opening Coach
            </h3>
            <p className="text-xs text-ink-muted truncate">{modelLabel}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {isStreaming && (
            <Button variant="secondary" size="sm" onClick={handleStop}>
              <Square className="h-3 w-3" />
              <span>Stop</span>
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClear}
            disabled={turns.length === 0 && !isStreaming}
            aria-label="Clear coach chat"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUICK_ASK_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={isStreaming}
            onClick={() => void sendQuestion(chip)}
            className="rounded-full border border-subtle bg-surface-elevated/60 px-2.5 py-1 text-xs text-ink-secondary transition hover:border-accent/50 hover:text-ink-primary disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      {errorMsg && (
        <StatusNotice
          message={errorMsg}
          tone="error"
          onDismiss={() => setErrorMsg(null)}
        />
      )}

      <div
        ref={scrollRef}
        className="flex-1 min-h-56 overflow-y-auto space-y-2.5 pr-1 text-xs"
      >
        {turns.length === 0 && !streamingText && (
          <p className="rounded-lg border border-dashed border-subtle bg-surface-canvas/60 p-3 text-ink-muted">
            Ask a question about the current board position. Every reply is grounded in the live{' '}
            <span className="font-mono text-ink-secondary">chess.js</span> state and engine eval.
          </p>
        )}

        {turns.map((turn, idx) => (
          <div
            key={`${turn.role}-${idx}`}
            className={
              turn.role === 'user'
                ? 'ml-auto w-fit max-w-full rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-ink-primary'
                : 'rounded-lg border border-subtle bg-surface-elevated/50 px-3 py-2 text-ink-primary'
            }
          >
            {turn.role === 'user' ? (
              <p className="whitespace-pre-wrap">{turn.content}</p>
            ) : (
              <StructuredMarkdown content={turn.content} />
            )}
          </div>
        ))}

        {streamingText && (
          <div className="rounded-lg border border-subtle bg-surface-elevated/50 px-3 py-2 text-ink-primary">
            <StructuredMarkdown content={streamingText} />
          </div>
        )}
      </div>

      <div className="flex items-end gap-2 border-t border-subtle pt-2">
        <textarea
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isStreaming}
          placeholder="Ask about plans, candidate moves, or traps… (Enter to send)"
          aria-label="Ask AI Opening Coach"
          className="flex-1 resize-none rounded-lg border border-subtle bg-surface-canvas px-3 py-2 text-xs text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none disabled:opacity-50"
        />
        <Button
          variant="primary"
          size="sm"
          disabled={isStreaming || !draft.trim()}
          onClick={() => void sendQuestion(draft)}
        >
          <Send className="h-3.5 w-3.5" />
          <span>Send</span>
        </Button>
      </div>
    </SurfaceCard>
  );
});
