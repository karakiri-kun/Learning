import { Sparkles, Square as StopIcon } from 'lucide-react';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  LOCAL_AI_CONFIG_CHANGED_EVENT,
  formatLocalAiModelLabel,
  loadLocalAiConfig,
  saveLocalAiConfig,
  type LocalChatMessage,
} from '../../utils/ai/localLlmClient';
import { streamChessCoachResponse } from '../../utils/chess/chessCoachClient';
import { Button } from '../ui/Button';
import { SurfaceCard } from '../ui/SurfaceCard';

export interface ChessCoachCardProps {
  title: string;
  actionLabel: string;
  getMessages: () => LocalChatMessage[];
  resetKey?: string | number;
  compact?: boolean;
}

function getActiveModelLabel(): string {
  return formatLocalAiModelLabel(loadLocalAiConfig());
}

export const ChessCoachCard = memo(function ChessCoachCard({
  title,
  actionLabel,
  getMessages,
  resetKey,
  compact = false,
}: ChessCoachCardProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [modelLabel, setModelLabel] = useState(() => getActiveModelLabel());
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setText('');
    setError(null);
    setModelLabel(getActiveModelLabel());
  }, [resetKey]);

  useEffect(() => {
    const syncLabel = () => setModelLabel(getActiveModelLabel());
    window.addEventListener(LOCAL_AI_CONFIG_CHANGED_EVENT, syncLabel);
    window.addEventListener('storage', syncLabel);
    return () => {
      window.removeEventListener(LOCAL_AI_CONFIG_CHANGED_EVENT, syncLabel);
      window.removeEventListener('storage', syncLabel);
    };
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, []);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const handleAskCoach = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setText('');
    setError(null);
    setIsStreaming(true);

    try {
      const messages = getMessages();
      const res = await streamChessCoachResponse(messages, {
        signal: controller.signal,
        onDelta: (accumulated) => {
          setText(accumulated);
        },
      });
      setModelLabel(res.modelLabel);
      if (!res.ok) {
        setError(res.error);
      } else {
        setText(res.text);
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setError(err instanceof Error ? err.message : 'Unable to reach local Gemma coach.');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsStreaming(false);
      }
    }
  }, [getMessages]);

  return (
    <SurfaceCard className={compact ? 'p-3 space-y-2' : 'p-4 space-y-2.5'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-xs font-semibold text-ink-primary truncate">{title}</h3>
          <span className="shrink-0 rounded-full border border-subtle bg-surface-base/70 px-2 py-0.5 font-mono text-[11px] text-ink-muted">
            {modelLabel}
          </span>
        </div>
        {isStreaming ? (
          <Button variant="ghost" size="sm" onClick={handleStop}>
            <StopIcon className="w-3 h-3" aria-hidden="true" />
            <span>Stop</span>
          </Button>
        ) : (
          <Button variant="secondary" size="sm" onClick={handleAskCoach}>
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{actionLabel}</span>
          </Button>
        )}
      </div>

      {text && (
        <div className="text-sm leading-relaxed text-ink-secondary whitespace-pre-wrap">
          {text}
        </div>
      )}

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs leading-relaxed text-ink-muted">
            {error}
          </p>
          {loadLocalAiConfig().mode === 'local' && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                saveLocalAiConfig({ ...loadLocalAiConfig(), mode: 'webgpu' });
                void handleAskCoach();
              }}
            >
              Switch to Browser WebGPU
            </Button>
          )}
        </div>
      )}
    </SurfaceCard>
  );
});
