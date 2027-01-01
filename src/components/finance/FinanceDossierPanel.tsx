import { memo, useCallback, useMemo, useState } from 'react';
import { Download, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { StructuredMarkdown } from '../ui/StructuredMarkdown';
import { StatusNotice, type StatusNoticeTone } from '../ui/StatusNotice';
import {
  buildFinanceCoachPrompt,
  compileDeterministicFinanceDossier,
} from '../../utils/finance/financeDossierCompiler';
import {
  deleteFinanceDossier,
  loadFinanceDossiers,
  saveFinanceDossier,
  type FinanceDossierRecord,
} from '../../utils/finance/financeDossierStore';
import type {
  EmpiricalIrregularIncomeEstimate,
  EmpiricalVariableExpenseEstimate,
} from '../../utils/finance/financeEmpiricalEstimator';
import type { FinanceLedgerAnalytics } from '../../utils/finance/financeLedgerAnalytics';
import type { MonteCarloForecastResult } from '../../utils/finance/financeMonteCarlo';
import type { FinanceProfile } from '../../utils/finance/financeTypes';
import {
  formatLocalAiModelLabel,
  loadLocalAiConfig,
  streamLocalLlmChat,
} from '../../utils/ai/localLlmClient';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';

interface FinanceDossierPanelProps {
  profile: FinanceProfile;
  monteCarlo: MonteCarloForecastResult;
  ledgerAnalytics: FinanceLedgerAnalytics | null;
  variableEstimate?: EmpiricalVariableExpenseEstimate;
  irregularIncomeEstimate?: EmpiricalIrregularIncomeEstimate;
}

export const FinanceDossierPanel = memo(function FinanceDossierPanel({
  profile,
  monteCarlo,
  ledgerAnalytics,
  variableEstimate,
  irregularIncomeEstimate,
}: FinanceDossierPanelProps) {
  const [savedDossiers, setSavedDossiers] = useState<FinanceDossierRecord[]>(() =>
    loadFinanceDossiers()
  );
  const { isOnline } = useNetworkStatus();
  const [coachText, setCoachText] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<{ message: string; tone: StatusNoticeTone } | null>(null);

  const deterministicMarkdown = useMemo(
    () =>
      compileDeterministicFinanceDossier({
        profile,
        monteCarlo,
        ledgerAnalytics,
        variableEstimate,
        irregularIncomeEstimate,
      }),
    [profile, monteCarlo, ledgerAnalytics, variableEstimate, irregularIncomeEstimate]
  );

  const handleDownloadMarkdown = useCallback(() => {
    const content = coachText
      ? `${deterministicMarkdown}\n\n---\n\n## Gemma Socratic Coaching Plan\n\n${coachText}`
      : deterministicMarkdown;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finance-dossier-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice({ message: 'Downloaded Markdown dossier.', tone: 'ok' });
  }, [deterministicMarkdown, coachText]);

  const handleSaveSnapshot = useCallback(() => {
    const record: FinanceDossierRecord = {
      id: `fin-dossier-${Date.now()}`,
      createdAtIso: new Date().toISOString(),
      title: `Brief (${profile.currency} · ${new Date().toLocaleDateString()})`,
      modelLabel: coachText ? formatLocalAiModelLabel(loadLocalAiConfig()) : 'Deterministic Oracle',
      deterministicMarkdown,
      coachEnhancementMarkdown: coachText || null,
    };
    setSavedDossiers(saveFinanceDossier(record));
    setNotice({ message: 'Saved dossier snapshot locally.', tone: 'ok' });
  }, [profile.currency, deterministicMarkdown, coachText]);

  const handleEnhanceWithGemma = useCallback(async () => {
    if (generating) return;
    setGenerating(true);
    setNotice(null);
    setCoachText('');
    const config = loadLocalAiConfig();
    const messages = buildFinanceCoachPrompt(deterministicMarkdown);

    const res = await streamLocalLlmChat({
      config,
      messages,
      onToken: (visibleText) => setCoachText(visibleText),
    });

    setGenerating(false);
    if (!res.ok) {
      setNotice({
        message: res.error || 'Could not reach AI coach. The Deterministic Brief above remains fully valid offline.',
        tone: 'error',
      });
      return;
    }

    setCoachText(res.text);
    const record: FinanceDossierRecord = {
      id: `fin-dossier-${Date.now()}`,
      createdAtIso: new Date().toISOString(),
      title: `Coached Brief (${profile.currency} · ${new Date().toLocaleDateString()})`,
      modelLabel: formatLocalAiModelLabel(config, res.resolvedRoute),
      deterministicMarkdown,
      coachEnhancementMarkdown: res.text,
    };
    setSavedDossiers(saveFinanceDossier(record));
    setNotice({ message: 'Enhanced and saved your Socratic coaching plan.', tone: 'ok' });
  }, [generating, deterministicMarkdown, profile.currency]);

  const handleDeleteDossier = useCallback((id: string) => {
    setSavedDossiers(deleteFinanceDossier(id));
  }, []);

  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-subtle bg-surface-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink-primary">
            Deterministic Financial Dossier & Coach
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            100% offline-ready brief generated directly from your deterministic math oracles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveSnapshot}
            className="inline-flex items-center gap-1 rounded-lg border border-subtle px-2.5 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
          >
            Save Snapshot
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1 rounded-lg border border-subtle px-2.5 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download .md
          </button>
          <button
            type="button"
            data-network-dependent="true"
            disabled={generating || !isOnline}
            title={!isOnline ? 'Offline — Deterministic Brief works offline without AI.' : undefined}
            onClick={() => void handleEnhanceWithGemma()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-accent px-3 py-1.5 text-xs font-semibold text-surface-canvas hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            {generating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {generating ? 'Synthesizing...' : 'Enhance with Gemma Coach'}
          </button>
        </div>
      </div>

      {notice && (
        <StatusNotice
          message={notice.message}
          tone={notice.tone}
          onDismiss={() => setNotice(null)}
        />
      )}

      {/* Deterministic Brief */}
      <div className="rounded-xl border border-subtle bg-surface-panel p-5">
        <StructuredMarkdown content={deterministicMarkdown} />
      </div>

      {/* Gemma Coaching Enhancement */}
      {coachText && (
        <div className="rounded-xl border border-brand-accent/30 bg-surface-panel p-5 space-y-2">
          <p className="text-xs font-semibold text-brand-accent flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Oracle-Gated Gemma Socratic Coaching Plan
          </p>
          <StructuredMarkdown content={coachText} />
        </div>
      )}

      {/* Saved History */}
      {savedDossiers.length > 0 && (
        <div className="rounded-xl border border-subtle bg-surface-panel p-4 space-y-2">
          <h3 className="text-xs font-semibold text-ink-primary">
            Saved Dossiers ({savedDossiers.length})
          </h3>
          <div className="space-y-1.5">
            {savedDossiers.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-subtle bg-surface-elevated px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => setCoachText(item.coachEnhancementMarkdown ?? '')}
                  className="text-left min-w-0 flex-1 cursor-pointer"
                >
                  <p className="text-xs font-medium text-ink-primary truncate">{item.title}</p>
                  <p className="text-[11px] text-ink-muted truncate">{item.modelLabel}</p>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${item.title}`}
                  onClick={() => handleDeleteDossier(item.id)}
                  className="rounded-md p-1.5 text-ink-muted hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
});
