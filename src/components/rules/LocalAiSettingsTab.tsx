import { memo, useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Copy, Cpu, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  loadLocalAiConfig,
  RECOMMENDED_LOCAL_MODELS,
  saveLocalAiConfig,
  testLocalLlmConnection,
  type AiProviderMode,
  type LocalAiConfig,
  type LocalThinkingMode,
} from '../../utils/ai/localLlmClient';
import type { WebGpuCapabilityReport } from '../../utils/ai/webGpuLlmClient';

const MODE_OPTIONS: readonly { id: AiProviderMode; label: string; desc: string }[] = [
  { id: 'local', label: 'Local LLM ($0)', desc: 'Use your local Ollama or LM Studio model; falls back cleanly to offline reference if stopped.' },
  { id: 'webgpu', label: 'Browser WebGPU (Beta · Zero-Install)', desc: 'Run Gemma 4 E2B (~1.0 GB) directly in-browser via WebGPU with a 4,096-token tab-safety cap.' },
  { id: 'offline', label: 'Offline Reference ($0)', desc: 'Instant 0ms course formulas, traps, and heuristics with zero network calls.' },
];

const WEBGPU_READINESS_LABEL: Record<WebGpuCapabilityReport['readiness'], string> = {
  ready: 'Ready for Gemma 4 E2B (~1.0 GB)',
  limited: 'Limited VRAM',
  unsupported: 'Unsupported — use Ollama',
};

const THINKING_MODE_OPTIONS: readonly { id: LocalThinkingMode; label: string; desc: string }[] = [
  { id: 'auto', label: 'Auto (Thinking)', desc: '2048 token budget · deeper STEM, Rust & German reasoning.' },
  { id: 'off', label: 'Fast (Low Thinking)', desc: '800 token budget · snappier replies with lower latency.' },
];

export const LocalAiSettingsTab = memo(function LocalAiSettingsTab() {
  const [config, setConfig] = useState<LocalAiConfig>(loadLocalAiConfig);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; models: string[]; error?: string } | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [probingGpu, setProbingGpu] = useState(false);
  const [gpuReport, setGpuReport] = useState<WebGpuCapabilityReport | null>(null);

  const runWebGpuProbe = useCallback(async () => {
    setProbingGpu(true);
    try {
      const { probeWebGpuCapability } = await import('../../utils/ai/webGpuLlmClient');
      const report = await probeWebGpuCapability();
      setGpuReport(report);
    } finally {
      setProbingGpu(false);
    }
  }, []);

  useEffect(() => {
    if (config.mode === 'webgpu' && !gpuReport && !probingGpu) {
      void runWebGpuProbe();
    }
  }, [config.mode, gpuReport, probingGpu, runWebGpuProbe]);

  const updateAndSave = (patch: Partial<LocalAiConfig>) => {
    const next = saveLocalAiConfig({ ...config, ...patch });
    setConfig(next);
    if (patch.mode === 'webgpu') {
      void runWebGpuProbe();
    }
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testLocalLlmConnection(config.baseUrl);
    setTestResult(res);
    setTesting(false);
  };

  const origin =
    typeof window !== 'undefined' && window.location.origin ? window.location.origin : 'http://localhost:5173';
  const pullTarget = config.model.trim() || 'gemma4:e4b';
  const ollamaCorsCmd = `ollama pull ${pullTarget}; $env:OLLAMA_ORIGINS="${origin},http://localhost:5173"; ollama serve`;

  return (
    <div data-testid="local-ai-settings-tab" className="space-y-4 text-xs">
      <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3.5 space-y-1">
        <div className="font-semibold text-emerald-200 inline-flex items-center gap-1.5">
          <Cpu className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Run AI Guide at $0/token with Google Gemma 4 (Ollama / LM Studio)</span>
        </div>
        <p className="text-ink-secondary leading-relaxed">
          Connect any OpenAI-compatible local server directly from this browser. Recommended 100% open-weight (Apache 2.0) local models: <code className="text-emerald-200">gemma4:e4b</code> (8 GB RAM, default — STEM, Rust &amp; German) or <code className="text-emerald-200">gemma4:e2b</code> (4 GB RAM — ultra-fast edge &amp; laptops).
        </p>
      </div>

      {/* Mode Selector */}
      <div className="space-y-1.5">
        <div className="font-mono uppercase tracking-wider text-[11px] text-ink-muted">
          AI Routing Mode
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {MODE_OPTIONS.map((opt) => {
            const active = config.mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`local-ai-mode-${opt.id}`}
                onClick={() => updateAndSave({ mode: opt.id })}
                className={`text-left p-3 rounded-lg border transition-colors space-y-0.5 ${
                  active
                    ? 'bg-white/[0.1] border-emerald-400/60 text-white'
                    : 'bg-white/[0.03] border-subtle text-ink-secondary hover:border-white/25'
                }`}
              >
                <div className="font-semibold">{opt.label}</div>
                <div className="text-[11px] text-ink-muted leading-snug">{opt.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Browser WebGPU Readiness Panel */}
      <div
        data-testid="webgpu-readiness-panel"
        className="rounded-lg bg-surface-panel border border-subtle p-3 space-y-2"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="font-mono text-[11px] text-ink-muted">
            In-Browser WebGPU (Gemma 4 E2B · 4,096-token tab-safety cap)
          </div>
          <button
            type="button"
            data-testid="webgpu-probe-btn"
            disabled={probingGpu}
            onClick={() => void runWebGpuProbe()}
            className="px-2.5 py-1 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-white font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${probingGpu ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{probingGpu ? 'Checking...' : 'Check WebGPU Hardware'}</span>
          </button>
        </div>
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
                Storage Quota: {gpuReport.freeStorageMb !== null ? `${gpuReport.freeStorageMb} MB free` : 'Unknown'}
              </span>
              <span>Context Cap: 4,096 tokens</span>
            </div>
          </div>
        )}
      </div>

      {/* Endpoint + Model */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1 block">
          <span className="font-mono text-[11px] text-ink-muted">OpenAI-Compatible Base URL</span>
          <input
            type="text"
            data-testid="local-ai-base-url"
            value={config.baseUrl}
            onChange={(e) => updateAndSave({ baseUrl: e.target.value })}
            placeholder="http://localhost:11434/v1"
            className="w-full px-3 py-2 rounded-md bg-surface-canvas border border-strong font-mono text-xs text-ink-primary focus:outline-none focus:border-emerald-400"
          />
          <div className="flex items-center gap-2 text-[11px] text-ink-muted">
            <button
              type="button"
              onClick={() => updateAndSave({ baseUrl: 'http://localhost:11434/v1' })}
              className="hover:text-white underline underline-offset-2"
            >
              Ollama (:11434)
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => updateAndSave({ baseUrl: 'http://localhost:1234/v1' })}
              className="hover:text-white underline underline-offset-2"
            >
              LM Studio (:1234)
            </button>
          </div>
        </label>

        <label className="space-y-1 block">
          <span className="font-mono text-[11px] text-ink-muted">Local Model Name</span>
          <input
            type="text"
            data-testid="local-ai-model-input"
            value={config.model}
            onChange={(e) => updateAndSave({ model: e.target.value })}
            placeholder="gemma4:e4b"
            className="w-full px-3 py-2 rounded-md bg-surface-canvas border border-strong font-mono text-xs text-ink-primary focus:outline-none focus:border-emerald-400"
          />
          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            {RECOMMENDED_LOCAL_MODELS.map((m) => (
              <button
                key={m.id}
                type="button"
                title={m.label}
                data-testid={`local-ai-preset-${m.id}`}
                onClick={() => updateAndSave({ model: m.id })}
                className={`px-2 py-0.5 rounded font-mono text-[11px] transition-colors ${
                  config.model === m.id
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                    : 'bg-white/[0.05] text-ink-muted hover:text-white border border-transparent'
                }`}
              >
                {m.id}
              </button>
            ))}
          </div>
        </label>
      </div>

      {/* Reasoning Mode */}
      <div className="space-y-1.5">
        <div className="font-mono uppercase tracking-wider text-[11px] text-ink-muted">
          Reasoning Mode
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {THINKING_MODE_OPTIONS.map((opt) => {
            const active = config.thinkingMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`local-ai-thinking-${opt.id}`}
                onClick={() => updateAndSave({ thinkingMode: opt.id })}
                className={`text-left px-3 py-2 rounded-lg border transition-colors space-y-0.5 ${
                  active
                    ? 'bg-white/[0.1] border-emerald-400/60 text-white'
                    : 'bg-white/[0.03] border-subtle text-ink-secondary hover:border-white/25'
                }`}
              >
                <div className="font-semibold">{opt.label}</div>
                <div className="text-[11px] text-ink-muted leading-snug">{opt.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Test Connection */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          data-testid="local-ai-test-btn"
          disabled={testing}
          onClick={() => void handleTest()}
          className="px-3.5 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-white font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{testing ? 'Testing...' : 'Test Local Connection'}</span>
        </button>
        {savedNotice && <span className="text-emerald-300 font-mono text-[11px]">Saved ✓</span>}
      </div>

      {testResult && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 space-y-1 ${
            testResult.ok
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
              : 'bg-amber-500/10 border-amber-500/35 text-amber-200'
          }`}
        >
          <div className="font-semibold inline-flex items-center gap-1.5">
            {testResult.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {testResult.ok
                ? `Connected! Found ${testResult.models.length} local model${testResult.models.length === 1 ? '' : 's'}.`
                : testResult.error}
            </span>
          </div>
          {testResult.ok && testResult.models.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              {testResult.models.slice(0, 8).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateAndSave({ model: id })}
                  className="px-2 py-0.5 rounded bg-white/[0.1] hover:bg-white/[0.18] font-mono text-[11px] text-white"
                >
                  Use {id}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 1-Line PowerShell CORS Helper */}
      <div className="rounded-lg bg-surface-panel border border-subtle p-3 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-ink-muted">
            Windows PowerShell: Allow browser access to Ollama
          </span>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(ollamaCorsCmd);
              setCopiedCmd(true);
              window.setTimeout(() => setCopiedCmd(false), 1500);
            }}
            className="text-[11px] text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1"
          >
            <Copy className="w-3 h-3" aria-hidden="true" />
            <span>{copiedCmd ? 'Copied!' : 'Copy'}</span>
          </button>
        </div>
        <pre className="text-[11px] font-mono text-ink-primary overflow-x-auto select-all">
          {ollamaCorsCmd}
        </pre>
      </div>
    </div>
  );
});
