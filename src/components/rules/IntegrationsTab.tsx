import { lazy, Suspense } from 'react';
import { MessageSquare } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { LanguageToggleButton } from '../navigation/LanguageToggleButton';

const DiscordIntegrationPanel = lazy(() => import('../social/DiscordIntegrationPanel.tsx'));

interface IntegrationsTabProps {
  progressSummary: {
    completedLessons: number;
    totalLessons: number;
    completedTasks: number;
    totalTasks: number;
  };
  plannerSummary?: {
    totalFocusedMinutes: number;
  };
}

export function IntegrationsTab({ progressSummary, plannerSummary }: IntegrationsTabProps) {
  const { t } = useLanguage();

  return (
    <div data-testid="integrations-tab" className="space-y-4">
      {/* Interface & AI Tutor Language */}
      <div className="p-4 rounded-md bg-surface-canvas border border-subtle flex items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h3 className="text-xs font-semibold text-ink-primary">
            {t('prefs.languageSection')}
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            {t('prefs.languageHelp')}
          </p>
        </div>
        <LanguageToggleButton variant="segmented" />
      </div>

      {/* Discord Study Check-Ins & Study VC */}
      <div className="p-4 rounded-md bg-surface-canvas border border-subtle space-y-3">
        <div className="flex items-start gap-2.5">
          <MessageSquare className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-ink-primary">
              Discord Study Check-Ins &amp; Study VC
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              Share progress embeds via an opt-in Discord webhook and quick-launch your Study VC.
            </p>
          </div>
        </div>

        <div className="pt-1 border-t border-subtle">
          <Suspense
            fallback={
              <div className="py-3 text-xs text-ink-muted">Loading Discord integration…</div>
            }
          >
            <DiscordIntegrationPanel
              compact
              progressSnapshot={{
                completedLessons: progressSummary.completedLessons,
                totalLessons: progressSummary.totalLessons,
                completedTasks: progressSummary.completedTasks,
                totalTasks: progressSummary.totalTasks,
                totalFocusedMinutes: plannerSummary?.totalFocusedMinutes,
              }}
            />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
