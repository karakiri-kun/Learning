import { memo } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { usePwaInstallUpdate } from '../../hooks/usePwaInstallUpdate';

export const PwaUpdateBanner = memo(function PwaUpdateBanner() {
  const { updateAvailable, isOffline, applyUpdate } = usePwaInstallUpdate();
  const { t, pick } = useLanguage();

  if (!updateAvailable && !isOffline) return null;

  return (
    <div
      data-testid="pwa-status-banner"
      className="fixed bottom-4 right-4 z-50 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] shadow-xl text-xs"
    >
      {isOffline && (
        <span className="inline-flex items-center gap-1.5 text-amber-300 font-mono">
          <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{pick('Offline Ready', 'Siap Offline')}</span>
        </span>
      )}
      {updateAvailable && (
        <>
          <span className="text-[var(--text-primary)] font-medium">
            {t('pwa.updateAvailable')}
          </span>
          <button
            type="button"
            data-testid="pwa-reload-update-btn"
            onClick={applyUpdate}
            className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold inline-flex items-center gap-1 transition-colors"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>{t('pwa.reload')}</span>
          </button>
        </>
      )}
    </div>
  );
});
