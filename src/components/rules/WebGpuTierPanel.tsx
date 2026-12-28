import { memo, useRef, useState } from 'react';
import { CheckCircle2, Download, RefreshCw, ShieldAlert, Trash2, X } from 'lucide-react';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import type { WebGpuCapabilityReport, WebGpuModelTierId } from '../../utils/ai/webGpuLlmClient';
import type { WebGpuDownloadProgress } from '../../utils/ai/webGpuWorkerClient';
import { StatusNotice } from '../ui/StatusNotice';

interface WebGpuTierPanelProps {
  readonly selectedTier: WebGpuModelTierId;
  readonly onSelectTier: (tier: WebGpuModelTierId) => void;
  readonly gpuReport: WebGpuCapabilityReport | null;
  readonly probingGpu: boolean;
  readonly onProbeGpu: () => void;
}

const WEBGPU_READINESS_LABEL: Record<WebGpuCapabilityReport['readiness'], string> = {
  ready: 'Ready for in-browser WebGPU AI',
  limited: 'Limited VRAM / Storage',
  unsupported: 'Unsupported — use Ollama',
};

const TIER_META: readonly { id: WebGpuModelTierId; title: string; subtitle: string }[] = [
  { id: 'lite', title: 'Qwen3 0.6B', subtitle: 'Safe · ~540 MB · 4,096 ctx' },
  { id: 'e2b', title: 'Gemma 4 E2B', subtitle: 'Balanced · ~3.2 GB · shader-f16' },
  { id: 'e4b', title: 'Gemma 4 E4B', subtitle: 'Deep · ~5.5 GB · shader-f16' },
];

export const WebGpuTierPanel = memo(function WebGpuTierPanel({
  selectedTier,
  onSelectTier,
  gpuReport,
  probingGpu,
  onProbeGpu,
}: WebGpuTierPanelProps) {
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<WebGpuDownloadProgress | null>(null);
  const [loadedModelId, setLoadedModelId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const { isOffline } = useNetworkStatus();

  const selectedTierAvailability = gpuReport?.tierAvailability[selectedTier];
  const canLoadSelected = selectedTierAvailability ? selectedTierAvailability.ready : true;

  const handleLoadModel = async () => {
    setLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setProgress(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { preloadWebGpuModel } = await import('../../utils/ai/webGpuWorkerClient');
      const result = await preloadWebGpuModel(
        selectedTier,
        (evt) => setProgress(evt),
        controller.signal
      );
      if (result.ok) {
        setLoadedModelId(result.modelId);
        setStatusMessage(`Loaded ${result.modelId} in WebGPU worker.`);
      } else {
        setErrorMessage(result.error);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load WebGPU model.');
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  };

  const handleCancelLoad = () => {
    abortRef.current?.abort();
  };

  const handleClearCache = async () => {
    setClearing(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const [{ clearWebGpuModelCache }, { unloadWebGpuModel }] = await Promise.all([
        import('../../utils/ai/webGpuLlmClient'),
        import('../../utils/ai/webGpuWorkerClient'),
      ]);
      unloadWebGpuModel();
      const res = await clearWebGpuModelCache();
      setLoadedModelId(null);
      setProgress(null);
      setStatusMessage(
        res.cleared
          ? `Cleared ${res.deletedEntries} cached model weight ${res.deletedEntries === 1 ? 'entry' : 'entries'}.`
          : 'No cached WebGPU model weights found.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to clear cached weights.');
    } finally {
      setClearing(false);
    }
  };

  const pct =
    typeof progress?.progress === 'number'
      ? Math.max(0, Math.min(100, Math.round(progress.progress)))
      : null;

  return (
    <div
      data-testid="webgpu-readiness-panel"
      className="rounded-lg bg-surface-panel border border-subtle p-3 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="font-mono text-[11px] text-ink-muted">
          In-Browser WebGPU (Gemma 4 · 4,096-token tab-safety cap)
        </div>
        <button
          type="button"
          data-testid="webgpu-probe-btn"
          disabled={probingGpu}
          onClick={onProbeGpu}
          className="px-2.5 py-1 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-ink-primary font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${probingGpu ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{probingGpu ? 'Checking...' : 'Check WebGPU Hardware'}</span>
        </button>
      </div>

      {/* Tier Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {TIER_META.map((tier) => {
          const availability = gpuReport?.tierAvailability[tier.id];
          const disabledByHardware = availability ? !availability.ready : false;
          const active = selectedTier === tier.id;
          return (
            <button
              key={tier.id}
              type="button"
              data-testid={`webgpu-tier-${tier.id}`}
              disabled={disabledByHardware || loading}
              onClick={() => onSelectTier(tier.id)}
              title={availability?.reason}
              className={`text-left px-3 py-2 rounded-md border transition-colors space-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed ${
                active
                  ? 'bg-white/[0.1] border-emerald-400/60 text-ink-primary'
                  : 'bg-surface-canvas border-subtle text-ink-secondary hover:border-strong'
              }`}
            >
              <div className="font-semibold flex items-center justify-between gap-2">
                <span>{tier.title}</span>
                {availability && (
                  <span
                    className={`font-mono text-[11px] ${
                      availability.ready ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {availability.ready ? 'Ready' : 'Gated'}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-ink-muted">{tier.subtitle}</div>
              {availability && !availability.ready && (
                <div className="text-[11px] text-amber-200/90 leading-snug">{availability.reason}</div>
              )}
            </button>
          );
        })}
      </div>

      {/* Hardware Report */}
      {gpuReport && (
        <div
          className={`rounded-md border px-3 py-2 space-y-1 ${
            gpuReport.readiness === 'ready'
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
              : 'bg-amber-500/10 border-amber-500/35 text-amber-200'
          }`}
        >
          <div className="font-semibold inline-flex items-center gap-1.5">
            {gpuReport.readiness === 'ready' ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{WEBGPU_READINESS_LABEL[gpuReport.readiness]}</span>
          </div>
          <div className="text-[11px] opacity-90">{gpuReport.reason}</div>
          <div className="flex items-center gap-3 flex-wrap font-mono text-[11px] opacity-85 pt-0.5">
            <span>Max Buffer: {gpuReport.maxBufferMb} MB</span>
            <span>
              Storage Quota:{' '}
              {gpuReport.freeStorageMb !== null ? `${gpuReport.freeStorageMb} MB free` : 'Unknown'}
            </span>
            <span>shader-f16: {gpuReport.shaderF16Supported ? 'Yes' : 'No'}</span>
          </div>
        </div>
      )}

      {/* Actions: Download & Load + Clear Cache */}
      <div className="flex items-center gap-2 flex-wrap">
        {!loading ? (
          <button
            type="button"
            data-testid="webgpu-load-btn"
            disabled={!canLoadSelected || clearing || isOffline}
            onClick={() => void handleLoadModel()}
            className="px-3 py-1.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 font-medium inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download &amp; Load {selectedTier.toUpperCase()}</span>
          </button>
        ) : (
          <button
            type="button"
            data-testid="webgpu-cancel-btn"
            onClick={handleCancelLoad}
            className="px-3 py-1.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-medium inline-flex items-center gap-1.5"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cancel</span>
          </button>
        )}

        <button
          type="button"
          data-testid="webgpu-clear-cache-btn"
          disabled={loading || clearing}
          onClick={() => void handleClearCache()}
          className="px-3 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-subtle text-ink-secondary font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{clearing ? 'Clearing...' : 'Clear Cached Weights'}</span>
        </button>

        {loadedModelId && (
          <span className="font-mono text-[11px] text-emerald-300">Loaded ✓</span>
        )}
      </div>

      {/* Live Progress */}
      {loading && progress && (
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-ink-muted">
            <span className="truncate">{progress.file ?? progress.status ?? 'Downloading...'}</span>
            {pct !== null && <span>{pct}%</span>}
          </div>
          {pct !== null && (
            <div className="h-1.5 w-full rounded-full bg-surface-canvas overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          )}
        </div>
      )}

      {isOffline && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          Offline — connect to download uncached Gemma 4 weights; already-cached weights still run offline.
        </div>
      )}

      {statusMessage && (
        <StatusNotice
          tone="ok"
          message={statusMessage}
          onDismiss={() => setStatusMessage(null)}
        />
      )}
      {errorMessage && (
        <StatusNotice
          tone="error"
          message={errorMessage}
          onDismiss={() => setErrorMessage(null)}
        />
      )}
    </div>
  );
});
