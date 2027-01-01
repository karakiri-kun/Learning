import {
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Printer,
  RotateCcw,
  Sparkles,
  Square as StopIcon,
  X,
} from 'lucide-react';
import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { recordAiCapabilitySample } from '../../utils/ai/aiCapabilityMetrics';
import {
  LOCAL_AI_CONFIG_CHANGED_EVENT,
  formatLocalAiModelLabel,
  loadLocalAiConfig,
  saveLocalAiConfig,
  type LocalChatMessage,
} from '../../utils/ai/localLlmClient';
import {
  WEBGPU_STATUS_EVENT,
  type WebGpuLiveStatus,
} from '../../utils/ai/webGpuWorkerClient';
import { streamChessCoachResponse } from '../../utils/chess/chessCoachClient';
import {
  buildChessDossierMarkdown,
  type DossierMetaEntry,
} from '../../utils/chess/chessGoals';
import { Button } from '../ui/Button';
import { ModalDialog } from '../ui/ModalDialog';
import { StatusNotice } from '../ui/StatusNotice';
import { StructuredMarkdown } from '../ui/StructuredMarkdown';
import { SurfaceCard } from '../ui/SurfaceCard';

export interface ChessCoachCardProps {
  title: string;
  actionLabel: string;
  getMessages?: () => LocalChatMessage[];
  customGenerator?: (opts: { signal: AbortSignal; onDelta: (text: string) => void; onStatus: (message: string) => void }) => Promise<{ ok: true; text: string; modelLabel: string } | { ok: false; error: string; modelLabel: string }>;
  resetKey?: string | number;
  compact?: boolean;
  presentation?: 'inline' | 'modal';
  emphasis?: 'default' | 'focal';
  embeddedControls?: ReactNode;
  documentMeta?: ReadonlyArray<DossierMetaEntry>;
  downloadFileName?: string;
  initialText?: string;
  initialModelLabel?: string;
  activeDocumentId?: string | null;
  initialGeneratedAt?: string | null;
  onComplete?: (result: {
    text: string;
    modelLabel: string;
    metrics?: { ttftMs: number | null; totalMs: number; outputChars: number };
  }) => void;
  modalExtraHeaderActions?: ReactNode;
  modalTopSlot?: ReactNode;
  modalFooterSlot?: ReactNode;
  readySummaryLabel?: string;
  openActionLabel?: string;
}

function getActiveModelLabel(): string {
  return formatLocalAiModelLabel(loadLocalAiConfig());
}

export const ChessCoachCard = memo(function ChessCoachCard({
  title,
  actionLabel,
  getMessages,
  customGenerator,
  resetKey,
  compact = false,
  presentation = 'inline',
  emphasis = 'default',
  embeddedControls,
  documentMeta = [],
  downloadFileName = 'chess-dossier.md',
  initialText = '',
  initialModelLabel,
  activeDocumentId,
  initialGeneratedAt,
  onComplete,
  modalExtraHeaderActions,
  modalTopSlot,
  modalFooterSlot,
  readySummaryLabel,
  openActionLabel = 'Open Dossier',
}: ChessCoachCardProps) {
  const [text, setText] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [liveStatus, setLiveStatus] = useState<{ message: string; progress?: number } | null>(null);
  const [modelLabel, setModelLabel] = useState(() => initialModelLabel || getActiveModelLabel());
  const [copied, setCopied] = useState(false);
  const [generatedAt, setGeneratedAt] = useState<Date | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const initialTextRef = useRef(initialText);
  const initialModelLabelRef = useRef(initialModelLabel);
  const initialGeneratedAtRef = useRef(initialGeneratedAt);
  initialTextRef.current = initialText;
  initialModelLabelRef.current = initialModelLabel;
  initialGeneratedAtRef.current = initialGeneratedAt;
  const isModalMode = presentation === 'modal';

  useEffect(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setIsStreaming(false);
    setIsModalOpen(false);
    setLiveStatus(null);
    setText(initialTextRef.current);
    setError(null);
    setCopied(false);
    setGeneratedAt(null);
    setModelLabel(initialModelLabelRef.current || getActiveModelLabel());
  }, [resetKey]);

  useEffect(() => {
    if (isStreaming || activeDocumentId === undefined) return;
    if (activeDocumentId === null) {
      setText('');
      setGeneratedAt(null);
      setIsModalOpen(false);
      return;
    }
    setText(initialTextRef.current);
    setModelLabel(initialModelLabelRef.current || getActiveModelLabel());
    setGeneratedAt(initialGeneratedAtRef.current ? new Date(initialGeneratedAtRef.current) : null);
  }, [activeDocumentId, isStreaming]);

  useEffect(() => {
    if (!isStreaming) return;
    const onWebGpuStatus = (event: Event) => {
      const detail = (event as CustomEvent<WebGpuLiveStatus>).detail;
      if (!detail || typeof detail !== 'object') return;
      if (detail.phase === 'idle') {
        setLiveStatus(null);
        return;
      }
      setLiveStatus({
        message: detail.message,
        progress: typeof detail.progress === 'number' ? detail.progress : undefined,
      });
    };
    window.addEventListener(WEBGPU_STATUS_EVENT, onWebGpuStatus);
    return () => {
      window.removeEventListener(WEBGPU_STATUS_EVENT, onWebGpuStatus);
    };
  }, [isStreaming]);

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
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const handleCopy = useCallback(async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts; fail quietly.
    }
  }, [text]);

  const handleDownload = useCallback(() => {
    if (!text) return;
    const md = buildChessDossierMarkdown({
      title,
      modelLabel,
      metadata: documentMeta,
      body: text,
      generatedAt: generatedAt ?? new Date(),
    });
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = downloadFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [text, title, modelLabel, documentMeta, generatedAt, downloadFileName]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setLiveStatus(null);
  }, []);

  const handleAskCoach = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setText('');
    setError(null);
    setGeneratedAt(new Date());
    setIsStreaming(true);
    if (isModalMode) {
      setIsModalOpen(true);
    }
    const mode = loadLocalAiConfig().mode;
    setLiveStatus({
      message:
        mode === 'auto'
          ? 'Routing to best Gemma 4 provider...'
          : mode === 'edge'
            ? 'Generating with Cloud Edge Gemma 4...'
            : mode === 'webgpu'
              ? 'Initializing WebGPU model...'
              : 'Connecting to local model...',
    });

    try {
      const startedAt = performance.now();
      let firstTokenAt: number | null = null;
      const onDelta = (accumulated: string) => {
        if (firstTokenAt === null && accumulated.trim().length > 0) firstTokenAt = performance.now();
        setLiveStatus(null);
        setText(accumulated);
      };
      const res = customGenerator
        ? await customGenerator({ signal: controller.signal, onDelta, onStatus: (message) => setLiveStatus({ message }) })
        : await streamChessCoachResponse(getMessages ? getMessages() : [], { signal: controller.signal, onDelta });
      const totalMs = Math.max(0, Math.round(performance.now() - startedAt));
      const ttftMs = firstTokenAt === null ? null : Math.max(0, Math.round(firstTokenAt - startedAt));
      setModelLabel(res.modelLabel);
      if (!res.ok) {
        recordAiCapabilitySample({ modelLabel: res.modelLabel, ok: false, truncated: false, ttftMs, totalMs, outputChars: 0 });
        setError(res.error);
      } else {
        setText(res.text);
        onComplete?.({ text: res.text, modelLabel: res.modelLabel, metrics: { ttftMs, totalMs, outputChars: res.text.length } });
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setError(err instanceof Error ? err.message : 'Unable to reach local Gemma coach.');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsStreaming(false);
        setLiveStatus(null);
      }
    }
  }, [customGenerator, getMessages, isModalMode, onComplete]);

  const statusBlock = isStreaming && !text && (
    <div className="space-y-1.5" role="status" aria-live="polite">
      <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-ink-muted shrink-0" aria-hidden="true" />
          <span className="truncate">{liveStatus?.message ?? 'Thinking...'}</span>
        </span>
        {typeof liveStatus?.progress === 'number' && (
          <span className="font-mono tabular-nums shrink-0">
            {Math.round(liveStatus.progress)}%
          </span>
        )}
      </div>
      {typeof liveStatus?.progress === 'number' &&
        liveStatus.progress > 0 &&
        liveStatus.progress < 100 && (
          <div className="h-1.5 w-full rounded-full bg-surface-interactive overflow-hidden">
            <div
              className="h-full bg-tone-ok transition-all"
              style={{ width: `${Math.min(100, Math.max(0, liveStatus.progress))}%` }}
            />
          </div>
        )}
    </div>
  );

  const errorBlock = error && (
    <div className="space-y-2">
      <StatusNotice tone="error" message={error} onDismiss={() => setError(null)} />
      {(loadLocalAiConfig().mode === 'local' || loadLocalAiConfig().mode === 'webgpu') && (
        <div className="flex justify-end">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              saveLocalAiConfig({ ...loadLocalAiConfig(), mode: 'auto' });
              void handleAskCoach();
            }}
          >
            Switch to Auto
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <SurfaceCard
        className={`${compact ? 'p-3 space-y-2' : 'p-3.5 space-y-2.5'} ${
          emphasis === 'focal' ? 'bg-surface-elevated border-strong' : ''
        }`.trim()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="text-xs font-semibold text-ink-primary truncate">{title}</h3>
            <span className="shrink-0 rounded-full border border-subtle bg-surface-canvas/70 px-2 py-0.5 font-mono text-[11px] text-ink-muted">
              {modelLabel}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {isModalMode && text && !isStreaming ? (
              <>
                <span className="text-[11px] text-tone-ok font-medium mr-1">
                  {readySummaryLabel ?? 'Dossier ready'}
                </span>
                <Button variant="secondary" size="sm" onClick={() => setIsModalOpen(true)}>
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{openActionLabel}</span>
                </Button>
                <Button variant="ghost" size="sm" onClick={handleDownload}>
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download .md</span>
                </Button>
                <Button variant="ghost" size="sm" onClick={handleAskCoach}>
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Regenerate</span>
                </Button>
              </>
            ) : (
              <>
                {!isModalMode && text && !isStreaming && (
                  <Button variant="ghost" size="sm" onClick={handleCopy}>
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-tone-ok" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </Button>
                )}
                {isStreaming ? (
                  <Button variant="ghost" size="sm" onClick={handleStop}>
                    <StopIcon className="w-3 h-3" aria-hidden="true" />
                    <span>Stop</span>
                  </Button>
                ) : (
                  <Button
                    variant={emphasis === 'focal' ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={handleAskCoach}
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{actionLabel}</span>
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

        {embeddedControls && (
          <div className="border-t border-subtle pt-2.5">{embeddedControls}</div>
        )}

        {!isModalMode && statusBlock}
        {!isModalMode && text && <StructuredMarkdown content={text} />}
        {!isModalMode && errorBlock}
      </SurfaceCard>

      {isModalMode && (
        <ModalDialog
          isOpen={isModalOpen}
          ariaLabel={title}
          maxWidthClass="max-w-3xl"
          onClose={() => setIsModalOpen(false)}
        >
          <div className="border-b border-subtle px-5 py-3 bg-surface-elevated/40 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-sm font-semibold text-ink-primary truncate">{title}</h2>
                <span className="shrink-0 rounded-full border border-subtle bg-surface-canvas/70 px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                  {modelLabel}
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="shrink-0"
                aria-label="Close dossier"
                onClick={() => setIsModalOpen(false)}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
            {(isStreaming || Boolean(text)) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {text && !isStreaming && (
                  <>
                    <Button variant="ghost" size="sm" onClick={handleCopy}>
                      {copied ? (
                        <Check className="w-3.5 h-3.5 text-tone-ok" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </Button>
                    <Button variant="ghost" size="sm" onClick={handleDownload}>
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download .md</span>
                    </Button>
                    <Button variant="ghost" size="sm" onClick={handlePrint}>
                      <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Print</span>
                    </Button>
                    {modalExtraHeaderActions}
                  </>
                )}
                {isStreaming && (
                  <Button variant="ghost" size="sm" onClick={handleStop}>
                    <StopIcon className="w-3 h-3" aria-hidden="true" />
                    <span>Stop</span>
                  </Button>
                )}
              </div>
            )}
          </div>

          {!isStreaming && modalTopSlot}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 border-b border-subtle px-5 py-3 bg-surface-canvas/40">
            {documentMeta.map((entry) => (
              <div key={entry.label} className="min-w-0">
                <div className="text-[11px] uppercase tracking-wider text-ink-muted truncate">
                  {entry.label}
                </div>
                <div className="text-xs font-medium text-ink-primary truncate">{entry.value}</div>
              </div>
            ))}
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-wider text-ink-muted truncate">
                Generated
              </div>
              <div className="text-xs font-mono text-ink-primary truncate">
                {(generatedAt ?? new Date()).toISOString().slice(0, 10)}
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
            {statusBlock}
            {text && <StructuredMarkdown content={text} />}
            {!isStreaming && Boolean(text) && modalFooterSlot}
            {errorBlock}
          </div>
        </ModalDialog>
      )}
    </>
  );
});
