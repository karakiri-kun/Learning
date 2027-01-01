import { memo, useMemo, useState } from 'react';
import { CheckCircle2, ChevronRight, RotateCcw, Sparkles, XCircle } from 'lucide-react';
import {
  FINANCE_CATEGORY_META,
  type FinanceConceptCategory,
} from '../../data/finance/financeConceptDrills';
import type { FinanceLedgerAnalytics } from '../../utils/finance/financeLedgerAnalytics';
import type { MonteCarloForecastResult } from '../../utils/finance/financeMonteCarlo';
import type { CashFlowMetrics } from '../../utils/finance/financeOracle';
import type { FinanceProfile } from '../../utils/finance/financeTypes';
import { recommendFinanceDrills } from '../../utils/finance/financeDrillRecommender';
import {
  clearFinanceDrillProgress,
  loadFinanceDrillProgress,
  recordFinanceDrillAttempt,
  type FinanceDrillProgress,
} from '../../utils/finance/financeDrillStore';
import { ModalDialog } from '../ui/ModalDialog';

interface FinanceDrillsPanelProps {
  profile: FinanceProfile;
  metrics: CashFlowMetrics;
  monteCarlo: MonteCarloForecastResult;
  ledgerAnalytics: FinanceLedgerAnalytics | null;
}

type DrillFilterMode = 'recommended' | 'all' | 'completed';

const CATEGORY_KEYS: readonly FinanceConceptCategory[] = [
  'debt_priority',
  'emergency_runway',
  'real_vs_nominal',
  'fee_drag',
  'sequence_risk',
  'opportunity_cost',
  'cashflow_leakage',
];

export const FinanceDrillsPanel = memo(function FinanceDrillsPanel({
  profile,
  metrics,
  monteCarlo,
  ledgerAnalytics,
}: FinanceDrillsPanelProps) {
  const [progress, setProgress] = useState<FinanceDrillProgress>(() =>
    loadFinanceDrillProgress()
  );
  const [filterMode, setFilterMode] = useState<DrillFilterMode>('recommended');
  const [activeCategory, setActiveCategory] = useState<FinanceConceptCategory | 'all'>('all');
  const [selectedDrillId, setSelectedDrillId] = useState<string | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  const ranked = useMemo(
    () =>
      recommendFinanceDrills(
        profile,
        metrics,
        monteCarlo,
        ledgerAnalytics,
        progress.completedDrillIds
      ),
    [profile, metrics, monteCarlo, ledgerAnalytics, progress.completedDrillIds]
  );

  const filteredDrills = useMemo(() => {
    return ranked.filter((item) => {
      if (activeCategory !== 'all' && item.drill.category !== activeCategory) {
        return false;
      }
      if (filterMode === 'completed') return item.completed;
      if (filterMode === 'recommended') return Boolean(item.reason) || !item.completed;
      return true;
    });
  }, [ranked, activeCategory, filterMode]);

  const activeItem = useMemo(() => {
    if (selectedDrillId) {
      const found = filteredDrills.find((d) => d.drill.id === selectedDrillId);
      if (found) return found;
    }
    return filteredDrills[0] ?? null;
  }, [filteredDrills, selectedDrillId]);

  const completedCount = progress.completedDrillIds.length;
  const totalCount = ranked.length;

  const handleSelectOption = (optionId: string) => {
    if (!activeItem || selectedOptionId !== null) return;
    setSelectedOptionId(optionId);
    const isCorrect = optionId === activeItem.drill.correctOptionId;
    setProgress(recordFinanceDrillAttempt(activeItem.drill.id, isCorrect));
  };

  const handleNextDrill = () => {
    if (!activeItem || filteredDrills.length === 0) return;
    const idx = filteredDrills.findIndex((d) => d.drill.id === activeItem.drill.id);
    const next = filteredDrills[(idx + 1) % filteredDrills.length];
    setSelectedDrillId(next.drill.id);
    setSelectedOptionId(null);
  };

  const handleConfirmReset = () => {
    setProgress(clearFinanceDrillProgress());
    setSelectedOptionId(null);
    setResetOpen(false);
  };

  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-subtle bg-surface-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink-primary flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-brand-accent" aria-hidden="true" />
            Concept Drills & Telemetry Recommender
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            {completedCount} of {totalCount} drills mastered · Ranked live against your debts, runway, fees, and forecast.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setResetOpen(true)}
          disabled={completedCount === 0}
          className="inline-flex items-center gap-1 rounded-lg border border-subtle px-2.5 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated disabled:opacity-40 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset Progress
        </button>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(['recommended', 'all', 'completed'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => {
              setFilterMode(mode);
              setSelectedOptionId(null);
            }}
            className={`px-3 py-1 rounded-lg text-xs font-medium capitalize cursor-pointer ${
              filterMode === mode
                ? 'bg-brand-accent text-surface-canvas font-semibold'
                : 'border border-subtle text-ink-muted hover:text-ink-primary hover:bg-surface-elevated'
            }`}
          >
            {mode}
          </button>
        ))}

        <span className="h-4 w-px bg-subtle mx-1 hidden sm:inline-block" aria-hidden="true" />

        <button
          type="button"
          onClick={() => {
            setActiveCategory('all');
            setSelectedOptionId(null);
          }}
          className={`px-2.5 py-1 rounded-lg text-xs cursor-pointer ${
            activeCategory === 'all'
              ? 'bg-surface-elevated text-ink-primary border border-brand-accent/40'
              : 'border border-subtle text-ink-muted hover:text-ink-primary'
          }`}
        >
          All Topics
        </button>

        {CATEGORY_KEYS.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setActiveCategory(cat);
              setSelectedOptionId(null);
            }}
            className={`px-2.5 py-1 rounded-lg text-xs cursor-pointer ${
              activeCategory === cat
                ? 'bg-surface-elevated text-ink-primary border border-brand-accent/40'
                : 'border border-subtle text-ink-muted hover:text-ink-primary'
            }`}
          >
            {FINANCE_CATEGORY_META[cat].shortLabel}
          </button>
        ))}
      </div>

      {!activeItem ? (
        <div className="rounded-xl border border-subtle bg-surface-panel p-6 text-center text-xs text-ink-muted">
          No drills match this filter. Try switching to <strong className="text-ink-primary">All</strong>.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Active drill card */}
          <div className="lg:col-span-2 rounded-xl border border-subtle bg-surface-panel p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-surface-elevated border border-subtle px-2 py-0.5 text-[11px] text-ink-secondary">
                {FINANCE_CATEGORY_META[activeItem.drill.category].label}
              </span>
              <span className="rounded-md bg-surface-elevated border border-subtle px-2 py-0.5 text-[11px] capitalize text-ink-muted">
                {activeItem.drill.difficulty}
              </span>
              {activeItem.reason && (
                <span className="rounded-md bg-brand-accent/15 border border-brand-accent/30 px-2 py-0.5 text-[11px] text-brand-accent">
                  {activeItem.reason}
                </span>
              )}
              {activeItem.completed && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] text-emerald-400">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  Mastered
                </span>
              )}
            </div>

            <h3 className="text-base font-semibold text-ink-primary">{activeItem.drill.title}</h3>
            <p className="text-sm text-ink-secondary leading-relaxed">
              {activeItem.drill.scenarioPrompt}
            </p>

            <div className="space-y-2">
              {activeItem.drill.options.map((opt) => {
                const isSelected = selectedOptionId === opt.id;
                const isCorrect = opt.id === activeItem.drill.correctOptionId;
                const revealed = selectedOptionId !== null;
                let borderClass = 'border-subtle hover:bg-surface-elevated';
                if (revealed && isCorrect) {
                  borderClass = 'border-emerald-500/60 bg-emerald-500/10';
                } else if (revealed && isSelected && !isCorrect) {
                  borderClass = 'border-rose-500/60 bg-rose-500/10';
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={revealed}
                    onClick={() => handleSelectOption(opt.id)}
                    className={`w-full text-left rounded-lg border px-3.5 py-2.5 transition-colors cursor-pointer disabled:cursor-default ${borderClass}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-ink-primary">
                          {opt.id.toUpperCase()}. {opt.label}
                        </p>
                        <p className="text-[11px] text-ink-muted mt-0.5">{opt.detail}</p>
                      </div>
                      {revealed && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                      {revealed && isSelected && !isCorrect && (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedOptionId !== null && (
              <div className="rounded-lg border border-brand-accent/30 bg-surface-elevated p-3.5 space-y-2">
                <p className="text-xs font-semibold text-brand-accent">
                  Deterministic Oracle Proof
                </p>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  {activeItem.drill.oracleProof}
                </p>
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleNextDrill}
                    className="inline-flex items-center gap-1 rounded-lg bg-brand-accent px-3 py-1.5 text-xs font-semibold text-surface-canvas hover:opacity-90 cursor-pointer"
                  >
                    Next Drill
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Queue sidebar */}
          <div className="rounded-xl border border-subtle bg-surface-panel p-3 space-y-2 max-h-[520px] overflow-y-auto">
            <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted px-1">
              Queue ({filteredDrills.length})
            </p>
            {filteredDrills.map((item) => {
              const isActive = item.drill.id === activeItem.drill.id;
              return (
                <button
                  key={item.drill.id}
                  type="button"
                  onClick={() => {
                    setSelectedDrillId(item.drill.id);
                    setSelectedOptionId(null);
                  }}
                  className={`w-full text-left rounded-lg border px-2.5 py-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-brand-accent bg-brand-accent/10'
                      : 'border-subtle hover:bg-surface-elevated'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-ink-primary truncate">
                      {item.drill.title}
                    </span>
                    {item.completed && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  {item.reason && (
                    <p className="text-[11px] text-brand-accent truncate mt-0.5">{item.reason}</p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <ModalDialog
        isOpen={resetOpen}
        ariaLabel="Confirm Reset Drill Progress"
        testId="finance-drills-reset-modal"
        maxWidthClass="max-w-md"
        onClose={() => setResetOpen(false)}
      >
        <div className="p-5 space-y-4">
          <h2 className="text-sm font-semibold text-ink-primary">Reset Drill Progress?</h2>
          <p className="text-xs text-ink-muted">
            This clears all completed drill badges and attempt counts from localStorage. Your balances, debts, and ledger are untouched.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              className="rounded-lg border border-subtle px-3 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmReset}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 cursor-pointer"
            >
              Reset Progress
            </button>
          </div>
        </div>
      </ModalDialog>
    </section>
  );
});
